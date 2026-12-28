// api/_lib/passport.js (server only; the leading underscore keeps Vercel from exposing it as a route).
// Reads a wallet's WAGO Origins, Screen Touchers + Grass Touchers from a DAS-capable Solana RPC and verifies collection
// membership. Configuration comes only from environment variables set on this Vercel project:
//   PASSPORT_DAS_RPC_URL        DAS-capable RPC (Helius, Triton, QuickNode...). Contains an API key: server only.
//   WAGO_ORIGINS_COLLECTION     verified collection address for WAGO Origins
//   SCREEN_TOUCHERS_COLLECTION  verified collection address for Screen Touchers
//   GRASS_TOUCHERS_COLLECTION   verified collection address for Grass Touchers
//   PASSPORT_IPFS_GATEWAY       optional, default https://ipfs.io/ipfs/
// The RPC URL never leaves the server and is scrubbed from error messages.
const dns = require("node:dns/promises");
const net = require("node:net");

const SOLANA_ADDRESS_RE = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;
const BUDGET_MS = 8500; // stay inside the default 10s function limit

function passportConfig(env = process.env) {
  const rpc = (env.PASSPORT_DAS_RPC_URL || "").trim();
  const origins = (env.WAGO_ORIGINS_COLLECTION || "").trim();
  const screenTouchers = (env.SCREEN_TOUCHERS_COLLECTION || "").trim();
  const grassTouchers = (env.GRASS_TOUCHERS_COLLECTION || "").trim();
  const missing = [];
  if (!rpc) missing.push("PASSPORT_DAS_RPC_URL");
  if (!origins) missing.push("WAGO_ORIGINS_COLLECTION");
  if (!screenTouchers) missing.push("SCREEN_TOUCHERS_COLLECTION");
  if (!grassTouchers) missing.push("GRASS_TOUCHERS_COLLECTION");
  const bad = [origins, screenTouchers, grassTouchers].filter((a) => a && !SOLANA_ADDRESS_RE.test(a));
  return { rpc, origins, screenTouchers, grassTouchers, missing, ok: !!rpc && !!(origins || screenTouchers || grassTouchers) && bad.length === 0 };
}

// Removes the RPC URL, and any key-looking piece of it (query values, path segments such as QuickNode's), from a message.
function scrub(msg, rpc) {
  let out = String(msg || "");
  if (rpc) {
    out = out.split(rpc).join("[rpc]");
    try { const u = new URL(rpc); for (const v of [...u.searchParams.values(), ...u.pathname.split("/")]) if (v && v.length >= 8) out = out.split(v).join("[hidden]"); } catch {}
  }
  return out.replace(/api[-_]?key=[^&\s"']+/gi, "api-key=[hidden]");
}

async function das(cfg, method, params, { fetchImpl = fetch, deadline = Date.now() + BUDGET_MS } = {}) {
  const left = deadline - Date.now();
  if (left < 500) throw new Error("RPC timed out");
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), Math.min(8000, left));
  try {
    const r = await fetchImpl(cfg.rpc, {
      method: "POST", headers: { "content-type": "application/json" }, signal: ctrl.signal,
      body: JSON.stringify({ jsonrpc: "2.0", id: "passport", method, params }),
    });
    if (!r.ok) throw new Error(`RPC HTTP ${r.status}`);
    const j = await r.json();
    if (j.error) throw new Error(`RPC ${j.error.code}: ${j.error.message}`);
    return j.result;
  } catch (e) {
    throw new Error(scrub(e && e.name === "AbortError" ? "RPC timed out" : e && e.message, cfg.rpc));
  } finally { clearTimeout(timer); }
}

