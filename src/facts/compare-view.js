import { factsContentEl } from "../ui/dom.js";
import { lookupFactTerm } from "./fact-terms.js";
import { factsInsightCopy, getPlaceContext, parseFactNumber } from "./insights.js";
import { isNonEmptyFactValue } from "./localization.js";
import { summarizeTimeZone } from "./time-zone.js";
import { getStateFlagPath } from "./view-renderer.js";
import {
  STATE_NAMES,
  STATE_REGIONS,
  WORLD_POPULATION,
  bearingDegrees,
  compassPoint,
  distanceKm,
  getCapitalGeo,
  utcOffsetMinutes,
} from "./compare-geo.js";

// Facts comparison: any two picks side by side, across lists (a German
// state against a country anywhere). Sections, top to bottom:
//   header cards + swap, relationship chips, ratio tiles (optionally as a
//   guessing quiz) with the areas to scale, distance & time between the
//   capitals, both names in all three languages, short portraits, and every
//   remaining field row by row.

const QUIZ_STORAGE_KEY = "germancro.factsCompareQuiz";
const WORD_LANGUAGES = [["de", "Deutsch"], ["hr", "Hrvatski"], ["en", "English"]];

function readQuizPreference() {
  try {
    return window.localStorage?.getItem(QUIZ_STORAGE_KEY) === "1";
  } catch {
    return false;
  }
}

function writeQuizPreference(on) {
  try {
    window.localStorage?.setItem(QUIZ_STORAGE_KEY, on ? "1" : "0");
  } catch {
    // Private mode: the toggle still works for this visit.
  }
}

function asList(value) {
  return Array.isArray(value) ? value.filter(isNonEmptyFactValue) : [];
}

function node(tagName, className = "", text = null) {
  const element = document.createElement(tagName);
  if (className) {
    element.className = className;
  }
  if (text !== null && text !== undefined) {
    element.textContent = text;
  }
  return element;
}

function sameText(a, b) {
  return isNonEmptyFactValue(a) && String(a).trim().toLowerCase() === String(b ?? "").trim().toLowerCase();
}

function firstSentences(text, count = 2) {
  const sentences = String(text || "").match(/[^.!?]+[.!?]+(\s|$)/g);
  return sentences ? sentences.slice(0, count).join("").trim() : String(text || "").trim();
}

