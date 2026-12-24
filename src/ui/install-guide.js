import { detectInstallGuideContext } from "./install-guide-context.js";
import {
  installGuideBrowserEl,
  installGuideBrowserPanelEl,
  installGuidePanelEl,
  installGuideStepsEl,
  phoneGuideBarEl,
  siteTitleRowEl,
} from "./dom.js";

function isStandaloneMode() {
  return Boolean(
    window.matchMedia?.("(display-mode: standalone)").matches ||
    window.navigator.standalone === true
  );
}

function renderPhoneInstallGuide(browserText, stepsText) {
  if (!phoneGuideBarEl) {
    return;
  }

  const browserLine = document.createElement("span");
  browserLine.className = "phone-guide-bar-browser";
  browserLine.textContent = browserText;

  const stepsLine = document.createElement("span");
  stepsLine.className = "phone-guide-bar-steps";
  stepsLine.textContent = stepsText;

  phoneGuideBarEl.replaceChildren(browserLine, stepsLine);
}

function setInstallGuidePillVisible(element, isVisible) {
  element?.classList.toggle("is-hidden", !isVisible);
}

export function createInstallGuideController({ translate, siteTitleController, showToast }) {
  let installGuideLayoutFrame = 0;
  // Chrome and Edge hand over their install dialog; then one button does what
  // the written menu path only describes.
  let installPrompt = null;

  function renderInstallButton() {
    const label = translate("installGuide.buttonShort");
    let button = installGuideBrowserEl.querySelector(".title-guide-install");
    if (!button) {
      button = document.createElement("button");
      button.type = "button";
      button.className = "title-guide-install";
      button.addEventListener("click", async () => {
        const prompt = installPrompt;
        if (!prompt) return;
        // A prompt can be shown once; afterwards the written path returns.
        installPrompt = null;
        try {
          await prompt.prompt();
        } catch { /* The browser may refuse; the written path still helps. */ }
        maybeShowInstallGuide();
      });
      installGuideBrowserEl.replaceChildren(button);
    }
    if (button.textContent !== label) button.textContent = label;
    button.setAttribute("aria-label", translate("installGuide.button"));
    button.title = translate("installGuide.button");
  }

  function getInstallGuideContext() {
    return detectInstallGuideContext(navigator.userAgent, {
      fallbackBrowser: translate("installGuide.fallbackBrowser"),
      fallbackDesktop: translate("installGuide.fallbackDesktop"),
      fallbackMobile: translate("installGuide.fallbackMobile"),
    });
  }

  function renderInstallGuide() {
    if (!installGuideBrowserEl || !installGuideStepsEl) {
      return;
    }

    const context = getInstallGuideContext();
    const localizedPath = translate(`installGuide.paths.${context.installPathKey}`);
    const resolvedPath = localizedPath === `installGuide.paths.${context.installPathKey}`
      ? translate("installGuide.paths.default")
      : localizedPath;
    const browserPrefix = translate("installGuide.browserPrefix");
    const browserName = browserPrefix === "installGuide.browserPrefix"
      ? `${context.browserLabel}:`
      : `${browserPrefix} ${context.browserLabel}:`;
    const browserText = `${browserName} ${resolvedPath}`;
    const stepsText = translate("installGuide.cta");

    if (installPrompt) {
      renderInstallButton();
    } else if (installGuideBrowserEl.textContent !== browserText) {
      // Separate spans let narrow phone headers drop the browser name and keep the actionable path.
      const nameEl = document.createElement("span");
      nameEl.className = "title-guide-browser-name";
      nameEl.textContent = `${browserName} `;
      const pathEl = document.createElement("span");
      pathEl.className = "title-guide-browser-path";
      pathEl.textContent = resolvedPath;
      installGuideBrowserEl.replaceChildren(nameEl, pathEl);
    }
    if (installGuideStepsEl.textContent !== stepsText) installGuideStepsEl.textContent = stepsText;
    renderPhoneInstallGuide(browserText, stepsText);
  }

  function setDesktopInstallGuideShellVisible(isVisible) {
    const wasVisible = siteTitleRowEl?.classList.contains("has-install-guides") || false;
    siteTitleRowEl?.classList.toggle("has-install-guides", isVisible);
    if (wasVisible !== isVisible) {
      siteTitleController?.relayout();
    }
  }

  function cancelInstallGuideLayoutFrame() {
    if (!installGuideLayoutFrame) {
      return;
    }

    window.cancelAnimationFrame(installGuideLayoutFrame);
    installGuideLayoutFrame = 0;
  }

  function hideInstallGuide() {
    cancelInstallGuideLayoutFrame();
    setDesktopInstallGuideShellVisible(false);
    setInstallGuidePillVisible(installGuideBrowserPanelEl, false);
    setInstallGuidePillVisible(installGuidePanelEl, false);
    phoneGuideBarEl?.classList.add("is-hidden");
  }

  function applyInstallGuideLayout() {
    installGuideLayoutFrame = 0;

    if (!installGuidePanelEl || !installGuideBrowserPanelEl || !phoneGuideBarEl) {
      return;
    }

    const context = getInstallGuideContext();
    if ((!context.isMobile && !context.isDesktop) || isStandaloneMode()) {
      hideInstallGuide();
      return;
    }

    renderInstallGuide();

    const width = siteTitleRowEl?.clientWidth || 0;
    const rootSize = Number.parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
    siteTitleRowEl?.classList.toggle("has-roomy-guides", width >= 46 * rootSize);
    phoneGuideBarEl.classList.add("is-hidden");
    setDesktopInstallGuideShellVisible(true);
    setInstallGuidePillVisible(installGuideBrowserPanelEl, true);
    setInstallGuidePillVisible(installGuidePanelEl, true);

    siteTitleController?.relayout();
  }

  function scheduleInstallGuideLayout() {
    cancelInstallGuideLayoutFrame();
    installGuideLayoutFrame = window.requestAnimationFrame(applyInstallGuideLayout);
  }

  function maybeShowInstallGuide() {
    if (!installGuidePanelEl || !installGuideBrowserPanelEl || !phoneGuideBarEl) {
      return;
    }

    const context = getInstallGuideContext();
    if ((!context.isMobile && !context.isDesktop) || isStandaloneMode()) {
      hideInstallGuide();
      return;
    }

    scheduleInstallGuideLayout();
  }

  function initInstallGuide() {
    if (!installGuidePanelEl || !installGuideBrowserPanelEl) {
      return;
    }

    window.addEventListener("beforeinstallprompt", (event) => {
      event.preventDefault();
      installPrompt = event;
      maybeShowInstallGuide();
    });

    window.addEventListener("appinstalled", () => {
      installPrompt = null;
      hideInstallGuide();
      showToast(translate("messages.toasts.install"));
    });

    if (typeof ResizeObserver === "function" && siteTitleRowEl) {
      let previousMetrics = "";
      const observer = new ResizeObserver(() => {
        const metrics = `${siteTitleRowEl.clientWidth}:${getComputedStyle(document.documentElement).fontSize}`;
        if (metrics === previousMetrics) return;
        previousMetrics = metrics;
        scheduleInstallGuideLayout();
      });
      observer.observe(siteTitleRowEl);
      observer.observe(document.documentElement);
    }
    window.addEventListener("resize", scheduleInstallGuideLayout, { passive: true });
    document.fonts?.ready.then(scheduleInstallGuideLayout);
    document.fonts?.addEventListener("loadingdone", scheduleInstallGuideLayout);
    maybeShowInstallGuide();
  }

  return {
    init: initInstallGuide,
    maybeShow: maybeShowInstallGuide,
    hide: hideInstallGuide,
  };
}
