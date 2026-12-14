import { prefersReducedEffects } from "./effects-preference.js";

// The footer's back-to-top button scrolls the page back to the game: it
// glides unless effects or motion are reduced, then jumps.
export function initSiteFooter(footer) {
  footer?.querySelector("#siteFooterTop")?.addEventListener("click", (event) => {
    const scroller = document.scrollingElement || document.documentElement;
    scroller.scrollTo({ top: 0, behavior: prefersReducedEffects() ? "auto" : "smooth" });
    event.currentTarget.blur();
  });
}
