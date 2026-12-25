// GET /api/wago/portrait?mint=... -> that WAGO's image, served from our own origin so Studio can draw and export it.
// Owner-only. The address comes from our database (set when the NFT was verified), never from the request.
const { route } = require("../../lib/wago/http");
const { fetchPortrait } = require("../../lib/wago/studio");
module.exports = route({ method: "GET", auth: true, limit: { key: "portrait", max: 40, windowMs: 60000 } }, async ({ db, wallet, req, res }) => {
  const mint = String((req.query && req.query.mint) || "");
  const rows = await db.select("characters", { mint: db.eq(mint), owner_wallet: db.eq(wallet) }, { select: "image_url", limit: 1 });
  if (!rows || !rows.length || !rows[0].image_url) throw Object.assign(new Error("That WAGO isn't in your wallet."), { status: 403 });
  const img = await fetchPortrait(rows[0].image_url, { gateway: (process.env.PASSPORT_IPFS_GATEWAY || "https://ipfs.io/ipfs/").replace(/\/?$/, "/") });
  res.setHeader("Content-Type", img.type); res.setHeader("Cache-Control", "private, max-age=3600"); res.setHeader("X-Content-Type-Options", "nosniff");
  res.status(200).end(img.buf);
});
