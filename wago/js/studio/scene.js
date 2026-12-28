// Studio "scene" layout: the WAGO stands in a layered picture (sky, light, hills, ground) instead of a framed box.
// Far things are hazier, near things are sharper, the title sits behind the character and grass sits in front of it.
// Pure canvas, no network and no AI: every pixel is drawn from the theme below and the holder's own cut-out WAGO.
import { wrap } from "./layouts.js";
import { INK } from "./decor.js";

const DISPLAY = `"Titan One", Nunito, system-ui, sans-serif`, BODY = `Nunito, system-ui, sans-serif`, CREAM = "#fbf1cf";
export const THEMES = {
  sunrise: { sky: ["#f5b88b", "#fbd9a6", "#fff0c4"], glow: [255, 214, 120], glowY: 0.46, rays: true, stars: false, moon: false,
    hills: [["#c4dea0", "#a6cd86"], ["#86c25a", "#62a842"], ["#4f9a38", "#2f7a2e"]], haze: "255,238,190", blades: ["#1d5a2a", "#2a7a33", "#3a9440"],
    plate: "day", tint: "rgba(255,190,110,.10)", spark: "pollen", props: [["cloud", .12, .46, .25, 0, .95], ["cloud-small", .9, .41, .18, 0, .9], ["butterfly", .84, .6, .1, -12, 1], ["daisy", .07, .875, .16, -8, 1, 1], ["tulip", .93, .875, .16, 6, 1, 1]], rim: "#ffd77a", title: "#fff4d0", stroke: "#12402a", vig: "50,25,0" },
  night: { sky: ["#0b1038", "#26256c", "#4a3a8e"], glow: [170, 150, 255], glowY: 0.4, rays: false, stars: true, moon: true,
    hills: [["#2f4a86", "#25397a"], ["#1d4c52", "#173a43"], ["#14402e", "#0c2a22"]], haze: "110,100,210", blades: ["#0a281b", "#11402a", "#1a5236"],
    plate: "night", tint: "rgba(14,20,90,.5)", spark: "fireflies", props: [["star", .07, .075, .05, 10, .95], ["star", .3, .055, .045, -8, .9], ["star", .7, .27, .05, 20, .9], ["star", .91, .43, .04, 0, .85], ["star", .17, .5, .04, -15, .85], ["mushroom", .08, .885, .13, -4, 1, 1, 1], ["bush", .93, .88, .2, 0, 1, 1, 1]], rim: "#a9b9ff", title: "#ece8ff", stroke: "#0e123a", vig: "4,4,30" },
  weekend: { sky: ["#58bff0", "#9fe0f5", "#fff1c2"], glow: [255, 243, 160], glowY: 0.42, rays: true, stars: false, moon: false,
    hills: [["#9bd88f", "#7ccb7c"], ["#58b85e", "#3fa04e"], ["#2f9a3c", "#1f7230"]], haze: "255,248,210", blades: ["#1f7a34", "#2fa043", "#4cc356"],
    plate: "party", tint: "", spark: "confetti", props: [["cloud", .12, .46, .24, 0, .95], ["cloud-small", .9, .41, .18, 0, .9], ["streamer", .07, .06, .1, 25, 1], ["streamer", .93, .065, .1, -30, 1], ["butterfly", .84, .6, .1, 14, 1], ["daisy", .07, .875, .16, -8, 1, 1], ["ladybug", .93, .9, .1, 8, 1, 1]], rim: "#fff0a0", title: "#ffffff", stroke: "#12402a", vig: "0,30,70" },
};

