// WAGO dashboard controller: owns state, wires the wallet, the API and the views together.
import { api, setToken } from "./api.js";
import { detect, signIn } from "./wallet.js";
import * as V from "./views.js";

const root = document.getElementById("wago-root");
const S = { phase: "welcome", note: "", characters: [], primaryMint: null, selected: null, busy: false, msg: "", msgBad: false };

function render() {
  root.replaceChildren(
    S.phase === "unavailable" ? V.unavailable()
    : S.phase === "welcome" ? V.welcome(act, detect(), S.note)
    : S.characters.length ? V.dashboard(S, act) : V.empty());
}
function apply(d) { S.characters = d.characters; S.primaryMint = d.primaryMint; S.selected = S.selected && d.characters.some((c) => c.mint === S.selected) ? S.selected : d.primaryMint; }

const act = {
  async signIn(w) {
    S.note = ""; render();
    try {
      const r = await signIn(w, (wallet) => api.nonce(wallet));
      const d = await api.login(r);
      setToken(d.token); apply(d); S.phase = "dash";
    } catch (e) { S.note = e.message; if (e.status === 404) S.phase = "unavailable"; }
    render();
  },
  signOut() { setToken(null); S.phase = "welcome"; S.characters = []; render(); },
  select(mint) { S.selected = mint; S.msg = ""; render(); },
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

render();
setTimeout(render, 700); // wallet extensions inject a moment after load
