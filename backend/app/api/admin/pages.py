"""Pages, homepage sections and their versions."""

import uuid
from typing import Any

from fastapi import APIRouter, Depends
from pydantic import BaseModel
from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from ...content.sections import PAGES
from ...core.db import get_db
from ...core.errors import ApiError, invalid, not_found
from ...models import MediaAsset, Page, PageSection, Revision, User
from ...services import publishing as pub
from ...services.audit import record
from ...services.jobs import enqueue
from ..deps import require

router = APIRouter(tags=["pages"])
edit, publish = require("pages.edit"), require("pages.publish")


class SectionIn(BaseModel):
    data: dict[str, Any]
    is_visible: bool | None = None
    version: int | None = None


class OrderIn(BaseModel):
    keys: list[str]


class ProcessIn(BaseModel):
    media_id: uuid.UUID


def _page(db: Session, slug: str) -> Page:
    page = db.scalar(select(Page).where(Page.slug == slug).options(selectinload(Page.sections)))
    if not page or slug not in PAGES:
        raise not_found("This page")
    return page


def _section(db: Session, slug: str, key: str) -> PageSection:
    pub.section_spec(slug, key)
    section = next((s for s in _page(db, slug).sections if s.key == key), None)
    if not section:
        raise not_found("This section")
    return section


def _summary(section: PageSection) -> dict:
    spec = pub.section_spec(section.page.slug, section.key)
    return {
        "key": section.key,
        "name": spec.name,
        "help": spec.help,
        "editor": spec.editor,
        "movable": spec.movable,
        "hideable": spec.hideable,
        "is_visible": section.is_visible,
        "is_live": section.published is not None and section.published_visible,
        "has_changes": pub.section_changed(section),
        "published_at": section.published_at,
        "updated_at": section.updated_at,
        "version": section.version,
    }


def _detail(section: PageSection) -> dict:
    spec = pub.section_spec(section.page.slug, section.key)
    return {
        **_summary(section),
        "page": {"slug": section.page.slug, "name": section.page.name, "path": section.page.path},
        "fields": [f.to_dict() for f in spec.fields],
        "data": pub.restored(spec.fields, section.draft),
        "published": section.published,
    }


@router.get("/pages")
def list_pages(_: User = Depends(edit), db: Session = Depends(get_db)):
    pages = db.scalars(select(Page).options(selectinload(Page.sections))).all()
    order = list(PAGES)
    return {
        "items": [
            {"slug": p.slug, "name": p.name, "path": p.path, "changes": sum(pub.section_changed(s) for s in p.sections)}
            for p in sorted(pages, key=lambda p: order.index(p.slug))
        ]
    }


@router.get("/pages/{slug}")
def get_page(slug: str, _: User = Depends(edit), db: Session = Depends(get_db)):
    page = _page(db, slug)
    return {
        "slug": page.slug,
        "name": page.name,
        "path": page.path,
        "sections": [_summary(s) for s in page.sections],
        "order_changed": any(s.position != s.published_position for s in page.sections),
    }


@router.put("/pages/{slug}/order", summary="Save the order of movable sections")
def save_order(slug: str, body: OrderIn, user: User = Depends(edit), db: Session = Depends(get_db)):
    page = _page(db, slug)
    movable = [s for s in page.sections if pub.section_spec(slug, s.key).movable]
    if sorted(body.keys) != sorted(s.key for s in movable):
        raise invalid({"keys": "The list of sections is out of date. Reload and try again."})
    slots = sorted(s.position for s in movable)
    by_key = {s.key: s for s in movable}
    for slot, key in zip(slots, body.keys, strict=True):
        by_key[key].position = slot
    record(db, user, "save", "page", page.id, f"Changed the section order on {page.name}")
    db.commit()
    db.expire_all()
    return get_page(slug, user, db)


@router.post("/pages/{slug}/order/publish")
def publish_order(slug: str, user: User = Depends(publish), db: Session = Depends(get_db)):
    page = _page(db, slug)
    for section in page.sections:
        section.published_position = section.position
    record(db, user, "publish", "page", page.id, f"Published the section order on {page.name}")
    db.commit()
    return get_page(slug, user, db)


@router.get("/pages/{slug}/sections/{key}")
def get_section(slug: str, key: str, _: User = Depends(edit), db: Session = Depends(get_db)):
    return _detail(_section(db, slug, key))


