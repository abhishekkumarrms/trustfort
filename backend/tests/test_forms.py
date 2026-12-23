"""Form Builder: building, publishing, answering, and keeping old enquiries readable."""

import uuid
from datetime import timedelta

import pytest
from sqlalchemy import select

from app.models import FormRevision, FormSubmission

GUARD = {"consent": "yes", "elapsed_ms": "9000"}


def field(kind, label, **extra):
    return {"id": str(uuid.uuid4()), "type": kind, "label": label, "key": label.lower().replace(" ", "_")} | extra


def rule(source, op, value="", match="all"):
    return {"match": match, "rules": [{"field": source["id"], "op": op, "value": value}]}


@pytest.fixture
def build(admin):
    """A form with exactly these fields, published unless told otherwise."""

    def make(*fields, publish=True, **extra):
        form = admin.ok("POST", "/forms", 201, json={"name": "Feedback"})
        data = form["data"] | {"fields": list(fields)} | extra
        form = admin.ok("PUT", f"/forms/{form['id']}", json={"data": data, "version": form["version"]})
        return admin.ok("POST", f"/forms/{form['id']}/publish") if publish else form

    return make


def send(public, data, slug="feedback", files=None):
    return public.post(f"/api/v1/public/forms/{slug}/submit", data=GUARD | data, files=files)


def errors(reply):
    assert reply.status_code == 422, reply.text
    return reply.json()["error"]["fields"]


def project(admin):
    row = next(f for f in admin.ok("GET", "/forms")["items"] if f["slug"] == "project")
    return admin.ok("GET", f"/forms/{row['id']}")


# ---------- Building ----------
def test_the_current_forms_are_there_and_live(admin, public):
    rows = admin.ok("GET", "/forms")["items"]
    assert [(r["slug"], r["published_version"], r["has_changes"]) for r in rows] == [
        ("project", 1, False),
        ("vendor", 1, False),
        ("career", 1, False),
    ]
    live = public.get("/api/v1/public/forms").json()["items"]
    assert [f["title"] for f in live] == ["Start a Project", "Vendor Registration", "Careers With Us"]


def test_create_edit_reorder_and_remove_fields(admin, public):
    form = admin.ok("POST", "/forms", 201, json={"name": "Event Feedback"})
    url = f"/forms/{form['id']}"
    assert form["slug"] == "event-feedback" and [f["key"] for f in form["data"]["fields"]] == [
        "name",
        "email",
        "message",
    ]
    assert public.get("/api/v1/public/forms/event-feedback").status_code == 404
    made = admin.ok("POST", f"{url}/fields", 201, json={"data": {"type": "select", "label": "Event Location"}})
    new = made["data"]["fields"][-1]
    assert new["key"] == "event_location"
    change = {"label": "Venue", "options": ["Goa", "Lucknow", " "]}
    made = admin.ok("PUT", f"{url}/fields/{new['id']}", json={"data": change})
    assert made["data"]["fields"][-1] | change | {"options": ["Goa", "Lucknow"]} == made["data"]["fields"][-1]
    ids = [f["id"] for f in made["data"]["fields"]]
    made = admin.ok("PATCH", f"{url}/fields/reorder", json={"ids": ids[::-1]})
    assert [f["id"] for f in made["data"]["fields"]] == ids[::-1]
    admin.ok("DELETE", f"{url}/fields/{ids[0]}")
    admin.ok("DELETE", f"{url}/fields/{ids[0]}", 404)
    admin.ok("POST", f"{url}/publish")
    live = public.get("/api/v1/public/forms/event-feedback").json()
    assert [f["label"] for f in live["fields"]] == ["Venue", "Message", "Email"]
    # two people editing at once
    admin.ok("PUT", url, 409, json={"data": form["data"], "version": form["version"]})
    copy = admin.ok("POST", "/forms", 201, json={"name": "Event Feedback", "copy_from": form["id"]})
    assert copy["slug"] == "event-feedback-2" and not {f["id"] for f in copy["data"]["fields"]} & set(ids)


