// Run with: node --test tests/wago-studio.test.js
const { test } = require("node:test");
const assert = require("node:assert/strict");
const T = require("../lib/wago/studio");
const A = require("../lib/wago/admin");

function fakeDb(seed = {}) {
  const t = { studio_templates: [], audit_log: [], admins: [], characters: [], ...seed };
  const match = (row, f) => Object.entries(f).every(([k, v]) => v.startsWith("eq.") ? String(row[k]) === v.slice(3) : true);
  return {
    t, eq: (v) => "eq." + v,
    async select(tb, f = {}, { limit } = {}) { const r = t[tb].filter((x) => match(x, f)).map((x) => ({ ...x })); return limit ? r.slice(0, limit) : r; },
    async insert(tb, rows) { rows.forEach((r) => t[tb].push({ ...r })); return rows; },
    async patch(tb, f, body) { const hit = t[tb].filter((r) => match(r, f)); hit.forEach((r) => Object.assign(r, body)); return hit; },
  };
}
const good = { slug: "sunny-day", name: "Sunny Day", category: "good_morning", size: "square", status: "active",
  spec: { bg: { from: "#ffd9a0", to: "#f9a65a", angle: 180, pattern: "rays" }, decor: ["sun", "hills"], shape: "circle", title: "HELLO", titleColor: "#fbf1cf", subtitle: "Hi there", subColor: "#fbf1cf", frame: "#10301f", stamps: false } };
// tiny valid files: the first bytes are what the server checks
const png = "data:image/png;base64," + Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47]), Buffer.alloc(50)]).toString("base64");
const webp = "data:image/webp;base64," + Buffer.concat([Buffer.from("RIFF"), Buffer.alloc(4), Buffer.from("WEBP"), Buffer.alloc(20)]).toString("base64");

test("template: validation keeps only known, safe values", () => {
  const v = T.validateTemplate(good);
  assert.equal(v.slug, "sunny-day"); assert.deepEqual(v.spec.decor, ["sun", "hills"]);
  assert.throws(() => T.validateTemplate({ ...good, slug: "Bad Slug" }), /Slug/);
  assert.throws(() => T.validateTemplate({ ...good, name: "  " }), /name/);
  assert.throws(() => T.validateTemplate({ ...good, category: "nope" }), /category/);
  assert.throws(() => T.validateTemplate({ ...good, size: "huge" }), /size/);
  assert.throws(() => T.validateTemplate({ ...good, spec: { ...good.spec, decor: ["sun", "lasers"] } }), /decoration/);
  assert.throws(() => T.validateTemplate({ ...good, spec: { ...good.spec, decor: ["sun", "moon", "stars", "clouds", "hills", "grass", "confetti", "flowers", "hearts"] } }), /8/);
  assert.throws(() => T.validateTemplate({ ...good, spec: { ...good.spec, bg: { ...good.spec.bg, from: "red" } } }), /color/);
  assert.throws(() => T.validateTemplate({ ...good, spec: { ...good.spec, shape: "star" } }), /shape/);
  const dirty = T.validateTemplate({ ...good, spec: { ...good.spec, title: "<b>Hi</b>\u0000", evil: "x" } });
  assert.equal(dirty.spec.title, "bHi/b"); assert.equal(dirty.spec.evil, undefined);
});

test("art: must really be png, webp or jpeg, and small", () => {
  assert.equal(T.checkArt(png, "Art").mime, "image/png"); assert.equal(T.checkArt(webp, "Art").mime, "image/webp");
  assert.throws(() => T.checkArt("data:image/png;base64," + Buffer.from("<svg onload=alert(1)>").toString("base64"), "Art"), /real PNG/);
  assert.throws(() => T.checkArt("data:image/svg+xml;base64,AAAA", "Art"), /PNG, WebP or JPEG/);
  assert.throws(() => T.checkArt("https://evil.example/x.png", "Art"), /PNG, WebP or JPEG/);
  const big = "data:image/png;base64," + Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47]), Buffer.alloc(401 * 1024)]).toString("base64");
  assert.throws(() => T.checkArt(big, "Art"), /400 KB/);
});

