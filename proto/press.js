// PROTOTYPE. The Ledger: a newspaper. Scrolling unfolds it; a hand turns its page to the next edition.
// A leaf is one point of its free edge, `q`, that stands at `p` now. Everything else follows:
// the paper bends over a line halfway between the two.
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const smooth = (x) => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };

// The type stands on the rows of dots (js/print.js), so its lines print clean.
const COL = 108 / 84, LINE = COL * 0.866, row = (n) => LINE * n - 3.914;
const L = 12, W = COL * 60, R = L + W, T = row(6), CREASE = row(65.5), H = 2 * (CREASE - T), B = T + H; // the top story is above the fold
const CURL = 5.5; // the radius of the bend, at most
const EDITIONS = 4;

// ---- the paper: everything on it is a brightness, printed as light or as shadow ----
const FACES = [
  { // a planet, wide
    words: [[0, 12, 8, 15, 11], [0, 18, 12, 17]], photo: [0, 34, 34, 28], shot: "planet",
    text: [[37, 34, 15, 7], [0, 66, 15, 10], [18.5, 66, 15, 10], [37, 66, 15, 10]],
  },
  { // a chip, on the right
    words: [[0, 21, 12, 15], [0, 9, 17]], photo: [18.5, 34, 33.5, 28], shot: "chip",
    text: [[0, 34, 15, 7], [0, 66, 15, 10], [18.5, 66, 15, 10], [37, 66, 15, 10]],
  },
  { // the sun, across the page
    words: [[0, 15, 20, 13]], photo: [0, 27, 52, 35], shot: "sun",
    text: [[0, 66, 15, 10], [18.5, 66, 15, 10], [37, 66, 15, 10]],
  },
  { // a rocket, tall
    words: [[0, 11, 17, 20], [0, 9, 14]], photo: [27.5, 27, 24.5, 47], shot: "rocket",
    text: [[0, 34, 24, 7], [0, 66, 24, 10], [27.5, 78, 24.5, 7]],
  },
];

const brush = (g, lit) => {
  const fill = (b) => { g.fillStyle = `rgb(0 0 0 / ${lit ? b : 1 - b})`; };
  const wipe = (path) => { g.globalCompositeOperation = "destination-out"; g.fillStyle = "#000"; g.fill(path); g.globalCompositeOperation = "source-over"; };
  return {
    /** Paints `path` this bright, over whatever was there. */
    paint(path, b) { wipe(path); fill(b); g.fill(path); },
    wipe,
    /** Darkens what is there: `style(alpha)` gives a colour or a gradient. */
    shade(path, style) { g.globalCompositeOperation = lit ? "destination-out" : "source-over"; g.fillStyle = style; g.fill(path); g.globalCompositeOperation = "source-over"; },
    ramp(x0, y0, x1, y1, stops, bright) {
      const to = g.createLinearGradient(x0, y0, x1, y1);
      for (const [at, b] of stops) to.addColorStop(at, `rgb(0 0 0 / ${bright ? (lit ? b : 1 - b) : b})`);
      return to;
    },
  };
};
const box = (x, y, w, h) => { const p = new Path2D(); p.rect(x, y, w, h); return p; };
const round = (x, y, r) => { const p = new Path2D(); p.arc(x, y, r, 0, 7); return p; };
const poly = (points) => { const p = new Path2D(); points.forEach(([x, y], i) => (i ? p.lineTo(x, y) : p.moveTo(x, y))); p.closePath(); return p; };

