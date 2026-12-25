// Built-in Studio templates. Same "simple spec" admins edit, so any of these can be copied and tweaked in the admin.
export const CATEGORIES = [
  ["good_morning", "Good Morning"], ["good_night", "Good Night"], ["touch_grass_tuesday", "Touch Grass Tuesday"], ["weekend", "Weekend"],
  ["motivational", "Motivational"], ["seasonal", "Seasonal"], ["reaction", "Reaction Images"], ["profile_banner", "Profile Banners"],
  ["mobile_wallpaper", "Mobile Wallpapers"], ["passport_card", "Passport Cards"], ["achievement_card", "Achievement Cards"], ["community_event", "Community Events"],
];
export const CATEGORY_LABEL = Object.fromEntries(CATEGORIES);
const CREAM = "#fbf1cf", INK = "#10301f", YEL = "#ffd60a";
const spec = (from, to, o = {}) => ({ bg: { from, to, angle: o.angle ?? 180, pattern: o.pattern || "none", patternColor: o.pc || "#ffffff" }, decor: o.decor || [], shape: o.shape || "rounded", titleStyle: o.style || "plain", title: o.title || "", titleColor: o.tc || CREAM, subtitle: o.sub || "", subColor: o.sc || CREAM, frame: o.frame || INK, stamps: !!o.stamps });
const T = (slug, name, category, size, s) => ({ slug, name, category, size, status: "active", builtin: true, spec: s });

