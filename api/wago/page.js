// GET /wago/:n (rewritten here by vercel.json). Server-rendered so X and other crawlers get real preview tags.
// Cached at the CDN, so a viral profile costs one render per few minutes, not one per view.
const { wagoConfig } = require("../../lib/wago/config");
const { createDb } = require("../../lib/wago/db");
const { publicProfile } = require("../../lib/wago/profiles");
const { currentOwner } = require("../../lib/wago/ownership");
const { characterPage, notFoundPage } = require("../../lib/wago/render");

module.exports = async function handler(req, res) {
  const cfg = wagoConfig();
  if (!cfg.enabled) return res.status(404).send("Not found");
  const n = Number(String((req.query && req.query.n) || ""));
  res.setHeader("Content-Type", "text/html; charset=utf-8");
  if (!cfg.ok || !Number.isInteger(n)) { res.setHeader("Cache-Control", "no-store"); return res.status(404).send(notFoundPage(Number.isInteger(n) ? n : 0)); }
  try {
    const p = await publicProfile(createDb(cfg), n, { verifyOwner: (m) => currentOwner(m) });
    if (!p) { res.setHeader("Cache-Control", "public, s-maxage=60, stale-while-revalidate=300"); return res.status(404).send(notFoundPage(n)); }
    res.setHeader("Cache-Control", "public, s-maxage=300, stale-while-revalidate=86400");
    return res.status(200).send(characterPage(p));
  } catch (e) {
    console.error("[wago] page failed:", e && e.message);
    res.setHeader("Cache-Control", "no-store");
    return res.status(503).send(notFoundPage(n));
  }
};
