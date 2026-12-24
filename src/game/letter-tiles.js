// The word of an answer that is up next, cut into tiles to tap. Pure logic;
// answer-tray.js draws it.
const ARTICLES = ["der", "die", "das"];
const MAX_TILES = 10;
const DECOYS = { easy: 0, medium: 2, hard: 3 };
const LETTERS = {
  de: "abdefghiklmnoprstuwzäöü",
  en: "abcdefghiklmnoprstuwy",
  hr: "abcdeghijklmnoprstuvzčćšž",
};

const isLetter = (char) => /\p{L}/u.test(char);
const same = (a, b) => a.toLowerCase() === b.toLowerCase();

export function getWordAt(target, index) {
  let start = index;
  while (target[start] === " ") start += 1;
  while (start > 0 && target[start - 1] !== " ") start -= 1;
  const space = target.indexOf(" ", start);
  return { start, end: space < 0 ? target.length : space };
}

// Long words are cut into pieces of two or three letters, so there are never
// more than ten. A hyphen or full stop belongs to the letter before it.
export function cutWord(word) {
  const letters = [];
  for (const char of word) {
    if (letters.length && !isLetter(char)) letters[letters.length - 1] += char;
    else letters.push(char);
  }
  const size = Math.ceil(letters.length / MAX_TILES) || 1;
  const pieces = [];
  for (let index = 0; index < letters.length; index += size) pieces.push(letters.slice(index, index + size).join(""));
  return pieces;
}

function shuffled(list, random) {
  const next = [...list];
  for (let index = next.length - 1; index > 0; index -= 1) {
    const other = Math.floor(random() * (index + 1));
    [next[index], next[other]] = [next[other], next[index]];
  }
  return next;
}

// Tiles know the end of their piece in the target; a decoy has none.
export function createTiles(target, index, { language = "de", difficulty = "easy", random = Math.random } = {}) {
  const { start, end } = getWordAt(target, index);
  const word = target.slice(start, end);
  // German articles are a choice of three words, not a spelling exercise.
  if (language === "de" && end < target.length && ARTICLES.includes(word.toLowerCase())) {
    return ARTICLES.map((text) => ({ text, end: same(text, word) ? end : null }));
  }
  let at = start;
  const pieces = cutWord(word).map((text) => ({ text, end: (at += text.length) }));
  const spare = shuffled([...(LETTERS[language] || LETTERS.de)].filter((letter) => !word.toLowerCase().includes(letter)), random);
  const pieceLength = pieces[0]?.text.length || 1;
  const decoys = Array.from({ length: DECOYS[difficulty] || 0 }, (_, number) => ({
    text: spare.slice(number * pieceLength, (number + 1) * pieceLength).join(""), end: null,
  })).filter(({ text }) => text);
  const tiles = shuffled([...pieces, ...decoys], random);
  // A shuffle that lands on the answer is no puzzle.
  if (pieces.length > 1 && tiles.every((tile, place) => tile === pieces[place])) tiles.push(tiles.shift());
  return tiles;
}

// The piece to tap next, given how much of the target is right already.
export function nextTile(tiles, prefix) {
  return tiles.filter((tile) => tile.end !== null && tile.end > prefix).sort((a, b) => a.end - b.end)[0] || null;
}

// Taps a tile. Equal letters are interchangeable. Returns the new answer, or
// null for a wrong tile.
export function takeTile(tiles, tile, target, prefix) {
  const wanted = nextTile(tiles, prefix);
  if (!wanted || tile.end !== null && tile.end <= prefix || !same(tile.text, wanted.text)) return null;
  [tile.end, wanted.end] = [wanted.end, tile.end];
  let end = tile.end;
  while (target[end] === " ") end += 1;
  return target.slice(0, end);
}
