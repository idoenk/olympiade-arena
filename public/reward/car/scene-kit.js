/**
 * Shared Three.js r174 PBR rendering primitives:
 * - Physical/Standard automotive & street materials (clearcoat paint, chrome, glass, rubber, HDR emissive glow)
 * - Wind-swaying backlit translucent foliage shader (#7 Translucency)
 * - UV-preserving static mesh batching with custom PBR material support & shadows
 * - Enhanced undercarriage contact AO decal (#4)
 * - Upgraded GPU-friendly FX particles (sparks, exhaust smoke, water spray mist, steam) (#9)
 * - Dynamic sun shadow frustum follower (#6 Soft Shadow)
 */

import { rand, pick, clamp, lerp, canvasTex } from "./catalog.js";

export function configureRendererPBR(THREE, renderer, preset) {
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.06;
  renderer.shadowMap.enabled = Boolean(preset?.shadows);
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const pr = Math.min(window.devicePixelRatio || 1, preset?.pixelRatioCap || 1.5);
  renderer.setPixelRatio(pr);
}

export function configureSunShadow(sunL, preset, { halfExtent = 34, near = 10, far = 260 } = {}) {
  if (!sunL) return;
  const enabled = Boolean(preset?.shadows && preset?.shadowSize > 0);
  sunL.castShadow = enabled;
  if (!enabled) return;
  const size = preset.shadowSize || 1024;
  if (sunL.shadow.mapSize.width !== size || sunL.shadow.mapSize.height !== size) {
    sunL.shadow.mapSize.set(size, size);
    if (sunL.shadow.map) {
      sunL.shadow.map.dispose();
      sunL.shadow.map = null;
    }
  }
  const cam = sunL.shadow.camera;
  cam.left = -halfExtent;
  cam.right = halfExtent;
  cam.top = halfExtent;
  cam.bottom = -halfExtent;
  cam.near = near;
  cam.far = far;
  cam.updateProjectionMatrix();
  sunL.shadow.bias = -0.0006;
  sunL.shadow.normalBias = 0.045;
  sunL.shadow.radius = 2.6;
}

