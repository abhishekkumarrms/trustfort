import io
from datetime import UTC, datetime, timedelta

import pytest
from conftest import png, upload
from PIL import Image

from app.models import Job, MediaAsset
from app.services import video
from app.services.jobs import STALE_AFTER, claim
from app.services.svg import UnsafeSvg, sanitize_svg
from app.worker import run_one


def path_of(url: str) -> str:
    return "/media/" + url.split("/media/")[1]


def test_images_get_web_versions(admin, public):
    asset = upload(admin, png(2000, 1000), "wide.png", alt="Wide")
    assert [v["width"] for v in asset["variants"]] == [480, 960, 1600, 2000]
    file = public.get(path_of(asset["public"]["url"]))
    assert file.headers["content-type"] == "image/webp" and "immutable" in file.headers["cache-control"]
    assert Image.open(io.BytesIO(file.content)).size == (1600, 800)


def test_originals_are_private(admin, public, image, db):
    asset = db.get(MediaAsset, image["id"])
    assert public.get(f"/media/{asset.original_key}").status_code == 404
    assert public.get(f"/media/../private/{asset.original_key}").status_code == 404
    assert public.get(f"/api/v1/admin/media/{asset.id}/original").status_code == 401
    assert admin.get(f"/api/v1/admin/media/{asset.id}/original").content == png()


def test_photo_location_is_removed(admin, public):
    out, exif = io.BytesIO(), Image.Exif()
    exif[0x010F] = "SecretCamera"
    Image.new("RGB", (50, 50)).save(out, "JPEG", exif=exif)
    asset = upload(admin, out.getvalue(), "a.jpg")
    assert b"SecretCamera" not in public.get(path_of(asset["public"]["url"])).content


@pytest.mark.parametrize(
    ("name", "data"),
    [("a.png", b"not an image"), ("a.exe", b"MZ"), ("a.mp4", b"nope"), ("a.pdf", b"<html>"), ("a.png", b"")],
)
def test_bad_files_are_refused(admin, db, name, data):
    upload(admin, data, name, 422)
    assert db.query(MediaAsset).count() == 0


def test_svg_is_sanitised():
    raw = b"""<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 20 10" onload="x()">
      <script>x()</script><foreignObject><p/></foreignObject><image href="https://evil.test/a.png"/>
      <a xlink:href="javascript:x()"><path d="M0 0"/></a><use href="https://evil.test#a"/><use href="#ok"/>
      <style>@import url(https://evil.test)</style><path id="ok" fill="url(#g)" style="background:url(https://evil.test)" d="M0 0h5"/></svg>"""
    clean, width, height = sanitize_svg(raw)
    for bad in (b"script", b"onload", b"evil", b"javascript", b"foreignObject"):
        assert bad not in clean
    assert b"url(#g)" in clean and b"#ok" in clean and (width, height) == (20, 10)
    for attack in (b'<!DOCTYPE x [<!ENTITY a "b">]><svg>&a;</svg>', b"<html/>", b"nope"):
        with pytest.raises(UnsafeSvg):
            sanitize_svg(attack)


def test_documents_are_private_unless_shared(admin, public):
    asset = upload(admin, b"%PDF-1.4 x", "profile.pdf")
    assert asset["is_public"] is False and asset["public"] is None
    shared = admin.ok("PATCH", f"/media/{asset['id']}", json={"is_public": True})
    url = path_of(shared["public"]["url"])
    assert public.get(url).content == b"%PDF-1.4 x"
    admin.ok("PATCH", f"/media/{asset['id']}", json={"is_public": False})
    assert public.get(url).status_code == 404


def test_replacing_a_file_updates_every_use(admin, public, image, home):
    data = {"heading": "H", "images": [{"image": image["id"], "alt": "A"}]}
    admin.ok("PUT", "/homepage/photo-carousel", json={"data": data})
    admin.ok("POST", "/homepage/photo-carousel/publish")
    before = home(public)["photo-carousel"]["images"][0]["image"]["url"]
    admin.ok("POST", f"/media/{image['id']}/replace", files={"file": ("new.png", png(80, 80))})
    after = home(public)["photo-carousel"]["images"][0]["image"]["url"]
    assert before != after and public.get(path_of(after)).status_code == 200
    assert public.get(path_of(before)).status_code == 404


def test_files_in_use_cannot_be_deleted(admin, image):
    made = admin.ok("POST", "/clients", 201, json={"data": {"name": "Alpha", "logo": image["id"]}})
    assert admin.ok("GET", f"/media/{image['id']}")["usage"] == [{"type": "Client", "name": "Alpha"}]
    admin.ok("DELETE", f"/media/{image['id']}", 409)
    admin.ok("DELETE", f"/clients/{made['id']}", 204)
    admin.ok("DELETE", f"/media/{image['id']}", 204)