@router.put("/pages/{slug}/sections/{key}", summary="Save a working copy")
def save_section(slug: str, key: str, body: SectionIn, user: User = Depends(edit), db: Session = Depends(get_db)):
    section = _section(db, slug, key)
    pub.save_section(db, user, section, body.data, body.is_visible, body.version)
    db.commit()
    db.refresh(section)
    return _detail(section)


@router.post("/pages/{slug}/sections/{key}/publish")
def publish_section(slug: str, key: str, user: User = Depends(publish), db: Session = Depends(get_db)):
    section = _section(db, slug, key)
    pub.publish_section(db, user, section)
    db.commit()
    db.refresh(section)
    return _detail(section)


@router.post("/pages/{slug}/sections/{key}/discard", summary="Return the working copy to the live version")
def discard_section(slug: str, key: str, user: User = Depends(edit), db: Session = Depends(get_db)):
    section = _section(db, slug, key)
    if section.published is None:
        raise ApiError(409, "conflict", "This section has not been published yet.")
    section.draft, section.is_visible = section.published, section.published_visible
    section.version += 1
    record(db, user, "discard", "section", section.id, f"Discarded changes to {pub.section_spec(slug, key).name}")
    db.commit()
    db.refresh(section)
    return _detail(section)


@router.get("/pages/{slug}/sections/{key}/revisions")
def section_revisions(slug: str, key: str, _: User = Depends(edit), db: Session = Depends(get_db)):
    return revisions(db, "section", _section(db, slug, key).id)


@router.post("/pages/{slug}/sections/{key}/revisions/{revision_id}/restore")
def restore_section(
    slug: str, key: str, revision_id: uuid.UUID, user: User = Depends(edit), db: Session = Depends(get_db)
):
    section = _section(db, slug, key)
    revision = find_revision(db, "section", section.id, revision_id)
    spec = pub.section_spec(slug, key)
    section.draft = pub.checked(db, spec.fields, pub.restored(spec.fields, revision.data), strict=False)
    section.version += 1
    record(db, user, "restore", "section", section.id, f"Restored an earlier version of {spec.name}")
    db.commit()
    db.refresh(section)
    return _detail(section)


def revisions(db: Session, entity_type: str, entity_id: object) -> dict:
    rows = db.scalars(
        select(Revision)
        .where(Revision.entity_type == entity_type, Revision.entity_id == str(entity_id))
        .order_by(Revision.created_at.desc())
        .limit(50)
    )
    return {"items": [{"id": str(r.id), "created_at": r.created_at, "user": r.user_name} for r in rows]}


def find_revision(db: Session, entity_type: str, entity_id: object, revision_id: uuid.UUID) -> Revision:
    revision = db.get(Revision, revision_id)
    if not revision or (revision.entity_type, revision.entity_id) != (entity_type, str(entity_id)):
        raise not_found("This version")
    return revision


# ---------- Short addresses for the homepage ----------
@router.get("/homepage/{key}", tags=["homepage"])
def get_home_section(key: str, user: User = Depends(edit), db: Session = Depends(get_db)):
    return get_section("home", key, user, db)


@router.put("/homepage/{key}", tags=["homepage"], summary="hero, photo-carousel, client-logos and the other sections")
def save_home_section(key: str, body: SectionIn, user: User = Depends(edit), db: Session = Depends(get_db)):
    return save_section("home", key, body, user, db)


@router.post("/homepage/{key}/publish", tags=["homepage"])
def publish_home_section(key: str, user: User = Depends(publish), db: Session = Depends(get_db)):
    return publish_section("home", key, user, db)


@router.post("/hero/process", status_code=202, tags=["homepage"], summary="Process a video again")
def process_video(body: ProcessIn, user: User = Depends(require("media.upload")), db: Session = Depends(get_db)):
    from ...services.media import admin_media

    asset = db.get(MediaAsset, body.media_id, with_for_update={"of": MediaAsset})
    if not asset or asset.kind != "video":
        raise not_found("This video")
    if asset.status in ("uploaded", "processing"):
        raise ApiError(409, "conflict", "This video is already being processed.")
    asset.status, asset.error = "uploaded", None
    enqueue(db, "process_video", {"media_id": str(asset.id), "checksum": asset.checksum})
    record(db, user, "process", "media", asset.id, f"Processed {asset.filename} again")
    db.commit()
    db.refresh(asset)
    return admin_media(asset)
