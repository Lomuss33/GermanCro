import { prefersReducedEffects } from "./effects-preference.js";
import { readPageScrollY } from "./page-scroll-assist.js?v=2026-12-16-scroll1";

const clamp = (value) => Math.min(1, Math.max(0, value || 0));

export function shareDone(track) {
  if (!track) return 0;
  const total = Number(track.getAttribute("aria-valuemax")) || track.childElementCount;
  return total > 0 ? clamp(Number(track.getAttribute("aria-valuenow")) / total) : 0;
}

export function shareRead({ top, height, viewHeight }) {
  if (height <= 0) return 0;
  // An article that fits on the screen is read once it is open.
  return height <= viewHeight ? 1 : clamp(-top / (height - viewHeight));
}

// The thin line in each tab: words of the round, scroll through the article,
// questions of the quiz. A tab keeps its line while another page is open.
export function initRailProgress(buttons) {
  const byPage = Object.fromEntries(buttons.map((button) => [button.dataset.pageLink, button]));
  const typing = document.querySelector(".progress-track");
  const reading = document.getElementById("readingPanel");
  const quiz = document.getElementById("factsPanel");
  const set = (page, share) => {
    const value = share.toFixed(3);
    const style = byPage[page]?.style;
    if (style && style.getPropertyValue("--done") !== value) style.setProperty("--done", value);
  };
  const syncTyping = () => set("typing", shareDone(typing));
  const syncQuiz = () => set("quiz", shareDone(quiz?.querySelector(".fq-progress")));
  const syncReading = () => {
    if (reading?.dataset.view !== "article") return set("reading", 0);
    if (document.body.dataset.page !== "reading") return;
    const rect = reading.querySelector(".reading-body")?.getBoundingClientRect();
    if (rect) set("reading", shareRead({ top: rect.top, height: rect.height, viewHeight: window.innerHeight }));
  };

  // Several changes in one frame count once.
  const perFrame = (sync) => {
    let queued = false;
    return () => {
      if (queued) return;
      queued = true;
      window.requestAnimationFrame(() => { queued = false; sync(); });
    };
  };
  const watch = (element, sync, options) => {
    if (element) new window.MutationObserver(perFrame(sync)).observe(element, options);
    sync();
  };
  watch(typing, syncTyping, { attributes: true, attributeFilter: ["aria-valuenow", "aria-valuemax"] });
  watch(quiz, syncQuiz, { subtree: true, childList: true, attributes: true, attributeFilter: ["aria-valuenow"] });
  watch(reading, syncReading, { attributes: true, attributeFilter: ["data-view"] });
  window.addEventListener("scroll", perFrame(syncReading), { passive: true });
}

// Coming back to a half-read article or a running quiz lands where it was
// left. A new language changes the text, so old places no longer count.
export function createPlaceMemory() {
  const places = new Map();
  return {
    save(page) { if (page !== "typing") places.set(page, readPageScrollY(window, document)); },
    take(page) { return places.get(page) ?? 0; },
    clear() { places.clear(); },
  };
}

// A short tick under the finger when the page changes.
export function tick(event) {
  if (event?.pointerType === "touch" && !prefersReducedEffects()) window.navigator.vibrate?.(8);
}
