// GET /api/wago/stamps?mint=... -> the stamp book for one of the signed-in wallet's WAGOs. Reads our database only.
const { route } = require("../../lib/wago/http");
const { holderStamps } = require("../../lib/wago/stamps");
module.exports = route({ method: "GET", auth: true }, async ({ db, wallet, req }) => {
  const mint = String((req.query && req.query.mint) || "");
  const rows = await db.select("characters", { mint: db.eq(mint), owner_wallet: db.eq(wallet) }, { select: "mint,featured_stamps", limit: 1 });
  if (!rows || !rows.length) throw Object.assign(new Error("That WAGO isn't in your wallet."), { status: 403 });
  return { stamps: await holderStamps(db, mint), featured: rows[0].featured_stamps || [] };
});
