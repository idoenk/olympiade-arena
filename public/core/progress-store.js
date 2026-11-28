/**
 * Unified localStorage profile, progress, mastery, and settings store
 * shared across the Olympiad Arena Hub and all subject games.
 */

const STORAGE_KEY = "olympiadArenaV1";
export const AVATARS = ["🚀", "🧪", "🦉", "🦁", "🐼", "🦊", "🌟", "🤖"];

function createDefaultState() {
  return {
    version: 1,
    currentPlayerId: "guest-1",
    settings: {
      mute: false,
      speedIdx: 0,
      practiceMode: false
    },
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
      if (!parsed || typeof parsed !== "object" || !parsed.players) {
        return createDefaultState();
      }
      const def = createDefaultState();
      const merged = {
        ...def,
        ...parsed,
        settings: { ...def.settings, ...(parsed.settings || {}) }
      };
      if (!merged.players[merged.currentPlayerId]) {
        const firstId = Object.keys(merged.players)[0];
        merged.currentPlayerId = firstId || def.currentPlayerId;
        if (!firstId) merged.players = def.players;
      }
      return merged;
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
    this.state.settings.mute = !this.state.settings.mute;
    this._save();
    return this.state.settings.mute;
  }

  cycleSpeed(totalPresets = 3) {
    this.state.settings.speedIdx = (this.state.settings.speedIdx + 1) % totalPresets;
    this._save();
    return this.state.settings.speedIdx;
  }

  togglePractice() {
    this.state.settings.practiceMode = !this.state.settings.practiceMode;
    this._save();
    return this.state.settings.practiceMode;
  }

  getPlayers() {
    return Object.values(this.state.players).sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0));
  }

  getCurrentPlayer() {
    return this.state.players[this.state.currentPlayerId] || this.getPlayers()[0];
  }

  selectPlayer(id) {
    if (this.state.players[id]) {
      this.state.currentPlayerId = id;
      this._save();
    }
    return this.getCurrentPlayer();
  }

  createPlayer(name, avatar = AVATARS[0]) {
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
    const p = this.getCurrentPlayer();
    if (!p) return;

    p.bestByShard[shardKey] = Math.max(p.bestByShard[shardKey] || 0, score);
    p.starsByShard[shardKey] = Math.max(p.starsByShard[shardKey] || 0, stars);

    for (const r of results) {
      const entry = p.mastery[r.id] || { ok: 0, miss: 0 };
      if (r.correct) entry.ok += 1;
      else entry.miss += 1;
      p.mastery[r.id] = entry;
    }
    this._save();
  }

  getShardProgress(shardKey) {
    const p = this.getCurrentPlayer();
    return {
      bestScore: p?.bestByShard?.[shardKey] || 0,
      stars: p?.starsByShard?.[shardKey] || 0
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
