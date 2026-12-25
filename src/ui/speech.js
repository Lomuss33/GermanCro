// Reads words aloud with the voices of the device. Nothing is sent anywhere by
// the site itself.
export const SPEECH_LANG = Object.freeze({ de: "de-DE", hr: "hr-HR", en: "en-GB" });
// Croatian voices are missing on many computers; the two closest languages
// read the same spelling.
const SPOKEN_BY = { de: ["de"], en: ["en"], hr: ["hr", "bs", "sr"] };

const languageOf = (voice) => String(voice?.lang || "").toLowerCase().replace("_", "-");

export function pickVoice(voices, language) {
  const wanted = String(SPEECH_LANG[language] || "").toLowerCase();
  for (const code of SPOKEN_BY[language] || []) {
    const fits = voices.filter((voice) => languageOf(voice).split("-")[0] === code);
    if (fits.length) return fits.find((voice) => languageOf(voice) === wanted) || fits.find((voice) => voice.localService) || fits[0];
  }
  return null;
}

const synth = () => (typeof window !== "undefined" && window.SpeechSynthesisUtterance ? window.speechSynthesis : null);

// Android names no voices until the first word is spoken, so an empty list
// still counts as a yes there. Elsewhere it means there are none (yet).
export function canSpeak(language) {
  const voices = synth()?.getVoices?.() || null;
  if (!voices) return false;
  return voices.length ? Boolean(pickVoice(voices, language)) : /android/i.test(window.navigator.userAgent);
}

// Chrome forgets an utterance nobody holds on to, and its "end" never comes.
let current = null;

export function speak(text, language, { rate = 0.9 } = {}) {
  const engine = synth();
  if (!engine || !text) return null;
  // Cancelling an idle engine makes some phones swallow the next word.
  if (engine.speaking || engine.pending) engine.cancel();
  const utterance = new window.SpeechSynthesisUtterance(text);
  utterance.lang = SPEECH_LANG[language] || SPEECH_LANG.de;
  utterance.rate = rate;
  const voice = pickVoice(engine.getVoices?.() || [], language);
  if (voice) utterance.voice = voice;
  current = utterance;
  engine.speak(utterance);
  return current;
}

export function onVoicesChanged(listener) {
  synth()?.addEventListener?.("voiceschanged", listener);
}
