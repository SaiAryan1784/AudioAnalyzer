import asyncio
import uuid
from types import SimpleNamespace

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import select, text

import app.email
import app.jobs as jobs
import app.pipeline as pipeline
import app.routes as routes
from app.database import async_session, engine
from app.main import app as api
from app.models import Analysis, DimensionScore, Job, User


@pytest.fixture
def sent(monkeypatch):
    """Capture verification links and background pipeline runs instead of calling out."""
    box = SimpleNamespace(emails=[], pipelines=[])

    async def fake_email(to, url):
        box.emails.append((to, url))

    async def fake_pipeline(*args):
        box.pipelines.append(args)

    monkeypatch.setattr(app.email, "send_verification_email", fake_email)
    monkeypatch.setattr(routes, "run_pipeline", fake_pipeline)
    return box


@pytest.fixture
def client(app_database, sent):
    with TestClient(api) as c:
        yield c
        c.portal.call(engine.dispose)


def signup(client, verified=False):
    body = {"email": f"{uuid.uuid4().hex}@example.com", "name": "n", "password": "password123"}
    data = client.post("/auth/signup", json=body).json()
    user_id = uuid.UUID(data["user"]["id"])
    if verified:
        client.portal.call(set_verified, user_id)
    return SimpleNamespace(id=user_id, email=body["email"],
                           headers={"Authorization": f"Bearer {data['access_token']}"})


async def set_verified(user_id):
    async with async_session() as db:
        (await db.get(User, user_id)).email_verified = True
        await db.commit()


async def age_tokens():
    async with async_session() as db:
        await db.execute(text("UPDATE email_verification_tokens SET created_at = now() - interval '1 day'"))
        await db.commit()


async def add_job(user_id, status="complete"):
    async with async_session() as db:
        job = Job(user_id=user_id, status=status, filename="private-name.mp3")
        db.add(job)
        await db.flush()
        if status == "complete":
            analysis = Analysis(job_id=job.id, user_id=user_id, duration_seconds=1, overall_score=1,
                                teacher_talk_ratio=1, dominant_speaker="A", summary="s")
            db.add(analysis)
            await db.flush()
            db.add(DimensionScore(analysis_id=analysis.id, principle_number=1, principle_name="p",
                                  score=1, evidence=[], improvement="i"))
        await db.commit()
        return job.id


async def count(sql, **params):
    async with async_session() as db:
        return (await db.execute(text(sql), params)).scalar()


async def job_row(job_id):
    async with async_session() as db:
        return (await db.execute(select(Job).where(Job.id == job_id))).scalar_one_or_none()


def upload(client, user):
    return client.post("/analyze", headers=user.headers, files={"file": ("a.mp3", b"x")})


# ─── Verified email required ─────────────────────────────────────────────────────

def test_unverified_account_cannot_upload(client, sent):
    user = signup(client)

    res = upload(client, user)

    assert res.status_code == 403
    assert "verify your email" in res.json()["detail"].lower()
    assert sent.pipelines == []
    assert client.portal.call(lambda: count("SELECT count(*) FROM jobs WHERE user_id = :u", u=user.id)) == 0


def test_verified_account_can_upload(client, sent):
    res = upload(client, signup(client, verified=True))

    assert res.status_code == 200
    assert len(sent.pipelines) == 1


def test_resend_sends_a_working_link_but_not_twice_in_a_minute(client, sent):
    user = signup(client)
    client.portal.call(age_tokens)

    first = client.post("/auth/resend-verification", headers=user.headers)
    second = client.post("/auth/resend-verification", headers=user.headers)

    assert first.status_code == 202
    assert second.status_code == 429
    to, url = sent.emails[-1]
    assert to == user.email
    assert len(sent.emails) == 2  # signup + one resend
    assert client.get("/auth/verify-email", params={"token": url.split("token=")[1]}).status_code == 200
    assert upload(client, user).status_code == 200


def test_google_sign_in_verifies_an_unverified_account(client, monkeypatch):
    import app.auth as auth
    user = signup(client)
    monkeypatch.setattr(auth.settings, "GOOGLE_CLIENT_ID", "id")
    monkeypatch.setattr(auth.google_id_token, "verify_oauth2_token",
                        lambda *a, **k: {"email": user.email, "email_verified": True})

    res = client.post("/auth/google", json={"id_token": "t"})

    assert res.json()["user"]["email_verified"] is True


# ─── Deletion ────────────────────────────────────────────────────────────────────

def test_deleting_a_finished_analysis_removes_it(client):
    user = signup(client, verified=True)
    job_id = client.portal.call(add_job, user.id)

    res = client.delete(f"/jobs/{job_id}", headers=user.headers)

    assert res.status_code == 204
    assert client.get("/history", headers=user.headers).json() == []
    assert client.get(f"/results/{job_id}", headers=user.headers).status_code == 404
    assert client.get(f"/status/{job_id}", headers=user.headers).status_code == 404
    assert client.delete(f"/jobs/{job_id}", headers=user.headers).status_code == 404
    for sql in ("SELECT count(*) FROM analyses WHERE job_id = :j",
                "SELECT count(*) FROM principle_scores p JOIN analyses a ON a.id = p.analysis_id WHERE a.job_id = :j",
                "SELECT count(filename) FROM jobs WHERE id = :j"):
        assert client.portal.call(lambda: count(sql, j=job_id)) == 0


