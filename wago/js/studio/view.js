// The Studio panel inside the holder dashboard. One persistent element per WAGO: the dashboard re-renders often,
// so this keeps its own state and canvases instead of rebuilding them.
import { h } from "../dom.js";
import { getBlob, api } from "../api.js";
import { render, toBlob, loadFonts, SIZES, SIZE_LABEL } from "./engine.js";
import { BUILTIN, CATEGORIES, CATEGORY_LABEL, catOf } from "./templates.js";
import { options as capOptions, compose, fits, X_LIMIT, LINK_COST } from "./captions.js";
import { makeCutout } from "./cutout.js";
import { bindAuth, loadPortrait, loadTile, loadLogo, loadSceneArt, loadStampImage, loadImage, customTemplates, loadFx, loadTex } from "./assets.js";

bindAuth(getBlob);
let customP = null;
const allTemplates = async () => { customP = customP || customTemplates(); return [...BUILTIN, ...(await customP)]; };
const artCache = new Map();
const art = (url) => url ? (artCache.get(url) || artCache.set(url, loadImage(url).catch(() => null)).get(url)) : Promise.resolve(null);
const cache = new Map();

export function studioFor(c, stampData) {
  let s = cache.get(c.mint);
  if (!s) { s = build(c); cache.set(c.mint, s); }
  s.update(c, stampData);
  return s.node;
}
export const resetStudio = () => cache.clear();

