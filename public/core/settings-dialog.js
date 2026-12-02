/**
 * Reusable Settings <dialog> component shared across the Hub and all subject Map screens.
 * Handles native switch fallback, light-dismiss backdrop fallback, timer estimates,
 * and persistence via ProgressStore.
 */

import { DEFAULT_QUIZ_SETTINGS } from "./progress-store.js";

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

  return `
    <h3 id="settingsTitle" tabindex="-1" autofocus>⚙️ Pengaturan</h3>
    <form class="settings-form" id="settingsForm">
      <div class="setting-item">
        <div class="setting-row">
          <div class="setting-copy">
            <label class="setting-title" for="setMaxHearts">❤️ Jumlah nyawa</label>
          </div>
          <select id="setMaxHearts" name="maxHearts" class="setting-select" aria-describedby="maxHeartsHelp">
            <option value="0">0 (∞ Tanpa batas)</option>
            <option value="1">1 nyawa</option>
            <option value="2">2 nyawa</option>
            <option value="3">3 nyawa</option>
            <option value="4">4 nyawa</option>
            <option value="5">5 nyawa</option>
          </select>
        </div>
        <div class="setting-help" id="maxHeartsHelp">
          Isi 0 untuk nyawa tanpa batas (mode latihan).
        </div>
      </div>

      <div class="setting-item">
        <div class="setting-row">
          <div class="setting-copy">
            <label class="setting-title" for="setQuestionsPerSession">🎯 Jumlah soal per sesi</label>
          </div>
          <div class="setting-num-wrap">
            <input id="setQuestionsPerSession" name="questionsPerSession" class="setting-num" type="number" min="0" max="100" step="1" inputmode="numeric" aria-describedby="questionsPerSessionHelp" required>
            <span class="setting-unit">soal</span>
          </div>
        </div>
        <div class="setting-help" id="questionsPerSessionHelp">
          Isi 0 untuk menampilkan semua soal.
        </div>
      </div>

      <div class="setting-item">
        <div class="setting-copy">
          <span class="setting-title" id="timerGroupLabel">⏱️ Batas Waktu</span>
        </div>
        <div class="timer-modes" role="radiogroup" aria-labelledby="timerGroupLabel">
          <label class="timer-pill" data-timer-pill="off" title="Tanpa batas">
            <input type="radio" name="timerMode" value="off" class="visually-hidden" aria-label="Tanpa batas">
            <span aria-hidden="true">∞</span>
          </label>
          <label class="timer-pill" data-timer-pill="auto">
            <input type="radio" name="timerMode" value="auto" class="visually-hidden">
            Otomatis / soal
          </label>
          <label class="timer-pill" data-timer-pill="fixed">
            <input type="radio" name="timerMode" value="fixed" class="visually-hidden">
            Tetap / sesi
          </label>
        </div>

        <div class="setting-help" id="timerUnlimited" hidden>
          Tanpa Batas
        </div>

        <div class="timer-sub" id="timerAutoWrap" hidden>
          <div class="setting-row">
            <label class="setting-title" for="setTimerPerQuestionSec">Waktu per soal</label>
            <div class="setting-num-wrap">
              <input id="setTimerPerQuestionSec" name="timerPerQuestionSec" class="setting-num" type="number" min="5" max="300" step="5" inputmode="numeric">
              <span class="setting-unit">detik</span>
            </div>
          </div>
          <p class="timer-estimate" id="timerAutoEstimate"></p>
        </div>

        <div class="timer-sub" id="timerFixedWrap" hidden>
          <div class="setting-row">
            <label class="setting-title" for="setTimerSessionMin">Durasi per sesi</label>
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
            <label class="setting-title" for="setShowStage">🎬 Animasi Stage</label>
          </div>
          <input id="setShowStage" name="showStage" type="checkbox" switch role="switch" class="oa-switch" aria-describedby="showStageHelp">
        </div>
        <div class="setting-help" id="showStageHelp">
          Khusus Matematika &amp; Sains.
        </div>
      </div>

      <div class="settings-actions">
        <button type="button" class="oa-gh" id="settingsResetBtn">↺ Default</button>
        <div class="settings-actions-right">
          <button type="button" class="oa-gh" data-close-dialog>Batal</button>
          <button type="submit" class="oa-btn settings-save">Simpan</button>
        </div>
      </div>
    </form>
    ${installFooter}
  `;
}

