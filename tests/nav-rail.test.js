import assert from "node:assert/strict";
import test from "node:test";
import { shareDone, shareRead } from "../src/ui/nav-rail.js";

const track = (now, max, children = 0) => ({
  childElementCount: children,
  getAttribute: (name) => ({ "aria-valuenow": now, "aria-valuemax": max })[name] ?? null,
});

test("round progress comes from the track, or its segments without a maximum", () => {
  assert.equal(shareDone(track("3", "10")), 0.3);
  assert.equal(shareDone(track("2", null, 5)), 0.4);
  assert.equal(shareDone(track("12", "10")), 1);
  assert.equal(shareDone(track(null, null)), 0);
  assert.equal(shareDone(null), 0);
});

test("reading progress runs from the first to the last screen of the article", () => {
  assert.equal(shareRead({ top: 200, height: 2000, viewHeight: 1000 }), 0);
  assert.equal(shareRead({ top: -500, height: 2000, viewHeight: 1000 }), 0.5);
  assert.equal(shareRead({ top: -1400, height: 2000, viewHeight: 1000 }), 1);
  assert.equal(shareRead({ top: 0, height: 600, viewHeight: 1000 }), 1);
  assert.equal(shareRead({ top: 0, height: 0, viewHeight: 1000 }), 0);
});
