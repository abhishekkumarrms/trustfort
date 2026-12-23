import uuid
from datetime import date, datetime

from sqlalchemy import Boolean, Column, ForeignKey, Index, Integer, String, Table, Text, UniqueConstraint
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column, relationship

from .base import Base, Publishable, Record
from .media import MediaAsset

media_fk = lambda: ForeignKey("media_assets.id", ondelete="RESTRICT")  # noqa: E731


# ---------- Pages ----------
class Page(Record):
    __tablename__ = "pages"
    slug: Mapped[str] = mapped_column(String(60), unique=True)
    path: Mapped[str] = mapped_column(String(120))
    name: Mapped[str] = mapped_column(String(80))
    sections: Mapped[list["PageSection"]] = relationship(back_populates="page", order_by="PageSection.position")


class PageSection(Record):
    __tablename__ = "page_sections"
    page_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("pages.id", ondelete="CASCADE"))
    key: Mapped[str] = mapped_column(String(60))
    draft: Mapped[dict] = mapped_column(default=dict)
    published: Mapped[dict | None]
    is_visible: Mapped[bool] = mapped_column(Boolean, default=True)
    published_visible: Mapped[bool] = mapped_column(Boolean, default=True)
    position: Mapped[int] = mapped_column(Integer, default=0)
    published_position: Mapped[int] = mapped_column(Integer, default=0)
    published_at: Mapped[datetime | None]
    version: Mapped[int] = mapped_column(Integer, default=1)
    page: Mapped[Page] = relationship(back_populates="sections")
    __table_args__ = (UniqueConstraint("page_id", "key"),)


# ---------- Articles ----------
article_tags = Table(
    "article_tags",
    Base.metadata,
    Column("article_id", ForeignKey("articles.id", ondelete="CASCADE"), primary_key=True),
    Column("tag_id", ForeignKey("tags.id", ondelete="CASCADE"), primary_key=True),
)


class Category(Record):
    __tablename__ = "categories"
    name: Mapped[str] = mapped_column(String(80), unique=True)
    slug: Mapped[str] = mapped_column(String(120), unique=True)
    description: Mapped[str] = mapped_column(String(300), default="", server_default="")


class Tag(Record):
    __tablename__ = "tags"
    name: Mapped[str] = mapped_column(String(60), unique=True)
    slug: Mapped[str] = mapped_column(String(120), unique=True)


class Author(Record):
    __tablename__ = "authors"
    name: Mapped[str] = mapped_column(String(120))
    role: Mapped[str] = mapped_column(String(120), default="", server_default="")
    bio: Mapped[str] = mapped_column(Text, default="", server_default="")
    photo_id: Mapped[uuid.UUID | None] = mapped_column(media_fk())


class Article(Record, Publishable):
    __tablename__ = "articles"
    title: Mapped[str] = mapped_column(String(200))
    subtitle: Mapped[str] = mapped_column(String(300), default="")
    slug: Mapped[str] = mapped_column(String(120), unique=True)
    live_slug: Mapped[str | None] = mapped_column(String(120), unique=True)
    excerpt: Mapped[str] = mapped_column(String(400), default="")
    body: Mapped[str] = mapped_column(Text, default="")
    reading_minutes: Mapped[int] = mapped_column(Integer, default=1)
    is_featured: Mapped[bool] = mapped_column(Boolean, default=False)
    cover_id: Mapped[uuid.UUID | None] = mapped_column(media_fk())
    category_id: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("categories.id", ondelete="SET NULL"), index=True)
    author_id: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("authors.id", ondelete="SET NULL"), index=True)
    seo_title: Mapped[str] = mapped_column(String(120), default="")
    seo_description: Mapped[str] = mapped_column(String(300), default="")
    og_image_id: Mapped[uuid.UUID | None] = mapped_column(media_fk())
    tags: Mapped[list[Tag]] = relationship(secondary=article_tags, lazy="selectin", order_by=Tag.name)


# ---------- Projects and services ----------
project_services = Table(
    "project_services",
    Base.metadata,
    Column("project_id", ForeignKey("projects.id", ondelete="CASCADE"), primary_key=True),
    Column("service_id", ForeignKey("services.id", ondelete="CASCADE"), primary_key=True),
)


class Service(Record, Publishable):
    __tablename__ = "services"
    name: Mapped[str] = mapped_column(String(120))
    slug: Mapped[str] = mapped_column(String(120), unique=True)
    headline: Mapped[str] = mapped_column(String(200), default="")
    description: Mapped[str] = mapped_column(Text, default="")
    features: Mapped[list] = mapped_column(default=list)
    image_id: Mapped[uuid.UUID | None] = mapped_column(media_fk())
    image_crop: Mapped[dict | None]
    home_image_id: Mapped[uuid.UUID | None] = mapped_column(media_fk())
    icon_id: Mapped[uuid.UUID | None] = mapped_column(media_fk())
    # related work has its own working copy (the rows) and its own live copy, so each publishes separately
    related: Mapped[list["ServiceRelatedWork"]] = relationship(
        cascade="all, delete-orphan", lazy="selectin", order_by="ServiceRelatedWork.position"
    )
    related_published: Mapped[list | None] = mapped_column(JSONB(none_as_null=True))
    related_published_at: Mapped[datetime | None]
    related_version: Mapped[int] = mapped_column(Integer, default=1, server_default="1")


