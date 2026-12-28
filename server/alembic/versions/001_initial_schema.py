"""Initial schema: users, jobs, analyses, principle_scores, refresh_tokens

The tables as they were before revision 002. Databases already at 002 or later
(including production) treat this as applied and never run it. Tables that
already exist are left alone, for databases that were never stamped.

Revision ID: 001
Revises:
Create Date: 2026-12-28
"""
from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

revision = '001'
down_revision = None
branch_labels = None
depends_on = None

UUID = postgresql.UUID(as_uuid=True)


def _id():
    return sa.Column('id', UUID, primary_key=True)


def _owner(column, target, **kw):
    return sa.Column(column, UUID, sa.ForeignKey(target, ondelete='CASCADE'), nullable=False, **kw)


def upgrade() -> None:
    existing = set(sa.inspect(op.get_bind()).get_table_names())

    if 'users' not in existing:
        op.create_table(
            'users', _id(),
            sa.Column('email', sa.String(), nullable=False),
            sa.Column('name', sa.String(), nullable=True),
            sa.Column('hashed_password', sa.Text(), nullable=True),
            sa.Column('is_admin', sa.Boolean(), nullable=False),
            sa.Column('created_at', sa.DateTime(), nullable=False),
        )
        op.create_index('ix_users_email', 'users', ['email'], unique=True)

    if 'jobs' not in existing:
        op.create_table(
            'jobs', _id(),
            _owner('user_id', 'users.id', index=True),
            sa.Column('status', sa.String(), nullable=False),
            sa.Column('error', sa.Text(), nullable=True),
            sa.Column('filename', sa.String(), nullable=True),
            sa.Column('created_at', sa.DateTime(), nullable=False),
            sa.Column('updated_at', sa.DateTime(), nullable=False),
        )

    if 'analyses' not in existing:
        op.create_table(
            'analyses', _id(),
            _owner('job_id', 'jobs.id', unique=True),
            _owner('user_id', 'users.id', index=True),
            sa.Column('duration_seconds', sa.Float(), nullable=False),
            sa.Column('overall_score', sa.Float(), nullable=False),
            sa.Column('teacher_talk_ratio', sa.Float(), nullable=False),
            sa.Column('dominant_speaker', sa.String(), nullable=False),
            sa.Column('summary', sa.Text(), nullable=False),
            sa.Column('created_at', sa.DateTime(), nullable=False),
        )

    if 'principle_scores' not in existing:
        op.create_table(
            'principle_scores', _id(),
            _owner('analysis_id', 'analyses.id', index=True),
            sa.Column('principle_number', sa.Integer(), nullable=False),
            sa.Column('principle_name', sa.String(), nullable=False),
            sa.Column('score', sa.Float(), nullable=False),
            sa.Column('evidence', postgresql.JSONB(), nullable=True),
            sa.Column('timestamp_start', sa.Float(), nullable=True),
            sa.Column('improvement', sa.Text(), nullable=False),
        )

    if 'refresh_tokens' not in existing:
        op.create_table(
            'refresh_tokens', _id(),
            _owner('user_id', 'users.id', index=True),
            sa.Column('token_hash', sa.String(), nullable=False, unique=True),
            sa.Column('expires_at', sa.DateTime(), nullable=False),
            sa.Column('revoked', sa.Boolean(), nullable=False),
            sa.Column('created_at', sa.DateTime(), nullable=False),
        )


def downgrade() -> None:
    # Deliberately keeps the tables: dropping them would delete every account and
    # analysis, and on older databases this revision did not create them.
    pass
