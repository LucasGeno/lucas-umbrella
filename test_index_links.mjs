import { existsSync, readFileSync } from "node:fs";
import assert from "node:assert/strict";
import { pictures } from "./js/pictures.js";
import { assertChipSlot } from "./test_chip_slot.mjs";

const html = readFileSync("index.html", "utf8");
const css = readFileSync("css/tokens.css", "utf8") + readFileSync("css/home.css", "utf8") + readFileSync("css/landing.css", "utf8");
const hrefs = (part) => [...part.matchAll(/<a [^>]*href="([^"]+)"/g)].map((m) => m[1]);
const section = (pattern) => {
  const found = html.match(pattern);
  assert.ok(found, `index.html has ${pattern}`);
  return found[1];
};

// Who, what and how to reach him come before the work.
const intro = section(/<div class="intro">([\s\S]*?)<div class="bust"/);
assert.match(intro, /software engineer in Brussels/);
assert.deepEqual(hrefs(intro), [
  "mailto:hi@lucasreed.me",
  "https://github.com/LucasGeno",
  "https://linkedin.com/in/lucas-reed-516207210",
]);

// Three projects have a band each. The title is the link, under the product's name.
const bands = [...html.matchAll(/<section class="band[^"]*"[^>]*>([\s\S]*?)<\/section>/g)].map((m) => m[1]);
assert.equal(bands.length, 4, "three projects and the back cover");
assert.deepEqual(bands.slice(0, 3).map((b) => [b.match(/<b>([^<]+)<\/b>/)[1], b.match(/<h3[^>]*><a href="([^"]+)">/)[1]]), [
  ["Purchase-order autopilot", "/tech/projects/lucien-po-automation"],
  ["FarmCore", "/tech/projects/farmcore"],
  ["Supplier data importer", "/tech/projects/lucien-importer"],
]);
// Blue and paper take turns, and a band may grow with its text.
assert.deepEqual([...html.matchAll(/<section class="(band[^"]*)"/g)].map((m) => /\bflip\b/.test(m[1])), [true, false, true, true]);
const layout = readFileSync("css/landing.css", "utf8");
assert.match(html, /<link rel="stylesheet" href="css\/landing\.css" \/>/);
assert.match(layout, /\n\.art \{ position: absolute;/, "pictures lie behind the words");
assert.doesNotMatch(layout, /\.band[^{}]*\{[^}]*[{;\s]height: \d/, "no band has a fixed height: it would cut off enlarged text");
// Three more share the sheet, and the list ends at the full portfolio.
const more = section(/<section class="more"[^>]*>([\s\S]*?)<\/section>/);
const projects = [...more.matchAll(/<li data-picture="[^"]+">\s*<h3><a href="([^"]+)">[^<]+<\/a><\/h3>\s*<p>([\s\S]*?)<\/p>/g)];
assert.deepEqual(projects.map((m) => [m[2].match(/<b>([^<]+)<\/b>/)[1], m[1]]), [
  ["NightFlow", "/tech/projects/nightflow"],
  ["HereLoop", "/tech/projects/hereloop"],
  ["E. coli tracking", "/tech/projects/ect"],
]);
assert.ok(hrefs(more).includes("/tech/projects"), "the list ends at the full portfolio");
const asked = [...html.matchAll(/data-picture="([^"]+)"/g)].map((m) => m[1]);
assert.deepEqual(asked, Object.keys(pictures), "every project has its picture");

// The latest posts, newest first, each with a date that matches its label.
const writing = section(/<section class="writing"[^>]*>([\s\S]*?)<\/section>/);
const dates = [...writing.matchAll(/<a href="\/tech\/writing\/[^"]+">[^<]+<\/a><\/h3>\s*<time datetime="([^"]+)">([^<]+)<\/time>/g)];
assert.equal(dates.length, 3);
assert.deepEqual(dates.map((m) => m[1]), dates.map((m) => m[1]).sort().reverse(), "newest first");
for (const [, iso, label] of dates) {
  assert.equal(new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }), label);
}
assert.ok(hrefs(writing).includes("/tech/writing") && hrefs(writing).includes("/tech/feed.xml"));
assert.doesNotMatch(html, /\b\d+ posts\b/, "no counts that go stale");

// The way to his grandfather's site: after the writing, before the cover, whole without scripts.
const forest = section(/<\/section>\s*<!--[^>]*-->\s*<section class="forest" aria-labelledby="forest">([\s\S]*?)<\/section>\s*<section class="band flip band--cover"/);
assert.ok(html.indexOf('class="writing"') < html.indexOf('class="forest"'));
assert.match(forest, /<h2 id="forest"><a href="\/vierlinger\/">My grandfather’s forest<\/a><\/h2>/);
assert.deepEqual(hrefs(forest), ["/vierlinger/"], "one link: its title");
assert.match(forest, /<div class="wood" aria-hidden="true"><\/div>/, "the picture is decoration");
const words = forest.replace(/<[^>]+>/g, "");
for (const fact of ["Heinrich Vierlinger", "Bavarian Forest National Park for more than 25 years", "Every May he walks with pilgrims to Svatá Hora in Bohemia", "German, Czech and English"]) assert.ok(words.includes(fact), fact);

assert.doesNotMatch(html, /aslocals/i, "AsLocals is not public yet");

// The cover and the footer.
assert.ok(hrefs(bands[3]).includes("mailto:hi@lucasreed.me") && hrefs(bands[3]).includes("/tech/about"));
assert.deepEqual(hrefs(section(/<footer[^>]*>([\s\S]*?)<\/footer>/)), ["/tech/projects", "/tech/writing", "/tech/about", "/tech/now", "/tech/feed.xml", "/login?next=/"]);
assert.doesNotMatch(html, /\u2014/, "no em-dashes");

// The name is the first thing in the page, whatever the layout puts above it.
assert.ok(html.indexOf("<h1") < html.indexOf('class="intro"'), "the h1 comes before the introduction");
// The wordmark letters are decoration for sighted readers; the name is text.
assert.match(html, /<h1[^>]*>\s*<span class="sr-only">Lucas Reed<\/span>\s*<span aria-hidden="true">/);

// Caddy only serves /css, /js, /fonts, /favicon.svg and /portrait.png from here.
const local = [...html.matchAll(/(?:href|src)="((?:css|js|fonts)\/[^"]+)"/g)].map((m) => m[1]);
const masks = [...new Set([...css.matchAll(/url\("([^"]+\.svg)"\)/g)].map((m) => `css/${m[1]}`))];
assert.equal(masks.length, 2, "one portrait per theme");
for (const file of [...local, ...masks]) assert.ok(existsSync(file), `${file} exists`);
const shared = html.match(/property="og:image" content="https:\/\/lucasreed\.me\/([^"]+)"/)[1];
assert.ok(existsSync(shared), "the share card exists");
const touch = html.match(/rel="apple-touch-icon" href="\/([^"]+)"/)[1];
assert.ok(existsSync(touch), "the touch icon exists");
assert.doesNotMatch(html, /\sstyle="/, "no inline styles: the CSP blocks them");

assertChipSlot(html, "index.html");
assert.match(html, /getItem\("theme"\)/, "index.html boots from the shared theme key");

console.log("index links ok");
