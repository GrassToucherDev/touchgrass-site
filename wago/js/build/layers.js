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
export const DEFAULT = { bg: 3, skin: 13, clothes: 8, mouth: 70, eyes: 77, hat: 112 };
export function shuffled(current, rnd = Math.random) {
  const pick = (a) => a[Math.floor(rnd() * a.length)];
  for (let tries = 0; tries < 20; tries++) {
    const next = Object.fromEntries(ORDER.map((k) => [k, OPTIONAL.has(k) && rnd() < 0.12 ? null : pick(POOL[k])]));
    if (ORDER.some((k) => next[k] !== current[k])) return next;
  }
  return current;
}
