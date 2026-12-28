import psycopg2
from alembic.autogenerate import compare_metadata
from alembic.migration import MigrationContext
from sqlalchemy import create_engine

from app.models import Base
from conftest import alembic


def _query(url, sql):
    conn = psycopg2.connect(url)
    with conn, conn.cursor() as cur:
        cur.execute(sql)
        rows = cur.fetchall() if cur.description else None
    conn.close()
    return rows


def test_empty_database_sets_up_with_every_table_and_column(make_database):
    url = make_database()

    result = alembic(url, "upgrade", "head")

    assert result.returncode == 0, result.stderr
    engine = create_engine(url)
    with engine.connect() as conn:
        diff = compare_metadata(MigrationContext.configure(conn), Base.metadata)
    engine.dispose()
    missing = [d for d in diff if isinstance(d, tuple) and d[0] in ("add_table", "add_column")]
    assert missing == []


def test_asyncpg_style_url_also_works(make_database):
    url = make_database().replace("postgresql://", "postgresql+asyncpg://")

    result = alembic(url, "upgrade", "head")

    assert result.returncode == 0, result.stderr


def test_upgrade_leaves_a_database_already_at_head_untouched(make_database):
    """The production case: already migrated, holding data."""
    url = make_database()
    assert alembic(url, "upgrade", "head").returncode == 0
    _query(url, """
        INSERT INTO users (id, email, is_admin, email_verified, onboarding_completed, created_at)
        VALUES (gen_random_uuid(), 'a@example.com', false, false, false, now())
    """)

    result = alembic(url, "upgrade", "head")

    assert result.returncode == 0, result.stderr
    assert "Running upgrade" not in result.stderr
    assert _query(url, "SELECT email, email_verified FROM users") == [("a@example.com", False)]


def test_unversioned_database_built_by_create_all_keeps_its_data(make_database):
    """A database with current tables but no alembic_version must not be rewritten."""
    url = make_database()
    engine = create_engine(url)
    Base.metadata.create_all(engine)
    engine.dispose()
    _query(url, """
        WITH u AS (
            INSERT INTO users (id, email, is_admin, email_verified, onboarding_completed, created_at)
            VALUES (gen_random_uuid(), 'a@example.com', false, true, true, now()) RETURNING id
        ), j AS (
            INSERT INTO jobs (id, user_id, status, created_at, updated_at)
            SELECT gen_random_uuid(), id, 'complete', now(), now() FROM u RETURNING id, user_id
        ), a AS (
            INSERT INTO analyses (id, job_id, user_id, framework_id, duration_seconds, overall_score,
                                  teacher_talk_ratio, dominant_speaker, summary, created_at)
            SELECT gen_random_uuid(), id, user_id, 'meeting', 1, 1, 1, 'A', 's', now() FROM j RETURNING id
        )
        INSERT INTO principle_scores (id, analysis_id, principle_number, principle_name, score, evidence, improvement)
        SELECT gen_random_uuid(), id, 1, 'p', 1,
               '[{"text": "hello", "timestamp": 3, "speaker": "B", "note": "n"}]'::jsonb, 'i' FROM a
    """)

    result = alembic(url, "upgrade", "head")

    assert result.returncode == 0, result.stderr
    assert _query(url, "SELECT evidence FROM principle_scores")[0][0] == [
        {"text": "hello", "timestamp": 3, "speaker": "B", "note": "n"}
    ]
