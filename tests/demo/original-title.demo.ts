import { expect, test } from './fixtures';

// The original title appears only on the page whose title is a translation.
test('original title', async ({ page, pause }) => {
  await page.goto('/films/the-further-mis-adventures-of-cliff-booth/');
  await expect(page.locator('.film-heading .original')).toHaveCount(0);
  await pause(2200);
  await page.locator('.lang-switch a[hreflang="es"]').click();
  await expect(page.locator('.film-heading .original')).toBeVisible();
  await pause(2200);
  await page.goto('/films/heat/');
  await pause(1800);
});
