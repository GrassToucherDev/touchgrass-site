// Presentation only: turns state into DOM. Calls back into main.js through the `act` object.
import { h } from "./dom.js";

export function welcome(act, wallets, note) {
  return h("section", { class: "wg-panel" },
    h("h1", { class: "wg-h1" }, "Your WAGOs"),
    h("p", { class: "wg-p" }, "Connect the wallet that holds your WAGO Origins. You\u2019ll sign a free message to prove it\u2019s yours. No transaction, no cost."),
    wallets.length
      ? h("div", { class: "wg-row" }, wallets.map((w) => h("button", { class: "wg-btn", onclick: () => act.signIn(w) }, `Connect ${w.name}`)))
      : h("p", { class: "wg-fine" }, "No Solana wallet found in this browser. Open this page inside your wallet app\u2019s browser, or install Phantom or Solflare."),
    note && h("p", { class: "wg-err", role: "alert" }, note));
}

export function unavailable() {
  return h("section", { class: "wg-panel" }, h("h1", { class: "wg-h1" }, "Coming soon"), h("p", { class: "wg-p" }, "WAGO profiles open with the mint. Check back then."));
}

export function empty() {
  return h("section", { class: "wg-panel" }, h("h2", { class: "wg-h2" }, "No WAGO Origins in this wallet yet"),
    h("p", { class: "wg-p" }, "Just minted? A new NFT can take a minute or two to show up. Check again shortly, or connect the wallet you minted with."),
    h("button", { class: "wg-btn", onclick: () => location.reload() }, "Check again"));
}

export function dashboard(state, act) {
  const sel = state.characters.find((c) => c.mint === state.selected) || state.characters[0];
  return h("div", null,
    h("div", { class: "wg-head" }, h("h1", { class: "wg-h1" }, "My WAGOs"), h("button", { class: "wg-link", onclick: act.signOut }, "Disconnect")),
    h("ul", { class: "wg-grid", "aria-label": "Your WAGOs" }, state.characters.map((c) =>
      h("li", null, h("button", { class: "wg-tile", "aria-pressed": c.mint === sel.mint ? "true" : "false", onclick: () => act.select(c.mint) },
        h("img", { src: c.image, alt: `WAGO #${c.number}`, loading: "lazy", width: "160", height: "160" }),
        h("span", { class: "wg-tn" }, c.nickname && c.textReview === "ok" ? c.nickname : `#${c.number}`),
        c.mint === state.primaryMint && h("span", { class: "wg-badge" }, "Primary"))))),
    editor(sel, state, act));
}

function editor(c, state, act) {
  const nick = h("input", { id: "wg-nick", class: "wg-in", maxlength: "24", value: c.nickname || "", autocomplete: "off" });
  const bio = h("textarea", { id: "wg-bio", class: "wg-in", maxlength: "280", rows: "4" }, c.bio || "");
  return h("section", { class: "wg-panel wg-edit" },
    h("img", { class: "wg-art", src: c.image, alt: `WAGO #${c.number}`, width: "320", height: "320" }),
    h("div", null,
      h("h2", { class: "wg-h2" }, `WAGO #${c.number}`),
      c.textReview === "pending" && h("p", { class: "wg-note" }, "Your text is waiting for review and isn\u2019t public yet."),
      h("label", { for: "wg-nick", class: "wg-lbl" }, "Nickname"), nick,
      h("label", { for: "wg-bio", class: "wg-lbl" }, "Bio"), bio,
      h("p", { class: "wg-fine" }, "No links, handles or wallet addresses. Keep it friendly."),
      state.msg && h("p", { class: state.msgBad ? "wg-err" : "wg-ok", role: "status" }, state.msg),
      h("div", { class: "wg-row" },
        h("button", { class: "wg-btn", disabled: state.busy, onclick: () => act.save(c.mint, nick.value, bio.value) }, state.busy ? "Saving\u2026" : "Save"),
        c.mint !== state.primaryMint && h("button", { class: "wg-btn wg-ghost", disabled: state.busy, onclick: () => act.makePrimary(c.mint) }, "Make primary"),
        h("a", { class: "wg-link", href: `/wago/${c.number}` }, "View public page"))));
}
