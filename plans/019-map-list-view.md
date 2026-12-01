# Plan 019: An accessible list view of the map

> **Executor instructions**: Follow this plan step by step. Run every
> verification command and confirm the expected result before moving to the
> next step. If anything in the "STOP conditions" section occurs, stop and
> report — do not improvise. When done, update the status row for this plan
> in `plans/README.md` — unless a reviewer dispatched you and told you they
> maintain the index.
>
> **Drift check (run first)**: `git diff --stat fdbeea6..HEAD -- src/components/MapView.astro src/i18n/ui.ts tests/e2e/`
> Earlier plans change `MapView.astro`. This plan adds markup and a toggle; check that the
> toolbar markup still resembles the excerpt below.

## Status

- **Priority**: P2
- **Effort**: M
- **Risk**: LOW
- **Depends on**: plans/016-map-state-in-url.md (**soft**: `?view=list` param); plans/017-map-link-direction.md (**soft**: both notes per pair)
- **Category**: accessibility + UX (map)
- **Planned at**: commit `fdbeea6`, 2026-12-01

## Why this matters

The map is the only place where the whole web of written connections is visible, and it is
only usable with a mouse and good eyesight:

- `<svg role="img">` makes every child presentational for assistive technology. The 58 nodes
  have `role="button"` and `tabindex=0`, but a screen reader announces one image and nothing
  inside it.
- Keyboard users have to tab through 58 nodes in data order, which has no spatial meaning.
- Without JavaScript the map is an empty box.

A server-rendered list (director → films → written connections with their notes) fixes all
three. It is also a pleasant way to *read* the connections on a phone.

## Current state

- `src/components/MapView.astro:191` — `<svg id="graph" role="img" aria-label={t('map.svgLabel')}></svg>`.
- `MapView.astro:371-381` — nodes get `role="button"`, `tabindex=0`, `aria-label`.
- `MapView.astro:138-187` — the toolbar: copy block, layer controls, tools (search, reset,
  maximize).
- `MapView.astro:16-91` — frontmatter has `directors`, `movies`, and the idea links. The
  list can be rendered from these in Astro.
- `tests/e2e/a11y.spec.ts` exists. Extend it.

## Commands you will need

| Purpose | Command | Expected on success |
|---------|---------|---------------------|
| Build | `npm run build` | exit 0 |
| Focused e2e | `npx playwright test tests/e2e/map.spec.ts tests/e2e/a11y.spec.ts --project=chromium` | all pass |
| Full e2e | `npm run test:e2e` | all pass |
| Demo | `npm run demo -- tests/demo/map-list.demo.ts` | GIF written |

## Scope

**In scope**:
- `src/components/MapView.astro`
- `src/i18n/ui.ts`
- `tests/e2e/map.spec.ts`, `tests/e2e/a11y.spec.ts`
- `tests/demo/map-list.demo.ts` (create)

**Out of scope**:
- Roving-tabindex keyboard navigation inside the SVG (possible follow-up).
- Theme threads in the list (show tags as plain text per film; threads stay a map feature).

## Git workflow

Follow `.agents/skills/ship-pr/SKILL.md`: branch `feat/map-list-view`, commit such as
`feat: add an accessible list view to the map`, PR with demo GIF.

## Steps

### Step 1: Fix the SVG semantics

Change the SVG to `role="group"` with the same `aria-label`, and keep the nodes'
`role="button"` and labels. Make each node's `aria-label` informative:
`"<title>, <year>, <director>"` for films, and `"<name>, N films"` for directors.

### Step 2: Server-rendered list

After `.map-shell`, render `<section class="map-list" id="map-list" hidden aria-labelledby=...>`:

- One `<article>` per director, in the same order as `directors`: an `<h3>` with the name
  linking to the director page, plus the worldview line when present.
- Inside, an `<ol>` of the director's films: title (link to the study), year, tags as plain
  text.
- Under each film, a nested `<ul>` of written connections: "→ <other film>" (link) followed
  by the note. If plan 017 merged, also "← <other film>" for incoming connections, with that
  film's note. Otherwise list only the connections declared by this film, so no note is lost
  to dedup.
- Each film row also has a button "Locate on map" / "Ubicar en el mapa", enhanced in Step 3.

Add `<noscript><style>.map-list{display:block !important}.map-shell,.map-toolbar .layer-controls,.map-tools{display:none}</style></noscript>`
so the list is the experience without JavaScript.

### Step 3: Toggle

Add a segmented control to the toolbar: "Map" / "List" ("Mapa" / "Lista"), two buttons with
`aria-pressed`. The list hides `.map-shell` and shows `#map-list`, and the map does the
opposite. When the list is shown, disable the map-only controls (layers, reset, maximize) with
`aria-disabled` and dimmed styles, but keep search, which filters the list by title (hide rows
that do not match).

"Locate on map" switches to the map view and calls `select(id, true)`.

If plan 016 merged, persist the view as `?view=list` (default omitted) in its
`readState`/`writeState`.

New i18n keys in both languages: `map.viewMap`, `map.viewList`, `map.listTitle`,
`map.incomingShort`, `map.outgoingShort` (if 017 merged).

### Step 4: Styles

Two columns on desktop (director header left, films right), one on phones. Reuse the
archive's typography: serif titles, mono meta, 0.68rem label floor. Notes in `var(--text-soft)`.
Keep it readable, not dense.

### Step 5: Tests

`tests/e2e/map.spec.ts`:

1. Click "List": `#map-list` is visible, `.map-shell` is hidden, and the number of director
   `<article>`s equals the "Viewpoints" stat.
2. Every film in `#graph-data` appears once in the list. Compare slugs from link hrefs.
3. Type a film title in the search: only matching rows stay visible.
4. Click "Locate on map" on a film: the map is visible and that node is `is-active`.
5. With JavaScript disabled (`test.use({ javaScriptEnabled: false })`): the list is visible
   and contains links.

`tests/e2e/a11y.spec.ts`: assert `#graph` does not have `role="img"`, and that
`getByRole('button', { name: /Vertigo, 1958/ })` resolves inside `#graph`.

### Step 6: Demo

`tests/demo/map-list.demo.ts`: open `/map/`, switch to List, glide through two directors, search
a title, then "Locate on map". Under 15 s.

## Test plan

Five map tests and one a11y test.

## Done criteria

- [ ] `npm run build` exits 0
- [ ] `npm run test:e2e` exits 0
- [ ] `#graph` has `role="group"`, and nodes have descriptive labels
- [ ] The list works without JavaScript
- [ ] Strings in `en` and `es`
- [ ] Only in-scope files changed
- [ ] `plans/README.md` row updated

## STOP conditions

- The list makes `/map/` HTML exceed ~250 KB: report the size. A `<template>` hydrated on
  first open (as in plan 010) is the fallback, but it breaks the no-JS goal, so ask first.

## Maintenance notes

- If the archive gets more than ~60 films, consider collapsing each director into `<details>`.
