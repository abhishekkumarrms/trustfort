from datetime import UTC, datetime, timedelta

import pytest
from conftest import PASSWORD, Admin

from app.core.config import Settings
from app.main import app
from app.models import AuditLog, User, UserSession


def login(client, email="super-admin@trustfort.in", password=PASSWORD):
    return client.post("/api/v1/admin/auth/login", json={"email": email, "password": password})


def test_login_sets_an_http_only_cookie(admin):
    response = login(Admin(app))
    cookie = response.headers["set-cookie"].lower()
    assert "httponly" in cookie and "samesite=lax" in cookie
    assert "password" not in response.text.replace("must_change_password", "")


def test_wrong_password_and_unknown_email_look_the_same(admin):
    wrong, unknown = login(Admin(app), password="no"), login(Admin(app), email="nobody@trustfort.in")
    assert wrong.status_code == unknown.status_code == 401
    assert wrong.json() == unknown.json()


def test_login_is_rate_limited(admin):
    client = Admin(app)
    codes = [login(client, password="no").status_code for _ in range(9)]
    assert codes == [401] * 8 + [429]
    assert login(client).status_code == 429, "the right password must not bypass the limit"


def test_changes_need_the_csrf_token(admin):
    del admin.headers["X-CSRF-Token"]
    assert admin.post("/api/v1/admin/media/folders", json={"name": "Events"}).json()["error"]["code"] == "csrf"
    assert admin.get("/api/v1/admin/dashboard").status_code == 200


def test_signed_out_requests_are_refused(public):
    for path in ("dashboard", "pages", "articles", "media", "enquiries", "settings/general", "users", "logs"):
        assert public.get(f"/api/v1/admin/{path}").status_code == 401, path


def test_logout_ends_the_session(admin):
    cookies = dict(admin.cookies)
    admin.ok("POST", "/auth/logout", 204)
    again = Admin(app, cookies=cookies)
    assert again.get("/api/v1/admin/auth/me").status_code == 401


@pytest.mark.parametrize("field", ["last_seen_at", "expires_at"])
def test_sessions_expire(admin, db, field):
    session = db.query(UserSession).one()
    setattr(session, field, datetime.now(UTC) - timedelta(days=1))
    db.commit()
    assert admin.get("/api/v1/admin/auth/me").status_code == 401


def test_new_users_must_choose_a_password(admin, sign_in):
    admin.ok(
        "POST",
        "/users",
        201,
        json={"name": "Asha", "email": "asha@trustfort.in", "role": "editor", "password": PASSWORD},
    )
    asha = sign_in("editor", "asha@trustfort.in")
    assert asha.get("/api/v1/admin/dashboard").json()["error"]["code"] == "password_change"
    body = {"current_password": PASSWORD, "new_password": "another long password"}
    asha.headers["X-CSRF-Token"] = asha.ok("POST", "/auth/password", json=body)["csrf_token"]
    asha.ok("GET", "/dashboard")


def test_turning_off_access_signs_the_user_out(admin, sign_in, db):
    editor = sign_in("editor")
    user = db.query(User).filter_by(email="editor@trustfort.in").one()
    admin.ok("PATCH", f"/users/{user.id}", json={"is_active": False})
    assert editor.get("/api/v1/admin/dashboard").status_code == 401
    assert login(Admin(app), email=user.email).status_code == 401


# ---------- Permissions ----------
def test_author_cannot_change_settings(sign_in):
    author = sign_in("author")
    author.ok("GET", "/settings/general", 403)
    author.ok("PUT", "/settings/general", 403, json={"data": {}})
    author.ok("PUT", "/navigation/main", 403, json={"items": []})


def test_enquiry_manager_cannot_touch_articles(sign_in):
    manager = sign_in("enquiry_manager")
    manager.ok("GET", "/articles", 403)
    manager.ok("POST", "/articles", 403, json={"data": {"title": "No"}})
    manager.ok("GET", "/media", 403)
    manager.ok("GET", "/enquiries")


def test_author_works_on_own_articles_only(sign_in):
    author, editor = sign_in("author"), sign_in("editor")
    own = author.ok("POST", "/articles", 201, json={"data": {"title": "Mine"}})
    other = editor.ok("POST", "/articles", 201, json={"data": {"title": "Not mine"}})
    assert [a["title"] for a in author.ok("GET", "/articles")["items"]] == ["Mine"]
    author.ok("PUT", f"/articles/{own['id']}", json={"data": {"title": "Still mine"}})
    for method, suffix in (("GET", ""), ("PUT", ""), ("DELETE", ""), ("GET", "/revisions")):
        author.ok(
            method,
            f"/articles/{other['id']}{suffix}",
            403,
            **({"json": {"data": {"title": "x"}}} if method == "PUT" else {}),
        )
    author.ok("POST", f"/articles/{own['id']}/publish", 403)


