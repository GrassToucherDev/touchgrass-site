// Passport stamps. Business rules only: no HTTP, no HTML.
// Rules this file enforces:
//   * A stamp is only ever issued through its named verification source. Automatic stamps are issued by code that checks that
//     source (system:*); manual stamps are issued by an admin who must record what verified it. No source, no award.
//   * No duplicates: one-time stamps are unique per WAGO; repeatable ones are unique per award_key (for example one per event).
//   * Most awards belong to the NFT (mint), so earned history stays with the character after a transfer. A stamp can instead be
//     "holder-bound" (bound_to = 'holder'): it records a person showing up in real life, so it belongs to the wallet that earned it,
//     shows on every WAGO that wallet holds, and does NOT go to a buyer when a WAGO is sold.
//   * Stamps carry no financial value or token entitlement. Nothing here moves money.
const { clean } = require("./moderation");
const { audit } = require("./audit");

const CATEGORIES = ["origins", "outdoors", "community", "environmental_impact", "brand_appearances", "seasonal"];
const RARITIES = ["common", "uncommon", "rare", "legendary"];
const SOURCES = ["onchain", "proof_of_grass", "harvest", "event_code", "admin_review", "studio"];
const AUTO_SOURCES = ["onchain", "proof_of_grass", "harvest", "studio"];
const MANUAL_SOURCES = ["admin_review", "event_code"];
const STATUSES = ["draft", "active", "retired"];
const BOUND = ["nft", "nft_owner", "holder"]; // nft: stays with the WAGO. nft_owner: on the WAGO, but reset when it is sold. holder: stays with the person.
const KEY_RE = /^[a-z0-9-]{1,40}$/;
const SLUG_RE = /^[a-z0-9-]{3,40}$/;
const ART_RE = /^[a-z0-9][a-z0-9/_.-]{0,79}$/;
const fail = (message, status = 400, field) => Object.assign(new Error(message), { status, ...(field ? { field } : {}) });
const ts = (v) => (v ? Date.parse(v) : NaN);

// Validates admin input for a stamp definition. Returns the row to store.
function validateDefinition(input) {
  const i = input || {};
  const slug = String(i.slug || "").trim().toLowerCase();
  if (!SLUG_RE.test(slug)) throw fail("Slug: 3-40 lowercase letters, numbers or dashes.", 400, "slug");
  if (!CATEGORIES.includes(i.category)) throw fail("Pick a category.", 400, "category");
  const title = clean(i.title); if (title.length < 1 || title.length > 60) throw fail("Title: 1-60 characters.", 400, "title");
  const description = clean(i.description); if (description.length > 300) throw fail("Description: 300 characters or fewer.", 400, "description");
  const requirement = clean(i.requirement); if (requirement.length > 200) throw fail("Requirement: 200 characters or fewer.", 400, "requirement");
  const rarity = i.rarity || "common"; if (!RARITIES.includes(rarity)) throw fail("Pick a rarity.", 400, "rarity");
  const status = i.status || "draft"; if (!STATUSES.includes(status)) throw fail("Pick a status.", 400, "status");
  const issuance = i.issuance === "automatic" ? "automatic" : "manual";
  const source = i.verification_source;
  if (!SOURCES.includes(source)) throw fail("Every stamp needs a verification source.", 400, "verification_source");
  if (issuance === "automatic" && !AUTO_SOURCES.includes(source)) throw fail("Automatic stamps must be verified on-chain, by Proof of Grass, by Harvest or by a Studio export.", 400, "verification_source");
  if (issuance === "manual" && !MANUAL_SOURCES.includes(source)) throw fail("Manual stamps must be verified by an admin review or an event code.", 400, "verification_source");
  const art = i.art_key == null || i.art_key === "" ? null : String(i.art_key).trim();
  if (art && (!ART_RE.test(art) || art.includes("..") || art.endsWith("/"))) throw fail("Artwork key: lowercase letters, numbers, dashes, dots and slashes.", 400, "art_key");
  const campaign = clean(i.campaign) || null; if (campaign && campaign.length > 60) throw fail("Campaign: 60 characters or fewer.", 400, "campaign");
  const dates = {};
  for (const k of ["seasonal_start", "seasonal_end", "expires_at"]) {
    if (i[k] == null || i[k] === "") { dates[k] = null; continue; }
    if (Number.isNaN(ts(i[k]))) throw fail("That date isn't valid.", 400, k);
    dates[k] = new Date(ts(i[k])).toISOString();
  }
  const sort = Number.isInteger(Number(i.sort_order)) ? Math.max(0, Math.min(9999, Number(i.sort_order))) : 0;
  return { slug, category: i.category, title, description, art_key: art, rarity, unlock_rule: { text: requirement }, verification_source: source, status, issuance,
    hidden: !!i.hidden, repeatable: !!i.repeatable, campaign, sort_order: sort, bound_to: BOUND.includes(i.bound_to) ? i.bound_to : "nft", ...dates };
}

