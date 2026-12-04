"""settings for the company-wide Outlook add-in rollout

- addin_disable_outlook_signature: the add-in switches off an employee's own Outlook default
  signature, so only the Casterly signature appears (off until the add-in reaches everyone).
- addin_deployed_for_everyone: the add-in was installed for all employees by a Microsoft 365
  admin; setup emails and the setup page then say "automatic" instead of listing install steps.

Revision ID: 0009
Revises: 0008
Create Date: 2026-12-04

"""
from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

revision: str = "0009"
down_revision: Union[str, None] = "0008"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    with op.batch_alter_table("app_settings", schema=None) as batch_op:
        batch_op.add_column(sa.Column("addin_disable_outlook_signature", sa.Boolean(), nullable=False,
                                      server_default=sa.false()))
        batch_op.add_column(sa.Column("addin_deployed_for_everyone", sa.Boolean(), nullable=False,
                                      server_default=sa.false()))


def downgrade() -> None:
    with op.batch_alter_table("app_settings", schema=None) as batch_op:
        batch_op.drop_column("addin_deployed_for_everyone")
        batch_op.drop_column("addin_disable_outlook_signature")
