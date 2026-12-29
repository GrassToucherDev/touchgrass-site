// Run with: node --test tests/wago-sets.test.js
const { test } = require("node:test");
const assert = require("node:assert/strict");
const SET = require("../lib/wago/sets");
const A = require("../lib/wago/admin");

let seq = 0;
function fakeDb(seed = {}) {
  const t = { sets: [], set_completions: [], audit_log: [], admins: [{ wallet: "ADM", role: "admin" }], ...seed };
  const match = (row, f) => Object.entries(f).every(([k, v]) => v.startsWith("eq.") ? String(row[k]) === v.slice(3) : true);
  return { t, eq: (v) => "eq." + v,
    async select(tb, f = {}, { limit } = {}) { const r = t[tb].filter((x) => match(x, f)).map((x) => ({ ...x })); return limit ? r.slice(0, limit) : r; },
    async insert(tb, rows) { for (const r of rows) t[tb].push({ id: `id${++seq}`, completed_at: new Date(1e12 + seq * 1000).toISOString(), ...r }); return rows; },
    async patch(tb, f, body) { const hit = t[tb].filter((r) => match(r, f)); hit.forEach((r) => Object.assign(r, body)); return hit.map((r) => ({ ...r })); },
    async remove(tb, f) { const hit = t[tb].filter((r) => match(r, f)); t[tb] = t[tb].filter((r) => !hit.includes(r)); return hit; } };
}
const ELEM = "Fire | wago | Skin | Fire\nWater | wago | Skin | Water\nEarth | wago | Skin | Earth\nAir | wago | Skin | Air";
const w = (skin) => ({ collection: "wago", traits: { Skin: skin, Hat: "Beanie" } });

test("members: parsed from lines, with clear errors", () => {
  assert.equal(SET.parseMembers(ELEM).length, 4);
  assert.deepEqual(SET.parseMembers("A | wago | Skin | Fire\nB | grass").map((m) => m.collection), ["wago", "grass_toucher"]);
  assert.throws(() => SET.parseMembers("Only one | wago | Skin | Fire"), /at least 2/);
  assert.throws(() => SET.parseMembers("A | wago | Skin | Fire\nA | wago | Skin | Air"), /both called/);
  assert.throws(() => SET.parseMembers("A | wago | Skin | Fire\nB | nope"), /collection must be/);
  assert.throws(() => SET.parseMembers("A | wago | Skin | Fire\nB | wago"), /needs a trait/);
  assert.throws(() => SET.parseMembers("A | wago | Skin | Fire\nB | grass | Skin"), /both a trait type and a value/);
  assert.throws(() => SET.parseMembers(Array.from({ length: 13 }, (_, i) => `P${i} | grass`).join("\n")), /at most 12/);
});

test("evaluate: all or nothing, case-insensitive, one NFT fills one piece", () => {
  const m = SET.parseMembers(ELEM);
  assert.equal(SET.evaluate(m, [w("fire"), w("WATER"), w("Earth"), w("Air")]).complete, true);
  const r = SET.evaluate(m, [w("Fire"), w("Water"), w("Earth")]);
  assert.equal(r.complete, false); assert.deepEqual(r.missing, ["Air"]);
  assert.equal(SET.evaluate(m, [w("Fire"), w("Fire"), w("Water"), w("Earth")]).complete, false); // duplicates don't count twice
  assert.equal(SET.evaluate(m, []).complete, false);
  assert.equal(SET.evaluate(m, null).complete, false);
});

test("evaluate: cross-collection sets, and a flexible piece can't steal a specific one", () => {
  const m = SET.parseMembers("Any Grass Toucher | grass\nAny Screen Toucher | screen\nFire WAGO | wago | Skin | Fire");
  assert.equal(SET.evaluate(m, [{ collection: "grass_toucher", traits: {} }, { collection: "screen_toucher", traits: {} }, w("Fire")]).complete, true);
  assert.equal(SET.evaluate(m, [{ collection: "grass_toucher", traits: {} }, w("Fire")]).complete, false);
  const m2 = SET.parseMembers("Any WAGO | wago | Hat | Beanie\nFire WAGO | wago | Skin | Fire");
  assert.equal(SET.evaluate(m2, [w("Fire"), w("Water")]).complete, true);   // Fire fills "Fire", Water fills "Any" (needs matching)
  assert.equal(SET.evaluate(m2, [w("Fire")]).complete, false);
});

