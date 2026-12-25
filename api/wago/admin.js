// POST /api/wago/admin {action, ...}. Every call is signed in AND re-checked against the admin allowlist.
const { route } = require("../../lib/wago/http");
const { runAdmin } = require("../../lib/wago/admin");
const { currentOwner } = require("../../lib/wago/ownership");
module.exports = route({ method: "POST", auth: true, limit: { key: "admin", max: 120, windowMs: 60000 } }, async ({ db, cfg, wallet, body }) => runAdmin(db, wallet, body, { cfg, verifyOwner: (m) => currentOwner(m) }));
