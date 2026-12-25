// POST /api/wago/login {wallet, nonce, signature} -> {token, expiresAt, characters, primaryMint}. Step 2 of sign-in.
const { route } = require("../../lib/wago/http");
const { redeemChallenge, signToken } = require("../../lib/wago/session");
const { originsHeldBy } = require("../../lib/wago/ownership");
const { syncHoldings, accountFor } = require("../../lib/wago/profiles");
const { toDashboard } = require("../../lib/wago/view");
const { autoAward } = require("../../lib/wago/stamps");

module.exports = route({ method: "POST", limit: { key: "login", max: 15, windowMs: 60000 } }, async ({ db, cfg, body }) => {
  const wallet = await redeemChallenge(db, { wallet: String(body.wallet || ""), nonce: String(body.nonce || ""), signature: String(body.signature || "") });
  let held;
  try { held = await originsHeldBy(wallet); }
  catch (e) { throw Object.assign(new Error("Couldn't read your wallet right now. Try again in a minute."), { status: 503 }); }
  const rows = await syncHoldings(db, wallet, held);
  const mints = rows.map((r) => r.mint);
  await autoAward(db, mints, "first-steps", "signed_in");
  await autoAward(db, mints, "founding-explorer", "launch_window"); // only issues while active and inside the window set in the admin
  const account = await accountFor(db, wallet);
  return { ...signToken(cfg.sessionSecret, wallet), ...toDashboard(rows, account) };
});
