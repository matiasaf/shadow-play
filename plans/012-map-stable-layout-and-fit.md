# Plan 012: Stable map layout, fit-to-view and zoom controls

> **Executor instructions**: Follow this plan step by step. Run every
> verification command and confirm the expected result before moving to the
> next step. If anything in the "STOP conditions" section occurs, stop and
> report — do not improvise. When done, update the status row for this plan
> in `plans/README.md` — unless a reviewer dispatched you and told you they
> maintain the index.
>
> **Drift check (run first)**: `git diff --stat fdbeea6..HEAD -- src/components/MapView.astro src/i18n/ui.ts tests/e2e/`
> If any in-scope file changed since this plan was written, compare the
> "Current state" excerpts against the live code before proceeding; on a
> mismatch, treat it as a STOP condition.

## Status

- **Priority**: P1
- **Effort**: M
- **Risk**: MEDIUM (touches the force simulation every later map plan builds on)
- **Depends on**: —
- **Category**: UX (map)
- **Planned at**: commit `fdbeea6`, 2026-12-01

## Why this matters

A map is only a map if things stay where you left them. Today the layout is computed in the
browser on every load. d3-force v3 is deterministic for identical input, but the input is not
stable: the center force uses the SVG's pixel size, the `ResizeObserver` reheats the
simulation, node order follows `watchedOn`, and the English and Spanish graphs differ because
tag-based theme links are language-specific. So the map rearranges itself between a laptop and
a phone, between `/map/` and `/es/map/`, and every time a film is added. On load, nodes also fly
in for a second or two, and "Reset view" returns to `zoomIdentity` instead of framing the graph,
so on narrow screens part of it is off-canvas.

## Current state

- `src/components/MapView.astro:324-334` — viewport and zoom:

  ```ts
  let width = svgEl.clientWidth || 900;
  let height = svgEl.clientHeight || Math.max(650, Math.round(width * 0.68));
  const svg = d3.select(svgEl).attr('viewBox', `0 0 ${width} ${height}`);
  const container = svg.append('g');
  const zoomBehavior = d3.zoom<SVGSVGElement, unknown>().scaleExtent([0.45, 2.8]) ...
  ```

- `MapView.astro:455-482` — the client-side simulation (link distance/strength by type,
  charge −1150 directors / −360 films, `forceCenter(width / 2, height / 2)`, collide 94/74).
- `MapView.astro:484-501` — drag reheats with `alphaTarget(0.25)`.
- `MapView.astro:515-518` — `resetView()` transitions to `d3.zoomIdentity` and reheats.
- `MapView.astro:763-772` — `resizeGraph()` resets the center force and reheats (`alpha(0.2)`).
- `MapView.astro:16-91` — the frontmatter builds `graph = { nodes, links }`; links are
  `membership`, `idea` (from `connections`) and `theme` (pairwise shared tags, language-specific).
- There is no `prefers-reduced-motion` handling in the map script (other views use
  `window.matchMedia('(prefers-reduced-motion: reduce)')`, e.g. `HomeView.astro:871`).
- There is no map-specific e2e spec; `tests/e2e/basic.spec.ts:25-45` walks the map and relies
  on `#map-workspace[data-map-ready="true"]`.

## Commands you will need

| Purpose | Command | Expected on success |
|---------|---------|---------------------|
| Build | `npm run build` | exit 0 |
| Focused e2e | `npx playwright test tests/e2e/map.spec.ts --project=chromium` | all pass |
| Full e2e | `npm run test:e2e` | all pass |
| Demo | `npm run demo -- tests/demo/map-layout.demo.ts` | GIF written |

## Scope

**In scope**:
- `src/components/MapView.astro`
- `src/i18n/ui.ts` (new `map.zoomIn`, `map.zoomOut`, `map.fit` in `en` and `es`)
- `tests/e2e/map.spec.ts` (create; later map plans extend it)
- `tests/demo/map-layout.demo.ts` (create)

**Out of scope**:
- Node sizes, hover, panel content, URL state (plans 013–020).
- Any new dependency. `d3` is already a dependency and runs in Node.

## Git workflow

Follow `.agents/skills/ship-pr/SKILL.md`: branch `feat/map-stable-layout`, commit such as
`feat: precompute a stable map layout and fit it to the view`, PR with demo GIF.

## Steps

### Step 1: Compute the layout at build time

In the frontmatter of `MapView.astro`, after `graph` is built:

1. Define a fixed virtual canvas, e.g. `const LAYOUT = { width: 1600, height: 1100 }`.
2. Build the layout input from **language-neutral data only**: all nodes plus the
   `membership` and `idea` links. Leave `theme` links out of the layout forces, because they
   come from translated tags (keep them in `graph.links` for rendering).
3. Sort nodes by `id` and give each one a deterministic initial position derived from a
   small string hash of its id (e.g. FNV-1a → angle and radius around the canvas center).
   That way adding a film perturbs the others only through forces, not through the
   phyllotaxis index shift.
4. Clone the nodes and links (`forceLink` mutates `source`/`target` into objects), run
   `d3.forceSimulation(...)` with the same forces as `MapView.astro:455-467`, using
   `forceCenter(LAYOUT.width / 2, LAYOUT.height / 2)`. Call `.stop()`, then `.tick(400)`.
5. Copy `Math.round(x)` / `Math.round(y)` back onto each node in `graph.nodes` as `x`, `y`.

Import from `d3` in the frontmatter (`import { forceSimulation, forceLink, forceManyBody,
forceCenter, forceCollide } from 'd3';`).

