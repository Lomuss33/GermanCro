const CACHE_NAME = "germancro-shell-v40";
const APP_SHELL = [
  "./",
  "./index.html",
  "./manifest.webmanifest",
  "./logo.svg",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(APP_SHELL))
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((key) => key.startsWith("germancro-shell-") && key !== CACHE_NAME).map((key) => caches.delete(key)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname === "/cards.user.json" || url.pathname.startsWith("/api/")) return;

  if (request.mode === "navigate") {
    const networkResponse = fetch(request);
    event.respondWith(
      networkResponse.catch(() =>
        caches.match("./").then((cached) => cached || caches.match("./index.html"))
      )
    );
    event.waitUntil(
      networkResponse.then((response) => {
        if (!response.ok) return;
        return caches.open(CACHE_NAME).then((cache) => cache.put("./", response.clone()));
      }).catch((error) => console.warn("GerManCro page cache update failed", error))
    );
    return;
  }

  // Only an address that names its version may be answered from the cache
  // first. Anything else could be older than the page that asks for it.
  const isVersioned = url.searchParams.has("v") || /^\/(static|assets)\//.test(url.pathname);
  const fromNetwork = () => fetch(request).then((response) => ({ response, shouldCache: true }));
  const responseResult = isVersioned
    ? caches.match(request).then((cached) => (cached ? { response: cached, shouldCache: false } : fromNetwork()))
    : fromNetwork().catch((error) => caches.match(request).then((cached) => {
      if (cached) return { response: cached, shouldCache: false };
      throw error;
    }));
  event.respondWith(responseResult.then(({ response }) => response));
  event.waitUntil(
    responseResult.then(({ response, shouldCache }) => {
      if (!shouldCache || !response.ok) return;
      return caches.open(CACHE_NAME).then((cache) => cache.put(request, response.clone()));
    }).catch((error) => console.warn("GerManCro asset cache update failed", error))
  );
});
