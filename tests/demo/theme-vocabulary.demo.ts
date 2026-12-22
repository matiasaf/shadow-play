import { expect, test } from './fixtures';

// One theme, one tag per language: "nocturnal city" and "ciudad nocturna" thread the same
// three films on the map. Recorded as demos/theme-vocabulary.{mp4,gif}.
test('theme vocabulary', async ({ page, pause, glide }) => {
  for (const [path, theme] of [
    ['/map/', 'nocturnal city'],
    ['/es/map/', 'ciudad nocturna'],
  ] as const) {
    await page.goto(path);
    const picker = page.locator('#map-theme');
    await picker.hover();
    await pause(700);
    await picker.selectOption(theme);
    await expect(page.locator('#panel-conns .relation-theme')).toHaveCount(3);
    await pause(500);
    await glide(560);
    await pause(3000);
  }
});