def test_drafts_and_switched_off_fields_stay_private(admin, public, build):
    a, b = field("text", "One"), field("text", "Two", enabled=False)
    form = build(a, b)
    live = public.get("/api/v1/public/forms/feedback").json()
    assert [f["label"] for f in live["fields"]] == ["One"]
    data = form["data"] | {"heading": "New heading"}
    admin.ok("PUT", f"/forms/{form['id']}", json={"data": data})
    assert public.get("/api/v1/public/forms/feedback").json()["heading"] == "Feedback"
    token = admin.ok("POST", "/auth/preview-token")["token"]
    draft = public.get("/api/v1/public/forms/feedback", headers={"X-Preview-Token": token}).json()
    assert draft["heading"] == "New heading"
    admin.ok("PUT", f"/forms/{form['id']}", json={"data": data | {"is_active": False}})
    admin.ok("POST", f"/forms/{form['id']}/publish")
    assert public.get("/api/v1/public/forms/feedback").status_code == 404
    assert send(public, {"one": "x"}).status_code == 404


@pytest.mark.parametrize(
    "bad",
    [
        {"type": "html"},
        {"type": "file", "validation": {"accept": [".exe"]}},
        {"type": "file", "validation": {"accept": [".svg"]}},
        {"type": "file", "validation": {"accept": [".pdf"], "max_mb": 500}},
        {"type": "file", "validation": {"accept": [".pdf"], "max_files": 50}},
        {"type": "text", "validation": {"min_length": 9, "max_length": 2}},
        {"type": "number", "validation": {"min": "1"}},
        {"type": "text", "key": "consent"},
        {"type": "text", "key": "Bad Key"},
        {"type": "text", "id": "nope"},
        {"type": "text", "condition": {"match": "all", "rules": [{"field": "x", "op": "script"}]}},
        {"type": "hidden", "validation": {"source": "cookie"}},
    ],
)
def test_unsafe_settings_are_refused_even_in_a_draft(admin, build, bad):
    form = build(publish=False)
    data = form["data"] | {"fields": [{"label": "X"} | bad]}
    admin.ok("PUT", f"/forms/{form['id']}", 422, json={"data": data})


def test_publishing_explains_what_is_wrong_and_changes_nothing(admin, public, build):
    a, b = field("select", "A", options=["x", "y"]), field("text", "B")
    form = build(a, b)
    live = public.get("/api/v1/public/forms/feedback").json()

    def problem(*fields, **extra):
        data = form["data"] | {"fields": list(fields)} | extra
        admin.ok("PUT", f"/forms/{form['id']}", json={"data": data})
        error = admin.ok("POST", f"/forms/{form['id']}/publish", 422)["error"]
        assert error["message"].startswith("This form cannot be published yet.")
        return next(iter(error["fields"].values()))

    assert "at least one field" in problem()
    assert "at least 2 options" in problem(a | {"options": ["x"]})
    assert "are the same" in problem(a | {"options": ["x", "X"]})
    assert "accepted file type" in problem(field("file", "F"))
    many = {"accept": [".pdf"], "max_files": 3}
    assert "whole form can take 5" in problem(field("file", "F", validation=many), field("file", "G", validation=many))
    assert "does not fit" in problem(a | {"default": "z"})
    assert "itself" in problem(a, b | {"condition": rule(b, "filled")})
    assert "removed or turned off" in problem(a | {"enabled": False}, b | {"condition": rule(a, "filled")})
    assert "Move this field below" in problem(b | {"condition": rule(a, "filled")}, a)
    assert "depend on each other" in problem(a | {"condition": rule(b, "filled")}, b | {"condition": rule(a, "filled")})
    assert "no longer an option" in problem(a, b | {"condition": rule(a, "is", "z")})
    steps = {"steps": [{"fields": [b["id"]], "question": "B?"}, {"fields": [a["id"]], "question": "A?"}]}
    assert "In Guided Contact" in problem(a, b | {"condition": rule(a, "is", "x")}, guided=steps)
    assert "required" in problem(a, b, heading="")
    assert public.get("/api/v1/public/forms/feedback").json() == live


