import { expect, test, type Page } from '@playwright/test';

// Themes and countries are written in each language, so the switch has to translate them.
const switchTo = async (page: Page, lang: 'en' | 'es') => {
  await page.locator(`.lang-switch a[hreflang="${lang}"]`).click();
  await expect(page.locator('html')).toHaveAttribute('lang', lang);
};
const param = (page: Page, name: string) => new URL(page.url()).searchParams.get(name);
const shownFilms = (page: Page) =>
  page
    .locator('[data-dashboard-panel="themes"] .dashboard-card:not([hidden]) a.card')
    .evaluateAll((links) => [
      ...new Set(links.map((link) => (link as HTMLAnchorElement).pathname.match(/\/films\/([^/]+)/)![1])),
    ].sort());

for (const { name, en, es } of [
  { name: 'theme', en: 'identity', es: 'identidad' },
  { name: 'country', en: 'South Korea', es: 'Corea del Sur' },
]) {
  test(`the ${name} filter survives the language switch in both directions`, async ({ page }) => {
    const select = page.locator(`[data-dashboard-filter="${name}"]`);
    await page.goto(`/?view=themes&${name}=${encodeURIComponent(en)}`);
    await expect(select).toHaveValue(en);
    const films = await shownFilms(page);
    expect(films.length).toBeGreaterThan(0);

    await switchTo(page, 'es');
    await expect(select).toHaveValue(es);
    expect(param(page, name)).toBe(es);
    expect(param(page, 'view')).toBe('themes');
    expect(await shownFilms(page)).toEqual(films);

    await switchTo(page, 'en');
    await expect(select).toHaveValue(en);
    expect(param(page, name)).toBe(en);
    expect(await shownFilms(page)).toEqual(films);
  });
}

test('theme and country are translated together', async ({ page }) => {
  await page.goto('/?theme=identity&country=United+States&sort=alpha');
  await switchTo(page, 'es');
  await expect(page.locator('[data-dashboard-filter="theme"]')).toHaveValue('identidad');
  await expect(page.locator('[data-dashboard-filter="country"]')).toHaveValue('Estados Unidos');
  await expect(page.locator('[data-dashboard-sort]')).toHaveValue('alpha');
});

for (const view of ['', '&view=list']) {
  test(`the map thread survives the language switch in both directions${view && ' in the list'}`, async ({ page }) => {
    const picker = page.locator('#map-theme');
    await page.goto(`/map/?tag=identity${view}`);
    await expect(picker).toHaveValue('identity');

    await switchTo(page, 'es');
    await expect(picker).toHaveValue('identidad');
    expect(param(page, 'tag')).toBe('identidad');

    await switchTo(page, 'en');
    await expect(picker).toHaveValue('identity');
    expect(param(page, 'tag')).toBe('identity');
  });
}

test('every theme and country has a counterpart in the other language', async ({ page }) => {
  for (const path of ['/', '/es/', '/map/', '/es/map/']) {
    await page.goto(path);
    const options = page.locator('select[data-localized-param] option:not([value=""])');
    expect(await options.count()).toBeGreaterThan(0);
    await expect(page.locator('select[data-localized-param] option:not([value=""]):not([data-translation])')).toHaveCount(0);
  }
});

test('a value in neither language is ignored without errors after switching', async ({ page }) => {
  const errors: Error[] = [];
  page.on('pageerror', (error) => errors.push(error));

  await page.goto('/?theme=does-not-exist&country=nowhere');
  await switchTo(page, 'es');
  await expect(page.locator('[data-dashboard-filter="theme"]')).toHaveValue('');
  await expect(page.locator('[data-dashboard-filter="country"]')).toHaveValue('');

  await page.goto('/map/?tag=does-not-exist');
  await switchTo(page, 'es');
  await expect(page.locator('#map-theme')).toHaveValue('');
  expect(errors).toEqual([]);
});
