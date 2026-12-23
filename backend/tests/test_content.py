from datetime import UTC, datetime, timedelta

import pytest
from conftest import png, upload

from app.core.security import make_preview_token
from app.models import Article, AuditLog, FormSubmission, MediaAsset

SECTION = "/pages/home/sections/"


@pytest.fixture
def hero(image):
    return {
        "heading": "Make an impact.\nMake it count.", "cta_label": "Start", "cta_link": "/contact", "poster": image["id"],
        "playback_rate": 0.5, "preset": "cinematic", "brightness": 90, "overlay": 80,
    }  # fmt: skip


def make_client(admin, image, name, approved=True):
    data = {"name": name, "logo": image["id"], "is_approved": approved}
    return admin.ok("POST", "/clients", 201, json={"data": data})


def article(image, **extra):
    return {"title": "Planning a pavilion", "body": "<p>Start with the visitor.</p>", "cover": image["id"], **extra}


# ---------- Drafts and publishing ----------
def test_drafts_stay_private_until_published(admin, public, hero, home):
    admin.ok("PUT", "/homepage/hero", json={"data": hero})
    assert "hero" not in home(public)
    admin.ok("POST", "/homepage/hero/publish")
    assert home(public)["hero"]["playback_rate"] == 0.5
    admin.ok("PUT", "/homepage/hero", json={"data": hero | {"heading": "Not yet"}})
    assert home(public)["hero"]["heading"].startswith("Make an impact.")
    assert admin.ok("GET", "/homepage/hero")["has_changes"] is True


def test_publishing_needs_every_required_field(admin, public, hero, home):
    admin.ok("PUT", "/homepage/hero", json={"data": hero})
    admin.ok("POST", "/homepage/hero/publish")
    admin.ok("PUT", "/homepage/hero", json={"data": hero | {"poster": None, "cta_label": ""}})
    error = admin.ok("POST", "/homepage/hero/publish", 422)["error"]
    assert set(error["fields"]) == {"poster", "cta_label"}
    assert home(public)["hero"]["cta_label"] == "Start", "a failed publish must leave the live version alone"


@pytest.mark.parametrize(
    "change",
    [
        {"playback_rate": 9},
        {"preset": "neon"},
        {"cta_link": "javascript:alert(1)"},
        {"cta_link": "//evil.test"},
        {"overlay": "x"},
    ],
)
def test_bad_values_are_refused_on_save(admin, hero, change):
    error = admin.ok("PUT", "/homepage/hero", 422, json={"data": hero | change})["error"]
    assert list(error["fields"]) == list(change)


def test_two_editors_cannot_overwrite_each_other(admin, hero):
    version = admin.ok("GET", "/homepage/hero")["version"]
    admin.ok("PUT", "/homepage/hero", json={"data": hero, "version": version})
    admin.ok("PUT", "/homepage/hero", 409, json={"data": hero, "version": version})


def test_an_earlier_version_can_be_restored(admin, public, hero, home):
    for heading in ("First", "Second"):
        admin.ok("PUT", "/homepage/hero", json={"data": hero | {"heading": heading}})
        admin.ok("POST", "/homepage/hero/publish")
    first = admin.ok("GET", f"{SECTION}hero/revisions")["items"][-1]
    restored = admin.ok("POST", f"{SECTION}hero/revisions/{first['id']}/restore")
    assert restored["data"]["heading"] == "First"
    assert home(public)["hero"]["heading"] == "Second", "restoring only changes the working copy"


def test_hidden_sections_and_order(admin, public, image):
    text = {"heading": "About", "text": "Text"}
    admin.ok("PUT", "/homepage/about", json={"data": text})
    admin.ok("POST", "/homepage/about/publish")
    admin.ok("PUT", "/homepage/services", json={"data": {"heading": "What we do"}})
    admin.ok("POST", "/homepage/services/publish")
    assert public.get("/api/v1/public/homepage").json()["order"] == ["about", "services"]
    keys = [s["key"] for s in admin.ok("GET", "/pages/home")["sections"] if s["movable"]]
    admin.ok("PUT", "/pages/home/order", json={"keys": keys[::-1]})
    assert public.get("/api/v1/public/homepage").json()["order"] == ["about", "services"]
    admin.ok("POST", "/pages/home/order/publish")
    assert public.get("/api/v1/public/homepage").json()["order"] == ["services", "about"]
    admin.ok("PUT", "/homepage/about", json={"data": text, "is_visible": False})
    admin.ok("POST", "/homepage/about/publish")
    assert public.get("/api/v1/public/homepage").json()["order"] == ["services"]


