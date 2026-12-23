// Minimal Supabase (PostgREST) client for the `wago` schema. No dependencies: plain fetch.
// All business logic lives in the other lib/wago modules; this file only moves rows.
// Moving WAGO to its own Supabase project later means changing two environment variables.
const SAFE = /^[A-Za-z0-9_\-.:]+$/;

function createDb(cfg, { fetchImpl = fetch } = {}) {
  async function call(method, path, { query, body, prefer } = {}) {
    const url = `${cfg.supabaseUrl}/rest/v1/${path}${query ? "?" + query : ""}`;
    const ctrl = new AbortController(), timer = setTimeout(() => ctrl.abort(), 6000);
    try {
      const r = await fetchImpl(url, {
        method, signal: ctrl.signal,
        headers: {
          apikey: cfg.serviceKey, authorization: `Bearer ${cfg.serviceKey}`, "content-type": "application/json",
          "accept-profile": "wago", "content-profile": "wago", ...(prefer ? { prefer } : {}),
        },
        body: body === undefined ? undefined : JSON.stringify(body),
      });
      const text = await r.text();
      if (!r.ok) throw new Error(`db ${method} ${path} ${r.status}`);
      return text ? JSON.parse(text) : null;
    } catch (e) {
      throw new Error(e && e.name === "AbortError" ? `db ${method} ${path} timed out` : String((e && e.message) || e));
    } finally { clearTimeout(timer); }
  }
  // Filter values are always addresses, numbers or slugs; anything else is refused instead of escaped.
  const eq = (v) => { const s = String(v); if (!SAFE.test(s)) throw new Error("unsafe filter value"); return "eq." + s; };
  return {
    eq,
    select: (table, filters = {}, { select = "*", limit, order } = {}) => {
      const q = new URLSearchParams({ select });
      for (const [k, v] of Object.entries(filters)) q.set(k, v);
      if (limit) q.set("limit", String(limit));
      if (order) q.set("order", order);
      return call("GET", table, { query: q.toString() });
    },
    insert: (table, rows, { upsertOn } = {}) =>
      call("POST", table, { body: rows, query: upsertOn ? `on_conflict=${upsertOn}` : undefined, prefer: `return=representation${upsertOn ? ",resolution=merge-duplicates" : ""}` }),
    patch: (table, filters, body) => {
      const q = new URLSearchParams(filters);
      return call("PATCH", table, { query: q.toString(), body, prefer: "return=representation" });
    },
    remove: (table, filters) => call("DELETE", table, { query: new URLSearchParams(filters).toString(), prefer: "return=representation" }),
    rpc: (fn, args) => call("POST", `rpc/${fn}`, { body: args }),
  };
}

module.exports = { createDb };
