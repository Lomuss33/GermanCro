import { prefersReducedEffects } from "./effects-preference.js";
import { readPageScrollY, suspendPageScrollAssist } from "./page-scroll-assist.js?v=2026-12-16-scroll1";

// Keep the full card at the top when it fits. On short viewports, reveal as
// much of the lower card as possible without scrolling its prompt offscreen.
export function calculateTypingScrollTarget({ cardTop, cardHeight, availableHeight, promptTop }) {
  const top = Math.max(0, cardTop);
  const overflow = Math.max(0, cardHeight - Math.max(0, availableHeight));
  const promptOffset = Math.max(0, promptTop - cardTop);
  return top + Math.min(overflow, promptOffset);
}

function getVisibleArea(cardRect) {
  const layoutHeight = window.innerHeight || document.documentElement.clientHeight || 0;
  const viewport = window.visualViewport;
  const top = Math.max(0, viewport?.offsetTop || 0);
  let bottom = Math.min(layoutHeight, top + (viewport?.height || layoutHeight));
  const keyboard = window.navigator.virtualKeyboard?.boundingRect;
  if (keyboard?.height > 0 && keyboard.top > top) bottom = Math.min(bottom, keyboard.top);
  const dock = document.querySelector(".page-dock");
  if (dock) {
    const rect = dock.getBoundingClientRect();
    const style = window.getComputedStyle(dock);
    if (style.display !== "none" && style.visibility !== "hidden" && rect.height > 0 &&
        rect.right > cardRect.left && rect.left < cardRect.right && rect.top > top) {
      bottom = Math.min(bottom, rect.top - 8);
    }
  }
  return { top, height: Math.max(0, bottom - top) };
}

export function isActivityHeaderHidden() {
  const header = document.querySelector("#heroStage > .site-title-row");
  const rect = header?.getBoundingClientRect();
  return Boolean(rect && rect.height > 0 && rect.bottom <= (window.visualViewport?.offsetTop || 0) + 1);
}

export function scrollToActivity(page, { behavior } = {}) {
  if (document.querySelector("#onboardingDialog:modal")) return;
  const target = document.querySelector({ typing: "#mainCard", reading: "#readingPanel", quiz: ".facts-panel" }[page]);
  if (!target) return;
  const rect = target.getBoundingClientRect();
  if (!rect.height) return;
  const scrollY = readPageScrollY(window, document);
  const visible = getVisibleArea(rect);
  const top = scrollY + rect.top - visible.top;
  let next = top;
  if (page === "typing") {
    const prompt = target.querySelector(".prompt-row-main")?.getBoundingClientRect();
    next = calculateTypingScrollTarget({
      cardTop: top,
      cardHeight: rect.height,
      availableHeight: visible.height,
      promptTop: prompt?.height ? scrollY + prompt.top - visible.top : top,
    });
  }
  if (Math.abs(next - scrollY) < 1) return;
  suspendPageScrollAssist();
  const options = { top: Math.max(0, next), behavior: behavior || (prefersReducedEffects() ? "instant" : "smooth") };
  const root = document.scrollingElement || document.documentElement;
  if (root !== document.documentElement && typeof root.scrollTo === "function") root.scrollTo(options);
  else window.scrollTo(options);
}
