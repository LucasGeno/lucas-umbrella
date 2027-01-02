// The pictures one can play with, without a browser: how the grapes and the bicycle
// (js/toys.js) and the basket (js/basket.js) move, and how a hand takes hold and lets go (js/play.js).
import assert from "node:assert/strict";
import { BUNCH, HUBS } from "./js/pictures.js";
import { makeBasket } from "./js/basket.js";
import { makeBicycle, makeGrapes } from "./js/toys.js";

const run = (toy, seconds, rate = 60) => { for (let i = 0; i < seconds * rate; i++) toy.step(1 / rate); };
const settles = (toy, most, what) => { let s = 0; while (toy.awake && s < most) { run(toy, 0.1); s += 0.1; } assert.ok(!toy.awake, `${what} comes to rest within ${most}s`); };
const away = (toy) => Math.max(...toy.nodes.map((n, i) => Math.hypot(n.x - BUNCH[i][0], n.y - BUNCH[i][1])));

// ---- grapes ----
{
  const g = makeGrapes(), low = BUNCH.length - 1;
  assert.equal(g.hit({ x: 5, y: 90 }), null, "beside the bunch there is nothing to grab");
  assert.equal(g.hit({ x: 98, y: 60 }), null, "nor in the corner of its box");
  assert.ok(g.hit({ x: 80, y: 14 }), "the leaf can be held");
  const part = g.hit({ x: BUNCH[low][0], y: BUNCH[low][1] });
  assert.equal(part.i, low, "a hand finds the grape under it");
  // A gentle drag stretches the bunch without plucking the grape.
  g.grab(part, { x: BUNCH[low][0], y: BUNCH[low][1] });
  g.drag({ x: BUNCH[low][0] - 16, y: BUNCH[low][1] });
  run(g, 0.05);
  assert.ok(!g.nodes[low].free, "a gentle tug keeps the grape attached");
  assert.ok(g.nodes[low].x < BUNCH[low][0] - 5 && Math.abs(g.nodes[6].x - BUNCH[6][0]) < 2, "the grape comes first, the rest lags");
  run(g, 1);
  assert.ok(g.nodes[low - 5].x < BUNCH[low - 5][0] - 1.0, "then its neighbours follow");
  g.drop();
  let over = 0;
  for (let i = 0; i < 120; i++) { run(g, 1 / 60); over = Math.max(over, g.nodes[low].x - BUNCH[low][0]); }
  assert.ok(over > 2, "let go, the bunch swings past its place");
  settles(g, 9, "the bunch");
  assert.equal(away(g), 0, "exactly as it hung before");

  // Pulling just short of PLUCK (17.5) keeps it attached; past it plucks cleanly.
  g.grab(part, { x: BUNCH[low][0], y: BUNCH[low][1] });
  g.drag({ x: BUNCH[low][0] - 14.5, y: BUNCH[low][1] });
  assert.ok(!g.nodes[low].free, "pulling under 15 units keeps the grape attached");
  g.drag({ x: BUNCH[low][0] - 19, y: BUNCH[low][1] });
  assert.ok(g.nodes[low].free, "pulling 19 units plucks the grape");
  g.drop({ x: -20, y: 10 });
  run(g, 0.15);
  assert.ok(g.nodes[low].y > BUNCH[low][1], "dropped, it falls");
  settles(g, 6, "a dropped grape");
  assert.ok(g.nodes[low].gone && !g.nodes[low].free, "it disappears once it falls out of sight");
  assert.equal(g.hit({ x: BUNCH[low][0], y: BUNCH[low][1] }), null, "a gone grape cannot be grabbed again");
  g.settle();
  assert.ok(g.nodes[low].gone, "settling keeps plucked grapes gone until reload");

  // A second grape pulled further also plucks and drops cleanly.
  const other = BUNCH.length - 2;
  g.grab({ i: other }, { x: BUNCH[other][0], y: BUNCH[other][1] });
  g.drag({ x: BUNCH[other][0] - 22, y: BUNCH[other][1] });
  assert.ok(g.nodes[other].free, "pulling far enough plucks another grape");
  g.drop({ x: -20, y: 10 });
  settles(g, 6, "the second dropped grape");
  assert.ok(g.nodes[other].gone && !g.nodes[other].free, "second grape disappears cleanly");

  // However hard it is treated, attached grapes stay in one piece and dropped ones disappear cleanly.
  const g2 = makeGrapes();
  let seed = 7;
  const any = (n) => (seed = (seed * 16807) % 2147483647) % n;
  for (let turn = 0; turn < 25; turn++) {
    const idx = 3 + any(BUNCH.length - 3);
    if (g2.nodes[idx].gone) continue;
    g2.grab({ i: idx }, { x: 50, y: 50 });
    for (let k = 0; k < 12; k++) { g2.drag({ x: any(4000) - 2000, y: any(4000) - 2000 }); g2.step(any(5) ? 0.016 : 30); }
    assert.ok(g2.nodes.every((n, i) => n.gone || n.free || Math.hypot(n.x - BUNCH[i][0], n.y - BUNCH[i][1]) < 120), "no attached grape flies off");
    assert.ok(g2.nodes.every((n) => Math.hypot(n.vx, n.vy) < 421), "nor moves faster than the eye can follow");
    g2.drop({ x: any(400) - 200, y: any(400) - 200 });
    settles(g2, 14, "a shaken bunch");
  }
  const g3 = makeGrapes();
  g3.push(null, { x: 20, y: 45 });
  run(g3, 0.15);
  assert.ok(g3.nodes[9].x > BUNCH[9][0] + 2, "a click on the left pushes to the right");
  g3.settle();
  g3.grab({ i: 9 }, { x: BUNCH[9][0], y: BUNCH[9][1] });
  g3.drag({ x: BUNCH[9][0] + 11, y: BUNCH[9][1] }); // pushed right into its neighbours without plucking
  run(g3, 1);
  let nearest = 99;
  for (let a = 4; a < g3.nodes.length; a++) for (let b = a + 1; b < g3.nodes.length; b++) nearest = Math.min(nearest, Math.hypot(g3.nodes[a].x - g3.nodes[b].x, g3.nodes[a].y - g3.nodes[b].y));
  assert.ok(nearest > 8.5, "grapes press on each other and do not merge");
  run(g3, 5);
  const held = g3.key(1);
  run(g3, 5);
  assert.equal(g3.key(1), held, "held still, it has nothing new to print");
  g3.settle();
  assert.equal(g3.scroll, undefined, "scrolling leaves the grapes still");
}

