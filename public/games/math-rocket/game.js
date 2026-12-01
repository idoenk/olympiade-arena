import { ProgressStore } from "../../core/progress-store.js";
import { AudioEngine, SPEED_PRESETS } from "../../core/audio-engine.js";
import { loadCatalog, loadShard, buildMissionQueue, getQueryParams, syncShardUrl } from "../../core/data-loader.js";
import { QuizSession, escapeHtml, computeSessionTimeLimitMs } from "../../core/quiz-engine.js";

const SUBJECT = "math";
const BASE_TITLE = document.title;
const store = new ProgressStore();
const audio = new AudioEngine(store);
const $ = (id) => document.getElementById(id);

let mathShards = [];
let currentShardMeta = null;
let session = null;
let missionCount = store.getSettings().questionsPerSession;
let navToken = 0;

function getConfiguredCount() {
  return store.getSettings().questionsPerSession;
}

function applyStageVisibility() {
  const showStage = store.getSettings().showStage !== false;
  $("stage")?.classList.toggle("stage-compact", !showStage);
  return showStage;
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
  $("mapPlayerInfo").textContent = `Pemain aktif: ${player.avatar} ${player.name}`;
  updateToolbarLabels();

  const grid = $("shardGrid");
  grid.innerHTML = "";
  mathShards.forEach((s) => {
    const prog = store.getShardProgress(s.id);
    const stars = "⭐".repeat(prog.stars) + "☆".repeat(3 - prog.stars);
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "shard-tile";
    btn.innerHTML = `
      <strong>${escapeHtml(s.title)}</strong>
      <small>${escapeHtml(s.subtitle)}</small>
      <div class="meta-row">
        <span>${s.questionCount} soal · ${s.competitions.join(", ")}</span>
        <span>${stars}</span>
      </div>
    `;
    btn.onclick = () => startShard(s, { historyMode: "push" });
    grid.appendChild(btn);
  });
}

function renderDots(index, total, results) {
  const bar = $("dotsBar");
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
  const pct = practiceMode ? 100 : Math.max(0, Math.round((hearts / maxHearts) * 100));
  const bar = $("playerHpFill");
  if (bar) bar.style.width = `${pct}%`;
  if (practiceMode) {
    $("heartsHud").textContent = "♾️ Latihan Bebas";
    return;
  }
  $("heartsHud").textContent = "❤️".repeat(hearts) + "🖤".repeat(Math.max(0, maxHearts - hearts));
}

function sayBubble(text) {
  if (store.getSettings().showStage === false) return;
  const el = $("foeSay");
  el.textContent = text;
  el.classList.add("on");
  setTimeout(() => el.classList.remove("on"), 1300);
}

function triggerHitFx() {
  if (store.getSettings().showStage !== false) {
    const hero = $("heroSprite");
    const foe = $("foeSprite");
    const beam = $("beamFx");
    hero.classList.remove("hop");
    foe.classList.remove("hit");
    beam.classList.remove("fire");
    void beam.offsetWidth;
    hero.classList.add("hop");
    beam.classList.add("fire");
    setTimeout(() => foe.classList.add("hit"), 250);
  }
  audio.playSfx("zap");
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
  applyStageVisibility();

  const queue = buildMissionQueue(data.questions, {
    count: missionCount,
    mastery: player.mastery || {}
  });
  const timeLimitMs = computeSessionTimeLimitMs(settings, queue.length);
  renderTimerHud("", false, timeLimitMs > 0);

  $("stageCrumb").innerHTML = `<span class="crumb-subj">Misi Roket Matematika</span><span class="crumb-sep">/</span><span>${escapeHtml(shardMeta.title)}</span>`;
  $("playerHud").textContent = `${player.avatar} ${player.name}`;
  $("hpFill").style.width = "100%";
  showScreen("gameScreen");
  updateToolbarLabels();

  const idleSpeech = showHint
    ? "Ketuk 🔊 untuk mendengar soal lagi, atau 💡 untuk melihat petunjuk!"
    : "Ketuk 🔊 untuk mendengar soal lagi!";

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
        renderDots(index, total, session.results);
        renderHearts(hearts, 4, practiceMode);
        $("scoreHud").textContent = `Skor ${score}`;
        $("explorerSpeech").textContent = idleSpeech;
      },
      onTimerTick({ formatted, urgent }) {
        renderTimerHud(formatted, urgent, true);
      },
      onCorrect({ index, total, score, correctCount }) {
        triggerHitFx();
        const hpPct = Math.max(0, Math.round(((total - correctCount) / total) * 100));
        $("hpFill").style.width = `${hpPct}%`;
        $("scoreHud").textContent = `Skor ${score}`;
        renderDots(index, total, session.results);
        sayBubble("Aduh! Sinar matematikamu kuat sekali!");
        $("explorerSpeech").textContent = "Hebat! Jawabanmu tepat, roket meluncur makin cepat!";
      },
      onWrong({ index, total, hearts }) {
        renderHearts(hearts, 4, practiceMode);
        renderDots(index, total, session.results);
        sayBubble("Hehe, coba hitung pelan-pelan lagi ya!");
        $("explorerSpeech").textContent = "Belum tepat! Lihat penjelasan di kartu untuk belajar bersama ya.";
      },
      onFinish({ completed, timedOut, score, stars, correctCount, total }) {
        $("resTitle").textContent = timedOut
          ? "⏰ Waktu Habis!"
          : completed
            ? "Hore! Misi Roket Selesai!"
            : "Ayo Coba Lagi!";
        $("resStars").textContent = "⭐".repeat(stars) + "☆".repeat(3 - stars);
        $("resSummary").textContent = timedOut
          ? `Waktu habis! Kamu menjawab benar ${correctCount} dari ${total} soal dengan skor ${score}.`
          : `Kamu menjawab benar ${correctCount} dari ${total} soal dengan skor ${score}!`;
        $("resultDialog").showModal();
      }
    }
  });

  session.start();
}

// Wire controls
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
  applyStageVisibility();
  if (!currentShardMeta) {
    missionCount = getConfiguredCount();
    updateToolbarLabels();
  }
});

window.addEventListener("popstate", () => {
  const { shard } = getQueryParams();
  const match = shard ? mathShards.find((s) => s.shardId === shard) : null;
  if (match) {
    startShard(match, { historyMode: "none" });
  } else {
    returnToMap({ historyMode: "none" });
  }
});

async function boot() {
  const catalog = await loadCatalog("../../");
  mathShards = catalog.shards.filter((s) => s.subject === SUBJECT);
  renderMap();

  const { shard } = getQueryParams();
  const match = shard ? mathShards.find((s) => s.shardId === shard) : null;
  if (match) {
    startShard(match, { historyMode: "replace" });
  } else {
    syncShardUrl(null, { replace: true });
  }
}

boot();
