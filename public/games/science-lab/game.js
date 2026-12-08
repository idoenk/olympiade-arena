import { ProgressStore } from "../../core/progress-store.js";
import { AudioEngine } from "../../core/audio-engine.js";
import { mountAudioMenu } from "../../core/audio-menu.js";
import {
  loadCatalog,
  loadShard,
  buildMissionQueue,
  getQueryParams,
  getCategoryHash,
  hasRawHash,
  syncShardUrl,
  syncCategoryHash
} from "../../core/data-loader.js";
import { QuizSession, TimerPool, escapeHtml, computeSessionTimeLimitMs, renderStageCrumb, renderDifficultyBadge } from "../../core/quiz-engine.js";
import { ExplorerSpeech } from "../../core/explorer-speech.js";
import { mountResultDialog } from "../../core/result-dialog.js";
import { mountConfirmDialog } from "../../core/confirm-dialog.js";
import { mountPlayerReportDialog } from "../../core/player-report-dialog.js";
import { mountSettingsDialog } from "../../core/settings-dialog.js";
import { initPwaUpdater } from "../../core/pwa-updater.js";
import { createMapFilterController, renderEmptyFilterState, gradeLabel } from "../../core/map-filters.js";

const SUBJECT = "science";
const BASE_TITLE = document.title;
const store = new ProgressStore();
const audio = new AudioEngine(store);
const pwaUpdater = initPwaUpdater({ basePath: "../../" });
const $ = (id) => document.getElementById(id);

let fullCatalog = null;
let scienceShards = [];
let currentShardMeta = null;
let session = null;
let navToken = 0;
const fxTimers = new TimerPool();
let bubbleTimerId = null;

const mapFilters = createMapFilterController({
  tabContainer: $("categoryTabs"),
  gradeContainer: $("gradeFilters"),
  compContainer: $("compFilters"),
  onCategoryChange: (cat) => syncCategoryHash(cat, { replace: true }),
  onChange: () => renderMap()
});

function syncMapCategoryFromHash({ normalizeUrl = true } = {}) {
  const parsed = getCategoryHash();
  const hasTopics = mapFilters.hasTopics();
  const target = parsed === "topic" && hasTopics ? "topic" : "olympiad";
  mapFilters.setActiveCategory(target, { silent: true });

  if (!normalizeUrl) return;
  if (hasTopics && (parsed === "topic" || parsed === "olympiad")) {
    syncCategoryHash(target, { replace: true });
  } else if (hasRawHash()) {
    syncCategoryHash(hasTopics ? "olympiad" : "", { replace: true });
  }
}

function clearStageFx() {
  fxTimers.clear();
  bubbleTimerId = null;
  $("foeSay")?.classList.remove("on");
  $("heroSprite")?.classList.remove("hop");
  $("foeSprite")?.classList.remove("hit");
  $("orbFx")?.classList.remove("fire");
}

function showMapError(message) {
  const grid = $("shardGrid");
  if (!grid) return;
  let notice = grid.parentElement?.querySelector(".oa-map-error");
  if (!notice) {
    notice = document.createElement("p");
    notice.className = "oa-map-error";
    notice.setAttribute("role", "alert");
    notice.style.cssText =
      "margin:0;padding:10px 16px;border-radius:14px;background:rgba(225,29,72,0.22);border:1.5px solid #fb7185;color:#ffe4e6;font-weight:700;text-align:center;";
    grid.insertAdjacentElement("beforebegin", notice);
  }
  notice.textContent = message;
  notice.hidden = false;
}

function clearMapError() {
  const notice = $("shardGrid")?.parentElement?.querySelector(".oa-map-error");
  if (notice) notice.hidden = true;
}

function applyStageVisibility() {
  const showStage = store.getSettings().showStage !== false;
  $("stage")?.classList.toggle("stage-compact", !showStage);
  return showStage;
}

function showScreen(id) {
  audioMenu?.close();
  ["mapScreen", "gameScreen"].forEach((s) => $(s).classList.toggle("on", s === id));
}

function updateToolbarLabels() {
  audioMenu.sync();
}

