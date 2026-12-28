"use strict";
const { test } = require("node:test");
const assert = require("node:assert/strict");
const T = require("../lib/wago/studio");

test("the scene layout is accepted by the template validator", () => {
  const out = T.validateTemplate({ slug: "my-scene", name: "My scene", category: "good_morning", size: "square", spec: { bg: { from: "#f5b88b", to: "#fff0c4" }, layout: "scene", title: "GOOD MORNING" } });
  assert.equal(out.spec.layout, "scene");
});

test("an unknown layout is still refused", () => {
  assert.throws(() => T.validateTemplate({ slug: "x", name: "X", category: "good_morning", size: "square", spec: { bg: { from: "#f5b88b" }, layout: "nope" } }));
});

test("trait list is read from NFT metadata, cleaned and capped", () => {
  const P = require("../api/_lib/passport");
  const t = P.traitsOf({ content: { metadata: { attributes: [{ trait_type: "Skin", value: "Fire" }, { trait_type: " Hat ", value: "Duck<b>" }, { trait_type: "", value: "x" }, { trait_type: "Skin", value: "Dup" }, ...Array.from({ length: 20 }, (_, i) => ({ trait_type: "T" + i, value: "v" }))] } } });
  assert.equal(t.Skin, "Fire"); assert.equal(t.Hat, "Duckb"); assert.equal(Object.keys(t).length, 12);
  assert.deepEqual(P.traitsOf({}), {}); assert.deepEqual(P.traitsOf({ content: { metadata: { attributes: "nope" } } }), {});
});
