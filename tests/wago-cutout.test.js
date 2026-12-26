// Run with: node --test tests/wago-cutout.test.js
const { test } = require("node:test");
const assert = require("node:assert/strict");
const load = () => import("../wago/js/studio/cutout.js");

// A flat-colour square with a black-outlined disc; the disc's inside has the SAME colour as the background.
function art(w, h, bg, { corners } = {}) {
  const d = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = (y * w + x) * 4, r = Math.hypot(x - w / 2, y - h / 2); let c = bg;
    if (r < w * 0.3) c = [0, 0, 0]; if (r < w * 0.26) c = bg;
    if (corners && x < 6 && y < 6) c = corners;
    d[i] = c[0]; d[i + 1] = c[1]; d[i + 2] = c[2]; d[i + 3] = 255;
  }
  return d;
}
const alpha = (d, w, x, y) => d[(y * w + x) * 4 + 3];

test("cutout: clears the outside, keeps the outline, keeps an inside that matches the background", async () => {
  const { cutoutData } = await load(), w = 100, h = 100, r = cutoutData(art(w, h, [232, 117, 0]), w, h);
  assert.ok(r);
  assert.equal(alpha(r.data, w, 2, 2), 0);
  assert.equal(alpha(r.data, w, 50, 50), 255);        // inside the outline, same colour as the background, still opaque
  assert.equal(alpha(r.data, w, 50, 21), 255);        // on the outline (r = 29)
});

test("cutout: dark grey backgrounds keep a solid black outline", async () => {
  const { cutoutData } = await load(), w = 100, h = 100, r = cutoutData(art(w, h, [71, 71, 71]), w, h);
  assert.ok(r); assert.equal(alpha(r.data, w, 50, 21), 255);
});

test("cutout: refuses non-flat backgrounds and junk input", async () => {
  const { cutoutData } = await load(), w = 100, h = 100;
  assert.equal(cutoutData(art(w, h, [232, 117, 0], { corners: [20, 20, 200] }), w, h), null);
  assert.equal(cutoutData(null, w, h), null);
  assert.equal(cutoutData(new Uint8ClampedArray(10), w, h), null);
  const flat = new Uint8ClampedArray(w * h * 4).fill(120); assert.equal(cutoutData(flat, w, h), null); // all background: nothing to keep
});
