/**
 * Reusable, caller-aware Player Report <dialog> component.
 * Displays stored player stats, mastery accuracy, per-subject progress,
 * and played pack scores. Supports optional `returnTo` referrer hand-off
 * so closing the report can automatically reopen the calling dialog.
 */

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

function buildDialogMarkup() {
  return `
    <div class="oa-dialog-header oa-dialog-header-left-align">
      <h3 id="playerReportTitle" tabindex="-1" autofocus>📊 Laporan Pemain</h3>
      <button type="button" class="oa-gh oa-dialog-close" data-close-dialog aria-label="Tutup laporan pemain" title="Tutup">✕</button>
    </div>
    <div class="oa-dialog-body oa-report-body" id="playerReportBody">
      <section class="oa-report-hero" id="reportPlayerHero" aria-label="Identitas pemain"></section>
      <section class="oa-report-kpis" id="reportKpis" aria-label="Ringkasan capaian"></section>
      <section class="oa-report-section" aria-labelledby="reportSubjectsHeading">
        <h4 id="reportSubjectsHeading" class="oa-report-heading">Progres per Bidang</h4>
        <div class="oa-report-subjects" id="reportSubjects"></div>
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
  `;
}

/**
 * Mounts (or reuses) the shared Player Report <dialog> in document.body.
 * @param {object} options
 * @param {import("./progress-store.js").ProgressStore} options.store
 * @param {{ playSfx?: (name: string) => void }} [options.audio]
 * @param {object | null} [options.catalog]
 * @param {() => object | null} [options.getCatalog]
 */
export function mountPlayerReportDialog({ store, audio, catalog = null, getCatalog } = {}) {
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

  const titleEl = dialog.querySelector("#playerReportTitle");
  const bodyEl = dialog.querySelector("#playerReportBody");
  const heroEl = dialog.querySelector("#reportPlayerHero");
  const kpisEl = dialog.querySelector("#reportKpis");
  const subjectsEl = dialog.querySelector("#reportSubjects");
  const filtersEl = dialog.querySelector("#reportSubjectFilters");
  const packsEl = dialog.querySelector("#reportPacksList");
  const closeBtn = dialog.querySelector("#reportCloseBtn");

  wireDialogDismiss(dialog);

  let activeSession = null;
  let currentReport = null;
  let activeSubjectFilter = "all";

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
        const metaLine = [subjMeta.label, ...badges].filter(Boolean).join(" · ");
        return `
          <article class="oa-report-pack oa-report-pack-${escapeHtml(shard.subject)}">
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
          </article>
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

  const renderReport = (report) => {
    currentReport = report;
    const { player, summary, subjects } = report;
    const isActivePlayer = store.getCurrentPlayer()?.id === player.id;

    // titleEl.textContent = `📊 Laporan ${player.name}`;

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

    renderPlayedPacks();
  };

  dialog.addEventListener("close", () => {
    const session = activeSession;
    activeSession = null;
    activeSubjectFilter = "all";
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
     * Opens the report dialog for a player with optional referrer return hand-off.
     * @param {object} [opts]
     * @param {string} [opts.playerId]
     * @param {object | null} [opts.catalog]
     * @param {HTMLDialogElement | { dialog?: HTMLDialogElement, reopen?: () => void, focusEl?: HTMLElement | null } | null} [opts.returnTo]
     * @param {(info: { playerId: string, returned: boolean }) => void} [opts.onClose]
     */
    open({ playerId, catalog: catalogOverride, returnTo = null, onClose = null } = {}) {
      store.reload();
      const resolvedCatalog =
        catalogOverride ?? (typeof getCatalog === "function" ? getCatalog() : catalog) ?? null;
      const report = store.getPlayerReport(playerId ?? store.getCurrentPlayer()?.id, resolvedCatalog);
      if (!report) return false;

      const normalizedReturn = normalizeReturnTo(returnTo);
      activeSession = {
        playerId: report.player.id,
        returnTo: normalizedReturn,
        onClose: typeof onClose === "function" ? onClose : null
      };
      activeSubjectFilter = "all";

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
      return true;
    },
    close() {
      if (dialog.open) dialog.close();
    }
  };
}
