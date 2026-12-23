// POST /api/wago/profile {mint, nickname, bio}. Owner-only; ownership is re-checked on chain first.
const { route } = require("../../lib/wago/http");
const { updateText } = require("../../lib/wago/profiles");
const { currentOwner } = require("../../lib/wago/ownership");
module.exports = route({ method: "POST", auth: true, limit: { key: "profile", max: 20, windowMs: 60000 } }, async ({ db, cfg, wallet, body }) => {
  const r = await updateText(db, wallet, String(body.mint || ""), { nickname: body.nickname, bio: body.bio }, { blocklist: cfg.blocklist, verifyOwner: (m) => currentOwner(m) });
  return { ok: true, review: r.review };
});
