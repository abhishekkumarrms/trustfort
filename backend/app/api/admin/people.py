"""Users, roles and the activity log."""

import uuid

from fastapi import APIRouter, Depends, Query
from pydantic import BaseModel, EmailStr, Field
from sqlalchemy import delete, func, select
from sqlalchemy.orm import Session

from ...content.permissions import PERMISSIONS
from ...core.db import get_db
from ...core.errors import ApiError, conflict, forbidden, invalid, not_found
from ...core.security import MIN_PASSWORD, hash_password
from ...models import AuditLog, Permission, Role, User, UserSession
from ...services.audit import record
from ..deps import require

router = APIRouter()
manage = require("users.manage")


class UserIn(BaseModel):
    name: str = Field(min_length=1, max_length=120)
    email: EmailStr
    role: str
    password: str = Field(max_length=200)


class UserChange(BaseModel):
    name: str | None = Field(None, min_length=1, max_length=120)
    email: EmailStr | None = None
    role: str | None = None
    is_active: bool | None = None
    password: str | None = Field(None, max_length=200)


class RoleIn(BaseModel):
    permissions: list[str]


def _user(u: User) -> dict:
    return {
        "id": str(u.id),
        "name": u.name,
        "email": u.email,
        "role": {"key": u.role.key, "name": u.role.name},
        "is_active": u.is_active,
        "must_change_password": u.must_change_password,
        "last_login_at": u.last_login_at,
        "created_at": u.created_at,
    }


def _role(db: Session, key: str, actor: User) -> Role:
    role = db.scalar(select(Role).where(Role.key == key))
    if not role:
        raise invalid({"role": "Choose a role."})
    if not actor.role.key == "super_admin":
        # nobody can hand out more access than they have themselves
        if role.key == "super_admin" or any(not actor.can(p.code) for p in role.permissions):
            raise forbidden()
    return role


def _outranked(user: User, actor: User) -> None:
    """Nobody can change the account of someone with more access, or they could take it over with a new password."""
    if actor.role.key == "super_admin":
        return
    if user.role.key == "super_admin" or any(not actor.can(p.code) for p in user.role.permissions):
        raise forbidden()


def _password(value: str) -> str:
    if len(value) < MIN_PASSWORD:
        raise invalid({"password": f"Use at least {MIN_PASSWORD} characters."})
    return hash_password(value)


def _email_free(db: Session, email: str, own_id: uuid.UUID | None = None) -> str:
    email = email.lower()
    if db.scalar(select(User.id).where(User.email == email, User.id != own_id)):
        raise conflict("This email is already used.", {"email": "This email is already used."})
    return email


@router.get("/users", tags=["users"])
def list_users(_: User = Depends(manage), db: Session = Depends(get_db)):
    return {"items": [_user(u) for u in db.scalars(select(User).order_by(func.lower(User.name)))]}


@router.post("/users", status_code=201, tags=["users"])
def create_user(body: UserIn, actor: User = Depends(manage), db: Session = Depends(get_db)):
    role = _role(db, body.role, actor)
    user = User(
        name=" ".join(body.name.split()),
        email=_email_free(db, body.email),
        role_id=role.id,
        password_hash=_password(body.password),
        must_change_password=True,
    )
    db.add(user)
    db.flush()
    record(db, actor, "create", "user", user.id, f"Added {user.name} as {role.name}")
    db.commit()
    db.refresh(user)
    return _user(user)


@router.patch("/users/{user_id}", tags=["users"])
def update_user(user_id: uuid.UUID, body: UserChange, actor: User = Depends(manage), db: Session = Depends(get_db)):
    user = db.get(User, user_id)
    if not user:
        raise not_found("This user")
    _outranked(user, actor)
    if user.id == actor.id and (body.role not in (None, user.role.key) or body.is_active is False):
        raise ApiError(409, "conflict", "You cannot change your own role or access.")
    # serialises changes, so two requests cannot remove the last two Super Admins at once
    db.scalars(select(Role).where(Role.key == "super_admin").with_for_update()).one()
    notes = []
    if body.name:
        user.name = " ".join(body.name.split())
    if body.email:
        user.email = _email_free(db, body.email, user.id)
    if body.role and body.role != user.role.key:
        role = _role(db, body.role, actor)
        notes.append(f"role {user.role.name} to {role.name}")
        user.role_id = role.id
    if body.is_active is not None and body.is_active != user.is_active:
        user.is_active = body.is_active
        notes.append("access on" if body.is_active else "access off")
    if body.password:
        user.password_hash, user.must_change_password = _password(body.password), user.id != actor.id
        notes.append("new password")
    db.flush()
    admins = select(func.count()).select_from(User).join(Role).where(Role.key == "super_admin", User.is_active)
    if not db.scalar(admins):
        raise conflict("Keep at least one active Super Admin.")
    if body.password or body.is_active is False:
        db.execute(delete(UserSession).where(UserSession.user_id == user.id))
    record(db, actor, "user", "user", user.id, f"Updated {user.name}" + (f": {', '.join(notes)}" if notes else ""))
    db.commit()
    db.refresh(user)
    return _user(user)


@router.get("/roles", tags=["users"])
def list_roles(_: User = Depends(manage), db: Session = Depends(get_db)):
    counts = dict(db.execute(select(User.role_id, func.count()).group_by(User.role_id)).all())
    everything = [code for code, _, _ in PERMISSIONS]
    rows = sorted(db.scalars(select(Role)), key=lambda r: -len(r.permissions) - (r.key == "super_admin"))
    return {
        "permissions": [{"code": c, "label": label, "area": area} for c, label, area in PERMISSIONS],
        "items": [
            {
                "key": r.key,
                "name": r.name,
                "users": counts.get(r.id, 0),
                "locked": r.key == "super_admin",
                "permissions": everything if r.key == "super_admin" else [p.code for p in r.permissions],
            }
            for r in rows
        ],
    }


@router.put("/roles/{key}", tags=["users"])
def save_role(key: str, body: RoleIn, actor: User = Depends(manage), db: Session = Depends(get_db)):
    if actor.role.key != "super_admin":
        raise forbidden()
    role = db.scalar(select(Role).where(Role.key == key))
    if not role or role.key == "super_admin":
        raise ApiError(409, "conflict", "This role cannot be changed.")
    wanted = set(body.permissions)
    found = list(db.scalars(select(Permission).where(Permission.code.in_(wanted))))
    if len(found) != len(wanted):
        raise invalid({"permissions": "Choose permissions from the list."})
    role.permissions = found
    record(db, actor, "permissions", "role", role.id, f"Changed the permissions of {role.name}")
    db.commit()
    return list_roles(actor, db)


@router.get("/logs", tags=["activity"])
def list_logs(
    q: str = "",
    action: str | None = None,
    page: int = Query(1, ge=1),
    _: User = Depends(require("logs.view")),
    db: Session = Depends(get_db),
):
    where = []
    if q.strip():
        term = "%" + q.strip().replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_") + "%"
        where.append(AuditLog.summary.ilike(term) | AuditLog.user_name.ilike(term))
    if action:
        where.append(AuditLog.action == action)
    total = db.scalar(select(func.count()).select_from(AuditLog).where(*where))
    rows = db.scalars(
        select(AuditLog).where(*where).order_by(AuditLog.created_at.desc()).offset((page - 1) * 50).limit(50)
    )
    return {
        "items": [
            {"id": str(r.id), "user": r.user_name, "action": r.action, "summary": r.summary, "created_at": r.created_at}
            for r in rows
        ],
        "total": total,
        "page": page,
        "pages": max(1, -(-total // 50)),
    }
