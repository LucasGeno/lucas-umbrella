// The surprise: the lynx from the forest walks along the lower edge of the window, once.
// It comes in from the left, stops to look at the reader, and goes. js/landing.js loads
// this when somebody has played with all three pictures in the bands.
//
// The dots stay on a grid fixed to the window and the lynx moves beneath them, as in the
// forest. So a paw on the ground prints the same dots until it is lifted: it cannot slide.
// Lengths are in the drawing's own unit, of which the lynx is about 120 high.
import { press, ROW, sizeOf } from "./print.js";
import { ALL, blob, clamp, COAT, COVER, cutter, ease, face, fade, furry, glow, HEAD, lerp, limb, open, oval, path, pens, random, spline } from "./wood.js";

const TAU = Math.PI * 2;

// ---- the walk ----
const TICK = 1 / 120;
const HASTE = 270;              // how fast it sets off and stops, in units a second, a second
const NOSE = 84, TAIL = 66;     // how far it reaches before and behind the middle of its body
const LOOK = 1.3;               // s it stands and looks
// Hind and fore leg of the far side, then of the near side: where in the cycle each is.
// A walking cat follows each hind paw with the fore paw of the same side. `rest` is where
// a paw stands when all is still, so that all four can be seen.
const LEGS = [{ hind: true, lag: 0.5, rest: 12 }, { lag: 0.5, rest: 9 }, { hind: true, lag: 0, rest: -7 }, { lag: 0, rest: -4 }];

/** The lynx crossing a window `wide` across, which stops at about `middle`. Each paw stays
 *  where it was put down until it is lifted, whatever the body does meanwhile. */
export function makeWalk(wide, middle) {
  const pace = clamp((wide + NOSE + TAIL) / 5.5, 105, 330); // quicker across a wide window
  const it = { x: -NOSE - 300, v: pace, phase: 0, gone: false, front: 0, blink: 0, stood: 0, paws: LEGS.map(() => ({ x: -NOSE - 300, y: 0, heel: 0, down: true })) };
  let stop = middle, leaving = false;

  const tick = () => {
    // It slows down in time to stand at `stop`, and sets off once it has turned its head.
    const want = leaving ? (it.front < 0.6 ? pace : 0) : Math.min(pace, Math.sqrt(2 * HASTE * Math.max(0, stop - it.x)));
    it.v += clamp(want - it.v, -2 * HASTE * TICK, HASTE * TICK);
    it.x += it.v * TICK;
    if (!leaving && stop - it.x < 0.2) { it.x = stop; it.v = 0; it.stood += TICK; }
    if (it.stood > LOOK) leaving = true;
    it.front = clamp(it.front + (!leaving && stop - it.x < 34 ? TICK : -TICK) / 0.4);
    it.blink = Math.sin(Math.PI * clamp((it.stood - 0.62) / 0.24));

    // The faster it goes, the longer its steps, the shorter each paw is down, and the
    // nearer the walk comes to a trot, in which opposite legs move together.
    const { v, x } = it, quick = ease(v, 110, 260), stride = Math.min(140, 40 + 0.44 * v), down = lerp(0.64, 0.5, quick), reach = (stride * down) / 2;
    it.phase += (v / stride) * TICK;
    it.quick = quick;
    LEGS.forEach(({ hind, lag, rest }, i) => {
      const paw = it.paws[i], p = (((it.phase - lag - (hind ? 0 : lerp(0.25, 0.46, quick))) % 1) + 1) % 1;
      if (p < down) paw.done = false;
      if (paw.down) {
        const behind = x - paw.x;
        paw.y = 0;
        paw.heel = 0.75 * ease(behind, 9, 32);
        // Standing, it shifts a paw that came down in an awkward place, one at a time.
        const lift = v < 20 ? !leaving && Math.abs(behind + rest) > 6 && it.paws.every((other) => other.down) : (p >= down && !paw.done) || behind > 36;
        if (!lift || (behind < 42 && !it.paws.some((other) => other !== paw && other.down))) return; // the last one waits
        Object.assign(paw, { down: false, done: true, from: paw.x, up: paw.heel, way: 0 });
      }
      // In the air: towards where the body will want it. A lynx that stops still puts it down.
      const rate = Math.max(v / stride / (1 - down), 3.2), left = (1 - paw.way) / rate;
      paw.way = Math.min(1, paw.way + rate * TICK);
      const to = Math.min(x + v * left, leaving ? Infinity : stop) + lerp(rest, reach, ease(v, 0, 90)), k = paw.way;
      paw.x = lerp(paw.from, to, k * k * (3 - 2 * k));
      paw.y = -lerp(6, 9.5, quick) * Math.sin(Math.PI * k ** 0.85);
      paw.heel = lerp(paw.up, -0.12, ease(k, 0.3, 1));
      if (k === 1) Object.assign(paw, { down: true, y: 0 });
    });
    it.gone = leaving && x > wide + TAIL;
  };
  while (it.x < -NOSE) tick(); // in step before anybody sees it
  let owed = 0;
  return Object.assign(it, {
    step(dt) { for (owed += dt; owed >= TICK && !it.gone; owed -= TICK) tick(); },
    /** The window changed. It never turns back, and never stops dead. */
    resize(to, middle) { wide = to; if (!leaving && !it.stood) stop = middle(it.x + (it.v * it.v) / (2 * HASTE)); },
  });
}

