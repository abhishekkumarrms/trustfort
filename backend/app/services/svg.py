"""SVG files can carry scripts. Only drawing elements and attributes are kept."""

import re
from xml.etree import ElementTree

from defusedxml import DefusedXmlException
from defusedxml.ElementTree import fromstring

SVG = "http://www.w3.org/2000/svg"
XLINK = "http://www.w3.org/1999/xlink"

ELEMENTS = {
    "svg",
    "g",
    "defs",
    "symbol",
    "use",
    "path",
    "rect",
    "circle",
    "ellipse",
    "line",
    "polyline",
    "polygon",
    "text",
    "tspan",
    "title",
    "desc",
    "linearGradient",
    "radialGradient",
    "stop",
    "clipPath",
    "mask",
    "pattern",
    "style",
    "filter",
    "feGaussianBlur",
    "feOffset",
    "feBlend",
    "feColorMatrix",
    "feFlood",
    "feComposite",
    "feMerge",
    "feMergeNode",
}
ATTRIBUTE = re.compile(r"^[a-zA-Z][a-zA-Z0-9:_-]*$")
LOCAL_URL = re.compile(r"url\(\s*(['\"]?)#[\w.:-]+\1\s*\)")


class UnsafeSvg(ValueError):
    pass


def _safe_css(text: str) -> bool:
    without_local = LOCAL_URL.sub("", text)
    return not re.search(r"url\s*\(|@import|expression|javascript:|\\", without_local, re.I)


def _length(value: str | None) -> float | None:
    match = re.match(r"^\s*([\d.]+)(px)?\s*$", value or "")
    return float(match[1]) if match else None


def sanitize_svg(raw: bytes) -> tuple[bytes, int | None, int | None]:
    """Returns the cleaned file and its size."""
    try:
        root = fromstring(raw, forbid_dtd=False, forbid_entities=True, forbid_external=True)
    except (ElementTree.ParseError, DefusedXmlException, ValueError) as error:
        raise UnsafeSvg("This SVG file could not be read.") from error
    if root.tag not in (f"{{{SVG}}}svg", "svg"):
        raise UnsafeSvg("This is not an SVG file.")

    def clean(node: ElementTree.Element) -> None:
        for child in list(node):
            name = child.tag.split("}")[-1] if isinstance(child.tag, str) else ""
            if name not in ELEMENTS or (name == "style" and not _safe_css(child.text or "")):
                node.remove(child)
                continue
            clean(child)
        for key, value in list(node.attrib.items()):
            name = key.split("}")[-1]
            namespace = key[1:].split("}")[0] if key.startswith("{") else ""
            keep = ATTRIBUTE.match(name) and not name.lower().startswith("on") and _safe_css(value)
            if name == "href":
                keep = keep and value.startswith("#") and namespace in ("", XLINK)
            elif namespace and namespace != SVG:
                keep = False
            if not keep:
                del node.attrib[key]

    clean(root)
    width, height = _length(root.get("width")), _length(root.get("height"))
    box = re.split(r"[\s,]+", (root.get("viewBox") or "").strip())
    if len(box) == 4:
        try:
            width, height = width or float(box[2]), height or float(box[3])
        except ValueError:
            pass
    elif width and height:
        root.set("viewBox", f"0 0 {width:g} {height:g}")
    ElementTree.register_namespace("", SVG)
    ElementTree.register_namespace("xlink", XLINK)
    data = ElementTree.tostring(root, encoding="utf-8", xml_declaration=True)
    return data, round(width) if width else None, round(height) if height else None
