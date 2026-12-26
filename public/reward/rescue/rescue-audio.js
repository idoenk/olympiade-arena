/**
 * WebAudio + optional local voice clip player for Rescue Missions.
 * Provides looping 2-tone emergency siren, deep air horn, water spray jet,
 * fire-out sizzle, contextual thanks chime, soft bump, and victory fanfare.
 * Falls back cleanly to 100% WebAudio when AUDIO_CLIP_MANIFEST arrays are empty.
 */

import { AUDIO_CLIP_MANIFEST } from "./rescue-config.js";

export function createRescueAudio(store, clipManifest = AUDIO_CLIP_MANIFEST) {
  let ctx = null;
  let sirenNodes = null;
  let sirenOn = false;
  let sirenTimer = null;
  let sirenHi = false;
  let sprayNodes = null;
  let sprayOn = false;
  let paused = false;
  const clipCache = new Map();

  const isMuted = () => Boolean(store?.getSettings?.().mute);

  function init() {
    if (isMuted()) return null;
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) ctx = new AC();
    }
    if (ctx && ctx.state === "suspended") {
      ctx.resume().catch(() => {});
    }
    return ctx;
  }

  function playClip(key) {
    if (isMuted() || paused) return false;
    const list = clipManifest?.[key];
    if (!Array.isArray(list) || list.length === 0) return false;
    const src = list[Math.floor(Math.random() * list.length)];
    if (!src) return false;
    try {
      let el = clipCache.get(src);
      if (!el) {
        el = new Audio(src);
        el.preload = "auto";
        clipCache.set(src, el);
      }
      el.currentTime = 0;
      el.volume = 0.85;
      el.play().catch(() => {});
      return true;
    } catch {
      return false;
    }
  }

  function tone(freq, dur, type = "sine", vol = 0.14, freqEnd = null, delay = 0) {
    if (isMuted() || paused) return;
    const c = init();
    if (!c) return;
    const t0 = c.currentTime + delay;
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t0);
    if (freqEnd !== null) {
      o.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), t0 + dur);
    }
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(vol, t0 + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g);
    g.connect(c.destination);
    o.start(t0);
    o.stop(t0 + dur + 0.03);
  }

  function ensureSiren() {
    if (sirenNodes || !ctx) return;
    const osc = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();
    osc.type = "triangle";
    osc2.type = "sine";
    osc.frequency.value = 640;
    osc2.frequency.value = 1280;
    filter.type = "lowpass";
    filter.frequency.value = 1700;
    gain.gain.value = 0.0001;
    osc.connect(filter);
    osc2.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc2.start();
    sirenNodes = { osc, osc2, gain };
  }

  function stepSirenPitch() {
    if (!sirenNodes || !ctx || !sirenOn || paused || isMuted()) return;
    sirenHi = !sirenHi;
    const f = sirenHi ? 780 : 560;
    const t = ctx.currentTime;
    sirenNodes.osc.frequency.setTargetAtTime(f, t, 0.06);
    sirenNodes.osc2.frequency.setTargetAtTime(f * 2, t, 0.06);
  }

  function applySirenState() {
    const active = sirenOn && !paused && !isMuted();
    if (!active) {
      if (sirenTimer) {
        clearInterval(sirenTimer);
        sirenTimer = null;
      }
      if (sirenNodes && ctx) {
        sirenNodes.gain.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.05);
      }
      return;
    }
    if (!init()) return;
    ensureSiren();
    if (!sirenNodes) return;
    sirenNodes.gain.gain.setTargetAtTime(0.042, ctx.currentTime, 0.08);
    if (!sirenTimer) {
      stepSirenPitch();
      sirenTimer = setInterval(stepSirenPitch, 440);
    }
  }

  function ensureSpray() {
    if (sprayNodes || !ctx) return;
    const bufSize = ctx.sampleRate * 1.5;
    const buf = ctx.createBuffer(1, bufSize, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < bufSize; i++) data[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.value = 1350;
    filter.Q.value = 0.85;
    const gain = ctx.createGain();
    gain.gain.value = 0.0001;
    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start();
    sprayNodes = { src, filter, gain };
  }

  function applySprayState() {
    const active = sprayOn && !paused && !isMuted();
    if (!active) {
      if (sprayNodes && ctx) {
        sprayNodes.gain.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.05);
      }
      return;
    }
    if (!init()) return;
    ensureSpray();
    if (sprayNodes) {
      sprayNodes.gain.gain.setTargetAtTime(0.095, ctx.currentTime, 0.05);
    }
  }

  function stopAll() {
    sirenOn = false;
    sprayOn = false;
    applySirenState();
    applySprayState();
    for (const el of clipCache.values()) {
      try {
        el.pause();
        el.currentTime = 0;
      } catch {
        // Ignore
      }
    }
  }

  return {
    init,
    setSiren(on) {
      sirenOn = Boolean(on);
      applySirenState();
    },
    setSpray(on) {
      sprayOn = Boolean(on);
      applySprayState();
    },
    playHonk() {
      if (isMuted() || paused) return;
      init();
      // Deep firetruck two-tone air horn
      tone(220, 0.24, "sawtooth", 0.13, 212, 0);
      tone(277, 0.24, "sawtooth", 0.11, 268, 0);
      tone(220, 0.18, "sawtooth", 0.11, 215, 0.28);
      tone(277, 0.18, "sawtooth", 0.09, 270, 0.28);
      playClip("honk");
    },
    playThanks() {
      if (isMuted() || paused) return;
      init();
      tone(523, 0.11, "triangle", 0.14, 659, 0);
      tone(659, 0.12, "triangle", 0.14, 784, 0.09);
      tone(1046, 0.2, "sine", 0.14, 1046, 0.18);
      playClip("thanks");
    },
    playBump() {
      if (isMuted() || paused) return;
      init();
      tone(180, 0.16, "triangle", 0.14, 95, 0);
    },
    playFireOut() {
      if (isMuted() || paused) return;
      init();
      tone(660, 0.1, "sine", 0.14, 990, 0);
      tone(990, 0.18, "triangle", 0.15, 1320, 0.08);
    },
    playCoin() {
      if (isMuted() || paused) return;
      init();
      tone(880, 0.1, "sine", 0.12, 1320, 0);
      tone(1320, 0.14, "sine", 0.12, 1760, 0.07);
    },
    playVictory() {
      if (isMuted() || paused) return;
      init();
      const notes = [523, 659, 784, 1046, 1318];
      notes.forEach((n, idx) => tone(n, 0.22, "triangle", 0.15, n, idx * 0.1));
      playClip("victory");
    },
    setPaused(p) {
      paused = Boolean(p);
      applySirenState();
      applySprayState();
    },
    syncMute() {
      applySirenState();
      applySprayState();
    },
    stopAll,
    destroy() {
      stopAll();
      if (sirenTimer) {
        clearInterval(sirenTimer);
        sirenTimer = null;
      }
      if (sirenNodes) {
        try {
          sirenNodes.osc.stop();
          sirenNodes.osc2.stop();
        } catch {
          // Ignore
        }
        sirenNodes = null;
      }
      if (sprayNodes) {
        try {
          sprayNodes.src.stop();
        } catch {
          // Ignore
        }
        sprayNodes = null;
      }
      if (ctx) {
        try {
          ctx.close();
        } catch {
          // Ignore
        }
        ctx = null;
      }
      clipCache.clear();
    }
  };
}
