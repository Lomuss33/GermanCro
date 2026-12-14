// Reading mode, text side: turn a plain Wikipedia extract into paragraphs,
// sentences and word tokens, and rate how hard each sentence is to read.
// Pure functions, no DOM: unit-tested in tests/reading-text.test.js.

// Sections that end the readable prose of an article (sources, links).
const STOP_HEADINGS = new Set([
  // de
  "literatur", "weblinks", "einzelnachweise", "anmerkungen", "siehe auch", "quellen", "fußnoten",
  // en
  "references", "see also", "external links", "further reading", "notes", "bibliography", "sources", "citations",
  // hr
  "literatura", "vanjske poveznice", "izvori", "bilješke", "vidi još", "poveznice", "reference",
]);

// Abbreviations that end in a full stop without ending the sentence.
const ABBREVIATIONS = new Set([
  // de
  "z", "b", "bzw", "ca", "d", "h", "dr", "etc", "evtl", "ggf", "inkl", "jh", "jhd", "mio", "mrd", "nr", "o", "ä",
  "s", "u", "a", "usw", "v", "chr", "vgl", "zb", "geb", "gest", "st", "str", "bspw", "sog", "prof", "max", "min",
  // en
  "mr", "mrs", "ms", "st", "vs", "e", "g", "i", "inc", "ltd", "jr", "sr", "no", "approx", "est", "c",
  // hr
  "npr", "tj", "itd", "sl", "god", "br", "pr", "kr", "tzv", "mil", "mlrd", "sv", "op", "dr", "prof", "st",
]);

const WORD_PATTERN = /[\p{L}\p{M}\p{N}]+(?:[-'’.][\p{L}\p{M}\p{N}]+)*/gu;

function isHeadingLine(line) {
  // Plain-text extracts put headings on their own line, without a full stop.
  return line.length < 90 && !/[.!?:;…"“”»«)]$/.test(line);
}

// Paragraphs of prose, up to the first source section. Headings are kept as
// { heading } entries so the reader can show where a section starts.
export function splitParagraphs(extract, { maxParagraphs = 16, minLength = 50 } = {}) {
  const lines = String(extract || "")
    .split(/\n+/)
    .map((line) => line.replace(/\s+/g, " ").trim())
    .filter(Boolean);
  const blocks = [];
  let prose = 0;
  for (const line of lines) {
    if (isHeadingLine(line)) {
      if (STOP_HEADINGS.has(line.toLowerCase())) {
        break;
      }
      // Keep a heading only if prose follows; drop runs of headings.
      if (blocks.length && blocks[blocks.length - 1].heading) {
        blocks.pop();
      }
      blocks.push({ heading: line });
      continue;
    }
    if (line.length < minLength) {
      continue;
    }
    blocks.push({ text: line });
    prose += 1;
    if (prose >= maxParagraphs) {
      break;
    }
  }
  while (blocks.length && blocks[blocks.length - 1].heading) {
    blocks.pop();
  }
  return blocks;
}

// Sentences of a paragraph. A full stop after an abbreviation, a single
// letter or an ordinal number ("3. Oktober", "19. stoljeće") does not end
// the sentence.
export function splitSentences(paragraph) {
  const text = String(paragraph || "").trim();
  const sentences = [];
  let start = 0;
  const boundary = /([.!?…]+)(["”»’)]*)\s+(?=["„“«(]?[\p{Lu}\p{N}])/gu;
  let match;
  while ((match = boundary.exec(text))) {
    const end = match.index + match[1].length + match[2].length;
    const before = text.slice(start, match.index);
    const lastWord = before.match(/([\p{L}\p{N}]+)$/u)?.[1] || "";
    if (match[1] === ".") {
      const lower = lastWord.toLowerCase();
      const ordinal = /^\d{1,4}$/.test(lastWord) && /^[\p{L}]/u.test(text.slice(match.index + match[0].length));
      if (ABBREVIATIONS.has(lower) || lastWord.length === 1 || ordinal) {
        continue;
      }
    }
    sentences.push(text.slice(start, end).trim());
    start = match.index + match[0].length;
  }
  const rest = text.slice(start).trim();
  if (rest) {
    sentences.push(rest);
  }
  return sentences;
}

// Words and the text between them, in order. Each word token carries its
// position among the sentence's words.
export function tokenize(sentence) {
  const tokens = [];
  let last = 0;
  let wordIndex = 0;
  for (const match of String(sentence).matchAll(WORD_PATTERN)) {
    let word = match[0];
    // A trailing full stop is punctuation, not part of the word ("z.B." keeps its inner dot).
    if (word.endsWith(".")) {
      word = word.slice(0, -1);
    }
    if (match.index > last) {
      tokens.push({ text: sentence.slice(last, match.index), word: false });
    }
    tokens.push({ text: word, word: true, index: wordIndex });
    wordIndex += 1;
    last = match.index + word.length;
  }
  if (last < sentence.length) {
    tokens.push({ text: sentence.slice(last), word: false });
  }
  return tokens;
}

const LONG_WORD = { de: 13, en: 11, hr: 11 };

// 1 easy, 2 medium, 3 hard. Long sentences, long words and words the
// learner has not met in the game make a sentence harder.
export function rateSentence(words, { language = "de", isKnown = () => false } = {}) {
  const list = words.filter((word) => /\p{L}/u.test(word));
  if (!list.length) {
    return { level: 1, score: 0 };
  }
  const longLimit = LONG_WORD[language] || 12;
  const long = list.filter((word) => word.length >= longLimit).length / list.length;
  const unknownContent = list.filter((word) => word.length > 3 && !isKnown(word)).length / list.length;
  const clauses = (words.join(" ").match(/,/g) || []).length;
  const score = list.length / 10 + long * 4 + unknownContent * 1.2 + clauses * 0.25;
  const level = score < 2.1 ? 1 : score < 3.3 ? 2 : 3;
  return { level, score: Math.round(score * 100) / 100 };
}

// Paragraph level: the rounded mean of its sentences.
export function rateParagraph(levels) {
  if (!levels.length) {
    return 1;
  }
  const mean = levels.reduce((sum, level) => sum + level, 0) / levels.length;
  return mean < 1.6 ? 1 : mean < 2.4 ? 2 : 3;
}
