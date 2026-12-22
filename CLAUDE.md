# CLAUDE.md — lucas-umbrella

Static umbrella landing served at `lucasreed.me/` — the name across
the page in letters that thin out near the pointer, one sentence about Lucas,
contact links, six projects in plain words and a portrait in dots. Each project
has a small dotted picture that moves when pointed at. Hand-written HTML/CSS/JS. **No build
step, no package.json, no dependencies.**

## Layout

| Path | What |
|---|---|
| `index.html` | the whole landing page |
| `404.html` / `403.html` / `500.html` | error pages in the same look; the wordmark is the status digits |
| `css/tokens.css` | fonts, spacing and both palettes |
| `css/home.css`, `js/home.js` | layout, theme button and wordmark, for every page |
| `js/dots.js` | prints the project pictures as dots on canvas and plays their loops |
| `js/pictures.js` | the drawing for each project, keyed by `data-picture` in `index.html` |
| `css/share-card.png`, `css/touch-icon.png` | link preview (1200x630) and home-screen icon |
| `css/portrait-{light,dark}.svg` | the dotted portrait, one per theme, used as CSS masks; rebuilt from `portrait.png` by `build-portrait.py` |
| `fonts/` | RobotoFlex + InterTight variable fonts (Latin WOFF2 subsets, `build-fonts.sh`), loaded via `@font-face` and preloaded |

## Local preview

```bash
python3 -m http.server 8080
```

Serve it — don't `file://` it. The identity chip and shared assets use
absolute paths, and the fonts need a real origin.

Tests are plain `node:assert` scripts, no runner:

```bash
for t in test_*.mjs; do node "$t" || break; done
```

Visual changes carry proof (`ui-craft` N12): screenshot the served page at
phone and desktop width in light and dark, plus a short GIF when you touch
motion (cursor gravity, entrance stagger). Look at each capture yourself,
then attach it with `gh pr create --attach <file>`. Captures stay out of git.

## Deploy

Caddy serves `/srv/umbrella/` at exact-match `/` plus `/css/*`, `/js/*`,
`/fonts/*`, `/favicon.svg`, `/portrait.png` (the `@umbrella_owned` matcher).
Cutover landed 2026-07-21.

`.github/workflows/deploy.yml` runs only on manual dispatch from `main`.
Its default rsync dry run reaches Contabo over Tailscale, with the SSH host key
pinned by `PLATFORM_DEPLOY_TARGET`. See [README.md](README.md) for credentials
and the explicit publish step.

## Gotchas

- The landing page lists a curated six projects; `/tech/projects` is the full
  list. Each title says what the thing does and is the link, and the product's
  name sits in bold in the text. `test_index_links.mjs` pins names and targets.
- Facts on the landing page must match what `/tech` publishes.
- Caddy serves only `/css`, `/js`, `/fonts`, `/favicon.svg` and `/portrait.png`
  from this repo, so new assets go in one of those folders.
- The `--plaque-*` tokens also colour the shared identity chip. `home.css` must
  load after `identity-chip.css` and must not style inside `.identity-popover`.
- A drawing in `js/pictures.js` takes `t`, 0 to 1 over one loop, and must look the
  same at both ends: it rests at 0 and every loop stops there.
- `css/share-card.png` is a screenshot of this page. Retake it when the intro,
  the colours or the portrait change.

- `/static/_shared/identity-chip.{css,js}` come from the platform's FastAPI
  admin app, not this repo, and 404 under a local static server. Every plaque
  page (`/` and the error pages) ships the chip slot in `.plaque-chrome`, left
  of the toggle: a real `<a href="/login?next=/" data-state="loading">Sign in</a>`
  styled by `home.css`, so it works without JS and locally.
  The hydrator swaps the wrap for the `/auth/me` fragment; `tokens.css` maps
  `--paper`/`--ink`/`--line`/`--muted` for the shared chip styles.
  `test_chip_slot.mjs` pins the placeholder markup.
- The error pages repeat the header markup of `index.html` and use root-absolute
  asset paths, because Caddy serves them for misses at any depth. Keep the
  header in sync; `test_error_pages.mjs` asserts the shape.
- Theme boots from an inline script reading `localStorage["theme"]` (shared
  with /tech, /news and admin; the legacy `umbrella-theme` key is migrated
  once and removed) before CSS applies. Without a saved choice the page follows the device; without scripts it is light, via `html[data-theme]`. Don't move that
  script below the stylesheets or returning dark visitors get a flash.
- This page opts out of the platform's `umbrella-bar` — it *is* home.
- Cloudflare fronts the site; after a content-shape change run
  `lucas-platform/scripts/purge-cloudflare-cache.sh`.

## Also see

- `DESIGN.md` — colour, type, space, dots and motion rules, written so /tech and /news can follow them
- `README.md` — the same ground, for humans
- `lucas-platform/AGENTS.md` — routing authority, Caddy gotchas
- Design rationale: `lucas-platform/docs/designs/2026-06-05-lucas-umbrella-extraction.md`
  and `2026-06-04-plaque-rooms-concept.md`
