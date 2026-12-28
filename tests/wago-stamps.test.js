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

// ---- holder-bound stamps: in-person stamps stay with the wallet, not the NFT ----
const heldBy = (mint, owner) => async () => ({ verified: true, owner });
const inPerson = { slug: "beach-cleanup", bound_to: "holder" };
const twoWagos = () => fakeDb({
  stamp_definitions: [def(inPerson), def({ slug: "first-steps", issuance: "automatic", verification_source: "onchain" })],
  characters: [{ mint: "MINT1", number: 1, owner_wallet: "ALICE", featured_stamps: [] }, { mint: "MINT2", number: 2, owner_wallet: "ALICE", featured_stamps: [] }],
});
const earnedSlugs = async (db, mint) => (await S.holderStamps(db, mint)).filter((s) => s.earned).map((s) => s.slug);

test("holder-bound: needs a live ownership check, fails closed, and records the holder's wallet", async () => {
  const db = twoWagos(), a = { actor: "ADM", mint: "MINT1", slug: "beach-cleanup", sourceRef: "Cleanup sign-in sheet" };
  await assert.rejects(S.awardStamp(db, a), /who holds/);                                              // no checker at all
  await assert.rejects(S.awardStamp(db, { ...a, verifyOwner: async () => { throw new Error("rpc down"); } }), /who holds/);
  await assert.rejects(S.awardStamp(db, { ...a, verifyOwner: async () => ({ verified: false, owner: null }) }), /verified/);
  assert.equal(db.t.stamp_awards.length, 0);
  await S.awardStamp(db, { ...a, verifyOwner: heldBy("MINT1", "ALICE") });
  assert.equal(db.t.stamp_awards[0].holder_wallet, "ALICE");
});

test("holder-bound: shows on every WAGO the holder has, once per holder, and is not duplicated", async () => {
  const db = twoWagos(), a = { actor: "ADM", mint: "MINT1", slug: "beach-cleanup", sourceRef: "sheet", verifyOwner: heldBy("MINT1", "ALICE") };
  await S.awardStamp(db, a);
  assert.deepEqual(await earnedSlugs(db, "MINT1"), ["beach-cleanup"]);
  assert.deepEqual(await earnedSlugs(db, "MINT2"), ["beach-cleanup"]);                                  // same wallet, other WAGO
  await assert.rejects(S.awardStamp(db, { ...a, mint: "MINT2", verifyOwner: heldBy("MINT2", "ALICE") }), /already has/);
});

test("holder-bound: a sale does not hand the stamp to the buyer, while NFT-bound stamps still go with the WAGO", async () => {
  const db = twoWagos();
  await S.awardStamp(db, { actor: "ADM", mint: "MINT1", slug: "beach-cleanup", sourceRef: "sheet", verifyOwner: heldBy("MINT1", "ALICE") });
  await S.autoAward(db, ["MINT1"], "first-steps", "signed_in");
  assert.deepEqual((await earnedSlugs(db, "MINT1")).sort(), ["beach-cleanup", "first-steps"]);
  await P.syncHoldings(db, "BOB", [{ mint: "MINT1", number: 1, name: "WAGO #1", image: "x" }]);        // MINT1 is sold to Bob
  assert.deepEqual(await earnedSlugs(db, "MINT1"), ["first-steps"]);                                     // Bob gets the NFT's history only
  assert.deepEqual(await earnedSlugs(db, "MINT2"), ["beach-cleanup"]);                                  // Alice keeps hers on the WAGO she still holds
  assert.equal((await S.publicStamps(db, "MINT1")).some((s) => s.slug === "beach-cleanup"), false);
  assert.equal((await S.holderStamps(db, "MINT2")).find((s) => s.slug === "beach-cleanup").bound, "holder");
});

test("holder-bound: can't be switched after someone has earned it; never breaks before migration 004", async () => {
  const db = twoWagos();
  await S.awardStamp(db, { actor: "ADM", mint: "MINT1", slug: "beach-cleanup", sourceRef: "sheet", verifyOwner: heldBy("MINT1", "ALICE") });
  await assert.rejects(S.saveDefinition(db, "ADM", { ...base, slug: "beach-cleanup", bound_to: "nft" }), /already earned/);
  await S.saveDefinition(db, "ADM", { ...base, slug: "beach-cleanup", bound_to: "holder", title: "Beach Day" });   // unchanged setting is fine
  // old database (no bound_to column yet): plain stamps are saved without sending the new field
  const old = fakeDb(); await S.saveDefinition(old, "ADM", { ...base, slug: "plain-one" });
  assert.equal("bound_to" in old.t.stamp_definitions[0], false);
  await S.saveDefinition(old, "ADM", { ...base, slug: "in-person", bound_to: "holder" });
  assert.equal(old.t.stamp_definitions[1].bound_to, "holder");
});

