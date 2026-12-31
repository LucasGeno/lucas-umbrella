// The drawings for the forest near the end of the page (js/forest.js prints them): one
// for each depth of the wood, the eyes in the dark under it, and the lynx they belong to.
// Opacity is ink, as in js/pictures.js. Things are described by how dark they are, and
// `lit` prints their lights instead. The light falls from the upper left.
// js/stroll.js draws the same lynx on its feet, with these pens and this face.
// With `lit` set to COVER a drawing gives what it hides of the things behind it.
export const COVER = "cover";
export const MARGIN = 96;       // px drawn past every edge, for the layers to slide by
const TAU = Math.PI * 2;
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const ease = (t, a = 0, b = 1) => { const x = clamp((t - a) / (b - a)); return x * x * (3 - 2 * x); };
export const lerp = (a, b, t) => a + (b - a) * t;
const black = (k) => `rgb(0 0 0 / ${k})`;
/** Numbers that look random and are the same every time (mulberry32). */
export const random = (seed) => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

// ---- shapes: polygons, wound the same way so that they can overlap in one path ----
export const path = (...shapes) => {
  const p = new Path2D();
  for (const pts of shapes) {
    const area = pts.reduce((sum, [x, y], i) => { const [u, v] = pts[(i + 1) % pts.length]; return sum + x * v - u * y; }, 0);
    (area < 0 ? pts.toReversed() : pts).forEach(([x, y], i) => (i ? p.lineTo(x, y) : p.moveTo(x, y)));
    p.closePath();
  }
  return p;
};
/** A smooth line through points, which may carry a third number: a radius. */
export const spline = (pts, closed = false, n = 5) => {
  const out = [], len = pts.length, at = (i) => pts[closed ? (i + len) % len : clamp(i, 0, len - 1)];
  for (let i = 0; i < (closed ? len : len - 1); i++) for (let j = 0; j < n; j++) {
    const a = at(i - 1), b = at(i), c = at(i + 1), d = at(i + 2), t = j / n;
    out.push(b.map((_, k) => 0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t ** 2 + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t ** 3)));
  }
  if (!closed) out.push(pts[len - 1]);
  return out;
};
export const blob = (...pts) => spline(pts, true);
export const open = (...pts) => { const p = new Path2D(); spline(pts).forEach(([x, y], i) => (i ? p.lineTo(x, y) : p.moveTo(x, y))); return p; };
/** A tapering limb through [x, y, radius] points. */
export const limb = (...pts) => {
  const mid = spline(pts), left = [], right = [];
  mid.forEach(([x, y, r], i) => {
    const a = mid[Math.max(0, i - 1)], b = mid[Math.min(mid.length - 1, i + 1)];
    const d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, u = (-(b[1] - a[1]) / d) * r, v = ((b[0] - a[0]) / d) * r;
    left.push([x + u, y + v]); right.unshift([x - u, y - v]);
  });
  return [...left, ...right];
};
export const oval = (x, y, rx, ry, turn = 0) => Array.from({ length: 16 }, (_, i) => {
  const c = Math.cos((i / 16) * TAU) * rx, s = Math.sin((i / 16) * TAU) * ry;
  return [x + c * Math.cos(turn) - s * Math.sin(turn), y + c * Math.sin(turn) + s * Math.cos(turn)];
});
const paw = (...a) => oval(...a).map(([x, y]) => [x, Math.min(y, -0.1)]); // flat on the ground
/** Fur: teeth along an outline, as long as `deep` says there. */
export const furry = (pts, deep) => pts.flatMap(([x, y], i) => {
  const [u, v] = pts[(i + 1) % pts.length], d = deep(x, y), l = Math.hypot(u - x, v - y) || 1;
  return d ? [[x, y], [(x + u) / 2 + ((v - y) / l) * d, (y + v) / 2 - ((u - x) / l) * d]] : [[x, y]];
});
export const fade = (g, x0, y0, x1, y1, ...stops) => {
  const l = g.createLinearGradient(x0, y0, x1, y1);
  stops.forEach((k, i) => l.addColorStop(i / (stops.length - 1), black(k)));
  return l;
};
export const glow = (g, x, y, r, ...stops) => {
  const l = g.createRadialGradient(x, y, 0, x, y, r);
  stops.forEach((k, i) => l.addColorStop(i / (stops.length - 1), black(k)));
  return l;
};

