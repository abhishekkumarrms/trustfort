"""Saving working copies, publishing them and bringing back earlier versions."""

import re
import unicodedata
import uuid
from datetime import UTC, date, datetime

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from ..content.fields import MEDIA_KINDS, Field, blank, plain_text, validate, walk
from ..content.resources import FK_KINDS, RESOURCES, Resource
from ..content.sections import PAGES, Section
from ..core.errors import conflict, invalid, not_found
from ..models import (
    Article,
    Client,
    MediaAsset,
    PageSection,
    Project,
    ProjectMedia,
    Redirect,
    Testimonial,
    User,
)
from .audit import add_revision, record

STALE = "Someone else changed this while you were editing. Reload to see the latest version."


def section_spec(page_slug: str, key: str) -> Section:
    page = PAGES.get(page_slug)
    spec = next((s for s in page.sections if s.key == key), None) if page else None
    if not spec:
        raise not_found("This section")
    return spec


# ---------- Checks that need the database ----------
def check_references(db: Session, fields: tuple[Field, ...], data: dict, strict: bool) -> dict[str, str]:
    media: list[tuple[str, str, Field]] = []
    refs: list[tuple[str, str, str]] = []

    def visit(f: Field, value, path: str):
        if f.kind in MEDIA_KINDS and value:
            media.append((path, value, f))
        elif f.kind == "ref" and value:
            refs.append((path, value, f.resource))
        elif f.kind == "refs":
            refs.extend((path, v, f.resource) for v in value or [])
        return value

    walk(fields, data, visit)
    errors: dict[str, str] = {}
    if media:
        ids = {uuid.UUID(v) for _, v, _ in media}
        found = {str(a.id): a for a in db.scalars(select(MediaAsset).where(MediaAsset.id.in_(ids)))}
        for path, value, f in media:
            asset = found.get(value)
            if not asset or asset.kind not in MEDIA_KINDS[f.kind]:
                errors[path] = "Choose another file. This one is not available."
            elif strict and not asset.variants:
                errors[path] = (
                    "This video could not be processed."
                    if asset.status == "failed"
                    else "This video is still being processed."
                )
    for key in {r for _, _, r in refs}:
        wanted = {uuid.UUID(v) for _, v, r in refs if r == key}
        model = RESOURCES[key].model
        known = {str(i) for i in db.scalars(select(model.id).where(model.id.in_(wanted)))}
        for path, value, r in refs:
            if r == key and value not in known:
                errors[path] = "Choose another item. This one no longer exists."
    return errors


def checked(db: Session, fields: tuple[Field, ...], data: dict, strict: bool) -> dict:
    clean, errors = validate(fields, data, strict)
    errors = check_references(db, fields, clean, strict) | errors
    if errors:
        raise invalid(
            errors, "Complete the highlighted fields before publishing." if strict else "Check the highlighted fields."
        )
    return clean


def check_version(current: int, sent: int | None) -> None:
    if sent is not None and sent != current:
        raise conflict(STALE)


# ---------- Page sections ----------
def section_changed(section: PageSection) -> bool:
    return (
        section.published is None
        or section.draft != section.published
        or (section.published_visible != section.is_visible)
    )


def save_section(
    db: Session, user: User, section: PageSection, data: dict, visible: bool | None, version: int | None
) -> None:
    spec = section_spec(section.page.slug, section.key)
    check_version(section.version, version)
    section.draft = checked(db, spec.fields, data, strict=False)
    if visible is not None and spec.hideable:
        section.is_visible = visible
    section.version += 1
    record(db, user, "save", "section", section.id, f"Saved {spec.name} on {section.page.name}")


