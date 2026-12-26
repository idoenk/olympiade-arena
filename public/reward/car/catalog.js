/**
 * Shared 3D Car Garage catalog, track biome configurations, and pure math/texture helpers.
 * Reusable across Garage, Circuit Race, and future Three.js car game modes.
 */

export const GARAGE_CATALOG = {
  bodies: [
    { id: "racer", label: "Mobil Balap", cost: 0, icon: "🏎️" },
    { id: "buggy", label: "Buggy Gurun", cost: 200, icon: "🚙" },
    { id: "police", label: "Mobil Polisi", cost: 240, icon: "🚓" },
    { id: "firetruck", label: "Truk Pemadam", cost: 260, icon: "🚒" },
    { id: "ambulance", label: "Ambulans", cost: 280, icon: "🚑" },
    { id: "truck", label: "Truk Monster", cost: 320, icon: "🛻" },
    { id: "formula", label: "Mobil Formula", cost: 360, icon: "🏁" }
  ],
  colors: [
    { id: "#e53935", label: "Merah", cost: 0 },
    { id: "#1e6fe8", label: "Biru", cost: 0 },
    { id: "#ff6d00", label: "Oranye", cost: 80 },
    { id: "#43a047", label: "Hijau", cost: 80 },
    { id: "#9c27b0", label: "Ungu", cost: 100 },
    { id: "#ffd23f", label: "Emas", cost: 140 },
    { id: "#00bcd4", label: "Toska", cost: 100 },
    { id: "#ec407a", label: "Pink", cost: 100 },
    { id: "#263238", label: "Hitam", cost: 140 },
    { id: "#eceff1", label: "Putih", cost: 100 }
  ],
  wheels: [
    { id: "standard", label: "Standar", cost: 0 },
    { id: "sport", label: "Velg Sport", cost: 120 },
    { id: "monster", label: "Ban Besar", cost: 180 },
    { id: "gold", label: "Velg Emas", cost: 240 }
  ],
  accessories: [
    { id: "none", label: "Polos", cost: 0 },
    { id: "spoiler", label: "Sayap Turbo", cost: 140 },
    { id: "dino-horns", label: "Tanduk Dino", cost: 180 },
    { id: "siren", label: "Sirine", cost: 200 },
    { id: "rocket", label: "Roket Mini", cost: 260 },
    { id: "star-crest", label: "Bintang Juara", cost: 300 }
  ],
  biomes: [
    { id: "jungle", label: "Lembah Rimba", cost: 0, icon: "🌴", laps: 2, badge: "2 Lap" },
    { id: "desert", label: "Ngarai Gurun", cost: 180, icon: "🏜️", laps: 2, badge: "2 Lap" },
    { id: "beach", label: "Pantai Cerah", cost: 220, icon: "🏖️", laps: 2, badge: "2 Lap" },
    { id: "volcano", label: "Gunung Berapi", cost: 280, icon: "🌋", laps: 2, badge: "2 Lap · 🚇" },
    { id: "castle", label: "Kastil Malam", cost: 340, icon: "🏰", laps: 3, badge: "3 Lap · 🌫️" },
    { id: "snow", label: "Puncak Salju", cost: 380, icon: "❄️", laps: 3, badge: "3 Lap · ❄️🚇" },
    { id: "city", label: "Kota Neon", cost: 420, icon: "🌆", laps: 3, badge: "3 Lap · 🌧️🚇" },
    { id: "crystal", label: "Gua Kristal", cost: 480, icon: "💎", laps: 3, badge: "3 Lap · 🚇✨" }
  ]
};

