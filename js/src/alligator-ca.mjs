/**
 * alligator-ca, the JavaScript version: correspondence analysis, step 1 of the Alligator.
 * A table of counts and a list of dates become an AGT file.
 *
 * One ES module without dependencies, for the browser and for Node (18 and later). It does what the
 * Python version (python/src/alligator_ca/core.py) and the R package (r-package/) do, and is held to
 * the same golden files (golden/). The mathematics and every option are written down in spec/SPEC.md.
 * The names of the options are the same in all three languages (snake_case).
 *
 * The singular value decomposition goes through the eigenvalues of the smaller of S'S and SS' with
 * Jacobi rotations, exact to about twelve digits for tables of a few hundred rows.
 */

export const VERSION = "0.1.0";

export const SEPARATORS = { tab: "\t", comma: ",", semicolon: ";", space: " " };
export const QUOTES = { double: '"', single: "'", none: "" };
export const AGT_HEADER = ["name", "x", "y", "z", "von", "bis", "fixed"];
const NEGLIGIBLE = 1e-12;

export class CaError extends Error {
  constructor(message) {
    super(message);
    this.name = "CaError";
  }
}

/** The defaults of every option. `header: null` means: look at the first line. */
export function defaultOptions(overrides = {}) {
  const options = {
    layout: "list", // "list": type, unit, incidences | "matrix"
    separator: "\t",
    quote: '"',
    header: null,
    swap: false, // swap type and unit
    min_types: 1, // a type must occur in at least this many units
    min_units: 1, // a unit must hold at least this many types
    duplicates: "last", // "last": as the R script does, or "sum"
    dims: 3,
    coords: "both", // "col", "row" or "both"
    sign: "maxabs", // or "none"
    weights: "eigen", // or "equal"
    floating_value: "9999",
    precision: 4,
    embed: true, // append the provenance record to the AGT file
  };
  for (const key of Object.keys(overrides)) {
    if (!(key in options)) throw new CaError(`unknown option ${JSON.stringify(key)}`);
  }
  return { ...options, ...overrides };
}

// ---------------------------------------------------------------------------
// reading
// ---------------------------------------------------------------------------
const NUMBER = /^[+-]?(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?$/;

function number(text) {
  const t = String(text).trim().replace(",", ".");
  if (!NUMBER.test(t)) return null;
  const value = Number(t);
  return Number.isFinite(value) ? value : null;
}

/** csv.reader of Python: fields, quote character, "" inside a quoted field; blank lines are dropped later. */
function parseCsv(text, delimiter, quote, skipInitialSpace) {
  const rows = [];
  let row = [];
  let cell = "";
  let inQuotes = false;
  let atStart = true;
  const endCell = () => {
    row.push(cell);
    cell = "";
    atStart = true;
  };
  const endRow = () => {
    endCell();
    rows.push(row);
    row = [];
  };
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === quote) {
        if (text[i + 1] === quote) {
          cell += quote;
          i++;
        } else inQuotes = false;
      } else cell += ch;
      continue;
    }
    if (quote && ch === quote && atStart) {
      inQuotes = true;
      atStart = false;
    } else if (ch === delimiter) endCell();
    else if (ch === "\r") {
      if (text[i + 1] === "\n") i++;
      endRow();
    } else if (ch === "\n") endRow();
    else if (skipInitialSpace && ch === " " && atStart) continue;
    else {
      cell += ch;
      atStart = false;
    }
  }
  if (cell !== "" || row.length) endRow();
  return rows;
}

function lines(text, options) {
  const clean = text.replace(/^﻿/, "");
  return parseCsv(clean, options.separator, options.quote, options.separator === " ")
    .map((line) => line.map((c) => c.trim()))
    .filter((line) => line.some((c) => c));
}

const key = (kind, unit) => `${kind}\u0000${unit}`;
const unkey = (k) => k.split("\u0000");
const sorted = (values) => [...values].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));

