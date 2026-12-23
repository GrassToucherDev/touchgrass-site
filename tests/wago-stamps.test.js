// Run with: node --test tests/wago-stamps.test.js
const { test } = require("node:test");
const assert = require("node:assert/strict");
const S = require("../lib/wago/stamps");
const A = require("../lib/wago/admin");
const P = require("../lib/wago/profiles");

let seq = 0;
function fakeDb(seed = {}) {
  const t = { characters: [], accounts: [], audit_log: [], stamp_definitions: [], stamp_awards: [], admins: [], ...seed };
  const match = (row, f) => Object.entries(f).every(([k, v]) => v.startsWith("eq.") ? String(row[k]) === v.slice(3) : v.startsWith("in.(") ? v.slice(4, -1).split(",").includes(String(row[k])) : true);
  return {
    t, eq: (v) => "eq." + v,
    async select(tb, f = {}, { limit } = {}) { const r = t[tb].filter((x) => match(x, f)).map((x) => ({ ...x })); return limit ? r.slice(0, limit) : r; },
    async insert(tb, rows) {
      for (const r of rows) {
        const full = { id: `id${++seq}`, awarded_at: new Date(1e12 + seq).toISOString(), hidden: false, repeatable: false, ...r };
        if (tb === "stamp_awards" && t[tb].some((x) => x.mint === full.mint && x.stamp_id === full.stamp_id && x.award_key === full.award_key)) throw new Error("db POST stamp_awards 409");
        t[tb].push(full);
      }
      return rows;
    },
    async patch(tb, f, body) { const hit = t[tb].filter((r) => match(r, f)); hit.forEach((r) => Object.assign(r, body)); return hit.map((r) => ({ ...r })); },
    async remove(tb, f) { const hit = t[tb].filter((r) => match(r, f)); t[tb] = t[tb].filter((r) => !hit.includes(r)); return hit; },
  };
}
const def = (o) => ({ id: `d-${o.slug}`, category: "origins", title: o.slug, description: "", rarity: "common", unlock_rule: { text: "do the thing" }, verification_source: "admin_review", issuance: "manual", status: "active", hidden: false, repeatable: false, sort_order: 0, ...o });
const withWago = (defs) => fakeDb({ stamp_definitions: defs.map(def), characters: [{ mint: "MINT1", number: 1, owner_wallet: "W1", featured_stamps: [] }] });
const base = { slug: "beach-cleanup", category: "environmental_impact", title: "Beach Cleanup", verification_source: "admin_review", issuance: "manual", status: "active" };

test("definition: needs a verification source that matches how it is issued", () => {
  assert.equal(S.validateDefinition(base).slug, "beach-cleanup");
  assert.throws(() => S.validateDefinition({ ...base, verification_source: undefined }), /verification source/);
  assert.throws(() => S.validateDefinition({ ...base, issuance: "automatic" }), /Automatic stamps/);
  assert.throws(() => S.validateDefinition({ ...base, verification_source: "onchain" }), /Manual stamps/);
  assert.doesNotThrow(() => S.validateDefinition({ ...base, issuance: "automatic", verification_source: "proof_of_grass" }));
  assert.throws(() => S.validateDefinition({ ...base, slug: "Bad Slug" }), /Slug/);
  assert.throws(() => S.validateDefinition({ ...base, art_key: "../../etc" }), /Artwork/);
  assert.throws(() => S.validateDefinition({ ...base, art_key: "a/../../b" }), /Artwork/);
  assert.throws(() => S.validateDefinition({ ...base, expires_at: "not a date" }), /date/);
});

test("definition: save creates, then updates, never duplicates; audited", async () => {
  const db = fakeDb();
  assert.equal((await S.saveDefinition(db, "ADMIN", base)).created, true);
  assert.equal((await S.saveDefinition(db, "ADMIN", { ...base, title: "Beach Day" })).created, false);
  assert.equal(db.t.stamp_definitions.length, 1); assert.equal(db.t.stamp_definitions[0].title, "Beach Day");
  assert.deepEqual(db.t.audit_log.map((a) => a.action), ["stamp.created", "stamp.updated"]);
});

test("award: manual stamps need a recorded source, a claimed WAGO, and never duplicate", async () => {
  const db = withWago([{ slug: "beach-cleanup" }]);
  await assert.rejects(S.awardStamp(db, { actor: "A", mint: "MINT1", slug: "beach-cleanup", sourceRef: "" }), /verified/);
  await assert.rejects(S.awardStamp(db, { actor: "A", mint: "NOPE", slug: "beach-cleanup", sourceRef: "event photo" }), /claimed/);
  await S.awardStamp(db, { actor: "A", mint: "MINT1", slug: "beach-cleanup", sourceRef: "Cleanup photo review" });
  await assert.rejects(S.awardStamp(db, { actor: "A", mint: "MINT1", slug: "beach-cleanup", sourceRef: "again" }), /already/);
  assert.equal(db.t.stamp_awards.length, 1);
});

