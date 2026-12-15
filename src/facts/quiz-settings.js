// Quiz settings: a small panel under the quiz, like the typing game's
// settings for the next round. Level, questions per player and players
// shape a round, so a change waits for the next one (or a restart); flags
// and auto-next only change the view and apply at once.

const STORAGE_KEY = "germancro.factsQuizSettings";

export const QUIZ_LEVELS = [["easy", "🌱"], ["medium", "🎯"], ["hard", "🔥"]];
export const QUIZ_LENGTHS = [5, 10, 15, 20];
export const QUIZ_PLAYER_COUNTS = [1, 2, 3, 4];
// Each player's colour: their frame, their chip, their turn banner.
export const PLAYER_COLORS = ["#3d7bff", "#ff3fa4", "#19d27a", "#ffa21a"];
// Seconds per question in speed mode.
export const SPEED_SECONDS = { easy: 20, medium: 15, hard: 10 };

const DEFAULTS = Object.freeze({
  level: "medium",
  length: 5,
  players: 1,
  speed: false,
  flags: true,
  tips: true,
  auto: false,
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
  return {
    level: pick(stored.level, QUIZ_LEVELS.map(([level]) => level), DEFAULTS.level),
    length: pick(stored.length, QUIZ_LENGTHS, DEFAULTS.length),
    players: pick(stored.players, QUIZ_PLAYER_COUNTS, DEFAULTS.players),
    speed: flag(stored.speed, DEFAULTS.speed),
    flags: flag(stored.flags, DEFAULTS.flags),
    tips: flag(stored.tips, DEFAULTS.tips),
    auto: flag(stored.auto, DEFAULTS.auto),
  };
}

export function writeQuizSettings(settings) {
  try {
    window.localStorage?.setItem(STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // Private mode: the settings last for this visit.
  }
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

// The panel. onChange(key, value) applies a choice; onRestart() deals a
// new round with the waiting rules.
export function renderQuizSettings({ t, settings, pending, onChange, onRestart }) {
  const panel = node("section", "fq-settings");
  panel.setAttribute("aria-label", t("facts.quiz.settings"));

  const head = node("div", "fq-set-head");
  const title = node("h3", "fq-set-title", t("facts.quiz.settings"));
  head.appendChild(title);
  if (pending) {
    const note = node("p", "fq-set-note");
    const restart = node("button", "fq-set-restart", t("facts.quiz.restart"));
    restart.type = "button";
    restart.addEventListener("click", onRestart);
    note.append(node("span", "", t("facts.quiz.pending")), restart);
    head.appendChild(note);
  }

  // Level: three keys in the level colours, like the game's.
  const levels = node("div", "fq-set-levels");
  levels.setAttribute("role", "radiogroup");
  levels.setAttribute("aria-label", t("facts.quiz.settings"));
  for (const [level, icon] of QUIZ_LEVELS) {
    const name = t(`facts.quiz.level${level[0].toUpperCase()}${level.slice(1)}`);
    const button = node("button", "fq-set-level");
    button.type = "button";
    button.dataset.level = level;
    button.dataset.focus = `level:${level}`;
    button.setAttribute("role", "radio");
    button.setAttribute("aria-checked", String(settings.level === level));
    button.title = t(`facts.quiz.level${level[0].toUpperCase()}${level.slice(1)}Hint`);
    const iconEl = node("span", "fq-set-level-icon", icon);
    iconEl.setAttribute("aria-hidden", "true");
    button.append(iconEl, node("span", "", name));
    button.addEventListener("click", () => onChange("level", level));
    levels.appendChild(button);
  }

  // Questions and players: two rows of small numbered keys.
  const counts = node("div", "fq-set-counts");
  const segmented = (key, label, hint, values) => {
    const field = node("div", "fq-set-field");
    const labelEl = node("span", "fq-set-label", label);
    labelEl.title = hint;
    const group = node("div", "fq-set-segs");
    group.setAttribute("role", "radiogroup");
    group.setAttribute("aria-label", label);
    for (const value of values) {
      const button = node("button", "fq-set-seg", String(value));
      button.type = "button";
      button.dataset.focus = `${key}:${value}`;
      button.setAttribute("role", "radio");
      button.setAttribute("aria-checked", String(settings[key] === value));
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

  // Switches: plain label and a square switch, like the facts mode toggles.
  const switches = node("div", "fq-set-switches");
  const seconds = SPEED_SECONDS[settings.level] || SPEED_SECONDS.medium;
  for (const [key, icon, hint] of [
    ["speed", "⚡", t("facts.quiz.speedHint", { s: seconds })],
    ["flags", "🏳️", t("facts.quiz.flagsHint")],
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

  panel.append(head, levels, counts, switches);
  return panel;
}
