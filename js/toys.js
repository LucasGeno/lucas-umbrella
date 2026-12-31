// How the three pictures in the bands move, each the way the real thing would. A
// toy holds the state of one picture and no pixels: js/play.js gives it a hand,
// js/landing.js the scroll and the time, and js/pictures.js draws its `pose`.
// Places are in the drawing's own box of 100, seconds are seconds.
import { BUNCH, FRAME, HUBS, PANES, WHEEL, doorway } from "./pictures.js";

const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const ease = (t, a, b) => {
  const x = clamp((t - a) / (b - a), 0, 1);
  return x * x * (3 - 2 * x);
};
/** Runs `step` in equal small steps however often the screen asks, so a toy moves
 *  the same on every screen. A tab that slept goes on where it was. */
const evenly = (step, h) => {
  let left = 0;
  return (dt) => {
    for (left += clamp(dt || 0, 0, 0.1); left >= h; left -= h) step(h);
  };
};

// ---- grapes: a net of springs, hung from the peg ----
const REACH = 17.7;                // grapes closer than this at rest are neighbours
const NET = 620, STEM = 2600;      // how stiff a link is: between grapes, and in the stem
const RUB = 5;                     // links lose speed along themselves, so jostling dies first
const HOME = 21, AIR = 1.3;        // what brings the bunch back, and what stops it
const ROOM = 14.6, PRESS = 1500;   // grapes nearer than this press each other away
const GRIP = 1500, FASTEST = 420;
const SEEN = 0.2;                  // moving less than this changes no dot one could see
const LEAF = 3, FIRST = 4;         // the leaf's tip, and the first grape, in BUNCH

