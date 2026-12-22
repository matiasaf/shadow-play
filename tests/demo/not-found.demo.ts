import { expect, test } from './fixtures';

// The 404 page in both languages, recorded as demos/not-found.{mp4,gif}.
test('not found', async ({ page, pause }) => {
  await page.goto('/films/heatt/');
  await expect(page.getByRole('heading', { level: 1, name: 'Missing reel' })).toBeVisible();
  await pause(2000);

  await page.goto('/es/films/heatt/');
  await expect(page.getByRole('heading', { level: 1, name: 'Falta un rollo' })).toBeVisible();
  await pause(1500);
  const link = page.locator('.not-found nav a').first();
  await link.hover();
  await pause(800);
  await link.click();
  await expect(page.locator('.home-hero')).toBeVisible();
  await pause(1500);
});
