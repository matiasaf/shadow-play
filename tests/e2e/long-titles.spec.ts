import { expect, test } from '@playwright/test';

// Every study is checked, so a new film with a long word in its title can't break the page.
for (const { name, index, links } of [
  { name: 'film', index: '/?density=list', links: '[data-dashboard-panel="directors"] a[href*="/films/"]' },
  { name: 'director', index: '/directors/', links: 'main a[href*="/directors/"]' },
]) {
  for (const lang of ['', '/es']) {
    test(`every ${name} title fits its column in ${lang || '/en'}`, async ({ page }) => {
      test.setTimeout(120_000);
      await page.goto(lang + index);
      const paths = await page
        .locator(links)
        .evaluateAll((nodes) => [...new Set(nodes.map((node) => (node as HTMLAnchorElement).pathname))]);
      expect(paths.length).toBeGreaterThan(20);

      for (const path of paths) {
        await page.goto(path, { waitUntil: 'domcontentloaded' });
        await page.evaluate(() => document.fonts.ready);
        for (const width of [320, 390, 768, 1280]) {
          await page.setViewportSize({ width, height: 800 });
          const { pageOverflow, titleOverflow, splitWords } = await page.locator('#main h1').evaluate((title) => {
            const text = title.firstChild!;
            const range = document.createRange();
            const split: string[] = [];
            // A hyphen is a fair place to break: "Mis-" / "Adventures".
            for (const match of text.textContent!.matchAll(/[^\s-]+-?/g)) {
              range.setStart(text, match.index);
              range.setEnd(text, match.index + match[0].length);
              const lines = new Set([...range.getClientRects()].map((rect) => Math.round(rect.top)));
              if (lines.size > 1) split.push(match[0]);
            }
            return {
              pageOverflow: document.documentElement.scrollWidth - window.innerWidth,
              titleOverflow: title.scrollWidth - title.parentElement!.clientWidth,
              splitWords: split,
            };
          });
          expect.soft(pageOverflow, `${path} page at ${width}px`).toBeLessThanOrEqual(0);
          expect.soft(titleOverflow, `${path} title at ${width}px`).toBeLessThanOrEqual(0);
          expect.soft(splitWords, `${path} words at ${width}px`).toEqual([]);
        }
      }
    });
  }
}

test('short titles keep their full size on phones', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  for (const path of ['/films/heat/', '/directors/spike-lee/']) {
    await page.goto(path);
    // 15vw, the size of the heading before any fitting.
    await expect(page.locator('#main h1')).toHaveCSS('font-size', '58.5px');
  }
});
