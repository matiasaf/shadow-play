import { expect, test } from './fixtures';

test('Clint Eastwood', async ({ page, pause, glide }) => {
  await page.goto('/es/films/rio-bravo/#study-connections');
  const study = page.locator('#study-connections a[href="/es/films/unforgiven/"]');
  await expect(study).toBeVisible();
  await study.scrollIntoViewIfNeeded();
  await pause(1400);
  await study.click();
  const director = page.locator('.director-link');
  await expect(director).toHaveText('Clint Eastwood');
  await pause(1100);
  await director.click();
  await expect(page.locator('#director-essay')).toContainText('Los puentes de Madison');
  await pause(1600);
  await glide(980);
  await pause(1700);
  await page.locator('.lang-switch a[hreflang="en"]').click();
  await expect(page.locator('#director-essay')).toContainText('The Bridges of Madison County');
  await pause(1400);
});
