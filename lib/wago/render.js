// Presentation for the public character page. Takes data, returns an HTML string. No data access here.
const esc = (s) => String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
const SITE = "https://touchgrass.today";

function shell({ title, description, url, image, body, noindex = false }) {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)}</title><meta name="description" content="${esc(description)}">
${noindex ? '<meta name="robots" content="noindex">' : ""}<link rel="canonical" href="${esc(url)}">
<meta property="og:type" content="website"><meta property="og:site_name" content="Touch Grass"><meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(description)}"><meta property="og:url" content="${esc(url)}">
${image ? `<meta property="og:image" content="${esc(image)}"><meta name="twitter:image" content="${esc(image)}">` : ""}
<meta name="twitter:card" content="${image ? "summary" : "summary"}"><meta name="twitter:title" content="${esc(title)}"><meta name="twitter:description" content="${esc(description)}">
<link rel="stylesheet" href="/brand.css"><link rel="stylesheet" href="/wago/css/public.css"></head><body>${body}</body></html>`;
}

function characterPage(p) {
  const heading = p.nickname ? `${p.nickname}` : `WAGO #${p.number}`;
  const title = `${heading} \u00b7 WAGO Origins #${p.number}`;
  const description = p.bio || `WAGO Origins #${p.number}, a verified character from the Touch Grass world. 999 characters, one mission: get outside.`;
  const url = `${SITE}/wago/${p.number}`;
  const body = `<main class="wp"><article class="wp-card">
<img class="wp-art" src="${esc(p.image)}" alt="WAGO Origins #${p.number}" width="480" height="480">
<p class="wp-kicker">WAGO Origins #${p.number} of 999</p><h1>${esc(heading)}</h1>${p.bio ? `<p class="wp-bio">${esc(p.bio)}</p>` : ""}
<p class="wp-note">Verified on-chain by Touch Grass.</p>
<p><a class="wp-btn" href="/passport/">Get your Passport</a> <a class="wp-link" href="/wago/app/">Manage your WAGOs</a></p></article></main>`;
  return shell({ title, description, url, image: p.image, body });
}

function notFoundPage(n) {
  return shell({ title: "WAGO not found \u00b7 Touch Grass", description: "This WAGO hasn't been claimed yet.", url: `${SITE}/wago/${n}`, noindex: true,
    body: `<main class="wp"><article class="wp-card"><h1>No WAGO here yet</h1><p class="wp-bio">This one hasn't been claimed. Holders claim theirs by signing in at <a href="/wago/app/">touchgrass.today/wago/app</a>.</p></article></main>` });
}

module.exports = { characterPage, notFoundPage, esc };