def publish_section(db: Session, user: User | None, section: PageSection) -> None:
    spec = section_spec(section.page.slug, section.key)
    data = checked(db, spec.fields, section.draft, strict=True)
    if spec.editor == "photo-carousel" and data["images"] and data["start_index"] >= len(data["images"]):
        raise invalid({"start_index": "Choose one of the photographs."})
    if spec.editor == "client-logos":
        _publish_logos(db, user, data)
    section.draft = data
    section.published, section.published_visible = data, section.is_visible
    section.published_at = datetime.now(UTC)
    section.version += 1
    add_revision(db, user, "section", section.id, data)
    record(db, user, "publish", "section", section.id, f"Published {spec.name} on {section.page.name}")


def _publish_logos(db: Session, user: User | None, data: dict) -> None:
    """The strip and the client details it shows go live together."""
    ids = [row["client"] for row in data["logos"]]
    if len(ids) != len(set(ids)):
        raise invalid({"logos": "A client is listed twice."})
    clients = {str(c.id): c for c in db.scalars(select(Client).where(Client.id.in_([uuid.UUID(i) for i in ids])))}
    errors = {}
    for i, row in enumerate(data["logos"]):
        client = clients[row["client"]]
        if not row["enabled"]:
            continue
        if not client.is_approved:
            errors[f"logos.{i}"] = f"Confirm permission to show the {client.name} logo, or turn it off."
        elif not client.logo_id:
            errors[f"logos.{i}"] = f"Add a logo for {client.name}, or turn it off."
        elif resource_changed(client, RESOURCES["clients"]):
            publish_resource(db, user, RESOURCES["clients"], client)
    if errors:
        raise invalid(errors, next(iter(errors.values())))


# ---------- Content items ----------
def dump(obj, res: Resource) -> dict:
    """The working copy as plain JSON."""
    out = {}
    for f in res.fields:
        if f.kind in FK_KINDS:
            value = getattr(obj, f"{f.name}_id")
            out[f.name] = str(value) if value else None
        elif f.kind == "refs":
            out[f.name] = [str(row.id) for row in getattr(obj, f.name)]
        elif f.name == "gallery":
            out[f.name] = [{"media": str(row.media_id), "alt": row.alt} for row in obj.gallery]
        else:
            value = getattr(obj, f.name)
            out[f.name] = value.isoformat() if isinstance(value, date) else value
    return out


def resource_changed(obj, res: Resource) -> bool:
    return obj.published is None or dump(obj, res) != {k: v for k, v in obj.published.items() if not k.startswith("_")}


def slugify(text: str) -> str:
    text = unicodedata.normalize("NFKD", text.replace("&", " and ")).encode("ascii", "ignore").decode().lower()
    return re.sub(r"[^a-z0-9]+", "-", text).strip("-")[:100].strip("-")


def _unique_slug(db: Session, model, wanted: str, own_id: uuid.UUID | None) -> str:
    base, n = wanted or "item", 2
    slug = base
    while db.scalar(select(model.id).where(model.slug == slug, model.id != own_id)):
        slug, n = f"{base}-{n}", n + 1
    return slug


def apply(db: Session, obj, res: Resource, data: dict) -> None:
    """Writes checked data to the working copy."""
    clean = checked(db, res.fields, data, strict=False)
    title = clean[res.title]
    if not title:
        raise invalid({res.title: f"{next(f.label for f in res.fields if f.name == res.title)} is required."})
    unique = res.model.__table__.c.get("name")
    if unique is not None and unique.unique:
        taken = select(res.model.id).where(func.lower(res.model.name) == title.lower(), res.model.id != obj.id)
        if db.scalar(taken):
            raise conflict("This name is already used.", {"name": "This name is already used."})
    if "slug" in clean:
        if clean["slug"]:
            if db.scalar(select(res.model.id).where(res.model.slug == clean["slug"], res.model.id != obj.id)):
                raise conflict("This web address is already used.", {"slug": "This web address is already used."})
        else:
            clean["slug"] = _unique_slug(db, res.model, slugify(title), obj.id)
    for f in res.fields:
        value = clean[f.name]
        if f.kind in FK_KINDS:
            setattr(obj, f"{f.name}_id", uuid.UUID(value) if value else None)
        elif f.kind == "refs":
            model = RESOURCES[f.resource].model
            rows = {str(r.id): r for r in db.scalars(select(model).where(model.id.in_([uuid.UUID(v) for v in value])))}
            setattr(obj, f.name, [rows[v] for v in value])
        elif f.name == "gallery":
            obj.gallery = [
                ProjectMedia(media_id=uuid.UUID(row["media"]), alt=row["alt"], position=i)
                for i, row in enumerate(value)
                if row["media"]
            ]
        elif f.kind == "date":
            setattr(obj, f.name, date.fromisoformat(value) if value else None)
        else:
            setattr(obj, f.name, value)
    if isinstance(obj, Article):
        obj.reading_minutes = max(1, round(len(plain_text(obj.body).split()) / 220))