test("holder-bound: admin can award it through the dashboard route, and search shows holder stamps from the wallet's other WAGOs", async () => {
  const db = twoWagos(); db.t.admins.push({ wallet: "ADM", role: "admin" });
  await A.runAdmin(db, "ADM", { action: "stamp.award", mint: "MINT1", slug: "beach-cleanup", sourceRef: "sheet" }, { verifyOwner: heldBy("MINT1", "ALICE") });
  const r = await A.runAdmin(db, "ADM", { action: "search", number: 2 });
  assert.equal(r.awards.length, 1); assert.equal(r.awards[0].holderBound, true); assert.equal(r.awards[0].mint, "MINT1");
  await A.runAdmin(db, "ADM", { action: "stamp.revoke", mint: r.awards[0].mint, slug: "beach-cleanup", awardKey: "once", reason: "added by mistake" });
  assert.deepEqual(await earnedSlugs(db, "MINT2"), []);
});

test("three buckets: a sale clears the previous owner's one-time stamps, keeps the character's history, and the new owner earns their own", async () => {
  const db = withWago([
    { slug: "first-share", bound_to: "nft_owner", issuance: "automatic", verification_source: "studio" },
    { slug: "gif-appearance", bound_to: "nft" },
  ]);
  await S.autoAward(db, ["MINT1"], "first-share", "studio");
  await S.awardStamp(db, { actor: "A", mint: "MINT1", slug: "gif-appearance", sourceRef: "official gif" });
  const earned = async () => (await S.holderStamps(db, "MINT1")).filter((s) => s.earned).map((s) => s.slug).sort();
  assert.deepEqual(await earned(), ["first-share", "gif-appearance"]);
  assert.deepEqual((await S.publicStamps(db, "MINT1")).map((s) => s.slug).sort(), ["first-share", "gif-appearance"]);   // both show on the public page
  await P.syncHoldings(db, "W2", [{ mint: "MINT1", number: 1, name: "WAGO #1", image: "https://x/1.png" }]);              // sold to W2
  assert.deepEqual(await earned(), ["gif-appearance"]);                                                                   // the seller's share did not transfer
  assert.ok(db.t.audit_log.some((a) => a.action === "stamps.reset_on_sale"));
  assert.equal(await S.autoAward(db, ["MINT1"], "first-share", "studio"), 1);                                             // the buyer can earn it themselves
  assert.deepEqual(await earned(), ["first-share", "gif-appearance"]);
});

test("three buckets: the same owner signing in again keeps their one-time stamps", async () => {
  const db = withWago([{ slug: "first-share", bound_to: "nft_owner", issuance: "automatic", verification_source: "studio" }]);
  await S.autoAward(db, ["MINT1"], "first-share", "studio");
  await P.syncHoldings(db, "W1", [{ mint: "MINT1", number: 1, name: "WAGO #1", image: "https://x/1.png" }]);
  assert.equal((await S.holderStamps(db, "MINT1")).filter((s) => s.earned).length, 1);
});

test("three buckets: person-bound stamps are never handed out automatically without a wallet", async () => {
  const db = withWago([{ slug: "adventures-7", bound_to: "holder", issuance: "automatic", verification_source: "proof_of_grass" }]);
  assert.equal(await S.autoAward(db, ["MINT1"], "adventures-7", "pog"), 0);
  assert.equal(db.t.stamp_awards.length, 0);
});

test("definition: the three 'stays with' values are accepted, anything else falls back to the WAGO", () => {
  const v = (b) => S.validateDefinition({ slug: "x-y", category: "origins", title: "X", verification_source: "admin_review", issuance: "manual", status: "active", bound_to: b }).bound_to;
  assert.equal(v("nft_owner"), "nft_owner"); assert.equal(v("holder"), "holder"); assert.equal(v("bogus"), "nft");
});
