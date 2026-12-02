import { expect, test } from './fixtures';

// The map also reads as a list: director by director, each film with the connections it
// writes (→) and receives (←). The search box filters it, and "Locate in map" jumps back.
// Recorded as demos/map-list.{mp4,gif}.
test('map list', async ({ page, pause, glide }) => {
  await page.goto('/map/');
  await expect(page.locator('#map-workspace')).toHaveAttribute('data-map-ready', 'true');
  await page.locator('.map-toolbar').scrollIntoViewIfNeeded();
  await pause(800);

  const listButton = page.getByRole('button', { name: 'List', exact: true });
  await listButton.hover();
  await pause(300);
  await listButton.click();
  await expect(page.locator('#map-list')).toBeVisible();
  await pause(1000);

  // Read through the first two directors.
  await glide(900);
  await pause(1200);

  await page.locator('.map-toolbar').scrollIntoViewIfNeeded();
  const search = page.locator('#map-search');
  await search.click();
  await search.pressSequentially('vertigo', { delay: 90 });
  await expect(page.locator('#map-list .map-list-film:visible')).toHaveCount(1);
  await pause(1400);

  const locate = page.locator('.map-list-film[data-id="film:vertigo"] .map-list-locate');
  await locate.hover();
  await pause(400);
  await locate.click();
  await expect(page.locator('#graph .node[data-id="film:vertigo"]')).toHaveClass(/is-active/);
  await page.locator('#graph .node.is-active').scrollIntoViewIfNeeded();
  await pause(2000);
});