def test_preview_shows_drafts_only_with_a_valid_token(admin, public, hero):
    admin.ok("PUT", "/homepage/hero", json={"data": hero})
    token = admin.ok("POST", "/auth/preview-token")["token"]
    preview = public.get("/api/v1/public/homepage", headers={"X-Preview-Token": token})
    assert preview.json()["sections"]["hero"]["preset"] == "cinematic"
    assert "no-store" in preview.headers["cache-control"]
    for bad in (
        token[:-1] + ("0" if token[-1] != "0" else "1"),
        make_preview_token("x", seconds=-1),
        "junk",
        "é.é".encode().decode("latin-1"),
    ):
        assert (
            public.get("/api/v1/public/homepage", headers={"X-Preview-Token": bad.encode("latin-1")}).status_code == 401
        )


def test_published_content_revalidates(admin, public, hero):
    first = public.get("/api/v1/public/homepage")
    etag = {"If-None-Match": first.headers["etag"]}
    assert public.get("/api/v1/public/homepage", headers=etag).status_code == 304
    admin.ok("PUT", "/homepage/hero", json={"data": hero})
    assert public.get("/api/v1/public/homepage", headers=etag).status_code == 304
    admin.ok("POST", "/homepage/hero/publish")
    assert public.get("/api/v1/public/homepage", headers=etag).status_code == 200


# ---------- Photo carousel ----------
def carousel(images, **extra):
    return {
        "heading": "From the first brief\nto the final handover.",
        "images": [{"image": i["id"], "alt": f"Photo {n}"} for n, i in enumerate(images)],
        **extra,
    }


def test_carousel_keeps_order_and_timing(admin, public, home):
    photos = [upload(admin, png(60 + n, 40), f"{n}.png") for n in range(5)]
    data = carousel(photos[::-1], duration_ms=3500, transition="fade", transition_ms=700, start_index=1)
    admin.ok("PUT", "/homepage/photo-carousel", json={"data": data})
    admin.ok("POST", "/homepage/photo-carousel/publish")
    live = home(public)["photo-carousel"]
    assert [i["image"]["id"] for i in live["images"]] == [p["id"] for p in photos[::-1]]
    assert (live["duration_ms"], live["transition"], live["transition_ms"], live["start_index"]) == (
        3500,
        "fade",
        700,
        1,
    )


def test_carousel_limits(admin, image):
    admin.ok("PUT", "/homepage/photo-carousel", 422, json={"data": carousel([image] * 6)})
    admin.ok("PUT", "/homepage/photo-carousel", 422, json={"data": carousel([image], duration_ms=10)})
    admin.ok("PUT", "/homepage/photo-carousel", json={"data": carousel([image], start_index=3)})
    admin.ok("POST", "/homepage/photo-carousel/publish", 422)


# ---------- Client logos ----------
def test_logo_strip_publishes_clients_in_order(admin, public, image, home):
    clients = [make_client(admin, image, n) for n in ("Alpha", "Beta", "Gamma")]
    logos = [{"client": c["id"], "enabled": c["title"] != "Beta"} for c in clients[::-1]]
    admin.ok("PUT", "/homepage/client-logos", json={"data": {"heading": "Our Clients", "logos": logos, "speed": 120}})
    assert "client-logos" not in home(public)
    admin.ok("POST", "/homepage/client-logos/publish")
    strip = home(public)["client-logos"]
    assert [c["name"] for c in strip["logos"]] == ["Gamma", "Alpha"] and strip["speed"] == 120
    admin.ok("DELETE", f"/clients/{clients[0]['id']}", 409)


def test_logos_need_permission(admin, image):
    client = make_client(admin, image, "Alpha", approved=False)
    data = {"heading": "Our Clients", "logos": [{"client": client["id"], "enabled": True}]}
    admin.ok("PUT", "/homepage/client-logos", json={"data": data})
    assert "permission" in admin.ok("POST", "/homepage/client-logos/publish", 422)["error"]["message"]
    admin.ok("PUT", "/homepage/client-logos", json={"data": data | {"logos": data["logos"] * 2}})
    assert "twice" in admin.ok("POST", "/homepage/client-logos/publish", 422)["error"]["fields"]["logos"]


