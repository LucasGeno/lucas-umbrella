// The scripts need a browser, but the ways they break in silence do not: a
// syntax error, a missing import, an id or a letter the page no longer has.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync, existsSync } from "node:fs";
import { pictures } from "./js/pictures.js";
import { toys } from "./js/toys.js";

const read = (path) => readFileSync(new URL(path, import.meta.url), "utf8");
const css = read("css/home.css"), scripts = ["home", "basket", "landing", "print", "sheet", "morph", "pictures", "forest", "wood", "play", "toys"];

for (const file of scripts) {
  execFileSync(process.execPath, ["--check", `js/${file}.js`], { stdio: "pipe" });
  for (const [, names, from] of read(`js/${file}.js`).matchAll(/import \{([^}]+)\} from "\.\/([^"]+)"/g)) {
    assert.ok(existsSync(`js/${from}`), `js/${from} exists`);
    for (const name of names.split(",")) assert.match(read(`js/${from}`), new RegExp(`export (const|function) ${name.trim()}\\b`), `${from} exports ${name.trim()}`);
  }
}
const landing = read("index.html");
assert.match(landing, /<script type="module" src="js\/landing\.js" onerror="[^"]*add\('no-pictures'\)"><\/script>/, "the landing page loads its pictures, or closes the room kept for them");
assert.match(landing, /<html[^>]* class="no-pictures"/, "without scripts there is no room for pictures either");
assert.match(landing, /class="sheet"/, "and has a place for the sheet");
// The theme button tells the pictures to print again.
assert.match(read("js/home.js"), /new Event\("recolour"\)/);
assert.match(read("js/home.js"), /const wear = [^}]*\brecolour\(\);/, "and does so whenever it changes");
assert.match(read("js/landing.js"), /addEventListener\("recolour"/);

for (const page of ["index.html", "403.html", "404.html", "500.html"]) {
  const html = read(page);
  for (const id of ["toggle", "name"]) assert.ok(html.includes(`id="${id}"`), `${page} has #${id}`);
  assert.match(html, /<script type="module" src="\/?js\/home\.js"><\/script>/, `${page} loads js/home.js`);
  assert.match(html, /<meta name="theme-color"/, `${page} has the theme colour js/home.js updates`);
  for (const [, letter] of html.matchAll(/<i class="(l-\w)">/g)) assert.match(css, new RegExp(`\\.${letter} \\{ --slot: [\\d.]+em; \\}`), `${page}: ${letter} has a slot width`);
}

// Every drawing runs on light paper and on blue. The three in the bands are drawn as
// their toy says. A stroke is noted as what it asks of the pen.
let strokes = [];
const note = (key, args) => strokes.push(`${key} ${args.map((a) => (typeof a === "number" ? Math.round(a * 1e6) / 1e6 + 0 : a?.d ?? "")).join(" ")}`);
globalThis.Path2D = class { constructor(d = "") { this.d = d; } lineTo(...a) { this.d += `L${a}`; } closePath() {} arc(...a) { this.d += `arc ${a}`; } roundRect(...a) { this.d += `rect ${a}`; } };
const pen = new Proxy({}, {
  get: (_, key) => (/^create\w+Gradient$/.test(key) ? (...a) => (note(key, a), { addColorStop: (...s) => note("stop", [{ d: s.join() }]) }) : (...a) => note(key, a)),
  set: (_, key, value) => { note(key, [typeof value === "string" ? { d: value } : value]); return true; },
});
const trace = (draw, lit, pose) => { strokes = []; draw(pen, lit, pose); return strokes.join("\n"); };
for (const [name, draw] of Object.entries(pictures)) for (const lit of [false, true]) {
  const toy = toys[name]?.(), before = trace(draw, lit, toy?.pose(1));
  assert.ok(before.length > 100, `${name} draws something`);
  if (!toy) continue;
  toy.stir({ x: 40, y: 60 });
  for (let i = 0; i < 6; i++) toy.step(1 / 60);
  assert.notEqual(trace(draw, lit, toy.pose(1)), before, `${name} moves`);
}
assert.notEqual(trace(pictures.farmcore, true, toys.farmcore().pose()), trace(pictures.farmcore, false, toys.farmcore().pose()), "a round thing is relit on blue, not inverted");

// The wordmark stands on a band in the band's own colour, so that blue has to read
// against the paper (3:1, large) and carry text (4.5:1) in both themes.
const tokens = read("css/tokens.css");
const light = tokens.slice(tokens.indexOf(":root {")), dark = tokens.slice(tokens.indexOf(':root[data-theme="dark"]'));
const luminance = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
  .map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)).reduce((sum, c, i) => sum + c * [0.2126, 0.7152, 0.0722][i], 0);
for (const [theme, rules] of [["light", light], ["dark", dark]]) {
  const token = (name) => luminance(rules.match(new RegExp(`${name}: (#[0-9a-f]{6});`))[1]);
  const contrast = (a, b) => { const [x, y] = [token(a), token(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
  assert.ok(contrast("--home-band", "--plaque-paper") >= 3, `${theme}: the wordmark reads on the paper`);
  assert.ok(contrast("--home-band-ink", "--home-band") >= 4.5, `${theme}: text reads on a band`);
  assert.ok(contrast("--plaque-ink-3", "--plaque-paper-2") >= 4.5, `${theme}: dates read on the writing field`);
}

// The bar leaves with the page and comes back when a reader turns up, on any page.
{
  const on = {}, classes = new Set(), none = () => {};
  const el = { addEventListener: none, setAttribute: none, querySelectorAll: () => [], offsetHeight: 72 };
  const html = { dataset: {}, scrollHeight: 3000, style: { setProperty(name, value) { this[name] = value; } }, classList: { toggle: (c, yes) => classes[yes ? "add" : "delete"](c) } };
  Object.assign(globalThis, {
    scrollY: 0, innerHeight: 800, matchMedia: () => ({ matches: false, addEventListener: none }),
    addEventListener: (type, f) => (on[type] ??= []).push(f), getComputedStyle: () => ({ getPropertyValue: () => "" }),
    ResizeObserver: class { constructor(f) { this.f = f; } observe() { this.f(); } },
    document: { documentElement: html, getElementById: () => el, querySelector: () => el, addEventListener: none, dispatchEvent: none },
  });
  await import("./js/home.js");
  const shown = (y) => { globalThis.scrollY = y; for (const f of on.scroll) f(); return classes.has("bar-back"); };
  const path = [[0, false], [500, false], [490, false], [480, false], [470, true], [474, true], [300, true], [306, true], [320, false], [310, false], [290, true], [0, false], [-60, false], [2200, false], [2290, false], [2200, false], [2170, true]];
  assert.deepEqual(path.map(([y]) => [y, shown(y)]), path, "a turn up brings it, a shaking hand or a bounce at either end does not");
  assert.equal(html.style["--bar"], "72px", "its height is known to what must stay clear of it");
  assert.match(css, /\.home-bar:has\(:focus-visible\) \{ top: 0;/, "tabbing to it brings it too");
  assert.match(css, /scroll-padding-top: calc\(var\(--bar/, "and what is tabbed to does not hide behind it");
  assert.match(read("css/landing.css"), /\.more :is\(li, \.all\) a \{ scroll-margin-top: calc/, "nor behind the pinned sheet");
}

console.log("behaviour ok");
