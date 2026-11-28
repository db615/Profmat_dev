"""Phase 2b: profile degrees, test scores, research experiences and publications."""

import sqlalchemy as sa
from alembic import op
from sqlalchemy import inspect

revision = "0005_profile_deep_crud"
down_revision = "0004_phase2b"
branch_labels = None
depends_on = None


def _user_foreign_key() -> sa.ForeignKey:
    return sa.ForeignKey("users.id", ondelete="CASCADE")


def upgrade() -> None:
    existing = set(inspect(op.get_bind()).get_table_names())

    if "academic_degrees" not in existing:
        op.create_table(
            "academic_degrees",
            sa.Column("id", sa.Uuid(), primary_key=True),
            sa.Column("user_id", sa.Uuid(), _user_foreign_key(), nullable=False),
            sa.Column("degree_level", sa.String(100), nullable=False),
            sa.Column("field_of_study", sa.String(200)),
            sa.Column("institution", sa.String(300)),
            sa.Column("start_year", sa.Integer()),
            sa.Column("end_year", sa.Integer()),
            sa.Column("gpa", sa.String(50)),
            sa.Column("is_current", sa.Boolean(), nullable=False),
        )
        op.create_index("ix_academic_degrees_user_id", "academic_degrees", ["user_id"])

    if "test_scores" not in existing:
        op.create_table(
            "test_scores",
            sa.Column("id", sa.Uuid(), primary_key=True),
            sa.Column("user_id", sa.Uuid(), _user_foreign_key(), nullable=False),
            sa.Column("test_type", sa.String(50), nullable=False),
            sa.Column("score", sa.String(50)),
            sa.Column("test_date", sa.Date()),
            sa.Column("notes", sa.Text()),
        )
        op.create_index("ix_test_scores_user_id", "test_scores", ["user_id"])

    if "research_experiences" not in existing:
        op.create_table(
            "research_experiences",
            sa.Column("id", sa.Uuid(), primary_key=True),
            sa.Column("user_id", sa.Uuid(), _user_foreign_key(), nullable=False),
            sa.Column("title", sa.String(300), nullable=False),
            sa.Column("organization", sa.String(300)),
            sa.Column("description", sa.Text()),
            sa.Column("start_date", sa.Date()),
            sa.Column("end_date", sa.Date()),
            sa.Column("is_current", sa.Boolean(), nullable=False),
        )
        op.create_index("ix_research_experiences_user_id", "research_experiences", ["user_id"])

    if "research_publications" not in existing:
        op.create_table(
            "research_publications",
            sa.Column("id", sa.Uuid(), primary_key=True),
            sa.Column("user_id", sa.Uuid(), _user_foreign_key(), nullable=False),
            sa.Column("title", sa.String(500), nullable=False),
            sa.Column("venue", sa.String(300)),
            sa.Column("year", sa.Integer()),
            sa.Column("url", sa.String(1000)),
            sa.Column("doi", sa.String(200)),
            sa.Column("status", sa.String(50)),
        )
        op.create_index("ix_research_publications_user_id", "research_publications", ["user_id"])


def downgrade() -> None:
    existing = set(inspect(op.get_bind()).get_table_names())
    for table in (
        "research_publications",
        "research_experiences",
        "test_scores",
        "academic_degrees",
    ):
        if table in existing:
            op.drop_table(table)
