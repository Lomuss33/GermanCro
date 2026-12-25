// One JSON value in local storage, shared fairly between open tabs. `read`
// answers undefined while the saved text is still what this tab saw last, so a
// change made elsewhere is taken over before writing, and progress that could
// not be saved (storage full or blocked) is not thrown away.
export function createSavedJson(key, storage) {
  let store = storage;
  let seen;
  return {
    read() {
      try {
        store ??= globalThis.localStorage;
        const text = store?.getItem(key) ?? null;
        if (text === seen) return undefined;
        seen = text;
        return text === null ? null : JSON.parse(text);
      } catch {
        return undefined;
      }
    },
    write(value) {
      try {
        const text = JSON.stringify(value);
        store?.setItem(key, text);
        seen = text;
      } catch { /* It counts for this visit. */ }
    },
  };
}
