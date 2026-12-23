import uuid
from datetime import datetime

from sqlalchemy import BigInteger, ForeignKey, Index, Integer, String, Text, func
from sqlalchemy.orm import Mapped, mapped_column, relationship

from .base import Record


class Job(Record):
    __tablename__ = "jobs"
    kind: Mapped[str] = mapped_column(String(40))  # process_video | retime_video | send_email
    payload: Mapped[dict]
    status: Mapped[str] = mapped_column(String(12), default="queued")  # queued running done failed
    attempts: Mapped[int] = mapped_column(Integer, default=0)
    run_after: Mapped[datetime] = mapped_column(server_default=func.now())
    locked_at: Mapped[datetime | None]
    error: Mapped[str | None] = mapped_column(Text)
    __table_args__ = (Index("ix_jobs_status_run_after", "status", "run_after"),)


class FormSubmission(Record):
    __tablename__ = "form_submissions"
    kind: Mapped[str] = mapped_column(String(40), index=True)  # the form's slug
    form_id: Mapped[uuid.UUID | None] = mapped_column(
        ForeignKey("form_definitions.id", ondelete="SET NULL"), index=True
    )
    form_version: Mapped[int | None] = mapped_column(Integer)
    # the form's name and questions as they were, so old enquiries stay readable whatever happens to the form
    form_snapshot: Mapped[dict] = mapped_column(default=dict, server_default="{}")
    source: Mapped[str] = mapped_column(String(20), default="form")  # form | guided
    reference: Mapped[str] = mapped_column(String(20), unique=True)
    name: Mapped[str] = mapped_column(String(160), default="")
    email: Mapped[str] = mapped_column(String(254), default="", index=True)
    data: Mapped[dict]
    status: Mapped[str] = mapped_column(String(20), default="new", index=True)  # new in_progress replied closed spam
    files: Mapped[list["SubmissionFile"]] = relationship(cascade="all, delete-orphan", lazy="selectin")
    notes: Mapped[list["SubmissionNote"]] = relationship(
        cascade="all, delete-orphan", lazy="selectin", order_by="SubmissionNote.created_at"
    )


class SubmissionFile(Record):
    __tablename__ = "submission_files"
    submission_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("form_submissions.id", ondelete="CASCADE"), index=True)
    field: Mapped[str] = mapped_column(String(60))
    filename: Mapped[str] = mapped_column(String(255))
    mime: Mapped[str] = mapped_column(String(100))
    size: Mapped[int] = mapped_column(BigInteger)
    key: Mapped[str] = mapped_column(String(300))


class SubmissionNote(Record):
    __tablename__ = "submission_notes"
    submission_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("form_submissions.id", ondelete="CASCADE"), index=True)
    user_name: Mapped[str] = mapped_column(String(120))
    text: Mapped[str] = mapped_column(Text)


class AuditLog(Record):
    __tablename__ = "audit_logs"
    user_id: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("users.id", ondelete="SET NULL"), index=True)
    user_name: Mapped[str] = mapped_column(String(120), default="")
    action: Mapped[str] = mapped_column(String(40), index=True)
    entity_type: Mapped[str] = mapped_column(String(40))
    entity_id: Mapped[str] = mapped_column(String(80), default="")
    summary: Mapped[str] = mapped_column(String(300))
    __table_args__ = (Index("ix_audit_logs_created_at", "created_at"),)
