const CACHE_NAME = "germancro-shell-v44";
const APP_SHELL = [
  "./",
  "./index.html",
  "./manifest.webmanifest",
  "./assets/icons/icon-96.png",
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
  if (isPersonal(url)) return;

  if (request.mode === "navigate") {
    const networkResponse = fetch(request).then(withCopy);
    event.respondWith(
      networkResponse.then(({ response }) => response, () =>
        caches.match("./").then((cached) => cached || caches.match("./index.html"))
      )
    );
    event.waitUntil(
      networkResponse.then(({ copy }) => (isStartPage(url) ? save("./", copy) : undefined))
        .catch((error) => console.warn("GerManCro page cache update failed", error))
    );
    return;
  }

  // Only an address that names its version may be answered from the cache
  // first. Anything else could be older than the page that asks for it.
  const fromNetwork = () => fetch(request).then(withCopy);
  const responseResult = isVersioned(url)
    ? caches.match(request).then((cached) => (cached ? { response: cached } : fromNetwork()))
    : fromNetwork().catch((error) => caches.match(request).then((cached) => {
      if (cached) return { response: cached };
      throw error;
    }));
  event.respondWith(responseResult.then(({ response }) => response));
  event.waitUntil(
    responseResult.then(({ copy }) => save(request, copy))
      .catch((error) => console.warn("GerManCro asset cache update failed", error))
  );
});

// The first visit loads its files before this worker is there. The page names
// them afterwards, so that the site opens without a connection from then on.
self.addEventListener("message", (event) => {
  if (event.data?.type !== "keep" || !Array.isArray(event.data.urls)) return;
  const urls = event.data.urls.filter((address) => {
    const url = new URL(address);
    return url.origin === self.location.origin && !isPersonal(url) && (isVersioned(url) || isData(url));
  });
  event.waitUntil(caches.open(CACHE_NAME).then((cache) => Promise.all(urls.map(async (url) => {
    if (!(await cache.match(url))) await cache.add(url).catch(() => {});
  }))));
});

// An image or the sitemap opened on its own must not become the start page.
function isStartPage(url) {
  return /\/(index\.html)?$/.test(url.pathname);
}

function isPersonal(url) {
  return url.pathname === "/cards.user.json" || url.pathname.startsWith("/api/");
}

// Words, texts and facts are corrected more often than their address changes.
function isData(url) {
  return url.pathname.endsWith(".json");
}

function isVersioned(url) {
  return !isData(url) && (url.searchParams.has("v") || /^\/(static|assets)\//.test(url.pathname));
}

// The copy has to be made at once: as soon as the page reads the response it
// can no longer be copied, and nothing would be kept for offline.
function withCopy(response) {
  return { response, copy: response.ok ? response.clone() : null };
}

function save(key, copy) {
  return copy ? caches.open(CACHE_NAME).then((cache) => cache.put(key, copy)) : undefined;
}
