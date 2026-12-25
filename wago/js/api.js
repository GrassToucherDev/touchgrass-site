// Network layer only: talks to /api/wago/*. No DOM here.
let token = null;
export const setToken = (t) => { token = t; };
// Authenticated binary download (used for the portrait). Same bearer token as the JSON calls.
export async function getBlob(path) {
  const r = await fetch(path, { headers: token ? { authorization: `Bearer ${token}` } : {} });
  if (!r.ok) { let j = {}; try { j = await r.json(); } catch {} throw Object.assign(new Error(j.error || "Couldn\u2019t load the image."), { status: r.status }); }
  return r.blob();
}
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
  redeem: (mint, code) => call("redeem", "POST", { mint, code }),
  studioExport: (mint) => call("studio-export", "POST", { mint }),
};
