// WAGO Studio engine: turns a template plus a WAGO image into a PNG on a canvas. Runs entirely in the browser.
// No AI services, no network except loading images from this site. Every export carries the Touch Grass mark.
import { drawDecor, INK } from "./decor.js";
import { LAYOUTS, LAYOUT_SIZES, extrude } from "./layouts.js";
import { scene } from "./scene.js";
LAYOUTS.scene = scene; LAYOUT_SIZES.scene = ["square", "story"];

export const SIZES = { square: [1080, 1080], banner: [1500, 500], story: [1080, 1920] };
export const SIZE_LABEL = { square: "Square post", banner: "Profile banner", story: "Phone wallpaper" };
export const DISPLAY = `"Titan One", Nunito, system-ui, sans-serif`;
export const BODY = `Nunito, system-ui, sans-serif`;
const CREAM = "#fbf1cf";

export async function loadFonts() {
  try { await Promise.all([document.fonts.load(`40px "Titan One"`), document.fonts.load(`800 24px Nunito`)]); } catch {}
}

// Where everything goes, as fractions of the canvas, per size. A simple template only says WHAT to show; this decides where.
export function layout(size, { stamps }) {
  if (size === "banner") return { p: { cx: 0.845, cy: 0.5, w: 0.262 }, title: { x: 0.42, y: 0.36, s: 0.056, mw: 0.62 }, sub: { x: 0.42, y: 0.6, s: 0.029, mw: 0.62 }, tag: { x: 0.42, y: 0.8, s: 0.0255 }, stamps: null, mark: { x: 0.42, y: 0.93 } };
  if (size === "story") return { p: { cx: 0.5, cy: 0.5, w: 0.78 }, title: { x: 0.5, y: 0.27, s: 0.1, mw: 0.88 }, sub: { x: 0.5, y: 0.8, s: 0.045, mw: 0.88 }, tag: { x: 0.5, y: 0.745, s: 0.042 }, stamps: stamps ? { y: 0.875, s: 0.14 } : null, mark: { x: 0.5, y: 0.955 } };
  return stamps
    ? { p: { cx: 0.5, cy: 0.43, w: 0.5 }, title: { x: 0.5, y: 0.1, s: 0.09, mw: 0.9 }, sub: { x: 0.5, y: 0.905, s: 0.038, mw: 0.9 }, tag: { x: 0.5, y: 0.715, s: 0.04 }, stamps: { y: 0.81, s: 0.13 }, mark: { x: 0.5, y: 0.965 } }
    : { p: { cx: 0.5, cy: 0.49, w: 0.58 }, title: { x: 0.5, y: 0.115, s: 0.092, mw: 0.9 }, sub: { x: 0.5, y: 0.885, s: 0.042, mw: 0.9 }, tag: { x: 0.5, y: 0.81, s: 0.04 }, stamps: null, mark: { x: 0.5, y: 0.962 } };
}

function fit(g, text, font, size, maxW) { let s = size; g.font = font(s); while (g.measureText(text).width > maxW && s > size * 0.4) { s *= 0.94; g.font = font(s); } return s; }
function rrect(g, x, y, w, h, r) { r = Math.min(r, w / 2, h / 2); g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }

function shapePath(g, shape, x, y, w) {
  const h = w;
  if (shape === "circle") { g.beginPath(); g.arc(x + w / 2, y + h / 2, w / 2, 0, Math.PI * 2); }
  else if (shape === "arch") { g.beginPath(); g.moveTo(x, y + h); g.lineTo(x, y + w / 2); g.arc(x + w / 2, y + w / 2, w / 2, Math.PI, 0); g.lineTo(x + w, y + h); g.closePath(); }
  else if (shape === "square") { rrect(g, x, y, w, h, w * 0.02); }
  else rrect(g, x, y, w, h, w * 0.12);
}

