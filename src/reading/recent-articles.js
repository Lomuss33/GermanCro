// The last texts opened, per language, so reading can go on where it stopped.
import { createSavedJson } from "../core/saved-json.js";

const KEY = "germancro.recentTexts.v1";
const KEPT = 3;

export function createRecentArticles({ storage } = {}) {
  const file = createSavedJson(KEY, storage);
  let recent = {};
  function load() {
    const saved = file.read();
    if (saved === undefined) return;
    recent = Object.fromEntries(Object.entries(saved || {}).filter(([, titles]) => Array.isArray(titles))
      .map(([language, titles]) => [language, titles.filter((title) => typeof title === "string" && title).slice(0, KEPT)]));
  }
  load();
  return {
    of: (language) => [...(recent[language] || [])],
    add(language, title) {
      if (!title) return;
      load();
      recent = { ...recent, [language]: [title, ...(recent[language] || []).filter((other) => other !== title)].slice(0, KEPT) };
      file.write(recent);
    },
  };
}
