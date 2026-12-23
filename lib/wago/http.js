// Shared request plumbing for api/wago/*: feature flag, JSON errors, auth, client IP. No business rules.
const { wagoConfig } = require("./config");
const { createDb } = require("./db");
const { verifyToken } = require("./session");
const { hit } = require("./ratelimit");

const ip = (req) => String(req.headers["x-forwarded-for"] || (req.socket && req.socket.remoteAddress) || "unknown").split(",")[0].trim();

// handler(ctx) gets { req, res, cfg, db, body, wallet }. Throw Error with .status for expected failures.
function route({ method, auth = false, limit = { key: "api", max: 60, windowMs: 60000 } }, handler) {
  return async function (req, res) {
    res.setHeader("Cache-Control", "no-store");
    const cfg = wagoConfig();
    if (!cfg.enabled) return res.status(404).json({ error: "Not found" });
    if (req.method !== method) return res.status(405).json({ error: "Method not allowed" });
    if (!cfg.ok) { console.error("[wago] not configured; missing:", cfg.missing.join(", ")); return res.status(503).json({ error: "WAGO is not available right now." }); }
    const db = createDb(cfg);
    try {
      const rl = await hit(db, `${limit.key}:${ip(req)}`, { limit: limit.max, windowMs: limit.windowMs });
      if (!rl.allowed) return res.status(429).json({ error: "Too many requests. Wait a moment and try again." });
      let wallet = null;
      if (auth) {
        wallet = verifyToken(cfg.sessionSecret, String(req.headers.authorization || "").replace(/^Bearer\s+/i, ""));
        if (!wallet) return res.status(401).json({ error: "Please sign in again." });
      }
      const out = await handler({ req, res, cfg, db, body: req.body && typeof req.body === "object" ? req.body : {}, wallet });
      if (out !== undefined) return res.status(200).json(out);
    } catch (e) {
      const status = e && e.status ? e.status : 500;
      if (status >= 500) console.error("[wago]", req.url, e && e.message);
      return res.status(status).json({ error: status >= 500 ? "Something went wrong. Try again." : e.message, ...(e && e.field ? { field: e.field } : {}) });
    }
  };
}

module.exports = { route, ip };
