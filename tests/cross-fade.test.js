import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { crossFade } from "../src/ui/cross-fade.js";
import { SLIDE_MS } from "../src/ui/nav-rail.js";

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
globalThis.window ??= { matchMedia: () => ({ matches: false }) };
globalThis.document ??= { documentElement: { dataset: {} } };

function fakeDocument() {
  const log = [];
  const button = { closest: () => button, click: () => log.push("click") };
  const doc = {
    log,
    documentElement: {},
    listeners: new Set(),
    addEventListener: (_, listener) => doc.listeners.add(listener),
    elementFromPoint: () => button,
    startViewTransition(change) {
      let finish;
      const finished = new Promise((resolve) => { finish = resolve; });
      return {
        updateCallbackDone: Promise.resolve(change()),
        ready: Promise.reject(new Error("skipped")),
        finished,
        skipTransition: () => { log.push("skip"); finish(); },
      };
    },
  };
  return doc;
}

test("the change is made even without support for the melt", async () => {
  let changed = false;
  await crossFade(() => { changed = true; }, { addEventListener() {} });
  assert.equal(changed, true);
});

test("a tap during the melt ends it and still reaches its button, once", async () => {
  const doc = fakeDocument();
  await crossFade(() => {}, doc);
  const tap = { currentTarget: doc, target: doc.documentElement, clientX: 1, clientY: 1 };
  doc.listeners.forEach((listener) => listener(tap));
  await new Promise((resolve) => setTimeout(resolve, 5));
  doc.listeners.forEach((listener) => listener(tap));
  await new Promise((resolve) => setTimeout(resolve, 5));
  assert.deepEqual(doc.log, ["skip", "click"]);
});

test("a second change replaces a running one", async () => {
  const doc = fakeDocument();
  await crossFade(() => doc.log.push("first"), doc);
  await crossFade(() => doc.log.push("second"), doc);
  assert.deepEqual(doc.log, ["first", "skip", "second"]);
});

test("the page waits exactly as long as the key slides", () => {
  assert.equal(Number(read("src/styles/nav-rail.css").match(/--rail-time: ([\d.]+)s/)[1]) * 1000, SLIDE_MS);
});

test("content beyond the edge cannot widen the screen and push the rail off it", () => {
  assert.match(read("index.html"), /name="viewport"[^>]*minimum-scale=1/);
});