/** Read a list (type, unit, incidences) or a matrix and apply the minima. */
export function readTable(text, options = defaultOptions()) {
  const rows = lines(text, options);
  if (!rows.length) throw new CaError("the table of counts is empty");
  let entries = [];
  const notes = [];
  if (options.layout === "matrix") {
    const header = options.header !== false;
    const names = header ? rows[0].slice(1) : rows[0].slice(1).map((_, i) => `unit${i + 1}`);
    const body = header ? rows.slice(1) : rows;
    body.forEach((line, index) => {
      const lineNumber = index + (header ? 2 : 1);
      names.forEach((name, j) => {
        if (j + 1 >= line.length) return;
        const cell = line[j + 1];
        const count = cell ? number(cell) : 0;
        if (count === null) throw new CaError(`line ${lineNumber}: ${JSON.stringify(cell)} is not a number`);
        if (count > 0) entries.push([line[0], name, count]);
      });
    });
  } else if (options.layout === "list") {
    let header = options.header;
    if (header === null) header = rows[0].length >= 3 && number(rows[0][2]) === null;
    rows.forEach((line, index) => {
      const lineNumber = index + 1;
      if (header && lineNumber === 1) return;
      if (line.length < 3) {
        throw new CaError(
          `line ${lineNumber}: three columns are needed (type, unit, incidences), found ${line.length} -- is the field separator right?`,
        );
      }
      const count = number(line[2]);
      if (count === null) throw new CaError(`line ${lineNumber}: ${JSON.stringify(line[2])} is not a number`);
      if (count > 0) entries.push([line[0], line[1], count]);
    });
  } else {
    throw new CaError(`unknown layout ${JSON.stringify(options.layout)}: use 'list' or 'matrix'`);
  }
  if (options.swap) entries = entries.map(([kind, unit, count]) => [unit, kind, count]);

  let cells = new Map();
  let repeated = 0;
  for (const [kind, unit, count] of entries) {
    const k = key(kind, unit);
    if (cells.has(k)) {
      repeated += 1;
      cells.set(k, options.duplicates === "sum" ? cells.get(k) + count : count);
    } else cells.set(k, count);
  }
  if (repeated) {
    const what = options.duplicates === "sum" ? "added up" : "overwritten, as the R script does";
    notes.push(`${repeated} type/unit pairs occur more than once; the counts are ${what}`);
  }
  const read = cells.size;
  let discarded;
  [cells, discarded] = applyMinima(cells, options.min_types, options.min_units);
  const kinds = sorted(new Set([...cells.keys()].map((k) => unkey(k)[0])));
  const units = sorted(new Set([...cells.keys()].map((k) => unkey(k)[1])));
  return { rows: kinds, cols: units, cells, read, kept: cells.size, notes, discarded, repeated };
}

/** Types in too few units and units with too few types go, until nothing changes. */
function applyMinima(cells, minTypes, minUnits) {
  const discarded = [];
  while (minTypes > 1 || minUnits > 1) {
    const inUnits = new Map();
    const ofTypes = new Map();
    for (const k of cells.keys()) {
      const [kind, unit] = unkey(k);
      inUnits.set(kind, (inUnits.get(kind) || 0) + 1);
      ofTypes.set(unit, (ofTypes.get(unit) || 0) + 1);
    }
    const goneTypes = sorted([...inUnits].filter(([, n]) => n < minTypes).map(([k]) => k));
    const goneUnits = sorted([...ofTypes].filter(([, n]) => n < minUnits).map(([u]) => u));
    if (!goneTypes.length && !goneUnits.length) break;
    for (const k of goneTypes) {
      discarded.push({ kind: "type", name: k, reason: `occurs in ${inUnits.get(k)} unit(s); the minimum is ${minTypes}` });
    }
    for (const u of goneUnits) {
      discarded.push({ kind: "unit", name: u, reason: `holds ${ofTypes.get(u)} type(s); the minimum is ${minUnits}` });
    }
    const next = new Map();
    for (const [k, n] of cells) {
      const [kind, unit] = unkey(k);
      if (!goneTypes.includes(kind) && !goneUnits.includes(unit)) next.set(k, n);
    }
    cells = next;
  }
  return [cells, discarded];
}

