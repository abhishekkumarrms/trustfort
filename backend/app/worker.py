"""Background worker: `python -m app.worker`. Encodes videos, sends email and publishes on schedule."""

import logging
import signal
import tempfile
import threading
import time
import uuid
from contextlib import contextmanager
from datetime import UTC, datetime
from pathlib import Path

from sqlalchemy import delete, update

from .core.db import SessionLocal
from .models import Article, Job, MediaAsset, UserSession
from .services import mail, media, video
from .services.jobs import claim, enqueue, finish
from .services.storage import get_storage

log = logging.getLogger("trustfort.worker")


class Obsolete(Exception):
    """The file was replaced or deleted while the job was waiting."""


def _asset(db, job: Job) -> MediaAsset:
    asset = db.get(MediaAsset, uuid.UUID(job.payload["media_id"]), populate_existing=True)
    if not asset or ("checksum" in job.payload and asset.checksum != job.payload["checksum"]):
        raise Obsolete
    return asset


def process_video(db, job: Job) -> None:
    asset = _asset(db, job)
    asset.status, asset.error = "processing", None
    db.commit()
    with tempfile.TemporaryDirectory(prefix="tf-video-") as tmp:
        work = Path(tmp)
        source = work / "source"
        get_storage().fetch(asset.original_key, source)
        info = video.probe(source)
        files = video.encode(source, work, info)
        db.expire_all()
        asset = _asset(db, job)  # encoding is slow: make sure this is still the current file
        media.store_variants(asset, files)
    asset.width, asset.height, asset.duration = info.width, info.height, info.duration
    asset.details = {"probe": info.to_dict(), "profile": video.PROFILE_VERSION}
    asset.status = "ready"


def retime_video(db, job: Job) -> None:
    source_asset = _asset(db, job)
    speed = float(job.payload["speed"])
    copy = db.get(MediaAsset, uuid.UUID(job.payload["target_id"]))
    if not copy:
        raise Obsolete
    copy.status = "processing"
    db.commit()
    with tempfile.TemporaryDirectory(prefix="tf-video-") as tmp:
        source, target = Path(tmp) / "source", Path(tmp) / "copy.mp4"
        get_storage().fetch(source_asset.original_key, source)
        video.retime(source, target, speed)
        with target.open("rb") as file:
            # stores the new original and queues its web versions
            media.ingest(db, file, copy.filename, None, replace=copy)


def send_email(db, job: Job) -> None:
    if mail.enabled():
        mail.send(**job.payload)


HANDLERS = {"process_video": process_video, "retime_video": retime_video, "send_email": send_email}


@contextmanager
def heartbeat(job_id: uuid.UUID):
    done = threading.Event()

    def beat():
        while not done.wait(30):
            with SessionLocal() as db:
                db.execute(update(Job).where(Job.id == job_id).values(locked_at=datetime.now(UTC)))
                db.commit()

    thread = threading.Thread(target=beat, daemon=True)
    thread.start()
    try:
        yield
    finally:
        done.set()
        thread.join()


def run_one() -> bool:
    """Runs the next job. Returns False when there is nothing to do."""
    with SessionLocal() as db:
        job = claim(db)
        if not job:
            return False
        job_id = job.id
        message, permanent = None, False
        try:
            with heartbeat(job_id):
                HANDLERS[job.kind](db, job)
        except Obsolete:
            db.rollback()
        except video.VideoError as error:
            db.rollback()
            message, permanent = str(error), True
        except Exception as error:  # noqa: BLE001 - a job must never stop the worker
            db.rollback()
            log.exception("Job %s failed", job_id)
            message = str(error)[-2000:] or type(error).__name__
        job = db.get(Job, job_id, populate_existing=True)
        failed = finish(db, job, message, permanent)
        media_id = job.payload.get("target_id") or job.payload.get("media_id")
        if message and media_id and (asset := db.get(MediaAsset, uuid.UUID(media_id), populate_existing=True)):
            asset.status = "failed" if failed else "uploaded"
            asset.error = (message if permanent else "This video could not be processed.") if failed else None
        db.commit()
        log.info("%s %s: %s", job.kind, job_id, job.status)
        return True


def housekeeping() -> None:
    now = datetime.now(UTC)
    with SessionLocal() as db:
        # the public API already shows scheduled articles on time; this only tidies the label
        db.execute(
            update(Article).where(Article.status == "scheduled", Article.published_at <= now).values(status="published")
        )
        db.execute(delete(UserSession).where(UserSession.expires_at < now))
        db.commit()


def main() -> None:
    logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
    # a plain flag: setting a threading.Event from a signal can deadlock when the loop is waiting on that event
    stopping = False

    def stop(*_) -> None:
        nonlocal stopping
        stopping = True

    for name in (signal.SIGTERM, signal.SIGINT):
        signal.signal(name, stop)
    log.info("Worker started")
    last_tidy = 0.0
    while not stopping:
        try:
            if datetime.now(UTC).timestamp() - last_tidy > 60:
                housekeeping()
                last_tidy = datetime.now(UTC).timestamp()
            if not run_one():
                time.sleep(1)
        except Exception:  # noqa: BLE001 - for example the database restarting
            log.exception("Worker error")
            time.sleep(5)


__all__ = ["enqueue", "main", "run_one"]

if __name__ == "__main__":
    main()
