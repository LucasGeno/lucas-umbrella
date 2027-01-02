// The purchase-order autopilot: an order basket that fills itself with bicycle parts. Scrolling
// lets them fall in one by one and lifts them out again; a hand shakes the basket, pulls a part
// out and tosses it. Every part has its own place in the heap and always finds it again.
// The drawing and its toy are in one file because they share nearly every measure.
const TAU = Math.PI * 2;
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const ink = (g, amount) => { g.fillStyle = g.strokeStyle = `rgb(0 0 0 / ${amount})`; };
const erase = (g, draw) => {
  g.save();
  g.globalCompositeOperation = "destination-out";
  g.fillStyle = g.strokeStyle = "#000";
  draw();
  g.restore();
};
const GAP = 1.3;
/** A shape with a bare edge around it, so it stands clear of what lies behind. */
const clear = (g, path) => erase(g, () => { g.lineWidth = 2 * GAP; g.lineJoin = "round"; g.stroke(path); g.fill(path); });

// ---- the parts, each drawn around its own middle ----
const circle = (r, x = 0, y = 0) => { const p = new Path2D(); p.arc(x, y, r, 0, TAU); return p; };
const ringPath = () => {
  const p = new Path2D(), teeth = 14;
  for (let i = 0; i < teeth * 4; i++) {
    const a = ((i - 0.5) / (teeth * 4)) * TAU, r = i % 4 < 2 ? 14.6 : 11.9;
    p.lineTo(r * Math.cos(a), r * Math.sin(a));
  }
  p.closePath();
  return p;
};
const roundBox = (x, y, w, h, r) => { const p = new Path2D(); p.roundRect(x, y, w, h, r); return p; };
let shapes = null; // made when first drawn, so the toy also runs where there is no canvas
const paths = () => shapes ??= {
  tyre: circle(23), rim: circle(18.4), ring: ringPath(),
  bottle: new Path2D("M-7.5-9C-7.5-13-4.5-14-4-15H4C4.5-14 7.5-13 7.5-9V20Q7.5 23 4.5 23H-4.5Q-7.5 23-7.5 20Z"),
  cap: roundBox(-5, -20.5, 10, 4.6, 1.2), spout: roundBox(-2.4, -25, 4.8, 5.5, 1.4),
  saddle: new Path2D("M-21-12.5C-15-13.6-6-11.6 2-12.4 10-13.2 15-18.4 21-18.6 25-18.6 25.4-14 22.6-11.4 18-7.2 11-5.6 3-6.2-6-6.8-14-7.4-20.5-7.4-24-7.4-24.4-12-21-12.5Z"),
  post: roundBox(4.6, -1.4, 5.6, 30, 1), rails: new Path2D("M-11-6C-8-1.6-4-1.4 0-1.4H9C13-1.4 15-4 17-8"),
};
const PARTS = {
  wheel(g) {
    const { tyre, rim } = paths();
    clear(g, tyre);
    ink(g, 1); g.fill(tyre);
    erase(g, () => g.fill(rim));
    ink(g, 0.5); g.lineWidth = 1.3; g.beginPath();
    for (let a = 0; a < 6; a++) {
      const c = 18.6 * Math.cos(a * TAU / 12), s = 18.6 * Math.sin(a * TAU / 12);
      g.moveTo(-c, -s); g.lineTo(c, s);
    }
    g.stroke();
    ink(g, 1); g.fill(circle(3.4));
  },
  ring(g) {
    const { ring } = paths();
    clear(g, ring);
    ink(g, 1); g.fill(ring);
    erase(g, () => {
      g.fill(circle(3));
      for (let i = 0; i < 5; i++) g.fill(circle(2.5, 7.2 * Math.cos(i * TAU / 5 - TAU / 4), 7.2 * Math.sin(i * TAU / 5 - TAU / 4)));
    });
  },
  bottle(g, lit) {
    const { bottle, cap, spout } = paths();
    for (const p of [spout, cap, bottle]) clear(g, p);
    ink(g, 1); g.fill(spout); g.fill(cap);
    const light = g.createLinearGradient(-7.5, 0, 7.5, 0);
    for (const [at, much] of lit ? [[0, 0.75], [0.3, 1], [0.62, 0.62], [1, 0.3]] : [[0, 0.6], [0.28, 0.24], [0.62, 0.7], [1, 1]]) light.addColorStop(at, `rgb(0 0 0 / ${much})`);
    g.fillStyle = light; g.fill(bottle);
    erase(g, () => g.fillRect(-9, 11.5, 18, 2.6));
  },
  saddle(g) {
    const { saddle, post, rails } = paths();
    clear(g, post); clear(g, saddle);
    ink(g, 1); g.lineWidth = 2.2; g.stroke(rails);
    g.fill(post); g.fill(saddle);
  },
};

