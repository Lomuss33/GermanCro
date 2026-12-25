// Reading mode: pick a Wikipedia article, read it in the language being
// learned, tap a word for its card or mark part of a sentence to see how
// it is built. Nothing loads until the learner searches or opens an
// article, so the panel costs nothing on startup.
import { readingPanelEl } from "../ui/dom.js";
import { LANGUAGE_FLAG_SOURCES } from "../ui/language-flags.js";
import { prefersReducedEffects } from "../ui/effects-preference.js";
import { canSpeak, speak } from "../ui/speech.js";
import { readingCopy, fill, count, caseLabel, prepCaseLabel } from "./copy.js?v=2026-12-25-doctor1";
import { analyzeSentence, describeWord, notesForRange, splitCompound } from "./grammar.js";
import { createLexicon } from "./lexicon.js";
import { fetchArticle, lookupWiktionary, searchWikipedia, translateText, wikipediaHost } from "./sources.js";
import { createRecentArticles } from "./recent-articles.js";
import { SURPRISE_TOPICS } from "./surprise-topics.js";
import { createStar, markStar } from "../ui/star-button.js";
import { rankSearchResults, recommendTopics } from "./search-rank.js";
import { rateParagraph, rateSentence, splitParagraphs, splitSentences, tokenize } from "./text.js";

const LANGUAGE_NAMES = { de: "Deutsch", hr: "Hrvatski", en: "English" };
const LEVEL_STORAGE_KEY = "germancro.readingLevel";
const SEARCH_TAP_KEY = "germancro.readingSearchTap";
const CONTRAST_KEY = "germancro.readingContrast";
const WORDS_PER_MINUTE = 140;
// Longer selections are sentences, not words to learn by heart.
const SAVED_LENGTH = 40;
// Colour tones cycled through ideas and results (see reading.css).
const TONES = 6;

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
    // Easy or All only: a stored "medium" from older builds migrates to All.
    const stored = window.localStorage?.getItem(LEVEL_STORAGE_KEY);
    return stored === "1" ? "1" : "all";
  } catch {
    return "all";
  }
}

function readFlag(key) {
  try {
    return window.localStorage?.getItem(key) === "1";
  } catch {
    return false;
  }
}

function writeFlag(key, on) {
  try {
    window.localStorage?.setItem(key, on ? "1" : "0");
  } catch {
    // Private mode: the switch still works for this visit.
  }
}

function writeLevel(level) {
  try {
    window.localStorage?.setItem(LEVEL_STORAGE_KEY, level);
  } catch {
    // Private mode: the filter still works for this visit.
  }
}

