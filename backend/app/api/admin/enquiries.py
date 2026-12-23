import uuid
from typing import Literal

from fastapi import APIRouter, Depends, Query
from pydantic import BaseModel, Field
from sqlalchemy import Text, cast, func, or_, select
from sqlalchemy.orm import Session

from ...core.db import get_db
from ...core.errors import not_found
from ...models import FormDefinition, FormSubmission, SubmissionFile, SubmissionNote, User
from ...services.audit import record
from ...services.enquiries import as_text
from ...services.media import delete_after_commit
from ...services.storage import get_storage
from ..deps import require
from .media import download

router = APIRouter(prefix="/enquiries", tags=["enquiries"])
manage = require("enquiries.manage")
Status = Literal["new", "in_progress", "replied", "closed", "spam"]


class StatusIn(BaseModel):
    status: Status


class NoteIn(BaseModel):
    text: str = Field(min_length=1, max_length=4000)


def _row(s: FormSubmission) -> dict:
    return {
        "id": str(s.id),
        "kind": s.kind,
        "kind_label": s.form_snapshot.get("name") or s.kind,
        "reference": s.reference,
        "name": s.name,
        "email": s.email,
        "company": as_text(s.data.get("company") or s.data.get("organisation")),
        "status": s.status,
        "files": len(s.files),
        "created_at": s.created_at,
    }


def _detail(s: FormSubmission) -> dict:
    # from the enquiry's own copy of the questions, never from today's form
    fields = [f for f in s.form_snapshot.get("fields", []) if f["type"] != "file"]
    labels = {f["key"]: f["label"] for f in s.form_snapshot.get("fields", [])}
    return {
        **_row(s),
        "source": s.source,
        "form_version": s.form_version,
        "answers": [
            {"name": f["key"], "label": f["label"], "type": f["type"], "value": as_text(s.data.get(f["key"]))}
            for f in fields
        ],
        "files": [
            {"id": str(f.id), "label": labels.get(f.field, ""), "filename": f.filename, "size": f.size} for f in s.files
        ],
        "notes": [{"id": str(n.id), "user": n.user_name, "text": n.text, "created_at": n.created_at} for n in s.notes],
    }


def _load(db: Session, submission_id: uuid.UUID) -> FormSubmission:
    found = db.get(FormSubmission, submission_id)
    if not found:
        raise not_found("This enquiry")
    return found


@router.get("")
def list_enquiries(
    kind: str | None = Query(None, max_length=40),
    status: Status | None = None,
    q: str = "",
    page: int = Query(1, ge=1),
    _: User = Depends(manage),
    db: Session = Depends(get_db),
):
    where = [FormSubmission.kind == kind] if kind else []
    where.append(FormSubmission.status == status if status else FormSubmission.status != "spam")
    if q.strip():
        term = "%" + q.strip().replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_") + "%"
        where.append(
            or_(
                FormSubmission.name.ilike(term),
                FormSubmission.email.ilike(term),
                FormSubmission.reference.ilike(term),
                cast(FormSubmission.data, Text).ilike(term),
            )
        )
    total = db.scalar(select(func.count()).select_from(FormSubmission).where(*where))
    rows = db.scalars(
        select(FormSubmission)
        .where(*where)
        .order_by(FormSubmission.created_at.desc())
        .offset((page - 1) * 25)
        .limit(25)
    )
    return {"items": [_row(s) for s in rows], "total": total, "page": page, "pages": max(1, -(-total // 25))}


@router.get("/kinds", summary="Every form that has enquiries or can receive them")
def list_kinds(_: User = Depends(manage), db: Session = Depends(get_db)):
    names = {f.slug: f.name for f in db.scalars(select(FormDefinition).order_by(FormDefinition.position))}
    counts = dict(
        db.execute(
            select(FormSubmission.kind, func.count())
            .where(FormSubmission.status != "spam")
            .group_by(FormSubmission.kind)
        ).all()
    )
    return {"items": [{"slug": k, "name": names.get(k, k), "total": counts.get(k, 0)} for k in {**names, **counts}]}


@router.get("/{submission_id}")
def get_enquiry(submission_id: uuid.UUID, _: User = Depends(manage), db: Session = Depends(get_db)):
    return _detail(_load(db, submission_id))


@router.patch("/{submission_id}")
def set_status(submission_id: uuid.UUID, body: StatusIn, user: User = Depends(manage), db: Session = Depends(get_db)):
    found = _load(db, submission_id)
    found.status = body.status
    record(
        db, user, "status", "enquiry", found.id, f"Marked enquiry {found.reference} as {body.status.replace('_', ' ')}"
    )
    db.commit()
    db.refresh(found)
    return _detail(found)


@router.post("/{submission_id}/notes", status_code=201)
def add_note(submission_id: uuid.UUID, body: NoteIn, user: User = Depends(manage), db: Session = Depends(get_db)):
    found = _load(db, submission_id)
    found.notes.append(SubmissionNote(user_name=user.name, text=body.text.strip()))
    record(db, user, "note", "enquiry", found.id, f"Added a note to enquiry {found.reference}")
    db.commit()
    db.refresh(found)
    return _detail(found)


@router.get("/{submission_id}/files/{file_id}")
def get_file(submission_id: uuid.UUID, file_id: uuid.UUID, user: User = Depends(manage), db: Session = Depends(get_db)):
    file = db.get(SubmissionFile, file_id)
    if not file or file.submission_id != submission_id:
        raise not_found("This file")
    # these hold personal documents, so every download is recorded
    record(db, user, "download", "enquiry", submission_id, f"Downloaded {file.filename}")
    db.commit()
    return download(get_storage().stream(file.key), file.filename, file.mime)


@router.delete("/{submission_id}", status_code=204)
def delete_enquiry(submission_id: uuid.UUID, user: User = Depends(manage), db: Session = Depends(get_db)):
    found = _load(db, submission_id)
    for file in found.files:
        delete_after_commit(db, file.key, public=False)
    db.delete(found)
    record(db, user, "delete", "enquiry", submission_id, f"Deleted enquiry {found.reference}")
    db.commit()
