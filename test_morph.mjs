// The sheet of dots: it ends exactly on the picture, can be interrupted without a
// jump, and asks for no frames once it is still.
import assert from "node:assert/strict";
import { morph } from "./js/morph.js";
import { makeSheet } from "./js/sheet.js";

// The same "random" numbers on every run.
let seed = 7;
const random = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
const DT = 0.008, SEEN = 0.25;
const dots = morph(40, random);
const picture = (inside) => Float32Array.from(dots.px, (x, i) => (inside(x, dots.py[i]) ? 5.9 : 0));
const left = picture((x) => x < 180), right = picture((x) => x > 220), low = picture((_, y) => y > 260);

// What the reader sees: a set of dots, each on a place, whichever dot it is.
const seen = () => [...dots.r].flatMap((r, i) => (r > SEEN ? [`${dots.x[i]} ${dots.y[i]} ${r}`] : [])).sort();
const wanted = (sizes) => [...sizes].flatMap((r, i) => (r > SEEN ? [`${dots.px[i]} ${dots.py[i]} ${r}`] : [])).sort();
const run = (seconds) => { let steps = 0; while (steps * DT < seconds && dots.step(DT)) steps++; return steps * DT; };

// Rest.
dots.put(left);
assert.deepEqual(seen(), wanted(left), "a picture that is put is there at once");
assert.equal(dots.step(DT), false, "and is still");

// Rearranging.
dots.go(right);
const took = run(5);
assert.ok(took > 0.4 && took < 2.5, `a change takes ${took.toFixed(2)} s`);
assert.deepEqual(seen(), wanted(right), "it ends exactly on the picture");
assert.equal(dots.step(DT), false, "and stays there");

// Interrupting, early, in the middle and late. No dot that can be seen may jump:
// changing course moves nothing, and the next step moves no dot further than its speed allows.
for (const after of [0.05, 0.3, 0.7]) {
  dots.put(left);
  dots.go(right);
  run(after);
  const before = [dots.x.slice(), dots.y.slice(), dots.r.slice()];
  dots.go(low);
  for (let i = 0; i < dots.n; i++) {
    if (before[2][i] <= SEEN) continue;
    assert.deepEqual([dots.x[i], dots.y[i], dots.r[i]], before.map((v) => v[i]), `interrupted after ${after} s, dot ${i} stays where it is`);
  }
  let furthest = 0;
  for (let s = 0, going = true; going; s++) {
    assert.ok(s < 1000, "it settles");
    const x = dots.x.slice(), y = dots.y.slice(), r = dots.r.slice();
    going = dots.step(DT);
    for (let i = 0; i < dots.n; i++) if (r[i] > SEEN) furthest = Math.max(furthest, Math.hypot(dots.x[i] - x[i], dots.y[i] - y[i]));
  }
  assert.ok(furthest < 25, `no dot goes further than 25 units in a step (${furthest.toFixed(1)})`);
  assert.deepEqual(seen(), wanted(low), "and ends on the last picture asked for");
}

// The canvas around it, with a clock of our own.
{
  let clock = 0, next = null, frames = 0, prints = 0;
  const context = new Proxy({}, {
    get: (_, key) => (key === "getImageData" ? (x, y, w, h) => ({ data: new Uint8ClampedArray(w * h * 4).fill(200) }) : () => { if (key === "clearRect") prints++; return { addColorStop() {} }; }),
    set: () => true,
  });
  const canvas = { clientWidth: 200, width: 300, height: 150, getContext: () => context };
  Object.assign(globalThis, {
    document: { createElement: () => ({ getContext: () => context }) }, Path2D: class { roundRect() {} arc() {} },
    getComputedStyle: () => ({ color: "blue" }), devicePixelRatio: 2,
    requestAnimationFrame: (f) => { next = f; return ++frames; }, cancelAnimationFrame: () => { next = null; },
  });
  performance.now = () => clock;
  const play = (ms) => { for (const end = clock + ms; clock < end && next;) { clock += 16; const f = next; next = null; f(clock); } };
  const sheet = makeSheet(canvas, { lit: () => false, dent: { x: 0, y: 0, r: 1, k: 0 } });
  sheet.refresh("autopilot");
  assert.deepEqual([canvas.width, canvas.height, frames, sheet.moving], [400, 400, 0, false], "the first print needs no frames");
  sheet.show("autopilot");
  assert.equal(frames, 0, "asking for the picture it shows does nothing");
  sheet.show("ledger");
  play(200);
  assert.ok(next && sheet.moving, "it is on its way");
  sheet.show("hereloop");
  assert.ok(next && sheet.name === "hereloop", "and takes a new course");
  play(5000);
  assert.ok(!next && !sheet.moving, "then it stops asking for frames");
  const [f, p] = [frames, prints];
  play(5000);
  assert.deepEqual([frames, prints], [f, p], "at rest it draws nothing");
  sheet.show("ledger"); play(100); sheet.put("autopilot");
  assert.ok(!next && !sheet.moving && sheet.name === "autopilot", "put is at once, even on the way");
}

console.log("morph ok");