test("award: automatic stamps can't be handed out by hand; inactive and expired ones are refused", async () => {
  const db = withWago([{ slug: "auto-one", issuance: "automatic", verification_source: "onchain" }, { slug: "drafty", status: "draft" }, { slug: "old-one", expires_at: "2020-01-01T00:00:00Z" }]);
  await assert.rejects(S.awardStamp(db, { actor: "A", mint: "MINT1", slug: "auto-one", sourceRef: "x" }), /automatically/);
  await assert.rejects(S.awardStamp(db, { actor: "A", mint: "MINT1", slug: "drafty", sourceRef: "x" }), /active/);
  await assert.rejects(S.awardStamp(db, { actor: "A", mint: "MINT1", slug: "old-one", sourceRef: "x" }), /available/);
});

test("award: a repeatable stamp is once per key", async () => {
  const db = withWago([{ slug: "event-participant", repeatable: true }]);
  await assert.rejects(S.awardStamp(db, { actor: "A", mint: "MINT1", slug: "event-participant", sourceRef: "code" }), /key/);
  await S.awardStamp(db, { actor: "A", mint: "MINT1", slug: "event-participant", awardKey: "spring-walk", sourceRef: "code" });
  await S.awardStamp(db, { actor: "A", mint: "MINT1", slug: "event-participant", awardKey: "summer-walk", sourceRef: "code" });
  await assert.rejects(S.awardStamp(db, { actor: "A", mint: "MINT1", slug: "event-participant", awardKey: "spring-walk", sourceRef: "code" }), /already/);
  assert.equal(db.t.stamp_awards.length, 2);
});

test("autoAward: only active automatic stamps, idempotent, and it never throws", async () => {
  const db = withWago([{ slug: "first-steps", issuance: "automatic", verification_source: "onchain" }, { slug: "manual-one" }]);
  assert.equal(await S.autoAward(db, ["MINT1"], "first-steps", "signed_in"), 1);
  assert.equal(await S.autoAward(db, ["MINT1"], "first-steps", "signed_in"), 0);
  assert.equal(await S.autoAward(db, ["MINT1"], "manual-one", "x"), 0);
  assert.equal(await S.autoAward(db, ["MINT1"], "missing", "x"), 0);
  assert.equal(db.t.stamp_awards[0].awarded_by, "system:onchain");
  assert.equal(await S.autoAward({ select: async () => { throw new Error("db down"); }, eq: (v) => "eq." + v }, ["M"], "first-steps", "x"), 0);
});

