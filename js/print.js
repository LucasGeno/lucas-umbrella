// Prints a drawing from js/pictures.js as halftone dots on a triangular grid.
import { pictures } from "./pictures.js";

export const ROW = 0.866;       // rows are this much of the pitch apart
const EDGE = 4;                 // room for the art that reaches past its 100 x 100 box
const SIDE = 324, SCALE = SIDE / (100 + 2 * EDGE);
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

/** Draws picture `name` and returns how large the dot at (x, y) is, as a part of
 *  the pitch. x and y run from 0 to 1 across the picture, and x from less than 0
 *  or to more than 1 when there is `room` to its left or, if `after`, to its right. */
export function radii(name, lit, pose, room = 0, after = false) {
  const more = Math.round(room * SIDE), wide = SIDE + more, left = after ? 0 : more;
  const sheet = paper();
  sheet.clearRect(0, 0, wide, SIDE);
  sheet.save();
  sheet.translate(left, 0);
  sheet.scale(SCALE, SCALE);
  sheet.translate(EDGE, EDGE);
  pictures[name](sheet, lit, pose);
  sheet.restore();
  const px = sheet.getImageData(0, 0, wide, SIDE).data;
  return (x, y) => sizeOf(px[(Math.floor(y * SIDE) * wide + left + Math.floor(x * SIDE)) * 4 + 3] / 255);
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
  const ink = new Uint32Array(new Uint8Array([red, green, blue, 0]).buffer)[0];
  const size = Uint8Array.from({ length: 256 }, (_, i) => Math.round((sizeOf(i / 255) / 0.59) * SIZES));
  const now = new Uint8Array(xs.length), due = new Uint8Array(xs.length), spot = new Int32Array(xs.length), part = new Uint8Array(xs.length);
  xs.forEach((x, i) => {
    const u = Math.round((x * density + 2 * room) * FINER), v = Math.round((ys[i] * density - over) * FINER);
    spot[i] = Math.floor(v / FINER) * wide + Math.floor(u / FINER);
    part[i] = (v % FINER) * FINER + (u % FINER);
  });
  // A dot of each size, as the pixels it touches and how much of each it covers.
  const stamps = [];
  const stamp = (i) => stamps[now[i] * FINER * FINER + part[i]] ??= (() => {
    const radius = (now[i] / SIZES) * (now[i] === SIZES ? 0.62 : 0.59) * step, x = (part[i] % FINER) / FINER, y = Math.floor(part[i] / FINER) / FINER, at = [], how = [];
    for (let v = -room; v <= room; v++) for (let u = -room; u <= room; u++) {
      const away = Math.hypot(u + 0.5 - x, v + 0.5 - y) - radius; // only the rim is worth a closer look
      let inside = away < -0.75 ? 64 : 0;
      if (Math.abs(away) <= 0.75 && radius > 2) inside = 64 * Math.min(1, Math.max(0, 0.5 - away)); // near enough straight
      else if (Math.abs(away) <= 0.75) for (let k = 0; k < 64; k++) if (Math.hypot(u + ((k % 8) + 0.5) / 8 - x, v + ((k >> 3) + 0.5) / 8 - y) < radius) inside++;
      if (inside) { at.push(v * wide + u); how.push(Math.min(255, inside * 4)); }
    }
    return { at: Int32Array.from(at), how: Uint8Array.from(how) };
  })();
  const BAND = 12; // rows of dots that go to the canvas together
  const put = (i, next) => {
    if (next === now[i]) return;
    for (const p of stamp(i).at) px[spot[i] + p] = 0;
    now[i] = next;
    const odd = (first + Math.floor(i / cols)) % 2 ? 1 : -1; // its neighbours may have lost an edge
    for (const n of [i, i - 1, i + 1, i - cols, i + cols, i - cols + odd, i + cols + odd]) if (n >= 0 && n < now.length) due[n] = 1;
  };
  return {
    xs, ys,
    /** Gives dot `i` this much ink, 0 to 255. */
    set: (i, much) => put(i, size[much]),
    /** Gives it this size, as a part of the pitch. */
    dot: (i, r) => put(i, Math.min(SIZES, Math.round((r / 0.59) * SIZES))),
    /** Brings what changed to the canvas. */
    show() {
      for (let from = 0; from < rows; from += BAND) {
        let left = cols, right = -1, i = from * cols;
        for (const end = Math.min(rows, from + BAND) * cols; i < end; i++) if (due[i]) {
          due[i] = 0;
          const col = i % cols, { at, how } = stamp(i), here = spot[i];
          if (col < left) left = col;
          if (col > right) right = col;
          for (let k = 0; k < at.length; k++) { const p = here + at[k]; if (how[k] > px[p] >>> 24) px[p] = ink | (how[k] << 24); }
        }
        if (right < 0) continue;
        const x = Math.floor(left * step), y = Math.max(0, Math.floor(from * step * ROW) - room);
        g.putImageData(image, -2 * room, over, x, y, Math.ceil((right - left + 1) * step) + 4 * room, Math.min(high - y, Math.ceil(BAND * step * ROW) + 4 * room));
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
