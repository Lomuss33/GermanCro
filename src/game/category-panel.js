import { SESSION_SIZE } from "../config/app.js";
import { SUBCATEGORY_COLORS, SUBCATEGORY_ICONS } from "../config/categories.js";
import { SUBCATEGORY_OPTIONS, TOPIC_CONFIG, TOPIC_OPTIONS } from "../../shared/card-schema.js";
import {
  catCountEl,
  newGameBtn,
  sessionSizeSliderEl,
  sliderLabelEl,
  subcategoryButtonsEl,
} from "../ui/dom.js";
import { progressSpectrumRgbAt } from "../ui/feedback-effects.js";

export function resolveSessionSize(size, fallback = SESSION_SIZE) {
  const parsed = Number(size);
  if (!Number.isFinite(parsed) || parsed <= 0) {
    return fallback;
  }
  return Math.max(1, Math.floor(parsed));
}

export function getRequestedSessionSize() {
  return resolveSessionSize(sessionSizeSliderEl?.value, SESSION_SIZE);
}

// Round length moods, shown beside the number: a quick warm-up up to a
// marathon. Thresholds are inclusive upper bounds.
const ROUND_SIZE_MOODS = Object.freeze([
  [10, "\u{1F423}"],
  [20, "\u{1F3C3}"],
  [30, "\u{1F680}"],
  [45, "\u{1F525}"],
  [Infinity, "\u{1F3C6}"],
]);
let roundSizeBumpTimer = 0;

// A ruler under the rounds slider: a dot for each step (when there are few
// enough) and labels at friendly values that jump the slider when tapped.
// Purely a pointer shortcut; the slider itself stays the accessible control.
let roundTicksKey = "";

function getRoundTickLabels(min, max, step) {
  if (max - min <= 0) {
    return [min];
  }
  if (step === 5 && max <= 50) {
    return [min, ...[10, 20, 30, 40, 50].filter((value) => value > min && value <= max)];
  }
  const span = max - min;
  const nice = [0.25, 0.5, 0.75].map((part) => Math.round((min + span * part) / 10) * 10);
  return [...new Set([min, ...nice, max])].filter((value) => value >= min && value <= max);
}

function ensureRoundSliderParts(wrap) {
  let ticks = wrap.querySelector(":scope > .round-ticks");
  if (!ticks) {
    ticks = document.createElement("div");
    ticks.className = "round-ticks";
    ticks.setAttribute("aria-hidden", "true");
    ticks.addEventListener("click", (event) => {
      const tick = event.target.closest?.(".round-tick-label");
      if (!tick || !sessionSizeSliderEl) {
        return;
      }
      sessionSizeSliderEl.value = tick.dataset.value;
      sessionSizeSliderEl.dispatchEvent(new Event("input", { bubbles: true }));
      sessionSizeSliderEl.dispatchEvent(new Event("change", { bubbles: true }));
    });
    const bubble = document.createElement("span");
    bubble.className = "round-bubble";
    ticks.append(bubble);
    wrap.append(ticks);

    // The value bubble shows while the thumb is held.
    const release = () => wrap.classList.remove("is-dragging");
    sessionSizeSliderEl?.addEventListener("pointerdown", () => wrap.classList.add("is-dragging"));
    window.addEventListener("pointerup", release);
    window.addEventListener("pointercancel", release);
  }
  return ticks;
}

