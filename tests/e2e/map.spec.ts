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

  test('a long panel does not stretch the map', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    // Vertigo is the most cited film, so its panel is the longest.
    await openMap(page, '/map/#film:vertigo');
    await expect(page.locator('#panel-title')).toHaveText('Vertigo');
    const stage = (await page.locator('#graph').boundingBox())!;
    expect(stage.height).toBeLessThanOrEqual(800);
    await expect.poll(() => nodesOutsideSvg(page).then((ids) => ids.includes('film:vertigo'))).toBe(false);
    // The capped panel scrolls instead of squashing the frame.
    expect((await page.locator('#panel-visual').boundingBox())!.height).toBeGreaterThan(100);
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
    // Node labels read "<title>, <year>, <director>".
    await expect(page.locator('#graph .node.is-active')).toHaveAttribute('aria-label', new RegExp(`^${title!.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}, \\d{4}, `));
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
  // The map opens on the "Where to start" intro, with nothing selected.
  await openMap(page);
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
    await expect(tooltip).toContainText('→');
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

type GraphData = {
  nodes: { id: string; kind: string; title: string }[];
  links: { source: string; target: string; type: string; mutual?: boolean; notes?: { from: string; to: string; note: string }[] }[];
};

async function graphData(page: Page) {
  return page.locator('#graph-data').evaluate((element) => JSON.parse(element.textContent || '{}') as GraphData);
}

/** Relation titles listed under the panel heading `heading`, until the next heading. */
async function panelSection(page: Page, heading: string) {
  return page.locator('#panel-conns > li').evaluateAll((items, heading) => {
    const result: { title: string; note: string }[] = [];
    let inside = false;
    for (const item of items) {
      if (item.classList.contains('relation-heading')) {
        inside = item.textContent === heading;
        continue;
      }
      if (inside && item.classList.contains('relation-idea')) {
        result.push({
          title: item.querySelector('strong')?.textContent ?? '',
          note: item.querySelector('.why')?.textContent ?? '',
        });
      }
    }
    return result;
  }, heading);
}

test.describe('map link direction', () => {
  test('a film lists the studies that point to it', async ({ page }) => {
    await openMap(page, '/map/#film:vertigo');
    const incoming = await panelSection(page, 'From other studies');
    expect(incoming.length).toBeGreaterThanOrEqual(5);
    await expect(page.locator('#panel-kicker')).toContainText(`cited by ${incoming.length}`);
  });

  test('a mutual pair shows both notes', async ({ page }) => {
    await openMap(page);
    const data = await graphData(page);
    const pair = data.links.find((item) => item.mutual)!;
    expect(pair.notes).toHaveLength(2);
    // A hash-only navigation would not reload the page; load the map afresh.
    await page.goto('about:blank');
    await openMap(page, `/map/#${pair.source}`);
    const otherTitle = data.nodes.find((item) => item.id === pair.target)!.title;
    const outgoing = (await panelSection(page, 'From this study')).filter((item) => item.title === otherTitle);
    const incoming = (await panelSection(page, 'From other studies')).filter((item) => item.title === otherTitle);
    expect(outgoing).toHaveLength(1);
    expect(incoming).toHaveLength(1);
    expect(outgoing[0]!.note).not.toBe(incoming[0]!.note);
  });

  test('idea edges carry arrowheads, both ways when mutual', async ({ page }) => {
    await openMap(page);
    const edges = await page.locator('#graph .edge-idea').evaluateAll((lines) =>
      lines.map((line) => ({
        end: line.getAttribute('marker-end'),
        start: line.getAttribute('marker-start'),
        mutual: (line as unknown as { __data__: { mutual?: boolean } }).__data__.mutual ?? false,
      }))
    );
    expect(edges.length).toBeGreaterThan(50);
    for (const edge of edges) {
      expect(edge.end).toMatch(/^url\(#arrow-idea/);
      if (edge.mutual) expect(edge.start).toMatch(/^url\(#arrow-idea/);
      else expect(edge.start).toBeNull();
    }
    expect(edges.some((edge) => edge.mutual)).toBe(true);
  });

  test('no written note is lost', async ({ page }) => {
    await openMap(page);
    const data = await graphData(page);
    const notes = data.links.filter((item) => item.type === 'idea').flatMap((item) => item.notes ?? []);
    const pairs = data.links.filter((item) => item.type === 'idea');
    // Every declaration between existing films keeps its own note and direction.
    expect(notes.length).toBeGreaterThan(pairs.length);
    expect(new Set(notes.map((item) => `${item.from}>${item.to}`)).size).toBe(notes.length);
    expect(pairs.filter((item) => item.mutual).length).toBe(notes.length - pairs.length);
    for (const item of notes) expect(item.note.length).toBeGreaterThan(0);
  });
});

/**
 * One-finger swipe over an empty spot of `#graph` (no node, no overlay) in the viewport's
 * middle band, so the gesture tests the map itself rather than a node drag.
 */
async function swipeOverGraph(page: Page, yDistance: number) {
  const point = await page.evaluate((distance) => {
    const frame = document.getElementById('graph')!.getBoundingClientRect();
    const top = Math.max(frame.top, Math.abs(distance) + 20);
    const bottom = Math.min(frame.bottom, innerHeight - 20);
    for (let y = Math.round((top + bottom) / 2); y < bottom; y += 12) {
      for (let x = Math.round(innerWidth / 2); x > 20; x -= 12) {
        const hit = document.elementFromPoint(x, y);
        if (hit?.closest('#graph') && !hit.closest('.node')) return { x, y };
      }
    }
    return null;
  }, yDistance);
  expect(point).not.toBeNull();
  // Raw touch events (not `Input.synthesizeScrollGesture`, which is a no-op on Linux CI),
  // so the browser decides between page scroll and the map's own handlers as on a phone.
  const { x, y } = point!;
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
  const steps = 12;
  for (let step = 1; step <= steps; step++) {
    await cdp.send('Input.dispatchTouchEvent', {
      type: 'touchMove',
      touchPoints: [{ x, y: Math.round(y + (yDistance * step) / steps) }],
    });
    await page.waitForTimeout(16);
  }
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await cdp.detach();
}

const containerTransform = (page: Page) => page.locator('#graph > g').first().getAttribute('transform');

test.describe('map on phones', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test('a one-finger swipe over the map scrolls the page', async ({ page }) => {
    await openMap(page);
    await page.locator('#graph').evaluate((graph) => graph.scrollIntoView({ block: 'center', behavior: 'instant' }));
    await expect.poll(() => page.locator('#graph').evaluate((graph) => {
      const box = graph.getBoundingClientRect();
      return box.top < innerHeight / 2 && box.bottom > innerHeight / 2;
    })).toBe(true);
    const before = await page.evaluate(() => window.scrollY);
    const transform = await containerTransform(page);

    await swipeOverGraph(page, -300);

    await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(before + 100);
    expect(await containerTransform(page)).toBe(transform);
  });

  test('a tap selects a film and the peek bar leads to its details', async ({ page }) => {
    await openMap(page);
    const peek = page.locator('#map-peek');
    await expect(peek).toBeHidden();

    await page.locator('#graph .node[data-id="film:vertigo"]').tap();
    await expect(peek).toBeVisible();
    await expect(peek).toBeInViewport({ ratio: 1 });
    await expect(page.locator('#map-peek-title')).toHaveText('Vertigo');
    await expect(page.locator('#map-peek-link')).toHaveAttribute('href', /\/films\/vertigo\/$/);

    await page.locator('#map-peek-details').tap();
    await expect(page.locator('#panel-title')).toBeInViewport();
    await expect(page.locator('#panel-title')).toHaveText('Vertigo');

    await page.locator('#panel-close').tap();
    await expect(peek).toBeHidden();
  });

  test('the maximized map still pans with one finger', async ({ page }) => {
    await openMap(page);
    await page.locator('#map-expand').tap();
    await expect(page.locator('#map-workspace')).toHaveClass(/is-expanded/);
    await expect(page.locator('#map-peek')).toBeHidden();
    // Let the maximize reframe settle before measuring.
    let last = '';
    await expect
      .poll(async () => {
        const now = (await containerTransform(page)) ?? '';
        const stable = now === last;
        last = now;
        return stable;
      }, { intervals: [250] })
      .toBe(true);

    await swipeOverGraph(page, -200);

    await expect.poll(() => containerTransform(page)).not.toBe(last);
  });
});

for (const [prefix, verb] of [['', 'cites'], ['/es', 'cita a']]) {
  test(`grouped list directions in ${prefix || 'en'}`, async ({ page }) => {
    await openMap(page, `${prefix}/map/?view=list`);
    const afterHours = page.locator('.map-list-film[data-id="film:after-hours"]');
    await expect(afterHours.locator('h5')).toHaveCount(3);
    await expect(afterHours.locator('.map-list-direction')).toHaveCount(6);

    const { links } = JSON.parse((await page.locator('#graph-data').textContent())!) as {
      links: { notes?: { from: string; to: string; note: string }[] }[];
    };
    const pairs = links.flatMap(({ notes }) => notes ? [notes] : []);
    expect(pairs.some((notes) => notes.length === 1)).toBe(true);
    const rows = await page.locator('.map-list-film').evaluateAll((films) =>
      Object.fromEntries(films.map((film) => [film.getAttribute('data-id')!, {
        title: film.querySelector('h4')!.textContent!.trim(),
        groups: Array.from(film.querySelectorAll('.map-list-links li'), (group) => ({
          title: group.querySelector('h5')!.textContent!.trim(),
          notes: Array.from(group.querySelectorAll('p'), (p) => p.textContent!.replace(/\s+/g, ' ').trim()),
        })),
      }] as const))
    );
    for (const notes of pairs) {
      for (const id of [notes[0].from, notes[0].to]) {
        const other = id === notes[0].from ? notes[0].to : notes[0].from;
        const groups = rows[id].groups.filter((group) => group.title === rows[other].title);
        expect(groups).toHaveLength(1);
        expect(groups[0].notes).toEqual(notes.map(({ from, to, note }) =>
          `${id === from ? '→' : '←'} ${rows[from].title} ${verb} ${rows[to].title} ${note}`.replace(/\s+/g, ' ')
        ));
      }
    }
  });
}

test.describe('map list view', () => {
  const list = '#map-list';

  test('switches to a list with one article per director', async ({ page }) => {
    await openMap(page);
    await page.getByRole('button', { name: 'List', exact: true }).click();
    await expect(page.locator(list)).toBeVisible();
    await expect(page.locator('.map-shell')).toBeHidden();
    await expect(page).toHaveURL(/[?&]view=list/);
    const viewpoints = Number(
      await page.locator('.map-stats div').filter({ hasText: 'Viewpoints' }).locator('dd').textContent()
    );
    await expect(page.locator(`${list} .map-list-director`)).toHaveCount(viewpoints);
  });

  test('lists every film of the graph exactly once', async ({ page }) => {
    await openMap(page, '/map/?view=list');
    const graphFilms = await page.evaluate(() =>
      (JSON.parse(document.getElementById('graph-data')!.textContent!).nodes as { kind: string; slug: string }[])
        .filter((item) => item.kind === 'film')
        .map((item) => item.slug)
        .sort()
    );
    const listed = await page
      .locator(`${list} .map-list-film h4 a`)
      .evaluateAll((links) => links.map((link) => link.getAttribute('href')!.split('/').filter(Boolean).at(-1)!).sort());
    expect(listed).toEqual(graphFilms);
  });

  test('the search box filters the list by title', async ({ page }) => {
    await openMap(page, '/map/?view=list');
    await page.locator('#map-search').fill('vertigo');
    await expect(page.locator(`${list} .map-list-film:visible`)).toHaveCount(1);
    await expect(page.locator(`${list} .map-list-film:visible h4`)).toHaveText('Vertigo');
    await page.locator('#map-search').fill('');
    await expect(page.locator(`${list} .map-list-film:visible`)).toHaveCount(
      await page.locator(`${list} .map-list-film`).count()
    );
  });

  test('"Locate in map" goes back to the map with that film selected', async ({ page }) => {
    await openMap(page, '/map/?view=list');
    await page.locator(`${list} .map-list-film[data-id="film:vertigo"] .map-list-locate`).click();
    await expect(page.locator('.map-shell')).toBeVisible();
    await expect(page.locator(list)).toBeHidden();
    await expect(page.locator('#graph .node[data-id="film:vertigo"]')).toHaveClass(/is-active/);
    await expect(page).not.toHaveURL(/view=list/);
  });

  test.describe('without JavaScript', () => {
    test.use({ javaScriptEnabled: false });

    test('the list is the page', async ({ page }) => {
      await page.goto('/map/');
      await expect(page.locator(list)).toBeVisible();
      await expect(page.locator('.map-shell')).toBeHidden();
      expect(await page.locator(`${list} a`).count()).toBeGreaterThan(50);
    });
  });
});

test.describe('map card size', () => {
  type GraphFilm = { id: string; kind: string; citedBy: number };

  const filmsByCitations = (page: Page) =>
    page.evaluate(() =>
      (JSON.parse(document.getElementById('graph-data')!.textContent!).nodes as GraphFilm[])
        .filter((item) => item.kind === 'film')
        .sort((a, b) => b.citedBy - a.citedBy)
    );

  const bodyScale = async (page: Page, id: string) => {
    const transform = await page.locator(`#graph .node[data-id="${id}"] .node-body`).getAttribute('transform');
    return Number(/scale\(([^)]+)\)/.exec(transform ?? '')?.[1] ?? 1);
  };

  test('follows the citation tiers', async ({ page }) => {
    await openMap(page);
    const films = await filmsByCitations(page);
    const tier = (count: number) => (count >= 7 ? 1.4 : count >= 4 ? 1.25 : count >= 2 ? 1.12 : 1);
    expect(await bodyScale(page, films[0]!.id)).toBeGreaterThan(1);
    expect(films.at(-1)!.citedBy).toBe(0);
    for (const film of films) expect(await bodyScale(page, film.id), film.id).toBe(tier(film.citedBy));
    await expect(page.locator('.map-stage-label')).toContainText('Size = times cited');
  });

  test('the tooltip says how often a film is cited', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await openMap(page, '/es/map/');
    const [film] = await filmsByCitations(page);
    await page.locator(`#graph .node[data-id="${film!.id}"]`).hover();
    await expect(page.locator('#map-tooltip')).toContainText(`citada por ${film!.citedBy}`);
    await expect(page.locator('.map-stage-label')).toContainText('Tamaño = veces citada');
  });

  test('cards do not overlap', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await openMap(page);
    const overlaps = await page.evaluate(() => {
      const cards = [...document.querySelectorAll('#graph .node-film')].map((node) => ({
        id: node.getAttribute('data-id'),
        box: node.querySelector('.film-card')!.getBoundingClientRect(),
      }));
      return cards.flatMap((a, index) =>
        cards
          .slice(index + 1)
          .filter(
            (b) =>
              Math.min(a.box.right, b.box.right) - Math.max(a.box.left, b.box.left) > 4 &&
              Math.min(a.box.bottom, b.box.bottom) - Math.max(a.box.top, b.box.top) > 4
          )
          .map((b) => `${a.id} / ${b.id}`)
      );
    });
    expect(overlaps).toEqual([]);
  });
});

test.describe('map chronology', () => {
  const setMode = async (page: Page, name: string, mode: string) => {
    await page.getByRole('button', { name, exact: true }).click();
    await expect(page.locator('#map-workspace')).toHaveAttribute('data-map-mode', mode);
  };
  const openTimeline = async (page: Page) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await openMap(page, '/map/?mode=timeline');
    await expect(page.locator('#map-workspace')).toHaveAttribute('data-map-mode', 'timeline');
  };
  const films = (page: Page) =>
    page.evaluate(() => {
      const nodes = JSON.parse(document.getElementById('graph-data')!.textContent!).nodes as {
        id: string;
        kind: string;
        year: number;
      }[];
      return nodes
        .filter((item) => item.kind === 'film')
        .sort((a, b) => a.year - b.year)
        .map((item) => {
          const box = document.querySelector(`#graph .node[data-id="${item.id}"] .film-card`)!.getBoundingClientRect();
          return { id: item.id, year: item.year, x: box.left + box.width / 2 };
        });
    });

  test('orders films by year, and going back restores the constellation', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await openMap(page);
    const constellation = await nodePositions(page);
    await expect(page.locator('#graph .time-axis')).toBeHidden();

    await setMode(page, 'Chronology', 'timeline');
    await expect(page).toHaveURL(/[?&]mode=timeline/);
    const ordered = await films(page);
    for (let i = 1; i < ordered.length; i++) {
      expect(ordered[i]!.x, ordered[i]!.id).toBeGreaterThanOrEqual(ordered[i - 1]!.x - 1);
    }
    expect(await nodePositions(page)).not.toEqual(constellation);

    await setMode(page, 'Constellation', 'constellation');
    expect(await nodePositions(page)).toEqual(constellation);
    await expect(page).not.toHaveURL(/mode=/);
  });

  test('shows a decade axis that starts with the oldest film', async ({ page }) => {
    await openTimeline(page);
    await expect(page.locator('#graph .time-axis')).toBeVisible();
    const [first] = await films(page);
    await expect(page.locator('#graph .decade-tick text').first()).toHaveText(`${Math.floor(first!.year / 10) * 10}s`);
    const axisFits = await page.evaluate(() => {
      const frame = document.getElementById('graph')!.getBoundingClientRect();
      return [...document.querySelectorAll('#graph .decade-tick text')].every((label) => {
        const box = label.getBoundingClientRect();
        return box.left >= frame.left && box.right <= frame.right && box.bottom <= frame.bottom;
      });
    });
    expect(axisFits).toBe(true);
  });

  for (const viewport of [
    { width: 1280, height: 800 },
    { width: 390, height: 844 },
  ]) {
    test(`the axis and nodes are clear of the stage controls at ${viewport.width}px`, async ({ page }) => {
      await page.setViewportSize(viewport);
      await openMap(page, '/map/?mode=timeline');
      const covered = await page.evaluate(() => {
        const controls = [...document.querySelectorAll('.map-hints span, .map-zoom, .map-stage-label span')]
          .map((item) => item.getBoundingClientRect())
          .filter((box) => box.width > 0);
        return [...document.querySelectorAll('#graph .decade-tick text, #graph .director-core, #graph .film-card')]
          .filter((label) => {
            const a = label.getBoundingClientRect();
            return controls.some((b) => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top);
          })
          .map((label) => label.textContent);
      });
      expect(covered).toEqual([]);
      expect(await nodesOutsideSvg(page)).toEqual([]);
    });
  }

  test('keeps cards apart and directors above the films', async ({ page }) => {
    await openTimeline(page);
    const result = await page.evaluate(() => {
      const rects = (selector: string) =>
        [...document.querySelectorAll(selector)].map((item) => item.getBoundingClientRect());
      const cards = rects('#graph .film-card');
      const discs = rects('#graph .director-core');
      const overlaps = (boxes: DOMRect[]) =>
        boxes.flatMap((a, i) =>
          boxes
            .slice(i + 1)
            .filter(
              (b) =>
                Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1 &&
                Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1
            )
        ).length;
      return {
        cards: overlaps(cards),
        discs: overlaps(discs),
        gap: Math.min(...cards.map((box) => box.top)) - Math.max(...discs.map((box) => box.bottom)),
      };
    });
    expect(result.cards).toBe(0);
    expect(result.discs).toBe(0);
    expect(result.gap).toBeGreaterThan(0);
  });

  test('nodes cannot be dragged', async ({ page }) => {
    await openTimeline(page);
    const film = page.locator('#graph .node-film').first();
    const original = await film.getAttribute('transform');
    await film.scrollIntoViewIfNeeded();
    const box = (await film.boundingBox())!;
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await page.mouse.move(box.x + 120, box.y + 70, { steps: 8 });
    await page.mouse.up();
    expect(await film.getAttribute('transform')).toBe(original);
  });

  test('survives a reload, with a selection, in Spanish', async ({ page }) => {
    await openMap(page, '/es/map/?mode=timeline#film:vertigo');
    await expect(page.locator('#map-workspace')).toHaveAttribute('data-map-mode', 'timeline');
    const before = await nodePositions(page);
    await page.reload();
    await expect(page.locator('#map-workspace')).toHaveAttribute('data-map-ready', 'true');
    await expect(page.getByRole('button', { name: 'Cronología' })).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('#panel-title')).toHaveText('Vértigo');
    expect(await nodePositions(page)).toEqual(before);
    await expect(page).toHaveURL(/mode=timeline#film:vertigo$/);
  });

  test('switching twice mid-transition ends in the constellation', async ({ page }) => {
    await openMap(page);
    const constellation = await nodePositions(page);
    await page.getByRole('button', { name: 'Chronology', exact: true }).click();
    await page.getByRole('button', { name: 'Constellation', exact: true }).click();
    await expect.poll(() => nodePositions(page)).toEqual(constellation);
  });

  test('switching is instant with reduced motion', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await openMap(page);
    const mode = await page.evaluate(() => {
      document.querySelector<HTMLButtonElement>('[data-mode="timeline"]')!.click();
      return document.getElementById('map-workspace')!.dataset.mapMode;
    });
    expect(mode).toBe('timeline');
  });
});

