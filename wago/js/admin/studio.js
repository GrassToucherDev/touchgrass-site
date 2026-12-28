// Admin: create and edit Studio templates, with a live preview that uses the same engine holders see. No HTML from data.
import { h } from "../dom.js";
import { render, loadFonts, SIZES, SIZE_LABEL } from "../studio/engine.js";
import { BUILTIN, CATEGORIES, CATEGORY_LABEL, catOf } from "../studio/templates.js";
import { loadSamplePortrait, loadTile, loadLogo, loadSceneArt, loadImage, loadFx, loadTex } from "../studio/assets.js";

const LAYOUTS = [["standard", "Framed portrait"], ["card", "Card"], ["polaroid", "Polaroid"], ["postcard", "Postcard (square only)"], ["poster", "Movie poster"], ["pfp", "Profile picture (square only)"]];
const FX = [["glow", "Corner glow"], ["grass", "Grass and flowers (bottom)"], ["leaf", "Leafy vines"], ["sparkle", "Sparkle corners"], ["confetti", "Confetti corners"]];
const DECOR = ["bokeh", "sun", "moon", "stars", "clouds", "hills", "grass", "confetti", "flowers", "hearts", "snow", "leaves", "sparkles"];
const PATTERNS = ["none", "rays", "dots", "stripes", "tiles"], SHAPES = ["rounded", "circle", "arch", "square"], STATUS = ["draft", "active", "retired"];
const ART_LIMIT = 400 * 1024, ART_HINT = { square: "1080 x 1080", banner: "1500 x 500", story: "1080 x 1920" };
let base = null;
const baseAssets = () => (base = base || Promise.all([loadFonts(), loadSamplePortrait(), loadTile(), loadLogo(), loadSceneArt()]).then(([, portrait, tile, logo, art]) => ({ portrait, tile, logo, art })));
const slugify = (s) => String(s).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40);
const blank = () => ({ slug: "", name: "", category: "good_morning", size: "square", status: "draft", sortOrder: 0, spec: { bg: { from: "#ffd9a0", to: "#f9a65a", angle: 180, pattern: "none", patternColor: "#ffffff" }, decor: [], shape: "rounded", titleStyle: "plain", title: "", titleColor: "#fbf1cf", subtitle: "", subColor: "#fbf1cf", frame: "#10301f", stamps: false }, bgArt: undefined, overlayArt: undefined, isNew: true });
const copySpec = (t) => JSON.parse(JSON.stringify(t.spec));

export function templatesTab(S, act) {
  const list = h("div", { class: "wg-scroll" }, h("table", { class: "wg-table" }, h("thead", null, h("tr", null, ["Template", "Category", "Size", "Status", ""].map((t) => h("th", null, t)))),
    h("tbody", null, (S.tpls || []).map((t) => h("tr", null, h("td", null, t.name), h("td", null, CATEGORY_LABEL[catOf(t)] || t.category), h("td", null, SIZE_LABEL[t.size]), h("td", null, h("span", { class: `wg-chip s-${t.status}` }, t.status)),
      h("td", null, h("button", { class: "wg-link", onclick: () => act.editTemplate({ ...t, spec: copySpec(t) }) }, "Edit")))))));
  return h("section", { class: "wg-panel" },
    h("div", { class: "wg-row", style: "justify-content:space-between" }, h("h2", { class: "wg-h2" }, "Studio templates"), h("button", { class: "wg-btn wg-btn-sm", onclick: () => act.editTemplate(blank()) }, "New template")),
    h("p", { class: "wg-fine" }, `${BUILTIN.length} built-in templates ship with the site. Templates you add here show up for holders as soon as they are set to active. Nothing is deleted: retire a template to hide it.`),
    S.tform && form(S, act),
    (S.tpls || []).length ? list : h("p", { class: "wg-fine" }, "No custom templates yet."));
}