export function createReadingController({ getLocale, getCards, savedWords }) {
  const panel = readingPanelEl;
  let language = "";
  let view = "home";
  let query = "";
  let results = [];
  let status = "";
  // The text being opened: its tile or result shows the loading state itself,
  // so nothing jumps under the finger.
  let loadingTitle = "";
  let isSurprise = false;
  let loadingShown = false;
  // What to try again after Wikipedia did not answer.
  let retry = null;
  let article = null;
  const recentArticles = createRecentArticles();
  let level = readLevel();
  let sentences = [];
  let lexicon = null;
  let lexiconSize = -1;
  let inspectorEl = null;
  let requestToken = 0;
  let selectionTimer = 0;
  let textEl = null;
  let asideEl = null;
  // Sections open in the current article: only the first when it loads.
  let openSections = new Set([0]);
  // The number of sections in the open article, for "open all on level change".
  let articleSectionCount = 0;
  // View-transition bookkeeping and vocabulary recommendations.
  let lastView = null;
  let recommendations = [];
  // Word taps either open the learning card or, in search mode, look the
  // word up in the texts. Plus the black-and-white contrast reading mode.
  let searchTapMode = readFlag(SEARCH_TAP_KEY);
  let contrastMode = readFlag(CONTRAST_KEY);

  const copy = () => readingCopy(language);

  // The contrast reading mode is a body class: it survives re-renders and
  // applies on boot from stored state.
  function applyContrastMode() {
    document.body.classList.toggle("reading-contrast", contrastMode);
  }
  applyContrastMode();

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
    // Where the texts come from: Wikipedia's serif "W" and one short line,
    // linking to the Wikipedia that is read in this language.
    const source = node("a", "reading-source");
    source.href = `https://${wikipediaHost(language)}/`;
    source.target = "_blank";
    source.rel = "noopener noreferrer";
    const mark = node("span", "reading-source-mark", "W");
    mark.setAttribute("aria-hidden", "true");
    source.append(mark, node("span", "reading-source-text", copy().source));
    intro.append(title, source);
    return intro;
  }

  // The reading page's Tutorial button — the same control the typing
  // settings carry. The click is delegated in init-app so both views'
  // instances work and re-renders never lose the listener.
  function tutorialButton() {
    const element = button("tutorial-replay-btn reading-tutorial-btn", copy().tutorialLabel);
    element.setAttribute("aria-label", copy().tutorialAria);
    return element;
  }

  // The level control is a plain toggle like the other two: Easy ⇄ All.
  // A floating search button for the word card: it looks the word up in the
  // texts, from the very corner of the inspector.
  function inspectorSearchButton(word) {
    const c = copy();
    const btn = button("reading-inspector-search", "🔍", () => searchFromText(word));
    btn.setAttribute("aria-label", c.searchWord);
    btn.title = c.searchWord;
    return btn;
  }

  function buildLevelToggle(c) {
    const toggle = button("reading-mode-toggle is-level", "", () => {
      level = level === "1" ? "all" : "1";
      writeLevel(level);
      closeInspector();
      // Changing the level opens every section, so the new filter reads
      // top-to-bottom; the article's default (before any switch) is one.
      openSections = new Set(Array.from({ length: articleSectionCount }, (_, index) => index));
      render();
    });
    toggle.dataset.level = level;
    toggle.setAttribute("aria-pressed", String(level === "1"));
    toggle.title = c.levelTriggerAria;
    toggle.append(
      node("span", "reading-level-square", ""),
      node("span", "reading-mode-label", level === "1" ? c.levelEasy : c.levelAll),
    );
    return toggle;
  }

  // Search mode: word taps and drags look texts up instead of teaching.
  function buildSearchToggle(c) {
    const toggle = button("reading-mode-toggle is-search", "", () => {
      searchTapMode = !searchTapMode;
      writeFlag(SEARCH_TAP_KEY, searchTapMode);
      toggle.setAttribute("aria-pressed", String(searchTapMode));
    });
    toggle.setAttribute("aria-pressed", String(searchTapMode));
    toggle.title = c.modeSearchTitle;
    toggle.append(
      node("span", "reading-mode-icon", "🔍"),
      node("span", "reading-mode-label", c.modeSearchLabel),
    );
    return toggle;
  }

  // Contrast mode: the whole screen becomes white paper with black ink.
  function buildContrastToggle(c) {
    const toggle = button("reading-mode-toggle is-contrast", "", () => {
      contrastMode = !contrastMode;
      writeFlag(CONTRAST_KEY, contrastMode);
      applyContrastMode();
      toggle.setAttribute("aria-pressed", String(contrastMode));
    });
    toggle.setAttribute("aria-pressed", String(contrastMode));
    toggle.title = c.modeContrastTitle;
    toggle.append(
      node("span", "reading-mode-icon", "◐"),
      node("span", "reading-mode-label", c.modeContrastLabel),
    );
    return toggle;
  }

  function renderSearch() {
    const form = node("form", "reading-search");
    form.setAttribute("role", "search");
    form.dataset.onboardingTarget = "reading-search";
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
      // On a phone the keyboard would cover the results.
      if (window.matchMedia?.("(pointer: coarse)").matches) input.blur();
      runSearch(input.value);
    });
    // An emptied field puts the page back to its topics.
    input.addEventListener("input", () => {
      if (input.value || !query) return;
      requestToken += 1;
      query = "";
      results = [];
      recommendations = [];
      status = "";
      loadingTitle = "";
      retry = null;
      render({ keepFocus: true });
    });

    // Suggestions as a connected dropdown: the tiles hang off the search
    // field, and a live hint bar names the hovered topic while hinting at
    // the word-collecting game.
    const ideas = node("div", "reading-ideas");
    ideas.dataset.onboardingTarget = "reading-ideas";
    ideas.setAttribute("role", "group");
    ideas.setAttribute("aria-label", copy().suggestions);
    const hintBar = node("p", "reading-idea-hint");
    hintBar.setAttribute("role", "status");
    const defaultHint = fill(copy().ideasHint, {});
    const setHint = (text) => {
      hintBar.textContent = text;
    };
    setHint(defaultHint);
    const recent = recentArticles.of(language).map((title) => ["📖", title]);
    const groups = recent.length ? [[copy().recentLabel, recent], ...copy().topicGroups] : copy().topicGroups;
    groups.forEach(([groupName, topics]) => {
      const isRecent = topics === recent;
      const row = node("div", isRecent ? "reading-idea-row is-recent" : "reading-idea-row");
      const list = node("div", "reading-idea-list");
      for (const [icon, topic] of topics) {
        const idea = button("reading-idea", "", () => openArticle(topic));
        if (topic === loadingTitle) markLoading(idea);
        const iconEl = node("span", "reading-idea-icon", icon);
        iconEl.setAttribute("aria-hidden", "true");
        idea.append(iconEl, node("span", "reading-idea-word", topic));
        // Explain what a tile does on hover, on keyboard focus and as a
        // native tooltip — three ways to the same hint.
        const hintText = `${icon} ${fill(copy().ideaOpens, { topic })}`;
        idea.title = hintText;
        idea.addEventListener("mouseenter", () => setHint(hintText));
        idea.addEventListener("mouseleave", () => setHint(defaultHint));
        idea.addEventListener("focus", () => setHint(hintText));
        idea.addEventListener("blur", () => setHint(defaultHint));
        list.append(idea);
      }
      row.append(node("span", "reading-idea-group", groupName), list);
      ideas.append(row);
    });
    const ideasWrap = node("div", "reading-ideas-wrap");
    const surprise = button("reading-surprise", null, () => {
      const known = [article?.title, ...recentArticles.of(language)];
      const fresh = SURPRISE_TOPICS[language].filter((topic) => !known.includes(topic));
      openArticle(fresh[Math.floor(Math.random() * fresh.length)], { surprise: true });
    });
    surprise.title = copy().surpriseTitle;
    if (loadingTitle && isSurprise) markLoading(surprise);
    const die = node("span", null, "🎲");
    die.setAttribute("aria-hidden", "true");
    surprise.append(die, ` ${copy().surprise}`);
    const foot = node("div", "reading-ideas-foot");
    foot.append(hintBar, surprise);
    ideasWrap.append(ideas, foot);
    return [form, ideasWrap];
  }

  function markLoading(element) {
    element.classList.add("is-loading");
    element.setAttribute("aria-busy", "true");
    loadingShown = true;
  }

  function renderResults() {
    const wrap = node("div", "reading-results-wrap");
    wrap.dataset.onboardingTarget = "reading-results";
    wrap.setAttribute("aria-live", "polite");
    const line = status ? node("p", "reading-status", status) : null;
    if (line) {
      if (retry) {
        line.append(" ", button("reading-retry", `↻ ${copy().retry}`, retry));
      }
      wrap.append(line);
    }
    if (recommendations.length) {
      const rec = node("div", "reading-recommendations");
      rec.append(node("span", "reading-recommendations-label", copy().recommendLabel));
      const list = node("div", "reading-recommendations-list");
      recommendations.forEach((item) => {
        const chip = button("reading-recommendation", "", () => openArticle(item.topic));
        if (item.topic === loadingTitle) markLoading(chip);
        chip.append(
          node("span", "reading-recommendation-word", item.word),
          node("span", "reading-recommendation-go", "↗"),
        );
        list.append(chip);
      });
      rec.append(list);
      wrap.append(rec);
    }
    if (results.length) {
      const list = node("ol", "reading-results");
      results.forEach((result, index) => {
        const item = node("li");
        const open = button("reading-result", null, () => openArticle(result.title));
        open.dataset.tone = String(index % TONES);
        if (result.title === loadingTitle) markLoading(open);
        open.append(
          node("span", "reading-result-title", result.title),
          node("span", "reading-result-snippet", result.snippet ? `${result.snippet} …` : ""),
        );
        item.append(open);
        list.append(item);
      });
      wrap.append(list);
    }
    line?.classList.toggle("visually-hidden", Boolean(loadingTitle) && loadingShown);
    return wrap;
  }

  async function runSearch(value) {
    const wanted = String(value || "").trim();
    if (wanted.length < 2) return;
    query = wanted;
    const token = ++requestToken;
    results = [];
    // Local, instant: words the learner studies matching the query.
    recommendations = recommendTopics(query, getCards?.() || []);
    loadingTitle = "";
    retry = null;
    status = copy().searching;
    render({ keepFocus: true });
    const found = await searchWikipedia(language, query);
    if (token !== requestToken) return;
    results = rankSearchResults(query, found || []);
    recommendations = recommendTopics(query, getCards?.() || []);
    if (!found) {
      status = copy().offline;
      retry = () => runSearch(wanted);
    } else {
      status = (results.length || recommendations.length) ? "" : copy().noResults;
    }
    render({ keepFocus: true });
  }

  // `replace`: the text takes the place of the open one, and does not add a
  // step to the browser's Back.
  async function openArticle(title, { scroll = true, replace = false, surprise = false } = {}) {
    const token = ++requestToken;
    status = copy().loading;
    loadingTitle = title;
    isSurprise = surprise;
    retry = null;
    view = "home";
    render({ keepFocus: true });
    const loaded = await fetchArticle(language, title);
    if (token !== requestToken) {
      return;
    }
    loadingTitle = "";
    if (!loaded) {
      status = copy().offline;
      retry = () => openArticle(title, { scroll, replace, surprise });
      render({ keepFocus: true });
      if (document.activeElement === document.body && isReadingPage()) {
        panel.querySelector(".reading-retry")?.focus({ preventScroll: true });
      }
      return;
    }
    status = "";
    article = { ...loaded, blocks: splitParagraphs(loaded.extract) };
    recentArticles.add(language, article.title || title);
    prepareSentences();
    openSections = new Set([0]);
    view = "article";
    noteStep({ reading: "article", title: article.title, language }, replace);
    render();
    focusTitle();
    if (scroll) scrollPanelIntoView();
  }

  // ── The browser's Back ───────────────────────────────────────────────
  // An open text is a step of its own: Back (the button or the phone's
  // gesture) leads to the topics, not out of the app.
  const isReadingPage = () => document.body.dataset.page === "reading";
  const stepNow = () => window.history.state?.reading || "";

  function noteStep(step, replace = false) {
    if (!isReadingPage()) return;
    const change = replace || stepNow() === step.reading ? "replaceState" : "pushState";
    window.history[change](step, "", "#reading");
  }

  function showHome() {
    view = "home";
    closeInspector();
    render();
    focusTitle();
    scrollPanelIntoView({ onlyIfAbove: true });
  }

  function onHistory() {
    if (window.location.hash !== "#reading") return;
    const step = window.history.state;
    if (step?.reading !== "article") {
      // A text still on its way is not wanted any more.
      if (loadingTitle) {
        requestToken += 1;
        loadingTitle = "";
        status = "";
      }
      if (view === "article") showHome();
      return;
    }
    if (step.language !== language || (view === "article" && article?.title === step.title)) return;
    if (article?.title !== step.title) {
      openArticle(step.title, { replace: true });
      return;
    }
    requestToken += 1;
    view = "article";
    render();
    focusTitle();
    if (Number.isFinite(step.top)) window.scrollTo({ top: step.top, behavior: "instant" });
  }

  // The tapped button is gone: go on from the new page's title, not from the
  // top of the document.
  function focusTitle() {
    const title = panel.querySelector(view === "article" ? ".reading-article-title" : ".reading-title");
    if (!title) return;
    title.tabIndex = -1;
    title.focus({ preventScroll: true });
  }

  // Bring the panel's top into view when it is above the screen (after a
  // long article, or on opening one from the results).
  function scrollPanelIntoView({ onlyIfAbove = false, behavior } = {}) {
    if (onlyIfAbove && panel.getBoundingClientRect().top >= 0) return;
    const instant = behavior === "instant" || prefersReducedEffects();
    panel.scrollIntoView({ block: "start", behavior: instant ? "instant" : "smooth" });
  }

  function prepareSentences() {
    const lex = getLexicon();
    const isKnown = (word) => lex.isKnown(word, language);
    sentences = [];
    article.blocks.forEach((block, blockIndex) => {
      if (!block.text) return;
      const ids = [];
      splitSentences(block.text, language).forEach((text) => {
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

    // Head: back, title, and one line of facts and links.
    const head = node("header", "reading-article-head");
    const back = button("reading-back", "", () => {
      if (stepNow() === "article") window.history.back();
      else showHome();
    });
    back.setAttribute("aria-label", c.back);
    back.title = c.back;
    back.innerHTML = '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M12.5 4 6.5 10l6 6" /></svg>';
    head.append(back, node("h3", "reading-article-title", article.title));
    const link = (className, href) => {
      const anchor = node("a", className);
      anchor.href = href;
      anchor.target = "_blank";
      anchor.rel = "noopener noreferrer";
      return anchor;
    };

    // Sections: the introduction, then one per Wikipedia heading.
    const maxLevel = level === "all" ? 3 : Number(level);
    const sectionList = [];
    article.blocks.forEach((block) => {
      if (block.heading || !sectionList.length) {
        sectionList.push({ title: block.heading || c.intro, paragraphs: [] });
      }
      if (block.text) sectionList[sectionList.length - 1].paragraphs.push(block);
    });
    const sectionsWithText = sectionList.filter((section) => section.paragraphs.length);
    articleSectionCount = sectionsWithText.length;

    // Stats: length, reading time, sections, how much the learner already
    // knows from the cards, and the difficulty mix of the paragraphs.
    let totalWords = 0;
    let checkedWords = 0;
    let knownWords = 0;
    sentences.forEach((sentence) => {
      totalWords += sentence.words.length;
      sentence.words.forEach((word) => {
        if (!/\p{L}/u.test(word) || word.length < 3) return;
        checkedWords += 1;
        if (lex.isKnown(word, language)) knownWords += 1;
      });
    });
    const levelCounts = [0, 0, 0];
    sectionsWithText.forEach((section) => section.paragraphs.forEach((block) => {
      levelCounts[Math.min(3, Math.max(1, block.level || 1)) - 1] += 1;
    }));
    const paragraphTotal = levelCounts.reduce((sum, n) => sum + n, 0) || 1;
    const numberFormat = new Intl.NumberFormat(language);
    const plural = (forms, n) => (typeof forms === "string" ? forms : forms[new Intl.PluralRules(language).select(n)] || forms.other);
    const stat = (value, label, extra = "") => {
      const item = node("span", `reading-stat${extra ? ` ${extra}` : ""}`);
      item.append(node("strong", "reading-stat-value", value), node("span", "reading-stat-label", label));
      return item;
    };
    const stats = node("p", "reading-article-stats");
    const minutes = Math.max(1, Math.round(totalWords / WORDS_PER_MINUTE));
    const knownShare = checkedWords ? Math.round((knownWords / checkedWords) * 100) : 0;
    stats.append(
      stat(numberFormat.format(totalWords), plural(c.statWords, totalWords)),
      stat(`≈ ${numberFormat.format(minutes)}`, c.statMinutes),
      stat(numberFormat.format(sectionsWithText.length), plural(c.statSections, sectionsWithText.length)),
      stat(`${numberFormat.format(knownShare)} %`, c.statKnown, "is-known"),
    );
    const mix = stat("", c.statLevel, "is-mix");
    const bar = node("span", "reading-mix-bar");
    levelCounts.forEach((n, index) => {
      if (!n) return;
      const part = node("span", "reading-mix-part");
      part.dataset.level = String(index + 1);
      part.style.flexGrow = String(n);
      part.title = `${c.levels[index + 1]}: ${Math.round((n / paragraphTotal) * 100)} %`;
      bar.append(part);
    });
    mix.firstChild.replaceWith(bar);
    stats.append(mix);
    head.append(stats);

    // The article in all three languages as Wikipedia links with the flags
    // of the language dock; the one being read is marked.
    const langs = node("p", "reading-article-langs");
    ["de", "en", "hr"].forEach((code) => {
      const other = code === language ? { title: article.title, url: article.url } : article.links?.[code];
      if (!other?.url) return;
      const tile = link("reading-article-lang", other.url);
      tile.dataset.lang = code;
      tile.title = `Wikipedia · ${LANGUAGE_NAMES[code]}: ${other.title}`;
      if (code === language) tile.setAttribute("aria-current", "true");
      const flag = node("img", "reading-flag");
      flag.src = LANGUAGE_FLAG_SOURCES[code];
      flag.alt = "";
      flag.decoding = "async";
      flag.setAttribute("aria-hidden", "true");
      const name = node("span", "reading-article-lang-title", other.title);
      name.lang = code;
      tile.append(flag, name, node("span", "reading-article-lang-go", "↗"));
      langs.append(tile);
    });
    langs.style.setProperty("--tiles", String(langs.childElementCount || 1));
    head.append(langs);
    wrap.append(head);

    // Toolbar: one level trigger with its dropdown, the search/learn mode,
    // the contrast reading mode, open/close all, and the tutorial.
    const toolbar = node("div", "reading-toolbar");
    toolbar.dataset.onboardingTarget = "reading-levels";
    const allOpen = sectionsWithText.every((_, index) => openSections.has(index));
    const toggleAll = button("reading-toggle-all", allOpen ? c.closeAll : c.openAll, () => {
      const open = !sectionsWithText.every((_, index) => openSections.has(index));
      openSections = open ? new Set(sectionsWithText.map((_, index) => index)) : new Set();
      textEl?.querySelectorAll(".reading-section").forEach((section) => setSectionOpen(section, open));
      toggleAll.textContent = open ? c.closeAll : c.openAll;
      if (!open) closeInspector();
    });
    toolbar.append(
      buildLevelToggle(c),
      buildSearchToggle(c),
      buildContrastToggle(c),
      toggleAll,
      tutorialButton(),
    );

    // Body: the text, and on wide screens a side column for the inspector.
    const body = node("div", "reading-body");
    textEl = node("div", "reading-text");
    textEl.lang = language;
    textEl.dataset.onboardingTarget = "reading-words";
    let hidden = 0;
    sectionsWithText.forEach((section, index) => {
      const visible = section.paragraphs.filter((block) => block.level <= maxLevel);
      hidden += section.paragraphs.length - visible.length;
      const words = section.paragraphs.reduce((sum, block) => sum + block.sentenceIds.reduce((n, id) => n + sentences[id].words.length, 0), 0);

      const sectionEl = node("section", "reading-section");
      sectionEl.dataset.index = String(index);
      if (index === 0) {
        sectionEl.dataset.onboardingTarget = "reading-sections";
      }
      const heading = node("h4", "reading-section-head");
      const toggle = button("reading-section-toggle", null, () => {
        const open = toggle.getAttribute("aria-expanded") !== "true";
        setSectionOpen(sectionEl, open);
        if (open) openSections.add(index);
        else openSections.delete(index);
        if (!open && inspectorEl && sectionEl.contains(inspectorEl)) closeInspector();
        const everyOpen = sectionsWithText.every((_, i) => openSections.has(i));
        toggleAll.textContent = everyOpen ? c.closeAll : c.openAll;
      });
      const bodyId = `readingSection${index}`;
      toggle.setAttribute("aria-controls", bodyId);
      const meta = node("span", "reading-section-count", `${count(c.paragraphs, section.paragraphs.length, language)} · ${fill(c.minutes, { n: Math.max(1, Math.round(words / WORDS_PER_MINUTE)) })}`);
      const strip = node("span", "reading-section-levels");
      strip.setAttribute("aria-hidden", "true");
      section.paragraphs.slice(0, 12).forEach((block) => {
        const square = node("span", "reading-section-level");
        square.dataset.level = String(block.level);
        strip.append(square);
      });
      toggle.append(
        node("span", "reading-section-num", String(index + 1).padStart(2, "0")),
        node("span", "reading-section-title", section.title),
        meta,
        strip,
        node("span", "reading-section-chevron"),
      );
      heading.append(toggle);
      sectionEl.append(heading);

      const content = node("div", "reading-section-body");
      content.id = bodyId;
      if (!visible.length) {
        content.append(node("p", "reading-hidden-note", c.sectionHidden));
      }
      visible.forEach((block) => content.append(renderParagraph(block, lex)));
      sectionEl.append(content);
      setSectionOpen(sectionEl, openSections.has(index));
      textEl.append(sectionEl);
    });
    if (hidden) {
      textEl.append(node("p", "reading-hidden-note", fill(c.hiddenHard, { n: hidden })));
    }
    bindText(textEl);
    const main = node("div", "reading-main");
    main.append(toolbar, textEl);
    body.append(main);

    asideEl = node("aside", "reading-aside");
    asideEl.append(renderGuide());
    body.append(asideEl);
    wrap.append(body);
    wrap.append(node("p", "reading-attribution", c.attribution));
    return wrap;
  }

  function setSectionOpen(sectionEl, open) {
    const toggle = sectionEl.querySelector(".reading-section-toggle");
    const content = sectionEl.querySelector(".reading-section-body");
    toggle?.setAttribute("aria-expanded", String(open));
    sectionEl.classList.toggle("is-open", open);
    if (content) content.hidden = !open;
  }

  function renderParagraph(block, lex) {
    const c = copy();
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
    return paragraph;
  }

  // The side column's resting state: how to use the text, and what the
  // colours of the sentence structure mean.
  function renderGuide() {
    const c = copy();
    const guide = node("div", "reading-guide");
    guide.append(node("p", "reading-subhead", c.guideTitle));
    const steps = node("ol", "reading-guide-steps");
    c.guide.forEach((step) => steps.append(node("li", "", step)));
    guide.append(steps);
    guide.append(node("p", "reading-subhead", c.legendTitle));
    const legend = node("ul", "reading-legend");
    const roles = language === "hr"
      ? ["verb", "verb-end", "prep", "np", "conj", "clitic"]
      : ["subject", "verb", "verb-end", "np", "prep", "conj"];
    roles.forEach((role) => {
      const item = node("li", "reading-legend-item", c.legend[role]);
      item.dataset.role = role;
      legend.append(item);
    });
    guide.append(legend);
    return guide;
  }

  const sideColumnActive = () => Boolean(asideEl && asideEl.isConnected && getComputedStyle(asideEl).display !== "none");

  // Word taps either open the learning card or, in search mode, look the
  // word up in the texts.
  function searchFromText(text) {
    const wanted = String(text || "").trim();
    if (wanted.length < 2) return;
    // Back from the results returns to this very place in the text.
    if (stepNow() === "article") {
      window.history.replaceState({ ...window.history.state, top: Math.round(window.scrollY) }, "");
      noteStep({ reading: "search" });
    }
    view = "home";
    closeInspectorOnly();
    clearHighlights();
    render();
    runSearch(wanted).then(() => {
      scrollPanelIntoView({ onlyIfAbove: true });
    });
  }

  // ── Selection → inspector ────────────────────────────────────────────
  function bindText(container) {
    container.addEventListener("click", (event) => {
      const word = event.target instanceof Element ? event.target.closest(".reading-para .reading-word") : null;
      if (!word) return;
      const selection = window.getSelection?.();
      if (selection && !selection.isCollapsed && selection.toString().trim().includes(" ")) return;
      if (searchTapMode) {
        searchFromText(word.textContent);
        return;
      }
      openWord(Number(word.dataset.s), Number(word.dataset.w));
    });
    container.addEventListener("pointerup", (event) => {
      // The card's own buttons are no selection.
      if (inspectorEl?.contains(event.target)) return;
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
    if (searchTapMode) {
      // Search mode: the marked words become the query.
      searchFromText(picked.map((span) => span.textContent.trim()).filter(Boolean).join(" "));
      return;
    }
    const ranges = new Map();
    picked.forEach((span) => {
      const s = Number(span.dataset.s);
      const w = Number(span.dataset.w);
      const range = ranges.get(s) || { from: w, to: w };
      range.from = Math.min(range.from, w);
      range.to = Math.max(range.to, w);
      ranges.set(s, range);
    });
    // The same words again (a tap on a button of the card they opened) must
    // not build that card anew.
    const key = JSON.stringify([...ranges]);
    if (inspectorEl?.dataset.selection === key) return;
    openPicked(picked, ranges);
    if (inspectorEl) inspectorEl.dataset.selection = key;
  }

  function openPicked(picked, ranges) {
    if (picked.length === 1) {
      openWord(Number(picked[0].dataset.s), Number(picked[0].dataset.w));
      return;
    }
    openSelection([...ranges.entries()].slice(0, 3).map(([s, range]) => ({ s, ...range })));
  }

  function clearHighlights() {
    textEl?.querySelectorAll(".reading-word[data-role], .reading-word.is-selected, .reading-word.is-note-hit").forEach((span) => {
      span.classList.remove("is-selected", "is-focus", "is-note-hit");
      delete span.dataset.role;
    });
  }

  function closeInspector() {
    closeInspectorOnly();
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
    // Wide screens: the side column, next to the text. Narrow: right under
    // the paragraph.
    if (sideColumnActive()) {
      inspectorEl.classList.add("is-side");
      asideEl.replaceChildren(inspectorEl);
      asideEl.scrollTop = 0;
      return;
    }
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
    const wasSide = inspectorEl?.classList.contains("is-side");
    inspectorEl?.remove();
    inspectorEl = null;
    if (wasSide && asideEl) {
      asideEl.replaceChildren(renderGuide());
    }
  }

  function inspectorHead(quote, { onSentence, text }) {
    const c = copy();
    const head = node("div", "reading-inspector-head");
    const q = node("q", "reading-inspector-quote", quote);
    q.lang = language;
    const tools = node("div", "reading-inspector-tools");
    if (onSentence) tools.append(button("reading-tool", c.sentence, onSentence));
    if (canSpeak(language)) {
      tools.append(button("reading-tool", c.listen, () => speak(text, language)));
    }
    const translateBtn = button("reading-tool", c.translate, () => showTranslation(text, translateBtn));
    tools.append(translateBtn);
    const close = button("reading-tool reading-tool-close", "×", closeInspector);
    close.setAttribute("aria-label", c.close);
    tools.append(close);
    head.append(q, tools);
    return head;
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
    // A word with both translations can be kept and practised later.
    if (translated.every(Boolean) && text.length <= SAVED_LENGTH && !getLexicon().lookup(text, language)) {
      const card = { [language]: text, topic: "basics", subcategory: language === "de" && /^\p{Lu}/u.test(text) ? "Nomen" : "Ausdruck", scope: "all" };
      targets.forEach((code, index) => { card[code] = translated[index]; });
      box.append(starFor(card));
    }
  }

  function starFor(card) {
    const star = createStar("reading-star");
    const show = () => markStar(star, savedWords.has(card), savedWords.label(card));
    star.addEventListener("click", () => {
      savedWords.toggle(card);
      show();
    });
    show();
    return star;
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
    }), inspectorSearchButton(info.word)];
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
      card.append(starFor(hit.card));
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
          group.dataset.from = String(w);
          group.append(node("span", "reading-group-words"), node("span", "reading-group-label", role ? c.legend[role] || "" : ""));
          diagram.append(group);
          run.el = group;
        }
        run.el.dataset.to = String(w);
        run.el.firstChild.textContent = textOf(sentence, run.start, w).replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}\-)]+$/gu, "");
      }
      body.append(diagram);

      const notes = notesForRange(analysis, from, to);
      if (notes.length) {
        const list = node("ul", "reading-notes");
        notes.forEach((note) => {
          const text = noteText(note, analysis);
          if (!text) return;
          list.append(renderNote(note, text, s, diagram));
        });
        if (list.childElementCount) body.append(list);
      }
    });
    parts.push(body);
    placeInspector(ranges[0].s, parts);
  }

  // A note as a small card: a coloured heading, the words it talks about
  // highlighted, cases as coloured tags. Hovering or tapping it lights up
  // its words in the text and in the diagram above.
  function renderNote(note, text, s, diagram) {
    const c = copy();
    const type = note.construction || note.type;
    const item = node("li", "reading-note");
    item.dataset.type = type;
    item.tabIndex = 0;
    const title = c.noteTitles?.[type] || "";
    let bodyText = text;
    const colon = text.indexOf(": ");
    if (title && colon > 0 && colon <= 28 && !/[„“”"]/.test(text.slice(0, colon))) {
      bodyText = text.slice(colon + 2);
    }
    if (title) item.append(node("span", "reading-note-title", title));
    item.append(richNoteText(bodyText));

    const [from, to] = note.words;
    const hits = () => [
      ...wordSpans(s, from, to),
      ...Array.from(diagram.children).filter((group) => Number(group.dataset.to) >= from && Number(group.dataset.from) <= to),
    ];
    const light = (on) => hits().forEach((element) => element.classList.toggle("is-note-hit", on));
    item.addEventListener("pointerenter", () => light(true));
    item.addEventListener("pointerleave", () => { if (document.activeElement !== item) light(false); });
    item.addEventListener("focus", () => light(true));
    item.addEventListener("blur", () => light(false));
    return item;
  }

  function richNoteText(text) {
    const c = copy();
    const out = node("span", "reading-note-text");
    const caseEntries = Object.entries(c.caseNames || {}).filter(([, name]) => name);
    const casePattern = caseEntries.length
      ? new RegExp(`(?<!\\p{L})(${caseEntries.map(([, name]) => name).join("|")})(?!\\p{L})`, "giu")
      : null;
    const appendPlain = (plain) => {
      if (!casePattern) {
        out.append(document.createTextNode(plain));
        return;
      }
      let last = 0;
      plain.replace(casePattern, (match, _name, offset) => {
        if (offset > last) out.append(document.createTextNode(plain.slice(last, offset)));
        const tag = node("span", "reading-case", match);
        const entry = caseEntries.find(([, name]) => name.toLowerCase() === match.toLowerCase());
        if (entry) tag.dataset.case = entry[0];
        out.append(tag);
        last = offset + match.length;
        return match;
      });
      if (last < plain.length) out.append(document.createTextNode(plain.slice(last)));
    };
    let last = 0;
    text.replace(/„([^“]+)“|“([^”]+)”/g, (match, de, en, offset) => {
      if (offset > last) appendPlain(text.slice(last, offset));
      const quoted = node("q", "reading-note-quote", de ?? en);
      quoted.lang = language;
      out.append(quoted);
      last = offset + match.length;
      return match;
    });
    if (last < text.length) appendPlain(text.slice(last));
    return out;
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
      // The text is in the learning language. Reading an article that
      // exists in the new language carries over to it; otherwise start fresh.
      // Whatever is still loading belongs to the language left behind.
      requestToken += 1;
      const carry = view === "article" && article?.links?.[locale]?.readable ? article.links[locale].title : "";
      if (carry) Promise.resolve().then(() => openArticle(carry, { scroll: false, replace: true }));
      language = locale;
      view = "home";
      article = null;
      results = [];
      recommendations = [];
      status = "";
      loadingTitle = "";
      retry = null;
      query = "";
      if (!carry && stepNow()) window.history.replaceState(null, "");
      sentences = [];
    }
    const focused = panel.contains(document.activeElement) ? document.activeElement : null;
    const hadFocus = keepFocus && focused?.id === "readingSearchInput";
    // A switch that redraws the page keeps the keyboard on it.
    const switchClass = focused?.matches(".reading-mode-toggle.is-level") ? ".reading-mode-toggle.is-level" : "";
    closeInspectorOnly();
    textEl = null;
    asideEl = null;
    loadingShown = false;
    panel.dataset.view = view;
    panel.dataset.langMode = language;
    panel.setAttribute("aria-labelledby", "readingTitle");
    const children = [renderIntro()];
    if (view === "article" && article) {
      children.push(renderArticle());
    } else {
      const [form, ideasPanel] = renderSearch();
      // The suggestions hang directly off the field as its dropdown; the
      // results and recommendations follow, then the contrast switch and the
      // Tutorial button.
      // What was searched for comes first; the topics move below it.
      const found = renderResults();
      const hasAnswer = Boolean(query && found.childElementCount);
      ideasPanel.classList.toggle("is-below-results", hasAnswer);
      children.push(form, ...(hasAnswer ? [found, ideasPanel] : [ideasPanel, found]), buildContrastToggle(copy()), tutorialButton());
    }
    panel.replaceChildren(...children);
    // A simple, modern view enter: the new view fades and slides in by a
    // hair — only when switching between home and article, never on small
    // re-renders like a level change or a keystroke.
    if (view !== lastView) {
      lastView = view;
      if (!prefersReducedEffects()) {
        panel.classList.remove("is-view-entering");
        void panel.offsetWidth;
        panel.classList.add("is-view-entering");
      }
    }
    if (hadFocus) {
      const input = document.getElementById("readingSearchInput");
      input?.focus();
      input?.setSelectionRange?.(input.value.length, input.value.length);
    }
    if (switchClass) panel.querySelector(switchClass)?.focus({ preventScroll: true });
  }

  function init() {
    if (!panel) return;
    // After a reload the page starts with the topics.
    if (stepNow()) window.history.replaceState(null, "");
    render();
    window.addEventListener("popstate", onHistory);
    document.addEventListener("selectionchange", onSelectionChange);
    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape" && inspectorEl) closeInspector();
    });
    // The layout switches between side column and inline at a width: an
    // inspector in the wrong place closes rather than hiding.
    window.addEventListener("resize", () => {
      if (inspectorEl && inspectorEl.classList.contains("is-side") !== sideColumnActive()) {
        closeInspector();
      }
    });
  }

  return { init, render };
}
