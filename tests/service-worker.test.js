import assert from "node:assert/strict";
import fs from "node:fs/promises";
import vm from "node:vm";
import test from "node:test";

const source = await fs.readFile(new URL("../sw.js", import.meta.url), "utf8");

function createServiceWorker(fetchImpl) {
  const handlers = new Map();
  const entries = new Map();
  const keyOf = (request) => typeof request === "string" ? request : request.url;
  const cache = {
    addAll: async (requests) => {
      for (const request of requests) entries.set(keyOf(request), { url: keyOf(request) });
    },
    match: async (request) => entries.get(keyOf(request)),
    put: async (request, response) => entries.set(keyOf(request), response),
  };
  const caches = {
    open: async () => cache,
    keys: async () => ["unrelated-cache", "germancro-shell-old"],
    delete: async (key) => key === "germancro-shell-old",
    match: async (request) => cache.match(request),
  };
  const self = {
    location: { origin: "https://germancro.live" },
    clients: { claim: async () => {} },
    addEventListener: (type, handler) => handlers.set(type, handler),
    skipWaiting: () => {},
  };

  vm.runInNewContext(source, { self, caches, fetch: fetchImpl, URL, console });

  function dispatchFetch(request) {
    const lifetime = [];
    let response;
    handlers.get("fetch")({
      request,
      respondWith: (promise) => { response = Promise.resolve(promise); },
      waitUntil: (promise) => lifetime.push(Promise.resolve(promise)),
    });
    return { response, finished: Promise.all(lifetime) };
  }

  return { dispatchFetch, entries };
}

test("service worker caches successful same-origin assets after one network request", async () => {
  let fetchCount = 0;
  const { dispatchFetch, entries } = createServiceWorker(async (request) => {
    fetchCount += 1;
    return { ok: true, url: request.url, clone() { return this; } };
  });
  const request = { method: "GET", mode: "cors", url: "https://germancro.live/assets/app.js" };

  const first = dispatchFetch(request);
  assert.equal((await first.response).url, request.url);
  await first.finished;
  const second = dispatchFetch(request);

  assert.equal((await second.response).url, request.url);
  await second.finished;
  assert.equal(fetchCount, 1);
  assert.ok(entries.has(request.url));
});

test("service worker leaves API and cross-origin requests to the browser", () => {
  let fetchCount = 0;
  const { dispatchFetch } = createServiceWorker(async () => {
    fetchCount += 1;
    throw new Error("Should not fetch excluded requests");
  });

  for (const url of ["https://germancro.live/api/capabilities", "https://flagcdn.com/de.svg"]) {
    const result = dispatchFetch({ method: "GET", mode: "cors", url });
    assert.equal(result.response, undefined);
  }
  assert.equal(fetchCount, 0);
});

test("only the start page itself is kept as the page shown without a connection", async () => {
  const { dispatchFetch, entries } = createServiceWorker(async (request) => (
    { ok: true, url: request.url, clone() { return this; } }
  ));
  const open = async (url) => {
    const visit = dispatchFetch({ method: "GET", mode: "navigate", url });
    await visit.response;
    await visit.finished;
  };
  await open("https://germancro.live/");
  await open("https://germancro.live/sitemap.xml");
  await open("https://germancro.live/assets/icons/icon-512.png");
  assert.equal(entries.get("./").url, "https://germancro.live/");
});
