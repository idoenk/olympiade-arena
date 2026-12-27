/**
 * Unified localStorage profile, progress, mastery, and settings store
 * shared across the Olympiad Arena Hub and all subject games.
 */

const STORAGE_KEY = "olympiadArenaV1";
export const AVATARS = ["🚀", "🧪", "🦉", "🦁", "🐼", "🦊", "🌟", "🤖"];
export const TIMER_MODES = ["off", "auto", "fixed"];
export const GAME_MODES = ["instant", "exam"];
export const MAX_SESSIONS_PER_SHARD = 5;
export const MAX_SESSIONS_PER_PLAYER = 40;
const MAX_WRONG_INPUTS_PER_ITEM = 5;

export const DEFAULT_CAR_UNLOCKS = {
  bodies: ["racer"],
  colors: ["#e53935", "#1e6fe8"],
  wheels: ["standard"],
  accessories: ["none"],
  biomes: ["jungle"]
};

export const DEFAULT_CAR_CONFIG = {
  body: "racer",
  primaryColor: "#e53935",
  accentColor: "#ffd23f",
  wheelStyle: "standard",
  accessory: "none",
  biome: "jungle",
  weatherEnabled: true
};

export const DEFAULT_QUIZ_SETTINGS = {
  gameMode: "instant",
  mute: false,
  speedIdx: 0,
  maxHearts: 4,
  showHint: true,
  autoSpeak: true,
  questionsPerSession: 10,
  timerMode: "off",
  timerPerQuestionSec: 30,
  timerSessionMin: 10,
  rewardEnabled: true,
  ticketMinutesPerSession: 3,
  dailyQuotaMinutes: 15,
  minQuestionsForTicket: 5,
  minAccuracyForTicket: 50,
  parentPinHash: ""
};

const ID_NUMBER_FORMATTER =
  typeof Intl !== "undefined" && typeof Intl.NumberFormat === "function"
    ? new Intl.NumberFormat("id-ID")
    : null;

export function formatNumber(value) {
  const num = Number(value) || 0;
  if (ID_NUMBER_FORMATTER) {
    try {
      return ID_NUMBER_FORMATTER.format(num);
    } catch {
      return String(num);
    }
  }
  return String(num);
}

export function getLocalDateKey(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export async function hashParentPin(pin) {
  const clean = String(pin ?? "").trim();
  if (!clean) return "";
  const salted = `oa-parent-pin-v1:${clean}`;
  if (typeof crypto !== "undefined" && crypto.subtle && typeof TextEncoder !== "undefined") {
    try {
      const bytes = new TextEncoder().encode(salted);
      const digest = await crypto.subtle.digest("SHA-256", bytes);
      const hex = Array.from(new Uint8Array(digest))
        .map((b) => b.toString(16).padStart(2, "0"))
        .join("");
      return `sha256:${hex}`;
    } catch {
      // Fall through to deterministic fallback hash
    }
  }
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  for (let i = 0; i < salted.length; i++) {
    const ch = salted.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 0x01000193) >>> 0;
    h2 = Math.imul(h2 ^ (ch + i), 0x85ebca6b) >>> 0;
  }
  return `fb:${h1.toString(16).padStart(8, "0")}${h2.toString(16).padStart(8, "0")}`;
}

function clampInt(value, min, max, fallback) {
  const num = Number.parseInt(value, 10);
  if (!Number.isFinite(num)) return fallback;
  return Math.min(max, Math.max(min, num));
}

function isPlainObject(value) {
  return Boolean(value && typeof value === "object" && !Array.isArray(value));
}

function sanitizeScoreMap(raw, maxVal = Number.MAX_SAFE_INTEGER) {
  const out = {};
  if (!isPlainObject(raw)) return out;
  for (const [key, val] of Object.entries(raw)) {
    if (!key || typeof key !== "string") continue;
    const num = Number(val);
    if (!Number.isFinite(num)) continue;
    out[key] = Math.min(maxVal, Math.max(0, Math.round(num)));
  }
  return out;
}

function sanitizeMastery(raw) {
  const out = {};
  if (!isPlainObject(raw)) return out;
  for (const [key, val] of Object.entries(raw)) {
    if (!key || typeof key !== "string" || !isPlainObject(val)) continue;
    out[key] = {
      ok: clampInt(val.ok, 0, Number.MAX_SAFE_INTEGER, 0),
      miss: clampInt(val.miss, 0, Number.MAX_SAFE_INTEGER, 0)
    };
  }
  return out;
}

function sanitizeWrongInputs(raw) {
  if (!Array.isArray(raw) || raw.length === 0) return [];
  const cleaned = [];
  for (const entry of raw) {
    if (typeof entry === "string") {
      const trimmed = entry.trim().slice(0, 32);
      if (trimmed) cleaned.push(trimmed);
    } else if (Array.isArray(entry)) {
      const tokens = entry
        .map((tok) => (typeof tok === "string" ? tok.trim().slice(0, 64) : ""))
        .filter(Boolean)
        .slice(0, 30);
      if (tokens.length > 0) cleaned.push(tokens);
    }
  }
  if (cleaned.length > MAX_WRONG_INPUTS_PER_ITEM) {
    return cleaned.slice(cleaned.length - MAX_WRONG_INPUTS_PER_ITEM);
  }
  return cleaned;
}

