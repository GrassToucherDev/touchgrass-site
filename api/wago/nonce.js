// POST /api/wago/nonce {wallet} -> {nonce, message}. Step 1 of wallet sign-in.
const { route } = require("../../lib/wago/http");
const { createChallenge } = require("../../lib/wago/session");
module.exports = route({ method: "POST", limit: { key: "nonce", max: 20, windowMs: 60000 } }, ({ db, body }) => createChallenge(db, String(body.wallet || "")));
