import test from "node:test";
import assert from "node:assert/strict";

import { fold, levenshtein, normalize, rankSearchResults, recommendTopics } from "../src/reading/search-rank.js";

test("normalize collapses whitespace and lowercases NFC text", () => {
  assert.equal(normalize("  Kaffee   Haus "), "kaffee haus");
  assert.equal(normalize("Käse"), "käse");
});

test("fold strips diacritics for fuzzy matching", () => {
  assert.equal(fold("Käse"), "kase");
  assert.equal(fold("Über"), "uber");
});

test("levenshtein measures one edit away", () => {
  assert.equal(levenshtein("kaffee", "kaffe"), 1);
  assert.equal(levenshtein("kaffee", "koffie"), 2);
  assert.equal(levenshtein("", "ab"), 2);
});

test("ranking puts the exact title first and demotes disambiguation", () => {
  const results = [
    { title: "Kaffee (Begriffsklärung)", snippet: "…", words: 200 },
    { title: "Kaffee", snippet: "Kaffee ist ein Getränk …", words: 2400 },
    { title: "Kaffeehaus", snippet: "…", words: 400 },
    { title: "Rösten", snippet: "…", words: 100 },
  ];
  const ranked = rankSearchResults("kaffee", results);
  assert.equal(ranked[0].title, "Kaffee");
  assert.equal(ranked[1].title, "Kaffeehaus");
  assert.equal(ranked.at(-1).title, "Rösten");
});

test("ranking dedupes case and diacritic variants", () => {
  const results = [
    { title: "Käse", snippet: "", words: 100 },
    { title: "Kase", snippet: "", words: 100 },
  ];
  const ranked = rankSearchResults("käse", results);
  assert.equal(ranked.length, 1);
});

test("typo tolerance rescues a near miss when nothing else matches", () => {
  const results = [{ title: "Kaffe", snippet: "", words: 300 }];
  const ranked = rankSearchResults("kaffee", results);
  assert.equal(ranked[0].title, "Kaffe");
  assert.ok(ranked[0].score > 0);
});

test("vocabulary recommendations surface studied words and strip articles", () => {
  const cards = [
    { de: "das Haus", en: "house", hr: "kuća" },
    { de: "der Schlüssel", en: "key", hr: "ključ" },
    { de: "die Frage", en: "question", hr: "pitanje" },
  ];
  const recs = recommendTopics("haus", cards);
  assert.deepEqual(recs.map((r) => r.topic), ["Haus"]);
  assert.equal(recs[0].word, "das Haus");
});

test("vocabulary recommendations return nothing for a short query", () => {
  assert.deepEqual(recommendTopics("x", [{ de: "das Haus" }]), []);
});
