import { expect, test } from './fixtures';

test('study search', async ({ page, pause }) => {
  await page.goto('/');
  await page.keyboard.press('/');
  const input = page.locator('[data-search-input]');
  await input.pressSequentially('Simmel', { delay: 150 });
  await expect(page.locator('.search-excerpt').first()).toContainText('Georg Simmel');
  await pause(1800);
  await input.press('Enter');
  await expect(page.locator('#main h1')).toContainText('Cliff Booth');
  await pause(1200);
});
