from datetime import UTC, datetime, timedelta

from sqlalchemy import or_, select
from sqlalchemy.orm import Session

from ..core.config import get_settings
from ..models import Job

# a running job refreshes `locked_at`; one that has gone quiet this long belonged to a crashed worker
STALE_AFTER = timedelta(minutes=3)


def enqueue(db: Session, kind: str, payload: dict) -> Job:
    job = Job(kind=kind, payload=payload)
    db.add(job)
    return job


def claim(db: Session) -> Job | None:
    now = datetime.now(UTC)
    job = db.scalar(
        select(Job)
        .where(
            or_(
                (Job.status == "queued") & (Job.run_after <= now),
                (Job.status == "running") & (Job.locked_at < now - STALE_AFTER),
            )
        )
        .order_by(Job.run_after)
        .limit(1)
        .with_for_update(skip_locked=True)
    )
    if job:
        job.status, job.locked_at, job.attempts = "running", now, job.attempts + 1
        db.commit()
    return job


def finish(db: Session, job: Job, error: str | None = None, permanent: bool = False) -> bool:
    """Returns True when the job has failed for good."""
    job.locked_at, job.error = None, error
    if error is None:
        job.status = "done"
    elif permanent or job.attempts >= get_settings().job_max_attempts:
        job.status = "failed"
    else:
        job.status = "queued"
        job.run_after = datetime.now(UTC) + timedelta(seconds=15 * 4 ** (job.attempts - 1))
    return job.status == "failed"
