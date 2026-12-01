# Plan 014: Hover and focus preview on the map (neighborhood, tooltip, edge notes)

> **Executor instructions**: Follow this plan step by step. Run every
> verification command and confirm the expected result before moving to the
> next step. If anything in the "STOP conditions" section occurs, stop and
> report — do not improvise. When done, update the status row for this plan
> in `plans/README.md` — unless a reviewer dispatched you and told you they
> maintain the index.
>
> **Drift check (run first)**: `git diff --stat fdbeea6..HEAD -- src/components/MapView.astro src/i18n/ui.ts tests/e2e/map.spec.ts`
> Plans 012 and 013 are expected to have changed `MapView.astro`. `select()` and the node
> rendering should still match the excerpts below in shape. On a mismatch you cannot explain
> from those plans, treat it as a STOP condition.

## Status

- **Priority**: P2
- **Effort**: M
- **Risk**: LOW
- **Depends on**: plans/013-map-panel-follows-layers.md (**soft**: same file; merge order only)
- **Category**: UX (map)
- **Planned at**: commit `fdbeea6`, 2026-12-01

## Why this matters

The map only reacts to clicks. To find out what a node is connected to, you have to select it,
which rewrites the panel and changes focus. Skimming the map, by moving the pointer across it
and asking "what is this, what does it touch?", is the most natural way to explore a graph, and
today it does nothing. The written notes, which explain *why* two films connect, are the heart
of the notebook. On the canvas they only show up as the generic label "IDEA" at the midpoint of
an edge.

## Current state

- `src/components/MapView.astro:531-564` — `select(id, focus)` computes the neighborhood and
  sets `is-active`, `is-near`, `is-dim` on nodes, `is-hot`/`is-dim` on links, `is-visible` on
  edge labels, then calls `fillPanel`.
- `MapView.astro:801-812` — only `click` and `keydown` handlers on nodes; no
  `pointerenter`/`pointerleave`/`focus`/`blur`.
- `MapView.astro:336-343` — edges are `<line>` with `stroke-width` 1–2 (hard to hover).
- `MapView.astro:345-369` — edge labels show only `config.ideaLabel` / `themeLabel` /
  `membershipLabel`.
- `.map-stage` (`MapView.astro:859`) is `position: relative`, a good anchor for an HTML tooltip.

## Commands you will need

| Purpose | Command | Expected on success |
|---------|---------|---------------------|
| Build | `npm run build` | exit 0 |
| Focused e2e | `npx playwright test tests/e2e/map.spec.ts --project=chromium` | all pass |
| Full e2e | `npm run test:e2e` | all pass |
| Demo | `npm run demo -- tests/demo/map-hover.demo.ts` | GIF written |

## Scope

**In scope**:
- `src/components/MapView.astro`
- `src/i18n/ui.ts` (only if a new label is needed)
- `tests/e2e/map.spec.ts`
- `tests/demo/map-hover.demo.ts` (create)

**Out of scope**:
- Touch devices. Hover must not change behavior for `pointerType !== 'mouse'`; touch is plan 018.
- Panel content (plan 013).

## Git workflow

Follow `.agents/skills/ship-pr/SKILL.md`: branch `feat/map-hover`, commit such as
`feat: preview map neighborhoods and notes on hover`, PR with demo GIF.

## Steps

### Step 1: Separate "focus" from "selection" in the highlight code

Refactor the class-setting part of `select()` into `applyHighlight(focusId: string | null)`.
Keep two pieces of state: `selected` (from clicks, drives the panel) and `previewed` (from
hover/focus). `applyHighlight(previewed ?? selected)` runs whenever either changes. `select()`
keeps calling `fillPanel`; preview never touches the panel.

**Verify**: `npm run build`; `npm run test:e2e` still all pass (pure refactor).

### Step 2: Node preview

- `node.on('pointerenter', (event, item) => { if (event.pointerType !== 'mouse') return; previewed = item.id; applyHighlight(...); showTooltip(item, this); })`
- `pointerleave` clears `previewed` and hides the tooltip.
- Keyboard parity: the nodes' `focus` and `blur` events do the same (nodes already have
  `tabindex=0`).
- Suppress previews while dragging or zooming: set a `isGesturing` flag in the drag
  start/end and the zoom `start`/`end` events, and ignore pointerenter while it is set.

### Step 3: Tooltip

Add `<div class="map-tooltip" id="map-tooltip" hidden aria-hidden="true"></div>` inside
`.map-stage`. Content:

- Film: a 16:9 thumbnail of `frame` (skip it if null), the title, then `year · director`.
- Director: the name, then "N films", then the first two obsessions.

Position it from the hovered element's `getBoundingClientRect()` relative to `.map-stage`'s
rect. Place it above the node, and flip below it when there is no room. Clamp it inside the
stage. Style it like the panel (dark surface, `var(--border)`, mono kicker, serif title), with
`pointer-events: none` and an opacity fade. Skip the fade under reduced motion.

### Step 4: Hoverable idea edges with their note

- For each `idea` link, render an invisible hit line with the same endpoints. Put it in a new
  `<g class="edge-hits">` above `links` and below `nodes`, with `stroke: transparent;
  stroke-width: 14; pointer-events: stroke`. Update its endpoints in the tick handler.
- Hit lines are disabled (`pointer-events: none`) when the idea layer is hidden.
- On mouse `pointerenter`: add `is-hot` to the matching visible edge, highlight both end nodes
  (`applyHighlight` with a small extension: accept a pair), and show the tooltip at the
  pointer with "Film A ↔ Film B" and the note text.
- On the canvas edge label (`relationLabel`), keep the short "Idea" chip. The note lives in
  the tooltip.

### Step 5: Tests

Extend `tests/e2e/map.spec.ts` (Chromium, mouse):

1. Hover a film node: compute its center with `boundingBox()` and use `page.mouse.move`.
   `#map-tooltip` becomes visible and contains the film title. At least one other node has
   `is-near`. Move the mouse to an empty corner of the stage: the tooltip is hidden and no
   node has `is-dim` (when nothing is selected).
2. With a selection active (`/map/#film:vertigo`), hover a different node, then leave it.
   The panel title still says Vertigo the whole time, and Vertigo is `is-active` again after
   leaving.
3. Hover an idea edge hit line: take the first `.edge-hits line`, read `x1/y1/x2/y2`, map its
   midpoint to the screen with `getScreenCTM()` inside `page.evaluate`, and move the mouse
   there. The tooltip contains "↔".
4. Keyboard: `focus()` a node, and the tooltip is visible.

### Step 6: Demo

`tests/demo/map-hover.demo.ts`: slowly move the cursor across three films and one director,
then over an idea edge so its note shows, then click to select. Under 15 s.

## Test plan

Four new tests in `tests/e2e/map.spec.ts`.

## Done criteria

- [ ] `npm run build` exits 0
- [ ] `npm run test:e2e` exits 0
- [ ] Hover never changes the panel or `selected`
- [ ] Touch interactions behave exactly as before (manual check in DevTools device mode)
- [ ] Only in-scope files changed
- [ ] `plans/README.md` row updated

## STOP conditions

- The hit lines block clicks on nodes (they render above them): fix the z-order once. If it
  still happens, report.
- Hover tests are flaky across 3 runs (`--repeat-each=3`): report rather than adding waits.

## Maintenance notes

- Plan 017 adds direction to idea edges. The tooltip should then read "A → B" with the note
  from A's study.
- Plan 020 adds a citation count. Add it to the film tooltip there.
