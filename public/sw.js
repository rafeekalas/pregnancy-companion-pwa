// Step 2: offline caching.
// Strategy: cache-first for the app shell (HTML/JS/CSS/icons), so the app
// opens instantly and works with no signal. Network is still used first
// for anything not in the shell list (safe default for future API calls).

const CACHE_NAME = "pregnancy-companion-v2";

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  event.waitUntil(
    self.clients.matchAll({ type: "window" }).then((clientsArr) => {
      const existing = clientsArr.find((c) => "focus" in c);
      if (existing) return existing.focus();
      return self.clients.openWindow("/");
    })
  );
});

// Vite hashes JS/CSS filenames on build, so we can't hardcode them here.
// Instead we cache the shell on first visit (runtime caching) rather than
// a fixed install-time list. This keeps Step 2 simple and reliable.
const SHELL_URLS = ["/", "/manifest.json", "/icons/icon-192.png", "/icons/icon-512.png"];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(SHELL_URLS))
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((names) =>
      Promise.all(
        names
          .filter((name) => name !== CACHE_NAME)
          .map((name) => caches.delete(name))
      )
    )
  );
  self.clients.claim();
});

self.addEventListener("fetch", (event) => {
  // Only handle GET requests, and only same-origin requests.
  if (event.request.method !== "GET") return;
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;

  event.respondWith(
    caches.match(event.request).then((cached) => {
      if (cached) return cached;

      return fetch(event.request)
        .then((response) => {
          // Cache a copy of anything successfully fetched (JS/CSS bundles,
          // fonts, etc.) so it's available offline next time.
          if (response && response.status === 200) {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
          }
          return response;
        })
        .catch(() => {
          // Offline and not cached: for navigations, fall back to the
          // cached shell page so the app still opens.
          if (event.request.mode === "navigate") {
            return caches.match("/");
          }
        });
    })
  );
});
