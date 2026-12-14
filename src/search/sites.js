export const searchSites = [
  { name: "dict.cc", favicon: "assets/favicons/dictcc.png", icon: "C", url: (w) => `https://www.dict.cc/?s=${encodeURIComponent(w)}` },
  { name: "Google", favicon: "assets/favicons/google.png", icon: "G", url: (w) => `https://www.google.com/search?q=${encodeURIComponent(`Bedeutung: "${w}"`)}` },
  { name: "Linguee", favicon: "assets/favicons/linguee.png", icon: "L", url: (w) => `https://www.linguee.de/deutsch-englisch/search?query=${encodeURIComponent(w)}` },
  { name: "Leo", favicon: "assets/favicons/leo.png", icon: "L", url: (w) => `https://dict.leo.org/german-english/${encodeURIComponent(w)}` },
];
