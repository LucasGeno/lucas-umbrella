import { existsSync, readFileSync } from "node:fs";
import assert from "node:assert/strict";
import { pictures } from "./js/pictures.js";
import { assertChipSlot } from "./test_chip_slot.mjs";

const html = readFileSync("index.html", "utf8");
const css = readFileSync("css/tokens.css", "utf8") + readFileSync("css/home.css", "utf8");
const hrefs = (part) => [...part.matchAll(/<a [^>]*href="([^"]+)"/g)].map((m) => m[1]);
const section = (pattern) => {
  const found = html.match(pattern);
  assert.ok(found, `index.html has ${pattern}`);
  return found[1];
};

// Who, what and how to reach him come before the work.
const intro = section(/<div class="home-intro">([\s\S]*?)<section/);
assert.match(intro, /software engineer in Brussels/);
assert.deepEqual(hrefs(intro), [
  "mailto:hi@lucasreed.me",
  "https://github.com/LucasGeno",
  "https://linkedin.com/in/lucas-reed-516207210",
]);

// Each project title is the link; the product name leads or sits in the text.
const work = section(/<section class="home-work"[^>]*>([\s\S]*?)<\/section>/);
const projects = [...work.matchAll(/<li[^>]*>\s*<h3><a href="([^"]+)">[^<]+<\/a><\/h3>\s*<p>([\s\S]*?)<\/p>/g)];
assert.deepEqual(projects.map((m) => [m[2].match(/<b>([^<]+)<\/b>/)[1], m[1]]), [
  ["FarmCore", "https://farmcore.farm/"],
  ["AsLocals", "https://aslocals.app/"],
  ["importer", "/tech/projects/lucien-importer"],
  ["purchase-order autopilot", "/tech/projects/lucien-po-automation"],
  ["The Ledger", "/news/"],
  ["hereloop", "https://hereloop.lucasreed.me/"],
]);
// js/dots.js prints a picture for every project it is asked for.
const asked = [...work.matchAll(/data-picture="([^"]+)"/g)].map((m) => m[1]);
assert.deepEqual(asked, Object.keys(pictures), "every project has its picture");
assert.ok(hrefs(work).includes("/tech/projects"), "the list ends at the full portfolio");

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
