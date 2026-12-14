import test from "node:test";
import assert from "node:assert/strict";
import { rateSentence, splitParagraphs, splitSentences, tokenize } from "../src/reading/text.js";
import { analyzeSentence, describeWord, splitCompound } from "../src/reading/grammar.js";
import { createLexicon } from "../src/reading/lexicon.js";

const analyze = (sentence, language = "de") => {
  const analysis = analyzeSentence(tokenize(sentence), language);
  const role = (word) => analysis.roles.get(analysis.words.indexOf(word));
  const notes = analysis.notes.map((note) => note.construction || note.type);
  return { analysis, role, notes };
};

test("paragraphs stop at the sources and keep headings with prose", () => {
  const blocks = splitParagraphs([
    "Kaffee ist ein Getränk, das aus gerösteten Kaffeebohnen hergestellt wird. Es ist beliebt.",
    "Geschichte",
    "Der Kaffee stammt ursprünglich aus der Region Kaffa im Südwesten Äthiopiens, heißt es.",
    "Literatur",
    "Ein Buch über Kaffee, das niemand lesen soll, weil es in der Literaturliste steht.",
  ].join("\n"));
  assert.deepEqual(blocks.map((block) => block.heading || "p"), ["p", "Geschichte", "p"]);
});

test("sentences do not break after abbreviations or ordinal numbers", () => {
  assert.deepEqual(splitSentences("Das war am 3. Oktober 1990 in Berlin. Danach kam z. B. Bonn nicht mehr in Frage."), [
    "Das war am 3. Oktober 1990 in Berlin.",
    "Danach kam z. B. Bonn nicht mehr in Frage.",
  ]);
  assert.deepEqual(splitSentences("Zagreb je glavni grad. U 19. stoljeću je rastao."), ["Zagreb je glavni grad.", "U 19. stoljeću je rastao."]);
});

test("tokens keep words and punctuation apart", () => {
  const tokens = tokenize("Röst- und Mahlgrad variieren.");
  assert.deepEqual(tokens.filter((token) => token.word).map((token) => token.text), ["Röst", "und", "Mahlgrad", "variieren"]);
  assert.equal(tokens.map((token) => token.text).join(""), "Röst- und Mahlgrad variieren.");
});

test("short sentences of known words rate easier than long technical ones", () => {
  const known = new Set(["das", "haus", "ist", "groß"]);
  const easy = rateSentence(["Das", "Haus", "ist", "groß"], { isKnown: (w) => known.has(w.toLowerCase()) });
  const hard = rateSentence("Die Kaffeebohnen werden aus Steinfrüchten verschiedener Pflanzenarten aus der Familie der Rubiaceae gewonnen und anschließend industriell weiterverarbeitet".split(" "));
  assert.equal(easy.level, 1);
  assert.equal(hard.level, 3);
});

test("German: verb second, passive bracket, subject and case after prepositions", () => {
  const { role, notes, analysis } = analyze("Die Kaffeebohnen werden aus der Familie der Rubiaceae gewonnen.");
  assert.equal(role("werden"), "verb");
  assert.equal(role("gewonnen"), "verb-end");
  assert.equal(role("Kaffeebohnen"), "subject");
  assert.ok(notes.includes("v2") && notes.includes("passive"));
  const prep = analysis.notes.find((note) => note.type === "prepCase");
  assert.deepEqual(prep.codes, ["D.f"]);
});

test("German: subordinate and relative clauses put the verb last", () => {
  const sub = analyze("Im Jahr 1990 hat Deutschland die Einheit gefeiert, weil die Mauer gefallen war.");
  assert.ok(sub.notes.includes("perfect") && sub.notes.includes("subordinate"));
  assert.equal(sub.role("war"), "verb");
  const rel = analyze("Kaffee ist ein Getränk, das aus gerösteten Kaffeebohnen, den Samen der Pflanze, und heißem bzw. kaltem Wasser hergestellt wird.");
  const relative = rel.analysis.notes.find((note) => note.type === "relative");
  assert.deepEqual(relative.verbs.map((i) => rel.analysis.words[i]), ["hergestellt", "wird"]);
  assert.notEqual(rel.role("bzw"), "verb");
});

