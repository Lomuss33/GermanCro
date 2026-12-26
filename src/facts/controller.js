import {
  factsAfricaBtn,
  factsAmericasBtn,
  factsAsiaBtn,
  factsBlindToggle,
  factsCompareToggle,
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
import { shuffle } from "../core/random.js";
import { foldText, searchTermsOf } from "../core/text.js";
import { holdScroll } from "../ui/scroll-floor.js";
import { prefersReducedEffects } from "../ui/effects-preference.js";
import { createFactsTranslator, isNonEmptyFactValue } from "./localization.js";
import { lookupFactTerm } from "./fact-terms.js";
import { createFactsViewRenderer, getStateFlagPath } from "./view-renderer.js?v=2026-12-26-touch2";
import { createFactsComparisonRenderer } from "./compare-view.js";
import { fitTexts } from "../ui/fit-text.js";
import { createCountryQuiz } from "./country-quiz.js?v=2026-12-26-touch2";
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

// Shrink picker labels in half-pixel steps until they fit their buttons
// (long names next to a full-height flag on narrow phones).
function fitPickerLabels(labels, min = 7) {
  labels.forEach((label) => label.style.removeProperty("font-size"));
  fitTexts(labels
    .map((label) => ({ label, box: label.closest("button") }))
    .filter(({ label, box }) => box && label.clientWidth)
    .map(({ label, box }) => ({
      element: label,
      size: Number.parseFloat(getComputedStyle(label).fontSize) || 10,
      min,
      step: 0.5,
      overflows: () => label.scrollWidth > label.clientWidth + 0.5 || label.scrollHeight > box.clientHeight + 0.5,
    })));
}

// Panel modes from the header switches, remembered between visits (one at a
// time). Quiz: rounds of questions about the open list (country-quiz.js).
// Compare: pick two places (even across lists) for side-by-side comparison;
// off by default so tapping a flag always shows just that one place.
// Blind: names and other giveaways are hidden until tapped, so the flag and
// the facts are the clues.
const QUIZ_STORAGE_KEY = "germancro.factsCompareQuiz";
const COMPARE_STORAGE_KEY = "germancro.factsCompareMode";
const BLIND_STORAGE_KEY = "germancro.factsBlind";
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

const LIST_ICONS = { germany: "🏰", europe: "🏛️", asia: "🌏", africa: "🌍", americas: "🌎", world: "🌐" };

export function createFactsController({ t, getLocale, getLocaleBundle, getTargetLanguage, isPlaceKnown = () => false }) {
  let germanyFacts = null;
  let europeFacts = null;
  let asiaFacts = null;
  let africaFacts = null;
  let americasFacts = null;
  let worldFacts = null;
  let allWorldCountries = [];

  let germanyLoadPromise = null;
  let europeLoadPromise = null;
  let asiaLoadPromise = null;
  let africaLoadPromise = null;
  let americasLoadPromise = null;
  let worldLoadPromise = null;
  let factsLoadPromise = null;
  let factsLoaded = false;
  // The list tapped last wins, also when an earlier one arrives after it.
  let wantedMode = "";

  const LIST_BUTTONS = {
    germany: factsCountryBtn,
    europe: factsStatesBtn,
    asia: factsAsiaBtn,
    africa: factsAfricaBtn,
    americas: factsAmericasBtn,
    world: factsWorldBtn,
  };

  // The open list: "germany" (states), "europe", "asia", "africa", "americas" or "world".
  let factsMode = "germany";
  // Up to two picks, oldest first, from any of the lists: a German state
  // can be compared with a country anywhere. One pick shows its facts (when
  // its list is open); two are compared side by side. Tapping a pick again
  // removes it; a third pick replaces the older one.
  const factsPicks = [];
  let factsPickerToolbarEl = null;
  let factsPickerHintEl = null;
  let factsPickerSearchWrapEl = null;
  let factsPickerSearchInputEl = null;
  let factsPickerSearchClearEl = null;
  let factsPickerEmptyEl = null;
  let pickerFilterQuery = "";
  let lastPickerMode = "";
  
  let factsQuizOn = readFlag(QUIZ_STORAGE_KEY);
  let factsCompareOn = readFlag(COMPARE_STORAGE_KEY) && !factsQuizOn;
  let factsBlindOn = readFlag(BLIND_STORAGE_KEY) && !factsQuizOn && !factsCompareOn;

  let factsPickerRenderKey = "";
  const factsPickerButtons = new Map();

  const translator = createFactsTranslator({ t, getLocale, getLocaleBundle });
  const { getLocalizedCountryNameById } = translator;

  const comparisonRenderer = createFactsComparisonRenderer({
    t,
    getLocale,
    getLocaleBundle,
    translator,
  });

  const countryQuiz = createCountryQuiz({
    t,
    translator,
    contentEl: factsContentEl,
    getEntries: (list) => (list === "world" ? allWorldCountries : getListEntries(list)),
    getLabel: (list, entry) => getPickLabel({ list }, entry),
    getFlag: (list, entry) => getPickFlag({ list }, entry),
    getNameIn: (locale, list, entry) => (list === "germany"
      ? STATE_NAMES[entry.id]?.[locale]
      : getLocaleBundle(locale)?.facts?.names?.countries?.[entry.id]) || entry.name || "",
    getTargetLanguage,
    prefersReducedEffects,
  });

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

  function loadAsiaFacts() {
    if (!asiaLoadPromise) {
      asiaLoadPromise = fetchJson("asia-facts.json", null).then((raw) => {
        asiaFacts = normalizeEuropeFacts(raw);
        return asiaFacts;
      });
    }
    return asiaLoadPromise;
  }

  function loadAfricaFacts() {
    if (!africaLoadPromise) {
      africaLoadPromise = fetchJson("africa-facts.json", null).then((raw) => {
        africaFacts = normalizeEuropeFacts(raw);
        return africaFacts;
      });
    }
    return africaLoadPromise;
  }

  function loadAmericasFacts() {
    if (!americasLoadPromise) {
      americasLoadPromise = fetchJson("americas-facts.json", null).then((raw) => {
        americasFacts = normalizeEuropeFacts(raw);
        return americasFacts;
      });
    }
    return americasLoadPromise;
  }

  function loadWorldFacts() {
    if (!worldLoadPromise) {
      worldLoadPromise = Promise.all([
        fetchJson("world-facts.json", null),
        loadEuropeFacts(),
        loadAsiaFacts(),
        loadAfricaFacts(),
        loadAmericasFacts(),
      ]).then(([raw, eu, as, af, am]) => {
        const normalized = normalizeEuropeFacts(raw);
        if (normalized) {
          const seen = new Set();
          const mergedCountries = [];
          for (const collection of [eu, as, af, am, normalized]) {
            for (const country of collection?.countries || []) {
              if (country?.id && !seen.has(country.id)) {
                seen.add(country.id);
                mergedCountries.push(country);
              }
            }
          }
          // Keep worldFacts.countries as the rest-of-world picker items, while
          // the Welt quiz draws from all countries worldwide.
          allWorldCountries = mergedCountries;
          normalized.union = {
            ...normalized.union,
            name: "UN",
            official_name: "Vereinte Nationen",
            largest_city: "Jakarta (41.9m, 2025)",
            founded: "1945",
            member_states: "193",
            // Guterres' term ends with 2026. Catherine Pollard is caretaker
            // until 28 February 2027; the successor is not chosen yet.
            secretary_general: new Date().getFullYear() < 2027 ? "António Guterres" : "Catherine Pollard",
          };
        }
        worldFacts = normalized;
        return worldFacts;
      });
    }
    return worldLoadPromise;
  }

  // A list that failed to load (no connection) is asked for again next time.
  function forgetFailedLoads() {
    if (!germanyFacts) germanyLoadPromise = null;
    if (!europeFacts) europeLoadPromise = null;
    if (!asiaFacts) asiaLoadPromise = null;
    if (!africaFacts) africaLoadPromise = null;
    if (!americasFacts) americasLoadPromise = null;
    // The world is put together from all the others.
    if (!worldFacts || !(europeFacts && asiaFacts && africaFacts && americasFacts)) worldLoadPromise = null;
  }

  function getCollection(mode) {
    return {
      germany: germanyFacts,
      europe: europeFacts,
      asia: asiaFacts,
      africa: africaFacts,
      americas: americasFacts,
      world: worldFacts,
    }[mode] || null;
  }

  function updateFactsModeButtons() {
    Object.entries(LIST_BUTTONS).forEach(([mode, button]) => {
      button?.classList.toggle("active", factsMode === mode);
    });
  }

  function updateStatePickerVisibility() {
    const pickerMode = getFactsPickerMode();
    const isOpen = !factsQuizOn && Boolean(getCollection(pickerMode));
    statePickerWrap.classList.toggle("is-open", isOpen);
    // Folded away it must not be reached with the Tab key either.
    statePickerWrap.inert = !isOpen;
  }

  function getFactsPickerMode() {
    return Object.hasOwn(LIST_BUTTONS, factsMode) ? factsMode : "germany";
  }

  function getFactsPickerItems() {
    const pickerMode = getFactsPickerMode();
    if (pickerMode === "germany") {
      return (germanyFacts?.states || []).map((state) => ({
        id: state.id,
        rawName: state.name || "",
        searchTerms: [
          ...Object.values(STATE_NAMES[state.id] || {}),
          state.capital,
          lookupFactTerm(state.capital, "en"),
          lookupFactTerm(state.capital, "hr"),
        ],
        label: STATE_NAMES[state.id]?.[getLocale()] || state.name,
        flagSrc: getStateFlagPath(state.id),
        ariaLabel: t("facts.picker.stateButton", { name: STATE_NAMES[state.id]?.[getLocale()] || state.name }),
        onClick: () => toggleFactsPick("germany", state.id),
      }));
    }
    return (getCollection(pickerMode)?.countries || []).map((country) => ({
      id: country.id,
      rawName: country.name || "",
      searchTerms: [
        ...["de", "en", "hr"].map((locale) => getLocaleBundle(locale)?.facts?.names?.countries?.[country.id]),
        country.capital,
        ...["de", "en", "hr"].map((locale) => lookupFactTerm(country.capital, locale)),
      ],
      label: getLocalizedCountryNameById(country.id, country.name),
      flagSrc: country.flag_image || "",
      ariaLabel: t("facts.picker.countryButton", {
        name: getLocalizedCountryNameById(country.id, country.name),
      }),
      onClick: () => toggleFactsPick(pickerMode, country.id),
    }));
  }

  function findPickIndex(list, id) {
    return factsPicks.findIndex((pick) => pick.list === list && pick.id === id);
  }

  function toggleFactsPick(list, id) {
    const index = findPickIndex(list, id);
    if (index >= 0) {
      factsPicks.splice(index, 1);
    } else if (!factsCompareOn) {
      factsPicks.splice(0, factsPicks.length, { list, id });
    } else {
      factsPicks.push({ list, id });
      if (factsPicks.length > 2) {
        factsPicks.shift();
      }
    }
    renderFactsSelection();
    if (factsCompareOn && factsPicks.length === 2) {
      scrollToFactsResult();
    } else if (!factsCompareOn && factsPicks.length === 1) {
      scrollToFactsResult(true);
    }
  }

  function scrollToFactsResult(onlyIfOffScreen = false) {
    requestAnimationFrame(() => {
      const top = factsContentEl?.getBoundingClientRect().top ?? 0;
      const shouldScroll = onlyIfOffScreen
        ? top > window.innerHeight - 200 || top < 0
        : top > window.innerHeight * 0.3 || top < 0;
      if (shouldScroll) {
        const targetTop = Math.max(0, window.scrollY + top - 12);
        window.scrollTo({ top: targetTop, behavior: prefersReducedEffects() ? "instant" : "smooth" });
      }
    });
  }

  function getListEntries(list) {
    if (list === "germany") {
      return germanyFacts?.states || [];
    }
    return getCollection(list)?.countries || [];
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

  function ensurePickerChrome() {
    if (!statePickerWrap) {
      return;
    }
    if (!factsPickerToolbarEl) {
      factsPickerToolbarEl = document.createElement("div");
      factsPickerToolbarEl.className = "state-picker-toolbar";

      factsPickerHintEl = document.createElement("p");
      factsPickerHintEl.className = "state-picker-hint";
      factsPickerHintEl.setAttribute("aria-live", "polite");

      factsPickerSearchWrapEl = document.createElement("div");
      factsPickerSearchWrapEl.className = "state-picker-search";
      factsPickerSearchWrapEl.hidden = true;

      factsPickerSearchInputEl = document.createElement("input");
      factsPickerSearchInputEl.type = "search";
      factsPickerSearchInputEl.className = "state-picker-search-input";
      factsPickerSearchInputEl.autocomplete = "off";
      factsPickerSearchInputEl.spellcheck = false;
      factsPickerSearchInputEl.addEventListener("input", () => {
        pickerFilterQuery = factsPickerSearchInputEl.value;
        applyPickerFilter();
      });
      factsPickerSearchInputEl.addEventListener("keydown", (event) => {
        if (event.key === "Escape" && pickerFilterQuery) {
          event.preventDefault();
          event.stopPropagation();
          pickerFilterQuery = "";
          factsPickerSearchInputEl.value = "";
          applyPickerFilter();
          return;
        }
        if (event.key === "Enter" && pickerFilterQuery.trim()) {
          const matches = [...factsPickerButtons.values()].filter((button) => !button.hidden);
          if (matches.length === 1) {
            event.preventDefault();
            matches[0].click();
          }
        }
      });

      factsPickerSearchClearEl = document.createElement("button");
      factsPickerSearchClearEl.type = "button";
      factsPickerSearchClearEl.className = "state-picker-search-clear";
      factsPickerSearchClearEl.textContent = "×";
      factsPickerSearchClearEl.hidden = true;
      factsPickerSearchClearEl.addEventListener("click", () => {
        pickerFilterQuery = "";
        factsPickerSearchInputEl.value = "";
        applyPickerFilter();
        factsPickerSearchInputEl.focus({ preventScroll: true });
      });

      factsPickerSearchWrapEl.append(factsPickerSearchInputEl, factsPickerSearchClearEl);
      factsPickerToolbarEl.append(factsPickerHintEl, factsPickerSearchWrapEl);
      statePickerWrap.prepend(factsPickerToolbarEl);
    }
    if (!factsPickerEmptyEl) {
      factsPickerEmptyEl = document.createElement("p");
      factsPickerEmptyEl.className = "state-picker-empty";
      factsPickerEmptyEl.hidden = true;
      statePickerWrap.append(factsPickerEmptyEl);
    }
  }

  function applyPickerFilter() {
    const query = foldText(pickerFilterQuery);
    let visibleCount = 0;
    factsPickerButtons.forEach((button) => {
      const terms = button.dataset.filterTerms || "";
      const matches = !query || terms.includes(query);
      button.hidden = !matches;
      if (matches) {
        visibleCount += 1;
      }
    });
    if (factsPickerSearchClearEl) {
      factsPickerSearchClearEl.hidden = !pickerFilterQuery;
    }
    if (factsPickerEmptyEl) {
      factsPickerEmptyEl.textContent = t("facts.picker.searchEmpty");
      factsPickerEmptyEl.hidden = !query || visibleCount > 0 || factsPickerButtons.size === 0;
    }
    updateFactsPickerHint(getFactsPickerMode(), visibleCount);
  }

  function syncPickerSearchChrome(pickerMode, itemCount) {
    ensurePickerChrome();
    if (!factsPickerSearchWrapEl || !factsPickerSearchInputEl) {
      return;
    }
    const showSearch = itemCount > 16;
    factsPickerSearchWrapEl.hidden = !showSearch;
    factsPickerSearchInputEl.placeholder = t("facts.picker.searchPlaceholder");
    factsPickerSearchInputEl.setAttribute("aria-label", t("facts.picker.searchPlaceholder"));
    factsPickerSearchClearEl?.setAttribute("aria-label", t("facts.picker.searchClear"));
    if (!showSearch && pickerFilterQuery) {
      pickerFilterQuery = "";
      factsPickerSearchInputEl.value = "";
    }
    if (factsPickerToolbarEl) {
      factsPickerToolbarEl.classList.toggle("has-search", showSearch);
    }
    applyPickerFilter();
  }

  function updateFactsPickerHint(pickerMode = getFactsPickerMode(), visibleCount = null) {
    ensurePickerChrome();
    if (!factsPickerHintEl) {
      return;
    }
    const count = factsPicks.length;
    const itemCount = factsPickerButtons.size;
    const isFiltering = Boolean(foldText(pickerFilterQuery));
    const shownCount = isFiltering && visibleCount !== null
      ? `${visibleCount} / ${itemCount}`
      : itemCount;
    factsPickerHintEl.dataset.count = String(count);
    if (factsBlindOn && count < 2) {
      factsPickerHintEl.textContent = t("facts.modes.blindPick");
      return;
    }
    if (!factsCompareOn) {
      factsPickerHintEl.textContent = pickerMode === "world"
        ? t("facts.compare.hintWorld", { count: shownCount, total: allWorldCountries.length || itemCount })
        : t("facts.compare.hintSingle", { count: shownCount });
      return;
    }
    const firstEntry = count === 1 ? getPickEntry(factsPicks[0]) : null;
    const firstPrefix = firstEntry ? `${getPickLabel(factsPicks[0], firstEntry)} · ` : "";
    if (pickerMode === "world" && count === 1) {
      factsPickerHintEl.textContent = `${firstPrefix}${t("facts.compare.hintWorldCompare", { count: shownCount })}`;
      return;
    }
    const compareText = t(["facts.compare.hintNone", "facts.compare.hintOne", "facts.compare.hintTwo"][count]);
    const filterPrefix = isFiltering && visibleCount !== null ? `${visibleCount} / ${itemCount} · ` : "";
    factsPickerHintEl.textContent = count === 1 ? `${filterPrefix}${firstPrefix}${compareText}` : `${filterPrefix}${compareText}`;
  }

  function updateFactsPickerSelection() {
    const pickerMode = getFactsPickerMode();
    const comparing = factsPicks.length === 2;
    factsPickerButtons.forEach((button, id) => {
      const pickIndex = findPickIndex(pickerMode, id);
      const isActive = pickIndex >= 0;
      button.classList.toggle("active", isActive);
      button.setAttribute("aria-pressed", String(isActive));
      button.classList.toggle("is-known", isPlaceKnown(id));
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
    if (pickerMode !== lastPickerMode) {
      lastPickerMode = pickerMode;
      pickerFilterQuery = "";
      if (factsPickerSearchInputEl) {
        factsPickerSearchInputEl.value = "";
      }
    }
    const items = getFactsPickerItems();
    const pickerKey = `${pickerMode}|${getTargetLanguage()}|${items.map((item) => item.id).join(",")}`;

    statePickerEl.dataset.pickerMode = pickerMode;
    statePickerEl.setAttribute(
      "aria-label",
      pickerMode === "germany" ? t("facts.picker.statesAria") : t("facts.picker.countriesAria")
    );

    if (factsPickerRenderKey === pickerKey && factsPickerButtons.size === items.length) {
      updateFactsPickerSelection();
      syncPickerSearchChrome(pickerMode, items.length);
      return;
    }

    factsPickerRenderKey = pickerKey;
    factsPickerButtons.clear();
    statePickerEl.innerHTML = "";

    items.forEach((item, index) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "state-picker-btn";
      button.dataset.filterTerms = searchTermsOf([item.label, item.rawName, item.id, ...(item.searchTerms || [])]);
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
            queuePickerFit();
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
    syncPickerSearchChrome(pickerMode, items.length);
    queuePickerFit();
  }

  function fitFactsPickerLabels() {
    fitPickerLabels([...document.querySelectorAll(".facts-panel :is(.state-picker-btn-label, .facts-switch-btn-label)")]);
  }

  // Flags load one after another: their new widths are fitted once a frame.
  let factsPickerFitFrame = 0;
  function queuePickerFit() {
    cancelAnimationFrame(factsPickerFitFrame);
    factsPickerFitFrame = requestAnimationFrame(fitFactsPickerLabels);
  }
  if (typeof ResizeObserver === "function" && statePickerEl) {
    new ResizeObserver(queuePickerFit).observe(statePickerEl);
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

  // Switching lists, modes or places can shorten the panel; the page stays put.
  function renderFactsSelection() {
    holdScroll(renderFactsSelectionNow);
  }

  function renderFactsSelectionNow() {
    syncFactsModeToggles();
    const pickerMode = getFactsPickerMode();
    const collection = getCollection(pickerMode);

    if (!collection) {
      viewRenderer.renderFactsError();
      return;
    }

    if (factsQuizOn) {
      countryQuiz.show(pickerMode);
      updateFactsModeButtons();
      buildFactsPicker();
      updateStatePickerVisibility();
      return;
    }
    countryQuiz.stop();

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
      });
    } else if (picked.length === 1) {
      // A single pick keeps its facts while another list is open for
      // browsing (the pick bar names it, a second pick may follow).
      const [{ list, data }] = picked;
      if (list === "germany") {
        viewRenderer.renderStateFacts(data, germanyFacts?.country);
      } else {
        viewRenderer.renderCountryDetailFacts(data);
      }
    } else if (pickerMode === "germany") {
      viewRenderer.renderCountryFacts(collection.country);
    } else if (pickerMode === "europe") {
      viewRenderer.renderEuropeOverview(collection.union);
    } else if (pickerMode === "world") {
      viewRenderer.renderWorldOverview(collection.union);
    } else {
      viewRenderer.renderContinentOverview(pickerMode, collection.union);
    }

    updateFactsModeButtons();
    buildFactsPicker();
    updateStatePickerVisibility();
    syncBlindDeck();
    syncBlindTitles();
    if (factsPicks.length === 1) dealBlindClues();
    if (factsBlindOn && factsPicks.length !== 1 && !blindDealing) {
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

  function refreshFactsPanelData() {
    const availability = {
      germany: Boolean(germanyFacts),
      europe: Boolean(europeFacts?.countries?.length),
      asia: Boolean(asiaFacts?.countries?.length),
      africa: Boolean(africaFacts?.countries?.length),
      americas: Boolean(americasFacts?.countries?.length),
      world: Boolean(worldFacts?.countries?.length),
    };

    Object.entries(LIST_BUTTONS).forEach(([mode, button]) => {
      if (button) {
        // Never locked: a tap on a list that is missing asks for it again.
        button.classList.toggle("is-missing", factsLoaded && !availability[mode]);
      }
    });

    const firstAvailable = Object.keys(availability).find((mode) => availability[mode]);
    if (!firstAvailable) {
      updateFactsModeButtons();
      updateStatePickerVisibility();
      viewRenderer.renderFactsError();
      return;
    }

    if (!availability[factsMode]) {
      factsMode = firstAvailable;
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
        await Promise.all([loadAsiaFacts(), loadAfricaFacts(), loadAmericasFacts()]);
        await loadWorldFacts();
        factsLoaded = Boolean(germanyFacts && europeFacts && asiaFacts && africaFacts && americasFacts && worldFacts);
        if (!factsLoaded) {
          forgetFailedLoads();
          factsLoadPromise = null;
        }
        refreshFactsPanelData();
      })();
    }
    await factsLoadPromise;
  }

  function syncFactsModeToggles() {
    factsQuizToggle?.setAttribute("aria-pressed", String(factsQuizOn));
    factsCompareToggle?.setAttribute("aria-pressed", String(factsCompareOn));
    factsBlindToggle?.setAttribute("aria-pressed", String(factsBlindOn));
    factsPanelEl?.classList.toggle("is-blind", factsBlindOn);
    factsPanelEl?.classList.toggle("is-compare", factsCompareOn);
    factsPanelEl?.classList.toggle("is-quiz", factsQuizOn);
    factsContentEl?.setAttribute("data-reveal-hint", t("facts.modes.reveal"));
    syncBlindDeck();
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
    blindRandomBtn.querySelector(".facts-random-title").textContent = blindRolls ? t("facts.modes.randomNext") : t("facts.modes.randomTitle");
    blindRandomBtn.querySelector(".facts-random-hint").textContent = t("facts.modes.randomHint");
    blindRandomBtn.querySelector(".facts-random-count").textContent = blindRolls ? `#${blindRolls}` : "";
    blindRevealBtn.textContent = revealed ? `✓ ${t("facts.modes.revealed")}` : `👁 ${t("facts.modes.revealBtn")}`;
    blindRevealBtn.disabled = revealed || !hasPick;
    blindRevealBtn.classList.toggle("is-done", revealed);
  }

  let blindDealing = false;
  async function dealRandomPlace() {
    if (blindDealing) {
      return;
    }
    blindDealing = true;
    blindRandomBtn?.setAttribute("aria-busy", "true");
    try {
      await Promise.all([
        loadGermanyFacts(),
        loadEuropeFacts(),
        loadAsiaFacts(),
        loadAfricaFacts(),
        loadAmericasFacts(),
        loadWorldFacts(),
      ]);
    } finally {
      blindDealing = false;
      blindRandomBtn?.removeAttribute("aria-busy");
    }
    // Turned off, or on to the quiz, while the lists were still loading.
    if (!factsBlindOn) return;
    const seen = new Set();
    const pool = [];
    for (const list of ["germany", "europe", "asia", "africa", "americas", "world"]) {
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
    // A place that comes round again gets new clues.
    blindClues.key = "";
    renderFactsSelection();
    scrollFactsContentIntoView();
  }

  // Blind: most values stay hidden; a random few become readable clues each
  // round, so the flag, the labels and the given facts lead the guess.
  let blindClues = { key: "", places: [] };
  function dealBlindClues() {
    if (!factsBlindOn || !factsContentEl) {
      return;
    }
    const cards = [...factsContentEl.querySelectorAll(".facts-card[data-blind]")];
    // Drawn again for the same place (a new language): the same clues.
    if (blindClues.key === getPairKey()) {
      blindClues.places.forEach((place) => cards[place]?.classList.add("is-clue"));
      return;
    }
    if (!cards.length) {
      return;
    }
    const count = 1 + Math.floor(Math.random() * Math.min(3, cards.length));
    const places = shuffle(cards.map((_, place) => place)).slice(0, count);
    places.forEach((place) => cards[place].classList.add("is-clue"));
    blindClues = { key: getPairKey(), places };
  }

  // Both picks, either order: a reveal holds while they stay on screen.
  function getPairKey() {
    return factsPicks.map((pick) => `${pick.list}:${pick.id}`).sort().join("|");
  }

  function setSubMode(targetMode) {
    factsQuizOn = targetMode === "quiz" ? !factsQuizOn : false;
    factsCompareOn = targetMode === "compare" ? !factsCompareOn : false;
    factsBlindOn = targetMode === "blind" ? !factsBlindOn : false;
    writeFlag(QUIZ_STORAGE_KEY, factsQuizOn);
    writeFlag(COMPARE_STORAGE_KEY, factsCompareOn);
    writeFlag(BLIND_STORAGE_KEY, factsBlindOn);
    if (!factsCompareOn && factsPicks.length > 1) {
      factsPicks.splice(0, factsPicks.length - 1);
    }
    syncFactsModeToggles();
  }

  function initFactsModeToggles() {
    syncFactsModeToggles();
    factsQuizToggle?.addEventListener("click", () => {
      setSubMode("quiz");
      // Opening the page sets the scroll position itself: nothing to hold.
      if (factsQuizToggle.dataset.pageActivation) renderFactsSelectionNow();
      else renderFactsSelection();
      if (factsQuizOn && !factsQuizToggle.dataset.pageActivation) {
        scrollFactsContentIntoView();
      }
    });
    factsCompareToggle?.addEventListener("click", () => {
      setSubMode("compare");
      renderFactsSelection();
    });
    factsBlindToggle?.addEventListener("click", () => {
      setSubMode("blind");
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
    for (const button of Object.values(LIST_BUTTONS)) {
      const emblem = button?.querySelector(".facts-switch-btn-emblem");
      if (emblem?.src) {
        button.style.setProperty("--flag-url", `url(${JSON.stringify(emblem.src)})`);
      }
    }
    // The connection is back: fetch what is still missing.
    window.addEventListener("online", () => { if (!factsLoaded) void loadFactsOnDemand(); });

    const listLoaders = {
      germany: loadGermanyFacts,
      europe: loadEuropeFacts,
      asia: loadAsiaFacts,
      africa: loadAfricaFacts,
      americas: loadAmericasFacts,
      world: loadWorldFacts,
    };

    Object.entries(listLoaders).forEach(([mode, loader]) => {
      LIST_BUTTONS[mode]?.addEventListener("click", async () => {
        wantedMode = mode;
        const data = await loader();
        if (wantedMode !== mode) return;
        if (!data) {
          forgetFailedLoads();
          viewRenderer.renderFactsError();
          return;
        }
        factsMode = mode;
        // The buttons just tapped are on screen: the page stays where it is.
        holdScroll(renderFactsSelection);
      });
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
    // For the progress sheet: how many places of each list are recognised.
    getPlaceLists(isKnown) {
      if (!factsLoaded) return [];
      return Object.entries(LIST_ICONS).map(([list, icon]) => {
        const entries = list === "world" ? allWorldCountries : getListEntries(list);
        return { id: list, icon, name: t(`facts.tabs.${list}`), total: entries.length, have: entries.filter((entry) => isKnown(entry.id)).length };
      });
    },
    async openQuiz(list) {
      wantedMode = list;
      await loadFactsOnDemand();
      if (wantedMode !== list) return;
      factsMode = list;
      if (!factsQuizOn) setSubMode("quiz");
      renderFactsSelection();
    },
    get isLoaded() {
      return Boolean(germanyFacts || factsLoaded);
    },
  };
}
