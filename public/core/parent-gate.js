/**
 * Reusable 4-digit Parent PIN setup, verification, and recovery <dialog>.
 * Recovery requires holding a button continuously for 3 seconds followed by
 * solving a randomized 2-digit multiplication challenge.
 */

function isOutsideDialog(event, dialog) {
  const rect = dialog.getBoundingClientRect();
  return (
    event.clientX < rect.left ||
    event.clientX > rect.right ||
    event.clientY < rect.top ||
    event.clientY > rect.bottom
  );
}

function wireLightDismissFallback(dialog) {
  if ("closedBy" in HTMLDialogElement.prototype) return;
  let pressedOutside = false;
  dialog.addEventListener("pointerdown", (e) => {
    pressedOutside = isOutsideDialog(e, dialog);
  });
  dialog.addEventListener("pointerup", (e) => {
    if (pressedOutside && isOutsideDialog(e, dialog)) {
      dialog.close("cancel");
    }
    pressedOutside = false;
  });
}

function buildMarkup() {
  return `
    <div class="oa-dialog-header oa-dialog-header-left-align">
      <h3 id="parentGateTitle" tabindex="-1">🔒 Izin Orang Tua</h3>
      <button type="button" class="oa-gh oa-dialog-close" id="pgCloseBtn" aria-label="Tutup dialog orang tua" title="Tutup">✕</button>
    </div>
    <div class="oa-dialog-body oa-pg-body">
      <p class="oa-pg-reason" id="pgReason"></p>

      <!-- Verify PIN View -->
      <form id="pgVerifyForm" class="oa-pg-form" hidden>
        <div class="oa-pg-field">
          <label for="pgPinInput">Masukkan PIN Orang Tua (4 digit)</label>
          <div class="oa-pg-pin-row">
            <input
              id="pgPinInput"
              name="pin"
              type="password"
              inputmode="numeric"
              pattern="\\d{4}"
              maxlength="4"
              autocomplete="current-password"
              enterkeyhint="done"
              aria-describedby="pgVerifyErr"
              required
            >
            <button type="button" class="oa-gh oa-pg-eye" id="pgVerifyEye" aria-pressed="false" aria-label="Tampilkan PIN">👁️</button>
          </div>
          <p class="oa-pg-err" id="pgVerifyErr" role="alert" hidden></p>
        </div>

        <div class="oa-pg-recovery-box">
          <button type="button" class="oa-gh oa-pg-hold-btn" id="pgHoldResetBtn">
            <span class="oa-pg-hold-fill" id="pgHoldFill" aria-hidden="true"></span>
            <span class="oa-pg-hold-label" id="pgHoldLabel">Lupa PIN? Tahan 3 detik untuk reset</span>
          </button>
        </div>

        <div class="oa-dialog-footer oa-pg-footer">
          <button type="button" class="oa-gh" id="pgVerifyCancelBtn">Batal</button>
          <button type="submit" class="oa-btn">Buka Kunci</button>
        </div>
      </form>

      <!-- Setup / Change PIN View -->
      <form id="pgSetupForm" class="oa-pg-form" hidden>
        <div class="oa-pg-field">
          <label for="pgNewPinInput">Buat PIN Orang Tua Baru (4 angka)</label>
          <div class="oa-pg-pin-row">
            <input
              id="pgNewPinInput"
              name="newPin"
              type="password"
              inputmode="numeric"
              pattern="\\d{4}"
              maxlength="4"
              autocomplete="new-password"
              enterkeyhint="next"
              aria-describedby="pgSetupHelp pgSetupErr"
              required
            >
            <button type="button" class="oa-gh oa-pg-eye" id="pgSetupEye" aria-pressed="false" aria-label="Tampilkan PIN baru">👁️</button>
          </div>
          <span class="setting-help" id="pgSetupHelp">Gunakan 4 angka yang mudah diingat orang tua.</span>
        </div>

        <div class="oa-pg-field">
          <label for="pgConfirmPinInput">Ulangi PIN (4 angka)</label>
          <input
            id="pgConfirmPinInput"
            name="confirmPin"
            type="password"
            inputmode="numeric"
            pattern="\\d{4}"
            maxlength="4"
            autocomplete="new-password"
            enterkeyhint="done"
            aria-describedby="pgSetupErr"
            required
          >
          <p class="oa-pg-err" id="pgSetupErr" role="alert" hidden></p>
        </div>

        <div class="oa-dialog-footer oa-pg-footer">
          <button type="button" class="oa-gh" id="pgSetupCancelBtn">Batal</button>
          <button type="submit" class="oa-btn">Simpan PIN</button>
        </div>
      </form>

      <!-- Forgot PIN Multiplication Challenge View -->
      <form id="pgRecoverForm" class="oa-pg-form" hidden>
        <div class="oa-pg-field">
          <label for="pgMathInput" id="pgMathLabel">Jawab soal orang tua untuk reset PIN:</label>
          <input
            id="pgMathInput"
            name="mathAnswer"
            type="text"
            inputmode="numeric"
            pattern="\\d+"
            autocomplete="off"
            enterkeyhint="done"
            aria-describedby="pgRecoverErr"
            required
          >
          <p class="oa-pg-err" id="pgRecoverErr" role="alert" hidden></p>
        </div>

        <div class="oa-dialog-footer oa-pg-footer">
          <button type="button" class="oa-gh" id="pgRecoverBackBtn">Kembali</button>
          <button type="submit" class="oa-btn">Reset PIN</button>
        </div>
      </form>
    </div>
  `;
}

