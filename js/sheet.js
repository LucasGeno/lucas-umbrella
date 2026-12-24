// The one large sheet of dots beside "More things I've built". It shows a picture
// from js/pictures.js and rearranges its dots into the next (js/morph.js). It asks
// for frames only while something moves.
import { dented, press, radii } from "./print.js";
import { morph, PITCH } from "./morph.js";

const FINEST = 3.9, MOST = 84;  // px between dots at least, and dots across at most
const STEP = 0.009;             // s; longer steps would shake the springs loose

export function makeSheet(canvas, { lit, dent }) {
  let dots = null, size = 0, cols = 0, name = null, moving = false, frame = 0, last = 0;

  const sizes = (what) => {
    const at = radii(what, lit(), 1);
    return Float32Array.from(dots.px, (x, i) => at(x / dots.side, dots.py[i] / dots.side) * PITCH);
  };
  const draw = () => {
    const unit = size / dots.side, { dot, end } = press(canvas, size, size);
    for (let i = 0; i < dots.n; i++) {
      if (dots.r[i] < 0.05) continue;
      const x = dots.x[i] * unit, y = dots.y[i] * unit;
      dot(x, y, dots.r[i] * unit * dented(dent, x, y));
    }
    end();
  };
  const tick = (now) => {
    const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
    last = now;
    for (let left = dt; moving && left > 1e-6; left -= STEP) moving = dots.step(Math.min(STEP, left));
    draw();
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
      draw();
    },
    /** Rearrange the dots into a picture. Another call on the way changes their course. */
    show(what) {
      if (what === name || !size) return;
      name = what;
      dots.go(sizes(what));
      moving = true;
      if (frame) return;
      last = performance.now();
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
    redraw() { if (size && !moving) draw(); },
  };
}
