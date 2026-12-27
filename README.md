# 🎞️ Shadowplay

A personal site to **study** the films I watch, not just review them. Each film is a
study with its central idea, its themes, a screenplay analysis, a standout scene and
connections to other films.

Built with [Astro](https://astro.build/) + Content Collections (all Markdown, no
database). The site is **bilingual**: English is the default (served at `/`) and Spanish
lives under `/es`.

## Running it

```bash
npm install      # install dependencies (first time only)
npm run dev      # dev server at http://localhost:4321
npm run build    # build the static site into dist/
npm run preview  # preview the build
```

Requires Node 22.12 or newer and npm. For a fresh cross-platform agent/developer setup, run
`npm run harness:init` from macOS/Linux or Windows PowerShell. It installs locked dependencies,
prepares Playwright and validates the repository. `npm run harness:verify` performs the
read-only harness checks. Agent sessions start at [`AGENTS.md`](AGENTS.md); resumable work is
recorded in [`PROGRESS.md`](PROGRESS.md).

## Tests and demos

```bash
npm run test:e2e    # Playwright e2e suite (tests/e2e), against the dev server
npm run test:e2e:ui # same, in Playwright's UI mode
npm run demo        # record tests/demo/*.demo.ts into demos/*.webm, .mp4 and .gif
```

Demos are scripted walkthroughs for pull requests, not tests. To show a change in a PR,
copy `tests/demo/archive-tour.demo.ts`, script the flow (the `pause` and `glide` helpers
keep it readable), run `npm run demo -- tests/demo/<name>.demo.ts` locally and drag
`demos/<name>.gif` into the PR description in Chrome. MP4 and GIF need `ffmpeg`; without
it you get the `.webm` only. Keep demos under ~15 s: GitHub caps uploads at 10 MB
(`DEMO_GIF_WIDTH` and `DEMO_GIF_FPS` shrink the GIF).

CI (`.github/workflows/ci.yml`) builds the site and runs the e2e suite in parallel on pull
requests and pushes to `main`. Only failed e2e runs upload a Playwright report.

`tests/demo/film.demo.ts` records the most recent study (or `DEMO_FILM=<slug>`), so a new
film PR needs no demo of its own. Set `PLAYWRIGHT_PORT` (e.g. `4322`) when another
checkout's dev server is already on 4321. The full branch → PR → demo flow for agents is in
`.agents/skills/ship-pr/SKILL.md`.

## Internationalization (i18n)

- Languages are configured in `astro.config.mjs` (`defaultLocale: 'en'`, `locales: ['en','es']`).
- UI strings live in `src/i18n/ui.ts` — add a key to **both** `en` and `es`.
- The language switcher is in `src/components/LanguageSwitcher.astro`.
- Routes mirror per language: `/`, `/map`, `/films/<slug>` and `/es/`, `/es/map`,
  `/es/films/<slug>`. The page files are thin wrappers around the shared views
  (`HomeView`, `MapView`, `FilmView`) that take a `lang` prop.

## Adding a film

Each film has one Markdown file **per language** under `src/content/movies/<lang>/`:

1. Copy `src/content/movies/_template.md` into both `en/` and `es/` with the same file
   name (the file name is the language-neutral `slug`, e.g. `dune.md` → `/films/dune/`).
2. Fill in the frontmatter (data + `logline` + `tags` + `connections`).
3. Write your analysis in the body, using the template sections.
4. Set `draft: false`.
5. (Optional) Add a frame in `src/assets/frames/` and reference it with `frame:`
   (use `../../../assets/frames/your-frame.jpg` — three levels up from the lang folder).

> `connections` reference the language-neutral `slug` (e.g. `paterson`), so they resolve
> within whichever language is being viewed.

### The frontmatter

| Field           | Required | What it is                                              |
| --------------- | -------- | ------------------------------------------------------- |
| `title`         | yes      | Title in this language                                  |
| `originalTitle` | no       | Original title                                          |
| `director`      | yes      | Director                                                |
| `year`          | yes      | Year                                                    |
| `country`       | no       | Country                                                 |
| `runtime`       | no       | Runtime in minutes                                      |
| `watchedOn`     | yes      | Date you watched it (`YYYY-MM-DD`)                      |
| `frame`         | no       | Path to the standout frame                              |
| `frameCaption`  | no       | Why that frame sums up the film                         |
| `logline`       | yes      | The film in one sentence, in your words                 |
| `rating`        | no       | Your 1–5 score                                          |
| `tags`          | no       | Themes and motifs (feed the map); same order in en/es   |
| `connections`   | no       | Links to other films + why they connect                 |
| `externalComments` | no    | Curated external comments, with source, quote and URL    |
| `videos`        | no       | Curated videos, usually YouTube links                    |
| `draft`         | no       | `true` = not published yet                              |

`externalComments` is meant for curated external readings. Use `summary` for the
short card text and `body` for the full modal text; legacy `quote` is still accepted
as a fallback. Each item needs a `url`; `source`, `author`, `title` and `note` are
optional helpers for display. The original link is kept visible from the card and
from the modal.

`videos` renders as linked video cards by default. Set `embed: true` on a YouTube item
only when you want the player embedded directly in the film page.

## Ideas to grow

- **Filter by tag:** a `/tag/[tag]` page listing the films for each theme.
- **Autofill data** (poster, year, director) from the TMDB API.
- **RSS** so people can follow the journal.
