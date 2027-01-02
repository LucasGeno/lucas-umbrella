// The hand: lets a mouse or a finger touch the pictures in the bands. It knows
// nothing about grapes or bicycles. A toy (js/toys.js) says what lies under a point
// of its drawing, and is then grabbed, dragged, dropped or pushed there.
// The pictures stay decoration: the page is whole without any of this.
const SLACK = { mouse: 5, touch: 9 }; // px a hand may shake before a push becomes a drag
const HOLD = 260;                     // ms press-and-hold on touch to grab even straight-down pulls

const FRESH = 90;                     // ms of movement that count as the speed of a throw

/** How fast the hand moved just before `now`, in units a second. A hand that
 *  stopped before letting go throws nothing. */
export const speedOf = (trail, now) => {
  const recent = trail.filter((p) => now - p.at <= FRESH), a = recent[0], b = recent.at(-1);
  const s = recent.length > 1 ? Math.max(8, b.at - a.at) / 1000 : 0;
  return s ? { x: (b.x - a.x) / s, y: (b.y - a.y) / s } : { x: 0, y: 0 };
};

/** Puts `toy` in the hands of who reads. `el` holds the drawing and `at` turns an event
 *  into a point of it. `still` says that nothing may move. `wake` is called when the toy
 *  may have changed. */
export function hand(el, toy, { at, still, wake }) {
  let held = null, met = false;
  const wear = (name) => {
    for (const c of ["can-grab", "is-held"]) el.classList[c === name ? "add" : "remove"](c);
  };
  const under = (e) => (still() ? null : toy.hit(at(e), e.pointerType === "mouse" ? 0 : 1));
  const hover = (e) => {
    const part = e.pointerType === "mouse" && under(e);
    wear(part ? "can-grab" : "");
  };
  /** Every way a hold can end comes here. Only a hand that lets go throws. */
  const drop = (speed = { x: 0, y: 0 }) => {
    if (!held) return;
    clearTimeout(held.timer);
    const { dragging, id } = held;
    held = null;
    wear("");
    if (el.hasPointerCapture?.(id)) el.releasePointerCapture(id);
    if (dragging) { toy.drop(speed); wake(); }
  };

  el.addEventListener("pointerdown", (e) => {
    if (held || !e.isPrimary || e.button) return;
    const part = under(e);
    if (!part) return;
    const from = at(e);
    const item = { id: e.pointerId, part, from, x: e.clientX, y: e.clientY, trail: [], dragging: false, timer: 0 };
    if (e.pointerType !== "mouse") {
      item.timer = setTimeout(() => {
        if (held !== item || item.dragging) return;
        item.dragging = true;
        toy.grab(item.part, item.from);
        wake();
      }, HOLD);
    }
    held = item;
    el.setPointerCapture?.(e.pointerId); // so letting go outside the window is heard too
    wear("is-held");
  });
  el.addEventListener("pointermove", (e) => {
    if (!held) {
      if (e.buttons) return; // somebody selects text across the picture
      hover(e);
      // The one hint: the first time a mouse comes near, the picture stirs.
      if (!met && e.pointerType === "mouse" && !still()) { met = true; toy.stir(at(e)); wake(); }
      return;
    }
    if (e.pointerId !== held.id) return;
    if (e.pointerType === "mouse" && !e.buttons) return drop(); // the release got lost
    const p = at(e);
    if (!held.dragging) {
      const dx = Math.abs(e.clientX - held.x), dy = Math.abs(e.clientY - held.y), mouse = e.pointerType === "mouse";
      if (Math.hypot(dx, dy) < (mouse ? SLACK.mouse : SLACK.touch)) return;
      clearTimeout(held.timer);
      if (!mouse && dy > dx * 1.45) return; // a finger that goes mostly up or down is scrolling
      held.dragging = true;
      toy.grab(held.part, p);
    }
    held.trail.push({ ...p, at: e.timeStamp });
    if (held.trail.length > 12) held.trail.shift();
    toy.drag(p);
    wake();
  }, { passive: true });
  el.addEventListener("pointerup", (e) => {
    if (e.pointerId !== held?.id) return;
    const { dragging, trail, part, from, x, y } = held;
    drop(speedOf(trail, e.timeStamp));
    // A press that ended elsewhere was no click.
    if (!dragging && Math.hypot(e.clientX - x, e.clientY - y) < 2 * SLACK.touch) {
      toy.push(part, from);
      wake();
    }
    hover(e);
  });
  el.addEventListener("pointerleave", () => { if (!held) wear(""); });

  // A swipe that became a scroll, a second finger, another window, a sleeping tab.
  for (const type of ["pointercancel", "lostpointercapture"]) el.addEventListener(type, (e) => { if (e.pointerId === held?.id) drop(); });
  addEventListener("pointerdown", (e) => { if (held && e.pointerId !== held.id) drop(); }, { capture: true, passive: true });
  addEventListener("blur", () => drop());
  document.addEventListener("visibilitychange", () => { if (document.hidden) drop(); });
  return {
    get held() { return !!held; },
    drop,
  };
}
