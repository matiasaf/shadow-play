import { test } from './fixtures';

const phone = { width: 390, height: 844 };
test.use({ viewport: phone, video: { mode: 'on', size: phone } });

test('mobile groups', async ({ page, pause, glide }) => {
  await page.goto('/?view=themes&sort=alpha#archive');
  const theme = page.locator('#dashboard-themes .group-toggle').nth(2);
  await theme.evaluate(el => el.scrollIntoView({ block: 'center' }));
  await pause();
  await theme.click();
  await pause();
  await glide(250);
  await pause();
  await page.locator('.lang-switch [hreflang="es"]').click();
  await pause(1300);
  await page.goto('/map/?view=list');
  const director = page.locator('.map-list-director .group-toggle').nth(2);
  await director.evaluate(el => el.scrollIntoView({ block: 'center' }));
  await pause();
  await director.click();
  await pause();
  await glide(270);
  await pause();
});
