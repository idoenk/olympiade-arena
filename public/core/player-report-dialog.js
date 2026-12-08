/**
 * Reusable, caller-aware Player Report <dialog> component.
 * Displays stored player stats, mastery accuracy, per-subject progress,
 * recent activity highlights, per-pack session backlogs, and lazy-loaded
 * per-question mistake diagnostics. Supports optional `returnTo` referrer
 * hand-off so closing the report can automatically reopen the calling dialog.
 */

import { detectBasePath, loadShard } from "./data-loader.js";
import { sanitizeRichHtmlToFragment } from "./quiz-engine.js";
import { mountConfirmDialog } from "./confirm-dialog.js";

const SUBJECT_META = {
  math: { label: "Matematika", icon: "🚀" },
  science: { label: "Sains", icon: "🧪" },
  english: { label: "Bahasa Inggris", icon: "🏝️" },
  other: { label: "Lainnya", icon: "📘" }
};

const GRADE_LABELS = {
  tk: "TK",
  "sd-1": "SD 1",
  "sd-1-2": "SD 1–2"
};

const INITIAL_RECENT_LIMIT = 5;
const DETAILS_OPEN_SCROLL_DELAY_MS = 260;

function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function formatDateTime(timestamp) {
  const num = Number(timestamp);
  if (!Number.isFinite(num) || num <= 0) return "-";
  try {
    return new Intl.DateTimeFormat("id-ID", {
      day: "numeric",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit"
    }).format(new Date(num));
  } catch {
    return new Date(num).toLocaleDateString("id-ID");
  }
}

function formatCompactDateTime(timestamp) {
  const num = Number(timestamp);
  if (!Number.isFinite(num) || num <= 0) return "-";
  try {
    return new Intl.DateTimeFormat("id-ID", {
      day: "numeric",
      month: "short",
      hour: "2-digit",
      minute: "2-digit"
    }).format(new Date(num));
  } catch {
    return formatDateTime(num);
  }
}

function formatShortDate(timestamp) {
  const num = Number(timestamp);
  if (!Number.isFinite(num) || num <= 0) return "-";
  try {
    return new Intl.DateTimeFormat("id-ID", {
      day: "numeric",
      month: "short",
      year: "numeric"
    }).format(new Date(num));
  } catch {
    return new Date(num).toLocaleDateString("id-ID");
  }
}

function formatNumber(value) {
  const num = Number(value) || 0;
  try {
    return new Intl.NumberFormat("id-ID").format(num);
  } catch {
    return String(num);
  }
}

function formatDuration(ms) {
  const num = Number(ms);
  if (!Number.isFinite(num) || num < 0) return "";
  const totalSec = Math.max(0, Math.round(num / 1000));
  const hours = Math.floor(totalSec / 3600);
  const minutes = Math.floor((totalSec % 3600) / 60);
  const seconds = totalSec % 60;

  const durationParts = {};
  if (hours > 0) durationParts.hours = hours;
  if (minutes > 0) durationParts.minutes = minutes;
  if (seconds > 0 || (hours === 0 && minutes === 0)) durationParts.seconds = seconds;

  if (typeof Intl !== "undefined" && typeof Intl.DurationFormat === "function") {
    try {
      return new Intl.DurationFormat("id-ID", { style: "narrow" }).format(durationParts);
    } catch {
      // Fallback below
    }
  }

  const tokens = [];
  if (hours > 0) tokens.push(`${hours}j`);
  if (minutes > 0) tokens.push(`${minutes}m`);
  if (seconds > 0 || tokens.length === 0) tokens.push(`${seconds}d`);
  return tokens.join(" ");
}

function isOutsideDialog(event, dialog) {
  const rect = dialog.getBoundingClientRect();
  return (
    event.clientX < rect.left ||
    event.clientX > rect.right ||
    event.clientY < rect.top ||
    event.clientY > rect.bottom
  );
}

function wireDialogDismiss(dialog) {
  if (!("closedBy" in HTMLDialogElement.prototype)) {
    let pressedOutside = false;
    dialog.addEventListener("pointerdown", (e) => {
      pressedOutside = isOutsideDialog(e, dialog);
    });
    dialog.addEventListener("pointerup", (e) => {
      if (pressedOutside && isOutsideDialog(e, dialog)) {
        dialog.close();
      }
      pressedOutside = false;
    });
  }
  dialog.querySelectorAll("[data-close-dialog]").forEach((btn) => {
    btn.addEventListener("click", () => dialog.close());
  });
}

function normalizeReturnTo(returnTo) {
  if (!returnTo) return null;
  if (typeof HTMLDialogElement !== "undefined" && returnTo instanceof HTMLDialogElement) {
    return { dialog: returnTo, reopen: null, focusEl: null };
  }
  if (typeof returnTo === "object") {
    const dialog =
      typeof HTMLDialogElement !== "undefined" && returnTo.dialog instanceof HTMLDialogElement
        ? returnTo.dialog
        : null;
    const reopen = typeof returnTo.reopen === "function" ? returnTo.reopen : null;
    const focusEl =
      typeof HTMLElement !== "undefined" && returnTo.focusEl instanceof HTMLElement
        ? returnTo.focusEl
        : null;
    if (!dialog && !reopen) return null;
    return { dialog, reopen, focusEl };
  }
  return null;
}

function getItemStatusInfo(item) {
  const attempts = Math.max(1, Number(item?.att) || 1);
  const xCobaan = attempts > 1 ? ` · ${attempts}× coba` : '';
  if (item?.ok) {
    if (attempts <= 1) {
      return { variant: "ok", label: "✓ Benar", hasIssue: false };
    }
    return { variant: "retry", label: `↺ Benar${xCobaan}`, hasIssue: true };
  }
  if (item?.g) {
    return { variant: "wrong", label: `🏳️ Menyerah${xCobaan}`, hasIssue: true };
  }
  if (item?.to) {
    return { variant: "wrong", label: `⏰ Waktu habis${xCobaan}`, hasIssue: true };
  }
  return { variant: "wrong", label: `✕ Salah${xCobaan}`, hasIssue: true };
}

