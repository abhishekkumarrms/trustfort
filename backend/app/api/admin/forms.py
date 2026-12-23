"""Form Builder: the contact forms, their fields, and their published versions."""

import uuid
from typing import Any

from fastapi import APIRouter, Depends
from pydantic import BaseModel
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from ...core.config import get_settings
from ...core.db import get_db
from ...core.errors import invalid, not_found
from ...models import FormDefinition, FormRevision, FormSubmission, User
from ...services import forms
from ..deps import require

router = APIRouter(prefix="/forms", tags=["forms"])
read = require("forms.edit", "forms.publish")
edit, publish = require("forms.edit"), require("forms.publish")


class CreateIn(BaseModel):
    name: str
    copy_from: uuid.UUID | None = None


class FormIn(BaseModel):
    data: dict[str, Any]
    version: int | None = None


class FieldIn(BaseModel):
    data: dict[str, Any]


class OrderIn(BaseModel):
    ids: list[uuid.UUID]


class RestoreIn(BaseModel):
    revision_id: uuid.UUID


def _load(db: Session, form_id: uuid.UUID) -> FormDefinition:
    form = db.get(FormDefinition, form_id, with_for_update={"of": FormDefinition})
    if not form:
        raise not_found("This form")
    return form


def _row(form: FormDefinition, enquiries: int) -> dict:
    return {
        "id": str(form.id),
        "slug": form.slug,
        "name": form.name,
        "description": form.description,
        "fields": sum(f.is_enabled for f in form.fields),
        "enquiries": enquiries,
        "is_active": form.is_active,
        "is_live": forms.public(form) is not None,
        "status": form.status,
        "has_changes": forms.changed(form),
        "published_version": form.published_version,
        "published_at": form.published_at,
        "updated_at": form.updated_at,
    }


def _detail(db: Session, form: FormDefinition, user: User) -> dict:
    s = get_settings()
    count = db.scalar(select(func.count()).where(FormSubmission.form_id == form.id)) or 0
    return {
        **_row(form, count),
        "data": forms.dump(form),
        "version": form.version,
        "can_edit": user.can("forms.edit"),
        "can_publish": user.can("forms.publish"),
        "limits": {
            "files": list(forms.SAFE_FILES),
            "max_files": s.enquiry_max_files,
            "max_mb": s.enquiry_file_mb,
            "max_fields": forms.MAX_FIELDS,
        },
    }


def _done(db: Session, form: FormDefinition, user: User) -> dict:
    db.commit()
    db.refresh(form)
    return _detail(db, form, user)


@router.get("")
def list_forms(_: User = Depends(read), db: Session = Depends(get_db)):
    counts = dict(
        db.execute(select(FormSubmission.form_id, func.count()).group_by(FormSubmission.form_id)).all()  # type: ignore[arg-type]
    )
    rows = db.scalars(select(FormDefinition).order_by(FormDefinition.position, FormDefinition.created_at))
    return {"items": [_row(f, counts.get(f.id, 0)) for f in rows]}


@router.post("", status_code=201)
def create_form(body: CreateIn, user: User = Depends(edit), db: Session = Depends(get_db)):
    source = _load(db, body.copy_from) if body.copy_from else None
    return _done(db, forms.create(db, user, body.name, source), user)


@router.put("/order", status_code=204, summary="Change the order of the forms on the website")
def order_forms(body: OrderIn, user: User = Depends(publish), db: Session = Depends(get_db)):
    rows = {f.id: f for f in db.scalars(select(FormDefinition))}
    if len(body.ids) != len(rows) or set(body.ids) != set(rows):
        raise invalid({"ids": "The list is out of date. Reload and try again."})
    for i, form_id in enumerate(body.ids):
        rows[form_id].position = i
    forms.record(db, user, "reorder", "form", "", "Changed the order of the contact forms")
    db.commit()


@router.get("/{form_id}")
def get_form(form_id: uuid.UUID, user: User = Depends(read), db: Session = Depends(get_db)):
    return _detail(db, _load(db, form_id), user)


