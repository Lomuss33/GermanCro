// The word-type and topic pickers fold away behind one large toggle. It is
// closed on every visit so the settings panel stays short, and it always
// says what is picked, so the choice is visible without opening it.
import { updateOnboardingCategoryPreviewTarget } from "./category-panel.js";

const ALL_CLASSES = '#subcategoryButtons [data-subcategory="all"]';
const ALL_TOPICS = "#catButtons .cat-btn.mixed";

function labelOf(button, selector) {
  return button?.querySelector(selector)?.textContent?.trim() || button?.textContent?.trim() || "";
}

// "All …" when the all-button is active or every single option is; the
// picked labels otherwise.
function describe(allSelector, optionSelector, labelSelector) {
  const allButton = document.querySelector(allSelector);
  const options = Array.from(document.querySelectorAll(optionSelector)).filter((button) => button !== allButton);
  const picked = options.filter((button) => button.classList.contains("active"));
  if (allButton?.classList.contains("active") || (options.length && picked.length === options.length)) {
    return labelOf(allButton, labelSelector);
  }
  return picked.map((button) => labelOf(button, labelSelector)).filter(Boolean).join(", ");
}

export function createCategoryToggleController({ translate }) {
  const toggle = document.getElementById("catSelectToggle");
  const section = document.getElementById("categorySelection");
  const titleEl = document.getElementById("catSelectToggleTitle");
  const summaryEl = document.getElementById("catSelectToggleSummary");
  const actionEl = document.getElementById("catSelectToggleAction");
  let summaryQueued = false;

  function isOpen() {
    return toggle?.getAttribute("aria-expanded") === "true";
  }

  function renderSummary() {
    if (!summaryEl) return;
    const classes = describe(ALL_CLASSES, "#subcategoryButtons button", ".subcategory-btn-label");
    // A ready-made pack goes by its own name instead of eight topics.
    const topics = document.getElementById("wordPacks")?.dataset.label || describe(ALL_TOPICS, "#catButtons .cat-btn", ".cat-btn-label");
    const isMine = document.getElementById("wordPacks")?.dataset.source === "mine";
    summaryEl.textContent = [topics, isMine ? "" : classes].filter(Boolean).join(" · ");
  }

  function render() {
    if (!toggle) return;
    if (titleEl) titleEl.textContent = translate("messages.categories.toggleTitle");
    if (actionEl) actionEl.textContent = translate(isOpen() ? "messages.categories.toggleClose" : "messages.categories.toggleOpen");
    renderSummary();
  }

  function setOpen(open) {
    if (!toggle || !section) return;
    toggle.setAttribute("aria-expanded", String(open));
    section.hidden = !open;
    section.classList.toggle("is-opening", open);
    render();
    if (open) {
      updateOnboardingCategoryPreviewTarget();
    }
  }

  function queueSummary() {
    if (summaryQueued) return;
    summaryQueued = true;
    Promise.resolve().then(() => {
      summaryQueued = false;
      renderSummary();
    });
  }

  function init() {
    if (!toggle || !section) return;
    toggle.addEventListener("click", () => setOpen(!isOpen()));
    section.addEventListener("animationend", () => section.classList.remove("is-opening"));
    if (typeof window.MutationObserver === "function") {
      const observer = new window.MutationObserver(queueSummary);
      ["catButtons", "subcategoryButtons"].forEach((id) => {
        const target = document.getElementById(id);
        if (target) {
          observer.observe(target, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ["class"] });
        }
      });
    }
    setOpen(false);
  }

  return { init, render };
}
