// The facts quiz: a round of five questions about the open list (German
// states, Europe or the world). Each question shows one fact about a hidden
// place and three places to choose from; the Tip button adds a second fact
// for half the points. After each answer an info card names the place with
// a few more facts. The round ends on a results screen. It plays like the
// typing game: stats on top, a five-step progress track, keycaps 1–3, Enter
// for "next", sparks for right answers and a shake for wrong ones.

import { COUNTRY_NOTABLE_PEOPLE } from "./notable-people.js";
import { STATE_NOTABLE_PEOPLE } from "./config.js";
import { isNonEmptyFactValue } from "./localization.js";
import { holdScroll } from "../ui/scroll-floor.js";

export const QUIZ_ROUND_LENGTH = 5;
const OPTION_COUNT = 3;
const POINTS_CLEAN = 2;
const POINTS_WITH_TIP = 1;
const RECENT_LIMIT = 10;
// One record per list: 16 states are easier than 32 world countries.
const BEST_STORAGE_PREFIX = "germancro.factsQuizBest.";
const WORD_LANGUAGES = [["de", "de"], ["hr", "hr"], ["en", "gb"]];

const PEOPLE_GROUPS = [["science", "🔬"], ["engineering", "⚙️"], ["art", "🎨"], ["politics", "🗳️"]];
const BURST_RIGHT = ["✨", "⭐", "💫", "🌟", "✨", "⭐", "💫", "✨"];
const BURST_BIG = ["🎉", "✨", "⭐", "🎊", "🌟", "💫", "🎉", "✨", "🥳", "⭐"];
const BURST_WRONG = ["❌", "💢", "😬", "❌", "💦"];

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

