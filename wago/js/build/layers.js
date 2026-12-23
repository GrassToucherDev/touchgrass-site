// Trait data for the Build-a-WAGO scroll: a small SAMPLE of the real trait set, not the full collection.
// Order is draw order (back to front). Pairs that look wrong together are excluded here, not in the view code.
export const ORDER = ["bg", "skin", "clothes", "mouth", "eyes", "hat"];
export const POOL = {
  bg: [3, 2, 1], // orange, green, charcoal (solid colors)
  skin: [13],
  clothes: [8, 57, 31, 58, 40, 65],
  mouth: [70, 72],
  eyes: [77, 83, 12, 13, 81],
  hat: [112, 27, 90, 24, 97],
};
// Tabs shown in the builder (skin has a single sample, so it isn't a choice yet). Optional parts can be switched off.
export const TABS = [["bg", "Background"], ["clothes", "Clothes"], ["mouth", "Mouth"], ["eyes", "Eyes"], ["hat", "Hat"]];
export const OPTIONAL = new Set(["clothes", "hat"]);
export const src = (kind, n) => `/wago/build/layers/${kind}-${n}.webp`;
export const DEFAULT = { bg: 2, skin: 13, clothes: 8, mouth: 70, eyes: 77, hat: 112 };
export function shuffled(current, rnd = Math.random) {
  const pick = (a) => a[Math.floor(rnd() * a.length)];
  for (let tries = 0; tries < 20; tries++) {
    const next = Object.fromEntries(ORDER.map((k) => [k, OPTIONAL.has(k) && rnd() < 0.12 ? null : pick(POOL[k])]));
    if (ORDER.some((k) => next[k] !== current[k])) return next;
  }
  return current;
}

// Solid backdrop colors (sampled from the real background layers) and the text color that reads on each.
export const BG = { 3: { name: "orange", bg: "#ea7500", fg: "#10301f" }, 2: { name: "green", bg: "#69ae35", fg: "#10301f" }, 1: { name: "charcoal", bg: "#474747", fg: "#fbf1cf" } };
// Camera targets per chapter: where on the 840px canvas to look (fx, fy as 0..1) and how far to zoom. Measured from the trait art.
export const CAM = [
  { fx: 0.5, fy: 0.62, s: 1 },     // 01 color
  { fx: 0.5, fy: 0.60, s: 1 },     // 02 skin
  { fx: 0.5, fy: 0.82, s: 1.25, top: 0.23 },  // 03 clothes
  { fx: 0.5, fy: 0.69, s: 1.55, top: 0.23 },  // 04 mouth
  { fx: 0.5, fy: 0.58, s: 1.55, top: 0.23 },  // 05 eyes
  { fx: 0.5, fy: 0.38, s: 1.4, top: 0.04 },   // 06 hat (top = where its highest point sits on the canvas)
];
export const FULL = { fx: 0.5, fy: 0.62, s: 1 };
export const WORDS = ["COLOR", "WAGO", "DRESS", "SMILE", "LOOK", "TOP"];

// A full look (every part present) picked at random, used for the scroll and as the builder's starting point.
export function randomLook(rnd = Math.random) {
  const pick = (a) => a[Math.floor(rnd() * a.length)];
  return Object.fromEntries(ORDER.map((k) => [k, pick(POOL[k])]));
}
