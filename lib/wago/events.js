// Event codes and bulk awards. An admin makes a code for a real event; a holder who was there enters it to earn that event's stamp.
// The code is the verification source ("event_code"), and every award records which code it came from. No HTTP, no HTML.
const crypto = require("node:crypto");
const { audit } = require("./audit");
const S = require("./stamps");

const fail = (message, status = 400, field) => Object.assign(new Error(message), { status, ...(field ? { field } : {}) });
const ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"; // no 0/O/1/I/L: easy to read out loud at an event
const norm = (s) => String(s == null ? "" : s).toUpperCase().replace(/[^A-Z0-9]/g, "");
const CODE_RE = /^[A-Z0-9]{6,24}$/;
const INVALID = "That code isn't valid, or the event has ended.";
const generate = () => Array.from(crypto.randomBytes(10), (b) => ALPHABET[b % ALPHABET.length]).join("");
const slug = (s) => String(s).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40);
const endOfDay = (v) => { if (v == null || v === "") return null; const t = /^\d{4}-\d{2}-\d{2}$/.test(String(v)) ? Date.parse(v + "T23:59:59Z") : Date.parse(v); if (Number.isNaN(t)) throw fail("That date isn't valid.", 400, "expires_at"); return new Date(t).toISOString(); };

const view = (r, stamps) => ({ id: r.id, code: r.code, label: r.label, stamp: (stamps.get(r.stamp_id) || {}).title || "", stampSlug: (stamps.get(r.stamp_id) || {}).slug || "", awardKey: r.award_key, maxUses: r.max_uses, uses: r.uses, expiresAt: r.expires_at, status: r.status, createdAt: r.created_at });

async function listCodes(db) {
  const [codes, defs] = await Promise.all([db.select("event_codes", {}, { order: "created_at.desc" }), db.select("stamp_definitions", {}, { select: "id,slug,title" })]);
  const m = new Map((defs || []).map((d) => [d.id, d]));
  return { codes: (codes || []).map((r) => view(r, m)) };
}

// Create a code (no id) or change one (with id: only the label, limit, end date and on/off can change; the code and stamp can't).
async function saveCode(db, actor, input) {
  const i = input || {};
  const label = String(i.label || "").replace(/[\u0000-\u001f\u007f<>]/g, "").trim().slice(0, 80);
  if (!label) throw fail("Name the event, so you know what the code is for.", 400, "label");
  let maxUses = null;
  if (i.maxUses != null && i.maxUses !== "") { maxUses = Number(i.maxUses); if (!Number.isInteger(maxUses) || maxUses < 1 || maxUses > 100000) throw fail("Limit must be a whole number of 1 or more, or blank for no limit.", 400, "maxUses"); }
  const expires = endOfDay(i.expiresAt);
  const status = i.status === "disabled" ? "disabled" : "active";
  if (i.id) {
    const out = await db.patch("event_codes", { id: db.eq(String(i.id)) }, { label, max_uses: maxUses, expires_at: expires, status });
    if (!out || !out.length) throw fail("That code doesn't exist.", 404);
    await audit(db, { actor, action: "event_code.updated", target: out[0].code, detail: { status } });
    return { created: false };
  }
  const def = await S.definitionBySlug(db, String(i.stampSlug || ""));
  if (!def) throw fail("Choose a stamp.", 400, "stampSlug");
  if (def.status !== "active") throw fail("That stamp isn't active.", 409, "stampSlug");
  if (def.issuance !== "manual" || def.verification_source !== "event_code") throw fail("Event codes can only give stamps that are verified by an event code. Edit the stamp first.", 409, "stampSlug");
  let key = "once";
  if (def.repeatable) { key = String(i.awardKey || "").trim().toLowerCase() || slug(label); if (!/^[a-z0-9-]{1,40}$/.test(key)) throw fail("Event key: lowercase letters, numbers and dashes.", 400, "awardKey"); }
  let code = i.code ? norm(i.code) : "";
  if (code && !CODE_RE.test(code)) throw fail("A custom code needs 6 to 24 letters or numbers.", 400, "code");
  for (let tries = 0; tries < 5; tries++) {
    const c = code || generate();
    try { await db.insert("event_codes", [{ code: c, label, stamp_id: def.id, award_key: key, max_uses: maxUses, expires_at: expires, status, created_by: actor }]); await audit(db, { actor, action: "event_code.created", target: c, detail: { stamp: def.slug, key } }); return { created: true, code: c }; }
    catch (e) { if (code) throw fail("That code is already in use. Pick another or leave it blank.", 409, "code"); if (tries === 4) throw e; }
  }
}

