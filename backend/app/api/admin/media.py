import uuid
from typing import Annotated, Literal

from fastapi import APIRouter, Depends, File, Form, Query, UploadFile
from fastapi.responses import StreamingResponse
from pydantic import BaseModel, Field
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from ...core.db import get_db
from ...core.errors import ApiError, conflict, invalid, not_found
from ...models import MediaAsset, MediaFolder, User
from ...services import media
from ...services.audit import record
from ...services.jobs import enqueue
from ...services.storage import get_storage
from ..deps import require

router = APIRouter(prefix="/media", tags=["media"])
use, manage = require("media.upload"), require("media.manage")


class MediaIn(BaseModel):
    alt: str | None = Field(None, max_length=300)
    filename: str | None = Field(None, max_length=200)
    folder_id: uuid.UUID | None = None
    is_public: bool | None = None


class FolderIn(BaseModel):
    name: str = Field(min_length=1, max_length=80)


class SpeedIn(BaseModel):
    speed: float = Field(ge=0.25, le=2)


class IdsIn(BaseModel):
    ids: list[uuid.UUID] = Field(max_length=200)


def download(chunks, filename: str, mime: str) -> StreamingResponse:
    """Always a download, never shown in the page, whatever the file claims to be."""
    from urllib.parse import quote

    headers = {
        "Content-Disposition": f"attachment; filename*=UTF-8''{quote(filename)}",
        "X-Content-Type-Options": "nosniff",
        "Cache-Control": "private, no-store",
    }
    return StreamingResponse(chunks, media_type=mime, headers=headers)


def _load(db: Session, media_id: uuid.UUID) -> MediaAsset:
    asset = db.get(MediaAsset, media_id)
    if not asset:
        raise not_found("This file")
    return asset


