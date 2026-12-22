import { expect, test } from './fixtures';

test('map start', async ({ page, pause }) => {
  await page.goto('/map/');
  const start = page.locator('[data-start]');
  await expect(start).toBeVisible();
  await page.locator('#map-workspace').evaluate((el) => el.scrollIntoView());
  await pause(1400);
  await start.click();
  await pause(2300);
  await page.locator('#map-reset').click();
  await pause(1400);
});