// The same push looks the same on every screen, and a tab that slept goes on where it was.
{
  const slept = (gap) => { const g = makeGrapes(); g.push(null, { x: 20, y: 45 }); g.step(gap); return g.nodes.at(-1).x; };
  assert.equal(slept(30), slept(0.1), "half a minute asleep is not made up for");
  const after = (rate) => { const g = makeGrapes(); g.push(null, { x: 20, y: 45 }); run(g, 1, rate); return g.nodes.at(-1).x; };
  assert.ok(Math.abs(after(24) - after(144)) < 0.3, "at 24 and at 144 frames a second");
}

// ---- the bicycle ----
{
  const b = makeBicycle();
  b.fit(2.6, 0.8);
  assert.ok(b.hit({ x: 50, y: 34 }).bike, "its frame is the bicycle");
  assert.equal(b.hit({ x: 21, y: 78 }).wheel, 0, "a wheel is a wheel");
  assert.equal(b.hit({ x: 50, y: 5 }), null, "and the air above is neither");
  const turn = () => b.pose(0).map((w) => w.turn);

  b.grab({ bike: true }, { x: 50, y: 34 });
  b.drag({ x: 50 + 19, y: 34 });
  assert.ok(turn().every((t) => Math.abs(t - 1) < 1e-9), "moved by the radius of a wheel, both wheels turn by one radian");
  assert.ok(b.hit({ x: 50 + 19, y: 34 }).bike && !b.hit({ x: 28, y: 25 }), "what can be touched rolls along");
  b.drop({ x: 5, y: 0 });
  settles(b, 5, "a bicycle let go gently");
  assert.equal(b.shift(0), 0, "it rolls back to its place");

  const ride = (speed) => {
    b.grab({ bike: true }, { x: 50, y: 34 }); b.drag({ x: 50, y: 34 }); b.drop({ x: speed, y: 0 });
    let s = 0, right = 0, left = 0;
    for (; b.awake && s < 20; s += 1 / 60) { b.step(1 / 60); right = Math.max(right, b.shift(0)); left = Math.min(left, b.shift(0)); }
    assert.equal(b.shift(0), 0, "a ride ends at its place");
    return { s, right, left };
  };
  const slow = ride(150), fast = ride(330), back = ride(-150);
  assert.ok(slow.right > 0.7 && slow.left < -1.7, "it leaves over one side and comes back from the other");
  assert.ok(fast.s < slow.s && slow.s < 8, "a harder push makes a faster ride");
  assert.ok(back.s < 8 && back.right > 0.7, "it rides to the left too");
  assert.ok(ride(1e9).s < 20, "no push is too hard");

  const before = turn();
  b.grab({ wheel: 0 }, { x: HUBS[0][0], y: 48 });
  b.drag({ x: HUBS[0][0] + 6, y: 49 });
  b.drop({ x: 200, y: 0 });
  run(b, 0.5);
  assert.ok(turn()[0] > before[0] + 1 && turn()[1] === before[1], "a flicked wheel spins alone, the way it was flicked");
  assert.equal(b.shift(0), 0, "and the bicycle stays where it is");
  settles(b, 9, "the wheel");
  b.push(); run(b, 0.2);
  assert.ok(b.shift(0) > 0.1, "a click sends it off");

  // Pushed again and again on its way, at any moment, it still ends at its place.
  let seed = 11;
  const chance = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let go = 0; go < 60; go++) {
    const left = go % 2;
    if (left) { b.grab({ bike: true }, { x: 50, y: 34 }); b.drop({ x: -150, y: 0 }); }
    for (let k = 0; k < 6; k++) {
      if (k || !left) b.push();
      const from = turn()[0];
      run(b, 0.1);
      if (left && k < 2) assert.ok(turn()[0] < from, "a push helps it along, to the left too");
      run(b, k ? 0.1 + 2 * chance() : 0.3);
    }
    settles(b, 12, "a bicycle pushed again and again");
    assert.equal(b.shift(0), 0, "and it stands at its place");
  }
  b.grab({ bike: true }, { x: 0, y: 34 }); b.drag({ x: 108 * 2.6 * 3 + 10, y: 34 }); b.drop({ x: 0, y: 0 });
  const wound = turn()[0];
  settles(b, 5, "a bicycle carried round three times");
  assert.ok(Math.abs(turn()[0] - wound) < 1, "it does not go all the way back");

  // The window changes its width while the bicycle is on its way.
  b.push(); run(b, 1);
  b.fit(3.1, 1);
  let jump = 0;
  for (let was = b.shift(0); b.awake; was = b.shift(0)) { b.step(1 / 60); const by = Math.abs(b.shift(0) - was); jump = Math.max(jump, Math.min(by, 3.1 - by)); }
  assert.ok(jump < 0.06, "it arrives without a jump");
  const still = turn();
  b.stir(); run(b, 0.5);
  assert.ok(turn()[0] > still[0] + 0.3 && b.shift(0) === 0, "when a mouse comes near, the wheel in full view stirs");
}

