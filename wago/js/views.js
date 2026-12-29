// Presentation only: turns state into DOM. Calls back into main.js through the `act` object.
import { h } from "./dom.js";
import { stampArt } from "./stampart.js";
import { studioFor } from "./studio/view.js";
import { shortWallet, X_URL } from "./states.js";

const isPhone = () => /Android|iPhone|iPad|iPod/i.test(navigator.userAgent || "");
// A phone browser has no wallet inside it, so offer to reopen this exact page inside the wallet app (their official "browse" links).
const inWallet = (base) => `${base}${encodeURIComponent(location.href)}?ref=${encodeURIComponent(location.origin)}`;

// "Mint here" if the mint link is switched on in /wago/mint.json, otherwise an honest "not open yet" with where to hear first.
const mintBlock = (mint, lead) => mint
  ? h("div", { class: "wg-mint" }, lead && h("p", { class: "wg-fine" }, lead), h("a", { class: "wg-btn", href: mint, target: "_blank", rel: "noopener" }, "Mint a WAGO"))
  : h("div", { class: "wg-mint" }, h("p", { class: "wg-fine" }, "Minting isn\u2019t open yet. ", h("a", { class: "wg-link", href: X_URL, target: "_blank", rel: "noopener" }, "Follow @XTouchGrass to hear first.")));

export function welcome(act, wallets, note, mint) {
  return h("section", { class: "wg-panel" },
    h("h1", { class: "wg-h1" }, "Your WAGOs"),
    h("p", { class: "wg-p" }, "Connect the wallet that holds your WAGO Origins. You\u2019ll sign a free message to prove it\u2019s yours. No transaction, no cost."),
    wallets.length
      ? h("div", { class: "wg-row" }, wallets.map((w) => h("button", { class: "wg-btn", onclick: () => act.signIn(w) }, `Connect ${w.name}`)))
      : isPhone()
        ? h("div", null, h("p", { class: "wg-fine" }, "On a phone, open this page inside your wallet app so it can see your WAGO."),
            h("div", { class: "wg-row" }, h("a", { class: "wg-btn", href: inWallet("https://phantom.app/ul/browse/") }, "Open in Phantom"), h("a", { class: "wg-btn wg-ghost", href: inWallet("https://solflare.com/ul/v1/browse/") }, "Open in Solflare")))
        : h("div", null, h("p", { class: "wg-fine" }, "No Solana wallet found in this browser. Install one, then come back and reload this page."),
            h("div", { class: "wg-row" }, h("a", { class: "wg-btn", href: "https://phantom.app/download", target: "_blank", rel: "noopener" }, "Get Phantom"), h("a", { class: "wg-btn wg-ghost", href: "https://solflare.com/download", target: "_blank", rel: "noopener" }, "Get Solflare"))),
    note && h("p", { class: "wg-err", role: "alert" }, note),
    mintBlock(mint, "Don\u2019t have a WAGO yet?"),
    h("ul", { class: "wg-perks", "aria-label": "What you can do" },
      h("li", null, h("b", null, "Make shareable images. "), "Cards, polaroids, wallpapers and banners with your WAGO on them."),
      h("li", null, h("b", null, "Collect stamps. "), "Your stamp book grows as you do things in the real world."),
      h("li", null, h("b", null, "Get a public page. "), "A home for your WAGO that you can link to.")));
}

export function unavailable(mint) {
  return h("section", { class: "wg-panel" }, h("h1", { class: "wg-h1" }, "Coming soon"), h("p", { class: "wg-p" }, "WAGO profiles open with the mint. Check back then."), mintBlock(mint));
}

// The lookup or the service failed. Nothing is wrong with the wallet, so say that and offer a retry.
export function down(act, note, wallet) {
  return h("section", { class: "wg-panel", role: "alert" }, h("h2", { class: "wg-h2" }, "We couldn\u2019t check your wallet"),
    h("p", { class: "wg-p" }, note || "Something went wrong on our side. Your wallet and your WAGO are fine."),
    wallet && h("p", { class: "wg-fine" }, `Wallet: ${shortWallet(wallet)}`),
    h("div", { class: "wg-row" }, h("button", { class: "wg-btn", onclick: act.recheck }, "Try again"), h("button", { class: "wg-btn wg-ghost", onclick: act.signOut }, "Disconnect")));
}

