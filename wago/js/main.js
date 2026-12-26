// WAGO dashboard controller: owns state, wires the wallet, the API and the views together.
import { api, setToken } from "./api.js";
import { detect, signIn } from "./wallet.js";
import * as V from "./views.js";
import { resetStudio } from "./studio/view.js";

const root = document.getElementById("wago-root");
const S = { phase: "welcome", note: "", characters: [], primaryMint: null, selected: null, busy: false, msg: "", msgBad: false, stamps: {}, inspect: null, tab: "studio", codeMsg: "", codeBad: false };

function render() {
  root.replaceChildren(
    S.phase === "unavailable" ? V.unavailable()
    : S.phase === "welcome" ? V.welcome(act, detect(), S.note)
    : S.characters.length ? V.dashboard(S, act) : V.empty());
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
  tab(t) { S.tab = t; render(); window.scrollTo({ top: 0 }); },
  async signIn(w) {
    S.note = ""; render();
    try {
      const r = await signIn(w, (wallet) => api.nonce(wallet));
      const d = await api.login(r);
      setToken(d.token); apply(d); S.phase = "dash"; S.stamps = {}; loadStamps(S.selected);
    } catch (e) { S.note = e.message; if (e.status === 404) S.phase = "unavailable"; }
    render();
  },
  signOut() { setToken(null); resetStudio(); S.tab = "studio"; S.phase = "welcome"; S.characters = []; S.stamps = {}; render(); },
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
render();
setTimeout(render, 700); // wallet extensions inject a moment after load
