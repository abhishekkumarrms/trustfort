"""Field definitions for editable content.

Each section, setting and content type is a list of `Field`s. The API validates with them and the
admin panel draws its forms from the same list (`to_dict`), so the two never disagree.

Validation has two levels. A working copy must have the right types and lengths. Publishing also
needs every required field.
"""

import re
import uuid
from collections.abc import Callable, Iterable
from dataclasses import dataclass, replace
from datetime import date
from typing import Any

import nh3

# which library files each field accepts
MEDIA_KINDS = {"image": ("image",), "video": ("video",), "document": ("document",), "media": ("image", "video")}
EMAIL = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")
SLUG = re.compile(r"^[a-z0-9]+(?:-[a-z0-9]+)*$")
EMBED_HOSTS = (
    "https://www.youtube-nocookie.com/embed/",
    "https://www.youtube.com/embed/",
    "https://player.vimeo.com/video/",
)


@dataclass(frozen=True)
class Field:
    name: str
    label: str
    kind: str = "text"
    required: bool = False
    max: float | None = None
    min: float | None = None
    step: float | None = None
    help: str = ""
    options: tuple[tuple[str, str], ...] = ()
    fields: tuple["Field", ...] = ()
    default: Any = None
    group: str = ""  # forms place fields with the same group together
    item_label: str = ""  # name of one entry in a list
    resource: str = ""  # for ref and refs
    half: bool = False  # takes half the form width

    def to_dict(self) -> dict:
        data = {"name": self.name, "label": self.label, "kind": self.kind, "default": self.blank()}
        for key in ("required", "max", "min", "step", "help", "group", "item_label", "resource", "half"):
            if getattr(self, key) not in (None, "", False):
                data[key] = getattr(self, key)
        if self.options:
            data["options"] = [{"value": v, "label": text} for v, text in self.options]
        if self.fields:
            data["fields"] = [f.to_dict() for f in self.fields]
        return data

    def blank(self) -> Any:
        if self.default is not None:
            return self.default
        if self.kind in ("list", "strings", "refs"):
            return []
        if self.kind == "bool":
            return False
        if self.kind in ("image", "video", "document", "media", "ref", "number", "date", "crop"):
            return None
        return ""


def blank(fields: Iterable[Field]) -> dict:
    return {f.name: f.blank() for f in fields}


# ---------- Rich text ----------
_TAGS = {
    "p",
    "br",
    "h2",
    "h3",
    "h4",
    "strong",
    "em",
    "u",
    "s",
    "a",
    "ul",
    "ol",
    "li",
    "blockquote",
    "hr",
    "code",
    "pre",
    "img",
    "figure",
    "figcaption",
    "iframe",
    "video",
    "div",
}
_ATTRS = {
    "a": {"href", "target"},
    "img": {"src", "alt", "width", "height", "data-media-id"},
    "iframe": {"src", "width", "height", "allowfullscreen", "title"},
    "video": {"src", "poster", "controls", "playsinline", "data-media-id"},
    "div": {"data-youtube-video"},
}


def clean_html(html: str) -> str:
    def attribute(tag: str, name: str, value: str) -> str | None:
        if tag == "iframe" and name == "src":
            return value if value.startswith(EMBED_HOSTS) else None
        return value

    cleaned = nh3.clean(
        html,
        tags=_TAGS,
        attributes=_ATTRS,
        attribute_filter=attribute,
        url_schemes={"http", "https", "mailto", "tel"},
        link_rel="noopener noreferrer",
    )
    return re.sub(r"<iframe(?![^>]*\ssrc=)[^>]*></iframe>", "", cleaned)


def plain_text(html: str) -> str:
    return re.sub(r"\s+", " ", nh3.clean(re.sub(r"(</(p|h\d|li|blockquote)>|<br>)", r"\1 ", html), tags=set())).strip()


# ---------- Validation ----------
def valid_link(value: str) -> bool:
    """A path on this site, or a full http(s), mail or phone address."""
    if value.startswith("/"):
        return not value.startswith("//") and "\\" not in value
    return bool(re.match(r"^(https?://[^\s/]+\.[^\s]+|mailto:[^\s@]+@[^\s]+|tel:\+?[\d\s-]+)$", value))


def _is_empty(value: Any) -> bool:
    return value is None or value == "" or value == []


def _text(f: Field, value: Any) -> str:
    if value is None:
        return ""
    if not isinstance(value, str):
        raise ValueError("Enter text.")
    value = value.replace("\r\n", "\n").strip()
    if f.kind == "richtext":
        value = clean_html(value)
        return value if plain_text(value) or re.search(r"<(img|iframe|video)", value) else ""
    if f.kind not in ("textarea", "lines"):
        value = re.sub(r"\s+", " ", value)
    if f.max and len(value) > f.max:
        raise ValueError(f"Use {int(f.max)} characters or fewer.")
    if value and f.kind == "email" and not EMAIL.match(value):
        raise ValueError("Enter a valid email address.")
    if value and f.kind == "link" and not valid_link(value):
        raise ValueError("Enter a page path such as /contact, or a full web address.")
    if value and f.kind == "url" and not re.match(r"^https?://[^\s/]+\.[^\s]+$", value):
        raise ValueError("Enter a full web address starting with https://.")
    if value and f.kind == "slug" and not SLUG.match(value):
        raise ValueError("Use lowercase letters, numbers and single hyphens.")
    if value and f.kind == "select" and value not in {v for v, _ in f.options}:
        raise ValueError("Choose one of the options.")
    return value


