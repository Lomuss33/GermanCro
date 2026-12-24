// Remembers how well each word sits, per learning language, and brings it back
// shortly before it would be forgotten: after 1, 3, 7, 21 and 60 days. Kept on
// this device only.
import { shuffle } from "../core/random.js";

const KEY = "germancro.words.v1";
const REST_DAYS = [0, 1, 3, 7, 21, 60];
const TOP = REST_DAYS.length - 1;
export const SURE_LEVEL = 3;
const REVIEW_SHARE = 0.4;

export const wordKey = (card) => `${card.de}|${card.hr}`;
export const dayNumber = (date) => Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 864e5;

export function createWordMemory({ storage, now = () => new Date() } = {}) {
  let store = storage;
  const words = { de: {}, en: {}, hr: {} };
  try {
    store ??= globalThis.localStorage;
    const saved = JSON.parse(store?.getItem(KEY) || "{}");
    Object.keys(words).forEach((language) => {
      Object.entries(saved?.[language] || {}).forEach(([key, entry]) => {
        if (Array.isArray(entry) && entry.every(Number.isInteger) && entry[0] >= 0 && entry[0] <= TOP) words[language][key] = entry;
      });
    });
  } catch { /* Storage is optional. */ }

  const entryOf = (card, language) => words[language]?.[wordKey(card)];
  const levelOf = (card, language) => entryOf(card, language)?.[0] ?? null;
  const isDue = (card, language) => {
    const entry = entryOf(card, language);
    return Boolean(entry && entry[1] <= dayNumber(now()));
  };

  return {
    levelOf,
    isDue,
    // result: "right", "helped" (the hint wrote part of it) or "wrong".
    record(card, language, result) {
      if (!words[language]) return;
      const today = dayNumber(now());
      const [level, due] = entryOf(card, language) || [0, today];
      let next = level;
      // A word repeated before its time is no better known for it.
      if (result === "right" && due <= today) next = Math.min(TOP, level + 1);
      else if (result === "helped") next = Math.max(1, level);
      else if (result === "wrong") next = Math.max(0, level - 2);
      const rests = result === "right" && due > today ? due : today + (result === "helped" ? 1 : REST_DAYS[next]);
      words[language][wordKey(card)] = [next, rests];
      try { store?.setItem(KEY, JSON.stringify(words)); } catch { /* Counts for this visit. */ }
    },
    // Up to 40 % of a round are words that are due, the shakiest first; then
    // new words, then the rest.
    select(cards, count, { language, trouble = () => 0 } = {}) {
      const size = Math.min(Math.max(1, Math.floor(count || cards.length)), cards.length);
      const isWaiting = (card) => isDue(card, language) || trouble(card) > 0;
      const waiting = shuffle(cards.filter(isWaiting))
        .sort((a, b) => trouble(b) - trouble(a) || (levelOf(a, language) ?? 0) - (levelOf(b, language) ?? 0));
      const reviews = waiting.slice(0, Math.max(1, Math.floor(size * REVIEW_SHARE)));
      const rest = cards.filter((card) => !isWaiting(card));
      const picked = [
        ...reviews,
        ...shuffle(rest.filter((card) => levelOf(card, language) === null)),
        ...waiting.slice(reviews.length),
        ...shuffle(rest.filter((card) => levelOf(card, language) !== null)),
      ].slice(0, size);
      return shuffle(picked);
    },
    // Words that sit, in all languages together.
    get sureCount() {
      return Object.values(words).reduce((sum, entries) =>
        sum + Object.values(entries).filter(([level]) => level >= SURE_LEVEL).length, 0);
    },
    summary(cards, language) {
      const topics = {};
      const all = { total: 0, seen: 0, sure: 0, due: 0 };
      cards.forEach((card) => {
        const topic = (topics[card.topic] ??= { total: 0, seen: 0, sure: 0 });
        const level = levelOf(card, language);
        for (const sum of [all, topic]) {
          sum.total += 1;
          if (level !== null) sum.seen += 1;
          if (level >= SURE_LEVEL) sum.sure += 1;
        }
        if (isDue(card, language)) all.due += 1;
      });
      return { ...all, topics };
    },
  };
}
