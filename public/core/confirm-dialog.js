/**
 * Reusable Confirmation <dialog> component shared across Olympiad Arena.
 * Focuses the safe Cancel button by default, supports native light-dismiss
 * with a pointer fallback, and resets dialog.returnValue on close.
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

function buildDialogMarkup() {
  return `
    <form method="dialog" class="oa-confirm-form">
      <div class="oa-dialog-header">
        <h3 id="confirmTitle" tabindex="-1">Konfirmasi</h3>
        <button type="submit" value="cancel" class="oa-gh oa-dialog-close" aria-label="Tutup konfirmasi" title="Tutup">✕</button>
      </div>
      <div class="oa-dialog-body oa-confirm-body">
        <p id="confirmMessage" class="oa-confirm-msg"></p>
        <p id="confirmDetail" class="oa-confirm-detail" hidden></p>
      </div>
      <div class="oa-dialog-footer">
        <div class="oa-dialog-footer-end">
          <button type="submit" value="cancel" class="oa-gh" id="confirmCancelBtn" autofocus>Batal</button>
          <button type="submit" value="confirm" class="oa-btn oa-btn-danger" id="confirmOkBtn">Hapus</button>
        </div>
      </div>
    </form>
  `;
}

/**
 * Mounts (or reuses) the shared Confirmation <dialog> in document.body.
 * @param {object} [options]
 * @param {{ playSfx?: (name: string) => void }} [options.audio]
 */
export function mountConfirmDialog({ audio } = {}) {
  let dialog = document.getElementById("confirmDialog");
  if (!dialog) {
    dialog = document.createElement("dialog");
    dialog.id = "confirmDialog";
    dialog.className = "oa-dialog oa-dialog-shell oa-confirm-dialog";
    dialog.setAttribute("closedby", "any");
    dialog.setAttribute("aria-labelledby", "confirmTitle");
    dialog.setAttribute("aria-describedby", "confirmMessage");
    dialog.innerHTML = buildDialogMarkup();
    document.body.appendChild(dialog);
  }

  const titleEl = dialog.querySelector("#confirmTitle");
  const messageEl = dialog.querySelector("#confirmMessage");
  const detailEl = dialog.querySelector("#confirmDetail");
  const cancelBtn = dialog.querySelector("#confirmCancelBtn");
  const okBtn = dialog.querySelector("#confirmOkBtn");

  wireLightDismissFallback(dialog);

  let pendingResolve = null;

  dialog.addEventListener("close", () => {
    const confirmed = dialog.returnValue === "confirm";
    dialog.returnValue = "";
    const resolve = pendingResolve;
    pendingResolve = null;
    if (resolve) resolve(confirmed);
  });

  okBtn.addEventListener("click", () => {
    audio?.playSfx?.("click");
  });

  cancelBtn.addEventListener("click", () => {
    audio?.playSfx?.("click");
  });

  return {
    dialog,
    /**
     * Opens the confirmation modal and resolves to true only when confirmed.
     * @param {object} [opts]
     * @param {string} [opts.title]
     * @param {string} [opts.message]
     * @param {string} [opts.detail]
     * @param {string} [opts.confirmLabel]
     * @param {string} [opts.cancelLabel]
     * @param {"danger" | "primary"} [opts.tone]
     * @returns {Promise<boolean>}
     */
    confirm({
      title = "Konfirmasi",
      message = "Apakah kamu yakin ingin melanjutkan?",
      detail = "",
      confirmLabel = "Hapus",
      cancelLabel = "Batal",
      tone = "danger"
    } = {}) {
      if (pendingResolve) {
        const staleResolve = pendingResolve;
        pendingResolve = null;
        staleResolve(false);
      }

      titleEl.textContent = title;
      messageEl.textContent = message;
      if (detail) {
        detailEl.textContent = detail;
        detailEl.hidden = false;
      } else {
        detailEl.textContent = "";
        detailEl.hidden = true;
      }

      cancelBtn.textContent = cancelLabel;
      okBtn.textContent = confirmLabel;
      okBtn.classList.toggle("oa-btn-danger", tone === "danger");

      dialog.returnValue = "";
      if (!dialog.open) {
        dialog.showModal();
      }
      cancelBtn.focus();

      return new Promise((resolve) => {
        pendingResolve = resolve;
      });
    },
    close() {
      if (dialog.open) dialog.close("cancel");
    }
  };
}