const SHOTS = {
  planet(g, b, cx, cy, w, h, lit) {
    const r = h * 0.31, ring = (from, to) => { const p = new Path2D(); p.ellipse(cx, cy, r * 1.95, r * 0.56, -0.38, from, to); p.ellipse(cx, cy, r * 1.4, r * 0.3, -0.38, to, from, true); p.closePath(); return p; };
    b.paint(ring(Math.PI, 2 * Math.PI), 0.75);
    b.wipe(round(cx, cy, r + 1)); b.paint(round(cx, cy, r + 1), 0);
    const ball = round(cx, cy, r), light = g.createRadialGradient(cx - r * 0.4, cy - r * 0.45, r * 0.1, cx, cy, r * 1.1);
    for (const [at, v] of [[0, 1], [0.45, 0.75], [1, 0.2]]) light.addColorStop(at, `rgb(0 0 0 / ${lit ? v : 1 - v})`);
    b.wipe(ball); g.fillStyle = light; g.fill(ball);
    b.paint(ring(0, Math.PI), 1);
  },
  chip(g, b, cx, cy, _w, h) {
    const s = h * 0.27;
    for (let i = -1; i <= 1; i++) for (const [x, y, w, k] of [[i * s * 0.64 - 1.7, -s - 5, 3.4, 2 * s + 10], [-s - 5, i * s * 0.64 - 1.7, 2 * s + 10, 3.4]]) b.paint(box(cx + x, cy + y, w, k), 1);
    b.paint(box(cx - s - 1.2, cy - s - 1.2, 2 * s + 2.4, 2 * s + 2.4), 0);
    b.paint(box(cx - s, cy - s, 2 * s, 2 * s), 0.75);
    b.paint(box(cx - s * 0.45, cy - s * 0.45, s * 0.9, s * 0.9), 0);
  },
  sun(g, b, cx, cy, w, h) {
    const low = cy + h * 0.2, r = h * 0.36;
    g.save(); g.clip(box(cx - w / 2, cy - h / 2, w, low - cy + h / 2));
    b.paint(round(cx, low, r), 1);
    for (let i = 0; i < 7; i++) {
      const a = Math.PI + (i * Math.PI) / 6, c = Math.cos(a), s = Math.sin(a), n = 1.5;
      b.paint(poly([[r + 2.6, -n], [r + 9.5, -n], [r + 9.5, n], [r + 2.6, n]].map(([u, v]) => [cx + u * c - v * s, low + u * s + v * c])), 1);
    }
    g.restore();
    [[0.44, 0.9], [0.3, 0.7]].forEach(([half, v], i) => b.paint(box(cx - w * half, low + 2.2 + i * 4.45, 2 * w * half, 2.3), v));
  },
  rocket(g, b, cx, cy, _w, h) {
    const u = h / 40;
    g.save(); g.translate(cx, cy); g.rotate(0.42); g.scale(u, u);
    b.paint(new Path2D("M-4 9C-12 10-11 20-10 20L-3 14ZM4 9C12 10 11 20 10 20L3 14Z"), 0.6);
    b.paint(new Path2D("M0-19C9-11 8 4 5 13H-5C-8 4-9-11 0-19Z"), 1);
    b.paint(round(0, -4, 2.9), 0);
    b.paint(new Path2D("M-3 14.5H3L0 24Z"), 1);
    g.restore();
  },
};

/** One front page. Places are in dots across and rows down, from inside its margin. */
function front(g, b, lit, edition) {
  const { words, photo, shot, text } = FACES[edition], x0 = L + 4 * COL, y0 = 6;
  const solid = new Path2D(), grey = new Path2D(); // all of one tone goes down in one go
  const bar = (x, y, w, h, onto = solid) => onto.rect(x0 + x * COL, row(y0 + y), w * COL, h * LINE);
  b.paint(box(L, T, W, H), 1);
  // The name, between its ears, over a rule.
  bar(9, 3, 11, 6); bar(22, 3, 21, 6);
  bar(0, 5, 6, 2, grey); bar(46, 5, 6, 2, grey);
  bar(0, 11, 52, 1);
  words.forEach((line, i) => { let x = line[0]; for (const w of line.slice(1)) { bar(x, 14 + i * 7, w, 5); x += w + 2; } });
  // One line of headline leaves its place to the picture.
  const [px, py, pw, ph] = photo;
  bar(px, py - 4, pw, ph);
  const X = x0 + px * COL, Y = row(y0 + py - 4), PW = pw * COL, PH = ph * LINE;
  for (const [x, y, w, n] of text) for (let i = 0; i < n; i++) bar(x, y - 4 + i * 4, i === n - 1 ? w * 0.6 : w, 2, grey);
  b.paint(solid, 0);
  b.paint(grey, 0.14);
  g.save(); g.clip(box(X, Y, PW, PH));
  SHOTS[shot](g, b, X + PW / 2, Y + PH / 2, PW, PH, lit);
  g.restore();
  // The crease it was folded along.
  b.shade(box(L, CREASE - 5, W, 5), b.ramp(0, CREASE - 5, 0, CREASE, [[0, 0], [1, 0.3]]));
}

