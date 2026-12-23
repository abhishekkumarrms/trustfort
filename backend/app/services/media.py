import hashlib
import re
import tempfile
import uuid
import warnings
from collections.abc import Iterable
from pathlib import Path
from typing import BinaryIO

from PIL import Image, ImageOps, UnidentifiedImageError
from sqlalchemy import Text, cast, event, or_, select
from sqlalchemy.orm import Session, object_session

from ..core.config import get_settings
from ..core.errors import ApiError
from ..models import (
    Article,
    Author,
    Client,
    MediaAsset,
    Page,
    PageSection,
    Project,
    ProjectMedia,
    Service,
    ServiceRelatedWork,
    SiteSetting,
    Testimonial,
    User,
)
from . import video
from .jobs import enqueue
from .storage import get_storage
from .svg import UnsafeSvg, sanitize_svg

Image.MAX_IMAGE_PIXELS = 90_000_000
IMAGE_WIDTHS = (480, 960, 1600, 2400)

IMAGE_TYPES = {
    "JPEG": ("image/jpeg", ".jpg"),
    "PNG": ("image/png", ".png"),
    "WEBP": ("image/webp", ".webp"),
    "AVIF": ("image/avif", ".avif"),
}
VIDEO_TYPES = {".mp4": "video/mp4", ".mov": "video/quicktime", ".webm": "video/webm", ".m4v": "video/mp4"}
OLE, ZIP = b"\xd0\xcf\x11\xe0", b"PK\x03\x04"
OFFICE = "application/vnd.openxmlformats-officedocument."
DOCUMENT_TYPES = {
    ".pdf": ("application/pdf", b"%PDF"),
    ".doc": ("application/msword", OLE),
    ".docx": (OFFICE + "wordprocessingml.document", ZIP),
    ".xls": ("application/vnd.ms-excel", OLE),
    ".xlsx": (OFFICE + "spreadsheetml.sheet", ZIP),
    ".ppt": ("application/vnd.ms-powerpoint", OLE),
    ".pptx": (OFFICE + "presentationml.presentation", ZIP),
}


def bad_file(message: str) -> ApiError:
    return ApiError(422, "invalid_file", message, {"file": message})


def safe_filename(name: str | None) -> str:
    name = re.sub(r"[^\w.()\- ]+", "_", Path((name or "file").replace("\\", "/")).name).strip(" .")
    stem, dot, ext = name.rpartition(".")
    return f"{stem[:120]}.{ext[:10]}" if dot else (name[:120] or "file")


def copy_limited(source: BinaryIO, target: Path, limit_mb: int) -> tuple[int, str]:
    size, digest = 0, hashlib.sha256()
    with target.open("wb") as out:
        while chunk := source.read(1 << 20):
            size += len(chunk)
            if size > limit_mb * 1024 * 1024:
                raise ApiError(
                    413,
                    "too_large",
                    f"Use a file smaller than {limit_mb} MB.",
                    {"file": f"Use a file smaller than {limit_mb} MB."},
                )
            digest.update(chunk)
            out.write(chunk)
    if not size:
        raise bad_file("This file is empty.")
    return size, digest.hexdigest()


def document_mime(path: Path, filename: str) -> str:
    known = DOCUMENT_TYPES.get(Path(filename).suffix.lower())
    with path.open("rb") as file:
        head = file.read(8)
    if not known or not head.startswith(known[1]):
        raise bad_file("Use a PDF, Word, Excel or PowerPoint file.")
    return known[0]


def image_mime(path: Path) -> tuple[str, str, int, int]:
    try:
        with warnings.catch_warnings():
            warnings.simplefilter("error", Image.DecompressionBombWarning)
            with Image.open(path) as image:
                if image.format not in IMAGE_TYPES:
                    raise bad_file("Use a JPG, PNG, WebP, AVIF or SVG image.")
                mime, ext = IMAGE_TYPES[image.format]
                image.load()
                width, height = ImageOps.exif_transpose(image).size
                return mime, ext, width, height
    except (Image.DecompressionBombWarning, Image.DecompressionBombError) as error:
        raise bad_file("This image is too large. Use one under 90 megapixels.") from error
    except (UnidentifiedImageError, OSError, SyntaxError) as error:
        raise bad_file("This image could not be read.") from error


def _image_variants(path: Path, out: Path) -> list[dict]:
    results = []
    with Image.open(path) as opened:
        image = ImageOps.exif_transpose(opened)
        image = image.convert("RGBA" if "A" in image.getbands() or "transparency" in image.info else "RGB")
        widths = [w for w in IMAGE_WIDTHS if w < image.width] + [min(image.width, IMAGE_WIDTHS[-1])]
        for width in dict.fromkeys(widths):
            height = max(1, round(image.height * width / image.width))
            target = out / f"w{width}.webp"
            resized = image if width == image.width else image.resize((width, height), Image.Resampling.LANCZOS)
            # small artwork such as logos shows compression easily
            resized.save(target, "WEBP", quality=92 if image.width <= 800 else 80, method=4)
            results.append(
                {
                    "path": target,
                    "profile": f"w{width}",
                    "mime": "image/webp",
                    "width": width,
                    "height": height,
                    "size": target.stat().st_size,
                }
            )
    return results


