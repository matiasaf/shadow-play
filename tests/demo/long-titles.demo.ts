import { expect, test } from './fixtures';

// Long titles on a phone: whole words, inside the page.
test.use({ viewport: { width: 390, height: 844 }, video: { mode: 'on', size: { width: 390, height: 844 } } });

test('long titles', async ({ page, pause }) => {
  for (const path of [
    '/films/oppenheimer/',
    '/es/films/the-further-mis-adventures-of-cliff-booth/',
    '/directors/christopher-nolan/',
    '/films/heat/',
  ]) {
    await page.goto(path);
    await expect(page.locator('#main h1')).toBeVisible();
    await pause(1700);
  }
});
