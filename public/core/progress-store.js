/**
 * Unified localStorage profile, progress, mastery, and settings store
 * shared across the Olympiad Arena Hub and all subject games.
 */

const STORAGE_KEY = "olympiadArenaV1";
export const AVATARS = ["🚀", "🧪", "🦉", "🦁", "🐼", "🦊", "🌟", "🤖"];
export const TIMER_MODES = ["off", "auto", "fixed"];

export const DEFAULT_QUIZ_SETTINGS = {
  mute: false,
  speedIdx: 0,
  maxHearts: 4,
  showHint: true,
  autoSpeak: true,
  questionsPerSession: 10,
  showStage: true,
  timerMode: "off",
  timerPerQuestionSec: 30,
  timerSessionMin: 10
};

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

function sanitizePlayer(raw, fallbackId) {
  const safeId = typeof raw?.id === "string" && raw.id.trim() ? raw.id.trim() : fallbackId;
  const rawName = typeof raw?.name === "string" ? raw.name.trim().slice(0, 16) : "";
  const createdAt = Number(raw?.createdAt);
  return {
    id: safeId,
    name: rawName || "Juara Cilik",
    avatar: AVATARS.includes(raw?.avatar) ? raw.avatar : AVATARS[0],
    bestByShard: sanitizeScoreMap(raw?.bestByShard),
    starsByShard: sanitizeScoreMap(raw?.starsByShard, 3),
    mastery: sanitizeMastery(raw?.mastery),
    createdAt: Number.isFinite(createdAt) && createdAt > 0 ? createdAt : Date.now()
  };
}

function sanitizeSettings(raw = {}) {
  const fallbackHearts =
    raw.maxHearts === undefined && raw.practiceMode === true
      ? 0
      : DEFAULT_QUIZ_SETTINGS.maxHearts;
  const maxHearts = clampInt(raw.maxHearts, 0, 5, fallbackHearts);

  return {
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
    showStage: raw.showStage === undefined ? DEFAULT_QUIZ_SETTINGS.showStage : Boolean(raw.showStage),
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
    )
  };
}

function createDefaultState() {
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
        createdAt: Date.now()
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
      // Ignore storage quota errors in restricted browsing modes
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
    this.state.settings = sanitizeSettings({
      ...this.state.settings,
      ...DEFAULT_QUIZ_SETTINGS
    });
    this._save();
    return this.state.settings;
  }

  getPlayers() {
    return Object.values(this.state.players).sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0));
  }

  getCurrentPlayer() {
    return this.state.players[this.state.currentPlayerId] || this.getPlayers()[0];
  }

  selectPlayer(id) {
    this.reload();
    if (typeof id === "string" && this.state.players[id]) {
      this.state.currentPlayerId = id;
      this._save();
    }
    return this.getCurrentPlayer();
  }

  createPlayer(name, avatar = AVATARS[0]) {
    this.reload();
    const clean = String(name || "").trim().slice(0, 16);
    if (!clean) return this.getCurrentPlayer();
    const id = `p-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`;
    this.state.players[id] = {
      id,
      name: clean,
      avatar: AVATARS.includes(avatar) ? avatar : AVATARS[0],
      bestByShard: {},
      starsByShard: {},
      mastery: {},
      createdAt: Date.now()
    };
    this.state.currentPlayerId = id;
    this._save();
    return this.state.players[id];
  }

  recordMission(shardKey, { score = 0, stars = 0, results = [] } = {}) {
    if (!shardKey || typeof shardKey !== "string") return;
    this.reload();
    const p = this.getCurrentPlayer();
    if (!p) return;

    if (!isPlainObject(p.bestByShard)) p.bestByShard = {};
    if (!isPlainObject(p.starsByShard)) p.starsByShard = {};
    if (!isPlainObject(p.mastery)) p.mastery = {};

    const numScore = Number(score);
    const safeScore = Math.max(0, Number.isFinite(numScore) ? Math.round(numScore) : 0);
    const safeStars = clampInt(stars, 0, 3, 0);

    p.bestByShard[shardKey] = Math.max(p.bestByShard[shardKey] || 0, safeScore);
    p.starsByShard[shardKey] = Math.max(p.starsByShard[shardKey] || 0, safeStars);

    const safeResults = Array.isArray(results) ? results : [];
    for (const r of safeResults) {
      if (!r || typeof r.id !== "string" || !r.id) continue;
      const entry = p.mastery[r.id] || { ok: 0, miss: 0 };
      const passedMastery = r.masteryOk !== undefined ? Boolean(r.masteryOk) : Boolean(r.correct);
      if (passedMastery) entry.ok += 1;
      else entry.miss += 1;
      p.mastery[r.id] = entry;
    }
    this._save();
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

  getLeaderboard() {
    return this.getPlayers()
      .map((player) => ({
        player,
        ...this.getPlayerSummary(player)
      }))
      .sort((a, b) => b.bestScore - a.bestScore || b.totalStars - a.totalStars);
  }
}
