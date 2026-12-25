import test from "node:test";
import assert from "node:assert/strict";
import { analyzeSentence } from "../src/reading/grammar.js";
import { tokenize } from "../src/reading/text.js";

const constructionOf = (sentence, language) => {
  const analysis = analyzeSentence(tokenize(sentence, language), language);
  const note = analysis.notes.find((item) => item.construction);
  if (!note) return "";
  const verb = note.type === "bracket" ? note.tail.map((index) => analysis.words[index]).join(" ") : analysis.words[note.main];
  return `${note.construction}: ${verb}`;
};

function check(language, pairs) {
  for (const [sentence, expected] of pairs) assert.equal(constructionOf(sentence, language), expected, sentence);
}

test("German: state, change, passive and future are told apart", () => {
  check("de", [
    ["Das Museum ist täglich geöffnet.", "statePassive: geöffnet"],
    ["Die Stadt ist stark gewachsen.", "perfect: gewachsen"],
    ["Das Haus ist 1900 gebaut worden.", "passivePerfect: gebaut worden"],
    ["Die Mannschaft wird das Spiel gewinnen.", "future: gewinnen"],
    ["Der Brief wird morgen geschrieben.", "passive: geschrieben"],
    ["Er wurde als Maler bekannt.", ""],
    ["Er steht jeden Morgen um sechs auf.", "separable: auf"],
  ]);
});

test("English: words that only look like a verb form are left alone", () => {
  check("en", [
    ["The film is interesting.", ""],
    ["The battle was during the war.", ""],
    ["She is reading a book.", "progressive: reading"],
    ["It has been a capital since 1900.", "perfect: been"],
    ["It can usually grow here.", "modal: grow"],
  ]);
});

test("Croatian: a noun is not taken for a past tense", () => {
  check("hr", [
    ["Škola je bila velika.", "past: bila"],
    ["Selo je smješteno na obali.", ""],
    ["Zagreb je dio Hrvatske.", ""],
    ["Mogućnosti će se povećati.", "future: povećati"],
    ["Radila je u bolnici.", "past: Radila"],
  ]);
});

test("Croatian: \"radi\" and \"te\" are read by what stands around them", () => {
  const roleOf = (word, sentence) => {
    const analysis = analyzeSentence(tokenize(sentence, "hr"), "hr");
    return analysis.roles.get(analysis.words.indexOf(word));
  };
  assert.equal(roleOf("radi", "Ivan radi u školi."), undefined);
  assert.equal(roleOf("radi", "Vlak kasni radi kvara."), "prep");
  assert.equal(roleOf("te", "Kava te čaj su topli."), "coord");
  assert.equal(roleOf("te", "Volim te."), "clitic");
});