export const BUILTIN = [
  T("gm-sunrise", "Sunrise", "good_morning", "square", spec("#ffd9a0", "#f9a65a", { decor: ["sun", "clouds", "hills"], title: "GOOD MORNING", sub: "Time to touch grass" })),
  T("gm-meadow", "Meadow GM", "good_morning", "square", spec("#bfe8ff", "#e9fbd0", { decor: ["clouds", "flowers", "grass"], title: "GM", sub: "Good morning, grass touchers", shape: "circle" })),
  T("gm-story", "Sunrise wallpaper", "good_morning", "story", spec("#ffd9a0", "#f9a65a", { decor: ["sun", "clouds", "hills"], title: "GOOD MORNING", sub: "Time to touch grass" })),
  T("gn-moon", "Moonlight", "good_night", "square", spec("#1b1f4a", "#3b2f7a", { decor: ["moon", "stars"], title: "GOOD NIGHT", sub: "Touch grass tomorrow", shape: "arch" })),
  T("gn-forest", "Forest night", "good_night", "square", spec("#0d2b1c", "#1f5c36", { decor: ["stars", "moon", "hills"], title: "SLEEP WELL", sub: "See you at sunrise" })),
  T("gn-story", "Moonlight wallpaper", "good_night", "story", spec("#1b1f4a", "#3b2f7a", { decor: ["moon", "stars"], title: "GOOD NIGHT", sub: "Touch grass tomorrow", shape: "arch" })),
  T("tgt-classic", "Classic Tuesday", "touch_grass_tuesday", "square", spec("#2f7d3a", "#7dd35a", { decor: ["sun", "grass", "sparkles"], title: "TOUCH GRASS TUESDAY", sub: "Go outside. Touch grass." })),
  T("tgt-story", "Tuesday wallpaper", "touch_grass_tuesday", "story", spec("#2f7d3a", "#7dd35a", { decor: ["sun", "grass", "sparkles"], title: "TOUCH GRASS TUESDAY", sub: "Go outside. Touch grass." })),
  T("weekend-chill", "Weekend chill", "weekend", "square", spec("#7cc7f0", "#c8f0d0", { decor: ["sun", "clouds", "flowers"], title: "WEEKEND MODE", sub: "Phones down. Grass up." })),
  T("weekend-party", "Weekend party", "weekend", "square", spec("#ec7b1f", "#ffd60a", { decor: ["confetti"], title: "IT'S THE WEEKEND", sub: "Go touch some grass", tc: CREAM, shape: "circle" })),
  T("mot-grow", "Keep growing", "motivational", "square", spec("#12402a", "#1f5c36", { pattern: "tiles", decor: ["sparkles"], title: "KEEP GROWING", sub: "One step outside at a time" })),
  T("mot-sun", "You got this", "motivational", "square", spec("#f6a93b", "#ffd60a", { pattern: "rays", pc: "#ffffff", title: "YOU GOT THIS", sub: "Touch grass. Reset. Repeat." })),
  T("mot-story", "Keep growing wallpaper", "motivational", "story", spec("#12402a", "#1f5c36", { pattern: "tiles", decor: ["sparkles"], title: "KEEP GROWING", sub: "One step outside at a time" })),
  T("season-spring", "Spring", "seasonal", "square", spec("#fbd0e8", "#d9f5c0", { decor: ["flowers", "clouds", "grass"], title: "HELLO SPRING", sub: "Everything is blooming" })),
  T("season-summer", "Summer", "seasonal", "square", spec("#7cc7f0", "#ffe9a0", { decor: ["sun", "hills"], title: "SUMMER VIBES", sub: "Long days, soft grass" })),
  T("season-fall", "Fall", "seasonal", "square", spec("#f2a65a", "#a8531d", { decor: ["leaves"], title: "FALL FEELS", sub: "Crunchy leaves, cozy walks" })),
  T("season-winter", "Winter", "seasonal", "square", spec("#9cc9ea", "#eef8ff", { decor: ["snow"], title: "WINTER WAGO", sub: "Bundle up and head out" })),
  T("react-lol", "LOL", "reaction", "square", spec("#ffd60a", "#f6a93b", { pattern: "dots", style: "bubble", title: "LOL", tc: INK, decor: ["sparkles"] })),
  T("react-wow", "WOW", "reaction", "square", spec("#7cc7f0", "#4aa3df", { style: "bubble", title: "WOW!", tc: INK, decor: ["stars"], shape: "circle" })),
  T("react-love", "Love it", "reaction", "square", spec("#ffc2d4", "#f472b6", { style: "bubble", title: "LOVE IT", tc: "#e8553a", decor: ["hearts"] })),
  T("banner-meadow", "Meadow banner", "profile_banner", "banner", spec("#2f7d3a", "#7dd35a", { decor: ["clouds", "grass"], title: "TOUCH GRASS", sub: "WAGO ORIGINS", shape: "circle" })),
  T("banner-night", "Night banner", "profile_banner", "banner", spec("#1b1f4a", "#3b2f7a", { decor: ["stars", "moon"], title: "NIGHT OWL", sub: "Grass in the morning", shape: "circle" })),
  T("banner-sunny", "Sunny banner", "profile_banner", "banner", spec("#ffd9a0", "#f9a65a", { decor: ["sun", "hills"], title: "GOOD VIBES", sub: "Only good vibes", shape: "circle" })),
  T("wall-meadow", "Meadow", "mobile_wallpaper", "story", spec("#bfe8ff", "#9ed97a", { decor: ["clouds", "hills", "flowers"] })),
  T("wall-night", "Night sky", "mobile_wallpaper", "story", spec("#1b1f4a", "#3b2f7a", { decor: ["stars", "moon", "hills"], shape: "arch" })),
  T("wall-sunrise", "Sunrise", "mobile_wallpaper", "story", spec("#ffd9a0", "#f9a65a", { decor: ["sun", "clouds", "hills"] })),
  T("passport-card", "Passport card", "passport_card", "square", spec("#12402a", "#1f5c36", { pattern: "tiles", title: "WAGO PASSPORT", sub: "Verified holder", stamps: true })),
  T("achv-stamps", "Achievement unlocked", "achievement_card", "square", spec("#f6a93b", "#ec7b1f", { pattern: "rays", decor: ["sparkles"], title: "ACHIEVEMENT", sub: "Earned the hard way", stamps: true })),
  T("event-meetup", "Meetup", "community_event", "square", spec("#2f7d3a", "#12402a", { decor: ["confetti"], title: "COMMUNITY MEETUP", sub: "Come touch grass with us" })),
  T("event-cleanup", "Cleanup crew", "community_event", "square", spec("#7cc7f0", "#c8f0d0", { decor: ["clouds", "grass"], title: "CLEANUP CREW", sub: "Leave it better than you found it", shape: "circle" })),
];
