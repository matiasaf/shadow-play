import { expect, test } from './fixtures';

// The map's chronological mode: films on a year axis, with the same ideas and theme threads.
// Recorded as demos/map-timeline.{mp4,gif}.

test('map timeline', async ({ page, pause }) => {
  await page.goto('/map/');
  const workspace = page.locator('#map-workspace');
  await expect(workspace).toHaveAttribute('data-map-ready', 'true');
  await page.getByRole('button', { name: 'Maximize map' }).click();
  await expect(workspace).toHaveClass(/is-expanded/);
  await pause(1200);

  await page.getByRole('button', { name: 'Chronology', exact: true }).click();
  await expect(workspace).toHaveAttribute('data-map-mode', 'timeline');
  await pause(2000);

  // An uncovered point of the written connection that spans the most years.
  const point = await page.evaluate(() => {
    const lines = [...document.querySelectorAll<SVGLineElement>('#graph .edge-hits line')].sort(
      (a, b) =>
        Math.abs(b.x2.baseVal.value - b.x1.baseVal.value) - Math.abs(a.x2.baseVal.value - a.x1.baseVal.value)
    );
    for (const line of lines) {
      for (const t of [0.5, 0.4, 0.6, 0.3, 0.7]) {
        const spot = new DOMPoint(
          line.x1.baseVal.value + (line.x2.baseVal.value - line.x1.baseVal.value) * t,
          line.y1.baseVal.value + (line.y2.baseVal.value - line.y1.baseVal.value) * t
        ).matrixTransform(line.getScreenCTM()!);
        if (document.elementFromPoint(spot.x, spot.y) === line) return { x: spot.x, y: spot.y };
      }
    }
    return null;
  });
  expect(point).not.toBeNull();
  await page.mouse.move(point!.x, point!.y, { steps: 20 });
  await expect(page.locator('#map-tooltip')).toContainText('→');
  await pause(2400);
  await page.mouse.move(60, 640, { steps: 10 });

  await page.locator('#map-theme').selectOption({ index: 1 });
  await pause(2600);

  await page.getByRole('button', { name: 'Constellation', exact: true }).click();
  await expect(workspace).toHaveAttribute('data-map-mode', 'constellation');
  await pause(1600);
});
