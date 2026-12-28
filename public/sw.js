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
const AUDIO_VERSION = "v1";
const REWARD_3D_VERSION = "v1";
const IS_DEV_SHELL = SHELL_VERSION === "dev";

const SHELL_CACHE = `oa-shell-${SHELL_VERSION}`;
const DATA_CACHE = `oa-data-${DATA_VERSION}`;
const MEDIA_CACHE = `oa-diagrams-${MEDIA_VERSION}`;
const AUDIO_CACHE = `oa-audio-${AUDIO_VERSION}`;
const REWARD_3D_CACHE = `oa-3d-assets-${REWARD_3D_VERSION}`;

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
  "./core/confirm-dialog.js",
  "./core/data-loader.js",
  "./core/explorer-speech.js",
  "./core/map-filters.js",
  "./core/parent-gate.js",
  "./core/player-report-dialog.js",
  "./core/progress-store.js",
  "./core/pwa-updater.js",
  "./core/quiz-engine.js",
  "./core/result-dialog.js",
  "./core/scratchpad.js",
  "./core/settings-dialog.js",
  "./core/story-store.js",
  "./vendor/three/three.core.min.js",
  "./vendor/three/three.module.min.js",
  "./vendor/three/addons/loaders/RGBELoader.js",
  "./vendor/three/addons/objects/Reflector.js",
  "./vendor/three/addons/postprocessing/EffectComposer.js",
  "./vendor/three/addons/postprocessing/MaskPass.js",
  "./vendor/three/addons/postprocessing/OutputPass.js",
  "./vendor/three/addons/postprocessing/Pass.js",
  "./vendor/three/addons/postprocessing/RenderPass.js",
  "./vendor/three/addons/postprocessing/ShaderPass.js",
  "./vendor/three/addons/postprocessing/UnrealBloomPass.js",
  "./vendor/three/addons/shaders/CopyShader.js",
  "./vendor/three/addons/shaders/LuminosityHighPassShader.js",
  "./vendor/three/addons/shaders/OutputShader.js",
  "./reward/",
  "./reward/index.html",
  "./reward/reward.js",
  "./reward/garage-race.js",
  "./reward/car/catalog.js",
  "./reward/car/car-audio.js",
  "./reward/car/graphics-quality.js",
  "./reward/car/pbr-assets.js",
  "./reward/car/post-pipeline.js",
  "./reward/car/scene-kit.js",
  "./reward/car/car-models.js",
  "./reward/car/garage-room.js",
  "./reward/race/race-props.js",
  "./reward/race/race-world.js",
  "./reward/rescue-hub.js",
  "./reward/rescue/rescue-config.js",
  "./reward/rescue/rescue-audio.js",
  "./reward/rescue/rescue-camera.js",
  "./reward/rescue/rescue-world.js",
  "./reward/rescue/rescue-traffic.js",
  "./reward/rescue/rescue-extinguish.js",
  "./reward/story-studio.js",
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
  "./assets/icons/icon-maskable-512.png",
  "./assets/icons/apple-touch-icon-180.png",
  "./assets/audio/car/engine-loop.mp3",
  "./assets/audio/car/boost-roar.mp3",
  "./assets/audio/car/garage-rev.mp3",
  "./assets/audio/car/horn-car.mp3",
  "./assets/audio/car/horn-truck.mp3",
  "./assets/audio/car/horn-service.mp3",
  "./assets/audio/car/crash.mp3"
];

const DATA_PRECACHE_ASSETS = [
  "./data/index.json",
  "./assets/audio/manifest.json"
];

async function buildRangeResponse(fullResponse, rangeHeader) {
  const buf = await fullResponse.arrayBuffer();
  const total = buf.byteLength;
  const match = /^bytes=(\d*)-(\d*)$/i.exec(rangeHeader.trim());
  if (!match) {
    return new Response(buf, {
      status: 200,
      headers: {
        "Content-Type": fullResponse.headers.get("Content-Type") || "audio/mpeg",
        "Content-Length": String(total),
        "Accept-Ranges": "bytes"
      }
    });
  }

  let start = match[1] === "" ? 0 : Number.parseInt(match[1], 10);
  let end = match[2] === "" ? total - 1 : Number.parseInt(match[2], 10);
  if (match[1] === "" && match[2] !== "") {
    const suffixLen = Number.parseInt(match[2], 10);
    start = Math.max(0, total - suffixLen);
    end = total - 1;
  }

  if (!Number.isFinite(start) || !Number.isFinite(end) || start >= total || start > end) {
    return new Response(null, {
      status: 416,
      headers: { "Content-Range": `bytes */${total}` }
    });
  }

  end = Math.min(end, total - 1);
  const slice = buf.slice(start, end + 1);
  return new Response(slice, {
    status: 206,
    statusText: "Partial Content",
    headers: {
      "Content-Type": fullResponse.headers.get("Content-Type") || "audio/mpeg",
      "Content-Range": `bytes ${start}-${end}/${total}`,
      "Content-Length": String(slice.byteLength),
      "Accept-Ranges": "bytes"
    }
  });
}

async function serveCachedAudio(request) {
  const cache = await caches.open(AUDIO_CACHE);
  const cacheKey = new Request(request.url, { method: "GET" });
  let fullResponse = await cache.match(cacheKey, { ignoreSearch: true });
  if (!fullResponse) {
    let networkResponse;
    try {
      networkResponse = await fetch(request.url, { credentials: "same-origin" });
    } catch {
      return new Response("", { status: 503, statusText: "Offline" });
    }
    if (!networkResponse || !networkResponse.ok) {
      return networkResponse || new Response("", { status: 503, statusText: "Offline" });
    }
    if (networkResponse.status === 200) {
      await cache.put(cacheKey, networkResponse.clone());
    }
    fullResponse = networkResponse;
  }
  const rangeHeader = request.headers.get("range");
  if (rangeHeader) {
    return buildRangeResponse(fullResponse.clone(), rangeHeader);
  }
  return fullResponse;
}

