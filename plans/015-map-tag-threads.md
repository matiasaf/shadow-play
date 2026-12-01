# Plan 015: Replace the "all shared themes" layer with per-tag threads

> **Executor instructions**: Follow this plan step by step. Run every
> verification command and confirm the expected result before moving to the
> next step. If anything in the "STOP conditions" section occurs, stop and
> report — do not improvise. When done, update the status row for this plan
> in `plans/README.md` — unless a reviewer dispatched you and told you they
> maintain the index.
>
> **Drift check (run first)**: `git diff --stat fdbeea6..HEAD -- src/components/MapView.astro src/i18n/ui.ts AGENTS.md tests/e2e/map.spec.ts`
> Plans 012–014 are expected to have changed `MapView.astro`. Confirm that `tagIndex` from
> plan 013 exists in the graph JSON before starting.

## Status

- **Priority**: P2
- **Effort**: M
- **Risk**: MEDIUM (changes link semantics; an `AGENTS.md` invariant mentions them)
- **Depends on**: plans/013-map-panel-follows-layers.md (**hard**: `tagIndex` and grouped theme panel)
- **Category**: UX (map)
- **Planned at**: commit `fdbeea6`, 2026-12-01

## Why this matters

The "Shared themes" layer draws a line for every pair of films that share any tag: 228 lines
over 58 nodes. That is unreadable, and it says nothing about *which* theme two films share. A
tag shared by 16 films becomes a 120-edge clique. Themes are a reading axis of the notebook
(the archive already filters by them, see plan 008). The map should let you follow **one**
theme at a time, as a thread through its films in chronological order: "the double" from
*Strangers on a Train* to *Enemy*.

## Current state

- `src/components/MapView.astro:59-75` — pairwise `theme` links from shared tags.
- `MapView.astro:146-153` — two layer toggle buttons (`data-layer="idea"`,
  `data-layer="theme"`), the theme one with `themeCount` (pairs).
- `MapView.astro:705-716` — the layer toggle handler.
- After plan 013: `graph.tags` (`tagIndex`: tag → film ids sorted by year), and theme groups
  in the panel rendered only when the theme layer is on.
- `AGENTS.md`, "Invariantes globales": "El mapa deduplica enlaces explícitos, de director y de
  tags en ese orden."
- Plan 008 added a theme URL helper (`themeHref()`) for linking a tag to the filtered archive.
  Find where it lives (`grep -rn themeHref src`).

## Commands you will need

| Purpose | Command | Expected on success |
|---------|---------|---------------------|
| Build | `npm run build` | exit 0 |
| Focused e2e | `npx playwright test tests/e2e/map.spec.ts --project=chromium` | all pass |
| Full e2e | `npm run test:e2e` | all pass |
| Demo | `npm run demo -- tests/demo/map-threads.demo.ts` | GIF written |

## Scope

**In scope**:
- `src/components/MapView.astro`
- `src/i18n/ui.ts`
- `AGENTS.md` (update the map invariant sentence only)
- `tests/e2e/map.spec.ts`
- `tests/demo/map-threads.demo.ts` (create)
- If `themeHref()` is private to a component, move it to `src/lib/format.ts` and import it
  from the existing callers (no behavior change).

**Out of scope**:
- URL persistence of the active tag (plan 016 adds `?tag=`).
- Content or tag normalization.

## Git workflow

Follow `.agents/skills/ship-pr/SKILL.md`: branch `feat/map-tag-threads`, commit such as
`feat: follow one theme at a time on the map`, PR with demo GIF.

## Steps

### Step 1: Remove pairwise theme links

Delete the pairwise loop (`MapView.astro:59-75`), `themeCount`, the `theme` link type, its
edge label styles (`.edge-label-theme`, `.edge-theme`) and `map.shareNote` usage. Do not
delete i18n keys still used elsewhere; check with `grep -rn "map.shareNote" src`. Update the
TypeScript `Link['type']` union.

### Step 2: Theme picker in the toolbar

Replace the `data-layer="theme"` toggle with a theme picker in the same slot:

