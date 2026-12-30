import { expect, test } from './fixtures';

// Search on the maximized map, leave with Escape: the film stays selected.
test('map empty search', async ({ page, pause }) => {
  await page.goto('/map/');
  await expect(page.locator('#map-workspace')).toHaveAttribute('data-map-ready', 'true');
  await page.getByRole('button', { name: 'Maximize map' }).click();
  await pause(900);
  const search = page.locator('#map-search');
  await search.click();
  await search.pressSequentially('heat', { delay: 110 });
  await pause(500);
  await search.press('Enter');
  await expect(page.locator('#panel-title')).toHaveText('Heat');
  await pause(1600);
  await search.press('Escape');
  await expect(page.locator('#map-workspace')).not.toHaveClass(/is-expanded/);
  await page.locator('#panel-title').scrollIntoViewIfNeeded();
  await expect(page.locator('#panel-title')).toHaveText('Heat');
  await pause(2200);
});
