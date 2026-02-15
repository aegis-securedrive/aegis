"""add_deferred_deletion_trigger

Revision ID: c96d8c1cf7ec
Revises: 9b34d0071ee0
Create Date: 2026-02-14 23:17:37.745671

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from pathlib import Path


# revision identifiers, used by Alembic.
revision: str = 'c96d8c1cf7ec'
down_revision: Union[str, Sequence[str], None] = '9b34d0071ee0'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade():
    sql_path = Path(__file__).parent.parent.parent / "app/models/scripts/deferred_deletion.sql"
    with open(sql_path) as f:
        op.execute(sa.text(f.read()))
    op.drop_constraint(op.f('user_folders_parent_id_fkey'), 'user_folders', type_='foreignkey')
    op.create_foreign_key(None, 'user_folders', 'folders', ['parent_id'], ['id'], ondelete='CASCADE')


def downgrade():
    op.execute("DROP TRIGGER IF EXISTS trigger_delete_folder_file ON folder_files")
    op.execute("DROP FUNCTION IF EXISTS handle_deferred_deletion()")
    op.drop_table('pending_deletions')
    op.drop_constraint(None, 'user_folders', type_='foreignkey')
    op.create_foreign_key(op.f('user_folders_parent_id_fkey'), 'user_folders', 'user_folders', ['parent_id'], ['id'], ondelete='CASCADE')
