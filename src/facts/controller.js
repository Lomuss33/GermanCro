import {
  factsBlindToggle,
  factsContentEl,
  factsCountryBtn,
  factsPanelEl,
  factsQuizToggle,
  factsStatesBtn,
  factsWorldBtn,
  statePickerEl,
  statePickerWrap,
} from "../ui/dom.js";
import { fetchJson } from "../core/http.js";
import { prefersReducedEffects } from "../ui/effects-preference.js";
import { createFactsTranslator, isNonEmptyFactValue } from "./localization.js";
import { createFactsViewRenderer, getStateFlagPath } from "./view-renderer.js";
import { createFactsComparisonRenderer } from "./compare-view.js";
import { createFactsPickBar } from "./pick-bar.js";
import { STATE_NAMES } from "./compare-geo.js";

// Narrow picker buttons wrap long single-word names. Browsers without a
// hyphenation dictionary would break them at any letter ("Niedersachse/n"),
// so offer a soft hyphen at the compound boundary instead. The button's
// aria-label keeps the plain name.
const PICKER_LABEL_BREAKS = new Map([
  ["Niedersachsen", "Nieder\u00ADsachsen"],
  ["Nordmazedonien", "Nord\u00ADmazedonien"],
]);

function addPickerLabelBreaks(label) {
  return PICKER_LABEL_BREAKS.get(label) || label;
}

// Shrink a picker label's font in half-pixel steps until it fits its
// button (long names next to a full-height flag on narrow phones).
function fitPickerLabel(label, minSize = 7) {
  if (!label) {
    return;
  }
  label.style.removeProperty("font-size");
  const box = label.closest("button");
  if (!box || !label.clientWidth) {
    return;
  }
  let size = Number.parseFloat(getComputedStyle(label).fontSize) || 10;
  const overflows = () => label.scrollWidth > label.clientWidth + 0.5 || label.scrollHeight > box.clientHeight + 0.5;
  while (overflows() && size > minSize) {
    size -= 0.5;
    label.style.fontSize = `${size}px`;
  }
}

// Panel modes from the header switches, remembered between visits.
// Quiz: comparisons ask before they show. Blind: names and other giveaways
// are hidden until tapped, so the flag and the facts are the clues.
const QUIZ_STORAGE_KEY = "germancro.factsCompareQuiz";
const BLIND_STORAGE_KEY = "germancro.factsBlind";
const QUIZ_BEST_STORAGE_KEY = "germancro.factsQuizBest";
const BLIND_TARGETS = [
  ".facts-view-name",
  ".facts-head-overview",
  ".facts-title-links",
  ".facts-card[data-blind]",
  ".facts-compare-name",
  ".facts-compare-capital",
  ".facts-compare-words td",
  ".facts-compare-portrait",
  ".facts-compare-board-city",
  ".facts-compare-scale-name",
  ".facts-compare-row[data-blind] .facts-compare-cell",
].join(", ");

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

function readNumber(key) {
  try {
    return Math.max(0, Number.parseInt(window.localStorage?.getItem(key) || "0", 10) || 0);
  } catch {
    return 0;
  }
}

function writeNumber(key, value) {
  try {
    window.localStorage?.setItem(key, String(value));
  } catch {
    // Private mode: the best streak lasts for this visit.
  }
}

function waitForIdleTurn() {
  return new Promise((resolve) => {
    if (typeof window.scheduler?.postTask === "function") {
      window.scheduler.postTask(resolve, { priority: "background" }).catch(resolve);
      return;
    }
    if (typeof window.requestIdleCallback === "function") {
      window.requestIdleCallback(() => resolve(), { timeout: 900 });
      return;
    }
    window.setTimeout(resolve, 16);
  });
}

