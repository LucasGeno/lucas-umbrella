# CLAUDE.md — lucas-umbrella

Static umbrella landing served at `lucasreed.me/`: a broadsheet of paper and blue
bands. The portrait stands on the name and the name on the first band. Three
projects have a band with a large dotted picture that follows the scroll; three
more share one sheet of dots that rearranges between them. Then the latest writing,
the way to his grandfather's site (`/vierlinger/`, its own repo) with a lynx hiding in
a dotted forest, and a back cover. Hand-written HTML/CSS/JS. **No build step, no package.json, no
dependencies.**

## Layout

| Path | What |
|---|---|
| `index.html` | the whole landing page |
| `404.html` / `403.html` / `500.html` | error pages in the same look; the wordmark is the status digits |
| `css/tokens.css` | fonts, spacing and both palettes |
| `css/home.css`, `js/home.js` | links, bar (gone while reading, back on scrolling up), footer, bands, theme button and wordmark, for every page |
| `css/landing.css`, `js/landing.js` | layout of the landing page; what its pictures show and when |
| `js/pictures.js` | the drawing for each project, keyed by `data-picture` in `index.html` |
| `js/toys.js`, `js/play.js` | the pictures in the bands as things to play with: how grapes and bicycle move, and the one hand that grabs, drags, throws and taps them |
| `js/basket.js` | the order basket in the first band: its drawing and how its parts fall, fly and find their places |
| `js/print.js` | turns a drawing into dots on a canvas |
| `js/sheet.js`, `js/morph.js` | the sheet that rearranges: its canvas, and the movement of its dots |
| `js/forest.js`, `js/wood.js` | the forest: its sliding depths, when the lynx shows itself, and the drawings. `landing.js` loads them once the reader is a window away |
| `js/stroll.js` | the surprise: the lynx walks along the lower edge of the window, once. `landing.js` loads it when all three pictures in the bands have been played with |
| `css/share-card.png`, `css/touch-icon.png` | link preview (1200x630) and home-screen icon |
| `css/portrait-{light,dark}.svg` | the dotted portrait for blue ink on light paper and for pale ink on blue, used as CSS masks; rebuilt from `portrait.png` by `build-portrait.py` |
| `css/crossing.css` | the dots between this page and `/tech`, which links the same file: publish here before `/tech` relies on a change; edges printed by `build-crossing.mjs` |
| `fonts/` | RobotoFlex + InterTight variable fonts (Latin WOFF2 subsets, `build-fonts.sh`), loaded via `@font-face` and preloaded |

## Local preview

```bash
python3 -m http.server 8080
```

Serve it — don't `file://` it. The identity chip and shared assets use
absolute paths, and the fonts need a real origin.

Tests are plain `node:assert` scripts, no runner (`test_landing.mjs` runs `landing.js` against a stand-in page):

```bash
for t in test_*.mjs; do node "$t" || break; done
```

Visual changes carry proof (`ui-craft` N12): screenshot the served page at
phone and desktop width in light and dark, plus a short GIF when you touch
motion (the wordmark, the bands while scrolling, the sheet). Look at each capture yourself,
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
  name sits in bold above it or in the text. `test_index_links.mjs` pins names and targets.
- "Latest writing" is written by hand. When a post goes out on `/tech`, put it
  first in `index.html` with its date and drop the oldest.
- Facts on the landing page must match what `/tech` publishes.
- Caddy serves only `/css`, `/js`, `/fonts`, `/favicon.svg` and `/portrait.png`
  from this repo, so new assets go in one of those folders.
- The `--plaque-*` tokens also colour the shared identity chip. `home.css` must
  load after `identity-chip.css` and must not style inside `.identity-popover`.
- A drawing in `js/pictures.js` takes `lit` (pale ink on blue) and, for the three
  in the bands, the `pose` its toy (`js/toys.js`, `js/basket.js`) works out from the scroll, the time
  and the hand. Toys hold no pixels and run in Node: `test_play.mjs`. Hit areas use the
  measures exported by `js/pictures.js`, so change a shape there and nowhere else. The basket's
  shapes and what a hand feels of them (`balls`, `REACH`, `TOUCH`, `hit`) are all in `js/basket.js`: change them together.
- A new spring in `js/toys.js` or `js/basket.js` must come to rest and stay stable when shaken: the test
  does it, and pushes the bicycle again and again on its way: a ride must always have its place
  ahead of it. Grapes that lock past each other are freed by the net letting go after 4s.
