import { countsToAgt, defaultOptions, readTable, analyse, CaError, VERSION } from "./alligator-ca.mjs";
import { scatterSvg } from "./plot.mjs";

const $ = (id) => document.getElementById(id);
const SEP = { tab: "\t", comma: ",", semicolon: ";", space: " " };
const QUOTE = { double: '"', single: "'", none: "" };
const EXAMPLES = {
  romanempire: { options: { min_types: 1, min_units: 1 } },
  potterlimes: { options: { min_types: 2, min_units: 2 } },
};

function lang() {
  return document.documentElement.lang;
}
function setLang(value) {
  document.documentElement.lang = value;
  try { localStorage.setItem("alligator-ca-lang", value); } catch { /* storage may be blocked */ }
  document.querySelectorAll("[data-ph-en]").forEach((el) => { el.placeholder = el.dataset[value === "de" ? "phDe" : "phEn"]; });
  $("lang-toggle").textContent = value === "de" ? "English" : "Deutsch";
}
const t = (en, de) => (lang() === "de" ? de : en);

function readOptions() {
  const num = (id) => Number($(id).value);
  const header = $("header").value;
  return {
    layout: $("layout").value,
    separator: SEP[$("separator").value],
    quote: QUOTE[$("quote").value],
    header: header === "detect" ? null : header === "yes",
    swap: $("swap").checked,
    min_types: num("min_types"),
    min_units: num("min_units"),
    duplicates: $("duplicates").value,
    coords: $("coords").value,
    sign: $("sign").value,
    weights: $("weights").value,
    floating_value: $("floating_value").value || "9999",
    precision: num("precision"),
    embed: $("embed").checked,
  };
}
function writeOptions(options) {
  for (const [k, v] of Object.entries(options)) {
    if ($(k)) $(k).value = v;
  }
}

function download(name, text, type) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = Object.assign(document.createElement("a"), { href: url, download: name });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

let last = { agt: "", svg: "", template: "" };
let timer = 0;

function show(id, on) { $(id).hidden = !on; }
function clearOutput() {
  $("error").className = "";
  $("error").textContent = "";
  $("warnings").replaceChildren();
}
function fail(message) {
  clearOutput();
  $("error").textContent = message;
  $("error").className = "on";
  show("result", false);
}

function run() {
  clearTimeout(timer);
  const counts = $("counts").value;
  const dates = $("dates").value;
  if (!counts.trim()) { show("result", false); clearOutput(); return; }
  const options = readOptions();
  const name = $("name").value.trim() || "mydata";
  try {
    const result = countsToAgt(counts, dates, options, { name });
    clearOutput();
    last = { agt: result.agt, svg: "", template: result.dates_template };
    const s = result.summary;
    const rows = [
      [t("Entries read / kept", "Einträge gelesen / behalten"), `${s.entries} / ${s.kept}`],
      [t("Types (rows) / units (columns)", "Typen (Zeilen) / Units (Spalten)"), `${s.types} / ${s.units}`],
      [t("Inertia", "Gesamtträgheit"), String(s.inertia)],
    ];
    if (s.eigenvalues) rows.push([t("Eigenvalues", "Eigenwerte"), s.eigenvalues.join(" | ")]);
    if (s.points !== undefined) rows.push([t("Points written", "Geschriebene Punkte"), String(s.points)]);
    $("summary").replaceChildren(...rows.map(([k, v]) => {
      const tr = document.createElement("tr");
      const th = document.createElement("th");
      th.textContent = k;
      const td = document.createElement("td");
      td.textContent = v;
      tr.append(th, td);
      return tr;
    }));
    for (const w of result.warnings) {
      const p = document.createElement("div");
      p.className = "warn";
      p.textContent = w;
      $("warnings").append(p);
    }
    const dropped = result.provenance ? result.provenance.discarded.by_minimum : [];
    $("dropped").replaceChildren(...dropped.map((d) => {
      const li = document.createElement("li");
      li.textContent = `${d.kind} ${d.name}: ${d.reason}`;
      return li;
    }));
    $("dropped-sum").textContent = `${t("Left out by the minimum conditions", "Durch die Mindestbedingungen ausgeschieden")}: ${dropped.length}`;
    show("dropped-box", dropped.length > 0);

    // the plot needs the coordinates, so the analysis is read once more with the same settings
    const table = readTable(counts, defaultOptions(options));
    const [analysis] = analyse(table, options.dims ?? 3, options.sign);
    const points = [];
    if (options.coords !== "col") for (const [n, v] of analysis.rows) points.push({ name: n, kind: "type", x: v[0], y: v[1] });
    if (options.coords !== "row") for (const [n, v] of analysis.cols) points.push({ name: n, kind: "unit", x: v[0], y: v[1] });
    const eig = analysis.eigenvalues;
    const pct = (i) => (analysis.inertia ? ((100 * eig[i]) / analysis.inertia).toFixed(1) : "0");
    last.svg = scatterSvg(points, {
      xLabel: `${t("axis", "Achse")} 1 (${pct(0)} %)`, yLabel: `${t("axis", "Achse")} 2 (${pct(1)} %)`,
      typeName: t("type (row)", "Typ (Zeile)"), unitName: t("unit (column)", "Unit (Spalte)"),
    });
    $("plot").innerHTML = last.svg;

    const hasAgt = result.agt !== "";
    $("agt").textContent = hasAgt ? result.agt : result.dates_template;
    $("agt-title").textContent = hasAgt ? t("AGT file", "AGT-Datei") : t("No dates yet: this is the form to fill in (dates.csv)", "Noch keine Datierungen: das ist das auszufüllende Formular (dates.csv)");
    $("dl-agt").textContent = hasAgt ? t("Download .agt", ".agt herunterladen") : t("Download dates.csv", "dates.csv herunterladen");
    show("result", true);
  } catch (error) {
    if (error instanceof CaError || error instanceof Error) fail(error.message);
    else throw error;
  }
}
function later() { clearTimeout(timer); timer = setTimeout(run, 250); }

