"""Phase 3: saved professors."""

import sqlalchemy as sa
from alembic import op
from sqlalchemy import inspect
from sqlalchemy.dialects.mysql import DATETIME

revision = "0006_saved_professors"
down_revision = "0005_profile_deep_crud"
branch_labels = None
depends_on = None

TIMESTAMP = sa.DateTime(timezone=True).with_variant(DATETIME(fsp=6), "mysql", "mariadb")


def upgrade() -> None:
    inspector = inspect(op.get_bind())
    if "saved_professors" in inspector.get_table_names():
        return
    op.create_table(
        "saved_professors",
        sa.Column("id", sa.Uuid(), primary_key=True),
        sa.Column(
            "user_id",
            sa.Uuid(),
            sa.ForeignKey("users.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column(
            "professor_id",
            sa.Uuid(),
            sa.ForeignKey("professors.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column("note", sa.Text()),
        sa.Column("created_at", TIMESTAMP, nullable=False),
        sa.UniqueConstraint("user_id", "professor_id", name="uq_saved_professors_user_professor"),
    )
    op.create_index("ix_saved_professors_user_id", "saved_professors", ["user_id"])
    op.create_index("ix_saved_professors_professor_id", "saved_professors", ["professor_id"])


def downgrade() -> None:
    if "saved_professors" in inspect(op.get_bind()).get_table_names():
        op.drop_table("saved_professors")
