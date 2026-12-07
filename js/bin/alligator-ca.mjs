#!/usr/bin/env node
// node js/bin/alligator-ca.mjs counts.csv dates.csv [out.agt] [--name NAME] [--min-types N] [--min-units N] [--coords both|col|row]
//   [--layout list|matrix] [--sep tab|comma|semicolon|space] [--swap] [--weights eigen|equal] [--no-provenance]
import { readFileSync, writeFileSync } from "node:fs";
import { SEPARATORS, countsToAgt } from "../src/alligator-ca.mjs";

const args = process.argv.slice(2);
const positional = [];
const options = {};
const extra = {};
for (let i = 0; i < args.length; i++) {
  const a = args[i];
  if (a === "--name") extra.name = args[++i];
  else if (a === "--min-types") options.min_types = Number(args[++i]);
  else if (a === "--min-units") options.min_units = Number(args[++i]);
  else if (a === "--coords") options.coords = args[++i];
  else if (a === "--layout") options.layout = args[++i];
  else if (a === "--sep") options.separator = SEPARATORS[args[++i]];
  else if (a === "--weights") options.weights = args[++i];
  else if (a === "--swap") options.swap = true;
  else if (a === "--no-provenance") options.embed = false;
  else positional.push(a);
}
if (positional.length < 2) {
  console.error("usage: alligator-ca.mjs counts.csv dates.csv [out.agt] [options]");
  process.exit(2);
}
const result = countsToAgt(readFileSync(positional[0], "utf8"), readFileSync(positional[1], "utf8"), options, extra);
for (const w of result.warnings) console.error("warning:", w);
if (positional[2]) writeFileSync(positional[2], result.agt);
else process.stdout.write(result.agt);