def test_versions_can_be_brought_back(admin, public, build):
    form = build(field("text", "First"))
    url = f"/forms/{form['id']}"
    admin.ok("PUT", url, json={"data": form["data"] | {"fields": [field("text", "Second")]}})
    admin.ok("POST", f"{url}/publish")
    rows = admin.ok("GET", f"{url}/revisions")["items"]
    assert [r["version"] for r in rows] == [2, 1]
    restored = admin.ok("POST", f"{url}/restore", json={"revision_id": rows[1]["id"]})
    assert restored["data"]["fields"][0]["label"] == "First" and restored["has_changes"]
    assert public.get("/api/v1/public/forms/feedback").json()["fields"][0]["label"] == "Second"
    assert admin.ok("POST", f"{url}/publish")["published_version"] == 3
    assert public.get("/api/v1/public/forms/feedback").json()["fields"][0]["label"] == "First"
    other = project(admin)
    admin.ok("POST", f"/forms/{other['id']}/restore", 404, json={"revision_id": rows[0]["id"]})


def test_permissions(admin, public, sign_in, db):
    form = project(admin)
    url = f"/forms/{form['id']}"
    body = {"data": form["data"]}
    assert public.get(f"/api/v1/admin{url}").status_code == 401
    for role in ("editor", "author", "marketing", "enquiry_manager"):
        person = sign_in(role)
        person.ok("GET", "/forms", 403)
        person.ok("PUT", url, 403, json=body)
        person.ok("POST", f"{url}/publish", 403)
    sign_in("administrator").ok("PUT", url, json=body)
    token = admin.headers.pop("X-CSRF-Token")
    admin.ok("PUT", url, 403, json=body)
    admin.headers["X-CSRF-Token"] = token


# ---------- Answering ----------
def test_every_type_is_checked(public, build, db):
    build(
        field("text", "Code", validation={"min_length": 3, "max_length": 5}),
        field("number", "Guests", validation={"min": 10, "max": 500}),
        field("radio", "Size", options=["S", "L"], required=True),
        field("checkbox", "Needs", options=["Stage", "Sound"], required=True),
        field("date", "Day"),
        field("url", "Site"),
        field("phone", "Mobile"),
        field("hidden", "Campaign", default="expo"),
        field("hidden", "Came from", validation={"source": "utm_source"}),
    )
    good = {"size": "S", "needs": ["Stage", "Sound"], "guests": "12"}
    bad = {"code": "ab", "guests": "9", "size": "M", "needs": ["Fire"], "day": "soon", "site": "x", "mobile": "call"}
    assert set(errors(send(public, bad))) == set(bad)
    assert set(errors(send(public, {}))) == {"size", "needs"}
    assert "Use 5" in errors(send(public, good | {"code": "abcdef"}))["code"]
    assert send(public, good | {"campaign": "forged", "came_from": "news"}).status_code == 201
    stored = db.scalars(select(FormSubmission)).one()
    assert stored.data["needs"] == ["Stage", "Sound"]
    assert (stored.data["campaign"], stored.data["came_from"]) == ("expo", "news")
    assert send(public, good | {"admin": "1"}).json()["error"]["code"] == "form_changed"


def test_conditions_decide_what_is_asked(public, build, db):
    kind = field("select", "Kind", options=["Event", "Other"], required=True)
    place = field("text", "Place", required=True, condition=rule(kind, "is", "Event"))
    floor = field("text", "Floor", required=True, condition=rule(place, "filled"))
    build(kind, place, floor)
    assert set(errors(send(public, {"kind": "Event"}))) == {"place"}
    assert set(errors(send(public, {"kind": "Event", "place": "Goa"}))) == {"floor"}
    # an answer left in a field that is no longer shown is not kept, and does not show others
    assert send(public, {"kind": "Other", "place": "Goa"}).status_code == 201
    assert db.scalars(select(FormSubmission)).one().data == {"kind": "Other"}


