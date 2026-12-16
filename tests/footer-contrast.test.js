import assert from "node:assert/strict";
import test from "node:test";
import { flagStripeColor, footerInkForRgb } from "../src/ui/site-footer.js";

test("footer ink contrasts with each German and Croatian flag stripe", () => {
  const height = 900;
  for (const [language, expected] of [
    ["de", ["#fff", "#fff", "#000"]],
    ["hr", ["#000", "#000", "#fff"]],
  ]) {
    assert.deepEqual([150, 450, 750].map(y => footerInkForRgb(flagStripeColor(language, y, height))), expected);
  }
});

test("footer ink chooses contrast for light and dark British flag colors", () => {
  assert.equal(footerInkForRgb([245, 246, 250]), "#000");
  assert.equal(footerInkForRgb([1, 33, 105]), "#fff");
  assert.equal(footerInkForRgb([200, 16, 46]), "#fff");
});
