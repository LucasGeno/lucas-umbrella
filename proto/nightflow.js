// NightFlow: a night train seen from the side, an engine and two sleeping coaches. It heads
// left, and runs on past the right edge of the band.
const TAU = Math.PI * 2;
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));

// Its measures are shared, so a hand feels what it sees. A car has its place at rest, its
// length and its axles; a coach also the left edges of its windows.
const RAIL = 91.6, WHEEL = 5, AXLE = RAIL - WHEEL;
const ROOF = 40, SILL = 80.4;                // the top and the bottom of a body
const PANE = { y: 49, w: 11, h: 16.4 };   // a window
const CAB = [11.4, 46.4, 8, 9], LAMP = [4.8, 71, 2.9];
const ARM = [[29, ROOF - 2], [18, ROOF - 7.5], [30, ROOF - 13]]; // takes its power from the wire
const COACH = { long: 81, axles: [7, 18.5, 62.5, 74], panes: [4, 19.4, 34.8, 50.2, 65.6] };
const BLINDS = [0, 0.45, 0, 0, 0.45]; // how far down each one is, in parts of the window
const CARS = [
  { x: -2, long: 46, axles: [6, 17.4, 28.6, 40], panes: [] },
  { x: 49, ...COACH },
  { x: 135, ...COACH },
];
const GAP = 5;                              // between two cars at rest
const LEFT = -50;                           // where the canvas ends: ROOM, in the drawing's units
const LIGHTS = ["cab", "lamp", ...CARS.flatMap(({ panes }, i) => panes.map((_, k) => `${i}.${k}`))];
export const REST = { at: [0, 0, 0], roll: 0, blur: 0, on: Object.fromEntries(LIGHTS.map((n) => [n, 1])) };

const ink = (g, amount) => { g.fillStyle = g.strokeStyle = `rgb(0 0 0 / ${amount})`; };
const bare = (g, draw) => {
  g.save();
  g.globalCompositeOperation = "destination-out";
  ink(g, 1);
  draw();
  g.restore();
};
const box = (g, x, y, w, h, r = 0) => { g.beginPath(); g.roundRect(x, y, w, h, r); g.fill(); };
const disc = (g, x, y, r) => { g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); };
const line = (g, width, points) => {
  g.lineWidth = width;
  g.beginPath();
  points.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
  g.stroke();
};
/** Ink that changes from one place to another. */
const fade = (g, from, to, stops) => {
  const f = g.createLinearGradient(...from, ...to);
  for (const [at, amount] of stops) f.addColorStop(at, `rgb(0 0 0 / ${amount})`);
  g.fillStyle = f;
};

/** What the wheels hang in, and the wheels, each with one hole that shows it turn and becomes a ring at speed. */
function wheels(g, axles, turn, blur, lit) {
  ink(g, lit ? 0.42 : 0.7);
  for (let i = 0; i < axles.length; i += 2) box(g, axles[i], SILL + 1.6, axles[i + 1] - axles[i], 4.4, 1);
  for (const x of axles) {
    bare(g, () => disc(g, x, AXLE, WHEEL + 1.1));
    ink(g, 1);
    disc(g, x, AXLE, WHEEL);
    g.save();
    g.globalCompositeOperation = "destination-out";
    ink(g, 1 - blur);
    disc(g, x + 2.1 * Math.cos(turn), AXLE + 2.1 * Math.sin(turn), 1.55);
    ink(g, 0.5 * blur);
    g.lineWidth = 1.8;
    g.beginPath(); g.arc(x, AXLE, 2.3, 0, TAU); g.stroke();
    g.restore();
  }
}

/** A window with its blind some way down, as people sleep there. */
function berth(g, x, blind, on, lit) {
  const { y, w, h } = PANE, down = blind * h;
  bare(g, () => box(g, x - 1.2, y - 1.2, w + 2.4, h + 2.4, 2.4));
  ink(g, lit ? 0.1 + 0.9 * on : 1 - on);
  box(g, x, y, w, h, 1.4);
  if (!down) return;
  bare(g, () => g.fillRect(x, y, w, down + 1.3));
  ink(g, lit ? 0.14 + 0.3 * on : 1 - 0.55 * on);
  box(g, x, y, w, down, [1.4, 1.4, 0, 0]);
}

