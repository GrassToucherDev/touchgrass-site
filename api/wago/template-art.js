// GET /api/wago/template-art?slug=...&role=bg|overlay -> the image an admin uploaded for an active template.
const { route } = require("../../lib/wago/http");
const { artFor } = require("../../lib/wago/studio");
module.exports = route({ method: "GET", limit: { key: "tplart", max: 120, windowMs: 60000 } }, async ({ db, req, res }) => {
  const a = await artFor(db, String((req.query && req.query.slug) || ""), String((req.query && req.query.role) || ""));
  if (!a) throw Object.assign(new Error("Not found"), { status: 404 });
  res.setHeader("Content-Type", a.mime); res.setHeader("Cache-Control", "public, max-age=300"); res.setHeader("X-Content-Type-Options", "nosniff");
  res.status(200).end(a.buf);
});
