// Prints the dotted edge for css/crossing.css: 32 rows of the site's grid,
// dots from nothing to closed, 128 dots wide:
// narrow tiles showed a faint seam at each edge in WebKit. Run: node build-crossing.mjs
const ROW = Math.sqrt(3) / 2, ROWS = 32, WIDE = 4, ALL = 128, H = +(ROWS * ROW).toFixed(4);
const n = (x) => +x.toFixed(3), rows = [];
for (let i = 0; i < ROWS; i++) {
  const ink = (i + 0.5) / ROWS, r = ink > 0.93 ? 0.62 : 0.58 * Math.sqrt(ink) ** 1.15;
  // A round-capped dash of no length is a dot, so one path draws a row.
  rows.push(`<path stroke-width='${n(r * 2)}' d='M${i % 2 ? -1 : -0.5} ${n((i + 0.5) * ROW)}${"h0m1 0".repeat(WIDE + 2)}h0'/>`);
}
// Four dots, doubled until the row is full. The copies overlap, so they leave no seam.
let all = `<g id='d${WIDE}'>${rows.join("")}</g>`;
for (let w = WIDE; w < ALL; w *= 2) all = `<g id='d${w * 2}'>${all}<use href='#d${w}' x='${w}'/></g>`;
const svg = (flip) => `<svg xmlns='http://www.w3.org/2000/svg' width='${ALL * 10}' height='${H * 10}' viewBox='0 0 ${ALL} ${H}'><g stroke='#000' stroke-linecap='round'${flip ? ` transform='matrix(1 0 0 -1 0 ${H})'` : ""}>${all}</g></svg>`;
const uri = (s) => `url("data:image/svg+xml,${s.replace(/[<>#]/g, encodeURIComponent)}")`;
console.log(`  --dots-in: ${uri(svg(false))};\n  --dots-out: ${uri(svg(true))};`);
