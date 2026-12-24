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
import { crossFade } from "../ui/cross-fade.js";
import { SLIDE_MS } from "../ui/nav-rail.js?v=2026-12-24-learn1";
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
import { createFactsController } from "../facts/controller.js?v=2026-12-24-learn1";
import { createReadingController } from "../reading/controller.js?v=2026-12-24-learn1";
import { createAnswerTray } from "../game/answer-tray.js";
import { createDailyProgress } from "../game/daily-progress.js";
import { renderRoundReview } from "../game/round-review.js";
import { easeCards, packOfTopics, topicsOfPack } from "../game/word-packs.js";
import { createPrefs } from "../core/prefs.js";
import { buzz } from "../ui/haptics.js";
import { canSpeak, onVoicesChanged, speak } from "../ui/speech.js";
import { createTodayStrip } from "../ui/today-strip.js";
import { TOPIC_OPTIONS, SUBCATEGORY_OPTIONS } from "../../shared/card-schema.js";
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
import { isExactTypedMatch } from "../game/answer-analysis.js";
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
} from "../layout/viewport-controller.js?v=2026-12-16-quiznext1";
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
import { renderGrammarReference } from "../grammar/reference-view.js?v=2026-12-24-learn1";
import { createFirstRunTour } from "../onboarding/first-run-tour.js?v=2026-12-17-pin3";
import { initPageScrollAssist } from "../ui/page-scroll-assist.js?v=2026-12-24-learn1";
import { scrollToActivity } from "../ui/activity-scroll.js?v=2026-12-24-learn1";
import { initLanguageDockAutoHide } from "../ui/dock-autohide.js";
import { initGuideTabGap } from "../ui/guide-tab-gap.js";
import { initStillWhileMoving } from "../ui/still-while-moving.js";
import { initSiteFooter } from "../ui/site-footer.js?v=2026-12-24-learn1";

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
let onboardingOpenedAt = 0;

document.addEventListener("visibilitychange", () => {
  document.body.classList.toggle("is-page-hidden", document.hidden);
}, { passive: true });

let grammarSliderControllers = [];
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
const todayStrip = createTodayStrip({
  root: document.getElementById("todayStrip"),
  translate: t,
  getLocaleTag: () => t("meta.htmlLang"),
});

function countRightAnswer() {
  const state = dailyProgress.add();
  todayStrip.render(state);
  if (state.reachedGoal) {
    buzz("goal");
    showToast(t("messages.today.goal"));
  }
}
window.addEventListener("germancro:right-answer", countRightAnswer);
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
  if (hasBootstrappedApp) renderListening();
});