function renderMap() {
  const player = store.getCurrentPlayer();
  $("mapPlayerInfo").textContent = `Ilmuwan Cilik: ${player.avatar} ${player.name}`;
  updateToolbarLabels();

  const grid = $("shardGrid");
  const visibleShards = mapFilters.filter(scienceShards);
  if (visibleShards.length === 0 && mapFilters.isFiltered()) {
    renderEmptyFilterState(grid, { onReset: () => mapFilters.reset() });
    return;
  }

  const frag = document.createDocumentFragment();
  visibleShards.forEach((s) => {
    const prog = store.getShardProgress(s.id);
    const safeStars = Math.max(0, Math.min(3, Number(prog.stars) || 0));
    const stars = "⭐".repeat(safeStars) + "☆".repeat(3 - safeStars);
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "shard-tile";
    const isTopic = s.category === "topic";
    const metaInfo = isTopic
      ? `${s.questionCount} soal · ${gradeLabel(s.gradeBand)}`
      : `${s.questionCount} soal · ${s.competitions.join(", ")}`;
    btn.innerHTML = `
      <strong>${escapeHtml(s.title)}</strong>
      <small>${escapeHtml(s.subtitle)}</small>
      <div class="meta-row">
        <span>${escapeHtml(metaInfo)}</span>
        <span>${stars}</span>
      </div>
    `;
    btn.onclick = () => startShard(s, { historyMode: "push" });
    frag.appendChild(btn);
  });
  grid.replaceChildren(frag);
}

function renderDots(index, total, results, examState = null) {
  const bar = $("dotsBar");
  if (!bar) return;
  const isExam = Boolean(examState?.examMode);
  const expectedTag = isExam ? "BUTTON" : "SPAN";
  if (bar.children.length !== total || bar.children[0]?.tagName !== expectedTag) {
    const frag = document.createDocumentFragment();
    for (let i = 0; i < total; i++) {
      const stone = document.createElement(isExam ? "button" : "span");
      if (isExam) stone.type = "button";
      stone.className = "stone";
      frag.appendChild(stone);
    }
    bar.replaceChildren(frag);
  }
  for (let i = 0; i < total; i++) {
    const stone = bar.children[i];
    if (isExam) {
      const answered = Boolean(examState.examAnswers?.[i]);
      const unlocked = i <= (examState.maxUnlockedIndex ?? 0);
      stone.disabled = !unlocked;
      stone.className = `stone${i === index ? " cur" : answered ? " answered" : ""}`;
      stone.textContent = String(i + 1);
      stone.setAttribute(
        "aria-label",
        `Soal ${i + 1}${answered ? ", sudah dijawab" : ""}${!unlocked ? ", terkunci" : ""}`
      );
      stone.onclick = () => session?.goToQuestion(i);
    } else if (results[i]) {
      stone.className = `stone ${results[i].correct ? (results[i].retried ? "retry" : "ok") : "no"}`;
      stone.textContent = results[i].correct ? "✓" : "×";
    } else if (i === index) {
      stone.className = "stone cur";
      stone.textContent = String(i + 1);
    } else {
      stone.className = "stone";
      stone.textContent = String(i + 1);
    }
  }
}

function renderHearts(hearts, maxHearts, practiceMode) {
  const unlimited = practiceMode || maxHearts <= 0;
  const pct = unlimited ? 100 : Math.max(0, Math.round((hearts / maxHearts) * 100));
  const bar = $("playerHpFill");
  if (bar) bar.style.width = `${pct}%`;
  if (unlimited) {
    $("heartsHud").textContent = "💖..♾️..💖";
    return;
  }
  $("heartsHud").textContent = "❤️".repeat(hearts) + "🖤".repeat(Math.max(0, maxHearts - hearts));
}

function sayBubble(text) {
  if (store.getSettings().showStage === false) return;
  const el = $("foeSay");
  if (!el) return;
  if (bubbleTimerId) {
    clearTimeout(bubbleTimerId);
    fxTimers.timeouts.delete(bubbleTimerId);
    bubbleTimerId = null;
  }
  el.textContent = text;
  el.classList.add("on");
  bubbleTimerId = fxTimers.set(() => {
    bubbleTimerId = null;
    el.classList.remove("on");
  }, 1300);
}

