/**
 * Unified Reward Hub controller managing active playtime countdown,
 * daily quota enforcement, auto-save on lock, and Parent PIN bonus unlock.
 */

import { ProgressStore, formatNumber } from "../core/progress-store.js";
import { AudioEngine } from "../core/audio-engine.js";
import { mountParentGate } from "../core/parent-gate.js";
import { StoryStore } from "../core/story-store.js";
import { initPwaUpdater } from "../core/pwa-updater.js";
import { mountGarageRace } from "./garage-race.js";
import { mountRescueMission } from "./rescue-hub.js";
import { mountStoryStudio } from "./story-studio.js";
import { getSavedQualityChoice, setSavedQualityChoice } from "./car/graphics-quality.js";

const store = new ProgressStore();
const audio = new AudioEngine(store, { basePath: "../" });
const storyStore = new StoryStore();
initPwaUpdater({ basePath: "../" });

const $ = (id) => document.getElementById(id);

const playerBadge = $("rwPlayerBadge");
const coinsBadge = $("rwCoinsBadge");
const timerBadge = $("rwTimerBadge");
const qualitySelect = $("rwQualitySelect");
if (qualitySelect) {
  qualitySelect.value = getSavedQualityChoice();
  const snapAfterPicker = () => {
    requestAnimationFrame(() => window.scrollTo(0, window.scrollY));
  };
  qualitySelect.addEventListener("change", () => {
    setSavedQualityChoice(qualitySelect.value);
    qualitySelect.blur();
    snapAfterPicker();
  });
  qualitySelect.addEventListener("blur", snapAfterPicker);
}
const tabGarageBtn = $("rwMainTabGarage");
const tabRescueBtn = $("rwMainTabRescue");
const tabStoryBtn = $("rwMainTabStory");
const garagePanel = $("rwGaragePanel");
const rescuePanel = $("rwRescuePanel");
const storyPanel = $("rwStoryPanel");
const lockDialog = $("rwLockDialog");
const lockTitle = $("rwLockTitle");
const lockDesc = $("rwLockDesc");
const parentUnlockBtn = $("rwParentUnlockBtn");
const bonusSelect = $("rwBonusMinutes");

async function purgeStaleShellAndReload({ force = false } = {}) {
  try {
    if ("caches" in window) {
      const keys = await caches.keys();
      await Promise.all(
        keys.filter((k) => k.startsWith("oa-shell-")).map((k) => caches.delete(k))
      );
    }
    if ("serviceWorker" in navigator) {
      const regs = await navigator.serviceWorker.getRegistrations();
      await Promise.all(
        regs.map(async (reg) => {
          if (reg.waiting) reg.waiting.postMessage({ type: "SKIP_WAITING" });
          if (force) await reg.unregister();
          else await reg.update().catch(() => {});
        })
      );
    }
  } catch {
    // Ignore cache/SW cleanup errors
  }
  window.location.reload();
}

if (typeof store.getRewardStatus !== "function") {
  const alreadyTried = sessionStorage.getItem("oa_reward_sw_recover") === "1";
  if (!alreadyTried) {
    sessionStorage.setItem("oa_reward_sw_recover", "1");
    purgeStaleShellAndReload({ force: true });
  } else {
    garagePanel.innerHTML = `
      <div class="rw-customizer" style="text-align:center;padding:24px">
        <h3 style="margin:0;color:var(--oa-gold)">🔄 Pembaruan Cache Diperlukan</h3>
        <p style="margin:0;color:#e2dbff">Browser masih menyimpan versi lama modul aplikasi. Ketuk tombol di bawah untuk memuat ulang versi terbaru.</p>
        <div class="oa-row" style="margin-top:8px">
          <button type="button" class="oa-btn" id="rwForceReloadBtn">🔄 Muat Ulang Sekarang</button>
          <a class="oa-gh" href="../">🏠 Kembali ke Beranda</a>
        </div>
      </div>
    `;
    $("rwForceReloadBtn")?.addEventListener("click", () => {
      sessionStorage.removeItem("oa_reward_sw_recover");
      purgeStaleShellAndReload({ force: true });
    });
  }
} else {
  sessionStorage.removeItem("oa_reward_sw_recover");
  initRewardHub();
}