export function createFactsController({ t, getLocale, getLocaleBundle, getTargetLanguage }) {
  let germanyFacts = null;
  let europeFacts = null;
  let worldFacts = null;

  let germanyLoadPromise = null;
  let europeLoadPromise = null;
  let worldLoadPromise = null;
  let factsLoadPromise = null;
  let factsLoaded = false;

  // The open list: "germany" (states), "europe" or "world".
  let factsMode = "germany";
  // Up to two picks, oldest first, from any of the lists: a German state
  // can be compared with a country anywhere. One pick shows its facts (when
  // its list is open); two are compared side by side. Tapping a pick again
  // removes it; a third pick replaces the older one.
  const factsPicks = [];
  let factsPickerHintEl = null;
  
  let factsQuizOn = readFlag(QUIZ_STORAGE_KEY);
  let factsBlindOn = readFlag(BLIND_STORAGE_KEY);

  let factsPickerRenderKey = "";
  const factsPickerButtons = new Map();

  const translator = createFactsTranslator({ t, getLocale, getLocaleBundle });
  const { getLocalizedCountryNameById } = translator;

  const comparisonRenderer = createFactsComparisonRenderer({
    t,
    getLocale,
    getLocaleBundle,
    translator,
    isQuizOn: () => factsQuizOn,
  });

  const pickBar = createFactsPickBar({ t, contentEl: factsContentEl, pickerWrap: statePickerWrap, prefersReducedEffects });

  const viewRenderer = createFactsViewRenderer({
    t,
    getLocale,
    translator,
    getGermanyAreaKm2: () => germanyFacts?.country?.area_km2,
  });

  function normalizeFactsCollection(raw) {
    if (!raw || typeof raw !== "object") {
      return null;
    }

    const country = raw.country && typeof raw.country === "object" ? raw.country : null;
    const states = Array.isArray(raw.states) ? raw.states.filter((state) => state && typeof state === "object") : [];

    if (!country || !isNonEmptyFactValue(country.name) || states.length === 0) {
      return null;
    }

    const validStates = states.filter((state) => isNonEmptyFactValue(state.id) && isNonEmptyFactValue(state.name));
    if (!validStates.length) {
      return null;
    }

    return {
      country,
      states: validStates,
    };
  }

  function normalizeEuropeFacts(raw) {
    if (!raw || typeof raw !== "object") {
      return null;
    }

    const union = raw.union && typeof raw.union === "object" ? raw.union : null;
    const countries = Array.isArray(raw.countries)
      ? raw.countries.filter((country) => country && typeof country === "object")
      : [];

    if (!union || !isNonEmptyFactValue(union.name) || !countries.length) {
      return null;
    }

    const validCountries = countries.filter((country) => isNonEmptyFactValue(country.id) && isNonEmptyFactValue(country.name));
    if (!validCountries.length) {
      return null;
    }

    return {
      union,
      countries: validCountries,
    };
  }

  function loadGermanyFacts() {
    if (!germanyLoadPromise) {
      germanyLoadPromise = fetchJson("germany-facts.json", null).then((raw) => {
        germanyFacts = normalizeFactsCollection(raw);
        return germanyFacts;
      });
    }
    return germanyLoadPromise;
  }

  function loadEuropeFacts() {
    if (!europeLoadPromise) {
      europeLoadPromise = fetchJson("europe-facts.json", null).then((raw) => {
        const normalized = normalizeEuropeFacts(raw);
        if (normalized) {
          normalized.union = {
            ...normalized.union,
            name: "EU",
            official_name: "Europaeische Union",
            largest_city: "Berlin",
            states_count: "27",
            currency: "EUR",
            language: "24",
          };
        }
        europeFacts = normalized;
        return europeFacts;
      });
    }
    return europeLoadPromise;
  }

  function loadWorldFacts() {
    if (!worldLoadPromise) {
      worldLoadPromise = fetchJson("world-facts.json", null).then((raw) => {
        const normalized = normalizeEuropeFacts(raw);
        if (normalized) {
          normalized.union = {
            ...normalized.union,
            name: "UN",
            official_name: "Vereinte Nationen",
            largest_city: "Jakarta (41.9m, 2025)",
            founded: "1945",
            member_states: "193",
            secretary_general: "Antonio Guterres",
          };
        }
        worldFacts = normalized;
        return worldFacts;
      });
    }
    return worldLoadPromise;
  }

  function updateFactsModeButtons() {
    factsCountryBtn.classList.toggle("active", factsMode === "germany");
    factsStatesBtn.classList.toggle("active", factsMode === "europe");
    factsWorldBtn.classList.toggle("active", factsMode === "world");
  }

  function updateStatePickerVisibility() {
    const showGermanyPicker = factsMode === "germany" && Boolean(germanyFacts);
    const showEuropePicker = factsMode === "europe" && Boolean(europeFacts);
    const showWorldPicker = factsMode === "world" && Boolean(worldFacts);
    statePickerWrap.classList.toggle("is-open", showGermanyPicker || showEuropePicker || showWorldPicker);
  }

  function getFactsPickerMode() {
    return factsMode === "world" || factsMode === "europe" ? factsMode : "germany";
  }

  function getFactsPickerItems() {
    const pickerMode = getFactsPickerMode();
    return pickerMode === "germany"
      ? (germanyFacts?.states || []).map((state) => ({
          id: state.id,
          label: STATE_NAMES[state.id]?.[getLocale()] || state.name,
          flagSrc: getStateFlagPath(state.id),
          ariaLabel: t("facts.picker.stateButton", { name: STATE_NAMES[state.id]?.[getLocale()] || state.name }),
          onClick: () => toggleFactsPick("germany", state.id),
        }))
      : pickerMode === "world"
      ? (worldFacts?.countries || []).map((country) => ({
          id: country.id,
          label: getLocalizedCountryNameById(country.id, country.name),
          flagSrc: country.flag_image || "",
          ariaLabel: t("facts.picker.countryButton", {
            name: getLocalizedCountryNameById(country.id, country.name),
          }),
          onClick: () => toggleFactsPick("world", country.id),
        }))
      : (europeFacts?.countries || []).map((country) => ({
          id: country.id,
          label: getLocalizedCountryNameById(country.id, country.name),
          flagSrc: country.flag_image || "",
          ariaLabel: t("facts.picker.countryButton", {
            name: getLocalizedCountryNameById(country.id, country.name),
          }),
          onClick: () => toggleFactsPick("europe", country.id),
        }));
  }

  function findPickIndex(list, id) {
    return factsPicks.findIndex((pick) => pick.list === list && pick.id === id);
  }

  function toggleFactsPick(list, id) {
    const index = findPickIndex(list, id);
    if (index >= 0) {
      factsPicks.splice(index, 1);
    } else {
      factsPicks.push({ list, id });
      if (factsPicks.length > 2) {
        factsPicks.shift();
      }
    }
    renderFactsSelection();
    // One pick stays put (the bar shows it, a second may follow); a full
    // pair goes straight to the comparison.
    if (factsPicks.length === 2) {
      scrollToFactsResult();
    }
  }

  function scrollToFactsResult() {
    requestAnimationFrame(() => {
      const target = factsQuizOn
        ? factsContentEl?.querySelector(".facts-compare-section.is-numbers") || factsContentEl
        : factsContentEl;
      const top = target?.getBoundingClientRect().top ?? 0;
      if (top > window.innerHeight * 0.3 || top < 0) {
        pickBar.scrollToElement(target);
      }
    });
  }

  function getListEntries(list) {
    if (list === "germany") {
      return germanyFacts?.states || [];
    }
    return (list === "world" ? worldFacts : europeFacts)?.countries || [];
  }

  function getPickEntry(pick) {
    return getListEntries(pick.list).find((entry) => entry.id === pick.id) || null;
  }

  function getPickLabel(pick, entry) {
    return pick.list === "germany"
      ? STATE_NAMES[entry.id]?.[getLocale()] || entry.name
      : getLocalizedCountryNameById(entry.id, entry.name);
  }

  function getPickFlag(pick, entry) {
    return pick.list === "germany" ? getStateFlagPath(entry.id) : entry.flag_image || "";
  }

  // Picks live in the sticky pick bar (any list, flag + name, tap removes).
  function updateFactsPickTray() {
    pickBar.render({
      hidden: factsBlindOn,
      quiz: factsQuizOn,
      picks: factsPicks
        .map((pick) => {
          const entry = getPickEntry(pick);
          return entry
            ? { label: getPickLabel(pick, entry), flag: getPickFlag(pick, entry), onRemove: () => toggleFactsPick(pick.list, pick.id) }
            : null;
        })
        .filter(Boolean),
    });
  }

  function updateFactsPickerHint(pickerMode) {
    if (!factsPickerHintEl && statePickerWrap) {
      factsPickerHintEl = document.createElement("p");
      factsPickerHintEl.className = "state-picker-hint";
      factsPickerHintEl.setAttribute("aria-live", "polite");
      statePickerWrap.prepend(factsPickerHintEl);
    }
    if (!factsPickerHintEl) {
      return;
    }
    const count = factsPicks.length;
    factsPickerHintEl.dataset.count = String(count);
    factsPickerHintEl.textContent = factsBlindOn && count < 2
      ? t("facts.modes.blindPick")
      : factsQuizOn && count < 2
        ? t("facts.modes.quizPick")
        : t(["facts.compare.hintNone", "facts.compare.hintOne", "facts.compare.hintTwo"][count]);
    updateFactsPickTray(pickerMode);
  }

  function updateFactsPickerSelection() {
    const pickerMode = getFactsPickerMode();
    const comparing = factsPicks.length === 2;
    factsPickerButtons.forEach((button, id) => {
      const pickIndex = findPickIndex(pickerMode, id);
      const isActive = pickIndex >= 0;
      button.classList.toggle("active", isActive);
      button.setAttribute("aria-pressed", String(isActive));
      if (isActive && comparing) {
        button.dataset.pick = String(pickIndex + 1);
      } else {
        delete button.dataset.pick;
      }
      if (isActive) {
        button.setAttribute("aria-current", "true");
      } else {
        button.removeAttribute("aria-current");
      }
    });
    statePickerEl.classList.toggle("is-comparing", comparing);
    updateFactsPickerHint(pickerMode);
  }

  function buildFactsPicker() {
    const pickerMode = getFactsPickerMode();
    const items = getFactsPickerItems();
    const pickerKey = `${pickerMode}|${getTargetLanguage()}|${items.map((item) => item.id).join(",")}`;

    statePickerEl.dataset.pickerMode = pickerMode;
    statePickerEl.setAttribute(
      "aria-label",
      pickerMode === "germany" ? t("facts.picker.statesAria") : t("facts.picker.countriesAria")
    );

    if (factsPickerRenderKey === pickerKey && factsPickerButtons.size === items.length) {
      updateFactsPickerSelection();
      return;
    }

    factsPickerRenderKey = pickerKey;
    factsPickerButtons.clear();
    statePickerEl.innerHTML = "";

    items.forEach((item, index) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "state-picker-btn";
      // --i staggers the entrance; --flag-url feeds the selected-state wash.
      button.style.setProperty("--i", String(Math.min(index, 40)));
      if (item.flagSrc) {
        button.classList.add("has-flag");
        button.style.setProperty("--flag-url", `url(${JSON.stringify(new URL(item.flagSrc, document.baseURI).href)})`);

        const copy = document.createElement("span");
        copy.className = "state-picker-btn-copy";

        const flag = document.createElement("img");
        flag.className = "state-picker-btn-flag";
        flag.src = item.flagSrc;
        flag.alt = "";
        flag.loading = "lazy";
        flag.decoding = "async";
        flag.addEventListener("error", () => {
          flag.hidden = true;
          button.classList.remove("has-flag");
        });
        // The flag keeps its own proportions at full button height.
        flag.addEventListener("load", () => {
          if (flag.naturalWidth && flag.naturalHeight) {
            button.style.setProperty("--flag-ar", (flag.naturalWidth / flag.naturalHeight).toFixed(4));
            fitPickerLabel(button.querySelector(".state-picker-btn-label"));
          }
        });

        const label = document.createElement("span");
        label.className = "state-picker-btn-label";
        label.textContent = addPickerLabelBreaks(item.label);

        copy.appendChild(flag);
        copy.appendChild(label);
        button.appendChild(copy);
      } else {
        const label = document.createElement("span");
        label.className = "state-picker-btn-label";
        label.textContent = addPickerLabelBreaks(item.label);
        button.appendChild(label);
      }
      const badge = document.createElement("span");
      badge.className = "state-picker-btn-pick";
      badge.setAttribute("aria-hidden", "true");
      button.appendChild(badge);
      button.setAttribute("aria-label", item.ariaLabel);
      button.addEventListener("click", item.onClick);
      factsPickerButtons.set(item.id, button);
      statePickerEl.appendChild(button);
    });

    updateFactsPickerSelection();
    requestAnimationFrame(fitFactsPickerLabels);
  }

  function fitFactsPickerLabels() {
    document
      .querySelectorAll(".facts-panel :is(.state-picker-btn-label, .facts-switch-btn-label)")
      .forEach((label) => fitPickerLabel(label));
  }

  let factsPickerFitFrame = 0;
  if (typeof ResizeObserver === "function" && statePickerEl) {
    new ResizeObserver(() => {
      cancelAnimationFrame(factsPickerFitFrame);
      factsPickerFitFrame = requestAnimationFrame(fitFactsPickerLabels);
    }).observe(statePickerEl);
  }

  let lastRevealKey = "";

  // Tooltips (search links, remove buttons) name the place: in Blind they
  // wait until the reveal.
  function syncBlindTitles() {
    if (!factsContentEl) {
      return;
    }
    const hide = factsBlindOn && !factsContentEl.classList.contains("is-revealed");
    if (hide) {
      factsContentEl.querySelectorAll("[title]").forEach((element) => {
        element.dataset.blindTitle = element.title;
        element.removeAttribute("title");
      });
    } else {
      factsContentEl.querySelectorAll("[data-blind-title]").forEach((element) => {
        element.title = element.dataset.blindTitle;
        delete element.dataset.blindTitle;
      });
    }
  }

  function renderFactsSelection() {
    syncFactsModeToggles();
    const pickerMode = getFactsPickerMode();
    const collection = pickerMode === "germany"
      ? germanyFacts
      : pickerMode === "world"
        ? worldFacts
        : europeFacts;

    if (!collection) {
      viewRenderer.renderFactsError();
      return;
    }

    // A reveal holds while the same places stay on screen (language switch).
    const revealKey = getPairKey();
    if (revealKey !== lastRevealKey) {
      factsContentEl?.classList.remove("is-revealed");
      lastRevealKey = revealKey;
    }
    const picked = factsPicks
      .map((pick) => ({ ...pick, data: getPickEntry(pick) }))
      .filter((pick) => pick.data);

    if (picked.length === 2) {
      comparisonRenderer.renderComparison(picked[0], picked[1], {
        germany: germanyFacts?.country,
        onRemove: (pick) => toggleFactsPick(pick.list, pick.id),
        onSwap: () => {
          factsPicks.reverse();
          renderFactsSelection();
        },
        quiz: {
          isBlind: () => factsBlindOn,
          savedPick: (key) => quizAnswers.get(getPairKey())?.get(key) || null,
          onAnswer: (key, right, guessedId) => {
            const pairKey = getPairKey();
            if (!quizAnswers.has(pairKey)) {
              quizAnswers.set(pairKey, new Map());
            }
            quizAnswers.get(pairKey).set(key, guessedId);
            recordQuizAnswer(right);
          },
          onNext: () => {
            void dealRandomDuel();
          },
        },
      });
    } else if (picked.length === 1) {
      // A single pick keeps its facts while another list is open for
      // browsing (the pick bar names it, a second pick may follow).
      const [{ list, data }] = picked;
      if (list === "germany") {
        viewRenderer.renderStateFacts(data, germanyFacts?.country);
      } else if (list === "world") {
        viewRenderer.renderWorldCountryFacts(data);
      } else {
        viewRenderer.renderEuropeanCountryFacts(data);
      }
    } else if (pickerMode === "germany") {
      viewRenderer.renderCountryFacts(collection.country);
    } else if (pickerMode === "world") {
      viewRenderer.renderWorldOverview(collection.union);
    } else {
      viewRenderer.renderEuropeOverview(collection.union);
    }

    updateFactsModeButtons();
    buildFactsPicker();
    updateStatePickerVisibility();
    syncBlindDeck();
    syncBlindTitles();
    if (factsBlindOn && factsPicks.length !== (factsQuizOn ? 2 : 1) && !blindDealing) {
      void dealRandomPlace();
    }
  }

  function shouldScrollFactsTargetIntoView(targetEl, offset = 10) {
    if (!targetEl) {
      return false;
    }

    const rect = targetEl.getBoundingClientRect();
    const viewportHeight = window.innerHeight || document.documentElement.clientHeight || 0;
    if (viewportHeight <= 0) {
      return true;
    }

    return rect.top < offset || rect.top > viewportHeight - offset;
  }

  function scheduleFactsScroll(resolveTarget, offset = 10) {
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        const targetEl = typeof resolveTarget === "function" ? resolveTarget() : resolveTarget;
        if (!targetEl || !shouldScrollFactsTargetIntoView(targetEl, offset)) {
          return;
        }

        const targetTop = Math.max(0, window.scrollY + targetEl.getBoundingClientRect().top - offset);
        window.scrollTo({ top: targetTop, behavior: prefersReducedEffects() ? "instant" : "smooth" });
      });
    });
  }

  function scrollFactsContentIntoView() {
    scheduleFactsScroll(() =>
      factsContentEl?.querySelector(".facts-view-head, .facts-error, .facts-view") ||
      factsContentEl ||
      factsPanelEl
    );
  }

  function scrollFactsPanelTopIntoView() {
    scheduleFactsScroll(factsPanelEl);
  }

  function refreshFactsPanelData() {
    const hasGermanyFacts = Boolean(germanyFacts);
    const hasEuropeFacts = Boolean(europeFacts?.countries?.length);
    const hasWorldFacts = Boolean(worldFacts?.countries?.length);

    factsCountryBtn.disabled = factsLoaded && !hasGermanyFacts;
    factsStatesBtn.disabled = factsLoaded && !hasEuropeFacts;
    factsWorldBtn.disabled = factsLoaded && !hasWorldFacts;

    if (!hasGermanyFacts && !hasEuropeFacts && !hasWorldFacts) {
      updateFactsModeButtons();
      updateStatePickerVisibility();
      viewRenderer.renderFactsError();
      return;
    }

    if (factsMode === "germany" && !hasGermanyFacts) {
      factsMode = hasEuropeFacts ? "europe" : "world";
    } else if (factsMode === "europe" && !hasEuropeFacts) {
      factsMode = hasGermanyFacts ? "germany" : "world";
    } else if (factsMode === "world" && !hasWorldFacts) {
      factsMode = hasGermanyFacts ? "germany" : "europe";
    }

    renderFactsSelection();
  }

  async function loadFactsOnDemand() {
    if (factsLoaded) {
      return;
    }
    if (!factsLoadPromise) {
      factsLoadPromise = (async () => {
        await waitForIdleTurn();
        await loadGermanyFacts();
        refreshFactsPanelData();

        await waitForIdleTurn();
        await loadEuropeFacts();
        if (factsMode === "europe") {
          refreshFactsPanelData();
        }

        await waitForIdleTurn();
        await loadWorldFacts();
        factsLoaded = true;
        refreshFactsPanelData();
      })();
    }
    await factsLoadPromise;
  }

  function syncFactsModeToggles() {
    factsQuizToggle?.setAttribute("aria-pressed", String(factsQuizOn));
    factsBlindToggle?.setAttribute("aria-pressed", String(factsBlindOn));
    factsPanelEl?.classList.toggle("is-blind", factsBlindOn);
    factsPanelEl?.classList.toggle("is-quiz", factsQuizOn);
    factsContentEl?.setAttribute("data-reveal-hint", t("facts.modes.reveal"));
    syncBlindDeck();
    syncQuizDeck();
  }

  // ── Blind deck ─────────────────────────────────────────────────────────
  // With Blind on, picking a flag yourself gives the answer away, so the
  // whole picker becomes one button that deals a random place (any German
  // state or country), plus a button to reveal it.
  let blindDeckEl = null;
  let blindRandomBtn = null;
  let blindRevealBtn = null;
  let blindRolls = 0;
  const blindRecent = [];

  function ensureBlindDeck() {
    if (blindDeckEl || !statePickerWrap?.parentElement) {
      return;
    }
    blindDeckEl = document.createElement("div");
    blindDeckEl.className = "facts-blind-deck";

    blindRandomBtn = document.createElement("button");
    blindRandomBtn.type = "button";
    blindRandomBtn.className = "facts-random-btn";
    blindRandomBtn.innerHTML =
      '<span class="facts-random-die" aria-hidden="true">🎲</span>' +
      '<span class="facts-random-copy"><span class="facts-random-title"></span><span class="facts-random-hint"></span></span>' +
      '<span class="facts-random-count" aria-hidden="true"></span>';
    blindRandomBtn.addEventListener("click", () => {
      void dealRandomPlace();
    });

    blindRevealBtn = document.createElement("button");
    blindRevealBtn.type = "button";
    blindRevealBtn.className = "facts-reveal-btn";
    blindRevealBtn.addEventListener("click", () => {
      factsContentEl?.classList.add("is-revealed");
      syncBlindDeck();
      syncBlindTitles();
    });

    blindDeckEl.append(blindRandomBtn, blindRevealBtn);
    statePickerWrap.parentElement.insertBefore(blindDeckEl, statePickerWrap.parentElement.firstChild);
  }

  function syncBlindDeck() {
    if (!factsBlindOn && !blindDeckEl) {
      return;
    }
    ensureBlindDeck();
    if (!blindDeckEl) {
      return;
    }
    const revealed = factsContentEl?.classList.contains("is-revealed") === true;
    const hasPick = factsPicks.length >= 1;
    blindRandomBtn.querySelector(".facts-random-die").textContent = factsQuizOn ? "⚔️" : "🎲";
    blindRandomBtn.querySelector(".facts-random-title").textContent = factsQuizOn
      ? (blindRolls ? t("facts.modes.duelNext") : t("facts.modes.blindDuel"))
      : (blindRolls ? t("facts.modes.randomNext") : t("facts.modes.randomTitle"));
    blindRandomBtn.querySelector(".facts-random-hint").textContent = factsQuizOn
      ? t("facts.modes.duelHint")
      : t("facts.modes.randomHint");
    blindRandomBtn.querySelector(".facts-random-count").textContent = blindRolls ? `#${blindRolls}` : "";
    blindRevealBtn.textContent = revealed ? `✓ ${t("facts.modes.revealed")}` : `👁 ${t("facts.modes.revealBtn")}`;
    blindRevealBtn.disabled = revealed || !hasPick;
    blindRevealBtn.classList.toggle("is-done", revealed);
  }

  let blindDealing = false;
  async function dealRandomPlace() {
    if (factsQuizOn) {
      await dealRandomDuel();
      return;
    }
    if (blindDealing) {
      return;
    }
    blindDealing = true;
    blindRandomBtn?.setAttribute("aria-busy", "true");
    try {
      await Promise.all([loadGermanyFacts(), loadEuropeFacts(), loadWorldFacts()]);
    } finally {
      blindDealing = false;
      blindRandomBtn?.removeAttribute("aria-busy");
    }
    const seen = new Set();
    const pool = [];
    for (const list of ["germany", "europe", "world"]) {
      for (const entry of getListEntries(list)) {
        if (entry?.id && !seen.has(entry.id)) {
          seen.add(entry.id);
          pool.push({ list, id: entry.id });
        }
      }
    }
    if (!pool.length) {
      return;
    }
    const fresh = pool.filter((pick) => !blindRecent.includes(pick.id));
    const choices = fresh.length ? fresh : pool;
    const pick = choices[Math.floor(Math.random() * choices.length)];
    blindRecent.push(pick.id);
    if (blindRecent.length > Math.min(12, pool.length - 1)) {
      blindRecent.shift();
    }
    blindRolls += 1;
    factsPicks.splice(0, factsPicks.length, pick);
    factsMode = pick.list;
    renderFactsSelection();
    scrollFactsContentIntoView();
  }

  // ── Quiz: random duels and a running score ─────────────────────────────
  // Quiz on: a duel button deals two places from one list (states with
  // states, countries with countries) and every comparison asks first.
  // Answers feed a score for the visit, a streak and a stored best streak.
  const quizStats = { right: 0, total: 0, streak: 0, best: readNumber(QUIZ_BEST_STORAGE_KEY) };
  // Answers per pair (either order), so a re-render (language, swap) shows
  // them again instead of asking twice. A newly dealt duel starts fresh.
  const quizAnswers = new Map();
  function getPairKey() {
    return factsPicks.map((pick) => `${pick.list}:${pick.id}`).sort().join("|");
  }
  let quizDeckEl = null;
  let duelBtn = null;
  let duelRolls = 0;

  function createQuizStats() {
    const stats = document.createElement("div");
    stats.className = "facts-quiz-stats";
    stats.setAttribute("aria-live", "polite");
    return stats;
  }

  function syncQuizStats() {
    const cells = [
      ["is-score", "✓", `${quizStats.right}/${quizStats.total}`, t("facts.modes.statsRight")],
      ["is-streak", "🔥", String(quizStats.streak), t("facts.modes.statsStreak")],
      ["is-best", "🏆", String(quizStats.best), t("facts.modes.statsBest")],
    ];
    factsPanelEl?.querySelectorAll(".facts-quiz-stats").forEach((stats) => {
      stats.replaceChildren(...cells.map(([modifier, icon, value, label]) => {
        const cell = document.createElement("span");
        cell.className = `facts-quiz-stat ${modifier}`;
        cell.title = label;
        cell.innerHTML = '<span class="facts-quiz-stat-icon" aria-hidden="true"></span><b></b><small></small>';
        cell.firstChild.textContent = icon;
        cell.querySelector("b").textContent = value;
        cell.querySelector("small").textContent = label;
        return cell;
      }));
    });
  }

  function ensureQuizDeck() {
    const controls = statePickerWrap?.parentElement;
    if (quizDeckEl || !controls) {
      return;
    }
    quizDeckEl = document.createElement("div");
    quizDeckEl.className = "facts-quiz-deck";
    duelBtn = document.createElement("button");
    duelBtn.type = "button";
    duelBtn.className = "facts-random-btn facts-duel-btn";
    duelBtn.innerHTML =
      '<span class="facts-random-die" aria-hidden="true">⚔️</span>' +
      '<span class="facts-random-copy"><span class="facts-random-title"></span><span class="facts-random-hint"></span></span>';
    duelBtn.addEventListener("click", () => {
      void dealRandomDuel();
    });
    quizDeckEl.append(duelBtn, createQuizStats());
    controls.insertBefore(quizDeckEl, controls.firstChild);
  }

  function syncQuizDeck() {
    if (!factsQuizOn && !quizDeckEl) {
      return;
    }
    ensureQuizDeck();
    if (!quizDeckEl) {
      return;
    }
    duelBtn.querySelector(".facts-random-title").textContent = duelRolls ? t("facts.modes.duelNext") : t("facts.modes.duelTitle");
    duelBtn.querySelector(".facts-random-hint").textContent = t("facts.modes.duelHint");
    if (factsQuizOn && blindDeckEl && !blindDeckEl.querySelector(".facts-quiz-stats")) {
      blindDeckEl.appendChild(createQuizStats());
    }
    syncQuizStats();
  }

  function recordQuizAnswer(right) {
    quizStats.total += 1;
    quizStats.right += right ? 1 : 0;
    quizStats.streak = right ? quizStats.streak + 1 : 0;
    if (quizStats.streak > quizStats.best) {
      quizStats.best = quizStats.streak;
      writeNumber(QUIZ_BEST_STORAGE_KEY, quizStats.best);
    }
    syncQuizStats();
  }

  async function dealRandomDuel() {
    if (blindDealing) {
      return;
    }
    blindDealing = true;
    duelBtn?.setAttribute("aria-busy", "true");
    blindRandomBtn?.setAttribute("aria-busy", "true");
    try {
      await Promise.all([loadGermanyFacts(), loadEuropeFacts(), loadWorldFacts()]);
    } finally {
      blindDealing = false;
      duelBtn?.removeAttribute("aria-busy");
      blindRandomBtn?.removeAttribute("aria-busy");
    }
    const lists = ["germany", "europe", "world"].filter((list) => getListEntries(list).filter((entry) => entry?.id).length >= 2);
    if (!lists.length) {
      return;
    }
    const list = lists[Math.floor(Math.random() * lists.length)];
    const entries = getListEntries(list).filter((entry) => entry?.id);
    const fresh = entries.filter((entry) => !blindRecent.includes(entry.id));
    const pool = fresh.length >= 2 ? fresh : entries;
    const first = pool[Math.floor(Math.random() * pool.length)];
    const rest = pool.filter((entry) => entry.id !== first.id);
    const second = rest[Math.floor(Math.random() * rest.length)];
    blindRecent.push(first.id, second.id);
    while (blindRecent.length > 12) {
      blindRecent.shift();
    }
    duelRolls += 1;
    if (factsBlindOn) {
      blindRolls += 1;
    }
    factsPicks.splice(0, factsPicks.length, { list, id: first.id }, { list, id: second.id });
    quizAnswers.delete(getPairKey());
    factsMode = list;
    renderFactsSelection();
    scrollToFactsResult();
  }

  function initFactsModeToggles() {
    syncFactsModeToggles();
    factsQuizToggle?.addEventListener("click", () => {
      factsQuizOn = !factsQuizOn;
      writeFlag(QUIZ_STORAGE_KEY, factsQuizOn);
      syncFactsModeToggles();
      if (factsQuizOn && !factsBlindOn && factsPicks.length < 2) {
        void dealRandomDuel();
        return;
      }
      renderFactsSelection();
      if (factsQuizOn && factsPicks.length === 2) {
        scheduleFactsScroll(() => factsContentEl?.querySelector(".facts-compare-section.is-numbers"));
      }
    });
    factsBlindToggle?.addEventListener("click", () => {
      factsBlindOn = !factsBlindOn;
      writeFlag(BLIND_STORAGE_KEY, factsBlindOn);
      syncFactsModeToggles();
      if (factsBlindOn) {
        void dealRandomPlace();
      } else {
        renderFactsSelection();
      }
    });
    // Blind: the first tap on a hidden name uncovers the whole view (and
    // does not follow a link underneath).
    factsContentEl?.addEventListener("click", (event) => {
      if (!factsBlindOn || factsContentEl.classList.contains("is-revealed")) {
        return;
      }
      if (event.target instanceof Element && event.target.closest(BLIND_TARGETS)) {
        event.preventDefault();
        event.stopPropagation();
        factsContentEl.classList.add("is-revealed");
        syncBlindDeck();
        syncBlindTitles();
      }
    }, true);
  }

  function initFactsPanel() {
    initFactsModeToggles();
    // The mode buttons' artwork also tints the selected button's surface.
    for (const button of [factsCountryBtn, factsStatesBtn, factsWorldBtn]) {
      const emblem = button?.querySelector(".facts-switch-btn-emblem");
      if (emblem?.src) {
        button.style.setProperty("--flag-url", `url(${JSON.stringify(emblem.src)})`);
      }
    }
    factsCountryBtn.addEventListener("click", async () => {
      await loadGermanyFacts();
      factsMode = "germany";
      renderFactsSelection();
      scrollFactsPanelTopIntoView();
    });

    factsStatesBtn.addEventListener("click", async () => {
      await loadEuropeFacts();
      if (!europeFacts || !europeFacts.countries.length) {
        viewRenderer.renderFactsError();
        return;
      }

      factsMode = "europe";
      renderFactsSelection();
      scrollFactsPanelTopIntoView();
    });

    factsWorldBtn.addEventListener("click", async () => {
      await loadWorldFacts();
      if (!worldFacts || !worldFacts.countries.length) {
        viewRenderer.renderFactsError();
        return;
      }

      factsMode = "world";
      renderFactsSelection();
      scrollFactsPanelTopIntoView();
    });

    refreshFactsPanelData();
    // Start staged background warmup outside the critical bootstrap Promise:
    // Germany loads first in an idle turn, followed by Europe and World between frames.
    void loadFactsOnDemand();
  }

  return {
    init: initFactsPanel,
    render: renderFactsSelection,
    load: loadFactsOnDemand,
    get isLoaded() {
      return Boolean(germanyFacts || factsLoaded);
    },
  };
}