test("admin: sets are admin-only; save, list and update", async () => {
  const db = fakeDb();
  await assert.rejects(A.runAdmin(db, "NOBODY", { action: "sets.list" }), /Not allowed/);
  await assert.rejects(SET.saveSet(db, "ADM", { title: " ", members: ELEM }), /name/);
  const r = await SET.saveSet(db, "ADM", { title: "Elemental", description: "All four skins.", members: ELEM });
  assert.equal(r.created, true); assert.equal(r.slug, "elemental");
  await assert.rejects(SET.saveSet(db, "ADM", { title: "Elemental", members: ELEM }), /already exists/);
  let l = (await A.runAdmin(db, "ADM", { action: "sets.list" })).sets; assert.equal(l[0].status, "draft"); assert.equal(l[0].members.length, 4);
  await SET.saveSet(db, "ADM", { id: l[0].id, title: "Elemental", members: ELEM, status: "active" });
  l = (await SET.listSets(db)).sets; assert.equal(l[0].status, "active");
  assert.ok(db.t.audit_log.some((a) => a.action === "set.created"));
});

test("reconcile: completes, keeps its original date, and removes the badge when a piece is sold", async () => {
  const db = fakeDb(); await SET.saveSet(db, "ADM", { title: "Elemental", members: ELEM, status: "active" });
  await SET.saveSet(db, "ADM", { title: "Draft set", members: ELEM });
  const all = [w("Fire"), w("Water"), w("Earth"), w("Air")];
  let r = await SET.reconcile(db, "ALICE", all); assert.equal(r.length, 1); assert.equal(r[0].complete, true); // draft sets are ignored
  const first = db.t.set_completions[0].completed_at;
  await SET.reconcile(db, "ALICE", all); assert.equal(db.t.set_completions.length, 1); assert.equal(db.t.set_completions[0].completed_at, first);
  r = await SET.reconcile(db, "ALICE", all.slice(0, 3)); assert.equal(r[0].complete, false); assert.deepEqual(r[0].missing, ["Air"]); assert.equal(db.t.set_completions.length, 0);
  await SET.reconcile(db, "ALICE", all); assert.notEqual(db.t.set_completions[0].completed_at, first); // completing again starts a new date
});

test("board order: earliest completion first, counts match", async () => {
  const db = fakeDb(); await SET.saveSet(db, "ADM", { title: "Elemental", members: ELEM, status: "active" });
  const all = [w("Fire"), w("Water"), w("Earth"), w("Air")];
  await SET.reconcile(db, "BOB", all); await SET.reconcile(db, "ALICE", all); await SET.reconcile(db, "CY", all.slice(1));
  const id = db.t.sets[0].id, b = await SET.completionsFor(db, id);
  assert.equal(b.count, 2); assert.deepEqual(b.entries.map((e) => e.wallet), ["BOB", "ALICE"]);
  assert.equal((await SET.listSets(db)).sets[0].complete, 2);
});

test("reconcile never throws", async () => {
  const bad = { eq: (v) => v, select: async () => { throw new Error("db down"); } };
  assert.deepEqual(await SET.reconcile(bad, "X", []), []);
});

test("slots: one per piece in the set's order, filled by the NFT that matches, never by the same NFT twice", () => {
  const members = SET.parseMembers([{ label: "Fire", collection: "wago", traitType: "Skin", traitValue: "Fire" }, { label: "Water", collection: "wago", traitType: "Skin", traitValue: "Water" }, { label: "Any Grass", collection: "grass" }]);
  const held = [{ collection: "wago", traits: { Skin: "Water" }, name: "WAGO #7", image: "https://x/7.png" }, { collection: "grass_toucher", traits: {}, name: "Grass #1", image: "https://x/g.png" }];
  const r = SET.evaluate(members, held);
  assert.deepEqual(r.slots.map((s) => [s.label, s.owned]), [["Fire", false], ["Water", true], ["Any Grass", true]]);
  assert.equal(r.slots[1].image, "https://x/7.png"); assert.equal(r.slots[0].image, null);
  assert.equal(r.complete, false); assert.deepEqual(r.missing, ["Fire"]);
  assert.ok(!("mint" in r.slots[1]));
});

test("pieces can carry reference art: an https link or a site path, nothing else", () => {
  const ok = (image) => SET.parseMembers([{ label: "A", collection: "grass", image }, { label: "B", collection: "grass" }])[0].image;
  assert.equal(ok("https://x.test/a.png"), "https://x.test/a.png"); assert.equal(ok("/assets/brand/a.png"), "/assets/brand/a.png"); assert.equal(ok(""), undefined);
  for (const bad of ["javascript:alert(1)", "http://x.test/a.png", "//evil.test/a.png", "data:image/png;base64,AAAA", "https://x.test/a b.png"]) assert.throws(() => SET.parseMembers([{ label: "A", collection: "grass", image: bad }, { label: "B", collection: "grass" }]), /image/);
});

test("the pipe-separated admin text accepts an optional fifth field for the image", () => {
  const m = SET.parseMembers("Fire | wago | Skin | Fire | https://x.test/f.png\nWater | wago | Skin | Water");
  assert.equal(m[0].image, "https://x.test/f.png"); assert.equal(m[1].image, undefined);
});
