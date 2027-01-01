/**
 * 3D Garage Customizer & Circuit Race orchestrator (offline Three.js r174 PBR).
 * Composes shared 3D car modules (./car/*) and circuit race modules (./race/*)
 * while preserving the public exports GARAGE_CATALOG and mountGarageRace.
 */

import * as THREE from "three";
import {
  GARAGE_CATALOG,
  BIOME_CONFIGS,
  AI_COLORS,
  AI_STYLES,
  rand,
  pick,
  clamp,
  damp,
  wrapDelta
} from "./car/catalog.js";
import { createRaceAudio } from "./car/car-audio.js";
import { createSceneKit, configureRendererPBR } from "./car/scene-kit.js";
import { createPBRAssetManager } from "./car/pbr-assets.js";
import { resolveQualityPreset } from "./car/graphics-quality.js";
import { createPostPipeline } from "./car/post-pipeline.js";
import { createCarFactory } from "./car/car-models.js";
import { createGarageRoom } from "./car/garage-room.js";
import { createRaceProps } from "./race/race-props.js";
import { createRaceWorld } from "./race/race-world.js";
import { formatNumber } from "../core/progress-store.js";

export { GARAGE_CATALOG };

export function mountGarageRace({
  container,
  store,
  storyStore,
  onCoinsChange,
  onSnapshotSaved,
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
      getSubMode: () => "garage",
      refresh() {},
      destroy() {}
    };
  }

  const MAX_ICON_SVG = `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 3H4v4M16 3h4v4M8 21H4v-4M16 21h4v-4"/></svg>`;
  const MIN_ICON_SVG = `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9h5V4M20 9h-5V4M4 15h5v5M20 15h-5v5"/></svg>`;
  const SPIN_360_SVG = `<svg width="46" height="46" viewBox="0 0 48 48" fill="none" aria-hidden="true"><path d="M39.5 24A15.5 15.5 0 1 1 35 13" stroke="currentColor" stroke-width="3.6" stroke-linecap="round"/><path d="M35.5 6.8L37.8 14.8L29.6 14.2" stroke="currentColor" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/><text x="24" y="28.5" text-anchor="middle" fill="currentColor" font-family="system-ui, -apple-system, sans-serif" font-size="13.5" font-weight="900" letter-spacing="-0.4">360</text></svg>`;
  const HORN_ICON_SVG = `<svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 10.5v3a1.5 1.5 0 0 0 1.5 1.5H7l6.5 3.6a.9.9 0 0 0 1.35-.78V6.18a.9.9 0 0 0-1.35-.78L7 9H4.5A1.5 1.5 0 0 0 3 10.5z" fill="currentColor"/><path d="M18 9.2a4.2 4.2 0 0 1 0 5.6"/><path d="M20.4 6.8a7.4 7.4 0 0 1 0 10.4"/></svg>`;

  // Ensure offline CSS switch fallback is active when native <input type="checkbox" switch> is unsupported
  if (typeof HTMLInputElement !== "undefined" && !("switch" in HTMLInputElement.prototype)) {
    document.documentElement.classList.add("no-native-switch");
  }

  // Build UI shell inside container
  container.innerHTML = `
    <div class="rw-gr-wrap">
      <div class="rw-gr-subtabs" role="tablist" aria-label="Mode Garasi dan Balap">
        <button type="button" class="rw-subtab active" id="rwTabGarage" role="tab" aria-selected="true">🔧 Garasi</button>
        <button type="button" class="rw-subtab" id="rwTabRace" role="tab" aria-selected="false">🏁 Balap Sirkuit</button>
      </div>

      <div class="rw-gr-stage" id="rwGrStage">
        <div class="rw-canvas-host" id="rwCanvasHost"></div>
        <button type="button" class="rw-stage-max-btn" id="rwStageMaxBtn" aria-pressed="false" aria-label="Perbesar layar kanvas" title="Perbesar kanvas">${MAX_ICON_SVG}</button>

        <!-- Garage Overlay Controls -->
        <div class="rw-garage-hud" id="rwGarageHud">
          <span class="rw-garage-tip">Geser mobil untuk memutar 360°</span>
          <button type="button" class="oa-btn rw-snap-btn" id="rwSnapBtn">📸 Simpan Stiker</button>
          <button type="button" class="oa-btn rw-race-alias-btn" id="rwGarageRaceBtn">🏁 Balapan</button>
        </div>

        <!-- Race Overlay HUD -->
        <div class="rw-race-hud" id="rwRaceHud" hidden>
          <div class="rw-steer-zones" id="rwSteerZones" aria-hidden="true">
            <div class="rw-steer-zone" data-side="l"></div>
            <div class="rw-steer-zone" data-side="r"></div>
          </div>
          <div class="rw-race-top">
            <span class="rw-race-pill" id="rwRaceLap" aria-label="Lap 1 dari 2">🏁 1/2</span>
            <span class="rw-race-pill" id="rwRacePos" aria-label="Posisi 1 dari 7">🏆 #1/7</span>
            <span class="rw-race-pill" id="rwRaceTakedown" aria-label="Takedown 0">💥 0</span>
            <span class="rw-race-pill" id="rwRaceCoins" aria-label="Koin balapan 0">🪙 +0</span>
          </div>
          <div class="rw-race-progress" id="rwRaceProgress" aria-hidden="true">
            <div class="rw-prog-track" id="rwProgTrack"></div>
            <span class="rw-prog-flag">🏁</span>
          </div>
          <div class="rw-nitro-wrap" id="rwNitroWrap" hidden>
            <span class="rw-nitro-icon" aria-hidden="true">⚡</span>
            <progress class="rw-nitro-progress" id="rwNitroBar" max="1" value="0" aria-label="Durasi Nitro"></progress>
          </div>
          <div class="rw-race-banner" id="rwRaceBanner"></div>
          <div class="rw-race-controls">
            <button type="button" class="rw-steer-btn" id="rwLeftBtn" aria-label="Belok kiri">◀</button>
            <div class="rw-race-actions">
              <button type="button" class="rw-spin-btn" id="rwSpinBtn" aria-label="Putar 360 derajat" title="Putar 360° (Spasi)">${SPIN_360_SVG}</button>
              <button type="button" class="rw-horn-btn" id="rwHornBtn" aria-label="Klakson mobil" title="Klakson (H)">${HORN_ICON_SVG}</button>
            </div>
            <button type="button" class="rw-steer-btn" id="rwRightBtn" aria-label="Belok kanan">▶</button>
          </div>
        </div>

        <!-- 3-2-1 Countdown Overlay -->
        <div class="rw-countdown-overlay" id="rwCountdownOverlay" hidden>
          <div class="rw-countdown-num" id="rwCountdownNum">3</div>
          <p class="rw-countdown-tip" id="rwCountdownTip" hidden>💡 Tips: Tekan <strong>Spasi</strong> untuk Putar 360°!</p>
        </div>
      </div>

      <p class="rw-cust-status" id="rwCustStatus" role="status" aria-live="polite">🔧 Pilih bagian mobil atau lintasan di bawah.</p>

      <!-- Garage Customizer Panel -->
      <div class="rw-customizer" id="rwCustomizer">
        <div class="rw-cust-cats" id="rwCustCats" role="tablist" aria-label="Kategori Kustomisasi">
          <button type="button" class="rw-cat-btn active" data-cat="bodies">Mobil</button>
          <button type="button" class="rw-cat-btn" data-cat="colors">Warna</button>
          <button type="button" class="rw-cat-btn" data-cat="wheels">Roda</button>
          <button type="button" class="rw-cat-btn" data-cat="accessories">Aksesori</button>
          <button type="button" class="rw-cat-btn" data-cat="biomes">Lintasan</button>
        </div>
        <div class="rw-biome-tools" id="rwBiomeTools" hidden>
          <label class="rw-weather-toggle" for="rwWeatherSwitch">
            <span class="rw-weather-copy">🌦️ Efek Cuaca & Atmosfer <small id="rwWeatherStateText">Aktif</small></span>
            <input type="checkbox" switch role="switch" class="oa-switch" id="rwWeatherSwitch" checked>
          </label>
        </div>
        <div class="rw-cust-items" id="rwCustItems"></div>
      </div>

      <!-- Race Finish Summary Dialog -->
      <dialog class="oa-dialog oa-dialog-shell rw-finish-dialog" id="rwFinishDialog" closedby="closerequest" aria-labelledby="rwFinishTitle">
        <div class="oa-dialog-header">
          <h3 id="rwFinishTitle" tabindex="-1">🏁 Balapan Selesai!</h3>
        </div>
        <div class="oa-dialog-body">
          <div class="rw-finish-rank" id="rwFinishRank">🏆 Juara #1!</div>
          <div class="rw-finish-stats" id="rwFinishStats"></div>
          <div class="rw-finish-actions">
            <button type="button" class="oa-btn" id="rwFinishAgainBtn">🏁 Balap Lagi</button>
            <button type="button" class="oa-gh" id="rwFinishGarageBtn">🔧 Ke Garasi</button>
          </div>
        </div>
      </dialog>
    </div>
  `;

  const stageEl = container.querySelector("#rwGrStage");
  const canvasHost = container.querySelector("#rwCanvasHost");
  const stageMaxBtn = container.querySelector("#rwStageMaxBtn");
  const tabGarage = container.querySelector("#rwTabGarage");
  const tabRace = container.querySelector("#rwTabRace");
  const garageHud = container.querySelector("#rwGarageHud");
  const snapBtn = container.querySelector("#rwSnapBtn");
  const garageRaceBtn = container.querySelector("#rwGarageRaceBtn");
  const raceHud = container.querySelector("#rwRaceHud");
  const raceLapEl = container.querySelector("#rwRaceLap");
  const racePosEl = container.querySelector("#rwRacePos");
  const raceTakedownEl = container.querySelector("#rwRaceTakedown");
  const raceCoinsEl = container.querySelector("#rwRaceCoins");
  const progTrackEl = container.querySelector("#rwProgTrack");
  const nitroWrapEl = container.querySelector("#rwNitroWrap");
  const nitroBarEl = container.querySelector("#rwNitroBar");
  const raceBannerEl = container.querySelector("#rwRaceBanner");
  const countdownOverlay = container.querySelector("#rwCountdownOverlay");
  const countdownNumEl = container.querySelector("#rwCountdownNum");
  const countdownTipEl = container.querySelector("#rwCountdownTip");
  const steerZones = container.querySelector("#rwSteerZones");
  const leftBtn = container.querySelector("#rwLeftBtn");
  const rightBtn = container.querySelector("#rwRightBtn");
  const spinBtn = container.querySelector("#rwSpinBtn");
  const hornBtn = container.querySelector("#rwHornBtn");
  const customizerEl = container.querySelector("#rwCustomizer");
  const custCatsEl = container.querySelector("#rwCustCats");
  const biomeToolsEl = container.querySelector("#rwBiomeTools");
  const weatherSwitchEl = container.querySelector("#rwWeatherSwitch");
  const weatherStateTextEl = container.querySelector("#rwWeatherStateText");
  const custItemsEl = container.querySelector("#rwCustItems");
  const custStatusEl = container.querySelector("#rwCustStatus");
  const finishDialog = container.querySelector("#rwFinishDialog");
  const finishRankEl = container.querySelector("#rwFinishRank");
  const finishStatsEl = container.querySelector("#rwFinishStats");
  const finishAgainBtn = container.querySelector("#rwFinishAgainBtn");
  const finishGarageBtn = container.querySelector("#rwFinishGarageBtn");

  // Three.js Renderer, Quality Tier, PBR Assets & Scene
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
  let qualityPreset = resolveQualityPreset(renderer);
  let PR = Math.min(window.devicePixelRatio || 1, qualityPreset.pixelRatioCap || 1.5);
  configureRendererPBR(THREE, renderer, qualityPreset);
  canvasHost.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const BASE_FOV = 58;
  const BASE_ASPECT = 16 / 9;
  const MAX_FOV = 105;
  const BASE_TAN_HALF_HFOV = Math.tan(((BASE_FOV / 2) * Math.PI) / 180) * BASE_ASPECT;
  let currentBaseFov = BASE_FOV;
  let fovBoost = 0;
  const camera = new THREE.PerspectiveCamera(BASE_FOV, BASE_ASPECT, 0.3, 3200);
  const hemi = new THREE.HemisphereLight(0xffffff, 0x556633, 0.85);
  scene.add(hemi);
  const sunL = new THREE.DirectionalLight(0xffffff, 1.8);
  sunL.position.set(120, 220, 90);
  scene.add(sunL);
  scene.add(sunL.target);

  const pbrAssets = createPBRAssetManager(renderer, { anisotropy: qualityPreset.anisotropy });
  const postPipeline = createPostPipeline(renderer, scene, camera, qualityPreset);
  const getPreset = () => qualityPreset;

  function isWeatherEnabled() {
    const cfg = store.getRewardStatus().carConfig;
    return cfg?.weatherEnabled !== false;
  }

  // Shared 3D car infrastructure & Circuit Race builders
  const raceAudio = createRaceAudio(store);
  const kit = createSceneKit(THREE, { scene, pbr: pbrAssets, preset: qualityPreset });
  const { V3, SWAY, FX, WeatherFX } = kit;
  const fxAdd = new FX(2000, true);
  const fxSmoke = new FX(1800, false);
  const weatherFX = new WeatherFX();

  const carFactory = createCarFactory(THREE, kit);
  const { makeCar, spinWheels } = carFactory;
  const garageRoom = createGarageRoom(THREE, kit, { scene, hemi, sunL, pbr: pbrAssets, getPreset });
  const raceProps = createRaceProps(THREE, kit, carFactory);
  const raceWorld = createRaceWorld(THREE, kit, {
    scene,
    hemi,
    sunL,
    fxAdd,
    fxSmoke,
    weatherFX,
    isWeatherEnabled,
    pbr: pbrAssets,
    getPreset
  });
  const {
    Track,
    makeFrame,
    place,
    trackPoint,
    buildWorld,
    applyWorldAtmosphere,
    updateShadowTarget
  } = raceWorld;
  const {
    makeNitroBottle,
    makeCoinMesh,
    makeRamp,
    makeDinoObstacle,
    makeBaksoCart,
    makeConeCluster,
    makeBarrier,
    makeAccidentScene,
    makeContainerTruck
  } = raceProps;

  // State
  const LANES = [-6.0, -2.0, 2.0, 6.0];
  const PLAYER_MAX_X = 8.2;
  const AI_MAX_X = 7.8;
  const OBS_MOVE_MAX_X = 6.8;
  let activeBiomeCfg = BIOME_CONFIGS.jungle;
  let activeTotalLaps = 2;
  let activeMaxCoins = 300;
  let subMode = "garage"; // "garage" | "race"
  let racePhase = "idle"; // "idle" | "countdown" | "racing" | "finish"
  let activeTab = true;
  let paused = false;
  let activeCat = "bodies";
  let activeCarBody = "racer";
  let garageYaw = 0.6;
  let garageDragX = null;
  let garageDownX = 0;
  let garageDownY = 0;
  let garageMoved = false;
  let lastGarageRevAt = 0;

  const P = {
    s: 0,
    x: 0,
    y: 0,
    vy: 0,
    pitch: 0,
    speed: 0,
    target: 32,
    steer: 0,
    vx: 0,
    spin: 0,
    spinV: 0,
    spinAttackT: 0,
    boostT: 0,
    boostMax: 1.6,
    spinCool: 0,
    inv: 0,
    car: null
  };
  const Inp = { l: false, r: false };
  const KeyInp = { l: false, r: false };
  const activePointers = new Map(); // pointerId -> "l" | "r"

  function syncSteerState() {
    let left = KeyInp.l;
    let right = KeyInp.r;
    for (const side of activePointers.values()) {
      if (side === "l") left = true;
      else if (side === "r") right = true;
    }
    Inp.l = left;
    Inp.r = right;
    leftBtn.classList.toggle("down", left);
    rightBtn.classList.toggle("down", right);
  }

  function resetInputs() {
    KeyInp.l = false;
    KeyInp.r = false;
    activePointers.clear();
    syncSteerState();
  }

  let aiCars = [];
  let pickups = [];
  let ramps = [];
  let obstacles = [];
  let progAiDots = [];
  let progPlayerDot = null;
  let countdownT = 0;
  let lastCountdownStep = 0;
  let hasShownSpinTip = false;
  let isStageMaximized = false;
  let savedScrollY = 0;
  const desktopMq =
    typeof window.matchMedia === "function"
      ? window.matchMedia("(hover: hover) and (pointer: fine)")
      : null;
  const isDesktopInput = () => (desktopMq ? desktopMq.matches : true);

  function syncSpinControlMode() {
    const desktop = isDesktopInput();
    spinBtn.hidden = desktop;
    if (!desktop) {
      countdownTipEl.hidden = true;
    }
  }

  function shouldLockPageScroll() {
    if (!activeTab) return false;
    if (isStageMaximized) return true;
    if (subMode === "race") {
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
    if (isStageMaximized) resize();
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
    if (isStageMaximized === want) return;
    isStageMaximized = want;
    stageEl.classList.toggle("is-maximized", isStageMaximized);
    if (isStageMaximized) {
      savedScrollY = window.scrollY || 0;
    }
    syncViewportLock();
    if (!isStageMaximized && !shouldLockPageScroll() && savedScrollY > 0) {
      window.scrollTo(0, savedScrollY);
      savedScrollY = 0;
    }
    stageMaxBtn.setAttribute("aria-pressed", String(isStageMaximized));
    stageMaxBtn.innerHTML = isStageMaximized ? MIN_ICON_SVG : MAX_ICON_SVG;
    stageMaxBtn.setAttribute(
      "aria-label",
      isStageMaximized ? "Perkecil layar kanvas" : "Perbesar layar kanvas"
    );
    stageMaxBtn.title = isStageMaximized ? "Perkecil kanvas (Esc)" : "Perbesar kanvas";
    resize();
    requestAnimationFrame(resetLockedViewport);
  }

  const onStageTouchMove = (e) => {
    if (isStageMaximized || subMode === "race") e.preventDefault();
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

  syncSpinControlMode();
  const onDesktopMqChange = () => syncSpinControlMode();
  desktopMq?.addEventListener?.("change", onDesktopMqChange);

  let raceTakedowns = 0;
  let raceJumps = 0;
  let raceCoinsRoad = 0;
  let raceCoinsTakedown = 0;
  let raceCoinsJump = 0;
  let raceCoinsFinish = 0;
  let raceCoinsEarned = 0;
  let raceLap = 1;
  let shake = 0;
  let bannerTimer = 0;
  const camPos = new V3();
  const camLook = new V3();
  const F1 = makeFrame();
  const F2 = makeFrame();
  const tv = new V3();
  const tv2 = new V3();
  let camSnap = true;

  function updateHudLap(lap, total) {
    raceLapEl.textContent = `🏁 ${lap}/${total}`;
    raceLapEl.setAttribute("aria-label", `Lap ${lap} dari ${total}`);
  }

  function updateHudPos(rank) {
    racePosEl.textContent = `🏆 #${rank}/7`;
    racePosEl.setAttribute("aria-label", `Posisi ${rank} dari 7`);
  }

  function updateHudTakedown(count) {
    raceTakedownEl.textContent = `💥 ${count}`;
    raceTakedownEl.setAttribute("aria-label", `Takedown ${count}`);
  }

  function updateHudCoins(count) {
    raceCoinsEl.textContent = `🪙 +${formatNumber(count)}`;
    raceCoinsEl.setAttribute("aria-label", `Koin balapan ${count}`);
  }

  function updateNitroBar() {
    if (P.boostT > 0.02 && racePhase === "racing") {
      nitroWrapEl.hidden = false;
      const frac = clamp(P.boostT / Math.max(0.45, P.boostMax), 0, 1);
      nitroBarEl.value = frac;
    } else {
      nitroWrapEl.hidden = true;
      nitroBarEl.value = 0;
    }
  }

  function rebuildProgressStrip() {
    progTrackEl.replaceChildren();
    progAiDots = aiCars.map((a) => {
      const dot = document.createElement("span");
      dot.className = `rw-prog-dot${a.isRival ? " rival" : ""}`;
      dot.style.background = a.colorHex;
      progTrackEl.appendChild(dot);
      return dot;
    });
    progPlayerDot = document.createElement("span");
    progPlayerDot.className = "rw-prog-dot player";
    progTrackEl.appendChild(progPlayerDot);
    updateProgressStrip();
  }

  function updateProgressStrip() {
    const totalDist = Math.max(1, Track.L * activeTotalLaps);
    if (progPlayerDot) {
      progPlayerDot.style.left = `${clamp((P.s / totalDist) * 100, 0, 100).toFixed(2)}%`;
    }
    for (let i = 0; i < aiCars.length; i++) {
      const dot = progAiDots[i];
      if (!dot) continue;
      dot.style.left = `${clamp((aiCars[i].s / totalDist) * 100, 0, 100).toFixed(2)}%`;
    }
  }

  function shouldPauseTimer() {
    return subMode === "garage" || racePhase === "countdown" || racePhase === "finish";
  }

  function notifyTimerPause() {
    onTimerPauseChange?.(shouldPauseTimer());
  }

  function syncBgm() {
    if (!activeTab || paused) {
      raceAudio.setBgmMode("off");
      raceAudio.setPaused(true);
      return;
    }
    raceAudio.setPaused(false);
    raceAudio.setBgmMode(subMode === "race" ? "race" : "garage");
  }

  function showRaceBanner(text) {
    raceBannerEl.textContent = text;
    raceBannerEl.classList.add("on");
    bannerTimer = 1.15;
  }

  function awardRaceCoins(amount, bucket = "road") {
    const room = Math.max(0, activeMaxCoins - raceCoinsEarned);
    const add = Math.min(room, Math.max(0, Math.round(amount)));
    if (add <= 0) return 0;
    raceCoinsEarned += add;
    if (bucket === "takedown") raceCoinsTakedown += add;
    else if (bucket === "jump") raceCoinsJump += add;
    else if (bucket === "finish") raceCoinsFinish += add;
    else raceCoinsRoad += add;
    const nextCoins = store.addArcadeCoins(add);
    onCoinsChange?.(nextCoins);
    updateHudCoins(raceCoinsEarned);
    return add;
  }

  function rebuildGarageCar() {
    const status = store.getRewardStatus();
    const cfg = status.carConfig;
    const isGarage = subMode === "garage";
    garageRoom.ensureBuilt();
    buildWorld(cfg.biome, { visible: !isGarage });
    garageRoom.updateBiomeMonitor(cfg.biome);
    garageRoom.setCar(makeCar(cfg, { flames: true, shadow: true }), {
      yaw: garageYaw,
      visible: isGarage
    });
    garageRoom.setVisible(isGarage);
    if (isGarage) {
      weatherFX.setHidden();
      garageRoom.applyAtmosphere();
      postPipeline.setBiomeGrade("garage");
    } else {
      applyWorldAtmosphere(cfg.biome, 0, { forceHdri: true });
      postPipeline.setBiomeGrade(cfg.biome);
    }
  }

  function clearRaceEntities() {
    if (P.car) {
      scene.remove(P.car);
      P.car = null;
    }
    for (const a of aiCars) scene.remove(a.g);
    aiCars = [];
    for (const p of pickups) scene.remove(p.g);
    pickups = [];
    for (const r of ramps) scene.remove(r.g);
    ramps = [];
    for (const o of obstacles) scene.remove(o.g);
    obstacles = [];
    progAiDots = [];
    progPlayerDot = null;
    progTrackEl.replaceChildren();
    nitroWrapEl.hidden = true;
    weatherFX.setHidden();
    countdownOverlay.hidden = true;
    countdownTipEl.hidden = true;
    if (finishDialog.open) finishDialog.close();
  }

  function startRace() {
    resetInputs();
    clearRaceEntities();
    const status = store.getRewardStatus();
    const cfg = status.carConfig;
    activeCarBody = cfg.body || "racer";
    activeBiomeCfg = BIOME_CONFIGS[cfg.biome] || BIOME_CONFIGS.jungle;
    activeTotalLaps = activeBiomeCfg.laps || 2;
    activeMaxCoins = activeBiomeCfg.maxCoins || 300;
    buildWorld(cfg.biome, { visible: true });
    garageRoom.updateBiomeMonitor(cfg.biome);
    garageRoom.setVisible(false);
    raceWorld.setVisible(true);
    applyWorldAtmosphere(cfg.biome, 0, { forceHdri: true });
    postPipeline.setBiomeGrade(cfg.biome);

    P.car = makeCar(cfg, { flames: true, shadow: true, headlights: true });
    scene.add(P.car);
    P.s = 0;
    P.x = 0;
    P.y = 0;
    P.vy = 0;
    P.pitch = 0;
    P.speed = 0;
    P.target = 32;
    P.steer = 0;
    P.vx = 0;
    P.spin = 0;
    P.spinV = 0;
    P.spinAttackT = 0;
    P.boostT = 0;
    P.boostMax = 1.6;
    P.spinCool = 0;
    P.inv = 0;
    fovBoost = 0;
    spinBtn.disabled = false;

    raceTakedowns = 0;
    raceJumps = 0;
    raceCoinsRoad = 0;
    raceCoinsTakedown = 0;
    raceCoinsJump = 0;
    raceCoinsFinish = 0;
    raceCoinsEarned = 0;
    raceLap = 1;
    racePhase = "countdown";
    countdownT = 2.7;
    lastCountdownStep = 4;
    camSnap = true;

    // Pick 1-2 Rival Turbo AI indices for this race, with 1 randomly chosen extra-fast Ace opponent
    const rivalCount = clamp(activeBiomeCfg.rivalCount || 1, 1, 2);
    const rivalIndices = new Set();
    const candidateIdx = [1, 2, 3, 4, 5];
    while (rivalIndices.size < rivalCount && candidateIdx.length > 0) {
      const pickAt = Math.floor(Math.random() * candidateIdx.length);
      rivalIndices.add(candidateIdx.splice(pickAt, 1)[0]);
    }
    const rivalList = Array.from(rivalIndices);
    const aceIdx = rivalList[Math.floor(Math.random() * rivalList.length)];
    const [aiMin, aiMax] = activeBiomeCfg.aiBaseRange || [28.0, 33.2];

    for (let i = 0; i < 6; i++) {
      const isRival = rivalIndices.has(i);
      const isAce = i === aceIdx;
      const colorHex = `#${new THREE.Color(AI_COLORS[i % AI_COLORS.length]).getHexString()}`;
      const g = makeCar(
        {
          body: isAce ? "formula" : isRival ? "racer" : AI_STYLES[i % AI_STYLES.length],
          primaryColor: colorHex,
          accentColor: isRival ? "#38f2ff" : "#ffffff",
          wheelStyle: isRival ? "sport" : "standard",
          accessory: isRival ? "spoiler" : "none"
        },
        { flames: isRival, shadow: true }
      );
      scene.add(g);
      const startX = LANES[i % LANES.length];
      const baseSpeed = isAce
        ? aiMax + rand(2.0, 2.7)
        : isRival
          ? rand(aiMin + 1.2, aiMax + 1.2)
          : rand(aiMin, aiMax);
      aiCars.push({
        g,
        colorHex,
        isRival,
        isAce,
        s: 14 + i * 18,
        x: startX,
        tx: startX,
        y: 0,
        vy: 0,
        pitch: 0,
        speed: 0,
        base: baseSpeed,
        vx: 0,
        yaw: 0,
        spinV: 0,
        cool: 0,
        inv: 0,
        boostT: 0,
        nitroCool: 0,
        rampCool: 0,
        lastSeenObs: null,
        lastSeenBoost: null,
        lt: rand(1.2, 3.2)
      });
    }

    // 4 Jump Ramps per lap + floating coin arcs (placed safely outside tunnels)
    const rampPositions = [];
    for (let i = 0; i < 4; i++) {
      let rs = 130 + i * (Track.L / 4);
      let tries = 0;
      while (Track.isNearTunnel(rs, 28) && tries < 12) {
        rs = (rs + 48) % Track.L;
        if (rs < 70) rs += 70;
        tries++;
      }
      const rx = pick(LANES);
      rampPositions.push(rs);
      const rg = makeRamp();
      scene.add(rg);
      place(rg, rs, rx, 0);
      ramps.push({ g: rg, s: rs, x: rx, cool: 0 });

      for (let k = 0; k < 3; k++) {
        const cg = makeCoinMesh();
        scene.add(cg);
        pickups.push({
          kind: "coin",
          g: cg,
          s: rs + 8 + k * 7,
          x: rx,
          y: k === 1 ? 3.6 : 2.3,
          cool: 0
        });
      }
    }

    // 4 3D Nitro Bottles per lap
    for (let i = 0; i < 4; i++) {
      const ns = 85 + i * (Track.L / 4);
      const nx = pick(LANES);
      const ng = makeNitroBottle();
      scene.add(ng);
      pickups.push({
        kind: "boost",
        g: ng,
        s: ns,
        x: nx,
        y: 0,
        cool: 0
      });
    }

    // 5 road coin lines (3 coins each = 15 road coins)
    for (let i = 0; i < 5; i++) {
      const baseS = 55 + i * ((Track.L - 90) / 5);
      const cx = pick(LANES);
      for (let k = 0; k < 3; k++) {
        const cg = makeCoinMesh();
        scene.add(cg);
        pickups.push({
          kind: "coin",
          g: cg,
          s: baseS + k * 6,
          x: cx,
          y: 0,
          cool: 0
        });
      }
    }

    // Progressive 3D Obstacles per lap (Dinos, Gerobak Bakso, Cones, Barriers) + 1 roadside accident
    const obsCount = activeBiomeCfg.obstacleCount || 8;
    const movingRatio = activeBiomeCfg.movingObsRatio || 0.25;
    const obsKinds = ["dino", "bakso", "cone", "barrier"];
    for (let i = 0; i < obsCount; i++) {
      let os = 72 + i * ((Track.L - 120) / obsCount);
      if (rampPositions.some((rs) => Math.abs(os - rs) < 28)) {
        os = Math.min(Track.L - 35, os + 32);
      }
      const kind = obsKinds[i % obsKinds.length];
      let g;
      let clearY = 1.8;
      let hitL = 2.4;
      let hitW = 2.1;
      let move = 0;
      let severity = "heavy";
      let msg = "🚧 Awas rintangan!";
      if (kind === "dino") {
        g = makeDinoObstacle(i);
        clearY = 2.6;
        hitL = 2.7;
        hitW = 2.2;
        move = i / Math.max(1, obsCount) < movingRatio * 2 || i % 2 === 0 ? 1.8 : 0;
        severity = "heavy";
        msg = "🦖 Awas Dinosaurus!";
      } else if (kind === "bakso") {
        g = makeBaksoCart();
        clearY = 2.4;
        hitL = 2.6;
        hitW = 2.1;
        move = movingRatio >= 0.45 && i % 3 === 1 ? 1.15 : 0;
        severity = "heavy";
        msg = "🍜 Awas Gerobak Bakso!";
      } else if (kind === "cone") {
        g = makeConeCluster();
        clearY = 1.5;
        hitL = 2.1;
        hitW = 2.0;
        severity = "light";
        msg = "🚧 Tersenggol Cone!";
      } else {
        g = makeBarrier();
        clearY = 1.6;
        hitL = 2.1;
        hitW = 2.3;
        severity = "light";
        msg = "🚧 Tersenggol Pembatas!";
      }
      scene.add(g);
      obstacles.push({
        kind,
        severity,
        g,
        s: os,
        x: pick(LANES),
        dir: pick([-1, 1]),
        move,
        clearY,
        hitL,
        hitW,
        msg,
        hitAnim: 0,
        ph: rand(0, 6)
      });
    }

    // Infrequent roadside accident (1 per lap on the road shoulder)
    let accS = Track.L * 0.58;
    if (rampPositions.some((rs) => Math.abs(accS - rs) < 30)) {
      accS += 36;
    }
    const accG = makeAccidentScene();
    scene.add(accG);
    obstacles.push({
      kind: "accident",
      severity: "heavy",
      g: accG,
      s: accS,
      x: pick([-6.8, 6.8]),
      dir: 1,
      move: 0,
      clearY: 2.2,
      hitL: 3.0,
      hitW: 2.4,
      msg: "🚨 Awas kecelakaan di pinggir jalan!",
      hitAnim: 0,
      ph: 0
    });

    // Infrequent Container Trucks (1-3 per lap, spaced cleanly from ramps and other obstacles)
    const [minTrucks, maxTrucks] = activeBiomeCfg.containerCount || [1, 2];
    const truckCount = minTrucks + Math.floor(Math.random() * (maxTrucks - minTrucks + 1));
    for (let t = 0; t < truckCount; t++) {
      let ts = 115 + t * ((Track.L - 180) / Math.max(1, truckCount)) + rand(12, 38);
      let tries = 0;
      while (
        tries < 14 &&
        (rampPositions.some((rs) => Math.abs(ts - rs) < 34) ||
          obstacles.some((ob) => Math.abs(ts - ob.s) < 24))
      ) {
        ts = ((ts + 34) % (Track.L - 110)) + 75;
        tries++;
      }
      const tg = makeContainerTruck(t);
      scene.add(tg);
      obstacles.push({
        kind: "container",
        severity: "heavy",
        g: tg,
        s: ts,
        x: pick(LANES),
        dir: 1,
        move: 0,
        clearY: 3.1,
        hitL: 4.6,
        hitW: 2.25,
        msg: "🚛 Awas Truk Kontainer!",
        hitAnim: 0,
        ph: rand(0, 6)
      });
    }

    updateHudLap(1, activeTotalLaps);
    updateHudPos(7);
    updateHudTakedown(0);
    updateHudCoins(0);
    updateNitroBar();
    rebuildProgressStrip();

    countdownOverlay.hidden = false;
    countdownNumEl.textContent = "3";
    const showTip = isDesktopInput() && !hasShownSpinTip;
    countdownTipEl.hidden = !showTip;
    if (showTip) hasShownSpinTip = true;
    raceBannerEl.classList.remove("on");
    notifyTimerPause();
    syncBgm();
  }

  function finishRace() {
    if (racePhase === "finish") return;
    racePhase = "finish";
    resetInputs();
    updateNitroBar();
    notifyTimerPause();
    raceAudio.engine(false, 0);
    raceAudio.finishFanfare();

    const rank = 1 + aiCars.filter((a) => a.s > P.s).length;
    const finishBonus = rank === 1 ? 40 : rank <= 3 ? 25 : 15;
    awardRaceCoins(finishBonus, "finish");

    trackPoint(P.s, P.x, 3, tv);
    fxAdd.burst(tv, 90, 24, 1.2, 2.8, 0.3, [0xffd23f, 0x38f2ff, 0xff6fa8, 0x7cff6b], 10, 6);

    const statusNow = store.getRewardStatus();
    const totalCoinsNow = statusNow.coins;
    const remSec = Math.max(0, Math.round(statusNow.playableSeconds || 0));
    const remClock = `${String(Math.floor(remSec / 60)).padStart(2, "0")}:${String(remSec % 60).padStart(2, "0")}`;
    finishRankEl.textContent =
      rank === 1 ? "🏆 Juara #1!" : rank <= 3 ? `🥈 Posisi #${rank}!` : `🏁 Finis Posisi #${rank}`;
    finishStatsEl.innerHTML = `
      <div class="rw-finish-row"><span>🪙 Koin Jalanan</span><strong>+${formatNumber(raceCoinsRoad)}</strong></div>
      <div class="rw-finish-row"><span>💥 Takedown 360° (${raceTakedowns}×)</span><strong>+${formatNumber(raceCoinsTakedown)}</strong></div>
      <div class="rw-finish-row"><span>🚀 Lompatan Ramp (${raceJumps}×)</span><strong>+${formatNumber(raceCoinsJump)}</strong></div>
      <div class="rw-finish-row"><span>🏆 Bonus Finis (#${rank})</span><strong>+${formatNumber(raceCoinsFinish)}</strong></div>
      <div class="rw-finish-row total"><span>Total Koin Balapan Ini</span><strong>+${formatNumber(raceCoinsEarned)} 🪙</strong></div>
      <div class="rw-finish-row"><span>Total Koin Kamu Sekarang</span><strong>${formatNumber(totalCoinsNow)} 🪙</strong></div>
      <div class="rw-finish-row"><span>⏱️ Sisa Waktu Bermain</span><strong>${remClock}</strong></div>
    `;
    if (!finishDialog.open) {
      finishDialog.showModal();
      finishAgainBtn.focus({ preventScroll: true });
      requestAnimationFrame(resetLockedViewport);
    }
  }

  function triggerSpinAttack() {
    if (subMode !== "race" || racePhase !== "racing" || paused || !activeTab || P.spinCool > 0) return;
    P.spinCool = 1.3;
    P.spinAttackT = 0.9;
    P.spinV = 18;
    if (P.boostT < 0.45) {
      P.boostT = 0.45;
      P.boostMax = 0.45;
    }
    raceAudio.spin();
    spinBtn.disabled = true;

    let hitAny = false;
    for (const o of aiCars) {
      const ds = wrapDelta(o.s, P.s, Track.L);
      if (Math.abs(ds) < 8.5 && Math.abs(o.x - P.x) < 5.6 && Math.abs(o.y - P.y) < 2.4) {
        hitAny = true;
        const dir = o.x >= P.x ? 1 : -1;
        o.vx = dir * 16;
        o.spinV = dir * 15;
        o.speed = Math.max(8, o.speed * 0.35);
        o.boostT = 0;
        o.cool = 1.2;
        trackPoint(o.s, o.x, 1.2 + o.y, tv);
        fxAdd.burst(tv, 36, 18, 0.8, 2.2, 0.3, [0xffd23f, 0x38f2ff, 0xff6fa8, 0xffffff], 12, 5);
      }
    }

    if (hitAny) {
      shake = 0.85;
      raceTakedowns += 1;
      updateHudTakedown(raceTakedowns);
      raceAudio.takedown();
      awardRaceCoins(15, "takedown");
      showRaceBanner("💥 TAKEDOWN 360°! +15 🪙");
    }
  }

  function captureCarSnapshot() {
    const status = store.getRewardStatus();
    return carFactory.captureCarSnapshot(status.carConfig);
  }

  function setCustStatus(text, tone = "info") {
    custStatusEl.textContent = text;
    custStatusEl.classList.toggle("is-ok", tone === "ok");
    custStatusEl.classList.toggle("is-warn", tone === "warn");
  }

  async function saveSnapshotToStory() {
    const player = store.getCurrentPlayer();
    if (!player || !storyStore) return;
    const dataUrl = captureCarSnapshot();
    await storyStore.saveCarSnapshot(player.id, dataUrl);
    onSnapshotSaved?.(dataUrl);
    setCustStatus("📸 Stiker mobil tersimpan ke Studio Cerita!", "ok");
    raceAudio.coin();
  }

  function renderCustomizer() {
    const status = store.getRewardStatus();
    const cfg = status.carConfig;
    const unlocked = status.unlockedParts;
    const items = GARAGE_CATALOG[activeCat] || [];

    custCatsEl.querySelectorAll("[data-cat]").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.cat === activeCat);
    });

    const isBiomes = activeCat === "biomes";
    biomeToolsEl.hidden = !isBiomes;
    const weatherOn = cfg.weatherEnabled !== false;
    weatherSwitchEl.checked = weatherOn;
    weatherStateTextEl.textContent = weatherOn ? "Aktif" : "Mati";

    custItemsEl.classList.toggle("colors", activeCat === "colors");
    custItemsEl.dataset.cat = activeCat;
    custItemsEl.replaceChildren();
    items.forEach((item) => {
      const isUnlocked = unlocked[activeCat]?.includes(item.id);
      const equippedKey =
        activeCat === "bodies"
          ? "body"
          : activeCat === "colors"
            ? "primaryColor"
            : activeCat === "wheels"
              ? "wheelStyle"
              : activeCat === "accessories"
                ? "accessory"
                : "biome";
      const isEquipped = cfg[equippedKey] === item.id;
      const costText = formatNumber(item.cost);

      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `rw-part-btn${isEquipped ? " equipped" : ""}${!isUnlocked ? " locked" : ""}`;
      if (activeCat === "colors") {
        btn.innerHTML = `<span class="rw-color-dot" style="background:${item.id}"></span><span>${item.label}</span><small>${isEquipped ? "Dipakai" : isUnlocked ? "Pakai" : `🪙 ${costText}`}</small>`;
      } else if (isBiomes && item.badge) {
        btn.innerHTML = `<span>${item.icon ? `${item.icon} ` : ""}${item.label}</span><span class="rw-part-meta">${item.badge}</span><small>${isEquipped ? "Dipakai" : isUnlocked ? "Pakai" : `🪙 ${costText}`}</small>`;
      } else {
        btn.innerHTML = `<span>${item.icon ? `${item.icon} ` : ""}${item.label}</span><small>${isEquipped ? "Dipakai" : isUnlocked ? "Pakai" : `🪙 ${costText}`}</small>`;
      }

      btn.addEventListener("click", async () => {
        raceAudio.init();
        if (!isUnlocked) {
          const res = store.unlockCarPart(activeCat, item.id, item.cost);
          if (!res.ok) {
            raceAudio.bump();
            setCustStatus(
              `⚠️ Koin belum cukup (butuh 🪙 ${costText}). Kerjakan soal atau balapan untuk dapat koin!`,
              "warn"
            );
            return;
          }
          onCoinsChange?.(res.coins);
          raceAudio.coin();
          setCustStatus(`🎉 ${item.label} terbuka!`, "ok");
        } else {
          raceAudio.horn();
          setCustStatus(`✅ ${item.label} dipakai!`, "ok");
        }
        store.saveCarConfig({ [equippedKey]: item.id });
        rebuildGarageCar();
        renderCustomizer();
        const player = store.getCurrentPlayer();
        if (player && storyStore) {
          const dataUrl = captureCarSnapshot();
          await storyStore.saveCarSnapshot(player.id, dataUrl);
          onSnapshotSaved?.(dataUrl);
        }
      });
      custItemsEl.appendChild(btn);
    });
  }

  function switchSubMode(next) {
    resetInputs();
    subMode = next === "race" ? "race" : "garage";
    const isRace = subMode === "race";
    tabGarage.classList.toggle("active", !isRace);
    tabGarage.setAttribute("aria-selected", String(!isRace));
    tabRace.classList.toggle("active", isRace);
    tabRace.setAttribute("aria-selected", String(isRace));
    garageHud.hidden = isRace;
    custStatusEl.hidden = isRace;
    customizerEl.hidden = isRace;
    raceHud.hidden = !isRace;

    if (isRace) {
      window.scrollTo(0, 0);
      syncViewportLock();
      raceAudio.init();
      startRace();
      requestAnimationFrame(resetLockedViewport);
    } else {
      racePhase = "idle";
      camSnap = true;
      fovBoost = 0;
      clearRaceEntities();
      raceAudio.engine(false, 0);
      rebuildGarageCar();
      renderCustomizer();
      syncViewportLock();
      notifyTimerPause();
      syncBgm();
    }
  }

  tabGarage.addEventListener("click", () => switchSubMode("garage"));
  tabRace.addEventListener("click", () => switchSubMode("race"));
  garageRaceBtn.addEventListener("click", () => tabRace.click());
  stageMaxBtn.addEventListener("click", () => setStageMaximized(!isStageMaximized));
  snapBtn.addEventListener("click", () => {
    raceAudio.init();
    saveSnapshotToStory();
  });

  finishAgainBtn.addEventListener("click", () => {
    if (finishDialog.open) finishDialog.close();
    raceAudio.init();
    startRace();
  });
  finishGarageBtn.addEventListener("click", () => {
    if (finishDialog.open) finishDialog.close();
    setStageMaximized(false);
    switchSubMode("garage");
  });
  finishDialog.addEventListener("cancel", () => {
    setStageMaximized(false);
    switchSubMode("garage");
  });

  weatherSwitchEl.addEventListener("change", () => {
    raceAudio.init();
    const enabled = Boolean(weatherSwitchEl.checked);
    store.saveCarConfig({ weatherEnabled: enabled });
    weatherStateTextEl.textContent = enabled ? "Aktif" : "Mati";
    setCustStatus(
      enabled ? "🌦️ Efek cuaca & atmosfer diaktifkan." : "☀️ Efek cuaca & atmosfer dimatikan.",
      "ok"
    );
  });

  custCatsEl.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-cat]");
    if (!btn) return;
    activeCat = btn.dataset.cat;
    renderCustomizer();
  });

  // Unlock WebAudio BGM on first user interaction inside Garage/Race
  const unlockAudioOnGesture = () => {
    if (!activeTab || paused) return;
    raceAudio.init();
    syncBgm();
  };
  container.addEventListener("pointerdown", unlockAudioOnGesture, { passive: true });

  // Garage drag rotation + tap-to-rev
  const domEl = renderer.domElement;
  domEl.addEventListener("pointerdown", (e) => {
    if (subMode !== "garage") return;
    garageDragX = e.clientX;
    garageDownX = e.clientX;
    garageDownY = e.clientY;
    garageMoved = false;
    try {
      domEl.setPointerCapture(e.pointerId);
    } catch {
      // Ignore
    }
  });
  domEl.addEventListener("pointermove", (e) => {
    if (subMode !== "garage" || garageDragX === null) return;
    if (!garageMoved && Math.hypot(e.clientX - garageDownX, e.clientY - garageDownY) > 8) {
      garageMoved = true;
    }
    const dx = e.clientX - garageDragX;
    garageDragX = e.clientX;
    garageYaw += dx * 0.012;
  });
  const endDrag = (allowRev = false) => {
    const wasDragging = garageDragX !== null;
    const wasTap = wasDragging && !garageMoved;
    garageDragX = null;
    garageMoved = false;
    if (allowRev && wasTap && subMode === "garage" && activeTab && !paused) {
      const now = performance.now();
      if (now - lastGarageRevAt >= 650) {
        lastGarageRevAt = now;
        raceAudio.rev();
      }
    }
  };
  domEl.addEventListener("pointerup", () => endDrag(true));
  domEl.addEventListener("pointercancel", () => endDrag(false));

  // Prevent double-tap/double-click zoom anywhere inside the 3D stage
  // (covers #rwSpinBtn even when disabled, steer buttons/zones, #rwStageMaxBtn, and canvas on iOS Safari)
  const preventContextMenu = (e) => e.preventDefault();
  const preventSelectStart = (e) => e.preventDefault();
  const isViewportZoomed = () => (window.visualViewport?.scale || 1) > 1.02;
  const preventZoomInGesture = (e) => {
    // Allow pinch-out if iOS Safari has already zoomed the visual viewport in
    if (isViewportZoomed() && typeof e.scale === "number" && e.scale < 1) {
      return;
    }
    e.preventDefault();
  };
  const preventRaceGesture = (e) => {
    if (activeTab && (isStageMaximized || subMode === "race")) {
      preventZoomInGesture(e);
    }
  };
  stageEl.addEventListener("dblclick", (e) => {
    if (!isViewportZoomed()) e.preventDefault();
  });
  stageEl.addEventListener("contextmenu", preventContextMenu);
  stageEl.addEventListener("selectstart", preventSelectStart);
  stageEl.addEventListener("gesturestart", preventZoomInGesture, { passive: false });
  stageEl.addEventListener("gesturechange", preventZoomInGesture, { passive: false });
  stageEl.addEventListener("gestureend", preventZoomInGesture, { passive: false });
  document.addEventListener("gesturestart", preventRaceGesture, { passive: false });
  document.addEventListener("gesturechange", preventRaceGesture, { passive: false });

  let lastTapMs = 0;
  let lastTapTarget = null;
  let lastTapX = -1;
  let lastTapY = -1;
  stageEl.addEventListener(
    "touchend",
    (e) => {
      const now = performance.now();
      const touch = e.changedTouches && e.changedTouches[0];
      const x = touch ? touch.clientX : -1;
      const y = touch ? touch.clientY : -1;
      const nearSameSpot =
        x >= 0 && lastTapX >= 0 && Math.hypot(x - lastTapX, y - lastTapY) < 48;
      if (!isViewportZoomed() && now - lastTapMs < 300 && (e.target === lastTapTarget || nearSameSpot)) {
        e.preventDefault();
      }
      lastTapMs = now;
      lastTapTarget = e.target;
      lastTapX = x;
      lastTapY = y;
    },
    { passive: false }
  );

  // Race controls (visible arrow buttons + NFS-style split-screen touch zones behind them)
  raceHud.addEventListener("contextmenu", preventContextMenu);
  spinBtn.addEventListener("contextmenu", preventContextMenu);

  const sideFromClientX = (clientX) => {
    const rect = raceHud.getBoundingClientRect();
    return clientX < rect.left + rect.width / 2 ? "l" : "r";
  };

  const releasePointer = (e) => {
    if (activePointers.delete(e.pointerId)) {
      syncSteerState();
    }
  };

  const bindSteerBtn = (btn, side) => {
    const down = (e) => {
      e.preventDefault();
      if (!activeTab || subMode !== "race" || paused) return;
      raceAudio.init();
      activePointers.set(e.pointerId, side);
      try {
        btn.setPointerCapture(e.pointerId);
      } catch {
        // Ignore
      }
      syncSteerState();
    };
    btn.addEventListener("pointerdown", down);
    btn.addEventListener("pointerup", releasePointer);
    btn.addEventListener("pointercancel", releasePointer);
    btn.addEventListener("lostpointercapture", releasePointer);
    btn.addEventListener("contextmenu", preventContextMenu);
  };
  bindSteerBtn(leftBtn, "l");
  bindSteerBtn(rightBtn, "r");

  if (steerZones) {
    steerZones.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      if (!activeTab || subMode !== "race" || paused) return;
      raceAudio.init();
      activePointers.set(e.pointerId, sideFromClientX(e.clientX));
      try {
        steerZones.setPointerCapture(e.pointerId);
      } catch {
        // Ignore
      }
      syncSteerState();
    });
    steerZones.addEventListener("pointermove", (e) => {
      if (!activePointers.has(e.pointerId)) return;
      const nextSide = sideFromClientX(e.clientX);
      if (activePointers.get(e.pointerId) !== nextSide) {
        activePointers.set(e.pointerId, nextSide);
        syncSteerState();
      }
    });
    steerZones.addEventListener("pointerup", releasePointer);
    steerZones.addEventListener("pointercancel", releasePointer);
    steerZones.addEventListener("lostpointercapture", releasePointer);
    steerZones.addEventListener("contextmenu", preventContextMenu);
  }

  let lastHornAt = 0;
  let hornAnimTimer = null;
  function triggerCarHorn() {
    if (!activeTab || subMode !== "race" || paused) return;
    const now = performance.now();
    if (now - lastHornAt < 180) return;
    lastHornAt = now;
    raceAudio.carHorn(activeCarBody);
    hornBtn.classList.add("honking");
    if (hornAnimTimer) clearTimeout(hornAnimTimer);
    hornAnimTimer = setTimeout(() => hornBtn.classList.remove("honking"), 180);
    if (P.car) {
      trackPoint(P.s, P.x, 2.2 + P.y, tv);
      fxAdd.burst(tv, 8, 5, 0.4, 1.1, 0.25, [0xffd23f, 0x38f2ff, 0xffffff], -2, 3);
    }
  }

  spinBtn.addEventListener("click", triggerSpinAttack);
  hornBtn.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    triggerCarHorn();
  });
  hornBtn.addEventListener("click", triggerCarHorn);
  hornBtn.addEventListener("contextmenu", preventContextMenu);

  const onKeyDown = (e) => {
    if (e.key === "Escape" && isStageMaximized) {
      if (!document.querySelector("dialog[open]")) {
        setStageMaximized(false);
        e.preventDefault();
      }
      return;
    }
    if (!activeTab || subMode !== "race" || paused) return;
    if (e.key === "ArrowLeft" || e.key === "a" || e.key === "A") {
      KeyInp.l = true;
      syncSteerState();
      e.preventDefault();
    } else if (e.key === "ArrowRight" || e.key === "d" || e.key === "D") {
      KeyInp.r = true;
      syncSteerState();
      e.preventDefault();
    } else if (e.key === " ") {
      triggerSpinAttack();
      e.preventDefault();
    } else if (e.key === "h" || e.key === "H") {
      triggerCarHorn();
      e.preventDefault();
    }
  };
  const onKeyUp = (e) => {
    if (e.key === "ArrowLeft" || e.key === "a" || e.key === "A") {
      KeyInp.l = false;
      syncSteerState();
    }
    if (e.key === "ArrowRight" || e.key === "d" || e.key === "D") {
      KeyInp.r = false;
      syncSteerState();
    }
    if (e.key === " " && activeTab && subMode === "race" && !paused) {
      e.preventDefault();
    }
  };
  const onWindowBlur = () => resetInputs();
  const onVisibilityChange = () => {
    if (document.hidden) resetInputs();
  };
  window.addEventListener("keydown", onKeyDown);
  window.addEventListener("keyup", onKeyUp);
  window.addEventListener("blur", onWindowBlur);
  document.addEventListener("visibilitychange", onVisibilityChange);

  function applyQualityTier(choice) {
    qualityPreset = resolveQualityPreset(renderer, choice);
    PR = Math.min(window.devicePixelRatio || 1, qualityPreset.pixelRatioCap || 1.5);
    configureRendererPBR(THREE, renderer, qualityPreset);
    pbrAssets.setAnisotropy(qualityPreset.anisotropy);
    const shaderModeChanged = Boolean(kit.setQualityPreset?.(qualityPreset));
    postPipeline.setPreset(qualityPreset);
    const cfg = store.getRewardStatus().carConfig;
    const b = raceWorld.getCurrentBiome() || cfg.biome;
    if (shaderModeChanged) {
      garageRoom.dispose();
      buildWorld(b, { visible: subMode !== "garage", forceRebuild: true });
      if (subMode === "garage") {
        rebuildGarageCar();
      } else {
        garageRoom.ensureBuilt();
        garageRoom.updateBiomeMonitor(b);
        garageRoom.setVisible(false);
        if (P.car) {
          const prevPos = P.car.position.clone();
          const prevQuat = P.car.quaternion.clone();
          scene.remove(P.car);
          P.car = makeCar(cfg, { flames: true, shadow: true, headlights: true });
          P.car.position.copy(prevPos);
          P.car.quaternion.copy(prevQuat);
          scene.add(P.car);
        }
      }
    }
    if (subMode === "garage") {
      garageRoom.applyAtmosphere();
      postPipeline.setBiomeGrade("garage");
    } else {
      applyWorldAtmosphere(b, 0, { forceHdri: true });
      postPipeline.setBiomeGrade(b);
    }
    resize();
  }

  const onQualityChange = (e) => applyQualityTier(e?.detail?.choice);
  window.addEventListener("oa:quality-change", onQualityChange);

  function resize() {
    const rect = canvasHost.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const aspect = rect.width / rect.height;
    renderer.setSize(rect.width, rect.height, false);
    postPipeline.setSize(rect.width, rect.height);
    camera.aspect = aspect;
    if (aspect < BASE_ASPECT) {
      // Dynamic horizontal FOV: widen vertical FOV on portrait viewports so side lanes stay visible
      const vFovDeg = (2 * Math.atan(BASE_TAN_HALF_HFOV / aspect) * 180) / Math.PI;
      currentBaseFov = Math.min(MAX_FOV, Math.max(BASE_FOV, vFovDeg));
    } else {
      currentBaseFov = BASE_FOV;
    }
    camera.fov = Math.min(MAX_FOV, currentBaseFov + fovBoost);
    camera.updateProjectionMatrix();
    for (const f of [fxAdd, fxSmoke]) {
      f.mat.uniforms.scale.value = rect.height * PR * 0.85;
    }
  }

  function pickSafeLane(avoidX) {
    let best = LANES[0];
    let bestDist = -1;
    for (const lx of LANES) {
      const d = Math.abs(lx - avoidX) + rand(0, 1.2);
      if (d > bestDist) {
        bestDist = d;
        best = lx;
      }
    }
    return best;
  }

  function updatePlayerHeadlights(tunnelFac) {
    if (!P.car?.userData?.headlightMat) return;
    const baseNight = activeBiomeCfg?.isNight ? 0.085 : 0;
    const op = Math.max(baseNight, tunnelFac * 0.17);
    P.car.userData.headlightMat.opacity = op;
    const show = op > 0.01;
    for (const b of P.car.userData.headlightBeams || []) {
      b.visible = show;
    }
  }

  const ro = typeof ResizeObserver === "function" ? new ResizeObserver(resize) : null;
  ro?.observe(canvasHost);

  let rafId = null;
  let lastTime = performance.now();
  let elapsed = 0;

  function tick(now) {
    rafId = requestAnimationFrame(tick);
    const dt = Math.min(0.05, (now - lastTime) / 1000);
    lastTime = now;
    if (!activeTab || paused) {
      raceAudio.engine(false, 0);
      return;
    }

    elapsed += dt;
    SWAY.value = elapsed;
    fxAdd.update(dt);
    fxSmoke.update(dt);

    if (subMode === "garage") {
      weatherFX.setHidden();
      if (fovBoost > 0.01) {
        fovBoost = 0;
        camera.fov = currentBaseFov;
        camera.updateProjectionMatrix();
      }
      if (garageDragX === null) garageYaw += dt * 0.55;
      garageRoom.update(elapsed, garageYaw);
      tv.set(3.4, 3.9, 9.4);
      tv2.set(-0.3, 1.6, -1.5);
      if (camSnap) {
        camera.position.copy(tv);
        camSnap = false;
      } else {
        camera.position.lerp(tv, 1 - Math.exp(-dt * 6));
      }
      camera.lookAt(tv2);
      raceAudio.engine(false, 0);
    } else if (P.car) {
      if (bannerTimer > 0) {
        bannerTimer -= dt;
        if (bannerTimer <= 0) raceBannerEl.classList.remove("on");
      }

      if (racePhase === "countdown") {
        countdownT -= dt;
        const step = countdownT > 1.8 ? 3 : countdownT > 0.9 ? 2 : countdownT > 0 ? 1 : 0;
        if (step !== lastCountdownStep) {
          lastCountdownStep = step;
          countdownNumEl.classList.remove("rw-countdown-num");
          void countdownNumEl.offsetWidth;
          countdownNumEl.classList.add("rw-countdown-num");
          if (step > 0) {
            countdownNumEl.textContent = String(step);
            raceAudio.countdownBeep(false);
          } else {
            countdownNumEl.textContent = "GAS!";
            raceAudio.countdownBeep(true);
          }
        }
        if (countdownT <= -0.25) {
          racePhase = "racing";
          countdownOverlay.hidden = true;
          showRaceBanner("🏁 GAS! Hindari rintangan & kejar koin!");
          notifyTimerPause();
        }
        place(P.car, P.s, P.x, 0, 0);
        updatePlayerHeadlights(Track.tunnelFactor(P.s));
        for (const o of aiCars) place(o.g, o.s, o.x, 0, 0);
        for (const pk of pickups) {
          pk.g.visible = true;
          place(pk.g, pk.s, pk.x, pk.y || 0, elapsed * 2);
          if (pk.kind === "boost" && pk.g.userData.bottle) {
            pk.g.userData.bottle.position.y = 1.35 + Math.sin(elapsed * 4) * 0.2;
          }
        }
        for (const obs of obstacles) {
          place(obs.g, obs.s, obs.x, 0, obs.kind === "dino" ? Math.PI : 0);
        }
        Track.frame(P.s - 15.5, F1);
        Track.frame(P.s + 17, F2);
        tv.copy(F1.p).addScaledVector(F1.side, P.x * 0.58).addScaledVector(F1.up, 7.0);
        tv2.copy(F2.p).addScaledVector(F2.side, P.x * 0.36).addScaledVector(F2.up, 2.1);
        if (camSnap) {
          camPos.copy(tv);
          camLook.copy(tv2);
          camSnap = false;
        } else {
          camPos.lerp(tv, 1 - Math.exp(-dt * 5));
          camLook.lerp(tv2, 1 - Math.exp(-dt * 7));
        }
        camera.position.copy(camPos);
        camera.lookAt(camLook);
        weatherFX.update(dt, camera.position, isWeatherEnabled(), Track.tunnelFactor(P.s), elapsed);
        updateProgressStrip();
        raceAudio.engine(true, step === 0 ? 14 : 2);
      } else if (racePhase === "finish") {
        P.speed = damp(P.speed, 0, 2.5, dt);
        P.s += P.speed * dt;
        fovBoost = damp(fovBoost, 0, 4, dt);
        const desiredFov = Math.min(MAX_FOV, currentBaseFov + fovBoost);
        if (Math.abs(camera.fov - desiredFov) > 0.05) {
          camera.fov = desiredFov;
          camera.updateProjectionMatrix();
        }
        place(P.car, P.s, P.x, 0, P.spin);
        spinWheels(P.car, P.speed * dt);
        for (const o of aiCars) {
          o.s += o.speed * dt;
          place(o.g, o.s, o.x, 0, o.yaw);
          spinWheels(o.g, o.speed * dt);
        }
        Track.frame(P.s - 15.5, F1);
        Track.frame(P.s + 17, F2);
        tv.copy(F1.p).addScaledVector(F1.side, P.x * 0.58).addScaledVector(F1.up, 7.8);
        tv2.copy(F2.p).addScaledVector(F2.side, P.x * 0.36).addScaledVector(F2.up, 2.1);
        camPos.lerp(tv, 1 - Math.exp(-dt * 4));
        camLook.lerp(tv2, 1 - Math.exp(-dt * 5));
        camera.position.copy(camPos);
        camera.lookAt(camLook);
        weatherFX.update(dt, camera.position, isWeatherEnabled(), Track.tunnelFactor(P.s), elapsed);
        raceAudio.engine(false, 0);
      } else {
        // Active racing
        if (P.spinCool > 0) {
          P.spinCool = Math.max(0, P.spinCool - dt);
          if (P.spinCool <= 0) spinBtn.disabled = false;
        }
        if (P.spinAttackT > 0) P.spinAttackT = Math.max(0, P.spinAttackT - dt);
        if (P.inv > 0) P.inv = Math.max(0, P.inv - dt);

        const inp = (Inp.r ? 1 : 0) - (Inp.l ? 1 : 0);
        P.steer = damp(P.steer, inp, 10, dt);
        P.x = clamp(P.x + P.steer * 12.8 * dt + P.vx * dt, -PLAYER_MAX_X, PLAYER_MAX_X);
        P.vx = damp(P.vx, 0, 4, dt);

        if (P.boostT > 0) {
          P.boostT = Math.max(0, P.boostT - dt);
          P.target = 56;
        } else {
          P.target = 36;
        }
        P.speed = damp(P.speed, P.target, 2.4, dt);
        const prevS = P.s;
        P.s += P.speed * dt;
        updateNitroBar();

        // Smooth dynamic FOV kick during Nitro boost
        fovBoost = damp(fovBoost, P.boostT > 0 ? 7.5 : 0, 5.5, dt);
        const desiredFov = Math.min(MAX_FOV, currentBaseFov + fovBoost);
        if (Math.abs(camera.fov - desiredFov) > 0.05) {
          camera.fov = desiredFov;
          camera.updateProjectionMatrix();
        }

        // Vertical jump physics
        if (P.y > 0 || P.vy !== 0) {
          P.vy -= 34 * dt;
          P.y += P.vy * dt;
          if (P.y <= 0) {
            P.y = 0;
            P.vy = 0;
            P.pitch = 0;
            trackPoint(P.s, P.x, 0.3, tv);
            fxSmoke.burst(tv, 10, 6, 0.5, 1.5, 3.5, [0xe2e8f0], 0, 1);
          } else {
            P.pitch = clamp(P.vy * 0.032, -0.32, 0.42);
          }
        } else {
          P.pitch = damp(P.pitch, 0, 10, dt);
        }

        const curLap = Math.min(activeTotalLaps, Math.floor(P.s / Track.L) + 1);
        if (curLap > raceLap && P.s < Track.L * activeTotalLaps) {
          raceLap = curLap;
          updateHudLap(raceLap, activeTotalLaps);
          raceAudio.horn();
          showRaceBanner(
            raceLap === activeTotalLaps ? "🔥 LAP TERAKHIR!" : `🏁 LAP ${raceLap}/${activeTotalLaps}!`
          );
        }

        P.spin += P.spinV * dt;
        P.spinV = damp(P.spinV, 0, 3.2, dt);
        if (Math.abs(P.spinV) < 0.6) {
          P.spinV = 0;
          P.spin = damp(P.spin, Math.round(P.spin / 6.283) * 6.283, 7, dt);
        }
        place(P.car, P.s, P.x, P.y, -P.steer * 0.32 + P.spin);
        if (P.pitch) P.car.rotateX(P.pitch);
        P.car.visible = !(P.inv > 0 && Math.floor(P.inv * 12) % 2 === 0);
        spinWheels(P.car, P.speed * dt);

        if (P.boostT > 0) {
          trackPoint(P.s - 2.4, P.x, 0.7 + P.y, tv);
          fxAdd.add(
            tv.x,
            tv.y,
            tv.z,
            rand(-1.2, 1.2),
            rand(0, 2.2),
            rand(-1.2, 1.2),
            0.35,
            1.7,
            0.3,
            pick([0xff9d00, 0xffd23f, 0x38f2ff]),
            0,
            2
          );
        }

        // Pointer #9 Particles: Wet road tire water spray, exhaust smoke/steam, desert dust & sharp drift sparks
        if (P.y <= 0.12 && P.speed > 12) {
          const wetness = activeBiomeCfg.wetness || 0;
          const extraFx = qualityPreset.extraParticles;
          if (wetness >= 0.3 && Math.random() < dt * (extraFx ? 36 : 16) * wetness) {
            for (const wx of [-1.05, 1.05]) {
              trackPoint(P.s - 1.9, P.x + wx, 0.25, tv);
              fxSmoke.add(
                tv.x,
                tv.y,
                tv.z,
                rand(-1.6, 1.6) + wx * 1.4,
                rand(1.4, 3.6),
                rand(-1.6, 1.6),
                0.46,
                0.95,
                2.55,
                activeBiomeCfg.isNight ? 0x93c5fd : 0xe0f2fe,
                6.5,
                1.4,
                0.42 * wetness
              );
            }
          } else if (activeBiomeCfg.groundTex === "sand" && Math.random() < dt * (extraFx ? 22 : 10)) {
            trackPoint(P.s - 2.1, P.x + rand(-1.0, 1.0), 0.28, tv);
            fxSmoke.add(
              tv.x,
              tv.y,
              tv.z,
              rand(-1.4, 1.4),
              rand(0.9, 2.2),
              rand(-1.4, 1.4),
              0.55,
              1.1,
              3.1,
              0xe8c38d,
              1.2,
              1.5,
              0.36
            );
          }

          // Subtle exhaust smoke / steam puff
          if (extraFx && Math.random() < dt * 14) {
            trackPoint(P.s - 2.35, P.x + rand(-0.45, 0.45), 0.5, tv);
            fxSmoke.add(
              tv.x,
              tv.y,
              tv.z,
              rand(-0.5, 0.5),
              rand(0.7, 1.6),
              rand(-0.5, 0.5),
              0.52,
              0.65,
              1.85,
              activeBiomeCfg.hdri === "volcano" ? 0xffb38a : 0xcbd5e1,
              -0.8,
              1.8,
              0.28
            );
          }

          // High-speed steering drift sparks
          if (extraFx && Math.abs(P.steer) > 0.72 && P.speed > 26 && Math.random() < dt * 24) {
            trackPoint(P.s - 1.6, P.x + (P.steer > 0 ? -1.1 : 1.1), 0.2, tv);
            fxAdd.add(
              tv.x,
              tv.y,
              tv.z,
              rand(-3.2, 3.2),
              rand(1.2, 3.4),
              rand(-3.2, 3.2),
              0.24,
              0.85,
              0.15,
              pick([0xffd23f, 0xff9100, 0xffffff]),
              9,
              1.2,
              0.9
            );
          }
        }

        // Update 3D obstacles positions first so both AI and Player test accurate positions
        for (const obs of obstacles) {
          if (obs.move) {
            obs.x += obs.dir * obs.move * dt;
            if (obs.x > OBS_MOVE_MAX_X) {
              obs.x = OBS_MOVE_MAX_X;
              obs.dir = -1;
            } else if (obs.x < -OBS_MOVE_MAX_X) {
              obs.x = -OBS_MOVE_MAX_X;
              obs.dir = 1;
            }
          }
          obs.hitAnim = Math.max(0, obs.hitAnim - dt);
          const hopY =
            obs.hitAnim > 0 && obs.severity === "heavy" && obs.kind !== "container"
              ? Math.sin((obs.hitAnim / 0.7) * Math.PI) * 1.8
              : 0;
          const yaw =
            obs.kind === "dino"
              ? obs.move
                ? obs.dir > 0
                  ? -Math.PI / 2
                  : Math.PI / 2
                : Math.PI
              : obs.kind === "accident" || obs.kind === "container"
                ? 0
                : obs.hitAnim * 4;
          place(obs.g, obs.s, obs.x, hopY, yaw);
          if (obs.kind === "dino" && obs.g.userData.legs) {
            const ph = elapsed * 5 + obs.ph;
            obs.g.userData.legs.forEach((l, idx) => {
              l.rotation.x = Math.sin(ph + idx * Math.PI) * (obs.move ? 0.45 : 0.12);
            });
          }
          if ((obs.kind === "accident" || obs.kind === "container") && obs.g.userData.beacon) {
            const pulse = 0.85 + Math.sin(elapsed * 10 + obs.ph) * 0.35;
            obs.g.userData.beacon.scale.setScalar(0.4 * pulse);
          }

          const ds = wrapDelta(obs.s, P.s, Track.L);
          if (obs.kind === "accident" && ds > 0 && ds < 45 && Math.random() < dt * 6) {
            trackPoint(obs.s, obs.x, 1.4, tv);
            fxSmoke.add(
              tv.x,
              tv.y,
              tv.z,
              rand(-0.6, 0.6),
              rand(1.5, 3),
              rand(-0.6, 0.6),
              0.9,
              1.4,
              3.2,
              0xcccccc,
              -0.5,
              1,
              0.5
            );
          }
          if (
            P.inv <= 0 &&
            Math.abs(ds) < obs.hitL &&
            Math.abs(obs.x - P.x) < obs.hitW &&
            P.y < obs.clearY
          ) {
            const dir = P.x >= obs.x ? 1 : -1;
            if (obs.severity === "light") {
              P.inv = 0.65;
              P.speed = Math.max(22, P.speed * 0.78);
              P.boostT = Math.min(P.boostT, 0.3);
              P.vx = dir * 2.5;
              obs.hitAnim = 0.5;
              shake = 0.2;
              raceAudio.bump();
              trackPoint(P.s, P.x, 0.8, tv);
              fxAdd.burst(tv, 10, 8, 0.4, 1.0, 0.2, [0xff9100, 0xffffff], 10, 2);
            } else {
              P.inv = 1.2;
              P.speed = 8;
              P.boostT = 0;
              P.vx = dir * 8;
              P.spinV = dir * 7;
              obs.hitAnim = 0.7;
              shake = 0.75;
              if (obs.kind === "dino") raceAudio.roar();
              else raceAudio.crash();
              trackPoint(P.s, P.x, 1, tv);
              fxSmoke.burst(tv, 18, 9, 0.9, 2.5, 5.5, [0xdddddd, 0xbbbbbb], -1, 2);
            }
            showRaceBanner(obs.msg);
          }
        }

        // AI cars: natural obstacle avoidance, obstacle hits, ramp jumps, Rival Turbo NOS & gentle catch-up
        const dodgeSkill = activeBiomeCfg.dodgeSkill || 0.67;
        for (const o of aiCars) {
          o.cool = Math.max(0, o.cool - dt);
          o.inv = Math.max(0, o.inv - dt);
          o.boostT = Math.max(0, o.boostT - dt);
          o.nitroCool = Math.max(0, o.nitroCool - dt);
          o.rampCool = Math.max(0, o.rampCool - dt);

          // Natural partial obstacle avoidance (~65-72% dodge)
          for (const obs of obstacles) {
            const dObs = wrapDelta(obs.s, o.s, Track.L);
            if (dObs > 4 && dObs < 28 && Math.abs(obs.x - o.x) < obs.hitW + 1.2) {
              if (o.lastSeenObs !== obs) {
                o.lastSeenObs = obs;
                if (Math.random() < dodgeSkill) {
                  o.tx = pickSafeLane(obs.x);
                  o.lt = rand(1.4, 2.6);
                }
              }
              break;
            }
          }

          // Rival Turbo AI occasionally aims for Nitro bottles
          if (o.isRival && o.boostT <= 0 && o.nitroCool <= 0) {
            for (const pk of pickups) {
              if (pk.kind !== "boost") continue;
              const dPk = wrapDelta(pk.s, o.s, Track.L);
              if (dPk > 4 && dPk < 34) {
                if (o.lastSeenBoost !== pk) {
                  o.lastSeenBoost = pk;
                  if (Math.random() < 0.58) {
                    o.tx = pk.x;
                    o.lt = rand(1.4, 2.2);
                  }
                }
                break;
              }
            }
          }

          o.lt -= dt;
          if (o.lt < 0) {
            o.lt = rand(1.8, 3.8);
            o.tx = rand(-6.5, 6.5);
          }

          // Gentle catch-up rubber-banding so race stays lively even after obstacle crashes
          const gap = P.s - o.s;
          let catchUp = 0;
          if (gap > 28) catchUp = clamp((gap - 28) * 0.09, 0, 4.5);
          else if (gap < -45) catchUp = clamp((gap + 45) * 0.06, -3.5, 0);
          const aiTargetSpeed = clamp(o.base + catchUp + (o.boostT > 0 ? 14 : 0), 16, 54);
          o.speed = damp(o.speed, aiTargetSpeed, o.boostT > 0 ? 2.6 : 1.0, dt);

          o.s += o.speed * dt;
          o.x = clamp(o.x + o.vx * dt, -AI_MAX_X, AI_MAX_X);
          o.vx = damp(o.vx, 0, 3, dt);
          o.x = clamp(damp(o.x, o.tx, 1.35, dt), -AI_MAX_X, AI_MAX_X);

          // AI vertical jump physics
          const distToPlayer = Math.abs(wrapDelta(o.s, P.s, Track.L));
          if (o.y > 0 || o.vy !== 0) {
            o.vy -= 34 * dt;
            o.y += o.vy * dt;
            if (o.y <= 0) {
              o.y = 0;
              o.vy = 0;
              o.pitch = 0;
              if (distToPlayer < 85) {
                trackPoint(o.s, o.x, 0.3, tv);
                fxSmoke.burst(tv, 7, 5, 0.45, 1.2, 2.8, [0xe2e8f0], 0, 0.8);
              }
            } else {
              o.pitch = clamp(o.vy * 0.032, -0.3, 0.4);
            }
          } else {
            o.pitch = damp(o.pitch, 0, 10, dt);
          }

          if (o.spinV) {
            o.yaw += o.spinV * dt;
            o.spinV = damp(o.spinV, 0, 1.8, dt);
            if (Math.abs(o.spinV) < 0.6) o.spinV = 0;
          } else {
            o.yaw = damp(o.yaw, Math.round(o.yaw / 6.283) * 6.283, 4, dt);
          }

          place(o.g, o.s, o.x, o.y, o.yaw);
          if (o.pitch) o.g.rotateX(o.pitch);
          spinWheels(o.g, o.speed * dt);

          // Rival / AI Nitro flame trail
          if (o.boostT > 0 && distToPlayer < 130) {
            trackPoint(o.s - 2.3, o.x, 0.7 + o.y, tv);
            fxAdd.add(
              tv.x,
              tv.y,
              tv.z,
              rand(-0.9, 0.9),
              rand(0, 1.6),
              rand(-0.9, 0.9),
              0.3,
              1.4,
              0.25,
              pick([0x38f2ff, 0xff9100, 0xffd23f]),
              0,
              2
            );
          }

          // AI vs Jump Ramps
          if (o.y < 0.7 && o.rampCool <= 0) {
            for (const r of ramps) {
              const dRamp = wrapDelta(r.s, o.s, Track.L);
              if (Math.abs(dRamp) < 3.2 && Math.abs(r.x - o.x) < 2.8) {
                o.rampCool = 1.6;
                o.vy = 15.5;
                o.boostT = Math.max(o.boostT, 0.85);
                break;
              }
            }
          }

          // AI vs Obstacles
          if (o.inv <= 0) {
            for (const obs of obstacles) {
              const dObs = wrapDelta(obs.s, o.s, Track.L);
              if (
                Math.abs(dObs) < obs.hitL &&
                Math.abs(obs.x - o.x) < obs.hitW &&
                o.y < obs.clearY
              ) {
                const dir = o.x >= obs.x ? 1 : -1;
                if (obs.severity === "light") {
                  o.inv = 0.7;
                  o.speed = Math.max(16, o.speed * 0.76);
                  o.vx = dir * 3.5;
                  obs.hitAnim = Math.max(obs.hitAnim, 0.45);
                  if (distToPlayer < 75) {
                    trackPoint(o.s, o.x, 0.8, tv);
                    fxAdd.burst(tv, 8, 7, 0.35, 0.9, 0.2, [0xff9100, 0xffffff], 10, 2);
                  }
                } else {
                  o.inv = 1.25;
                  o.speed = Math.max(10, o.speed * 0.4);
                  o.boostT = 0;
                  o.vx = dir * 9;
                  o.spinV = dir * 9;
                  obs.hitAnim = Math.max(obs.hitAnim, 0.7);
                  if (distToPlayer < 85) {
                    trackPoint(o.s, o.x, 1.0, tv);
                    fxSmoke.burst(tv, 12, 8, 0.75, 2.0, 4.2, [0xdddddd, 0xbbbbbb], -1, 2);
                  }
                }
                break;
              }
            }
          }

          // Rival Turbo AI vs NOS bottles (does NOT consume or hide the bottle for the player!)
          if (o.isRival && o.nitroCool <= 0) {
            for (const pk of pickups) {
              if (pk.kind !== "boost") continue;
              const dPk = wrapDelta(pk.s, o.s, Track.L);
              if (Math.abs(dPk) < 3.5 && Math.abs(pk.x - o.x) < 2.8 && o.y < 2.6) {
                o.boostT = 1.65;
                o.nitroCool = 7.0;
                if (distToPlayer < 110) {
                  trackPoint(o.s, o.x, 1.1, tv);
                  fxAdd.burst(tv, 16, 11, 0.5, 1.3, 0.2, [0x38f2ff, 0xffd23f], 6, 3);
                }
                break;
              }
            }
          }

          // Player vs AI collision
          const ds = wrapDelta(o.s, P.s, Track.L);
          if (
            Math.abs(ds) < 4.2 &&
            Math.abs(o.x - P.x) < 2.3 &&
            Math.abs(o.y - P.y) < 1.8 &&
            o.cool <= 0
          ) {
            o.cool = 0.9;
            const dir = o.x >= P.x ? 1 : -1;
            if (P.spinAttackT > 0) {
              o.vx = dir * 16;
              o.spinV = dir * 15;
              o.speed = Math.max(8, o.speed * 0.35);
              o.boostT = 0;
              shake = 0.85;
              raceTakedowns += 1;
              updateHudTakedown(raceTakedowns);
              raceAudio.takedown();
              awardRaceCoins(15, "takedown");
              showRaceBanner("💥 TAKEDOWN 360°! +15 🪙");
            } else if (ds > 1.1) {
              P.speed = Math.max(10, P.speed * 0.5);
              P.boostT = 0;
              P.s = Math.max(0, P.s - 0.8);
              o.speed = Math.min(36, o.speed + 4);
              raceAudio.bump();
              shake = 0.35;
              showRaceBanner("⚠️ Nabrak dari belakang! Melambat!");
            } else {
              P.vx = -dir * 6;
              o.vx = dir * 6;
              P.speed = Math.max(12, P.speed * 0.85);
              raceAudio.bump();
              shake = 0.3;
            }
            trackPoint(o.s, (o.x + P.x) / 2, 1 + Math.max(P.y, o.y), tv);
            fxAdd.burst(tv, 18, 12, 0.5, 1.2, 0.2, [0xffd23f, 0xffffff], 12, 3);
          }
        }

        // Player Jump Ramps
        for (const r of ramps) {
          if (r.cool > 0) r.cool = Math.max(0, r.cool - dt);
          const ds = wrapDelta(r.s, P.s, Track.L);
          if (Math.abs(ds) < 3.2 && Math.abs(r.x - P.x) < 2.8 && P.y < 0.7 && r.cool <= 0) {
            r.cool = 1.5;
            P.vy = 16.5;
            if (P.boostT < 0.9) {
              P.boostT = 0.9;
              P.boostMax = 0.9;
            }
            raceJumps += 1;
            raceAudio.jump();
            awardRaceCoins(5, "jump");
            showRaceBanner("🚀 LOMPATAN SUPER! +5 🪙");
          }
        }

        // Player Pickups (Nitro Bottles & Coins)
        for (const pk of pickups) {
          if (pk.cool > 0) {
            pk.cool -= dt;
            pk.g.visible = false;
            continue;
          }
          pk.g.visible = true;
          place(pk.g, pk.s, pk.x, pk.y || 0, elapsed * 2);
          if (pk.kind === "boost" && pk.g.userData.bottle) {
            pk.g.userData.bottle.position.y = 1.35 + Math.sin(elapsed * 4) * 0.22;
          }
          const ds = wrapDelta(pk.s, P.s, Track.L);
          if (
            Math.abs(ds) < 3.5 &&
            Math.abs(pk.x - P.x) < 2.6 &&
            Math.abs((pk.y || 0) - P.y) < 2.8
          ) {
            pk.cool = 6;
            if (pk.kind === "boost") {
              P.boostT = 1.6;
              P.boostMax = 1.6;
              raceAudio.boost();
              showRaceBanner("⚡ NITRO BOOST!");
            } else {
              raceAudio.coin();
              awardRaceCoins(5, "road");
            }
          }
        }

        const rank = 1 + aiCars.filter((a) => a.s > P.s).length;
        updateHudPos(rank);
        updateProgressStrip();

        if (P.s >= Track.L * activeTotalLaps && prevS < Track.L * activeTotalLaps) {
          finishRace();
        }

        // Tunnel atmosphere lighting & player headlights
        const playerTunFac = Track.tunnelFactor(P.s);
        const camTunFac = Track.tunnelFactor(P.s - 15.5);
        applyWorldAtmosphere(raceWorld.getCurrentBiome(), playerTunFac);
        updatePlayerHeadlights(playerTunFac);
        if (P.car) updateShadowTarget(P.car.position);

        Track.frame(P.s - 15.5, F1);
        Track.frame(P.s + 17, F2);
        tv.copy(F1.p).addScaledVector(F1.side, P.x * 0.58).addScaledVector(F1.up, 7.0 + P.y * 0.45);
        tv2.copy(F2.p).addScaledVector(F2.side, P.x * 0.36).addScaledVector(F2.up, 2.1 + P.y * 0.3);
        if (camSnap) {
          camPos.copy(tv);
          camLook.copy(tv2);
          camSnap = false;
        } else {
          camPos.lerp(tv, 1 - Math.exp(-dt * 5));
          camLook.lerp(tv2, 1 - Math.exp(-dt * 7));
        }
        camera.position.copy(camPos);
        if (shake > 0) {
          shake = Math.max(0, shake - dt * 2);
          const k = shake * 0.55;
          camera.position.x += rand(-k, k);
          camera.position.y += rand(-k, k);
        }
        camera.lookAt(camLook);
        weatherFX.update(
          dt,
          camera.position,
          isWeatherEnabled(),
          Math.max(playerTunFac, camTunFac),
          elapsed
        );
        raceAudio.engine(true, P.speed);
      }
    }

    raceWorld.syncSky(camera.position);
    const inActiveRace = subMode === "race" && racePhase === "racing";
    const speedNorm = inActiveRace ? clamp(P.speed / 44, 0, 1.25) : 0;
    const nitroFactor = inActiveRace && P.boostT > 0 ? clamp(P.boostT / Math.max(0.1, P.boostMax), 0, 1) : 0;
    const wetStrength = subMode === "race" ? activeBiomeCfg.ssrWet || 0 : 0;
    postPipeline.render({
      speedNorm,
      nitroFactor,
      wetStrength,
      horizonY: 0.49,
      time: elapsed,
      inRace: inActiveRace
    });
  }

  rebuildGarageCar();
  renderCustomizer();
  resize();
  syncBgm();
  rafId = requestAnimationFrame(tick);

  return {
    setActive(on) {
      activeTab = Boolean(on);
      if (!activeTab) {
        resetInputs();
        setStageMaximized(false);
        raceAudio.engine(false, 0);
      } else {
        resize();
      }
      syncViewportLock();
      syncBgm();
      notifyTimerPause();
    },
    setPaused(p) {
      paused = Boolean(p);
      if (paused) {
        resetInputs();
        setStageMaximized(false);
        raceAudio.engine(false, 0);
      }
      syncBgm();
    },
    syncMute() {
      raceAudio.syncMute();
      syncBgm();
    },
    stopAudio() {
      raceAudio.stopAll();
    },
    shouldPauseTimer,
    getSubMode() {
      return subMode;
    },
    refresh() {
      rebuildGarageCar();
      renderCustomizer();
    },
    destroy() {
      if (rafId !== null) cancelAnimationFrame(rafId);
      if (hornAnimTimer) clearTimeout(hornAnimTimer);
      ro?.disconnect();
      desktopMq?.removeEventListener?.("change", onDesktopMqChange);
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", onWindowBlur);
      window.removeEventListener("oa:quality-change", onQualityChange);
      window.removeEventListener("scroll", onViewportDrift);
      window.visualViewport?.removeEventListener?.("resize", onViewportDrift);
      window.visualViewport?.removeEventListener?.("scroll", onViewportDrift);
      stageEl.removeEventListener("touchmove", onStageTouchMove);
      document.removeEventListener("touchmove", onDocTouchMove);
      document.removeEventListener("visibilitychange", onVisibilityChange);
      document.removeEventListener("gesturestart", preventRaceGesture);
      document.removeEventListener("gesturechange", preventRaceGesture);
      document.documentElement.classList.remove("rw-stage-locked");
      document.body.classList.remove("rw-stage-locked");
      resetInputs();
      setStageMaximized(false);
      clearRaceEntities();
      fxAdd.dispose();
      fxSmoke.dispose();
      weatherFX.dispose();
      raceProps.dispose();
      garageRoom.dispose();
      raceWorld.dispose();
      postPipeline.dispose();
      pbrAssets.dispose();
      raceAudio.destroy();
      renderer.dispose();
    }
  };
}