def test_library_search_and_folders(admin):
    folder = admin.ok("POST", "/media/folders", 201, json={"name": "Logos"})
    upload(admin, png(), "acme-logo.png", folder_id=folder["id"])
    upload(admin, png(10, 10), "stage.png", alt="Main stage")
    assert admin.ok("GET", "/media?q=main")["items"][0]["filename"] == "stage.png"
    assert admin.ok("GET", f"/media?folder={folder['id']}")["total"] == 1
    admin.ok("DELETE", f"/media/folders/{folder['id']}", 204)
    assert admin.ok("GET", "/media?folder=none")["total"] == 2


# ---------- Video ----------
def test_video_is_processed_in_the_background(admin, public, image, clip, home):
    asset = upload(admin, clip, "hero.mp4")
    assert asset["status"] == "uploaded" and asset["public"] is None and round(asset["duration"]) == 1
    data = {
        "heading": "H",
        "cta_label": "Go",
        "cta_link": "/contact",
        "poster": image["id"],
        "video": asset["id"],
        "playback_rate": 0.75,
    }
    admin.ok("PUT", "/homepage/hero", json={"data": data})
    assert "still being processed" in admin.ok("POST", "/homepage/hero/publish", 422)["error"]["fields"]["video"]
    assert run_one() is True
    ready = admin.ok("GET", f"/media/{asset['id']}")
    assert ready["status"] == "ready"
    # a 720p source needs only the mobile size, and is never enlarged
    assert [(v["profile"], v["mime"], v["width"], v["height"]) for v in ready["variants"]] == [
        ("mobile", "video/webm", 1280, 720), ("mobile", "video/mp4", 1280, 720), ("poster", "image/jpeg", 1280, 720),
    ]  # fmt: skip
    admin.ok("POST", "/homepage/hero/publish")
    live = home(public)["hero"]
    assert live["playback_rate"] == 0.75 and len(live["video"]["sources"]) == 2
    part = public.get(path_of(live["video"]["url"]), headers={"Range": "bytes=0-99"})
    assert part.status_code == 206 and len(part.content) == 100


def test_processed_video_is_silent_and_streams(admin, clip, tmp_path, public):
    upload(admin, clip, "hero.mp4")
    run_one()
    asset = admin.ok("GET", "/media")["items"][0]
    data = public.get(path_of(asset["public"]["url"])).content
    file = tmp_path / "out.mp4"
    file.write_bytes(data)
    assert video.probe(file).has_audio is False
    assert data.index(b"moov") < data.index(b"mdat"), "playback must start before the file has downloaded"


def test_failed_video_can_be_retried(admin, clip, db, monkeypatch):
    asset = upload(admin, clip, "hero.mp4")
    real = video.encode

    def broken(*_):
        raise RuntimeError("boom /srv/secret/path")

    monkeypatch.setattr(video, "encode", broken)
    for attempt in range(3):
        db.query(Job).update({Job.run_after: datetime.now(UTC)})
        db.commit()
        assert run_one() is True, attempt
    failed = admin.ok("GET", f"/media/{asset['id']}")
    assert failed["status"] == "failed" and "secret" not in failed["error"]
    monkeypatch.setattr(video, "encode", real)
    assert admin.ok("POST", "/hero/process", 202, json={"media_id": asset["id"]})["status"] == "uploaded"
    admin.ok("POST", "/hero/process", 409, json={"media_id": asset["id"]})
    run_one()
    assert admin.ok("GET", f"/media/{asset['id']}")["status"] == "ready"


def test_slowed_copy_is_a_separate_file(admin, clip):
    asset = upload(admin, clip, "hero.mp4")
    run_one()
    copy = admin.ok("POST", f"/media/{asset['id']}/slowed-copy", 202, json={"speed": 0.5})
    while run_one():
        pass
    done = admin.ok("GET", f"/media/{copy['id']}")
    assert done["status"] == "ready" and round(done["duration"]) == 2 and done["parent_id"] == asset["id"]
    assert round(admin.ok("GET", f"/media/{asset['id']}")["duration"]) == 1


def test_crashed_jobs_are_picked_up_again(admin, clip, db):
    upload(admin, clip, "hero.mp4")
    job = claim(db)
    assert claim(db) is None, "a running job must not be taken twice"
    job.locked_at = datetime.now(UTC) - STALE_AFTER - timedelta(seconds=1)
    db.commit()
    assert claim(db).id == job.id


def test_output_size_never_enlarges():
    info = video.Probe(640, 360, 5, 24, "h264", False)
    assert video.output_size(info, 1080) == (640, 360)
    assert video.output_size(video.Probe(2160, 3840, 5, 24, "h264", False), 1080) == (1080, 1920)
