export const ONBOARDING_STORAGE_KEY = "germancro.onboarding.v2";

export const TOUR_STEPS = Object.freeze([
  Object.freeze({
    id: "prompts",
    targets: Object.freeze([
      '[data-onboarding-target="prompt-main"]',
      '[data-onboarding-target="prompt-secondary"]',
    ]),
    titleKey: "onboarding.steps.prompts.title",
    bodyKey: "onboarding.steps.prompts.body",
  }),
  Object.freeze({
    id: "input",
    targets: Object.freeze(['[data-onboarding-target="answer-input"]']),
    titleKey: "onboarding.steps.input.title",
    bodyKey: "onboarding.steps.input.body",
  }),
  Object.freeze({
    id: "feedback",
    targets: Object.freeze([
      '[data-onboarding-target="answer-guide"]',
      '[data-onboarding-target="answer-actions"]',
    ]),
    titleKey: "onboarding.steps.feedback.title",
    bodyKey: "onboarding.steps.feedback.body",
    showFeedbackKey: true,
  }),
  Object.freeze({
    id: "settings",
    targets: Object.freeze([
      '[data-onboarding-target="round-settings"]',
      '[data-onboarding-target="category-preview"]',
    ]),
    titleKey: "onboarding.steps.settings.title",
    bodyKey: "onboarding.steps.settings.body",
  }),
]);

// The reading tour adapts to the page: steps whose targets only exist in one
// view (search home, open article) are skipped silently, exactly like steps
// whose element is missing. A step can also carry a `when` predicate
// (context: { isPhone }) for situational limits.
export const READING_TOUR_STEPS = Object.freeze([
  Object.freeze({
    id: "reading-search",
    targets: Object.freeze(['[data-onboarding-target="reading-search"]']),
    titleKey: "onboarding.reading.steps.search.title",
    bodyKey: "onboarding.reading.steps.search.body",
  }),
  Object.freeze({
    id: "reading-results",
    targets: Object.freeze([
      '[data-onboarding-target="reading-results"]',
      '[data-onboarding-target="reading-ideas"]',
    ]),
    titleKey: "onboarding.reading.steps.results.title",
    bodyKey: "onboarding.reading.steps.results.body",
  }),
  Object.freeze({
    id: "reading-levels",
    targets: Object.freeze(['[data-onboarding-target="reading-levels"]']),
    titleKey: "onboarding.reading.steps.levels.title",
    bodyKey: "onboarding.reading.steps.levels.body",
  }),
  Object.freeze({
    id: "reading-sections",
    targets: Object.freeze(['[data-onboarding-target="reading-sections"]']),
    titleKey: "onboarding.reading.steps.sections.title",
    bodyKey: "onboarding.reading.steps.sections.body",
  }),
  Object.freeze({
    id: "reading-words",
    targets: Object.freeze(['[data-onboarding-target="reading-words"]']),
    titleKey: "onboarding.reading.steps.words.title",
    bodyKey: "onboarding.reading.steps.words.body",
  }),
  Object.freeze({
    id: "reading-grammar",
    targets: Object.freeze([
      '[data-onboarding-target="grammar-filters"]',
      '[data-onboarding-target="grammar-topics"]',
    ]),
    titleKey: "onboarding.reading.steps.grammar.title",
    bodyKey: "onboarding.reading.steps.grammar.body",
  }),
]);

// The quiz tour adapts the same way: the mode toggles, region switch and
// picker always exist, while the question card, reveal and settings only
// render in quiz mode — in compare or blind mode those steps drop out.
export const QUIZ_TOUR_STEPS = Object.freeze([
  Object.freeze({
    id: "quiz-modes",
    targets: Object.freeze(['[data-onboarding-target="quiz-modes"]']),
    titleKey: "onboarding.quiz.steps.modes.title",
    bodyKey: "onboarding.quiz.steps.modes.body",
  }),
  Object.freeze({
    id: "quiz-lists",
    targets: Object.freeze([
      '[data-onboarding-target="quiz-lists"]',
      '[data-onboarding-target="quiz-picker"]',
    ]),
    titleKey: "onboarding.quiz.steps.lists.title",
    bodyKey: "onboarding.quiz.steps.lists.body",
  }),
  Object.freeze({
    id: "quiz-question",
    targets: Object.freeze(['[data-onboarding-target="quiz-card"]']),
    titleKey: "onboarding.quiz.steps.question.title",
    bodyKey: "onboarding.quiz.steps.question.body",
  }),
  Object.freeze({
    id: "quiz-answer",
    targets: Object.freeze(['[data-onboarding-target="quiz-reveal"]']),
    titleKey: "onboarding.quiz.steps.answer.title",
    bodyKey: "onboarding.quiz.steps.answer.body",
  }),
  Object.freeze({
    id: "quiz-settings",
    targets: Object.freeze(['[data-onboarding-target="quiz-settings"]']),
    titleKey: "onboarding.quiz.steps.settings.title",
    bodyKey: "onboarding.quiz.steps.settings.body",
  }),
]);