- A band fires `played` (bubbles, `detail` is the picture's name) once for each grab
  or push by a visitor, not for scrolling or the first stir.
- To see the lynx walk by without playing, run this in the console of the landing page:
  `for (const d of ["basket", "farmcore", "importer"]) document.dispatchEvent(new CustomEvent("played", { detail: d }))`.
- In `js/stroll.js` the dots stay on a grid fixed to the window and each paw keeps the place where
  it was put down, so paws cannot slide. Its canvas moves in steps of whole dots: moving it by
  anything else makes the dots swim. Pens and face come from `js/wood.js`; change the face there and look at both.
- The canvases of the grapes and the basket are wider than their boxes, towards the middle of the
  band, so things can swing or fly out: a toy's `room`, at most `WIDEST` in `js/print.js`.
  `js/landing.js` sets which side from where the picture stands, so CSS may move it.
- Archived on the branch `archive/landing-pictures`: a night train and a newspaper to play with, the house
  whose door and lights switch (`js/toys.js` there), and three other line-ups (`proto.html`).
- `home.js` fires `recolour` on `document` when the theme changes; `landing.js`
  prints again. Canvases do not follow CSS colours by themselves.
- Bands have minimum heights, never fixed ones: they clip, so text that grows would
  be cut. After a layout change, look at 768, 1024 and 1440 with the text spacing of
  WCAG 1.4.12 (line height 1.5, letters 0.12em, words 0.16em).
- `portrait.png` is Lucas's photo with the wall cut away. Never draw or correct his
  features by hand: he rejected a version with painted eyes and mouth. For a better
  likeness change the tone settings in `build-portrait.py` or start from a better photo,
  then compare the back cover and the masthead with the photo in both themes.
- `print.js` first checks that the browser gives back what a canvas holds. Privacy
  modes that falsify it get the page without pictures: `no-pictures` on `<html>`, which
  is also there without scripts, closes the space kept for them.
- Printing dots is the slow part. Bands take turns at 24 prints a second at most;
  measure scrolling with the CPU slowed 4 and 6 times before adding more.
- Drawing dots as circles at every print is slow: playing with the grapes fell to 18 frames a
  second. `makeScreen` in `js/print.js`, used by the bands and the forest, changes only the
  pixels of the dots whose size changed: row spans erase via `TypedArray.fill`, solid interiors
  write without branching, growing dots above radius 2 px skip erasing/neighbours, and dirty
  bands upload tight row ranges. `press` is for the small sheet and the walking lynx.
- Bands print only what can change and be seen: `js/landing.js` precomputes sheet sample
  offsets per dot, clips partially visible bands vertically (with 32 px lookahead), does not
  wake off-screen bands on scroll, and clips the standing basket to the upper box (`y < 58`)
  when parts stay above or behind its front (`basket.upper`). `js/basket.js` caches static
  `Path2D`s, gradients, handle and front canvases (using `willReadFrequently: true` so CPU
  `drawImage` stays off the GPU), and keeps its 240 Hz physics allocation-free. Never call
  `sheet.clip()` on `print.js`'s `paper()` canvas: Skia switches antialiasers and shifts dots
  by 1/255. `js/pictures.js` caches the grape sprite and culls off-slice grapes.
- The forest is drawn in depths. `js/forest.js` draws
  each depth once, keeps it as numbers (ink, and how much it hides) and looks those up under
  each dot. A depth that goes
  further than `MARGIN` in `js/wood.js` would show its edge.
- The forest's drawings depend on where the words end, so `js/forest.js` measures them, and draws
  nothing when there is no room: a wood of no height made the loops in `js/wood.js` endless.
- The wordmark's box ends at its baseline so it can stand on a band of the same
  colour. A change to `--letter`, its height or its line height shows as a gap or a cut.
- Dark tokens apply to `@media screen` only, and `.flip` drops its colours in
  print, because printers leave out backgrounds.
- `css/share-card.png` is a screenshot of the top of this page at 1200x630 without
  the bar and the contact links, moved up 16px. Retake it when the intro, the first band, the colours or the
  portrait change.
- `/static/_shared/identity-chip.{css,js}` come from the platform's FastAPI
  admin app, not this repo, and 404 under a local static server. Every plaque
  page (`/` and the error pages) ships the chip slot in `.plaque-chrome`, left
  of the toggle: a real `<a href="/login?next=/" data-state="loading">Sign in</a>`
  styled by `home.css`, so it works without JS and locally.
  The hydrator swaps the wrap for the `/auth/me` fragment; `tokens.css` maps
  `--paper`/`--ink`/`--line`/`--muted` for the shared chip styles.
  `test_chip_slot.mjs` pins the placeholder markup.
- The error pages load `home.css` and `home.js` but not the landing files. They
  repeat the header markup of `index.html` and use root-absolute
  asset paths, because Caddy serves them for misses at any depth. Keep the
  header in sync; `test_error_pages.mjs` asserts the shape.
- Theme boots from an inline script reading `localStorage["theme"]` (shared
  with /tech, /news and admin; the legacy `umbrella-theme` key is migrated
  once and removed) before CSS applies. Without a saved choice the page follows the device; without scripts it is light, via `html[data-theme]`. Don't move that
  script below the stylesheets or returning dark visitors get a flash.
- This page opts out of the platform's `umbrella-bar` — it *is* home.
- Cloudflare keeps `/` for five minutes but not `/css` or `/js`, so an old page can meet
  new styles. The deploy workflow clears `/` after publishing. Should that step fail, run
  `lucas-platform/scripts/purge-cloudflare-cache.sh`.

## Also see

- `DESIGN.md` — colour, type, space, dots and motion rules for /tech and /news too, with the landing-only ones marked
- `README.md` — the same ground, for humans
- `lucas-platform/AGENTS.md` — routing authority, Caddy gotchas
- Design rationale: `lucas-platform/docs/designs/2026-06-05-lucas-umbrella-extraction.md`
  and `2026-06-04-plaque-rooms-concept.md`