const rr = (g, x, y, w, h, r) => { r = Math.min(r, w / 2, h / 2); g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); };
const seeded = (seed) => { let s = seed >>> 0 || 1; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); };
// A soft shape without ctx.filter (older Safari lacks it): draw it far off-canvas and let its shadow land in view.
const soft = (g, color, blur, draw) => { g.save(); g.shadowColor = color; g.shadowBlur = blur; g.shadowOffsetX = 20000; g.translate(-20000, 0); g.fillStyle = "#000"; draw(); g.restore(); };
let noiseTile = null;
function grain() {
  if (noiseTile) return noiseTile;
  const c = document.createElement("canvas"); c.width = c.height = 128; const x = c.getContext("2d"), id = x.createImageData(128, 128), r = seeded(99);
  for (let i = 0; i < id.data.length; i += 4) { const v = r() * 255; id.data[i] = id.data[i + 1] = id.data[i + 2] = v; id.data[i + 3] = 255; }
  x.putImageData(id, 0, 0); return (noiseTile = c);
}
const tints = new Map();
function tinted(img, color) {
  if (!color) return img; const key = img.src + color; if (tints.has(key)) return tints.get(key);
  const c = document.createElement("canvas"); c.width = img.width; c.height = img.height; const x = c.getContext("2d"); x.drawImage(img, 0, 0); x.globalCompositeOperation = "source-atop"; x.fillStyle = color; x.fillRect(0, 0, c.width, c.height); tints.set(key, c); return c;
}
const rgba = (c, a) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;

