"""
Tests need a disposable Postgres database (the models use JSONB):

    TEST_DATABASE_URL=postgresql://postgres@localhost/audioanalyzer_test pytest

All tables in it are dropped and recreated. External services are never called.
"""

import asyncio
import os
import sys
import uuid

import pytest

TEST_DATABASE_URL = os.environ.get("TEST_DATABASE_URL")
if not TEST_DATABASE_URL:
    pytest.exit("Set TEST_DATABASE_URL to a disposable Postgres database.", returncode=4)

os.environ["DATABASE_URL"] = TEST_DATABASE_URL
os.environ.setdefault("ASSEMBLYAI_API_KEY", "test")
os.environ.setdefault("GROQ_API_KEY", "test")
sys.path.insert(0, os.path.dirname(os.path.dirname(__file__)))

from app.database import async_session, engine  # noqa: E402
from app.models import Base, Job, User  # noqa: E402


@pytest.fixture
def run():
    """Run a coroutine against a fresh schema, on its own event loop."""

    def _run(coro_fn):
        async def main():
            async with engine.begin() as conn:
                await conn.run_sync(Base.metadata.drop_all)
                await conn.run_sync(Base.metadata.create_all)
            try:
                return await coro_fn()
            finally:
                await engine.dispose()

        return asyncio.run(main())

    return _run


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
