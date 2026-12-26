import {
  filterCardsBySelection,
  filterRenderableCards,
  getPromptLanguagesForTarget as getPoolPromptLanguages,
  isCardRenderable,
} from "../game/card-pool.js";
import {
  createCategoryPanelController,
  getRequestedSessionSize,
  resolveSessionSize,
  syncSessionSizeLabel,
} from "../game/category-panel.js";
import { createAnswerGuideController } from "../game/answer-guide-ui.js";
import {
  createGameInputController,
  focusAnswerInputWithoutScroll,
  insertTextIntoAnswerInput,
} from "../game/input-controller.js";
import { createWeakCardTracker } from "../game/weak-cards.js";
import { initVisualEffects } from "../ui/visual-effects.js";
import { prefersReducedEffects } from "../ui/effects-preference.js";
import { newBadges, readBadges } from "../game/badges.js";
import {
  BLITZ_CARDS, blitzSecondsLeft, EXERCISES, fillCards, HEARD_DELAY_MS, playableExercise, SLOW_RATE,
} from "../game/exercises.js";
import { createSavedWords } from "../game/saved-words.js";
import { createWordMemory, uniqueWords, wordKey } from "../game/word-memory.js";
import { createPlaceCollection } from "../facts/place-memory.js";
import { createProgressSheet } from "../ui/progress-sheet.js";
import { markStar } from "../ui/star-button.js";
import { crossFade } from "../ui/cross-fade.js";
import { SLIDE_MS } from "../ui/nav-rail.js?v=2026-12-26-touch2";
import {
  animateStatsOnStart,
  renderRoundProgressBar,
  replayStatsClass,
  celebrateSessionEnd,
  showCombo,
  showEnterTimeBurst,
  showFeedbackBurst,
  showToast,
} from "../ui/feedback-effects.js";
import { createInstallGuideController } from "../ui/install-guide.js";
import {
  renderCardBadge as renderCardBadgeView,
  renderSiteTitle as renderSiteTitleView,
  renderStaticLabels,
  scheduleCardTopbarLayoutSync,
  updateLanguageDock as updateLanguageDockView,
  updateSearchLinks,
} from "../ui/static-ui.js";
import {
  createCardAuthoringController,
  loadSessionAuthoringCards,
} from "../authoring/card-authoring.js";
import { markPageReady } from "../core/page-ready.js";
import { createAnswerTray } from "../game/answer-tray.js";
import { createDailyProgress } from "../game/daily-progress.js";
import { renderRoundReview } from "../game/round-review.js";
import { easeCards, packOfTopics, topicsOfPack } from "../game/word-packs.js";
import { createPrefs } from "../core/prefs.js";
import { buzz } from "../ui/haptics.js";
import { canSpeak, onVoicesChanged, speak } from "../ui/speech.js";
import { createTodayStrip } from "../ui/today-strip.js";
import { TOPIC_CONFIG, TOPIC_OPTIONS, SUBCATEGORY_OPTIONS } from "../../shared/card-schema.js";
import { createCategoryToggleController } from "../game/category-toggle.js";
import { renderSiteTitleLineContent } from "../ui/site-title.js";
import {
  SESSION_SIZE,
  MAX_SESSION_SKIPS,
  AUTO_SUBMIT_DELAY_MS,
  TILES_SUBMIT_DELAY_MS,
  EMERGENCY_FALLBACK_CARD,
  LEARNING_MODE_STORAGE_KEY,
  PROMPT_ORDER_STORAGE_KEY,
} from "../config/app.js";
import { shuffle } from "../core/random.js";
import { getByPath, formatTemplate, getCardValue, formatRoundTime } from "../core/text.js";
import { fetchJson, detectCapabilities } from "../core/http.js";
import { isExactTypedMatch, tidyTyped } from "../game/answer-analysis.js";
import {
  calculateWpmMetrics,
  countTypingUnits,
  formatWpm,
} from "../game/typing-metrics.js";
import {
  createViewportProfileController,
  getCurrentGameDensity,
  getPromptAvailableHeight,
  getPromptFitProfile,
  getSiteTitleFitProfile,
  initAnswerGuideResizeObserver,
} from "../layout/viewport-controller.js?v=2026-12-26-touch2";
import {
  promptEl,
  promptSub,
  promptPrimaryFlagEl,
  promptSecondaryFlagEl,
  inputFlagEl,
  siteTitleEl,
  appLoaderEl,
  onboardingDialogEl,
  skipCardBtnEl,
  skipCounterEl,
  enterKeyBtnEl,
  inputEl,
  roundTimerEl,
  finalTimeEl,
  gameArea,
  sessionEndEl,
  mainCard,
  progressTrackEl,
  statsBarEl,
  tutorialReplayBtnEl,
  readingPanelEl,
  grammarGridEl,
  searchLinksEl,
  authorPanelEl,
  factsPanelEl,
  hintBtnEl,
  sessionSizeSliderEl,
  finalCorrectEl,
  finalSkippedEl,
  finalStreakEl,
  finalWpmEl,
} from "../ui/dom.js";
import { setLanguageFlagIcon } from "../ui/language-flags.js";
import { LANGUAGE_SEQUENCE } from "../config/languages.js";
import { DEFAULT_SUBCATEGORIES } from "../config/categories.js";
import { createPretextBlockController } from "../layout/pretext.js";
import { renderGrammarReference } from "../grammar/reference-view.js?v=2026-12-26-touch2";
import { createFirstRunTour } from "../onboarding/first-run-tour.js?v=2026-12-17-pin3";
import { initPageScrollAssist } from "../ui/page-scroll-assist.js?v=2026-12-26-touch2";
import { scrollToActivity } from "../ui/activity-scroll.js?v=2026-12-26-touch2";
import { initLanguageDockAutoHide } from "../ui/dock-autohide.js";
import { initGuideTabGap } from "../ui/guide-tab-gap.js";
import { initStillWhileMoving } from "../ui/still-while-moving.js";
import { initSiteFooter } from "../ui/site-footer.js?v=2026-12-26-touch2";

import {
  MODE_SCOPE_MAP,
  createCardDuplicateIndex,
  mergeCards,
  normalizeAnswer,
  sanitizeCard,
} from "../../shared/card-schema.js";

window.addEventListener("keydown", (event) => {
  if (event.key === "Tab") {
    document.body.classList.add("is-keyboard-navigation");
  }
}, { passive: true });

window.addEventListener("pointerdown", () => {
  document.body.classList.remove("is-keyboard-navigation");
}, { passive: true });

let allCards = [];
let bundledCards = [];
let persistentCards = [];
let sessionOnlyCards = [];
const cardDuplicateIndex = createCardDuplicateIndex();
const weakCardTracker = createWeakCardTracker();
const prefs = createPrefs();
const isListOf = (options) => (value) => value === null ||
  (Array.isArray(value) && value.length > 0 && value.every((item) => options.includes(item)));
const toSet = (list) => (list === null ? null : new Set(list));
const savedList = (set) => (set === null ? null : [...set]);
let selectedTopics = toSet(prefs.get("topics", savedList(topicsOfPack("everyday")), isListOf(TOPIC_OPTIONS)));
let extendedRoundSize = false;
let selectedSubcategories = toSet(prefs.get("wordTypes", savedList(DEFAULT_SUBCATEGORIES), isListOf(SUBCATEGORY_OPTIONS)));
let answerMode = prefs.get("answerMode", "keys", ["keys", "tiles"]);
let isReadingAloud = prefs.get("readAloud", false, [true, false]);
let exercise = prefs.get("exercise", "translate", EXERCISES);
let roundExercise = "translate";
// Where the words of a round come from: the chosen topics, or "My words".
let wordSource = prefs.get("wordSource", "topics", ["topics", "mine"]);
let hintedCards = new WeakSet();
const wordMemory = createWordMemory();
const savedWords = createSavedWords({ onChange: () => renderSavedWords() });
if (!savedWords.size) wordSource = "topics";
const places = createPlaceCollection();
let capabilities = { persistentSave: false };

let sessionCards = [];
let sessionIndex = 0;
let streak = 0;
let bestStreak = 0;
let totalCorrect = 0;
let totalAttempts = 0;
let skippedCount = 0;
let sessionSkipsUsed = 0;
let forceCorrection = false;
let sessionStart = 0;
let roundTimerStarted = false;
let roundTimerInterval = 0;
let totalCharsTyped = 0;
let totalTypingUnits = 0;
let sessionSkipCounts = new WeakMap();
let sessionSkippedCards = new WeakSet();
let cardStateByCard = new WeakMap();
let pendingAdvanceTimer = 0;
let advanceNow = null;
// When the round clock was stopped because the game is out of sight.
let clockHeldAt = 0;
let sessionEndTexts = null;
let pendingFinishAt = 0;
let autoSubmitTimer = 0;
let scoredCardEvents = new WeakSet();
let missedCards = new Set();
let difficulty = prefs.get("difficulty", "easy", ["easy", "medium", "hard"]);
let previousTypedValue = "";
let currentCardShownAt = 0;
let learningMode = "de";
let isPromptOrderSwapped = false;

let locales = null;
let hasBootstrappedApp = false;
let sessionRecoveryNonce = 0;
let pendingLanguageSwitchTimer = 0;
let pendingLanguageSwitchToken = 0;
let firstRunTour = null;
let onboardingPending = false;

document.addEventListener("visibilitychange", () => {
  document.body.classList.toggle("is-page-hidden", document.hidden);
  syncClock();
}, { passive: true });

let previousStatsSnapshot = null;

function syncPromptOrderControls() {
  const swapAria = t("messages.actions.switchPromptAria");

  [promptPrimaryFlagEl, promptSecondaryFlagEl].forEach((button) => {
    if (!button) {
      return;
    }

    button.setAttribute("aria-label", swapAria);
    button.setAttribute("title", swapAria);
    button.setAttribute("aria-pressed", String(isPromptOrderSwapped));
    button.classList.toggle("is-swapped", isPromptOrderSwapped);
  });
}

