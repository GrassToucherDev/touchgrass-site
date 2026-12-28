// Studio captions: ready-to-post lines in WAGO's voice, chosen by template. Pure functions, no network.
// Tokens: {n} = "WAGO #88", {name} = the holder's nickname, {stamps} = "3 stamps". A line only appears when its tokens can be filled.
// House rules: playful and outdoorsy, no investment or price talk, no promises about rewards, links are added separately.
const LEGACY = { passport_card: "card", achievement_card: "card" };
const GENERAL = [
  "{n} is out touching grass.",
  "{n} went outside. You should too.",
  "Today's agenda for {n}: sunshine, fresh air, grass.",
  "{name} the WAGO is on the move. {n}.",
  "Real grass. Real air. {n} approves.",
];
const POOLS = {
  good_morning: [
    "GM from {n}. Time to touch grass.",
    "Good morning from the meadow. {n} is up and outside.",
    "Rise, stretch, touch grass. GM from {n}.",
    "{name} says GM. Go find some sunshine.",
    "The sun is up, so is {n}. GM.",
    "GM. Phone down for five minutes and look at a tree. Love, {n}.",
  ],
  good_night: [
    "Goodnight from {n}. Touch grass tomorrow.",
    "Moon's out, {n} is heading in. Sleep well.",
    "{name} is calling it a night. See you at sunrise.",
    "Lights out for {n}. Fresh air waits for the morning.",
    "Night walk done. Goodnight from {n}.",
    "Sleep well, touch grass tomorrow. {n} signing off.",
  ],
  touch_grass_tuesday: [
    "Touch Grass Tuesday with {n}. Go outside, then tell me about it.",
    "It's Tuesday. {n} is already outside. Your turn.",
    "Touch Grass Tuesday check-in from {n}. What did you touch today?",
    "Midweek reset: {n} says step outside for ten minutes.",
    "Tuesday rule: leave the screen, find the grass. {n} is on it.",
  ],
  weekend: [
    "{n} is off the clock. Phones down, grass up.",
    "Weekend mode: on. {n} is outside.",
    "Saturday plans for {n}: a park, a picnic, zero notifications.",
    "{name} says the weekend belongs outdoors.",
    "Go somewhere green this weekend. {n} will meet you there.",
  ],
  motivational: [
    "{n} says keep growing. One step outside at a time.",
    "Small walks add up. {n} is proof.",
    "You got this. Go outside, then take the next step. {n}.",
    "Slow growth is still growth. {n} reminds you to touch grass.",
    "Reset, repeat, touch grass. {n}.",
  ],
  seasonal: [
    "Season check-in from {n}. Go see what's changed outside.",
    "{n} is out enjoying the season.",
    "Every season has something to touch. {n} agrees.",
  ],
  reaction: [
    "{n}, reacting.",
    "{n} has thoughts. All of them are outdoors.",
    "Me, after reading the timeline: {n} goes outside.",
    "{name} has entered the chat. Immediately wants to go for a walk.",
  ],
  profile_banner: [
    "New banner, courtesy of {n}.",
    "Fresh banner. {n} brought the meadow.",
    "Profile refresh: {n} on the horizon.",
  ],
  mobile_wallpaper: [
    "{n} on my lock screen. Reminder to go outside.",
    "New wallpaper: {n}, guarding my phone and my screen time.",
    "Every unlock, a gentle nudge to touch grass. {n}.",
    "Lock screen upgrade by {n}.",
  ],
  card: [
    "{n} earned {stamps}. Still going.",
    "Achievement unlocked for {n}. Back outside now.",
    "{name} added to the stamp book. {n} keeps collecting.",
    "Another stamp for {n}. Earned outdoors, the slow way.",
    "{n} and the stamp book: {stamps} and counting.",
    "{n}, verified holder.",
    "My WAGO Passport: {n}, ready for the next adventure.",
    "{name}'s passport card. {n}, verified.",
    "Passport check: {n} is on the books.",
  ],
  poster: [
    "Coming to a park near you: {n}.",
    "{n}. Rated O for Outdoors.",
    "Now showing: {n} touches grass.",
    "Critics agree: {n} should go outside more. {n} agrees.",
    "This summer, one WAGO goes outside. {n}.",
  ],
  community_event: [
    "{n} is showing up. Come touch grass with us.",
    "Community time. {n} is there, are you?",
    "{n} at the meetup. Say hi.",
    "Good people, good grass. {n} is in.",
    "{name} was there. Event stamp earned.",
  ],
};
const SLUG_POOLS = {
  "season-spring": ["Hello spring from {n}. Everything is blooming.", "{n} is out among the blossoms. Spring is here.", "First warm walk of the year. {n} approves."],
  "season-summer": ["Summer vibes from {n}. Long days, soft grass.", "{n} is soaking up the sun. Go find some shade and some grass.", "Summer says go outside. {n} is already there."],
  "season-fall": ["Fall feels from {n}. Crunchy leaves, cozy walks.", "{n} is leaf-peeping. Join in.", "Sweater weather walk with {n}."],
  "season-winter": ["Winter WAGO. {n} is bundled up and heading out.", "Cold air, warm scarf, {n} on a walk.", "Even in winter, {n} finds something to touch. Snow counts."],
  "post-summer": ["Greetings from summer. Wish you were here. {n}.", "Postcard from {n}: sunshine, sand, soft grass."],
  "post-meadow": ["Greetings from the meadow. Wish you were here. {n}.", "Postcard from {n}: all green, no signal."],
};
const LAYOUT_POOLS = {
  card: ["{n} as a card. Founding energy, outdoor energy.", "Pulled {n} out of the binder. Holo shine and all.", "{name}'s card. {n}, edition and stamps on display."],
  cardback: ["Flip side of {n}. Edition and stamps on the back.", "The back of the card: {n}, stamps and all.", "{name}'s card, flipped. {n}."],
  polaroid: ["Polaroid of {n}, taken outside, obviously.", "Instant photo. Instant fresh air. {n}.", "{n}, caught mid-walk."],
  postcard: ["Postcard from {n}. Wish you were here.", "Mail from the meadow. Love, {n}."],
  poster: ["Coming to a park near you: {n}.", "{n}. Rated O for Outdoors.", "Now showing: {n} touches grass."],
};
const TAGS = "#TouchGrass #WAGO";
export const X_LIMIT = 280, LINK_COST = 23;

