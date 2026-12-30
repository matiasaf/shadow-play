import { expect, test } from './fixtures';

test('language scroll', async ({ page, pause, glide }) => {
  const switchTo = async (lang: string) => {
    await page.locator(`.lang-switch a[hreflang="${lang}"]`).click();
    await expect(page.locator('html')).toHaveAttribute('lang', lang);
    await pause(1500);
  };

  await page.goto('/films/heat/');
  await pause(500);
  await glide(2300);
  await pause(1100);
  await switchTo('es');
  await switchTo('en');

  await page.goto('/?view=themes&sort=alpha');
  await page.locator('[data-scroll-key="friendship"]').evaluate((el) =>
    window.scrollTo({ top: el.getBoundingClientRect().top + scrollY - innerHeight * 0.32, behavior: 'instant' })
  );
  await pause(1300);
  await switchTo('es');
});
