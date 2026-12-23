// Wallet connection and message signing. No network calls to our API here.
const WALLETS = [
  { id: "phantom", name: "Phantom", get: () => (window.phantom?.solana?.isPhantom ? window.phantom.solana : window.solana?.isPhantom ? window.solana : null) },
  { id: "solflare", name: "Solflare", get: () => (window.solflare?.isSolflare ? window.solflare : null) },
  { id: "backpack", name: "Backpack", get: () => window.backpack?.solana || null },
];
export const detect = () => WALLETS.map((w) => ({ ...w, provider: w.get() })).filter((w) => w.provider);

const b64 = (bytes) => btoa(String.fromCharCode(...bytes));
// Connects, signs the server's message, returns { wallet, signature } (base64). Costs nothing, sends no transaction.
export async function signIn(w, getChallenge) {
  const p = w.provider;
  const r = await p.connect();
  const wallet = (r?.publicKey || p.publicKey).toString();
  if (typeof p.signMessage !== "function") throw new Error(`${w.name} can\u2019t sign messages. Try Phantom or Solflare.`);
  const c = await getChallenge(wallet);
  let signed;
  try { signed = await p.signMessage(new TextEncoder().encode(c.message), "utf8"); } catch { throw new Error("Signature cancelled. Nothing was shared."); }
  return { wallet, nonce: c.nonce, signature: b64(signed.signature || signed) };
}
