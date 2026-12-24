export const ASSET_REV = "2026-09-08-readable-grammar";

export const FETCH_TIMEOUT_MS = 7000;

export const SESSION_SIZE = 10;

export const MAX_SESSION_SKIPS = 5;

export const AUTO_SUBMIT_DELAY_MS = 3000;

// The last tile finishes the word; there is no Enter key to wait for.
export const TILES_SUBMIT_DELAY_MS = 450;

export const SESSION_STORAGE_KEY = "germancro-session-cards";

export const AUTOFILL_TRAILING_PUNCT = /[.!?:;]/;

export const EMERGENCY_FALLBACK_CARD = Object.freeze({
  de: "das Haus",
  hr: "kuća",
  en: "house",
  topic: "basics",
  subcategory: "Nomen",
  scope: "all",
});

export const LEARNING_MODE_STORAGE_KEY = "germancro.learningMode";

export const PROMPT_ORDER_STORAGE_KEY = "germancro.promptOrderSwapped";
