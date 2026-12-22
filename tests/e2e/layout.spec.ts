import { expect, test } from '@playwright/test';

const phone = { width: 390, height: 844 };
const desktop = { width: 1280, height: 800 };

const routes = [
  '/',
  '/es/',
  '/films/heat/',
  '/directors/',
  '/directors/michael-mann/',
  '/map/',
  '/up-next/',
  '/es/up-next/',
];

test.describe('phone layout', () => {
  test.use({ viewport: phone });

  for (const route of routes) {
    test(`no horizontal overflow on ${route}`, async ({ page }) => {
      await page.goto(route);
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - window.innerWidth
      );
      expect(overflow, route).toBeLessThanOrEqual(0);
    });
  }

  test('the sticky header stays compact', async ({ page }) => {
    await page.goto('/');
    const box = await page.locator('.site-header').boundingBox();
    expect(box?.height).toBeLessThanOrEqual(110);
  });
});

test.describe('desktop layout', () => {
  test.use({ viewport: desktop });

  test('the sticky archive controls stay compact', async ({ page }) => {
    await page.goto('/');
    const box = await page.locator('.dashboard-controls').boundingBox();
    expect(box?.height).toBeLessThanOrEqual(90);
  });
});

for (const route of ['/directors/', '/es/directors/']) {
  test(`the heading keeps whole words on ${route}`, async ({ page }) => {
    await page.goto(route);
    const heading = page.locator('.directors-intro h1');
    await expect(heading).toBeVisible();
    await page.evaluate(() => document.fonts.ready);

    for (const width of [320, 390, 512, 768, 901, 1024, 1280, 1440]) {
      await page.setViewportSize({ width, height: 664 });
      const splitWords = await heading.evaluate((title) => {
        const text = title.firstChild!;
        const range = document.createRange();
        const split: string[] = [];
        for (const match of text.textContent!.matchAll(/\S+/g)) {
          range.setStart(text, match.index);
          range.setEnd(text, match.index + match[0].length);
          if (range.getClientRects().length > 1) split.push(match[0]);
        }
        return split;
      });
      expect.soft(splitWords, `${width}px`).toEqual([]);
      const overflow = await heading.evaluate((el) => el.scrollWidth - el.parentElement!.clientWidth);
      expect.soft(overflow, `${width}px`).toBeLessThanOrEqual(0);
    }
  });
}
