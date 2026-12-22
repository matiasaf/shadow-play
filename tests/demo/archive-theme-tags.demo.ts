import { expect, test } from './fixtures';

const size = { width: 1280, height: 1000 };
test.use({ viewport: size, video: { mode: 'on', size } });

test('archive theme tags', async ({ page, pause }) => {
  for (const [path, theme] of [['/', 'guilt'], ['/es/', 'culpa']]) {
    await page.goto(`${path}?view=themes&director=Martin+Scorsese`);
    const group = page.locator('[data-dashboard-panel="themes"] [data-dashboard-group]').filter({
      has: page.getByRole('heading', { name: theme, exact: true }),
    });
    await group.evaluate((element) => element.scrollIntoView({ block: 'center' }));
    const tag = group.locator('.tag').first();
    await expect(tag).toHaveText(theme);
    await tag.hover();
    await pause(2500);
  }
});
