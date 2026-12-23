// Run with: node --test tests/wago.test.js
const { test } = require("node:test");
const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const { checkNickname, checkBio } = require("../lib/wago/moderation");
const S = require("../lib/wago/session");
const P = require("../lib/wago/profiles");
const { originsHeldBy } = require("../lib/wago/ownership");
const { characterPage, esc } = require("../lib/wago/render");
const { wagoConfig } = require("../lib/wago/config");
const { toDashboard } = require("../lib/wago/view");

const B58 = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";
function b58(buf) { let n = BigInt("0x" + buf.toString("hex")), s = ""; while (n > 0n) { s = B58[Number(n % 58n)] + s; n /= 58n; } for (const b of buf) { if (b === 0) s = "1" + s; else break; } return s; }
function newWallet() {
  const { publicKey, privateKey } = crypto.generateKeyPairSync("ed25519");
  const raw = publicKey.export({ format: "der", type: "spki" }).subarray(-32);
  return { address: b58(raw), sign: (msg) => crypto.sign(null, Buffer.from(msg), privateKey).toString("base64") };
}

// Minimal in-memory stand-in for lib/wago/db.js (supports eq., in.(), is.null).
function fakeDb(seed = {}) {
  const t = { characters: [], accounts: [], login_nonces: [], audit_log: [], ...seed };
  const match = (row, f) => Object.entries(f).every(([k, v]) => k === "select" || k === "limit" || k === "order" ? true
    : v.startsWith("eq.") ? String(row[k]) === v.slice(3) : v.startsWith("in.(") ? v.slice(4, -1).split(",").includes(String(row[k])) : v === "is.null" ? row[k] == null : true);
  return {
    t, eq: (v) => "eq." + v,
    async select(tb, f = {}) { return t[tb].filter((r) => match(r, f)).map((r) => ({ ...r })); },
    async insert(tb, rows, { upsertOn } = {}) { for (const r of rows) { const i = upsertOn ? t[tb].findIndex((x) => x[upsertOn] === r[upsertOn]) : -1; if (i >= 0) Object.assign(t[tb][i], r); else t[tb].push({ text_review: "ok", featured_stamps: [], is_public: true, ...r }); } return rows; },
    async patch(tb, f, body) { const hit = t[tb].filter((r) => match(r, f)); hit.forEach((r) => Object.assign(r, body)); return hit; },
    async rpc() { return 1; },
  };
}

test("config: off unless WAGO_ENABLED=1, and says what is missing", () => {
  assert.equal(wagoConfig({}).enabled, false);
  const c = wagoConfig({ WAGO_ENABLED: "1" });
  assert.equal(c.ok, false); assert.deepEqual(c.missing, ["WAGO_SUPABASE_URL", "WAGO_SUPABASE_SERVICE_KEY", "WAGO_SESSION_SECRET"]);
  assert.equal(wagoConfig({ WAGO_ENABLED: "1", WAGO_SUPABASE_URL: "https://x.supabase.co", WAGO_SUPABASE_SERVICE_KEY: "k", WAGO_SESSION_SECRET: "s".repeat(32) }).ok, true);
});

test("nickname: accepts normal names, rejects wallets, links, handles, tickers", () => {
  assert.deepEqual(checkNickname("  Captain   Clover "), { ok: true, value: "Captain Clover", review: "ok" });
  assert.equal(checkNickname("").value, null);
  for (const bad of ["7xKXtg2CW87d97TXJSDpbD5jBkheTqA83TZRuJosgAsU", "visit touchgrass.today", "@someone", "$GRASS", "a@b.com", "x"]) assert.equal(checkNickname(bad).ok, false, bad);
  assert.equal(checkNickname("a".repeat(25)).ok, false);
});
test("nickname: invisible and bidi characters are stripped, odd symbols refused", () => {
  assert.equal(checkNickname("Gr\u200bass\u202e").value, "Grass");
  assert.equal(checkNickname("<b>hi</b>").ok, false);
});
test("moderation: blocklist and investment language go to review, not live", () => {
  assert.equal(checkNickname("B4dw0rd", { blocklist: ["badword"] }).review, "pending");
  assert.equal(checkBio("Guaranteed 100x, dm me").review, "pending");
  assert.equal(checkBio("Loves long walks and sunsets \ud83c\udf05").review, "ok");
  assert.equal(checkBio("x".repeat(281)).ok, false);
});