export function scene(g, c) {
  const { W, H, t, a, o, story } = c, th = THEMES[t.scene] || THEMES.sunrise, R = seeded(t.scene === "night" ? 31 : t.scene === "weekend" ? 17 : 7);
  const hz = H * (story ? 0.66 : 0.66), u = Math.min(W, H);
  // sky
  let gr = g.createLinearGradient(0, 0, 0, hz + u * 0.05); gr.addColorStop(0, th.sky[0]); gr.addColorStop(0.55, th.sky[1]); gr.addColorStop(1, th.sky[2]); g.fillStyle = gr; g.fillRect(0, 0, W, H);
  const ws = story ? W * 0.9 : W * 0.54, wx = (W - ws) / 2, wy = story ? H * 0.355 : H * 0.305, cx = W / 2, cy = H * th.glowY + (story ? H * 0.06 : 0);
  // stars and moon
  if (th.stars) for (let i = 0; i < (story ? 110 : 70); i++) { const x = R() * W, y = R() * hz * 0.85, r = u * (0.0015 + R() * 0.0035); g.fillStyle = `rgba(255,250,225,${0.35 + R() * 0.6})`; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); if (R() > 0.82) { g.fillRect(x - r * 3, y - r * 0.4, r * 6, r * 0.8); g.fillRect(x - r * 0.4, y - r * 3, r * 0.8, r * 6); } }
  // glow and rays behind the character
  g.save(); g.globalCompositeOperation = "lighter";
  for (const [r, al] of [[u * 0.62, 0.3], [u * 0.38, 0.42], [u * 0.2, 0.55]]) { const rg = g.createRadialGradient(cx, cy, 0, cx, cy, r); rg.addColorStop(0, rgba(th.glow, al)); rg.addColorStop(1, rgba(th.glow, 0)); g.fillStyle = rg; g.fillRect(0, 0, W, H); }
  if (th.rays) for (let i = 0; i < 9; i++) { const an = -Math.PI * 0.95 + i * ((Math.PI * 0.9) / 8), w = 0.05 + R() * 0.04; g.save(); g.translate(cx, cy); g.rotate(an + Math.PI / 2); const lg = g.createLinearGradient(0, 0, 0, -H); lg.addColorStop(0, "rgba(255,238,175,.22)"); lg.addColorStop(1, "rgba(255,238,175,0)"); g.fillStyle = lg; g.beginPath(); g.moveTo(0, 0); g.lineTo(-H * w, -H); g.lineTo(H * w, -H); g.fill(); g.restore(); }
  g.restore();
  if (th.moon && a.art && a.art.props.moon) { const mo = a.art.props.moon, mw = u * 0.1, mh = mw * (mo.height / mo.width), mx = W * 0.88, my = H * (story ? 0.2 : 0.07); g.save(); g.shadowColor = "rgba(210,205,255,.85)"; g.shadowBlur = mw * 0.5; g.drawImage(mo, mx - mw / 2, my - mh / 2, mw, mh); g.restore(); }
  else if (th.moon) {
    const mr = u * 0.055, mx = W * (story ? 0.86 : 0.85), my = H * (story ? 0.2 : 0.085), m = document.createElement("canvas"); m.width = m.height = Math.ceil(mr * 3); const mg = m.getContext("2d"), q = m.width / 2;
    mg.fillStyle = "#fff6d6"; mg.beginPath(); mg.arc(q, q, mr, 0, 7); mg.fill(); mg.globalCompositeOperation = "destination-out"; mg.beginPath(); mg.arc(q + mr * 0.42, q - mr * 0.12, mr * 0.88, 0, 7); mg.fill();
    g.save(); g.shadowColor = "rgba(210,205,255,.85)"; g.shadowBlur = mr * 1.2; g.drawImage(m, mx - q, my - q); g.restore();
  }
  // title behind the character
  if (t.title) {
    g.letterSpacing = `${W * 0.006}px`;
    const maxW = W * 0.88, wrapped = wrap(g, t.title, (z) => `${z}px ${DISPLAY}`, W * (story ? 0.15 : 0.118), maxW, story ? 2 : 1), ty = H * (story ? 0.105 : 0.2), lh = wrapped.s * 1.05, z = wrapped.s;
    g.font = `${z}px ${DISPLAY}`; g.textAlign = "center"; g.textBaseline = "middle"; g.lineJoin = "round"; g.miterLimit = 2;
    wrapped.lines.forEach((ln, i) => {
      const y = ty + (i - (wrapped.lines.length - 1) / 2) * lh;
      g.save(); g.shadowColor = "rgba(0,0,0,.3)"; g.shadowBlur = z * 0.14; g.shadowOffsetY = z * 0.1;
      g.lineWidth = z * 0.15; g.strokeStyle = th.stroke; g.fillStyle = th.stroke; g.strokeText(ln, cx, y + z * 0.07); g.fillText(ln, cx, y + z * 0.07); g.restore();   // hard extrusion under the letters
      g.lineWidth = z * 0.15; g.strokeStyle = th.stroke; g.strokeText(ln, cx, y);
      g.fillStyle = th.title; g.fillText(ln, cx, y);
      g.save(); g.beginPath(); g.rect(0, y - z * 0.6, W, z * 0.62); g.clip(); g.globalAlpha = 0.28; g.fillStyle = "#ffffff"; g.fillText(ln, cx, y - z * 0.035); g.restore();   // soft top highlight
    });
    g.letterSpacing = "0px";
  }
  // hills with haze between them
  const hill = (y, amp, f, [c1, c2], ph) => { g.beginPath(); g.moveTo(0, H); for (let x = 0; x <= W + 8; x += 8) g.lineTo(x, y + Math.sin((x / W) * f + ph) * amp + Math.sin((x / W) * f * 2.3 + ph * 2) * amp * 0.35); g.lineTo(W, H); g.closePath(); const lg = g.createLinearGradient(0, y - amp, 0, H); lg.addColorStop(0, c1); lg.addColorStop(1, c2); g.fillStyle = lg; g.fill(); };
  hill(hz - u * 0.06, u * 0.03, 5, th.hills[0], 1);
  { const hg = g.createLinearGradient(0, hz - u * 0.09, 0, hz + u * 0.03); hg.addColorStop(0, `rgba(${th.haze},0)`); hg.addColorStop(1, `rgba(${th.haze},.38)`); g.fillStyle = hg; g.fillRect(0, hz - u * 0.09, W, u * 0.12); }
  hill(hz, u * 0.035, 4, th.hills[1], 3);
  hill(hz + u * 0.07, u * 0.03, 3, th.hills[2], 5);
  // back sparkle (small, sharp) before the character
  const specks = (n, blurry) => { for (let i = 0; i < n; i++) { const x = R() * W, y = R() * H * 0.82, r = u * (0.004 + R() * 0.011), al = 0.35 + R() * 0.45;
    if (th.spark === "confetti") { const cols = ["#ff5a5f", "#ffd60a", "#3ac569", "#3aa0ff", "#ff8fd0"]; g.save(); g.translate(x, y); g.rotate(R() * 6.3); g.globalAlpha = blurry ? 0.5 : 0.95; g.fillStyle = cols[i % 5]; g.fillRect(-r, -r * 0.5, r * 2, r); g.restore(); }
    else if (th.spark === "fireflies") { const rg = g.createRadialGradient(x, y, 0, x, y, r * (blurry ? 5 : 3.2)); rg.addColorStop(0, `rgba(244,255,154,${al})`); rg.addColorStop(0.3, `rgba(244,255,154,${al * 0.45})`); rg.addColorStop(1, "rgba(244,255,154,0)"); g.fillStyle = rg; g.beginPath(); g.arc(x, y, r * 5, 0, 7); g.fill(); }
    else { soft(g, `rgba(255,240,180,${al})`, r * (blurry ? 3 : 1.2), () => { g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }); } } };
  specks(story ? 22 : 14, false);
  const art = a.art || {}, putProps = (fg) => { for (const [n, px, py, pw, rot, al, f, tn] of th.props || []) { if (!!f !== fg) continue; if (story && py < 0.1 && px > 0.2 && px < 0.85) continue; const im = art.props && art.props[n]; if (!im) continue; const w = u * pw, h = w * (im.height / im.width);
    g.save(); g.translate(W * px, H * py); g.rotate((rot * Math.PI) / 180); g.globalAlpha = al; g.shadowColor = "rgba(0,0,0,.25)"; g.shadowBlur = w * 0.06; g.shadowOffsetY = w * 0.03; g.drawImage(tn ? tinted(im, th.tint && th.tint.replace(/,[.\d]+\)$/, ",.3)")) : im, -w / 2, -h / 2, w, h); g.restore(); } };
  putProps(false);
  // the character: ground shadow, rim light, then the WAGO
  const cut = a.cutout;
  soft(g, "rgba(8,30,16,.55)", ws * 0.03, () => { g.beginPath(); g.ellipse(cx, wy + ws * 0.965, ws * 0.3, u * 0.02, 0, 0, 7); g.fill(); });
  if (cut) {
    const rim = document.createElement("canvas"); rim.width = cut.width; rim.height = cut.height; const rg2 = rim.getContext("2d"); rg2.drawImage(cut, 0, 0); rg2.globalCompositeOperation = "source-in"; rg2.fillStyle = th.rim; rg2.fillRect(0, 0, rim.width, rim.height);
    g.save(); g.shadowColor = th.rim; g.shadowBlur = ws * 0.03; g.globalAlpha = 0.95; g.drawImage(rim, wx, wy - ws * 0.012, ws, ws); g.restore();
    g.save(); g.shadowColor = "rgba(15,40,20,.5)"; g.shadowBlur = ws * 0.04; g.shadowOffsetY = ws * 0.02; g.drawImage(cut, wx, wy, ws, ws); g.restore();
    const lit = document.createElement("canvas"); lit.width = cut.width; lit.height = cut.height; const lg2 = lit.getContext("2d"); lg2.drawImage(cut, 0, 0); lg2.globalCompositeOperation = "source-in";
    const wl = lg2.createLinearGradient(0, 0, 0, lit.height); wl.addColorStop(0, rgba(th.glow, 0.5)); wl.addColorStop(0.65, rgba(th.glow, 0)); lg2.fillStyle = wl; lg2.fillRect(0, 0, lit.width, lit.height);
    g.save(); g.globalCompositeOperation = "soft-light"; g.drawImage(lit, wx, wy, ws, ws); g.restore();
  } else if (a.portrait) {
    // No clean cut-out for this WAGO's background: keep it in a frame, still standing in the scene.
    const pw = ws * 0.8, px = cx - pw / 2, py = wy + ws * 0.11;
    g.save(); g.translate(pw * 0.03, pw * 0.035); rr(g, px, py, pw, pw, pw * 0.1); g.fillStyle = "rgba(10,30,18,.45)"; g.fill(); g.restore();
    g.save(); rr(g, px, py, pw, pw, pw * 0.1); g.clip(); const s = Math.max(pw / a.portrait.width, pw / a.portrait.height); g.drawImage(a.portrait, px + (pw - a.portrait.width * s) / 2, py + (pw - a.portrait.height * s) / 2, a.portrait.width * s, a.portrait.height * s); g.restore();
    rr(g, px, py, pw, pw, pw * 0.1); g.lineWidth = Math.max(4, pw * 0.024); g.strokeStyle = INK; g.stroke();
  }
  if (art.grass) {
    const gw = W * 1.02, gh = gw * (art.grass.height / art.grass.width);
    g.save(); g.shadowColor = "rgba(0,0,0,.25)"; g.shadowBlur = u * 0.015; g.shadowOffsetY = -u * 0.006; g.drawImage(tinted(art.grass, th.tint), -W * 0.01, H - gh * 0.985, gw, gh); g.restore();
  } else {
  g.save(); if ("filter" in g) g.filter = `blur(${u * 0.0032}px)`;
  const nb = story ? 230 : 150;
  for (let i = 0; i < nb; i++) { const x = R() * W, h = u * (0.05 + R() * 0.09), b = u * 0.01, lean = (R() - 0.5) * u * 0.04, base = H + 4; g.fillStyle = th.blades[i % 3]; g.beginPath(); g.moveTo(x - b, base); g.quadraticCurveTo(x + lean * 0.3, base - h * 0.6, x + lean, base - h); g.quadraticCurveTo(x + lean * 0.5 + b, base - h * 0.5, x + b, base); g.fill(); }
  g.restore();
  }
  putProps(true);
  specks(story ? 10 : 7, true);
  // subtitle ribbon and nameplate
  const nameplateY = H * (story ? 0.9 : 0.875), subY = H * (story ? 0.27 : 0.325);
  if (t.subtitle) {
    const rb = art.ribbon; const sz0 = u * 0.05;
    if (rb) {
      const CAP = 370, BODY_H = 175, TC = 0.51, k = (u * 0.13) / rb.height, capW = CAP * k, sub = t.subtitle;
      let sz = BODY_H * k * 0.5; g.font = `${sz}px ${DISPLAY}`; while (g.measureText(sub).width + capW * 2 + sz * 1.2 > W * 0.94 && sz > 10) { sz *= 0.94; g.font = `${sz}px ${DISPLAY}`; }
      const total = g.measureText(sub).width + capW * 2 + sz * 1.2, ph = rb.height * k, dx = cx - total / 2, dy = subY - ph * TC, mid = rb.width - CAP * 2;
      const off = document.createElement("canvas"); off.width = Math.ceil(total); off.height = Math.ceil(ph); const og = off.getContext("2d");
      og.drawImage(rb, 0, 0, CAP + 1, rb.height, 0, 0, capW + 1, ph); og.drawImage(rb, CAP, 0, mid, rb.height, capW, 0, total - capW * 2, ph); og.drawImage(rb, rb.width - CAP - 1, 0, CAP + 1, rb.height, total - capW - 1, 0, capW + 1, ph);
      g.save(); g.shadowColor = "rgba(0,0,0,.3)"; g.shadowBlur = sz * 0.4; g.shadowOffsetY = sz * 0.18; g.drawImage(off, dx, dy); g.restore();
      g.font = `${sz}px ${DISPLAY}`; g.letterSpacing = `${sz * 0.04}px`; g.textAlign = "center"; g.textBaseline = "middle"; g.fillStyle = INK; g.fillText(sub, cx, subY + sz * 0.03); g.letterSpacing = "0px";
    } else {
    g.font = `${sz0}px ${DISPLAY}`; g.textAlign = "center"; g.textBaseline = "middle"; g.lineJoin = "round"; g.lineWidth = sz0 * 0.2; g.strokeStyle = th.stroke; g.fillStyle = th.title;
    g.save(); g.shadowColor = "rgba(0,0,0,.3)"; g.shadowBlur = sz0 * 0.2; g.strokeText(t.subtitle, cx, subY); g.restore(); g.fillText(t.subtitle, cx, subY);
    }
  }
  const text = [o.showName && o.nickname ? o.nickname : "", o.showNumber && o.number ? `WAGO #${o.number}` : ""].filter(Boolean).join("  \u00b7  ");
  if (text) {
    const pl = art.plate && art.plate[th.plate];
    if (pl) {
      // Painted plate: left cap + stretchy middle + right cap, so any nickname fits without squashing the art.
      const CAP = 345, CREAM_H = 200, TEXT_C = 0.604, k = (u * 0.135) / pl.height, capW = CAP * k;
      let s = CREAM_H * k * 0.46; g.letterSpacing = `${s * 0.04}px`; g.font = `${s}px ${DISPLAY}`; const maxTotal = W * 0.94;
      while (g.measureText(text).width + capW * 2 + s * 1.4 > maxTotal && s > 10) { s *= 0.94; g.font = `${s}px ${DISPLAY}`; g.letterSpacing = `${s * 0.04}px`; }
      const tw = g.measureText(text).width, total = tw + capW * 2 + s * 1.4, ph = pl.height * k, dx = cx - total / 2, dy = nameplateY - ph * TEXT_C;
      const mid = pl.width - CAP * 2, off = document.createElement("canvas"); off.width = Math.ceil(total); off.height = Math.ceil(ph); const og = off.getContext("2d");
      og.drawImage(pl, 0, 0, CAP + 1, pl.height, 0, 0, capW + 1, ph); og.drawImage(pl, CAP, 0, mid, pl.height, capW, 0, total - capW * 2, ph); og.drawImage(pl, pl.width - CAP - 1, 0, CAP + 1, pl.height, total - capW - 1, 0, capW + 1, ph);
      g.save(); g.shadowColor = "rgba(0,0,0,.3)"; g.shadowBlur = s * 0.5; g.shadowOffsetY = s * 0.22; g.drawImage(off, dx, dy); g.restore();
      g.fillStyle = INK; g.textAlign = "center"; g.textBaseline = "middle"; g.font = `${s}px ${DISPLAY}`; g.fillText(text, cx, nameplateY + s * 0.04); g.letterSpacing = "0px";
    } else {
    let s = u * 0.036; g.font = `800 ${s}px ${BODY}`; while (g.measureText(text).width > W * 0.8 && s > 10) { s *= 0.94; g.font = `800 ${s}px ${BODY}`; }
    const w = g.measureText(text).width + s * 1.6, h = s * 1.9;
    g.save(); g.shadowColor = "rgba(0,0,0,.25)"; g.shadowBlur = s * 0.5; g.shadowOffsetY = s * 0.2; rr(g, cx - w / 2, nameplateY - h / 2, w, h, h / 2); g.fillStyle = CREAM; g.fill(); g.restore();
    rr(g, cx - w / 2, nameplateY - h / 2, w, h, h / 2); g.lineWidth = Math.max(3, W * 0.004); g.strokeStyle = INK; g.stroke();
    g.fillStyle = INK; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(text, cx, nameplateY + s * 0.04);
    }
  }
  // vignette and film grain tie the layers together
  const vg = g.createRadialGradient(cx, H * 0.5, u * 0.35, cx, H * 0.5, Math.max(W, H) * 0.78); vg.addColorStop(0, `rgba(${th.vig},0)`); vg.addColorStop(1, `rgba(${th.vig},.34)`); g.fillStyle = vg; g.fillRect(0, 0, W, H);
  g.save(); g.globalAlpha = 0.07; g.globalCompositeOperation = "overlay"; g.fillStyle = g.createPattern(grain(), "repeat"); g.fillRect(0, 0, W, H); g.restore();
}
