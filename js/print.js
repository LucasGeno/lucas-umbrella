// Prints a drawing from js/pictures.js as halftone dots on a triangular grid.
import { pictures } from "./pictures.js";

export const ROW = 0.866;       // rows are this much of the pitch apart
const EDGE = 4;                 // room for the art that reaches past its 100 x 100 box
export const SIDE = 324;
const SCALE = SIDE / (100 + 2 * EDGE);
const WIDEST = 1 / 3;           // the most room a drawing asks for beside its box, in parts of it
const BATCH = 240;              // many short paths fill far faster than one long one
let sheet = null; // the drawing, small, before it is dots
const paper = () => {
  if (sheet) return sheet;
  const canvas = document.createElement("canvas");
  canvas.width = SIDE * (1 + WIDEST);
  canvas.height = SIDE;
  return (sheet = canvas.getContext("2d", { willReadFrequently: true }));
};

/** Whether this browser gives back what was drawn: a known patch beside an empty one. */
export function canPrint() {
  try {
    const c = paper();
    c.clearRect(0, 0, 16, 8);
    c.fillStyle = "#000";
    c.fillRect(0, 0, 8, 8);
    const { data } = c.getImageData(0, 0, 16, 8);
    for (let i = 0; i < 128; i++) if (Math.abs(data[i * 4 + 3] - (i % 16 < 8 ? 255 : 0)) > 4) return false;
    return true;
  } catch { return false; }
}

/** How large a dot is for its ink, as a part of the pitch. Solid ink closes the gaps. */
export const sizeOf = (ink) => (ink > 0.93 ? 0.59 : ink < 0.03 ? 0 : Math.sqrt(ink) * 0.56);
export const SIZE = Float32Array.from({ length: 256 }, (_, i) => sizeOf(i / 255));

/** Draws picture `name` (or only `clip` of it, in sheet pixels) and returns its pixels. */
export function inkOf(name, lit, pose, room = 0, after = false, clip = null) {
  const more = Math.round(room * SIDE), wide = SIDE + more, left = after ? 0 : more;
  const x = clip ? clip.x : 0, y = clip ? clip.y : 0, w = clip ? clip.w : wide, h = clip ? clip.h : SIDE;
  const sheet = paper();
  sheet.clearRect(x, y, w, h);
  sheet.save();
  sheet.translate(left, 0);
  sheet.scale(SCALE, SCALE);
  sheet.translate(EDGE, EDGE);
  const view = clip && { x: (x - left) / SCALE - EDGE, y: y / SCALE - EDGE, w: w / SCALE, h: h / SCALE };
  pictures[name](sheet, lit, pose, view);
  sheet.restore();
  return { px: sheet.getImageData(x, y, w, h).data, x, y, w, h, wide, left };
}

/** Draws picture `name` and returns how large the dot at (x, y) is, as a part of
 *  the pitch. x and y run from 0 to 1 across the picture, and x from less than 0
 *  or to more than 1 when there is `room` to its left or, if `after`, to its right. */
export function radii(name, lit, pose, room = 0, after = false) {
  const { px, wide, left } = inkOf(name, lit, pose, room, after);
  return (x, y) => SIZE[px[(Math.floor(y * SIDE) * wide + left + Math.floor(x * SIDE)) * 4 + 3]];
}

/** Clears the canvas, sized to its box, and hands over a function that puts a dot
 *  on it, in CSS pixels, and one that ends the print. */
export function press(canvas, width, height) {
  // Large dots are sharp enough at two pixels to one.
  const density = Math.min(devicePixelRatio || 1, width > 300 ? 2 : 3);
  const w = Math.round(width * density), h = Math.round(height * density);
  if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
  const c = canvas.getContext("2d");
  c.setTransform(density, 0, 0, density, 0, 0);
  c.clearRect(0, 0, width, height);
  // The resolved colour: a canvas remembers what a keyword like CanvasText meant before.
  c.fillStyle = getComputedStyle(canvas).color;
  c.beginPath();
  let held = 0;
  return {
    dot(x, y, r) {
      if (r < 0.2) return;
      c.moveTo(x + r, y);
      c.arc(x, y, r, 0, 6.2832);
      if (++held === BATCH) { c.fill(); c.beginPath(); held = 0; }
    },
    end() { c.fill(); },
  };
}

