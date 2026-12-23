import uuid
from datetime import datetime

from sqlalchemy import Boolean, ForeignKey, Integer, String, Text, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column, relationship

from .base import Publishable, Record


class FormDefinition(Record, Publishable):
    """A contact form. The columns and `fields` are the working copy; `published` is what visitors fill in."""

    __tablename__ = "form_definitions"
    slug: Mapped[str] = mapped_column(String(40), unique=True)  # never changes: enquiries and links use it
    name: Mapped[str] = mapped_column(String(80))  # used in the admin panel and on enquiries
    title: Mapped[str] = mapped_column(String(60), default="")  # the tab visitors see
    description: Mapped[str] = mapped_column(String(300), default="")
    heading: Mapped[str] = mapped_column(String(80), default="")
    intro: Mapped[str] = mapped_column(Text, default="")
    consent: Mapped[str] = mapped_column(Text, default="")
    submit_label: Mapped[str] = mapped_column(String(60), default="")
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, server_default="true")
    guided_config: Mapped[dict] = mapped_column(default=dict)
    published_version: Mapped[int] = mapped_column(Integer, default=0, server_default="0")
    fields: Mapped[list["FormField"]] = relationship(
        cascade="all, delete-orphan", lazy="selectin", order_by="FormField.position"
    )


class FormField(Record):
    __tablename__ = "form_fields"
    form_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("form_definitions.id", ondelete="CASCADE"), index=True)
    field_key: Mapped[str] = mapped_column(String(40))
    label: Mapped[str] = mapped_column(String(120))
    field_type: Mapped[str] = mapped_column(String(20))
    placeholder: Mapped[str] = mapped_column(String(160), default="")
    help_text: Mapped[str] = mapped_column(String(300), default="")
    is_required: Mapped[bool] = mapped_column(Boolean, default=False)
    is_enabled: Mapped[bool] = mapped_column(Boolean, default=True)
    position: Mapped[int] = mapped_column(Integer, default=0)
    default_value: Mapped[str] = mapped_column(String(300), default="")
    validation_config: Mapped[dict] = mapped_column(default=dict)
    options_config: Mapped[list] = mapped_column(default=list)
    conditional_config: Mapped[dict | None]
    # checked at commit, so two fields can swap names in one save
    __table_args__ = (UniqueConstraint("form_id", "field_key", deferrable=True, initially="DEFERRED"),)


class FormRevision(Record):
    """Every published version. Enquiries point at the version that was filled in."""

    __tablename__ = "form_revisions"
    form_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("form_definitions.id", ondelete="CASCADE"))
    version: Mapped[int] = mapped_column(Integer)
    data: Mapped[dict]
    replaced_at: Mapped[datetime | None]
    user_id: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("users.id", ondelete="SET NULL"))
    user_name: Mapped[str] = mapped_column(String(120), default="")
    __table_args__ = (UniqueConstraint("form_id", "version"),)
