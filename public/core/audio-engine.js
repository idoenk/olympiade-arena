/**
 * Shared synthesized Web Audio API SFX and dual-language (id-ID / en-US)
 * Web Speech API TTS engine with zero external audio files.
 */

export const SPEED_PRESETS = [
  { idx: 0, id: "normal", mult: 1.0, name: "Normal", shortLabel: "1.0x", label: "⚡ 1.0x" },
  { idx: 1, id: "fast", mult: 1.18, name: "Cepat", shortLabel: "1.2x", label: "🚀 1.2x" },
  { idx: 2, id: "slow", mult: 0.85, name: "Lambat", shortLabel: "0.85x", label: "🐢 0.85x" }
];

export const SPEED_PREVIEW_TEXT = {
  "id-ID": "Halo! Ini contoh kecepatan suara.",
  "en-US": "Hello! This is a voice speed test."
};

export const SPEECH_PRESETS = {
  "id-ID": {
    correct: [
      { text: "Benar!", sfx: "win" },
      { text: "Kicau... kicau...", sfx: "chirp", pitch: 1.42, rate: 1.12 },
      { text: "Mantap!", sfx: "win", pitch: 1.2 },
      { text: "Pintar sekali!", sfx: "chirp", pitch: 1.24 }
    ],
    wrong: [
      { text: "Ups, belum tepat.", sfx: "no" },
      { text: "Wah, masih salah.", sfx: "tettoot", pitch: 0.94, rate: 1.02 },
      { text: "Hampir benar.", sfx: "no" }
    ]
  },
  "en-US": {
    correct: [
      { text: "Correct!", sfx: "win" },
      { text: "Awesome!", sfx: "chirp", pitch: 1.38, rate: 1.1 },
      { text: "Great job!", sfx: "win", pitch: 1.2 },
      { text: "Super smart!", sfx: "chirp", pitch: 1.24 }
    ],
    wrong: [
      { text: "Oops, not quite.", sfx: "no" },
      { text: "Hmm, still wrong.", sfx: "tettoot", pitch: 0.94, rate: 1.02 },
      { text: "Almost.", sfx: "no" }
    ]
  }
};

export class AudioEngine {
  constructor(store) {
    this.store = store;
    this.ctx = null;
    this.voices = [];
    this.lastPick = {};
    this._speechToken = 0;
    this._activeUtterance = null;
    this._speechState = { speaking: false, source: null };
    this._speechListeners = new Set();
    this._speechWatchdog = null;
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

  getSpeechState() {
    return { ...this._speechState };
  }

  isSpeaking(source = null) {
    return this._speechState.speaking && (source === null || this._speechState.source === source);
  }

  onSpeechStateChange(listener) {
    if (typeof listener !== "function") return () => {};
    this._speechListeners.add(listener);
    return () => {
      this._speechListeners.delete(listener);
    };
  }

  _clearSpeechWatchdog() {
    if (this._speechWatchdog) {
      clearTimeout(this._speechWatchdog);
      this._speechWatchdog = null;
    }
  }

  _emitSpeechState(speaking, source = null) {
    const nextSpeaking = Boolean(speaking);
    const nextSource = nextSpeaking ? source || "generic" : null;
    if (
      this._speechState.speaking === nextSpeaking &&
      this._speechState.source === nextSource
    ) {
      return;
    }
    this._speechState = { speaking: nextSpeaking, source: nextSource };
    const snapshot = { ...this._speechState };
    for (const listener of Array.from(this._speechListeners)) {
      try {
        listener(snapshot);
      } catch {
        // Keep speech lifecycle isolated from subscriber errors
      }
    }
  }

  _armSpeechWatchdog(token, delayMs = 700) {
    this._clearSpeechWatchdog();
    this._speechWatchdog = setTimeout(() => {
      this._speechWatchdog = null;
      if (token !== this._speechToken) return;
      if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
      if (!window.speechSynthesis.speaking && !window.speechSynthesis.pending) {
        this._activeUtterance = null;
        this._emitSpeechState(false, null);
        return;
      }
      this._armSpeechWatchdog(token, 350);
    }, delayMs);
  }

  stopSpeech() {
    this._speechToken += 1;
    this._clearSpeechWatchdog();
    this._activeUtterance = null;
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    this._emitSpeechState(false, null);
  }

  speak(
    text,
    { lang = "id-ID", pitch = 1.08, rate = 1.02, source = "generic", speedMult = null, ignoreMute = false } = {}
  ) {
    if ((!ignoreMute && this.isMuted()) || !text) return false;
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return false;

    const token = ++this._speechToken;
    this._clearSpeechWatchdog();
    this._activeUtterance = null;
    window.speechSynthesis.cancel();

    const utter = new SpeechSynthesisUtterance(String(text));
    utter.lang = lang;
    const speed = Number.isFinite(speedMult) ? speedMult : this.getSpeedPreset().mult;
    utter.rate = Math.min(1.6, Math.max(0.6, rate * speed));
    utter.pitch = pitch;

    const prefix = lang.slice(0, 2).toLowerCase();
    const match =
      this.voices.find((v) => v.lang.toLowerCase() === lang.toLowerCase()) ||
      this.voices.find((v) => v.lang.toLowerCase().startsWith(prefix));
    if (match) utter.voice = match;

    const finish = () => {
      if (token !== this._speechToken) return;
      this._clearSpeechWatchdog();
      this._activeUtterance = null;
      this._emitSpeechState(false, null);
    };

    utter.onstart = () => {
      if (token !== this._speechToken) return;
      this._emitSpeechState(true, source);
    };
    utter.onend = finish;
    utter.onerror = finish;

    this._activeUtterance = utter;
    this._emitSpeechState(true, source);
    window.speechSynthesis.speak(utter);
    this._armSpeechWatchdog(token, 700);
    return true;
  }

  _resolveSpeechLang(lang) {
    if (typeof lang === "string" && lang.toLowerCase().startsWith("en")) {
      return "en-US";
    }
    return "id-ID";
  }

  previewSpeed(speedIdx, { lang = "id-ID", ignoreMute = false, source = null } = {}) {
    const parsed = Number.parseInt(speedIdx, 10);
    const safeIdx = Number.isFinite(parsed) && parsed >= 0 ? parsed % SPEED_PRESETS.length : 0;
    const preset = SPEED_PRESETS[safeIdx];
    const resolvedSource = source || `speed-test:${preset.idx}`;
    if (this.isSpeaking(resolvedSource)) {
      this.stopSpeech();
      return false;
    }
    const resolvedLang = this._resolveSpeechLang(lang);
    const sampleText = SPEED_PREVIEW_TEXT[resolvedLang] || SPEED_PREVIEW_TEXT["id-ID"];
    return this.speak(sampleText, {
      lang: resolvedLang,
      speedMult: preset.mult,
      ignoreMute,
      source: resolvedSource
    });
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
      rate: preset.rate ?? 1.05,
      source: "feedback"
    });
    return preset;
  }
}
