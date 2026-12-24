// "My words": cards the learner has starred, from the game or from a text.
import { sanitizeCard } from "../../shared/card-schema.js";
import { wordKey } from "./word-memory.js";

const KEY = "germancro.saved.v1";
const LIMIT = 500;

export function createSavedWords({ storage, onChange } = {}) {
  let store = storage;
  let cards = [];
  try {
    store ??= globalThis.localStorage;
    const saved = JSON.parse(store?.getItem(KEY) || "[]");
    if (Array.isArray(saved)) cards = saved.map(sanitizeCard).filter(Boolean).slice(-LIMIT);
  } catch { /* Storage is optional. */ }

  const has = (card) => Boolean(card) && cards.some((other) => wordKey(other) === wordKey(card));
  return {
    has,
    all: () => [...cards],
    get size() { return cards.length; },
    // Returns whether the word is saved now.
    toggle(raw) {
      const card = sanitizeCard(raw);
      if (!card) return false;
      const wasSaved = has(card);
      cards = wasSaved ? cards.filter((other) => wordKey(other) !== wordKey(card)) : [...cards, card].slice(-LIMIT);
      try { store?.setItem(KEY, JSON.stringify(cards)); } catch { /* Kept for this visit. */ }
      onChange?.(card, !wasSaved);
      return !wasSaved;
    },
  };
}