function coach(g, car, i, on, lit) {
  const { long, panes } = car;
  ink(g, lit ? 0.6 : 1);
  g.fill(new Path2D(`M1 ${ROOF + 5}Q1 ${ROOF} 7 ${ROOF}H${long - 7}Q${long - 1} ${ROOF} ${long - 1} ${ROOF + 5}Z`));
  fade(g, [0, ROOF + 6], [0, SILL], lit ? [[0, 0.36], [1, 0.16]] : [[0, 0.62], [1, 0.95]]);
  box(g, 0, ROOF + 6.2, long, SILL - ROOF - 6.2, 1);
  ink(g, lit ? 0.75 : 0);
  if (!lit) bare(g, () => g.fillRect(0, 69, long, 2)); else g.fillRect(0, 69, long, 2);
  panes.forEach((x, k) => berth(g, x, BLINDS[k], on[`${i}.${k}`], lit));
  ink(g, lit ? 0.25 : 0.8);
  box(g, 34, SILL + 1.6, 16, 6, 1);
}

function engine(g, { long }, on, lit) {
  g.lineJoin = g.lineCap = "round";
  ink(g, 1);
  line(g, 1.9, ARM);
  line(g, 2.3, [[23, ROOF - 13.6], [37, ROOF - 13.6]]);
  box(g, 22, ROOF - 2.6, 16, 2.6, 0.6);
  const body = new Path2D(`M13 ${ROOF}H${long - 1}Q${long} ${ROOF} ${long} ${ROOF + 1}V${SILL}H2Q0 ${SILL} 0 ${SILL - 2}V68Q0 64 1.4 61L9 43Q10.4 ${ROOF} 13 ${ROOF}Z`);
  fade(g, [0, ROOF], [0, SILL], lit ? [[0, 0.72], [0.45, 0.46], [1, 0.24]] : [[0, 0.6], [1, 1]]);
  g.fill(body);
  ink(g, 1);
  if (lit) g.fillRect(0.4, 69, long - 0.4, 2); else bare(g, () => g.fillRect(10, 69, long - 10, 2));
  const [x, y, w, h] = CAB, glass = new Path2D(`M${x} ${y}H${x + w}V${y + h}H${x - 4.6}Z`);
  bare(g, () => { g.lineWidth = 2.4; g.stroke(glass); g.fill(glass); });
  ink(g, lit ? 0.08 + 0.92 * on.cab : 1 - on.cab);
  g.fill(glass);
  bare(g, () => { for (const top of [48, 52.4, 56.8, 61.2]) box(g, 26, top, 14, 1.7); });
  const [lx, ly, r] = LAMP;
  bare(g, () => disc(g, lx, ly, r + 1.4));
  ink(g, lit ? 0.1 + 0.9 * on.lamp : 1 - on.lamp);
  disc(g, lx, ly, r);
}

export const draw = (g, lit, { at, roll, blur, on } = REST) => {
  const spots = CARS.map(({ x }, i) => x + at[i] + roll);
  fade(g, [LEFT, 0], [10, 0], [[0, 0], [1, lit ? 0.9 : 1]]);
  g.fillRect(LEFT, RAIL + 0.9, 160 - LEFT, 3);
  // The lamp lights the way ahead, as far as there is paper.
  const nose = spots[0] + 1, reach = Math.max(LEFT + 1, nose - 13);
  if (lit && on.lamp > 0.02 && nose > reach) {
    const [, y] = LAMP;
    fade(g, [nose, 0], [reach, 0], [[0, 0.6 * on.lamp], [0.4, 0.27 * on.lamp], [0.7, 0.08 * on.lamp], [0.86, 0]]);
    g.fill(new Path2D(`M${nose + 3} ${y - 2}L${reach} ${y + 5}V${RAIL - 1}H${reach + 10}L${nose + 3} ${y + 2}Z`));
  }
  CARS.forEach((car, i) => {
    if (spots[i] > 106 || spots[i] + car.long < LEFT) return;
    if (i) { // the bellows and the coupling to the car ahead
      const from = spots[i - 1] + CARS[i - 1].long, wide = spots[i] - from;
      ink(g, lit ? 0.16 : 0.5);
      if (i > 1) g.fillRect(from, 48, wide, 26);
      ink(g, 1);
      g.fillRect(from, 74.4, wide, 2.4);
    }
    g.save();
    g.translate(spots[i], 0);
    if (i) coach(g, car, i, on, lit); else engine(g, car, on, lit);
    wheels(g, car.axles, (at[i] + roll) / WHEEL, blur, lit);
    g.restore();
  });
};

