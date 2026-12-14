// Reading mode: pick a Wikipedia article, read it in the language being
// learned, tap a word for its card or mark part of a sentence to see how
// it is built. Nothing loads until the learner searches or opens an
// article, so the panel costs nothing on startup.
import { readingPanelEl } from "../ui/dom.js";
import { prefersReducedEffects } from "../ui/effects-preference.js";
import { readingCopy, fill, caseLabel, prepCaseLabel } from "./copy.js";
import { analyzeSentence, describeWord, notesForRange, splitCompound } from "./grammar.js";
import { createLexicon } from "./lexicon.js";
import { fetchArticle, lookupWiktionary, searchWikipedia, translateText } from "./sources.js";
import { rateParagraph, rateSentence, splitParagraphs, splitSentences, tokenize } from "./text.js";

const SPEECH_LANG = { de: "de-DE", hr: "hr-HR", en: "en-GB" };
const LANGUAGE_NAMES = { de: "Deutsch", hr: "Hrvatski", en: "English" };
const LEVEL_STORAGE_KEY = "germancro.readingLevel";
const WORDS_PER_MINUTE = 140;

function node(tag, className, text) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text !== undefined && text !== null) element.textContent = text;
  return element;
}

function button(className, text, onClick) {
  const element = node("button", className, text);
  element.type = "button";
  if (onClick) element.addEventListener("click", onClick);
  return element;
}

function readLevel() {
  try {
    return window.localStorage?.getItem(LEVEL_STORAGE_KEY) || "all";
  } catch {
    return "all";
  }
}

function writeLevel(level) {
  try {
    window.localStorage?.setItem(LEVEL_STORAGE_KEY, level);
  } catch {
    // Private mode: the filter still works for this visit.
  }
}

