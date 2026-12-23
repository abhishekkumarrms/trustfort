"""Related work on the Services page: drafts, publishing and the rules around both."""

import pytest
from conftest import png, upload

from app.models import Service


@pytest.fixture
def services(admin, image):
    def make(name):
        data = {"name": name, "headline": "H", "description": "D", "image": image["id"], "home_image": image["id"]}
        made = admin.ok("POST", "/services", 201, json={"data": data})
        admin.ok("POST", f"/services/{made['id']}/publish")
        return made["id"]

    return make("BTL"), make("Packaging")


def live(public, slug="btl"):
    return public.get(f"/api/v1/public/services/{slug}").json()["related"]


def test_items_stay_private_until_published(admin, public, services, image):
    btl, packaging = services
    url = f"/services/{btl}/related-work"
    body = {"title": "Spotify Activations", "image": image["id"], "alt": "A crowd"}
    made = admin.ok("POST", url, 201, json=body)
    item = made["items"][0]
    assert (item["slug"], item["is_active"], made["has_changes"]) == ("spotify-activations", True, True)
    assert live(public) == []
    assert admin.ok("POST", f"{url}/publish")["has_changes"] is False
    (shown,) = live(public)
    assert (shown["title"], shown["image"]["alt"], shown["project"]) == ("Spotify Activations", "A crowd", None)
    assert shown["image"]["url"].startswith("http")
    # each service keeps its own collection
    assert live(public, "packaging") == []
    assert admin.ok("GET", f"/services/{packaging}/related-work")["items"] == []

    admin.ok("PUT", f"/related-work/{item['id']}", json={"title": "Spotify Wrapped"})
    assert live(public)[0]["title"] == "Spotify Activations"
    admin.ok("POST", f"{url}/publish")
    assert live(public)[0]["title"] == "Spotify Wrapped"
    assert live(public)[0]["image"]["alt"] == "A crowd"  # what was not sent stays

    admin.ok("PUT", f"/related-work/{item['id']}", json={"is_active": False})
    admin.ok("POST", f"{url}/publish")
    assert live(public) == [] and len(admin.ok("GET", url)["items"]) == 1


def test_order_and_removal(admin, public, services):
    url = f"/services/{services[0]}/related-work"
    for title in "ABC":
        admin.ok("POST", url, 201, json={"title": title})
    a, b, c = (i["id"] for i in admin.ok("GET", url)["items"])
    admin.ok("PATCH", f"{url}/reorder", json={"ids": [c, a, b]})
    admin.ok("PATCH", f"{url}/reorder", 422, json={"ids": [c, a]})
    admin.ok("POST", f"{url}/publish")
    assert [i["title"] for i in live(public)] == ["C", "A", "B"]
    admin.ok("DELETE", f"/related-work/{a}")
    assert [i["title"] for i in live(public)] == ["C", "A", "B"]
    admin.ok("POST", f"{url}/publish")
    assert [i["title"] for i in live(public)] == ["C", "B"]
    admin.ok("DELETE", f"/related-work/{a}", 404)


def test_whole_collection_is_saved_together(admin, services, image):
    btl, packaging = services
    url = f"/services/{btl}/related-work"
    made = admin.ok("PUT", url, json={"items": [{"title": "One"}, {"title": "Two"}], "version": 1})
    one, two = made["items"]
    # addresses may be swapped in one save
    swapped = [two | {"slug": "one"}, one | {"slug": "two"}]
    made = admin.ok("PUT", url, json={"items": swapped, "version": made["version"]})
    assert [(i["id"], i["slug"]) for i in made["items"]] == [(two["id"], "one"), (one["id"], "two")]
    admin.ok("PUT", url, 409, json={"items": [], "version": 1})
    # an item cannot be moved in from another service
    error = admin.ok("PUT", f"/services/{packaging}/related-work", 422, json={"items": [one]})
    assert "items.0" in error["error"]["fields"]
    for bad in (
        {"title": ""},
        {"title": "x" * 61},
        {"title": "A", "image": services[0]},
        {"title": "A", "project": btl},
    ):
        admin.ok("PUT", url, 422, json={"items": [bad]})
    admin.ok("PUT", url, 422, json={"items": [{"title": str(i)} for i in range(13)]})
    assert len(admin.ok("GET", url)["items"]) == 2


def test_pictures_in_use_are_kept_and_follow_a_replacement(admin, public, services):
    photo = upload(admin, png(90, 60), "work.png")
    url = f"/services/{services[0]}/related-work"
    admin.ok("POST", url, 201, json={"title": "Work", "image": photo["id"]})
    admin.ok("POST", f"{url}/publish")
    admin.ok("DELETE", f"/media/{photo['id']}", 409)
    before = live(public)[0]["image"]
    admin.ok("POST", f"/media/{photo['id']}/replace", files={"file": ("new.png", png(120, 60, (0, 0, 0)))})
    after = live(public)[0]["image"]
    assert after["id"] == before["id"] and after["url"] != before["url"] and after["width"] == 120


def test_project_link_needs_a_published_project(admin, public, services, image):
    data = {"title": "Summit", "cover": image["id"], "hero": image["id"], "category": "Event"}
    data |= {"summary": "S", "story": "S"}
    project = admin.ok("POST", "/projects", 201, json={"data": data})
    url = f"/services/{services[0]}/related-work"
    admin.ok("POST", url, 201, json={"title": "Summit", "project": project["id"]})
    admin.ok("POST", f"{url}/publish")
    assert live(public)[0]["project"] is None
    admin.ok("POST", f"/projects/{project['id']}/publish")
    assert live(public)[0]["project"] == "summit"
    admin.ok("DELETE", f"/projects/{project['id']}", 204)
    assert live(public)[0]["project"] is None


def test_permissions_and_hidden_services(admin, public, sign_in, services, db):
    url = f"/services/{services[0]}/related-work"
    admin.ok("POST", url, 201, json={"title": "Draft only"})
    assert public.get(f"/api/v1/admin{url}").status_code == 401
    sign_in("enquiry_manager").ok("GET", url, 403)
    marketing = sign_in("marketing")  # may edit the catalogue but not publish it
    assert marketing.ok("POST", url, 201, json={"title": "Second"})["can_publish"] is False
    marketing.ok("POST", f"{url}/publish", 403)
    admin.ok("POST", f"/services/{services[0]}/unpublish")
    assert public.get("/api/v1/public/services/btl").status_code == 404
    assert db.query(Service).count() == 2
    token = admin.ok("POST", "/auth/preview-token")["token"]
    draft = public.get("/api/v1/public/services/btl", headers={"X-Preview-Token": token}).json()
    assert [i["title"] for i in draft["related"]] == ["Draft only", "Second"]