function build(c0) {
  let c = c0, stampSlugs = [], tpls = [], assets = null, status = "loading", err = "", busy = "";
  const st = { size: "square", cat: "all", slug: null, tab: "look", showName: true, showNumber: true, cutout: false, capIdx: 0, capText: "", capDirty: false, tags: true };
  // Remember the last look between visits (per browser only; wrapped because storage can be blocked).
  const KEEP = "wago-studio-v1";
  try { const k = JSON.parse(localStorage.getItem(KEEP) || "null"); if (k) { if (SIZES[k.size]) st.size = k.size; if (typeof k.cat === "string") st.cat = k.cat; if (typeof k.slug === "string") st.slug = k.slug; for (const f of ["showName", "showNumber", "cutout", "tags"]) if (typeof k[f] === "boolean") st[f] = k[f]; } } catch {}
  const keep = () => { try { localStorage.setItem(KEEP, JSON.stringify({ size: st.size, cat: st.cat, slug: st.slug, showName: st.showName, showNumber: st.showNumber, cutout: st.cutout, tags: st.tags })); } catch {} };
  let ticket = 0, stampImgs = new Map(), stampCount;

  const node = h("section", { class: "wg-panel wg-studio", "aria-label": "WAGO Studio" });
  const preview = h("canvas", { class: "wg-prev", role: "img" });
  const msg = h("p", { class: "wg-ok", role: "status" });
  const hint = h("p", { class: "wg-fine" });
  const gridBox = h("div"), filters = h("div");
  const canShareFiles = (() => { try { return !!(navigator.canShare && navigator.canShare({ files: [new File([""], "a.png", { type: "image/png" })] })); } catch { return false; } })();

  const nick = () => (c.nickname && c.textReview === "ok" ? c.nickname : "");
  const current = () => tpls.find((t) => t.slug === st.slug);
  // Cutout only works on the plain layouts (not card, polaroid, postcard or poster) and on WAGOs with a flat background.
  const cutOk = () => { const t = current(); return !!(assets && assets.cutout && t && !(t.spec && t.spec.layout && t.spec.layout !== "standard")); };
  const cutLabel = () => (!assets || !assets.cutout ? "WAGO only, no background (not available for this WAGO)" : cutOk() ? "WAGO only, no background" : "WAGO only, no background (plain templates only)");
  const visible = () => tpls.filter((t) => t.size === st.size && (st.cat === "all" || catOf(t) === st.cat));
  const say = (m, bad) => { msg.textContent = m || ""; msg.className = bad ? "wg-err" : "wg-ok"; };
  const opts = () => ({ nickname: nick(), number: c.number, showName: st.showName && !!nick(), showNumber: st.showNumber, cutout: st.cutout, stampCount, traits: c.traits || [] });

  async function draw(canvas, t, scale) {
    const a = { ...assets, bgArt: await art(t.bgArt), overlayArt: await art(t.overlayArt), fx: await loadFx(t.spec.fx), tex: t.spec.layout && t.spec.layout !== "standard" ? await loadTex() : null };
    if (t.spec.stamps) a.stamps = stampSlugs.map((s) => stampImgs.get(s)).filter(Boolean).slice(0, t.spec.layout === "cardback" ? 6 : 3);
    render(canvas, t, a, opts(), scale);
  }
  function syncCut() { const l = node.querySelector("#wg-cut"); if (!l) return; const i = l.querySelector("input"), ok = cutOk(); i.disabled = !ok; i.checked = !!(st.cutout && ok); l.querySelector("span").textContent = cutLabel(); }
  async function refresh() {
    syncCut();
    const my = ++ticket, t = current(); if (!t || !assets) return;
    await draw(preview, t, 1); if (my !== ticket) return;
    preview.setAttribute("aria-label", `${t.name} preview, ${SIZE_LABEL[t.size]}`);
    preview.dataset.size = t.size;
    hint.textContent = t.spec.stamps && !stampSlugs.length ? "This template shows your featured stamps. Earn a stamp or feature one on your Passport to see it here." : "";
    for (const cv of gridBox.querySelectorAll("canvas[data-slug]")) { const tt = tpls.find((x) => x.slug === cv.dataset.slug); if (tt) await draw(cv, tt, 0.2); if (my !== ticket) return; }
  }
  function paint() {
    node.replaceChildren(h("h2", { class: "wg-h2" }, "WAGO Studio"), h("p", { class: "wg-fine" }, "Make shareable images of your WAGO. Everything is built in your browser, and every image carries a small Touch Grass mark."));
    if (status === "loading") return void node.append(h("p", { class: "wg-fine", "aria-busy": "true" }, "Loading your WAGO\u2026"));
    if (status === "error") return void node.append(h("p", { class: "wg-err" }, err), h("button", { class: "wg-btn wg-btn-sm", onclick: start }, "Try again"));
    const sizes = [...new Set(tpls.map((t) => t.size))], cats = CATEGORIES.filter(([k]) => tpls.some((t) => t.size === st.size && catOf(t) === k));
    filters.replaceChildren(
      h("div", { class: "wg-seg", role: "group", "aria-label": "Size" }, Object.keys(SIZES).filter((k) => sizes.includes(k)).map((k) => h("button", { class: "wg-segb", "aria-pressed": String(st.size === k), onclick: () => pick({ size: k, cat: "all" }) }, SIZE_LABEL[k]))),
      h("div", { class: "wg-seg", role: "group", "aria-label": "Category" }, [h("button", { class: "wg-segb", "aria-pressed": String(st.cat === "all"), onclick: () => pick({ cat: "all" }) }, "All"), ...cats.map(([k, l]) => h("button", { class: "wg-segb", "aria-pressed": String(st.cat === k), onclick: () => pick({ cat: k }) }, l))]));
    const list = visible();
    gridBox.replaceChildren(h("ul", { class: `wg-tpls s-${st.size}`, "aria-label": "Templates" }, list.map((t) => h("li", null,
      h("button", { class: "wg-tpl", "aria-pressed": String(t.slug === st.slug), "aria-label": `${t.name}, ${CATEGORY_LABEL[catOf(t)] || ""}`, onclick: () => { st.slug = t.slug; keep(); say(""); mark(); capReset(); refresh(); } },
        h("canvas", { "data-slug": t.slug, "aria-hidden": "true" }), h("span", null, t.name))))));
    node.append(h("div", { class: "wg-studio-grid" },
      h("div", { class: "wg-studio-prev" }, preview, hint,
        h("div", { class: "wg-prevbar" },
          h("button", { class: "wg-btn wg-btn-sm", disabled: !!busy, onclick: canShareFiles ? share : download }, canShareFiles ? (busy === "share" ? "Preparing\u2026" : "Share or save") : "Download PNG"),
          h("button", { class: "wg-btn wg-btn-sm wg-ghost", disabled: !!busy, onclick: shareX }, "Share to X"))),
      h("div", { class: "wg-studio-side" },
        h("div", { class: "wg-tabs", role: "tablist", "aria-label": "Studio steps" }, STEPS.map(([k, l, n]) => h("button", { class: "wg-tabb", role: "tab", id: `wg-st-${k}`, "aria-controls": `wg-sp-${k}`, "aria-selected": String(st.tab === k), tabindex: st.tab === k ? "0" : "-1", onclick: () => setTab(k), onkeydown: (e) => tabKey(e, k) }, h("b", null, n), l))),
        h("div", { class: "wg-pane", role: "tabpanel", id: "wg-sp-look", "aria-labelledby": "wg-st-look", hidden: st.tab !== "look" ? true : null }, filters, gridBox),
        h("div", { class: "wg-pane", role: "tabpanel", id: "wg-sp-details", "aria-labelledby": "wg-st-details", hidden: st.tab !== "details" ? true : null },
          h("div", { class: "wg-opts" },
            h("label", { class: "wg-check" }, h("input", { type: "checkbox", checked: st.showName && !!nick() ? true : null, disabled: !nick() ? true : null, onchange: (e) => { st.showName = e.target.checked; keep(); capShow(); refresh(); } }), nick() ? "Show my nickname" : "Show my nickname (set one on your Profile tab)"),
            h("label", { class: "wg-check" }, h("input", { type: "checkbox", checked: st.showNumber ? true : null, onchange: (e) => { st.showNumber = e.target.checked; keep(); capShow(); refresh(); } }), "Show my WAGO number"),
            h("label", { class: "wg-check", id: "wg-cut" }, h("input", { type: "checkbox", checked: st.cutout && cutOk() ? true : null, disabled: cutOk() ? null : true, onchange: (e) => { st.cutout = e.target.checked; keep(); refresh(); } }), h("span", null, cutLabel()))),
          h("p", { class: "wg-fine" }, "These apply to whichever template is selected.")),
        h("div", { class: "wg-pane", role: "tabpanel", id: "wg-sp-caption", "aria-labelledby": "wg-st-caption", hidden: st.tab !== "caption" ? true : null },
          h("div", { class: "wg-cap" },
            h("label", { class: "wg-lbl", for: "wg-cap-t" }, "Caption"),
            capArea = h("textarea", { class: "wg-in", id: "wg-cap-t", rows: "3", maxlength: "240", oninput: (e) => { st.capText = e.target.value; st.capDirty = true; capShow(); } }),
            h("div", { class: "wg-row" },
              h("button", { class: "wg-btn wg-btn-sm wg-ghost", onclick: () => { st.capDirty = false; st.capIdx += 1; capShow(); } }, "Another idea"),
              h("button", { class: "wg-btn wg-btn-sm", onclick: copyCaption }, "Copy caption"),
              h("label", { class: "wg-check" }, h("input", { type: "checkbox", checked: st.tags ? true : null, onchange: (e) => { st.tags = e.target.checked; keep(); capShow(); } }), "Add hashtags")),
            capCount = h("p", { class: "wg-fine" }), h("p", { class: "wg-fine" }, "Written to be posted as is. Change anything you like."))),
        h("div", { class: "wg-row wg-acts" },
          canShareFiles && h("button", { class: "wg-btn", disabled: !!busy, onclick: share }, busy === "share" ? "Preparing\u2026" : "Share or save"),
          h("button", { class: canShareFiles ? "wg-btn wg-ghost" : "wg-btn", disabled: !!busy, onclick: download }, "Download PNG"),
          h("button", { class: "wg-btn wg-ghost", disabled: !!busy, onclick: shareX }, "Share to X")),
        msg)));
    capShow();
    refresh();
  }
  const STEPS = [["look", "Pick a look", "1"], ["details", "Details", "2"], ["caption", "Caption", "3"]];
  function setTab(k) { st.tab = k; for (const [id] of STEPS) { const t = node.querySelector(`#wg-st-${id}`), p = node.querySelector(`#wg-sp-${id}`); if (t) { t.setAttribute("aria-selected", String(id === k)); t.tabIndex = id === k ? 0 : -1; } if (p) p.hidden = id !== k; } capShow(); }
  function tabKey(e, k) { const i = STEPS.findIndex((x) => x[0] === k), d = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0; if (!d) return; e.preventDefault(); const n = STEPS[(i + d + STEPS.length) % STEPS.length][0]; setTab(n); node.querySelector(`#wg-st-${n}`).focus(); }
  const mark = () => gridBox.querySelectorAll(".wg-tpl").forEach((b) => b.setAttribute("aria-pressed", String(b.querySelector("canvas").dataset.slug === st.slug)));
  function pick(p) { Object.assign(st, p); keep(); const v = visible(); if (!v.some((t) => t.slug === st.slug)) { st.slug = (v[0] || tpls.find((t) => t.size === st.size) || {}).slug; st.capIdx = 0; st.capDirty = false; } paint(); }

  // Tells the server a real image was made (earns First Share once). Never blocks or breaks the download.
  function noteExport() { api.studioExport(c.mint).then((r) => { if (r && r.awarded) window.dispatchEvent(new CustomEvent("wago:stamp-earned", { detail: { mint: c.mint } })); }).catch(() => {}); }
  // Captions: suggestions per template (see captions.js), editable. The link to the WAGO page is added when sharing.
  const capCtx = () => ({ number: c.number, name: st.showName ? nick() : "", stampCount });
  const capOpts = () => (current() ? capOptions(current(), capCtx()) : []);
  const capLive = () => compose(st.capText, st.tags);
  const link = () => `${location.origin}/wago/${c.number}`;
  let capArea = null, capCount = null;
  function capShow() {
    if (!st.capDirty) { const o = capOpts(); st.capText = o.length ? o[st.capIdx % o.length] : ""; }
    if (capArea && capArea.value !== st.capText) capArea.value = st.capText;
    if (capCount) { const n = capLive().length + 1 + LINK_COST; capCount.textContent = `${n} of ${X_LIMIT} on X, link included`; capCount.className = n > X_LIMIT ? "wg-err" : "wg-fine"; }
  }
  const capReset = () => { st.capIdx = 0; st.capDirty = false; capShow(); };
  const caption = () => capLive() || `WAGO #${c.number} is out touching grass.`;
  async function copyCaption() {
    try { await navigator.clipboard.writeText(`${caption()}\n${link()}`); say("Caption copied, with the link to your WAGO page."); }
    catch { capArea && capArea.select(); say("Couldn\u2019t copy automatically. The caption is selected, so copy it by hand.", true); }
  }
  const fileName = () => `wago-${c.number}-${st.slug}.png`;
  async function blobNow() { const t = current(); await draw(preview, t, 1); return toBlob(preview); }
  // Wallet browsers (Phantom, Solflare) on a phone often ignore file downloads. Show the image itself so it can be pressed and held to save.
  const onPhone = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent || "");
  function saveSheet(blob) {
    const url = URL.createObjectURL(blob), prev = document.activeElement;
    const close = () => { sheet.remove(); document.removeEventListener("keydown", key); URL.revokeObjectURL(url); if (prev && prev.focus) prev.focus(); };
    const key = (e) => { if (e.key === "Escape") close(); };
    const done = h("button", { class: "wg-btn", onclick: close }, "Done");
    const sheet = h("div", { class: "wg-sheet", role: "dialog", "aria-modal": "true", "aria-label": "Save your image", onclick: (e) => { if (e.target === sheet) close(); } },
      h("div", { class: "wg-sheet-in" }, h("h2", { class: "wg-h2" }, "Save your image"),
        h("p", { class: "wg-p" }, "Press and hold the image, then choose Save to Photos or Download image."),
        h("img", { src: url, alt: "Your WAGO image", class: "wg-sheet-img" }), done));
    document.addEventListener("keydown", key); document.body.append(sheet); done.focus();
  }
  async function download() {
    busy = "dl"; paint(); try {
      const blob = await blobNow();
      if (onPhone) { saveSheet(blob); say(""); noteExport(); }
      else { const url = URL.createObjectURL(blob), a = h("a", { href: url, download: fileName() }); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 15000); say("Saved. Check your downloads."); noteExport(); }
    } catch (e) { say(e.message, true); }
    busy = ""; paint();
  }
  async function share() {
    busy = "share"; paint(); try {
      const blob = await blobNow(), file = new File([blob], fileName(), { type: "image/png" });
      await navigator.share({ files: [file], title: `WAGO #${c.number}`, text: caption(), url: `${location.origin}/wago/${c.number}` }); say(""); noteExport();
    } catch (e) { if (e && e.name !== "AbortError") { if (onPhone) { try { saveSheet(await blobNow()); say(""); } catch { say("Couldn\u2019t open the share sheet. Try Download instead.", true); } } else say("Couldn\u2019t open the share sheet. Try Download instead.", true); } }
    busy = ""; paint();
  }
  async function shareX() {
    // Open the composer first (must happen inside the tap), then put the image on the clipboard so it can be pasted in.
    const text = caption();
    window.open(`https://x.com/intent/post?text=${encodeURIComponent(text)}&url=${encodeURIComponent(`${location.origin}/wago/${c.number}`)}`, "_blank", "noopener");
    try {
      const t = current(); await draw(preview, t, 1);
      await navigator.clipboard.write([new ClipboardItem({ "image/png": toBlob(preview) })]); say("Image copied. Paste it into your post."); noteExport();
    } catch { if (onPhone) { try { saveSheet(await blobNow()); say(""); } catch { say("X is open. Use Download PNG, then attach the image to your post."); } } else say("X is open. Use Download PNG, then attach the image to your post."); }
  }

  async function start() {
    status = "loading"; paint();
    try {
      await loadFonts();
      const [all, portrait, tile, logo, art] = await Promise.all([allTemplates(), loadPortrait(c.mint), loadTile(), loadLogo(), loadSceneArt()]);
      tpls = all; assets = { portrait, tile, logo, art, cutout: makeCutout(portrait) };
      if (!st.slug || !tpls.some((t) => t.slug === st.slug)) st.slug = (tpls.find((t) => t.size === st.size) || tpls[0]).slug;
      status = "ready"; await syncStamps(); paint();
    } catch (e) { status = "error"; err = e.status === 403 ? "That WAGO isn\u2019t in your wallet right now." : "Couldn\u2019t load your WAGO image right now. Try again in a moment."; paint(); }
  }
  async function syncStamps(data) {
    const d = data || stampsData; if (!d || d.error) return;
    const earned = d.stamps.filter((s) => s.earned && !s.hidden).map((s) => s.slug), feat = (d.featured || []).filter((x) => earned.includes(x));
    stampCount = earned.length;
    stampSlugs = [...feat, ...earned.filter((x) => !feat.includes(x))].slice(0, 6);
    for (const s of stampSlugs) if (!stampImgs.has(s)) stampImgs.set(s, await loadStampImage(s));
  }
  let stampsData = null, started = false;
  return {
    node,
    update(ch, data) {
      const nickChanged = nick() !== (ch.nickname && ch.textReview === "ok" ? ch.nickname : ""), had = JSON.stringify(stampSlugs);
      c = ch; stampsData = data;
      if (!started) { started = true; start(); return; }
      if (status !== "ready") return;
      syncStamps().then(() => { if (nickChanged || had !== JSON.stringify(stampSlugs)) paint(); });
    },
  };
}
