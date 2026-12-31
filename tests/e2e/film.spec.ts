import { expect, test } from '@playwright/test';

test('film study shows its frame, connections and links onward', async ({ page }) => {
  await page.goto('/films/heat/');

  await expect(page.getByRole('heading', { level: 1, name: 'Heat' })).toBeVisible();
  await expect(page.getByRole('img', { name: 'Frame from Heat', exact: true })).toBeVisible();

  const connections = page.locator('#study-connections');
  await expect(connections.getByRole('heading', { level: 2, name: 'Connections' })).toBeVisible();

  const firstLink = connections.locator('a[href^="/films/"]').first();
  const href = await firstLink.getAttribute('href');
  expect(href).toMatch(/^\/films\/[a-z0-9-]+\/$/);

  await firstLink.click();
  await expect(page).toHaveURL(new RegExp(`${href}$`));
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
});

test('the original title shows only when it differs', async ({ page }) => {
  const original = page.locator('.film-heading .original');

  await page.goto('/films/the-further-mis-adventures-of-cliff-booth/');
  await expect(page.locator('#main h1')).toHaveText('The Further Mis-Adventures of Cliff Booth');
  await expect(original).toHaveCount(0);

  await page.goto('/es/films/the-further-mis-adventures-of-cliff-booth/');
  await expect(page.locator('#main h1')).toHaveText('Las nuevas desventuras de Cliff Booth');
  await expect(original).toHaveText('The Further Mis-Adventures of Cliff Booth');
});

test('language switch keeps the same film', async ({ page }) => {
  await page.goto('/films/heat/');

  await page.locator('.lang-switch a[hreflang="es"]').click();
  await expect(page).toHaveURL(/\/es\/films\/heat\/$/);
  await expect(page.locator('html')).toHaveAttribute('lang', 'es');
  await expect(page.getByRole('img', { name: 'Fotograma de Heat', exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { level: 2, name: 'Conexiones' })).toBeVisible();

  await page.locator('.lang-switch a[hreflang="en"]').click();
  await expect(page).toHaveURL(/\/films\/heat\/$/);
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
});

test('film study shows its reading time in both languages', async ({ page }) => {
  await page.goto('/films/heat/');
  await expect(page.locator('.film-reading-time')).toHaveText(/^\d+ min read$/);

  await page.goto('/es/films/heat/');
  await expect(page.locator('.film-reading-time')).toHaveText(/^\d+ min de lectura$/);
});

test('study rail outlines the essay and highlights the section in view', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/films/heat/');

  const rail = page.getByRole('complementary', { name: 'Study navigation' });
  const outlineLink = rail.locator('a[href="#the-central-idea"]');
  await expect(outlineLink).toBeVisible();
  await expect(outlineLink).toHaveText('The central idea');

  // Put a target a little above the reading line (40% down the viewport), instantly.
  const readAt = (selector: string) =>
    page.locator(selector).evaluate((el) =>
      window.scrollTo({
        top: el.getBoundingClientRect().top + window.scrollY - window.innerHeight * 0.3,
        behavior: 'instant',
      })
    );

  await readAt('#the-central-idea');
  await expect(outlineLink).toHaveAttribute('aria-current', 'true');

  await readAt('#study-connections');
  await expect(rail.locator('a[href="#study-connections"]')).toHaveAttribute('aria-current', 'true');
  await expect(outlineLink).not.toHaveAttribute('aria-current', 'true');
});

test('pager moves to the neighbouring studies in archive order', async ({ page }) => {
  const caseNumber = async () =>
    Number((await page.locator('.film-dossier .dossier-row strong').first().textContent())?.replace(/\D/g, ''));

  // Heat is the oldest study: only "Next study" exists.
  await page.goto('/films/heat/');
  const pager = page.getByRole('navigation', { name: 'More studies' });
  await expect(pager.locator('[data-pager="previous"]')).toHaveCount(0);
  const start = await caseNumber();

  await pager.getByRole('link', { name: /Next study/ }).click();
  await expect(page).not.toHaveURL(/\/films\/heat\/$/);
  expect(await caseNumber()).toBe(start + 1);

  await page.getByRole('navigation', { name: 'More studies' }).getByRole('link', { name: /Previous study/ }).click();
  await expect(page).toHaveURL(/\/films\/heat\/$/);
  expect(await caseNumber()).toBe(start);
});

test('back link returns to the archive the reader came from', async ({ page }) => {
  await page.goto('/?view=journal');
  await page.locator('a[href^="/films/"]').first().click();
  await expect(page).toHaveURL(/\/films\/[a-z0-9-]+\/$/);

  const back = page.locator('[data-back-link]');
  await expect(back).toHaveAttribute('href', /\?view=journal/);
  await back.click();
  await expect(page).toHaveURL(/\?view=journal/);
});

