// WAGO Studio, server side: admin-made templates and the same-origin image proxy. No HTTP and no HTML here.
// Templates are plain data (a "simple spec") that the browser's Studio engine turns into a canvas. Built-in templates
// live in the site code; admins add more here. Nothing in Studio calls an AI service or touches money.
const dns = require("node:dns").promises;
const net = require("node:net");
const { audit } = require("./audit");

const SIZES = { square: [1080, 1080], banner: [1500, 500], story: [1080, 1920] };
const CATEGORIES = ["good_morning", "good_night", "touch_grass_tuesday", "weekend", "motivational", "seasonal", "reaction", "profile_banner", "mobile_wallpaper", "passport_card", "achievement_card", "community_event", "card", "poster", "profile_picture"];
const PATTERNS = ["none", "rays", "dots", "stripes", "tiles"];
const FX = ["glow", "grass", "leaf", "sparkle", "confetti"];
const LAYOUTS = ["standard", "card", "cardback", "polaroid", "postcard", "poster", "scene", "pfp"];
const DECOR = ["bokeh", "sun", "moon", "stars", "clouds", "hills", "grass", "confetti", "flowers", "hearts", "snow", "leaves", "sparkles"];
const SHAPES = ["rounded", "circle", "arch", "square"];
const TITLE_STYLES = ["plain", "bubble"];
const HEX = /^#[0-9a-fA-F]{6}$/;
const ART_MAX = 400 * 1024;
const fail = (message, status = 400) => Object.assign(new Error(message), { status });
const txt = (v, max) => String(v == null ? "" : v).replace(/[\u0000-\u001f\u007f<>]/g, "").trim().slice(0, max);

// Returns a clean spec or throws a friendly error. Unknown keys are dropped, so nothing unexpected is ever stored.
function validateTemplate(t) {
  if (!t || typeof t !== "object") throw fail("Missing template.");
  const slug = String(t.slug || "");
  if (!/^[a-z0-9-]{3,40}$/.test(slug)) throw fail("Slug needs 3 to 40 lowercase letters, numbers or dashes.");
  const name = txt(t.name, 60); if (!name) throw fail("Give the template a name.");
  if (!CATEGORIES.includes(t.category)) throw fail("Choose a category.");
  if (!SIZES[t.size]) throw fail("Choose a size.");
  if (!["draft", "active", "retired"].includes(t.status || "draft")) throw fail("Status must be draft, active or retired.");
  const s = t.spec && typeof t.spec === "object" ? t.spec : {};
  const color = (v, label) => { if (!HEX.test(String(v || ""))) throw fail(`${label} needs a color like #12402a.`); return String(v).toLowerCase(); };
  const bg = s.bg || {};
  const decor = Array.isArray(s.decor) ? [...new Set(s.decor.map(String))] : [];
  if (decor.some((d) => !DECOR.includes(d))) throw fail("Unknown decoration.");
  if (decor.length > 8) throw fail("Pick up to 8 decorations.");
  if (!SHAPES.includes(s.shape || "rounded")) throw fail("Unknown portrait shape.");
  if (!["green", "orange"].includes(s.accent || "green")) throw fail("Unknown stamp color.");
  const fx = Array.isArray(s.fx) ? [...new Set(s.fx.map(String))] : [];
  if (fx.some((d) => !FX.includes(d))) throw fail("Unknown overlay art.");
  if (!LAYOUTS.includes(s.layout || "standard")) throw fail("Unknown layout.");
  if (!TITLE_STYLES.includes(s.titleStyle || "plain")) throw fail("Unknown title style.");
  if (!PATTERNS.includes(bg.pattern || "none")) throw fail("Unknown pattern.");
  const angle = Number.isFinite(Number(bg.angle)) ? Math.max(0, Math.min(360, Math.round(Number(bg.angle)))) : 160;
  return {
    slug, name, category: t.category, size: t.size, status: t.status || "draft",
    sort_order: Number.isInteger(t.sort_order) ? Math.max(0, Math.min(9999, t.sort_order)) : 0,
    spec: {
      bg: { from: color(bg.from, "Background color 1"), to: color(bg.to || bg.from, "Background color 2"), angle, pattern: bg.pattern || "none", patternColor: HEX.test(String(bg.patternColor || "")) ? String(bg.patternColor).toLowerCase() : "#ffffff" },
      decor, shape: s.shape || "rounded", layout: s.layout || "standard", accent: s.accent || "green", fx, titleStyle: s.titleStyle || "plain",
      title: txt(s.title, 40), titleColor: color(s.titleColor || "#fbf1cf", "Title color"),
      subtitle: txt(s.subtitle, 60), subColor: color(s.subColor || "#fbf1cf", "Subtitle color"),
      frame: color(s.frame || "#10301f", "Frame color"), stamps: !!s.stamps,
    },
  };
}