function syncRoundTicks(wrap, value, min, max) {
  if (!wrap || !sessionSizeSliderEl) {
    return;
  }
  const ticks = ensureRoundSliderParts(wrap);
  const step = Number(sessionSizeSliderEl.step) || 1;
  const key = `${min}:${max}:${step}`;
  if (key !== roundTicksKey) {
    roundTicksKey = key;
    const bubble = ticks.querySelector(".round-bubble");
    const parts = [];
    const steps = Math.round((max - min) / step);
    if (steps > 0 && steps <= 24) {
      for (let index = 0; index <= steps; index += 1) {
        const dot = document.createElement("span");
        dot.className = "round-tick-dot";
        dot.dataset.value = String(min + index * step);
        dot.style.setProperty("--at", String(index / steps));
        parts.push(dot);
      }
    }
    for (const tickValue of getRoundTickLabels(min, max, step)) {
      const label = document.createElement("span");
      label.className = "round-tick-label";
      label.dataset.value = String(tickValue);
      label.textContent = String(tickValue);
      label.style.setProperty("--at", String(max > min ? (tickValue - min) / (max - min) : 0));
      parts.push(label);
    }
    ticks.replaceChildren(...parts, bubble);
  }
  ticks.querySelector(".round-bubble").textContent = String(value);
  for (const tick of ticks.querySelectorAll("[data-value]")) {
    const tickValue = Number(tick.dataset.value);
    tick.classList.toggle("is-passed", tickValue <= value);
    tick.classList.toggle("is-current", tickValue === value);
  }
}

// Keeps the number badge, the rainbow fill and the thumb glow in step with
// the slider. Called on every input (event set: the badge also pops) and
// whenever the range changes programmatically.
export function syncSessionSizeLabel(event) {
  if (!sliderLabelEl || !sessionSizeSliderEl) {
    return;
  }

  const value = Number(sessionSizeSliderEl.value) || 0;
  const min = Number(sessionSizeSliderEl.min) || 0;
  const max = Number(sessionSizeSliderEl.max) || 100;
  const ratio = max > min ? Math.min(1, Math.max(0, (value - min) / (max - min))) : 0;
  const [, mood] = ROUND_SIZE_MOODS.find(([limit]) => value <= limit);
  sliderLabelEl.textContent = sessionSizeSliderEl.value;

  const label = sliderLabelEl.parentElement;
  const wrap = sessionSizeSliderEl.closest(".session-slider-wrap");
  const [r, g, b] = progressSpectrumRgbAt(Math.max(1, ratio * 100));
  for (const element of [sessionSizeSliderEl, wrap]) {
    element?.style.setProperty("--fill", ratio.toFixed(4));
    element?.style.setProperty("--slider-rgb", `${r}, ${g}, ${b}`);
  }
  syncRoundTicks(wrap, value, min, max);
  if (label) {
    label.dataset.mood = mood;
    label.style.setProperty("--slider-rgb", `${r}, ${g}, ${b}`);
    if (event) {
      label.classList.remove("is-bumping");
      void label.offsetWidth;
      label.classList.add("is-bumping");
      window.clearTimeout(roundSizeBumpTimer);
      roundSizeBumpTimer = window.setTimeout(() => label.classList.remove("is-bumping"), 320);
    }
  }
}

export function getTopicColor(topic) {
  return TOPIC_CONFIG[topic]?.color || "#888";
}

function setTopicButtonContent(button, label, icon = "•") {
  const iconEl = document.createElement("span");
  iconEl.className = "cat-btn-icon";
  iconEl.setAttribute("aria-hidden", "true");

  const glyphEl = document.createElement("span");
  glyphEl.className = "cat-btn-icon-glyph";
  glyphEl.textContent = icon;
  iconEl.appendChild(glyphEl);

  const labelEl = document.createElement("span");
  labelEl.className = "cat-btn-label";
  labelEl.textContent = label;

  button.replaceChildren(iconEl, labelEl);
}

export function updateOnboardingCategoryPreviewTarget() {
  const container = document.getElementById("catButtons");
  const target = container?.querySelector('[data-onboarding-target="category-preview"]');
  if (!container || !target) {
    return;
  }

  const containerRect = container.getBoundingClientRect();
  const rows = [];
  Array.from(container.children)
    .filter((button) => button.classList.contains("cat-btn"))
    .forEach((button) => {
      const rect = button.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) {
        return;
      }

      const currentRow = rows[rows.length - 1];
      if (!currentRow || Math.abs(rect.top - currentRow.top) > 1) {
        rows.push({ top: rect.top, bottom: rect.bottom });
      } else {
        currentRow.bottom = Math.max(currentRow.bottom, rect.bottom);
      }
    });

  const previewRows = rows.slice(0, 3);
  if (!previewRows.length) {
    target.style.height = "0px";
    return;
  }

  const previewTop = previewRows[0].top - containerRect.top;
  const previewBottom = previewRows[previewRows.length - 1].bottom - containerRect.top;
  target.style.top = `${Math.max(0, previewTop)}px`;
  target.style.height = `${Math.max(0, previewBottom - previewTop)}px`;
}

