import { expect, test } from './fixtures';

test('David Fincher', async ({ page, pause, glide }) => {
  await page.goto('/es/films/heat/#study-connections');
  const study = page.locator(
    '#study-connections a[href="/es/films/the-further-mis-adventures-of-cliff-booth/"]',
  );
  await expect(study).toBeVisible();
  await study.scrollIntoViewIfNeeded();
  await pause(1400);
  await study.click();
  const director = page.locator('.director-link');
  await expect(director).toHaveText('David Fincher');
  await pause(900);
  await director.click();
  await expect(page.locator('#director-essay')).toContainText('Pecados capitales');
  await pause(1500);
  await glide(980);
  await pause(1500);
  await page.locator('.lang-switch a[hreflang="en"]').click();
  await expect(page.locator('#director-essay')).toContainText('The Social Network');
  await pause(1300);
});
