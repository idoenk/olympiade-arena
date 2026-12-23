/**
 * Reusable Settings <dialog> component shared across the Hub and all subject Map screens.
 * Handles native switch fallback, light-dismiss backdrop fallback, timer estimates,
 * and persistence via ProgressStore.
 */

import { DEFAULT_QUIZ_SETTINGS } from "./progress-store.js";
import { SPEED_PRESETS } from "./audio-engine.js";
import { mountParentGate } from "./parent-gate.js";

function formatDurationEstimate(questionCount, secPerQ) {
  const qCount = Number.parseInt(questionCount, 10);
  const sec = Number.parseInt(secPerQ, 10);
  if (!Number.isFinite(sec) || sec <= 0) {
    return "Masukkan waktu per soal (minimal 5 detik).";
  }
  if (!Number.isFinite(qCount) || qCount <= 0) {
    return `Total waktu otomatis menyesuaikan jumlah soal paket (${sec} dtk/soal).`;
  }
  const totalSec = qCount * sec;
  const mins = Math.floor(totalSec / 60);
  const remSec = totalSec % 60;
  const parts = [];
  if (mins > 0) parts.push(`${mins} menit`);
  if (remSec > 0 || mins === 0) parts.push(`${remSec} detik`);
  return `Estimasi: ${parts.join(" ")} untuk ${qCount} soal (${sec} dtk/soal).`;
}

function wireDialogDismiss(dialog) {
  if (!("closedBy" in HTMLDialogElement.prototype)) {
    dialog.addEventListener("click", (e) => {
      if (e.target !== dialog) return;
      const rect = dialog.getBoundingClientRect();
      const inside =
        rect.top <= e.clientY &&
        e.clientY <= rect.top + rect.height &&
        rect.left <= e.clientX &&
        e.clientX <= rect.left + rect.width;
      if (!inside) dialog.close();
    });
  }
  dialog.querySelectorAll("[data-close-dialog]").forEach((btn) => {
    btn.addEventListener("click", () => dialog.close());
  });
}