// ---- pens: one ink on two papers ----
export const pens = (g, lit) => {
  const all = lit === COVER, none = () => {};
  const put = (over, how, p, style) => {
    g.globalCompositeOperation = over ? "source-over" : "destination-out";
    g.fillStyle = g.strokeStyle = typeof style === "number" ? black(style) : style;
    g[how](p);
    g.globalCompositeOperation = "source-over";
  };
  const line = (over, p, w, k) => { g.lineWidth = w; g.lineCap = g.lineJoin = "round"; put(over, "stroke", p, k); };
  const cut = (p, gap = 0) => { put(all, "fill", p, 1); if (gap) line(all, p, gap * 2, 1); };
  const inside = (p, draw) => { g.save(); g.clip(p); draw(); g.restore(); };
  // Everything that is there covers, whatever its tone; the dark covers as far as it is dark.
  if (all) return { cut, lay: (p) => cut(p), solid: (p) => cut(p), dark: (p, k) => put(true, "fill", p, k), light: none, darkLine: none, lightLine: none, inside };
  return {
    cut,
    /** Replaces what is there with a shape this dark. */
    lay: (p, dark) => { cut(p); put(true, "fill", p, lit ? 1 - dark : dark); },
    /** The same ink on both papers, for black fur that must also show on blue. */
    solid: (p, k = 1) => { cut(p); put(true, "fill", p, k); },
    dark: (p, k) => put(!lit, "fill", p, k),
    light: (p, k) => put(lit, "fill", p, k),
    darkLine: (p, w, k) => line(!lit, p, w, k),
    lightLine: (p, w, k) => line(lit, p, w, k),
    inside,
  };
};
/** Only clears, this much wider than the outlines: a bare edge to stand in. */
export const cutter = (g, wide, lit) => {
  const none = () => {}, { cut } = pens(g, lit);
  return { cut: (p) => cut(p, wide), lay: none, solid: none, dark: none, light: none, darkLine: none, lightLine: none, inside: none };
};

// ---- the wood ----
/** A spruce with its foot at (x, base). `shade` 1 leaves it no light at all. Boughs lower
 *  than `from`, in parts of its height, are left out. */
function spruce(g, { x, base, height, seed, lit, tiers = 12, shade = 0, from = 0 }) {
  const pen = pens(g, lit), rnd = random(seed * 7919), wide = 0.172 + rnd() * 0.026;
  g.save();
  g.translate(x, base);
  g.scale(height, height);
  pen.lay(path([[-0.018, 0], [-0.004, -0.96], [0.004, -0.96], [0.018, 0]]), lerp(0.6, 1, shade));
  // From the bottom up, and in each whorl from the sides to the front, so that every
  // bough hangs over the one below it.
  for (let i = Math.floor(from * tiers); i < tiers; i++) for (const [side, front] of [[-1, 0], [1, 0], [-0.62, 1], [0.6, 1], [-0.2, 2], [0.26, 2]]) {
    const h = 0.1 + 0.88 * (i / tiers) ** 0.95 + (rnd() - 0.5) * 0.022, age = 1 - h, s = Math.sign(side);
    const full = (wide * (1 - Math.exp(-age * 3.4)) * 1.12 * (h < 0.2 ? 0.6 + h * 2 : 1) + 0.02) * (0.76 + rnd() * 0.42);
    const len = full * Math.abs(side) ** 0.5 * (front === 2 ? 0.62 : 1), old = clamp(age / 0.16);
    // Young boughs reach up; old ones hang, with the tip turned up again.
    const sag = Math.min(lerp(-0.3, 0.62 * (0.85 + rnd() * 0.35) + front * 0.22, old), (h * 0.8) / len);
    const spine = (t) => [s * len * t, -h + len * (sag * t ** 1.15 - 0.24 * old * t ** 4) + 0.006 * front];
    const fat = 0.0135 + len * 0.17, upper = [], under = [];
    for (let j = 0; j <= 6; j++) {
      const [px, py] = spine(j / 6);
      upper.push([px, py - fat * 0.2]);
      if (j === 6) break;
      const t = (j + 0.62) / 6, [qx, qy] = spine(t), hang = fat * (0.62 + rnd() * 0.85) * (1 - 0.62 * t * t);
      under.unshift([qx + s * hang * 0.12, qy + hang], [px, py + hang * 0.4]);
    }
    const sunny = clamp(0.5 - side * 0.55);
    pen.lay(path([...upper, spine(1.07), ...under]), lerp(lerp(0.98, lit ? 0.7 : 0.8, sunny) - (front === 2 ? 0.06 : 0), 1, shade));
    // Light lies along the top of each bough, most on the lit side.
    const w = fat * lerp(0.24, 0.5, sunny), top = new Path2D();
    upper.forEach(([ux, uy], j) => (j ? top.lineTo(ux, uy + w / 2) : top.moveTo(ux, uy + w / 2)));
    pen.lightLine(top, w, (lit ? lerp(0.5, 0.95, sunny) : lerp(0.45, 0.72, sunny)) * (1 - shade));
  }
  // The youngest shoots close round the stem, or the top would stand bare like a mast.
  pen.lay(path([[-0.03, -0.895], [-0.013, -0.93], [-0.016, -0.93], [0, -1], [0.016, -0.93], [0.013, -0.93], [0.03, -0.895], [0, -0.92]]), lerp(lit ? 0.5 : 0.85, 1, shade));
  g.restore();
}