// Connected, but this wallet holds no WAGO Origin.
export function empty(state, act, mint) {
  return h("section", { class: "wg-panel" }, h("h2", { class: "wg-h2" }, "No WAGO Origins in this wallet yet"),
    state.wallet && h("p", { class: "wg-fine" }, `Connected wallet: ${shortWallet(state.wallet)}`),
    h("p", { class: "wg-p" }, "Just minted? A new NFT can take a minute or two to show up. Check again shortly. If your WAGO is in a different wallet, switch to that one."),
    h("div", { class: "wg-row" },
      h("button", { class: "wg-btn", disabled: state.busy ? true : null, onclick: act.recheck }, state.busy ? "Checking\u2026" : "Check again"),
      h("button", { class: "wg-btn wg-ghost", onclick: act.signOut }, "Use a different wallet")),
    state.checked && !state.busy && h("p", { class: "wg-fine" }, "Checked just now. Still nothing in this wallet."),
    mintBlock(mint, "Don\u2019t have one yet?"));
}

const TABS = [["studio", "Studio"], ["stamps", "Stamps"], ["collections", "Collections"], ["profile", "Profile"]];

// Shown once per browser, the first time a holder lands on their dashboard. Each step jumps to that tab.
function tour(act) {
  const step = (n, title, text, tab, label) => h("li", { class: "wg-tour-step" }, h("span", { class: "wg-tour-n", "aria-hidden": "true" }, n),
    h("div", null, h("h3", { class: "wg-tour-t" }, title), h("p", { class: "wg-p" }, text), h("button", { class: "wg-btn wg-btn-sm wg-ghost", onclick: () => act.tourGo(tab) }, label)));
  return h("section", { class: "wg-panel wg-tour", "aria-label": "Getting started" },
    h("h2", { class: "wg-h2" }, "Welcome. Your WAGO is verified."),
    h("p", { class: "wg-p" }, "Here\u2019s what you can do with it today."),
    h("ol", { class: "wg-tour-list" },
      step("1", "Make an image", "Pick a look, add your name and number, and download a post, banner or wallpaper.", "studio", "Open Studio"),
      step("2", "Start your stamp book", "Stamps come from real things you do outdoors. Tap any stamp to see how to earn it.", "stamps", "See stamps"),
      step("3", "Name your WAGO", "Give it a nickname and a short bio, then share its public page.", "profile", "Edit profile")),
    h("div", { class: "wg-row" }, h("button", { class: "wg-btn", onclick: act.dismissTour }, "Got it")));
}

export function dashboard(state, act) {
  const sel = state.characters.find((c) => c.mint === state.selected) || state.characters[0], tab = TABS.some(([k]) => k === state.tab) ? state.tab : "studio";
  const sd = state.stamps[sel.mint], fresh = sd && sd.fresh ? sd.fresh.size : 0;
  return h("div", null,
    state.tour && tour(act),
    h("div", { class: "wg-head" }, h("h1", { class: "wg-h1" }, "My WAGOs"), h("div", { class: "wg-hlinks" }, h("a", { class: "wg-link", href: "/passport/" }, "My full collection"), h("button", { class: "wg-link", onclick: act.signOut }, "Disconnect"))),
    state.characters.length > 1 && h("ul", { class: "wg-grid", "aria-label": "Your WAGOs" }, state.characters.map((c) =>
      h("li", null, h("button", { class: "wg-tile", "aria-pressed": c.mint === sel.mint ? "true" : "false", onclick: () => act.select(c.mint) },
        h("img", { src: c.image, alt: `WAGO #${c.number}`, loading: "lazy", width: "160", height: "160" }),
        h("span", { class: "wg-tn" }, c.nickname && c.textReview === "ok" ? c.nickname : `#${c.number}`),
        c.mint === state.primaryMint && h("span", { class: "wg-badge" }, "Primary"))))),
    h("div", { class: "wg-tabs wg-dtabs", role: "group", "aria-label": "WAGO sections" }, TABS.map(([k, l]) =>
      h("button", { class: "wg-tab", "aria-pressed": String(tab === k), onclick: () => act.tab(k) }, l, k === "stamps" && fresh > 0 && h("span", { class: "wg-new" }, "new")))),
    tab === "studio" ? studioFor(sel, sd) : tab === "stamps" ? stampBook(sel, state, act) : tab === "collections" ? collectionsView(state, act) : editor(sel, state, act));
}