function buildDialogMarkup({ includeInstall = false, includeUpdate = false } = {}) {
  const footerButtons = [];
  if (includeUpdate) {
    footerButtons.push(
      '<button type="button" class="oa-gh settings-update-btn" id="checkUpdateBtn">🔄 Cek Update</button>'
    );
  }
  if (includeInstall) {
    footerButtons.push('<button type="button" class="oa-gh" id="installBtn">📲 Pasang App</button>');
  }

  const installFooter = footerButtons.length
    ? `
      <div class="settings-footer">
        <div class="settings-footer-actions">
          ${footerButtons.join("\n          ")}
        </div>
        ${
          includeUpdate
            ? '<p class="settings-update-status" id="updateStatusMsg" role="status" aria-live="polite" hidden></p>'
            : ""
        }
      </div>`
    : "";

  const speedPillsMarkup = SPEED_PRESETS.map(
    (preset) => `
          <div class="speed-pill" data-speed-pill="${preset.idx}">
            <label class="speed-pill-select">
              <input type="radio" name="speedIdx" value="${preset.idx}" class="visually-hidden">
              <span class="speed-pill-text">${preset.name}</span>
            </label>
            <button
              type="button"
              class="speed-pill-test"
              data-speed-test="${preset.idx}"
              aria-pressed="false"
              aria-label="Tes suara ${preset.name}"
              title="Tes suara ${preset.name}"
            ></button>
          </div>`
  ).join("");

  return `
    <div class="oa-dialog-header settings-header oa-dialog-header-left-align">
      <h3 id="settingsTitle" tabindex="-1" autofocus>⚙️ Pengaturan</h3>
      <button type="button" class="oa-gh oa-dialog-close settings-close-btn" data-close-dialog aria-label="Tutup pengaturan" title="Tutup">✕</button>
    </div>
    <form class="settings-form" id="settingsForm">
      <div class="oa-dialog-body settings-body">
      <div class="setting-item">
        <div class="setting-copy">
          <span class="setting-title" id="gameModeGroupLabel">🎮 Mode Permainan</span>
        </div>
        <div class="gamemode-modes" role="radiogroup" aria-labelledby="gameModeGroupLabel">
          <label class="timer-pill" data-gamemode-pill="instant">
            <input type="radio" name="gameMode" value="instant" class="visually-hidden">
            Instan
          </label>
          <label class="timer-pill" data-gamemode-pill="exam">
            <input type="radio" name="gameMode" value="exam" class="visually-hidden">
            Ujian
          </label>
        </div>

        <div class="setting-help" id="gameModeInstant" hidden>
          Jawab soal, langsung tahu benar/salah.
        </div>
        <div class="setting-help" id="gameModeExam" hidden>
          Simulasi olimpiade dengan penilaian di akhir.
        </div>
      </div>

      <div class="setting-item" id="heartsSettingItem">
        <div class="setting-copy">
          <span class="setting-title" id="heartsGroupLabel">❤️ Jumlah Nyawa</span>
        </div>
        <div class="hearts-modes" role="radiogroup" aria-labelledby="heartsGroupLabel">
          <label class="timer-pill hearts-pill-unlimited" data-hearts-pill="unlimited" title="Tanpa batas">
            <input type="radio" name="heartsMode" value="unlimited" class="visually-hidden" aria-label="Tanpa batas">
            <span aria-hidden="true">∞</span>
          </label>
          <div class="hearts-limited-pill" data-hearts-pill="limited">
            <label class="hearts-limited-label">
              <input type="radio" name="heartsMode" value="limited" class="visually-hidden">
              <span>Terbatas</span>
            </label>
            <select id="setMaxHearts" name="maxHearts" class="setting-select hearts-select" aria-label="Jumlah nyawa terbatas">
              <option value="1">1</option>
              <option value="2">2</option>
              <option value="3">3</option>
              <option value="4">4</option>
              <option value="5">5</option>
            </select>
          </div>
        </div>
        <div class="setting-help" id="heartsUnlimited" hidden>
          Tanpa Batas
        </div>
      </div>

      <div class="setting-item">
        <div class="setting-copy">
          <span class="setting-title" id="questionsGroupLabel">🎯 Jumlah Soal per Sesi</span>
        </div>
        <div class="hearts-modes" role="radiogroup" aria-labelledby="questionsGroupLabel">
          <label class="timer-pill" data-questions-pill="all">
            <input type="radio" name="questionsMode" value="all" class="visually-hidden">
            Semua
          </label>
          <div class="hearts-limited-pill" data-questions-pill="fixed">
            <label class="hearts-limited-label">
              <input type="radio" name="questionsMode" value="fixed" class="visually-hidden">
              <span>Tetap</span>
            </label>
            <input id="setQuestionsPerSession" name="questionsPerSession" class="setting-num questions-num" type="number" min="1" max="100" step="1" inputmode="numeric" aria-label="Jumlah soal tetap per sesi" required>
          </div>
        </div>
        <div class="setting-help" id="questionsAllHelp" hidden>
          Menampilkan seluruh soal pada paket yang dipilih (jumlah soal tiap paket berbeda).
        </div>
      </div>

      <div class="setting-item">
        <div class="setting-copy">
          <span class="setting-title" id="timerGroupLabel">⏱️ Batas Waktu</span>
        </div>
        <div class="timer-modes" role="radiogroup" aria-labelledby="timerGroupLabel">
          <label class="timer-pill hearts-pill-unlimited" data-timer-pill="off" title="Tanpa batas">
            <input type="radio" name="timerMode" value="off" class="visually-hidden" aria-label="Tanpa batas">
            <span aria-hidden="true">∞</span>
          </label>
          <label class="timer-pill" data-timer-pill="auto">
            <input type="radio" name="timerMode" value="auto" class="visually-hidden">
            Otomatis
          </label>
          <label class="timer-pill" data-timer-pill="fixed">
            <input type="radio" name="timerMode" value="fixed" class="visually-hidden">
            Tetap
          </label>
        </div>

        <div class="setting-help" id="timerUnlimited" hidden>
          Tanpa Batas
        </div>

        <div class="timer-sub" id="timerAutoWrap" hidden>
          <div class="setting-row">
            <label class="setting-title setting-title-sub" for="setTimerPerQuestionSec">Estimasi per soal</label>
            <div class="setting-num-wrap">
              <input id="setTimerPerQuestionSec" name="timerPerQuestionSec" class="setting-num" type="number" min="5" max="300" step="5" inputmode="numeric">
              <span class="setting-unit">detik</span>
            </div>
          </div>
          <p class="timer-estimate" id="timerAutoEstimate"></p>
        </div>

        <div class="timer-sub" id="timerFixedWrap" hidden>
          <div class="setting-row">
            <label class="setting-title setting-title-sub" for="setTimerSessionMin">Durasi per sesi</label>
            <div class="setting-num-wrap">
              <input id="setTimerSessionMin" name="timerSessionMin" class="setting-num" type="number" min="1" max="120" step="1" inputmode="numeric">
              <span class="setting-unit">menit</span>
            </div>
          </div>
        </div>
      </div>

      <div class="setting-item">
        <div class="setting-row">
          <div class="setting-copy">
            <label class="setting-title" for="setShowHint">💡 Petunjuk soal</label>
          </div>
          <input id="setShowHint" name="showHint" type="checkbox" switch role="switch" class="oa-switch">
        </div>
      </div>

      <div class="setting-item">
        <div class="setting-row">
          <div class="setting-copy">
            <label class="setting-title" for="setSoundEnabled">🔊 Suara</label>
          </div>
          <input id="setSoundEnabled" name="soundEnabled" type="checkbox" switch role="switch" class="oa-switch" aria-describedby="soundEnabledHelp">
        </div>
        <div class="setting-help" id="soundEnabledHelp">
          Aktifkan efek suara dan pembacaan teks.
        </div>
      </div>

      <div class="setting-item setting-item-with-group" id="voiceSettingItem">
        <div class="setting-item-group">
          <div class="setting-row">
            <div class="setting-copy">
              <label class="setting-title" for="setAutoSpeak">📖 Bacakan teks otomatis</label>
            </div>
            <input id="setAutoSpeak" name="autoSpeak" type="checkbox" switch role="switch" class="oa-switch" aria-describedby="autoSpeakHelp">
          </div>
          <div class="setting-help" id="autoSpeakHelp">
            Bacakan soal dan petunjuk secara otomatis.
          </div>
        </div>
        <div class="setting-item-group">
          <div class="setting-copy">
            <span class="setting-title" id="speedGroupLabel">🗣️ Kecepatan suara</span>
          </div>
          <div class="speed-modes" id="speedModes" role="radiogroup" aria-labelledby="speedGroupLabel">
            ${speedPillsMarkup}
          </div>
        </div>
      </div>

      <div class="setting-item setting-item-with-group" id="rewardSettingItem">
        <div class="setting-item-group">
          <div class="setting-row">
            <div class="setting-copy">
              <label class="setting-title" for="setRewardEnabled">🏎️ Ruang Hadiah &amp; Screen Time</label>
            </div>
            <input id="setRewardEnabled" name="rewardEnabled" type="checkbox" switch role="switch" class="oa-switch" aria-describedby="rewardEnabledHelp">
          </div>
          <div class="setting-help" id="rewardEnabledHelp">
            Garasi Mobil &amp; Studio Cerita setelah selesai sesi soal (dilindungi PIN Orang Tua).
          </div>
        </div>

        <div class="timer-sub" id="rewardSettingsWrap">
          <div class="setting-row">
            <label class="setting-title setting-title-sub" for="setTicketMinutes">Tiket waktu per sesi</label>
            <div class="setting-num-wrap">
              <input id="setTicketMinutes" name="ticketMinutesPerSession" class="setting-num" type="number" min="1" max="30" step="1" inputmode="numeric" required>
              <span class="setting-unit">menit</span>
            </div>
          </div>
          <div class="setting-row">
            <label class="setting-title setting-title-sub" for="setDailyQuotaMinutes">Kuota harian per anak</label>
            <div class="setting-num-wrap">
              <input id="setDailyQuotaMinutes" name="dailyQuotaMinutes" class="setting-num" type="number" min="1" max="120" step="1" inputmode="numeric" required>
              <span class="setting-unit">menit</span>
            </div>
          </div>
          <div class="setting-row">
            <label class="setting-title setting-title-sub" for="setMinQuestionsTicket">Minimal soal untuk tiket</label>
            <div class="setting-num-wrap">
              <input id="setMinQuestionsTicket" name="minQuestionsForTicket" class="setting-num" type="number" min="1" max="50" step="1" inputmode="numeric" required>
              <span class="setting-unit">soal</span>
            </div>
          </div>
          <div class="setting-row">
            <label class="setting-title setting-title-sub" for="setMinAccuracyTicket">Minimal akurasi first-try</label>
            <div class="setting-num-wrap">
              <input id="setMinAccuracyTicket" name="minAccuracyForTicket" class="setting-num" type="number" min="0" max="100" step="5" inputmode="numeric" required>
              <span class="setting-unit">%</span>
            </div>
          </div>
        </div>

        <div class="setting-row oa-pin-manage-row">
          <span class="setting-help" id="parentPinStatus">PIN Orang Tua: Belum diatur</span>
          <button type="button" class="oa-gh oa-pin-manage-btn" id="manageParentPinBtn">🔑 Atur PIN</button>
        </div>
      </div>
      ${installFooter}
      </div>

      <div class="oa-dialog-footer settings-actions">
        <button type="button" class="oa-gh" id="settingsResetBtn">↺ Default</button>
        <div class="oa-dialog-footer-end settings-actions-right">
          <button type="button" class="oa-gh" data-close-dialog>Batal</button>
          <button type="submit" class="oa-btn settings-save">Simpan</button>
        </div>
      </div>
    </form>
  `;
}

