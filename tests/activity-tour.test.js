import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import { ACTIVITY_TOURS, QUIZ_TOUR_STEPS, READING_TOUR_STEPS, TOUR_STEPS } from "../src/onboarding/tour-copy.js";

const locales = JSON.parse(readFileSync(new URL("../locales.json", import.meta.url), "utf8"));

test("the typing tour keeps its original four steps", () => {
  assert.equal(ACTIVITY_TOURS.typing, TOUR_STEPS);
  assert.deepEqual(TOUR_STEPS.map((step) => step.id), ["prompts", "input", "feedback", "settings"]);
});

test("the reading tour declares ordered steps with targets and copy", () => {
  assert.deepEqual(
    ACTIVITY_TOURS.reading.map((step) => step.id),
    ["reading-search", "reading-results", "reading-levels", "reading-sections", "reading-words", "reading-grammar"],
  );
  assert.equal(ACTIVITY_TOURS.reading, READING_TOUR_STEPS);
  for (const step of ACTIVITY_TOURS.reading) {
    assert.ok(Array.isArray(step.targets) && step.targets.length > 0, `${step.id} needs targets`);
    for (const key of [step.titleKey, step.bodyKey]) {
      for (const locale of ["de", "en", "hr"]) {
        const value = key.split(".").reduce((node, part) => node?.[part], locales[locale]);
        assert.equal(typeof value, "string", `${locale} is missing ${key}`);
        assert.ok(value.length > 0, `${locale} has an empty ${key}`);
      }
    }
    if (step.when !== undefined) {
      assert.equal(typeof step.when, "function", `${step.id}.when must be a function`);
    }
  }
});

test("the quiz tour declares ordered steps with targets and copy", () => {
  assert.deepEqual(
    ACTIVITY_TOURS.quiz.map((step) => step.id),
    ["quiz-modes", "quiz-lists", "quiz-question", "quiz-answer", "quiz-settings"],
  );
  for (const step of ACTIVITY_TOURS.quiz) {
    assert.ok(Array.isArray(step.targets) && step.targets.length > 0, `${step.id} needs targets`);
    for (const key of [step.titleKey, step.bodyKey]) {
      for (const locale of ["de", "en", "hr"]) {
        const value = key.split(".").reduce((node, part) => node?.[part], locales[locale]);
        assert.equal(typeof value, "string", `${locale} is missing ${key}`);
        assert.ok(value.length > 0, `${locale} has an empty ${key}`);
      }
    }
    if (step.when !== undefined) {
      assert.equal(typeof step.when, "function", `${step.id}.when must be a function`);
    }
  }
});

test("every activity tour resolves from startTutorial's activity names", () => {
  for (const activity of ["typing", "reading", "quiz"]) {
    const steps = ACTIVITY_TOURS[activity];
    assert.ok(Array.isArray(steps) && steps.length > 0, `${activity} tour must have steps`);
    for (const step of steps) {
      assert.match(step.titleKey, /^onboarding\./, `${step.id} copy must come from the locale bundle`);
      // The pinned panel covers the bottom dock on every device, so no step
      // may spotlight it.
      assert.ok(!step.targets.some((target) => target.includes("page-dock")), `${step.id} must not target the covered dock`);
    }
  }
});
