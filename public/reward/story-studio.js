/**
 * Multi-page Story & Drawing Studio backed by IndexedDB (StoryStore).
 * Supports freehand drawing, scene backgrounds, draggable/scalable stickers
 * (including the player's 3D car snapshot), speech bubbles, sentence starters,
 * storybook reader preview, and PNG export.
 */

const SCENE_BACKGROUNDS = [
  { id: "track", label: "🏁 Sirkuit", sky: "#38bdf8", ground: "#ff7a00", accent: "#ffd23f" },
  { id: "jungle", label: "🌴 Rimba", sky: "#60a5fa", ground: "#4ade80", accent: "#166534" },
  { id: "desert", label: "🏜️ Gurun", sky: "#fb923c", ground: "#fcd34d", accent: "#b45309" },
  { id: "beach", label: "🏖️ Pantai", sky: "#38bdf8", ground: "#fde68a", accent: "#0284c7" },
  { id: "castle", label: "🏰 Kastil", sky: "#312e81", ground: "#4c1d95", accent: "#f472b6" },
  { id: "blank", label: "📄 Polos", sky: "#ffffff", ground: "#ffffff", accent: "#e2e8f0" }
];

const DRAW_COLORS = [
  "#1d1546",
  "#e53935",
  "#ff7a00",
  "#ffd23f",
  "#22b45a",
  "#0284c7",
  "#9c27b0",
  "#ffffff"
];

const STICKER_PRESETS = [
  { kind: "emoji", label: "🦖", title: "Dino" },
  { kind: "emoji", label: "🦕", title: "Brachio" },
  { kind: "emoji", label: "🏆", title: "Piala" },
  { kind: "emoji", label: "🏁", title: "Bendera" },
  { kind: "emoji", label: "⚡", title: "Nitro" },
  { kind: "emoji", label: "⭐", title: "Bintang" },
  { kind: "emoji", label: "🌴", title: "Pohon" },
  { kind: "emoji", label: "🌋", title: "Gunung" }
];

const SENTENCE_STARTERS = [
  "Mobilku melaju kencang melewati ",
  "Tiba-tiba muncul dino ramah di ",
  "Dengan putaran 360°, mobilku ",
  "Akhirnya kami menang dan merayakan di garis finis!"
];

const FALLBACK_CAR_SVG =
  "data:image/svg+xml;utf8," +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 100"><rect x="18" y="42" width="124" height="30" rx="12" fill="#e53935" stroke="#13204a" stroke-width="5"/><path d="M44 42l16-22h42l18 22z" fill="#38bdf8" stroke="#13204a" stroke-width="5"/><circle cx="46" cy="74" r="14" fill="#1f2937" stroke="#fff" stroke-width="4"/><circle cx="114" cy="74" r="14" fill="#1f2937" stroke="#fff" stroke-width="4"/></svg>'
  );

function drawSceneBackground(ctx, w, h, bgId) {
  const bg = SCENE_BACKGROUNDS.find((b) => b.id === bgId) || SCENE_BACKGROUNDS[0];
  if (bg.id === "blank") {
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, w, h);
    return;
  }
  const grad = ctx.createLinearGradient(0, 0, 0, h * 0.65);
  grad.addColorStop(0, bg.sky);
  grad.addColorStop(1, "#ffffff");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h * 0.65);

  ctx.fillStyle = bg.ground;
  ctx.fillRect(0, h * 0.62, w, h * 0.38);

  if (bg.id === "track") {
    ctx.fillStyle = "#ffffff";
    for (let x = 20; x < w; x += 70) {
      ctx.fillRect(x, h * 0.79, 38, 8);
    }
  } else if (bg.id === "beach") {
    ctx.fillStyle = "#0ea5e9";
    ctx.fillRect(0, h * 0.54, w, h * 0.14);
  } else if (bg.id === "castle") {
    ctx.fillStyle = "#fef08a";
    ctx.beginPath();
    ctx.arc(w * 0.84, h * 0.2, 26, 0, Math.PI * 2);
    ctx.fill();
  }
}

