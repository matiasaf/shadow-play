import { expect, test, type Page } from '@playwright/test';

const trigger = (page: Page) => page.locator('.site-header [data-search-open]');
const dialog = (page: Page) => page.locator('#site-search');
const input = (page: Page) => dialog(page).getByRole('combobox');
const options = (page: Page) => page.locator('#site-search-results [role="option"]');

test('opens with the button and with "/", Escape closes and returns focus', async ({ page }) => {
  await page.goto('/');

  await trigger(page).click();
  await expect(dialog(page)).toBeVisible();
  await expect(input(page)).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(dialog(page)).toBeHidden();
  await expect(trigger(page)).toBeFocused();

  await page.locator('body').click({ position: { x: 5, y: 300 } });
  await page.keyboard.press('/');
  await expect(dialog(page)).toBeVisible();
  await expect(input(page)).toBeFocused();
  await expect(input(page)).toHaveValue('');

  await page.keyboard.press('Escape');
  await page.keyboard.press('ControlOrMeta+k');
  await expect(dialog(page)).toBeVisible();
});

test('a film title ranks first and Enter opens it', async ({ page }) => {
  await page.goto('/directors/');
  await trigger(page).click();
  await input(page).fill('heat');

  const first = options(page).first();
  await expect(first).toContainText('Heat');
  await expect(first).toHaveAttribute('aria-selected', 'true');
  await expect(input(page)).toHaveAttribute('aria-expanded', 'true');
  await expect(input(page)).toHaveAttribute('aria-activedescendant', (await first.getAttribute('id'))!);

  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/films\/heat\/$/);
});

test('arrow keys move the active option', async ({ page }) => {
  await page.goto('/');
  await trigger(page).click();
  await input(page).fill('villeneuve');
  await expect(options(page).nth(1)).toBeVisible();

  await page.keyboard.press('ArrowDown');
  await expect(options(page).nth(1)).toHaveAttribute('aria-selected', 'true');
  await expect(options(page).first()).toHaveAttribute('aria-selected', 'false');
  await page.keyboard.press('ArrowUp');
  await expect(options(page).first()).toHaveAttribute('aria-selected', 'true');
});

test('Spanish search ignores accents and stays in Spanish', async ({ page }) => {
  await page.goto('/es/');
  await trigger(page).click();
  await expect(input(page)).toHaveAttribute('placeholder', 'Películas, directores, próximas…');

  await input(page).fill('vertigo');
  const first = options(page).first();
  await expect(first).toContainText('Vértigo');
  await expect(first.locator('a')).toHaveAttribute('href', '/es/films/vertigo/');

  await input(page).fill('debiles');
  await expect(options(page).first()).toContainText('Sin lugar para los débiles');
});

test('every query word must match', async ({ page }) => {
  await page.goto('/');
  await trigger(page).click();
  await input(page).fill('dune two');
  await expect(options(page)).toHaveCount(1);
  await expect(options(page).first()).toContainText('Dune: Part Two');
});

test('a director query links to the director page', async ({ page }) => {
  await page.goto('/');
  await trigger(page).click();
  await input(page).fill('mann');

  const director = options(page).filter({ hasText: 'Director' }).first();
  await expect(director.locator('a')).toHaveAttribute('href', '/directors/michael-mann/');
});

test('a watchlist title links to its entry on Up Next', async ({ page }) => {
  await page.goto('/');
  await trigger(page).click();
  await input(page).fill('sunset boulevard');

  const first = options(page).first();
  await expect(first).toContainText('Up next');
  await expect(first.locator('a')).toHaveAttribute('href', '/up-next/#sunset-boulevard');
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/up-next\/#sunset-boulevard$/);
  await expect(page.locator('#sunset-boulevard')).toBeVisible();
});

for (const [path, message] of [
  ['/', 'No matches found. Try another title or director.'],
  ['/es/', 'No encontramos coincidencias. Probá con otro título o director.'],
]) {
  test(`no search matches and recovery on ${path}`, async ({ page }) => {
    await page.goto(path);
    await trigger(page).click();
    const status = dialog(page).getByRole('status', { includeHidden: true });
    await input(page).fill('zzzqqq');
    await expect(status).toBeVisible();
    await expect(status).toHaveText(message);
    await expect(options(page)).toHaveCount(0);
    await expect(input(page)).toHaveAttribute('aria-expanded', 'false');

    await input(page).clear();
    await expect(status).toBeHidden();
    await input(page).fill('zzzqqq');
    await expect(status).toBeVisible();
    await input(page).fill('Hitchcock');
    await expect(status).toBeHidden();
    await expect(options(page).first()).toContainText('Hitchcock');
    await expect(input(page)).toHaveAttribute('aria-expanded', 'true');
  });
}

test('loads prose once on demand and keeps metadata ahead of excerpts', async ({ page }) => {
  const requests: string[] = [];
  page.on('request', request => {
    if (request.url().includes('/search/')) requests.push(new URL(request.url()).pathname);
  });
  await page.goto('/');
  expect(requests).toEqual([]);
  await trigger(page).click();
  await input(page).fill('simmel');
  const first = options(page).first();
  await expect(first).toContainText('Cliff Booth');
  await expect(first.locator('.search-excerpt')).toHaveText('Georg Simmel and the price of everything.');
  await dialog(page).locator('[data-search-close]').click();
  await trigger(page).click();
  await input(page).fill('heat');
  await expect(first.locator('.search-title')).toHaveText('Heat');
  await expect(options(page).locator('.search-excerpt').first()).toBeVisible();
  expect(requests).toEqual(['/search/en.json']);
});

test('director prose ignores accents and respects the locale', async ({ page }) => {
  await page.goto('/es/');
  await trigger(page).click();
  await input(page).fill('misma religion');
  const mann = options(page).locator('a[href="/es/directors/michael-mann/"]');
  await expect(mann).toContainText('misma religión');
  await input(page).fill('the price of everything');
  await expect(dialog(page).getByRole('status')).toBeVisible();
});

test('metadata still works without the prose index', async ({ page }) => {
  await page.route('**/search/en.json', route => route.abort());
  await page.goto('/');
  await trigger(page).click();
  await input(page).fill('heat');
  await expect(options(page).first()).toContainText('Heat');
});
