/**
 * Relative-path question bank loader and mission queue builder.
 * Works identically from public/index.html ("./") and public/games/<slug>/ ("../../").
 */

const memoryCache = new Map();

export function detectBasePath() {
  const path = window.location.pathname;
  if (path.includes("/games/")) return "../../";
  if (path.includes("/reward/") || path.endsWith("/reward")) return "../";
  return "./";
}

function normalizeAssetUrl(src, basePath) {
  if (typeof src !== "string" || !src.trim()) return "";
  const clean = src.trim();
  if (clean.startsWith("./")) {
    return `${basePath}${clean.slice(2)}`;
  }
  return clean;
}

function normalizeMedia(media, basePath) {
  if (!media || typeof media !== "object") return null;
  const src = normalizeAssetUrl(media.src, basePath);
  if (!src) return null;
  return {
    ...media,
    src,
    alt: typeof media.alt === "string" ? media.alt : ""
  };
}

function normalizeQuestion(q, basePath) {
  if (!q || typeof q !== "object") return null;
  const rawPrompt = q.prompt && typeof q.prompt === "object" ? q.prompt : {};
  const rawPassage =
    rawPrompt.passage && typeof rawPrompt.passage === "object" && typeof rawPrompt.passage.text === "string"
      ? rawPrompt.passage
      : null;
  const rawOptions = Array.isArray(q.options) ? q.options : [];
  const options = rawOptions
    .filter((opt) => opt && typeof opt === "object" && typeof opt.id === "string" && opt.id.trim())
    .map((opt) => ({
      ...opt,
      id: opt.id.trim(),
      text: opt.text != null ? String(opt.text) : "",
      media: normalizeMedia(opt.media, basePath)
    }));

  return {
    ...q,
    prompt: {
      ...rawPrompt,
      text: rawPrompt.text != null ? String(rawPrompt.text) : "",
      html: typeof rawPrompt.html === "string" ? rawPrompt.html : undefined,
      ttsText: typeof rawPrompt.ttsText === "string" ? rawPrompt.ttsText : undefined,
      passage: rawPassage,
      media: normalizeMedia(rawPrompt.media, basePath)
    },
    options,
    hint: typeof q.hint === "string" ? q.hint : "",
    explanation: typeof q.explanation === "string" ? q.explanation : ""
  };
}

export function isValidQuestion(q) {
  if (!q || typeof q !== "object" || !q.prompt) return false;
  const hasPromptContent = Boolean(
    q.prompt.text.trim() ||
    (typeof q.prompt.html === "string" && q.prompt.html.trim()) ||
    q.prompt.media?.src
  );
  if (!hasPromptContent) return false;

  if (q.type === "sequence") {
    return Boolean(
      q.sequence &&
      typeof q.sequence === "object" &&
      Array.isArray(q.sequence.tokens) &&
      q.sequence.tokens.length > 0 &&
      Array.isArray(q.sequence.bank) &&
      q.sequence.bank.length > 0
    );
  }

  if (q.type === "multi-select") {
    return Boolean(
      Array.isArray(q.options) &&
      q.options.length >= 2 &&
      Array.isArray(q.answerIds) &&
      q.answerIds.length > 0
    );
  }

  return Boolean(
    Array.isArray(q.options) &&
    q.options.length >= 2 &&
    typeof q.answerId === "string" &&
    q.options.some((opt) => opt.id === q.answerId)
  );
}

export async function loadCatalog(basePath = detectBasePath()) {
  const url = `${basePath}data/index.json`;
  if (memoryCache.has(url)) return memoryCache.get(url);
  const pending = fetch(url)
    .then(async (res) => {
      if (!res.ok) throw new Error(`Gagal memuat katalog soal (${res.status})`);
      const data = await res.json();
      if (!data || typeof data !== "object" || !Array.isArray(data.shards)) {
        throw new Error("Format katalog soal tidak valid.");
      }
      memoryCache.set(url, data);
      return data;
    })
    .catch((err) => {
      memoryCache.delete(url);
      throw err;
    });
  memoryCache.set(url, pending);
  return pending;
}

export async function loadShard(subject, shardId, basePath = detectBasePath()) {
  const url = `${basePath}data/${subject}/${shardId}.json`;
  if (memoryCache.has(url)) return memoryCache.get(url);
  const pending = fetch(url)
    .then(async (res) => {
      if (!res.ok) throw new Error(`Gagal memuat paket soal ${subject}/${shardId} (${res.status})`);
      const raw = await res.json();
      if (!raw || typeof raw !== "object") {
        throw new Error(`Format paket soal ${subject}/${shardId} tidak valid.`);
      }
      const rawQuestions = Array.isArray(raw.questions) ? raw.questions : [];
      const normalizedQuestions = rawQuestions
        .map((q) => normalizeQuestion(q, basePath))
        .filter(isValidQuestion);
      if (normalizedQuestions.length < rawQuestions.length) {
        console.warn(
          `[data-loader] Skipped ${rawQuestions.length - normalizedQuestions.length} malformed question(s) in ${subject}/${shardId}`
        );
      }
      const normalized = {
        ...raw,
        questions: normalizedQuestions
      };
      memoryCache.set(url, normalized);
      return normalized;
    })
    .catch((err) => {
      memoryCache.delete(url);
      throw err;
    });
  memoryCache.set(url, pending);
  return pending;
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

const VALID_CATEGORY_HASHES = new Set(["olympiad", "topic"]);

export function getQueryParams() {
  const params = new URLSearchParams(window.location.search);
  return {
    shard: params.get("shard") || "",
    mode: params.get("mode") || "",
    topic: params.get("topic") || "all"
  };
}

/**
 * Parse and validate the map category tab hash (#olympiad or #topic).
 * Returns null if absent or invalid.
 */
export function getCategoryHash() {
  const raw = window.location.hash.replace(/^#/, "").trim().toLowerCase();
  return VALID_CATEGORY_HASHES.has(raw) ? raw : null;
}

export function hasRawHash() {
  return Boolean(window.location.hash && window.location.hash !== "#");
}

/**
 * Synchronize the ?shard= query parameter (and optional hash) with browser History
 * without duplicating identical entries or losing unrelated query parameters.
 */
export function syncShardUrl(shardId, { replace = false, hash } = {}) {
  const url = new URL(window.location.href);
  if (shardId) {
    url.searchParams.set("shard", shardId);
  } else {
    url.searchParams.delete("shard");
  }

  if (hash === "" || hash === null) {
    url.hash = "";
  } else if (typeof hash === "string" && hash.trim()) {
    const cleanHash = hash.trim();
    url.hash = cleanHash.startsWith("#") ? cleanHash : `#${cleanHash}`;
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

/**
 * Synchronize only the URL hash (#olympiad / #topic or cleared "") on map screens.
 */
export function syncCategoryHash(category, { replace = true } = {}) {
  const url = new URL(window.location.href);
  url.searchParams.delete("shard");
  url.hash = category && VALID_CATEGORY_HASHES.has(category) ? `#${category}` : "";

  const nextRelative = `${url.pathname}${url.search}${url.hash}`;
  const currentRelative = `${window.location.pathname}${window.location.search}${window.location.hash}`;
  if (nextRelative === currentRelative) return;

  const state = { shard: null };
  if (replace) {
    window.history.replaceState(state, "", nextRelative);
  } else {
    window.history.pushState(state, "", nextRelative);
  }
}