// ---- the drawing: it faces right, (0, 0) is the ground under the middle of its body ----
/** Two bones from a to b, bent towards `side`; returns the joint. */
const joint = ([ax, ay], [bx, by], l1, l2, side) => {
  const d = clamp(Math.hypot(bx - ax, by - ay), Math.abs(l1 - l2) + 0.1, l1 + l2 - 0.1);
  const a = Math.atan2(by - ay, bx - ax) + side * Math.acos(clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1));
  return [ax + Math.cos(a) * l1, ay + Math.sin(a) * l1];
};
/** The bones of a leg whose paw is `x` away from where it stands at rest. */
export const bones = (hind, { x, y, heel }, bob = 0) => {
  const paw = [(hind ? -35 : 30) + x, -4.4 + y], [u, v] = hind ? [-7, -16] : [-3.5, -11];
  const hip = [(hind ? -33 : 27) + x * (hind ? 0.16 : 0.34), (hind ? -55 : -52) + bob]; // the shoulder blade goes along with the paw
  const ankle = [paw[0] + u * Math.cos(heel) - v * Math.sin(heel), paw[1] + u * Math.sin(heel) + v * Math.cos(heel)];
  const long = hind ? [22, 27] : [20, 24];
  return { paw, hip, ankle, long, knee: joint(hip, ankle, ...long, hind ? -1 : 1) };
};
const between = (a, b, t, off = 0) => [lerp(a[0], b[0], t) + off, lerp(a[1], b[1], t)];
const leg = (hind, pose, bob) => {
  const l = bones(hind, pose, bob), { hip, knee, ankle, paw } = l;
  const foot = oval(paw[0] + 2.4, paw[1] + 0.4, 8.6, 4.7, pose.heel * 0.6).map(([x, y]) => [x, Math.min(y, -0.1)]);
  l.shape = [limb(...(hind
    ? [[...hip, 14], [...knee, 9.6], [...between(knee, ankle, 0.6), 6.4], [...ankle, 5], [...paw, 4.7]]
    : [[...hip, 11], [...knee, 7.8], [...between(knee, ankle, 0.55), 5.8], [...ankle, 5.2], [...paw, 5]])), foot];
  return l;
};
const toes = (pen, [x, y]) => { for (const d of [3.4, 7]) pen.darkLine(open([x + d, y - 0.6], [x + d + 0.8, y + 3.6]), 0.9, 0.8); };

