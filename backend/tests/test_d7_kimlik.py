"""Kimlik sertleştirmesi: tek kullanımlık token'lar, hesap başına deneme sınırı, oturum kapatma."""

from __future__ import annotations

import asyncio
import uuid

import jwt as pyjwt
import pytest
from httpx import AsyncClient

from app.core.exceptions import HizmetKullanilamaz, KimlikHatasi
from app.core.security import oidc, redis_istemci, totp
from app.core.security.ratelimit import HATALI_DENEME_LIMIT
from tests.conftest import ALFA
from tests.sahte_idp import SahteIdp

K = "/api/v1/kimlik"
T = {"X-Tenant": "alfa"}


async def _token(c: AsyncClient, eposta: str, parola: str) -> dict[str, str]:
    r = await c.post(f"{K}/token", data={"username": eposta, "password": parola}, headers=T)
    assert r.status_code == 200, r.text
    return r.json()["data"]


async def _yeni_kullanici(c: AsyncClient) -> tuple[str, str]:
    admin = await _token(c, ALFA["eposta"], ALFA["parola"])
    eposta, parola = f"d7-{uuid.uuid4().hex[:8]}@alfa.test", "Deneme12345!"
    r = await c.post(
        "/api/v1/kullanicilar",
        json={"eposta": eposta, "parola": parola, "ad_soyad": "D7"},
        headers={**T, "Authorization": f"Bearer {admin['access_token']}"},
    )
    assert r.status_code == 201, r.text
    return eposta, parola


async def test_ayni_refresh_eszamanli_iki_kez_kullanilamaz(kurulu_istemci: AsyncClient) -> None:
    c = kurulu_istemci
    t = await _token(c, ALFA["eposta"], ALFA["parola"])
    cevaplar = await asyncio.gather(
        *(
            c.post(f"{K}/yenile", json={"refresh_token": t["refresh_token"]}, headers=T)
            for _ in range(6)
        )
    )
    assert sorted(r.status_code for r in cevaplar) == [200, 401, 401, 401, 401, 401]


async def test_sonlandirilan_oturum_redis_bosalsa_da_acilmaz(kurulu_istemci: AsyncClient) -> None:
    c = kurulu_istemci
    eposta, parola = await _yeni_kullanici(c)
    t = await _token(c, eposta, parola)
    h = {**T, "Authorization": f"Bearer {t['access_token']}"}
    oturumlar = (await c.get(f"{K}/oturumlar", headers=h)).json()["data"]
    assert len(oturumlar) == 1
    await c.delete(f"{K}/oturumlar/{oturumlar[0]['id']}", headers=h)
    await redis_istemci.get_redis().flushall()
    r = await c.post(f"{K}/yenile", json={"refresh_token": t["refresh_token"]}, headers=T)
    assert r.status_code == 401


async def test_parola_degisince_diger_cihazlar_kapanir(kurulu_istemci: AsyncClient) -> None:
    c = kurulu_istemci
    eposta, parola = await _yeni_kullanici(c)
    baska = await _token(c, eposta, parola)
    bu = await _token(c, eposta, parola)
    r = await c.post(
        f"{K}/parola-degistir",
        json={
            "eski_parola": parola,
            "yeni_parola": "Yepyeni12345!",
            "refresh_token": bu["refresh_token"],
        },
        headers={**T, "Authorization": f"Bearer {bu['access_token']}"},
    )
    assert r.status_code == 200, r.text
    r = await c.post(f"{K}/yenile", json={"refresh_token": baska["refresh_token"]}, headers=T)
    assert r.status_code == 401
    r = await c.post(f"{K}/yenile", json={"refresh_token": bu["refresh_token"]}, headers=T)
    assert r.status_code == 200


async def test_eposta_harf_ve_bosluk_duyarsiz_bicimi_denetli(kurulu_istemci: AsyncClient) -> None:
    c = kurulu_istemci
    eposta, parola = await _yeni_kullanici(c)
    await _token(c, f" {eposta.upper()} ", parola)
    admin = await _token(c, ALFA["eposta"], ALFA["parola"])
    h = {**T, "Authorization": f"Bearer {admin['access_token']}"}
    r = await c.post(
        "/api/v1/kullanicilar", json={"eposta": eposta.upper(), "parola": parola}, headers=h
    )
    assert r.status_code == 409
    for bozuk in ("bosluk var@alfa.test", "alansiz", "a@b", "a@b.c."):
        r = await c.post(
            "/api/v1/kullanicilar", json={"eposta": bozuk, "parola": parola}, headers=h
        )
        assert r.status_code == 422, bozuk


