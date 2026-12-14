import { SUBCATEGORY_OPTIONS } from "../../shared/card-schema.js";

export const DEFAULT_SUBCATEGORIES = new Set(SUBCATEGORY_OPTIONS.filter((subcategory) => (
  subcategory !== "Ausdruck" && subcategory !== "Satz"
)));

// Word-type colours follow the learning language's palette
// (src/styles/country-palette.css); the hex values are fallbacks.
export const SUBCATEGORY_COLORS = Object.freeze([
  "#60a5fa", "#fb923c", "#4ade80", "#f87171", "#facc15", "#a78bfa", "#22d3ee", "#f472b6",
].map((fallback, index) => `var(--wt-${index + 1}, ${fallback})`));

export const SUBCATEGORY_ICONS = Object.freeze({
  all: "✨",
  Nomen: "📦",
  Verb: "⚡",
  Adjektiv: "🎨",
  Adverb: "🚀",
  "Präposition": "🧭",
  "Konjunktion": "🔗",
  Ausdruck: "💬",
  Satz: "📝",
});