// One guided tour per activity. "typing" is the original first-run tour;
// the others start straight from their page's Tutorial button.
export const ACTIVITY_TOURS = Object.freeze({
  typing: TOUR_STEPS,
  reading: READING_TOUR_STEPS,
  quiz: QUIZ_TOUR_STEPS,
});

export const WELCOME_COPY = Object.freeze({
  de: Object.freeze({
    body: "",
    languageLabel: "Welche Sprache m\u00f6chtest du \u00fcben?",
    // One word, like the settings panel's own START button.
    play: "START",
    click: "",
    press: "",
    tour: "Kurze Einf\u00fchrung",
    settings: "Runde anpassen",
  }),
  hr: Object.freeze({
    body: "",
    languageLabel: "Koji jezik \u017eeli\u0161 vje\u017ebati?",
    // One word, like the settings panel's own START button.
    play: "START",
    click: "",
    press: "",
    tour: "Kratki vodi\u010d",
    settings: "Prilagodi krug",
  }),
  en: Object.freeze({
    body: "",
    languageLabel: "Which language do you want to practise?",
    // One word, like the settings panel's own START button.
    play: "START",
    click: "",
    press: "",
    tour: "Quick tour",
    settings: "Customise round",
  }),
});

export function safelyReadSeenState(storage) {
  try {
    const value = storage?.getItem(ONBOARDING_STORAGE_KEY);
    if (!value) {
      return false;
    }
    const parsed = JSON.parse(value);
    return parsed?.seen === true;
  } catch {
    return false;
  }
}

export function safelyWriteSeenState(storage, completedTour) {
  try {
    storage?.setItem(ONBOARDING_STORAGE_KEY, JSON.stringify({
      seen: true,
      completedTour: Boolean(completedTour),
      dismissedAt: new Date().toISOString(),
    }));
  } catch {
    // Storage can be unavailable in private or restricted browsing contexts.
  }
}

export function resolveBrowserStorage(storage) {
  if (storage) {
    return storage;
  }
  try {
    return globalThis.localStorage;
  } catch {
    return null;
  }
}

export function getBrowserLanguagePreferences(preferredLanguages) {
  if (Array.isArray(preferredLanguages) || typeof preferredLanguages === "string") {
    return preferredLanguages;
  }
  try {
    if (Array.isArray(globalThis.navigator?.languages) && globalThis.navigator.languages.length) {
      return globalThis.navigator.languages;
    }
    return globalThis.navigator?.language ? [globalThis.navigator.language] : [];
  } catch {
    return [];
  }
}