function sanitizeSessionItem(raw) {
  if (!isPlainObject(raw)) return null;
  const rawQ = typeof raw.q === "string" ? raw.q : typeof raw.id === "string" ? raw.id : "";
  const q = rawQ.trim();
  if (!q) return null;

  const ok = raw.ok !== undefined ? Boolean(raw.ok) : Boolean(raw.correct);
  const rawAtt = raw.att !== undefined ? raw.att : raw.attempts;
  let fallbackAtt = 1;
  if (rawAtt === undefined && Number.isFinite(Number(raw.wrongAttempts))) {
    const wrongCount = Math.max(0, Math.round(Number(raw.wrongAttempts)));
    fallbackAtt = ok ? wrongCount + 1 : Math.max(1, wrongCount);
  }
  const att = clampInt(rawAtt, 1, 999, fallbackAtt);
  const g = Boolean(raw.g !== undefined ? raw.g : raw.surrendered);
  const to = Boolean(raw.to !== undefined ? raw.to : raw.timedOut);
  const w = sanitizeWrongInputs(raw.w !== undefined ? raw.w : raw.wrongInputs);

  const item = { q, ok, att };
  if (g) item.g = true;
  if (to) item.to = true;
  if (w.length > 0) item.w = w;
  return item;
}

function sanitizeSession(raw, idx = 0) {
  if (!isPlainObject(raw)) return null;
  const shardKey = typeof raw.shardKey === "string" ? raw.shardKey.trim() : "";
  if (!shardKey) return null;

  const rawAt = Number(raw.at);
  const at = Number.isFinite(rawAt) && rawAt > 0 ? Math.round(rawAt) : Date.now();
  const id =
    typeof raw.id === "string" && raw.id.trim()
      ? raw.id.trim().slice(0, 40)
      : `s-${at.toString(36)}-${idx}`;

  const rawItems = Array.isArray(raw.items) ? raw.items : [];
  const items = rawItems.map(sanitizeSessionItem).filter(Boolean).slice(0, 150);

  const derivedCorrect = items.filter((item) => item.ok).length;
  const correct = clampInt(raw.correct, 0, 500, derivedCorrect);
  const minTotal = Math.max(items.length, correct);
  const total = clampInt(raw.total, minTotal, 500, minTotal);
  const score = Math.max(0, Number.isFinite(Number(raw.score)) ? Math.round(Number(raw.score)) : 0);
  const stars = clampInt(raw.stars, 0, 3, 0);
  const elapsedMs = clampInt(raw.elapsedMs, 0, 86400000, 0);
  const timeLimitMs = clampInt(raw.timeLimitMs, 0, 86400000, 0);

  return {
    id,
    shardKey,
    at,
    score,
    stars,
    correct,
    total,
    completed: Boolean(raw.completed),
    timedOut: Boolean(raw.timedOut),
    practice: Boolean(raw.practice),
    gameMode: raw.gameMode === "exam" ? "exam" : "instant",
    elapsedMs,
    timeLimitMs,
    items
  };
}

function pruneSessions(rawSessions) {
  if (!Array.isArray(rawSessions) || rawSessions.length === 0) return [];
  const sorted = rawSessions.slice().sort((a, b) => (b.at || 0) - (a.at || 0));
  const perShard = new Map();
  const kept = [];

  for (const session of sorted) {
    if (!session || !session.shardKey) continue;
    const count = perShard.get(session.shardKey) || 0;
    if (count >= MAX_SESSIONS_PER_SHARD) continue;
    perShard.set(session.shardKey, count + 1);
    kept.push(session);
    if (kept.length >= MAX_SESSIONS_PER_PLAYER) break;
  }

  return kept;
}

function sanitizeSessions(raw) {
  if (!Array.isArray(raw) || raw.length === 0) return [];
  const cleaned = raw.map((entry, idx) => sanitizeSession(entry, idx)).filter(Boolean);
  return pruneSessions(cleaned);
}

function sanitizeUnlockedParts(raw) {
  const out = {};
  for (const [cat, defaults] of Object.entries(DEFAULT_CAR_UNLOCKS)) {
    const list = Array.isArray(raw?.[cat])
      ? raw[cat].filter((v) => typeof v === "string" && v.trim()).map((v) => v.trim())
      : [];
    out[cat] = Array.from(new Set([...defaults, ...list]));
  }
  return out;
}

function sanitizeCarConfig(raw, unlockedParts) {
  const cfg = isPlainObject(raw) ? raw : {};
  const pick = (val, allowed, fallback) =>
    typeof val === "string" && allowed.includes(val) ? val : fallback;
  return {
    body: pick(cfg.body, unlockedParts.bodies, DEFAULT_CAR_CONFIG.body),
    primaryColor: pick(cfg.primaryColor, unlockedParts.colors, DEFAULT_CAR_CONFIG.primaryColor),
    accentColor:
      typeof cfg.accentColor === "string" && /^#[0-9a-f]{6}$/i.test(cfg.accentColor)
        ? cfg.accentColor
        : DEFAULT_CAR_CONFIG.accentColor,
    wheelStyle: pick(cfg.wheelStyle, unlockedParts.wheels, DEFAULT_CAR_CONFIG.wheelStyle),
    accessory: pick(cfg.accessory, unlockedParts.accessories, DEFAULT_CAR_CONFIG.accessory),
    biome: pick(cfg.biome, unlockedParts.biomes, DEFAULT_CAR_CONFIG.biome),
    weatherEnabled:
      cfg.weatherEnabled === undefined
        ? DEFAULT_CAR_CONFIG.weatherEnabled
        : Boolean(cfg.weatherEnabled)
  };
}

function sanitizeDailyUsage(raw) {
  const today = getLocalDateKey();
  if (!isPlainObject(raw) || typeof raw.date !== "string" || raw.date !== today) {
    return { date: today, usedSeconds: 0 };
  }
  return {
    date: today,
    usedSeconds: clampInt(raw.usedSeconds, 0, 86400, 0)
  };
}

