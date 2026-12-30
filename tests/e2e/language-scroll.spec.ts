import { expect, test, type Locator, type Page } from '@playwright/test';

const switchTo = async (page: Page, lang: 'en' | 'es') => {
  await page.locator(`.lang-switch a[hreflang="${lang}"]`).click();
  await expect(page.locator('html')).toHaveAttribute('lang', lang);
};

/** Puts the top of a block at a quarter of the viewport, where someone would be reading it. */
const readAt = (block: Locator) =>
  block.evaluate((el) =>
    window.scrollTo({
      top: el.getBoundingClientRect().top + window.scrollY - window.innerHeight * 0.25,
      behavior: 'instant',
    })
  );

/** The block is where the reader left it; translations of a paragraph differ by a few lines. */
const expectAtReadingHeight = (block: Locator) =>
  expect
    .poll(() => block.evaluate((el) => Math.abs(el.getBoundingClientRect().top - window.innerHeight * 0.25)))
    .toBeLessThan(60);

for (const viewport of [
  { width: 1280, height: 800 },
  { width: 390, height: 844 },
]) {
  test.describe(`at ${viewport.width}px`, () => {
    test.use({ viewport });

    test('a film study stays on the same paragraph in both directions', async ({ page }) => {
      await page.goto('/films/heat/');
      const paragraph = page.locator('#study-notes > h2:nth-of-type(4) + p');

      await readAt(paragraph);
      await switchTo(page, 'es');
      await expectAtReadingHeight(paragraph);

      await switchTo(page, 'en');
      await expectAtReadingHeight(paragraph);
    });

    test('Up Next stays on the same card and keeps its filter', async ({ page }) => {
      await page.goto('/up-next/?on=any');
      const id = await page.locator('.upnext-card:not([hidden])').nth(4).getAttribute('id');
      const card = page.locator(`[id="${id}"]`);

      await readAt(card);
      await switchTo(page, 'es');
      await expect(page).toHaveURL(/\/es\/up-next\/\?on=any$/);
      await expectAtReadingHeight(card);
    });
  });
}

test('a director page stays on the same section', async ({ page }) => {
  await page.goto('/directors/michael-mann/');
  const obsessions = page.locator('#director-essay h2').nth(1);
  await readAt(obsessions);
  await switchTo(page, 'es');
  await expectAtReadingHeight(obsessions);
});

test('the archive keeps its view and lands on the same theme', async ({ page }) => {
  await page.goto('/?view=themes&sort=alpha');
  // "friendship" and "amistad" sit far apart in the two alphabetical orders.
  const theme = page.locator('[data-dashboard-panel="themes"] [data-scroll-key="friendship"]');
  await expect(theme.locator('h3').first()).toHaveText('friendship');
  await readAt(theme);

  await switchTo(page, 'es');
  await expect(page).toHaveURL(/\/es\/?\?view=themes&sort=alpha$/);
  await expect(theme.locator('h3').first()).toHaveText('amistad');
  await expectAtReadingHeight(theme);
});

test('the position survives a redirect to the trailing slash', async ({ page }) => {
  await page.route(/\/es$/, (route) => route.fulfill({ status: 308, headers: { location: '/es/' } }));
  await page.goto('/');
  const group = page.locator('[data-scroll-key="michael-mann"]').first();
  await readAt(group);
  await switchTo(page, 'es');
  await expect(page).toHaveURL(/\/es\/$/);
  await expectAtReadingHeight(group);
});

test('the map keeps its view and its selected node', async ({ page }) => {
  await page.goto('/map/?mode=timeline#film:heat');
  await switchTo(page, 'es');
  await expect(page).toHaveURL(/\/es\/map\/\?mode=timeline#film:heat$/);
});

test('the top stays at the top, and ordinary links open there', async ({ page }) => {
  await page.goto('/films/heat/');
  await switchTo(page, 'es');
  expect(await page.evaluate(() => window.scrollY)).toBe(0);

  await readAt(page.locator('#study-connections'));
  await page.locator('#study-connections a[href^="/es/films/"]').first().click();
  await expect(page).not.toHaveURL(/heat/);
  await page.waitForLoadState('load');
  expect(await page.evaluate(() => window.scrollY)).toBe(0);
});

test('a hash to a section does not pull the reader back to it', async ({ page }) => {
  await page.goto('/films/heat/#study-notes');
  // The browser glides to the hash; until it settles, it would undo the scroll below.
  let last = -1;
  await expect
    .poll(async () => {
      const now = await page.evaluate(() => window.scrollY);
      const settled = now > 0 && now === last;
      last = now;
      return settled;
    }, { intervals: [250] })
    .toBe(true);
  const connections = page.locator('#study-connections');
  await readAt(connections);
  await switchTo(page, 'es');
  await expect(page).toHaveURL(/\/es\/films\/heat\/$/);
  await expectAtReadingHeight(connections);
});

test('Back returns to the other language where the reader was', async ({ page }) => {
  await page.goto('/films/heat/');
  const paragraph = page.locator('#study-notes > h2:nth-of-type(3) + *');
  await readAt(paragraph);
  await switchTo(page, 'es');
  await expectAtReadingHeight(paragraph);
  await page.goBack();
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expectAtReadingHeight(paragraph);
});

test('the reader who scrolls while the page loads is left alone', async ({ page }) => {
  // Hold one image so the page stays in its loading phase.
  let release = () => {};
  const held = new Promise<void>((resolve) => (release = resolve));
  await page.goto('/films/heat/');
  await readAt(page.locator('#study-notes > h2:nth-of-type(3)'));
  await page.route(/heat.*(jpe?g|webp)|_image/, async (route) => {
    await held;
    await route.continue();
  });
  await page.locator('.lang-switch a[hreflang="es"]').click({ noWaitAfter: true });
  await page.waitForURL(/\/es\/films\/heat\/$/, { waitUntil: 'domcontentloaded' });
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(0);

  const before = await page.evaluate(() => window.scrollY);
  await page.mouse.move(600, 400);
  await page.mouse.wheel(0, -400);
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeLessThan(before - 300);
  release();
  await page.waitForLoadState('load');
  await page.waitForTimeout(200);
  expect(await page.evaluate(() => window.scrollY)).toBeLessThan(before - 300);
});

test('a 404 still switches to each home, at the top', async ({ page }) => {
  await page.goto('/nope/?view=themes');
  await switchTo(page, 'es');
  await expect(page).toHaveURL(/\/es\/?$/);
});