// Where each part lies in the heap, from the back to the front, and what a hand feels of it:
// `balls` are [x, y, radius] around its middle. `turns` is how often it looks the same going
// round once, and `when` how far the scroll has come when it falls.
const HEAP = [
  { name: "wheel", x: 29, y: 38, a: 0.13, m: 1.6, when: 0.12, turns: 12, balls: [[0, 0, 23]] },
  { name: "saddle", x: 78, y: 45, a: -0.06, m: 0.9, when: 0.84, turns: 1, balls: [[-18, -10, 3], [-5, -9, 3.4], [8, -9, 4], [19, -14, 5], [7.4, 5, 3.5], [7.4, 16, 3.5]] },
  { name: "bottle", x: 57, y: 32, a: 0.04, m: 0.8, when: 0.36, turns: 1, balls: [[0, -17, 5], [0, -5, 7.5], [0, 6, 7.5], [0, 16, 7.5]] },
  { name: "ring", x: 43.5, y: 49, a: 0.1, m: 1, when: 0.6, turns: 1, balls: [[0, 0, 14.4]] },
];
const REACH = [23, 21, 22, 14.6];  // how far each one reaches from its middle
const RIM = 58, FOOT = [50, 100]; // the rim's upper edge, and the point the basket rocks on
const HIGH = -34;                 // from here parts fall in
const ROOM = 1 / 3;               // to toss a part to the left, in parts of the box
const REST = { x: 0, y: 0, tilt: 0, fade: false, parts: HEAP.map(({ x, y, a }) => ({ x, y, a })) };

const HANDLE = "M17 61C2-18 98-18 83 61";
export function drawBasket(g, lit, at = REST) {
  g.save();
  g.lineCap = g.lineJoin = "round";
  const stand = () => {
    g.translate(FOOT[0] + at.x, FOOT[1] + at.y);
    g.rotate(at.tilt);
    g.translate(-FOOT[0], -FOOT[1]);
  };
  g.save(); stand();
  ink(g, 1); g.lineWidth = 4.2; g.stroke(new Path2D(HANDLE));
  g.restore();
  at.parts.forEach((p, i) => {
    if (!p || p.y < -32 || p.y > 135) return;
    g.save();
    // One that was thrown, or falls in, goes and comes softly: the band may go on where the canvas ends.
    if (p.way === "gone" || p.way === "lifted") g.globalAlpha = Math.min(clamp((116 - p.x - REACH[i]) / 14, 0, 1), clamp((p.x - REACH[i] + 100 * ROOM + 14) / 14, 0, 1), clamp((p.y - REACH[i] + 26) / 20, 0, 1));
    g.translate(p.x, p.y); g.rotate(p.a);
    PARTS[HEAP[i].name](g, lit);
    g.restore();
  });
  // Nothing is cut off by the edge of the canvas where the band goes on: its dots run out there.
  if (at.fade) erase(g, () => {
    for (const [from, to, x, y, w, h] of [[100, 104, 99, -5, 7, 115], [-100 * ROOM + 2, -100 * ROOM - 4, -100 * ROOM - 9, -5, 13, 115]]) {
      const out = g.createLinearGradient(from, 0, to, 0);
      out.addColorStop(0, "rgb(0 0 0 / 0)"); out.addColorStop(1, "#000");
      g.fillStyle = out; g.fillRect(x, y, w, h);
    }
    const out = g.createLinearGradient(0, 0.5, 0, -4);
    out.addColorStop(0, "rgb(0 0 0 / 0)"); out.addColorStop(1, "#000");
    g.fillStyle = out; g.fillRect(-100 * ROOM - 9, -9, 130, 10);
  });
  stand();
  // The basket's front, over everything that lies in it.
  const front = new Path2D("M1 58H99V65H95L87 114H13L5 65H1Z");
  clear(g, front);
  ink(g, 1);
  g.fill(roundBox(0, RIM, 100, 7.4, 2.4));
  const side = g.createLinearGradient(6, 0, 94, 0); // round, so lit from the left like the others
  for (const [at, much] of lit ? [[0, 0.5], [0.3, 0.86], [1, 0.3]] : [[0, 0.8], [0.3, 0.5], [1, 1]]) side.addColorStop(at, `rgb(0 0 0 / ${much})`);
  g.fillStyle = side;
  g.fill(new Path2D("M5 66.6H95L87 114H13Z"));
  erase(g, () => {
    g.lineCap = "round"; g.lineWidth = 4.6; g.beginPath();
    for (let i = -3; i <= 3; i++) for (const [a, b] of [[72.5, 82], [89.5, 100]]) {
      const x = (y) => 50 + i * (12.2 - (y - 65) * 0.036);
      g.moveTo(x(a), a); g.lineTo(x(b), b);
    }
    g.stroke();
  });
  g.restore();
}