// An uploaded image must really be a PNG, WebP or JPEG (checked by its first bytes, not its name) and small.
function checkArt(dataUrl, label) {
  const m = /^data:(image\/(?:png|webp|jpeg));base64,([A-Za-z0-9+/=]+)$/.exec(String(dataUrl || ""));
  if (!m) throw fail(`${label} must be a PNG, WebP or JPEG image.`);
  const buf = Buffer.from(m[2], "base64");
  if (buf.length > ART_MAX) throw fail(`${label} is over 400 KB. Compress it and try again.`);
  const ok = m[1] === "image/png" ? buf.subarray(0, 4).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47]))
    : m[1] === "image/jpeg" ? buf.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff]))
    : buf.subarray(0, 4).toString("latin1") === "RIFF" && buf.subarray(8, 12).toString("latin1") === "WEBP";
  if (!ok) throw fail(`${label} doesn't look like a real ${m[1].slice(6).toUpperCase()} file.`);
  return { mime: m[1], b64: m[2] };
}

const view = (r) => ({
  slug: r.slug, name: r.name, category: r.category, size: r.size, status: r.status, sortOrder: r.sort_order, spec: r.spec || {},
  bgArt: r.bg_mime ? `/api/wago/template-art?slug=${encodeURIComponent(r.slug)}&role=bg&v=${encodeURIComponent(r.updated_at || "")}` : null,
  overlayArt: r.overlay_mime ? `/api/wago/template-art?slug=${encodeURIComponent(r.slug)}&role=overlay&v=${encodeURIComponent(r.updated_at || "")}` : null,
});
const COLS = "slug,name,category,size,status,sort_order,spec,bg_mime,overlay_mime,updated_at";

// art: undefined keeps the current image, null removes it, a data URL replaces it.
async function saveTemplate(db, actor, input) {
  const t = validateTemplate(input);
  const row = { slug: t.slug, name: t.name, category: t.category, size: t.size, status: t.status, sort_order: t.sort_order, spec: t.spec, updated_at: new Date().toISOString() };
  for (const [key, col, label] of [["bgArt", "bg", "Background art"], ["overlayArt", "overlay", "Overlay art"]]) {
    if (input[key] === null) { row[`${col}_mime`] = null; row[`${col}_b64`] = null; }
    else if (input[key] !== undefined) { const a = checkArt(input[key], label); row[`${col}_mime`] = a.mime; row[`${col}_b64`] = a.b64; }
  }
  const have = await db.select("studio_templates", { slug: db.eq(t.slug) }, { select: "slug", limit: 1 });
  if (have && have.length) await db.patch("studio_templates", { slug: db.eq(t.slug) }, row); else await db.insert("studio_templates", [row]);
  await audit(db, { actor, action: have && have.length ? "studio.template.updated" : "studio.template.created", target: t.slug, detail: { status: t.status } });
  return { created: !(have && have.length) };
}

const listAdmin = async (db) => ({ templates: ((await db.select("studio_templates", {}, { select: COLS, order: "sort_order.asc,name.asc" })) || []).map(view) });
const listActive = async (db) => ({ templates: ((await db.select("studio_templates", { status: db.eq("active") }, { select: COLS, order: "sort_order.asc,name.asc" })) || []).map(view) });

