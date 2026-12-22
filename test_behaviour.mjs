// The scripts need a browser, but the ways they break in silence do not: a
// syntax error, a missing import, an id or a letter the page no longer has.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync, existsSync } from "node:fs";
import * as dots from "./js/dots.js";
import { pictures } from "./js/pictures.js";

const read = (path) => readFileSync(new URL(path, import.meta.url), "utf8");
const home = read("js/home.js"), css = read("css/home.css");

for (const file of ["home", "dots", "pictures"]) execFileSync(process.execPath, ["--check", `js/${file}.js`], { stdio: "pipe" });
for (const [, names, file] of home.matchAll(/import\("\.\/([^"]+)"\)\.then\(\(\{([^}]+)\}\)/g).map((m) => [m[0], m[2], m[1]])) {
  assert.ok(existsSync(`js/${file}`), `js/${file} exists`);
  for (const name of names.split(",")) assert.equal(typeof dots[name.trim()], "function", `${file} exports ${name.trim()}`);
}
assert.match(home, /import\("\.\/dots\.js"\)/, "the landing page loads its dots");
for (const [, path] of read("js/dots.js").matchAll(/new URL\(`\.\.\/([^`]+)`/g)) {
  for (const theme of ["light", "dark"]) assert.ok(existsSync(path.replace("${theme}", theme)), `${path} exists for ${theme}`);
}

for (const page of ["index.html", "403.html", "404.html", "500.html"]) {
  const html = read(page);
  for (const id of ["toggle", "name", ...(page === "index.html" ? ["face"] : [])]) assert.ok(html.includes(`id="${id}"`), `${page} has #${id}`);
  assert.match(html, /<script type="module" src="\/?js\/home\.js"><\/script>/, `${page} loads js/home.js`);
  assert.match(html, /<meta name="theme-color"/, `${page} has the theme colour js/home.js updates`);
  for (const [, letter] of html.matchAll(/<i class="(l-\w)">/g)) assert.match(css, new RegExp(`\\.${letter} \\{ --slot: [\\d.]+em; \\}`), `${page}: ${letter} has a slot width`);
}

// Every drawing runs, on light and dark paper.
globalThis.Path2D = class { arc() {} rect() {} };
const pen = new Proxy({}, { get: (_, key) => (key === "createRadialGradient" ? () => ({ addColorStop() {} }) : () => {}), set: () => true });
for (const [name, draw] of Object.entries(pictures)) for (const dark of [false, true]) assert.doesNotThrow(() => draw(pen, dark), `${name} draws`);

console.log("behaviour ok");
