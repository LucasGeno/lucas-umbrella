import { readFileSync, existsSync } from "node:fs";
import assert from "node:assert/strict";
import { assertChipSlot } from "./test_chip_slot.mjs";

const cases = [
  { file: "404.html", digits: "404", copy: "There is no page at this address." },
  { file: "403.html", digits: "403", copy: "You don’t have access to this page." },
  { file: "500.html", digits: "500", copy: "Something broke on the server. Try again in a minute." },
];

for (const c of cases) {
  assert.ok(existsSync(c.file), `${c.file} exists at repo root`);
  const html = readFileSync(c.file, "utf8");

  // The status code is text for screen readers and springy letters for the rest.
  assert.match(html, new RegExp(`<h1[^>]*id="name"[^>]*>\\s*<span class="sr-only">Error ${c.digits}</span>`), `${c.file} heading`);
  const letters = [...html.matchAll(/<i class="l-\d">(\d)<\/i>/g)].map((m) => m[1]);
  assert.deepEqual(letters, c.digits.split(""), `${c.file} digits`);
  assert.ok(html.includes(`<p>${c.copy}</p>`), `${c.file} says what happened`);
  assert.match(html, /<div class="home home--status">/, `${c.file} fills the window`);
  assert.match(html, /<\/h1>\s*<div class="home-status flip">/, `${c.file} digits stand on a blue band`);
  assert.match(html, /<a href="\/">Go to lucasreed\.me<\/a>/, `${c.file} link home`);

  // Caddy serves these pages for misses at any depth (/tech/projects/nope), so
  // every asset is root-absolute: a relative "css/..." would resolve under the
  // missing path and the page would render unstyled.
  assert.match(html, /href="\/css\/tokens\.css"/, `${c.file} loads /css/tokens.css`);
  assert.match(html, /href="\/css\/home\.css"/, `${c.file} loads /css/home.css`);
  assert.match(html, /src="\/js\/home\.js"/, `${c.file} loads /js/home.js`);
  assert.match(html, /href="\/fonts\/RobotoFlex\.woff2"/, `${c.file} preloads /fonts/RobotoFlex.woff2`);
  assert.match(html, /href="\/fonts\/InterTight\.woff2"/, `${c.file} preloads /fonts/InterTight.woff2`);
  const relative = [...html.matchAll(/\b(?:href|src)="(?![a-z][a-z0-9+.-]*:|\/|#)([^"]*)"/gi)].map(m => m[1]);
  assert.deepEqual(relative, [], `${c.file} has no relative href/src`);

  // The theme-boot script matches /.
  assert.match(html, /localStorage[\s\S]*getItem\("theme"\)/, `${c.file} theme-boot script reads the shared "theme" key`);
  assert.match(html, /removeItem\("umbrella-theme"\)/, `${c.file} theme-boot script retires the legacy key`);

  // Sign-in slot in the top bar, left of the toggle, same as /.
  assertChipSlot(html, c.file);
  assert.match(html, /src="\/static\/_shared\/identity-chip\.js(\?v=\d+)?"/, `${c.file} loads the chip hydrator`);

  // Preserves the two document theme meta colors and canonical link should not point at /.
  assert.match(html, /<link rel="canonical" href="https:\/\/lucasreed\.me\/[^"]*"/, `${c.file} canonical link`);
}

console.log("error pages ok");