def publish_resource(db: Session, user: User | None, res: Resource, obj, at: datetime | None = None) -> None:
    db.flush()
    data = checked(db, res.fields, dump(obj, res), strict=True)
    if isinstance(obj, Client | Testimonial) and not obj.is_approved:
        message = (
            "Confirm permission before publishing."
            if isinstance(obj, Client)
            else "Confirm the client approved this text."
        )
        raise invalid({"is_approved": message}, message)
    now = datetime.now(UTC)
    if at and at > now:
        if obj.status == "published":
            raise conflict("Unpublish this article before scheduling it.")
        obj.status, obj.published_at = "scheduled", at
    else:
        obj.published_at = (
            now if obj.status in ("draft", "scheduled", "archived") or not obj.published_at else obj.published_at
        )
        obj.status = "published"
    obj.published = data
    obj.version += 1
    if hasattr(obj, "live_slug"):
        _move(db, res, obj, data["slug"])
    add_revision(db, user, res.key, obj.id, data)
    title = data[res.title].replace("\n", " ")
    record(
        db,
        user,
        "schedule" if obj.status == "scheduled" else "publish",
        res.key,
        obj.id,
        f"{'Scheduled' if obj.status == 'scheduled' else 'Published'} {res.singular.lower()} “{title}”",
    )


PUBLIC_PATHS = {Article: "/articles/", Project: "/works/"}


def _move(db: Session, res: Resource, obj, slug: str) -> None:
    """Keeps old links working when a published address changes."""
    if db.scalar(select(res.model.id).where(res.model.live_slug == slug, res.model.id != obj.id)):
        raise conflict("This web address is already used.", {"slug": "This web address is already used."})
    base = PUBLIC_PATHS[res.model]
    if taken := db.scalar(select(Redirect).where(Redirect.from_path == base + slug)):
        db.delete(taken)
        db.flush()
    if obj.live_slug and obj.live_slug != slug:
        old = db.scalar(select(Redirect).where(Redirect.from_path == base + obj.live_slug))
        if old:
            old.to_path = base + slug
        else:
            db.add(Redirect(from_path=base + obj.live_slug, to_path=base + slug))
    obj.live_slug = slug


def withdraw(db: Session, user: User, res: Resource, obj, status: str) -> None:
    """Takes an item off the website: back to draft, or into the archive."""
    obj.status, obj.published, obj.published_at = status, None, None
    obj.version += 1
    if hasattr(obj, "live_slug"):
        obj.live_slug = None
    word = "Archived" if status == "archived" else "Unpublished"
    title = getattr(obj, res.title).replace("\n", " ")
    record(
        db,
        user,
        "archive" if status == "archived" else "unpublish",
        res.key,
        obj.id,
        f"{word} {res.singular.lower()} “{title}”",
    )


def restored(fields: tuple[Field, ...], data: dict) -> dict:
    """An old version may predate a field, so gaps take today's defaults."""
    return blank(fields) | {k: v for k, v in data.items() if k in {f.name for f in fields}}
