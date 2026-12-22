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
assert.match(home, /import\("\.\/dots\.js"\)/, "the landing page loads its pictures");

for (const page of ["index.html", "403.html", "404.html", "500.html"]) {
  const html = read(page);
  for (const id of ["toggle", "name"]) assert.ok(html.includes(`id="${id}"`), `${page} has #${id}`);
  assert.match(html, /<script type="module" src="\/?js\/home\.js"><\/script>/, `${page} loads js/home.js`);
  assert.match(html, /<meta name="theme-color"/, `${page} has the theme colour js/home.js updates`);
  for (const [, letter] of html.matchAll(/<i class="(l-\w)">/g)) assert.match(css, new RegExp(`\\.${letter} \\{ --slot: [\\d.]+em; \\}`), `${page}: ${letter} has a slot width`);
}

// Every drawing runs on light and dark paper, moves, and ends its loop where it
// began, so stopping on the still never jumps. A stroke is noted as what it asks
// of the pen, with rounding for the last float and with turns taken away.
let strokes = [];
const note = (key, args) => strokes.push(`${key} ${args.map((a) => (typeof a === "number" ? Math.round(a * 1e6) / 1e6 + 0 : a?.d ?? "")).join(" ")}`);
globalThis.Path2D = class { constructor(d = "") { this.d = d; } arc(...a) { this.d += `arc ${a.map((n) => n.toFixed(4))}`; } rect(...a) { this.d += `rect ${a}`; } };
const pen = new Proxy({}, {
  get: (_, key) => (key === "createRadialGradient" ? (...a) => (note(key, a), { addColorStop() {} }) : (...a) => note(key, a)),
  set: (_, key, value) => { note(key, [typeof value === "string" ? { d: value } : value]); return true; },
});
const trace = (draw, dark, t) => { strokes = []; draw(pen, dark, t); return strokes.join("\n"); };
const HALF_TURN = ["importer", "hereloop"]; // spokes and arrows end on each other's place
for (const [name, draw] of Object.entries(pictures)) for (const dark of [false, true]) {
  const rest = trace(draw, dark, 0);
  if (!HALF_TURN.includes(name)) assert.equal(trace(draw, dark, 1), rest, `${name} ends where it began`);
  assert.notEqual(trace(draw, dark, 0.3), rest, `${name} moves`);
}

console.log("behaviour ok");
