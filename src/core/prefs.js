// Choices that should still be there on the next visit: how to answer, how
// hard, which words, how many. One small object in local storage; whatever
// cannot be read or saved simply stays at its default.
const KEY = "germancro.prefs.v1";

export function createPrefs({ storage } = {}) {
  let store = storage;
  let values = {};
  try {
    store ??= globalThis.localStorage;
    const saved = JSON.parse(store?.getItem(KEY) || "{}");
    if (saved && typeof saved === "object" && !Array.isArray(saved)) values = saved;
  } catch { /* Storage is optional. */ }

  return {
    // `allowed` is a list or a test; anything else falls back.
    get(name, fallback, allowed) {
      const value = values[name];
      if (value === undefined) return fallback;
      if (Array.isArray(allowed)) return allowed.includes(value) ? value : fallback;
      return !allowed || allowed(value) ? value : fallback;
    },
    set(name, value) {
      values = { ...values, [name]: value };
      try { store?.setItem(KEY, JSON.stringify(values)); } catch { /* Keep it for this visit. */ }
    },
  };
}
