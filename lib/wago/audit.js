// Append-only audit trail for anything that changes a character or the catalogue.
// Never throws: losing an audit line must not break the user's action, but it is logged loudly.
async function audit(db, { actor, action, target = null, detail = {} }) {
  try { await db.insert("audit_log", [{ actor, action, target, detail }]); }
  catch (e) { console.error("[wago] AUDIT WRITE FAILED", action, e && e.message); }
}
module.exports = { audit };
