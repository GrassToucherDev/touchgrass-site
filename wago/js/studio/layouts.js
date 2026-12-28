// Studio layouts: whole-picture compositions (trading card, polaroid, postcard, movie poster). A template picks one with
// its "layout" field; the engine still draws the background, decorations, any admin overlay and the Touch Grass mark.
// Pure canvas. Everything here is drawn from the template, the holder's WAGO image and their stamps, never a network call.
import { INK } from "./decor.js";

const DISPLAY = `"Titan One", Nunito, system-ui, sans-serif`, BODY = `Nunito, system-ui, sans-serif`;
const CREAM = "#fbf1cf", ORANGE = "#ec7b1f", BROWN = "#a9530d", MUTED = "#5b6b5f";

export function rrect(g, x, y, w, h, r) { r = Math.min(r, w / 2, h / 2); g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
export function cover(g, img, x, y, w, h) { const s = Math.max(w / img.width, h / img.height), iw = w / s, ih = h / s; g.drawImage(img, (img.width - iw) / 2, (img.height - ih) / 2, iw, ih, x, y, w, h); }
const fitW = (g, text, font, size, maxW) => { let s = size; g.font = font(s); while (g.measureText(text).width > maxW && s > size * 0.35) { s *= 0.94; g.font = font(s); } return s; };
const disp = (z) => `${z}px ${DISPLAY}`, body = (z) => `800 ${z}px ${BODY}`;

// Greedy word wrap that shrinks the type until the words fit in at most maxLines lines.
export function wrap(g, text, font, size, maxW, maxLines) {
  const words = String(text).split(/\s+/).filter(Boolean);
  for (let s = size; s > size * 0.35; s *= 0.93) {
    g.font = font(s); const lines = []; let cur = "";
    for (const w of words) { const t = cur ? `${cur} ${w}` : w; if (g.measureText(t).width <= maxW || !cur) cur = t; else { lines.push(cur); cur = w; } }
    if (cur) lines.push(cur);
    if (lines.length <= maxLines && lines.every((l) => g.measureText(l).width <= maxW)) return { lines, s };
  }
  return { lines: [String(text)], s: size * 0.35 };
}
// Chunky 3D lettering: a stack of dark copies underneath, then the face on top.
export function extrude(g, text, x, y, s, fill, side, depth) {
  const lw = s * 0.16; g.lineJoin = "round"; g.textAlign = "center"; g.textBaseline = "middle"; g.lineWidth = lw; g.strokeStyle = INK;
  for (let i = depth; i >= 1; i--) { g.fillStyle = side; g.strokeText(text, x + i * 0.5, y + i); g.fillText(text, x + i * 0.5, y + i); }
  g.strokeText(text, x, y); g.fillStyle = fill; g.fillText(text, x, y);
}
function arcText(g, text, cx, cy, r, mid, font, fill, track) {
  g.font = font; g.fillStyle = fill; g.textAlign = "center"; g.textBaseline = "middle";
  const ch = [...text], wd = ch.map((c) => g.measureText(c).width + track), tot = wd.reduce((a, b) => a + b, 0); let ang = mid - tot / (2 * r);
  for (let i = 0; i < ch.length; i++) { const a = ang + wd[i] / (2 * r); g.save(); g.translate(cx + r * Math.cos(a), cy + r * Math.sin(a)); g.rotate(a + Math.PI / 2); g.fillText(ch[i], 0, 0); g.restore(); ang += wd[i] / r; }
}
// A cheap, smooth blur that works in every browser: shrink the picture to a few pixels and stretch it back.
function blurCover(g, img, W, H) {
  // shrink to a few pixels, then stretch back in two steps so the result is smooth rather than blocky
  const step = (src, w, h) => { const c = document.createElement("canvas"); c.width = w; c.height = h; const x = c.getContext("2d"); x.imageSmoothingEnabled = true; x.imageSmoothingQuality = "high"; if (src === img) cover(x, src, 0, 0, w, h); else x.drawImage(src, 0, 0, w, h); return c; };
  const a = step(img, 24, Math.max(8, Math.round((24 * H) / W))), b = step(a, 96, Math.round((96 * H) / W)), c = step(b, 288, Math.round((288 * H) / W));
  g.save(); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = "high"; g.drawImage(c, 0, 0, W, H); g.restore();
}
const who = (o) => (o.showName && o.nickname ? o.nickname : "");
const tagLine = (o) => [who(o), o.showNumber && o.number ? `WAGO #${o.number}` : ""].filter(Boolean).join("  \u00b7  ");
const stampCount = (a, o) => (Number.isFinite(o.stampCount) ? o.stampCount : (a.stamps || []).length);
function placeholder(g, x, y, w, h) { g.fillStyle = "#1f5c36"; g.fillRect(x, y, w, h); }

// ---- Trading card ---------------------------------------------------------------------------------------------------
export function card(g, c) {
  const { W, H, t, a, o, story, k } = c;
  let cw = W * (story ? 0.8 : 0.62); const maxH = H * (story ? 0.72 : 0.845); if (cw * 1.42 > maxH) cw = maxH / 1.42; const ch = cw * 1.42;
  g.save(); g.translate(W / 2, H * (story ? 0.47 : 0.49)); g.rotate(story ? -0.02 : -0.025);
  const x = -cw / 2, y = -ch / 2, R = cw * 0.055, lw = Math.max(4, cw * 0.012);
  g.save(); g.shadowColor = "rgba(8,26,16,.45)"; g.shadowBlur = cw * 0.07 * k; g.shadowOffsetY = cw * 0.035 * k; rrect(g, x, y, cw, ch, R); g.fillStyle = "#f3d27a"; g.fill(); g.restore();
  const fg = g.createLinearGradient(x, y, x + cw, y + ch); [[0, "#ffe08a"], [0.25, "#ff9ec7"], [0.5, "#8fd9ff"], [0.75, "#b6f08a"], [1, "#ffd36e"]].forEach(([p, col]) => fg.addColorStop(p, col));
  const T = a.tex || {};
  rrect(g, x, y, cw, ch, R); g.fillStyle = fg; g.fill(); if (T.foil) { g.save(); g.clip(); cover(g, T.foil, x, y, cw, ch); g.restore(); } rrect(g, x, y, cw, ch, R); g.lineWidth = lw; g.strokeStyle = INK; g.stroke();
  const b = cw * 0.035; rrect(g, x + b, y + b, cw - 2 * b, ch - 2 * b, R * 0.7); g.fillStyle = CREAM; g.fill(); if (T["paper-cream"]) { g.save(); g.clip(); cover(g, T["paper-cream"], x + b, y + b, cw - 2 * b, ch - 2 * b); g.restore(); } g.lineWidth = lw * 0.6; g.stroke();
  const pad = b + cw * 0.03, ix = x + pad, iw = cw - 2 * pad;
  // header: name on the left, number pill on the right
  const hy = y + b + cw * 0.012, hh = cw * 0.11, name = who(o) || "WAGO ORIGINS", hasNum = o.showNumber && o.number;
  const pill = hasNum ? `#${o.number}` : ""; g.font = disp(hh * 0.5); const pw = pill ? g.measureText(pill).width + hh * 0.7 : 0;
  const ns = fitW(g, name, disp, hh * 0.64, iw - pw - hh * 0.3); g.font = disp(ns); g.textAlign = "left"; g.textBaseline = "middle"; g.fillStyle = INK; g.fillText(name, ix, hy + hh / 2 + ns * 0.04);
  if (pill) { rrect(g, ix + iw - pw, hy + hh * 0.1, pw, hh * 0.8, hh * 0.4); g.fillStyle = ORANGE; g.fill(); g.lineWidth = lw * 0.6; g.strokeStyle = INK; g.stroke(); g.font = disp(hh * 0.5); g.fillStyle = CREAM; g.textAlign = "center"; g.fillText(pill, ix + iw - pw / 2, hy + hh / 2 + hh * 0.02); }
  // portrait window with a light foil sheen
  const wy = hy + hh + cw * 0.015, wh = iw * 0.96;
  g.save(); rrect(g, ix, wy, iw, wh, cw * 0.035); g.clip(); if (a.portrait) cover(g, a.portrait, ix, wy, iw, wh); else placeholder(g, ix, wy, iw, wh);
  if (T.foil) { g.save(); g.globalAlpha = 0.32; g.globalCompositeOperation = "overlay"; cover(g, T.foil, ix, wy, iw, wh); g.restore(); }
  g.fillStyle = "rgba(255,255,255,.15)"; g.beginPath(); g.moveTo(ix + iw * 0.22, wy); g.lineTo(ix + iw * 0.42, wy); g.lineTo(ix + iw * 0.1, wy + wh); g.lineTo(ix - iw * 0.1, wy + wh); g.closePath(); g.fill();
  g.fillStyle = "rgba(255,255,255,.09)"; g.beginPath(); g.moveTo(ix + iw * 0.5, wy); g.lineTo(ix + iw * 0.58, wy); g.lineTo(ix + iw * 0.26, wy + wh); g.lineTo(ix + iw * 0.18, wy + wh); g.closePath(); g.fill(); g.restore();
  rrect(g, ix, wy, iw, wh, cw * 0.035); g.lineWidth = lw; g.strokeStyle = INK; g.stroke();
  // ribbon across the bottom of the window
  const rh = cw * 0.115, rw = iw * 0.94, rx = ix + (iw - rw) / 2, ry = wy + wh - rh * 0.5, nt = rh * 0.28;
  g.beginPath(); g.moveTo(rx, ry); g.lineTo(rx + rw, ry); g.lineTo(rx + rw - nt, ry + rh / 2); g.lineTo(rx + rw, ry + rh); g.lineTo(rx, ry + rh); g.lineTo(rx + nt, ry + rh / 2); g.closePath();
  g.fillStyle = ORANGE; g.fill(); g.lineWidth = lw * 0.8; g.lineJoin = "round"; g.strokeStyle = INK; g.stroke();
  const title = t.title || "WAGO ORIGINS", ts = fitW(g, title, disp, rh * 0.52, rw - nt * 3); g.font = disp(ts); g.textAlign = "center"; g.lineWidth = ts * 0.16; g.strokeStyle = INK; g.strokeText(title, rx + rw / 2, ry + rh / 2 + ts * 0.04); g.fillStyle = CREAM; g.fillText(title, rx + rw / 2, ry + rh / 2 + ts * 0.04);
  // stats strip
  const bottom = y + ch - b - pad * 0.55, sy = ry + rh + cw * 0.02, avail = bottom - sy, hasStamps = !!(a.stamps && a.stamps.length), traits = (o.traits || []).filter((x) => x && x.type && x.value).slice(0, 6), sh = traits.length ? Math.min(avail * 0.36, cw * 0.115) : hasStamps ? avail * 0.54 : Math.min(avail * 0.62, cw * 0.17);
  rrect(g, ix, sy, iw, sh, cw * 0.025); g.fillStyle = "#f4e6b3"; g.fill(); g.lineWidth = lw * 0.6; g.strokeStyle = INK; g.stroke();
  const cells = [["EDITION", o.number ? `${o.number} / 999` : "\u2014"], ["STAMPS", String(stampCount(a, o))], ["SERIES", "ORIGINS"]], cwid = iw / 3;
  cells.forEach(([lab, val], i) => {
    const cx = ix + cwid * (i + 0.5); if (i) { g.beginPath(); g.moveTo(ix + cwid * i, sy + sh * 0.18); g.lineTo(ix + cwid * i, sy + sh * 0.82); g.lineWidth = lw * 0.4; g.stroke(); }
    g.textAlign = "center"; g.fillStyle = MUTED; g.font = body(sh * 0.19); g.fillText(lab, cx, sy + sh * 0.3);
    const vs = fitW(g, val, disp, sh * 0.36, cwid * 0.88); g.font = disp(vs); g.fillStyle = INK; g.fillText(val, cx, sy + sh * 0.65);
  });
  const rest = bottom - (sy + sh);
  if (traits.length) {
    // trait list: two columns, small label over the value, read from the NFT's own metadata
    const ty = sy + sh + rest * 0.04, th = rest * 0.94, rows = Math.ceil(traits.length / 2), colW = iw / 2, rowH = th / rows;
    traits.forEach((tr, i) => {
      const col = i % 2, row = Math.floor(i / 2), cx = ix + colW * (col + 0.5), cy = ty + rowH * row;
      g.textAlign = "center"; g.textBaseline = "middle";
      g.fillStyle = MUTED; g.font = body(Math.min(rowH * 0.3, cw * 0.042)); g.fillText(String(tr.type).toUpperCase(), cx, cy + rowH * 0.28);
      const vs = fitW(g, String(tr.value), disp, Math.min(rowH * 0.52, cw * 0.075), colW * 0.92); g.font = disp(vs); g.fillStyle = INK; g.fillText(String(tr.value), cx, cy + rowH * 0.7);
    });
  } else if (hasStamps) { const n = Math.min(3, a.stamps.length), s = Math.min(rest * 0.9, cw * 0.17), gap = s * 0.25, tot = n * s + (n - 1) * gap; for (let i = 0; i < n; i++) g.drawImage(a.stamps[i], -tot / 2 + i * (s + gap), sy + sh + (rest - s) / 2, s, s); }
  else if (t.subtitle) { const ss = fitW(g, t.subtitle, body, cw * 0.04, iw); g.font = body(ss); g.fillStyle = MUTED; g.textAlign = "center"; g.fillText(t.subtitle, 0, sy + sh + rest / 2); }
  g.restore();
}

// ---- Card back ------------------------------------------------------------------------------------------------------
// The reverse of the trading card: tiled Touch Grass pattern, a series badge, edition and up to six earned stamps.
export function cardback(g, c) {
  const { W, H, a, o, story, k } = c;
  let cw = W * (story ? 0.8 : 0.62); const maxH = H * (story ? 0.72 : 0.845); if (cw * 1.42 > maxH) cw = maxH / 1.42; const ch = cw * 1.42;
  g.save(); g.translate(W / 2, H * (story ? 0.47 : 0.49)); g.rotate(story ? 0.02 : 0.025);
  const x = -cw / 2, y = -ch / 2, R = cw * 0.055, lw = Math.max(4, cw * 0.012), T = a.tex || {};
  g.save(); g.shadowColor = "rgba(8,26,16,.45)"; g.shadowBlur = cw * 0.07 * k; g.shadowOffsetY = cw * 0.035 * k; rrect(g, x, y, cw, ch, R); g.fillStyle = "#f3d27a"; g.fill(); g.restore();
  const fg = g.createLinearGradient(x, y, x + cw, y + ch); [[0, "#ffe08a"], [0.25, "#ff9ec7"], [0.5, "#8fd9ff"], [0.75, "#b6f08a"], [1, "#ffd36e"]].forEach(([p, col]) => fg.addColorStop(p, col));
  rrect(g, x, y, cw, ch, R); g.fillStyle = fg; g.fill(); if (T.foil) { g.save(); g.clip(); cover(g, T.foil, x, y, cw, ch); g.restore(); } rrect(g, x, y, cw, ch, R); g.lineWidth = lw; g.strokeStyle = INK; g.stroke();
  const b = cw * 0.035, ix = x + b, iy = y + b, iw = cw - 2 * b, ih = ch - 2 * b;
  rrect(g, ix, iy, iw, ih, R * 0.7); g.fillStyle = "#0a0c0b"; g.fill();
  if (a.tile) { g.save(); g.clip(); g.globalAlpha = 0.34; const tw = iw * 0.5, th = tw * (a.tile.height / a.tile.width); for (let ty = iy - th * 0.3; ty < iy + ih; ty += th) for (let tx = ix - tw * 0.2; tx < ix + iw; tx += tw) g.drawImage(a.tile, tx, ty, tw, th); g.restore(); }
  rrect(g, ix, iy, iw, ih, R * 0.7); g.lineWidth = lw * 0.6; g.strokeStyle = INK; g.stroke();
  // collection logo (falls back to the cream badge if the picture is missing)
  const bx = 0, by = iy + ih * 0.3, br = iw * 0.27;
  if (a.logo) {
    const lh = br * 2.15, lw2 = lh * (a.logo.width / a.logo.height);
    g.save(); g.shadowColor = "rgba(0,0,0,.55)"; g.shadowBlur = br * 0.12 * k; g.shadowOffsetY = br * 0.05 * k; g.drawImage(a.logo, bx - lw2 / 2, by - lh / 2, lw2, lh); g.restore();
  } else {
    g.beginPath(); g.arc(bx, by, br, 0, Math.PI * 2); g.fillStyle = CREAM; g.fill(); g.lineWidth = lw; g.strokeStyle = INK; g.stroke();
    g.beginPath(); g.arc(bx, by, br * 0.86, 0, Math.PI * 2); g.setLineDash([br * 0.09, br * 0.07]); g.lineWidth = lw * 0.55; g.strokeStyle = "#2f7d3a"; g.stroke(); g.setLineDash([]);
    g.textAlign = "center"; g.textBaseline = "middle"; g.fillStyle = "#12402a";
    const f1 = fitW(g, "WAGO", disp, br * 0.62, br * 1.5); g.font = disp(f1); g.fillText("WAGO", bx, by - br * 0.2);
    const f2 = fitW(g, "ORIGINS", disp, br * 0.36, br * 1.5); g.font = disp(f2); g.fillStyle = ORANGE; g.fillText("ORIGINS", bx, by + br * 0.28);
  }
  g.textAlign = "center"; g.textBaseline = "middle";
  // edition + name
  const ey = by + br + ih * 0.075, ed = o.showNumber && o.number ? `#${o.number} of 999` : "WAGO ORIGINS", es = fitW(g, ed, disp, iw * 0.075, iw * 0.84);
  g.font = disp(es); g.fillStyle = CREAM; g.fillText(ed, 0, ey);
  const nm = who(o); if (nm) { const ns = fitW(g, nm, body, iw * 0.05, iw * 0.8); g.font = body(ns); g.fillStyle = "#f6a93b"; g.fillText(nm, 0, ey + es * 0.85); }
  // stamp tray
  const count = stampCount(a, o), imgs = (a.stamps || []).slice(0, 6), ty = iy + ih * 0.7, th = ih * 0.215, tx = ix + iw * 0.07, tw = iw * 0.86;
  rrect(g, tx, ty, tw, th, cw * 0.03); g.fillStyle = "rgba(251,241,207,.94)"; g.fill(); g.lineWidth = lw * 0.6; g.strokeStyle = INK; g.stroke();
  if (imgs.length) {
    const cols = Math.min(3, imgs.length), rows = Math.ceil(imgs.length / 3), sz = Math.min(tw * 0.26, (th * 0.78) / rows), gap = sz * 0.18, gw = cols * sz + (cols - 1) * gap, gh = rows * sz + (rows - 1) * gap;
    imgs.forEach((im, i) => { const r = Math.floor(i / 3), cc = i % 3, rc = Math.min(3, imgs.length - r * 3), rw = rc * sz + (rc - 1) * gap; g.drawImage(im, -rw / 2 + cc * (sz + gap), ty + th * 0.1 + (th * 0.8 - gh) / 2 + r * (sz + gap), sz, sz); });
  } else { g.font = body(th * 0.2); g.fillStyle = MUTED; g.fillText("Stamps go here", 0, ty + th / 2); }
  g.font = body(ih * 0.03); g.fillStyle = CREAM; g.fillText(`${count} ${count === 1 ? "stamp" : "stamps"} earned`, 0, ty + th + ih * 0.04);
  g.restore();
}

// ---- Polaroid -------------------------------------------------------------------------------------------------------
function tape(g, x, y, w, h, rot) { g.save(); g.translate(x, y); g.rotate(rot); g.fillStyle = "rgba(255,226,120,.82)"; g.fillRect(-w / 2, -h / 2, w, h); g.fillStyle = "rgba(255,255,255,.35)"; g.fillRect(-w / 2, -h / 2, w, h * 0.18); g.restore(); }
export function polaroid(g, c) {
  const { W, H, t, a, o, story, k } = c, pw = W * (story ? 0.8 : 0.64), ph = pw * 1.2, cy = H * (story ? 0.47 : 0.49);
  const draw = (rot, dx, fill, withPhoto) => {
    g.save(); g.translate(W / 2 + dx, cy); g.rotate(rot); const x = -pw / 2, y = -ph / 2;
    g.save(); g.shadowColor = "rgba(8,26,16,.4)"; g.shadowBlur = pw * 0.05 * k; g.shadowOffsetY = pw * 0.025 * k; rrect(g, x, y, pw, ph, pw * 0.018); g.fillStyle = fill; g.fill(); g.restore();
    { const tx = withPhoto ? a.tex && a.tex["paper-white"] : a.tex && a.tex["paper-cream"]; if (tx) { g.save(); rrect(g, x, y, pw, ph, pw * 0.018); g.clip(); cover(g, tx, x, y, pw, ph); g.restore(); } }
    g.lineWidth = Math.max(2, pw * 0.004); g.strokeStyle = "rgba(16,48,31,.28)"; rrect(g, x, y, pw, ph, pw * 0.018); g.stroke();
    if (withPhoto) {
      const m = pw * 0.06, s = pw * 0.88, ix = x + m, iy = y + m; g.save(); g.beginPath(); g.rect(ix, iy, s, s); g.clip(); if (a.portrait) cover(g, a.portrait, ix, iy, s, s); else placeholder(g, ix, iy, s, s);
      const sh = g.createLinearGradient(0, iy, 0, iy + s); sh.addColorStop(0, "rgba(255,255,255,.12)"); sh.addColorStop(0.5, "rgba(255,255,255,0)"); sh.addColorStop(1, "rgba(16,48,31,.14)"); g.fillStyle = sh; g.fillRect(ix, iy, s, s); g.restore();
      g.lineWidth = Math.max(2, pw * 0.004); g.strokeStyle = "rgba(16,48,31,.55)"; g.strokeRect(ix, iy, s, s);
      const cap = iy + s, capH = y + ph - cap, title = t.title || "WAGO", tag = tagLine(o) || t.subtitle || "";
      g.textAlign = "center"; g.textBaseline = "middle"; const ts = fitW(g, title, disp, capH * 0.42, pw * 0.84); g.font = disp(ts); g.fillStyle = INK; g.fillText(title, 0, cap + capH * (tag ? 0.36 : 0.5));
      if (tag) { const ss = fitW(g, tag, body, capH * 0.19, pw * 0.84); g.font = body(ss); g.fillStyle = MUTED; g.fillText(tag, 0, cap + capH * 0.72); }
      tape(g, x + pw * 0.14, y + pw * 0.01, pw * 0.26, pw * 0.075, -0.5); tape(g, x + pw * 0.86, y + pw * 0.01, pw * 0.26, pw * 0.075, 0.5);
    }
    g.restore();
  };
  draw(story ? 0.09 : 0.1, story ? W * 0.035 : W * 0.03, "#f4ecd2", false); draw(-0.045, 0, "#fffdf5", true);
}

// ---- Postcard (square) ----------------------------------------------------------------------------------------------
export function postcard(g, c) {
  const { W, H, t, a, o, k } = c, cw = W * 0.9, chh = cw * 0.66; g.save(); g.translate(W / 2, H * 0.5); g.rotate(-0.03);
  const x = -cw / 2, y = -chh / 2, R = chh * 0.03, lw = Math.max(3, chh * 0.008), s = chh * 0.032;
  g.save(); g.shadowColor = "rgba(8,26,16,.42)"; g.shadowBlur = cw * 0.05 * k; g.shadowOffsetY = cw * 0.025 * k; rrect(g, x, y, cw, chh, R); g.fillStyle = "#fff7dc"; g.fill(); g.restore();
  g.save(); rrect(g, x, y, cw, chh, R); g.clip(); g.rotate(-0.62); const sw = chh * 0.07; for (let i = -40; i < 40; i++) { g.fillStyle = i % 2 ? "#e8553a" : "#4aa3df"; g.fillRect(i * sw * 1.0, -cw * 2, sw * 0.5, cw * 4); } g.restore();
  rrect(g, x, y, cw, chh, R); g.lineWidth = lw; g.strokeStyle = INK; g.stroke();
  rrect(g, x + s, y + s, cw - 2 * s, chh - 2 * s, R * 0.5); g.fillStyle = "#fff7dc"; g.fill(); if (a.tex && a.tex["paper-cream"]) { g.save(); g.clip(); cover(g, a.tex["paper-cream"], x + s, y + s, cw - 2 * s, chh - 2 * s); g.restore(); } g.lineWidth = lw * 0.6; g.stroke();
  const pad = chh * 0.045, lx = x + s + pad, ty = y + s + pad, pw = cw * 0.4, phh = pw * 1.22, py = -phh / 2;
  g.save(); rrect(g, lx, py, pw, phh, chh * 0.02); g.clip(); if (a.portrait) cover(g, a.portrait, lx, py, pw, phh); else placeholder(g, lx, py, pw, phh); g.restore();
  rrect(g, lx, py, pw, phh, chh * 0.02); g.lineWidth = lw * 1.3; g.strokeStyle = INK; g.stroke();
  const rx = lx + pw + cw * 0.04, rr = x + cw - s - pad, rw = rr - rx, sb = chh * 0.2, sy = ty, frame = a.tex && a.tex[t.accent === "orange" ? "stamp-orange" : "stamp-green"];
  // stamp: a perforated frame around the holder's newest stamp (or a plain Touch Grass one), with a postmark beside it
  const sh = frame ? sb * 1.25 : sb, stw = frame ? sh * (frame.width / frame.height) : sb, sx = rr - stw;
  if (frame) { g.drawImage(frame, sx, sy, stw, sh); const iw = stw * 0.74, ix = sx + (stw - iw) / 2, iy = sy + (sh - iw) / 2; if (a.stamps && a.stamps[0]) g.drawImage(a.stamps[0], ix, iy, iw, iw); else { rrect(g, ix, iy, iw, iw, iw * 0.08); g.fillStyle = "#4a9d3f"; g.fill(); g.font = disp(iw * 0.34); g.fillStyle = CREAM; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText("TG", ix + iw / 2, iy + iw / 2 + iw * 0.02); } }
  else {
    g.save(); rrect(g, sx, sy, sb, sb, sb * 0.06); g.fillStyle = "#fffdf5"; g.fill(); g.setLineDash([sb * 0.06, sb * 0.05]); g.lineWidth = lw; g.strokeStyle = INK; g.stroke(); g.setLineDash([]); g.restore();
    if (a.stamps && a.stamps[0]) g.drawImage(a.stamps[0], sx + sb * 0.1, sy + sb * 0.1, sb * 0.8, sb * 0.8);
    else { rrect(g, sx + sb * 0.12, sy + sb * 0.12, sb * 0.76, sb * 0.76, sb * 0.05); g.fillStyle = "#4a9d3f"; g.fill(); g.lineWidth = lw * 0.6; g.stroke(); g.font = disp(sb * 0.3); g.fillStyle = CREAM; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText("TG", sx + sb / 2, sy + sb / 2 + sb * 0.02); }
  }
  const pr = sb * 0.5, pcx = sx - pr * 0.9, pcy = sy + sh * 0.5; g.save(); g.globalAlpha = 0.6; g.lineWidth = lw * 0.8; g.strokeStyle = "#2b3a8c"; g.beginPath(); g.arc(pcx, pcy, pr, 0, 7); g.stroke(); g.beginPath(); g.arc(pcx, pcy, pr * 0.62, 0, 7); g.stroke();
  arcText(g, "TOUCHGRASS.TODAY", pcx, pcy, pr * 0.8, -Math.PI / 2, body(pr * 0.2), "#2b3a8c", pr * 0.02); for (let i = 0; i < 3; i++) { g.beginPath(); const yy = pcy - pr * 0.4 + i * pr * 0.4; g.moveTo(pcx - pr * 2.3, yy); for (let j = 0; j <= 8; j++) g.lineTo(pcx - pr * 2.3 + j * pr * 0.2, yy + (j % 2 ? -1 : 1) * pr * 0.07); g.stroke(); } g.restore();
  // message
  const ty2 = sy + sh + chh * 0.03, th = py + phh - chh * 0.15 - chh * 0.08 - ty2, wr = wrap(g, t.title || "GREETINGS FROM THE MEADOW", disp, Math.min(chh * 0.14, th / 3.3), rw, 3);
  g.textAlign = "center"; g.textBaseline = "middle"; g.font = disp(wr.s); const lh = wr.s * 1.08, top = ty2 + Math.max(0, (th - lh * wr.lines.length) / 2) + lh / 2, mx = rx + rw / 2;
  wr.lines.forEach((l, i) => { g.font = disp(wr.s); extrude(g, l, mx, top + i * lh, wr.s, ORANGE, BROWN, Math.max(3, wr.s * 0.07)); });
  const ll = py + phh - chh * 0.15; g.lineWidth = lw * 0.5; g.strokeStyle = "rgba(16,48,31,.45)";
  for (let i = 0; i < 2; i++) { g.beginPath(); g.moveTo(rx, ll + i * chh * 0.075); g.lineTo(rr, ll + i * chh * 0.075); g.stroke(); }
  const tg = tagLine(o), sub = t.subtitle || ""; g.textAlign = "left"; g.textBaseline = "alphabetic";
  if (sub) { const ss = fitW(g, sub, body, chh * 0.05, rw); g.font = body(ss); g.fillStyle = MUTED; g.fillText(sub, rx, ll - chh * 0.012); }
  if (tg) { const ss = fitW(g, tg, disp, chh * 0.052, rw); g.font = disp(ss); g.fillStyle = INK; g.fillText(tg, rx, ll + chh * 0.062); }
  g.restore();
}

// ---- Movie poster ---------------------------------------------------------------------------------------------------
export function poster(g, c) {
  const { W, H, t, a, o, story } = c;
  if (story) {
    if (a.portrait) blurCover(g, a.portrait, W, H); else { g.fillStyle = "#12402a"; g.fillRect(0, 0, W, H); }
    g.fillStyle = "rgba(10,30,18,.6)"; g.fillRect(0, 0, W, H);
    const py = (H - W) / 2; if (a.portrait) cover(g, a.portrait, 0, py, W, W); else placeholder(g, 0, py, W, W);
    for (const [y0, y1, a0, a1] of [[py - W * 0.02, py + W * 0.24, 1, 0], [py + W * 0.76, py + W * 1.02, 0, 1]]) { const gr = g.createLinearGradient(0, y0, 0, y1); gr.addColorStop(0, `rgba(10,30,18,${a0})`); gr.addColorStop(1, `rgba(10,30,18,${a1})`); g.fillStyle = gr; g.fillRect(0, Math.min(y0, y1), W, Math.abs(y1 - y0)); }
  } else {
    if (a.portrait) cover(g, a.portrait, 0, 0, W, H); else placeholder(g, 0, 0, W, H);
    let gr = g.createLinearGradient(0, 0, 0, H * 0.4); gr.addColorStop(0, "rgba(10,30,18,.82)"); gr.addColorStop(1, "rgba(10,30,18,0)"); g.fillStyle = gr; g.fillRect(0, 0, W, H * 0.4);
    gr = g.createLinearGradient(0, H * 0.58, 0, H); gr.addColorStop(0, "rgba(10,30,18,0)"); gr.addColorStop(1, "rgba(10,30,18,.9)"); g.fillStyle = gr; g.fillRect(0, H * 0.58, W, H * 0.42);
  }
  const wr = wrap(g, t.title || "WAGO", disp, W * (story ? 0.15 : 0.16), W * 0.86, 2), ty = story ? H * 0.12 : H * 0.115, lh = wr.s * 1.04;
  wr.lines.forEach((l, i) => { g.font = disp(wr.s); extrude(g, l, W / 2, ty + i * lh, wr.s, t.titleColor || CREAM, BROWN, Math.max(4, wr.s * 0.07)); });
  const base = story ? H * 0.775 : H * 0.7;
  if (t.subtitle) { const ss = fitW(g, t.subtitle, body, W * 0.042, W * 0.86); g.font = body(ss); g.textAlign = "center"; g.textBaseline = "middle"; g.lineJoin = "round"; g.lineWidth = ss * 0.22; g.strokeStyle = INK; g.strokeText(t.subtitle, W / 2, base); g.fillStyle = CREAM; g.fillText(t.subtitle, W / 2, base); }
  g.strokeStyle = "rgba(251,241,207,.7)"; g.lineWidth = Math.max(2, W * 0.003); g.beginPath(); g.moveTo(W * 0.3, base + W * 0.04); g.lineTo(W * 0.7, base + W * 0.04); g.stroke();
  g.textAlign = "center"; g.textBaseline = "middle"; g.font = body(W * 0.02); g.fillStyle = "rgba(251,241,207,.85)"; g.fillText("A  T O U C H   G R A S S   P R O D U C T I O N", W / 2, base + W * 0.075);
  const tg = tagLine(o); if (tg) { const ss = fitW(g, tg, disp, W * 0.05, W * 0.84); g.font = disp(ss); g.lineWidth = ss * 0.16; g.strokeStyle = INK; g.lineJoin = "round"; g.strokeText(tg, W / 2, base + W * 0.13); g.fillStyle = CREAM; g.fillText(tg, W / 2, base + W * 0.13); }
  if (!story) for (const [ins, lw, al] of [[0.025, 3, 0.85], [0.033, 1.5, 0.6]]) { g.strokeStyle = `rgba(251,241,207,${al})`; g.lineWidth = lw; g.strokeRect(W * ins, W * ins, W * (1 - 2 * ins), H - 2 * W * ins); }
}

// Profile picture. X, Instagram and Discord crop to a circle, so everything lives inside one: a round portrait with a ring,
// a small Touch Grass medallion on the ring and an optional number pill. The square corners are just background.
export function pfp(g, c) {
  const { W, H, a, o } = c, cx = W / 2, cy = H / 2, R = W * 0.43, ring = W * 0.034;
  g.save(); g.shadowColor = "rgba(8,26,16,.4)"; g.shadowBlur = W * 0.03; g.shadowOffsetY = W * 0.012;
  g.beginPath(); g.arc(cx, cy, R + ring, 0, Math.PI * 2); g.fillStyle = CREAM; g.fill(); g.restore();
  g.save(); g.beginPath(); g.arc(cx, cy, R, 0, Math.PI * 2); g.clip();
  if (a.portrait) {
    // The art sits a little smaller than the circle so petals, hats and shoulders never touch the ring. Its own colours,
    // blurred and enlarged, fill the rest, and the art's edge fades into that, so there is no visible seam.
    const tiny = document.createElement("canvas"); tiny.width = tiny.height = 20; const tg = tiny.getContext("2d"); tg.imageSmoothingQuality = "high"; cover(tg, a.portrait, 0, 0, 20, 20);
    g.imageSmoothingEnabled = true; g.imageSmoothingQuality = "high"; g.drawImage(tiny, cx - R, cy - R, R * 2, R * 2);
    const n = Math.round(R * 2), layer = document.createElement("canvas"); layer.width = layer.height = n; const lg = layer.getContext("2d");
    const k = 0.95; cover(lg, a.portrait, n * (1 - k) / 2, n * (1 - k) / 2, n * k, n * k);
    lg.globalCompositeOperation = "destination-in"; const mk = lg.createRadialGradient(n / 2, n / 2, n * 0.5 * k * 0.93, n / 2, n / 2, n * 0.5 * k); mk.addColorStop(0, "#000"); mk.addColorStop(1, "rgba(0,0,0,0)"); lg.fillStyle = mk; lg.fillRect(0, 0, n, n);
    g.drawImage(layer, cx - R, cy - R, R * 2, R * 2);
  } else { g.fillStyle = "#1f5c36"; g.fillRect(cx - R, cy - R, R * 2, R * 2); }
  g.restore();
  g.lineJoin = "round"; g.strokeStyle = INK;
  g.lineWidth = W * 0.007; g.beginPath(); g.arc(cx, cy, R + ring, 0, Math.PI * 2); g.stroke();
  g.beginPath(); g.arc(cx, cy, R, 0, Math.PI * 2); g.stroke();
  // Touch Grass medallion at the lower right of the ring (the brand mark every Studio image carries)
  const m = W * 0.06, dist = W * 0.5 - m - W * 0.012, mx = cx + dist * Math.cos(Math.PI / 4), my = cy + dist * Math.sin(Math.PI / 4); // fully inside the circle crop
  g.save(); g.shadowColor = "rgba(8,26,16,.35)"; g.shadowBlur = W * 0.012; g.beginPath(); g.arc(mx, my, m, 0, Math.PI * 2); g.fillStyle = CREAM; g.fill(); g.restore();
  g.lineWidth = W * 0.006; g.beginPath(); g.arc(mx, my, m, 0, Math.PI * 2); g.stroke();
  const lg = a.logo; if (lg && lg.width) { const d = m * 1.5, r = lg.height / lg.width; g.drawImage(lg, mx - d / 2, my - (d * r) / 2, d, d * r); }
  // number pill at the bottom of the ring
  if (o && o.showNumber && o.number) {
    const text = `#${o.number}`, fs = W * 0.05; g.font = disp(fs); const pw = g.measureText(text).width + fs * 1.1, ph = fs * 1.5, px = cx - pw / 2, py = cy + R + ring * 0.2 - ph / 2 - W * 0.004;
    rrect(g, px, py, pw, ph, ph / 2); g.fillStyle = ORANGE; g.fill(); g.lineWidth = W * 0.006; g.strokeStyle = INK; g.stroke();
    g.textAlign = "center"; g.textBaseline = "middle"; g.fillStyle = INK; g.fillText(text, cx, py + ph / 2 + fs * 0.04);
  }
}

export const LAYOUTS = { card, cardback, polaroid, postcard, poster, pfp };
// Which sizes each layout is designed for; any other size falls back to the standard layout.
export const LAYOUT_SIZES = { card: ["square", "story"], cardback: ["square", "story"], polaroid: ["square", "story"], postcard: ["square"], poster: ["square", "story"], pfp: ["square"] };