// Collections: each set is a framed page of slots. Pieces in the wallet are in colour; the rest are greyed out until they are held.
const SILHOUETTE = "/assets/brand/wago-cheer.png";
function slotEl(sl) {
  const own = sl.owned, src = own ? sl.image : sl.reference || SILHOUETTE;
  return h("li", { class: `wg-slot ${own ? "is-own" : "is-missing"}`, "aria-label": own ? `${sl.label}, in your wallet` : `${sl.label}, not in your wallet yet` },
    h("div", { class: `wg-slot-art${!own && !sl.reference ? " is-shadow" : ""}` }, src && h("img", { src, alt: "", loading: "lazy", width: "180", height: "240", onerror: (e) => e.target.remove() }), !own && h("span", { class: "wg-slot-q", "aria-hidden": "true" }, "?")),
    h("div", { class: "wg-slot-name" }, sl.label));
}
export function collectionsView(state, act) {
  const d = state.col, head = h("h2", { class: "wg-h2" }, "Collections");
  if (!d || d.loading) return h("section", { class: "wg-panel", "aria-busy": "true" }, head, h("p", { class: "wg-fine" }, "Checking your wallet\u2026"));
  if (d.error) return h("section", { class: "wg-panel", role: "alert" }, head, h("p", { class: "wg-err" }, d.error), h("div", { class: "wg-row" }, h("button", { class: "wg-btn", onclick: act.loadCollections }, "Try again")));
  if (!d.sets.length) return h("section", { class: "wg-panel" }, head, h("p", { class: "wg-p" }, "No collections are open yet. When a set opens, every piece shows up here, and the ones you hold light up."));
  return h("div", { class: "wg-cols" }, d.sets.map((s) =>
    h("section", { class: `wg-set${s.complete ? " is-done" : ""}`, "aria-label": s.title },
      h("header", { class: "wg-set-head" }, h("div", null, h("h2", { class: "wg-set-t" }, s.title), s.description && h("p", { class: "wg-set-d" }, s.description)),
        h("div", { class: "wg-set-n", "aria-label": `${s.have} of ${s.total} pieces` }, h("b", null, String(s.have)), `/${s.total}`)),
      s.complete && h("p", { class: "wg-set-done" }, "Set complete. Every piece is in your wallet."),
      h("ul", { class: "wg-slots" }, s.slots.map(slotEl)),
      h("p", { class: "wg-set-foot" }, s.complete ? "Complete" : `${s.total - s.have} to go`))));
}