@router.get("")
def list_media(
    kind: Literal["image", "video", "document"] | None = None,
    q: str = "",
    folder: str | None = None,
    sort: Literal["newest", "oldest", "name", "largest"] = "newest",
    page: int = Query(1, ge=1),
    size: int = Query(40, ge=1, le=100),
    _: User = Depends(use),
    db: Session = Depends(get_db),
):
    where = []
    if kind:
        where.append(MediaAsset.kind == kind)
    if q.strip():
        term = q.strip().replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_")
        where.append(MediaAsset.filename.ilike(f"%{term}%") | MediaAsset.alt.ilike(f"%{term}%"))
    if folder == "none":
        where.append(MediaAsset.folder_id.is_(None))
    elif folder:
        try:
            where.append(MediaAsset.folder_id == uuid.UUID(folder))
        except ValueError:
            raise invalid({"folder": "Choose a folder."}) from None
    order = {
        "newest": MediaAsset.created_at.desc(),
        "oldest": MediaAsset.created_at,
        "name": func.lower(MediaAsset.filename),
        "largest": MediaAsset.size.desc(),
    }[sort]
    total = db.scalar(select(func.count()).select_from(MediaAsset).where(*where))
    rows = db.scalars(
        select(MediaAsset).where(*where).order_by(order, MediaAsset.id).offset((page - 1) * size).limit(size)
    )
    return {
        "items": [media.admin_media(a) for a in rows],
        "total": total,
        "page": page,
        "pages": max(1, -(-total // size)),
    }


@router.post("/by-ids", summary="Details for the files used in a form")
def media_by_ids(body: IdsIn, _: User = Depends(use), db: Session = Depends(get_db)):
    return {"items": [media.admin_media(a) for a in db.scalars(select(MediaAsset).where(MediaAsset.id.in_(body.ids)))]}


@router.post("/upload", status_code=201)
def upload(
    file: Annotated[UploadFile, File()],
    alt: Annotated[str, Form(max_length=300)] = "",
    folder_id: Annotated[uuid.UUID | None, Form()] = None,
    user: User = Depends(use),
    db: Session = Depends(get_db),
):
    if folder_id and not db.get(MediaFolder, folder_id):
        raise invalid({"folder_id": "Choose a folder."})
    asset = media.ingest(db, file.file, file.filename, user, alt=alt.strip(), folder_id=folder_id)
    record(db, user, "upload", "media", asset.id, f"Uploaded {asset.filename}")
    db.commit()
    db.refresh(asset)
    return media.admin_media(asset)


@router.get("/folders")
def list_folders(_: User = Depends(use), db: Session = Depends(get_db)):
    counts = dict(db.execute(select(MediaAsset.folder_id, func.count()).group_by(MediaAsset.folder_id)).all())
    rows = db.scalars(select(MediaFolder).order_by(func.lower(MediaFolder.name)))
    return {"items": [{"id": str(f.id), "name": f.name, "count": counts.get(f.id, 0)} for f in rows]}


@router.post("/folders", status_code=201)
def create_folder(body: FolderIn, user: User = Depends(use), db: Session = Depends(get_db)):
    name = " ".join(body.name.split())
    if not name:
        raise invalid({"name": "Enter a name."})
    if db.scalar(select(MediaFolder.id).where(func.lower(MediaFolder.name) == name.lower())):
        raise conflict("This folder already exists.", {"name": "This folder already exists."})
    folder = MediaFolder(name=name)
    db.add(folder)
    db.flush()
    record(db, user, "create", "folder", folder.id, f"Created folder {name}")
    db.commit()
    return {"id": str(folder.id), "name": folder.name, "count": 0}


@router.delete("/folders/{folder_id}", status_code=204, summary="Delete a folder. Its files stay in the library.")
def delete_folder(folder_id: uuid.UUID, user: User = Depends(manage), db: Session = Depends(get_db)):
    folder = db.get(MediaFolder, folder_id)
    if not folder:
        raise not_found("This folder")
    db.delete(folder)
    record(db, user, "delete", "folder", folder_id, f"Deleted folder {folder.name}")
    db.commit()


@router.get("/{media_id}")
def get_media(media_id: uuid.UUID, _: User = Depends(use), db: Session = Depends(get_db)):
    return {**media.admin_media(_load(db, media_id)), "usage": media.usage(db, media_id)}


@router.patch("/{media_id}")
def update_media(media_id: uuid.UUID, body: MediaIn, user: User = Depends(use), db: Session = Depends(get_db)):
    asset = _load(db, media_id)
    if asset.uploaded_by_id != user.id and not user.can("media.manage"):
        raise ApiError(403, "forbidden", "You can only edit files you uploaded.")
    sent = body.model_fields_set
    if "alt" in sent:
        asset.alt = " ".join((body.alt or "").split())
    if body.filename:
        # the extension stays, so the file still opens
        stem = media.safe_filename(body.filename).removesuffix("." + asset.filename.rpartition(".")[2])
        asset.filename = f"{stem}.{asset.filename.rpartition('.')[2]}"
    if "folder_id" in sent:
        if body.folder_id and not db.get(MediaFolder, body.folder_id):
            raise invalid({"folder_id": "Choose a folder."})
        asset.folder_id = body.folder_id
    if body.is_public is not None and body.is_public != asset.is_public:
        if asset.kind != "document":
            raise invalid({"is_public": "Only documents can be private."})
        media.set_document_public(asset, body.is_public)
    record(db, user, "save", "media", asset.id, f"Updated {asset.filename}")
    db.commit()
    db.refresh(asset)
    return media.admin_media(asset)


@router.post("/{media_id}/replace", summary="Swap the file everywhere it is used")
def replace_media(
    media_id: uuid.UUID,
    file: Annotated[UploadFile, File()],
    user: User = Depends(manage),
    db: Session = Depends(get_db),
):
    asset = _load(db, media_id)
    media.ingest(db, file.file, file.filename, user, replace=asset)
    record(db, user, "replace", "media", asset.id, f"Replaced {asset.filename}")
    db.commit()
    db.refresh(asset)
    return media.admin_media(asset)


@router.post("/{media_id}/slowed-copy", status_code=202, summary="Make a separate copy at another speed")
def slowed_copy(media_id: uuid.UUID, body: SpeedIn, user: User = Depends(use), db: Session = Depends(get_db)):
    source = _load(db, media_id)
    if source.kind != "video":
        raise invalid({"media_id": "Choose a video."})
    if body.speed == 1:
        raise invalid({"speed": "Choose a speed other than normal."})
    if source.duration and source.duration / body.speed > media.get_settings().max_video_seconds:
        raise invalid({"speed": "The copy would be too long. Choose a faster speed."})
    stem = source.filename.rpartition(".")[0]
    copy = MediaAsset(
        id=uuid.uuid4(),
        kind="video",
        status="uploaded",
        filename=f"{stem} {body.speed:g}x.mp4",
        alt=source.alt,
        mime="video/mp4",
        size=0,
        checksum="pending",
        original_key=f"originals/pending-{uuid.uuid4()}",
        variants=[],
        folder_id=source.folder_id,
        parent_id=source.id,
        uploaded_by_id=user.id,
    )
    db.add(copy)
    enqueue(db, "retime_video", {"media_id": str(source.id), "target_id": str(copy.id), "speed": body.speed})
    record(db, user, "process", "media", copy.id, f"Started a {body.speed:g}x copy of {source.filename}")
    db.commit()
    db.refresh(copy)
    return media.admin_media(copy)


@router.get("/{media_id}/original", summary="Download the file that was uploaded")
def original(media_id: uuid.UUID, _: User = Depends(use), db: Session = Depends(get_db)):
    asset = _load(db, media_id)
    return download(get_storage().stream(asset.original_key), asset.filename, asset.mime)


@router.delete("/{media_id}", status_code=204)
def delete_media(media_id: uuid.UUID, user: User = Depends(manage), db: Session = Depends(get_db)):
    asset = _load(db, media_id)
    if used := media.usage(db, media_id):
        names = ", ".join(u["name"] for u in used[:3])
        raise conflict(f"This file is used in {names}. Remove it there first.")
    media.delete_files(db, asset)
    db.delete(asset)
    record(db, user, "delete", "media", media_id, f"Deleted {asset.filename}")
    db.commit()
