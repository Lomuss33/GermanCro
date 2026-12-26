// The facts quiz: a round of five questions about the open list (German
// states, Europe or the world). Each question shows one fact about a hidden
// place and three places to choose from. Nothing on the card moves when you
// answer: the second fact (the tip, for half the points) and the panel
// about the place are there from the start, covered, and open in place.
// After an answer a tap anywhere (or Enter) moves on. Places you missed come
// back in a later round. It plays like the typing game: stats on top, a
// five-step track, keycaps 1–3, sparks for right answers, a shake for wrong.

import { foldText } from "../core/text.js";
import { fitTexts } from "../ui/fit-text.js";
import { buzz } from "../ui/haptics.js";
import { COUNTRY_NOTABLE_PEOPLE } from "./notable-people.js";
import { STATE_NOTABLE_PEOPLE } from "./config.js";
import { isNonEmptyFactValue } from "./localization.js";
import { holdScroll } from "../ui/scroll-floor.js";
import { LANGUAGE_FLAG_SOURCES } from "../ui/language-flags.js";
import {
  PLAYER_COLORS,
  SPEED_SECONDS,
  cleanName,
  isRoundRule,
  readQuizSettings,
  renderQuizSettings,
  sameRoundRules,
  writeQuizSettings,
} from "./quiz-settings.js?v=2026-12-17-quiztour1";

export const QUIZ_ROUND_LENGTH = 5;
const OPTION_COUNT = 3;
const POINTS_CLEAN = 2;
const POINTS_WITH_TIP = 1;
const RECENT_LIMIT = 10;
// Missed places (wrong or skipped) come back, up to two per round.
const MISSED_STORAGE_PREFIX = "germancro.factsQuizMissed.";
const MISSED_LIMIT = 12;
const RETRIES_PER_ROUND = 2;
// Give the answer and explanation time to be read before continuing.
const CONTINUE_GUARD_MS = 2000;
// One record per list: 16 states are easier than 32 world countries.
const BEST_STORAGE_PREFIX = "germancro.factsQuizBest.";
const WORD_LANGUAGES = ["de", "hr", "en"];
const OPTION_LETTERS = ["A", "B", "C"];
// Auto-next: a right answer moves on sooner than one to read up on.
const AUTO_NEXT_MS = { right: 3000, other: 4000 };

const COUNTRY_LISTS = ["europe", "asia", "africa", "americas", "world"];
const PEOPLE_GROUPS = [["science", "🔬"], ["engineering", "⚙️"], ["art", "🎨"], ["politics", "🗳️"]];
const BURST_RIGHT = ["✨", "⭐", "💫", "🌟", "✨", "⭐", "💫", "✨"];
const BURST_BIG = ["🎉", "✨", "⭐", "🎊", "🌟", "💫", "🎉", "✨", "🥳", "⭐"];
const BURST_WRONG = ["❌", "💢", "😬", "❌", "💦"];

// "Skip to the end": two arrowheads and a bar, drawn in currentColor.
function createSkipGlyph() {
  const ns = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(ns, "svg");
  svg.setAttribute("class", "fq-skip-glyph");
  svg.setAttribute("viewBox", "0 0 16 16");
  svg.setAttribute("aria-hidden", "true");
  const path = document.createElementNS(ns, "path");
  path.setAttribute("d", "M2 3.5 7.5 8 2 12.5Z M7.5 3.5 13 8l-5.5 4.5Z M13 3.5h1.6v9H13Z");
  svg.appendChild(path);
  return svg;
}

// Every text box in the quiz card has a fixed size in CSS; text that
// would overflow its box (too long for its lines, or one word too wide)
// is shrunk a pixel at a time, never below --fit-min. So long names and
// values change their size, never the card's.
const FIT_SELECTOR = ".fq-clue-value, .fq-option-name, .fq-r-names, .fq-r-fact-value, .fq-recap-name";

function fitAll(root) {
  const elements = [...(root?.querySelectorAll(FIT_SELECTOR) || [])];
  elements.forEach((element) => { element.style.fontSize = ""; });
  fitTexts(elements.filter((element) => element.clientWidth).map((element) => {
    const style = getComputedStyle(element);
    return {
      element,
      size: parseFloat(style.fontSize),
      min: parseFloat(style.getPropertyValue("--fit-min")) || 11,
      step: 1,
      overflows: () => element.scrollHeight > element.clientHeight + 1 || element.scrollWidth > element.clientWidth + 1,
    };
  }));
}

