import { expect, test } from '@playwright/test';

for (const prefix of ['', '/es']) {
  for (const route of ['/', '/films/heat/', '/directors/', '/directors/michael-mann/', '/map/', '/up-next/', '/404/']) {
    test(`heading and button fonts on ${prefix + route}`, async ({ page }) => {
      await page.goto(prefix + route);
      const title = page.locator('#main h1');
      await expect(title).toHaveCSS('font-family', /Playfair Display/);
      await expect(title).toHaveCSS('font-weight', '900');
      await expect(title).toHaveCSS('text-transform', 'uppercase');
      await page.evaluate(() => document.fonts.ready);
      for (const width of [320, 390, 512, 768, 901, 1024, 1280, 1440]) {
        await page.setViewportSize({ width, height: 800 });
        const { overflow, split } = await title.evaluate(el => {
          const nodes = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
          const range = document.createRange();
          const split: string[] = [];
          while (nodes.nextNode()) {
            const node = nodes.currentNode;
            for (const word of node.textContent!.matchAll(/\S+/g)) {
              range.setStart(node, word.index);
              range.setEnd(node, word.index + word[0].length);
              if (range.getClientRects().length > 1) split.push(word[0]);
            }
          }
          return { overflow: el.scrollWidth - el.parentElement!.clientWidth, split };
        });
        expect.soft(split, String(width)).toEqual([]);
        expect.soft(overflow, String(width)).toBeLessThanOrEqual(0);
        if (route === '/' && (width === 390 || width === 1280)) {
          const gap = await title.evaluate(el => el.nextElementSibling!.getBoundingClientRect().top - el.getBoundingClientRect().bottom);
          expect(gap).toBeGreaterThan(12);
        }
      }
      const defaults = await page.locator('main button:visible, .site-header button:visible').evaluateAll(buttons =>
        buttons.filter(b => !/Playfair Display|JetBrains Mono|Source Serif 4/.test(getComputedStyle(b).fontFamily))
          .map(b => b.textContent)
      );
      expect(defaults).toEqual([]);
    });
  }
}
