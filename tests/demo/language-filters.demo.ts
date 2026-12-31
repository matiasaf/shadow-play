import { expect, test } from './fixtures';

// Theme, country and map thread keep their value across languages, recorded as
// demos/language-filters.{mp4,gif}. The address is drawn on the page to show the values.
test('language filters', async ({ page, pause }) => {
  await page.addInitScript(() => {
    addEventListener('DOMContentLoaded', () => {
      const box = document.createElement('div');
      box.style.cssText =
        'position:fixed;left:50%;bottom:18px;transform:translateX(-50%);z-index:2147483646;padding:8px 14px;' +
        'background:#111;color:#fff;border:1px solid #888;font:16px/1.3 monospace;white-space:nowrap;pointer-events:none';
      document.body.append(box);
      setInterval(() => (box.textContent = decodeURIComponent((location.pathname + location.search).replaceAll('+', ' '))), 100);
    });
  });
  const switchTo = async (lang: string) => {
    await page.locator(`.lang-switch a[hreflang="${lang}"]`).click();
    await expect(page.locator('html')).toHaveAttribute('lang', lang);
    await pause(1400);
  };

  await page.goto('/?view=themes');
  await page.locator('.dashboard-controls').evaluate((el) =>
    window.scrollTo({ top: el.getBoundingClientRect().top + scrollY - 120, behavior: 'instant' })
  );
  await pause(500);
  await page.locator('[data-dashboard-filter="theme"]').selectOption('identity');
  await pause(500);
  await page.locator('[data-dashboard-filter="country"]').selectOption('United States');
  await pause(1000);
  await switchTo('es');
  await switchTo('en');

  await page.goto('/map/?tag=identity');
  await pause(1300);
  await switchTo('es');
});