function isAnswerFocusBlocked() {
  return Boolean(
    onboardingPending ||
    firstRunTour?.isOpen() ||
    progressSheet.isOpen() ||
    isSessionEndVisible() ||
    (authorPanelEl && !authorPanelEl.classList.contains("is-hidden"))
  );
}

function hasActivePlayableCard() {
  return sessionCards.length > 0 && isRenderableCard(sessionCards[sessionIndex]);
}

function canConvenienceFocusAnswerInput() {
  return Boolean(inputEl && hasActivePlayableCard() && !isAnswerFocusBlocked());
}

function setExternalLookupInert(inert) {
  const searchToolsPanel = document.getElementById("searchToolsPanel");
  if (searchToolsPanel) {
    searchToolsPanel.setAttribute("aria-disabled", String(inert));
    searchToolsPanel.dataset.interactionLocked = String(inert);
  }
}

function isSessionEndVisible() {
  return Boolean(sessionEndEl) && window.getComputedStyle(sessionEndEl).display !== "none";
}

function setGameSurfaceMode(showSessionEnd) {
  if (!gameArea || !sessionEndEl) {
    return;
  }

  gameArea.style.display = showSessionEnd ? "none" : "";
  sessionEndEl.style.display = showSessionEnd ? "flex" : "none";
  mainCard?.classList.toggle("is-session-ended", showSessionEnd);
  setExternalLookupInert(showSessionEnd);
}

const siteTitleController = createPretextBlockController({
  element: siteTitleEl,
  lineHeightRatio: 0.92,
  fontFamily: "Tahoma, sans-serif",
  fontWeight: 800,
  targetWidthRatio: 0.98,
  lineClassName: "pretext-line--hero",
  renderLineContent: renderSiteTitleLineContent,
  getLayoutConfig() {
    return getSiteTitleFitProfile();
  },
});

const promptController = createPretextBlockController({
  element: promptEl,
  fontFamily: "Tahoma, sans-serif",
  fontWeight: 400,
  targetWidthRatio: 0.96,
  lineClassName: "pretext-line--prompt",
  getLayoutConfig({ text, width }) {
    return getPromptFitProfile({
      text,
      width,
      height: getPromptAvailableHeight(promptEl),
      density: getCurrentGameDensity(),
      kind: "main",
    });
  },
});

const promptSubController = createPretextBlockController({
  element: promptSub,
  fontFamily: "Tahoma, sans-serif",
  fontWeight: 700,
  targetWidthRatio: 0.96,
  lineClassName: "pretext-line--prompt",
  getLayoutConfig({ text, width }) {
    return getPromptFitProfile({
      text,
      width,
      height: getPromptAvailableHeight(promptSub),
      density: getCurrentGameDensity(),
      kind: "secondary",
    });
  },
});

if (statsBarEl && mainCard && progressTrackEl) {
  mainCard.insertBefore(statsBarEl, progressTrackEl);
}

// The card editor opens right under the settings panel it is toggled from.
const catPanelForAuthor = document.getElementById("catPanel");
if (authorPanelEl && catPanelForAuthor?.parentNode) {
  catPanelForAuthor.after(authorPanelEl);
}

// The loader intro (wordmark zoom, hairline, tagline wipe) is pure CSS in
// 01-foundation.css and starts at first paint. The loader stays until the
// tagline has been fully shown for a second, however fast the app is ready.
const APP_LOADER_READ_MS = 1000;
const APP_LOADER_MAX_WAIT_MS = 5000;

function hideAppLoader() {
  if (!appLoaderEl) {
    return;
  }

  let hidden = false;
  const hide = () => {
    if (!hidden) {
      hidden = true;
      appLoaderEl.classList.add("is-hidden");
    }
  };
  // Safety net: never keep the app behind the loader for long.
  window.setTimeout(hide, APP_LOADER_MAX_WAIT_MS);

  // Wait for the last tagline word (each word arrives with its flag).
  const tagline = appLoaderEl.querySelector(".app-loader-title");
  const words = (tagline?.getAnimations?.({ subtree: true }) || [])
    .filter((animation) => animation.animationName === "loaderWordIn");
  const holdAfterWords = () => {
    const now = document.timeline?.currentTime ?? performance.now();
    const shownAt = words.reduce((latest, animation) => {
      const end = animation.effect?.getComputedTiming?.().endTime;
      return animation.startTime !== null && Number.isFinite(end) ? Math.max(latest, animation.startTime + end) : latest;
    }, words.length ? 0 : now);
    window.setTimeout(hide, Math.max(0, (shownAt || now) + APP_LOADER_READ_MS - now));
  };
  const pending = words.filter((animation) => animation.playState !== "finished");
  if (pending.length) {
    Promise.all(pending.map((animation) => animation.finished)).then(holdAfterWords, holdAfterWords);
  } else {
    holdAfterWords();
  }
}

function getCurrentScopeMode() {
  return MODE_SCOPE_MAP[getTargetLanguage()] || "all";
}

function loadLearningMode() {
  try {
    const saved = localStorage.getItem(LEARNING_MODE_STORAGE_KEY);
    return LANGUAGE_SEQUENCE.includes(saved) ? saved : "de";
  } catch {
    return "de";
  }
}

function loadPromptOrderPreference() {
  try {
    return localStorage.getItem(PROMPT_ORDER_STORAGE_KEY) === "true";
  } catch {
    return false;
  }
}

function saveLearningMode() {
  try {
    localStorage.setItem(LEARNING_MODE_STORAGE_KEY, learningMode);
  } catch {
    // Ignore storage failures and keep the in-memory preference.
  }
}

function savePromptOrderPreference() {
  try {
    localStorage.setItem(PROMPT_ORDER_STORAGE_KEY, String(isPromptOrderSwapped));
  } catch {
    // Ignore storage failures and keep the in-memory preference.
  }
}

function getLocale() {
  return learningMode;
}

function getLocaleBundle(locale = getLocale()) {
  if (!locales) {
    return null;
  }
  return locales[locale] || locales.de || null;
}

function t(path, params = {}, locale = getLocale()) {
  const current = getByPath(getLocaleBundle(locale), path);
  if (current !== undefined) {
    return formatTemplate(current, params);
  }
  const fallback = getByPath(getLocaleBundle("de"), path);
  if (fallback !== undefined) {
    return formatTemplate(fallback, params);
  }
  return path;
}

function getTopicLabel(topic) {
  return t(`topics.${topic}`);
}

function getSubcategoryLabel(subcategory) {
  return t(`categories.${subcategory}`);
}

function getScopeLabel(scope) {
  return t(`scopes.${scope}`);
}

const answerGuideController = createAnswerGuideController({
  translate: t,
  getDifficulty: () => difficulty,
  onRender: (target, typed) => answerTray.update(target, typed),
});

const answerTray = createAnswerTray({
  root: document.getElementById("answerTray"),
  input: inputEl,
  translate: t,
  getLanguage: getTargetLanguage,
  getDifficulty: () => difficulty,
  getMode: () => answerMode,
  setMode: (mode) => {
    answerMode = mode;
    prefs.set("answerMode", mode);
  },
  insertText: (text) => {
    focusAnswerInputWithoutScroll();
    insertTextIntoAnswerInput(text);
  },
  setAnswer: (value) => {
    inputEl.value = value;
    inputEl.className = "";
    inputEl.dispatchEvent(new window.Event("input", { bubbles: true }));
  },
  onStuck: () => recordMistake(sessionCards[sessionIndex]),
});

// ── Right answers per day, from the typing round and the quiz ──────────
const dailyProgress = createDailyProgress();
const todayStripEl = document.getElementById("todayStrip");
const todayStrip = createTodayStrip({
  root: todayStripEl,
  translate: t,
  getLocaleTag: () => t("meta.htmlLang"),
});

function countRightAnswer() {
  const state = dailyProgress.add();
  todayStrip.render(state);
  const badge = announceBadges();
  if (!badge && !state.reachedGoal) return;
  buzz("goal");
  showToast(badge || t("messages.today.goal"));
}

const badgeProgress = () => ({ words: wordMemory.sureCount, days: dailyProgress.snapshot().row, places: places.size });
const wonBadges = () => prefs.get("badges", [], Array.isArray);
const badgeName = (badge) => t(`messages.progress.badge.${badge.unit}`, { need: badge.need });

// Several can be won at once; the last one is the largest.
function announceBadges() {
  const won = newBadges(badgeProgress(), wonBadges());
  if (!won.length) return "";
  prefs.set("badges", [...wonBadges(), ...won.map((badge) => badge.id)]);
  const badge = won.at(-1);
  return t("messages.progress.badgeWon", { name: badgeName(badge), icon: badge.icon });
}

window.addEventListener("germancro:right-answer", (event) => {
  places.add(event.detail?.id);
  countRightAnswer();
});

