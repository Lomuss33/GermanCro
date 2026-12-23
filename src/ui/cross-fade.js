import { prefersReducedEffects } from "./effects-preference.js";

// The old screen melts into the finished new one as a whole picture. Nothing
// becomes see-through on the way, so the flag behind the page cannot flash up,
// and a half-built page is never shown. Without support the change is instant.
let running = null;

// While the pictures cover the page, a tap reaches only the root element. It
// ends the change at once and is passed on to the button under the finger.
function passTap(event) {
  const doc = event.currentTarget;
  if (!running || event.target !== doc.documentElement) return;
  running.skipTransition();
  running.finished.catch(() => {}).then(() => {
    doc.elementFromPoint(event.clientX, event.clientY)?.closest("button, a, label")?.click();
  });
}

export function crossFade(change, doc = document) {
  doc.addEventListener("click", passTap);
  if (!doc.startViewTransition || doc.hidden || prefersReducedEffects()) return Promise.resolve(change());
  running?.skipTransition();
  const transition = doc.startViewTransition(change);
  running = transition;
  // A skipped picture is no error: the change itself has still been made.
  transition.ready.catch(() => {});
  const done = () => { if (running === transition) running = null; };
  transition.finished.then(done, done);
  return transition.updateCallbackDone;
}
