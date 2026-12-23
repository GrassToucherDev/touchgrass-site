// Network layer only: talks to /api/wago/*. No DOM here.
let token = null;
export const setToken = (t) => { token = t; };
export async function call(path, method, body) {
  const r = await fetch(`/api/wago/${path}`, { method, headers: { "content-type": "application/json", ...(token ? { authorization: `Bearer ${token}` } : {}) }, body: body ? JSON.stringify(body) : undefined });
  let j = {}; try { j = await r.json(); } catch {}
  if (!r.ok) throw Object.assign(new Error(j.error || "Something went wrong."), { status: r.status, field: j.field });
  return j;
}
export const api = {
  nonce: (wallet) => call("nonce", "POST", { wallet }),
  login: (b) => call("login", "POST", b),
  adminLogin: (b) => call("admin-login", "POST", b),
  admin: (action, body = {}) => call("admin", "POST", { action, ...body }),
  me: () => call("me", "GET"),
  saveProfile: (b) => call("profile", "POST", b),
  setPrimary: (mint) => call("primary", "POST", { mint }),
  stamps: (mint) => call(`stamps?mint=${encodeURIComponent(mint)}`, "GET"),
  setFeatured: (mint, slugs) => call("featured", "POST", { mint, slugs }),
};
