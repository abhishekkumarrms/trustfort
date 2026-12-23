"""Read-only content for the website, plus the contact forms. Nothing here needs a session."""

import hashlib
from typing import Literal

from fastapi import APIRouter, Depends, Header, Query, Request, Response
from fastapi.encoders import jsonable_encoder
from fastapi.responses import JSONResponse, PlainTextResponse
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..core.config import get_settings
from ..core.db import get_db
from ..core.errors import ApiError, not_found
from ..core.security import valid_preview_token
from ..models import Redirect
from ..services import enquiries, forms, payloads
from ..services.payloads import Content
from ..services.ratelimit import hit
from .deps import client_ip

router = APIRouter(prefix="/public")


def content(db: Session = Depends(get_db), x_preview_token: str | None = Header(None)) -> Content:
    if x_preview_token is None:
        return Content(db)
    if not valid_preview_token(x_preview_token):
        raise ApiError(401, "preview_expired", "This preview has expired. Open it again from the admin panel.")
    return Content(db, draft=True)


def reply(request: Request, source: Content, data: object) -> Response:
    """Browsers check for changes on every visit, so a publish shows at once; an ETag keeps that cheap."""
    response = JSONResponse(jsonable_encoder(data))
    if source.draft:
        response.headers["Cache-Control"] = "private, no-store"
        return response
    etag = f'W/"{hashlib.sha256(response.body).hexdigest()[:32]}"'
    headers = {"ETag": etag, "Cache-Control": "public, no-cache", "Vary": "X-Preview-Token"}
    if request.headers.get("if-none-match") == etag:
        return Response(status_code=304, headers=headers)
    response.headers.update(headers)
    return response


@router.get("/site", tags=["public"], summary="Settings, menus and footer")
def get_site(request: Request, c: Content = Depends(content)):
    return reply(request, c, c.site())


@router.get("/homepage", tags=["public"])
def get_homepage(request: Request, c: Content = Depends(content)):
    return reply(request, c, c.page("home"))


@router.get("/pages/{slug}", tags=["public"])
def get_page(slug: str, request: Request, c: Content = Depends(content)):
    return reply(request, c, c.page(slug))


@router.get("/articles", tags=["public"])
def list_articles(
    request: Request,
    page: int = Query(1, ge=1, le=1000),
    category: str | None = None,
    tag: str | None = None,
    c: Content = Depends(content),
):
    return reply(request, c, c.articles(page, category, tag))


@router.get("/articles/{slug}", tags=["public"])
def get_article(slug: str, request: Request, c: Content = Depends(content)):
    return reply(request, c, c.article_by_slug(slug))


@router.get("/projects", tags=["public"])
def list_projects(request: Request, c: Content = Depends(content)):
    return reply(request, c, {"items": c.projects()})


@router.get("/projects/{slug}", tags=["public"])
def get_project(slug: str, request: Request, c: Content = Depends(content)):
    return reply(request, c, c.project_by_slug(slug))


@router.get("/services", tags=["public"])
def list_services(request: Request, c: Content = Depends(content)):
    return reply(request, c, {"items": c.services()})


@router.get("/services/{slug}", tags=["public"], summary="One service with its related work")
def get_service(slug: str, request: Request, c: Content = Depends(content)):
    return reply(request, c, c.service_by_slug(slug))


@router.get("/clients", tags=["public"])
def list_clients(request: Request, c: Content = Depends(content)):
    return reply(request, c, {"items": c.clients()})


@router.get("/testimonials", tags=["public"])
def list_testimonials(request: Request, c: Content = Depends(content)):
    return reply(request, c, {"items": c.testimonials()})


@router.get("/policies/{key}", tags=["public"])
def get_policy(key: Literal["privacy", "terms"], request: Request, c: Content = Depends(content)):
    return reply(request, c, c.policy(key))


@router.get("/meta", tags=["public"], summary="Title, description and status for a website path")
def get_meta(path: str = Query(max_length=300), db: Session = Depends(get_db)):
    return JSONResponse(jsonable_encoder(payloads.page_meta(db, path)), headers={"Cache-Control": "public, max-age=30"})


@router.get("/redirects", tags=["public"])
def list_redirects(request: Request, db: Session = Depends(get_db)):
    rows = db.scalars(select(Redirect).order_by(Redirect.from_path))
    return reply(
        request,
        Content(db),
        {"items": [{"from": r.from_path, "to": r.to_path, "permanent": r.is_permanent} for r in rows]},
    )


@router.get("/sitemap.xml", tags=["public"])
def get_sitemap(db: Session = Depends(get_db)):
    return Response(
        payloads.sitemap(db), media_type="application/xml", headers={"Cache-Control": "public, max-age=300"}
    )


@router.get("/robots.txt", tags=["public"])
def get_robots(db: Session = Depends(get_db)):
    return PlainTextResponse(payloads.robots(db), headers={"Cache-Control": "public, max-age=300"})


@router.get("/forms", tags=["public"], summary="The published contact forms, in order")
def list_forms(request: Request, c: Content = Depends(content)):
    return reply(request, c, {"items": forms.public_list(c.db, c.draft)})


@router.get("/forms/{slug}", tags=["public"], summary="One published form")
def get_form(slug: str, request: Request, c: Content = Depends(content)):
    found = next((f for f in forms.public_list(c.db, c.draft) if f["slug"] == slug), None)
    if not found:
        raise not_found("This form")
    return reply(request, c, found)


@router.post("/forms/{slug}/submit", status_code=201, tags=["public"], summary="Send a contact form")
@router.post("/enquiries/{slug}", status_code=201, tags=["public"], deprecated=True)  # websites built before forms
async def send_form(slug: str, request: Request, db: Session = Depends(get_db)):
    from starlette.concurrency import run_in_threadpool

    s, ip = get_settings(), client_ip(request)
    await run_in_threadpool(hit, db, f"enquiry:{ip}", s.enquiry_limit_per_hour, 60)
    async with request.form(max_files=s.enquiry_max_files + 1, max_fields=300) as form:
        # a field people cannot see, and a form nobody could fill in that fast
        # (timed by the browser, so a wrong clock on either side does not matter)
        elapsed = str(form.get("elapsed_ms") or "")
        if form.get("fax_number") or not elapsed.isdigit() or int(elapsed) < 2000:
            raise ApiError(400, "not_verified", "The form could not be sent. Please wait a moment and try again.")
        submission = await run_in_threadpool(enquiries.submit, db, slug, form, ip)
    return {"reference": submission.reference}
