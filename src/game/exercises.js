// Three ways to practise the same words: translate them, write what is heard,
// or answer as many as possible in one minute.
export const EXERCISES = Object.freeze(["translate", "listen", "blitz"]);
export const BLITZ_MS = 60_000;
export const BLITZ_CARDS = 60;
// Time to read the meaning before the next word is spoken.
export const HEARD_DELAY_MS = 1400;
export const SLOW_RATE = 0.55;

// Without a voice for the language there is nothing to listen to.
export const playableExercise = (exercise, canSpeak) => (exercise === "listen" && !canSpeak ? "translate" : exercise);

export const blitzSecondsLeft = (elapsedMs) => Math.max(0, Math.ceil((BLITZ_MS - elapsedMs) / 1000));

// A short list comes round again until the minute is full. Copies, because the
// round keeps its notes per card object.
export function fillCards(cards, count) {
  if (!cards.length) return [];
  const filled = [...cards];
  while (filled.length < count) filled.push({ ...cards[filled.length % cards.length] });
  return filled;
}