function initRewardHub() {
  let activeMainTab = "garage";
  let isLocked = false;
  let pinModalOpen = false;

  lockDialog.addEventListener("cancel", (e) => {
    if (isLocked) e.preventDefault();
  });

  const parentGate = mountParentGate({ store, audio });

  function formatClock(sec) {
    const s = Math.max(0, Math.round(sec));
    const m = Math.floor(s / 60);
    const r = s % 60;
    return `${String(m).padStart(2, "0")}:${String(r).padStart(2, "0")}`;
  }

  let garageRace = null;
  let rescueMission = null;
  let storyStudio = null;

  function isTimerPaused() {
    if (isLocked || pinModalOpen || document.hidden) return true;
    if (activeMainTab === "garage" && (!garageRace || garageRace.shouldPauseTimer?.())) return true;
    if (activeMainTab === "rescue" && (!rescueMission || rescueMission.shouldPauseTimer?.())) return true;
    return false;
  }

  function updateTimerBadge(status = store.getRewardStatus()) {
    const pausedNow = isTimerPaused();
    timerBadge.textContent = `${pausedNow ? "⏸️" : "⏱️"} ${formatClock(status.playableSeconds)}`;
    timerBadge.classList.toggle("paused", pausedNow && status.playableSeconds > 0);
    timerBadge.classList.toggle(
      "warn",
      !pausedNow && status.playableSeconds > 0 && status.playableSeconds <= 30
    );
    timerBadge.title = pausedNow
      ? "Timer dijeda saat di Garasi / Menu / Finis"
      : "Sisa waktu bermain aktif";
  }

  garageRace = mountGarageRace({
    container: garagePanel,
    store,
    storyStore,
    onCoinsChange(coins) {
      coinsBadge.textContent = `🪙 ${formatNumber(coins)}`;
      rescueMission?.refresh();
    },
    onSnapshotSaved(dataUrl) {
      storyStudio?.setCarSnapshot(dataUrl);
    },
    onTimerPauseChange() {
      updateTimerBadge();
    }
  });

  rescueMission = mountRescueMission({
    container: rescuePanel,
    store,
    onCoinsChange(coins) {
      coinsBadge.textContent = `🪙 ${formatNumber(coins)}`;
    },
    onOpenGarage() {
      audio.playSfx("click");
      switchMainTab("garage");
    },
    onUnlockPart() {
      garageRace.refresh();
    },
    onTimerPauseChange() {
      updateTimerBadge();
    }
  });

  const audioBtn = $("rwAudioBtn");
  function syncAudioBtn() {
    if (!audioBtn) return;
    const muted = Boolean(store.getSettings().mute);
    audioBtn.textContent = muted ? "🔇" : "🔊";
    audioBtn.setAttribute("aria-pressed", String(!muted));
    audioBtn.setAttribute("aria-label", muted ? "Aktifkan suara" : "Matikan suara");
    audioBtn.title = muted ? "Suara mati (ketuk untuk aktifkan)" : "Suara aktif (ketuk untuk matikan)";
  }
  const audioMenu = { sync: syncAudioBtn };
  audioBtn?.addEventListener("click", () => {
    const nextMute = !Boolean(store.getSettings().mute);
    store.updateSettings({ mute: nextMute });
    syncAudioBtn();
    garageRace.syncMute();
    rescueMission.syncMute();
    if (nextMute) {
      audio.stopSpeech();
    } else {
      audio.playSfx("click");
    }
  });
  syncAudioBtn();

  storyStudio = mountStoryStudio({
    container: storyPanel,
    store,
    storyStore,
    audio
  });

  function syncHeaderAndLock() {
    const player = store.getCurrentPlayer();
    const status = store.getRewardStatus(player);
    playerBadge.textContent = `${player.avatar} ${player.name}`;
    coinsBadge.textContent = `🪙 ${formatNumber(status.coins)}`;
    updateTimerBadge(status);

    if (!status.rewardEnabled || status.playableSeconds <= 0) {
      enterLockState(status);
    } else if (isLocked) {
      exitLockState();
    }
  }

  async function enterLockState(status) {
    if (!isLocked) {
      isLocked = true;
      garageRace.setPaused(true);
      rescueMission.setPaused(true);
      await storyStudio.flushSave();
    }
    updateTimerBadge(status);
    if (!status.rewardEnabled) {
      lockTitle.textContent = "🔒 Ruang Hadiah Dinonaktifkan";
      lockDesc.textContent =
        "Orang tua menonaktifkan Ruang Hadiah di Pengaturan. Kerjakan soal atau minta izin orang tua.";
    } else if (status.dailyRemainingSeconds <= 0) {
      lockTitle.textContent = "⏳ Kuota Harian Habis";
      lockDesc.textContent =
        "Batas waktu bermain Ruang Hadiah hari ini sudah tercapai. Lanjut besok atau minta izin orang tua.";
    } else {
      lockTitle.textContent = "🎟️ Tiket Waktu Habis";
      lockDesc.textContent =
        "Waktu bermainmu sudah habis! Kerjakan 1 sesi soal lagi untuk mencairkan Tiket Waktu baru.";
    }
    if (!lockDialog.open) {
      lockDialog.showModal();
    }
  }

  function exitLockState() {
    isLocked = false;
    if (lockDialog.open) {
      lockDialog.close();
    }
    garageRace.setPaused(false);
    rescueMission.setPaused(false);
    updateTimerBadge();
  }

  function switchMainTab(tab) {
    activeMainTab = tab === "story" ? "story" : tab === "rescue" ? "rescue" : "garage";
    const isGarage = activeMainTab === "garage";
    const isRescue = activeMainTab === "rescue";
    const isStory = activeMainTab === "story";
    tabGarageBtn.classList.toggle("active", isGarage);
    tabGarageBtn.setAttribute("aria-selected", String(isGarage));
    tabRescueBtn?.classList.toggle("active", isRescue);
    tabRescueBtn?.setAttribute("aria-selected", String(isRescue));
    tabStoryBtn.classList.toggle("active", isStory);
    tabStoryBtn.setAttribute("aria-selected", String(isStory));
    garagePanel.hidden = !isGarage;
    if (rescuePanel) rescuePanel.hidden = !isRescue;
    storyPanel.hidden = !isStory;
    garageRace.setActive(isGarage);
    rescueMission.setActive(isRescue);
    if (!isStory) {
      storyStudio.flushSave();
    }
    updateTimerBadge();
  }

  tabGarageBtn.addEventListener("click", () => {
    audio.playSfx("click");
    switchMainTab("garage");
  });

  tabRescueBtn?.addEventListener("click", () => {
    audio.playSfx("click");
    switchMainTab("rescue");
  });

  tabStoryBtn.addEventListener("click", () => {
    audio.playSfx("click");
    switchMainTab("story");
  });

  parentUnlockBtn.addEventListener("click", async () => {
    audio.playSfx("click");
    pinModalOpen = true;
    updateTimerBadge();
    const mins = Number.parseInt(bonusSelect.value, 10) || 5;
    const ok = await parentGate.ensureVerified({
      reason: `Masukkan PIN Orang Tua untuk memberi bonus waktu ${mins} menit.`
    });
    pinModalOpen = false;
    if (!ok) {
      updateTimerBadge();
      return;
    }
    store.grantBonusRewardMinutes(mins);
    audio.playSfx("win");
    syncHeaderAndLock();
  });

  // Active playtime countdown (1s tick; paused in Garage, Menu, Countdown, and Finish Summary)
  setInterval(() => {
    if (isTimerPaused()) {
      updateTimerBadge();
      return;
    }
    const status = store.consumeRewardSeconds(1);
    updateTimerBadge(status);
    if (!status.rewardEnabled || status.playableSeconds <= 0) {
      enterLockState(status);
    }
  }, 1000);

  const stopAllAudioOnExit = () => {
    garageRace.setPaused(true);
    garageRace.stopAudio?.();
    rescueMission.setPaused(true);
    rescueMission.stopAudio?.();
    audio.stopSpeech();
    storyStudio.flushSave();
  };

  document.querySelectorAll('a[href="../"]').forEach((link) => {
    link.addEventListener("click", stopAllAudioOnExit);
  });

  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      stopAllAudioOnExit();
      updateTimerBadge();
    } else {
      store.reload();
      audioMenu.sync();
      garageRace.syncMute();
      rescueMission.syncMute();
      syncHeaderAndLock();
      if (!isLocked) {
        garageRace.setPaused(false);
        rescueMission.setPaused(false);
      }
    }
  });

  window.addEventListener("pageshow", () => {
    store.reload();
    audioMenu.sync();
    garageRace.syncMute();
    rescueMission.syncMute();
    syncHeaderAndLock();
    if (!isLocked && !document.hidden) {
      garageRace.setPaused(false);
      rescueMission.setPaused(false);
    }
  });

  window.addEventListener("storage", () => {
    store.reload();
    audioMenu.sync();
    garageRace.syncMute();
    rescueMission.syncMute();
    rescueMission.refresh();
    syncHeaderAndLock();
  });

  window.addEventListener("pagehide", stopAllAudioOnExit);
  window.addEventListener("beforeunload", stopAllAudioOnExit);

  syncHeaderAndLock();
  switchMainTab("garage");
}