function buildSessionPillsHtml(session) {
  const pills = [];
  const answeredLabel =
    session.answeredCount < session.total
      ? `${session.correct}/${session.total} benar (${session.answeredCount} dijawab)`
      : `${session.correct}/${session.total} benar`;
  pills.push(`<span class="oa-report-pill oa-report-pill-neutral">${escapeHtml(answeredLabel)}</span>`);

  if (session.wrongCount > 0 || session.retriedCount > 0) {
    const parts = [];
    if (session.wrongCount > 0) parts.push(`${session.wrongCount} salah`);
    if (session.retriedCount > 0) parts.push(`${session.retriedCount} dicoba ulang`);
    const pillTone = session.wrongCount > 0 ? "wrong" : "retry";
    pills.push(`<span class="oa-report-pill oa-report-pill-${pillTone}">${escapeHtml(parts.join(" · "))}</span>`);
  } else if (session.completed && session.answeredCount > 0) {
    pills.push('<span class="oa-report-pill oa-report-pill-ok">✓ Lancar</span>');
  }

  if (session.timeLimitMs > 0) {
    if (session.timedOut) {
      pills.push(
        `<span class="oa-report-pill oa-report-pill-timeout">⏰ Waktu habis (${escapeHtml(formatDuration(session.timeLimitMs))})</span>`
      );
    } else {
      pills.push(
        `<span class="oa-report-pill oa-report-pill-timer">⏱️ ${escapeHtml(formatDuration(session.elapsedMs))} / ${escapeHtml(formatDuration(session.timeLimitMs))}</span>`
      );
    }
  } else if (session.elapsedMs > 0) {
    pills.push(
      `<span class="oa-report-pill oa-report-pill-timer">⏱️ ${escapeHtml(formatDuration(session.elapsedMs))}</span>`
    );
  }

  if (session.gameMode === "exam") {
    pills.push('<span class="oa-report-pill oa-report-pill-exam">📝 Ujian</span>');
  } else if (session.practice) {
    pills.push('<span class="oa-report-pill oa-report-pill-practice">💖..♾️..💖 Latihan</span>');
  }

  return pills.join("");
}

function buildSessionAccordionHtml(session, { compactPack = false } = {}) {
  const subjMeta = SUBJECT_META[session.subject] || SUBJECT_META.other;
  const starsVisual = "⭐".repeat(session.stars) + "☆".repeat(3 - session.stars);
  const dateText = formatCompactDateTime(session.at);
  const pillsHtml = buildSessionPillsHtml(session);

  const headHtml = compactPack
    ? `
      <div class="oa-report-session-head">
        <span class="oa-report-session-title">${escapeHtml(dateText)}</span>
        <span class="oa-report-session-score-inline">
          <span aria-label="${session.stars} dari 3 bintang">${starsVisual}</span>
          <span>${formatNumber(session.score)} pts</span>
        </span>
      </div>
    `
    : `
      <div class="oa-report-session-head">
        <span class="oa-report-session-pack">
          <span class="oa-report-session-icon" aria-hidden="true">${subjMeta.icon}</span>
          <strong class="oa-report-session-title">${escapeHtml(session.title)}</strong>
        </span>
        <span class="oa-report-session-time">${escapeHtml(dateText)}</span>
      </div>
      <div class="oa-report-session-score-row">
        <span class="oa-report-pack-stars" aria-label="${session.stars} dari 3 bintang">${starsVisual}</span>
        <span class="oa-report-pack-score">${formatNumber(session.score)} pts</span>
      </div>
    `;

  return `
    <details
      class="oa-report-session oa-report-session-${escapeHtml(session.subject)}${compactPack ? " is-nested" : ""}"
      data-session-id="${escapeHtml(session.id)}"
    >
      <summary class="oa-report-session-summary">
        <span class="oa-report-session-summary-content">
          ${headHtml}
          <span class="oa-report-session-pills">${pillsHtml}</span>
        </span>
      </summary>
      <div class="oa-report-session-panel" data-item-filter="all">
        <p class="oa-report-session-loading">Ketuk untuk melihat detail soal...</p>
      </div>
    </details>
  `;
}

function createThumbImg(media, className, fallbackAlt = "Gambar", size = 64) {
  const img = document.createElement("img");
  img.className = className;
  img.src = media.src;
  img.alt = media.alt || fallbackAlt;
  img.width = size;
  img.height = size;
  img.loading = "lazy";
  img.decoding = "async";
  img.addEventListener(
    "error",
    () => {
      img.remove();
    },
    { once: true }
  );
  return img;
}

function createOptionChip(optId, opt, variantClass, prefixLabel = "") {
  const chip = document.createElement("span");
  chip.className = `oa-mistake-opt oa-mistake-opt-${variantClass}`;

  if (prefixLabel) {
    const tag = document.createElement("span");
    tag.className = "oa-mistake-tag";
    tag.textContent = prefixLabel;
    chip.appendChild(tag);
  }

  const idBadge = document.createElement("span");
  idBadge.className = "oa-mistake-opt-id";
  idBadge.textContent = optId;
  chip.appendChild(idBadge);

  if (opt?.media?.src) {
    chip.appendChild(createThumbImg(opt.media, "oa-mistake-opt-thumb", opt.text || optId, 30));
  }

  const labelEl = document.createElement("span");
  labelEl.className = "oa-mistake-opt-label";
  if (typeof opt?.html === "string" && opt.html.trim()) {
    labelEl.appendChild(sanitizeRichHtmlToFragment(opt.html));
  } else if (opt?.text) {
    labelEl.textContent = opt.text;
  } else if (opt?.media?.alt) {
    labelEl.textContent = opt.media.alt;
  }
  if (labelEl.childNodes.length > 0) {
    chip.appendChild(labelEl);
  }

  return chip;
}

function createMistakeRow(labelText, chips) {
  const row = document.createElement("div");
  row.className = "oa-mistake-row";

  const label = document.createElement("span");
  label.className = "oa-mistake-row-label";
  label.textContent = labelText;
  row.appendChild(label);

  const list = document.createElement("div");
  list.className = "oa-mistake-row-list";
  chips.forEach((chip) => list.appendChild(chip));
  row.appendChild(list);
  return row;
}

