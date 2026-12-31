// The pictures one can play with, without a browser: how the grapes, the bicycle and
// the house move (js/toys.js), and how a hand takes hold and lets go (js/play.js).
import assert from "node:assert/strict";
import { BUNCH, HUBS } from "./js/pictures.js";
import { makeBicycle, makeGrapes, makeHouse } from "./js/toys.js";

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
  g.grab(part, { x: 50, y: 95 });
  g.drag({ x: 10, y: 90 });
  run(g, 0.05);
  assert.ok(g.nodes[low].x < BUNCH[low][0] - 5 && Math.abs(g.nodes[6].x - BUNCH[6][0]) < 2, "the grape comes first, the rest lags");
  run(g, 1);
  assert.ok(g.nodes[low - 5].x < BUNCH[low - 5][0] - 3, "then its neighbours follow");
  g.drop();
  let over = 0;
  for (let i = 0; i < 120; i++) { run(g, 1 / 60); over = Math.max(over, g.nodes[low].x - BUNCH[low][0]); }
  assert.ok(over > 5, "let go, the bunch swings past its place");
  settles(g, 9, "the bunch");
  assert.equal(away(g), 0, "exactly as it hung before");

  // However hard it is treated, it stays in one piece and finds its way back.
  let seed = 7;
  const any = (n) => (seed = (seed * 16807) % 2147483647) % n;
  for (let turn = 0; turn < 25; turn++) {
    g.grab({ i: 3 + any(BUNCH.length - 3) }, { x: 50, y: 50 });
    for (let k = 0; k < 12; k++) { g.drag({ x: any(4000) - 2000, y: any(4000) - 2000 }); g.scroll(any(9000) - 4500); g.step(any(5) ? 0.016 : 30); }
    assert.ok(away(g) < 120, "no grape flies off");
    assert.ok(g.nodes.every((n) => Math.hypot(n.vx, n.vy) < 421), "nor moves faster than the eye can follow");
    g.drop();
    settles(g, 14, "a shaken bunch");
  }
  g.push(null, { x: 20, y: 45 });
  run(g, 0.15);
  assert.ok(g.nodes[9].x > BUNCH[9][0] + 2, "a click on the left pushes to the right");
  g.settle();
  g.grab({ i: 9 }, { x: BUNCH[9][0], y: BUNCH[9][1] });
  g.drag({ x: 60, y: 50 }); // the outermost of its row, pushed right into the others
  run(g, 1);
  let nearest = 99;
  for (let a = 4; a < g.nodes.length; a++) for (let b = a + 1; b < g.nodes.length; b++) nearest = Math.min(nearest, Math.hypot(g.nodes[a].x - g.nodes[b].x, g.nodes[a].y - g.nodes[b].y));
  assert.ok(nearest > 8.5, "grapes press on each other and do not merge");
  run(g, 5);
  const held = g.key(1);
  run(g, 5);
  assert.equal(g.key(1), held, "held still, it has nothing new to print");
  g.settle();
  const lean = (px) => { g.scroll(px); run(g, 0.2); const x = g.nodes[low].x - BUNCH[low][0]; g.settle(); return x; };
  assert.ok(lean(120) > 2 * lean(40) && lean(40) > 0 && lean(-40) < 0, "faster scrolling swings it further, up and down differ");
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

// ---- the house ----
{
  const h = makeHouse();
  assert.deepEqual(h.pose(0), { door: 0, up: 0, side: 0 }, "it starts dark and shut");
  assert.deepEqual(h.pose(1), { door: 1, up: 1, side: 1 }, "scrolling opens it");
  assert.equal(h.hit({ x: 75, y: 80 }).name, "door", "the open door is where it swung to");
  assert.equal(h.hit({ x: 90, y: 30 }), null, "the roof is only a roof");
  h.push({ name: "door" });
  settles(h, 3, "the door");
  assert.equal(h.pose(1).door, 0, "a click shuts it");
  assert.equal(h.hit({ x: 75, y: 80 }), null, "and nothing is left where it stood");
  h.push({ name: "up" }, null, true);
  assert.deepEqual(h.pose(1), { door: 0, up: 0, side: 1 }, "without motion a lamp is simply out");
  assert.deepEqual(h.pose(0), { door: 0, up: 0, side: 0 }, "scrolling still moves what nobody has set");
  assert.deepEqual(h.pose(1), { door: 0, up: 0, side: 1 }, "and what somebody has set stays");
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
  const it = hand(el, toy, { at: (e) => ({ x: e.clientX, y: e.clientY }), still: () => still, wake() {}, played: () => log.push("played") });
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
  said(["push", "played"], "a click pushes");
  const throwIt = () => { send("pointerdown", 50, 50); send("pointermove", 60, 50); send("pointermove", 75, 50); };
  throwIt(); send("pointerup", 75, 50);
  said(["grab", "played", "drag", "throw"], "a drag throws, and is played once");
  throwIt(); at += 300; send("pointerup", 75, 50);
  said(["grab", "played", "drag", "drop"], "a hand that waited throws nothing");
  for (const [how, ...event] of [["pointercancel", 0, 0], ["blur", 0, 0], ["visibilitychange", 0, 0], ["pointerdown", 9, 9, { pointerId: 2, isPrimary: false }], ["pointermove", 90, 50, { buttons: 0 }]]) {
    throwIt();
    document.hidden = how === "visibilitychange";
    send(how, ...event);
    document.hidden = false;
    said(["grab", "played", "drag", "drop"], `${how} ends it`);
    assert.ok(!it.held && !classes.has("is-held"));
    send("pointerup", 90, 50); said([], "and nothing comes after");
  }
  const finger = { pointerType: "touch" };
  send("pointerdown", 50, 50, finger); send("pointermove", 55, 80, finger); send("pointercancel", 55, 80, finger);
  said([], "a finger that scrolls does not play");
  send("pointerdown", 50, 50, finger); send("pointermove", 70, 55, finger); send("pointerup", 70, 55, finger);
  said(["grab", "played", "drag", "drop"], "one that goes sideways does");
  still = true;
  throwIt(); send("pointerup", 75, 50);
  said([], "with reduced motion nothing can be dragged");
  assert.deepEqual(speedOf([{ x: 0, y: 0, at: 0 }, { x: 10, y: -5, at: 50 }], 60), { x: 200, y: -100 });
}

console.log("play ok");
