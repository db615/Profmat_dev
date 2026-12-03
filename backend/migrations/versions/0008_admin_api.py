"""Phase 5: administrator catalog, professor verification and home content."""

import sqlalchemy as sa
from alembic import op
from sqlalchemy import inspect
from sqlalchemy.dialects.mysql import DATETIME

revision = "0008_admin_api"
down_revision = "0007_cv_uploads"
branch_labels = None
depends_on = None

TIMESTAMP = sa.DateTime(timezone=True).with_variant(DATETIME(fsp=6), "mysql", "mariadb")


def _columns(table: str) -> set[str]:
    inspector = inspect(op.get_bind())
    if table not in inspector.get_table_names():
        return set()
    return {column["name"] for column in inspector.get_columns(table)}


def _tables() -> set[str]:
    return set(inspect(op.get_bind()).get_table_names())


def upgrade() -> None:
    columns = _columns("professors")
    if "is_verified" not in columns:
        op.add_column(
            "professors",
            sa.Column("is_verified", sa.Boolean(), nullable=False, server_default=sa.text("0")),
        )
    if "is_visible" not in columns:
        op.add_column(
            "professors",
            sa.Column("is_visible", sa.Boolean(), nullable=False, server_default=sa.text("1")),
        )
    if "archived_at" not in columns:
        op.add_column("professors", sa.Column("archived_at", TIMESTAMP))

    columns = _columns("news")
    if "category" not in columns:
        op.add_column("news", sa.Column("category", sa.String(100)))
    if "is_published" not in columns:
        op.add_column(
            "news",
            sa.Column("is_published", sa.Boolean(), nullable=False, server_default=sa.text("1")),
        )

    columns = _columns("university_advertisements")
    if "clicks" not in columns:
        op.add_column(
            "university_advertisements",
            sa.Column("clicks", sa.Integer(), nullable=False, server_default=sa.text("0")),
        )
    if "is_active" not in columns:
        op.add_column(
            "university_advertisements",
            sa.Column("is_active", sa.Boolean(), nullable=False, server_default=sa.text("1")),
        )

    existing = _tables()
    if "professor_research_interests" not in existing:
        op.create_table(
            "professor_research_interests",
            sa.Column("id", sa.Uuid(), primary_key=True),
            sa.Column(
                "professor_id",
                sa.Uuid(),
                sa.ForeignKey("professors.id", ondelete="CASCADE"),
                nullable=False,
            ),
            sa.Column("name", sa.String(200), nullable=False),
            sa.Column("created_at", TIMESTAMP, nullable=False),
            sa.UniqueConstraint("professor_id", "name", name="uq_professor_research_interests"),
        )
        op.create_index(
            "ix_professor_research_interests_professor_id",
            "professor_research_interests",
            ["professor_id"],
        )

    if "professor_publications" not in existing:
        op.create_table(
            "professor_publications",
            sa.Column("id", sa.Uuid(), primary_key=True),
            sa.Column(
                "professor_id",
                sa.Uuid(),
                sa.ForeignKey("professors.id", ondelete="CASCADE"),
                nullable=False,
            ),
            sa.Column("title", sa.String(500), nullable=False),
            sa.Column("venue", sa.String(300)),
            sa.Column("year", sa.Integer()),
            sa.Column("url", sa.String(1000)),
            sa.Column("doi", sa.String(200)),
            sa.Column("status", sa.String(50)),
            sa.Column("created_at", TIMESTAMP, nullable=False),
        )
        op.create_index(
            "ix_professor_publications_professor_id",
            "professor_publications",
            ["professor_id"],
        )

    if "important_information" not in existing:
        op.create_table(
            "important_information",
            sa.Column("id", sa.Uuid(), primary_key=True),
            sa.Column("title", sa.String(500), nullable=False),
            sa.Column("content", sa.Text()),
            sa.Column("category", sa.String(100)),
            sa.Column("published_at", TIMESTAMP),
            sa.Column("expires_at", TIMESTAMP),
            sa.Column("is_active", sa.Boolean(), nullable=False, server_default=sa.text("1")),
            sa.Column("created_at", TIMESTAMP, nullable=False),
        )

    if "featured_opportunities" not in existing:
        op.create_table(
            "featured_opportunities",
            sa.Column("id", sa.Uuid(), primary_key=True),
            sa.Column(
                "university_id",
                sa.Uuid(),
                sa.ForeignKey("universities.id", ondelete="SET NULL"),
            ),
            sa.Column(
                "funding_id",
                sa.Uuid(),
                sa.ForeignKey("fundings.id", ondelete="SET NULL"),
            ),
            sa.Column("title", sa.String(500), nullable=False),
            sa.Column("description", sa.Text()),
            sa.Column("target_url", sa.String(1000)),
            sa.Column("clicks", sa.Integer(), nullable=False, server_default=sa.text("0")),
            sa.Column("is_active", sa.Boolean(), nullable=False, server_default=sa.text("1")),
            sa.Column("start_date", sa.Date()),
            sa.Column("end_date", sa.Date()),
            sa.Column("created_at", TIMESTAMP, nullable=False),
        )
        op.create_index(
            "ix_featured_opportunities_university_id",
            "featured_opportunities",
            ["university_id"],
        )
        op.create_index(
            "ix_featured_opportunities_funding_id",
            "featured_opportunities",
            ["funding_id"],
        )


def downgrade() -> None:
    existing = _tables()
    for table in ("featured_opportunities", "important_information", "professor_publications"):
        if table in existing:
            op.drop_table(table)
    if "professor_research_interests" in existing:
        op.drop_table("professor_research_interests")

    columns = _columns("university_advertisements")
    for name in ("is_active", "clicks"):
        if name in columns:
            op.drop_column("university_advertisements", name)

    columns = _columns("news")
    for name in ("is_published", "category"):
        if name in columns:
            op.drop_column("news", name)

    columns = _columns("professors")
    for name in ("archived_at", "is_visible", "is_verified"):
        if name in columns:
            op.drop_column("professors", name)