def delete_after_commit(db: Session, key: str, public: bool) -> None:
    """Old files go only once the change that replaced them is safely stored."""
    event.listen(db, "after_commit", lambda _: get_storage().delete(key, public=public), once=True)


def store_variants(asset: MediaAsset, files: Iterable[dict]) -> None:
    """Uploads the web versions, then swaps them in. File names change with the content, so caches never go stale."""
    storage, stamp = get_storage(), asset.checksum[:10]
    old = [v["key"] for v in asset.variants or []]
    variants = []
    for f in files:
        key = f"{asset.kind}/{asset.id}/{stamp}-{f['path'].name}"
        storage.put(key, f["path"], f["mime"], public=True)
        variants.append({"key": key, **{k: v for k, v in f.items() if k != "path"}})
    asset.variants = variants
    kept = {v["key"] for v in variants}
    for key in old:
        if key not in kept and (db := object_session(asset)):
            delete_after_commit(db, key, public=True)


def ingest(
    db: Session,
    source: BinaryIO,
    filename: str | None,
    user: User | None,
    *,
    alt: str = "",
    folder_id: uuid.UUID | None = None,
    replace: MediaAsset | None = None,
    public: bool = False,
) -> MediaAsset:
    """Checks and stores an upload. Images are ready at once; videos are queued for the worker."""
    s = get_settings()
    filename = safe_filename(filename)
    ext = Path(filename).suffix.lower()
    kind = "video" if ext in VIDEO_TYPES else "document" if ext in DOCUMENT_TYPES else "image"
    if replace and replace.kind != kind:
        raise bad_file(f"Replace this file with another {replace.kind}.")
    limit = {"video": s.max_video_mb, "document": s.max_document_mb, "image": s.max_image_mb}[kind]
    with tempfile.TemporaryDirectory(prefix="tf-upload-") as tmp:
        work = Path(tmp)
        path = work / f"original{ext if ext.isascii() else ''}"
        size, checksum = copy_limited(source, path, limit)
        width = height = duration = None
        details: dict = {}
        variants: list[dict] = []
        if kind == "video":
            mime = VIDEO_TYPES[ext]
            try:
                info = video.probe(path)
            except video.VideoError as error:
                raise bad_file(str(error)) from error
            if info.duration > s.max_video_seconds:
                raise bad_file(f"Use a video shorter than {s.max_video_seconds} seconds.")
            if max(info.width, info.height) > 8192:
                raise bad_file("Use a video no larger than 8K.")
            width, height, duration, details = info.width, info.height, info.duration, {"probe": info.to_dict()}
        elif kind == "document":
            mime = document_mime(path, filename)
        elif ext == ".svg":
            mime = "image/svg+xml"
            if size > 2 * 1024 * 1024:
                raise bad_file("Use an SVG smaller than 2 MB.")
            try:
                clean, width, height = sanitize_svg(path.read_bytes())
            except UnsafeSvg as error:
                raise bad_file(str(error)) from error
            path.write_bytes(clean)
            target = work / "image.svg"
            target.write_bytes(clean)
            variants = [
                {"path": target, "profile": "svg", "mime": mime, "width": width, "height": height, "size": len(clean)}
            ]
        else:
            mime, ext, width, height = image_mime(path)
            variants = _image_variants(path, work)

        asset = replace or MediaAsset(
            id=uuid.uuid4(),
            kind=kind,
            variants=[],
            alt=alt,
            folder_id=folder_id,
            uploaded_by_id=user.id if user else None,
        )
        old_original = asset.original_key if replace else None
        old_checksum = asset.checksum if replace else None
        asset.filename, asset.mime, asset.size, asset.checksum = filename, mime, size, checksum
        asset.width, asset.height, asset.duration, asset.details, asset.error = width, height, duration, details, None
        asset.original_key = f"originals/{asset.id}/{checksum[:10]}{ext}"
        if not replace:
            asset.is_public = kind != "document" or public
        storage = get_storage()
        storage.put(asset.original_key, path, mime, public=False)
        if kind == "document" and asset.is_public:
            variants = [
                {
                    "path": path.rename(work / filename.replace(" ", "-")),
                    "profile": "document",
                    "mime": mime,
                    "size": size,
                }
            ]
        if kind == "video":
            asset.status = "uploaded"
            db.add(asset)
            db.flush()
            enqueue(db, "process_video", {"media_id": str(asset.id), "checksum": checksum})
        else:
            store_variants(asset, variants)
            asset.status = "ready"
            db.add(asset)
            db.flush()
        if old_original and old_checksum != checksum:
            delete_after_commit(db, old_original, public=False)
    return asset


