// The code of the reading and the countries page arrives after the first word.
// Whoever wants to use one of them asks here whether it is there.
const pages = new Map();

function entry(page) {
  if (!pages.has(page)) {
    const state = { isReady: false };
    state.promise = new Promise((resolve) => { state.resolve = resolve; });
    pages.set(page, state);
  }
  return pages.get(page);
}

export function markPageReady(page) {
  const state = entry(page);
  state.isReady = true;
  state.resolve();
}

// Runs the work at once when the page is there, otherwise as soon as it is.
export function whenPageReady(page, work) {
  const state = entry(page);
  if (state.isReady) work();
  else void state.promise.then(work);
}
