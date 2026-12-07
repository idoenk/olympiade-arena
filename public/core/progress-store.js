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
  const safeCreatedAt = Number.isFinite(createdAt) && createdAt > 0 ? createdAt : Date.now();
  const lastActiveAt = Number(raw?.lastActiveAt);
  const safeLastActiveAt =
    Number.isFinite(lastActiveAt) && lastActiveAt > 0 ? lastActiveAt : safeCreatedAt;
  return {
    id: safeId,
    name: rawName || "Juara Cilik",
    avatar: AVATARS.includes(raw?.avatar) ? raw.avatar : AVATARS[0],
    bestByShard: sanitizeScoreMap(raw?.bestByShard),
    starsByShard: sanitizeScoreMap(raw?.starsByShard, 3),
    mastery: sanitizeMastery(raw?.mastery),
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
  const now = Date.now();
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
    this.state.players[id] = {
      id,
      name: clean,
      avatar: AVATARS.includes(avatar) ? avatar : AVATARS[0],
      bestByShard: {},
      starsByShard: {},
      mastery: {},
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
    p.lastActiveAt = Date.now();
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
    const playedKeys = new Set([
      ...Object.keys(player.bestByShard || {}),
      ...Object.keys(player.starsByShard || {})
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
        isOrphan: !meta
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
        accuracyPct
      },
      subjects,
      playedShards
    };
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
