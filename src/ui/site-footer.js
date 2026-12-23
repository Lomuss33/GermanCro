import { prefersReducedEffects } from "./effects-preference.js";

// Gap kept between a corner zone and the GerManCro title.
const TITLE_GAP = 12;

// The footer's back-to-top button scrolls the page back to the game: it
// glides unless effects or motion are reduced, then jumps.
//
// Corner zones: the outer links own their corners. Back to top reaches from
// its spot to the right edge and down to the bottom; the website link from
// the left edge to its spot and down. Each zone is the link's own ::before
// (so it stays one real link for keyboard, screen readers and link
// previews), L-shaped so it steps around the title, and measured from the
// live layout whenever sizes or labels change.
export function initSiteFooter(footer) {
  if (!footer) return;
  const topButton = footer?.querySelector("#siteFooterTop");
  topButton?.addEventListener("click", (event) => {
    const scroller = document.scrollingElement || document.documentElement;
    scroller.scrollTo({ top: 0, behavior: prefersReducedEffects() ? "auto" : "smooth" });
    event.currentTarget.blur();
  });

  const siteLink = footer?.querySelector("#siteFooterLink");
  const title = footer?.querySelector(".site-footer-title");
  if (!footer || !topButton || !siteLink) {
    return;
  }

  function setZone(element, { x, width, height, clip }) {
    element.style.setProperty("--zone-x", `${x}px`);
    element.style.setProperty("--zone-w", `${Math.max(0, width)}px`);
    element.style.setProperty("--zone-h", `${Math.max(0, height)}px`);
    element.style.setProperty("--zone-clip", clip);
    element.classList.add("has-corner-zone");
  }

  function layoutZones() {
    const box = footer.getBoundingClientRect();
    if (box.width <= 0) {
      return;
    }
    // Inside the footer's border, so the zones never cover its frame.
    const styles = window.getComputedStyle(footer);
    const inner = {
      left: box.left + (parseFloat(styles.borderLeftWidth) || 0),
      right: box.right - (parseFloat(styles.borderRightWidth) || 0),
      bottom: box.bottom - (parseFloat(styles.borderBottomWidth) || 0),
    };
    const titleBox = title?.getBoundingClientRect();
    const hasTitle = Boolean(titleBox && titleBox.width > 0);

    // Back to top: right of its own left edge, down to the bottom.
    const top = topButton.getBoundingClientRect();
    const topWidth = inner.right - top.left;
    const topHeight = inner.bottom - top.top;
    const topNotch = hasTitle ? Math.max(0, Math.min(topWidth, titleBox.right + TITLE_GAP - top.left)) : 0;
    setZone(topButton, {
      x: 0,
      width: topWidth,
      height: topHeight,
      clip: topNotch > 0
        ? `polygon(0 0, 100% 0, 100% 100%, ${topNotch}px 100%, ${topNotch}px ${top.height}px, 0 ${top.height}px)`
        : "none",
    });

    // Website: from the left edge to its own right edge, down to the bottom.
    const site = siteLink.getBoundingClientRect();
    const siteWidth = site.right - inner.left;
    const siteHeight = inner.bottom - site.top;
    const siteNotch = hasTitle ? Math.max(0, Math.min(siteWidth, titleBox.left - TITLE_GAP - inner.left)) : siteWidth;
    setZone(siteLink, {
      x: inner.left - site.left,
      width: siteWidth,
      height: siteHeight,
      clip: siteNotch < siteWidth
        ? `polygon(0 0, 100% 0, 100% ${site.height}px, ${siteNotch}px ${site.height}px, ${siteNotch}px 100%, 0 100%)`
        : "none",
    });
  }

  let frame = 0;
  const schedule = () => {
    if (!frame) {
      frame = requestAnimationFrame(() => {
        frame = 0;
        layoutZones();
      });
    }
  };

  if (typeof ResizeObserver === "function") {
    // Sizes of the footer, the title and every link: a longer label moves
    // the links after it, so watching each one catches every shift.
    const observer = new ResizeObserver(schedule);
    [footer, title, ...footer.querySelectorAll(".site-footer-btn")].forEach((element) => element && observer.observe(element));
  }
  window.addEventListener("resize", schedule, { passive: true });
  document.fonts?.ready?.then(schedule);
  schedule();
}
