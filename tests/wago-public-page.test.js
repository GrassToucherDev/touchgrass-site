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
