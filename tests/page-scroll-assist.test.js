import test from "node:test";
import assert from "node:assert/strict";
import { readPageScrollY } from "../src/ui/page-scroll-assist.js";

test("page scroll position follows the browser's canonical scrolling element", () => {
  const documentElement = { scrollTop: 0 };
  const body = { scrollTop: 240 };
  const scrollingElement = { scrollTop: 120 };

  assert.equal(readPageScrollY({ scrollY: 0 }, {
    scrollingElement,
    documentElement,
    body,
  }), 120);
});

test("page scroll position falls back to body for body-rooted documents", () => {
  assert.equal(readPageScrollY({ scrollY: 0 }, {
    documentElement: { scrollTop: 0 },
    body: { scrollTop: 240 },
  }), 240);
});
