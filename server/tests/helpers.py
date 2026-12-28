"""Database helpers for tests. (Importing conftest again would re-run its setup.)"""

import uuid

from app.database import async_session
from app.models import Job, User


async def make_job(**fields) -> Job:
    async with async_session() as db:
        user = User(email=f"{uuid.uuid4().hex}@example.com")
        db.add(user)
        await db.flush()
        job = Job(user_id=user.id, **fields)
        db.add(job)
        await db.commit()
        return job


async def load_job(job_id) -> Job:
    async with async_session() as db:
        return await db.get(Job, job_id)
