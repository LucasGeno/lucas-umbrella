# lucas-umbrella

Static umbrella landing at `https://lucasreed.me/` — who Lucas is, how to
reach him, six projects, his latest writing and the way to his grandfather's site
(`/vierlinger/`, its own repo). The 403, 404 and 500 pages share
its look.

The platform's Caddy reverse proxy serves `/srv/umbrella/` at exact-match `/`,
from `/opt/platform/umbrella/` on the `lucas-platform` host (Contabo).

Dispatch the `deploy` workflow on `main`. Leave `apply` unchecked to verify
the pinned Contabo SSH host and preview rsync changes through the restricted
deploy key. The workflow needs `TS_OAUTH_CLIENT_ID`, `TS_OAUTH_SECRET` and
`DEPLOY_KEY`, with the SSH key restricted to `/opt/platform/umbrella/` on
Contabo. After reviewing the dry run for the commit being released, dispatch
with `apply` checked to publish. Confirm the run's source SHA before applying.

Publishing also clears the landing page from Cloudflare's cache, which keeps it for
five minutes. That needs two more secrets, `CF_PURGE_TOKEN` (a token with only Cache
Purge on `lucasreed.me`) and `CF_ZONE_ID`. Without them a publish stops before it
changes anything; dry runs do not need them.

## Local development

No build step. Run a static server (the scripts and fonts need one):

```bash
python3 -m http.server 8080
# open http://localhost:8080
```

Edit any file under `css/`, `js/`, or `index.html` and refresh. The variable
fonts under `fonts/` are Latin WOFF2 subsets loaded via `@font-face`; a new
width, weight or alphabet needs a rebuild with `build-fonts.sh`. The dotted portrait
in `css/` is rebuilt from `portrait.png` with `build-portrait.py`.

Tests are plain scripts: `for t in test_*.mjs; do node "$t" || break; done`. The look
is described in [DESIGN.md](DESIGN.md).

## Architecture

See `lucas-platform/docs/designs/2026-06-05-lucas-umbrella-extraction.md` for the
extraction rationale and `lucas-platform/docs/designs/2026-06-04-plaque-rooms-concept.md`
for the rooms vision.
