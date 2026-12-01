import { expect, test } from './fixtures';

// The map panel lists written ideas first, keeps shared themes out until that layer is on,
// and then groups them by tag. Recorded as demos/map-panel.{mp4,gif}.
test('map panel', async ({ page, pause }) => {
  await page.goto('/map/#film:vertigo');
  await expect(page.locator('#map-workspace')).toHaveAttribute('data-map-ready', 'true');
  await page.getByRole('button', { name: 'Maximize map' }).click();
  await expect(page.locator('#map-workspace')).toHaveClass(/is-expanded/);
  await expect(page.locator('#panel-title')).toHaveText('Vertigo');
  await pause(1200);

  // Glide down the panel through the written ideas to the themes hint.
  const panel = page.locator('#panel');
  const hint = page.locator('#panel-conns .relation-hint button');
  await panel.hover();
  for (let i = 0; i < 40 && !(await hint.isVisible()); i++) {
    await page.mouse.wheel(0, 140);
    await page.waitForTimeout(60);
  }
  await hint.scrollIntoViewIfNeeded();
  await pause(900);
  await hint.hover();
  await pause(400);
  await hint.click();
  await expect(page.locator('[data-layer="theme"]')).toHaveAttribute('aria-pressed', 'true');
  await pause(800);

  const group = page.locator('#panel-conns .relation-group details').first();
  await group.scrollIntoViewIfNeeded();
  await pause(800);
  await group.locator('summary').click();
  await pause(1000);

  const chip = group.locator('.relation-chip').nth(2);
  const title = (await chip.locator('strong').textContent())!;
  await chip.hover();
  await pause(500);
  await chip.click();
  await expect(page.locator('#panel-title')).toHaveText(title);
  await pause(1800);
});