export function mountStoryStudio({ container, store, storyStore, audio } = {}) {
  if (!container || !storyStore) {
    return {
      setCarSnapshot() {},
      flushSave: async () => {},
      reloadPlayer: async () => {},
      destroy() {}
    };
  }

  container.innerHTML = `
    <div class="rw-st-wrap">
      <div class="rw-st-top">
        <div class="rw-st-book-row">
          <label class="visually-hidden" for="rwBookTitle">Judul Buku Cerita</label>
          <input id="rwBookTitle" class="rw-book-title" type="text" maxlength="60" placeholder="Judul Buku Ceritaku...">
          <button type="button" class="oa-gh rw-st-btn" id="rwReadBookBtn">📖 Baca Buku</button>
          <button type="button" class="oa-gh rw-st-btn" id="rwExportPngBtn">💾 Simpan PNG</button>
        </div>
        <div class="rw-st-pages-row">
          <div class="rw-page-pills" id="rwPagePills"></div>
          <button type="button" class="oa-gh rw-st-btn" id="rwAddPageBtn">＋ Halaman</button>
          <button type="button" class="oa-gh rw-st-btn" id="rwDelPageBtn" title="Hapus halaman ini">🗑️</button>
        </div>
      </div>

      <div class="rw-st-workspace">
        <div class="rw-st-tools">
          <div class="rw-tool-group">
            <span class="rw-tool-label">Latar:</span>
            <div class="rw-chip-row" id="rwBgRow"></div>
          </div>
          <div class="rw-tool-group">
            <span class="rw-tool-label">Kuas:</span>
            <div class="rw-chip-row" id="rwColorRow"></div>
            <button type="button" class="rw-mini-btn active" data-size="4">Tipis</button>
            <button type="button" class="rw-mini-btn" data-size="9">Sedang</button>
            <button type="button" class="rw-mini-btn" data-size="16">Tebal</button>
            <button type="button" class="rw-mini-btn" id="rwEraserBtn">🧹 Hapus</button>
            <button type="button" class="rw-mini-btn" id="rwUndoBtn">↩️ Undo</button>
            <button type="button" class="rw-mini-btn" id="rwClearDrawBtn">Bersihkan</button>
          </div>
          <div class="rw-tool-group">
            <span class="rw-tool-label">Stiker:</span>
            <div class="rw-chip-row" id="rwStickerRow"></div>
          </div>
        </div>

        <div class="rw-stage-card" id="rwStageCard">
          <canvas class="rw-bg-canvas" id="rwBgCanvas" width="800" height="480"></canvas>
          <canvas class="rw-draw-canvas" id="rwDrawCanvas" width="800" height="480"></canvas>
          <div class="rw-sticker-layer" id="rwStickerLayer"></div>
        </div>

        <div class="rw-sticker-edit" id="rwStickerEdit" hidden>
          <span id="rwStickerSelLabel">Stiker dipilih</span>
          <div class="rw-chip-row">
            <input id="rwBubbleTextInput" type="text" maxlength="48" placeholder="Teks balon kata..." hidden>
            <button type="button" class="rw-mini-btn" id="rwStickerBigger">➕ Besar</button>
            <button type="button" class="rw-mini-btn" id="rwStickerSmaller">➖ Kecil</button>
            <button type="button" class="rw-mini-btn" id="rwStickerDelete">🗑️ Hapus</button>
          </div>
        </div>

        <div class="rw-caption-box">
          <div class="rw-caption-head">
            <label for="rwCaptionInput">✍️ Cerita Halaman Ini:</label>
            <span class="rw-save-badge" id="rwSaveBadge">Tersimpan</span>
          </div>
          <textarea id="rwCaptionInput" rows="2" maxlength="400" placeholder="Tulis cerita petualangan mobilmu di sini..."></textarea>
          <div class="rw-starters" id="rwStarters">
            <span class="rw-tool-label">💡 Ide Kalimat:</span>
          </div>
        </div>
      </div>

      <!-- Storybook Reader Dialog -->
      <dialog class="oa-dialog oa-dialog-shell rw-reader-dialog" id="rwReader" closedby="any" aria-labelledby="rwReaderTitle">
        <div class="oa-dialog-header oa-dialog-header-left-align">
          <h3 id="rwReaderTitle" tabindex="-1">Buku Cerita</h3>
          <button type="button" class="oa-gh oa-dialog-close" id="rwReaderClose" aria-label="Tutup buku cerita">✕</button>
        </div>
        <div class="oa-dialog-body">
          <div class="rw-reader-stage" id="rwReaderStage"></div>
          <p class="rw-reader-caption" id="rwReaderCaption"></p>
        </div>
        <div class="oa-dialog-footer">
          <button type="button" class="oa-gh" id="rwReaderPrev">⬅ Sebelumnya</button>
          <span id="rwReaderPageNum">1 / 1</span>
          <button type="button" class="oa-gh" id="rwReaderNext">Berikutnya ➡</button>
        </div>
      </dialog>
    </div>
  `;

  const bookTitleInput = container.querySelector("#rwBookTitle");
  const readBookBtn = container.querySelector("#rwReadBookBtn");
  const exportPngBtn = container.querySelector("#rwExportPngBtn");
  const pagePillsEl = container.querySelector("#rwPagePills");
  const addPageBtn = container.querySelector("#rwAddPageBtn");
  const delPageBtn = container.querySelector("#rwDelPageBtn");
  const bgRowEl = container.querySelector("#rwBgRow");
  const colorRowEl = container.querySelector("#rwColorRow");
  const sizeBtns = Array.from(container.querySelectorAll("[data-size]"));
  const eraserBtn = container.querySelector("#rwEraserBtn");
  const undoBtn = container.querySelector("#rwUndoBtn");
  const clearDrawBtn = container.querySelector("#rwClearDrawBtn");
  const stickerRowEl = container.querySelector("#rwStickerRow");
  const stageCard = container.querySelector("#rwStageCard");
  const bgCanvas = container.querySelector("#rwBgCanvas");
  const drawCanvas = container.querySelector("#rwDrawCanvas");
  const stickerLayer = container.querySelector("#rwStickerLayer");
  const stickerEditBar = container.querySelector("#rwStickerEdit");
  const stickerSelLabel = container.querySelector("#rwStickerSelLabel");
  const bubbleTextInput = container.querySelector("#rwBubbleTextInput");
  const stickerBiggerBtn = container.querySelector("#rwStickerBigger");
  const stickerSmallerBtn = container.querySelector("#rwStickerSmaller");
  const stickerDeleteBtn = container.querySelector("#rwStickerDelete");
  const captionInput = container.querySelector("#rwCaptionInput");
  const saveBadge = container.querySelector("#rwSaveBadge");
  const startersEl = container.querySelector("#rwStarters");

  const readerEl = container.querySelector("#rwReader");
  const readerTitleEl = container.querySelector("#rwReaderTitle");
  const readerStageEl = container.querySelector("#rwReaderStage");
  const readerCaptionEl = container.querySelector("#rwReaderCaption");
  const readerPageNumEl = container.querySelector("#rwReaderPageNum");
  const readerPrevBtn = container.querySelector("#rwReaderPrev");
  const readerNextBtn = container.querySelector("#rwReaderNext");
  const readerCloseBtn = container.querySelector("#rwReaderClose");

  const bgCtx = bgCanvas.getContext("2d");
  const drawCtx = drawCanvas.getContext("2d");

  let playerId = store.getCurrentPlayer()?.id || "guest-1";
  let book = null;
  let pages = [];
  let currentPageIdx = 0;
  let carSnapshotUrl = FALLBACK_CAR_SVG;
  let activeColor = DRAW_COLORS[0];
  let brushSize = 4;
  let eraser = false;
  let undoStack = [];
  let selectedStickerId = null;
  let saveTimer = null;
  let dirty = false;
  let readerIdx = 0;

  function currentPage() {
    return pages[currentPageIdx] || null;
  }

  function markDirty() {
    dirty = true;
    saveBadge.textContent = "Menyimpan...";
    if (saveTimer) clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
      flushSave();
    }, 450);
  }

  async function flushSave() {
    if (saveTimer) {
      clearTimeout(saveTimer);
      saveTimer = null;
    }
    const page = currentPage();
    if (!page) return;
    if (dirty) {
      page.drawingDataUrl = drawCanvas.toDataURL("image/png");
      page.caption = captionInput.value;
      await storyStore.savePage(page);
      if (book) {
        book.title = bookTitleInput.value.trim() || "Buku Cerita Balapanku";
        await storyStore.saveBook(book);
      }
      dirty = false;
    }
    saveBadge.textContent = "Tersimpan ✓";
  }

  function pushUndo() {
    try {
      const snap = drawCtx.getImageData(0, 0, drawCanvas.width, drawCanvas.height);
      undoStack.push(snap);
      if (undoStack.length > 20) undoStack.shift();
    } catch {
      // Ignore
    }
  }

  function renderBackground() {
    const page = currentPage();
    drawSceneBackground(bgCtx, bgCanvas.width, bgCanvas.height, page?.bgId || "track");
    bgRowEl.querySelectorAll("[data-bg]").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.bg === (page?.bgId || "track"));
    });
  }

  function syncStickerSelection() {
    const page = currentPage();
    const selectedObj = page?.stickers.find((s) => s.id === selectedStickerId) || null;
    stickerLayer.querySelectorAll(".rw-sticker-item").forEach((node) => {
      node.classList.toggle("selected", node.dataset.sid === selectedStickerId);
    });

    if (selectedObj) {
      stickerEditBar.hidden = false;
      stickerSelLabel.textContent =
        selectedObj.kind === "car"
          ? "Mobil 3D"
          : selectedObj.kind === "bubble"
            ? "Balon Kata"
            : `Stiker ${selectedObj.label}`;
      bubbleTextInput.hidden = selectedObj.kind !== "bubble";
      if (selectedObj.kind === "bubble") {
        bubbleTextInput.value = selectedObj.text || "";
      }
    } else {
      stickerEditBar.hidden = true;
    }
  }

  function renderStickers() {
    const page = currentPage();
    stickerLayer.replaceChildren();
    if (!page) {
      syncStickerSelection();
      return;
    }

    for (const st of page.stickers) {
      const el = document.createElement("div");
      el.className = `rw-sticker-item${st.id === selectedStickerId ? " selected" : ""}`;
      el.style.left = `${st.x}%`;
      el.style.top = `${st.y}%`;
      el.style.transform = `translate(-50%, -50%) scale(${st.scale || 1})`;
      el.dataset.sid = st.id;

      if (st.kind === "car") {
        const img = document.createElement("img");
        img.src = st.src || carSnapshotUrl || FALLBACK_CAR_SVG;
        img.alt = "Mobil 3D";
        img.draggable = false;
        el.appendChild(img);
      } else if (st.kind === "bubble") {
        el.classList.add("is-bubble");
        el.textContent = st.text || "Vroom!";
      } else {
        el.classList.add("is-emoji");
        el.textContent = st.label || "⭐";
      }

      let dragStart = null;
      el.addEventListener("pointerdown", (e) => {
        if (e.button !== 0 && e.pointerType === "mouse") return;
        e.stopPropagation();
        e.preventDefault();
        selectedStickerId = st.id;
        syncStickerSelection();
        const rect = stickerLayer.getBoundingClientRect();
        dragStart = {
          pointerId: e.pointerId,
          startX: e.clientX,
          startY: e.clientY,
          origX: st.x,
          origY: st.y,
          w: rect.width || 1,
          h: rect.height || 1,
          moved: false
        };
        el.classList.add("dragging");
        try {
          el.setPointerCapture(e.pointerId);
        } catch {
          // Ignore
        }
      });
      el.addEventListener("pointermove", (e) => {
        if (!dragStart || e.pointerId !== dragStart.pointerId) return;
        const dx = e.clientX - dragStart.startX;
        const dy = e.clientY - dragStart.startY;
        if (dx !== 0 || dy !== 0) dragStart.moved = true;
        const dxPct = (dx / dragStart.w) * 100;
        const dyPct = (dy / dragStart.h) * 100;
        st.x = Math.min(94, Math.max(6, dragStart.origX + dxPct));
        st.y = Math.min(92, Math.max(8, dragStart.origY + dyPct));
        el.style.left = `${st.x}%`;
        el.style.top = `${st.y}%`;
      });
      const endStickerDrag = (e) => {
        if (!dragStart || e.pointerId !== dragStart.pointerId) return;
        const didMove = dragStart.moved;
        dragStart = null;
        el.classList.remove("dragging");
        try {
          if (el.hasPointerCapture?.(e.pointerId)) {
            el.releasePointerCapture(e.pointerId);
          }
        } catch {
          // Ignore
        }
        if (didMove) markDirty();
      };
      el.addEventListener("pointerup", endStickerDrag);
      el.addEventListener("pointercancel", endStickerDrag);
      el.addEventListener("lostpointercapture", endStickerDrag);

      stickerLayer.appendChild(el);
    }

    syncStickerSelection();
  }

  function loadPageIntoEditor(idx) {
    currentPageIdx = Math.max(0, Math.min(pages.length - 1, idx));
    const page = currentPage();
    selectedStickerId = null;
    undoStack = [];
    renderPagePills();
    renderBackground();
    drawCtx.clearRect(0, 0, drawCanvas.width, drawCanvas.height);
    if (page?.drawingDataUrl) {
      const img = new Image();
      img.onload = () => {
        drawCtx.clearRect(0, 0, drawCanvas.width, drawCanvas.height);
        drawCtx.drawImage(img, 0, 0, drawCanvas.width, drawCanvas.height);
      };
      img.src = page.drawingDataUrl;
    }
    captionInput.value = page?.caption || "";
    renderStickers();
    delPageBtn.disabled = pages.length <= 1;
  }

  function renderPagePills() {
    pagePillsEl.replaceChildren();
    pages.forEach((p, idx) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `rw-page-pill${idx === currentPageIdx ? " active" : ""}`;
      btn.textContent = `Hal ${idx + 1}`;
      btn.addEventListener("click", async () => {
        if (idx === currentPageIdx) return;
        audio?.playSfx?.("click");
        await flushSave();
        loadPageIntoEditor(idx);
      });
      pagePillsEl.appendChild(btn);
    });
  }

  // Build static toolbars
  SCENE_BACKGROUNDS.forEach((bg) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "rw-mini-btn";
    btn.dataset.bg = bg.id;
    btn.textContent = bg.label;
    btn.addEventListener("click", () => {
      const page = currentPage();
      if (!page) return;
      audio?.playSfx?.("click");
      page.bgId = bg.id;
      renderBackground();
      markDirty();
    });
    bgRowEl.appendChild(btn);
  });

  DRAW_COLORS.forEach((hex, idx) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = `rw-color-swatch${idx === 0 ? " active" : ""}`;
    btn.style.background = hex;
    btn.dataset.color = hex;
    btn.setAttribute("aria-label", `Warna ${hex}`);
    btn.addEventListener("click", () => {
      audio?.playSfx?.("click");
      eraser = false;
      activeColor = hex;
      eraserBtn.classList.remove("active");
      colorRowEl.querySelectorAll(".rw-color-swatch").forEach((s) => {
        s.classList.toggle("active", s.dataset.color === hex);
      });
    });
    colorRowEl.appendChild(btn);
  });

  sizeBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      audio?.playSfx?.("click");
      brushSize = Number.parseInt(btn.dataset.size, 10) || 4;
      sizeBtns.forEach((b) => b.classList.toggle("active", b === btn));
    });
  });

  eraserBtn.addEventListener("click", () => {
    audio?.playSfx?.("click");
    eraser = !eraser;
    eraserBtn.classList.toggle("active", eraser);
  });

  undoBtn.addEventListener("click", () => {
    audio?.playSfx?.("click");
    if (undoStack.length > 0) {
      const snap = undoStack.pop();
      drawCtx.putImageData(snap, 0, 0);
      markDirty();
    }
  });

  clearDrawBtn.addEventListener("click", () => {
    audio?.playSfx?.("click");
    pushUndo();
    drawCtx.clearRect(0, 0, drawCanvas.width, drawCanvas.height);
    markDirty();
  });

  function addSticker(sticker) {
    const page = currentPage();
    if (!page) return;
    audio?.playSfx?.("click");
    const id = `st-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`;
    const item = {
      id,
      x: 50 + (Math.random() * 16 - 8),
      y: 52 + (Math.random() * 14 - 7),
      scale: 1,
      ...sticker
    };
    page.stickers.push(item);
    selectedStickerId = id;
    renderStickers();
    markDirty();
  }

  const carStickerBtn = document.createElement("button");
  carStickerBtn.type = "button";
  carStickerBtn.className = "rw-mini-btn";
  carStickerBtn.textContent = "🏎️ Mobilku";
  carStickerBtn.addEventListener("click", () => {
    addSticker({ kind: "car", src: carSnapshotUrl || FALLBACK_CAR_SVG });
  });
  stickerRowEl.appendChild(carStickerBtn);

  const bubbleStickerBtn = document.createElement("button");
  bubbleStickerBtn.type = "button";
  bubbleStickerBtn.className = "rw-mini-btn";
  bubbleStickerBtn.textContent = "💬 Balon Kata";
  bubbleStickerBtn.addEventListener("click", () => {
    addSticker({ kind: "bubble", text: "Vroom! Ayo balapan!" });
  });
  stickerRowEl.appendChild(bubbleStickerBtn);

  STICKER_PRESETS.forEach((st) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "rw-mini-btn";
    btn.textContent = st.label;
    btn.title = st.title;
    btn.addEventListener("click", () => addSticker({ kind: "emoji", label: st.label }));
    stickerRowEl.appendChild(btn);
  });

  SENTENCE_STARTERS.forEach((phrase) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "rw-starter-chip";
    btn.textContent = phrase.trim();
    btn.addEventListener("click", () => {
      audio?.playSfx?.("click");
      const cur = captionInput.value;
      captionInput.value = cur ? `${cur.trimEnd()} ${phrase}` : phrase;
      captionInput.focus();
      markDirty();
    });
    startersEl.appendChild(btn);
  });

  // Drawing pointer events
  let drawing = false;
  let drawPointerId = null;
  let lastPt = null;

  function canvasPoint(e) {
    const rect = drawCanvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / (rect.width || 1)) * drawCanvas.width,
      y: ((e.clientY - rect.top) / (rect.height || 1)) * drawCanvas.height
    };
  }

  drawCanvas.addEventListener("pointerdown", (e) => {
    if (e.button !== 0 && e.pointerType === "mouse") return;
    e.preventDefault();
    selectedStickerId = null;
    syncStickerSelection();
    pushUndo();
    drawing = true;
    drawPointerId = e.pointerId;
    try {
      drawCanvas.setPointerCapture(e.pointerId);
    } catch {
      // Ignore
    }
    lastPt = canvasPoint(e);
    drawCtx.save();
    drawCtx.lineCap = "round";
    drawCtx.lineJoin = "round";
    drawCtx.globalCompositeOperation = eraser ? "destination-out" : "source-over";
    drawCtx.strokeStyle = eraser ? "rgba(0,0,0,1)" : activeColor;
    drawCtx.lineWidth = eraser ? brushSize * 2.4 : brushSize;
    drawCtx.beginPath();
    drawCtx.moveTo(lastPt.x, lastPt.y);
    drawCtx.lineTo(lastPt.x + 0.01, lastPt.y + 0.01);
    drawCtx.stroke();
    drawCtx.restore();
  });

  drawCanvas.addEventListener("pointermove", (e) => {
    if (!drawing || e.pointerId !== drawPointerId) return;
    e.preventDefault();
    const pt = canvasPoint(e);
    drawCtx.save();
    drawCtx.lineCap = "round";
    drawCtx.lineJoin = "round";
    drawCtx.globalCompositeOperation = eraser ? "destination-out" : "source-over";
    drawCtx.strokeStyle = eraser ? "rgba(0,0,0,1)" : activeColor;
    drawCtx.lineWidth = eraser ? brushSize * 2.4 : brushSize;
    drawCtx.beginPath();
    drawCtx.moveTo(lastPt.x, lastPt.y);
    drawCtx.lineTo(pt.x, pt.y);
    drawCtx.stroke();
    drawCtx.restore();
    lastPt = pt;
  });

  const endDraw = (e) => {
    if (!drawing || e.pointerId !== drawPointerId) return;
    drawing = false;
    drawPointerId = null;
    lastPt = null;
    markDirty();
  };
  drawCanvas.addEventListener("pointerup", endDraw);
  drawCanvas.addEventListener("pointercancel", endDraw);

  // Sticker edit controls
  bubbleTextInput.addEventListener("input", () => {
    const page = currentPage();
    const st = page?.stickers.find((s) => s.id === selectedStickerId);
    if (!st || st.kind !== "bubble") return;
    st.text = bubbleTextInput.value;
    const el = stickerLayer.querySelector(`[data-sid="${st.id}"]`);
    if (el) el.textContent = st.text || "Vroom!";
    markDirty();
  });

  stickerBiggerBtn.addEventListener("click", () => {
    const page = currentPage();
    const st = page?.stickers.find((s) => s.id === selectedStickerId);
    if (!st) return;
    st.scale = Math.min(2.2, (st.scale || 1) + 0.18);
    renderStickers();
    markDirty();
  });

  stickerSmallerBtn.addEventListener("click", () => {
    const page = currentPage();
    const st = page?.stickers.find((s) => s.id === selectedStickerId);
    if (!st) return;
    st.scale = Math.max(0.5, (st.scale || 1) - 0.18);
    renderStickers();
    markDirty();
  });

  stickerDeleteBtn.addEventListener("click", () => {
    const page = currentPage();
    if (!page || !selectedStickerId) return;
    page.stickers = page.stickers.filter((s) => s.id !== selectedStickerId);
    selectedStickerId = null;
    renderStickers();
    markDirty();
  });

  captionInput.addEventListener("input", markDirty);
  bookTitleInput.addEventListener("input", markDirty);

  addPageBtn.addEventListener("click", async () => {
    audio?.playSfx?.("click");
    await flushSave();
    const res = await storyStore.createPage(playerId, book);
    book = res.book;
    pages.push(res.page);
    loadPageIntoEditor(pages.length - 1);
  });

  delPageBtn.addEventListener("click", async () => {
    const page = currentPage();
    if (!page || pages.length <= 1) return;
    audio?.playSfx?.("click");
    const res = await storyStore.deletePage(playerId, book, page.id);
    if (!res.deleted) return;
    book = res.book;
    pages = pages.filter((p) => p.id !== page.id);
    loadPageIntoEditor(Math.max(0, currentPageIdx - 1));
  });

  async function renderCompositeCanvas(page) {
    const out = document.createElement("canvas");
    out.width = 800;
    out.height = 560;
    const ctx = out.getContext("2d");
    drawSceneBackground(ctx, 800, 480, page.bgId || "track");

    if (page.drawingDataUrl) {
      await new Promise((resolve) => {
        const img = new Image();
        img.onload = () => {
          ctx.drawImage(img, 0, 0, 800, 480);
          resolve();
        };
        img.onerror = resolve;
        img.src = page.drawingDataUrl;
      });
    }

    for (const st of page.stickers || []) {
      const cx = (st.x / 100) * 800;
      const cy = (st.y / 100) * 480;
      const sc = st.scale || 1;
      if (st.kind === "car") {
        await new Promise((resolve) => {
          const img = new Image();
          img.onload = () => {
            const w = 150 * sc;
            const h = 112 * sc;
            ctx.drawImage(img, cx - w / 2, cy - h / 2, w, h);
            resolve();
          };
          img.onerror = resolve;
          img.src = st.src || carSnapshotUrl || FALLBACK_CAR_SVG;
        });
      } else if (st.kind === "bubble") {
        ctx.save();
        ctx.font = `bold ${Math.round(18 * sc)}px sans-serif`;
        const txt = st.text || "Vroom!";
        const tw = Math.min(260, ctx.measureText(txt).width + 24);
        const th = 36 * sc;
        ctx.fillStyle = "#ffffff";
        ctx.strokeStyle = "#1d1546";
        ctx.lineWidth = 3;
        ctx.beginPath();
        if (typeof ctx.roundRect === "function") {
          ctx.roundRect(cx - tw / 2, cy - th / 2, tw, th, 14);
        } else {
          ctx.rect(cx - tw / 2, cy - th / 2, tw, th);
        }
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = "#1d1546";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(txt, cx, cy);
        ctx.restore();
      } else {
        ctx.save();
        ctx.font = `${Math.round(48 * sc)}px sans-serif`;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(st.label || "⭐", cx, cy);
        ctx.restore();
      }
    }

    ctx.fillStyle = "#fffaf0";
    ctx.fillRect(0, 480, 800, 80);
    ctx.fillStyle = "#1d1546";
    ctx.font = "bold 20px sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText((page.caption || "").slice(0, 72), 400, 520);
    return out;
  }

  exportPngBtn.addEventListener("click", async () => {
    audio?.playSfx?.("click");
    await flushSave();
    const page = currentPage();
    if (!page) return;
    const out = await renderCompositeCanvas(page);
    const a = document.createElement("a");
    a.download = `cerita-halaman-${currentPageIdx + 1}.png`;
    a.href = out.toDataURL("image/png");
    a.click();
  });

  async function renderReaderPage() {
    const page = pages[readerIdx];
    if (!page) return;
    readerTitleEl.textContent = book?.title || "Buku Cerita Balapanku";
    readerPageNumEl.textContent = `${readerIdx + 1} / ${pages.length}`;
    readerCaptionEl.textContent = page.caption || "(Belum ada teks cerita di halaman ini)";
    readerPrevBtn.disabled = readerIdx <= 0;
    readerNextBtn.disabled = readerIdx >= pages.length - 1;
    const comp = await renderCompositeCanvas(page);
    comp.className = "rw-reader-canvas";
    readerStageEl.replaceChildren(comp);
  }

  readBookBtn.addEventListener("click", async () => {
    audio?.playSfx?.("click");
    await flushSave();
    readerIdx = currentPageIdx;
    if (!readerEl.open) readerEl.showModal();
    await renderReaderPage();
  });
  readerCloseBtn.addEventListener("click", () => {
    if (readerEl.open) readerEl.close();
  });
  if (!("closedBy" in HTMLDialogElement.prototype)) {
    let pressedOutside = false;
    const outside = (e) => {
      const r = readerEl.getBoundingClientRect();
      return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
    };
    readerEl.addEventListener("pointerdown", (e) => {
      pressedOutside = outside(e);
    });
    readerEl.addEventListener("pointerup", (e) => {
      if (pressedOutside && outside(e) && readerEl.open) readerEl.close();
      pressedOutside = false;
    });
  }
  readerPrevBtn.addEventListener("click", async () => {
    if (readerIdx > 0) {
      readerIdx -= 1;
      await renderReaderPage();
    }
  });
  readerNextBtn.addEventListener("click", async () => {
    if (readerIdx < pages.length - 1) {
      readerIdx += 1;
      await renderReaderPage();
    }
  });

  async function reloadPlayer(nextPlayerId) {
    playerId = nextPlayerId || store.getCurrentPlayer()?.id || "guest-1";
    const snap = await storyStore.getCarSnapshot(playerId);
    carSnapshotUrl = snap?.dataUrl || FALLBACK_CAR_SVG;
    const data = await storyStore.getBookWithPages(playerId);
    book = data.book;
    pages = data.pages;
    bookTitleInput.value = book?.title || "Buku Cerita Balapanku";
    loadPageIntoEditor(0);
  }

  reloadPlayer(playerId);

  return {
    setCarSnapshot(url) {
      if (url) carSnapshotUrl = url;
    },
    flushSave,
    reloadPlayer,
    destroy() {
      if (saveTimer) clearTimeout(saveTimer);
    }
  };
}
