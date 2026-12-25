export function getByPath(object, path) {
  return String(path || "")
    .split(".")
    .reduce((value, key) => (value && value[key] !== undefined ? value[key] : undefined), object);
}

export function formatTemplate(template, params = {}) {
  return String(template).replace(/\{(\w+)\}/g, (_, key) => (
    params[key] !== undefined && params[key] !== null ? String(params[key]) : ""
  ));
}

export function joinLocalizedList(items, conjunction = ", ") {
  return items.filter(Boolean).join(conjunction);
}

export function getCardValue(card, language) {
  if (!card) {
    return "";
  }
  return String(card[language] || "").trim();
}

export function formatRoundTime(totalSeconds) {
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

// For comparing and searching: without capitals and accents, and the letters
// that no accent rule covers as people type them ("đ" → d, "ß" → ss).
const PLAIN_LETTERS = { "ß": "ss", "đ": "d", "ł": "l", "ø": "o", "æ": "ae", "œ": "oe", "ı": "i" };

export function foldText(value) {
  return String(value ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[ßđłøæœı]/g, (letter) => PLAIN_LETTERS[letter])
    .trim();
}

// Search terms also answer to "Oesterreich" and "Tuerkei".
export function searchTermsOf(values) {
  const text = values.filter(Boolean).join(" ");
  const spelledOut = text.normalize("NFC").replace(/[äöüÄÖÜ]/g, (letter) => `${foldText(letter)}e`);
  return [...new Set([foldText(text), foldText(spelledOut)])].join(" ");
}