const mountedControllers = new WeakMap();

export function mountParentGate({ store, audio } = {}) {
  let activeStore = store;
  let activeAudio = audio;
  let dialog = document.getElementById("parentGateDialog");
  if (dialog && mountedControllers.has(dialog)) {
    const existing = mountedControllers.get(dialog);
    existing._updateDeps({ store, audio });
    return existing;
  }
  if (!dialog) {
    dialog = document.createElement("dialog");
    dialog.id = "parentGateDialog";
    dialog.className = "oa-dialog oa-dialog-shell oa-parent-dialog";
    dialog.setAttribute("closedby", "any");
    dialog.setAttribute("aria-labelledby", "parentGateTitle");
    dialog.innerHTML = buildMarkup();
    document.body.appendChild(dialog);
  }

  wireLightDismissFallback(dialog);

  const byId = (id) => dialog.querySelector(`#${id}`);
  const titleEl = byId("parentGateTitle");
  const reasonEl = byId("pgReason");
  const closeBtn = byId("pgCloseBtn");

  const verifyForm = byId("pgVerifyForm");
  const pinInput = byId("pgPinInput");
  const verifyEye = byId("pgVerifyEye");
  const verifyErr = byId("pgVerifyErr");
  const holdResetBtn = byId("pgHoldResetBtn");
  const holdFill = byId("pgHoldFill");
  const holdLabel = byId("pgHoldLabel");
  const verifyCancelBtn = byId("pgVerifyCancelBtn");

  const setupForm = byId("pgSetupForm");
  const newPinInput = byId("pgNewPinInput");
  const confirmPinInput = byId("pgConfirmPinInput");
  const setupEye = byId("pgSetupEye");
  const setupErr = byId("pgSetupErr");
  const setupCancelBtn = byId("pgSetupCancelBtn");

  const recoverForm = byId("pgRecoverForm");
  const mathLabel = byId("pgMathLabel");
  const mathInput = byId("pgMathInput");
  const recoverErr = byId("pgRecoverErr");
  const recoverBackBtn = byId("pgRecoverBackBtn");

  let pendingResolve = null;
  let currentFlow = "verify"; // "verify" | "setup" | "change"
  let mathExpected = 0;
  let holdRaf = null;
  let holdTimer = null;
  let holdStart = 0;
  const HOLD_MS = 3000;

  const stopHold = () => {
    if (holdRaf !== null) {
      cancelAnimationFrame(holdRaf);
      holdRaf = null;
    }
    if (holdTimer !== null) {
      clearTimeout(holdTimer);
      holdTimer = null;
    }
    holdStart = 0;
    holdFill.style.width = "0%";
    holdLabel.textContent = "Lupa PIN? Tahan 3 detik untuk reset";
  };

  const setError = (el, msg) => {
    if (!el) return;
    if (msg) {
      el.textContent = msg;
      el.hidden = false;
    } else {
      el.textContent = "";
      el.hidden = true;
    }
  };

  const showView = (view) => {
    stopHold();
    verifyForm.hidden = view !== "verify";
    setupForm.hidden = view !== "setup";
    recoverForm.hidden = view !== "recover";
    setError(verifyErr, "");
    setError(setupErr, "");
    setError(recoverErr, "");

    if (view === "verify") {
      titleEl.textContent = "🔒 Verifikasi PIN Orang Tua";
      pinInput.value = "";
      pinInput.type = "password";
      verifyEye.setAttribute("aria-pressed", "false");
      requestAnimationFrame(() => pinInput.focus());
    } else if (view === "setup") {
      titleEl.textContent = currentFlow === "change" ? "🔑 Ubah PIN Orang Tua" : "🔑 Buat PIN Orang Tua";
      newPinInput.value = "";
      confirmPinInput.value = "";
      newPinInput.type = "password";
      confirmPinInput.type = "password";
      setupEye.setAttribute("aria-pressed", "false");
      requestAnimationFrame(() => newPinInput.focus());
    } else if (view === "recover") {
      titleEl.textContent = "🧮 Reset PIN Orang Tua";
      const a = 12 + Math.floor(Math.random() * 8);
      const b = 6 + Math.floor(Math.random() * 4);
      mathExpected = a * b;
      mathLabel.textContent = `Berapa hasil dari ${a} × ${b}?`;
      mathInput.value = "";
      requestAnimationFrame(() => mathInput.focus());
    }
  };

  const finish = (ok) => {
    stopHold();
    const resolve = pendingResolve;
    pendingResolve = null;
    if (dialog.open) {
      dialog.returnValue = ok ? "ok" : "cancel";
      dialog.close(ok ? "ok" : "cancel");
    }
    if (resolve) resolve(Boolean(ok));
  };

  dialog.addEventListener("close", () => {
    stopHold();
    const ok = dialog.returnValue === "ok";
    dialog.returnValue = "";
    const resolve = pendingResolve;
    pendingResolve = null;
    if (resolve) resolve(ok);
  });

  closeBtn.addEventListener("click", () => {
    activeAudio?.playSfx?.("click");
    finish(false);
  });
  verifyCancelBtn.addEventListener("click", () => {
    activeAudio?.playSfx?.("click");
    finish(false);
  });
  setupCancelBtn.addEventListener("click", () => {
    activeAudio?.playSfx?.("click");
    finish(false);
  });
  recoverBackBtn.addEventListener("click", () => {
    activeAudio?.playSfx?.("click");
    showView("verify");
  });

  verifyEye.addEventListener("click", () => {
    const show = pinInput.type === "password";
    pinInput.type = show ? "text" : "password";
    verifyEye.setAttribute("aria-pressed", String(show));
  });

  setupEye.addEventListener("click", () => {
    const show = newPinInput.type === "password";
    newPinInput.type = show ? "text" : "password";
    confirmPinInput.type = show ? "text" : "password";
    setupEye.setAttribute("aria-pressed", String(show));
  });

  [pinInput, newPinInput, confirmPinInput, mathInput].forEach((inp) => {
    inp.addEventListener("input", () => {
      inp.value = inp.value.replace(/\D+/g, "");
      setError(verifyErr, "");
      setError(setupErr, "");
      setError(recoverErr, "");
    });
  });

  const startHold = (e) => {
    if (e.type === "pointerdown" && e.button !== 0) return;
    if (e.type === "keydown" && e.key !== " " && e.key !== "Enter") return;
    if (e.type === "keydown") e.preventDefault();
    if (holdRaf !== null || holdTimer !== null) return;
    if (e.type === "pointerdown" && typeof holdResetBtn.setPointerCapture === "function") {
      try {
        holdResetBtn.setPointerCapture(e.pointerId);
      } catch {
        // Ignore
      }
    }
    holdStart = performance.now();
    const completeHold = () => {
      if (holdRaf !== null) {
        cancelAnimationFrame(holdRaf);
        holdRaf = null;
      }
      if (holdTimer !== null) {
        clearTimeout(holdTimer);
        holdTimer = null;
      }
      activeAudio?.playSfx?.("click");
      showView("recover");
    };
    holdTimer = setTimeout(completeHold, HOLD_MS);
    const tick = (now) => {
      const elapsed = now - holdStart;
      const pct = Math.min(100, Math.round((elapsed / HOLD_MS) * 100));
      holdFill.style.width = `${pct}%`;
      const rem = Math.max(0, Math.ceil((HOLD_MS - elapsed) / 1000));
      holdLabel.textContent = elapsed >= HOLD_MS ? "Terbuka!" : `Tahan terus... (${rem} dtk)`;
      if (elapsed >= HOLD_MS) {
        completeHold();
        return;
      }
      holdRaf = requestAnimationFrame(tick);
    };
    holdRaf = requestAnimationFrame(tick);
  };

  holdResetBtn.addEventListener("pointerdown", startHold);
  holdResetBtn.addEventListener("pointerup", stopHold);
  holdResetBtn.addEventListener("pointercancel", stopHold);
  holdResetBtn.addEventListener("contextmenu", (e) => e.preventDefault());
  holdResetBtn.addEventListener("keydown", startHold);
  holdResetBtn.addEventListener("keyup", stopHold);

  verifyForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const val = pinInput.value.trim();
    if (!/^\d{4}$/.test(val)) {
      setError(verifyErr, "PIN harus terdiri dari 4 angka.");
      pinInput.focus();
      return;
    }
    const ok = await activeStore.verifyParentPin(val);
    if (!ok) {
      activeAudio?.playSfx?.("no");
      setError(verifyErr, "PIN salah. Coba lagi atau tahan tombol Lupa PIN.");
      pinInput.select();
      return;
    }
    activeAudio?.playSfx?.("click");
    if (currentFlow === "change") {
      showView("setup");
      return;
    }
    finish(true);
  });

  setupForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const p1 = newPinInput.value.trim();
    const p2 = confirmPinInput.value.trim();
    if (!/^\d{4}$/.test(p1)) {
      setError(setupErr, "PIN harus tepat 4 angka.");
      newPinInput.focus();
      return;
    }
    if (p1 !== p2) {
      setError(setupErr, "Konfirmasi PIN tidak cocok.");
      confirmPinInput.focus();
      return;
    }
    await activeStore.setParentPin(p1);
    activeAudio?.playSfx?.("win");
    finish(true);
  });

  recoverForm.addEventListener("submit", (e) => {
    e.preventDefault();
    const ans = Number.parseInt(mathInput.value.trim(), 10);
    if (ans !== mathExpected) {
      activeAudio?.playSfx?.("no");
      setError(recoverErr, "Jawaban belum tepat. Coba hitung lagi.");
      mathInput.select();
      return;
    }
    activeStore.clearParentPin();
    activeAudio?.playSfx?.("click");
    currentFlow = "setup";
    reasonEl.textContent = "PIN lama direset. Silakan buat PIN Orang Tua baru (4 angka).";
    showView("setup");
  });

  const controller = {
    dialog,
    _updateDeps({ store: nextStore, audio: nextAudio } = {}) {
      if (nextStore) activeStore = nextStore;
      if (nextAudio) activeAudio = nextAudio;
    },
    ensureVerified({ reason = "Masukkan PIN Orang Tua untuk melanjutkan." } = {}) {
      if (pendingResolve) {
        const stale = pendingResolve;
        pendingResolve = null;
        stale(false);
      }
      activeStore.reload();
      reasonEl.textContent = reason;
      currentFlow = activeStore.hasParentPin() ? "verify" : "setup";
      if (!activeStore.hasParentPin()) {
        reasonEl.textContent =
          "Belum ada PIN Orang Tua. Buat PIN 4 angka untuk melindungi pengaturan kuota & hadiah.";
      }
      showView(currentFlow === "verify" ? "verify" : "setup");
      dialog.returnValue = "";
      if (!dialog.open) dialog.showModal();
      return new Promise((resolve) => {
        pendingResolve = resolve;
      });
    },
    openSetupOrChange({ reason = "Atur atau ubah PIN Orang Tua (4 angka)." } = {}) {
      if (pendingResolve) {
        const stale = pendingResolve;
        pendingResolve = null;
        stale(false);
      }
      activeStore.reload();
      reasonEl.textContent = reason;
      currentFlow = activeStore.hasParentPin() ? "change" : "setup";
      showView(currentFlow === "change" ? "verify" : "setup");
      dialog.returnValue = "";
      if (!dialog.open) dialog.showModal();
      return new Promise((resolve) => {
        pendingResolve = resolve;
      });
    },
    close() {
      finish(false);
    }
  };
  mountedControllers.set(dialog, controller);
  return controller;
}
