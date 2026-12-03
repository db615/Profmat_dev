"""Phase 4: CV upload and parsed profile metadata."""

import sqlalchemy as sa
from alembic import op
from sqlalchemy import inspect

revision = "0007_cv_uploads"
down_revision = "0006_saved_professors"
branch_labels = None
depends_on = None

COLUMNS = (
    ("original_filename", sa.String(300)),
    ("content_type", sa.String(150)),
    ("size_bytes", sa.Integer()),
    ("storage_key", sa.String(500)),
    ("parse_status", sa.String(50)),
    ("parser_version", sa.String(50)),
    ("parsed_data", sa.JSON()),
    ("text_content", sa.Text()),
)


def _column_names() -> set[str]:
    return {column["name"] for column in inspect(op.get_bind()).get_columns("cvs")}


def upgrade() -> None:
    columns = _column_names()
    for name, column_type in COLUMNS:
        if name not in columns:
            op.add_column("cvs", sa.Column(name, column_type))


def downgrade() -> None:
    columns = _column_names()
    for name, _ in reversed(COLUMNS):
        if name in columns:
            op.drop_column("cvs", name)
