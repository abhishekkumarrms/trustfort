"""Answers sent from the website's contact forms, checked against the published form."""

import json
import re
import secrets
import tempfile
import urllib.parse
import urllib.request
import uuid
from datetime import UTC, datetime, timedelta
from pathlib import Path

from sqlalchemy import select
from sqlalchemy.orm import Session
from starlette.datastructures import FormData, UploadFile

from ..core.config import get_settings
from ..core.errors import ApiError, invalid
from ..models import FormDefinition, FormRevision, FormSubmission, SubmissionFile
from . import mail
from .forms import IMAGE_FILES, SAFE_FILES, SYSTEM_KEYS, check_answer, open_form, visible
from .jobs import enqueue
from .media import copy_limited, document_mime, image_mime, safe_filename
from .storage import get_storage

CHANGED = "This form has changed since you opened it. Reload the page and try again."
VERSION_GRACE = timedelta(hours=24)


def _check_person(token: str | None, ip: str) -> None:
    """Cloudflare Turnstile, when a secret is configured."""
    secret = get_settings().turnstile_secret.get_secret_value()
    if not secret:
        return
    body = urllib.parse.urlencode({"secret": secret, "response": token or "", "remoteip": ip}).encode()
    try:
        with urllib.request.urlopen(
            "https://challenges.cloudflare.com/turnstile/v0/siteverify", body, timeout=8
        ) as reply:
            passed = json.load(reply).get("success") is True
    except OSError as error:
        raise ApiError(503, "unavailable", "The form is not available right now. Please try again.") from error
    if not passed:
        raise ApiError(400, "not_verified", "Please confirm you are not a robot and try again.")


def _questions(db: Session, slug: str, version: object) -> tuple[FormDefinition, int, dict]:
    """The exact version the visitor filled in, if it was live within the last day."""
    form = open_form(db, slug)
    number = str(version or form.published_version)
    if number == str(form.published_version):
        return form, form.published_version, form.published  # type: ignore[return-value]
    found = (
        db.scalar(select(FormRevision).where(FormRevision.form_id == form.id, FormRevision.version == int(number)))
        if re.fullmatch(r"\d{1,9}", number)
        else None
    )
    if not found or not found.replaced_at or datetime.now(UTC) - found.replaced_at > VERSION_GRACE:
        raise ApiError(409, "form_changed", CHANGED)
    return form, found.version, found.data


def _first(fields: list[dict], values: dict, *keys: str, kind: str) -> str:
    """The answer that names the person, for lists and emails."""
    chosen = [f for k in keys for f in fields if f["key"] == k] or [f for f in fields if f["type"] == kind]
    return next((str(values[f["key"]]) for f in chosen if values.get(f["key"])), "")


def submit(db: Session, slug: str, data: FormData, ip: str) -> FormSubmission:
    s = get_settings()
    form, version, config = _questions(db, slug, data.get("form_version"))
    _check_person(data.get("cf-turnstile-response"), ip)  # type: ignore[arg-type]
    enabled = [f for f in config["fields"] if f["enabled"]]
    if set(data.keys()) - {f["key"] for f in enabled} - SYSTEM_KEYS:
        raise ApiError(422, "form_changed", CHANGED)

    given = {f["id"]: [v for v in data.getlist(f["key"]) if isinstance(v, str)] for f in enabled}
    shown = visible(enabled, given)
    values: dict[str, str | list[str]] = {}
    errors: dict[str, str] = {}
    uploads: list[tuple[dict, UploadFile]] = []
    for field in shown:
        key, limits = field["key"], field["validation"]
        if field["type"] == "file":
            files = [f for f in data.getlist(key) if isinstance(f, UploadFile) and f.filename]
            most = min(limits.get("max_files", 1), s.enquiry_max_files)
            if field["required"] and not files:
                errors[key] = "This file is required."
            elif len(files) > most:
                errors[key] = f"Attach {most} file{'s' if most > 1 else ''} or fewer."
            uploads += [(field, f) for f in files]
            continue
        if field["type"] == "hidden" and limits.get("source", "fixed") == "fixed":
            values[key] = field["default"]  # set here, so a visitor cannot change it
            continue
        try:
            values[key] = check_answer(field, given[field["id"]])
        except ValueError as error:
            if field["type"] != "hidden":
                errors[key] = str(error)
    if len(uploads) > s.enquiry_max_files:
        errors[uploads[-1][0]["key"]] = f"Attach {s.enquiry_max_files} files or fewer in total."
    if data.get("consent") != "yes":
        errors["consent"] = "Please confirm before sending."
    if errors:
        raise invalid(errors)

    submission = FormSubmission(
        id=uuid.uuid4(),
        kind=form.slug,
        form_id=form.id,
        form_version=version,
        # the questions as they were answered, so the enquiry reads the same after the form changes
        form_snapshot={
            "name": config["name"],
            "fields": [{"key": f["key"], "label": f["label"], "type": f["type"]} for f in shown],
        },
        source="guided" if data.get("source") == "guided" else "form",
        reference=f"{datetime.now(UTC):%y%m}-{secrets.token_hex(3).upper()}",
        name=_first(shown, values, "name", "full_name", "contact", kind="text")[:160],
        email=_first(shown, values, "email", kind="email").lower()[:254],
        data=values,
    )
    storage, stored = get_storage(), []
    try:
        with tempfile.TemporaryDirectory(prefix="tf-enquiry-") as tmp:
            for i, (field, upload) in enumerate(uploads):
                filename = safe_filename(upload.filename)
                ext = Path(filename).suffix.lower()
                path = Path(tmp) / f"{i}.upload"
                limits = field["validation"]
                try:
                    if ext not in limits.get("accept", []) or ext not in SAFE_FILES:
                        raise ApiError(422, "invalid_file", f"{filename} is not an accepted file type.")
                    size, _ = copy_limited(upload.file, path, min(limits.get("max_mb", 10), s.enquiry_file_mb))
                    mime = image_mime(path)[0] if ext in IMAGE_FILES else document_mime(path, filename)
                except ApiError as error:
                    raise invalid({field["key"]: error.message}, error.message) from error
                key = f"enquiries/{submission.id}/{i}{ext}"
                storage.put(key, path, mime, public=False)
                stored.append(key)
                submission.files.append(
                    SubmissionFile(field=field["key"], filename=filename, mime=mime, size=size, key=key)
                )
        db.add(submission)
        if mail.enabled():
            url = f"{s.admin_url}/enquiries/{submission.id}"
            lines = [f"{f['label']}: {as_text(values[f['key']])}" for f in shown if values.get(f["key"])]
            body = "\n".join([*lines, "", f"Files: {len(submission.files)}", f"Open: {url}"])
            enqueue(
                db,
                "send_email",
                {
                    "subject": f"{config['name']} {submission.reference}: {submission.name}",
                    "body": body,
                    "reply_to": submission.email,
                },
            )
        db.commit()
    except Exception:
        db.rollback()
        for key in stored:
            storage.delete(key, public=False)
        raise
    return submission


def as_text(value: object) -> str:
    return ", ".join(map(str, value)) if isinstance(value, list) else str(value or "")