function triggerLabFx() {
  if (store.getSettings().showStage !== false) {
    const hero = $("heroSprite");
    const foe = $("foeSprite");
    const orb = $("orbFx");
    hero.classList.remove("hop");
    foe.classList.remove("hit");
    orb.classList.remove("fire");
    void orb.offsetWidth;
    hero.classList.add("hop");
    orb.classList.add("fire");
    fxTimers.set(() => foe.classList.add("hit"), 250);
  }
  audio.playSfx("chirp");
}

function renderTimerHud(formatted = "", urgent = false, visible = false, paused = false) {
  const el = $("timerHud");
  if (!el) return;
  el.hidden = !visible;
  el.classList.toggle("paused", Boolean(visible && paused));
  el.classList.toggle("warn", Boolean(visible && urgent && !paused));
  if (visible) {
    el.textContent = `${paused ? "⏸️" : "⏱️"} ${formatted}`;
    el.setAttribute("aria-label", paused ? `Waktu dijeda ${formatted}` : `Sisa waktu ${formatted}`);
  }
}

function returnToMap({ historyMode = "push", category = "olympiad", hash = "" } = {}) {
  navToken += 1;
  clearStageFx();
  resultModal.close();
  session?.destroy();
  session = null;
  currentShardMeta = null;
  renderTimerHud("", false, false);
  document.title = BASE_TITLE;
  const targetCat = category === "topic" && mapFilters.hasTopics() ? "topic" : "olympiad";
  const targetHash = mapFilters.hasTopics() && (hash === "#topic" || hash === "#olympiad") ? hash : "";
  mapFilters.setActiveCategory(targetCat, { silent: true });
  if (historyMode === "push") {
    syncShardUrl(null, { replace: false, hash: targetHash });
  } else if (historyMode === "replace") {
    syncShardUrl(null, { replace: true, hash: targetHash });
  }
  mapFilters.render();
  renderMap();
  showScreen("mapScreen");
}

