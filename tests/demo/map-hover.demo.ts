import { expect, test } from './fixtures';
import type { Page } from '@playwright/test';

// Hovering the map previews a node's neighborhood and a written connection's note, without
// touching the selection. Recorded as demos/map-hover.{mp4,gif}.

async function centerOf(page: Page, selector: string) {
  const box = (await page.locator(selector).boundingBox())!;
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

/** Screen midpoint of the first written connection that is not covered by a node. */
async function openConnection(page: Page) {
  return page.evaluate(() => {
    const frame = document.getElementById('graph')!.getBoundingClientRect();
    for (const line of document.querySelectorAll<SVGLineElement>('#graph .edge-hits line')) {
      const mid = new DOMPoint(
        (line.x1.baseVal.value + line.x2.baseVal.value) / 2,
        (line.y1.baseVal.value + line.y2.baseVal.value) / 2
      ).matrixTransform(line.getScreenCTM()!);
      const inside = mid.x > frame.left + 260 && mid.x < frame.right - 260 && mid.y > frame.top + 160 && mid.y < frame.bottom - 120;
      if (inside && document.elementFromPoint(mid.x, mid.y) === line) return { x: mid.x, y: mid.y };
    }
    return null;
  });
}

test('map hover', async ({ page, pause }) => {
  await page.goto('/map/#film:vertigo');
  await expect(page.locator('#map-workspace')).toHaveAttribute('data-map-ready', 'true');
  await page.getByRole('button', { name: 'Maximize map' }).click();
  await expect(page.locator('#map-workspace')).toHaveClass(/is-expanded/);
  await expect(page.locator('#panel-title')).toHaveText('Vertigo');
  // Maximizing centers the selection; frame the whole map before the tour.
  await pause(700);
  await page.locator('#map-fit').click();
  await pause(900);

  // The panel keeps Vertigo while the pointer previews other nodes.
  const tour = ['film:strangers-on-a-train', 'director:alfred-hitchcock', 'film:lost-highway', 'film:mulholland-drive'];
  for (const id of tour) {
    const point = await centerOf(page, `#graph .node[data-id="${id}"]`);
    await page.mouse.move(point.x, point.y, { steps: 22 });
    await expect(page.locator('#map-tooltip')).toBeVisible();
    await pause(1300);
  }

  const edge = await openConnection(page);
  if (edge) {
    await page.mouse.move(edge.x, edge.y, { steps: 22 });
    await expect(page.locator('#map-tooltip')).toContainText('→');
    await pause(2400);
  }

  // Clicking is still what selects.
  const target = await centerOf(page, '#graph .node[data-id="film:mulholland-drive"]');
  await page.mouse.move(target.x, target.y, { steps: 22 });
  await pause(500);
  await page.mouse.click(target.x, target.y);
  await expect(page.locator('#panel-title')).toHaveText('Mulholland Drive');
  await pause(1600);
});
