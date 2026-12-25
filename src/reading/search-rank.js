// Relevance ranking for Wikipedia search results and vocabulary-aware
// recommendations, in the spirit of a modern search box: typo-tolerant,
// de-duplicated, prefers the canonical article, and surfaces words the
// learner already studies. Pure and dependency-free for easy testing.

import { foldText } from "../core/text.js";

export function normalize(text) {
  return String(text || "").normalize("NFC").toLowerCase().replace(/\s+/g, " ").trim();
}

// Diacritic-folded form, so "Käse" and "kase" match for fuzzy purposes.
export function fold(text) {
  return foldText(normalize(text));
}

export function levenshtein(a, b) {
  const s = String(a);
  const t = String(b);
  const m = s.length;
  const n = t.length;
  if (!m) return n;
  if (!n) return m;
  const row = Array.from({ length: n + 1 }, (_, j) => j);
  for (let i = 1; i <= m; i += 1) {
    let prev = row[0];
    row[0] = i;
    for (let j = 1; j <= n; j += 1) {
      const corner = prev;
      prev = row[j];
      row[j] = Math.min(
        row[j] + 1,
        row[j - 1] + 1,
        corner + (s[i - 1] === t[j - 1] ? 0 : 1),
      );
    }
  }
  return row[n];
}

// Non-content pages that should never rank first.
function titlePenalty(title) {
  if (/^(list of|liste der|kategorie:|category:|categorie:)/i.test(title)) return -40;
  if (/\(disambiguation\)|begriffsklärung|^wiktionary:|^kategorie:|^category:/i.test(title)) return -35;
  if (/^list of\b|^liste\b/i.test(title)) return -25;
  return 0;
}

export function rankSearchResults(query, results) {
  const q = normalize(query);
  const qf = fold(query);
  const qWords = qf.split(" ").filter(Boolean);
  const seen = new Set();

  return (results || [])
    .map((result) => {
      const title = result.title;
      const tf = fold(title);
      const tn = normalize(title);
      const sn = fold(result.snippet || "");
      const tWords = tf.split(" ");

      let score = 0;
      if (tn === q) score += 100;
      else if (tf === qf) score += 95;
      else if (tn.startsWith(q)) score += 62;
      else if (tf.startsWith(qf)) score += 56;
      else if (tf.includes(qf)) score += 40;

      if (qWords.length > 1 && qWords.every((word) => tWords.includes(word))) score += 34;
      if (sn.includes(qf)) score += 16;
      if ((result.words || 0) >= 2000) score += 5;
      score += titlePenalty(title);

      // Typo tolerance: a title one small edit away reads as the intended hit.
      if (score < 60 && tf.length >= 4 && levenshtein(qf, tf) <= 2) score += 20;

      return { ...result, score };
    })
    .filter((result) => {
      const key = fold(result.title);
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .sort((a, b) => b.score - a.score);
}

// Words the learner already studies, matching the query, as readable topics.
export function recommendTopics(query, cards) {
  const qf = fold(query);
  if (qf.length < 2) return [];
  const seen = new Set();
  const out = [];
  for (const card of cards || []) {
    for (const lang of ["de", "en", "hr"]) {
      const word = String(card[lang] || "").trim();
      const stripped = word.replace(/^(der|die|das|the|to|a|an)\s+/i, "").trim();
      const wf = fold(stripped);
      if (!wf || wf.length < 2 || seen.has(wf)) continue;
      if (wf === qf || wf.startsWith(qf) || qf.startsWith(wf)) {
        seen.add(wf);
        out.push({ topic: stripped, word, lang });
        break;
      }
    }
    if (out.length >= 5) break;
  }
  return out;
}