/** The head from the side. (0, 0) is the middle of the skull. */
function profile(g, pen, lit) {
  const all = path(ALL), ear = (x, y, k) => {
    const at = (...pts) => pts.map(([a, b, r]) => [x + a * k, y + b * k, ...(r ? [r] : [])]);
    return [path(spline(at([-6.5, 3], [-6.5, -5], [-1.5, -13.5], [4, -6], [7, 1.5]))), path(limb(...at([-1.6, -10, 1.8], [-1.9, -14.5, 1.4], [-2.6, -18.5, 1.2], [-4.2, -22.5, 0.5]))), path(spline(at([-3.4, 0], [-3.6, -4.5], [-1.3, -8.8], [2, -4], [3.7, 0.5])))];
  };
  const far = ear(4, -11, 0.86), near = ear(-5.5, -9.5, 1.06);
  const skull = path(furry(blob([-13, -4], [-8, -11], [-1, -13.6], [5.5, -11.6], [9.4, -7.4], [13, -3.8], [16.2, -1.2], [16.6, 3.4], [15, 8.4], [10, 11.6], [6, 13.6], [4.5, 18], [0, 21.5], [-5, 21], [-9, 24], [-14, 18], [-17, 10], [-16, 2]), (x, y) => (y > 6 && x < 7 ? -2 : 0)));
  for (const p of [far[0], far[1], near[0], near[1], skull]) pen.cut(p, 1.2);
  pen.solid(far[0], 0.9); pen.solid(far[1]);
  pen.lay(skull, COAT);
  pen.inside(skull, () => {
    pen.light(all, glow(g, 0, -11, 13, 0.45, 0));
    pen.light(path(blob([17, 0], [11.5, 0.4], [7, 3.5], [6, 9], [10, 13], [17, 8])), 0.95);   // muzzle and chin
    pen.light(path(blob([4, 9], [-4, 4], [-11, 8], [-12, 17], [-6, 22], [3, 18])), 0.7);       // ruff
    pen.dark(path(limb([2.6, -1, 0.6], [-4, 2.6, 1.6], [-8.2, 10, 2.1], [-8.6, 20.5, 0.6])), 0.95);
    pen.dark(path(limb([3, 6.6, 0.4], [-0.4, 11.4, 1.4], [-1.6, 18.5, 0.4])), 0.85);
    pen.darkLine(open([16, 5], [12.6, 6.9], [8.6, 6.4]), 1.2, 0.9);
    pen.dark(path(blob([13.2, -3.4], [17.4, -1.8], [17.4, 2], [14.4, 1.6])), 1);               // nose
  });
  // One eye, larger than life, for it is only a few dots.
  pen.dark(path(blob([11.4, -0.8], [8, -7.4], [1.8, -5.4], [5, 0.2])), 1);
  pen.light(path(oval(6.7, -3.3, 2.5, 1.9, 0.25)), 1);
  pen.solid(near[0]); pen.solid(near[2], lit ? 0.3 : 0.15); pen.solid(near[1]);
}

/** `pose`: the paws, from where they stand at rest; how far the head has turned to the
 *  reader (`front`, 0 to 1); `blink`; `phase` and `quick` of the walk, and how much it `moves`.
 *  `high` is where the middle of the raised head is, `grain` how far apart the dots will be. */