// A holder enters a code for one of their WAGOs. `live` is the chain's answer about who holds it right now (already checked by the caller).
async function redeem(db, { wallet, mint, code, live }) {
  const c = norm(code);
  if (!CODE_RE.test(c)) throw fail(INVALID);
  const rows = await db.select("event_codes", { code: db.eq(c) }, { limit: 1 });
  const r = rows && rows[0];
  if (!r || r.status !== "active" || (r.expires_at && Date.parse(r.expires_at) < Date.now())) throw fail(INVALID);
  if (r.max_uses != null && r.uses >= r.max_uses) throw fail("That code has been fully used.", 409);
  const defs = await db.select("stamp_definitions", { id: db.eq(r.stamp_id) }, { limit: 1 });
  const def = defs && defs[0];
  if (!def || def.issuance !== "manual" || def.verification_source !== "event_code") throw fail(INVALID);
  // Count the use first (compare-and-set), so two people can't both take the last spot.
  const bumped = await db.patch("event_codes", { id: db.eq(r.id), uses: db.eq(r.uses) }, { uses: r.uses + 1 });
  if (!bumped || !bumped.length) throw fail("Busy right now. Try that code again.", 409);
  try {
    await S.awardStamp(db, { actor: `event_code:${r.id}`, mint, slug: def.slug, awardKey: r.award_key, sourceRef: `Event code: ${r.label}`, verifyOwner: async () => live });
  } catch (e) {
    try { await db.patch("event_codes", { id: db.eq(r.id), uses: db.eq(r.uses + 1) }, { uses: r.uses }); } catch {}
    if (e.status === 409 && /already has/.test(e.message)) throw fail("You already have the stamp from this event.", 409);
    throw e;
  }
  return { stamp: def.title, event: r.label };
}

// "1-99, 150, 200-205" -> [1..99,150,200..205]. At most 200 numbers per call.
function parseNumbers(text) {
  const out = new Set();
  for (const part of String(text || "").split(/[\s,]+/).filter(Boolean)) {
    const m = /^(\d{1,4})(?:-(\d{1,4}))?$/.exec(part);
    if (!m) throw fail(`I can't read "${part.slice(0, 20)}". Use numbers like 1-99, 150.`, 400, "numbers");
    const a = Number(m[1]), b = m[2] ? Number(m[2]) : a;
    if (a < 1 || b < a || b > 9999) throw fail("WAGO numbers run from 1 up, and a range goes low to high.", 400, "numbers");
    for (let n = a; n <= b; n++) { out.add(n); if (out.size > 200) throw fail("That's more than 200 WAGOs at once. Split it into smaller batches.", 400, "numbers"); }
  }
  if (!out.size) throw fail("Enter at least one WAGO number.", 400, "numbers");
  return [...out].sort((x, y) => x - y);
}

// Give one manual, WAGO-bound stamp to many WAGOs (a contest, helpers, a launch batch). Unclaimed WAGOs have no record yet, so they're listed.
async function bulkAward(db, actor, { slug: stampSlug, numbers, sourceRef, awardKey }) {
  const list = parseNumbers(numbers);
  const def = await S.definitionBySlug(db, String(stampSlug || ""));
  if (!def) throw fail("Choose a stamp.", 400, "slug");
  if (def.issuance !== "manual") throw fail("That stamp is issued automatically, not by hand.", 409, "slug");
  if (def.bound_to === "holder") throw fail("In-person stamps stay with the holder, so they need a live ownership check each. Use an event code, or award them one at a time.", 409, "slug");
  if (!String(sourceRef || "").trim()) throw fail("Record what verified this batch (a contest, a list, a review).", 400, "sourceRef");
  const res = { awarded: [], already: [], unclaimed: [], failed: [] };
  for (const n of list) {
    const ch = await db.select("characters", { number: db.eq(n) }, { select: "mint", limit: 1 });
    if (!ch || !ch.length) { res.unclaimed.push(n); continue; }
    try { await S.awardStamp(db, { actor, mint: ch[0].mint, slug: def.slug, awardKey, sourceRef: `${String(sourceRef).trim()} (batch)` }); res.awarded.push(n); }
    catch (e) { if (e.status === 409 && /already/.test(e.message)) res.already.push(n); else if (e.status && e.status < 500) throw e; else res.failed.push(n); }
  }
  await audit(db, { actor, action: "stamp.bulk_awarded", target: def.slug, detail: { awarded: res.awarded.length, already: res.already.length, unclaimed: res.unclaimed.length } });
  return res;
}

module.exports = { norm, generate, listCodes, saveCode, redeem, parseNumbers, bulkAward, INVALID };