export function setupPrimaryButtonContent(elements) {
  let summaryDescription = null;
  const primaryButtonIcon = elements.primaryButton ? document.createElement("span") : null;
  const primaryButtonLabel = elements.primaryButton ? document.createElement("span") : null;
  const primaryButtonCopy = elements.primaryButton ? document.createElement("span") : null;
  const primaryButtonHint = elements.primaryButton ? document.createElement("span") : null;

  if (primaryButtonIcon) {
    primaryButtonIcon.className = "onboarding-primary-icon";
    primaryButtonIcon.setAttribute("aria-hidden", "true");
  }
  if (primaryButtonLabel) {
    primaryButtonLabel.className = "onboarding-primary-label";
    primaryButtonCopy.className = "onboarding-primary-copy";
    primaryButtonHint.className = "onboarding-primary-hint";
    primaryButtonCopy.append(primaryButtonHint, primaryButtonLabel);
    elements.primaryButton.replaceChildren(primaryButtonIcon, primaryButtonCopy);
  }

  if (elements.primaryButton) {
    // The start button summarises the next round in three places:
    //   top edge    - full-width strip with the selected word classes (Wortarten)
    //   bottom edge - full-width strip with the selected topics (Kategorien)
    //   right side  - difficulty, with the number of rounds below it
    // No labels: the values speak for themselves, in the learning language.
    const createPart = (className) => {
      const part = document.createElement("span");
      part.className = className;
      part.setAttribute("aria-hidden", "true");
      return part;
    };
    const wordClassStrip = createPart("onboarding-primary-strip is-top");
    const topicStrip = createPart("onboarding-primary-strip is-bottom");
    const settingsSide = createPart("onboarding-primary-settings");
    const difficultyText = document.createElement("span");
    const roundText = document.createElement("span");
    difficultyText.className = "onboarding-primary-settings-difficulty";
    roundText.className = "onboarding-primary-settings-rounds";
    settingsSide.append(difficultyText, roundText);
    elements.primaryButton.append(wordClassStrip, topicStrip, settingsSide);
    // The visual summary is aria-hidden; screen readers get it as one sentence
    // through aria-describedby (wired up by the welcome step only).
    summaryDescription = document.createElement("span");
    summaryDescription.id = "onboardingPrimarySummary";
    summaryDescription.className = "visually-hidden";
    summaryDescription.hidden = true;
    elements.primaryButton.after(summaryDescription);

    let wordClasses = [];
    let topics = [];
    const createStripItem = (label, extraClass = "") => {
      const item = document.createElement("span");
      item.className = `onboarding-primary-strip-item${extraClass ? ` ${extraClass}` : ""}`;
      item.textContent = label;
      return item;
    };
    // Show as many items as fit on the strip's single line; the rest collapse
    // into a "+N" item. The row spreads its items evenly over the full width;
    // measure their real extent to detect overflow.
    const renderStrip = (strip, items) => {
      if (!items.length) {
        strip.replaceChildren(createStripItem("—"));
        return;
      }
      const style = window.getComputedStyle(strip);
      const available = strip.clientWidth - parseFloat(style.paddingLeft || "0") - parseFloat(style.paddingRight || "0");
      let shown = available > 0 ? items.length : Math.min(3, items.length);
      for (;;) {
        // "Alltag   Mobilität   Natur & Umwelt   +11", evenly spaced.
        const nodes = items.slice(0, shown).map((item) => createStripItem(item.label));
        if (shown < items.length) {
          nodes.push(createStripItem(`+${items.length - shown}`, "is-more"));
        }
        strip.replaceChildren(...nodes);
        const used = nodes[nodes.length - 1].getBoundingClientRect().right - nodes[0].getBoundingClientRect().left;
        if (available <= 0 || shown <= 1 || used <= available + 1) {
          return;
        }
        shown -= 1;
      }
    };
    const renderStrips = () => {
      renderStrip(wordClassStrip, wordClasses);
      renderStrip(topicStrip, topics);
    };
    // A round never has more cards than the current filters offer.
    const getRoundCount = () => {
      const requested = Number.parseInt(
        document.querySelector("#sliderLabel")?.textContent || document.querySelector("#sessionSizeSlider")?.value || "",
        10
      );
      const available = Number.parseInt(document.querySelector("#catCount")?.dataset.available || "", 10);
      if (!Number.isFinite(requested)) {
        return null;
      }
      return Number.isFinite(available) && available > 0 ? Math.min(requested, available) : requested;
    };

    // "10 rounds" / "10 Runden" / "10 krugova": plural forms come from the
    // locale bundle via data attributes on the settings panel's rounds label.
    const formatRounds = (count) => {
      const unitLabel = document.querySelector("#sliderUnitLabel");
      const value = Number.parseInt(count, 10);
      if (!unitLabel?.dataset.unitOther || !Number.isFinite(value)) {
        return count;
      }
      let category = "other";
      try {
        category = new Intl.PluralRules(unitLabel.dataset.locale || undefined).select(value);
      } catch {
        category = value === 1 ? "one" : "other";
      }
      const unit = unitLabel.dataset[`unit${category[0].toUpperCase()}${category.slice(1)}`] || unitLabel.dataset.unitOther;
      return `${value} ${unit}`;
    };

    const syncSettingsSummary = () => {
      const classButtons = Array.from(document.querySelectorAll("#subcategoryButtons button"));
      const classAllButton = classButtons.find((button) => button.dataset.subcategory === "all");
      const singleClassButtons = classButtons.filter((button) => button !== classAllButton);
      // "All" or every single class picked reads as the "All word classes" label.
      const allClassesButton = classAllButton?.classList.contains("active")
        || (singleClassButtons.length > 0 && singleClassButtons.every((button) => button.classList.contains("active")))
        ? classAllButton
        : null;
      const allClassesLabel = allClassesButton?.querySelector(".subcategory-btn-label")?.textContent?.trim() || "";
      wordClasses = allClassesLabel
        ? [{ label: allClassesLabel }]
        : classButtons
          .filter((button) => button.dataset.subcategory !== "all" && (allClassesButton || button.classList.contains("active")))
          .map((button) => ({ label: button.querySelector(".subcategory-btn-label")?.textContent?.trim() || "" }))
          .filter((item) => item.label);

      const topicButtons = Array.from(document.querySelectorAll("#catButtons .cat-btn[data-topic]"));
      const topicsAllButton = document.querySelector("#catButtons .cat-btn.mixed");
      // "All" or every single topic picked reads as the "All topics" label.
      const allTopicsButton = topicsAllButton?.classList.contains("active")
        || (topicButtons.length > 0 && topicButtons.every((button) => button.classList.contains("active")))
        ? topicsAllButton
        : null;
      const allTopicsLabel = document.getElementById("wordPacks")?.dataset.label || allTopicsButton?.querySelector(".cat-btn-label")?.textContent?.trim() || "";
      topics = allTopicsLabel
        ? [{ label: allTopicsLabel }]
        : topicButtons
          .filter((button) => allTopicsButton || button.classList.contains("active"))
          .map((button) => ({
            label: button.querySelector(".cat-btn-label")?.textContent?.trim() || "",
          }))
          .filter((item) => item.label);

      const activeDifficulty = document.querySelector(".difficulty-panel button.active");
      const roundCount = getRoundCount();
      difficultyText.textContent = activeDifficulty?.textContent?.trim() || "";
      roundText.textContent = roundCount === null ? "" : formatRounds(roundCount);
      summaryDescription.textContent = [
        [difficultyText.textContent, roundText.textContent].filter(Boolean).join(", "),
        wordClasses.map((item) => item.label).join(", "),
        topics.map((item) => item.label).join(", "),
      ].filter(Boolean).join(". ");
      renderStrips();
    };
    syncSettingsSummary();

    // Re-fit a strip whenever its own width changes - including when it goes
    // from hidden (0px on short screens or other dialog steps) to visible.
    if (typeof window.ResizeObserver === "function") {
      const lastWidths = new WeakMap();
      const stripObserver = new window.ResizeObserver((entries) => {
        for (const entry of entries) {
          const width = Math.round(entry.contentRect.width);
          if (lastWidths.get(entry.target) === width) {
            continue;
          }
          lastWidths.set(entry.target, width);
          renderStrip(entry.target, entry.target === wordClassStrip ? wordClasses : topics);
        }
      });
      stripObserver.observe(wordClassStrip);
      stripObserver.observe(topicStrip);
    }
    document.fonts?.ready?.then(renderStrips).catch(() => {});
    document.addEventListener("input", (event) => {
      if (event.target.matches?.("#sessionSizeSlider")) syncSettingsSummary();
    });
    if (typeof window.MutationObserver === "function") {
      // Selection changes (class toggles), relabelling on a language switch
      // (text), and programmatic slider/card-count updates all land here.
      let syncQueued = false;
      const observer = new window.MutationObserver(() => {
        if (syncQueued) {
          return;
        }
        syncQueued = true;
        Promise.resolve().then(() => {
          syncQueued = false;
          syncSettingsSummary();
        });
      });
      for (const selector of ["#subcategoryButtons", "#catButtons", ".difficulty-panel", "#sliderUnitLabel", "#sliderLabel", "#catCount"]) {
        const target = document.querySelector(selector);
        if (target) {
          observer.observe(target, {
            childList: true,
            subtree: true,
            characterData: true,
            attributes: true,
            attributeFilter: ["class", "data-unit-other", "data-available"],
          });
        }
      }
    }
  }
  return { primaryButtonLabel, primaryButtonHint, primaryButtonSummaryId: summaryDescription?.id || "" };
}