const fill = (line, c) => line.replace(/\{n\}/g, c.number ? `WAGO #${c.number}` : "my WAGO").replace(/\{name\}/g, c.name || "").replace(/\{stamps\}/g, c.stampCount ? `${c.stampCount} stamp${c.stampCount === 1 ? "" : "s"}` : "").replace(/\s+/g, " ").replace(/\s+([.,!?])/g, "$1").replace(/(^|[.!?] )my WAGO/g, "$1My WAGO").trim();
// Every caption ends on punctuation. Trailing spaces, commas, colons and dashes are swapped for a full stop.
export const finish = (t) => { t = (t || "").trim().replace(/[\s,;:\u2013\u2014-]+$/, ""); return t && !/[.!?\u2026][)"'\u201d\u2019]*$/.test(t) ? t + "." : t; };
const usable = (line, c) => !(line.includes("{name}") && !c.name) && !(line.includes("{stamps}") && !c.stampCount);

// The ordered list of caption options for a template. The first one is the default; "another idea" walks the rest.
export function options(tpl, ctx) {
  const c = { number: ctx.number, name: ctx.name || "", stampCount: ctx.stampCount || 0 };
  const lay = tpl.spec && tpl.spec.layout && tpl.spec.layout !== "standard" ? tpl.spec.layout : null;
  const raw = [...(SLUG_POOLS[tpl.slug] || []), ...(POOLS[LEGACY[tpl.category] || tpl.category] || []), ...(lay ? LAYOUT_POOLS[lay] || [] : []), ...GENERAL];
  const seen = new Set(), out = [];
  for (const l of raw) { if (!usable(l, c)) continue; const t = finish(fill(l, c)); if (t && !seen.has(t)) { seen.add(t); out.push(t); } }
  return out;
}
// A finished post: caption plus (optionally) hashtags. The link is added by the sharing step, so it is not counted here.
export const compose = (text, tags) => { const t = /#TouchGrass/i.test(text || "") ? (text || "").trim() : finish(text); return (tags && t && !/#TouchGrass/i.test(t) ? `${t} ${TAGS}` : t).trim(); };
export const fits = (text) => text.length + 1 + LINK_COST <= X_LIMIT;
export const _pools = { POOLS, SLUG_POOLS, LAYOUT_POOLS, GENERAL };