function drawBg(g, W, H, t, a, lay) {
  const bg = t.bg, ang = ((bg.angle || 160) * Math.PI) / 180, cx = W / 2, cy = H / 2, d = Math.hypot(W, H) / 2;
  const grad = g.createLinearGradient(cx - Math.sin(ang) * d, cy + Math.cos(ang) * d, cx + Math.sin(ang) * d, cy - Math.cos(ang) * d);
  grad.addColorStop(0, bg.from); grad.addColorStop(1, bg.to); g.fillStyle = grad; g.fillRect(0, 0, W, H);
  g.save(); g.globalAlpha = 0.14; g.fillStyle = bg.patternColor || "#fff";
  if (bg.pattern === "rays") { const x = lay.p.cx * W, y = lay.p.cy * H, R = Math.hypot(W, H); for (let i = 0; i < 24; i += 2) { g.beginPath(); g.moveTo(x, y); g.arc(x, y, R, (Math.PI * 2 * i) / 24, (Math.PI * 2 * (i + 1)) / 24); g.closePath(); g.fill(); } }
  else if (bg.pattern === "dots") { const s = Math.min(W, H) * 0.05; for (let y = s / 2; y < H; y += s) for (let x = ((Math.round(y / s) % 2) * s) / 2; x < W; x += s) { g.beginPath(); g.arc(x, y, s * 0.12, 0, 7); g.fill(); } }
  else if (bg.pattern === "stripes") { const s = Math.min(W, H) * 0.08; g.rotate(-0.5); for (let x = -W; x < W * 2; x += s * 2) g.fillRect(x, -H, s, H * 3); }
  else if (bg.pattern === "tiles" && a.tile) { g.globalAlpha = 0.1; const tw = W * 0.5, th = (tw * a.tile.height) / a.tile.width; for (let y = 0; y < H; y += th) for (let x = 0; x < W; x += tw) g.drawImage(a.tile, x, y, tw, th); }
  g.restore();
  if (a.bgArt) cover(g, a.bgArt, 0, 0, W, H);
  polish(g, W, H, !!a.bgArt);
}
// Depth for every template: a soft vignette, a fine print grain and a thin inset keyline.
let grainTile = null;
function grain() {
  if (grainTile) return grainTile;
  const c = document.createElement("canvas"); c.width = c.height = 96; const x = c.getContext("2d"), d = x.createImageData(96, 96); let s = 12345;
  for (let i = 0; i < d.data.length; i += 4) { s = (s * 1664525 + 1013904223) >>> 0; const v = (s >>> 24) & 255; d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 255; }
  x.putImageData(d, 0, 0); return (grainTile = c);
}
function polish(g, W, H, scene) {
  if (!scene) { const vg = g.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.35, W / 2, H / 2, Math.hypot(W, H) * 0.62); vg.addColorStop(0, "rgba(10,30,18,0)"); vg.addColorStop(1, "rgba(10,30,18,.26)"); g.fillStyle = vg; g.fillRect(0, 0, W, H);
  try { g.save(); g.globalAlpha = 0.045; g.fillStyle = g.createPattern(grain(), "repeat"); g.fillRect(0, 0, W, H); g.restore(); } catch {} }
  const ins = Math.min(W, H) * 0.022; g.save(); g.globalAlpha = 0.45; g.strokeStyle = CREAM; g.lineWidth = Math.max(2, Math.min(W, H) * 0.0035); rrect(g, ins, ins, W - 2 * ins, H - 2 * ins, ins * 1.4); g.stroke(); g.restore();
}
function cover(g, img, x, y, w, h) { const s = Math.max(w / img.width, h / img.height), iw = w / s, ih = h / s; g.drawImage(img, (img.width - iw) / 2, (img.height - ih) / 2, iw, ih, x, y, w, h); }