/** A far ridge, a comb of small pointed trees: 0 is the farthest. */
export function drawRidge(g, { w, h, top, floor, narrow, lit }, which) {
  const [up, size, tone, seed] = [[0.97, narrow ? 0.17 : 0.12, 0.2, 3], [0.82, 0.19, 0.38, 9]][which];
  const r = random(seed), end = h + MARGIN, ridge = [[-MARGIN, end]];
  for (let x = -MARGIN; x < w + MARGIN;) {
    const tree = size * (floor - top(x)) * (0.8 + r() * 0.5), wide = tree * 0.44, y = floor - (floor - top(x + wide / 2)) * (up - 0.03 * Math.sin((x / w) * 7 + seed)) + tree;
    for (const [a, b] of [[0, 0.1], [0.24, 0.42], [0.18, 0.44], [0.5, 1], [0.82, 0.44], [0.76, 0.42]]) ridge.push([x + wide * a, y - tree * b]);
    x += wide;
  }
  pens(g, lit).solid(path([...ridge, [w + MARGIN, end]]), tone);
}

/** The trees behind the edge of the wood, paler for being further off. */
export function drawBack(g, { w, top, floor, cat, lit }) {
  const rnd = random(5), room = (x) => floor - top(x), tall = room(cat.x);
  for (let x = -MARGIN, i = 0; x < w + MARGIN; x += tall * (0.15 + rnd() * 0.1), i++) {
    spruce(g, { x, base: floor, height: room(x) * (0.7 + rnd() * 0.2), seed: 40 + i, lit, shade: 0.12, from: 0.3 });
  }
  if (lit === COVER) return;
  g.globalCompositeOperation = "destination-out"; // the air between
  g.fillStyle = black(0.34);
  g.fillRect(-MARGIN, -MARGIN, w + 2 * MARGIN, floor + 2 * MARGIN);
  g.globalCompositeOperation = "source-over";
}

/** The clearing in front. Where pale ink prints the lights, it has some. */
function drawGround(g, { w, h, floor, lit }) {
  if (!lit) return;
  g.globalCompositeOperation = "destination-over";
  g.fillStyle = lit === COVER ? black(1) : fade(g, 0, floor, 0, h, 0.42, 0);
  g.fillRect(-MARGIN, floor, w + 2 * MARGIN, h + MARGIN - floor);
  g.globalCompositeOperation = "source-over";
}

/** The edge of the wood, where the lynx sits. `top(x)` is how high the trees may reach,
 *  `floor` where the clearing in front of them starts, and `cat` where the lynx sits. */
