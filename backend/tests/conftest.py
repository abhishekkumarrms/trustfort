import io
import os
import subprocess
import tempfile
from pathlib import Path

import pytest

WORKER = os.environ.get("PYTEST_XDIST_WORKER", "main")
SERVER = os.environ.get("TF_TEST_SERVER", "postgresql+psycopg://trustfort:trustfort@127.0.0.1:5434")
DB_NAME = f"trustfort_test_{WORKER}"
STORAGE = tempfile.mkdtemp(prefix="tf-test-storage-")
os.environ.update(
    TF_ENVIRONMENT="test",
    TF_DATABASE_URL=f"{SERVER}/{DB_NAME}",
    TF_STORAGE="local",
    TF_LOCAL_STORAGE_DIR=STORAGE,
    TF_SMTP_HOST="",
    TF_TURNSTILE_SECRET="",
    TF_ADMIN_URL="http://admin.test",
)

from alembic import command  # noqa: E402
from alembic.config import Config  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402
from PIL import Image  # noqa: E402
from sqlalchemy import create_engine, text  # noqa: E402

from app import cli  # noqa: E402
from app.core.db import SessionLocal, engine  # noqa: E402
from app.core.security import hash_password  # noqa: E402
from app.main import app  # noqa: E402
from app.models import Base, Role, User  # noqa: E402

PASSWORD = "correct horse battery"
PASSWORD_HASH = hash_password(PASSWORD)


@pytest.fixture(scope="session", autouse=True)
def database():
    server = create_engine(f"{SERVER}/postgres", isolation_level="AUTOCOMMIT")
    with server.connect() as c:
        c.execute(text(f"DROP DATABASE IF EXISTS {DB_NAME} WITH (FORCE)"))
        c.execute(text(f"CREATE DATABASE {DB_NAME}"))
    config = Config(str(Path(__file__).parents[1] / "alembic.ini"))
    config.set_main_option("script_location", str(Path(__file__).parents[1] / "migrations"))
    command.upgrade(config, "head")
    yield
    engine.dispose()
    with server.connect() as c:
        c.execute(text(f"DROP DATABASE IF EXISTS {DB_NAME} WITH (FORCE)"))


@pytest.fixture(autouse=True)
def clean(database):
    tables = ", ".join(t.name for t in Base.metadata.sorted_tables)
    with engine.begin() as c:
        c.execute(text(f"TRUNCATE {tables} RESTART IDENTITY CASCADE"))
    with SessionLocal() as db:
        cli.sync_roles(db)
        db.commit()
        cli.sync_sections(db)
        cli.sync_forms(db)


@pytest.fixture
def db():
    with SessionLocal() as session:
        yield session


class Admin(TestClient):
    """A signed-in browser: keeps the cookie and sends the CSRF token."""

    def ok(self, method: str, path: str, status: int = 200, **kw):
        response = self.request(method, f"/api/v1/admin{path}", **kw)
        assert response.status_code == status, (path, response.status_code, response.text)
        return response.json() if response.content else None


@pytest.fixture
def sign_in(db):
    def make(role: str = "super_admin", email: str | None = None) -> Admin:
        email = email or f"{role.replace('_', '-')}@trustfort.in"
        if not db.query(User).filter_by(email=email).first():
            found = db.query(Role).filter_by(key=role).one()
            db.add(
                User(name=role.replace("_", " ").title(), email=email, password_hash=PASSWORD_HASH, role_id=found.id)
            )
            db.commit()
        client = Admin(app)
        body = client.ok("POST", "/auth/login", json={"email": email, "password": PASSWORD})
        client.headers["X-CSRF-Token"] = body["csrf_token"]
        return client

    return make


@pytest.fixture
def admin(sign_in):
    return sign_in()


@pytest.fixture
def public():
    return TestClient(app, base_url="http://api.test")


def png(width=64, height=48, colour=(224, 30, 55), mode="RGB") -> bytes:
    out = io.BytesIO()
    Image.new(mode, (width, height), colour).save(out, "PNG")
    return out.getvalue()


def upload(client, data: bytes, name: str, status: int = 201, **form):
    return client.ok("POST", "/media/upload", status, files={"file": (name, data)}, data=form)


@pytest.fixture
def image(admin):
    return upload(admin, png(), "photo.png", alt="A stage")


@pytest.fixture(scope="session")
def clip(tmp_path_factory) -> bytes:
    path = tmp_path_factory.mktemp("clip") / "clip.mp4"
    source = ["-f", "lavfi", "-i", "testsrc2=size=1280x720:rate=24:duration=1", "-f", "lavfi", "-i", "sine=duration=1"]
    subprocess.run(
        [
            "ffmpeg",
            "-y",
            "-v",
            "error",
            *source,
            "-c:v",
            "libx264",
            "-preset",
            "ultrafast",
            "-c:a",
            "aac",
            "-shortest",
            str(path),
        ],
        check=True,
    )
    return path.read_bytes()


@pytest.fixture
def home():
    return lambda client: client.get("/api/v1/public/homepage").json()["sections"]