test('back link falls back to the archive home when opened directly', async ({ page }) => {
  await page.goto('/es/films/heat/');
  await expect(page.locator('[data-back-link]')).toHaveAttribute('href', /^\/es\/?$/);
});

for (const { path, home } of [
  { path: '/films/heat/', home: '/' },
  { path: '/es/films/heat/', home: '/es/' },
  { path: '/directors/michael-mann/', home: '/' },
]) {
  test(`theme tags on ${path} open the archive filtered by that theme`, async ({ page }) => {
    await page.goto(path);
    const tagLink = page.locator('.dossier-tags a.tag, .director-dossier-tags a.tag').first();
    const tag = (await tagLink.getAttribute('href'))!.match(/theme=([^&#]+)/)![1];
    const theme = decodeURIComponent(tag);

    await tagLink.click();
    await expect(page).toHaveURL((url) => url.pathname === home && url.searchParams.get('theme') === theme);
    expect(new URL(page.url()).searchParams.get('view')).toBe('themes');

    await expect(page.locator('[data-view-button="themes"]')).toHaveAttribute('aria-selected', 'true');
    await expect(page.locator('[data-dashboard-filter="theme"]')).toHaveValue(theme);

    const cards = page.locator('[data-dashboard-panel="themes"] .dashboard-card:not([hidden])');
    await expect(cards.first()).toBeVisible();
    const tags = await cards.evaluateAll((nodes) => nodes.map((node) => (node as HTMLElement).dataset.tags ?? ''));
    for (const list of tags) expect(list.split('|')).toContain(theme);
  });
}

// Heat is dated 2026-06-01. The dev server runs west of UTC (see playwright.config.ts), where
// reading that UTC-midnight date in local time would give May 31.
test('the watched date is the calendar date of the study', async ({ page }) => {
  await page.goto('/films/heat/');
  await expect(page.locator('.selected-film-hero .watched')).toContainText('June 1, 2026');

  await page.goto('/es/films/heat/');
  await expect(page.locator('.selected-film-hero .watched')).toContainText('1 de junio de 2026');

  await page.goto('/?view=journal');
  const heatGroup = page
    .locator('[data-dashboard-panel="journal"] [data-dashboard-group]')
    .filter({ has: page.locator('a[href="/films/heat/"]') });
  await expect(heatGroup.locator('h3')).toHaveText('June 2026');
});

for (const { lang, path, upNext, heading } of [
  { lang: 'en', path: '/films/heat/', upNext: '/up-next/', heading: 'Where it leads' },
  { lang: 'es', path: '/es/films/heat/', upNext: '/es/up-next/', heading: 'Hacia dónde lleva' },
]) {
  test(`a study lists the Up Next films it seeded (${lang})`, async ({ page }) => {
    // Up Next is the reference: every card whose seeds link back to this study.
    await page.goto(upNext);
    const expected = await page
      .locator('.upnext-card')
      .filter({ has: page.locator(`.upnext-seeds a[href="${path}"]`) })
      .evaluateAll((cards) => cards.map((card) => card.id));
    expect(expected.length).toBeGreaterThan(1);

    await page.goto(path);
    const section = page.locator('#study-leads-to');
    await expect(section.getByRole('heading', { level: 2, name: heading })).toBeVisible();
    await expect(page.locator('.study-rail a[href="#study-leads-to"]')).toHaveText(heading);
    const links = section.locator('a');
    const hrefs = await links.evaluateAll((nodes) => nodes.map((node) => node.getAttribute('href')));
    // Threads regroup the cards on Up Next, so compare the set, not the order.
    expect([...hrefs].sort()).toEqual(expected.map((slug) => `${upNext}#${slug}`).sort());

    // The card it opens sits below the sticky header.
    await links.last().click();
    const card = page.locator(hrefs.at(-1)!.replace(/^[^#]*/, ''));
    await expect(card).toBeInViewport();
    const header = (await page.locator('.site-header').boundingBox())!;
    await expect
      .poll(async () => (await card.boundingBox())!.y)
      .toBeGreaterThanOrEqual(header.y + header.height);
  });
}

test('a study that seeded nothing has no "Where it leads" section', async ({ page }) => {
  await page.goto('/films/after-hours/');
  await expect(page.locator('#study-connections')).toBeVisible();
  await expect(page.locator('#study-leads-to')).toHaveCount(0);
  await expect(page.locator('.study-rail a[href="#study-leads-to"]')).toHaveCount(0);
});
