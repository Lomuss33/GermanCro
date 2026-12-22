import assert from "node:assert/strict";
import test from "node:test";
import { fitTexts } from "../src/ui/fit-text.js";

test("texts shrink together, each only as far as it needs, never below its minimum", () => {
  const log = [];
  const item = (name, size, fits, min = 7) => {
    const element = { style: {} };
    const it = { element, size, min, step: 0.5, overflows: () => { log.push(`read ${name}`); return it.size > fits; } };
    return it;
  };
  const items = [item("a", 10, 9), item("b", 10, 10), item("c", 8, 2)];
  fitTexts(items);
  assert.deepEqual(items.map((it) => it.size), [9, 10, 7]);
  assert.equal(items[0].element.style.fontSize, "9px");
  assert.equal(items[1].element.style.fontSize, undefined);
  // The fitting text is measured once and then left alone.
  assert.equal(log.filter((entry) => entry === "read b").length, 1);
});
