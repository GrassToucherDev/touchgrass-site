// Admin: event codes (made for a real event, entered by holders who were there) and batch awards. Text only, never HTML.
import { h } from "../dom.js";

const when = (iso) => { try { return new Date(iso).toLocaleDateString(undefined, { dateStyle: "medium" }); } catch { return ""; } };
const day = (iso) => (iso ? String(iso).slice(0, 10) : "");

export function eventsTab(S, act) {
  return h("section", { class: "wg-panel" },
    h("div", { class: "wg-row", style: "justify-content:space-between" }, h("h2", { class: "wg-h2" }, "Event codes"), h("button", { class: "wg-btn wg-btn-sm", onclick: () => act.editEvent({ status: "active" }) }, "New code")),
    h("p", { class: "wg-fine" }, "Make a code for an event, then read it out or print it there. A holder who was there enters it on their dashboard and earns that event\u2019s stamp. Give it an end date and a limit so a leaked code stops working."),
    S.eform && form(S, act),
    (S.events || []).length ? h("div", { class: "wg-scroll" }, h("table", { class: "wg-table" }, h("thead", null, h("tr", null, ["Event", "Code", "Stamp", "Used", "Ends", "Status", ""].map((t) => h("th", null, t)))),
      h("tbody", null, S.events.map((e) => h("tr", null, h("td", null, e.label), h("td", null, h("span", { class: "wg-mono" }, e.code)), h("td", null, e.stamp), h("td", null, e.maxUses ? `${e.uses} of ${e.maxUses}` : String(e.uses)),
        h("td", null, e.expiresAt ? when(e.expiresAt) : "No end"), h("td", null, h("span", { class: `wg-chip s-${e.status === "active" ? "active" : "retired"}` }, e.status)),
        h("td", null, h("button", { class: "wg-link", onclick: () => act.editEvent(e) }, "Edit"))))))) : h("p", { class: "wg-fine" }, "No codes yet."));
}

function form(S, act) {
  const f = S.eform, isNew = !f.id, g = (id) => document.getElementById(id);
  const fields = (id, label, v, attrs = {}) => [h("label", { class: "wg-lbl", for: id }, label), h("input", { class: "wg-in", id, value: v == null ? "" : v, ...attrs })];
  const stamps = (S.eventStamps || []);
  const pick = h("select", { class: "wg-in", id: "ev-stamp", ...(isNew ? {} : { disabled: true }) }, h("option", { value: "" }, "Choose a stamp\u2026"), stamps.map((s) => h("option", { value: s.slug, ...(s.slug === f.stampSlug ? { selected: true } : {}) }, `${s.title}${s.bound_to === "holder" ? " (stays with the holder)" : ""}`)));
  const read = () => ({ id: f.id, label: g("ev-label").value, stampSlug: isNew ? g("ev-stamp").value : f.stampSlug, awardKey: isNew ? g("ev-key").value : undefined, code: isNew ? g("ev-code").value : undefined, maxUses: g("ev-max").value, expiresAt: g("ev-end").value, status: g("ev-status").value });
  return h("div", { style: "margin:12px 0 22px;padding:16px;border-radius:18px;background:rgba(18,64,42,.07)" }, h("h3", { class: "wg-h2" }, isNew ? "New event code" : `Edit: ${f.label}`),
    h("div", { class: "wg-form" },
      h("div", { class: "wide" }, ...fields("ev-label", "Event name", f.label, { maxlength: "80", placeholder: "e.g. Central Park cleanup, Dec 28" })),
      h("div", null, h("label", { class: "wg-lbl", for: "ev-stamp" }, "Stamp it gives"), pick),
      h("div", null, ...fields("ev-key", "Event key (once per event)", f.awardKey, isNew ? { maxlength: "40", placeholder: "blank = made from the name" } : { readonly: true })),
      h("div", null, ...fields("ev-code", "Code", isNew ? "" : f.code, isNew ? { maxlength: "24", placeholder: "blank = make one for me" } : { readonly: true })),
      h("div", null, ...fields("ev-max", "Limit (blank = no limit)", f.maxUses, { type: "number", min: "1" })),
      h("div", null, ...fields("ev-end", "Ends (blank = no end)", day(f.expiresAt), { type: "date" })),
      h("div", null, h("label", { class: "wg-lbl", for: "ev-status" }, "Status"), h("select", { class: "wg-in", id: "ev-status" }, [["active", "Active"], ["disabled", "Disabled"]].map(([v, t]) => h("option", { value: v, ...(v === f.status ? { selected: true } : {}) }, t))))),
    h("div", { class: "wg-row", style: "margin-top:14px" }, h("button", { class: "wg-btn", disabled: S.busy, onclick: () => act.saveEvent(read()) }, "Save code"), h("button", { class: "wg-btn wg-ghost", onclick: () => act.editEvent(null) }, "Cancel")),
    h("p", { class: "wg-fine" }, "A holder can earn each event once. Only stamps set to be verified by an event code can be given this way."));
}

// Used inside the Stamps tab: one stamp to many WAGOs at once.
export function bulkPanel(S, act) {
  const g = (id) => document.getElementById(id), r = S.bulkResult;
  const pick = h("select", { class: "wg-in", id: "bk-stamp", "aria-label": "Stamp to award" }, h("option", { value: "" }, "Choose a stamp\u2026"), (S.bulkStamps || []).map((s) => h("option", { value: s.slug }, s.title)));
  const list = (label, a) => a && a.length ? h("p", { class: "wg-fine" }, h("b", null, `${label}: `), a.join(", ")) : null;
  return h("div", { style: "margin:18px 0;padding:16px;border-radius:18px;background:rgba(18,64,42,.07)" }, h("h3", { class: "wg-h2" }, "Award a stamp to many WAGOs"),
    h("div", { class: "wg-form" }, h("div", null, pick), h("div", null, h("input", { class: "wg-in", id: "bk-num", placeholder: "WAGO numbers, e.g. 1-99, 150", "aria-label": "WAGO numbers" })), h("div", { class: "wide" }, h("input", { class: "wg-in", id: "bk-ref", placeholder: "What verified this batch (contest, helper list, review)", "aria-label": "What verified it" }))),
    h("button", { class: "wg-btn", disabled: S.busy, onclick: () => act.bulk(g("bk-stamp").value, g("bk-num").value, g("bk-ref").value) }, "Award to all"),
    h("p", { class: "wg-fine" }, "Up to 200 at a time. Only WAGOs whose holder has signed in once can be awarded. Stamps that stay with the holder are awarded with an event code or one at a time."),
    r && h("div", { role: "status" }, h("p", { class: "wg-ok" }, `Awarded to ${r.awarded.length}. Already had it: ${r.already.length}. Not claimed yet: ${r.unclaimed.length}.`), list("Not claimed yet", r.unclaimed), list("Failed, try again", r.failed)));
}
