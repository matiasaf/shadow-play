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

  test('lists ideas first, then one theme group per tag', async ({ page }) => {
    await openMap(page, '/map/#film:vertigo');
    await expect(page.locator('#panel-title')).toHaveText('Vertigo');
    await expect(page.locator(`${conns} .relation-idea`).first()).toBeVisible();
    expect(await page.locator(`${conns} .relation-group`).count()).toBeGreaterThan(0);
    await expect(page.locator(`${conns} .relation-hint`)).toHaveCount(0);

    const order = await page
      .locator(`${conns} > li`)
      .evaluateAll((items) => items.map((item) => item.className));
    const lastIdea = order.lastIndexOf('relation-card relation-idea');
    const firstGroup = order.indexOf('relation-group');
    expect(lastIdea).toBeLessThan(firstGroup);
  });

  test('a theme chip selects that film', async ({ page }) => {
    await openMap(page, '/map/#film:vertigo');
    const group = page.locator(`${conns} .relation-group details`).first();
    if (!(await group.evaluate((details) => (details as HTMLDetailsElement).open))) {
      await group.locator('summary .relation-group-tag').click();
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
    await expect(page.locator(`${conns} .relation-heading`).last()).toHaveText('Temas compartidos');
  });
});

test.describe('map theme threads', () => {
  const picker = '#map-theme';

  /** Picks the first real theme and returns its tag and film count from the option label. */
  async function pickFirstTheme(page: Page) {
    const option = page.locator(`${picker} option:not([value=""])`).first();
    const tag = (await option.getAttribute('value'))!;
    const label = (await option.textContent())!;
    const count = Number(/\((\d+)\)$/.exec(label)?.[1]);
    await page.locator(picker).selectOption(tag);
    return { tag, count };
  }

  test('draws no pairwise theme edges', async ({ page }) => {
    await openMap(page);
    await expect(page.locator('#graph .edge-theme')).toHaveCount(0);
  });

  for (const path of ['/map/', '/es/map/']) {
    test(`picking a theme draws its thread on ${path}`, async ({ page }) => {
      await openMap(page, path);
      const { count } = await pickFirstTheme(page);
      expect(count).toBeGreaterThan(1);
      await expect(page.locator('#graph .node.is-tag-hit')).toHaveCount(count);
      await expect(page.locator('#graph .tag-thread')).toHaveAttribute('d', /^M.+/);
    });
  }

  test('with nothing selected the panel shows the theme dossier', async ({ page }) => {
    await openMap(page);
    const { tag, count } = await pickFirstTheme(page);
    await expect(page.locator('#panel-title')).toHaveText(tag);
    await expect(page.locator('#panel-conns .relation-theme')).toHaveCount(count);
    const href = await page.locator('#panel-link').getAttribute('href');
    expect(href).toContain('view=themes');
    expect(href).toContain(`theme=${encodeURIComponent(tag)}`);
  });

  test('choosing "None" clears the thread', async ({ page }) => {
    await openMap(page);
    await pickFirstTheme(page);
    await expect(page.locator('#graph .node.is-tag-hit').first()).toBeVisible();
    await page.locator(picker).selectOption('');
    await expect(page.locator('#graph .node.is-tag-hit')).toHaveCount(0);
    await expect(page.locator('#graph .tag-thread')).toBeHidden();
    await expect(page.locator('#graph .tag-thread')).not.toHaveAttribute('d', /.+/);
  });

  test('a panel tag opens its thread', async ({ page }) => {
    await openMap(page, '/map/#film:vertigo');
    const button = page.locator('#panel-tags .tag-thread-button').first();
    const tag = (await button.textContent())!;
    await button.click();
    await expect(page.locator(picker)).toHaveValue(tag);
    await expect(page.locator('#panel-title')).toHaveText(tag);
    await expect(page.locator('#graph .node[data-id="film:vertigo"]')).toHaveClass(/is-tag-hit/);
    await expect(page.locator('#graph .tag-thread')).toHaveAttribute('d', /^M.+/);
  });
});

test.describe('map state in the URL', () => {
  test('opens on "Where to start" and a suggestion selects a film', async ({ page }) => {
    await openMap(page);
    await expect(page.locator('#graph .node.is-active')).toHaveCount(0);
    await expect(page.locator('#panel-title')).toHaveText('Where to start');
    const suggestions = page.locator('#panel-conns .relation-suggestion button');
    expect(await suggestions.count()).toBeGreaterThanOrEqual(2);

    await suggestions.first().click();
    await expect(page.locator('#graph .node.is-active')).toHaveCount(1);
    await expect(page).toHaveURL(/#film:[a-z0-9-]+$/);
  });

  test('a selection survives a reload', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await openMap(page);
    const film = page.locator('#graph .node-film[data-id="film:vertigo"]');
    await film.scrollIntoViewIfNeeded();
    await film.click();
    await expect(page).toHaveURL(/#film:vertigo$/);

    await page.reload();
    await expect(page.locator('#map-workspace')).toHaveAttribute('data-map-ready', 'true');
    await expect(film).toHaveClass(/is-active/);
    await expect(page.locator('#panel-title')).toHaveText('Vertigo');
  });

  test('turning ideas off is kept as ?ideas=0', async ({ page }) => {
    await openMap(page);
    await page.locator('[data-layer="idea"]').click();
    await expect(page).toHaveURL(/[?&]ideas=0/);

    await page.reload();
    await expect(page.locator('#map-workspace')).toHaveAttribute('data-map-ready', 'true');
    await expect(page.locator('[data-layer="idea"]')).toHaveAttribute('aria-pressed', 'false');
  });

  test('a theme thread is kept as ?tag=', async ({ page }) => {
    await openMap(page);
    const tag = (await page.locator('#map-theme option:not([value=""])').first().getAttribute('value'))!;
    await page.locator('#map-theme').selectOption(tag);
    await expect(page).toHaveURL(new RegExp(`[?&]tag=${encodeURIComponent(tag).replace(/%20/g, '(\\+|%20)')}`));

    await page.reload();
    await expect(page.locator('#map-workspace')).toHaveAttribute('data-map-ready', 'true');
    await expect(page.locator('#map-theme')).toHaveValue(tag);
    await expect(page.locator('#graph .tag-thread')).toBeVisible();
    await expect(page.locator('#panel-title')).toHaveText(tag);
  });

  test('closing the panel clears the hash and shows the intro again', async ({ page }) => {
    await openMap(page, '/map/#film:vertigo');
    await expect(page.locator('#panel-title')).toHaveText('Vertigo');
    await page.locator('#panel-close').click();
    await expect(page.locator('#panel-title')).toHaveText('Where to start');
    expect(new URL(page.url()).hash).toBe('');
  });

  test('the intro is in Spanish on /es/map/', async ({ page }) => {
    await openMap(page, '/es/map/');
    await expect(page.locator('#panel-title')).toHaveText('Por dónde empezar');
    await expect(page.locator('#panel-conns .relation-suggestion span').first()).toHaveText('La más citada');
  });
});