// ---- how a leaf bends ----
/** What a leaf does when its edge is pulled from `q` to `p`: the way `n` it is pulled from, the
 *  line it bends over, how tight, and where a point of the paper `s` past that line comes to lie. */
export function bend({ q, p }) {
  const dx = q.x - p.x, dy = q.y - p.y, far = Math.hypot(dx, dy) || 1e-6, n = { x: dx / far, y: dy / far };
  const r = Math.max(0.01, Math.min(CURL, far / Math.PI, (2 * W - far) / Math.PI)), past = (far + Math.PI * r) / 2;
  // Past the spine it swings round behind the paper, so it never lies far out to the left.
  const flat = past - Math.PI * r, out = clamp(far - W, 0, W), tip = flat > 0.01 && out ? clamp((flat - out * out / W) / flat, 0, 1) : 1;
  const start = q.x * n.x + q.y * n.y - past; // where the bend starts, along n
  const lie = (s) => (s < 0 ? s : s < Math.PI * r ? r * Math.sin(s / r) : (Math.PI * r - s) * tip);
  return { n, r, past, start, lie, far, put: ([x, y]) => { const s = x * n.x + y * n.y - start, by = lie(s) - s; return [x + n.x * by, y + n.y * by]; } };
}
/** The part of a polygon of paper that lies at least `from` past the bend. */
const beyond = (points, { n, start }, from, side = 1) => {
  const out = [], s = ([x, y]) => side * (x * n.x + y * n.y - start - from);
  points.forEach((a, i) => {
    const c = points[(i + 1) % points.length], u = s(a), v = s(c);
    if (u >= 0) out.push(a);
    if (u * v < 0) { const k = u / (u - v); out.push([a[0] + k * (c[0] - a[0]), a[1] + k * (c[1] - a[1])]); }
  });
  return out;
};
/** Its edges in short pieces, so that they can bend. */
const fine = (points, long = 3) => points.flatMap((a, i) => {
  const c = points[(i + 1) % points.length], k = Math.max(1, Math.ceil(Math.hypot(c[0] - a[0], c[1] - a[1]) / long));
  return Array.from({ length: k }, (_, j) => [a[0] + (j / k) * (c[0] - a[0]), a[1] + (j / k) * (c[1] - a[1])]);
});
const quad = (x, y, w, h) => [[x, y], [x + w, y], [x + w, y + h], [x, y + h]];
const SHEET = quad(L, T, W, H);
/** The print on the back of a leaf. */
const BACK = [[5, 6, W - 10, 6], [5, 17, 42, 28], [52, 17, W - 57, 3], [52, 23, W - 57, 3], [52, 29, W - 57, 3], [52, 35, W - 57, 3], [52, 41, W - 57, 3],
  ...[0, 1, 2, 3, 4, 5, 6, 7].map((i) => [5, 51 + i * 6, W - 10, 3])].map(([x, y, w, h]) => quad(L + x, T + y, w, h));
/** The lifted part of a leaf, as outlines: for the drawing and for the hand. */
export const lifted = (leaf) => { const f = bend(leaf); return beyond(fine(beyond(SHEET, f, 0)), f, 0).map(f.put); };

