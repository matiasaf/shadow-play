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

/** Center of a locator on screen. */
async function centerOf(page: Page, selector: string) {
  const target = page.locator(selector);
  await target.scrollIntoViewIfNeeded();
  const box = (await target.boundingBox())!;
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

/**
 * Open the map maximized, with nothing selected, so the whole stage is on screen for the
 * mouse. With a selection, maximizing re-centers it with animations that would move nodes
 * away from the pointer; without one it only reframes the map, instantly.
 */
async function openPreviewMap(page: Page) {
  await page.setViewportSize({ width: 1280, height: 800 });
  await openMap(page);
  await page.locator('#panel-close').click();
  await expect(page.locator('#graph .node.is-active')).toHaveCount(0);
  await page.locator('#map-expand').click();
  await expect(page.locator('#map-workspace')).toHaveClass(/is-expanded/);
  await expect.poll(() => nodesOutsideSvg(page)).toEqual([]);
  // The stage resizes a few times while the layout settles, and each resize reframes the map.
  const viewTransform = () => page.locator('#graph > g').first().getAttribute('transform');
  let previous = await viewTransform();
  await expect
    .poll(async () => {
      await page.waitForTimeout(250);
      const current = await viewTransform();
      const settled = current === previous;
      previous = current;
      return settled;
    })
    .toBe(true);
}

/** A point of the stage far from every node: the top-left corner, under the stage label. */
async function emptyCorner(page: Page) {
  const box = (await page.locator('#graph').boundingBox())!;
  return { x: box.x + 6, y: box.y + box.height / 2 };
}

test.describe('map preview', () => {
  test('hovering a film previews it without selecting it', async ({ page }) => {
    await openPreviewMap(page);
    const corner = await emptyCorner(page);

    const film = await centerOf(page, '#graph .node[data-id="film:vertigo"]');
    await page.mouse.move(film.x, film.y);
    const tooltip = page.locator('#map-tooltip');
    await expect(tooltip).toBeVisible();
    await expect(tooltip).toContainText('Vertigo');
    await expect(page.locator('#graph .node[data-id="film:vertigo"]')).toHaveClass(/is-active/);
    expect(await page.locator('#graph .node.is-near').count()).toBeGreaterThan(0);
    await expect(page.locator('#panel')).not.toHaveClass(/is-filled/);

    await page.mouse.move(corner.x, corner.y);
    await expect(tooltip).toBeHidden();
    await expect(page.locator('#graph .node.is-dim')).toHaveCount(0);
  });

  test('a preview never replaces the selection', async ({ page }) => {
    await openPreviewMap(page);
    const vertigo = page.locator('#graph .node[data-id="film:vertigo"]');
    const start = await centerOf(page, '#graph .node[data-id="film:vertigo"]');
    await page.mouse.click(start.x, start.y);
    await expect(page.locator('#panel-title')).toHaveText('Vertigo');
    await expect(vertigo).toHaveClass(/is-active/);

    const other = page.locator('#graph .node-director').first();
    const otherId = (await other.getAttribute('data-id'))!;
    const point = await centerOf(page, `#graph .node[data-id="${otherId}"]`);
    await page.mouse.move(point.x, point.y);
    await expect(other).toHaveClass(/is-active/);
    await expect(vertigo).not.toHaveClass(/is-active/);
    await expect(page.locator('#panel-title')).toHaveText('Vertigo');

    const corner = await emptyCorner(page);
    await page.mouse.move(corner.x, corner.y);
    await expect(vertigo).toHaveClass(/is-active/);
    await expect(page.locator('#panel-title')).toHaveText('Vertigo');
  });

  test('hovering a written connection shows its note', async ({ page }) => {
    await openPreviewMap(page);
    const point = await page.evaluate(() => {
      const svg = document.getElementById('graph') as unknown as SVGSVGElement;
      const frame = svg.getBoundingClientRect();
      const lines = [...document.querySelectorAll<SVGLineElement>('#graph .edge-hits line')];
      // Pick a connection whose midpoint is on the stage and not under a node.
      for (const line of lines) {
        const matrix = line.getScreenCTM()!;
        const mid = new DOMPoint(
          (line.x1.baseVal.value + line.x2.baseVal.value) / 2,
          (line.y1.baseVal.value + line.y2.baseVal.value) / 2
        ).matrixTransform(matrix);
        if (mid.x < frame.left || mid.x > frame.right || mid.y < frame.top || mid.y > frame.bottom) continue;
        if (document.elementFromPoint(mid.x, mid.y) === line) return { x: mid.x, y: mid.y };
      }
      return null;
    });
    expect(point).not.toBeNull();
    await page.mouse.move(point!.x, point!.y);
    const tooltip = page.locator('#map-tooltip');
    await expect(tooltip).toBeVisible();
    await expect(tooltip).toContainText('↔');
    await expect(page.locator('#graph .edge.is-hot')).toHaveCount(1);
  });

  test('keyboard focus previews a node', async ({ page }) => {
    await openPreviewMap(page);
    // Previews only follow keyboard-visible focus, not the focus a mouse click leaves behind.
    await page.locator('#graph .node[data-id="film:vertigo"]').evaluate((element) => {
      (element as SVGGElement).focus({ focusVisible: true } as FocusOptions);
    });
    await expect(page.locator('#map-tooltip')).toBeVisible();
    await expect(page.locator('#map-tooltip')).toContainText('Vertigo');
  });
});
