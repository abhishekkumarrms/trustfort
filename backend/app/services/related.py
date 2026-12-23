"""Related work: the buttons under each service, and the picture each one shows."""

import uuid
from datetime import UTC, datetime

from sqlalchemy.orm import Session

from ..content.fields import Field
from ..core.errors import invalid
from ..models import Service, ServiceRelatedWork, User
from .audit import record
from .publishing import check_version, checked, slugify

MAX_ITEMS = 12
ITEM = (
    Field("title", "Title", required=True, max=60),
    Field("slug", "Reference", "slug", max=120),
    Field("image", "Image", "image"),
    Field("alt", "Image description", max=300),
    Field("project", "Project", "ref", resource="projects"),
    Field("is_active", "Show on the website", "bool", default=True),
)
FIELDS = (Field("items", "Related work", "list", max=MAX_ITEMS, fields=ITEM),)


def dump(item: ServiceRelatedWork) -> dict:
    return {
        "id": str(item.id),
        "title": item.title,
        "slug": item.slug,
        "image": str(item.image_id) if item.image_id else None,
        "alt": item.alt,
        "project": str(item.project_id) if item.project_id else None,
        "is_active": item.is_active,
    }


def live_copy(service: Service) -> list[dict]:
    """What publishing would put on the website."""
    return [dump(i) for i in service.related if i.is_active]


def changed(service: Service) -> bool:
    return (service.related_published or []) != live_copy(service)


def save(db: Session, user: User | None, service: Service, items: list[dict], version: int | None = None) -> None:
    """Replaces the working copy. Items keep their id; one without an id is new."""
    check_version(service.related_version, version)
    clean = checked(db, FIELDS, {"items": items}, strict=False)["items"]
    own = {str(i.id): i for i in service.related}
    errors: dict[str, str] = {}
    rows, slugs, seen = [], set(), set()
    for i, (raw, data) in enumerate(zip(items, clean, strict=True)):
        item_id = str(raw.get("id") or "")
        # an id from another service is never taken over
        if item_id and (item_id not in own or item_id in seen):
            errors[f"items.{i}"] = "This item belongs to another service or was removed. Reload and try again."
            continue
        seen.add(item_id)
        if not data["title"]:
            errors[f"items.{i}.title"] = "Title is required."
        slug = base = data["slug"] or slugify(data["title"]) or "item"
        if data["slug"] and slug in slugs:
            errors[f"items.{i}.slug"] = "Another item already uses this reference."
        n = 2
        while slug in slugs:
            slug, n = f"{base}-{n}", n + 1
        slugs.add(slug)
        row = own.get(item_id) or ServiceRelatedWork(id=uuid.uuid4())
        row.title, row.slug, row.alt, row.is_active, row.position = (
            data["title"],
            slug,
            data["alt"],
            data["is_active"],
            i,
        )
        row.image_id = uuid.UUID(data["image"]) if data["image"] else None
        row.project_id = uuid.UUID(data["project"]) if data["project"] else None
        rows.append(row)
    if errors:
        db.rollback()
        raise invalid(errors, next(iter(errors.values())))
    service.related = rows
    service.related_version = (service.related_version or 1) + 1
    record(db, user, "save", "related-work", service.id, f"Saved related work for {service.name}")


def publish(db: Session, user: User | None, service: Service) -> None:
    checked(db, FIELDS, {"items": live_copy(service)}, strict=True)
    service.related_published = live_copy(service)
    service.related_published_at = datetime.now(UTC)
    service.related_version = (service.related_version or 1) + 1
    record(db, user, "publish", "related-work", service.id, f"Published related work for {service.name}")