export function createCategoryPanelController({
  translate,
  getTopicLabel,
  getSubcategoryLabel,
  getSelectedTopics,
  setSelectedTopics,
  getSelectedSubcategories,
  setSelectedSubcategories,
  getExtendedRoundSize,
  getPool,
}) {
  let mixedTopicFeedbackTimer = 0;

  function playMixedTopicReselectFeedback() {
    const button = document.querySelector("#catButtons .cat-btn.mixed.active");
    if (!button) {
      return;
    }

    window.clearTimeout(mixedTopicFeedbackTimer);
    button.classList.remove("is-reselecting");
    void button.offsetWidth;
    button.classList.add("is-reselecting");
    mixedTopicFeedbackTimer = window.setTimeout(() => {
      button.classList.remove("is-reselecting");
      mixedTopicFeedbackTimer = 0;
    }, 220);
  }

  function updateRoundSizeControl(availableCount) {
    const extendedRoundSize = getExtendedRoundSize();
    const available = Math.max(0, Math.floor(Number(availableCount) || 0));
    const sliderMax = extendedRoundSize ? Math.max(5, available) : 50;
    if (sessionSizeSliderEl) {
      sessionSizeSliderEl.min = "5";
      sessionSizeSliderEl.max = String(sliderMax);
      sessionSizeSliderEl.step = extendedRoundSize ? "1" : "5";
      const currentValue = Number(sessionSizeSliderEl.value) || 5;
      sessionSizeSliderEl.value = String(Math.max(5, Math.min(sliderMax, currentValue)));
      syncSessionSizeLabel();
    }

    if (catCountEl) {
      const unit = translate("messages.categories.unit");
      const action = translate(extendedRoundSize
        ? "messages.categories.roundLimitLock"
        : "messages.categories.roundLimitUnlock");
      catCountEl.textContent = `${available} ${unit}`;
      catCountEl.dataset.available = String(available);
      catCountEl.setAttribute("aria-pressed", String(extendedRoundSize));
      catCountEl.setAttribute("aria-label", `${available} ${unit}. ${action}`);
      catCountEl.title = action;
    }
  }

  function buildSubcategoryPanel() {
    if (!subcategoryButtonsEl) {
      return;
    }

    subcategoryButtonsEl.replaceChildren();
    const options = [null, ...SUBCATEGORY_OPTIONS];
    options.forEach((subcategory, index) => {
      const selectedSubcategories = getSelectedSubcategories();
      const isActive = subcategory === null
        ? selectedSubcategories === null
        : selectedSubcategories?.has(subcategory) === true;
      const button = document.createElement("button");
      button.type = "button";
      button.className = `subcategory-btn${subcategory === null ? " subcategory-btn-all" : ""}${isActive ? " active" : ""}`;
      if (subcategory) {
        button.style.setProperty("--subcategory-color", SUBCATEGORY_COLORS[index - 1]);
      }
      button.dataset.subcategory = subcategory || "all";
      button.setAttribute("aria-pressed", String(isActive));
      const icon = document.createElement("span");
      icon.className = "subcategory-btn-icon";
      icon.setAttribute("aria-hidden", "true");
      icon.textContent = SUBCATEGORY_ICONS[subcategory || "all"];
      const label = document.createElement("span");
      label.className = "subcategory-btn-label";
      label.textContent = subcategory ? getSubcategoryLabel(subcategory) : translate("messages.categories.classAll");
      button.replaceChildren(icon, label);
      button.addEventListener("click", () => {
        if (subcategory === null) {
          setSelectedSubcategories(null);
        } else {
          let nextSet = getSelectedSubcategories();
          if (nextSet === null) {
            nextSet = new Set();
          }
          if (nextSet.has(subcategory)) {
            nextSet.delete(subcategory);
            if (nextSet.size === 0) {
              nextSet = null;
            }
          } else {
            nextSet.add(subcategory);
          }
          setSelectedSubcategories(nextSet);
        }
        buildTopicPanel();
      });
      subcategoryButtonsEl.appendChild(button);
    });
  }

  function buildTopicPanel() {
    const container = document.getElementById("catButtons");
    if (!container) return;
    container.innerHTML = "";

    const previewTarget = document.createElement("span");
    previewTarget.className = "onboarding-category-preview-target";
    previewTarget.dataset.onboardingTarget = "category-preview";
    previewTarget.setAttribute("aria-hidden", "true");
    container.appendChild(previewTarget);

    const selectedTopics = getSelectedTopics();
    const mixBtn = document.createElement("button");
    mixBtn.type = "button";
    mixBtn.className = `cat-btn mixed${selectedTopics === null ? " active" : ""}`;
    mixBtn.style.setProperty("--cat-color", "#e8ff47");
    mixBtn.setAttribute("aria-pressed", String(selectedTopics === null));
    setTopicButtonContent(mixBtn, translate("messages.categories.mixed"), "🧩");
    mixBtn.onclick = () => {
      const wasAlreadySelected = getSelectedTopics() === null;
      setSelectedTopics(null);
      buildTopicPanel();
      if (wasAlreadySelected) {
        playMixedTopicReselectFeedback();
      }
    };
    container.appendChild(mixBtn);

    TOPIC_OPTIONS.forEach((topic) => {
      const color = getTopicColor(topic);
      const currentTopics = getSelectedTopics();
      const isActive = currentTopics !== null && currentTopics.has(topic);
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `cat-btn${isActive ? " active" : ""}`;
      btn.dataset.topic = topic;
      btn.setAttribute("aria-pressed", String(isActive));
      setTopicButtonContent(btn, getTopicLabel(topic), TOPIC_CONFIG[topic]?.icon);
      btn.style.setProperty("--cat-color", color);
      btn.style.borderColor = `${color}70`;
      btn.style.color = isActive ? "#07101b" : "#fff";
      btn.style.background = isActive
        ? color
        : `linear-gradient(135deg, ${color}b8, ${color}52), linear-gradient(180deg, rgba(18, 28, 64, 0.88), rgba(8, 14, 34, 0.94))`;
      const iconEl = btn.querySelector(".cat-btn-icon");
      if (iconEl) {
        iconEl.style.color = isActive ? "#07101b" : color;
      }
      btn.onclick = () => {
        let nextTopics = getSelectedTopics();
        if (nextTopics === null) {
          nextTopics = new Set();
        }

        if (nextTopics.has(topic)) {
          nextTopics.delete(topic);
          if (nextTopics.size === 0) {
            nextTopics = null;
          }
        } else {
          nextTopics.add(topic);
        }

        setSelectedTopics(nextTopics);
        buildTopicPanel();
      };
      container.appendChild(btn);
    });

    updateOnboardingCategoryPreviewTarget();
    buildSubcategoryPanel();

    const pool = getPool();
    updateRoundSizeControl(pool.length);
    if (newGameBtn) {
      newGameBtn.disabled = pool.length === 0;
    }
  }

  function initPreviewObserver() {
    updateOnboardingCategoryPreviewTarget();
    window.addEventListener("resize", updateOnboardingCategoryPreviewTarget, { passive: true });
    window.addEventListener("orientationchange", updateOnboardingCategoryPreviewTarget, { passive: true });

    const container = document.getElementById("catButtons");
    if (container && typeof ResizeObserver === "function") {
      const observer = new ResizeObserver(updateOnboardingCategoryPreviewTarget);
      observer.observe(container);
    }
  }

  return {
    buildTopicPanel,
    updateRoundSizeControl,
    initPreviewObserver,
  };
}
