/**
 * Offline WebAudio engine + sampled SFX synthesizer for 3D Car Garage and Circuit Race.
 * Uses lightweight local MP3 loops/clips under public/assets/audio/car/ when decoded,
 * falling back seamlessly to 100% WebAudio synthesis while decoding or if unavailable.
 */

function midiToHz(n) {
  return 440 * Math.pow(2, (n - 69) / 12);
}

const CAR_AUDIO_FILES = {
  engine: "../../assets/audio/car/engine-loop.mp3",
  boost: "../../assets/audio/car/boost-roar.mp3",
  rev: "../../assets/audio/car/garage-rev.mp3",
  hornCar: "../../assets/audio/car/horn-car.mp3",
  hornTruck: "../../assets/audio/car/horn-truck.mp3",
  hornService: "../../assets/audio/car/horn-service.mp3",
  crash: "../../assets/audio/car/crash.mp3"
};

// Interior loop slice of engine-loop.mp3 (periodic every 1.60s, immune to MP3 encoder padding)
const ENGINE_LOOP_START = 0.25;
const ENGINE_LOOP_DURATION = 1.6;

// Cache raw fetched ArrayBuffers across AudioContext lifecycles
const rawAudioCache = new Map();

function fetchAudioBytes(key) {
  const relPath = CAR_AUDIO_FILES[key];
  if (!relPath) return Promise.resolve(null);
  if (rawAudioCache.has(key)) return rawAudioCache.get(key);
  let url;
  try {
    url = new URL(relPath, import.meta.url).href;
  } catch {
    return Promise.resolve(null);
  }
  const p = fetch(url)
    .then((res) => (res.ok ? res.arrayBuffer() : null))
    .catch(() => null);
  rawAudioCache.set(key, p);
  return p;
}

