"""Add refresh_tokens.replaced_by (BE-03 refresh race).

Revision ID: b7e3c1d9a4f2
Revises: 1e0ebc1aa098
Create Date: 2026-12-31 12:00:00

At refresh, the old token's row now keeps the jti of the token it was swapped for. When the
same old token comes again a few seconds later (a reload or a second tab sent it before the
page that sent it first had read its answer), the server can give back that same new token
instead of 401 (auth/service.py, refresh).

Empty for every row made before: those tokens were swapped long ago, or not at all.
"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "b7e3c1d9a4f2"
down_revision: str | None = "1e0ebc1aa098"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.add_column("refresh_tokens", sa.Column("replaced_by", sa.String(length=64)))


def downgrade() -> None:
    op.drop_column("refresh_tokens", "replaced_by")
