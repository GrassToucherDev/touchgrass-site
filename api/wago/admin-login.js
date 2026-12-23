// POST /api/wago/admin-login {wallet, nonce, signature} -> {token, expiresAt, role}. Same wallet signature as the holder sign-in,
// but it only succeeds for wallets on the admin allowlist and never touches the NFT lookup (so it works before the collection exists).
const { route } = require("../../lib/wago/http");
const { redeemChallenge, signToken } = require("../../lib/wago/session");
const { roleOf } = require("../../lib/wago/admin");
module.exports = route({ method: "POST", limit: { key: "adminlogin", max: 10, windowMs: 60000 } }, async ({ db, cfg, body }) => {
  const wallet = await redeemChallenge(db, { wallet: String(body.wallet || ""), nonce: String(body.nonce || ""), signature: String(body.signature || "") });
  const role = await roleOf(db, wallet);
  if (!role) throw Object.assign(new Error("This wallet isn't on the admin list."), { status: 403 });
  return { ...signToken(cfg.sessionSecret, wallet), role };
});