- A `<button>` that shows "Theme: none" / "Tema: ninguno", or the active tag, and opens a
  listbox popover. Alternatively use a native `<select>` styled like the toolbar; prefer the
  native `<select>` for accessibility and effort.
- Options: "None", then every tag in `tagIndex` sorted by film count descending, labeled
  `tag (N)`.
- The counter `<b>` shows the number of tags with ≥2 films.

New i18n keys in both languages: `map.themePicker` (label), `map.themeNone`.

### Step 3: Draw the thread

When a tag is active:

- Add class `is-tag-hit` to its film nodes, plus their directors as `is-tag-near`. Dim all
  other nodes (reuse the dim class, or add `is-tag-dim` so it composes with selection).
- Draw one `<path class="tag-thread">` through the films in `tagIndex[tag]` order
  (chronological), using `d3.line().curve(d3.curveCatmullRom.alpha(0.5))` over node
  positions. Style it with `var(--registry)`, 2px, dashed, with small year ticks (circles) at
  each film. Recompute the path in the tick handler so it follows drags.
- Fit or focus: animate the zoom to the bounding box of the thread's films (reuse plan 012's
  bbox fit, generalized to a node subset).

When nothing is selected, the panel shows the **tag dossier**: kicker "Theme" / "Tema", the
tag as title, "N films · YYYY–YYYY", the chronological list of films (locate buttons, using
the existing `addRelation` with type `theme`), and a link "See in the archive" / "Ver en el
archivo" built with `themeHref(tag)`.

If a node is selected, selection highlight wins for dimming, and `is-tag-hit` films keep a
registry-colored outline so the thread stays readable.

### Step 4: Entry points from the panel

- Panel tags (`setTags`, `MapView.astro:566-575`) become `<button class="tag">`. A click
  activates that tag's thread (only for tags in `tagIndex`; other tags stay spans).
- In plan 013's theme groups, the group `<summary>` gets a "Follow thread" / "Seguir el hilo"
  button that activates the tag.
- Since the theme layer no longer exists, show theme groups whenever the film has qualifying
  tags. Remove plan 013's "Show N shared themes" hint and its i18n key.

### Step 5: Update the invariant

In `AGENTS.md`, replace the map sentence with: "El mapa deduplica enlaces explícitos y de
director, en ese orden; los temas se muestran como hilos por tag, no como enlaces de a pares."

### Step 6: Tests

Extend `tests/e2e/map.spec.ts`:

1. No `.edge-theme` elements exist.
2. Pick the first non-"none" option in the picker. The number of `.node.is-tag-hit` equals
   the N in that option's label, and `.tag-thread` has a non-empty `d`.
3. With a tag active and nothing selected, the panel title equals the tag, and the archive
   link's `href` contains `view=themes` and the encoded tag.
4. Select "None": no `.is-tag-hit` and no `.tag-thread` remain.
5. On `/map/#film:vertigo`, clicking a panel tag button activates its thread.
6. Same as test 2 on `/es/map/`, without hardcoding tag text.

### Step 7: Demo

`tests/demo/map-threads.demo.ts`: open `/map/`, pick the largest theme, watch the thread draw
and the view fit, click a film in the tag dossier, then switch to a second theme from a panel
tag. Under 18 s.

## Test plan

Six new tests in `tests/e2e/map.spec.ts`; existing theme-layer tests from plan 013 are
updated or removed.

## Done criteria

- [ ] `npm run build` exits 0
- [ ] `npm run test:e2e` exits 0
- [ ] No pairwise theme edges in the DOM
- [ ] Thread drawn chronologically for any picked tag, in both languages
- [ ] `AGENTS.md` invariant updated
- [ ] Only in-scope files changed
- [ ] `plans/README.md` row updated

## STOP conditions

- `tagIndex` is missing (plan 013 not merged): stop.
- A tag in `tagIndex` exists in English but its Spanish counterpart groups different films
  (translation inconsistency). Report it; do not normalize content.
- The operator wants to keep the "all themes" overlay as an option: stop after Step 2 and ask.

## Maintenance notes

- Plan 016 persists the active tag as `?tag=` in the URL.
- If a tag ever reaches 25+ films, consider bundling the thread by decade.
