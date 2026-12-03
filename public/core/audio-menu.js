/**
 * Reusable unified audio settings popover shared across the Hub,
 * subject Map screens, and in-game toolbars.
 * Uses native Popover API + CSS Anchor Positioning with offline-safe fallbacks.
 */

import { SPEED_PRESETS } from "./audio-engine.js";

const POPOVER_ID = "oaAudioPopover";

function getPresetByIdx(speedIdx) {
  const parsed = Number.parseInt(speedIdx, 10);
  const safeIdx = Number.isFinite(parsed) && parsed >= 0 ? parsed % SPEED_PRESETS.length : 0;
  return SPEED_PRESETS[safeIdx];
}

function buildPopoverMarkup() {
  const rows = SPEED_PRESETS.map(
    (preset) => `
      <div class="oa-audio-speed-row" data-speed-row="${preset.idx}">
        <label class="oa-audio-option">
          <input type="radio" name="oaPopoverSpeed" value="${preset.idx}" class="oa-audio-radio">
          <span class="oa-audio-option-name">${preset.name}</span>
          <span class="oa-audio-option-mult">${preset.shortLabel}</span>
        </label>
        <button
          type="button"
          class="oa-audio-test-btn"
          data-speed-test="${preset.idx}"
          aria-pressed="false"
          aria-label="Tes suara ${preset.name}"
          title="Tes suara ${preset.name}"
        >
          <span class="oa-audio-test-label">Tes</span>
        </button>
      </div>`
  ).join("");

  return `
    <div class="oa-audio-head">
      <h4 id="oaAudioPopoverTitle" class="oa-audio-title">Pengaturan Suara</h4>
    </div>
    <div class="oa-audio-sound-row">
      <label class="oa-audio-sound-label" for="oaPopoverSoundSwitch">
        <span class="oa-audio-sound-icon" id="oaPopoverSoundIcon" aria-hidden="true">🔊</span>
        <span>Suara</span>
      </label>
      <input
        id="oaPopoverSoundSwitch"
        type="checkbox"
        switch
        role="switch"
        class="oa-switch"
        aria-label="Suara aplikasi"
      >
    </div>
    <div class="oa-audio-divider" role="separator"></div>
    <div class="oa-audio-section-label" id="oaPopoverSpeedLabel">Kecepatan suara</div>
    <div class="oa-audio-speed-list" id="oaPopoverSpeedList" role="radiogroup" aria-labelledby="oaPopoverSpeedLabel">
      ${rows}
    </div>
  `;
}

/**
 * Mounts (or reuses) the shared audio dropdown popover and wires one or more toolbar triggers.
 * @param {object} options
 * @param {import("./progress-store.js").ProgressStore} options.store
 * @param {import("./audio-engine.js").AudioEngine} options.audio
 * @param {Array<HTMLButtonElement | null | undefined>} [options.triggers]
 * @param {string} [options.lang]
 * @param {(settings: object) => void} [options.onChange]
 */
