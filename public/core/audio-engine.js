/**
 * Shared synthesized Web Audio API SFX and dual-language (id-ID / en-US)
 * Web Speech API TTS engine with zero external audio files.
 */

export const SPEED_PRESETS = [
  { mult: 1.0, label: "⚡ 1.0x" },
  { mult: 1.18, label: "🚀 1.2x" },
  { mult: 0.85, label: "🐢 0.85x" }
];

export const SPEECH_PRESETS = {
  "id-ID": {
    correct: [
      { text: "Benar!", sfx: "win" },
      { text: "Kicau... kicau... hebat!", sfx: "chirp", pitch: 1.42, rate: 1.12 },
      { text: "Mantap!", sfx: "win", pitch: 1.2 },
      { text: "Pintar sekali!", sfx: "chirp", pitch: 1.24 }
    ],
    wrong: [
      { text: "Ups, belum tepat.", sfx: "no" },
      { text: "Tet toot, coba lagi ya!", sfx: "tettoot", pitch: 0.94, rate: 1.02 },
      { text: "Hampir benar, perhatikan lagi ya.", sfx: "no" }
    ]
  },
  "en-US": {
    correct: [
      { text: "Correct!", sfx: "win" },
      { text: "Tweet, tweet! Awesome!", sfx: "chirp", pitch: 1.38, rate: 1.1 },
      { text: "Great job!", sfx: "win", pitch: 1.2 },
      { text: "Super smart!", sfx: "chirp", pitch: 1.24 }
    ],
    wrong: [
      { text: "Oops, not quite!", sfx: "no" },
      { text: "Uh-oh, try again!", sfx: "tettoot", pitch: 0.94, rate: 1.02 },
      { text: "Almost! Look closely.", sfx: "no" }
    ]
  }
};

export class AudioEngine {
  constructor(store) {
    this.store = store;
    this.ctx = null;
    this.voices = [];
    this.lastPick = {};
    this._initVoices();
  }

  _initVoices() {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    const load = () => {
      this.voices = window.speechSynthesis.getVoices() || [];
    };
    load();
    window.speechSynthesis.addEventListener?.("voiceschanged", load);
  }

  _ensureCtx() {
    if (this.ctx) {
      if (this.ctx.state === "suspended") {
        this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    }
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;
    this.ctx = new AudioCtx();
    return this.ctx;
  }

  isMuted() {
    return Boolean(this.store?.getSettings().mute);
  }

  getSpeedPreset() {
    const idx = this.store?.getSettings().speedIdx ?? 0;
    return SPEED_PRESETS[idx % SPEED_PRESETS.length];
  }

  playSfx(kind = "click") {
    if (this.isMuted()) return;
    const ac = this._ensureCtx();
    if (!ac) return;
    const now = ac.currentTime;

    const tone = (freq, start, dur, type = "triangle", gainPeak = 0.16, freqEnd = null) => {
      const osc = ac.createOscillator();
      const g = ac.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, start);
      if (freqEnd !== null) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), start + dur);
      }
      g.gain.setValueAtTime(0.001, start);
      g.gain.linearRampToValueAtTime(gainPeak, start + 0.015);
      g.gain.exponentialRampToValueAtTime(0.001, start + dur);
      osc.connect(g);
      g.connect(ac.destination);
      osc.start(start);
      osc.stop(start + dur + 0.02);
    };

    if (kind === "win") {
      tone(523.25, now, 0.11, "triangle", 0.16);
      tone(659.25, now + 0.09, 0.12, "triangle", 0.16);
      tone(783.99, now + 0.18, 0.22, "triangle", 0.18);
    } else if (kind === "chirp") {
      tone(880, now, 0.08, "sine", 0.15, 1480);
      tone(980, now + 0.11, 0.11, "sine", 0.15, 1760);
    } else if (kind === "zap") {
      tone(920, now, 0.18, "sawtooth", 0.11, 240);
    } else if (kind === "goo") {
      tone(280, now, 0.22, "sine", 0.15, 110);
    } else if (kind === "tettoot") {
      tone(290, now, 0.13, "square", 0.09, 250);
      tone(210, now + 0.15, 0.22, "square", 0.09, 175);
    } else if (kind === "no") {
      tone(310, now, 0.14, "triangle", 0.14, 220);
      tone(220, now + 0.13, 0.18, "triangle", 0.14, 170);
    } else if (kind === "fanfare") {
      const notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((n, i) => tone(n, now + i * 0.11, i === 3 ? 0.42 : 0.13, "triangle", 0.17));
    } else {
      tone(620, now, 0.06, "sine", 0.09, 760);
    }
  }

  stopSpeech() {
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
  }

  speak(text, { lang = "id-ID", pitch = 1.08, rate = 1.02 } = {}) {
    if (this.isMuted() || !text) return;
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;

    this.stopSpeech();
    const utter = new SpeechSynthesisUtterance(String(text));
    utter.lang = lang;
    const speed = this.getSpeedPreset().mult;
    utter.rate = Math.min(1.6, Math.max(0.6, rate * speed));
    utter.pitch = pitch;

    const prefix = lang.slice(0, 2).toLowerCase();
    const match =
      this.voices.find((v) => v.lang.toLowerCase() === lang.toLowerCase()) ||
      this.voices.find((v) => v.lang.toLowerCase().startsWith(prefix));
    if (match) utter.voice = match;

    window.speechSynthesis.speak(utter);
  }

  _resolveSpeechLang(lang) {
    if (typeof lang === "string" && lang.toLowerCase().startsWith("en")) {
      return "en-US";
    }
    return "id-ID";
  }

  feedback(type, { lang = "id-ID" } = {}) {
    const resolvedLang = this._resolveSpeechLang(lang);
    const bucket = SPEECH_PRESETS[resolvedLang] || SPEECH_PRESETS["id-ID"];
    const kind = bucket[type] ? type : "correct";
    const arr = bucket[kind];
    const pickKey = `${resolvedLang}:${kind}`;
    let i = Math.floor(Math.random() * arr.length);
    if (arr.length > 1 && i === this.lastPick[pickKey]) {
      i = (i + 1) % arr.length;
    }
    this.lastPick[pickKey] = i;
    const preset = arr[i];
    this.playSfx(preset.sfx);
    this.speak(preset.text, {
      lang: resolvedLang,
      pitch: preset.pitch ?? 1.12,
      rate: preset.rate ?? 1.05
    });
    return preset;
  }
}