export function drawWood(g, scene) {
  const { w, h, top, floor, cat, lit } = scene, room = (x) => floor - top(x), rnd = random(12), tall = room(cat.x);
  // In its own shade. Its lower boughs would be lost in the dark.
  for (let x = -MARGIN, i = 0; x < w + MARGIN; x += tall * (0.11 + rnd() * 0.08), i++) {
    spruce(g, { x, base: floor, height: room(x) * (0.56 + rnd() * 0.24), seed: 90 + i, lit, shade: 0.74, from: 0.36 });
  }
  // Under the boughs it is dark, down to a ragged edge.
  const pen = pens(g, lit), edge = [[w + MARGIN, -MARGIN], [-MARGIN, -MARGIN]];
  for (let x = -MARGIN; x < w + MARGIN + 9; x += 9) edge.push([x, floor + rnd() * 8 + 4 * Math.sin(x / 60)]);
  pen.inside(path(edge), () => {
    for (let x = -MARGIN; x < w + MARGIN; x += 6) {
      const wave = 0.03 * Math.sin(x / tall * 9) + 0.02 * Math.sin(x / tall * 21 + 2), by = Math.exp(-(((x - cat.x) / cat.size / 0.85) ** 4));
      const up = Math.max(room(x) * (0.44 + wave), by * Math.min(cat.size * 1.02 + room(x) * wave, room(x) * 0.8)); // over the lynx's eyes, and under the tree tops
      pen.dark(path([[x, floor - up], [x + 6.4, floor - up], [x + 6.4, h], [x, h]]), fade(g, 0, floor - up, 0, floor - up * 0.78, 0, 1));
      pen.dark(path([[x - 1, floor - up * 0.74], [x + 7, floor - up * 0.74], [x + 7, h], [x - 1, h]]), 1); // no seams
    }
    // Trunks stand in it, each with a little light down its left side.
    for (let x = rnd() * 40 - MARGIN; x < w + MARGIN; x += tall * (0.05 + rnd() * 0.18)) {
      const wide = tall * (0.012 + rnd() * 0.02), lean = (rnd() - 0.5) * 14, k = 0.2 + rnd() * 0.4;
      if (Math.abs(x - cat.x - cat.size * 0.08) < cat.size * 0.24) continue; // never across the eyes
      pen.light(path([[x + lean, floor - room(x)], [x + lean + wide * 0.5, floor - room(x)], [x + wide * 0.6, floor + 12], [x - wide * 0.15, floor + 12]]), fade(g, 0, floor - room(x) * 0.42, 0, floor, 0, k, k * 0.8));
    }
  });
  drawGround(g, scene);
}

/** A few trees stand forward in the light, clear of the lynx. */
export function drawNear(g, { w, h, top, floor, lit, narrow }) {
  for (const [x, k, seed] of narrow ? [[0.03, 0.86, 3], [0.98, 0.9, 6]] : [[0.03, 0.9, 3], [0.955, 0.95, 6]]) {
    const base = floor + (h - floor) * (0.2 + 0.4 * k);
    spruce(g, { x: x * w, base, height: (base - top(x * w)) * k, seed, tiers: narrow ? 10 : 17, lit });
  }
}

/** What opens round the lynx: mist, which lets a little through of the trees that slide by
 *  behind it, and on pale paper some trunks further in. */
export function drawClearing(g, scene) {
  const { floor, top, cat: { x, size }, lit } = scene, left = x - size * 1.2, high = floor - size * 1.5;
  const pen = pens(g, lit), box = (l, r, y) => path([[l, y], [r, y], [r, floor + 3], [l, floor + 3]]);
  if (lit === COVER) pen.dark(box(left, left + size * 2.4, high), fade(g, 0, high, 0, floor, 0, 0.7, 0.88)); // never all of it, or the mist would end in a line
  if (lit !== true) for (const [at, wide, k] of [[-0.84, 0.05, 0.5], [-0.7, 0.022, 0.3], [-0.41, 0.036, 0.34], [0.34, 0.022, 0.26], [0.5, 0.046, 0.42], [0.8, 0.034, 0.45]]) {
    const l = x + at * size, y = Math.max(high, top(l) + size * 0.34); // never above the ridges, not even when they are low
    pen.dark(box(l, l + wide * size, y), fade(g, 0, y, 0, y + size * 0.5, 0, k));
  }
  drawGround(g, scene);
}

