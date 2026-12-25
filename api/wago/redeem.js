// POST /api/wago/redeem {mint, code} -> {stamp, event}. A holder enters an event code for one of their WAGOs.
// Ownership is checked on chain first (fails closed), and the route is rate-limited so codes can't be guessed.
const { route } = require("../../lib/wago/http");
const { redeem } = require("../../lib/wago/events");
const { currentOwner } = require("../../lib/wago/ownership");
module.exports = route({ method: "POST", auth: true, limit: { key: "redeem", max: 8, windowMs: 60000 } }, async ({ db, wallet, body }) => {
  const mint = String(body.mint || "");
  const rows = await db.select("characters", { mint: db.eq(mint), owner_wallet: db.eq(wallet) }, { select: "mint", limit: 1 });
  if (!rows || !rows.length) throw Object.assign(new Error("That WAGO isn't in your wallet."), { status: 403 });
  let live; try { live = await currentOwner(mint); } catch { throw Object.assign(new Error("Can't confirm ownership right now. Try again in a minute."), { status: 503 }); }
  if (!live.verified || live.owner !== wallet) throw Object.assign(new Error("That WAGO isn't in your wallet."), { status: 403 });
  return redeem(db, { wallet, mint, code: body.code, live });
});
