# Implementation Plans

Generados por el skill **improve** el 2026-07-13, contra el commit `3be62f7`.
Ejecutar en el orden de abajo salvo que las dependencias digan otra cosa. Cada
executor: leer el plan completo antes de empezar, respetar sus STOP conditions y
actualizar su fila al terminar.

## Execution order & status

| Plan | Título | Prioridad | Esfuerzo | Depende de | Status |
|------|--------|-----------|----------|------------|--------|
| 001 | Chequeo de integridad del contenido (`check:content`) | P1 | S | — | DONE: `scripts/check-content.mjs`, corre en CI; documentado en `AGENTS.md` (`CLAUDE.md` ya no lista comandos); `seeds` acepta listas de una línea |
| 002 | CI en GitHub Actions (build + typecheck + contenido + e2e) | P1 | S | 001 (soft) | IN PROGRESS: `ci.yml` con `check:content` + build + e2e (+ demos en PR); falta `astro check` |
| 003 | `<head>` completo (canonical/hreflang/OG), sitemap, 404, escape JSON del mapa | P2 | M | URL de producción (operador) | DONE: 404 (#41); canonical, hreflang, Open Graph, sitemap, robots.txt y escape del JSON del mapa (#47) |
| 004 | Sincronizar CLAUDE.md y README | P3 | S | mejor al final (001-003) | TODO |

Status values: TODO | IN PROGRESS | DONE | BLOCKED (con motivo en una línea) | REJECTED (con rationale)

## UI/UX batch (2026-11-12)

Planned against commit `e077025` after a review of all six views at 1280×800 and 390×844.
Each plan ships as its own PR through `.agents/skills/ship-pr/SKILL.md`, with a demo GIF.

| Plan | Title | Priority | Effort | Depends on | Status |
|------|-------|----------|--------|------------|--------|
| 005 | Fix the mobile layout (overflow, compact header, archive controls) | P1 | S | — | DONE: mobile overflow, one-row phone nav, compact desktop controls (`fix/mobile-layout`) |
| 006 | Accessibility baseline (focus, label size, current page, keyboard tabs) | P1 | S | — | DONE: global focus ring, skip link, `aria-current` nav, 0.68rem label floor, keyboard tabs (`feat/a11y-baseline`) |
| 007 | Keep the archive's view, filters and sort in the URL | P1 | M | 006 (soft) | DONE: `view`/`director`/`theme`/`country`/`sort` in the query (defaults omitted, `replaceState`), `#archive` anchor, bfcache re-read, clear button + live count (`feat/archive-state`) |
| 008 | Theme tags link to the filtered archive | P2 | S | 007 (hard) | DONE: film and director dossier tags (plus the director's full obsessions list) link to `/?view=themes&theme=<tag>#archive` via `themeHref()` (`feat/clickable-tags`) |
| 009 | Film page navigation (previous/next, outline rail, reading time, back link) | P2 | M | 007 (soft) | DONE: reading time, `##` outline in the rail with scroll-tracked `aria-current`, previous/next pager, referrer-aware back link (`feat/film-navigation`) |
| 010 | Lighten the home archive (on-demand views, list mode) | P2 | M–L | 007 | DONE: hidden views in `<template>` hydrated on first open (DOM 13.2k → 1.8k nodes), Grid/List toggle (`density=list` in the URL + localStorage) with `MovieRow` (`feat/archive-density`) |
| 011 | Site-wide search | P3 | M | — | DONE: header search dialog (`/`, Cmd/Ctrl+K) over a build-time index of films, directors and the watchlist, accent-insensitive, ~13 KB per language (`feat/search`) |

Notes:

- **005 and 006 first**: small, fix visible defects and do not change the design. They
  touch some of the same files; whichever lands second rebases.
- **008 requires 007**: tags link to `/?view=themes&theme=<tag>#archive`.
- **010 needs an operator decision** for its list mode (Step 3); Steps 1–2 can ship alone.
- **Not planned this round**: map touch behavior on phones (005 Step 5 only investigates
  it), automated axe checks (new dependency), full-text search of essays.

## Map batch (2026-12-01)

Planned against commit `fdbeea6` after a review of `src/components/MapView.astro` and the
graph data (58 nodes; 133 declared connections → 100 pairs, 33 mutual; 228 pairwise theme
links). Each plan ships as its own PR through `.agents/skills/ship-pr/SKILL.md`, with a demo GIF.

| Plan | Title | Priority | Effort | Depends on | Status |
|------|-------|----------|--------|------------|--------|
| 012 | Stable map layout (build-time), fit-to-view and zoom controls | P1 | M | — | DONE: build-time layout from language-neutral links, fit on load/resize, reset restores home positions, zoom buttons, reduced motion (#19) |
| 013 | The panel follows the active layers; themes grouped by tag | P1 | S–M | 012 (soft) | DONE: `tags` index in the graph JSON, panel order director → ideas → theme groups (collapsed above 4 films), "Show N shared themes" hint, shared `setLayer()` (`feat/map-panel-layers`) |
| 014 | Hover/focus preview: neighborhood, tooltip, edge notes | P2 | M | 013 (soft) | DONE: mouse/keyboard preview separate from the selection, node tooltip (frame, year · director / films, obsessions), hoverable idea edges with their note (`feat/map-hover`) |
| 015 | Replace the "all shared themes" layer with per-tag threads | P2 | M | 013 (hard) | DONE: no pairwise theme edges; theme picker draws one chronological thread, fits it and shows a tag dossier; panel tags and theme groups follow a thread; `AGENTS.md` invariant updated (`feat/map-tag-threads`) |
| 016 | Map state in the URL and a "where to start" entry state | P2 | M | 015 (soft) | DONE: selection in the hash, `?ideas=0` and `?tag=` via `replaceState`, re-read on `hashchange`/bfcache; "Where to start" intro with three suggestions; copy-link button (`feat/map-url-state`) |
| 017 | Keep direction and both notes of written connections (backlinks) | P2 | M | 013, 014 (soft) | DONE: one idea link per pair with `notes[]` (direction + both sides' notes, 35 mutual pairs no longer lose one), `citedBy` on film nodes, arrowheads clipped to card/disc edges, panel "From this study" / "From other studies", directed edge tooltip, `AGENTS.md` invariant (`feat/map-link-direction`) |
| 018 | Usable on phones: scroll-friendly touch, peek bar | P2 | M | 012 (soft) | DONE: outside the maximized view one finger scrolls the page (`touch-action: pan-y`, zoom/drag filters) and two fingers move the map, one-time two-finger hint, peek bar with "Details ↓" at ≤980 px, stage `min(580px, 68svh)` on phones (`fix/map-mobile-touch`) |
| 019 | Accessible list view of the map (+ SVG semantics fix) | P2 | M | 016, 017 (soft) | DONE: `#graph` is `role="group"` with descriptive node labels; server-rendered list (director → films → → and ← connections with notes) that is the page without JS; Map/List toggle in `?view=list`, search filters the list, "Locate in map"; side panel capped to the stage height (`feat/map-list-view`). `/map/` HTML ~362 KB (74 KB gzip), accepted over the 250 KB guideline |
| 020 | Size film nodes by how often they are cited | P3 | S | 012, 017 (hard) | DONE: four size tiers from `citedBy` (1 / 1.12 / 1.25 / 1.4) on an inner `.node-body`, scaled collisions, arrow clipping and fit; "Size = times cited" legend; tooltip shows "cited by N" (`feat/map-size-by-citations`) |
| 021 | Chronological mode (timeline layout + year axis) | P3 | M–L | 012 (hard), 016 (soft) | DONE: build-time `computeTimeline()` (x = year, directors in a band at their median year, vertical stacking by card size instead of round collisions so it stays compact), Constellation/Chronology toggle with a 700 ms morph, `?mode=timeline`, decade axis with zoom-independent labels, no dragging; toolbar search moved to its own row to make room (`feat/map-timeline`) |

Notes:

- **Every plan edits `MapView.astro`**: run them sequentially in number order; each one
  starts from the previous merge. Do not parallelize in worktrees.
- **012 first**: it moves the force simulation to build time, which 020 and 021 extend.
- **015 changes an `AGENTS.md` invariant** (theme links become per-tag threads), and so does
  017 (idea links keep direction and both notes).
- **Data findings, not bugs to fix in content**: today the map drops one note of each of the
  33 mutual pairs (017 fixes it in the map). `/map/` and `/es/map/` differ only because of
  translated tags (012 makes the layout language-neutral).
- **Not planned**: roving-tabindex keyboard navigation inside the SVG (019 gives a list
  alternative instead), path-finding between two films, zoom/pan in the URL.

## Dependency notes

- **002 después de 001**: el workflow corre `npm run check:content`; si 001 no está,
  el 002 indica omitir esa línea y anotarlo acá.
- **003 requiere input del operador**: la URL real de producción (hoy `site` es el
  placeholder `my-last-movies.example.com`). Sin URL, el 003 arranca BLOCKED.
- **004 al final**: documenta los scripts nuevos (`check:content`, `check`) de una
  sola pasada.

## Findings considered and rejected / no seleccionados

Auditoría `standard` del 2026-07-13 (repo completo, sin subagentes). El contenido
bilingüe se verificó programáticamente y estaba limpio: pares en/es completos, sin
conexiones colgantes, seeds válidos, nombres de director consistentes, streaming.json
sincronizado.

- **Bundle de d3 en /map** (68 KB min, solo esa página, treeshaking funciona):
  no vale la pena tocarlo.
- **`npm audit`: 2 avisos low en esbuild** (tooling de dev, no alcanzable en runtime):
  no reportable.
- **`caseIndexOf` O(n²) en `DirectorView.astro:33`**: n≈20, irrelevante.
- **12 strings i18n muertos en `src/i18n/ui.ts`** (`map.empty`, `card.framePending`,
  `upnext.why`, etc.): hallazgo real pero no seleccionado esta ronda; limpieza S
  cuando se quiera.
- **Cobertura e2e finita** (un solo spec happy-path): no seleccionado esta ronda;
  candidato a plan futuro después de que el 002 (CI) esté andando.
- **Dirección (opciones, sin plan)**: automatizar refresh semanal de
  `streaming.json` (workflow cron + `TMDB_API_TOKEN` secret, apoyarse en el 002);
  feed RSS de estudios (`@astrojs/rss`, requiere el `site` real del 003); deploy
  automatizado si el sitio aún no está publicado.
