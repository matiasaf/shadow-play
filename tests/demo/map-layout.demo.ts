import { expect, test } from './fixtures';

// The map opens framed, zooms with its own controls and "Reset view" brings a dragged
// film back to its place. Recorded as demos/map-layout.{mp4,gif}.
test('map layout', async ({ page, pause }) => {
  await page.goto('/map/');
  await expect(page.locator('#map-workspace')).toHaveAttribute('data-map-ready', 'true');
  await page.getByRole('button', { name: 'Maximize map' }).click();
  await expect(page.locator('#map-workspace')).toHaveClass(/is-expanded/);
  await page.locator('#panel-close').click();
  await pause(1200);

  const zoomIn = page.getByRole('button', { name: 'Zoom in' });
  await zoomIn.hover();
  await pause(400);
  await zoomIn.click();
  await pause(700);
  await zoomIn.click();
  await pause(1000);

  // Drag the film closest to the middle of the stage.
  const stage = (await page.locator('#graph').boundingBox())!;
  const centerX = stage.x + stage.width / 2;
  const centerY = stage.y + stage.height / 2;
  const films = page.locator('#graph .node-film');
  let target = { x: centerX, y: centerY, distance: Infinity };
  for (const film of await films.all()) {
    const box = await film.boundingBox();
    if (!box) continue;
    const x = box.x + box.width / 2;
    const y = box.y + box.height / 2;
    const distance = Math.hypot(x - centerX, y - centerY);
    if (distance < target.distance) target = { x, y, distance };
  }
  await page.mouse.move(target.x, target.y, { steps: 10 });
  await pause(400);
  await page.mouse.down();
  await page.mouse.move(target.x + 220, target.y + 90, { steps: 25 });
  await page.mouse.up();
  await pause(1200);

  await page.getByRole('button', { name: 'Reset view' }).click();
  await pause(1600);

  await page.getByRole('button', { name: 'Exit expanded view' }).click();
  await pause(1000);
});
