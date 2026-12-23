// passport/card.js — draws the WAGO Passport as a clean 1600×900 PNG (browser only), in the WAGO Origins look:
// forest page with a faint tiled Touch Grass logo outline, cream panels, flat orange labels, Titan One type.
// Contains the selected artwork, the display name, verified collection counts and (opt-in) Proof of Grass stats.
// It never contains a wallet address or any dashboard controls.
export const PASSPORT_W = 1600, PASSPORT_H = 900;
export const PP = { ink: "#10301f", forest: "#12402a", cream: "#fbf1cf", orange: "#ec7b1f", sun: "#f6a93b", green: "#2f7d3a", leaf: "#7dd35a" };
const DISPLAY = "'Titan One',Fredoka,'Nunito',system-ui,sans-serif", SANS = "Nunito,system-ui,sans-serif";

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}
function fit(ctx, text, maxW, start, min, weight, family) {
  let px = start; ctx.font = `${weight} ${px}px ${family}`;
  while (ctx.measureText(text).width > maxW && px > min) { px -= 2; ctx.font = `${weight} ${px}px ${family}`; }
  return px;
}
function loadImage(src, cors = true) {
  return new Promise((res, rej) => {
    const im = new Image(); if (cors) im.crossOrigin = "anonymous";
    im.onload = () => res(im); im.onerror = () => rej(new Error("image failed to load")); im.src = src;
  });
}
function spaced(ctx, px) { if ("letterSpacing" in ctx) ctx.letterSpacing = px + "px"; }
function cover(ctx, img, x, y, w, h) {
  const s = Math.max(w / img.width, h / img.height), dw = img.width * s, dh = img.height * s;
  ctx.drawImage(img, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
}

// flat rounded shape with a soft shadow; `edge` adds a cream outline (used on orange labels)
function panel(ctx, x, y, w, h, r, fill, { edge = 0, shadow = 1 } = {}) {
  ctx.save();
  if (shadow) { ctx.shadowColor = "rgba(0,0,0,0.30)"; ctx.shadowBlur = 26 * shadow; ctx.shadowOffsetY = 12 * shadow; }
  ctx.fillStyle = fill; rr(ctx, x, y, w, h, r); ctx.fill(); ctx.restore();
  if (edge) { ctx.lineWidth = edge; ctx.strokeStyle = PP.cream; rr(ctx, x, y, w, h, r); ctx.stroke(); }
}
// forest page with the logo outline tiled faintly across it
async function drawPage(ctx) {
  const W = PASSPORT_W, H = PASSPORT_H;
  ctx.fillStyle = PP.forest; ctx.fillRect(0, 0, W, H);
  try {
    const t = await loadImage("/wago/build/layers/watermark.webp", false);
    ctx.save(); ctx.globalAlpha = 0.07; ctx.fillStyle = ctx.createPattern(t, "repeat"); ctx.scale(0.64, 0.64); ctx.fillRect(0, 0, W / 0.64, H / 0.64); ctx.restore();
  } catch {}
}
function sealBadge(ctx, seal, edition, size, ink) {
  const isOrig = /origin/i.test(String(edition || ""));
  if (seal) {
    ctx.save(); ctx.shadowColor = "rgba(0,0,0,0.35)"; ctx.shadowOffsetY = 6; ctx.drawImage(seal, -size / 2, -size / 2, size, size); ctx.restore();
    ctx.textAlign = "center"; spaced(ctx, 2);
    if (isOrig) {
      const pw = size * 0.72, ph = size * 0.24;
      panel(ctx, -pw / 2, size * 0.29, pw, ph, ph / 2, PP.orange, { edge: 3, shadow: 0.3 });
      ctx.fillStyle = ink; ctx.font = `400 ${Math.round(size * 0.105)}px ${DISPLAY}`; ctx.fillText("VERIFIED", 0, size * 0.29 + ph * 0.67);
    } else {
      ctx.font = `400 ${Math.round(size * 0.1)}px ${DISPLAY}`; ctx.fillStyle = PP.cream; ctx.lineWidth = 4; ctx.strokeStyle = ink; ctx.lineJoin = "round";
      ctx.strokeText("VERIFIED", 0, size * 0.36); ctx.fillText("VERIFIED", 0, size * 0.36);
    }
    spaced(ctx, 0);
  } else {
    const r = size * 0.44; panel(ctx, -r, -r, r * 2, r * 2, r, PP.orange, { edge: 5, shadow: 0.5 });
    ctx.fillStyle = ink; ctx.textAlign = "center"; ctx.font = `400 ${Math.round(r * 0.3)}px ${DISPLAY}`; ctx.fillText("VERIFIED", 0, r * 0.1);
  }
}
function grassIcon(ctx, cx, cy, r) {
  ctx.fillStyle = PP.green; ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = PP.cream; ctx.lineWidth = r * 0.17; ctx.lineCap = "round"; const u = r / 16;
  [[-9, -9, -6, 2], [0, -13, 0, 0], [9, -9, 6, 2]].forEach(([tx, ty, cx1, cy1]) => { ctx.beginPath(); ctx.moveTo(cx, cy + 10 * u); ctx.quadraticCurveTo(cx + cx1 * u, cy + cy1 * u, cx + tx * u, cy + ty * u); ctx.stroke(); });
  ctx.lineCap = "butt";
}
function tile(ctx, x, y, w, h, st, color, icons) {
  panel(ctx, x, y, w, h, 26, PP.cream, { shadow: 0.7 });
  const small = h < 130, ic = small ? 66 : 84, ix = x + 16, iy = y + (h - ic) / 2, tcx = ix + ic + (x + w - 14 - (ix + ic)) / 2, tw = x + w - 14 - (ix + ic + 6);
  const im = icons[st.icon];
  if (im) ctx.drawImage(im, ix, iy, ic, ic); else grassIcon(ctx, ix + ic / 2, iy + ic / 2, ic / 2);
  ctx.textAlign = "center"; ctx.fillStyle = color;
  if (st.text) { fit(ctx, st.value, tw, 40, 20, 400, DISPLAY); ctx.fillText(st.value, tcx, y + (small ? 52 : 70)); }
  else { ctx.font = `400 ${small ? 52 : 66}px ${DISPLAY}`; ctx.fillText(String(st.value), tcx, y + (small ? 56 : 78)); }
  ctx.fillStyle = PP.ink; fit(ctx, st.label, tw, small ? 22 : 25, 14, 800, SANS); ctx.fillText(st.label, tcx, y + (small ? 90 : 117));
}
function urlPill(ctx, cx, y, h) {
  ctx.textAlign = "center"; ctx.font = `400 26px ${DISPLAY}`; const url = "touchgrass.today/passport", uw = ctx.measureText(url).width + 60;
  panel(ctx, cx - uw / 2, y, uw, h, h / 2, PP.cream, { shadow: 0.5 }); ctx.fillStyle = PP.ink; ctx.fillText(url, cx, y + h / 2 + 9);
}
async function assets(piece) {
  const art = await loadImage(piece.artUrl), icons = {};
  await Promise.all(["seal-origins", "seal-screen-toucher", "seal-grass-touchers", "stamp-grass", "stamp-origin", "stamp-screen-toucher", "stamp-proofs", "stamp-streak", "stamp-grove"].map(async (n) => { try { icons[n] = await loadImage(`/passport/assets/${n}.png`, false); } catch {} }));
  let mascot = null; try { mascot = await loadImage("/assets/brand/wago-cheer.png", false); } catch {}
  return { art, icons, mascot };
}

// piece: { name, artUrl }  stats: [{ value, label }] (max 6)
export async function renderPassport({ piece, displayName, edition, stats, layout, strip, stripTotal }) {
  const W = PASSPORT_W, H = PASSPORT_H;
  const c = document.createElement("canvas"); c.width = W; c.height = H;
  const ctx = c.getContext("2d");
  try { await Promise.all([document.fonts.load('400 80px "Titan One"'), document.fonts.load("800 24px Nunito")]); } catch {}
  const { art, icons, mascot } = await assets(piece);
  ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = "high";
  await drawPage(ctx);
  const isOrig = /origin/i.test(String(edition || "")), isGrass = /grass/i.test(String(edition || "")), seal = icons[isOrig ? "stamp-origin" : isGrass ? "seal-grass-touchers" : "seal-screen-toucher"];

  if (layout === "calm") { await drawCalm(ctx, { art, icons, mascot, seal, piece, displayName, edition, stats, strip, stripTotal }); return c; }

  // artwork on a cream card
  const ax = 190, ay = 146, as = 580;
  panel(ctx, ax - 18, ay - 18, as + 36, as + 36, 40, PP.cream);
  ctx.save(); rr(ctx, ax, ay, as, as, 26); ctx.clip(); cover(ctx, art, ax, ay, as, as); ctx.restore();

  // name plate
  const plate = String(piece.name || "");
  ctx.textAlign = "center"; const px = fit(ctx, plate, 480, 40, 24, 400, DISPLAY);
  const pw = Math.min(600, ctx.measureText(plate).width + 90), ph = 74, plx = ax + as / 2 - pw / 2, ply = ay + as - 62;
  panel(ctx, plx, ply, pw, ph, 22, PP.orange, { edge: 6, shadow: 0.6 });
  ctx.fillStyle = PP.ink; ctx.font = `400 ${px}px ${DISPLAY}`; ctx.fillText(plate, ax + as / 2, ply + ph / 2 + px * 0.34);

  // verified seal on the card corner
  ctx.save(); ctx.translate(ax + as - 8, ay + 6); ctx.rotate(0.15); sealBadge(ctx, seal, edition, 160, PP.ink); ctx.restore();

  // right column
  const rx = 840, rw = 660;
  ctx.textAlign = "left"; ctx.font = `800 25px ${SANS}`; spaced(ctx, 4);
  const label = String(edition || "").toUpperCase(), lw = ctx.measureText(label).width + 56;
  panel(ctx, rx, 92, lw, 56, 28, PP.orange, { shadow: 0 }); ctx.fillStyle = PP.ink; ctx.fillText(label, rx + 28, 129); spaced(ctx, 0);
  if (mascot) { const mh = 150, mw = (mascot.width / mascot.height) * mh; ctx.save(); ctx.shadowColor = "rgba(0,0,0,0.35)"; ctx.shadowOffsetY = 6; ctx.drawImage(mascot, rx + rw - mw - 40, 76, mw, mh); ctx.restore(); }

  ctx.textAlign = "left"; ctx.fillStyle = PP.cream; ctx.font = `400 32px ${DISPLAY}`; spaced(ctx, 3); ctx.globalAlpha = 0.85; ctx.fillText("WAGO PASSPORT", rx, 214); ctx.globalAlpha = 1; spaced(ctx, 0);
  fit(ctx, displayName, rw - 20, 120, 52, 400, DISPLAY); ctx.fillStyle = PP.cream; ctx.fillText(displayName, rx, 340);

  const list = (stats || []).slice(0, 6), rows = Math.ceil(list.length / 2), compact = rows > 2;
  const tw = 316, th = compact ? 106 : 142, gap = 28, top = compact ? 388 : 408, rgap = compact ? 18 : 30;
  list.forEach((st, i) => tile(ctx, rx + (i % 2) * (tw + gap), top + Math.floor(i / 2) * (th + rgap), tw, th, st, i % 2 ? PP.green : PP.orange, icons));

  urlPill(ctx, ax + as / 2, 774, 46);
  return c;
}

// Calm layout ("passport page"): a slightly tilted framed cover next to one cream passport page with an orange header band,
// stamped stats and a row of small photos of the collector's own pieces.
async function drawCalm(ctx, { art, icons, mascot, seal, piece, displayName, edition, stats, strip, stripTotal }) {
  const W = PASSPORT_W;

  // framed cover, tilted a touch
  const as = 540, ax = 110, ay = 150;
  ctx.save(); ctx.translate(ax + as / 2, ay + as / 2); ctx.rotate(-0.04); ctx.translate(-as / 2, -as / 2);
  panel(ctx, -16, -16, as + 32, as + 32, 36, PP.cream);
  ctx.save(); rr(ctx, 0, 0, as, as, 22); ctx.clip(); cover(ctx, art, 0, 0, as, as); ctx.restore();
  const plate = String(piece.name || ""); ctx.textAlign = "center"; const ppx = fit(ctx, plate, 440, 34, 22, 400, DISPLAY), pw = Math.min(520, ctx.measureText(plate).width + 70);
  panel(ctx, as / 2 - pw / 2, as - 52, pw, 66, 24, PP.orange, { edge: 5, shadow: 0.6 }); ctx.fillStyle = PP.ink; ctx.font = `400 ${ppx}px ${DISPLAY}`; ctx.fillText(plate, as / 2, as - 52 + 33 + ppx * 0.34);
  ctx.save(); ctx.translate(as - 6, 8); ctx.rotate(0.15); sealBadge(ctx, seal, edition, 132, PP.ink); ctx.restore();
  ctx.restore();

  // passport page
  const px = 720, py = 70, pw2 = 800, ph = 690, ix = px + 50, ir = px + pw2 - 50, iw = ir - ix;
  panel(ctx, px, py, pw2, ph, 30, PP.cream);
  ctx.save(); rr(ctx, px, py, pw2, ph, 30); ctx.clip(); ctx.fillStyle = PP.orange; ctx.fillRect(px, py, pw2, 92); ctx.restore();
  ctx.setLineDash([10, 9]); ctx.lineWidth = 3; ctx.strokeStyle = "rgba(18,64,42,0.2)"; rr(ctx, px + 14, py + 108, pw2 - 28, ph - 122, 20); ctx.stroke(); ctx.setLineDash([]);
  ctx.textAlign = "left"; ctx.font = `400 34px ${DISPLAY}`; spaced(ctx, 6); ctx.fillStyle = PP.ink; ctx.fillText("WAGO PASSPORT", ix, py + 60); spaced(ctx, 0);
  const ed = String(edition || "").toUpperCase(); ctx.font = `800 20px ${SANS}`; spaced(ctx, 3); const edw = ctx.measureText(ed).width + 40;
  panel(ctx, ir - edw, py + 24, edw, 44, 22, PP.cream, { shadow: 0 }); ctx.fillStyle = PP.ink; ctx.fillText(ed, ir - edw + 20, py + 24 + 29); spaced(ctx, 0);
  fit(ctx, displayName, iw, 100, 52, 400, DISPLAY); ctx.fillStyle = PP.forest; ctx.fillText(displayName, ix, py + 206);

  // stamped stats
  const list = (stats || []).slice(0, 6), rows = Math.ceil(list.length / 3) || 1, cols = 3, gap = 10, cw = (iw - gap * (cols - 1)) / cols, ch = rows === 1 ? 240 : 150, k = ch / 150, gy = py + 240;
  const tilt = [-0.06, 0.04, -0.03, 0.05, -0.04, 0.03], nums = [PP.orange, PP.green];
  list.forEach((st, i) => {
    const cx = ix + (i % cols) * (cw + gap) + cw / 2, y = gy + Math.floor(i / cols) * (ch + gap), ic = 70 * Math.min(k, 1.35), im = icons[st.icon];
    if (im) { ctx.save(); ctx.translate(cx, y + 4 + ic / 2); ctx.rotate(tilt[i]); ctx.shadowColor = "rgba(0,0,0,0.22)"; ctx.shadowOffsetY = 4; ctx.drawImage(im, -ic / 2, -ic / 2, ic, ic); ctx.restore(); }
    ctx.textAlign = "center"; ctx.fillStyle = nums[i % 2];
    if (st.text) { fit(ctx, st.value, cw - 16, 30 * k, 16, 400, DISPLAY); ctx.fillText(st.value, cx, y + 118 * k); }
    else { ctx.font = `400 ${46 * k}px ${DISPLAY}`; ctx.fillText(String(st.value), cx, y + 118 * k); }
    ctx.fillStyle = PP.ink; fit(ctx, st.label, cw - 16, 17 * k, 12, 800, SANS); ctx.fillText(st.label, cx, y + 142 * k);
  });

  // small photos of the collector's own pieces
  const total = Math.max(stripTotal || 0, (strip || []).length), shown = (strip || []).slice(0, 7), sy = py + ph - 104;
  ctx.textAlign = "left"; ctx.font = `800 17px ${SANS}`; spaced(ctx, 3); ctx.fillStyle = "rgba(16,48,31,0.6)";
  ctx.fillText(`MY COLLECTION · ${total} ${total === 1 ? "PIECE" : "PIECES"}`, ix, sy); spaced(ctx, 0);
  const imgs = await Promise.all(shown.map((p) => loadImage(p.artUrl).catch(() => null))), sz = 58, step = 70, top = sy + 16;
  imgs.forEach((im, i) => {
    if (!im) return; ctx.save(); ctx.translate(ix + sz / 2 + i * step, top + sz / 2);
    ctx.fillStyle = i === 0 ? PP.orange : "#fff"; rr(ctx, -sz / 2, -sz / 2, sz, sz, 10); ctx.fill();
    ctx.save(); rr(ctx, -sz / 2 + 4, -sz / 2 + 4, sz - 8, sz - 8, 6); ctx.clip(); cover(ctx, im, -sz / 2 + 4, -sz / 2 + 4, sz - 8, sz - 8); ctx.restore();
    ctx.lineWidth = 2; ctx.strokeStyle = "rgba(18,64,42,0.25)"; rr(ctx, -sz / 2, -sz / 2, sz, sz, 10); ctx.stroke(); ctx.restore();
  });
  if (total > shown.length) { const x = ix + shown.length * step; ctx.fillStyle = PP.forest; rr(ctx, x, top, sz, sz, 10); ctx.fill(); ctx.fillStyle = PP.cream; ctx.textAlign = "center"; ctx.font = `400 24px ${DISPLAY}`; ctx.fillText(`+${total - shown.length}`, x + sz / 2, top + sz / 2 + 8); }

  if (mascot) { const mh = 120, mw = (mascot.width / mascot.height) * mh; ctx.save(); ctx.shadowColor = "rgba(0,0,0,0.25)"; ctx.shadowOffsetY = 5; ctx.drawImage(mascot, px + pw2 - mw - 26, py + ph - mh + 10, mw, mh); ctx.restore(); }

  urlPill(ctx, W / 2, 800, 52);
}

export function canvasToBlob(c) {
  return new Promise((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error("png export failed"))), "image/png"));
}
