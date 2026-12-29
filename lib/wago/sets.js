// Sets: named lists of things a wallet can hold. A set badge is all-or-nothing and live (see migrations/wago/006_sets.sql).
// Members: { label, collection: 'wago' | 'screen_toucher' | 'grass_toucher', traitType?, traitValue? }. No trait means any NFT from that collection.
// This file holds the rules (validation, "does this wallet hold the whole set") and the bookkeeping. No HTTP, no HTML.
const { audit } = require("./audit");

const fail = (message, status = 400, field) => Object.assign(new Error(message), { status, ...(field ? { field } : {}) });
const COLLECTIONS = ["wago", "screen_toucher", "grass_toucher"];
const SHORT = { wago: "wago", screen: "screen_toucher", screen_toucher: "screen_toucher", grass: "grass_toucher", grass_toucher: "grass_toucher" };
const STATUSES = ["draft", "active", "retired"];
const text = (s, n) => String(s == null ? "" : s).replace(/[\u0000-\u001f\u007f<>]/g, "").trim().slice(0, n);
const norm = (s) => String(s == null ? "" : s).trim().toLowerCase();

// One member per line: "Label | collection | trait type | trait value | image" (the last three are optional).
// The image is only the reference art shown greyed out until a holder owns that piece: an https link or a path on this site.
function parseMembers(input) {
  const rows = Array.isArray(input) ? input : String(input || "").split(/\r?\n/).filter((l) => l.trim()).map((l) => {
    const [label, col, traitType, traitValue, image] = l.split("|").map((x) => x.trim());
    return { label, collection: col, traitType, traitValue, image };
  });
  if (rows.length < 2) throw fail("A set needs at least 2 pieces.", 400, "members");
  if (rows.length > 12) throw fail("A set can have at most 12 pieces.", 400, "members");
  const seen = new Set();
  return rows.map((r, i) => {
    const label = text(r.label, 40); if (!label) throw fail(`Piece ${i + 1} needs a name.`, 400, "members");
    if (seen.has(norm(label))) throw fail(`Two pieces are both called "${label}".`, 400, "members"); seen.add(norm(label));
    const collection = SHORT[norm(r.collection)]; if (!collection) throw fail(`"${label}": collection must be wago, screen or grass.`, 400, "members");
    const traitType = text(r.traitType, 40), traitValue = text(r.traitValue, 40);
    if (!!traitType !== !!traitValue) throw fail(`"${label}": give both a trait type and a value, or neither.`, 400, "members");
    if (collection === "wago" && !traitType) throw fail(`"${label}": a WAGO piece needs a trait (for example Skin and Fire).`, 400, "members");
    const image = String(r.image == null ? "" : r.image).trim().slice(0, 300);
    if (image && !(/^https:\/\/[^\s<>"']+$/.test(image) || /^\/(?!\/)[A-Za-z0-9._\-\/]+$/.test(image))) throw fail(`"${label}": the image must be an https link or a path on this site.`, 400, "members");
    return { label, collection, ...(traitType ? { traitType, traitValue } : {}), ...(image ? { image } : {}) };
  });
}

const fits = (m, item) => item && item.collection === m.collection && (!m.traitType || norm((item.traits || {})[Object.keys(item.traits || {}).find((k) => norm(k) === norm(m.traitType))]) === norm(m.traitValue));

// held: [{ collection, traits: { Skin: "Fire", ... } }] for every NFT the wallet holds right now.
// Each piece needs its own NFT (one NFT can't fill two pieces). Returns { complete, missing: [labels] }.
function evaluate(members, held) {
  const items = Array.isArray(held) ? held : [], owner = new Array(items.length).fill(-1);
  const place = (mi, seen) => {
    for (let ii = 0; ii < items.length; ii++) {
      if (seen[ii] || !fits(members[mi], items[ii])) continue; seen[ii] = true;
      if (owner[ii] < 0 || place(owner[ii], seen)) { owner[ii] = mi; return true; }
    }
    return false;
  };
  const filled = new Set();
  members.forEach((_, mi) => { if (place(mi, {})) filled.add(mi); });
  const have = new Set(owner.filter((x) => x >= 0)), itemOf = new Map();
  owner.forEach((mi, ii) => { if (mi >= 0) itemOf.set(mi, items[ii]); });
  const missing = members.filter((_, mi) => !have.has(mi)).map((m) => m.label);
  // One slot per piece, in the set's order: the NFT that fills it (name and art only), or null.
  const slots = members.map((m, mi) => { const it = itemOf.get(mi); return { label: m.label, collection: m.collection, reference: m.image || null, owned: !!it, name: it ? String(it.name || "").slice(0, 80) : null, image: it ? it.image || null : null }; });
  return { complete: members.length > 0 && missing.length === 0, missing, slots };
}

const view = (r, counts) => ({ id: r.id, slug: r.slug, title: r.title, description: r.description, status: r.status, members: r.members || [], sortOrder: r.sort_order || 0, complete: (counts && counts.get(r.id)) || 0 });

async function listSets(db) {
  const [sets, done] = await Promise.all([db.select("sets", {}, { order: "sort_order.asc,created_at.asc" }), db.select("set_completions", {}, { select: "set_id" })]);
  const counts = new Map(); for (const c of done || []) counts.set(c.set_id, (counts.get(c.set_id) || 0) + 1);
  return { sets: (sets || []).map((r) => view(r, counts)) };
}

async function saveSet(db, actor, input) {
  const i = input || {};
  const title = text(i.title, 60); if (!title) throw fail("Give the set a name.", 400, "title");
  const description = text(i.description, 280), members = parseMembers(i.members);
  const status = STATUSES.includes(i.status) ? i.status : "draft";
  const sortOrder = Number.isInteger(Number(i.sortOrder)) ? Number(i.sortOrder) : 0, now = new Date().toISOString();
  if (i.id) {
    const out = await db.patch("sets", { id: db.eq(String(i.id)) }, { title, description, members, status, sort_order: sortOrder, updated_at: now });
    if (!out || !out.length) throw fail("That set doesn't exist.", 404);
    await audit(db, { actor, action: "set.updated", target: out[0].slug, detail: { status, pieces: members.length } });
    return { created: false };
  }
  const slug = String(i.slug || title).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40);
  if (!/^[a-z0-9-]{2,40}$/.test(slug)) throw fail("The set's short name needs 2 or more letters or numbers.", 400, "slug");
  const clash = await db.select("sets", { slug: db.eq(slug) }, { limit: 1 }); if (clash && clash.length) throw fail("A set with that short name already exists.", 409, "slug");
  await db.insert("sets", [{ slug, title, description, members, status, sort_order: sortOrder }]);
  await audit(db, { actor, action: "set.created", target: slug, detail: { status, pieces: members.length } });
  return { created: true, slug };
}

// Brings a wallet's completions in line with what it holds right now. Never throws: a failure here must not block sign-in.
// Returns the active sets with { complete, missing } so the dashboard can show progress without a second lookup.
async function reconcile(db, wallet, held) {
  const out = [];
  try {
    const [sets, mine] = await Promise.all([db.select("sets", { status: db.eq("active") }, { order: "sort_order.asc,created_at.asc" }), db.select("set_completions", { wallet: db.eq(wallet) })]);
    const have = new Set((mine || []).map((c) => c.set_id));
    for (const s of sets || []) {
      const r = evaluate(s.members || [], held);
      if (r.complete && !have.has(s.id)) await db.insert("set_completions", [{ set_id: s.id, wallet }]);
      if (!r.complete && have.has(s.id)) await db.remove("set_completions", { set_id: db.eq(s.id), wallet: db.eq(wallet) });
      out.push({ slug: s.slug, title: s.title, description: s.description || "", complete: r.complete, missing: r.missing, total: (s.members || []).length, have: r.slots.filter((x) => x.owned).length, slots: r.slots });
    }
  } catch (e) { console.error("[wago] set check skipped:", e && e.message); }
  return out;
}

// For the public board: wallets that currently complete a set, earliest first. Callers decide who may be shown (opt-in).
async function completionsFor(db, setId) {
  const rows = (await db.select("set_completions", { set_id: db.eq(setId) }, { order: "completed_at.asc" })) || [];
  return { count: rows.length, entries: rows.map((r) => ({ wallet: r.wallet, completedAt: r.completed_at })) };
}

module.exports = { COLLECTIONS, parseMembers, evaluate, listSets, saveSet, reconcile, completionsFor };
