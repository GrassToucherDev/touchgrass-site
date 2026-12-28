// Character profiles. Business rules only: no HTTP, no HTML. Keyed by mint address.
// Ownership rule: the database row records who owned the mint when last verified. Anything that edits a profile
// re-checks the chain first. If the chain can't be reached, edits are refused (reads keep working from the last verified row).
const { checkNickname, checkBio } = require("./moderation");
const { audit } = require("./audit");
const { autoAward, publicStamps, resetOwnerStamps } = require("./stamps");

const PUBLIC_COLS = "number,name,image_url,nickname,bio,text_review,featured_stamps,is_public,owner_checked_at,traits,created_at";

// Called after a verified sign-in with the wallet's current Origins. Creates rows for new mints, refreshes
// existing ones, and wipes personal text when a mint arrives from a different owner.
async function syncHoldings(db, wallet, held) {
  if (!held.length) return [];
  const mints = held.map((h) => h.mint);
  const existing = await db.select("characters", { mint: `in.(${mints.join(",")})` }, { select: "mint,owner_wallet" });
  const byMint = new Map((existing || []).map((r) => [r.mint, r]));
  const now = new Date().toISOString();
  for (const h of held) {
    const row = byMint.get(h.mint);
    const plain = { name: h.name, image_url: h.image, owner_wallet: wallet, owner_checked_at: now, updated_at: now };
    // Traits live in a column added by migration 008. Until it exists, sign-in keeps working without them.
    const base = { ...plain, traits: h.traits || {} };
    const write = async (fn) => { try { return await fn(base); } catch (e) { if (!/traits/i.test(String(e && e.message))) throw e; return fn(plain); } };
    if (!row) await write((b) => db.insert("characters", [{ mint: h.mint, number: h.number, ...b }]));
    else if (row.owner_wallet !== wallet) {
      await write((b) => db.patch("characters", { mint: db.eq(h.mint) }, { ...b, nickname: null, bio: null, text_review: "ok", featured_stamps: [] }));
      await audit(db, { actor: wallet, action: "character.owner_changed", target: h.mint, detail: { from: row.owner_wallet } });
      await resetOwnerStamps(db, h.mint);
    } else await write((b) => db.patch("characters", { mint: db.eq(h.mint) }, b));
  }
  return db.select("characters", { owner_wallet: db.eq(wallet) }, { order: "number.asc" });
}

async function accountFor(db, wallet) {
  const rows = await db.select("accounts", { wallet: db.eq(wallet) }, { limit: 1 });
  return (rows && rows[0]) || { wallet, primary_mint: null };
}

async function setPrimary(db, wallet, mint) {
  const rows = await db.select("characters", { mint: db.eq(mint), owner_wallet: db.eq(wallet) }, { select: "mint", limit: 1 });
  if (!rows || !rows.length) throw Object.assign(new Error("That WAGO isn't in your wallet."), { status: 403 });
  await db.insert("accounts", [{ wallet, primary_mint: mint, updated_at: new Date().toISOString() }], { upsertOn: "wallet" });
  await audit(db, { actor: wallet, action: "account.primary_set", target: mint });
  return { primary_mint: mint };
}

// verifyOwner(mint) -> { verified, owner } from ownership.currentOwner (injected so tests need no network).
async function updateText(db, wallet, mint, { nickname, bio }, { blocklist = [], verifyOwner }) {
  const n = checkNickname(nickname, { blocklist }), b = checkBio(bio, { blocklist });
  if (!n.ok) throw Object.assign(new Error(n.error), { status: 400, field: "nickname" });
  if (!b.ok) throw Object.assign(new Error(b.error), { status: 400, field: "bio" });
  const rows = await db.select("characters", { mint: db.eq(mint), owner_wallet: db.eq(wallet) }, { select: "mint", limit: 1 });
  if (!rows || !rows.length) throw Object.assign(new Error("That WAGO isn't in your wallet."), { status: 403 });
  let live;
  try { live = await verifyOwner(mint); }
  catch { throw Object.assign(new Error("Can't confirm ownership right now. Try again in a minute."), { status: 503 }); }
  if (!live.verified || live.owner !== wallet) throw Object.assign(new Error("That WAGO isn't in your wallet."), { status: 403 });
  const review = n.review === "pending" || b.review === "pending" ? "pending" : "ok";
  const out = await db.patch("characters", { mint: db.eq(mint), owner_wallet: db.eq(wallet) }, { nickname: n.value, bio: b.value, text_review: review, updated_at: new Date().toISOString() });
  await audit(db, { actor: wallet, action: "character.text_updated", target: mint, detail: { review } });
  if (n.value || b.value) await autoAward(db, [mint], "passport-activated", "profile_saved");
  return { review, character: out && out[0] };
}

