import { finish } from "./captions.js";
// Built-in Studio templates. Same "simple spec" admins edit, so any of these can be copied and tweaked in the admin.
// Categories are content types: what the image says or is for. The size picker separates posts, banners and wallpapers.
export const CATEGORIES = [
  ["good_morning", "Good Morning"], ["good_night", "Good Night"], ["card", "Cards"], ["touch_grass_tuesday", "Touch Grass Tuesday"],
  ["weekend", "Weekend"], ["community_event", "Cleanups & Events"], ["motivational", "Motivational"], ["seasonal", "Seasonal"],
  ["reaction", "Reactions"], ["poster", "Posters"], ["profile_picture", "Profile Pictures"], ["profile_banner", "Profile Banners"], ["mobile_wallpaper", "Wallpapers"],
];
// Older template records (made before the reorganisation) keep working: these categories now live under Cards.
export const LEGACY_CATEGORY = { passport_card: "card", achievement_card: "card" };
export const catOf = (t) => LEGACY_CATEGORY[t.category] || t.category;
export const CATEGORY_LABEL = Object.fromEntries(CATEGORIES);
const CREAM = "#fbf1cf", INK = "#10301f", YEL = "#ffd60a";
const spec = (from, to, o = {}) => ({ bg: { from, to, angle: o.angle ?? 180, pattern: o.pattern || "none", patternColor: o.pc || "#ffffff" }, decor: o.decor || [], shape: o.shape || "rounded", titleStyle: o.style || "plain", title: o.title || "", titleColor: o.tc || CREAM, subtitle: finish(o.sub), subColor: o.sc || CREAM, frame: o.frame || INK, stamps: !!o.stamps, layout: o.layout || "standard", accent: o.accent || "green", fx: o.fx || [], scene: o.scene || "" });
const T = (slug, name, category, size, s, art) => ({ slug, name, category, size, status: "active", builtin: true, spec: s, ...(art ? { bgArt: `/wago/studio/bg/${art}.webp` } : {}) });

