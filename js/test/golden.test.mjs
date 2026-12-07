import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { countsToAgt, sha256, defaultOptions } from "../src/alligator-ca.mjs";

const root = join(dirname(fileURLToPath(import.meta.url)), "..", "..", "golden");
const spec = JSON.parse(readFileSync(join(root, "cases.json"), "utf8"));
const read = (...p) => readFileSync(join(root, ...p), "utf8");

function dataBlock(agt) {
  const lines = agt.split("\n");
  const weights = lines[2].slice(1).split("|").map(Number);
  const rows = lines.slice(lines.indexOf("#data") + 2, lines.indexOf("#provenance") === -1 ? undefined : lines.indexOf("#provenance")).filter(Boolean).map((l) => l.split("\t"));
  return { weights, rows };
}

for (const c of spec.cases) {
  test(`golden: ${c.name}`, () => {
    const out = countsToAgt(read(c.folder, "counts.csv"), read(c.folder, "dates.csv"), c.options, { name: c.name });
    const want = dataBlock(read(c.folder, `expected-${c.name}.agt`));
    const got = dataBlock(out.agt);
    assert.equal(got.rows.length, want.rows.length);
    got.weights.forEach((w, i) => assert.ok(Math.abs(w - want.weights[i]) <= spec.tolerance.eigenvalues));
    got.rows.forEach((row, i) => {
      assert.equal(row[0], want.rows[i][0]);
      for (const k of [1, 2, 3]) {
        const a = Number(row[k]);
        const b = Number(want.rows[i][k]);
        // sign "none": the sign is whatever the eigen solver returns, so only the size is compared
        const [x, y] = c.skip_sign_check ? [Math.abs(a), Math.abs(b)] : [a, b];
        assert.ok(Math.abs(x - y) <= spec.tolerance.coordinates, `${row[0]} column ${k}`);
      }
      assert.deepEqual(row.slice(4), want.rows[i].slice(4));
    });
  });
}

test("sha256 matches the known vectors", () => {
  assert.equal(sha256(""), "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855");
  assert.equal(sha256("abc"), "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
});

test("unknown options are refused", () => {
  assert.throws(() => defaultOptions({ minTypes: 2 }), /unknown option/);
});
