"""Contact forms: the rules a form must follow, its working copy, publishing and earlier versions.

One shape is used everywhere (working copy, published copy, versions, the public API and
content/forms.json), so a form read from any of them can be drawn by the same website component:

    {name, title, description, heading, intro, consent, submit_label, is_active,
     guided: {steps: [{fields: [field id], question, hint}]},
     fields: [{id, key, label, type, placeholder, help, required, enabled, default,
               validation, options, condition: {match, rules: [{field: field id, op, value}]}}]}
"""

import re
import uuid
from datetime import UTC, date, datetime

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from ..content.fields import EMAIL, Field, validate
from ..core.config import get_settings
from ..core.errors import conflict, invalid, not_found
from ..models import FormDefinition, FormField, FormRevision, FormSubmission, User
from .audit import record
from .media import DOCUMENT_TYPES
from .publishing import check_version, slugify

TYPES = (
    "text", "textarea", "email", "phone", "number", "select", "radio", "checkbox", "date", "file", "url", "hidden",
)  # fmt: skip
CHOICES = ("select", "radio", "checkbox")
# every upload is also opened and checked against its extension, so only types we can check are offered
IMAGE_FILES = (".jpg", ".jpeg", ".png", ".webp")
SAFE_FILES = (*DOCUMENT_TYPES, *IMAGE_FILES)
MAX_FIELDS, MAX_OPTIONS, MAX_RULES = 40, 60, 5
LONGEST = {"textarea": 5000}  # characters; everything else allows 300
OPS = ("is", "is_not", "contains", "filled", "empty")
# what a hidden field records: its own fixed value, or something the browser knows
SOURCES = ("fixed", "page", "referrer", "utm_source", "utm_medium", "utm_campaign")
KEY = re.compile(r"^[a-z][a-z0-9_]{0,39}$")
SYSTEM_KEYS = {"consent", "source", "elapsed_ms", "fax_number", "cf-turnstile-response", "form_version"}
RESERVED_SLUGS = {"all", "new", "guided", "forms"}

META = (
    Field("name", "Name", required=True, max=80),
    Field("title", "Tab name", required=True, max=60),
    Field("description", "Short description", "textarea", max=300),
    Field("heading", "Heading", required=True, max=80),
    Field("intro", "Text", "textarea", max=400),
    Field("consent", "Consent text", "textarea", required=True, max=600),
    Field("submit_label", "Button", required=True, max=60),
    Field("is_active", "Show on the website", "bool", default=True),
)
ITEM = (
    Field("label", "Label", required=True, max=120),
    Field("placeholder", "Placeholder", max=160),
    Field("help", "Help text", max=300),
    Field("required", "Required", "bool"),
    Field("enabled", "Enabled", "bool", default=True),
    Field("default", "Default value", max=300),
)


def longest(kind: str) -> int:
    return LONGEST.get(kind, 300)


# ---------- Checking a form ----------
def _number(value: object, low: float, high: float, whole: bool = False) -> float | int | None:
    if value is None or value == "":
        return None
    if isinstance(value, bool) or not isinstance(value, int | float) or not low <= value <= high:
        raise ValueError(f"Enter a number from {low:g} to {high:g}.")
    if whole and not float(value).is_integer():
        raise ValueError("Enter a whole number.")
    return int(value) if float(value).is_integer() else float(value)


