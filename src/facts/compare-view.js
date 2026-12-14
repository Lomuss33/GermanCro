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
//   the two halves facing each other + swap, relationship notes, mirrored
//   number rows (a guessing quiz when the panel's Quiz switch is on) with
//   the areas to scale, distance & time between the
//   capitals, both names in all three languages, short portraits, and every
//   remaining field row by row.

// Fields that name the place outright: hidden in the panel's blind mode.
const BLIND_FIELDS = new Set(["capital", "largestCity", "internetTld"]);
const WORD_LANGUAGES = [["de", "Deutsch"], ["hr", "Hrvatski"], ["en", "English"]];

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

export function createFactsComparisonRenderer({ t, getLocale, getLocaleBundle, translator, isQuizOn }) {
  let quizHooks = null;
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

  // ── Header: two halves around a centre axis ──────────────────────────
  function createSide(profile, side, onRemove) {
    const sideEl = node("div", `facts-compare-side is-${side}`);

    const flagBox = node("div", "facts-compare-stage");
    if (isNonEmptyFactValue(profile.flag)) {
      const flag = node("img", "facts-compare-flag");
      flag.src = profile.flag;
      flag.alt = "";
      flag.decoding = "async";
      flagBox.appendChild(flag);
    }
    sideEl.appendChild(flagBox);

    if (isNonEmptyFactValue(profile.kindLine)) {
      sideEl.appendChild(node("div", "facts-compare-kind", profile.kindLine));
    }
    sideEl.appendChild(node("h3", "facts-compare-name", profile.name));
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

  function createAxis(onSwap) {
    const axis = node("div", "facts-compare-axis");
    const vs = node("span", "facts-compare-vs", t("facts.compare.vs"));
    vs.setAttribute("aria-hidden", "true");
    const swap = node("button", "facts-compare-swap", "⇄");
    swap.type = "button";
    swap.setAttribute("aria-label", t("facts.compare.swap"));
    swap.title = t("facts.compare.swap");
    swap.addEventListener("click", () => onSwap?.());
    axis.append(vs, swap);
    return axis;
  }

  // ── Relationship notes: plain lines, no chips ────────────────────────
  function createInsights(a, b, rows) {
    const notes = node("ul", "facts-compare-notes");
    const add = (text, modifier = "") => notes.appendChild(node("li", `facts-compare-note${modifier ? ` ${modifier}` : ""}`, text));

    const adjacent = a.isState === b.isState
      ? a.neighbors.includes(b.rawName) || b.neighbors.includes(a.rawName)
      : (a.isState ? a.borderCountries.includes(b.rawName) : b.borderCountries.includes(a.rawName));
    if (adjacent) {
      add(t("facts.compare.adjacent"), "is-key");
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
      add(`${t("facts.compare.inCommon")}: ${common.join(", ")}`);
    }
    return notes.children.length ? notes : null;
  }

  // ── Section frame: title, a rule, optional tools ─────────────────────
  function createSection(title, className, extra = null) {
    const section = node("section", `facts-compare-section ${className}`);
    const head = node("div", "facts-compare-section-head");
    head.append(node("h3", "facts-compare-section-title", title), node("span", "facts-compare-section-rule"));
    if (extra) {
      head.appendChild(extra);
    }
    section.appendChild(head);
    return section;
  }

  // ── Metric rows: value | label + ratio | value, bars from the centre ─
  function createMetric({ key, label, question, a, b, valueA, valueB, textA, textB }, quiz) {
    const ratio = Math.max(valueA, valueB) / Math.max(1e-9, Math.min(valueA, valueB));
    const lead = ratio < 1.02 ? "tie" : valueA > valueB ? "a" : "b";
    const max = Math.max(valueA, valueB);

    const row = node("div", "facts-compare-metric");
    row.dataset.lead = lead;
    row.dataset.key = key;

    const valueCell = (side, text, profile) => {
      const cell = node("div", `facts-compare-metric-value is-${side}`);
      cell.appendChild(node("span", "facts-compare-metric-num", text));
      if (quiz) {
        const guess = node("button", `facts-compare-guess is-${side}`);
        guess.type = "button";
        guess.dataset.side = side;
        if (isNonEmptyFactValue(profile.flag)) {
          const flag = node("img", "facts-compare-guess-flag");
          flag.src = profile.flag;
          flag.alt = "";
          flag.decoding = "async";
          guess.appendChild(flag);
        }
        guess.appendChild(node("span", "facts-compare-guess-name", profile.name));
        guess.setAttribute("aria-label", quiz.blind ? `${question} ${side === "a" ? "1" : "2"}` : `${question} ${profile.name}`);
        guess.addEventListener("click", () => answer(side));
        cell.appendChild(guess);
      }
      return cell;
    };

    const mid = node("div", "facts-compare-metric-mid");
    mid.appendChild(node("div", "facts-compare-metric-label", label));
    const ratioEl = node("div", "facts-compare-metric-ratio");
    if (lead === "tie") {
      ratioEl.textContent = `≈ ${t("facts.compare.equal")}`;
    } else {
      ratioEl.append(
        node("span", "facts-compare-metric-arrow is-a", lead === "a" ? "◀" : ""),
        node("span", "", formatRatio(ratio)),
        node("span", "facts-compare-metric-arrow is-b", lead === "b" ? "▶" : ""),
      );
    }
    mid.appendChild(ratioEl);
    const verdict = node("div", "facts-compare-verdict");
    // restored: an answer given before a re-render (language switch, swap)
    // is shown again without counting twice or animating.
    const answer = (side, restored = false) => {
      if (row.dataset.quiz === "done") {
        return;
      }
      const right = lead === "tie" || lead === side;
      row.dataset.quiz = "done";
      row.dataset.verdict = right ? "right" : "wrong";
      row.dataset.guess = side;
      if (restored) {
        row.dataset.restored = "";
      }
      row.querySelectorAll(".facts-compare-guess").forEach((button) => {
        button.disabled = true;
        button.classList.toggle("is-picked", button.dataset.side === side);
        button.classList.toggle("is-correct", lead === "tie" || button.dataset.side === lead);
      });
      verdict.textContent = right ? `✓ ${t("facts.compare.quizRight")}` : `✗ ${t("facts.compare.quizWrong")}`;
      quiz.onAnswer(key, right, side === "a" ? a : b, restored);
    };
    if (quiz) {
      mid.appendChild(node("div", "facts-compare-question", question));
      verdict.setAttribute("aria-live", "polite");
      mid.appendChild(verdict);
      row.dataset.quiz = "open";
    }

    const bars = node("div", "facts-compare-bars");
    bars.setAttribute("aria-hidden", "true");
    [["a", valueA], ["b", valueB]].forEach(([side, value]) => {
      const half = node("span", `facts-compare-bar is-${side}`);
      const fill = node("span");
      fill.style.setProperty("--w", String(max > 0 ? Math.max(0.004, value / max) : 0));
      half.appendChild(fill);
      bars.appendChild(half);
    });

    row.append(valueCell("a", textA, a), mid, valueCell("b", textB, b), bars);
    const saved = quiz?.savedPick?.(key);
    if (saved) {
      answer(saved === `${a.list}:${a.id}` ? "a" : "b", true);
    }
    return row;
  }

  // Both areas to scale: two squares on one baseline.
  function createScale(a, b) {
    const figure = node("figure", "facts-compare-scale");
    const stage = node("div", "facts-compare-scale-stage");
    stage.setAttribute("role", "img");
    stage.setAttribute("aria-label", `${t("facts.compare.sizeTitle")}: ${a.name} ${a.areaText}, ${b.name} ${b.areaText}`);
    const max = Math.max(a.area, b.area);
    [["a", a], ["b", b]].forEach(([side, profile]) => {
      const column = node("div", `facts-compare-scale-item is-${side}`);
      const square = node("span", "facts-compare-square");
      square.style.setProperty("--s", String(Math.max(0.012, Math.sqrt(profile.area / max))));
      column.append(square, node("span", "facts-compare-scale-name", profile.name), node("span", "facts-compare-scale-area", profile.areaText));
      stage.appendChild(column);
    });
    figure.append(stage, node("figcaption", "facts-compare-scale-caption", t("facts.compare.sizeTitle")));
    return figure;
  }

  function createNumbers(a, b) {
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

    // Quiz (switched in the panel header): each row asks first (tap a side),
    // then reveals; the scale stays veiled until the area question is answered.
    const quizOn = Boolean(isQuizOn?.());
    const score = node("span", "facts-compare-quiz-score");
    score.setAttribute("aria-live", "polite");
    const dots = node("span", "facts-quiz-dots");
    dots.setAttribute("aria-hidden", "true");
    if (quizOn) {
      items.forEach((item) => {
        const dot = node("span", "facts-quiz-dot");
        dot.dataset.key = item.key;
        dots.appendChild(dot);
      });
    }
    const tools = node("div", "facts-compare-section-tools");
    tools.append(dots, score);

    const section = createSection(t("facts.compare.glance"), "is-numbers", tools);
    const metrics = node("div", "facts-compare-metrics");
    const scale = a.area && b.area ? createScale(a, b) : null;

    let answered = 0;
    const updateScore = () => {
      const right = metrics.querySelectorAll('[data-verdict="right"]').length;
      score.textContent = quizOn ? t("facts.compare.quizScore", { n: right, total: items.length }) : "";
    };
    const quiz = quizOn
      ? {
          blind: Boolean(quizHooks?.isBlind?.()),
          savedPick: (key) => quizHooks?.savedPick?.(key) || null,
          onAnswer: (key, right, guessed, restored) => {
            answered += 1;
            updateScore();
            const dot = dots.querySelector(`[data-key="${key}"]`);
            if (dot) {
              dot.dataset.state = right ? "right" : "wrong";
            }
            if (!restored) {
              quizHooks?.onAnswer?.(key, right, `${guessed.list}:${guessed.id}`);
            }
            if (key === "area") {
              scale?.classList.remove("is-veiled");
            }
            const done = answered === items.length;
            section.classList.toggle("is-quiz-done", done);
            if (done) {
              // Restored rows are built before they join the section.
              Promise.resolve().then(() => {
                if (!section.querySelector(".facts-quiz-result")) {
                  section.appendChild(createQuizResult(metrics.querySelectorAll('[data-verdict="right"]').length, items.length, restored));
                }
              });
            }
          },
        }
      : null;
    items.forEach((item) => metrics.appendChild(createMetric({ ...item, a, b }, quiz)));

    // Share of everyone on Earth: a revealed row after the quiz rows.
    if (a.population && b.population) {
      const percent = (profile) => `${formatNumber((profile.population / WORLD_POPULATION) * 100, { maximumSignificantDigits: 2 })} %`;
      metrics.appendChild(createMetric({
        key: "share", label: t("facts.compare.share"), a, b,
        valueA: a.population, valueB: b.population, textA: percent(a), textB: percent(b),
      }, null));
    }

    if (quizOn && scale && !metrics.querySelector('[data-key="area"][data-quiz="done"]')) {
      scale.classList.add("is-veiled");
    }
    updateScore();
    section.classList.toggle("is-quiz", quizOn);
    section.appendChild(metrics);
    if (scale) {
      section.appendChild(scale);
    }
    return section;
  }

  // The end of a duel: the score in big type and the way to the next one.
  function createQuizResult(right, total, quiet = false) {
    const result = node("div", "facts-quiz-result");
    result.dataset.grade = right === total ? "perfect" : right * 2 >= total ? "good" : "low";
    const headline = right === total
      ? t("facts.compare.quizPerfect")
      : right * 2 >= total ? t("facts.compare.quizGood") : t("facts.compare.quizLow");
    const copy = node("div", "facts-quiz-result-copy");
    copy.append(
      node("div", "facts-quiz-result-score", `${right}/${total}`),
      node("div", "facts-quiz-result-title", headline),
    );
    result.appendChild(copy);
    if (quizHooks?.onNext) {
      const next = node("button", "facts-quiz-next");
      next.type = "button";
      next.append(node("span", "facts-quiz-next-icon", "⚔️"), node("span", "", t("facts.modes.duelNext")));
      next.querySelector(".facts-quiz-next-icon").setAttribute("aria-hidden", "true");
      next.addEventListener("click", () => quizHooks.onNext());
      result.appendChild(next);
    }
    if (quiet) {
      result.dataset.restored = "";
      return result;
    }
    requestAnimationFrame(() => {
      if (result.getBoundingClientRect().bottom > window.innerHeight) {
        result.scrollIntoView({ block: "nearest", behavior: "smooth" });
      }
    });
    return result;
  }

  // ── Distance & time: a departures-board strip ────────────────────────
  function createTravel(a, b) {
    if (!a.geo || !b.geo) {
      return null;
    }
    const section = createSection(t("facts.compare.travel"), "is-travel");
    const board = node("div", "facts-compare-board");
    const capitalA = capitalIn(getLocale(), a.data) || a.capital;
    const capitalB = capitalIn(getLocale(), b.data) || b.capital;
    const latitude = (geo) => `${formatNumber(Math.abs(geo.lat), { maximumFractionDigits: 1 })}° ${geo.lat >= 0 ? "N" : "S"}`;

    const end = (side, capital, geo) => {
      const cell = node("div", `facts-compare-board-end is-${side}`);
      const time = node("div", "facts-compare-board-time");
      cell.append(node("div", "facts-compare-board-city", capital), time, node("div", "facts-compare-board-sub", latitude(geo)));
      return { cell, time, geo };
    };
    const endA = end("a", capitalA, a.geo);
    const endB = end("b", capitalB, b.geo);

    const km = distanceKm(a.geo, b.geo);
    const middle = node("div", "facts-compare-board-mid");
    middle.appendChild(node("div", "facts-compare-board-km", `${formatInt(km)} km`));
    const line = node("div", "facts-compare-board-line");
    if (km >= 5) {
      const arrow = node("span", "facts-compare-board-arrow", "↑");
      arrow.style.setProperty("--bearing", `${Math.round(bearingDegrees(a.geo, b.geo))}deg`);
      arrow.setAttribute("aria-hidden", "true");
      line.appendChild(arrow);
    }
    middle.appendChild(line);
    const details = [];
    if (km >= 5) {
      const directions = t("facts.compare.directions").split("|");
      details.push(`${t("facts.compare.direction")}: ${directions[compassPoint(bearingDegrees(a.geo, b.geo))] || ""}`);
    }
    if (km >= 150) {
      details.push(t("facts.compare.flight", { h: formatNumber(Math.max(1, km / 800 + 0.5), { maximumFractionDigits: km < 2400 ? 1 : 0 }) }));
    }
    middle.appendChild(node("div", "facts-compare-board-sub", details.join(" · ")));
    const diff = node("div", "facts-compare-board-diff");
    middle.appendChild(diff);

    board.append(endA.cell, middle, endB.cell);
    section.append(board, node("div", "facts-compare-board-caption", `${t("facts.compare.distance")} · ${t("facts.compare.clock")}`));

    const tick = () => {
      const now = new Date();
      [endA, endB].forEach(({ time, geo }) => {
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
      if (!board.isConnected) {
        window.clearInterval(timer);
        return;
      }
      tick();
    }, 20000);
    return section;
  }

  // ── Names in all three languages ─────────────────────────────────────
  function createWords(a, b) {
    const section = createSection(t("facts.compare.words"), "is-words");
    const table = node("table", "facts-compare-words");
    const thead = node("thead");
    const headRow = node("tr");
    headRow.appendChild(node("th", "facts-compare-words-corner"));
    WORD_LANGUAGES.forEach(([code, label]) => {
      const th = node("th", "facts-compare-words-lang", label);
      th.dataset.lang = code;
      th.scope = "col";
      headRow.appendChild(th);
    });
    thead.appendChild(headRow);
    const tbody = node("tbody");
    [
      ["a", t("facts.compare.wordsName"), (locale) => nameIn(locale, a.list, a.data)],
      ["a", t("facts.compare.wordsCapital"), (locale) => capitalIn(locale, a.data)],
      ["b", t("facts.compare.wordsName"), (locale) => nameIn(locale, b.list, b.data)],
      ["b", t("facts.compare.wordsCapital"), (locale) => capitalIn(locale, b.data)],
    ].forEach(([side, label, valueIn], index) => {
      const row = node("tr", `is-${side}${index === 2 ? " is-group-start" : ""}`);
      const th = node("th", "facts-compare-words-label", label);
      th.scope = "row";
      row.appendChild(th);
      WORD_LANGUAGES.forEach(([code]) => {
        const td = node("td", "", valueIn(code));
        td.lang = code;
        row.appendChild(td);
      });
      tbody.appendChild(row);
    });
    table.append(thead, tbody);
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
      const column = node("article", `facts-compare-portrait is-${side}`);
      column.append(node("h4", "facts-compare-portrait-name", profile.name), node("p", "facts-compare-portrait-text", profile.overview || "—"));
      grid.appendChild(column);
    });
    section.appendChild(grid);
    return section;
  }

  // ── Detail rows ──────────────────────────────────────────────────────
  function createRow(label, valueA, valueB) {
    const row = node("div", "facts-compare-row");
    const equal = sameText(valueA, valueB);
    row.classList.toggle("is-equal", equal);
    const cell = (side, value) => node("div", `facts-compare-cell is-${side}`, isNonEmptyFactValue(value) ? String(value) : "—");
    const labelEl = node("div", "facts-compare-label", label);
    if (equal) {
      row.append(labelEl, node("div", "facts-compare-cell is-both", String(valueA)));
      return row;
    }
    row.append(cell("a", valueA), labelEl, cell("b", valueB));
    return row;
  }

  // Memberships as plain text; shared ones bright, the rest dim.
  function createListRow(label, itemsA, itemsB) {
    const shared = new Set(itemsA.filter((item) => itemsB.includes(item)));
    const row = node("div", "facts-compare-row is-list");
    const cell = (side, items) => {
      const cellEl = node("div", `facts-compare-cell is-${side}`, items.length ? null : "—");
      items.forEach((item, index) => {
        if (index) {
          cellEl.append(" · ");
        }
        cellEl.appendChild(node("span", shared.has(item) ? "is-shared" : "", item));
      });
      return cellEl;
    };
    row.append(cell("a", itemsA), node("div", "facts-compare-label", label), cell("b", itemsB));
    return row;
  }

  // Differing values stay side by side; values both share collapse into
  // one compact tile grid instead of a tall stack of centred rows.
  function createDetails(a, b, rows) {
    const section = createSection(t("facts.compare.details"), "is-details");
    const list = node("div", "facts-compare-rows");
    const shared = node("div", "facts-compare-shared");
    rows.forEach(([key, label, valueA, valueB]) => {
      const equal = isNonEmptyFactValue(valueA) && sameText(valueA, valueB);
      const item = equal
        ? node("div", "facts-compare-shared-tile")
        : createRow(label, valueA, valueB);
      if (equal) {
        item.append(node("span", "facts-compare-shared-label", label), node("span", "facts-compare-shared-value", String(valueA)));
      }
      item.dataset.field = key;
      if (BLIND_FIELDS.has(key)) {
        item.dataset.blind = "";
      }
      (equal ? shared : list).appendChild(item);
    });
    if (a.context.length || b.context.length) {
      list.appendChild(createListRow(t("facts.compare.memberships"), a.context, b.context));
    }
    section.appendChild(list);
    if (shared.children.length) {
      const block = node("div", "facts-compare-shared-block");
      block.append(node("div", "facts-compare-shared-head", `= ${t("facts.compare.inCommon")}`), shared);
      section.appendChild(block);
    }
    return section;
  }

  // ── Render ────────────────────────────────────────────────────────────
  function renderComparison(pickA, pickB, options = {}) {
    const { germany = {}, onRemove, onSwap, quiz = null } = options;
    quizHooks = quiz;
    const a = getProfile(pickA, germany);
    const b = getProfile(pickB, germany);
    const rows = getFieldRows(a, b);

    factsContentEl.innerHTML = "";
    const view = node("div", "facts-view facts-compare");
    view.setAttribute("aria-label", t("facts.compare.title", { a: a.name, b: b.name }));

    const head = node("div", "facts-compare-head");
    head.append(createSide(a, "a", () => onRemove?.(pickA)), createAxis(onSwap), createSide(b, "b", () => onRemove?.(pickB)));
    view.appendChild(head);

    [
      createInsights(a, b, rows),
      createNumbers(a, b),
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