test("sign-in: a real signature redeems once, forged or replayed ones fail", async () => {
  const db = fakeDb(), w = newWallet();
  const { nonce, message } = await S.createChallenge(db, w.address);
  assert.match(message, new RegExp(`Wallet: ${w.address}`));
  const sig = w.sign(message);
  await assert.rejects(S.redeemChallenge(db, { wallet: w.address, nonce, signature: newWallet().sign(message) }), /Sign-in failed/);
  assert.equal(await S.redeemChallenge(db, { wallet: w.address, nonce, signature: sig }), w.address);
  await assert.rejects(S.redeemChallenge(db, { wallet: w.address, nonce, signature: sig }), /expired|already/);
});
test("sign-in: expired challenge is refused", async () => {
  const db = fakeDb(), w = newWallet();
  const { nonce, message } = await S.createChallenge(db, w.address, { now: Date.now() - 10 * 60 * 1000 });
  await assert.rejects(S.redeemChallenge(db, { wallet: w.address, nonce, signature: w.sign(message) }), /expired/);
});
test("session token: valid, tampered, expired", () => {
  const w = newWallet().address, secret = "s".repeat(32);
  const { token } = S.signToken(secret, w);
  assert.equal(S.verifyToken(secret, token), w);
  assert.equal(S.verifyToken("other".repeat(8), token), null);
  assert.equal(S.verifyToken(secret, token.slice(0, -2) + "xx"), null);
  assert.equal(S.verifyToken(secret, S.signToken(secret, w, { now: Date.now() - 99999999 }).token), null);
  assert.equal(S.verifyToken(secret, ""), null);
});

const ORI = "BjEWJWPEeZPkmQTKHz8oXtRtE82yqp1TrKzq7GmYgA2N", OTHER = "8kDqxcvuiGhTA1qDfa9v4rsuxFHQwuQhwWWaauNZy2BT";
const env = { PASSPORT_DAS_RPC_URL: "https://rpc.example/?api-key=SECRET123", WAGO_ORIGINS_COLLECTION: ORI, SCREEN_TOUCHERS_COLLECTION: OTHER };
const asset = (id, col, owner, name) => ({ id, ownership: { owner }, grouping: [{ group_key: "collection", group_value: col }], content: { metadata: { name }, links: { image: `https://cdn.example/${id}.png` } } });
test("ownership: only Origins count, numbered, sorted; Screen Touchers ignored", async () => {
  const w = newWallet().address;
  const items = [asset("m427", ORI, w, "WAGO Origins #427"), asset("m5", ORI, w, "WAGO Origins #5"), asset("st1", OTHER, w, "Screen Toucher #1"), asset("x", ORI, "someoneElse", "WAGO Origins #9")];
  const fetchImpl = async () => ({ ok: true, status: 200, json: async () => ({ result: { items } }) });
  const held = await originsHeldBy(w, { env, fetchImpl });
  assert.deepEqual(held.map((h) => h.number), [5, 427]);
});