# ---------- Articles ----------
def test_article_life_cycle(admin, public, image):
    made = admin.ok("POST", "/articles", 201, json={"data": article(image)})
    url = f"/articles/{made['id']}"
    assert made["data"]["slug"] == "planning-a-pavilion"
    assert public.get("/api/v1/public/articles").json()["total"] == 0
    assert public.get("/api/v1/public/articles/planning-a-pavilion").status_code == 404
    admin.ok("POST", f"{url}/publish")
    assert public.get("/api/v1/public/articles/planning-a-pavilion").json()["body"] == "<p>Start with the visitor.</p>"
    admin.ok("PUT", url, json={"data": made["data"] | {"title": "Draft title"}})
    assert public.get("/api/v1/public/articles/planning-a-pavilion").json()["title"] == "Planning a pavilion"
    admin.ok("POST", f"{url}/unpublish")
    assert public.get("/api/v1/public/articles/planning-a-pavilion").status_code == 404
    admin.ok("POST", f"{url}/archive")
    assert admin.ok("GET", "/articles")["total"] == 0
    assert admin.ok("GET", "/articles?status=archived")["total"] == 1
    admin.ok("DELETE", url, 204)
    admin.ok("GET", url, 404)


def test_scheduled_article_appears_on_time(admin, public, image, db):
    made = admin.ok("POST", "/articles", 201, json={"data": article(image)})
    at = (datetime.now(UTC) + timedelta(hours=1)).isoformat()
    assert admin.ok("POST", f"/articles/{made['id']}/publish", json={"publish_at": at})["status"] == "scheduled"
    path = "/api/v1/public/articles/planning-a-pavilion"
    assert public.get(path).status_code == 404
    assert public.get("/api/v1/public/meta?path=/articles/planning-a-pavilion").json()["status"] == 404
    db.get(Article, made["id"]).published_at = datetime.now(UTC) - timedelta(seconds=1)
    db.commit()
    assert public.get(path).status_code == 200


def test_article_html_is_cleaned(admin, image):
    body = '<p onclick="x()">Hi</p><script>bad()</script><iframe src="https://evil.test"></iframe><a href="javascript:x">a</a><iframe src="https://www.youtube-nocookie.com/embed/abc"></iframe>'
    saved = admin.ok("POST", "/articles", 201, json={"data": article(image, body=body)})["data"]["body"]
    assert "script" not in saved and "onclick" not in saved and "evil" not in saved
    assert "youtube-nocookie.com/embed/abc" in saved


def test_slugs_are_unique_and_old_addresses_redirect(admin, public, image):
    one = admin.ok("POST", "/articles", 201, json={"data": article(image)})
    two = admin.ok("POST", "/articles", 201, json={"data": article(image)})
    assert two["data"]["slug"] == "planning-a-pavilion-2"
    admin.ok("PUT", f"/articles/{two['id']}", 409, json={"data": two["data"] | {"slug": one["data"]["slug"]}})
    admin.ok("POST", f"/articles/{one['id']}/publish")
    admin.ok("PUT", f"/articles/{one['id']}", json={"data": one["data"] | {"slug": "pavilions"}})
    admin.ok("POST", f"/articles/{one['id']}/publish")
    meta = public.get("/api/v1/public/meta?path=/articles/planning-a-pavilion").json()
    assert meta == {"status": 301, "redirect": "/articles/pavilions"}


def test_article_filters(admin, public, image):
    category = admin.ok("POST", "/categories", 201, json={"data": {"name": "Exhibitions"}})
    tag = admin.ok("POST", "/tags", 201, json={"data": {"name": "Stalls"}})
    for title, extra in (("A", {"category": category["id"], "tags": [tag["id"]]}), ("B", {})):
        made = admin.ok("POST", "/articles", 201, json={"data": article(image, title=title, **extra)})
        admin.ok("POST", f"/articles/{made['id']}/publish")
    for query in ("category=exhibitions", "tag=stalls"):
        assert [a["title"] for a in public.get(f"/api/v1/public/articles?{query}").json()["items"]] == ["A"]
    assert public.get("/api/v1/public/articles").json()["categories"] == [
        {"name": "Exhibitions", "slug": "exhibitions"}
    ]
    assert admin.ok("GET", "/articles?q=b")["total"] == 1


