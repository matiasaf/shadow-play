import { expect, test } from '@playwright/test';

for (const { lang, path, title, home, links } of [
  {
    lang: 'en',
    path: '/films/not-a-film/',
    title: 'Missing reel',
    home: '/',
    links: ['/', '/directors/', '/map/', '/up-next/'],
  },
  {
    lang: 'es',
    path: '/es/films/not-a-film/?x=1',
    title: 'Falta un rollo',
    home: '/es',
    links: ['/es', '/es/directors/', '/es/map/', '/es/up-next/'],
  },
]) {
  test(`a missing URL shows the 404 page (${lang})`, async ({ page, request }) => {
    const response = await page.goto(path);
    expect(response?.status()).toBe(404);

    await expect(page.getByRole('heading', { level: 1, name: title })).toBeVisible();
    await expect(page.locator('html')).toHaveAttribute('lang', lang);
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex');
    // The address stays as typed, so the reader can fix it.
    await expect(page).toHaveURL(path);

    // Header, footer and page links are all in the page's language, and they work.
    await expect(page.locator('.brand')).toHaveAttribute('href', home);
    await expect(page.locator('.footer-nav a').first()).toHaveAttribute('href', home);
    const hrefs = await page
      .locator('.not-found nav a')
      .evaluateAll((nodes) => nodes.map((node) => node.getAttribute('href')!));
    expect(hrefs).toEqual(links);
    for (const href of hrefs) expect((await request.get(href)).status(), href).toBe(200);
  });
}

test('the language switch on a 404 goes to the other home', async ({ page }) => {
  await page.goto('/films/not-a-film/');
  await page.locator('.lang-switch a[hreflang="es"]').click();
  await expect(page).toHaveURL(/\/es\/?$/);
  await expect(page.locator('.home-hero')).toBeVisible();
});

test('other pages stay indexable', async ({ page }) => {
  await page.goto('/films/heat/');
  await expect(page.locator('meta[name="robots"]')).toHaveCount(0);
});

test.describe('phone', () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test('no horizontal overflow on the 404 page', async ({ page }) => {
    await page.goto('/es/not-a-page/');
    await expect(page.getByRole('heading', { level: 1, name: 'Falta un rollo' })).toBeVisible();
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(0);
  });
});
