import { expect, test } from '@playwright/test';

test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });

for (const [path, group, content] of [
  ['/', '#dashboard-directors [data-scroll-key="michael-mann"]', '.dashboard-grid'],
  ['/?view=themes&sort=alpha', '#dashboard-themes [data-scroll-key="friendship"]', '.dashboard-grid'],
  ['/map/?view=list', '.map-list-director[data-id="director:michael-mann"]', '.map-list-films'],
]) {
  test(`groups are accessible and keep their place on ${path}`, async ({ page }) => {
    await page.goto(path);
    const section = page.locator(group);
    const button = section.locator('.group-toggle');
    const films = section.locator(content);
    await expect(button).toHaveAccessibleName(/\d+ (stud|film)/i);
    await expect(films).toBeHidden();
    expect(await section.evaluate(el => el.getBoundingClientRect().height + parseFloat(getComputedStyle(el).marginBottom))).toBeLessThan(100);
    await button.tap();
    await expect(button).toHaveAttribute('aria-expanded', 'true');
    await expect(films).toBeVisible();
    await button.press('Space');
    await expect(films).toBeHidden();
    await button.press('Enter');
    await films.evaluate(el => window.scrollBy({ top: el.getBoundingClientRect().top - 240, behavior: 'instant' }));
    await page.locator('.lang-switch [hreflang="es"]').click();
    await expect(page.locator('html')).toHaveAttribute('lang', 'es');
    await expect(button).toHaveAttribute('aria-expanded', 'true');
    await expect.poll(() => films.evaluate(el => Math.abs(el.getBoundingClientRect().top - 240))).toBeLessThan(65);
    await button.click();
    await page.setViewportSize({ width: 1280, height: 800 });
    await expect(button).toBeHidden();
    await expect(films).toBeVisible();
  });
}

test('a theme link reveals its studies in either language', async ({ page }) => {
  await page.goto('/?view=themes&theme=friendship#archive');
  const card = page.locator('#dashboard-themes [data-scroll-key="friendship"] .card').first();
  await expect(card).toBeVisible();
  await page.locator('.lang-switch [hreflang="es"]').click();
  await expect(page.locator('[data-dashboard-filter="theme"]')).toHaveValue('amistad');
  await expect(card).toBeVisible();
});

test('search reveals a film and Locate selects it', async ({ page }) => {
  await page.goto('/map/?view=list');
  await page.locator('#map-search').fill('vertigo');
  await page.locator('[data-locate="film:vertigo"]').tap();
  await expect(page.locator('#graph .node[data-id="film:vertigo"]')).toHaveClass(/is-active/);
  await expect(page.locator('.map-shell')).toBeVisible();
});

test('Locate brings the selected node into view from deep in the list', async ({ page }) => {
  await page.goto('/map/?view=list');
  await page.locator('[data-group-key="director:michael-mann"]').tap();
  await page.locator('[data-locate="film:heat"]').tap();
  await expect(page.locator('#graph .node[data-id="film:heat"]')).toBeInViewport();
});

test.describe('without scripts', () => {
  test.use({ javaScriptEnabled: false });
  test('archive and map remain expanded', async ({ page }) => {
    await page.goto('/?view=themes');
    await expect(page.locator('#dashboard-directors .card').last()).toBeVisible();
    await expect(page.locator('noscript h3').last()).toBeVisible();
    await page.goto('/map/');
    await expect(page.locator('.map-list-film').last()).toBeVisible();
  });
});
