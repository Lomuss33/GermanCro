import { prefersReducedEffects } from "../ui/effects-preference.js";

export function createWelcomeCardAnchor({
  dialog,
  cardHost,
  elements,
  isCardStart,
  isOpen,
  getState,
} = {}) {
  const titleHome = {
    parent: elements.title?.parentNode || null,
    nextSibling: elements.title?.nextSibling || null,
  };
  let promotedTitle = false;
  // While promoted, the welcome title mirrors the game title, which stays
  // laid out (invisible) in its own cell and keeps re-fitting itself.
  let titleMirror = null;
  let titleProgress = 0;
  const titleSequence = "germancro";

  function syncCardStartHeight() {
    if (!cardHost || !isCardStart()) {
      return;
    }
    // Measure the game card's natural height, not the height the welcome card
    // pinned earlier: a measurement taken before the phone layout, type scale
    // or fonts settled would otherwise stick and leave an empty bottom. The
    // pin is restored in the same task, so nothing visibly moves.
    const pinnedHeight = cardHost.style.getPropertyValue("--onboarding-card-height");
    cardHost.style.removeProperty("--onboarding-card-height");
    const naturalHeight = Math.ceil(cardHost.getBoundingClientRect().height);
    if (naturalHeight <= 0) {
      if (pinnedHeight) {
        cardHost.style.setProperty("--onboarding-card-height", pinnedHeight);
      }
      return;
    }
    const height = `${naturalHeight}px`;
    dialog.style.setProperty("--onboarding-card-height", height);
    cardHost.style.setProperty("--onboarding-card-height", height);
    syncWelcomeAnchorMetrics();
  }

  function refreshCardStartHeight() {
    cardHost?.style.removeProperty("--onboarding-card-height");
    clearWelcomeAnchorMetrics();
    syncCardStartHeight();
  }

  function setWelcomeMetric(name, value) {
    if (dialog.style.getPropertyValue(name) !== value) {
      dialog.style.setProperty(name, value);
    }
    if (cardHost?.style.getPropertyValue(name) !== value) {
      cardHost?.style.setProperty(name, value);
    }
  }

  function clearWelcomeAnchorMetrics() {
    [
      "--onboarding-input-left",
      "--onboarding-input-top",
      "--onboarding-input-width",
      "--onboarding-input-height",
      "--onboarding-guide-left",
      "--onboarding-guide-top",
      "--onboarding-guide-width",
      "--onboarding-guide-height",
      "--onboarding-language-top",
      "--onboarding-language-height",
    ].forEach((name) => {
      dialog.style.removeProperty(name);
      cardHost?.style.removeProperty(name);
    });
  }

  function syncWelcomeAnchorMetrics() {
    const input = document.getElementById("answer")?.closest(".input-shell");
    const guide = document.getElementById("answerGuide");
    const panel = elements.panel;
    if (!cardHost || !panel || !input || !guide) {
      clearWelcomeAnchorMetrics();
      return;
    }
    const panelRect = panel.getBoundingClientRect();
    const inputRect = input.getBoundingClientRect();
    const guideRect = guide.getBoundingClientRect();
    if (panelRect.width <= 0 || panelRect.height <= 0 || inputRect.height <= 0 || guideRect.height <= 0) {
      clearWelcomeAnchorMetrics();
      return;
    }
    const inputTop = Math.max(0, inputRect.top - panelRect.top);
    const bottomBuffer = Math.max(8, Math.min(24, panelRect.bottom - guideRect.bottom));
    const languageTop = bottomBuffer;
    const languageHeight = Math.max(92, inputTop - languageTop - 14);
    setWelcomeMetric("--onboarding-input-left", `${Math.max(0, inputRect.left - panelRect.left)}px`);
    setWelcomeMetric("--onboarding-input-top", `${inputTop}px`);
    setWelcomeMetric("--onboarding-input-width", `${Math.max(0, inputRect.width)}px`);
    setWelcomeMetric("--onboarding-input-height", `${Math.max(0, inputRect.height)}px`);
    setWelcomeMetric("--onboarding-guide-left", `${Math.max(0, guideRect.left - panelRect.left)}px`);
    setWelcomeMetric("--onboarding-guide-top", `${Math.max(0, guideRect.top - panelRect.top)}px`);
    setWelcomeMetric("--onboarding-guide-width", `${Math.max(0, guideRect.width)}px`);
    setWelcomeMetric("--onboarding-guide-height", `${Math.max(0, guideRect.height)}px`);
    setWelcomeMetric("--onboarding-language-top", `${languageTop}px`);
    setWelcomeMetric("--onboarding-language-height", `${languageHeight}px`);
  }

  function syncTitleProgress() {
    elements.title?.querySelectorAll(".site-title-letter").forEach((letter, index) => {
      letter.classList.toggle("is-title-filled", index < titleProgress);
      letter.classList.toggle("is-title-next", index === titleProgress);
    });
  }

  function resetTitleProgress() {
    titleProgress = 0;
  }

  function isTypingPage() {
    return !document.body.dataset.page || document.body.dataset.page === "typing";
  }

  function promoteWelcomeTitle() {
    if (!isCardStart() || !elements.title || !isTypingPage()) {
      restoreWelcomeTitle();
      return;
    }
    const titleRow = document.querySelector("#heroStage > .site-title-row");
    const appTitle = titleRow?.querySelector(".site-title:not(#onboardingTitle)");
    if (!titleRow || !appTitle) {
      restoreWelcomeTitle();
      return;
    }
    if (elements.title.parentElement !== titleRow) {
      appTitle.after(elements.title);
    }
    promotedTitle = true;
    document.body.classList.add("has-promoted-onboarding-title");
    mirrorAppTitle(titleRow, appTitle);
  }

  // Copy the game title's fitted size, line height and letter spacing onto
  // the welcome title, now and whenever the game title re-fits (language
  // switch, resize). A game title without width (not laid out yet) is
  // skipped, so a fallback size never leaks into the welcome title.
  function syncTitleMirror(titleRow, appTitle) {
    if (appTitle.clientWidth <= 0) {
      return;
    }
    const styles = window.getComputedStyle(appTitle);
    const line = appTitle.querySelector(".pretext-line");
    titleRow.style.setProperty("--promoted-title-font-size", styles.fontSize);
    titleRow.style.setProperty("--promoted-title-line-height", styles.lineHeight);
    titleRow.style.setProperty("--promoted-title-letter-spacing", window.getComputedStyle(line || appTitle).letterSpacing);
  }

  function mirrorAppTitle(titleRow, appTitle) {
    syncTitleMirror(titleRow, appTitle);
    if (titleMirror?.appTitle === appTitle) {
      return;
    }
    titleMirror?.observer.disconnect();
    if (typeof window.MutationObserver !== "function") {
      titleMirror = null;
      return;
    }
    const observer = new window.MutationObserver(() => {
      if (promotedTitle) {
        syncTitleMirror(titleRow, appTitle);
      }
    });
    observer.observe(appTitle, { attributes: true, attributeFilter: ["style", "class"], childList: true });
    titleMirror = { appTitle, observer };
  }

  function restoreWelcomeTitle() {
    if (!promotedTitle && elements.title?.parentNode === titleHome.parent) {
      return;
    }
    if (titleHome.parent && elements.title) {
      if (titleHome.nextSibling?.parentNode === titleHome.parent) {
        titleHome.parent.insertBefore(elements.title, titleHome.nextSibling);
      } else {
        titleHome.parent.append(elements.title);
      }
    }
    promotedTitle = false;
    titleMirror?.observer.disconnect();
    titleMirror = null;
    document.body.classList.remove("has-promoted-onboarding-title");
    document.querySelector("#heroStage > .site-title-row")?.style.removeProperty("--promoted-title-font-size");
    document.querySelector("#heroStage > .site-title-row")?.style.removeProperty("--promoted-title-line-height");
    document.querySelector("#heroStage > .site-title-row")?.style.removeProperty("--promoted-title-letter-spacing");
  }

  // The welcome card remains open while learners visit the other pages.
  // Put its animated title away there, then restore its progress on return.
  new window.MutationObserver(() => {
    if (!isOpen() || getState() !== "welcome" || !isCardStart()) return;
    if (isTypingPage()) {
      promoteWelcomeTitle();
      syncCardStartHeight();
    } else {
      restoreWelcomeTitle();
    }
  }).observe(document.body, { attributes: true, attributeFilter: ["data-page"] });

  window.addEventListener("keydown", (event) => {
    if (
      !isOpen() ||
      !isTypingPage() ||
      getState() !== "welcome" ||
      !isCardStart() ||
      event.repeat ||
      event.isComposing ||
      event.ctrlKey ||
      event.metaKey ||
      event.altKey ||
      titleProgress >= titleSequence.length ||
      event.target?.closest?.("input, textarea, select, [contenteditable]:not([contenteditable='false'])") ||
      event.key.toLowerCase() !== titleSequence[titleProgress]
    ) {
      return;
    }
    titleProgress += 1;
    syncTitleProgress();
    if (titleProgress === titleSequence.length && !prefersReducedEffects()) {
      elements.title?.querySelectorAll(".site-title-letter").forEach((letter, index) => {
        letter.animate([
          { transform: "translateY(0)", filter: "brightness(1)" },
          { transform: "translateY(-7px)", filter: "brightness(1.2)", offset: 0.4 },
          { transform: "translateY(0)", filter: "brightness(1)" },
        ], { duration: 650, delay: index * 65, easing: "ease-in-out" });
      });
    }
  }, { capture: true });

  return {
    syncCardStartHeight,
    refreshCardStartHeight,
    clearWelcomeAnchorMetrics,
    syncTitleProgress,
    resetTitleProgress,
    promoteWelcomeTitle,
    restoreWelcomeTitle,
  };
}
