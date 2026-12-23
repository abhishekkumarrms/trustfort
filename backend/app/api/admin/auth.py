from datetime import UTC, datetime

from fastapi import APIRouter, Depends, Request, Response
from pydantic import BaseModel, Field
from sqlalchemy import delete, select
from sqlalchemy.orm import Session

from ...core.config import get_settings
from ...core.db import get_db
from ...core.errors import ApiError, invalid
from ...core.security import MIN_PASSWORD, hash_password, make_preview_token, verify_password
from ...models import User, UserSession
from ...services import ratelimit
from ...services.audit import record
from ..deps import client_ip, cookie_name, current_session, current_user, open_session

router = APIRouter(prefix="/auth", tags=["sign in"])


class Login(BaseModel):
    email: str = Field(max_length=254)
    password: str = Field(max_length=200)


class PasswordChange(BaseModel):
    current_password: str = Field(max_length=200)
    new_password: str = Field(max_length=200)


def account(session: UserSession) -> dict:
    user = session.user
    codes = [p.code for p in user.role.permissions]
    if user.role.key == "super_admin":
        from ...content.permissions import PERMISSIONS

        codes = [code for code, _, _ in PERMISSIONS]
    return {
        "user": {
            "id": str(user.id),
            "name": user.name,
            "email": user.email,
            "role": {"key": user.role.key, "name": user.role.name},
            "must_change_password": user.must_change_password,
        },
        "permissions": sorted(codes),
        "csrf_token": session.csrf_token,
        "site_url": get_settings().site_url.rstrip("/"),
    }


@router.post("/login")
def login(body: Login, request: Request, response: Response, db: Session = Depends(get_db)):
    s, email = get_settings(), body.email.strip().lower()
    ip = client_ip(request)
    ratelimit.hit(db, f"login:{ip}", s.login_attempts * 3, s.login_window_minutes)
    ratelimit.hit(db, f"login:{ip}:{email[:100]}", s.login_attempts, s.login_window_minutes)
    user = db.scalar(select(User).where(User.email == email))
    if not verify_password(body.password, user.password_hash if user else None) or not user.is_active:
        raise ApiError(401, "wrong_login", "The email or password is not correct.")
    ratelimit.clear(db, f"login:{ip}:{email[:100]}")
    user.last_login_at = datetime.now(UTC)
    session = open_session(db, response, user)
    record(db, user, "sign_in", "user", user.id, "Signed in")
    db.commit()
    db.refresh(session)
    return account(session)


@router.post("/logout", status_code=204)
def logout(response: Response, session: UserSession = Depends(current_session), db: Session = Depends(get_db)):
    db.delete(session)
    db.commit()
    response.delete_cookie(cookie_name(), path="/", secure=get_settings().secure_cookies, httponly=True, samesite="lax")


@router.get("/me")
def me(session: UserSession = Depends(current_session)):
    return account(session)


@router.post("/password")
def change_password(
    body: PasswordChange,
    response: Response,
    session: UserSession = Depends(current_session),
    db: Session = Depends(get_db),
):
    user = session.user
    ratelimit.hit(db, f"password:{user.id}", 10, 15)
    if not verify_password(body.current_password, user.password_hash):
        raise invalid({"current_password": "This password is not correct."})
    if len(body.new_password) < MIN_PASSWORD:
        raise invalid({"new_password": f"Use at least {MIN_PASSWORD} characters."})
    if body.new_password == body.current_password:
        raise invalid({"new_password": "Choose a different password."})
    user.password_hash, user.must_change_password = hash_password(body.new_password), False
    # every other device is signed out
    db.execute(delete(UserSession).where(UserSession.user_id == user.id))
    fresh = open_session(db, response, user)
    record(db, user, "password", "user", user.id, "Changed their password")
    db.commit()
    db.refresh(fresh)
    return account(fresh)


@router.post("/preview-token", tags=["preview"], summary="A link to view unpublished content for one hour")
def preview_token(user: User = Depends(current_user)):
    if not any(user.can(p) for p in ("pages.edit", "catalog.edit", "articles.write", "articles.edit")):
        raise ApiError(403, "forbidden", "You do not have access to this.")
    return {"token": make_preview_token(str(user.id)), "site_url": get_settings().site_url.rstrip("/")}
