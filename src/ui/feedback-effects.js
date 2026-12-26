import { getSecureRandomRange } from "../core/random.js";
import { prefersReducedEffects } from "./effects-preference.js";
import {
  comboPop,
  feedbackBurstEl,
  progFill,
  roundTimerEl,
  statsBarEl,
} from "./dom.js";

// Answer feedback: emoji pop up out of the answer field and float away in
// soft arcs (right), or tumble down from it (wrong). A clean answer on a
// streak gets the bigger party set.
const FEEDBACK_BURST_SYMBOLS = Object.freeze({
  success: Object.freeze(["\u2728", "\u2B50", "\u{1F4AB}", "\u2728", "\u{1F31F}", "\u2B50", "\u2728", "\u{1F4AB}"]),
  big: Object.freeze(["\u{1F389}", "\u2728", "\u2B50", "\u{1F38A}", "\u{1F31F}", "\u{1F4AB}", "\u{1F389}", "\u2728", "\u{1F973}", "\u2B50", "\u{1F38A}", "\u2728"]),
  error: Object.freeze(["\u274C", "\u{1F4A2}", "\u{1F62C}", "\u274C", "\u{1F4A6}"]),
});
const FX_SHELL_CLASSES = Object.freeze(["fx-success", "fx-success-big", "fx-error"]);

let feedbackBurstTimer = null;
let feedbackShellTimer = null;
const feedbackBurstPieces = [];
let toastTimer = 0;
let statsAnimationFrame = 0;
let statsAnimationToken = 0;
const statsAnimationTimers = new WeakMap();

function pick(list) {
  return list[getSecureRandomRange(0, list.length - 1)];
}

const FX_PALETTE_BIG = Object.freeze(["#ffc400", "#9be22d", "#19d27a", "#12c2e6", "#3d7bff", "#8b5cff", "#ff3fa4", "#ff7a1a", "#ffffff"]);

function ensureFeedbackBurstPieces(count) {
  if (!feedbackBurstEl) {
    return [];
  }

  while (feedbackBurstPieces.length < count) {
    const piece = document.createElement("span");
    piece.className = "burst-piece";
    piece.hidden = true;
    feedbackBurstEl.appendChild(piece);
    feedbackBurstPieces.push(piece);
  }

  return feedbackBurstPieces;
}

function resetFeedbackBurstPieces() {
  feedbackBurstPieces.forEach((piece) => {
    piece.hidden = true;
    piece.style.animation = "none";
  });
}

function getAnswerShell() {
  return feedbackBurstEl?.parentElement?.querySelector(".input-shell") || null;
}

// Centre the burst on the answer field and return its half extents, so the
// sparks can start on the field's outline wherever the layout put it.
function anchorBurstToShell(shell) {
  const area = feedbackBurstEl.offsetParent || feedbackBurstEl.parentElement;
  if (!shell || !area) {
    return { halfWidth: 120, halfHeight: 24 };
  }

  const shellRect = shell.getBoundingClientRect();
  const areaRect = area.getBoundingClientRect();
  if (!shellRect.width || !shellRect.height) {
    return { halfWidth: 120, halfHeight: 24 };
  }

  feedbackBurstEl.style.left = `${Math.round(shellRect.left - areaRect.left + (shellRect.width / 2))}px`;
  feedbackBurstEl.style.top = `${Math.round(shellRect.top - areaRect.top + (shellRect.height / 2))}px`;
  return { halfWidth: shellRect.width / 2, halfHeight: shellRect.height / 2 };
}

function replayShellEffect(shell, className) {
  if (!shell) {
    return;
  }

  clearTimeout(feedbackShellTimer);
  shell.classList.remove(...FX_SHELL_CLASSES);
  void shell.offsetWidth;
  shell.classList.add(className);
  feedbackShellTimer = setTimeout(() => shell.classList.remove(...FX_SHELL_CLASSES), 900);
}

