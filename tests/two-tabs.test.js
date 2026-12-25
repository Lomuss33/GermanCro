import assert from "node:assert/strict";
import fs from "node:fs/promises";
import vm from "node:vm";
import test from "node:test";
import { createSavedJson } from "../src/core/saved-json.js";
import { tidyTyped } from "../src/game/answer-analysis.js";
import { createDailyProgress } from "../src/game/daily-progress.js";
import { createWeakCardTracker } from "../src/game/weak-cards.js";
import { createWordMemory, uniqueWords } from "../src/game/word-memory.js";
import { normalizeAnswer } from "../shared/card-schema.js";

function memory(initial = {}) {
  const data = new Map(Object.entries(initial));
  return { getItem: (key) => data.get(key) ?? null, setItem: (key, value) => data.set(key, String(value)) };
}
const card = (n, topic = "food") => ({ de: `de${n}`, en: `en${n}`, hr: `hr${n}`, topic, subcategory: "Nomen", scope: "all" });
const now = () => new Date(2026, 11, 25, 12);

test("saved values are read again only when something else changed them", () => {
  const storage = memory();
  const one = createSavedJson("k", storage);
  const two = createSavedJson("k", storage);
  assert.equal(one.read(), null);
  one.write({ n: 1 });
  assert.equal(one.read(), undefined);
  assert.deepEqual(two.read(), { n: 1 });
  storage.setItem("k", "{broken");
  assert.equal(one.read(), undefined);
});

test("two open tabs add up instead of overwriting each other", () => {
  const storage = memory();
  const [one, two] = [1, 2].map(() => createWordMemory({ storage, now }));
  one.record(card(1), "de", "right");
  two.record(card(2), "de", "right");
  one.record(card(3), "de", "right");
  const later = createWordMemory({ storage, now });
  for (const n of [1, 2, 3]) assert.equal(later.levelOf(card(n), "de"), 1, `word ${n} is still known`);
});

test("blocked storage keeps the progress of this visit", () => {
  const storage = { getItem() { throw new Error("blocked"); }, setItem() { throw new Error("blocked"); } };
  const words = createWordMemory({ storage, now });
  words.record(card(1), "de", "right");
  assert.equal(words.levelOf(card(1), "de"), 1);
  assert.doesNotThrow(() => createDailyProgress({ storage, now }).snapshot());
});

test("a word learned while the clock was years ahead comes back", () => {
  const storage = memory();
  createWordMemory({ storage, now: () => new Date(2031, 0, 1) }).record(card(1), "de", "right");
  const today = createWordMemory({ storage, now });
  assert.equal(today.isDue(card(1), "de"), false);
  today.record(card(2), "de", "right");
  assert.equal(createWordMemory({ storage, now: () => new Date(2027, 2, 1) }).isDue(card(1), "de"), true);
});

test("a word listed under two topics counts once", () => {
  assert.equal(uniqueWords([card(1), card(1, "work"), card(2)], "de").length, 2);
});

test("what a phone keyboard adds is not a mistake", () => {
  assert.equal(tidyTyped("das Brot", "das Brot "), "das Brot");
  assert.equal(tidyTyped("das Brot", " das"), "das");
  assert.equal(tidyTyped("das Brot", "das "), "das ");
  assert.equal(tidyTyped("das Brot", "das  Br"), "das Br");
  assert.equal(tidyTyped("don't", "don\u2019t"), "don't");
  assert.equal(tidyTyped("schön", "scho\u0308n"), "schön");
  assert.equal(tidyTyped("das Brot", "das Bort "), "das Bort ");
  assert.equal(normalizeAnswer("don\u2019t"), normalizeAnswer("don't"));
});

test("files without a version in their address come from the network first", async () => {
  const source = await fs.readFile(new URL("../sw.js", import.meta.url), "utf8");
  const run = async (url, fetchImpl) => {
    const handlers = {};
    const cached = { url, from: "cache" };
    vm.runInNewContext(source, {
      URL, console, fetch: fetchImpl,
      caches: { match: async () => cached, open: async () => ({ match: async () => cached, put: async () => {} }), keys: async () => [] },
      self: { location: { origin: "https://germancro.live" }, clients: { claim() {} }, skipWaiting() {}, addEventListener: (type, fn) => { handlers[type] = fn; } },
    });
    let response;
    handlers.fetch({ request: { method: "GET", mode: "cors", url }, respondWith: (value) => { response = value; }, waitUntil: (value) => { Promise.resolve(value).catch(() => {}); } });
    return (await response).from;
  };
  const online = async () => ({ ok: true, from: "network", clone() { return this; } });
  const offline = async () => { throw new Error("offline"); };
  assert.equal(await run("https://germancro.live/src/a.js", online), "network");
  assert.equal(await run("https://germancro.live/src/a.js", offline), "cache");
  assert.equal(await run("https://germancro.live/src/a.js?v=1", online), "cache");
  assert.equal(await run("https://germancro.live/static/app-ABC.js", online), "cache");
  assert.equal(await run("https://germancro.live/cards.json?v=1", online), "network", "corrected words arrive");
  assert.equal(await run("https://germancro.live/cards.json?v=1", offline), "cache");
});

test("what the page has read is still kept for offline, also from the first visit", async () => {
  const source = await fs.readFile(new URL("../sw.js", import.meta.url), "utf8");
  const handlers = {};
  const kept = new Map();
  const cache = { match: async (key) => kept.get(key), put: async (key, response) => kept.set(key.url ?? key, response), add: async (key) => kept.set(key, "added") };
  vm.runInNewContext(source, {
    URL, console, fetch: async (request) => new Response(request.url),
    caches: { match: async () => undefined, open: async () => { await new Promise((resolve) => setTimeout(resolve, 5)); return cache; }, keys: async () => [] },
    self: { location: { origin: "https://germancro.live" }, clients: { claim() {} }, skipWaiting() {}, addEventListener: (type, fn) => { handlers[type] = fn; } },
  });
  for (const [mode, url, key] of [["cors", "https://germancro.live/static/app.js", "https://germancro.live/static/app.js"], ["navigate", "https://germancro.live/", "./"]]) {
    let shown;
    let saved;
    handlers.fetch({ request: { method: "GET", mode, url }, respondWith: (value) => { shown = value; }, waitUntil: (value) => { saved = value; } });
    assert.equal(await (await shown).text(), url); // The page reads it at once.
    await saved;
    assert.equal(await kept.get(key).text(), url);
  }
  let done;
  handlers.message({
    data: { type: "keep", urls: ["https://germancro.live/static/style.css", "https://germancro.live/cards.json?v=1", "https://germancro.live/cards.user.json?v=1", "https://germancro.live/api/capabilities", "https://de.wikipedia.org/static/x.js"] },
    waitUntil: (value) => { done = value; },
  });
  await done;
  assert.deepEqual([...kept.keys()].slice(2), ["https://germancro.live/static/style.css", "https://germancro.live/cards.json?v=1"]);
});

test("the site starts when the browser forbids saving", () => {
  const before = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
  Object.defineProperty(globalThis, "localStorage", { configurable: true, get() { throw new Error("blocked"); } });
  try {
    const weak = createWeakCardTracker();
    weak.recordMistake(card(1));
    assert.equal(weak.getScore(card(1)), 2);
  } finally {
    if (before) Object.defineProperty(globalThis, "localStorage", before);
    else delete globalThis.localStorage;
  }
});