async function artFor(db, slug, role) {
  if (!/^[a-z0-9-]{3,40}$/.test(String(slug)) || !["bg", "overlay"].includes(role)) return null;
  const rows = await db.select("studio_templates", { slug: db.eq(slug), status: db.eq("active") }, { select: `${role}_mime,${role}_b64`, limit: 1 });
  const r = rows && rows[0];
  return r && r[`${role}_b64`] ? { mime: r[`${role}_mime`], buf: Buffer.from(r[`${role}_b64`], "base64") } : null;
}

// ---- image proxy -------------------------------------------------------------------------------------------
// The browser can't draw a cross-origin NFT image into an exportable canvas, so the server fetches it and serves it
// from our own origin. Only public https hosts are allowed, and every redirect is checked again.
const privateV4 = (ip) => { const [a, b] = ip.split(".").map(Number); return a === 10 || a === 127 || a === 0 || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || (a === 100 && b >= 64 && b <= 127) || a >= 224; };
const privateIp = (ip) => net.isIPv4(ip) ? privateV4(ip) : /^(::1?|f[cd]|fe[89ab])/i.test(ip) || /^::ffff:/i.test(ip) && privateV4(ip.slice(7).replace(/^.*:/, ""));
async function assertPublicUrl(raw, resolve = dns.lookup) {
  let u; try { u = new URL(raw); } catch { throw fail("Bad image address."); }
  if (u.protocol !== "https:" || u.username || u.password || (u.port && u.port !== "443")) throw fail("Bad image address.");
  const host = u.hostname.replace(/^\[|\]$/g, "").toLowerCase();
  if (host === "localhost" || host.endsWith(".localhost") || host.endsWith(".internal") || host.endsWith(".local")) throw fail("Bad image address.");
  if (net.isIP(host)) { if (privateIp(host)) throw fail("Bad image address."); return u; }
  const addrs = await resolve(host, { all: true });
  if (!addrs.length || addrs.some((a) => privateIp(a.address))) throw fail("Bad image address.");
  return u;
}
const IMG = /^image\/(png|jpeg|webp|gif)\b/i;
async function fetchPortrait(url, { fetchImpl = fetch, resolve = dns.lookup, gateway = "https://ipfs.io/ipfs/", max = 10 * 1024 * 1024 } = {}) {
  let cur = String(url || "").replace(/^ipfs:\/\//, gateway).replace(/^ar:\/\//, "https://arweave.net/");
  for (let hop = 0; hop < 4; hop++) {
    const u = await assertPublicUrl(cur, resolve);
    const ctrl = new AbortController(), timer = setTimeout(() => ctrl.abort(), 8000);
    try {
      const r = await fetchImpl(u.href, { redirect: "manual", signal: ctrl.signal, headers: { accept: "image/*" } });
      if (r.status >= 300 && r.status < 400 && r.headers.get("location")) { cur = new URL(r.headers.get("location"), u).href; continue; }
      if (!r.ok) throw fail("Couldn't load that image.", 502);
      const type = r.headers.get("content-type") || "";
      if (!IMG.test(type)) throw fail("That isn't an image.", 502);
      const len = Number(r.headers.get("content-length") || 0);
      if (len > max) throw fail("That image is too large.", 502);
      const buf = Buffer.from(await r.arrayBuffer());
      if (buf.length > max) throw fail("That image is too large.", 502);
      return { buf, type: type.split(";")[0].toLowerCase() };
    } catch (e) { if (e.status) throw e; throw fail("Couldn't load that image.", 502); } finally { clearTimeout(timer); }
  }
  throw fail("Too many redirects.", 502);
}

module.exports = { SIZES, CATEGORIES, PATTERNS, DECOR, SHAPES, validateTemplate, checkArt, saveTemplate, listAdmin, listActive, artFor, assertPublicUrl, fetchPortrait };
