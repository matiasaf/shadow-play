import { test } from './fixtures';

test('secondary text', async ({ page, pause, glide }) => {
  await page.goto('/');
  const card = page.locator('.card:visible').first();
  await card.locator('.card-kicker').evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
  await pause();
  await card.locator('.card-meta').hover();
  await pause(1200);

  await page.goto('/films/after-hours/');
  await pause(1200);
  await page.locator('.study-outline a').first().hover();
  await glide(240);
  await pause(1200);

  await page.goto('/es/up-next/');
  await page.locator('.upnext-card').first().evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
  await pause(1600);
});