export const BGM_TRACKS = {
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

export function createRaceAudio(store) {
  let ctx = null;
  let out = null;
  let sfxGain = null;
  let musGain = null;
  let eng = null;
  let engSample = null;
  let noiseBuf = null;
  let buffers = Object.create(null);
  let lastEngineOn = false;
  let lastEngineSpeed = 0;
  let bgmMode = "off"; // "off" | "garage" | "race" | custom key in BGM_TRACKS
  let bgmPaused = false;
  let bgmStep = 0;
  let bgmNext = 0;
  let bgmTimer = null;

  const isMuted = () => Boolean(store?.getSettings?.().mute);
  // Keep race BGM balanced slightly lower so sampled engine & vehicle SFX remain crisp
  const targetMusGain = () => (bgmMode === "garage" ? 0.32 : 0.13);

  function applyEngineState(on, speed) {
    if (!ctx) return;
    const active = Boolean(on) && !isMuted() && !bgmPaused;
    const t = ctx.currentTime;
    const s = Math.max(0, Math.min(62, Number(speed) || 0));
    const u = Math.min(1, s / 56);

    if (engSample) {
      const rate = 0.78 + u * 0.74;
      const cutoff = 750 + u * 3400;
      const gain = active ? 0.11 + u * 0.14 : 0;
      engSample.src.playbackRate.setTargetAtTime(rate, t, 0.08);
      engSample.lp.frequency.setTargetAtTime(cutoff, t, 0.1);
      engSample.g.gain.setTargetAtTime(gain, t, active ? 0.1 : 0.07);
      if (eng) {
        eng.g.gain.setTargetAtTime(0, t, 0.05);
      }
      return;
    }

    if (eng) {
      const f = 42 + s * 2.8;
      eng.o1.frequency.setTargetAtTime(f, t, 0.1);
      eng.o2.frequency.setTargetAtTime(f * 0.5 + 2, t, 0.1);
      eng.lp.frequency.setTargetAtTime(360 + s * 12, t, 0.15);
      eng.g.gain.setTargetAtTime(active ? 0.04 : 0, t, 0.12);
    }
  }

  function startSampledEngine(activeCtx, buf) {
    if (!activeCtx || ctx !== activeCtx || !sfxGain || !buf || engSample) return;
    try {
      const src = activeCtx.createBufferSource();
      const lp = activeCtx.createBiquadFilter();
      const g = activeCtx.createGain();
      const loopStart = Math.min(ENGINE_LOOP_START, Math.max(0, buf.duration - 0.5));
      const loopEnd = Math.min(buf.duration - 0.05, loopStart + ENGINE_LOOP_DURATION);
      src.buffer = buf;
      src.loop = true;
      src.loopStart = loopStart;
      src.loopEnd = loopEnd > loopStart + 0.2 ? loopEnd : buf.duration;
      lp.type = "lowpass";
      lp.frequency.value = 900;
      g.gain.value = 0;
      src.connect(lp);
      lp.connect(g);
      g.connect(sfxGain);
      src.start(activeCtx.currentTime, loopStart);
      engSample = { src, lp, g };
      applyEngineState(lastEngineOn, lastEngineSpeed);
    } catch {
      engSample = null;
    }
  }

  function preloadSamples(activeCtx) {
    for (const key of Object.keys(CAR_AUDIO_FILES)) {
      if (buffers[key]) continue;
      fetchAudioBytes(key).then((bytes) => {
        if (!bytes || ctx !== activeCtx) return;
        let decodePromise;
        try {
          decodePromise = activeCtx.decodeAudioData(bytes.slice(0));
        } catch {
          return;
        }
        Promise.resolve(decodePromise)
          .then((decoded) => {
            if (!decoded || ctx !== activeCtx) return;
            buffers[key] = decoded;
            if (key === "engine") {
              startSampledEngine(activeCtx, decoded);
            }
          })
          .catch(() => {});
      });
    }
  }

  function applyMuteState() {
    if (!ctx || !out) return;
    const muted = isMuted() || bgmPaused;
    const t = ctx.currentTime;
    out.gain.setTargetAtTime(isMuted() ? 0 : 0.85, t, 0.03);
    if (musGain) {
      musGain.gain.setTargetAtTime(!muted && bgmMode !== "off" ? targetMusGain() : 0, t, 0.06);
    }
    if (muted) {
      if (eng) eng.g.gain.setTargetAtTime(0, t, 0.03);
      if (engSample) engSample.g.gain.setTargetAtTime(0, t, 0.03);
    } else if (lastEngineOn) {
      applyEngineState(true, lastEngineSpeed);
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
      buffers = Object.create(null);
      engSample = null;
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

      preloadSamples(ctx);

      bgmNext = ctx.currentTime + 0.08;
      if (!bgmTimer) {
        bgmTimer = setInterval(tickBgm, 60);
      }
    } catch {
      ctx = null;
    }
  }

  function playSample(key, { gain = 0.42, rate = 1, offset = 0, duration = null, fadeOut = 0, lowpass = 0 } = {}) {
    if (!ctx || isMuted() || bgmPaused) return false;
    const buf = buffers[key];
    if (!buf) return false;
    try {
      const t = ctx.currentTime;
      const src = ctx.createBufferSource();
      src.buffer = buf;
      src.playbackRate.setValueAtTime(rate, t);

      const g = ctx.createGain();
      const peakGain = Math.max(0.0001, gain);
      g.gain.setValueAtTime(peakGain, t);

      let node = src;
      if (lowpass > 0) {
        const lp = ctx.createBiquadFilter();
        lp.type = "lowpass";
        lp.frequency.setValueAtTime(lowpass, t);
        node.connect(lp);
        node = lp;
      }
      node.connect(g);
      g.connect(sfxGain || out);

      const maxDur = Math.max(0.04, buf.duration - offset);
      const playDur = duration != null ? Math.min(duration, maxDur) : maxDur;
      if (fadeOut > 0 && playDur > fadeOut) {
        g.gain.setValueAtTime(peakGain, t + playDur - fadeOut);
        g.gain.exponentialRampToValueAtTime(0.0001, t + playDur);
      }
      src.start(t, offset, playDur);
      return true;
    } catch {
      return false;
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
      const next = Object.hasOwn(BGM_TRACKS, mode) ? mode : "off";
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
      lastEngineOn = false;
      lastEngineSpeed = 0;
      if (ctx && out) {
        out.gain.setValueAtTime(0, ctx.currentTime);
      }
      if (ctx && eng) {
        eng.g.gain.setValueAtTime(0, ctx.currentTime);
      }
      if (ctx && engSample) {
        engSample.g.gain.setValueAtTime(0, ctx.currentTime);
      }
      if (ctx && ctx.state === "running") {
        ctx.suspend().catch(() => {});
      }
    },
    engine(on, speed) {
      lastEngineOn = Boolean(on);
      lastEngineSpeed = Number(speed) || 0;
      applyEngineState(lastEngineOn, lastEngineSpeed);
    },
    rev() {
      init();
      if (!playSample("rev", { gain: 0.42, rate: 1.0 })) {
        noise(0.32, 420, 0.16, 1300);
        tone(85, 0.34, "sawtooth", 0.11, 210);
      }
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
    carHorn(bodyId = "racer") {
      init();
      const hornKey =
        bodyId === "truck" || bodyId === "firetruck"
          ? "hornTruck"
          : bodyId === "police" || bodyId === "ambulance"
            ? "hornService"
            : "hornCar";
      const hornGain = hornKey === "hornTruck" ? 0.38 : 0.36;
      if (!playSample(hornKey, { gain: hornGain })) {
        // Fun dual-tone "TIN-TIN!" car horn fallback
        tone(440, 0.14, "sawtooth", 0.12, 435, 0);
        tone(554.37, 0.14, "triangle", 0.14, 548, 0);
        tone(440, 0.2, "sawtooth", 0.12, 434, 0.16);
        tone(554.37, 0.2, "triangle", 0.14, 548, 0.16);
      }
    },
    boost() {
      init();
      if (!playSample("boost", { gain: 0.44, rate: 1.02 })) {
        noise(0.55, 500, 0.28, 3200);
        tone(200, 0.45, "sawtooth", 0.08, 880);
      }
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
      if (!playSample("crash", { gain: 0.22, rate: 1.28, offset: 0, duration: 0.28, fadeOut: 0.14, lowpass: 1800 })) {
        noise(0.22, 1200, 0.3, 300);
        tone(140, 0.16, "square", 0.1, 65);
      }
    },
    crash() {
      init();
      if (!playSample("crash", { gain: 0.46 })) {
        noise(0.32, 1600, 0.42, 240);
        tone(140, 0.22, "square", 0.14, 55);
      }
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
      lastEngineOn = false;
      lastEngineSpeed = 0;
      if (bgmTimer) {
        clearInterval(bgmTimer);
        bgmTimer = null;
      }
      if (eng && ctx) {
        eng.g.gain.setTargetAtTime(0, ctx.currentTime, 0.02);
      }
      if (engSample && ctx) {
        engSample.g.gain.setTargetAtTime(0, ctx.currentTime, 0.02);
        try {
          engSample.src.stop();
        } catch {
          // Ignore already stopped source
        }
      }
      if (ctx && typeof ctx.close === "function") {
        ctx.close().catch(() => {});
      }
      ctx = null;
      eng = null;
      engSample = null;
      buffers = Object.create(null);
    }
  };
}
