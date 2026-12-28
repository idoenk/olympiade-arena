/**
 * Rescue Mission Hub & Firefighter Rescue 3D orchestrator (offline Three.js r174 PBR).
 * Composes shared ./car/* modules with ./rescue/* modules.
 * Lazy-initializes WebGL on first mission start to conserve mobile/iOS GPU memory.
 */

import * as THREE from "three";
import { clamp, damp, lerp, rand } from "./car/catalog.js";
import { createSceneKit, configureRendererPBR } from "./car/scene-kit.js";
import { createPBRAssetManager } from "./car/pbr-assets.js";
import { resolveQualityPreset } from "./car/graphics-quality.js";
import { createPostPipeline } from "./car/post-pipeline.js";
import { createCarFactory } from "./car/car-models.js";
import { RESCUE_MISSIONS, FIREFIGHTER_CFG, TKP_VARIANTS } from "./rescue/rescue-config.js";
import { createRescueAudio } from "./rescue/rescue-audio.js";
import { createRescueCamera } from "./rescue/rescue-camera.js";
import { createRescueWorld } from "./rescue/rescue-world.js";
import { createTrafficSystem } from "./rescue/rescue-traffic.js";
import { createExtinguishSystem } from "./rescue/rescue-extinguish.js";
import { formatNumber } from "../core/progress-store.js";

const MAX_ICON_SVG = `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 3H4v4M16 3h4v4M8 21H4v-4M16 21h4v-4"/></svg>`;
const MIN_ICON_SVG = `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9h5V4M20 9h-5V4M4 15h5v5M20 15h-5v5"/></svg>`;

