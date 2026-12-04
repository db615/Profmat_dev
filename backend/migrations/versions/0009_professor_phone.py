"""Phase 5: professor contact phone number."""

import sqlalchemy as sa
from alembic import op
from sqlalchemy import inspect

revision = "0009_professor_phone"
down_revision = "0008_admin_api"
branch_labels = None
depends_on = None


def _columns(table: str) -> set[str]:
    inspector = inspect(op.get_bind())
    if table not in inspector.get_table_names():
        return set()
    return {column["name"] for column in inspector.get_columns(table)}


def upgrade() -> None:
    if "phone" not in _columns("professors"):
        op.add_column("professors", sa.Column("phone", sa.String(60)))


def downgrade() -> None:
    if "phone" in _columns("professors"):
        op.drop_column("professors", "phone")
