/* Offline-first Service Worker for Olympiad Arena Single Hub PWA.
 * Uses relative URLs resolved against self.registration.scope so deployments
 * work identically on localhost and GitHub Pages subpaths.
 */
const CACHE_NAME = "olympiad-arena-v20";
const DATA_CACHE = "olympiad-arena-data-v10";

const SHELL_ASSETS = [
  "./",
  "./index.html",
  "./manifest.webmanifest",
  "./core/styles.css",
  "./core/audio-engine.js",
  "./core/data-loader.js",
  "./core/progress-store.js",
  "./core/quiz-engine.js",
  "./games/math-rocket/",
  "./games/math-rocket/index.html",
  "./games/math-rocket/game.js",
  "./games/science-lab/",
  "./games/science-lab/index.html",
  "./games/science-lab/game.js",
  "./games/english-quest/",
  "./games/english-quest/index.html",
  "./games/english-quest/game.js",
  "./assets/icons/icon-192.png",
  "./assets/icons/icon-512.png",
  "./assets/icons/apple-touch-icon-180.png"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(SHELL_ASSETS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key !== CACHE_NAME && key !== DATA_CACHE)
            .map((key) => caches.delete(key))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // Stale-while-revalidate for JSON question bank shards & catalog
  if (url.pathname.includes("/data/") && url.pathname.endsWith(".json")) {
    event.respondWith(
      caches.open(DATA_CACHE).then(async (cache) => {
        const cached = await cache.match(request);
        const networkPromise = fetch(request)
          .then((response) => {
            if (response && response.ok) {
              cache.put(request, response.clone());
            }
            return response;
          })
          .catch(() => null);
        return cached || (await networkPromise) || new Response("{}", { status: 503 });
      })
    );
    return;
  }

  // Cache-first for app shell, scripts, icons, and WebP diagrams
  event.respondWith(
    caches.match(request, { ignoreSearch: true }).then(async (cached) => {
      if (cached) return cached;
      try {
        const response = await fetch(request);
        if (response && response.ok) {
          const targetCache = url.pathname.includes("/assets/diagrams/") ? DATA_CACHE : CACHE_NAME;
          const cache = await caches.open(targetCache);
          cache.put(request, response.clone());
        }
        return response;
      } catch (err) {
        // Fallback to hub shell on offline navigation
        if (request.mode === "navigate") {
          return caches.match("./index.html");
        }
        throw err;
      }
    })
  );
});