export function mountAudioMenu({ store, audio, triggers = [], lang = "id-ID", onChange } = {}) {
  if (!("switch" in HTMLInputElement.prototype)) {
    document.documentElement.classList.add("no-native-switch");
  }

  const supportsPopover = Object.hasOwn(HTMLElement.prototype, "popover");
  const supportsAnchor =
    typeof CSS !== "undefined" &&
    typeof CSS.supports === "function" &&
    CSS.supports("position-area: block-end");

  const validTriggers = triggers.filter((el) => el instanceof HTMLElement);
  let activeTrigger = validTriggers[0] || null;

  let popover = document.getElementById(POPOVER_ID);
  if (!popover) {
    popover = document.createElement("div");
    popover.id = POPOVER_ID;
    popover.className = "oa-audio-popover";
    popover.setAttribute("aria-labelledby", "oaAudioPopoverTitle");
    if (supportsPopover) {
      popover.setAttribute("popover", "auto");
    } else {
      popover.classList.add("oa-popover-fallback");
      popover.hidden = true;
    }
    popover.innerHTML = buildPopoverMarkup();
    document.body.appendChild(popover);
  }

  const soundSwitch = popover.querySelector("#oaPopoverSoundSwitch");
  const soundIcon = popover.querySelector("#oaPopoverSoundIcon");
  const speedList = popover.querySelector("#oaPopoverSpeedList");
  const speedRadios = Array.from(popover.querySelectorAll('input[name="oaPopoverSpeed"]'));
  const testButtons = Array.from(popover.querySelectorAll("[data-speed-test]"));

  const isPopoverOpen = () => {
    if (supportsPopover) return popover.matches(":popover-open");
    return popover.classList.contains("is-open");
  };

  const stopPopoverPreview = () => {
    const state = audio?.getSpeechState?.();
    if (state?.speaking && typeof state.source === "string" && state.source.startsWith("popover-test:")) {
      audio.stopSpeech();
    }
  };

  const positionPopoverFallback = () => {
    if (supportsAnchor || !activeTrigger || !isPopoverOpen()) return;
    popover.classList.add("is-js-positioned");
    const rect = activeTrigger.getBoundingClientRect();
    const popRect = popover.getBoundingClientRect();
    const margin = 12;
    const gap = 8;

    let top = rect.bottom + gap;
    if (top + popRect.height > window.innerHeight - margin && rect.top - popRect.height - gap >= margin) {
      top = rect.top - popRect.height - gap;
    }
    top = Math.max(margin, Math.min(top, window.innerHeight - popRect.height - margin));

    let left = rect.right - popRect.width;
    left = Math.max(margin, Math.min(left, window.innerWidth - popRect.width - margin));

    popover.style.top = `${Math.round(top)}px`;
    popover.style.left = `${Math.round(left)}px`;
  };

  const syncSpeakingButtons = (speechState = audio?.getSpeechState?.()) => {
    const activeSource = speechState?.speaking ? speechState.source : null;
    testButtons.forEach((btn) => {
      const idx = btn.dataset.speedTest;
      const speakingThis = activeSource === `popover-test:${idx}`;
      btn.classList.toggle("is-speaking", speakingThis);
      btn.setAttribute("aria-pressed", String(speakingThis));
      const labelEl = btn.querySelector(".oa-audio-test-label");
      if (labelEl) labelEl.textContent = speakingThis ? "Stop" : "Tes";
    });
  };

  const syncTriggerExpanded = () => {
    const open = isPopoverOpen();
    validTriggers.forEach((trigger) => {
      trigger.setAttribute("aria-expanded", String(open && trigger === activeTrigger));
    });
  };

  const syncTriggers = () => {
    const settings = store.getSettings();
    const muted = Boolean(settings.mute);
    const preset = getPresetByIdx(settings.speedIdx);

    validTriggers.forEach((trigger) => {
      trigger.classList.add("oa-audio-trigger");
      trigger.classList.toggle("is-muted", muted);
      trigger.textContent = muted ? "🔇" : `🔊 ${preset.shortLabel}`;
      const label = muted
        ? "Pengaturan suara: Mati"
        : `Pengaturan suara: Aktif, ${preset.name} (${preset.shortLabel})`;
      trigger.setAttribute("aria-label", label);
      trigger.title = label;
    });
  };

  const syncPopoverControls = () => {
    const settings = store.getSettings();
    const muted = Boolean(settings.mute);
    const preset = getPresetByIdx(settings.speedIdx);

    soundSwitch.checked = !muted;
    soundIcon.textContent = muted ? "🔇" : "🔊";
    speedList.classList.toggle("is-muted", muted);

    speedRadios.forEach((radio) => {
      const matched = Number.parseInt(radio.value, 10) === preset.idx;
      radio.checked = matched;
      radio.closest("[data-speed-row]")?.classList.toggle("active", matched);
    });

    testButtons.forEach((btn) => {
      btn.disabled = muted;
    });

    syncSpeakingButtons();
  };

  const sync = () => {
    syncTriggers();
    syncPopoverControls();
    syncTriggerExpanded();
  };

  const closeFallback = () => {
    if (supportsPopover || !popover.classList.contains("is-open")) return;
    popover.classList.remove("is-open");
    popover.hidden = true;
    stopPopoverPreview();
    syncTriggerExpanded();
  };

  const openFallback = (trigger) => {
    if (supportsPopover) return;
    activeTrigger = trigger;
    store.reload();
    sync();
    popover.hidden = false;
    popover.classList.add("is-open");
    syncTriggerExpanded();
    requestAnimationFrame(positionPopoverFallback);
  };

  validTriggers.forEach((trigger) => {
    trigger.removeAttribute("aria-haspopup");
    trigger.setAttribute("aria-controls", POPOVER_ID);
    trigger.setAttribute("aria-expanded", "false");

    if (supportsPopover) {
      trigger.setAttribute("popovertarget", POPOVER_ID);
      trigger.setAttribute("popovertargetaction", "toggle");
      trigger.addEventListener("pointerdown", () => {
        activeTrigger = trigger;
      });
      trigger.addEventListener("click", () => {
        activeTrigger = trigger;
      });
    } else {
      trigger.addEventListener("click", (e) => {
        e.stopPropagation();
        if (isPopoverOpen() && activeTrigger === trigger) {
          closeFallback();
        } else {
          openFallback(trigger);
        }
      });
    }
  });

  if (supportsPopover) {
    popover.addEventListener("beforetoggle", (e) => {
      if (e.source instanceof HTMLElement) {
        activeTrigger = e.source;
      }
      if (e.newState === "open") {
        store.reload();
        syncTriggers();
        syncPopoverControls();
      }
    });

    popover.addEventListener("toggle", (e) => {
      if (e.newState === "open") {
        if (!supportsAnchor) {
          requestAnimationFrame(positionPopoverFallback);
        }
      } else {
        stopPopoverPreview();
      }
      syncTriggerExpanded();
    });
  } else {
    document.addEventListener("click", (e) => {
      if (!isPopoverOpen()) return;
      if (popover.contains(e.target)) return;
      if (validTriggers.some((t) => t.contains(e.target))) return;
      closeFallback();
    });

    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && isPopoverOpen()) {
        closeFallback();
        activeTrigger?.focus();
      }
    });
  }

  if (!supportsAnchor) {
    let rafId = 0;
    const reposition = () => {
      if (!isPopoverOpen() || rafId) return;
      rafId = requestAnimationFrame(() => {
        rafId = 0;
        if (isPopoverOpen()) positionPopoverFallback();
      });
    };
    window.addEventListener("resize", reposition, { passive: true });
    window.addEventListener("scroll", reposition, { passive: true, capture: true });
  }

  soundSwitch.addEventListener("change", () => {
    const nextMute = !soundSwitch.checked;
    const updated = store.updateSettings({ mute: nextMute });
    if (nextMute) {
      audio?.stopSpeech();
    } else {
      audio?.playSfx("click");
    }
    sync();
    onChange?.(updated);
  });

  speedRadios.forEach((radio) => {
    radio.addEventListener("change", () => {
      if (!radio.checked) return;
      const nextIdx = Number.parseInt(radio.value, 10);
      const updated = store.updateSettings({ speedIdx: nextIdx });
      audio?.syncPlaybackRate?.();
      audio?.playSfx("click");
      sync();
      onChange?.(updated);
    });
  });

  testButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      if (btn.disabled) return;
      const idx = Number.parseInt(btn.dataset.speedTest, 10);
      audio?.previewSpeed(idx, {
        lang,
        source: `popover-test:${idx}`
      });
    });
  });

  audio?.onSpeechStateChange?.(syncSpeakingButtons);
  sync();

  return {
    popover,
    sync,
    close() {
      if (supportsPopover) {
        if (isPopoverOpen()) popover.hidePopover();
      } else {
        closeFallback();
      }
    }
  };
}

