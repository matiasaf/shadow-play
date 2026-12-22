import { test } from './fixtures';

test('sparse films', async ({ page, pause }) => {
  await page.goto('/');
  for (const director of ['Alfred Hitchcock', 'Martin Scorsese']) {
    await page.locator('[data-dashboard-filter="director"]').selectOption(director);
    const group = page.locator('.dashboard-group:visible');
    await group.locator('.dashboard-grid').evaluate((el) => el.scrollIntoView({ block: 'center' }));
    await pause(1800);
  }
  await page.locator('.dashboard-group:visible .dashboard-group-head a').click();
  await page.locator('.director-frame-strip').evaluate((el) => el.scrollIntoView({ block: 'center' }));
  await pause(1800);
});