# ---------- Projects, services, testimonials ----------
def test_project_and_service(admin, public, image):
    service_data = {
        "name": "Exhibitions & Pavilions",
        "headline": "H",
        "description": "D",
        "features": ["Stalls"],
        "image": image["id"],
        "home_image": image["id"],
    }
    service = admin.ok("POST", "/services", 201, json={"data": service_data})
    admin.ok("POST", f"/services/{service['id']}/publish")
    data = {
        "title": "Invest UP\nPavilion", "summary": "S", "story": "One\n\nTwo", "category": "Exhibitions", "cover": image["id"], "hero": image["id"],
        "services": [service["id"]], "gallery": [{"media": image["id"], "alt": "Front"}], "event_date": "2025-09-25",
    }  # fmt: skip
    project = admin.ok("POST", "/projects", 201, json={"data": data})
    assert public.get("/api/v1/public/projects/invest-up-pavilion").status_code == 404
    admin.ok("POST", f"/projects/{project['id']}/publish")
    live = public.get("/api/v1/public/projects/invest-up-pavilion").json()
    assert live["services"] == [{"name": "Exhibitions & Pavilions", "slug": "exhibitions-and-pavilions"}]
    assert live["gallery"][0]["alt"] == "Front" and live["event_date"] == "2025-09-25"
    assert public.get("/api/v1/public/projects/unknown").status_code == 404
    admin.ok("DELETE", f"/services/{service['id']}", 409)


def test_order_of_projects(admin, public, image):
    ids = []
    for title in ("One", "Two", "Three"):
        data = {
            "title": title,
            "summary": "S",
            "story": "S",
            "category": "C",
            "cover": image["id"],
            "hero": image["id"],
        }
        ids.append(admin.ok("POST", "/projects", 201, json={"data": data})["id"])
        admin.ok("POST", f"/projects/{ids[-1]}/publish")
    admin.ok("PUT", "/projects/order", 204, json={"ids": ids[::-1]})
    assert [p["title"] for p in public.get("/api/v1/public/projects").json()["items"]] == ["Three", "Two", "One"]
    admin.ok("PUT", "/projects/order", 422, json={"ids": ids[:2]})


def test_testimonials_need_approval(admin, public):
    data = {"quote": "Text", "name": "Name"}
    made = admin.ok("POST", "/testimonials", 201, json={"data": data})
    admin.ok("POST", f"/testimonials/{made['id']}/publish", 422)
    assert public.get("/api/v1/public/testimonials").json()["items"] == []
    admin.ok("PUT", f"/testimonials/{made['id']}", json={"data": data | {"is_approved": True}})
    admin.ok("POST", f"/testimonials/{made['id']}/publish")
    assert len(public.get("/api/v1/public/testimonials").json()["items"]) == 1


# ---------- Settings ----------
def test_settings_menus_and_redirects(admin, public, db):
    data = {"site_name": "TrustFort", "email": "enquiry@trustfort.in", "phone": "+91 96169 15555"}
    admin.ok("PUT", "/settings/general", json={"data": data})
    admin.ok("PUT", "/settings/general", 422, json={"data": data | {"email": "nope"}})
    assert public.get("/api/v1/public/site").json()["general"]["email"] == "enquiry@trustfort.in"
    admin.ok("POST", "/redirects", 201, json={"from_path": "/old", "to_path": "/about"})
    admin.ok("POST", "/redirects", 422, json={"from_path": "/about", "to_path": "/old"})
    assert db.query(AuditLog).filter_by(action="settings").count() == 1


def test_policies_appear_once_written(admin, public):
    assert public.get("/api/v1/public/policies/privacy").status_code == 404
    admin.ok("PUT", "/settings/legal", json={"data": {"privacy": "<p>We keep enquiries for a year.</p>"}})
    assert public.get("/api/v1/public/policies/privacy").status_code == 200
    assert public.get("/api/v1/public/site").json()["policies"] == [{"label": "Privacy policy", "url": "/privacy"}]


def test_search_engine_files(admin, public, image):
    seo = {"title": "TrustFort", "description": "D", "canonical_url": "https://trustfort.in"}
    admin.ok("PUT", "/settings/seo", json={"data": seo})
    made = admin.ok("POST", "/articles", 201, json={"data": article(image, seo_title="Pavilion guide")})
    assert "/articles" not in public.get("/api/v1/public/sitemap.xml").text
    admin.ok("POST", f"/articles/{made['id']}/publish")
    assert "https://trustfort.in/articles/planning-a-pavilion" in public.get("/api/v1/public/sitemap.xml").text
    meta = public.get("/api/v1/public/meta?path=/articles/planning-a-pavilion").json()
    assert meta["title"] == "Pavilion guide" and meta["jsonld"][0]["@type"] == "Article"
    assert meta["canonical"] == "https://trustfort.in/articles/planning-a-pavilion"
    assert public.get("/api/v1/public/meta?path=/nothing").json()["status"] == 404
    admin.ok("PUT", "/settings/seo", json={"data": seo | {"allow_indexing": False}})
    assert "Disallow: /" in public.get("/api/v1/public/robots.txt").text