export function createReadingController({ getLocale, getCards }) {
  const panel = readingPanelEl;
  let language = "";
  let view = "home";
  let query = "";
  let results = [];
  let status = "";
  let article = null;
  let level = readLevel();
  let sentences = [];
  let lexicon = null;
  let lexiconSize = -1;
  let inspectorEl = null;
  let requestToken = 0;
  let selectionTimer = 0;
  let textEl = null;

  const copy = () => readingCopy(language);

  function getLexicon() {
    const cards = getCards?.() || [];
    if (!lexicon || lexiconSize !== cards.length) {
      lexicon = createLexicon(cards);
      lexiconSize = cards.length;
    }
    return lexicon;
  }

  // ── Home: title, search, ideas, results ──────────────────────────────
  function renderIntro() {
    const intro = node("header", "reading-intro");
    const title = node("h2", "reading-title", copy().title);
    title.id = "readingTitle";
    intro.append(title, node("p", "reading-description", copy().description));
    return intro;
  }

  function renderSearch() {
    const form = node("form", "reading-search");
    form.setAttribute("role", "search");
    const label = node("label", "visually-hidden", copy().searchLabel);
    label.htmlFor = "readingSearchInput";
    const input = node("input", "reading-search-input");
    input.id = "readingSearchInput";
    input.type = "search";
    input.placeholder = copy().searchPlaceholder;
    input.value = query;
    input.autocomplete = "off";
    input.spellcheck = false;
    input.lang = language;
    const submit = node("button", "reading-search-btn", copy().searchButton);
    submit.type = "submit";
    form.append(label, input, submit);
    form.addEventListener("submit", (event) => {
      event.preventDefault();
      runSearch(input.value);
    });

    const ideas = node("div", "reading-ideas");
    ideas.append(node("span", "reading-ideas-label", copy().suggestions));
    copy().topics.forEach((topic) => {
      ideas.append(button("reading-idea", topic, () => openArticle(topic)));
    });
    return [form, ideas];
  }

  function renderResults() {
    const wrap = node("div", "reading-results-wrap");
    wrap.setAttribute("aria-live", "polite");
    if (status) {
      wrap.append(node("p", "reading-status", status));
    }
    if (results.length) {
      const list = node("ol", "reading-results");
      results.forEach((result) => {
        const item = node("li");
        const open = button("reading-result", null, () => openArticle(result.title));
        open.append(
          node("span", "reading-result-title", result.title),
          node("span", "reading-result-snippet", result.snippet ? `${result.snippet} …` : ""),
        );
        item.append(open);
        list.append(item);
      });
      wrap.append(list);
    }
    return wrap;
  }

  async function runSearch(value) {
    query = String(value || "").trim();
    if (query.length < 2) return;
    const token = ++requestToken;
    results = [];
    status = copy().searching;
    render({ keepFocus: true });
    const found = await searchWikipedia(language, query);
    if (token !== requestToken) return;
    results = found;
    status = found.length ? "" : copy().noResults;
    render({ keepFocus: true });
  }

  // ── Article ──────────────────────────────────────────────────────────
  async function openArticle(title) {
    const token = ++requestToken;
    status = copy().loading;
    view = "home";
    render();
    const loaded = await fetchArticle(language, title);
    if (token !== requestToken) return;
    if (!loaded) {
      status = copy().offline;
      render();
      return;
    }
    status = "";
    article = { ...loaded, blocks: splitParagraphs(loaded.extract) };
    prepareSentences();
    view = "article";
    render();
    panel.scrollIntoView({ block: "start", behavior: prefersReducedEffects() ? "instant" : "smooth" });
  }

  function prepareSentences() {
    const lex = getLexicon();
    const isKnown = (word) => lex.isKnown(word, language);
    sentences = [];
    article.blocks.forEach((block, blockIndex) => {
      if (!block.text) return;
      const ids = [];
      splitSentences(block.text).forEach((text) => {
        const tokens = tokenize(text);
        const words = tokens.filter((token) => token.word).map((token) => token.text);
        const { level: sentenceLevel } = rateSentence(words, { language, isKnown });
        ids.push(sentences.length);
        sentences.push({ id: sentences.length, block: blockIndex, text, tokens, words, level: sentenceLevel, analysis: null });
      });
      block.sentenceIds = ids;
      block.level = rateParagraph(ids.map((id) => sentences[id].level));
    });
  }

  // The sentence's own text from word `from` to word `to`, with the
  // punctuation and hyphens between them ("Röst- und Mahlgrad").
  function textOf(sentence, from, to) {
    let text = "";
    let inside = false;
    for (const token of sentence.tokens) {
      if (token.word && token.index === from) inside = true;
      if (inside) text += token.text;
      if (token.word && token.index === to) break;
    }
    return text.replace(/\s+/g, " ").trim();
  }

  const analysisOf = (sentence) => {
    if (!sentence.analysis) sentence.analysis = analyzeSentence(sentence.tokens, language);
    return sentence.analysis;
  };

  function renderArticle() {
    const c = copy();
    const lex = getLexicon();
    const wrap = node("article", "reading-article");
    wrap.lang = language;

    const head = node("header", "reading-article-head");
    head.append(button("reading-back", `← ${c.back}`, () => {
      view = "home";
      closeInspector();
      render();
    }));
    head.append(node("h3", "reading-article-title", article.title));
    const totalWords = sentences.reduce((sum, sentence) => sum + sentence.words.length, 0);
    const prose = article.blocks.filter((block) => block.text).length;
    const meta = node("p", "reading-article-meta");
    meta.append(
      node("span", "", fill(c.paragraphs, { n: prose })),
      node("span", "", fill(c.words, { n: totalWords })),
      node("span", "", fill(c.minutes, { n: Math.max(1, Math.round(totalWords / WORDS_PER_MINUTE)) })),
    );
    const source = node("a", "reading-article-source", c.sourceLink);
    source.href = article.url;
    source.target = "_blank";
    source.rel = "noopener noreferrer";
    meta.append(source);
    head.append(meta);
    const others = Object.entries(article.links || {}).filter(([code]) => code !== language);
    if (others.length) {
      const also = node("p", "reading-article-also");
      also.append(node("span", "reading-article-also-label", c.alsoIn));
      others.forEach(([code, link]) => {
        const anchor = node("a", "reading-article-also-link", `${LANGUAGE_NAMES[code]}: ${link.title}`);
        anchor.href = link.url;
        anchor.target = "_blank";
        anchor.rel = "noopener noreferrer";
        anchor.lang = code;
        anchor.dataset.lang = code;
        also.append(anchor);
      });
      head.append(also);
    }
    wrap.append(head);

    // Toolbar: how far the difficulty goes, and how to use the text.
    const toolbar = node("div", "reading-toolbar");
    const levels = node("div", "reading-levels");
    levels.setAttribute("role", "group");
    [["1", c.levelEasy], ["2", c.levelMedium], ["all", c.levelAll]].forEach(([value, label]) => {
      const choice = button("reading-level", label, () => {
        level = value;
        writeLevel(level);
        closeInspector();
        render();
      });
      choice.dataset.level = value;
      choice.setAttribute("aria-pressed", String(level === value));
      levels.append(choice);
    });
    toolbar.append(levels, node("p", "reading-howto", c.howTo));
    wrap.append(toolbar);

    // The text: paragraphs → sentences → words.
    textEl = node("div", "reading-text");
    textEl.lang = language;
    let hidden = 0;
    const maxLevel = level === "all" ? 3 : Number(level);
    article.blocks.forEach((block) => {
      if (block.heading) {
        textEl.append(node("h4", "reading-heading", block.heading));
        return;
      }
      if (block.level > maxLevel) {
        hidden += 1;
        return;
      }
      const paragraph = node("p", "reading-para");
      paragraph.dataset.level = String(block.level);
      paragraph.title = c.levels[block.level];
      block.sentenceIds.forEach((id, position) => {
        const sentence = sentences[id];
        const span = node("span", "reading-sentence");
        span.dataset.s = String(id);
        sentence.tokens.forEach((token) => {
          if (!token.word) {
            span.append(document.createTextNode(token.text));
            return;
          }
          const word = node("span", "reading-word", token.text);
          word.dataset.s = String(id);
          word.dataset.w = String(token.index);
          if (/\p{L}/u.test(token.text) && token.text.length > 2 && lex.isKnown(token.text, language)) {
            word.classList.add("is-known");
          }
          span.append(word);
        });
        paragraph.append(span);
        if (position < block.sentenceIds.length - 1) {
          paragraph.append(document.createTextNode(" "));
        }
      });
      textEl.append(paragraph);
    });
    // Drop headings left without a paragraph after filtering.
    [...textEl.querySelectorAll(".reading-heading")].forEach((heading) => {
      const next = heading.nextElementSibling;
      if (!next || next.classList.contains("reading-heading")) heading.remove();
    });
    if (hidden) {
      textEl.append(node("p", "reading-hidden-note", fill(c.hiddenHard, { n: hidden })));
    }
    bindText(textEl);
    wrap.append(textEl);
    wrap.append(node("p", "reading-attribution", c.attribution));
    return wrap;
  }

  // ── Selection → inspector ────────────────────────────────────────────
  function bindText(container) {
    container.addEventListener("click", (event) => {
      const word = event.target instanceof Element ? event.target.closest(".reading-para .reading-word") : null;
      if (!word) return;
      const selection = window.getSelection?.();
      if (selection && !selection.isCollapsed && selection.toString().trim().includes(" ")) return;
      openWord(Number(word.dataset.s), Number(word.dataset.w));
    });
    container.addEventListener("pointerup", () => {
      clearTimeout(selectionTimer);
      selectionTimer = setTimeout(handleSelection, 30);
    });
    container.addEventListener("keyup", (event) => {
      if (event.shiftKey) handleSelection();
    });
  }

  function onSelectionChange() {
    if (view !== "article" || !textEl) return;
    clearTimeout(selectionTimer);
    selectionTimer = setTimeout(handleSelection, 450);
  }

  // Words covered by the current text selection, grouped by sentence.
  function handleSelection() {
    const selection = window.getSelection?.();
    if (!selection || selection.isCollapsed || !textEl) return;
    const anchor = selection.anchorNode;
    if (!anchor || !textEl.contains(anchor) || inspectorEl?.contains(anchor)) return;
    const picked = [...textEl.querySelectorAll(".reading-para .reading-word")].filter((span) => selection.containsNode(span, true));
    if (!picked.length) return;
    const ranges = new Map();
    picked.forEach((span) => {
      const s = Number(span.dataset.s);
      const w = Number(span.dataset.w);
      const range = ranges.get(s) || { from: w, to: w };
      range.from = Math.min(range.from, w);
      range.to = Math.max(range.to, w);
      ranges.set(s, range);
    });
    if (picked.length === 1) {
      openWord(Number(picked[0].dataset.s), Number(picked[0].dataset.w));
      return;
    }
    openSelection([...ranges.entries()].slice(0, 3).map(([s, range]) => ({ s, ...range })));
  }

  function clearHighlights() {
    textEl?.querySelectorAll(".reading-word[data-role], .reading-word.is-selected").forEach((span) => {
      span.classList.remove("is-selected", "is-focus");
      delete span.dataset.role;
    });
  }

  function closeInspector() {
    inspectorEl?.remove();
    inspectorEl = null;
    clearHighlights();
    window.speechSynthesis?.cancel?.();
  }

  function wordSpans(s, from, to) {
    const spans = [];
    for (let w = from; w <= to; w += 1) {
      const span = textEl?.querySelector(`.reading-word[data-s="${s}"][data-w="${w}"]`);
      if (span) spans.push(span);
    }
    return spans;
  }

  function placeInspector(s, content) {
    closeInspectorOnly();
    const anchorSpan = textEl?.querySelector(`.reading-word[data-s="${s}"]`);
    const paragraph = anchorSpan?.closest(".reading-para");
    inspectorEl = node("section", "reading-inspector");
    inspectorEl.setAttribute("aria-live", "polite");
    inspectorEl.append(...content);
    if (paragraph) {
      paragraph.after(inspectorEl);
    } else {
      textEl?.append(inspectorEl);
    }
    requestAnimationFrame(() => {
      const rect = inspectorEl?.getBoundingClientRect();
      if (rect && (rect.bottom > window.innerHeight || rect.top < 0)) {
        inspectorEl.scrollIntoView({ block: "nearest", behavior: prefersReducedEffects() ? "instant" : "smooth" });
      }
    });
  }

  function closeInspectorOnly() {
    inspectorEl?.remove();
    inspectorEl = null;
  }

  function inspectorHead(quote, { onSentence, text }) {
    const c = copy();
    const head = node("div", "reading-inspector-head");
    const q = node("q", "reading-inspector-quote", quote);
    q.lang = language;
    const tools = node("div", "reading-inspector-tools");
    if (onSentence) tools.append(button("reading-tool", c.sentence, onSentence));
    if (window.speechSynthesis && window.SpeechSynthesisUtterance) {
      tools.append(button("reading-tool", c.listen, () => speak(text)));
    }
    const translateBtn = button("reading-tool", c.translate, () => showTranslation(text, translateBtn));
    tools.append(translateBtn);
    const close = button("reading-tool reading-tool-close", "×", closeInspector);
    close.setAttribute("aria-label", c.close);
    tools.append(close);
    head.append(q, tools);
    return head;
  }

  function speak(text) {
    const synth = window.speechSynthesis;
    if (!synth || !window.SpeechSynthesisUtterance) return;
    synth.cancel();
    const utterance = new window.SpeechSynthesisUtterance(text);
    utterance.lang = SPEECH_LANG[language] || "de-DE";
    utterance.rate = 0.92;
    const voice = synth.getVoices?.().find((v) => v.lang?.toLowerCase().startsWith(language));
    if (voice) utterance.voice = voice;
    synth.speak(utterance);
  }

  async function showTranslation(text, trigger) {
    if (!inspectorEl) return;
    const c = copy();
    let box = inspectorEl.querySelector(".reading-translation");
    if (!box) {
      box = node("div", "reading-translation");
      inspectorEl.querySelector(".reading-inspector-head")?.after(box);
    }
    trigger.disabled = true;
    box.replaceChildren(node("p", "reading-muted", c.translating));
    const targets = ["de", "hr", "en"].filter((code) => code !== language);
    const owner = inspectorEl;
    const translated = await Promise.all(targets.map((code) => translateText(text, language, code)));
    if (owner !== inspectorEl) return;
    box.replaceChildren();
    targets.forEach((code, index) => {
      const row = node("p", "reading-translation-row");
      row.dataset.lang = code;
      row.append(node("span", "reading-lang", code.toUpperCase()));
      const value = node("span", "reading-translation-text", translated[index] || c.noTranslation);
      value.lang = code;
      row.append(value);
      box.append(row);
    });
  }

  // ── Word card ────────────────────────────────────────────────────────
  function openWord(s, w) {
    const sentence = sentences[s];
    if (!sentence) return;
    const c = copy();
    const analysis = analysisOf(sentence);
    const info = describeWord(analysis, w, language);
    clearHighlights();
    wordSpans(s, w, w).forEach((span) => {
      span.classList.add("is-selected", "is-focus");
      if (info.role) span.dataset.role = info.role;
    });

    const parts = [inspectorHead(info.word, {
      text: info.word,
      onSentence: () => openSelection([{ s, from: 0, to: sentence.words.length - 1 }]),
    })];
    const body = node("div", "reading-inspector-body");

    const kindLine = node("p", "reading-kind");
    if (info.role) kindLine.dataset.role = info.role;
    kindLine.append(node("span", "reading-kind-label", c.kinds[info.kind] || c.kinds.word || ""));
    body.append(kindLine);

    const describe = c.describe[info.kind];
    if (describe) {
      const options = (info.codes || []).map((code) => caseLabel(c, code)).filter(Boolean).join(" · ");
      body.append(node("p", "reading-explain", fill(describe, {
        word: info.word,
        prep: info.prep || "",
        options,
        cases: info.prepCases ? prepCaseLabel(c, info.prepCases) : (info.pronounCases ? prepCaseLabel(c, info.pronounCases) : ""),
        lemma: info.lemma || "",
        tense: c.tenses[info.tense] || info.tense || "",
      })));
    }

    // From the learner's cards: all three languages at once.
    const lex = getLexicon();
    const hit = /\p{L}/u.test(info.word) ? lex.lookup(info.word, language) : null;
    if (hit) {
      const card = node("div", "reading-card");
      card.append(node("p", "reading-subhead", hit.exact ? c.known : c.fromCards));
      ["de", "hr", "en"].forEach((code) => {
        const row = node("p", "reading-card-row");
        row.dataset.lang = code;
        row.append(node("span", "reading-lang", code.toUpperCase()));
        const value = node("span", "reading-card-value", hit.card[code] || "—");
        value.lang = code;
        row.append(value);
        card.append(row);
      });
      body.append(card);
    }

    // German compounds: split into known parts.
    if (language === "de" && /^\p{Lu}/u.test(info.word) && info.word.length >= 9) {
      const split = splitCompound(info.word, (stem) => lex.hasStem(stem, "de"));
      if (split) {
        const line = node("p", "reading-parts");
        line.append(node("span", "reading-subhead", c.parts), node("span", "reading-parts-value", split.join(" · ")));
        body.append(line);
      }
    }

    // Dictionary: asked live, filled in when it answers.
    const dictionary = node("div", "reading-dictionary");
    dictionary.append(node("p", "reading-subhead", c.dictionary), node("p", "reading-muted", c.dictionaryLoading));
    body.append(dictionary);
    parts.push(body);
    placeInspector(s, parts);

    const owner = inspectorEl;
    if (/^\p{L}/u.test(info.word)) {
      const verbish = ["auxiliary", "modal", "finiteVerb", "participle", "infinitive", "lParticiple", "ingForm"].includes(info.kind);
      lookupWiktionary(info.word, language).then((entry) => {
        if (owner !== inspectorEl) return;
        renderDictionary(dictionary, entry, verbish ? /verb|participle/i : null);
      });
    } else {
      dictionary.remove();
    }
  }

  function renderSenses(target, senses) {
    senses.forEach((sense) => {
      const block = node("div", "reading-sense");
      block.append(node("p", "reading-sense-pos", sense.partOfSpeech));
      const list = node("ol", "reading-sense-list");
      sense.definitions.forEach((definition) => list.append(node("li", "", definition)));
      block.append(list);
      target.append(block);
    });
  }

  function renderDictionary(target, entry, preferPos = null) {
    const c = copy();
    target.replaceChildren(node("p", "reading-subhead", c.dictionary));
    if (!entry || (!entry.senses.length && !entry.base?.senses?.length)) {
      target.append(node("p", "reading-muted", c.dictionaryNone));
      return;
    }
    if (entry.lemma) {
      const lemma = node("p", "reading-lemma");
      lemma.append(node("span", "reading-subhead", c.baseForm), node("strong", "reading-lemma-value", entry.lemma));
      lemma.lastChild.lang = language;
      target.append(lemma);
    }
    let senses = entry.base?.senses?.length ? entry.base.senses : entry.senses;
    if (preferPos && senses.some((sense) => preferPos.test(sense.partOfSpeech))) {
      senses = senses.filter((sense) => preferPos.test(sense.partOfSpeech));
    }
    renderSenses(target, senses);
    const link = node("a", "reading-dictionary-link", "Wiktionary ↗");
    link.href = entry.url;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    target.append(link);
  }

  // ── Sentence structure ───────────────────────────────────────────────
  function openSelection(ranges) {
    const c = copy();
    clearHighlights();
    const parts = [];
    const quoteText = ranges.map(({ s, from, to }) => textOf(sentences[s], from, to)).join(" … ");
    const fullText = ranges.map(({ s, from, to }) => {
      const sentence = sentences[s];
      return from === 0 && to === sentence.words.length - 1 ? sentence.text : textOf(sentence, from, to);
    }).join(" ");
    parts.push(inspectorHead(quoteText, { text: fullText }));
    const body = node("div", "reading-inspector-body");

    ranges.forEach(({ s, from, to }) => {
      const sentence = sentences[s];
      const analysis = analysisOf(sentence);
      wordSpans(s, from, to).forEach((span) => {
        span.classList.add("is-selected");
        const role = analysis.roles.get(Number(span.dataset.w));
        if (role) span.dataset.role = role;
      });

      // The selection as a diagram: runs of the same role, labelled underneath.
      body.append(node("p", "reading-subhead", c.structure));
      const diagram = node("div", "reading-diagram");
      diagram.lang = language;
      let run = null;
      for (let w = from; w <= to; w += 1) {
        const role = analysis.roles.get(w) || "";
        if (!run || run.role !== role) {
          run = { role, start: w };
          const group = node("span", "reading-group");
          if (role) group.dataset.role = role;
          group.append(node("span", "reading-group-words"), node("span", "reading-group-label", role ? c.legend[role] || "" : ""));
          diagram.append(group);
          run.el = group;
        }
        run.el.firstChild.textContent = textOf(sentence, run.start, w).replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}\-)]+$/gu, "");
      }
      body.append(diagram);

      const notes = notesForRange(analysis, from, to);
      if (notes.length) {
        const list = node("ul", "reading-notes");
        notes.forEach((note) => {
          const text = noteText(note, analysis);
          if (!text) return;
          const item = node("li", "reading-note", text);
          item.dataset.type = note.construction || note.type;
          list.append(item);
        });
        if (list.childElementCount) body.append(list);
      }
    });
    parts.push(body);
    placeInspector(ranges[0].s, parts);
  }

  function noteText(note, analysis) {
    const c = copy();
    const t = c.notes;
    const words = analysis.words;
    const phrase = words.slice(note.words[0], note.words[1] + 1).join(" ");
    switch (note.type) {
      case "v2":
      case "v2AfterClause":
        return t[note.type] ? fill(t[note.type], { verb: words[note.words[0]] }) : "";
      case "subject":
        return t.subject ? fill(t.subject, { phrase }) : "";
      case "bracket": {
        const tail = note.tail.map((i) => words[i]).join(" ");
        const params = { finite: words[note.finite], tail, particle: note.particle };
        const specific = note.construction && t[note.construction] ? fill(t[note.construction], params) : "";
        const general = t.bracket ? fill(t.bracket, params) : "";
        return [specific, general].filter(Boolean).join(" ");
      }
      case "subordinate":
      case "relative": {
        const verbs = (note.verbs || []).map((i) => words[i]).join(" ");
        const key = verbs || !t[`${note.type}NoVerb`] ? note.type : `${note.type}NoVerb`;
        return t[key] ? fill(t[key], { conj: words[note.conj], verbs }) : "";
      }
      case "zuInfinitive":
        return t.zuInfinitive ? fill(t.zuInfinitive, { verbs: note.verbs.map((i) => words[i]).join(" ") }) : "";
      case "prepCase": {
        if (note.words[0] === note.words[1]) return "";
        const options = (note.codes || []).map((code) => caseLabel(c, code)).filter(Boolean).join(" · ");
        const cases = prepCaseLabel(c, note.codes?.length && new Set(note.codes.map((code) => code[0])).size === 1 ? note.codes[0][0] : note.cases);
        const key = options && t.prepCaseKnown ? "prepCaseKnown" : "prepCase";
        return t[key] ? fill(t[key], { prep: note.contraction || note.prep, cases, phrase, options }) : "";
      }
      case "verbGroup":
        return t[note.construction] ? fill(t[note.construction], { aux: words[note.aux], main: words[note.main] }) : "";
      case "copula":
      case "clitic":
        return t[note.type] ? fill(t[note.type], { word: words[note.words[0]] }) : "";
      default:
        return "";
    }
  }

  // ── Render ───────────────────────────────────────────────────────────
  function render({ keepFocus = false } = {}) {
    if (!panel) return;
    const locale = getLocale();
    if (locale !== language) {
      // The text is in the learning language: a new language starts fresh.
      language = locale;
      view = "home";
      article = null;
      results = [];
      status = "";
      query = "";
      sentences = [];
    }
    const hadFocus = keepFocus && document.activeElement?.id === "readingSearchInput";
    closeInspectorOnly();
    textEl = null;
    panel.dataset.view = view;
    panel.dataset.langMode = language;
    panel.setAttribute("aria-labelledby", "readingTitle");
    const children = [renderIntro()];
    if (view === "article" && article) {
      children.push(renderArticle());
    } else {
      children.push(...renderSearch(), renderResults());
    }
    panel.replaceChildren(...children);
    if (hadFocus) {
      const input = document.getElementById("readingSearchInput");
      input?.focus();
      input?.setSelectionRange?.(input.value.length, input.value.length);
    }
  }

  function init() {
    if (!panel) return;
    render();
    document.addEventListener("selectionchange", onSelectionChange);
    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape" && inspectorEl) closeInspector();
    });
  }

  return { init, render };
}
