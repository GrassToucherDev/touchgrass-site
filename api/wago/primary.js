// POST /api/wago/primary {mint}. Sets the wallet's primary WAGO (stored at account level).
const { route } = require("../../lib/wago/http");
const { setPrimary } = require("../../lib/wago/profiles");
module.exports = route({ method: "POST", auth: true, limit: { key: "primary", max: 20, windowMs: 60000 } }, async ({ db, wallet, body }) => ({ ok: true, ...(await setPrimary(db, wallet, String(body.mint || ""))) }));
