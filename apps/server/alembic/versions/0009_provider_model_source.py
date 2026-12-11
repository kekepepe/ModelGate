"""V3.7 Provider/Model source column: distinguish 'seed' vs 'user' rows.

Revision ID: 0009_provider_model_source
Revises: 0008_conversation_summary
Create Date: 2026-06-16
"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "0009_provider_model_source"
down_revision: str | None = "0008_conversation_summary"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.add_column(
        "providers",
        sa.Column("source", sa.String(), nullable=False, server_default="seed"),
    )
    op.add_column(
        "models",
        sa.Column("source", sa.String(), nullable=False, server_default="seed"),
    )
    # Backfill: every existing row was loaded from configs/*.json — mark as 'seed'.
    op.execute("UPDATE providers SET source = 'seed' WHERE source IS NULL OR source = ''")
    op.execute("UPDATE models SET source = 'seed' WHERE source IS NULL OR source = ''")
    op.create_index("idx_providers_source", "providers", ["source"])
    op.create_index("idx_models_source", "models", ["source"])


def downgrade() -> None:
    op.drop_index("idx_models_source", table_name="models")
    op.drop_index("idx_providers_source", table_name="providers")
    op.drop_column("models", "source")
    op.drop_column("providers", "source")