async function definitionBySlug(db, slug) {
  const rows = await db.select("stamp_definitions", { slug: db.eq(slug) }, { limit: 1 });
  return rows && rows[0] ? rows[0] : null;
}

// Create (new slug) or update (existing slug). Definitions are never deleted: awards point at them. Retire instead.
async function saveDefinition(db, actor, input) {
  const row = validateDefinition(input);
  const existing = await definitionBySlug(db, row.slug);
  // Until migration 004 is run the column doesn't exist: only send it when it matters, so saving stamps never breaks.
  if (row.bound_to === "nft" && !(existing && "bound_to" in existing)) delete row.bound_to;
  if (existing) {
    if (row.bound_to && row.bound_to !== (existing.bound_to || "nft")) {
      const used = await db.select("stamp_awards", { stamp_id: db.eq(existing.id) }, { select: "id", limit: 1 });
      if (used && used.length) throw fail("Someone has already earned this stamp, so it can't switch between staying with the WAGO and staying with the holder. Create a new stamp instead.", 409, "bound_to");
    }
    const { slug, ...rest } = row;
    const out = await db.patch("stamp_definitions", { slug: db.eq(slug) }, rest);
    await audit(db, { actor, action: "stamp.updated", target: slug, detail: { status: row.status } });
    return { created: false, stamp: out && out[0] };
  }
  const out = await db.insert("stamp_definitions", [row]);
  await audit(db, { actor, action: "stamp.created", target: row.slug, detail: { status: row.status } });
  return { created: true, stamp: out && out[0] };
}

function shape(def, award, count) {
  return {
    slug: def.slug, category: def.category, title: def.title, description: def.description, rarity: def.rarity,
    art: def.art_key || null, requirement: (def.unlock_rule && def.unlock_rule.text) || "", campaign: def.campaign || null,
    repeatable: !!def.repeatable, hidden: !!def.hidden, bound: BOUND.includes(def.bound_to) ? def.bound_to : "nft", earned: !!award, earnedAt: award ? award.awarded_at : null, count: count || 0,
  };
}

// What a holder sees for one WAGO: every visible stamp, earned ones filled in, the rest as locked placeholders.
// Hidden stamps stay invisible until earned. Retired stamps show only if earned. Draft stamps never show.
async function holderStamps(db, mint, { now = Date.now() } = {}) {
  const [defs, awards, ch] = await Promise.all([
    db.select("stamp_definitions", { status: "in.(active,retired)" }, { order: "category.asc,sort_order.asc" }),
    db.select("stamp_awards", { mint: db.eq(mint) }),
    db.select("characters", { mint: db.eq(mint) }, { select: "owner_wallet", limit: 1 }),
  ]);
  const holder = ch && ch[0] && ch[0].owner_wallet;
  const bound = new Map((defs || []).map((d) => [d.id, d.bound_to === "holder"]));
  // Holder-bound stamps come from the wallet that holds this WAGO now (any WAGO it earned them with). Before migration 004 there are none.
  let byHolder = [];
  if (holder) { try { byHolder = (await db.select("stamp_awards", { holder_wallet: db.eq(holder) })) || []; } catch { byHolder = []; } }
  const counted = [...(awards || []).filter((a) => !bound.get(a.stamp_id)), ...byHolder.filter((a) => bound.get(a.stamp_id))];
  const byStamp = new Map();
  for (const a of counted) { const cur = byStamp.get(a.stamp_id) || { first: a, count: 0 }; cur.count++; if (a.awarded_at < cur.first.awarded_at) cur.first = a; byStamp.set(a.stamp_id, cur); }
  const out = [];
  for (const d of defs || []) {
    const got = byStamp.get(d.id);
    if (!got && (d.status !== "active" || d.hidden)) continue;
    const s = shape(d, got && got.first, got && got.count);
    if (!got && ((d.expires_at && ts(d.expires_at) < now) || (d.seasonal_end && ts(d.seasonal_end) < now))) s.closed = true;
    out.push(s);
  }
  return out;
}

