import uuid

from sqlalchemy import BigInteger, Boolean, Float, ForeignKey, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from .base import Record


class MediaFolder(Record):
    __tablename__ = "media_folders"
    name: Mapped[str] = mapped_column(String(80), unique=True)


class MediaAsset(Record):
    __tablename__ = "media_assets"
    kind: Mapped[str] = mapped_column(String(12), index=True)  # image | video | document
    status: Mapped[str] = mapped_column(String(12), default="ready", index=True)  # uploaded processing ready failed
    filename: Mapped[str] = mapped_column(String(255))
    alt: Mapped[str] = mapped_column(String(300), default="", server_default="")
    mime: Mapped[str] = mapped_column(String(100))
    size: Mapped[int] = mapped_column(BigInteger)
    width: Mapped[int | None] = mapped_column(Integer)
    height: Mapped[int | None] = mapped_column(Integer)
    duration: Mapped[float | None] = mapped_column(Float)
    checksum: Mapped[str] = mapped_column(String(64), index=True)
    original_key: Mapped[str] = mapped_column(String(300))  # private storage
    # [{"key", "width", "height", "size", "mime", "profile"}] in public storage
    variants: Mapped[list] = mapped_column(default=list, server_default="[]")
    details: Mapped[dict] = mapped_column(default=dict, server_default="{}")  # probe output, processing profile
    error: Mapped[str | None] = mapped_column(Text)
    is_public: Mapped[bool] = mapped_column(Boolean, default=True, server_default="true")
    folder_id: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("media_folders.id", ondelete="SET NULL"), index=True)
    parent_id: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("media_assets.id", ondelete="SET NULL"))
    uploaded_by_id: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("users.id", ondelete="SET NULL"))
    folder: Mapped[MediaFolder | None] = relationship(lazy="joined")
