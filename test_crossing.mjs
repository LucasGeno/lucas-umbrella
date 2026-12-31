// The dots between the landing page and /tech: linked, in step with their generator,
// off with reduced motion, and skipped for Back and Forward.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";

const css = readFileSync("css/crossing.css", "utf8"), home = readFileSync("js/home.js", "utf8");
assert.match(readFileSync("index.html", "utf8"), /<link rel="stylesheet" href="css\/crossing\.css" \/>/);
assert.match(css, /@media \(prefers-reduced-motion: no-preference\) \{\s*@view-transition \{ navigation: auto; types: crossing; \}\s*\}/);
assert.equal(css.match(/@view-transition/g).length, 1, "reduced motion has no other way in");
assert.ok(css.includes(execFileSync(process.execPath, ["build-crossing.mjs"], { encoding: "utf8" }).trim()), "the edges are what build-crossing.mjs prints");

let swap;
new Function("addEventListener", home.slice(home.indexOf('addEventListener("pageswap"')))((_, f) => { swap = f; });
const skips = (navigationType, path = "/tech/projects") => {
  let n = 0;
  const stopped = () => Promise.reject(new Error("skipped")); // left unhandled, this ends the test
  swap({ activation: { navigationType, entry: { url: `https://lucasreed.me${path}` } }, viewTransition: { ready: stopped(), updateCallbackDone: stopped(), finished: stopped(), skipTransition: () => n++ } });
  return n;
};
assert.equal(skips("push"), 0, "a link into /tech plays the dots");
assert.equal(skips("traverse"), 1, "Back and Forward are instant");
assert.equal(skips("push", "/vierlinger/"), 1, "so is any other page");
assert.equal(skips("push", "/technical"), 1);
assert.equal(skips("push", "/tech/feed.xml"), 1, "the feed is no page");
swap({ activation: null, viewTransition: null }); // leaving the site
console.log("crossing ok");
