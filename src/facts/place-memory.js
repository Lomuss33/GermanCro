// Places recognised in the quiz: states and countries, by their id. The
// collection only grows and stays on this device.
const KEY = "germancro.places.v1";

export function createPlaceCollection({ storage } = {}) {
  let store = storage;
  let ids = new Set();
  try {
    store ??= globalThis.localStorage;
    const saved = JSON.parse(store?.getItem(KEY) || "[]");
    if (Array.isArray(saved)) ids = new Set(saved.filter((id) => typeof id === "string" && id));
  } catch { /* Storage is optional. */ }
  return {
    has: (id) => ids.has(id),
    get size() { return ids.size; },
    // Returns true for a place that is new to the collection.
    add(id) {
      if (!id || typeof id !== "string" || ids.has(id)) return false;
      ids.add(id);
      try { store?.setItem(KEY, JSON.stringify([...ids])); } catch { /* Kept for this visit. */ }
      return true;
    },
  };
}
