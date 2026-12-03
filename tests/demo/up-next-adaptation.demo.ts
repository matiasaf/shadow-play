import { expect, test } from './fixtures';

// Adaptation. is already studied: it left Up Next and lives in the archive.
test('up next adaptation', async ({ page, pause }) => {
  await page.goto('/up-next/');
  await expect(page.locator('#adaptation')).toHaveCount(0);
  await pause(800);

  // The rest of its thread, "The double and identity", stays.
  for (const slug of ['persona', 'synecdoche-new-york']) {
    const card = page.locator(`#${slug}`);
    await card.evaluate((el) => el.scrollIntoView({ behavior: 'smooth', block: 'center' }));
    await pause(1800);
  }

  await page.goto('/films/adaptation/');
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Adaptation');
  await pause(2000);
});
