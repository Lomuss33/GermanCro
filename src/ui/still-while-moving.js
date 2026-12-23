// Endless effects (the waving title, the streak flame, the pulsing question)
// cost a style pass in every frame, even off screen. They hold still while the
// page scrolls and while nobody can see them, so scrolling has the frame to
// itself. calm.css pauses whatever is marked here.
const REST_MS = 180;

export function initStillWhileMoving({ root = document.documentElement, sections = [] } = {}) {
  let restTimer = 0;
  let lastScrollAt = 0;

  // One timer for the whole gesture instead of a new one per scroll event.
  const rest = () => {
    const wait = lastScrollAt + REST_MS - performance.now();
    if (wait > 1) {
      restTimer = window.setTimeout(rest, wait);
      return;
    }
    restTimer = 0;
    delete root.dataset.moving;
  };

  window.addEventListener("scroll", () => {
    lastScrollAt = performance.now();
    if (restTimer) return;
    root.dataset.moving = "";
    restTimer = window.setTimeout(rest, REST_MS);
  }, { passive: true });

  if (typeof window.IntersectionObserver !== "function") return;
  const observer = new window.IntersectionObserver((entries) => entries.forEach(({ target, isIntersecting }) => {
    target.classList.toggle("is-out-of-view", !isIntersecting);
  }));
  sections.forEach((section) => section && observer.observe(section));
}
