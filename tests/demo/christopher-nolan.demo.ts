import { expect, test } from './fixtures';

test('Christopher Nolan', async ({ page, pause, glide }) => {
  await page.goto('/es/films/memento/');
  const director = page.locator('.director-link');
  await expect(director).toHaveText('Christopher Nolan');
  await pause(900);
  await director.click();
  await expect(page.locator('#director-essay')).toContainText('El gran truco');
  await pause(1500);
  await glide(1000);
  await pause(1600);
  await page.locator('.lang-switch a[hreflang="en"]').click();
  await expect(page.locator('#director-essay')).toContainText('The Prestige');
  await pause(1500);
});
