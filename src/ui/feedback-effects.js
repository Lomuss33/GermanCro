import { getSecureRandomRange } from "../core/random.js";
import { prefersReducedEffects } from "./effects-preference.js";
import {
  comboPop,
  feedbackBurstEl,
  progFill,
  roundTimerEl,
  statsBarEl,
} from "./dom.js";

// Answer feedback is drawn from geometry, not emoji: sparks leave the edges of
// the answer field so they never cover the typed word, while the field itself
// answers with a light sweep (right) or a glitch flicker (wrong).
const FX_PALETTES = Object.freeze({
  success: Object.freeze(["#19d27a", "#5bf0a8", "#9be22d", "#12c2e6", "#d9fff0", "#ffffff"]),
  big: Object.freeze(["#ffc400", "#9be22d", "#19d27a", "#12c2e6", "#3d7bff", "#8b5cff", "#ff3fa4", "#ff7a1a", "#ffffff"]),
  error: Object.freeze(["#ff3048", "#ff5a3c", "#ff7a1a", "#ff3fa4", "#ffd0d6"]),
});
const FX_SUCCESS_SHAPES = Object.freeze(["streak", "streak", "dot", "dot", "diamond", "bar", "ring"]);
const FX_ERROR_SHAPES = Object.freeze(["shard", "shard", "shard", "streak", "dot"]);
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

// A point on the field outline plus an outward direction. Long edges win more
// often so the sparks spread along the field instead of bunching at the ends.
function pickOutlineLaunch(halfWidth, halfHeight, kind) {
  if (kind === "error") {
    const x = getSecureRandomRange(-Math.round(halfWidth * 0.86), Math.round(halfWidth * 0.86));
    return { x, y: halfHeight, nx: x / Math.max(halfWidth, 1) * 0.5, ny: 1 };
  }

  const longSide = getSecureRandomRange(0, 99) < 78;
  if (longSide) {
    const x = getSecureRandomRange(-Math.round(halfWidth * 0.94), Math.round(halfWidth * 0.94));
    const top = getSecureRandomRange(0, 1) === 0;
    return { x, y: top ? -halfHeight : halfHeight, nx: x / Math.max(halfWidth, 1) * 0.9, ny: top ? -1 : 1 };
  }

  const left = getSecureRandomRange(0, 1) === 0;
  const y = getSecureRandomRange(-Math.round(halfHeight * 0.8), Math.round(halfHeight * 0.8));
  return { x: left ? -halfWidth : halfWidth, y, nx: left ? -1 : 1, ny: y / Math.max(halfHeight, 1) * 0.6 };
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

  const count = isError ? 12 : (isBig ? 26 : 18);
  const palette = isError ? FX_PALETTES.error : (isBig ? FX_PALETTES.big : FX_PALETTES.success);
  const shapes = isError ? FX_ERROR_SHAPES : FX_SUCCESS_SHAPES;
  const burstPieces = ensureFeedbackBurstPieces(count);

  burstPieces.forEach((piece, index) => {
    piece.hidden = true;
    piece.style.animation = "none";
    if (index >= count) {
      return;
    }

    const launch = pickOutlineLaunch(halfWidth, halfHeight, kind);
    const length = Math.hypot(launch.nx, launch.ny) || 1;
    const travel = isError
      ? getSecureRandomRange(26, 58)
      : getSecureRandomRange(isBig ? 38 : 28, isBig ? 96 : 70);
    const dx = Math.round((launch.nx / length) * travel);
    const dy = Math.round((launch.ny / length) * travel);
    const shape = pick(shapes);
    const angle = Math.round(Math.atan2(dy, dx) * (180 / Math.PI));

    piece.dataset.shape = shape;
    piece.style.setProperty("--x0", `${Math.round(launch.x)}px`);
    piece.style.setProperty("--y0", `${Math.round(launch.y)}px`);
    piece.style.setProperty("--dx", `${dx}px`);
    piece.style.setProperty("--dy", `${dy}px`);
    piece.style.setProperty("--fall", `${isError ? getSecureRandomRange(18, 34) : getSecureRandomRange(4, 14)}px`);
    piece.style.setProperty("--a", `${shape === "streak" ? angle : getSecureRandomRange(0, 359)}deg`);
    piece.style.setProperty("--spin", `${shape === "streak" ? 0 : getSecureRandomRange(-220, 220)}deg`);
    piece.style.setProperty("--c", pick(palette));
    piece.style.setProperty("--s", String(getSecureRandomRange(70, 130) / 100));
    piece.style.animationDelay = `${getSecureRandomRange(0, isError ? 40 : 90)}ms`;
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
  }, isBig ? 1000 : 820);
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

export function showCombo(streak, translate) {
  if (streak < 3 || !comboPop) {
    return;
  }

  const label = translate(`combo.${Math.min(streak, 8)}`);
  const count = document.createElement("span");
  count.className = "combo-count";
  count.textContent = `\u00D7${streak}`;
  comboPop.replaceChildren(count);
  if (label && label !== `combo.${Math.min(streak, 8)}`) {
    const text = document.createElement("span");
    text.className = "combo-label";
    text.textContent = label;
    comboPop.append(text);
  }
  comboPop.dataset.tier = streak >= 8 ? "3" : streak >= 5 ? "2" : "1";
  comboPop.classList.remove("animate");
  void comboPop.offsetWidth;
  comboPop.classList.add("animate");
}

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
    bit.style.setProperty("--c", pick(FX_PALETTES.big));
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
  if (remainingEl && Number.isFinite(target) && target > 0 && !prefersReducedEffects()) {
    const startedAt = performance.now();
    const duration = 720;
    const tick = (now) => {
      if (animationToken !== statsAnimationToken) {
        return;
      }
      const progress = Math.min(1, (now - startedAt) / duration);
      const eased = 1 - ((1 - progress) ** 3);
      remainingEl.textContent = String(Math.max(1, Math.round(target * eased)));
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

export function renderRoundProgressBar({ sessionCards, scoredCardEvents, translate, reset = false, empty = false }) {
  const track = progFill?.parentElement;
  if (!track) return;
  const total = empty ? 0 : sessionCards.length;
  const completed = empty ? 0 : sessionCards.reduce(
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
