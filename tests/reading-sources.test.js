import test from "node:test";
import assert from "node:assert/strict";
import { splitPassage, stripTags } from "../src/reading/sources.js";
import { splitSentences } from "../src/reading/text.js";
import { foldText, searchTermsOf } from "../src/core/text.js";

test("dictionary text: no style sheets, entities once", () => {
  assert.equal(stripTags('to suit <style data-x="a">.mw-parser-output .tag{color:red}</style><span>[with <i>dative</i>]</span>'), "to suit [with dative]");
  assert.equal(stripTags("a &amp;lt;b&amp;gt; &#128512; &#x26; R&amp;D"), "a &lt;b&gt; 😀 & R&D");
  assert.equal(stripTags("&#99999999;x"), "x");
});

test("a long passage is cut into pieces the translation service takes, nothing is lost", () => {
  const sentence = "Während die Flüsse über die Ufer traten, blieben die Häuser auf den Hügeln trocken. ";
  for (const text of [sentence.repeat(20), "ä".repeat(1300), `${"Wort ".repeat(300)}Ende`, "kurz"]) {
    const parts = splitPassage(text);
    assert.ok(parts.every((part) => part && new TextEncoder().encode(part).length <= 480));
    assert.equal(parts.join("").replace(/\s/g, ""), text.replace(/\s/g, ""));
  }
  assert.ok(splitPassage(sentence.repeat(20)).every((part) => part.endsWith(".")));
  assert.deepEqual(splitPassage("  "), []);
});

test("a year can end a sentence, an ordinal or a ruler's number cannot", () => {
  assert.equal(splitSentences("Das Haus eröffnete 1685. Es war klein.", "de").length, 2);
  assert.equal(splitSentences("Am 3. Oktober verbot Friedrich II. Kaffee im 18. Jahrhundert.", "de").length, 1);
  assert.equal(splitSentences("Godine 1991. Hrvatska postaje samostalna.", "hr").length, 1);
  assert.equal(splitSentences("Rođen je 1856. U Zagrebu je bio 1892. Umro je 1943. godine.", "hr").length, 2);
  assert.equal(splitSentences("He was born in 1856. Tesla moved in 1884. Then he worked.", "en").length, 3);
});

test("searching works without the special letters", () => {
  assert.equal(foldText("Mađarska Straße Łódź Čile"), "madarska strasse lodz cile");
  const terms = searchTermsOf(["Österreich", "Türkei", null]);
  for (const typed of ["Osterreich", "oesterreich", "Tuerkei", "Türkei"]) assert.ok(terms.includes(foldText(typed)), typed);
});
