import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { readingCopy } from "../src/reading/copy.js";

const locales = JSON.parse(readFileSync(new URL("../locales.json", import.meta.url), "utf8"));
const LANGUAGES = ["de", "en", "hr"];

// Longest copy that keeps its single row on a 320px screen (steady.css).
const LIMITS = {
  panelTitle: 35,
  "quiz.askState": 27, "quiz.askCountry": 27, "quiz.settings": 18,
  "quiz.levelEasyShort": 11, "quiz.levelMediumShort": 11, "quiz.levelHardShort": 11,
  "quiz.answersBoth": 8, "quiz.answersNames": 8, "quiz.answersFlags": 8,
  "quiz.auto": 7, "quiz.autoHint": 17, "quiz.tips": 7, "quiz.tipsHint": 17,
};

test("quiz headings and labels stay on one row in every language", () => {
  for (const language of LANGUAGES) for (const [path, limit] of Object.entries(LIMITS)) {
    const text = path.split(".").reduce((node, key) => node[key], locales[language].facts);
    assert.ok(text && [...text].length <= limit, `${language} ${path}: "${text}" is longer than ${limit}`);
  }
});

test("the reading page offers the same rows of topics in every language", () => {
  for (const language of LANGUAGES) {
    const { topicGroups, ideasHint } = readingCopy(language);
    assert.equal(topicGroups.length, 4, language);
    topicGroups.forEach(([name, topics]) => {
      assert.equal(topics.length, 3, `${language} ${name}`);
      assert.ok(topics.map(([, word]) => word).join("").length <= 25, `${language} ${name} needs a second row`);
    });
    assert.ok([...ideasHint].length <= 42, `${language}: ${ideasHint}`);
  }
});
