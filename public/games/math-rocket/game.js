import { ProgressStore } from "../../core/progress-store.js";
import { AudioEngine, SPEED_PRESETS } from "../../core/audio-engine.js";
import { loadCatalog, loadShard, buildMissionQueue, getQueryParams } from "../../core/data-loader.js";
import { QuizSession, escapeHtml } from "../../core/quiz-engine.js";

const SUBJECT = "math";
const store = new ProgressStore();
const audio = new AudioEngine(store);
const $ = (id) => document.getElementById(id);

let mathShards = [];
let currentShardMeta = null;
let session = null;
let missionCount = 10; // 10 or 0 (all)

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
    btn.onclick = () => startShard(s);
    grid.appendChild(btn);
  });
}

function renderDots(total, results) {
  const bar = $("dotsBar");
  bar.innerHTML = "";
  for (let i = 0; i < total; i++) {
    const dot = document.createElement("i");
    if (results[i]) dot.className = results[i].correct ? "ok" : "no";
    bar.appendChild(dot);
  }
}

function renderHearts(hearts, maxHearts, practiceMode) {
  if (practiceMode) {
    $("heartsHud").textContent = "♾️ Latihan Bebas";
    return;
  }
  $("heartsHud").textContent = "❤️".repeat(hearts) + "🖤".repeat(Math.max(0, maxHearts - hearts));
}

function sayBubble(text) {
  const el = $("foeSay");
  el.textContent = text;
  el.classList.add("on");
  setTimeout(() => el.classList.remove("on"), 1300);
}

function triggerHitFx() {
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
  audio.playSfx("zap");
}

async function startShard(shardMeta) {
  currentShardMeta = shardMeta;
  if (session) session.destroy();

  const data = await loadShard(SUBJECT, shardMeta.shardId, "../../");
  const player = store.getCurrentPlayer();
  const practiceMode = store.getSettings().practiceMode;
  const queue = buildMissionQueue(data.questions, {
    count: missionCount,
    mastery: player.mastery || {}
  });

  $("stageTitle").textContent = shardMeta.title;
  $("playerHud").textContent = `${player.avatar} ${player.name}`;
  $("hpFill").style.width = "100%";
  showScreen("gameScreen");
  updateToolbarLabels();

  session = new QuizSession({
    questions: queue,
    shardKey: shardMeta.id,
    practiceMode,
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
      onQuestionLoad({ total, score, hearts }) {
        renderDots(total, session.results);
        renderHearts(hearts, 4, practiceMode);
        $("scoreHud").textContent = `Skor ${score}`;
      },
      onCorrect({ total, score, correctCount }) {
        triggerHitFx();
        const hpPct = Math.max(0, Math.round(((total - correctCount) / total) * 100));
        $("hpFill").style.width = `${hpPct}%`;
        $("scoreHud").textContent = `Skor ${score}`;
        renderDots(total, session.results);
        sayBubble("Aduh! Sinar matematikamu kuat sekali!");
      },
      onWrong({ total, hearts }) {
        renderHearts(hearts, 4, practiceMode);
        renderDots(total, session.results);
        sayBubble("Hehe, coba hitung pelan-pelan lagi ya!");
      },
      onFinish({ completed, score, stars, correctCount, total }) {
        $("resTitle").textContent = completed ? "Hore! Misi Roket Selesai!" : "Ayo Coba Lagi!";
        $("resStars").textContent = "⭐".repeat(stars) + "☆".repeat(3 - stars);
        $("resSummary").textContent = `Kamu menjawab benar ${correctCount} dari ${total} soal dengan skor ${score}!`;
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
  missionCount = missionCount === 10 ? 0 : 10;
  updateToolbarLabels();
};
$("backMapBtn").onclick = () => {
  session?.destroy();
  renderMap();
  showScreen("mapScreen");
};
$("replayBtn").onclick = () => {
  $("resultDialog").close();
  if (currentShardMeta) startShard(currentShardMeta);
};
$("resMapBtn").onclick = () => {
  $("resultDialog").close();
  session?.destroy();
  renderMap();
  showScreen("mapScreen");
};

async function boot() {
  const catalog = await loadCatalog("../../");
  mathShards = catalog.shards.filter((s) => s.subject === SUBJECT);
  renderMap();

  const { shard } = getQueryParams();
  if (shard) {
    const match = mathShards.find((s) => s.shardId === shard);
    if (match) startShard(match);
  }
}

boot();
