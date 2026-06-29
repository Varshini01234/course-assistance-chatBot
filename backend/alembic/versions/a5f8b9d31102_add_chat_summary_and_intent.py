"""add_chat_summary_and_intent

Revision ID: a5f8b9d31102
Revises: db3c8ab3a376
Create Date: 2026-06-21 10:45:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = 'a5f8b9d31102'
down_revision: Union[str, None] = 'db3c8ab3a376'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # Add nullable column last_summary to chat_sessions table
    op.add_column('chat_sessions', sa.Column('last_summary', sa.Text(), nullable=True))
    
    # Add nullable column intent to messages table
    op.add_column('messages', sa.Column('intent', sa.String(length=50), nullable=True))


def downgrade() -> None:
    op.drop_column('messages', 'intent')
    op.drop_column('chat_sessions', 'last_summary')