export function drawWalker(g, pen, lit, { paws, front, blink, phase, quick, moves, high, grain }) {
  const all = path(ALL), wave = Math.sin(phase * TAU * 2) * moves, bob = 1.5 * wave + 2.4 * quick * moves, sway = Math.sin(phase * TAU) * 1.8 * moves;
  const legs = paws.map((p, i) => leg(LEGS[i].hind, p, bob));
  for (const l of legs.slice(0, 2)) { // the far pair, in the shade of the body
    const p = path(...l.shape);
    pen.cut(p, 1);
    pen.lay(p, 0.66);
    pen.inside(p, () => { pen.dark(all, fade(g, 0, -45, 0, -20, 0.55, 0)); pen.light(all, fade(g, 0, -14, 0, 0, 0, 0.3)); });
    toes(pen, l.paw);
  }
  // The short tail; its black tip stands clear of the grey, so that it shows on blue too.
  const stump = [[-42, -67 + bob, 5.2], [-50, -66 + bob, 4.6], [-55.5 + sway * 0.3, -60.5 + bob, 4.3], [-57.5 + sway, -53 + bob, 3.6]];
  const tail = path(limb(...stump)), tip = path(limb([-55.2 + sway * 0.3, -61 + bob, 4.8], [-56.8 + sway * 0.7, -56.5 + bob, 5], [-57.5 + sway, -52 + bob, 3.6]));
  pen.cut(tail, 1); pen.lay(tail, COAT); pen.cut(tip, lit ? 1.5 : 0); pen.solid(tip);

  const [, , hind, fore] = legs, raised = ease(front), head = [lerp(55, 47, raised), lerp(-76 + bob * 0.5 + Math.sin(phase * TAU * 2 - 1) * moves, high, raised)], neck = head[1] + 82;
  const hump = (fore.hip[0] - 27) * 0.5; // the shoulder blade moves under the coat
  const line = blob(
    [-47, -61], [-42, -71], [-31, -74.5], [-16, -72.5], [0, -70.5], [14 + hump, -71.5], [25 + hump, -74.5], [35, -82 + neck], [48, -84 + neck], [55, -74 + neck], [52, -60], [45, -46],
    [36, -36], [24, -32], [8, -32.5], [-8, -35], [-22, -40], [-36, -45], [-46, -50],
  ).map(([x, y]) => [x, y + bob]);
  const trunk = path(furry(line, (x, y) => (y > -48 && x < 40 ? -1.5 : x > 40 && y > -72 ? -1.6 : 0))), near = path(...hind.shape, ...fore.shape);
  pen.cut(trunk, 1.2); pen.cut(near, 1.2);
  pen.lay(trunk, COAT); pen.lay(near, COAT);
  const both = (draw) => { pen.inside(trunk, draw); pen.inside(near, draw); };
  pen.inside(trunk, () => {
    pen.light(all, fade(g, -6, -77, 4, -48, 0.42, 0.3, 0));     // light on the back
    pen.dark(all, fade(g, 0, -52, 0, -31, 0, 0.42));            // shade under the belly
    pen.dark(all, glow(g, 45, -56 + bob, 17, 0.35, 0));         // and under the chin
    pen.light(path(blob([44, -66], [54, -68], [50, -54], [42, -42], [36, -40], [40, -54])), 0.5);
  });
  pen.lay(near, COAT);
  pen.inside(near, () => {
    pen.light(all, fade(g, -6, -77, 4, -48, 0.42, 0.3, 0));
    for (const l of [hind, fore]) { // each leg rounds off into shade on its right
      const m = between(l.knee, l.ankle, 0.5);
      pen.darkLine(open([l.knee[0] + 7, l.knee[1]], [m[0] + 6, m[1]], [l.ankle[0] + 5.5, l.ankle[1]]), 3, 0.32);
      pen.light(path(oval(l.paw[0] + 1, l.paw[1], 8, 4)), 0.45);
      for (const [t, off, r] of [[0.05, -3.5, 1.5], [0.1, 3, 1.5], [0.42, -1.4, 1.4], [0.55, 2.6, 1.3], [0.85, -1, 1.3]]) pen.dark(path(oval(...between(l.knee, l.ankle, t, off), r * 1.35, r)), 0.88);
    }
  });
  both(() => {
    // The thigh and the shoulder stand out from the flank.
    const h = hind.hip[0] + 33, f = fore.hip[0] - 27;
    pen.darkLine(open([-17 + h, -62 + bob], [-12 + h, -50 + bob], [-17 + h, -38 + bob]), 2.2, 0.42);
    pen.darkLine(open([12 + f, -60 + bob], [11 + f, -48 + bob], [15 + f, -37 + bob]), 2, 0.38);
    const rnd = random(8); // small dark spots in uneven rows
    for (let row = 0, y = -70; y < -40; row++, y += 6.2) for (let x = -45 + (row % 2) * 4; x < 36; x += 8) {
      const r = 1.3 + rnd() * 0.6;
      pen.dark(path(oval(x + rnd() * 3 - 1.5, y + rnd() * 2.4 - 1.2 + bob, r * (1.25 + rnd() * 0.75), r, -0.2)), 0.88);
    }
  });
  for (const l of [hind, fore]) toes(pen, l.paw);

  // It turns its head: the side of it narrows, and then the face comes round.
  g.save();
  g.translate(...head);
  if (front < 0.5) {
    g.rotate(0.08 * (1 - raised) + 0.02 * wave);
    g.scale(1.14 * (1 - 0.3 * ease(front, 0, 0.5)), 1.14);
    profile(g, pen, lit);
  } else {
    const away = 1 - ease(front, 0.5, 1);
    g.translate(3 * away, 0);
    g.scale(HEAD * (1 - 0.12 * away), HEAD);
    face(g, pen, lit, grain / HEAD, 1.3 * away, blink);
  }
  g.restore();
}

// ---- the print ----
const PITCH = 3;                // px from dot to dot: whole pixels, so that the canvas can move with the grid
const LEAP = 4 * PITCH;         // it moves in steps of this, whole at any common zoom
const FINE = 3;                 // samples from one dot to the next
const ROOM = 100;               // units drawn to either side of the middle of its body
const EYE = 19.5 * HEAD;        // from the middle of its face to an eye
const EDGE = 4;                 // units of bare paper round it, which part it from whatever it passes
const scratch = (w, h) => { const canvas = document.createElement("canvas"); canvas.width = w; canvas.height = h; return canvas.getContext("2d", { willReadFrequently: true }); };

/** Sends the lynx along the lower edge of the window, and tidies up after it. `lit()`,
 *  `still` and `pace` are as for the forest. */
