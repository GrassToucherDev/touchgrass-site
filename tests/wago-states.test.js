"use strict";
const { test } = require("node:test");
const assert = require("node:assert/strict");
const load = () => import("../wago/js/states.js");

test("only a plain https link is used for the mint button", async () => {
  const { safeMintUrl } = await load();
  assert.equal(safeMintUrl("https://launchmynft.io/collections/abc"), "https://launchmynft.io/collections/abc");
  for (const bad of ["", null, undefined, "javascript:alert(1)", "http://example.com", "data:text/html,hi", "not a url"]) assert.equal(safeMintUrl(bad), "");
});

test("a wallet address is shortened for display", async () => {
  const { shortWallet } = await load();
  assert.equal(shortWallet("9UcGtJL58kNYiiUbCAYR9mhmzHjb4uRvrbp2aaqdi438"), "9UcG\u2026i438");
  assert.equal(shortWallet("abc"), "abc"); assert.equal(shortWallet(null), "");
});

test("each sign-in failure maps to the right screen", async () => {
  const { loginOutcome } = await load();
  const e = (status, message) => Object.assign(new Error(message), { status });
  assert.equal(loginOutcome(e(404, "Not found")).phase, "unavailable");
  assert.match(loginOutcome(e(undefined, "Signature cancelled. Nothing was shared.")).note, /Signature cancelled/);
  assert.equal(loginOutcome(e(undefined, "Signature cancelled. Nothing was shared.")).phase, "welcome");
  assert.equal(loginOutcome(e(429, "Too many requests.")).phase, "welcome");
  const lookup = loginOutcome(e(503, "Couldn't read your wallet right now. Try again in a minute."));
  assert.equal(lookup.phase, "down"); assert.match(lookup.note, /wallet and your WAGO are fine/);
  const offline = loginOutcome(e(0, "Couldn't reach WAGO."));
  assert.equal(offline.phase, "down"); assert.match(offline.note, /connection/);
  assert.equal(loginOutcome(e(500, "Something went wrong.")).phase, "down");
  assert.equal(loginOutcome(e(400, "That signature didn't match.")).phase, "welcome");
  assert.equal(loginOutcome(null).phase, "welcome");
});
