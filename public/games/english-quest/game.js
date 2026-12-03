import { ProgressStore } from "../../core/progress-store.js";
import { AudioEngine } from "../../core/audio-engine.js";
import { mountAudioMenu } from "../../core/audio-menu.js";
import { loadCatalog, loadShard, buildMissionQueue, getQueryParams, syncShardUrl } from "../../core/data-loader.js";
import { QuizSession, escapeHtml, computeSessionTimeLimitMs } from "../../core/quiz-engine.js";
import { ExplorerSpeech } from "../../core/explorer-speech.js";
import { mountResultDialog } from "../../core/result-dialog.js";
import { mountSettingsDialog } from "../../core/settings-dialog.js";
import { initPwaUpdater } from "../../core/pwa-updater.js";

const SUBJECT = "english";
const BASE_TITLE = document.title;
const store = new ProgressStore();
const audio = new AudioEngine(store);
const pwaUpdater = initPwaUpdater({ basePath: "../../" });
const $ = (id) => document.getElementById(id);

let englishShards = [];
let currentShardMeta = null;
let session = null;
let navToken = 0;

function showScreen(id) {
  audioMenu?.close();
  ["mapScreen", "gameScreen"].forEach((s) => $(s).classList.toggle("on", s === id));
}

function updateToolbarLabels() {
  audioMenu.sync();
}

function renderMap() {
  const player = store.getCurrentPlayer();
  $("mapPlayerInfo").textContent = `Explorer: ${player.avatar} ${player.name}`;
  updateToolbarLabels();

  const grid = $("shardGrid");
  grid.innerHTML = "";
  englishShards.forEach((s) => {
    const prog = store.getShardProgress(s.id);
    const stars = "⭐".repeat(prog.stars) + "☆".repeat(3 - prog.stars);
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "shard-tile";
    btn.innerHTML = `
      <strong>${escapeHtml(s.title)}</strong>
      <small>${escapeHtml(s.subtitle)}</small>
      <div class="meta-row">
        <span>${s.questionCount} questions · ${s.competitions.join(", ")}</span>
        <span>${stars}</span>
      </div>
    `;
    btn.onclick = () => startShard(s, { historyMode: "push" });
    grid.appendChild(btn);
  });
}

function renderTrail(index, total, results) {
  $("trailText").textContent = `Batu Langkah ${Math.min(index + 1, total)} dari ${total}`;
  const bar = $("stonesBar");
  bar.innerHTML = "";
  for (let i = 0; i < total; i++) {
    const stone = document.createElement("span");
    stone.className = "stone";
    if (results[i]) {
      if (results[i].correct) {
        stone.classList.add(results[i].retried ? "retry" : "ok");
        stone.textContent = "✓";
      } else {
        stone.classList.add("no");
        stone.textContent = "×";
      }
    } else if (i === index) {
      stone.classList.add("cur");
      stone.textContent = String(i + 1);
    } else {
      stone.textContent = String(i + 1);
    }
    bar.appendChild(stone);
  }
}

