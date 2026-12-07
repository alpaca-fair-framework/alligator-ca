import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { scatterSvg, placeLabels } from "../../docs/assets/plot.mjs";

const root = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const read = (...p) => readFileSync(join(root, ...p), "utf8");

test("the module on the demo page is the module of js/", () => {
  assert.equal(read("docs", "assets", "alligator-ca.mjs"), read("js", "src", "alligator-ca.mjs"));
});

test("the examples on the demo page are the golden inputs", () => {
  for (const name of ["romanempire", "potterlimes"]) {
    for (const kind of ["counts", "dates"]) assert.equal(read("docs", "examples", `${name}-${kind}.csv`), read("golden", name, `${kind}.csv`));
  }
});

test("the plot draws types as circles and units as squares and escapes names", () => {
  const svg = scatterSvg([
    { name: "a<b", kind: "type", x: 0.5, y: -0.2 },
    { name: "u & v", kind: "unit", x: -1, y: 0.7 },
  ]);
  assert.match(svg, /^<svg /);
  assert.equal((svg.match(/<circle /g) || []).length, 2); // one point and one legend mark
  assert.ok(svg.includes("a&lt;b") && svg.includes("u &amp; v"));
  assert.ok(!svg.includes("NaN"));
});

test("a plot of a single point does not divide by zero", () => {
  assert.ok(!scatterSvg([{ name: "x", kind: "type", x: 0, y: 0 }]).includes("NaN"));
});

test("the links of the page carry the hash of the file they point to (python tools/sync_docs.py)", async () => {
  const { createHash } = await import("node:crypto");
  const hash = (...p) => createHash("sha256").update(read(...p).replace(/\r\n/g, "\n")).digest("hex").slice(0, 10);
  const links = (text) => [...text.matchAll(/["'](?:\.\/|assets\/)([\w-]+\.(?:css|js|mjs))\?v=([0-9a-f]+)["']/g)].map((m) => [m[1], m[2]]);
  const found = [...links(read("docs", "index.html")), ...links(read("docs", "assets", "demo.js"))];
  assert.ok(found.length >= 7, "every css, js and module link of the page is stamped");
  for (const [name, stamp] of found) assert.equal(stamp, hash("docs", "assets", name), `${name} changed: run python tools/sync_docs.py`);
});

test("labels stay inside the plot and cover each other less than names set to the right of every marker", () => {
  const area = { x0: 64, y0: 16, x1: 940, y1: 556 };
  const spots = [];
  for (let i = 0; i < 12; i++) spots.push({ name: `Name number ${i}`, cx: 300 + (i % 4) * 70 + (i % 3) * 5, cy: 200 + Math.floor(i / 4) * 26 });
  spots.push({ name: "Right edge", cx: 935, cy: 300 }, { name: "Top left", cx: 70, cy: 20 });
  const places = placeLabels(spots, area);
  const hit = (a, b) => a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1;
  const pairs = (boxes) => boxes.reduce((n, a, i) => n + boxes.slice(i + 1).filter((b) => hit(a, b)).length, 0);
  const naive = spots.map((s) => ({ x0: s.cx + 9, x1: s.cx + 9 + 7.4 * s.name.length, y0: s.cy - 11.5, y1: s.cy + 4.5 }));
  places.forEach((a, i) => {
    assert.ok(a.box.x0 >= area.x0 - 0.5 && a.box.x1 <= area.x1 + 0.5 && a.box.y0 >= area.y0 - 0.5 && a.box.y1 <= area.y1 + 0.5, `label ${i} is inside`);
  });
  assert.ok(pairs(naive) > 0, "the test cluster overlaps when every name goes to the right");
  assert.ok(pairs(places.map((a) => a.box)) < pairs(naive) / 2, "placing the names more than halves the overlaps");
  assert.equal(placeLabels([{ name: "alone", cx: 400, cy: 300 }], area)[0].anchor, "start", "a free label stays to the right");
});
