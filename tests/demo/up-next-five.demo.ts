import { expect, test } from './fixtures';

// The five films added to Up Next, each with where it streams in Argentina.
const films = ['burning', 'touch-of-evil', 'zodiac', 'network', 'nueve-reinas'];

test('up next five', async ({ page, pause }) => {
  await page.goto('/es/up-next/');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await pause(800);

  for (const slug of films) {
    const card = page.locator(`#${slug}`);
    await card.evaluate((el) => el.scrollIntoView({ behavior: 'smooth', block: 'center' }));
    await expect(card.locator('.upnext-where-link')).toBeVisible();
    await pause(2000);
  }
});