function renderHearts(hearts, maxHearts, practiceMode) {
  if (practiceMode || maxHearts <= 0) {
    $("heartsHud").textContent = "♾️ Practice";
    return;
  }
  $("heartsHud").textContent = "❤️".repeat(hearts) + "🖤".repeat(Math.max(0, maxHearts - hearts));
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

function returnToMap({ historyMode = "push" } = {}) {
  navToken += 1;
  resultModal.close();
  session?.destroy();
  session = null;
  currentShardMeta = null;
  renderTimerHud("", false, false);
  document.title = BASE_TITLE;
  if (historyMode === "push") {
    syncShardUrl(null, { replace: false });
  } else if (historyMode === "replace") {
    syncShardUrl(null, { replace: true });
  }
  renderMap();
  showScreen("mapScreen");
}

async function startShard(shardMeta, { historyMode = "push" } = {}) {
  const token = ++navToken;
  resultModal.close();
  currentShardMeta = shardMeta;
  if (session) {
    session.destroy();
    session = null;
  }

  if (historyMode === "push") {
    syncShardUrl(shardMeta.shardId, { replace: false });
  } else if (historyMode === "replace") {
    syncShardUrl(shardMeta.shardId, { replace: true });
  }

  const data = await loadShard(SUBJECT, shardMeta.shardId, "../../");
  if (token !== navToken) return;

  store.reload();
  document.title = `${shardMeta.title} — ${BASE_TITLE}`;
  const player = store.getCurrentPlayer();
  const settings = store.getSettings();
  const maxHearts = settings.maxHearts;
  const practiceMode = maxHearts === 0;
  const showHint = settings.showHint !== false;
  const autoSpeak = settings.autoSpeak !== false;
  const queue = buildMissionQueue(data.questions, {
    count: settings.questionsPerSession,
    mastery: player.mastery || {}
  });
  const timeLimitMs = computeSessionTimeLimitMs(settings, queue.length);
  renderTimerHud("", false, timeLimitMs > 0);

  $("stageCrumb").innerHTML = `<span class="crumb-subj">English Island Quest</span><span class="crumb-sep">/</span><span>${escapeHtml(shardMeta.title)}</span>`;
  showScreen("gameScreen");
  updateToolbarLabels();

  const speech = new ExplorerSpeech({ subject: SUBJECT, lang: "en-US" });
  let currentQuestionSpeech = "";

  session = new QuizSession({
    questions: queue,
    shardKey: shardMeta.id,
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
      onQuestionLoad({ index, total, score, hearts, previousCorrect, streak }) {
        renderTrail(index, total, session.results);
        renderHearts(hearts, maxHearts, practiceMode);
        $("scoreHud").textContent = `Skor ${score}`;
        currentQuestionSpeech = speech.forQuestionLoad({
          index,
          total,
          previousCorrect,
          streak
        });
        $("explorerSpeech").textContent = currentQuestionSpeech;
      },
      onInputStateChange({ question, type, ready }) {
        $("explorerSpeech").textContent = ready
          ? speech.forReadyToCheck({ type, lang: question.lang || "en-US" })
          : currentQuestionSpeech;
      },
      onTimerTick({ formatted, urgent, paused }) {
        renderTimerHud(formatted, urgent, true, paused);
      },
      onCorrect({ index, total, score, retried }) {
        renderTrail(index, total, session.results);
        $("scoreHud").textContent = `Skor ${score}`;
        $("explorerSpeech").textContent = speech.forAnswerFeedback({ correct: true, retried });
      },
      onWrong({ index, total, hearts, retryable, outOfHearts }) {
        renderTrail(index, total, session.results);
        renderHearts(hearts, maxHearts, practiceMode);
        const feedback = speech.forAnswerFeedback({ correct: false, retryable, outOfHearts });
        if (retryable) currentQuestionSpeech = feedback;
        $("explorerSpeech").textContent = feedback;
      },
      onGiveUp({ index, total }) {
        renderTrail(index, total, session.results);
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
  lang: "en-US"
});

const settingsModal = mountSettingsDialog({
  store,
  audio,
  lang: "en-US",
  pwaUpdater,
  onSave: () => {
    updateToolbarLabels();
  }
});

const resultModal = mountResultDialog({
  titles: {
    default: "Island Quest Complete!",
    completed: "💎 Permata Pulau Didapat!",
    retry: "Ayo Jelajah Lagi!"
  },
  mapLabel: "Pilih Pulau",
  formatSummary: ({ timedOut, correctCount, total, score }) =>
    timedOut
      ? `Waktu habis! Benar ${correctCount} dari ${total} soal dengan skor ${score}.`
      : `Great work! Benar ${correctCount} dari ${total} soal dengan skor ${score}.`,
  onReplay: () => {
    if (currentShardMeta) startShard(currentShardMeta, { historyMode: "none" });
  },
  onBackToMap: () => {
    returnToMap({ historyMode: "push" });
  }
});

$("mapSettingsBtn").onclick = () => settingsModal.open();
$("backMapBtn").onclick = () => {
  returnToMap({ historyMode: "push" });
};

window.addEventListener("pageshow", () => {
  store.reload();
  if (!currentShardMeta) {
    updateToolbarLabels();
  }
});

window.addEventListener("popstate", () => {
  const { shard } = getQueryParams();
  const match = shard ? englishShards.find((s) => s.shardId === shard) : null;
  if (match) {
    startShard(match, { historyMode: "none" });
  } else {
    returnToMap({ historyMode: "none" });
  }
});

async function boot() {
  const catalog = await loadCatalog("../../");
  englishShards = catalog.shards.filter((s) => s.subject === SUBJECT);
  renderMap();

  const { shard } = getQueryParams();
  const match = shard ? englishShards.find((s) => s.shardId === shard) : null;
  if (match) {
    startShard(match, { historyMode: "replace" });
  } else {
    syncShardUrl(null, { replace: true });
  }
}

boot();