export function showFeedbackBurst(kind, isBig = false) {
  if (!feedbackBurstEl) {
    return;
  }

  clearTimeout(feedbackBurstTimer);
  if (prefersReducedEffects()) {
    resetFeedbackBurstPieces();
    feedbackBurstEl.className = "feedback-burst";
    return;
  }

  const isError = kind === "error";
  const shell = getAnswerShell();
  const { halfWidth, halfHeight } = anchorBurstToShell(shell);
  replayShellEffect(shell, isError ? "fx-error" : (isBig ? "fx-success-big" : "fx-success"));
  feedbackBurstEl.className = `feedback-burst is-${kind}${isBig ? " is-big" : ""}`;

  const symbols = isError ? FEEDBACK_BURST_SYMBOLS.error : (isBig ? FEEDBACK_BURST_SYMBOLS.big : FEEDBACK_BURST_SYMBOLS.success);
  const count = symbols.length;
  const burstPieces = ensureFeedbackBurstPieces(count);
  // Launch points spread along the field; the reach scales with its width so
  // wide desktop fields and narrow phones both get a balanced fan.
  const spreadX = Math.max(60, Math.min(halfWidth * 0.82, 300));

  burstPieces.forEach((piece, index) => {
    piece.hidden = true;
    piece.style.animation = "none";
    if (index >= count) {
      piece.textContent = "";
      return;
    }

    // Even slots across the field with a little jitter, so nothing clumps.
    const slot = count > 1 ? (index / (count - 1)) * 2 - 1 : 0;
    const x0 = Math.round(slot * spreadX * 0.7 + getSecureRandomRange(-12, 12));
    const outward = slot * getSecureRandomRange(isBig ? 34 : 24, isBig ? 74 : 52);
    let dx;
    let dy;
    let fall;
    if (isError) {
      // Hop up off the field and sink back onto it, clear of the guide note.
      dx = Math.round(outward * 0.6);
      dy = -getSecureRandomRange(24, 42);
      fall = getSecureRandomRange(30, 48);
    } else {
      dx = Math.round(outward);
      dy = -getSecureRandomRange(isBig ? 62 : 46, isBig ? 112 : 84);
      fall = getSecureRandomRange(14, 28);
    }

    piece.textContent = symbols[index];
    piece.style.setProperty("--x0", `${x0}px`);
    piece.style.setProperty("--y0", `${Math.round(-halfHeight * 0.35)}px`);
    piece.style.setProperty("--dx", `${dx}px`);
    piece.style.setProperty("--dy", `${dy}px`);
    piece.style.setProperty("--fall", `${fall}px`);
    piece.style.setProperty("--rot", `${getSecureRandomRange(-38, 38)}deg`);
    piece.style.setProperty("--s-pop", String(getSecureRandomRange(110, 128) / 100));
    piece.style.animationDelay = `${(index % 4) * 45 + getSecureRandomRange(0, 40)}ms`;
    piece.hidden = false;
  });

  void feedbackBurstEl.offsetWidth;
  burstPieces.forEach((piece, index) => {
    if (index < count) {
      piece.style.animation = "";
    }
  });

  feedbackBurstTimer = setTimeout(() => {
    resetFeedbackBurstPieces();
    feedbackBurstEl.className = "feedback-burst";
  }, isBig ? 1600 : 1400);
}