// ---- how it moves: heavy cars, joined by springs with a little slack ----
const HOME = 6, DRAG = 2.4;         // the track dips here, so it rolls back; and what slows it
const SLACK = 1, STIFF = 190, RUB = 7; // a coupling: free at first, then a spring, which loses speed
const GRIP = 700, FASTEST = 170;
const NEAR = 3.9, FAR = 5;          // how far a gap can close, and open
const LIGHT = 0.14;                 // s a lamp takes to come on
const ROLL = 40;                    // how far it travels while the band crosses the window
const LIT = [0.1, 0.2, 0.27, 0.36, 0.44]; // when a coach's windows light up on the way

export function make() {
  const cars = CARS.map(() => ({ x: 0, v: 0 }));
  const lamps = Object.fromEntries(LIGHTS.map((n) => [n, { at: 1, aim: 1, own: false }]));
  let held = null, awake = false, left = 0, roll = 0, over = false;
  const calm = () => !!globalThis.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

  const tick = (h) => {
    let busy = false;
    for (const l of Object.values(lamps)) if (l.at !== l.aim) { l.at += clamp(l.aim - l.at, -h / LIGHT, h / LIGHT); busy = true; }
    if (!held && cars.every(({ x, v }) => !x && !v)) { awake = busy; return; }
    for (let i = 1; i < cars.length; i++) {
      const a = cars[i - 1], b = cars[i], s = b.x - a.x, over = s - clamp(s, -SLACK, SLACK);
      const pull = STIFF * over * (1 + over * over / 8) + (over ? RUB * (b.v - a.v) : 0);
      a.v += pull * h; b.v -= pull * h;
    }
    cars.forEach((c, i) => {
      c.v -= h * (HOME * c.x + DRAG * c.v);
      if (held?.i === i) c.v += h * (GRIP * (held.x - c.x) - 45 * c.v);
      c.v = clamp(c.v, -FASTEST, FASTEST);
      c.x += c.v * h;
    });
    for (let i = 1; i < cars.length; i++) { // buffers and hooks give no further, and knock
      const a = cars[i - 1], b = cars[i], s = b.x - a.x, off = s - clamp(s, -NEAR, FAR);
      if (!off) continue;
      a.x += off / 2; b.x -= off / 2;
      if ((b.v - a.v) * off > 0) { const v = (a.v + b.v) / 2, back = 0.15 * (b.v - a.v); a.v = v + back; b.v = v - back; }
    }
    if (!held && cars.every(({ x, v }) => Math.abs(x) < 0.08 && Math.abs(v) < 0.4)) for (const c of cars) c.x = c.v = 0;
    awake = true;
  };
  const within = (p, x, y, w, h, room) => p.x > x - room && p.x < x + w + room && p.y > y - room && p.y < y + h + room;

  const toy = {
    cars, lamps,
    get awake() { return awake; },
    /** No dent under a mouse that is on a light, or while the train is out of its place. */
    get away() { return over || cars.some(({ x }) => Math.abs(x) > 1); },
    hit(p, soft = 0) {
      over = false;
      for (const [i, { x, long, axles, panes }] of CARS.entries()) {
        const q = { x: p.x - x - cars[i].x - roll, y: p.y };
        if (q.x < -5 || q.x > long + GAP) continue;
        let light = null;
        if (!i && within(q, CAB[0] - 3, CAB[1], CAB[2] + 3, CAB[3], 1 + 2 * soft)) light = "cab";
        else if (!i && Math.hypot(q.x - LAMP[0], q.y - LAMP[1]) < LAMP[2] + 1.5 + 3 * soft) light = "lamp";
        else {
          const k = panes.findIndex((left) => within(q, left, PANE.y, PANE.w, PANE.h, 1 + soft));
          if (k >= 0) light = `${i}.${k}`;
        }
        if (light) { over = true; return { i, light }; }
        if (calm()) continue; // then only the lights answer
        const slope = i ? 0 : clamp((64 - q.y) * 0.38, 0, 10);
        if (within(q, slope, ROOF, long - slope, SILL - ROOF, 1.5 * soft)
          || (q.y >= SILL && q.y < RAIL && axles.some((a) => Math.hypot(q.x - a, q.y - AXLE) < WHEEL + 1 + 2 * soft))
          || (!i && within(q, 17, ROOF - 19, 17, 19, soft))) return { i };
      }
      return null;
    },
    /** With reduced motion there is nothing to grab, and a light is a plain switch. */
    get grab() { return calm() ? undefined : grab; },
    /** The further from its place, the harder it is to pull. */
    drag(p) {
      if (!held) return;
      const far = held.start + p.x - held.from, most = far < 0 ? 36 : 52;
      held.x = most * Math.tanh(far / most);
    },
    drop(speed = { x: 0 }) {
      if (!held) return;
      cars[held.i].v = clamp(0.5 * cars[held.i].v + speed.x, -FASTEST, FASTEST);
      held = null;
      awake = true;
    },
    /** A light is switched. A car is shoved, and knocks against the next. */
    push({ i, light }, _p, still) {
      if (light) {
        const l = lamps[light];
        l.aim = l.aim > 0.5 ? 0 : 1;
        l.own = true;
      } else if (!still) cars[i].v += i ? -95 : 95;
      awake = true;
      if (still) toy.settle();
    },
    stir() { cars[0].v += 17; awake = true; },
    /** The engine feels the page go by, and its coaches follow. */
    scroll(px) {
      if (held) return;
      cars[0].v = clamp(cars[0].v - 0.14 * px, -34, 34);
      awake = true;
    },
    step(dt) {
      if (!awake) return false;
      for (left += clamp(dt || 0, 0, 0.1); left >= 1 / 240; left -= 1 / 240) tick(1 / 240);
      return awake;
    },
    settle() {
      for (const c of cars) c.x = c.v = 0;
      for (const l of Object.values(lamps)) l.at = l.aim;
      held = null; left = 0; awake = false;
    },
    /** `t` is how far the band has come through the window: it rolls the train by, and
     *  lights the windows nobody has switched, one after another. */
    pose(t) {
      roll = (0.5 - t) * ROLL;
      const on = {};
      for (const [name, l] of Object.entries(lamps)) {
        const k = name.split(".")[1];
        if (!l.own) l.at = l.aim = k === undefined ? 1 : clamp((t - LIT[k]) / 0.03, 0, 1);
        on[name] = l.at;
      }
      return { at: cars.map(({ x }) => x), roll, blur: clamp((Math.max(...cars.map(({ v }) => Math.abs(v))) - 60) / 70, 0, 1), on };
    },
    key(t) {
      const { at, roll, blur, on } = toy.pose(t);
      return [...at, roll, blur, ...Object.values(on)].map((v) => v.toFixed(1)).join();
    },
  };
  function grab({ i }, p) {
    held = { i, from: p.x, start: cars[i].x, x: cars[i].x };
    awake = true;
  }
  return toy;
}
make.room = (-LEFT - 4) / 108;
make.t = ({ done, y, view, height, clamp }) => (done ? 0.5 : clamp((view - y) / (view + height)));
