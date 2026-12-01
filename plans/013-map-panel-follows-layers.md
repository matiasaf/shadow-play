# Plan 013: The map panel follows the active layers and groups themes by tag

> **Executor instructions**: Follow this plan step by step. Run every
> verification command and confirm the expected result before moving to the
> next step. If anything in the "STOP conditions" section occurs, stop and
> report — do not improvise. When done, update the status row for this plan
> in `plans/README.md` — unless a reviewer dispatched you and told you they
> maintain the index.
>
> **Drift check (run first)**: `git diff --stat fdbeea6..HEAD -- src/components/MapView.astro src/i18n/ui.ts tests/e2e/map.spec.ts`
> Plan 012 is expected to have changed `MapView.astro` (layout/zoom only). The panel code
> (`fillPanel`, `addRelation`, `select`) should be as excerpted below; on a mismatch you
> cannot explain from plan 012, treat it as a STOP condition.

## Status

- **Priority**: P1
- **Effort**: S–M
- **Risk**: LOW
- **Depends on**: plans/012-map-stable-layout-and-fit.md (**soft**: creates `tests/e2e/map.spec.ts`; if it is not merged, create that file here)
- **Category**: UX (map)
- **Planned at**: commit `fdbeea6`, 2026-12-01

## Why this matters

The side panel ignores the layer toggles. With "Shared themes" switched off (the default), a
film's panel still lists every theme relation. There are 228 pairwise theme links among 38
films, and the tag "the double" alone appears on 16 films. So opening *Vertigo* buries the
handful of written ideas, which are the most valuable relations, under a long column of
"THEME — Shares: the double" cards. The panel should say what the map shows, list the written
ideas first, and turn themes into one compact group per tag.

## Current state

- `src/components/MapView.astro:520-529` — two helpers: `relatedLinks(id)` respects
  `activeLayers`; `allRelatedLinks(id)` does not.
- `MapView.astro:677-691` — the film panel uses the **unfiltered** helper:

  ```ts
  const relations = allRelatedLinks(current.id).filter((item) => item.type !== 'membership');
  for (const relation of relations) { ... addRelation({ ..., detail: relation.note, type: relation.type }); }
  ```

  Relations come in link order, so ideas and themes are interleaved.
- `MapView.astro:59-75` — theme links are pairwise. Their note is
  `` `${t('map.shareNote')}: ${shared.join(', ')}` ``.
- `MapView.astro:577-624` — `addRelation()` renders one card (locate button + "Open file" link).
- `MapView.astro:705-716` — toggling a layer calls `select(selected)`, which re-runs `fillPanel`.
- `MapView.astro:912-926` — global styles for `.panel-conns` cards.

## Commands you will need

| Purpose | Command | Expected on success |
|---------|---------|---------------------|
| Build | `npm run build` | exit 0 |
| Focused e2e | `npx playwright test tests/e2e/map.spec.ts --project=chromium` | all pass |
| Full e2e | `npm run test:e2e` | all pass |
| Demo | `npm run demo -- tests/demo/map-panel.demo.ts` | GIF written |

## Scope

**In scope**:
- `src/components/MapView.astro`
- `src/i18n/ui.ts`
- `tests/e2e/map.spec.ts`
- `tests/demo/map-panel.demo.ts` (create)

**Out of scope**:
- Removing or changing pairwise theme **edges** on the canvas (plan 015).
- Direction of idea links (plan 017).

## Git workflow

Follow `.agents/skills/ship-pr/SKILL.md`: branch `feat/map-panel-layers`, commit such as
`feat: make the map panel follow the active layers`, PR with demo GIF.

## Steps

### Step 1: Ship a tag index to the client

In the frontmatter, build `tagIndex: Record<string, string[]>`, mapping each tag to the film
node ids that carry it. Keep only tags present on ≥2 films. Sort the films by year and then by
title. Add it to the `graph-data` JSON as `tags`. Plan 015 reuses this index.

### Step 2: Rebuild the film panel in three ordered blocks