def test_super_admin_reaches_every_module(admin):
    for path in ("dashboard", "pages", "articles", "projects", "services", "clients", "testimonials", "categories", "tags",
                 "authors", "media", "enquiries", "settings/general", "navigation", "redirects", "users", "roles", "logs"):  # fmt: skip
        admin.ok("GET", f"/{path}")


def test_administrator_cannot_become_super_admin(sign_in, admin, db):
    administrator = sign_in("administrator")
    body = {"name": "X", "email": "x@trustfort.in", "role": "super_admin", "password": PASSWORD}
    administrator.ok("POST", "/users", 403, json=body)
    root = db.query(User).filter_by(email="super-admin@trustfort.in").one()
    administrator.ok("PATCH", f"/users/{root.id}", 403, json={"password": PASSWORD})
    administrator.ok("PUT", "/roles/author", 403, json={"permissions": []})


def test_role_changes_apply_at_once_and_are_logged(admin, sign_in, db):
    author = sign_in("author")
    admin.ok("PUT", "/roles/author", json={"permissions": ["articles.write", "media.upload", "articles.publish"]})
    assert "articles.publish" in author.ok("GET", "/auth/me")["permissions"]
    assert db.query(AuditLog).filter_by(action="permissions").count() == 1
    admin.ok("PUT", "/roles/super_admin", 409, json={"permissions": []})


def test_last_super_admin_is_protected(admin, db):
    me = db.query(User).one()
    admin.ok("PATCH", f"/users/{me.id}", 409, json={"role": "author"})


def test_admin_cors_is_limited_to_the_admin_panel(public):
    ask = {"Access-Control-Request-Method": "GET"}
    allowed = public.options("/api/v1/admin/dashboard", headers={"Origin": "http://admin.test", **ask})
    refused = public.options("/api/v1/admin/dashboard", headers={"Origin": "https://evil.test", **ask})
    assert allowed.headers["access-control-allow-origin"] == "http://admin.test"
    assert "access-control-allow-origin" not in refused.headers
    anyone = public.get("/api/v1/public/site", headers={"Origin": "https://trustfort.in"})
    assert anyone.headers["access-control-allow-origin"] == "*"
    assert "access-control-allow-credentials" not in anyone.headers


def test_production_refuses_unsafe_configuration():
    with pytest.raises(ValueError, match="TF_SECRET_KEY"):
        Settings(environment="production", _env_file=None)


def test_nobody_can_take_over_an_account_with_more_access(admin, sign_in, db):
    """A role may be given "users.manage" without everything an Administrator can do."""
    editor = sign_in("editor")
    sign_in("administrator"), sign_in("author")
    held = editor.ok("GET", "/auth/me")["permissions"]
    admin.ok("PUT", "/roles/editor", json={"permissions": [*held, "users.manage"]})
    above = db.query(User).filter_by(email="administrator@trustfort.in").one()
    below = db.query(User).filter_by(email="author@trustfort.in").one()
    for change in ({"password": "a different password"}, {"email": "mine@trustfort.in"}, {"is_active": False}):
        editor.ok("PATCH", f"/users/{above.id}", 403, json=change)
    editor.ok("PATCH", f"/users/{below.id}", json={"name": "Renamed"})


def test_storage_works_with_an_iam_role(monkeypatch):
    """On AWS no address and no keys are set: boto3 uses the role of the task."""
    from app.services import storage

    safe = {
        "secret_key": "k" * 40,
        "site_url": "https://a.test",
        "admin_url": "https://b.test",
        "api_url": "https://c.test",
        "storage": "s3",
        "s3_private_bucket": "one",
        "s3_public_bucket": "two",
        "public_media_url": "https://media.test",
    }
    settings = Settings(environment="production", s3_region="ap-south-1", _env_file=None, **safe)
    monkeypatch.setattr(storage, "get_settings", lambda: settings)
    monkeypatch.setenv("AWS_ACCESS_KEY_ID", "from-the-environment")
    monkeypatch.setenv("AWS_SECRET_ACCESS_KEY", "from-the-environment")
    client = storage.S3Storage().client
    assert client.meta.endpoint_url == "https://s3.ap-south-1.amazonaws.com"
    assert client._request_signer._credentials.access_key == "from-the-environment"
    with pytest.raises(ValueError, match="or neither"):
        Settings(environment="production", s3_access_key_id="only-one", _env_file=None, **safe)
