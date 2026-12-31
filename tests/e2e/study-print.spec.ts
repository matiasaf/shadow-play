import { expect, test } from '@playwright/test';

for (const path of ['/films/heat/', '/es/directors/michael-mann/']) {
  test(`print only the study on ${path}`, async ({ page }) => {
    await page.goto(path);
    const header = page.locator('.site-header');
    await expect(header).toBeVisible();
    await page.emulateMedia({ media: 'print' });
    await expect(page.locator('body')).toHaveCSS('background-color', 'rgb(255, 255, 255)');
    await expect(page.locator('body')).toHaveCSS('background-image', 'none');
    await expect(page.locator('.site-header:visible, .skip-link:visible, .site-footer:visible, .study-rail:visible, .director-rail:visible, .study-pager:visible')).toHaveCount(0);
    for (const selector of ['#main h1', '.film-meta', '.prose p', '.prose h2']) {
      const item = page.locator(selector).first();
      await expect(item).toBeVisible();
      await expect(item).toHaveCSS('color', 'rgb(23, 23, 23)');
    }
    await expect(page.locator('.prose h2').first()).toHaveCSS('break-after', 'avoid');
    if (path.includes('/films/')) {
      await expect(page.locator('figure')).toHaveCSS('break-inside', 'avoid');
      await expect(page.locator('figure img')).toBeVisible();
      await expect(page.locator('figcaption')).toBeVisible();
      await expect(page.locator('#study-connections .why').first()).toBeVisible();
    }
    expect((await page.locator('.prose').boundingBox())!.y).toBeLessThan(850);
    await page.emulateMedia({ media: 'screen' });
    await expect(header).toBeVisible();
  });
}
