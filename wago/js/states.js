// What a visitor sees when something is missing or goes wrong. Pure functions only (no DOM), so they can be tested.

// The mint link lives in /wago/mint.json so it can be switched on at launch without touching code.
// Only a plain https link is ever used.
export const safeMintUrl = (u) => { try { const x = new URL(String(u || "")); return x.protocol === "https:" ? x.href : ""; } catch { return ""; } };
let mintCache = null;
export function loadMintUrl() {
  if (!mintCache) mintCache = fetch("/wago/mint.json", { cache: "no-cache" }).then((r) => (r.ok ? r.json() : {})).then((j) => safeMintUrl(j && j.url)).catch(() => "");
  return mintCache;
}

export const X_URL = "https://x.com/XTouchGrass";
export const shortWallet = (a) => { const s = String(a || ""); return s.length > 10 ? `${s.slice(0, 4)}\u2026${s.slice(-4)}` : s; };

// Turns a sign-in failure into the screen to show.
//   phase "welcome": stay on the connect screen and show `note` under the buttons
//   phase "down":    the lookup or service failed, nothing is wrong with the wallet: show a retry screen
//   phase "unavailable": the feature is switched off
export function loginOutcome(err) {
  const status = err && err.status, msg = String((err && err.message) || "");
  if (status === 404) return { phase: "unavailable", note: "" };
  if (/^Signature cancelled/i.test(msg)) return { phase: "welcome", note: "Signature cancelled. Nothing was shared. Connect again when you\u2019re ready." };
  if (status === 429) return { phase: "welcome", note: "Too many tries in a row. Wait a minute, then connect again." };
  if (status === 503 || status === 0 || (status == null && /fetch|network|failed to load/i.test(msg))) {
    return { phase: "down", note: status === 0 || status == null ? "We couldn\u2019t reach WAGO. Check your connection and try again." : "We couldn\u2019t read the Solana network just now. Your wallet and your WAGO are fine, this is on our side." };
  }
  if (status >= 500) return { phase: "down", note: "Something went wrong on our side. Your wallet and your WAGO are fine." };
  return { phase: "welcome", note: msg || "That didn\u2019t work. Try connecting again." };
}
