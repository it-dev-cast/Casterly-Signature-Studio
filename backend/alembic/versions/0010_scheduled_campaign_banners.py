"""scheduled campaign banners

A banner with a start / end date (e.g. a festival) can be published ahead of time without
replacing the everyday banner: inside its window it is shown instead, and the everyday
banner comes back when it ends. Only one banner WITHOUT dates may be published at a time.

Revision ID: 0010
Revises: 0009
Create Date: 2026-12-08

"""
from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

revision: str = "0010"
down_revision: Union[str, None] = "0009"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None

_STANDING = "status = 'PUBLISHED' AND start_date IS NULL AND end_date IS NULL"
_PUBLISHED = "status = 'PUBLISHED'"


def upgrade() -> None:
    with op.batch_alter_table("banners", schema=None) as batch_op:
        batch_op.drop_index("uq_banners_single_published", sqlite_where=sa.text(_PUBLISHED), postgresql_where=sa.text(_PUBLISHED))
        batch_op.create_index(
            "uq_banners_single_standing", ["status"], unique=True,
            sqlite_where=sa.text(_STANDING), postgresql_where=sa.text(_STANDING),
        )


def downgrade() -> None:
    # Going back allows one published banner only: keep the newest, return the others to draft.
    op.execute(
        "UPDATE banners SET status = 'DRAFT' WHERE status = 'PUBLISHED' AND id NOT IN ("
        "SELECT id FROM (SELECT id FROM banners WHERE status = 'PUBLISHED' "
        "ORDER BY published_at DESC NULLS LAST, id DESC LIMIT 1) AS keep)"
    )
    with op.batch_alter_table("banners", schema=None) as batch_op:
        batch_op.drop_index("uq_banners_single_standing", sqlite_where=sa.text(_STANDING), postgresql_where=sa.text(_STANDING))
        batch_op.create_index(
            "uq_banners_single_published", ["status"], unique=True,
            sqlite_where=sa.text(_PUBLISHED), postgresql_where=sa.text(_PUBLISHED),
        )