function formatEnterBurstTime(ms) {
  const safeMs = Math.max(0, Number(ms) || 0);
  const totalSeconds = Math.floor(safeMs / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  const tenths = Math.floor((safeMs % 1000) / 100);
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}.${tenths}`;
}

export function showEnterTimeBurst({ currentCardShownAt, getElapsedMs }) {
  if (!roundTimerEl || prefersReducedEffects()) {
    return;
  }

  const pressedAt = Date.now();
  const roundTimeMs = getElapsedMs(pressedAt);
  const cardTimeMs = currentCardShownAt ? pressedAt - currentCardShownAt : roundTimeMs;

  const createBurst = (text, className, removeAfter = 2800) => {
    const burst = document.createElement("span");
    burst.className = `enter-time-burst ${className}`;
    burst.textContent = text;
    roundTimerEl.appendChild(burst);
    window.setTimeout(() => burst.remove(), removeAfter);
  };

  createBurst(formatEnterBurstTime(cardTimeMs), "enter-time-burst-card");
  createBurst(formatEnterBurstTime(roundTimeMs), "enter-time-burst-total", 3200);
}

// Streak burst: centred over the card, square rings expand, shards fan
// out, and the count lands in the middle with one line of praise.
const COMBO_SHARDS = { 1: 10, 2: 14, 3: 20 };
const COMBO_DEPTH = 7;

export function showCombo(streak, translate, message = null) {
  if (streak < 3 || !comboPop) {
    return;
  }

  const key = `combo.${Math.min(streak, 8)}`;
  const comboLabel = translate(key);
  const label = message || (comboLabel && comboLabel !== key ? comboLabel : "");
  const tier = streak >= 8 ? "3" : streak >= 5 ? "2" : "1";

  const span = (className, text) => {
    const element = document.createElement("span");
    element.className = className;
    if (text) element.textContent = text;
    return element;
  };

  const rings = span("combo-rings");
  for (let index = 0; index < 3; index += 1) {
    const ring = span("combo-ring");
    ring.style.setProperty("--i", String(index));
    rings.append(ring);
  }

  const shards = span("combo-shards");
  const shardCount = COMBO_SHARDS[tier];
  for (let index = 0; index < shardCount; index += 1) {
    const shard = span("combo-shard");
    shard.style.setProperty("--a", `${(360 / shardCount) * index + (index % 2 ? 6 : -6)}deg`);
    shard.style.setProperty("--d", `${index % 3 === 0 ? 1.25 : index % 3 === 1 ? 1 : .8}`);
    shard.style.setProperty("--c", String(index % 6));
    shards.append(shard);
  }

  // The count is solid in 3D: a gradient face over a stack of darker
  // copies, each a little further back, so turning it shows its depth.
  const core = span("combo-core");
  const count = span("combo-count");
  const face = span("combo-face");
  face.append(span("combo-times", "\u00D7"), document.createTextNode(String(streak)));
  for (let depth = COMBO_DEPTH; depth >= 1; depth -= 1) {
    const layer = span("combo-depth");
    layer.append(span("combo-times", "\u00D7"), document.createTextNode(String(streak)));
    layer.style.setProperty("--z", String(depth));
    layer.setAttribute("aria-hidden", "true");
    count.append(layer);
  }
  count.append(face);
  core.append(count);
  if (label) {
    const text = span("combo-label");
    [...label].forEach((character, index) => {
      const letter = span("combo-letter", character === " " ? "\u00A0" : character);
      letter.style.setProperty("--i", String(index));
      text.append(letter);
    });
    text.setAttribute("aria-label", label);
    core.append(text);
  }

  comboPop.replaceChildren(rings, shards, core);
  comboPop.dataset.tier = tier;
  comboPop.classList.remove("animate");
  void comboPop.offsetWidth;
  comboPop.classList.add("animate");
  clearTimeout(comboTimer);
  comboTimer = setTimeout(() => {
    comboPop.classList.remove("animate");
    comboPop.replaceChildren();
  }, 1700);
}

let comboTimer = 0;

export function showToast(message, { tone = "" } = {}) {
  if (!message) {
    return;
  }

  const toast = document.getElementById("toast");
  if (!toast) {
    return;
  }
  toast.textContent = message;
  toast.classList.toggle("is-cheer", tone === "cheer");
  toast.classList.remove("show");
  void toast.offsetWidth;
  toast.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove("show"), tone === "cheer" ? 1700 : 1400);
}

let sessionCountFrame = 0;
let sessionConfettiTimer = 0;

function getScoreTier(pct) {
  if (pct >= 100) return "perfect";
  if (pct >= 80) return "strong";
  if (pct >= 60) return "good";
  return "practice";
}

function spawnSessionConfetti(container, amount) {
  container.querySelector(".session-confetti")?.remove();
  clearTimeout(sessionConfettiTimer);
  if (!amount) {
    return;
  }

  const layer = document.createElement("div");
  layer.className = "session-confetti";
  layer.setAttribute("aria-hidden", "true");
  for (let index = 0; index < amount; index += 1) {
    const bit = document.createElement("i");
    bit.dataset.shape = pick(["bar", "bar", "dot", "diamond", "streak"]);
    bit.style.setProperty("--x", `${getSecureRandomRange(2, 98)}%`);
    bit.style.setProperty("--sway", `${getSecureRandomRange(-70, 70)}px`);
    bit.style.setProperty("--spin", `${getSecureRandomRange(-540, 540)}deg`);
    bit.style.setProperty("--c", pick(FX_PALETTE_BIG));
    bit.style.setProperty("--s", String(getSecureRandomRange(70, 140) / 100));
    bit.style.setProperty("--t", `${getSecureRandomRange(1700, 2900)}ms`);
    bit.style.setProperty("--d", `${getSecureRandomRange(0, 700)}ms`);
    layer.append(bit);
  }
  container.prepend(layer);
  sessionConfettiTimer = setTimeout(() => layer.remove(), 3800);
}

// The finished round counts its score up, lights a spectrum halo whose
// strength follows the result, and rains confetti for good rounds. Screen
// readers get the final value once; the ticking digits are hidden from them.
export function celebrateSessionEnd({ pct, scoreEl, container }) {
  if (!scoreEl) {
    return;
  }

  const finalText = `${pct}%`;
  const tier = getScoreTier(pct);
  const spoken = document.createElement("span");
  spoken.className = "visually-hidden";
  spoken.textContent = finalText;
  const visible = document.createElement("span");
  visible.className = "big-score-count";
  visible.setAttribute("aria-hidden", "true");
  scoreEl.replaceChildren(spoken, visible);
  scoreEl.classList.remove("is-landed");
  if (container) {
    container.dataset.scoreTier = tier;
  }

  cancelAnimationFrame(sessionCountFrame);
  if (prefersReducedEffects() || pct <= 0) {
    visible.textContent = finalText;
    scoreEl.classList.add("is-landed");
    container?.querySelector(".session-confetti")?.remove();
    return;
  }

  const duration = 1100;
  const delay = 220;
  const startedAt = performance.now();
  visible.textContent = "0%";
  const tick = (now) => {
    const progress = Math.min(1, Math.max(0, (now - startedAt - delay) / duration));
    const eased = 1 - Math.pow(1 - progress, 4);
    visible.textContent = `${Math.round(pct * eased)}%`;
    if (progress < 1) {
      sessionCountFrame = requestAnimationFrame(tick);
      return;
    }
    visible.textContent = finalText;
    scoreEl.classList.add("is-landed");
  };
  sessionCountFrame = requestAnimationFrame(tick);

  if (container) {
    const amount = { perfect: 72, strong: 48, good: 26, practice: 0 }[tier];
    spawnSessionConfetti(container, amount);
  }
}

export function replayStatsClass(element, className, duration = 720) {
  if (!element) {
    return;
  }

  const currentTimer = statsAnimationTimers.get(element);
  if (currentTimer) {
    window.clearTimeout(currentTimer);
  }
  ["is-rise", "is-drop", "is-improving", "is-declining", "is-count-change", "is-event-success", "is-event-error", "is-event-skip"].forEach((transientClass) => {
    element.classList.remove(transientClass);
  });
  element.classList.remove(className);
  void element.offsetWidth;
  element.classList.add(className);
  statsAnimationTimers.set(element, window.setTimeout(() => {
    element.classList.remove(className);
    statsAnimationTimers.delete(element);
  }, duration));
}

export function animateStatsOnStart() {
  if (!statsBarEl) {
    return;
  }

  const animationToken = ++statsAnimationToken;
  if (statsAnimationFrame) {
    window.cancelAnimationFrame(statsAnimationFrame);
    statsAnimationFrame = 0;
  }

  statsBarEl.classList.remove("is-starting");
  statsBarEl.querySelectorAll(".stat").forEach((stat) => stat.classList.remove("is-starting"));

  void statsBarEl.offsetWidth;
  statsBarEl.classList.add("is-starting");
  statsBarEl.querySelectorAll(".stat").forEach((stat, index) => {
    stat.style.setProperty("--stat-delay", `${index * 90}ms`);
    stat.classList.add("is-starting");
  });

  const remainingEl = document.getElementById("remainingVal");
  const target = Number.parseInt(remainingEl?.textContent || "", 10);
  // Blitz counts seconds: "60 s" keeps its unit while it counts up.
  const unit = (remainingEl?.textContent || "").replace(/^\s*\d+/, "");
  if (remainingEl && Number.isFinite(target) && target > 0 && !prefersReducedEffects()) {
    const startedAt = performance.now();
    const duration = 720;
    const tick = (now) => {
      if (animationToken !== statsAnimationToken) {
        return;
      }
      const progress = Math.min(1, (now - startedAt) / duration);
      const eased = 1 - ((1 - progress) ** 3);
      remainingEl.textContent = `${Math.max(1, Math.round(target * eased))}${unit}`;
      if (progress < 1) {
        statsAnimationFrame = window.requestAnimationFrame(tick);
      } else {
        statsAnimationFrame = 0;
      }
    };
    statsAnimationFrame = window.requestAnimationFrame(tick);
  }

  window.setTimeout(() => {
    if (animationToken === statsAnimationToken) {
      statsBarEl.classList.remove("is-starting");
      statsBarEl.querySelectorAll(".stat").forEach((stat) => {
        stat.classList.remove("is-starting");
        stat.style.removeProperty("--stat-delay");
      });
    }
  }, 1500);
}

// Must match --v-progress-spectrum in vibrant.css: the bar reveals this
// spectrum, and its glow, border and leading spark take the colour at the
// current progress point.
const PROGRESS_SPECTRUM = [
  [0, [255, 196, 0]],
  [14, [155, 226, 45]],
  [28, [25, 210, 122]],
  [43, [18, 194, 230]],
  [58, [61, 123, 255]],
  [72, [139, 92, 255]],
  [86, [255, 63, 164]],
  [100, [255, 122, 26]],
];

export function progressSpectrumRgbAt(percent) {
  const p = Math.min(100, Math.max(0, Number(percent) || 0));
  for (let i = 1; i < PROGRESS_SPECTRUM.length; i += 1) {
    const [stop, rgb] = PROGRESS_SPECTRUM[i];
    if (p <= stop) {
      const [prevStop, prevRgb] = PROGRESS_SPECTRUM[i - 1];
      const t = (p - prevStop) / (stop - prevStop);
      return prevRgb.map((channel, index) => Math.round(channel + (rgb[index] - channel) * t));
    }
  }
  return PROGRESS_SPECTRUM[PROGRESS_SPECTRUM.length - 1][1];
}

export function renderRoundProgressBar({ sessionCards, scoredCardEvents, translate, timed = null, reset = false, empty = false }) {
  const track = progFill?.parentElement;
  if (!track) return;
  const total = empty ? 0 : timed ? timed.total : sessionCards.length;
  const completed = empty ? 0 : timed ? timed.completed : sessionCards.reduce(
    (count, card) => count + Number(scoredCardEvents.has(card)), 0,
  );
  const percent = total ? Math.min(100, completed / total * 100) : 0;
  const previous = Number(track.dataset.completed || 0);
  const changed = reset || track.dataset.completed !== String(completed) ||
    track.dataset.total !== String(total);
  const valueText = total
    ? translate("messages.roundProgress.value", { completed, total, percent: Math.round(percent) })
    : translate("messages.roundProgress.empty");

  track.setAttribute("aria-label", translate("messages.roundProgress.label"));
  track.setAttribute("aria-valuemax", String(total || 1));
  track.setAttribute("aria-valuenow", String(completed));
  track.setAttribute("aria-valuetext", valueText);
  track.title = valueText;
  track.classList.toggle("is-complete", total > 0 && completed === total);
  track.classList.toggle("is-empty", completed === 0);
  track.style.setProperty("--progress-percent", `${percent}%`);
  // The leading edge sits just behind the fill's end, so sample a touch back.
  const edgeRgb = progressSpectrumRgbAt(Math.max(0, percent - 1.5)).join(", ");
  track.style.setProperty("--progress-rgb", edgeRgb);
  track.style.setProperty("--progress-step", `${100 / (total > 20 ? 4 : Math.max(1, total))}%`);
  track.dataset.completed = String(completed);
  track.dataset.total = String(total);
  if (!changed) return;

  const from = getComputedStyle(progFill).clipPath;
  progFill.getAnimations().forEach((animation) => animation.cancel());
  track.getAnimations().forEach((animation) => animation.cancel());
  const to = `inset(0 ${100 - percent}% 0 0)`;
  progFill.style.removeProperty("width");
  progFill.style.clipPath = to;
  const reduceMotion = prefersReducedEffects();
  if (!reset && !reduceMotion) {
    progFill.animate([{ clipPath: from }, { clipPath: to }], {
      duration: 420, easing: "cubic-bezier(0.22, 1, 0.36, 1)",
    });
    if (completed > previous) {
      progFill.animate([
        { backgroundPosition: "-50% 0%, 0% 0%" },
        { backgroundPosition: "150% 0%, 0% 0%" },
      ], { duration: 850, delay: 120, easing: "ease-in-out" });
      track.animate([
        { filter: `drop-shadow(0 0 6px rgba(${edgeRgb}, 0.45))` },
        { filter: `drop-shadow(0 0 6px rgba(${edgeRgb}, 0))` },
      ], { duration: completed === total ? 900 : 650, easing: "ease-out" });
    }
  }
}
