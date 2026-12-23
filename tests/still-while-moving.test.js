import test from "node:test";
import assert from "node:assert/strict";
import { initStillWhileMoving } from "../src/ui/still-while-moving.js";

test("endless effects hold still during a scroll and wake up after it, with one timer per gesture", async () => {
  let onScroll;
  let timers = 0;
  const original = globalThis.window;
  globalThis.window = {
    addEventListener: (type, listener) => { if (type === "scroll") onScroll = listener; },
    setTimeout: (callback, delay) => { timers += 1; return setTimeout(callback, delay); },
  };
  try {
    const root = { dataset: {} };
    initStillWhileMoving({ root });
    for (let index = 0; index < 50; index += 1) onScroll();
    assert.equal(timers, 1);
    assert.equal("moving" in root.dataset, true);
    await new Promise((resolve) => setTimeout(resolve, 400));
    assert.equal("moving" in root.dataset, false);
  } finally {
    globalThis.window = original;
  }
});
