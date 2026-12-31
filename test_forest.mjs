// Runs js/forest.js against a stand-in for its section: nothing is drawn far from the
// window, the lynx shows itself to whoever comes near and hides again, and nothing is
// printed while nothing changes.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { makeForest } from "./js/forest.js";
import { drawBody, drawClearing, drawEyes, drawHead, drawWood } from "./js/wood.js";

let clock = 1000, frames = [], timers = [], prints = 0, drawn = 0, dots = [];
const pen = (canvas) => new Proxy({}, {
  get: (_, key) => key === "canvas" ? canvas : (...a) => {
    if (key === "getImageData") return { data: new Uint8ClampedArray(a[2] * a[3] * 4).fill(200) };
    if (/^create.*Gradient$/.test(key)) return { addColorStop(at, colour) { assert.ok(at >= 0 && at <= 1 && !/NaN|Infinity/.test(colour), "a gradient a browser takes"); } };
    if (key === "clearRect" && canvas.shown) prints++;
    if (key === "fill" && !canvas.shown) drawn++;
    if (key === "arc" && canvas.shown) dots.push({ canvas, x: a[0], y: a[1] });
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
  frames = []; timers = []; prints = drawn = 0; dots = [];
  const rect = (left, y, w, h) => ({ left, top: y, right: left + w, bottom: y + h, width: w, height: h });
  const words = [{ box: () => rect(40, top + 60, 700, 70) }, { box: () => rect(40, top + 150, 520, 130) }];
  const holder = { get clientHeight() { return shown; }, append: (...all) => { for (const c of all) c.shown = true; } };
  Object.assign(globalThis, {
    innerHeight: 800, devicePixelRatio: 1,
    matchMedia: (q) => (media[q] ??= { matches: q === "(hover: hover)" && hover, addEventListener() {} }),
    getComputedStyle: () => ({ color: "blue" }),
    Path2D: class { moveTo() {} lineTo() {} closePath() {} },
    IntersectionObserver: class { constructor(f) { near = (isIntersecting) => f([{ isIntersecting }]); } observe() {} },
    ResizeObserver: class { constructor(f) { sized = f; } observe() {} },
    requestAnimationFrame: (f) => frames.push(f),
    setTimeout: (f, ms) => timers.push({ f, at: clock + ms }), clearTimeout: (id) => { if (timers[id - 1]) timers[id - 1].f = null; },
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
  assert.equal(prints, 2, "near it the wood is printed, and the den");
  assert.equal(pass(3000), 0, "and then it is still");
  assert.equal(frames.length, 0, "and asks for no more frames");
  const blink = pass(2000);
  assert.ok(blink >= 2 && blink <= 9, `but for a blink (${blink} prints)`);
  p.fire("pointermove", mouse(200, 150));
  const following = pass(1500);
  assert.ok(following >= 4 && following < 24, `from afar only its eyes follow the pointer (${following})`);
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
  const before = prints;
  p.near();
  assert.ok(prints >= before + 2, "colours that changed meanwhile are printed once it is near again");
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
{ // a phone
  const p = page({ width: 390, height: 600, hover: false });
  p.near();
  const apart = dots.map((d, i) => (i && d.canvas === dots[i - 1].canvas && d.y === dots[i - 1].y ? d.x - dots[i - 1].x : Infinity));
  assert.ok(Math.min(...apart) > 3.89 && Math.min(...apart) < 5, "its dots are no finer than the others on the page");
}
{ // the keyboard
  const p = page();
  p.near(); pass(300);
  p.fire("focusin", { target: { matches: (s) => s === ":focus-visible" } });
  assert.ok(pass(1000) >= 12, "the lynx shows itself when its link has the focus");
  pass(500);
  p.fire("focusout");
  assert.ok(pass(1000) >= 12, "and hides when the focus moves on");
}
{ // touch
  const p = page({ hover: false });
  p.scrollTo(700); p.near(); pass(300);
  p.scrollTo(330);
  assert.equal(pass(1000), 0, "without a mouse the eyes come first");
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
  assert.equal(prints, 2, "with less motion there is one finished picture");
  p.fire("pointermove", mouse(200, 150));
  assert.equal(pass(9000), 0, "which stays as it is, eyes and all");
  assert.equal(frames.length, 0, "and asks for no frames");
}
{ // paper: the section is then only as high as its words, which once hung the tab
  const p = page();
  p.near(); pass(300);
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
  draw(g, { w: 1200, h: 630, top: () => 200, floor: 570, narrow: false, lit, cat: { x: 850, y: 580, size: 280 } }, 0, 0);
  return list.join("\n");
};
for (const draw of [drawWood, drawClearing, drawEyes, drawBody, drawHead]) {
  assert.ok(strokes(draw, false).length > 100, `${draw.name} draws something`);
  assert.notEqual(strokes(draw, false), strokes(draw, true), `${draw.name} knows its paper`);
}

const css = readFileSync("css/landing.css", "utf8");
assert.match(css, /\.no-pictures :is\([^)]*\.wood\) \{ display: none; \}/, "no canvas to trust, no wood");
assert.match(css, /:is\(\.no-pictures \.forest, \.forest\.no-pictures\) \{ min-height: 0;/, "and no room kept for it");
assert.match(css, /\.forest h2 a \{ scroll-margin-bottom: \d+svh; \}/, "a tab to the title brings the lynx into the window");

console.log("forest ok");
