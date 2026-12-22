# lucas-umbrella

Static umbrella landing at `https://lucasreed.me/` — who Lucas is, how to
reach him and six projects. The 403, 404 and 500 pages keep the older Plaque look.

The platform's Caddy reverse proxy serves `/srv/umbrella/` at exact-match `/`,
from `/opt/platform/umbrella/` on the `lucas-platform` host (Contabo).

Dispatch the `deploy` workflow on `main`. Leave `apply` unchecked to verify
the pinned Contabo SSH host and preview rsync changes through the restricted
deploy key. The workflow needs `TS_OAUTH_CLIENT_ID`, `TS_OAUTH_SECRET` and
`DEPLOY_KEY`, with the SSH key restricted to `/opt/platform/umbrella/` on
Contabo. After reviewing the dry run for the commit being released, dispatch
with `apply` checked to publish. Confirm the run's source SHA before applying.

## Local development

No build step. Open `index.html` in a browser or run a static server:

```bash
python3 -m http.server 8080
# open http://localhost:8080
```

Edit any file under `css/`, `js/`, or `index.html` and refresh. The variable
fonts under `fonts/` are Latin WOFF2 subsets loaded via `@font-face`; a new
width, weight or alphabet needs a rebuild with `build-fonts.sh`.

## Architecture

See `lucas-platform/docs/designs/2026-06-05-lucas-umbrella-extraction.md` for the
extraction rationale and `lucas-platform/docs/designs/2026-06-04-plaque-rooms-concept.md`
for the rooms vision.
