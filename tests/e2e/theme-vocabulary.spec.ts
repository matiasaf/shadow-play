import { expect, test, type Page } from '@playwright/test';

// Tags are translated by hand in each file, so a drifting translation would split a theme
// in one language only. Compare which films each theme groups, ignoring the theme's name.
const groupings = (themes: Record<string, string[]>) =>
  Object.values(themes)
    .map((films) => [...new Set(films)].sort().join(','))
    .sort();

/** Films per theme, as the archive filter matches them. */
async function archiveThemes(page: Page, path: string) {
  await page.goto(`${path}?view=themes`); // the panel's cards are only rendered once opened
  await expect(page.locator('[data-dashboard-panel="themes"] .dashboard-card').first()).toBeAttached();
  const { options, cards } = await page.evaluate(() => ({
    options: [...document.querySelectorAll<HTMLOptionElement>('[data-dashboard-filter="theme"] option')]
      .map((option) => option.value)
      .filter(Boolean),
    cards: [...document.querySelectorAll<HTMLElement>('[data-dashboard-panel="themes"] .dashboard-card')].map(
      (card) => ({
        film: card.querySelector<HTMLAnchorElement>('a.card')!.pathname.match(/\/films\/([^/]+)/)![1]!,
        tags: (card.dataset.tags ?? '').split('|'),
      })
    ),
  }));
  return Object.fromEntries(
    options.map((theme) => [theme, cards.filter((card) => card.tags.includes(theme)).map((card) => card.film)])
  );
}

/** Films per thread, from the graph data the map draws. */
async function mapThreads(page: Page, path: string): Promise<Record<string, string[]>> {
  await page.goto(path);
  return JSON.parse((await page.locator('#graph-data').textContent())!).tags;
}

test('the archive theme filter groups the same films in both languages', async ({ page }) => {
  const en = await archiveThemes(page, '/');
  const es = await archiveThemes(page, '/es/');
  expect(Object.keys(en).length).toBeGreaterThan(0);
  expect(Object.values(en).every((films) => films.length > 0)).toBe(true);
  expect(groupings(es)).toEqual(groupings(en));
});

test('the map threads group the same films in both languages', async ({ page }) => {
  const en = await mapThreads(page, '/map/');
  const es = await mapThreads(page, '/es/map/');
  expect(Object.keys(en).length).toBeGreaterThan(0);
  expect(groupings(es)).toEqual(groupings(en));
});
