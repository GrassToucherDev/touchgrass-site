"use strict";
const { test } = require("node:test");
const assert = require("node:assert/strict");
const { characterPage } = require("../lib/wago/render");

const base = { number: 88, image: "https://x.test/a.png", nickname: null, bio: null, stamps: [] };

test("traits are listed on the public page and escaped", () => {
  const html = characterPage({ ...base, traits: [{ type: "Hat", value: "Red Beanie" }, { type: "Eyes", value: "<script>alert(1)</script>" }] });
  assert.match(html, /Traits/); assert.match(html, /Red Beanie/);
  assert.ok(!html.includes("<script>alert(1)</script>"));
  assert.match(html, /&lt;script&gt;/);
});

test("no traits section when a WAGO has none", () => {
  assert.ok(!characterPage({ ...base, traits: [] }).includes("wp-traits"));
  assert.ok(!characterPage(base).includes("wp-traits"));
});

test("share preview carries image alt text", () => {
  const html = characterPage({ ...base, traits: [] });
  assert.match(html, /og:image:alt/); assert.match(html, /twitter:image:alt/);
});

const st = (slug, title) => ({ slug, title, category: "origins", rarity: "common", art: slug });

test("featured stamps get a showcase and the rest follow", () => {
  const html = characterPage({ ...base, traits: [], stamps: [st("a", "Alpha"), st("b", "Bravo"), st("c", "Charlie")], featured: ["b"] });
  assert.match(html, /Featured stamps/); assert.match(html, /More stamps/); assert.match(html, /3 stamps earned in total/);
  assert.ok(html.indexOf("Bravo") < html.indexOf("Alpha"));
});

test("without featured stamps the list stays as before", () => {
  const html = characterPage({ ...base, traits: [], stamps: [st("a", "Alpha")], featured: [] });
  assert.ok(!html.includes("Featured stamps")); assert.match(html, /1 stamp earned/);
});

test("verified-since shows month and year only", () => {
  const html = characterPage({ ...base, traits: [], stamps: [], since: "2026-12-28T15:00:00Z" });
  assert.match(html, /Verified by Touch Grass since Dec 2026/); assert.ok(!html.includes("28"));
});

test("the public page never shows sets, which belong to a wallet and not to the NFT", () => {
  const html = characterPage({ ...base, traits: [], stamps: [], sets: ["Elementals"] });
  assert.ok(!html.includes("Sets completed")); assert.ok(!html.includes("Elementals"));
});

test("no since line when there is no date", () => {
  assert.ok(!characterPage({ ...base, traits: [], stamps: [] }).includes("wp-since"));
});
