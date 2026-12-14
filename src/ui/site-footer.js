import { prefersReducedEffects } from "./effects-preference.js";

// Footer behaviour:
// - "back to top" scrolls the page back to the game (gliding unless effects
//   or motion are reduced);
// - the language chips mirror the floating language dock: a tap presses the
//   matching dock button, and the pressed chip follows the learning mode.
export function initSiteFooter(footer) {
  if (!footer) {
    return;
  }

  footer.querySelector("#siteFooterTop")?.addEventListener("click", (event) => {
    const scroller = document.scrollingElement || document.documentElement;
    scroller.scrollTo({ top: 0, behavior: prefersReducedEffects() ? "auto" : "smooth" });
    event.currentTarget.blur();
  });

  const chips = Array.from(footer.querySelectorAll(".site-footer-lang[data-lang]"));
  if (!chips.length) {
    return;
  }

  chips.forEach((chip) => {
    chip.addEventListener("click", () => {
      document.querySelector(`#languageDock [data-lang="${chip.dataset.lang}"]`)?.click();
    });
  });

  const sync = () => {
    const mode = document.body.dataset.learningMode || "de";
    chips.forEach((chip) => chip.setAttribute("aria-pressed", String(chip.dataset.lang === mode)));
  };
  sync();
  new MutationObserver(sync).observe(document.body, { attributes: true, attributeFilter: ["data-learning-mode"] });
}