const progressSheet = createProgressSheet({
  translate: t,
  getLocaleTag: () => t("meta.htmlLang"),
  getModel: () => {
    const language = getTargetLanguage();
    const words = wordMemory.summary(getRenderablePool(allCards), language);
    return {
      language,
      canSpeak: canSpeak(language),
      words,
      daily: { ...dailyProgress.snapshot(), days: dailyProgress.recent(14) },
      badges: readBadges(badgeProgress(), wonBadges()).map((badge) => ({ ...badge, name: badgeName(badge) })),
      topics: TOPIC_OPTIONS.filter((id) => words.topics[id])
        .map((id) => ({ id, icon: TOPIC_CONFIG[id].icon, name: getTopicLabel(id), ...words.topics[id] })),
      places: activityPages.quiz.controller?.getPlaceLists(places.has) || [],
      saved: savedWords.all().reverse().map((card) => ({
        card,
        word: getTargetValue(card),
        meanings: getPromptLanguages().map((code) => ({ language: code, text: getCardValue(card, code) })),
      })),
    };
  },
  onReview: () => {
    const due = uniqueWords(getRenderablePool(allCards)).filter((card) => wordMemory.isDue(card, getTargetLanguage()));
    if (due.length) startRoundOf(dealFrom(due, Math.min(due.length, 20)));
    else void startSession(getRequestedSessionSize());
  },
  onTopic: (topic) => {
    wordSource = "topics";
    prefs.set("wordSource", wordSource);
    selectedTopics = new Set([topic]);
    prefs.set("topics", [topic]);
    // The topic was asked for by name: word types it does not have must not empty it.
    if (!getRenderablePool(getPool()).length) {
      selectedSubcategories = null;
      prefs.set("wordTypes", null);
    }
    categoryPanelController.buildTopicPanel();
    void startSession(getRequestedSessionSize());
  },
  onPlaces: (list) => {
    window.location.hash = "quiz";
    void loadActivityPage("quiz").then((controller) => controller?.openQuiz(list));
  },
  onPractiseSaved: () => startRoundOf(dealFrom(getRenderablePool(savedWords.all()), getRequestedSessionSize())),
  onUnsave: (card) => savedWords.toggle(card),
  onSpeak: (word) => speakWord(word),
  onToggle: () => syncClock(),
});
todayStripEl.addEventListener("click", () => progressSheet.open());

// A page left open overnight starts the new day when it is looked at again.
document.addEventListener("visibilitychange", () => {
  if (!document.hidden && hasBootstrappedApp) todayStrip.render(dailyProgress.snapshot());
});

// ── Listening ──────────────────────────────────────────────────────────
const answerListenBtnEl = document.getElementById("answerListenBtn");
const readAloudBtnEl = document.getElementById("readAloudBtn");

function renderListening() {
  const isPossible = canSpeak(getTargetLanguage());
  const label = t("messages.actions.listen");
  answerListenBtnEl.hidden = !isPossible;
  answerListenBtnEl.setAttribute("aria-label", label);
  answerListenBtnEl.title = label;
  readAloudBtnEl.hidden = !isPossible;
  readAloudBtnEl.querySelector(".visual-effects-title").textContent = t("messages.actions.readAloud");
  readAloudBtnEl.setAttribute("aria-label", t("messages.actions.readAloudHint"));
  readAloudBtnEl.title = t("messages.actions.readAloudHint");
  readAloudBtnEl.setAttribute("aria-pressed", String(isReadingAloud));
}
onVoicesChanged(() => {
  if (!hasBootstrappedApp) return;
  renderListening();
  renderExerciseChoice();
  // "Listen" was chosen last time and its voice has only now arrived.
  if (exercise === "listen" && roundExercise !== currentExercise()) redealFreshRound();
});

function speakWord(word, button, options) {
  const utterance = speak(word, getTargetLanguage(), options);
  if (!utterance || !button) return;
  button.classList.add("is-speaking");
  const stop = () => button.classList.remove("is-speaking");
  utterance.addEventListener("end", stop);
  utterance.addEventListener("error", stop);
}
answerListenBtnEl.addEventListener("click", () => {
  if (hasActivePlayableCard()) speakWord(getTargetValue(sessionCards[sessionIndex]), answerListenBtnEl);
});
readAloudBtnEl.addEventListener("click", () => {
  isReadingAloud = !isReadingAloud;
  prefs.set("readAloud", isReadingAloud);
  renderListening();
  // The switch answers with the voice itself.
  if (isReadingAloud) speakWord(t(`messages.languageNames.${getTargetLanguage()}`));
});

// ── Kind of exercise ───────────────────────────────────────────────────
const exerciseRowEl = document.getElementById("exerciseRow");
const hearAgainBtnEl = document.getElementById("hearAgainBtn");
const hearSlowBtnEl = document.getElementById("hearSlowBtn");
const roundSizeRowEl = document.querySelector("#catPanel .new-game-row");

const currentExercise = () => playableExercise(exercise, canSpeak(getTargetLanguage()));

function renderExerciseChoice() {
  const chosen = currentExercise();
  exerciseRowEl.setAttribute("aria-label", t("messages.exercise.aria"));
  exerciseRowEl.querySelectorAll("[data-exercise]").forEach((button) => {
    const name = button.dataset.exercise;
    button.hidden = playableExercise(name, canSpeak(getTargetLanguage())) !== name;
    button.setAttribute("aria-pressed", String(name === chosen));
    button.querySelector(".exercise-name").textContent = t(`messages.exercise.${name}`);
    button.querySelector(".exercise-sub").textContent = t(`messages.exercise.${name}Sub`);
  });
  // A language without a voice shows the words of a listening round.
  roundExercise = playableExercise(roundExercise, canSpeak(getTargetLanguage()));
  mainCard.dataset.exercise = roundExercise;
  // The minute decides how long a Blitz round is, not the slider.
  roundSizeRowEl.classList.toggle("is-timed", chosen === "blitz");
  roundSizeRowEl.dataset.timed = t("messages.exercise.blitzRounds");
  for (const [button, label] of [[hearAgainBtnEl, "again"], [hearSlowBtnEl, "slow"]]) {
    button.querySelector(".hear-label").textContent = t(`messages.exercise.${label}`);
  }
}
exerciseRowEl.addEventListener("click", (event) => {
  const name = event.target.closest("[data-exercise]")?.dataset.exercise;
  if (!name || name === currentExercise()) return;
  exercise = name;
  prefs.set("exercise", name);
  buzz("tap");
  renderExerciseChoice();
  redealFreshRound();
});

function speakCard({ button = hearAgainBtnEl, rate } = {}) {
  if (hasActivePlayableCard()) speakWord(getTargetValue(sessionCards[sessionIndex]), button, rate ? { rate } : undefined);
}
hearAgainBtnEl.addEventListener("click", () => {
  speakCard();
  focusAnswerInputWithoutScroll();
});
hearSlowBtnEl.addEventListener("click", () => {
  speakCard({ button: hearSlowBtnEl, rate: SLOW_RATE });
  focusAnswerInputWithoutScroll();
});

// ── My words ───────────────────────────────────────────────────────────
const starBtnEl = document.getElementById("starBtn");

const starLabel = (card) => t(`messages.saved.${savedWords.has(card) ? "remove" : "add"}`);

function renderStar() {
  const card = sessionCards[sessionIndex];
  if (card) markStar(starBtnEl, savedWords.has(card), starLabel(card));
}

function toggleSaved(card) {
  const isSaved = savedWords.toggle(card);
  buzz("tap");
  if (isSaved) showToast(t("messages.saved.added", { word: getTargetValue(card) }));
  return isSaved;
}
starBtnEl.addEventListener("click", () => {
  if (hasActivePlayableCard()) toggleSaved(sessionCards[sessionIndex]);
});

function renderSavedWords() {
  if (wordSource === "mine") {
    if (!savedWords.size) {
      wordSource = "topics";
      prefs.set("wordSource", wordSource);
    }
    categoryPanelController.buildTopicPanel();
  } else {
    renderWordPacks();
  }
  renderStar();
}

// ── Ready-made word packs ──────────────────────────────────────────────
const wordPacksEl = document.getElementById("wordPacks");

function renderWordPacks() {
  const active = wordSource === "mine" ? "mine" : packOfTopics(selectedTopics);
  wordPacksEl.setAttribute("aria-label", t("messages.packs.aria"));
  wordPacksEl.dataset.label = ({
    everyday: t("messages.packs.everydayLong"), job: t("messages.packs.job"), mine: t("messages.packs.mineLong"),
  })[active] || "";
  // Saved words are used whatever kind of word they are.
  wordPacksEl.dataset.source = wordSource;
  wordPacksEl.querySelectorAll("[data-pack]").forEach((button) => {
    button.setAttribute("aria-pressed", String(button.dataset.pack === active));
    button.querySelector(".word-pack-label").textContent = t(`messages.packs.${button.dataset.pack}`) +
      (button.dataset.pack === "mine" && savedWords.size ? ` (${savedWords.size})` : "");
  });
}
wordPacksEl.addEventListener("click", (event) => {
  const pack = event.target.closest("[data-pack]")?.dataset.pack;
  if (!pack || pack === (wordSource === "mine" ? "mine" : packOfTopics(selectedTopics))) return;
  buzz("tap");
  if (pack === "mine") {
    if (!savedWords.size) {
      showToast(t("messages.saved.empty"));
      return;
    }
    wordSource = "mine";
    prefs.set("wordSource", wordSource);
    redealFreshRound();
    categoryPanelController.buildTopicPanel();
    return;
  }
  setTopics(topicsOfPack(pack));
  categoryPanelController.buildTopicPanel();
});

function setTopics(topics) {
  selectedTopics = topics;
  prefs.set("topics", savedList(topics));
  wordSource = "topics";
  prefs.set("wordSource", wordSource);
  redealFreshRound();
}

// Words that are due come back first, then new ones.
function dealFrom(pool, count) {
  const isBlitz = currentExercise() === "blitz";
  const size = isBlitz ? BLITZ_CARDS : count;
  const cards = wordMemory.select(easeCards(pool, difficulty, size, (card) => getTargetValue(card).length), size, {
    language: getTargetLanguage(), trouble: weakCardTracker.getScore,
  });
  return isBlitz ? fillCards(cards, size) : cards;
}

function beginRound(cards, { as = currentExercise(), ...options } = {}) {
  sessionCards = cards;
  resetSessionProgress(as);
  updateStats();
  loadCard(options);
}

// A round that was asked for by a button, in view and ready to type.
function startRoundOf(cards, options) {
  if (!cards.length) return;
  window.dispatchEvent(new window.Event("germancro:session-start"));
  beginRound(cards, options);
  animateStatsOnStart();
  scrollToActivity("typing");
}

// Settings belong to the next round. A round nobody has started yet is that
// round, so it follows at once; a running one is left alone.
function redealFreshRound(size = getRequestedSessionSize()) {
  if (!sessionCards.length || sessionIndex > 0 || roundTimerStarted || totalAttempts || skippedCount || isSessionEndVisible()) return;
  const pool = getRenderablePool(getPool());
  if (!pool.length) return;
  beginRound(dealFrom(pool, size), { focusInput: false });
}

