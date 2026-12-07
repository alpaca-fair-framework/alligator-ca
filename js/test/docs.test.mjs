import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { scatterSvg } from "../../docs/assets/plot.mjs";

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