In `fillPanel` for films:

1. **Director** (membership), unchanged.
2. **Written ideas**: only if the `idea` layer is active. One `addRelation` card per idea
   link, with the note as detail.
3. **Shared themes**: only if the `theme` layer is active. One group per tag of the current
   film that is in `tagIndex`, ordered by group size descending. Render each group as an `<li
   class="relation-group">`:
   - a header with the tag and the count of *other* films (e.g. "the double · 15"),
   - a compact list of buttons, one per other film, with title and year. Clicking a button calls
     `select(id, true)`,
   - use `<details>` for the group, `open` when it has ≤4 films, so big tags stay collapsed.

Delete `allRelatedLinks` if it has no callers left.

The relations header count (`#panel-relations-count`) counts visible relations: the director
+ ideas + the number of distinct films across the theme groups.

### Step 3: Hint when themes are hidden

If the `theme` layer is off and the current film has ≥1 tag in `tagIndex`, append a single
`<li class="relation-hint">` with a button labeled "Show N shared themes" / "Mostrar N temas
compartidos". N is the number of qualifying tags. Clicking it activates the `theme` layer,
exactly like clicking the toolbar button (reuse the same function; extract it from the
handler at `MapView.astro:705-716`).

New i18n keys in `en` and `es`: `map.showThemes` (with an `{n}` placeholder you replace in
the script), `map.ideasGroup` ("Written ideas" / "Ideas escritas"), `map.themesGroup`
("Shared themes" / "Temas compartidos"). Add small group headings (`<li
class="relation-heading">`) before blocks 2 and 3 when they have content.

### Step 4: Styles

Add to the `<style is:global>` block: `.relation-heading` (mono, 0.68rem, faint, uppercase),
`.relation-group` (same border as `.relation-card`), `summary` with the tag in
`var(--registry)` and the count in `var(--accent)`, and `.relation-chip` buttons (inline
list, serif title, mono year). Respect the 0.68rem label floor from plan 006.

**Verify**: `npm run build` exit 0. Manually, `/map/#film:vertigo` shows the director and
the ideas, then the "Show N shared themes" hint. Toggling themes on replaces the hint with
grouped tags.

### Step 5: Tests

Extend `tests/e2e/map.spec.ts`:

1. `/map/#film:vertigo` with default layers: `#panel-conns .relation-theme` and
   `.relation-group` count 0; `.relation-idea` count ≥1; the hint button is visible.
2. Click the hint: the toolbar `[data-layer="theme"]` has `aria-pressed="true"` and
   `.relation-group` count ≥1.
3. Inside the first group, click the first chip: the clicked film's node gets `is-active`
   (`#graph .node.is-active` has the expected `data-id`, or `aria-label` if plan 012 is not
   merged).
4. Turn off "Written ideas": `.relation-idea` count becomes 0.
5. Repeat test 1 on `/es/map/#film:vertigo`.

### Step 6: Demo

`tests/demo/map-panel.demo.ts`: open `/map/#film:vertigo`, glide through the panel, click the
hint, open one group, click a chip, show the map focusing the new film. Under 15 s.

## Test plan

Five new tests in `tests/e2e/map.spec.ts`.

## Done criteria

- [ ] `npm run build` exits 0
- [ ] `npm run test:e2e` exits 0
- [ ] With themes off, no theme relation appears in the panel
- [ ] Ideas always render before themes
- [ ] New strings in `en` and `es`
- [ ] Only in-scope files changed
- [ ] `plans/README.md` row updated

## STOP conditions

- `/map/#film:vertigo` does not select Vertigo on load: the hash contract changed. Check plan
  016's status before going on.
- A film shows zero theme groups but its theme edges exist on the canvas: `tagIndex` and the
  pairwise links disagree (e.g. tag normalization). Report the example.

## Maintenance notes

- Plan 015 replaces the pairwise theme edges with per-tag threads. It reuses `tagIndex` and
  makes the group header a "show this thread" button.
