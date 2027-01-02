// Runs js/forest.js against a stand-in for its section: nothing is drawn far from the
// window, the lynx shows itself to whoever comes near and hides again, and nothing is
// printed while nothing changes. The depths of the wood slide as the page scrolls.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { DEPTHS, GONE, LOW, makeForest, WOOD } from "./js/forest.js";
import { makeScreen } from "./js/print.js";
import { COVER, drawBack, drawBody, drawClearing, drawEyes, drawHead, drawNear, drawRidge, drawWood, MARGIN } from "./js/wood.js";

let clock = 1000, frames = [], timers = [], prints = 0, drawn = 0, last = 0, image = null, flat = false, lynx = null;
/** What a stand-in canvas holds: a tone that differs from place to place and from drawing to drawing. */
const grain = (n, seed) => {
  const data = new Uint8ClampedArray(n * 4);
  for (let i = 0; i < n; i++) data[i * 4 + 3] = flat ? 12 : Math.imul(i + seed, 0x9e3779b1) >>> 24;
  return data;
};
const pen = (canvas) => new Proxy({}, {
  get: (_, key) => key === "canvas" ? canvas : (...a) => {
    if (key === "getImageData") return { data: grain(a[2] * a[3], drawn) };
    if (/^create.*Gradient$/.test(key)) return { addColorStop(at, colour) { assert.ok(at >= 0 && at <= 1 && !/NaN|Infinity/.test(colour), "a gradient a browser takes"); } };
    if (key === "putImageData") { image = a[0]; if (clock !== last) prints++; last = clock; } // the parts of one print
    if (key === "scale" && a[0] > 1 && a[0] < 4) lynx = { ...lynx, size: a[0] * 113 };
    if (key === "translate" && a[0] > 100) lynx = { ...lynx, x: a[0], y: a[1] };
    if (key === "fill" && !canvas.shown) drawn++;
    assert.ok(a.every((x) => typeof x !== "number" || Number.isFinite(x)), `${String(key)} gets real numbers`);
  },
  set: () => true,
});
const makeCanvas = () => { const canvas = { style: {}, width: 300, height: 150 }; canvas.getContext = () => pen(canvas); return canvas; };
const listen = (at) => (type, f) => (at[type] ??= []).push(f);

/** A page with the section at its top, `width` wide. Returns what a reader can do to it. */
const page = ({ width = 1200, height = 630, hover = true, reduced = false } = {}) => {
  const on = {}, media = {};
  let near = () => {}, sized = () => {}, top = 100, shown = height;
  frames = []; timers = []; prints = drawn = last = 0; image = lynx = null;
  const rect = (left, y, w, h) => ({ left, top: y, right: left + w, bottom: y + h, width: w, height: h });
  const words = [{ box: () => rect(40, top + 60, 700, 70) }, { box: () => rect(40, top + 150, 520, 130) }];
  const holder = { get clientHeight() { return shown; }, append: (...all) => { for (const c of all) c.shown = true; } };
  Object.assign(globalThis, {
    innerHeight: 800, devicePixelRatio: 1,
    ImageData: class { constructor(w, h) { this.width = w; this.height = h; this.data = new Uint8ClampedArray(w * h * 4); } },
    matchMedia: (q) => (media[q] ??= { matches: q === "(hover: hover)" && hover, addEventListener() {} }),
    getComputedStyle: () => ({ color: "blue" }),
    Path2D: class { moveTo() {} lineTo() {} closePath() {} },
    IntersectionObserver: class { constructor(f) { near = (isIntersecting) => f([{ isIntersecting }]); } observe() {} },
    ResizeObserver: class { constructor(f) { sized = f; } observe() {} },
    requestAnimationFrame: (f) => frames.push(f),
    setTimeout: (f, ms = 0) => timers.push({ f, at: clock + ms }), clearTimeout: (id) => { if (timers[id - 1]) timers[id - 1].f = null; },
    addEventListener: listen(on),
    document: { createElement: makeCanvas, createRange: () => { let el; return { selectNodeContents: (e) => { el = e; }, getBoundingClientRect: () => el.box() }; } },
  });
  performance.now = () => clock;
  const section = {
    clientWidth: width, get clientHeight() { return shown || 250; }, addEventListener: listen(on),
    getBoundingClientRect: () => rect(0, top, width, shown || 250),
    querySelector: (s) => (s === ".wood" ? holder : { children: words }),
  };
  const still = { matches: reduced };
  const forest = makeForest(section, { lit: () => false, still, pace: 1000 / 24 });
  return {
    forest, near: (yes = true) => near(yes),
    fire: (type, e = {}) => { for (const f of on[type] ?? []) f(e); },
    scrollTo: (y) => { top = y; for (const f of on.scroll) f(); },
    resize: (h) => { shown = h; sized(); },
  };
};
/** Lets `ms` pass and returns how many prints that took. */
const pass = (ms) => {
  const before = prints;
  for (const end = clock + ms; clock < end;) {
    clock += 16;
    const now = frames; frames = [];
    for (const f of now) f(clock);
    for (const t of timers) if (t.f && t.at <= clock) { const { f } = t; t.f = null; f(); }
  }
  return prints - before;
};
Math.random = () => 0.5; // it blinks every 4.3 seconds
const mouse = (x, y) => ({ pointerType: "mouse", clientX: x, clientY: y + 100 });

