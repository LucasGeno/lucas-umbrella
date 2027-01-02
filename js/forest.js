// The forest near the end of the page. Two eyes watch from the dark under its trees;
// come near and the dark clears from the eyes outwards until the lynx shows, go and it
// melts back. js/landing.js loads this once the section is near the window.
//
// The wood stands in five depths, which slide past each other as the page scrolls and a
// little with the mouse. Each is drawn once and kept as numbers: the ink at every sample,
// and how much it hides of what is behind. A print only looks those up under each dot, so
// the dots stay where they are and the drawing moves beneath them.
import { makeScreen, ROW } from "./print.js";
import { clamp, COVER, drawBack, drawBody, drawClearing, drawEyes, drawHead, drawNear, drawRidge, drawWood, ease, MARGIN, random } from "./wood.js";

const FINE = 2;                 // samples from one dot to the next
const OPEN = 1.1, SHUT = 1.5;   // s to show itself, and to melt back
const SOFT = 0.4;               // the part of that time one dot takes
const EYES = { x: 9 / 113, y: 77.4 / 113, apart: 16.8 / 113 }; // where they are on the lynx, in parts of its size
// From the front to the back: how far each depth goes to the side with the mouse, and up
// or down while the page scrolls by the height of the window, in px. `high` is the
// place of the picture in the window where the ridges stand as high as they may.
export const DEPTHS = [
  { draw: drawNear, side: 28, rise: -42, high: 0 },
  { draw: drawWood, side: 16, rise: 0, high: 0 }, // the lynx sits here: it keeps its feet on the ground
  { draw: drawBack, side: 11, rise: 21, high: 0 },
  { draw: (g, scene) => drawRidge(g, scene, 1), side: 7, rise: 46, high: 0.3 },
  { draw: (g, scene) => drawRidge(g, scene, 0), side: 4, rise: 66, high: 0.55 },
];
export const WOOD = 1, LOW = 0.6, GONE = -0.75; // which one he sits in; where the sliding starts and ends in the window

const scratch = (w, h) => {
  const canvas = document.createElement("canvas");
  canvas.width = w; canvas.height = h;
  return canvas.getContext("2d", { willReadFrequently: true });
};
const wipe = (g) => { g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, g.canvas.width, g.canvas.height); };

/** `lit()` tells which paper it is, `still` is the reader's wish for less motion, and
 *  `pace` the least time from one print to the next, in ms. */
