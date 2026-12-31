// Runs js/landing.js against a stand-in for the page, built from index.html: the
// pictures are printed at the start, while scrolling and when the theme changes.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const html = readFileSync("index.html", "utf8");
let tone = 200, clock = 1000, frames = [], timers = [], patch = 255, strolls = 0, crosses;
const on = {}, seen = [], plays = [], reduced = { matches: false, addEventListener() {} };
const listen = (at) => (type, f) => ((at[type] ??= []).push(f));
const fire = (type, event = {}) => { for (const f of on[type] ?? []) f(event); };

// A canvas that counts what is asked of it.
const makeCanvas = () => {
  const count = { dots: 0, open: 0, circles: 0, image: null }; // the bands put pixels, the sheet draws circles
  const pen = new Proxy({}, {
    get: (_, key) => (...a) => {
      if (key === "arc") { count.dots++; count.open++; count.circles++; }
      if (key === "putImageData") { count.dots += 501; count.image = a[0]; }
      if (key === "fill") count.open = 0;
      if (key === "createRadialGradient") return { addColorStop() {} };
      if (key !== "getImageData") return;
      const data = new Uint8ClampedArray(a[2] * a[3] * 4).fill(tone = tone === 200 ? 215 : 200); // no two drawings alike
      if (a[2] === 16) for (let i = 0; i < 128; i++) data[i * 4 + 3] = i % 16 < 8 ? patch : 0; // the check in print.js
      return { data };
    },
    set: () => true,
  });
  return { ...node(), count, clientWidth: 400, getContext: () => pen };
};
const node = (extra = {}) => {
  const own = {}, classes = new Set();
  return {
    own, children: [], dataset: {}, style: {}, offsetTop: 0, offsetLeft: 0, top: 0, height: 500,
    classList: { add: (c) => classes.add(c), remove: (c) => classes.delete(c), contains: (c) => classes.has(c) },
    addEventListener: listen(own), closest: () => null,
    append(child) { this.children.push(child); }, appendChild(child) { this.children.push(child); return child; },
    getBoundingClientRect() { const top = this.top - scrollY; return { top, bottom: top + this.height, left: 0, width: 400, height: this.height }; },
    ...extra,
  };
};
const bands = [...html.matchAll(/<section class="band( flip)?[^"]*"[^>]*>\s*<div class="art" data-picture="([^"]+)"/g)].map(([, flip, name], i) => {
  const band = node({ top: 300 + i * 500, dispatchEvent: (e) => plays.push(e.detail) });
  return node({ dataset: { picture: name }, closest: (s) => (s === ".band" ? band : flip ? band : null) });
});
const items = [...html.matchAll(/<li data-picture="([^"]+)"/g)].map(([, name], i) => node({ dataset: { picture: name }, top: 2000 + i * 200, height: 200 }));
const woods = node({ top: 4000 }), far = [];
const strip = node({ top: 1900 }), sheet = node({ parentElement: strip });
const root = node({ dataset: { theme: "light" } });
const lists = { ".art": bands, ".more [data-picture]": items };
Object.assign(globalThis, {
  ImageData: class { constructor(w, h) { this.width = w; this.height = h; this.data = new Uint8ClampedArray(w * h * 4); } },
  scrollY: 0, innerHeight: 800, innerWidth: 1200, devicePixelRatio: 1,
  matchMedia: (q) => (q.includes("reduced-motion") ? reduced : { matches: false, addEventListener() {} }),
  getComputedStyle: () => ({ color: root.dataset.theme, position: "static" }),
  Path2D: class { arc() {} roundRect() {} },
  IntersectionObserver: class { constructor(f) { this.f = f; } observe(target) { if (target === woods) far.push(this.f); else { seen.push(target); if (bands.some((b) => b.closest(".band") === target)) crosses = this.f; this.f([{ target, isIntersecting: true }]); } } disconnect() { far.length = 0; } },
  ResizeObserver: class { observe() {} },
  requestAnimationFrame: (f) => frames.push(f), cancelAnimationFrame: () => { frames = []; },
  setTimeout: (f) => timers.push(f), clearTimeout: () => { timers = []; },
  addEventListener: listen(on),
  document: {
    documentElement: root, body: node(), addEventListener: listen(on), createElement: (tag) => { if (tag === "div") strolls++; assert.equal(tag, "canvas"); return makeCanvas(); },
    querySelectorAll: (s) => lists[s] ?? [],
    querySelector: (s) => (html.includes(`class="${s.slice(1)}"`) ? { ".sheet": sheet, ".forest": woods }[s] ?? null : null),
  },
});
performance.now = () => clock;
const play = (ms) => { for (const end = clock + ms; clock < end;) { clock += 16; const now = frames; frames = []; for (const f of now) f(clock); const due = timers; timers = []; for (const f of due) f(); } };

await assert.rejects(async () => { patch = 90; await import("./js/landing.js?hidden"); }, /no pictures/, "a canvas that lies prints nothing");
assert.ok(bands.every((b) => !b.children.length), "and leaves no empty canvas behind");
assert.ok(root.classList.contains("no-pictures"), "and closes the room kept for them");
patch = 255;
await import("./js/landing.js");
const canvases = [...bands, sheet].map((el) => el.children[0]);
assert.equal(canvases.length, 4);
const printed = () => canvases.map((c) => c.count.dots);
const allNew = (before, which = canvases) => which.every((c) => c.count.dots > before[canvases.indexOf(c)]);
assert.ok(canvases.every((c) => c.count.dots > 500 && c.count.open === 0), "every picture is printed at the start, to the last dot");
assert.ok(bands.every((b) => seen.includes(b.closest(".band"))), "every band is watched");

let before = printed();
root.dataset.theme = "dark";
fire("recolour");
assert.ok(allNew(before), "a change of theme prints them all again");

before = printed();
for (scrollY = 0; scrollY < 1500; scrollY += 30) { fire("scroll"); play(32); }
play(200);
assert.ok(allNew(before, canvases.slice(0, 3)), "scrolling moves the bands");

// A picture can be played with. The page hears of it once, and once all is at rest
// nothing is printed any more.
const grapes = bands.findIndex((b) => b.dataset.picture === "farmcore"), house = bands.findIndex((b) => b.dataset.picture === "aslocals");
const bike = bands.findIndex((b) => b.dataset.picture === "importer");
const touch = (i, type, x, y, pointerType = "touch", buttons = 1) => { const box = bands[i].closest(".band").getBoundingClientRect(), unit = canvases[i].clientWidth / (i === grapes ? 4 / 3 : 1) / 108; for (const f of [...(bands[i].own[type] ?? []), ...(bands[i].closest(".band").own[type] ?? [])]) f({ pointerId: 1, pointerType, isPrimary: true, button: 0, buttons, timeStamp: clock, clientX: (x + 4) * unit, clientY: box.top + (y + 4) * unit }); };
assert.ok(bands.every((_, i) => !canvases[i].count.circles), "no band draws circles: thousands at every print are too slow");
play(12000);
before = printed();
play(1000);
assert.deepEqual(printed(), before, "nothing is printed while nothing moves");
touch(grapes, "pointerdown", 50, 56); touch(grapes, "pointermove", 40, 57); touch(grapes, "pointermove", 20, 58); play(100); touch(grapes, "pointerup", 20, 58); play(100);
assert.ok(allNew(before, [canvases[grapes]]), "a pulled bunch is printed");
touch(house, "pointerdown", 26, 66); touch(house, "pointerup", 26, 66); play(100);
assert.ok(allNew(before, [canvases[house]]), "and a switched light");
touch(house, "pointerdown", 95, 95); touch(house, "pointerup", 95, 95);
assert.deepEqual(plays, ["farmcore", "aslocals"], "the page hears what is played with, and beside the drawing nothing is");
play(12000);
before = printed();
play(1000);
assert.deepEqual(printed(), before, "and it all comes to rest");

// A change of the window's size, and a band that leaves it, end what a hand began.
touch(grapes, "pointerdown", 50, 56); touch(grapes, "pointermove", 40, 57); touch(grapes, "pointermove", 20, 58); play(100);
fire("resize"); play(12000);
before = printed();
touch(grapes, "pointermove", 80, 58); play(100);
assert.deepEqual(printed(), before, "a hold ends when the window changes its size");
crosses([{ target: bands[bike].closest(".band"), isIntersecting: false }]);
before = printed();
canvases[bike].clientWidth = 380; fire("resize");
assert.ok(allNew(before, [canvases[bike]]), "a new size prints a picture out of sight too: its canvas was emptied");
canvases[bike].clientWidth = 400; fire("resize");
crosses([{ target: bands[bike].closest(".band"), isIntersecting: true }]);
const stands = bands[bike].style.transform;
touch(bike, "pointerdown", 50, 34); touch(bike, "pointerup", 50, 34); play(500);
assert.notEqual(bands[bike].style.transform, stands, "a click sends the bicycle off");
crosses([{ target: bands[bike].closest(".band"), isIntersecting: false }]);
crosses([{ target: bands[bike].closest(".band"), isIntersecting: true }]);
assert.equal(bands[bike].style.transform, stands, "out of sight it goes back to its place");
play(12000);

// The mouse makes a dent in the dots, but not where that would hide what a click does.
for (const i of [house, bike]) canvases[i].getBoundingClientRect = () => ({ ...bands[i].closest(".band").getBoundingClientRect(), height: 400 });
const mouse = (i, type, x, y, buttons = 0) => touch(i, type, x, y, "mouse", buttons);
/** Whether the dots are smaller in one place than in another: the ink in squares of the last print. */
const dented = (i) => {
  const { data, width, height } = canvases[i].count.image, squares = [];
  for (let y = 40; y + 80 < height; y += 20) for (let x = 40; x + 80 < width; x += 20) {
    let sum = 0;
    for (let v = y; v < y + 40; v++) for (let u = x; u < x + 40; u++) sum += data[(v * width + u) * 4 + 3];
    squares.push(sum);
  }
  return Math.min(...squares) < 0.7 * Math.max(...squares);
};
mouse(house, "pointermove", 85, 90); play(1500);
assert.ok(dented(house), "a dent in the wall");
mouse(house, "pointermove", 26, 66); play(3000);
assert.ok(!dented(house), "none in a window, which a click switches");
mouse(house, "pointerdown", 26, 66, 1); mouse(house, "pointerup", 26, 66); play(3000);
assert.ok(!dented(house), "nor after the click");
mouse(bike, "pointermove", 50, 34); play(1500);
assert.ok(dented(bike), "a dent in the bicycle");
mouse(bike, "pointerdown", 50, 34, 1); mouse(bike, "pointerup", 50, 34); play(1000);
assert.ok(!dented(bike), "which does not ride along with it");
mouse(bike, "pointermove", 52, 34); play(500);
assert.ok(!dented(bike), "and a passing bicycle takes none");
play(12000);
mouse(bike, "pointermove", 50, 34); play(1500);
assert.ok(dented(bike), "until it stands again");
plays.length = 0;

// Scrolling chooses by the reading line, whatever lies under a mouse that is still.
const chosen = () => items.map((i) => i.classList.contains("is-on")).indexOf(true);
const point = (item, x) => fire("pointermove", { pointerType: "mouse", clientX: x, clientY: 9, target: { closest: () => item } });
point(items[2], 5); play(100);
assert.equal(chosen(), 2, "the project pointed at takes the sheet");
fire("scroll"); play(200);
assert.equal(chosen(), 0, "scrolling hands it back to the reading line");
point(items[2], 5); play(100);
assert.equal(chosen(), 0, "a mouse that has not moved does not point");
point(items[2], 6); play(100);
assert.equal(chosen(), 2, "one that has, does");

// The forest is asked for only when the reader comes near it. Here it cannot be made,
// and the room kept for it closes.
const settled = async () => { for (let i = 0; i < 20; i++) await new Promise(setImmediate); };
assert.equal(far.length, 1, "the forest is watched for");
far[0]([{ isIntersecting: false }]);
await settled();
assert.equal(far.length, 1, "and left alone while it is far away");
woods.querySelector = () => { throw new Error("no wood"); };
far[0]([{ isIntersecting: true }]);
await settled();
assert.equal(far.length, 0, "near the window it is loaded, once");
assert.ok(woods.classList.contains("no-pictures"), "a forest that fails leaves no empty field");

// Whoever has played with all three pictures sees the lynx walk by, once, and never
// while something is held. Here the walk fails at its first step, which nobody notices.
const like = (detail) => fire("played", { detail });
like("farmcore"); like("aslocals"); like("aslocals"); play(100); await settled();
assert.equal(strolls, 0, "two pictures are not all");
fire("pointerdown"); like("importer"); play(100); await settled();
assert.equal(strolls, 0, "it waits for the hand to let go");
reduced.matches = true; fire("pointerup"); play(100); await settled();
assert.equal(strolls, 0, "with reduced motion it stays away");
reduced.matches = false; like("importer"); play(100); await settled();
assert.equal(strolls, 1, "and then comes");
like("farmcore"); like("importer"); fire("pointerup"); play(100); await settled();
assert.equal(strolls, 1, "once");

console.log("landing ok");
