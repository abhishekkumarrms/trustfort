"""Related work for each service. Every service has its own collection."""

import uuid
from typing import Any

from fastapi import APIRouter, Depends
from pydantic import BaseModel
from sqlalchemy import select
from sqlalchemy.orm import Session

from ...core.db import get_db
from ...core.errors import invalid, not_found
from ...models import Service, ServiceRelatedWork, User
from ...services import related
from ..deps import require

router = APIRouter(tags=["related work"])
read = require("catalog.edit", "catalog.publish")
edit, publish = require("catalog.edit"), require("catalog.publish")


class ItemsIn(BaseModel):
    items: list[dict[str, Any]]
    version: int | None = None


class ItemIn(BaseModel):
    title: str | None = None
    slug: str | None = None
    image: uuid.UUID | None = None
    alt: str | None = None
    project: uuid.UUID | None = None
    is_active: bool | None = None

    def changes(self) -> dict:
        return self.model_dump(mode="json", exclude_unset=True)


class OrderIn(BaseModel):
    ids: list[uuid.UUID]


def _service(db: Session, service_id: uuid.UUID) -> Service:
    service = db.get(Service, service_id, with_for_update={"of": Service})
    if not service:
        raise not_found("This service")
    return service


def _owner(db: Session, item_id: uuid.UUID) -> Service:
    item = db.get(ServiceRelatedWork, item_id)
    if not item:
        raise not_found("This item")
    return _service(db, item.service_id)


def _summary(s: Service) -> dict:
    return {
        "id": str(s.id),
        "name": s.name,
        "slug": s.slug,
        "total": len(s.related),
        "missing_images": sum(i.is_active and not i.image_id for i in s.related),
        "has_changes": related.changed(s),
        "is_live": s.published is not None,
    }


def _detail(s: Service, user: User) -> dict:
    return {
        **_summary(s),
        "items": [{**related.dump(i), "created_at": i.created_at, "updated_at": i.updated_at} for i in s.related],
        # shown while no item is chosen, and for items without a picture
        "default_image": str(s.home_image_id) if s.home_image_id else None,
        "max": related.MAX_ITEMS,
        "version": s.related_version,
        "published_at": s.related_published_at,
        "can_publish": user.can("catalog.publish"),
    }


def _store(db: Session, user: User, service: Service, items: list[dict], version: int | None = None) -> dict:
    related.save(db, user, service, items, version)
    db.commit()
    db.refresh(service)
    return _detail(service, user)


@router.get("/related-work", summary="Every service with the state of its related work")
def overview(_: User = Depends(read), db: Session = Depends(get_db)):
    rows = db.scalars(select(Service).where(Service.status != "archived").order_by(Service.position))
    return {"items": [_summary(s) for s in rows]}


@router.get("/services/{service_id}/related-work")
def get_items(service_id: uuid.UUID, user: User = Depends(read), db: Session = Depends(get_db)):
    return _detail(_service(db, service_id), user)


@router.put("/services/{service_id}/related-work", summary="Save the whole collection as a draft")
def save_items(service_id: uuid.UUID, body: ItemsIn, user: User = Depends(edit), db: Session = Depends(get_db)):
    return _store(db, user, _service(db, service_id), body.items, body.version)


@router.post("/services/{service_id}/related-work", status_code=201, summary="Add one item to the draft")
def add_item(service_id: uuid.UUID, body: ItemIn, user: User = Depends(edit), db: Session = Depends(get_db)):
    service = _service(db, service_id)
    return _store(db, user, service, [*map(related.dump, service.related), body.changes()])


@router.patch("/services/{service_id}/related-work/reorder")
def reorder(service_id: uuid.UUID, body: OrderIn, user: User = Depends(edit), db: Session = Depends(get_db)):
    service = _service(db, service_id)
    items = {i.id: related.dump(i) for i in service.related}
    if len(body.ids) != len(items) or set(body.ids) != set(items):
        raise invalid({"ids": "The list is out of date. Reload and try again."})
    return _store(db, user, service, [items[i] for i in body.ids])


@router.post("/services/{service_id}/related-work/publish")
def publish_items(service_id: uuid.UUID, user: User = Depends(publish), db: Session = Depends(get_db)):
    service = _service(db, service_id)
    related.publish(db, user, service)
    db.commit()
    db.refresh(service)
    return _detail(service, user)


@router.put("/related-work/{item_id}", summary="Change one item in the draft")
def update_item(item_id: uuid.UUID, body: ItemIn, user: User = Depends(edit), db: Session = Depends(get_db)):
    service = _owner(db, item_id)
    items = [related.dump(i) | (body.changes() if i.id == item_id else {}) for i in service.related]
    return _store(db, user, service, items)


@router.delete("/related-work/{item_id}", summary="Remove one item from the draft")
def remove_item(item_id: uuid.UUID, user: User = Depends(edit), db: Session = Depends(get_db)):
    service = _owner(db, item_id)
    return _store(db, user, service, [related.dump(i) for i in service.related if i.id != item_id])
