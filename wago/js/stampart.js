// Draws a passport-style stamp badge in SVG (until custom artwork is uploaded for a stamp). Presentation only.
const NS = "http://www.w3.org/2000/svg";
const RING = { common: "#2f7d3a", uncommon: "#1f5c36", rare: "#ec7b1f", legendary: "#d99a1c" };
const GLYPH = {
  origins: "M32 46V30M32 32c-8 0-12-4-13-11 8 0 12 4 13 11zM32 36c7 0 11-3 12-9-7 0-11 3-12 9z",
  outdoors: "M14 46l12-20 7 11 5-8 12 17z",
  community: "M24 30a6 6 0 1 0 0-12 6 6 0 0 0 0 12zM40 30a6 6 0 1 0 0-12 6 6 0 0 0 0 12zM13 46c0-8 5-12 11-12s11 4 11 12zM29 46c0-7 4-11 11-11s11 4 11 11z",
  environmental_impact: "M16 46c0-18 12-28 32-28 0 18-10 30-28 30l-4-4zM20 44c6-8 12-13 20-17",
  brand_appearances: "M32 14l5.6 11.7 12.8 1.7-9.3 8.9 2.3 12.7L32 42.7 20.6 49l2.3-12.7-9.3-8.9 12.8-1.7z",
  seasonal: "M32 14v36M17 22l30 20M47 22L17 42",
};
const el = (n, a = {}) => { const e = document.createElementNS(NS, n); for (const [k, v] of Object.entries(a)) e.setAttribute(k, v); return e; };

export function stampArt(s) {
  if (s.art || s.slug) { // shipped artwork lives at /wago/stamps/<slug>.webp; a stamp without a file falls back to the drawn badge below
    const img = new Image(); img.alt = ""; img.width = img.height = 76; img.src = `/wago/stamps/${s.art || s.slug}.webp`;
    img.onerror = () => img.replaceWith(stampArt({ ...s, art: null, slug: null }));
    return img;
  }
  const c = RING[s.rarity] || RING.common, svg = el("svg", { viewBox: "0 0 64 64", "aria-hidden": "true", focusable: "false" });
  svg.append(el("circle", { cx: 32, cy: 32, r: 29, fill: "#fbf4e0", stroke: c, "stroke-width": 3 }),
    el("circle", { cx: 32, cy: 32, r: 24.5, fill: "none", stroke: c, "stroke-width": 1.5, "stroke-dasharray": "3 3" }));
  const g = el("g", { transform: "rotate(-8 32 32)", fill: s.category === "outdoors" || s.category === "brand_appearances" || s.category === "community" ? c : "none", stroke: c, "stroke-width": 3, "stroke-linecap": "round", "stroke-linejoin": "round" });
  g.append(el("path", { d: GLYPH[s.category] || GLYPH.origins }));
  svg.append(g);
  return svg;
}
