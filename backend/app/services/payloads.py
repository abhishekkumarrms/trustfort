"""What the public website receives. `draft=True` is used only behind a preview token."""

import re
import uuid
from datetime import UTC, datetime
from html import escape

from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session, selectinload

from ..content.fields import MEDIA_KINDS, Field, walk
from ..content.resources import RESOURCES
from ..content.sections import PAGES, SETTINGS
from ..core.errors import not_found
from ..models import (
    Article,
    Author,
    Category,
    Client,
    MediaAsset,
    NavigationMenu,
    Page,
    Project,
    Redirect,
    Service,
    SiteSetting,
    Tag,
    Testimonial,
)
from .media import public_media
from .publishing import dump, restored
from .related import live_copy

PAGE_SIZE = 12


class Content:
    def __init__(self, db: Session, draft: bool = False):
        self.db, self.draft = db, draft
        self._media: dict[str, MediaAsset] = {}

    # ---------- Media ----------
    def _load(self, ids: set[str]) -> None:
        missing = [uuid.UUID(i) for i in ids if i not in self._media]
        if missing:
            for asset in self.db.scalars(select(MediaAsset).where(MediaAsset.id.in_(missing))):
                self._media[str(asset.id)] = asset

    def media(self, media_id: str | None, alt: str | None = None) -> dict | None:
        if not media_id:
            return None
        self._load({media_id})
        asset = self._media.get(media_id)
        return public_media(asset, alt) if asset else None

    def expand(self, fields: tuple[Field, ...], data: dict) -> dict:
        """Swaps media ids for addresses. References keep their ids for the caller to resolve."""
        data = restored(fields, data)
        ids: set[str] = set()
        walk(fields, data, lambda f, v, _: ids.add(v) if f.kind in MEDIA_KINDS and v else None)
        self._load(ids)
        return walk(fields, data, lambda f, v, _: self.media(v) if f.kind in MEDIA_KINDS else v)

    # ---------- Content items ----------
    def rows(self, key: str, *where, order=None, limit: int | None = None, offset: int = 0) -> list:
        model = RESOURCES[key].model
        query = select(model).where(self._live(model), *where)
        query = query.order_by(*(order or (model.position, model.created_at))).offset(offset)
        return list(self.db.scalars(query.limit(limit) if limit else query))

    def _live(self, model):
        if self.draft:
            return model.status != "archived"
        return (
            model.status.in_(("published", "scheduled"))
            & model.published.is_not(None)
            & (model.published_at <= datetime.now(UTC))
        )

    def raw(self, obj, key: str) -> dict:
        return dump(obj, RESOURCES[key]) if self.draft else obj.published

    def item(self, obj, key: str) -> dict:
        return {"id": str(obj.id), **self.expand(RESOURCES[key].fields, self.raw(obj, key))}

    def services(self) -> list[dict]:
        return self._services(self.rows("services"))

    def service_by_slug(self, slug: str) -> dict:
        # the live address is the one in the live copy
        found = [s for s in self.rows("services") if self.raw(s, "services")["slug"] == slug]
        if not found:
            raise not_found("This service")
        return self._services(found)[0]

    def _services(self, rows: list[Service]) -> list[dict]:
        related = {s.id: live_copy(s) if self.draft else s.related_published or [] for s in rows}
        items = [i for group in related.values() for i in group]
        self._load({i["image"] for i in items if i["image"]})
        wanted = [uuid.UUID(i["project"]) for i in items if i["project"]]
        projects = (
            {str(p.id): self.raw(p, "projects")["slug"] for p in self.rows("projects", Project.id.in_(wanted))}
            if wanted
            else {}
        )
        return [
            self.item(s, "services")
            | {
                "related": [
                    {
                        "id": i["id"],
                        "title": i["title"],
                        "slug": i["slug"],
                        "image": self.media(i["image"], i["alt"] or None),
                        "project": projects.get(i["project"]),
                    }
                    for i in related[s.id]
                ]
            }
            for s in rows
        ]

    def clients(self) -> list[dict]:
        return [self._client(c) for c in self.rows("clients")]

    def _client(self, client: Client) -> dict:
        data = self.item(client, "clients")
        alt = data["logo_alt"] or f"{data['name']} logo"
        return {
            "id": data["id"],
            "name": data["name"],
            "website": data["website"],
            "industry": data["industry"],
            "logo": {**data["logo"], "alt": alt} if data["logo"] else None,
            "size": [data["logo_width"], data["logo_height"]] if data["logo_width"] and data["logo_height"] else None,
        }

    def testimonials(self) -> list[dict]:
        rows = [self.item(t, "testimonials") for t in self.rows("testimonials", Testimonial.is_approved)]
        return sorted(rows, key=lambda t: not t["is_featured"])

    def project_card(self, project: Project) -> dict:
        data = self.item(project, "projects")
        keys = (
            "id",
            "title",
            "slug",
            "eyebrow",
            "category",
            "card_text",
            "cover",
            "cover_crop",
            "hero",
            "hero_crop",
            "is_featured",
        )
        return {k: data[k] for k in keys}

    def project(self, project: Project) -> dict:
        data = self.item(project, "projects")
        wanted = [uuid.UUID(i) for i in data["services"]]
        names = (
            {
                str(s.id): {"name": self.raw(s, "services")["name"], "slug": self.raw(s, "services")["slug"]}
                for s in self.rows("services", Service.id.in_(wanted))
            }
            if wanted
            else {}
        )
        data["services"] = [names[i] for i in data["services"] if i in names]
        data["gallery"] = [
            {**row["media"], "alt": row["alt"] or row["media"]["alt"]} for row in data["gallery"] if row["media"]
        ]
        return data

    def projects(self) -> list[dict]:
        rows = self.rows("projects")
        return [self.project(p) for p in rows]

    def project_by_slug(self, slug: str) -> dict:
        column = Project.slug if self.draft else Project.live_slug
        rows = self.rows("projects", column == slug)
        if not rows:
            raise not_found("This project")
        return self.project(rows[0])

    # ---------- Articles ----------
    def _article(self, article: Article, full: bool) -> dict:
        data = self.item(article, "articles")
        category = self.db.get(Category, uuid.UUID(data["category"])) if data["category"] else None
        author = self.db.get(Author, uuid.UUID(data["author"])) if data["author"] else None
        tags = (
            self.db.scalars(select(Tag).where(Tag.id.in_([uuid.UUID(t) for t in data["tags"]])).order_by(Tag.name))
            if data["tags"]
            else []
        )
        out = {
            "id": data["id"],
            "title": data["title"],
            "subtitle": data["subtitle"],
            "slug": data["slug"],
            "excerpt": data["excerpt"] or data["subtitle"],
            "cover": data["cover"],
            "is_featured": data["is_featured"],
            "reading_minutes": article.reading_minutes,
            "published_at": article.published_at,
            "updated_at": article.updated_at,
            "category": {"name": category.name, "slug": category.slug} if category else None,
            "tags": [{"name": t.name, "slug": t.slug} for t in tags],
            "author": {
                "name": author.name,
                "role": author.role,
                "bio": author.bio,
                "photo": self.media(str(author.photo_id)) if author.photo_id else None,
            }
            if author
            else None,
        }
        if full:
            out["body"] = self._body(data["body"])
            out["seo"] = {
                "title": data["seo_title"],
                "description": data["seo_description"],
                "og_image": data["og_image"],
            }
        return out

    def _body(self, html: str) -> str:
        """Points pictures in the text at the current file, in case it was replaced."""
        self._load(set(re.findall(r'data-media-id="([0-9a-f-]{36})"', html)))

        def fix(match: re.Match) -> str:
            tag = match[0]
            found = re.search(r'data-media-id="([0-9a-f-]{36})"', tag)
            media = self.media(found[1]) if found else None
            if not media:
                return tag
            return re.sub(r'\ssrc="[^"]*"', f' src="{escape(media["url"])}"', tag)

        return re.sub(r"<(?:img|video)\b[^>]*>", fix, html)

    def articles(
        self, page: int = 1, category: str | None = None, tag: str | None = None, size: int = PAGE_SIZE
    ) -> dict:
        where = []
        if category:
            found = self.db.scalar(select(Category.id).where(Category.slug == category))
            where.append(
                Article.published["category"].astext == str(found) if not self.draft else Article.category_id == found
            )
        if tag:
            found = self.db.scalar(select(Tag.id).where(Tag.slug == tag))
            where.append(
                Article.published["tags"].contains([str(found)])
                if not self.draft
                else Article.tags.any(Tag.id == found)
            )
        total = self.db.scalar(select(func.count()).select_from(Article).where(self._live(Article), *where))
        rows = self.rows(
            "articles",
            *where,
            order=(Article.published_at.desc().nulls_last(), Article.created_at.desc()),
            limit=size,
            offset=(page - 1) * size,
        )
        used = select(Article.published["category"].astext).where(self._live(Article))
        categories = self.db.scalars(
            select(Category)
            .order_by(Category.name)
            .where(or_(self.draft, func.cast(Category.id, Article.title.type).in_(used)))
        )
        return {
            "items": [self._article(a, full=False) for a in rows],
            "page": page,
            "pages": max(1, -(-total // size)),
            "total": total,
            "categories": [{"name": c.name, "slug": c.slug} for c in categories],
        }

    def article_by_slug(self, slug: str) -> dict:
        column = Article.slug if self.draft else Article.live_slug
        rows = self.rows("articles", column == slug)
        if not rows:
            raise not_found("This article")
        return self._article(rows[0], full=True)

    # ---------- Pages ----------
    def page(self, slug: str) -> dict:
        spec = PAGES.get(slug)
        page = (
            self.db.scalar(select(Page).where(Page.slug == slug).options(selectinload(Page.sections))) if spec else None
        )
        if not page:
            raise not_found("This page")
        rows = {s.key: s for s in page.sections}
        order, sections = [], {}
        for section in sorted(rows.values(), key=lambda s: s.position if self.draft else s.published_position):
            definition = next((d for d in spec.sections if d.key == section.key), None)
            data = section.draft if self.draft else section.published
            visible = section.is_visible if self.draft else section.published_visible
            if not definition or data is None or not visible:
                continue
            sections[section.key] = self.expand(definition.fields, data)
            if section.key != "seo":
                order.append(section.key)
        out = {"slug": slug, "path": page.path, "order": order, "sections": sections}
        getattr(self, f"_page_{slug}", lambda _: None)(out)
        return out

    def _page_home(self, out: dict) -> None:
        sections = out["sections"]
        if strip := sections.get("client-logos"):
            wanted = [uuid.UUID(row["client"]) for row in strip["logos"] if row["enabled"]]
            found = (
                {str(c.id): self._client(c) for c in self.rows("clients", Client.id.in_(wanted), Client.is_approved)}
                if wanted
                else {}
            )
            strip["logos"] = [found[str(i)] for i in wanted if str(i) in found and found[str(i)]["logo"]]
        if "featured-works" in sections:
            cards = [self.project_card(p) for p in self.rows("projects")]
            sections["featured-works"]["projects"] = [c for c in cards if c["is_featured"]][:5]
        if "services" in sections:
            sections["services"]["items"] = [
                {"name": s["name"], "description": s["description"], "image": s["home_image"]} for s in self.services()
            ]
        if "infrastructure" in sections:
            row = self.page("infrastructure")["sections"].get("capabilities")
            sections["infrastructure"]["capabilities"] = row["items"] if row else []

    def _page_about(self, out: dict) -> None:
        if highlights := out["sections"].get("highlights"):
            project = highlights.pop("project")
            rows = self.rows("projects", Project.id == uuid.UUID(project)) if project else []
            highlights["project"] = self.project_card(rows[0]) if rows else None
            quotes = self.testimonials()
            highlights["testimonial"] = quotes[0] if quotes else None
        home = self.page("home")["sections"]
        out["sections"]["partner"] = home.get("partner")

    def _page_clients(self, out: dict) -> None:
        out["clients"] = self.clients()

    def _page_services(self, out: dict) -> None:
        out["services"] = self.services()

    # ---------- Site ----------
    def settings(self) -> dict:
        stored = {s.key: s.value for s in self.db.scalars(select(SiteSetting))}
        return {key: self.expand(spec.fields, stored.get(key, {})) for key, spec in SETTINGS.items()}

    def site(self) -> dict:
        settings = self.settings()
        legal = settings.pop("legal")
        menus = {
            m.key: [{"label": i.label, "url": i.url} for i in m.items if i.is_visible]
            for m in self.db.scalars(select(NavigationMenu))
        }
        policies = [
            {"label": label, "url": url}
            for key, label, url in (
                ("privacy", "Privacy policy", "/privacy"),
                ("terms", "Terms and conditions", "/terms"),
            )
            if legal[key]
        ]
        return {**settings, "navigation": menus, "policies": policies}

    def policy(self, key: str) -> dict:
        text = self.settings()["legal"].get(key)
        if not text:
            raise not_found("This page")
        return {"title": {"privacy": "Privacy policy", "terms": "Terms and conditions"}[key], "body": text}


# ---------- Search engines ----------
def find_redirect(db: Session, path: str) -> Redirect | None:
    return db.scalar(select(Redirect).where(Redirect.from_path == path))


def page_meta(db: Session, path: str) -> dict:
    """Title, description and status for one address, for the website server (server/server.mjs)."""
    path = "/" + path.strip("/")
    if redirect := find_redirect(db, path):
        return {"status": 301 if redirect.is_permanent else 302, "redirect": redirect.to_path}
    content = Content(db)
    settings = content.settings()
    seo, general = settings["seo"], settings["general"]
    base = seo["canonical_url"].rstrip("/")
    meta = {
        "status": 200,
        "title": seo["title"],
        "description": seo["description"],
        "image": seo["og_image"],
        "type": "website",
        "noindex": not seo["allow_indexing"],
        "canonical": base + ("" if path == "/" else path),
        "site_name": general["site_name"],
        "jsonld": [],
    }
    suffix = f" | {general['site_name']}"

    def missing() -> dict:
        return {**meta, "status": 404, "title": "Page not found" + suffix, "noindex": True, "canonical": None}

    parts = path.strip("/").split("/")
    page = next((p for p in PAGES.values() if p.path == path), None)
    try:
        if page:
            own = content.page(page.slug)["sections"].get("seo") or {}
            meta["title"] = own.get("title") or meta["title"]
            meta["description"] = own.get("description") or meta["description"]
            meta["image"] = own.get("og_image") or meta["image"]
            meta["noindex"] = meta["noindex"] or bool(own.get("noindex"))
            if path == "/":
                meta["jsonld"].append(_organisation(settings, base))
        elif parts[0] == "articles" and len(parts) == 2:
            a = content.article_by_slug(parts[1])
            meta |= {
                "title": a["seo"]["title"] or a["title"] + suffix,
                "description": a["seo"]["description"] or a["excerpt"] or meta["description"],
                "image": a["seo"]["og_image"] or a["cover"],
                "type": "article",
            }
            meta["jsonld"].append(
                {
                    "@context": "https://schema.org",
                    "@type": "Article",
                    "headline": a["title"],
                    "description": meta["description"],
                    "image": [a["cover"]["url"]] if a["cover"] else [],
                    "datePublished": a["published_at"].isoformat(),
                    "dateModified": max(a["updated_at"], a["published_at"]).isoformat(),
                    "mainEntityOfPage": meta["canonical"],
                    "author": {
                        "@type": "Person" if a["author"] else "Organization",
                        "name": (a["author"] or {"name": general["site_name"]})["name"],
                    },
                    "publisher": {"@type": "Organization", "name": general["site_name"]},
                }
            )
        elif parts[0] == "works" and len(parts) == 2:
            p = content.project_by_slug(parts[1])
            meta |= {
                "title": p["title"].replace("\n", " ") + suffix,
                "description": p["summary"][:180],
                "image": p["hero"],
            }
        elif path in ("/privacy", "/terms"):
            meta["title"] = content.policy(parts[0])["title"] + suffix
        elif path == "/contact/guided":
            meta |= {"title": "Contact" + suffix, "canonical": base + "/contact"}
        else:
            return missing()
    except Exception as error:  # an unpublished item is simply not there
        if getattr(error, "status", None) == 404:
            return missing()
        raise
    return meta


def _organisation(settings: dict, base: str) -> dict:
    general = settings["general"]
    data = {
        "@context": "https://schema.org",
        "@type": "Organization",
        "name": general["site_name"],
        "url": base,
        "email": general["email"],
        "telephone": general["phone"],
        "address": [
            {"@type": "PostalAddress", "streetAddress": a["lines"].replace("\n", " "), "addressCountry": "IN"}
            for a in general["addresses"]
        ],
    }
    if links := [link["url"] for link in settings["social"]["links"]]:
        data["sameAs"] = links
    return data


def sitemap(db: Session) -> str:
    content = Content(db)
    seo = content.settings()["seo"]
    base = seo["canonical_url"].rstrip("/")
    urls: list[tuple[str, datetime | None]] = []
    articles = content.rows("articles", order=(Article.published_at.desc(),))
    for page in db.scalars(select(Page).options(selectinload(Page.sections))):
        own = next((s.published for s in page.sections if s.key == "seo"), None) or {}
        if own.get("noindex") or (page.slug == "articles" and not articles):
            continue
        urls.append((page.path, max((s.published_at for s in page.sections if s.published_at), default=None)))
    urls += [(f"/works/{p.live_slug}", p.published_at) for p in content.rows("projects")]
    urls += [(f"/articles/{a.live_slug}", a.published_at) for a in articles]
    body = "".join(
        f"<url><loc>{escape(base + ('/' if path == '/' else path))}</loc>"
        + (f"<lastmod>{at.date().isoformat()}</lastmod>" if at else "")
        + "</url>"
        for path, at in urls
    )
    return f'<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">{body}</urlset>'


def robots(db: Session) -> str:
    seo = Content(db).settings()["seo"]
    if not seo["allow_indexing"]:
        return "User-agent: *\nDisallow: /\n"
    return f"User-agent: *\nAllow: /\n\nSitemap: {seo['canonical_url'].rstrip('/')}/sitemap.xml\n"
