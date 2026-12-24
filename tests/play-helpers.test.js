import assert from "node:assert/strict";
import test from "node:test";
import { createPrefs } from "../src/core/prefs.js";
import { countDaysInARow, createDailyProgress, DAILY_GOAL, dayKey, weekOf } from "../src/game/daily-progress.js";
import { createTiles, cutWord, getWordAt, nextTile, takeTile } from "../src/game/letter-tiles.js";
import { orderReview } from "../src/game/round-review.js";
import { easeCards, packOfTopics, topicsOfPack, WORD_PACKS } from "../src/game/word-packs.js";
import { pickVoice } from "../src/ui/speech.js";
import { TOPIC_OPTIONS } from "../shared/card-schema.js";
import { readFile } from "node:fs/promises";

function memory(initial = {}) {
  const data = new Map(Object.entries(initial));
  return { getItem: (key) => data.get(key) ?? null, setItem: (key, value) => data.set(key, String(value)) };
}

// Solves an answer by always tapping the first tile that is accepted.
function solve(target, options) {
  let typed = "";
  let deals = 0;
  while (typed.length < target.length) {
    const tiles = createTiles(target, typed.length, options);
    const { end } = getWordAt(target, typed.length);
    assert.ok(tiles.length <= 14, `${target}: ${tiles.length} tiles do not fit two rows`);
    deals += 1;
    while (typed.length < end) {
      const before = typed.length;
      for (const tile of tiles) {
        const next = takeTile(tiles, tile, target, typed.length);
        if (next !== null) { typed = next; break; }
      }
      assert.ok(typed.length > before, `${target}: no tile fits after "${typed}"`);
    }
  }
  assert.equal(typed, target);
  return deals;
}

test("every card can be answered with tiles, in every language and difficulty", async () => {
  const cards = JSON.parse(await readFile(new URL("../cards.json", import.meta.url), "utf8"));
  for (const language of ["de", "en", "hr"]) {
    for (const difficulty of ["easy", "medium", "hard"]) {
      cards.forEach((card) => solve(card[language], { language, difficulty }));
    }
  }
});

test("German articles are a choice of three whole words", () => {
  const tiles = createTiles("die Blume", 0, { language: "de", difficulty: "hard" });
  assert.deepEqual(tiles.map(({ text }) => text), ["der", "die", "das"]);
  assert.equal(takeTile(tiles, tiles[0], "die Blume", 0), null);
  assert.equal(takeTile(tiles, tiles[1], "die Blume", 0), "die ");
  assert.equal(createTiles("die", 0, { language: "en" }).length, 3);
});

test("tiles: long words are cut into at most ten pieces, equal letters are interchangeable", () => {
  assert.equal(cutWord("Geschwindigkeitsbegrenzung").length, 9);
  assert.deepEqual(cutWord("E-Mail."), ["E-", "M", "a", "i", "l."]);
  const tiles = createTiles("Affe", 0, { language: "de" });
  const twins = tiles.filter(({ text }) => text === "f");
  const second = twins.find((tile) => tile !== nextTile(tiles, 1));
  assert.equal(takeTile(tiles, second, "Affe", 1), "Af");
  assert.equal(takeTile(tiles, second, "Affe", 2), null);
  // A hint that ends in the middle of a piece leaves that piece to tap.
  const long = createTiles("Schwierigkeit", 0, { language: "de" });
  assert.equal(takeTile(long, nextTile(long, 3), "Schwierigkeit", 3), "Schw");
});

test("word packs cover all topics once and are recognised again", () => {
  assert.deepEqual([...WORD_PACKS.everyday, ...WORD_PACKS.job].sort(), [...TOPIC_OPTIONS].sort());
  for (const pack of Object.keys(WORD_PACKS)) assert.equal(packOfTopics(topicsOfPack(pack)), pack);
  assert.equal(packOfTopics(new Set(["food"])), null);
});

test("easy rounds prefer short words while enough are left", () => {
  const cards = Array.from({ length: 40 }, (_, index) => ({ length: index < 30 ? 5 : 20 }));
  const lengthOf = (card) => card.length;
  assert.equal(easeCards(cards, "easy", 10, lengthOf).length, 30);
  assert.equal(easeCards(cards, "easy", 11, lengthOf).length, 40);
  assert.equal(easeCards(cards, "hard", 10, lengthOf).length, 40);
});

test("daily progress counts days in a row and starts each day afresh", () => {
  const storage = memory();
  let today = new Date(2026, 11, 30, 23, 50);
  const progress = createDailyProgress({ storage, now: () => today });
  for (let index = 1; index < DAILY_GOAL; index += 1) assert.equal(progress.add().reachedGoal, false);
  assert.equal(progress.add().reachedGoal, true);
  assert.equal(progress.add().reachedGoal, false);
  today = new Date(2026, 11, 31, 0, 5);
  assert.equal(progress.snapshot().count, 0);
  assert.equal(progress.snapshot().row, 1, "yesterday still counts until today is over");
  assert.equal(progress.add().row, 2);
  today = new Date(2027, 0, 2, 9);
  assert.equal(progress.snapshot().row, 0);
  assert.equal(createDailyProgress({ storage, now: () => new Date(2026, 11, 31) }).snapshot().count, 1);
});

test("days in a row survive the change to summer time", () => {
  const days = {};
  for (let day = 27; day <= 31; day += 1) days[`2026-03-${day}`] = 3;
  assert.equal(countDaysInARow(days, new Date(2026, 2, 31, 8)), 5);
  const week = weekOf(days, new Date(2026, 2, 29, 12));
  assert.equal(dayKey(week[0].date), "2026-03-23");
  assert.equal(week[6].isToday, true);
});

test("damaged storage falls back to defaults", () => {
  assert.equal(createDailyProgress({ storage: memory({ "germancro.daily.v1": "{oops" }) }).snapshot().count, 0);
  const prefs = createPrefs({ storage: memory({ "germancro.prefs.v1": '{"answerMode":"voice","topics":null}' }) });
  assert.equal(prefs.get("answerMode", "keys", ["keys", "tiles"]), "keys");
  assert.equal(prefs.get("topics", ["food"], () => true), null);
  prefs.set("answerMode", "tiles");
  assert.equal(prefs.get("answerMode", "keys", ["keys", "tiles"]), "tiles");
});

test("the review shows missed words first", () => {
  assert.deepEqual(orderReview(["a", "b", "c"], new Set(["c"])), ["c", "a", "b"]);
});

test("voices: exact accent first, close languages for Croatian, none otherwise", () => {
  const voice = (lang) => ({ lang });
  assert.equal(pickVoice([voice("de-AT"), voice("de_DE")], "de").lang, "de_DE");
  assert.equal(pickVoice([voice("en-US"), voice("sr-RS")], "hr").lang, "sr-RS");
  assert.equal(pickVoice([voice("en-US")], "de"), null);
});
