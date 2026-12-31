import { test } from './fixtures';

test('study print', async ({ page, pause, glide }) => {
  await page.goto('/films/heat/');
  await pause(900);
  await page.emulateMedia({ media: 'print' });
  await pause(1500);
  await glide(650);
  await pause(1000);
});
