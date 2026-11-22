import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const html = readFileSync(new URL("./index.html", import.meta.url), "utf8");
const head = html.match(/<head>([\s\S]*?)<\/head>/)[1];
const linkedData = [...head.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)];
const profile = linkedData.map((tag) => JSON.parse(tag[1])).find((data) => data["@type"] === "ProfilePage");

assert.ok(profile, "homepage HTML exposes a ProfilePage to crawlers");
assert.equal(profile["@context"], "https://schema.org");
assert.equal(profile.url, "https://lucasreed.me/");
assert.equal(profile.mainEntity["@type"], "Person");
assert.equal(profile.mainEntity.name, "Lucas Reed");
assert.deepEqual(profile.mainEntity.sameAs, [
  "https://github.com/LucasGeno",
  "https://linkedin.com/in/lucas-reed-516207210",
]);

console.log("profile metadata ok");