function fold(text) {
  return String(text ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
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

function formatClock(ms) {
  const seconds = Math.max(0, Math.floor(ms / 1000));
  return `${String(Math.floor(seconds / 60)).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`;
}

export function createCountryQuiz({ t, translator, contentEl, getEntries, getLabel, getFlag, getNameIn, getTargetLanguage, prefersReducedEffects }) {
  const { translateFactScalar, translateFactQuantity, translateFactYear, translateFactList } = translator;

  let round = null;
  let streak = 0;
  const bests = new Map();
  function bestOf(list) {
    if (!bests.has(list)) {
      bests.set(list, readBest(list));
    }
    return bests.get(list);
  }
  const recent = [];
  let rootEl = null;
  let timerId = 0;

  // ── Clues ────────────────────────────────────────────────────────────
  // Each kind reads one field of a place. ease: how much it gives away
  // (the shown fact is the harder one, the tip the easier one).
  function peopleOf(list, entry) {
    return (list === "germany" ? STATE_NOTABLE_PEOPLE : COUNTRY_NOTABLE_PEOPLE)[entry.id] || {};
  }

  function allPeople(list, entry) {
    return Object.values(peopleOf(list, entry)).flat().map(fold);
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
      value: (list, entry) => (fold(entry.largest_city) !== fold(entry.capital) ? translateFactScalar(entry.largest_city) : ""),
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
      label: () => t("facts.fields.joined"),
      value: (list, entry) => translateFactYear(entry.joined_or_founded),
    },
    currency: {
      icon: "💶", ease: 2, lists: ["europe", "world"],
      label: () => t("facts.fields.currency"),
      value: (list, entry) => translateFactScalar(entry.currency),
    },
    language: {
      icon: "🗣️", ease: 2, lists: ["europe", "world"],
      label: () => t("facts.fields.language"),
      value: (list, entry) => translateFactScalar(entry.language),
    },
    callingCode: {
      icon: "📞", ease: 1, lists: ["europe", "world"],
      label: () => t("facts.fields.callingCode"),
      value: (list, entry) => entry.calling_code || "",
    },
    internetTld: {
      icon: "🌐", ease: 2, lists: ["europe", "world"],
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
      .flatMap((name) => fold(name).split(/[^a-z]+/))
      .filter((word) => word.length >= 4)
      .map((word) => word.slice(0, 5)))];
  }

  function givesAway(text, stems) {
    const folded = fold(text);
    return stems.some((stem) => folded.includes(stem));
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
      if (!isNonEmptyFactValue(value) || givesAway(value, stems)) {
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
      return !allPeople(list, other).includes(fold(clue.person));
    }
    const spec = CLUE_KINDS[clue.kind];
    if (spec.items) {
      const stems = nameStems(list, answer);
      const shown = spec.items(list, answer).filter((item) => !givesAway(item, stems)).slice(0, spec.max).map(fold);
      const theirs = new Set(spec.items(list, other).map(fold));
      return shown.length > 0 && !shown.every((item) => theirs.has(item));
    }
    return fold(spec.value(list, other)) !== fold(spec.value(list, answer));
  }

  function buildQuestion(list, answer, entries) {
    const clues = candidateClues(list, answer);
    const others = shuffle(entries.filter((entry) => entry.id !== answer.id));
    for (let i = 0; i < clues.length; i += 1) {
      for (let j = 0; j < clues.length; j += 1) {
        if (i === j || clues[i].kind === clues[j].kind) {
          continue;
        }
        const [shown, tip] = clues[i].ease <= clues[j].ease ? [clues[i], clues[j]] : [clues[j], clues[i]];
        const fits = others.filter((other) => distinct(list, answer, other, shown) && distinct(list, answer, other, tip));
        if (fits.length >= OPTION_COUNT - 1) {
          return {
            answerId: answer.id,
            optionIds: shuffle([answer.id, ...fits.slice(0, OPTION_COUNT - 1).map((entry) => entry.id)]),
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
    const entries = getEntries(list).filter((entry) => entry?.id);
    if (entries.length < OPTION_COUNT) {
      round = null;
      return;
    }
    const fresh = shuffle(entries.filter((entry) => !recent.includes(entry.id)));
    const order = [...fresh, ...shuffle(entries.filter((entry) => recent.includes(entry.id)))];
    const questions = [];
    for (const answer of order) {
      if (questions.length >= QUIZ_ROUND_LENGTH) {
        break;
      }
      const question = buildQuestion(list, answer, entries);
      if (question) {
        questions.push(question);
        recent.push(answer.id);
      }
    }
    while (recent.length > Math.min(RECENT_LIMIT, entries.length - QUIZ_ROUND_LENGTH)) {
      recent.shift();
    }
    round = {
      list,
      questions,
      index: 0,
      startedAt: performance.now(),
      endedAt: 0,
      bestStreak: 0,
      newBest: false,
    };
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
    stats.append(left, right);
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
    set(".is-streak", t("facts.quiz.streak"), streak);
    set(".is-best", t("facts.quiz.best"), bestOf(round.list));

    rootEl.querySelectorAll(".fq-seg").forEach((segment, index) => {
      const question = round.questions[index];
      segment.dataset.state = question && isAnswered(question)
        ? resultOf(question)
        : index === round.index && !done ? "current" : "";
    });
    const track = rootEl.querySelector(".fq-progress");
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
      track.appendChild(segment);
    });
    return track;
  }

  // The question on the left (the list is the lit button above), the
  // round clock on the right.
  function createTopbar() {
    const bar = node("div", "fq-topbar");
    const timer = node("span", "fq-timer", "00:00");
    timer.setAttribute("aria-hidden", "true");
    bar.append(node("span", "fq-ask"), timer);
    return bar;
  }

  function syncAsk() {
    const ask = rootEl?.querySelector(".fq-ask");
    if (ask && round) {
      ask.textContent = isDone()
        ? t("facts.quiz.done")
        : round.list === "germany" ? t("facts.quiz.askState") : t("facts.quiz.askCountry");
    }
  }

  function syncTimer() {
    const timer = rootEl?.querySelector(".fq-timer");
    if (!timer || !round) {
      return;
    }
    timer.textContent = formatClock((round.endedAt || performance.now()) - round.startedAt);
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
    }, 1000);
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
    const key = node("kbd", "fq-key", String(index + 1));
    key.setAttribute("aria-hidden", "true");
    button.appendChild(key);
    const flag = createFlag(round.list, entry, "fq-option-flag");
    if (flag) {
      button.appendChild(flag);
    }
    const name = getLabel(round.list, entry);
    button.append(node("span", "fq-option-name", name), node("span", "fq-option-mark"));
    button.querySelector(".fq-option-mark").setAttribute("aria-hidden", "true");
    button.setAttribute("aria-label", t("facts.quiz.option", { n: index + 1, name }));
    button.setAttribute("aria-keyshortcuts", String(index + 1));
    button.addEventListener("click", () => answer(entry.id));
    return button;
  }

  // Before an answer: Tip (left) and Skip (right), with the keys in
  // between on keyboards. After it: one wide Next button under the info.
  function createActions() {
    const row = node("div", "fq-actions");
    const tip = node("button", "fq-tip");
    tip.type = "button";
    tip.setAttribute("aria-keyshortcuts", "T");
    tip.append(node("span", "fq-btn-icon", "💡"), node("span", "fq-btn-label"), node("small", "fq-btn-note"));
    tip.addEventListener("click", useTip);

    const keys = node("span", "fq-keys");
    keys.setAttribute("aria-hidden", "true");

    const skip = node("button", "fq-skip");
    skip.type = "button";
    skip.setAttribute("aria-keyshortcuts", "S");
    skip.append(node("span", "fq-btn-icon", "⏭️"), node("span", "fq-btn-label"));
    skip.addEventListener("click", skipQuestion);

    const nextBtn = node("button", "fq-next");
    nextBtn.type = "button";
    nextBtn.setAttribute("aria-keyshortcuts", "Enter");
    const key = node("kbd", "fq-key", "Enter");
    nextBtn.append(key, node("span", "fq-next-label"), node("span", "fq-next-arrow", "→"));
    nextBtn.addEventListener("click", next);

    row.append(tip, keys, skip, nextBtn);
    row.querySelectorAll(".fq-btn-icon, .fq-key, .fq-next-arrow").forEach((icon) => icon.setAttribute("aria-hidden", "true"));
    return row;
  }

  function syncActions() {
    const question = current();
    const row = rootEl?.querySelector(".fq-actions");
    if (!row || !question) {
      return;
    }
    const answered = isAnswered(question);
    const last = round.index >= round.questions.length - 1;
    const tip = row.querySelector(".fq-tip");
    tip.querySelector(".fq-btn-label").textContent = t("facts.quiz.tip");
    tip.querySelector(".fq-btn-note").textContent = question.tipUsed ? "✓" : t("facts.quiz.tipNote");
    tip.disabled = answered || question.tipUsed;
    tip.classList.toggle("is-used", question.tipUsed);
    row.querySelector(".fq-skip .fq-btn-label").textContent = t("facts.quiz.skip");
    row.querySelector(".fq-skip").disabled = answered;
    row.querySelector(".fq-keys").textContent = t("facts.quiz.keys");
    const nextBtn = row.querySelector(".fq-next");
    nextBtn.hidden = !answered;
    nextBtn.querySelector(".fq-next-label").textContent = last ? t("facts.quiz.toResult") : t("facts.quiz.next");
    row.classList.toggle("is-answered", answered);
    const worth = rootEl.querySelector(".fq-clue-worth");
    if (worth) {
      worth.textContent = answered ? "" : `+${question.tipUsed ? POINTS_WITH_TIP : POINTS_CLEAN}`;
      worth.classList.toggle("is-cut", question.tipUsed);
    }
  }

  function createInfo(question) {
    const entry = entryOf(question.answerId);
    const result = resultOf(question);
    const info = node("div", "fq-info");
    info.dataset.result = result;
    info.setAttribute("role", "status");

    const head = node("div", "fq-info-head");
    const verdict = node("span", "fq-info-verdict", {
      right: `✓ ${t("facts.quiz.right")}`,
      tip: `✓ ${t("facts.quiz.rightTip")}`,
      wrong: `✗ ${t("facts.quiz.wrong")}`,
      skip: `⏭ ${t("facts.quiz.skipped")}`,
    }[result]);
    head.appendChild(verdict);
    if (pointsFor(question)) {
      head.appendChild(node("span", "fq-info-points", `+${pointsFor(question)}`));
    }

    const body = node("div", "fq-info-body");
    const flag = createFlag(round.list, entry, "fq-info-flag");
    if (flag) {
      body.appendChild(flag);
    }
    const copy = node("div", "fq-info-copy");
    copy.append(node("span", "fq-info-name", getLabel(round.list, entry)), createWords(entry));
    const facts = node("div", "fq-info-facts");
    // More about the place: the basics the two clues did not cover.
    const shownKinds = new Set(question.clues.map((clue) => clue.kind));
    const extra = (round.list === "germany"
      ? ["capital", "population", "area", "largestCity", "joined"]
      : ["capital", "population", "area", "language", "currency"])
      .filter((kind) => !shownKinds.has(kind))
      .slice(0, 3)
      .map((kind) => ({ kind }));
    for (const clue of extra) {
      const { icon, label, value } = clueText(round.list, entry, clue);
      if (!isNonEmptyFactValue(value)) {
        continue;
      }
      const fact = node("span", "fq-info-fact");
      fact.title = label;
      const iconEl = node("span", "fq-info-fact-icon", icon);
      iconEl.setAttribute("aria-hidden", "true");
      fact.append(iconEl, node("span", "fq-info-fact-label", label), node("b", "", value));
      facts.appendChild(fact);
    }
    copy.appendChild(facts);
    body.appendChild(copy);
    info.append(head, body);
    return info;
  }

  // The place's name in all three languages, the one being learnt lit.
  function createWords(entry) {
    const words = node("div", "fq-info-words");
    const target = getTargetLanguage?.();
    for (const [locale, flagCode] of WORD_LANGUAGES) {
      const word = node("span", `fq-info-word${locale === target ? " is-target" : ""}`);
      word.lang = locale;
      const flag = node("img", "fq-info-word-flag");
      flag.src = `https://flagcdn.com/${flagCode}.svg`;
      flag.alt = locale.toUpperCase();
      flag.decoding = "async";
      word.append(flag, node("span", "", getNameIn(locale, round.list, entry)));
      words.appendChild(word);
    }
    return words;
  }

  function renderQuestion({ animate }) {
    const question = current();
    const card = rootEl.querySelector(".fq-card");
    card.replaceChildren();
    card.classList.toggle("is-static", !animate);
    card.dataset.result = resultOf(question);
    const answer = entryOf(question.answerId);
    if (!answer) {
      return;
    }

    const clues = node("div", "fq-clues");
    clues.appendChild(createClue(answer, question.clues[0], "is-main"));
    if (question.tipUsed || isAnswered(question)) {
      clues.appendChild(createClue(answer, question.clues[1], question.tipUsed ? "is-tip" : "is-tip is-bonus"));
    }
    card.appendChild(clues);

    const options = node("div", "fq-options");
    question.optionIds.forEach((id, index) => {
      const entry = entryOf(id);
      if (entry) {
        options.appendChild(createOption(entry, index));
      }
    });
    card.appendChild(options);
    if (isAnswered(question)) {
      paintOptions(question);
      card.appendChild(createInfo(question));
    }
    card.appendChild(createActions());
    const fx = node("div", "fq-fx");
    fx.setAttribute("aria-hidden", "true");
    card.appendChild(fx);
    syncActions();
  }

  function paintOptions(question) {
    rootEl.querySelectorAll(".fq-option").forEach((button) => {
      const id = button.dataset.id;
      const isAnswer = id === question.answerId;
      const isPicked = id === question.pickedId;
      button.disabled = true;
      button.classList.toggle("is-answer", isAnswer);
      button.classList.toggle("is-picked", isPicked);
      button.classList.toggle("is-wrong", isPicked && !isAnswer);
      button.classList.toggle("is-dim", !isAnswer && !isPicked);
      button.querySelector(".fq-option-mark").textContent = isAnswer ? "✓" : isPicked ? "✗" : "";
    });
  }

  function renderResult({ animate }) {
    const card = rootEl.querySelector(".fq-card");
    card.replaceChildren();
    card.classList.toggle("is-static", !animate);
    card.dataset.result = "";
    const points = totalPoints();
    const max = round.questions.length * POINTS_CLEAN;
    const right = round.questions.filter((question) => question.pickedId === question.answerId).length;
    const grade = points === max ? "perfect" : points * 2 >= max ? "good" : "low";

    const result = node("div", "fq-result");
    result.dataset.grade = grade;
    result.setAttribute("tabindex", "-1");
    const emoji = node("div", "fq-result-emoji", { perfect: "🏆", good: "🌟", low: "📚" }[grade]);
    emoji.setAttribute("aria-hidden", "true");
    const score = node("div", "fq-result-score");
    const scoreValue = node("b", "", animate && !prefersReducedEffects() ? "0" : String(points));
    score.append(scoreValue, node("small", "", `/${max}`));
    const title = node("div", "fq-result-title", t(`facts.quiz.${grade}`));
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
    result.appendChild(metrics);

    const recap = node("ol", "fq-recap");
    round.questions.forEach((question, index) => {
      const entry = entryOf(question.answerId);
      if (!entry) {
        return;
      }
      const item = node("li", "fq-recap-item");
      item.dataset.result = resultOf(question);
      item.style.setProperty("--i", String(index));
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
      keepInView(rootEl.querySelector(".fq-actions"));
    });
    result.appendChild(again);
    const fx = node("div", "fq-fx");
    fx.setAttribute("aria-hidden", "true");
    card.append(result, fx);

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
    rootEl.dataset.list = round.list;
    rootEl.setAttribute("aria-label", t("facts.quiz.title"));
    rootEl.append(createStats(), createProgress(), createTopbar(), node("div", "fq-card"));
    contentEl.replaceChildren(rootEl);
    if (isDone()) {
      renderResult({ animate });
    } else {
      renderQuestion({ animate });
    }
    syncStats();
    syncAsk();
    runTimer();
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
    const core = node("span", "fq-combo-core");
    core.append(node("span", "fq-combo-count", `🔥 ${count}`), node("span", "fq-combo-label", t("facts.quiz.streak")));
    pop.append(rings, core);
    fx.appendChild(pop);
    setTimeout(() => pop.remove(), 1600);
  }

  // ── Actions ──────────────────────────────────────────────────────────
  function answer(id) {
    const question = current();
    if (!question || isAnswered(question)) {
      return;
    }
    question.pickedId = id;
    const right = id === question.answerId;
    streak = right ? streak + 1 : 0;
    round.bestStreak = Math.max(round.bestStreak, streak);
    settle(question);
    const picked = rootEl.querySelector(`.fq-option[data-id="${cssQuote(id)}"]`);
    if (right) {
      burstFrom(picked, streak >= 3 ? BURST_BIG : BURST_RIGHT, false);
      if (streak >= 3) {
        streakPop(streak);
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
    streak = 0;
    settle(question);
  }

  // After an answer: mark the options, show the second fact if it was
  // not used, add the info card and arm Enter.
  function settle(question) {
    paintOptions(question);
    const card = rootEl.querySelector(".fq-card");
    card.dataset.result = resultOf(question);
    const clues = card.querySelector(".fq-clues");
    if (!question.tipUsed && !clues.querySelector(".is-tip")) {
      clues.appendChild(createClue(entryOf(question.answerId), question.clues[1], "is-tip is-bonus"));
    }
    card.querySelector(".fq-actions").before(createInfo(question));
    syncActions();
    syncStats();
    const nextBtn = card.querySelector(".fq-next");
    if (nextBtn && document.activeElement?.closest?.(".fq-options, .fq-actions")) {
      nextBtn.focus({ preventScroll: true });
    }
    keepInView(nextBtn);
  }

  function useTip() {
    const question = current();
    if (!question || isAnswered(question) || question.tipUsed) {
      return;
    }
    question.tipUsed = true;
    const clues = rootEl.querySelector(".fq-clues");
    clues.appendChild(createClue(entryOf(question.answerId), question.clues[1], "is-tip"));
    syncActions();
  }

  function next() {
    const question = current();
    if (!question || !isAnswered(question)) {
      return;
    }
    if (round.index < round.questions.length - 1) {
      round.index += 1;
      holdScroll(() => renderQuestion({ animate: true }));
      syncStats();
      rootEl.querySelector(".fq-option")?.focus({ preventScroll: true });
      keepInView(rootEl.querySelector(".fq-actions"));
      return;
    }
    round.endedAt = performance.now();
    const points = totalPoints();
    const best = bestOf(round.list);
    if (points > best) {
      // The first round only sets the mark; beating it is the news.
      round.newBest = best > 0;
      bests.set(round.list, points);
      writeBest(round.list, points);
    }
    holdScroll(() => renderResult({ animate: true }));
    syncStats();
    syncAsk();
    runTimer();
    rootEl.querySelector(".fq-again")?.focus({ preventScroll: true });
    keepInView(rootEl.querySelector(".fq-again"));
  }

  // One scroll rule for the whole round, so the page never pumps up and
  // down: bring the given element into view, but never push the top of the
  // quiz (stats and progress) off the screen; if that top is already off,
  // bring it back. The page keeps room below the footer while it shrinks, so
  // a shorter next question does not drag the page up either (holdScroll).
  function keepInView(element) {
    requestAnimationFrame(() => {
      if (!rootEl?.isConnected || !element) {
        return;
      }
      const margin = 10;
      const top = rootEl.getBoundingClientRect().top;
      const bottom = element.getBoundingClientRect().bottom;
      let delta = top < 0 ? top - margin : Math.min(Math.max(0, bottom - window.innerHeight + margin), top - margin);
      if (top > window.innerHeight * 0.6) {
        delta = top - margin;
      }
      if (Math.abs(delta) > 2) {
        window.scrollBy({ top: delta, behavior: prefersReducedEffects() ? "instant" : "smooth" });
      }
    });
  }

  function take(event) {
    event.preventDefault();
    event.stopPropagation();
  }

  // Keys like the typing game: 1–3 answer, T tip, S skip, Enter next. Only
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
    if (document.querySelector("dialog[open]")) {
      return;
    }
    if (field) {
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
    if (/^[1-9]$/.test(key)) {
      const option = rootEl.querySelectorAll(".fq-option")[Number(key) - 1];
      if (option && !option.disabled) {
        take(event);
        option.click();
      }
    } else if (key === "Enter" && isAnswered(question)) {
      if (target instanceof Element && target.closest("button, a") && !target.closest(".fq-next, .fq-option")) {
        return;
      }
      take(event);
      next();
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

  // ── Public ───────────────────────────────────────────────────────────
  // show(list): keep a running round of the same list (re-render after a
  // language switch), otherwise deal a new one.
  function show(list) {
    if (!round || round.list !== list || !round.questions.length) {
      startRound(list);
      render({ animate: true });
      return;
    }
    render({ animate: false });
  }

  function stop() {
    clearInterval(timerId);
    timerId = 0;
    rootEl = null;
  }

  return { show, stop };
}

// Option ids are plain slugs; quote characters that would end the selector.
function cssQuote(value) {
  return String(value).replace(/["\\]/g, "\\$&");
}
