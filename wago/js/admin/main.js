// WAGO admin controller. Signs in with an admin wallet (allowlist is checked by the server on every call).
import { api, setToken } from "../api.js";
import { detect, signIn } from "../wallet.js";
import * as V from "./views.js";
import { templatesTab } from "./studio.js";
import { eventsTab } from "./events.js";
import { setsTab } from "./sets.js";

const root = document.getElementById("admin-root");
const S = { phase: "signin", note: "", role: null, tab: "find", msg: "", msgBad: false, busy: false, number: "", found: undefined, awardable: [], stampList: [], form: null, tpls: [], tform: null, events: [], eform: null, sets: [], sform: null, eventStamps: [], bulkStamps: [], bulkResult: null, mod: [], audit: [] };

function render() {
  if (S.phase === "signin") return root.replaceChildren(V.signin(act, detect(), S.note));
  const body = S.tab === "find" ? V.find(S, act) : S.tab === "stamps" ? V.stamps(S, act) : S.tab === "studio" ? templatesTab(S, act) : S.tab === "events" ? eventsTab(S, act) : S.tab === "sets" ? setsTab(S, act) : S.tab === "moderation" ? V.moderation(S, act) : V.activity(S);
  root.replaceChildren(V.shell(S, act, body));
}
const say = (msg, bad = false) => { S.msg = msg; S.msgBad = bad; };
async function guard(fn) { S.busy = true; render(); try { await fn(); } catch (e) { say(e.message, true); if (e.status === 401 || e.status === 403) { if (e.status === 401) act.signOut(); } } S.busy = false; render(); }

async function load(tab) {
  if (tab === "stamps") { S.stampList = (await api.admin("stamps.list")).stamps; S.bulkStamps = S.stampList.filter((x) => x.status === "active" && x.issuance === "manual" && x.bound_to !== "holder"); S.bulkResult = null; }
  if (tab === "find") { S.awardable = (await api.admin("stamps.list")).stamps.filter((s) => s.status === "active" && s.issuance === "manual"); }
  if (tab === "events") { const [e, st] = await Promise.all([api.admin("events.list"), api.admin("stamps.list")]); S.events = e.codes; S.eventStamps = st.stamps.filter((x) => x.status === "active" && x.issuance === "manual" && x.verification_source === "event_code"); }
  if (tab === "sets") { S.sets = (await api.admin("sets.list")).sets; }
  if (tab === "studio") { S.tpls = (await api.admin("templates.list")).templates; }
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
  tab(t) { S.tab = t; S.msg = ""; S.form = null; S.tform = null; S.eform = null; S.sform = null; guard(() => load(t)); },
  search(n) { S.number = n; S.msg = ""; guard(async () => { const r = await api.admin("search", { number: Number(n) }); S.found = r.character ? r : null; }); },
  award(mint, slug, awardKey, sourceRef) { guard(async () => { await api.admin("stamp.award", { mint, slug, awardKey, sourceRef }); const r = await api.admin("search", { number: Number(S.number) }); S.found = r; say("Stamp awarded."); }); },
  revoke(mint, slug, awardKey, reason) { guard(async () => { await api.admin("stamp.revoke", { mint, slug, awardKey, reason }); S.found = await api.admin("search", { number: Number(S.number) }); say("Stamp revoked."); }); },
  editStamp(s) { S.form = s; render(); },
  saveStamp(stamp) { guard(async () => { const r = await api.admin("stamps.save", { stamp }); S.form = null; await load("stamps"); say(r.created ? "Stamp created." : "Stamp updated."); }); },
  rerender() { render(); },
  editEvent(e) { S.eform = e; S.msg = ""; render(); },
  saveEvent(ev) { guard(async () => { const r = await api.admin("events.save", { event: ev }); S.eform = null; await load("events"); say(r.created ? `Code created: ${r.code}` : "Code updated."); }); },
  editSet(x) { S.sform = x; S.msg = ""; render(); },
  saveSet(set) { guard(async () => { const r = await api.admin("sets.save", { set }); S.sform = null; await load("sets"); say(r.created ? "Set created." : "Set updated."); }); },
  bulk(slug, numbers, sourceRef) { guard(async () => { S.bulkResult = await api.admin("stamps.bulk", { slug, numbers, sourceRef }); say("Batch done."); }); },
  editTemplate(t) { S.tform = t; S.msg = ""; render(); },
  saveTemplate(f) {
    guard(async () => {
      const template = { slug: f.slug, name: f.name, category: f.category, size: f.size, status: f.status, sort_order: f.sortOrder || 0, spec: f.spec };
      // Only send art that changed: a new upload is a data: URL, null removes it, anything else (a saved image's address) is left alone.
      for (const k of ["bgArt", "overlayArt"]) { if (f[k] === null) template[k] = null; else if (typeof f[k] === "string" && f[k].startsWith("data:")) template[k] = f[k]; }
      const r = await api.admin("templates.save", { template });
      S.tform = null; await load("studio"); say(r.created ? "Template created." : "Template updated.");
    });
  },
  decide(mint, decision) { guard(async () => { await api.admin("moderation.decide", { mint, decision }); await load("moderation"); say(decision === "approve" ? "Approved." : "Rejected and cleared."); }); },
};

render();
setTimeout(() => { if (S.phase === "signin") render(); }, 700); // wallet extensions inject a moment after load
