/**
 * Reusable Olympiad quiz session engine supporting MCQ (2-4 options) and
 * tap-to-order sequence (cloze letters, letter scrambles, word ordering),
 * with image/text support, TTS playback, hints, explanations, hearts, and timer cleanup.
 */

export class TimerPool {
  constructor() {
    this.timeouts = new Set();
    this.intervals = new Set();
  }

  set(fn, ms) {
    const id = setTimeout(() => {
      this.timeouts.delete(id);
      fn();
    }, ms);
    this.timeouts.add(id);
    return id;
  }

  every(fn, ms) {
    const id = setInterval(fn, ms);
    this.intervals.add(id);
    return id;
  }

  clear() {
    this.timeouts.forEach(clearTimeout);
    this.intervals.forEach(clearInterval);
    this.timeouts.clear();
    this.intervals.clear();
  }
}

export function escapeHtml(text) {
  return String(text ?? "").replace(/[&<>"']/g, (ch) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[ch]);
}

const DIFFICULTY_LABELS = {
  1: "Mudah",
  2: "Sedang",
  3: "Menantang"
};

const MAX_WRONG_INPUTS_PER_QUESTION = 5;

/**
 * Render the 3-segment subject / category / shard breadcrumb inside #stageCrumb,
 * with clickable subject (map home) and category (filtered map tab) links.
 */
export function renderStageCrumb(
  el,
  {
    subjectLabel,
    category = "olympiad",
    categoryLabel = "Olimpiade",
    shardTitle = "",
    onSubjectClick,
    onCategoryClick
  } = {}
) {
  if (!el) return;
  const targetHash = category === "topic" ? "#topic" : "#olympiad";
  el.innerHTML = `<a class="crumb-link crumb-subj" href="./">${escapeHtml(subjectLabel)}</a><span class="crumb-sep">/</span><a class="crumb-link crumb-cat" href="./${targetHash}">${escapeHtml(categoryLabel)}</a><span class="crumb-sep">/</span><span class="crumb-title">${escapeHtml(shardTitle)}</span>`;

  const handleLinkClick = (cb) => (e) => {
    if (typeof cb !== "function") return;
    if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    cb();
  };

  el.querySelector(".crumb-subj")?.addEventListener("click", handleLinkClick(onSubjectClick));
  el.querySelector(".crumb-cat")?.addEventListener("click", handleLinkClick(onCategoryClick));
}

/**
 * Render a 3-slot flame difficulty badge (inactive slots dimmed) beside the breadcrumb.
 */
export function renderDifficultyBadge(el, difficulty) {
  if (!el) return;
  const level = Number.parseInt(difficulty, 10);
  if (!Number.isFinite(level) || level < 1 || level > 3) {
    el.hidden = true;
    el.replaceChildren();
    return;
  }

  const label = DIFFICULTY_LABELS[level];
  el.hidden = false;
  el.className = `oa-diff-badge diff-${level}`;
  el.setAttribute("aria-label", `Tingkat kesulitan: ${label} (${level} dari 3)`);

  const flamesHtml = [0, 1, 2]
    .map((idx) => `<span class="diff-flame${idx < level ? " on" : ""}">🔥</span>`)
    .join("");
  el.innerHTML = `<span class="diff-flames" aria-hidden="true">${flamesHtml}</span><span class="diff-label">${label}</span>`;
}

export const ALLOWED_MATH_TAGS = new Set([
  "div",
  "span",
  "p",
  "br",
  "sup",
  "sub",
  "b",
  "strong",
  "i",
  "em"
]);

export const ALLOWED_MATH_CLASSES = new Set([
  "math-eq",
  "math-block",
  "math-var",
  "math-sqrt",
  "math-radicand",
  "math-frac",
  "math-num",
  "math-den",
  "math-sym-grid",
  "math-align",
  "math-lhs",
  "math-op",
  "math-rhs",
  "math-box"
]);

/**
 * Safely parse and sanitize rich equation markup into a DocumentFragment using
 * a strict tag and class-token allowlist. Works identically offline across
 * Chrome, Firefox, and Safari without third-party dependencies.
 */
export function sanitizeRichHtmlToFragment(html) {
  const frag = document.createDocumentFragment();
  if (typeof html !== "string" || !html.trim()) return frag;

  const doc = new DOMParser().parseFromString(html, "text/html");

  const walk = (sourceNode, targetParent) => {
    for (const child of Array.from(sourceNode.childNodes)) {
      if (child.nodeType === Node.TEXT_NODE) {
        targetParent.appendChild(document.createTextNode(child.textContent ?? ""));
      } else if (child.nodeType === Node.ELEMENT_NODE) {
        const tag = child.tagName.toLowerCase();
        if (!ALLOWED_MATH_TAGS.has(tag)) continue;

        const cleanEl = document.createElement(tag);
        const rawClass = child.getAttribute("class");
        if (rawClass) {
          const safeClasses = rawClass
            .split(/\s+/)
            .filter((token) => ALLOWED_MATH_CLASSES.has(token));
          if (safeClasses.length > 0) {
            cleanEl.className = safeClasses.join(" ");
          }
        }
        walk(child, cleanEl);
        targetParent.appendChild(cleanEl);
      }
    }
  };

  walk(doc.body, frag);
  return frag;
}

/**
 * Compute session countdown duration in milliseconds from saved settings and
 * actual queued question count (returns 0 when timer is disabled).
 */
export function computeSessionTimeLimitMs(settings = {}, questionCount = 0) {
  const mode = settings?.timerMode || "off";
  if (mode === "auto") {
    const secPerQ = Math.max(5, Number.parseInt(settings.timerPerQuestionSec, 10) || 30);
    return Math.max(1, questionCount) * secPerQ * 1000;
  }
  if (mode === "fixed") {
    const mins = Math.max(1, Number.parseInt(settings.timerSessionMin, 10) || 10);
    return mins * 60 * 1000;
  }
  return 0;
}

/**
 * Format remaining milliseconds as MM:SS (or HH:MM:SS when >= 1 hour).
 */
export function formatClock(ms) {
  const totalSec = Math.max(0, Math.ceil(ms / 1000));
  const hrs = Math.floor(totalSec / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  const pad = (n) => String(n).padStart(2, "0");
  if (hrs > 0) {
    return `${pad(hrs)}:${pad(mins)}:${pad(secs)}`;
  }
  return `${pad(mins)}:${pad(secs)}`;
}

export class QuizSession {
  constructor({
    questions,
    shardKey,
    gameMode = "instant",
    practiceMode = false,
    showHint = true,
    autoSpeak = true,
    timeLimitMs = 0,
    maxHearts = 4,
    audio,
    store,
    scratchpad = null,
    dom,
    callbacks = {}
  }) {
    this.questions = questions;
    this.shardKey = shardKey;
    this.gameMode = gameMode === "exam" ? "exam" : "instant";
    this.examMode = this.gameMode === "exam";
    const normalizedHearts = Number.isFinite(Number(maxHearts))
      ? Math.max(0, Math.floor(Number(maxHearts)))
      : 4;
    this.maxHearts = normalizedHearts;
    this.hearts = normalizedHearts;
    this.practiceMode = !this.examMode && (Boolean(practiceMode) || this.maxHearts === 0);
    this.showHint = this.examMode ? false : showHint !== false;
    this.autoSpeak = autoSpeak !== false;
    this.timeLimitMs = Math.max(0, Number(timeLimitMs) || 0);
    this.remainingMs = this.timeLimitMs;
    this.elapsedMs = 0;
    this.audio = audio;
    this.store = store;
    this.scratchpad = scratchpad;
    this.dom = dom;
    this.callbacks = callbacks;

    this.timers = new TimerPool();
    this.index = 0;
    this.score = 0;
    this.streak = 0;
    this.correctCount = 0;
    this.locked = false;
    this.finished = false;
    this.hintShown = false;
    this.wrongAttempts = 0;
    this._wrongOptionIds = new Set();
    this._wrongInputs = [];
    this._awaitingAdvance = false;
    this._pendingFinish = false;
    this._currentRevealFn = null;
    this._explainActionsRow = null;
    this._nextBtn = null;
    this._examActionsRow = null;
    this._examPrevBtn = null;
    this._examFinishBtn = null;
    this._examNextBtn = null;
    this._qActionsRow = null;
    this._giveUpBtn = null;
    this.results = [];
    this.examAnswers = [];
    this.maxUnlockedIndex = 0;
    this._submittingExam = false;
    this._seqKeyHandler = null;
    this._visHandler = null;
    this._unsubSpeech = null;
    this._passageBtn = null;
    this._timerLastTick = 0;
    this._activeClockStart = 0;
    this._lastEmittedSec = -1;
    this._lastEmittedPaused = null;
    this._preloadedUrls = new Set();
  }

  start() {
    this.timers.clear();
    this._unbindSeqKeyboard();
    this._unbindVisibility();
    this._unbindSpeech();
    this._preloadedUrls.clear();
    this.index = 0;
    this.score = 0;
    this.streak = 0;
    this.correctCount = 0;
    this.hearts = this.maxHearts;
    this.results = [];
    this.examAnswers = Array.isArray(this.questions)
      ? Array(this.questions.length).fill(null)
      : [];
    this.maxUnlockedIndex = 0;
    this._submittingExam = false;
    this.finished = false;
    this.locked = false;
    this.wrongAttempts = 0;
    this._wrongOptionIds.clear();
    this._wrongInputs = [];
    this._awaitingAdvance = false;
    this._pendingFinish = false;
    this._currentRevealFn = null;
    this.remainingMs = this.timeLimitMs;
    this.elapsedMs = 0;
    this._timerLastTick = 0;
    this._activeClockStart = 0;
    this._lastEmittedSec = -1;
    this._lastEmittedPaused = null;
    this._bindControls();
    this._ensureActionControls();
    this._hideActionControls();
    this.scratchpad?.clearAll?.();

    if (!Array.isArray(this.questions) || this.questions.length === 0) {
      this.finished = true;
      this.callbacks.onEmpty?.();
      return;
    }

    this._unsubSpeech =
      this.audio?.onSpeechStateChange?.((state) => this._syncSpeechButtons(state)) || null;
    this._startSessionTimer();
    this._renderCurrent();
  }

  destroy() {
    this._pauseActiveClock();
    this.finished = true;
    this._awaitingAdvance = false;
    this._pendingFinish = false;
    this._currentRevealFn = null;
    this.timers.clear();
    this._unbindSeqKeyboard();
    this._unbindVisibility();
    this._unbindSpeech();
    this._hideActionControls();
    if (this._nextBtn) this._nextBtn.onclick = null;
    if (this._examPrevBtn) this._examPrevBtn.onclick = null;
    if (this._examFinishBtn) this._examFinishBtn.onclick = null;
    if (this._examNextBtn) this._examNextBtn.onclick = null;
    if (this._giveUpBtn) this._giveUpBtn.onclick = null;
    this.scratchpad?.clearAll?.();
    this.audio?.stopSpeech();
  }

  _unbindSpeech() {
    if (this._unsubSpeech) {
      this._unsubSpeech();
      this._unsubSpeech = null;
    }
    this._syncSpeechButtons({ speaking: false, source: null });
  }

  _unbindSeqKeyboard() {
    if (this._seqKeyHandler) {
      document.removeEventListener("keydown", this._seqKeyHandler);
      this._seqKeyHandler = null;
    }
  }

  _unbindVisibility() {
    if (this._visHandler) {
      document.removeEventListener("visibilitychange", this._visHandler);
      this._visHandler = null;
    }
  }

  _emitTimerTick(force = false) {
    if (this.timeLimitMs <= 0) return;
    const displaySec = Math.max(0, Math.ceil(this.remainingMs / 1000));
    const paused = Boolean(this.locked);
    if (!force && displaySec === this._lastEmittedSec && paused === this._lastEmittedPaused) {
      return;
    }
    this._lastEmittedSec = displaySec;
    this._lastEmittedPaused = paused;
    const warnThresholdMs = Math.min(30000, Math.max(10000, Math.round(this.timeLimitMs * 0.2)));
    this.callbacks.onTimerTick?.({
      remainingMs: this.remainingMs,
      totalMs: this.timeLimitMs,
      formatted: formatClock(this.remainingMs),
      urgent: this.remainingMs > 0 && this.remainingMs <= warnThresholdMs,
      paused
    });
  }

  _recordWrongInput(input) {
    this._wrongInputs.push(input);
    if (this._wrongInputs.length > MAX_WRONG_INPUTS_PER_QUESTION) {
      this._wrongInputs.splice(0, this._wrongInputs.length - MAX_WRONG_INPUTS_PER_QUESTION);
    }
  }

  _syncTimedClock() {
    if (this.timeLimitMs <= 0) return;
    const now = Date.now();
    if (!this.finished && !this.locked && !document.hidden && this._timerLastTick > 0) {
      const delta = Math.max(0, now - this._timerLastTick);
      this.remainingMs = Math.max(0, this.remainingMs - delta);
    }
    this._timerLastTick = now;
    this.elapsedMs = Math.min(
      this.timeLimitMs,
      Math.max(0, Math.round(this.timeLimitMs - this.remainingMs))
    );
  }

  _resumeActiveClock() {
    if (this.finished || this.locked || document.hidden) return;
    const now = Date.now();
    if (this.timeLimitMs > 0) {
      this._timerLastTick = now;
    } else if (this._activeClockStart <= 0) {
      this._activeClockStart = now;
    }
  }

  _pauseActiveClock() {
    if (this.timeLimitMs > 0) {
      this._syncTimedClock();
      return;
    }
    if (this._activeClockStart > 0) {
      this.elapsedMs += Math.max(0, Date.now() - this._activeClockStart);
      this._activeClockStart = 0;
    }
  }

  _startSessionTimer() {
    this._visHandler = () => {
      if (document.hidden) {
        this._pauseActiveClock();
      } else {
        this._resumeActiveClock();
      }
    };
    document.addEventListener("visibilitychange", this._visHandler);

    if (this.timeLimitMs <= 0) {
      this._resumeActiveClock();
      return;
    }

    this._timerLastTick = Date.now();
    this._emitTimerTick(true);

    this.timers.every(() => {
      if (this.finished) return;
      const now = Date.now();
      if (this.locked || document.hidden) {
        this._timerLastTick = now;
        return;
      }
      this._syncTimedClock();
      this._emitTimerTick(false);

      if (this.remainingMs <= 0) {
        if (this.examMode) {
          this.locked = true;
          this.audio?.stopSpeech();
          this.audio?.playSfx("no");
          this._gradeExamAndFinish({ timedOut: true });
          return;
        }
        const activeQ = this.currentQuestion();
        if (activeQ && this.wrongAttempts > 0) {
          this.results.push({
            id: activeQ.id,
            correct: false,
            retried: this.wrongAttempts > 1,
            surrendered: false,
            timedOut: true,
            masteryOk: false,
            attempts: Math.max(1, this.wrongAttempts),
            wrongAttempts: this.wrongAttempts,
            wrongInputs: this._wrongInputs.slice()
          });
        }
        this.locked = true;
        this.audio?.stopSpeech();
        this.audio?.playSfx("no");
        this._finish(false, { timedOut: true });
      }
    }, 250);
  }

  _bindControls() {
    if (this.dom.speakBtn) {
      this.dom.speakBtn.onclick = () => this.toggleSpeakCurrent();
    }
    if (this.dom.hintBtn) {
      this.dom.hintBtn.hidden = !this.showHint;
      this.dom.hintBtn.onclick = () => this.toggleHint();
    }
  }

  _ensureActionControls() {
    if (this.dom.explainBox) {
      if (!this.dom.explainBox.hasAttribute("aria-live")) {
        this.dom.explainBox.setAttribute("aria-live", "polite");
      }
      const parent = this.dom.explainBox.parentElement;
      if (parent) {
        let row = parent.querySelector(".oa-explain-actions");
        if (!row) {
          row = document.createElement("div");
          row.className = "oa-explain-actions";
          row.hidden = true;
          const btn = document.createElement("button");
          btn.type = "button";
          btn.className = "oa-btn oa-next-btn";
          row.appendChild(btn);
          this.dom.explainBox.insertAdjacentElement("afterend", row);
        }
        this._explainActionsRow = row;
        this._nextBtn = row.querySelector(".oa-next-btn");
        if (this._nextBtn) {
          this._nextBtn.onclick = () => this._advanceFromManual();
        }

        let examRow = parent.querySelector(".oa-exam-actions");
        if (!examRow) {
          examRow = document.createElement("div");
          examRow.className = "oa-exam-actions";
          examRow.hidden = true;
          examRow.innerHTML = `
            <button type="button" class="oa-btn oa-exam-prev-btn">⬅ Sebelumnya</button>
            <button type="button" class="oa-btn oa-exam-finish-btn">Selesai ✔</button>
            <button type="button" class="oa-btn oa-exam-next-btn">Berikutnya ➡</button>
          `;
          row.insertAdjacentElement("afterend", examRow);
        }
        this._examActionsRow = examRow;
        this._examPrevBtn = examRow.querySelector(".oa-exam-prev-btn");
        this._examFinishBtn = examRow.querySelector(".oa-exam-finish-btn");
        this._examNextBtn = examRow.querySelector(".oa-exam-next-btn");
        if (this._examPrevBtn) {
          this._examPrevBtn.onclick = () => this.goToQuestion(this.index - 1);
        }
        if (this._examFinishBtn) {
          this._examFinishBtn.onclick = () => this._handleExamSubmitClick();
        }
        if (this._examNextBtn) {
          this._examNextBtn.onclick = () => this.goToQuestion(this.index + 1);
        }
      }
    }

    if (this.dom.optsBox?.parentElement) {
      const parent = this.dom.optsBox.parentElement;
      let row = parent.querySelector(".oa-qactions");
      if (!row) {
        row = document.createElement("div");
        row.className = "oa-qactions";
        row.hidden = true;
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "oa-gh oa-giveup-btn";
        row.appendChild(btn);
        this.dom.optsBox.insertAdjacentElement("afterend", row);
      }
      this._qActionsRow = row;
      this._giveUpBtn = row.querySelector(".oa-giveup-btn");
      if (this._giveUpBtn) {
        this._giveUpBtn.onclick = () => this._handleGiveUp();
      }
    }
  }

  _hideActionControls() {
    if (this._explainActionsRow) this._explainActionsRow.hidden = true;
    if (this._examActionsRow) this._examActionsRow.hidden = true;
    if (this._qActionsRow) this._qActionsRow.hidden = true;
  }

  _showGiveUpButton(q) {
    if (!this._qActionsRow || !this._giveUpBtn) return;
    const isEnglish = q?.lang === "en-US";
    this._giveUpBtn.textContent = isEnglish ? "🏳️ Give Up" : "🏳️ Menyerah";
    this._qActionsRow.hidden = false;
  }

  _hideGiveUpButton() {
    if (this._qActionsRow) this._qActionsRow.hidden = true;
  }

  _triggerRetryShake(el) {
    if (!el) return;
    el.classList.remove("oa-retry-shake");
    if (typeof el.offsetWidth === "number") {
      void el.offsetWidth;
    }
    el.classList.add("oa-retry-shake");
    this.timers.set(() => {
      el.classList.remove("oa-retry-shake");
    }, 380);
  }

  currentQuestion() {
    return this.questions[this.index] || null;
  }

  _syncSpeechButtons(state = { speaking: false, source: null, blockedSource: null }) {
    const q = this.currentQuestion();
    const isEnglish = q?.lang === "en-US";
    const isSpeaking = Boolean(state?.speaking);
    const source = state?.source || null;
    const blockedSource = state?.blockedSource || null;

    if (this.dom.speakBtn) {
      const active = isSpeaking && source === "question";
      const blocked = !isSpeaking && blockedSource === "question";
      this.dom.speakBtn.classList.toggle("is-speaking", active);
      this.dom.speakBtn.classList.toggle("is-autoplay-blocked", blocked);
      this.dom.speakBtn.setAttribute("aria-pressed", String(active));
      const label = active
        ? (isEnglish ? "Stop speaking" : "Hentikan suara")
        : blocked
          ? (isEnglish ? "Tap to listen to question" : "Ketuk untuk mendengarkan soal")
          : (isEnglish ? "Listen to question" : "Bacakan soal");
      this.dom.speakBtn.setAttribute("aria-label", label);
      this.dom.speakBtn.setAttribute("title", label);
    }

    if (this._passageBtn) {
      const active = isSpeaking && source === "passage";
      this._passageBtn.classList.toggle("is-speaking", active);
      this._passageBtn.setAttribute("aria-pressed", String(active));
      const label = active
        ? (isEnglish ? "Stop reading story" : "Hentikan pembacaan cerita")
        : (isEnglish ? "Read story aloud" : "Bacakan cerita");
      this._passageBtn.setAttribute("aria-label", label);
      this._passageBtn.setAttribute("title", label);
      const textEl = this._passageBtn.querySelector(".oa-passage-spk-label");
      if (textEl) {
        textEl.textContent = active
          ? (isEnglish ? "Stop" : "Berhenti")
          : (isEnglish ? "Story" : "Cerita");
      }
    }
  }

  speakCurrent({ ignoreMute = false } = {}) {
    const q = this.currentQuestion();
    if (!q || !this.audio) return;
    this.audio.speak(q.prompt.ttsText || q.prompt.text, {
      lang: q.lang || "id-ID",
      source: "question",
      ignoreMute,
      audioKey: q.id ? { questionId: q.id, field: "prompt" } : null
    });
  }

  toggleSpeakCurrent() {
    if (this.audio?.isSpeaking("question")) {
      this.audio.stopSpeech();
      return;
    }
    this.speakCurrent({ ignoreMute: true });
  }

  toggleHint() {
    if (!this.showHint) return;
    const q = this.currentQuestion();
    if (!q || !this.dom.hintBox) return;
    this.hintShown = !this.hintShown;
    this.dom.hintBox.classList.toggle("on", this.hintShown);
    this.dom.hintBtn?.classList.toggle("on", this.hintShown);
    this.dom.hintBtn?.setAttribute("aria-pressed", String(this.hintShown));
    if (this.hintShown && q.hint && this.autoSpeak) {
      this.audio?.speak(q.hint, {
        lang: "id-ID",
        source: "hint",
        audioKey: q.id ? { questionId: q.id, field: "hint" } : null
      });
    } else if (!this.hintShown && this.audio?.isSpeaking("hint")) {
      this.audio.stopSpeech();
    }
  }

  _renderCurrent() {
    const q = this.currentQuestion();
    if (!q) {
      this._finish(true);
      return;
    }

    this.locked = false;
    this.hintShown = false;
    this.wrongAttempts = 0;
    this._wrongOptionIds.clear();
    this._wrongInputs = [];
    this._awaitingAdvance = false;
    this._pendingFinish = false;
    this._currentRevealFn = null;
    this._unbindSeqKeyboard();
    this._hideActionControls();
    this._clearRetryBanner();
    this._clearCelebrateFx();
    this._resumeActiveClock();
    this._emitTimerTick(true);

    if (this.dom.qText) {
      if (typeof q.prompt.html === "string" && q.prompt.html.trim()) {
        this.dom.qText.classList.add("has-rich");
        this.dom.qText.replaceChildren(sanitizeRichHtmlToFragment(q.prompt.html));
      } else {
        this.dom.qText.classList.remove("has-rich");
        this.dom.qText.textContent = q.prompt.text;
      }
    }

    this._renderPassage(q);

    if (this.dom.qMedia) {
      if (q.prompt.media?.src) {
        this.dom.qMedia.replaceChildren(
          this._createDiagramImg(q.prompt.media, { highPriority: true })
        );
        this.dom.qMedia.classList.add("on");
      } else {
        this.dom.qMedia.replaceChildren();
        this.dom.qMedia.classList.remove("on");
      }
    }

    if (this.dom.hintBox) {
      this.dom.hintBox.textContent = this.showHint ? `💡 ${q.hint}` : "";
      this.dom.hintBox.classList.remove("on");
    }
    if (this.dom.hintBtn) {
      this.dom.hintBtn.hidden = !this.showHint;
      this.dom.hintBtn.classList.remove("on");
      this.dom.hintBtn.setAttribute("aria-pressed", "false");
    }

    if (this.dom.explainBox) {
      this.dom.explainBox.textContent = "";
      this.dom.explainBox.classList.remove("on");
    }

    if (this.dom.optsBox) {
      if (q.type === "sequence" && q.sequence) {
        this._renderSequence(q);
      } else if (q.type === "multi-select" && Array.isArray(q.options)) {
        this._renderMultiSelect(q);
      } else {
        this._renderMcq(q);
      }
    }

    if (this.examMode) {
      this._syncExamActionButtons();
    }

    const previousResult =
      this.results.length > 0 ? this.results[this.results.length - 1] : null;
    this.callbacks.onQuestionLoad?.({
      question: q,
      index: this.index,
      total: this.questions.length,
      score: this.score,
      hearts: this.hearts,
      correctCount: this.correctCount,
      streak: this.streak,
      previousCorrect: previousResult ? previousResult.correct : null,
      examMode: this.examMode,
      maxUnlockedIndex: this.maxUnlockedIndex,
      examAnswers: this.examAnswers,
      answeredCount: this._getExamAnsweredCount()
    });

    this._syncSpeechButtons(this.audio?.getSpeechState?.());
    this.scratchpad?.setQuestion?.(q.id || `q-${this.index}`);
    this._preloadNextMedia();

    if (this.autoSpeak) {
      // Auto-read prompt shortly after question appears
      this.timers.set(() => this.speakCurrent(), 260);
    }
  }

  _createDiagramImg(media, { highPriority = false } = {}) {
    const frag = document.createDocumentFragment();
    const img = document.createElement("img");
    img.src = media.src;
    img.alt = media.alt || "";
    img.decoding = "async";
    if (highPriority) {
      img.fetchPriority = "high";
    }
    img.addEventListener(
      "error",
      () => {
        img.hidden = true;
        const parent = img.parentElement;
        if (!parent || parent.querySelector(".oa-img-fallback")) return;
        const fallback = document.createElement("span");
        fallback.className = "oa-img-fallback";
        fallback.textContent = `🖼️ ${media.alt || "Gambar tidak tersedia"}`;
        img.insertAdjacentElement("afterend", fallback);
      },
      { once: true }
    );
    frag.appendChild(img);
    return frag;
  }

  _preloadNextMedia() {
    if (typeof Image === "undefined") return;
    const nextQ = this.questions[this.index + 1];
    if (!nextQ) return;
    const urls = [];
    if (nextQ.prompt?.media?.src) urls.push(nextQ.prompt.media.src);
    if (Array.isArray(nextQ.options)) {
      for (const opt of nextQ.options) {
        if (opt?.media?.src) urls.push(opt.media.src);
      }
    }
    for (const url of urls.slice(0, 5)) {
      if (this._preloadedUrls.has(url)) continue;
      this._preloadedUrls.add(url);
      const img = new Image();
      img.decoding = "async";
      img.src = url;
    }
  }

  _renderPassage(q) {
    const card = this.dom.qText?.closest(".oa-qcard");
    if (!card) return;
    let box = card.querySelector(".oa-passage");
    const passage = q.prompt?.passage;

    if (!passage || !passage.text) {
      this._passageBtn = null;
      if (box) {
        box.innerHTML = "";
        box.classList.remove("on");
      }
      return;
    }

    if (!box) {
      box = document.createElement("div");
      box.className = "oa-passage";
      const anchor = this.dom.qMedia || this.dom.qText.parentElement?.nextSibling || null;
      card.insertBefore(box, anchor);
    }

    const isEnglish = q.lang === "en-US";
    const titleHtml = passage.title
      ? `<span class="oa-passage-title">📖 ${escapeHtml(passage.title)}</span>`
      : `<span class="oa-passage-title">📖 ${isEnglish ? "Story" : "Cerita"}</span>`;

    const formattedBody = escapeHtml(passage.text).replace(
      /\[\[(\d+)\]\]/g,
      (_, num) => `<mark class="oa-blank-pill">(${num}) ____</mark>`
    );

    box.innerHTML = `
      <div class="oa-passage-head">
        ${titleHtml}
        <button type="button" class="oa-passage-spk" aria-pressed="false" aria-label="${isEnglish ? "Read story aloud" : "Bacakan cerita"}" title="${isEnglish ? "Read story aloud" : "Bacakan cerita"}">
          <span class="oa-passage-spk-label">${isEnglish ? "Story" : "Cerita"}</span>
        </button>
      </div>
      <p class="oa-passage-body">${formattedBody}</p>
    `;
    box.classList.add("on");

    const spkBtn = box.querySelector(".oa-passage-spk");
    this._passageBtn = spkBtn;
    if (spkBtn) {
      spkBtn.addEventListener("click", () => {
        if (this.audio?.isSpeaking("passage")) {
          this.audio.stopSpeech();
          return;
        }
        this.audio?.speak(passage.ttsText || passage.text, {
          lang: q.lang || "en-US",
          source: "passage",
          audioKey: q.id ? { questionId: q.id, field: "passage" } : null
        });
      });
    }
  }

  _buildOptionContent(btn, opt) {
    const badge = document.createElement("span");
    badge.className = "opt-badge";
    badge.textContent = opt.id;
    btn.appendChild(badge);

    if (opt.media?.src) {
      btn.appendChild(this._createDiagramImg(opt.media));
    }

    if (typeof opt.html === "string" && opt.html.trim()) {
      const label = document.createElement("span");
      label.className = "opt-label";
      label.replaceChildren(sanitizeRichHtmlToFragment(opt.html));
      btn.appendChild(label);
    } else if (opt.text) {
      const label = document.createElement("span");
      label.className = "opt-label";
      label.textContent = opt.text;
      btn.appendChild(label);
    }
  }

  _renderMcq(q) {
    const count = q.options.length;
    const hasOptionImages = q.options.some((o) => Boolean(o.media?.src));
    const hasWideMedia = q.options.some((o) => Boolean(o.media?.wide));
    const maxLabelLen = Math.max(
      0,
      ...q.options.map((o) => String(o.text || "").trim().length)
    );
    const stackMobile = count === 3 && !hasOptionImages && maxLabelLen > 7;
    this.dom.optsBox.className = `oa-opts cols-${Math.min(4, Math.max(2, count))}${stackMobile ? " stack-mobile" : ""}${hasWideMedia ? " has-wide-media" : ""}`;
    this.dom.optsBox.innerHTML = "";

    const savedMcqId = this.examMode ? this.examAnswers[this.index]?.optionId || null : null;
    const optBtns = q.options.map((opt) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "oa-opt";
      btn.dataset.optId = opt.id;
      if (this.examMode && savedMcqId === opt.id) {
        btn.classList.add("selected");
      }
      this._buildOptionContent(btn, opt);
      btn.addEventListener("click", () => {
        if (this.examMode) {
          this._selectExamMcq(opt.id, optBtns);
        } else {
          this._handleAnswer(opt.id, btn);
        }
      });
      this.dom.optsBox.appendChild(btn);
      return btn;
    });

    this._currentRevealFn = () => {
      optBtns.forEach((btn) => {
        btn.disabled = true;
        const id = btn.dataset.optId;
        if (id === q.answerId) {
          btn.classList.add("ok");
        } else if (this._wrongOptionIds.has(id)) {
          btn.classList.add("no");
        } else {
          btn.classList.add("dim");
        }
      });
    };
  }

  _renderMultiSelect(q) {
    const isEnglish = q.lang === "en-US";
    const count = q.options.length;
    const cols = count <= 2 ? 2 : count === 3 ? 3 : 4;
    const savedMulti = this.examMode ? this.examAnswers[this.index]?.optionIds : null;
    const selected = new Set(Array.isArray(savedMulti) ? savedMulti : []);

    const wrap = this.dom.optsBox;
    wrap.className = "oa-multi-wrap";
    wrap.innerHTML = "";

    const grid = document.createElement("div");
    grid.className = `oa-opts cols-${cols}`;
    grid.setAttribute("role", "group");
    grid.setAttribute(
      "aria-label",
      isEnglish ? "Select all matching answers" : "Pilih semua jawaban yang benar"
    );

    const optBtns = q.options.map((opt) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "oa-opt";
      btn.dataset.optId = opt.id;
      btn.setAttribute("aria-pressed", "false");
      this._buildOptionContent(btn, opt);
      btn.addEventListener("click", () => {
        if (this.locked) return;
        if (selected.has(opt.id)) {
          selected.delete(opt.id);
        } else {
          selected.add(opt.id);
        }
        this.audio?.playSfx("click");
        syncView();
      });
      grid.appendChild(btn);
      return btn;
    });

    const actionsRow = document.createElement("div");
    actionsRow.className = "oa-seq-actions";
    actionsRow.hidden = this.examMode;

    const resetBtn = document.createElement("button");
    resetBtn.type = "button";
    resetBtn.className = "oa-alt oa-seq-reset";
    resetBtn.textContent = isEnglish ? "↺ Reset" : "↺ Ulangi";
    resetBtn.hidden = this.examMode;
    resetBtn.addEventListener("click", () => {
      if (this.locked || selected.size === 0) return;
      selected.clear();
      this.audio?.playSfx("click");
      syncView();
    });

    const checkBtn = document.createElement("button");
    checkBtn.type = "button";
    checkBtn.className = "oa-btn oa-seq-check";
    checkBtn.textContent = isEnglish ? "✓ Check Answer" : "✓ Cek Jawaban";
    checkBtn.setAttribute("aria-disabled", "true");
    checkBtn.hidden = this.examMode;
    checkBtn.addEventListener("click", () => {
      if (this.locked || selected.size === 0 || this.examMode) return;
      submitMulti();
    });

    actionsRow.appendChild(resetBtn);
    actionsRow.appendChild(checkBtn);
    wrap.appendChild(grid);
    wrap.appendChild(actionsRow);

    let lastReady = false;
    const syncView = (emitChange = true) => {
      optBtns.forEach((btn) => {
        const isOn = selected.has(btn.dataset.optId);
        btn.classList.toggle("selected", isOn);
        btn.setAttribute("aria-pressed", String(isOn));
      });
      const ready = selected.size > 0;
      checkBtn.setAttribute("aria-disabled", String(!ready));
      checkBtn.classList.toggle("ready", ready);
      if (this.examMode && emitChange && !this.locked) {
        this.examAnswers[this.index] = ready
          ? { type: "multi-select", optionIds: [...selected].sort() }
          : null;
        this._onExamDraftUpdated();
      }
      if (emitChange && !this.locked && ready !== lastReady) {
        lastReady = ready;
        this.callbacks.onInputStateChange?.({
          question: q,
          type: "multi-select",
          ready,
          selectedCount: selected.size
        });
      } else if (!emitChange) {
        lastReady = ready;
      }
    };

    const revealMulti = ({ fillExpected = false } = {}) => {
      const expected = new Set(q.answerIds || []);
      optBtns.forEach((btn) => {
        const oid = btn.dataset.optId;
        const wasPicked = selected.has(oid);
        const shouldPick = expected.has(oid);
        btn.disabled = true;
        btn.classList.remove("selected");
        if (shouldPick) {
          btn.classList.add("ok");
          if (!wasPicked && !fillExpected) btn.classList.add("missed");
        } else if (!fillExpected && wasPicked) {
          btn.classList.add("no");
        } else {
          btn.classList.add("dim");
        }
      });
      resetBtn.disabled = true;
      checkBtn.disabled = true;
    };
    this._currentRevealFn = revealMulti;

    const submitMulti = () => {
      if (this.locked || this.finished || selected.size === 0) return;
      const expected = new Set(q.answerIds || []);
      const isCorrect =
        selected.size === expected.size &&
        [...expected].every((id) => selected.has(id));

      if (isCorrect) {
        this._handleCorrect(q, { scoreMode: "flat" });
        return;
      }

      this.wrongAttempts += 1;
      this._recordWrongInput([...selected].sort());
      const outOfHearts = !this.practiceMode && this.hearts - 1 <= 0;
      if (outOfHearts) {
        this._handleTerminalWrong(q, { exhausted: false, outOfHearts: true });
        return;
      }

      this._triggerRetryShake(grid);
      this._handleRetryableWrong(q);
    };

    syncView(false);
  }

  _renderSequence(q) {
    const { tokens = [], lockedIndices = [], bank = [], joiner = "" } = q.sequence;
    const lockedSet = new Set(lockedIndices);
    const isWordMode =
      joiner === " " ||
      tokens.some((t) => t.length > 1) ||
      bank.some((t) => t.length > 1);
    const isEnglish = q.lang === "en-US";

    const savedSeqSlots = this.examMode ? this.examAnswers[this.index]?.slots : null;
    const slots = tokens.map((tok, i) => {
      if (lockedSet.has(i)) {
        return { token: tok, locked: true, bankIdx: -1 };
      }
      const saved = Array.isArray(savedSeqSlots) ? savedSeqSlots[i] : null;
      if (saved && !saved.locked && saved.token && Number.isInteger(saved.bankIdx)) {
        return { token: saved.token, locked: false, bankIdx: saved.bankIdx };
      }
      return { token: "", locked: false, bankIdx: -1 };
    });

    const wrap = this.dom.optsBox;
    wrap.className = `oa-seq-wrap${isWordMode ? " word-mode" : ""}`;
    wrap.innerHTML = "";

    const slotsRow = document.createElement("div");
    slotsRow.className = "oa-seq-slots";
    slotsRow.setAttribute("role", "group");
    slotsRow.setAttribute("aria-label", isEnglish ? "Answer slots" : "Kotak susunan jawaban");

    const bankRow = document.createElement("div");
    bankRow.className = "oa-seq-bank";
    bankRow.setAttribute("role", "group");
    bankRow.setAttribute(
      "aria-label",
      isWordMode
        ? (isEnglish ? "Word tiles" : "Pilihan kata")
        : (isEnglish ? "Letter tiles" : "Pilihan huruf")
    );

    const actionsRow = document.createElement("div");
    actionsRow.className = "oa-seq-actions";
    actionsRow.hidden = this.examMode;

    const liveRegion = document.createElement("span");
    liveRegion.className = "visually-hidden";
    liveRegion.setAttribute("aria-live", "polite");

    const slotEls = slots.map((slot, idx) => {
      if (slot.locked) {
        const span = document.createElement("span");
        span.className = "oa-seq-slot locked";
        span.textContent = slot.token;
        span.setAttribute(
          "aria-label",
          isEnglish ? `Fixed ${slot.token}` : `Huruf tetap ${slot.token}`
        );
        slotsRow.appendChild(span);
        return span;
      }
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "oa-seq-slot empty";
      btn.dataset.slotIdx = String(idx);
      btn.addEventListener("click", () => {
        if (this.locked || !slots[idx].token) return;
        const removed = slots[idx].token;
        slots[idx].token = "";
        slots[idx].bankIdx = -1;
        this.audio?.playSfx("click");
        syncView();
        liveRegion.textContent = isEnglish
          ? `Removed ${removed} from slot ${idx + 1}`
          : `${removed} dihapus dari kotak ${idx + 1}`;
      });
      slotsRow.appendChild(btn);
      return btn;
    });

    const tileEls = bank.map((tok, bankIdx) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "oa-seq-tile";
      btn.dataset.bankIdx = String(bankIdx);
      btn.textContent = tok;
      btn.setAttribute(
        "aria-label",
        isEnglish ? `${tok} tile ${bankIdx + 1}` : `${tok} pilihan ${bankIdx + 1}`
      );
      btn.addEventListener("click", () => {
        if (this.locked) return;
        placeTile(bankIdx);
      });
      bankRow.appendChild(btn);
      return btn;
    });

    const resetBtn = document.createElement("button");
    resetBtn.type = "button";
    resetBtn.className = "oa-alt oa-seq-reset";
    resetBtn.textContent = isEnglish ? "↺ Reset" : "↺ Ulangi";
    resetBtn.hidden = this.examMode;
    resetBtn.addEventListener("click", () => {
      if (this.locked) return;
      let changed = false;
      slots.forEach((s) => {
        if (!s.locked && s.token) {
          s.token = "";
          s.bankIdx = -1;
          changed = true;
        }
      });
      if (changed) {
        this.audio?.playSfx("click");
        syncView();
        liveRegion.textContent = isEnglish ? "Cleared all slots" : "Semua kotak dikosongkan";
      }
    });

    const checkBtn = document.createElement("button");
    checkBtn.type = "button";
    checkBtn.className = "oa-btn oa-seq-check";
    checkBtn.textContent = isEnglish ? "✓ Check Answer" : "✓ Cek Jawaban";
    checkBtn.setAttribute("aria-disabled", "true");
    checkBtn.hidden = this.examMode;
    checkBtn.addEventListener("click", () => {
      if (this.locked) return;
      if (!isComplete()) {
        liveRegion.textContent = isEnglish
          ? "Fill all slots first"
          : "Isi semua kotak kosong dulu ya";
        return;
      }
      if (this.examMode) return;
      submitSequence();
    });

    actionsRow.appendChild(resetBtn);
    actionsRow.appendChild(checkBtn);

    wrap.appendChild(slotsRow);
    wrap.appendChild(bankRow);
    wrap.appendChild(actionsRow);
    wrap.appendChild(liveRegion);

    const isComplete = () => slots.every((s) => Boolean(s.token));

    const placeTile = (bankIdx) => {
      if (slots.some((s) => s.bankIdx === bankIdx)) return;
      const targetIdx = slots.findIndex((s) => !s.locked && !s.token);
      if (targetIdx === -1) return;
      slots[targetIdx].token = bank[bankIdx];
      slots[targetIdx].bankIdx = bankIdx;
      this.audio?.playSfx("click");
      syncView();
      liveRegion.textContent = isEnglish
        ? `Placed ${bank[bankIdx]} in slot ${targetIdx + 1}`
        : `${bank[bankIdx]} masuk ke kotak ${targetIdx + 1}`;
    };

    let lastReady = false;
    const syncView = (emitChange = true) => {
      const nextEmpty = slots.findIndex((s) => !s.locked && !s.token);
      const usedSet = new Set(slots.filter((s) => s.bankIdx >= 0).map((s) => s.bankIdx));

      slots.forEach((slot, idx) => {
        if (slot.locked) return;
        const el = slotEls[idx];
        el.textContent = slot.token || "";
        el.className = "oa-seq-slot";
        if (slot.token) {
          el.classList.add("filled");
          el.setAttribute(
            "aria-label",
            isEnglish
              ? `${slot.token}, slot ${idx + 1}, tap to remove`
              : `${slot.token}, kotak ${idx + 1}, ketuk untuk hapus`
          );
        } else {
          el.classList.add("empty");
          if (idx === nextEmpty) el.classList.add("next");
          el.setAttribute(
            "aria-label",
            isEnglish ? `Slot ${idx + 1} empty` : `Kotak ${idx + 1} kosong`
          );
        }
      });

      tileEls.forEach((el, bankIdx) => {
        const used = usedSet.has(bankIdx);
        el.disabled = used;
        el.classList.toggle("used", used);
      });

      const ready = isComplete();
      checkBtn.setAttribute("aria-disabled", String(!ready));
      checkBtn.classList.toggle("ready", ready);
      if (this.examMode && emitChange && !this.locked) {
        this.examAnswers[this.index] = ready
          ? {
              type: "sequence",
              slots: slots.map((s) => ({ token: s.token, locked: s.locked, bankIdx: s.bankIdx }))
            }
          : null;
        this._onExamDraftUpdated();
      }
      if (emitChange && !this.locked && ready !== lastReady) {
        lastReady = ready;
        this.callbacks.onInputStateChange?.({
          question: q,
          type: "sequence",
          ready,
          filledCount: slots.filter((s) => Boolean(s.token)).length,
          totalSlots: slots.length
        });
      } else if (!emitChange) {
        lastReady = ready;
      }
    };

    const revealSequence = ({ fillExpected = false } = {}) => {
      this._unbindSeqKeyboard();
      slots.forEach((slot, idx) => {
        const el = slotEls[idx];
        el.classList.remove("next");
        if (fillExpected) {
          el.textContent = tokens[idx];
          el.className = "oa-seq-slot ok";
        } else {
          const match = slot.token.trim().toUpperCase() === tokens[idx].trim().toUpperCase();
          el.classList.add(match ? "ok" : "no");
        }
        if (!slot.locked) el.disabled = true;
      });
      tileEls.forEach((el) => {
        el.disabled = true;
      });
      resetBtn.disabled = true;
      checkBtn.disabled = true;
    };
    this._currentRevealFn = revealSequence;

    const submitSequence = () => {
      if (this.locked || this.finished || !isComplete()) return;

      const assembled = slots.map((s) => s.token.trim()).join(joiner);
      const expected = tokens.map((t) => t.trim()).join(joiner);
      const isCorrect = assembled.toUpperCase() === expected.toUpperCase();

      if (isCorrect) {
        this._handleCorrect(q, { scoreMode: "flat" });
        return;
      }

      this.wrongAttempts += 1;
      this._recordWrongInput(slots.map((s) => s.token.trim()));
      const outOfHearts = !this.practiceMode && this.hearts - 1 <= 0;
      if (outOfHearts) {
        this._handleTerminalWrong(q, { exhausted: false, outOfHearts: true });
        return;
      }

      this._triggerRetryShake(slotsRow);
      liveRegion.textContent = isEnglish
        ? "Not quite right, try again"
        : "Belum tepat, ayo coba lagi";
      this._handleRetryableWrong(q);
    };

    this._seqKeyHandler = (e) => {
      if (this.locked || e.metaKey || e.ctrlKey || e.altKey) return;
      if (document.querySelector("dialog[open]")) return;
      const tag = e.target?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;

      if (e.key === "Backspace") {
        for (let i = slots.length - 1; i >= 0; i--) {
          if (!slots[i].locked && slots[i].token) {
            e.preventDefault();
            slots[i].token = "";
            slots[i].bankIdx = -1;
            this.audio?.playSfx("click");
            syncView();
            return;
          }
        }
        return;
      }

      if (e.key === "Enter" && isComplete()) {
        if (document.activeElement?.tagName === "BUTTON") return;
        e.preventDefault();
        if (this.examMode) {
          if (this.index < this.questions.length - 1) {
            this.goToQuestion(this.index + 1);
          }
        } else {
          submitSequence();
        }
        return;
      }

      if (!isWordMode && e.key.length === 1) {
        const keyUpper = e.key.toUpperCase();
        const usedSet = new Set(slots.filter((s) => s.bankIdx >= 0).map((s) => s.bankIdx));
        const matchIdx = bank.findIndex(
          (tok, idx) => !usedSet.has(idx) && tok.trim().toUpperCase() === keyUpper
        );
        if (matchIdx !== -1) {
          e.preventDefault();
          placeTile(matchIdx);
        }
      }
    };
    document.addEventListener("keydown", this._seqKeyHandler);

    syncView(false);
  }

  _handleAnswer(optionId, clickedBtn) {
    if (this.locked || this.finished || this._wrongOptionIds.has(optionId)) return;
    const q = this.currentQuestion();
    if (!q) return;

    const isCorrect = optionId === q.answerId;
    if (isCorrect) {
      this._handleCorrect(q, { scoreMode: "mcq" });
      return;
    }

    this.wrongAttempts += 1;
    this._wrongOptionIds.add(optionId);
    this._recordWrongInput(optionId);
    if (clickedBtn) {
      clickedBtn.disabled = true;
      clickedBtn.classList.add("no");
    }

    const totalOptions = Array.isArray(q.options) ? q.options.length : 2;
    const remainingChoices = totalOptions - this.wrongAttempts;
    const outOfHearts = !this.practiceMode && this.hearts - 1 <= 0;

    if (totalOptions <= 2 || remainingChoices <= 1 || outOfHearts) {
      this._handleTerminalWrong(q, {
        exhausted: totalOptions > 2 && remainingChoices <= 1,
        outOfHearts
      });
      return;
    }

    this._handleRetryableWrong(q, { remainingChoices, lastOptionId: optionId });
  }

  _clearCelebrateFx() {
    this.dom.optsBox?.querySelectorAll(".oa-burst-layer, .oa-gain-pop").forEach((el) => el.remove());
  }

  _spawnCelebrateBurst(gain, streak = 0) {
    if (typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches) {
      return;
    }
    const anchor =
      this.dom.optsBox?.querySelector(".oa-opt.ok") ||
      this.dom.optsBox?.querySelector(".oa-seq-check, .oa-multi-check") ||
      this.dom.optsBox;
    if (!anchor) return;

    this._clearCelebrateFx();
    const prevPos = getComputedStyle(anchor).position;
    if (prevPos === "static") {
      anchor.style.position = "relative";
    }

    const burst = document.createElement("span");
    burst.className = "oa-burst-layer";
    burst.setAttribute("aria-hidden", "true");
    const colors = ["var(--oa-gold)", "var(--oa-cyan)", "var(--oa-lime)", "var(--oa-pink)"];
    const count = 12;
    for (let i = 0; i < count; i += 1) {
      const dot = document.createElement("span");
      dot.className = `oa-burst-dot${i % 3 === 0 ? " star" : ""}`;
      const angle = (Math.PI * 2 * i) / count + (i % 2 === 0 ? 0.15 : -0.15);
      const dist = 42 + (i % 3) * 18;
      dot.style.setProperty("--tx", `${Math.round(Math.cos(angle) * dist)}px`);
      dot.style.setProperty("--ty", `${Math.round(Math.sin(angle) * dist)}px`);
      dot.style.setProperty("--rot", `${(i % 2 === 0 ? 1 : -1) * (90 + i * 15)}deg`);
      dot.style.setProperty("--dot-color", colors[i % colors.length]);
      burst.appendChild(dot);
    }

    const pop = document.createElement("span");
    pop.className = "oa-gain-pop";
    pop.setAttribute("aria-hidden", "true");
    pop.textContent = `+${gain}${streak >= 2 ? ` 🔥x${streak}` : ""}`;

    anchor.appendChild(burst);
    anchor.appendChild(pop);

    this.timers.set(() => {
      burst.remove();
      pop.remove();
    }, 780);
  }

  _getRetryBannerHost() {
    return this.dom.explainBox?.parentElement || this.dom.optsBox?.closest(".oa-qcard") || null;
  }

  _clearRetryBanner() {
    const host = this._getRetryBannerHost();
    const existing = host?.querySelector(".oa-retry-banner");
    if (existing) {
      existing.classList.remove("on");
      existing.replaceChildren();
    }
  }

  _showRetryBanner(q, lastOptionId = null) {
    const allowHint = this.examMode
      ? false
      : this.store
        ? this.store.getSettings().showHint !== false
        : this.showHint;
    if (!allowHint) {
      this._clearRetryBanner();
      return;
    }
    const host = this._getRetryBannerHost();
    if (!host) return;
    let banner = host.querySelector(".oa-retry-banner");
    if (!banner) {
      banner = document.createElement("div");
      banner.className = "oa-retry-banner";
      banner.setAttribute("role", "status");
      banner.setAttribute("aria-live", "polite");
      if (this._qActionsRow && this._qActionsRow.parentElement === host) {
        this._qActionsRow.insertAdjacentElement("beforebegin", banner);
      } else if (this.dom.optsBox && this.dom.optsBox.parentElement === host) {
        this.dom.optsBox.insertAdjacentElement("afterend", banner);
      } else if (this.dom.explainBox) {
        this.dom.explainBox.insertAdjacentElement("beforebegin", banner);
      } else {
        host.appendChild(banner);
      }
    }

    const isEnglish = q?.lang === "en-US";
    const trapNote = lastOptionId ? q?.answerMeta?.trapNotes?.[lastOptionId] : null;
    const msg =
      trapNote ||
      (isEnglish
        ? "Almost! Watch out for the trap — try checking again 👀"
        : "Belum tepat — hati-hati jebakan! Coba cek lagi pelan-pelan 👀");

    banner.replaceChildren();
    const head = document.createElement("div");
    head.className = "oa-retry-head";

    const tag = document.createElement("span");
    tag.className = "oa-retry-tag";
    tag.textContent = isEnglish ? "⚠️ Watch the Trap!" : "⚠️ Awas Jebakan!";
    head.appendChild(tag);

    if (this.showHint && q?.hint && !this.hintShown) {
      const hintBtn = document.createElement("button");
      hintBtn.type = "button";
      hintBtn.className = "oa-quick-hint-btn";
      hintBtn.textContent = isEnglish ? "💡 Show Hint" : "💡 Intip Petunjuk";
      hintBtn.addEventListener("click", () => {
        if (!this.hintShown) this.toggleHint();
        hintBtn.remove();
      });
      head.appendChild(hintBtn);
    }

    const p = document.createElement("p");
    p.className = "oa-retry-msg";
    p.textContent = msg;

    banner.appendChild(head);
    banner.appendChild(p);
    banner.classList.add("on");
  }

  _scrollRetryControlsIntoView() {
    const target =
      (this._qActionsRow && !this._qActionsRow.hidden && this._giveUpBtn) ||
      this._getRetryBannerHost()?.querySelector(".oa-retry-banner.on") ||
      null;
    if (!target || typeof target.scrollIntoView !== "function") return;
    const reduced =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;
    const run = () => {
      target.scrollIntoView({
        behavior: reduced ? "auto" : "smooth",
        block: "nearest"
      });
    };
    if (typeof requestAnimationFrame === "function") {
      requestAnimationFrame(run);
    } else {
      run();
    }
  }

  _showExplanation(q, { isCorrect = false } = {}) {
    if (!this.dom.explainBox) return;
    const isEnglish = q?.lang === "en-US";
    const fallback = isEnglish
      ? "The correct answer is highlighted below."
      : "Kunci jawaban yang benar sudah ditandai.";
    const body = q?.explanation || (!isCorrect ? fallback : "");
    if (!body) return;
    this.dom.explainBox.textContent = `${isCorrect ? "✅" : "📘"} ${body}`;
    this.dom.explainBox.classList.add("on");
  }

  _handleCorrect(q, { scoreMode = "mcq" } = {}) {
    this._pauseActiveClock();
    this.locked = true;
    this._hideGiveUpButton();
    this._clearRetryBanner();
    this._currentRevealFn?.({ fillExpected: false });
    this._emitTimerTick(true);

    const retried = this.wrongAttempts > 0;
    let gain = 0;
    if (!retried) {
      this.streak += 1;
      gain = 100 + Math.min(50, (this.streak - 1) * 15);
    } else if (scoreMode === "mcq" && Array.isArray(q.options) && q.options.length > 0) {
      this.streak = 0;
      const n = q.options.length;
      gain = Math.max(0, Math.round(((n - this.wrongAttempts) / n) * 100));
    } else {
      this.streak = 0;
      gain = 50;
    }

    this.results.push({
      id: q.id,
      correct: true,
      retried,
      surrendered: false,
      timedOut: false,
      masteryOk: !retried,
      attempts: this.wrongAttempts + 1,
      wrongAttempts: this.wrongAttempts,
      wrongInputs: this._wrongInputs.slice()
    });
    this.correctCount += 1;
    this.score += gain;
    this._spawnCelebrateBurst(gain, this.streak);
    this.audio?.feedback("correct", { lang: q.lang });
    this.callbacks.onCorrect?.({
      question: q,
      index: this.index,
      total: this.questions.length,
      gain,
      score: this.score,
      streak: this.streak,
      correctCount: this.correctCount,
      retried,
      wrongAttempts: this.wrongAttempts
    });

    this._showExplanation(q, { isCorrect: true });

    this.timers.set(() => {
      if (this.finished) return;
      this.index += 1;
      if (this.index >= this.questions.length) {
        this._finish(true);
      } else {
        this._renderCurrent();
      }
    }, 1450);
  }

  _handleRetryableWrong(q, extra = {}) {
    this.streak = 0;
    if (!this.practiceMode) {
      this.hearts = Math.max(0, this.hearts - 1);
    }
    this._showGiveUpButton(q);
    this._showRetryBanner(q, extra?.lastOptionId ?? null);
    this._scrollRetryControlsIntoView();
    this.audio?.feedback("wrong", { lang: q.lang });
    this.callbacks.onWrong?.({
      question: q,
      index: this.index,
      total: this.questions.length,
      hearts: this.hearts,
      score: this.score,
      retryable: true,
      exhausted: false,
      outOfHearts: false,
      wrongAttempts: this.wrongAttempts,
      ...extra
    });
  }

  _handleTerminalWrong(q, { exhausted = false, outOfHearts = false } = {}) {
    this._pauseActiveClock();
    this.locked = true;
    this.streak = 0;
    if (!this.practiceMode) {
      this.hearts = Math.max(0, this.hearts - 1);
    }
    const finalOutOfHearts = outOfHearts || (!this.practiceMode && this.hearts <= 0);
    this._hideGiveUpButton();
    this._clearRetryBanner();
    this._currentRevealFn?.({ fillExpected: false });
    this._emitTimerTick(true);

    this.results.push({
      id: q.id,
      correct: false,
      retried: this.wrongAttempts > 1,
      surrendered: false,
      timedOut: false,
      masteryOk: false,
      attempts: Math.max(1, this.wrongAttempts),
      wrongAttempts: this.wrongAttempts,
      wrongInputs: this._wrongInputs.slice()
    });
    this.audio?.feedback("wrong", { lang: q.lang });
    this.callbacks.onWrong?.({
      question: q,
      index: this.index,
      total: this.questions.length,
      hearts: this.hearts,
      score: this.score,
      retryable: false,
      exhausted,
      outOfHearts: finalOutOfHearts,
      wrongAttempts: this.wrongAttempts
    });

    const isLastQuestion = this.index >= this.questions.length - 1;
    this._showExplanation(q, { isCorrect: false });
    this._enterManualAdvance(q, { pendingFinish: finalOutOfHearts && !isLastQuestion });
  }

  _handleGiveUp() {
    if (this.locked || this.finished || this.wrongAttempts <= 0) return;
    const q = this.currentQuestion();
    if (!q) return;

    this._pauseActiveClock();
    this.locked = true;
    this.streak = 0;
    this._hideGiveUpButton();
    this._clearRetryBanner();
    this._currentRevealFn?.({ fillExpected: true });
    this._emitTimerTick(true);

    this.audio?.stopSpeech();
    this.audio?.playSfx("click");

    this.results.push({
      id: q.id,
      correct: false,
      retried: true,
      surrendered: true,
      timedOut: false,
      masteryOk: false,
      attempts: Math.max(1, this.wrongAttempts),
      wrongAttempts: this.wrongAttempts,
      wrongInputs: this._wrongInputs.slice()
    });
    this.callbacks.onGiveUp?.({
      question: q,
      index: this.index,
      total: this.questions.length,
      hearts: this.hearts,
      score: this.score,
      wrongAttempts: this.wrongAttempts
    });

    this._showExplanation(q, { isCorrect: false });
    this._enterManualAdvance(q, { pendingFinish: false });
  }

  _enterManualAdvance(q, { pendingFinish = false } = {}) {
    this._awaitingAdvance = true;
    this._pendingFinish = Boolean(pendingFinish);
    if (!this._explainActionsRow || !this._nextBtn) return;

    const isEnglish = q?.lang === "en-US";
    const isEnding = this._pendingFinish || this.index >= this.questions.length - 1;
    if (isEnding) {
      this._nextBtn.textContent = (isEnglish ? "See Results" : "Lihat Hasil") + " ➡";
    } else {
      this._nextBtn.textContent = (isEnglish ? "Next" : "Selanjutnya") + " ➡";
    }
    this._explainActionsRow.hidden = false;
  }

  _advanceFromManual() {
    if (!this._awaitingAdvance || this.finished) return;
    const shouldFinish = this._pendingFinish;
    this._awaitingAdvance = false;
    this._pendingFinish = false;
    this._hideActionControls();
    this.audio?.stopSpeech();
    this.audio?.playSfx("click");

    if (shouldFinish) {
      this._finish(false);
      return;
    }

    this.index += 1;
    if (this.index >= this.questions.length) {
      this._finish(true);
    } else {
      this._renderCurrent();
    }
  }

  _getExamAnsweredCount() {
    if (!Array.isArray(this.examAnswers)) return 0;
    return this.examAnswers.filter((entry) => entry !== null).length;
  }

  _isExamAllAnswered() {
    return (
      Array.isArray(this.questions) &&
      this.questions.length > 0 &&
      this._getExamAnsweredCount() === this.questions.length
    );
  }

  _selectExamMcq(optionId, optBtns) {
    if (!this.examMode || this.locked || this.finished || this._submittingExam) return;
    this.examAnswers[this.index] = { type: "mcq", optionId };
    optBtns.forEach((btn) => {
      btn.classList.toggle("selected", btn.dataset.optId === optionId);
    });
    this.audio?.playSfx("click");
    this._onExamDraftUpdated();
  }

  _onExamDraftUpdated() {
    if (!this.examMode) return;
    if (this.examAnswers[this.index] !== null && this.questions.length > 0) {
      this.maxUnlockedIndex = Math.max(
        this.maxUnlockedIndex,
        Math.min(this.questions.length - 1, this.index + 1)
      );
    }
    this._syncExamActionButtons();
    this.callbacks.onExamAnswerChange?.({
      index: this.index,
      total: this.questions.length,
      answeredCount: this._getExamAnsweredCount(),
      maxUnlockedIndex: this.maxUnlockedIndex,
      allAnswered: this._isExamAllAnswered(),
      examAnswers: this.examAnswers
    });
  }

  _syncExamActionButtons() {
    if (!this.examMode || !this._examActionsRow) return;
    const q = this.currentQuestion();
    const isEnglish = q?.lang === "en-US";
    const total = this.questions.length;
    const allAnswered = this._isExamAllAnswered();
    const currentAnswered = this.examAnswers[this.index] !== null;

    if (this._examPrevBtn) {
      this._examPrevBtn.textContent = "⬅ " + (isEnglish ? "Previous" : "Sebelumnya");
      this._examPrevBtn.disabled = this.index <= 0;
    }
    if (this._examFinishBtn) {
      this._examFinishBtn.textContent = (isEnglish ? "Finish" : "Selesai") + " ✔";
      this._examFinishBtn.disabled = !allAnswered;
    }
    if (this._examNextBtn) {
      this._examNextBtn.textContent = (isEnglish ? "Next" : "Berikutnya") + " ➡";
      this._examNextBtn.disabled = this.index >= total - 1 || !currentAnswered;
    }
    this._examActionsRow.hidden = false;
  }

  goToQuestion(targetIndex) {
    if (!this.examMode || this.finished || this.locked || this._submittingExam) return false;
    if (!Number.isInteger(targetIndex) || targetIndex < 0 || targetIndex >= this.questions.length) {
      return false;
    }
    if (targetIndex > this.maxUnlockedIndex || targetIndex === this.index) return false;

    this.audio?.stopSpeech();
    this.audio?.playSfx("click");
    this.index = targetIndex;
    this._renderCurrent();
    return true;
  }

  async _handleExamSubmitClick() {
    if (!this.examMode || this.finished || this.locked || this._submittingExam) return;
    if (!this._isExamAllAnswered()) return;

    this._submittingExam = true;
    this.locked = true;
    this._pauseActiveClock();
    this._emitTimerTick(true);
    this.audio?.stopSpeech();
    this.audio?.playSfx("click");

    if (typeof this.callbacks.onConfirmSubmit === "function") {
      let confirmed = false;
      try {
        confirmed = Boolean(
          await this.callbacks.onConfirmSubmit({
            answeredCount: this._getExamAnsweredCount(),
            total: this.questions.length
          })
        );
      } catch {
        confirmed = false;
      }
      if (!confirmed || this.finished) {
        this._submittingExam = false;
        if (!this.finished) {
          this.locked = false;
          this._resumeActiveClock();
          this._emitTimerTick(true);
        }
        return;
      }
    }

    this._gradeExamAndFinish({ timedOut: false });
  }

  _gradeExamAndFinish({ timedOut = false } = {}) {
    if (this.finished) return;
    this.results = [];
    this.score = 0;
    this.streak = 0;
    this.correctCount = 0;

    for (let i = 0; i < this.questions.length; i++) {
      const q = this.questions[i];
      const draft = this.examAnswers[i];
      let isCorrect = false;
      let wrongInputs = [];

      if (draft) {
        if (q.type === "sequence" && q.sequence) {
          const expectedTokens = (q.sequence.tokens || []).map((t) => t.trim());
          const joiner = q.sequence.joiner || "";
          const draftTokens = (draft.slots || []).map((s) => String(s.token || "").trim());
          isCorrect =
            draftTokens.join(joiner).toUpperCase() === expectedTokens.join(joiner).toUpperCase();
          if (!isCorrect) wrongInputs = [draftTokens];
        } else if (q.type === "multi-select") {
          const expected = new Set(q.answerIds || []);
          const picked = new Set(draft.optionIds || []);
          isCorrect = picked.size === expected.size && [...expected].every((id) => picked.has(id));
          if (!isCorrect) wrongInputs = [[...picked].sort()];
        } else {
          isCorrect = draft.optionId === q.answerId;
          if (!isCorrect && draft.optionId) wrongInputs = [draft.optionId];
        }
      }

      if (isCorrect) {
        this.streak += 1;
        this.correctCount += 1;
        this.score += 100 + Math.min(50, (this.streak - 1) * 15);
      } else {
        this.streak = 0;
      }

      this.results.push({
        id: q.id,
        correct: isCorrect,
        retried: false,
        surrendered: false,
        timedOut: Boolean(timedOut && !draft),
        masteryOk: isCorrect,
        attempts: 1,
        wrongAttempts: isCorrect ? 0 : 1,
        wrongInputs
      });
    }

    const completed = this._isExamAllAnswered();
    this._finish(completed, { timedOut });
  }

  _finish(completed, { timedOut = false } = {}) {
    if (this.finished) return;
    this._pauseActiveClock();
    if (timedOut && this.timeLimitMs > 0) {
      this.elapsedMs = this.timeLimitMs;
    }
    this.finished = true;
    this._awaitingAdvance = false;
    this._pendingFinish = false;
    this.timers.clear();
    this._unbindSeqKeyboard();
    this._unbindVisibility();
    this._unbindSpeech();
    this._hideActionControls();

    const total = this.questions.length || 1;
    const ratio = this.correctCount / total;
    let stars = 0;
    if (completed) {
      if (ratio >= 0.9) stars = 3;
      else if (ratio >= 0.7) stars = 2;
      else if (ratio >= 0.5) stars = 1;
    }

    const safeElapsedMs = Math.max(0, Math.round(this.elapsedMs));
    const firstTryCorrectCount = this.results.filter((r) => r.masteryOk).length;

    const savedSession =
      this.store?.recordMission(this.shardKey, {
        score: this.score,
        stars,
        results: this.results,
        totalQuestions: this.questions.length,
        correctCount: this.correctCount,
        completed,
        timedOut,
        practiceMode: this.practiceMode,
        gameMode: this.gameMode,
        elapsedMs: safeElapsedMs,
        timeLimitMs: this.timeLimitMs
      }) || null;

    const rewardSummary =
      this.store?.awardSessionReward?.({
        totalQuestions: this.questions.length,
        correctCount: this.correctCount,
        firstTryCorrectCount,
        completed
      }) || null;

    if (stars >= 2) this.audio?.playSfx("fanfare");

    this.callbacks.onFinish?.({
      completed,
      passed: completed && ratio >= 0.6,
      timedOut,
      remainingMs: this.remainingMs,
      elapsedMs: safeElapsedMs,
      timeLimitMs: this.timeLimitMs,
      sessionId: savedSession?.id || null,
      score: this.score,
      stars,
      correctCount: this.correctCount,
      firstTryCorrectCount,
      total: this.questions.length,
      hearts: this.hearts,
      rewardSummary
    });
  }
}
