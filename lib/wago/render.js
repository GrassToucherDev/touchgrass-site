// Presentation for the public character page. Takes data, returns an HTML string. No data access here.
const esc = (s) => String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
const SITE = "https://touchgrass.today";

function shell({ title, description, url, image, body, noindex = false }) {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)}</title><meta name="description" content="${esc(description)}">
${noindex ? '<meta name="robots" content="noindex">' : ""}<link rel="canonical" href="${esc(url)}">
<meta property="og:type" content="website"><meta property="og:site_name" content="Touch Grass"><meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(description)}"><meta property="og:url" content="${esc(url)}">
${image ? `<meta property="og:image" content="${esc(image)}"><meta property="og:image:alt" content="${esc(title)}"><meta name="twitter:image" content="${esc(image)}"><meta name="twitter:image:alt" content="${esc(title)}">` : ""}
<meta name="twitter:card" content="${image ? "summary" : "summary"}"><meta name="twitter:title" content="${esc(title)}"><meta name="twitter:description" content="${esc(description)}">
<meta name="theme-color" content="#12402a"><link rel="preconnect" href="https://fonts.googleapis.com"><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Nunito:wght@600;800&display=swap"><link rel="preload" as="font" type="font/woff2" href="/wago/fonts/titan-one.woff2" crossorigin><link rel="stylesheet" href="/wago/css/public.css?v=5"></head><body>${body}</body></html>`;
}

const CAT = { origins: "Origins", outdoors: "Outdoors", community: "Community", environmental_impact: "Environmental impact", brand_appearances: "Brand appearances", seasonal: "Seasonal" };
const stampArt = (s, size) => `<img src="/wago/stamps/${esc(s.art || s.slug)}.webp" alt="" width="${size}" height="${size}" onerror="this.remove()">`;
// Earned, public stamps only (the data layer already dropped hidden ones). The holder's featured stamps get a showcase; the rest follow.
function stampList(stamps, featured) {
  if (!stamps || !stamps.length) return "";
  const f = (featured || []).map((slug) => stamps.find((s) => s.slug === slug)).filter(Boolean), fs = new Set(f.map((s) => s.slug)), rest = stamps.filter((s) => !fs.has(s.slug));
  const showcase = f.length ? `<h2 class="wp-h2">Featured stamps</h2><ul class="wp-feat">${f.map((s) => `<li class="wp-feat-i">${stampArt(s, 64)}<span>${esc(s.title)}</span></li>`).join("")}</ul>` : "";
  const list = rest.length ? `<h2 class="wp-h2">${f.length ? "More stamps" : `${stamps.length} ${stamps.length === 1 ? "stamp" : "stamps"} earned`}</h2><ul class="wp-stamps">${rest.slice(0, 24).map((s) =>
    `<li class="wp-stamp" title="${esc(CAT[s.category] || "")}">${stampArt(s, 26)}${esc(s.title)}</li>`).join("")}</ul>` : "";
  return `${showcase}${list}<p class="wp-count">${stamps.length} ${stamps.length === 1 ? "stamp" : "stamps"} earned in total</p>`;
}
const monthYear = (iso) => { try { const d = new Date(iso); return isNaN(d) ? "" : d.toLocaleDateString("en-US", { month: "short", year: "numeric", timeZone: "UTC" }); } catch { return ""; } };
function traitList(traits) {
  if (!traits || !traits.length) return "";
  return `<h2 class="wp-h2">Traits</h2><dl class="wp-traits">${traits.slice(0, 12).map((t) => `<div class="wp-trait"><dt>${esc(t.type)}</dt><dd>${esc(t.value)}</dd></div>`).join("")}</dl>`;
}

// Native share sheet on phones; copies the link everywhere else. No dependencies.
const SHARE_JS = `<script>document.addEventListener("click",function(e){var b=e.target.closest(".wp-share");if(!b)return;var u=b.dataset.url,t=b.dataset.title;if(navigator.share){navigator.share({title:t,url:u}).catch(function(){});return}try{navigator.clipboard.writeText(u).then(function(){b.textContent="Link copied"},function(){b.textContent=u})}catch(x){b.textContent=u}});</script>`;

function characterPage(p) {
  const heading = p.nickname ? `${p.nickname}` : `WAGO #${p.number}`;
  const title = `${heading} \u00b7 WAGO Origins #${p.number}`;
  const description = p.bio || `WAGO Origins #${p.number}, a verified character from the Touch Grass world. 999 characters, one mission: get outside.`;
  const url = `${SITE}/wago/${p.number}`;
  const body = `<nav class="wp-nav"><a href="/">Touch Grass</a><a href="/wago/">WAGO Origins</a></nav><main class="wp"><article class="wp-card">
<img class="wp-art" src="${esc(p.image)}" alt="WAGO Origins #${p.number}" width="480" height="480">
<p class="wp-kicker">WAGO Origins #${p.number} of 999</p><h1>${esc(heading)}</h1>${monthYear(p.since) ? `<p class="wp-since">Verified by Touch Grass since ${esc(monthYear(p.since))}</p>` : ""}${p.bio ? `<p class="wp-bio">${esc(p.bio)}</p>` : ""}
${traitList(p.traits)}${stampList(p.stamps, p.featured)}<p class="wp-note">Verified on-chain by Touch Grass.</p>
<p><a class="wp-btn" href="/passport/">Get your Passport</a></p><p><button type="button" class="wp-share" data-url="${esc(url)}" data-title="${esc(title)}">Share this WAGO</button></p><p><a class="wp-link" href="/wago/studio/">Open WAGO Studio</a></p></article></main>${SHARE_JS}`;
  return shell({ title, description, url, image: p.image, body });
}

function notFoundPage(n) {
  return shell({ title: "WAGO not found \u00b7 Touch Grass", description: "This WAGO hasn't been claimed yet.", url: `${SITE}/wago/${n}`, noindex: true,
    body: `<main class="wp"><article class="wp-card"><h1>No WAGO here yet</h1><p class="wp-bio">This one hasn't been claimed. Holders claim theirs by signing in at <a href="/wago/studio/">touchgrass.today/wago/studio</a>.</p></article></main>` });
}

module.exports = { characterPage, notFoundPage, esc };