test("save: creates then updates, audits, never duplicates; art can be kept, replaced or removed", async () => {
  const db = fakeDb();
  assert.equal((await T.saveTemplate(db, "ADMIN", { ...good, bgArt: png })).created, true);
  assert.equal((await T.saveTemplate(db, "ADMIN", { ...good, name: "Sunny Day 2" })).created, false); // art undefined: kept
  assert.equal(db.t.studio_templates.length, 1); assert.equal(db.t.studio_templates[0].name, "Sunny Day 2"); assert.ok(db.t.studio_templates[0].bg_b64);
  await T.saveTemplate(db, "ADMIN", { ...good, overlayArt: webp }); assert.equal(db.t.studio_templates[0].overlay_mime, "image/webp");
  await T.saveTemplate(db, "ADMIN", { ...good, bgArt: null }); assert.equal(db.t.studio_templates[0].bg_b64, null);
  assert.deepEqual(db.t.audit_log.map((a) => a.action), ["studio.template.created", "studio.template.updated", "studio.template.updated", "studio.template.updated"]);
});

test("holders only see active templates, and art links never carry the image itself", async () => {
  const db = fakeDb();
  await T.saveTemplate(db, "A", { ...good, bgArt: png });
  await T.saveTemplate(db, "A", { ...good, slug: "draft-one", name: "Draft", status: "draft" });
  const mine = await T.listActive(db); assert.deepEqual(mine.templates.map((x) => x.slug), ["sunny-day"]);
  assert.match(mine.templates[0].bgArt, /^\/api\/wago\/template-art\?slug=sunny-day&role=bg/); assert.equal(mine.templates[0].overlayArt, null);
  assert.equal((await T.listAdmin(db)).templates.length, 2);
  assert.ok(await T.artFor(db, "sunny-day", "bg")); assert.equal(await T.artFor(db, "draft-one", "bg"), null); assert.equal(await T.artFor(db, "../x", "bg"), null); assert.equal(await T.artFor(db, "sunny-day", "nope"), null);
});

test("admin: only admins manage templates; moderators and strangers are refused", async () => {
  const db = fakeDb({ admins: [{ wallet: "ADM", role: "admin" }, { wallet: "MOD", role: "moderator" }] });
  assert.equal((await A.runAdmin(db, "ADM", { action: "templates.save", template: good })).created, true);
  assert.equal((await A.runAdmin(db, "ADM", { action: "templates.list" })).templates.length, 1);
  await assert.rejects(A.runAdmin(db, "MOD", { action: "templates.save", template: good }), /Not allowed/);
  await assert.rejects(A.runAdmin(db, "NOBODY", { action: "templates.list" }), /Not allowed/);
});

const pub = async () => [{ address: "93.184.216.34" }];
test("proxy: only public https addresses", async () => {
  for (const bad of ["http://example.com/a.png", "https://localhost/a.png", "https://10.0.0.5/a.png", "https://192.168.1.1/a.png", "https://169.254.169.254/latest", "https://[::1]/a.png", "https://x.internal/a", "https://user:pw@example.com/a.png", "https://example.com:8443/a.png", "not a url", "file:///etc/passwd"])
    await assert.rejects(T.assertPublicUrl(bad, pub), /Bad image address/, bad);
  await assert.rejects(T.assertPublicUrl("https://sneaky.example/a.png", async () => [{ address: "127.0.0.1" }]), /Bad image address/); // DNS that points inside
  assert.ok(await T.assertPublicUrl("https://arweave.net/abc", pub));
});

