// Admin: sets (named lists of things a wallet can hold; the badge is all-or-nothing and live). Text only, never HTML.
import { h } from "../dom.js";

const COL = { wago: "WAGO", screen_toucher: "Screen Toucher", grass_toucher: "Grass Toucher" };
const short = { wago: "wago", screen_toucher: "screen", grass_toucher: "grass" };
const lines = (members) => (members || []).map((m) => [m.label, short[m.collection] || m.collection, m.traitType || "", m.traitValue || "", m.image || ""].join(" | ").replace(/( \| )+$/, "")).join("\n");
const piece = (m) => m.traitType ? `${m.label} (${COL[m.collection]}: ${m.traitType} ${m.traitValue})` : `${m.label} (any ${COL[m.collection]})`;

export function setsTab(S, act) {
  return h("section", { class: "wg-panel" },
    h("div", { class: "wg-row", style: "justify-content:space-between" }, h("h2", { class: "wg-h2" }, "Sets"), h("button", { class: "wg-btn wg-btn-sm", onclick: () => act.editSet({ status: "draft", members: [] }) }, "New set")),
    h("p", { class: "wg-fine" }, "A set is a list of things to hold, like one WAGO of each elemental skin. A wallet earns the set badge only while it holds every piece. Sell one and the badge goes. Nothing shows to holders until a set is Active and the collection\u2019s trait names are final."),
    S.sform && form(S, act),
    (S.sets || []).length ? h("div", { class: "wg-scroll" }, h("table", { class: "wg-table" }, h("thead", null, h("tr", null, ["Set", "Pieces", "Complete now", "Status", ""].map((t) => h("th", null, t)))),
      h("tbody", null, S.sets.map((s) => h("tr", null, h("td", null, h("b", null, s.title), s.description && h("div", { class: "wg-fine" }, s.description)),
        h("td", null, s.members.map((m) => h("div", { class: "wg-fine" }, piece(m)))), h("td", null, String(s.complete)),
        h("td", null, h("span", { class: `wg-chip s-${s.status === "active" ? "active" : "retired"}` }, s.status)),
        h("td", null, h("button", { class: "wg-link", onclick: () => act.editSet(s) }, "Edit"))))))) : h("p", { class: "wg-fine" }, "No sets yet."));
}

function form(S, act) {
  const f = S.sform, isNew = !f.id, g = (id) => document.getElementById(id);
  const read = () => ({ id: f.id, slug: isNew ? g("st-slug").value : undefined, title: g("st-title").value, description: g("st-desc").value, members: g("st-members").value, status: g("st-status").value });
  return h("div", { style: "margin:12px 0 22px;padding:16px;border-radius:18px;background:rgba(18,64,42,.07)" }, h("h3", { class: "wg-h2" }, isNew ? "New set" : `Edit: ${f.title}`),
    h("div", { class: "wg-form" },
      h("div", null, h("label", { class: "wg-lbl", for: "st-title" }, "Set name"), h("input", { class: "wg-in", id: "st-title", value: f.title || "", maxlength: "60", placeholder: "e.g. Elemental" })),
      h("div", null, h("label", { class: "wg-lbl", for: "st-slug" }, "Short name"), h("input", { class: "wg-in", id: "st-slug", value: f.slug || "", maxlength: "40", placeholder: "blank = made from the name", ...(isNew ? {} : { readonly: true }) })),
      h("div", { class: "wide" }, h("label", { class: "wg-lbl", for: "st-desc" }, "Description (plain words, no value or reward claims)"), h("input", { class: "wg-in", id: "st-desc", value: f.description || "", maxlength: "280", placeholder: "e.g. Hold all four elemental skins." })),
      h("div", { class: "wide" }, h("label", { class: "wg-lbl", for: "st-members" }, "Pieces, one per line:  Name | collection | trait type | trait value | image (optional)"),
        h("textarea", { class: "wg-in", id: "st-members", rows: "7", spellcheck: "false", placeholder: "Fire | wago | Skin | Fire\nWater | wago | Skin | Water\nAny Grass Toucher | grass" }, lines(f.members))),
      h("div", null, h("label", { class: "wg-lbl", for: "st-status" }, "Status"), h("select", { class: "wg-in", id: "st-status" }, [["draft", "Draft"], ["active", "Active"], ["retired", "Retired"]].map(([v, t]) => h("option", { value: v, ...(v === f.status ? { selected: true } : {}) }, t))))),
    h("div", { class: "wg-row", style: "margin-top:14px" }, h("button", { class: "wg-btn", disabled: S.busy, onclick: () => act.saveSet(read()) }, "Save set"), h("button", { class: "wg-btn wg-ghost", onclick: () => act.editSet(null) }, "Cancel")),
    h("p", { class: "wg-fine" }, "Collections: wago, screen, grass. Leave the trait blank to mean any NFT from that collection. Each piece needs its own NFT. Trait names must match the collection\u2019s metadata exactly (capital letters don\u2019t matter)."));
}