// ---- how they move ----
const FALL = 330;                  // gravity: a part drops into the basket in about half a second
const BED = 1500, SOFT = 21;       // the heap under a part, and how much of a bounce it swallows
const PRESS = 2600;                // parts nearer than they lie at rest push each other away
const GRIP = 1300, FASTEST = 420;
const SEEN = 0.12;
const WAIT = 0.22;                 // s before a part that was thrown away comes in from above
const MOUTH = [6, 94];

/** Runs `step` in equal small steps however often the screen asks (as in js/toys.js). */
const evenly = (step, h) => {
  let left = 0;
  return (dt) => { for (left += clamp(dt || 0, 0, 0.1); left >= h; left -= h) step(h); };
};
const ballsOf = (p, i) => {
  const c = Math.cos(p.a), s = Math.sin(p.a);
  return HEAP[i].balls.map(([x, y, r]) => ({ x: p.x + c * x - s * y, y: p.y + s * x + c * y, r }));
};
// The inside of the basket's two sides. What leans on them at rest may stay as close as that.
const SIDES = [{ x: 4, y: 60, dx: 8, dy: 52, n: 1 }, { x: 96, y: 60, dx: -8, dy: 52, n: -1 }];
const toSide = (b, w, at) => {
  const s = clamp(((b.x - at - w.x) * w.dx + (b.y - w.y) * w.dy) / (w.dx * w.dx + w.dy * w.dy), 0, 1);
  const x = b.x - at - w.x - s * w.dx, y = b.y - w.y - s * w.dy;
  return { x, y, far: Math.hypot(x, y) || 0.01 };
};
const HOME = HEAP.map((h, i) => ballsOf(h, i));
const NEAR = HEAP.map((_, i) => HEAP.map((_, j) => HOME[i].map((a) => HOME[j].map((b) => Math.min(a.r + b.r, Math.hypot(a.x - b.x, a.y - b.y))))));
const WALL = HOME.map((balls) => balls.map((b) => SIDES.map((w) => Math.min(b.r, toSide(b, w, 0).far))));
// Where a part sinks to when another is taken from beside or under it.
const SAG = HEAP.map((a, i) => HEAP.map((b, j) => {
  const dx = b.x - a.x, dy = b.y - a.y, far = Math.hypot(dx, dy) || 1, much = i === j ? 0 : 3.4 * Math.exp(-far * far / 1500);
  return { x: much * dx / far, y: much * (0.35 + 0.65 * Math.max(0, dy / far)) };
}));

