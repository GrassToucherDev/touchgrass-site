// GET /api/wago/templates -> the active templates admins have added (built-in ones ship with the site).
const { route } = require("../../lib/wago/http");
const { listActive } = require("../../lib/wago/studio");
module.exports = route({ method: "GET", auth: true }, async ({ db }) => listActive(db));
