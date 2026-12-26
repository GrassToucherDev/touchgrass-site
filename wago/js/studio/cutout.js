// Background-free WAGO. WAGO art sits on a flat colour, so we find that colour from the corners and clear every pixel
// connected to the border that matches it. Anything enclosed by the character stays, so the outline protects the inside.
// Returns null when the corners disagree (not a flat background), so callers fall back to the normal framed portrait.
const FLOOD = 22, RAMP = 56, CORNER_AGREE = 30;

const dist = (d, i, r, g, b) => Math.max(Math.abs(d[i] - r), Math.abs(d[i + 1] - g), Math.abs(d[i + 2] - b));

// data: RGBA bytes (Uint8ClampedArray or Array). Edits a copy and returns { data, cleared } or null.
export function cutoutData(src, w, h) {
  if (!src || w < 8 || h < 8 || src.length < w * h * 4) return null;
  const patch = (x0, y0) => { let r = 0, g = 0, b = 0, n = 0; for (let y = y0; y < y0 + 4; y++) for (let x = x0; x < x0 + 4; x++) { const i = (y * w + x) * 4; r += src[i]; g += src[i + 1]; b += src[i + 2]; n++; } return [r / n, g / n, b / n]; };
  const cs = [patch(0, 0), patch(w - 4, 0), patch(0, h - 4), patch(w - 4, h - 4)], bg = [0, 1, 2].map((k) => cs.reduce((s, c) => s + c[k], 0) / 4);
  if (cs.some((c) => Math.max(Math.abs(c[0] - bg[0]), Math.abs(c[1] - bg[1]), Math.abs(c[2] - bg[2])) > CORNER_AGREE)) return null;
  const d = new Uint8ClampedArray(src.length); d.set(src);
  const seen = new Uint8Array(w * h), q = new Int32Array(w * h); let qh = 0, qt = 0;
  const push = (x, y) => { const p = y * w + x; if (seen[p]) return; if (dist(d, p * 4, bg[0], bg[1], bg[2]) > FLOOD) return; seen[p] = 1; q[qt++] = p; };
  for (let x = 0; x < w; x++) { push(x, 0); push(x, h - 1); } for (let y = 0; y < h; y++) { push(0, y); push(w - 1, y); }
  while (qh < qt) { const p = q[qh++], x = p % w, y = (p / w) | 0; if (x > 0) push(x - 1, y); if (x < w - 1) push(x + 1, y); if (y > 0) push(x, y - 1); if (y < h - 1) push(x, y + 1); }
  const cleared = qt;
  if (cleared < w * h * 0.05 || cleared > w * h * 0.9) return null; // nothing to cut, or it ate the character
  // Edge pixels (next to cleared ones) get a soft alpha from how far they are from the background, so outlines stay crisp.
  const edge = [];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const p = y * w + x; if (seen[p]) continue;
    let near = false; for (let dy = -1; dy <= 1 && !near; dy++) for (let dx = -1; dx <= 1; dx++) { const nx = x + dx, ny = y + dy; if (nx >= 0 && ny >= 0 && nx < w && ny < h && seen[ny * w + nx]) { near = true; break; } }
    if (near) edge.push(p);
  }
  for (const p of edge) { const i = p * 4, a = Math.min(1, Math.max(0, (dist(d, i, bg[0], bg[1], bg[2]) - FLOOD) / (RAMP - FLOOD))); d[i + 3] = Math.round(d[i + 3] * a); }
  for (let p = 0; p < w * h; p++) if (seen[p]) d[p * 4 + 3] = 0;
  return { data: d, cleared };
}

// Browser wrapper: image in, canvas with transparent background out (or null).
export function makeCutout(img) {
  try {
    const S = 840, n = img.naturalWidth || img.width, m = img.naturalHeight || img.height; if (!n || !m) return null;
    const k = Math.min(1, S / Math.max(n, m)), w = Math.round(n * k), h = Math.round(m * k);
    const c = document.createElement("canvas"); c.width = w; c.height = h; const g = c.getContext("2d", { willReadFrequently: true }); g.drawImage(img, 0, 0, w, h);
    const r = cutoutData(g.getImageData(0, 0, w, h).data, w, h); if (!r) return null;
    g.putImageData(new ImageData(r.data, w, h), 0, 0); return c;
  } catch { return null; }
}
