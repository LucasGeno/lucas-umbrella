// The one large sheet of dots beside "More things I've built". It shows a picture
// from js/pictures.js and rearranges its dots into the next (js/morph.js). It asks
// for frames only while something moves.
import { dented, press, radii } from "./print.js";
import { morph, PITCH } from "./morph.js";

const FINEST = 3.9, MOST = 84;  // px between dots at least, and dots across at most
const STEP = 0.009;             // s; longer steps would shake the springs loose
const MORPH_PACE = 1000 / 30;   // ms between morph frames; settles back to crisp press() at rest

export function makeSheet(canvas, { lit, dent }) {
  let dots = null, size = 0, cols = 0, name = null, moving = false, frame = 0, last = 0, painted = 0;
  let buf = null, px = null, bufW = 0, inkCol = "", ink = 0, full = 0;
  let stamps = [];

  const resolveInk = (col) => {
    if (col === inkCol) return;
    inkCol = col;
    stamps = [];
    const c = document.createElement("canvas");
    c.width = c.height = 1;
    const g = c.getContext("2d", { willReadFrequently: true });
    g.fillStyle = col;
    g.fillRect(0, 0, 1, 1);
    const [r, gr, b] = g.getImageData(0, 0, 1, 1).data;
    ink = new Uint32Array(new Uint8Array([r, gr, b, 0]).buffer)[0];
    full = (ink | 0xff000000) >>> 0;
  };
  const stampFor = (q) => {
    let s = stamps[q];
    if (s) return s;
    const radius = q / 4, lim = Math.ceil(radius + 0.5);
    const solid = [], rimAt = [], rimVal = [];
    for (let dy = -lim; dy <= lim; dy++) for (let dx = -lim; dx <= lim; dx++) {
      const away = Math.hypot(dx, dy) - radius;
      if (away <= -0.5) solid.push(dx, dy);
      else if (away < 0.5) {
        const a = Math.min(255, Math.max(1, Math.round((0.5 - away) * 255)));
        rimAt.push(dx, dy);
        rimVal.push((ink | (a << 24)) >>> 0);
      }
    }
    return (stamps[q] = { solid: Int16Array.from(solid), rimAt: Int16Array.from(rimAt), rimVal: Uint32Array.from(rimVal) });
  };

  const sizes = (what) => {
    const at = radii(what, lit());
    return Float32Array.from(dots.px, (x, i) => at(x / dots.side, dots.py[i] / dots.side) * PITCH);
  };
  const drawCrisp = () => {
    const unit = size / dots.side, { dot, end } = press(canvas, size, size);
    for (let i = 0; i < dots.n; i++) {
      if (dots.r[i] < 0.05) continue;
      const x = dots.x[i] * unit, y = dots.y[i] * unit;
      dot(x, y, dots.r[i] * unit * dented(dent, x, y));
    }
    end();
  };
  /** Fast direct-pixel blitting at 1x CSS resolution while dots are in flight: avoids ~2,000 vector arcs/frame. */
  const drawFast = () => {
    if (typeof ImageData === "undefined") return drawCrisp();
    const w = Math.max(1, Math.round(size));
    if (canvas.width !== w || canvas.height !== w) { canvas.width = w; canvas.height = w; }
    if (bufW !== w) { bufW = w; buf = new ImageData(w, w); px = new Uint32Array(buf.data.buffer); }
    resolveInk(getComputedStyle(canvas).color);
    px.fill(0);
    const unit = w / dots.side, hasDent = dent.k >= 0.01;
    for (let i = 0; i < dots.n; i++) {
      if (dots.r[i] < 0.05) continue;
      const x = dots.x[i] * unit, y = dots.y[i] * unit;
      const r = dots.r[i] * unit * (hasDent ? dented(dent, x, y) : 1);
      if (r < 0.25) continue;
      const cx = Math.round(x), cy = Math.round(y), q = Math.max(1, Math.round(r * 4));
      const { solid, rimAt, rimVal } = stampFor(q);
      for (let k = 0; k < solid.length; k += 2) {
        const u = cx + solid[k], v = cy + solid[k + 1];
        if (u >= 0 && u < w && v >= 0 && v < w) px[v * w + u] = full;
      }
      for (let k = 0, j = 0; k < rimAt.length; k += 2, j++) {
        const u = cx + rimAt[k], v = cy + rimAt[k + 1];
        if (u >= 0 && u < w && v >= 0 && v < w) {
          const p = v * w + u, val = rimVal[j];
          if (val > px[p]) px[p] = val;
        }
      }
    }
    canvas.getContext("2d").putImageData(buf, 0, 0);
  };
  const tick = (now) => {
    if (moving && now - painted < MORPH_PACE - 2) { frame = requestAnimationFrame(tick); return; }
    const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
    last = painted = now;
    for (let left = dt; moving && left > 1e-6; left -= STEP) moving = dots.step(Math.min(STEP, left));
    if (moving) drawFast(); else drawCrisp();
    frame = moving ? requestAnimationFrame(tick) : 0;
  };
  return {
    get name() { return name; },
    get moving() { return moving; },
    /** Show a picture at once, for example while nobody can see the change. */
    put(what) {
      name = what;
      cancelAnimationFrame(frame);
      frame = 0; moving = false;
      if (!size) return;
      dots.put(sizes(what));
      drawCrisp();
    },
    /** Rearrange the dots into a picture. Another call on the way changes their course. */
    show(what) {
      if (what === name || !size) return;
      name = what;
      dots.go(sizes(what));
      moving = true;
      if (frame) return;
      last = painted = performance.now();
      frame = requestAnimationFrame(tick);
    },
    /** Print again: the size, the colours or the dent under the pointer changed. */
    refresh(what = name) {
      const now = canvas.clientWidth;
      if (!now) return;
      if (now !== size) {
        size = now;
        const fit = Math.min(MOST, Math.round(size / FINEST));
        if (fit !== cols) { cols = fit; dots = morph(cols); }
      }
      this.put(what);
    },
    redraw() { if (size && !moving) drawCrisp(); },
  };
}