export function makeGrapes() {
  const rest = BUNCH.map(([x, y]) => ({ x, y }));
  const nodes = rest.map(({ x, y }) => ({ x, y, vx: 0, vy: 0 }));
  const pairs = [];
  for (let a = 0; a < rest.length; a++) for (let b = a + 1; b < rest.length; b++) {
    const long = Math.hypot(rest[a].x - rest[b].x, rest[a].y - rest[b].y);
    const stem = b <= LEAF, spoke = a === 2 && b < FIRST + 5; // the top row hangs from the stem's end
    if (stem || spoke) pairs.push({ a, b, long, k: STEM });
    else if (a >= FIRST) pairs.push(long < REACH ? { a, b, long, k: NET } : { a, b, long: ROOM, k: 0 });
  }
  let held = null, wind = 0, awake = false, free = 0, stamp = 0;
  let shown = rest; // how it hung when `stamp` last changed
  const kick = (from, how) => {
    for (let i = 1; i < nodes.length; i++) how(nodes[i], i, Math.exp(-((rest[i].x - from.x) ** 2 + (rest[i].y - from.y) ** 2) / 700));
    free = 0; awake = true;
  };

  const tick = evenly((h) => {
    // Grapes shaken past each other could lock there. Left alone for a while the net
    // lets go, and each one drifts home.
    free = held || wind ? 0 : free + h;
    const firm = clamp((7 - free) / 3, 0, 1);
    for (const { a, b, long, k } of pairs) {
      const p = nodes[a], q = nodes[b], dx = q.x - p.x, dy = q.y - p.y, far = Math.hypot(dx, dy) || 0.01;
      if (!k && far >= ROOM) continue;
      const ux = dx / far, uy = dy / far, close = Math.min(ROOM, long);
      let pull = firm * k * (far - long) + (k ? RUB * ((q.vx - p.vx) * ux + (q.vy - p.vy) * uy) : 0);
      if (a >= FIRST && far < close) pull += firm * PRESS * (far - close);
      const v = pull * h / 2;
      p.vx += v * ux; p.vy += v * uy; q.vx -= v * ux; q.vy -= v * uy;
    }
    wind = Math.abs(wind) < 0.5 ? 0 : wind * Math.exp(-h * 7);
    let most = Math.abs(wind);
    nodes.forEach((n, i) => {
      if (!i) return void Object.assign(n, { ...rest[0], vx: 0, vy: 0 }); // the peg
      const home = rest[i], deep = home.y / 60, back = i === LEAF ? 3 * HOME : HOME;
      n.vx += h * (back * (home.x - n.x) - AIR * n.vx + wind * deep);
      n.vy += h * (back * (home.y - n.y) - AIR * n.vy + Math.abs(wind) * 0.25 * deep);
      if (held?.i === i) {
        n.vx += h * (GRIP * (held.x - n.x) - 60 * n.vx);
        n.vy += h * (GRIP * (held.y - n.y) - 60 * n.vy);
      }
      const v = Math.hypot(n.vx, n.vy), slow = v > FASTEST ? FASTEST / v : 1;
      n.x += (n.vx *= slow) * h; n.y += (n.vy *= slow) * h;
      most = Math.max(most, v / 8, Math.hypot(n.x - home.x, n.y - home.y));
    });
    if (!held && most < SEEN) toy.settle();
  }, 1 / 240);

  const toy = {
    nodes,
    get awake() { return awake; },
    /** The grape or leaf under a point. Grapes lie over the leaf, lower ones over higher. */
    hit(p, soft = 0) {
      for (let i = nodes.length - 1; i >= FIRST; i--) if (Math.hypot(nodes[i].x - p.x, nodes[i].y - p.y) < BUNCH[i][2] + 0.8 + 3 * soft) return { i };
      const tip = nodes[LEAF], base = nodes[1], s = clamp(((p.x - base.x) * (tip.x - base.x) + (p.y - base.y) * (tip.y - base.y)) / ((tip.x - base.x) ** 2 + (tip.y - base.y) ** 2), 0, 1);
      return s > 0.15 && Math.hypot(base.x + s * (tip.x - base.x) - p.x, base.y + s * (tip.y - base.y) - p.y) < 4 + 8 * s ? { i: LEAF } : null;
    },
    grab({ i }, p) {
      held = { i, dx: nodes[i].x - p.x, dy: nodes[i].y - p.y, x: nodes[i].x, y: nodes[i].y };
      awake = true;
    },
    /** The stem gives less the further you pull, so nothing tears. */
    drag(p) {
      if (!held) return;
      const home = rest[held.i], x = p.x + held.dx - home.x, y = p.y + held.dy - home.y;
      const far = Math.hypot(x, y) || 1, give = (held.i === LEAF ? 18 : 46) * Math.tanh(far / 60) / far;
      held.x = home.x + x * give;
      held.y = Math.max(12, home.y + y * give);
    },
    drop() { held = null; },
    push(_part, p) {
      const side = p.x > 50 ? -1 : 1; // away from where it was hit
      kick(p, (n, _i, near) => {
        const dx = n.x - p.x, dy = n.y - p.y, far = Math.hypot(dx, dy) + 4;
        n.vx += near * 150 * (0.75 * side + 0.7 * dx / far);
        n.vy += near * 150 * (0.7 * dy / far - 0.1);
      });
    },
    stir(p) { kick(p, (n, _i, near) => { n.vx += (p.x > 50 ? -26 : 26) * near; }); },
    /** The page went `px` further: the bunch is dragged along and swings after it. */
    scroll(px) {
      wind = clamp(wind + px * 1.1, -260, 260);
      if (Math.abs(wind) > 2) awake = true;
    },
    step(dt) {
      if (awake) tick(dt);
      if (nodes.some((n, i) => Math.hypot(n.x - shown[i].x, n.y - shown[i].y) > SEEN)) {
        shown = nodes.map(({ x, y }) => ({ x, y }));
        stamp++;
      }
      return awake;
    },
    settle() {
      if (awake) stamp++;
      shown = rest;
      nodes.forEach((n, i) => Object.assign(n, rest[i], { vx: 0, vy: 0 }));
      held = null; wind = free = 0; awake = false;
    },
    pose: () => nodes,
    key: () => stamp, // a bunch held still trembles for long, but shows nothing new
  };
  return toy;
}

// ---- the bicycle: `x` is how far it stands from its place, in widths of the picture ----
const UNITS = 108, ROUND = WHEEL / UNITS; // a wheel's radius, in widths
const RIDE = 0.8, TOP = 3.4, BRAKE = 4.4; // from this speed on it rides off; the most it does; the hardest it brakes

