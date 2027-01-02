"""Tenant-kapsamlı kimlik ve RBAC modelleri.

İlişkisel model (tenant-rbac-conventions):
``kullanici`` n–n ``rol`` (``kullanici_rol``) · ``rol`` n–n ``izin`` (``rol_izin``).
İzin kodu biçimi: ``modul:islem`` (ör. ``uretim:yaz``, ``stok:oku``, ``satinalma:onay``).
"""

from __future__ import annotations

from datetime import datetime

from sqlalchemy import (
    BigInteger,
    Boolean,
    Column,
    DateTime,
    ForeignKey,
    String,
    Table,
    UniqueConstraint,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.db.base import KimlikMixin, TenantBase, ZamanDamgaliMixin
from app.core.security.sifreleme import SifreliMetin

# --- n–n bağlantı tabloları ---
kullanici_rol = Table(
    "kullanici_rol",
    TenantBase.metadata,
    Column(
        "kullanici_id",
        BigInteger,
        ForeignKey("kullanici.id", ondelete="CASCADE"),
        primary_key=True,
    ),
    Column("rol_id", BigInteger, ForeignKey("rol.id", ondelete="CASCADE"), primary_key=True),
)

rol_izin = Table(
    "rol_izin",
    TenantBase.metadata,
    Column("rol_id", BigInteger, ForeignKey("rol.id", ondelete="CASCADE"), primary_key=True),
    Column("izin_id", BigInteger, ForeignKey("izin.id", ondelete="CASCADE"), primary_key=True),
)


class RolIzinTohumu(KimlikMixin, ZamanDamgaliMixin, TenantBase):
    """Katalogdan **tohumlanmış** rol–izin bağlarının kaydı (köken/provenance defteri).

    Uzlaştırma (``control_plane/uzlastirma.py``) "katalogda var ama rolde yok" durumunu
    iki farklı sebebe ayırabilmek için buna ihtiyaç duyar:

    - **Hiç tohumlanmamış** → yeni sprintin eklediği izin; role eklenir.
    - **Tohumlanmış ama artık yok** → tenant bilinçli olarak kaldırmış; **DOKUNULMAZ**.

    Bu defter olmadan uzlaştırma, yöneticinin kasten kaldırdığı bir yetkiyi sessizce geri
    verirdi (denetlenemeyen yetki restorasyonu). Kayıtlar rol/izin **adıyla** tutulur:
    rol veya izin silinip yeniden oluşturulsa bile köken bilgisi korunur.
    """

    __tablename__ = "rol_izin_tohumu"
    __table_args__ = (UniqueConstraint("rol_ad", "izin_kod", name="uq_rol_izin_tohumu"),)

    rol_ad: Mapped[str] = mapped_column(String(80), index=True, nullable=False)
    izin_kod: Mapped[str] = mapped_column(String(80), nullable=False)


class Izin(KimlikMixin, TenantBase):
    """Tekil yetki: ``kod`` = ``modul:islem`` (ör. ``uretim:yaz``)."""

    __tablename__ = "izin"

    kod: Mapped[str] = mapped_column(String(80), unique=True, index=True, nullable=False)
    aciklama: Mapped[str] = mapped_column(String(200), default="", nullable=False)

    roller: Mapped[list[Rol]] = relationship(secondary=rol_izin, back_populates="izinler")


class Rol(KimlikMixin, ZamanDamgaliMixin, TenantBase):
    """Tenant'a özel rol; izinleri toplar, kullanıcılara atanır."""

    __tablename__ = "rol"

    ad: Mapped[str] = mapped_column(String(80), unique=True, index=True, nullable=False)
    aciklama: Mapped[str] = mapped_column(String(200), default="", nullable=False)

    izinler: Mapped[list[Izin]] = relationship(
        secondary=rol_izin, back_populates="roller", lazy="selectin"
    )
    kullanicilar: Mapped[list[Kullanici]] = relationship(
        secondary=kullanici_rol, back_populates="roller"
    )


class Kullanici(KimlikMixin, ZamanDamgaliMixin, TenantBase):
    """Tenant kullanıcısı; parola argon2id ile özetlenir."""

    __tablename__ = "kullanici"

    eposta: Mapped[str] = mapped_column(String(255), unique=True, index=True, nullable=False)
    parola_ozet: Mapped[str] = mapped_column(String(255), nullable=False)
    ad_soyad: Mapped[str] = mapped_column(String(200), default="", nullable=False)
    aktif: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    son_giris_tarihi: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )
    # Dış portal bağlantısı (S18): dis-panel kullanıcısını CRM firmasına bağlar;
    # /dis/* uçları yalnız bu firmanın kayıtlarını gösterir. İç kullanıcılarda NULL.
    firma_id: Mapped[int | None] = mapped_column(
        BigInteger, ForeignKey("firmalar.id", ondelete="SET NULL"), index=True, nullable=True
    )
    # TOTP 2FA (S23): sır veritabanında şifreli (S28, ``SifreliMetin``; ORM'e şeffaf).
    # ``iki_asama_aktif`` yalnız doğrulanmış kurulumla True olur.
    totp_sirri: Mapped[str | None] = mapped_column(SifreliMetin(255), nullable=True)
    iki_asama_aktif: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)

    roller: Mapped[list[Rol]] = relationship(
        secondary=kullanici_rol, back_populates="kullanicilar", lazy="selectin"
    )

    @property
    def izin_kodlari(self) -> set[str]:
        """Kullanıcının tüm rollerinden gelen izin kodları kümesi.

        ``roller`` ve ``roller.izinler`` önceden yüklenmiş olmalıdır (eager load).
        """
        return {izin.kod for rol in self.roller for izin in rol.izinler}

    def izin_var(self, kod: str) -> bool:
        return kod in self.izin_kodlari