def test_deleting_does_not_give_the_upload_back(client):
    user = signup(client, verified=True)
    for _ in range(3):
        job_id = client.portal.call(add_job, user.id)
        assert client.delete(f"/jobs/{job_id}", headers=user.headers).status_code == 204

    res = upload(client, user)

    assert res.status_code == 429
    assert client.get("/quota", headers=user.headers).json()["used"] == 3


def test_cancelling_a_running_job_does_not_give_the_upload_back(client):
    user = signup(client, verified=True)
    job_id = client.portal.call(add_job, user.id, "transcribing")

    assert client.delete(f"/jobs/{job_id}", headers=user.headers).status_code == 204

    assert client.get("/quota", headers=user.headers).json()["used"] == 1


def test_deleting_a_failed_job_removes_the_row(client):
    user = signup(client, verified=True)
    job_id = client.portal.call(add_job, user.id, "failed")

    assert client.delete(f"/jobs/{job_id}", headers=user.headers).status_code == 204

    assert client.portal.call(job_row, job_id) is None


def test_cannot_delete_someone_elses_analysis(client):
    owner, other = signup(client, verified=True), signup(client, verified=True)
    job_id = client.portal.call(add_job, owner.id)

    assert client.delete(f"/jobs/{job_id}", headers=other.headers).status_code == 404

    assert len(client.get("/history", headers=owner.headers).json()) == 1


def test_deleting_removes_any_audio_still_on_disk(client):
    user = signup(client, verified=True)
    job_id = client.portal.call(add_job, user.id, "transcribing")
    paths = [f"/tmp/{job_id}_raw.wav", f"/tmp/{job_id}.mp3"]
    for path in paths:
        open(path, "wb").close()

    client.delete(f"/jobs/{job_id}", headers=user.headers)

    import os
    assert [p for p in paths if os.path.exists(p)] == []


# ─── Pipeline ────────────────────────────────────────────────────────────────────

def fake_stages(monkeypatch, during_analysis):
    dim = SimpleNamespace(dimension_number=1, dimension_name="p", score=1.0, evidence=[],
                          improvement_suggestion="i")
    result = SimpleNamespace(overall_score=1.0, teacher_talk_ratio=1.0, dominant_speaker="A",
                             summary="s", dimensions=[dim])

    async def analyze(*_):
        await during_analysis()
        return result

    monkeypatch.setattr(pipeline, "validate_and_compress", lambda *_: {"duration_seconds": 1.0})
    monkeypatch.setattr(pipeline, "transcribe_and_diarize", lambda *_: [])
    monkeypatch.setattr(pipeline, "analyze_with_retry", analyze)


def test_pipeline_saves_a_normal_job(client, monkeypatch):
    user = signup(client, verified=True)
    job_id = client.portal.call(add_job, user.id, "pending")

    async def nothing():
        pass

    fake_stages(monkeypatch, nothing)
    client.portal.call(pipeline.run_pipeline, str(job_id), "/tmp/none", str(user.id))

    assert client.get(f"/results/{job_id}", headers=user.headers).status_code == 200


@pytest.mark.parametrize("fails", [False, True])
def test_job_deleted_while_processing_stays_deleted(client, monkeypatch, fails):
    user = signup(client, verified=True)
    job_id = client.portal.call(add_job, user.id, "pending")

    async def delete_midway():
        res = await asyncio.to_thread(client.delete, f"/jobs/{job_id}", headers=user.headers)
        assert res.status_code == 204
        if fails:
            raise RuntimeError("boom")

    fake_stages(monkeypatch, delete_midway)

    async def run():
        try:
            await pipeline.run_pipeline(str(job_id), "/tmp/none", str(user.id))
        except RuntimeError:
            pass

    asyncio.run(_on_fresh_pool(run, client))

    assert client.get("/history", headers=user.headers).json() == []
    assert client.portal.call(job_row, job_id).status == "deleted"


async def _on_fresh_pool(fn, client):
    """Run the pipeline outside the server's event loop, with its own connections."""
    from sqlalchemy.ext.asyncio import async_sessionmaker, create_async_engine
    own = create_async_engine(str(engine.url.render_as_string(hide_password=False)))
    original = pipeline.async_session
    pipeline.async_session = jobs.async_session = async_sessionmaker(own, expire_on_commit=False)
    try:
        await fn()
    finally:
        pipeline.async_session = jobs.async_session = original
        await own.dispose()


def test_transcript_and_audio_are_removed_from_assemblyai(monkeypatch, tmp_path):
    audio = tmp_path / "a.mp3"
    audio.write_bytes(b"x")
    deleted = []
    transcript = SimpleNamespace(id="t1", status="completed", error=None,
                                 utterances=[SimpleNamespace(start=0, end=1000, speaker="A", text="hi")])
    monkeypatch.setattr(pipeline.aai, "Transcriber",
                        lambda: SimpleNamespace(transcribe=lambda *_: transcript))
    monkeypatch.setattr(pipeline.aai.Transcript, "delete_by_id", deleted.append)

    segments = pipeline.transcribe_and_diarize(str(audio))

    assert deleted == ["t1"]
    assert segments[0]["text"] == "hi"
