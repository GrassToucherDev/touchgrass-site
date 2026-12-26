// Studio decorations. Flat shapes with the brand's ink outline, drawn behind the portrait. Pure canvas, no network.
// Randomness is seeded, so a template looks identical every time it is rendered.
export const INK = "#10301f";
function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

function sparkle(g, x, y, r, fill, lw) {
  g.beginPath();
  for (let i = 0; i < 8; i++) { const a = (Math.PI / 4) * i - Math.PI / 2, rr = i % 2 ? r * 0.28 : r; g[i ? "lineTo" : "moveTo"](x + rr * Math.cos(a), y + rr * Math.sin(a)); }
  g.closePath(); g.fillStyle = fill; g.fill(); if (lw) { g.lineWidth = lw; g.strokeStyle = INK; g.lineJoin = "round"; g.stroke(); }
}
function heart(g, x, y, s, fill, lw) {
  g.beginPath(); g.moveTo(x, y + s * 0.35);
  g.bezierCurveTo(x - s * 0.9, y - s * 0.2, x - s * 0.5, y - s * 0.9, x, y - s * 0.4);
  g.bezierCurveTo(x + s * 0.5, y - s * 0.9, x + s * 0.9, y - s * 0.2, x, y + s * 0.35); g.closePath();
  g.fillStyle = fill; g.fill(); g.lineWidth = lw; g.strokeStyle = INK; g.lineJoin = "round"; g.stroke();
}
function cloud(g, x, y, s, lw) {
  g.beginPath(); g.arc(x - s * 0.55, y, s * 0.4, Math.PI * 0.5, Math.PI * 1.5); g.arc(x - s * 0.15, y - s * 0.3, s * 0.45, Math.PI, Math.PI * 1.95);
  g.arc(x + s * 0.4, y - s * 0.12, s * 0.38, Math.PI * 1.2, Math.PI * 0.5); g.closePath();
  g.fillStyle = "#ffffff"; g.fill(); g.lineWidth = lw; g.strokeStyle = INK; g.lineJoin = "round"; g.stroke();
}
function leaf(g, x, y, s, rot, fill, lw) {
  g.save(); g.translate(x, y); g.rotate(rot); g.beginPath(); g.moveTo(0, -s);
  g.bezierCurveTo(s * 0.8, -s * 0.5, s * 0.8, s * 0.5, 0, s); g.bezierCurveTo(-s * 0.8, s * 0.5, -s * 0.8, -s * 0.5, 0, -s); g.closePath();
  g.fillStyle = fill; g.fill(); g.lineWidth = lw; g.strokeStyle = INK; g.lineJoin = "round"; g.stroke();
  g.beginPath(); g.moveTo(0, -s * 0.8); g.lineTo(0, s * 0.8); g.lineWidth = lw * 0.6; g.stroke(); g.restore();
}
function flower(g, x, y, s, petal, lw) {
  for (let i = 0; i < 5; i++) { const a = (Math.PI * 2 * i) / 5 - Math.PI / 2; g.beginPath(); g.arc(x + s * 0.5 * Math.cos(a), y + s * 0.5 * Math.sin(a), s * 0.4, 0, 7); g.fillStyle = petal; g.fill(); g.lineWidth = lw; g.strokeStyle = INK; g.stroke(); }
  g.beginPath(); g.arc(x, y, s * 0.32, 0, 7); g.fillStyle = "#ffd60a"; g.fill(); g.lineWidth = lw; g.stroke();
}

