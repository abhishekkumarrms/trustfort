"""Website settings, menus and redirects. These go live when saved."""

import uuid
from datetime import UTC, datetime
from typing import Any

from fastapi import APIRouter, Depends
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.orm import Session

from ...content.fields import valid_link
from ...content.sections import SETTINGS
from ...core.db import get_db
from ...core.errors import conflict, invalid, not_found
from ...models import NavigationItem, NavigationMenu, Redirect, SiteSetting, User
from ...services import publishing as pub
from ...services.audit import add_revision, record
from ..deps import require
from .pages import find_revision, revisions

router = APIRouter(tags=["settings"])
manage = require("settings.manage")


class SettingIn(BaseModel):
    data: dict[str, Any]
    version: int | None = None


class MenuItemIn(BaseModel):
    label: str = Field(max_length=60)
    url: str = Field(max_length=500)
    is_visible: bool = True


class MenuIn(BaseModel):
    items: list[MenuItemIn] = Field(max_length=12)


class RedirectIn(BaseModel):
    from_path: str = Field(max_length=300)
    to_path: str = Field(max_length=500)
    is_permanent: bool = True


def _setting(db: Session, key: str) -> SiteSetting:
    row = db.get(SiteSetting, key) if key in SETTINGS else None
    if not row:
        raise not_found("This setting")
    return row


def _detail(row: SiteSetting) -> dict:
    spec = SETTINGS[row.key]
    return {
        "key": row.key,
        "name": spec.name,
        "help": spec.help,
        "fields": [f.to_dict() for f in spec.fields],
        "data": pub.restored(spec.fields, row.value),
        "version": row.version,
        "updated_at": row.updated_at,
    }


@router.get("/settings/{key}")
def get_setting(key: str, _: User = Depends(manage), db: Session = Depends(get_db)):
    return _detail(_setting(db, key))


def _store(db: Session, user: User, row: SiteSetting, data: dict, verb: str) -> dict:
    spec = SETTINGS[row.key]
    row.value = pub.checked(db, spec.fields, data, strict=True)
    row.version += 1
    row.updated_at = datetime.now(UTC)
    add_revision(db, user, "setting", row.key, row.value)
    record(db, user, "settings", "setting", row.key, f"{verb} {spec.name} settings")
    db.commit()
    db.refresh(row)
    return _detail(row)


@router.put("/settings/{key}")
def save_setting(key: str, body: SettingIn, user: User = Depends(manage), db: Session = Depends(get_db)):
    row = _setting(db, key)
    pub.check_version(row.version, body.version)
    return _store(db, user, row, body.data, "Changed")


@router.get("/settings/{key}/revisions")
def setting_revisions(key: str, _: User = Depends(manage), db: Session = Depends(get_db)):
    return revisions(db, "setting", _setting(db, key).key)


@router.post("/settings/{key}/revisions/{revision_id}/restore")
def restore_setting(key: str, revision_id: uuid.UUID, user: User = Depends(manage), db: Session = Depends(get_db)):
    row = _setting(db, key)
    old = find_revision(db, "setting", key, revision_id)
    return _store(db, user, row, pub.restored(SETTINGS[key].fields, old.data), "Restored")


# ---------- Menus ----------
def _menu(menu: NavigationMenu) -> dict:
    return {
        "key": menu.key,
        "name": menu.name,
        "items": [{"id": str(i.id), "label": i.label, "url": i.url, "is_visible": i.is_visible} for i in menu.items],
    }


@router.get("/navigation")
def get_navigation(_: User = Depends(manage), db: Session = Depends(get_db)):
    return {"items": [_menu(m) for m in db.scalars(select(NavigationMenu).order_by(NavigationMenu.key.desc()))]}


@router.put("/navigation/{key}")
def save_navigation(key: str, body: MenuIn, user: User = Depends(manage), db: Session = Depends(get_db)):
    menu = db.scalar(select(NavigationMenu).where(NavigationMenu.key == key))
    if not menu:
        raise not_found("This menu")
    errors = {}
    for i, item in enumerate(body.items):
        item.label, item.url = " ".join(item.label.split()), item.url.strip()
        if not item.label:
            errors[f"items.{i}.label"] = "Enter a label."
        if not valid_link(item.url):
            errors[f"items.{i}.url"] = "Enter a page path such as /contact, or a full web address."
    if errors:
        raise invalid(errors)
    menu.items = [NavigationItem(**item.model_dump(), position=i) for i, item in enumerate(body.items)]
    record(db, user, "settings", "navigation", menu.id, f"Changed the {menu.name.lower()}")
    db.commit()
    db.refresh(menu)
    return _menu(menu)


# ---------- Redirects ----------
def _redirect(r: Redirect) -> dict:
    return {"id": str(r.id), "from_path": r.from_path, "to_path": r.to_path, "is_permanent": r.is_permanent}


@router.get("/redirects")
def list_redirects(_: User = Depends(manage), db: Session = Depends(get_db)):
    return {"items": [_redirect(r) for r in db.scalars(select(Redirect).order_by(Redirect.from_path))]}


@router.post("/redirects", status_code=201)
def create_redirect(body: RedirectIn, user: User = Depends(manage), db: Session = Depends(get_db)):
    source, target = "/" + body.from_path.strip().strip("/"), body.to_path.strip()
    if source == "/" or not valid_link(source) or "?" in source:
        raise invalid({"from_path": "Enter a path such as /old-page."})
    if not valid_link(target):
        raise invalid({"to_path": "Enter a page path such as /contact, or a full web address."})
    # follow the chain so a visitor can never be sent in circles
    seen, step = {source}, target.rstrip("/") or "/"
    while step:
        if step in seen:
            raise invalid({"to_path": "This would send visitors in a circle."})
        seen.add(step)
        step = db.scalar(select(Redirect.to_path).where(Redirect.from_path == step))
    if db.scalar(select(Redirect.id).where(Redirect.from_path == source)):
        raise conflict("This path already has a redirect.", {"from_path": "This path already has a redirect."})
    row = Redirect(from_path=source, to_path=target, is_permanent=body.is_permanent)
    db.add(row)
    db.flush()
    record(db, user, "create", "redirect", row.id, f"Redirected {source} to {target}")
    db.commit()
    return _redirect(row)


@router.delete("/redirects/{redirect_id}", status_code=204)
def delete_redirect(redirect_id: uuid.UUID, user: User = Depends(manage), db: Session = Depends(get_db)):
    row = db.get(Redirect, redirect_id)
    if not row:
        raise not_found("This redirect")
    db.delete(row)
    record(db, user, "delete", "redirect", redirect_id, f"Removed the redirect from {row.from_path}")
    db.commit()
