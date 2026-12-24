import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { newBadges, readBadges } from "../src/game/badges.js";
import { createDailyProgress } from "../src/game/daily-progress.js";
import { BLITZ_CARDS, blitzSecondsLeft, fillCards, playableExercise } from "../src/game/exercises.js";
import { createSavedWords } from "../src/game/saved-words.js";
import { createWordMemory } from "../src/game/word-memory.js";
import { createPlaceCollection } from "../src/facts/place-memory.js";
import { createRecentArticles } from "../src/reading/recent-articles.js";
import { SURPRISE_TOPICS } from "../src/reading/surprise-topics.js";

function memory(initial = {}) {
  const data = new Map(Object.entries(initial));
  return { getItem: (key) => data.get(key) ?? null, setItem: (key, value) => data.set(key, String(value)) };
}
const card = (n, topic = "food") => ({ de: `de${n}`, en: `en${n}`, hr: `hr${n}`, topic, subcategory: "Nomen", scope: "all" });

test("a word rests longer after every right answer and returns after a mistake", () => {
  let day = 1;
  const storage = memory();
  const now = () => new Date(2026, 9, day, 23, 30); // Over the end of summer time.
  const words = createWordMemory({ storage, now });
  const word = card(1);
  assert.equal(words.levelOf(word, "de"), null);
  for (const [rest, level] of [[1, 1], [3, 2], [7, 3], [21, 4], [60, 5], [60, 5]]) {
    words.record(word, "de", "right");
    assert.equal(words.levelOf(word, "de"), level);
    day += rest - 1;
    assert.equal(words.isDue(word, "de"), false, `level ${level} rests ${rest} days`);
    day += 1;
    assert.equal(words.isDue(word, "de"), true);
  }
  words.record(word, "de", "wrong");
  assert.equal(words.levelOf(word, "de"), 3);
  assert.equal(words.levelOf(word, "en"), null, "languages are learned apart");
  assert.equal(createWordMemory({ storage, now }).levelOf(word, "de"), 3, "it is still there next time");
});

test("answering a word again on the same day does not make it known", () => {
  const words = createWordMemory({ storage: memory(), now: () => new Date(2026, 0, 5) });
  for (let i = 0; i < 6; i += 1) words.record(card(1), "hr", "right");
  assert.equal(words.levelOf(card(1), "hr"), 1);
  words.record(card(2), "hr", "helped");
  assert.equal(words.levelOf(card(2), "hr"), 1);
  assert.equal(words.isDue(card(2), "hr"), false);
});

test("a round mixes due words with new ones and never repeats a card", () => {
  let day = 1;
  const words = createWordMemory({ storage: memory(), now: () => new Date(2026, 0, day) });
  const cards = Array.from({ length: 60 }, (_, n) => card(n));
  cards.slice(0, 20).forEach((item) => words.record(item, "de", "right"));
  day = 2;
  const round = words.select(cards, 10, { language: "de" });
  assert.equal(new Set(round).size, 10);
  assert.equal(round.filter((item) => words.isDue(item, "de")).length, 4);
  assert.equal(words.select(cards.slice(0, 5), 10, { language: "de" }).length, 5);
  assert.deepEqual(words.select([], 10, { language: "de" }), []);
  const { seen, sure, due, total, topics } = words.summary(cards, "de");
  assert.deepEqual([seen, sure, due, total, topics.food.seen], [20, 0, 20, 60, 20]);
});

test("damaged storage never stops the app", () => {
  for (const raw of ["", "null", "7", "[]", "{\"de\":null}", "{\"de\":{\"a|b\":[99,1],\"c|d\":\"x\"}}", "{oops"]) {
    const storage = { getItem: () => raw, setItem: () => { throw new Error("full"); } };
    const words = createWordMemory({ storage });
    words.record(card(1), "de", "right");
    assert.equal(words.levelOf(card(1), "de"), 1);
    const saved = createSavedWords({ storage });
    assert.equal(saved.toggle(card(1)), true);
    const places = createPlaceCollection({ storage });
    assert.equal(places.add("italien"), true);
    const texts = createRecentArticles({ storage });
    texts.add("de", "Bienen");
    assert.deepEqual(texts.of("de"), ["Bienen"]);
  }
});

test("saved words, places and texts", () => {
  const storage = memory();
  const saved = createSavedWords({ storage });
  assert.equal(saved.toggle({ de: "x" }), false, "half a card is not a word");
  assert.equal(saved.toggle(card(1)), true);
  assert.equal(createSavedWords({ storage }).has({ ...card(1), topic: "travel" }), true);
  assert.equal(saved.toggle(card(1)), false);
  assert.equal(saved.size, 0);
  const places = createPlaceCollection({ storage });
  assert.deepEqual([places.add("italien"), places.add("italien"), places.add(undefined), places.size], [true, false, false, 1]);
  const texts = createRecentArticles({ storage });
  ["A", "B", "C", "A", "D"].forEach((title) => texts.add("en", title));
  assert.deepEqual(createRecentArticles({ storage }).of("en"), ["D", "A", "C"]);
});

test("badges are won once and kept", () => {
  assert.deepEqual(newBadges({ words: 12, days: 3 }).map(({ id }) => id), ["words10", "days3"]);
  assert.deepEqual(newBadges({ words: 12, days: 3 }, ["words10", "days3"]), []);
  assert.equal(readBadges({ days: 0 }, ["days7"]).find(({ id }) => id === "days7").isWon, true);
});

test("a Blitz round lasts a minute and never runs out of cards", () => {
  assert.deepEqual([0, 1, 59_999, 60_000, 90_000].map(blitzSecondsLeft), [60, 60, 1, 0, 0]);
  const filled = fillCards([card(1), card(2), card(3)], BLITZ_CARDS);
  assert.equal(new Set(filled).size, BLITZ_CARDS, "every place in the round is its own object");
  assert.equal(playableExercise("listen", false), "translate");
  assert.equal(playableExercise("listen", true), "listen");
});

test("the last days end with today", () => {
  const daily = createDailyProgress({ storage: memory({ "germancro.daily.v1": "{\"2026-03-01\":7}" }), now: () => new Date(2026, 2, 2, 1) });
  daily.add();
  assert.deepEqual(daily.recent(3).map(({ count }) => count), [0, 7, 1]);
});

test("texts for the new features exist in every language", () => {
  const locales = JSON.parse(readFileSync(new URL("../locales.json", import.meta.url), "utf8"));
  for (const language of ["de", "en", "hr"]) {
    assert.ok(new Set(SURPRISE_TOPICS[language]).size >= 20);
    const { exercise, packs, saved, progress } = locales[language].messages;
    for (const name of ["translate", "listen", "blitz"]) assert.ok([...exercise[name]].length <= 11, `${language} ${name}`);
    assert.ok(packs.mine && saved.empty && progress.badge.words && progress.badge.days && progress.badge.places);
  }
});
