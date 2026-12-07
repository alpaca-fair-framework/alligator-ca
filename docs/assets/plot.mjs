// A plain SVG scatter plot of the first two axes: types are circles, units are squares. No library.
const esc = (text) => String(text).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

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
  for (const p of points) {
    const cx = sx(p.x);
    const cy = sy(p.y);
    const title = `<title>${esc(p.name)} (${p.x.toFixed(3)}, ${p.y.toFixed(3)})</title>`;
    if (p.kind === "unit") out.push(`<rect x="${(cx - 5.5).toFixed(1)}" y="${(cy - 5.5).toFixed(1)}" width="11" height="11" fill="#c8833f" stroke="#17231f" stroke-width=".6">${title}</rect>`);
    else out.push(`<circle cx="${cx}" cy="${cy}" r="5.5" fill="#1f6b57" stroke="#17231f" stroke-width=".6">${title}</circle>`);
    if (label) out.push(`<text x="${(Number(cx) + 9).toFixed(1)}" y="${(Number(cy) + 4.5).toFixed(1)}" fill="#17231f">${esc(p.name)}</text>`);
  }
  out.push(`<text x="${(m.l + (W - m.l - m.r) / 2).toFixed(1)}" y="${H - m.b + 36}" text-anchor="middle" fill="#55625d">${esc(xLabel)}</text>`);
  out.push(`<text transform="translate(18 ${(m.t + (H - m.t - m.b) / 2).toFixed(1)}) rotate(-90)" text-anchor="middle" fill="#55625d">${esc(yLabel)}</text>`);
  const ly = H - 24;
  out.push(`<circle cx="${m.l + 6}" cy="${ly}" r="5.5" fill="#1f6b57" stroke="#17231f" stroke-width=".6"/><text x="${m.l + 18}" y="${ly + 5}" fill="#17231f">${esc(typeName)}</text>`);
  out.push(`<rect x="${m.l + 130}" y="${ly - 5.5}" width="11" height="11" fill="#c8833f" stroke="#17231f" stroke-width=".6"/><text x="${m.l + 146}" y="${ly + 5}" fill="#17231f">${esc(unitName)}</text>`);
  out.push("</svg>");
  return out.join("\n") + "\n";
}
