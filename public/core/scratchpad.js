/**
 * Reusable dual-mode Scratchpad component for Olympiad Arena quiz cards.
 * Supports:
 * - "overlay": transparent canvas layered directly over .oa-qcard (annotate diagrams)
 * - "whiteboard": dedicated blank white canvas panel inside .oa-qcard
 * Retains per-question strokes in memory during Exam Mode navigation.
 */

const PEN_COLORS = [
  { id: "ink", hex: "#1d1546", label: "Hitam" },
  { id: "red", hex: "#e11d48", label: "Merah" },
  { id: "blue", hex: "#0284c7", label: "Biru" },
  { id: "green", hex: "#16a34a", label: "Hijau" }
];

export function mountScratchpad({ cardEl, toggleBtn, audio } = {}) {
  if (!cardEl) {
    return {
      setQuestion() {},
      clearAll() {},
      destroy() {}
    };
  }

  cardEl.classList.add("oa-has-scratchpad");

  let open = false;
  let mode = "overlay"; // "overlay" | "whiteboard"
  let drawEnabled = true; // only relevant in overlay mode
  let activeColor = PEN_COLORS[0].hex;
  let eraser = false;
  let currentQuestionId = "default";
  const strokesByQuestion = new Map(); // qId -> { overlay: Stroke[], whiteboard: Stroke[] }
  let activeStroke = null;
  let activePointerId = null;

  const overlayCanvas = document.createElement("canvas");
  overlayCanvas.className = "oa-scratch-overlay-canvas";
  overlayCanvas.hidden = true;
  overlayCanvas.setAttribute("aria-label", "Kanvas coretan overlay di atas soal");

  const boardWrap = document.createElement("div");
  boardWrap.className = "oa-scratch-board-wrap";
  boardWrap.hidden = true;

  const boardCanvas = document.createElement("canvas");
  boardCanvas.className = "oa-scratch-board-canvas";
  boardCanvas.setAttribute("aria-label", "Papan tulis coretan hitung");
  boardWrap.appendChild(boardCanvas);

  const toolbar = document.createElement("div");
  toolbar.className = "oa-scratch-bar";
  toolbar.hidden = true;
  toolbar.setAttribute("role", "toolbar");
  toolbar.setAttribute("aria-label", "Alat coretan hitung");

  const swatchesHtml = PEN_COLORS.map(
    (c, idx) =>
      `<button type="button" class="oa-scratch-swatch${idx === 0 ? " active" : ""}" data-color="${c.hex}" style="--swatch:${c.hex}" aria-label="Warna ${c.label}" aria-pressed="${idx === 0 ? "true" : "false"}"></button>`
  ).join("");

  toolbar.innerHTML = `
    <div class="oa-scratch-group">
      <button type="button" class="oa-scratch-pill active" data-mode="overlay" aria-pressed="true">Overlay</button>
      <button type="button" class="oa-scratch-pill" data-mode="whiteboard" aria-pressed="false">Papan Tulis</button>
      <button type="button" class="oa-scratch-pill oa-scratch-pass" data-pass-toggle aria-pressed="true" title="Aktifkan atau jeda coretan agar bisa klik soal">✏️ Coret</button>
    </div>
    <div class="oa-scratch-group">
      ${swatchesHtml}
      <button type="button" class="oa-scratch-tool" data-eraser aria-pressed="false" aria-label="Penghapus" title="Penghapus">🧹</button>
      <button type="button" class="oa-scratch-tool" data-undo aria-label="Urungkan coretan" title="Urungkan">↩️</button>
      <button type="button" class="oa-scratch-tool" data-clear aria-label="Hapus semua coretan" title="Bersihkan">🗑️</button>
      <button type="button" class="oa-scratch-tool" data-close aria-label="Tutup coretan" title="Tutup">✕</button>
    </div>
  `;

  const explainEl = cardEl.querySelector(".oa-explain");
  if (explainEl) {
    explainEl.insertAdjacentElement("beforebegin", toolbar);
    explainEl.insertAdjacentElement("beforebegin", boardWrap);
  } else {
    cardEl.appendChild(toolbar);
    cardEl.appendChild(boardWrap);
  }
  cardEl.appendChild(overlayCanvas);

  const modeBtns = Array.from(toolbar.querySelectorAll("[data-mode]"));
  const passBtn = toolbar.querySelector("[data-pass-toggle]");
  const swatchBtns = Array.from(toolbar.querySelectorAll("[data-color]"));
  const eraserBtn = toolbar.querySelector("[data-eraser]");
  const undoBtn = toolbar.querySelector("[data-undo]");
  const clearBtn = toolbar.querySelector("[data-clear]");
  const closeBtn = toolbar.querySelector("[data-close]");

  function getBucket(qId = currentQuestionId) {
    if (!strokesByQuestion.has(qId)) {
      strokesByQuestion.set(qId, { overlay: [], whiteboard: [] });
    }
    return strokesByQuestion.get(qId);
  }

  function activeCanvas() {
    return mode === "overlay" ? overlayCanvas : boardCanvas;
  }

  function activeStrokes() {
    return getBucket()[mode];
  }

  function resizeCanvas(canvas) {
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return false;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const targetW = Math.max(1, Math.round(rect.width * dpr));
    const targetH = Math.max(1, Math.round(rect.height * dpr));
    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
    }
    return true;
  }

  function redraw(canvas = activeCanvas(), list = activeStrokes()) {
    if (!resizeCanvas(canvas)) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    for (const stroke of list) {
      if (!stroke.points || stroke.points.length === 0) continue;
      ctx.save();
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      if (stroke.eraser) {
        ctx.globalCompositeOperation = "destination-out";
        ctx.strokeStyle = "rgba(0,0,0,1)";
        ctx.lineWidth = 18 * dpr;
      } else {
        ctx.globalCompositeOperation = "source-over";
        ctx.strokeStyle = stroke.color;
        ctx.lineWidth = (stroke.width || 3.5) * dpr;
      }
      ctx.beginPath();
      const p0 = stroke.points[0];
      ctx.moveTo(p0.x * w, p0.y * h);
      if (stroke.points.length === 1) {
        ctx.lineTo(p0.x * w + 0.01, p0.y * h + 0.01);
      } else {
        for (let i = 1; i < stroke.points.length; i++) {
          const pt = stroke.points[i];
          ctx.lineTo(pt.x * w, pt.y * h);
        }
      }
      ctx.stroke();
      ctx.restore();
    }
  }

  function syncUi() {
    if (toggleBtn) {
      toggleBtn.classList.toggle("on", open);
      toggleBtn.setAttribute("aria-pressed", String(open));
    }
    toolbar.hidden = !open;
    overlayCanvas.hidden = !(open && mode === "overlay");
    boardWrap.hidden = !(open && mode === "whiteboard");

    overlayCanvas.classList.toggle("is-passthrough", !drawEnabled);
    cardEl.classList.toggle("oa-scratch-overlay-active", open && mode === "overlay" && drawEnabled);

    modeBtns.forEach((btn) => {
      const active = btn.dataset.mode === mode;
      btn.classList.toggle("active", active);
      btn.setAttribute("aria-pressed", String(active));
    });

    if (passBtn) {
      passBtn.hidden = mode !== "overlay";
      passBtn.classList.toggle("active", drawEnabled);
      passBtn.setAttribute("aria-pressed", String(drawEnabled));
      passBtn.textContent = drawEnabled ? "✏️ Coret" : "👆 Klik Soal";
    }

    swatchBtns.forEach((btn) => {
      const active = !eraser && btn.dataset.color === activeColor;
      btn.classList.toggle("active", active);
      btn.setAttribute("aria-pressed", String(active));
    });

    if (eraserBtn) {
      eraserBtn.classList.toggle("active", eraser);
      eraserBtn.setAttribute("aria-pressed", String(eraser));
    }

    if (open) {
      requestAnimationFrame(() => redraw());
    }
  }

  function getNormPoint(canvas, e) {
    const rect = canvas.getBoundingClientRect();
    const x = rect.width > 0 ? (e.clientX - rect.left) / rect.width : 0;
    const y = rect.height > 0 ? (e.clientY - rect.top) / rect.height : 0;
    return {
      x: Math.min(1, Math.max(0, x)),
      y: Math.min(1, Math.max(0, y))
    };
  }

  function bindCanvas(canvas, canvasMode) {
    canvas.addEventListener("pointerdown", (e) => {
      if (!open || mode !== canvasMode) return;
      if (canvasMode === "overlay" && !drawEnabled) return;
      if (e.button !== 0 && e.pointerType === "mouse") return;
      e.preventDefault();
      activePointerId = e.pointerId;
      try {
        canvas.setPointerCapture(e.pointerId);
      } catch {
        // Ignore capture errors on synthetic events
      }
      const pt = getNormPoint(canvas, e);
      activeStroke = {
        color: activeColor,
        width: 3.5,
        eraser,
        points: [pt]
      };
      activeStrokes().push(activeStroke);
      redraw(canvas, activeStrokes());
    });

    canvas.addEventListener("pointermove", (e) => {
      if (!activeStroke || e.pointerId !== activePointerId) return;
      e.preventDefault();
      const pt = getNormPoint(canvas, e);
      const pts = activeStroke.points;
      const prev = pts[pts.length - 1];
      if (!prev || Math.hypot(pt.x - prev.x, pt.y - prev.y) > 0.002) {
        pts.push(pt);
        redraw(canvas, activeStrokes());
      }
    });

    const endStroke = (e) => {
      if (e.pointerId !== activePointerId) return;
      activePointerId = null;
      activeStroke = null;
    };
    canvas.addEventListener("pointerup", endStroke);
    canvas.addEventListener("pointercancel", endStroke);
  }

  bindCanvas(overlayCanvas, "overlay");
  bindCanvas(boardCanvas, "whiteboard");

  const onToggleClick = () => {
    audio?.playSfx?.("click");
    open = !open;
    if (open && mode === "overlay") {
      drawEnabled = true;
    }
    syncUi();
  };
  toggleBtn?.addEventListener("click", onToggleClick);

  modeBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      audio?.playSfx?.("click");
      mode = btn.dataset.mode === "whiteboard" ? "whiteboard" : "overlay";
      if (mode === "overlay") drawEnabled = true;
      syncUi();
    });
  });

  passBtn?.addEventListener("click", () => {
    audio?.playSfx?.("click");
    drawEnabled = !drawEnabled;
    syncUi();
  });

  swatchBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      audio?.playSfx?.("click");
      eraser = false;
      activeColor = btn.dataset.color || PEN_COLORS[0].hex;
      if (mode === "overlay") drawEnabled = true;
      syncUi();
    });
  });

  eraserBtn?.addEventListener("click", () => {
    audio?.playSfx?.("click");
    eraser = !eraser;
    if (mode === "overlay") drawEnabled = true;
    syncUi();
  });

  undoBtn?.addEventListener("click", () => {
    audio?.playSfx?.("click");
    const list = activeStrokes();
    if (list.length > 0) {
      list.pop();
      redraw();
    }
  });

  clearBtn?.addEventListener("click", () => {
    audio?.playSfx?.("click");
    getBucket()[mode] = [];
    redraw();
  });

  closeBtn?.addEventListener("click", () => {
    audio?.playSfx?.("click");
    open = false;
    syncUi();
  });

  let resizeObserver = null;
  if (typeof ResizeObserver === "function") {
    resizeObserver = new ResizeObserver(() => {
      if (open) redraw();
    });
    resizeObserver.observe(cardEl);
  }

  syncUi();

  return {
    setQuestion(qId) {
      currentQuestionId = qId || "default";
      activeStroke = null;
      activePointerId = null;
      if (open) {
        requestAnimationFrame(() => redraw());
      }
    },
    clearAll() {
      strokesByQuestion.clear();
      activeStroke = null;
      activePointerId = null;
      if (open) redraw();
    },
    destroy() {
      resizeObserver?.disconnect();
      toggleBtn?.removeEventListener("click", onToggleClick);
      toolbar.remove();
      boardWrap.remove();
      overlayCanvas.remove();
      cardEl.classList.remove("oa-has-scratchpad", "oa-scratch-overlay-active");
    }
  };
}
