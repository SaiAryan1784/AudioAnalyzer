"""
Tests run against a real PostgreSQL server, never the app's DATABASE_URL.

    TEST_DATABASE_URL=postgresql://postgres@localhost:5432/postgres pytest

Each run creates its own scratch databases on that server and drops them afterwards.
"""

import asyncio
import os
import subprocess
import sys
import uuid
from pathlib import Path
from urllib.parse import urlparse, urlunparse

import psycopg2
import pytest

SERVER_DIR = Path(__file__).resolve().parents[1]
ADMIN_URL = os.environ.get("TEST_DATABASE_URL", "postgresql://postgres@localhost:5432/postgres")


def _url_for(name: str) -> str:
    return urlunparse(urlparse(ADMIN_URL)._replace(path=f"/{name}"))


def _admin(sql: str) -> None:
    conn = psycopg2.connect(ADMIN_URL)
    conn.autocommit = True
    with conn.cursor() as cur:
        cur.execute(sql)
    conn.close()


def alembic(url: str, *args: str) -> subprocess.CompletedProcess:
    return subprocess.run(
        [sys.executable, "-m", "alembic", *args],
        cwd=SERVER_DIR, env={**os.environ, "DATABASE_URL": url},
        capture_output=True, text=True,
    )


@pytest.fixture(scope="session")
def make_database():
    """Create empty scratch databases; all are dropped at the end of the run."""
    names = []

    def make() -> str:
        name = f"aa_test_{uuid.uuid4().hex[:12]}"
        _admin(f'CREATE DATABASE "{name}"')
        names.append(name)
        return _url_for(name)

    yield make
    for name in names:
        _admin(f'DROP DATABASE "{name}" WITH (FORCE)')


# The app reads its settings at import time, so set them before anything imports it.
APP_DB_NAME = f"aa_test_app_{uuid.uuid4().hex[:12]}"
os.environ.update(
    DATABASE_URL=_url_for(APP_DB_NAME),
    SECRET_KEY="test-secret",
    GROQ_API_KEY="test-key",
    GROQ_MODEL="",
    LANGFUSE_TRACING_ENABLED="false",
    ASSEMBLYAI_API_KEY="test",
    RESEND_API_KEY="",
    LANGFUSE_SECRET_KEY="",
    LANGFUSE_PUBLIC_KEY="",
)


@pytest.fixture(scope="session")
def app_database():
    """The app's database, built the way production builds it: by the migrations."""
    _admin(f'CREATE DATABASE "{APP_DB_NAME}"')
    try:
        result = alembic(os.environ["DATABASE_URL"], "upgrade", "head")
        assert result.returncode == 0, result.stderr
        yield
    finally:
        _admin(f'DROP DATABASE "{APP_DB_NAME}" WITH (FORCE)')


@pytest.fixture
def run(app_database):
    """Run a coroutine on its own event loop, against an emptied app database."""
    from sqlalchemy import text

    from app.database import engine

    def _run(coro_fn):
        async def main():
            await engine.dispose(close=False)  # drop connections from another loop
            async with engine.begin() as conn:
                await conn.execute(text("TRUNCATE users CASCADE"))
            try:
                return await coro_fn()
            finally:
                await engine.dispose()

        return asyncio.run(main())

    return _run
