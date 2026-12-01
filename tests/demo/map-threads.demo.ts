import { expect, test } from './fixtures';

// Follow one theme at a time: pick the biggest one, watch its thread draw and the view fit,
// open a film from the theme's dossier, then jump to another theme from that film's tags.
// Recorded as demos/map-threads.{mp4,gif}.
test('map threads', async ({ page, pause }) => {
  await page.goto('/map/');
  await expect(page.locator('#map-workspace')).toHaveAttribute('data-map-ready', 'true');
  await page.getByRole('button', { name: 'Maximize map' }).click();
  await expect(page.locator('#map-workspace')).toHaveClass(/is-expanded/);
  await pause(1000);

  const picker = page.locator('#map-theme');
  const biggest = (await picker.locator('option:not([value=""])').first().getAttribute('value'))!;
  await picker.hover();
  await pause(400);
  await picker.selectOption(biggest);
  await expect(page.locator('#panel-title')).toHaveText(biggest);
  await pause(2200);

  const film = page.locator('#panel-conns .relation-theme .relation-focus').nth(3);
  await film.hover();
  await pause(500);
  await film.click();
  await expect(page.locator('#graph .node.is-active')).toHaveCount(1);
  await pause(1800);

  const other = page.locator('#panel-tags .tag-thread-button').filter({ hasNotText: biggest }).first();
  const tag = (await other.textContent())!;
  await other.hover();
  await pause(500);
  await other.click();
  await expect(page.locator('#panel-title')).toHaveText(tag);
  await pause(2200);
});
