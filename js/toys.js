// How the three pictures in the bands move, each the way the real thing would. A
// toy holds the state of one picture and no pixels: js/play.js gives it a hand,
// js/landing.js the scroll and the time, and js/pictures.js draws its `pose`. The basket
// has a file of its own.
// Places are in the drawing's own box of 100, seconds are seconds.
import { makeBasket } from "./basket.js";
import { BUNCH, FRAME, HUBS, WHEEL } from "./pictures.js";

const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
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
const ROOM = 14.6, ROOM2 = ROOM * ROOM, PRESS = 1500;   // grapes nearer than this press each other away
const GRIP = 1500, FASTEST = 420;
const PLUCK = 17.5, FALL = 340;    // pull further than PLUCK from home to pluck a grape; gravity when dropped
const SEEN = 0.2;                  // moving less than this changes no dot one could see
const LEAF = 3, FIRST = 4;         // the leaf's tip, and the first grape, in BUNCH

export function makeGrapes() {
  const rest = BUNCH.map(([x, y]) => ({ x, y }));
  const nodes = rest.map(({ x, y }) => ({ x, y, vx: 0, vy: 0, free: false, gone: false }));
  const pairs = [];
  for (let a = 0; a < rest.length; a++) for (let b = a + 1; b < rest.length; b++) {
    const long = Math.hypot(rest[a].x - rest[b].x, rest[a].y - rest[b].y);
    const stem = b <= LEAF, spoke = a === 2 && b < FIRST + 5; // the top row hangs from the stem's end
    if (stem || spoke) pairs.push({ a, b, long, k: STEM });
    else if (a >= FIRST) pairs.push(long < REACH ? { a, b, long, k: NET } : { a, b, long: ROOM, k: 0 });
  }
  let held = null, awake = false, free = 0, stamp = 0;
  let shown = nodes.map(({ x, y, free: f, gone }) => ({ x, y, free: f, gone })); // how it hung when `stamp` last changed
  const kick = (from, how) => {
    for (let i = 1; i < nodes.length; i++) {
      if (nodes[i].free || nodes[i].gone) continue;
      how(nodes[i], i, Math.exp(-((rest[i].x - from.x) ** 2 + (rest[i].y - from.y) ** 2) / 700));
    }
    free = 0; awake = true;
  };

  const tick = evenly((h) => {
    // Grapes shaken past each other could lock there. Left alone for a while the net
    // lets go, and each one drifts home.
    free = held ? 0 : free + h;
    const firm = clamp((7 - free) / 3, 0, 1);
    for (let i = 0; i < pairs.length; i++) {
      const pair = pairs[i], a = pair.a, k = pair.k, long = pair.long;
      const p = nodes[a], q = nodes[pair.b];
      if (p.free || p.gone || q.free || q.gone) continue;
      const dx = q.x - p.x, dy = q.y - p.y, d2 = dx * dx + dy * dy;
      if (!k && d2 >= ROOM2) continue;
      const far = Math.sqrt(d2) || 0.01;
      const ux = dx / far, uy = dy / far, close = Math.min(ROOM, long);
      let pull = firm * k * (far - long) + (k ? RUB * ((q.vx - p.vx) * ux + (q.vy - p.vy) * uy) : 0);
      if (a >= FIRST && far < close) pull += firm * PRESS * (far - close);
      const v = pull * h / 2;
      p.vx += v * ux; p.vy += v * uy; q.vx -= v * ux; q.vy -= v * uy;
    }
    let most = 0;
    nodes[0].x = rest[0].x; nodes[0].y = rest[0].y; nodes[0].vx = 0; nodes[0].vy = 0; // the peg
    for (let i = 1; i < nodes.length; i++) {
      const n = nodes[i];
      if (n.gone) continue;
      if (n.free) {
        if (held && held.i === i) {
          n.vx += h * (GRIP * (held.x - n.x) - 60 * n.vx);
          n.vy += h * (GRIP * (held.y - n.y) - 60 * n.vy);
        } else {
          n.vy += h * FALL;
          n.vx *= Math.exp(-0.4 * h);
        }
        const v = Math.sqrt(n.vx * n.vx + n.vy * n.vy), slow = v > FASTEST ? FASTEST / v : 1;
        n.x += (n.vx *= slow) * h; n.y += (n.vy *= slow) * h;
        if ((!held || held.i !== i) && (n.y > 118 || n.x < -50 || n.x > 150)) {
          n.gone = true; n.free = false; n.vx = n.vy = 0;
        } else {
          most = 99;
        }
        continue;
      }
      const home = rest[i], back = i === LEAF ? 3 * HOME : HOME;
      n.vx += h * (back * (home.x - n.x) - AIR * n.vx);
      n.vy += h * (back * (home.y - n.y) - AIR * n.vy);
      if (held && held.i === i) {
        held.t += h;
        held.still += h;
        const shiver = held.i >= FIRST && held.tension > 0.65 && held.still < 0.35
          ? Math.sin(held.t * 52) * 0.7 * ((held.tension - 0.65) / 0.35) * (1 - held.still / 0.35)
          : 0;
        n.vx += h * (GRIP * (held.x + shiver - n.x) - 60 * n.vx);
        n.vy += h * (GRIP * (held.y + shiver * 0.6 - n.y) - 60 * n.vy);
      }
      const v = Math.sqrt(n.vx * n.vx + n.vy * n.vy), slow = v > FASTEST ? FASTEST / v : 1;
      n.x += (n.vx *= slow) * h; n.y += (n.vy *= slow) * h;
      const hx = n.x - home.x, hy = n.y - home.y;
      most = Math.max(most, v / 8, Math.sqrt(hx * hx + hy * hy));
    }
    if (!held && most < SEEN) toy.settle();
  }, 1 / 240);

  const toy = {
    nodes,
    get awake() { return awake; },
    /** The grape or leaf under a point. Grapes lie over the leaf, lower ones over higher. */
    hit(p, soft = 0) {
      for (let i = nodes.length - 1; i >= FIRST; i--) {
        if (nodes[i].gone || nodes[i].free) continue;
        if (Math.hypot(nodes[i].x - p.x, nodes[i].y - p.y) < BUNCH[i][2] + 0.8 + 3 * soft) return { i };
      }
      const tip = nodes[LEAF], base = nodes[1], s = clamp(((p.x - base.x) * (tip.x - base.x) + (p.y - base.y) * (tip.y - base.y)) / ((tip.x - base.x) ** 2 + (tip.y - base.y) ** 2), 0, 1);
      return s > 0.15 && Math.hypot(base.x + s * (tip.x - base.x) - p.x, base.y + s * (tip.y - base.y) - p.y) < 4 + 8 * s ? { i: LEAF } : null;
    },
    grab({ i }, p) {
      if (nodes[i].gone || nodes[i].free) return;
      held = { i, dx: nodes[i].x - p.x, dy: nodes[i].y - p.y, x: nodes[i].x, y: nodes[i].y, tension: 0, t: 0, still: 0 };
      awake = true;
    },
    /** Pull gently to swing the bunch; pull a grape further than PLUCK to detach it from the stem. */
    drag(p) {
      if (!held) return;
      const n = nodes[held.i], home = rest[held.i];
      const tx = p.x + held.dx, ty = p.y + held.dy;
      if (held.i >= FIRST && !n.free) {
        const x = tx - home.x, y = ty - home.y, far = Math.hypot(x, y) || 1;
        if (far > PLUCK) {
          n.free = true;
          held.tension = 0;
          // Small opposite recoil on nearby attached grapes when one pops off.
          const ux = x / far, uy = y / far;
          kick(home, (q, _j, near) => { q.vx -= near * 32 * ux; q.vy -= near * 32 * uy; });
        } else {
          held.tension = clamp(far / PLUCK, 0, 1);
          const give = 46 * Math.tanh(far / 60) / far;
          const nx = home.x + x * give, ny = Math.max(12, home.y + y * give);
          if (Math.hypot(nx - held.x, ny - held.y) > 0.05) held.still = 0;
          held.x = nx;
          held.y = ny;
          return;
        }
      }
      if (n.free) {
        held.x = clamp(tx, -40, 140);
        held.y = clamp(ty, -2, 108);
        return;
      }
      const x = tx - home.x, y = ty - home.y, far = Math.hypot(x, y) || 1;
      const give = 18 * Math.tanh(far / 60) / far;
      held.x = home.x + x * give;
      held.y = Math.max(12, home.y + y * give);
    },
    drop(speed = { x: 0, y: 0 }) {
      if (!held) return;
      const n = nodes[held.i];
      held = null;
      if (n.free) {
        n.vx = clamp(speed.x || 0, -360, 360);
        n.vy = clamp(speed.y || 0, -360, 360);
        awake = true;
      }
    },
    push(_part, p) {
      const side = p.x > 50 ? -1 : 1; // away from where it was hit
      kick(p, (n, _i, near) => {
        const dx = n.x - p.x, dy = n.y - p.y, far = Math.hypot(dx, dy) + 4;
        n.vx += near * 150 * (0.75 * side + 0.7 * dx / far);
        n.vy += near * 150 * (0.7 * dy / far - 0.1);
      });
    },
    stir(p) { kick(p, (n, _i, near) => { n.vx += (p.x > 50 ? -26 : 26) * near; }); },
    step(dt) {
      if (awake) tick(dt);
      if (nodes.some((n, i) => n.gone !== shown[i].gone || n.free !== shown[i].free || (!n.gone && Math.hypot(n.x - shown[i].x, n.y - shown[i].y) > SEEN))) {
        shown = nodes.map(({ x, y, free: f, gone }) => ({ x, y, free: f, gone }));
        stamp++;
      }
      return awake;
    },
    settle() {
      if (awake) stamp++;
      nodes.forEach((n, i) => {
        if (n.free || n.gone) { n.gone = true; n.free = false; n.vx = n.vy = 0; }
        else Object.assign(n, rest[i], { vx: 0, vy: 0 });
      });
      shown = nodes.map(({ x, y, free: f, gone }) => ({ x, y, free: f, gone }));
      held = null; free = 0; awake = false;
    },
    pose: () => nodes,
    key: () => stamp, // a bunch held still trembles for long, but shows nothing new
  };
  return toy;
}

makeGrapes.room = 1 / 3; // to swing out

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

/** The bicycle rolls by while its band crosses the window. */
const ROLL = 0.2; // how far, in parts of its width
makeBicycle.scrolled = ({ done, y, view, height, clamp: within }) => ((done ? 0.5 : within((view - y) / (view + height))) - 0.5) * ROLL;

// A toy's `room` is how much wider its canvas is than its box, on the side away from the edge
// of the page. `scrolled` tells where the page stands, as the number its `pose` and `key` take.
export const toys = { basket: makeBasket, farmcore: makeGrapes, importer: makeBicycle };