// c = { W, H, u (unit = a hundredth of the shorter side... see engine), p: portrait {cx,cy,w}, anchor }
export function drawDecor(g, kind, c) {
  const { W, H } = c, m = Math.min(W, H), lw = Math.max(2, m * 0.004), r = rng(kind.split("").reduce((a, ch) => a * 31 + ch.charCodeAt(0), 7));
  const wide = W / H > 2; // banner
  if (kind === "sun") {
    const R = c.p.w * W * 0.6, x = c.p.cx * W, y = c.p.cy * H;
    for (let i = 0; i < 14; i++) {
      const a = (Math.PI * 2 * i) / 14, a2 = a + Math.PI / 14;
      g.beginPath(); g.moveTo(x + R * 1.02 * Math.cos(a - 0.1), y + R * 1.02 * Math.sin(a - 0.1)); g.lineTo(x + R * 1.42 * Math.cos(a2), y + R * 1.42 * Math.sin(a2)); g.lineTo(x + R * 1.02 * Math.cos(a + 0.1 + Math.PI / 7 - 0.2), y + R * 1.02 * Math.sin(a + 0.1 + Math.PI / 7 - 0.2)); g.closePath();
      g.fillStyle = "#ffb627"; g.fill(); g.lineWidth = lw; g.strokeStyle = INK; g.lineJoin = "round"; g.stroke();
    }
    g.beginPath(); g.arc(x, y, R, 0, 7); g.fillStyle = "#ffd60a"; g.fill(); g.lineWidth = lw * 1.2; g.stroke();
  } else if (kind === "moon") {
    const tall = H > W * 1.2, R = m * (wide ? 0.15 : 0.075), x = W * (wide ? 0.66 : tall ? 0.82 : 0.87), y = H * (wide ? 0.24 : tall ? 0.14 : 0.27);
    g.beginPath(); g.arc(x, y, R, 0, Math.PI * 2); g.arc(x + R * 0.45, y - R * 0.2, R * 0.85, 0, Math.PI * 2, true); g.fillStyle = "#fff1b8"; g.fill("evenodd");
    g.beginPath(); g.arc(x, y, R, Math.PI * 0.62, Math.PI * 1.55); g.lineWidth = lw; g.strokeStyle = INK; g.stroke();
  } else if (kind === "stars") {
    for (let i = 0; i < (wide ? 22 : 26); i++) sparkle(g, r() * W, r() * H * 0.92, m * (0.008 + r() * 0.016), i % 5 ? "#fff1b8" : "#ffffff", 0);
  } else if (kind === "sparkles") {
    for (let i = 0; i < (wide ? 8 : 12); i++) sparkle(g, W * (0.05 + r() * 0.9), H * (0.05 + r() * 0.9), m * (0.018 + r() * 0.02), "#ffd60a", lw);
  } else if (kind === "clouds") {
    const spots = wide ? [[0.08, 0.3, 0.12], [0.58, 0.18, 0.1]] : [[0.18, 0.2, 0.11], [0.82, 0.3, 0.09], [0.55, 0.1, 0.08]];
    for (const [x, y, s] of spots) cloud(g, x * W, y * H, s * m, lw);
  } else if (kind === "hills") {
    const top = H * (wide ? 0.74 : 0.78);
    for (const [col, off, amp] of [["#4a9d3f", 0, 0.05], ["#2f7d3a", 0.06, 0.04]]) {
      g.beginPath(); g.moveTo(0, H); g.lineTo(0, top + H * off);
      for (let x = 0; x <= W; x += W / 40) g.lineTo(x, top + H * off + Math.sin((x / W) * Math.PI * (2 + off * 10) + off * 20) * H * amp);
      g.lineTo(W, H); g.closePath(); g.fillStyle = col; g.fill(); g.lineWidth = lw; g.strokeStyle = INK; g.stroke();
    }
  } else if (kind === "grass") {
    const n = Math.round(W / (m * 0.028)), base = H, hgt = m * 0.07;
    g.fillStyle = "#2f7d3a"; g.fillRect(0, H - hgt * 0.55, W, hgt * 0.55);
    for (let i = 0; i <= n; i++) {
      const x = (i / n) * W, hh = hgt * (0.8 + r() * 0.6);
      g.beginPath(); g.moveTo(x - m * 0.014, base); g.lineTo(x + (r() - 0.5) * m * 0.02, base - hh); g.lineTo(x + m * 0.014, base); g.closePath();
      g.fillStyle = i % 2 ? "#7dd35a" : "#4a9d3f"; g.fill(); g.lineWidth = lw * 0.7; g.strokeStyle = INK; g.lineJoin = "round"; g.stroke();
    }
  } else if (kind === "confetti") {
    const cols = ["#ffd60a", "#ec7b1f", "#4aa3df", "#f472b6", "#7dd35a", "#e8553a"];
    for (let i = 0; i < 46; i++) {
      g.save(); g.translate(r() * W, r() * H); g.rotate(r() * 6.28); g.fillStyle = cols[i % 6]; g.fillRect(-m * 0.012, -m * 0.006, m * 0.024, m * 0.012); g.lineWidth = lw * 0.6; g.strokeStyle = INK; g.strokeRect(-m * 0.012, -m * 0.006, m * 0.024, m * 0.012); g.restore();
    }
  } else if (kind === "flowers") {
    const n = wide ? 6 : 7, cols = ["#f472b6", "#ffffff", "#ffd60a", "#e8553a", "#4aa3df"], base = H > W * 1.2 ? H * 0.915 : H; // taller canvases lift the row clear of the Touch Grass mark
    for (let i = 0; i < n; i++) flower(g, ((i + 0.5) / n) * W + (r() - 0.5) * m * 0.04, base - m * (0.03 + r() * 0.03), m * (0.034 + r() * 0.012), cols[i % 5], lw);
  } else if (kind === "hearts") {
    for (let i = 0; i < 12; i++) heart(g, W * (0.05 + r() * 0.9), H * (0.05 + r() * 0.9), m * (0.03 + r() * 0.03), i % 2 ? "#f472b6" : "#e8553a", lw);
  } else if (kind === "snow") {
    g.fillStyle = "#ffffff";
    for (let i = 0; i < 46; i++) { g.beginPath(); g.arc(r() * W, r() * H, m * (0.004 + r() * 0.008), 0, 7); g.fill(); }
  } else if (kind === "bokeh") {
    for (let i = 0; i < (wide ? 12 : 16); i++) {
      const x = r() * W, y = r() * H, rad = m * (0.03 + r() * 0.07), gr = g.createRadialGradient(x, y, 0, x, y, rad);
      gr.addColorStop(0, "rgba(255,255,255,.5)"); gr.addColorStop(0.65, "rgba(255,255,255,.2)"); gr.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = gr; g.beginPath(); g.arc(x, y, rad, 0, 7); g.fill();
    }
  } else if (kind === "leaves") {
    const cols = ["#ec7b1f", "#c2571a", "#ffb627", "#9a5b25"];
    for (let i = 0; i < 14; i++) leaf(g, W * (0.04 + r() * 0.92), H * (0.04 + r() * 0.92), m * (0.025 + r() * 0.02), r() * 6.28, cols[i % 4], lw);
  }
}
