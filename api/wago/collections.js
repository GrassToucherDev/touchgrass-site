// GET /api/wago/collections -> the active sets and, for each piece, whether the signed-in wallet holds it right now.
// Reads the chain live (like sign-in), so it can fail with 503; it never writes anything except keeping set badges in step.
const { route } = require("../../lib/wago/http");
const { allHeldBy } = require("../../lib/wago/ownership");
const { reconcile } = require("../../lib/wago/sets");

module.exports = route({ method: "GET", auth: true, limit: { key: "collections", max: 20, windowMs: 60000 } }, async ({ db, wallet }) => {
  let held;
  try { held = await allHeldBy(wallet); }
  catch (e) { throw Object.assign(new Error("Couldn't read your wallet right now. Try again in a minute."), { status: 503 }); }
  return { sets: await reconcile(db, wallet, held) };
});