export function createOnboardingCopyRenderer(elements) {
  function renderLanguageLabel(label) {
    const labelText = String(label || "");
    if (elements.languageLabelText) {
      elements.languageLabelText.textContent = labelText;
    }
    if (!elements.languageLabelLetters) {
      if (elements.languageLabel) {
        elements.languageLabel.textContent = labelText;
      }
      return;
    }

    elements.languageLabelLetters.textContent = labelText;
  }

  function renderReplayNote(note) {
    if (!elements.replayNote) {
      return;
    }

    const noteText = String(note || "");
    const tokenPattern = /\[\[(lead|pink)\]\]([\s\S]*?)\[\[\/\1\]\]/g;
    const fragment = document.createDocumentFragment();
    let cursor = 0;
    let match;

    while ((match = tokenPattern.exec(noteText))) {
      if (match.index > cursor) {
        fragment.append(document.createTextNode(noteText.slice(cursor, match.index)));
      }
      const span = document.createElement("span");
      span.className = `onboarding-replay-note-${match[1]}`;
      span.textContent = match[2];
      fragment.append(span);
      cursor = tokenPattern.lastIndex;
    }

    if (cursor < noteText.length) {
      fragment.append(document.createTextNode(noteText.slice(cursor)));
    }
    elements.replayNote.replaceChildren(fragment);
  }

  return { renderLanguageLabel, renderReplayNote };
}
