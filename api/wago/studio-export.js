// POST /api/wago/studio-export {mint}. Called after a holder saves or shares a Studio image. Earns First Share (once).
// The image itself never reaches the server; this only records that the owner made one.
const { route } = require("../../lib/wago/http");
const { autoAward } = require("../../lib/wago/stamps");
module.exports = route({ method: "POST", auth: true, limit: { key: "export", max: 20, windowMs: 60000 } }, async ({ db, wallet, body }) => {
  const mint = String(body.mint || "");
  const rows = await db.select("characters", { mint: db.eq(mint), owner_wallet: db.eq(wallet) }, { select: "mint", limit: 1 });
  if (!rows || !rows.length) throw Object.assign(new Error("That WAGO isn't in your wallet."), { status: 403 });
  return { awarded: await autoAward(db, [mint], "first-share", "studio_export") };
});
