// Shapes database rows for the dashboard. Owners see their own pending text (marked), the public never does.
function toDashboard(rows, account) {
  const characters = (rows || []).map((r) => ({
    mint: r.mint, number: r.number, name: r.name, image: r.image_url,
    nickname: r.nickname, bio: r.bio, textReview: r.text_review,
    traits: Object.entries(r.traits && typeof r.traits === "object" ? r.traits : {}).slice(0, 12).map(([type, value]) => ({ type: String(type), value: String(value) })),
    isPrimary: !!account.primary_mint && account.primary_mint === r.mint,
  }));
  const primaryMint = (characters.find((c) => c.isPrimary) || characters[0] || {}).mint || null; // default: lowest number
  return { characters, primaryMint, explicitPrimary: !!account.primary_mint };
}
module.exports = { toDashboard };
