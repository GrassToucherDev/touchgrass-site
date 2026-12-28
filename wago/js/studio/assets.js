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
export const loadLogo = () => loadImage("/wago/studio/logo.webp").catch(() => null);
// Painted scene art: name plates, subtitle ribbon, foreground grass strip and small props. Any missing piece just falls back to drawn shapes.
const PROPS = ["cloud", "cloud-small", "daisy", "tulip", "dandelion", "butterfly", "ladybug", "mushroom", "moon", "star", "streamer", "bush"];
export async function loadSceneArt() {
  const art = { plate: {}, props: {}, ribbon: null, grass: null }, one = (src) => loadImage(src).catch(() => null);
  await Promise.all([
    ...["day", "night", "party"].map(async (k) => { art.plate[k] = await one(`/wago/studio/plate-${k}.webp`); }),
    ...PROPS.map(async (k) => { art.props[k] = await one(`/wago/studio/props/${k}.webp`); }),
    one("/wago/studio/ribbon.webp").then((i) => { art.ribbon = i; }), one("/wago/studio/grass.webp").then((i) => { art.grass = i; }),
  ]);
  return art;
}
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

// The built-in overlay art (grass, vines, sparkles, confetti, glow). Loaded once, shared by every template.
const fxCache = new Map();
export async function loadFx(names) {
  const out = {};
  await Promise.all((names || []).map(async (n) => { if (!/^[a-z]+$/.test(n)) return; if (!fxCache.has(n)) fxCache.set(n, loadImage(`/wago/studio/fx/${n}.webp`).catch(() => null)); out[n] = await fxCache.get(n); }));
  return out;
}

// Paper, foil and stamp-frame textures used by the card, polaroid and postcard layouts.
const texCache = new Map();
export async function loadTex() {
  const out = {};
  await Promise.all(["foil", "paper-cream", "paper-white", "stamp-green", "stamp-orange"].map(async (n) => { if (!texCache.has(n)) texCache.set(n, loadImage(`/wago/studio/tex/${n}.webp`).catch(() => null)); out[n] = await texCache.get(n); }));
  return out;
}
