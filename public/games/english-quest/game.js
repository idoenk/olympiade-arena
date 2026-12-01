import { ProgressStore } from "../../core/progress-store.js";
import { AudioEngine, SPEED_PRESETS } from "../../core/audio-engine.js";
import { loadCatalog, loadShard, buildMissionQueue, getQueryParams, syncShardUrl } from "../../core/data-loader.js";
import { QuizSession, escapeHtml, computeSessionTimeLimitMs } from "../../core/quiz-engine.js";

const SUBJECT = "english";
const BASE_TITLE = document.title;
const store = new ProgressStore();
const audio = new AudioEngine(store);
const $ = (id) => document.getElementById(id);

let englishShards = [];
let currentShardMeta = null;
let session = null;
let missionCount = store.getSettings().questionsPerSession;
let navToken = 0;

function getConfiguredCount() {
  return store.getSettings().questionsPerSession;
}

function showScreen(id) {
  ["mapScreen", "gameScreen"].forEach((s) => $(s).classList.toggle("on", s === id));
}

function updateToolbarLabels() {
  const settings = store.getSettings();
  const muteIcon = settings.mute ? "🔇" : "🔊";
  $("mapMuteBtn").textContent = muteIcon;
  $("muteBtn").textContent = muteIcon;
  $("speedBtn").textContent = SPEED_PRESETS[settings.speedIdx % SPEED_PRESETS.length].label;
  $("mapPracticeBtn").textContent = settings.practiceMode ? "♾️ Mode Latihan" : "🛡️ Mode Misi";
  $("mapPracticeBtn").classList.toggle("active", settings.practiceMode);
  $("mapCountBtn").textContent = missionCount === 0 ? "📚 Semua Soal" : `🎯 ${missionCount} Soal`;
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
      stone.classList.add(results[i].correct ? "ok" : "no");
      stone.textContent = results[i].correct ? "✓" : "×";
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
  if (practiceMode) {
    $("heartsHud").textContent = "♾️ Practice";
    return;
  }
  $("heartsHud").textContent = "❤️".repeat(hearts) + "🖤".repeat(Math.max(0, maxHearts - hearts));
}

function renderTimerHud(formatted = "", urgent = false, visible = false) {
  const el = $("timerHud");
  if (!el) return;
  el.hidden = !visible;
  el.classList.toggle("warn", Boolean(visible && urgent));
  if (visible) el.textContent = `⏱️ ${formatted}`;
}

function returnToMap({ historyMode = "push" } = {}) {
  navToken += 1;
  const dialog = $("resultDialog");
  if (dialog?.open) dialog.close();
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
  const dialog = $("resultDialog");
  if (dialog?.open) dialog.close();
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
  const practiceMode = settings.practiceMode;
  const showHint = settings.showHint !== false;
  const queue = buildMissionQueue(data.questions, {
    count: missionCount,
    mastery: player.mastery || {}
  });
  const timeLimitMs = computeSessionTimeLimitMs(settings, queue.length);
  renderTimerHud("", false, timeLimitMs > 0);

  $("stageCrumb").innerHTML = `<span class="crumb-subj">English Island Quest</span><span class="crumb-sep">/</span><span>${escapeHtml(shardMeta.title)}</span>`;
  showScreen("gameScreen");
  updateToolbarLabels();

  const idleSpeech = showHint
    ? "Tap 🔊 to hear the question again, or 💡 for help!"
    : "Tap 🔊 to hear the question again!";

  session = new QuizSession({
    questions: queue,
    shardKey: shardMeta.id,
    practiceMode,
    showHint,
    timeLimitMs,
    maxHearts: 4,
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
      onQuestionLoad({ index, total, score, hearts }) {
        renderTrail(index, total, session.results);
        renderHearts(hearts, 4, practiceMode);
        $("scoreHud").textContent = `Skor ${score}`;
        $("explorerSpeech").textContent = idleSpeech;
      },
      onTimerTick({ formatted, urgent }) {
        renderTimerHud(formatted, urgent, true);
      },
      onCorrect({ index, total, score }) {
        renderTrail(index, total, session.results);
        $("scoreHud").textContent = `Skor ${score}`;
        $("explorerSpeech").textContent = "Awesome job! Kamu melangkah lebih dekat ke Permata Pulau!";
      },
      onWrong({ index, total, hearts }) {
        renderTrail(index, total, session.results);
        renderHearts(hearts, 4, practiceMode);
        $("explorerSpeech").textContent = "Good try! Lihat penjelasan di kartu untuk belajar bersama ya.";
      },
      onFinish({ completed, timedOut, score, stars, correctCount, total }) {
        $("resTitle").textContent = timedOut
          ? "⏰ Waktu Habis!"
          : completed
            ? "💎 Permata Pulau Didapat!"
            : "Ayo Jelajah Lagi!";
        $("resStars").textContent = "⭐".repeat(stars) + "☆".repeat(3 - stars);
        $("resSummary").textContent = timedOut
          ? `Waktu habis! Benar ${correctCount} dari ${total} soal dengan skor ${score}.`
          : `Great work! Benar ${correctCount} dari ${total} soal dengan skor ${score}.`;
        $("resultDialog").showModal();
      }
    }
  });

  session.start();
}

$("mapMuteBtn").onclick = $("muteBtn").onclick = () => {
  store.toggleMute();
  updateToolbarLabels();
};
$("speedBtn").onclick = () => {
  store.cycleSpeed(SPEED_PRESETS.length);
  updateToolbarLabels();
  audio.playSfx("click");
};
$("mapPracticeBtn").onclick = () => {
  store.togglePractice();
  updateToolbarLabels();
};
$("mapCountBtn").onclick = () => {
  const finiteCount = getConfiguredCount() > 0 ? getConfiguredCount() : 10;
  missionCount = missionCount === 0 ? finiteCount : 0;
  updateToolbarLabels();
};
$("backMapBtn").onclick = () => {
  returnToMap({ historyMode: "push" });
};
$("replayBtn").onclick = () => {
  $("resultDialog").close();
  if (currentShardMeta) startShard(currentShardMeta, { historyMode: "none" });
};
$("resMapBtn").onclick = () => {
  returnToMap({ historyMode: "push" });
};

window.addEventListener("pageshow", () => {
  store.reload();
  if (!currentShardMeta) {
    missionCount = getConfiguredCount();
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
