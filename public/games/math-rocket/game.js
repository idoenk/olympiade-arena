import { ProgressStore } from "../../core/progress-store.js";
import { AudioEngine } from "../../core/audio-engine.js";
import { mountAudioMenu } from "../../core/audio-menu.js";
import { loadCatalog, loadShard, buildMissionQueue, getQueryParams, syncShardUrl } from "../../core/data-loader.js";
import { QuizSession, escapeHtml, computeSessionTimeLimitMs } from "../../core/quiz-engine.js";
import { ExplorerSpeech } from "../../core/explorer-speech.js";
import { mountResultDialog } from "../../core/result-dialog.js";
import { mountSettingsDialog } from "../../core/settings-dialog.js";
import { initPwaUpdater } from "../../core/pwa-updater.js";

const SUBJECT = "math";
const BASE_TITLE = document.title;
const store = new ProgressStore();
const audio = new AudioEngine(store);
const pwaUpdater = initPwaUpdater({ basePath: "../../" });
const $ = (id) => document.getElementById(id);

let mathShards = [];
let currentShardMeta = null;
let session = null;
let navToken = 0;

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
  const unlimited = practiceMode || maxHearts <= 0;
  const pct = unlimited ? 100 : Math.max(0, Math.round((hearts / maxHearts) * 100));
  const bar = $("playerHpFill");
  if (bar) bar.style.width = `${pct}%`;
  if (unlimited) {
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
  applyStageVisibility();

  const queue = buildMissionQueue(data.questions, {
    count: settings.questionsPerSession,
    mastery: player.mastery || {}
  });
  const timeLimitMs = computeSessionTimeLimitMs(settings, queue.length);
  renderTimerHud("", false, timeLimitMs > 0);

  $("stageCrumb").innerHTML = `<span class="crumb-subj">Roket Matematika</span><span class="crumb-sep">/</span><span>${escapeHtml(shardMeta.title)}</span>`;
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
        renderDots(index, total, session.results);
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
          ? speech.forReadyToCheck({ type, lang: question.lang })
          : currentQuestionSpeech;
      },
      onTimerTick({ formatted, urgent, paused }) {
        renderTimerHud(formatted, urgent, true, paused);
      },
      onCorrect({ index, total, score, correctCount, retried }) {
        triggerHitFx();
        const hpPct = Math.max(0, Math.round(((total - correctCount) / total) * 100));
        $("hpFill").style.width = `${hpPct}%`;
        $("scoreHud").textContent = `Skor ${score}`;
        renderDots(index, total, session.results);
        sayBubble("Aduh! Sinar matematikamu kuat sekali!");
        $("explorerSpeech").textContent = speech.forAnswerFeedback({ correct: true, retried });
      },
      onWrong({ index, total, hearts, retryable, outOfHearts }) {
        renderHearts(hearts, maxHearts, practiceMode);
        renderDots(index, total, session.results);
        sayBubble(
          retryable
            ? "Hehe, coba hitung pelan-pelan lagi ya!"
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

const resultModal = mountResultDialog({
  titles: {
    default: "Misi Selesai!",
    completed: "Hore! Misi Roket Selesai!",
    retry: "Ayo Coba Lagi!"
  },
  mapLabel: "Peta",
  onReplay: () => {
    if (currentShardMeta) startShard(currentShardMeta, { historyMode: "none" });
  },
  onBackToMap: () => {
    returnToMap({ historyMode: "push" });
  }
});

// Wire controls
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