test("German: asides in parentheses and between dashes do not break the clauses", () => {
  const { analysis } = analyze("Ein Fahrrad (kurz Rad, in der Schweiz Velo), ist ein Landfahrzeug, das üblicherweise – mit Ausnahme von Elektrofahrrädern – durch Muskelkraft fortbewegt wird.");
  const v2 = analysis.notes.find((note) => note.type === "v2");
  assert.equal(analysis.words[v2.words[0]], "ist");
  const relative = analysis.notes.find((note) => note.type === "relative");
  assert.deepEqual(relative.verbs.map((i) => analysis.words[i]), ["fortbewegt", "wird"]);
  assert.equal(analysis.notes.filter((note) => note.type === "relative").length, 1);
});

test("German: a leading clause takes the first position; separable verbs are found", () => {
  assert.ok(analyze("Wenn es regnet, bleibe ich im Haus.").notes.includes("v2AfterClause"));
  const separable = analyze("Er fängt morgen mit der Arbeit an.");
  assert.ok(separable.notes.includes("separable"));
  assert.equal(separable.role("an"), "verb-end");
});

test("English and Croatian verb groups", () => {
  assert.ok(analyze("The city has been destroyed several times.", "en").notes.includes("passive"));
  assert.ok(analyze("Coffee is a drink that is made from beans.", "en").notes.includes("relative"));
  const hr = analyze("Kava se dobiva iz sjemenki, a u Hrvatskoj je postala vrlo popularna.", "hr");
  assert.ok(hr.notes.includes("past") && hr.notes.includes("clitic"));
  assert.equal(hr.analysis.notes.find((note) => note.type === "prepCase").cases, "G");
  assert.ok(analyze("Sutra ću ići u grad jer moram kupiti kruh.", "hr").notes.includes("future"));
});

test("word descriptions name the kind and its grammar", () => {
  const { analysis } = analyze("Der Mann geht zum Bahnhof.");
  assert.equal(describeWord(analysis, 3, "de").kind, "contraction");
  assert.deepEqual(describeWord(analysis, 3, "de").codes, ["D.m", "D.n"]);
  assert.equal(describeWord(analysis, 0, "de").kind, "article");
});

test("the card lexicon finds inflected forms and splits compounds", () => {
  const lexicon = createLexicon([
    { de: "das Haus", hr: "kuća", en: "house" },
    { de: "der Kaffee", hr: "kava", en: "coffee" },
    { de: "die Bohne", hr: "grah", en: "bean" },
    { de: "machen", hr: "raditi", en: "to make" },
  ]);
  assert.equal(lexicon.lookup("Häuser", "de")?.card.en, "house");
  assert.equal(lexicon.lookup("gemacht", "de")?.card.hr, "raditi");
  assert.equal(lexicon.lookup("kuće", "hr")?.card.de, "das Haus");
  assert.equal(lexicon.lookup("houses", "en")?.card.de, "das Haus");
  assert.deepEqual(splitCompound("Kaffeebohnen", (stem) => lexicon.hasStem(stem)), ["Kaffee", "Bohnen"]);
});

test("article links: Simple English wins over en.wikipedia and only readable links carry over", async () => {
  const { fetchArticle } = await import("../src/reading/sources.js");
  const original = globalThis.fetch;
  const page = (langlinks) => ({
    ok: true,
    json: async () => ({ query: { pages: [{ title: "Kaffee", extract: "Kaffee ist ein Getränk.", fullurl: "https://de.wikipedia.org/wiki/Kaffee", langlinks }] } }),
  });
  try {
    globalThis.fetch = async () => page([
      { lang: "en", title: "Coffee" },
      { lang: "simple", title: "Coffee" },
      { lang: "hr", title: "Kava" },
      { lang: "fr", title: "Café" },
    ]);
    const both = await fetchArticle("de", "Kaffee");
    assert.equal(both.links.en.url, "https://simple.wikipedia.org/wiki/Coffee");
    assert.equal(both.links.en.readable, true);
    assert.equal(both.links.hr.title, "Kava");
    assert.equal(both.links.fr, undefined);

    globalThis.fetch = async () => page([{ lang: "en", title: "Filter coffee" }]);
    const fullOnly = await fetchArticle("de", "Filterkaffee");
    assert.equal(fullOnly.links.en.url, "https://en.wikipedia.org/wiki/Filter_coffee");
    assert.equal(fullOnly.links.en.readable, false);
  } finally {
    globalThis.fetch = original;
  }
});