class ServiceRelatedWork(Record):
    """One button, and the picture it shows, under "Related work" on the Services page."""

    __tablename__ = "service_related_work"
    service_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("services.id", ondelete="CASCADE"), index=True)
    title: Mapped[str] = mapped_column(String(200))
    slug: Mapped[str] = mapped_column(String(120))
    image_id: Mapped[uuid.UUID | None] = mapped_column(media_fk(), index=True)
    alt: Mapped[str] = mapped_column(String(300), default="", server_default="")
    project_id: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("projects.id", ondelete="SET NULL"), index=True)
    position: Mapped[int] = mapped_column(Integer, default=0, server_default="0")
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, server_default="true")
    # checked at commit, so two items can swap addresses in one save
    __table_args__ = (UniqueConstraint("service_id", "slug", deferrable=True, initially="DEFERRED"),)


class Project(Record, Publishable):
    __tablename__ = "projects"
    title: Mapped[str] = mapped_column(String(200))
    slug: Mapped[str] = mapped_column(String(120), unique=True)
    live_slug: Mapped[str | None] = mapped_column(String(120), unique=True)
    eyebrow: Mapped[str] = mapped_column(String(120), default="")
    category: Mapped[str] = mapped_column(String(120), default="")
    client_name: Mapped[str] = mapped_column(String(160), default="")
    industry: Mapped[str] = mapped_column(String(120), default="")
    location: Mapped[str] = mapped_column(String(160), default="")
    event_date: Mapped[date | None]
    card_text: Mapped[str] = mapped_column(String(200), default="")
    summary: Mapped[str] = mapped_column(Text, default="")
    story: Mapped[str] = mapped_column(Text, default="")
    is_featured: Mapped[bool] = mapped_column(Boolean, default=False)
    cover_id: Mapped[uuid.UUID | None] = mapped_column(media_fk())
    cover_crop: Mapped[dict | None]
    hero_id: Mapped[uuid.UUID | None] = mapped_column(media_fk())
    hero_crop: Mapped[dict | None]
    services: Mapped[list[Service]] = relationship(
        secondary=project_services, lazy="selectin", order_by=Service.position
    )
    gallery: Mapped[list["ProjectMedia"]] = relationship(
        cascade="all, delete-orphan", lazy="selectin", order_by="ProjectMedia.position"
    )


class ProjectMedia(Record):
    __tablename__ = "project_media"
    project_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("projects.id", ondelete="CASCADE"), index=True)
    media_id: Mapped[uuid.UUID] = mapped_column(media_fk(), index=True)
    alt: Mapped[str] = mapped_column(String(300), default="")
    position: Mapped[int] = mapped_column(Integer, default=0)
    media: Mapped[MediaAsset] = relationship(lazy="joined")


# ---------- Clients ----------
class Client(Record, Publishable):
    __tablename__ = "clients"
    name: Mapped[str] = mapped_column(String(160), unique=True)
    logo_id: Mapped[uuid.UUID | None] = mapped_column(media_fk())
    logo_alt: Mapped[str] = mapped_column(String(300), default="")
    logo_width: Mapped[int | None] = mapped_column(Integer)
    logo_height: Mapped[int | None] = mapped_column(Integer)
    industry: Mapped[str] = mapped_column(String(120), default="")
    website: Mapped[str] = mapped_column(String(500), default="")
    is_approved: Mapped[bool] = mapped_column(Boolean, default=False)


class Testimonial(Record, Publishable):
    __tablename__ = "testimonials"
    name: Mapped[str] = mapped_column(String(120))
    designation: Mapped[str] = mapped_column(String(120), default="")
    company: Mapped[str] = mapped_column(String(160), default="")
    quote: Mapped[str] = mapped_column(Text, default="")
    photo_id: Mapped[uuid.UUID | None] = mapped_column(media_fk())
    is_approved: Mapped[bool] = mapped_column(Boolean, default=False)
    is_featured: Mapped[bool] = mapped_column(Boolean, default=False)


# ---------- Site ----------
class SiteSetting(Base):
    __tablename__ = "site_settings"
    key: Mapped[str] = mapped_column(String(40), primary_key=True)
    value: Mapped[dict] = mapped_column(default=dict)
    version: Mapped[int] = mapped_column(Integer, default=1)
    updated_at: Mapped[datetime | None]


class NavigationMenu(Record):
    __tablename__ = "navigation_menus"
    key: Mapped[str] = mapped_column(String(40), unique=True)
    name: Mapped[str] = mapped_column(String(80))
    items: Mapped[list["NavigationItem"]] = relationship(
        cascade="all, delete-orphan", order_by="NavigationItem.position", lazy="selectin"
    )


class NavigationItem(Record):
    __tablename__ = "navigation_items"
    menu_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("navigation_menus.id", ondelete="CASCADE"), index=True)
    label: Mapped[str] = mapped_column(String(60))
    url: Mapped[str] = mapped_column(String(500))
    is_visible: Mapped[bool] = mapped_column(Boolean, default=True)
    position: Mapped[int] = mapped_column(Integer, default=0)


class Redirect(Record):
    __tablename__ = "redirects"
    from_path: Mapped[str] = mapped_column(String(300), unique=True)
    to_path: Mapped[str] = mapped_column(String(500))
    is_permanent: Mapped[bool] = mapped_column(Boolean, default=True)


class Revision(Record):
    """Every published version of a section, setting or content item."""

    __tablename__ = "revisions"
    entity_type: Mapped[str] = mapped_column(String(40))
    entity_id: Mapped[str] = mapped_column(String(80))
    data: Mapped[dict]
    user_id: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("users.id", ondelete="SET NULL"))
    user_name: Mapped[str] = mapped_column(String(120), default="")
    __table_args__ = (Index("ix_revisions_entity", "entity_type", "entity_id", "created_at"),)
