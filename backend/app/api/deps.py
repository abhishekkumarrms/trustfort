import secrets
from datetime import UTC, datetime, timedelta

from fastapi import Depends, Request, Response
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..core.config import get_settings
from ..core.db import get_db
from ..core.errors import ApiError, forbidden
from ..core.security import new_token, token_hash
from ..models import User, UserSession

COOKIE = "tf_session"
SAFE = {"GET", "HEAD", "OPTIONS"}


def cookie_name() -> str:
    # __Host- makes the browser refuse the cookie unless it is secure and tied to this exact host
    return f"__Host-{COOKIE}" if get_settings().secure_cookies else COOKIE


def client_ip(request: Request) -> str:
    """The visitor's address. Forwarded headers count only for the proxies we are told to trust."""
    hops = get_settings().trusted_proxies
    chain = [p.strip() for p in request.headers.get("x-forwarded-for", "").split(",") if p.strip()]
    if hops and len(chain) >= hops:
        return chain[-hops]
    return request.client.host if request.client else "unknown"


def open_session(db: Session, response: Response, user: User) -> UserSession:
    s, token = get_settings(), new_token()
    session = UserSession(
        user_id=user.id,
        token_hash=token_hash(token),
        csrf_token=new_token(),
        last_seen_at=datetime.now(UTC),
        expires_at=datetime.now(UTC) + timedelta(days=s.session_max_days),
    )
    db.add(session)
    response.set_cookie(
        cookie_name(),
        token,
        max_age=s.session_max_days * 86400,
        httponly=True,
        secure=s.secure_cookies,
        samesite="lax",
        path="/",
    )
    return session


def current_session(request: Request, db: Session = Depends(get_db)) -> UserSession:
    signed_out = ApiError(401, "signed_out", "Please sign in.")
    token = request.cookies.get(cookie_name())
    if not token:
        raise signed_out
    session = db.scalar(select(UserSession).where(UserSession.token_hash == token_hash(token)))
    now = datetime.now(UTC)
    if not session or not session.user.is_active or session.expires_at <= now:
        raise signed_out
    idle = now - session.last_seen_at
    if idle > timedelta(minutes=get_settings().session_idle_minutes):
        db.delete(session)
        db.commit()
        raise signed_out
    if request.method not in SAFE:
        sent = request.headers.get("x-csrf-token", "")
        if not secrets.compare_digest(sent.encode(), session.csrf_token.encode()):
            raise ApiError(403, "csrf", "Your session changed. Reload the page and try again.")
    if idle > timedelta(minutes=1):
        session.last_seen_at = now
        db.commit()
    return session


def current_user(session: UserSession = Depends(current_session)) -> User:
    if session.user.must_change_password:
        raise ApiError(403, "password_change", "Choose a new password to continue.")
    return session.user


def require(*permissions: str):
    """Allows the request when the user has any of the permissions."""

    def check(user: User = Depends(current_user)) -> User:
        if not any(user.can(p) for p in permissions):
            raise forbidden()
        return user

    return check
