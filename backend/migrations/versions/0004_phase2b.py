"""Phase 2b: application notes and archive timestamp."""

import sqlalchemy as sa
from alembic import op
from sqlalchemy import inspect
from sqlalchemy.dialects.mysql import DATETIME

revision = "0004_phase2b"
down_revision = "0003_profmat_schema"
branch_labels = None
depends_on = None

TIMESTAMP = sa.DateTime(timezone=True).with_variant(DATETIME(fsp=6), "mysql", "mariadb")


def upgrade() -> None:
    inspector = inspect(op.get_bind())
    columns = {column["name"] for column in inspector.get_columns("university_applications")}
    if "archived_at" not in columns:
        op.add_column(
            "university_applications",
            sa.Column("archived_at", TIMESTAMP),
        )

    if "application_notes" not in inspector.get_table_names():
        op.create_table(
            "application_notes",
            sa.Column("id", sa.Uuid(), primary_key=True),
            sa.Column(
                "university_application_id",
                sa.Uuid(),
                sa.ForeignKey("university_applications.id", ondelete="CASCADE"),
                nullable=False,
            ),
            sa.Column("body", sa.Text(), nullable=False),
            sa.Column("created_at", TIMESTAMP, nullable=False),
            sa.Column("updated_at", TIMESTAMP, nullable=False),
        )
        op.create_index(
            "ix_application_notes_university_application_id",
            "application_notes",
            ["university_application_id"],
        )


def downgrade() -> None:
    inspector = inspect(op.get_bind())
    if "application_notes" in inspector.get_table_names():
        op.drop_table("application_notes")
    columns = {column["name"] for column in inspector.get_columns("university_applications")}
    if "archived_at" in columns:
        op.drop_column("university_applications", "archived_at")