function buildMistakeDiagnostics(item, q) {
  const wrongInputs = Array.isArray(item.w) ? item.w : [];
  const shouldShow = wrongInputs.length > 0 || !item.ok;
  if (!shouldShow) return null;

  const box = document.createElement("div");
  box.className = "oa-report-mistake-box";

  if (!q) {
    if (wrongInputs.length > 0) {
      const rawText = wrongInputs
        .map((entry) => (Array.isArray(entry) ? entry.join(", ") : String(entry)))
        .join(" · ");
      const p = document.createElement("p");
      p.className = "oa-mistake-fallback";
      p.textContent = `Input salah tercatat: ${rawText}`;
      box.appendChild(p);
    }
    return box.childNodes.length > 0 ? box : null;
  }

  if (q.type === "sequence" && q.sequence) {
    const expectedTokens = Array.isArray(q.sequence.tokens) ? q.sequence.tokens : [];
    const joiner = typeof q.sequence.joiner === "string" ? q.sequence.joiner : "";

    wrongInputs.forEach((attempt, idx) => {
      const attemptTokens = Array.isArray(attempt)
        ? attempt
        : joiner
          ? String(attempt).split(joiner)
          : Array.from(String(attempt));
      const maxLen = Math.max(expectedTokens.length, attemptTokens.length);
      const chips = [];
      for (let i = 0; i < maxLen; i++) {
        const actual = attemptTokens[i] ?? "—";
        const expected = expectedTokens[i] ?? "";
        const match =
          expected !== "" && actual.trim().toUpperCase() === expected.trim().toUpperCase();
        const chip = document.createElement("span");
        chip.className = `oa-seq-diff-chip ${match ? "ok" : "no"}`;
        chip.textContent = actual;
        if (!match && expected) {
          chip.title = `Posisi ${i + 1}: seharusnya "${expected}"`;
          chip.setAttribute("aria-label", `${actual}, salah, seharusnya ${expected}`);
        }
        chips.push(chip);
      }
      const label =
        wrongInputs.length > 1 ? `Susunan salah #${idx + 1}:` : "Susunan anak (bagian salah merah):";
      box.appendChild(createMistakeRow(label, chips));
    });

    const answerChip = document.createElement("span");
    answerChip.className = "oa-mistake-opt oa-mistake-opt-answer";
    answerChip.textContent = expectedTokens.join(joiner);
    box.appendChild(createMistakeRow("Susunan benar:", [answerChip]));
  } else if (q.type === "multi-select") {
    const optById = new Map((q.options || []).map((opt) => [opt.id, opt]));
    const expectedIds = Array.isArray(q.answerIds) ? q.answerIds : [];
    const expectedSet = new Set(expectedIds);

    wrongInputs.forEach((attempt, idx) => {
      const pickedIds = Array.isArray(attempt) ? attempt : [String(attempt)];
      const pickedSet = new Set(pickedIds);
      const chips = [];

      for (const id of pickedIds) {
        if (!expectedSet.has(id)) {
          chips.push(createOptionChip(id, optById.get(id), "wrong", "✕ Salah pilih"));
        }
      }
      for (const id of expectedIds) {
        if (!pickedSet.has(id)) {
          chips.push(createOptionChip(id, optById.get(id), "missed", "! Terlewat"));
        }
      }
      for (const id of pickedIds) {
        if (expectedSet.has(id)) {
          chips.push(createOptionChip(id, optById.get(id), "ok", "✓ Benar"));
        }
      }

      const label = wrongInputs.length > 1 ? `Percobaan salah #${idx + 1}:` : "Bagian yang salah:";
      box.appendChild(createMistakeRow(label, chips));
    });

    if (expectedIds.length > 0) {
      const answerChips = expectedIds.map((id) => createOptionChip(id, optById.get(id), "answer"));
      box.appendChild(createMistakeRow("Kunci jawaban:", answerChips));
    }
  } else {
    const optById = new Map((q.options || []).map((opt) => [opt.id, opt]));
    if (wrongInputs.length > 0) {
      const wrongChips = wrongInputs.map((entry) => {
        const optId = Array.isArray(entry) ? entry.join(",") : String(entry);
        return createOptionChip(optId, optById.get(optId), "wrong");
      });
      box.appendChild(createMistakeRow("Pilihan salah:", wrongChips));
    }
    if (q.answerId) {
      box.appendChild(
        createMistakeRow("Jawaban benar:", [
          createOptionChip(q.answerId, optById.get(q.answerId), "answer")
        ])
      );
    }
  }

  const wrongAttemptsCount = item.ok ? Math.max(0, item.att - 1) : item.att;
  if (wrongInputs.length > 0 && wrongAttemptsCount > wrongInputs.length) {
    const capNote = document.createElement("p");
    capNote.className = "oa-mistake-note";
    capNote.textContent = `Menampilkan ${wrongInputs.length} percobaan salah terakhir dari ${wrongAttemptsCount}× salah.`;
    box.appendChild(capNote);
  }

  if (q.explanation) {
    const explain = document.createElement("p");
    explain.className = "oa-mistake-explain";
    explain.textContent = `📘 ${q.explanation}`;
    box.appendChild(explain);
  }

  return box;
}

function buildQuestionItemElement(item, index, questionMap) {
  const q = questionMap.get(item.q) || null;
  const status = getItemStatusInfo(item);

  const card = document.createElement("article");
  card.className = `oa-report-qitem oa-report-qitem-${status.variant}`;
  card.dataset.hasIssue = String(status.hasIssue);

  const head = document.createElement("div");
  head.className = "oa-report-qitem-head";

  const numEl = document.createElement("span");
  numEl.className = "oa-report-qitem-num";
  numEl.textContent = `#${index + 1}`;
  head.appendChild(numEl);

  const badgeEl = document.createElement("span");
  badgeEl.className = `oa-report-pill oa-report-pill-${status.variant}`;
  badgeEl.textContent = status.label;
  head.appendChild(badgeEl);

  card.appendChild(head);

  const body = document.createElement("div");
  body.className = "oa-report-qitem-body";

  if (q) {
    if (q.prompt?.passage?.title) {
      const passageBadge = document.createElement("span");
      passageBadge.className = "oa-report-qitem-passage";
      passageBadge.textContent = `📖 ${q.prompt.passage.title}`;
      body.appendChild(passageBadge);
    }

    const promptRow = document.createElement("div");
    promptRow.className = "oa-report-qitem-prompt-row";

    if (q.prompt?.media?.src) {
      promptRow.appendChild(createThumbImg(q.prompt.media, "oa-report-qitem-thumb", "Diagram soal"));
    }

    const promptText = document.createElement("div");
    promptText.className = "oa-report-qitem-prompt";
    if (typeof q.prompt?.html === "string" && q.prompt.html.trim()) {
      promptText.classList.add("has-rich");
      promptText.appendChild(sanitizeRichHtmlToFragment(q.prompt.html));
    } else if (q.prompt?.text) {
      promptText.textContent = q.prompt.text;
    } else if (q.prompt?.media?.alt) {
      promptText.textContent = q.prompt.media.alt;
    } else {
      promptText.textContent = `Soal ${item.q}`;
    }
    promptRow.appendChild(promptText);
    body.appendChild(promptRow);
  } else {
    const fallback = document.createElement("p");
    fallback.className = "oa-report-qitem-fallback";
    fallback.textContent = `Detail soal tidak tersedia (${item.q})`;
    body.appendChild(fallback);
  }

  const diagnostics = buildMistakeDiagnostics(item, q);
  if (diagnostics) {
    body.appendChild(diagnostics);
  }

  card.appendChild(body);
  return card;
}