/**
 * Mounts (or reuses) the shared Settings <dialog> in document.body and wires all controls.
 * @param {object} options
 * @param {import("./progress-store.js").ProgressStore} options.store
 * @param {import("./audio-engine.js").AudioEngine} [options.audio]
 * @param {(settings: object) => void} [options.onSave]
 * @param {() => void} [options.onInstall]
 * @param {{ getState: () => object, subscribe: (fn: (s: object) => void) => () => void, checkForUpdates: (opts?: object) => Promise<object>, applyUpdate: () => boolean }} [options.pwaUpdater]
 */
export function mountSettingsDialog({ store, audio, onSave, onInstall, pwaUpdater } = {}) {
  if (!("switch" in HTMLInputElement.prototype)) {
    document.documentElement.classList.add("no-native-switch");
  }

  const hasUpdater = Boolean(pwaUpdater && typeof pwaUpdater.checkForUpdates === "function");

  let dialog = document.getElementById("settingsDialog");
  if (!dialog) {
    dialog = document.createElement("dialog");
    dialog.id = "settingsDialog";
    dialog.className = "oa-dialog";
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
  const maxHeartsEl = byId("setMaxHearts");
  const showHintEl = byId("setShowHint");
  const questionsEl = byId("setQuestionsPerSession");
  const showStageEl = byId("setShowStage");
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

  wireDialogDismiss(dialog);

  const getSelectedTimerMode = () => {
    const checked = form.querySelector('input[name="timerMode"]:checked');
    return checked ? checked.value : "off";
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
      timerAutoEstimate.textContent = formatDurationEstimate(questionsEl.value, timerPerQEl.value);
    }
  };

  const populateForm = (settings) => {
    maxHeartsEl.value = String(settings.maxHearts ?? DEFAULT_QUIZ_SETTINGS.maxHearts);
    showHintEl.checked = Boolean(settings.showHint);
    questionsEl.value = String(settings.questionsPerSession);
    showStageEl.checked = Boolean(settings.showStage);
    timerPerQEl.value = String(settings.timerPerQuestionSec);
    timerMinEl.value = String(settings.timerSessionMin);
    const radio = form.querySelector(`input[name="timerMode"][value="${settings.timerMode}"]`);
    if (radio) radio.checked = true;
    syncTimerUi();
  };

  form.querySelectorAll('input[name="timerMode"]').forEach((el) => {
    el.addEventListener("change", syncTimerUi);
  });
  questionsEl.addEventListener("input", syncTimerUi);
  timerPerQEl.addEventListener("input", syncTimerUi);

  resetBtn.addEventListener("click", () => {
    populateForm(DEFAULT_QUIZ_SETTINGS);
    audio?.playSfx("click");
  });

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const updated = store.updateSettings({
      maxHearts: Number.parseInt(maxHeartsEl.value, 10),
      showHint: showHintEl.checked,
      questionsPerSession: questionsEl.value,
      showStage: showStageEl.checked,
      timerMode: getSelectedTimerMode(),
      timerPerQuestionSec: timerPerQEl.value,
      timerSessionMin: timerMinEl.value
    });
    audio?.playSfx("click");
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
      } else {
        updateStatusMsg.textContent = "";
        updateStatusMsg.hidden = true;
      }
    }
  };

  if (hasUpdater && checkUpdateBtn) {
    syncUpdateUi(pwaUpdater.getState());
    pwaUpdater.subscribe(syncUpdateUi);
    checkUpdateBtn.addEventListener("click", () => {
      audio?.playSfx("click");
      if (pwaUpdater.getState().hasUpdate) {
        pwaUpdater.applyUpdate();
      } else {
        pwaUpdater.checkForUpdates({ manual: true });
      }
    });
  }

  return {
    dialog,
    open() {
      store.reload();
      populateForm(store.getSettings());
      if (hasUpdater) syncUpdateUi(pwaUpdater.getState());
      dialog.showModal();
      dialog.scrollTop = 0;
    },
    close() {
      if (dialog.open) dialog.close();
    }
  };
}