const installGuideController = createInstallGuideController({
  translate: t,
  siteTitleController,
  showToast,
});

const categoryPanelController = createCategoryPanelController({
  translate: t,
  getTopicLabel,
  getSubcategoryLabel,
  getSelectedTopics: () => selectedTopics,
  setSelectedTopics: setTopics,
  getSelectedSubcategories: () => selectedSubcategories,
  setSelectedSubcategories: (nextSubcategories) => {
    selectedSubcategories = nextSubcategories;
    prefs.set("wordTypes", savedList(nextSubcategories));
    wordSource = "topics";
    prefs.set("wordSource", wordSource);
    redealFreshRound();
  },
  getExtendedRoundSize: () => extendedRoundSize,
  getPool,
  onBuilt: renderWordPacks,
});

function hasDuplicate(card) {
  return cardDuplicateIndex.has(card);
}

function addCardToRuntime(card) {
  if (!cardDuplicateIndex.add(card)) {
    return;
  }
  allCards.push(card);
  categoryPanelController.buildTopicPanel();
}

const cardAuthoringController = createCardAuthoringController({
  translate: t,
  getTopicLabel,
  getSubcategoryLabel,
  getScopeLabel,
  getCapabilities: () => capabilities,
  getPersistentCards: () => persistentCards,
  setPersistentCards: (nextCards) => { persistentCards = nextCards; },
  getSessionOnlyCards: () => sessionOnlyCards,
  setSessionOnlyCards: (nextCards) => { sessionOnlyCards = nextCards; },
  hasDuplicateCard: hasDuplicate,
  addCardToRuntime,
  showToast,
});

const viewportController = createViewportProfileController({
  onRelayoutTextAndGrammar: () => {
    siteTitleController?.relayout();
  },
  onLayoutChanged: () => {
    installGuideController.maybeShow();
  },
  onCardRelayout: () => {
    setGameSurfaceMode(isSessionEndVisible());
    if (sessionCards.length && sessionCards[sessionIndex]) {
      promptController?.relayout();
      promptSubController?.relayout();
      answerGuideController.buildWordGrid(getTargetValue(sessionCards[sessionIndex]), inputEl.value);
    }
  },
  onTopbarSync: () => {
    setGameSurfaceMode(isSessionEndVisible());
    scheduleCardTopbarLayoutSync();
  },
  onPageshowRecover: () => {
    // A page that comes back from the browser's memory is still complete: the
    // typed letters and a finished round stay as they were.
    if (hasBootstrappedApp && !isSessionEndVisible() && !hasActivePlayableCard()) {
      void recoverPlayableSession("pageshow", sessionCards.length || SESSION_SIZE);
    }
  },
});

function renderCardBadge(card) {
  renderCardBadgeView(card, { getTopicLabel, getSubcategoryLabel });
}

function canSkipCurrentCard() {
  return sessionSkipsUsed < MAX_SESSION_SKIPS && Boolean(getNextSkipCard());
}

function getNextSkipCard() {
  const inRound = new Set(sessionCards.map(wordKey));
  const candidates = getRenderablePool(getPool()).filter((card) => (
    !inRound.has(wordKey(card)) &&
    !sessionSkippedCards.has(card)
  ));
  return candidates.length ? shuffle(candidates)[0] : null;
}

function cancelPendingCardAdvance() {
  pendingFinishAt = 0;
  advanceNow = null;
  if (!pendingAdvanceTimer) {
    return;
  }

  window.clearTimeout(pendingAdvanceTimer);
  pendingAdvanceTimer = 0;
}

function cancelAutoSubmit() {
  if (!autoSubmitTimer) {
    return;
  }

  window.clearTimeout(autoSubmitTimer);
  autoSubmitTimer = 0;
}

function scheduleAutoSubmit(target, card) {
  cancelAutoSubmit();
  autoSubmitTimer = window.setTimeout(() => {
    autoSubmitTimer = 0;
    if (sessionCards[sessionIndex] === card && isExactTypedMatch(target, tidyTyped(target, inputEl.value))) {
      submitCurrentAnswer();
    }
    // Nobody waits for the Enter key against the clock or with the word in the ear.
  }, answerMode === "tiles" || roundExercise !== "translate" ? TILES_SUBMIT_DELAY_MS : AUTO_SUBMIT_DELAY_MS);
}

function saveCurrentCardState() {
  const card = sessionCards[sessionIndex];
  if (isRenderableCard(card)) {
    cardStateByCard.set(card, {
      typedValue: inputEl.value,
      previousTypedValue,
      forceCorrection,
    });
  }
}

function getSavedCardState(card) {
  return isRenderableCard(card) ? cardStateByCard.get(card) || null : null;
}

function navigateToCardIndex(nextIndex) {
  if (!Number.isInteger(nextIndex) || nextIndex < 0 || nextIndex >= sessionCards.length) {
    return false;
  }

  const nextCard = sessionCards[nextIndex];
  if (!isRenderableCard(nextCard)) {
    return false;
  }

  cancelPendingCardAdvance();
  cancelAutoSubmit();
  saveCurrentCardState();
  sessionIndex = nextIndex;
  updateStats();
  setGameSurfaceMode(false);
  loadCard({ restoreState: getSavedCardState(nextCard) });
  return true;
}

function goBackToPreviousCard() {
  return navigateToCardIndex(sessionIndex - 1);
}

function incrementCardSkipCount(card) {
  const currentCount = sessionSkipCounts.get(card) || 0;
  sessionSkipCounts.set(card, currentCount + 1);
}

function skipCurrentCard() {
  const card = sessionCards[sessionIndex];
  if (!isRenderableCard(card)) {
    void recoverPlayableSession("skip-invalid-card", sessionCards.length || SESSION_SIZE);
    return;
  }

  // A word that is already right is not skipped, only left behind.
  if (pendingFinishAt) {
    showSessionEnd();
    return;
  }
  if (advanceNow) {
    advanceNow();
    return;
  }
  if (scoredCardEvents.has(card) && normalizeAnswer(inputEl.value) === normalizeAnswer(getTargetValue(card))) {
    if (!navigateToCardIndex(sessionIndex + 1)) showSessionEnd();
    return;
  }
  if (normalizeAnswer(inputEl.value) === normalizeAnswer(getTargetValue(card))) {
    submitCurrentAnswer();
    return;
  }

  const replacementCard = getNextSkipCard();
  if (sessionSkipsUsed >= MAX_SESSION_SKIPS || !replacementCard) {
    return;
  }

  cancelPendingCardAdvance();
  cancelAutoSubmit();
  saveCurrentCardState();
  skippedCount += 1;
  sessionSkipsUsed += 1;
  sessionSkippedCards.add(card);
  missedCards.add(card);
  incrementCardSkipCount(card);
  weakCardTracker.recordMistake(card, 1);
  if (!scoredCardEvents.has(card)) wordMemory.record(card, getTargetLanguage(), "wrong");
  streak = 0;
  updateStats({ event: "skip" });

  sessionCards[sessionIndex] = replacementCard;
  loadCard();
}

function updateSkipCardButtonState() {
  const hasPlayableCard = hasActivePlayableCard();
  if (enterKeyBtnEl) {
    enterKeyBtnEl.disabled = !hasPlayableCard;
  }
  if (hintBtnEl) {
    hintBtnEl.disabled = !hasPlayableCard;
  }

  if (skipCardBtnEl) {
    skipCardBtnEl.disabled = !canSkipCurrentCard();
  }
  if (!skipCounterEl) {
    return;
  }

  const remainingSkips = Math.max(0, MAX_SESSION_SKIPS - sessionSkipsUsed);
  const remainingLabel = t("messages.actions.skipRemaining", { count: remainingSkips });
  skipCounterEl.textContent = String(remainingSkips);
  skipCounterEl.classList.toggle("is-depleted", remainingSkips === 0);
  skipCounterEl.setAttribute("aria-label", remainingLabel);
  skipCounterEl.title = remainingLabel;
}

function getTargetLanguage() {
  return learningMode;
}

function getTargetValue(card) {
  return getCardValue(card, getTargetLanguage());
}

function getPromptLanguagesForTarget(language = getTargetLanguage()) {
  return getPoolPromptLanguages(language, isPromptOrderSwapped);
}

function getPromptLanguages() {
  return getPromptLanguagesForTarget(getTargetLanguage());
}

function isRenderableCard(card, language = getTargetLanguage()) {
  const targetLanguage = LANGUAGE_SEQUENCE.includes(language) ? language : getTargetLanguage();
  return isCardRenderable(card, targetLanguage);
}

function getRenderablePool(cards, language = getTargetLanguage()) {
  const targetLanguage = LANGUAGE_SEQUENCE.includes(language) ? language : getTargetLanguage();
  return filterRenderableCards(cards, targetLanguage);
}

function cycleLearningMode() {
  const currentIndex = LANGUAGE_SEQUENCE.indexOf(getTargetLanguage());
  return LANGUAGE_SEQUENCE[(currentIndex + 1) % LANGUAGE_SEQUENCE.length];
}

function applyLearningTheme() {
  const targetLanguage = getTargetLanguage();
  document.body.dataset.learningMode = targetLanguage;
  document.documentElement.lang = getLocaleBundle()?.meta?.htmlLang || targetLanguage;
  updateLanguageDockView({ translate: t, targetLanguage });
  renderSiteTitleView(targetLanguage, siteTitleController);
}

function renderGrammarSection() {
  if (!grammarGridEl) return;
  grammarGridEl.replaceChildren();
  renderGrammarReference(
    grammarGridEl, getLocaleBundle()?.grammar?.cards || [], getLocale()
  );
}