export function makeBicycle() {
  let x = 0, v = 0, goal = 0, held = null, awake = false;
  const wheels = HUBS.map(() => ({ turn: 0, spin: 0 }));
  const roll = (dx) => { x += dx; for (const w of wheels) w.turn += dx / ROUND; };
  const ride = (speed) => {
    v = clamp(speed, -TOP, TOP);
    awake = true;
    goal = 0;
    x -= toy.lap * Math.round(x / toy.lap); // home is the nearest way round, and always ahead of a ride
    if (Math.abs(v) < RIDE) return;
    // Off one side, back from the other, and to a stop at its place: as many rounds as the speed is good for.
    do goal += Math.sign(v) * toy.lap; while (v * v / (2 * Math.abs(goal - x)) > BRAKE);
  };
  const tick = evenly((h) => {
    if (held?.wheel === undefined && held) v = 0; // the hand has it
    else if (goal) {
      const left = Math.abs(goal - x);
      v -= Math.sign(v) * h * v * v / (2 * Math.max(left, 1e-4));
      const dx = v * h;
      if (left < 0.0015 || Math.abs(v) < 0.004 || Math.abs(dx) >= left) { roll(goal - x); x = v = goal = 0; }
      else roll(dx);
    } else if (x || v) { // it stands in a slight dip, and rolls back into it
      v += h * (-5 * x - 3.4 * v);
      roll(v * h);
      if (Math.abs(x) < 0.0008 && Math.abs(v) < 0.004) x = v = 0;
    }
    for (const [i, w] of wheels.entries()) {
      if (held?.wheel === i) continue;
      w.turn += w.spin * h;
      w.spin *= Math.exp(-0.4 * h);
      w.spin -= Math.sign(w.spin) * Math.min(Math.abs(w.spin), 0.4 * h); // the bearing stops it in the end
    }
    awake = !!(held || x || v || wheels.some((w) => w.spin));
  }, 1 / 240);

  // Where a point is on the bicycle itself, wherever that has rolled to.
  const local = (p) => ({ x: p.x - toy.shift(toy.base) * UNITS, y: p.y });
  const toLine = (p, [ax, ay], [bx, by]) => {
    const s = clamp(((p.x - ax) * (bx - ax) + (p.y - ay) * (by - ay)) / ((bx - ax) ** 2 + (by - ay) ** 2), 0, 1);
    return Math.hypot(ax + s * (bx - ax) - p.x, ay + s * (by - ay) - p.y);
  };
  const toy = {
    lap: 2, left: 0, base: 0, // the way round, the picture's place in the band, and what the scroll adds (js/landing.js)
    get awake() { return awake; },
    get away() { return !!(x || goal); },
    /** The band has another width. A ride goes on in it, as many rounds as before. */
    fit(lap, left) {
      if (goal) { x *= lap / toy.lap; goal *= lap / toy.lap; }
      Object.assign(toy, { lap, left });
    },
    hit(p, soft = 0) {
      const q = local(p);
      if (FRAME.some((tube) => tube.some((end, i) => i && toLine(q, tube[i - 1], end) < 3 + 3 * soft))) return { bike: true };
      const wheel = HUBS.findIndex(([hx, hy]) => Math.hypot(q.x - hx, q.y - hy) < WHEEL + 2.5 + 2 * soft);
      return wheel < 0 ? null : { wheel };
    },
    grab({ wheel }, p) {
      held = wheel === undefined ? { from: p.x / UNITS - x } : { wheel, last: local(p) };
      if (wheel === undefined) v = goal = 0;
      else wheels[wheel].spin = 0;
      awake = true;
    },
    drag(p) {
      if (!held) return;
      if (held.wheel === undefined) return roll(p.x / UNITS - held.from - x);
      const q = local(p), hub = HUBS[held.wheel], ax = held.last.x - hub[0], ay = held.last.y - hub[1], bx = q.x - hub[0], by = q.y - hub[1];
      const turn = Math.atan2(ax * by - ay * bx, ax * bx + ay * by);
      wheels[held.wheel].turn += turn * Math.min(1, Math.hypot(bx, by) / 6); // at the hub a hand has no hold
      held.last = q;
    },
    drop(speed) {
      if (!held) return;
      const { wheel, last } = held;
      held = null;
      if (wheel !== undefined) {
        const rx = last.x - HUBS[wheel][0], ry = last.y - HUBS[wheel][1];
        wheels[wheel].spin = clamp((rx * speed.y - ry * speed.x) / Math.max(60, rx * rx + ry * ry), -26, 26);
        return;
      }
      ride(speed.x / UNITS);
    },
    /** A push on its way helps it along, the way it rides. */
    push() {
      const dir = goal < 0 ? -1 : 1;
      ride(dir * Math.max(1.5, dir * v + 0.7));
    },
    stir() { wheels[0].spin += 1.6; awake = true; },
    step(dt) { if (awake) tick(dt); return awake; },
    settle() { x = v = goal = 0; held = null; awake = false; for (const w of wheels) w.spin = 0; },
    /** How far to move the picture, in its widths: past one side of the band it is at the other. */
    shift: (base) => {
      const way = toy.left + 1 + x + base;
      return way - toy.lap * Math.floor(way / toy.lap) - toy.left - 1;
    },
    pose: (base) => wheels.map((w) => ({
      turn: w.turn + base / ROUND,
      // Prints come 24 a second: faster than this, spokes would seem to turn back.
      blur: clamp((Math.abs(w.spin + (goal || x ? v / ROUND : 0)) - 4) / 3, 0, 1),
    })),
    key: (base) => toy.pose(base).map((w) => `${w.turn.toFixed(2)} ${w.blur.toFixed(1)}`).join(),
  };
  return toy;
}

