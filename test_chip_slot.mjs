import assert from "node:assert/strict";

// The identity chip slot every plaque page ships: inside .plaque-chrome, left
// of the theme toggle, hidden for signed-out visitors (data-authed-only) so
// only signed-in sessions show the account chip in the header.
export function assertChipSlot(html, file) {
  const chrome = html.match(/<div class="plaque-chrome">([\s\S]*?)<button class="theme-toggle"/);
  assert.ok(chrome, `${file} chip slot sits in .plaque-chrome before the toggle`);
  assert.match(
    chrome[1],
    /<div class="identity-chip-wrap">\s*<span class="identity-chip" data-state="loading" data-authed-only hidden><\/span>\s*<\/div>/,
    `${file} chip placeholder is an authed-only hidden slot`,
  );
  assert.ok(!html.includes("_guest.png"), `${file} has no guest image`);
  assert.match(html, /href="\/static\/_shared\/identity-chip\.css(\?v=\d+)?"/, `${file} loads the chip styles`);
}