function renderStaticUi() {
  renderStaticLabels({
    translate: t,
    syncPromptOrderControls,
    fillAuthoringSelects: cardAuthoringController.fillSelects,
    renderGrammarSection,
    visualEffects,
    firstRunTour,
  });
  renderWordPacks();
  answerTray.refresh();
  renderListening();
  renderExerciseChoice();
  renderStar();
  todayStrip.render(dailyProgress.snapshot());
}

// A new language redraws the open page at once. The two hidden ones follow
// when the browser is idle, or right before they are opened.
const hiddenRenders = new Map();
function renderActivities() {
  const open = document.body.dataset.page;
  Object.entries(activityPages).forEach(([page, { panel, controller }]) => {
    if (!controller) {
      showPageWait(activityPages[page], panel?.dataset.wait);
      return;
    }
    hiddenRenders.delete(page);
    if (page === open) controller.render();
    else hiddenRenders.set(page, () => controller.render());
  });
  window.clearTimeout(hiddenRenderTimer);
  hiddenRenderTimer = window.setTimeout(renderNextHidden, 700);
}
let hiddenRenderTimer = 0;
function renderNextHidden() {
  const whenIdle = window.requestIdleCallback || ((work) => window.setTimeout(work, 50));
  const [page] = hiddenRenders.keys();
  if (page) whenIdle(() => { renderHidden(page); renderNextHidden(); });
}
function renderHidden(page) {
  const render = hiddenRenders.get(page);
  hiddenRenders.delete(page);
  render?.();
}
new window.MutationObserver(() => {
  void loadActivityPage(document.body.dataset.page);
  renderHidden(document.body.dataset.page);
  syncClock();
})
  .observe(document.body, { attributes: true, attributeFilter: ["data-page"] });

function switchLearningMode(nextLanguage) {
  if (!LANGUAGE_SEQUENCE.includes(nextLanguage)) return;
  // The latest tap counts, also when it returns to the language still shown.
  window.clearTimeout(pendingLanguageSwitchTimer);
  const languageSwitchToken = ++pendingLanguageSwitchToken;
  if (nextLanguage === getTargetLanguage()) return;

  // The word just solved is done: it must not be asked again in the new language.
  if (pendingFinishAt) showSessionEnd();
  else advanceNow?.();
  cancelPendingCardAdvance();
  cancelAutoSubmit();
  // The flag in the rail arrives first; building the new page would stop it.
  pendingLanguageSwitchTimer = window.setTimeout(() => crossFade(async () => {
    if (languageSwitchToken !== pendingLanguageSwitchToken) return;
    // Letters typed in the old language are no answer in the new one.
    cardStateByCard = new WeakMap();
    const wasEnded = isSessionEndVisible();
    learningMode = nextLanguage;
    saveLearningMode();
    applyLearningTheme();
    renderStaticUi();
    installGuideController.maybeShow();
    cardAuthoringController.renderMode();
    categoryPanelController.buildTopicPanel();
    categoryToggleController.render();
    updateStats();
    renderActivities();
    if (wasEnded) {
      // A finished round stays finished; its words are shown in the new language.
      renderSessionEndTexts();
    } else if (isRenderableCard(sessionCards[sessionIndex], nextLanguage)) {
      loadCard({ focusInput: false });
    } else {
      await recoverPlayableSession("language-switch", sessionCards.length || SESSION_SIZE);
    }
  }), prefersReducedEffects() ? 0 : SLIDE_MS);
}

function renderPrompt(card) {
  if (!card) {
    return;
  }

  const [primaryLanguage, secondaryLanguage] = getPromptLanguages();
  const primaryText = getCardValue(card, primaryLanguage);
  const secondaryText = getCardValue(card, secondaryLanguage);

  if (promptController) {
    promptController.setText(primaryText, { animate: true });
  } else if (promptEl) {
    promptEl.textContent = primaryText;
  }

  if (promptSubController) {
    promptSubController.setText(secondaryText, { animate: true });
  } else if (promptSub) {
    promptSub.textContent = secondaryText;
  }

  setLanguageFlagIcon(promptPrimaryFlagEl, primaryLanguage);
  setLanguageFlagIcon(promptSecondaryFlagEl, secondaryLanguage);
  setLanguageFlagIcon(inputFlagEl, getTargetLanguage());
  inputEl.lang = getTargetLanguage();
  syncPromptOrderControls();
}

function togglePromptOrder() {
  isPromptOrderSwapped = !isPromptOrderSwapped;
  savePromptOrderPreference();

  if (sessionCards.length && sessionCards[sessionIndex]) {
    renderPrompt(sessionCards[sessionIndex]);
    return;
  }

  syncPromptOrderControls();
}

async function loadLocales() {
  return fetchJson("locales.json?v=2026-12-26-touch2", null, { tries: 3 });
}

function getPool() {
  if (wordSource === "mine") return savedWords.all();
  return filterCardsBySelection(allCards, {
    topics: selectedTopics,
    subcategories: selectedSubcategories,
    scope: getCurrentScopeMode(),
  });
}

searchLinksEl?.addEventListener("click", (event) => {
  const link = event.target.closest("a.search-link");
  const panel = searchLinksEl.closest("#searchToolsPanel");
  if (!link || panel?.getAttribute("aria-disabled") !== "true") {
    return;
  }
  event.preventDefault();
  event.stopPropagation();
});

function nudgeEmptyAnswer() {
  const shell = inputEl.closest(".input-shell") || inputEl;
  if (!prefersReducedEffects()) {
    shell.animate(
      [
        { translate: "0 0" },
        { translate: "-5px 0" },
        { translate: "4px 0" },
        { translate: "-2px 0" },
        { translate: "0 0" },
      ],
      { duration: 260, easing: "ease-out" },
    );
  }
  if (document.activeElement !== inputEl) inputEl.focus({ preventScroll: true });
}

function submitCurrentAnswer({ finishNow = false } = {}) {
  if (pendingFinishAt) {
    if (finishNow) showSessionEnd();
    return;
  }
  if (!sessionCards.length || isSessionEndVisible()) {
    return;
  }
  // Enter while the solved word is still shown: on to the next one.
  if (advanceNow) {
    advanceNow();
    return;
  }

  const card = sessionCards[sessionIndex];
  if (!isRenderableCard(card)) {
    void recoverPlayableSession("submit-invalid-card", sessionCards.length || SESSION_SIZE);
    return;
  }

  if (!normalizeAnswer(inputEl.value)) {
    // An empty Enter is not an attempt: a quick double-press after a correct
    // answer lands on the next, still-empty card, and a stray tap on the Enter
    // key badge should not cost the streak. Nudge the field instead.
    nudgeEmptyAnswer();
    return;
  }

  const target = getTargetValue(card);
  cancelAutoSubmit();
  const scoreAlreadyRecorded = scoredCardEvents.has(card);
  if (normalizeAnswer(inputEl.value) === normalizeAnswer(target)) {
    let countsTowardStreak = false;
    if (!scoreAlreadyRecorded) {
      scoredCardEvents.add(card);
      totalCharsTyped += countTypingUnits(target);
      totalAttempts += 1;
      if (!forceCorrection) {
        totalCorrect += 1;
        streak += 1;
        weakCardTracker.recordMastery(card);
        wordMemory.record(card, getTargetLanguage(), hintedCards.has(card) ? "helped" : "right");
        if (streak > bestStreak) {
          bestStreak = streak;
        }
        countsTowardStreak = true;
        countRightAnswer();
      }
    }
    buzz("right");
    const isHeard = roundExercise === "listen";
    mainCard.classList.toggle("is-heard", isHeard);
    if (isReadingAloud && !isHeard) speak(target, getTargetLanguage());
    // A clean answer on a running streak gets the full-spectrum burst; a
    // corrected answer still gets a (smaller) green confirmation.
    showFeedbackBurst("success", countsTowardStreak && streak >= 3);
    if (countsTowardStreak) {
      showCombo(streak, t, getEncouragement(streak));
    }
    inputEl.className = "correct";
    updateStats({ event: "correct" });
    saveCurrentCardState();
    cancelPendingCardAdvance();
    const completedCard = card;
    const isLastCard = sessionIndex === sessionCards.length - 1;
    if (isLastCard) {
      pendingFinishAt = Date.now();
      updateRoundTimer();
    }
    advanceNow = () => {
      window.clearTimeout(pendingAdvanceTimer);
      pendingAdvanceTimer = 0;
      advanceNow = null;
      if (sessionCards[sessionIndex] !== completedCard) {
        return;
      }

      if (sessionIndex >= sessionCards.length - 1) {
        showSessionEnd();
      } else {
        navigateToCardIndex(sessionIndex + 1);
      }
    };
    pendingAdvanceTimer = window.setTimeout(advanceNow, isLastCard ? 5000 : isHeard ? HEARD_DELAY_MS : 140);
    return;
  }

  showFeedbackBurst("error", false);
  inputEl.className = "wrong";
  recordMistake(card);
}

function recordMistake(card) {
  if (!scoredCardEvents.has(card)) {
    scoredCardEvents.add(card);
    missedCards.add(card);
    totalAttempts += 1;
    streak = 0;
    weakCardTracker.recordMistake(card, 2);
    wordMemory.record(card, getTargetLanguage(), "wrong");
  }
  buzz("wrong");
  forceCorrection = true;
  updateStats({ event: "error" });
}

// The clock runs only while the game can be played: not in another tab or on
// another page, not behind the tutorial or the progress sheet.
function isClockHeld() {
  return document.hidden || document.body.dataset.page !== "typing" || progressSheet.isOpen() || Boolean(firstRunTour?.isOpen());
}

function syncClock() {
  if (!roundTimerInterval || pendingFinishAt) return;
  const isHeld = isClockHeld();
  if (isHeld === Boolean(clockHeldAt)) return;
  if (isHeld) {
    clockHeldAt = Date.now();
    return;
  }
  const held = Date.now() - clockHeldAt;
  clockHeldAt = 0;
  sessionStart += held;
  currentCardShownAt += held;
  updateRoundTimer();
}

