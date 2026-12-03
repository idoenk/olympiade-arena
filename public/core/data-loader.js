/**
 * Relative-path question bank loader and mission queue builder.
 * Works identically from public/index.html ("./") and public/games/<slug>/ ("../../").
 */

const memoryCache = new Map();

export function detectBasePath() {
  const path = window.location.pathname;
  return path.includes("/games/") ? "../../" : "./";
}

function normalizeAssetUrl(src, basePath) {
  if (!src) return src;
  if (src.startsWith("./")) {
    return `${basePath}${src.slice(2)}`;
  }
  return src;
}

function normalizeQuestion(q, basePath) {
  return {
    ...q,
    prompt: {
      ...q.prompt,
      media: q.prompt?.media
        ? { ...q.prompt.media, src: normalizeAssetUrl(q.prompt.media.src, basePath) }
        : null
    },
    options: (q.options || []).map((opt) => ({
      ...opt,
      media: opt.media ? { ...opt.media, src: normalizeAssetUrl(opt.media.src, basePath) } : null
    }))
  };
}

export async function loadCatalog(basePath = detectBasePath()) {
  const url = `${basePath}data/index.json`;
  if (memoryCache.has(url)) return memoryCache.get(url);
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Gagal memuat katalog soal (${res.status})`);
  const data = await res.json();
  memoryCache.set(url, data);
  return data;
}

export async function loadShard(subject, shardId, basePath = detectBasePath()) {
  const url = `${basePath}data/${subject}/${shardId}.json`;
  if (memoryCache.has(url)) return memoryCache.get(url);
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Gagal memuat paket soal ${subject}/${shardId} (${res.status})`);
  const raw = await res.json();
  const normalized = {
    ...raw,
    questions: (raw.questions || []).map((q) => normalizeQuestion(q, basePath))
  };
  memoryCache.set(url, normalized);
  return normalized;
}

/**
 * Load the optional pre-generated audio manifest mapping questionId -> clip paths.
 * Gracefully returns { entries: {} } when absent or offline so playback falls back to Web Speech API.
 */
export async function loadAudioManifest(basePath = detectBasePath()) {
  const url = `${basePath}assets/audio/manifest.json`;
  if (memoryCache.has(url)) return memoryCache.get(url);
  const pending = fetch(url)
    .then(async (res) => {
      if (!res.ok) {
        memoryCache.delete(url);
        return { entries: {} };
      }
      const data = await res.json();
      const normalized =
        data && typeof data === "object" && data.entries && typeof data.entries === "object"
          ? data
          : { entries: {} };
      memoryCache.set(url, normalized);
      return normalized;
    })
    .catch(() => {
      memoryCache.delete(url);
      return { entries: {} };
    });
  memoryCache.set(url, pending);
  return pending;
}

function shuffle(arr) {
  const copy = arr.slice();
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/**
 * Build a balanced mission queue prioritizing questions the child has missed
 * or not yet answered, while keeping variety fresh across replays.
 */
export function buildMissionQueue(questions, { count = 10, topic = "all", mastery = {} } = {}) {
  const filtered =
    topic && topic !== "all"
      ? questions.filter((q) => Array.isArray(q.topics) && q.topics.includes(topic))
      : questions.slice();

  const pool = filtered.length ? filtered : questions.slice();
  const unseenOrMissed = [];
  const mastered = [];

  for (const q of pool) {
    const m = mastery[q.id];
    if (!m || m.ok === 0 || m.miss > m.ok) unseenOrMissed.push(q);
    else mastered.push(q);
  }

  const ordered = [...shuffle(unseenOrMissed), ...shuffle(mastered)];
  const limit = count > 0 ? Math.min(count, ordered.length) : ordered.length;
  return ordered.slice(0, limit);
}

export function getQueryParams() {
  const params = new URLSearchParams(window.location.search);
  return {
    shard: params.get("shard") || "",
    mode: params.get("mode") || "",
    topic: params.get("topic") || "all"
  };
}

/**
 * Synchronize the ?shard= query parameter with browser History without
 * duplicating identical entries or losing unrelated query parameters.
 */
export function syncShardUrl(shardId, { replace = false } = {}) {
  const url = new URL(window.location.href);
  if (shardId) {
    url.searchParams.set("shard", shardId);
  } else {
    url.searchParams.delete("shard");
  }

  const nextRelative = `${url.pathname}${url.search}${url.hash}`;
  const currentRelative = `${window.location.pathname}${window.location.search}${window.location.hash}`;
  const state = { shard: shardId || null };

  if (replace || nextRelative === currentRelative) {
    window.history.replaceState(state, "", nextRelative);
  } else {
    window.history.pushState(state, "", nextRelative);
  }
}