export function makeForest(section, { lit, still, pace }) {
  const holder = section.querySelector(".wood"), say = section.querySelector(".say");
  const canvas = document.createElement("canvas");
  holder.append(canvas);
  const hover = matchMedia("(hover: hover)");

  // ---- what there is to print ----
  let scene = null, wood = null, was = "", stale = false, turn = 0;
  const measure = () => {
    const box = section.getBoundingClientRect(), [title, text] = [...say.children].map((el) => {
      const range = document.createRange(); // the words, not the width they might take
      range.selectNodeContents(el);
      const r = range.getBoundingClientRect();
      return { right: r.right - box.left, bottom: r.bottom - box.top };
    });
    return { w: section.clientWidth, h: section.clientHeight, title, text };
  };
  /** Hands over the steps that draw it all anew. What there was stays until the last one. */
  const plan = () => {
    const m = measure(), { w, h, title, text } = m;
    was = JSON.stringify(m); stale = false;
    const narrow = w <= 760, pitch = clamp(w / 360, 3.9, 5), fine = FINE / pitch;
    const floor = h - clamp(h * 0.09, 30, 64);
    // The trees rise to the right of the words, and nowhere come close to them.
    const top = (x) => {
      const under = text.bottom + 30, full = w * (h < 480 ? 0.8 : 0.98); // a low section needs all its height sooner
      if (narrow) return text.bottom + 14 - 10 * ease(x / w, 0.3, 1);
      return Math.max(under - (under - h * 0.07) * ease(x, text.right, full), x < text.right + 40 ? text.bottom + 14 : 0, x < title.right + 60 ? title.bottom + 30 : 0);
    };
    const x = w * (narrow ? 0.47 : h < 480 ? 0.71 : clamp(0.55 + w / 7000, 0.6, 0.71)); // clear of the tree at the right
    if (Math.min(floor - top(0), floor - top(x)) < 20) { // no room for a tree
      scene = wood = null;
      canvas.width = 0;
      return [];
    }
    // The lynx is as large as keeps its eyes a whole number of dots apart, and both on one
    // row: so small, a pupil between two dots would be a smudge.
    const apart = (floor - top(x)) * 0.85 * EYES.apart < 7 * pitch ? 6 : 7, size = (apart * pitch) / EYES.apart;
    const row = Math.round((floor + size * (0.045 - EYES.y) - pitch / 2) / (pitch * ROW)), shift = ((row + apart) % 2) * pitch / 2;
    const cat = { size, pitch, y: pitch / 2 + row * pitch * ROW + size * EYES.y, x: Math.round((x + size * EYES.x) / pitch - 0.5) * pitch + pitch / 2 + shift - size * EYES.x };
    const next = { w, h, top, floor, narrow, lit: lit(), cat, middle: (top(x) + h) / 2, travel: clamp((floor - top(0)) / 200, 0.3, narrow ? 0.6 : 1) }; // low trees go less far

    // ---- each depth, as numbers ----
    const wide = Math.ceil((w + 2 * MARGIN) * fine), high = Math.ceil((h + 2 * MARGIN) * fine);
    /** Notes a drawing whose corner is at sample (left, up), each sample with a little of what is round it. */
    const take = (into, g, left = 0, up = 0) => {
      const { width, height } = g.canvas, px = g.getImageData(0, 0, width, height).data, line = width * 4;
      for (let v = 1; v < height - 1; v++) for (let u = 1, i = v * line + 7, j = (up + v) * wide + left + 1; u < width - 1; u++, i += 4, j++) {
        into[j] = (2 * px[i] + px[i - 4] + px[i + 4] + px[i - line] + px[i + line]) / 6;
      }
      return into;
    };
    const place = (g, left = 0, up = 0) => { g.setTransform(fine, 0, 0, fine, MARGIN * fine - left, MARGIN * fine - up); return g; };
    const sheet = scratch(wide, high), empty = () => new Uint8Array(wide * high);
    const cover = { ...next, lit: COVER };
    const patch = (cx, cy, rx, ry) => { // a part of the drawing that changes, and what lies under it
      const left = Math.max(0, Math.floor((cx - rx + MARGIN) * fine)), up = Math.max(0, Math.floor((cy - ry + MARGIN) * fine));
      const g = scratch(Math.min(wide - left, Math.ceil(2 * rx * fine)), Math.min(high - up, Math.ceil(2 * ry * fine)));
      const under = scratch(g.canvas.width, g.canvas.height);
      return {
        g, under, left, up,
        keep(from, l = 0, u = 0) { under.drawImage(from.canvas, l - left, u - up); return this; },
        draw(into, draw) { wipe(g); g.drawImage(under.canvas, 0, 0); draw(place(g, left, up)); take(into, g, left, up); },
      };
    };
    const eyeX = cat.x + size * EYES.x, eyeY = cat.y - size * EYES.y;
    const eyes = patch(eyeX, eyeY, size * 0.2, size * 0.09);
    const layers = DEPTHS.map(() => ({})), steps = DEPTHS.flatMap(({ draw }, i) => [
      () => {
        wipe(sheet); draw(place(sheet), next);
        if (i === WOOD) eyes.keep(sheet);
        layers[i].ink = take(empty(), sheet);
      },
      () => {
        wipe(sheet); draw(place(sheet), cover);
        layers[i].hides = take(empty(), sheet);
      },
    ]);
    return [...steps, () => {
      // ---- the dots ----
      const screen = makeScreen(canvas, w, h, Math.min(top(0), top(w)) - 12, pitch), { xs, ys } = screen, rnd = random(8);
      const all = xs.map((_, i) => i), den = all.filter((i) => Math.hypot(xs[i] - cat.x, ys[i] - cat.y + size / 2) < size + DEPTHS[WOOD].side);
      scene = next;
      wood = {
        layers, screen, all, den, pitch, fine, wide, eyeX, eyeY, grain: xs.map(() => (rnd() - 0.5) * 0.16),
        at: Int32Array.from(xs, (u, i) => Math.floor((u + MARGIN) * fine) + Math.floor((ys[i] + MARGIN) * fine) * wide),
        where: "", dark: "", clear: "", printed: "",
        /** The eyes in the dark with this look and this much of a blink. */
        watch(key, face) {
          if (this.dark === key) return;
          this.dark = key;
          eyes.draw(layers[WOOD].ink, (g) => drawEyes(g, scene, ...face));
        },
        /** The same for the lynx. */
        pose(key, face) {
          if (this.clear === key) return;
          this.clear = key;
          if (!this.head) { // what never changes: the clearing and its body
            const here = patch(cat.x, cat.y - size / 2, size * 1.1, size * 1.1);
            const [ink, hides] = [scene, cover].map((how, i) => {
              const into = layers[WOOD][i ? "hides" : "ink"].slice();
              here.draw(into, (g) => { drawClearing(g, how); drawBody(g, how); if (i) drawHead(g, how, 0, 0); else this.head = patch(eyeX, eyeY - size * 0.05, size * 0.24, size * 0.3).keep(g, here.left, here.up); });
              return into;
            });
            this.lynx = { ink, hides };
          }
          this.head.draw(this.lynx.ink, (g) => drawHead(g, scene, ...face));
        },
      };
    }];
  };

  // ---- what it does ----
  let shown = 0, look = 0, blink = 0, blinkAt = -1e4; // shown: 0 is only eyes, 1 the whole lynx
  let slide = 0, stand = 0, rise = 0; // the mouse from side to side, -1 to 1; the lynx's depth in px; the picture in the window
  let mouse = null, focused = false, tapped = false, near = false, frame = 0, printed = 0, timer = 0;

  /** How many samples each depth is away from where it was drawn. */
  const shifts = () => DEPTHS.map((d, i) => {
    const { travel } = scene, { fine, wide } = wood;
    return Math.round((i === WOOD ? stand : -d.side * slide * travel) * fine) + Math.round(d.rise * (d.high - rise) * travel * fine) * wide;
  });
  const print = () => {
    const face = [Math.round(look * 12) / 12, Math.round(blink * 4) / 4], key = face.join(), by = shifts(), where = by.join();
    const now = [shown, key, where].join();
    if (now === wood.printed) return;
    wood.printed = now;
    if (shown < 1) wood.watch(key, face);
    if (shown > 0) wood.pose(key, face);
    const { layers, lynx, at, screen, grain, eyeX, eyeY } = wood, { xs, ys } = screen, { cat } = scene;
    // While only the lynx changes, the rest of the ink is as it was.
    const some = where === wood.where ? wood.den : wood.all;
    wood.where = where;
    const [a, b, ...far] = layers, [bya, byb, ...byfar] = by, r = cat.size;
    for (const i of some) {
      let j = at[i] - bya, left = 255 - a.hides[j], sum = a.ink[j] * 255;
      if (left) {
        j = at[i] - byb;
        let own = b.ink[j], hides = b.hides[j];
        if (shown) {
          const u = xs[i] - stand, v = ys[i], fall = 1 - ease(Math.hypot(u - cat.x, v - cat.y + r / 2) / r, 0.52, 0.98);
          if (fall) {
            const part = fall * ease(shown * (1 + SOFT) - clamp(Math.hypot(u - eyeX, v - eyeY) / r / 1.2 + grain[i]), 0, SOFT);
            own += (lynx.ink[j] - own) * part; hides += (lynx.hides[j] - hides) * part;
          }
        }
        sum += left * own; left *= 1 - hides / 255;
        for (let k = 0; k < far.length && left > 1; k++) {
          j = at[i] - byfar[k];
          sum += left * far[k].ink[j]; left *= 1 - far[k].hides[j] / 255;
        }
      }
      screen.set(i, (sum / 255 + 0.5) | 0);
    }
    screen.show();
  };
  /** Where the eyes are in the window, from 0 at its top to 1 at its bottom. */
  const level = () => (section.getBoundingClientRect().top + scene.cat.y - scene.cat.size * EYES.y) / innerHeight;
  /** Where the picture is in the window: 0 in the middle, 0.5 at its lower edge. */
  const height = () => (still.matches ? 0 : clamp((section.getBoundingClientRect().top + scene.middle) / innerHeight - 0.5, GONE, LOW));
  const close = ({ x, y }, part) => { // measured each time, because the page may move under a mouse lying still
    const box = section.getBoundingClientRect(), { cat } = scene;
    return Math.hypot(x - box.left - cat.x - stand, y - box.top - cat.y + cat.size / 2) < cat.size * part;
  };
  // A little further out than where it showed itself before it hides, so that it never dithers.
  const wanted = () => {
    if (still.matches || focused || tapped || section.matches?.(":has(:focus-visible)")) return 1;
    if (hover.matches) return mouse && close(mouse, shown ? 1.15 : 0.95) ? 1 : 0;
    const y = level(); // without a mouse the eyes are seen first, and then the rest
    return y > (shown ? 0 : 0.12) && y < (shown ? 0.96 : 0.85) ? 1 : 0;
  };
  const wake = () => { if (scene && near) frame ||= requestAnimationFrame(tick); };
  const tick = (now) => {
    frame = 0;
    if (!near || !scene) return;
    if (now - printed < pace - 2) return wake();
    const dt = Math.min(0.06, (now - printed) / 1000), to = wanted();
    printed = now;
    let busy = false;
    const drift = (v, aim, rate, least) => {
      if (still.matches || Math.abs(aim - v) < least) return aim;
      busy = true;
      return v + (aim - v) * (1 - Math.exp(-dt * rate));
    };
    shown = still.matches ? 1 : clamp(shown + clamp(to - shown, -dt / SHUT, dt / OPEN));
    look = drift(look, still.matches ? 0 : mouse ? clamp((mouse.x - scene.cat.x) / (scene.w * 0.25), -1, 1) : focused ? -0.7 : 0, 9, 0.02);
    const side = mouse && !still.matches ? clamp((mouse.x / scene.w) * 2 - 1, -1, 1) : 0, { pitch } = wood;
    slide = drift(slide, side, 4, 0.01);
    // The lynx comes to rest where its eyes are on the dots.
    stand = drift(stand, -Math.round((side * DEPTHS[WOOD].side) / pitch) * pitch, 4, 0.3);
    rise = drift(rise, height(), 14, 0.004);
    const t = still.matches ? 1 : (now - blinkAt) / 260;
    blink = t < 1 ? Math.sin(Math.PI * clamp(t)) : 0;
    print();
    if (shown !== to || busy || t < 1) wake();
  };
  const nod = () => { // it blinks now and then, but only while somebody can see it
    clearTimeout(timer);
    if (!near || !scene || still.matches) return;
    timer = setTimeout(() => {
      const y = level();
      if (y > 0 && y < 1) { blinkAt = performance.now(); wake(); }
      nod();
    }, 2200 + Math.random() * 4200);
  };
  const place = (e) => ({ x: e.clientX, y: e.clientY });
  section.addEventListener("pointermove", (e) => { if (e.pointerType !== "touch" && scene) { mouse = place(e); wake(); } }, { passive: true });
  section.addEventListener("pointerleave", () => { mouse = null; wake(); });
  section.addEventListener("pointerdown", (e) => { if (e.pointerType === "touch" && scene) { tapped = close(place(e), 1); wake(); } }, { passive: true });
  const checkFocus = (target) => {
    focused = Boolean(target?.matches?.(":focus-visible") || section.matches?.(":has(:focus-visible)"));
    wake();
  };
  let focusRaf = 0;
  section.addEventListener("focusin", (e) => {
    checkFocus(e.target);
    if (typeof cancelAnimationFrame === "function") cancelAnimationFrame(focusRaf);
    focusRaf = requestAnimationFrame(() => { focusRaf = 0; checkFocus(e.target); });
  });
  section.addEventListener("focusout", () => {
    if (typeof cancelAnimationFrame === "function") cancelAnimationFrame(focusRaf);
    focusRaf = 0;
    focused = false;
    wake();
  });
  let lastScroll = -1e9;
  addEventListener("scroll", () => { lastScroll = performance.now(); wake(); }, { passive: true });

  /** Print it all again: the size, the colours or the wish for less motion changed. */
  const refresh = (calmly) => {
    if (!near) { stale = true; return; } // once it is near the window again
    const steps = plan(), mine = ++turn;
    if (!steps.length) return nod(); // which only stops it
    const go = () => {
      if (mine !== turn) return; // it changed again meanwhile
      // Wait for scrolling to pause before running a heavy depth step so scroll frames stay smooth.
      if (calmly === true && performance.now() - lastScroll < 120) return setTimeout(go, 100);
      steps.shift()();
      if (steps.length) return calmly === true ? setTimeout(go) : go();
      if (still.matches) { shown = 1; look = blink = slide = stand = 0; }
      rise = height();
      print();
      wake();
      nod();
      setTimeout(() => { const face = [Math.round(look * 12) / 12, 0]; wood?.pose(face.join(), face); }, 200); // drawn before it is asked for, and not all at once
    };
    go();
  };
  const sized = new ResizeObserver(() => {
    // On paper the wood is not shown and the section is only as high as its words.
    if (holder.clientHeight && JSON.stringify(measure()) !== was) refresh();
  });
  sized.observe(section);
  sized.observe(say);
  new IntersectionObserver(([e]) => {
    near = e.isIntersecting;
    if (!near) { mouse = null; tapped = false; if (!focused && !still.matches) shown = 0; }
    else if (!scene || stale) refresh(true); // one depth at a time: the reader is scrolling
    else { wake(); nod(); }
  }, { rootMargin: "100% 0px" }).observe(section);
  return { refresh };
}
