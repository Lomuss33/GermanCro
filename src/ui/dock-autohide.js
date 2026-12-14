// On phones the language dock floats over the bottom-right corner of the page
// and covers whatever scrolls beneath it. Tuck it away while the reader scrolls
// down through content; bring it back on any upward scroll, near the top or the
// end of the page, and whenever it holds keyboard focus.
const SCROLL_INTENT_PX = 12;
const TOP_ZONE_PX = 80;
const END_ZONE_PX = 48;

export function initLanguageDockAutoHide(dock, { isEnabled = () => true } = {}) {
  if (!dock) {
    return;
  }

  let anchorY = window.scrollY;
  let frame = 0;
  let hidden = false;

  const setHidden = (next) => {
    if (next === hidden) {
      return;
    }
    hidden = next;
    dock.classList.toggle("is-scroll-hidden", next);
  };

  const update = () => {
    frame = 0;
    const y = window.scrollY;
    const maxY = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
    if (!isEnabled() || y < TOP_ZONE_PX || y > maxY - END_ZONE_PX || dock.contains(document.activeElement)) {
      setHidden(false);
      anchorY = y;
      return;
    }
    const delta = y - anchorY;
    if (Math.abs(delta) < SCROLL_INTENT_PX) {
      return;
    }
    setHidden(delta > 0);
    anchorY = y;
  };

  window.addEventListener("scroll", () => {
    if (!frame) {
      frame = requestAnimationFrame(update);
    }
  }, { passive: true });
  dock.addEventListener("focusin", () => setHidden(false));
}
