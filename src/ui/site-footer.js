import { prefersReducedEffects } from "./effects-preference.js";

// Pick whichever of pure black and white has stronger WCAG contrast.
export function footerInkForRgb(rgb) {
  const luminance = rgb.slice(0, 3).map((value) => {
    const channel = Math.max(0, Math.min(255, value)) / 255;
    return channel <= .04045 ? channel / 12.92 : ((channel + .055) / 1.055) ** 2.4;
  }).reduce((sum, channel, index) => sum + channel * [.2126, .7152, .0722][index], 0);
  return luminance > .179 ? "#000" : "#fff";
}

export function flagStripeColor(language, y, height) {
  const stripes = language === "hr"
    ? [[239, 51, 64], [255, 255, 255], [23, 23, 150]]
    : [[0, 0, 0], [204, 0, 0], [255, 206, 0]];
  return stripes[Math.max(0, Math.min(2, Math.floor(y / Math.max(1, height) * 3)))];
}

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

  const flag = document.getElementById("deFlag");
  const links = [...footer.querySelectorAll(".site-footer-btn")];
  let flagPixels = null;
  let inkFrame = 0;
  // The UK flag has diagonal bands, so sample its same-origin SVG instead of
  // assuming the whole row has the same color.
  const flagImage = new window.Image();
  flagImage.onload = () => {
    try {
      const canvas = document.createElement("canvas");
      canvas.width = 120;
      canvas.height = 60;
      const ctx = canvas.getContext("2d", { willReadFrequently: true });
      ctx.drawImage(flagImage, 0, 0, canvas.width, canvas.height);
      flagPixels = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
      scheduleInk();
    } catch { flagPixels = null; }
  };
  flagImage.src = new window.URL("assets/flags/gb.svg", document.baseURI).href;

  function updateInk() {
    inkFrame = 0;
    const bounds = flag?.getBoundingClientRect();
    if (!bounds || !bounds.width || !bounds.height) return;
    const language = document.body.dataset.learningMode || "de";
    const configuredBrightness = Number.parseFloat(window.getComputedStyle(flag).getPropertyValue("--flag-brightness"));
    const brightness = Number.isFinite(configuredBrightness) ? Math.max(0, configuredBrightness) : 1;
    links.forEach((element) => {
      const rect = element.getBoundingClientRect();
      const x = rect.left + rect.width / 2 - bounds.left;
      const y = rect.top + rect.height / 2 - bounds.top;
      if (x < 0 || y < 0 || x >= bounds.width || y >= bounds.height) return;
      let rgb;
      if (language === "en" && flagPixels) {
        const px = Math.min(119, Math.floor(x / bounds.width * 120));
        const py = Math.min(59, Math.floor(y / bounds.height * 60));
        const offset = (py * 120 + px) * 4;
        rgb = [flagPixels[offset], flagPixels[offset + 1], flagPixels[offset + 2]];
      } else {
        rgb = language === "en" ? [1, 33, 105] : flagStripeColor(language, y, bounds.height);
      }
      element.style.setProperty("--footer-ink", footerInkForRgb(rgb.map(channel => channel * brightness)));
    });
  }
  function scheduleInk() {
    if (!inkFrame) inkFrame = requestAnimationFrame(updateInk);
  }
  window.addEventListener("scroll", scheduleInk, { passive: true });
  window.addEventListener("resize", scheduleInk, { passive: true });
  new window.MutationObserver(scheduleInk).observe(document.body, { attributes: true, attributeFilter: ["data-learning-mode", "data-page"] });
  scheduleInk();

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
        scheduleInk();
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
