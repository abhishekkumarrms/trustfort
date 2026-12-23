"""One set of endpoints for every content type: /articles, /projects, /services, /clients, ..."""

import uuid
from datetime import datetime
from typing import Any

from fastapi import APIRouter, Depends, Query
from pydantic import BaseModel
from sqlalchemy import func, or_, select, text
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from ...content.fields import blank
from ...content.resources import RESOURCES, Resource
from ...core.db import get_db
from ...core.errors import ApiError, conflict, forbidden, invalid, not_found
from ...models import Article, MediaAsset, PageSection, Service, User
from ...services import publishing as pub
from ...services.audit import record
from ...services.media import admin_media
from ..deps import current_user
from .pages import find_revision, revisions

router = APIRouter()


class ItemIn(BaseModel):
    data: dict[str, Any]
    version: int | None = None


class PublishIn(BaseModel):
    publish_at: datetime | None = None


class OrderIn(BaseModel):
    ids: list[uuid.UUID]


def can_edit(user: User, res: Resource, obj=None) -> bool:
    if user.can(f"{res.area}.edit"):
        return True
    # authors work on their own articles only
    return res.key == "articles" and user.can("articles.write") and (obj is None or obj.created_by_id == user.id)


def can_read(user: User, res: Resource) -> bool:
    # writers choose from categories, tags and authors; editors choose from services, clients and projects
    return (
        can_edit(user, res)
        or (res.area == "taxonomy" and user.can("articles.write"))
        or (res.area == "catalog" and user.can("pages.edit"))
    )


