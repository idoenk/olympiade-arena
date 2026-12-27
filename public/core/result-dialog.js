/**
 * Reusable Result <dialog> component shared across all subject game screens.
 * Handles accessible modal semantics, star clamping, and subject-specific
 * titles, summaries, and map navigation labels.
 */

import { formatNumber } from "./progress-store.js";

const DEFAULT_TITLES = {
  default: "Misi Selesai!",
  completed: "Hore! Misi Selesai!",
  retry: "Ayo Coba Lagi!",
  timedOut: "⏰ Waktu Habis!"
};

function defaultFormatSummary({ timedOut, correctCount, total, score }) {
  const scoreText = formatNumber(score);
  return timedOut
    ? `Waktu habis! Kamu menjawab benar ${correctCount} dari ${total} soal dengan skor ${scoreText}.`
    : `Kamu menjawab benar ${correctCount} dari ${total} soal dengan skor ${scoreText}!`;
}

function formatMinutesLabel(sec) {
  const mins = Math.floor(Math.max(0, sec) / 60);
  const rem = Math.max(0, sec) % 60;
  if (mins > 0 && rem > 0) return `${mins} mnt ${rem} dtk`;
  if (mins > 0) return `${mins} menit`;
  return `${rem} detik`;
}

function buildDialogMarkup() {
  return `
    <h3 id="resTitle" tabindex="-1" autofocus></h3>
    <div class="result-stars" id="resStars" role="img" aria-label="3 dari 3 bintang">⭐⭐⭐</div>
    <p id="resSummary" class="result-summary"></p>
    <div class="oa-res-reward" id="resRewardBox" hidden></div>
    <div class="oa-result-primary">
      <a class="oa-btn oa-res-reward-btn" id="resRewardBtn" href="../../reward/" hidden>🏎️ Buka Ruang Hadiah</a>
      <button type="button" class="oa-btn" id="replayBtn"></button>
    </div>
    <div class="oa-result-actions">
      <div class="oa-result-nav">
        <a class="oa-alt oa-alt-gh" id="resHomeLink" href="../../">🏠</a>
        <button type="button" class="oa-alt" id="resMapBtn"></button>
      </div>
      <button type="button" class="oa-alt" id="resReportBtn" hidden></button>
    </div>
  `;
}

/**
 * Mounts (or reuses) the shared Result <dialog> in document.body and wires its actions.
 * @param {object} options
 * @param {object} [options.titles]
 * @param {string} [options.titles.default]
 * @param {string} [options.titles.completed]
 * @param {string} [options.titles.retry]
 * @param {string} [options.titles.timedOut]
 * @param {string} [options.replayLabel]
 * @param {string} [options.mapLabel]
 * @param {string} [options.reportLabel]
 * @param {string} [options.homeHref]
 * @param {string} [options.homeLabel]
 * @param {(result: object) => string} [options.formatSummary]
 * @param {() => void} [options.onReplay]
 * @param {() => void} [options.onBackToMap]
 * @param {(info: { sessionId: string | null, result: object | null, triggerEl: HTMLButtonElement }) => void} [options.onReport]
 */
