// Quiz settings: a small panel under the quiz, like the typing game's
// settings for the next round. Level, questions per player, players, speed
// and tips shape a round, so a change waits for the next one (or a
// restart); how answers look, auto-next and player names are only view and
// apply at once. The panel never changes its height on its own: the head
// line holds either the record or the "next round" note.

const STORAGE_KEY = "germancro.factsQuizSettings";

export const QUIZ_LEVELS = [["easy", "🌱"], ["medium", "🎯"], ["hard", "🔥"]];
export const QUIZ_LENGTHS = [5, 10, 15, 20];
export const QUIZ_PLAYER_COUNTS = [1, 2, 3, 4];
// How answers show: name and flag, the name alone, or the flag alone.
export const QUIZ_ANSWER_MODES = [["both", "🏳️"], ["names", "🔤"], ["flags", "🚩"]];
// Each player's colour: their frame, their chip, their turn banner.
export const PLAYER_COLORS = ["#3d7bff", "#ff3fa4", "#19d27a", "#ffa21a"];
// Seconds per question in speed mode.
export const SPEED_SECONDS = { easy: 20, medium: 15, hard: 10 };
const NAME_MAX = 14;

const DEFAULTS = Object.freeze({
  level: "medium",
  length: 5,
  players: 1,
  speed: false,
  answers: "both",
  tips: true,
  auto: false,
  names: ["", "", "", ""],
});

// What a round is dealt with; the rest is view.
const ROUND_RULES = ["level", "length", "players", "speed", "tips"];

export function readQuizSettings() {
  let stored = {};
  try {
    stored = JSON.parse(window.localStorage?.getItem(STORAGE_KEY) || "{}") || {};
  } catch {
    stored = {};
  }
  const pick = (value, allowed, fallback) => (allowed.includes(value) ? value : fallback);
  const flag = (value, fallback) => (typeof value === "boolean" ? value : fallback);
  const names = Array.isArray(stored.names) ? stored.names : [];
  return {
    level: pick(stored.level, QUIZ_LEVELS.map(([level]) => level), DEFAULTS.level),
    length: pick(stored.length, QUIZ_LENGTHS, DEFAULTS.length),
    players: pick(stored.players, QUIZ_PLAYER_COUNTS, DEFAULTS.players),
    speed: flag(stored.speed, DEFAULTS.speed),
    // Earlier versions had a flags switch: off meant names only.
    answers: pick(stored.answers, QUIZ_ANSWER_MODES.map(([mode]) => mode), stored.flags === false ? "names" : DEFAULTS.answers),
    tips: flag(stored.tips, DEFAULTS.tips),
    auto: flag(stored.auto, DEFAULTS.auto),
    names: DEFAULTS.names.map((_, index) => cleanName(names[index])),
  };
}

