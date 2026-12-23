// A stack of trait images drawn back to front. Presentation only: knows nothing about scroll or buttons.
import { ORDER, src } from "./layers.js";

export function createStage(container, traits) {
  const layers = {};
  container.classList.add("bw-stack");
  for (const kind of ORDER) {
    const wrap = document.createElement("div");
    wrap.className = `bw-layer bw-${kind}`;
    const img = new Image();
    img.alt = ""; img.decoding = "async"; img.width = 840; img.height = 840; img.src = src(kind, traits[kind]);
    img.dataset.n = String(traits[kind]);
    wrap.append(img); container.append(wrap); layers[kind] = wrap;
  }
  // Swap one layer's art with a short crossfade; the new image is fully loaded before it appears.
  function swap(kind, n) {
    const wrap = layers[kind], old = wrap.lastElementChild;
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
  return { layers, setTraits: (t) => ORDER.forEach((k) => swap(k, t[k])) };
}