/**
 * Mounts (or reuses) the shared Settings <dialog> in document.body and wires all controls.
 * @param {object} options
 * @param {import("./progress-store.js").ProgressStore} options.store
 * @param {import("./audio-engine.js").AudioEngine} [options.audio]
 * @param {string} [options.lang]
 * @param {(settings: object) => void} [options.onSave]
 * @param {() => void} [options.onInstall]
 * @param {{ getState: () => object, subscribe: (fn: (s: object) => void) => () => void, checkForUpdates: (opts?: object) => Promise<object>, applyUpdate: () => boolean }} [options.pwaUpdater]
 */
export function mountSettingsDialog({ store, audio, lang = "id-ID", onSave, onInstall, pwaUpdater } = {}) {
  if (!("switch" in HTMLInputElement.prototype)) {
    document.documentElement.classList.add("no-native-switch");
  }

  const hasUpdater = Boolean(pwaUpdater && typeof pwaUpdater.checkForUpdates === "function");

  let dialog = document.getElementById("settingsDialog");
  if (!dialog) {
    dialog = document.createElement("dialog");
    dialog.id = "settingsDialog";
    dialog.className = "oa-dialog oa-dialog-shell";
    dialog.setAttribute("closedby", "any");
    dialog.setAttribute("aria-labelledby", "settingsTitle");
    dialog.innerHTML = buildDialogMarkup({
      includeInstall: typeof onInstall === "function",
      includeUpdate: hasUpdater
    });
    document.body.appendChild(dialog);
  }

  const byId = (id) => dialog.querySelector(`#${id}`);
  const form = byId("settingsForm");
  const bodyEl = dialog.querySelector(".settings-body");
  const heartsSettingItem = byId("heartsSettingItem");
  const heartsModeInputs = Array.from(form.querySelectorAll('input[name="heartsMode"]'));
  const maxHeartsEl = byId("setMaxHearts");
  const heartsUnlimited = byId("heartsUnlimited");
  const gameModeInstant = byId("gameModeInstant");
  const gameModeExam = byId("gameModeExam");
  const showHintEl = byId("setShowHint");
  const soundEnabledEl = byId("setSoundEnabled");
  const speedModesEl = byId("speedModes");
  const voiceSettingItem = byId("voiceSettingItem");
  const autoSpeakEl = byId("setAutoSpeak");
  const questionsEl = byId("setQuestionsPerSession");
  const questionsAllHelp = byId("questionsAllHelp");
  const rewardEnabledEl = byId("setRewardEnabled");
  const rewardSettingsWrap = byId("rewardSettingsWrap");
  const ticketMinutesEl = byId("setTicketMinutes");
  const dailyQuotaEl = byId("setDailyQuotaMinutes");
  const minQuestionsTicketEl = byId("setMinQuestionsTicket");
  const minAccuracyTicketEl = byId("setMinAccuracyTicket");
  const parentPinStatusEl = byId("parentPinStatus");
  const manageParentPinBtn = byId("manageParentPinBtn");
  const timerPerQEl = byId("setTimerPerQuestionSec");
  const timerMinEl = byId("setTimerSessionMin");
  const timerUnlimited = byId("timerUnlimited");
  const timerAutoWrap = byId("timerAutoWrap");
  const timerFixedWrap = byId("timerFixedWrap");
  const timerAutoEstimate = byId("timerAutoEstimate");
  const resetBtn = byId("settingsResetBtn");
  const installBtn = byId("installBtn");
  const checkUpdateBtn = byId("checkUpdateBtn");
  const updateStatusMsg = byId("updateStatusMsg");
  const speedTestBtns = Array.from(form.querySelectorAll("[data-speed-test]"));
  const parentGate = mountParentGate({ store, audio });
  let initialRewardSnapshot = null;

  wireDialogDismiss(dialog);

  const getSelectedGameMode = () => {
    const checked = form.querySelector('input[name="gameMode"]:checked');
    return checked ? checked.value : DEFAULT_QUIZ_SETTINGS.gameMode;
  };

  const getSelectedHeartsMode = () => {
    const checked = form.querySelector('input[name="heartsMode"]:checked');
    return checked ? checked.value : "limited";
  };

  const getSelectedQuestionsMode = () => {
    const checked = form.querySelector('input[name="questionsMode"]:checked');
    return checked ? checked.value : "fixed";
  };

  const getSelectedTimerMode = () => {
    const checked = form.querySelector('input[name="timerMode"]:checked');
    return checked ? checked.value : "off";
  };

  const getSelectedSpeedIdx = () => {
    const checked = form.querySelector('input[name="speedIdx"]:checked');
    const parsed = Number.parseInt(checked?.value ?? "0", 10);
    return Number.isFinite(parsed) && parsed >= 0 ? parsed % SPEED_PRESETS.length : 0;
  };

  const stopDialogPreview = () => {
    const state = audio?.getSpeechState?.();
    if (state?.speaking && typeof state.source === "string" && state.source.startsWith("dialog-test:")) {
      audio.stopSpeech();
    }
  };

  const syncSpeakingTests = (speechState = audio?.getSpeechState?.()) => {
    const activeSource = speechState?.speaking ? speechState.source : null;
    speedTestBtns.forEach((btn) => {
      const idx = btn.dataset.speedTest;
      const speakingThis = activeSource === `dialog-test:${idx}`;
      btn.classList.toggle("is-speaking", speakingThis);
      btn.setAttribute("aria-pressed", String(speakingThis));
    });
  };

  const syncAudioUi = () => {
    const soundOn = soundEnabledEl.checked;
    const speedIdx = getSelectedSpeedIdx();
    form.querySelectorAll("[data-speed-pill]").forEach((pill) => {
      pill.classList.toggle("active", Number.parseInt(pill.dataset.speedPill, 10) === speedIdx);
    });
    speedModesEl.classList.toggle("is-muted", !soundOn);
    speedTestBtns.forEach((btn) => {
      btn.disabled = !soundOn;
    });
    if (voiceSettingItem) {
      voiceSettingItem.classList.toggle("is-disabled", !soundOn);
      voiceSettingItem.setAttribute("aria-disabled", String(!soundOn));
    }
    autoSpeakEl.disabled = !soundOn;
    if (!soundOn) stopDialogPreview();
    syncSpeakingTests();
  };

  const syncGameModeUi = () => {
    const mode = getSelectedGameMode();
    const isExam = mode === "exam";
    form.querySelectorAll("[data-gamemode-pill]").forEach((pill) => {
      pill.classList.toggle("active", pill.dataset.gamemodePill === mode);
    });
    if (heartsSettingItem) {
      heartsSettingItem.classList.toggle("is-disabled", isExam);
      heartsSettingItem.setAttribute("aria-disabled", String(isExam));
    }
    heartsModeInputs.forEach((input) => {
      input.disabled = isExam;
    });
    maxHeartsEl.disabled = isExam;
    gameModeExam.hidden = !isExam;
    gameModeInstant.hidden = !!isExam;
  };

  const syncHeartsUi = () => {
    const mode = getSelectedHeartsMode();
    form.querySelectorAll("[data-hearts-pill]").forEach((pill) => {
      pill.classList.toggle("active", pill.dataset.heartsPill === mode);
    });
    if (heartsUnlimited) {
      heartsUnlimited.hidden = mode !== "unlimited";
    }
  };

  const syncQuestionsUi = () => {
    const mode = getSelectedQuestionsMode();
    const isFixed = mode === "fixed";
    form.querySelectorAll("[data-questions-pill]").forEach((pill) => {
      pill.classList.toggle("active", pill.dataset.questionsPill === mode);
    });
    questionsEl.required = isFixed;
    if (questionsAllHelp) {
      questionsAllHelp.hidden = mode !== "all";
    }
  };

  const syncTimerUi = () => {
    const mode = getSelectedTimerMode();
    form.querySelectorAll("[data-timer-pill]").forEach((pill) => {
      pill.classList.toggle("active", pill.dataset.timerPill === mode);
    });
    const isOff = mode === "off";
    const isAuto = mode === "auto";
    const isFixed = mode === "fixed";
    timerUnlimited.hidden = !isOff;
    timerAutoWrap.hidden = !isAuto;
    timerFixedWrap.hidden = !isFixed;
    timerPerQEl.required = isAuto;
    timerMinEl.required = isFixed;
    if (isAuto) {
      const effectiveQuestions = getSelectedQuestionsMode() === "all" ? 0 : questionsEl.value;
      timerAutoEstimate.textContent = formatDurationEstimate(effectiveQuestions, timerPerQEl.value);
    }
  };

  const syncRewardUi = () => {
    const enabled = rewardEnabledEl.checked;
    rewardSettingsWrap.hidden = !enabled;
    ticketMinutesEl.required = enabled;
    dailyQuotaEl.required = enabled;
    minQuestionsTicketEl.required = enabled;
    minAccuracyTicketEl.required = enabled;
    const hasPin = store.hasParentPin();
    parentPinStatusEl.textContent = hasPin
      ? "PIN Orang Tua: Aktif (4 digit)"
      : "PIN Orang Tua: Belum diatur";
    manageParentPinBtn.textContent = hasPin ? "🔑 Ubah PIN" : "🔑 Buat PIN";
  };

  const populateForm = (settings) => {
    const gameMode = settings.gameMode === "exam" ? "exam" : "instant";
    const gameModeRadio = form.querySelector(`input[name="gameMode"][value="${gameMode}"]`);
    if (gameModeRadio) gameModeRadio.checked = true;
    const rawHearts = Number.parseInt(settings.maxHearts ?? DEFAULT_QUIZ_SETTINGS.maxHearts, 10);
    const isUnlimitedHearts = !Number.isFinite(rawHearts) || rawHearts <= 0;
    const heartsMode = isUnlimitedHearts ? "unlimited" : "limited";
    const heartsRadio = form.querySelector(`input[name="heartsMode"][value="${heartsMode}"]`);
    if (heartsRadio) heartsRadio.checked = true;
    const limitedHeartsValue = isUnlimitedHearts
      ? DEFAULT_QUIZ_SETTINGS.maxHearts
      : Math.min(5, Math.max(1, rawHearts));
    maxHeartsEl.value = String(limitedHeartsValue);
    showHintEl.checked = Boolean(settings.showHint);
    soundEnabledEl.checked = !settings.mute;
    autoSpeakEl.checked = settings.autoSpeak !== false;
    const rawQuestions = Number.parseInt(
      settings.questionsPerSession ?? DEFAULT_QUIZ_SETTINGS.questionsPerSession,
      10
    );
    const isAllQuestions = !Number.isFinite(rawQuestions) || rawQuestions <= 0;
    const questionsMode = isAllQuestions ? "all" : "fixed";
    const questionsRadio = form.querySelector(`input[name="questionsMode"][value="${questionsMode}"]`);
    if (questionsRadio) questionsRadio.checked = true;
    questionsEl.value = String(
      isAllQuestions
        ? DEFAULT_QUIZ_SETTINGS.questionsPerSession
        : Math.min(100, Math.max(1, rawQuestions))
    );
    rewardEnabledEl.checked = settings.rewardEnabled !== false;
    ticketMinutesEl.value = String(
      settings.ticketMinutesPerSession ?? DEFAULT_QUIZ_SETTINGS.ticketMinutesPerSession
    );
    dailyQuotaEl.value = String(
      settings.dailyQuotaMinutes ?? DEFAULT_QUIZ_SETTINGS.dailyQuotaMinutes
    );
    minQuestionsTicketEl.value = String(
      settings.minQuestionsForTicket ?? DEFAULT_QUIZ_SETTINGS.minQuestionsForTicket
    );
    minAccuracyTicketEl.value = String(
      settings.minAccuracyForTicket ?? DEFAULT_QUIZ_SETTINGS.minAccuracyForTicket
    );
    timerPerQEl.value = String(settings.timerPerQuestionSec);
    timerMinEl.value = String(settings.timerSessionMin);
    const radio = form.querySelector(`input[name="timerMode"][value="${settings.timerMode}"]`);
    if (radio) radio.checked = true;
    const safeSpeedIdx =
      Number.isFinite(Number(settings.speedIdx)) && Number(settings.speedIdx) >= 0
        ? Number(settings.speedIdx) % SPEED_PRESETS.length
        : 0;
    const speedRadio = form.querySelector(`input[name="speedIdx"][value="${safeSpeedIdx}"]`);
    if (speedRadio) speedRadio.checked = true;
    syncGameModeUi();
    syncHeartsUi();
    syncQuestionsUi();
    syncTimerUi();
    syncAudioUi();
    syncRewardUi();
  };

  const selectLimitedHeartsMode = () => {
    const limitedRadio = form.querySelector('input[name="heartsMode"][value="limited"]');
    if (limitedRadio && !limitedRadio.checked) {
      limitedRadio.checked = true;
    }
    syncHeartsUi();
  };

  const selectFixedQuestionsMode = () => {
    const fixedRadio = form.querySelector('input[name="questionsMode"][value="fixed"]');
    if (fixedRadio && !fixedRadio.checked) {
      fixedRadio.checked = true;
    }
    syncQuestionsUi();
    syncTimerUi();
  };

  form.querySelectorAll('input[name="gameMode"]').forEach((el) => {
    el.addEventListener("change", syncGameModeUi);
  });
  form.querySelectorAll('input[name="heartsMode"]').forEach((el) => {
    el.addEventListener("change", syncHeartsUi);
  });
  maxHeartsEl.addEventListener("focus", selectLimitedHeartsMode);
  maxHeartsEl.addEventListener("change", selectLimitedHeartsMode);
  form.querySelectorAll('input[name="questionsMode"]').forEach((el) => {
    el.addEventListener("change", () => {
      syncQuestionsUi();
      syncTimerUi();
    });
  });
  questionsEl.addEventListener("focus", selectFixedQuestionsMode);
  questionsEl.addEventListener("change", selectFixedQuestionsMode);
  form.querySelectorAll('input[name="timerMode"]').forEach((el) => {
    el.addEventListener("change", syncTimerUi);
  });
  form.querySelectorAll('input[name="speedIdx"]').forEach((el) => {
    el.addEventListener("change", syncAudioUi);
  });
  soundEnabledEl.addEventListener("change", syncAudioUi);
  speedTestBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      if (btn.disabled) return;
      const idx = Number.parseInt(btn.dataset.speedTest, 10);
      audio?.previewSpeed(idx, {
        lang,
        ignoreMute: soundEnabledEl.checked,
        source: `dialog-test:${idx}`
      });
    });
  });
  audio?.onSpeechStateChange?.(syncSpeakingTests);
  let shouldScrollToUpdateStatus = false;

  const scrollToUpdateStatus = () => {
    if (!dialog.open || !bodyEl || !updateStatusMsg || updateStatusMsg.hidden) return;
    const behavior = window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches
      ? "auto"
      : "smooth";
    window.requestAnimationFrame(() => {
      if (!dialog.open || !bodyEl || !updateStatusMsg || updateStatusMsg.hidden) return;
      if (typeof bodyEl.scrollTo === "function") {
        bodyEl.scrollTo({ top: bodyEl.scrollHeight, behavior });
      } else {
        bodyEl.scrollTop = bodyEl.scrollHeight;
      }
    });
  };

  dialog.addEventListener("close", () => {
    shouldScrollToUpdateStatus = false;
    stopDialogPreview();
  });
  questionsEl.addEventListener("input", syncTimerUi);
  timerPerQEl.addEventListener("input", syncTimerUi);

  resetBtn.addEventListener("click", () => {
    stopDialogPreview();
    populateForm(DEFAULT_QUIZ_SETTINGS);
    audio?.playSfx("click");
  });

  rewardEnabledEl.addEventListener("change", syncRewardUi);
  manageParentPinBtn.addEventListener("click", async () => {
    audio?.playSfx?.("click");
    await parentGate.openSetupOrChange({
      reason: "Atur PIN Orang Tua (4 angka) untuk melindungi pengaturan kuota & hadiah."
    });
    syncRewardUi();
  });

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const nextReward = {
      rewardEnabled: rewardEnabledEl.checked,
      ticketMinutesPerSession: Number.parseInt(ticketMinutesEl.value, 10) || DEFAULT_QUIZ_SETTINGS.ticketMinutesPerSession,
      dailyQuotaMinutes: Number.parseInt(dailyQuotaEl.value, 10) || DEFAULT_QUIZ_SETTINGS.dailyQuotaMinutes,
      minQuestionsForTicket: Number.parseInt(minQuestionsTicketEl.value, 10) || DEFAULT_QUIZ_SETTINGS.minQuestionsForTicket,
      minAccuracyForTicket: Number.isFinite(Number.parseInt(minAccuracyTicketEl.value, 10))
        ? Number.parseInt(minAccuracyTicketEl.value, 10)
        : DEFAULT_QUIZ_SETTINGS.minAccuracyForTicket
    };
    const rewardChanged =
      !initialRewardSnapshot ||
      nextReward.rewardEnabled !== initialRewardSnapshot.rewardEnabled ||
      nextReward.ticketMinutesPerSession !== initialRewardSnapshot.ticketMinutesPerSession ||
      nextReward.dailyQuotaMinutes !== initialRewardSnapshot.dailyQuotaMinutes ||
      nextReward.minQuestionsForTicket !== initialRewardSnapshot.minQuestionsForTicket ||
      nextReward.minAccuracyForTicket !== initialRewardSnapshot.minAccuracyForTicket;

    if (rewardChanged) {
      const verified = await parentGate.ensureVerified({
        reason: "Masukkan PIN Orang Tua untuk menyimpan pengaturan Ruang Hadiah & Screen Time."
      });
      if (!verified) return;
    }

    const nextMute = !soundEnabledEl.checked;
    const nextMaxHearts =
      getSelectedHeartsMode() === "unlimited" ? 0 : Number.parseInt(maxHeartsEl.value, 10);
    const nextQuestionsPerSession =
      getSelectedQuestionsMode() === "all" ? 0 : questionsEl.value;
    const updated = store.updateSettings({
      gameMode: getSelectedGameMode(),
      mute: nextMute,
      speedIdx: getSelectedSpeedIdx(),
      maxHearts: nextMaxHearts,
      showHint: showHintEl.checked,
      autoSpeak: autoSpeakEl.checked,
      questionsPerSession: nextQuestionsPerSession,
      rewardEnabled: nextReward.rewardEnabled,
      ticketMinutesPerSession: nextReward.ticketMinutesPerSession,
      dailyQuotaMinutes: nextReward.dailyQuotaMinutes,
      minQuestionsForTicket: nextReward.minQuestionsForTicket,
      minAccuracyForTicket: nextReward.minAccuracyForTicket,
      timerMode: getSelectedTimerMode(),
      timerPerQuestionSec: timerPerQEl.value,
      timerSessionMin: timerMinEl.value
    });
    if (nextMute) {
      audio?.stopSpeech();
    } else {
      stopDialogPreview();
      audio?.syncPlaybackRate?.();
      audio?.playSfx("click");
    }
    dialog.close();
    onSave?.(updated);
  });

  if (installBtn && typeof onInstall === "function") {
    installBtn.addEventListener("click", () => {
      if (dialog.open) dialog.close();
      onInstall();
    });
  }

  const syncUpdateUi = (updState) => {
    if (!checkUpdateBtn || !updState) return;
    if (updState.hasUpdate && updState.status === "update-ready") {
      checkUpdateBtn.textContent = "✨ Muat Ulang Sekarang";
      checkUpdateBtn.classList.add("is-ready");
      checkUpdateBtn.disabled = false;
    } else if (updState.status === "checking") {
      checkUpdateBtn.textContent = "⏳ Memeriksa…";
      checkUpdateBtn.classList.remove("is-ready");
      checkUpdateBtn.disabled = true;
    } else if (updState.status === "unsupported") {
      checkUpdateBtn.textContent = "🔄 Cek Update";
      checkUpdateBtn.classList.remove("is-ready");
      checkUpdateBtn.disabled = true;
    } else {
      checkUpdateBtn.textContent = "🔄 Cek Update";
      checkUpdateBtn.classList.remove("is-ready");
      checkUpdateBtn.disabled = false;
    }

    if (updateStatusMsg) {
      if (updState.message) {
        updateStatusMsg.textContent = updState.message;
        updateStatusMsg.hidden = false;
        if (shouldScrollToUpdateStatus) {
          scrollToUpdateStatus();
        }
      } else {
        updateStatusMsg.textContent = "";
        updateStatusMsg.hidden = true;
      }
    }

    if (shouldScrollToUpdateStatus && updState.status !== "checking") {
      shouldScrollToUpdateStatus = false;
    }
  };

  if (hasUpdater && checkUpdateBtn) {
    syncUpdateUi(pwaUpdater.getState());
    pwaUpdater.subscribe(syncUpdateUi);
    checkUpdateBtn.addEventListener("click", () => {
      if (checkUpdateBtn.disabled) return;
      shouldScrollToUpdateStatus = true;
      audio?.playSfx("click");
      if (pwaUpdater.getState().hasUpdate) {
        pwaUpdater.applyUpdate();
      } else {
        pwaUpdater.checkForUpdates({ manual: true });
      }
      if (updateStatusMsg && !updateStatusMsg.hidden) {
        scrollToUpdateStatus();
      }
    });
  }

  return {
    dialog,
    open() {
      shouldScrollToUpdateStatus = false;
      store.reload();
      const current = store.getSettings();
      initialRewardSnapshot = {
        rewardEnabled: current.rewardEnabled !== false,
        ticketMinutesPerSession: current.ticketMinutesPerSession,
        dailyQuotaMinutes: current.dailyQuotaMinutes,
        minQuestionsForTicket: current.minQuestionsForTicket,
        minAccuracyForTicket: current.minAccuracyForTicket
      };
      populateForm(current);
      if (hasUpdater) syncUpdateUi(pwaUpdater.getState());
      dialog.showModal();
      dialog.scrollTop = 0;
      if (bodyEl) bodyEl.scrollTop = 0;
    },
    close() {
      if (dialog.open) dialog.close();
    }
  };
}
