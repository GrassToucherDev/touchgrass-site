// A stack of trait images drawn back to front. Presentation only: knows nothing about scroll or buttons.
import { ORDER, src } from "./layers.js";

export function createStage(container, traits, { skipBg = false, watermark = false } = {}) {
  const layers = {};
  container.classList.add("bw-stack");
  for (const kind of ORDER) {
    if (skipBg && kind === "bg") continue;
    if (traits[kind] == null) { const w = document.createElement("div"); w.className = `bw-layer bw-${kind}`; container.append(w); layers[kind] = w; continue; }
    const wrap = document.createElement("div");
    wrap.className = `bw-layer bw-${kind}`;
    const img = new Image();
    img.alt = ""; img.decoding = "async"; img.width = 840; img.height = 840; img.src = src(kind, traits[kind]);
    img.dataset.n = String(traits[kind]);
    wrap.append(img); container.append(wrap); layers[kind] = wrap;
    if (watermark && kind === "bg") { // logo outlines sit on the background, behind the character
      const mark = document.createElement("div"); mark.className = "bw-mark"; mark.setAttribute("aria-hidden", "true"); container.append(mark);
    }
  }
  // Swap one layer's art with a short crossfade; the new image is fully loaded before it appears.
  function swap(kind, n) {
    const wrap = layers[kind]; if (!wrap) return;
    const old = wrap.lastElementChild;
    if (n == null) { wrap.replaceChildren(); return; } // part switched off
    if (old && old.dataset.n === String(n)) return;
    const next = new Image();
    next.alt = ""; next.width = 840; next.height = 840; next.dataset.n = String(n); next.className = "bw-in";
    next.onload = () => {
      wrap.append(next);
      requestAnimationFrame(() => next.classList.remove("bw-in"));
      setTimeout(() => { while (wrap.children.length > 1) wrap.firstElementChild.remove(); }, 450);
    };
    next.src = src(kind, n);
  }
  // Draws the current look to a 1080x1080 PNG (same-origin images, so the canvas stays exportable).
  async function toBlob() {
    const c = document.createElement("canvas"); c.width = c.height = 1080;
    const g = c.getContext("2d");
    const tile = watermark ? await loadTile() : null;
    for (const kind of ORDER) {
      const img = layers[kind].lastElementChild; if (img && img.complete) g.drawImage(img, 0, 0, 1080, 1080);
      if (tile && kind === "bg") { g.save(); g.globalAlpha = MARK_ALPHA; g.fillStyle = g.createPattern(tile, "repeat"); g.scale(0.5, 0.5); g.fillRect(0, 0, 2160, 2160); g.restore(); }
    }
    return new Promise((res) => c.toBlob(res, "image/png"));
  }
  return { layers, toBlob, setTraits: (t) => ORDER.forEach((k) => swap(k, t[k])) };
}

// Touch Grass logo outlines tiled over the background (on screen via CSS, baked into downloads here), so a built look can't pass as a holder's plain-background PFP.
export const MARK_ALPHA = 0.42;
let tilePromise;
function loadTile() {
  tilePromise ||= new Promise((res) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null); i.src = "/wago/build/layers/watermark.webp"; });
  return tilePromise;
}
