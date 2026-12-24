// The last texts opened, per language, so reading can go on where it stopped.
const KEY = "germancro.recentTexts.v1";
const KEPT = 3;

export function createRecentArticles({ storage } = {}) {
  let store = storage;
  let recent = {};
  try {
    store ??= globalThis.localStorage;
    const saved = JSON.parse(store?.getItem(KEY) || "{}");
    if (saved && typeof saved === "object") {
      recent = Object.fromEntries(Object.entries(saved).filter(([, titles]) => Array.isArray(titles))
        .map(([language, titles]) => [language, titles.filter((title) => typeof title === "string" && title).slice(0, KEPT)]));
    }
  } catch { /* Storage is optional. */ }
  return {
    of: (language) => [...(recent[language] || [])],
    add(language, title) {
      if (!title) return;
      recent = { ...recent, [language]: [title, ...(recent[language] || []).filter((other) => other !== title)].slice(0, KEPT) };
      try { store?.setItem(KEY, JSON.stringify(recent)); } catch { /* Kept for this visit. */ }
    },
  };
}