function sanitizeRescueStats(raw) {
  const src = isPlainObject(raw) ? raw : {};
  const firefighter = clampInt(src.firefighter, 0, 999999, 0);
  const ambulance = clampInt(src.ambulance, 0, 999999, 0);
  const patwal = clampInt(src.patwal, 0, 999999, 0);
  const minTotal = firefighter + ambulance + patwal;
  return {
    firefighter,
    ambulance,
    patwal,
    total: Math.max(minTotal, clampInt(src.total, 0, 999999, minTotal))
  };
}

function sanitizePlayer(raw, fallbackId) {
  const safeId = typeof raw?.id === "string" && raw.id.trim() ? raw.id.trim() : fallbackId;
  const rawName = typeof raw?.name === "string" ? raw.name.trim().slice(0, 16) : "";
  const createdAt = Number(raw?.createdAt);
  const safeCreatedAt = Number.isFinite(createdAt) && createdAt > 0 ? createdAt : Date.now();
  const lastActiveAt = Number(raw?.lastActiveAt);
  const safeLastActiveAt =
    Number.isFinite(lastActiveAt) && lastActiveAt > 0 ? lastActiveAt : safeCreatedAt;
  const unlockedParts = sanitizeUnlockedParts(raw?.unlockedParts);
  return {
    id: safeId,
    name: rawName || "Juara Cilik",
    avatar: AVATARS.includes(raw?.avatar) ? raw.avatar : AVATARS[0],
    bestByShard: sanitizeScoreMap(raw?.bestByShard),
    starsByShard: sanitizeScoreMap(raw?.starsByShard, 3),
    mastery: sanitizeMastery(raw?.mastery),
    sessions: sanitizeSessions(raw?.sessions),
    coins: clampInt(raw?.coins, 0, 9999999, 0),
    ticketSeconds: clampInt(raw?.ticketSeconds, 0, 86400, 0),
    dailyUsage: sanitizeDailyUsage(raw?.dailyUsage),
    unlockedParts,
    carConfig: sanitizeCarConfig(raw?.carConfig, unlockedParts),
    rescueStats: sanitizeRescueStats(raw?.rescueStats),
    createdAt: safeCreatedAt,
    lastActiveAt: safeLastActiveAt
  };
}

function sanitizeSettings(raw = {}) {
  const fallbackHearts =
    raw.maxHearts === undefined && raw.practiceMode === true
      ? 0
      : DEFAULT_QUIZ_SETTINGS.maxHearts;
  const maxHearts = clampInt(raw.maxHearts, 0, 5, fallbackHearts);

  return {
    gameMode: GAME_MODES.includes(raw.gameMode) ? raw.gameMode : DEFAULT_QUIZ_SETTINGS.gameMode,
    mute: Boolean(raw.mute),
    speedIdx: clampInt(raw.speedIdx, 0, 10, 0),
    maxHearts,
    practiceMode: maxHearts === 0,
    showHint: raw.showHint === undefined ? DEFAULT_QUIZ_SETTINGS.showHint : Boolean(raw.showHint),
    autoSpeak: raw.autoSpeak === undefined ? DEFAULT_QUIZ_SETTINGS.autoSpeak : Boolean(raw.autoSpeak),
    questionsPerSession: clampInt(
      raw.questionsPerSession,
      0,
      100,
      DEFAULT_QUIZ_SETTINGS.questionsPerSession
    ),
    timerMode: TIMER_MODES.includes(raw.timerMode) ? raw.timerMode : DEFAULT_QUIZ_SETTINGS.timerMode,
    timerPerQuestionSec: clampInt(
      raw.timerPerQuestionSec,
      5,
      300,
      DEFAULT_QUIZ_SETTINGS.timerPerQuestionSec
    ),
    timerSessionMin: clampInt(
      raw.timerSessionMin,
      1,
      120,
      DEFAULT_QUIZ_SETTINGS.timerSessionMin
    ),
    rewardEnabled:
      raw.rewardEnabled === undefined ? DEFAULT_QUIZ_SETTINGS.rewardEnabled : Boolean(raw.rewardEnabled),
    ticketMinutesPerSession: clampInt(
      raw.ticketMinutesPerSession,
      1,
      30,
      DEFAULT_QUIZ_SETTINGS.ticketMinutesPerSession
    ),
    dailyQuotaMinutes: clampInt(
      raw.dailyQuotaMinutes,
      1,
      120,
      DEFAULT_QUIZ_SETTINGS.dailyQuotaMinutes
    ),
    minQuestionsForTicket: clampInt(
      raw.minQuestionsForTicket,
      1,
      50,
      DEFAULT_QUIZ_SETTINGS.minQuestionsForTicket
    ),
    minAccuracyForTicket: clampInt(
      raw.minAccuracyForTicket,
      0,
      100,
      DEFAULT_QUIZ_SETTINGS.minAccuracyForTicket
    ),
    parentPinHash:
      typeof raw.parentPinHash === "string" ? raw.parentPinHash.trim().slice(0, 128) : ""
  };
}

function createDefaultState() {
  const now = Date.now();
  const unlockedParts = sanitizeUnlockedParts();
  return {
    version: 1,
    currentPlayerId: "guest-1",
    settings: sanitizeSettings(),
    players: {
      "guest-1": {
        id: "guest-1",
        name: "Juara Cilik",
        avatar: "🌟",
        bestByShard: {},
        starsByShard: {},
        mastery: {},
        sessions: [],
        coins: 0,
        ticketSeconds: 0,
        dailyUsage: sanitizeDailyUsage(),
        unlockedParts,
        carConfig: sanitizeCarConfig(null, unlockedParts),
        rescueStats: sanitizeRescueStats(),
        createdAt: now,
        lastActiveAt: now
      }
    }
  };
}

