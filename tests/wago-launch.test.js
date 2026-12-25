// Run with: node --test tests/wago-launch.test.js
const { test } = require("node:test");
const assert = require("node:assert/strict");
const E = require("../lib/wago/events");
const S = require("../lib/wago/stamps");
const A = require("../lib/wago/admin");

let seq = 0;
function fakeDb(seed = {}) {
  const t = { characters: [], audit_log: [], stamp_definitions: [], stamp_awards: [], admins: [], event_codes: [], ...seed };
  const match = (row, f) => Object.entries(f).every(([k, v]) => v.startsWith("eq.") ? String(row[k]) === v.slice(3) : true);
  return {
    t, eq: (v) => "eq." + v,
    async select(tb, f = {}, { limit } = {}) { const r = t[tb].filter((x) => match(x, f)).map((x) => ({ ...x })); return limit ? r.slice(0, limit) : r; },
    async insert(tb, rows) {
      for (const r of rows) {
        const full = { id: `id${++seq}`, awarded_at: new Date(1e12 + seq).toISOString(), uses: 0, created_at: new Date(1e12 + seq).toISOString(), ...r };
        if (tb === "event_codes" && t[tb].some((x) => x.code === full.code)) throw new Error("db POST event_codes 409");
        if (tb === "stamp_awards" && t[tb].some((x) => (x.mint === full.mint && x.stamp_id === full.stamp_id && x.award_key === full.award_key) || (full.holder_wallet && x.holder_wallet === full.holder_wallet && x.stamp_id === full.stamp_id && x.award_key === full.award_key))) throw new Error("db POST stamp_awards 409");
        t[tb].push(full);
      }
      return rows;
    },
    async patch(tb, f, body) { const hit = t[tb].filter((r) => match(r, f)); hit.forEach((r) => Object.assign(r, body)); return hit.map((r) => ({ ...r })); },
    async remove(tb, f) { const hit = t[tb].filter((r) => match(r, f)); t[tb] = t[tb].filter((r) => !hit.includes(r)); return hit; },
  };
}
const def = (o) => ({ id: `d-${o.slug}`, category: "community", title: o.slug, description: "", rarity: "common", unlock_rule: { text: "x" }, verification_source: "event_code", issuance: "manual", status: "active", hidden: false, repeatable: true, bound_to: "holder", ...o });
const setup = (extra = {}) => fakeDb({
  stamp_definitions: [def({ slug: "event-participant", title: "Event Participant" }), def({ slug: "founding-explorer", verification_source: "onchain", issuance: "automatic", repeatable: false, bound_to: "nft" }), def({ slug: "nature-explorer", verification_source: "admin_review", repeatable: false, bound_to: "nft" })],
  characters: [{ mint: "M1", number: 1, owner_wallet: "ALICE" }, { mint: "M2", number: 2, owner_wallet: "BOB" }, { mint: "M3", number: 3, owner_wallet: "CY" }], ...extra });
const live = (owner) => ({ verified: true, owner });
const mk = (db, o = {}) => E.saveCode(db, "ADM", { label: "Park cleanup, Dec 28", stampSlug: "event-participant", ...o });

test("codes: a code needs a name and a stamp that an event code can give", async () => {
  const db = setup();
  await assert.rejects(mk(db, { label: " " }), /Name the event/);
  await assert.rejects(mk(db, { stampSlug: "nope" }), /Choose a stamp/);
  await assert.rejects(mk(db, { stampSlug: "nature-explorer" }), /verified by an event code/);   // admin-review stamp
  await assert.rejects(mk(db, { stampSlug: "founding-explorer" }), /verified by an event code/);  // automatic stamp
  await assert.rejects(mk(db, { maxUses: "0" }), /Limit/);
  await assert.rejects(mk(db, { expiresAt: "someday" }), /date/);
  await assert.rejects(mk(db, { code: "abc" }), /6 to 24/);
});

