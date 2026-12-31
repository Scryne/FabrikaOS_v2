"""Denetim turu 7: olay başına bildirim işareti + sayım satırını sayan kişi.

Revision ID: f1b3d5a7c9e2
Revises: e7a9c1d3f5b2
Create Date: 2026-12-31

- ``giden_olaylar.bildirim_islendi``: bildirim üreticisi "son işlenen id" imleciyle okuyordu;
  kimliği küçük ama commit'i geç kalan olay imlecin arkasında kalıp hiç bildirilmiyordu. İşaret
  olay başınadır. Var olan olaylar imlece göre işaretlenir (eskiler yeniden bildirilmez).
- ``sayim_satirlari.sayan_kullanici_id``: görev ayrımı satırı sayana da uygulanabilsin.
"""

from __future__ import annotations

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "f1b3d5a7c9e2"
down_revision: str | None = "e7a9c1d3f5b2"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.add_column(
        "giden_olaylar",
        sa.Column("bildirim_islendi", sa.Boolean(), server_default=sa.text("false"), nullable=False),
    )
    op.execute(
        "UPDATE giden_olaylar SET bildirim_islendi = true "
        "WHERE id <= (SELECT coalesce(max(son_islenen_olay_id), 0) FROM bildirim_imleci)"
    )
    op.create_index(
        "ix_giden_olaylar_bildirim_bekleyen",
        "giden_olaylar",
        ["id"],
        postgresql_where=sa.text("NOT bildirim_islendi"),
    )
    op.add_column(
        "sayim_satirlari", sa.Column("sayan_kullanici_id", sa.BigInteger(), nullable=True)
    )
    op.create_foreign_key(
        "fk_sayim_satirlari_sayan_kullanici_id_kullanici",
        "sayim_satirlari",
        "kullanici",
        ["sayan_kullanici_id"],
        ["id"],
        ondelete="SET NULL",
    )


def downgrade() -> None:
    op.drop_constraint(
        "fk_sayim_satirlari_sayan_kullanici_id_kullanici", "sayim_satirlari", type_="foreignkey"
    )
    op.drop_column("sayim_satirlari", "sayan_kullanici_id")
    op.drop_index("ix_giden_olaylar_bildirim_bekleyen", table_name="giden_olaylar")
    op.drop_column("giden_olaylar", "bildirim_islendi")
