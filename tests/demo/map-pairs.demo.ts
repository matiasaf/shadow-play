import { expect, test } from './fixtures';

test('map pairs', async ({ page, pause, glide }) => {
  await page.goto('/map/?view=list');
  const film = page.locator('.map-list-film[data-id="film:after-hours"]');
  await expect(film).toBeVisible();
  await film.evaluate((el) => window.scrollBy(0, el.getBoundingClientRect().top - 100));
  await pause(2000);
  await glide(310);
  await pause(1800);
});
