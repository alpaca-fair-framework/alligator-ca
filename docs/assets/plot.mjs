// A plain SVG scatter plot of the first two axes: types are circles, units are squares. No library.
const esc = (text) => String(text).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

const CHAR = 7.4; // average width of a character at 14 px, for placing labels without a browser
const LINE = 16;

/**
 * Where the names go. `spots` are the markers in pixels: [{ name, cx, cy }]; `area` the plot area { x0, y0, x1, y1 }.
 * Every name tries the right of its marker first, then left, above, below and the four corners, and takes the
 * first place that stays inside the area and touches no other name and no other marker; if none is free it takes
 * the place with the least overlap. Returns [{ x, y, anchor, box }] in the order of `spots`.
 */
export function placeLabels(spots, area) {
  const hit = (a, b) => a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1;
  const overlap = (a, b) => Math.max(0, Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0)) * Math.max(0, Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0));
  const markers = spots.map((s) => ({ x0: s.cx - 7, y0: s.cy - 7, x1: s.cx + 7, y1: s.cy + 7 }));
  const placed = [];
  return spots.map((s, i) => {
    const w = CHAR * s.name.length;
    const right = { x: s.cx + 9, anchor: "start" };
    const left = { x: s.cx - 9, anchor: "end" };
    const mid = { x: s.cx, anchor: "middle" };
    const options = [
      { ...right, y: s.cy + 4.5 }, { ...left, y: s.cy + 4.5 }, { ...mid, y: s.cy - 11 }, { ...mid, y: s.cy + 22 },
      { ...right, y: s.cy - 8 }, { ...right, y: s.cy + 17 }, { ...left, y: s.cy - 8 }, { ...left, y: s.cy + 17 },
    ].map((o) => {
      const x0 = o.anchor === "start" ? o.x : o.anchor === "end" ? o.x - w : o.x - w / 2;
      return { ...o, box: { x0, x1: x0 + w, y0: o.y - LINE + 4, y1: o.y + 4 } };
    });
    const cost = (o) => {
      const outside = (o.box.x0 < area.x0 ? area.x0 - o.box.x0 : 0) + (o.box.x1 > area.x1 ? o.box.x1 - area.x1 : 0)
        + (o.box.y0 < area.y0 ? area.y0 - o.box.y0 : 0) + (o.box.y1 > area.y1 ? o.box.y1 - area.y1 : 0);
      let total = outside * 1000;
      for (const q of placed) if (hit(o.box, q)) total += overlap(o.box, q) + 1;
      markers.forEach((q, j) => { if (j !== i && hit(o.box, q)) total += overlap(o.box, q) + 1; });
      return total;
    };
    let best = options[0];
    let least = cost(best);
    for (const o of options.slice(1)) {
      if (least === 0) break;
      const c = cost(o);
      if (c < least) [best, least] = [o, c];
    }
    placed.push(best.box);
    return best;
  });
}

/** points: [{ name, kind: "type" | "unit", x, y }] -> the text of an SVG file. */
export function scatterSvg(points, { xLabel = "axis 1", yLabel = "axis 2", maxLabels = 80, typeName = "type", unitName = "unit" } = {}) {
  const W = 960;
  const H = 640;
  const m = { l: 64, r: 20, t: 16, b: 84 };
  const xs = points.map((p) => p.x).concat(0);
  const ys = points.map((p) => p.y).concat(0);
  let [x0, x1] = [Math.min(...xs), Math.max(...xs)];
  let [y0, y1] = [Math.min(...ys), Math.max(...ys)];
  const padX = (x1 - x0 || 1) * 0.08;
  const padY = (y1 - y0 || 1) * 0.08;
  [x0, x1, y0, y1] = [x0 - padX, x1 + padX, y0 - padY, y1 + padY];
  const sx = (x) => (m.l + ((x - x0) / (x1 - x0)) * (W - m.l - m.r)).toFixed(1);
  const sy = (y) => (H - m.b - ((y - y0) / (y1 - y0)) * (H - m.t - m.b)).toFixed(1);
  const out = [`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" role="img" font-family="Roboto, Segoe UI, sans-serif" font-size="14">`];
  out.push(`<rect width="${W}" height="${H}" fill="#ffffff"/>`);
  out.push(`<line x1="${sx(0)}" y1="${m.t}" x2="${sx(0)}" y2="${H - m.b}" stroke="#9aa59f" stroke-dasharray="4 3"/>`);
  out.push(`<line x1="${m.l}" y1="${sy(0)}" x2="${W - m.r}" y2="${sy(0)}" stroke="#9aa59f" stroke-dasharray="4 3"/>`);
  out.push(`<rect x="${m.l}" y="${m.t}" width="${W - m.l - m.r}" height="${H - m.t - m.b}" fill="none" stroke="#d9dccf"/>`);
  const label = points.length <= maxLabels;
  const spots = points.map((p) => ({ name: String(p.name), cx: Number(sx(p.x)), cy: Number(sy(p.y)) }));
  const places = label ? placeLabels(spots, { x0: m.l, y0: m.t, x1: W - m.r, y1: H - m.b }) : [];
  for (const [index, p] of points.entries()) {
    const cx = sx(p.x);
    const cy = sy(p.y);
    const title = `<title>${esc(p.name)} (${p.x.toFixed(3)}, ${p.y.toFixed(3)})</title>`;
    if (p.kind === "unit") out.push(`<rect x="${(cx - 5.5).toFixed(1)}" y="${(cy - 5.5).toFixed(1)}" width="11" height="11" fill="#c8833f" stroke="#17231f" stroke-width=".6">${title}</rect>`);
    else out.push(`<circle cx="${cx}" cy="${cy}" r="5.5" fill="#1f6b57" stroke="#17231f" stroke-width=".6">${title}</circle>`);
    if (label) {
      const at = places[index];
      out.push(`<text x="${at.x.toFixed(1)}" y="${at.y.toFixed(1)}" text-anchor="${at.anchor}" fill="#17231f">${esc(p.name)}</text>`);
    }
  }
  out.push(`<text x="${(m.l + (W - m.l - m.r) / 2).toFixed(1)}" y="${H - m.b + 36}" text-anchor="middle" fill="#55625d">${esc(xLabel)}</text>`);
  out.push(`<text transform="translate(18 ${(m.t + (H - m.t - m.b) / 2).toFixed(1)}) rotate(-90)" text-anchor="middle" fill="#55625d">${esc(yLabel)}</text>`);
  const ly = H - 24;
  out.push(`<circle cx="${m.l + 6}" cy="${ly}" r="5.5" fill="#1f6b57" stroke="#17231f" stroke-width=".6"/><text x="${m.l + 18}" y="${ly + 5}" fill="#17231f">${esc(typeName)}</text>`);
  out.push(`<rect x="${m.l + 130}" y="${ly - 5.5}" width="11" height="11" fill="#c8833f" stroke="#17231f" stroke-width=".6"/><text x="${m.l + 146}" y="${ly + 5}" fill="#17231f">${esc(unitName)}</text>`);
  out.push("</svg>");
  return out.join("\n") + "\n";
}