export function stroll({ lit, still, pace }) {
  const strip = document.createElement("div"), canvas = document.createElement("canvas");
  strip.className = "stroll";
  strip.setAttribute("aria-hidden", "true");
  strip.append(canvas);
  document.body.append(strip);

  // As large as puts its eyes a whole number of dots apart, on one row, when it stands and looks.
  const across = () => strip.clientWidth, small = across() < 700 || innerHeight < 500;
  const unit = ((small ? 6 : 7) * PITCH) / (2 * EYE), height = Math.ceil(128 * unit), floor = height - 1;
  const row = Math.round((floor - 83 * unit - PITCH / 2) / (PITCH * ROW)), level = PITCH / 2 + row * PITCH * ROW, high = (level - floor) / unit + 1.5 * HEAD;
  const width = Math.ceil((2 * ROOM * unit) / LEAP + 1) * LEAP;
  /** Where to stop, from `least` on, so that its left eye is on a dot. */
  const stopAt = (least) => {
    const off = (row % 2 ? 1 : 0.5) * PITCH, eye = (47 - EYE) * unit;
    return (Math.ceil((Math.max(across() * 0.5 - 24 * unit, least * unit) + eye - off) / PITCH) * PITCH + off - eye) / unit;
  };
  canvas.style.width = `${width}px`; canvas.style.height = strip.style.height = `${height}px`;
  const fine = FINE / PITCH, sheet = scratch(width * fine, height * fine), under = scratch(1, 1);
  const nudge = [0.25, Math.floor(level * fine) + 0.5 - level * fine]; // of a sample: puts the middle of one on each eye

  let wide = across(), printed = 0, last = performance.now(), was = "";
  const walk = makeWalk(wide / unit, stopAt(0));
  const print = () => {
    const x = walk.x * unit, from = Math.floor((x - ROOM * unit) / LEAP) * LEAP, dark = lit(), { color, outlineColor } = getComputedStyle(canvas);
    const key = [x, walk.paws.map((p) => [p.x, p.y, p.heel]), walk.front, Math.round(walk.blink * 4), color, outlineColor, devicePixelRatio].join();
    if (key === was) return;
    was = key;
    const pose = {
      ...walk, blink: Math.round(walk.blink * 4) / 4, moves: ease(walk.v, 0, 70), high, grain: PITCH / unit,
      paws: walk.paws.map((p, i) => ({ ...p, x: p.x - walk.x + (i < 2 ? 2 : 0) })),
    };
    const draw = (g, scale, pen, how, [right, down] = [0, 0]) => {
      g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = "source-over";
      g.clearRect(0, 0, g.canvas.width, g.canvas.height);
      g.setTransform(scale * unit, 0, 0, scale * unit, scale * (x - from) + right, scale * floor + down);
      drawWalker(g, pen, how, pose);
      g.setTransform(1, 0, 0, 1, 0, 0);
    };
    draw(sheet, fine, pens(sheet, dark), dark, nudge);
    const w = sheet.canvas.width, line = w * 4, px = sheet.getImageData(0, 0, w, sheet.canvas.height).data;
    const { dot, end } = press(canvas, width, height);
    for (let r = 0, v = PITCH / 2; v < height; r++, v += PITCH * ROW) for (let u = r % 2 ? PITCH : PITCH / 2; u < width; u += PITCH) {
      const i = Math.floor(v * fine) * line + Math.floor(u * fine) * 4 + 3; // with a little of what is round it
      dot(u, v, PITCH * sizeOf((2 * px[i] + (px[i - 4] ?? 0) + (px[i + 4] ?? 0) + (px[i - line] ?? 0) + (px[i + line] ?? 0)) / 6 / 255));
    }
    end();
    // Beneath the dots its own piece of paper, a little larger than it is: so the same ink
    // reads on paper, on a blue band and over words.
    const density = canvas.width / width;
    if (under.canvas.width !== canvas.width) { under.canvas.width = canvas.width; under.canvas.height = canvas.height; }
    draw(under, density, cutter(under, EDGE, COVER), COVER);
    under.globalCompositeOperation = "source-in"; under.fillStyle = outlineColor;
    under.fillRect(0, 0, canvas.width, canvas.height);
    const c = canvas.getContext("2d");
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.globalCompositeOperation = "destination-over";
    c.drawImage(under.canvas, 0, 0);
    c.globalCompositeOperation = "source-over";
    canvas.style.transform = `translate(${from}px)`;
  };
  const tick = (now) => {
    if (walk.gone || still.matches) return strip.remove();
    requestAnimationFrame(tick); // which sleeps while nobody sees the page
    if (now - printed < pace - 2) return;
    printed = now;
    if (across() !== wide) { wide = across(); walk.resize(wide / unit, stopAt); }
    walk.step(clamp((now - last) / 1000, 0, 0.1));
    last = now;
    print();
  };
  requestAnimationFrame(tick);
}