// What the public sees for /wago/:n. Personal text is dropped unless it is approved.
// If the last ownership check is older than staleMs and a verifier is given, the chain is asked again: a mint that has
// changed hands loses its old owner's text right away. If the chain can't be reached, the last verified row is served.
// Traits are public chain metadata, stored as {Type: Value}. Shown as plain text pairs, capped.
const traitList = (t) => (t && typeof t === "object" && !Array.isArray(t) ? Object.entries(t).filter(([k, v]) => typeof k === "string" && typeof v === "string" && k && v).slice(0, 12).map(([type, value]) => ({ type: type.slice(0, 40), value: value.slice(0, 40) })) : []);

async function publicProfile(db, number, { verifyOwner, staleMs = 24 * 60 * 60 * 1000, now = Date.now() } = {}) {
  if (!Number.isInteger(number) || number < 1 || number > 9999) return null;
  const rows = await db.select("characters", { number: db.eq(number) }, { select: PUBLIC_COLS + ",mint,owner_wallet", limit: 1 });
  let r = rows && rows[0];
  if (!r || !r.is_public) return null;
  if (verifyOwner && now - new Date(r.owner_checked_at).getTime() > staleMs) {
    try {
      const live = await verifyOwner(r.mint);
      const stamp = new Date(now).toISOString();
      if (!live.verified) return null;
      if (live.owner && live.owner !== r.owner_wallet) {
        await db.patch("characters", { mint: db.eq(r.mint) }, { owner_wallet: live.owner, owner_checked_at: stamp, nickname: null, bio: null, text_review: "ok", featured_stamps: [], updated_at: stamp });
        await audit(db, { actor: "system:public_page", action: "character.owner_changed", target: r.mint, detail: { from: r.owner_wallet } });
        await resetOwnerStamps(db, r.mint);
        r = { ...r, owner_wallet: live.owner, nickname: null, bio: null, text_review: "ok" };
      } else await db.patch("characters", { mint: db.eq(r.mint) }, { owner_checked_at: stamp });
    } catch (e) { console.error("[wago] owner refresh skipped:", e && e.message); }
  }
  const show = r.text_review === "ok";
  let stamps = [];
  try {
    // The public page shows only what belongs to the NFT itself. Stamps earned in person belong to the person's wallet, so they stay in the holder's own dashboard.
    stamps = (await publicStamps(db, r.mint)).filter((x) => x.bound !== "holder");
    const f = new Set(r.featured_stamps || []);
    stamps.sort((a, b) => (f.has(b.slug) ? 1 : 0) - (f.has(a.slug) ? 1 : 0));
  } catch (e) { console.error("[wago] stamps skipped:", e && e.message); }
  // Featured stamps the holder picked (still earned and public), at most 3, in the order they chose.
  const have = new Set(stamps.map((x) => x.slug)), featured = (r.featured_stamps || []).filter((x) => have.has(x)).slice(0, 3);
  // "Verified since": the last time this WAGO changed owner, or when it first verified with us. Month and year only.
  let since = r.created_at || null;
  try {
    const moved = await db.select("audit_log", { target: db.eq(r.mint), action: db.eq("character.owner_changed") }, { select: "at", order: "at.desc", limit: 1 });
    if (moved && moved[0] && moved[0].at) since = moved[0].at;
  } catch (e) { console.error("[wago] since skipped:", e && e.message); }
  return { number: r.number, name: r.name, image: r.image_url, nickname: show ? r.nickname : null, bio: show ? r.bio : null, mint: r.mint, stamps, featured, since, traits: traitList(r.traits) };
}

module.exports = { syncHoldings, accountFor, setPrimary, updateText, publicProfile };