def test_files_are_checked_against_the_form(public, build, db):
    limits = {"accept": [".pdf"], "max_files": 2, "max_mb": 1}
    build(field("file", "Papers", required=True, validation=limits))
    pdf = b"%PDF-1.7 "

    def post(*files):
        return send(public, {}, files=[("papers", f) for f in files])

    assert set(errors(send(public, {}))) == {"papers"}
    for name, body in (("a.exe", pdf), ("a.png", pdf), ("a.pdf", b"<html>"), ("a.pdf", pdf + b"0" * 1048576)):
        assert "papers" in errors(post((name, body))), name
    assert db.scalars(select(FormSubmission)).first() is None


def test_private_file_names_and_count(public, build, db):
    build(field("file", "Papers", validation={"accept": [".pdf"], "max_files": 2}))
    pdf = ("../../etc/x.pdf", b"%PDF-1.7 ")
    assert "papers" in errors(send(public, {}, files=[("papers", pdf)] * 3))
    assert send(public, {}, files=[("papers", pdf)] * 2).status_code == 201
    saved = db.scalars(select(FormSubmission)).one()
    assert [f.filename for f in saved.files] == ["x.pdf", "x.pdf"]
    assert all(f.key.startswith(f"enquiries/{saved.id}/") for f in saved.files)
    assert public.get(f"/media/{saved.files[0].key}").status_code == 404


def test_old_enquiries_stay_readable(admin, public, build):
    a, b = field("text", "Name"), field("text", "Old question")
    form = build(a, b)
    assert send(public, {"name": "Asha", "old_question": "Yes", "form_version": "1"}).status_code == 201
    admin.ok("PUT", f"/forms/{form['id']}", json={"data": form["data"] | {"name": "Renamed", "fields": [a]}})
    admin.ok("POST", f"/forms/{form['id']}/publish")
    assert [f["label"] for f in public.get("/api/v1/public/forms/feedback").json()["fields"]] == ["Name"]
    row = admin.ok("GET", "/enquiries?kind=feedback")["items"][0]
    detail = admin.ok("GET", f"/enquiries/{row['id']}")
    assert (row["kind_label"], detail["form_version"]) == ("Feedback", 1)
    assert [(x["label"], x["value"]) for x in detail["answers"]] == [("Name", "Asha"), ("Old question", "Yes")]
    admin.ok("DELETE", f"/forms/{form['id']}", 409)  # a form with enquiries cannot be deleted
    kinds = {k["slug"]: k for k in admin.ok("GET", "/enquiries/kinds")["items"]}
    assert kinds["feedback"]["name"] == "Renamed" and kinds["feedback"]["total"] == 1


def test_a_visitor_can_finish_the_version_they_opened(admin, public, build, db):
    a, b = field("text", "One"), field("text", "Two", required=True)
    form = build(a)
    admin.ok("PUT", f"/forms/{form['id']}", json={"data": form["data"] | {"fields": [a, b]}})
    admin.ok("POST", f"/forms/{form['id']}/publish")
    assert send(public, {"one": "x", "form_version": "1"}).status_code == 201
    assert set(errors(send(public, {"one": "x", "form_version": "2"}))) == {"two"}
    old = db.scalars(select(FormRevision).where(FormRevision.form_id == form["id"], FormRevision.version == 1)).one()
    old.replaced_at -= timedelta(days=2)
    db.commit()
    assert send(public, {"one": "x", "form_version": "1"}).status_code == 409
    assert send(public, {"one": "x", "form_version": "99"}).status_code == 409


def test_unused_form_can_be_deleted(admin, build):
    form = build(field("text", "One"))
    admin.ok("DELETE", f"/forms/{form['id']}", 204)
    admin.ok("GET", f"/forms/{form['id']}", 404)
    ids = [f["id"] for f in admin.ok("GET", "/forms")["items"]]
    admin.ok("PUT", "/forms/order", 204, json={"ids": ids[::-1]})
    assert [f["id"] for f in admin.ok("GET", "/forms")["items"]] == ids[::-1]