function turned(g, b, lit, leaf, edition) {
  const f = bend(leaf), { n, r, start } = f;
  if (f.far < 0.5) return front(g, b, lit, edition); // only just taken: it still lies flat
  const stays = beyond(SHEET, f, 0, -1);
  if (stays.length > 2) {
    g.save(); g.clip(poly(stays)); front(g, b, lit, edition); g.restore();
  }
  const top = beyond(SHEET, f, (Math.PI * r) / 2), rises = beyond(SHEET, f, 0);
  if (rises.length < 3) return;
  const lift = clamp(f.far / 30, 0, 1), foot = [n.x * start, n.y * start], at = (d) => [foot[0] + n.x * d, foot[1] + n.y * d];
  // Its shadow, on the page it uncovers and on its own front.
  g.save(); g.clip(box(L, T, W, H));
  const deep = 13 * lift;
  b.shade(box(-100, -100, 400, 400), b.ramp(...at(r), ...at(r + deep), [[0, 0], [0.001, 0.75 * lift], [1, 0]]));
  const shape = [poly(fine(rises).map(f.put))];
  if (top.length > 2) shape.push(poly(fine(top).map(f.put)));
  g.translate(-1, 2.5); g.lineJoin = "bevel";
  g.globalCompositeOperation = lit ? "destination-out" : "source-over";
  g.strokeStyle = `rgb(0 0 0 / ${0.32 * lift})`;
  for (const wide of [5, 11]) { g.lineWidth = wide; g.stroke(shape.at(-1)); }
  g.restore();
  // A dark edge all round, then the back of the sheet: dim where it leaves the page, bright on the crest.
  g.save(); g.lineJoin = "round";
  g.globalCompositeOperation = "destination-out"; g.lineWidth = lit ? 3 : 6; g.strokeStyle = "#000";
  for (const s of shape) g.stroke(s);
  g.globalCompositeOperation = "source-over";
  if (!lit) { g.lineWidth = 3.4; for (const s of shape) g.stroke(s); }
  g.restore();
  const tone = b.ramp(...at(r), ...at(r - 24), [[0, 0.3], [0.16, 0.7], [0.32, 1], [0.6, 0.72], [1, 0.62]], true);
  for (const s of shape) { b.wipe(s); g.fillStyle = tone; g.fill(s); }
  const print = new Path2D();
  for (const q of BACK) {
    const part = beyond(q, f, Math.PI * r * 0.8);
    if (part.length > 2) print.addPath(poly(fine(part, 8).map(f.put)));
  }
  b.paint(print, 0.22);
}

export const REST = { open: 1, edition: 0, leaves: [], x: 0, y: 0 };
export function draw(g, lit, { open, edition, leaves, x, y }) {
  const b = brush(g, lit), k = Math.sin((clamp(open, 0, 1) * Math.PI) / 2);
  const scene = () => {
    // The sheets inside, a little out of line.
    const sheet = (dx, dy, tone) => {
      const s = box(L + dx, T + dy, W, H);
      if (!lit) { g.lineWidth = 2.6; g.strokeStyle = "#000"; g.stroke(s); }
      b.paint(s, tone);
    };
    g.save(); g.translate(L, B); g.rotate(0.025); g.translate(-L, -B); sheet(2, 3, 0.5); g.restore();
    b.wipe(box(L - 1.2, T - 1.2, W + 2.4, H + 2.4));
    if (!lit) { g.lineWidth = 2.6; g.strokeStyle = "#000"; g.stroke(box(L, T, W, H)); }
    front(g, b, lit, (edition + leaves.length) % EDITIONS);
    for (let i = leaves.length - 1; i >= 0; i--) turned(g, b, lit, leaves[i], (edition + i) % EDITIONS);
  };
  g.save();
  g.translate(x, y);
  if (k > 0.999) scene();
  else {
    // The lower half comes round from behind.
    g.save(); g.clip(box(-150, -50, 400, CREASE + 50)); scene(); g.restore();
    if (k > 0.02) {
      const near = 12 * (1 - k), left = L - 1.3 - (leaves.length ? 60 : 0); // its far edge is further away, so narrower
      const lower = poly([[left, CREASE], [R + 6, CREASE], [R + 6 - near, B], [left + near, B]]);
      g.save(); g.translate(0, CREASE); g.scale(1, k); g.translate(0, -CREASE);
      g.clip(lower); scene();
      b.shade(box(L, CREASE, W + 5.2, H), `rgb(0 0 0 / ${0.55 * (1 - k)})`);
      g.restore();
    }
    if (!lit) { g.fillStyle = "#000"; g.fillRect(L, CREASE + (B - CREASE) * k - 1, W, 2); }
  }
  g.restore();
}

