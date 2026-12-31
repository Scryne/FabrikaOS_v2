"""Async veritabanı motoru (engine) ve oturum (session) yönetimi.

Motor/oturum tembel (lazy) oluşturulur; böylece import anında DB bağlantısı kurulmaz
ve testler kendi motorunu enjekte edebilir.

``get_session`` istek-kapsamlı bir oturum verir; istek başarılıysa commit, hata olursa
rollback yapar. Tenant izolasyonu (``search_path``) ``tenancy.py`` içindeki dependency
tarafından bu oturumun işlemi (transaction) içinde ayarlanır.
"""

from __future__ import annotations

from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

from sqlalchemy.ext.asyncio import (
    AsyncEngine,
    AsyncSession,
    async_sessionmaker,
    create_async_engine,
)

from app.core.config import get_settings
from app.core.gercekzaman import yayin_ertele

_engine: AsyncEngine | None = None
_sessionmaker: async_sessionmaker[AsyncSession] | None = None


def get_engine() -> AsyncEngine:
    """Süreç-genelinde tekil async motoru döndürür (tembel oluşturulur)."""
    global _engine
    if _engine is None:
        ayar = get_settings()
        _engine = create_async_engine(
            ayar.database_url,
            pool_pre_ping=True,
            future=True,
        )
    return _engine


def get_sessionmaker() -> async_sessionmaker[AsyncSession]:
    """Tekil async oturum fabrikasını döndürür."""
    global _sessionmaker
    if _sessionmaker is None:
        _sessionmaker = async_sessionmaker(get_engine(), expire_on_commit=False, autoflush=False)
    return _sessionmaker


@asynccontextmanager
async def oturum_ver(fabrika: async_sessionmaker[AsyncSession]) -> AsyncIterator[AsyncSession]:
    """Tek istek/iş için oturum: başarıda commit + bekleyen canlı sinyaller, hatada rollback."""
    async with yayin_ertele(), fabrika() as session:
        try:
            yield session
            await session.commit()
        except Exception:
            await session.rollback()
            raise


async def get_session() -> AsyncIterator[AsyncSession]:
    """FastAPI dependency: istek-kapsamlı oturum (başarıda commit, hatada rollback).

    Her yerde ``Depends(get_session, scope="function")`` ile kullanılır. FastAPI'nin varsayılan
    ``request`` kapsamında kapanış kodu yanıt gönderildikten **sonra** koşar: commit düşerse (geç
    kısıt, kilit zaman aşımı, kopan bağlantı) istemci çoktan "başarılı" almış olur ve kayıt yoktur.
    ``test_d7_islem_siniri.py`` bütün rotalarda kapsamı denetler.
    """
    async with oturum_ver(get_sessionmaker()) as session:
        yield session
