const CACHE_NAME = "germancro-shell-v10";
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

  const responseResult = caches.match(request).then((cached) => {
    if (cached) return { response: cached, shouldCache: false };
    return fetch(request).then((response) => ({ response, shouldCache: true }));
  });
  event.respondWith(responseResult.then(({ response }) => response));
  event.waitUntil(
    responseResult.then(({ response, shouldCache }) => {
      if (!shouldCache || !response.ok) return;
      return caches.open(CACHE_NAME).then((cache) => cache.put(request, response.clone()));
    }).catch((error) => console.warn("GerManCro asset cache update failed", error))
  );
});