async function loadExample(key) {
  try {
    const [c, d] = await Promise.all([`examples/${key}-counts.csv`, `examples/${key}-dates.csv`].map((u) => fetch(u).then((r) => { if (!r.ok) throw new Error(u); return r.text(); })));
    $("counts").value = c;
    $("dates").value = d;
    $("name").value = key;
    $("layout").value = "list";
    $("separator").value = "tab";
    writeOptions(EXAMPLES[key].options);
    run();
  } catch {
    fail(t("The example could not be loaded (the page has to be served over http, not opened from a file).", "Das Beispiel konnte nicht geladen werden (die Seite muss über http geladen werden, nicht als Datei geöffnet)."));
  }
}

function wireDrop(zone, target) {
  const read = (file) => file.text().then((text) => { $(target).value = text.replace(/^﻿/, ""); if (target === "counts" && !$("name").value) $("name").value = file.name.replace(/\.[^.]+$/, ""); later(); });
  zone.addEventListener("dragover", (e) => { e.preventDefault(); zone.classList.add("over"); });
  zone.addEventListener("dragleave", () => zone.classList.remove("over"));
  zone.addEventListener("drop", (e) => { e.preventDefault(); zone.classList.remove("over"); if (e.dataTransfer.files[0]) read(e.dataTransfer.files[0]); });
  zone.querySelector("input[type=file]").addEventListener("change", (e) => { if (e.target.files[0]) read(e.target.files[0]); e.target.value = ""; });
}

function init() {
  let stored = null;
  try { stored = localStorage.getItem("alligator-ca-lang"); } catch { /* blocked */ }
  const asked = new URLSearchParams(location.search).get("lang");
  const guess = (navigator.language || "en").startsWith("de") ? "de" : "en";
  setLang(asked === "de" || asked === "en" ? asked : stored || guess);
  $("version").textContent = VERSION;
  $("lang-toggle").addEventListener("click", () => { setLang(lang() === "de" ? "en" : "de"); run(); });
  wireDrop($("drop-counts"), "counts");
  wireDrop($("drop-dates"), "dates");
  document.querySelectorAll("[data-example]").forEach((b) => b.addEventListener("click", () => loadExample(b.dataset.example)));
  document.querySelectorAll("textarea, #options input, #options select, #name").forEach((el) => el.addEventListener("input", later));
  $("run").addEventListener("click", run);
  $("dl-agt").addEventListener("click", () => download(`${$("name").value.trim() || "mydata"}${last.agt ? ".agt" : "-dates.csv"}`, last.agt || last.template, "text/plain;charset=utf-8"));
  $("dl-svg").addEventListener("click", () => download(`${$("name").value.trim() || "mydata"}-plot.svg`, last.svg, "image/svg+xml"));
  $("clear").addEventListener("click", () => { $("counts").value = ""; $("dates").value = ""; run(); });
}
init();
