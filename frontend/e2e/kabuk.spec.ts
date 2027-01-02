import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';

/**
 * Uygulama kabuğu yerleşimi. jsdom yerleşim hesaplamadığı için gerçek tarayıcıda:
 *
 * - Geniş ekranda sol menü sayfa kaysa da yerinde kalır, kendi içinde kayar; belge yüksekliğini
 *   içerik belirler, kısa sayfa boş kaydırma üretmez.
 * - Dar ekranda menü çekmeceye iner: tetikle açılır, görünüm boyundadır, kendi içinde kayar ve
 *   son sayfaya kadar ulaşılır.
 *
 * Seed'li ``demo`` tenant ister (README). Hesap env ile değiştirilebilir.
 */

const TENANT = 'demo';
const EPOSTA = process.env.E2E_EPOSTA ?? 'admin@demo.test';
const PAROLA = process.env.E2E_PAROLA ?? 'Demo1234!';

async function girisYap(page: Page): Promise<void> {
  await page.goto('/giris');
  await page.getByLabel(/firma kodu/i).fill(TENANT);
  await page.getByLabel(/e-posta/i).fill(EPOSTA);
  await page.getByLabel(/^parola/i).fill(PAROLA);
  await page.getByRole('button', { name: /giriş yap/i }).click();
  await page.waitForURL((u) => !new URL(u).pathname.startsWith('/giris'));
}

const menu = (page: Page) => page.locator('.kabuk-yan').getByRole('navigation', { name: 'Menü' });
const tetik = (page: Page) => page.getByRole('button', { name: 'Menü', exact: true });
const cekmece = (page: Page) => page.getByRole('dialog').getByRole('navigation', { name: 'Menü' });

const tasma = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);

test.describe('geniş ekran (1440)', () => {
  test.use({ viewport: { width: 1440, height: 900 } });

  test('kısa sayfada belge görünümü aşmaz; menünün son sayfasına ulaşılır', async ({ page }) => {
    await girisYap(page);
    await page.goto('/izin-talepleri');
    await page.waitForLoadState('networkidle');
    const r = await page.evaluate(() => [document.documentElement.scrollHeight, innerHeight]);
    expect(r[0]).toBeLessThan(r[1]! + 200); // içerik kadar, menü kadar değil

    // Son bölüm açılır; son sayfası menü kaydırılarak görünür ve açılır.
    const bolum = menu(page).getByRole('button').last();
    if ((await bolum.getAttribute('aria-expanded')) === 'false') await bolum.click();
    const son = menu(page).getByRole('link').last();
    await son.scrollIntoViewIfNeeded();
    await son.click();
    await expect(son).toHaveAttribute('aria-current', 'page');
    await expect(son).toBeInViewport({ ratio: 1 });
  });

  test('uzun sayfa kayarken menü ve üst çubuk yerinde kalır', async ({ page }) => {
    await girisYap(page);
    await page.goto('/pano');
    await page.waitForLoadState('networkidle');
    await page.mouse.move(800, 500);
    await page.mouse.wheel(0, 2000);
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(0);
    await expect(menu(page)).toBeInViewport({ ratio: 1 });
    await expect(page.locator('.kabuk-ust')).toBeInViewport({ ratio: 1 });
  });

  test('pencere daralınca menü çekmeceye iner, genişleyince geri gelir', async ({ page }) => {
    await girisYap(page);
    await expect(menu(page)).toBeVisible();
    await expect(tetik(page)).toBeHidden();

    await page.setViewportSize({ width: 900, height: 900 });
    await expect(menu(page)).toBeHidden();
    await tetik(page).click();
    await expect(cekmece(page)).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(cekmece(page)).toBeHidden();

    await page.setViewportSize({ width: 1440, height: 900 });
    await expect(menu(page)).toBeVisible();
    await expect(tetik(page)).toBeHidden();
  });
});

test.describe('dar ekran (390)', () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test('çekmece kapalı başlar, görünüm boyu açılır ve kendi içinde kayar', async ({ page }) => {
    await girisYap(page);
    await expect(cekmece(page)).toBeHidden();
    await tetik(page).click();
    await expect(cekmece(page)).toBeVisible();

    const govde = page.locator('.kabuk-cekmece .yan-kaydir');
    const r = await page
      .locator('.kabuk-cekmece .ant-drawer-section')
      .evaluate((e) => Math.round(e.getBoundingClientRect().height));
    expect(r).toBe(844);

    // Son bölüm de açılınca menü sığmaz: çekmece değil, içindeki liste kayar.
    const bolum = cekmece(page).getByRole('button').last();
    if ((await bolum.getAttribute('aria-expanded')) === 'false') await bolum.click();
    expect(await govde.evaluate((e) => e.scrollHeight > e.clientHeight)).toBe(true);

    // Menünün son sayfası çekmece kaydırılarak açılır; çekmece kapanır.
    const son = cekmece(page).getByRole('link').last();
    await son.scrollIntoViewIfNeeded();
    await expect(son).toBeInViewport();
    await son.click();
    await expect(cekmece(page)).toBeHidden();
    expect(await tasma(page)).toBeLessThanOrEqual(0);
  });

  test('çekmece seçili sayfayı görünür açar', async ({ page }) => {
    await girisYap(page);
    await page.goto('/webhooklar');
    await tetik(page).click();
    await expect(cekmece(page).locator('[aria-current="page"]')).toBeInViewport({ ratio: 1 });
  });
});
