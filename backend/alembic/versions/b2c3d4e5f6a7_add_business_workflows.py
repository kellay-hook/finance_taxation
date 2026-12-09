"""add work orders, doc intake and compliance tasks

Revision ID: b2c3d4e5f6a7
Revises: a1b2c3d4e5f6
Create Date: 2026-12-05 19:00:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

revision: str = 'b2c3d4e5f6a7'
down_revision: Union[str, None] = 'a1b2c3d4e5f6'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        'work_orders',
        sa.Column('id', sa.String(length=36), nullable=False),
        sa.Column('tenant_id', sa.String(length=36), nullable=False),
        sa.Column('contract_id', sa.String(length=36), nullable=True),
        sa.Column('client_id', sa.String(length=36), nullable=False),
        sa.Column('client_name', sa.String(length=160), nullable=False),
        sa.Column('no', sa.String(length=40), nullable=False),
        sa.Column('project', sa.String(length=160), nullable=False),
        sa.Column('step', sa.String(length=80), nullable=False),
        sa.Column('progress', sa.Integer(), nullable=False),
        sa.Column('owner', sa.String(length=40), nullable=False),
        sa.Column('type', sa.String(length=20), nullable=False),
        sa.Column('status', sa.String(length=20), nullable=False),
        sa.Column('due_date', sa.Date(), nullable=True),
        sa.Column('note', sa.Text(), nullable=False),
        sa.Column('created_at', sa.DateTime(timezone=True), nullable=False),
        sa.Column('updated_at', sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(['client_id'], ['clients.id']),
        sa.ForeignKeyConstraint(['contract_id'], ['contracts.id']),
        sa.ForeignKeyConstraint(['tenant_id'], ['tenants.id']),
        sa.PrimaryKeyConstraint('id'),
    )
    with op.batch_alter_table('work_orders', schema=None) as batch_op:
        batch_op.create_index(batch_op.f('ix_work_orders_client_id'), ['client_id'], unique=False)
        batch_op.create_index(batch_op.f('ix_work_orders_contract_id'), ['contract_id'], unique=False)
        batch_op.create_index(batch_op.f('ix_work_orders_tenant_id'), ['tenant_id'], unique=False)

    op.create_table(
        'doc_intake_batches',
        sa.Column('id', sa.String(length=36), nullable=False),
        sa.Column('tenant_id', sa.String(length=36), nullable=False),
        sa.Column('client_id', sa.String(length=36), nullable=False),
        sa.Column('client_name', sa.String(length=160), nullable=False),
        sa.Column('batch_no', sa.String(length=40), nullable=False),
        sa.Column('method', sa.String(length=20), nullable=False),
        sa.Column('count', sa.Integer(), nullable=False),
        sa.Column('handler', sa.String(length=40), nullable=False),
        sa.Column('status', sa.String(length=20), nullable=False),
        sa.Column('received_at', sa.Date(), nullable=False),
        sa.Column('note', sa.Text(), nullable=False),
        sa.Column('created_at', sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(['client_id'], ['clients.id']),
        sa.ForeignKeyConstraint(['tenant_id'], ['tenants.id']),
        sa.PrimaryKeyConstraint('id'),
    )
    with op.batch_alter_table('doc_intake_batches', schema=None) as batch_op:
        batch_op.create_index(batch_op.f('ix_doc_intake_batches_client_id'), ['client_id'], unique=False)
        batch_op.create_index(batch_op.f('ix_doc_intake_batches_tenant_id'), ['tenant_id'], unique=False)

    op.create_table(
        'compliance_tasks',
        sa.Column('id', sa.String(length=36), nullable=False),
        sa.Column('tenant_id', sa.String(length=36), nullable=False),
        sa.Column('client_id', sa.String(length=36), nullable=False),
        sa.Column('client_name', sa.String(length=160), nullable=False),
        sa.Column('type', sa.String(length=30), nullable=False),
        sa.Column('year', sa.Integer(), nullable=False),
        sa.Column('status', sa.String(length=20), nullable=False),
        sa.Column('assignee', sa.String(length=40), nullable=False),
        sa.Column('deadline', sa.Date(), nullable=True),
        sa.Column('receipt_no', sa.String(length=80), nullable=True),
        sa.Column('note', sa.Text(), nullable=False),
        sa.Column('created_at', sa.DateTime(timezone=True), nullable=False),
        sa.Column('updated_at', sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(['client_id'], ['clients.id']),
        sa.ForeignKeyConstraint(['tenant_id'], ['tenants.id']),
        sa.PrimaryKeyConstraint('id'),
        sa.UniqueConstraint('tenant_id', 'client_id', 'type', 'year', name='uq_compliance_task'),
    )
    with op.batch_alter_table('compliance_tasks', schema=None) as batch_op:
        batch_op.create_index(batch_op.f('ix_compliance_tasks_client_id'), ['client_id'], unique=False)
        batch_op.create_index(batch_op.f('ix_compliance_tasks_tenant_id'), ['tenant_id'], unique=False)


def downgrade() -> None:
    with op.batch_alter_table('compliance_tasks', schema=None) as batch_op:
        batch_op.drop_index(batch_op.f('ix_compliance_tasks_tenant_id'))
        batch_op.drop_index(batch_op.f('ix_compliance_tasks_client_id'))
    op.drop_table('compliance_tasks')

    with op.batch_alter_table('doc_intake_batches', schema=None) as batch_op:
        batch_op.drop_index(batch_op.f('ix_doc_intake_batches_tenant_id'))
        batch_op.drop_index(batch_op.f('ix_doc_intake_batches_client_id'))
    op.drop_table('doc_intake_batches')

    with op.batch_alter_table('work_orders', schema=None) as batch_op:
        batch_op.drop_index(batch_op.f('ix_work_orders_tenant_id'))
        batch_op.drop_index(batch_op.f('ix_work_orders_contract_id'))
        batch_op.drop_index(batch_op.f('ix_work_orders_client_id'))
    op.drop_table('work_orders')
