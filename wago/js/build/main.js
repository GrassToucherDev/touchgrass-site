// Build-a-WAGO page controller. Scroll sets a target; everything eases toward it each frame (the "buttery" feel).
import { pinChapters, prefersReducedMotion } from "../motion/pinned-chapters.js";
import { reveal } from "../motion/reveal.js";
import { ORDER, TABS, OPTIONAL, POOL, BG, CAM, FULL, src, shuffled, randomLook } from "./layers.js";
import { createStage } from "./stage.js";

const clamp01 = (x) => Math.min(1, Math.max(0, x));
const ease = (t) => 1 - Math.pow(1 - t, 3);
const N = ORDER.length;
const START = randomLook(); // a different WAGO on every visit
const FINAL_BG = BG[START.bg];
const COLOR_RUN = [...Object.entries(BG).filter(([k]) => Number(k) !== START.bg).map(([, v]) => v), FINAL_BG]; // chapter 1 cycles the other colors, then settles on this one

const section = document.getElementById("bw");
const sticky = section.querySelector(".bw-sticky");
const cam = document.getElementById("bw-cam");
const pinned = createStage(document.getElementById("bw-stage"), START, { skipBg: true });
const copies = [...section.querySelectorAll(".bw-copy")];
const words = [...section.querySelectorAll(".bw-giant span")];
const giants = [...section.querySelectorAll(".bw-giant")];
const count = document.getElementById("bw-count");
const bar = document.getElementById("bw-bar");

// Layout measured once per resize: where the character canvas sits, and where on screen the camera should aim.
let M = null;
function measure() {
  const w = cam.offsetWidth, desktop = innerWidth >= 900, H = sticky.offsetHeight;
  const nav = document.querySelector(".bw-top").offsetHeight;
  M = { desktop, H, w, cx: cam.offsetLeft + w / 2, cy: cam.offsetTop + w / 2, fx: innerWidth * (desktop ? 0.68 : 0.5), fy: H * (desktop ? 0.5 : 0.62), safeTop: nav + (desktop ? 20 : 120) };
}
// Camera target for a feature. The canvas's bottom edge (where the body is cut) must never come up into view,
// so the vertical shift is clamped; at scale 1 the WAGO simply rests in its default spot.
const aim = (c0) => {
  if (c0.s === 1) return { s: 1, tx: M.fx - M.cx, ty: 0 };
  const scale = (s) => 1 + (s - 1) * (M.desktop ? 0.6 : 1); // gentler zoom on wide screens
  const at = (s) => {
    const k = scale(s), ty0 = M.fy - M.cy + (0.5 - c0.fy) * M.w * k;
    const floor = M.H - M.cy - (M.w * k) / 2 + M.w * k * 0.03; // keeps the cut bottom edge below the screen
    const ty = Math.max(ty0, floor);
    return { s: k, tx: M.fx - M.cx + (0.5 - c0.fx) * M.w * k, ty, top: M.cy + ty + ((c0.top ?? 1) - 0.5) * M.w * k };
  };
  let s = c0.s, r = at(s);
  // A feature with a `top` (the hat) must not climb under the header: zoom out until it fits (never below 1).
  while (c0.top != null && s > 1 && r.top < M.safeTop) { s = Math.max(1, s - 0.05); r = at(s); }
  return r;
};

let target = 0, sp = 0, raf = 0, chapter = -1, color = null;
let camNow = null;
const reduced = prefersReducedMotion();