class KurtarmaKodu(KimlikMixin, ZamanDamgaliMixin, TenantBase):
    """2FA kurtarma kodu (S23) — yalnız SHA-256 özeti saklanır, bir kez kullanılır."""

    __tablename__ = "kurtarma_kodlari"

    kullanici_id: Mapped[int] = mapped_column(
        BigInteger, ForeignKey("kullanici.id", ondelete="CASCADE"), index=True, nullable=False
    )
    kod_ozet: Mapped[str] = mapped_column(String(64), nullable=False)
    kullanildi: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)


class Oturum(KimlikMixin, ZamanDamgaliMixin, TenantBase):
    """Aktif oturum kaydı (S23) — refresh ``jti`` başına bir satır (cihaz yönetimi).

    Giriş ve her rotasyonda yazılır; çıkış/uzaktan sonlandırma ``iptal=True`` işaretler
    (Redis iptal listesiyle birlikte — DB liste/adli iz, Redis anlık zorlamadır).
    """

    __tablename__ = "oturumlar"

    kullanici_id: Mapped[int] = mapped_column(
        BigInteger, ForeignKey("kullanici.id", ondelete="CASCADE"), index=True, nullable=False
    )
    jti: Mapped[str] = mapped_column(String(64), unique=True, index=True, nullable=False)
    ip_adresi: Mapped[str | None] = mapped_column(String(64), nullable=True)
    istemci: Mapped[str] = mapped_column(String(300), default="", nullable=False)  # user-agent
    son_kullanim: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    bitis: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)  # refresh exp
    iptal: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)


class ParolaBaglantisi(KimlikMixin, ZamanDamgaliMixin, TenantBase):
    """Parola sıfırlama/davet bağlantısı: süreli, tek kullanımlık; yalnız özeti saklanır."""

    __tablename__ = "parola_baglantilari"

    kullanici_id: Mapped[int] = mapped_column(
        BigInteger, ForeignKey("kullanici.id", ondelete="CASCADE"), index=True, nullable=False
    )
    tur: Mapped[str] = mapped_column(String(12), nullable=False)  # sifirlama | davet
    belirtec_ozet: Mapped[str] = mapped_column(String(64), unique=True, index=True, nullable=False)
    bitis: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    kullanildi: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
