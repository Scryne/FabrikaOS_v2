import { expect, request as pwRequest, test } from '@playwright/test';
import type { Page } from '@playwright/test';

/**
 * Kritik E2E: gerçek-zaman canlı güncelleme (S7 kabul kriteri).
 *
 * Bir kullanıcı makineler ekranını açıkken, **başka bir istemci** (API) bir makinenin
 * durumunu değiştirir. WebSocket olayı listeyi geçersizleştirir ve satır **manuel yenileme
 * olmadan** yeni durumu gösterir. Bu, makine→olay→pano canlı akışını uçtan uca doğrular.
 */

const API = process.env.E2E_API ?? 'http://localhost:8000/api/v1';
const TENANT = 'demo';
const EPOSTA = process.env.E2E_EPOSTA ?? 'admin@demo.test';
const PAROLA = process.env.E2E_PAROLA ?? 'Demo1234!';

const ETIKET: Record<string, string> = {
  calisiyor: 'Çalışıyor',
  durdu: 'Durdu',
  bakimda: 'Bakımda',
  ariza: 'Arıza',
};

async function girisYap(page: Page): Promise<void> {
  await page.goto('/giris');
  await page.getByLabel(/firma kodu/i).fill(TENANT);
  await page.getByLabel(/e-posta/i).fill(EPOSTA);
  await page.getByLabel(/^parola/i).fill(PAROLA);
  await page.getByRole('button', { name: /giriş yap/i }).click();
  await page.waitForURL((u) => !new URL(u).pathname.startsWith('/giris'));
}

test('başka istemcinin makine durum değişikliği listede canlı görünür', async ({ page }) => {
  await girisYap(page);
  // Menüden gidilir (tam reload yok → oturum/WS korunur).
  await page.getByRole('link', { name: 'Makineler', exact: true }).click();
  await page.waitForURL((u) => new URL(u).pathname === '/makineler');

  // Seed'deki makine kodlarına bağlanmamak için listede görünen ilk makine kullanılır.
  const satir = page.locator('tr[data-row-key]').first();
  await expect(satir).toBeVisible();
  const makineId = Number(await satir.getAttribute('data-row-key'));

  // İkinci istemci (API) — bu makinenin durumunu mevcuttan FARKLI bir değere çevirir.
  const rc = await pwRequest.newContext();
  const tokenCevap = await rc.post(`${API}/kimlik/token`, {
    form: { username: EPOSTA, password: PAROLA },
    headers: { 'X-Tenant': TENANT },
  });
  const access = (await tokenCevap.json()).data.access_token as string;
  const auth = { 'X-Tenant': TENANT, Authorization: `Bearer ${access}` };

  const cevap = await (await rc.get(`${API}/makineler/${makineId}`, { headers: auth })).json();
  const makine = cevap.data as { id: number; durum: string };
  const hedef = makine.durum === 'calisiyor' ? 'ariza' : 'calisiyor';

  const durumYaz = (durum: string) =>
    rc.patch(`${API}/makineler/${makine.id}/durum`, { data: { durum }, headers: auth });
  await durumYaz(hedef);

  // Manuel yenileme YOK — WS olayı listeyi tazeler ve satır yeni durumu gösterir.
  await expect(
    page.locator(`tr[data-row-key="${makineId}"]`).getByText(ETIKET[hedef]!),
  ).toBeVisible();

  // Demo verisi bulunduğu hâlde bırakılır.
  await durumYaz(makine.durum);
  await rc.dispose();
});
