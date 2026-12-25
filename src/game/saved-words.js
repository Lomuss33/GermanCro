// "My words": cards the learner has starred, from the game or from a text.
import { sanitizeCard } from "../../shared/card-schema.js";
import { createSavedJson } from "../core/saved-json.js";
import { wordKey } from "./word-memory.js";

const KEY = "germancro.saved.v1";
const LIMIT = 500;

export function createSavedWords({ storage, onChange } = {}) {
  const file = createSavedJson(KEY, storage);
  let cards = [];
  function load() {
    const saved = file.read();
    if (saved !== undefined) cards = Array.isArray(saved) ? saved.map(sanitizeCard).filter(Boolean).slice(-LIMIT) : [];
  }
  load();

  const has = (card) => Boolean(card) && cards.some((other) => wordKey(other) === wordKey(card));
  return {
    has,
    all: () => [...cards],
    get size() { return cards.length; },
    // Returns whether the word is saved now.
    toggle(raw) {
      const card = sanitizeCard(raw);
      if (!card) return false;
      // What the star shows decides, also if another tab changed the list.
      const wasSaved = has(card);
      load();
      const others = cards.filter((other) => wordKey(other) !== wordKey(card));
      cards = wasSaved ? others : [...others, card].slice(-LIMIT);
      file.write(cards);
      onChange?.(card, !wasSaved);
      return !wasSaved;
    },
  };
}
