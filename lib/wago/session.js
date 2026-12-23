// Wallet sign-in. The collector signs a plain message (no transaction, no cost); we verify the signature with the same
// routine the Passport uses, then hand back a short-lived signed token. This is NOT a separate account system: the wallet is the identity.
const crypto = require("node:crypto");
const { verifyWalletSignature, SOLANA_ADDRESS_RE } = require("../../api/_lib/passport");
const { SESSION_TTL_MS, NONCE_TTL_MS } = require("./config");

function buildLoginMessage({ wallet, nonce, issuedAt }) {
  return ["Touch Grass \u2014 WAGO Origins", "", "Sign in to manage your WAGOs. This does not cost anything or send a transaction.", "", "Site: touchgrass.today", `Wallet: ${wallet}`, `Nonce: ${nonce}`, `Issued: ${issuedAt}`].join("\n");
}

async function createChallenge(db, wallet, { now = Date.now() } = {}) {
  if (!SOLANA_ADDRESS_RE.test(wallet || "")) throw Object.assign(new Error("Invalid wallet address."), { status: 400 });
  const nonce = crypto.randomBytes(16).toString("hex");
  const expiresAt = new Date(now + NONCE_TTL_MS);
  await db.insert("login_nonces", [{ nonce, wallet, expires_at: expiresAt.toISOString() }]);
  const issuedAt = new Date(expiresAt.getTime() - NONCE_TTL_MS).toISOString();
  return { nonce, message: buildLoginMessage({ wallet, nonce, issuedAt }) };
}

// Consumes the nonce (one use) and checks the signature. Returns the wallet on success.
async function redeemChallenge(db, { wallet, nonce, signature }, { now = Date.now() } = {}) {
  const fail = (msg = "Sign-in failed. Try again.") => Object.assign(new Error(msg), { status: 401 });
  if (!SOLANA_ADDRESS_RE.test(wallet || "") || !/^[0-9a-f]{32}$/.test(nonce || "") || typeof signature !== "string") throw fail();
  const rows = await db.select("login_nonces", { nonce: db.eq(nonce), wallet: db.eq(wallet) }, { limit: 1 });
  const row = rows && rows[0];
  if (!row || row.used_at || new Date(row.expires_at).getTime() < now) throw fail("That sign-in expired. Try again.");
  const issuedAt = new Date(new Date(row.expires_at).getTime() - NONCE_TTL_MS).toISOString();
  const message = buildLoginMessage({ wallet, nonce, issuedAt });
  if (!verifyWalletSignature({ wallet, message, signatureB64: signature })) throw fail();
  // Mark used only if still unused (guards a double-submit race).
  const claimed = await db.patch("login_nonces", { nonce: db.eq(nonce), used_at: "is.null" }, { used_at: new Date(now).toISOString() });
  if (!claimed || !claimed.length) throw fail("That sign-in was already used.");
  return wallet;
}

const b64u = (b) => Buffer.from(b).toString("base64url");
function signToken(secret, wallet, { now = Date.now(), ttl = SESSION_TTL_MS } = {}) {
  const body = b64u(JSON.stringify({ w: wallet, exp: now + ttl }));
  const sig = crypto.createHmac("sha256", secret).update(body).digest("base64url");
  return { token: `${body}.${sig}`, expiresAt: new Date(now + ttl).toISOString() };
}
// Returns the wallet, or null for anything missing, forged or expired.
function verifyToken(secret, token, { now = Date.now() } = {}) {
  try {
    const [body, sig] = String(token || "").split(".");
    if (!body || !sig) return null;
    const want = crypto.createHmac("sha256", secret).update(body).digest();
    const got = Buffer.from(sig, "base64url");
    if (got.length !== want.length || !crypto.timingSafeEqual(got, want)) return null;
    const p = JSON.parse(Buffer.from(body, "base64url").toString("utf8"));
    return p && typeof p.w === "string" && SOLANA_ADDRESS_RE.test(p.w) && p.exp > now ? p.w : null;
  } catch { return null; }
}

module.exports = { buildLoginMessage, createChallenge, redeemChallenge, signToken, verifyToken };
