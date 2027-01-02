// Shakes the new toys at random: each must come to rest, exactly at its place.
import assert from "node:assert/strict";
globalThis.Path2D ??= class {};
for (const name of ["nightflow", "basket", "press"]) {
  const { make } = await import(`./${name}.js`); let worst = 0;
  for (let run = 0; run < 200; run++) {
    const toy = make(), R = Math.random, P = () => ({ x: R() * 120 - 10, y: R() * 110 });
    toy.pose(1); toy.key(1);
    const start = JSON.stringify(name === "press" ? 0 : toy.pose(1));
    for (let k = 0; k < 12; k++) {
      const p = P(), part = toy.hit(p);
      if (part && toy.grab && R() < 0.6) { toy.grab(part, p); for (let i = 0; i < 12; i++) { toy.drag(P()); toy.step(R() * 0.05); } toy.drop({ x: R() * 1200 - 600, y: R() * 1200 - 600 }); }
      else if (part && !(name === "nightflow" && part.light)) toy.push(part, p, false); else toy.stir(p);
      for (let i = 0; i < R() * 20; i++) toy.step(0.016);
    }
    let s = 0; while (toy.step(1 / 60) && s < 20) s += 1 / 60;
    assert.ok(s < 20, `${name} rests`); worst = Math.max(worst, s);
    if (name !== "press") assert.equal(JSON.stringify(toy.pose(1)), start, name);
  }
  console.log(name, "ok, longest", worst.toFixed(1), "s");
}
const { make } = await import("./basket.js"), t = make(); t.pose(1); let low = 0;
for (let i = 0; i < 40; i++) { t.push({ basket: true }, { x: 40, y: 80 }); for (let k = 0; k < 9; k++) { t.step(0.016); low = Math.min(low, t.basket.y); } }
console.log("basket highest after 40 clicks", low.toFixed(1)); assert.ok(low > -9);
