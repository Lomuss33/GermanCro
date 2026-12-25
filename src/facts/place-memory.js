// Places recognised in the quiz: states and countries, by their id. The
// collection only grows and stays on this device.
import { createSavedJson } from "../core/saved-json.js";

const KEY = "germancro.places.v1";

export function createPlaceCollection({ storage } = {}) {
  const file = createSavedJson(KEY, storage);
  let ids = new Set();
  function load() {
    const saved = file.read();
    if (saved !== undefined) ids = new Set(Array.isArray(saved) ? saved.filter((id) => typeof id === "string" && id) : []);
  }
  load();
  return {
    has: (id) => ids.has(id),
    get size() { return ids.size; },
    // Returns true for a place that is new to the collection.
    add(id) {
      if (!id || typeof id !== "string") return false;
      load();
      if (ids.has(id)) return false;
      ids.add(id);
      file.write([...ids]);
      return true;
    },
  };
}