def _limits(kind: str, raw: object) -> dict:
    """Keeps only the rules that belong to this type of field."""
    raw, s = raw if isinstance(raw, dict) else {}, get_settings()
    out: dict = {}
    if kind in ("text", "textarea"):
        out = {k: _number(raw.get(k), 0, longest(kind), True) for k in ("min_length", "max_length")}
    elif kind == "number":
        out = {k: _number(raw.get(k), -1e9, 1e9) for k in ("min", "max")}
    elif kind == "file":
        accept = raw.get("accept") or []
        if not isinstance(accept, list) or not all(isinstance(e, str) for e in accept):
            raise ValueError("Choose the accepted file types from the list.")
        accept = list(dict.fromkeys(e.strip().lower() for e in accept))
        if unsafe := [e for e in accept if e not in SAFE_FILES]:
            raise ValueError(f"{', '.join(unsafe)[:60]} files cannot be accepted.")
        out = {
            "accept": accept,
            "max_files": _number(raw.get("max_files"), 1, s.enquiry_max_files, True) or 1,
            "max_mb": _number(raw.get("max_mb"), 1, s.enquiry_file_mb, True) or s.enquiry_file_mb,
        }
    elif kind == "hidden":
        source = raw.get("source") or "fixed"
        if source not in SOURCES:
            raise ValueError("Choose what this field records.")
        out = {"source": source}
    for low, high in (("min_length", "max_length"), ("min", "max")):
        if out.get(low) is not None and out.get(high) is not None and out[low] > out[high]:
            raise ValueError("The smallest value is larger than the largest.")
    return {k: v for k, v in out.items() if v is not None}


def _options(kind: str, raw: object) -> list[str]:
    if kind not in CHOICES:
        return []
    if raw is None:
        raw = []
    if not isinstance(raw, list) or not all(isinstance(o, str) for o in raw):
        raise ValueError("The options are not valid.")
    if len(raw) > MAX_OPTIONS:
        raise ValueError(f"Use {MAX_OPTIONS} options or fewer.")
    options = [re.sub(r"\s+", " ", o).strip() for o in raw]
    if any(len(o) > 120 for o in options):
        raise ValueError("Use 120 characters or fewer for each option.")
    return [o for o in options if o]


def _condition(raw: object) -> dict | None:
    if not raw:
        return None
    rules = raw.get("rules") if isinstance(raw, dict) else None
    if not isinstance(rules, list) or raw.get("match") not in ("all", "any"):
        raise ValueError("This condition is not valid.")
    if len(rules) > MAX_RULES:
        raise ValueError(f"Use {MAX_RULES} rules or fewer.")
    out = []
    for rule in rules:
        if not isinstance(rule, dict) or rule.get("op") not in OPS:
            raise ValueError("This condition is not valid.")
        value = rule.get("value") or ""
        if not isinstance(value, str) or len(value) > 300:
            raise ValueError("This condition is not valid.")
        out.append(
            {
                "field": str(rule.get("field") or ""),
                "op": rule["op"],
                "value": value.strip() if rule["op"] in ("is", "is_not", "contains") else "",
            }
        )
    return {"match": raw["match"], "rules": out} if out else None


