# Plan 020: Size film nodes by how often other studies cite them

> **Executor instructions**: Follow this plan step by step. Run every
> verification command and confirm the expected result before moving to the
> next step. If anything in the "STOP conditions" section occurs, stop and
> report — do not improvise. When done, update the status row for this plan
> in `plans/README.md` — unless a reviewer dispatched you and told you they
> maintain the index.
>
> **Drift check (run first)**: `git diff --stat fdbeea6..HEAD -- src/components/MapView.astro src/i18n/ui.ts tests/e2e/map.spec.ts`
> Expect plans 012 and 017 to have changed `MapView.astro`. Confirm that film nodes carry
> `citedBy` (017) and that a build-time `computeLayout` exists (012).

## Status

- **Priority**: P3
- **Effort**: S
- **Risk**: LOW
- **Depends on**: plans/017-map-link-direction.md (**hard**: `citedBy`); plans/012-map-stable-layout-and-fit.md (**hard**: collision radius lives in the build-time layout)
- **Category**: UX (map)
- **Planned at**: commit `fdbeea6`, 2026-12-01

## Why this matters

Every film card has the same size, so the map hides its own structure. Some films are the
notebook's anchors: at planning time *Vertigo* was cited by 12 other studies, *Barton Fink* by
10 and *Lost Highway* by 9, while 7 films are cited by none. Scaling cards by incoming
citations makes those centers of gravity visible at a glance, without adding any UI.

## Current state

- `src/components/MapView.astro:296` — `const filmSize = { width: 112, height: 84 };` used
  by every film shape (`MapView.astro:401-453`).
- Collision radius: 74 for films (client at `MapView.astro:467`; after plan 012 also in the
  build-time layout).
- After plan 017: film nodes have `citedBy: number`.

## Commands you will need

| Purpose | Command | Expected on success |
|---------|---------|---------------------|
| Build | `npm run build` | exit 0 |
| Focused e2e | `npx playwright test tests/e2e/map.spec.ts --project=chromium` | all pass |
| Full e2e | `npm run test:e2e` | all pass |
| Demo | `npm run demo -- tests/demo/map-size.demo.ts` | GIF written |

## Scope

**In scope**:
- `src/components/MapView.astro`
- `src/i18n/ui.ts`
- `tests/e2e/map.spec.ts`
- `tests/demo/map-size.demo.ts` (create)

**Out of scope**:
- Director node size (already shows film count).

## Git workflow

Follow `.agents/skills/ship-pr/SKILL.md`: branch `feat/map-size-by-citations`, commit such as
`feat: size map films by how often they are cited`, PR with demo GIF.

## Steps

### Step 1: Scale tiers

In the frontmatter, add `scale` to film nodes from `citedBy`: 0–1 → 1, 2–3 → 1.12,
4–6 → 1.25, 7+ → 1.4. Use stepped tiers rather than a continuous scale, so sizes read as
categories.

### Step 2: Render

Wrap each film's shapes in an inner `<g class="node-body" transform="scale(s)">`, so the
outer `translate` from the tick handler is untouched. Keep the year label outside the scaled
group, positioned at `filmSize.height / 2 * s + 16`, so its font size does not grow.

### Step 3: Layout and hit areas

- Collision radius for films becomes `74 * scale` in both the build-time `computeLayout`
  and the client simulation.
- The plan 017 arrow clipping uses the scaled rect.
- The plan 012 fit bbox uses the scaled sizes.

### Step 4: Legend and copy

- In `.map-stage-label`, add a second line: "Size = times cited" / "Tamaño = veces citada"
  (i18n key `map.sizeLegend`).
- The tooltip (plan 014) and the panel kicker (plan 017) already show "cited by N". Check
  that they do.

### Step 5: Tests

1. The most cited film (computed from `#graph-data` in the test) has a `.node-body`
   transform scale > 1, and a film with `citedBy: 0` has scale 1 (or no transform).
2. **No overlaps**: after load, no two film `.film-card` client rects intersect by more than
   4 px on both axes.
3. Re-run plan 012's "fits on load" test, which must still pass with bigger cards.

### Step 6: Demo

`tests/demo/map-size.demo.ts`: open `/map/`, pause on the framed map, hover the biggest card,
then select it. Under 12 s.

## Test plan

Two new tests plus the existing fit test.

## Done criteria

- [ ] `npm run build` exits 0
- [ ] `npm run test:e2e` exits 0
- [ ] Card size follows the citation tiers, with no overlaps
- [ ] Legend string in `en` and `es`
- [ ] Only in-scope files changed
- [ ] `plans/README.md` row updated

## STOP conditions

- `citedBy` is missing (plan 017 not merged): stop.
- The overlap test fails after enlarging collision radii and 600 ticks: report a screenshot
  rather than tuning charge strengths blindly.