const clockTime = () => pendingFinishAt || clockHeldAt || Date.now();

function updateRoundTimer() {
  if (!roundTimerEl || !roundTimerStarted) {
    return;
  }
  renderLiveWpm();
  const elapsedMs = Math.max(0, clockTime() - sessionStart);
  if (roundExercise !== "blitz") {
    setRoundTimerText(formatRoundTime(Math.floor(elapsedMs / 1000)));
    return;
  }
  const seconds = blitzSecondsLeft(elapsedMs);
  setRoundTimerText(formatRoundTime(seconds));
  document.getElementById("remainingVal").textContent = `${seconds} s`;
  renderRoundProgress();
  // Stopping the clock renders it once more; only a running one ends the round.
  if (!seconds && roundTimerInterval) showSessionEnd();
}

function getRoundTimerValueEl() {
  if (!roundTimerEl) {
    return null;
  }

  let valueEl = roundTimerEl.querySelector(".round-timer-value");
  if (!valueEl) {
    valueEl = document.createElement("span");
    valueEl.className = "round-timer-value";
    valueEl.textContent = roundTimerEl.textContent || formatRoundTime(0);
    roundTimerEl.textContent = "";
    roundTimerEl.appendChild(valueEl);
  }
  return valueEl;
}

function setRoundTimerText(text) {
  const valueEl = getRoundTimerValueEl();
  if (valueEl) {
    valueEl.textContent = text;
  }
}

function getSessionTypingElapsedMs(referenceTime = clockTime()) {
  return roundTimerStarted
    ? Math.max(0, (pendingFinishAt || clockHeldAt || referenceTime) - sessionStart)
    : 0;
}

function getSessionTypingMetrics(referenceTime = clockTime()) {
  return calculateWpmMetrics({
    typedUnits: totalTypingUnits,
    acceptedUnits: totalCharsTyped,
    elapsedMs: getSessionTypingElapsedMs(referenceTime),
  });
}

function startRoundTimer() {
  if (roundTimerStarted) {
    return;
  }
  roundTimerStarted = true;
  sessionStart = Date.now();
  clockHeldAt = 0;
  if (roundTimerInterval) {
    window.clearInterval(roundTimerInterval);
  }
  updateRoundTimer();
  roundTimerInterval = window.setInterval(updateRoundTimer, roundExercise === "blitz" ? 200 : 1000);
}

function stopRoundTimer() {
  if (roundTimerInterval) {
    window.clearInterval(roundTimerInterval);
    roundTimerInterval = 0;
  }
  updateRoundTimer();
}

const blitzSeconds = () => blitzSecondsLeft(0);

function renderRoundProgress({ reset = false, empty = false } = {}) {
  renderRoundProgressBar({
    sessionCards,
    scoredCardEvents,
    // In a Blitz round the bar is the minute.
    timed: roundExercise === "blitz" && !empty
      ? { completed: blitzSeconds() - blitzSecondsLeft(getSessionTypingElapsedMs()), total: blitzSeconds() }
      : null,
    translate: t,
    reset,
    empty,
  });
}

function resetSessionProgress(as = currentExercise()) {
  sessionIndex = 0;
  streak = 0;
  bestStreak = 0;
  totalCorrect = 0;
  totalAttempts = 0;
  skippedCount = 0;
  sessionSkipsUsed = 0;
  totalCharsTyped = 0;
  totalTypingUnits = 0;
  currentCardShownAt = 0;
  sessionStart = 0;
  clockHeldAt = 0;
  roundTimerStarted = false;
  roundExercise = as;
  mainCard.dataset.exercise = roundExercise;
  hintedCards = new WeakSet();
  if (roundTimerInterval) window.clearInterval(roundTimerInterval);
  roundTimerInterval = 0;
  setRoundTimerText(formatRoundTime(roundExercise === "blitz" ? blitzSeconds() : 0));
  sessionSkipCounts = new WeakMap();
  sessionSkippedCards = new WeakSet();
  cardStateByCard = new WeakMap();
  cancelPendingCardAdvance();
  cancelAutoSubmit();
  scoredCardEvents = new WeakSet();
  missedCards = new Set();
  renderRoundProgress({ reset: true });
}

function clearSessionUi() {
  setGameSurfaceMode(false);
  mainCard.classList.remove("is-heard");
  inputEl.value = "";
  inputEl.className = "";
  previousTypedValue = "";
  answerGuideController.clearCompleteHit();
  forceCorrection = false;
  renderCardBadge(null);
  updateSearchLinks(null);
  answerGuideController.buildWordGrid("", "");
  updateSkipCardButtonState();
}

async function loadCriticalCardsWithRetry() {
  if (allCards.length) {
    return allCards;
  }

  await new Promise((resolve) => window.setTimeout(resolve, 120));
  const retriedBundledCards = await fetchJson("cards.json", []);
  bundledCards = Array.isArray(retriedBundledCards)
    ? retriedBundledCards.map(sanitizeCard).filter(Boolean)
    : [];
  allCards = mergeCards(bundledCards, persistentCards, sessionOnlyCards);
  cardDuplicateIndex.rebuild(allCards);
  categoryPanelController.buildTopicPanel();
  return allCards;
}

async function recoverPlayableSession(reason = "unknown", requestedSize = SESSION_SIZE) {
  void reason;
  const recoveryNonce = ++sessionRecoveryNonce;
  const nextSessionSize = resolveSessionSize(requestedSize, sessionCards.length || SESSION_SIZE);
  clearSessionUi();
  renderRoundProgress({ reset: true, empty: true });

  const currentCard = sessionCards[sessionIndex];
  if (isRenderableCard(currentCard)) {
    loadCard({ allowRecovery: false });
    return true;
  }

  const rebuildSessionFromCards = (cards) => {
    const renderablePool = getRenderablePool(cards);
    if (!renderablePool.length) {
      return false;
    }

    beginRound(dealFrom(renderablePool, nextSessionSize), { allowRecovery: false });
    return true;
  };

  if (rebuildSessionFromCards(getPool())) {
    return true;
  }

  if (wordSource === "mine") {
    wordSource = "topics";
    categoryPanelController.buildTopicPanel();
    if (rebuildSessionFromCards(getPool())) {
      return true;
    }
  }

  if (selectedTopics !== null) {
    selectedTopics = null;
    categoryPanelController.buildTopicPanel();
    if (rebuildSessionFromCards(getPool())) {
      return true;
    }
  }

  if (selectedSubcategories !== null) {
    selectedSubcategories = new Set(DEFAULT_SUBCATEGORIES);
    categoryPanelController.buildTopicPanel();
    if (rebuildSessionFromCards(getPool())) {
      return true;
    }
  }

  await loadCriticalCardsWithRetry();
  if (recoveryNonce !== sessionRecoveryNonce) {
    return false;
  }

  if (rebuildSessionFromCards(getPool())) {
    return true;
  }

  beginRound([EMERGENCY_FALLBACK_CARD], { allowRecovery: false });
  return false;
}

async function startSession(size) {
  window.dispatchEvent(new window.Event("germancro:session-start"));
  const renderablePool = getRenderablePool(getPool());
  const count = resolveSessionSize(size);

  if (renderablePool.length) {
    beginRound(dealFrom(renderablePool, count));
  } else {
    await recoverPlayableSession("start-session", count);
  }

  animateStatsOnStart();

  scrollToActivity("typing");
}

const practiseMissedBtnEl = document.getElementById("practiseMissedBtn");

function renderReview() {
  const [first, second] = getPromptLanguages();
  // A word that came round twice is listed once, and as missed if it ever was.
  const cards = uniqueWords([...missedCards, ...sessionCards]).filter((card) => isRenderableCard(card));
  renderRoundReview(document.getElementById("roundReview"), {
    cards,
    missed: missedCards,
    language: getTargetLanguage(),
    languages: [first, second],
    getValue: getCardValue,
    canSpeak: canSpeak(getTargetLanguage()),
    speak: (word) => speakWord(word),
    isSaved: savedWords.has,
    toggleSaved,
    translate: t,
  });
  const missedCount = cards.filter((card) => missedCards.has(card)).length;
  practiseMissedBtnEl.hidden = !missedCount;
  practiseMissedBtnEl.textContent = t("messages.review.practise", { count: missedCount });
}

// The missed words again, as a round of their own.
practiseMissedBtnEl.addEventListener("click", () => {
  // Without the clock: these are to be learned, not raced.
  startRoundOf(shuffle(uniqueWords([...missedCards].filter((card) => isRenderableCard(card)))),
    currentExercise() === "blitz" ? { as: "translate" } : {});
});

function loadCard(options = {}) {
  const { focusInput = true, allowRecovery = true, restoreState = null } = options;
  const card = sessionCards[sessionIndex];
  if (!isRenderableCard(card)) {
    if (allowRecovery) {
      void recoverPlayableSession("load-card", sessionCards.length || SESSION_SIZE);
    }
    return;
  }

  clearSessionUi();
  currentCardShownAt = Date.now();
  renderPrompt(card);
  renderRoundProgress();

  renderCardBadge(card);
  updateSkipCardButtonState();

  mainCard.classList.add("active");
  const savedState = restoreState || getSavedCardState(card);
  const restoredTypedValue = savedState?.typedValue || "";
  inputEl.value = restoredTypedValue;
  previousTypedValue = savedState?.previousTypedValue || restoredTypedValue;
  forceCorrection = Boolean(savedState?.forceCorrection);
  answerGuideController.buildWordGrid(getTargetValue(card), restoredTypedValue);
  updateSearchLinks(card);
  renderStar();
  // A browser speaks only after the first tap or key; until then the large
  // button is the way to hear the word.
  if (roundExercise === "listen" && !restoredTypedValue && document.body.dataset.page === "typing" &&
    !onboardingPending && !firstRunTour?.isOpen() && window.navigator.userActivation?.hasBeenActive !== false) {
    speakCard();
  }

  if (focusInput && !isAnswerFocusBlocked()) {
    focusAnswerInputWithoutScroll();
  }
}

