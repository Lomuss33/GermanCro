// Reading mode, words: the learner's own cards as a trilingual dictionary
// (instant, offline), with simple stemming so inflected forms find their
// card. Pure: unit-tested in tests/reading-text.test.js.

const LANGUAGES = ["de", "hr", "en"];
const DE_ARTICLE = /^(der|die|das)\s+/i;

function normalizeEntry(value, language) {
  return String(value || "")
    .toLowerCase()
    .replace(/\([^)]*\)/g, " ")
    .replace(language === "de" ? /^(der|die|das|ein|eine)\s+|^sich\s+|\s+sich$/g : language === "en" ? /^(the|a|an|to)\s+/g : /^se\s+|\s+se$/g, "")
    .replace(/[!?.…]+$/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

// Endings to strip, longest first, and what to try adding back.
const STEMMING = {
  de: { strip: ["ungen", "ten", "test", "tet", "est", "ern", "en", "er", "es", "em", "st", "et", "te", "e", "n", "s", "t"], add: ["", "en", "n", "e", "er"] },
  en: { strip: ["ies", "ing", "ed", "es", "s", "ly"], add: ["", "e", "y"] },
  hr: { strip: ["ima", "ama", "om", "em", "og", "oj", "ih", "im", "ov", "ev", "a", "e", "i", "u", "o"], add: ["", "a", "o", "e", "i", "ti", "ći"] },
};

export function createLexicon(cards = []) {
  const index = { de: new Map(), hr: new Map(), en: new Map() };
  cards.forEach((card) => {
    if (!card || typeof card !== "object") return;
    LANGUAGES.forEach((language) => {
      String(card[language] || "")
        .split(/[,;/]| \| /)
        .map((part) => normalizeEntry(part, language))
        .filter((key) => key.length >= 2)
        .forEach((key) => {
          if (!index[language].has(key)) index[language].set(key, card);
        });
    });
  });

  function candidates(word, language) {
    const w = String(word || "").toLowerCase();
    const list = [w];
    const rules = STEMMING[language] || STEMMING.de;
    // German participles: ge-mach-t → machen.
    if (language === "de" && /^ge\p{L}{3,}(t|en)$/u.test(w)) {
      const stem = w.replace(/^ge/, "").replace(/(t|en)$/, "");
      list.push(`${stem}en`, `${stem}n`);
    }
    rules.strip.forEach((ending) => {
      if (w.length - ending.length >= 3 && w.endsWith(ending)) {
        const stem = w.slice(0, -ending.length);
        rules.add.forEach((add) => list.push(stem + add));
      }
    });
    // Umlaut plurals: Bäume → baum, Häuser → haus.
    if (language === "de" && /[äöü]/.test(w)) {
      const plain = w.replace("ä", "a").replace("ö", "o").replace("ü", "u");
      list.push(plain, plain.replace(/(er|e)$/, ""));
    }
    return [...new Set(list)];
  }

  // An article asks for the same words several times; the cards of a lexicon
  // never change, so each answer is kept.
  const found = new Map();
  function lookup(word, language) {
    const id = `${language}|${word}`;
    if (!found.has(id)) found.set(id, findCard(word, language));
    return found.get(id);
  }

  function findCard(word, language) {
    const map = index[language];
    if (!map) return null;
    for (const key of candidates(word, language)) {
      const card = map.get(key);
      if (card) {
        return { card, key, exact: key === String(word).toLowerCase() };
      }
    }
    return null;
  }

  return {
    size: index.de.size,
    lookup,
    isKnown: (word, language) => Boolean(lookup(word, language)),
    hasStem: (stem, language = "de") => stem.length >= 3 && (index[language]?.has(stem) || Boolean(lookup(stem, language))),
    // German noun gender from the card: "das Haus" → das.
    genderOf: (card) => String(card?.de || "").match(DE_ARTICLE)?.[1]?.toLowerCase() || "",
  };
}
