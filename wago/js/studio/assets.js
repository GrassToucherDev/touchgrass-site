// Loads the pictures Studio draws with. Every picture comes from this site's own origin, so exports stay clean.
import { call } from "../api.js";

export const loadImage = (src) => new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error("image")); i.src = src; });

// The holder's own WAGO, fetched through the server (owner-only) so the browser may export it.
let tokenFetch = null;
export const bindAuth = (fn) => { tokenFetch = fn; };
export async function loadPortrait(mint) {
  const blob = await tokenFetch(`/api/wago/portrait?mint=${encodeURIComponent(mint)}`);
  const url = URL.createObjectURL(blob);
  try { return await loadImage(url); } finally { setTimeout(() => URL.revokeObjectURL(url), 30000); }
}
export const loadTile = () => loadImage("/wago/build/layers/watermark.webp").catch(() => null);
export const loadStampImage = (slug) => loadImage(`/wago/stamps/${encodeURIComponent(slug)}.webp`).catch(() => null);
export const customTemplates = () => call("templates", "GET").then((d) => d.templates).catch(() => []);

// A stand-in WAGO for the admin preview, built from the sample trait layers the builder already ships.
export async function loadSamplePortrait() {
  const names = ["bg-2", "skin-13", "clothes-8", "mouth-70", "eyes-12", "hat-24"];
  const imgs = await Promise.all(names.map((n) => loadImage(`/wago/build/layers/${n}.webp`)));
  const c = document.createElement("canvas"); c.width = c.height = 840; const g = c.getContext("2d");
  for (const i of imgs) g.drawImage(i, 0, 0, 840, 840);
  return c;
}
