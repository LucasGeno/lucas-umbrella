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
 *  when there is `room` to its left. */
export function radii(name, lit, pose, room = 0) {
  const left = Math.round(room * SIDE), wide = SIDE + left;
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

/** How much a dot keeps of its size near the pointer. `dent` is {x, y, r, k}. */
export const dented = (dent, x, y) => {
  if (dent.k < 0.01) return 1;
  const d = ((x - dent.x) ** 2 + (y - dent.y) ** 2) / (dent.r * dent.r);
  return d < 5 ? 1 - 0.78 * dent.k * Math.exp(-d) : 1;
};
