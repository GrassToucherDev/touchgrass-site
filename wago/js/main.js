// WAGO dashboard controller: owns state, wires the wallet, the API and the views together.
import { api, setToken, setAuthLostHandler } from "./api.js";
import { detect, signIn } from "./wallet.js";
import * as V from "./views.js";
import { resetStudio } from "./studio/view.js";
import { loadMintUrl, loginOutcome } from "./states.js";

const root = document.getElementById("wago-root");
// The first-time tour is remembered per browser. Storage can be blocked, so fall back to once per page load.
const TOUR_KEY = "wago-tour-v1";
function tourSeen() { try { return localStorage.getItem(TOUR_KEY) === "1"; } catch { return false; } }
function tourDone() { try { localStorage.setItem(TOUR_KEY, "1"); } catch {} }
const S = { phase: "welcome", note: "", characters: [], primaryMint: null, selected: null, busy: false, msg: "", msgBad: false, stamps: {}, inspect: null, tab: "studio", wallet: "", lastWallet: null, tour: !tourSeen(), mint: "", checked: false, codeMsg: "", codeBad: false };

function render() {
  root.replaceChildren(
    S.phase === "unavailable" ? V.unavailable(S.mint)
    : S.phase === "down" ? V.down(act, S.note, S.wallet)
    : S.phase === "welcome" ? V.welcome(act, detect(), S.note, S.mint)
    : S.characters.length ? V.dashboard(S, act) : V.empty(S, act, S.mint));
}
function apply(d) { S.characters = d.characters; S.primaryMint = d.primaryMint; S.selected = S.selected && d.characters.some((c) => c.mint === S.selected) ? S.selected : d.primaryMint; }

// Loads one WAGO's stamp book. Stamps earned since this browser last looked get a one-time "stamp in" animation.
async function loadStamps(mint) {
  if (!mint || S.stamps[mint]) return;
  try {
    const d = await api.stamps(mint), key = `wago_seen:${mint}`;
    let seen = []; try { seen = JSON.parse(localStorage.getItem(key) || "[]"); } catch {}
    const earned = d.stamps.filter((s) => s.earned).map((s) => s.slug);
    try { localStorage.setItem(key, JSON.stringify(earned)); } catch {}
    S.stamps[mint] = { ...d, fresh: new Set(earned.filter((s) => !seen.includes(s))) };
  } catch (e) { S.stamps[mint] = { error: "Couldn\u2019t load stamps right now." }; }
  render();
}

const act = {
  tab(t) { S.tab = t; if (t === "collections" && (!S.col || S.col.error)) act.loadCollections(); render(); window.scrollTo({ top: 0 }); },
  // Sets and which pieces this wallet holds right now (reads the chain, so it can fail on its own without breaking the dashboard).
  async loadCollections() {
    S.col = { loading: true }; render();
    try { S.col = { sets: (await api.collections()).sets }; }
    catch (e) { S.col = { error: e && e.status === 429 ? "Too many tries. Wait a minute, then try again." : e && e.status === 503 ? "We couldn\u2019t read your wallet just now. Your WAGOs are fine. Try again in a minute." : (e && e.message) || "Something went wrong. Try again." }; }
    render();
  },
  async signIn(w) {
    S.note = ""; S.busy = true; render();
    try {
      const r = await signIn(w, (wallet) => api.nonce(wallet));
      S.wallet = r.wallet; S.lastWallet = w;
      const d = await api.login(r);
      setToken(d.token); apply(d); S.phase = "dash"; S.stamps = {}; S.checked = S.rechecking; S.rechecking = false; loadStamps(S.selected);
    } catch (e) { const o = loginOutcome(e); S.phase = o.phase; S.note = o.note; S.rechecking = false; }
    S.busy = false; render();
  },
  // "Check again" and "Try again": the same wallet, a fresh lookup (it asks for a free signature again)
  recheck() { if (S.lastWallet) { S.rechecking = true; return act.signIn(S.lastWallet); } S.phase = "welcome"; render(); },
  dismissTour() { S.tour = false; tourDone(); render(); },
  tourGo(t) { S.tour = false; tourDone(); act.tab(t); },
  signOut() { setToken(null); resetStudio(); S.tab = "studio"; S.phase = "welcome"; S.characters = []; S.stamps = {}; S.wallet = ""; S.lastWallet = null; S.col = null; S.checked = false; S.note = ""; render(); },
  select(mint) { S.selected = mint; S.msg = ""; S.inspect = null; render(); loadStamps(mint); },
  inspect(slug) { S.inspect = S.inspect === slug ? null : slug; render(); },
  async feature(mint, slug) {
    const d = S.stamps[mint]; if (!d) return;
    const next = d.featured.includes(slug) ? d.featured.filter((x) => x !== slug) : [...d.featured, slug];
    S.busy = true; render();
    try { const r = await api.setFeatured(mint, next); d.featured = r.featured; } catch (e) { S.msg = e.message; S.msgBad = true; }
    S.busy = false; render();
  },
  async redeem(mint, code) {
    if (!String(code || "").trim()) { S.codeMsg = "Enter the code from the event."; S.codeBad = true; return render(); }
    S.busy = true; S.codeMsg = ""; render();
    try { const r = await api.redeem(mint, code); S.codeMsg = `${r.stamp} earned from ${r.event}.`; S.codeBad = false; delete S.stamps[mint]; await loadStamps(mint); }
    catch (e) { S.codeMsg = e.message; S.codeBad = true; }
    S.busy = false; render();
  },
  async save(mint, nickname, bio) {
    S.busy = true; S.msg = ""; render();
    try { const r = await api.saveProfile({ mint, nickname, bio }); apply(await api.me()); S.msg = r.review === "pending" ? "Saved. It\u2019ll show once it\u2019s reviewed." : "Saved."; S.msgBad = false; }
    catch (e) { S.msg = e.message; S.msgBad = true; }
    S.busy = false; render();
  },
  async makePrimary(mint) {
    S.busy = true; render();
    try { await api.setPrimary(mint); apply(await api.me()); S.msg = "Primary WAGO updated."; S.msgBad = false; } catch (e) { S.msg = e.message; S.msgBad = true; }
    S.busy = false; render();
  },
};

// Studio tells us when a first image earned a stamp, so the stamp book refreshes and the new stamp animates in.
window.addEventListener("wago:stamp-earned", (e) => { const m = e.detail && e.detail.mint; if (m) { delete S.stamps[m]; loadStamps(m); } });
// A session that ends while the page is open (for example after a long time away) goes back to the connect screen with a reason.
setAuthLostHandler(() => { resetStudio(); S.phase = "welcome"; S.characters = []; S.stamps = {}; S.note = "Your session ended. Connect your wallet again to keep going."; render(); });
loadMintUrl().then((u) => { S.mint = u; render(); });
render();
setTimeout(render, 700); // wallet extensions inject a moment after load
