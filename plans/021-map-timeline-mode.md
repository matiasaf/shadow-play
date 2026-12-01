# Plan 021: A chronological mode for the map

> **Executor instructions**: Follow this plan step by step. Run every
> verification command and confirm the expected result before moving to the
> next step. If anything in the "STOP conditions" section occurs, stop and
> report — do not improvise. When done, update the status row for this plan
> in `plans/README.md` — unless a reviewer dispatched you and told you they
> maintain the index.
>
> **Drift check (run first)**: `git diff --stat fdbeea6..HEAD -- src/components/MapView.astro src/i18n/ui.ts tests/e2e/map.spec.ts`
> This is the last plan of the batch. `MapView.astro` will look very different from
> `fdbeea6`. Confirm that `computeLayout()` (plan 012) and the `readState/writeState` pair
> (plan 016, optional) exist before starting.

## Status

- **Priority**: P3
- **Effort**: M–L
- **Risk**: MEDIUM (second layout and animated transitions)
- **Depends on**: plans/012-map-stable-layout-and-fit.md (**hard**: build-time layout + fit); plans/016-map-state-in-url.md (**soft**: `?mode=`)
- **Category**: direction (map)
- **Planned at**: commit `fdbeea6`, 2026-12-01

## Why this matters

The constellation shows *who is near whom*, but not *when*. The archive spans from *Double
Indemnity* (1944) to films from this decade, and many written ideas cross decades: a 2010s
film answering a 1950s noir. A timeline mode, with films on a horizontal year axis and the same
idea edges between them, shows lineage. You can see which ideas reach back in time, which
directors span eras, and how a theme thread (plan 015) moves through the decades.

## Current state

- After plan 012: the frontmatter has `computeLayout(nodes, links, canvas)`, which writes
  `x`/`y`. The client renders from those positions, with `fitView()` and home positions for
  reset.
- Film nodes have `year`; directors do not.
- There is no axis or mode concept in the map today.

## Commands you will need

| Purpose | Command | Expected on success |
|---------|---------|---------------------|
| Build | `npm run build` | exit 0 |
| Focused e2e | `npx playwright test tests/e2e/map.spec.ts --project=chromium` | all pass |
| Full e2e | `npm run test:e2e` | all pass |
| Demo | `npm run demo -- tests/demo/map-timeline.demo.ts` | GIF written |

## Scope

**In scope**:
- `src/components/MapView.astro`
- `src/i18n/ui.ts`
- `tests/e2e/map.spec.ts`
- `tests/demo/map-timeline.demo.ts` (create)

**Out of scope**:
- Dragging nodes in timeline mode (disabled there).
- A separate page or route.

## Git workflow

Follow `.agents/skills/ship-pr/SKILL.md`: branch `feat/map-timeline`, commit such as
`feat: add a chronological mode to the map`, PR with demo GIF.

## Steps

### Step 1: Second build-time layout

Add `computeTimeline(nodes, links)` in the frontmatter:

- Canvas `{ width: 2400, height: 1100 }`. `x = scaleLinear([minYear - 2, maxYear + 2], [120, 2280])`.
- Films: `fx = x(year)` (fixed), `y` free. Forces: `forceY(height / 2).strength(0.05)`,
  collide (the same radii as the constellation, including plan 020's scale if merged), and
  membership links at low strength (0.2) so a director's films keep a similar height.
- Directors: `fx = x(median year of their films)`. Push them into a band above the films with
  `forceY(160).strength(0.6)`. Collide 94.
- Tick 400 times and store the result as `tx`/`ty` on each node. Keep `x`/`y` from the
  constellation untouched.

### Step 2: Mode toggle and transition

- Toolbar segmented control: "Constellation" / "Chronology" ("Constelación" / "Cronología"),
  with `aria-pressed`. i18n keys `map.modeConstellation`, `map.modeTimeline`.
- Switching mode animates every node from its current position to the target set
  (`tx/ty` or home `x/y`) over 700 ms (0 under reduced motion). Use a `d3.timer` or a
  transition tween that updates the data `x`/`y` and calls the same tick renderer, so edges,
  arrows, labels and the theme thread follow.
- Then call `fitView(true)`.
- In timeline mode, disable node drag (drag filter returns false). The simulation stays
  stopped. Selection, hover, panel and threads behave the same.
- Persist as `?mode=timeline` through plan 016's `readState/writeState` if available
  (default omitted).

### Step 3: Year axis

A `<g class="time-axis">` inside the zoomable container, visible only in timeline mode (fade):
a baseline under the films, with decade ticks and labels (`1940s`, `1950s`…) in mono 10 px,
`var(--text-faint)`. Add very faint vertical decade bands across the full height to help
reading.

### Step 4: Tests

1. Toggle Chronology: after the transition (`data-map-mode="timeline"` set on
   `#map-workspace` when it ends), sort films by year from `#graph-data`. Their screen x
   (from `getBoundingClientRect`) is non-decreasing, with a tolerance of half a card width for
   equal years.
2. The axis is visible, and the first decade label matches `minYear`'s decade.
3. Toggle back: every node's `transform` equals its constellation value (plan 012's stability
   test helper).
4. Dragging a node in timeline mode does not change its transform.
5. (If 016 merged) Reload with `?mode=timeline`, and the map opens in timeline mode.

### Step 5: Demo

`tests/demo/map-timeline.demo.ts`: open `/map/`, switch to Chronology (watch the morph),
hover an idea edge that spans decades, pick a theme thread to see it run left to right, then
switch back. Under 20 s.

## Test plan

Five new tests in `tests/e2e/map.spec.ts`.

## Done criteria

- [ ] `npm run build` exits 0
- [ ] `npm run test:e2e` exits 0
- [ ] Films are ordered by year in timeline mode; constellation positions are restored exactly
- [ ] Reduced motion: switching is instant
- [ ] Strings in `en` and `es`
- [ ] Only in-scope files changed
- [ ] `plans/README.md` row updated

## STOP conditions

- `computeLayout` from plan 012 does not exist: stop.
- Same-year films overlap so badly that cards hide each other after 400 ticks: report a
  screenshot before widening the canvas past 3000 px.

## Maintenance notes

- Directors in the band above use the median year. If a director's films span more than 40
  years, consider a horizontal "career bar" behind their node instead.
