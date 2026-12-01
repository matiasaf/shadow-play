import { expect, test } from './fixtures';

// The map panel lists written ideas first, then groups shared themes by tag. Recorded as demos/map-panel.{mp4,gif}.
test('map panel', async ({ page, pause }) => {
  await page.goto('/map/#film:vertigo');
  await expect(page.locator('#map-workspace')).toHaveAttribute('data-map-ready', 'true');
  await page.getByRole('button', { name: 'Maximize map' }).click();
  await expect(page.locator('#map-workspace')).toHaveClass(/is-expanded/);
  await expect(page.locator('#panel-title')).toHaveText('Vertigo');
  await pause(1200);

  // Glide down the panel through the written ideas to the theme groups.
  const panel = page.locator('#panel');
  const heading = page.locator('#panel-conns .relation-heading').last();
  await panel.hover();
  for (let i = 0; i < 40 && !(await heading.isVisible()); i++) {
    await page.mouse.wheel(0, 140);
    await page.waitForTimeout(60);
  }
  await pause(800);

  const group = page.locator('#panel-conns .relation-group details').first();
  await group.scrollIntoViewIfNeeded();
  await pause(800);
  await group.locator('summary .relation-group-tag').click();
  await pause(1000);

  const chip = group.locator('.relation-chip').nth(2);
  const title = (await chip.locator('strong').textContent())!;
  await chip.hover();
  await pause(500);
  await chip.click();
  await expect(page.locator('#panel-title')).toHaveText(title);
  await pause(1800);
});