# ---------- Enquiries ----------
ENQUIRY = {
    "name": "Ravi", "company": "Acme", "email": "ravi@acme.in", "phone": "+91 98765 43210", "type": "Packaging",
    "city": "Lucknow", "brief": "Boxes", "consent": "yes", "elapsed_ms": "9000",
}  # fmt: skip


def send(public, data, kind="project", files=None):
    return public.post(f"/api/v1/public/enquiries/{kind}", data=data, files=files)


def test_enquiry_is_stored_with_its_file(admin, public, db):
    reply = send(public, ENQUIRY, files={"file": ("brief.pdf", b"%PDF-1.7 brief")})
    assert reply.status_code == 201
    row = admin.ok("GET", "/enquiries")["items"][0]
    assert row["reference"] == reply.json()["reference"] and row["status"] == "new"
    url = f"/enquiries/{row['id']}"
    detail = admin.ok("GET", url)
    file = admin.get(f"/api/v1/admin{url}/files/{detail['files'][0]['id']}")
    assert file.content == b"%PDF-1.7 brief" and file.headers["content-disposition"].startswith("attachment")
    assert public.get(f"/media/enquiries/{row['id']}/0.pdf").status_code == 404
    assert public.get(f"/api/v1/admin{url}/files/{detail['files'][0]['id']}").status_code == 401
    admin.ok("PATCH", url, json={"status": "replied"})
    assert admin.ok("POST", f"{url}/notes", 201, json={"text": "Called back"})["notes"][0]["text"] == "Called back"
    assert admin.ok("GET", "/enquiries?q=acme&kind=project&status=replied")["total"] == 1
    admin.ok("DELETE", url, 204)
    assert db.query(FormSubmission).count() == 0


@pytest.mark.parametrize(
    ("change", "field"),
    [
        ({"email": "no"}, "email"),
        ({"brief": ""}, "brief"),
        ({"type": "Other thing"}, "type"),
        ({"consent": ""}, "consent"),
        ({"phone": "call me"}, "phone"),
    ],
)
def test_enquiry_validation(public, change, field):
    reply = send(public, ENQUIRY | change)
    assert reply.status_code == 422 and list(reply.json()["error"]["fields"]) == [field]


def test_enquiry_files_are_checked(public, db):
    for name, body in (
        ("run.exe", b"MZ"),
        ("fake.pdf", b"<html>"),
        ("big.pdf", b"%PDF" + b"0" * (10 * 1024 * 1024 + 1)),
    ):
        reply = send(public, ENQUIRY, files={"file": (name, body)})
        assert reply.status_code == 422 and "file" in reply.json()["error"]["fields"], name
    assert db.query(FormSubmission).count() == 0
    career = {
        "name": "A",
        "phone": "9876543210",
        "email": "a@b.in",
        "city": "L",
        "department": "Other",
        "introduction": "Hi",
        "consent": "yes",
        "elapsed_ms": "9000",
    }
    assert "cv" in send(public, career, "career").json()["error"]["fields"]


def test_enquiry_spam_checks(public):
    assert send(public, ENQUIRY | {"fax_number": "1"}).status_code == 400
    assert send(public, ENQUIRY | {"elapsed_ms": "300"}).status_code == 400
    codes = [send(public, ENQUIRY).status_code for _ in range(5)]
    assert codes == [201] * 4 + [429]


def test_dashboard_matches_content(admin, image, db, sign_in):
    made = admin.ok("POST", "/articles", 201, json={"data": article(image)})
    admin.ok("POST", f"/articles/{made['id']}/publish")
    admin.ok("POST", "/articles", 201, json={"data": {"title": "Draft"}})
    data = admin.ok("GET", "/dashboard")
    assert (data["figures"]["published"], data["figures"]["drafts"], data["figures"]["articles"]) == (1, 1, 2)
    assert data["storage"]["image"]["files"] == db.query(MediaAsset).count() == 1
    limited = sign_in("enquiry_manager").ok("GET", "/dashboard")
    assert list(limited["figures"]) == ["new_enquiries"] and limited["activity"] == [] and limited["storage"] is None