async function startShard(shardMeta, { historyMode = "push" } = {}) {
  audio.unlock();
  clearStageFx();
  clearMapError();
  const token = ++navToken;
  resultModal.close();
  currentShardMeta = shardMeta;
  if (session) {
    session.destroy();
    session = null;
  }

  if (historyMode === "push") {
    syncShardUrl(shardMeta.shardId, { replace: false, hash: "" });
  } else if (historyMode === "replace") {
    syncShardUrl(shardMeta.shardId, { replace: true, hash: "" });
  }

  let data;
  try {
    data = await loadShard(SUBJECT, shardMeta.shardId, "../../");
  } catch (err) {
    if (token !== navToken) return;
    currentShardMeta = null;
    syncShardUrl(null, { replace: true, hash: "" });
    renderMap();
    showScreen("mapScreen");
    showMapError(`Gagal memuat paket soal: ${err?.message || "Periksa koneksi internet."}`);
    return;
  }
  if (token !== navToken) return;

  store.reload();
  const player = store.getCurrentPlayer();
  const settings = store.getSettings();
  const queue = buildMissionQueue(data.questions, {
    count: settings.questionsPerSession,
    mastery: player.mastery || {}
  });
  if (queue.length === 0) {
    currentShardMeta = null;
    syncShardUrl(null, { replace: true, hash: "" });
    renderMap();
    showScreen("mapScreen");
    showMapError("Paket soal ini belum memiliki pertanyaan yang dapat dimainkan.");
    return;
  }

  const shardCategory = shardMeta.category === "topic" ? "topic" : "olympiad";
  mapFilters.setActiveCategory(shardCategory, { silent: true });
  document.title = `${shardMeta.title} — ${BASE_TITLE}`;
  const gameMode = settings.gameMode === "exam" ? "exam" : "instant";
  const examMode = gameMode === "exam";
  const maxHearts = settings.maxHearts;
  const practiceMode = maxHearts === 0;
  const showHint = settings.showHint !== false;
  const autoSpeak = settings.autoSpeak !== false;
  applyStageVisibility();
  if ($("heartsHud")) $("heartsHud").hidden = examMode;

  const timeLimitMs = computeSessionTimeLimitMs(settings, queue.length);
  renderTimerHud("", false, timeLimitMs > 0);

  renderStageCrumb($("stageCrumb"), {
    subjectLabel: "Lab Sains",
    category: shardCategory,
    categoryLabel: shardMeta.categoryLabel || (shardCategory === "topic" ? "Topik" : "Olimpiade"),
    shardTitle: shardMeta.title,
    onSubjectClick: () => returnToMap({ historyMode: "push", category: "olympiad", hash: "" }),
    onCategoryClick: () =>
      returnToMap({
        historyMode: "push",
        category: shardCategory,
        hash: mapFilters.hasTopics() ? `#${shardCategory}` : ""
      })
  });
  renderDifficultyBadge($("diffBadge"), queue[0]?.difficulty);
  $("playerHud").textContent = player.avatar;
  $("heroName").textContent = `${player.avatar} ${player.name}`;
  $("hpFill").style.width = "100%";
  showScreen("gameScreen");
  updateToolbarLabels();

  const speech = new ExplorerSpeech({ subject: SUBJECT });
  let currentQuestionSpeech = "";

  session = new QuizSession({
    questions: queue,
    shardKey: shardMeta.id,
    gameMode,
    practiceMode,
    showHint,
    autoSpeak,
    timeLimitMs,
    maxHearts,
    audio,
    store,
    dom: {
      qText: $("qtxt"),
      qMedia: $("qmedia"),
      hintBox: $("hintBox"),
      explainBox: $("explainBox"),
      optsBox: $("optsBox"),
      speakBtn: $("spkBtn"),
      hintBtn: $("hintBtn")
    },
    callbacks: {
      onQuestionLoad({
        question,
        index,
        total,
        score,
        hearts,
        previousCorrect,
        streak,
        maxUnlockedIndex,
        examAnswers,
        answeredCount
      }) {
        renderDifficultyBadge($("diffBadge"), question?.difficulty);
        renderDots(
          index,
          total,
          session.results,
          examMode ? { examMode: true, maxUnlockedIndex, examAnswers } : null
        );
        if (!examMode) {
          renderHearts(hearts, maxHearts, practiceMode);
          $("scoreHud").textContent = `Skor ${score}`;
        } else {
          $("scoreHud").textContent = `Terjawab ${answeredCount}/${total}`;
        }
        currentQuestionSpeech = speech.forQuestionLoad({
          index,
          total,
          previousCorrect,
          streak
        });
        $("explorerSpeech").textContent = currentQuestionSpeech;
      },
      onExamAnswerChange({ index, total, answeredCount, maxUnlockedIndex, examAnswers }) {
        renderDots(index, total, session.results, {
          examMode: true,
          maxUnlockedIndex,
          examAnswers
        });
        $("scoreHud").textContent = `Terjawab ${answeredCount}/${total}`;
      },
      onConfirmSubmit({ answeredCount, total }) {
        return confirmModal.confirm({
          title: "Kumpulkan Jawaban?",
          message: "Semua soal sudah dijawab. Mau kumpulkan sekarang?",
          detail: `${answeredCount} dari ${total} soal telah diisi.`,
          confirmLabel: "Ya, Kumpulkan",
          cancelLabel: "Periksa Lagi",
          tone: "primary"
        });
      },
      onInputStateChange({ question, type, ready }) {
        if (examMode) return;
        $("explorerSpeech").textContent = ready
          ? speech.forReadyToCheck({ type, lang: question.lang })
          : currentQuestionSpeech;
      },
      onTimerTick({ formatted, urgent, paused }) {
        renderTimerHud(formatted, urgent, true, paused);
      },
      onCorrect({ index, total, score, correctCount, retried }) {
        triggerLabFx();
        const hpPct = Math.max(0, Math.round(((total - correctCount) / total) * 100));
        $("hpFill").style.width = `${hpPct}%`;
        $("scoreHud").textContent = `Skor ${score}`;
        renderDots(index, total, session.results);
        sayBubble("Wah! Ilmu sainsmu super tepat!");
        $("explorerSpeech").textContent = speech.forAnswerFeedback({ correct: true, retried });
      },
      onWrong({ index, total, hearts, retryable, outOfHearts }) {
        renderHearts(hearts, maxHearts, practiceMode);
        renderDots(index, total, session.results);
        sayBubble(
          retryable
            ? "Ayo amati gambar dan petunjuknya lagi!"
            : "Yuk baca penjelasannya biar makin paham!"
        );
        const feedback = speech.forAnswerFeedback({ correct: false, retryable, outOfHearts });
        if (retryable) currentQuestionSpeech = feedback;
        $("explorerSpeech").textContent = feedback;
      },
      onGiveUp({ index, total }) {
        renderDots(index, total, session.results);
        $("explorerSpeech").textContent = speech.forAnswerFeedback({
          correct: false,
          surrendered: true
        });
      },
      onFinish(result) {
        resultModal.open(result);
      }
    }
  });

  session.start();
}

