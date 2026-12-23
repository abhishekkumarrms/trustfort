from sqlalchemy.orm import Session

from ..models import AuditLog, Revision, User


def record(db: Session, user: User | None, action: str, entity_type: str, entity_id: object, summary: str) -> None:
    db.add(
        AuditLog(
            user_id=user.id if user else None,
            user_name=user.name if user else "System",
            action=action,
            entity_type=entity_type,
            entity_id=str(entity_id),
            summary=summary[:300],
        )
    )


def add_revision(db: Session, user: User | None, entity_type: str, entity_id: object, data: dict) -> None:
    db.add(
        Revision(
            entity_type=entity_type,
            entity_id=str(entity_id),
            data=data,
            user_id=user.id if user else None,
            user_name=user.name if user else "System",
        )
    )