// ---- the basket ----
{
  const t = makeBasket(), names = ["wheel", "saddle", "bottle", "ring"], home = JSON.stringify(t.pose(1));
  const inside = () => t.pose(level).parts.map((p, i) => p && names[i]).filter(Boolean);
  let level = 0;
  assert.deepEqual(inside(), [], "it starts empty");
  level = 1;
  assert.deepEqual(inside(), names, "scrolling fills it");
  assert.ok(t.hit({ x: 50, y: 62 }).basket && t.hit({ x: 50, y: 2 }).basket, "the basket is held by its rim or its handle");
  assert.equal(names[t.hit({ x: 20, y: 30 }).i], "wheel", "and a part by itself");
  assert.equal(t.hit({ x: 2, y: 5 }), null, "beside it there is nothing");
  level = 0.5; t.scroll(0); inside(); run(t, 0.1);
  assert.equal(inside().length, 4, "scrolling back lifts parts out, before one's eyes");
  settles(t, 6, "the basket");
  assert.deepEqual(inside(), ["wheel", "bottle"], "until only those are left that came before");
  level = 1; t.pose(1); settles(t, 6, "the basket"); t.settle();

  const wheel = t.hit({ x: 20, y: 30 });
  t.grab(wheel, { x: 20, y: 30 }); t.drag({ x: 10, y: 24 }); run(t, 0.4);
  t.drag({ x: -900, y: 24 }); run(t, 1);
  assert.ok(t.parts[0].x - 23 > -100 * makeBasket.room - 4, "a hand keeps it on the canvas");
  t.drop({ x: -500, y: -100 }); run(t, 0.1);
  assert.ok(t.parts[0].x < 0, "a part can be thrown out");
  settles(t, 8, "a basket something was thrown from");
  assert.equal(JSON.stringify(t.pose(1)), home, "it comes back, exactly to its place");

  let seed = 5, high = 0;
  const chance = () => (seed = (seed * 16807) % 2147483647) / 2147483647, any = () => ({ x: chance() * 120 - 10, y: chance() * 110 });
  for (let turn = 0; turn < 60; turn++) {
    for (let k = 0; k < 12; k++) {
      const p = any(), part = t.hit(p);
      if (part && chance() < 0.6) { t.grab(part, p); for (let i = 0; i < 12; i++) { t.drag(any()); t.step(chance() * 0.05); } t.drop({ x: chance() * 1200 - 600, y: chance() * 1200 - 600 }); }
      else if (part) t.push(part, p); else t.stir(p);
      run(t, chance() * 0.3);
    }
    settles(t, 12, "a shaken basket");
    assert.equal(JSON.stringify(t.pose(1)), home, "however it was treated");
  }
  for (let i = 0; i < 40; i++) { t.push({ basket: true }, { x: 40, y: 80 }); for (let k = 0; k < 9; k++) { t.step(0.016); high = Math.min(high, t.basket.y); } }
  assert.ok(high > -9, "forty clicks do not launch it");

  // Where the page stands, in numbers: in the first window the wheel comes by itself.
  const at = (scroll, top) => makeBasket.scrolled({ done: false, y: top - scroll, top, view: 900, height: 600, clamp: (x) => Math.min(1, Math.max(0, x)) });
  const clock = performance.now;
  performance.now = () => 0; assert.equal(at(0, 450), 0);
  performance.now = () => 5000; assert.ok(at(0, 450) > 0.12 && at(0, 450) < 0.36, "only the wheel");
  performance.now = clock;
  assert.equal(at(350, 450), 1); assert.equal(at(0, 2000), 0); assert.equal(at(1900, 2000), 1);

  // Upper-box clipping stays off whenever the basket moves or a part reaches outside the front.
  t.settle();
  const rest = t.pose(1);
  assert.ok(t.upper(rest), "rest fits above or behind the basket front");
  assert.ok(t.upper({ ...rest, parts: [{ x: 29, y: 44, a: 0.13 }, ...rest.parts.slice(1)] }), "a bouncing wheel stays behind the tapered front");
  assert.ok(!t.upper({ ...rest, x: 0.5 }), "a shaken basket needs a full print");
  assert.ok(!t.upper({ ...rest, parts: [{ x: 10, y: 30, a: 0 }, null, null, null] }), "a part tossed left into the margin needs a full print");
  assert.ok(!t.upper({ ...rest, parts: [null, { x: 81, y: 50, a: -0.39 }, null, null] }), "a tilted saddle post past the tapered front needs a full print");
  t.scroll();
  assert.ok(!t.awake, "scrolling does not wake a settled basket when no part threshold is crossed");
}

