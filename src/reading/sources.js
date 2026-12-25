// Reading mode, sources: Wikipedia for texts, Wiktionary for words and a
// free translation service for sentences. All three answer browsers
// directly (CORS), so the static site needs no server and no key. Requests
// only happen when the learner searches, opens an article or asks for a
// word or translation, and answers are cached for the visit.
import { BoundedCache } from "../core/bounded-cache.js";

const TIMEOUT_MS = 9000;
const cache = new BoundedCache(80);

// English learners read Simple English Wikipedia: shorter sentences and
// common words.
export function wikipediaHost(language) {
  return language === "en" ? "simple.wikipedia.org" : `${language === "hr" ? "hr" : "de"}.wikipedia.org`;
}

async function getJson(url) {
  if (cache.has(url)) {
    return cache.get(url);
  }
  const controller = typeof AbortController === "function" ? new AbortController() : null;
  const timer = controller ? setTimeout(() => controller.abort(), TIMEOUT_MS) : 0;
  try {
    const response = await fetch(url, controller ? { signal: controller.signal } : {});
    if (!response.ok) {
      return null;
    }
    const data = await response.json();
    cache.set(url, data);
    return data;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

function fromCode(code) {
  return code > 0 && code <= 0x10FFFF ? String.fromCodePoint(code) : "";
}

// Wiktionary puts whole <style> blocks into its definitions; "&amp;" comes
// last, so that an escaped entity stays the text it is.
export const stripTags = (html) => String(html || "")
  .replace(/<(style|script)\b[^>]*>[\s\S]*?<\/\1>/gi, "")
  .replace(/<[^>]+>/g, "")
  .replace(/&nbsp;/g, " ")
  .replace(/&quot;/g, "\"")
  .replace(/&apos;/g, "'")
  .replace(/&#(\d+);/g, (_, code) => fromCode(Number(code)))
  .replace(/&#x([0-9a-f]+);/gi, (_, code) => fromCode(parseInt(code, 16)))
  .replace(/&lt;/g, "<")
  .replace(/&gt;/g, ">")
  .replace(/&amp;/g, "&")
  .replace(/\s+/g, " ")
  .trim();

// null: Wikipedia did not answer; an empty list: it found nothing.
export async function searchWikipedia(language, query) {
  const q = String(query || "").trim();
  if (q.length < 2) {
    return [];
  }
  const url = `https://${wikipediaHost(language)}/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(q)}`
    + "&srlimit=7&srprop=snippet|wordcount&format=json&formatversion=2&origin=*";
  const data = await getJson(url);
  if (!data) return null;
  return (data.query?.search || []).map((item) => ({
    title: item.title,
    snippet: stripTags(item.snippet),
    words: item.wordcount || 0,
  }));
}

// The article as plain text, with its links to the other two languages.
export async function fetchArticle(language, title) {
  const url = `https://${wikipediaHost(language)}/w/api.php?action=query&prop=extracts|langlinks|info&inprop=url`
    + `&explaintext=1&exsectionformat=plain&lllimit=500&redirects=1&titles=${encodeURIComponent(title)}`
    + "&format=json&formatversion=2&origin=*";
  const data = await getJson(url);
  const page = data?.query?.pages?.[0];
  if (!page || page.missing || !page.extract) {
    return null;
  }
  // English reading uses Simple English Wikipedia, so its link wins over
  // the full English one; an article only on en.wikipedia is still linked,
  // but cannot be opened in the reader (readable: false).
  const links = {};
  const pageUrl = (host, linkTitle) => `https://${host}/wiki/${encodeURIComponent(linkTitle.replace(/ /g, "_"))}`;
  (page.langlinks || []).forEach((link) => {
    if (link.lang === "simple") {
      links.en = { title: link.title, url: pageUrl("simple.wikipedia.org", link.title), readable: true };
    } else if (link.lang === "en" && !links.en?.readable) {
      links.en = { title: link.title, url: pageUrl("en.wikipedia.org", link.title), readable: false };
    } else if (link.lang === "de" || link.lang === "hr") {
      links[link.lang] = { title: link.title, url: pageUrl(`${link.lang}.wikipedia.org`, link.title), readable: true };
    }
  });
  return { title: page.title, extract: page.extract, url: page.fullurl, links };
}

// Wiktionary keeps Croatian under Serbo-Croatian ("sh").
const WIKTIONARY_SECTIONS = { de: ["de"], en: ["en"], hr: ["hr", "sh"] };

// Definitions (in English) for a word in the given language. An inflected
// form ("ging") points to its base form ("gehen"), which is fetched too.
export async function lookupWiktionary(word, language, depth = 0) {
  const url = `https://en.wiktionary.org/api/rest_v1/page/definition/${encodeURIComponent(word)}`;
  const sectionsOf = (data) => (WIKTIONARY_SECTIONS[language] || []).flatMap((code) => data?.[code] || []);
  let sections = sectionsOf(await getJson(url));
  let page = word;
  // "Kuća" at the start of a sentence is listed as "kuća".
  if (!sections.length && depth === 0) {
    const alt = /^\p{Lu}/u.test(word) ? word.toLowerCase() : word.charAt(0).toUpperCase() + word.slice(1);
    sections = sectionsOf(await getJson(`https://en.wiktionary.org/api/rest_v1/page/definition/${encodeURIComponent(alt)}`));
    if (sections.length) page = alt;
  }
  const senses = sections.slice(0, 3).map((section) => ({
    partOfSpeech: section.partOfSpeech,
    definitions: (section.definitions || [])
      .map((entry) => stripTags(entry.definition))
      .filter(Boolean)
      .slice(0, 3),
  })).filter((sense) => sense.definitions.length);
  let lemma = "";
  for (const sense of senses) {
    for (const definition of sense.definitions) {
      const match = definition.match(/\bof ([\p{L}\p{M}-]+(?: [\p{L}\p{M}-]+)?)\s*(?:\(|$|:|;)/u);
      if (match && /(plural|singular|participle|inflection|form|preterite|past|genitive|dative|accusative|nominative|comparative|superlative|feminine|masculine|neuter|person)/i.test(definition)) {
        lemma = match[1];
        break;
      }
    }
    if (lemma) break;
  }
  let base = null;
  if (lemma && depth === 0 && lemma.toLowerCase() !== String(word).toLowerCase()) {
    base = await lookupWiktionary(lemma, language, 1);
  }
  return {
    word,
    lemma,
    senses,
    base,
    url: `https://en.wiktionary.org/wiki/${encodeURIComponent(page)}`,
  };
}

const MYMEMORY_LANG = { de: "de-DE", hr: "hr-HR", en: "en-GB" };

// The translation service takes 500 bytes at a time. Longer passages are cut
// after a sentence, else after a comma, else between two words.
const PASSAGE_BYTES = 480;
const PASSAGES = 6;

export function splitPassage(text, limit = PASSAGE_BYTES) {
  const size = (value) => new TextEncoder().encode(value).length;
  const parts = [];
  let rest = String(text || "").trim();
  while (rest && size(rest) > limit) {
    let end = rest.length;
    while (size(rest.slice(0, end)) > limit) end = Math.min(end - 1, Math.floor(end * 0.98));
    const head = rest.slice(0, end);
    const cut = [/[.!?…]["”“»)]*(?=\s)/gu, /[,;:](?=\s)/gu, /\s/gu]
      .map((pattern) => [...head.matchAll(pattern)].map((match) => match.index + match[0].length).at(-1) || 0)
      .find((place) => place >= end * 0.3) || end;
    parts.push(rest.slice(0, cut).trim());
    rest = rest.slice(cut).trim();
  }
  if (rest) parts.push(rest);
  return parts;
}

// Machine translation of a passage; null when any part of it is missing.
export async function translateText(text, from, to) {
  const passages = splitPassage(text);
  if (!passages.length || passages.length > PASSAGES || from === to) {
    return null;
  }
  const translated = await Promise.all(passages.map((passage) => translatePassage(passage, from, to)));
  return translated.every(Boolean) ? translated.join(" ") : null;
}

async function translatePassage(q, from, to) {
  const url = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(q)}&langpair=${MYMEMORY_LANG[from]}|${MYMEMORY_LANG[to]}`;
  const data = await getJson(url);
  const translated = data?.responseData?.translatedText;
  if (!translated || data?.quotaFinished || /MYMEMORY WARNING|QUERY LENGTH LIMIT/i.test(translated)) {
    return null;
  }
  return stripTags(translated);
}
