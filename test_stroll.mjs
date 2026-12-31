// Runs js/stroll.js: the walk by itself, and then all of it against a stand-in page.
// Paws do not slide, legs stay as long as they are, and nothing is left behind.
import assert from "node:assert/strict";
import { bones, makeWalk, stroll } from "./js/stroll.js";

// ---- the walk, in windows from a small phone to a very wide one, at steady and at jerky frames ----
for (const wide of [300, 365, 700, 1150, 1530, 2050]) for (const dt of [1 / 60, 1 / 24, 0.09]) {
  const middle = wide / 2 - 20, walk = makeWalk(wide, middle), where = `${wide} wide, ${dt.toFixed(3)}s steps`;
  let time = 0, looked = 0, flight = 0, steps = 0, rests = 0;
  assert.ok(walk.x + 84 <= 10, "it starts outside");
  while (!walk.gone) {
    const before = walk.paws.map((p) => ({ ...p })), from = walk.x;
    walk.step(dt); time += dt;
    assert.ok(walk.x >= from && time < 20, `${where}: it never turns back, and gets there`);
    walk.paws.forEach((paw, i) => {
      if (paw.down && before[i].down && dt < 0.04) { assert.equal(paw.x, before[i].x, `${where}: a paw on the ground stays`); assert.equal(paw.y, 0); }
      if (!paw.down && before[i].down) steps++;
      assert.ok(paw.y <= 0, "no paw goes into the ground");
      const hind = i % 2 === 0, { hip, ankle, long } = bones(hind, { ...paw, x: paw.x - walk.x });
      assert.ok(Math.hypot(hip[0] - ankle[0], hip[1] - ankle[1]) < long[0] + long[1] + 1.5, `${where}: leg ${i} is not stretched`);
    });
    if (!walk.paws.some((p) => p.down)) flight += dt;
    if (walk.v === 0 && walk.front === 1) { looked += dt; assert.equal(walk.x, middle, "it stands where its eyes are on the dots"); if (walk.paws.every((p) => p.down)) rests++; }
  }
  assert.ok(time >= 5 && time <= (wide > 1600 ? 9.6 : 8.3), `${where}: ${time.toFixed(1)}s in all`);
  assert.ok(looked > 0.8 && looked < 1.6, `${where}: it looks at the reader for ${looked.toFixed(1)}s`);
  assert.ok(flight < 0.1 && steps > 12 && rests, `${where}: it walks, does not fly, and stands on four paws`);
}
{ // a window that changes on the way
  const walk = makeWalk(1000, 480);
  while (walk.x < 300) walk.step(1 / 60);
  walk.resize(500, (least) => Math.max(230, least));
  let v = walk.v;
  while (!walk.gone) { walk.step(1 / 60); assert.ok(v - walk.v < 20, "it does not stop dead"); v = walk.v; }
}

// ---- on a page ----
let frames = [], clock = 0, prints = 0, dots = 0;
const makeCanvas = () => {
  const canvas = { style: {}, width: 300, height: 150 }, pen = new Proxy({}, {
    get: (_, key) => key === "canvas" ? canvas : (...a) => {
      assert.ok(a.every((x) => typeof x !== "number" || Number.isFinite(x)), `${String(key)} gets real numbers`);
      if (/^create.*Gradient$/.test(key)) return { addColorStop() {} };
      if (key === "getImageData") { prints++; return { data: new Uint8ClampedArray(a[2] * a[3] * 4).fill(200) }; }
      if (key === "arc") dots++;
    },
    set: () => true,
  });
  canvas.getContext = () => pen;
  return canvas;
};
const page = (width, reduced = false) => {
  const strips = [], still = { matches: reduced }, colours = { color: "blue", outlineColor: "white" };
  frames = []; prints = dots = 0;
  Object.assign(globalThis, {
    innerHeight: 800, devicePixelRatio: 1, getComputedStyle: () => ({ ...colours }), Path2D: class { moveTo() {} lineTo() {} closePath() {} },
    requestAnimationFrame: (f) => frames.push(f),
    document: {
      createElement: (tag) => tag === "canvas" ? makeCanvas() : { style: {}, clientWidth: width, own: {}, setAttribute(k, v) { this.own[k] = v; }, append(c) { this.canvas = c; }, remove() { strips.splice(strips.indexOf(this), 1); } },
      body: { append: (el) => strips.push(el) },
    },
  });
  performance.now = () => clock;
  stroll({ lit: () => false, still, pace: 1000 / 24 });
  const run = (ms) => { for (const end = clock + ms; clock < end && frames.length;) { clock += 1000 / 60; for (const f of frames.splice(0)) f(clock); } };
  return { strips, still, colours, run };
};
for (const width of [390, 1440]) {
  const { strips, run } = page(width), [strip] = strips;
  assert.equal(strip.own["aria-hidden"], "true");
  assert.ok(parseFloat(strip.canvas.style.height) <= 162, "it stays small");
  run(1000);
  assert.ok(prints > 15 && prints <= 25, `at most 24 prints a second, ${prints}`);
  assert.ok(dots > 5000);
  run(9000);
  assert.deepEqual([strips.length, frames.length], [0, 0], "nothing of it is left");
}
{
  const { strips, still, run } = page(1440);
  run(500);
  still.matches = true;
  run(40);
  assert.deepEqual([strips.length, frames.length], [0, 0], "a wish for less motion ends it at once");
  const calm = page(1440, true);
  calm.run(100);
  assert.deepEqual([calm.strips.length, prints], [0, 0], "and with one it never walks");
}
{ // standing still it prints nothing, unless the colours change
  const { colours, run } = page(1440);
  let quiet = 0;
  for (let i = 0; i < 160 && quiet < 4; i++) { const before = prints; run(42); quiet = prints === before ? quiet + 1 : 0; }
  assert.equal(quiet, 4, "a lynx that stands costs nothing");
  const before = prints;
  colours.color = "white";
  run(84);
  assert.ok(prints > before, "a change of theme prints it again");
}

console.log("stroll ok");
