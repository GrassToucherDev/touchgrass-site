// Fixed-window rate limit stored in the database, so it holds across serverless instances.
// If the database is unreachable the request is allowed (fail open): these limits stop abuse, not outages.
async function hit(db, key, { limit, windowMs, now = Date.now() }) {
  const windowStart = new Date(Math.floor(now / windowMs) * windowMs).toISOString();
  try {
    const hits = await db.rpc("bump_rate_limit", { p_key: key, p_window_start: windowStart });
    return { allowed: Number(hits) <= limit, hits: Number(hits) };
  } catch (e) {
    console.error("[wago] rate limit unavailable:", e && e.message);
    return { allowed: true, hits: 0, degraded: true };
  }
}
module.exports = { hit };