export function mountResultDialog({
  titles = {},
  replayLabel = "Main Lagi",
  mapLabel = "Buka Peta",
  reportLabel = "Laporan",
  homeHref = "../../",
  rewardHref = "../../reward/",
  homeLabel = "Kembali ke Beranda",
  store = null,
  formatSummary,
  onReplay,
  onBackToMap,
  onReport
} = {}) {
  const resolvedTitles = { ...DEFAULT_TITLES, ...titles };
  const summaryFormatter = typeof formatSummary === "function" ? formatSummary : defaultFormatSummary;

  let dialog = document.getElementById("resultDialog");
  if (!dialog) {
    dialog = document.createElement("dialog");
    dialog.id = "resultDialog";
    dialog.className = "oa-dialog";
    dialog.setAttribute("closedby", "closerequest");
    dialog.setAttribute("aria-labelledby", "resTitle");
    dialog.setAttribute("aria-describedby", "resSummary");
    dialog.innerHTML = buildDialogMarkup();
    document.body.appendChild(dialog);
  }

  const byId = (id) => dialog.querySelector(`#${id}`);
  const titleEl = byId("resTitle");
  const starsEl = byId("resStars");
  const summaryEl = byId("resSummary");
  const rewardBox = byId("resRewardBox");
  const rewardBtn = byId("resRewardBtn");
  const replayBtn = byId("replayBtn");
  const mapBtn = byId("resMapBtn");
  const homeLink = byId("resHomeLink");
  const reportBtn = byId("resReportBtn");

  let lastResult = null;

  titleEl.textContent = resolvedTitles.default;
  replayBtn.textContent = replayLabel;
  mapBtn.textContent = mapLabel;
  homeLink.setAttribute("href", homeHref);
  homeLink.setAttribute("aria-label", homeLabel);
  homeLink.setAttribute("title", homeLabel);
  if (rewardBtn) {
    rewardBtn.setAttribute("href", rewardHref);
  }

  if (reportBtn) {
    const hasReportHandler = typeof onReport === "function";
    reportBtn.textContent = reportLabel;
    reportBtn.hidden = !hasReportHandler;
    reportBtn.addEventListener("click", () => {
      if (!hasReportHandler) return;
      onReport({
        sessionId: lastResult?.sessionId || null,
        result: lastResult,
        triggerEl: reportBtn
      });
    });
  }

  replayBtn.addEventListener("click", () => {
    if (dialog.open) dialog.close();
    onReplay?.();
  });

  mapBtn.addEventListener("click", () => {
    if (dialog.open) dialog.close();
    onBackToMap?.();
  });

  return {
    dialog,
    open(result = {}) {
      lastResult = result;
      const {
        completed = false,
        timedOut = false,
        score = 0,
        stars = 0,
        correctCount = 0,
        total = 0,
        rewardSummary = null
      } = result;
      const safeStars = Math.max(0, Math.min(3, Number.parseInt(stars, 10) || 0));

      titleEl.textContent = timedOut
        ? resolvedTitles.timedOut
        : completed
          ? resolvedTitles.completed
          : resolvedTitles.retry;
      starsEl.textContent = "⭐".repeat(safeStars) + "☆".repeat(3 - safeStars);
      starsEl.setAttribute("aria-label", `${safeStars} dari 3 bintang`);
      summaryEl.textContent = summaryFormatter({
        completed,
        timedOut,
        score,
        stars: safeStars,
        correctCount,
        total
      });

      if (rewardBox) {
        if (rewardSummary) {
          const lines = [
            `🪙 +${formatNumber(rewardSummary.coinsEarned)} Koin (Total: ${formatNumber(rewardSummary.totalCoins)})`
          ];
          if (rewardSummary.rewardEnabled) {
            if (rewardSummary.qualified && rewardSummary.ticketEarnedSec > 0) {
              if (
                typeof rewardSummary.dailyRemainingSeconds === "number" &&
                rewardSummary.dailyRemainingSeconds <= 0
              ) {
                lines.push(
                  `🎟️ +${formatMinutesLabel(rewardSummary.ticketEarnedSec)} Tiket disimpan untuk besok (kuota harian hari ini sudah habis · akurasi first-try ${rewardSummary.accuracyPct}%).`
                );
              } else {
                lines.push(
                  `🎟️ +${formatMinutesLabel(rewardSummary.ticketEarnedSec)} Tiket Ruang Hadiah! (Akurasi first-try ${rewardSummary.accuracyPct}%)`
                );
              }
            } else if (rewardSummary.reason === "min_questions") {
              lines.push(
                `🎟️ Tiket belum cair: butuh minimal ${rewardSummary.minQuestions} soal per sesi.`
              );
            } else if (rewardSummary.reason === "min_accuracy") {
              lines.push(
                `🎟️ Tiket belum cair: akurasi first-try ${rewardSummary.accuracyPct}% (butuh min. ${rewardSummary.minAccuracy}%).`
              );
            } else if (rewardSummary.reason === "incomplete") {
              lines.push("🎟️ Selesaikan seluruh soal sesi untuk mencairkan Tiket Waktu.");
            }
          }
          rewardBox.replaceChildren();
          lines.forEach((line) => {
            const p = document.createElement("p");
            p.textContent = line;
            rewardBox.appendChild(p);
          });
          rewardBox.hidden = false;
        } else {
          rewardBox.replaceChildren();
          rewardBox.hidden = true;
        }
      }

      if (rewardBtn) {
        store?.reload?.();
        const status = store?.getRewardStatus?.() || null;
        const canPlayReward = Boolean(
          status && status.rewardEnabled && status.playableSeconds > 0
        );
        rewardBtn.hidden = !canPlayReward;
        if (canPlayReward) {
          rewardBtn.textContent = `🏎️ Ruang Hadiah (${formatMinutesLabel(status.playableSeconds)})`;
        }
      }

      if (!dialog.open) {
        dialog.showModal();
      }
      dialog.scrollTop = 0;
    },
    close() {
      if (dialog.open) dialog.close();
    }
  };
}