def clean(data: object, strict: bool = False) -> dict:
    """The form in its stored shape. Errors are keyed by place, such as "fields.2.options"."""
    meta, errors = validate(META, data, strict)
    data = data if isinstance(data, dict) else {}
    raw_fields = data.get("fields") or []
    if not isinstance(raw_fields, list) or len(raw_fields) > MAX_FIELDS:
        raise invalid({"fields": f"Use {MAX_FIELDS} fields or fewer."})
    fields, ids, keys = [], set(), set()
    for i, raw in enumerate(raw_fields):
        at = f"fields.{i}."
        raw = raw if isinstance(raw, dict) else {}
        kind = raw.get("type")
        if kind not in TYPES:
            errors[f"{at}type"] = "Choose a field type."
            continue
        item, problems = validate(ITEM, raw, strict and bool(raw.get("enabled", True)), at)
        errors |= problems
        if kind in ("hidden", "file"):
            item |= {"required": item["required"] and kind == "file", "default": item["default"] * (kind == "hidden")}
        key = raw.get("key") or re.sub(r"^[^a-z]+", "", slugify(item["label"]).replace("-", "_"))[:40] or kind
        if not raw.get("key"):
            base, n = key[:36], 2
            while key in keys or key in SYSTEM_KEYS:
                key, n = f"{base}_{n}", n + 1
        if not isinstance(key, str) or not KEY.match(key):
            errors[f"{at}key"] = "Use lowercase letters, numbers and underscores, starting with a letter."
        elif key in SYSTEM_KEYS:
            errors[f"{at}key"] = "This name is used by the website. Choose another."
        elif key in keys:
            errors[f"{at}key"] = "Another field already uses this name."
        keys.add(key)
        try:
            field_id = str(uuid.UUID(str(raw["id"]))) if raw.get("id") else str(uuid.uuid4())
        except ValueError:
            field_id = str(uuid.uuid4())
            errors[f"{at}id"] = "This field is not valid."
        if field_id in ids:
            errors[f"{at}id"] = "This field is listed twice."
        ids.add(field_id)
        parts: dict = {"validation": {}, "options": [], "condition": None}
        for name, check in (
            ("validation", lambda v, kind=kind: _limits(kind, v)),
            ("options", lambda v, kind=kind: _options(kind, v)),
            ("condition", _condition),
        ):
            try:
                parts[name] = check(raw.get(name))
            except ValueError as error:
                errors[f"{at}{name}"] = str(error)
        fields.append({"id": field_id, "key": key, "type": kind, **item, **parts})
    guided = {"steps": _steps(data.get("guided"), fields, errors)}
    if strict and not errors:
        _check_publishable(fields, guided["steps"], errors)
    if errors:
        raise invalid(errors, _message(errors, fields, strict))
    return {**meta, "guided": guided, "fields": fields}


def _steps(raw: object, fields: list[dict], errors: dict[str, str]) -> list[dict]:
    """Guided questions. A field that was removed leaves its step; an empty step goes too."""
    steps = raw.get("steps") if isinstance(raw, dict) else None
    left = {f["id"] for f in fields}
    out = []
    for i, step in enumerate(steps if isinstance(steps, list) else []):
        step = step if isinstance(step, dict) else {}
        ids = [f for f in dict.fromkeys(map(str, step.get("fields") or [])) if f in left]
        text, problems = validate(
            (Field("question", "Question", max=160), Field("hint", "Hint", max=200)), step, False, f"guided.{i}."
        )
        errors |= problems
        left -= set(ids)
        if ids:
            out.append({"fields": ids, **text})
    return out


def _message(errors: dict[str, str], fields: list[dict], strict: bool) -> str:
    """Names the field, as it may not be the one that is open."""
    path, text = next(iter(errors.items()))
    parts = path.split(".")
    if parts[0] == "fields" and len(parts) > 2 and int(parts[1]) < len(fields):
        label = fields[int(parts[1])]["label"] or f"Field {int(parts[1]) + 1}"
        text = f"{label}: {text}"
    return f"This form cannot be published yet. {text}" if strict else text


