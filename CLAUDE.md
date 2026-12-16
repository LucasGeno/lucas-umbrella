# CLAUDE.md — lucas-umbrella

Static umbrella landing served at `lucasreed.me/` — the Plaque hero (massive
wordmark, cursor gravity, stipple portrait) with About / Index / Contact
museum-label sections scrolling below. Hand-written HTML/CSS/JS. **No build
step, no package.json, no dependencies.**

## Layout

| Path | What |
|---|---|
| `index.html` | the whole page — plaque, section nav, index list, colophon |
| `404.html` / `403.html` / `500.html` | plaque-styled error pages; the wordmark is the status digits |
| `css/tokens.css` | design tokens (light + dark) |
| `css/room1.css` | all page styling |
| `js/app.js` | theme toggle, cursor gravity, entrance stagger, clock, touch response |
| `js/stipple-portrait.js` | canvas stipple render of `portrait.png` |
| `fonts/` | RobotoFlex + InterTight variable fonts (Latin WOFF2 subsets, `build-fonts.sh`), loaded via `@font-face` and preloaded |

## Local preview

```bash
python3 -m http.server 8080
```

Serve it — don't `file://` it. The identity chip and shared assets use
absolute paths, and the fonts need a real origin.

Tests are plain `node:assert` scripts, no runner:

```bash
node test_index_links.mjs && node test_error_pages.mjs && node js/test_should_reveal.mjs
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

- Hero links under the wordmark are a curated shortlist of **at most four**.
  The full index lists every site. Use the same lowercase slash-prefixed label
  and destination in both places, including external sites (e.g. `/farmcore`).
  `test_index_links.mjs` checks the cap and consistency. Adding a site to the
  full index does not require adding it to the hero.

- `/static/_shared/identity-chip.{css,js}` come from the platform's FastAPI
  admin app, not this repo, and 404 under a local static server. Every plaque
  page (`/` and the error pages) ships the chip slot in `.plaque-chrome`, left
  of the toggle: a real `<a href="/login?next=/" data-state="loading">Sign in</a>`
  styled by `room1.css` like the toggle, so it works without JS and locally.
  The hydrator swaps the wrap for the `/auth/me` fragment; `tokens.css` maps
  `--paper`/`--ink`/`--line`/`--muted` for the shared chip styles.
  `test_chip_slot.mjs` pins the placeholder markup.
- The error pages share the plaque markup and `id="wordmark"` so `app.js`
  animates them; `test_error_pages.mjs` asserts that shape and the absence of
  the scroll-below sections. Keep both in sync when the plaque changes.
- Theme boots from an inline script reading `localStorage["theme"]` (shared
  with /tech, /news and admin; the legacy `umbrella-theme` key is migrated
  once and removed) before CSS applies. Default is light via `html[data-theme]`; don't move that
  script below the stylesheets or returning dark visitors get a flash.
- This page opts out of the platform's `umbrella-bar` — it *is* home.
- Cloudflare fronts the site; after a content-shape change run
  `lucas-platform/scripts/purge-cloudflare-cache.sh`.

## Also see

- `README.md` — the same ground, for humans
- `lucas-platform/AGENTS.md` — routing authority, Caddy gotchas
- Design rationale: `lucas-platform/docs/designs/2026-06-05-lucas-umbrella-extraction.md`
  and `2026-06-04-plaque-rooms-concept.md`
