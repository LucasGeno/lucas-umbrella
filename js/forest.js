// The forest near the end of the page. Two eyes watch from the dark under its trees;
// come near and the dark clears from the eyes outwards until the lynx shows, go and it
// melts back. js/landing.js loads this once the section is near the window.
//
// The wood is printed once. Only the den, the oval of dots round the lynx, changes: its
// dots have one size for the dark and one for the clearing, and move between the two.
import { press, ROW, sizeOf } from "./print.js";
import { clamp, drawBody, drawClearing, drawEyes, drawHead, drawWood, ease, random } from "./wood.js";

const FINE = 3;                 // samples from one dot to the next
const OPEN = 1.1, SHUT = 1.5;   // s to show itself, and to melt back
const CLOSE = 270;              // px, the smallest lynx that sits there whole
const SOFT = 0.4;               // the part of that time one dot takes
const EYES = { x: 9 / 113, y: 77 / 113 }; // where they are on the lynx, in parts of its size

const scratch = (w, h) => {
  const canvas = document.createElement("canvas");
  canvas.width = w; canvas.height = h;
  return canvas.getContext("2d", { willReadFrequently: true });
};
/** How much ink lies at a point of a drawing, in samples, with a little of what is round it. */
const reader = (g) => {
  const { width, height } = g.canvas, px = g.getImageData(0, 0, width, height).data, line = width * 4;
  return (x, y) => {
    const i = clamp(Math.floor(y), 1, height - 2) * line + clamp(Math.floor(x), 1, width - 2) * 4 + 3;
    return (2 * px[i] + px[i - 4] + px[i + 4] + px[i - line] + px[i + line]) / 1530;
  };
};

/** `lit()` tells which paper it is, `still` is the reader's wish for less motion, and
 *  `pace` the least time from one print to the next, in ms. */