export function createFactsComparisonRenderer({ t, getLocale, getLocaleBundle, translator }) {
  const {
    getLocalizedCountryNameById,
    translateFactScalar,
    translateFactList,
    translateFactQuantity,
    translateFactYear,
    translateFactTimeZone,
    getEuropeanStateForm,
    getWorldStateForm,
    buildStateOverview,
    buildCountryOverview,
  } = translator;

  let quizOn = readQuizPreference();
  let lastRender = null;

  const languageTag = () => ({ hr: "hr-HR", en: "en-GB" }[getLocale()] || "de-DE");
  const formatNumber = (value, options = {}) => new Intl.NumberFormat(languageTag(), options).format(value);
  const formatInt = (value) => formatNumber(value, { maximumFractionDigits: 0 });
  const formatRatio = (ratio) => `${formatNumber(ratio, { maximumFractionDigits: ratio < 10 ? 1 : 0 })}×`;

  // ── Profiles ──────────────────────────────────────────────────────────
  function nameIn(locale, list, data) {
    if (list === "germany") {
      return STATE_NAMES[data.id]?.[locale] || data.name || "";
    }
    return getLocaleBundle(locale)?.facts?.names?.countries?.[data.id] || data.name || "";
  }

  function capitalIn(locale, data) {
    return lookupFactTerm(data.capital, locale) || data.capital || "";
  }

  function getProfile({ list, data }, germany = {}) {
    const isState = list === "germany";
    const locale = getLocale();
    const germanyName = t("facts.names.germany");
    // A state shares Germany's currency, language, clock, dialling code,
    // domain and memberships.
    const source = isState ? germany : data;
    const neighbors = asList(isState ? data.neighboring_states : data.neighboring_countries);
    return {
      list,
      id: data.id,
      data,
      isState,
      name: isState ? nameIn(locale, list, data) : getLocalizedCountryNameById(data.id, data.name || ""),
      rawName: data.name || "",
      flag: isState ? getStateFlagPath(data.id) : data.flag_image || "",
      capital: translateFactScalar(data.capital),
      kindLine: isState
        ? `${t("facts.compare.germanState")} · ${germanyName}`
        : translateFactScalar(data.region),
      population: parseFactNumber(data.population),
      area: parseFactNumber(data.area_km2),
      populationText: translateFactQuantity(data.population),
      areaText: translateFactQuantity(data.area_km2),
      neighbors,
      borderCountries: isState ? asList(data.bordering_countries) : neighbors,
      fields: {
        capital: translateFactScalar(data.capital),
        largestCity: isState ? translateFactScalar(data.largest_city) : "",
        region: isState
          ? STATE_REGIONS[data.region]?.[locale] || `${translateFactScalar(data.region)} · ${germanyName}`
          : translateFactScalar(data.region),
        status: isState
          ? translateFactScalar(data.state_type)
          : list === "world"
            ? getWorldStateForm(data.id, data.state_form)
            : getEuropeanStateForm(data.id, data.state_form),
        currency: translateFactScalar(source?.currency),
        language: translateFactScalar(source?.language),
        // Germany's data says "MEZ / MESZ"; written as an offset it lines up
        // with the countries' values (Austria: UTC+01:00).
        timeZone: translateFactTimeZone(summarizeTimeZone(isState ? "UTC+01:00" : source?.time_zone)),
        callingCode: source?.calling_code || "",
        internetTld: source?.internet_tld || "",
        landlocked: isState ? "" : translateFactScalar(data.landlocked),
        joined: isState ? translateFactYear(data.joined_or_founded) : "",
      },
      landlocked: !isState && data.landlocked === "Ja",
      context: (isState
        ? getPlaceContext("germany", "deutschland", locale)
        : getPlaceContext("country", data.id, locale)).map(({ label }) => label),
      overview: firstSentences(isState ? buildStateOverview(data) : buildCountryOverview(data)),
      geo: getCapitalGeo(data.id),
    };
  }

  function getFieldRows(a, b) {
    const statusLabel = a.isState && b.isState ? t("facts.fields.stateType") : t("facts.fields.stateForm");
    const germanState = t("facts.compare.germanState");
    const statusValue = (profile) => {
      const status = profile.fields.status;
      if (!profile.isState || (a.isState && b.isState)) {
        return status;
      }
      return String(status).toLowerCase().includes(germanState.toLowerCase()) ? status : `${germanState} (${status})`;
    };
    return [
      ["capital", t("facts.fields.capital"), a.fields.capital, b.fields.capital],
      ["largestCity", t("facts.fields.largestCity"), a.fields.largestCity, b.fields.largestCity],
      ["region", t("facts.fields.region"), a.fields.region, b.fields.region],
      ["status", statusLabel, statusValue(a), statusValue(b)],
      ["currency", t("facts.fields.currency"), a.fields.currency, b.fields.currency],
      ["language", t("facts.fields.language"), a.fields.language, b.fields.language],
      ["timeZone", t("facts.fields.timeZone"), a.fields.timeZone, b.fields.timeZone],
      ["callingCode", t("facts.fields.callingCode"), a.fields.callingCode, b.fields.callingCode],
      ["internetTld", t("facts.fields.internetTld"), a.fields.internetTld, b.fields.internetTld],
      ["landlocked", t("facts.fields.landlocked"), a.fields.landlocked, b.fields.landlocked],
      ["joined", t("facts.fields.joined"), a.fields.joined, b.fields.joined],
    ].filter(([, , valueA, valueB]) => isNonEmptyFactValue(valueA) || isNonEmptyFactValue(valueB));
  }

  // ── Header ────────────────────────────────────────────────────────────
  function createSide(profile, side, onRemove) {
    const sideEl = node("div", `facts-compare-side is-${side}`);
    const tag = node("span", "facts-compare-tag", side === "a" ? "1" : "2");
    tag.setAttribute("aria-hidden", "true");

    const stage = node("div", "facts-compare-stage");
    if (isNonEmptyFactValue(profile.flag)) {
      const flag = node("img", "facts-compare-flag");
      flag.src = profile.flag;
      flag.alt = "";
      flag.decoding = "async";
      stage.appendChild(flag);
    }

    sideEl.append(tag, stage, node("div", "facts-compare-name", profile.name));
    if (isNonEmptyFactValue(profile.kindLine)) {
      sideEl.appendChild(node("div", "facts-compare-kind", profile.kindLine));
    }
    if (isNonEmptyFactValue(profile.capital)) {
      sideEl.appendChild(node("div", "facts-compare-capital", profile.capital));
    }

    const removeBtn = node("button", "facts-compare-remove", "×");
    removeBtn.type = "button";
    removeBtn.setAttribute("aria-label", t("facts.compare.remove", { name: profile.name }));
    removeBtn.title = t("facts.compare.remove", { name: profile.name });
    removeBtn.addEventListener("click", () => onRemove?.());
    sideEl.appendChild(removeBtn);
    return sideEl;
  }

  function createSwap(onSwap) {
    const swap = node("button", "facts-compare-swap");
    swap.type = "button";
    swap.setAttribute("aria-label", t("facts.compare.swap"));
    swap.title = t("facts.compare.swap");
    const icon = node("span", "facts-compare-swap-icon", "⇄");
    const vs = node("span", "facts-compare-swap-vs", t("facts.compare.vs"));
    icon.setAttribute("aria-hidden", "true");
    vs.setAttribute("aria-hidden", "true");
    swap.append(icon, vs);
    swap.addEventListener("click", () => onSwap?.());
    return swap;
  }

  // ── Relationship chips ───────────────────────────────────────────────
  function createInsights(a, b, rows) {
    const insights = node("div", "facts-compare-insights");
    const add = (text, modifier = "") => insights.appendChild(node("span", `facts-compare-insight${modifier ? ` ${modifier}` : ""}`, text));

    const adjacent = a.isState === b.isState
      ? a.neighbors.includes(b.rawName) || b.neighbors.includes(a.rawName)
      : (a.isState ? a.borderCountries.includes(b.rawName) : b.borderCountries.includes(a.rawName));
    if (adjacent) {
      add(t("facts.compare.adjacent"), "is-adjacent");
    }

    const shared = a.isState && b.isState
      ? a.neighbors.filter((item) => b.neighbors.includes(item))
      : a.borderCountries.filter((item) => b.borderCountries.includes(item));
    if (shared.length) {
      add(`${t("facts.compare.sharedNeighbors")}: ${translateFactList(shared).join(", ")}`);
    }

    const common = rows
      .filter(([key, , valueA, valueB]) => key !== "capital" && key !== "largestCity" && key !== "joined"
        && (key !== "landlocked" || (a.landlocked && b.landlocked))
        && sameText(valueA, valueB))
      .map(([, label]) => label);
    if (common.length) {
      add(`${t("facts.compare.inCommon")}: ${common.join(", ")}`, "is-common");
    }
    return insights.children.length ? insights : null;
  }

  // ── Section frame ────────────────────────────────────────────────────
  function createSection(title, className, extra = null) {
    const section = node("section", `facts-compare-section ${className}`);
    const head = node("div", "facts-compare-section-head");
    head.appendChild(node("h3", "facts-compare-section-title", title));
    if (extra) {
      head.appendChild(extra);
    }
    section.appendChild(head);
    return section;
  }

  // ── Ratio tiles (and quiz) ───────────────────────────────────────────
  function createStat({ key, label, question, a, b, valueA, valueB, textA, textB }, quiz) {
    const ratio = Math.max(valueA, valueB) / Math.max(1e-9, Math.min(valueA, valueB));
    const lead = ratio < 1.02 ? "tie" : valueA > valueB ? "a" : "b";

    const stat = node("div", "facts-compare-stat");
    stat.dataset.lead = lead;
    stat.dataset.key = key;
    stat.appendChild(node("div", "facts-compare-stat-label", label));

    const result = node("div", "facts-compare-stat-result");
    const head = node("div", "facts-compare-stat-head");
    head.append(
      node("span", "facts-compare-stat-ratio", lead === "tie" ? "≈" : formatRatio(ratio)),
      node("span", "facts-compare-stat-leader", lead === "tie" ? t("facts.compare.equal") : lead === "a" ? a.name : b.name),
    );

    const split = node("div", "facts-compare-split");
    const total = valueA + valueB;
    split.style.setProperty("--share-a", String(Math.min(0.985, Math.max(0.015, total > 0 ? valueA / total : 0.5))));
    split.setAttribute("aria-hidden", "true");
    split.append(node("span"), node("span"));

    const values = node("div", "facts-compare-stat-values");
    values.append(node("span", "facts-compare-stat-value is-a", textA), node("span", "facts-compare-stat-value is-b", textB));
    result.append(head, split, values);

    if (quiz) {
      stat.dataset.quiz = "open";
      const ask = node("div", "facts-compare-quiz");
      ask.appendChild(node("div", "facts-compare-quiz-q", question));
      const answers = node("div", "facts-compare-quiz-answers");
      [["a", a], ["b", b]].forEach(([side, profile]) => {
        const answer = node("button", `facts-compare-quiz-answer is-${side}`, profile.name);
        answer.type = "button";
        answer.addEventListener("click", () => {
          const right = lead === "tie" || lead === side;
          stat.dataset.quiz = "done";
          stat.dataset.verdict = right ? "right" : "wrong";
          verdict.textContent = right ? t("facts.compare.quizRight") : t("facts.compare.quizWrong");
          quiz.onAnswer(key);
        });
        answers.appendChild(answer);
      });
      ask.appendChild(answers);
      const verdict = node("div", "facts-compare-quiz-verdict");
      verdict.setAttribute("aria-live", "polite");
      stat.append(ask, verdict);
    }

    stat.appendChild(result);
    return stat;
  }

  // Both areas to scale: discs on a shared baseline, the larger behind.
  function createSize(a, b) {
    const card = node("figure", "facts-compare-size");
    const stage = node("div", "facts-compare-size-stage");
    stage.setAttribute("role", "img");
    stage.setAttribute("aria-label", `${t("facts.compare.sizeTitle")}: ${a.name} ${a.areaText}, ${b.name} ${b.areaText}`);
    const max = Math.max(a.area, b.area);
    [["a", a.area], ["b", b.area]]
      .sort((left, right) => right[1] - left[1])
      .forEach(([side, area]) => {
        const disc = node("span", `facts-compare-disc is-${side}`);
        disc.style.setProperty("--d", String(Math.max(0.03, Math.sqrt(area / max))));
        stage.appendChild(disc);
      });
    const legend = node("div", "facts-compare-size-legend");
    legend.append(node("span", "facts-compare-size-key is-a", a.name), node("span", "facts-compare-size-key is-b", b.name));
    card.append(node("figcaption", "facts-compare-size-title", t("facts.compare.sizeTitle")), stage, legend);
    return card;
  }

  function createGlance(a, b) {
    const insightCopy = factsInsightCopy(getLocale());
    const items = [];
    if (a.population && b.population) {
      items.push({
        key: "population", label: t("facts.fields.population"), question: t("facts.compare.qPopulation"),
        valueA: a.population, valueB: b.population, textA: a.populationText, textB: b.populationText,
      });
    }
    if (a.area && b.area) {
      items.push({
        key: "area", label: t("facts.fields.area"), question: t("facts.compare.qArea"),
        valueA: a.area, valueB: b.area, textA: a.areaText, textB: b.areaText,
      });
    }
    if (a.population && b.population && a.area && b.area) {
      const densityA = a.population / a.area;
      const densityB = b.population / b.area;
      items.push({
        key: "density", label: insightCopy.density, question: t("facts.compare.qDensity"),
        valueA: densityA, valueB: densityB,
        textA: `${formatInt(densityA)} ${insightCopy.people}`, textB: `${formatInt(densityB)} ${insightCopy.people}`,
      });
    }
    // Neighbour counts only within the German states or within Europe: the
    // world list names a handful of neighbours, not all of them.
    if (a.list === b.list && a.list !== "world" && a.neighbors.length && b.neighbors.length) {
      items.push({
        key: "neighbors",
        label: a.isState ? t("facts.lists.neighborStates") : t("facts.fields.bordersCount"),
        question: t("facts.compare.qNeighbors"),
        valueA: a.neighbors.length, valueB: b.neighbors.length,
        textA: formatInt(a.neighbors.length), textB: formatInt(b.neighbors.length),
      });
    }
    if (!items.length) {
      return null;
    }

    // Quiz: the tiles ask first and reveal on an answer; the area figure
    // stays veiled until the area question is answered.
    const toggle = node("button", "facts-compare-quiz-toggle", t("facts.compare.quiz"));
    toggle.type = "button";
    toggle.setAttribute("aria-pressed", String(quizOn));
    toggle.addEventListener("click", () => {
      quizOn = !quizOn;
      writeQuizPreference(quizOn);
      if (lastRender) {
        renderComparison(...lastRender);
      }
    });
    const score = node("span", "facts-compare-quiz-score");
    score.setAttribute("aria-live", "polite");
    const extra = node("div", "facts-compare-section-tools");
    extra.append(score, toggle);

    const section = createSection(t("facts.compare.glance"), "is-glance", extra);
    const glance = node("div", "facts-compare-glance");
    const stats = node("div", "facts-compare-stats");
    const size = a.area && b.area ? createSize(a, b) : null;

    let answered = 0;
    let right = 0;
    const updateScore = () => {
      score.textContent = quizOn ? t("facts.compare.quizScore", { n: right, total: items.length }) : "";
    };
    const quiz = quizOn
      ? {
          onAnswer: (key) => {
            answered += 1;
            right = stats.querySelectorAll('[data-verdict="right"]').length;
            updateScore();
            if (key === "area") {
              size?.classList.remove("is-veiled");
            }
            if (answered === items.length) {
              section.classList.add("is-quiz-done");
            }
          },
        }
      : null;
    items.forEach((item) => stats.appendChild(createStat({ ...item, a, b }, quiz)));
    if (quizOn && size) {
      size.classList.add("is-veiled");
    }
    updateScore();
    section.classList.toggle("is-quiz", quizOn);

    glance.appendChild(stats);
    if (size) {
      glance.appendChild(size);
    }
    section.appendChild(glance);
    return section;
  }

  // ── Distance & time ──────────────────────────────────────────────────
  function createTravel(a, b) {
    if (!a.geo || !b.geo) {
      return null;
    }
    const section = createSection(t("facts.compare.travel"), "is-travel");
    const grid = node("div", "facts-compare-travel");
    const capitalA = capitalIn(getLocale(), a.data) || a.capital;
    const capitalB = capitalIn(getLocale(), b.data) || b.capital;

    // Distance, direction, latitude.
    const km = distanceKm(a.geo, b.geo);
    const distance = node("div", "facts-compare-card is-distance");
    distance.appendChild(node("div", "facts-compare-card-label", t("facts.compare.distance")));
    distance.appendChild(node("div", "facts-compare-card-big", `${formatInt(km)} km`));
    const route = node("div", "facts-compare-route");
    route.append(node("span", "facts-compare-route-a", capitalA), node("span", "facts-compare-route-line"), node("span", "facts-compare-route-b", capitalB));
    distance.appendChild(route);
    const meta = node("div", "facts-compare-card-meta");
    if (km >= 150) {
      meta.appendChild(node("span", "", t("facts.compare.flight", { h: formatNumber(Math.max(1, km / 800 + 0.5), { maximumFractionDigits: km < 2400 ? 1 : 0 }) })));
    }
    if (km >= 5) {
      const bearing = bearingDegrees(a.geo, b.geo);
      const directions = t("facts.compare.directions").split("|");
      const direction = node("span", "facts-compare-direction");
      const arrow = node("span", "facts-compare-direction-arrow", "↑");
      arrow.style.setProperty("--bearing", `${Math.round(bearing)}deg`);
      arrow.setAttribute("aria-hidden", "true");
      direction.append(arrow, node("span", "", `${t("facts.compare.direction")}: ${directions[compassPoint(bearing)] || ""}`));
      meta.appendChild(direction);
    }
    const latitude = (geo) => `${formatNumber(Math.abs(geo.lat), { maximumFractionDigits: 1 })}° ${geo.lat >= 0 ? "N" : "S"}`;
    meta.appendChild(node("span", "", `${latitude(a.geo)} · ${latitude(b.geo)}`));
    distance.appendChild(meta);
    grid.appendChild(distance);

    // Live local time in both capitals.
    const clocks = node("div", "facts-compare-card is-clocks");
    clocks.appendChild(node("div", "facts-compare-card-label", t("facts.compare.clock")));
    const clockRow = node("div", "facts-compare-clocks");
    const makeClock = (side, capital, geo) => {
      const clock = node("div", `facts-compare-clock is-${side}`);
      const time = node("div", "facts-compare-clock-time");
      clock.append(time, node("div", "facts-compare-clock-city", capital));
      return { clock, time, geo };
    };
    const clockA = makeClock("a", capitalA, a.geo);
    const clockB = makeClock("b", capitalB, b.geo);
    clockRow.append(clockA.clock, clockB.clock);
    const diff = node("div", "facts-compare-card-meta is-diff");
    clocks.append(clockRow, diff);
    const tick = () => {
      const now = new Date();
      [clockA, clockB].forEach(({ time, geo }) => {
        try {
          time.textContent = new Intl.DateTimeFormat(languageTag(), { hour: "2-digit", minute: "2-digit", timeZone: geo.timeZone }).format(now);
        } catch {
          time.textContent = "—";
        }
      });
      const offsetA = utcOffsetMinutes(a.geo.timeZone, now);
      const offsetB = utcOffsetMinutes(b.geo.timeZone, now);
      if (offsetA === null || offsetB === null) {
        diff.textContent = "";
        return;
      }
      const delta = (offsetB - offsetA) / 60;
      diff.textContent = delta === 0
        ? t("facts.compare.sameTime")
        : t("facts.compare.timeDiff", { sign: delta > 0 ? "+" : "−", h: formatNumber(Math.abs(delta), { maximumFractionDigits: 2 }) });
    };
    tick();
    const timer = window.setInterval(() => {
      if (!clocks.isConnected) {
        window.clearInterval(timer);
        return;
      }
      tick();
    }, 20000);
    grid.appendChild(clocks);

    // Share of everyone on Earth.
    if (a.population && b.population) {
      const share = node("div", "facts-compare-card is-share");
      share.appendChild(node("div", "facts-compare-card-label", t("facts.compare.share")));
      const maxShare = Math.max(a.population, b.population) / WORLD_POPULATION;
      [["a", a], ["b", b]].forEach(([side, profile]) => {
        const fraction = profile.population / WORLD_POPULATION;
        const row = node("div", `facts-compare-share is-${side}`);
        const top = node("div", "facts-compare-share-top");
        top.append(
          node("span", "facts-compare-share-name", profile.name),
          node("span", "facts-compare-share-value", `${formatNumber(fraction * 100, { maximumSignificantDigits: 2 })} %`),
        );
        const bar = node("div", "facts-compare-share-bar");
        const fill = node("span");
        fill.style.setProperty("--w", String(Math.max(0.006, fraction / maxShare)));
        bar.appendChild(fill);
        row.append(top, bar);
        share.appendChild(row);
      });
      grid.appendChild(share);
    }

    section.appendChild(grid);
    return section;
  }

  // ── Names in all three languages ─────────────────────────────────────
  function createWords(a, b) {
    const section = createSection(t("facts.compare.words"), "is-words");
    const table = node("div", "facts-compare-words");
    table.setAttribute("role", "table");
    const header = node("div", "facts-compare-words-row is-head");
    header.setAttribute("role", "row");
    header.appendChild(node("span", "facts-compare-words-cell"));
    WORD_LANGUAGES.forEach(([code, label]) => {
      const cell = node("span", "facts-compare-words-cell is-lang", label);
      cell.dataset.lang = code;
      cell.setAttribute("role", "columnheader");
      header.appendChild(cell);
    });
    table.appendChild(header);

    const rows = [
      ["a", t("facts.compare.wordsName"), (locale) => nameIn(locale, a.list, a.data)],
      ["b", t("facts.compare.wordsName"), (locale) => nameIn(locale, b.list, b.data)],
      ["a", t("facts.compare.wordsCapital"), (locale) => capitalIn(locale, a.data)],
      ["b", t("facts.compare.wordsCapital"), (locale) => capitalIn(locale, b.data)],
    ];
    rows.forEach(([side, label, valueIn]) => {
      const row = node("div", `facts-compare-words-row is-${side}`);
      row.setAttribute("role", "row");
      const head = node("span", "facts-compare-words-cell is-label", label);
      head.setAttribute("role", "rowheader");
      row.appendChild(head);
      WORD_LANGUAGES.forEach(([code]) => {
        const cell = node("span", "facts-compare-words-cell", valueIn(code));
        cell.lang = code;
        cell.dataset.lang = code;
        cell.setAttribute("role", "cell");
        row.appendChild(cell);
      });
      table.appendChild(row);
    });
    section.appendChild(table);
    return section;
  }

  // ── Short portraits ──────────────────────────────────────────────────
  function createPortraits(a, b) {
    if (!isNonEmptyFactValue(a.overview) && !isNonEmptyFactValue(b.overview)) {
      return null;
    }
    const section = createSection(t("facts.compare.portrait"), "is-portraits");
    const grid = node("div", "facts-compare-portraits");
    [["a", a], ["b", b]].forEach(([side, profile]) => {
      const card = node("article", `facts-compare-portrait is-${side}`);
      card.append(node("h4", "facts-compare-portrait-name", profile.name), node("p", "facts-compare-portrait-text", profile.overview || "—"));
      grid.appendChild(card);
    });
    section.appendChild(grid);
    return section;
  }

  // ── Detail rows ──────────────────────────────────────────────────────
  function createRow(label, valueA, valueB) {
    const row = node("div", "facts-compare-row");
    const equal = sameText(valueA, valueB);
    row.classList.toggle("is-equal", equal);
    const labelEl = node("div", "facts-compare-label", label);
    if (equal) {
      labelEl.appendChild(node("span", "facts-compare-same", t("facts.compare.equal")));
    }
    const cell = (side, value) => {
      const cellEl = node("div", `facts-compare-cell is-${side}`);
      cellEl.appendChild(node("span", "facts-compare-value", isNonEmptyFactValue(value) ? String(value) : "—"));
      return cellEl;
    };
    row.append(cell("a", valueA), labelEl, cell("b", valueB));
    return row;
  }

  function createChipsRow(label, itemsA, itemsB) {
    const shared = new Set(itemsA.filter((item) => itemsB.includes(item)));
    const row = node("div", "facts-compare-row is-chips");
    const cell = (side, items) => {
      const cellEl = node("div", `facts-compare-cell is-${side}`, items.length ? null : "—");
      items.forEach((item) => {
        const chip = node("span", "facts-compare-chip", item);
        chip.classList.toggle("is-shared", shared.has(item));
        cellEl.appendChild(chip);
      });
      return cellEl;
    };
    row.append(cell("a", itemsA), node("div", "facts-compare-label", label), cell("b", itemsB));
    return row;
  }

  function createDetails(a, b, rows) {
    const section = createSection(t("facts.compare.details"), "is-details");
    const list = node("div", "facts-compare-rows");
    rows.forEach(([key, label, valueA, valueB]) => {
      const row = createRow(label, valueA, valueB);
      row.dataset.field = key;
      list.appendChild(row);
    });
    if (a.context.length || b.context.length) {
      list.appendChild(createChipsRow(t("facts.compare.memberships"), a.context, b.context));
    }
    section.appendChild(list);
    return section;
  }

  // ── Render ────────────────────────────────────────────────────────────
  function renderComparison(pickA, pickB, options = {}) {
    lastRender = [pickA, pickB, options];
    const { germany = {}, onRemove, onSwap } = options;
    const a = getProfile(pickA, germany);
    const b = getProfile(pickB, germany);
    const rows = getFieldRows(a, b);

    factsContentEl.innerHTML = "";
    const view = node("div", "facts-view facts-compare");
    view.setAttribute("aria-label", t("facts.compare.title", { a: a.name, b: b.name }));

    const head = node("div", "facts-compare-head");
    head.append(createSide(a, "a", () => onRemove?.(pickA)), createSwap(onSwap), createSide(b, "b", () => onRemove?.(pickB)));
    view.appendChild(head);

    [
      createInsights(a, b, rows),
      createGlance(a, b),
      createTravel(a, b),
      createWords(a, b),
      createPortraits(a, b),
      createDetails(a, b, rows),
    ].forEach((part) => {
      if (part) {
        view.appendChild(part);
      }
    });

    factsContentEl.appendChild(view);
  }

  return { renderComparison };
}
