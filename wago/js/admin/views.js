// Admin presentation only: turns state into DOM and calls back through `act`. All text is set as text, never HTML.
import { h } from "../dom.js";
import { bulkPanel } from "./events.js";

const CATS = [["origins", "Origins"], ["outdoors", "Outdoors"], ["community", "Community"], ["environmental_impact", "Environmental impact"], ["brand_appearances", "Brand appearances"], ["seasonal", "Seasonal"]];
const RARITY = ["common", "uncommon", "rare", "legendary"], STATUS = ["draft", "active", "retired"];
const SOURCES = { automatic: [["onchain", "On-chain ownership"], ["proof_of_grass", "Proof of Grass"], ["harvest", "Harvest"], ["studio", "Studio export"]], manual: [["admin_review", "Admin review"], ["event_code", "Event code"]] };
const date = (iso) => (iso ? String(iso).slice(0, 10) : "");
const when = (iso) => { try { return new Date(iso).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" }); } catch { return ""; } };

export function signin(act, wallets, note) {
  return h("section", { class: "wg-panel" }, h("h1", { class: "wg-h1" }, "WAGO admin"),
    h("p", { class: "wg-p" }, "Sign in with an admin wallet. You\u2019ll sign a free message; no transaction."),
    wallets.length ? h("div", { class: "wg-row" }, wallets.map((w) => h("button", { class: "wg-btn", onclick: () => act.signIn(w) }, `Connect ${w.name}`)))
      : h("p", { class: "wg-fine" }, "No Solana wallet found in this browser."),
    note && h("p", { class: "wg-err", role: "alert" }, note));
}

export function shell(S, act, body) {
  const tabs = S.role === "admin" ? [["find", "Find a WAGO"], ["stamps", "Stamps"], ["events", "Events"], ["sets", "Sets"], ["studio", "Studio"], ["moderation", "Moderation"], ["activity", "Activity"]] : [["moderation", "Moderation"]];
  return h("div", null,
    h("div", { class: "wg-head" }, h("h1", { class: "wg-h1" }, "WAGO admin"), h("button", { class: "wg-link", onclick: act.signOut }, `Sign out (${S.role})`)),
    h("div", { class: "wg-tabs", role: "group", "aria-label": "Sections" }, tabs.map(([k, l]) => h("button", { class: "wg-tab", "aria-pressed": String(S.tab === k), onclick: () => act.tab(k) }, l))),
    S.msg && h("p", { class: S.msgBad ? "wg-err" : "wg-ok", role: "status" }, S.msg),
    body);
}

export function find(S, act) {
  const num = h("input", { class: "wg-in", id: "ad-num", type: "number", min: "1", max: "999", inputmode: "numeric", placeholder: "WAGO number", value: S.number || "" });
  const f = S.found;
  return h("section", { class: "wg-panel" }, h("h2", { class: "wg-h2" }, "Find a WAGO"),
    h("div", { class: "wg-row" }, h("div", { style: "flex:1 1 160px" }, num), h("button", { class: "wg-btn", onclick: () => act.search(num.value) }, "Search")),
    f === null && h("p", { class: "wg-fine" }, "That WAGO hasn\u2019t been claimed yet (a WAGO appears here after its holder signs in once)."),
    f && character(S, act));
}

function character(S, act) {
  const c = S.found.character, awards = S.found.awards;
  const reason = h("input", { class: "wg-in", placeholder: "Reason for revoking (required)", "aria-label": "Revoke reason" });
  const pick = h("select", { class: "wg-in", "aria-label": "Stamp to award" }, h("option", { value: "" }, "Choose a stamp\u2026"), (S.awardable || []).map((s) => h("option", { value: s.slug }, `${s.title}${s.repeatable ? " (repeatable)" : ""}`)));
  const key = h("input", { class: "wg-in", placeholder: "Award key, e.g. spring-walk (repeatable stamps only)", "aria-label": "Award key" });
  const ref = h("input", { class: "wg-in", placeholder: "What verified it (event, review, link)", "aria-label": "Verification note" });
  return h("div", null,
    h("div", { class: "wg-edit", style: "margin-top:16px" }, h("img", { class: "wg-art", src: c.image, alt: `WAGO #${c.number}`, width: "320", height: "320" }),
      h("div", null, h("h3", { class: "wg-h2" }, `WAGO #${c.number}`),
        h("p", { class: "wg-fine" }, "Holder wallet: ", h("code", null, c.ownerWallet)),
        h("p", null, h("b", null, "Nickname: "), c.nickname || "none", h("br"), h("b", null, "Bio: "), c.bio || "none"),
        h("p", null, h("span", { class: `wg-chip s-${c.textReview === "ok" ? "active" : c.textReview === "pending" ? "draft" : "retired"}` }, `text ${c.textReview}`)))),
    h("h3", { class: "wg-h3" }, "Stamps earned"),
    awards.length ? h("div", { class: "wg-scroll" }, h("table", { class: "wg-table" }, h("thead", null, h("tr", null, ["Stamp", "When", "By", "Verified by", ""].map((t) => h("th", null, t)))),
      h("tbody", null, awards.map((a) => h("tr", null, h("td", null, a.title || a.slug, a.key !== "once" && ` (${a.key})`, a.holderBound && " (stays with the holder)"), h("td", null, when(a.at)), h("td", null, a.by.length > 14 ? a.by.slice(0, 6) + "\u2026" + a.by.slice(-4) : a.by), h("td", null, a.ref),
        h("td", null, h("button", { class: "wg-btn wg-btn-sm wg-ghost", onclick: () => act.revoke(a.mint || c.mint, a.slug, a.key, reason.value) }, "Revoke"))))))) : h("p", { class: "wg-fine" }, "None yet."),
    awards.length > 0 && h("div", { style: "margin-top:10px" }, reason),
    h("h3", { class: "wg-h3" }, "Award a stamp"),
    h("div", { class: "wg-form" }, h("div", null, pick), h("div", null, key), h("div", { class: "wide" }, ref)),
    h("p", { class: "wg-fine" }, "Only manual stamps can be awarded by hand. Automatic ones are issued by the system after it checks their source."),
    h("button", { class: "wg-btn", disabled: S.busy, onclick: () => act.award(c.mint, pick.value, key.value, ref.value) }, "Award stamp"));
}

export function stamps(S, act) {
  return h("section", { class: "wg-panel" }, h("div", { class: "wg-row", style: "justify-content:space-between" }, h("h2", { class: "wg-h2" }, "Stamps"), h("button", { class: "wg-btn wg-btn-sm", onclick: () => act.editStamp({}) }, "New stamp")),
    S.form && stampForm(S, act),
    bulkPanel(S, act),
    h("div", { class: "wg-scroll" }, h("table", { class: "wg-table" }, h("thead", null, h("tr", null, ["Stamp", "Category", "Issued", "Verified by", "Status", ""].map((t) => h("th", null, t)))),
      h("tbody", null, (S.stampList || []).map((s) => h("tr", null, h("td", null, h("span", { style: "display:inline-flex;align-items:center;gap:10px" }, h("img", { src: `/wago/stamps/${s.art_key || s.slug}.webp`, alt: "", width: "36", height: "36", onerror: (e) => e.target.remove() }), s.title, s.hidden && " (hidden)", s.bound_to === "holder" && " (holder)")), h("td", null, (CATS.find((c) => c[0] === s.category) || [])[1]), h("td", null, s.issuance), h("td", null, s.verification_source),
        h("td", null, h("span", { class: `wg-chip s-${s.status}` }, s.status)), h("td", null, h("button", { class: "wg-link", onclick: () => act.editStamp(s) }, "Edit"))))))));
}

function stampForm(S, act) {
  const f = S.form, isNew = !f.slug;
  const inp = (id, label, v, attrs = {}) => [h("label", { class: "wg-lbl", for: id }, label), h("input", { class: "wg-in", id, value: v == null ? "" : v, ...attrs })];
  const sel = (id, label, opts, v) => [h("label", { class: "wg-lbl", for: id }, label), h("select", { class: "wg-in", id }, opts.map(([val, text]) => h("option", { value: val, ...(val === v ? { selected: true } : {}) }, text)))];
  const g = (id) => document.getElementById(id);
  const issuance = sel("sf-issuance", "Issued", [["manual", "Manually, by an admin"], ["automatic", "Automatically, by the system"]], f.issuance || "manual");
  const source = sel("sf-source", "Verified by", SOURCES[f.issuance || "manual"], f.verification_source);
  issuance[1].addEventListener("change", () => { const sb = g("sf-source"); sb.replaceChildren(...SOURCES[g("sf-issuance").value].map(([v, t]) => h("option", { value: v }, t))); });
  const read = () => ({ slug: g("sf-slug").value, title: g("sf-title").value, category: g("sf-cat").value, rarity: g("sf-rar").value, description: g("sf-desc").value, requirement: g("sf-req").value,
    issuance: g("sf-issuance").value, verification_source: g("sf-source").value, status: g("sf-status").value, bound_to: g("sf-bound").value, hidden: g("sf-hidden").checked, repeatable: g("sf-rep").checked,
    campaign: g("sf-camp").value, art_key: g("sf-art").value, sort_order: g("sf-sort").value, seasonal_start: g("sf-ss").value, seasonal_end: g("sf-se").value, expires_at: g("sf-exp").value });
  return h("div", { style: "margin:12px 0 22px;padding:16px;border-radius:18px;background:rgba(18,64,42,.07)" }, h("h3", { class: "wg-h2" }, isNew ? "New stamp" : `Edit: ${f.title}`),
    h("div", { class: "wg-form" },
      h("div", null, inp("sf-slug", "Slug (can't change later)", f.slug, isNew ? { maxlength: "40" } : { readonly: true })), h("div", null, inp("sf-title", "Title", f.title, { maxlength: "60" })),
      h("div", null, sel("sf-cat", "Category", CATS, f.category || "origins")), h("div", null, sel("sf-rar", "Rarity", RARITY.map((r) => [r, r]), f.rarity || "common")),
      h("div", { class: "wide" }, inp("sf-desc", "Description", f.description, { maxlength: "300" })), h("div", { class: "wide" }, inp("sf-req", "How to unlock (holders see this)", f.requirement, { maxlength: "200" })),
      h("div", null, issuance), h("div", null, source), h("div", null, sel("sf-bound", "Stays with", [["nft", "The WAGO (goes to a buyer)"], ["nft_owner", "The WAGO, but cleared when it is sold"], ["holder", "The holder (stays with their wallet)"]], f.bound_to || "nft")),
      h("div", null, sel("sf-status", "Status", STATUS.map((r) => [r, r]), f.status || "draft")),
      h("div", null, inp("sf-camp", "Campaign or event (optional)", f.campaign, { maxlength: "60" })), h("div", null, inp("sf-art", "Artwork key (optional)", f.art_key, { placeholder: "e.g. origins/first-steps" })),
      h("div", null, inp("sf-sort", "Sort order", f.sort_order == null ? 0 : f.sort_order, { type: "number" })),
      h("div", null, inp("sf-ss", "Available from (optional)", date(f.seasonal_start), { type: "date" })), h("div", null, inp("sf-se", "Available until (optional)", date(f.seasonal_end), { type: "date" })), h("div", null, inp("sf-exp", "Stop issuing after (optional)", date(f.expires_at), { type: "date" }))),
    h("label", { class: "wg-check" }, h("input", { type: "checkbox", id: "sf-hidden", ...(f.hidden ? { checked: true } : {}) }), "Hidden until earned"),
    h("label", { class: "wg-check" }, h("input", { type: "checkbox", id: "sf-rep", ...(f.repeatable ? { checked: true } : {}) }), "Repeatable (once per award key, e.g. once per event)"),
    h("div", { class: "wg-row", style: "margin-top:14px" }, h("button", { class: "wg-btn", disabled: S.busy, onclick: () => act.saveStamp(read()) }, "Save stamp"), h("button", { class: "wg-btn wg-ghost", onclick: () => act.editStamp(null) }, "Cancel")),
    h("p", { class: "wg-fine" }, "Stamps carry no financial value. Retire a stamp instead of deleting it: holders keep what they earned."));
}

export function moderation(S, act) {
  const items = S.mod || [];
  return h("section", { class: "wg-panel" }, h("h2", { class: "wg-h2" }, "Waiting for review"),
    !items.length && h("p", { class: "wg-p" }, "Nothing waiting."),
    items.map((c) => h("div", { style: "display:grid;grid-template-columns:72px 1fr;gap:14px;align-items:start;margin:14px 0" }, h("img", { src: c.image, alt: `WAGO #${c.number}`, width: "72", height: "72", style: "border-radius:12px" }),
      h("div", null, h("b", null, `WAGO #${c.number}`), h("p", { class: "wg-p", style: "margin:4px 0" }, `Nickname: ${c.nickname || "none"}`, h("br"), `Bio: ${c.bio || "none"}`),
        h("div", { class: "wg-row" }, h("button", { class: "wg-btn wg-btn-sm", disabled: S.busy, onclick: () => act.decide(c.mint, "approve") }, "Approve"), h("button", { class: "wg-btn wg-btn-sm wg-ghost", disabled: S.busy, onclick: () => act.decide(c.mint, "reject") }, "Reject and clear")))))); 
}

export function activity(S) {
  return h("section", { class: "wg-panel" }, h("h2", { class: "wg-h2" }, "Recent activity"),
    h("div", { class: "wg-scroll" }, h("table", { class: "wg-table" }, h("thead", null, h("tr", null, ["When", "Who", "Action", "Target"].map((t) => h("th", null, t)))),
      h("tbody", null, (S.audit || []).map((e) => h("tr", null, h("td", null, when(e.at)), h("td", null, String(e.actor).length > 14 ? String(e.actor).slice(0, 6) + "\u2026" + String(e.actor).slice(-4) : e.actor), h("td", null, e.action), h("td", null, e.target ? String(e.target).slice(0, 10) : "")))))));
}