export const BUILTIN = [
  T("scene-sunrise", "Sunrise scene", "good_morning", "square", spec("#f5b88b", "#fff0c4", { layout: "scene", scene: "sunrise", title: "GOOD MORNING", sub: "Time to touch grass" })),
  T("scene-sunrise-story", "Sunrise scene wallpaper", "good_morning", "story", spec("#f5b88b", "#fff0c4", { layout: "scene", scene: "sunrise", title: "GOOD MORNING", sub: "Time to touch grass" })),
  T("scene-night", "Moonlit scene", "good_night", "square", spec("#0b1038", "#4a3a8e", { layout: "scene", scene: "night", title: "GOOD NIGHT", sub: "Touch grass tomorrow" })),
  T("scene-night-story", "Moonlit scene wallpaper", "good_night", "story", spec("#0b1038", "#4a3a8e", { layout: "scene", scene: "night", title: "GOOD NIGHT", sub: "Touch grass tomorrow" })),
  T("scene-weekend", "Weekend scene", "weekend", "square", spec("#58bff0", "#fff1c2", { layout: "scene", scene: "weekend", title: "WEEKEND MODE", sub: "Phones down. Grass up." })),
  T("scene-weekend-story", "Weekend scene wallpaper", "weekend", "story", spec("#58bff0", "#fff1c2", { layout: "scene", scene: "weekend", title: "WEEKEND MODE", sub: "Phones down. Grass up." })),
  T("gm-sunrise", "Sunrise", "good_morning", "square", spec("#ffd9a0", "#f9a65a", { fx: ["glow"], decor: [], title: "GOOD MORNING", sub: "Time to touch grass" }), "sunrise-meadow"),
  T("gm-meadow", "Meadow GM", "good_morning", "square", spec("#bfe8ff", "#e9fbd0", { fx: ["glow"], decor: [], title: "GM", sub: "Good morning, grass touchers", shape: "circle" }), "misty"),
  T("gm-story", "Sunrise wallpaper", "good_morning", "story", spec("#ffd9a0", "#f9a65a", { fx: ["glow"], decor: [], title: "GOOD MORNING", sub: "Time to touch grass" }), "story-sunrise"),
  T("gn-moon", "Moonlight", "good_night", "square", spec("#1b1f4a", "#3b2f7a", { fx: ["sparkle"], decor: [], title: "GOOD NIGHT", sub: "Touch grass tomorrow", shape: "arch" }), "moonlit"),
  T("gn-forest", "Forest night", "good_night", "square", spec("#0d2b1c", "#1f5c36", { fx: ["sparkle"], decor: ["stars", "moon", "hills"], title: "SLEEP WELL", sub: "See you at sunrise" })),
  T("gn-story", "Moonlight wallpaper", "good_night", "story", spec("#1b1f4a", "#3b2f7a", { decor: [], title: "GOOD NIGHT", sub: "Touch grass tomorrow", shape: "arch" }), "story-night"),
  T("tgt-classic", "Classic Tuesday", "touch_grass_tuesday", "square", spec("#2f7d3a", "#7dd35a", { fx: ["glow", "sparkle"], decor: [], title: "TOUCH GRASS TUESDAY", sub: "Go outside. Touch grass." }), "golden-hills"),
  T("tgt-story", "Tuesday wallpaper", "touch_grass_tuesday", "story", spec("#2f7d3a", "#7dd35a", { fx: ["grass", "sparkle"], decor: ["sun", "grass"], title: "TOUCH GRASS TUESDAY", sub: "Go outside. Touch grass." })),
  T("weekend-chill", "Weekend chill", "weekend", "square", spec("#7cc7f0", "#c8f0d0", { fx: ["glow"], decor: [], title: "WEEKEND MODE", sub: "Phones down. Grass up." }), "seaside"),
  T("weekend-party", "Weekend party", "weekend", "square", spec("#ec7b1f", "#ffd60a", { fx: ["confetti"], decor: [], title: "IT'S THE WEEKEND", sub: "Go touch some grass", tc: CREAM, shape: "circle" })),
  T("mot-grow", "Keep growing", "motivational", "square", spec("#12402a", "#1f5c36", { fx: ["leaf", "sparkle"], pattern: "tiles", decor: [], title: "KEEP GROWING", sub: "One step outside at a time" })),
  T("mot-sun", "You got this", "motivational", "square", spec("#f6a93b", "#ffd60a", { fx: ["glow"], pattern: "rays", pc: "#ffffff", title: "YOU GOT THIS", sub: "Touch grass. Reset. Repeat." })),
  T("mot-story", "Keep growing wallpaper", "motivational", "story", spec("#12402a", "#1f5c36", { fx: ["leaf", "sparkle"], pattern: "tiles", decor: [], title: "KEEP GROWING", sub: "One step outside at a time" })),
  T("season-spring", "Spring", "seasonal", "square", spec("#fbd0e8", "#d9f5c0", { fx: ["leaf"], decor: [], title: "HELLO SPRING", sub: "Everything is blooming" }), "spring"),
  T("season-summer", "Summer", "seasonal", "square", spec("#7cc7f0", "#ffe9a0", { fx: ["glow"], decor: [], title: "SUMMER VIBES", sub: "Long days, soft grass" }), "golden-hills"),
  T("season-fall", "Fall", "seasonal", "square", spec("#f2a65a", "#a8531d", { decor: [], title: "FALL FEELS", sub: "Crunchy leaves, cozy walks" }), "autumn"),
  T("season-winter", "Winter", "seasonal", "square", spec("#9cc9ea", "#eef8ff", { decor: ["snow"], title: "WINTER WAGO", sub: "Bundle up and head out" }), "snow"),
  T("react-lol", "LOL", "reaction", "square", spec("#ffd60a", "#f6a93b", { pattern: "dots", style: "bubble", title: "LOL", tc: INK, decor: ["sparkles"] })),
  T("react-wow", "WOW", "reaction", "square", spec("#7cc7f0", "#4aa3df", { style: "bubble", title: "WOW!", tc: INK, decor: ["stars"], shape: "circle" })),
  T("react-love", "Love it", "reaction", "square", spec("#ffc2d4", "#f472b6", { style: "bubble", title: "LOVE IT", tc: "#e8553a", decor: ["hearts"] })),
  T("banner-meadow", "Meadow banner", "profile_banner", "banner", spec("#2f7d3a", "#7dd35a", { decor: [], title: "TOUCH GRASS", sub: "WAGO ORIGINS", shape: "circle" }), "banner-sunrise"),
  T("banner-night", "Night banner", "profile_banner", "banner", spec("#1b1f4a", "#3b2f7a", { decor: [], title: "NIGHT OWL", sub: "Grass in the morning", shape: "circle" }), "banner-night"),
  T("banner-sunny", "Sunny banner", "profile_banner", "banner", spec("#ffd9a0", "#f9a65a", { fx: ["glow"], decor: [], title: "GOOD VIBES", sub: "Only good vibes", shape: "circle" }), "banner-sunset"),
  T("wall-meadow", "Seaside", "mobile_wallpaper", "story", spec("#bfe8ff", "#9ed97a", { decor: [] }), "story-seaside"),
  T("wall-night", "Night sky", "mobile_wallpaper", "story", spec("#1b1f4a", "#3b2f7a", { decor: ["stars", "moon", "hills"], shape: "arch" })),
  T("wall-sunrise", "Sunrise", "mobile_wallpaper", "story", spec("#ffd9a0", "#f9a65a", { fx: ["glow", "sparkle"], decor: [] }), "story-golden"),
  T("passport-card", "Passport card", "card", "square", spec("#12402a", "#1f5c36", { pattern: "tiles", title: "WAGO PASSPORT", sub: "Verified holder", stamps: true })),
  T("achv-stamps", "Achievement unlocked", "card", "square", spec("#f6a93b", "#ec7b1f", { fx: ["sparkle"], pattern: "rays", decor: [], title: "ACHIEVEMENT", sub: "Earned the hard way", stamps: true })),
  T("event-meetup", "Meetup", "community_event", "square", spec("#2f7d3a", "#12402a", { fx: ["confetti", "grass"], decor: [], title: "COMMUNITY MEETUP", sub: "Come touch grass with us" })),
  T("event-cleanup", "Cleanup crew", "community_event", "square", spec("#7cc7f0", "#c8f0d0", { fx: ["grass", "leaf"], decor: ["clouds", "grass"], title: "CLEANUP CREW", sub: "Leave it better than you found it", shape: "circle" })),
  // Layout templates: whole compositions rather than a framed portrait.
  T("pfp-forest", "Forest", "profile_picture", "square", spec("#12402a", "#2f7d3a", { layout: "pfp", pattern: "tiles", decor: ["bokeh"], fx: ["sparkle"] })),
  T("pfp-sun", "Sunny", "profile_picture", "square", spec("#f6a93b", "#ec7b1f", { layout: "pfp", pattern: "dots", fx: ["sparkle", "glow"] })),
  T("pfp-night", "Midnight", "profile_picture", "square", spec("#1b1f4a", "#3b2f7a", { layout: "pfp", pattern: "tiles", fx: ["sparkle"] })),
  T("pfp-sky", "Sky", "profile_picture", "square", spec("#58bff0", "#fff1c2", { layout: "pfp", fx: ["glow"], decor: ["bokeh"] })),
  T("card-holo", "Holo card", "card", "square", spec("#12402a", "#2f7d3a", { fx: ["sparkle"], layout: "card", pattern: "tiles", decor: ["bokeh"], title: "FOUNDING WAGO", sub: "Verified holder", stamps: true })),
  T("card-sun", "Sunny card", "card", "square", spec("#f6a93b", "#ec7b1f", { fx: ["sparkle", "glow"], layout: "card", pattern: "rays", decor: ["bokeh"], title: "GRASS TOUCHER", sub: "Out here touching grass", stamps: true })),
  T("card-night", "Midnight card", "card", "square", spec("#1b1f4a", "#3b2f7a", { fx: ["sparkle"], layout: "card", decor: [], title: "NIGHT OWL", sub: "Grass in the morning", stamps: true }), "moonlit"),
  T("card-story", "Card wallpaper", "card", "story", spec("#12402a", "#2f7d3a", { fx: ["sparkle"], layout: "card", pattern: "tiles", decor: ["bokeh"], title: "WAGO ORIGINS", sub: "Verified holder", stamps: true })),
  T("card-back", "Card back", "card", "square", spec("#0a0c0b", "#1c211e", { fx: ["sparkle"], layout: "cardback", pattern: "tiles", decor: ["bokeh"], title: "", sub: "", stamps: true })),
  T("card-back-story", "Card back wallpaper", "card", "story", spec("#0a0c0b", "#1c211e", { fx: ["sparkle"], layout: "cardback", pattern: "tiles", decor: ["bokeh"], title: "", sub: "", stamps: true })),
  T("pola-meadow", "Polaroid meadow", "good_morning", "square", spec("#bfe8ff", "#9ed97a", { layout: "polaroid", decor: [], title: "GM FROM THE MEADOW", sub: "Time to touch grass" }), "spring"),
  T("pola-night", "Polaroid night", "good_night", "square", spec("#1b1f4a", "#3b2f7a", { fx: ["sparkle"], layout: "polaroid", decor: ["bokeh"], title: "GOODNIGHT", sub: "Touch grass tomorrow" }), "moonlit"),
  T("pola-weekend", "Polaroid weekend", "weekend", "square", spec("#ffd60a", "#ec7b1f", { fx: ["confetti"], layout: "polaroid", decor: ["confetti", "sparkles"], title: "WEEKEND VIBES", sub: "Phones down. Grass up." })),
  T("pola-story", "Polaroid wallpaper", "mobile_wallpaper", "story", spec("#bfe8ff", "#9ed97a", { layout: "polaroid", decor: [], title: "OUT TOUCHING GRASS", sub: "Back soon" }), "story-golden"),
  T("post-meadow", "Greetings from the meadow", "seasonal", "square", spec("#bfe8ff", "#e9fbd0", { layout: "postcard", decor: [], title: "GREETINGS FROM THE MEADOW", sub: "Wish you were here", stamps: true }), "sunrise-meadow"),
  T("post-summer", "Summer postcard", "seasonal", "square", spec("#7cc7f0", "#ffe9a0", { layout: "postcard", accent: "orange", decor: [], title: "GREETINGS FROM SUMMER", sub: "Long days, soft grass", stamps: true }), "seaside"),
  T("poster-movie", "Movie poster", "poster", "square", spec("#12402a", "#12402a", { layout: "poster", title: "THE GRASS TOUCHER", sub: "He went outside. Everything changed." })),
  T("poster-sun", "Blockbuster poster", "poster", "square", spec("#12402a", "#12402a", { layout: "poster", title: "TOUCH GRASS", sub: "This summer, go outside." })),
  T("poster-story", "Poster wallpaper", "poster", "story", spec("#12402a", "#12402a", { layout: "poster", title: "THE GRASS TOUCHER", sub: "He went outside. Everything changed." })),
];