// ---- the house: scrolling opens it, until somebody sets a part of it ----
const LIGHT = 0.14;                 // s a lamp takes to come on
const OPENS = { door: [0.27, 0.95], up: [0.09, 0.22], side: [0.22, 0.36] }; // when, while scrolling

export function makeHouse() {
  const parts = Object.fromEntries(Object.keys(OPENS).map((name) => [name, { at: 0, aim: 0, v: 0, own: false }]));
  const { door } = parts;
  let awake = false;
  const tick = evenly((h) => {
    awake = false;
    for (const part of Object.values(parts)) {
      if (part === door) {
        part.v += h * (75 * (part.aim - part.at) - 9 * part.v);
        part.at += part.v * h;
        if (part.at < 0) { part.at = 0; part.v *= -0.3; } // it knocks against its frame
        if (Math.abs(part.aim - part.at) < 0.002 && Math.abs(part.v) < 0.02) { part.at = part.aim; part.v = 0; }
      } else part.at += clamp(part.aim - part.at, -h / LIGHT, h / LIGHT);
      awake ||= part.at !== part.aim || !!part.v;
    }
  }, 1 / 240);
  const inside = (p, [x, y, w, h], room) => p.x > x - room && p.x < x + w + room && p.y > y - room && p.y < y + h + room;
  return {
    parts,
    get awake() { return awake; },
    hit(p, soft = 0) {
      const { x, near } = doorway(door.at), left = Math.min(38, x), right = Math.max(60, x);
      if (inside(p, [left, 54 - near, right - left, 45 + near], soft)) return { name: "door" };
      const name = Object.keys(PANES).find((n) => inside(p, PANES[n], 1 + 3 * soft));
      return name ? { name } : null;
    },
    push({ name }, _p, still) {
      const part = parts[name];
      part.aim = part.aim > 0.5 ? 0 : 1;
      part.own = awake = true;
      if (still) this.settle();
    },
    stir() { door.v += door.at > 0.5 ? -1.6 : 1.6; awake = true; },
    step(dt) { if (awake) tick(dt); return awake; },
    settle() { for (const part of Object.values(parts)) { part.at = part.aim; part.v = 0; } awake = false; },
    /** `t` is how far scrolling has come. It moves every part that nobody has set. */
    pose(t) {
      for (const [name, part] of Object.entries(parts)) if (!part.own) {
        const aim = ease(t, ...OPENS[name]);
        part.at = Math.max(0, part.at + aim - part.aim);
        part.aim = aim;
      }
      return { door: door.at, up: parts.up.at, side: parts.side.at };
    },
    key(t) { return Object.values(this.pose(t)).map((v) => v.toFixed(3)).join(); },
  };
}

export const toys = { farmcore: makeGrapes, importer: makeBicycle, aslocals: makeHouse };