// What the public sees on /wago/:n: earned, non-hidden stamps only. No requirements, no dates.
async function publicStamps(db, mint) {
  const all = await holderStamps(db, mint);
  return all.filter((s) => s.earned && !s.hidden).map((s) => ({ slug: s.slug, title: s.title, category: s.category, rarity: s.rarity, art: s.art, bound: s.bound }));
}

async function awardStamp(db, { actor, mint, slug, awardKey, sourceRef, note, system = false, now = Date.now(), verifyOwner }) {
  const def = await definitionBySlug(db, String(slug || ""));
  if (!def) throw fail("That stamp doesn't exist.", 404);
  if (def.status !== "active") throw fail("That stamp isn't active.", 409);
  if ((def.expires_at && ts(def.expires_at) < now) || (def.seasonal_start && ts(def.seasonal_start) > now) || (def.seasonal_end && ts(def.seasonal_end) < now)) throw fail("That stamp isn't available right now.", 409);
  if (system ? def.issuance !== "automatic" : def.issuance !== "manual") throw fail(system ? "That stamp is issued manually." : "That stamp is issued automatically and can't be awarded by hand.", 409);
  const key = def.repeatable ? String(awardKey || "").trim().toLowerCase() : "once";
  if (!KEY_RE.test(key)) throw fail("This stamp repeats: give each award a key (for example the event name).", 400, "award_key");
  const ref = clean(sourceRef).slice(0, 200);
  if (!ref) throw fail("Record what verified this award (an event, a review, a link).", 400, "source_ref");
  const ch = await db.select("characters", { mint: db.eq(mint) }, { select: "mint", limit: 1 });
  if (!ch || !ch.length) throw fail("That WAGO hasn't been claimed yet.", 404);
  let holder = null;
  if (def.bound_to === "holder") {
    // The stamp belongs to whoever holds the WAGO right now, so ask the chain, not our cached copy. Fail closed.
    let live; try { live = verifyOwner ? await verifyOwner(mint) : null; } catch { live = null; }
    if (!live) throw fail("Can't confirm who holds that WAGO right now. Try again in a minute.", 503);
    if (!live.verified || !live.owner) throw fail("That isn't a verified WAGO Origins NFT right now.", 409);
    holder = live.owner;
    const had = await db.select("stamp_awards", { holder_wallet: db.eq(holder), stamp_id: db.eq(def.id), award_key: db.eq(key) }, { select: "id", limit: 1 });
    if (had && had.length) throw fail("This holder already has that stamp.", 409);
  } else {
    const dup = await db.select("stamp_awards", { mint: db.eq(mint), stamp_id: db.eq(def.id), award_key: db.eq(key) }, { select: "id", limit: 1 });
    if (dup && dup.length) throw fail("This WAGO already has that stamp.", 409);
  }
  const row = { mint, stamp_id: def.id, awarded_by: system ? `system:${def.verification_source}` : actor, source_ref: ref, award_key: key, note: note ? clean(note).slice(0, 200) : null, ...(holder ? { holder_wallet: holder } : {}) };
  try { await db.insert("stamp_awards", [row]); }
  catch (e) { if (/ 409$/.test(String(e && e.message))) throw fail(holder ? "This holder already has that stamp." : "This WAGO already has that stamp.", 409); throw e; }
  await audit(db, { actor: system ? row.awarded_by : actor, action: "stamp.awarded", target: mint, detail: { slug: def.slug, key } });
  return { slug: def.slug };
}