test("revoke: needs a reason and an existing award, and is audited", async () => {
  const db = withWago([{ slug: "beach-cleanup" }]);
  await S.awardStamp(db, { actor: "A", mint: "MINT1", slug: "beach-cleanup", sourceRef: "photo" });
  await assert.rejects(S.revokeStamp(db, { actor: "A", mint: "MINT1", slug: "beach-cleanup", reason: "" }), /why/);
  await S.revokeStamp(db, { actor: "A", mint: "MINT1", slug: "beach-cleanup", reason: "Awarded by mistake" });
  await assert.rejects(S.revokeStamp(db, { actor: "A", mint: "MINT1", slug: "beach-cleanup", reason: "again" }), /doesn't have/);
  assert.equal(db.t.stamp_awards.length, 0); assert.ok(db.t.audit_log.some((a) => a.action === "stamp.revoked"));
});

test("holder stamp book: drafts and unearned hidden stamps stay invisible, retired only if earned, locked ones show how to unlock", async () => {
  const db = withWago([{ slug: "shown" }, { slug: "secret", hidden: true }, { slug: "drafty", status: "draft" }, { slug: "gone", status: "retired" }, { slug: "old-one", expires_at: "2020-01-01T00:00:00Z" }]);
  let book = await S.holderStamps(db, "MINT1");
  assert.deepEqual(book.map((s) => s.slug).sort(), ["old-one", "shown"]);
  assert.equal(book.find((s) => s.slug === "shown").requirement, "do the thing");
  assert.equal(book.find((s) => s.slug === "old-one").closed, true);
  db.t.stamp_awards.push({ id: "x1", mint: "MINT1", stamp_id: "d-secret", award_key: "once", awarded_at: "2026-01-01T00:00:00Z" }, { id: "x2", mint: "MINT1", stamp_id: "d-gone", award_key: "once", awarded_at: "2026-01-02T00:00:00Z" });
  book = await S.holderStamps(db, "MINT1");
  assert.deepEqual(book.filter((s) => s.earned).map((s) => s.slug).sort(), ["gone", "secret"]);
  assert.deepEqual((await S.publicStamps(db, "MINT1")).map((s) => s.slug), ["gone"]);     // hidden never public
});

test("featured: only earned public stamps, at most 3, owner re-checked, fails closed", async () => {
  const db = withWago([{ slug: "one" }, { slug: "two" }, { slug: "three" }, { slug: "four" }]);
  for (const s of ["one", "two", "three", "four"]) await S.awardStamp(db, { actor: "A", mint: "MINT1", slug: s, sourceRef: "r" });
  const yes = async () => ({ verified: true, owner: "W1" });
  await assert.rejects(S.setFeatured(db, "W1", "MINT1", ["one", "two", "three", "four"], { verifyOwner: yes }), /up to 3/);
  await assert.rejects(S.setFeatured(db, "W1", "MINT1", ["nope"], { verifyOwner: yes }), /earned/);
  await assert.rejects(S.setFeatured(db, "W2", "MINT1", ["one"], { verifyOwner: yes }), /isn't in your wallet/);
  await assert.rejects(S.setFeatured(db, "W1", "MINT1", ["one"], { verifyOwner: async () => { throw new Error("rpc"); } }), /Can't confirm/);
  assert.deepEqual((await S.setFeatured(db, "W1", "MINT1", ["two", "one"], { verifyOwner: yes })).featured, ["two", "one"]);
});

test("earned stamps stay with the WAGO after a transfer; the new owner starts with no featured picks", async () => {
  const db = withWago([{ slug: "one" }]);
  await S.awardStamp(db, { actor: "A", mint: "MINT1", slug: "one", sourceRef: "r" });
  db.t.characters[0].featured_stamps = ["one"];
  await P.syncHoldings(db, "W2", [{ mint: "MINT1", number: 1, name: "WAGO #1", image: "https://x/1.png" }]);
  assert.deepEqual(db.t.characters[0].featured_stamps, []);
  assert.equal((await S.holderStamps(db, "MINT1")).filter((s) => s.earned).length, 1);
});

test("public profile includes earned public stamps, featured first", async () => {
  const db = withWago([{ slug: "one" }, { slug: "two" }]);
  for (const s of ["one", "two"]) await S.awardStamp(db, { actor: "A", mint: "MINT1", slug: s, sourceRef: "r" });
  Object.assign(db.t.characters[0], { is_public: true, text_review: "ok", owner_checked_at: new Date().toISOString(), name: "WAGO #1", image_url: "https://x/1.png" });
  db.t.characters[0].featured_stamps = ["two"];
  const p = await P.publicProfile(db, 1, {});
  assert.deepEqual(p.stamps.map((s) => s.slug), ["two", "one"]);
});

test("admin: wallet must be on the allowlist, role is rechecked every call, moderators only moderate", async () => {
  const db = withWago([{ slug: "beach-cleanup" }]);
  db.t.admins.push({ wallet: "ADM", role: "admin" }, { wallet: "MOD", role: "moderator" });
  await assert.rejects(A.runAdmin(db, "RANDOM", { action: "whoami" }), /Not allowed/);
  assert.equal((await A.runAdmin(db, "ADM", { action: "whoami" })).role, "admin");
  await assert.rejects(A.runAdmin(db, "MOD", { action: "stamp.award", mint: "MINT1", slug: "beach-cleanup", sourceRef: "x" }), /Not allowed/);
  await assert.rejects(A.runAdmin(db, "ADM", { action: "nope" }), /Unknown/);
  await A.runAdmin(db, "ADM", { action: "stamp.award", mint: "MINT1", slug: "beach-cleanup", sourceRef: "Photo review" });
  const found = await A.runAdmin(db, "ADM", { action: "search", number: 1 });
  assert.equal(found.character.number, 1); assert.equal(found.awards[0].slug, "beach-cleanup");
  db.t.admins.length = 0;                                                        // removed from the allowlist: instantly locked out
  await assert.rejects(A.runAdmin(db, "ADM", { action: "whoami" }), /Not allowed/);
});

test("admin moderation: approve shows the text, reject wipes it", async () => {
  const db = fakeDb({ admins: [{ wallet: "MOD", role: "moderator" }], characters: [
    { mint: "M1", number: 1, owner_wallet: "W", nickname: "Okay", bio: "hi", text_review: "pending" }, { mint: "M2", number: 2, owner_wallet: "W", nickname: "Bad", bio: "x", text_review: "pending" }] });
  assert.equal((await A.runAdmin(db, "MOD", { action: "moderation.list" })).items.length, 2);
  await A.runAdmin(db, "MOD", { action: "moderation.decide", mint: "M1", decision: "approve" });
  await A.runAdmin(db, "MOD", { action: "moderation.decide", mint: "M2", decision: "reject" });
  assert.equal(db.t.characters[0].text_review, "ok");
  assert.deepEqual([db.t.characters[1].text_review, db.t.characters[1].nickname], ["rejected", null]);
  await assert.rejects(A.runAdmin(db, "MOD", { action: "moderation.decide", mint: "M1", decision: "approve" }), /Nothing waiting/);
});
