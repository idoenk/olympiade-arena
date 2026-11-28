/**
 * Reusable Olympiad MCQ quiz session engine with dynamic 2-4 option rendering,
 * image/text support, TTS playback, hints, explanations, hearts, and timer cleanup.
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

export class QuizSession {
  constructor({
    questions,
    shardKey,
    practiceMode = false,
    maxHearts = 4,
    audio,
    store,
    dom,
    callbacks = {}
  }) {
    this.questions = questions;
    this.shardKey = shardKey;
    this.practiceMode = practiceMode;
    this.maxHearts = maxHearts;
    this.hearts = maxHearts;
    this.audio = audio;
    this.store = store;
    this.dom = dom;
    this.callbacks = callbacks;

    this.timers = new TimerPool();
    this.index = 0;
    this.score = 0;
    this.streak = 0;
    this.correctCount = 0;
    this.locked = false;
    this.hintShown = false;
    this.results = [];
  }

  start() {
    this.timers.clear();
    this.index = 0;
    this.score = 0;
    this.streak = 0;
    this.correctCount = 0;
    this.hearts = this.maxHearts;
    this.results = [];
    this._bindControls();
    this._renderCurrent();
  }

  destroy() {
    this.timers.clear();
    this.audio?.stopSpeech();
  }

  _bindControls() {
    if (this.dom.speakBtn) {
      this.dom.speakBtn.onclick = () => this.speakCurrent();
    }
    if (this.dom.hintBtn) {
      this.dom.hintBtn.onclick = () => this.toggleHint();
    }
  }

  currentQuestion() {
    return this.questions[this.index] || null;
  }

  speakCurrent() {
    const q = this.currentQuestion();
    if (!q || !this.audio) return;
    this.audio.speak(q.prompt.ttsText || q.prompt.text, { lang: q.lang || "id-ID" });
  }

  toggleHint() {
    const q = this.currentQuestion();
    if (!q || !this.dom.hintBox) return;
    this.hintShown = !this.hintShown;
    this.dom.hintBox.classList.toggle("on", this.hintShown);
    this.dom.hintBtn?.classList.toggle("on", this.hintShown);
    if (this.hintShown && q.hint) {
      this.audio?.speak(q.hint, { lang: "id-ID" });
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

    if (this.dom.qText) {
      this.dom.qText.textContent = `${this.index + 1}. ${q.prompt.text}`;
    }

    if (this.dom.qMedia) {
      if (q.prompt.media?.src) {
        this.dom.qMedia.innerHTML = `<img src="${escapeHtml(q.prompt.media.src)}" alt="${escapeHtml(q.prompt.media.alt)}" decoding="async">`;
        this.dom.qMedia.classList.add("on");
      } else {
        this.dom.qMedia.innerHTML = "";
        this.dom.qMedia.classList.remove("on");
      }
    }

    if (this.dom.hintBox) {
      this.dom.hintBox.textContent = `💡 ${q.hint}`;
      this.dom.hintBox.classList.remove("on");
    }
    this.dom.hintBtn?.classList.remove("on");

    if (this.dom.explainBox) {
      this.dom.explainBox.textContent = "";
      this.dom.explainBox.classList.remove("on");
    }

    if (this.dom.optsBox) {
      const count = q.options.length;
      this.dom.optsBox.className = `oa-opts cols-${Math.min(4, Math.max(2, count))}`;
      this.dom.optsBox.innerHTML = "";

      q.options.forEach((opt) => {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "oa-opt";
        btn.dataset.optId = opt.id;

        const parts = [`<span class="opt-badge">${escapeHtml(opt.id)}</span>`];
        if (opt.media?.src) {
          parts.push(
            `<img src="${escapeHtml(opt.media.src)}" alt="${escapeHtml(opt.media.alt)}" decoding="async">`
          );
        }
        if (opt.text) {
          parts.push(`<span class="opt-label">${escapeHtml(opt.text)}</span>`);
        }
        btn.innerHTML = parts.join("");
        btn.addEventListener("click", () => this._handleAnswer(opt.id, btn));
        this.dom.optsBox.appendChild(btn);
      });
    }

    this.callbacks.onQuestionLoad?.({
      question: q,
      index: this.index,
      total: this.questions.length,
      score: this.score,
      hearts: this.hearts,
      correctCount: this.correctCount
    });

    // Auto-read prompt shortly after question appears
    this.timers.set(() => this.speakCurrent(), 260);
  }

  _handleAnswer(optionId, clickedBtn) {
    if (this.locked) return;
    const q = this.currentQuestion();
    if (!q) return;

    this.locked = true;
    const isCorrect = optionId === q.answerId;
    const buttons = Array.from(this.dom.optsBox?.querySelectorAll(".oa-opt") || []);

    buttons.forEach((btn) => {
      btn.disabled = true;
      const id = btn.dataset.optId;
      if (id === q.answerId) btn.classList.add("ok");
      else if (btn === clickedBtn && !isCorrect) btn.classList.add("no");
      else btn.classList.add("dim");
    });

    this.results.push({ id: q.id, correct: isCorrect });

    if (isCorrect) {
      this.correctCount += 1;
      this.streak += 1;
      const gain = 100 + Math.min(50, (this.streak - 1) * 15);
      this.score += gain;
      this.audio?.feedback("correct");
      this.callbacks.onCorrect?.({
        question: q,
        index: this.index,
        total: this.questions.length,
        gain,
        score: this.score,
        streak: this.streak,
        correctCount: this.correctCount
      });
    } else {
      this.streak = 0;
      if (!this.practiceMode) {
        this.hearts = Math.max(0, this.hearts - 1);
      }
      this.audio?.feedback("wrong");
      this.callbacks.onWrong?.({
        question: q,
        index: this.index,
        total: this.questions.length,
        hearts: this.hearts,
        score: this.score
      });
    }

    if (this.dom.explainBox && q.explanation) {
      this.dom.explainBox.textContent = `${isCorrect ? "✅" : "📘"} ${q.explanation}`;
      this.dom.explainBox.classList.add("on");
    }

    const delayMs = isCorrect ? 1450 : 2250;
    this.timers.set(() => {
      if (!this.practiceMode && this.hearts <= 0) {
        this._finish(false);
        return;
      }
      this.index += 1;
      if (this.index >= this.questions.length) {
        this._finish(true);
      } else {
        this._renderCurrent();
      }
    }, delayMs);
  }

  _finish(completed) {
    const total = this.questions.length || 1;
    const ratio = this.correctCount / total;
    let stars = 0;
    if (completed) {
      if (ratio >= 0.9) stars = 3;
      else if (ratio >= 0.7) stars = 2;
      else if (ratio >= 0.5) stars = 1;
    }

    this.store?.recordMission(this.shardKey, {
      score: this.score,
      stars,
      results: this.results
    });

    if (stars >= 2) this.audio?.playSfx("fanfare");

    this.callbacks.onFinish?.({
      completed,
      passed: completed && ratio >= 0.6,
      score: this.score,
      stars,
      correctCount: this.correctCount,
      total: this.questions.length,
      hearts: this.hearts
    });
  }
}
