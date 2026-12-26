/**
 * Offline 3D Car Garage & Circuit Race module powered by self-hosted Three.js r128.
 * Features:
 * - 3D Car Customizer (bodies, colors, wheels, roof accessories, 5 track biomes)
 * - Transparent PNG 3D car snapshot export to IndexedDB for Story Studio stickers
 * - Pure arcade Circuit Race with AI cars, Nitro pads, and Timezone-style 360° Drift Takedown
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

const BIOME_CONFIGS = {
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

const AI_COLORS = [0xe53935, 0x1e6fe8, 0xffc107, 0x43a047, 0x9c27b0, 0xff6d00, 0x00bcd4, 0xf06292];
const AI_STYLES = ["racer", "police", "truck", "buggy", "formula", "racer"];

const rand = (a, b) => a + Math.random() * (b - a);
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
const damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt));

function seededRng(seed) {
  return function () {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function canvasTex(w, h, draw) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  draw(c.getContext("2d"), w, h);
  const t = new window.THREE.CanvasTexture(c);
  t.anisotropy = 4;
  return t;
}

function midiToHz(n) {
  return 440 * Math.pow(2, (n - 69) / 12);
}

const BGM_TRACKS = {
  garage: {
    bpm: 108,
    leadType: "triangle",
    leadVol: 0.32,
    bassVol: 0.4,
    mel: [
      60, 0, 64, 67, 69, 0, 67, 64,
      62, 0, 65, 69, 67, 0, 64, 62,
      60, 0, 64, 67, 72, 0, 71, 69,
      67, 65, 64, 62, 60, 0, 0, 0
    ],
    bass: [48, 48, 55, 48, 50, 50, 55, 50, 48, 48, 53, 53, 43, 47, 48, 48]
  },
  race: {
    bpm: 144,
    leadType: "square",
    leadVol: 0.12,
    bassVol: 0.24,
    mel: [
      72, 72, 76, 79, 84, 0, 79, 76,
      74, 77, 81, 79, 76, 74, 72, 0,
      72, 76, 79, 84, 86, 0, 84, 81,
      79, 77, 76, 74, 72, 0, 79, 0
    ],
    bass: [48, 55, 52, 55, 50, 57, 53, 57, 48, 55, 52, 55, 43, 50, 47, 50]
  }
};

function createRaceAudio(store) {
  let ctx = null;
  let out = null;
  let sfxGain = null;
  let musGain = null;
  let eng = null;
  let noiseBuf = null;
  let bgmMode = "off"; // "off" | "garage" | "race"
  let bgmPaused = false;
  let bgmStep = 0;
  let bgmNext = 0;
  let bgmTimer = null;

  const isMuted = () => Boolean(store?.getSettings?.().mute);
  const targetMusGain = () => (bgmMode === "garage" ? 0.34 : 0.22);

  function applyMuteState() {
    if (!ctx || !out) return;
    const muted = isMuted() || bgmPaused;
    const t = ctx.currentTime;
    out.gain.setTargetAtTime(isMuted() ? 0 : 0.85, t, 0.03);
    if (musGain) {
      musGain.gain.setTargetAtTime(!muted && bgmMode !== "off" ? targetMusGain() : 0, t, 0.06);
    }
    if (eng && (isMuted() || bgmPaused)) {
      eng.g.gain.setTargetAtTime(0, t, 0.03);
    }
  }

  function tickBgm() {
    if (!ctx || ctx.state !== "running" || isMuted() || bgmPaused || bgmMode === "off") return;
    const track = BGM_TRACKS[bgmMode];
    if (!track) return;
    const stepDur = 60 / track.bpm / 2;
    if (bgmNext < ctx.currentTime) bgmNext = ctx.currentTime + 0.04;
    while (bgmNext < ctx.currentTime + 0.18) {
      const i = bgmStep % track.mel.length;
      const note = track.mel[i];
      if (note) {
        tone(midiToHz(note), stepDur * 0.85, track.leadType, track.leadVol, 0, bgmNext - ctx.currentTime, musGain);
      }
      if (i % 2 === 0) {
        const b = track.bass[(i / 2) % track.bass.length];
        tone(midiToHz(b - 12), stepDur * 1.5, "triangle", track.bassVol, 0, bgmNext - ctx.currentTime, musGain);
      }
      if (i % 4 === 2 && noiseBuf) {
        const n = ctx.createBufferSource();
        n.buffer = noiseBuf;
        const hp = ctx.createBiquadFilter();
        hp.type = "highpass";
        hp.frequency.value = 6800;
        const g = ctx.createGain();
        g.gain.setValueAtTime(bgmMode === "race" ? 0.16 : 0.08, bgmNext);
        g.gain.exponentialRampToValueAtTime(0.001, bgmNext + 0.045);
        n.connect(hp);
        hp.connect(g);
        g.connect(musGain);
        n.start(bgmNext, Math.random());
        n.stop(bgmNext + 0.06);
      }
      bgmStep += 1;
      bgmNext += stepDur;
    }
  }

  function init() {
    if (isMuted()) {
      applyMuteState();
      return;
    }
    if (ctx) {
      if (ctx.state === "suspended") ctx.resume().catch(() => {});
      applyMuteState();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    try {
      ctx = new AC();
      out = ctx.createGain();
      out.gain.value = isMuted() ? 0 : 0.85;
      out.connect(ctx.destination);

      sfxGain = ctx.createGain();
      sfxGain.gain.value = 0.95;
      sfxGain.connect(out);

      musGain = ctx.createGain();
      musGain.gain.value = !isMuted() && !bgmPaused && bgmMode !== "off" ? targetMusGain() : 0;
      musGain.connect(out);

      const len = ctx.sampleRate * 1.5;
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      noiseBuf = buf;

      const o1 = ctx.createOscillator();
      const o2 = ctx.createOscillator();
      const lp = ctx.createBiquadFilter();
      const g = ctx.createGain();
      o1.type = "sawtooth";
      o2.type = "square";
      o1.frequency.value = 48;
      o2.frequency.value = 24;
      lp.type = "lowpass";
      lp.frequency.value = 480;
      g.gain.value = 0;
      o1.connect(lp);
      o2.connect(lp);
      lp.connect(g);
      g.connect(sfxGain);
      o1.start();
      o2.start();
      eng = { o1, o2, lp, g };

      bgmNext = ctx.currentTime + 0.08;
      if (!bgmTimer) {
        bgmTimer = setInterval(tickBgm, 60);
      }
    } catch {
      ctx = null;
    }
  }

  function tone(f, dur, type = "sine", vol = 0.2, f2 = 0, delay = 0, dest = null) {
    if (!ctx || isMuted()) return;
    const t = ctx.currentTime + Math.max(0, delay);
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f, t);
    if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g);
    g.connect(dest || sfxGain || out);
    o.start(t);
    o.stop(t + dur + 0.04);
  }

  function noise(dur, f, vol, f2 = 0) {
    if (!ctx || !noiseBuf || isMuted()) return;
    const t = ctx.currentTime;
    const n = ctx.createBufferSource();
    n.buffer = noiseBuf;
    const fl = ctx.createBiquadFilter();
    fl.type = "bandpass";
    fl.frequency.setValueAtTime(f, t);
    if (f2) fl.frequency.exponentialRampToValueAtTime(f2, t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    n.connect(fl);
    fl.connect(g);
    g.connect(sfxGain || out);
    n.start(t);
    n.stop(t + dur + 0.04);
  }

  return {
    init,
    setBgmMode(mode) {
      const next = mode === "garage" || mode === "race" ? mode : "off";
      if (bgmMode !== next) {
        bgmMode = next;
        bgmStep = 0;
        if (ctx) bgmNext = ctx.currentTime + 0.05;
      }
      applyMuteState();
    },
    setPaused(p) {
      bgmPaused = Boolean(p);
      applyMuteState();
      if (ctx) {
        if (bgmPaused && ctx.state === "running") {
          ctx.suspend().catch(() => {});
        } else if (!bgmPaused && !isMuted() && ctx.state === "suspended") {
          ctx.resume().catch(() => {});
        }
      }
    },
    syncMute() {
      if (!isMuted() && !bgmPaused && !ctx) {
        init();
      }
      applyMuteState();
      if (ctx) {
        if (isMuted() && ctx.state === "running") {
          ctx.suspend().catch(() => {});
        } else if (!isMuted() && !bgmPaused && ctx.state === "suspended") {
          ctx.resume().catch(() => {});
        }
      }
    },
    stopAll() {
      bgmMode = "off";
      bgmPaused = true;
      if (ctx && out) {
        out.gain.setValueAtTime(0, ctx.currentTime);
      }
      if (ctx && eng) {
        eng.g.gain.setValueAtTime(0, ctx.currentTime);
      }
      if (ctx && ctx.state === "running") {
        ctx.suspend().catch(() => {});
      }
    },
    engine(on, speed) {
      if (!ctx || !eng) return;
      const active = on && !isMuted() && !bgmPaused;
      const t = ctx.currentTime;
      const f = 42 + speed * 2.8;
      eng.o1.frequency.setTargetAtTime(f, t, 0.1);
      eng.o2.frequency.setTargetAtTime(f * 0.5 + 2, t, 0.1);
      eng.lp.frequency.setTargetAtTime(360 + speed * 12, t, 0.15);
      eng.g.gain.setTargetAtTime(active ? 0.04 : 0, t, 0.12);
    },
    countdownBeep(isGo = false) {
      init();
      if (isGo) {
        tone(880, 0.28, "triangle", 0.22, 0, 0);
        tone(1174, 0.32, "triangle", 0.18, 0, 0.06);
      } else {
        tone(440, 0.16, "square", 0.12, 0, 0);
      }
    },
    horn() {
      init();
      tone(392, 0.14, "square", 0.07, 0, 0);
      tone(494, 0.14, "square", 0.07, 0, 0.18);
    },
    carHorn() {
      init();
      // Fun dual-tone "TIN-TIN!" car horn
      tone(440, 0.14, "sawtooth", 0.12, 435, 0);
      tone(554.37, 0.14, "triangle", 0.14, 548, 0);
      tone(440, 0.2, "sawtooth", 0.12, 434, 0.16);
      tone(554.37, 0.2, "triangle", 0.14, 548, 0.16);
    },
    boost() {
      init();
      noise(0.55, 500, 0.28, 3200);
      tone(200, 0.45, "sawtooth", 0.08, 880);
    },
    jump() {
      init();
      tone(180, 0.32, "sine", 0.24, 680);
      tone(680, 0.18, "triangle", 0.12, 960, 0.12);
    },
    spin() {
      init();
      noise(0.35, 1800, 0.25, 600);
      tone(320, 0.32, "triangle", 0.14, 960);
    },
    takedown() {
      init();
      noise(0.35, 1400, 0.45, 260);
      tone(180, 0.22, "square", 0.14, 70);
      tone(660, 0.18, "triangle", 0.16, 990, 0.08);
    },
    bump() {
      init();
      noise(0.22, 1200, 0.3, 300);
      tone(140, 0.16, "square", 0.1, 65);
    },
    crash() {
      init();
      noise(0.32, 1600, 0.42, 240);
      tone(140, 0.22, "square", 0.14, 55);
    },
    roar() {
      init();
      noise(0.55, 700, 0.38, 200);
      tone(120, 0.45, "sawtooth", 0.16, 48);
    },
    coin() {
      init();
      tone(880, 0.1, "triangle", 0.16, 0, 0);
      tone(1318, 0.18, "triangle", 0.16, 0, 0.07);
    },
    finishFanfare() {
      init();
      [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
        tone(f, i === 3 ? 0.45 : 0.16, "triangle", 0.2, 0, i * 0.11);
      });
    },
    destroy() {
      bgmMode = "off";
      bgmPaused = true;
      if (bgmTimer) {
        clearInterval(bgmTimer);
        bgmTimer = null;
      }
      if (eng && ctx) {
        eng.g.gain.setTargetAtTime(0, ctx.currentTime, 0.02);
      }
      if (ctx && typeof ctx.close === "function") {
        ctx.close().catch(() => {});
      }
      ctx = null;
      eng = null;
    }
  };
}

export function mountGarageRace({
  container,
  store,
  storyStore,
  onCoinsChange,
  onSnapshotSaved,
  onTimerPauseChange
} = {}) {
  const THREE = window.THREE;
  if (!THREE || !container) {
    if (container) {
      container.innerHTML =
        '<p class="rw-error">Engine 3D tidak tersedia di perangkat ini.</p>';
    }
    return {
      setActive() {},
      setPaused() {},
      syncMute() {},
      stopAudio() {},
      shouldPauseTimer: () => true,
      getSubMode: () => "garage",
      refresh() {},
      destroy() {}
    };
  }

  const V3 = THREE.Vector3;
  const raceAudio = createRaceAudio(store);
  const _mats = {};
  const SWAY = { value: 0 };

  function mat(c, opt) {
    const k = `${c}|${opt || ""}`;
    if (_mats[k]) return _mats[k];
    let m;
    if (opt === "shiny") {
      m = new THREE.MeshPhongMaterial({ color: c, shininess: 90, specular: 0x777777 });
    } else if (opt === "glow") {
      m = new THREE.MeshBasicMaterial({ color: c });
    } else if (opt === "flat") {
      m = new THREE.MeshPhongMaterial({ color: c, flatShading: true, shininess: 12, specular: 0x222222 });
    } else if (opt === "sway") {
      m = new THREE.MeshLambertMaterial({ color: c });
      m.onBeforeCompile = (sh) => {
        sh.uniforms.uTime = SWAY;
        sh.vertexShader =
          "uniform float uTime;\n" +
          sh.vertexShader.replace(
            "#include <begin_vertex>",
            "#include <begin_vertex>\nfloat sw=sin(uTime*1.7+position.x*0.06+position.z*0.045);float hh=max(0.0,position.y-1.5);transformed.x+=sw*hh*0.04;transformed.z+=cos(uTime*1.3+position.x*0.05)*hh*0.025;"
          );
      };
    } else if (opt === "dbl") {
      m = new THREE.MeshLambertMaterial({ color: c, side: THREE.DoubleSide });
    } else {
      m = new THREE.MeshLambertMaterial({ color: c });
    }
    _mats[k] = m;
    return m;
  }

  const GEO = {
    box: new THREE.BoxGeometry(1, 1, 1),
    sph: new THREE.SphereGeometry(1, 16, 12),
    sphLo: new THREE.SphereGeometry(1, 8, 6),
    cyl: new THREE.CylinderGeometry(1, 1, 1, 16),
    cylLo: new THREE.CylinderGeometry(1, 1, 1, 7),
    cylT: new THREE.CylinderGeometry(0.6, 1, 1, 7),
    cone: new THREE.ConeGeometry(1, 1, 12),
    coneLo: new THREE.ConeGeometry(1, 1, 6),
    dod: new THREE.DodecahedronGeometry(1, 0),
    oct: new THREE.OctahedronGeometry(1, 0),
    plane: new THREE.PlaneGeometry(1, 1),
    vol: new THREE.CylinderGeometry(0.2, 1, 1, 9)
  };

  function mk(g, c, parent, sx, sy, sz, x, y, z, opt) {
    const m = new THREE.Mesh(
      typeof g === "string" ? GEO[g] : g,
      c && c.isMaterial ? c : mat(c, opt)
    );
    m.scale.set(sx, sy === undefined ? sx : sy, sz === undefined ? sx : sz);
    m.position.set(x || 0, y || 0, z || 0);
    if (parent) parent.add(m);
    return m;
  }

  const DOT_TEX = canvasTex(64, 64, (x) => {
    const g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, "rgba(255,255,255,1)");
    g.addColorStop(0.45, "rgba(255,255,255,.75)");
    g.addColorStop(1, "rgba(255,255,255,0)");
    x.fillStyle = g;
    x.fillRect(0, 0, 64, 64);
  });

  const SHADOW_MAT = new THREE.MeshBasicMaterial({
    map: canvasTex(64, 64, (x) => {
      const g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
      g.addColorStop(0, "rgba(0,0,0,.55)");
      g.addColorStop(1, "rgba(0,0,0,0)");
      x.fillStyle = g;
      x.fillRect(0, 0, 64, 64);
    }),
    transparent: true,
    depthWrite: false
  });

  const _ni = new Map();
  class Batch {
    constructor() {
      this.parts = new Map();
      this.m = new THREE.Matrix4();
      this.q = new THREE.Quaternion();
      this.e = new THREE.Euler();
    }
    add(g, color, opt, x, y, z, sx, sy, sz, rx = 0, ry = 0, rz = 0) {
      const key = `${color}|${opt || ""}`;
      if (!this.parts.has(key)) this.parts.set(key, []);
      this.q.setFromEuler(this.e.set(rx, ry, rz));
      this.m.compose(new V3(x, y, z), this.q, new V3(sx, sy, sz));
      this.parts.get(key).push([g, this.m.clone()]);
    }
    build(parent) {
      for (const [key, list] of this.parts) {
        let count = 0;
        const gs = list.map(([g, m]) => {
          let base = GEO[g];
          if (base.index) {
            if (!_ni.has(base)) _ni.set(base, base.toNonIndexed());
            base = _ni.get(base);
          }
          const ng = base.clone();
          ng.applyMatrix4(m);
          count += ng.attributes.position.count;
          return ng;
        });
        const pos = new Float32Array(count * 3);
        const nor = new Float32Array(count * 3);
        let o = 0;
        for (const g of gs) {
          pos.set(g.attributes.position.array, o * 3);
          nor.set(g.attributes.normal.array, o * 3);
          o += g.attributes.position.count;
          g.dispose();
        }
        const bg = new THREE.BufferGeometry();
        bg.setAttribute("position", new THREE.BufferAttribute(pos, 3));
        bg.setAttribute("normal", new THREE.BufferAttribute(nor, 3));
        bg.computeBoundingSphere();
        const [c, opt] = key.split("|");
        parent.add(new THREE.Mesh(bg, mat(+c, opt || undefined)));
      }
    }
  }

  function makeCar(cfg, { flames = false, shadow = true, headlights = false } = {}) {
    const style = cfg.body || "racer";
    const color = new THREE.Color(cfg.primaryColor || "#e53935").getHex();
    const accent = new THREE.Color(cfg.accentColor || "#ffd23f").getHex();
    const wheelStyle = cfg.wheelStyle || "standard";
    const accessory = cfg.accessory || "none";

    const g = new THREE.Group();
    const body = new THREE.Group();
    g.add(body);
    const cm = mat(color, "shiny");
    const am = mat(accent, "shiny");
    const glass = mat(0x1b2a4a, "shiny");
    const dark = mat(0x222428);

    let wr = 0.52;
    let ww = 0.46;
    let wx = 1.12;
    let wz = 1.38;
    let zf = -2.1;
    let zb = 2.1;
    let yl = 0.7;
    let roofY = 1.56;

    if (style === "truck") {
      wr = 0.95;
      ww = 0.75;
      wx = 1.38;
      wz = 1.45;
      zf = -1.86;
      zb = 1.86;
      yl = 1.85;
      roofY = 2.86;
      mk("box", dark, body, 1.5, 0.35, 3.1, 0, 1.15, 0);
      mk("box", cm, body, 2.25, 0.75, 3.7, 0, 1.75, 0);
      mk("box", am, body, 2.28, 0.16, 3.74, 0, 1.55, 0);
      mk("box", glass, body, 1.85, 0.62, 1.4, 0, 2.42, 0.25);
      mk("box", cm, body, 1.95, 0.14, 1.5, 0, 2.78, 0.25);
      mk("box", mat(0xc8c8c8, "shiny"), body, 2.35, 0.3, 0.3, 0, 1.45, -1.95);
    } else if (style === "buggy") {
      wr = 0.66;
      ww = 0.55;
      wx = 1.18;
      wz = 1.32;
      zf = -1.75;
      zb = 1.75;
      yl = 0.95;
      roofY = 2.42;
      mk("box", cm, body, 1.95, 0.55, 3.5, 0, 0.92, 0);
      mk("box", am, body, 1.98, 0.14, 3.54, 0, 1.1, 0);
      mk("box", cm, body, 1.55, 0.42, 1.25, 0, 1.3, -1.0);
      mk("box", dark, body, 1.3, 0.7, 0.9, 0, 1.45, 0.55);
      const cage = mat(0xe0e0e0, "shiny");
      for (const sx of [-0.78, 0.78]) {
        const a = mk("cyl", cage, body, 0.08, 1.35, 0.08, sx, 1.75, -0.1);
        a.rotation.x = -0.45;
        mk("cyl", cage, body, 0.08, 1.25, 0.08, sx, 1.75, 1.0);
      }
      const top = mk("cyl", cage, body, 0.08, 1.6, 0.08, 0, 2.35, 0.55);
      top.rotation.z = Math.PI / 2;
    } else if (style === "firetruck") {
      wr = 0.62;
      ww = 0.52;
      wx = 1.18;
      wz = 1.62;
      zf = -2.38;
      zb = 2.48;
      yl = 0.96;
      roofY = 2.38;
      const chrome = mat(0xe2e8f0, "shiny");
      const white = mat(0xf8fafc, "shiny");
      // Chassis & chrome front bumper
      mk("box", dark, body, 1.95, 0.34, 4.7, 0, 0.62, 0.05);
      mk("box", chrome, body, 2.32, 0.32, 0.28, 0, 0.72, -2.32);
      // Cab & windshield
      mk("box", cm, body, 2.18, 1.48, 1.55, 0, 1.48, -1.55);
      mk("box", glass, body, 1.92, 0.62, 0.12, 0, 1.72, -2.31);
      mk("box", chrome, body, 1.45, 0.42, 0.08, 0, 1.08, -2.34);
      // Long fire engine rear body + side compartments & stripe
      mk("box", cm, body, 2.24, 1.38, 3.15, 0, 1.44, 0.85);
      mk("box", white, body, 2.28, 0.2, 4.72, 0, 1.16, 0.06);
      for (const sx of [-1.14, 1.14]) {
        mk("box", chrome, body, 0.06, 0.68, 0.95, sx, 1.36, 0.15);
        mk("box", chrome, body, 0.06, 0.68, 0.95, sx, 1.36, 1.45);
      }
      // Roof ladder rack (rails + rungs)
      const ladder = new THREE.Group();
      ladder.position.set(0, 2.36, 0.65);
      ladder.rotation.x = 0.05;
      body.add(ladder);
      for (const sx of [-0.46, 0.46]) {
        mk("box", chrome, ladder, 0.12, 0.12, 3.3, sx, 0, 0);
      }
      for (let r = -1.35; r <= 1.35; r += 0.54) {
        mk("box", chrome, ladder, 0.92, 0.08, 0.08, 0, 0, r);
      }
      // Emergency roof beacons on cab
      mk("box", mat(0xff1744, "glow"), body, 0.46, 0.24, 0.34, -0.52, 2.34, -1.62);
      mk("box", mat(0x2979ff, "glow"), body, 0.46, 0.24, 0.34, 0.52, 2.34, -1.62);
    } else if (style === "police") {
      wr = 0.54;
      ww = 0.46;
      wx = 1.14;
      wz = 1.42;
      zf = -2.18;
      zb = 2.18;
      yl = 0.72;
      roofY = 1.62;
      const white = mat(0xf8fafc, "shiny");
      // Sleek cruiser body with white side doors & roof
      mk("box", cm, body, 2.12, 0.56, 4.28, 0, 0.68, 0);
      mk("box", white, body, 2.16, 0.46, 1.68, 0, 0.72, 0.15);
      const hood = mk("box", cm, body, 1.92, 0.26, 1.55, 0, 0.98, -1.2);
      hood.rotation.x = 0.08;
      mk("box", glass, body, 1.68, 0.54, 1.72, 0, 1.24, 0.28);
      mk("box", white, body, 1.58, 0.14, 1.38, 0, 1.54, 0.3);
      // Front push bullbar
      mk("box", dark, body, 1.25, 0.42, 0.22, 0, 0.74, -2.22);
      mk("box", dark, body, 0.14, 0.56, 0.26, -0.55, 0.78, -2.22);
      mk("box", dark, body, 0.14, 0.56, 0.26, 0.55, 0.78, -2.22);
      // Police red-white-blue roof lightbar
      mk("box", dark, body, 1.18, 0.08, 0.34, 0, 1.64, 0.24);
      mk("box", mat(0xff1744, "glow"), body, 0.42, 0.2, 0.28, -0.34, 1.76, 0.24);
      mk("box", mat(0xffffff, "glow"), body, 0.26, 0.2, 0.28, 0, 1.76, 0.24);
      mk("box", mat(0x2979ff, "glow"), body, 0.42, 0.2, 0.28, 0.34, 1.76, 0.24);
    } else if (style === "ambulance") {
      wr = 0.58;
      ww = 0.48;
      wx = 1.16;
      wz = 1.48;
      zf = -2.22;
      zb = 2.24;
      yl = 0.85;
      roofY = 2.28;
      const white = mat(0xf8fafc, "shiny");
      const crossRed = mat(0xe53935, "glow");
      // Van chassis, cab & high patient box
      mk("box", white, body, 2.16, 1.05, 1.6, 0, 1.12, -1.35);
      mk("box", glass, body, 1.9, 0.58, 0.14, 0, 1.56, -2.08);
      mk("box", white, body, 2.24, 1.62, 2.85, 0, 1.44, 0.76);
      // Custom color accent stripe around ambulance
      mk("box", cm, body, 2.28, 0.28, 4.38, 0, 0.96, 0.02);
      // Red cross emblem on both sides and roof
      for (const sx of [-1.14, 1.14]) {
        mk("box", crossRed, body, 0.06, 0.72, 0.24, sx, 1.65, 0.75);
        mk("box", crossRed, body, 0.06, 0.24, 0.72, sx, 1.65, 0.75);
      }
      mk("box", crossRed, body, 0.78, 0.06, 0.26, 0, 2.27, 0.75);
      mk("box", crossRed, body, 0.26, 0.06, 0.78, 0, 2.27, 0.75);
      // Front roof emergency lightbar
      mk("box", mat(0xff1744, "glow"), body, 0.52, 0.2, 0.3, -0.42, 2.34, -0.62);
      mk("box", mat(0x2979ff, "glow"), body, 0.52, 0.2, 0.3, 0.42, 2.34, -0.62);
    } else if (style === "formula") {
      wr = 0.56;
      ww = 0.58;
      wx = 1.32;
      wz = 1.56;
      zf = -2.45;
      zb = 2.15;
      yl = 0.52;
      roofY = 1.28;
      // Wide low F1 front wing
      mk("box", am, body, 2.55, 0.1, 0.62, 0, 0.36, -2.28);
      for (const sx of [-1.25, 1.25]) {
        mk("box", cm, body, 0.1, 0.32, 0.68, sx, 0.46, -2.28);
      }
      // Tapered nose & central monocoque + sidepods
      mk("box", cm, body, 0.72, 0.38, 2.3, 0, 0.56, -1.15);
      mk("box", cm, body, 1.65, 0.44, 2.15, 0, 0.58, 0.35);
      mk("box", am, body, 1.7, 0.1, 1.9, 0, 0.82, 0.35);
      // Open cockpit, driver helmet & safety halo
      mk("box", dark, body, 0.74, 0.3, 1.0, 0, 0.84, 0.15);
      mk("sph", mat(0xffd23f, "shiny"), body, 0.28, 0.28, 0.32, 0, 1.05, 0.2);
      mk("box", cm, body, 0.56, 0.46, 0.9, 0, 1.06, 0.85);
      // Tall F1 rear wing
      for (const sx of [-0.95, 0.95]) {
        mk("box", dark, body, 0.1, 0.75, 0.55, sx, 1.02, 1.95);
      }
      mk("box", am, body, 2.15, 0.12, 0.52, 0, 1.38, 1.98);
      mk("box", cm, body, 2.15, 0.1, 0.34, 0, 1.18, 2.02);
    } else {
      mk("box", cm, body, 2.1, 0.55, 4.2, 0, 0.68, 0);
      const hood = mk("box", cm, body, 1.9, 0.3, 1.7, 0, 0.98, -1.1);
      hood.rotation.x = 0.1;
      mk("box", glass, body, 1.62, 0.52, 1.55, 0, 1.2, 0.4);
      mk("box", cm, body, 1.5, 0.12, 1.25, 0, 1.5, 0.45);
      mk("box", am, body, 0.55, 0.04, 4.24, 0, 0.97, 0);
      mk("box", dark, body, 0.14, 0.42, 0.22, -0.72, 1.15, 1.85);
      mk("box", dark, body, 0.14, 0.42, 0.22, 0.72, 1.15, 1.85);
      mk("box", am, body, 2.1, 0.1, 0.55, 0, 1.38, 1.9);
      mk("box", dark, body, 0.5, 0.3, 0.6, 0, 1.12, -0.7);
    }

    if (flames) {
      const fm = mat(0xffd23f, "shiny");
      const fo = mat(0xff4d00, "shiny");
      const fy =
        style === "truck"
          ? 1.75
          : style === "firetruck" || style === "ambulance"
            ? 1.12
            : style === "buggy"
              ? 0.92
              : style === "formula"
                ? 0.58
                : 0.68;
      const fx =
        style === "truck" || style === "firetruck" || style === "ambulance"
          ? 1.15
          : style === "formula"
            ? 0.88
            : style === "buggy"
              ? 0.99
              : 1.06;
      for (const sx of [-1, 1]) {
        for (let i = 0; i < 3; i++) {
          const f = mk("coneLo", i % 2 ? fo : fm, body, 0.04, 1.3 - i * 0.2, 0.24, sx * fx, fy, -1.1 + i * 0.5);
          f.rotation.x = Math.PI / 2;
        }
      }
    }

    // Roof accessories
    if (accessory === "spoiler") {
      mk("box", dark, body, 0.14, 0.55, 0.2, -0.75, roofY + 0.15, 1.55);
      mk("box", dark, body, 0.14, 0.55, 0.2, 0.75, roofY + 0.15, 1.55);
      mk("box", am, body, 2.35, 0.14, 0.65, 0, roofY + 0.45, 1.6);
    } else if (accessory === "dino-horns") {
      const horn = mat(0xfff8e1, "shiny");
      for (const sx of [-0.45, 0.45]) {
        const h = mk("cone", horn, body, 0.18, 0.85, 0.18, sx, roofY + 0.35, 0.2);
        h.rotation.x = -0.45;
        h.rotation.z = -sx * 0.35;
      }
    } else if (accessory === "siren") {
      mk("box", dark, body, 0.95, 0.12, 0.35, 0, roofY + 0.06, 0.35);
      mk("box", mat(0xff1744, "glow"), body, 0.38, 0.22, 0.3, -0.24, roofY + 0.2, 0.35);
      mk("box", mat(0x2979ff, "glow"), body, 0.38, 0.22, 0.3, 0.24, roofY + 0.2, 0.35);
    } else if (accessory === "rocket") {
      const rBody = mk("cyl", mat(0xeceff1, "shiny"), body, 0.24, 1.35, 0.24, 0, roofY + 0.25, 0.55);
      rBody.rotation.x = Math.PI / 2;
      const rNose = mk("cone", mat(0xe53935, "shiny"), body, 0.25, 0.45, 0.25, 0, roofY + 0.25, -0.32);
      rNose.rotation.x = -Math.PI / 2;
      const rFlame = mk("cone", mat(0xff9100, "glow"), body, 0.18, 0.5, 0.18, 0, roofY + 0.25, 1.42);
      rFlame.rotation.x = Math.PI / 2;
    } else if (accessory === "star-crest") {
      mk("cyl", mat(0xffd23f, "shiny"), body, 0.1, 0.35, 0.1, 0, roofY + 0.15, 0.35);
      const star = mk("oct", mat(0xffd23f, "glow"), body, 0.38, 0.38, 0.18, 0, roofY + 0.52, 0.35);
      star.rotation.z = Math.PI / 4;
    }

    const hl = mat(0xfff6a0, "glow");
    const tl = mat(0xff2a2a, "glow");
    for (const sx of [-0.65, 0.65]) {
      mk("box", hl, body, 0.42, 0.18, 0.06, sx, yl, zf - 0.01);
      mk("box", tl, body, 0.42, 0.16, 0.06, sx, yl, zb + 0.01);
    }

    let headlightMat = null;
    const headlightBeams = [];
    if (headlights) {
      headlightMat = new THREE.MeshBasicMaterial({
        color: 0xfff8c4,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide
      });
      for (const sx of [-0.68, 0.68]) {
        const beam = new THREE.Mesh(GEO.cone, headlightMat);
        beam.scale.set(1.55, 10.5, 0.82);
        beam.position.set(sx, Math.max(0.42, yl - 0.12), zf - 5.2);
        beam.rotation.x = Math.PI / 2;
        beam.visible = false;
        body.add(beam);
        headlightBeams.push(beam);
      }
    }

    if (wheelStyle === "monster") {
      wr *= 1.22;
      ww *= 1.2;
    }
    const hubColor = wheelStyle === "gold" ? 0xffd23f : wheelStyle === "sport" ? 0x38f2ff : 0xd5d5d5;
    const wheels = [];
    const tire = mat(0x16171a);
    const hub = mat(hubColor, "shiny");
    const spk = mat(wheelStyle === "gold" ? 0xb45309 : 0x8a8a8a);
    for (const [x, z] of [
      [-wx, -wz],
      [wx, -wz],
      [-wx, wz],
      [wx, wz]
    ]) {
      const piv = new THREE.Group();
      piv.position.set(x, wr, z);
      g.add(piv);
      mk("cyl", tire, piv, wr, ww, wr).rotation.z = Math.PI / 2;
      mk("cyl", hub, piv, wr * 0.58, ww * 1.05, wr * 0.58).rotation.z = Math.PI / 2;
      mk("box", spk, piv, ww * 1.1, wr * 0.95, 0.14);
      wheels.push(piv);
    }

    if (shadow) {
      const sh = new THREE.Mesh(GEO.plane, SHADOW_MAT);
      sh.rotation.x = -Math.PI / 2;
      sh.scale.set(style === "truck" ? 4 : 3.2, 5.6, 1);
      sh.position.y = 0.05;
      g.add(sh);
    }
    g.userData = { wheels, body, wr, headlightMat, headlightBeams };
    return g;
  }

  function spinWheels(car, dist) {
    const u = car.userData;
    for (const w of u.wheels) w.rotation.x -= dist / u.wr;
  }

  function makeNitroBottle() {
    const g = new THREE.Group();
    const pad = mk("cyl", mat(0x00e5ff, "glow"), g, 1.45, 0.08, 1.45, 0, 0.06, 0);
    pad.material.transparent = true;
    const bottle = new THREE.Group();
    bottle.position.set(0, 1.35, 0);
    bottle.rotation.z = -0.32;
    g.add(bottle);
    mk("cyl", mat(0x00e5ff, "shiny"), bottle, 0.42, 1.25, 0.42, 0, 0, 0);
    mk("cyl", mat(0x1d1546, "shiny"), bottle, 0.44, 0.42, 0.44, 0, 0, 0);
    mk("cyl", mat(0xffd23f, "shiny"), bottle, 0.22, 0.32, 0.22, 0, 0.74, 0);
    mk("cone", mat(0xff9100, "glow"), bottle, 0.24, 0.46, 0.24, 0, 1.08, 0);
    g.userData = { bottle };
    return g;
  }

  function makeCoinMesh() {
    const g = new THREE.Group();
    const coin = mk("cyl", mat(0xffd23f, "shiny"), g, 0.82, 0.22, 0.82, 0, 1.15, 0);
    coin.rotation.x = Math.PI / 2;
    mk("cyl", mat(0xff9100, "glow"), g, 0.48, 0.25, 0.48, 0, 1.15, 0).rotation.x = Math.PI / 2;
    return g;
  }

  function makeRamp() {
    const g = new THREE.Group();
    const deck = mk("box", mat(0xff9100, "shiny"), g, 3.8, 0.28, 5.2, 0, 0.72, 0);
    deck.rotation.x = 0.26;
    const stripe = mk("box", mat(0xffd23f, "glow"), g, 2.4, 0.31, 4.6, 0, 0.74, 0);
    stripe.rotation.x = 0.26;
    for (const sx of [-1.85, 1.85]) {
      const rail = mk("box", mat(0x1d1546, "shiny"), g, 0.22, 0.42, 5.2, sx, 0.82, 0);
      rail.rotation.x = 0.26;
      mk("cyl", mat(0x1d1546, "shiny"), g, 0.18, 1.35, 0.18, sx, 0.68, -2.2);
    }
    return g;
  }

  function makeDinoObstacle(variant = 0) {
    const g = new THREE.Group();
    const root = new THREE.Group();
    g.add(root);
    const bodyCol = variant % 2 === 0 ? 0x3fa34d : 0xe65100;
    const bellyCol = variant % 2 === 0 ? 0xc8e86b : 0xffcc80;
    const m = mat(bodyCol, "flat");
    const bm = mat(bellyCol, "flat");
    const horn = mat(0xfff8e1, "flat");

    if (variant % 2 === 0) {
      // Cute T-Rex obstacle
      mk("sph", m, root, 0.95, 0.95, 1.35, 0, 1.95, 0.15).rotation.x = -0.2;
      mk("sph", bm, root, 0.72, 0.72, 1.05, 0, 1.75, -0.15);
      const head = new THREE.Group();
      head.position.set(0, 2.85, -1.05);
      root.add(head);
      mk("box", m, head, 0.95, 0.72, 1.25, 0, 0.18, -0.35);
      mk("box", bm, head, 0.82, 0.26, 1.1, 0, -0.22, -0.42);
      for (const sx of [-0.46, 0.46]) {
        mk("sph", mat(0xffffff), head, 0.18, 0.2, 0.18, sx, 0.38, -0.45);
        mk("sph", mat(0x111111), head, 0.09, 0.11, 0.09, sx * 1.06, 0.39, -0.54);
      }
      const legs = [];
      for (const sx of [-0.55, 0.55]) {
        const hip = new THREE.Group();
        hip.position.set(sx, 1.65, 0.25);
        root.add(hip);
        mk("box", m, hip, 0.34, 1.45, 0.38, 0, -0.75, 0);
        mk("box", bm, hip, 0.48, 0.22, 0.68, 0, -1.52, -0.15);
        legs.push(hip);
      }
      mk("cone", m, root, 0.52, 2.2, 0.52, 0, 1.95, 1.85).rotation.x = Math.PI / 2;
      g.userData = { root, legs, head };
    } else {
      // Cute Triceratops obstacle
      mk("sph", m, root, 1.05, 0.9, 1.5, 0, 1.45, 0.1);
      const legs = [];
      for (const [lx, lz] of [[-0.62, -0.75], [0.62, -0.75], [-0.62, 0.8], [0.62, 0.8]]) {
        const hip = new THREE.Group();
        hip.position.set(lx, 1.15, lz);
        root.add(hip);
        mk("cylLo", m, hip, 0.26, 1.15, 0.26, 0, -0.55, 0);
        legs.push(hip);
      }
      const head = new THREE.Group();
      head.position.set(0, 1.55, -1.35);
      root.add(head);
      mk("cyl", bm, head, 1.05, 0.18, 1.05, 0, 0.35, 0.15).rotation.x = Math.PI / 2 - 0.35;
      mk("sph", m, head, 0.58, 0.52, 0.8, 0, 0, -0.4);
      for (const sx of [-0.28, 0.28]) {
        mk("cone", horn, head, 0.1, 0.9, 0.1, sx, 0.55, -0.75).rotation.x = -1.15;
      }
      mk("cone", horn, head, 0.09, 0.35, 0.09, 0, 0.1, -1.15).rotation.x = -1.35;
      g.userData = { root, legs, head };
    }
    return g;
  }

  const BAKSO_SIGN_TEX = canvasTex(128, 48, (x, w, h) => {
    x.fillStyle = "#ffd23f";
    x.fillRect(0, 0, w, h);
    x.strokeStyle = "#1d1546";
    x.lineWidth = 5;
    x.strokeRect(3, 3, w - 6, h - 6);
    x.fillStyle = "#d32f2f";
    x.font = "900 28px sans-serif";
    x.textAlign = "center";
    x.textBaseline = "middle";
    x.fillText("BAKSO", w / 2, h / 2 + 2);
  });

  function makeBaksoCart() {
    const g = new THREE.Group();
    const blue = mat(0x1e88e5, "shiny");
    const wood = mat(0x8d5a2b);
    const glass = mat(0xe0f7fa, "shiny");
    const steel = mat(0xcfd8dc, "shiny");
    const dark = mat(0x263238);

    // Cart body & wheels
    mk("box", blue, g, 2.2, 1.05, 1.55, 0, 0.95, 0);
    mk("box", wood, g, 2.28, 0.14, 1.62, 0, 1.5, 0);
    for (const sx of [-1.18, 1.18]) {
      mk("cyl", dark, g, 0.46, 0.16, 0.46, sx, 0.46, 0).rotation.z = Math.PI / 2;
    }
    // Glass display with bakso balls + soup pot
    mk("box", glass, g, 1.05, 0.68, 1.1, -0.42, 1.9, 0);
    for (const [bx, by] of [[-0.6, 1.75], [-0.25, 1.75], [-0.42, 2.02]]) {
      mk("sphLo", mat(0xf5f5f5), g, 0.16, 0.16, 0.16, bx, by, 0);
    }
    mk("cyl", steel, g, 0.42, 0.48, 0.42, 0.55, 1.8, 0);
    mk("cyl", mat(0x90a4ae, "shiny"), g, 0.45, 0.08, 0.45, 0.55, 2.06, 0);
    // Umbrella canopy
    mk("cyl", wood, g, 0.07, 1.8, 0.07, 0, 2.4, 0);
    mk("cone", mat(0xff5252, "shiny"), g, 1.55, 0.65, 1.55, 0, 3.35, 0);
    // Front & back BAKSO sign
    const signMat = new THREE.MeshBasicMaterial({ map: BAKSO_SIGN_TEX, side: THREE.DoubleSide });
    const sign = new THREE.Mesh(GEO.plane, signMat);
    sign.scale.set(1.7, 0.62, 1);
    sign.position.set(0, 0.95, 0.8);
    g.add(sign);
    const signBack = sign.clone();
    signBack.position.z = -0.8;
    g.add(signBack);
    return g;
  }

  function makeConeCluster() {
    const g = new THREE.Group();
    const orange = mat(0xff6d00, "shiny");
    const white = mat(0xffffff, "shiny");
    for (const dx of [-0.75, 0.75]) {
      mk("box", orange, g, 0.95, 0.12, 0.95, dx, 0.06, 0);
      mk("cone", orange, g, 0.38, 1.25, 0.38, dx, 0.7, 0);
      mk("cyl", white, g, 0.26, 0.24, 0.26, dx, 0.72, 0);
    }
    return g;
  }

  function makeBarrier() {
    const g = new THREE.Group();
    const red = mat(0xe53935, "shiny");
    const white = mat(0xffffff, "shiny");
    const dark = mat(0x263238);
    for (const sx of [-1.1, 1.1]) {
      mk("box", dark, g, 0.22, 1.25, 0.55, sx, 0.62, 0);
    }
    mk("box", red, g, 2.8, 0.48, 0.22, 0, 1.05, 0);
    for (const bx of [-0.8, 0, 0.8]) {
      mk("box", white, g, 0.38, 0.5, 0.24, bx, 1.05, 0);
    }
    return g;
  }

  function makeAccidentScene() {
    const g = new THREE.Group();
    const carA = makeCar(
      { body: "racer", primaryColor: "#e53935", accentColor: "#ffffff", wheelStyle: "standard", accessory: "none" },
      { flames: false, shadow: true }
    );
    carA.scale.setScalar(0.78);
    carA.position.set(-0.65, 0, 0.45);
    carA.rotation.set(0, 0.52, 0.1);
    g.add(carA);

    const carB = makeCar(
      { body: "buggy", primaryColor: "#ffc107", accentColor: "#1d1546", wheelStyle: "standard", accessory: "none" },
      { flames: false, shadow: true }
    );
    carB.scale.setScalar(0.78);
    carB.position.set(0.75, 0, -0.55);
    carB.rotation.set(0, -0.68, -0.08);
    g.add(carB);

    const orange = mat(0xff6d00, "shiny");
    for (const [cx, cz] of [[-1.5, 1.9], [1.4, -1.9]]) {
      mk("cone", orange, g, 0.32, 0.95, 0.32, cx, 0.48, cz);
    }
    const beacon = mk("oct", mat(0xff9100, "glow"), g, 0.42, 0.42, 0.42, 0, 2.35, 0);
    g.userData = { beacon };
    return g;
  }

  function makeContainerTruck(variant = 0) {
    const g = new THREE.Group();
    const containerPalette = [0xd32f2f, 0x1565c0, 0x2e7d32, 0xef6c00];
    const cabPalette = [0xf8fafc, 0xffc107, 0x37474f, 0x1e88e5];
    const boxCol = mat(containerPalette[variant % containerPalette.length], "shiny");
    const ribCol = mat(new THREE.Color(containerPalette[variant % containerPalette.length]).multiplyScalar(0.75).getHex());
    const cabCol = mat(cabPalette[variant % cabPalette.length], "shiny");
    const dark = mat(0x1f242c);
    const chrome = mat(0xdce3ea, "shiny");
    const glass = mat(0x1b2a4a, "shiny");

    // Flatbed trailer chassis
    mk("box", dark, g, 2.32, 0.32, 8.6, 0, 0.72, 0.3);
    // Long corrugated shipping container box
    mk("box", boxCol, g, 2.42, 2.36, 6.2, 0, 2.06, 1.35);
    for (let z = -1.45; z <= 4.15; z += 0.7) {
      mk("box", ribCol, g, 2.48, 2.15, 0.14, 0, 2.06, z);
    }
    // Rear container doors & tail lights
    mk("box", dark, g, 0.08, 2.24, 0.08, 0, 2.06, 4.46);
    for (const sx of [-0.9, 0.9]) {
      mk("box", mat(0xff2a2a, "glow"), g, 0.36, 0.18, 0.08, sx, 0.76, 4.62);
    }
    // Front tractor cab
    mk("box", cabCol, g, 2.28, 2.05, 2.1, 0, 1.78, -3.15);
    mk("box", glass, g, 1.98, 0.76, 0.12, 0, 2.18, -4.19);
    mk("box", chrome, g, 1.5, 0.56, 0.1, 0, 1.24, -4.22);
    mk("box", chrome, g, 2.36, 0.32, 0.24, 0, 0.72, -4.24);
    for (const sx of [-0.82, 0.82]) {
      mk("box", mat(0xfff6a0, "glow"), g, 0.36, 0.2, 0.08, sx, 1.18, -4.22);
      mk("cyl", chrome, g, 0.08, 1.65, 0.08, sx * 1.32, 2.25, -2.02);
    }
    // 6 heavy truck wheels
    for (const wz of [-3.3, 1.8, 3.25]) {
      for (const sx of [-1.22, 1.22]) {
        mk("cyl", dark, g, 0.58, 0.44, 0.58, sx, 0.58, wz).rotation.z = Math.PI / 2;
        mk("cyl", chrome, g, 0.28, 0.46, 0.28, sx, 0.58, wz).rotation.z = Math.PI / 2;
      }
    }
    // Amber hazard beacon on cab roof
    const beacon = mk("oct", mat(0xffab00, "glow"), g, 0.38, 0.38, 0.38, 0, 3.08, -3.1);
    g.userData = { beacon };
    return g;
  }

  const MAX_ICON_SVG = `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 3H4v4M16 3h4v4M8 21H4v-4M16 21h4v-4"/></svg>`;
  const MIN_ICON_SVG = `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9h5V4M20 9h-5V4M4 15h5v5M20 15h-5v5"/></svg>`;
  const SPIN_360_SVG = `<svg width="46" height="46" viewBox="0 0 48 48" fill="none" aria-hidden="true"><path d="M39.5 24A15.5 15.5 0 1 1 35 13" stroke="currentColor" stroke-width="3.6" stroke-linecap="round"/><path d="M35.5 6.8L37.8 14.8L29.6 14.2" stroke="currentColor" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/><text x="24" y="28.5" text-anchor="middle" fill="currentColor" font-family="system-ui, -apple-system, sans-serif" font-size="13.5" font-weight="900" letter-spacing="-0.4">360</text></svg>`;
  const HORN_ICON_SVG = `<svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 10.5v3a1.5 1.5 0 0 0 1.5 1.5H7l6.5 3.6a.9.9 0 0 0 1.35-.78V6.18a.9.9 0 0 0-1.35-.78L7 9H4.5A1.5 1.5 0 0 0 3 10.5z" fill="currentColor"/><path d="M18 9.2a4.2 4.2 0 0 1 0 5.6"/><path d="M20.4 6.8a7.4 7.4 0 0 1 0 10.4"/></svg>`;

  // Ensure offline CSS switch fallback is active when native <input type="checkbox" switch> is unsupported
  if (typeof HTMLInputElement !== "undefined" && !("switch" in HTMLInputElement.prototype)) {
    document.documentElement.classList.add("no-native-switch");
  }

  // Build UI shell inside container
  container.innerHTML = `
    <div class="rw-gr-wrap">
      <div class="rw-gr-subtabs" role="tablist" aria-label="Mode Garasi dan Balap">
        <button type="button" class="rw-subtab active" id="rwTabGarage" role="tab" aria-selected="true">🔧 Garasi</button>
        <button type="button" class="rw-subtab" id="rwTabRace" role="tab" aria-selected="false">🏁 Balap Sirkuit</button>
      </div>

      <div class="rw-gr-stage" id="rwGrStage">
        <div class="rw-canvas-host" id="rwCanvasHost"></div>
        <button type="button" class="rw-stage-max-btn" id="rwStageMaxBtn" aria-pressed="false" aria-label="Perbesar layar kanvas" title="Perbesar kanvas">${MAX_ICON_SVG}</button>

        <!-- Garage Overlay Controls -->
        <div class="rw-garage-hud" id="rwGarageHud">
          <span class="rw-garage-tip">Geser mobil untuk memutar 360°</span>
          <button type="button" class="oa-btn rw-snap-btn" id="rwSnapBtn">📸 Simpan Stiker</button>
          <button type="button" class="oa-btn rw-race-alias-btn" id="rwGarageRaceBtn">🏁 Balapan</button>
        </div>

        <!-- Race Overlay HUD -->
        <div class="rw-race-hud" id="rwRaceHud" hidden>
          <div class="rw-steer-zones" id="rwSteerZones" aria-hidden="true">
            <div class="rw-steer-zone" data-side="l"></div>
            <div class="rw-steer-zone" data-side="r"></div>
          </div>
          <div class="rw-race-top">
            <span class="rw-race-pill" id="rwRaceLap" aria-label="Lap 1 dari 2">🏁 1/2</span>
            <span class="rw-race-pill" id="rwRacePos" aria-label="Posisi 1 dari 7">🏆 #1/7</span>
            <span class="rw-race-pill" id="rwRaceTakedown" aria-label="Takedown 0">💥 0</span>
            <span class="rw-race-pill" id="rwRaceCoins" aria-label="Koin balapan 0">🪙 +0</span>
          </div>
          <div class="rw-race-progress" id="rwRaceProgress" aria-hidden="true">
            <div class="rw-prog-track" id="rwProgTrack"></div>
            <span class="rw-prog-flag">🏁</span>
          </div>
          <div class="rw-nitro-wrap" id="rwNitroWrap" hidden>
            <span class="rw-nitro-icon" aria-hidden="true">⚡</span>
            <progress class="rw-nitro-progress" id="rwNitroBar" max="1" value="0" aria-label="Durasi Nitro"></progress>
          </div>
          <div class="rw-race-banner" id="rwRaceBanner"></div>
          <div class="rw-race-controls">
            <button type="button" class="rw-steer-btn" id="rwLeftBtn" aria-label="Belok kiri">◀</button>
            <div class="rw-race-actions">
              <button type="button" class="rw-spin-btn" id="rwSpinBtn" aria-label="Putar 360 derajat" title="Putar 360° (Spasi)">${SPIN_360_SVG}</button>
              <button type="button" class="rw-horn-btn" id="rwHornBtn" aria-label="Klakson mobil" title="Klakson (H)">${HORN_ICON_SVG}</button>
            </div>
            <button type="button" class="rw-steer-btn" id="rwRightBtn" aria-label="Belok kanan">▶</button>
          </div>
        </div>

        <!-- 3-2-1 Countdown Overlay -->
        <div class="rw-countdown-overlay" id="rwCountdownOverlay" hidden>
          <div class="rw-countdown-num" id="rwCountdownNum">3</div>
          <p class="rw-countdown-tip" id="rwCountdownTip" hidden>💡 Tips: Tekan <strong>Spasi</strong> untuk Putar 360°!</p>
        </div>
      </div>

      <p class="rw-cust-status" id="rwCustStatus" role="status" aria-live="polite">🔧 Pilih bagian mobil atau lintasan di bawah.</p>

      <!-- Garage Customizer Panel -->
      <div class="rw-customizer" id="rwCustomizer">
        <div class="rw-cust-cats" id="rwCustCats" role="tablist" aria-label="Kategori Kustomisasi">
          <button type="button" class="rw-cat-btn active" data-cat="bodies">Mobil</button>
          <button type="button" class="rw-cat-btn" data-cat="colors">Warna</button>
          <button type="button" class="rw-cat-btn" data-cat="wheels">Roda</button>
          <button type="button" class="rw-cat-btn" data-cat="accessories">Aksesori</button>
          <button type="button" class="rw-cat-btn" data-cat="biomes">Lintasan</button>
        </div>
        <div class="rw-biome-tools" id="rwBiomeTools" hidden>
          <label class="rw-weather-toggle" for="rwWeatherSwitch">
            <span class="rw-weather-copy">🌦️ Efek Cuaca & Atmosfer <small id="rwWeatherStateText">Aktif</small></span>
            <input type="checkbox" switch role="switch" class="oa-switch" id="rwWeatherSwitch" checked>
          </label>
        </div>
        <div class="rw-cust-items" id="rwCustItems"></div>
      </div>

      <!-- Race Finish Summary Dialog -->
      <dialog class="oa-dialog oa-dialog-shell rw-finish-dialog" id="rwFinishDialog" closedby="closerequest" aria-labelledby="rwFinishTitle">
        <div class="oa-dialog-header">
          <h3 id="rwFinishTitle" tabindex="-1">🏁 Balapan Selesai!</h3>
        </div>
        <div class="oa-dialog-body">
          <div class="rw-finish-rank" id="rwFinishRank">🏆 Juara #1!</div>
          <div class="rw-finish-stats" id="rwFinishStats"></div>
          <div class="rw-finish-actions">
            <button type="button" class="oa-btn" id="rwFinishAgainBtn" autofocus>🏁 Balap Lagi</button>
            <button type="button" class="oa-gh" id="rwFinishGarageBtn">🔧 Ke Garasi</button>
          </div>
        </div>
      </dialog>
    </div>
  `;

  const stageEl = container.querySelector("#rwGrStage");
  const canvasHost = container.querySelector("#rwCanvasHost");
  const stageMaxBtn = container.querySelector("#rwStageMaxBtn");
  const tabGarage = container.querySelector("#rwTabGarage");
  const tabRace = container.querySelector("#rwTabRace");
  const garageHud = container.querySelector("#rwGarageHud");
  const snapBtn = container.querySelector("#rwSnapBtn");
  const garageRaceBtn = container.querySelector("#rwGarageRaceBtn");
  const raceHud = container.querySelector("#rwRaceHud");
  const raceLapEl = container.querySelector("#rwRaceLap");
  const racePosEl = container.querySelector("#rwRacePos");
  const raceTakedownEl = container.querySelector("#rwRaceTakedown");
  const raceCoinsEl = container.querySelector("#rwRaceCoins");
  const progTrackEl = container.querySelector("#rwProgTrack");
  const nitroWrapEl = container.querySelector("#rwNitroWrap");
  const nitroBarEl = container.querySelector("#rwNitroBar");
  const raceBannerEl = container.querySelector("#rwRaceBanner");
  const countdownOverlay = container.querySelector("#rwCountdownOverlay");
  const countdownNumEl = container.querySelector("#rwCountdownNum");
  const countdownTipEl = container.querySelector("#rwCountdownTip");
  const steerZones = container.querySelector("#rwSteerZones");
  const leftBtn = container.querySelector("#rwLeftBtn");
  const rightBtn = container.querySelector("#rwRightBtn");
  const spinBtn = container.querySelector("#rwSpinBtn");
  const hornBtn = container.querySelector("#rwHornBtn");
  const customizerEl = container.querySelector("#rwCustomizer");
  const custCatsEl = container.querySelector("#rwCustCats");
  const biomeToolsEl = container.querySelector("#rwBiomeTools");
  const weatherSwitchEl = container.querySelector("#rwWeatherSwitch");
  const weatherStateTextEl = container.querySelector("#rwWeatherStateText");
  const custItemsEl = container.querySelector("#rwCustItems");
  const custStatusEl = container.querySelector("#rwCustStatus");
  const finishDialog = container.querySelector("#rwFinishDialog");
  const finishRankEl = container.querySelector("#rwFinishRank");
  const finishStatsEl = container.querySelector("#rwFinishStats");
  const finishAgainBtn = container.querySelector("#rwFinishAgainBtn");
  const finishGarageBtn = container.querySelector("#rwFinishGarageBtn");

  // Three.js Renderer & Scene
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
  const PR = Math.min(window.devicePixelRatio || 1, 1.5);
  renderer.setPixelRatio(PR);
  canvasHost.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const BASE_FOV = 58;
  const BASE_ASPECT = 16 / 9;
  const MAX_FOV = 105;
  const BASE_TAN_HALF_HFOV = Math.tan(((BASE_FOV / 2) * Math.PI) / 180) * BASE_ASPECT;
  let currentBaseFov = BASE_FOV;
  let fovBoost = 0;
  const camera = new THREE.PerspectiveCamera(BASE_FOV, BASE_ASPECT, 0.3, 3200);
  const hemi = new THREE.HemisphereLight(0xffffff, 0x556633, 1.0);
  scene.add(hemi);
  const sunL = new THREE.DirectionalLight(0xffffff, 0.85);
  sunL.position.set(260, 460, 180);
  scene.add(sunL);

  // Particle FX
  class FX {
    constructor(max, additive) {
      this.max = max;
      this.ps = [];
      const g = (this.geo = new THREE.BufferGeometry());
      this.pos = new Float32Array(max * 3);
      this.col = new Float32Array(max * 3);
      this.siz = new Float32Array(max);
      this.alp = new Float32Array(max);
      g.setAttribute("position", new THREE.BufferAttribute(this.pos, 3));
      g.setAttribute("pcolor", new THREE.BufferAttribute(this.col, 3));
      g.setAttribute("psize", new THREE.BufferAttribute(this.siz, 1));
      g.setAttribute("palpha", new THREE.BufferAttribute(this.alp, 1));
      this.mat = new THREE.ShaderMaterial({
        uniforms: { map: { value: DOT_TEX }, scale: { value: 400 } },
        vertexShader:
          "attribute vec3 pcolor;attribute float psize;attribute float palpha;uniform float scale;varying vec3 vC;varying float vA;void main(){vC=pcolor;vA=palpha;vec4 mv=modelViewMatrix*vec4(position,1.0);gl_PointSize=psize*scale/max(0.5,-mv.z);gl_Position=projectionMatrix*mv;}",
        fragmentShader:
          "uniform sampler2D map;varying vec3 vC;varying float vA;void main(){float a=texture2D(map,gl_PointCoord).a*vA;if(a<0.01)discard;gl_FragColor=vec4(vC,a);}",
        transparent: true,
        depthWrite: false,
        blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending
      });
      this.points = new THREE.Points(g, this.mat);
      this.points.frustumCulled = false;
      scene.add(this.points);
    }
    add(x, y, z, vx, vy, vz, life, s0, s1, col, grav = 0, drag = 0, a0 = 1) {
      if (this.ps.length >= this.max) return;
      const c = col.isColor ? col : new THREE.Color(col);
      this.ps.push({ x, y, z, vx, vy, vz, life, age: 0, s0, s1, r: c.r, g: c.g, b: c.b, grav, drag, a0 });
    }
    burst(p, n, speed, life, s0, s1, colors, grav = 8, up = 0) {
      for (let i = 0; i < n; i++) {
        const u = rand(-1, 1);
        const th = rand(0, 6.283);
        const r = Math.sqrt(1 - u * u);
        const sp = speed * rand(0.4, 1);
        this.add(
          p.x,
          p.y,
          p.z,
          r * Math.cos(th) * sp,
          u * sp + up,
          r * Math.sin(th) * sp,
          life * rand(0.6, 1),
          s0,
          s1,
          pick(colors),
          grav,
          1.2
        );
      }
    }
    clear() {
      this.ps.length = 0;
    }
    update(dt) {
      const ps = this.ps;
      for (let k = 0; k < ps.length; ) {
        const p = ps[k];
        p.age += dt;
        if (p.age >= p.life) {
          ps[k] = ps[ps.length - 1];
          ps.pop();
          continue;
        }
        const dd = Math.exp(-p.drag * dt);
        p.vx *= dd;
        p.vy = p.vy * dd - p.grav * dt;
        p.vz *= dd;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.z += p.vz * dt;
        const t = p.age / p.life;
        const i3 = k * 3;
        this.pos[i3] = p.x;
        this.pos[i3 + 1] = p.y;
        this.pos[i3 + 2] = p.z;
        this.col[i3] = p.r;
        this.col[i3 + 1] = p.g;
        this.col[i3 + 2] = p.b;
        this.siz[k] = lerp(p.s0, p.s1, t);
        this.alp[k] = p.a0 * (t < 0.1 ? t * 10 : 1 - (t - 0.1) / 0.9);
        k++;
      }
      this.geo.setDrawRange(0, ps.length);
      for (const a of ["position", "pcolor", "psize", "palpha"]) {
        this.geo.attributes[a].needsUpdate = true;
      }
    }
  }

  const fxAdd = new FX(1200, true);
  const fxSmoke = new FX(600, false);

  // Lightweight GPU-friendly WeatherFX (1 draw call: LineSegments for rain, Points for snow/embers/fireflies/sparkles/dust)
  class WeatherFX {
    constructor() {
      this.cfg = null;
      this.count = 0;
      this.boxX = 56;
      this.boxY = 30;
      this.boxZ = 64;
      this.maxN = 200;
      this.ox = new Float32Array(this.maxN);
      this.oy = new Float32Array(this.maxN);
      this.oz = new Float32Array(this.maxN);
      this.phase = new Float32Array(this.maxN);
      this.speedMul = new Float32Array(this.maxN);

      // Rain line segments
      this.rainPos = new Float32Array(this.maxN * 6);
      this.rainGeo = new THREE.BufferGeometry();
      this.rainGeo.setAttribute("position", new THREE.BufferAttribute(this.rainPos, 3));
      this.rainMat = new THREE.LineBasicMaterial({
        color: 0xbae6fd,
        transparent: true,
        opacity: 0.36,
        depthWrite: false
      });
      this.rainMesh = new THREE.LineSegments(this.rainGeo, this.rainMat);
      this.rainMesh.frustumCulled = false;
      this.rainMesh.visible = false;
      scene.add(this.rainMesh);

      // Ambient particle points (snow / embers / fireflies / sparkles / dust)
      this.ptPos = new Float32Array(this.maxN * 3);
      this.ptGeo = new THREE.BufferGeometry();
      this.ptGeo.setAttribute("position", new THREE.BufferAttribute(this.ptPos, 3));
      this.ptMat = new THREE.PointsMaterial({
        color: 0xffffff,
        map: DOT_TEX,
        size: 0.55,
        transparent: true,
        opacity: 0.65,
        depthWrite: false,
        blending: THREE.NormalBlending
      });
      this.ptMesh = new THREE.Points(this.ptGeo, this.ptMat);
      this.ptMesh.frustumCulled = false;
      this.ptMesh.visible = false;
      scene.add(this.ptMesh);
    }

    configure(weatherCfg) {
      this.cfg = weatherCfg || null;
      this.rainMesh.visible = false;
      this.ptMesh.visible = false;
      if (!this.cfg) {
        this.count = 0;
        return;
      }
      this.count = Math.min(this.maxN, this.cfg.count || 120);
      for (let i = 0; i < this.count; i++) {
        this.ox[i] = rand(-this.boxX * 0.5, this.boxX * 0.5);
        this.oy[i] = rand(-4, this.boxY - 4);
        this.oz[i] = rand(-this.boxZ * 0.6, this.boxZ * 0.4);
        this.phase[i] = rand(0, 6.283);
        this.speedMul[i] = rand(0.75, 1.3);
      }
      if (this.cfg.type === "rain") {
        this.rainMat.color.setHex(this.cfg.color || 0xbae6fd);
        this.rainGeo.setDrawRange(0, this.count * 2);
      } else {
        this.ptMat.color.setHex(this.cfg.color || 0xffffff);
        const additive =
          this.cfg.type === "embers" ||
          this.cfg.type === "fireflies" ||
          this.cfg.type === "sparkles";
        this.ptMat.blending = additive ? THREE.AdditiveBlending : THREE.NormalBlending;
        this.ptMat.size =
          this.cfg.type === "snow"
            ? 0.62
            : this.cfg.type === "dust"
              ? 0.46
              : this.cfg.type === "embers"
                ? 0.52
                : 0.58;
        this.ptMat.needsUpdate = true;
        this.ptGeo.setDrawRange(0, this.count);
      }
    }

    setHidden() {
      this.rainMesh.visible = false;
      this.ptMesh.visible = false;
    }

    update(dt, camPos, enabled, tunnelFactor = 0, timeSec = 0) {
      if (!this.cfg || !enabled || this.count <= 0) {
        this.setHidden();
        return;
      }
      const fade = clamp(1 - tunnelFactor * 0.94, 0, 1);
      if (fade < 0.02) {
        this.setHidden();
        return;
      }
      const halfX = this.boxX * 0.5;
      const minY = -4;
      const maxY = this.boxY - 4;
      const minZ = -this.boxZ * 0.6;
      const maxZ = this.boxZ * 0.4;

      if (this.cfg.type === "rain") {
        this.ptMesh.visible = false;
        this.rainMesh.visible = true;
        this.rainMat.opacity = 0.36 * fade;
        const pos = this.rainPos;
        for (let i = 0; i < this.count; i++) {
          const sp = this.speedMul[i];
          this.oy[i] -= 36 * sp * dt;
          this.ox[i] -= 3.2 * dt;
          if (this.oy[i] < minY) {
            this.oy[i] += this.boxY;
            this.ox[i] = rand(-halfX, halfX);
            this.oz[i] = rand(minZ, maxZ);
          }
          if (this.ox[i] < -halfX) this.ox[i] += this.boxX;
          const x = camPos.x + this.ox[i];
          const y = camPos.y + this.oy[i];
          const z = camPos.z + this.oz[i];
          const idx = i * 6;
          pos[idx] = x;
          pos[idx + 1] = y;
          pos[idx + 2] = z;
          pos[idx + 3] = x - 0.16;
          pos[idx + 4] = y - 1.55;
          pos[idx + 5] = z;
        }
        this.rainGeo.attributes.position.needsUpdate = true;
      } else {
        this.rainMesh.visible = false;
        this.ptMesh.visible = true;
        const baseOp =
          this.cfg.type === "dust" ? 0.32 : this.cfg.type === "snow" ? 0.72 : 0.76;
        this.ptMat.opacity = baseOp * fade;
        const pos = this.ptPos;
        const type = this.cfg.type;
        for (let i = 0; i < this.count; i++) {
          const sp = this.speedMul[i];
          const ph = this.phase[i];
          if (type === "snow") {
            this.oy[i] -= 6.8 * sp * dt;
            this.ox[i] += Math.sin(timeSec * 1.6 + ph) * 2.4 * dt;
          } else if (type === "embers") {
            this.oy[i] += 5.2 * sp * dt;
            this.ox[i] += Math.sin(timeSec * 2.2 + ph) * 2.8 * dt;
          } else if (type === "dust") {
            this.ox[i] += 6.5 * sp * dt;
            this.oy[i] += Math.sin(timeSec * 1.4 + ph) * 0.7 * dt;
          } else {
            // fireflies / sparkles
            this.oy[i] += Math.sin(timeSec * 2.1 + ph) * 1.4 * dt;
            this.ox[i] += Math.cos(timeSec * 1.5 + ph) * 1.8 * dt;
          }
          if (this.oy[i] < minY) this.oy[i] += this.boxY;
          if (this.oy[i] > maxY) this.oy[i] -= this.boxY;
          if (this.ox[i] < -halfX) this.ox[i] += this.boxX;
          if (this.ox[i] > halfX) this.ox[i] -= this.boxX;
          if (this.oz[i] < minZ) this.oz[i] += this.boxZ;
          if (this.oz[i] > maxZ) this.oz[i] -= this.boxZ;
          const idx = i * 3;
          pos[idx] = camPos.x + this.ox[i];
          pos[idx + 1] = camPos.y + this.oy[i];
          pos[idx + 2] = camPos.z + this.oz[i];
        }
        this.ptGeo.attributes.position.needsUpdate = true;
      }
    }
  }

  const weatherFX = new WeatherFX();

  function makeTunnelTex(style) {
    const t = canvasTex(256, 256, (x, w, h) => {
      if (style === "ice") {
        x.fillStyle = "#1b365d";
        x.fillRect(0, 0, w, h);
        x.fillStyle = "rgba(186,230,253,0.18)";
        for (let y = 0; y < h; y += 64) {
          x.fillRect(0, y, w, 14);
        }
        x.strokeStyle = "rgba(125,211,252,0.45)";
        x.lineWidth = 4;
        for (let x0 = 16; x0 < w; x0 += 48) {
          x.beginPath();
          x.moveTo(x0, 0);
          x.lineTo(x0 + 24, h);
          x.stroke();
        }
      } else if (style === "lava") {
        x.fillStyle = "#261816";
        x.fillRect(0, 0, w, h);
        x.fillStyle = "#3a2521";
        for (let y = 0; y < h; y += 64) {
          x.fillRect(0, y, w, 10);
        }
        x.fillStyle = "#ff5722";
        x.fillRect(10, 0, 8, h);
        x.fillRect(w - 18, 0, 8, h);
        x.fillStyle = "rgba(255,145,0,0.55)";
        x.fillRect(26, 28, 6, h * 0.45);
        x.fillRect(w - 32, 96, 6, h * 0.45);
      } else if (style === "crystal") {
        x.fillStyle = "#1c1038";
        x.fillRect(0, 0, w, h);
        x.fillStyle = "rgba(217,70,239,0.22)";
        for (let y = 0; y < h; y += 64) {
          x.fillRect(0, y, w, 12);
        }
        x.fillStyle = "#e879f9";
        x.fillRect(14, 0, 7, h);
        x.fillRect(w - 21, 0, 7, h);
        x.fillStyle = "#38f2ff";
        x.fillRect(36, 0, 4, h * 0.5);
        x.fillRect(w - 40, h * 0.5, 4, h * 0.5);
      } else {
        // neon city tunnel
        x.fillStyle = "#13192c";
        x.fillRect(0, 0, w, h);
        x.fillStyle = "#1f2942";
        for (let y = 0; y < h; y += 48) {
          x.fillRect(0, y, w, 8);
        }
        x.fillStyle = "#00e5ff";
        x.fillRect(14, 0, 8, h);
        x.fillStyle = "#ec407a";
        x.fillRect(w - 22, 0, 8, h);
        x.fillStyle = "rgba(255,216,77,0.45)";
        x.fillRect(34, 0, 4, h * 0.55);
        x.fillRect(w - 38, 0, 4, h * 0.55);
      }
    });
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    return t;
  }

  function makeTunnelLightTex(style) {
    const glowColor =
      style === "ice"
        ? "#e0f2fe"
        : style === "lava"
          ? "#ff9100"
          : style === "crystal"
            ? "#f5d0fe"
            : "#fef08a";
    const t = canvasTex(64, 256, (x, w, h) => {
      x.fillStyle = "#0b0f1e";
      x.fillRect(0, 0, w, h);
      x.fillStyle = glowColor;
      x.fillRect(10, 28, w - 20, 110);
    });
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    return t;
  }

  // Track & World
  const Track = {
    N: 1200,
    W: 20.5,
    L: 1,
    P: [],
    T: [],
    S: [],
    U: [],
    tunnelRanges: [],
    group: null,
    build(cfg, rnd) {
      const sh = cfg.shape || {
        k: 12,
        rBase: 124,
        rx: 1.25,
        rz: 1.0,
        h2: 0.16,
        h3: 0.08,
        h4: 0,
        yBase: 10,
        yAmp1: 5,
        yAmp2: 2
      };
      const K = sh.k || 12;
      const pts = [];
      const p1 = rnd() * 6.28;
      const p2 = rnd() * 6.28;
      const p3 = rnd() * 6.28;
      const p4 = rnd() * 6.28;
      for (let i = 0; i < K; i++) {
        const a = (i / K) * Math.PI * 2;
        const r =
          sh.rBase *
          (1 +
            sh.h2 * Math.sin(2 * a + p1) +
            sh.h3 * Math.sin(3 * a + p2) +
            (sh.h4 || 0) * Math.sin(4 * a + p4));
        pts.push(
          new V3(
            Math.cos(a) * r * sh.rx,
            sh.yBase + sh.yAmp1 * Math.sin(2 * a + p3) + sh.yAmp2 * Math.sin(5 * a),
            Math.sin(a) * r * sh.rz
          )
        );
      }
      const curve = new THREE.CatmullRomCurve3(pts, true, "catmullrom", 0.5);
      curve.arcLengthDivisions = 2400;
      const sp = curve.getSpacedPoints(this.N);
      this.L = curve.getLength();
      const N = this.N;
      this.P = sp.slice(0, N);
      this.T = [];
      this.S = [];
      this.U = [];
      this.tunnelRanges = [];
      const Y = new V3(0, 1, 0);
      for (let i = 0; i < N; i++) {
        const t = new V3().subVectors(this.P[(i + 1) % N], this.P[(i - 1 + N) % N]).normalize();
        const s = new V3().crossVectors(t, Y).normalize();
        const u = new V3().crossVectors(s, t).normalize();
        this.T.push(t);
        this.S.push(s);
        this.U.push(u);
      }
      if (this.group) {
        scene.remove(this.group);
        this.group.traverse((o) => {
          if (o.geometry && o.userData.own) o.geometry.dispose();
          if (o.material && o.userData.ownMat) {
            if (o.material.map) o.material.map.dispose();
            o.material.dispose();
          }
        });
      }
      const grp = (this.group = new THREE.Group());
      grp.visible = subMode === "race";
      scene.add(grp);
      const hw = this.W / 2;
      const ds = this.L / N;
      const tex = canvasTex(256, 256, (x, w, h) => {
        x.fillStyle = cfg.track;
        x.fillRect(0, 0, w, h);
        // Subtle asphalt grain stripes
        x.fillStyle = "rgba(255,255,255,0.03)";
        x.fillRect(w * 0.25, 0, w * 0.25, h);
        x.fillRect(w * 0.75, 0, w * 0.1, h);

        if (Array.isArray(cfg.curb) && cfg.curb.length === 2) {
          // Racing curbs (belang-belang) along both track edges
          const segH = h / 4;
          for (let j = 0; j < 4; j++) {
            x.fillStyle = cfg.curb[j % 2];
            x.fillRect(0, j * segH, 18, segH);
            x.fillRect(w - 18, j * segH, 18, segH);
          }
          x.fillStyle = "rgba(255,255,255,0.5)";
          x.fillRect(20, 0, 4, h);
          x.fillRect(w - 24, 0, 4, h);
        } else {
          // Natural themed edge border
          x.fillStyle = cfg.border || "rgba(0,0,0,0.22)";
          x.fillRect(0, 0, 14, h);
          x.fillRect(w - 14, 0, 14, h);
          x.fillStyle = "rgba(255,255,255,0.2)";
          x.fillRect(18, 0, 4, h);
          x.fillRect(w - 22, 0, 4, h);
        }

        // 4-lane guide markings
        x.fillStyle = cfg.centerLine || "#ffffff";
        x.fillRect(w / 2 - 3, 0, 6, h * 0.56);
        x.fillStyle = "rgba(255,255,255,0.28)";
        x.fillRect(w * 0.27 - 2, h * 0.12, 4, h * 0.34);
        x.fillRect(w * 0.73 - 2, h * 0.12, 4, h * 0.34);
      });
      tex.wrapS = tex.wrapT = THREE.RepeatWrapping;

      const ribbon = (offA, offB, upA, upB, vScale) => {
        const pos = [];
        const uv = [];
        const idx = [];
        for (let i = 0; i <= N; i++) {
          const k = i % N;
          const p = this.P[k];
          const s = this.S[k];
          const u = this.U[k];
          const a = p.clone().addScaledVector(s, offA).addScaledVector(u, upA);
          const b = p.clone().addScaledVector(s, offB).addScaledVector(u, upB);
          pos.push(a.x, a.y, a.z, b.x, b.y, b.z);
          uv.push(0, (i * ds) / vScale, 1, (i * ds) / vScale);
          if (i < N) {
            const j = i * 2;
            idx.push(j, j + 1, j + 2, j + 1, j + 3, j + 2);
          }
        }
        const g = new THREE.BufferGeometry();
        g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
        g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
        g.setIndex(idx);
        g.computeVertexNormals();
        return g;
      };

      const roadMat = new THREE.MeshLambertMaterial({ map: tex, side: THREE.DoubleSide });
      const road = new THREE.Mesh(ribbon(-hw, hw, 0, 0, 14), roadMat);
      road.userData.own = true;
      road.userData.ownMat = true;
      grp.add(road);

      const wallM = new THREE.MeshLambertMaterial({
        color: cfg.wallColor !== undefined ? cfg.wallColor : new THREE.Color(cfg.track).multiplyScalar(0.82),
        side: THREE.DoubleSide
      });
      for (const sgn of [-1, 1]) {
        const w = new THREE.Mesh(ribbon(sgn * hw, sgn * hw, -0.7, 1.15, 14), wallM);
        w.userData.own = true;
        w.userData.ownMat = sgn === 1;
        grp.add(w);
      }

      // Procedural arched tunnels along configured segments
      const buildTunnelArch = (iStart, iEnd, rx, ry, segs, vScale, startTh = 0, endTh = Math.PI) => {
        const pos = [];
        const uv = [];
        const idx = [];
        const rings = iEnd - iStart;
        const rowLen = segs + 1;
        for (let r = 0; r <= rings; r++) {
          const k = (iStart + r) % N;
          const p = this.P[k];
          const s = this.S[k];
          const u = this.U[k];
          const v = (r * ds) / vScale;
          for (let j = 0; j <= segs; j++) {
            const frac = j / segs;
            const th = startTh + frac * (endTh - startTh);
            const sx = Math.cos(th) * rx;
            const uy = -0.35 + Math.sin(th) * ry;
            const pt = p.clone().addScaledVector(s, sx).addScaledVector(u, uy);
            pos.push(pt.x, pt.y, pt.z);
            uv.push(frac, v);
          }
          if (r < rings) {
            const a0 = r * rowLen;
            const b0 = (r + 1) * rowLen;
            for (let j = 0; j < segs; j++) {
              idx.push(a0 + j, a0 + j + 1, b0 + j, a0 + j + 1, b0 + j + 1, b0 + j);
            }
          }
        }
        const g = new THREE.BufferGeometry();
        g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
        g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
        g.setIndex(idx);
        g.computeVertexNormals();
        return g;
      };

      const tunnelList = Array.isArray(cfg.tunnels) ? cfg.tunnels : [];
      for (const tun of tunnelList) {
        const iStart = Math.max(12, Math.floor(tun.startFrac * N));
        const iEnd = Math.min(N - 12, Math.floor(tun.endFrac * N));
        if (iEnd <= iStart + 8) continue;
        this.tunnelRanges.push({
          startS: (iStart / N) * this.L,
          endS: (iEnd / N) * this.L,
          style: tun.style || "neon"
        });

        const rx = hw + 0.6;
        const ry = 12.2;
        const tunTex = makeTunnelTex(tun.style);
        const tunMat = new THREE.MeshLambertMaterial({ map: tunTex, side: THREE.DoubleSide });
        const shell = new THREE.Mesh(buildTunnelArch(iStart, iEnd, rx, ry, 10, 16), tunMat);
        shell.userData.own = true;
        shell.userData.ownMat = true;
        grp.add(shell);

        // Glowing overhead ceiling light strip inside the tunnel
        const lightTex = makeTunnelLightTex(tun.style);
        const lightMat = new THREE.MeshBasicMaterial({ map: lightTex, side: THREE.DoubleSide });
        const strip = new THREE.Mesh(
          buildTunnelArch(iStart, iEnd, rx - 0.15, ry - 0.2, 2, 18, Math.PI * 0.43, Math.PI * 0.57),
          lightMat
        );
        strip.userData.own = true;
        strip.userData.ownMat = true;
        grp.add(strip);

        // Bold entrance & exit portal collars
        const portalColor =
          tun.style === "ice"
            ? 0x7dd3fc
            : tun.style === "lava"
              ? 0xff5722
              : tun.style === "crystal"
                ? 0xd946ef
                : 0x38f2ff;
        const portalMat = new THREE.MeshBasicMaterial({ color: portalColor, side: THREE.DoubleSide });
        for (const edgeIdx of [iStart, Math.max(iStart, iEnd - 2)]) {
          const collar = new THREE.Mesh(
            buildTunnelArch(edgeIdx, edgeIdx + 2, rx + 0.45, ry + 0.45, 10, 4),
            portalMat
          );
          collar.userData.own = true;
          collar.userData.ownMat = edgeIdx === iStart;
          grp.add(collar);
        }
      }

      const bt = new Batch();
      for (let i = 0; i < N; i += 24) {
        const p = this.P[i];
        const h = p.y - 0.6;
        bt.add("cylLo", cfg.pillar, "", p.x, h / 2, p.z, 1.05, h, 1.05);
      }
      const f0 = this.P[0];
      const s0 = this.S[0];
      for (const sgn of [-1, 1]) {
        const q = f0.clone().addScaledVector(s0, sgn * (hw + 0.8));
        bt.add("cylLo", 0xffffff, "", q.x, q.y + 4.8, q.z, 0.38, 9.6, 0.38);
      }
      bt.build(grp);
      const chk = canvasTex(256, 32, (x) => {
        for (let i = 0; i < 16; i++) {
          for (let j = 0; j < 2; j++) {
            x.fillStyle = (i + j) % 2 ? "#111" : "#fff";
            x.fillRect(i * 16, j * 16, 16, 16);
          }
        }
      });
      const banMat = new THREE.MeshBasicMaterial({ map: chk, side: THREE.DoubleSide });
      const ban = new THREE.Mesh(GEO.plane, banMat);
      ban.scale.set(this.W + 1.6, 1.8, 1);
      ban.userData.ownMat = true;
      place(ban, 0, 0, 9.6);
      grp.add(ban);
    },
    frame(s, out) {
      const N = this.N;
      const L = this.L;
      s = ((s % L) + L) % L;
      const f = (s / L) * N;
      const i = Math.floor(f) % N;
      const j = (i + 1) % N;
      const a = f - Math.floor(f);
      out.p.lerpVectors(this.P[i], this.P[j], a);
      out.t.lerpVectors(this.T[i], this.T[j], a).normalize();
      out.side.lerpVectors(this.S[i], this.S[j], a).normalize();
      out.up.lerpVectors(this.U[i], this.U[j], a).normalize();
      return out;
    },
    isNearTunnel(s, margin = 24) {
      const L = this.L;
      const ms = ((s % L) + L) % L;
      for (const t of this.tunnelRanges) {
        if (ms >= t.startS - margin && ms <= t.endS + margin) return true;
      }
      return false;
    },
    tunnelFactor(s) {
      const L = this.L;
      const ms = ((s % L) + L) % L;
      let best = 0;
      const rampDist = 14;
      for (const t of this.tunnelRanges) {
        if (ms >= t.startS - rampDist && ms <= t.endS + rampDist) {
          const inA = clamp((ms - (t.startS - rampDist)) / rampDist, 0, 1);
          const inB = clamp((t.endS + rampDist - ms) / rampDist, 0, 1);
          best = Math.max(best, Math.min(inA, inB));
        }
      }
      return best;
    },
    near(x, z, d) {
      const d2 = d * d;
      for (let i = 0; i < this.N; i += 8) {
        const p = this.P[i];
        const dx = p.x - x;
        const dz = p.z - z;
        if (dx * dx + dz * dz < d2) return true;
      }
      return false;
    }
  };

  const F = () => ({ p: new V3(), t: new V3(), side: new V3(), up: new V3() });
  const _f = F();
  const _m4 = new THREE.Matrix4();
  const _nt = new V3();
  function place(obj, s, x, y, yaw) {
    Track.frame(s, _f);
    obj.position.copy(_f.p).addScaledVector(_f.side, x).addScaledVector(_f.up, y || 0);
    _nt.copy(_f.t).negate();
    _m4.makeBasis(_f.side, _f.up, _nt);
    obj.quaternion.setFromRotationMatrix(_m4);
    if (yaw) obj.rotateY(yaw);
  }
  function trackPoint(s, x, y, out) {
    Track.frame(s, _f);
    return out.copy(_f.p).addScaledVector(_f.side, x).addScaledVector(_f.up, y || 0);
  }

  let worldGroup = null;
  let worldSky = null;
  let currentBiome = "";
  let garageGroup = null;
  let garageBiomeScreen = null;
  let garageBiomeTex = null;
  let garageMechanicArm = null;

  function isWeatherEnabled() {
    const cfg = store.getRewardStatus().carConfig;
    return cfg?.weatherEnabled !== false;
  }

  function applyWorldAtmosphere(biomeId, tunnelDim = 0) {
    const cfg = BIOME_CONFIGS[biomeId] || BIOME_CONFIGS.jungle;
    const dim = 1 - clamp(tunnelDim, 0, 1) * 0.42;
    hemi.color.set(cfg.hemi[0]);
    hemi.groundColor.set(cfg.hemi[1]);
    hemi.intensity = cfg.hemi[2] * 0.75 * dim;
    sunL.color.set(cfg.sun);
    sunL.intensity = cfg.sunI * 0.8 * dim;
    const weatherOn = isWeatherEnabled();
    const fogNear = weatherOn && cfg.weather?.fogNear ? cfg.weather.fogNear : 220;
    const fogFar = weatherOn && cfg.weather?.fogFar ? cfg.weather.fogFar : 1400;
    if (!scene.fog || scene.fog.color.getHex() !== cfg.fog || scene.fog.near !== fogNear || scene.fog.far !== fogFar) {
      scene.fog = new THREE.Fog(cfg.fog, fogNear, fogFar);
    }
    scene.background = new THREE.Color(cfg.fog);
  }

  function applyGarageAtmosphere() {
    hemi.color.setHex(0xfff8e7);
    hemi.groundColor.setHex(0x2a2250);
    hemi.intensity = 1.08;
    sunL.color.setHex(0xfff3d6);
    sunL.intensity = 0.92;
    scene.fog = new THREE.Fog(0x161230, 20, 60);
    scene.background = new THREE.Color(0x161230);
  }

  function updateGarageBiomeMonitor(biomeId) {
    if (!garageBiomeScreen) return;
    const cfg = BIOME_CONFIGS[biomeId] || BIOME_CONFIGS.jungle;
    const meta = GARAGE_CATALOG.biomes.find((b) => b.id === biomeId) || GARAGE_CATALOG.biomes[0];
    if (garageBiomeTex) garageBiomeTex.dispose();
    garageBiomeTex = canvasTex(256, 144, (x, w, h) => {
      const skyHex = `#${new THREE.Color(cfg.skyTop).getHexString()}`;
      const botHex = `#${new THREE.Color(cfg.skyBot).getHexString()}`;
      const gndHex = `#${new THREE.Color(cfg.ground).getHexString()}`;
      const grad = x.createLinearGradient(0, 0, 0, h * 0.62);
      grad.addColorStop(0, skyHex);
      grad.addColorStop(1, botHex);
      x.fillStyle = grad;
      x.fillRect(0, 0, w, h * 0.62);
      x.fillStyle = gndHex;
      x.fillRect(0, h * 0.62, w, h * 0.38);
      x.fillStyle = cfg.track;
      x.beginPath();
      x.moveTo(w * 0.35, h);
      x.lineTo(w * 0.46, h * 0.62);
      x.lineTo(w * 0.54, h * 0.62);
      x.lineTo(w * 0.65, h);
      x.closePath();
      x.fill();
      x.fillStyle = "rgba(16, 10, 44, 0.78)";
      x.fillRect(10, 10, w - 20, 34);
      x.fillStyle = "#ffd84d";
      x.font = "bold 16px sans-serif";
      x.textAlign = "center";
      x.textBaseline = "middle";
      x.fillText(`${meta.icon || "🏁"} ${meta.label}`, w / 2, 27);
    });
    garageBiomeScreen.material.map = garageBiomeTex;
    garageBiomeScreen.material.needsUpdate = true;
  }

  function buildGarageRoom() {
    if (garageGroup) return;
    const grp = (garageGroup = new THREE.Group());
    scene.add(grp);

    // Epoxy workshop floor
    const floorTex = canvasTex(256, 256, (x, w, h) => {
      x.fillStyle = "#231f42";
      x.fillRect(0, 0, w, h);
      x.fillStyle = "#2b2650";
      x.fillRect(0, 0, w / 2, h / 2);
      x.fillRect(w / 2, h / 2, w / 2, h / 2);
      x.strokeStyle = "rgba(255,255,255,0.06)";
      x.lineWidth = 2;
      x.strokeRect(0, 0, w, h);
    });
    floorTex.wrapS = floorTex.wrapT = THREE.RepeatWrapping;
    floorTex.repeat.set(8, 7);
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(32, 26),
      new THREE.MeshLambertMaterial({ map: floorTex })
    );
    floor.rotation.x = -Math.PI / 2;
    grp.add(floor);

    // Yellow safety ring around turntable
    const safetyRing = new THREE.Mesh(
      new THREE.RingGeometry(4.85, 5.15, 48),
      mat(0xffd23f, "glow")
    );
    safetyRing.rotation.x = -Math.PI / 2;
    safetyRing.position.y = 0.02;
    grp.add(safetyRing);

    // Back & side walls + hazard skirting
    const wallMat = mat(0x26204d);
    const backWall = mk("box", wallMat, grp, 32, 11, 0.5, 0, 5.5, -9.6);
    backWall.receiveShadow = false;
    mk("box", mat(0x1f1a40), grp, 0.5, 11, 26, -14.5, 5.5, 0);
    mk("box", mat(0x1f1a40), grp, 0.5, 11, 26, 14.5, 5.5, 0);

    const hazardTex = canvasTex(256, 32, (x, w, h) => {
      x.fillStyle = "#ffd23f";
      x.fillRect(0, 0, w, h);
      x.fillStyle = "#1d1546";
      for (let i = -32; i < w + 32; i += 32) {
        x.beginPath();
        x.moveTo(i, h);
        x.lineTo(i + 16, h);
        x.lineTo(i + 28, 0);
        x.lineTo(i + 12, 0);
        x.closePath();
        x.fill();
      }
    });
    hazardTex.wrapS = THREE.RepeatWrapping;
    hazardTex.repeat.set(8, 1);
    const skirt = new THREE.Mesh(
      GEO.plane,
      new THREE.MeshBasicMaterial({ map: hazardTex })
    );
    skirt.scale.set(31, 0.55, 1);
    skirt.position.set(0, 0.28, -9.32);
    grp.add(skirt);

    // Ceiling beams & glowing LED light strips
    for (const bz of [-6.5, -1.5, 3.5]) {
      mk("box", mat(0x171333), grp, 30, 0.45, 0.55, 0, 9.8, bz);
      mk("box", mat(0xfff8e1, "glow"), grp, 12, 0.14, 0.32, 0, 9.52, bz);
    }

    // Neon Box Sign "GARAGE" on back wall
    const neonTex = canvasTex(512, 144, (x, w, h) => {
      x.fillStyle = "#0d0924";
      x.fillRect(0, 0, w, h);
      x.strokeStyle = "#38f2ff";
      x.lineWidth = 8;
      x.strokeRect(10, 10, w - 20, h - 20);
      x.strokeStyle = "#ff6fa8";
      x.lineWidth = 3;
      x.strokeRect(20, 20, w - 40, h - 40);
      x.fillStyle = "#ffd84d";
      x.font = "900 68px sans-serif";
      x.textAlign = "center";
      x.textBaseline = "middle";
      x.fillText("⚡ GARAGE ⚡", w / 2, h / 2 + 4);
    });
    mk("box", mat(0x120e29, "shiny"), grp, 8.4, 2.5, 0.35, 0, 5.6, -9.25);
    const neonFace = new THREE.Mesh(
      GEO.plane,
      new THREE.MeshBasicMaterial({ map: neonTex })
    );
    neonFace.scale.set(8.0, 2.2, 1);
    neonFace.position.set(0, 5.6, -9.05);
    grp.add(neonFace);

    // Biome Preview Monitor on right back wall
    mk("box", mat(0x120e29, "shiny"), grp, 4.8, 2.8, 0.3, 7.4, 4.8, -9.25);
    garageBiomeScreen = new THREE.Mesh(
      GEO.plane,
      new THREE.MeshBasicMaterial({ color: 0xffffff })
    );
    garageBiomeScreen.scale.set(4.4, 2.45, 1);
    garageBiomeScreen.position.set(7.4, 4.8, -9.08);
    grp.add(garageBiomeScreen);

    // Red Toolbox Cabinet, Wall Pegboard, Spare Tires & Oil Drums (Right Bay)
    const toolBay = new THREE.Group();
    toolBay.position.set(7.6, 0, -5.8);
    toolBay.rotation.y = -0.35;
    grp.add(toolBay);

    const redChest = mat(0xd32f2f, "shiny");
    const silver = mat(0xcfd8dc, "shiny");
    const dark = mat(0x222428);
    mk("box", redChest, toolBay, 2.8, 2.1, 1.2, 0, 1.2, 0);
    mk("box", dark, toolBay, 2.9, 0.12, 1.28, 0, 2.28, 0);
    for (let d = 0; d < 4; d++) {
      mk("box", silver, toolBay, 2.2, 0.08, 0.08, 0, 0.55 + d * 0.42, 0.62);
    }
    for (const [cx, cz] of [[-1.1, -0.45], [1.1, -0.45], [-1.1, 0.45], [1.1, 0.45]]) {
      mk("cyl", dark, toolBay, 0.14, 0.16, 0.14, cx, 0.08, cz);
    }
    // Wall pegboard with tool silhouettes behind chest
    const pegTex = canvasTex(256, 160, (x, w, h) => {
      x.fillStyle = "#374151";
      x.fillRect(0, 0, w, h);
      x.strokeStyle = "#9ca3af";
      x.lineWidth = 6;
      x.strokeRect(6, 6, w - 12, h - 12);
      x.fillStyle = "#e5e7eb";
      for (let i = 0; i < 5; i++) {
        x.fillRect(28 + i * 44, 28, 12, 88);
        x.beginPath();
        x.arc(34 + i * 44, 28, 12, 0, Math.PI * 2);
        x.fill();
      }
    });
    const peg = new THREE.Mesh(GEO.plane, new THREE.MeshBasicMaterial({ map: pegTex }));
    peg.scale.set(3.4, 2.1, 1);
    peg.position.set(0, 3.6, -0.55);
    toolBay.add(peg);

    // Stacked spare tires & oil drums
    for (let t = 0; t < 3; t++) {
      mk("cyl", dark, grp, 0.72, 0.38, 0.72, 10.4, 0.2 + t * 0.39, -4.2);
      mk("cyl", silver, grp, 0.36, 0.4, 0.36, 10.4, 0.2 + t * 0.39, -4.2);
    }
    mk("cyl", mat(0x1e88e5, "shiny"), grp, 0.62, 1.65, 0.62, 10.6, 0.82, -6.8);
    mk("cyl", mat(0xff9100, "shiny"), grp, 0.62, 1.65, 0.62, 9.2, 0.82, -7.4);

    // Second Car Under Repair (Left Bay: open hood, missing wheel, jack stands, mechanic under chassis)
    const repairBay = new THREE.Group();
    repairBay.position.set(-6.8, 0, -3.8);
    repairBay.rotation.y = 0.48;
    grp.add(repairBay);

    const jackCol = mat(0xffd23f, "shiny");
    for (const [jx, jz] of [[-1.05, -1.35], [1.05, -1.35], [-1.05, 1.35], [1.05, 1.35]]) {
      mk("cylT", jackCol, repairBay, 0.24, 0.65, 0.24, jx, 0.32, jz);
    }

    const repairCar = new THREE.Group();
    repairCar.position.y = 0.38;
    repairBay.add(repairCar);
    const rBlue = mat(0x1e6fe8, "shiny");
    const rGlass = mat(0x1b2a4a, "shiny");
    // Main chassis & cabin (hood omitted so open hood hinges up cleanly)
    mk("box", rBlue, repairCar, 2.05, 0.52, 2.6, 0, 0.68, 0.75);
    mk("box", rGlass, repairCar, 1.6, 0.5, 1.45, 0, 1.18, 0.65);
    mk("box", rBlue, repairCar, 1.48, 0.12, 1.2, 0, 1.48, 0.7);
    // Engine bay & metallic engine block
    mk("box", dark, repairCar, 1.85, 0.36, 1.55, 0, 0.58, -1.25);
    mk("box", silver, repairCar, 0.85, 0.48, 0.95, 0, 0.92, -1.25);
    mk("box", redChest, repairCar, 0.62, 0.16, 0.75, 0, 1.2, -1.25);
    // Open hood hinged upward
    const hoodPivot = new THREE.Group();
    hoodPivot.position.set(0, 0.96, -0.52);
    hoodPivot.rotation.x = 0.78;
    repairCar.add(hoodPivot);
    mk("box", rBlue, hoodPivot, 1.88, 0.1, 1.55, 0, 0, -0.78);
    // 3 mounted wheels + 1 missing front-right wheel (showing brake disc)
    for (const [wx, wz, mounted] of [[-1.1, -1.35, true], [1.1, -1.35, false], [-1.1, 1.35, true], [1.1, 1.35, true]]) {
      if (mounted) {
        mk("cyl", dark, repairCar, 0.5, 0.42, 0.5, wx, 0.5, wz).rotation.z = Math.PI / 2;
        mk("cyl", silver, repairCar, 0.28, 0.44, 0.28, wx, 0.5, wz).rotation.z = Math.PI / 2;
      } else {
        mk("cyl", silver, repairCar, 0.32, 0.14, 0.32, wx - 0.08, 0.5, wz).rotation.z = Math.PI / 2;
      }
    }
    // Detached wheel leaning beside the car
    const looseTire = mk("cyl", dark, repairBay, 0.5, 0.42, 0.5, 2.15, 0.5, -1.1);
    looseTire.rotation.z = Math.PI / 2 - 0.28;
    looseTire.rotation.y = 0.35;

    // Mechanic on red creeper checking under the engine/chassis
    const mechUnder = new THREE.Group();
    mechUnder.position.set(0.15, 0.12, -2.15);
    repairBay.add(mechUnder);
    const overall = mat(0x1565c0);
    const skin = mat(0xffcc99);
    const cap = mat(0xffd23f, "shiny");
    mk("box", redChest, mechUnder, 0.75, 0.1, 1.55, 0, 0.06, 0); // creeper board
    mk("box", overall, mechUnder, 0.58, 0.28, 0.85, 0, 0.24, 0.15); // torso
    mk("sph", skin, mechUnder, 0.22, 0.22, 0.22, 0, 0.28, -0.42); // head under bumper
    mk("box", cap, mechUnder, 0.36, 0.14, 0.36, 0, 0.36, -0.42); // cap
    for (const lx of [-0.16, 0.16]) {
      mk("box", overall, mechUnder, 0.2, 0.22, 0.75, lx, 0.22, 0.92); // legs sticking out
      mk("box", dark, mechUnder, 0.22, 0.26, 0.22, lx, 0.24, 1.32); // boots
    }
    garageMechanicArm = new THREE.Group();
    garageMechanicArm.position.set(0.32, 0.32, -0.15);
    mechUnder.add(garageMechanicArm);
    mk("box", overall, garageMechanicArm, 0.16, 0.55, 0.16, 0, 0.25, 0);
    mk("box", silver, garageMechanicArm, 0.08, 0.38, 0.12, 0, 0.55, -0.05); // wrench

    // Second mechanic standing beside the open hood
    const mechStand = new THREE.Group();
    mechStand.position.set(1.65, 0, -2.1);
    mechStand.rotation.y = -0.8;
    repairBay.add(mechStand);
    for (const lx of [-0.16, 0.16]) {
      mk("box", overall, mechStand, 0.22, 0.75, 0.22, lx, 0.38, 0);
    }
    mk("box", overall, mechStand, 0.62, 0.78, 0.36, 0, 1.12, 0);
    mk("sph", skin, mechStand, 0.24, 0.24, 0.24, 0, 1.72, 0);
    mk("cyl", cap, mechStand, 0.26, 0.14, 0.26, 0, 1.9, 0);
  }

  function buildWorld(biomeId) {
    const cfg = BIOME_CONFIGS[biomeId] || BIOME_CONFIGS.jungle;
    if (currentBiome === biomeId && worldGroup) {
      weatherFX.configure(cfg.weather);
      updateGarageBiomeMonitor(biomeId);
      return;
    }
    currentBiome = biomeId;
    const rnd = seededRng(cfg.seed);
    if (worldGroup) scene.remove(worldGroup);
    const grp = (worldGroup = new THREE.Group());
    grp.visible = subMode === "race";
    scene.add(grp);
    fxAdd.clear();
    fxSmoke.clear();
    weatherFX.configure(cfg.weather);
    Track.build(cfg, rnd);
    updateGarageBiomeMonitor(biomeId);
    if (subMode === "race") {
      applyWorldAtmosphere(biomeId);
    } else {
      applyGarageAtmosphere();
    }

    const sg = new THREE.SphereGeometry(1800, 24, 14);
    const col = [];
    const top = new THREE.Color(cfg.skyTop);
    const bot = new THREE.Color(cfg.skyBot);
    const c = new THREE.Color();
    const pa = sg.attributes.position;
    for (let i = 0; i < pa.count; i++) {
      const t = clamp((pa.getY(i) / 1800) * 1.6 + 0.05, 0, 1);
      c.copy(bot).lerp(top, Math.pow(t, 0.8));
      col.push(c.r, c.g, c.b);
    }
    sg.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
    worldSky = new THREE.Mesh(
      sg,
      new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, depthWrite: false, fog: false })
    );
    grp.add(worldSky);

    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(5000, 5000),
      new THREE.MeshLambertMaterial({ color: cfg.ground })
    );
    ground.rotation.x = -Math.PI / 2;
    grp.add(ground);

    if (biomeId === "beach") {
      const sea = new THREE.Mesh(
        new THREE.RingGeometry(320, 1800, 48),
        new THREE.MeshPhongMaterial({ color: 0x0ea5e9, shininess: 80, specular: 0xffffff })
      );
      sea.rotation.x = -Math.PI / 2;
      sea.position.y = 0.15;
      grp.add(sea);
    }

    const B = new Batch();
    const spot = (minD, rMin = 90, rMax = 750) => {
      const padD = minD + 3;
      for (let k = 0; k < 45; k++) {
        const a = rnd() * 6.283;
        const r = rMin + rnd() * (rMax - rMin);
        const x = Math.cos(a) * r * 1.2;
        const z = Math.sin(a) * r;
        if (!Track.near(x, z, padD)) return [x, z];
      }
      return null;
    };

    const mc =
      biomeId === "desert"
        ? 0xb5643a
        : biomeId === "volcano"
          ? 0x2a1d1c
          : biomeId === "castle"
            ? 0x24183a
            : biomeId === "beach"
              ? 0x38bdf8
              : biomeId === "snow"
                ? 0x93c5fd
                : biomeId === "city"
                  ? 0x1e293b
                  : biomeId === "crystal"
                    ? 0x3b0764
                    : 0x4f7f63;
    for (let i = 0; i < 20; i++) {
      const a = (i / 20) * 6.283 + rnd() * 0.2;
      const r = rand(1050, 1350);
      const h = rand(130, 260);
      const w = rand(140, 240);
      if (biomeId === "city") {
        B.add("box", mc, "flat", Math.cos(a) * r, h / 2, Math.sin(a) * r, w * 0.45, h, w * 0.45);
      } else {
        B.add("coneLo", mc, "flat", Math.cos(a) * r, h / 2, Math.sin(a) * r, w, h, w, 0, rnd() * 3, 0);
      }
    }

    if (biomeId === "jungle" || biomeId === "beach") {
      for (let i = 0; i < 90; i++) {
        const p = spot(22);
        if (!p) continue;
        const [x, z] = p;
        const h = rand(9, 15);
        B.add("cylT", 0x8d5a2b, "sway", x, h / 2, z, 0.7, h, 0.7);
        for (let k = 0; k < 6; k++) {
          const a = (k / 6) * 6.283;
          B.add("box", 0x2f9a3a, "sway", x + Math.cos(a) * 3.1, h - 0.5, z + Math.sin(a) * 3.1, 6.5, 0.25, 1.8, 0, -a, -0.45);
        }
      }
    } else if (biomeId === "desert") {
      for (let i = 0; i < 65; i++) {
        const p = spot(16);
        if (!p) continue;
        const h = rand(4, 9);
        B.add("cylLo", 0x3f8f3f, "sway", p[0], h / 2, p[1], 0.8, h, 0.8);
        B.add("sphLo", 0x3f8f3f, "sway", p[0], h, p[1], 0.8, 0.8, 0.8);
      }
      for (let i = 0; i < 20; i++) {
        const p = spot(45);
        if (!p) continue;
        const r = rand(18, 38);
        const h = rand(24, 65);
        B.add("cylLo", 0xc4572b, "flat", p[0], h / 2, p[1], r, h, r);
      }
    } else if (biomeId === "volcano") {
      for (let i = 0; i < 7; i++) {
        const p = spot(80, 140, 750);
        if (!p) continue;
        const h = rand(70, 130);
        const r = h * 0.75;
        B.add("vol", 0x2a1d1c, "flat", p[0], h / 2, p[1], r, h, r);
        B.add("cylLo", 0xff5a1a, "glow", p[0], h + 0.3, p[1], r * 0.18, 1, r * 0.18);
      }
    } else if (biomeId === "castle") {
      B.add("box", 0x3a2d55, "flat", 0, 45, -680, 160, 90, 55);
      for (const [dx, dz, r, h] of [
        [-85, 0, 20, 140],
        [85, 0, 20, 140],
        [0, -15, 24, 210]
      ]) {
        B.add("cylLo", 0x3a2d55, "flat", dx, h / 2, -680 + dz, r, h, r);
        B.add("coneLo", 0x7b2cbf, "flat", dx, h + r * 1.2, -680 + dz, r * 1.35, r * 2.5, r * 1.35);
      }
      for (let i = 0; i < 40; i++) {
        const p = spot(16);
        if (!p) continue;
        B.add("oct", 0xb15cff, "glow", p[0], 3, p[1], 2, 5, 2);
      }
    } else if (biomeId === "snow") {
      // Snow-covered pine trees & icy boulders
      for (let i = 0; i < 85; i++) {
        const p = spot(22);
        if (!p) continue;
        const [x, z] = p;
        const h = rand(9, 16);
        B.add("cylLo", 0x5c4033, "", x, 2.2, z, 0.75, 4.4, 0.75);
        B.add("coneLo", 0x1e6070, "sway", x, 4.8 + h * 0.25, z, 3.8, h * 0.55, 3.8);
        B.add("coneLo", 0xf8fafc, "sway", x, 4.8 + h * 0.56, z, 2.6, h * 0.42, 2.6);
      }
      for (let i = 0; i < 24; i++) {
        const p = spot(34);
        if (!p) continue;
        const r = rand(6, 14);
        B.add("dod", 0xbae6fd, "flat", p[0], r * 0.45, p[1], r, r * 0.75, r);
      }
    } else if (biomeId === "city") {
      // Neon-lit skyscrapers around the elevated highway
      const neonAccents = [0x00e5ff, 0xec407a, 0xffd23f, 0x38bdf8];
      for (let i = 0; i < 58; i++) {
        const p = spot(32, 95, 760);
        if (!p) continue;
        const [x, z] = p;
        const bw = rand(14, 28);
        const bd = rand(14, 28);
        const bh = rand(38, 125);
        const bCol = i % 2 === 0 ? 0x1e293b : 0x172038;
        B.add("box", bCol, "flat", x, bh / 2, z, bw, bh, bd);
        const accent = neonAccents[i % neonAccents.length];
        B.add("box", accent, "glow", x, bh - 2.2, z, bw + 0.5, 1.4, bd + 0.5);
        B.add("box", accent, "glow", x, bh * 0.55, z, bw + 0.35, 1.0, bd + 0.35);
      }
    } else if (biomeId === "crystal") {
      // Towering glowing crystal clusters & dark cavern rock spires
      const cryColors = [0xe879f9, 0x38f2ff, 0xa855f7, 0xf472b6];
      for (let i = 0; i < 65; i++) {
        const p = spot(22);
        if (!p) continue;
        const [x, z] = p;
        const h = rand(10, 26);
        const w = rand(2.2, 5.2);
        const colHex = cryColors[i % cryColors.length];
        B.add("oct", colHex, "glow", x, h * 0.5, z, w, h, w, rand(-0.22, 0.22), rnd() * 3, rand(-0.22, 0.22));
      }
      for (let i = 0; i < 24; i++) {
        const p = spot(42);
        if (!p) continue;
        const h = rand(35, 85);
        const w = rand(16, 32);
        B.add("coneLo", 0x2b124c, "flat", p[0], h / 2, p[1], w, h, w);
      }
    }

    B.build(grp);
  }

  // State
  const LANES = [-6.0, -2.0, 2.0, 6.0];
  const PLAYER_MAX_X = 8.2;
  const AI_MAX_X = 7.8;
  const OBS_MOVE_MAX_X = 6.8;
  let activeBiomeCfg = BIOME_CONFIGS.jungle;
  let activeTotalLaps = 2;
  let activeMaxCoins = 300;
  let subMode = "garage"; // "garage" | "race"
  let racePhase = "idle"; // "idle" | "countdown" | "racing" | "finish"
  let activeTab = true;
  let paused = false;
  let activeCat = "bodies";
  let garageYaw = 0.6;
  let garageDragX = null;
  let garageCar = null;
  let pedestal = null;

  const P = {
    s: 0,
    x: 0,
    y: 0,
    vy: 0,
    pitch: 0,
    speed: 0,
    target: 32,
    steer: 0,
    vx: 0,
    spin: 0,
    spinV: 0,
    spinAttackT: 0,
    boostT: 0,
    boostMax: 1.6,
    spinCool: 0,
    inv: 0,
    car: null
  };
  const Inp = { l: false, r: false };
  const KeyInp = { l: false, r: false };
  const activePointers = new Map(); // pointerId -> "l" | "r"

  function syncSteerState() {
    let left = KeyInp.l;
    let right = KeyInp.r;
    for (const side of activePointers.values()) {
      if (side === "l") left = true;
      else if (side === "r") right = true;
    }
    Inp.l = left;
    Inp.r = right;
    leftBtn.classList.toggle("down", left);
    rightBtn.classList.toggle("down", right);
  }

  function resetInputs() {
    KeyInp.l = false;
    KeyInp.r = false;
    activePointers.clear();
    syncSteerState();
  }
  let aiCars = [];
  let pickups = [];
  let ramps = [];
  let obstacles = [];
  let progAiDots = [];
  let progPlayerDot = null;
  let countdownT = 0;
  let lastCountdownStep = 0;
  let hasShownSpinTip = false;
  let isStageMaximized = false;
  const desktopMq =
    typeof window.matchMedia === "function"
      ? window.matchMedia("(hover: hover) and (pointer: fine)")
      : null;
  const isDesktopInput = () => (desktopMq ? desktopMq.matches : true);

  function syncSpinControlMode() {
    const desktop = isDesktopInput();
    spinBtn.hidden = desktop;
    if (!desktop) {
      countdownTipEl.hidden = true;
    }
  }

  function setStageMaximized(next) {
    const want = Boolean(next);
    if (isStageMaximized === want) return;
    isStageMaximized = want;
    stageEl.classList.toggle("is-maximized", isStageMaximized);
    stageMaxBtn.setAttribute("aria-pressed", String(isStageMaximized));
    stageMaxBtn.innerHTML = isStageMaximized ? MIN_ICON_SVG : MAX_ICON_SVG;
    stageMaxBtn.setAttribute(
      "aria-label",
      isStageMaximized ? "Perkecil layar kanvas" : "Perbesar layar kanvas"
    );
    stageMaxBtn.title = isStageMaximized ? "Perkecil kanvas (Esc)" : "Perbesar kanvas";
    resize();
    requestAnimationFrame(resize);
  }

  syncSpinControlMode();
  const onDesktopMqChange = () => syncSpinControlMode();
  desktopMq?.addEventListener?.("change", onDesktopMqChange);
  let raceTakedowns = 0;
  let raceJumps = 0;
  let raceCoinsRoad = 0;
  let raceCoinsTakedown = 0;
  let raceCoinsJump = 0;
  let raceCoinsFinish = 0;
  let raceCoinsEarned = 0;
  let raceLap = 1;
  let shake = 0;
  let bannerTimer = 0;
  const camPos = new V3();
  const camLook = new V3();
  const F1 = F();
  const F2 = F();
  const tv = new V3();
  const tv2 = new V3();
  let camSnap = true;

  function updateHudLap(lap, total) {
    raceLapEl.textContent = `🏁 ${lap}/${total}`;
    raceLapEl.setAttribute("aria-label", `Lap ${lap} dari ${total}`);
  }

  function updateHudPos(rank) {
    racePosEl.textContent = `🏆 #${rank}/7`;
    racePosEl.setAttribute("aria-label", `Posisi ${rank} dari 7`);
  }

  function updateHudTakedown(count) {
    raceTakedownEl.textContent = `💥 ${count}`;
    raceTakedownEl.setAttribute("aria-label", `Takedown ${count}`);
  }

  function updateHudCoins(count) {
    raceCoinsEl.textContent = `🪙 +${count}`;
    raceCoinsEl.setAttribute("aria-label", `Koin balapan ${count}`);
  }

  function updateNitroBar() {
    if (P.boostT > 0.02 && racePhase === "racing") {
      nitroWrapEl.hidden = false;
      const frac = clamp(P.boostT / Math.max(0.45, P.boostMax), 0, 1);
      nitroBarEl.value = frac;
    } else {
      nitroWrapEl.hidden = true;
      nitroBarEl.value = 0;
    }
  }

  function rebuildProgressStrip() {
    progTrackEl.replaceChildren();
    progAiDots = aiCars.map((a) => {
      const dot = document.createElement("span");
      dot.className = `rw-prog-dot${a.isRival ? " rival" : ""}`;
      dot.style.background = a.colorHex;
      progTrackEl.appendChild(dot);
      return dot;
    });
    progPlayerDot = document.createElement("span");
    progPlayerDot.className = "rw-prog-dot player";
    progTrackEl.appendChild(progPlayerDot);
    updateProgressStrip();
  }

  function updateProgressStrip() {
    const totalDist = Math.max(1, Track.L * activeTotalLaps);
    if (progPlayerDot) {
      progPlayerDot.style.left = `${clamp((P.s / totalDist) * 100, 0, 100).toFixed(2)}%`;
    }
    for (let i = 0; i < aiCars.length; i++) {
      const dot = progAiDots[i];
      if (!dot) continue;
      dot.style.left = `${clamp((aiCars[i].s / totalDist) * 100, 0, 100).toFixed(2)}%`;
    }
  }

  function shouldPauseTimer() {
    return subMode === "garage" || racePhase === "countdown" || racePhase === "finish";
  }

  function notifyTimerPause() {
    onTimerPauseChange?.(shouldPauseTimer());
  }

  function syncBgm() {
    if (!activeTab || paused) {
      raceAudio.setBgmMode("off");
      raceAudio.setPaused(true);
      return;
    }
    raceAudio.setPaused(false);
    raceAudio.setBgmMode(subMode === "race" ? "race" : "garage");
  }

  function showRaceBanner(text) {
    raceBannerEl.textContent = text;
    raceBannerEl.classList.add("on");
    bannerTimer = 1.15;
  }

  function awardRaceCoins(amount, bucket = "road") {
    const room = Math.max(0, activeMaxCoins - raceCoinsEarned);
    const add = Math.min(room, Math.max(0, Math.round(amount)));
    if (add <= 0) return 0;
    raceCoinsEarned += add;
    if (bucket === "takedown") raceCoinsTakedown += add;
    else if (bucket === "jump") raceCoinsJump += add;
    else if (bucket === "finish") raceCoinsFinish += add;
    else raceCoinsRoad += add;
    const nextCoins = store.addArcadeCoins(add);
    onCoinsChange?.(nextCoins);
    updateHudCoins(raceCoinsEarned);
    return add;
  }

  function rebuildGarageCar() {
    const status = store.getRewardStatus();
    const cfg = status.carConfig;
    buildGarageRoom();
    buildWorld(cfg.biome);
    if (worldGroup) worldGroup.visible = subMode === "race";
    if (Track.group) Track.group.visible = subMode === "race";
    if (garageGroup) garageGroup.visible = subMode === "garage";
    if (subMode === "garage") {
      weatherFX.setHidden();
      applyGarageAtmosphere();
    } else {
      applyWorldAtmosphere(cfg.biome);
    }

    if (garageCar) scene.remove(garageCar);
    garageCar = makeCar(cfg, { flames: true, shadow: true });
    scene.add(garageCar);
    if (!pedestal) {
      pedestal = new THREE.Group();
      const base = new THREE.Mesh(
        new THREE.CylinderGeometry(4.3, 4.7, 0.55, 36),
        mat(0x1f1754, "shiny")
      );
      base.position.y = 0.275;
      pedestal.add(base);
      const rim = new THREE.Mesh(
        new THREE.TorusGeometry(4.35, 0.08, 8, 48),
        mat(0x38f2ff, "glow")
      );
      rim.rotation.x = Math.PI / 2;
      rim.position.y = 0.54;
      pedestal.add(rim);
      const innerRim = new THREE.Mesh(
        new THREE.TorusGeometry(3.55, 0.05, 8, 48),
        mat(0xffd23f, "glow")
      );
      innerRim.rotation.x = Math.PI / 2;
      innerRim.position.y = 0.55;
      pedestal.add(innerRim);
      scene.add(pedestal);
    }
    pedestal.position.set(0, 0, 0);
    pedestal.rotation.set(0, garageYaw, 0);
    garageCar.position.set(0, 0.55, 0);
    garageCar.rotation.set(0, garageYaw, 0);
    garageCar.visible = subMode === "garage";
    pedestal.visible = subMode === "garage";
  }

  function clearRaceEntities() {
    if (P.car) {
      scene.remove(P.car);
      P.car = null;
    }
    for (const a of aiCars) scene.remove(a.g);
    aiCars = [];
    for (const p of pickups) scene.remove(p.g);
    pickups = [];
    for (const r of ramps) scene.remove(r.g);
    ramps = [];
    for (const o of obstacles) scene.remove(o.g);
    obstacles = [];
    progAiDots = [];
    progPlayerDot = null;
    progTrackEl.replaceChildren();
    nitroWrapEl.hidden = true;
    weatherFX.setHidden();
    countdownOverlay.hidden = true;
    countdownTipEl.hidden = true;
    if (finishDialog.open) finishDialog.close();
  }

  function startRace() {
    resetInputs();
    clearRaceEntities();
    const status = store.getRewardStatus();
    const cfg = status.carConfig;
    activeBiomeCfg = BIOME_CONFIGS[cfg.biome] || BIOME_CONFIGS.jungle;
    activeTotalLaps = activeBiomeCfg.laps || 2;
    activeMaxCoins = activeBiomeCfg.maxCoins || 300;
    buildWorld(cfg.biome);
    if (garageGroup) garageGroup.visible = false;
    if (worldGroup) worldGroup.visible = true;
    if (Track.group) Track.group.visible = true;
    applyWorldAtmosphere(cfg.biome, 0);
    if (garageCar) garageCar.visible = false;
    if (pedestal) pedestal.visible = false;

    P.car = makeCar(cfg, { flames: true, shadow: true, headlights: true });
    scene.add(P.car);
    P.s = 0;
    P.x = 0;
    P.y = 0;
    P.vy = 0;
    P.pitch = 0;
    P.speed = 0;
    P.target = 32;
    P.steer = 0;
    P.vx = 0;
    P.spin = 0;
    P.spinV = 0;
    P.spinAttackT = 0;
    P.boostT = 0;
    P.boostMax = 1.6;
    P.spinCool = 0;
    P.inv = 0;
    fovBoost = 0;
    spinBtn.disabled = false;

    raceTakedowns = 0;
    raceJumps = 0;
    raceCoinsRoad = 0;
    raceCoinsTakedown = 0;
    raceCoinsJump = 0;
    raceCoinsFinish = 0;
    raceCoinsEarned = 0;
    raceLap = 1;
    racePhase = "countdown";
    countdownT = 2.7;
    lastCountdownStep = 4;
    camSnap = true;

    // Pick 1-2 Rival Turbo AI indices for this race, with 1 randomly chosen extra-fast Ace opponent
    const rivalCount = clamp(activeBiomeCfg.rivalCount || 1, 1, 2);
    const rivalIndices = new Set();
    const candidateIdx = [1, 2, 3, 4, 5];
    while (rivalIndices.size < rivalCount && candidateIdx.length > 0) {
      const pickAt = Math.floor(Math.random() * candidateIdx.length);
      rivalIndices.add(candidateIdx.splice(pickAt, 1)[0]);
    }
    const rivalList = Array.from(rivalIndices);
    const aceIdx = rivalList[Math.floor(Math.random() * rivalList.length)];
    const [aiMin, aiMax] = activeBiomeCfg.aiBaseRange || [28.0, 33.2];

    for (let i = 0; i < 6; i++) {
      const isRival = rivalIndices.has(i);
      const isAce = i === aceIdx;
      const colorHex = `#${new THREE.Color(AI_COLORS[i % AI_COLORS.length]).getHexString()}`;
      const g = makeCar(
        {
          body: isAce ? "formula" : isRival ? "racer" : AI_STYLES[i % AI_STYLES.length],
          primaryColor: colorHex,
          accentColor: isRival ? "#38f2ff" : "#ffffff",
          wheelStyle: isRival ? "sport" : "standard",
          accessory: isRival ? "spoiler" : "none"
        },
        { flames: isRival, shadow: true }
      );
      scene.add(g);
      const startX = LANES[i % LANES.length];
      const baseSpeed = isAce
        ? aiMax + rand(2.0, 2.7)
        : isRival
          ? rand(aiMin + 1.2, aiMax + 1.2)
          : rand(aiMin, aiMax);
      aiCars.push({
        g,
        colorHex,
        isRival,
        isAce,
        s: 14 + i * 18,
        x: startX,
        tx: startX,
        y: 0,
        vy: 0,
        pitch: 0,
        speed: 0,
        base: baseSpeed,
        vx: 0,
        yaw: 0,
        spinV: 0,
        cool: 0,
        inv: 0,
        boostT: 0,
        nitroCool: 0,
        rampCool: 0,
        lastSeenObs: null,
        lastSeenBoost: null,
        lt: rand(1.2, 3.2)
      });
    }

    // 4 Jump Ramps per lap + floating coin arcs (placed safely outside tunnels)
    const rampPositions = [];
    for (let i = 0; i < 4; i++) {
      let rs = 130 + i * (Track.L / 4);
      let tries = 0;
      while (Track.isNearTunnel(rs, 28) && tries < 12) {
        rs = (rs + 48) % Track.L;
        if (rs < 70) rs += 70;
        tries++;
      }
      const rx = pick(LANES);
      rampPositions.push(rs);
      const rg = makeRamp();
      scene.add(rg);
      place(rg, rs, rx, 0);
      ramps.push({ g: rg, s: rs, x: rx, cool: 0 });

      for (let k = 0; k < 3; k++) {
        const cg = makeCoinMesh();
        scene.add(cg);
        pickups.push({
          kind: "coin",
          g: cg,
          s: rs + 8 + k * 7,
          x: rx,
          y: k === 1 ? 3.6 : 2.3,
          cool: 0
        });
      }
    }

    // 4 3D Nitro Bottles per lap
    for (let i = 0; i < 4; i++) {
      const ns = 85 + i * (Track.L / 4);
      const nx = pick(LANES);
      const ng = makeNitroBottle();
      scene.add(ng);
      pickups.push({
        kind: "boost",
        g: ng,
        s: ns,
        x: nx,
        y: 0,
        cool: 0
      });
    }

    // 5 road coin lines (3 coins each = 15 road coins)
    for (let i = 0; i < 5; i++) {
      const baseS = 55 + i * ((Track.L - 90) / 5);
      const cx = pick(LANES);
      for (let k = 0; k < 3; k++) {
        const cg = makeCoinMesh();
        scene.add(cg);
        pickups.push({
          kind: "coin",
          g: cg,
          s: baseS + k * 6,
          x: cx,
          y: 0,
          cool: 0
        });
      }
    }

    // Progressive 3D Obstacles per lap (Dinos, Gerobak Bakso, Cones, Barriers) + 1 roadside accident
    const obsCount = activeBiomeCfg.obstacleCount || 8;
    const movingRatio = activeBiomeCfg.movingObsRatio || 0.25;
    const obsKinds = ["dino", "bakso", "cone", "barrier"];
    for (let i = 0; i < obsCount; i++) {
      let os = 72 + i * ((Track.L - 120) / obsCount);
      if (rampPositions.some((rs) => Math.abs(os - rs) < 28)) {
        os = Math.min(Track.L - 35, os + 32);
      }
      const kind = obsKinds[i % obsKinds.length];
      let g;
      let clearY = 1.8;
      let hitL = 2.4;
      let hitW = 2.1;
      let move = 0;
      let severity = "heavy";
      let msg = "🚧 Awas rintangan!";
      if (kind === "dino") {
        g = makeDinoObstacle(i);
        clearY = 2.6;
        hitL = 2.7;
        hitW = 2.2;
        move = (i / Math.max(1, obsCount)) < movingRatio * 2 || i % 2 === 0 ? 1.8 : 0;
        severity = "heavy";
        msg = "🦖 Awas Dinosaurus!";
      } else if (kind === "bakso") {
        g = makeBaksoCart();
        clearY = 2.4;
        hitL = 2.6;
        hitW = 2.1;
        move = movingRatio >= 0.45 && i % 3 === 1 ? 1.15 : 0;
        severity = "heavy";
        msg = "🍜 Awas Gerobak Bakso!";
      } else if (kind === "cone") {
        g = makeConeCluster();
        clearY = 1.5;
        hitL = 2.1;
        hitW = 2.0;
        severity = "light";
        msg = "🚧 Tersenggol Cone!";
      } else {
        g = makeBarrier();
        clearY = 1.6;
        hitL = 2.1;
        hitW = 2.3;
        severity = "light";
        msg = "🚧 Tersenggol Pembatas!";
      }
      scene.add(g);
      obstacles.push({
        kind,
        severity,
        g,
        s: os,
        x: pick(LANES),
        dir: pick([-1, 1]),
        move,
        clearY,
        hitL,
        hitW,
        msg,
        hitAnim: 0,
        ph: rand(0, 6)
      });
    }

    // Infrequent roadside accident (1 per lap on the road shoulder)
    let accS = Track.L * 0.58;
    if (rampPositions.some((rs) => Math.abs(accS - rs) < 30)) {
      accS += 36;
    }
    const accG = makeAccidentScene();
    scene.add(accG);
    obstacles.push({
      kind: "accident",
      severity: "heavy",
      g: accG,
      s: accS,
      x: pick([-6.8, 6.8]),
      dir: 1,
      move: 0,
      clearY: 2.2,
      hitL: 3.0,
      hitW: 2.4,
      msg: "🚨 Awas kecelakaan di pinggir jalan!",
      hitAnim: 0,
      ph: 0
    });

    // Infrequent Container Trucks (1-3 per lap, spaced cleanly from ramps and other obstacles)
    const [minTrucks, maxTrucks] = activeBiomeCfg.containerCount || [1, 2];
    const truckCount = minTrucks + Math.floor(Math.random() * (maxTrucks - minTrucks + 1));
    for (let t = 0; t < truckCount; t++) {
      let ts = 115 + t * ((Track.L - 180) / Math.max(1, truckCount)) + rand(12, 38);
      let tries = 0;
      while (
        tries < 14 &&
        (rampPositions.some((rs) => Math.abs(ts - rs) < 34) ||
          obstacles.some((ob) => Math.abs(ts - ob.s) < 24))
      ) {
        ts = ((ts + 34) % (Track.L - 110)) + 75;
        tries++;
      }
      const tg = makeContainerTruck(t);
      scene.add(tg);
      obstacles.push({
        kind: "container",
        severity: "heavy",
        g: tg,
        s: ts,
        x: pick(LANES),
        dir: 1,
        move: 0,
        clearY: 3.1,
        hitL: 4.6,
        hitW: 2.25,
        msg: "🚛 Awas Truk Kontainer!",
        hitAnim: 0,
        ph: rand(0, 6)
      });
    }

    updateHudLap(1, activeTotalLaps);
    updateHudPos(7);
    updateHudTakedown(0);
    updateHudCoins(0);
    updateNitroBar();
    rebuildProgressStrip();

    countdownOverlay.hidden = false;
    countdownNumEl.textContent = "3";
    const showTip = isDesktopInput() && !hasShownSpinTip;
    countdownTipEl.hidden = !showTip;
    if (showTip) hasShownSpinTip = true;
    raceBannerEl.classList.remove("on");
    notifyTimerPause();
    syncBgm();
  }

  function finishRace() {
    if (racePhase === "finish") return;
    racePhase = "finish";
    resetInputs();
    updateNitroBar();
    setStageMaximized(false);
    notifyTimerPause();
    raceAudio.engine(false, 0);
    raceAudio.finishFanfare();

    const rank = 1 + aiCars.filter((a) => a.s > P.s).length;
    const finishBonus = rank === 1 ? 40 : rank <= 3 ? 25 : 15;
    awardRaceCoins(finishBonus, "finish");

    trackPoint(P.s, P.x, 3, tv);
    fxAdd.burst(tv, 90, 24, 1.2, 2.8, 0.3, [0xffd23f, 0x38f2ff, 0xff6fa8, 0x7cff6b], 10, 6);

    const statusNow = store.getRewardStatus();
    const totalCoinsNow = statusNow.coins;
    const remSec = Math.max(0, Math.round(statusNow.playableSeconds || 0));
    const remClock = `${String(Math.floor(remSec / 60)).padStart(2, "0")}:${String(remSec % 60).padStart(2, "0")}`;
    finishRankEl.textContent =
      rank === 1 ? "🏆 Juara #1!" : rank <= 3 ? `🥈 Posisi #${rank}!` : `🏁 Finis Posisi #${rank}`;
    finishStatsEl.innerHTML = `
      <div class="rw-finish-row"><span>🪙 Koin Jalanan</span><strong>+${raceCoinsRoad}</strong></div>
      <div class="rw-finish-row"><span>💥 Takedown 360° (${raceTakedowns}×)</span><strong>+${raceCoinsTakedown}</strong></div>
      <div class="rw-finish-row"><span>🚀 Lompatan Ramp (${raceJumps}×)</span><strong>+${raceCoinsJump}</strong></div>
      <div class="rw-finish-row"><span>🏆 Bonus Finis (#${rank})</span><strong>+${raceCoinsFinish}</strong></div>
      <div class="rw-finish-row total"><span>Total Koin Balapan Ini</span><strong>+${raceCoinsEarned} 🪙</strong></div>
      <div class="rw-finish-row"><span>Total Koin Kamu Sekarang</span><strong>${totalCoinsNow} 🪙</strong></div>
      <div class="rw-finish-row"><span>⏱️ Sisa Waktu Bermain</span><strong>${remClock}</strong></div>
    `;
    if (!finishDialog.open) {
      finishDialog.showModal();
    }
  }

  function triggerSpinAttack() {
    if (subMode !== "race" || racePhase !== "racing" || paused || !activeTab || P.spinCool > 0) return;
    P.spinCool = 1.3;
    P.spinAttackT = 0.9;
    P.spinV = 18;
    if (P.boostT < 0.45) {
      P.boostT = 0.45;
      P.boostMax = 0.45;
    }
    raceAudio.spin();
    spinBtn.disabled = true;

    let hitAny = false;
    for (const o of aiCars) {
      const ds = wrapDelta(o.s, P.s, Track.L);
      if (Math.abs(ds) < 8.5 && Math.abs(o.x - P.x) < 5.6 && Math.abs(o.y - P.y) < 2.4) {
        hitAny = true;
        const dir = o.x >= P.x ? 1 : -1;
        o.vx = dir * 16;
        o.spinV = dir * 15;
        o.speed = Math.max(8, o.speed * 0.35);
        o.boostT = 0;
        o.cool = 1.2;
        trackPoint(o.s, o.x, 1.2 + o.y, tv);
        fxAdd.burst(tv, 36, 18, 0.8, 2.2, 0.3, [0xffd23f, 0x38f2ff, 0xff6fa8, 0xffffff], 12, 5);
      }
    }

    if (hitAny) {
      shake = 0.85;
      raceTakedowns += 1;
      updateHudTakedown(raceTakedowns);
      raceAudio.takedown();
      awardRaceCoins(15, "takedown");
      showRaceBanner("💥 TAKEDOWN 360°! +15 🪙");
    }
  }

  function captureCarSnapshot() {
    const status = store.getRewardStatus();
    const cfg = status.carConfig;
    const snapRenderer = new THREE.WebGLRenderer({
      alpha: true,
      antialias: true,
      preserveDrawingBuffer: true
    });
    snapRenderer.setSize(320, 240);
    snapRenderer.setClearColor(0x000000, 0);

    const snapScene = new THREE.Scene();
    snapScene.add(new THREE.HemisphereLight(0xffffff, 0x444466, 1.15));
    const dir = new THREE.DirectionalLight(0xffffff, 0.9);
    dir.position.set(6, 10, 8);
    snapScene.add(dir);

    const car = makeCar(cfg, { flames: false, shadow: false });
    car.rotation.y = 0.65;
    snapScene.add(car);

    const snapCam = new THREE.PerspectiveCamera(40, 320 / 240, 0.1, 100);
    snapCam.position.set(0, 2.4, 6.8);
    snapCam.lookAt(0, 0.9, 0);

    snapRenderer.render(snapScene, snapCam);
    const dataUrl = snapRenderer.domElement.toDataURL("image/png");
    snapRenderer.dispose();
    return dataUrl;
  }

  function setCustStatus(text, tone = "info") {
    custStatusEl.textContent = text;
    custStatusEl.classList.toggle("is-ok", tone === "ok");
    custStatusEl.classList.toggle("is-warn", tone === "warn");
  }

  async function saveSnapshotToStory() {
    const player = store.getCurrentPlayer();
    if (!player || !storyStore) return;
    const dataUrl = captureCarSnapshot();
    await storyStore.saveCarSnapshot(player.id, dataUrl);
    onSnapshotSaved?.(dataUrl);
    setCustStatus("📸 Stiker mobil tersimpan ke Studio Cerita!", "ok");
    raceAudio.coin();
  }

  function renderCustomizer() {
    const status = store.getRewardStatus();
    const cfg = status.carConfig;
    const unlocked = status.unlockedParts;
    const items = GARAGE_CATALOG[activeCat] || [];

    custCatsEl.querySelectorAll("[data-cat]").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.cat === activeCat);
    });

    const isBiomes = activeCat === "biomes";
    biomeToolsEl.hidden = !isBiomes;
    const weatherOn = cfg.weatherEnabled !== false;
    weatherSwitchEl.checked = weatherOn;
    weatherStateTextEl.textContent = weatherOn ? "Aktif" : "Mati";

    custItemsEl.classList.toggle("colors", activeCat === "colors");
    custItemsEl.dataset.cat = activeCat;
    custItemsEl.replaceChildren();
    items.forEach((item) => {
      const isUnlocked = unlocked[activeCat]?.includes(item.id);
      const equippedKey =
        activeCat === "bodies"
          ? "body"
          : activeCat === "colors"
            ? "primaryColor"
            : activeCat === "wheels"
              ? "wheelStyle"
              : activeCat === "accessories"
                ? "accessory"
                : "biome";
      const isEquipped = cfg[equippedKey] === item.id;

      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `rw-part-btn${isEquipped ? " equipped" : ""}${!isUnlocked ? " locked" : ""}`;
      if (activeCat === "colors") {
        btn.innerHTML = `<span class="rw-color-dot" style="background:${item.id}"></span><span>${item.label}</span><small>${isEquipped ? "Dipakai" : isUnlocked ? "Pakai" : `🪙 ${item.cost}`}</small>`;
      } else if (isBiomes && item.badge) {
        btn.innerHTML = `<span>${item.icon ? `${item.icon} ` : ""}${item.label}</span><span class="rw-part-meta">${item.badge}</span><small>${isEquipped ? "Dipakai" : isUnlocked ? "Pakai" : `🪙 ${item.cost}`}</small>`;
      } else {
        btn.innerHTML = `<span>${item.icon ? `${item.icon} ` : ""}${item.label}</span><small>${isEquipped ? "Dipakai" : isUnlocked ? "Pakai" : `🪙 ${item.cost}`}</small>`;
      }

      btn.addEventListener("click", async () => {
        raceAudio.init();
        if (!isUnlocked) {
          const res = store.unlockCarPart(activeCat, item.id, item.cost);
          if (!res.ok) {
            raceAudio.bump();
            setCustStatus(
              `⚠️ Koin belum cukup (butuh 🪙 ${item.cost}). Kerjakan soal atau balapan untuk dapat koin!`,
              "warn"
            );
            return;
          }
          onCoinsChange?.(res.coins);
          raceAudio.coin();
          setCustStatus(`🎉 ${item.label} terbuka!`, "ok");
        } else {
          raceAudio.horn();
          setCustStatus(`✅ ${item.label} dipakai!`, "ok");
        }
        store.saveCarConfig({ [equippedKey]: item.id });
        rebuildGarageCar();
        renderCustomizer();
        const player = store.getCurrentPlayer();
        if (player && storyStore) {
          const dataUrl = captureCarSnapshot();
          await storyStore.saveCarSnapshot(player.id, dataUrl);
          onSnapshotSaved?.(dataUrl);
        }
      });
      custItemsEl.appendChild(btn);
    });
  }

  function switchSubMode(next) {
    resetInputs();
    subMode = next === "race" ? "race" : "garage";
    const isRace = subMode === "race";
    tabGarage.classList.toggle("active", !isRace);
    tabGarage.setAttribute("aria-selected", String(!isRace));
    tabRace.classList.toggle("active", isRace);
    tabRace.setAttribute("aria-selected", String(isRace));
    garageHud.hidden = isRace;
    custStatusEl.hidden = isRace;
    customizerEl.hidden = isRace;
    raceHud.hidden = !isRace;

    if (isRace) {
      raceAudio.init();
      startRace();
    } else {
      racePhase = "idle";
      camSnap = true;
      fovBoost = 0;
      clearRaceEntities();
      raceAudio.engine(false, 0);
      rebuildGarageCar();
      renderCustomizer();
      notifyTimerPause();
      syncBgm();
    }
  }

  tabGarage.addEventListener("click", () => switchSubMode("garage"));
  tabRace.addEventListener("click", () => switchSubMode("race"));
  garageRaceBtn.addEventListener("click", () => tabRace.click());
  stageMaxBtn.addEventListener("click", () => setStageMaximized(!isStageMaximized));
  snapBtn.addEventListener("click", () => {
    raceAudio.init();
    saveSnapshotToStory();
  });

  finishAgainBtn.addEventListener("click", () => {
    if (finishDialog.open) finishDialog.close();
    raceAudio.init();
    startRace();
  });
  finishGarageBtn.addEventListener("click", () => {
    if (finishDialog.open) finishDialog.close();
    switchSubMode("garage");
  });
  finishDialog.addEventListener("cancel", () => {
    switchSubMode("garage");
  });

  weatherSwitchEl.addEventListener("change", () => {
    raceAudio.init();
    const enabled = Boolean(weatherSwitchEl.checked);
    store.saveCarConfig({ weatherEnabled: enabled });
    weatherStateTextEl.textContent = enabled ? "Aktif" : "Mati";
    setCustStatus(
      enabled ? "🌦️ Efek cuaca & atmosfer diaktifkan." : "☀️ Efek cuaca & atmosfer dimatikan.",
      "ok"
    );
  });

  custCatsEl.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-cat]");
    if (!btn) return;
    activeCat = btn.dataset.cat;
    renderCustomizer();
  });

  // Unlock WebAudio BGM on first user interaction inside Garage/Race
  const unlockAudioOnGesture = () => {
    if (!activeTab || paused) return;
    raceAudio.init();
    syncBgm();
  };
  container.addEventListener("pointerdown", unlockAudioOnGesture, { passive: true });

  // Garage drag rotation
  const domEl = renderer.domElement;
  domEl.addEventListener("pointerdown", (e) => {
    if (subMode !== "garage") return;
    garageDragX = e.clientX;
    try {
      domEl.setPointerCapture(e.pointerId);
    } catch {
      // Ignore
    }
  });
  domEl.addEventListener("pointermove", (e) => {
    if (subMode !== "garage" || garageDragX === null) return;
    const dx = e.clientX - garageDragX;
    garageDragX = e.clientX;
    garageYaw += dx * 0.012;
  });
  const endDrag = () => {
    garageDragX = null;
  };
  domEl.addEventListener("pointerup", endDrag);
  domEl.addEventListener("pointercancel", endDrag);

  // Prevent double-tap/double-click zoom anywhere inside the 3D stage
  // (covers #rwSpinBtn even when disabled, steer buttons/zones, #rwStageMaxBtn, and canvas on iOS Safari)
  const preventContextMenu = (e) => e.preventDefault();
  const preventSelectStart = (e) => e.preventDefault();
  const isViewportZoomed = () => (window.visualViewport?.scale || 1) > 1.02;
  const preventZoomInGesture = (e) => {
    // Allow pinch-out if iOS Safari has already zoomed the visual viewport in
    if (isViewportZoomed() && typeof e.scale === "number" && e.scale < 1) {
      return;
    }
    e.preventDefault();
  };
  const preventRaceGesture = (e) => {
    if (activeTab && (isStageMaximized || subMode === "race")) {
      preventZoomInGesture(e);
    }
  };
  stageEl.addEventListener("dblclick", (e) => {
    if (!isViewportZoomed()) e.preventDefault();
  });
  stageEl.addEventListener("contextmenu", preventContextMenu);
  stageEl.addEventListener("selectstart", preventSelectStart);
  stageEl.addEventListener("gesturestart", preventZoomInGesture, { passive: false });
  stageEl.addEventListener("gesturechange", preventZoomInGesture, { passive: false });
  stageEl.addEventListener("gestureend", preventZoomInGesture, { passive: false });
  document.addEventListener("gesturestart", preventRaceGesture, { passive: false });
  document.addEventListener("gesturechange", preventRaceGesture, { passive: false });

  let lastTapMs = 0;
  let lastTapTarget = null;
  let lastTapX = -1;
  let lastTapY = -1;
  stageEl.addEventListener(
    "touchend",
    (e) => {
      const now = performance.now();
      const touch = e.changedTouches && e.changedTouches[0];
      const x = touch ? touch.clientX : -1;
      const y = touch ? touch.clientY : -1;
      const nearSameSpot =
        x >= 0 && lastTapX >= 0 && Math.hypot(x - lastTapX, y - lastTapY) < 48;
      if (!isViewportZoomed() && now - lastTapMs < 300 && (e.target === lastTapTarget || nearSameSpot)) {
        e.preventDefault();
      }
      lastTapMs = now;
      lastTapTarget = e.target;
      lastTapX = x;
      lastTapY = y;
    },
    { passive: false }
  );

  // Race controls (visible arrow buttons + NFS-style split-screen touch zones behind them)
  raceHud.addEventListener("contextmenu", preventContextMenu);
  spinBtn.addEventListener("contextmenu", preventContextMenu);

  const sideFromClientX = (clientX) => {
    const rect = raceHud.getBoundingClientRect();
    return clientX < rect.left + rect.width / 2 ? "l" : "r";
  };

  const releasePointer = (e) => {
    if (activePointers.delete(e.pointerId)) {
      syncSteerState();
    }
  };

  const bindSteerBtn = (btn, side) => {
    const down = (e) => {
      e.preventDefault();
      if (!activeTab || subMode !== "race" || paused) return;
      raceAudio.init();
      activePointers.set(e.pointerId, side);
      try {
        btn.setPointerCapture(e.pointerId);
      } catch {
        // Ignore
      }
      syncSteerState();
    };
    btn.addEventListener("pointerdown", down);
    btn.addEventListener("pointerup", releasePointer);
    btn.addEventListener("pointercancel", releasePointer);
    btn.addEventListener("lostpointercapture", releasePointer);
    btn.addEventListener("contextmenu", preventContextMenu);
  };
  bindSteerBtn(leftBtn, "l");
  bindSteerBtn(rightBtn, "r");

  if (steerZones) {
    steerZones.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      if (!activeTab || subMode !== "race" || paused) return;
      raceAudio.init();
      activePointers.set(e.pointerId, sideFromClientX(e.clientX));
      try {
        steerZones.setPointerCapture(e.pointerId);
      } catch {
        // Ignore
      }
      syncSteerState();
    });
    steerZones.addEventListener("pointermove", (e) => {
      if (!activePointers.has(e.pointerId)) return;
      const nextSide = sideFromClientX(e.clientX);
      if (activePointers.get(e.pointerId) !== nextSide) {
        activePointers.set(e.pointerId, nextSide);
        syncSteerState();
      }
    });
    steerZones.addEventListener("pointerup", releasePointer);
    steerZones.addEventListener("pointercancel", releasePointer);
    steerZones.addEventListener("lostpointercapture", releasePointer);
    steerZones.addEventListener("contextmenu", preventContextMenu);
  }

  let lastHornAt = 0;
  let hornAnimTimer = null;
  function triggerCarHorn() {
    if (!activeTab || subMode !== "race" || paused) return;
    const now = performance.now();
    if (now - lastHornAt < 180) return;
    lastHornAt = now;
    raceAudio.carHorn();
    hornBtn.classList.add("honking");
    if (hornAnimTimer) clearTimeout(hornAnimTimer);
    hornAnimTimer = setTimeout(() => hornBtn.classList.remove("honking"), 180);
    if (P.car) {
      trackPoint(P.s, P.x, 2.2 + P.y, tv);
      fxAdd.burst(tv, 8, 5, 0.4, 1.1, 0.25, [0xffd23f, 0x38f2ff, 0xffffff], -2, 3);
    }
  }

  spinBtn.addEventListener("click", triggerSpinAttack);
  hornBtn.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    triggerCarHorn();
  });
  hornBtn.addEventListener("click", triggerCarHorn);
  hornBtn.addEventListener("contextmenu", preventContextMenu);

  const onKeyDown = (e) => {
    if (e.key === "Escape" && isStageMaximized) {
      if (!document.querySelector("dialog[open]")) {
        setStageMaximized(false);
        e.preventDefault();
      }
      return;
    }
    if (!activeTab || subMode !== "race" || paused) return;
    if (e.key === "ArrowLeft" || e.key === "a" || e.key === "A") {
      KeyInp.l = true;
      syncSteerState();
      e.preventDefault();
    } else if (e.key === "ArrowRight" || e.key === "d" || e.key === "D") {
      KeyInp.r = true;
      syncSteerState();
      e.preventDefault();
    } else if (e.key === " ") {
      triggerSpinAttack();
      e.preventDefault();
    } else if (e.key === "h" || e.key === "H") {
      triggerCarHorn();
      e.preventDefault();
    }
  };
  const onKeyUp = (e) => {
    if (e.key === "ArrowLeft" || e.key === "a" || e.key === "A") {
      KeyInp.l = false;
      syncSteerState();
    }
    if (e.key === "ArrowRight" || e.key === "d" || e.key === "D") {
      KeyInp.r = false;
      syncSteerState();
    }
    if (e.key === " " && activeTab && subMode === "race" && !paused) {
      e.preventDefault();
    }
  };
  const onWindowBlur = () => resetInputs();
  const onVisibilityChange = () => {
    if (document.hidden) resetInputs();
  };
  window.addEventListener("keydown", onKeyDown);
  window.addEventListener("keyup", onKeyUp);
  window.addEventListener("blur", onWindowBlur);
  document.addEventListener("visibilitychange", onVisibilityChange);

  function resize() {
    const rect = canvasHost.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const aspect = rect.width / rect.height;
    renderer.setSize(rect.width, rect.height, false);
    camera.aspect = aspect;
    if (aspect < BASE_ASPECT) {
      // Dynamic horizontal FOV: widen vertical FOV on portrait viewports so side lanes stay visible
      const vFovDeg = (2 * Math.atan(BASE_TAN_HALF_HFOV / aspect) * 180) / Math.PI;
      currentBaseFov = Math.min(MAX_FOV, Math.max(BASE_FOV, vFovDeg));
    } else {
      currentBaseFov = BASE_FOV;
    }
    camera.fov = Math.min(MAX_FOV, currentBaseFov + fovBoost);
    camera.updateProjectionMatrix();
    for (const f of [fxAdd, fxSmoke]) {
      f.mat.uniforms.scale.value = rect.height * PR * 0.85;
    }
  }

  function wrapDelta(a, b, L) {
    return ((((a - b) % L) + L * 1.5) % L) - L * 0.5;
  }

  function pickSafeLane(avoidX) {
    let best = LANES[0];
    let bestDist = -1;
    for (const lx of LANES) {
      const d = Math.abs(lx - avoidX) + rand(0, 1.2);
      if (d > bestDist) {
        bestDist = d;
        best = lx;
      }
    }
    return best;
  }

  function updatePlayerHeadlights(tunnelFac) {
    if (!P.car?.userData?.headlightMat) return;
    const baseNight = activeBiomeCfg?.isNight ? 0.13 : 0;
    const op = Math.max(baseNight, tunnelFac * 0.26);
    P.car.userData.headlightMat.opacity = op;
    const show = op > 0.01;
    for (const b of P.car.userData.headlightBeams || []) {
      b.visible = show;
    }
  }

  const ro = typeof ResizeObserver === "function" ? new ResizeObserver(resize) : null;
  ro?.observe(canvasHost);

  let rafId = null;
  let lastTime = performance.now();
  let elapsed = 0;

  function tick(now) {
    rafId = requestAnimationFrame(tick);
    const dt = Math.min(0.05, (now - lastTime) / 1000);
    lastTime = now;
    if (!activeTab || paused) {
      raceAudio.engine(false, 0);
      return;
    }

    elapsed += dt;
    SWAY.value = elapsed;
    fxAdd.update(dt);
    fxSmoke.update(dt);

    if (subMode === "garage") {
      weatherFX.setHidden();
      if (fovBoost > 0.01) {
        fovBoost = 0;
        camera.fov = currentBaseFov;
        camera.updateProjectionMatrix();
      }
      if (garageDragX === null) garageYaw += dt * 0.55;
      if (pedestal) {
        pedestal.position.set(0, 0, 0);
        pedestal.rotation.set(0, garageYaw, 0);
      }
      if (garageCar) {
        garageCar.position.set(0, 0.55, 0);
        garageCar.rotation.set(0, garageYaw, 0);
      }
      if (garageMechanicArm) {
        garageMechanicArm.rotation.x = Math.sin(elapsed * 4.5) * 0.22;
      }
      tv.set(3.4, 3.9, 9.4);
      tv2.set(-0.3, 1.6, -1.5);
      if (camSnap) {
        camera.position.copy(tv);
        camSnap = false;
      } else {
        camera.position.lerp(tv, 1 - Math.exp(-dt * 6));
      }
      camera.lookAt(tv2);
      raceAudio.engine(false, 0);
    } else if (P.car) {
      if (bannerTimer > 0) {
        bannerTimer -= dt;
        if (bannerTimer <= 0) raceBannerEl.classList.remove("on");
      }

      if (racePhase === "countdown") {
        countdownT -= dt;
        const step = countdownT > 1.8 ? 3 : countdownT > 0.9 ? 2 : countdownT > 0 ? 1 : 0;
        if (step !== lastCountdownStep) {
          lastCountdownStep = step;
          countdownNumEl.classList.remove("rw-countdown-num");
          void countdownNumEl.offsetWidth;
          countdownNumEl.classList.add("rw-countdown-num");
          if (step > 0) {
            countdownNumEl.textContent = String(step);
            raceAudio.countdownBeep(false);
          } else {
            countdownNumEl.textContent = "GAS!";
            raceAudio.countdownBeep(true);
          }
        }
        if (countdownT <= -0.25) {
          racePhase = "racing";
          countdownOverlay.hidden = true;
          showRaceBanner("🏁 GAS! Hindari rintangan & kejar koin!");
          notifyTimerPause();
        }
        place(P.car, P.s, P.x, 0, 0);
        updatePlayerHeadlights(Track.tunnelFactor(P.s));
        for (const o of aiCars) place(o.g, o.s, o.x, 0, 0);
        for (const pk of pickups) {
          pk.g.visible = true;
          place(pk.g, pk.s, pk.x, pk.y || 0, elapsed * 2);
          if (pk.kind === "boost" && pk.g.userData.bottle) {
            pk.g.userData.bottle.position.y = 1.35 + Math.sin(elapsed * 4) * 0.2;
          }
        }
        for (const obs of obstacles) {
          place(obs.g, obs.s, obs.x, 0, obs.kind === "dino" ? Math.PI : 0);
        }
        Track.frame(P.s - 15.5, F1);
        Track.frame(P.s + 17, F2);
        tv.copy(F1.p).addScaledVector(F1.side, P.x * 0.58).addScaledVector(F1.up, 7.0);
        tv2.copy(F2.p).addScaledVector(F2.side, P.x * 0.36).addScaledVector(F2.up, 2.1);
        if (camSnap) {
          camPos.copy(tv);
          camLook.copy(tv2);
          camSnap = false;
        } else {
          camPos.lerp(tv, 1 - Math.exp(-dt * 5));
          camLook.lerp(tv2, 1 - Math.exp(-dt * 7));
        }
        camera.position.copy(camPos);
        camera.lookAt(camLook);
        weatherFX.update(dt, camera.position, isWeatherEnabled(), Track.tunnelFactor(P.s), elapsed);
        updateProgressStrip();
        raceAudio.engine(true, 8);
      } else if (racePhase === "finish") {
        P.speed = damp(P.speed, 0, 2.5, dt);
        P.s += P.speed * dt;
        fovBoost = damp(fovBoost, 0, 4, dt);
        const desiredFov = Math.min(MAX_FOV, currentBaseFov + fovBoost);
        if (Math.abs(camera.fov - desiredFov) > 0.05) {
          camera.fov = desiredFov;
          camera.updateProjectionMatrix();
        }
        place(P.car, P.s, P.x, 0, P.spin);
        spinWheels(P.car, P.speed * dt);
        for (const o of aiCars) {
          o.s += o.speed * dt;
          place(o.g, o.s, o.x, 0, o.yaw);
          spinWheels(o.g, o.speed * dt);
        }
        Track.frame(P.s - 15.5, F1);
        Track.frame(P.s + 17, F2);
        tv.copy(F1.p).addScaledVector(F1.side, P.x * 0.58).addScaledVector(F1.up, 7.8);
        tv2.copy(F2.p).addScaledVector(F2.side, P.x * 0.36).addScaledVector(F2.up, 2.1);
        camPos.lerp(tv, 1 - Math.exp(-dt * 4));
        camLook.lerp(tv2, 1 - Math.exp(-dt * 5));
        camera.position.copy(camPos);
        camera.lookAt(camLook);
        weatherFX.update(dt, camera.position, isWeatherEnabled(), Track.tunnelFactor(P.s), elapsed);
        raceAudio.engine(false, 0);
      } else {
        // Active racing
        if (P.spinCool > 0) {
          P.spinCool = Math.max(0, P.spinCool - dt);
          if (P.spinCool <= 0) spinBtn.disabled = false;
        }
        if (P.spinAttackT > 0) P.spinAttackT = Math.max(0, P.spinAttackT - dt);
        if (P.inv > 0) P.inv = Math.max(0, P.inv - dt);

        const inp = (Inp.r ? 1 : 0) - (Inp.l ? 1 : 0);
        P.steer = damp(P.steer, inp, 10, dt);
        P.x = clamp(P.x + P.steer * 12.8 * dt + P.vx * dt, -PLAYER_MAX_X, PLAYER_MAX_X);
        P.vx = damp(P.vx, 0, 4, dt);

        if (P.boostT > 0) {
          P.boostT = Math.max(0, P.boostT - dt);
          P.target = 56;
        } else {
          P.target = 36;
        }
        P.speed = damp(P.speed, P.target, 2.4, dt);
        const prevS = P.s;
        P.s += P.speed * dt;
        updateNitroBar();

        // Smooth dynamic FOV kick during Nitro boost
        fovBoost = damp(fovBoost, P.boostT > 0 ? 7.5 : 0, 5.5, dt);
        const desiredFov = Math.min(MAX_FOV, currentBaseFov + fovBoost);
        if (Math.abs(camera.fov - desiredFov) > 0.05) {
          camera.fov = desiredFov;
          camera.updateProjectionMatrix();
        }

        // Vertical jump physics
        if (P.y > 0 || P.vy !== 0) {
          P.vy -= 34 * dt;
          P.y += P.vy * dt;
          if (P.y <= 0) {
            P.y = 0;
            P.vy = 0;
            P.pitch = 0;
            trackPoint(P.s, P.x, 0.3, tv);
            fxSmoke.burst(tv, 10, 6, 0.5, 1.5, 3.5, [0xe2e8f0], 0, 1);
          } else {
            P.pitch = clamp(P.vy * 0.032, -0.32, 0.42);
          }
        } else {
          P.pitch = damp(P.pitch, 0, 10, dt);
        }

        const curLap = Math.min(activeTotalLaps, Math.floor(P.s / Track.L) + 1);
        if (curLap > raceLap && P.s < Track.L * activeTotalLaps) {
          raceLap = curLap;
          updateHudLap(raceLap, activeTotalLaps);
          raceAudio.horn();
          showRaceBanner(
            raceLap === activeTotalLaps ? "🔥 LAP TERAKHIR!" : `🏁 LAP ${raceLap}/${activeTotalLaps}!`
          );
        }

        P.spin += P.spinV * dt;
        P.spinV = damp(P.spinV, 0, 3.2, dt);
        if (Math.abs(P.spinV) < 0.6) {
          P.spinV = 0;
          P.spin = damp(P.spin, Math.round(P.spin / 6.283) * 6.283, 7, dt);
        }
        place(P.car, P.s, P.x, P.y, -P.steer * 0.32 + P.spin);
        if (P.pitch) P.car.rotateX(P.pitch);
        P.car.visible = !(P.inv > 0 && Math.floor(P.inv * 12) % 2 === 0);
        spinWheels(P.car, P.speed * dt);

        if (P.boostT > 0) {
          trackPoint(P.s - 2.4, P.x, 0.7 + P.y, tv);
          fxAdd.add(
            tv.x,
            tv.y,
            tv.z,
            rand(-1.2, 1.2),
            rand(0, 2.2),
            rand(-1.2, 1.2),
            0.35,
            1.7,
            0.3,
            pick([0xff9d00, 0xffd23f, 0x38f2ff]),
            0,
            2
          );
        }

        // Update 3D obstacles positions first so both AI and Player test accurate positions
        for (const obs of obstacles) {
          if (obs.move) {
            obs.x += obs.dir * obs.move * dt;
            if (obs.x > OBS_MOVE_MAX_X) {
              obs.x = OBS_MOVE_MAX_X;
              obs.dir = -1;
            } else if (obs.x < -OBS_MOVE_MAX_X) {
              obs.x = -OBS_MOVE_MAX_X;
              obs.dir = 1;
            }
          }
          obs.hitAnim = Math.max(0, obs.hitAnim - dt);
          const hopY =
            obs.hitAnim > 0 && obs.severity === "heavy" && obs.kind !== "container"
              ? Math.sin((obs.hitAnim / 0.7) * Math.PI) * 1.8
              : 0;
          const yaw =
            obs.kind === "dino"
              ? obs.move
                ? obs.dir > 0
                  ? -Math.PI / 2
                  : Math.PI / 2
                : Math.PI
              : obs.kind === "accident" || obs.kind === "container"
                ? 0
                : obs.hitAnim * 4;
          place(obs.g, obs.s, obs.x, hopY, yaw);
          if (obs.kind === "dino" && obs.g.userData.legs) {
            const ph = elapsed * 5 + obs.ph;
            obs.g.userData.legs.forEach((l, idx) => {
              l.rotation.x = Math.sin(ph + idx * Math.PI) * (obs.move ? 0.45 : 0.12);
            });
          }
          if ((obs.kind === "accident" || obs.kind === "container") && obs.g.userData.beacon) {
            const pulse = 0.85 + Math.sin(elapsed * 10 + obs.ph) * 0.35;
            obs.g.userData.beacon.scale.setScalar(0.4 * pulse);
          }

          const ds = wrapDelta(obs.s, P.s, Track.L);
          if (obs.kind === "accident" && ds > 0 && ds < 45 && Math.random() < dt * 6) {
            trackPoint(obs.s, obs.x, 1.4, tv);
            fxSmoke.add(tv.x, tv.y, tv.z, rand(-0.6, 0.6), rand(1.5, 3), rand(-0.6, 0.6), 0.9, 1.4, 3.2, 0xcccccc, -0.5, 1, 0.5);
          }
          if (
            P.inv <= 0 &&
            Math.abs(ds) < obs.hitL &&
            Math.abs(obs.x - P.x) < obs.hitW &&
            P.y < obs.clearY
          ) {
            const dir = P.x >= obs.x ? 1 : -1;
            if (obs.severity === "light") {
              P.inv = 0.65;
              P.speed = Math.max(22, P.speed * 0.78);
              P.boostT = Math.min(P.boostT, 0.3);
              P.vx = dir * 2.5;
              obs.hitAnim = 0.5;
              shake = 0.2;
              raceAudio.bump();
              trackPoint(P.s, P.x, 0.8, tv);
              fxAdd.burst(tv, 10, 8, 0.4, 1.0, 0.2, [0xff9100, 0xffffff], 10, 2);
            } else {
              P.inv = 1.2;
              P.speed = 8;
              P.boostT = 0;
              P.vx = dir * 8;
              P.spinV = dir * 7;
              obs.hitAnim = 0.7;
              shake = 0.75;
              if (obs.kind === "dino") raceAudio.roar();
              else raceAudio.crash();
              trackPoint(P.s, P.x, 1, tv);
              fxSmoke.burst(tv, 18, 9, 0.9, 2.5, 5.5, [0xdddddd, 0xbbbbbb], -1, 2);
            }
            showRaceBanner(obs.msg);
          }
        }

        // AI cars: natural obstacle avoidance, obstacle hits, ramp jumps, Rival Turbo NOS & gentle catch-up
        const dodgeSkill = activeBiomeCfg.dodgeSkill || 0.67;
        for (const o of aiCars) {
          o.cool = Math.max(0, o.cool - dt);
          o.inv = Math.max(0, o.inv - dt);
          o.boostT = Math.max(0, o.boostT - dt);
          o.nitroCool = Math.max(0, o.nitroCool - dt);
          o.rampCool = Math.max(0, o.rampCool - dt);

          // Natural partial obstacle avoidance (~65-72% dodge)
          for (const obs of obstacles) {
            const dObs = wrapDelta(obs.s, o.s, Track.L);
            if (dObs > 4 && dObs < 28 && Math.abs(obs.x - o.x) < obs.hitW + 1.2) {
              if (o.lastSeenObs !== obs) {
                o.lastSeenObs = obs;
                if (Math.random() < dodgeSkill) {
                  o.tx = pickSafeLane(obs.x);
                  o.lt = rand(1.4, 2.6);
                }
              }
              break;
            }
          }

          // Rival Turbo AI occasionally aims for Nitro bottles
          if (o.isRival && o.boostT <= 0 && o.nitroCool <= 0) {
            for (const pk of pickups) {
              if (pk.kind !== "boost") continue;
              const dPk = wrapDelta(pk.s, o.s, Track.L);
              if (dPk > 4 && dPk < 34) {
                if (o.lastSeenBoost !== pk) {
                  o.lastSeenBoost = pk;
                  if (Math.random() < 0.58) {
                    o.tx = pk.x;
                    o.lt = rand(1.4, 2.2);
                  }
                }
                break;
              }
            }
          }

          o.lt -= dt;
          if (o.lt < 0) {
            o.lt = rand(1.8, 3.8);
            o.tx = rand(-6.5, 6.5);
          }

          // Gentle catch-up rubber-banding so race stays lively even after obstacle crashes
          const gap = P.s - o.s;
          let catchUp = 0;
          if (gap > 28) catchUp = clamp((gap - 28) * 0.09, 0, 4.5);
          else if (gap < -45) catchUp = clamp((gap + 45) * 0.06, -3.5, 0);
          const aiTargetSpeed = clamp(o.base + catchUp + (o.boostT > 0 ? 14 : 0), 16, 54);
          o.speed = damp(o.speed, aiTargetSpeed, o.boostT > 0 ? 2.6 : 1.0, dt);

          o.s += o.speed * dt;
          o.x = clamp(o.x + o.vx * dt, -AI_MAX_X, AI_MAX_X);
          o.vx = damp(o.vx, 0, 3, dt);
          o.x = clamp(damp(o.x, o.tx, 1.35, dt), -AI_MAX_X, AI_MAX_X);

          // AI vertical jump physics
          const distToPlayer = Math.abs(wrapDelta(o.s, P.s, Track.L));
          if (o.y > 0 || o.vy !== 0) {
            o.vy -= 34 * dt;
            o.y += o.vy * dt;
            if (o.y <= 0) {
              o.y = 0;
              o.vy = 0;
              o.pitch = 0;
              if (distToPlayer < 85) {
                trackPoint(o.s, o.x, 0.3, tv);
                fxSmoke.burst(tv, 7, 5, 0.45, 1.2, 2.8, [0xe2e8f0], 0, 0.8);
              }
            } else {
              o.pitch = clamp(o.vy * 0.032, -0.3, 0.4);
            }
          } else {
            o.pitch = damp(o.pitch, 0, 10, dt);
          }

          if (o.spinV) {
            o.yaw += o.spinV * dt;
            o.spinV = damp(o.spinV, 0, 1.8, dt);
            if (Math.abs(o.spinV) < 0.6) o.spinV = 0;
          } else {
            o.yaw = damp(o.yaw, Math.round(o.yaw / 6.283) * 6.283, 4, dt);
          }

          place(o.g, o.s, o.x, o.y, o.yaw);
          if (o.pitch) o.g.rotateX(o.pitch);
          spinWheels(o.g, o.speed * dt);

          // Rival / AI Nitro flame trail
          if (o.boostT > 0 && distToPlayer < 130) {
            trackPoint(o.s - 2.3, o.x, 0.7 + o.y, tv);
            fxAdd.add(
              tv.x,
              tv.y,
              tv.z,
              rand(-0.9, 0.9),
              rand(0, 1.6),
              rand(-0.9, 0.9),
              0.3,
              1.4,
              0.25,
              pick([0x38f2ff, 0xff9100, 0xffd23f]),
              0,
              2
            );
          }

          // AI vs Jump Ramps
          if (o.y < 0.7 && o.rampCool <= 0) {
            for (const r of ramps) {
              const dRamp = wrapDelta(r.s, o.s, Track.L);
              if (Math.abs(dRamp) < 3.2 && Math.abs(r.x - o.x) < 2.8) {
                o.rampCool = 1.6;
                o.vy = 15.5;
                o.boostT = Math.max(o.boostT, 0.85);
                break;
              }
            }
          }

          // AI vs Obstacles
          if (o.inv <= 0) {
            for (const obs of obstacles) {
              const dObs = wrapDelta(obs.s, o.s, Track.L);
              if (
                Math.abs(dObs) < obs.hitL &&
                Math.abs(obs.x - o.x) < obs.hitW &&
                o.y < obs.clearY
              ) {
                const dir = o.x >= obs.x ? 1 : -1;
                if (obs.severity === "light") {
                  o.inv = 0.7;
                  o.speed = Math.max(16, o.speed * 0.76);
                  o.vx = dir * 3.5;
                  obs.hitAnim = Math.max(obs.hitAnim, 0.45);
                  if (distToPlayer < 75) {
                    trackPoint(o.s, o.x, 0.8, tv);
                    fxAdd.burst(tv, 8, 7, 0.35, 0.9, 0.2, [0xff9100, 0xffffff], 10, 2);
                  }
                } else {
                  o.inv = 1.25;
                  o.speed = Math.max(10, o.speed * 0.4);
                  o.boostT = 0;
                  o.vx = dir * 9;
                  o.spinV = dir * 9;
                  obs.hitAnim = Math.max(obs.hitAnim, 0.7);
                  if (distToPlayer < 85) {
                    trackPoint(o.s, o.x, 1.0, tv);
                    fxSmoke.burst(tv, 12, 8, 0.75, 2.0, 4.2, [0xdddddd, 0xbbbbbb], -1, 2);
                  }
                }
                break;
              }
            }
          }

          // Rival Turbo AI vs NOS bottles (does NOT consume or hide the bottle for the player!)
          if (o.isRival && o.nitroCool <= 0) {
            for (const pk of pickups) {
              if (pk.kind !== "boost") continue;
              const dPk = wrapDelta(pk.s, o.s, Track.L);
              if (Math.abs(dPk) < 3.5 && Math.abs(pk.x - o.x) < 2.8 && o.y < 2.6) {
                o.boostT = 1.65;
                o.nitroCool = 7.0;
                if (distToPlayer < 110) {
                  trackPoint(o.s, o.x, 1.1, tv);
                  fxAdd.burst(tv, 16, 11, 0.5, 1.3, 0.2, [0x38f2ff, 0xffd23f], 6, 3);
                }
                break;
              }
            }
          }

          // Player vs AI collision
          const ds = wrapDelta(o.s, P.s, Track.L);
          if (
            Math.abs(ds) < 4.2 &&
            Math.abs(o.x - P.x) < 2.3 &&
            Math.abs(o.y - P.y) < 1.8 &&
            o.cool <= 0
          ) {
            o.cool = 0.9;
            const dir = o.x >= P.x ? 1 : -1;
            if (P.spinAttackT > 0) {
              o.vx = dir * 16;
              o.spinV = dir * 15;
              o.speed = Math.max(8, o.speed * 0.35);
              o.boostT = 0;
              shake = 0.85;
              raceTakedowns += 1;
              updateHudTakedown(raceTakedowns);
              raceAudio.takedown();
              awardRaceCoins(15, "takedown");
              showRaceBanner("💥 TAKEDOWN 360°! +15 🪙");
            } else if (ds > 1.1) {
              P.speed = Math.max(10, P.speed * 0.5);
              P.boostT = 0;
              P.s = Math.max(0, P.s - 0.8);
              o.speed = Math.min(36, o.speed + 4);
              raceAudio.bump();
              shake = 0.35;
              showRaceBanner("⚠️ Nabrak dari belakang! Melambat!");
            } else {
              P.vx = -dir * 6;
              o.vx = dir * 6;
              P.speed = Math.max(12, P.speed * 0.85);
              raceAudio.bump();
              shake = 0.3;
            }
            trackPoint(o.s, (o.x + P.x) / 2, 1 + Math.max(P.y, o.y), tv);
            fxAdd.burst(tv, 18, 12, 0.5, 1.2, 0.2, [0xffd23f, 0xffffff], 12, 3);
          }
        }

        // Player Jump Ramps
        for (const r of ramps) {
          if (r.cool > 0) r.cool = Math.max(0, r.cool - dt);
          const ds = wrapDelta(r.s, P.s, Track.L);
          if (Math.abs(ds) < 3.2 && Math.abs(r.x - P.x) < 2.8 && P.y < 0.7 && r.cool <= 0) {
            r.cool = 1.5;
            P.vy = 16.5;
            if (P.boostT < 0.9) {
              P.boostT = 0.9;
              P.boostMax = 0.9;
            }
            raceJumps += 1;
            raceAudio.jump();
            awardRaceCoins(5, "jump");
            showRaceBanner("🚀 LOMPATAN SUPER! +5 🪙");
          }
        }

        // Player Pickups (Nitro Bottles & Coins)
        for (const pk of pickups) {
          if (pk.cool > 0) {
            pk.cool -= dt;
            pk.g.visible = false;
            continue;
          }
          pk.g.visible = true;
          place(pk.g, pk.s, pk.x, pk.y || 0, elapsed * 2);
          if (pk.kind === "boost" && pk.g.userData.bottle) {
            pk.g.userData.bottle.position.y = 1.35 + Math.sin(elapsed * 4) * 0.22;
          }
          const ds = wrapDelta(pk.s, P.s, Track.L);
          if (
            Math.abs(ds) < 3.5 &&
            Math.abs(pk.x - P.x) < 2.6 &&
            Math.abs((pk.y || 0) - P.y) < 2.8
          ) {
            pk.cool = 6;
            if (pk.kind === "boost") {
              P.boostT = 1.6;
              P.boostMax = 1.6;
              raceAudio.boost();
              showRaceBanner("⚡ NITRO BOOST!");
            } else {
              raceAudio.coin();
              awardRaceCoins(5, "road");
            }
          }
        }

        const rank = 1 + aiCars.filter((a) => a.s > P.s).length;
        updateHudPos(rank);
        updateProgressStrip();

        if (P.s >= Track.L * activeTotalLaps && prevS < Track.L * activeTotalLaps) {
          finishRace();
        }

        // Tunnel atmosphere lighting & player headlights
        const playerTunFac = Track.tunnelFactor(P.s);
        const camTunFac = Track.tunnelFactor(P.s - 15.5);
        applyWorldAtmosphere(currentBiome, playerTunFac);
        updatePlayerHeadlights(playerTunFac);

        Track.frame(P.s - 15.5, F1);
        Track.frame(P.s + 17, F2);
        tv.copy(F1.p).addScaledVector(F1.side, P.x * 0.58).addScaledVector(F1.up, 7.0 + P.y * 0.45);
        tv2.copy(F2.p).addScaledVector(F2.side, P.x * 0.36).addScaledVector(F2.up, 2.1 + P.y * 0.3);
        if (camSnap) {
          camPos.copy(tv);
          camLook.copy(tv2);
          camSnap = false;
        } else {
          camPos.lerp(tv, 1 - Math.exp(-dt * 5));
          camLook.lerp(tv2, 1 - Math.exp(-dt * 7));
        }
        camera.position.copy(camPos);
        if (shake > 0) {
          shake = Math.max(0, shake - dt * 2);
          const k = shake * 0.55;
          camera.position.x += rand(-k, k);
          camera.position.y += rand(-k, k);
        }
        camera.lookAt(camLook);
        weatherFX.update(
          dt,
          camera.position,
          isWeatherEnabled(),
          Math.max(playerTunFac, camTunFac),
          elapsed
        );
        raceAudio.engine(true, P.speed);
      }
    }

    if (worldSky) worldSky.position.copy(camera.position);
    renderer.render(scene, camera);
  }

  rebuildGarageCar();
  renderCustomizer();
  resize();
  syncBgm();
  rafId = requestAnimationFrame(tick);

  return {
    setActive(on) {
      activeTab = Boolean(on);
      if (!activeTab) {
        resetInputs();
        setStageMaximized(false);
        raceAudio.engine(false, 0);
      } else {
        resize();
      }
      syncBgm();
      notifyTimerPause();
    },
    setPaused(p) {
      paused = Boolean(p);
      if (paused) {
        resetInputs();
        setStageMaximized(false);
        raceAudio.engine(false, 0);
      }
      syncBgm();
    },
    syncMute() {
      raceAudio.syncMute();
      syncBgm();
    },
    stopAudio() {
      raceAudio.stopAll();
    },
    shouldPauseTimer,
    getSubMode() {
      return subMode;
    },
    refresh() {
      rebuildGarageCar();
      renderCustomizer();
    },
    destroy() {
      if (rafId !== null) cancelAnimationFrame(rafId);
      if (hornAnimTimer) clearTimeout(hornAnimTimer);
      ro?.disconnect();
      desktopMq?.removeEventListener?.("change", onDesktopMqChange);
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", onWindowBlur);
      document.removeEventListener("visibilitychange", onVisibilityChange);
      document.removeEventListener("gesturestart", preventRaceGesture);
      document.removeEventListener("gesturechange", preventRaceGesture);
      resetInputs();
      setStageMaximized(false);
      if (garageBiomeTex) garageBiomeTex.dispose();
      weatherFX.rainGeo.dispose();
      weatherFX.rainMat.dispose();
      weatherFX.ptGeo.dispose();
      weatherFX.ptMat.dispose();
      raceAudio.destroy();
      renderer.dispose();
    }
  };
}