function buildDialogMarkup() {
  return `
    <div class="oa-dialog-header">
      <button
        type="button"
        class="oa-gh oa-dialog-header-left-menu"
        id="reportHeaderMenuBtn"
        aria-haspopup="menu"
        aria-expanded="false"
        aria-controls="reportActionMenu"
        aria-label="Menu laporan lainnya"
        title="Menu lainnya"
      >⋯</button>
      <h3 id="playerReportTitle" tabindex="-1" autofocus>📊 Laporan Pemain</h3>
      <button type="button" class="oa-gh oa-dialog-close" data-close-dialog aria-label="Tutup laporan pemain" title="Tutup">✕</button>
    </div>
    <div class="oa-dialog-body oa-report-body" id="playerReportBody">
      <p class="oa-report-status" id="reportStatusMsg" role="status" aria-live="polite" hidden></p>
      <section class="oa-report-hero" id="reportPlayerHero" aria-label="Identitas pemain"></section>
      <section class="oa-report-kpis" id="reportKpis" aria-label="Ringkasan capaian"></section>
      <section class="oa-report-section" aria-labelledby="reportSubjectsHeading">
        <h4 id="reportSubjectsHeading" class="oa-report-heading">Progres per Bidang</h4>
        <div class="oa-report-subjects" id="reportSubjects"></div>
      </section>
      <section class="oa-report-section" aria-labelledby="reportActivityHeading">
        <div class="oa-report-section-row">
          <h4 id="reportActivityHeading" class="oa-report-heading">Aktivitas Terbaru</h4>
          <span class="oa-report-section-sub" id="reportActivitySub"></span>
        </div>
        <div class="oa-report-sessions" id="reportRecentActivity"></div>
      </section>
      <section class="oa-report-section" aria-labelledby="reportPacksHeading">
        <div class="oa-report-section-head">
          <h4 id="reportPacksHeading" class="oa-report-heading">Paket yang Dimainkan</h4>
          <div class="oa-report-filters" id="reportSubjectFilters" role="group" aria-label="Filter bidang"></div>
        </div>
        <div class="oa-report-packs" id="reportPacksList"></div>
      </section>
    </div>
    <div class="oa-dialog-footer oa-dialog-footer-center-align">
      <button type="button" class="oa-gh" id="reportCloseBtn" data-close-dialog>Tutup</button>
    </div>
    <div id="reportActionMenu" class="oa-action-menu" popover="auto">
      <div class="oa-action-menu-list" id="reportActionMenuList" focusgroup="menu nomemory"></div>
    </div>
  `;
}

function createHeaderActionMenu({ menu, list, trigger, scrollContainer, audio, getItems }) {
  const supportsPopover = typeof HTMLElement !== "undefined" && "popover" in HTMLElement.prototype;
  const supportsAnchor =
    typeof CSS !== "undefined" &&
    typeof CSS.supports === "function" &&
    CSS.supports("anchor-name: --a") &&
    CSS.supports("position-area: block-end");
  const supportsFocusGroup =
    typeof HTMLElement !== "undefined" && "focusGroup" in HTMLElement.prototype;

  if (!supportsPopover) {
    menu.removeAttribute("popover");
    menu.classList.add("oa-popover-fallback");
    menu.hidden = true;
  }
  if (!supportsFocusGroup) {
    list.setAttribute("role", "menu");
  }

  let dismissedOnPointerDown = false;
  let enterOnOpen = false;

  const isOpen = () =>
    supportsPopover ? menu.matches(":popover-open") : menu.classList.contains("is-open");

  const clearExpanded = () => {
    trigger.setAttribute("aria-expanded", "false");
    enterOnOpen = false;
  };

  const releaseAnchor = () => {
    trigger.style.anchorName = "";
    menu.classList.remove("is-align-start");
  };

  const positionFallback = () => {
    if (supportsAnchor || !isOpen()) return;
    menu.classList.add("is-js-positioned");
    const triggerRect = trigger.getBoundingClientRect();
    const menuRect = menu.getBoundingClientRect();
    const margin = 12;
    const gap = 6;

    let top = triggerRect.bottom + gap;
    if (
      top + menuRect.height > window.innerHeight - margin &&
      triggerRect.top - menuRect.height - gap >= margin
    ) {
      top = triggerRect.top - menuRect.height - gap;
    }
    top = Math.max(margin, Math.min(top, window.innerHeight - menuRect.height - margin));

    let left = triggerRect.left;
    left = Math.max(margin, Math.min(left, window.innerWidth - menuRect.width - margin));

    menu.style.top = `${Math.round(top)}px`;
    menu.style.left = `${Math.round(left)}px`;
  };

  const focusFirstItem = () => {
    const first = list.querySelector("button:not(:disabled)") || list.querySelector("button");
    first?.focus({ preventScroll: true });
  };

  const close = ({ restoreFocus = false } = {}) => {
    if (isOpen()) {
      if (supportsPopover) {
        menu.hidePopover();
      } else {
        menu.classList.remove("is-open");
        menu.hidden = true;
        clearExpanded();
        releaseAnchor();
      }
    } else {
      clearExpanded();
      if (!supportsPopover) {
        releaseAnchor();
      }
    }
    if (restoreFocus && trigger.isConnected) {
      trigger.focus({ preventScroll: true });
    }
  };

  const open = ({ keyboard = false } = {}) => {
    const items = getItems();
    if (!Array.isArray(items) || items.length === 0) return;

    if (isOpen()) close();
    enterOnOpen = keyboard;

    list.innerHTML = "";
    list.setAttribute("aria-labelledby", trigger.id);

    items.forEach((entry) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `oa-action-menu-item${entry.danger ? " is-danger" : ""}`;
      if (!supportsFocusGroup) {
        btn.setAttribute("role", "menuitem");
      }
      if (entry.disabled) {
        btn.disabled = true;
      }
      if (entry.title) {
        btn.title = entry.title;
      }
      btn.innerHTML = `<span class="oa-action-menu-icon" aria-hidden="true">${entry.icon}</span><span>${escapeHtml(entry.label)}</span>`;
      btn.addEventListener("click", () => {
        if (btn.disabled) return;
        close();
        audio?.playSfx?.("click");
        entry.onSelect?.();
      });
      list.appendChild(btn);
    });

    trigger.setAttribute("aria-expanded", "true");
    if (supportsAnchor) {
      trigger.style.anchorName = "--oa-action-menu-anchor";
      menu.classList.add("is-align-start");
    }

    if (supportsPopover) {
      menu.showPopover();
    } else {
      menu.hidden = false;
      menu.classList.add("is-open");
      requestAnimationFrame(() => {
        positionFallback();
        if (enterOnOpen) {
          enterOnOpen = false;
          focusFirstItem();
        }
      });
    }
  };

  trigger.addEventListener("pointerdown", () => {
    dismissedOnPointerDown = isOpen();
  });

  trigger.addEventListener("click", (e) => {
    e.stopPropagation();
    if (dismissedOnPointerDown) {
      dismissedOnPointerDown = false;
      return;
    }
    dismissedOnPointerDown = false;
    if (isOpen()) {
      close();
      return;
    }
    audio?.playSfx?.("click");
    open({ keyboard: e.detail === 0 });
  });

  trigger.addEventListener("keydown", (e) => {
    if (e.key !== "ArrowDown") return;
    e.preventDefault();
    if (!isOpen()) {
      open({ keyboard: true });
    } else {
      focusFirstItem();
    }
  });

  if (supportsPopover) {
    menu.addEventListener("toggle", (e) => {
      if (e.newState === "open") {
        if (!supportsAnchor) {
          requestAnimationFrame(positionFallback);
        }
        if (enterOnOpen) {
          enterOnOpen = false;
          requestAnimationFrame(focusFirstItem);
        }
      } else {
        clearExpanded();
      }
    });

    const handleTransitionDone = (e) => {
      if (e.target !== menu || isOpen()) return;
      releaseAnchor();
    };
    menu.addEventListener("transitionend", handleTransitionDone);
    menu.addEventListener("transitioncancel", handleTransitionDone);
  } else {
    document.addEventListener("click", (e) => {
      if (!isOpen()) return;
      if (menu.contains(e.target) || trigger.contains(e.target)) return;
      close();
    });
  }

  list.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      close({ restoreFocus: true });
      return;
    }
    if (e.key === "Tab") {
      close();
    }
  });

  scrollContainer?.addEventListener(
    "scroll",
    () => {
      if (isOpen()) close();
    },
    { passive: true }
  );

  if (!supportsAnchor) {
    window.addEventListener(
      "resize",
      () => {
        if (isOpen()) positionFallback();
      },
      { passive: true }
    );
  }

  return { close };
}