/** A screen of dots over a canvas of `w` by `h`, with dots from `top` down to `bottom`, for a
 *  picture that is printed again and again. Only the dots whose size changes are taken off and
 *  put back, straight into the pixels: drawing them all as circles takes ten times as long. */
const SIZES = 64, FINER = 4; // sizes of dot there are, and places for one within a pixel
export const makeScreen = (canvas, w, h, top, pitch, bottom = h) => {
  const density = Math.min(devicePixelRatio || 1, 2), step = pitch * density, room = Math.ceil(step * 0.7) + 2;
  canvas.width = Math.round(w * density); canvas.height = Math.round(h * density);
  const g = canvas.getContext("2d"), xs = [], ys = [];
  g.fillStyle = getComputedStyle(canvas).color; // whatever its notation, as three numbers:
  g.fillRect(0, 0, 1, 1);
  const [red, green, blue] = g.getImageData(0, 0, 1, 1).data;
  g.clearRect(0, 0, 1, 1);
  // One dot more at either end of a row, so that rows are equally long and edges are full.
  const cols = Math.ceil(w / pitch) + 2, first = Math.max(0, Math.floor(top / (pitch * ROW))), rows = Math.ceil(bottom / (pitch * ROW)) + 1 - first;
  for (let r = first; r < first + rows; r++) for (let k = -1; k < cols - 1; k++) { xs.push((k + (r % 2 ? 1 : 0.5)) * pitch); ys.push(pitch / 2 + r * pitch * ROW); }
  const over = Math.max(0, Math.floor(ys[0] * density) - room), wide = Math.ceil(cols * step) + 4 * room, high = Math.ceil(ys.at(-1) * density) + 2 * room - over;
  const image = new ImageData(wide, high), px = new Uint32Array(image.data.buffer);
  const ink = new Uint32Array(new Uint8Array([red, green, blue, 0]).buffer)[0], full = (ink | 0xff000000) >>> 0;
  const size = Uint8Array.from({ length: 256 }, (_, i) => Math.round((sizeOf(i / 255) / 0.59) * SIZES));
  const now = new Uint8Array(xs.length), due = new Uint8Array(xs.length), spot = new Int32Array(xs.length), part = new Uint8Array(xs.length);
  xs.forEach((x, i) => {
    const u = Math.round((x * density + 2 * room) * FINER), v = Math.round((ys[i] * density - over) * FINER);
    spot[i] = Math.floor(v / FINER) * wide + Math.floor(u / FINER);
    part[i] = (v % FINER) * FINER + (u % FINER);
  });
  // A dot of each size: row spans to erase fast, solid inside, and pre-packed rim pixels.
  const EMPTY = new Int32Array(0), none = { spans: EMPTY, solid: EMPTY, rimAt: EMPTY, rimVal: new Uint32Array(0) };
  const stamps = [];
  const stamp = (n, pt) => {
    if (!n) return none;
    const key = n * FINER * FINER + pt;
    let s = stamps[key];
    if (s) return s;
    const radius = (n / SIZES) * (n === SIZES ? 0.62 : 0.59) * step, x = (pt % FINER) / FINER, y = Math.floor(pt / FINER) / FINER;
    const lim = Math.min(room, Math.ceil(radius + 1.5)), r2 = radius * radius;
    const spans = [], solid = [], rimAt = [], rimVal = [];
    for (let v = -lim; v <= lim; v++) {
      let has = false, start = 0, end = 0;
      const dy0 = v + 0.5 - y, dy02 = dy0 * dy0;
      for (let u = -lim; u <= lim; u++) {
        const dx0 = u + 0.5 - x, away = Math.sqrt(dx0 * dx0 + dy02) - radius; // only the rim is worth a closer look
        let inside = away < -0.75 ? 64 : 0;
        if (Math.abs(away) <= 0.75 && radius > 2) inside = 64 * Math.min(1, Math.max(0, 0.5 - away)); // near enough straight
        else if (Math.abs(away) <= 0.75) {
          for (let sy = 0; sy < 8; sy++) {
            const dy = v + (sy + 0.5) / 8 - y, dy2 = dy * dy;
            for (let sx = 0; sx < 8; sx++) { const dx = u + (sx + 0.5) / 8 - x; if (dx * dx + dy2 < r2) inside++; }
          }
        }
        if (inside) {
          const off = v * wide + u, h = Math.min(255, inside * 4) | 0;
          if (!has) { start = off; has = true; }
          end = off + 1;
          if (h === 255) solid.push(off);
          else if (h) { rimAt.push(off); rimVal.push((ink | (h << 24)) >>> 0); }
        }
      }
      if (has) spans.push(start, end);
    }
    return (stamps[key] = { spans: Int32Array.from(spans), solid: Int32Array.from(solid), rimAt: Int32Array.from(rimAt), rimVal: Uint32Array.from(rimVal) });
  };
  const BAND = 12; // rows of dots that go to the canvas together
  const dirty = new Uint8Array(Math.ceil(rows / BAND)), colHit = new Uint8Array(cols), bandLen = BAND * cols, total = now.length;
  // Above radius 2 px, stamp coverage increases strictly with size, so a growing dot overwrites its old pixels.
  const minMono = Math.ceil((2 / (0.59 * step)) * SIZES) + 1;
  const mark = (n) => { if (n >= 0 && n < total && now[n]) { due[n] = 1; dirty[(n / bandLen) | 0] = 1; } };
  const put = (i, next) => {
    const prev = now[i];
    if (next === prev) return;
    now[i] = next;
    due[i] = 1;
    dirty[(i / bandLen) | 0] = 1;
    if (!prev || (next > prev && prev >= minMono)) return; // nothing was erased, so neighbours kept their edges
    const spans = stamp(prev, part[i]).spans, here = spot[i];
    for (let k = 0; k < spans.length; k += 2) px.fill(0, here + spans[k], here + spans[k + 1]);
    const odd = (first + ((i / cols) | 0)) % 2 ? 1 : -1; // non-empty neighbours may have lost an edge
    mark(i - 1); mark(i + 1); mark(i - cols); mark(i + cols); mark(i - cols + odd); mark(i + cols + odd);
  };
  return {
    xs, ys, cols, rows,
    /** Gives dot `i` this much ink, 0 to 255. */
    set: (i, much) => put(i, size[much]),
    /** Gives it this size, as a part of the pitch. */
    dot: (i, r) => put(i, Math.min(SIZES, Math.round((r / 0.59) * SIZES))),
    /** Brings what changed to the canvas, splitting wide gaps (e.g. bicycle wheels) into smaller rects. */
    show() {
      for (let b = 0, from = 0; from < rows; b++, from += BAND) {
        if (!dirty[b]) continue;
        dirty[b] = 0;
        let topRow = rows, botRow = -1;
        colHit.fill(0);
        for (let r = from, endRow = Math.min(rows, from + BAND); r < endRow; r++) {
          let hit = false;
          for (let col = 0, base = r * cols; col < cols; col++) {
            const i = base + col;
            if (!due[i]) continue;
            due[i] = 0;
            hit = true;
            colHit[col] = 1;
            const n = now[i];
            if (!n) continue;
            const { solid, rimAt, rimVal } = stamp(n, part[i]), here = spot[i];
            for (let k = 0; k < solid.length; k++) px[here + solid[k]] = full;
            for (let k = 0; k < rimAt.length; k++) { const p = here + rimAt[k], v = rimVal[k]; if (v > px[p]) px[p] = v; }
          }
          if (hit) { if (r < topRow) topRow = r; botRow = r; }
        }
        if (botRow < 0) continue;
        const y = Math.max(0, Math.floor(topRow * step * ROW) - room), h = Math.min(high - y, Math.ceil((botRow - topRow + 1) * step * ROW) + 4 * room);
        let c = 0;
        while (c < cols) {
          while (c < cols && !colHit[c]) c++;
          if (c >= cols) break;
          const left = c; let right = c, gap = 0;
          for (c++; c < cols; c++) {
            if (colHit[c]) { right = c; gap = 0; }
            else if (++gap >= 10) break;
          }
          const x = Math.floor(left * step);
          g.putImageData(image, -2 * room, over, x, y, Math.ceil((right - left + 1) * step) + 4 * room, h);
        }
      }
    },
  };
};

/** How much a dot keeps of its size near the pointer. `dent` is {x, y, r, k}. */
export const dented = (dent, x, y) => {
  if (dent.k < 0.01) return 1;
  const d = ((x - dent.x) ** 2 + (y - dent.y) ** 2) / (dent.r * dent.r);
  return d < 5 ? 1 - 0.78 * dent.k * Math.exp(-d) : 1;
};