function drawTitle(g, W, H, t, lay) {
  if (!t.title) return;
  const L = lay.title, size = L.s * W, maxW = L.mw * W, align = lay.size === "banner" ? "center" : "center";
  g.textAlign = align; g.textBaseline = "middle"; g.lineJoin = "round";
  if (t.titleStyle === "bubble") {
    const s = fit(g, t.title, (z) => `${z}px ${DISPLAY}`, size * 1.1, maxW - size * 1.2), w = g.measureText(t.title).width + size * 1.1, h = s * 1.75, x = L.x * W - w / 2, y = L.y * H - h / 2, lw = Math.max(3, W * 0.005);
    g.fillStyle = "#ffffff"; rrect(g, x, y, w, h, h * 0.45); g.fill(); g.lineWidth = lw; g.strokeStyle = INK; g.stroke();
    g.beginPath(); g.moveTo(L.x * W - h * 0.2, y + h - 1); g.lineTo(L.x * W, y + h + h * 0.38); g.lineTo(L.x * W + h * 0.2, y + h - 1); g.closePath(); g.fillStyle = "#ffffff"; g.fill(); g.stroke();
    g.fillStyle = "#ffffff"; g.fillRect(L.x * W - h * 0.2 + lw, y + h - lw * 1.4, h * 0.4 - lw * 2, lw * 2.2);
    g.fillStyle = t.titleColor; g.font = `${s}px ${DISPLAY}`; g.fillText(t.title, L.x * W, L.y * H + s * 0.04);
    return;
  }
  const s = fit(g, t.title, (z) => `${z}px ${DISPLAY}`, size, maxW);
  const lum = (h) => { const n = parseInt(String(h).slice(1), 16); return (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255; };
  g.font = `${s}px ${DISPLAY}`; extrude(g, t.title, L.x * W, L.y * H, s, t.titleColor, lum(t.titleColor) > 0.5 ? "#a9530d" : "#ffffff", Math.max(3, s * 0.07));
}
function drawSub(g, W, H, t, lay) {
  if (!t.subtitle) return;
  const L = lay.sub, s = fit(g, t.subtitle, (z) => `800 ${z}px ${BODY}`, L.s * W, L.mw * W);
  g.textAlign = "center"; g.textBaseline = "middle"; g.lineJoin = "round"; g.lineWidth = s * 0.24; g.strokeStyle = INK; g.strokeText(t.subtitle, L.x * W, L.y * H); g.fillStyle = t.subColor; g.fillText(t.subtitle, L.x * W, L.y * H);
}
function drawTag(g, W, H, o, lay) {
  const parts = [o.showName && o.nickname ? o.nickname : null, o.showNumber && o.number ? `WAGO #${o.number}` : null].filter(Boolean);
  if (!parts.length) return;
  const L = lay.tag, text = parts.join("  \u00b7  "), s = fit(g, text, (z) => `800 ${z}px ${BODY}`, L.s * W, lay.size === "banner" ? 0.5 * W : 0.8 * W);
  const w = g.measureText(text).width + s * 1.6, h = s * 1.9, x = L.x * W - w / 2, y = L.y * H - h / 2;
  g.fillStyle = CREAM; rrect(g, x, y, w, h, h / 2); g.fill(); g.lineWidth = Math.max(3, W * 0.004); g.strokeStyle = INK; g.stroke();
  g.fillStyle = INK; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(text, L.x * W, L.y * H + s * 0.04);
}

// The official mark. Always drawn, last, on top of everything (including admin overlays). It is part of the picture, not a toggle.
export function drawMark(g, W, H, lay, a) {
  const h = Math.min(Math.min(W, H) * 0.052, H * 0.075), s = h * 0.46, lw = Math.max(2, h * 0.07);
  g.font = `${s}px ${DISPLAY}`; const A = "TOUCH GRASS"; const wa = g.measureText(A).width;
  g.font = `800 ${s * 0.78}px ${BODY}`; const b = "touchgrass.today"; const wb = g.measureText(b).width;
  const w = h * 1.15 + wa + wb + h * 1.2, x = lay.mark.x * W - w / 2, y = lay.mark.y * H - h / 2;
  g.fillStyle = CREAM; rrect(g, x, y, w, h, h / 2); g.fill(); g.lineWidth = lw; g.strokeStyle = INK; g.stroke();
  const lg = a && a.logo;
  if (lg && lg.width) { const d = h * 1.22, r = lg.height / lg.width; g.save(); g.shadowColor = "rgba(0,0,0,.25)"; g.shadowBlur = h * 0.12; g.shadowOffsetY = h * 0.05; g.drawImage(lg, x - h * 0.12, y + h / 2 - (d * r) / 2, d, d * r); g.restore(); }
  else {
  const sx = x + h * 0.5, sy = y + h * 0.62; // sprout fallback
  g.fillStyle = "#4a9d3f"; g.strokeStyle = INK; g.lineWidth = lw * 0.8;
  for (const dir of [-1, 1]) { g.beginPath(); g.moveTo(sx, sy); g.quadraticCurveTo(sx + dir * h * 0.34, sy - h * 0.06, sx + dir * h * 0.26, sy - h * 0.3); g.quadraticCurveTo(sx + dir * h * 0.02, sy - h * 0.22, sx, sy); g.fill(); g.stroke(); }
  g.beginPath(); g.moveTo(sx, sy); g.lineTo(sx, sy + h * 0.14); g.stroke();
  }
  g.textBaseline = "middle"; g.textAlign = "left"; g.fillStyle = INK; g.font = `${s}px ${DISPLAY}`; g.fillText(A, x + h * 1.2, y + h / 2 + s * 0.04);
  g.fillStyle = "#2f7d3a"; g.font = `800 ${s * 0.78}px ${BODY}`; g.fillText(b, x + h * 1.2 + wa + h * 0.3, y + h / 2 + s * 0.04);
}

// t: a "simple spec" (see lib/wago/studio.js). a: loaded images { portrait, tile, bgArt, overlayArt, stamps:[Image] }.
// o: { nickname, number, showName, showNumber }. scale shrinks the canvas for thumbnails.
// Overlay art: the corner pieces (glow, vines, sparkles, confetti) are drawn quadrant by quadrant so they hug the corners of any
// size; the grass strip runs along the bottom edge (tiled on wide banners).
const FX_ORDER = ["glow", "confetti", "leaf", "sparkle", "grass"];
function drawFx(g, W, H, names, imgs) {
  for (const n of FX_ORDER) {
    const im = imgs && imgs[n]; if (!im || !names.includes(n)) continue; const S = im.width;
    if (n === "grass") { const sy = Math.round((S * 928) / 1080), sh = S - sy, k = (W / H > 2 ? H * 1.3 : W) / S, tw = S * k, dh = sh * k; for (let x = 0; x < W - 1; x += tw) g.drawImage(im, 0, sy, S, sh, x, H - dh, tw, dh); }
    else { const q = S / 2, Q = Math.min(W, H) / 2; for (const [i, j] of [[0, 0], [1, 0], [0, 1], [1, 1]]) g.drawImage(im, i * q, j * q, q, q, i ? W - Q : 0, j ? H - Q : 0, Q, Q); }
  }
}

// The WAGO alone with a cream sticker edge and a soft shadow. The art is a bust cut off at the bottom, so the edge is clipped there.
function drawSticker(g, cut, cx, cy, size) {
  const x = cx - size / 2, y = cy - size / 2, r = Math.max(3, size * 0.02);
  const sil = document.createElement("canvas"); sil.width = cut.width; sil.height = cut.height; const sg = sil.getContext("2d");
  sg.drawImage(cut, 0, 0); sg.globalCompositeOperation = "source-in"; sg.fillStyle = "#fff6d6"; sg.fillRect(0, 0, sil.width, sil.height);
  g.save(); g.beginPath(); g.rect(x - size, y - size, size * 3, size * 2); g.clip();
  g.shadowColor = "rgba(16,48,31,.45)"; g.shadowBlur = size * 0.05; g.shadowOffsetY = size * 0.025;
  for (let i = 0; i < 20; i++) { const an = (i / 20) * Math.PI * 2; g.drawImage(sil, x + Math.cos(an) * r, y + Math.sin(an) * r, size, size); }
  g.restore();
  g.drawImage(cut, x, y, size, size);
}

export function render(canvas, tpl, a, o, scale = 1) {
  const [bw, bh] = SIZES[tpl.size], W = Math.round(bw * scale), H = Math.round(bh * scale);
  canvas.width = W; canvas.height = H;
  const g = canvas.getContext("2d"), t = tpl.spec, hasStamps = !!(t.stamps && a.stamps && a.stamps.length), lay = { ...layout(tpl.size, { stamps: hasStamps }), size: tpl.size };
  g.save(); g.scale(scale, scale);
  const w = bw, h = bh;
  drawBg(g, w, h, t, a, lay);
  const c = { W: w, H: h, p: lay.p };
  for (const k of t.decor || []) drawDecor(g, k, c);
  if (t.fx && t.fx.length) drawFx(g, w, h, t.fx, a.fx);
  const lay2 = LAYOUTS[t.layout];
  if (lay2 && (LAYOUT_SIZES[t.layout] || []).includes(tpl.size)) {
    lay2(g, { W: w, H: h, t, a, o, story: tpl.size === "story", k: scale });
    if (a.overlayArt) g.drawImage(a.overlayArt, 0, 0, w, h);
    if (t.layout !== "pfp") drawMark(g, w, h, lay, a); // the profile picture carries its own round mark
    g.restore(); return canvas;
  }
  { const gx = lay.p.cx * w, gy = lay.p.cy * h, gr = lay.p.w * w * 0.95, gl = g.createRadialGradient(gx, gy, gr * 0.3, gx, gy, gr); gl.addColorStop(0, "rgba(255,246,208,.55)"); gl.addColorStop(1, "rgba(255,246,208,0)"); g.fillStyle = gl; g.fillRect(0, 0, w, h); }
  const pw = lay.p.w * w, px = lay.p.cx * w - pw / 2, py = lay.p.cy * h - pw / 2, lw = Math.max(4, pw * 0.024);
  const sticker = !!(o && o.cutout && a.cutout);
  if (sticker) drawSticker(g, a.cutout, lay.p.cx * w, lay.p.cy * h, pw * 1.16);
  else {
  // portrait: hard flat shadow, outline, then the image clipped to the frame
  g.save(); g.translate(pw * 0.028, pw * 0.034); shapePath(g, t.shape, px, py, pw); g.fillStyle = "rgba(16,48,31,.4)"; g.fill(); g.restore();
  g.save(); shapePath(g, t.shape, px, py, pw); g.clip(); if (a.portrait) cover(g, a.portrait, px, py, pw, pw); else { g.fillStyle = "#1f5c36"; g.fillRect(px, py, pw, pw); } g.restore();
  shapePath(g, t.shape, px, py, pw); g.lineWidth = lw; g.strokeStyle = t.frame || INK; g.lineJoin = "round"; g.stroke();
  { const inset = lw * 0.9; g.save(); g.globalAlpha = 0.55; shapePath(g, t.shape, px + inset, py + inset, pw - inset * 2); g.lineWidth = Math.max(2, lw * 0.28); g.strokeStyle = "#ffffff"; g.stroke(); g.restore(); }
  }
  if (lay.stamps && hasStamps) {
    const n = Math.min(3, a.stamps.length), s = lay.stamps.s * w, gap = s * 0.2, tot = n * s + (n - 1) * gap;
    for (let i = 0; i < n; i++) g.drawImage(a.stamps[i], w / 2 - tot / 2 + i * (s + gap), lay.stamps.y * h - s / 2, s, s);
  }
  drawTitle(g, w, h, t, lay); drawSub(g, w, h, t, lay); drawTag(g, w, h, o, lay);
  if (a.overlayArt) g.drawImage(a.overlayArt, 0, 0, w, h);
  drawMark(g, w, h, lay, a);
  g.restore();
  return canvas;
}

export const toBlob = (canvas) => new Promise((res, rej) => canvas.toBlob((b) => (b ? res(b) : rej(new Error("Couldn\u2019t make the image."))), "image/png"));
