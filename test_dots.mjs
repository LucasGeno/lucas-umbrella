// The canvas must open on exactly the dots the static drawing shows, or the
// portrait jumps the first time someone points at it.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { cellAt, readPortrait } from "./js/dots.js";

for (const theme of ["light", "dark"]) {
  const svg = readFileSync(new URL(`css/portrait-${theme}.svg`, import.meta.url), "utf8");
  const radii = readPortrait(svg);
  let drawn = 0;
  for (const [, width, d] of svg.matchAll(/stroke-width="([\d.]+)" d="([^"]+)"/g)) {
    for (const [, x, y] of d.matchAll(/M(\d+) (\d+)/g)) {
      drawn++;
      const i = cellAt(+x, +y), [cx, cy] = cellAt.centre(i);
      assert.ok(Math.abs(cx - x) <= 1 && Math.abs(cy - y) <= 1, `${theme}: dot ${x},${y} lands on its own cell`);
      assert.ok(Math.abs(radii[i] - width / 2) < 0.001, `${theme}: dot ${x},${y} keeps its size`);
    }
  }
  assert.ok(drawn > 1000, `${theme}: the portrait has dots`);
  assert.equal(radii.filter(Boolean).length, drawn, `${theme}: no two dots share a cell`);
}
console.log("dots ok");