export function makeForest(section, { lit, still, pace }) {
  const holder = section.querySelector(".wood"), say = section.querySelector(".say");
  const back = document.createElement("canvas"), front = document.createElement("canvas");
  holder.append(back, front);
  const hover = matchMedia("(hover: hover)");

  // ---- what there is to print ----
  let scene = null, den = null, was = "", stale = false;
  const measure = () => {
    const box = section.getBoundingClientRect(), [title, text] = [...say.children].map((el) => {
      const range = document.createRange(); // the words, not the width they might take
      range.selectNodeContents(el);
      const r = range.getBoundingClientRect();
      return { right: r.right - box.left, bottom: r.bottom - box.top };
    });
    return { w: section.clientWidth, h: section.clientHeight, title, text };
  };
  const build = () => {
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
    const x = w * (narrow ? 0.47 : clamp(0.55 + w / 7000, 0.6, 0.71)); // clear of the tree at the right
    if (Math.min(floor - top(0), floor - top(x)) < 20) { // no room for a tree
      scene = null;
      back.width = front.width = 0;
      return;
    }
    let size = Math.min((floor - top(x)) * (narrow ? 0.86 : 0.76), w * (narrow ? 0.62 : 0.34), 420), y = floor + size * 0.045;
    if (size < CLOSE) { // too few dots for a face: it sits closer, cut off by the end of the section
      const tufts = y - size;
      size = Math.max(CLOSE * 1.2, (h - tufts) * 1.25); y = tufts + size;
    }
    scene = { w, h, top, floor, narrow, lit: lit(), cat: { x, y, size } };

    const wood = scratch(Math.ceil(w * fine), Math.ceil(h * fine));
    wood.scale(fine, fine);
    drawWood(wood, scene);
    const ink = reader(wood);
    // The den is an oval that holds all there is to see of the lynx and fades out round it.
    const cx = x, cy = (y - size + Math.min(y, h)) / 2, eyeX = x + size * EYES.x, eyeY = scene.cat.y - size * EYES.y;
    const left = Math.max(0, Math.floor(cx - size - pitch)), up = Math.max(0, Math.floor(cy - size - pitch));
    const wide = Math.min(w, Math.ceil(cx + size + pitch)) - left, high = Math.min(h, Math.ceil(cy + size + pitch)) - up;
    const inkDen = scratch(Math.ceil(wide * fine), Math.ceil(high * fine));
    den = { left, up, wide, high, fine, pitch, wood: wood.canvas, ink: inkDen, x: [], y: [], fall: [], when: [], dark: "", clear: "" };
    const rnd = random(8), { dot, end } = press(back, w, h);
    for (let row = 0, v = pitch / 2; v < h; row++, v += pitch * ROW) for (let u = row % 2 ? pitch : pitch / 2; u < w; u += pitch) {
      const fall = 1 - ease(Math.hypot(u - cx, v - cy) / size, 0.52, 0.98);
      if (fall > 0) {
        den.x.push(u - left); den.y.push(v - up); den.fall.push(fall);
        den.when.push(clamp(Math.hypot(u - eyeX, v - eyeY) / size / 1.2 + (rnd() - 0.5) * 0.16));
      } else {
        const r = sizeOf(ink(u * fine, v * fine));
        if (r) dot(u, v, pitch * r);
      }
    }
    end();
    den.a = new Float32Array(den.x.length); den.b = new Float32Array(den.x.length);
    Object.assign(front.style, { left: `${left}px`, top: `${up}px`, width: `${wide}px`, height: `${high}px` });
  };
  /** Copies `from` and draws over it, in the measures of the page. */
  const over = (g, from, x, y, draw) => {
    const { fine, left, up } = den;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, g.canvas.width, g.canvas.height);
    g.drawImage(from, x, y);
    g.setTransform(fine, 0, 0, fine, -left * fine, -up * fine);
    draw(g);
    return g;
  };
  /** Notes the ink under each dot of the den. */
  const take = (into, g) => {
    const { x, y, fine } = den, at = reader(g);
    for (let i = 0; i < into.length; i++) into[i] = at(x[i] * fine, y[i] * fine);
  };

  // ---- what it does ----
  let shown = 0, look = 0, blink = 0, blinkAt = -1e4; // shown: 0 is only eyes, 1 the whole lynx
  let mouse = null, focused = false, tapped = false, near = false, frame = 0, printed = 0, timer = 0;

  /** Has the lynx ready with this look and this much of a blink. */
  const pose = (...face) => {
    const { ink, wood, fine, left, up } = den, key = face.join();
    if (den.clear === key) return;
    den.clear = key;
    den.body ??= over(scratch(ink.canvas.width, ink.canvas.height), wood, -left * fine, -up * fine, (g) => { drawClearing(g, scene); drawBody(g, scene); });
    take(den.b, over(ink, den.body.canvas, 0, 0, (g) => drawHead(g, scene, ...face)));
  };
  const print = () => {
    const { ink, wood, fine, left, up } = den;
    const face = [Math.round(look * 12) / 12, Math.round(blink * 4) / 4], key = face.join();
    if (!den.dark || (shown < 1 && den.dark !== key)) { // the edge of the den needs it even with the lynx there
      den.dark = key;
      take(den.a, over(ink, wood, -left * fine, -up * fine, (g) => drawEyes(g, scene, ...face)));
    }
    if (shown > 0) pose(...face);
    const now = [shown, key].join();
    if (now === den.printed) return;
    den.printed = now;
    const { x, y, a, b, fall, when, pitch, wide, high } = den, { dot, end } = press(front, wide, high);
    for (let i = 0; i < a.length; i++) {
      const part = shown && fall[i] * ease(shown * (1 + SOFT) - when[i], 0, SOFT), r = sizeOf(a[i] + (b[i] - a[i]) * part);
      if (r) dot(x[i], y[i], pitch * r);
    }
    end();
  };
  /** Where the eyes are in the window, from 0 at its top to 1 at its bottom. */
  const level = () => (section.getBoundingClientRect().top + scene.cat.y - scene.cat.size * EYES.y) / innerHeight;
  const close = ({ x, y }, part) => { // measured each time, because the page may move under a mouse lying still
    const box = section.getBoundingClientRect(), { cat } = scene;
    return Math.hypot(x - box.left - cat.x, y - box.top - cat.y + cat.size / 2) < cat.size * part;
  };
  // A little further out than where it showed itself before it hides, so that it never dithers.
  const wanted = () => {
    if (still.matches || focused || tapped) return 1;
    if (hover.matches) return mouse && close(mouse, shown ? 0.85 : 0.7) ? 1 : 0;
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
    shown = still.matches ? 1 : clamp(shown + clamp(to - shown, -dt / SHUT, dt / OPEN));
    const aim = still.matches ? 0 : mouse ? clamp((mouse.x - scene.cat.x) / (scene.w * 0.25), -1, 1) : focused ? -0.7 : 0;
    look = Math.abs(aim - look) < 0.02 ? aim : look + (aim - look) * (1 - Math.exp(-dt * 9));
    const t = still.matches ? 1 : (now - blinkAt) / 260;
    blink = t < 1 ? Math.sin(Math.PI * clamp(t)) : 0;
    print();
    if (shown !== to || look !== aim || t < 1) wake();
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
  section.addEventListener("pointerdown", (e) => { if (e.pointerType === "touch" && scene) { tapped = close(place(e), 0.8); wake(); } }, { passive: true });
  section.addEventListener("focusin", (e) => { focused = e.target.matches(":focus-visible"); wake(); });
  section.addEventListener("focusout", () => { focused = false; wake(); });
  addEventListener("scroll", () => { if (near && scene && wanted() !== shown) wake(); }, { passive: true });

  /** Print it all again: the size, the colours or the wish for less motion changed. */
  const refresh = () => {
    if (!near) { stale = true; return; } // once it is near the window again
    build();
    if (!scene) return nod(); // which only stops it
    if (still.matches) { shown = 1; look = blink = 0; }
    print();
    wake();
    nod();
    setTimeout(() => { if (scene) pose(Math.round(look * 12) / 12, 0); }, 200); // drawn before it is asked for, and not all at once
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
    else if (!scene || stale) refresh();
    else { wake(); nod(); }
  }, { rootMargin: "100% 0px" }).observe(section);
  return { refresh };
}
