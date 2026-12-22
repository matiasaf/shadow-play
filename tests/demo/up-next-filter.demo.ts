import { expect, test } from './fixtures';

// Filtering Up Next by streaming service, recorded as demos/up-next-filter.{mp4,gif}.
test('up next filter', async ({ page, pause }) => {
  await page.goto('/up-next/');
  const select = page.locator('[data-upnext-service]');
  await expect(select).toBeVisible();
  await pause(800);
  await page
    .locator('.upnext-filter')
    .evaluate((el) => window.scrollTo({ top: el.getBoundingClientRect().top + scrollY - 110, behavior: 'smooth' }));
  await pause(1100);

  await select.hover();
  await select.selectOption('any');
  await pause(1700);
  await select.selectOption('MUBI');
  await pause(2200);
  const clear = page.getByRole('button', { name: 'Clear filter' });
  await clear.hover();
  await pause(500);
  await clear.click();
  await pause(1500);
});