function paint(p) {
  ORDER.forEach((kind, k) => {
    const el = pinned.layers[kind]; if (!el) return;
    const e = reduced ? 1 : ease(clamp01((p * N - k) * 3));
    el.style.opacity = String(e);
    el.style.transform = `translate3d(0,${(1 - e) * -6}%,0) scale(${1 + (1 - e) * 0.05})`;
  });
  const i = Math.min(N - 1, Math.floor(p * N)), local = p * N - i;
  const c = i === 0 ? COLOR_RUN[Math.min(2, Math.floor(local * 3))] : FINAL_BG;
  if (c !== color) { color = c; /* set on the section, so any gap under the sticky stage is the same color */ section.style.setProperty("--bgc", c.bg); section.style.setProperty("--fgc", c.fg); }
  if (i !== chapter) {
    chapter = i; section.dataset.ch = String(i + 1);
    copies.forEach((el, k) => el.toggleAttribute("data-active", k === i));
    words.forEach((el, k) => { const w = k % N; el.dataset.state = w < i ? "up" : w > i ? "down" : "in"; }); // both copies of the word
    count.textContent = `${String(i + 1).padStart(2, "0")} / ${String(N).padStart(2, "0")}`;
  }
  bar.style.transform = `scaleX(${p})`;
  giants.forEach((g) => { g.style.transform = `translate3d(${(0.5 - p) * 70}px,0,0)`; }); // both copies move together so the outline sits exactly on the solid word // the big word drifts a little against the scroll
  return i === N - 1 && local > 0.55 ? FULL : CAM[i];
}

function tick() {
  raf = 0;
  sp += (target - sp) * 0.14; if (Math.abs(target - sp) < 0.0004) sp = target;
  const want = aim(paint(sp)); camNow = camNow || { ...want };
  let moving = sp !== target;
  for (const k of ["s", "tx", "ty"]) { const d = want[k] - camNow[k]; if (Math.abs(d) > 0.002 * (k === "s" ? 1 : 100)) { camNow[k] += d * 0.1; moving = true; } else camNow[k] = want[k]; }
  cam.style.transform = `translate3d(${camNow.tx}px,${camNow.ty}px,0) scale(${camNow.s})`;
  if (moving) raf = requestAnimationFrame(tick);
}
const wake = () => { if (!raf) raf = requestAnimationFrame(tick); };

measure();
addEventListener("resize", () => { measure(); camNow = null; wake(); });
if (reduced) { sp = target = 1; measure(); paint(1); cam.style.transform = "none"; }
pinChapters(section, (p) => { if (reduced) return; target = p; wake(); });

// "Build your own" section: pick a trait per part, shuffle, or download the result.
const play = createStage(document.getElementById("bw-play"), START, { watermark: true });
const state = { ...START };
let tab = TABS[0][0];
const tabsEl = document.getElementById("bw-tabs"), optsEl = document.getElementById("bw-opts");
const thumb = (kind, n) => {
  const t = document.createElement("span"); t.className = `bw-thumb bw-t-${kind}`;
  const layers = kind === "bg" ? [src("bg", n)] : [src("skin", 13), ...(n == null ? [] : [src(kind, n)])];
  t.style.backgroundImage = layers.reverse().map((u) => `url(${u})`).join(",");
  return t;
};
function renderPicker() {
  tabsEl.replaceChildren(...TABS.map(([k, label]) => {
    const b = document.createElement("button"); b.type = "button"; b.role = "tab"; b.textContent = label;
    b.setAttribute("aria-selected", String(k === tab)); b.onclick = () => { tab = k; renderPicker(); };
    return b;
  }));
  const choices = [...(OPTIONAL.has(tab) ? [null] : []), ...POOL[tab]];
  optsEl.replaceChildren(...choices.map((n) => {
    const b = document.createElement("button"); b.type = "button"; b.className = "bw-opt";
    b.setAttribute("aria-pressed", String(state[tab] === n)); b.setAttribute("aria-label", n == null ? `No ${tab}` : `${tab} option`);
    b.append(thumb(tab, n)); if (n == null) { const x = document.createElement("span"); x.className = "bw-none"; x.textContent = "None"; b.append(x); }
    b.onclick = () => { state[tab] = n; play.setTraits(state); renderPicker(); };
    return b;
  }));
}
renderPicker();
document.getElementById("bw-shuffle").addEventListener("click", () => { Object.assign(state, shuffled(state)); play.setTraits(state); renderPicker(); });
document.getElementById("bw-download").addEventListener("click", async () => {
  const blob = await play.toBlob(); if (!blob) return;
  const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = "wago-sample.png"; document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
});

reveal();
