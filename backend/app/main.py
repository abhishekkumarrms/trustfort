import mimetypes
import re
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.responses import JSONResponse
from fastapi.staticfiles import StaticFiles
from sqlalchemy import text
from starlette.middleware.cors import CORSMiddleware
from starlette.types import ASGIApp, Message, Receive, Scope, Send

from .api import admin, public
from .core import errors
from .core.config import get_settings
from .core.db import SessionLocal
from .services.storage import CACHE_FOREVER, get_storage

API = "/api/v1"
# not every server image knows these, and browsers refuse files served without the right type
for mime, ext in (("image/webp", ".webp"), ("image/avif", ".avif"), ("video/webm", ".webm"), ("image/svg+xml", ".svg")):
    mimetypes.add_type(mime, ext)
MB = 1024 * 1024


class SplitCors:
    """The website may be read from anywhere, without cookies. The admin API answers the admin panel only."""

    def __init__(self, app: ASGIApp):
        public_headers = ["X-Preview-Token", "Content-Type", "If-None-Match"]
        self.public = CORSMiddleware(
            app, allow_origins=["*"], allow_methods=["GET", "POST"], allow_headers=public_headers, max_age=86400
        )
        self.admin = CORSMiddleware(
            app,
            allow_origins=get_settings().admin_origins,
            allow_credentials=True,
            allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE"],
            allow_headers=["Content-Type", "X-CSRF-Token"],
            expose_headers=["Content-Disposition"],
            max_age=600,
        )

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        is_admin = scope["type"] == "http" and scope["path"].startswith(f"{API}/admin")
        await (self.admin if is_admin else self.public)(scope, receive, send)


class BodyLimit:
    """Refuses oversized requests before they are read to disk."""

    def __init__(self, app: ASGIApp):
        self.app = app

    def limit(self, path: str) -> int:
        s = get_settings()
        if re.search(r"/admin/media/(upload|[0-9a-f-]+/replace)$", path):
            return (max(s.max_video_mb, s.max_image_mb, s.max_document_mb) + 2) * MB
        if "/public/enquiries/" in path or re.search(r"/public/forms/[^/]+/submit$", path):
            return (s.enquiry_file_mb * s.enquiry_max_files + 1) * MB
        return 4 * MB

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] != "http":
            return await self.app(scope, receive, send)
        limit, seen = self.limit(scope["path"]), 0
        too_large = JSONResponse(
            {"error": {"code": "too_large", "message": "This file is too large.", "fields": {}}}, 413
        )
        length = dict(scope["headers"]).get(b"content-length", b"0")
        if length.isdigit() and int(length) > limit:
            return await too_large(scope, receive, send)

        async def counted() -> Message:
            nonlocal seen
            message = await receive()
            seen += len(message.get("body", b""))
            if seen > limit:
                raise errors.ApiError(413, "too_large", "This file is too large.")
            return message

        await self.app(scope, counted, send)


class SecurityHeaders:
    def __init__(self, app: ASGIApp):
        self.app = app

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] != "http":
            return await self.app(scope, receive, send)
        media = scope["path"].startswith("/media/")
        docs = scope["path"].startswith(("/docs", "/openapi"))

        async def with_headers(message: Message) -> None:
            if message["type"] == "http.response.start":
                names = {k.lower() for k, _ in message["headers"]}
                extra = {"X-Content-Type-Options": "nosniff", "Referrer-Policy": "strict-origin-when-cross-origin"}
                if media:
                    extra |= {"Cache-Control": CACHE_FOREVER, "Cross-Origin-Resource-Policy": "cross-origin"}
                if not docs:
                    extra["Content-Security-Policy"] = (
                        "default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'; sandbox"
                    )
                if "/admin/" in scope["path"]:
                    extra["Cache-Control"] = "private, no-store"
                if get_settings().secure_cookies:
                    extra["Strict-Transport-Security"] = "max-age=31536000"
                for key, value in extra.items():
                    if key.lower().encode() not in names:
                        message["headers"].append((key.encode(), value.encode()))
            await send(message)

        await self.app(scope, receive, with_headers)


@asynccontextmanager
async def lifespan(_: FastAPI):
    get_storage()  # fail at startup, not on the first upload
    yield


def create_app() -> FastAPI:
    s = get_settings()
    show_docs = s.environment != "production"
    app = FastAPI(
        title="TrustFort API",
        version="1.0.0",
        description="Public endpoints serve published content. Admin endpoints need a session cookie and, for changes, the X-CSRF-Token header.",
        lifespan=lifespan,
        docs_url="/docs" if show_docs else None,
        redoc_url=None,
        openapi_url="/openapi.json" if show_docs else None,
    )
    errors.install(app)
    app.include_router(public.router, prefix=API)
    app.include_router(admin.router, prefix=API)

    @app.get("/health", tags=["status"])
    def health():
        with SessionLocal() as db:
            db.execute(text("SELECT 1"))
        return {"status": "ok"}

    if s.storage == "local":
        directory = s.local_storage_dir / "public"
        directory.mkdir(parents=True, exist_ok=True)
        app.mount("/media", StaticFiles(directory=directory), name="media")
    app.add_middleware(BodyLimit)
    app.add_middleware(SplitCors)
    app.add_middleware(SecurityHeaders)
    return app


app = create_app()
