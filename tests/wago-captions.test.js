// Run with: node --test tests/wago-captions.test.js
const { test } = require("node:test");
const assert = require("node:assert/strict");
const load = () => import("../wago/js/studio/captions.js");
const tpl = (slug, category, layout) => ({ slug, category, spec: layout ? { layout } : {} });

test("captions: every template category and the layouts have several options", async () => {
  const C = await load();
  for (const cat of ["good_morning", "good_night", "touch_grass_tuesday", "weekend", "motivational", "seasonal", "reaction", "profile_banner", "mobile_wallpaper", "card", "poster", "passport_card", "achievement_card", "community_event"])
    assert.ok(C.options(tpl("x", cat), { number: 7, name: "Sunny", stampCount: 2 }).length >= 5, cat);
  assert.ok(C.options(tpl("card-holo", "achievement_card", "card"), { number: 7 })[0].includes("WAGO #7"));
});

test("captions: names and stamp counts only appear when they are real", async () => {
  const C = await load();
  const none = C.options(tpl("x", "achievement_card"), { number: 88, name: "", stampCount: 0 }).join("\n");
  assert.ok(!/\{|\}/.test(none) && !/\bstamps\b.*counting/.test(none) && !/undefined|NaN/.test(none));
  const some = C.options(tpl("x", "achievement_card"), { number: 88, name: "Sunny", stampCount: 1 });
  assert.ok(some.some((l) => l.includes("1 stamp.")) || some.some((l) => l.includes("1 stamp ")));
  assert.ok(some.some((l) => l.includes("Sunny")));
  assert.ok(!C.options(tpl("x", "good_morning"), { number: 88, name: "", stampCount: 0 }).some((l) => /\bsays GM\b/.test(l) && /^\s/.test(l)));
});

test("captions: season templates get season-specific lines first, and no duplicates", async () => {
  const C = await load();
  const o = C.options(tpl("season-winter", "seasonal"), { number: 3 });
  assert.match(o[0], /Winter|bundled|Cold/i);
  assert.equal(new Set(o).size, o.length);
});

test("captions: house rules, no money or reward talk in any line", async () => {
  const C = await load(), all = [];
  const p = C._pools; for (const g of [p.POOLS, p.SLUG_POOLS, p.LAYOUT_POOLS]) for (const v of Object.values(g)) all.push(...v); all.push(...p.GENERAL);
  assert.ok(all.length > 60);
  for (const l of all) { assert.ok(!/invest|profit|price|floor|pump|airdrop|giveaway|guarantee|reward|earn money|\bbuy\b|\bsell\b|\bmint\b|\bto the moon\b/i.test(l), l); assert.ok(l.length <= 120, l); }
});

test("captions: hashtags are optional, never doubled, and the X length check counts the link", async () => {
  const C = await load();
  assert.equal(C.compose("Hi.", false), "Hi.");
  assert.equal(C.compose("Hi.", true), "Hi. #TouchGrass #WAGO");
  assert.equal(C.compose("Hi #TouchGrass", true), "Hi #TouchGrass");
  assert.ok(C.fits("a".repeat(250)) && !C.fits("a".repeat(260)));
  const longest = Math.max(...Object.values(C._pools.POOLS).flat().map((l) => l.length));
  assert.ok(C.fits(C.compose("x".repeat(longest + 12), true)));
});

test("categories: every built-in template sits in a listed content type, and the server accepts them all", async () => {
  const T = await import("../wago/js/studio/templates.js"), S = require("../lib/wago/studio");
  const keys = T.CATEGORIES.map(([k]) => k);
  assert.equal(new Set(keys).size, keys.length);
  for (const t of T.BUILTIN) { assert.ok(keys.includes(T.catOf(t)), `${t.slug}: ${t.category}`); assert.doesNotThrow(() => S.validateTemplate({ slug: t.slug, name: t.name, category: t.category, size: t.size, status: "active", spec: { ...t.spec, titleColor: t.spec.titleColor, subColor: t.spec.subColor, frame: t.spec.frame } }), t.slug); }
  assert.equal(T.catOf({ category: "passport_card" }), "card"); assert.equal(T.catOf({ category: "achievement_card" }), "card"); assert.equal(T.catOf({ category: "weekend" }), "weekend");
});