export function writeQuizSettings(settings) {
  try {
    window.localStorage?.setItem(STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // Private mode: the settings last for this visit.
  }
}

export function cleanName(value) {
  return typeof value === "string" ? value.replace(/\s+/g, " ").trimStart().slice(0, NAME_MAX) : "";
}

export function sameRoundRules(a, b) {
  return ROUND_RULES.every((key) => a?.[key] === b?.[key]);
}

export function isRoundRule(key) {
  return ROUND_RULES.includes(key);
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

function capitalized(word) {
  return `${word[0].toUpperCase()}${word.slice(1)}`;
}

// A row of radio keys; arrow keys move the choice, like native radios.
function radioGroup(label, className, onPick) {
  const group = node("div", className);
  group.setAttribute("role", "radiogroup");
  group.setAttribute("aria-label", label);
  group.addEventListener("keydown", (event) => {
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[event.key];
    if (!step) {
      return;
    }
    const radios = Array.from(group.querySelectorAll('[role="radio"]'));
    const index = radios.indexOf(document.activeElement);
    if (index < 0) {
      return;
    }
    event.preventDefault();
    event.stopPropagation();
    const target = radios[(index + step + radios.length) % radios.length];
    onPick(target);
  });
  return group;
}

function radio(className, checked, focusId) {
  const button = node("button", className);
  button.type = "button";
  button.dataset.focus = focusId;
  button.setAttribute("role", "radio");
  button.setAttribute("aria-checked", String(checked));
  // One stop per group for Tab; arrows move inside it.
  button.tabIndex = checked ? 0 : -1;
  return button;
}

// The panel. onChange(key, value) applies a choice, onName(index, name)
// renames a player as they type, onRestart() deals a round with the
// waiting rules. record: the best score for these settings, or null.
export function renderQuizSettings({ t, settings, pending, record, onChange, onName, onRestart }) {
  const panel = node("section", "fq-settings");
  panel.dataset.onboardingTarget = "quiz-settings";
  panel.setAttribute("aria-label", t("facts.quiz.settings"));

  // Head: one line, always the same height. Then the tutorial control, and
  // on the right the "next round" note with a restart, or the record for
  // these settings.
  const head = node("div", "fq-set-head");
  head.appendChild(node("h3", "fq-set-title", t("facts.quiz.settings")));
  const tutorial = node("button", "tutorial-replay-btn fq-tutorial-btn", t("facts.quiz.tutorial"));
  tutorial.type = "button";
  tutorial.setAttribute("aria-label", t("facts.quiz.tutorialAria"));
  head.appendChild(tutorial);
  const side = node("div", "fq-set-side");
  if (pending) {
    const note = node("span", "fq-set-note");
    note.setAttribute("role", "status");
    note.append(node("span", "fq-set-note-long", t("facts.quiz.pending")), node("span", "fq-set-note-short", t("facts.quiz.pendingShort")));
    const restart = node("button", "fq-set-restart");
    restart.type = "button";
    const glyph = node("span", "fq-set-restart-glyph", "↻");
    glyph.setAttribute("aria-hidden", "true");
    restart.append(glyph, node("span", "", t("facts.quiz.restart")));
    restart.addEventListener("click", onRestart);
    side.append(note, restart);
  } else if (record !== null && record !== undefined) {
    const best = node("span", "fq-set-record");
    best.append(node("span", "fq-set-record-label", t("facts.quiz.best")), node("b", "", String(record)));
    const cup = node("span", "", "🏆");
    cup.setAttribute("aria-hidden", "true");
    best.appendChild(cup);
    side.appendChild(best);
  }
  head.appendChild(side);

  // Level: three keys in the level colours, each saying what it means.
  const levels = radioGroup(t("facts.quiz.settings"), "fq-set-levels", (target) => onChange("level", target.dataset.level));
  for (const [level, icon] of QUIZ_LEVELS) {
    const button = radio("fq-set-level", settings.level === level, `level:${level}`);
    button.dataset.level = level;
    button.title = t(`facts.quiz.level${capitalized(level)}Hint`);
    const iconEl = node("span", "fq-set-level-icon", icon);
    iconEl.setAttribute("aria-hidden", "true");
    const copy = node("span", "fq-set-level-copy");
    copy.append(node("span", "fq-set-level-name", t(`facts.quiz.level${capitalized(level)}`)), node("small", "fq-set-level-hint", t(`facts.quiz.level${capitalized(level)}Short`)));
    button.append(iconEl, copy);
    button.addEventListener("click", () => onChange("level", level));
    levels.appendChild(button);
  }

  // Questions and players: a label and a strip of numbered keys.
  const counts = node("div", "fq-set-counts");
  const segmented = (key, label, hint, values) => {
    const field = node("div", "fq-set-field");
    const labelEl = node("span", "fq-set-label", label);
    labelEl.title = hint;
    const group = radioGroup(label, "fq-set-segs", (target) => onChange(key, Number(target.dataset.value)));
    for (const value of values) {
      const button = radio("fq-set-seg", settings[key] === value, `${key}:${value}`);
      button.dataset.value = String(value);
      button.appendChild(node("span", "fq-set-seg-value", String(value)));
      if (key === "players") {
        button.style.setProperty("--seg", PLAYER_COLORS[value - 1]);
        const dots = node("span", "fq-set-dots");
        dots.setAttribute("aria-hidden", "true");
        for (let index = 0; index < value; index += 1) {
          const dot = node("span", "fq-set-dot");
          dot.style.setProperty("--dot", PLAYER_COLORS[index]);
          dots.appendChild(dot);
        }
        button.appendChild(dots);
      }
      button.addEventListener("click", () => onChange(key, value));
      group.appendChild(button);
    }
    field.append(labelEl, group);
    return field;
  };
  counts.append(
    segmented("length", t("facts.quiz.questions"), t("facts.quiz.questionsHint"), QUIZ_LENGTHS),
    segmented("players", t("facts.quiz.players"), t("facts.quiz.players"), QUIZ_PLAYER_COUNTS),
  );

  // Several players: their names, each field in the player's colour.
  const names = node("div", "fq-set-names");
  names.hidden = settings.players < 2;
  names.appendChild(node("span", "fq-set-label", t("facts.quiz.names")));
  const nameList = node("div", "fq-set-name-list");
  for (let index = 0; index < settings.players; index += 1) {
    const input = node("input", "fq-set-name");
    input.type = "text";
    input.maxLength = NAME_MAX;
    input.autocomplete = "off";
    input.spellcheck = false;
    input.value = settings.names[index] || "";
    input.placeholder = t("facts.quiz.player", { n: index + 1 });
    input.setAttribute("aria-label", t("facts.quiz.nameLabel", { n: index + 1 }));
    input.dataset.focus = `name:${index}`;
    input.style.setProperty("--pc", PLAYER_COLORS[index]);
    input.addEventListener("input", () => onName(index, input.value));
    input.addEventListener("keydown", (event) => {
      if (event.key === "Enter") {
        event.preventDefault();
        input.blur();
      }
    });
    nameList.appendChild(input);
  }
  names.appendChild(nameList);

  // Answers: how the three choices show.
  const answers = node("div", "fq-set-field fq-set-answers");
  answers.appendChild(node("span", "fq-set-label", t("facts.quiz.answers")));
  const modes = radioGroup(t("facts.quiz.answers"), "fq-set-segs is-wide", (target) => onChange("answers", target.dataset.value));
  for (const [mode, icon] of QUIZ_ANSWER_MODES) {
    const button = radio("fq-set-seg is-mode", settings.answers === mode, `answers:${mode}`);
    button.dataset.value = mode;
    const iconEl = node("span", "fq-set-mode-icon", icon);
    iconEl.setAttribute("aria-hidden", "true");
    button.append(iconEl, node("span", "fq-set-mode-name", t(`facts.quiz.answers${capitalized(mode)}`)));
    button.addEventListener("click", () => onChange("answers", mode));
    modes.appendChild(button);
  }
  answers.appendChild(modes);

  // Switches: plain label, a short hint under it, a square switch.
  const switches = node("div", "fq-set-switches");
  const seconds = SPEED_SECONDS[settings.level] || SPEED_SECONDS.medium;
  for (const [key, icon, hint] of [
    ["speed", "⚡", t("facts.quiz.speedHint", { s: seconds })],
    ["tips", "💡", t("facts.quiz.tipsHint")],
    ["auto", "⏩", t("facts.quiz.autoHint")],
  ]) {
    const button = node("button", "fq-set-switch");
    button.type = "button";
    button.dataset.key = key;
    button.dataset.focus = key;
    button.setAttribute("role", "switch");
    button.setAttribute("aria-checked", String(Boolean(settings[key])));
    button.title = hint;
    const iconEl = node("span", "fq-set-switch-icon", icon);
    iconEl.setAttribute("aria-hidden", "true");
    const copy = node("span", "fq-set-switch-copy");
    copy.append(node("span", "fq-set-switch-name", t(`facts.quiz.${key}`)), node("small", "fq-set-switch-hint", hint));
    const knob = node("span", "fq-set-knob");
    knob.setAttribute("aria-hidden", "true");
    button.append(iconEl, copy, knob);
    button.addEventListener("click", () => onChange(key, !settings[key]));
    switches.appendChild(button);
  }

  panel.append(head, levels, counts, names, answers, switches);
  return panel;
}
