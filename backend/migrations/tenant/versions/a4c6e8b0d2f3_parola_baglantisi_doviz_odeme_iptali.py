"""Parola bağlantısı (sıfırlama/davet) + para birimine göre cari + ödeme iptali.

Revision ID: a4c6e8b0d2f3
Revises: f1b3d5a7c9e2
Create Date: 2027-01-02

- ``parola_baglantilari``: tek kullanımlık, süreli bağlantı; belirtecin yalnız özeti saklanır.
- ``cari_hesaplar``: bir firmanın her para birimi için ayrı hesabı olur (bakiyeler toplanmaz).
- ``odemeler.para_birimi`` ve iptal alanları: yanlış ödeme silinmez, ters cari kaydıyla iptal edilir.

Geri alma, TRY dışında cari hesap ya da iptal edilmiş ödeme varken durur: o kayıtlar eski şemada
ifade edilemez, sessizce silinmez.
"""

from __future__ import annotations

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "a4c6e8b0d2f3"
down_revision: str | None = "f1b3d5a7c9e2"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.create_table(
        "parola_baglantilari",
        sa.Column("id", sa.BigInteger(), autoincrement=True, nullable=False),
        sa.Column("kullanici_id", sa.BigInteger(), nullable=False),
        sa.Column("tur", sa.String(length=12), nullable=False),
        sa.Column("belirtec_ozet", sa.String(length=64), nullable=False),
        sa.Column("bitis", sa.DateTime(timezone=True), nullable=False),
        sa.Column("kullanildi", sa.Boolean(), server_default=sa.text("false"), nullable=False),
        sa.Column("olusturma_tarihi", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.Column("guncelleme_tarihi", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.ForeignKeyConstraint(
            ["kullanici_id"],
            ["kullanici.id"],
            name="fk_parola_baglantilari_kullanici_id_kullanici",
            ondelete="CASCADE",
        ),
        sa.PrimaryKeyConstraint("id", name="pk_parola_baglantilari"),
    )
    op.create_index("ix_parola_baglantilari_kullanici_id", "parola_baglantilari", ["kullanici_id"])
    op.create_index(
        "ix_parola_baglantilari_belirtec_ozet", "parola_baglantilari", ["belirtec_ozet"], unique=True
    )

    op.drop_constraint("uq_cari_hesaplar_firma_id", "cari_hesaplar", type_="unique")
    op.create_unique_constraint(
        "uq_cari_hesaplar_firma_para", "cari_hesaplar", ["firma_id", "para_birimi"]
    )

    op.add_column(
        "odemeler",
        sa.Column("para_birimi", sa.String(length=3), server_default="TRY", nullable=False),
    )
    op.add_column("odemeler", sa.Column("iptal_tarihi", sa.DateTime(timezone=True), nullable=True))
    op.add_column(
        "odemeler",
        sa.Column("iptal_nedeni", sa.String(length=500), server_default="", nullable=False),
    )
    op.add_column("odemeler", sa.Column("iptal_kullanici_id", sa.BigInteger(), nullable=True))
    op.create_foreign_key(
        "fk_odemeler_iptal_kullanici_id_kullanici",
        "odemeler",
        "kullanici",
        ["iptal_kullanici_id"],
        ["id"],
        ondelete="SET NULL",
    )


def downgrade() -> None:
    bag = op.get_bind()
    if bag.scalar(sa.text("SELECT count(*) FROM cari_hesaplar WHERE para_birimi <> 'TRY'")):
        raise RuntimeError("TRY dışında cari hesap var; geri alma bu kayıtları kaybettirirdi")
    if bag.scalar(sa.text("SELECT count(*) FROM odemeler WHERE iptal_tarihi IS NOT NULL")):
        raise RuntimeError("İptal edilmiş ödeme var; geri alma onu geçerli ödemeye çevirirdi")
    op.drop_constraint("fk_odemeler_iptal_kullanici_id_kullanici", "odemeler", type_="foreignkey")
    for sutun in ("iptal_kullanici_id", "iptal_nedeni", "iptal_tarihi", "para_birimi"):
        op.drop_column("odemeler", sutun)
    op.drop_constraint("uq_cari_hesaplar_firma_para", "cari_hesaplar", type_="unique")
    op.create_unique_constraint("uq_cari_hesaplar_firma_id", "cari_hesaplar", ["firma_id"])
    op.drop_table("parola_baglantilari")
