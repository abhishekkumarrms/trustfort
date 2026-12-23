from fastapi import APIRouter, Depends
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from ...content.resources import RESOURCES
from ...core.db import get_db
from ...models import Article, AuditLog, Client, FormSubmission, MediaAsset, PageSection, Project, User
from ...services.publishing import section_changed
from ..deps import current_user

router = APIRouter(tags=["dashboard"])


@router.get("/dashboard")
def dashboard(user: User = Depends(current_user), db: Session = Depends(get_db)):
    """Only figures the user may see elsewhere."""

    def count(model, *where) -> int:
        return db.scalar(select(func.count()).select_from(model).where(*where))

    items = [r for r in RESOURCES.values() if r.publishable and user.can(f"{r.area}.edit")]
    out: dict = {"figures": {}, "activity": [], "enquiries": [], "storage": None}
    figures = out["figures"]
    if items:
        figures["published"] = sum(count(r.model, r.model.status == "published") for r in items)
        figures["drafts"] = sum(count(r.model, r.model.status.in_(("draft", "scheduled"))) for r in items)
    if user.can("pages.edit"):
        figures["sections_changed"] = sum(section_changed(s) for s in db.scalars(select(PageSection)))
    if user.can("catalog.edit"):
        figures["projects"] = count(Project, Project.status != "archived")
        figures["client_logos"] = count(Client, Client.status == "published")
    if user.can("articles.edit"):
        figures["articles"] = count(Article, Article.status != "archived")
    elif user.can("articles.write"):
        figures["own_articles"] = count(Article, Article.status != "archived", Article.created_by_id == user.id)
    if user.can("enquiries.manage"):
        figures["new_enquiries"] = count(FormSubmission, FormSubmission.status == "new")
        rows = db.scalars(
            select(FormSubmission)
            .where(FormSubmission.status != "spam")
            .order_by(FormSubmission.created_at.desc())
            .limit(5)
        )
        out["enquiries"] = [
            {
                "id": str(s.id),
                "name": s.name or s.reference,
                "kind_label": s.form_snapshot.get("name") or s.kind,
                "status": s.status,
                "created_at": s.created_at,
            }
            for s in rows
        ]
    if user.can("media.manage"):
        sizes = {
            k: (n, int(size))
            for k, n, size in db.execute(
                select(MediaAsset.kind, func.count(), func.sum(MediaAsset.size)).group_by(MediaAsset.kind)
            )
        }
        web: dict[str, int] = {}
        for kind, variants in db.execute(select(MediaAsset.kind, MediaAsset.variants)):
            web[kind] = web.get(kind, 0) + sum(v["size"] for v in variants)
        out["storage"] = {
            k: {"files": sizes.get(k, (0, 0))[0], "bytes": sizes.get(k, (0, 0))[1] + web.get(k, 0)}
            for k in ("image", "video", "document")
        }
    if user.can("logs.view"):
        rows = db.scalars(select(AuditLog).order_by(AuditLog.created_at.desc()).limit(8))
        out["activity"] = [
            {"id": str(r.id), "user": r.user_name, "summary": r.summary, "created_at": r.created_at} for r in rows
        ]
    return out