export const BIOME_CONFIGS = {
  jungle: {
    skyTop: 0x1f7ae0,
    skyBot: 0xcdefff,
    fog: 0xbfe6f7,
    ground: 0x5fb94e,
    hemi: [0xffffff, 0x4a6e2a, 1.05],
    sun: 0xfff3d6,
    sunI: 0.85,
    track: "#475569",
    centerLine: "#f8fafc",
    curb: ["#e53935", "#ffffff"],
    wallColor: 0x334155,
    pillar: 0xd9d2c3,
    seed: 11,
    laps: 2,
    maxCoins: 300,
    aiBaseRange: [28.0, 33.2],
    rivalCount: 1,
    obstacleCount: 8,
    containerCount: [1, 1],
    movingObsRatio: 0.25,
    dodgeSkill: 0.65,
    shape: { k: 12, rBase: 122, rx: 1.24, rz: 1.0, h2: 0.14, h3: 0.07, h4: 0.0, yBase: 10, yAmp1: 4.5, yAmp2: 1.8 },
    tunnels: [],
    weather: null,
    isNight: false
  },
  desert: {
    skyTop: 0xf27a2c,
    skyBot: 0xffe5a6,
    fog: 0xffd9a0,
    ground: 0xe2b26b,
    hemi: [0xfff1dc, 0x8a5a2a, 1.05],
    sun: 0xffe2b0,
    sunI: 0.9,
    track: "#c97a3d",
    centerLine: "#fef3c7",
    curb: null,
    border: "#8c4a1c",
    wallColor: 0x9a5526,
    pillar: 0xc98b56,
    seed: 23,
    laps: 2,
    maxCoins: 300,
    aiBaseRange: [28.8, 34.0],
    rivalCount: 1,
    obstacleCount: 9,
    containerCount: [1, 2],
    movingObsRatio: 0.3,
    dodgeSkill: 0.66,
    shape: { k: 14, rBase: 126, rx: 1.32, rz: 0.94, h2: 0.19, h3: 0.09, h4: 0.03, yBase: 11, yAmp1: 6.0, yAmp2: 2.2 },
    tunnels: [],
    weather: { type: "dust", color: 0xfde68a, count: 90, fogNear: 200, fogFar: 1100 },
    isNight: false
  },
  beach: {
    skyTop: 0x0ea5e9,
    skyBot: 0xe0f7ff,
    fog: 0xc7f0ff,
    ground: 0xf4d58d,
    hemi: [0xffffff, 0x38bdf8, 1.05],
    sun: 0xfff7d6,
    sunI: 0.92,
    track: "#64748b",
    centerLine: "#fef08a",
    curb: ["#0284c7", "#ffffff"],
    wallColor: 0x0369a1,
    pillar: 0xe2e8f0,
    seed: 31,
    laps: 2,
    maxCoins: 300,
    aiBaseRange: [29.5, 34.6],
    rivalCount: 1,
    obstacleCount: 9,
    containerCount: [1, 2],
    movingObsRatio: 0.35,
    dodgeSkill: 0.67,
    shape: { k: 14, rBase: 124, rx: 1.18, rz: 1.12, h2: 0.15, h3: 0.14, h4: 0.04, yBase: 10, yAmp1: 5.0, yAmp2: 2.8 },
    tunnels: [],
    weather: null,
    isNight: false
  },
  volcano: {
    skyTop: 0x2a0707,
    skyBot: 0xff6a33,
    fog: 0x803020,
    ground: 0x3d2b29,
    hemi: [0xffd0b0, 0x401010, 0.95],
    sun: 0xffa070,
    sunI: 0.8,
    track: "#3b2f2f",
    centerLine: "#fb923c",
    curb: ["#ff6d00", "#1c1917"],
    wallColor: 0x4a251c,
    pillar: 0x5a4442,
    seed: 37,
    laps: 2,
    maxCoins: 300,
    aiBaseRange: [30.2, 35.2],
    rivalCount: 2,
    obstacleCount: 10,
    containerCount: [1, 2],
    movingObsRatio: 0.4,
    dodgeSkill: 0.68,
    shape: { k: 14, rBase: 126, rx: 1.26, rz: 1.04, h2: 0.21, h3: 0.11, h4: 0.05, yBase: 12, yAmp1: 6.5, yAmp2: 2.5 },
    tunnels: [{ startFrac: 0.42, endFrac: 0.51, style: "lava" }],
    weather: { type: "embers", color: 0xff7a1a, count: 130, fogNear: 165, fogFar: 820 },
    isNight: false
  },
  castle: {
    skyTop: 0x0a0320,
    skyBot: 0x5a2a8c,
    fog: 0x2c1648,
    ground: 0x2e2340,
    hemi: [0xd9c8ff, 0x201030, 0.9],
    sun: 0xc9b8ff,
    sunI: 0.65,
    track: "#43385b",
    centerLine: "#e9d5ff",
    curb: null,
    border: "#7c3aed",
    wallColor: 0x35284d,
    pillar: 0x4b3d63,
    seed: 51,
    laps: 3,
    maxCoins: 400,
    aiBaseRange: [30.8, 35.8],
    rivalCount: 2,
    obstacleCount: 10,
    containerCount: [2, 2],
    movingObsRatio: 0.45,
    dodgeSkill: 0.69,
    shape: { k: 16, rBase: 118, rx: 1.22, rz: 1.08, h2: 0.22, h3: 0.13, h4: 0.06, yBase: 11, yAmp1: 5.5, yAmp2: 3.0 },
    tunnels: [],
    weather: { type: "fireflies", color: 0xd8b4fe, count: 105, fogNear: 125, fogFar: 640 },
    isNight: true
  },
  snow: {
    skyTop: 0x1d4ed8,
    skyBot: 0xe0f2fe,
    fog: 0xdbeafe,
    ground: 0xeff6ff,
    hemi: [0xffffff, 0x93c5fd, 1.08],
    sun: 0xf8fafc,
    sunI: 0.88,
    track: "#527196",
    centerLine: "#f8fafc",
    curb: ["#38bdf8", "#f8fafc"],
    wallColor: 0x7dd3fc,
    pillar: 0x94a3b8,
    seed: 67,
    laps: 3,
    maxCoins: 400,
    aiBaseRange: [31.2, 36.2],
    rivalCount: 2,
    obstacleCount: 11,
    containerCount: [2, 2],
    movingObsRatio: 0.45,
    dodgeSkill: 0.7,
    shape: { k: 16, rBase: 120, rx: 1.3, rz: 0.98, h2: 0.24, h3: 0.12, h4: 0.06, yBase: 12, yAmp1: 7.0, yAmp2: 2.8 },
    tunnels: [{ startFrac: 0.36, endFrac: 0.48, style: "ice" }],
    weather: { type: "snow", color: 0xffffff, count: 175, fogNear: 135, fogFar: 680 },
    isNight: false
  },
  city: {
    skyTop: 0x090d24,
    skyBot: 0x1e2952,
    fog: 0x172042,
    ground: 0x111827,
    hemi: [0xc7d2fe, 0x1e1b4b, 0.92],
    sun: 0x93c5fd,
    sunI: 0.7,
    track: "#262d3d",
    centerLine: "#38f2ff",
    curb: ["#00e5ff", "#ec407a"],
    wallColor: 0x1e293b,
    pillar: 0x334155,
    seed: 83,
    laps: 3,
    maxCoins: 400,
    aiBaseRange: [31.8, 36.6],
    rivalCount: 2,
    obstacleCount: 11,
    containerCount: [2, 3],
    movingObsRatio: 0.5,
    dodgeSkill: 0.71,
    shape: { k: 16, rBase: 120, rx: 1.28, rz: 1.06, h2: 0.23, h3: 0.15, h4: 0.07, yBase: 13, yAmp1: 5.5, yAmp2: 2.4 },
    tunnels: [
      { startFrac: 0.23, endFrac: 0.34, style: "neon" },
      { startFrac: 0.67, endFrac: 0.79, style: "neon" }
    ],
    weather: { type: "rain", color: 0xbae6fd, count: 150, fogNear: 120, fogFar: 580 },
    isNight: true
  },
  crystal: {
    skyTop: 0x120626,
    skyBot: 0x4c1d95,
    fog: 0x2e1065,
    ground: 0x1b1033,
    hemi: [0xf5d0fe, 0x2e1065, 0.94],
    sun: 0xe879f9,
    sunI: 0.72,
    track: "#2f224d",
    centerLine: "#f0abfc",
    curb: null,
    border: "#c084fc",
    wallColor: 0x581c87,
    pillar: 0x4c1d95,
    seed: 97,
    laps: 3,
    maxCoins: 400,
    aiBaseRange: [32.2, 37.0],
    rivalCount: 2,
    obstacleCount: 12,
    containerCount: [2, 3],
    movingObsRatio: 0.55,
    dodgeSkill: 0.72,
    shape: { k: 16, rBase: 122, rx: 1.25, rz: 1.12, h2: 0.25, h3: 0.15, h4: 0.08, yBase: 12, yAmp1: 6.8, yAmp2: 3.2 },
    tunnels: [{ startFrac: 0.29, endFrac: 0.51, style: "crystal" }],
    weather: { type: "sparkles", color: 0xf0abfc, count: 135, fogNear: 115, fogFar: 560 },
    isNight: true
  }
};

export const AI_COLORS = [0xe53935, 0x1e6fe8, 0xffc107, 0x43a047, 0x9c27b0, 0xff6d00, 0x00bcd4, 0xf06292];
export const AI_STYLES = ["racer", "police", "truck", "buggy", "formula", "racer"];

export const rand = (a, b) => a + Math.random() * (b - a);
export const pick = (a) => a[Math.floor(Math.random() * a.length)];
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt));

export function wrapDelta(a, b, L) {
  return ((((a - b) % L) + L * 1.5) % L) - L * 0.5;
}

export function seededRng(seed) {
  return function () {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function canvasTex(w, h, draw, THREE = window.THREE) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  draw(c.getContext("2d"), w, h);
  const t = new THREE.CanvasTexture(c);
  t.anisotropy = 4;
  return t;
}