export class ProgressStore {
  constructor() {
    this.state = this._load();
  }

  _load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return createDefaultState();
      const parsed = JSON.parse(raw);
      if (!isPlainObject(parsed) || !isPlainObject(parsed.players)) {
        return createDefaultState();
      }
      const def = createDefaultState();
      const players = {};
      for (const [key, rawPlayer] of Object.entries(parsed.players)) {
        if (!key || !isPlainObject(rawPlayer)) continue;
        const clean = sanitizePlayer(rawPlayer, key);
        players[clean.id] = clean;
      }
      const playerIds = Object.keys(players);
      if (playerIds.length === 0) {
        return {
          ...def,
          settings: sanitizeSettings(isPlainObject(parsed.settings) ? parsed.settings : {})
        };
      }
      const currentPlayerId =
        typeof parsed.currentPlayerId === "string" && players[parsed.currentPlayerId]
          ? parsed.currentPlayerId
          : playerIds[0];
      return {
        version: 1,
        currentPlayerId,
        settings: sanitizeSettings(isPlainObject(parsed.settings) ? parsed.settings : {}),
        players
      };
    } catch {
      return createDefaultState();
    }
  }

  _save() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.state));
    } catch {
      // Under quota pressure, trim older session logs first so core progress stays intact.
      let trimmed = false;
      for (const player of Object.values(this.state.players || {})) {
        if (Array.isArray(player.sessions) && player.sessions.length > 0) {
          const nextLen = player.sessions.length > 1 ? Math.floor(player.sessions.length / 2) : 0;
          player.sessions = player.sessions.slice(0, nextLen);
          trimmed = true;
        }
      }
      if (!trimmed) return;
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(this.state));
      } catch {
        // Ignore remaining storage quota errors in restricted browsing modes
      }
    }
  }

  reload() {
    this.state = this._load();
    return this.state;
  }

  getSettings() {
    return this.state.settings;
  }

  toggleMute() {
    this.reload();
    this.state.settings.mute = !this.state.settings.mute;
    this._save();
    return this.state.settings.mute;
  }

  cycleSpeed(totalPresets = 3) {
    this.reload();
    this.state.settings.speedIdx = (this.state.settings.speedIdx + 1) % totalPresets;
    this._save();
    return this.state.settings.speedIdx;
  }

  togglePractice() {
    this.reload();
    const nextUnlimited = this.state.settings.maxHearts !== 0;
    this.state.settings.maxHearts = nextUnlimited ? 0 : DEFAULT_QUIZ_SETTINGS.maxHearts;
    this.state.settings.practiceMode = nextUnlimited;
    this._save();
    return this.state.settings.practiceMode;
  }

  updateSettings(patch = {}) {
    this.reload();
    this.state.settings = sanitizeSettings({
      ...this.state.settings,
      ...patch
    });
    this._save();
    return this.state.settings;
  }

  resetQuizSettings() {
    this.reload();
    const preservedPinHash = this.state.settings.parentPinHash || "";
    this.state.settings = sanitizeSettings({
      ...this.state.settings,
      ...DEFAULT_QUIZ_SETTINGS,
      parentPinHash: preservedPinHash
    });
    this._save();
    return this.state.settings;
  }

  hasParentPin() {
    return Boolean(this.state.settings.parentPinHash);
  }

  async setParentPin(pin) {
    const clean = String(pin ?? "").trim();
    if (!/^\d{4}$/.test(clean)) return false;
    const hash = await hashParentPin(clean);
    this.reload();
    this.state.settings.parentPinHash = hash;
    this._save();
    return true;
  }

  async verifyParentPin(pin) {
    const stored = this.state.settings.parentPinHash;
    if (!stored) return true;
    const clean = String(pin ?? "").trim();
    if (!/^\d{4}$/.test(clean)) return false;
    const hash = await hashParentPin(clean);
    return hash === stored;
  }

  clearParentPin() {
    this.reload();
    this.state.settings.parentPinHash = "";
    this._save();
  }

  getPlayers() {
    return Object.values(this.state.players).sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0));
  }

  getPlayerById(id) {
    if (typeof id !== "string" || !id) return null;
    return this.state.players[id] || null;
  }

  getCurrentPlayer() {
    return this.state.players[this.state.currentPlayerId] || this.getPlayers()[0];
  }

  selectPlayer(id) {
    this.reload();
    if (typeof id === "string" && this.state.players[id]) {
      this.state.currentPlayerId = id;
      this.state.players[id].lastActiveAt = Date.now();
      this._save();
    }
    return this.getCurrentPlayer();
  }

  createPlayer(name, avatar = AVATARS[0]) {
    this.reload();
    const clean = String(name || "").trim().slice(0, 16);
    if (!clean) return this.getCurrentPlayer();
    const now = Date.now();
    const id = `p-${now.toString(36)}-${Math.random().toString(36).slice(2, 5)}`;
    const unlockedParts = sanitizeUnlockedParts();
    this.state.players[id] = {
      id,
      name: clean,
      avatar: AVATARS.includes(avatar) ? avatar : AVATARS[0],
      bestByShard: {},
      starsByShard: {},
      mastery: {},
      sessions: [],
      coins: 0,
      ticketSeconds: 0,
      dailyUsage: sanitizeDailyUsage(),
      unlockedParts,
      carConfig: sanitizeCarConfig(null, unlockedParts),
      rescueStats: sanitizeRescueStats(),
      createdAt: now,
      lastActiveAt: now
    };
    this.state.currentPlayerId = id;
    this._save();
    return this.state.players[id];
  }

  updatePlayer(id, { name, avatar } = {}) {
    this.reload();
    if (typeof id !== "string" || !this.state.players[id]) return null;
    const player = this.state.players[id];
    if (name !== undefined) {
      const clean = String(name || "").trim().slice(0, 16);
      if (!clean) return null;
      player.name = clean;
    }
    if (avatar !== undefined && AVATARS.includes(avatar)) {
      player.avatar = avatar;
    }
    this._save();
    return player;
  }

  resetPlayerActivity(id) {
    this.reload();
    if (typeof id !== "string" || !this.state.players[id]) return null;
    const player = this.state.players[id];
    player.bestByShard = {};
    player.starsByShard = {};
    player.mastery = {};
    player.sessions = [];
    player.lastActiveAt = player.createdAt;
    this._save();
    return player;
  }

  deletePlayer(id) {
    this.reload();
    if (typeof id !== "string" || !this.state.players[id]) {
      return {
        deleted: false,
        recreatedDefault: false,
        currentPlayer: this.getCurrentPlayer()
      };
    }
    const wasCurrent = this.state.currentPlayerId === id;
    delete this.state.players[id];

    const remaining = Object.values(this.state.players);
    if (remaining.length === 0) {
      const preservedSettings = sanitizeSettings(this.state.settings);
      this.state = {
        ...createDefaultState(),
        settings: preservedSettings
      };
      this._save();
      return {
        deleted: true,
        recreatedDefault: true,
        currentPlayer: this.getCurrentPlayer()
      };
    }

    if (wasCurrent) {
      remaining.sort((a, b) => {
        const aActivity = a.lastActiveAt || a.createdAt || 0;
        const bActivity = b.lastActiveAt || b.createdAt || 0;
        if (bActivity !== aActivity) return bActivity - aActivity;
        return (b.createdAt || 0) - (a.createdAt || 0);
      });
      this.state.currentPlayerId = remaining[0].id;
    }

    this._save();
    return {
      deleted: true,
      recreatedDefault: false,
      currentPlayer: this.getCurrentPlayer()
    };
  }

  deleteAllPlayers() {
    this.reload();
    const preservedSettings = sanitizeSettings(this.state.settings);
    this.state = {
      ...createDefaultState(),
      settings: preservedSettings
    };
    this._save();
    return {
      recreatedDefault: true,
      currentPlayer: this.getCurrentPlayer()
    };
  }

  recordMission(
    shardKey,
    {
      score = 0,
      stars = 0,
      results = [],
      totalQuestions,
      correctCount,
      completed = true,
      timedOut = false,
      practiceMode = false,
      gameMode = "instant",
      elapsedMs = 0,
      timeLimitMs = 0
    } = {}
  ) {
    if (!shardKey || typeof shardKey !== "string") return null;
    this.reload();
    const p = this.getCurrentPlayer();
    if (!p) return null;

    if (!isPlainObject(p.bestByShard)) p.bestByShard = {};
    if (!isPlainObject(p.starsByShard)) p.starsByShard = {};
    if (!isPlainObject(p.mastery)) p.mastery = {};
    if (!Array.isArray(p.sessions)) p.sessions = [];

    const numScore = Number(score);
    const safeScore = Math.max(0, Number.isFinite(numScore) ? Math.round(numScore) : 0);
    const safeStars = clampInt(stars, 0, 3, 0);

    p.bestByShard[shardKey] = Math.max(p.bestByShard[shardKey] || 0, safeScore);
    p.starsByShard[shardKey] = Math.max(p.starsByShard[shardKey] || 0, safeStars);

    const safeResults = Array.isArray(results) ? results : [];
    const sessionItems = [];
    for (const r of safeResults) {
      if (!r || typeof r.id !== "string" || !r.id) continue;
      const entry = p.mastery[r.id] || { ok: 0, miss: 0 };
      const passedMastery = r.masteryOk !== undefined ? Boolean(r.masteryOk) : Boolean(r.correct);
      if (passedMastery) entry.ok += 1;
      else entry.miss += 1;
      p.mastery[r.id] = entry;

      const compactItem = sanitizeSessionItem(r);
      if (compactItem) sessionItems.push(compactItem);
    }

    const now = Date.now();
    const derivedCorrect = sessionItems.filter((item) => item.ok).length;
    const safeTotal = clampInt(
      totalQuestions,
      Math.max(sessionItems.length, derivedCorrect),
      500,
      Math.max(sessionItems.length, derivedCorrect)
    );
    const safeCorrect = clampInt(correctCount, 0, Math.max(safeTotal, derivedCorrect), derivedCorrect);

    let savedSession = null;
    if (safeTotal > 0 || sessionItems.length > 0) {
      const sessionRecord = sanitizeSession({
        id: `s-${now.toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
        shardKey,
        at: now,
        score: safeScore,
        stars: safeStars,
        correct: safeCorrect,
        total: safeTotal,
        completed: Boolean(completed),
        timedOut: Boolean(timedOut),
        practice: Boolean(practiceMode),
        gameMode: gameMode === "exam" ? "exam" : "instant",
        elapsedMs: clampInt(elapsedMs, 0, 86400000, 0),
        timeLimitMs: clampInt(timeLimitMs, 0, 86400000, 0),
        items: sessionItems
      });
      if (sessionRecord) {
        p.sessions = pruneSessions([sessionRecord, ...p.sessions]);
        savedSession = sessionRecord;
      }
    }

    p.lastActiveAt = now;
    this._save();
    return savedSession;
  }

  getShardProgress(shardKey) {
    const p = this.getCurrentPlayer();
    const rawBest = Number(p?.bestByShard?.[shardKey] || 0);
    const rawStars = Number(p?.starsByShard?.[shardKey] || 0);
    return {
      bestScore: Number.isFinite(rawBest) ? Math.max(0, rawBest) : 0,
      stars: Number.isFinite(rawStars) ? Math.min(3, Math.max(0, Math.round(rawStars))) : 0
    };
  }

  getPlayerSummary(player = this.getCurrentPlayer()) {
    const bestScore = Object.values(player.bestByShard || {}).reduce((a, b) => a + b, 0);
    const totalStars = Object.values(player.starsByShard || {}).reduce((a, b) => a + b, 0);
    const masteredCount = Object.values(player.mastery || {}).filter((m) => m.ok > 0).length;
    return { bestScore, totalStars, masteredCount };
  }

  getPlayerReport(playerOrId = this.getCurrentPlayer(), catalog = null) {
    const player =
      typeof playerOrId === "string"
        ? this.getPlayerById(playerOrId)
        : isPlainObject(playerOrId)
          ? playerOrId
          : this.getCurrentPlayer();
    if (!player) return null;

    const catalogShards = Array.isArray(catalog?.shards) ? catalog.shards : [];
    const shardMetaById = new Map(catalogShards.map((shard) => [shard.id, shard]));
    const rawSessions = sanitizeSessions(player.sessions);

    const recentSessions = rawSessions.map((session) => {
      const meta = shardMetaById.get(session.shardKey) || null;
      const [prefix, ...rest] = session.shardKey.split("/");
      const subject =
        meta?.subject || (["math", "science", "english"].includes(prefix) ? prefix : "other");
      const shardId = meta?.shardId || rest.join("/");

      let firstTryCount = 0;
      let retriedCount = 0;
      let wrongCount = 0;
      let surrenderedCount = 0;
      let totalWrongAttempts = 0;

      for (const item of session.items) {
        if (item.ok) {
          if (item.att <= 1) {
            firstTryCount += 1;
          } else {
            retriedCount += 1;
            totalWrongAttempts += item.att - 1;
          }
        } else {
          wrongCount += 1;
          if (item.g) surrenderedCount += 1;
          totalWrongAttempts += item.att;
        }
      }

      return {
        ...session,
        subject,
        shardId,
        title: meta?.title || session.shardKey,
        gradeBand: meta?.gradeBand || "",
        category: meta?.category || "",
        categoryLabel: meta?.categoryLabel || "",
        isOrphan: !meta,
        answeredCount: session.items.length,
        firstTryCount,
        retriedCount,
        wrongCount,
        surrenderedCount,
        totalWrongAttempts
      };
    });

    const sessionsByShard = new Map();
    for (const session of recentSessions) {
      const list = sessionsByShard.get(session.shardKey);
      if (list) list.push(session);
      else sessionsByShard.set(session.shardKey, [session]);
    }

    const playedKeys = new Set([
      ...Object.keys(player.bestByShard || {}),
      ...Object.keys(player.starsByShard || {}),
      ...sessionsByShard.keys()
    ]);

    const playedShards = [];
    for (const shardKey of playedKeys) {
      const rawBest = Number(player.bestByShard?.[shardKey] || 0);
      const bestScore = Number.isFinite(rawBest) ? Math.max(0, Math.round(rawBest)) : 0;
      const stars = clampInt(player.starsByShard?.[shardKey], 0, 3, 0);
      const meta = shardMetaById.get(shardKey) || null;
      const prefix = shardKey.split("/")[0];
      const subject =
        meta?.subject || (["math", "science", "english"].includes(prefix) ? prefix : "other");
      const shardSessions = sessionsByShard.get(shardKey) || [];

      playedShards.push({
        shardKey,
        subject,
        title: meta?.title || shardKey,
        gradeBand: meta?.gradeBand || "",
        category: meta?.category || "",
        categoryLabel: meta?.categoryLabel || "",
        questionCount: Number.isFinite(Number(meta?.questionCount)) ? Number(meta.questionCount) : 0,
        stars,
        bestScore,
        isOrphan: !meta,
        recentSessions: shardSessions,
        lastPlayedAt: shardSessions[0]?.at || null
      });
    }

    playedShards.sort(
      (a, b) => b.stars - a.stars || b.bestScore - a.bestScore || a.title.localeCompare(b.title, "id")
    );

    const subjects = ["math", "science", "english"].map((subject) => {
      const subjectCatalogShards = catalogShards.filter((shard) => shard.subject === subject);
      const subjectPlayed = playedShards.filter((shard) => shard.subject === subject);
      const totalShards = subjectCatalogShards.length || subjectPlayed.length;
      const playedCount = subjectPlayed.length;
      const stars = subjectPlayed.reduce((acc, shard) => acc + shard.stars, 0);
      const maxStars = Math.max(totalShards, playedCount) * 3;
      const bestScore = subjectPlayed.reduce((acc, shard) => acc + shard.bestScore, 0);
      const progressPct =
        totalShards > 0 ? Math.min(100, Math.round((playedCount / totalShards) * 100)) : 0;

      return {
        subject,
        playedShards: playedCount,
        totalShards,
        stars,
        maxStars,
        bestScore,
        progressPct
      };
    });

    const masteryEntries = Object.values(player.mastery || {});
    const attemptedQuestions = masteryEntries.length;
    const masteredCount = masteryEntries.filter((m) => (m.ok || 0) > 0).length;
    const needsPracticeCount = masteryEntries.filter(
      (m) => (m.miss || 0) > 0 && (m.ok || 0) <= (m.miss || 0)
    ).length;
    const totalOk = masteryEntries.reduce((acc, m) => acc + (m.ok || 0), 0);
    const totalMiss = masteryEntries.reduce((acc, m) => acc + (m.miss || 0), 0);
    const totalAttempts = totalOk + totalMiss;
    const accuracyPct = totalAttempts > 0 ? Math.round((totalOk / totalAttempts) * 100) : null;

    const totalStars = playedShards.reduce((acc, shard) => acc + shard.stars, 0);
    const bestScore = playedShards.reduce((acc, shard) => acc + shard.bestScore, 0);
    const totalShardsCount = catalogShards.length || playedShards.length;
    const maxStars = Math.max(totalShardsCount, playedShards.length) * 3;
    const threeStarCount = playedShards.filter((shard) => shard.stars === 3).length;
    const hasActivity =
      playedShards.length > 0 || attemptedQuestions > 0 || recentSessions.length > 0;

    return {
      player,
      summary: {
        totalStars,
        maxStars,
        bestScore,
        playedShardsCount: playedShards.length,
        totalShardsCount,
        threeStarCount,
        attemptedQuestions,
        masteredCount,
        needsPracticeCount,
        totalOk,
        totalMiss,
        accuracyPct,
        recentSessionsCount: recentSessions.length,
        hasActivity
      },
      subjects,
      playedShards,
      recentSessions
    };
  }

  getRewardStatus(playerOrId = this.getCurrentPlayer()) {
    const player =
      typeof playerOrId === "string"
        ? this.getPlayerById(playerOrId)
        : isPlainObject(playerOrId)
          ? playerOrId
          : this.getCurrentPlayer();
    const settings = this.getSettings();
    const dailyQuotaSeconds = settings.dailyQuotaMinutes * 60;
    if (!player) {
      return {
        rewardEnabled: settings.rewardEnabled,
        coins: 0,
        ticketSeconds: 0,
        dailyQuotaSeconds,
        dailyUsedSeconds: 0,
        dailyRemainingSeconds: dailyQuotaSeconds,
        playableSeconds: 0,
        unlockedParts: sanitizeUnlockedParts(),
        carConfig: sanitizeCarConfig(null, sanitizeUnlockedParts()),
        rescueStats: sanitizeRescueStats()
      };
    }
    const usage = sanitizeDailyUsage(player.dailyUsage);
    const ticketSeconds = clampInt(player.ticketSeconds, 0, 86400, 0);
    const dailyRemainingSeconds = Math.max(0, dailyQuotaSeconds - usage.usedSeconds);
    const playableSeconds = settings.rewardEnabled
      ? Math.min(ticketSeconds, dailyRemainingSeconds)
      : 0;
    const unlockedParts = sanitizeUnlockedParts(player.unlockedParts);
    return {
      rewardEnabled: settings.rewardEnabled,
      coins: clampInt(player.coins, 0, 9999999, 0),
      ticketSeconds,
      dailyQuotaSeconds,
      dailyUsedSeconds: usage.usedSeconds,
      dailyRemainingSeconds,
      playableSeconds,
      unlockedParts,
      carConfig: sanitizeCarConfig(player.carConfig, unlockedParts),
      rescueStats: sanitizeRescueStats(player.rescueStats)
    };
  }

  awardSessionReward({
    totalQuestions = 0,
    correctCount = 0,
    firstTryCorrectCount = 0,
    completed = false
  } = {}) {
    this.reload();
    const player = this.getCurrentPlayer();
    const settings = this.getSettings();
    if (!player) return null;

    const safeTotal = Math.max(0, Math.round(Number(totalQuestions) || 0));
    const safeCorrect = Math.max(0, Math.min(safeTotal, Math.round(Number(correctCount) || 0)));
    const safeFirstTry = Math.max(
      0,
      Math.min(safeTotal, Math.round(Number(firstTryCorrectCount) || 0))
    );
    const accuracyPct = safeTotal > 0 ? Math.round((safeFirstTry / safeTotal) * 100) : 0;
    const coinsEarned = Math.max(0, safeCorrect * 10 + safeFirstTry * 5 + (completed ? 20 : 0));

    player.coins = clampInt((player.coins || 0) + coinsEarned, 0, 9999999, 0);

    let qualified = false;
    let reason = "ok";
    if (!settings.rewardEnabled) {
      reason = "disabled";
    } else if (!completed) {
      reason = "incomplete";
    } else if (safeTotal < settings.minQuestionsForTicket) {
      reason = "min_questions";
    } else if (accuracyPct < settings.minAccuracyForTicket) {
      reason = "min_accuracy";
    } else {
      qualified = true;
    }

    const ticketEarnedSec = qualified ? settings.ticketMinutesPerSession * 60 : 0;
    if (ticketEarnedSec > 0) {
      player.ticketSeconds = clampInt((player.ticketSeconds || 0) + ticketEarnedSec, 0, 86400, 0);
    }

    const usage = sanitizeDailyUsage(player.dailyUsage);
    const dailyQuotaSeconds = settings.dailyQuotaMinutes * 60;
    const dailyRemainingSeconds = Math.max(0, dailyQuotaSeconds - usage.usedSeconds);
    const playableSeconds = settings.rewardEnabled
      ? Math.min(player.ticketSeconds, dailyRemainingSeconds)
      : 0;

    player.lastActiveAt = Date.now();
    this._save();

    return {
      rewardEnabled: settings.rewardEnabled,
      coinsEarned,
      totalCoins: player.coins,
      ticketEarnedSec,
      totalTicketSeconds: player.ticketSeconds,
      dailyQuotaSeconds,
      dailyRemainingSeconds,
      playableSeconds,
      accuracyPct,
      totalQuestions: safeTotal,
      minQuestions: settings.minQuestionsForTicket,
      minAccuracy: settings.minAccuracyForTicket,
      qualified,
      reason
    };
  }

  consumeRewardSeconds(seconds = 1, playerId = this.state.currentPlayerId) {
    this.reload();
    const player = this.getPlayerById(playerId) || this.getCurrentPlayer();
    if (!player) return this.getRewardStatus(null);
    const sec = Math.max(0, Math.round(Number(seconds) || 0));
    player.dailyUsage = sanitizeDailyUsage(player.dailyUsage);
    if (sec > 0) {
      player.ticketSeconds = Math.max(0, clampInt(player.ticketSeconds, 0, 86400, 0) - sec);
      player.dailyUsage.usedSeconds = clampInt(
        player.dailyUsage.usedSeconds + sec,
        0,
        86400,
        0
      );
      player.lastActiveAt = Date.now();
      this._save();
    }
    return this.getRewardStatus(player);
  }

  grantBonusRewardMinutes(minutes = 5, playerId = this.state.currentPlayerId) {
    this.reload();
    const player = this.getPlayerById(playerId) || this.getCurrentPlayer();
    if (!player) return this.getRewardStatus(null);
    const bonusSec = clampInt(minutes, 1, 120, 5) * 60;
    const settings = this.getSettings();
    const dailyQuotaSec = settings.dailyQuotaMinutes * 60;
    player.dailyUsage = sanitizeDailyUsage(player.dailyUsage);
    player.ticketSeconds = clampInt((player.ticketSeconds || 0) + bonusSec, 0, 86400, 0);
    const remainingDaily = Math.max(0, dailyQuotaSec - player.dailyUsage.usedSeconds);
    if (remainingDaily < bonusSec) {
      const needed = bonusSec - remainingDaily;
      player.dailyUsage.usedSeconds = Math.max(0, player.dailyUsage.usedSeconds - needed);
    }
    player.lastActiveAt = Date.now();
    this._save();
    return this.getRewardStatus(player);
  }

  unlockCarPart(category, itemId, cost = 0, playerId = this.state.currentPlayerId) {
    this.reload();
    const player = this.getPlayerById(playerId) || this.getCurrentPlayer();
    if (!player || !Object.hasOwn(DEFAULT_CAR_UNLOCKS, category) || typeof itemId !== "string") {
      return { ok: false, reason: "invalid" };
    }
    player.unlockedParts = sanitizeUnlockedParts(player.unlockedParts);
    const list = player.unlockedParts[category];
    if (list.includes(itemId)) {
      return { ok: true, alreadyUnlocked: true, coins: player.coins, unlockedParts: player.unlockedParts };
    }
    const safeCost = Math.max(0, Math.round(Number(cost) || 0));
    if ((player.coins || 0) < safeCost) {
      return { ok: false, reason: "insufficient_coins", coins: player.coins || 0 };
    }
    player.coins -= safeCost;
    list.push(itemId);
    player.lastActiveAt = Date.now();
    this._save();
    return { ok: true, alreadyUnlocked: false, coins: player.coins, unlockedParts: player.unlockedParts };
  }

  saveCarConfig(patch = {}, playerId = this.state.currentPlayerId) {
    this.reload();
    const player = this.getPlayerById(playerId) || this.getCurrentPlayer();
    if (!player) return null;
    player.unlockedParts = sanitizeUnlockedParts(player.unlockedParts);
    player.carConfig = sanitizeCarConfig(
      { ...(player.carConfig || {}), ...(isPlainObject(patch) ? patch : {}) },
      player.unlockedParts
    );
    player.lastActiveAt = Date.now();
    this._save();
    return player.carConfig;
  }

  addArcadeCoins(amount = 0, playerId = this.state.currentPlayerId) {
    this.reload();
    const player = this.getPlayerById(playerId) || this.getCurrentPlayer();
    if (!player) return 0;
    const safeAdd = Math.max(0, Math.round(Number(amount) || 0));
    if (safeAdd > 0) {
      player.coins = clampInt((player.coins || 0) + safeAdd, 0, 9999999, 0);
      player.lastActiveAt = Date.now();
      this._save();
    }
    return player.coins || 0;
  }

  recordRescueMission(modeId = "firefighter", playerId = this.state.currentPlayerId) {
    this.reload();
    const player = this.getPlayerById(playerId) || this.getCurrentPlayer();
    if (!player) return sanitizeRescueStats();
    const stats = sanitizeRescueStats(player.rescueStats);
    const key = modeId === "ambulance" || modeId === "patwal" ? modeId : "firefighter";
    stats[key] = clampInt(stats[key] + 1, 0, 999999, 1);
    stats.total = Math.max(
      stats.firefighter + stats.ambulance + stats.patwal,
      clampInt(stats.total + 1, 0, 999999, 1)
    );
    player.rescueStats = stats;
    player.lastActiveAt = Date.now();
    this._save();
    return stats;
  }

  getLeaderboard() {
    return this.getPlayers()
      .map((player) => ({
        player,
        ...this.getPlayerSummary(player)
      }))
      .sort((a, b) => b.bestScore - a.bestScore || b.totalStars - a.totalStars);
  }
}