// ---------------------------------------------------------------------------
// the analysis
// ---------------------------------------------------------------------------
/** Eigenvalues and eigenvectors (as columns) of a symmetric matrix. */
function jacobi(matrix) {
  const n = matrix.length;
  const a = matrix.map((row) => row.slice());
  const v = Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_, j) => (i === j ? 1 : 0)));
  let total = 1e-300;
  for (let i = 0; i < n; i++) total += a[i][i] ** 2;
  for (let sweep = 0; sweep < 80; sweep++) {
    let off = 0;
    for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) off += a[i][j] ** 2;
    if (off < 1e-30 * total) break;
    for (let p = 0; p < n - 1; p++) {
      for (let q = p + 1; q < n; q++) {
        if (Math.abs(a[p][q]) < 1e-300) continue;
        const theta = (a[q][q] - a[p][p]) / (2 * a[p][q]);
        const sign = theta < 0 || Object.is(theta, -0) ? -1 : 1;
        const t = sign / (Math.abs(theta) + Math.sqrt(theta * theta + 1));
        const c = 1 / Math.sqrt(t * t + 1);
        const s = t * c;
        for (let k = 0; k < n; k++) {
          const kp = a[k][p];
          const kq = a[k][q];
          a[k][p] = c * kp - s * kq;
          a[k][q] = s * kp + c * kq;
        }
        for (let k = 0; k < n; k++) {
          const pk = a[p][k];
          const qk = a[q][k];
          a[p][k] = c * pk - s * qk;
          a[q][k] = s * pk + c * qk;
        }
        for (let k = 0; k < n; k++) {
          const kp = v[k][p];
          const kq = v[k][q];
          v[k][p] = c * kp - s * kq;
          v[k][q] = s * kp + c * kq;
        }
      }
    }
  }
  const order = [...Array(n).keys()].sort((i, j) => a[j][j] - a[i][i] || i - j);
  return [order.map((i) => a[i][i]), v.map((row) => order.map((i) => row[i]))];
}

/** Correspondence analysis of a table; returns [analysis, warnings]. */
export function analyse(table, dims = 3, sign = "maxabs") {
  const warnings = [];
  const { rows, cols } = table;
  if (rows.length < 2 || cols.length < 2) {
    throw new CaError(
      `a correspondence analysis needs at least two types and two units, found ${rows.length} and ${cols.length} after the minimum conditions`,
    );
  }
  const indexR = new Map(rows.map((name, i) => [name, i]));
  const indexC = new Map(cols.map((name, j) => [name, j]));
  const n = rows.map(() => cols.map(() => 0));
  for (const [k, count] of table.cells) {
    const [kind, unit] = unkey(k);
    n[indexR.get(kind)][indexC.get(unit)] = count;
  }
  let grand = 0;
  for (const line of n) for (const x of line) grand += x;
  const sum = (xs) => xs.reduce((acc, x) => acc + x, 0);
  const r = n.map((line) => sum(line) / grand);
  const c = cols.map((_, j) => sum(n.map((line) => line[j])) / grand);
  const s = rows.map((_, i) => cols.map((_, j) => (n[i][j] / grand - r[i] * c[j]) / Math.sqrt(r[i] * c[j])));

  let values;
  let vectors;
  let rowF;
  let colF;
  if (cols.length <= rows.length) {
    const gram = cols.map((_, a) => cols.map((_, b) => sum(rows.map((_, i) => s[i][a] * s[i][b]))));
    [values, vectors] = jacobi(gram);
    values = values.map((x) => Math.max(x, 0));
    colF = cols.map((_, j) => cols.map((_, k) => (vectors[j][k] * Math.sqrt(values[k])) / Math.sqrt(c[j])));
    rowF = rows.map((_, i) => cols.map((_, k) => sum(cols.map((_, j) => s[i][j] * vectors[j][k])) / Math.sqrt(r[i])));
  } else {
    const gram = rows.map((_, a) => rows.map((_, b) => sum(cols.map((_, j) => s[a][j] * s[b][j]))));
    [values, vectors] = jacobi(gram);
    values = values.map((x) => Math.max(x, 0));
    rowF = rows.map((_, i) => rows.map((_, k) => (vectors[i][k] * Math.sqrt(values[k])) / Math.sqrt(r[i])));
    colF = cols.map((_, j) => rows.map((_, k) => sum(rows.map((_, i) => s[i][j] * vectors[i][k])) / Math.sqrt(c[j])));
  }

  const top = values.length ? values[0] : 0;
  const keep = [];
  for (let k = 0; k < Math.min(dims, values.length); k++) if (values[k] > NEGLIGIBLE * Math.max(top, 1e-300)) keep.push(k);
  if (keep.length < dims) warnings.push(`the table has only ${keep.length} informative axes; the missing ones are written as 0`);
  const pad = (vector) => {
    const picked = keep.map((k) => vector[k]);
    while (picked.length < dims) picked.push(0);
    return picked;
  };
  const rowCoords = rowF.map(pad);
  const colCoords = colF.map(pad);
  const eig = keep.map((k) => values[k]);
  while (eig.length < dims) eig.push(0);

  const flipped = [];
  if (sign === "maxabs") {
    const all = [...rowCoords, ...colCoords];
    for (let axis = 0; axis < dims; axis++) {
      let position = 0;
      let biggest = -1;
      all.forEach((line, idx) => {
        if (Math.abs(line[axis]) > biggest) {
          biggest = Math.abs(line[axis]);
          position = idx;
        }
      });
      if (all[position][axis] < 0) {
        flipped.push(axis < 3 ? "xyz"[axis] : String(axis + 1));
        for (const line of all) line[axis] = -line[axis];
      }
    }
  } else if (sign !== "none") {
    throw new CaError(`unknown sign convention ${JSON.stringify(sign)}: use 'maxabs' or 'none'`);
  }
  return [
    {
      rows: new Map(rows.map((name, i) => [name, rowCoords[i]])),
      cols: new Map(cols.map((name, j) => [name, colCoords[j]])),
      eigenvalues: eig,
      inertia: sum(values),
      flipped,
      sign_used: sign,
    },
    warnings,
  ];
}

