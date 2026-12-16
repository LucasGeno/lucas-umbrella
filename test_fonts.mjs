// The fonts block the plaque's first real paint: every page preloads exactly
// the files tokens.css loads, and together they stay small.
import assert from "node:assert/strict";
import { readFileSync, statSync } from "node:fs";

const read = (path) => readFileSync(new URL(path, import.meta.url), "utf8");
const loaded = [...new Set([...read("css/tokens.css").matchAll(/url\("\.\.\/(fonts\/[^"]+)"\)/g)].map((m) => m[1]))].sort();

assert.equal(loaded.length, 2, "tokens.css loads the wordmark and the body font");
for (const page of ["index.html", "403.html", "404.html", "500.html"]) {
  const preloads = [...read(page).matchAll(/<link rel="preload" href="\/?(fonts\/[^"]+)" as="font" type="font\/woff2" crossorigin \/>/g)].map((m) => m[1]).sort();
  assert.deepEqual(preloads, loaded, `${page} preloads the fonts tokens.css loads`);
}
const bytes = loaded.reduce((sum, file) => sum + statSync(new URL(file, import.meta.url)).size, 0);
assert.ok(bytes < 150_000, `fonts are ${bytes} bytes, over the 150 kB budget`);

console.log("ok — fonts");