test("codes: generated codes are readable, unique per event, and the event key comes from the name", async () => {
  const db = setup(); const r = await mk(db);
  assert.match(r.code, /^[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{10}$/);
  assert.equal(db.t.event_codes[0].award_key, "park-cleanup-dec-28");
  const r2 = await mk(db, { code: "beach-jan 5", label: "Beach" }); assert.equal(r2.code, "BEACHJAN5");
  await assert.rejects(mk(db, { code: "BEACHJAN5", label: "Other" }), /already in use/);
  assert.deepEqual(db.t.audit_log.map((a) => a.action), ["event_code.created", "event_code.created"]);
});

test("codes: editing changes the limit, end date and on/off, never the code or stamp", async () => {
  const db = setup(); await mk(db); const id = db.t.event_codes[0].id, code = db.t.event_codes[0].code;
  await E.saveCode(db, "ADM", { id, label: "Renamed", maxUses: 5, expiresAt: "2030-01-02", status: "disabled", stampSlug: "nature-explorer", code: "HACKED1234" });
  const c = db.t.event_codes[0]; assert.equal(c.code, code); assert.equal(c.stamp_id, "d-event-participant"); assert.equal(c.label, "Renamed"); assert.equal(c.max_uses, 5); assert.equal(c.status, "disabled");
  assert.equal(c.expires_at, "2030-01-02T23:59:59.000Z");
});

test("redeem: earns the stamp for the holder, counts the use, and never twice for the same event", async () => {
  const db = setup(); const { code } = await mk(db);
  const out = await E.redeem(db, { wallet: "ALICE", mint: "M1", code: code.toLowerCase().replace(/(.{5})/, "$1 "), live: live("ALICE") });
  assert.equal(out.stamp, "Event Participant");
  const a = db.t.stamp_awards[0]; assert.equal(a.holder_wallet, "ALICE"); assert.match(a.source_ref, /Park cleanup/); assert.match(a.awarded_by, /^event_code:/);
  assert.equal(db.t.event_codes[0].uses, 1);
  await assert.rejects(E.redeem(db, { wallet: "ALICE", mint: "M1", code, live: live("ALICE") }), /already have/);
  assert.equal(db.t.event_codes[0].uses, 1, "a failed redeem doesn't use up a spot");
  const second = await mk(db, { label: "Beach day" });                                          // a different event is a different award
  await E.redeem(db, { wallet: "ALICE", mint: "M1", code: second.code, live: live("ALICE") });
  assert.equal(db.t.stamp_awards.length, 2);
});

test("redeem: bad, expired, disabled and full codes are refused without saying which", async () => {
  const db = setup(); const ok = (await mk(db)).code;
  const expired = (await mk(db, { label: "Old", expiresAt: "2020-01-01" })).code;
  const off = (await mk(db, { label: "Off", status: "disabled" })).code;
  const one = (await mk(db, { label: "Tiny", maxUses: 1 })).code;
  for (const bad of ["", "abc", "ZZZZZZZZZZ", expired, off, "<script>"]) await assert.rejects(E.redeem(db, { wallet: "ALICE", mint: "M1", code: bad, live: live("ALICE") }), /isn't valid, or the event has ended/, bad);
  await E.redeem(db, { wallet: "ALICE", mint: "M1", code: one, live: live("ALICE") });
  await assert.rejects(E.redeem(db, { wallet: "BOB", mint: "M2", code: one, live: live("BOB") }), /fully used/);
  await E.redeem(db, { wallet: "BOB", mint: "M2", code: ok, live: live("BOB") });
});

test("redeem: the last spot goes to only one person, even if two redeem at once", async () => {
  const db = setup(); const code = (await mk(db, { maxUses: 1 })).code;
  const r = await Promise.allSettled([E.redeem(db, { wallet: "ALICE", mint: "M1", code, live: live("ALICE") }), E.redeem(db, { wallet: "BOB", mint: "M2", code, live: live("BOB") })]);
  assert.equal(r.filter((x) => x.status === "fulfilled").length, 1);
  assert.equal(db.t.stamp_awards.length, 1); assert.equal(db.t.event_codes[0].uses, 1);
});

test("redeem: a holder-bound stamp needs a verified holder", async () => {
  const db = setup(); const code = (await mk(db)).code;
  await assert.rejects(E.redeem(db, { wallet: "ALICE", mint: "M1", code, live: { verified: false, owner: null } }), /verified/);
  assert.equal(db.t.event_codes[0].uses, 0); assert.equal(db.t.stamp_awards.length, 0);
});

test("batch numbers: ranges and lists, capped, and clear errors", () => {
  assert.deepEqual(E.parseNumbers("1-3, 7 7,10"), [1, 2, 3, 7, 10]);
  assert.throws(() => E.parseNumbers(""), /at least one/);
  assert.throws(() => E.parseNumbers("abc"), /can't read/);
  assert.throws(() => E.parseNumbers("5-2"), /low to high/);
  assert.throws(() => E.parseNumbers("0"), /from 1/);
  assert.throws(() => E.parseNumbers("1-201"), /more than 200/);
  assert.equal(E.parseNumbers("1-200").length, 200);
});

test("batch award: gives a WAGO-bound stamp to many, lists unclaimed ones, skips repeats, refuses in-person stamps", async () => {
  const db = setup();
  await assert.rejects(E.bulkAward(db, "ADM", { slug: "nature-explorer", numbers: "1-2", sourceRef: " " }), /verified this batch/);
  await assert.rejects(E.bulkAward(db, "ADM", { slug: "event-participant", numbers: "1", sourceRef: "x" }), /stay with the holder/);
  await assert.rejects(E.bulkAward(db, "ADM", { slug: "founding-explorer", numbers: "1", sourceRef: "x" }), /automatically/);
  const r = await E.bulkAward(db, "ADM", { slug: "nature-explorer", numbers: "1-4", sourceRef: "Contest winners" });
  assert.deepEqual(r.awarded, [1, 2, 3]); assert.deepEqual(r.unclaimed, [4]);
  const again = await E.bulkAward(db, "ADM", { slug: "nature-explorer", numbers: "2-4", sourceRef: "Contest winners" });
  assert.deepEqual(again.already, [2, 3]); assert.deepEqual(again.awarded, []);
  assert.ok(db.t.audit_log.some((a) => a.action === "stamp.bulk_awarded"));
});

test("founding window: an automatic stamp is only issued while active and inside its dates", async () => {
  const day = 864e5, iso = (d) => new Date(Date.now() + d * day).toISOString();
  const mkDb = (o) => setup({ stamp_definitions: [def({ slug: "founding-explorer", verification_source: "onchain", issuance: "automatic", repeatable: false, bound_to: "nft", ...o })] });
  assert.equal(await S.autoAward(mkDb({ status: "draft" }), ["M1"], "founding-explorer", "x"), 0);                         // draft: nobody yet
  assert.equal(await S.autoAward(mkDb({ seasonal_start: iso(2) }), ["M1"], "founding-explorer", "x"), 0);                  // not open yet
  assert.equal(await S.autoAward(mkDb({ seasonal_start: iso(-3), seasonal_end: iso(-1) }), ["M1"], "founding-explorer", "x"), 0); // closed
  const open = mkDb({ seasonal_start: iso(-1), seasonal_end: iso(5) });
  assert.equal(await S.autoAward(open, ["M1", "M2"], "founding-explorer", "launch_window"), 2);                            // inside the window
  assert.equal(await S.autoAward(open, ["M1", "M2", "M3"], "founding-explorer", "launch_window"), 1);                     // no repeats, new holder still gets it
});

test("first share: a Studio export is a valid verification source for an automatic stamp", async () => {
  const base = { slug: "first-share", category: "origins", title: "First Share", issuance: "automatic", verification_source: "studio", status: "active" };
  assert.equal(S.validateDefinition(base).verification_source, "studio");
  assert.throws(() => S.validateDefinition({ ...base, issuance: "manual" }), /Manual stamps/);
  const db = setup({ stamp_definitions: [def({ slug: "first-share", verification_source: "studio", issuance: "automatic", repeatable: false, bound_to: "nft" })] });
  assert.equal(await S.autoAward(db, ["M1"], "first-share", "studio_export"), 1);
  assert.equal(await S.autoAward(db, ["M1"], "first-share", "studio_export"), 0);
});

test("admin: only admins make event codes and batch awards", async () => {
  const db = setup({ admins: [{ wallet: "ADM", role: "admin" }, { wallet: "MOD", role: "moderator" }] });
  assert.equal((await A.runAdmin(db, "ADM", { action: "events.save", event: { label: "Cleanup", stampSlug: "event-participant" } })).created, true);
  assert.equal((await A.runAdmin(db, "ADM", { action: "events.list" })).codes.length, 1);
  await assert.rejects(A.runAdmin(db, "MOD", { action: "events.save", event: { label: "x", stampSlug: "event-participant" } }), /Not allowed/);
  await assert.rejects(A.runAdmin(db, "MOD", { action: "stamps.bulk", slug: "nature-explorer", numbers: "1", sourceRef: "x" }), /Not allowed/);
  await assert.rejects(A.runAdmin(db, "NOBODY", { action: "events.list" }), /Not allowed/);
});