// ipfs:// and ar:// links become https gateway links; everything else must already be https.
function toHttps(uri, env = process.env) {
  const u = String(uri || "").trim();
  if (!u) return null;
  const ipfs = (env.PASSPORT_IPFS_GATEWAY || "https://ipfs.io/ipfs/").replace(/\/?$/, "/");
  if (u.startsWith("ipfs://")) return ipfs + u.slice(7).replace(/^ipfs\//, "");
  if (u.startsWith("ar://")) return "https://arweave.net/" + u.slice(5);
  return u.startsWith("https://") ? u : null;
}

function imageOf(asset, env) {
  const c = (asset && asset.content) || {};
  const files = Array.isArray(c.files) ? c.files : [];
  const f = files.find((x) => /^image\//.test((x && x.mime) || "") || /\.(png|jpe?g|webp|gif)(\?|$)/i.test((x && x.uri) || ""));
  return toHttps((c.links && c.links.image) || (f && (f.cdn_uri || f.uri)), env);
}

function collectionOf(asset) {
  const g = ((asset && asset.grouping) || []).find((x) => x && x.group_key === "collection");
  return (g && g.group_value) || null;
}

function tokenNumber(name) {
  const m = /#\s*(\d+)/.exec(String(name == null ? "" : name));
  return m ? Number(m[1]) : null;
}

// Origins first, then by token number, then name/id. Stable, so the "first Origin" is predictable.
function sortPieces(list) {
  const rank = (p) => (p.collection === "origins" ? 0 : p.collection === "screen_touchers" ? 1 : 2);
  return [...list].sort((a, b) => {
    if (rank(a) !== rank(b)) return rank(a) - rank(b);
    const na = tokenNumber(a.name), nb = tokenNumber(b.name);
    if (na != null && nb != null && na !== nb) return na - nb;
    if (na != null && nb == null) return -1;
    if (na == null && nb != null) return 1;
    return String(a.name || a.id).localeCompare(String(b.name || b.id)) || String(a.id).localeCompare(String(b.id));
  });
}

// Keep only assets owned by this wallet, not burnt, and in a *verified* configured collection.
// Trait list from the NFT's own metadata, read-only: { Skin: "Fire", ... }. Short clean text, at most 12 traits.
function traitsOf(a) {
  const list = a && a.content && a.content.metadata && a.content.metadata.attributes, out = {};
  if (!Array.isArray(list)) return out;
  const clean = (v) => String(v == null ? "" : v).replace(/[\u0000-\u001f\u007f<>]/g, "").trim().slice(0, 40);
  for (const t of list) { if (Object.keys(out).length >= 12) break; const k = clean(t && t.trait_type), v = clean(t && t.value); if (k && v && !(k in out)) out[k] = v; }
  return out;
}

function classify(items, wallet, cfg, env) {
  const out = [];
  for (const a of items || []) {
    if (!a || a.burnt || !a.ownership || a.ownership.owner !== wallet) continue;
    const col = collectionOf(a);
    const kind = col && col === cfg.origins ? "origins" : col && col === cfg.screenTouchers ? "screen_touchers" : col && col === cfg.grassTouchers ? "grass_touchers" : null;
    if (!kind) continue;
    const image = imageOf(a, env);
    if (!image) continue;
    const name = String((a.content && a.content.metadata && a.content.metadata.name) || "").slice(0, 80);
    out.push({ id: a.id, collection: kind, traits: traitsOf(a), name: name || (kind === "origins" ? "WAGO Origin" : kind === "grass_touchers" ? "Grass Toucher" : "Screen Toucher"), image });
  }
  return sortPieces(out);
}

async function fetchHoldings(wallet, cfg, { fetchImpl = fetch, env = process.env } = {}) {
  const deadline = Date.now() + BUDGET_MS;
  const items = [];
  for (let page = 1; page <= 5; page++) {
    const r = await das(cfg, "getAssetsByOwner", { ownerAddress: wallet, page, limit: 1000, options: { showUnverifiedCollections: false } }, { fetchImpl, deadline });
    items.push(...((r && r.items) || []));
    if (((r && r.items) || []).length < 1000) break;
  }
  return classify(items, wallet, cfg, env);
}

// For the image route: is this mint a verified member of one of our collections? Returns its image URL or null.
async function verifiedImageFor(mint, cfg, { fetchImpl = fetch, env = process.env } = {}) {
  if (!SOLANA_ADDRESS_RE.test(mint || "")) return null;
  const a = await das(cfg, "getAsset", { id: mint }, { fetchImpl });
  const col = collectionOf(a);
  if (!a || a.burnt || !col || (col !== cfg.origins && col !== cfg.screenTouchers && col !== cfg.grassTouchers)) return null;
  return imageOf(a, env);
}

// ── Safe image fetch (SSRF guard) ──────────────────────────────────────────────────────────────────────
function isPrivateIp(ip) {
  if (net.isIPv4(ip)) {
    const [a, b] = ip.split(".").map(Number);
    return a === 10 || a === 127 || a === 0 || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || (a === 100 && b >= 64 && b <= 127) || a >= 224;
  }
  if (net.isIPv6(ip)) {
    const l = ip.toLowerCase();
    if (l.startsWith("::ffff:")) return isPrivateIp(l.slice(7));
    return l === "::1" || l === "::" || l.startsWith("fc") || l.startsWith("fd") || l.startsWith("fe80");
  }
  return true;
}

async function assertPublicHost(url) {
  const u = new URL(url);
  if (u.protocol !== "https:") throw new Error("https only");
  if (net.isIP(u.hostname)) { if (isPrivateIp(u.hostname)) throw new Error("blocked host"); return; }
  const addrs = await dns.lookup(u.hostname, { all: true });
  if (!addrs.length || addrs.some((a) => isPrivateIp(a.address))) throw new Error("blocked host");
}

async function fetchImageSafe(url, { maxBytes = 8 * 1024 * 1024, fetchImpl = fetch } = {}) {
  let cur = url;
  for (let hop = 0; hop < 4; hop++) {
    await assertPublicHost(cur);
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 8000);
    try {
      const r = await fetchImpl(cur, { redirect: "manual", signal: ctrl.signal, headers: { accept: "image/*" } });
      if (r.status >= 300 && r.status < 400 && r.headers.get("location")) { cur = new URL(r.headers.get("location"), cur).toString(); continue; }
      if (!r.ok) throw new Error(`image HTTP ${r.status}`);
      const type = (r.headers.get("content-type") || "").split(";")[0].trim().toLowerCase();
      if (!/^image\/(png|jpeg|webp|gif)$/.test(type)) throw new Error("not an image");
      const buf = Buffer.from(await r.arrayBuffer());
      if (buf.length > maxBytes) throw new Error("image too large");
      return { buf, type };
    } finally { clearTimeout(timer); }
  }
  throw new Error("too many redirects");
}


// ── Proof of Grass opt-in (signature proof) ────────────────────────────────────────────────────────────
const crypto = require("node:crypto");
const POG_TTL_MS = 10 * 60 * 1000;
const B58 = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";

function base58Decode(str) {
  let n = 0n;
  for (const ch of String(str)) { const i = B58.indexOf(ch); if (i < 0) throw new Error("bad base58"); n = n * 58n + BigInt(i); }
  let hex = n.toString(16); if (hex.length % 2) hex = "0" + hex;
  const bytes = n === 0n ? [] : [...Buffer.from(hex, "hex")];
  for (const ch of String(str)) { if (ch === "1") bytes.unshift(0); else break; }
  return Buffer.from(bytes);
}

// The exact text the collector signs. Names the site, the wallet and a time, so a signature can't be reused for
// another wallet, another site, or later on. Costs nothing and sends no transaction.
function buildPogMessage({ wallet, issuedAt }) {
  return ["Touch Grass \u2014 WAGO Passport", "", "Sign to show your Proof of Grass stats on your Passport. This does not cost anything or send a transaction.", "", `Site: touchgrass.today`, `Wallet: ${wallet}`, `Issued: ${issuedAt}`].join("\n");
}

function verifyWalletSignature({ wallet, message, signatureB64 }) {
  try {
    const pub = base58Decode(wallet);
    if (pub.length !== 32) return false;
    const sig = Buffer.from(String(signatureB64), "base64");
    if (sig.length !== 64) return false;
    const key = crypto.createPublicKey({ key: Buffer.concat([Buffer.from("302a300506032b6570032100", "hex"), pub]), format: "der", type: "spki" });
    return crypto.verify(null, Buffer.from(message, "utf8"), key, sig);
  } catch { return false; }
}

function pogConfig(env = process.env) {
  const url = (env.PASSPORT_POG_URL || "").trim(), secret = (env.PASSPORT_PARTNER_SECRET || "").trim();
  return { url, secret, ok: /^https:\/\//.test(url) && secret.length >= 16 };
}

// ── Launch-day load protection ─────────────────────────────────────────────────────────────────────────
// Short-lived, per-instance memory cache with in-flight sharing: a burst of "Refresh collection" taps for one wallet
// (or many tabs) becomes one RPC lookup. Failures are never cached. Best effort only: each serverless instance has its own.
function createTtlCache({ ttlMs, max = 2000, now = () => Date.now() } = {}) {
  const done = new Map(), flying = new Map();
  return {
    async get(key, loader) {
      const hit = done.get(key);
      if (hit && now() - hit.at < ttlMs) return hit.value;
      if (flying.has(key)) return flying.get(key);
      const p = (async () => { try { const value = await loader(); if (done.size >= max) done.clear(); done.set(key, { at: now(), value }); return value; } finally { flying.delete(key); } })();
      flying.set(key, p); return p;
    },
    size: () => done.size,
  };
}
const holdingsCache = createTtlCache({ ttlMs: 12 * 1000 });
const imageUrlCache = createTtlCache({ ttlMs: 10 * 60 * 1000 });

// ── Health report (private, see api/passport/health.js) ────────────────────────────────────────────────
// Says which pieces are configured and whether each one actually answers. Never returns a secret, a key or the RPC URL.
async function healthReport({ env = process.env, fetchImpl = fetch } = {}) {
  const cfg = passportConfig(env), pog = pogConfig(env), out = { checkedAt: new Date().toISOString(), env: {}, rpc: null, collections: {}, proofOfGrass: null };
  const set = (k) => !!(env[k] || "").trim();
  for (const k of ["PASSPORT_DAS_RPC_URL", "WAGO_ORIGINS_COLLECTION", "SCREEN_TOUCHERS_COLLECTION", "GRASS_TOUCHERS_COLLECTION", "PASSPORT_POG_URL", "PASSPORT_PARTNER_SECRET"]) out.env[k] = set(k) ? "set" : "missing";
  if (set("PASSPORT_PARTNER_SECRET") && (env.PASSPORT_PARTNER_SECRET || "").trim().length < 16) out.env.PASSPORT_PARTNER_SECRET = "too short (needs 16+)";
  if (set("PASSPORT_POG_URL") && !/^https:\/\//.test(env.PASSPORT_POG_URL.trim())) out.env.PASSPORT_POG_URL = "not an https URL";
  if (cfg.rpc) {
    let rpcOk = false;
    for (const [name, addr] of [["origins", cfg.origins], ["screenTouchers", cfg.screenTouchers], ["grassTouchers", cfg.grassTouchers]]) {
      if (!addr) continue;
      if (!SOLANA_ADDRESS_RE.test(addr)) { out.collections[name] = "not a valid address"; continue; }
      try { const a = await das(cfg, "getAsset", { id: addr }, { fetchImpl }); out.collections[name] = a && a.id ? "found" : "not found on this network"; rpcOk = rpcOk || !!(a && a.id); }
      catch (e) { out.collections[name] = "lookup failed: " + String(e.message).slice(0, 80); }
    }
    out.rpc = Object.keys(out.collections).length ? (rpcOk ? "answering" : "not confirmed") : "no collection to test with";
  } else out.rpc = "not configured";
  if (pog.ok) {
    try {
      const ctrl = new AbortController(), t = setTimeout(() => ctrl.abort(), 6000);
      const r = await fetchImpl(pog.url, { method: "POST", signal: ctrl.signal, headers: { "content-type": "application/json", "x-passport-secret": pog.secret }, body: JSON.stringify({ wallet: "11111111111111111111111111111111" }) }).finally(() => clearTimeout(t));
      out.proofOfGrass = r.status === 200 ? "linked, secret accepted" : r.status === 401 || r.status === 403 ? "secret rejected (does not match Proof of Grass)" : `HTTP ${r.status}`;
    } catch { out.proofOfGrass = "unreachable"; }
  } else out.proofOfGrass = "not configured";
  out.ok = cfg.ok && out.rpc === "answering" && (!pog.ok || out.proofOfGrass === "linked, secret accepted");
  return out;
}

module.exports = { traitsOf, scrub, createTtlCache, holdingsCache, imageUrlCache, healthReport, buildPogMessage, verifyWalletSignature, base58Decode, pogConfig, POG_TTL_MS, SOLANA_ADDRESS_RE, passportConfig, toHttps, imageOf, collectionOf, tokenNumber, sortPieces, classify, fetchHoldings, verifiedImageFor, isPrivateIp, fetchImageSafe };
