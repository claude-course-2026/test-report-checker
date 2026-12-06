"""thong tin thiet bi: tan so, lap dat, dac tinh khac

Revision ID: a7c3e9d41b20
Revises: f3221f1a1221
Create Date: 2026-12-06 09:00:00

"""
import json
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

revision: str = 'a7c3e9d41b20'
down_revision: Union[str, Sequence[str], None] = 'f3221f1a1221'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def _field(doc: dict, key: str) -> str:
    return ((doc.get("fields") or {}).get(key) or {}).get("gia_tri", "").strip()


def upgrade() -> None:
    with op.batch_alter_table('devices', schema=None) as batch_op:
        batch_op.add_column(sa.Column('tan_so', sa.String(length=50), nullable=True))
        batch_op.add_column(sa.Column('lap_dat', sa.String(length=100), nullable=True))
        batch_op.add_column(sa.Column('dac_tinh', sa.JSON(), nullable=False, server_default='[]'))

    # Bổ sung cho thiết bị đã có, lấy từ biên bản đã xác nhận gắn với thiết bị
    conn = op.get_bind()
    rows = conn.execute(sa.text(
        "SELECT rd.device_id, r.doc FROM report_devices rd JOIN reports r ON r.id = rd.report_id "
        "WHERE r.doc IS NOT NULL ORDER BY r.id")).fetchall()
    for device_id, doc in rows:
        doc = json.loads(doc) if isinstance(doc, str) else doc
        dac_tinh = [{"ten": x.get("ten", "").strip(), "gia_tri": (x.get("gia_tri") or {}).get("gia_tri", "").strip()}
                    for x in doc.get("dac_tinh_khac", []) if x.get("ten", "").strip()]
        conn.execute(sa.text(
            "UPDATE devices SET tan_so = COALESCE(NULLIF(tan_so, ''), :t), lap_dat = COALESCE(NULLIF(lap_dat, ''), :l), "
            "dac_tinh = CASE WHEN dac_tinh = '[]' THEN :d ELSE dac_tinh END WHERE id = :id"),
            {"t": _field(doc, "tan_so") or None, "l": _field(doc, "lap_dat") or None,
             "d": json.dumps(dac_tinh, ensure_ascii=False), "id": device_id})


def downgrade() -> None:
    with op.batch_alter_table('devices', schema=None) as batch_op:
        batch_op.drop_column('dac_tinh')
        batch_op.drop_column('lap_dat')
        batch_op.drop_column('tan_so')
