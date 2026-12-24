// Three ready-made choices of words. Everyday words are the start for
// everyone; more than half of all cards are office and IT vocabulary, which a
// beginner should pick on purpose and not meet by chance.
import { TOPIC_OPTIONS } from "../../shared/card-schema.js";

const EVERYDAY = ["basics", "vehicles", "nature", "food", "travel", "health", "people", "shopping"];

export const WORD_PACKS = Object.freeze({
  everyday: Object.freeze(EVERYDAY),
  job: Object.freeze(TOPIC_OPTIONS.filter((topic) => !EVERYDAY.includes(topic))),
  all: null,
});

export function topicsOfPack(pack) {
  const topics = WORD_PACKS[pack];
  return topics ? new Set(topics) : null;
}

export function packOfTopics(topics) {
  if (topics === null) return "all";
  return Object.keys(WORD_PACKS).find((pack) => {
    const list = WORD_PACKS[pack];
    return list && list.length === topics.size && list.every((topic) => topics.has(topic));
  }) || null;
}

// "Easy" also means short words, as long as enough of them are left to choose from.
const EASY_LENGTH = 13;
export function easeCards(cards, difficulty, count, lengthOf) {
  if (difficulty !== "easy") return cards;
  const short = cards.filter((card) => lengthOf(card) <= EASY_LENGTH);
  return short.length >= count * 3 ? short : cards;
}
