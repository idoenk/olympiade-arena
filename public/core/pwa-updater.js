/**
 * Shared offline-first PWA update detector and accessible persistent toast UI.
 * Works identically from public/index.html ("./") and public/games/<slug>/ ("../../").
 */

import { detectBasePath } from "./data-loader.js";

const TOAST_ID = "oaUpdateToast";
const RELOAD_FALLBACK_MS = 3000;

/**
 * Initialize Service Worker registration, background update detection, and
 * non-blocking persistent update toast across Hub and game pages.
 * @param {object} [options]
 * @param {string} [options.basePath]
 * @param {number} [options.minCheckIntervalMs]
 * @param {(state: { status: string, message: string, hasUpdate: boolean }) => void} [options.onStateChange]
 */
export function initPwaUpdater({
  basePath = detectBasePath(),
  minCheckIntervalMs = 60_000,
  onStateChange
} = {}) {
  const listeners = new Set();
  if (typeof onStateChange === "function") {
    listeners.add(onStateChange);
  }

  let state = {
    status: "serviceWorker" in navigator ? "idle" : "unsupported",
    message:
      "serviceWorker" in navigator
        ? ""
        : "Browser ini tidak mendukung pembaruan otomatis PWA.",
    hasUpdate: false
  };

  let registration = null;
  let waitingWorker = null;
  let dismissedWorker = null;
  let pendingToast = false;
  let toastVisible = false;
  let refreshing = false;
  let lastCheckAt = 0;
  let priorFocusedEl = null;

  const supportsPopover =
    typeof HTMLElement !== "undefined" &&
    Object.hasOwn(HTMLElement.prototype, "popover");

  let toastRegion = null;
  let liveRegion = null;
  let toastEl = null;
  let reloadBtn = null;
  let dismissBtn = null;

  function emitState(patch) {
    state = { ...state, ...patch };
    listeners.forEach((fn) => {
      try {
        fn(state);
      } catch {
        // Ignore subscriber errors so updater lifecycle continues cleanly
      }
    });
  }

  function announce(text) {
    if (typeof document.ariaNotify === "function") {
      try {
        document.ariaNotify(text);
        return;
      } catch {
        // Fall through to live region
      }
    }
    if (!liveRegion) return;
    liveRegion.textContent = "";
    requestAnimationFrame(() => {
      if (liveRegion) liveRegion.textContent = text;
    });
  }

  function restoreFocusIfNeeded() {
    if (!toastEl || !toastEl.contains(document.activeElement)) return;
    if (
      priorFocusedEl &&
      priorFocusedEl.isConnected &&
      typeof priorFocusedEl.focus === "function"
    ) {
      priorFocusedEl.focus({ preventScroll: true });
    }
    priorFocusedEl = null;
  }

  function ensureToastDom() {
    if (toastEl) return;

    toastRegion = document.createElement("div");
    toastRegion.className = "oa-toast-region";
    toastRegion.setAttribute("role", "region");
    toastRegion.setAttribute("aria-label", "Notifikasi pembaruan aplikasi");

    const srLabel = document.createElement("p");
    srLabel.className = "visually-hidden";
    srLabel.textContent = "Pengumuman pembaruan aplikasi";

    liveRegion = document.createElement("div");
    liveRegion.className = "visually-hidden";
    liveRegion.setAttribute("aria-live", "polite");
    liveRegion.setAttribute("aria-atomic", "true");

    toastEl = document.createElement("div");
    toastEl.id = TOAST_ID;
    toastEl.className = "oa-update-toast";
    if (supportsPopover) {
      toastEl.setAttribute("popover", "manual");
    } else {
      toastEl.classList.add("oa-toast-fallback");
    }

    toastEl.innerHTML = `
      <div class="oa-toast-copy">
        <span class="oa-toast-icon" aria-hidden="true">✨</span>
        <span class="oa-toast-text">Versi atau soal baru tersedia!</span>
      </div>
      <div class="oa-toast-actions">
        <button type="button" class="oa-btn oa-toast-reload">Muat Ulang</button>
        <button type="button" class="oa-gh oa-toast-dismiss" aria-label="Tutup notifikasi pembaruan">Nanti</button>
      </div>
    `;

    reloadBtn = toastEl.querySelector(".oa-toast-reload");
    dismissBtn = toastEl.querySelector(".oa-toast-dismiss");

    if (supportsPopover) {
      dismissBtn.setAttribute("popovertarget", TOAST_ID);
      dismissBtn.setAttribute("popovertargetaction", "hide");
      toastEl.addEventListener("toggle", (e) => {
        if (e.newState === "closed") {
          toastVisible = false;
          dismissedWorker = waitingWorker;
          restoreFocusIfNeeded();
        }
      });
    } else {
      dismissBtn.addEventListener("click", () => {
        dismissToast();
      });
    }

    toastEl.addEventListener("focusin", () => {
      // Captured on pointerdown/keydown below when focus moves into toast
    });

    reloadBtn.addEventListener("click", () => {
      applyUpdate();
    });

    toastRegion.append(srLabel, liveRegion, toastEl);
    document.body.appendChild(toastRegion);
  }

  function hasOpenModalDialog() {
    return Boolean(document.querySelector("dialog[open]"));
  }

  function deferToastUntilDialogCloses() {
    pendingToast = true;
    const openDialogs = document.querySelectorAll("dialog[open]");
    openDialogs.forEach((dlg) => {
      dlg.addEventListener(
        "close",
        () => {
          if (pendingToast && waitingWorker && waitingWorker !== dismissedWorker) {
            showToast();
          }
        },
        { once: true }
      );
    });
  }

  function showToast() {
    if (!waitingWorker) return;
    ensureToastDom();

    if (hasOpenModalDialog()) {
      deferToastUntilDialogCloses();
      return;
    }

    pendingToast = false;
    if (toastVisible) return;

    if (document.activeElement && !toastEl.contains(document.activeElement)) {
      priorFocusedEl = document.activeElement;
    }

    if (supportsPopover) {
      try {
        toastEl.showPopover();
      } catch {
        toastEl.classList.add("is-open");
      }
    } else {
      toastEl.classList.add("is-open");
    }

    toastVisible = true;
    announce("Versi atau soal baru tersedia. Aksi tersedia.");
  }

  function dismissToast() {
    pendingToast = false;
    dismissedWorker = waitingWorker;
    if (!toastEl || !toastVisible) return;

    restoreFocusIfNeeded();
    if (supportsPopover) {
      try {
        toastEl.hidePopover();
      } catch {
        toastEl.classList.remove("is-open");
      }
    } else {
      toastEl.classList.remove("is-open");
    }
    toastVisible = false;
  }

  function markUpdateReady(worker) {
    if (!worker || !navigator.serviceWorker.controller) return;
    waitingWorker = worker;
    emitState({
      status: "update-ready",
      message: "Pembaruan siap diterapkan.",
      hasUpdate: true
    });
    if (waitingWorker !== dismissedWorker) {
      showToast();
    }
  }

  function trackInstallingWorker(worker) {
    if (!worker) return;
    worker.addEventListener("statechange", () => {
      if (worker.state === "installed" && navigator.serviceWorker.controller) {
        markUpdateReady(worker);
      }
    });
  }

  function applyUpdate() {
    if (!waitingWorker) return false;
    if (reloadBtn) {
      reloadBtn.disabled = true;
      reloadBtn.textContent = "Memuat ulang…";
    }
    emitState({
      status: "checking",
      message: "Menerapkan pembaruan…",
      hasUpdate: true
    });
    waitingWorker.postMessage({ type: "SKIP_WAITING" });

    // Safety fallback if controllerchange does not fire promptly
    window.setTimeout(() => {
      if (!refreshing) {
        refreshing = true;
        window.location.reload();
      }
    }, RELOAD_FALLBACK_MS);
    return true;
  }

  function waitForWorkerSettlement(worker) {
    return new Promise((resolve) => {
      if (!worker || worker.state === "installed" || worker.state === "redundant") {
        resolve(worker ? worker.state : "none");
        return;
      }
      const onChange = () => {
        if (worker.state === "installed" || worker.state === "redundant" || worker.state === "activated") {
          worker.removeEventListener("statechange", onChange);
          resolve(worker.state);
        }
      };
      worker.addEventListener("statechange", onChange);
    });
  }

  async function checkForUpdates({ manual = false } = {}) {
    if (!("serviceWorker" in navigator)) {
      return state;
    }

    if (waitingWorker) {
      markUpdateReady(waitingWorker);
      return state;
    }

    if (!navigator.onLine) {
      if (manual) {
        emitState({
          status: "offline",
          message: "Sedang offline. Sambungkan internet untuk memeriksa pembaruan.",
          hasUpdate: false
        });
      }
      return state;
    }

    const now = Date.now();
    if (!manual && now - lastCheckAt < minCheckIntervalMs) {
      return state;
    }

    if (!registration) {
      try {
        registration = (await navigator.serviceWorker.getRegistration(basePath)) || null;
      } catch {
        registration = null;
      }
      if (!registration) return state;
    }

    lastCheckAt = now;
    if (manual) {
      emitState({
        status: "checking",
        message: "Memeriksa pembaruan…",
        hasUpdate: false
      });
    }

    try {
      await registration.update();

      if (registration.waiting && navigator.serviceWorker.controller) {
        markUpdateReady(registration.waiting);
        return state;
      }

      if (registration.installing) {
        if (manual) {
          emitState({
            status: "checking",
            message: "Mengunduh pembaruan…",
            hasUpdate: false
          });
        }
        const settledState = await waitForWorkerSettlement(registration.installing);
        if (settledState === "installed" && registration.waiting && navigator.serviceWorker.controller) {
          markUpdateReady(registration.waiting);
          return state;
        }
      }

      if (manual) {
        emitState({
          status: "up-to-date",
          message: "Aplikasi sudah versi terbaru.",
          hasUpdate: false
        });
      }
    } catch {
      if (manual) {
        emitState({
          status: "offline",
          message: "Gagal memeriksa pembaruan. Coba lagi saat online.",
          hasUpdate: false
        });
      }
    }
    return state;
  }

  function wireServiceWorker() {
    if (!("serviceWorker" in navigator)) return;

    navigator.serviceWorker.addEventListener("controllerchange", () => {
      if (refreshing) return;
      refreshing = true;
      window.location.reload();
    });

    navigator.serviceWorker
      .register(`${basePath}sw.js`, { scope: basePath, updateViaCache: "none" })
      .then((reg) => {
        registration = reg;
        lastCheckAt = Date.now();

        if (reg.waiting && navigator.serviceWorker.controller) {
          markUpdateReady(reg.waiting);
        }

        if (reg.installing) {
          trackInstallingWorker(reg.installing);
        }

        reg.addEventListener("updatefound", () => {
          trackInstallingWorker(reg.installing);
        });
      })
      .catch(() => {
        // Ignore SW registration failure (e.g. insecure origin or restricted mode)
      });

    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "visible") {
        checkForUpdates({ manual: false });
      }
    });

    window.addEventListener("pageshow", (event) => {
      if (event.persisted) {
        checkForUpdates({ manual: false });
      }
    });

    window.addEventListener("focus", () => {
      checkForUpdates({ manual: false });
    });

    window.addEventListener("online", () => {
      checkForUpdates({ manual: false });
    });
  }

  wireServiceWorker();

  return {
    getState: () => ({ ...state }),
    subscribe(fn) {
      if (typeof fn !== "function") return () => {};
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    checkForUpdates,
    applyUpdate,
    showToast,
    dismissToast
  };
}