def _number(f: Field, value: Any) -> float | int | None:
    if value is None or value == "":
        return f.default
    if isinstance(value, bool) or not isinstance(value, int | float):
        raise ValueError("Enter a number.")
    if (f.min is not None and value < f.min) or (f.max is not None and value > f.max):
        raise ValueError(
            f"Enter a number from {f.min:g} to {f.max:g}."
            if f.max is not None and f.min is not None
            else f"Enter {f.min:g} or more."
            if f.min is not None
            else f"Enter {f.max:g} or less."
        )
    whole = f.step is None or float(f.step).is_integer()
    if whole and not float(value).is_integer():
        raise ValueError("Enter a whole number.")
    return int(value) if whole else round(float(value), 4)


def _uuid(value: Any) -> str | None:
    if value in (None, ""):
        return None
    try:
        return str(uuid.UUID(str(value)))
    except ValueError:
        raise ValueError("Choose an item from the list.") from None


def _crop(value: Any) -> dict | None:
    if not value:
        return None
    if not isinstance(value, dict):
        raise ValueError("The image position is not valid.")
    limits = {"zoom": (1, 3, 1), "x": (0, 100, 50), "y": (0, 100, 50)}
    out = {}
    for key, (low, high, default) in limits.items():
        number = value.get(key, default)
        if isinstance(number, bool) or not isinstance(number, int | float) or not low <= number <= high:
            raise ValueError("The image position is not valid.")
        out[key] = round(float(number), 3)
    return out


def validate(fields: Iterable[Field], data: Any, strict: bool = False, prefix: str = "") -> tuple[dict, dict[str, str]]:
    """Returns the cleaned data and any errors, keyed by path ("images.0.alt"). Unknown keys are dropped."""
    if not isinstance(data, dict):
        return {}, {prefix.rstrip(".") or "body": "This is not valid."}
    clean: dict = {}
    errors: dict[str, str] = {}
    for f in fields:
        path = f"{prefix}{f.name}"
        value = data.get(f.name, f.blank())
        try:
            match f.kind:
                case "number":
                    result = _number(f, value)
                case "bool":
                    if value is not None and not isinstance(value, bool):
                        raise ValueError("Choose on or off.")
                    result = bool(value)
                case "image" | "video" | "document" | "media" | "ref":
                    result = _uuid(value)
                case "crop":
                    result = _crop(value)
                case "date":
                    result = date.fromisoformat(value).isoformat() if value else None
                case "strings" | "refs" | "list":
                    if value is None:
                        value = []
                    if not isinstance(value, list):
                        raise ValueError("This is not valid.")
                    if f.max and len(value) > f.max:
                        raise ValueError(f"Use {int(f.max)} or fewer.")
                    if f.kind == "strings":
                        result = [text for item in value if (text := _text(Field("", "", max=200), item))]
                    elif f.kind == "refs":
                        result = list(dict.fromkeys(filter(None, map(_uuid, value))))
                    else:
                        result = []
                        for i, item in enumerate(value):
                            row, row_errors = validate(f.fields, item, strict, f"{path}.{i}.")
                            result.append(row)
                            errors |= row_errors
                    if strict and f.min and len(result) < f.min:
                        raise ValueError(f"Add at least {int(f.min)}.")
                case _:
                    result = _text(f, value)
            if strict and f.required and _is_empty(result):
                raise ValueError(f"{f.label} is required.")
            clean[f.name] = result
        except ValueError as error:
            message = str(error)
            errors[path] = "Enter a valid date." if f.kind == "date" and "isoformat" in message else message
            clean[f.name] = f.blank()
    return clean, errors


# ---------- Walking content ----------
def walk(fields: Iterable[Field], data: dict, visit: Callable[[Field, Any, str], Any], prefix: str = "") -> dict:
    """Copies the data, passing every media and reference value through `visit(field, value, path)`."""
    out = dict(data)
    for f in fields:
        value = data.get(f.name, f.blank())
        path = f"{prefix}{f.name}"
        if f.kind == "list":
            out[f.name] = [walk(f.fields, row, visit, f"{path}.{i}.") for i, row in enumerate(value or [])]
        elif f.kind in MEDIA_KINDS or f.kind in ("ref", "refs"):
            out[f.name] = visit(f, value, path)
        else:
            out[f.name] = value
    return out


def group(title: str, *fields: Field) -> tuple[Field, ...]:
    return tuple(replace(f, group=title) for f in fields)


__all__ = ["Field", "blank", "clean_html", "group", "plain_text", "valid_link", "validate", "walk"]