// Live WPM is refreshed on every round-timer tick (and on stat updates) so the
// number moves while the player types, not only after an answer is submitted.
function renderLiveWpm() {
  const wpmEl = document.getElementById("wpmVal");
  const typingMetrics = getSessionTypingMetrics();
  const wpm = typingMetrics.displayedWpm === null
    ? null
    : Math.round(typingMetrics.displayedWpm * 10) / 10;
  if (wpmEl) {
    const wpmText = formatWpm(wpm);
    const grossText = formatWpm(typingMetrics.grossWpm);
    const acceptedText = formatWpm(typingMetrics.acceptedWpm);
    const stat = wpmEl.closest(".stat");
    wpmEl.textContent = wpmText;
    stat?.style.setProperty("--wpm-level", `${Math.round(typingMetrics.level * 100)}%`);
    stat?.setAttribute("aria-label", `${wpmText} WPM`);
    stat?.setAttribute("title", `Live WPM: ${wpmText} · Gross: ${grossText} · Correct: ${acceptedText}`);
  }
  return wpm;
}

function updateStats({ event = "update" } = {}) {
  renderRoundProgress();
  const streakEl = document.getElementById("streakNum");
  const correctEl = document.getElementById("correctVal");
  const remainingEl = document.getElementById("remainingVal");
  const accuracyEl = document.getElementById("accuracyVal");
  const wpmEl = document.getElementById("wpmVal");

  const nextSnapshot = {
    streak,
    correct: totalCorrect,
    remaining: sessionCards.length ? sessionCards.length - sessionIndex : null,
    accuracy: totalAttempts ? Math.round((totalCorrect / totalAttempts) * 100) : null,
    wpm: null,
  };

  if (streakEl) {
    streakEl.textContent = streak;
    const streakStat = streakEl.closest(".stat");
    const fireStep = Math.min(Math.max(streak, 0), 10);
    const fireScale = fireStep === 0
      ? 0
      : 0.26 + (Math.sqrt(fireStep / 10) * 1.04);
    streakStat?.classList.toggle("is-burning", fireStep > 0);
    streakStat?.style.setProperty("--streak-fire-scale", fireScale.toFixed(3));
    streakStat?.style.setProperty("--streak-fire-opacity", fireStep === 0 ? "0" : Math.min(1, 0.25 + fireStep * 0.1).toFixed(2));
    streakStat?.style.setProperty("--streak-fire-gap", fireStep === 0 ? "0px" : "4px");
  }
  if (!streakEl) {
    document.querySelector(".stat-streak")?.style.setProperty("--streak-fire-scale", "0");
  }
  if (correctEl) {
    correctEl.textContent = totalCorrect;
  }
  if (remainingEl) {
    if (roundExercise === "blitz") nextSnapshot.remaining = `${blitzSecondsLeft(getSessionTypingElapsedMs())} s`;
    remainingEl.textContent = nextSnapshot.remaining !== null ? String(nextSnapshot.remaining) : "—";
  }

  if (accuracyEl) {
    accuracyEl.textContent = nextSnapshot.accuracy !== null ? `${nextSnapshot.accuracy}%` : "—";
  }

  nextSnapshot.wpm = renderLiveWpm();

  const previous = previousStatsSnapshot;
  previousStatsSnapshot = nextSnapshot;
  if (!previous || prefersReducedEffects()) {
    return;
  }

  const statFor = (element) => element?.closest(".stat");
  const streakStat = statFor(streakEl);
  const remainingStat = statFor(remainingEl);
  const accuracyStat = statFor(accuracyEl);
  const wpmStat = statFor(wpmEl);

  if (nextSnapshot.streak !== previous.streak) {
    replayStatsClass(streakStat, nextSnapshot.streak > previous.streak ? "is-rise" : "is-drop");
  }
  if (nextSnapshot.remaining !== previous.remaining && roundExercise !== "blitz") {
    replayStatsClass(remainingStat, "is-count-change");
  }
  if (nextSnapshot.accuracy !== previous.accuracy && nextSnapshot.accuracy !== null) {
    replayStatsClass(accuracyStat, nextSnapshot.accuracy > (previous.accuracy ?? -1) ? "is-improving" : "is-declining");
  }
  if (nextSnapshot.wpm !== previous.wpm && nextSnapshot.wpm !== null) {
    replayStatsClass(wpmStat, nextSnapshot.wpm > (previous.wpm ?? -1) ? "is-rise" : "is-count-change");
  }

  const eventClass = event === "correct" ? "is-event-success" : event === "error" ? "is-event-error" : event === "skip" ? "is-event-skip" : null;
  if (eventClass) {
    replayStatsClass(statsBarEl, eventClass, 880);
  }
}

function initFirstRunTour() {
  let restoreSessionEndAfterReplay = false;

  if (mainCard && onboardingDialogEl?.parentElement !== mainCard) {
    mainCard.prepend(onboardingDialogEl);
  }

  firstRunTour = createFirstRunTour({
    dialog: onboardingDialogEl,
    alwaysShow: true,
    translate: t,
    getLearningMode: getTargetLanguage,
    setLearningMode: switchLearningMode,
    focusAnswer: () => {
      if (canConvenienceFocusAnswerInput()) {
        focusAnswerInputWithoutScroll();
      }
    },
    onOpen: ({ replay }) => {
      restoreSessionEndAfterReplay = Boolean(replay && isSessionEndVisible());
      if (restoreSessionEndAfterReplay) {
        setGameSurfaceMode(false);
      }
      onboardingPending = false;
      gameArea?.setAttribute("inert", "");
      sessionEndEl?.setAttribute("inert", "");
      setExternalLookupInert(true);
      installGuideController.maybeShow();
      // The tour counts as open only once this call is through.
      Promise.resolve().then(syncClock);
    },
    onClose: ({ reason }) => {
      onboardingPending = false;
      gameArea?.removeAttribute("inert");
      sessionEndEl?.removeAttribute("inert");
      setExternalLookupInert(false);
      syncClock();
      if (roundExercise === "listen" && document.body.dataset.page === "typing" && !inputEl.value) speakCard();
      if (restoreSessionEndAfterReplay) {
        setGameSurfaceMode(true);
        restoreSessionEndAfterReplay = false;
      }
      if (reason === "settings") {
        const settingsPanel = document.getElementById("catPanel");
        settingsPanel?.scrollIntoView({
          behavior: prefersReducedEffects() ? "instant" : "smooth",
          block: "start",
          inline: "nearest",
        });
        settingsPanel?.querySelector("button:not(:disabled), input:not(:disabled)")?.focus({ preventScroll: true });
      }
      updateStats();
      window.setTimeout(installGuideController.maybeShow, 0);
    },
  });

  onboardingPending = Boolean(firstRunTour?.shouldShow());
  tutorialReplayBtnEl?.addEventListener("click", () => {
    firstRunTour?.startTutorial();
  });
  // The reading page carries its own Tutorial button in both views (home and
  // article); delegation keeps working across the controller's re-renders.
  // The quiz carries the same control in its settings head.
  document.addEventListener("click", (event) => {
    if (!(event.target instanceof Element)) {
      return;
    }
    if (event.target.closest(".reading-tutorial-btn")) {
      firstRunTour?.startTutorial("reading");
    } else if (event.target.closest(".fq-tutorial-btn")) {
      firstRunTour?.startTutorial("quiz");
    }
  });
}

function getEncouragement(currentStreak) {
  const value = t(`messages.encouragement.${currentStreak}`);
  return value === `messages.encouragement.${currentStreak}` ? null : value;
}

// The best minute per language.
function describeBlitz() {
  const name = `blitzBest.${getTargetLanguage()}`;
  const best = prefs.get(name, 0, Number.isInteger);
  if (totalCorrect <= best) return best ? ["messages.exercise.best", { best }] : ["messages.session.emojiPractice"];
  prefs.set(name, totalCorrect);
  return ["messages.exercise.record", { best: totalCorrect }];
}

// Everything on the end screen that is written in the learner's language.
function renderSessionEndTexts() {
  if (!sessionEndTexts) return;
  document.getElementById("finalDetails").textContent = t("messages.session.finalDetails", sessionEndTexts.details);
  document.getElementById("finalEmoji").textContent = t(...sessionEndTexts.verdict);
  renderReview();
}

function showSessionEnd() {
  const finishedAt = clockTime();
  // Stopped first: the last word's reading time is not part of the round.
  stopRoundTimer();
  cancelPendingCardAdvance();
  cancelAutoSubmit();
  clockHeldAt = finishedAt;
  // Only the words that were reached in the minute belong to a Blitz round.
  if (roundExercise === "blitz") {
    sessionCards = sessionCards.filter((card) => scoredCardEvents.has(card));
    sessionIndex = Math.max(0, sessionCards.length - 1);
  }
  renderRoundProgress();
  setGameSurfaceMode(true);
  updateSkipCardButtonState();

  // Score with the same attempts the live ACC stat used: a card answered wrong
  // and then skipped is replaced in sessionCards, but its mistake still counts.
  const scoredAttempts = Math.max(totalAttempts, sessionCards.length, 1);
  const pct = Math.round((totalCorrect / scoredAttempts) * 100);
  celebrateSessionEnd({
    pct,
    scoreEl: document.getElementById("finalScore"),
    container: sessionEndEl,
  });

  const secs = roundTimerStarted
    ? Math.round((finishedAt - sessionStart) / 1000)
    : 0;
  if (finalTimeEl) {
    finalTimeEl.textContent = formatRoundTime(secs);
  }
  const typingMetrics = getSessionTypingMetrics(finishedAt);
  const wpm = typingMetrics.displayedWpm === null
    ? 0
    : Math.round(typingMetrics.displayedWpm * 10) / 10;
  const wpmText = formatWpm(wpm);
  if (finalCorrectEl) finalCorrectEl.textContent = `${totalCorrect}/${sessionCards.length}`;
  if (finalSkippedEl) finalSkippedEl.textContent = String(skippedCount);
  if (finalStreakEl) finalStreakEl.textContent = String(bestStreak);
  if (finalWpmEl) finalWpmEl.textContent = wpmText;
  sessionEndTexts = {
    details: { correct: totalCorrect, total: sessionCards.length, skipped: skippedCount, streak: bestStreak, wpm: wpmText, secs },
    verdict: roundExercise === "blitz" ? describeBlitz() :
      [`messages.session.emoji${pct === 100 ? "Perfect" : pct >= 80 ? "Strong" : pct >= 60 ? "Good" : "Practice"}`],
  };
  renderSessionEndTexts();

  // Move keyboard and screen-reader focus to the completed session instead of
  // leaving it on the now-hidden answer field.
  sessionEndEl?.focus({ preventScroll: true });
}