const audioMenu = mountAudioMenu({
  store,
  audio,
  triggers: [$("mapAudioMenuBtn"), $("audioMenuBtn")],
  lang: "id-ID"
});

const confirmModal = mountConfirmDialog({ audio });

const settingsModal = mountSettingsDialog({
  store,
  audio,
  lang: "id-ID",
  pwaUpdater,
  onSave: () => {
    applyStageVisibility();
    updateToolbarLabels();
  }
});

const playerReportModal = mountPlayerReportDialog({
  store,
  audio,
  getCatalog: () => fullCatalog,
  basePath: "../../",
  onReset: () => renderMap()
});

const resultModal = mountResultDialog({
  titles: {
    default: "Eksperimen Berhasil!",
    completed: "Hore! Lab Sains Selesai!",
    retry: "Ayo Eksperimen Lagi!"
  },
  mapLabel: "Pilih Lab",
  formatSummary: ({ timedOut, correctCount, total, score }) =>
    timedOut
      ? `Waktu habis! Kamu menjawab benar ${correctCount} dari ${total} soal sains dengan skor ${score}.`
      : `Kamu menjawab benar ${correctCount} dari ${total} soal sains dengan skor ${score}!`,
  onReplay: () => {
    if (currentShardMeta) startShard(currentShardMeta, { historyMode: "none" });
  },
  onBackToMap: () => {
    returnToMap({ historyMode: "push" });
  },
  onReport: ({ sessionId, triggerEl }) => {
    audio.playSfx("click");
    playerReportModal.open({
      sessionId,
      returnTo: {
        dialog: resultModal.dialog,
        focusEl: triggerEl
      }
    });
  }
});

$("mapSettingsBtn").onclick = () => settingsModal.open();
$("backMapBtn").onclick = () => {
  returnToMap({ historyMode: "push" });
};

window.addEventListener("pageshow", () => {
  store.reload();
  applyStageVisibility();
  if (!currentShardMeta) {
    updateToolbarLabels();
  }
});

window.addEventListener("popstate", () => {
  const { shard } = getQueryParams();
  const match = shard ? scienceShards.find((s) => s.shardId === shard) : null;
  if (match) {
    startShard(match, { historyMode: "none" });
  } else {
    syncMapCategoryFromHash({ normalizeUrl: true });
    returnToMap({
      historyMode: "none",
      category: mapFilters.getActiveCategory()
    });
  }
});

window.addEventListener("hashchange", () => {
  if (currentShardMeta) return;
  syncMapCategoryFromHash({ normalizeUrl: true });
  mapFilters.render();
  renderMap();
});

async function boot() {
  try {
    const catalog = await loadCatalog("../../");
    fullCatalog = catalog;
    scienceShards = catalog.shards.filter((s) => s.subject === SUBJECT);
    mapFilters.setShards(scienceShards);

    const { shard } = getQueryParams();
    const match = shard ? scienceShards.find((s) => s.shardId === shard) : null;
    if (match) {
      mapFilters.render();
      renderMap();
      startShard(match, { historyMode: "replace" });
    } else {
      syncMapCategoryFromHash({ normalizeUrl: true });
      mapFilters.render();
      renderMap();
      syncShardUrl(null, { replace: true });
    }
  } catch (err) {
    const grid = $("shardGrid");
    if (grid) {
      grid.innerHTML = `<p style="color:#ffe4e6;font-weight:700;text-align:center">Gagal memuat katalog Sains: ${escapeHtml(err?.message || "Periksa koneksi internet.")}</p>`;
    }
  }
}

boot();