// ---------------------------------------------------------------------------
// dates, the AGT file, the record of what was done
// ---------------------------------------------------------------------------
/** `dates.csv`: a header with name, from, to and optionally fixed. */
export function readDates(text, separator = null) {
  const clean = text.replace(/^﻿/, "");
  const first = clean.trim() ? clean.split(/\r\n|\n|\r/)[0] : "";
  if (separator === null) {
    const count = (ch) => first.split(ch).length - 1;
    separator = [",", ";", "\t"].reduce((best, ch) => (count(ch) > count(best) ? ch : best), ",");
  }
  const table = parseCsv(clean, separator, '"', false).filter((line) => line.length);
  const header = table.length ? table[0] : [];
  const fields = new Map(header.map((name, i) => [(name || "").trim().toLowerCase(), i]));
  for (const needed of ["name", "from", "to"]) {
    if (!fields.has(needed)) {
      throw new CaError(
        `the dates need a header line with the columns name, from, to (and fixed); found: ${header.join(", ") || "nothing"}`,
      );
    }
  }
  const cell = (line, field) => (fields.has(field) && line[fields.get(field)] !== undefined ? line[fields.get(field)] : "").trim();
  const out = [];
  for (const line of table.slice(1)) {
    const name = cell(line, "name");
    if (!name) continue;
    const item = { name, from: cell(line, "from"), to: cell(line, "to"), fixed: cell(line, "fixed") };
    for (const column of ["from", "to"]) {
      if (item[column] && number(item[column]) === null) {
        throw new CaError(`dates, ${JSON.stringify(name)}: '${column}' is not a number: ${JSON.stringify(item[column])} (a stray tab or a decimal comma?)`);
      }
    }
    out.push(item);
  }
  return out;
}

/** A dates.csv to fill in: one line per point, everything floating. */
export function datesTemplate(names, floatingValue = "9999") {
  return ["name,from,to,fixed", ...names.map((name) => `${name},${floatingValue},${floatingValue},floating`)].join("\n") + "\n";
}

function flag(item, floatingValue) {
  if (item.fixed) return item.fixed;
  const both = item.from !== "" && item.from !== floatingValue && item.to !== "" && item.to !== floatingValue;
  return both ? "fixed" : "floating";
}

function coordinate(value, precision) {
  const text = value.toFixed(precision);
  return text.startsWith("-") && Number(text) === 0 ? text.slice(1) : text;
}

function pointsOf(analysis, coords) {
  if (!["row", "col", "both"].includes(coords)) throw new CaError(`unknown coords ${JSON.stringify(coords)}: use 'col', 'row' or 'both'`);
  const points = new Map();
  if (coords === "row" || coords === "both") for (const [k, v] of analysis.rows) points.set(k, v);
  if (coords === "col" || coords === "both") for (const [k, v] of analysis.cols) points.set(k, v);
  return points;
}

