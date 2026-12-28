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
