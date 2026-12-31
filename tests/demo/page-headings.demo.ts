import { test } from './fixtures';

test('page headings', async ({ page, pause }) => {
  for (const path of ['/', '/directors/', '/map/', '/es/up-next/', '/404/']) {
    await page.goto(path);
    await pause(1250);
  }
});
