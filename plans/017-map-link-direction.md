# Plan 017: Keep the direction and both notes of written connections

> **Executor instructions**: Follow this plan step by step. Run every
> verification command and confirm the expected result before moving to the
> next step. If anything in the "STOP conditions" section occurs, stop and
> report — do not improvise. When done, update the status row for this plan
> in `plans/README.md` — unless a reviewer dispatched you and told you they
> maintain the index.
>
> **Drift check (run first)**: `git diff --stat fdbeea6..HEAD -- src/components/MapView.astro src/i18n/ui.ts AGENTS.md tests/e2e/map.spec.ts`
> Earlier plans change `MapView.astro`. The idea-link construction loop (excerpt below)
> should be unchanged; on a mismatch you cannot explain, treat it as a STOP condition.

## Status

- **Priority**: P2
- **Effort**: M
- **Risk**: MEDIUM (changes the shape of idea links that panel, hover and layout read)
- **Depends on**: plans/013-map-panel-follows-layers.md (**soft**: panel blocks); plans/014-map-hover-preview.md (**soft**: tooltip text)
- **Category**: UX (map) + data fidelity
- **Planned at**: commit `fdbeea6`, 2026-12-01

## Why this matters

`connections` are written from one study toward another film. The map throws that direction
away, and when both studies point at each other it **drops one of the two notes**. Measured at
`fdbeea6` (English content): 133 declared connections → 100 unique pairs, 33 of them mutual.
That means 33 written notes never appear anywhere on the map. Direction also answers a question
the film page cannot: *which other studies bring this film up?* `FilmView` only shows outgoing
connections (an `AGENTS.md` invariant), so the map is the natural place for backlinks. *Vertigo*
is pointed at from 12 studies, and you cannot see that today.

## Current state

- `src/components/MapView.astro:40-57`:

  ```ts
  const keyFor = (a: string, b: string) => [a, b].sort().join('__');
  const relationLinks = new Map<string, { source; target; type: 'idea' | 'theme'; note }>();
  for (const movie of movies) {
    const from = slugOf(movie);
    for (const connection of movie.data.connections) {
      if (!filmIds.has(connection.slug)) continue;
      relationLinks.set(keyFor(from, connection.slug), { source: `film:${from}`, target: `film:${connection.slug}`, type: 'idea', note: connection.note });
    }
  }
  ```

  `Map.set` overwrites, so for a mutual pair the **last processed** study's note wins.
- `MapView.astro:90` — `ideaCount` counts unique pairs (shown as "Written links").
- Edges are plain `<line>` with no markers (`MapView.astro:336-343`).
- `src/content.config.ts:30-37` — `connections: [{ slug, note }]`.

## Commands you will need

| Purpose | Command | Expected on success |
|---------|---------|---------------------|
| Build | `npm run build` | exit 0 |
| Focused e2e | `npx playwright test tests/e2e/map.spec.ts --project=chromium` | all pass |
| Full e2e | `npm run test:e2e` | all pass |
| Demo | `npm run demo -- tests/demo/map-direction.demo.ts` | GIF written |

## Scope

**In scope**:
- `src/components/MapView.astro`
- `src/i18n/ui.ts`
- `AGENTS.md` (the map invariant sentence)
- `tests/e2e/map.spec.ts`
- `tests/demo/map-direction.demo.ts` (create)

**Out of scope**:
- `FilmView.astro`. Its "only declared connections" invariant stays as it is.
- Content edits.

## Git workflow

Follow `.agents/skills/ship-pr/SKILL.md`: branch `feat/map-link-direction`, commit such as
`feat: show connection direction and backlinks on the map`, PR with demo GIF.

## Steps

### Step 1: New idea-link shape

Still one link per unordered pair (keeps the force layout and the dedup invariant), but with:

```ts
{ source, target, type: 'idea', mutual: boolean,
  notes: Array<{ from: string; to: string; note: string }> } // 1 or 2 entries
```

