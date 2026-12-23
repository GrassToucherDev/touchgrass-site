// Nickname and bio rules. Pure functions, no I/O, easy to test.
// Outcome per field: { ok:true, value, review:'ok' }      -> saved and shown
//                    { ok:true, value, review:'pending' } -> saved but hidden until an admin approves
//                    { ok:false, error }                  -> refused, nothing saved
// Hard rejects: wallet addresses, links, handles, emails, tickers. Soft flag (review): blocklisted words and
// investment/giveaway language. Terms live in WAGO_BLOCKLIST so they can change without a deploy of code.
const BASE58_RUN = /[1-9A-HJ-NP-Za-km-z]{32,44}/;
const LINKISH = /(https?:\/\/|www\.|\b[a-z0-9-]+\.(com|io|xyz|app|gg|me|co|net|org|sol|fun|today|ly|link)\b|@\w|\S+@\S+\.\S+|\$[a-z]{2,10}\b)/i;
const INVESTMENT = /\b(guaranteed?|airdrop|giveaway|floor price|financial advice|100x|1000x|to the moon|pump(ing)?|presale|whitelist spot|dm me)\b/i;
const ALLOWED_NICK = /^[\p{L}\p{N}\p{M} \-_'.!]+$/u;
const ALLOWED_BIO = /^[\p{L}\p{N}\p{M}\p{P}\p{Zs}\p{Extended_Pictographic}\u200d\ufe0f]*$/u;

function clean(input) {
  return String(input == null ? "" : input).normalize("NFKC")
    .replace(/[\p{Cc}\p{Cf}]/gu, (c) => (c === "\u200d" || c === "\ufe0f" ? c : ""))
    .replace(/\s+/g, " ").trim();
}
const leet = (s) => s.toLowerCase().replace(/0/g, "o").replace(/[1!|]/g, "i").replace(/3/g, "e").replace(/[4@]/g, "a").replace(/5/g, "s").replace(/7/g, "t").replace(/[^a-z]/g, "");

function check(text, { max, allowed, blocklist }) {
  if (text && !allowed.test(text)) return { ok: false, error: "That contains characters we can't show." };
  if (BASE58_RUN.test(text.replace(/\s/g, ""))) return { ok: false, error: "Please don't include a wallet address." };
  if (text.length > max) return { ok: false, error: `Keep it to ${max} characters or fewer.` };
  if (LINKISH.test(text)) return { ok: false, error: "No links, handles or tickers please." };
  const squashed = leet(text);
  const flagged = INVESTMENT.test(text) || blocklist.some((w) => w && (squashed.includes(leet(w)) || text.toLowerCase().includes(w)));
  return { ok: true, review: flagged ? "pending" : "ok" };
}

function checkNickname(input, { blocklist = [] } = {}) {
  const value = clean(input);
  if (!value) return { ok: true, value: null, review: "ok" };
  if (value.length < 2) return { ok: false, error: "Use at least 2 characters." };
  const r = check(value, { max: 24, allowed: ALLOWED_NICK, blocklist });
  return r.ok ? { ok: true, value, review: r.review } : r;
}

function checkBio(input, { blocklist = [] } = {}) {
  const value = clean(input);
  if (!value) return { ok: true, value: null, review: "ok" };
  const r = check(value, { max: 280, allowed: ALLOWED_BIO, blocklist });
  return r.ok ? { ok: true, value, review: r.review } : r;
}

module.exports = { checkNickname, checkBio, clean };
