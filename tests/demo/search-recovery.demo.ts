import { expect, test } from './fixtures';

test('search recovery', async ({ page, pause }) => {
  for (const path of ['/', '/es/']) {
    await page.goto(path);
    await page.locator('.site-header [data-search-open]').click();
    const dialog = page.locator('#site-search');
    const input = dialog.getByRole('combobox');
    await input.fill('Hitchcok');
    await expect(dialog.getByRole('status')).toBeVisible();
    await pause(1400);
    await input.fill('Hitchcock');
    await expect(dialog.getByRole('option').first()).toBeVisible();
    await pause(1100);
  }
});
