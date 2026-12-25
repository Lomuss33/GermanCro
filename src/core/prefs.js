// Choices that should still be there on the next visit: how to answer, how
// hard, which words, how many. One small object in local storage; whatever
// cannot be read or saved simply stays at its default.
import { createSavedJson } from "./saved-json.js";

const KEY = "germancro.prefs.v1";

export function createPrefs({ storage } = {}) {
  const file = createSavedJson(KEY, storage);
  let values = {};
  function load() {
    const saved = file.read();
    if (saved !== undefined) values = saved && typeof saved === "object" && !Array.isArray(saved) ? saved : {};
  }
  load();

  return {
    // `allowed` is a list or a test; anything else falls back.
    get(name, fallback, allowed) {
      const value = values[name];
      if (value === undefined) return fallback;
      if (Array.isArray(allowed)) return allowed.includes(value) ? value : fallback;
      return !allowed || allowed(value) ? value : fallback;
    },
    set(name, value) {
      load();
      values = { ...values, [name]: value };
      file.write(values);
    },
  };
}
