// POST /api/wago/featured {mint, slugs:[up to 3]}. Owner-only; ownership is re-checked on chain first.
const { route } = require("../../lib/wago/http");
const { setFeatured } = require("../../lib/wago/stamps");
const { currentOwner } = require("../../lib/wago/ownership");
module.exports = route({ method: "POST", auth: true, limit: { key: "featured", max: 20, windowMs: 60000 } }, async ({ db, wallet, body }) =>
  setFeatured(db, wallet, String(body.mint || ""), body.slugs, { verifyOwner: (m) => currentOwner(m) }));