/** Two eyes in the dark, where the lynx's own are. */
export function drawEyes(g, { cat: { x, y, size }, lit }, look, blink) {
  const pen = pens(g, lit), s = size / 113, shut = 1 - blink;
  if (shut < 0.15) return;
  for (const side of [-1, 1]) {
    const cx = x + (9 + side * 7.4 + look * 1.6) * s, cy = y - 77 * s, a = 5.4 * s, b = 4.6 * s * shut;
    pen.light(path(spline([[cx - side * a, cy + b * 0.75], [cx - side * a * 0.1, cy - b * 0.75], [cx + side * a, cy - b * 0.6], [cx + side * a * 0.2, cy + b]], true)), 1);
    pen.dark(path(oval(cx + look * a * 0.28, cy, 1.5 * s, 2.2 * s * shut)), 1);
  }
}

// ---- the lynx, sitting; only its head ever moves ----
export const COAT = 0.36, ALL = [[-300, -300], [300, -300], [300, 300], [-300, 300]];

// The face from the front. (0, 0) is between the eyes; about 118 wide, from the tips of
// the tufts at y = -96 to the points of the ruff at y = 68. `turn` moves the features round. `grain` is how far
// apart the dots will be: nothing that matters is drawn finer.
export function face(g, pen, lit, grain, look, blink) {
  const turn = look * 0.45, T = turn * 11, all = path(ALL);
  const both = (draw) => { draw(-1); draw(1); };
  const X = (s, x) => s * x * (1 - s * turn * 0.16); // the far side narrows
  // Ears: broad at the root, black at the edge, with a tuft half as long again.
  const ears = [-1, 1].map((s) => {
    const m = (...pts) => pts.map(([x, y, ...r]) => [X(s, x) - turn * 3, y, ...r]);
    return [
      path(limb(...m([31, -54, 5.2], [34, -68, 3.9], [38, -81, 2.8], [44, -95, 0.9]))),
      path([...spline(m([7, -26], [16, -45], [33, -64], [42, -43], [46, -14])), ...m([25, -10])]),
      path(spline(m([17, -30], [22, -43], [32, -55], [37.5, -40], [39.5, -20]))),
    ];
  });
  const cheek = (s) => [[22, -32], [42, -18], [49, 2], [57, 22], [59, 42], [50, 64], [37, 57], [25, 60], [13, 51]].map(([x, y]) => [X(s, x), y]);
  const ruff = path(furry(blob([0, -37], ...cheek(1), [0, 54], ...cheek(-1).reverse()), (_, y) => (y > -6 ? -clamp((y + 10) / 26) * 4.6 : 0)));
  for (const [tuft, ear] of ears) { pen.cut(tuft, 4); pen.cut(ear, 4); }
  pen.cut(ruff, 4);
  for (const [tuft, ear, inner] of ears) { pen.solid(ear); pen.solid(inner, lit ? 0.3 : 0.12); pen.solid(tuft); }
  pen.lay(ruff, 0.2);
  pen.inside(ruff, () => {
    pen.dark(all, fade(g, -30, 0, 60, 26, 0, 0.1, 0.4));
    both((s) => { // black bars run down it, from behind the eye and from the jaw
      pen.dark(path(limb([X(s, 37), 1, 1.2], [X(s, 46), 15, 3.2], [X(s, 48), 33, 3.6], [X(s, 43), 54, 0.9])), 0.92);
      pen.dark(path(limb([X(s, 31), 21, 0.8], [X(s, 36), 32, 2.6], [X(s, 34), 50, 0.8])), 0.85);
    });
  });
  // The skull, darker than the ruff it sits in.
  const skull = path(blob([0, -34], [20, -33], [X(1, 38), -19], [X(1, 40), -2], [X(1, 33), 15], [T + 22, 29], [T, 38], [T - 22, 29], [X(-1, 33), 15], [X(-1, 40), -2], [X(-1, 38), -19], [-20, -33]));
  pen.lay(skull, COAT + 0.06);
  pen.inside(skull, () => {
    pen.dark(all, fade(g, -22, -30, 40, 22, 0, 0.12, 0.5));
    pen.light(all, glow(g, -16, -20, 26, 0.45, 0));
    both((s) => {
      for (const [a, b] of [[4, 7], [12, 18]]) pen.darkLine(open([T + s * a, -15], [T * 0.8 + (s * (a + b)) / 2, -24], [T * 0.6 + s * b, -33]), 2.8, 0.75);
      pen.light(path(oval(T + s * 19, -11, 10, 3.2, s * 0.3)), 0.85); // white round the eyes
      pen.light(path(oval(T + s * 22, 9, 10, 4.4, -s * 0.35)), 0.8);
    });
    pen.light(path(blob([T - 5, -12], [T + 1, -13], [T + 2, 10], [T - 6, 10])), 0.35); // the bridge of the nose
    pen.dark(path(blob([T + 4, -10], [T + 9, -2], [T + 8, 12], [T + 4, 10])), 0.3);
  });
  // The muzzle: two white pads and a chin.
  const muzzle = path(blob([T, 9], [T + 13, 13], [T + 22, 23], [T + 18, 33], [T + 9, 36], [T + 8, 43], [T, 46], [T - 8, 43], [T - 9, 36], [T - 18, 33], [T - 22, 23], [T - 13, 13]));
  pen.lay(muzzle, 0.03);
  pen.inside(muzzle, () => pen.dark(all, fade(g, T - 2, 22, T + 24, 38, 0, 0.1, 0.55)));
  both((s) => pen.darkLine(open([T, 28], [T + s * 6, 34.5], [T + s * 16, 32.5]), 2.6, 0.95));
  pen.darkLine(open([T, 22], [T, 29]), 2.4, 0.95);
  pen.lay(path(blob([T - 9.5, 13], [T, 11], [T + 9.5, 13], [T + 5.5, 20.5], [T, 24.5], [T - 5.5, 20.5])), 0.88);
  // The eyes: pale, ringed in black, with a line running down beside the nose. Slanted,
  // the inner corner low, the upper lid nearly straight: a steady look. Larger than a
  // lynx has them, so that each keeps a few pale dots round its pupil.
  both((s) => {
    const x = T + s * 19.5 * (1 - s * turn * 0.12), y = -2, o = 1 - blink, more = clamp(grain - 3, 0, 3);
    const lid = (big) => {
      const inner = [x - s * (12 + big * 1.4), y + 6 + big * 0.7], outer = [x + s * (12 + big), y - 4.5 + blink * 5];
      return path([...spline([inner, [x - s * 5, y - (4 + big) * o + 4.5 * blink], [x + s * 5, y - (7 + big) * o + 3.5 * blink], outer]), ...spline([outer, [x + s * 6.5, y + 5.5 + big], [x - s * 3.5, y + 8 + big], inner])]);
    };
    pen.dark(lid(more + grain * 0.95), 1);
    pen.darkLine(open([x - s * 14, y + 8], [x - s * 13, y + 16]), 3, 0.85);
    pen.darkLine(open([x + s * 13, y - 3], [x + s * 19, y + 2]), 2.6, 0.7);
    if (o < 0.15) return;
    // No white shows in a cat's eye: a pale iris fills it, and a dark pupil tells where it looks.
    const eye = lid(more);
    pen.lay(eye, 0);
    pen.inside(eye, () => pen.dark(path(oval(x + look * 4, y + 0.5, Math.max(3.4, grain * 0.62), Math.max(5.2, grain * 0.8))), 1));
  });
}