const resp = (status, headers, body = Buffer.alloc(10)) => ({ status, ok: status < 300, headers: { get: (k) => headers[k.toLowerCase()] || null }, arrayBuffer: async () => body });
test("proxy: serves images, refuses non-images, big files, and redirects that lead inside", async () => {
  const ok = await T.fetchPortrait("https://img.example/a.png", { resolve: pub, fetchImpl: async () => resp(200, { "content-type": "image/png" }) });
  assert.equal(ok.type, "image/png");
  await assert.rejects(T.fetchPortrait("https://img.example/a", { resolve: pub, fetchImpl: async () => resp(200, { "content-type": "text/html" }) }), /isn't an image/);
  await assert.rejects(T.fetchPortrait("https://img.example/a", { resolve: pub, max: 5, fetchImpl: async () => resp(200, { "content-type": "image/png" }, Buffer.alloc(10)) }), /too large/);
  let n = 0;
  await assert.rejects(T.fetchPortrait("https://img.example/a", { resolve: pub, fetchImpl: async () => { n++; return resp(302, { location: "https://169.254.169.254/x" }); } }), /Bad image address/);
  assert.equal(n, 1);
  const hops = []; const r = await T.fetchPortrait("https://img.example/a", { resolve: pub, fetchImpl: async (u) => { hops.push(u); return hops.length < 2 ? resp(301, { location: "/b.png" }) : resp(200, { "content-type": "image/webp" }); } });
  assert.equal(r.type, "image/webp"); assert.deepEqual(hops, ["https://img.example/a", "https://img.example/b.png"]);
  await assert.rejects(T.fetchPortrait("https://img.example/a", { resolve: pub, fetchImpl: async () => resp(301, { location: "https://img.example/a" }) }), /redirects/);
  const gw = []; await T.fetchPortrait("ipfs://Qm123/1.png", { resolve: pub, gateway: "https://gw.example/ipfs/", fetchImpl: async (u) => { gw.push(u); return resp(200, { "content-type": "image/png" }); } });
  assert.equal(gw[0], "https://gw.example/ipfs/Qm123/1.png");
});

test("every built-in template is valid for the server, so copying one in the admin always saves", async () => {
  const { BUILTIN, CATEGORIES } = await import("../wago/js/studio/templates.js");
  assert.ok(BUILTIN.length >= 24);
  assert.equal(new Set(BUILTIN.map((t) => t.slug)).size, BUILTIN.length, "slugs are unique");
  for (const t of BUILTIN) assert.doesNotThrow(() => T.validateTemplate({ ...t, status: "draft" }), t.slug);
  const client = CATEGORIES.map((c) => c[0]);
  assert.ok(client.every((k) => T.CATEGORIES.includes(k)), "the server accepts every category the Studio lists");
  assert.deepEqual(T.CATEGORIES.filter((k) => !client.includes(k)).sort(), ["achievement_card", "passport_card"], "the only extra server categories are the two retired ones, kept for older templates");
  for (const cat of client) assert.ok(BUILTIN.some((t) => t.category === cat), `a template for ${cat}`);
  assert.ok(["square", "banner", "story"].every((s) => BUILTIN.some((t) => t.size === s)));
});

test("layouts: a template may pick a known layout, and unknown ones are refused", () => {
  const base = { slug: "card-test", name: "Card", category: "achievement_card", size: "square", status: "draft", spec: { bg: { from: "#112233", to: "#223344" }, decor: ["bokeh"], layout: "card" } };
  assert.equal(T.validateTemplate(base).spec.layout, "card");
  assert.equal(T.validateTemplate({ ...base, spec: { ...base.spec, layout: undefined } }).spec.layout, "standard");
  assert.throws(() => T.validateTemplate({ ...base, spec: { ...base.spec, layout: "evil" } }), /Unknown layout/);
});

test("overlay art: only the built-in set is accepted", () => {
  const base = { slug: "fx-test", name: "Fx", category: "weekend", size: "square", status: "draft", spec: { bg: { from: "#112233", to: "#223344" }, fx: ["grass", "grass", "leaf"] } };
  assert.deepEqual(T.validateTemplate(base).spec.fx, ["grass", "leaf"]);
  assert.deepEqual(T.validateTemplate({ ...base, spec: { ...base.spec, fx: undefined } }).spec.fx, []);
  assert.throws(() => T.validateTemplate({ ...base, spec: { ...base.spec, fx: ["../x"] } }), /Unknown overlay art/);
});
