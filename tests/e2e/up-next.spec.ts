import { expect, test, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';

type Availability = { flatrate: string[]; rent: string[] };
const { films } = JSON.parse(
  readFileSync(new URL('../../src/data/streaming.json', import.meta.url), 'utf8')
) as { films: Record<string, Availability> };

const filter = (page: Page) => page.locator('[data-upnext-service]');
const visibleSlugs = (page: Page) =>
  page.locator('.upnext-card:visible').evaluateAll((cards) => cards.map((card) => card.id).sort());

// streaming.json may keep films that have left the list, so only count the ones on the page.
async function queued(page: Page, matches: (film: Availability) => boolean) {
  const slugs = await page.locator('.upnext-card').evaluateAll((cards) => cards.map((card) => card.id));
  return slugs.filter((slug) => films[slug] && matches(films[slug])).sort();
}

test('the filter lists each subscription service and narrows the films to it', async ({ page }) => {
  await page.goto('/up-next/');
  const options = await filter(page)
    .locator('option')
    .evaluateAll((nodes) => nodes.map((node) => (node as HTMLOptionElement).value));
  const slugs = await queued(page, () => true);
  const services = new Set(slugs.flatMap((slug) => films[slug].flatrate));
  expect(options.slice(0, 2)).toEqual(['', 'any']);
  expect(options.slice(2).sort()).toEqual([...services].sort());

  const service = options[2];
  await filter(page).selectOption(service);
  const expected = await queued(page, (film) => film.flatrate.includes(service));
  expect(await visibleSlugs(page)).toEqual(expected);
  await expect(page.locator('[data-upnext-count]')).toHaveText(
    expected.length === 1 ? '1 film' : `${expected.length} films`
  );
  expect(new URL(page.url()).searchParams.get('on')).toBe(service);
});

test('any subscription leaves out films that are only for rent', async ({ page }) => {
  await page.goto('/up-next/?on=any');
  await expect(filter(page)).toHaveValue('any');
  const rentOnly = await queued(page, (film) => film.flatrate.length === 0 && film.rent.length > 0);
  expect(rentOnly.length).toBeGreaterThan(0);

  const visible = await visibleSlugs(page);
  expect(visible).toEqual(await queued(page, (film) => film.flatrate.length > 0));
  for (const slug of rentOnly) expect(visible).not.toContain(slug);
});

test('empty threads disappear and the counts follow the filter', async ({ page }) => {
  await page.goto('/up-next/');
  const all = await page.locator('.upnext-thread:visible').count();
  await filter(page).selectOption('HBO Max');

  const threads = page.locator('.upnext-thread:visible');
  expect(await threads.count()).toBeLessThan(all);
  for (const thread of await threads.all()) {
    const cards = await thread.locator('.upnext-card:visible').count();
    expect(cards).toBeGreaterThan(0);
    await expect(thread.locator('.upnext-thread-count')).toHaveText(String(cards).padStart(2, '0'));
  }
});

test('clear restores the list, the URL and the focus', async ({ page }) => {
  await page.goto('/es/up-next/?on=any');
  const total = await page.locator('.upnext-card').count();
  const clear = page.getByRole('button', { name: 'Limpiar filtro' });
  await clear.click();

  await expect(clear).toBeHidden();
  await expect(filter(page)).toBeFocused();
  await expect(page.locator('.upnext-card:visible')).toHaveCount(total);
  await expect(page.locator('[data-upnext-count]')).toHaveText(`${total} películas`);
  expect(new URL(page.url()).search).toBe('');
});

test('an unknown service in the URL is ignored', async ({ page }) => {
  await page.goto('/up-next/?on=Blockbuster');
  await expect(filter(page)).toHaveValue('');
  await expect(page.locator('.upnext-card:visible')).toHaveCount(await page.locator('.upnext-card').count());
});

test('a link to a card shows it even when the filter would hide it', async ({ page }) => {
  await page.goto('/up-next/?on=any#winter-light');
  await expect(page.locator('#winter-light')).toBeInViewport();
  await expect(filter(page)).toHaveValue('');

  // Same page: a filter first, then a hash link (as the site search does).
  await filter(page).selectOption('any');
  expect(new URL(page.url()).hash).toBe('');
  await expect(page.locator('#winter-light')).toBeHidden();
  await page.evaluate(() => (location.hash = '#winter-light'));
  await expect(page.locator('#winter-light')).toBeInViewport();
});

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false });

  test('the full list is shown and the filter stays hidden', async ({ page }) => {
    await page.goto('/up-next/?on=any');
    await expect(page.locator('[data-upnext-filter]')).toBeHidden();
    await expect(page.locator('#winter-light')).toBeVisible();
  });
});
