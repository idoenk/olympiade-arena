/**
 * Offline WebAudio synthesizer for 3D Car Garage, Circuit Race, and future 3D car modes.
 * Provides chiptune BGM loops, continuous engine hum, horn, boost, jump, crash, and reward SFX.
 */

function midiToHz(n) {
  return 440 * Math.pow(2, (n - 69) / 12);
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
  let noiseBuf = null;
  let bgmMode = "off"; // "off" | "garage" | "race" | custom key in BGM_TRACKS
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