**Verify**: `npm run build` exit 0, then
`grep -o '"x":[0-9-]*' dist/map/index.html | head -3` prints numbers and
`diff <(grep -o '"id":"[^"]*","[^}]*"x":[0-9-]*,"y":[0-9-]*' dist/map/index.html | sed 's/"title":"[^"]*"//') <(grep -o '"id":"[^"]*","[^}]*"x":[0-9-]*,"y":[0-9-]*' dist/es/map/index.html | sed 's/"title":"[^"]*"//')`
is empty or differs only in translated text fields (adjust the grep if needed). The goal is
that ids → x,y are identical in both languages.

### Step 2: Render from the precomputed positions

On the client:

- Keep the nodes' `x`/`y` from the JSON. Create the simulation with the same forces **minus
  `forceCenter`**, then call `simulation.stop()` and run the tick renderer once, so the
  first paint is the final layout (no fly-in).
- Store each node's home position (`homeX`, `homeY`).
- Drag: on start, `simulation.alphaTarget(0.1).restart()` (lower than today, so a drag does
  not reshuffle the whole graph). On end, `alphaTarget(0)`, and let it settle.
- `resizeGraph()`: update `width`/`height`/`viewBox`, **do not reheat**. Call `fitView(false)`
  unless the user has panned or zoomed (see Step 3).

**Verify**: `npm run build`; load `/map/` in `npm run preview`. Nodes appear already placed.
Resizing the window does not move nodes relative to each other.

### Step 3: Fit-to-view and zoom controls

- `fitView(animate: boolean)`: compute the bounding box of all nodes (pad by the director
  halo radius 76 and the film card half-size 56×42 plus the year label), then
  `scale = clamp(min(width / bw, height / bh) * 0.92, 0.45, 2.8)` and translate to center.
  Apply with `zoomBehavior.transform`, with a 500 ms transition when animating.
- Track `userMoved`: set to `true` in the zoom handler when `event.sourceEvent` is present
  (a user gesture), and reset to `false` in `fitView`.
- On load: `fitView(false)` before `data-map-ready` is set. If the URL hash selects a node
  (the existing `#director:…`/`#film:…` behavior at `MapView.astro:814-816`), keep focusing
  that node after fitting.
- `resetView()` (the existing toolbar button): clear the selection (as today), restore every
  node to `homeX/homeY` (clear `fx/fy`), stop the simulation, re-render, and `fitView(true)`.
- Add a small control cluster at the bottom-right of `.map-stage`: zoom in (`scaleBy 1.3`),
  zoom out (`scaleBy 1/1.3`), fit (`fitView(true)`). Use `<button type="button">` elements
  with `aria-label`s from new i18n keys `map.zoomIn`, `map.zoomOut`, `map.fit`
  (en: "Zoom in", "Zoom out", "Fit map"; es: "Acercar", "Alejar", "Encuadrar mapa").
  Style them like `.map-tool-button`. Keep `.map-hints` on the left.

### Step 4: Reduced motion

`const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;`. Use a duration
of 0 for every transition in the map (`focusNode`, `fitView`, zoom buttons) when it is true.

**Verify**: `npm run build` exit 0.

### Step 5: Tests

Create `tests/e2e/map.spec.ts`:

1. **Stable across viewports and languages**: add `data-id` (the node id) to each node
   `<g>` in the client script. Load `/map/` at 1280×800 and read every `#graph .node`'s
   `transform` attribute keyed by `data-id` (titles are translated, ids are not). Repeat at
   390×844 and on `/es/map/`. Expect identical `translate(x,y)` maps.
2. **Fits on load**: at 390×844 and 1280×800, after `data-map-ready`, every `.node`'s
   bounding box lies inside `#graph`'s bounding box (1 px tolerance).
3. **Reset restores**: drag a film node 150 px with the mouse, click the reset button, and
   expect that node's `transform` to equal its original value.
4. **Zoom buttons**: clicking "Zoom in" changes the container `<g>` transform scale up;
   "Fit map" brings every node back inside the SVG.

**Verify**: focused e2e passes; `npm run test:e2e` all pass (especially `basic.spec.ts`).

### Step 6: Demo

`tests/demo/map-layout.demo.ts` (copy the shape of `tests/demo/archive-tour.demo.ts`): open
`/map/`, show the framed graph, zoom in twice with the buttons, drag a film, click reset,
show it snapping home. Under 15 s.

## Test plan

New `tests/e2e/map.spec.ts` with the four tests above.

## Done criteria

- [ ] `npm run build` exits 0
- [ ] `npm run test:e2e` exits 0 including `map.spec.ts`
- [ ] Node positions are identical across 1280×800, 390×844, `/map/` and `/es/map/`
- [ ] No `forceCenter` call remains in the client script
- [ ] New strings exist in both `en` and `es` in `src/i18n/ui.ts`
- [ ] Only in-scope files changed
- [ ] `plans/README.md` row updated

## STOP conditions

- `d3` cannot be imported in the Astro frontmatter (SSR/ESM error) after one attempt with
  named imports from `d3-force`: report the error, do not add a new dependency.
- `/map/` and `/es/map/` positions differ after Step 1: the `en`/`es` `connections` differ for
  some film (content drift). Report the slugs; do not edit content.
- The precomputed layout visibly overlaps nodes (cards on top of each other) after 400 ticks:
  report a screenshot before tuning forces beyond tick count.

## Maintenance notes

- Adding a film still moves its neighbors. That is expected and small, because initial
  positions are hash-based per id.
- Plans 020 (size by citations) and 021 (timeline) reuse this build-time layout. Keep the
  layout code in one function (`computeLayout(nodes, links, canvas)`) so they can call it.
