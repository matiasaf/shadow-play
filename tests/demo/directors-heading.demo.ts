import { expect, test } from './fixtures';

const viewport = { width: 1024, height: 664 };
test.use({ viewport, video: { mode: 'on', size: viewport } });

test('directors heading', async ({ page, pause, glide }) => {
  await page.goto('/directors/');
  await expect(page.locator('.directors-intro h1')).toHaveText('The Directors');
  await pause(1800);
  await page.locator('.lang-switch a[hreflang="es"]').click();
  await expect(page.locator('.directors-intro h1')).toHaveText('Los directores');
  await pause(1800);
  await glide(200);
  await pause(900);
});