def _check_publishable(fields: list[dict], steps: list[dict], errors: dict[str, str]) -> None:
    live = {f["id"]: f for f in fields if f["enabled"]}
    place = {f["id"]: i for i, f in enumerate(fields)}
    if not any(f["type"] != "hidden" for f in live.values()):
        errors["fields"] = "Add at least one field that visitors can fill in."
        return
    uploads = sum(f["validation"].get("max_files", 1) for f in live.values() if f["type"] == "file")
    most = get_settings().enquiry_max_files
    step_of = {fid: i for i, step in enumerate([*steps, *({"fields": [f]} for f in _unlisted(fields, steps))])
               for fid in step["fields"]}  # fmt: skip

    def depends(a: str, b: str, seen: frozenset = frozenset()) -> bool:
        """Whether field a is shown or hidden by field b, directly or through others."""
        if a in seen or a not in live:
            return False
        rules = (live[a]["condition"] or {"rules": []})["rules"]
        return any(r["field"] == b or depends(r["field"], b, seen | {a}) for r in rules)

    for f in live.values():
        at = f"fields.{place[f['id']]}."
        if f["type"] in CHOICES:
            least = 1 if f["type"] == "checkbox" else 2
            if len(f["options"]) < least:
                errors[f"{at}options"] = f"Add at least {least} option{'s' if least > 1 else ''}."
            elif len({o.lower() for o in f["options"]}) < len(f["options"]):
                errors[f"{at}options"] = "Two options are the same."
        if f["type"] == "file":
            if not f["validation"].get("accept"):
                errors[f"{at}validation"] = "Choose at least one accepted file type."
            elif uploads > most:
                errors[f"{at}validation"] = f"The whole form can take {most} files. Lower the number of files."
        if f["default"] and f["type"] != "hidden":
            try:
                check_answer({**f, "required": False}, [f["default"]])
            except ValueError as error:
                errors[f"{at}default"] = f"The default value does not fit this field. {error}"
        for rule in (f["condition"] or {"rules": []})["rules"]:
            path, other = f"{at}condition", live.get(rule["field"])
            if rule["field"] == f["id"]:
                errors[path] = "A field cannot depend on itself."
            elif not other:
                errors[path] = "This condition uses a field that was removed or turned off."
            elif other["type"] in ("file", "hidden"):
                errors[path] = f"A condition cannot use “{other['label']}”."
            elif depends(other["id"], f["id"]):
                errors[path] = f"“{f['label']}” and “{other['label']}” depend on each other. Remove one condition."
            elif place[other["id"]] > place[f["id"]]:
                errors[path] = f"Move this field below “{other['label']}”, which decides when it shows."
            elif step_of.get(other["id"], 0) > step_of.get(f["id"], 0):
                errors[path] = f"In Guided Contact, ask “{other['label']}” before “{f['label']}”."
            elif rule["op"] in ("is", "is_not", "contains") and not rule["value"]:
                errors[path] = "Choose a value for the condition."
            elif rule["op"] in ("is", "is_not") and other["type"] in CHOICES and rule["value"] not in other["options"]:
                errors[path] = f"“{rule['value']}” is no longer an option of “{other['label']}”."


def _unlisted(fields: list[dict], steps: list[dict]) -> list[str]:
    """Fields without a guided question of their own are asked last, by their label."""
    listed = {fid for step in steps for fid in step["fields"]}
    return [f["id"] for f in fields if f["id"] not in listed and f["type"] != "hidden" and f["enabled"]]


# ---------- Answers ----------
def _holds(rule: dict, answers: dict[str, list[str]]) -> bool:
    given = [v.strip().lower() for v in answers.get(rule["field"], []) if v.strip()]
    wanted = rule["value"].lower()
    match rule["op"]:
        case "is":
            return wanted in given
        case "is_not":
            return wanted not in given
        case "contains":
            return any(wanted in v for v in given)
        case "filled":
            return bool(given)
        case _:
            return not given


def visible(fields: list[dict], answers: dict[str, list[str]]) -> list[dict]:
    """The enabled fields whose condition holds. `answers` is keyed by field id.

    A field that is not shown counts as unanswered for the fields after it.
    The website applies the same rule in src/shared/forms/logic.ts.
    """
    shown, known = [], {}
    for f in fields:
        if not f["enabled"]:
            continue
        condition = f["condition"]
        if condition:
            results = [_holds(rule, known) for rule in condition["rules"]]
            if not (all if condition["match"] == "all" else any)(results):
                continue
        known[f["id"]] = answers.get(f["id"], [])
        shown.append(f)
    return shown


