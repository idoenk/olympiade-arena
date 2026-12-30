/**
 * Photographic PBR Texture Set & CC0 HDRI Sky / PMREM Environment Manager.
 * Loads local CC0 textures from ../assets/textures/<name>/{diff,nor,rough,ao}.jpg
 * and HDRI environments from ../assets/hdri/<name>.hdr with instant procedural
 * fallbacks so frame 1 is never blank and offline PWA caching stays seamless.
 */

import * as THREE from "three";
import { RGBELoader } from "three/addons/loaders/RGBELoader.js";
import { canvasTex } from "./catalog.js";

const TEX_BASE = "../assets/textures";
const HDRI_BASE = "../assets/hdri";

function hash2(x, y, seed = 1337) {
  let n = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(seed, 1442695041);
  n = (n ^ (n >>> 13)) >>> 0;
  n = Math.imul(n, 1274126177) >>> 0;
  return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
}

function smoothNoise2(x, y, period, seed) {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const xf = x - xi;
  const yf = y - yi;
  const u = xf * xf * (3 - 2 * xf);
  const v = yf * yf * (3 - 2 * yf);
  const x0 = ((xi % period) + period) % period;
  const y0 = ((yi % period) + period) % period;
  const x1 = (x0 + 1) % period;
  const y1 = (y0 + 1) % period;
  const a = hash2(x0, y0, seed);
  const b = hash2(x1, y0, seed);
  const c = hash2(x0, y1, seed);
  const d = hash2(x1, y1, seed);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

function fbmTileable(u, v, basePeriod = 4, octaves = 4, seed = 42) {
  let val = 0;
  let amp = 0.5;
  let freq = basePeriod;
  let norm = 0;
  for (let o = 0; o < octaves; o++) {
    val += amp * smoothNoise2(u * freq, v * freq, freq, seed + o * 97);
    norm += amp;
    amp *= 0.5;
    freq *= 2;
  }
  return val / norm;
}

export function createPBRAssetManager(renderer, { anisotropy: initialAniso = 4 } = {}) {
  const texLoader = new THREE.TextureLoader();
  const rgbeLoader = new RGBELoader();
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();

  const hwMaxAniso = Math.min(8, renderer.capabilities?.getMaxAnisotropy?.() || 4);
  let activeAniso = Math.min(initialAniso, hwMaxAniso);
  const baseSets = new Map();
  const hdriCache = new Map();
  const procEnvCache = new Map();
  const rawImgCache = new Map();
  const puddleMaskCache = new Map();

  function setAnisotropy(val) {
    activeAniso = Math.max(1, Math.min(val || 1, hwMaxAniso));
    for (const set of baseSets.values()) {
      for (const tex of [set.map, set.normalMap, set.roughnessMap, set.aoMap]) {
        if (tex) tex.anisotropy = activeAniso;
      }
    }
  }

  function loadRawImage(url) {
    if (rawImgCache.has(url)) return rawImgCache.get(url);
    const p = new Promise((resolve) => {
      const img = new Image();
      img.crossOrigin = "anonymous";
      img.onload = () => resolve(img);
      img.onerror = () => resolve(null);
      img.src = url;
    });
    rawImgCache.set(url, p);
    return p;
  }

  function configureTex(tex, { isColor = false, repeatX = 1, repeatY = 1, anisotropy = activeAniso, channel = 0 } = {}) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
    tex.anisotropy = Math.max(1, Math.min(anisotropy, activeAniso));
    tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    if ("channel" in tex) tex.channel = channel;
    if (tex.image) tex.needsUpdate = true;
    return tex;
  }

  function getBasePBRSet(name) {
    if (baseSets.has(name)) return baseSets.get(name);
    const loadMap = (file, isColor) => {
      const listeners = [];
      const tex = texLoader.load(`${TEX_BASE}/${name}/${file}`, () => {
        for (const fn of listeners) fn(tex);
        listeners.length = 0;
      });
      tex._onReadyListeners = listeners;
      configureTex(tex, { isColor });
      return tex;
    };
    const set = {
      map: loadMap("diff.jpg", true),
      normalMap: loadMap("nor.jpg", false),
      roughnessMap: loadMap("rough.jpg", false),
      aoMap: loadMap("ao.jpg", false)
    };
    baseSets.set(name, set);
    return set;
  }

  function getPBRSet(name, { repeatX = 1, repeatY = 1, anisotropy = activeAniso } = {}) {
    const base = getBasePBRSet(name);
    if (repeatX === 1 && repeatY === 1) return base;
    const clone = (t, isColor) => {
      const c = new THREE.Texture();
      configureTex(c, { isColor, repeatX, repeatY, anisotropy });
      if (t.image) {
        c.image = t.image;
        c.needsUpdate = true;
      } else if (t._onReadyListeners) {
        t._onReadyListeners.push(() => {
          c.image = t.image;
          c.needsUpdate = true;
        });
      }
      return c;
    };
    return {
      map: clone(base.map, true),
      normalMap: clone(base.normalMap, false),
      roughnessMap: clone(base.roughnessMap, false),
      aoMap: clone(base.aoMap, false),
      _cloned: true
    };
  }

  /**
   * Generates a seamless wet-puddle roughness & puddle-flattened normal map
   * blended with the real CC0 asphalt/surface normal & roughness photographs.
   * Wet puddles -> smooth mirror roughness (~0.05) + flat water normal.
   * Dry asphalt -> grainy rough (~0.86) + crisp asphalt grain normal.
   */
  function createWetSurfaceMaps({
    baseName = "asphalt",
    wetness = 0.0,
    repeatX = 1,
    repeatY = 1,
    seed = 42,
    size = 256
  } = {}) {
    const cacheKey = `${baseName}|${wetness.toFixed(2)}|${seed}|${size}`;
    let entry = puddleMaskCache.get(cacheKey);
    if (!entry) {
      const roughCanvas = document.createElement("canvas");
      roughCanvas.width = size;
      roughCanvas.height = size;
      const rCtx = roughCanvas.getContext("2d");

      const norCanvas = document.createElement("canvas");
      norCanvas.width = size;
      norCanvas.height = size;
      const nCtx = norCanvas.getContext("2d");

      // Immediate procedural puddle + grain pass so frame 1 already looks wet/grainy
      const rImg = rCtx.createImageData(size, size);
      const nImg = nCtx.createImageData(size, size);
      const puddleGrid = new Float32Array(size * size);
      const threshold = 1.0 - Math.min(0.92, Math.max(0.0, wetness) * 0.78 + 0.08);

      for (let y = 0; y < size; y++) {
        const v = y / size;
        for (let x = 0; x < size; x++) {
          const u = x / size;
          const idx = y * size + x;
          const o = idx * 4;
          const macro = fbmTileable(u, v, 3, 4, seed);
          const grain = hash2(x, y, seed + 7);
          // Smooth puddle mask: 0 = dry, 1 = deep glossy puddle
          let p = 0;
          if (wetness > 0.02) {
            const edge = Math.max(0.06, 0.16 - wetness * 0.06);
            const t = Math.max(0, Math.min(1, (macro - threshold) / edge));
            p = t * t * (3 - 2 * t) * Math.min(1, wetness * 1.18);
            // Slightly damp shoulder even outside puddles when wetness > 0.5
            p = Math.max(p, Math.max(0, wetness - 0.45) * 0.42);
          }
          puddleGrid[idx] = p;
          const dryRough = 210 + (grain - 0.5) * 32;
          const wetRough = 14 + grain * 10;
          const rv = Math.round(dryRough * (1 - p) + wetRough * p);
          rImg.data[o] = rv;
          rImg.data[o + 1] = rv;
          rImg.data[o + 2] = rv;
          rImg.data[o + 3] = 255;

          const bump = (1 - p * 0.92) * 18;
          nImg.data[o] = Math.round(128 + (grain - 0.5) * bump);
          nImg.data[o + 1] = Math.round(128 + (hash2(x + 17, y + 31, seed) - 0.5) * bump);
          nImg.data[o + 2] = 255;
          nImg.data[o + 3] = 255;
        }
      }
      rCtx.putImageData(rImg, 0, 0);
      nCtx.putImageData(nImg, 0, 0);

      const roughnessMap = new THREE.CanvasTexture(roughCanvas);
      configureTex(roughnessMap, { isColor: false, repeatX: 1, repeatY: 1 });
      const normalMap = new THREE.CanvasTexture(norCanvas);
      configureTex(normalMap, { isColor: false, repeatX: 1, repeatY: 1 });

      // Blend real CC0 photo rough.jpg & nor.jpg into the canvas asynchronously
      Promise.all([
        loadRawImage(`${TEX_BASE}/${baseName}/rough.jpg`),
        loadRawImage(`${TEX_BASE}/${baseName}/nor.jpg`)
      ]).then(([photoRough, photoNor]) => {
        if (photoRough) {
          const tmp = document.createElement("canvas");
          tmp.width = size;
          tmp.height = size;
          const tctx = tmp.getContext("2d");
          tctx.drawImage(photoRough, 0, 0, size, size);
          const src = tctx.getImageData(0, 0, size, size).data;
          const dst = rCtx.createImageData(size, size);
          for (let i = 0; i < size * size; i++) {
            const p = puddleGrid[i];
            const o = i * 4;
            const photoVal = Math.min(248, Math.max(115, src[o] * 1.05));
            const wetVal = 12 + (src[o] / 255) * 16;
            const out = Math.round(photoVal * (1 - p) + wetVal * p);
            dst.data[o] = out;
            dst.data[o + 1] = out;
            dst.data[o + 2] = out;
            dst.data[o + 3] = 255;
          }
          rCtx.putImageData(dst, 0, 0);
          roughnessMap.needsUpdate = true;
        }
        if (photoNor) {
          const tmp = document.createElement("canvas");
          tmp.width = size;
          tmp.height = size;
          const tctx = tmp.getContext("2d");
          tctx.drawImage(photoNor, 0, 0, size, size);
          const src = tctx.getImageData(0, 0, size, size).data;
          const dst = nCtx.createImageData(size, size);
          for (let i = 0; i < size * size; i++) {
            const p = puddleGrid[i];
            const o = i * 4;
            // Inside puddles, flatten normal toward (128, 128, 255) for crisp water reflection!
            const flat = p * 0.92;
            dst.data[o] = Math.round(src[o] * (1 - flat) + 128 * flat);
            dst.data[o + 1] = Math.round(src[o + 1] * (1 - flat) + 128 * flat);
            dst.data[o + 2] = Math.round(src[o + 2] * (1 - flat) + 255 * flat);
            dst.data[o + 3] = 255;
          }
          nCtx.putImageData(dst, 0, 0);
          normalMap.needsUpdate = true;
        }
      });

      entry = { roughnessMap, normalMap, puddleGrid, size };
      puddleMaskCache.set(cacheKey, entry);
    }

    const cloneWrap = (tex) => {
      if (repeatX === 1 && repeatY === 1) return tex;
      const c = tex.clone();
      c.image = tex.image;
      configureTex(c, { isColor: false, repeatX, repeatY });
      const orig = tex.onUpdate;
      tex.onUpdate = function () {
        if (orig) orig.call(this);
        c.needsUpdate = true;
      };
      return c;
    };

    return {
      roughnessMap: cloneWrap(entry.roughnessMap),
      normalMap: cloneWrap(entry.normalMap),
      aoMap: getBasePBRSet(baseName).aoMap
    };
  }

  /**
   * Builds a composite photo-textured road diffuse map:
   * real CC0 photo base (asphalt/sand/snow/rock) tinted subtly to match biome +
   * wet puddle darkening + sharp painted curbs & lane markings on top!
   */
  function createCompositeRoadDiffuse({
    baseName = "asphalt",
    tintColor = "#475569",
    tintAlpha = 0.28,
    wetness = 0.0,
    drawMarkings,
    width = 512,
    height = 512,
    repeatX = 1,
    repeatY = 1
  }) {
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");

    const paint = (photoImg) => {
      if (photoImg) {
        ctx.drawImage(photoImg, 0, 0, width, height);
        // Subtle biome tint via multiply/source-over
        if (tintAlpha > 0) {
          ctx.save();
          ctx.globalAlpha = tintAlpha;
          ctx.fillStyle = tintColor;
          ctx.fillRect(0, 0, width, height);
          ctx.restore();
        }
      } else {
        ctx.fillStyle = tintColor;
        ctx.fillRect(0, 0, width, height);
        // Subtle procedural aggregate until photo finishes decoding
        ctx.fillStyle = "rgba(255,255,255,0.035)";
        for (let i = 0; i < 420; i++) {
          ctx.fillRect(
            hash2(i, 1, 91) * width,
            hash2(i, 2, 91) * height,
            2 + hash2(i, 3, 91) * 3,
            2 + hash2(i, 4, 91) * 3
          );
        }
      }
      // Darken wet asphalt slightly (real physics: wet porous asphalt has lower diffuse albedo!)
      if (wetness > 0.05) {
        ctx.save();
        ctx.fillStyle = `rgba(6, 10, 18, ${(wetness * 0.34).toFixed(3)})`;
        ctx.fillRect(0, 0, width, height);
        ctx.restore();
      }
      // Subtle tire wear tracks along lane centers
      ctx.save();
      ctx.fillStyle = "rgba(0, 0, 0, 0.12)";
      ctx.fillRect(width * 0.19, 0, width * 0.14, height);
      ctx.fillRect(width * 0.67, 0, width * 0.14, height);
      ctx.restore();

      if (typeof drawMarkings === "function") {
        drawMarkings(ctx, width, height);
      }
    };

    paint(null);
    const tex = new THREE.CanvasTexture(canvas);
    configureTex(tex, { isColor: true, repeatX, repeatY });

    loadRawImage(`${TEX_BASE}/${baseName}/diff.jpg`).then((img) => {
      if (!img) return;
      paint(img);
      tex.needsUpdate = true;
    });

    return tex;
  }

  /**
   * Procedural sky-dome PMREM fallback for instant frame-1 PBR reflections
   * and low-tier devices without downloading full .hdr files.
   */
  function getProceduralEnv(topHex, botHex, sunHex = 0xfff5dc, isIndoor = false) {
    const key = `${topHex}|${botHex}|${sunHex}|${isIndoor ? 1 : 0}`;
    if (procEnvCache.has(key)) return procEnvCache.get(key);
    const envScene = new THREE.Scene();
    const skyGeo = new THREE.SphereGeometry(40, 24, 14);
    const pos = skyGeo.attributes.position;
    const cols = [];
    const cTop = new THREE.Color(topHex);
    const cBot = new THREE.Color(botHex);
    const cGnd = cBot.clone().multiplyScalar(0.35);
    const tmp = new THREE.Color();
    for (let i = 0; i < pos.count; i++) {
      const y = pos.getY(i) / 40;
      if (y >= 0) {
        tmp.copy(cBot).lerp(cTop, Math.pow(y, 0.65));
      } else {
        tmp.copy(cBot).lerp(cGnd, Math.min(1, -y * 2.2));
      }
      cols.push(tmp.r, tmp.g, tmp.b);
    }
    skyGeo.setAttribute("color", new THREE.Float32BufferAttribute(cols, 3));
    const skyMesh = new THREE.Mesh(
      skyGeo,
      new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide })
    );
    envScene.add(skyMesh);

    // Bright specular highlight panels (sun disc or studio softboxes)
    if (isIndoor) {
      const panelMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(3.5, 3.3, 3.0) });
      for (const [x, y, z, rx, ry] of [
        [0, 18, 0, Math.PI / 2, 0],
        [-14, 11, -8, Math.PI / 4, Math.PI / 4],
        [14, 11, 8, -Math.PI / 4, -Math.PI / 4]
      ]) {
        const p = new THREE.Mesh(new THREE.PlaneGeometry(14, 6), panelMat);
        p.position.set(x, y, z);
        p.rotation.set(rx, ry, 0);
        envScene.add(p);
      }
    } else {
      const sunCol = new THREE.Color(sunHex).multiplyScalar(4.0);
      const sunDisc = new THREE.Mesh(
        new THREE.SphereGeometry(4.2, 12, 8),
        new THREE.MeshBasicMaterial({ color: sunCol })
      );
      sunDisc.position.set(16, 24, 12);
      envScene.add(sunDisc);
    }

    const rt = pmrem.fromScene(envScene, 0.04);
    skyGeo.dispose();
    skyMesh.material.dispose();
    procEnvCache.set(key, rt.texture);
    return rt.texture;
  }

  /**
   * Loads a CC0 .hdr equirectangular sky, processes it via PMREMGenerator,
   * and applies both scene.environment (IBL) and optional scene.background.
   */
  function applyHDRI(
    scene,
    hdriName,
    {
      useEnvMap = true,
      useHDRI = true,
      asBackground = true,
      envIntensity = 1.0,
      bgIntensity = 1.0,
      bgBlurriness = 0.04,
      fallbackTop = 0x1f7ae0,
      fallbackBot = 0xcdefff,
      fallbackSun = 0xfff3d6,
      isIndoor = false,
      requestToken = null
    } = {}
  ) {
    if (!useEnvMap) {
      scene.environment = null;
      return Promise.resolve({ envMap: null, bgTex: null, isHDRI: false });
    }
    // Immediate procedural PMREM so reflections never flash black while HDR loads
    const procEnv = getProceduralEnv(fallbackTop, fallbackBot, fallbackSun, isIndoor);
    scene.environment = procEnv;
    scene.environmentIntensity = envIntensity;

    if (!useHDRI || !hdriName) {
      return Promise.resolve({ envMap: procEnv, bgTex: null, isHDRI: false });
    }

    const applyLoaded = (entry) => {
      if (requestToken && !requestToken.isCurrent()) return entry;
      scene.environment = entry.envMap;
      scene.environmentIntensity = envIntensity;
      if (asBackground && entry.bgTex) {
        scene.background = entry.bgTex;
        scene.backgroundIntensity = bgIntensity;
        scene.backgroundBlurriness = bgBlurriness;
      }
      return entry;
    };

    if (hdriCache.has(hdriName)) {
      const cached = hdriCache.get(hdriName);
      if (cached instanceof Promise) {
        return cached.then(applyLoaded);
      }
      return Promise.resolve(applyLoaded(cached));
    }

    const promise = new Promise((resolve) => {
      rgbeLoader.load(
        `${HDRI_BASE}/${hdriName}.hdr`,
        (hdrTex) => {
          hdrTex.mapping = THREE.EquirectangularReflectionMapping;
          const envRT = pmrem.fromEquirectangular(hdrTex);

          // Build a soft-compressed sky background texture so blazing HDR sun/sky texels (10-100+)
          // never trigger white bloom haze across the sky while keeping full HDR for PMREM IBL.
          let bgTex = hdrTex;
          try {
            const img = hdrTex.image;
            if (img && img.data && img.width && img.height && THREE.DataUtils) {
              const src = img.data;
              const isFloat = src instanceof Float32Array;
              const dst = isFloat ? new Float32Array(src.length) : new Uint16Array(src.length);
              for (let i = 0; i < src.length; i += 4) {
                for (let c = 0; c < 3; c++) {
                  const v = isFloat ? src[i + c] : THREE.DataUtils.fromHalfFloat(src[i + c]);
                  // Soft Reinhard shoulder capping sky background below ~1.05 linear luminance
                  const clamped = v > 0 ? (v / (1.0 + v * 0.92)) * 1.02 : 0;
                  dst[i + c] = isFloat ? clamped : THREE.DataUtils.toHalfFloat(clamped);
                }
                dst[i + 3] = src[i + 3];
              }
              bgTex = new THREE.DataTexture(dst, img.width, img.height, hdrTex.format, hdrTex.type);
              bgTex.mapping = THREE.EquirectangularReflectionMapping;
              bgTex.colorSpace = hdrTex.colorSpace;
              bgTex.magFilter = THREE.LinearFilter;
              bgTex.minFilter = THREE.LinearFilter;
              bgTex.needsUpdate = true;
              hdrTex.dispose();
            }
          } catch {
            bgTex = hdrTex;
          }

          const entry = { envMap: envRT.texture, envRT, bgTex, isHDRI: true };
          hdriCache.set(hdriName, entry);
          resolve(entry);
        },
        undefined,
        () => {
          const fallback = { envMap: procEnv, bgTex: null, isHDRI: false };
          hdriCache.set(hdriName, fallback);
          resolve(fallback);
        }
      );
    });

    hdriCache.set(hdriName, promise);
    return promise.then(applyLoaded);
  }

  /**
   * Procedural high-detail serrated palm / tree foliage texture (albedo + alpha + normal)
   * paired with backlit translucency shader for crisp semi-realistic leaves.
   */
  let foliagePack = null;
  function getFoliageTextures() {
    if (foliagePack) return foliagePack;
    const diff = canvasTex(
      256,
      256,
      (ctx, w, h) => {
        ctx.clearRect(0, 0, w, h);
        // Central stem spine
        ctx.strokeStyle = "#3f6a24";
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.moveTo(w * 0.04, h * 0.5);
        ctx.quadraticCurveTo(w * 0.5, h * 0.44, w * 0.96, h * 0.52);
        ctx.stroke();
        // Layered tropical leaflets with natural color variation & bright translucent veins
        for (let i = 0; i < 16; i++) {
          const t = 0.08 + (i / 15) * 0.84;
          const cx = t * w;
          const cy = h * (0.5 - Math.sin(t * Math.PI) * 0.05);
          const len = (0.38 - Math.abs(t - 0.48) * 0.42) * h;
          for (const dir of [-1, 1]) {
            ctx.save();
            ctx.translate(cx, cy);
            ctx.rotate(dir * (0.95 - t * 0.25));
            const grad = ctx.createLinearGradient(0, 0, len, 0);
            grad.addColorStop(0, "#245c20");
            grad.addColorStop(0.55, "#3a8f2e");
            grad.addColorStop(1, "#62b83e");
            ctx.fillStyle = grad;
            ctx.beginPath();
            ctx.moveTo(0, -5);
            ctx.quadraticCurveTo(len * 0.5, -10, len, 0);
            ctx.quadraticCurveTo(len * 0.5, 10, 0, 5);
            ctx.closePath();
            ctx.fill();
            // Bright central leaf vein
            ctx.strokeStyle = "rgba(180, 240, 110, 0.5)";
            ctx.lineWidth = 1.4;
            ctx.beginPath();
            ctx.moveTo(2, 0);
            ctx.lineTo(len * 0.9, 0);
            ctx.stroke();
            ctx.restore();
          }
        }
      },
      THREE
    );
    diff.colorSpace = THREE.SRGBColorSpace;
    foliagePack = { map: diff };
    return foliagePack;
  }

  /**
   * Procedural realistic city building facade texture with glowing windows & concrete piers.
   */
  const facadeCache = new Map();
  function getBuildingFacadeTex({ isNight = false, accentHex = "#38f2ff", seed = 7 } = {}) {
    const key = `${isNight ? 1 : 0}|${accentHex}|${seed}`;
    if (facadeCache.has(key)) return facadeCache.get(key);
    const tex = canvasTex(
      256,
      512,
      (ctx, w, h) => {
        ctx.fillStyle = isNight ? "#161d2e" : "#7c8798";
        ctx.fillRect(0, 0, w, h);
        // Horizontal concrete floor slabs
        const rows = 14;
        const cols = 6;
        const rh = h / rows;
        const cw = w / cols;
        for (let r = 0; r < rows; r++) {
          ctx.fillStyle = isNight ? "#0d1322" : "#5a6475";
          ctx.fillRect(0, r * rh, w, 5);
          for (let c = 0; c < cols; c++) {
            const lit = hash2(c, r, seed);
            const wx = c * cw + 6;
            const wy = r * rh + 8;
            const ww = cw - 12;
            const wh = rh - 14;
            if (isNight) {
              if (lit > 0.62) {
                ctx.fillStyle = lit > 0.88 ? accentHex : lit > 0.76 ? "#ffe29a" : "#93c5fd";
              } else {
                ctx.fillStyle = "#11192c";
              }
            } else {
              const g = ctx.createLinearGradient(wx, wy, wx, wy + wh);
              g.addColorStop(0, lit > 0.72 ? "#d6ecff" : "#3a5574");
              g.addColorStop(1, "#1e2e45");
              ctx.fillStyle = g;
            }
            ctx.fillRect(wx, wy, ww, wh);
            // Window mullion reflection
            ctx.fillStyle = "rgba(255,255,255,0.12)";
            ctx.fillRect(wx + 2, wy + 2, ww * 0.35, wh - 4);
          }
        }
      },
      THREE
    );
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.anisotropy = Math.min(4, activeAniso);
    facadeCache.set(key, tex);
    return tex;
  }

  function dispose() {
    for (const set of baseSets.values()) {
      set.map?.dispose?.();
      set.normalMap?.dispose?.();
      set.roughnessMap?.dispose?.();
      set.aoMap?.dispose?.();
    }
    baseSets.clear();
    for (const e of puddleMaskCache.values()) {
      e.roughnessMap?.dispose?.();
      e.normalMap?.dispose?.();
    }
    puddleMaskCache.clear();
    for (const e of hdriCache.values()) {
      if (e && !(e instanceof Promise)) {
        e.envRT?.dispose?.();
        e.bgTex?.dispose?.();
      }
    }
    hdriCache.clear();
    for (const tex of procEnvCache.values()) {
      tex?.dispose?.();
    }
    procEnvCache.clear();
    for (const tex of facadeCache.values()) {
      tex?.dispose?.();
    }
    facadeCache.clear();
    foliagePack?.map?.dispose?.();
    foliagePack = null;
    pmrem.dispose();
  }

  return {
    getPBRSet,
    createWetSurfaceMaps,
    createCompositeRoadDiffuse,
    applyHDRI,
    getFoliageTextures,
    getBuildingFacadeTex,
    setAnisotropy,
    dispose
  };
}