export function createSceneKit(THREE, { scene, pbr = null, preset = null } = {}) {
  const V3 = THREE.Vector3;
  const _mats = {};
  const SWAY = { value: 0 };
  const SUN_DIR = { value: new THREE.Vector3(0.45, 0.82, 0.35).normalize() };
  const TRANS_STRENGTH = { value: preset?.translucency === false ? 0.0 : 1.0 };
  const TRANS_COLOR = { value: new THREE.Color(0xc5f068) };

  function injectSwayAndTranslucency(m, { sway = true, translucent = true } = {}) {
    m.onBeforeCompile = (sh) => {
      sh.uniforms.uTime = SWAY;
      sh.uniforms.uSunDir = SUN_DIR;
      sh.uniforms.uTransStrength = TRANS_STRENGTH;
      sh.uniforms.uTransColor = TRANS_COLOR;
      if (sway) {
        sh.vertexShader =
          "uniform float uTime;\n" +
          sh.vertexShader.replace(
            "#include <begin_vertex>",
            "#include <begin_vertex>\nfloat sw=sin(uTime*1.85+position.x*0.06+position.z*0.045);float hh=max(0.0,position.y-1.2);transformed.x+=sw*hh*0.042;transformed.z+=cos(uTime*1.35+position.x*0.05)*hh*0.026;"
          );
      }
      if (translucent) {
        sh.fragmentShader =
          "uniform vec3 uSunDir;\nuniform float uTransStrength;\nuniform vec3 uTransColor;\n" +
          sh.fragmentShader.replace(
            "#include <lights_fragment_end>",
            `#include <lights_fragment_end>
            if (uTransStrength > 0.01) {
              vec3 _tvd = normalize(vViewPosition);
              vec3 _tld = normalize((viewMatrix * vec4(uSunDir, 0.0)).xyz);
              float _backLit = pow(clamp(dot(_tvd, -_tld), 0.0, 1.0), 2.4);
              float _rimLit = pow(1.0 - abs(dot(geometryNormal, _tvd)), 2.2) * 0.42;
              reflectedLight.directDiffuse += diffuseColor.rgb * uTransColor * (_backLit * 1.15 + _rimLit) * uTransStrength;
            }`
          );
      }
    };
    return m;
  }

  let activeUseClearcoat = preset?.useClearcoat !== false;
  let activeUseFullPBR = preset?.useNormalRoughMaps !== false;

  function mat(c, opt) {
    const k = `${c}|${opt || ""}|${activeUseFullPBR ? 1 : 0}`;
    if (_mats[k]) return _mats[k];
    let m;
    if (!activeUseFullPBR) {
      // Fast photo-textured path for Low tier / software WebGL (5x faster fragment shading)
      if (opt === "shiny" || opt === "chrome" || opt === "glass") {
        m = new THREE.MeshPhongMaterial({
          color: c,
          shininess: opt === "glass" ? 130 : opt === "chrome" ? 110 : 85,
          specular: opt === "chrome" ? 0xcbd5e1 : 0x777777
        });
      } else if (opt === "glow" || opt === "neon") {
        m = new THREE.MeshBasicMaterial({ color: c });
      } else if (opt === "flat") {
        m = new THREE.MeshPhongMaterial({ color: c, flatShading: true, shininess: 14, specular: 0x222222 });
      } else if (opt === "foliage") {
        const fTex = pbr?.getFoliageTextures?.();
        m = new THREE.MeshLambertMaterial({
          color: c,
          map: fTex?.map || null,
          alphaTest: fTex?.map ? 0.36 : 0.0,
          side: THREE.DoubleSide
        });
      } else if (opt === "sway" || opt === "dbl") {
        m = new THREE.MeshLambertMaterial({ color: c, side: THREE.DoubleSide });
      } else if ((opt === "bark" || opt === "rock" || opt === "concrete" || opt === "brick") && pbr) {
        const s = pbr.getPBRSet(opt, { repeatX: 2, repeatY: 2 });
        m = new THREE.MeshLambertMaterial({ color: c, map: s.map });
      } else {
        m = new THREE.MeshLambertMaterial({ color: c });
      }
      _mats[k] = m;
      return m;
    }

    if (opt === "shiny") {
      // Automotive clearcoat metallic PBR paint
      m = new THREE.MeshPhysicalMaterial({
        color: c,
        roughness: 0.25,
        metalness: 0.34,
        clearcoat: activeUseClearcoat ? 0.88 : 0.0,
        clearcoatRoughness: 0.09,
        envMapIntensity: 1.05
      });
      m.userData._clearcoatTarget = 0.88;
    } else if (opt === "chrome") {
      m = new THREE.MeshStandardMaterial({
        color: c,
        roughness: 0.16,
        metalness: 0.9,
        envMapIntensity: 1.25
      });
    } else if (opt === "glass") {
      m = new THREE.MeshPhysicalMaterial({
        color: c,
        roughness: 0.07,
        metalness: 0.18,
        clearcoat: activeUseClearcoat ? 0.95 : 0.0,
        clearcoatRoughness: 0.05,
        envMapIntensity: 1.35
      });
      m.userData._clearcoatTarget = 0.95;
    } else if (opt === "rubber") {
      m = new THREE.MeshStandardMaterial({
        color: c,
        roughness: 0.92,
        metalness: 0.03,
        envMapIntensity: 0.5
      });
    } else if (opt === "neon") {
      // Vivid lit architectural neon trim that stays crisp below selective bloom threshold
      m = new THREE.MeshStandardMaterial({
        color: c,
        emissive: c,
        emissiveIntensity: 1.05,
        roughness: 0.28,
        metalness: 0.0
      });
    } else if (opt === "glow") {
      // Controlled HDR emissive luminance for subtle selective bloom without blinding halos
      m = new THREE.MeshStandardMaterial({
        color: c,
        emissive: c,
        emissiveIntensity: 1.8,
        roughness: 0.22,
        metalness: 0.0
      });
    } else if (opt === "flat") {
      m = new THREE.MeshStandardMaterial({
        color: c,
        flatShading: true,
        roughness: 0.84,
        metalness: 0.05,
        envMapIntensity: 0.75
      });
    } else if (opt === "sway") {
      m = new THREE.MeshStandardMaterial({
        color: c,
        roughness: 0.68,
        metalness: 0.0,
        side: THREE.DoubleSide,
        envMapIntensity: 0.8
      });
      injectSwayAndTranslucency(m, { sway: true, translucent: true });
    } else if (opt === "foliage") {
      const fTex = pbr?.getFoliageTextures?.();
      m = new THREE.MeshStandardMaterial({
        color: c,
        map: fTex?.map || null,
        alphaTest: fTex?.map ? 0.36 : 0.0,
        roughness: 0.62,
        metalness: 0.0,
        side: THREE.DoubleSide,
        envMapIntensity: 0.85
      });
      injectSwayAndTranslucency(m, { sway: true, translucent: true });
    } else if (opt === "dbl") {
      m = new THREE.MeshStandardMaterial({
        color: c,
        roughness: 0.84,
        metalness: 0.04,
        side: THREE.DoubleSide,
        envMapIntensity: 0.8
      });
    } else if (opt === "bark" && pbr) {
      const s = pbr.getPBRSet("bark", { repeatX: 1, repeatY: 2 });
      m = new THREE.MeshStandardMaterial({
        color: c,
        map: s.map,
        normalMap: s.normalMap,
        normalScale: new THREE.Vector2(0.85, 0.85),
        roughnessMap: s.roughnessMap,
        aoMap: s.aoMap,
        aoMapIntensity: 0.75,
        roughness: 0.94,
        metalness: 0.0,
        envMapIntensity: 0.6
      });
      injectSwayAndTranslucency(m, { sway: true, translucent: false });
    } else if (opt === "rock" && pbr) {
      const s = pbr.getPBRSet("rock", { repeatX: 2, repeatY: 2 });
      m = new THREE.MeshStandardMaterial({
        color: c,
        map: s.map,
        normalMap: s.normalMap,
        normalScale: new THREE.Vector2(1.0, 1.0),
        roughnessMap: s.roughnessMap,
        aoMap: s.aoMap,
        aoMapIntensity: 0.8,
        roughness: 0.92,
        metalness: 0.04,
        envMapIntensity: 0.7
      });
    } else if (opt === "concrete" && pbr) {
      const s = pbr.getPBRSet("concrete", { repeatX: 2, repeatY: 2 });
      m = new THREE.MeshStandardMaterial({
        color: c,
        map: s.map,
        normalMap: s.normalMap,
        normalScale: new THREE.Vector2(0.65, 0.65),
        roughnessMap: s.roughnessMap,
        aoMap: s.aoMap,
        aoMapIntensity: 0.7,
        roughness: 0.88,
        metalness: 0.04,
        envMapIntensity: 0.75
      });
    } else if (opt === "brick" && pbr) {
      const s = pbr.getPBRSet("brick", { repeatX: 2, repeatY: 2 });
      m = new THREE.MeshStandardMaterial({
        color: c,
        map: s.map,
        normalMap: s.normalMap,
        normalScale: new THREE.Vector2(0.9, 0.9),
        roughnessMap: s.roughnessMap,
        aoMap: s.aoMap,
        aoMapIntensity: 0.8,
        roughness: 0.88,
        metalness: 0.02,
        envMapIntensity: 0.7
      });
    } else {
      m = new THREE.MeshStandardMaterial({
        color: c,
        roughness: 0.84,
        metalness: 0.04,
        envMapIntensity: 0.8
      });
    }
    _mats[k] = m;
    return m;
  }

  function setQualityPreset(nextPreset) {
    TRANS_STRENGTH.value = nextPreset?.translucency === false ? 0.0 : 1.0;
    const prevFullPBR = activeUseFullPBR;
    activeUseFullPBR = nextPreset?.useNormalRoughMaps !== false;
    activeUseClearcoat = nextPreset?.useClearcoat !== false;
    for (const m of Object.values(_mats)) {
      if (m && m.userData && m.userData._clearcoatTarget !== undefined) {
        const nextCc = activeUseClearcoat ? m.userData._clearcoatTarget : 0.0;
        if (m.clearcoat !== nextCc) {
          m.clearcoat = nextCc;
          m.needsUpdate = true;
        }
      }
    }
    return prevFullPBR !== activeUseFullPBR;
  }

  function setSunDirection(vec3, transHex = 0xc5f068) {
    if (vec3) SUN_DIR.value.copy(vec3).normalize();
    if (transHex !== undefined) TRANS_COLOR.value.setHex(transHex);
  }

  const GEO = {
    box: new THREE.BoxGeometry(1, 1, 1),
    sph: new THREE.SphereGeometry(1, 16, 12),
    sphLo: new THREE.SphereGeometry(1, 8, 6),
    cyl: new THREE.CylinderGeometry(1, 1, 1, 18),
    cylLo: new THREE.CylinderGeometry(1, 1, 1, 8),
    cylT: new THREE.CylinderGeometry(0.58, 1, 1, 8),
    cone: new THREE.ConeGeometry(1, 1, 14),
    coneLo: new THREE.ConeGeometry(1, 1, 7),
    dod: new THREE.DodecahedronGeometry(1, 0),
    oct: new THREE.OctahedronGeometry(1, 0),
    plane: new THREE.PlaneGeometry(1, 1),
    vol: new THREE.CylinderGeometry(0.2, 1, 1, 10)
  };

  function mk(g, c, parent, sx, sy, sz, x, y, z, opt) {
    const material = c && c.isMaterial ? c : mat(c, opt);
    const m = new THREE.Mesh(typeof g === "string" ? GEO[g] : g, material);
    m.scale.set(sx, sy === undefined ? sx : sy, sz === undefined ? sx : sz);
    m.position.set(x || 0, y || 0, z || 0);
    const isGlowOrShadow = opt === "glow" || opt === "neon" || material === SHADOW_MAT || material.emissiveIntensity > 1.0;
    m.castShadow = !isGlowOrShadow;
    m.receiveShadow = !isGlowOrShadow;
    if (parent) parent.add(m);
    return m;
  }

  const DOT_TEX = canvasTex(
    64,
    64,
    (x) => {
      const g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
      g.addColorStop(0, "rgba(255,255,255,1)");
      g.addColorStop(0.42, "rgba(255,255,255,.78)");
      g.addColorStop(1, "rgba(255,255,255,0)");
      x.fillStyle = g;
      x.fillRect(0, 0, 64, 64);
    },
    THREE
  );

  // Organic soft smoke / mist / water-spray puff texture (#9 Particles)
  const SMOKE_TEX = canvasTex(
    64,
    64,
    (x) => {
      const puffs = [
        [32, 32, 24, 0.55],
        [24, 28, 16, 0.42],
        [40, 30, 15, 0.4],
        [30, 39, 17, 0.36],
        [37, 23, 14, 0.32]
      ];
      for (const [cx, cy, r, a] of puffs) {
        const g = x.createRadialGradient(cx, cy, 0, cx, cy, r);
        g.addColorStop(0, `rgba(255,255,255,${a})`);
        g.addColorStop(0.55, `rgba(255,255,255,${(a * 0.45).toFixed(2)})`);
        g.addColorStop(1, "rgba(255,255,255,0)");
        x.fillStyle = g;
        x.fillRect(0, 0, 64, 64);
      }
    },
    THREE
  );

  // Deep multi-layered undercarriage contact Ambient Occlusion (#4)
  const SHADOW_MAT = new THREE.MeshBasicMaterial({
    map: canvasTex(
      128,
      128,
      (x) => {
        // Soft wide outer penumbra
        const g1 = x.createRadialGradient(64, 64, 8, 64, 64, 62);
        g1.addColorStop(0, "rgba(0,0,0,0.72)");
        g1.addColorStop(0.55, "rgba(0,0,0,0.44)");
        g1.addColorStop(0.85, "rgba(0,0,0,0.12)");
        g1.addColorStop(1, "rgba(0,0,0,0)");
        x.fillStyle = g1;
        x.fillRect(0, 0, 128, 128);
        // Deep inner core under chassis & wheel wells
        const g2 = x.createRadialGradient(64, 64, 2, 64, 64, 38);
        g2.addColorStop(0, "rgba(0,0,0,0.45)");
        g2.addColorStop(1, "rgba(0,0,0,0)");
        x.fillStyle = g2;
        x.fillRect(0, 0, 128, 128);
      },
      THREE
    ),
    transparent: true,
    depthWrite: false
  });

  const _ni = new Map();
  class Batch {
    constructor() {
      this.parts = new Map();
      this.customMats = new Map();
      this.m = new THREE.Matrix4();
      this.q = new THREE.Quaternion();
      this.e = new THREE.Euler();
    }
    add(g, colorOrMat, opt, x, y, z, sx, sy, sz, rx = 0, ry = 0, rz = 0) {
      let key;
      if (colorOrMat && colorOrMat.isMaterial) {
        key = `mat|${colorOrMat.uuid}`;
        this.customMats.set(key, colorOrMat);
      } else {
        key = `${colorOrMat}|${opt || ""}`;
      }
      if (!this.parts.has(key)) this.parts.set(key, []);
      this.q.setFromEuler(this.e.set(rx, ry, rz));
      this.m.compose(new V3(x, y, z), this.q, new V3(sx, sy, sz));
      this.parts.get(key).push([g, this.m.clone()]);
    }
    build(parent, { castShadow = true, receiveShadow = true } = {}) {
      for (const [key, list] of this.parts) {
        let count = 0;
        const gs = list.map(([g, m]) => {
          let base = typeof g === "string" ? GEO[g] : g;
          if (base.index) {
            if (!_ni.has(base)) _ni.set(base, base.toNonIndexed());
            base = _ni.get(base);
          }
          const ng = base.clone();
          ng.applyMatrix4(m);
          count += ng.attributes.position.count;
          return ng;
        });
        const pos = new Float32Array(count * 3);
        const nor = new Float32Array(count * 3);
        const uvs = new Float32Array(count * 2);
        let o = 0;
        for (const g of gs) {
          const cnt = g.attributes.position.count;
          pos.set(g.attributes.position.array, o * 3);
          nor.set(g.attributes.normal.array, o * 3);
          if (g.attributes.uv) {
            uvs.set(g.attributes.uv.array, o * 2);
          }
          o += cnt;
          g.dispose();
        }
        const bg = new THREE.BufferGeometry();
        bg.setAttribute("position", new THREE.BufferAttribute(pos, 3));
        bg.setAttribute("normal", new THREE.BufferAttribute(nor, 3));
        bg.setAttribute("uv", new THREE.BufferAttribute(uvs, 2));
        bg.computeBoundingSphere();

        let material;
        let opt = "";
        if (this.customMats.has(key)) {
          material = this.customMats.get(key);
        } else {
          const split = key.split("|");
          opt = split[1] || "";
          material = mat(+split[0], opt || undefined);
        }
        const mesh = new THREE.Mesh(bg, material);
        const isGlow = opt === "glow" || opt === "neon" || material.emissiveIntensity > 1.0;
        mesh.castShadow = castShadow && !isGlow;
        mesh.receiveShadow = receiveShadow && !isGlow;
        mesh.userData.own = true;
        parent.add(mesh);
      }
    }
  }

  class FX {
    constructor(max, additive, targetScene = scene) {
      this.max = max;
      this.ps = [];
      const g = (this.geo = new THREE.BufferGeometry());
      this.pos = new Float32Array(max * 3);
      this.col = new Float32Array(max * 3);
      this.siz = new Float32Array(max);
      this.alp = new Float32Array(max);
      g.setAttribute("position", new THREE.BufferAttribute(this.pos, 3));
      g.setAttribute("pcolor", new THREE.BufferAttribute(this.col, 3));
      g.setAttribute("psize", new THREE.BufferAttribute(this.siz, 1));
      g.setAttribute("palpha", new THREE.BufferAttribute(this.alp, 1));
      this.mat = new THREE.ShaderMaterial({
        uniforms: { map: { value: additive ? DOT_TEX : SMOKE_TEX }, scale: { value: 400 } },
        vertexShader:
          "attribute vec3 pcolor;attribute float psize;attribute float palpha;uniform float scale;varying vec3 vC;varying float vA;void main(){vC=pcolor;vA=palpha;vec4 mv=modelViewMatrix*vec4(position,1.0);gl_PointSize=psize*scale/max(0.5,-mv.z);gl_Position=projectionMatrix*mv;}",
        fragmentShader:
          "uniform sampler2D map;varying vec3 vC;varying float vA;void main(){float a=texture2D(map,gl_PointCoord).a*vA;if(a<0.01)discard;gl_FragColor=vec4(vC,a);}",
        transparent: true,
        depthWrite: false,
        blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending
      });
      this.points = new THREE.Points(g, this.mat);
      this.points.frustumCulled = false;
      if (targetScene) targetScene.add(this.points);
    }
    add(x, y, z, vx, vy, vz, life, s0, s1, col, grav = 0, drag = 0, a0 = 1) {
      if (this.ps.length >= this.max) return;
      const c = col.isColor ? col : new THREE.Color(col);
      this.ps.push({ x, y, z, vx, vy, vz, life, age: 0, s0, s1, r: c.r, g: c.g, b: c.b, grav, drag, a0 });
    }
    burst(p, n, speed, life, s0, s1, colors, grav = 8, up = 0) {
      for (let i = 0; i < n; i++) {
        const u = rand(-1, 1);
        const th = rand(0, 6.283);
        const r = Math.sqrt(1 - u * u);
        const sp = speed * rand(0.4, 1);
        this.add(
          p.x,
          p.y,
          p.z,
          r * Math.cos(th) * sp,
          u * sp + up,
          r * Math.sin(th) * sp,
          life * rand(0.6, 1),
          s0,
          s1,
          pick(colors),
          grav,
          1.2
        );
      }
    }
    clear() {
      this.ps.length = 0;
    }
    update(dt) {
      const ps = this.ps;
      for (let k = 0; k < ps.length; ) {
        const p = ps[k];
        p.age += dt;
        if (p.age >= p.life) {
          ps[k] = ps[ps.length - 1];
          ps.pop();
          continue;
        }
        const dd = Math.exp(-p.drag * dt);
        p.vx *= dd;
        p.vy = p.vy * dd - p.grav * dt;
        p.vz *= dd;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.z += p.vz * dt;
        const t = p.age / p.life;
        const i3 = k * 3;
        this.pos[i3] = p.x;
        this.pos[i3 + 1] = p.y;
        this.pos[i3 + 2] = p.z;
        this.col[i3] = p.r;
        this.col[i3 + 1] = p.g;
        this.col[i3 + 2] = p.b;
        this.siz[k] = lerp(p.s0, p.s1, t);
        this.alp[k] = p.a0 * (t < 0.1 ? t * 10 : 1 - (t - 0.1) / 0.9);
        k++;
      }
      this.geo.setDrawRange(0, ps.length);
      for (const a of ["position", "pcolor", "psize", "palpha"]) {
        this.geo.attributes[a].needsUpdate = true;
      }
    }
    dispose() {
      this.geo.dispose();
      this.mat.dispose();
    }
  }

  // Lightweight GPU-friendly WeatherFX (1 draw call: LineSegments for rain, Points for snow/embers/fireflies/sparkles/dust)
  class WeatherFX {
    constructor(targetScene = scene) {
      this.cfg = null;
      this.count = 0;
      this.boxX = 56;
      this.boxY = 30;
      this.boxZ = 64;
      this.maxN = 240;
      this.ox = new Float32Array(this.maxN);
      this.oy = new Float32Array(this.maxN);
      this.oz = new Float32Array(this.maxN);
      this.phase = new Float32Array(this.maxN);
      this.speedMul = new Float32Array(this.maxN);

      this.rainPos = new Float32Array(this.maxN * 6);
      this.rainGeo = new THREE.BufferGeometry();
      this.rainGeo.setAttribute("position", new THREE.BufferAttribute(this.rainPos, 3));
      this.rainMat = new THREE.LineBasicMaterial({
        color: 0xcbeeff,
        transparent: true,
        opacity: 0.44,
        depthWrite: false
      });
      this.rainMesh = new THREE.LineSegments(this.rainGeo, this.rainMat);
      this.rainMesh.frustumCulled = false;
      this.rainMesh.visible = false;
      if (targetScene) targetScene.add(this.rainMesh);

      this.ptPos = new Float32Array(this.maxN * 3);
      this.ptGeo = new THREE.BufferGeometry();
      this.ptGeo.setAttribute("position", new THREE.BufferAttribute(this.ptPos, 3));
      this.ptMat = new THREE.PointsMaterial({
        color: 0xffffff,
        map: DOT_TEX,
        size: 0.55,
        transparent: true,
        opacity: 0.65,
        depthWrite: false,
        blending: THREE.NormalBlending
      });
      this.ptMesh = new THREE.Points(this.ptGeo, this.ptMat);
      this.ptMesh.frustumCulled = false;
      this.ptMesh.visible = false;
      if (targetScene) targetScene.add(this.ptMesh);
    }

    configure(weatherCfg) {
      this.cfg = weatherCfg || null;
      this.rainMesh.visible = false;
      this.ptMesh.visible = false;
      if (!this.cfg) {
        this.count = 0;
        return;
      }
      this.count = Math.min(this.maxN, this.cfg.count || 140);
      for (let i = 0; i < this.count; i++) {
        this.ox[i] = rand(-this.boxX * 0.5, this.boxX * 0.5);
        this.oy[i] = rand(-4, this.boxY - 4);
        this.oz[i] = rand(-this.boxZ * 0.6, this.boxZ * 0.4);
        this.phase[i] = rand(0, 6.283);
        this.speedMul[i] = rand(0.75, 1.3);
      }
      if (this.cfg.type === "rain") {
        this.rainMat.color.setHex(this.cfg.color || 0xcbeeff);
        this.rainGeo.setDrawRange(0, this.count * 2);
      } else {
        this.ptMat.color.setHex(this.cfg.color || 0xffffff);
        const additive =
          this.cfg.type === "embers" ||
          this.cfg.type === "fireflies" ||
          this.cfg.type === "sparkles";
        this.ptMat.blending = additive ? THREE.AdditiveBlending : THREE.NormalBlending;
        this.ptMat.size =
          this.cfg.type === "snow"
            ? 0.62
            : this.cfg.type === "dust"
              ? 0.48
              : this.cfg.type === "embers"
                ? 0.58
                : 0.6;
        this.ptMat.needsUpdate = true;
        this.ptGeo.setDrawRange(0, this.count);
      }
    }

    setHidden() {
      this.rainMesh.visible = false;
      this.ptMesh.visible = false;
    }

    update(dt, camPos, enabled, tunnelFactor = 0, timeSec = 0) {
      if (!this.cfg || !enabled || this.count <= 0) {
        this.setHidden();
        return;
      }
      const fade = clamp(1 - tunnelFactor * 0.94, 0, 1);
      if (fade < 0.02) {
        this.setHidden();
        return;
      }
      const halfX = this.boxX * 0.5;
      const minY = -4;
      const maxY = this.boxY - 4;
      const minZ = -this.boxZ * 0.6;
      const maxZ = this.boxZ * 0.4;

      if (this.cfg.type === "rain") {
        this.ptMesh.visible = false;
        this.rainMesh.visible = true;
        this.rainMat.opacity = 0.44 * fade;
        const pos = this.rainPos;
        for (let i = 0; i < this.count; i++) {
          const sp = this.speedMul[i];
          this.oy[i] -= 42 * sp * dt;
          this.ox[i] -= 3.8 * dt;
          if (this.oy[i] < minY) {
            this.oy[i] += this.boxY;
            this.ox[i] = rand(-halfX, halfX);
            this.oz[i] = rand(minZ, maxZ);
          }
          if (this.ox[i] < -halfX) this.ox[i] += this.boxX;
          const x = camPos.x + this.ox[i];
          const y = camPos.y + this.oy[i];
          const z = camPos.z + this.oz[i];
          const idx = i * 6;
          pos[idx] = x;
          pos[idx + 1] = y;
          pos[idx + 2] = z;
          pos[idx + 3] = x - 0.18;
          pos[idx + 4] = y - 1.85;
          pos[idx + 5] = z;
        }
        this.rainGeo.attributes.position.needsUpdate = true;
      } else {
        this.rainMesh.visible = false;
        this.ptMesh.visible = true;
        const baseOp =
          this.cfg.type === "dust" ? 0.34 : this.cfg.type === "snow" ? 0.74 : 0.82;
        this.ptMat.opacity = baseOp * fade;
        const pos = this.ptPos;
        const type = this.cfg.type;
        for (let i = 0; i < this.count; i++) {
          const sp = this.speedMul[i];
          const ph = this.phase[i];
          if (type === "snow") {
            this.oy[i] -= 6.8 * sp * dt;
            this.ox[i] += Math.sin(timeSec * 1.6 + ph) * 2.4 * dt;
          } else if (type === "embers") {
            this.oy[i] += 5.4 * sp * dt;
            this.ox[i] += Math.sin(timeSec * 2.2 + ph) * 2.8 * dt;
          } else if (type === "dust") {
            this.ox[i] += 6.5 * sp * dt;
            this.oy[i] += Math.sin(timeSec * 1.4 + ph) * 0.7 * dt;
          } else {
            this.oy[i] += Math.sin(timeSec * 2.1 + ph) * 1.4 * dt;
            this.ox[i] += Math.cos(timeSec * 1.5 + ph) * 1.8 * dt;
          }
          if (this.oy[i] < minY) this.oy[i] += this.boxY;
          if (this.oy[i] > maxY) this.oy[i] -= this.boxY;
          if (this.ox[i] < -halfX) this.ox[i] += this.boxX;
          if (this.ox[i] > halfX) this.ox[i] -= this.boxX;
          if (this.oz[i] < minZ) this.oz[i] += this.boxZ;
          if (this.oz[i] > maxZ) this.oz[i] -= this.boxZ;
          const idx = i * 3;
          pos[idx] = camPos.x + this.ox[i];
          pos[idx + 1] = camPos.y + this.oy[i];
          pos[idx + 2] = camPos.z + this.oz[i];
        }
        this.ptGeo.attributes.position.needsUpdate = true;
      }
    }

    dispose() {
      this.rainGeo.dispose();
      this.rainMat.dispose();
      this.ptGeo.dispose();
      this.ptMat.dispose();
    }
  }

  return {
    V3,
    SWAY,
    GEO,
    DOT_TEX,
    SMOKE_TEX,
    SHADOW_MAT,
    mat,
    mk,
    Batch,
    FX,
    WeatherFX,
    setQualityPreset,
    setSunDirection
  };
}