def check_answer(field: dict, given: list[str]) -> str | list[str]:
    """The stored value for one answer. Raises ValueError with a message for the visitor."""
    kind, limits = field["type"], field["validation"]
    if kind == "checkbox":
        values = list(dict.fromkeys(v.strip() for v in given if v.strip()))
        if any(v not in field["options"] for v in values):
            raise ValueError("Choose from the options.")
        if field["required"] and not values:
            raise ValueError("Choose at least one.")
        return values
    value = (given[0] if given else "").replace("\r\n", "\n").strip()
    if kind != "textarea":
        value = re.sub(r"\s+", " ", value)
    most = min(limits.get("max_length") or longest(kind), longest(kind))
    if len(value) > most:
        raise ValueError(f"Use {most} characters or fewer.")
    if not value:
        if field["required"]:
            raise ValueError("This field is required.")
        return ""
    match kind:
        case "text" | "textarea" if len(value) < limits.get("min_length", 0):
            raise ValueError(f"Use at least {limits['min_length']} characters.")
        case "email" if not EMAIL.match(value):
            raise ValueError("Enter a valid email address.")
        case "phone" if not re.fullmatch(r"\+?[\d\s().-]{7,20}", value):
            raise ValueError("Enter a valid phone number.")
        case "url" if not re.match(r"^https?://\S+\.\S+$", value):
            raise ValueError("Enter a full web address.")
        case "number":
            if not re.fullmatch(r"-?\d{1,10}(\.\d{1,4})?", value):
                raise ValueError("Enter a number.")
            low, high = limits.get("min"), limits.get("max")
            if low is not None and float(value) < low:
                raise ValueError(f"Enter {low:g} or more.")
            if high is not None and float(value) > high:
                raise ValueError(f"Enter {high:g} or less.")
        case "select" | "radio" if value not in field["options"]:
            raise ValueError("Choose one of the options.")
        case "date":
            try:
                value = date.fromisoformat(value).isoformat()
            except ValueError:
                raise ValueError("Enter a valid date.") from None
    return value


# ---------- The working copy ----------
def dump(form: FormDefinition) -> dict:
    return {
        **{f.name: getattr(form, f.name) for f in META},
        "guided": {"steps": (form.guided_config or {}).get("steps", [])},
        "fields": [
            {
                "id": str(f.id),
                "key": f.field_key,
                "type": f.field_type,
                "label": f.label,
                "placeholder": f.placeholder,
                "help": f.help_text,
                "required": f.is_required,
                "enabled": f.is_enabled,
                "default": f.default_value,
                "validation": f.validation_config,
                "options": f.options_config,
                "condition": f.conditional_config,
            }
            for f in form.fields
        ],
    }


def changed(form: FormDefinition) -> bool:
    return form.published is None or dump(form) != form.published


def _apply(db: Session, form: FormDefinition, data: dict) -> None:
    ids = [uuid.UUID(f["id"]) for f in data["fields"]]
    taken = select(FormField.id).where(FormField.id.in_(ids), FormField.form_id != form.id)
    if ids and db.scalar(taken.limit(1)):
        raise invalid({"fields": "A field belongs to another form. Reload and try again."})
    for f in META:
        setattr(form, f.name, data[f.name])
    form.guided_config = data["guided"]
    own = {f.id: f for f in form.fields}
    rows = []
    for i, f in enumerate(data["fields"]):
        row = own.get(uuid.UUID(f["id"])) or FormField(id=uuid.UUID(f["id"]))
        row.field_key, row.field_type, row.label, row.position = f["key"], f["type"], f["label"], i
        row.placeholder, row.help_text, row.default_value = f["placeholder"], f["help"], f["default"]
        row.is_required, row.is_enabled = f["required"], f["enabled"]
        row.validation_config, row.options_config, row.conditional_config = (
            f["validation"],
            f["options"],
            f["condition"],
        )
        rows.append(row)
    form.fields = rows


def save(db: Session, user: User | None, form: FormDefinition, data: dict, version: int | None = None) -> None:
    check_version(form.version, version)
    data = clean(data)
    if not data["name"]:
        raise invalid({"name": "Name is required."})
    _apply(db, form, data)
    form.version += 1
    record(db, user, "save", "form", form.id, f"Saved the {form.name} form")


STARTER = [
    {"key": "name", "label": "Full name", "type": "text", "required": True, "placeholder": "Your name"},
    {"key": "email", "label": "Email", "type": "email", "required": True, "placeholder": "name@company.com"},
    {"key": "message", "label": "Message", "type": "textarea", "required": True},
]


