import asyncio
import time
from datetime import datetime, timedelta

import httpx
import pytest
from sqlalchemy import func, select

from app import jobs, pipeline
from app.auth import get_current_user
from app.database import async_session
from app.main import app, lifespan
from app.models import Analysis, User
from app.schemas import FullAnalysis
from tests.helpers import load_job, make_job

SEGMENTS = [{"start": 0.0, "end": 1.0, "speaker": "A", "text": "Hello class."}]
RESULT = FullAnalysis(
    overall_score=0.5, dimensions=[], summary="ok",
    dominant_speaker="A", teacher_talk_ratio=1.0,
)


@pytest.fixture
def slow_transcription(monkeypatch):
    """Replace ffmpeg, AssemblyAI and Groq. Transcription blocks its thread."""
    seconds = {"value": 1.5}

    def transcribe(path, speakers):
        time.sleep(seconds["value"])
        return SEGMENTS

    async def analyze(segments, framework):
        return RESULT.model_copy(deep=True)

    monkeypatch.setattr(pipeline, "validate_and_compress", lambda i, o: {"duration_seconds": 1.0})
    monkeypatch.setattr(pipeline, "transcribe_and_diarize", transcribe)
    monkeypatch.setattr(pipeline, "analyze_with_retry", analyze)
    return seconds


def start_pipeline(job):
    return asyncio.create_task(
        pipeline.run_pipeline(str(job.id), "/nonexistent", str(job.user_id))
    )


async def wait_for_status(job_id, status):
    for _ in range(200):
        if (await load_job(job_id)).status == status:
            return
        await asyncio.sleep(0.02)
    raise AssertionError(f"job never reached {status}")


async def count_analyses():
    async with async_session() as db:
        return (await db.execute(select(func.count()).select_from(Analysis))).scalar()


def client_for(user_id):
    async def current_user():
        async with async_session() as db:
            return await db.get(User, user_id)

    app.dependency_overrides[get_current_user] = current_user
    return httpx.AsyncClient(transport=httpx.ASGITransport(app=app), base_url="http://test")


@pytest.fixture(autouse=True)
def clear_overrides():
    yield
    app.dependency_overrides.clear()


def test_health_stays_fast_while_transcribing(run, slow_transcription):
    async def scenario():
        job = await make_job()
        async with client_for(job.user_id) as client:
            task = start_pipeline(job)
            await wait_for_status(job.id, "transcribing")
            worst = 0.0
            for _ in range(5):
                began = time.monotonic()
                await asyncio.sleep(0.05)
                assert (await client.get("/health")).status_code == 200
                worst = max(worst, time.monotonic() - began)
            await task
        assert worst < 0.5
        assert (await load_job(job.id)).status == "complete"
        assert await count_analyses() == 1

    run(scenario)


def test_job_cancelled_by_shutdown_is_marked_failed(run, slow_transcription):
    async def scenario():
        job = await make_job()
        async with lifespan(app):
            task = start_pipeline(job)
            await wait_for_status(job.id, "transcribing")
            task.cancel()  # what uvicorn does when the graceful timeout runs out
        saved = await load_job(job.id)
        assert (saved.status, saved.error) == ("failed", jobs.INTERRUPTED)

    run(scenario)


def test_abandoned_job_is_marked_failed_when_its_status_is_read(run):
    async def scenario():
        old = datetime.utcnow() - jobs.STALE_AFTER - timedelta(seconds=1)
        job = await make_job(status="transcribing", updated_at=old)
        async with client_for(job.user_id) as client:
            body = (await client.get(f"/status/{job.id}")).json()
        assert (body["status"], body["error"]) == ("failed", jobs.INTERRUPTED)

    run(scenario)


def test_startup_fails_abandoned_jobs_only(run):
    async def scenario():
        old = datetime.utcnow() - jobs.STALE_AFTER - timedelta(seconds=1)
        abandoned = await make_job(status="analyzing", updated_at=old)
        running = await make_job(status="analyzing")
        done = await make_job(status="complete", updated_at=old)
        deleted = await make_job(status="deleted", updated_at=old)
        async with lifespan(app):
            pass
        assert (await load_job(abandoned.id)).status == "failed"
        assert (await load_job(running.id)).status == "analyzing"
        assert (await load_job(done.id)).status == "complete"
        assert (await load_job(deleted.id)).status == "deleted"

    run(scenario)


def test_heartbeat_keeps_a_long_job_alive(run, slow_transcription, monkeypatch):
    monkeypatch.setattr(jobs, "HEARTBEAT_SECONDS", 0.1)
    monkeypatch.setattr(jobs, "STALE_AFTER", timedelta(seconds=0.6))

    async def scenario():
        job = await make_job()
        task = start_pipeline(job)
        await wait_for_status(job.id, "transcribing")
        await asyncio.sleep(1.0)  # longer than STALE_AFTER
        async with async_session() as db:
            await jobs.fail_stale_jobs(db)
        await task
        assert (await load_job(job.id)).status == "complete"

    run(scenario)


def test_delete_while_processing_is_not_overwritten(run, slow_transcription):
    async def scenario():
        job = await make_job()
        async with client_for(job.user_id) as client:
            task = start_pipeline(job)
            await wait_for_status(job.id, "transcribing")
            assert (await client.delete(f"/jobs/{job.id}")).status_code == 204
            await task
        saved = await load_job(job.id)
        assert (saved.status, saved.error) == ("deleted", None)
        assert await count_analyses() == 0

    run(scenario)


def test_pipeline_error_is_recorded(run, slow_transcription, monkeypatch):
    def broken(path, speakers):
        raise RuntimeError("Transcription failed: bad audio")

    monkeypatch.setattr(pipeline, "transcribe_and_diarize", broken)

    async def scenario():
        job = await make_job()
        with pytest.raises(RuntimeError):
            await start_pipeline(job)
        saved = await load_job(job.id)
        assert (saved.status, saved.error) == ("failed", "Transcription failed: bad audio")

    run(scenario)