export function mountRescueMission({
  container,
  store,
  onCoinsChange,
  onOpenGarage,
  onUnlockPart,
  onTimerPauseChange
} = {}) {
  if (!THREE || !container) {
    if (container) {
      container.innerHTML =
        '<p class="rw-error">Engine 3D tidak tersedia di perangkat ini.</p>';
    }
    return {
      setActive() {},
      setPaused() {},
      syncMute() {},
      stopAudio() {},
      shouldPauseTimer: () => true,
      refresh() {},
      destroy() {}
    };
  }

  container.innerHTML = `
    <div class="rw-rescue-wrap">
      <!-- Mission Selection & Unlock Menu -->
      <div class="rw-rescue-menu" id="rwRescueMenu">
        <div class="rw-rescue-menu-head">
          <div>
            <h2 class="rw-rescue-title">🚨 Misi Penyelamat Kota</h2>
            <p class="rw-rescue-sub">Pilih kendaraan penyelamatmu dan bantu warga kota!</p>
          </div>
          <span class="rw-pill rw-rescue-stat-pill" id="rwRescueStatPill">🏅 0 Misi Selesai</span>
        </div>
        <p class="rw-cust-status" id="rwRescueStatus" role="status" aria-live="polite">🚒 Buka Truk Pemadam di Garasi atau langsung dari sini untuk memulai misi.</p>
        <div class="rw-rescue-grid" id="rwRescueGrid"></div>
      </div>

      <!-- 3D Mission Stage -->
      <div class="rw-rescue-stage-wrap" id="rwRescueStageWrap" hidden>
        <div class="rw-rescue-stage" id="rwRescueStage">
          <div class="rw-canvas-host" id="rwRescueCanvasHost"></div>
          <button type="button" class="rw-stage-max-btn" id="rwRescueMaxBtn" aria-pressed="false" aria-label="Perbesar layar kanvas" title="Perbesar kanvas">${MAX_ICON_SVG}</button>

          <div class="rw-rescue-hud" id="rwRescueHud">
            <div class="rw-rescue-top">
              <button type="button" class="rw-rescue-chip-btn" id="rwRescueBackBtn" aria-label="Kembali ke menu misi">← Menu</button>
              <span class="rw-race-pill" id="rwRescuePhasePill">🚒 Menuju TKP</span>
              <span class="rw-race-pill" id="rwRescueCoinsPill" aria-label="Koin misi 0">🪙 +0</span>
              <button type="button" class="rw-rescue-chip-btn" id="rwRescueCamBtn" aria-label="Ganti sudut kamera" title="Ganti kamera (C)">📐 Iso</button>
            </div>

            <div class="rw-rescue-progress" id="rwRescueProgress" aria-hidden="true">
              <div class="rw-rescue-prog-bar" id="rwRescueProgBar"></div>
              <span class="rw-rescue-prog-truck" id="rwRescueProgTruck">🚒</span>
              <span class="rw-rescue-prog-tkp">🔥</span>
            </div>

            <div class="rw-race-banner rw-rescue-banner" id="rwRescueBanner"></div>

            <div class="rw-rescue-spray-tip" id="rwRescueSprayTip" hidden>
              💧 Tahan & geser jari ke titik api untuk menyemprot!
            </div>

            <!-- 2-Thumb Arcade Driving Controls (TRAFFIC_RUN) -->
            <div class="rw-rescue-controls" id="rwRescueControls" hidden>
              <div class="rw-rescue-steer-pad">
                <button type="button" class="rw-steer-btn rw-rescue-steer-btn" id="rwRescueLeftBtn" aria-label="Belok kiri">◀</button>
                <button type="button" class="rw-steer-btn rw-rescue-steer-btn" id="rwRescueRightBtn" aria-label="Belok kanan">▶</button>
              </div>
              <div class="rw-rescue-action-pad">
                <button type="button" class="rw-rescue-thanks-btn" id="rwRescueThanksBtn" hidden aria-label="Ucapkan terima kasih">👍 Terima Kasih!</button>
                <div class="rw-rescue-action-row">
                  <button type="button" class="rw-rescue-brake-btn" id="rwRescueBrakeBtn" aria-label="Rem pelan" title="Rem pelan (S / Panah Bawah)">🛑</button>
                  <button type="button" class="rw-rescue-honk-btn" id="rwRescueHonkBtn" aria-label="Klakson minta jalan" title="Klakson (Spasi)">📣 HONK</button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- Mission Victory Dialog -->
      <dialog class="oa-dialog oa-dialog-shell rw-finish-dialog" id="rwRescueVictoryDialog" closedby="closerequest" aria-labelledby="rwRescueVictoryTitle">
        <div class="oa-dialog-header">
          <h3 id="rwRescueVictoryTitle" tabindex="-1">🏆 Kebakaran Padam!</h3>
        </div>
        <div class="oa-dialog-body">
          <div class="rw-finish-rank" id="rwRescueVictorySubtitle">🚒 Pahlawan Pemadam Hebat!</div>
          <div class="rw-finish-stats" id="rwRescueVictoryStats"></div>
          <div class="rw-finish-actions">
            <button type="button" class="oa-btn" id="rwRescueAgainBtn">🚒 Misi Lagi</button>
            <button type="button" class="oa-gh" id="rwRescueMenuBtn">📋 Menu Misi</button>
          </div>
        </div>
      </dialog>
    </div>
  `;

  const menuEl = container.querySelector("#rwRescueMenu");
  const statPillEl = container.querySelector("#rwRescueStatPill");
  const statusEl = container.querySelector("#rwRescueStatus");
  const gridEl = container.querySelector("#rwRescueGrid");
  const stageWrapEl = container.querySelector("#rwRescueStageWrap");
  const stageEl = container.querySelector("#rwRescueStage");
  const canvasHost = container.querySelector("#rwRescueCanvasHost");
  const maxBtn = container.querySelector("#rwRescueMaxBtn");
  const backBtn = container.querySelector("#rwRescueBackBtn");
  const phasePillEl = container.querySelector("#rwRescuePhasePill");
  const coinsPillEl = container.querySelector("#rwRescueCoinsPill");
  const camBtn = container.querySelector("#rwRescueCamBtn");
  const progressEl = container.querySelector("#rwRescueProgress");
  const progBarEl = container.querySelector("#rwRescueProgBar");
  const progTruckEl = container.querySelector("#rwRescueProgTruck");
  const bannerEl = container.querySelector("#rwRescueBanner");
  const sprayTipEl = container.querySelector("#rwRescueSprayTip");
  const controlsEl = container.querySelector("#rwRescueControls");
  const leftBtn = container.querySelector("#rwRescueLeftBtn");
  const rightBtn = container.querySelector("#rwRescueRightBtn");
  const brakeBtn = container.querySelector("#rwRescueBrakeBtn");
  const honkBtn = container.querySelector("#rwRescueHonkBtn");
  const thanksBtn = container.querySelector("#rwRescueThanksBtn");
  const victoryDialog = container.querySelector("#rwRescueVictoryDialog");
  const victorySubEl = container.querySelector("#rwRescueVictorySubtitle");
  const victoryStatsEl = container.querySelector("#rwRescueVictoryStats");
  const againBtn = container.querySelector("#rwRescueAgainBtn");
  const menuBtn = container.querySelector("#rwRescueMenuBtn");

  const rescueAudio = createRescueAudio(store);

  // Lazy-initialized 3D engine state
  let engine = null;
  let ro = null;
  let rafId = null;
  let lastTime = performance.now();
  let elapsed = 0;

  let activeTab = false;
  let paused = false;
  let phase = "MENU"; // "MENU" | "EXIT_STATION" | "TRAFFIC_RUN" | "AUTO_PARK" | "EXTINGUISH_FIRE" | "VICTORY"
  let isMaximized = false;
  let missionNumber = 0;
  let lastVariantIdx = -1;
  let phaseTimer = 0;
  let bannerTimer = 0;
  let thanksTimer = 0;
  let missionCoinsThanks = 0;
  let missionCoinsComplete = 0;
  let missionThanksCount = 0;
  let shake = 0;

  const truck = {
    mesh: null,
    beacons: [],
    x: 0,
    z: FIREFIGHTER_CFG.stationZ,
    yaw: 0,
    speed: 0,
    vx: 0,
    slowTimer: 0
  };

  const inp = { l: false, r: false, brake: false };
  const keyInp = { l: false, r: false, brake: false };
  const activePointers = new Map(); // pointerId -> "l" | "r" | "brake"
  let sprayPointerId = null;

  function setStatus(text, tone = "info") {
    statusEl.textContent = text;
    statusEl.classList.toggle("is-ok", tone === "ok");
    statusEl.classList.toggle("is-warn", tone === "warn");
  }

  function showBanner(text, dur = 1.6) {
    bannerEl.textContent = text;
    bannerEl.classList.add("on");
    bannerTimer = dur;
  }

  function shouldPauseTimer() {
    return phase === "MENU" || phase === "VICTORY";
  }

  function notifyTimerPause() {
    onTimerPauseChange?.(shouldPauseTimer());
  }

  function syncInputState() {
    let l = keyInp.l;
    let r = keyInp.r;
    let b = keyInp.brake;
    for (const action of activePointers.values()) {
      if (action === "l") l = true;
      else if (action === "r") r = true;
      else if (action === "brake") b = true;
    }
    inp.l = l;
    inp.r = r;
    inp.brake = b;
    leftBtn.classList.toggle("down", l);
    rightBtn.classList.toggle("down", r);
    brakeBtn.classList.toggle("down", b);
  }

  function resetInputs() {
    keyInp.l = false;
    keyInp.r = false;
    keyInp.brake = false;
    activePointers.clear();
    sprayPointerId = null;
    engine?.extinguish.setSprayInput(false);
    rescueAudio.setSpray(false);
    syncInputState();
  }

  function updateCamBtnLabel() {
    const mode = engine ? engine.cameraRig.getMode() : "ISOMETRIC";
    camBtn.textContent = mode === "CHASE" ? "🎥 Kejar" : "📐 Iso";
  }

  function updateCoinsPill() {
    const total = missionCoinsThanks + missionCoinsComplete;
    coinsPillEl.textContent = `🪙 +${total}`;
    coinsPillEl.setAttribute("aria-label", `Koin misi ${total}`);
  }

  let savedScrollY = 0;

  function shouldLockPageScroll() {
    if (!activeTab) return false;
    if (isMaximized) return true;
    if (phase !== "MENU") {
      const shell = document.querySelector(".rw-shell");
      if (!shell) return true;
      return shell.scrollHeight <= window.innerHeight + 24;
    }
    return false;
  }

  function resetLockedViewport() {
    if (!shouldLockPageScroll()) return;
    if (window.scrollY !== 0 || window.scrollX !== 0) {
      window.scrollTo(0, 0);
    }
    if (isMaximized) resize();
  }

  function syncViewportLock() {
    const locked = shouldLockPageScroll();
    document.documentElement.classList.toggle("rw-stage-locked", locked);
    document.body.classList.toggle("rw-stage-locked", locked);
    if (locked) {
      window.scrollTo(0, 0);
    }
  }

  function setStageMaximized(next) {
    const want = Boolean(next);
    if (isMaximized === want) return;
    isMaximized = want;
    stageEl.classList.toggle("is-maximized", isMaximized);
    if (isMaximized) {
      savedScrollY = window.scrollY || 0;
    }
    syncViewportLock();
    if (!isMaximized && !shouldLockPageScroll() && savedScrollY > 0) {
      window.scrollTo(0, savedScrollY);
      savedScrollY = 0;
    }
    maxBtn.setAttribute("aria-pressed", String(isMaximized));
    maxBtn.innerHTML = isMaximized ? MIN_ICON_SVG : MAX_ICON_SVG;
    maxBtn.setAttribute(
      "aria-label",
      isMaximized ? "Perkecil layar kanvas" : "Perbesar layar kanvas"
    );
    maxBtn.title = isMaximized ? "Perkecil kanvas (Esc)" : "Perbesar kanvas";
    resize();
    requestAnimationFrame(resetLockedViewport);
  }

  const onStageTouchMove = (e) => {
    if (isMaximized || phase !== "MENU") e.preventDefault();
  };
  stageEl.addEventListener("touchmove", onStageTouchMove, { passive: false });
  const onDocTouchMove = (e) => {
    if (!shouldLockPageScroll()) return;
    if (e.target && e.target.closest && e.target.closest("dialog[open]")) return;
    e.preventDefault();
  };
  document.addEventListener("touchmove", onDocTouchMove, { passive: false });
  const onViewportDrift = () => {
    if (shouldLockPageScroll()) resetLockedViewport();
  };
  window.addEventListener("scroll", onViewportDrift, { passive: true });
  window.visualViewport?.addEventListener?.("resize", onViewportDrift);
  window.visualViewport?.addEventListener?.("scroll", onViewportDrift);

  function applyQualityTier(choice) {
    if (!engine) return;
    engine.qualityPreset = resolveQualityPreset(engine.renderer, choice);
    engine.PR = Math.min(window.devicePixelRatio || 1, engine.qualityPreset.pixelRatioCap || 1.5);
    configureRendererPBR(THREE, engine.renderer, engine.qualityPreset);
    engine.pbrAssets.setAnisotropy(engine.qualityPreset.anisotropy);
    const shaderModeChanged = Boolean(engine.kit.setQualityPreset?.(engine.qualityPreset));
    engine.postPipeline.setPreset(engine.qualityPreset);
    engine.postPipeline.setBiomeGrade("rescue");
    if (shaderModeChanged) {
      const prevVarIdx = Math.max(
        0,
        TKP_VARIANTS.findIndex((v) => v.id === engine.world.getActiveVariant()?.id)
      );
      engine.world.dispose();
      engine.world.ensureBuilt();
      if (phase !== "MENU") {
        engine.world.buildTkpScene(prevVarIdx);
        buildPlayerFiretruck();
      }
    }
    engine.world.applyAtmosphere();
    resize();
  }

  function resize() {
    if (!engine) return;
    const rect = canvasHost.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    engine.renderer.setSize(rect.width, rect.height, false);
    engine.postPipeline.setSize(rect.width, rect.height);
    engine.cameraRig.handleResize(rect.width, rect.height);
    const scale = rect.height * engine.PR * 0.85;
    engine.fxAdd.mat.uniforms.scale.value = scale;
    engine.fxSmoke.mat.uniforms.scale.value = scale;
  }

  function ensureEngine() {
    if (engine) return engine;
    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
    let qualityPreset = resolveQualityPreset(renderer);
    const PR = Math.min(window.devicePixelRatio || 1, qualityPreset.pixelRatioCap || 1.5);
    configureRendererPBR(THREE, renderer, qualityPreset);
    canvasHost.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(54, 16 / 9, 0.3, 900);
    const hemi = new THREE.HemisphereLight(0xe8f5ff, 0x3f6137, 0.72);
    scene.add(hemi);
    const sunL = new THREE.DirectionalLight(0xfff2d6, 2.15);
    sunL.position.set(80, 140, 70);
    scene.add(sunL);
    scene.add(sunL.target);

    const pbrAssets = createPBRAssetManager(renderer, { anisotropy: qualityPreset.anisotropy });
    const postPipeline = createPostPipeline(renderer, scene, camera, qualityPreset);
    postPipeline.setBiomeGrade("rescue");

    const getPreset = () => (engine ? engine.qualityPreset : qualityPreset);
    const kit = createSceneKit(THREE, { scene, pbr: pbrAssets, preset: qualityPreset });
    const fxAdd = new kit.FX(1800, true);
    const fxSmoke = new kit.FX(1400, false);
    const carFactory = createCarFactory(THREE, kit);
    const cameraRig = createRescueCamera(THREE, camera);
    const world = createRescueWorld(THREE, kit, {
      scene,
      hemi,
      sunL,
      fxSmoke,
      pbr: pbrAssets,
      getPreset
    });
    const traffic = createTrafficSystem(THREE, kit, carFactory, { scene });
    const extinguish = createExtinguishSystem(THREE, kit, { scene, fxAdd, fxSmoke });

    world.ensureBuilt();
    world.applyAtmosphere();

    // Pointer hold & drag spraying directly on the 3D canvas during EXTINGUISH_FIRE
    const domEl = renderer.domElement;
    domEl.addEventListener("pointerdown", (e) => {
      if (phase !== "EXTINGUISH_FIRE" || paused || !activeTab) return;
      e.preventDefault();
      rescueAudio.init();
      sprayPointerId = e.pointerId;
      try {
        domEl.setPointerCapture(e.pointerId);
      } catch {
        // Ignore
      }
      extinguish.setSprayInput(true, e.clientX, e.clientY);
      rescueAudio.setSpray(true);
    });
    domEl.addEventListener("pointermove", (e) => {
      if (phase !== "EXTINGUISH_FIRE" || sprayPointerId !== e.pointerId) return;
      e.preventDefault();
      extinguish.setSprayInput(true, e.clientX, e.clientY);
    });
    const endSpray = (e) => {
      if (sprayPointerId !== null && (e?.pointerId === undefined || e.pointerId === sprayPointerId)) {
        sprayPointerId = null;
        extinguish.setSprayInput(false);
        rescueAudio.setSpray(false);
      }
    };
    domEl.addEventListener("pointerup", endSpray);
    domEl.addEventListener("pointercancel", endSpray);
    domEl.addEventListener("lostpointercapture", endSpray);

    ro = typeof ResizeObserver === "function" ? new ResizeObserver(resize) : null;
    ro?.observe(canvasHost);

    engine = {
      renderer,
      PR,
      qualityPreset,
      pbrAssets,
      postPipeline,
      scene,
      camera,
      hemi,
      sunL,
      kit,
      fxAdd,
      fxSmoke,
      carFactory,
      cameraRig,
      world,
      traffic,
      extinguish
    };
    resize();
    return engine;
  }

  function buildPlayerFiretruck() {
    const eng = ensureEngine();
    if (truck.mesh) {
      eng.scene.remove(truck.mesh);
      truck.mesh = null;
      truck.beacons = [];
    }
    const cfg = store.getRewardStatus().carConfig || {};
    const mesh = eng.carFactory.makeCar(
      {
        body: "firetruck",
        primaryColor: "#e53935",
        accentColor: "#ffd23f",
        wheelStyle: cfg.wheelStyle || "standard",
        accessory: cfg.accessory || "none"
      },
      { flames: false, shadow: true }
    );
    // Add roof water monitor nozzle & alternating siren glow globes
    const { mk, mat } = eng.kit;
    const nozzleGroup = new THREE.Group();
    nozzleGroup.position.set(0, 2.48, -0.75);
    mk("cyl", mat(0xdce3ea, "shiny"), nozzleGroup, 0.14, 0.36, 0.14, 0, 0.1, 0);
    const barrel = mk("cyl", mat(0xf59e0b, "shiny"), nozzleGroup, 0.09, 0.65, 0.09, 0, 0.28, -0.22);
    barrel.rotation.x = Math.PI / 2 - 0.25;
    mesh.add(nozzleGroup);

    const bRed = mk("sphLo", mat(0xff1744, "glow"), mesh, 0.32, 0.32, 0.32, -0.52, 2.52, -1.62);
    const bBlue = mk("sphLo", mat(0x2979ff, "glow"), mesh, 0.32, 0.32, 0.32, 0.52, 2.52, -1.62);
    truck.beacons = [bRed, bBlue];
    truck.mesh = mesh;
    eng.scene.add(mesh);
  }

  function updatePhaseUi() {
    const isMenu = phase === "MENU";
    menuEl.hidden = !isMenu;
    stageWrapEl.hidden = isMenu;
    controlsEl.hidden = phase !== "TRAFFIC_RUN";
    sprayTipEl.hidden = phase !== "EXTINGUISH_FIRE";
    progressEl.hidden = phase !== "EXIT_STATION" && phase !== "TRAFFIC_RUN";
    camBtn.hidden = phase === "EXTINGUISH_FIRE" || phase === "VICTORY";
    if (phase !== "TRAFFIC_RUN") {
      thanksBtn.hidden = true;
      thanksTimer = 0;
    }
    updateCamBtnLabel();
    syncViewportLock();
  }

  function renderMissionMenu() {
    const status = store.getRewardStatus();
    const unlockedBodies = status.unlockedParts?.bodies || [];
    const stats = status.rescueStats || { firefighter: 0, ambulance: 0, patwal: 0, total: 0 };
    statPillEl.textContent = `🏅 ${formatNumber(stats.total)} Misi Selesai`;

    const hasFiretruck = unlockedBodies.includes("firetruck");
    if (hasFiretruck) {
      setStatus("🚒 Truk Pemadam siap bertugas! Tekan Mulai Misi untuk berangkat.", "ok");
    } else if (status.coins >= 260) {
      setStatus("🪙 Koinmu sudah cukup untuk membuka Truk Pemadam (🪙 260)!", "ok");
    } else {
      setStatus(
        `🔒 Butuh Truk Pemadam (🪙 260) untuk memulai. Koinmu saat ini 🪙 ${formatNumber(status.coins)}.`,
        "info"
      );
    }

    gridEl.replaceChildren();
    RESCUE_MISSIONS.forEach((m) => {
      const card = document.createElement("article");
      const owned = unlockedBodies.includes(m.requiredBody);
      card.className = `rw-rescue-card${m.available ? (owned ? " ready" : " locked") : " soon"}`;
      card.dataset.mission = m.id;

      const countForMode = stats[m.id] || 0;
      const costText = formatNumber(m.requiredCost);
      let actionHtml = "";
      if (!m.available) {
        actionHtml = `
          <span class="rw-rescue-meta">Butuh ${m.requiredLabel} (🪙 ${costText})</span>
          <button type="button" class="oa-gh rw-rescue-card-btn" disabled>⏳ Segera Hadir</button>
        `;
      } else if (owned) {
        actionHtml = `
          <span class="rw-rescue-meta">✅ ${m.requiredLabel} Siap · ${formatNumber(countForMode)}× Selesai</span>
          <button type="button" class="oa-btn rw-rescue-card-btn" data-action="start" data-mission="${m.id}">🚒 Mulai Misi</button>
        `;
      } else {
        const canBuy = status.coins >= m.requiredCost;
        actionHtml = `
          <span class="rw-rescue-meta">🔒 Butuh ${m.requiredLabel} (🪙 ${costText})</span>
          <div class="rw-rescue-card-actions">
            ${
              canBuy
                ? `<button type="button" class="oa-btn rw-rescue-card-btn" data-action="unlock" data-body="${m.requiredBody}" data-cost="${m.requiredCost}">🔓 Buka Sekarang (🪙 ${costText})</button>`
                : ""
            }
            <button type="button" class="oa-gh rw-rescue-card-btn" data-action="garage">🔧 Ke Garasi</button>
          </div>
        `;
      }

      card.innerHTML = `
        <div class="rw-rescue-card-top">
          <span class="rw-rescue-icon" aria-hidden="true">${m.icon}</span>
          <span class="rw-rescue-badge">${m.badge}</span>
        </div>
        <h3>${m.label}</h3>
        <p>${m.desc}</p>
        <div class="rw-rescue-card-foot">${actionHtml}</div>
      `;
      gridEl.appendChild(card);
    });
  }

  function startFirefighterMission() {
    const status = store.getRewardStatus();
    if (!status.unlockedParts?.bodies?.includes("firetruck")) {
      renderMissionMenu();
      return;
    }

    const eng = ensureEngine();
    resetInputs();
    if (victoryDialog.open) victoryDialog.close();

    missionNumber += 1;
    // Pick a different TKP building variant than previous mission when replaying
    let vIdx = Math.floor(Math.random() * TKP_VARIANTS.length);
    if (vIdx === lastVariantIdx) vIdx = (vIdx + 1) % TKP_VARIANTS.length;
    lastVariantIdx = vIdx;

    eng.fxAdd.clear();
    eng.fxSmoke.clear();
    eng.extinguish.reset();
    eng.world.applyAtmosphere();
    eng.world.setStationDoor(0);
    const { variant, hotspots } = eng.world.buildTkpScene(vIdx);
    eng.traffic.spawnMissionTraffic(missionNumber);
    buildPlayerFiretruck();

    truck.x = 0;
    truck.z = FIREFIGHTER_CFG.stationZ;
    truck.yaw = 0;
    truck.speed = 0;
    truck.vx = 0;
    truck.slowTimer = 0;
    truck.mesh.position.set(truck.x, 0, truck.z);
    truck.mesh.rotation.set(0, 0, 0);

    missionCoinsThanks = 0;
    missionCoinsComplete = 0;
    missionThanksCount = 0;
    phase = "EXIT_STATION";
    phaseTimer = 0;
    thanksTimer = 0;
    shake = 0;
    updatePhaseUi();
    updateCoinsPill();
    phasePillEl.textContent = `${variant.icon} ${variant.label} · 0%`;
    progBarEl.style.width = "0%";
    progTruckEl.style.left = "0%";
    showBanner(`🚨 Panggilan Darurat! Kebakaran di ${variant.label} (${hotspots.length} api)!`, 2.2);

    eng.cameraRig.snap();
    resize();
    requestAnimationFrame(resize);
    rescueAudio.init();
    rescueAudio.setSiren(true);
    notifyTimerPause();
    startLoop();
  }

  function returnToMenu() {
    resetInputs();
    if (victoryDialog.open) victoryDialog.close();
    setStageMaximized(false);
    phase = "MENU";
    rescueAudio.stopAll();
    updatePhaseUi();
    renderMissionMenu();
    notifyTimerPause();
  }

  function triggerThanksPrompt() {
    thanksTimer = FIREFIGHTER_CFG.thanksWindowSec;
    thanksBtn.hidden = false;
  }

  function handleHonk() {
    if (phase !== "TRAFFIC_RUN" || paused || !activeTab || !engine) return;
    rescueAudio.init();
    rescueAudio.playHonk();
    honkBtn.classList.add("down");
    setTimeout(() => honkBtn.classList.remove("down"), 160);

    const yielded = engine.traffic.triggerHonk(truck.x, truck.z, (_car, wasStubborn) => {
      triggerThanksPrompt();
      if (wasStubborn) {
        showBanner("📣 Sip! Mobil menepi memberi jalan!", 1.3);
      }
    });
    if (yielded > 0) {
      const p = new THREE.Vector3(truck.x, 2.5, truck.z - 2);
      engine.fxAdd.burst(p, 10, 6, 0.4, 1.0, 0.25, [0xffd23f, 0x38f2ff, 0xffffff], -2, 3);
    }
  }

  function handleThanks() {
    if (phase !== "TRAFFIC_RUN" || paused || !activeTab || !engine || thanksTimer <= 0) return;
    rescueAudio.init();
    const res = engine.traffic.triggerThanks();
    thanksTimer = 0;
    thanksBtn.hidden = true;
    if (!res?.ok) return;

    rescueAudio.playThanks();
    missionThanksCount += 1;
    const room = Math.max(0, FIREFIGHTER_CFG.maxThanksBonusPerMission - missionCoinsThanks);
    const add = Math.min(room, FIREFIGHTER_CFG.coinsPerThanks);
    if (add > 0) {
      missionCoinsThanks += add;
      const nextCoins = store.addArcadeCoins(add);
      onCoinsChange?.(nextCoins);
      updateCoinsPill();
      showBanner(`👍 Terima kasih! +${add} 🪙`, 1.35);
    } else {
      showBanner("👍 Terima kasih, pengendara ramah!", 1.25);
    }
    engine.fxAdd.burst(res.position, 14, 7, 0.55, 1.1, 0.25, [0x4ade80, 0xffd23f, 0xffffff], 2, 4);
  }

  function completeMissionVictory() {
    if (phase === "VICTORY") return;
    phase = "VICTORY";
    resetInputs();
    rescueAudio.setSiren(false);
    rescueAudio.setSpray(false);
    rescueAudio.playVictory();
    updatePhaseUi();
    notifyTimerPause();

    missionCoinsComplete = FIREFIGHTER_CFG.coinsMissionComplete;
    const nextCoins = store.addArcadeCoins(missionCoinsComplete);
    onCoinsChange?.(nextCoins);
    const stats = store.recordRescueMission("firefighter");
    updateCoinsPill();

    const variant = engine.world.getActiveVariant();
    const confettiCenter = new THREE.Vector3(truck.x + 4, 4.2, FIREFIGHTER_CFG.tkpZ);
    engine.extinguish.triggerVictoryConfetti(confettiCenter);

    const totalMissionCoins = missionCoinsComplete + missionCoinsThanks;
    const statusNow = store.getRewardStatus();
    const remSec = Math.max(0, Math.round(statusNow.playableSeconds || 0));
    const remClock = `${String(Math.floor(remSec / 60)).padStart(2, "0")}:${String(remSec % 60).padStart(2, "0")}`;

    victorySubEl.textContent = `${variant.icon} ${variant.label} Selamat!`;
    victoryStatsEl.innerHTML = `
      <div class="rw-finish-row"><span>🚒 Hadiah Padamkan Api</span><strong>+${formatNumber(missionCoinsComplete)}</strong></div>
      <div class="rw-finish-row"><span>👍 Bonus Terima Kasih (${missionThanksCount}×)</span><strong>+${formatNumber(missionCoinsThanks)}</strong></div>
      <div class="rw-finish-row total"><span>Total Koin Misi Ini</span><strong>+${formatNumber(totalMissionCoins)} 🪙</strong></div>
      <div class="rw-finish-row"><span>🏅 Total Misi Selesai</span><strong>${formatNumber(stats.total)} Misi</strong></div>
      <div class="rw-finish-row"><span>Total Koin Kamu Sekarang</span><strong>${formatNumber(statusNow.coins)} 🪙</strong></div>
      <div class="rw-finish-row"><span>⏱️ Sisa Waktu Bermain</span><strong>${remClock}</strong></div>
    `;
    if (!victoryDialog.open) {
      victoryDialog.showModal();
      againBtn.focus({ preventScroll: true });
      requestAnimationFrame(resetLockedViewport);
    }
  }

  function startLoop() {
    if (rafId !== null) return;
    lastTime = performance.now();
    rafId = requestAnimationFrame(tick);
  }

  function tick(now) {
    rafId = requestAnimationFrame(tick);
    const dt = Math.min(0.05, (now - lastTime) / 1000);
    lastTime = now;

    if (!engine || !activeTab || paused || phase === "MENU") {
      return;
    }

    elapsed += dt;
    engine.kit.SWAY.value = elapsed;
    engine.fxAdd.update(dt);
    engine.fxSmoke.update(dt);
    engine.world.update(dt, elapsed);

    if (bannerTimer > 0) {
      bannerTimer -= dt;
      if (bannerTimer <= 0) bannerEl.classList.remove("on");
    }

    // Alternate firetruck roof siren lights during active mission phases
    if (truck.beacons.length === 2) {
      const sirenVisual = phase !== "VICTORY";
      const hi = Math.floor(elapsed * 8) % 2 === 0;
      truck.beacons[0].visible = sirenVisual;
      truck.beacons[1].visible = sirenVisual;
      if (sirenVisual) {
        truck.beacons[0].scale.setScalar(hi ? 0.42 : 0.22);
        truck.beacons[1].scale.setScalar(hi ? 0.22 : 0.42);
      }
    }

    if (phase === "EXIT_STATION") {
      phaseTimer += dt;
      const frac = clamp(phaseTimer / FIREFIGHTER_CFG.exitDuration, 0, 1);
      engine.world.setStationDoor(clamp(frac * 2.2, 0, 1));
      const ease = frac * frac * (3 - 2 * frac);
      truck.z = lerp(FIREFIGHTER_CFG.stationZ, FIREFIGHTER_CFG.exitTargetZ, ease);
      truck.x = 0;
      truck.yaw = 0;
      truck.speed = 13;
      truck.mesh.position.set(truck.x, 0, truck.z);
      truck.mesh.rotation.set(0, 0, 0);
      engine.carFactory.spinWheels(truck.mesh, truck.speed * dt);
      engine.traffic.update(dt, elapsed, { truckX: truck.x, truckZ: truck.z, active: false });
      if (frac >= 1) {
        phase = "TRAFFIC_RUN";
        updatePhaseUi();
      }
    } else if (phase === "TRAFFIC_RUN") {
      if (thanksTimer > 0) {
        thanksTimer = Math.max(0, thanksTimer - dt);
        if (thanksTimer <= 0) thanksBtn.hidden = true;
      }
      if (truck.slowTimer > 0) truck.slowTimer = Math.max(0, truck.slowTimer - dt);

      const steerDir = (inp.r ? 1 : 0) - (inp.l ? 1 : 0);
      const targetSpd =
        truck.slowTimer > 0
          ? FIREFIGHTER_CFG.baseCruiseSpeed * FIREFIGHTER_CFG.softCrashFactor
          : inp.brake
            ? FIREFIGHTER_CFG.brakeSpeed
            : FIREFIGHTER_CFG.baseCruiseSpeed;
      truck.speed = damp(truck.speed, targetSpd, 5.2, dt);
      truck.z -= truck.speed * dt;
      truck.x = clamp(
        truck.x + steerDir * FIREFIGHTER_CFG.steerSpeed * dt + truck.vx * dt,
        -FIREFIGHTER_CFG.truckMaxX,
        FIREFIGHTER_CFG.truckMaxX
      );
      truck.vx = damp(truck.vx, 0, 6.5, dt);
      truck.yaw = damp(truck.yaw, -steerDir * 0.18, 8.5, dt);

      truck.mesh.position.set(truck.x, 0, truck.z);
      truck.mesh.rotation.set(0, truck.yaw, 0);
      engine.carFactory.spinWheels(truck.mesh, truck.speed * dt);

      const { softCollision } = engine.traffic.update(dt, elapsed, {
        truckX: truck.x,
        truckZ: truck.z,
        active: true,
        onYielded: () => triggerThanksPrompt(),
        onStubbornHint: () => showBanner("📣 Pencet HONK supaya mobil di depan minggir!", 1.8)
      });

      if (softCollision?.hit) {
        truck.vx = softCollision.pushDir * 8.5;
        truck.slowTimer = FIREFIGHTER_CFG.softCrashDuration;
        truck.speed = FIREFIGHTER_CFG.baseCruiseSpeed * FIREFIGHTER_CFG.softCrashFactor;
        shake = 0.42;
        rescueAudio.playBump();
        const hitPt = new THREE.Vector3(truck.x, 1.3, truck.z - 2.0);
        engine.fxAdd.burst(hitPt, 12, 8, 0.4, 1.0, 0.25, [0xffd23f, 0xffffff, 0xff9100], 10, 2);
        showBanner("💥 Senggolan ringan! Lanjut terus!", 1.1);
      }

      const distSpan = Math.max(1, FIREFIGHTER_CFG.exitTargetZ - FIREFIGHTER_CFG.tkpTriggerZ);
      const pct = clamp(((FIREFIGHTER_CFG.exitTargetZ - truck.z) / distSpan) * 100, 0, 100);
      progBarEl.style.width = `${pct.toFixed(1)}%`;
      progTruckEl.style.left = `${pct.toFixed(1)}%`;
      const variant = engine.world.getActiveVariant();
      phasePillEl.textContent = `${variant.icon} TKP ${Math.round(pct)}%`;

      if (truck.z <= FIREFIGHTER_CFG.tkpTriggerZ) {
        phase = "AUTO_PARK";
        resetInputs();
        engine.extinguish.beginAutoPark(truck);
        updatePhaseUi();
        showBanner("🚒 Sampai TKP! Parkir otomatis...", 1.6);
      }
    } else if (phase === "AUTO_PARK") {
      const done = engine.extinguish.updateAutoPark(dt, truck);
      truck.mesh.position.set(truck.x, 0, truck.z);
      truck.mesh.rotation.set(0, truck.yaw, 0);
      engine.carFactory.spinWheels(truck.mesh, truck.speed * dt);
      engine.traffic.update(dt, elapsed, { truckX: truck.x, truckZ: truck.z, active: false });
      if (done) {
        phase = "EXTINGUISH_FIRE";
        updatePhaseUi();
        const total = engine.world.getHotspots().length;
        phasePillEl.textContent = `🔥 Api: ${total}/${total}`;
        showBanner("💧 Tahan & geser jari ke titik api!", 2.2);
      }
    } else if (phase === "EXTINGUISH_FIRE") {
      engine.traffic.update(dt, elapsed, { truckX: truck.x, truckZ: truck.z, active: false });
      engine.extinguish.updateExtinguish(dt, {
        camera: engine.camera,
        domElement: engine.renderer.domElement,
        truckMesh: truck.mesh,
        hotspots: engine.world.getHotspots(),
        tkpHitPlane: engine.world.getTkpHitPlane(),
        onFireOut: (remaining, total) => {
          rescueAudio.playFireOut();
          phasePillEl.textContent = `🔥 Api: ${remaining}/${total}`;
          if (remaining > 0) {
            showBanner(`✨ Keren! Sisa ${remaining} titik api lagi!`, 1.25);
          }
        },
        onAllOut: () => completeMissionVictory()
      });
    } else if (phase === "VICTORY") {
      engine.traffic.update(dt, elapsed, { truckX: truck.x, truckZ: truck.z, active: false });
    }

    if (shake > 0) shake = Math.max(0, shake - dt * 1.8);
    if (truck.mesh) {
      engine.world.updateShadowTarget(truck.mesh.position);
      // Damp street tire spray & exhaust puffs during emergency run (#9 Particles)
      if (phase === "TRAFFIC_RUN" && truck.speed > 10 && engine.qualityPreset.extraParticles) {
        if (Math.random() < dt * 18) {
          for (const wx of [-1.05, 1.05]) {
            engine.fxSmoke.add(
              truck.x + wx,
              0.25,
              truck.z + 2.1,
              rand(-1.1, 1.1) + wx * 0.9,
              rand(1.0, 2.5),
              rand(1.2, 3.0),
              0.42,
              0.85,
              2.2,
              0xdbeafe,
              5.5,
              1.4,
              0.28
            );
          }
        }
        if (Math.random() < dt * 10) {
          engine.fxSmoke.add(
            truck.x - 0.65,
            0.55,
            truck.z + 2.5,
            rand(-0.4, 0.4),
            rand(0.8, 1.7),
            rand(0.8, 2.2),
            0.55,
            0.7,
            2.0,
            0xcbd5e1,
            -0.6,
            1.6,
            0.25
          );
        }
      }
    }
    engine.cameraRig.update(dt, {
      phase,
      truckX: truck.x,
      truckZ: truck.z,
      tkpZ: FIREFIGHTER_CFG.tkpZ,
      shake
    });
    engine.world.syncSky(engine.camera.position);
    const inRun = phase === "TRAFFIC_RUN";
    const speedNorm = inRun ? clamp(truck.speed / 28, 0, 1.1) : 0;
    engine.postPipeline.render({
      speedNorm,
      nitroFactor: 0,
      wetStrength: 0, // Planar Reflector already mirrors the flat city avenue crisply!
      horizonY: 0.49,
      time: elapsed,
      inRace: inRun
    });
  }

  // Menu interactions
  gridEl.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-action]");
    if (!btn) return;
    const action = btn.dataset.action;
    if (action === "start") {
      startFirefighterMission();
    } else if (action === "garage") {
      onOpenGarage?.();
    } else if (action === "unlock") {
      const bodyId = btn.dataset.body || "firetruck";
      const cost = Number.parseInt(btn.dataset.cost || "260", 10) || 260;
      rescueAudio.init();
      const res = store.unlockCarPart("bodies", bodyId, cost);
      if (!res.ok) {
        rescueAudio.playBump();
        setStatus(`⚠️ Koin belum cukup (butuh 🪙 ${formatNumber(cost)}).`, "warn");
        return;
      }
      onCoinsChange?.(res.coins);
      onUnlockPart?.("bodies", bodyId);
      rescueAudio.playCoin();
      renderMissionMenu();
      setStatus("🎉 Truk Pemadam terbuka! Siap berangkat menjalankan misi!", "ok");
    }
  });

  backBtn.addEventListener("click", returnToMenu);
  maxBtn.addEventListener("click", () => setStageMaximized(!isMaximized));
  camBtn.addEventListener("click", () => {
    if (!engine) return;
    engine.cameraRig.toggleMode();
    updateCamBtnLabel();
  });
  againBtn.addEventListener("click", () => {
    if (victoryDialog.open) victoryDialog.close();
    startFirefighterMission();
  });
  menuBtn.addEventListener("click", returnToMenu);
  victoryDialog.addEventListener("cancel", returnToMenu);

  // 2-Thumb arcade touch button bindings
  const preventDefault = (e) => e.preventDefault();
  const bindHoldBtn = (btn, actionName) => {
    btn.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      if (!activeTab || paused || phase !== "TRAFFIC_RUN") return;
      rescueAudio.init();
      activePointers.set(e.pointerId, actionName);
      try {
        btn.setPointerCapture(e.pointerId);
      } catch {
        // Ignore
      }
      syncInputState();
    });
    const release = (e) => {
      if (activePointers.delete(e.pointerId)) syncInputState();
    };
    btn.addEventListener("pointerup", release);
    btn.addEventListener("pointercancel", release);
    btn.addEventListener("lostpointercapture", release);
    btn.addEventListener("contextmenu", preventDefault);
  };
  bindHoldBtn(leftBtn, "l");
  bindHoldBtn(rightBtn, "r");
  bindHoldBtn(brakeBtn, "brake");

  honkBtn.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    handleHonk();
  });
  honkBtn.addEventListener("click", handleHonk);
  honkBtn.addEventListener("contextmenu", preventDefault);

  thanksBtn.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    handleThanks();
  });
  thanksBtn.addEventListener("click", handleThanks);
  thanksBtn.addEventListener("contextmenu", preventDefault);

  // Prevent iOS Safari accidental zoom/contextmenu on stage
  stageEl.addEventListener("contextmenu", preventDefault);
  stageEl.addEventListener("selectstart", preventDefault);

  const onKeyDown = (e) => {
    if (!activeTab) return;
    if (e.key === "Escape" && isMaximized) {
      if (!document.querySelector("dialog[open]")) {
        setStageMaximized(false);
        e.preventDefault();
      }
      return;
    }
    if (paused || phase === "MENU") return;
    if (e.key === "c" || e.key === "C") {
      if (engine && phase !== "EXTINGUISH_FIRE" && phase !== "VICTORY") {
        engine.cameraRig.toggleMode();
        updateCamBtnLabel();
        e.preventDefault();
      }
      return;
    }
    if (phase !== "TRAFFIC_RUN") return;
    if (e.key === "ArrowLeft" || e.key === "a" || e.key === "A") {
      keyInp.l = true;
      syncInputState();
      e.preventDefault();
    } else if (e.key === "ArrowRight" || e.key === "d" || e.key === "D") {
      keyInp.r = true;
      syncInputState();
      e.preventDefault();
    } else if (e.key === "ArrowDown" || e.key === "s" || e.key === "S") {
      keyInp.brake = true;
      syncInputState();
      e.preventDefault();
    } else if (e.key === " ") {
      handleHonk();
      e.preventDefault();
    } else if (e.key === "t" || e.key === "T") {
      handleThanks();
      e.preventDefault();
    }
  };
  const onKeyUp = (e) => {
    if (e.key === "ArrowLeft" || e.key === "a" || e.key === "A") {
      keyInp.l = false;
      syncInputState();
    } else if (e.key === "ArrowRight" || e.key === "d" || e.key === "D") {
      keyInp.r = false;
      syncInputState();
    } else if (e.key === "ArrowDown" || e.key === "s" || e.key === "S") {
      keyInp.brake = false;
      syncInputState();
    }
  };
  const onBlur = () => resetInputs();
  const onVisibilityChange = () => {
    if (document.hidden) resetInputs();
  };
  const onQualityChange = (e) => applyQualityTier(e?.detail?.choice);
  window.addEventListener("keydown", onKeyDown);
  window.addEventListener("keyup", onKeyUp);
  window.addEventListener("blur", onBlur);
  window.addEventListener("oa:quality-change", onQualityChange);
  document.addEventListener("visibilitychange", onVisibilityChange);

  renderMissionMenu();
  updatePhaseUi();

  return {
    setActive(on) {
      activeTab = Boolean(on);
      if (!activeTab) {
        resetInputs();
        setStageMaximized(false);
        rescueAudio.setPaused(true);
      } else {
        rescueAudio.setPaused(paused);
        renderMissionMenu();
        if (phase !== "MENU") {
          resize();
          requestAnimationFrame(resize);
        }
      }
      syncViewportLock();
      notifyTimerPause();
    },
    setPaused(p) {
      paused = Boolean(p);
      if (paused) {
        resetInputs();
        setStageMaximized(false);
      }
      rescueAudio.setPaused(paused || !activeTab);
    },
    syncMute() {
      rescueAudio.syncMute();
    },
    stopAudio() {
      rescueAudio.stopAll();
    },
    shouldPauseTimer,
    refresh() {
      renderMissionMenu();
    },
    destroy() {
      if (rafId !== null) cancelAnimationFrame(rafId);
      ro?.disconnect();
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", onBlur);
      window.removeEventListener("oa:quality-change", onQualityChange);
      window.removeEventListener("scroll", onViewportDrift);
      window.visualViewport?.removeEventListener?.("resize", onViewportDrift);
      window.visualViewport?.removeEventListener?.("scroll", onViewportDrift);
      stageEl.removeEventListener("touchmove", onStageTouchMove);
      document.removeEventListener("touchmove", onDocTouchMove);
      document.removeEventListener("visibilitychange", onVisibilityChange);
      document.documentElement.classList.remove("rw-stage-locked");
      document.body.classList.remove("rw-stage-locked");
      resetInputs();
      setStageMaximized(false);
      rescueAudio.destroy();
      if (engine) {
        if (truck.mesh) engine.scene.remove(truck.mesh);
        engine.fxAdd.dispose();
        engine.fxSmoke.dispose();
        engine.world.dispose();
        engine.traffic.dispose();
        engine.extinguish.dispose();
        engine.postPipeline.dispose();
        engine.pbrAssets.dispose();
        engine.renderer.dispose();
        engine = null;
      }
    }
  };
}