def create(db: Session, user: User | None, name: str, source: FormDefinition | None = None) -> FormDefinition:
    """A new draft, with a few usual fields or a copy of another form's."""
    base = slugify(name)[:36].strip("-") or "form"
    slug, n = base, 2
    while slug in RESERVED_SLUGS or db.scalar(select(FormDefinition.id).where(FormDefinition.slug == slug)):
        slug, n = f"{base}-{n}", n + 1
    if source:
        data = dump(source)
        fresh = {f["id"]: str(uuid.uuid4()) for f in data["fields"]}
        for f in data["fields"]:
            f["id"] = fresh[f["id"]]
            if f["condition"]:
                rules = [r | {"field": fresh.get(r["field"], "")} for r in f["condition"]["rules"]]
                f["condition"] = f["condition"] | {"rules": rules}
        steps = [s | {"fields": [fresh[i] for i in s["fields"] if i in fresh]} for s in data["guided"]["steps"]]
        data["guided"] = {"steps": steps}
    else:
        data = {
            "heading": name,
            "consent": "I agree to be contacted about this enquiry.",
            "submit_label": "Send",
            "fields": STARTER,
        }
    position = (db.scalar(select(func.max(FormDefinition.position))) or 0) + 1
    form = FormDefinition(
        id=uuid.uuid4(), slug=slug, version=1, position=position, created_by_id=user.id if user else None
    )
    with db.no_autoflush:
        _apply(db, form, clean(data | {"name": name, "title": name[:60]}))
    db.add(form)
    db.flush()
    record(db, user, "create", "form", form.id, f"Created the {form.name} form")
    return form


# ---------- Publishing ----------
def publish(db: Session, user: User | None, form: FormDefinition) -> None:
    """Checks the whole form first, so it goes live complete or not at all."""
    data = clean(dump(form), strict=True)
    now = datetime.now(UTC)
    db.query(FormRevision).filter_by(form_id=form.id, version=form.published_version).update({"replaced_at": now})
    form.published_version += 1
    form.published, form.published_at, form.status = data, now, "published"
    form.version += 1
    db.add(
        FormRevision(
            form_id=form.id,
            version=form.published_version,
            data=data,
            user_id=user.id if user else None,
            user_name=user.name if user else "System",
        )
    )
    record(db, user, "publish", "form", form.id, f"Published version {form.published_version} of the {form.name} form")


def restore(db: Session, user: User, form: FormDefinition, revision: FormRevision) -> None:
    """Brings an earlier version back as the working copy. Publishing it makes a new version."""
    _apply(db, form, clean(revision.data))
    form.version += 1
    record(db, user, "restore", "form", form.id, f"Restored version {revision.version} of the {form.name} form")


def remove(db: Session, user: User, form: FormDefinition) -> None:
    if db.scalar(select(FormSubmission.id).where(FormSubmission.form_id == form.id).limit(1)):
        raise conflict("This form has enquiries, so it cannot be deleted. Turn it off instead.")
    record(db, user, "delete", "form", form.id, f"Deleted the {form.name} form")
    db.delete(form)


# ---------- What visitors receive ----------
def public(form: FormDefinition, draft: bool = False) -> dict | None:
    data = dump(form) if draft else form.published
    if not data or not data["is_active"]:
        return None
    return {
        **data,
        "slug": form.slug,
        "version": form.published_version,
        "fields": [f for f in data["fields"] if f["enabled"]],
    }


def public_list(db: Session, draft: bool = False) -> list[dict]:
    rows = db.scalars(select(FormDefinition).order_by(FormDefinition.position, FormDefinition.created_at))
    return [out for form in rows if (out := public(form, draft))]


def open_form(db: Session, slug: str) -> FormDefinition:
    form = db.scalar(select(FormDefinition).where(FormDefinition.slug == slug))
    if not form or not public(form):
        raise not_found("This form")
    return form
