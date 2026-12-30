import { expect, test, type Locator } from '@playwright/test';

// Sample the rendered colors so CSS color-mix() works as well as rgb().
async function expectContrast(text: Locator, surface: Locator) {
  const background = await surface.evaluate(el => getComputedStyle(el).backgroundColor);
  const ratio = await text.evaluate((el, background) => {
    const ctx = document.createElement('canvas').getContext('2d')!;
    function luminance(color: string) {
      ctx.fillStyle = color;
      ctx.fillRect(0, 0, 1, 1);
      const [r, g, b] = Array.from(ctx.getImageData(0, 0, 1, 1).data, channel => {
        const c = channel / 255;
        return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
      });
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    }
    const bg = luminance(background);
    return (luminance(getComputedStyle(el).color) + 0.05) / (bg + 0.05);
  }, background);
  expect(ratio, text.toString()).toBeGreaterThanOrEqual(4.5);
}

for (const prefix of ['', '/es']) {
  test(`metadata and study navigation reflow in ${prefix || '/'}`, async ({ page }) => {
    for (const [route, labels] of [
      ['/', '.card-topline span, .card-kicker span, .card-meta, .tag'],
      ['/films/after-hours/', '.film-meta, .dossier-row span, .tag, .study-rail a'],
      ['/up-next/', '.upnext-card-kicker, .upnext-label, .upnext-tags li'],
    ]) {
      await page.goto(prefix + route);
      await page.evaluate(() => document.fonts.ready);
      // 512 CSS pixels is the layout width at 200% zoom on a 1024px screen.
      for (const width of [1024, 512, 390]) {
        await page.setViewportSize({ width, height: width === 512 ? 332 : 664 });
        if (route === '/' && width === 512) {
          await page.locator('#dashboard-directors .group-toggle').evaluateAll(buttons => {
            for (const button of buttons) (button as HTMLButtonElement).click();
          });
        }
        const visible = page.locator(labels).filter({ visible: true });
        await expect(visible.first()).toBeVisible();
        const issues = await visible.evaluateAll(elements =>
          elements.filter(el =>
            parseFloat(getComputedStyle(el).fontSize) < (el.closest('.study-rail') ? 13 : 12)
            || el.scrollWidth > el.clientWidth + 1
          ).map(el => el.textContent)
        );
        expect(issues, `${route} at ${width}px`).toEqual([]);
        expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
      }
    }
  });

  test(`secondary text stays readable across states in ${prefix || '/'}`, async ({ page }) => {
    await page.setViewportSize({ width: 1024, height: 664 });
    await page.goto(prefix + '/');
    await page.addStyleTag({ content: '* { transition: none !important }' });
    for (const selected of ['true', 'false']) {
      const tab = page.locator(`[role="tab"][aria-selected="${selected}"]`).first();
      await expectContrast(tab, tab);
    }
    const card = page.locator('.card:visible').first();
    await expectContrast(card.locator('.card-topline'), card);
    await card.hover();
    await expectContrast(card.locator('.card-topline'), card);
    await expectContrast(card.locator('.card-topline span').last(), card);
    await page.goto(prefix + '/films/after-hours/');
    const link = page.locator('.study-outline a').first();
    // Focus would start a smooth scroll that can move the link out from under the pointer.
    await link.evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
    await link.focus();
    await expect(link).toBeFocused();
    await expect(link).toHaveCSS('outline-style', 'solid');
    await link.hover();
    await expect(link).toHaveCSS('color', 'rgb(244, 208, 138)');
    await page.goto(prefix + '/up-next/');
    const next = page.locator('.upnext-card').first();
    await expectContrast(next.locator('.upnext-label').first(), next);
    await expectContrast(next.locator('.upnext-tags li').first(), next);
  });
}
