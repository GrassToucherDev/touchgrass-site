// WAGO Origins configuration. Environment only; nothing here talks to the network.
//   WAGO_ENABLED               "1" turns the whole WAGO module on (feature flag; off = every route answers 404)
//   WAGO_SUPABASE_URL          https://<project>.supabase.co
//   WAGO_SUPABASE_SERVICE_KEY  service-role key (server only; this schema is deny-all for browser keys)
//   WAGO_SESSION_SECRET        32+ random characters, signs sign-in sessions
//   WAGO_BLOCKLIST             optional, comma-separated extra words that send a nickname/bio to review
// Collection addresses and the DAS RPC come from the existing Passport variables (see api/_lib/passport.js).
const SESSION_TTL_MS = 12 * 60 * 60 * 1000;
const NONCE_TTL_MS = 5 * 60 * 1000;

function wagoConfig(env = process.env) {
  const t = (k) => (env[k] || "").trim();
  const url = t("WAGO_SUPABASE_URL").replace(/\/+$/, ""), key = t("WAGO_SUPABASE_SERVICE_KEY"), secret = t("WAGO_SESSION_SECRET");
  const missing = [];
  if (!/^https:\/\//.test(url)) missing.push("WAGO_SUPABASE_URL");
  if (!key) missing.push("WAGO_SUPABASE_SERVICE_KEY");
  if (secret.length < 32) missing.push("WAGO_SESSION_SECRET");
  return {
    enabled: t("WAGO_ENABLED") === "1",
    supabaseUrl: url, serviceKey: key, sessionSecret: secret,
    blocklist: t("WAGO_BLOCKLIST").split(",").map((s) => s.trim().toLowerCase()).filter(Boolean),
    missing, ok: missing.length === 0,
  };
}

module.exports = { wagoConfig, SESSION_TTL_MS, NONCE_TTL_MS };