`source`/`target` follow the first declaration found. Build it by keying on `keyFor` and
**appending** to `notes` instead of overwriting. Set `mutual = notes.length === 2`. Keep a
`note` field equal to `notes[0].note` only if some code still needs it, then remove it once
callers are updated (`grep -n "\.note" src/components/MapView.astro`).

Also compute per film `citedBy: number` (incoming declarations) and add it to film nodes.
Plan 020 uses it.

### Step 2: Arrowheads

- Add `<defs>` with two `<marker>` elements (`arrow-idea`, `arrow-idea-hot`), small
  open chevrons in `var(--accent-strong)` and `var(--accent)`.
- For idea edges: `marker-end` always; `marker-start` too when `mutual` (use a reversed
  marker or `orient="auto-start-reverse"`).
- Shorten the line so the arrow tip lands on the target's card edge, not its center. In the
  tick handler, compute the intersection of the segment with the target rect (film 112×84,
  director circle r=51) and use it as `x2/y2` (and `x1/y1` for mutual). Write a small pure
  helper `clipToShape(from, to, shape)`.

### Step 3: Panel sections

Film panel (after plan 013's ordering; adapt if 013 is not merged):

- **"From this study" / "Desde esta ficha"**: connections declared by the current film, each
  with its note.
- **"From other studies" / "Desde otras fichas"**: films whose study points here, each with
  *their* note. Mutual pairs appear in both sections, each with its own note.
- The panel kicker for films adds "cited by N" / "citada por N" when N ≥ 1.

New i18n keys in both languages: `map.outgoing`, `map.incoming`, `map.citedBy` (with `{n}`).

### Step 4: Tooltip (only if plan 014 merged)

The edge tooltip reads "A → B" with A's note. For a mutual pair it shows both directions,
each with its note.

### Step 5: Update the invariant

`AGENTS.md`: change the map sentence so it says idea links are deduplicated **per pair while
keeping the direction and the notes from both sides**. Keep whatever plan 015 wrote about
themes.

### Step 6: Tests

Extend `tests/e2e/map.spec.ts`:

1. `/map/#film:vertigo`: the "From other studies" section has ≥ 5 items (the content has 12
   at the time of planning; assert loosely).
2. Find a mutual pair programmatically. In the test, read the graph JSON
   (`#graph-data`) and pick a link with `mutual: true`. Select its source: the target appears
   in **both** sections with different note texts.
3. Every idea edge has a `marker-end` attribute. Mutual ones also have `marker-start`.
4. Count of distinct notes rendered across all films' panels equals the number of declared
   connections between existing films. Compute both from `#graph-data` inside
   `page.evaluate` rather than clicking every node.

### Step 7: Demo

`tests/demo/map-direction.demo.ts`: open `/map/#film:vertigo`, zoom in on arrows, glide the
panel to "From other studies", click one, show its "From this study" note pointing back.
Under 15 s.

## Test plan

Four new tests in `tests/e2e/map.spec.ts`.

## Done criteria

- [ ] `npm run build` exits 0
- [ ] `npm run test:e2e` exits 0
- [ ] No written note is lost (test 4)
- [ ] Arrows end at card edges, not under the cards
- [ ] `AGENTS.md` updated, strings in `en` and `es`
- [ ] Only in-scope files changed
- [ ] `plans/README.md` row updated

## STOP conditions

- The English and Spanish graphs disagree on which pairs are mutual: a translation is missing
  a connection. Report the slugs; do not edit content.
- Arrow markers render huge or misplaced in Safari/WebKit (check with
  `npx playwright test --project=webkit` if that project exists; skip otherwise). Report and
  ship without `marker-start` rather than hacking.

## Maintenance notes

- `citedBy` feeds plan 020 (node size) and the "most cited" suggestion in plan 016. If 016
  merged first, switch its computation to `citedBy`.