function form(S, act) {
  const f = S.tform, sp = f.spec, bg = sp.bg;
  const canvas = h("canvas", { class: "wg-prev", style: "max-width:380px", role: "img", "aria-label": "Template preview" }), note = h("p", { class: "wg-fine" });
  let ticket = 0;
  const preview = async () => {
    const my = ++ticket; try {
      const a = { ...(await baseAssets()), bgArt: await imgOf(f.bgArt), overlayArt: await imgOf(f.overlayArt), fx: await loadFx(sp.fx), tex: sp.layout && sp.layout !== "standard" ? await loadTex() : null };
      if (my !== ticket) return; render(canvas, { size: f.size, spec: sp }, a, { nickname: "Sunny", number: 7, showName: true, showNumber: true }, 1);
      note.textContent = `Preview with a sample WAGO. Export size ${ART_HINT[f.size]} px.`;
    } catch { note.textContent = "Couldn\u2019t draw the preview."; }
  };
  const imgOf = (v) => (v ? loadImage(v).catch(() => null) : Promise.resolve(null)); // data URL for a new upload, or the saved image's address
  const set = (fn) => (e) => { fn(e.target); preview(); };
  const lbl = (id, t) => h("label", { class: "wg-lbl", for: id }, t);
  const text = (id, label, get, put, max) => [lbl(id, label), h("input", { class: "wg-in", id, value: get() || "", maxlength: max, oninput: set((el) => put(el.value)) })];
  const color = (id, label, get, put) => [lbl(id, label), h("input", { class: "wg-in", id, type: "color", value: get(), style: "height:44px;padding:4px", oninput: set((el) => put(el.value)) })];
  const select = (id, label, opts, get, put, rebuild) => [lbl(id, label), h("select", { class: "wg-in", id, onchange: (e) => { put(e.target.value); if (rebuild) act.rerender(); else preview(); } }, opts.map(([v, t]) => h("option", { value: v, ...(v === get() ? { selected: true } : {}) }, t)))];
  const upload = (key, label) => {
    const info = h("span", { class: "wg-fine" }, f[key] ? "Image set." : "No image.");
    const input = h("input", { class: "wg-in", type: "file", accept: "image/png,image/webp,image/jpeg", "aria-label": label, onchange: (e) => {
      const file = e.target.files[0]; if (!file) return;
      if (file.size > ART_LIMIT) { S.msg = `${label} is over 400 KB. Compress it and try again.`; S.msgBad = true; e.target.value = ""; return act.rerender(); }
      const r = new FileReader(); r.onload = () => { f[key] = r.result; info.textContent = `${file.name} ready.`; preview(); }; r.readAsDataURL(file);
    } });
    return [lbl("", label), input, h("div", { class: "wg-row" }, info, f[key] && h("button", { class: "wg-link", onclick: () => { f[key] = null; info.textContent = "Will be removed on save."; preview(); } }, "Remove"))];
  };
  const fromBuiltin = h("select", { class: "wg-in", "aria-label": "Start from a built-in template", onchange: (e) => { const b = BUILTIN.find((x) => x.slug === e.target.value); if (!b) return; f.spec = copySpec(b); f.size = b.size; f.category = b.category; if (!f.name) f.name = `${b.name} copy`; if (f.isNew) f.slug = slugify(f.name); act.rerender(); } },
    h("option", { value: "" }, "Start from a built-in\u2026"), BUILTIN.map((b) => h("option", { value: b.slug }, `${b.name} (${SIZE_LABEL[b.size]})`)));
  setTimeout(preview, 0);
  return h("div", { style: "margin:12px 0 22px;padding:16px;border-radius:18px;background:rgba(18,64,42,.07)" },
    h("h3", { class: "wg-h2" }, f.isNew ? "New template" : `Edit: ${f.name}`),
    h("div", { class: "wg-studio-grid" },
      h("div", null, canvas, note),
      h("div", null,
        f.isNew && h("div", null, fromBuiltin),
        h("div", { class: "wg-form" },
          h("div", null, ...text("tf-name", "Name", () => f.name, (v) => { f.name = v; if (f.isNew) { f.slug = slugify(v); const s = document.getElementById("tf-slug"); if (s) s.value = f.slug; } }, 60)),
          h("div", null, lbl("tf-slug", "Slug (can't change later)"), h("input", { class: "wg-in", id: "tf-slug", value: f.slug, maxlength: 40, ...(f.isNew ? { oninput: (e) => { f.slug = slugify(e.target.value); } } : { readonly: true }) })),
          h("div", null, ...select("tf-cat", "Category", CATEGORIES, () => catOf(f), (v) => { f.category = v; })),
          h("div", null, ...select("tf-size", "Size", Object.keys(SIZES).map((k) => [k, `${SIZE_LABEL[k]} (${ART_HINT[k]})`]), () => f.size, (v) => { f.size = v; })),
          h("div", null, ...select("tf-status", "Status", STATUS.map((s) => [s, s]), () => f.status, (v) => { f.status = v; })),
          h("div", null, ...text("tf-title", "Title", () => sp.title, (v) => { sp.title = v; }, 40)),
          h("div", null, ...text("tf-sub", "Subtitle", () => sp.subtitle, (v) => { sp.subtitle = v; }, 60)),
          h("div", null, ...select("tf-layout", "Layout", LAYOUTS, () => sp.layout || "standard", (v) => { sp.layout = v; })),
          h("div", null, ...select("tf-accent", "Postcard stamp color", [["green", "Green"], ["orange", "Orange"]], () => sp.accent || "green", (v) => { sp.accent = v; })),
          h("div", null, ...select("tf-ts", "Title style", [["plain", "Plain"], ["bubble", "Speech bubble"]], () => sp.titleStyle, (v) => { sp.titleStyle = v; })),
          h("div", null, ...color("tf-tc", "Title color", () => sp.titleColor, (v) => { sp.titleColor = v; })), h("div", null, ...color("tf-sc", "Subtitle color", () => sp.subColor, (v) => { sp.subColor = v; })),
          h("div", null, ...color("tf-b1", "Background color 1", () => bg.from, (v) => { bg.from = v; })), h("div", null, ...color("tf-b2", "Background color 2", () => bg.to, (v) => { bg.to = v; })),
          h("div", null, lbl("tf-ang", "Gradient angle"), h("input", { class: "wg-in", id: "tf-ang", type: "range", min: 0, max: 360, value: bg.angle, oninput: set((el) => { bg.angle = Number(el.value); }) })),
          h("div", null, ...select("tf-pat", "Background pattern", PATTERNS.map((p) => [p, p]), () => bg.pattern, (v) => { bg.pattern = v; })),
          h("div", null, ...select("tf-shape", "Portrait shape", SHAPES.map((p) => [p, p]), () => sp.shape, (v) => { sp.shape = v; })),
          h("div", null, ...color("tf-frame", "Portrait frame color", () => sp.frame, (v) => { sp.frame = v; }))),
        h("p", { class: "wg-lbl" }, "Decorations (up to 8)"),
        h("div", { class: "wg-row" }, DECOR.map((d) => h("label", { class: "wg-check", style: "margin-top:4px" }, h("input", { type: "checkbox", ...(sp.decor.includes(d) ? { checked: true } : {}), onchange: (e) => { sp.decor = e.target.checked ? [...sp.decor, d] : sp.decor.filter((x) => x !== d); preview(); } }), d))),
        h("p", { class: "wg-lbl" }, "Overlay art (the built-in set)"),
        h("div", { class: "wg-row" }, FX.map(([k, l]) => h("label", { class: "wg-check", style: "margin-top:4px" }, h("input", { type: "checkbox", ...((sp.fx || []).includes(k) ? { checked: true } : {}), onchange: (e) => { sp.fx = e.target.checked ? [...(sp.fx || []), k] : (sp.fx || []).filter((x) => x !== k); preview(); } }), l))),
        h("label", { class: "wg-check" }, h("input", { type: "checkbox", ...(sp.stamps ? { checked: true } : {}), onchange: (e) => { sp.stamps = e.target.checked; preview(); } }), "Show the holder's featured stamps"),
        h("div", { class: "wg-form" }, h("div", null, ...upload("bgArt", `Background art (${ART_HINT[f.size]}, optional)`)), h("div", null, ...upload("overlayArt", `Overlay art on top (transparent PNG, optional)`))),
        h("p", { class: "wg-fine" }, "Art is PNG, WebP or JPEG up to 400 KB. The Touch Grass mark is always added on top and can't be covered or removed."),
        h("div", { class: "wg-row", style: "margin-top:14px" }, h("button", { class: "wg-btn", disabled: S.busy, onclick: () => act.saveTemplate(f) }, "Save template"), h("button", { class: "wg-btn wg-ghost", onclick: () => act.editTemplate(null) }, "Cancel")))));
}
