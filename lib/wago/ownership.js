// Server-side ownership. Reuses the Passport's DAS reader; adds a single-mint owner check for sensitive actions.
// Custody resolvers are the extension point for staking: each one takes (wallet) and returns extra holdings
// that should count for that wallet (for example NFTs a staking service holds in escrow on its behalf).
// None are registered yet; Origins are not stakable, so Phase 1 does not need one.
const { passportConfig, fetchHoldings, tokenNumber, scrub, SOLANA_ADDRESS_RE, collectionOf } = require("../../api/_lib/passport");

async function originsHeldBy(wallet, { env = process.env, fetchImpl = fetch, resolvers = [] } = {}) {
  const cfg = passportConfig(env);
  if (!cfg.origins || !cfg.rpc) throw Object.assign(new Error("not_configured"), { status: 503 });
  const pieces = await fetchHoldings(wallet, cfg, { fetchImpl, env });
  const extra = [];
  for (const r of resolvers) extra.push(...((await r(wallet)) || []));
  return [...pieces, ...extra]
    .filter((p) => p.collection === "origins")
    .map((p) => ({ mint: p.id, number: tokenNumber(p.name), name: p.name, image: p.image, traits: p.traits || {} }))
    .filter((p) => Number.isInteger(p.number) && p.number >= 1 && p.number <= 9999)
    .sort((a, b) => a.number - b.number);
}

// Everything a wallet holds from our three collections, in the vocabulary sets use (wago, screen_toucher, grass_toucher).
const SET_COLLECTION = { origins: "wago", screen_touchers: "screen_toucher", grass_touchers: "grass_toucher" };
async function allHeldBy(wallet, { env = process.env, fetchImpl = fetch } = {}) {
  const cfg = passportConfig(env);
  if (!cfg.rpc || !(cfg.origins || cfg.screenTouchers || cfg.grassTouchers)) throw Object.assign(new Error("not_configured"), { status: 503 });
  const pieces = await fetchHoldings(wallet, cfg, { fetchImpl, env });
  return pieces.filter((p) => SET_COLLECTION[p.collection]).map((p) => ({ collection: SET_COLLECTION[p.collection], traits: p.traits || {}, name: p.name, image: p.image }));
}

// Live check of one mint: who owns it right now, and is it a verified Origin? Used before edits and when a public
// page's cached owner is stale. Throws on RPC trouble; callers decide whether to fail closed (edits) or serve cache (pages).
async function currentOwner(mint, { env = process.env, fetchImpl = fetch } = {}) {
  const cfg = passportConfig(env);
  if (!SOLANA_ADDRESS_RE.test(mint || "") || !cfg.rpc || !cfg.origins) throw new Error("not_configured");
  const ctrl = new AbortController(), t = setTimeout(() => ctrl.abort(), 6000);
  try {
    const r = await fetchImpl(cfg.rpc, { method: "POST", signal: ctrl.signal, headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: "wago", method: "getAsset", params: { id: mint } }) });
    if (!r.ok) throw new Error(`RPC HTTP ${r.status}`);
    const j = await r.json();
    if (j.error) throw new Error(`RPC ${j.error.code}`);
    const a = j.result;
    if (!a || a.burnt || collectionOf(a) !== cfg.origins) return { verified: false, owner: null };
    return { verified: true, owner: (a.ownership && a.ownership.owner) || null };
  } catch (e) {
    throw new Error(scrub(e && e.name === "AbortError" ? "RPC timed out" : e && e.message, cfg.rpc));
  } finally { clearTimeout(t); }
}

module.exports = { originsHeldBy, allHeldBy, currentOwner };
