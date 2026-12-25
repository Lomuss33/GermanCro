import { isActivityHeaderHidden, scrollToActivity } from "./activity-scroll.js?v=2026-12-25-doctor1";
import { crossFade } from "./cross-fade.js";
import { prefersReducedEffects } from "./effects-preference.js";
import { whenPageReady } from "../core/page-ready.js";
import { createPlaceMemory, initRail, initRailProgress, settlePage, SLIDE_MS, tick } from "./nav-rail.js?v=2026-12-25-doctor1";
import { readPageScrollY, suspendPageScrollAssist } from "./page-scroll-assist.js?v=2026-12-25-doctor1";

const pages = new Set(["typing", "reading", "quiz"]);
const buttons = [...document.querySelectorAll("[data-page-link]")];
const labels = {
  de: { typing: "Tippen", reading: "Lesen", quiz: "Länder", nav: "Bereiche", selected: "ausgewählt" },
  en: { typing: "Typing", reading: "Reading", quiz: "Countries", nav: "Activities", selected: "selected" },
  hr: { typing: "Tipkanje", reading: "Čitanje", quiz: "Zemlje", nav: "Aktivnosti", selected: "odabrano" },
};
const places = createPlaceMemory();
const rail = initRail(buttons);
let nextPage = "";
let pageTimer = 0;
let quizVisited = false;
let typingEntered = false;

function renderLabels() {
  const copy = labels[document.body.dataset.learningMode] || labels.de;
  document.querySelector(".page-dock").setAttribute("aria-label", copy.nav);
  buttons.forEach((button) => { button.querySelector("span").textContent = copy[button.dataset.pageLink]; });
  rail.setLabels(copy);
}
// Return to the place left behind, if it lies below the start of the activity.
function returnToPlace(page) {
  const place = places.take(page);
  if (place <= readPageScrollY(window, document) + 1) return;
  suspendPageScrollAssist();
  window.scrollTo({ top: place, behavior: "instant" });
}
function showPage(page, navigate = false, preserveHeader = false) {
  if (!pages.has(page)) page = "typing";
  nextPage = page;
  rail.showPage(page);
  const keepHeaderHidden = (navigate || preserveHeader) && isActivityHeaderHidden();
  if (navigate && document.body.dataset.page !== page) places.save(document.body.dataset.page);
  document.body.dataset.page = page;
  buttons.forEach((button) => {
    if (button.dataset.pageLink === page) button.setAttribute("aria-current", "page");
    else button.removeAttribute("aria-current");
  });
  // Screen readers can jump straight to the page that is open.
  for (const [name, id] of [["typing", "heroStage"], ["reading", "readingPanel"], ["quiz", "factsPanel"]]) {
    const panel = document.getElementById(id);
    if (name === page) panel.setAttribute("role", "main");
    else panel.removeAttribute("role");
  }
  document.getElementById("arrowDock").inert = page !== "typing";
  if (page === "quiz" && !quizVisited) {
    const enableQuiz = () => {
      if (quizVisited || document.body.dataset.page !== "quiz") return;
      quizVisited = true;
      const toggle = document.getElementById("factsQuizToggle");
      if (toggle.getAttribute("aria-pressed") !== "true") {
        toggle.dataset.pageActivation = "true";
        try { toggle.click(); } finally { delete toggle.dataset.pageActivation; }
      }
    };
    const loader = document.getElementById("appLoader");
    const enableWhenReady = () => whenPageReady("quiz", enableQuiz);
    if (loader.classList.contains("is-hidden")) enableWhenReady();
    else {
      const observer = new window.MutationObserver(() => {
        if (loader.classList.contains("is-hidden")) { observer.disconnect(); enableWhenReady(); }
      });
      observer.observe(loader, { attributes: true, attributeFilter: ["class"] });
    }
  }
  if (navigate) {
    const copy = labels[document.body.dataset.learningMode] || labels.de;
    document.getElementById("pageNavigationStatus").textContent = `${copy[page]} ${copy.selected}`;
    window.history.pushState(null, "", `#${page}`);
  }
  if (keepHeaderHidden) {
    // Set the new position before paint so a shorter page cannot flash the header.
    scrollToActivity(page, { behavior: "instant" });
    returnToPlace(page);
    window.requestAnimationFrame(() => {
      if (document.body.dataset.page === page && !isActivityHeaderHidden()) {
        scrollToActivity(page, { behavior: "instant" });
      }
      if (document.body.dataset.page === page) returnToPlace(page);
    });
  }
}
buttons.forEach((button) => button.addEventListener("click", (event) => {
  tick(event);
  const page = button.dataset.pageLink;
  // The key answers the tap and slides home; then the page changes.
  if (nextPage !== page) {
    nextPage = page;
    rail.showPage(page);
    window.clearTimeout(pageTimer);
    if (document.body.dataset.page === page) return;
    pageTimer = window.setTimeout(async () => {
      if (nextPage !== page) return;
      await crossFade(() => {
        if (nextPage !== page || document.body.dataset.page === page) return;
        showPage(page, true);
        settlePage();
      });
      if (nextPage === page) rail.shine();
    }, prefersReducedEffects() ? 0 : SLIDE_MS);
  } else if (document.body.dataset.page === page) scrollToActivity(page);
}));
function enterTyping({ fromTap = false } = {}) {
  if (document.body.dataset.page !== "typing" || document.querySelector("#onboardingDialog[open]")) return;
  if (typingEntered && !fromTap) return;
  typingEntered = true;
  scrollToActivity("typing");
}
const answerInput = document.getElementById("answer");
// Touchstart still fires when the game prevents its default to focus without
// the browser jumping. Each tap should bring the game back below the header.
answerInput.addEventListener("touchstart", () => enterTyping({ fromTap: true }), { passive: true });
answerInput.addEventListener("pointerdown", (event) => {
  if (event.pointerType !== "touch") enterTyping({ fromTap: true });
});
answerInput.addEventListener("input", (event) => { if (event.isTrusted) enterTyping(); });
window.addEventListener("keydown", (event) => {
  if (event.isTrusted && !event.isComposing && event.key !== "Unidentified" && event.keyCode !== 229 && !document.body.classList.contains("is-keyboard-visible")) document.body.classList.add("has-hardware-keyboard");
});
window.addEventListener("germancro:session-start", () => {
  if (document.body.dataset.page !== "typing") showPage("typing", true);
});
window.addEventListener("popstate", () => showPage(window.location.hash.slice(1), false, true));
new window.MutationObserver(() => { places.clear(); rail.syncLanguage(); renderLabels(); settlePage(); }).observe(document.body, { attributes: true, attributeFilter: ["data-learning-mode"] });
renderLabels();
showPage(window.location.hash.slice(1));
initRailProgress();