function speakWord(word, button) {
  const utterance = speak(word, getTargetLanguage());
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

// ── Ready-made word packs ──────────────────────────────────────────────
const wordPacksEl = document.getElementById("wordPacks");

function renderWordPacks() {
  const active = packOfTopics(selectedTopics);
  wordPacksEl.setAttribute("aria-label", t("messages.packs.aria"));
  wordPacksEl.dataset.label = active === "everyday" ? t("messages.packs.everydayLong") : active === "job" ? t("messages.packs.job") : "";
  wordPacksEl.querySelectorAll("[data-pack]").forEach((button) => {
    button.setAttribute("aria-pressed", String(button.dataset.pack === active));
    button.querySelector(".word-pack-label").textContent = t(`messages.packs.${button.dataset.pack}`);
  });
}
wordPacksEl.addEventListener("click", (event) => {
  const pack = event.target.closest("[data-pack]")?.dataset.pack;
  if (!pack || pack === packOfTopics(selectedTopics)) return;
  buzz("tap");
  setTopics(topicsOfPack(pack));
  categoryPanelController.buildTopicPanel();
});

function setTopics(topics) {
  selectedTopics = topics;
  prefs.set("topics", savedList(topics));
  redealFreshRound();
}

function dealCards(pool, count) {
  return weakCardTracker.selectSessionCards(
    easeCards(pool, difficulty, count, (card) => getTargetValue(card).length), count);
}

// Settings belong to the next round. A round nobody has started yet is that
// round, so it follows at once; a running one is left alone.
function redealFreshRound(size = getRequestedSessionSize()) {
  if (!sessionCards.length || sessionIndex > 0 || roundTimerStarted || totalAttempts || skippedCount || isSessionEndVisible()) return;
  const pool = getRenderablePool(getPool());
  if (!pool.length) return;
  sessionCards = dealCards(pool, size);
  resetSessionProgress();
  updateStats();
  loadCard({ focusInput: false });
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
    grammarSliderControllers.forEach((controller) => controller?.rerender?.());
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
    if (hasBootstrappedApp) {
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
  const currentCard = sessionCards[sessionIndex];
  const candidates = getRenderablePool(getPool()).filter((card) => (
    card !== currentCard &&
    !sessionCards.includes(card) &&
    !sessionSkippedCards.has(card)
  ));
  return candidates.length ? shuffle(candidates)[0] : null;
}

function cancelPendingCardAdvance() {
  pendingFinishAt = 0;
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
    if (sessionCards[sessionIndex] === card && isExactTypedMatch(target, inputEl.value)) {
      submitCurrentAnswer();
    }
  }, answerMode === "tiles" ? TILES_SUBMIT_DELAY_MS : AUTO_SUBMIT_DELAY_MS);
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
  grammarSliderControllers.forEach((controller) => controller?.destroy?.());
  grammarGridEl.replaceChildren();
  grammarSliderControllers = renderGrammarReference(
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
  todayStrip.render(dailyProgress.snapshot());
}

// A new language redraws the open page at once. The two hidden ones follow
// when the browser is idle, or right before they are opened.
const hiddenRenders = new Map();
function renderActivities() {
  const open = document.body.dataset.page;
  Object.entries({ quiz: factsController, reading: readingController }).forEach(([page, controller]) => {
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
new window.MutationObserver(() => renderHidden(document.body.dataset.page))
  .observe(document.body, { attributes: true, attributeFilter: ["data-page"] });

function switchLearningMode(nextLanguage) {
  if (!LANGUAGE_SEQUENCE.includes(nextLanguage)) return;
  // The latest tap counts, also when it returns to the language still shown.
  window.clearTimeout(pendingLanguageSwitchTimer);
  const languageSwitchToken = ++pendingLanguageSwitchToken;
  if (nextLanguage === getTargetLanguage()) return;

  cancelPendingCardAdvance();
  // The flag in the rail arrives first; building the new page would stop it.
  pendingLanguageSwitchTimer = window.setTimeout(() => crossFade(async () => {
    if (languageSwitchToken !== pendingLanguageSwitchToken) return;
    saveCurrentCardState();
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
    if (isRenderableCard(sessionCards[sessionIndex], nextLanguage)) {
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
  return fetchJson("locales.json?v=2026-12-24-learn1", null);
}

function getPool() {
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
  if (!sessionCards.length) {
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
        if (streak > bestStreak) {
          bestStreak = streak;
        }
        countsTowardStreak = true;
        countRightAnswer();
      }
    }
    buzz("right");
    if (isReadingAloud) speak(target, getTargetLanguage());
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
    pendingAdvanceTimer = window.setTimeout(() => {
      pendingAdvanceTimer = 0;
      if (sessionCards[sessionIndex] !== completedCard) {
        return;
      }

      if (sessionIndex >= sessionCards.length - 1) {
        showSessionEnd();
      } else {
        navigateToCardIndex(sessionIndex + 1);
      }
    }, isLastCard ? 5000 : 140);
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
  }
  buzz("wrong");
  forceCorrection = true;
  updateStats({ event: "error" });
}

function updateRoundTimer() {
  if (sessionStart) {
    renderLiveWpm();
  }
  if (!roundTimerEl || !sessionStart) {
    return;
  }
  const elapsedSeconds = Math.max(0, Math.floor(((pendingFinishAt || Date.now()) - sessionStart) / 1000));
  setRoundTimerText(formatRoundTime(elapsedSeconds));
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

function getSessionTypingElapsedMs(referenceTime = Date.now()) {
  return roundTimerStarted && sessionStart
    ? Math.max(0, (pendingFinishAt || referenceTime) - sessionStart)
    : 0;
}

function getSessionTypingMetrics(referenceTime = Date.now()) {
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
  if (roundTimerInterval) {
    window.clearInterval(roundTimerInterval);
  }
  updateRoundTimer();
  roundTimerInterval = window.setInterval(updateRoundTimer, 1000);
}

function stopRoundTimer() {
  if (roundTimerInterval) {
    window.clearInterval(roundTimerInterval);
    roundTimerInterval = 0;
  }
  updateRoundTimer();
}

function renderRoundProgress({ reset = false, empty = false } = {}) {
  renderRoundProgressBar({
    sessionCards,
    scoredCardEvents,
    translate: t,
    reset,
    empty,
  });
}

function resetSessionProgress() {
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
  roundTimerStarted = false;
  setRoundTimerText(formatRoundTime(0));
  sessionSkipCounts = new WeakMap();
  sessionSkippedCards = new WeakSet();
  cardStateByCard = new WeakMap();
  cancelPendingCardAdvance();
  scoredCardEvents = new WeakSet();
  missedCards = new Set();
  renderRoundProgress({ reset: true });
}

function clearSessionUi() {
  setGameSurfaceMode(false);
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

    sessionCards = dealCards(renderablePool, nextSessionSize);
    resetSessionProgress();
    updateStats();
    loadCard({ allowRecovery: false });
    return true;
  };

  if (rebuildSessionFromCards(getPool())) {
    return true;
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

  sessionCards = [EMERGENCY_FALLBACK_CARD];
  resetSessionProgress();
  updateStats();
  loadCard({ allowRecovery: false });
  return false;
}

async function startSession(size) {
  window.dispatchEvent(new window.Event("germancro:session-start"));
  const renderablePool = getRenderablePool(getPool());
  const count = resolveSessionSize(size);

  if (renderablePool.length) {
    sessionCards = dealCards(renderablePool, count);
    resetSessionProgress();
    updateStats();
    loadCard();
  } else {
    await recoverPlayableSession("start-session", count);
  }

  animateStatsOnStart();

  scrollToActivity("typing");
}

const practiseMissedBtnEl = document.getElementById("practiseMissedBtn");

function renderReview() {
  const [first, second] = getPromptLanguages();
  const cards = [...missedCards].filter((card) => !sessionCards.includes(card)).concat(sessionCards)
    .filter((card) => isRenderableCard(card));
  renderRoundReview(document.getElementById("roundReview"), {
    cards,
    missed: missedCards,
    language: getTargetLanguage(),
    languages: [first, second],
    getValue: getCardValue,
    canSpeak: canSpeak(getTargetLanguage()),
    speak: (word) => speakWord(word),
    translate: t,
  });
  practiseMissedBtnEl.hidden = !missedCards.size;
  practiseMissedBtnEl.textContent = t("messages.review.practise", { count: missedCards.size });
}

// The missed words again, as a round of their own.
practiseMissedBtnEl.addEventListener("click", () => {
  const cards = [...missedCards].filter((card) => isRenderableCard(card));
  if (!cards.length) return;
  window.dispatchEvent(new window.Event("germancro:session-start"));
  sessionCards = shuffle(cards);
  resetSessionProgress();
  updateStats();
  loadCard();
  animateStatsOnStart();
  scrollToActivity("typing");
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
  if (nextSnapshot.remaining !== previous.remaining) {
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
      onboardingOpenedAt = Date.now();
      gameArea?.setAttribute("inert", "");
      sessionEndEl?.setAttribute("inert", "");
      setExternalLookupInert(true);
      installGuideController.maybeShow();
    },
    onClose: ({ replay, reason }) => {
      const onboardingDuration = onboardingOpenedAt
        ? Math.max(0, Date.now() - onboardingOpenedAt)
        : 0;
      onboardingOpenedAt = 0;
      onboardingPending = false;
      gameArea?.removeAttribute("inert");
      sessionEndEl?.removeAttribute("inert");
      setExternalLookupInert(false);
      if (replay) {
        sessionStart += onboardingDuration;
      } else {
        sessionStart = Date.now();
      }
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

function showSessionEnd() {
  const finishedAt = pendingFinishAt || Date.now();
  cancelPendingCardAdvance();
  cancelAutoSubmit();
  stopRoundTimer();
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

  const secs = roundTimerStarted && sessionStart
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
  renderReview();
  document.getElementById("finalDetails").textContent =
    t("messages.session.finalDetails", {
      correct: totalCorrect,
      total: sessionCards.length,
      skipped: skippedCount,
      streak: bestStreak,
      wpm: wpmText,
      secs,
    });
  document.getElementById("finalEmoji").textContent =
    pct === 100 ? t("messages.session.emojiPerfect") :
    pct >= 80 ? t("messages.session.emojiStrong") :
    pct >= 60 ? t("messages.session.emojiGood") :
    t("messages.session.emojiPractice");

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
  isOnboardingBlocked: () => onboardingPending || firstRunTour?.isOpen(),
  getFirstRunTour: () => firstRunTour,
  getSessionCards: () => sessionCards,
  getSessionIndex: () => sessionIndex,
  getPendingFinishAt: () => pendingFinishAt,
  isRoundTimerStarted: () => roundTimerStarted,
  startRoundTimer,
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
    fetchJson("cards.json", []),
    fetchJson("cards.user.json", []),
    detectCapabilities(),
  ]);

  locales = loadedLocales || {};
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
  factsController.init();
  readingController.init();
  renderStaticUi();
  categoryPanelController.buildTopicPanel();
  categoryToggleController.init();
  hasBootstrappedApp = true;
  initPageScrollAssist({
    // The quiz places itself; a second snap after its own would fight it.
    shouldPause: () => onboardingPending || Boolean(onboardingDialogEl?.matches(":modal")) ||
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

const factsController = createFactsController({ t, getLocale, getLocaleBundle, getTargetLanguage });
const readingController = createReadingController({ getLocale, getCards: () => allCards });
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
  .finally(() => {
    hideAppLoader();
  });