for (const [width, height] of [[390, 844], [1024, 664], [1440, 900]]) {
  for (const prefix of ['', '/es']) {
    test(`map entry at ${width} in ${prefix || 'en'}`, async ({ page }) => {
      await page.setViewportSize({ width, height });
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await openMap(page, `${prefix}/map/`);
      await page.locator('#map-workspace').evaluate((el) => el.scrollIntoView());
      const start = page.locator('[data-start]');
      for (const control of [start, page.locator('#map-search'), page.locator('[data-view="list"]')]) {
        await expect(control).toBeInViewport();
      }
      await expect(page.locator('.node.is-selected')).toHaveCount(0);
      await start.press('Enter');
      const selected = page.locator('.node.is-selected');
      await expect(selected).toHaveAttribute('data-id', (await start.getAttribute('data-start'))!);
      await expect(selected).toBeInViewport({ ratio: 0.95 });
      await expect.poll(() => zoomScale(page)).toBeGreaterThan(1.4);
    });
  }
}

for (const { path, maximize } of [
  { path: '/map/', maximize: 'Maximize map' },
  { path: '/es/map/', maximize: 'Maximizar mapa' },
]) {
  test(`an empty search keeps the selection in ${path}`, async ({ page }) => {
    await openMap(page, path);
    const search = page.locator('#map-search');
    const expectHeat = async () => {
      await expect(page.locator('#panel-title')).toHaveText('Heat');
      await expect(page).toHaveURL(/#film:heat$/);
    };

    await page.getByRole('button', { name: maximize }).click();
    await search.fill('heat');
    await search.press('Enter');
    await expectHeat();

    // Escape clears the search box on its way out of the expanded view.
    await search.press('Escape');
    await expect(page.locator('#map-workspace')).not.toHaveClass(/is-expanded/);
    await expect(search).toHaveValue('');
    await expectHeat();

    await search.fill('  ');
    await search.press('Enter');
    await expectHeat();
    await search.blur();
    await expectHeat();
  });
}