/** Join the coordinates with the dates and write the file: [text, warnings, summary]. */
export function buildAgt(analysis, dates, options, strict = false) {
  const points = pointsOf(analysis, options.coords);
  const warnings = [];
  const missing = dates.filter((item) => !points.has(item.name)).map((item) => item.name);
  if (missing.length) {
    const text = `${missing.length} dated names are not points of the analysis and are left out: ${missing.slice(0, 5).join(", ")}`;
    if (strict) throw new CaError(text);
    warnings.push(text + (missing.length > 5 ? " ..." : ""));
  }
  const chosen = dates.filter((item) => points.has(item.name));
  if (!chosen.length) {
    throw new CaError(
      "no name of the dates table matches a point of the analysis; check that names are spelled alike and that type and unit are not swapped",
    );
  }
  if (!chosen.some((item) => flag(item, options.floating_value) === "fixed")) {
    throw new CaError(
      "no point of the dates table has a date: every line is floating, so the transformation has nothing to take a date from; fill in from and to for at least some lines (the table you get without dates is only a form to fill in)",
    );
  }
  const eig = analysis.eigenvalues;
  let weights;
  if (options.weights === "equal") weights = "1.0|1.0|1.0";
  else if (options.weights === "eigen") weights = eig.slice(0, 3).map((v) => v.toFixed(6)).join("|");
  else throw new CaError(`unknown weights ${JSON.stringify(options.weights)}: use 'eigen' or 'equal'`);
  const lines = [`#${options.floating_value}`, "#true", `#${weights}`, "#data", AGT_HEADER.join("\t")];
  for (const item of chosen) {
    const [x, y, z] = points.get(item.name).slice(0, 3).map((v) => coordinate(v, options.precision));
    lines.push([item.name, x, y, z, item.from, item.to, flag(item, options.floating_value)].join("\t"));
  }
  const text = lines.join("\n") + "\n";
  const summary = { points: chosen.length, left_out: points.size - chosen.length, eigenvalues: eig.slice(0, 3).map((v) => round(v, 6)) };
  return [text, warnings, summary];
}

const round = (value, digits) => Number(value.toFixed(digits));

/** SHA-256 of a string (UTF-8), hex; synchronous, so that it works in the browser and in Node alike. */
export function sha256(message) {
  const bytes = new TextEncoder().encode(message);
  const K = new Uint32Array(64);
  for (let i = 0, candidate = 2; i < 64; candidate++) {
    let prime = true;
    for (let d = 2; d * d <= candidate; d++) if (candidate % d === 0) prime = false;
    if (prime) K[i++] = Math.floor((candidate ** (1 / 3) % 1) * 2 ** 32);
  }
  const H = new Uint32Array(8);
  for (let i = 0, candidate = 2; i < 8; candidate++) {
    let prime = true;
    for (let d = 2; d * d <= candidate; d++) if (candidate % d === 0) prime = false;
    if (prime) H[i++] = Math.floor((candidate ** 0.5 % 1) * 2 ** 32);
  }
  const length = bytes.length;
  const padded = new Uint8Array(((length + 9 + 63) >> 6) << 6);
  padded.set(bytes);
  padded[length] = 0x80;
  const view = new DataView(padded.buffer);
  view.setUint32(padded.length - 8, Math.floor((length * 8) / 2 ** 32));
  view.setUint32(padded.length - 4, (length * 8) >>> 0);
  const w = new Uint32Array(64);
  const rotr = (x, n) => (x >>> n) | (x << (32 - n));
  for (let offset = 0; offset < padded.length; offset += 64) {
    for (let i = 0; i < 16; i++) w[i] = view.getUint32(offset + i * 4);
    for (let i = 16; i < 64; i++) {
      const s0 = rotr(w[i - 15], 7) ^ rotr(w[i - 15], 18) ^ (w[i - 15] >>> 3);
      const s1 = rotr(w[i - 2], 17) ^ rotr(w[i - 2], 19) ^ (w[i - 2] >>> 10);
      w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
    }
    let [a, b, c, d, e, f, g, h] = H;
    for (let i = 0; i < 64; i++) {
      const t1 = (h + (rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25)) + ((e & f) ^ (~e & g)) + K[i] + w[i]) >>> 0;
      const t2 = ((rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22)) + ((a & b) ^ (a & c) ^ (b & c))) >>> 0;
      h = g; g = f; f = e; e = (d + t1) >>> 0; d = c; c = b; b = a; a = (t1 + t2) >>> 0;
    }
    H[0] += a; H[1] += b; H[2] += c; H[3] += d; H[4] += e; H[5] += f; H[6] += g; H[7] += h;
  }
  return [...H].map((x) => x.toString(16).padStart(8, "0")).join("");
}

