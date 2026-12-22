import { expect, test, type Locator } from '@playwright/test';

const columns = (grid: Locator) =>
  grid.evaluate((el) => getComputedStyle(el).gridTemplateColumns.split(' ').length);

for (const [prefix, theme] of [['', 'voyeurism'], ['/es', 'voyeurismo']]) {
  test(`archive responds to visible films in ${prefix}/`, async ({ page }) => {
    await page.setViewportSize({ width: 1024, height: 900 });
    await page.goto(`${prefix}/`);
    const grid = (name: string) =>
      page.locator('.dashboard-group').filter({ hasText: name }).locator('.dashboard-grid');
    const lynch = grid('David Lynch');
    expect(await columns(grid('Martin Scorsese'))).toBe(1);
    expect(await columns(grid('Alfred Hitchcock'))).toBe(2);
    expect(await columns(lynch)).toBe(3);

    await page.locator('[data-dashboard-filter="director"]').selectOption('David Lynch');
    await page.locator('[data-dashboard-filter="theme"]').selectOption(theme);
    const card = lynch.locator('a.card:visible');
    const href = `${prefix}/films/blue-velvet/`;
    await expect(card).toHaveAttribute('href', href);
    expect(await columns(lynch)).toBe(1);
    expect(await columns(card)).toBe(2);
    await page.setViewportSize({ width: 390, height: 844 });
    expect(await columns(card)).toBe(1);
    await page.locator('[data-density-button="list"]').click();
    await expect(lynch.locator('a.movie-row:visible')).toHaveAttribute('href', href);
    await page.locator('[data-density-button="grid"]').click();
    await page.locator('[data-dashboard-clear]').click();
    await page.setViewportSize({ width: 1440, height: 900 });
    expect(await columns(lynch)).toBe(3);
    await expect(lynch.locator('a.card:visible')).toHaveCount(3);
  });

  test(`director strips fit the available frames in ${prefix}/`, async ({ page }) => {
    for (const slug of ['martin-scorsese', 'alfred-hitchcock', 'david-lynch']) {
      await page.goto(`${prefix}/directors/${slug}/`);
      const strip = page.locator('.director-frame-strip');
      const frames = strip.locator('a');
      const count = await frames.count();
      for (const width of [390, 1024, 1440]) {
        await page.setViewportSize({ width, height: 900 });
        expect(await columns(strip)).toBe(width === 390 ? 1 : count);
        const frame = await frames.first().boundingBox();
        expect(frame!.width).toBeLessThanOrEqual(720);
        expect(frame!.width / frame!.height).toBeCloseTo(16 / 9, 2);
      }
      await expect(frames.first()).toHaveAttribute('href', new RegExp(`^${prefix}/films/`));
    }
  });
}
