import { expect, test } from '@playwright/test';

for (const [path, theme, first, second] of [
  ['/', 'guilt', 'black comedy', 'nightmare'],
  ['/es/', 'culpa', 'comedia negra', 'pesadilla'],
] as const) {
  test(`After Hours shows its fifth tag in the ${theme} group`, async ({ page }) => {
    await page.goto(`${path}?view=themes&theme=${theme}&sort=alpha`);
    await expect(page.locator('[data-dashboard-filter="theme"]')).toHaveValue(theme);
    await expect(page.locator('[data-dashboard-sort]')).toHaveValue('alpha');
    const group = page.locator('[data-dashboard-panel="themes"] [data-dashboard-group]').filter({
      has: page.getByRole('heading', { name: theme, exact: true }),
    });
    const film = `[href="${path}films/after-hours/"]`;
    const card = group.locator(`a.card${film}`);
    await expect(card).toBeVisible();
    await expect(card.locator('.tag')).toHaveText([theme, first, second, '+7']);

    await page.locator('[data-density-button="list"]').click();
    await expect(group.locator(`a.movie-row${film}`)).toBeVisible();
    await expect(card).toBeHidden();

    await page.locator('[data-density-button="grid"]').click();
    await page.locator('[data-view-button="directors"]').click();
    const original = page.locator(`[data-dashboard-panel="directors"] a.card${film}`);
    await expect(original.locator('.tag')).toHaveText([first, second, 'Kafka', '+7']);
  });
}