{ // near the window, and with a mouse
  const p = page();
  assert.equal(pass(3000) + drawn, 0, "far from the window nothing is drawn");
  p.near();
  assert.equal(pass(400), 1, "near it the wood is printed, once every depth is drawn");
  assert.equal(pass(2500), 0, "and then it is still");
  assert.equal(frames.length, 0, "and asks for no more frames");
  const blink = pass(2000);
  assert.ok(blink >= 2 && blink <= 9, `but for a blink (${blink} prints)`);
  p.fire("pointermove", mouse(200, 150));
  const following = pass(1500);
  assert.ok(following >= 4 && following < 36, `from afar its eyes follow the pointer and the depths slide a little (${following})`);
  pass(200);
  p.fire("pointermove", mouse(850, 430));
  const opening = pass(1000);
  assert.ok(opening >= 12 && opening <= 24, `near it the lynx shows itself, at 24 prints a second at most (${opening})`);
  pass(500);
  p.fire("pointerleave");
  assert.ok(pass(1000) >= 12, "and melts back when the pointer goes");
  pass(4000);
  p.near(false);
  p.fire("pointermove", mouse(850, 430));
  assert.equal(pass(9000), 0, "out of the window it does not even blink");
  assert.ok(timers.every((t) => !t.f), "nor wait to");
  p.forest.refresh();
  p.near();
  assert.ok(pass(400) >= 1, "colours that changed meanwhile are printed once it is near again");
}
{ // the edge of what is near, and a page that moves under a mouse lying still
  const p = page();
  p.near(); pass(300);
  const settle = (x) => { p.fire("pointermove", mouse(x, 430)); return pass(2000) >= 20; }; // more than its eyes and a blink
  let inside = 300, outside;
  while (!settle(inside)) { inside += 10; assert.ok(inside < 850, "it shows itself somewhere"); }
  for (outside = inside; !settle(outside);) { outside -= 10; assert.ok(outside > 0, "and hides somewhere"); }
  assert.ok(inside - outside >= 30, `it hides further out than it shows itself (${inside}, ${outside})`);
  p.fire("pointermove", mouse(850, 430)); pass(2000);
  while (frames.length) pass(16);
  p.scrollTo(600);
  assert.ok(frames.length && pass(400) >= 7, "it melts back when the page takes it away from the mouse");
}
{ // below the window, but not far
  const p = page();
  p.scrollTo(810); p.near(); pass(300);
  assert.equal(pass(9000), 0, "it does not blink where nobody can see it");
}
{ // the depths slide with the page
  const p = page();
  p.near(); pass(400);
  p.scrollTo(300);
  const sliding = pass(1000);
  assert.ok(sliding >= 4 && sliding <= 24, `scrolling moves them (${sliding})`);
  assert.equal(pass(1000), 0, "and they come to rest with the page");
  p.scrollTo(-900); pass(1000);
  p.scrollTo(-1200);
  assert.equal(pass(9000), 0, "out of the window they stay where they are");
  for (const { side, rise, high } of DEPTHS) for (const at of [GONE, LOW]) {
    assert.ok(Math.abs(rise * (high - at)) < MARGIN && side < MARGIN, "no depth goes further than it is drawn");
  }
  assert.ok(DEPTHS.every((d, i) => !i || d.side < DEPTHS[i - 1].side), "the nearer, the further");
  assert.equal(DEPTHS[WOOD].rise, 0, "the lynx keeps its feet on the ground");
}
for (const [width, height] of [[1200, 630], [390, 600], [320, 560]]) { // where the lynx sits
  const p = page({ width, height });
  p.near(); pass(600);
  const { y, size } = lynx, eyes = y - size * 0.685;
  assert.ok(size >= 135 && size <= 200, `small (${size})`);
  assert.ok(y > height - 60 && y < height, "on the ground, and all of it in the picture");
  assert.ok(eyes > height * 0.65, "its eyes low in the dark");
}
{ // a phone
  flat = true;
  const p = page({ width: 390, height: 600, hover: false });
  devicePixelRatio = 2;
  p.near(); pass(400);
  flat = false;
  const across = Math.max(...[0, 1, 2, 3, 4, 5, 6].map((down) => { // rows of pixels: one goes through a row of dots
    const y = Math.round(image.height / 2) + down, at = (x) => image.data[(y * image.width + x) * 4 + 3];
    return Array.from({ length: image.width }, (_, x) => x).filter((x) => x && at(x) && !at(x - 1)).length;
  }));
  assert.ok(across > 78 && across <= 390 / 3.9 + 2, `its dots are no finer than the others on the page (${across})`);
}
{ // taking dots off and putting them back leaves the same pixels as printing afresh
  page();
  const make = () => makeScreen(makeCanvas(), 80, 60, 0, 4.1), a = make(), first = image, b = make();
  const fill = (screen, much) => { screen.xs.forEach((_, i) => screen.set(i, much(i))); screen.show(); return image.data; };
  fill(a, (i) => (i * 37) % 256); fill(a, () => 255);
  assert.deepEqual(fill(a, (i) => (i * 91) % 256), fill(b, (i) => (i * 91) % 256), "no trace is left of what was there");
  assert.ok(image !== first && image.data.some((x) => x), "and there is something");
}
{ // the keyboard
  const p = page();
  p.near(); pass(300);
  p.fire("focusin", { target: { matches: (s) => s === ":focus-visible" } });
  assert.ok(pass(1000) >= 12, "the lynx shows itself when its link has the focus");
  pass(500);
  p.fire("focusout");
  assert.ok(pass(1000) >= 12, "and hides when the focus moves on");
  // Delayed :focus-visible resolution on first Tab (resolved on the next frame).
  let visible = false;
  p.fire("focusin", { target: { matches: (s) => s === ":focus-visible" && visible } });
  visible = true;
  assert.ok(pass(1000) >= 12, "the lynx reveals even when :focus-visible settles one frame later");
  p.fire("focusout");
  pass(1000);
}
{ // touch
  const p = page({ hover: false });
  p.scrollTo(700); p.near(); pass(300);
  p.scrollTo(330);
  assert.ok(pass(1500) <= 20, "without a mouse the eyes come first");
  assert.equal(pass(1000), 0, "and wait");
  p.scrollTo(200);
  assert.ok(pass(1000) >= 12, "and the lynx at the reading position");
  pass(500);
  p.scrollTo(600); pass(3000);
  p.fire("pointerdown", { pointerType: "touch", clientX: 850, clientY: 1030 });
  assert.ok(pass(1000) >= 12, "or at a tap");
}
{ // less motion
  const p = page({ reduced: true });
  p.near();
  assert.equal(pass(400), 1, "with less motion there is one finished picture");
  p.scrollTo(250);
  p.fire("pointermove", mouse(200, 150));
  assert.equal(pass(9000), 0, "which stays as it is, eyes and all");
  assert.equal(frames.length, 0, "and asks for no frames");
}
{ // paper: the section is then only as high as its words, which once hung the tab
  const p = page();
  p.near(); pass(400);
  const before = prints;
  p.resize(0);
  assert.equal(prints, before, "a hidden wood is not drawn again");
  p.fire("pointermove", mouse(850, 430));
  assert.ok(pass(1000) >= 12, "and is still there afterwards");
}
{ // a section with no room under its words
  const p = page({ height: 300 });
  p.near();
  assert.equal(pass(9000) + drawn, 0, "without room for a tree there is no wood");
  const touch = page({ height: 300, hover: false });
  touch.near();
  touch.scrollTo(50);
  assert.equal(pass(9000), 0, "nor anything to do on a scroll");
  const less = page();
  less.near();
  less.fire("pointermove", mouse(850, 430));
  less.resize(300);
  assert.equal(pass(9000), 0, "nor when the room is lost while it moves or waits to blink");
}