function triggerEnterTimeBurst() {
  showEnterTimeBurst({
    currentCardShownAt,
    getElapsedMs: getSessionTypingElapsedMs,
  });
}

const gameInputController = createGameInputController({
  canConvenienceFocusAnswerInput,
  isOnboardingBlocked: () => onboardingPending || firstRunTour?.isOpen() || progressSheet.isOpen(),
  getFirstRunTour: () => firstRunTour,
  getSessionCards: () => sessionCards,
  getSessionIndex: () => sessionIndex,
  getPendingFinishAt: () => pendingFinishAt,
  isRoundTimerStarted: () => roundTimerStarted,
  startRoundTimer,
  isSessionEnded: isSessionEndVisible,
  isRenderableCard,
  recoverPlayableSession,
  getTargetValue,
  getPreviousTypedValue: () => previousTypedValue,
  setPreviousTypedValue: (nextValue) => { previousTypedValue = nextValue; },
  addTypingUnits: (units) => { totalTypingUnits += units; },
  answerGuideController,
  scheduleAutoSubmit,
  cancelAutoSubmit,
  submitCurrentAnswer,
  showSessionEnd,
  skipCurrentCard,
  goBackToPreviousCard,
  switchLearningMode,
  cycleLearningMode,
  togglePromptOrder,
  onHint: () => hintedCards.add(sessionCards[sessionIndex]),
  toggleExtendedRoundSize: () => {
    extendedRoundSize = !extendedRoundSize;
    categoryPanelController.updateRoundSizeControl(getPool().length);
  },
  startSession,
  triggerEnterTimeBurst,
  setDifficulty: (nextDifficulty) => {
    difficulty = nextDifficulty;
    prefs.set("difficulty", nextDifficulty);
    redealFreshRound();
  },
  onRoundSizeChange: (size) => {
    prefs.set("roundSize", size);
    redealFreshRound(size);
  },
});

let visualEffects = null;

async function initApp() {
  updateSearchLinks(null);
  const roundSize = prefs.get("roundSize", SESSION_SIZE, Number.isInteger);
  if (sessionSizeSliderEl) sessionSizeSliderEl.value = String(Math.min(50, Math.max(5, roundSize)));
  document.querySelectorAll(".difficulty-panel button").forEach((button) => {
    button.classList.toggle("active", button.dataset.diff === difficulty);
  });
  syncSessionSizeLabel();
  learningMode = loadLearningMode();
  isPromptOrderSwapped = loadPromptOrderPreference();
  const [loadedLocales, baseCards, loadedPersistentCards, currentCapabilities] = await Promise.all([
    loadLocales(),
    fetchJson("cards.json", [], { tries: 3 }),
    fetchJson("cards.user.json", []),
    detectCapabilities(),
  ]);

  // Without its texts the site would show their names instead.
  if (!loadedLocales) throw new Error("The texts of the site could not be loaded");
  locales = loadedLocales;
  applyLearningTheme();
  renderStaticUi();
  visualEffects = initVisualEffects({
    button: document.getElementById("visualEffectsBtn"), getLanguage: getLocale,
  });
  categoryPanelController.initPreviewObserver();
  initFirstRunTour();
  installGuideController.init();
  gameInputController.initDifficultyControls();
  gameInputController.initInputEvents();
  initAnswerGuideResizeObserver();
  cardAuthoringController.init();
  capabilities = currentCapabilities;
  bundledCards = Array.isArray(baseCards)
    ? baseCards.map(sanitizeCard).filter(Boolean)
    : [];
  persistentCards = Array.isArray(loadedPersistentCards)
    ? loadedPersistentCards.map(sanitizeCard).filter(Boolean)
    : [];
  sessionOnlyCards = capabilities.persistentSave ? [] : loadSessionAuthoringCards();
  allCards = mergeCards(bundledCards, persistentCards, sessionOnlyCards);
  cardDuplicateIndex.rebuild(allCards);

  cardAuthoringController.renderMode();
  // Opened on one of these pages: its code is part of the start.
  isStarted = true;
  await loadActivityPage(document.body.dataset.page);
  renderStaticUi();
  categoryPanelController.buildTopicPanel();
  categoryToggleController.init();
  hasBootstrappedApp = true;
  initPageScrollAssist({
    // The quiz places itself; a second snap after its own would fight it.
    shouldPause: () => onboardingPending || progressSheet.isOpen() || Boolean(onboardingDialogEl?.matches(":modal")) ||
      (document.body.dataset.page === "typing" && Boolean(firstRunTour?.isOpen())) ||
      document.body.classList.contains("is-keyboard-visible") ||
      document.body.dataset.page === "quiz",
  });
  initLanguageDockAutoHide(document.getElementById("languageDock"), {
    isEnabled: () => !document.querySelector(".page-dock") && document.body.classList.contains("layout-phone-portrait"),
  });
  initGuideTabGap(document.getElementById("answerGuide"));
  initStillWhileMoving({ sections: [document.querySelector("#heroStage > .site-title-row"), document.getElementById("mainCard")] });
  initSiteFooter(document.getElementById("siteFooter"));
  // iOS Safari only applies :active (the shared button press styles in
  // button-states.css) once the page listens for touches.
  document.addEventListener("touchstart", () => {}, { passive: true });
  await recoverPlayableSession("init-app", getRequestedSessionSize());
  if (onboardingPending) {
    firstRunTour?.open();
  }
}

// The countries and the reading page are half of the code, and nobody sees
// them during the first word. They are fetched right after the start, or
// before it when the site opens on one of them.
const activityPages = {
  quiz: {
    panel: factsPanelEl,
    fetch: () => import("../facts/controller.js?v=2026-12-26-touch2"),
    create: ({ createFactsController }) =>
      createFactsController({ t, getLocale, getLocaleBundle, getTargetLanguage, isPlaceKnown: places.has }),
  },
  reading: {
    panel: readingPanelEl,
    fetch: () => import("../reading/controller.js?v=2026-12-26-touch2"),
    create: ({ createReadingController }) => createReadingController({
      getLocale,
      getCards: () => allCards,
      savedWords: { has: savedWords.has, toggle: toggleSaved, label: starLabel },
    }),
  },
};
let isStarted = false;

async function loadActivityPage(name) {
  const page = activityPages[name];
  if (!page) return null;
  if (page.controller) return page.controller;
  page.module ||= page.fetch().catch((error) => {
    // No connection just now: the next visit or the returning network asks again.
    console.warn(`GerManCro ${name} page unavailable`, error);
    page.module = null;
    return null;
  });
  showPageWait(page, "wait");
  const module = await page.module;
  // The texts and words have to be there before a page can be drawn.
  if (!isStarted) return null;
  if (!module) {
    showPageWait(page, "offline");
    return null;
  }
  if (!page.controller) {
    page.controller = page.create(module);
    page.controller.init();
    if (document.body.dataset.page === name) page.controller.render();
    else {
      hiddenRenders.set(name, () => page.controller.render());
      renderNextHidden();
    }
    markPageReady(name);
    showPageWait(page, "");
  }
  return page.controller;
}
// What an open page says until its code is there (progress.css draws it).
function showPageWait({ panel, controller }, state) {
  if (!panel || !isStarted) return;
  const isWaiting = Boolean(state) && !controller;
  panel.setAttribute("aria-busy", String(isWaiting));
  if (isWaiting) {
    panel.dataset.wait = state;
    panel.dataset.waitText = t(`messages.pages.${state}`);
  } else {
    delete panel.dataset.wait;
    delete panel.dataset.waitText;
  }
}
Object.entries(activityPages).forEach(([name, { panel }]) => {
  panel?.addEventListener("click", async () => {
    if (panel.dataset.wait !== "offline" || await loadActivityPage(name)) return;
    // Still nothing although the site answers: a newer version is online and
    // this page's files are gone. Only loading the new one helps.
    const answer = await fetch("./", { method: "HEAD", cache: "no-store" }).catch(() => null);
    if (answer?.ok) window.location.reload();
  });
});
const loadAllActivityPages = () => Promise.all(Object.keys(activityPages).map(loadActivityPage));
window.addEventListener("online", () => { if (isStarted) void loadAllActivityPages(); });
void loadActivityPage(document.body.dataset.page || window.location.hash.slice(1));

const categoryToggleController = createCategoryToggleController({ translate: t });

window.startSession = startSession;
viewportController.init();
if ("serviceWorker" in navigator && window.location.protocol !== "file:") {
  navigator.serviceWorker.register("./sw.js", { scope: "./" }).catch((error) => {
    console.warn("GerManCro offline cache unavailable", error);
  });
}
initApp()
  .catch((error) => {
    console.error(error);
  })
  .finally(async () => {
    if (!hasBootstrappedApp) {
      document.getElementById("appLoaderRetry").hidden = false;
      return;
    }
    hideAppLoader();
    await loadAllActivityPages();
    navigator.serviceWorker?.ready.then(({ active }) => {
      active?.postMessage({ type: "keep", urls: performance.getEntriesByType("resource").map(({ name }) => name) });
    });
  });