// When a WAGO changes owner, stamps that record the previous owner's one-time actions (bound_to = 'nft_owner') are cleared, so the
// new owner earns their own. Brand-appearance stamps (bound_to = 'nft') stay: they are the character's history. Never throws.
async function resetOwnerStamps(db, mint) {
  try {
    const defs = await db.select("stamp_definitions", { bound_to: db.eq("nft_owner") }, { select: "id,slug" });
    if (!defs || !defs.length) return 0;
    const gone = await db.remove("stamp_awards", { mint: db.eq(mint), stamp_id: `in.(${defs.map((d) => d.id).join(",")})` });
    const n = Array.isArray(gone) ? gone.length : 0;
    if (n) await audit(db, { actor: "system:owner_change", action: "stamps.reset_on_sale", target: mint, detail: { count: n } });
    return n;
  } catch (e) { console.error("[wago] stamp reset skipped:", mint, e && e.message); return 0; }
}

async function revokeStamp(db, { actor, mint, slug, awardKey = "once", reason }) {
  const why = clean(reason).slice(0, 200);
  if (!why) throw fail("Say why you're revoking it.", 400, "reason");
  const def = await definitionBySlug(db, String(slug || ""));
  if (!def) throw fail("That stamp doesn't exist.", 404);
  const removed = await db.remove("stamp_awards", { mint: db.eq(mint), stamp_id: db.eq(def.id), award_key: db.eq(awardKey || "once") });
  if (!removed || !removed.length) throw fail("That WAGO doesn't have that stamp.", 404);
  await audit(db, { actor, action: "stamp.revoked", target: mint, detail: { slug: def.slug, key: awardKey, reason: why } });
  return { slug: def.slug };
}

// Best-effort automatic issue for a rule the code has verified. Never throws: a stamp must never break sign-in or saving.
async function autoAward(db, mints, slug, ref) {
  try {
    const list = [...new Set((mints || []).filter(Boolean))];
    if (!list.length) return 0;
    const def = await definitionBySlug(db, slug);
    if (!def || def.status !== "active" || def.issuance !== "automatic") return 0;
    if (def.bound_to === "holder") { console.error("[wago] auto-award skipped: person-bound stamps need a wallet-aware award path:", slug); return 0; }
    const now = Date.now(); // a limited-time stamp (like Founding Explorer) is only issued inside its window
    if ((def.expires_at && ts(def.expires_at) < now) || (def.seasonal_start && ts(def.seasonal_start) > now) || (def.seasonal_end && ts(def.seasonal_end) < now)) return 0;
    const have = await db.select("stamp_awards", { mint: `in.(${list.join(",")})`, stamp_id: db.eq(def.id), award_key: db.eq("once") }, { select: "mint" });
    const got = new Set((have || []).map((r) => r.mint));
    const rows = list.filter((m) => !got.has(m)).map((mint) => ({ mint, stamp_id: def.id, awarded_by: `system:${def.verification_source}`, source_ref: ref, award_key: "once" }));
    if (!rows.length) return 0;
    await db.insert("stamp_awards", rows);
    return rows.length;
  } catch (e) { console.error("[wago] auto-award skipped:", slug, e && e.message); return 0; }
}

// The owner picks up to 3 earned, public stamps to feature on the Passport. Ownership is re-checked on chain first.
async function setFeatured(db, wallet, mint, slugs, { verifyOwner }) {
  const list = [...new Set((Array.isArray(slugs) ? slugs : []).map(String))];
  if (list.length > 3) throw fail("Pick up to 3 stamps.", 400);
  const rows = await db.select("characters", { mint: db.eq(mint), owner_wallet: db.eq(wallet) }, { select: "mint", limit: 1 });
  if (!rows || !rows.length) throw fail("That WAGO isn't in your wallet.", 403);
  let live;
  try { live = await verifyOwner(mint); } catch { throw fail("Can't confirm ownership right now. Try again in a minute.", 503); }
  if (!live.verified || live.owner !== wallet) throw fail("That WAGO isn't in your wallet.", 403);
  const mine = await publicStamps(db, mint);
  const ok = new Set(mine.map((s) => s.slug));
  if (list.some((s) => !ok.has(s))) throw fail("You can only feature stamps this WAGO has earned.", 400);
  await db.patch("characters", { mint: db.eq(mint), owner_wallet: db.eq(wallet) }, { featured_stamps: list, updated_at: new Date().toISOString() });
  return { featured: list };
}

module.exports = { CATEGORIES, RARITIES, SOURCES, validateDefinition, saveDefinition, holderStamps, publicStamps, resetOwnerStamps, awardStamp, revokeStamp, autoAward, setFeatured, definitionBySlug };
