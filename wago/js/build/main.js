// Build-a-WAGO page controller: scroll progress -> which layer is in, which chapter is showing.
import { pinChapters } from "../motion/pinned-chapters.js";
import { reveal } from "../motion/reveal.js";
import { ORDER, DEFAULT, shuffled } from "./layers.js";
import { createStage } from "./stage.js";

const clamp01 = (x) => Math.min(1, Math.max(0, x));
const ease = (t) => 1 - Math.pow(1 - t, 3);
const N = ORDER.length;

const section = document.getElementById("bw");
const pinned = createStage(document.getElementById("bw-stage"), DEFAULT);
const copies = [...section.querySelectorAll(".bw-copy")];
const num = document.getElementById("bw-num");
const count = document.getElementById("bw-count");
const bar = document.getElementById("bw-bar");
let current = -1;

pinChapters(section, (p) => {
  // Each layer finishes arriving about the middle of its chapter, so the last one still has a beat to rest.
  ORDER.forEach((kind, k) => {
    const e = ease(clamp01((p * N - k) * 1.8));
    const el = pinned.layers[kind];
    el.style.opacity = String(e);
    const lift = kind === "bg" ? 0 : (1 - e) * -7, zoom = kind === "bg" ? 1 + (1 - e) * 0.12 : 1 + (1 - e) * 0.06;
    el.style.transform = `translate3d(0,${lift}%,0) scale(${zoom})`;
  });
  const i = Math.min(N - 1, Math.floor(p * N));
  bar.style.transform = `scaleX(${p})`;
  if (i !== current) {
    current = i;
    section.dataset.ch = String(i + 1);
    copies.forEach((c, k) => c.toggleAttribute("data-active", k === i));
    const label = String(i + 1).padStart(2, "0");
    num.textContent = label; count.textContent = `${label} / ${String(N).padStart(2, "0")}`;
  }
});

// "Yours" section: a second stage the visitor can shuffle.
const play = createStage(document.getElementById("bw-play"), DEFAULT);
const state = { ...DEFAULT };
document.getElementById("bw-shuffle").addEventListener("click", () => { Object.assign(state, shuffled(state)); play.setTraits(state); });

reveal();
