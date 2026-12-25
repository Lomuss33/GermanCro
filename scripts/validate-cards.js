import { cardKey, sanitizeCard } from "../shared/card-schema.js";
import { assert, readJson } from "./shared-utils.js";

function validateDeck(label, cards) {
  assert(Array.isArray(cards), `${label} must be an array`);
  const seen = new Set();

  cards.forEach((rawCard, index) => {
    const card = sanitizeCard(rawCard);
    assert(card, `${label}[${index}] is invalid`);
    const key = cardKey(card);
    assert(!seen.has(key), `${label}[${index}] duplicates an earlier card: ${key}`);
    seen.add(key);
  });

  return seen;
}

// Two words that ask exactly the same question would mark a right answer wrong.
function validateQuestions(cards) {
  const languages = ["de", "en", "hr"];
  for (const answer of languages) {
    const prompts = languages.filter((language) => language !== answer);
    const answers = new Map();
    for (const card of cards) {
      const question = prompts.map((language) => card[language].toLowerCase()).join(" | ");
      const known = answers.get(question);
      assert(!known || known === card[answer], `cards.json asks "${question}" for both "${known}" and "${card[answer]}"`);
      answers.set(question, card[answer]);
    }
  }
  for (const card of cards) {
    for (const language of languages) {
      assert(!card[language].includes("/"), `cards.json: "${card[language]}" cannot be typed as one answer`);
    }
  }
}

const bundledCards = await readJson("cards.json");
const userCards = await readJson("cards.user.json");

const bundledKeys = validateDeck("cards.json", bundledCards);
validateQuestions(bundledCards);
const userKeys = validateDeck("cards.user.json", userCards);

for (const key of userKeys) {
  assert(!bundledKeys.has(key), `cards.user.json duplicates cards.json card: ${key}`);
}

console.log("validate:cards passed");