// A circular arrow: "this one again".
function createRetryGlyph() {
  const ns = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(ns, "svg");
  svg.setAttribute("class", "fq-retry-glyph");
  svg.setAttribute("viewBox", "0 0 16 16");
  svg.setAttribute("aria-hidden", "true");
  const path = document.createElementNS(ns, "path");
  path.setAttribute("d", "M13 8a5 5 0 1 1-1.6-3.7M13 2.5v3.2H9.8");
  svg.appendChild(path);
  return svg;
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

function shuffle(list) {
  const copy = [...list];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function asList(value) {
  return Array.isArray(value) ? value.filter(isNonEmptyFactValue) : [];
}

function readBest(list) {
  try {
    return Math.max(0, Number.parseInt(window.localStorage?.getItem(BEST_STORAGE_PREFIX + list) || "0", 10) || 0);
  } catch {
    return 0;
  }
}

function writeBest(list, value) {
  try {
    window.localStorage?.setItem(BEST_STORAGE_PREFIX + list, String(value));
  } catch {
    // Private mode: the best round lasts for this visit.
  }
}

function readMissed(list) {
  try {
    const value = JSON.parse(window.localStorage?.getItem(MISSED_STORAGE_PREFIX + list) || "[]");
    return Array.isArray(value) ? value.filter((id) => typeof id === "string") : [];
  } catch {
    return [];
  }
}

function writeMissed(list, ids) {
  try {
    window.localStorage?.setItem(MISSED_STORAGE_PREFIX + list, JSON.stringify(ids.slice(-MISSED_LIMIT)));
  } catch {
    // Private mode: missed places come back during this visit only.
  }
}

function formatClock(ms) {
  const seconds = Math.max(0, Math.floor(ms / 1000));
  return `${String(Math.floor(seconds / 60)).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`;
}

export function createCountryQuiz({ t, translator, contentEl, getEntries, getLabel, getFlag, getNameIn, getTargetLanguage, prefersReducedEffects }) {
  const { translateFactScalar, translateFactQuantity, translateFactYear, translateFactList } = translator;

  let round = null;
  let streak = 0;
  let settings = readQuizSettings();
  let autoTimer = 0;
  let continueTimer = 0;
  // Speed-mode pause: when the tutorial modal opens mid-question the
  // countdown stops where it is and resumes with the same remaining time.
  let pausedSince = 0;
  let pausedRemaining = 0;
  // When the quiz view was left mid-round (Compare, places): that time is
  // not play time either.
  let stoppedAt = 0;
  let settingsEl = null;
  // One record per list and kind of round; the classic round (medium,
  // five questions) keeps the record it always had.
  const bests = new Map();
  function bestKey(list, rules = round?.rules || settings) {
    return rules.level === "medium" && rules.length === 5 ? list : `${list}.${rules.level}.${rules.length}`;
  }
  function bestOf(list) {
    const key = bestKey(list);
    if (!bests.has(key)) {
      bests.set(key, readBest(key));
    }
    return bests.get(key);
  }
  const recent = [];
  let rootEl = null;
  let timerId = 0;
  // The click that answered (it bubbles on to the page) and when.
  let answerEvent = null;
  let settledAt = 0;
  let leaving = false;

  // ── Clues ────────────────────────────────────────────────────────────
  // Each kind reads one field of a place. ease: how much it gives away
  // (the shown fact is the harder one, the tip the easier one).
  function peopleOf(list, entry) {
    return (list === "germany" ? STATE_NOTABLE_PEOPLE : COUNTRY_NOTABLE_PEOPLE)[entry.id] || {};
  }

  function allPeople(list, entry) {
    return Object.values(peopleOf(list, entry)).flat().map(foldText);
  }

  function shortList(values, max = 3) {
    const items = values.slice(0, max);
    return values.length > max ? `${items.join(", ")} …` : items.join(", ");
  }

  const CLUE_KINDS = {
    capital: {
      icon: "🏛️", ease: 3,
      label: () => t("facts.fields.capital"),
      value: (list, entry) => translateFactScalar(entry.capital),
    },
    largestCity: {
      icon: "🏙️", ease: 2, lists: ["germany"],
      label: () => t("facts.fields.largestCity"),
      value: (list, entry) => (foldText(entry.largest_city) !== foldText(entry.capital) ? translateFactScalar(entry.largest_city) : ""),
    },
    population: {
      icon: "👥", ease: 1,
      label: () => t("facts.fields.population"),
      value: (list, entry) => translateFactQuantity(entry.population),
    },
    area: {
      icon: "📐", ease: 1,
      label: () => t("facts.fields.area"),
      value: (list, entry) => translateFactQuantity(entry.area_km2),
    },
    joined: {
      icon: "📜", ease: 1, lists: ["germany"],
      label: () => t("facts.quiz.founded"),
      value: (list, entry) => translateFactYear(entry.joined_or_founded),
    },
    currency: {
      icon: "💶", ease: 2, lists: COUNTRY_LISTS,
      label: () => t("facts.fields.currency"),
      value: (list, entry) => translateFactScalar(entry.currency),
    },
    language: {
      icon: "🗣️", ease: 2, lists: COUNTRY_LISTS,
      label: () => t("facts.fields.language"),
      value: (list, entry) => translateFactScalar(entry.language),
    },
    callingCode: {
      icon: "📞", ease: 1, lists: COUNTRY_LISTS,
      label: () => t("facts.fields.callingCode"),
      value: (list, entry) => entry.calling_code || "",
    },
    internetTld: {
      icon: "🌐", ease: 2, lists: COUNTRY_LISTS,
      label: () => t("facts.fields.internetTld"),
      value: (list, entry) => entry.internet_tld || "",
    },
    neighbors: {
      icon: "🧭", ease: 2, max: 3,
      label: (list) => (list === "germany" ? t("facts.lists.neighborStates") : t("facts.lists.neighbors")),
      items: (list, entry) => asList(list === "germany" ? entry.neighboring_states : entry.neighboring_countries),
      value: (list, entry, items) => shortList(translateFactList(items), 3),
    },
    borders: {
      icon: "🛂", ease: 2, max: 3, lists: ["germany"],
      label: () => t("facts.lists.borders"),
      items: (list, entry) => asList(entry.bordering_countries),
      value: (list, entry, items) => shortList(translateFactList(items), 3),
    },
    knownFor: {
      icon: "⭐", ease: 2, max: 2, lists: ["germany"],
      label: () => t("facts.lists.knownFor"),
      items: (list, entry) => asList(entry.known_for),
      value: (list, entry, items) => shortList(translateFactList(items), 2),
    },
    nature: {
      icon: "🌲", ease: 2, max: 2, lists: ["germany"],
      label: () => t("facts.lists.nature"),
      items: (list, entry) => asList(entry.nature),
      value: (list, entry, items) => shortList(translateFactList(items), 2),
    },
  };

  // Word stems of a place's names (German and shown language): a clue that
  // contains one would give the answer away ("Hamburger Hafen").
  function nameStems(list, entry) {
    const names = [entry.name, getLabel(list, entry)];
    return [...new Set(names
      .flatMap((name) => foldText(name).split(/[^a-z]+/))
      .filter((word) => word.length >= 4)
      .map((word) => word.slice(0, 5)))];
  }

  function givesAway(text, stems) {
    const folded = foldText(text);
    return stems.some((stem) => folded.includes(stem));
  }

  // "Türkisch" and "Dänische Krone" name Türkei and Dänemark, although the stems
  // differ: for languages and money the first three letters are enough, of the
  // name in any of the three languages (Weißrussland, Belarus).
  function soundsLikeName(text, list, entry) {
    const starts = (value) => foldText(value).split(/[^a-z]+/).filter((word) => word.length >= 3).map((word) => word.slice(0, 3));
    const names = new Set(WORD_LANGUAGES.map((locale) => getNameIn(locale, list, entry)).flatMap(starts));
    return starts(text).some((start) => names.has(start));
  }

  // A clue as stored in the question: { kind } or { kind, group, person }.
  function clueText(list, entry, clue) {
    if (clue.kind === "person") {
      return {
        icon: PEOPLE_GROUPS.find(([group]) => group === clue.group)?.[1] || "🌟",
        label: t(`facts.lists.${clue.group}`),
        value: clue.person,
      };
    }
    const spec = CLUE_KINDS[clue.kind];
    const stems = nameStems(list, entry);
    const items = spec.items ? spec.items(list, entry).filter((item) => !givesAway(item, stems)) : null;
    return { icon: spec.icon, label: spec.label(list), value: spec.value(list, entry, items) };
  }

  function candidateClues(list, entry) {
    const stems = nameStems(list, entry);
    const clues = [];
    for (const [kind, spec] of Object.entries(CLUE_KINDS)) {
      if (spec.lists && !spec.lists.includes(list)) {
        continue;
      }
      const items = spec.items ? spec.items(list, entry).filter((item) => !givesAway(item, stems)) : null;
      if (items && !items.length) {
        continue;
      }
      const value = spec.value(list, entry, items);
      if (!isNonEmptyFactValue(value) || givesAway(value, stems) ||
          ((kind === "language" || kind === "currency") && soundsLikeName(value, list, entry))) {
        continue;
      }
      clues.push({ kind, ease: spec.ease });
    }
    const people = peopleOf(list, entry);
    const groups = shuffle(PEOPLE_GROUPS.map(([group]) => group).filter((group) => asList(people[group]).length));
    if (groups.length) {
      const group = groups[0];
      const person = shuffle(asList(people[group]).filter((name) => !givesAway(name, stems)))[0];
      if (person) {
        clues.push({ kind: "person", group, person, ease: 2 });
      }
    }
    return shuffle(clues);
  }

  // A distractor must not fit the clue as well (two euro countries, a
  // person listed for both places, a list that has every item shown).
  function distinct(list, answer, other, clue) {
    if (clue.kind === "person") {
      return !allPeople(list, other).includes(foldText(clue.person));
    }
    const spec = CLUE_KINDS[clue.kind];
    if (spec.items) {
      const stems = nameStems(list, answer);
      const shown = spec.items(list, answer).filter((item) => !givesAway(item, stems)).slice(0, spec.max).map(foldText);
      const theirs = new Set(spec.items(list, other).map(foldText));
      const named = shown.includes(foldText(other.name)) || shown.includes(foldText(getLabel(list, other)));
      return shown.length > 0 && !named && !shown.every((item) => theirs.has(item));
    }
    return foldText(spec.value(list, other)) !== foldText(spec.value(list, answer));
  }

  // The level picks the clues and the wrong answers: easy shows the most
  // telling fact and takes wrong answers from elsewhere; hard shows the
  // driest numbers and takes neighbours.
  function buildQuestion(list, answer, entries, level = "medium") {
    let clues = candidateClues(list, answer);
    if (level === "easy") {
      clues = [...clues].sort((a, b) => b.ease - a.ease);
    } else if (level === "hard") {
      clues = [...clues].sort((a, b) => a.ease - b.ease);
    }
    const others = shuffle(entries.filter((entry) => entry.id !== answer.id));
    for (let i = 0; i < clues.length; i += 1) {
      for (let j = 0; j < clues.length; j += 1) {
        if (i === j || clues[i].kind === clues[j].kind) {
          continue;
        }
        const easierFirst = level === "easy" ? clues[i].ease >= clues[j].ease : clues[i].ease <= clues[j].ease;
        const [shown, tip] = easierFirst ? [clues[i], clues[j]] : [clues[j], clues[i]];
        const fits = others.filter((other) => distinct(list, answer, other, shown) && distinct(list, answer, other, tip));
        if (fits.length >= OPTION_COUNT - 1) {
          // Medium: one neighbour from the same region keeps it a real choice.
          const near = fits.filter((other) => other.region && other.region === answer.region);
          const far = fits.filter((other) => !near.includes(other));
          const picks = level === "easy"
            ? [...far, ...near]
            : level === "hard"
              ? [...near, ...far]
              : near.length ? [near[0], ...fits.filter((other) => other !== near[0])] : fits;
          return {
            answerId: answer.id,
            optionIds: shuffle([answer.id, ...picks.slice(0, OPTION_COUNT - 1).map((entry) => entry.id)]),
            clues: [shown, tip],
            tipUsed: false,
            pickedId: null,
            skipped: false,
          };
        }
      }
    }
    return null;
  }

  function startRound(list) {
    clearTimeout(autoTimer);
    clearTimeout(continueTimer);
    pausedSince = 0;
    pausedRemaining = 0;
    stoppedAt = 0;
    const rules = { ...settings };
    const needed = rules.length * rules.players;
    const entries = getEntries(list).filter((entry) => entry?.id);
    if (entries.length < OPTION_COUNT) {
      round = null;
      return;
    }
    const known = new Set(entries.map((entry) => entry.id));
    const retries = shuffle(readMissed(list).filter((id) => known.has(id))).slice(0, RETRIES_PER_ROUND);
    const isRetry = (entry) => retries.includes(entry.id);
    const order = [
      ...retries.map((id) => entries.find((entry) => entry.id === id)),
      ...shuffle(entries.filter((entry) => !isRetry(entry) && !recent.includes(entry.id))),
      ...shuffle(entries.filter((entry) => !isRetry(entry) && recent.includes(entry.id))),
    ];
    // Long rounds (or many players) on a short list go round the list
    // again, never the same place twice in a row.
    const questions = [];
    let pool = order;
    for (let pass = 0; pass < 6 && questions.length < needed; pass += 1) {
      for (const answer of pool) {
        if (questions.length >= needed) {
          break;
        }
        if (questions.some((question) => question.answerId === answer.id) && pass === 0) {
          continue;
        }
        if (questions.at(-1)?.answerId === answer.id) {
          continue;
        }
        const question = buildQuestion(list, answer, entries, rules.level);
        if (question) {
          question.retry = pass === 0 && isRetry(answer);
          questions.push(question);
          recent.push(answer.id);
        }
      }
      pool = shuffle(entries);
    }
    while (recent.length > Math.max(0, Math.min(RECENT_LIMIT, entries.length - needed))) {
      recent.shift();
    }
    // Retries mixed in, not always first; then the turns go round.
    if (!questions.length) {
      round = null;
      return;
    }
    const dealt = shuffle(questions);
    // The shuffle may bring two turns of one place together again.
    for (let index = 1; index < dealt.length; index += 1) {
      if (dealt[index].answerId !== dealt[index - 1].answerId) continue;
      const other = dealt.findIndex((question, place) => question.answerId !== dealt[index].answerId &&
        ![dealt[place - 1], dealt[place + 1]].some((next) => next?.answerId === dealt[index].answerId) &&
        ![dealt[index - 1], dealt[index + 1]].some((next) => next?.answerId === question.answerId));
      if (other >= 0) [dealt[index], dealt[other]] = [dealt[other], dealt[index]];
    }
    dealt.forEach((question, index) => {
      question.player = index % rules.players;
    });
    round = {
      list,
      rules,
      questions: dealt,
      index: 0,
      startedAt: performance.now(),
      endedAt: 0,
      bestStreak: 0,
      streaks: rules.players > 1 ? Array(rules.players).fill(0) : null,
      newBest: false,
    };
  }

  // ── Players ──────────────────────────────────────────────────────────
  function isMulti() {
    return (round?.rules.players || 1) > 1;
  }

  function playerOf(question) {
    return question?.player || 0;
  }

  function playerName(index) {
    return settings.names[index]?.trim() || t("facts.quiz.player", { n: index + 1 });
  }

  function streakOf(question) {
    return isMulti() ? round.streaks[playerOf(question)] : streak;
  }

  function setStreak(question, value) {
    if (isMulti()) {
      round.streaks[playerOf(question)] = value;
    } else {
      streak = value;
    }
  }

  function pointsOf(player) {
    return round.questions
      .filter((question) => playerOf(question) === player)
      .reduce((sum, question) => sum + pointsFor(question), 0);
  }

  // Wrong or skipped: the place comes back; right: it is learnt.
  function rememberMissed(question) {
    const ids = readMissed(round.list).filter((id) => id !== question.answerId);
    if (resultOf(question) === "wrong" || resultOf(question) === "skip") {
      ids.push(question.answerId);
    }
    writeMissed(round.list, ids);
  }

  // ── State helpers ──────────────────────────────────────────────────
  function current() {
    return round?.questions[round.index] || null;
  }

  function isAnswered(question) {
    return Boolean(question?.pickedId || question?.skipped);
  }

  function pointsFor(question) {
    if (!question.pickedId || question.pickedId !== question.answerId) {
      return 0;
    }
    return question.tipUsed ? POINTS_WITH_TIP : POINTS_CLEAN;
  }

  function resultOf(question) {
    if (!isAnswered(question)) {
      return "";
    }
    if (question.skipped) {
      return "skip";
    }
    return question.pickedId === question.answerId ? (question.tipUsed ? "tip" : "right") : "wrong";
  }

  function totalPoints() {
    return round ? round.questions.reduce((sum, question) => sum + pointsFor(question), 0) : 0;
  }

  function isDone() {
    return Boolean(round?.endedAt);
  }

  function entryOf(id) {
    return getEntries(round.list).find((entry) => entry.id === id) || null;
  }

  // ── View ─────────────────────────────────────────────────────────────
  function createStats() {
    const stats = node("div", "fq-stats");
    const left = node("div", "fq-stat is-question");
    left.append(node("span", "fq-stat-label"), node("b", "fq-stat-value"), node("small", "fq-stat-of"));
    const right = node("div", "fq-stats-right");
    for (const modifier of ["is-points", "is-streak", "is-best"]) {
      const stat = node("div", `fq-stat ${modifier}`);
      stat.append(node("span", "fq-stat-label"), node("b", "fq-stat-value"));
      if (modifier !== "is-points") {
        stat.appendChild(node("span", "fq-stat-icon", modifier === "is-streak" ? "🔥" : "🏆")).setAttribute("aria-hidden", "true");
      }
      right.appendChild(stat);
    }
    // Several players: one chip each with their points, the one whose turn
    // it is lit in their colour.
    const players = node("div", "fq-players");
    for (let index = 0; index < (round?.rules.players || 1); index += 1) {
      const chip = node("span", "fq-player");
      chip.style.setProperty("--pc", PLAYER_COLORS[index]);
      chip.append(node("span", "fq-player-name", playerName(index)), node("b", "fq-player-points", "0"));
      players.appendChild(chip);
    }
    stats.append(left, right, players);
    return stats;
  }

  function syncStats() {
    if (!rootEl || !round) {
      return;
    }
    const stats = rootEl.querySelector(".fq-stats");
    const done = isDone();
    const set = (selector, label, value, of = null) => {
      const stat = stats.querySelector(selector);
      stat.querySelector(".fq-stat-label").textContent = label;
      const valueEl = stat.querySelector(".fq-stat-value");
      if (valueEl.textContent !== String(value) && valueEl.textContent !== "") {
        valueEl.classList.remove("is-bumped");
        void valueEl.offsetWidth;
        valueEl.classList.add("is-bumped");
      }
      valueEl.textContent = String(value);
      if (of !== null) {
        stat.querySelector(".fq-stat-of").textContent = of;
      }
    };
    set(".is-question", t("facts.quiz.question"), done ? round.questions.length : round.index + 1, `/${round.questions.length}`);
    set(".is-points", t("facts.quiz.points"), totalPoints());
    set(".is-streak", t("facts.quiz.streak"), streakOf(current()));
    set(".is-best", t("facts.quiz.best"), bestOf(round.list));

    rootEl.querySelectorAll(".fq-seg").forEach((segment, index) => {
      const question = round.questions[index];
      segment.dataset.state = question && isAnswered(question)
        ? resultOf(question)
        : index === round.index && !done ? "current" : "";
    });
    const turn = done ? -1 : playerOf(current());
    rootEl.classList.toggle("is-multi", isMulti());
    rootEl.dataset.players = String(round.rules.players);
    if (isMulti()) {
      rootEl.style.setProperty("--player", PLAYER_COLORS[Math.max(0, turn)]);
      rootEl.querySelectorAll(".fq-player").forEach((chip, index) => {
        chip.classList.toggle("is-turn", index === turn);
        const value = chip.querySelector(".fq-player-points");
        const points = String(pointsOf(index));
        if (value.textContent !== points) {
          value.classList.remove("is-bumped");
          void value.offsetWidth;
          value.classList.add("is-bumped");
        }
        value.textContent = points;
      });
    }
    const track = rootEl.querySelector(".fq-progress");
    track.style.setProperty("--segs", String(round.questions.length));
    const answered = round.questions.filter(isAnswered).length;
    track.setAttribute("aria-valuenow", String(answered));
    track.setAttribute("aria-valuemax", String(round.questions.length));
  }

  function createProgress() {
    const track = node("div", "fq-progress");
    track.setAttribute("role", "progressbar");
    track.setAttribute("aria-label", t("facts.quiz.progress"));
    track.setAttribute("aria-valuemin", "0");
    round.questions.forEach((question, index) => {
      const segment = node("span", "fq-seg");
      segment.style.setProperty("--i", String(index));
      if (round.rules.players > 1) {
        segment.style.setProperty("--pc", PLAYER_COLORS[playerOf(question)]);
      }
      track.appendChild(segment);
    });
    return track;
  }

  // The head of the clue block: the question on the left, the round clock
  // on the right, so the question and its clues read as one piece.
  function createCluesHead() {
    const head = node("div", "fq-clues-head");
    const timer = node("span", "fq-timer", formatClock(performance.now() - round.startedAt));
    timer.setAttribute("aria-hidden", "true");
    // A place missed in an earlier round comes back marked: a small
    // orange "↻ again" beside the question, never cut off by it.
    const retry = node("span", "fq-retry");
    retry.hidden = true;
    retry.append(createRetryGlyph(), node("span", "fq-retry-text", t("facts.quiz.retry")));
    head.append(node("span", "fq-ask"), retry, timer);
    // Speed mode: a bar under the head drains over the question's seconds.
    if (round.rules.speed) {
      const bar = node("span", "fq-speedbar");
      bar.setAttribute("aria-hidden", "true");
      bar.appendChild(node("span", "fq-speedbar-fill"));
      head.appendChild(bar);
    }
    return head;
  }

  function syncAsk() {
    const ask = rootEl?.querySelector(".fq-ask");
    if (ask && round) {
      ask.textContent = round.list === "germany" ? t("facts.quiz.askState") : t("facts.quiz.askCountry");
      const retry = ask.parentElement.querySelector(".fq-retry");
      if (retry) {
        retry.hidden = isDone() || !current()?.retry;
        retry.title = t("facts.quiz.retry");
        retry.querySelector(".fq-retry-text").textContent = t("facts.quiz.retry");
      }
    }
  }

  function speedSeconds() {
    return SPEED_SECONDS[round?.rules.level] || SPEED_SECONDS.medium;
  }

  // The clock shows the round's time, or in speed mode the seconds left
  // for this question; at zero the question counts as missed. While the
  // tutorial modal is open the whole clock holds — the speed deadline keeps
  // its remaining time and the round time stops counting: reading the tour
  // is not play time.
  function syncTimer() {
    const timer = rootEl?.querySelector(".fq-timer");
    if (!timer || !round) {
      return;
    }
    const question = current();
    if (isOutOfSight() && !isDone()) {
      if (!pausedSince) {
        pausedSince = performance.now();
        pausedRemaining = question && !isAnswered(question) && question.deadline
          ? Math.max(0, question.deadline - pausedSince)
          : 0;
      }
      if (question && !isAnswered(question) && question.deadline) {
        question.deadline = performance.now() + pausedRemaining;
      }
    } else if (pausedSince) {
      const held = performance.now() - pausedSince;
      if (!isDone() && question && !isAnswered(question) && question.deadline) {
        question.deadline = performance.now() + pausedRemaining;
      }
      if (!isDone()) {
        round.startedAt += held;
      }
      pausedSince = 0;
      pausedRemaining = 0;
    }
    if (round.rules.speed && !isDone() && question && !isAnswered(question) && question.deadline) {
      const left = Math.max(0, question.deadline - performance.now());
      timer.textContent = `⏱ ${Math.ceil(left / 1000)}`;
      timer.classList.toggle("is-urgent", left <= 3000);
      if (left <= 0) {
        timeOut();
      }
      return;
    }
    timer.classList.remove("is-urgent");
    timer.textContent = formatClock((pausedSince || round.endedAt || performance.now()) - round.startedAt);
  }

  function runTimer() {
    clearInterval(timerId);
    timerId = 0;
    if (!round || isDone()) {
      syncTimer();
      return;
    }
    syncTimer();
    timerId = setInterval(() => {
      if (!rootEl?.isConnected) {
        clearInterval(timerId);
        timerId = 0;
        return;
      }
      syncTimer();
    }, round.rules.speed ? 200 : 1000);
  }

  function createClue(entry, clue, modifier) {
    const { icon, label, value } = clueText(round.list, entry, clue);
    const row = node("div", `fq-clue ${modifier}`);
    const iconEl = node("span", "fq-clue-icon", icon);
    iconEl.setAttribute("aria-hidden", "true");
    const copy = node("div", "fq-clue-copy");
    copy.append(node("span", "fq-clue-label", label), node("span", "fq-clue-value", value));
    row.append(iconEl, copy);
    if (modifier.includes("is-main")) {
      const worth = node("span", "fq-clue-worth");
      worth.setAttribute("aria-hidden", "true");
      row.appendChild(worth);
    }
    return row;
  }

  function createFlag(list, entry, className) {
    const src = getFlag(list, entry);
    if (!src) {
      return null;
    }
    const flag = node("img", className);
    flag.src = src;
    flag.alt = "";
    flag.decoding = "async";
    flag.addEventListener("error", () => {
      flag.hidden = true;
    });
    return flag;
  }

  function createOption(entry, index) {
    const button = node("button", "fq-option");
    button.type = "button";
    button.dataset.id = entry.id;
    button.style.setProperty("--i", String(index));
    const key = node("kbd", "fq-key", OPTION_LETTERS[index] || String(index + 1));
    key.setAttribute("aria-hidden", "true");
    button.appendChild(key);
    // Flag only: the name stays in the button (and its label) but shows
    // only after the answer, or when the flag cannot load.
    const flag = settings.answers !== "names" ? createFlag(round.list, entry, "fq-option-flag") : null;
    if (flag) {
      flag.addEventListener("error", () => button.classList.add("has-no-flag"));
      button.appendChild(flag);
    } else {
      button.classList.add("has-no-flag");
    }
    const name = getLabel(round.list, entry);
    button.append(node("span", "fq-option-name", name), node("span", "fq-option-mark"));
    button.querySelector(".fq-option-mark").setAttribute("aria-hidden", "true");
    button.setAttribute("aria-label", t("facts.quiz.option", { n: OPTION_LETTERS[index] || index + 1, name }));
    button.setAttribute("aria-keyshortcuts", `${OPTION_LETTERS[index] || ""} ${index + 1}`.trim());
    button.addEventListener("click", (event) => {
      if (isAnswered(current())) return;
      answerEvent = event;
      answer(entry.id);
    });
    return button;
  }

  // The second fact sits in its own slot from the start, under a cover
  // that is the Tip button; using the tip (or answering) lifts the cover.
  function createTipSlot(entry, question) {
    const row = createClue(entry, question.clues[1], "is-tip");
    const cover = node("button", "fq-tip-cover");
    cover.type = "button";
    cover.setAttribute("aria-keyshortcuts", "T");
    // Tips off: the slot stays (the card keeps its size) and opens with
    // the answer; until then it says so and does nothing.
    const tipsOn = round.rules.tips;
    const icon = node("span", "fq-tip-icon", tipsOn ? "💡" : "🔒");
    const copy = node("span", "fq-tip-copy");
    if (tipsOn) {
      copy.append(node("b", "", t("facts.quiz.tipShow")), node("small", "", t("facts.quiz.tipNote")));
    } else {
      copy.append(node("small", "", t("facts.quiz.tipOff")));
      cover.classList.add("is-off");
      cover.setAttribute("aria-disabled", "true");
      cover.tabIndex = -1;
    }
    icon.setAttribute("aria-hidden", "true");
    cover.append(icon, copy);
    if (tipsOn) {
      const key = node("kbd", "fq-key", "T");
      key.setAttribute("aria-hidden", "true");
      cover.appendChild(key);
    }
    cover.addEventListener("click", useTip);
    row.appendChild(cover);
    return row;
  }

  function syncTip() {
    const question = current();
    const row = rootEl?.querySelector(".fq-clue.is-tip");
    if (!row || !question) {
      return;
    }
    const answered = isAnswered(question);
    const open = question.tipUsed || answered;
    row.classList.toggle("is-concealed", !open);
    row.classList.toggle("is-bonus", answered && !question.tipUsed);
    row.querySelector(".fq-tip-cover").hidden = open;
    row.querySelector(".fq-clue-copy").setAttribute("aria-hidden", String(!open));
    const worth = rootEl.querySelector(".fq-clue-worth");
    if (worth) {
      worth.textContent = answered ? "" : `+${question.tipUsed ? POINTS_WITH_TIP : POINTS_CLEAN}`;
      worth.classList.toggle("is-cut", question.tipUsed);
    }
  }

  // The panel about the place: built with the question, shown as a
  // skeleton until the answer, so the card keeps its height. Its foot holds
  // Skip before the answer and the "tap anywhere" hint after it.
  function createReveal(question) {
    const entry = entryOf(question.answerId);
    const panel = node("div", "fq-reveal");
    panel.dataset.onboardingTarget = "quiz-reveal";
    const head = node("div", "fq-reveal-head");
    const verdict = node("span", "fq-verdict");
    verdict.setAttribute("role", "status");
    head.append(verdict, node("span", "fq-points"));

    const body = node("div", "fq-reveal-body");
    const flagBox = node("div", "fq-r-flagbox");
    const flag = createFlag(round.list, entry, "fq-r-flag");
    if (flag) {
      flagBox.appendChild(flag);
    }
    body.append(flagBox, createNames(entry), createFacts(question, entry));

    const foot = node("div", "fq-reveal-foot");
    const skip = node("button", "fq-skip");
    skip.type = "button";
    skip.setAttribute("aria-keyshortcuts", "S");
    const skipKey = node("kbd", "fq-key", "S");
    skipKey.setAttribute("aria-hidden", "true");
    skip.append(node("span", "fq-skip-label", t("facts.quiz.skip")), createSkipGlyph(), skipKey);
    skip.addEventListener("click", (event) => {
      answerEvent = event;
      skipQuestion();
    });
    const keys = node("span", "fq-keys", t("facts.quiz.keys"));
    keys.setAttribute("aria-hidden", "true");
    const hint = node("span", "fq-continue");
    hint.hidden = true;
    hint.setAttribute("role", "status");
    const arrow = node("span", "fq-continue-arrow");
    arrow.setAttribute("aria-hidden", "true");
    hint.append(
      node("span", "fq-continue-touch", t("facts.quiz.tapAnywhere")),
      node("span", "fq-continue-fine", t("facts.quiz.clickAnywhere")),
      node("b", "fq-continue-next"),
      arrow,
    );
    foot.append(skip, keys, hint);
    panel.append(head, body, foot);
    return panel;
  }

  function syncReveal() {
    const question = current();
    const panel = rootEl?.querySelector(".fq-reveal");
    if (!panel || !question) {
      return;
    }
    const result = resultOf(question);
    panel.dataset.state = result ? "open" : "closed";
    panel.dataset.result = result;
    panel.querySelector(".fq-verdict").textContent = result
      ? {
        right: `✓ ${t("facts.quiz.right")}`,
        tip: `✓ ${t("facts.quiz.rightTip")}`,
        wrong: `✗ ${t("facts.quiz.wrong")}`,
        skip: question.timedOut ? `⏱ ${t("facts.quiz.timeUp")}` : `⏭ ${t("facts.quiz.skipped")}`,
      }[result]
      : `🔒 ${t("facts.quiz.locked")}`;
    const points = result ? pointsFor(question) : 0;
    panel.querySelector(".fq-points").textContent = points ? `+${points}` : "";
    const body = panel.querySelector(".fq-reveal-body");
    body.inert = !result;
    if (result) {
      body.removeAttribute("aria-hidden");
    } else {
      body.setAttribute("aria-hidden", "true");
    }
    panel.querySelector(".fq-skip").hidden = Boolean(result);
    const last = round.index >= round.questions.length - 1;
    panel.querySelector(".fq-continue-next").textContent = last ? t("facts.quiz.toResult") : t("facts.quiz.next");
    rootEl.classList.toggle("is-answered", Boolean(result));
    scheduleContinue(result ? question : null);
  }

  function scheduleContinue(question) {
    clearTimeout(continueTimer);
    rootEl?.classList.remove("is-continuation-ready");
    const hint = rootEl?.querySelector(".fq-continue");
    if (!hint || !question) return;
    const remaining = Math.max(0, CONTINUE_GUARD_MS - (performance.now() - settledAt));
    if (!remaining) {
      hint.hidden = false;
      rootEl.classList.add("is-continuation-ready");
      return;
    }
    continueTimer = setTimeout(() => {
      if (rootEl?.isConnected && current() === question && isAnswered(question)) {
        const currentHint = rootEl.querySelector(".fq-continue");
        if (currentHint) {
          currentHint.hidden = false;
          rootEl.classList.add("is-continuation-ready");
        }
      }
    }, remaining);
  }

  // The place's name in all three languages, the one being learnt first
  // and large. Languages that share a spelling share one entry with all
  // their flags ("Berlin" once, not three times).
  function createNames(entry) {
    const names = node("div", "fq-r-names");
    const target = getTargetLanguage?.();
    const ordered = [...WORD_LANGUAGES].sort((a, b) => Number(b === target) - Number(a === target));
    const groups = [];
    for (const locale of ordered) {
      const name = getNameIn(locale, round.list, entry);
      const group = groups.find((item) => foldText(item.name) === foldText(name));
      if (group) {
        group.flags.push(locale);
      } else {
        groups.push({ name, locale, flags: [locale] });
      }
    }
    groups.forEach((group, index) => {
      const word = node("span", `fq-r-name${index === 0 ? " is-target" : ""}`);
      word.lang = group.locale;
      const flags = node("span", "fq-r-name-flags");
      for (const locale of group.flags) {
        const flag = node("img", "fq-r-name-flag");
        flag.src = LANGUAGE_FLAG_SOURCES[locale];
        flag.alt = locale.toUpperCase();
        flag.decoding = "async";
        flags.appendChild(flag);
      }
      word.append(flags, node("span", "fq-r-name-text", group.name));
      names.appendChild(word);
    });
    names.dataset.count = String(groups.length);
    return names;
  }

  // More about the place: three basics the two clues did not cover.
  function createFacts(question, entry) {
    const facts = node("div", "fq-r-facts");
    const shownKinds = new Set(question.clues.map((clue) => clue.kind));
    const kinds = (round.list === "germany"
      ? ["capital", "population", "area", "largestCity", "joined"]
      : ["capital", "population", "area", "language", "currency"])
      .filter((kind) => !shownKinds.has(kind));
    for (const kind of kinds) {
      if (facts.childElementCount >= 3) {
        break;
      }
      const { icon, label, value } = clueText(round.list, entry, { kind });
      // "Capital: Bremen" next to Bremen tells nothing new.
      if (!isNonEmptyFactValue(value) || [entry.name, getLabel(round.list, entry)].some((name) => foldText(name) === foldText(value))) {
        continue;
      }
      const fact = node("span", "fq-r-fact");
      fact.title = `${label}: ${value}`;
      const head = node("span", "fq-r-fact-label");
      const iconEl = node("span", "fq-r-fact-icon", icon);
      iconEl.setAttribute("aria-hidden", "true");
      head.append(iconEl, node("span", "", label));
      fact.append(head, node("b", "fq-r-fact-value", value));
      facts.appendChild(fact);
    }
    return facts;
  }

  function renderQuestion({ animate }) {
    const question = current();
    const card = rootEl.querySelector(".fq-card");
    card.replaceChildren();
    card.classList.remove("is-leaving", "is-result");
    card.classList.toggle("is-static", !animate);
    card.dataset.result = resultOf(question);
    const answer = entryOf(question.answerId);
    if (!answer) {
      return;
    }

    const clues = node("div", "fq-clues");
    clues.append(createCluesHead(), createClue(answer, question.clues[0], "is-main"), createTipSlot(answer, question));
    card.appendChild(clues);

    const options = node("div", "fq-options");
    question.optionIds.forEach((id, index) => {
      const entry = entryOf(id);
      if (entry) {
        options.appendChild(createOption(entry, index));
      }
    });
    card.appendChild(options);
    card.appendChild(createReveal(question));
    const fx = node("div", "fq-fx");
    fx.setAttribute("aria-hidden", "true");
    card.appendChild(fx);
    if (isAnswered(question)) {
      paintOptions(question);
    }
    if (round.rules.speed) {
      question.deadline ??= performance.now() + speedSeconds() * 1000;
      const fill = card.querySelector(".fq-speedbar-fill");
      const total = speedSeconds() * 1000;
      fill?.style.setProperty("--total", `${total}ms`);
      fill?.style.setProperty("--elapsed", `${Math.min(total, total - (question.deadline - performance.now()))}ms`);
    }
    rootEl.dataset.answers = settings.answers;
    syncTip();
    syncReveal();
    fitAll(card);
  }

  function paintOptions(question) {
    rootEl.querySelectorAll(".fq-option").forEach((button) => {
      const id = button.dataset.id;
      const isAnswer = id === question.answerId;
      const isPicked = id === question.pickedId;
      // Locked, not disabled: a tap on it still reaches "tap to continue".
      button.setAttribute("aria-disabled", "true");
      button.classList.add("is-locked");
      button.classList.toggle("is-answer", isAnswer);
      button.classList.toggle("is-picked", isPicked);
      button.classList.toggle("is-wrong", isPicked && !isAnswer);
      button.classList.toggle("is-dim", !isAnswer && !isPicked);
      button.querySelector(".fq-option-mark").textContent = isAnswer ? "✓" : isPicked ? "✗" : "";
    });
  }

  function renderResult({ animate }) {
    const card = rootEl.querySelector(".fq-card");
    // The last question stays in the card, hidden, and the results lie over
    // it: the end screen takes exactly the room a question takes.
    if (!card.querySelector(".fq-clues")) {
      renderQuestion({ animate: false });
    }
    const ghost = node("div", "fq-ghost");
    ghost.append(...Array.from(card.children).filter((child) => !child.classList.contains("fq-fx")));
    ghost.inert = true;
    ghost.setAttribute("aria-hidden", "true");
    card.replaceChildren(ghost);
    card.classList.add("is-result");
    card.classList.remove("is-leaving");
    card.classList.toggle("is-static", !animate);
    card.dataset.result = "";
    // Several players: graded by the leader, scored per player.
    const multi = isMulti();
    const board = multi
      ? Array.from({ length: round.rules.players }, (_, player) => ({
        player,
        points: pointsOf(player),
        right: round.questions.filter((question) => playerOf(question) === player && question.pickedId === question.answerId).length,
        total: round.questions.filter((question) => playerOf(question) === player).length,
      })).sort((a, b) => b.points - a.points || b.right - a.right || a.player - b.player)
      : null;
    const points = multi ? board[0].points : totalPoints();
    const max = (multi ? board[0].total : round.questions.length) * POINTS_CLEAN;
    const right = round.questions.filter((question) => question.pickedId === question.answerId).length;
    const grade = points === max ? "perfect" : points * 2 >= max ? "good" : "low";

    const result = node("div", "fq-result");
    result.dataset.grade = grade;
    result.setAttribute("tabindex", "-1");
    const emoji = node("div", "fq-result-emoji", multi ? "🏁" : { perfect: "🏆", good: "🌟", low: "📚" }[grade]);
    emoji.setAttribute("aria-hidden", "true");
    const score = node("div", "fq-result-score");
    const scoreValue = node("b", "", animate && !prefersReducedEffects() ? "0" : String(points));
    score.append(scoreValue, node("small", "", `/${max}`));
    const draw = multi && board.length > 1 && board[0].points === board[1].points && board[0].right === board[1].right;
    const title = node("div", "fq-result-title", multi
      ? draw ? t("facts.quiz.draw") : t("facts.quiz.wins", { name: playerName(board[0].player) })
      : t(`facts.quiz.${grade}`));
    if (multi && !draw) {
      result.style.setProperty("--player", PLAYER_COLORS[board[0].player]);
      result.classList.add("has-winner");
    }
    result.append(emoji, score, title);
    if (round.newBest) {
      result.appendChild(node("div", "fq-result-best", `🏆 ${t("facts.quiz.newBest")}`));
    }

    const metrics = node("div", "fq-metrics");
    const tips = round.questions.filter((question) => question.tipUsed).length;
    [
      [t("facts.quiz.correct"), `${right}/${round.questions.length}`],
      [t("facts.quiz.tips"), String(tips)],
      [t("facts.quiz.bestStreak"), String(round.bestStreak)],
      [t("facts.quiz.time"), formatClock(round.endedAt - round.startedAt)],
    ].forEach(([label, value], index) => {
      const metric = node("div", "fq-metric");
      metric.style.setProperty("--i", String(index));
      metric.append(node("span", "", label), node("strong", "", value));
      metrics.appendChild(metric);
    });
    if (multi) {
      // The scoreboard instead of the round's numbers.
      const table = node("ol", "fq-board");
      board.forEach((row, rank) => {
        // Equal players share a place.
        const place = 1 + board.filter((other) => other.points > row.points || (other.points === row.points && other.right > row.right)).length;
        const item = node("li", "fq-board-row");
        item.style.setProperty("--pc", PLAYER_COLORS[row.player]);
        item.style.setProperty("--i", String(rank));
        item.append(
          node("span", "fq-board-rank", place === 1 && !draw ? "👑" : String(place)),
          node("span", "fq-board-name", playerName(row.player)),
          node("span", "fq-board-right", `✓ ${row.right}/${row.total}`),
          node("b", "fq-board-points", String(row.points)),
        );
        table.appendChild(item);
      });
      result.appendChild(table);
    } else {
      result.appendChild(metrics);
    }

    // Five places as cards; longer rounds as a strip of flags.
    const recap = node("ol", "fq-recap");
    recap.classList.toggle("is-compact", round.questions.length > 5);
    round.questions.forEach((question, index) => {
      const entry = entryOf(question.answerId);
      if (!entry) {
        return;
      }
      const item = node("li", "fq-recap-item");
      item.dataset.result = resultOf(question);
      item.style.setProperty("--i", String(index));
      item.title = getLabel(round.list, entry);
      if (multi) {
        item.style.setProperty("--pc", PLAYER_COLORS[playerOf(question)]);
      }
      const flag = createFlag(round.list, entry, "fq-recap-flag");
      if (flag) {
        item.appendChild(flag);
      }
      item.append(
        node("span", "fq-recap-name", getLabel(round.list, entry)),
        node("span", "fq-recap-mark", { right: "✓", tip: "💡", wrong: "✗", skip: "⏭" }[resultOf(question)] || ""),
      );
      recap.appendChild(item);
    });
    result.appendChild(recap);

    const again = node("button", "fq-again");
    again.type = "button";
    again.setAttribute("aria-keyshortcuts", "Enter");
    const key = node("kbd", "fq-key", "Enter");
    key.setAttribute("aria-hidden", "true");
    again.append(key, node("span", "", t("facts.quiz.again")));
    again.addEventListener("click", () => {
      startRound(round.list);
      holdScroll(() => render({ animate: true }));
      rootEl.querySelector(".fq-option")?.focus({ preventScroll: true });
      settleOnStage(".fq-options");
    });
    result.appendChild(again);
    const fx = node("div", "fq-fx");
    fx.setAttribute("aria-hidden", "true");
    card.append(result, fx);
    fitAll(result);

    if (animate && !prefersReducedEffects()) {
      countUp(scoreValue, points);
      if (grade !== "low") {
        requestAnimationFrame(() => burstFrom(score, grade === "perfect" ? BURST_BIG : BURST_RIGHT, false));
      }
    }
  }

  function countUp(element, target) {
    const start = performance.now();
    const duration = 650 + target * 40;
    const step = (now) => {
      const progress = Math.min(1, (now - start) / duration);
      element.textContent = String(Math.round(target * (1 - (1 - progress) ** 3)));
      if (progress < 1 && element.isConnected) {
        requestAnimationFrame(step);
      }
    };
    requestAnimationFrame(step);
  }

  function render({ animate = false } = {}) {
    if (!contentEl) {
      return;
    }
    if (!round) {
      contentEl.replaceChildren(node("p", "fq-empty", t("facts.quiz.empty")));
      return;
    }
    rootEl = node("section", "facts-quiz");
    rootEl.tabIndex = -1;
    rootEl.dataset.list = round.list;
    rootEl.setAttribute("aria-label", t("facts.quiz.title"));
    const cardEl = node("div", "fq-card");
    cardEl.dataset.onboardingTarget = "quiz-card";
    rootEl.append(createStats(), createProgress(), cardEl);
    settingsEl = createSettings();
    contentEl.replaceChildren(rootEl, settingsEl);
    watchWidth();
    // Back on the quiz in speed mode: the open question gets its full time.
    if (round.rules.speed && !isDone() && current() && !isAnswered(current())) {
      current().deadline = undefined;
    }
    if (isDone()) {
      renderResult({ animate });
    } else {
      renderQuestion({ animate });
    }
    syncStats();
    syncAsk();
    runTimer();
    if (animate && isMulti() && !isDone() && round.index === 0) {
      turnPop(0);
    }
  }

  // ── Settings ─────────────────────────────────────────────────────────
  function createSettings() {
    const multi = settings.players > 1;
    return renderQuizSettings({
      t,
      settings,
      pending: Boolean(round) && !isDone() && !sameRoundRules(round.rules, settings),
      record: round && !multi ? readBest(bestKey(round.list, settings)) : null,
      onChange: changeSetting,
      onName: renamePlayer,
      onRestart: restartRound,
    });
  }

  function refreshSettings() {
    if (!settingsEl?.isConnected) {
      return;
    }
    const fresh = createSettings();
    settingsEl.replaceWith(fresh);
    settingsEl = fresh;
  }

  // Names change as they are typed: the chips follow, nothing re-renders
  // (the field keeps its focus).
  function renamePlayer(index, value) {
    const names = [...settings.names];
    names[index] = cleanName(value);
    settings = { ...settings, names };
    writeQuizSettings(settings);
    rootEl?.querySelectorAll(".fq-player-name").forEach((label, player) => {
      label.textContent = playerName(player);
    });
  }

  function restartRound() {
    if (!round) {
      return;
    }
    startRound(round.list);
    holdScroll(() => render({ animate: true }));
  }

  // A round rule deals a new round at once when nothing is lost (no answer
  // yet, or the round is over); mid-round it waits, with a restart offer.
  // Flags and auto-next are only view and apply now.
  function changeSetting(key, value) {
    if (settings[key] === value) {
      return;
    }
    const hadFocus = Boolean(document.activeElement?.closest?.(".fq-settings"));
    settings = { ...settings, [key]: value };
    writeQuizSettings(settings);
    if (!round) {
      return;
    }
    if (isRoundRule(key)) {
      const untouched = !round.questions.some(isAnswered);
      if (untouched || isDone()) {
        restartRound();
      } else {
        refreshSettings();
      }
    } else {
      holdScroll(() => render({ animate: false }));
      // Auto-next switched on or off after an answer counts for that answer.
      if (key === "auto") {
        clearTimeout(autoTimer);
        if (isAnswered(current()) && !isDone()) scheduleAuto(current());
      }
    }
    // Keep the keyboard where it was: on the control just chosen.
    if (hadFocus) {
      const target = ["level", "length", "players"].includes(key) ? `${key}:${value}` : key;
      settingsEl?.querySelector(`[data-focus="${target}"]`)?.focus({ preventScroll: true });
    }
  }

  // ── Effects ──────────────────────────────────────────────────────────
  // Emoji sparks out of an element (the same float and drop as the typing
  // game's answer field), drawn in the card's effect layer.
  function burstFrom(element, symbols, isError) {
    const fx = rootEl?.querySelector(".fq-fx");
    if (!fx || !element || prefersReducedEffects()) {
      return;
    }
    const layer = fx.getBoundingClientRect();
    const box = element.getBoundingClientRect();
    const cx = box.left + box.width / 2 - layer.left;
    const cy = box.top + box.height / 2 - layer.top;
    const spread = Math.max(40, Math.min(box.width * 0.45, 220));
    fx.replaceChildren();
    symbols.forEach((symbol, index) => {
      const piece = node("span", `fq-spark${isError ? " is-error" : ""}`, symbol);
      const share = symbols.length > 1 ? index / (symbols.length - 1) : 0.5;
      const x0 = (share - 0.5) * spread * 1.4;
      const angle = isError ? 0 : (share - 0.5) * 1.9;
      const reach = isError ? 18 + Math.random() * 18 : 60 + Math.random() * 50;
      piece.style.left = `${cx}px`;
      piece.style.top = `${cy}px`;
      piece.style.setProperty("--x0", `${x0.toFixed(1)}px`);
      piece.style.setProperty("--y0", `${(Math.random() * 10 - 5).toFixed(1)}px`);
      piece.style.setProperty("--dx", `${(Math.sin(angle) * reach + (Math.random() * 16 - 8)).toFixed(1)}px`);
      piece.style.setProperty("--dy", `${(isError ? reach : -Math.cos(angle) * reach).toFixed(1)}px`);
      piece.style.setProperty("--fall", `${(isError ? 30 : 26 + Math.random() * 20).toFixed(1)}px`);
      piece.style.setProperty("--rot", `${(Math.random() * 70 - 35).toFixed(0)}deg`);
      piece.style.animationDelay = `${index * 22}ms`;
      fx.appendChild(piece);
    });
    setTimeout(() => {
      if (fx.isConnected) {
        fx.querySelectorAll(".fq-spark").forEach((piece) => piece.remove());
      }
    }, 1500);
  }

  // Three right in a row (and every further one): rings and the count.
  function streakPop(count) {
    const fx = rootEl?.querySelector(".fq-fx");
    if (!fx || prefersReducedEffects()) {
      return;
    }
    const pop = node("div", "fq-combo");
    pop.dataset.tier = count >= 7 ? "3" : count >= 5 ? "2" : "1";
    const rings = node("span", "fq-combo-rings");
    for (let i = 0; i < 3; i += 1) {
      const ring = node("span", "fq-combo-ring");
      ring.style.setProperty("--i", String(i));
      rings.appendChild(ring);
    }
    // The number is solid in 3D: a face over darker copies set further back.
    const core = node("span", "fq-combo-core");
    const number = node("span", "fq-combo-count");
    for (let depth = 7; depth >= 1; depth -= 1) {
      const layer = node("span", "fq-combo-depth", String(count));
      layer.style.setProperty("--z", String(depth));
      number.appendChild(layer);
    }
    number.appendChild(node("span", "fq-combo-face", String(count)));
    const fire = node("span", "fq-combo-fire", "🔥");
    const head = node("span", "fq-combo-head");
    head.append(fire, number);
    head.setAttribute("aria-hidden", "true");
    core.append(head, node("span", "fq-combo-label", t("facts.quiz.streak")));
    pop.append(rings, core);
    fx.appendChild(pop);
    setTimeout(() => pop.remove(), 1600);
  }

  // Whose turn: the player's name flies in, in their colour, and away.
  function turnPop(player) {
    const fx = rootEl?.querySelector(".fq-fx");
    if (!fx) {
      return;
    }
    fx.querySelector(".fq-turn")?.remove();
    const pop = node("div", "fq-turn");
    pop.style.setProperty("--pc", PLAYER_COLORS[player]);
    pop.setAttribute("role", "status");
    pop.append(node("span", "fq-turn-text", t("facts.quiz.turn", { name: playerName(player) })));
    fx.appendChild(pop);
    setTimeout(() => pop.remove(), prefersReducedEffects() ? 900 : 1300);
  }

  // ── Actions ──────────────────────────────────────────────────────────
  function answer(id) {
    const question = current();
    if (!question || isAnswered(question)) {
      return;
    }
    question.pickedId = id;
    const right = id === question.answerId;
    const run = right ? streakOf(question) + 1 : 0;
    setStreak(question, run);
    round.bestStreak = Math.max(round.bestStreak, run);
    settle(question);
    const picked = rootEl.querySelector(`.fq-option[data-id="${cssQuote(id)}"]`);
    buzz(right ? "right" : "wrong");
    if (right) {
      window.dispatchEvent(new CustomEvent("germancro:right-answer", { detail: { id: question.answerId } }));
      burstFrom(picked, run >= 3 ? BURST_BIG : BURST_RIGHT, false);
      if (run >= 3) {
        streakPop(run);
      }
    } else {
      burstFrom(picked, BURST_WRONG, true);
    }
  }

  function skipQuestion() {
    const question = current();
    if (!question || isAnswered(question)) {
      return;
    }
    question.skipped = true;
    setStreak(question, 0);
    settle(question);
  }

  // Speed mode ran out: the question counts as missed.
  function timeOut() {
    const question = current();
    if (!question || isAnswered(question)) {
      return;
    }
    question.timedOut = true;
    answerEvent = null;
    skipQuestion();
  }

  // Auto-next: after an answer the quiz moves on by itself; a tap or key
  // before that just gets there sooner. While the tutorial modal is open the
  // move-on keeps waiting — the round resumes when the tour is closed.
  function scheduleAuto(question) {
    clearTimeout(autoTimer);
    if (!settings.auto) {
      return;
    }
    const wait = resultOf(question) === "right" ? AUTO_NEXT_MS.right : AUTO_NEXT_MS.other;
    rootEl.querySelector(".fq-reveal")?.style.setProperty("--auto-ms", `${wait}ms`);
    rootEl.classList.add("is-auto");
    autoTimer = setTimeout(() => {
      if (rootEl?.isConnected && current() === question && !isDone()) {
        if (isOutOfSight()) {
          scheduleAuto(question);
          return;
        }
        next({ auto: true });
      }
    }, wait);
  }

  // After an answer: mark the options and lift both covers (the second
  // fact and the panel about the place). Nothing is added, so nothing moves.
  function settle(question) {
    paintOptions(question);
    const card = rootEl.querySelector(".fq-card");
    card.dataset.result = resultOf(question);
    settledAt = performance.now();
    rememberMissed(question);
    syncTip();
    syncReveal();
    syncStats();
    if (rootEl.contains(document.activeElement)) {
      rootEl.focus({ preventScroll: true });
    }
    scheduleAuto(question);
  }

  function useTip() {
    const question = current();
    if (!question || isAnswered(question) || question.tipUsed) {
      return;
    }
    if (!round.rules.tips) {
      return;
    }
    question.tipUsed = true;
    const hadFocus = rootEl.contains(document.activeElement);
    syncTip();
    if (hadFocus) {
      rootEl.querySelector(".fq-option")?.focus({ preventScroll: true });
    }
  }

  // Next question (or the results): the card slides out, the next one in.
  function next({ auto = false } = {}) {
    const question = current();
    if (!question || !isAnswered(question) || leaving) {
      return;
    }
    clearTimeout(autoTimer);
    clearTimeout(continueTimer);
    rootEl.classList.remove("is-auto", "is-continuation-ready");
    const card = rootEl.querySelector(".fq-card");
    const hadFocus = rootEl.contains(document.activeElement);
    const go = () => {
      leaving = false;
      // Closed or turned off in the meantime: the answer stays as it is.
      if (!round || !rootEl || current() !== question) {
        return;
      }
      if (round.index < round.questions.length - 1) {
        round.index += 1;
        holdScroll(() => renderQuestion({ animate: true }));
        syncStats();
        syncAsk();
        if (hadFocus) {
          rootEl.querySelector(".fq-option")?.focus({ preventScroll: true });
        }
        settleOnStage(".fq-options", { auto });
        if (isMulti()) {
          turnPop(playerOf(current()));
        }
        return;
      }
      finish({ auto });
    };
    if (prefersReducedEffects() || !card) {
      go();
      return;
    }
    leaving = true;
    card.classList.add("is-leaving");
    setTimeout(go, 170);
  }

  function finish({ auto = false } = {}) {
    round.endedAt = performance.now();
    const points = totalPoints();
    const best = bestOf(round.list);
    if (!isMulti() && points > best) {
      // The first round only sets the mark; beating it is the news.
      round.newBest = best > 0;
      bests.set(bestKey(round.list), points);
      writeBest(bestKey(round.list), points);
    }
    rootEl.classList.remove("is-answered");
    holdScroll(() => renderResult({ animate: true }));
    syncStats();
    syncAsk();
    runTimer();
    refreshSettings();
    rootEl.querySelector(".fq-again")?.focus({ preventScroll: true });
    settleOnStage(".fq-again", { auto });
  }

  // Tap anywhere to continue: inside the quiz anything (the locked answers
  // too), elsewhere on the page anything that is not a control of its own.
  function onPageClick(event) {
    if (!rootEl?.isConnected || !rootEl.getClientRects().length ||
        (document.body.dataset.page && document.body.dataset.page !== "quiz") ||
        isDone() || event.defaultPrevented || event.button !== 0) {
      return;
    }
    const question = current();
    if (!question || !isAnswered(question) || event === answerEvent) {
      return;
    }
    if (performance.now() - settledAt < CONTINUE_GUARD_MS || isModalOpen()) {
      return;
    }
    const target = event.target instanceof Element ? event.target : null;
    if (!target) {
      return;
    }
    const control = target.closest("a, button, input, select, textarea, label, summary, [contenteditable], [role='button'], [role='switch'], [role='tab'], [role='link'], [role='checkbox']");
    if (control && !(rootEl.contains(control) && control.matches(".fq-option"))) {
      return;
    }
    if (window.getSelection && !window.getSelection().isCollapsed) {
      return;
    }
    next();
  }
  document.addEventListener("click", onPageClick);
  // Hold the clock at once: a phone stops all timers with the screen.
  document.addEventListener("visibilitychange", () => syncTimer());

  // One scroll rule for the whole round: answering never moves the page (the
  // answer panel is sticky, so it is always in sight), and a new question only
  // moves it when the question or its answers are partly hidden. It then goes
  // to one fixed spot, the quiz at the top of the screen, and stays there for
  // the rest of the round. A round that moves on by itself never pulls back a
  // reader who has scrolled away.
  function settleOnStage(lastPart, { auto = false } = {}) {
    requestAnimationFrame(() => {
      const last = rootEl?.isConnected ? rootEl.querySelector(lastPart) : null;
      if (!last) {
        return;
      }
      const root = rootEl.getBoundingClientRect();
      const dock = document.querySelector(".page-dock")?.getBoundingClientRect();
      const floor = dock?.height && dock.top > 0 ? Math.min(window.innerHeight, dock.top) : window.innerHeight;
      if (auto && (root.bottom < floor * 0.35 || root.top > floor * 0.65)) {
        return;
      }
      const start = rootEl.querySelector(".fq-card").getBoundingClientRect().top;
      // A sliver of a few pixels is no reason to move the whole screen.
      const isVisible = start >= -4 && last.getBoundingClientRect().bottom <= floor + 4;
      if (isVisible || Math.abs(root.top) <= 2) {
        return;
      }
      window.scrollTo({ top: window.scrollY + root.top, behavior: prefersReducedEffects() ? "instant" : "smooth" });
    });
  }

  function take(event) {
    event.preventDefault();
    event.stopPropagation();
  }

  // Keys like the typing game: A–C (or 1–3) answer, T tip, S skip, Enter (or Space,
  // →) next. Only
  // while the quiz is on screen and nothing else takes typing.
  function onKeyDown(event) {
    if (!rootEl?.isConnected || event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) {
      return;
    }
    const target = event.target;
    // A field that takes typing keeps its keys while it is on screen (the
    // typing game's answer field stays focused when you scroll down here).
    const field = target instanceof Element
      ? target.closest("input, textarea, select, [contenteditable=''], [contenteditable='true']")
      : null;
    if (isModalOpen()) {
      return;
    }
    if (field) {
      if (field.closest(".facts-panel")) {
        return;
      }
      const fieldBox = field.getBoundingClientRect();
      if (fieldBox.bottom > 0 && fieldBox.top < window.innerHeight) {
        return;
      }
    }
    const box = rootEl.getBoundingClientRect();
    if (box.bottom < 60 || box.top > window.innerHeight - 60) {
      return;
    }
    const key = event.key;
    if (isDone()) {
      const onOther = target instanceof Element && target.closest("button, a") && !target.closest(".fq-again");
      if (key === "Enter" && !onOther) {
        take(event);
        rootEl.querySelector(".fq-again")?.click();
      }
      return;
    }
    const question = current();
    if (!question) {
      return;
    }
    const letter = OPTION_LETTERS.indexOf(key.toUpperCase());
    if (/^[1-9]$/.test(key) || (key.length === 1 && letter >= 0)) {
      const option = rootEl.querySelectorAll(".fq-option")[letter >= 0 ? letter : Number(key) - 1];
      if (option && !isAnswered(question)) {
        take(event);
        option.click();
      }
    } else if ((key === "Enter" || key === " " || key === "ArrowRight") && isAnswered(question)) {
      // A control outside the quiz keeps its own Enter and Space.
      if (target instanceof Element && !rootEl.contains(target) && target.closest("button, a, summary, [role='button']")) {
        return;
      }
      take(event);
      if (performance.now() - settledAt >= CONTINUE_GUARD_MS) next();
    } else if ((key === "t" || key === "T") && !isAnswered(question)) {
      take(event);
      useTip();
    } else if ((key === "s" || key === "S") && !isAnswered(question)) {
      take(event);
      skipQuestion();
    }
  }
  // Capture phase: a key the quiz takes does not also reach the game.
  document.addEventListener("keydown", onKeyDown, true);

  // A new width changes what fits: fit the text again (the boxes stay).
  let widthObserver = null;
  let observedWidth = 0;
  function watchWidth() {
    if (typeof ResizeObserver !== "function") {
      return;
    }
    widthObserver?.disconnect();
    observedWidth = 0;
    widthObserver = new ResizeObserver(([entry]) => {
      const width = Math.round(entry.contentRect.width);
      if (width && width !== observedWidth) {
        observedWidth = width;
        fitAll(rootEl);
      }
    });
    widthObserver.observe(rootEl);
  }

  // ── Public ───────────────────────────────────────────────────────────
  // show(list): keep a running round of the same list (re-render after a
  // language switch), otherwise deal a new one.
  function show(list) {
    if (!round || round.list !== list || !round.questions.length) {
      startRound(list);
      render({ animate: true });
      return;
    }
    if (stoppedAt) {
      round.startedAt += performance.now() - stoppedAt;
      stoppedAt = 0;
    }
    render({ animate: false });
    if (isAnswered(current()) && !isDone()) scheduleAuto(current());
  }

  function stop() {
    if (rootEl && round && !isDone()) {
      stoppedAt = pausedSince || performance.now();
    }
    clearInterval(timerId);
    clearTimeout(autoTimer);
    clearTimeout(continueTimer);
    timerId = 0;
    pausedSince = 0;
    pausedRemaining = 0;
    widthObserver?.disconnect();
    rootEl = null;
  }

  return { show, stop };
}

// Nobody can answer now: the clock and "next by itself" wait.
function isOutOfSight() {
  return document.hidden || (document.body.dataset.page || "quiz") !== "quiz" || isModalOpen();
}

// Only a modal dialog takes the page; the welcome card is an open but
// non-modal dialog and must not stop the quiz.
function isModalOpen() {
  return [...document.querySelectorAll("dialog[open]")].some((dialog) => {
    try {
      return dialog.matches(":modal");
    } catch {
      return true;
    }
  });
}

// Option ids are plain slugs; quote characters that would end the selector.
function cssQuote(value) {
  return String(value).replace(/["\\]/g, "\\$&");
}
