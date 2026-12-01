# Plan 016: Map state in the URL and a real entry state

> **Executor instructions**: Follow this plan step by step. Run every
> verification command and confirm the expected result before moving to the
> next step. If anything in the "STOP conditions" section occurs, stop and
> report — do not improvise. When done, update the status row for this plan
> in `plans/README.md` — unless a reviewer dispatched you and told you they
> maintain the index.
>
> **Drift check (run first)**: `git diff --stat fdbeea6..HEAD -- src/components/MapView.astro src/i18n/ui.ts tests/e2e/`
> Earlier plans in this batch change `MapView.astro`. Check `plans/README.md` for which of
> 013–015 merged; the steps below say what to skip if one is missing.

## Status

- **Priority**: P2
- **Effort**: M
- **Risk**: LOW
- **Depends on**: plans/015-map-tag-threads.md (**soft**: the `tag` param only exists if 015 merged)
- **Category**: UX (map)
- **Planned at**: commit `fdbeea6`, 2026-12-01

## Why this matters

You cannot share or bookmark what you are looking at on the map. The map reads
`#director:…`/`#film:…` on load (the director page links there), but never writes it. A
selection, the layer toggles or a theme thread are lost on reload and cannot be sent as a link
("look at the *the double* thread"). Plan 007 did this for the archive, and the map should
behave the same way. Also, opening `/map/` with no hash silently selects whatever director
comes first, which looks like a decision the reader did not make. A short "where to start"
state works better.

## Current state

- `src/components/MapView.astro:814-816`:

  ```ts
  const hashId = decodeURIComponent(window.location.hash.slice(1));
  const initial = nodes.find((item) => item.id === hashId) ?? nodes.find((item) => item.kind === 'director');
  if (initial) select(initial.id);
  ```

- `select()` never touches `location`.
- `src/components/DirectorView.astro:70` links to `` `${localizePath('/map', lang)}#director:${director.slug}` ``.
  `tests/e2e/basic.spec.ts:25-29` asserts that this URL loads with the director selected. **This
  contract must keep working.**
- `src/components/HomeView.astro` (plan 007) uses `history.replaceState` and omits defaults
  in the query. Mirror that style.
- Panel placeholder strings already exist: `map.selectNode`, `map.placeholderDesc`.

## Commands you will need

| Purpose | Command | Expected on success |
|---------|---------|---------------------|
| Build | `npm run build` | exit 0 |
| Focused e2e | `npx playwright test tests/e2e/map.spec.ts tests/e2e/basic.spec.ts --project=chromium` | all pass |
| Full e2e | `npm run test:e2e` | all pass |
| Demo | `npm run demo -- tests/demo/map-url.demo.ts` | GIF written |

## Scope

**In scope**:
- `src/components/MapView.astro`
- `src/i18n/ui.ts`
- `tests/e2e/map.spec.ts`
- `tests/demo/map-url.demo.ts` (create)

**Out of scope**:
- Zoom/pan in the URL. Selecting a node focuses it, which is enough.
- `?mode=` (added by plan 021) and `?view=` (added by plan 019). Leave the parser easy to
  extend.

## Git workflow

Follow `.agents/skills/ship-pr/SKILL.md`: branch `feat/map-url-state`, commit such as
`feat: keep map selection and layers in the URL`, PR with demo GIF.

## Steps

### Step 1: One state object, read and written

Define `readState()` and `writeState()`:

- Selection → hash: `#film:<slug>` / `#director:<slug>` (unchanged format). No selection → no
  hash.
- `?ideas=0` when the idea layer is off (default on, so omit it otherwise).
- `?tag=<tag>` when a thread is active (only if plan 015 is merged).
- Write with `history.replaceState(null, '', url)`, the same as the archive. Selections do not
  pile up history entries.
- Call `writeState()` at the end of `select()`, the layer toggle and the tag picker change.
- Listen to `hashchange` (someone editing the hash, or an in-page link) and re-apply
  `readState()`.
- On `pageshow` with `event.persisted` (bfcache), re-apply too. Plan 007 did the same.

### Step 2: Entry state when no hash

Replace the "first director" fallback. With no hash, nothing is selected and the panel shows
an intro:

- Kicker `map.memoryFile`, title `map.startTitle` ("Where to start" / "Por dónde empezar"),
  and the existing `map.placeholderDesc` text.
- Three suggestion buttons computed in the frontmatter:
  1. the film with the most incoming written connections (most cited),
  2. the director with the most films,
  3. the largest theme thread, only if plan 015 merged (activates the tag instead of
     selecting a node).
  Each button shows a mono kicker ("Most cited" / "La más citada", "Largest filmography" /
  "Filmografía más larga", "Longest thread" / "Hilo más largo") and the title.
- Closing the panel (`panel-close`) or clicking the background returns to this intro, not to
  an empty panel.

Remove the `!panel.classList.contains('is-filled')` dependency only where needed. Plan 018
(mobile) treats "intro" as not filled, so the expanded-mobile bottom sheet stays closed.

### Step 3: Copy link

Add a small "Copy link" / "Copiar enlace" button to `.panel-head`, next to close. It calls
`navigator.clipboard.writeText(location.href)` and swaps its label to "Copied" / "Copiado" for
1.5 s through an `aria-live` region. Hide the button if `navigator.clipboard` is undefined.

New i18n keys in both languages: `map.startTitle`, `map.suggestCited`, `map.suggestDirector`,
`map.suggestThread`, `map.copyLink`, `map.copied`.

### Step 4: Tests

Extend `tests/e2e/map.spec.ts` (keep `basic.spec.ts` untouched and passing):

1. `/map/`: no `.node.is-active`, and the panel title is "Where to start" with ≥2 suggestion
   buttons. Clicking the first selects a node, and the URL hash becomes `#film:<slug>`.
2. Select a node by clicking it, reload, and the same node is `is-active`.
3. Turn off ideas: the URL contains `ideas=0`. Reload, and the ideas button is
   `aria-pressed="false"`.
4. (If 015 merged) Pick a tag: the URL contains `tag=`. Reload, and the thread is visible.
5. Clear the selection with the close button: the URL has no hash, and the intro shows again.
6. `/es/map/` intro is in Spanish.

### Step 5: Demo

`tests/demo/map-url.demo.ts`: open `/map/`, click a suggestion, pick a theme, show the address
bar URL changing (the demo can overlay `location.href` in a corner, or just reload and show the
state restored). Under 15 s.

## Test plan

Six new tests in `tests/e2e/map.spec.ts`; `basic.spec.ts` unchanged.

## Done criteria

- [ ] `npm run build` exits 0
- [ ] `npm run test:e2e` exits 0, including the unchanged `basic.spec.ts`
- [ ] Selection, idea layer and tag survive a reload
- [ ] `/map/` without hash selects nothing and shows suggestions
- [ ] New strings in `en` and `es`
- [ ] Only in-scope files changed
- [ ] `plans/README.md` row updated

## STOP conditions

- `basic.spec.ts` needs to change to pass: the director-page contract broke. Stop and report.
- Writing the hash scrolls the page (some browsers jump to an element id). Use
  `replaceState`, never `location.hash =`. If it still scrolls, report.

## Maintenance notes

- Plans 019 (`?view=list`) and 021 (`?mode=timeline`) add params to the same
  `readState`/`writeState` pair.