const CAT = { origins: "Origins", outdoors: "Outdoors", community: "Community", environmental_impact: "Environmental impact", brand_appearances: "Brand appearances", seasonal: "Seasonal" };
const when = (iso) => { try { return new Date(iso).toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" }); } catch { return ""; } };

// The stamp book for one WAGO: earned stamps in colour, the rest as muted placeholders you can tap to see how to unlock them.
function stampBook(c, state, act) {
  const d = state.stamps[c.mint];
  if (!d) return h("section", { class: "wg-panel", "aria-busy": "true" }, h("h2", { class: "wg-h2" }, "Stamp book"), h("p", { class: "wg-fine" }, "Loading\u2026"));
  if (d.error) return h("section", { class: "wg-panel" }, h("h2", { class: "wg-h2" }, "Stamp book"), h("p", { class: "wg-err" }, d.error));
  const earned = d.stamps.filter((s) => s.earned).length, feat = new Set(d.featured), cur = d.stamps.find((s) => s.slug === state.inspect);
  const groups = Object.keys(CAT).map((k) => [k, d.stamps.filter((s) => s.category === k)]).filter(([, l]) => l.length);
  return h("section", { class: "wg-panel", "aria-label": "Stamp book" },
    h("div", { class: "wg-book-h" }, h("h2", { class: "wg-h2" }, `${c.nickname && c.textReview === "ok" ? c.nickname : "WAGO #" + c.number}\u2019s stamps`), h("span", { class: "wg-fine" }, `${earned} of ${d.stamps.length} earned`)),
    eventCode(c, state, act),
    groups.map(([k, list]) => h("div", null, h("h3", { class: "wg-cat" }, CAT[k]),
      h("ul", { class: "wg-stamps" }, list.map((s) => h("li", null,
        h("button", { class: `wg-stamp ${s.earned ? "" : "is-locked"} ${d.fresh.has(s.slug) ? "is-new" : ""}`, "aria-pressed": String(state.inspect === s.slug), "aria-label": `${s.title}, ${s.earned ? "earned" : "locked"}`, onclick: () => act.inspect(s.slug) },
          stampArt(s), feat.has(s.slug) && h("span", { class: "wg-star", "aria-label": "Featured" }, "\u2605"), h("span", null, s.title))))))),
    cur && h("div", { class: "wg-inspect", role: "status" }, stampArt(cur),
      h("div", null, h("h4", null, cur.title),
        (cur.closed || cur.campaign) && h("p", null, cur.closed && h("span", { class: "wg-pill" }, "No longer available"), cur.campaign && h("span", { class: "wg-pill" }, cur.campaign)),
        cur.description && h("p", null, cur.description),
        cur.earned ? h("p", { class: "wg-ok" }, `Earned ${when(cur.earnedAt)}`) : h("p", null, h("b", null, "How to unlock: "), cur.requirement || "Check back soon."),
        cur.bound === "holder" && h("p", { class: "wg-fine" }, cur.earned ? "This stamp stays with you, not the WAGO. If you sell this WAGO, you keep the stamp." : "You earn this one in person, so it stays with you even if you sell the WAGO."),
        cur.bound === "nft_owner" && h("p", { class: "wg-fine" }, cur.earned ? "This stamp is cleared if you sell this WAGO, so the next owner earns their own." : "You earn this one yourself. If this WAGO is sold, the next owner earns their own."),
        cur.earned && !cur.hidden && cur.bound !== "holder" && h("button", { class: "wg-btn wg-btn-sm wg-ghost", disabled: state.busy || (!feat.has(cur.slug) && d.featured.length >= 3), onclick: () => act.feature(c.mint, cur.slug) }, feat.has(cur.slug) ? "Remove from Passport" : "Feature on Passport"),
        cur.earned && !cur.hidden && cur.bound !== "holder" && !feat.has(cur.slug) && d.featured.length >= 3 && h("p", { class: "wg-fine" }, "You can feature up to 3. Remove one first."))));
}

// Holders at a real event get a code to enter here. The server checks it and that they hold this WAGO.
function eventCode(c, state, act) {
  const input = h("input", { class: "wg-in", id: "wg-code", placeholder: "Event code", autocomplete: "off", autocapitalize: "characters", spellcheck: "false", maxlength: "30", onkeydown: (e) => { if (e.key === "Enter") act.redeem(c.mint, input.value); } });
  return h("div", { class: "wg-code" }, h("label", { for: "wg-code", class: "wg-lbl" }, "Were you at an event? Enter its code"),
    h("div", { class: "wg-row" }, h("div", { style: "flex:1 1 180px" }, input), h("button", { class: "wg-btn wg-btn-sm", disabled: state.busy, onclick: () => act.redeem(c.mint, input.value) }, "Redeem")),
    state.codeMsg && h("p", { class: state.codeBad ? "wg-err" : "wg-ok", role: "status" }, state.codeMsg));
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