async function precacheMissing(cacheName, assets, { forceRefresh = false } = {}) {
  const cache = await caches.open(cacheName);
  const targets = [];
  if (forceRefresh) {
    targets.push(...assets);
  } else {
    for (const asset of assets) {
      const existing = await cache.match(asset);
      if (!existing) {
        targets.push(asset);
      }
    }
  }
  if (!targets.length) return;

  await Promise.all(
    targets.map(async (asset) => {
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
        precacheMissing(SHELL_CACHE, SHELL_ASSETS, { forceRefresh: IS_DEV_SHELL }),
        precacheMissing(DATA_CACHE, DATA_PRECACHE_ASSETS)
      ]);
      // Temporary legacy migration escape: auto-activate only when migrating
      // from pre-updater caches so modern oa-shell-* clients keep waiting toast.
      // In local dev ("dev"), activate updates immediately to avoid stale module skew.
      if (hasLegacyCache || (IS_DEV_SHELL && self.registration.active)) {
        await self.skipWaiting();
      }
    })()
  );
});

self.addEventListener("activate", (event) => {
  const activeCaches = new Set([SHELL_CACHE, DATA_CACHE, MEDIA_CACHE, AUDIO_CACHE, REWARD_3D_CACHE]);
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
      media: MEDIA_VERSION,
      audio: AUDIO_VERSION,
      reward3d: REWARD_3D_VERSION
    });
  }
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // Stale-while-revalidate for JSON question bank shards, catalog, and audio manifest
  if (
    (url.pathname.includes("/data/") && url.pathname.endsWith(".json")) ||
    url.pathname.endsWith("/assets/audio/manifest.json")
  ) {
    event.respondWith(
      caches.open(DATA_CACHE).then(async (cache) => {
        const cached = await cache.match(request, { ignoreSearch: true });
        const networkPromise = fetch(request.url, {
          cache: "no-cache",
          credentials: "same-origin"
        })
          .then((response) => {
            if (response && response.ok && response.status === 200) {
              cache.put(request, response.clone());
            }
            return response;
          })
          .catch(() => null);
        event.waitUntil(networkPromise);
        return cached || (await networkPromise) || new Response("{}", { status: 503 });
      })
    );
    return;
  }

  // Immutable Range-safe cache-first tier for pre-generated MP3 speech clips
  if (url.pathname.includes("/assets/audio/clips/")) {
    event.respondWith(serveCachedAudio(request));
    return;
  }

  // Lazy on-demand cache-first tier for 3D Reward Hub PBR photo textures & HDRI environments
  if (
    url.pathname.includes("/assets/textures/") ||
    url.pathname.includes("/assets/hdri/")
  ) {
    event.respondWith(
      caches.open(REWARD_3D_CACHE).then(async (cache) => {
        const cached = await cache.match(request, { ignoreSearch: true });
        if (cached) return cached;
        try {
          const response = await fetch(request, { credentials: "same-origin" });
          if (response && response.ok && response.status === 200) {
            event.waitUntil(cache.put(request, response.clone()));
          }
          return response;
        } catch {
          return new Response("", { status: 503, statusText: "Offline" });
        }
      })
    );
    return;
  }

  // Vector SVG diagrams use stale-while-revalidate in DATA_CACHE so visual revisions refresh cleanly
  // while keeping compressed WebP diagrams in cache-first MEDIA_CACHE.
  if (url.pathname.includes("/assets/diagrams/")) {
    if (url.pathname.endsWith(".svg")) {
      event.respondWith(
        caches.open(DATA_CACHE).then(async (cache) => {
          const cached = await cache.match(request, { ignoreSearch: true });
          const networkPromise = fetch(request.url, {
            cache: "no-cache",
            credentials: "same-origin"
          })
            .then((response) => {
              if (response && response.ok && response.status === 200) {
                cache.put(request, response.clone());
              }
              return response;
            })
            .catch(() => null);
          event.waitUntil(networkPromise);
          return cached || (await networkPromise) || new Response("", { status: 503 });
        })
      );
      return;
    }

    event.respondWith(
      caches.open(MEDIA_CACHE).then(async (cache) => {
        const cached = await cache.match(request, { ignoreSearch: true });
        if (cached) return cached;
        const response = await fetch(request);
        if (response && response.ok && response.status === 200) {
          event.waitUntil(cache.put(request, response.clone()));
        }
        return response;
      })
    );
    return;
  }

  // In local dev ("dev"), use network-first with cache fallback so edited modules never skew.
  if (IS_DEV_SHELL) {
    event.respondWith(
      caches.open(SHELL_CACHE).then(async (cache) => {
        try {
          const response = await fetch(request, { cache: "no-cache" });
          if (response && response.ok && response.status === 200) {
            event.waitUntil(cache.put(request, response.clone()));
          }
          return response;
        } catch (err) {
          const cached = await cache.match(request, { ignoreSearch: true });
          if (cached) return cached;
          if (request.mode === "navigate") {
            const fallback = await cache.match("./index.html");
            if (fallback) return fallback;
          }
          throw err;
        }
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
        if (response && response.ok && response.status === 200) {
          event.waitUntil(cache.put(request, response.clone()));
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