// ---- the toy ----
const SPRING = 150, DAMP = 8, GRIP = 900;
const PULL = 950, AIR = 1.6;     // what carries a leaf over, and what slows it
const FASTEST = 700, AT_ONCE = 3; // leaves in the air
export function make() {
  let edition = 0, leaves = [], held = null, awake = false, left = 0, own = false, open = 1, scrolled = 1;
  const tug = { x: 0, y: 0, vx: 0, vy: 0, ax: 0, ay: 0 };
  /** Paper does not stretch: no point of it gets further from the spine's ends than it is. */
  const reach = (leaf, p) => {
    // Nor does it fold far along the edge: what is lifted there is the part that is held.
    const { q } = leaf, low = (q.y - T) / H, dx = Math.max(0, R - p.x);
    p.y = clamp(p.y, q.y - 0.4 * Math.min(dx, 40) * low, q.y + 0.25 * Math.min(dx, 40) + 4 * dx * Math.max(0, 1 - 5 * low));
    for (let i = 0; i < 3; i++) for (const y of [T, B]) {
      const long = Math.hypot(W, leaf.q.y - y), dx = p.x - L, dy = p.y - y, far = Math.hypot(dx, dy);
      if (far > long) { p.x = L + (dx * long) / far; p.y = y + (dy * long) / far; }
    }
    return p;
  };
  const lift = (at) => {
    const last = leaves.at(-1);
    if (last && !last.over) {
      if (R - last.p.x > 16) return last;
      leaves.pop(); // barely up: it may as well be taken elsewhere
    }
    if (leaves.length >= AT_ONCE) return null;
    const q = { x: R, y: T + clamp(at.y - T, 0, 100) * smooth((at.y - T) / 60) };
    const leaf = { q, p: { ...q }, vx: 0, vy: 0, over: false };
    leaves.push(leaf);
    return leaf;
  };
  const start = () => { if (!own) { open = scrolled; own = true; } awake = true; };
  const tick = (h) => {
    if (own) open = Math.min(1, open + h / 0.3);
    for (const leaf of leaves) {
      const { q, p } = leaf;
      if (held?.leaf === leaf) {
        leaf.vx += h * (GRIP * (held.x - p.x) - 50 * leaf.vx);
        leaf.vy += h * (GRIP * (held.y - p.y) - 50 * leaf.vy);
      } else if (leaf.over) {
        leaf.vx += h * (-PULL - AIR * leaf.vx);
        leaf.vy += h * (60 * (q.y - p.y) - 9 * leaf.vy);
      } else {
        leaf.vx += h * (SPRING * (q.x - p.x) - DAMP * leaf.vx);
        leaf.vy += h * (260 * (q.y - p.y) - 32 * leaf.vy);
      }
      const v = Math.hypot(leaf.vx, leaf.vy);
      if (v > FASTEST) { leaf.vx *= FASTEST / v; leaf.vy *= FASTEST / v; }
      const want = { x: p.x + leaf.vx * h, y: p.y + leaf.vy * h }, got = reach(leaf, { ...want });
      const ox = want.x - got.x, oy = want.y - got.y, o = Math.hypot(ox, oy);
      if (o > 1e-9) { // it slaps against its own length and comes back a little
        const into = (leaf.vx * ox + leaf.vy * oy) / o;
        if (into > 0) { leaf.vx -= (1.3 * into * ox) / o; leaf.vy -= (1.3 * into * oy) / o; }
      }
      Object.assign(p, got);
    }
    while (leaves[0]?.over && leaves[0].p.x < L - W + 1.5) { leaves.shift(); edition = (edition + 1) % EDITIONS; }
    const last = leaves.at(-1);
    if (last && !last.over && held?.leaf !== last && Math.hypot(last.q.x - last.p.x, last.q.y - last.p.y) < 0.5 && Math.hypot(last.vx, last.vy) < 9) leaves.pop();
    const pull = held ?? { tx: 0, ty: 0 };
    tug.vx += h * (260 * (pull.tx - tug.x) - 15 * tug.vx); tug.vy += h * (260 * (pull.ty - tug.y) - 15 * tug.vy);
    tug.x += tug.vx * h; tug.y += tug.vy * h;
    if (!held && Math.hypot(tug.x, tug.y) < 0.06 && Math.hypot(tug.vx, tug.vy) < 0.8) tug.x = tug.y = tug.vx = tug.vy = 0;
    awake = !!(held || leaves.length || tug.x || tug.y || tug.vx || tug.vy || (own && open < 1));
  };
  const inside = (p, points) => {
    let yes = false;
    points.forEach(([ax, ay], i) => { const [bx, by] = points.at(i - 1); if (ay > p.y !== by > p.y && p.x < ((bx - ax) * (p.y - ay)) / (by - ay) + ax) yes = !yes; });
    return yes;
  };
  const now = (t) => { scrolled = clamp(t, 0, 1); return own ? open : scrolled; };
  const toy = {
    leaves: () => leaves,
    get awake() { return awake; },
    hit(p, soft = 0) {
      const q = { x: p.x - tug.x, y: p.y - tug.y }, k = Math.sin(((own ? open : scrolled) * Math.PI) / 2), e = 2 * soft;
      if (q.x > L - e && q.x < R + 5 + e && q.y > T - e && q.y < CREASE + (B - CREASE) * k + e) return { paper: true };
      return leaves.some((leaf) => inside(q, lifted(leaf))) ? { paper: true } : null;
    },
    grab(_part, p) {
      start();
      const leaf = lift(p) ?? leaves.at(-1);
      leaf.over = false;
      held = { leaf, from: { ...p }, dx: leaf.p.x - p.x, dy: leaf.p.y - p.y, x: leaf.p.x, y: leaf.p.y, tx: 0, ty: 0 };
    },
    /** The free edge comes to the hand, however far in the page was taken. */
    drag(p) {
      if (!held) return;
      const slip = Math.exp(-Math.hypot(p.x - held.from.x, p.y - held.from.y) / 14);
      const want = { x: p.x + held.dx * slip, y: p.y + held.dy * slip };
      const got = reach(held.leaf, { x: Math.max(L - W * 0.45, want.x), y: want.y });
      const ox = want.x - got.x, oy = want.y - got.y, o = Math.hypot(ox, oy) || 1, give = (4.5 * Math.tanh(o / 40)) / o;
      Object.assign(held, got, { tx: ox * give, ty: oy * give });
    },
    /** Past half, or thrown that way, it goes over. Else it springs back. */
    drop(speed) {
      if (!held) return;
      const { leaf } = held;
      held = null;
      const v = clamp(speed.x || 0, -FASTEST, FASTEST);
      leaf.over = leaf.p.x < R - 4 && leaf.p.x + 0.12 * v < L + W / 2;
      leaf.vx = v; leaf.vy = clamp(speed.y || 0, -200, 200);
    },
    push(_part, _p, still) {
      start();
      const leaf = lift({ y: T }); // by its top corner, not all at once
      if (leaf) {
        leaf.over = true;
        leaf.vx -= 90;
        leaf.vy += 170;
      }
      if (still) toy.settle();
    },
    stir(p) {
      if (leaves.length || scrolled < 0.6 && !own) return;
      const leaf = lift(p);
      leaf.vx = -190; leaf.vy = leaf.q.y < (T + B) / 2 ? 110 : -110;
      awake = true;
    },
    step(dt) {
      if (awake) for (left += clamp(dt || 0, 0, 0.1); left >= 1 / 240 && awake; left -= 1 / 240) tick(1 / 240);
      if (!awake) left = 0;
      return awake;
    },
    /** What went over stays over; the rest lies down. */
    settle() {
      edition = (edition + leaves.filter((l) => l.over).length) % EDITIONS;
      leaves = []; held = null; awake = false; left = 0;
      if (own) open = 1;
      for (const k in tug) tug[k] = 0;
    },
    pose: (t) => ({ open: now(t), edition, leaves, x: tug.x, y: tug.y }),
    key: (t) => [now(t).toFixed(3), edition, tug.x.toFixed(1), tug.y.toFixed(1), ...leaves.map(({ p }) => `${p.x.toFixed(1)} ${p.y.toFixed(1)}`)].join(),
  };
  return toy;
}
make.room = 0.12;
make.t = ({ done, reach }) => (done ? 1 : reach(0.48, 0.2));
