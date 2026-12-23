// GET /api/wago/me -> the signed-in wallet's WAGOs and primary. Reads our database only (fast, works if the RPC is down).
const { route } = require("../../lib/wago/http");
const { accountFor } = require("../../lib/wago/profiles");
const { toDashboard } = require("../../lib/wago/view");
module.exports = route({ method: "GET", auth: true }, async ({ db, wallet }) => {
  const rows = await db.select("characters", { owner_wallet: db.eq(wallet) }, { order: "number.asc" });
  return toDashboard(rows, await accountFor(db, wallet));
});
