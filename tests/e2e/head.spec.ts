import { expect, test, type Page } from '@playwright/test';
import config from '../../astro.config.mjs';

const site = config.site!;
const content = (page: Page, selector: string) => page.locator(selector).getAttribute('content');

for (const { lang, path, locale } of [
  { lang: 'en', path: '/films/heat/', locale: 'en_US' },
  { lang: 'es', path: '/es/films/heat/', locale: 'es_AR' },
]) {
  test(`a film page describes itself for sharing and search (${lang})`, async ({ page, request }) => {
    await page.goto(path);
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', `${site}${path}`);
    for (const [code, href] of [
      ['en', '/films/heat/'],
      ['es', '/es/films/heat/'],
      ['x-default', '/films/heat/'],
    ]) {
      await expect(page.locator(`link[rel="alternate"][hreflang="${code}"]`)).toHaveAttribute('href', `${site}${href}`);
    }

    expect(await content(page, 'meta[property="og:title"]')).toBe(await page.title());
    expect(await content(page, 'meta[property="og:url"]')).toBe(`${site}${path}`);
    expect(await content(page, 'meta[property="og:type"]')).toBe('article');
    expect(await content(page, 'meta[property="og:locale"]')).toBe(locale);
    expect(await content(page, 'meta[name="twitter:card"]')).toBe('summary_large_image');
    const logline = (await page.locator('.film-logline').textContent())!.replace(/^"|"$/g, '');
    expect(await content(page, 'meta[property="og:description"]')).toBe(logline);

    // Absolute URL on the production host; fetch the same path from this server.
    const image = new URL((await content(page, 'meta[property="og:image"]'))!);
    expect(image.origin).toBe(site);
    expect(image.href).toContain('heat');
    const response = await request.get(`${image.pathname}${image.search}`);
    expect(response.status()).toBe(200);
    expect(response.headers()['content-type']).toBe('image/jpeg');
  });
}

for (const path of ['/', '/es/', '/directors/', '/directors/michael-mann/', '/map/', '/es/up-next/']) {
  test(`${path} has a canonical URL and the site's share card`, async ({ page }) => {
    await page.goto(path);
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', `${site}${path}`);
    await expect(page.locator('link[rel="alternate"][hreflang]')).toHaveCount(3);
    expect(await content(page, 'meta[property="og:image"]')).toContain('share-card');
  });
}

test('the 404 page has no canonical URL or alternates', async ({ page }) => {
  await page.goto('/not-a-page/');
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex');
  await expect(page.locator('link[rel="canonical"], link[rel="alternate"][hreflang]')).toHaveCount(0);
});

test('robots.txt points to the sitemap', async ({ request }) => {
  const body = await (await request.get('/robots.txt')).text();
  expect(body).toContain(`Sitemap: ${site}/sitemap-index.xml`);
});
