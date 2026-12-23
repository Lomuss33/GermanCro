// Scroll floor: when content near the end of the page gets shorter (the
// next quiz question, the result screen, leaving the quiz), the browser
// would pull the page up to the new end. `holdScroll` keeps the page where
// it is by leaving exactly the missing room below the footer. Once the reader
// has scrolled up and come to rest, the room no longer needed is given back:
// never during the gesture, where a changing page height feels like a jolt.

let floor = 0;
let installed = false;

function setFloor(px) {
  const next = Math.max(0, Math.ceil(px));
  if (next === floor) {
    return;
  }
  floor = next;
  document.documentElement.style.setProperty("--scroll-floor", `${floor}px`);
}

function naturalHeight() {
  return document.documentElement.scrollHeight - floor;
}

// Only ever shrinks: the floor gives back what the viewport has left.
let restTimer = 0;
function releaseAtRest() {
  if (!floor) return;
  window.clearTimeout(restTimer);
  restTimer = window.setTimeout(release, 160);
}

function release() {
  if (!floor) {
    return;
  }
  const needed = window.scrollY + window.innerHeight - naturalHeight();
  if (needed < floor) {
    setFloor(needed);
  }
}

function install() {
  if (installed) {
    return;
  }
  installed = true;
  window.addEventListener("scroll", releaseAtRest, { passive: true });
  window.addEventListener("resize", releaseAtRest, { passive: true });
}

export function holdScroll(mutate) {
  install();
  const y = window.scrollY;
  // Room for anything while the content changes, so the browser has
  // nothing to clamp; trimmed to what is needed right after.
  setFloor(floor + window.innerHeight);
  try {
    return mutate();
  } finally {
    setFloor(y + window.innerHeight - naturalHeight());
    if (Math.abs(window.scrollY - y) > 1) {
      window.scrollTo({ top: y, behavior: "instant" });
    }
  }
}