def make_routes(res: Resource) -> APIRouter:
    r = APIRouter(prefix=f"/{res.key}", tags=[res.plural.lower()])
    model, title = res.model, getattr(res.model, res.title)

    def reader(user: User = Depends(current_user)) -> User:
        if not can_read(user, res):
            raise forbidden()
        return user

    def publisher(user: User = Depends(current_user)) -> User:
        if not user.can(f"{res.area}.publish"):
            raise forbidden()
        return user

    def load(db: Session, item_id: uuid.UUID, user: User | None = None):
        obj = db.get(model, item_id)
        if not obj:
            raise not_found(f"This {res.singular.lower()}")
        if user and not can_edit(user, res, obj):
            raise forbidden()
        return obj

    def thumbnails(db: Session, rows: list) -> dict[uuid.UUID, str | None]:
        column = next((c for c in ("cover_id", "logo_id", "image_id", "photo_id") if hasattr(model, c)), None)
        ids = [getattr(o, column) for o in rows if getattr(o, column)] if column else []
        found = (
            {a.id: admin_media(a)["thumbnail"] for a in db.scalars(select(MediaAsset).where(MediaAsset.id.in_(ids)))}
            if ids
            else {}
        )
        return {o.id: found.get(getattr(o, column)) if column else None for o in rows}

    def row(obj, thumb: str | None, user: User) -> dict:
        out = {
            "id": str(obj.id),
            "title": getattr(obj, res.title).replace("\n", " "),
            "thumbnail": thumb,
            "updated_at": obj.updated_at,
            "can_edit": can_edit(user, res, obj),
        }
        for key in ("slug", "category", "client_name", "company", "industry", "is_featured", "is_approved", "role"):
            if hasattr(obj, key) and key in {f.name for f in res.fields} and not hasattr(model, f"{key}_id"):
                out[key] = getattr(obj, key)
        if res.publishable:
            out |= {
                "status": obj.status,
                "published_at": obj.published_at,
                "has_changes": obj.published is not None and pub.resource_changed(obj, res),
            }
        return out

    def detail(db: Session, obj, user: User) -> dict:
        data = pub.dump(obj, res)
        out = row(obj, thumbnails(db, [obj])[obj.id], user) | {
            "data": data,
            "fields": [f.to_dict() for f in res.fields],
        }
        if res.publishable:
            live = obj.published or {}
            out |= {"version": obj.version, "live_path": None, "can_publish": user.can(f"{res.area}.publish")}
            if obj.published and type(obj) in pub.PUBLIC_PATHS:
                out["live_path"] = pub.PUBLIC_PATHS[type(obj)] + live["slug"]
        return out

    def commit(db: Session) -> None:
        try:
            db.commit()
        except IntegrityError as error:
            db.rollback()
            raise conflict("Another item already uses this name or web address.") from error

    @r.get("")
    def list_items(
        q: str = "",
        status: str | None = None,
        category: uuid.UUID | None = None,
        author: uuid.UUID | None = None,
        page: int = Query(1, ge=1),
        size: int = Query(20, ge=1, le=200),
        user: User = Depends(reader),
        db: Session = Depends(get_db),
    ):
        where = []
        if q.strip():
            term = q.strip().replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_")
            where.append(or_(*(getattr(model, c).ilike(f"%{term}%") for c in res.search)))
        if res.publishable:
            if status:
                where.append(model.status == status)
            else:
                where.append(model.status != "archived")
        if model is Article:
            if category:
                where.append(Article.category_id == category)
            if author:
                where.append(Article.author_id == author)
            if not user.can("articles.edit"):
                where.append(Article.created_by_id == user.id)
        order = (
            (model.position, model.created_at)
            if res.sortable
            else (model.updated_at.desc(),)
            if res.publishable
            else (func.lower(title),)
        )
        total = db.scalar(select(func.count()).select_from(model).where(*where))
        rows = list(db.scalars(select(model).where(*where).order_by(*order).offset((page - 1) * size).limit(size)))
        thumbs = thumbnails(db, rows)
        return {
            "items": [row(o, thumbs[o.id], user) for o in rows],
            "total": total,
            "page": page,
            "pages": max(1, -(-total // size)),
        }

    @r.get("/new", summary="A blank item and its fields")
    def new_item(user: User = Depends(reader)):
        return {
            "data": blank(res.fields),
            "fields": [f.to_dict() for f in res.fields],
            "can_publish": user.can(f"{res.area}.publish"),
        }

    @r.post("", status_code=201)
    def create_item(body: ItemIn, user: User = Depends(current_user), db: Session = Depends(get_db)):
        if not can_edit(user, res):
            raise forbidden()
        obj = model(id=uuid.uuid4())
        if res.publishable:
            obj.created_by_id = user.id
            obj.position = (db.scalar(select(func.max(model.position))) or 0) + 1
        with db.no_autoflush:
            pub.apply(db, obj, res, body.data)
        db.add(obj)
        record(
            db,
            user,
            "create",
            res.key,
            obj.id,
            f"Created {res.singular.lower()} “{getattr(obj, res.title)}”".replace("\n", " "),
        )
        commit(db)
        db.refresh(obj)
        return detail(db, obj, user)

    if res.sortable:

        @r.put("/order", status_code=204, summary="Change the order shown on the website")
        def reorder(body: OrderIn, user: User = Depends(publisher), db: Session = Depends(get_db)):
            rows = {o.id: o for o in db.scalars(select(model).where(model.status != "archived"))}
            if set(body.ids) != set(rows) or len(body.ids) != len(rows):
                raise invalid({"ids": "The list is out of date. Reload and try again."})
            for i, item_id in enumerate(body.ids):
                rows[item_id].position = i
            record(db, user, "reorder", res.key, "", f"Changed the order of {res.plural.lower()}")
            db.commit()

    @r.get("/{item_id}")
    def get_item(item_id: uuid.UUID, user: User = Depends(reader), db: Session = Depends(get_db)):
        return detail(db, load(db, item_id, user if res.key == "articles" else None), user)

    @r.put("/{item_id}")
    def save_item(item_id: uuid.UUID, body: ItemIn, user: User = Depends(current_user), db: Session = Depends(get_db)):
        obj = load(db, item_id, user)
        if res.publishable:
            pub.check_version(obj.version, body.version)
            obj.version += 1
        with db.no_autoflush:
            pub.apply(db, obj, res, body.data)
        record(
            db,
            user,
            "save",
            res.key,
            obj.id,
            f"Saved {res.singular.lower()} “{getattr(obj, res.title)}”".replace("\n", " "),
        )
        commit(db)
        db.refresh(obj)
        return detail(db, obj, user)

    @r.delete("/{item_id}", status_code=204)
    def delete_item(item_id: uuid.UUID, user: User = Depends(current_user), db: Session = Depends(get_db)):
        obj = load(db, item_id, user)
        if res.publishable and obj.published is not None and not user.can(f"{res.area}.publish"):
            raise ApiError(403, "forbidden", "Ask an editor to unpublish this first.")
        if where := used_in(db, res, obj):
            raise conflict(f"This {res.singular.lower()} is used in {where}. Remove it there first.")
        name = getattr(obj, res.title).replace("\n", " ")
        db.delete(obj)
        record(db, user, "delete", res.key, item_id, f"Deleted {res.singular.lower()} “{name}”")
        db.commit()

    if res.publishable:

        @r.post("/{item_id}/publish")
        def publish_item(
            item_id: uuid.UUID,
            body: PublishIn | None = None,
            user: User = Depends(publisher),
            db: Session = Depends(get_db),
        ):
            obj = load(db, item_id, user)
            at = body.publish_at if body else None
            if at and res.key != "articles":
                raise invalid({"publish_at": "Only articles can be scheduled."})
            if at and at.tzinfo is None:
                raise invalid({"publish_at": "Include a time zone."})
            pub.publish_resource(db, user, res, obj, at)
            commit(db)
            db.refresh(obj)
            return detail(db, obj, user)

        @r.post("/{item_id}/unpublish")
        def unpublish_item(item_id: uuid.UUID, user: User = Depends(publisher), db: Session = Depends(get_db)):
            obj = load(db, item_id, user)
            pub.withdraw(db, user, res, obj, "draft")
            db.commit()
            db.refresh(obj)
            return detail(db, obj, user)

        @r.post("/{item_id}/archive")
        def archive_item(item_id: uuid.UUID, user: User = Depends(publisher), db: Session = Depends(get_db)):
            obj = load(db, item_id, user)
            pub.withdraw(db, user, res, obj, "archived")
            db.commit()
            db.refresh(obj)
            return detail(db, obj, user)

        @r.get("/{item_id}/revisions")
        def item_revisions(item_id: uuid.UUID, user: User = Depends(current_user), db: Session = Depends(get_db)):
            return revisions(db, res.key, load(db, item_id, user).id)

        @r.post("/{item_id}/revisions/{revision_id}/restore")
        def restore_item(
            item_id: uuid.UUID,
            revision_id: uuid.UUID,
            user: User = Depends(current_user),
            db: Session = Depends(get_db),
        ):
            obj = load(db, item_id, user)
            revision = find_revision(db, res.key, obj.id, revision_id)
            with db.no_autoflush:
                pub.apply(db, obj, res, pub.restored(res.fields, revision.data))
            obj.version += 1
            record(
                db,
                user,
                "restore",
                res.key,
                obj.id,
                f"Restored an earlier version of “{getattr(obj, res.title)}”".replace("\n", " "),
            )
            commit(db)
            db.refresh(obj)
            return detail(db, obj, user)

    return r


def used_in(db: Session, res: Resource, obj) -> str | None:
    """Live content that points at this item by id."""
    from sqlalchemy import Text, cast

    if res.key in ("clients", "projects"):
        needle = f"%{obj.id}%"
        rows = select(PageSection.id).where(
            or_(cast(PageSection.draft, Text).like(needle), cast(PageSection.published, Text).like(needle))
        )
        if db.scalar(rows.limit(1)):
            return "the homepage logo strip" if res.key == "clients" else "the About page"
    if res.model is Service:
        count = db.scalar(text("SELECT count(*) FROM project_services WHERE service_id = :id").bindparams(id=obj.id))
        if count:
            return f"{count} project{'s' if count > 1 else ''}"
    return None


for resource in RESOURCES.values():
    router.include_router(make_routes(resource))