// Every drawing prints something on both papers, and not the same.
const strokes = (draw, lit) => {
  const list = [];
  const g = new Proxy({}, {
    get: (_, key) => (...a) => { if (/Gradient$/.test(key)) return { addColorStop: (...s) => list.push(s.join()) }; list.push(key); },
    set: (_, key, value) => { list.push(`${String(key)} ${typeof value === "object" ? "" : value}`); return true; },
  });
  draw(g, { w: 1200, h: 630, top: () => 200, floor: 570, narrow: false, lit, cat: { x: 850, y: 580, size: 190, pitch: 4 } }, 0, 0);
  return list.join("\n");
};
const far = (g, scene) => drawRidge(g, scene, 0);
for (const draw of [far, drawBack, drawWood, drawNear, drawClearing, drawEyes, drawBody, drawHead]) {
  assert.ok(strokes(draw, false).length > 100, `${draw.name} draws something`);
  if (draw !== far) assert.notEqual(strokes(draw, false), strokes(draw, true), `${draw.name} knows its paper`); // a ridge is all one tone
  if (draw !== drawEyes) assert.doesNotMatch(strokes(draw, COVER).replace(/globalCompositeOperation (source|destination)-over/g, ""), /destination-out/, `${draw.name} covers with all it draws`);
}

const css = readFileSync("css/landing.css", "utf8");
assert.match(css, /\.no-pictures :is\([^)]*\.wood\) \{ display: none; \}/, "no canvas to trust, no wood");
assert.match(css, /:is\(\.no-pictures \.forest, \.forest\.no-pictures\) \{ min-height: 0;/, "and no room kept for it");
assert.match(css, /\.forest h2 a \{ scroll-margin-bottom: \d+svh; \}/, "a tab to the title brings the lynx into the window");

console.log("forest ok");
