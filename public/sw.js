/* Offline-first Service Worker for Olympiad Arena Single Hub PWA.
 * Uses relative URLs resolved against self.registration.scope so deployments
 * work identically on localhost and GitHub Pages subpaths.
 *
 * SHELL_VERSION and DATA_VERSION are stamped automatically during CI builds
 * by scripts/stamp_sw.py; local dev keeps the "dev" defaults cleanly.
 */
const SHELL_VERSION = "dev";
const DATA_VERSION = "dev";
const MEDIA_VERSION = "v1";

const SHELL_CACHE = `oa-shell-${SHELL_VERSION}`;
const DATA_CACHE = `oa-data-${DATA_VERSION}`;
const MEDIA_CACHE = `oa-diagrams-${MEDIA_VERSION}`;

/**
 * TEMPORARY LEGACY MIGRATION ESCAPE (@deprecated - safe to remove in future):
 * Clients cached under legacy "olympiad-arena-*" keys (<= v23, pre-2f3221e)
 * lack core/pwa-updater.js and can never send SKIP_WAITING. Calling
 * skipWaiting() once when a legacy cache is detected frees stuck mobile/iPad
 * clients without requiring force-close or hard reload. Remove this constant
 * and the `hasLegacyCache` check in `install` once legacy clients have migrated.
 */
const LEGACY_CACHE_PREFIX = "olympiad-arena-";

const SHELL_ASSETS = [
  "./",
  "./index.html",
  "./manifest.webmanifest",
  "./core/styles.css",
  "./core/audio-engine.js",
  "./core/audio-menu.js",
  "./core/data-loader.js",
  "./core/explorer-speech.js",
  "./core/progress-store.js",
  "./core/pwa-updater.js",
  "./core/quiz-engine.js",
  "./core/result-dialog.js",
  "./core/settings-dialog.js",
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

const DATA_PRECACHE_ASSETS = [
  "./data/index.json"
];

async function precacheMissing(cacheName, assets) {
  const cache = await caches.open(cacheName);
  const missing = [];
  for (const asset of assets) {
    const existing = await cache.match(asset);
    if (!existing) {
      missing.push(asset);
    }
  }
  if (!missing.length) return;

  await Promise.all(
    missing.map(async (asset) => {
      const response = await fetch(new Request(asset, { cache: "reload" }));
      if (!response.ok) {
        throw new Error(`Precache failed for ${asset} (${response.status})`);
      }
      await cache.put(asset, response);
    })
  );
}

self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const existingKeys = await caches.keys();
      const hasLegacyCache = existingKeys.some((key) =>
        key.startsWith(LEGACY_CACHE_PREFIX)
      );
      await Promise.all([
        precacheMissing(SHELL_CACHE, SHELL_ASSETS),
        precacheMissing(DATA_CACHE, DATA_PRECACHE_ASSETS)
      ]);
      // Temporary legacy migration escape: auto-activate only when migrating
      // from pre-updater caches so modern oa-shell-* clients keep waiting toast.
      if (hasLegacyCache) {
        await self.skipWaiting();
      }
    })()
  );
});

self.addEventListener("activate", (event) => {
  const activeCaches = new Set([SHELL_CACHE, DATA_CACHE, MEDIA_CACHE]);
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => !activeCaches.has(key))
            .map((key) => caches.delete(key))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener("message", (event) => {
  const type = event.data && event.data.type;
  if (type === "SKIP_WAITING") {
    self.skipWaiting();
    return;
  }
  if (type === "GET_VERSION" && event.ports && event.ports[0]) {
    event.ports[0].postMessage({
      shell: SHELL_VERSION,
      data: DATA_VERSION,
      media: MEDIA_VERSION
    });
  }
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
        const networkPromise = fetch(request.url, {
          cache: "no-cache",
          credentials: "same-origin"
        })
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

  // Stable cache-first tier for compressed WebP question diagrams
  if (url.pathname.includes("/assets/diagrams/")) {
    event.respondWith(
      caches.open(MEDIA_CACHE).then(async (cache) => {
        const cached = await cache.match(request, { ignoreSearch: true });
        if (cached) return cached;
        const response = await fetch(request);
        if (response && response.ok) {
          cache.put(request, response.clone());
        }
        return response;
      })
    );
    return;
  }

  // Scoped cache-first for app shell, scripts, and PWA icons (atomic per SHELL_CACHE)
  event.respondWith(
    caches.open(SHELL_CACHE).then(async (cache) => {
      const cached = await cache.match(request, { ignoreSearch: true });
      if (cached) return cached;
      try {
        const response = await fetch(request);
        if (response && response.ok) {
          cache.put(request, response.clone());
        }
        return response;
      } catch (err) {
        if (request.mode === "navigate") {
          const fallback = await cache.match("./index.html");
          if (fallback) return fallback;
        }
        throw err;
      }
    })
  );
});
