import { expect, test, type Page } from '@playwright/test';

async function openMap(page: Page, path = '/map/') {
  await page.goto(path);
  await expect(page.locator('#map-workspace')).toHaveAttribute('data-map-ready', 'true');
}

/** Each node's layout position (its `translate`), keyed by its language-neutral id. */
async function nodePositions(page: Page) {
  return page.locator('#graph .node').evaluateAll((nodes) =>
    Object.fromEntries(
      nodes.map((node) => [node.getAttribute('data-id'), node.getAttribute('transform')])
    )
  );
}

/** Scale of the zoomable container inside the SVG. */
async function zoomScale(page: Page) {
  const transform = (await page.locator('#graph > g').first().getAttribute('transform')) ?? '';
  return Number(/scale\(([^)]+)\)/.exec(transform)?.[1] ?? 1);
}

/** Node ids whose bounding box falls outside the SVG (1 px tolerance). */
async function nodesOutsideSvg(page: Page) {
  return page.evaluate(() => {
    const frame = document.getElementById('graph')!.getBoundingClientRect();
    return [...document.querySelectorAll<SVGGElement>('#graph .node')]
      .filter((node) => {
        const box = node.getBoundingClientRect();
        return (
          box.left < frame.left - 1 ||
          box.top < frame.top - 1 ||
          box.right > frame.right + 1 ||
          box.bottom > frame.bottom + 1
        );
      })
      .map((node) => node.dataset.id);
  });
}

test.describe('map layout', () => {
  test('is identical across viewports and languages', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await openMap(page);
    const desktop = await nodePositions(page);
    expect(Object.keys(desktop).length).toBeGreaterThan(40);

    await page.setViewportSize({ width: 390, height: 844 });
    await openMap(page);
    expect(await nodePositions(page)).toEqual(desktop);

    await page.setViewportSize({ width: 1280, height: 800 });
    await openMap(page, '/es/map/');
    expect(await nodePositions(page)).toEqual(desktop);
  });

  for (const viewport of [
    { width: 1280, height: 800 },
    { width: 390, height: 844 },
  ]) {
    test(`fits every node on load at ${viewport.width}px`, async ({ page }) => {
      await page.setViewportSize(viewport);
      await openMap(page);
      expect(await nodesOutsideSvg(page)).toEqual([]);
    });
  }

  test('reset puts a dragged node back home', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await openMap(page);
    const film = page.locator('#graph .node-film').first();
    const original = await film.getAttribute('transform');
    // The map sits below the intro; bring the node on screen before dragging it.
    await film.scrollIntoViewIfNeeded();
    const box = (await film.boundingBox())!;
    const x = box.x + box.width / 2;
    const y = box.y + box.height / 2;

    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + 150, y + 60, { steps: 12 });
    await page.mouse.up();
    await expect(film).not.toHaveAttribute('transform', original!);

    await page.getByRole('button', { name: 'Reset view' }).click();
    await expect(film).toHaveAttribute('transform', original!);
  });

  test('zoom buttons zoom and fit', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await openMap(page);
    const fitted = await zoomScale(page);

    await page.getByRole('button', { name: 'Zoom in' }).click();
    await expect.poll(() => zoomScale(page)).toBeGreaterThan(fitted * 1.2);
    expect((await nodesOutsideSvg(page)).length).toBeGreaterThan(0);

    await page.getByRole('button', { name: 'Fit map' }).click();
    await expect.poll(() => zoomScale(page)).toBeCloseTo(fitted, 3);
    await expect.poll(() => nodesOutsideSvg(page)).toEqual([]);

    await page.getByRole('button', { name: 'Zoom out' }).click();
    await expect.poll(() => zoomScale(page)).toBeLessThan(fitted);
  });
});

test.describe('map panel', () => {
  const conns = '#panel-conns';

  test('lists ideas and hides themes while that layer is off', async ({ page }) => {
    await openMap(page, '/map/#film:vertigo');
    await expect(page.locator('#panel-title')).toHaveText('Vertigo');
    await expect(page.locator(`${conns} .relation-idea`).first()).toBeVisible();
    await expect(page.locator(`${conns} .relation-theme`)).toHaveCount(0);
    await expect(page.locator(`${conns} .relation-group`)).toHaveCount(0);
    await expect(page.locator(`${conns} .relation-hint button`)).toHaveText(/^Show \d+ shared themes?$/);
  });

  test('the hint turns themes on and shows one group per tag', async ({ page }) => {
    await openMap(page, '/map/#film:vertigo');
    await page.locator(`${conns} .relation-hint button`).click();
    await expect(page.locator('[data-layer="theme"]')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator(`${conns} .relation-hint`)).toHaveCount(0);
    expect(await page.locator(`${conns} .relation-group`).count()).toBeGreaterThan(0);

    // Ideas come before themes.
    const order = await page
      .locator(`${conns} > li`)
      .evaluateAll((items) => items.map((item) => item.className));
    const lastIdea = order.lastIndexOf('relation-card relation-idea');
    const firstGroup = order.indexOf('relation-group');
    expect(lastIdea).toBeLessThan(firstGroup);
  });

  test('a theme chip selects that film', async ({ page }) => {
    await openMap(page, '/map/#film:vertigo');
    await page.locator(`${conns} .relation-hint button`).click();
    const group = page.locator(`${conns} .relation-group details`).first();
    if (!(await group.evaluate((details) => (details as HTMLDetailsElement).open))) {
      await group.locator('summary').click();
    }
    const chip = group.locator('.relation-chip').first();
    const title = await chip.locator('strong').textContent();
    await chip.click();
    await expect(page.locator('#panel-title')).toHaveText(title!);
    await expect(page.locator('#graph .node.is-active')).toHaveAttribute('aria-label', title!);
  });

  test('turning ideas off removes them from the panel', async ({ page }) => {
    await openMap(page, '/map/#film:vertigo');
    await expect(page.locator(`${conns} .relation-idea`).first()).toBeVisible();
    await page.locator('[data-layer="idea"]').click();
    await expect(page.locator(`${conns} .relation-idea`)).toHaveCount(0);
  });

  test('works in Spanish', async ({ page }) => {
    await openMap(page, '/es/map/#film:vertigo');
    await expect(page.locator(`${conns} .relation-idea`).first()).toBeVisible();
    await expect(page.locator(`${conns} .relation-theme`)).toHaveCount(0);
    await expect(page.locator(`${conns} .relation-hint button`)).toHaveText(/^Mostrar \d+ temas? compartidos?$/);
  });
});
