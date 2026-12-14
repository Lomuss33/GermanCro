import { prefersReducedEffects } from "./effects-preference.js";

// The footer's "back to top" tile: scroll the page back to the game. It glides
// unless effects or motion are reduced, then jumps.
export function initSiteFooter(button) {
  if (!button) {
    return;
  }

  button.addEventListener("click", () => {
    const scroller = document.scrollingElement || document.documentElement;
    scroller.scrollTo({ top: 0, behavior: prefersReducedEffects() ? "auto" : "smooth" });
    button.blur();
  });
}