def set_document_public(asset: MediaAsset, public: bool) -> None:
    with tempfile.TemporaryDirectory(prefix="tf-doc-") as tmp:
        files = []
        if public:
            path = Path(tmp) / asset.filename.replace(" ", "-")
            get_storage().fetch(asset.original_key, path)
            files = [{"path": path, "profile": "document", "mime": asset.mime, "size": asset.size}]
        store_variants(asset, files)
        asset.is_public = public


def delete_files(db: Session, asset: MediaAsset) -> None:
    delete_after_commit(db, asset.original_key, public=False)
    for variant in asset.variants:
        delete_after_commit(db, variant["key"], public=True)


def usage(db: Session, media_id: uuid.UUID) -> list[dict]:
    """Where a file is used, in working copies and live content."""
    needle = f"%{media_id}%"
    found: list[dict] = []
    rows = db.execute(
        select(Page.name, PageSection.key)
        .join(PageSection)
        .where(or_(cast(PageSection.draft, Text).like(needle), cast(PageSection.published, Text).like(needle)))
    )
    found += [{"type": "Page", "name": f"{page}, {key.replace('-', ' ')}"} for page, key in rows]
    for key in db.scalars(select(SiteSetting.key).where(cast(SiteSetting.value, Text).like(needle))):
        found.append({"type": "Settings", "name": key.capitalize()})
    for model, label, title in (
        (Article, "Article", Article.title),
        (Project, "Project", Project.title),
        (Service, "Service", Service.name),
        (Client, "Client", Client.name),
        (Testimonial, "Testimonial", Testimonial.name),
        (Author, "Author", Author.name),
    ):
        tests = [
            c == media_id
            for c in model.__table__.c
            if any(fk.column.table.name == "media_assets" for fk in c.foreign_keys)
        ]
        if hasattr(model, "published"):
            tests.append(cast(model.published, Text).like(needle))
        if model is Service:
            tests.append(cast(Service.related_published, Text).like(needle))
            tests.append(Service.related.any(ServiceRelatedWork.image_id == media_id))
        if model is Article:
            tests.append(Article.body.like(needle))
        if model is Project:
            tests.append(Project.id.in_(select(ProjectMedia.project_id).where(ProjectMedia.media_id == media_id)))
        found += [
            {"type": label, "name": name.replace("\n", " ")} for name in db.scalars(select(title).where(or_(*tests)))
        ]
    return found


# ---------- Output ----------
def variant_url(key: str) -> str:
    return f"{get_settings().media_base_url}/{key}"


def public_media(asset: MediaAsset, alt: str | None = None) -> dict | None:
    """What the website receives. None when there is no public version yet."""
    if not asset.variants:
        return None
    out = {
        "id": str(asset.id),
        "kind": asset.kind,
        "alt": alt or asset.alt,
        "width": asset.width,
        "height": asset.height,
    }
    if asset.kind == "video":
        sources = [v for v in asset.variants if v["mime"].startswith("video/")]
        poster = next((v for v in asset.variants if v["profile"] == "poster"), None)
        out["sources"] = [
            {"url": variant_url(v["key"]), "mime": v["mime"], "profile": v["profile"], "width": v["width"]}
            for v in sources
        ]
        out["url"] = variant_url(next((v for v in sources if v["mime"] == "video/mp4"), sources[0])["key"])
        out["poster"] = variant_url(poster["key"]) if poster else None
        out["duration"] = asset.duration
        return out
    if asset.kind == "document":
        return {**out, "url": variant_url(asset.variants[0]["key"]), "filename": asset.filename}
    best = min(asset.variants, key=lambda v: abs((v["width"] or 0) - 1600))
    out["url"] = variant_url(best["key"])
    out["srcset"] = (
        [{"url": variant_url(v["key"]), "width": v["width"]} for v in asset.variants] if len(asset.variants) > 1 else []
    )
    return out


def admin_media(asset: MediaAsset) -> dict:
    public = public_media(asset) or {}
    if asset.kind == "video":
        thumb = public.get("poster")
    elif asset.kind == "image" and asset.variants:
        thumb = variant_url(min(asset.variants, key=lambda v: v["width"] or 0)["key"])
    else:
        thumb = None
    return {
        "id": str(asset.id),
        "kind": asset.kind,
        "status": asset.status,
        "filename": asset.filename,
        "alt": asset.alt,
        "mime": asset.mime,
        "size": asset.size,
        "width": asset.width,
        "height": asset.height,
        "duration": asset.duration,
        "error": asset.error,
        "is_public": asset.is_public,
        "folder": {"id": str(asset.folder.id), "name": asset.folder.name} if asset.folder else None,
        "created_at": asset.created_at,
        "updated_at": asset.updated_at,
        "thumbnail": thumb,
        "public": public or None,
        "variants": [
            {
                "profile": v["profile"],
                "mime": v["mime"],
                "width": v.get("width"),
                "height": v.get("height"),
                "size": v["size"],
            }
            for v in asset.variants
        ],
        "parent_id": str(asset.parent_id) if asset.parent_id else None,
    }