export function makeBasket() {
  // A part is "in" the basket, "held", "gone" (thrown, or on its way back from there),
  // "lifted" out by the scroll, or "out" of the picture.
  const parts = HEAP.map(({ x, y, a }) => ({ x, y, a, vx: 0, vy: 0, va: 0, sx: 0, sy: 0, way: "in", wait: 0, lull: 0, want: true }));
  const basket = { x: 0, y: 0, tilt: 0, vx: 0, vy: 0, vt: 0 };
  let held = null, awake = false, calm = 0, stay = 0, stamp = 0, scroll = 1, shown = null;
  const home = (p, i) => Object.assign(p, { x: HEAP[i].x, y: HEAP[i].y, a: HEAP[i].a, vx: 0, vy: 0, va: 0, sx: 0, sy: 0, wait: 0, lull: 0, way: "in" });
  const away = (p, i) => Object.assign(home(p, i), { y: HIGH - 40, way: "out" });
  const rouse = () => { awake = true; calm = 0; };
  const still = (p, i) => (p.want ? home(p, i) : away(p, i));
  /** Lets a part fall in from above, straight over its place. */
  const send = (p, i, wait) => Object.assign(p, {
    x: HEAP[i].x + (i % 2 ? 3 : -3), y: HIGH, a: HEAP[i].a + (i % 2 ? 0.7 : -0.7), vx: 0, vy: 40, va: i % 2 ? -1.1 : 1.1, wait, way: "gone",
  });
  /** The scroll has come to `t`: parts fall in or are lifted out. A leap back is not shown. */
  const reach = (t) => {
    if (t === scroll) return;
    const leap = t < scroll - 0.5;
    scroll = t;
    parts.forEach((p, i) => {
      const want = t >= HEAP[i].when;
      if (want === p.want) return;
      p.want = want;
      if (!awake || leap) { if (held?.i === i) held = null; still(p, i); return; }
      rouse();
      if (!want) { if (held?.i === i) held = null; if (p.way !== "out") p.way = "lifted"; }
      else if (p.way === "out") send(p, i, 0);
      else p.way = "gone"; // caught on its way out: it falls back from there
    });
  };

  const tick = evenly((h) => {
    calm = held ? 0 : calm + h;
    stay = Math.max(0, stay - h);
    // Parts that got past each other would stay so: left alone they give way and find their places.
    const firm = clamp((1.2 - calm) / 0.6, 0, 1);
    let most = 0;

    // The basket stands on its foot: it can be shaken, and hops back.
    const b = basket, pull = held?.i === undefined ? held : null;
    const ax = pull ? 900 * (pull.x - b.x) - 50 * b.vx : -260 * b.x - 15 * b.vx;
    const ay = pull ? 900 * (pull.y - b.y) - 50 * b.vy : b.y < 0 ? FALL : -900 * b.y - 30 * b.vy;
    b.vx += h * ax; b.vy += h * ay;
    b.vt += h * (-210 * b.tilt - 11 * b.vt - 0.0011 * clamp(ax, -4000, 4000));
    b.x += h * b.vx; b.y += h * b.vy; b.tilt = clamp(b.tilt + h * b.vt, -0.07, 0.07);
    if (!pull && b.y > 0) { b.y = 0; b.vy *= -0.25; if (Math.abs(b.vy) < 6) b.vy = 0; }
    most = Math.max(most, Math.abs(b.x), Math.abs(b.y), Math.abs(b.tilt) * 50, Math.hypot(b.vx, b.vy) / 10, Math.abs(b.vt) * 5);

    parts.forEach((p, i) => {
      if (p.way === "out") return;
      if (p.wait > 0) { p.wait -= h; calm = 0; return; }
      const inside = p.way === "in", rest = HEAP[i];
      // What lies around a part that is missing sinks a little towards the hole.
      let sx = 0, sy = 0;
      if (inside) parts.forEach((q, j) => { if (q.way === "held" || q.way === "gone") { sx += SAG[i][j].x; sy += SAG[i][j].y; } });
      p.sx += (sx - p.sx) * Math.min(1, 9 * h); p.sy += (sy - p.sy) * Math.min(1, 9 * h);
      const hx = rest.x + p.sx + b.x + (FOOT[1] - rest.y) * b.tilt, hy = rest.y + p.sy + b.y + (rest.x - FOOT[0]) * b.tilt;
      if (p.way === "held") {
        p.vx += h * (GRIP * (held.x - p.x) - 58 * p.vx);
        p.vy += h * (GRIP * (held.y - p.y) - 58 * p.vy);
        // It hangs from the hand, and swings behind it.
        p.va += h * (-26 * (p.a - rest.a) - 5 * p.va + 0.05 * clamp(held.x - p.x, -12, 12) * 10);
        calm = 0;
      } else if (p.way === "lifted") {
        p.vy -= h * FALL * 1.3; p.vx *= 1 - 3 * h; p.va += h * 0.6 * (i % 2 ? 1 : -1);
        if (p.y < HIGH) return void away(p, i);
        calm = 0;
      } else {
        const over = p.x > MOUTH[0] + b.x && p.x < MOUTH[1] + b.x, low = p.y > hy - 1;
        p.vy += h * FALL;
        if (p.way === "gone") {
          calm = 0;
          p.lull = over && p.y > 0 && p.y < RIM && Math.abs(p.vy) < 24 ? p.lull + h : 0;
          if (p.lull > 0.2) p.way = "in"; // it came to lie on the others, and slides down between them
          else if (over && p.vy >= 0 && p.y > hy - 16 && p.y < hy + 14) p.way = "in";
          else if (over && p.y < RIM && p.vy > -60) p.vx += h * (26 * (hx - p.x) - 7 * p.vx); // it falls where there is room
          if (p.y > 128 || p.x < -100 * ROOM - 28 || p.x > 130) return void send(p, i, WAIT);
        }
        if (p.way === "in") {
          p.vx += h * ((low ? 210 : 60) * (hx - p.x) - (low ? 15 : 5) * (p.vx - b.vx));
          if (p.y > hy) p.vy += h * (-BED * (p.y - hy) - SOFT * (p.vy - b.vy)) - h * FALL;
          else if (low && Math.abs(p.vy) < 14) p.vy += h * (300 * (hy - p.y) - 18 * p.vy) - h * FALL;
        }
        const round = TAU / rest.turns, goal = rest.a + b.tilt + round * Math.round((p.a - rest.a) / round);
        const k = p.way === "in" ? (low ? 150 : 40) : 3;
        p.va += h * (k * (goal - p.a) - (p.way === "in" ? (low ? 13 : 5) : 0.5) * p.va);
      }
    });

    // Parts bump into each other, and into the sides of the basket.
    const balls = parts.map((p, i) => (p.way === "out" || p.way === "lifted" || p.wait > 0 ? null : ballsOf(p, i)));
    const hit = (p, m, q, nx, ny, push) => {
      p.vx += push * nx / m; p.vy += push * ny / m;
      p.va += clamp(((q.x - p.x) * ny - (q.y - p.y) * nx) * push / (m * 210), -0.5, 0.5);
    };
    for (let i = 0; i < parts.length; i++) if (balls[i]) {
      const p = parts[i];
      for (let j = i + 1; j < parts.length; j++) if (balls[j]) {
        const q = parts[j];
        balls[i].forEach((a, k) => balls[j].forEach((c, l) => {
          const near = NEAR[i][j][k][l] - 0.3, dx = c.x - a.x, dy = c.y - a.y, far = Math.hypot(dx, dy) || 0.01;
          if (far >= near) return;
          const nx = dx / far, ny = dy / far, closing = (q.vx - p.vx) * nx + (q.vy - p.vy) * ny;
          // Deep inside each other they are past one another: there is depth in a basket.
          const push = firm * h * (PRESS * Math.min(near - far, 3) * clamp(1.6 - (near - far) / 9, 0, 1) - 6 * Math.min(0, closing)) / 3;
          hit(p, HEAP[i].m, a, -nx, -ny, push); hit(q, HEAP[j].m, c, nx, ny, push);
        }));
      }
      balls[i].forEach((a, k) => SIDES.forEach((w, s) => {
        const near = WALL[i][k][s] - 0.3, d = toSide(a, w, b.x);
        if (d.far >= near || a.y > 100) return;
        const push = h * PRESS * 0.5 * Math.min(near - d.far, 5) * (p.way === "in" ? firm : 1), nx = d.x / d.far, ny = d.y / d.far;
        hit(p, HEAP[i].m, a, nx, ny, push);
        b.vx -= push * nx * 0.12;
      }));
    }

    parts.forEach((p, i) => {
      if (p.way === "out" || p.wait > 0) return;
      const v = Math.hypot(p.vx, p.vy), slow = v > FASTEST ? FASTEST / v : 1;
      p.x += (p.vx *= slow) * h; p.y += (p.vy *= slow) * h;
      p.a += (p.va = clamp(p.va, -14, 14)) * h;
      if (p.way !== "in") return void (most = 99);
      const round = TAU / HEAP[i].turns, off = p.a - HEAP[i].a;
      most = Math.max(most, Math.hypot(p.x - HEAP[i].x, p.y - HEAP[i].y), v / 14, Math.abs(p.va) * 2, 14 * Math.abs(off - round * Math.round(off / round)));
    });
    if (!held && !stay && most < 0.3) toy.settle();
  }, 1 / 240);

  const snap = () => [basket.x, basket.y, 50 * basket.tilt, ...parts.flatMap((p) => [p.x, p.y, 20 * p.a])];
  const local = (p, { x, y, a }) => {
    const c = Math.cos(a), s = Math.sin(a), dx = p.x - x, dy = p.y - y;
    return { x: c * dx + s * dy, y: c * dy - s * dx };
  };
  const TOUCH = {
    wheel: (q, more) => Math.hypot(q.x, q.y) < 23 + more,
    ring: (q, more) => Math.hypot(q.x, q.y) < 14.6 + more,
    bottle: (q, more) => Math.abs(q.x) < (q.y < -14 ? 5 : 7.5) + more && q.y > -25 - more && q.y < 23 + more,
    saddle: (q, more) => (q.y > -18 - more && q.y < -3 + more && Math.abs(q.x) < 22 + more) || (q.y > -4 && q.y < 27 && Math.abs(q.x - 7.4) < 4 + more),
  };
  const toy = {
    parts, basket,
    get awake() { return awake; },
    /** The basket's front lies over the parts, and the parts over its handle. */
    hit(p, soft = 0) {
      const f = local(p, { x: FOOT[0] + basket.x, y: FOOT[1] + basket.y, a: basket.tilt }), x = f.x + FOOT[0], y = f.y + FOOT[1], more = 0.6 + 2.4 * soft;
      if (y > RIM - more && (y < RIM + 7.4 ? x > -more && x < 100 + more : Math.abs(x - 50) < 45 - (y - 64) * 0.16 + more)) return { basket: true };
      for (let i = parts.length - 1; i >= 0; i--) if (parts[i].way !== "out" && !(parts[i].wait > 0) && TOUCH[HEAP[i].name](local(p, parts[i]), more)) return { i };
      for (let s = 0; s <= 1; s += 0.025) { // along the handle, as HANDLE has it
        const u = 1 - s, hx = 17 * u ** 3 + 6 * u * u * s + 294 * u * s * s + 83 * s ** 3, hy = 61 * (u ** 3 + s ** 3) - 54 * u * s;
        if (Math.hypot(hx - x, hy - y) < 2.6 + more) return { basket: true };
      }
      return null;
    },
    grab({ i }, p) {
      rouse();
      held = i === undefined ? { from: p, x: 0, y: 0 } : { i, dx: parts[i].x - p.x, dy: parts[i].y - p.y, x: parts[i].x, y: parts[i].y };
      if (i !== undefined) parts[i].way = "held";
    },
    drag(p) {
      if (!held) return;
      if (held.i === undefined) { // the basket is heavy, and gives little
        held.x = 4.5 * Math.tanh((p.x - held.from.x) / 22);
        held.y = -7 * Math.tanh(Math.max(0, held.from.y - p.y) / 26);
        return;
      }
      held.x = clamp(p.x + held.dx, -100 * ROOM + REACH[held.i], 102 - REACH[held.i]);
      held.y = clamp(p.y + held.dy, REACH[held.i] - 3, 108);
      // Into the basket it goes as far as there is room.
      if (parts[held.i].x > MOUTH[0] && parts[held.i].x < MOUTH[1]) held.y = Math.min(held.y, HEAP[held.i].y + 5);
    },
    drop(speed) {
      if (!held) return;
      const { i } = held, p = parts[i];
      held = null;
      rouse();
      if (!p) return;
      p.way = p.want ? "gone" : "lifted";
      const v = Math.hypot(speed.x, speed.y), k = v > 300 ? 300 / v : 1;
      p.vx = speed.x * k; p.vy = speed.y * k;
      p.va += clamp(speed.x * k * 0.02, -5, 5);
    },
    /** A knock on the basket makes everything jump; one on a part, mostly that part. */
    push({ i }, p) {
      rouse();
      if (i === undefined) {
        if (basket.y > -1) basket.vy = -46;
        basket.vt += p.x > 50 ? -0.5 : 0.5;
        parts.forEach((q, j) => { if (q.way === "in") { const low = clamp(1 - (HEAP[j].y - q.y) / 9, 0, 1); // what is in the air has nothing to jump from
          q.vy -= low * [82, 96, 88, 122][j]; q.vx += 7 * (j - 1.5); q.va += [1.1, 0.9, -1.3, 2.4][j]; } });
        return;
      }
      parts.forEach((q, j) => { if (q.way === "in") {
        const near = j === i ? 1 : 0.3 * Math.exp(-Math.hypot(HEAP[i].x - HEAP[j].x, HEAP[i].y - HEAP[j].y) / 50);
        q.vy -= 120 * near / Math.sqrt(HEAP[j].m); q.vx += near * clamp((q.x - p.x) * 2, -24, 24); q.va += near * (p.x > q.x ? -3 : 3);
      } });
    },
    stir(p) {
      rouse();
      parts.forEach((q, i) => { if (q.way === "in") { const near = Math.exp(-((q.x - p.x) ** 2 + (q.y - p.y) ** 2) / 1800); q.vy -= 14 + 34 * near; q.va += (i % 2 ? 0.5 : -0.5); } });
    },
    /** The page moves: what the scroll has reached is told by `key` and `pose`, just after. */
    scroll() { rouse(); stay = 0.25; },
    step(dt) {
      if (awake) tick(dt);
      if (awake) {
        const now = snap();
        if (!shown || now.some((v, i) => Math.abs(v - shown[i]) > SEEN)) { shown = now; stamp++; }
      }
      return awake;
    },
    settle() {
      parts.forEach(still);
      Object.assign(basket, { x: 0, y: 0, tilt: 0, vx: 0, vy: 0, vt: 0 });
      held = shown = null; calm = stay = 0; awake = false;
    },
    pose(t) {
      reach(t);
      if (!awake && parts.every((p) => p.want)) return REST;
      return { x: basket.x, y: basket.y, tilt: basket.tilt, fade: awake, parts: parts.map((p) => (p.way === "out" || p.wait > 0 ? null : p)) };
    },
    key(t) {
      reach(t);
      return awake && shown ? `moving ${stamp}` : `still ${parts.map((p) => +p.want).join("")}`;
    },
  };
  return toy;
}
makeBasket.room = ROOM;
const ARRIVES = 700; // ms after the page began, when the wheel drops in by itself
makeBasket.arrives = ARRIVES;
/** From where the band's foot nears the window until the whole heap is well in view. In the
 *  first window the wheel drops in as the name settles, and scrolling lets the others fall. */
makeBasket.scrolled = ({ done, y, top, view, height, clamp: within }) => {
  if (done) return 1;
  if (top < view) return within((performance.now() < ARRIVES ? 0 : 0.2) + (top - y) / 350);
  return within((1.4 * view - y - height) / (0.55 * view));
};
