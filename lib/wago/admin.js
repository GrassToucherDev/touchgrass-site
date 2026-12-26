// Admin control center: who is an admin, and the actions they can take. No HTTP, no HTML.
// Admins are wallets listed in wago.admins (an allowlist you edit in Supabase). The role is looked up on every call,
// so removing a row takes effect immediately, even for a signed-in session. This is not a separate login system:
// it is the same wallet signature as the holder sign-in, plus the allowlist.
const { audit } = require("./audit");
const S = require("./stamps");
const T = require("./studio");
const E = require("./events");
const SETS = require("./sets");
const { clean } = require("./moderation");

const fail = (message, status = 400) => Object.assign(new Error(message), { status });

async function roleOf(db, wallet) {
  const rows = await db.select("admins", { wallet: db.eq(wallet) }, { limit: 1 });
  return rows && rows[0] ? rows[0].role : null;
}

const characterView = (r) => ({ mint: r.mint, number: r.number, name: r.name, image: r.image_url, ownerWallet: r.owner_wallet, nickname: r.nickname, bio: r.bio, textReview: r.text_review, isPublic: r.is_public });

// Each action: { roles, run({ db, wallet, body, cfg }) }. 'moderator' may only touch moderation.
const ACTIONS = {
  whoami: { roles: ["admin", "moderator"], run: async ({ role }) => ({ role }) },

  search: { roles: ["admin", "moderator"], run: async ({ db, body }) => {
    const n = Number(body.number);
    if (!Number.isInteger(n) || n < 1 || n > 9999) throw fail("Enter a WAGO number from 1 to 999.");
    const rows = await db.select("characters", { number: db.eq(n) }, { limit: 1 });
    if (!rows || !rows.length) return { character: null };
    const c = rows[0];
    let awards = (await db.select("stamp_awards", { mint: db.eq(c.mint) }, { order: "awarded_at.desc" })) || [];
    // Holder-bound stamps this wallet earned with its other WAGOs also count here, so show them too.
    try { const more = (await db.select("stamp_awards", { holder_wallet: db.eq(c.owner_wallet) }, { order: "awarded_at.desc" })) || []; const have = new Set(awards.map((a) => a.id)); awards = [...awards, ...more.filter((a) => !have.has(a.id))]; } catch {}
    const defs = await db.select("stamp_definitions", {}, { select: "id,slug,title" });
    const name = new Map((defs || []).map((d) => [d.id, d]));
    return { character: characterView(c), awards: (awards || []).map((a) => ({ mint: a.mint, holderBound: !!a.holder_wallet, slug: (name.get(a.stamp_id) || {}).slug, title: (name.get(a.stamp_id) || {}).title, key: a.award_key, at: a.awarded_at, by: a.awarded_by, ref: a.source_ref })) };
  } },

  "stamps.list": { roles: ["admin"], run: async ({ db }) => {
    const rows = await db.select("stamp_definitions", {}, { order: "category.asc,sort_order.asc" });
    return { stamps: (rows || []).map((d) => ({ ...d, requirement: (d.unlock_rule && d.unlock_rule.text) || "" })) };
  } },
  "stamps.save": { roles: ["admin"], run: async ({ db, wallet, body }) => S.saveDefinition(db, wallet, body.stamp) },
  "stamp.award": { roles: ["admin"], run: async ({ db, wallet, body, verifyOwner }) => S.awardStamp(db, { actor: wallet, mint: String(body.mint || ""), slug: body.slug, awardKey: body.awardKey, sourceRef: body.sourceRef, note: body.note, verifyOwner }) },
  "stamp.revoke": { roles: ["admin"], run: async ({ db, wallet, body }) => S.revokeStamp(db, { actor: wallet, mint: String(body.mint || ""), slug: body.slug, awardKey: body.awardKey, reason: body.reason }) },

  // Text a holder wrote that the filter flagged. Approve to show it, reject to hide it for good (the holder can write new text).
  "moderation.list": { roles: ["admin", "moderator"], run: async ({ db }) => {
    const rows = await db.select("characters", { text_review: db.eq("pending") }, { order: "updated_at.asc", limit: 50 });
    return { items: (rows || []).map(characterView) };
  } },
  "moderation.decide": { roles: ["admin", "moderator"], run: async ({ db, wallet, body }) => {
    const mint = String(body.mint || ""), approve = body.decision === "approve";
    if (!approve && body.decision !== "reject") throw fail("Choose approve or reject.");
    const out = await db.patch("characters", { mint: db.eq(mint), text_review: db.eq("pending") },
      approve ? { text_review: "ok", updated_at: new Date().toISOString() } : { text_review: "rejected", nickname: null, bio: null, updated_at: new Date().toISOString() });
    if (!out || !out.length) throw fail("Nothing waiting for review on that WAGO.", 404);
    await audit(db, { actor: wallet, action: approve ? "moderation.approved" : "moderation.rejected", target: mint, detail: { note: clean(body.note).slice(0, 200) } });
    return { ok: true };
  } },

  "events.list": { roles: ["admin"], run: async ({ db }) => E.listCodes(db) },
  "events.save": { roles: ["admin"], run: async ({ db, wallet, body }) => E.saveCode(db, wallet, body.event) },
  "stamps.bulk": { roles: ["admin"], run: async ({ db, wallet, body }) => E.bulkAward(db, wallet, { slug: body.slug, numbers: body.numbers, sourceRef: body.sourceRef, awardKey: body.awardKey }) },

  "sets.list": { roles: ["admin"], run: async ({ db }) => SETS.listSets(db) },
  "sets.save": { roles: ["admin"], run: async ({ db, wallet, body }) => SETS.saveSet(db, wallet, body.set) },

  "templates.list": { roles: ["admin"], run: async ({ db }) => T.listAdmin(db) },
  "templates.save": { roles: ["admin"], run: async ({ db, wallet, body }) => T.saveTemplate(db, wallet, body.template) },

  "audit.recent": { roles: ["admin"], run: async ({ db }) => ({ entries: await db.select("audit_log", {}, { order: "at.desc", limit: 50 }) }) },
};

async function runAdmin(db, wallet, body, ctx = {}) {
  const role = await roleOf(db, wallet);
  if (!role) throw fail("Not allowed.", 403);
  const a = ACTIONS[String(body.action || "")];
  if (!a) throw fail("Unknown action.", 400);
  if (!a.roles.includes(role)) throw fail("Not allowed.", 403);
  return a.run({ db, wallet, body, role, ...ctx });
}

module.exports = { roleOf, runAdmin, ACTIONS };
