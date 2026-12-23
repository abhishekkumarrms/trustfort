from datetime import UTC, datetime, timedelta

from sqlalchemy import delete, func, select, text
from sqlalchemy.orm import Session

from ..core.errors import ApiError
from ..models import RateEvent


def hit(db: Session, key: str, limit: int, minutes: int) -> None:
    """Counts an attempt and refuses it when there were too many. Commits, so failures are counted too."""
    since = datetime.now(UTC) - timedelta(minutes=minutes)
    db.execute(text("SELECT pg_advisory_xact_lock(hashtext(:key))"), {"key": key})
    db.execute(delete(RateEvent).where(RateEvent.created_at < datetime.now(UTC) - timedelta(days=1)))
    count = db.scalar(
        select(func.count()).select_from(RateEvent).where(RateEvent.key == key, RateEvent.created_at > since)
    )
    if count >= limit:
        db.commit()
        raise ApiError(
            429, "too_many", "Too many attempts. Please wait a few minutes.", headers={"Retry-After": str(minutes * 60)}
        )
    db.add(RateEvent(key=key))
    db.commit()


def clear(db: Session, key: str) -> None:
    db.execute(delete(RateEvent).where(RateEvent.key == key))
