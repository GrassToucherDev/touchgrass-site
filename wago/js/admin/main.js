// WAGO admin controller. Signs in with an admin wallet (allowlist is checked by the server on every call).
import { api, setToken } from "../api.js";
import { detect, signIn } from "../wallet.js";
import * as V from "./views.js";

const root = document.getElementById("admin-root");
const S = { phase: "signin", note: "", role: null, tab: "find", msg: "", msgBad: false, busy: false, number: "", found: undefined, awardable: [], stampList: [], form: null, mod: [], audit: [] };

function render() {
  if (S.phase === "signin") return root.replaceChildren(V.signin(act, detect(), S.note));
  const body = S.tab === "find" ? V.find(S, act) : S.tab === "stamps" ? V.stamps(S, act) : S.tab === "moderation" ? V.moderation(S, act) : V.activity(S);
  root.replaceChildren(V.shell(S, act, body));
}
const say = (msg, bad = false) => { S.msg = msg; S.msgBad = bad; };
async function guard(fn) { S.busy = true; render(); try { await fn(); } catch (e) { say(e.message, true); if (e.status === 401 || e.status === 403) { if (e.status === 401) act.signOut(); } } S.busy = false; render(); }

async function load(tab) {
  if (tab === "stamps") { S.stampList = (await api.admin("stamps.list")).stamps; }
  if (tab === "find") { S.awardable = (await api.admin("stamps.list")).stamps.filter((s) => s.status === "active" && s.issuance === "manual"); }
  if (tab === "moderation") { S.mod = (await api.admin("moderation.list")).items; }
  if (tab === "activity") { S.audit = (await api.admin("audit.recent")).entries; }
}

const act = {
  async signIn(w) {
    S.note = ""; render();
    try {
      const r = await signIn(w, (wallet) => api.nonce(wallet));
      const d = await api.adminLogin(r);
      setToken(d.token); S.role = d.role; S.phase = "app"; S.tab = d.role === "admin" ? "find" : "moderation"; render(); await guard(() => load(S.tab)); return;
    } catch (e) { S.note = e.message; if (e.status === 404) S.note = "Admin isn\u2019t switched on yet."; }
    render();
  },
  signOut() { setToken(null); S.phase = "signin"; S.role = null; render(); },
  tab(t) { S.tab = t; S.msg = ""; S.form = null; guard(() => load(t)); },
  search(n) { S.number = n; S.msg = ""; guard(async () => { const r = await api.admin("search", { number: Number(n) }); S.found = r.character ? r : null; }); },
  award(mint, slug, awardKey, sourceRef) { guard(async () => { await api.admin("stamp.award", { mint, slug, awardKey, sourceRef }); const r = await api.admin("search", { number: Number(S.number) }); S.found = r; say("Stamp awarded."); }); },
  revoke(mint, slug, awardKey, reason) { guard(async () => { await api.admin("stamp.revoke", { mint, slug, awardKey, reason }); S.found = await api.admin("search", { number: Number(S.number) }); say("Stamp revoked."); }); },
  editStamp(s) { S.form = s; render(); },
  saveStamp(stamp) { guard(async () => { const r = await api.admin("stamps.save", { stamp }); S.form = null; await load("stamps"); say(r.created ? "Stamp created." : "Stamp updated."); }); },
  decide(mint, decision) { guard(async () => { await api.admin("moderation.decide", { mint, decision }); await load("moderation"); say(decision === "approve" ? "Approved." : "Rejected and cleared."); }); },
};

render();
setTimeout(() => { if (S.phase === "signin") render(); }, 700); // wallet extensions inject a moment after load
