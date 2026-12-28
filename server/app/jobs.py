"""
Job status bookkeeping.

A job runs inside the web process, so a restart kills it. Its audio lives in
/tmp, which does not survive a redeploy, so it cannot be resumed. Instead:

  - a running job bumps `updated_at` every HEARTBEAT_SECONDS;
  - an unfinished job that has not been bumped for STALE_AFTER is marked failed
    (at startup, and whenever its owner's jobs are read);
  - "complete", "failed" and "deleted" are final, so a pipeline that is still
    running cannot overwrite them.
"""

import asyncio
import logging
import uuid
from contextlib import asynccontextmanager
from datetime import datetime, timedelta

from sqlalchemy import update
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import async_session
from app.models import Job

logger = logging.getLogger(__name__)

FINISHED = ("complete", "failed", "deleted")
INTERRUPTED = "Processing was interrupted by a server restart. Please upload the recording again."
HEARTBEAT_SECONDS = 15
STALE_AFTER = timedelta(minutes=2)

# Tasks currently processing a job, so shutdown can wait for their cleanup.
running: set[asyncio.Task] = set()


class JobStopped(Exception):
    """The job was deleted or marked failed while being processed."""


async def set_status(
    job_id: uuid.UUID, status: str, db: AsyncSession, error: str | None = None
):
    """
    Move an unfinished job to `status` and commit. If the job is already
    finished or gone, roll back the session's pending work and raise JobStopped.
    """
    values = {"status": status, "updated_at": datetime.utcnow()}
    if error:
        values["error"] = error
    result = await db.execute(
        update(Job).where(Job.id == job_id, Job.status.not_in(FINISHED)).values(**values)
    )
    if result.rowcount == 0:
        await db.rollback()
        raise JobStopped(str(job_id))
    await db.commit()


async def fail_job(job_id: uuid.UUID, error: str):
    """Mark an unfinished job failed, using a session of its own."""
    async with async_session() as db:
        try:
            await set_status(job_id, "failed", db, error=error)
        except JobStopped:
            pass


async def fail_stale_jobs(db: AsyncSession, user_id: uuid.UUID | None = None):
    """Mark unfinished jobs that nothing is processing any more as failed."""
    query = update(Job).where(
        Job.status.not_in(FINISHED),
        Job.updated_at < datetime.utcnow() - STALE_AFTER,
    )
    if user_id is not None:
        query = query.where(Job.user_id == user_id)
    await db.execute(
        query.values(status="failed", error=INTERRUPTED, updated_at=datetime.utcnow())
    )
    await db.commit()


async def _beat(job_id: uuid.UUID):
    while True:
        await asyncio.sleep(HEARTBEAT_SECONDS)
        try:
            async with async_session() as db:
                await db.execute(
                    update(Job)
                    .where(Job.id == job_id, Job.status.not_in(FINISHED))
                    .values(updated_at=datetime.utcnow())
                )
                await db.commit()
        except Exception:
            logger.warning("Heartbeat failed for job %s", job_id, exc_info=True)


@asynccontextmanager
async def tracked(job_id: uuid.UUID):
    """Wrap the processing of one job: heartbeat, and register for shutdown."""
    task = asyncio.current_task()
    running.add(task)
    heartbeat = asyncio.create_task(_beat(job_id))
    try:
        yield
    finally:
        heartbeat.cancel()
        running.discard(task)