@router.put("/{form_id}", summary="Save the whole form as a draft")
def save_form(form_id: uuid.UUID, body: FormIn, user: User = Depends(edit), db: Session = Depends(get_db)):
    form = _load(db, form_id)
    forms.save(db, user, form, body.data, body.version)
    return _done(db, form, user)


@router.delete("/{form_id}", status_code=204)
def delete_form(form_id: uuid.UUID, user: User = Depends(publish), db: Session = Depends(get_db)):
    forms.remove(db, user, _load(db, form_id))
    db.commit()


# ---------- One field at a time, in the draft ----------
def _save_fields(db: Session, user: User, form: FormDefinition, change) -> dict:
    data = forms.dump(form)
    data["fields"] = change(data["fields"])
    forms.save(db, user, form, data)
    return _done(db, form, user)


def _known(form: FormDefinition, field_id: uuid.UUID) -> str:
    if all(f.id != field_id for f in form.fields):
        raise not_found("This field")
    return str(field_id)


@router.post("/{form_id}/fields", status_code=201)
def add_field(form_id: uuid.UUID, body: FieldIn, user: User = Depends(edit), db: Session = Depends(get_db)):
    return _save_fields(db, user, _load(db, form_id), lambda rows: [*rows, body.data])


@router.patch("/{form_id}/fields/reorder")
def order_fields(form_id: uuid.UUID, body: OrderIn, user: User = Depends(edit), db: Session = Depends(get_db)):
    def change(rows: list[dict]) -> list[dict]:
        by_id = {f["id"]: f for f in rows}
        ids = [str(i) for i in body.ids]
        if len(ids) != len(by_id) or set(ids) != set(by_id):
            raise invalid({"ids": "The list is out of date. Reload and try again."})
        return [by_id[i] for i in ids]

    return _save_fields(db, user, _load(db, form_id), change)


@router.put("/{form_id}/fields/{field_id}")
def save_field(
    form_id: uuid.UUID, field_id: uuid.UUID, body: FieldIn, user: User = Depends(edit), db: Session = Depends(get_db)
):
    form = _load(db, form_id)
    key = _known(form, field_id)
    return _save_fields(
        db, user, form, lambda rows: [f | body.data | {"id": key} if f["id"] == key else f for f in rows]
    )


@router.delete("/{form_id}/fields/{field_id}", summary="Enquiries already received keep their answers")
def delete_field(form_id: uuid.UUID, field_id: uuid.UUID, user: User = Depends(edit), db: Session = Depends(get_db)):
    form = _load(db, form_id)
    key = _known(form, field_id)
    return _save_fields(db, user, form, lambda rows: [f for f in rows if f["id"] != key])


# ---------- Publishing ----------
@router.post("/{form_id}/publish")
def publish_form(form_id: uuid.UUID, user: User = Depends(publish), db: Session = Depends(get_db)):
    form = _load(db, form_id)
    forms.publish(db, user, form)
    return _done(db, form, user)


@router.get("/{form_id}/revisions")
def list_revisions(form_id: uuid.UUID, _: User = Depends(read), db: Session = Depends(get_db)):
    rows = db.scalars(
        select(FormRevision).where(FormRevision.form_id == form_id).order_by(FormRevision.version.desc()).limit(50)
    )
    return {
        "items": [
            {"id": str(r.id), "version": r.version, "created_at": r.created_at, "user": r.user_name} for r in rows
        ]
    }


@router.post("/{form_id}/restore", summary="Bring an earlier version back as the draft")
def restore_form(form_id: uuid.UUID, body: RestoreIn, user: User = Depends(edit), db: Session = Depends(get_db)):
    form = _load(db, form_id)
    revision = db.get(FormRevision, body.revision_id)
    if not revision or revision.form_id != form.id:
        raise not_found("This version")
    forms.restore(db, user, form, revision)
    return _done(db, form, user)