// ---- the hand ----
const on = {}, listen = (at) => (type, f) => (at[type] ??= []).push(f);
globalThis.addEventListener = listen(on);
globalThis.document = { hidden: false, addEventListener: listen(on) };
const { hand, speedOf } = await import("./js/play.js");
{
  const own = {}, classes = new Set(), log = [];
  let still = false, at = 0;
  const el = { addEventListener: listen(own), classList: { add: (c) => classes.add(c), remove: (c) => classes.delete(c) }, setPointerCapture() {} };
  const toy = { hit: (p) => (p.x < 100 ? { i: 1 } : null), grab: () => log.push("grab"), drag: () => log.push("drag"), drop: (v) => log.push(v.x ? "throw" : "drop"), push: () => log.push("push"), stir: () => log.push("stir") };
  const it = hand(el, toy, { at: (e) => ({ x: e.clientX, y: e.clientY }), still: () => still, wake() {} });
  const send = (type, x, y, more = {}) => { at += 16; const e = { clientX: x, clientY: y, pointerId: 1, pointerType: "mouse", isPrimary: true, button: 0, buttons: 1, timeStamp: at, ...more }; for (const f of [...(on[type] ?? []), ...(own[type] ?? [])]) f(e); };
  const said = (expected, why) => { assert.deepEqual(log.filter((w, i) => w !== log[i - 1]), expected, why); log.length = 0; };

  send("pointermove", 50, 50, { buttons: 0 }); send("pointermove", 51, 50, { buttons: 0 });
  said(["stir"], "it stirs once when a mouse comes near");
  assert.ok(classes.has("can-grab"), "over the drawing the cursor says so");
  send("pointermove", 150, 50, { buttons: 0 });
  assert.ok(!classes.size, "beside it, not");
  send("pointermove", 50, 50);
  assert.ok(!classes.size, "nor for somebody who selects text across it");
  send("pointerdown", 150, 50); send("pointermove", 50, 50); send("pointerup", 50, 50);
  said([], "what starts beside the drawing is not play");
  send("pointerdown", 50, 50); send("pointerup", 51, 50);
  said(["push"], "a click pushes");
  const throwIt = () => { send("pointerdown", 50, 50); send("pointermove", 60, 50); send("pointermove", 75, 50); };
  throwIt(); send("pointerup", 75, 50);
  said(["grab", "drag", "throw"], "a drag throws");
  throwIt(); at += 300; send("pointerup", 75, 50);
  said(["grab", "drag", "drop"], "a hand that waited throws nothing");
  for (const [how, ...event] of [["pointercancel", 0, 0], ["blur", 0, 0], ["visibilitychange", 0, 0], ["pointerdown", 9, 9, { pointerId: 2, isPrimary: false }], ["pointermove", 90, 50, { buttons: 0 }]]) {
    throwIt();
    document.hidden = how === "visibilitychange";
    send(how, ...event);
    document.hidden = false;
    said(["grab", "drag", "drop"], `${how} ends it`);
    assert.ok(!it.held && !classes.has("is-held"));
    send("pointerup", 90, 50); said([], "and nothing comes after");
  }
  const finger = { pointerType: "touch" };
  send("pointerdown", 50, 50, finger); send("pointermove", 55, 80, finger); send("pointercancel", 55, 80, finger);
  said([], "a finger that scrolls does not play");
  send("pointerdown", 50, 50, finger); send("pointermove", 70, 55, finger); send("pointerup", 70, 55, finger);
  said(["grab", "drag", "drop"], "one that goes sideways does");
  still = true;
  throwIt(); send("pointerup", 75, 50);
  said([], "with reduced motion nothing can be dragged");
  assert.deepEqual(speedOf([{ x: 0, y: 0, at: 0 }, { x: 10, y: -5, at: 50 }], 60), { x: 200, y: -100 });
}

console.log("play ok");
