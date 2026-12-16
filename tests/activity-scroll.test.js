import assert from "node:assert/strict";
import test from "node:test";
import { calculateTypingScrollTarget } from "../src/ui/activity-scroll.js";
import { shouldResistHeaderReveal } from "../src/ui/page-scroll-assist.js";

test("a card that fits is aligned to its top on desktop and mobile", () => {
  for (const availableHeight of [420, 800]) {
    assert.equal(calculateTypingScrollTarget({ cardTop: 140, cardHeight: 380, availableHeight, promptTop: 215 }), 140);
  }
});

test("a short or keyboard-obscured viewport reveals more without scrolling past the prompt", () => {
  assert.equal(calculateTypingScrollTarget({ cardTop: 140, cardHeight: 500, availableHeight: 460, promptTop: 230 }), 180);
  assert.equal(calculateTypingScrollTarget({ cardTop: 140, cardHeight: 500, availableHeight: 250, promptTop: 230 }), 230);
});

test("a small upward gesture resists revealing a hidden header; a stronger one reveals it", () => {
  assert.equal(shouldResistHeaderReveal({ startY: 105, scrollY: 75, headerBottom: 80 }), true);
  assert.equal(shouldResistHeaderReveal({ startY: 150, scrollY: 65, headerBottom: 80 }), false);
  assert.equal(shouldResistHeaderReveal({ startY: 75, scrollY: 50, headerBottom: 80 }), false);
  assert.equal(shouldResistHeaderReveal({ startY: 105, scrollY: 95, headerBottom: 80 }), false);
});