function body(g, pen, lit) {
  const all = path(ALL), toes = (x) => { for (const d of [3.4, 7]) pen.darkLine(open([x + d, -5], [x + d + 0.8, -0.8]), 0.9, 0.8); };
  // The short tail; its black tip stands clear of the grey, so that it shows on blue too.
  const tail = path(limb([-30, -8, 5], [-41, -7, 4.4], [-47, -9.5, 4], [-50.5, -15.5, 3.4])), tip = path(limb([-46.5, -9, 4.4], [-49, -12.5, 4.6], [-50.5, -17, 3]));
  pen.cut(tail, 1); pen.lay(tail, COAT); pen.cut(tip, lit ? 1.5 : 0); pen.solid(tip);
  const trunk = path(furry(blob([-6, -70], [-17, -57], [-28, -40], [-36, -22], [-36, -7], [-28, -0.6], [-8, -0.6], [8, -6], [22, -22], [31, -40], [31, -56], [26, -70], [10, -78]), (x, y) => (x > 14 && y > -64 && y < -20 ? -1.6 : 0)));
  const far = path(limb([23, -46, 8], [25, -24, 6], [26, -7, 5.4]), paw(28.5, -4.4, 8, 4.5));
  pen.cut(trunk, 1.1); pen.cut(far, 1);
  pen.lay(far, 0.52); toes(28);
  pen.lay(trunk, COAT);
  pen.inside(trunk, () => {
    pen.light(all, fade(g, -34, -44, -4, -28, 0.5, 0.25, 0));
    pen.dark(all, fade(g, -4, -20, 26, -14, 0, 0.55));
    pen.light(path(blob([8, -66], [24, -66], [29, -50], [24, -34], [15, -28], [9, -44])), 0.62); // bib
    pen.dark(all, glow(g, 15, -60, 19, 0.55, 0.3, 0)); // shade under the ruff
    pen.dark(path(blob([-2, -16], [6, -30], [8, -6], [0, -2])), 0.4);
    const rnd = random(5); // small dark spots in uneven rows
    for (let row = 0, y = -62; y < -8; row++, y += 5.5) for (let x = -33 + (row % 2) * 3.7; x < 6; x += 7.4) {
      const r = 1.05 + rnd() * 0.6;
      pen.dark(path(oval(x + rnd() * 3 - 1.5, y + rnd() * 2.4 - 1.2, r * (1.25 + rnd() * 0.75), r, -0.9)), 0.88);
    }
    pen.darkLine(open([-17, -36], [-6, -35], [2, -25], [2, -13], [-3, -8]), 2.2, 0.62); // the haunch
  });
  const hind = path(paw(-1, -4.6, 12, 4.9)), fore = path(limb([13, -46, 6.5], [13.5, -30, 7.2], [14, -16, 5.9], [14, -6, 5.6]), paw(16.5, -4.6, 8.6, 4.8));
  pen.cut(hind, 0.8); pen.lay(hind, 0.24); toes(1.5);
  pen.inside(path([[-20, -36], [40, -36], [40, 2], [-20, 2]]), () => {
    pen.cut(fore, 0.8); pen.lay(fore, 0.27);
    pen.inside(fore, () => {
      pen.dark(all, fade(g, 11, 0, 21, 2, 0, 0.5));
      for (const [x, y] of [[10.5, -30], [16, -27], [11.5, -22], [16, -18], [11.5, -14], [15.5, -10.5]]) pen.dark(path(oval(x, y, 1.6, 1.2, -0.2)), 0.88);
    });
    toes(16);
  });
}

/** (cat.x, cat.y) is the ground under the middle of its body, and size its height from there
 *  to the tips of the tufts. */
const onLynx = (g, { x, y, size }, draw) => {
  g.save();
  g.translate(x, y);
  g.scale(size / 113, size / 113);
  draw();
  g.restore();
};
export const HEAD = 0.43; // a little large for its body, so that its face has dots enough
const head = (g, pen, { cat, lit }, look, blink) => { g.translate(9, -77); g.scale(HEAD, HEAD); face(g, pen, lit, ((cat.pitch * 113) / cat.size) / HEAD, look, blink); };
/** All of it but the head, which leaves room for one. */
export function drawBody(g, scene) {
  const { cat, lit } = scene, edge = cutter(g, 4, lit);
  onLynx(g, cat, () => { body(g, edge, lit); head(g, edge, scene, 0, 0); });
  onLynx(g, cat, () => body(g, pens(g, lit), lit));
}
/** look -1..1 is to the reader's left or right; blink 1 is shut. */
export const drawHead = (g, scene, look, blink) => onLynx(g, scene.cat, () => head(g, pens(g, scene.lit), scene, look, blink));
