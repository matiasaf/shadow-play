# Plan 018: Make the map usable on phones (scroll-friendly touch, peek bar)

> **Executor instructions**: Follow this plan step by step. Run every
> verification command and confirm the expected result before moving to the
> next step. If anything in the "STOP conditions" section occurs, stop and
> report — do not improvise. When done, update the status row for this plan
> in `plans/README.md` — unless a reviewer dispatched you and told you they
> maintain the index.
>
> **Drift check (run first)**: `git diff --stat fdbeea6..HEAD -- src/components/MapView.astro src/i18n/ui.ts tests/e2e/`
> Earlier plans change `MapView.astro`; the zoom/drag setup and the mobile CSS (excerpts
> below) are what this plan touches.

## Status

- **Priority**: P2
- **Effort**: M
- **Risk**: MEDIUM (touch gestures are easy to break; verify on a real phone if possible)
- **Depends on**: plans/012-map-stable-layout-and-fit.md (**soft**: zoom code and fit)
- **Category**: UX (map, mobile)
- **Planned at**: commit `fdbeea6`, 2026-12-01

## Why this matters

On a phone the map traps the page. `#graph` has `touch-action: none`, and d3-zoom and d3-drag
take over every one-finger gesture, so swiping over the 580 px map pans the graph instead of
scrolling the page. Most of the screen is map, which makes the page hard to leave. Plan 005
(Step 5) only investigated this. After tapping a node, the details panel renders *below* the
map, so you see a highlight change and nothing else unless you know to scroll. The expanded
view already has a bottom sheet. The normal view has no equivalent.

## Current state

- `src/components/MapView.astro:862` — `#graph { ... touch-action: none; }`.
- `MapView.astro:328-334` — `d3.zoom()` with no `.filter()`.
- `MapView.astro:484-501` — `d3.drag()` on nodes with no `.filter()`.
- `MapView.astro:888-889` — at ≤980 px the panel stacks under the map; at ≤760 px the
  stage is `min-height: 580px` and `.map-hints` are hidden.
- `MapView.astro:900-909` — expanded view on ≤760 px: the panel is a bottom sheet
  (`translateY(102%)` → `0` when `.is-filled`).
- Plan 005's PR description has a "Follow-ups" note on map touch. Read it if available
  (`gh pr list --state merged --search "mobile layout"`).

## Commands you will need

| Purpose | Command | Expected on success |
|---------|---------|---------------------|
| Build | `npm run build` | exit 0 |
| Focused e2e | `npx playwright test tests/e2e/map.spec.ts --project=chromium` | all pass |
| Full e2e | `npm run test:e2e` | all pass |
| Demo | `npm run demo -- tests/demo/map-mobile.demo.ts` | GIF written |

## Scope

**In scope**:
- `src/components/MapView.astro`
- `src/i18n/ui.ts`
- `tests/e2e/map.spec.ts`
- `tests/demo/map-mobile.demo.ts` (create; 390×844 viewport like `tests/demo/mobile-layout.demo.ts`)

**Out of scope**:
- Desktop behavior: mouse drag/zoom must stay exactly as it is.
- The expanded view's existing bottom sheet, except reusing its styles.

## Git workflow

Follow `.agents/skills/ship-pr/SKILL.md`: branch `fix/map-mobile-touch`, commit such as
`fix: let the page scroll over the map on phones`, PR with demo GIF.

## Steps

### Step 1: Two fingers to move the map (non-expanded only)

- CSS: `#graph { touch-action: pan-y pinch-zoom; }` by default, and
  `.map-wrap.is-expanded #graph { touch-action: none; }`.
- `zoomBehavior.filter((event) => ...)`: when the workspace is **not** expanded and the event
  is a touch event with fewer than 2 touches, return `false`. Otherwise keep d3's default
  filter logic (`(!event.ctrlKey || event.type === 'wheel') && !event.button`).
- `d3.drag().filter(...)`: same rule. One-finger drags on nodes are disabled in the
  non-expanded view, while taps (click) still select.
- The expanded view keeps one-finger pan and drag (it is a full-screen app there).

### Step 2: Hint on a one-finger swipe

On `touchmove` over `#graph` with one touch in the non-expanded view, show a transient
overlay once per page load: "Use two fingers to move the map — or maximize it" / "Usá dos
dedos para mover el mapa — o maximizalo". It fades after 1.8 s, sits in the center of
`.map-stage` with `pointer-events: none`, and includes the maximize icon. New i18n key
`map.twoFingers`.

### Step 3: Peek bar after a tap

At ≤980 px and not expanded, when a node is selected, show a bar pinned to the bottom of
`.map-stage`:

- left: kicker (year · director, or film count) and title,
- right: "Details ↓" / "Detalles ↓", which scrolls the panel into view
  (`panel.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth' })`), and the
  existing "See full study" link.

It hides when the selection clears. Reuse `fillPanel`'s data; do not duplicate the panel. New
i18n key `map.details`. The bar is `position: absolute` inside the stage, uses the panel's
surface colors, and keeps the safe-area inset at the bottom.

### Step 4: Map height on phones

At ≤760 px, set `.map-shell, .map-stage { min-height: min(580px, 68svh); }` so part of the
next section stays visible and the page clearly continues.

### Step 5: Tests

Extend `tests/e2e/map.spec.ts` with a `test.describe` using
`test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })`:

1. **Page scrolls over the map**: after `data-map-ready`, scroll `#graph` into the middle of
   the viewport, record `window.scrollY`, then synthesize a one-finger upward swipe over
   `#graph` with CDP:
   `const cdp = await page.context().newCDPSession(page); await cdp.send('Input.synthesizeScrollGesture', { x, y, yDistance: -300, gestureSourceType: 'touch' });`.
   Expect `window.scrollY` to increase, and the container `<g>` transform to be unchanged.
2. **Tap selects and shows the peek bar**: `page.tap()` on a film node. The peek bar is visible
   with the film title. Tap "Details", and the panel is in the viewport.
3. **Expanded view still pans with one finger**: maximize, run the same synthesized swipe,
   and expect the container transform to change.

### Step 6: Demo

`tests/demo/map-mobile.demo.ts` at 390×844: scroll the page past the map with a swipe, tap a
film, show the peek bar, tap Details. Under 15 s.

## Test plan

Three new mobile tests in `tests/e2e/map.spec.ts`.

## Done criteria

- [ ] `npm run build` exits 0
- [ ] `npm run test:e2e` exits 0
- [ ] One-finger swipes scroll the page in the normal view; two fingers pan and zoom
- [ ] Expanded view unchanged
- [ ] Desktop mouse drag/zoom unchanged (existing tests pass)
- [ ] Strings in `en` and `es`
- [ ] Only in-scope files changed
- [ ] `plans/README.md` row updated

## STOP conditions

- `Input.synthesizeScrollGesture` cannot drive the scenario after two attempts. Mark test 1
  `test.fixme` with a comment, verify by hand in DevTools device mode, and report it in the PR.
- iOS Safari behavior cannot be checked here. Say so in the PR, and ask the operator to try
  it on a phone before merge.

## Maintenance notes

- Plan 019 (list view) gives phones a full alternative. The peek bar can link to "See as
  list" there.