async def test_hesap_basina_yanlis_parola_siniri(kurulu_istemci: AsyncClient) -> None:
    c = kurulu_istemci
    eposta, parola = await _yeni_kullanici(c)
    for aday in (eposta, f"yok-{uuid.uuid4().hex[:6]}@alfa.test"):  # hesap varlığı sızmaz
        kodlar = [
            (
                await c.post(f"{K}/token", data={"username": aday, "password": "yanlis"}, headers=T)
            ).status_code
            for _ in range(HATALI_DENEME_LIMIT + 1)
        ]
        assert kodlar == [401] * HATALI_DENEME_LIMIT + [429]
    r = await c.post(f"{K}/token", data={"username": eposta, "password": parola}, headers=T)
    assert r.status_code == 429  # doğru parola da pencere bitene dek bekler
    await _token(c, ALFA["eposta"], ALFA["parola"])  # başka hesap etkilenmez


async def test_totp_kodu_ikinci_kez_gecmez_ve_kurtarma_kodu_yarisa_kapali(
    kurulu_istemci: AsyncClient,
) -> None:
    c = kurulu_istemci
    eposta, parola = await _yeni_kullanici(c)
    t = await _token(c, eposta, parola)
    h = {**T, "Authorization": f"Bearer {t['access_token']}"}
    sir = (await c.post(f"{K}/2fa-kur", headers=h)).json()["data"]["sir"]
    r = await c.post(f"{K}/2fa-etkinlestir", json={"kod": totp.kod_uret(sir)}, headers=h)
    kurtarma = r.json()["data"]["kurtarma_kodlari"][0]

    async def ikinci_adim(kod: str) -> int:
        g = await _token(c, eposta, parola)
        r = await c.post(
            f"{K}/2fa-dogrula", json={"gecici_token": g["gecici_token"], "kod": kod}, headers=T
        )
        return r.status_code

    kod = totp.kod_uret(sir)
    assert await ikinci_adim(kod) == 200
    assert await ikinci_adim(kod) == 401
    sonuc = await asyncio.gather(*(ikinci_adim(kurtarma) for _ in range(4)))
    assert sorted(sonuc) == [200, 401, 401, 401]


async def test_oidc_algoritma_issuer_ve_dogrulanmamis_eposta(monkeypatch) -> None:
    ayar = oidc.OidcAyari(
        issuer="https://idp.test/realms/fabrikaos",
        istemci_id="fabrikaos-test",
        istemci_sirri="x",
        donus_url="https://alfa.test/sso",
    )
    idp = SahteIdp(issuer="https://idp.test/realms/fabrikaos/")  # Auth0 biçimi: sonda "/"
    oidc.onbellekleri_temizle()
    monkeypatch.setattr(oidc, "_istemci", idp)

    async def getir(url: str) -> dict:
        if url.endswith("openid-configuration"):
            return idp.discovery
        return idp.jwks

    monkeypatch.setattr(idp, "json_getir", getir)
    try:
        claims = await oidc.id_token_dogrula(idp.id_token_uret(nonce="n"), ayar, nonce="n")
        assert claims["iss"].endswith("/")

        idp.ek_claimler = {"email_verified": False}
        with pytest.raises(KimlikHatasi, match="doğrulanmamış"):
            await oidc.id_token_dogrula(idp.id_token_uret(nonce="n"), ayar, nonce="n")

        sahte = pyjwt.encode({"sub": "1"}, "a" * 32, algorithm="HS256", headers={"kid": idp.kid})
        with pytest.raises(KimlikHatasi, match="algoritması"):
            await oidc.id_token_dogrula(sahte, ayar, nonce="n")
    finally:
        oidc.onbellekleri_temizle()


async def test_idp_ulasilamazsa_503(monkeypatch) -> None:
    import httpx

    async def patla(self, *a, **k):
        raise httpx.ConnectError("kapali")

    monkeypatch.setattr(httpx.AsyncClient, "get", patla)
    with pytest.raises(HizmetKullanilamaz):
        await oidc.HttpxOidcIstemcisi().json_getir("https://idp.test/x")