/** What happened between the table of counts and the AGT file; deterministic: a content hash, no clock. */
export function provenanceRecord(counts, dates, options, table, analysis, summary, leftOut, undated, name) {
  const quotes = Object.fromEntries(Object.entries(QUOTES).map(([k, v]) => [v, k]));
  const separators = Object.fromEntries(Object.entries(SEPARATORS).map(([k, v]) => [v, k]));
  const eig = analysis.eigenvalues;
  return {
    format: 1,
    software: { name: "alligator-ca", version: VERSION, language: "javascript" },
    method:
      "correspondence analysis, principal coordinates (Benzecri); after the R script of the ADP service by Allard Mees (FactoMineR CA)",
    name: name || "",
    input: {
      counts_sha256: sha256(counts),
      dates_sha256: sha256(dates),
      entries: summary.entries,
      entries_kept: summary.kept,
      types: summary.types,
      units: summary.units,
      pairs_repeated: table.repeated,
    },
    settings: {
      layout: options.layout,
      field_separator: separators[options.separator] ?? options.separator,
      text_delimiter: quotes[options.quote] ?? options.quote,
      header: options.header === null ? "detected" : options.header,
      swap_type_and_unit: options.swap,
      minimum_for_types: options.min_types,
      minimum_for_units: options.min_units,
      repeated_pairs: options.duplicates,
      points_written: options.coords,
      sign_convention: analysis.sign_used || options.sign,
      weights: options.weights,
      decimals: options.precision,
      floating_value: options.floating_value,
      axes: options.dims,
    },
    result: {
      eigenvalues: eig.map((v) => round(v, 6)),
      inertia: round(analysis.inertia, 6),
      explained_percent: eig.map((v) => (analysis.inertia ? round((100 * v) / analysis.inertia, 2) : 0)),
      axes_turned: analysis.flipped,
      points_written: summary.points || 0,
    },
    discarded: { by_minimum: table.discarded, analysed_without_date: undated, dated_without_point: leftOut },
  };
}

/** JSON like Python's json.dumps(indent=2, sort_keys=True, ensure_ascii=False). */
export function stringify(value, indent = "") {
  if (Array.isArray(value)) {
    if (!value.length) return "[]";
    const inner = indent + "  ";
    return "[\n" + value.map((v) => inner + stringify(v, inner)).join(",\n") + "\n" + indent + "]";
  }
  if (value && typeof value === "object") {
    const keys = Object.keys(value).sort();
    if (!keys.length) return "{}";
    const inner = indent + "  ";
    return "{\n" + keys.map((k) => `${inner}${JSON.stringify(k)}: ${stringify(value[k], inner)}`).join(",\n") + "\n" + indent + "}";
  }
  return JSON.stringify(value);
}

export const withProvenance = (agtText, record) => agtText + "#provenance\n" + stringify(record) + "\n";

/**
 * Everything in one call: the text of the counts and of the dates in, an AGT file out.
 * `extra`: { dates_separator, strict, name }.
 */
export function countsToAgt(counts, dates, options = {}, extra = {}) {
  const opts = defaultOptions(options);
  const { dates_separator = null, strict = false, name = null } = extra;
  const table = readTable(counts, opts);
  const [analysis, warnings] = analyse(table, opts.dims, opts.sign);
  const summary = {
    entries: table.read,
    kept: table.kept,
    types: table.rows.length,
    units: table.cols.length,
    inertia: round(analysis.inertia, 6),
  };
  if (!dates.trim()) {
    const names = sorted(pointsOf(analysis, opts.coords).keys());
    return { agt: "", dates_template: datesTemplate(names, opts.floating_value), warnings: [...warnings, ...table.notes], summary, provenance: null };
  }
  const parsed = readDates(dates, dates_separator);
  const [text, more, extraSummary] = buildAgt(analysis, parsed, opts, strict);
  Object.assign(summary, extraSummary);
  const points = pointsOf(analysis, opts.coords);
  const dated = new Set(parsed.map((item) => item.name));
  const record = provenanceRecord(
    counts, dates, opts, table, analysis, summary,
    sorted([...dated].filter((n) => !points.has(n))), sorted([...points.keys()].filter((n) => !dated.has(n))), name,
  );
  return {
    agt: opts.embed ? withProvenance(text, record) : text,
    dates_template: "",
    warnings: [...warnings, ...table.notes, ...more],
    summary,
    provenance: record,
  };
}