test("profiles: first sync creates rows; a transferred mint loses the old owner's text", async () => {
  const db = fakeDb(), a = newWallet().address, b = newWallet().address;
  const held = [{ mint: "m427", number: 427, name: "WAGO Origins #427", image: "https://cdn.example/427.png" }];
  await P.syncHoldings(db, a, held);
  db.t.characters[0].nickname = "Old Owner"; db.t.characters[0].bio = "hi";
  await P.syncHoldings(db, b, held);
  const row = db.t.characters[0];
  assert.equal(row.owner_wallet, b); assert.equal(row.nickname, null); assert.equal(row.bio, null);
  assert.ok(db.t.audit_log.some((x) => x.action === "character.owner_changed"));
});
test("profiles: edits need the row, a live owner match, and fail closed if the chain is unreachable", async () => {
  const db = fakeDb(), a = newWallet().address, other = newWallet().address;
  await P.syncHoldings(db, a, [{ mint: "m1", number: 1, name: "WAGO Origins #1", image: "https://cdn.example/1.png" }]);
  const ok = { verifyOwner: async () => ({ verified: true, owner: a }) };
  assert.equal((await P.updateText(db, a, "m1", { nickname: "Sprout", bio: "hello" }, ok)).review, "ok");
  assert.equal(db.t.characters[0].nickname, "Sprout");
  await assert.rejects(P.updateText(db, other, "m1", { nickname: "Thief" }, ok), /isn't in your wallet/);
  await assert.rejects(P.updateText(db, a, "m1", { nickname: "Sprout" }, { verifyOwner: async () => ({ verified: true, owner: other }) }), /isn't in your wallet/);
  await assert.rejects(P.updateText(db, a, "m1", { nickname: "Sprout" }, { verifyOwner: async () => { throw new Error("rpc down"); } }), /Can't confirm ownership/);
  await assert.rejects(P.updateText(db, a, "m1", { nickname: "7xKXtg2CW87d97TXJSDpbD5jBkheTqA83TZRuJosgAsU" }, ok), /wallet address/);
});
test("profiles: primary only for a mint you hold; dashboard defaults to lowest number", async () => {
  const db = fakeDb(), a = newWallet().address;
  await P.syncHoldings(db, a, [{ mint: "m9", number: 9, name: "n", image: "i" }, { mint: "m2", number: 2, name: "n", image: "i" }]);
  await assert.rejects(P.setPrimary(db, a, "mZ"), /isn't in your wallet/);
  await P.setPrimary(db, a, "m9");
  const d = toDashboard(await db.select("characters", {}), await P.accountFor(db, a));
  assert.equal(d.primaryMint, "m9");
  assert.equal(toDashboard(d.characters.map((c) => ({ ...c, image_url: c.image, text_review: c.textReview })), { primary_mint: null }).primaryMint, "m9"); // first row; API orders by number
});
test("public profile: pending text hidden; stale owner re-checked; RPC failure serves cache", async () => {
  const db = fakeDb(), a = newWallet().address, b = newWallet().address;
  await P.syncHoldings(db, a, [{ mint: "m3", number: 3, name: "WAGO Origins #3", image: "https://cdn.example/3.png" }]);
  Object.assign(db.t.characters[0], { nickname: "Flagged", bio: "x", text_review: "pending" });
  assert.equal((await P.publicProfile(db, 3)).nickname, null);
  db.t.characters[0].text_review = "ok";
  const old = Date.now() + 2 * 24 * 3600 * 1000;
  assert.equal((await P.publicProfile(db, 3, { verifyOwner: async () => { throw new Error("down"); }, now: old })).nickname, "Flagged");
  assert.equal((await P.publicProfile(db, 3, { verifyOwner: async () => ({ verified: true, owner: b }), now: old })).nickname, null);
  assert.equal(await P.publicProfile(db, 4), null);
  assert.equal(await P.publicProfile(db, 0), null);
});
test("render: user text is escaped and the preview tags are present", () => {
  const html = characterPage({ number: 7, image: "https://cdn.example/7.png", nickname: "<script>x</script>", bio: '"><img src=x onerror=1>' });
  assert.ok(!html.includes("<script>x")); assert.ok(!html.includes("<img src=x"));
  assert.match(html, /og:image" content="https:\/\/cdn.example\/7.png"/); assert.match(html, /twitter:card/);
  assert.equal(esc("<&>\"'"), "&lt;&amp;&gt;&quot;&#39;");
});
