import { prefersReducedEffects } from "./effects-preference.js";
import { readPageScrollY } from "./page-scroll-assist.js?v=2026-12-16-scroll1";

const LANGUAGES = ["de", "en", "hr"];

function element(className, ...children) {
  const span = document.createElement("span");
  span.className = className;
  span.append(...children);
  return span;
}

// The lens: a sliding window onto a coloured copy of the rail (nav-rail.css).
function buildLens(rail, buttons, nameOf) {
  const cells = buttons.map((button) => {
    const cell = element("rail-lens-cell", ...[...button.children].map((child) => child.cloneNode(true)));
    cell.dataset.cell = nameOf(button);
    // The same picture again, large and cropped, as the backdrop of the key.
    const art = cell.querySelector("svg, img")?.cloneNode(true);
    if (art) cell.append(element("rail-art", art));
    return cell;
  });
  const glows = cells.map((cell, index) => {
    const glow = element("rail-glow");
    glow.dataset.cell = cell.dataset.cell;
    glow.style.setProperty("--i", String(index));
    return glow;
  });
  const lens = element("rail-lens", element("rail-lens-strip", ...cells), element("rail-lens-shine"));
  lens.setAttribute("aria-hidden", "true");
  rail.append(...glows, lens);
  return { lens, cells, glows };
}

// Light crosses the key and its picture hops up as it arrives.
function playArrival({ lens, cells }, index) {
  if (prefersReducedEffects()) return;
  lens.querySelector(".rail-lens-shine").animate(
    [{ transform: "translateX(-110%) skewX(-18deg)", opacity: 1 }, { transform: "translateX(330%) skewX(-18deg)", opacity: 1 }],
    { duration: 900, delay: 160, easing: "cubic-bezier(.3, .3, .2, 1)" },
  );
  cells[index].querySelector("svg, img")?.animate(
    [{ transform: "translateY(5px) scale(.8)" }, { transform: "none" }],
    { duration: 520, easing: "cubic-bezier(.2, 1.5, .4, 1)" },
  );
  // The backdrop drifts in more slowly than the key: a little depth.
  cells[index].querySelector(".rail-art")?.animate(
    [{ transform: "translateX(26px)", opacity: 0 }, { transform: "none", opacity: 1 }],
    { duration: 760, easing: "cubic-bezier(.22, 1, .36, 1)" },
  );
}

export function initRail(buttons) {
  const pageRail = document.querySelector(".page-dock");
  const flagRail = document.getElementById("languageDock");
  const flagButtons = [...flagRail.querySelectorAll(".language-dock-btn")];
  const pageLens = buildLens(pageRail, buttons, (button) => button.dataset.pageLink);
  const flagLens = buildLens(flagRail, flagButtons, (button) => button.dataset.lang);
  const slide = (rail, name, lens, index) => {
    if (index < 0 || rail.style.getPropertyValue(name) === String(index)) return;
    const isFirst = !rail.style.getPropertyValue(name);
    rail.style.setProperty(name, String(index));
    lens.glows.forEach((glow, i) => glow.classList.toggle("is-on", i === index));
    if (!isFirst) playArrival(lens, index);
  };
  const showPage = (page) => slide(pageRail, "--tab", pageLens, buttons.findIndex((button) => button.dataset.pageLink === page));
  const showLanguage = (language) => slide(flagRail, "--flag", flagLens, LANGUAGES.indexOf(language));
  const syncLanguage = () => showLanguage(document.body.dataset.learningMode || "de");
  // The flag answers the tap itself; the page needs a moment to translate.
  let settle = 0;
  flagButtons.forEach((button) => button.addEventListener("click", () => {
    showLanguage(button.dataset.lang);
    window.clearTimeout(settle);
    settle = window.setTimeout(syncLanguage, 600);
  }));
  syncLanguage();
  return {
    showPage,
    syncLanguage,
    setLabels(copy) {
      pageLens.cells.forEach((cell) => { cell.querySelector("span").textContent = copy[cell.dataset.cell]; });
    },
  };
}

// Run heavy work only once the browser has painted the frame before it.
export function afterPaint(work) {
  window.requestAnimationFrame(() => window.requestAnimationFrame(work));
}

// Everything that would make its own entrance is put in its place at once.
// Endless effects (a pulse, a flame) keep running.
function settle(panels) {
  panels.forEach((panel) => panel.getAnimations({ subtree: true }).forEach((animation) => {
    if (animation.id !== PAGE_FADE && animation.effect?.getComputedTiming().endTime < Infinity) animation.finish();
  }));
}

// A new page or language appears as one sheet: only its opacity changes, and
// nothing inside it moves while it does.
const PAGE_FADE = "page-fade";
export function fadeInPage({ opacity = 0 } = {}) {
  const panels = [...document.querySelectorAll("#heroStage > :is(.stats-bar, .card), #searchToolsPanel, #catPanel, #authorPanel, #readingPanel, #searchPanel, #factsPanel")]
    .filter((panel) => panel.getClientRects().length);
  settle(panels);
  // Labels fitted in the next frames may start animations of their own.
  window.requestAnimationFrame(() => {
    settle(panels);
    window.requestAnimationFrame(() => settle(panels));
  });
  if (prefersReducedEffects()) return;
  panels.forEach((panel) => panel.animate([{ opacity }, { opacity: 1 }], { id: PAGE_FADE, duration: 240, easing: "ease-out" }));
}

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
export function initRailProgress() {
  const typing = document.querySelector(".progress-track");
  const reading = document.getElementById("readingPanel");
  const quiz = document.getElementById("factsPanel");
  const set = (page, share) => {
    const value = share.toFixed(3);
    document.querySelectorAll(`.page-dock :is([data-page-link="${page}"], [data-cell="${page}"])`).forEach(({ style }) => {
      if (style.getPropertyValue("--done") !== value) style.setProperty("--done", value);
    });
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