/**
 * Mounts (or reuses) the shared Player Report <dialog> in document.body.
 * @param {object} options
 * @param {import("./progress-store.js").ProgressStore} options.store
 * @param {{ playSfx?: (name: string) => void }} [options.audio]
 * @param {object | null} [options.catalog]
 * @param {() => object | null} [options.getCatalog]
 * @param {string} [options.basePath]
 * @param {{ confirm: (opts?: object) => Promise<boolean> } | null} [options.confirmDialog]
 * @param {(info: { playerId: string }) => void} [options.onReset]
 */
export function mountPlayerReportDialog({
  store,
  audio,
  catalog = null,
  getCatalog,
  basePath,
  confirmDialog = null,
  onReset = null
} = {}) {
  let dialog = document.getElementById("playerReportDialog");
  if (!dialog) {
    dialog = document.createElement("dialog");
    dialog.id = "playerReportDialog";
    dialog.className = "oa-dialog oa-dialog-shell oa-report-dialog";
    dialog.setAttribute("closedby", "any");
    dialog.setAttribute("aria-labelledby", "playerReportTitle");
    dialog.innerHTML = buildDialogMarkup();
    document.body.appendChild(dialog);
  }

  const bodyEl = dialog.querySelector("#playerReportBody");
  const statusMsgEl = dialog.querySelector("#reportStatusMsg");
  const headerMenuBtn = dialog.querySelector("#reportHeaderMenuBtn");
  const actionMenuEl = dialog.querySelector("#reportActionMenu");
  const actionMenuListEl = dialog.querySelector("#reportActionMenuList");
  const heroEl = dialog.querySelector("#reportPlayerHero");
  const kpisEl = dialog.querySelector("#reportKpis");
  const subjectsEl = dialog.querySelector("#reportSubjects");
  const activitySubEl = dialog.querySelector("#reportActivitySub");
  const activityEl = dialog.querySelector("#reportRecentActivity");
  const filtersEl = dialog.querySelector("#reportSubjectFilters");
  const packsEl = dialog.querySelector("#reportPacksList");
  const closeBtn = dialog.querySelector("#reportCloseBtn");

  wireDialogDismiss(dialog);

  let activeSession = null;
  let currentReport = null;
  let activeSubjectFilter = "all";
  let showAllRecent = false;
  let renderToken = 0;
  let fallbackConfirmModal = null;
  let pendingScrollTimer = null;
  const sessionById = new Map();
  const shardQuestionCache = new Map();

  const clearPendingScroll = () => {
    if (pendingScrollTimer !== null) {
      clearTimeout(pendingScrollTimer);
      pendingScrollTimer = null;
    }
  };

  const clearStatusMessage = () => {
    if (!statusMsgEl) return;
    statusMsgEl.textContent = "";
    statusMsgEl.hidden = true;
  };

  const showStatusMessage = (text) => {
    if (!statusMsgEl) return;
    statusMsgEl.textContent = text;
    statusMsgEl.hidden = false;
  };

  const handleResetActivity = async () => {
    if (!currentReport || !currentReport.summary?.hasActivity) return;
    const { player } = currentReport;
    const confirmApi = confirmDialog || (fallbackConfirmModal ||= mountConfirmDialog({ audio }));
    const confirmed = await confirmApi.confirm({
      title: "Reset Aktivitas?",
      message: `Seluruh riwayat soal, bintang, skor, dan penguasaan untuk "${player.name}" akan dihapus.`,
      detail: "Profil pemain tetap tersimpan. Tindakan ini tidak dapat dibatalkan.",
      confirmLabel: "Ya, Reset",
      cancelLabel: "Batal",
      tone: "danger"
    });
    if (!confirmed) return;

    const resetPlayer = store.resetPlayerActivity(player.id);
    if (!resetPlayer) return;

    activeSubjectFilter = "all";
    showAllRecent = false;
    renderToken += 1;
    clearPendingScroll();

    const resolvedCatalog =
      activeSession?.catalog ?? (typeof getCatalog === "function" ? getCatalog() : catalog) ?? null;
    const freshReport = store.getPlayerReport(player.id, resolvedCatalog);
    if (freshReport) {
      renderReport(freshReport);
    }

    showStatusMessage("Aktivitas pemain berhasil direset.");
    if (bodyEl) bodyEl.scrollTop = 0;
    onReset?.({ playerId: player.id });
  };

  const headerActionMenu = createHeaderActionMenu({
    menu: actionMenuEl,
    list: actionMenuListEl,
    trigger: headerMenuBtn,
    scrollContainer: bodyEl,
    audio,
    getItems: () => {
      const hasActivity = Boolean(currentReport?.summary?.hasActivity);
      return [
        {
          icon: "↺",
          label: "Reset Aktivitas",
          danger: true,
          disabled: !hasActivity,
          title: hasActivity
            ? "Reset seluruh aktivitas pemain ini"
            : "Belum ada aktivitas untuk direset",
          onSelect: () => handleResetActivity()
        }
      ];
    }
  });

  const resolveShardQuestions = async (session) => {
    const key = session.shardKey;
    if (!key) return { questionMap: new Map(), loadError: true };

    if (shardQuestionCache.has(key)) {
      return shardQuestionCache.get(key);
    }

    const [prefix, ...rest] = key.split("/");
    const subject = session.subject && session.subject !== "other" ? session.subject : prefix;
    const shardId = session.shardId || rest.join("/");
    if (!subject || !shardId) {
      return { questionMap: new Map(), loadError: true };
    }

    const resolvedBase = typeof basePath === "string" ? basePath : detectBasePath();
    const pending = loadShard(subject, shardId, resolvedBase)
      .then((shardData) => {
        const questionMap = new Map();
        for (const q of shardData?.questions || []) {
          if (q?.id) questionMap.set(q.id, q);
        }
        const result = { questionMap, loadError: false };
        shardQuestionCache.set(key, result);
        return result;
      })
      .catch(() => {
        shardQuestionCache.delete(key);
        return { questionMap: new Map(), loadError: true };
      });

    shardQuestionCache.set(key, pending);
    return pending;
  };

  const renderSessionPanelContent = (panel, session, { questionMap, loadError }) => {
    const frag = document.createDocumentFragment();
    const items = Array.isArray(session.items) ? session.items : [];
    const issueCount = items.filter((item) => getItemStatusInfo(item).hasIssue).length;

    if (loadError && items.length > 0) {
      const notice = document.createElement("p");
      notice.className = "oa-report-session-notice";
      notice.textContent = "Detail paket soal belum tersedia offline. Menampilkan ringkasan ID soal.";
      frag.appendChild(notice);
    }

    if (items.length === 0) {
      const empty = document.createElement("p");
      empty.className = "oa-report-session-empty";
      empty.textContent = session.timedOut
        ? "Waktu habis sebelum ada soal yang terjawab."
        : "Tidak ada soal terjawab pada sesi ini.";
      frag.appendChild(empty);
      panel.replaceChildren(frag);
      return;
    }

    if (issueCount > 0 && issueCount < items.length) {
      const filterRow = document.createElement("div");
      filterRow.className = "oa-report-session-filters";
      filterRow.setAttribute("role", "group");
      filterRow.setAttribute("aria-label", "Filter daftar soal sesi");

      const allBtn = document.createElement("button");
      allBtn.type = "button";
      allBtn.className = "oa-report-mini-filter active";
      allBtn.dataset.sessionItemFilter = "all";
      allBtn.setAttribute("aria-pressed", "true");
      allBtn.textContent = `Semua (${items.length})`;

      const issuesBtn = document.createElement("button");
      issuesBtn.type = "button";
      issuesBtn.className = "oa-report-mini-filter";
      issuesBtn.dataset.sessionItemFilter = "issues";
      issuesBtn.setAttribute("aria-pressed", "false");
      issuesBtn.textContent = `Salah / Dicoba Ulang (${issueCount})`;

      filterRow.appendChild(allBtn);
      filterRow.appendChild(issuesBtn);
      frag.appendChild(filterRow);
    }

    const list = document.createElement("div");
    list.className = "oa-report-qlist";
    items.forEach((item, idx) => {
      list.appendChild(buildQuestionItemElement(item, idx, questionMap));
    });
    frag.appendChild(list);

    if (session.answeredCount < session.total) {
      const unanswered = session.total - session.answeredCount;
      const foot = document.createElement("p");
      foot.className = "oa-report-session-foot";
      foot.textContent = `${unanswered} soal lainnya belum sempat dikerjakan${session.timedOut ? " karena waktu habis" : ""}.`;
      frag.appendChild(foot);
    }

    panel.dataset.itemFilter = "all";
    panel.replaceChildren(frag);
  };

  const renderRecentActivity = () => {
    if (!currentReport) return;
    const sessions = currentReport.recentSessions || [];
    activitySubEl.textContent =
      sessions.length > 0 ? `${sessions.length} sesi tersimpan` : "";

    if (sessions.length === 0) {
      activityEl.innerHTML =
        '<p class="oa-report-empty">Belum ada riwayat sesi detail. Selesaikan satu paket soal untuk melihat daftar soal yang dikerjakan, jumlah percobaan, dan durasi di sini.</p>';
      return;
    }

    const visible = showAllRecent ? sessions : sessions.slice(0, INITIAL_RECENT_LIMIT);
    const itemsHtml = visible.map((s) => buildSessionAccordionHtml(s, { compactPack: false })).join("");
    const toggleHtml =
      sessions.length > INITIAL_RECENT_LIMIT
        ? `
          <button type="button" class="oa-report-more-btn" data-toggle-recent>
            ${showAllRecent ? "Tampilkan lebih ringkas" : `Lihat semua sesi (${sessions.length})`}
          </button>
        `
        : "";

    activityEl.innerHTML = `${itemsHtml}${toggleHtml}`;
  };

  const renderPlayedPacks = () => {
    if (!currentReport) return;
    const allPlayed = currentReport.playedShards;
    const filterOptions = [
      { key: "all", label: "Semua", count: allPlayed.length },
      { key: "math", label: "Matematika", count: allPlayed.filter((s) => s.subject === "math").length },
      { key: "science", label: "Sains", count: allPlayed.filter((s) => s.subject === "science").length },
      { key: "english", label: "Inggris", count: allPlayed.filter((s) => s.subject === "english").length }
    ];

    filtersEl.innerHTML = filterOptions
      .map(
        (opt) => `
          <button
            type="button"
            class="oa-report-filter-btn${activeSubjectFilter === opt.key ? " active" : ""}"
            data-report-filter="${opt.key}"
            aria-pressed="${String(activeSubjectFilter === opt.key)}"
          >
            ${escapeHtml(opt.label)} (${opt.count})
          </button>`
      )
      .join("");

    const visiblePacks =
      activeSubjectFilter === "all"
        ? allPlayed
        : allPlayed.filter((shard) => shard.subject === activeSubjectFilter);

    if (visiblePacks.length === 0) {
      const emptyCopy =
        allPlayed.length === 0
          ? "Belum ada paket soal yang dimainkan. Pilih salah satu bidang Olimpiade untuk mulai berpetualang!"
          : "Belum ada paket yang dimainkan pada bidang ini.";
      packsEl.innerHTML = `<p class="oa-report-empty">${escapeHtml(emptyCopy)}</p>`;
      return;
    }

    packsEl.innerHTML = visiblePacks
      .map((shard) => {
        const subjMeta = SUBJECT_META[shard.subject] || SUBJECT_META.other;
        const starsVisual = "⭐".repeat(shard.stars) + "☆".repeat(3 - shard.stars);
        const badges = [];
        if (shard.gradeBand) {
          badges.push(GRADE_LABELS[shard.gradeBand] || shard.gradeBand.toUpperCase());
        }
        if (shard.categoryLabel) {
          badges.push(shard.categoryLabel);
        } else if (shard.category === "topic") {
          badges.push("Topik");
        } else if (shard.category === "olympiad") {
          badges.push("Olimpiade");
        }
        const packSessions = Array.isArray(shard.recentSessions) ? shard.recentSessions : [];
        if (packSessions.length > 0) {
          badges.push(`${packSessions.length} sesi terakhir`);
        }
        const metaLine = [subjMeta.label, ...badges].filter(Boolean).join(" · ");

        const packInnerHtml = `
          <div class="oa-report-pack-main">
            <span class="oa-report-pack-icon" aria-hidden="true">${subjMeta.icon}</span>
            <div class="oa-report-pack-copy">
              <strong class="oa-report-pack-title">${escapeHtml(shard.title)}</strong>
              <span class="oa-report-pack-meta">${escapeHtml(metaLine)}</span>
            </div>
          </div>
          <div class="oa-report-pack-stats">
            <span class="oa-report-pack-stars" aria-label="${shard.stars} dari 3 bintang">${starsVisual}</span>
            <span class="oa-report-pack-score">${formatNumber(shard.bestScore)} pts</span>
          </div>
        `;

        if (packSessions.length === 0) {
          return `
            <article class="oa-report-pack oa-report-pack-${escapeHtml(shard.subject)}">
              ${packInnerHtml}
            </article>
          `;
        }

        const nestedSessionsHtml = packSessions
          .map((session) => buildSessionAccordionHtml(session, { compactPack: true }))
          .join("");

        return `
          <details class="oa-report-pack-details oa-report-pack-${escapeHtml(shard.subject)}">
            <summary class="oa-report-pack-summary">
              <span class="oa-report-pack-summary-grid">${packInnerHtml}</span>
            </summary>
            <div class="oa-report-pack-sessions">
              ${nestedSessionsHtml}
            </div>
          </details>
        `;
      })
      .join("");
  };

  filtersEl.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-report-filter]");
    if (!btn) return;
    const nextFilter = btn.dataset.reportFilter;
    if (!nextFilter || nextFilter === activeSubjectFilter) return;
    activeSubjectFilter = nextFilter;
    audio?.playSfx?.("click");
    renderPlayedPacks();
  });

  bodyEl.addEventListener("click", (e) => {
    const recentToggle = e.target.closest("[data-toggle-recent]");
    if (recentToggle) {
      showAllRecent = !showAllRecent;
      audio?.playSfx?.("click");
      renderRecentActivity();
      return;
    }

    const itemFilterBtn = e.target.closest("[data-session-item-filter]");
    if (itemFilterBtn) {
      const panel = itemFilterBtn.closest(".oa-report-session-panel");
      const nextFilter = itemFilterBtn.dataset.sessionItemFilter;
      if (!panel || !nextFilter || panel.dataset.itemFilter === nextFilter) return;
      panel.dataset.itemFilter = nextFilter;
      audio?.playSfx?.("click");
      panel.querySelectorAll("[data-session-item-filter]").forEach((btn) => {
        const isActive = btn.dataset.sessionItemFilter === nextFilter;
        btn.classList.toggle("active", isActive);
        btn.setAttribute("aria-pressed", String(isActive));
      });
      panel.querySelectorAll(".oa-report-qitem").forEach((card) => {
        card.hidden = nextFilter === "issues" && card.dataset.hasIssue !== "true";
      });
    }
  });

  const hydrateSessionDetails = async (details) => {
    if (!(details instanceof HTMLDetailsElement)) return;
    const panel = details.querySelector(".oa-report-session-panel");
    if (!panel || panel.dataset.loaded === "true" || panel.dataset.loading === "true") return;

    const session = sessionById.get(details.dataset.sessionId);
    if (!session) return;

    panel.dataset.loading = "true";
    panel.innerHTML = '<p class="oa-report-session-loading">Memuat detail soal...</p>';

    const token = renderToken;
    const loaded = await resolveShardQuestions(session);
    if (token !== renderToken || !panel.isConnected) return;

    delete panel.dataset.loading;
    panel.dataset.loaded = "true";
    renderSessionPanelContent(panel, session, loaded);
  };

  dialog.addEventListener(
    "toggle",
    (e) => {
      const details = e.target;
      if (!(details instanceof HTMLDetailsElement) || !details.open) return;
      if (!details.matches(".oa-report-session[data-session-id]")) return;
      hydrateSessionDetails(details);
    },
    { capture: true }
  );

  const renderReport = (report) => {
    currentReport = report;
    sessionById.clear();
    for (const s of report.recentSessions || []) {
      sessionById.set(s.id, s);
    }

    const { player, summary, subjects } = report;
    const isActivePlayer = store.getCurrentPlayer()?.id === player.id;

    heroEl.innerHTML = `
      <div class="oa-report-avatar" aria-hidden="true">${escapeHtml(player.avatar)}</div>
      <div class="oa-report-identity">
        <div class="oa-report-name-row">
          <strong class="oa-report-name">${escapeHtml(player.name)}</strong>
          ${isActivePlayer ? '<span class="oa-report-active-badge">Aktif</span>' : ""}
        </div>
        <p class="oa-report-dates">
          <span>Terakhir aktif: ${escapeHtml(formatDateTime(player.lastActiveAt))}</span>
          <span>Dibuat: ${escapeHtml(formatShortDate(player.createdAt))}</span>
        </p>
      </div>
    `;

    const masterySub =
      summary.accuracyPct !== null
        ? `${summary.accuracyPct}% akurasi · ${summary.needsPracticeCount} perlu latihan`
        : "Belum ada soal dijawab";

    kpisEl.innerHTML = `
      <div class="oa-report-kpi">
        <span class="oa-report-kpi-label">Total Bintang</span>
        <strong class="oa-report-kpi-value">${formatNumber(summary.totalStars)} / ${formatNumber(summary.maxStars)} ⭐</strong>
        <span class="oa-report-kpi-sub">${summary.threeStarCount} paket bintang 3</span>
      </div>
      <div class="oa-report-kpi">
        <span class="oa-report-kpi-label">Skor Terbaik</span>
        <strong class="oa-report-kpi-value">${formatNumber(summary.bestScore)}</strong>
        <span class="oa-report-kpi-sub">akumulasi terbaik</span>
      </div>
      <div class="oa-report-kpi">
        <span class="oa-report-kpi-label">Paket Dimainkan</span>
        <strong class="oa-report-kpi-value">${summary.playedShardsCount} / ${summary.totalShardsCount}</strong>
        <span class="oa-report-kpi-sub">paket tersedia</span>
      </div>
      <div class="oa-report-kpi">
        <span class="oa-report-kpi-label">Penguasaan Soal</span>
        <strong class="oa-report-kpi-value">${formatNumber(summary.masteredCount)} soal</strong>
        <span class="oa-report-kpi-sub">${escapeHtml(masterySub)}</span>
      </div>
    `;

    subjectsEl.innerHTML = subjects
      .map((item) => {
        const meta = SUBJECT_META[item.subject] || SUBJECT_META.other;
        return `
          <div class="oa-report-subj oa-report-subj-${escapeHtml(item.subject)}">
            <div class="oa-report-subj-top">
              <span class="oa-report-subj-name">
                <span aria-hidden="true">${meta.icon}</span>
                ${escapeHtml(meta.label)}
              </span>
              <span class="oa-report-subj-meta">
                ${item.playedShards}/${item.totalShards} paket · ${item.stars}/${item.maxStars} ⭐ · ${formatNumber(item.bestScore)} pts
              </span>
            </div>
            <progress
              class="oa-report-progress"
              max="${Math.max(1, item.totalShards)}"
              value="${item.playedShards}"
              aria-label="Progres ${escapeHtml(meta.label)}: ${item.playedShards} dari ${item.totalShards} paket"
            ></progress>
          </div>
        `;
      })
      .join("");

    renderRecentActivity();
    renderPlayedPacks();
  };

  dialog.addEventListener("close", () => {
    clearPendingScroll();
    headerActionMenu.close();
    clearStatusMessage();
    const session = activeSession;
    activeSession = null;
    activeSubjectFilter = "all";
    showAllRecent = false;
    renderToken += 1;
    clearPendingScroll();
    if (!session) return;

    session.onClose?.({
      playerId: session.playerId,
      returned: Boolean(session.returnTo)
    });

    if (session.returnTo) {
      if (session.returnTo.reopen) {
        session.returnTo.reopen();
      } else if (session.returnTo.dialog && !session.returnTo.dialog.open) {
        session.returnTo.dialog.showModal();
      }
      if (session.returnTo.focusEl && session.returnTo.focusEl.isConnected) {
        requestAnimationFrame(() => {
          session.returnTo.focusEl.focus();
        });
      }
    }
  });

  return {
    dialog,
    /**
     * Opens the report dialog for a player with optional referrer return hand-off
     * and optional `sessionId` deep-link to expand and scroll to a specific session.
     * @param {object} [opts]
     * @param {string} [opts.playerId]
     * @param {object | null} [opts.catalog]
     * @param {HTMLDialogElement | { dialog?: HTMLDialogElement, reopen?: () => void, focusEl?: HTMLElement | null } | null} [opts.returnTo]
     * @param {(info: { playerId: string, returned: boolean }) => void} [opts.onClose]
     * @param {string | null} [opts.sessionId]
     */
    open({
      playerId,
      catalog: catalogOverride,
      returnTo = null,
      onClose = null,
      sessionId = null
    } = {}) {
      store.reload();
      const resolvedCatalog =
        catalogOverride ?? (typeof getCatalog === "function" ? getCatalog() : catalog) ?? null;
      const report = store.getPlayerReport(playerId ?? store.getCurrentPlayer()?.id, resolvedCatalog);
      if (!report) return false;

      const targetSessionId =
        typeof sessionId === "string" && sessionId.trim() ? sessionId.trim() : null;
      const targetIndex = targetSessionId
        ? (report.recentSessions || []).findIndex((s) => s.id === targetSessionId)
        : -1;

      const normalizedReturn = normalizeReturnTo(returnTo);
      activeSession = {
        playerId: report.player.id,
        catalog: resolvedCatalog,
        returnTo: normalizedReturn,
        onClose: typeof onClose === "function" ? onClose : null
      };
      activeSubjectFilter = "all";
      showAllRecent = targetIndex >= INITIAL_RECENT_LIMIT;
      renderToken += 1;
      const openToken = renderToken;
      clearPendingScroll();
      headerActionMenu.close();
      clearStatusMessage();

      closeBtn.textContent = normalizedReturn ? "← Kembali" : "Tutup";
      renderReport(report);

      if (normalizedReturn?.dialog?.open) {
        normalizedReturn.dialog.close();
      }

      if (!dialog.open) {
        dialog.showModal();
      }
      dialog.scrollTop = 0;
      if (bodyEl) bodyEl.scrollTop = 0;

      let targetDetails = null;
      if (targetSessionId) {
        for (const el of activityEl.querySelectorAll("details[data-session-id]")) {
          if (el.dataset.sessionId === targetSessionId) {
            targetDetails = el;
            break;
          }
        }
      }

      if (targetDetails) {
        targetDetails.open = true;
        targetDetails.classList.add("is-target");
        const hydratePromise = hydrateSessionDetails(targetDetails);
        const prefersReducedMotion =
          typeof window !== "undefined" &&
          typeof window.matchMedia === "function" &&
          window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        const delayMs = prefersReducedMotion ? 0 : DETAILS_OPEN_SCROLL_DELAY_MS;
        const delayPromise = new Promise((resolve) => {
          pendingScrollTimer = setTimeout(() => {
            pendingScrollTimer = null;
            resolve();
          }, delayMs);
        });
        Promise.all([hydratePromise, delayPromise]).then(() => {
          if (openToken !== renderToken || !dialog.open || !targetDetails.isConnected) return;
          if (bodyEl && bodyEl.scrollTop > 0) return;
          requestAnimationFrame(() => {
            if (openToken !== renderToken || !dialog.open || !targetDetails.isConnected) return;
            if (bodyEl && bodyEl.scrollTop > 0) return;
            targetDetails.scrollIntoView({
              behavior: prefersReducedMotion ? "auto" : "smooth",
              block: "start"
            });
          });
        });
      }
      return true;
    },
    close() {
      if (dialog.open) dialog.close();
    }
  };
}
