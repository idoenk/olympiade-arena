/**
 * Procedural 3D Circuit Track, arched neon/lava/ice/crystal tunnels, photographic PBR biomes,
 * wet puddle roughness/normal asphalt, HDRI sky IBL, backlit translucent foliage,
 * textured city skyscrapers, and dynamic soft-shadow sun tracking.
 */

import { BIOME_CONFIGS, rand, clamp, seededRng, canvasTex } from "../car/catalog.js";
import { configureSunShadow } from "../car/scene-kit.js";

export function createRaceWorld(
  THREE,
  kit,
  { scene, hemi, sunL, fxAdd, fxSmoke, weatherFX, isWeatherEnabled, pbr = null, getPreset = null }
) {
  const { V3, GEO, Batch, mat } = kit;

  let worldGroup = null;
  let worldSky = null;
  let currentBiome = "";
  let worldVisible = false;
  let activeHdriBiome = "";
  let hdriTokenId = 0;
  const sunOffset = new THREE.Vector3(65, 95, 45);
  const sunDirVec = new THREE.Vector3();

  function makeTunnelTex(style) {
    const t = canvasTex(
      256,
      256,
      (x, w, h) => {
        if (style === "ice") {
          x.fillStyle = "#1b365d";
          x.fillRect(0, 0, w, h);
          x.fillStyle = "rgba(186,230,253,0.22)";
          for (let y = 0; y < h; y += 64) x.fillRect(0, y, w, 14);
          x.strokeStyle = "rgba(125,211,252,0.52)";
          x.lineWidth = 4;
          for (let x0 = 16; x0 < w; x0 += 48) {
            x.beginPath();
            x.moveTo(x0, 0);
            x.lineTo(x0 + 24, h);
            x.stroke();
          }
        } else if (style === "lava") {
          x.fillStyle = "#1d1412";
          x.fillRect(0, 0, w, h);
          x.fillStyle = "#31201c";
          for (let y = 0; y < h; y += 64) x.fillRect(0, y, w, 10);
          x.fillStyle = "#ff5722";
          x.fillRect(10, 0, 8, h);
          x.fillRect(w - 18, 0, 8, h);
          x.fillStyle = "rgba(255,145,0,0.6)";
          x.fillRect(26, 28, 6, h * 0.45);
          x.fillRect(w - 32, 96, 6, h * 0.45);
        } else if (style === "crystal") {
          x.fillStyle = "#180d30";
          x.fillRect(0, 0, w, h);
          x.fillStyle = "rgba(217,70,239,0.25)";
          for (let y = 0; y < h; y += 64) x.fillRect(0, y, w, 12);
          x.fillStyle = "#e879f9";
          x.fillRect(14, 0, 7, h);
          x.fillRect(w - 21, 0, 7, h);
          x.fillStyle = "#38f2ff";
          x.fillRect(36, 0, 4, h * 0.5);
          x.fillRect(w - 40, h * 0.5, 4, h * 0.5);
        } else {
          x.fillStyle = "#101626";
          x.fillRect(0, 0, w, h);
          x.fillStyle = "#1e2942";
          for (let y = 0; y < h; y += 48) x.fillRect(0, y, w, 8);
          x.fillStyle = "#00e5ff";
          x.fillRect(14, 0, 8, h);
          x.fillStyle = "#ec407a";
          x.fillRect(w - 22, 0, 8, h);
          x.fillStyle = "rgba(255,216,77,0.5)";
          x.fillRect(34, 0, 4, h * 0.55);
          x.fillRect(w - 38, 0, 4, h * 0.55);
        }
      },
      THREE
    );
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    return t;
  }

  function makeTunnelLightTex(style) {
    const glowColor =
      style === "ice"
        ? "#e0f2fe"
        : style === "lava"
          ? "#ff9100"
          : style === "crystal"
            ? "#f5d0fe"
            : "#fef08a";
    const t = canvasTex(
      64,
      256,
      (x, w, h) => {
        x.fillStyle = "#080b16";
        x.fillRect(0, 0, w, h);
        x.fillStyle = glowColor;
        x.fillRect(10, 24, w - 20, 124);
      },
      THREE
    );
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    return t;
  }

  function disposeGroupResources(group) {
    if (!group) return;
    scene.remove(group);
    group.traverse((o) => {
      if (o.geometry && o.userData?.own) o.geometry.dispose();
      if (o.material && o.userData?.ownMat) {
        if (o.userData?.ownTex && o.material.map) o.material.map.dispose();
        o.material.dispose();
      }
    });
  }

  const Track = {
    N: 1200,
    W: 20.5,
    L: 1,
    P: [],
    T: [],
    S: [],
    U: [],
    tunnelRanges: [],
    group: null,
    build(cfg, rnd) {
      const sh = cfg.shape || {
        k: 12,
        rBase: 124,
        rx: 1.25,
        rz: 1.0,
        h2: 0.16,
        h3: 0.08,
        h4: 0,
        yBase: 10,
        yAmp1: 5,
        yAmp2: 2
      };
      const K = sh.k || 12;
      const pts = [];
      const p1 = rnd() * 6.28;
      const p2 = rnd() * 6.28;
      const p3 = rnd() * 6.28;
      const p4 = rnd() * 6.28;
      for (let i = 0; i < K; i++) {
        const a = (i / K) * Math.PI * 2;
        const r =
          sh.rBase *
          (1 +
            sh.h2 * Math.sin(2 * a + p1) +
            sh.h3 * Math.sin(3 * a + p2) +
            (sh.h4 || 0) * Math.sin(4 * a + p4));
        pts.push(
          new V3(
            Math.cos(a) * r * sh.rx,
            sh.yBase + sh.yAmp1 * Math.sin(2 * a + p3) + sh.yAmp2 * Math.sin(5 * a),
            Math.sin(a) * r * sh.rz
          )
        );
      }
      const curve = new THREE.CatmullRomCurve3(pts, true, "catmullrom", 0.5);
      curve.arcLengthDivisions = 2400;
      const sp = curve.getSpacedPoints(this.N);
      this.L = curve.getLength();
      const N = this.N;
      this.P = sp.slice(0, N);
      this.T = [];
      this.S = [];
      this.U = [];
      this.tunnelRanges = [];
      const Y = new V3(0, 1, 0);
      for (let i = 0; i < N; i++) {
        const t = new V3().subVectors(this.P[(i + 1) % N], this.P[(i - 1 + N) % N]).normalize();
        const s = new V3().crossVectors(t, Y).normalize();
        const u = new V3().crossVectors(s, t).normalize();
        this.T.push(t);
        this.S.push(s);
        this.U.push(u);
      }
      if (this.group) {
        disposeGroupResources(this.group);
      }
      const grp = (this.group = new THREE.Group());
      grp.visible = worldVisible;
      scene.add(grp);
      const hw = this.W / 2;
      const ds = this.L / N;

      const drawTrackMarkings = (x, w, h) => {
        if (Array.isArray(cfg.curb) && cfg.curb.length === 2) {
          const segH = h / 4;
          for (let j = 0; j < 4; j++) {
            x.fillStyle = cfg.curb[j % 2];
            x.fillRect(0, j * segH, 32, segH);
            x.fillRect(w - 32, j * segH, 32, segH);
          }
          x.fillStyle = "rgba(255,255,255,0.72)";
          x.fillRect(36, 0, 8, h);
          x.fillRect(w - 44, 0, 8, h);
        } else {
          x.fillStyle = cfg.border || "rgba(0,0,0,0.34)";
          x.fillRect(0, 0, 26, h);
          x.fillRect(w - 26, 0, 26, h);
          x.fillStyle = "rgba(255,255,255,0.38)";
          x.fillRect(32, 0, 7, h);
          x.fillRect(w - 39, 0, 7, h);
        }

        // Crisp 4-lane street markings
        x.fillStyle = cfg.centerLine || "#ffffff";
        x.fillRect(w / 2 - 5, 0, 10, h * 0.56);
        x.fillStyle = "rgba(255,255,255,0.38)";
        x.fillRect(w * 0.27 - 3, h * 0.12, 6, h * 0.34);
        x.fillRect(w * 0.73 - 3, h * 0.12, 6, h * 0.34);
      };

      const wetness = cfg.wetness ?? 0.0;
      const roadDiff = pbr
        ? pbr.createCompositeRoadDiffuse({
            baseName: cfg.roadBase || "asphalt",
            tintColor: cfg.track,
            tintAlpha: cfg.roadTintAlpha ?? 0.26,
            wetness,
            drawMarkings: drawTrackMarkings,
            width: 512,
            height: 512
          })
        : canvasTex(512, 512, (x, w, h) => {
            x.fillStyle = cfg.track;
            x.fillRect(0, 0, w, h);
            drawTrackMarkings(x, w, h);
          }, THREE);
      roadDiff.wrapS = roadDiff.wrapT = THREE.RepeatWrapping;

      const useFullPBR = getPreset?.()?.useNormalRoughMaps !== false;
      const wetMaps =
        pbr && useFullPBR
          ? pbr.createWetSurfaceMaps({
              baseName: cfg.roadBase || "asphalt",
              wetness,
              seed: (cfg.seed || 11) * 7
            })
          : null;

      const ribbon = (offA, offB, upA, upB, vScale) => {
        const pos = [];
        const uv = [];
        const idx = [];
        for (let i = 0; i <= N; i++) {
          const k = i % N;
          const p = this.P[k];
          const s = this.S[k];
          const u = this.U[k];
          const a = p.clone().addScaledVector(s, offA).addScaledVector(u, upA);
          const b = p.clone().addScaledVector(s, offB).addScaledVector(u, upB);
          pos.push(a.x, a.y, a.z, b.x, b.y, b.z);
          uv.push(0, (i * ds) / vScale, 1, (i * ds) / vScale);
          if (i < N) {
            const j = i * 2;
            idx.push(j, j + 1, j + 2, j + 1, j + 3, j + 2);
          }
        }
        const g = new THREE.BufferGeometry();
        g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
        g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
        g.setIndex(idx);
        g.computeVertexNormals();
        return g;
      };

      const roadMat = useFullPBR
        ? new THREE.MeshStandardMaterial({
            map: roadDiff,
            normalMap: wetMaps?.normalMap || null,
            normalScale: new THREE.Vector2(1.15, 1.15),
            roughnessMap: wetMaps?.roughnessMap || null,
            aoMap: wetMaps?.aoMap || null,
            aoMapIntensity: 0.72,
            roughness: 1.0,
            metalness: wetness > 0.35 ? 0.1 : 0.03,
            envMapIntensity: wetness > 0.35 ? 1.05 : 0.7,
            side: THREE.DoubleSide
          })
        : new THREE.MeshLambertMaterial({ map: roadDiff, side: THREE.DoubleSide });
      const road = new THREE.Mesh(ribbon(-hw, hw, 0, 0, 14), roadMat);
      road.receiveShadow = true;
      road.castShadow = false;
      road.userData.own = true;
      road.userData.ownMat = true;
      road.userData.ownTex = true;
      grp.add(road);

      // Photographic Concrete / Rock guard walls along track edges
      const wallPbr = pbr ? pbr.getPBRSet(cfg.groundTex === "rock" ? "rock" : "concrete") : null;
      const wallM = useFullPBR
        ? new THREE.MeshStandardMaterial({
            color: cfg.wallColor !== undefined ? cfg.wallColor : new THREE.Color(cfg.track).multiplyScalar(0.85),
            map: wallPbr?.map || null,
            normalMap: wallPbr?.normalMap || null,
            normalScale: new THREE.Vector2(0.75, 0.75),
            roughnessMap: wallPbr?.roughnessMap || null,
            aoMap: wallPbr?.aoMap || null,
            aoMapIntensity: 0.78,
            roughness: 0.88,
            metalness: 0.06,
            side: THREE.DoubleSide
          })
        : new THREE.MeshLambertMaterial({
            color: cfg.wallColor !== undefined ? cfg.wallColor : new THREE.Color(cfg.track).multiplyScalar(0.85),
            map: wallPbr?.map || null,
            side: THREE.DoubleSide
          });
      for (const sgn of [-1, 1]) {
        const w = new THREE.Mesh(ribbon(sgn * hw, sgn * hw, -0.7, 1.15, 10), wallM);
        w.castShadow = true;
        w.receiveShadow = true;
        w.userData.own = true;
        w.userData.ownMat = sgn === 1;
        grp.add(w);
      }

      // Procedural arched tunnels along configured segments
      const buildTunnelArch = (iStart, iEnd, rx, ry, segs, vScale, startTh = 0, endTh = Math.PI) => {
        const pos = [];
        const uv = [];
        const idx = [];
        const rings = iEnd - iStart;
        const rowLen = segs + 1;
        for (let r = 0; r <= rings; r++) {
          const k = (iStart + r) % N;
          const p = this.P[k];
          const s = this.S[k];
          const u = this.U[k];
          const v = (r * ds) / vScale;
          for (let j = 0; j <= segs; j++) {
            const frac = j / segs;
            const th = startTh + frac * (endTh - startTh);
            const sx = Math.cos(th) * rx;
            const uy = -0.35 + Math.sin(th) * ry;
            const pt = p.clone().addScaledVector(s, sx).addScaledVector(u, uy);
            pos.push(pt.x, pt.y, pt.z);
            uv.push(frac, v);
          }
          if (r < rings) {
            const a0 = r * rowLen;
            const b0 = (r + 1) * rowLen;
            for (let j = 0; j < segs; j++) {
              idx.push(a0 + j, a0 + j + 1, b0 + j, a0 + j + 1, b0 + j + 1, b0 + j);
            }
          }
        }
        const g = new THREE.BufferGeometry();
        g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
        g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
        g.setIndex(idx);
        g.computeVertexNormals();
        return g;
      };

      const tunnelList = Array.isArray(cfg.tunnels) ? cfg.tunnels : [];
      for (const tun of tunnelList) {
        const iStart = Math.max(12, Math.floor(tun.startFrac * N));
        const iEnd = Math.min(N - 12, Math.floor(tun.endFrac * N));
        if (iEnd <= iStart + 8) continue;
        this.tunnelRanges.push({
          startS: (iStart / N) * this.L,
          endS: (iEnd / N) * this.L,
          style: tun.style || "neon"
        });

        const rx = hw + 0.6;
        const ry = 12.2;
        const tunTex = makeTunnelTex(tun.style);
        const tunMat = new THREE.MeshStandardMaterial({
          map: tunTex,
          normalMap: wallPbr?.normalMap || null,
          normalScale: new THREE.Vector2(0.65, 0.65),
          roughness: 0.48,
          metalness: 0.25,
          side: THREE.DoubleSide
        });
        const shell = new THREE.Mesh(buildTunnelArch(iStart, iEnd, rx, ry, 10, 16), tunMat);
        shell.receiveShadow = true;
        shell.userData.own = true;
        shell.userData.ownMat = true;
        shell.userData.ownTex = true;
        grp.add(shell);

        // HDR Emissive overhead ceiling light strip inside tunnel (blooms & reflects in wet road!)
        const lightTex = makeTunnelLightTex(tun.style);
        const lightMat = new THREE.MeshStandardMaterial({
          map: lightTex,
          emissive: 0xffffff,
          emissiveMap: lightTex,
          emissiveIntensity: 2.2,
          toneMapped: false,
          side: THREE.DoubleSide
        });
        const strip = new THREE.Mesh(
          buildTunnelArch(iStart, iEnd, rx - 0.15, ry - 0.2, 2, 18, Math.PI * 0.43, Math.PI * 0.57),
          lightMat
        );
        strip.userData.own = true;
        strip.userData.ownMat = true;
        strip.userData.ownTex = true;
        grp.add(strip);

        const portalColor =
          tun.style === "ice"
            ? 0x7dd3fc
            : tun.style === "lava"
              ? 0xff5722
              : tun.style === "crystal"
                ? 0xd946ef
                : 0x38f2ff;
        const portalMat = new THREE.MeshStandardMaterial({
          color: portalColor,
          emissive: portalColor,
          emissiveIntensity: 2.4,
          toneMapped: false,
          side: THREE.DoubleSide
        });
        for (const edgeIdx of [iStart, Math.max(iStart, iEnd - 2)]) {
          const collar = new THREE.Mesh(
            buildTunnelArch(edgeIdx, edgeIdx + 2, rx + 0.45, ry + 0.45, 10, 4),
            portalMat
          );
          collar.userData.own = true;
          collar.userData.ownMat = edgeIdx === iStart;
          grp.add(collar);
        }
      }

      // Viaduct concrete pillars & roadside night/city streetlamps
      const bt = new Batch();
      const pillarOpt = pbr ? "concrete" : "";
      for (let i = 0; i < N; i += 24) {
        const p = this.P[i];
        const h = p.y - 0.6;
        bt.add("cylLo", cfg.pillar, pillarOpt, p.x, h / 2, p.z, 1.1, h, 1.1);
        // Streetlights on highway edges for City / Castle / Crystal night drama (reflects in wet road + blooms!)
        if (cfg.isNight && i % 48 === 0 && !this.isNearTunnel((i / N) * this.L, 12)) {
          const s = this.S[i];
          const lampCol =
            currentBiome === "city"
              ? i % 96 === 0
                ? 0x38f2ff
                : 0xff6fa8
              : currentBiome === "crystal"
                ? 0xe879f9
                : 0xffd27d;
          for (const sgn of [-1, 1]) {
            const lp = p.clone().addScaledVector(s, sgn * (hw + 0.45));
            bt.add("cylLo", 0x334155, "chrome", lp.x, lp.y + 4.4, lp.z, 0.16, 8.8, 0.16);
            bt.add("box", lampCol, "glow", lp.x - s.x * sgn * 1.1, lp.y + 8.6, lp.z - s.z * sgn * 1.1, 1.8, 0.24, 0.45);
          }
        }
      }
      const f0 = this.P[0];
      const s0 = this.S[0];
      for (const sgn of [-1, 1]) {
        const q = f0.clone().addScaledVector(s0, sgn * (hw + 0.8));
        bt.add("cylLo", 0xe2e8f0, "chrome", q.x, q.y + 4.8, q.z, 0.38, 9.6, 0.38);
      }
      bt.build(grp);

      const chk = canvasTex(
        256,
        32,
        (x) => {
          for (let i = 0; i < 16; i++) {
            for (let j = 0; j < 2; j++) {
              x.fillStyle = (i + j) % 2 ? "#111" : "#fff";
              x.fillRect(i * 16, j * 16, 16, 16);
            }
          }
        },
        THREE
      );
      const banMat = new THREE.MeshStandardMaterial({
        map: chk,
        roughness: 0.45,
        metalness: 0.1,
        side: THREE.DoubleSide
      });
      const ban = new THREE.Mesh(GEO.plane, banMat);
      ban.scale.set(this.W + 1.6, 1.8, 1);
      ban.castShadow = true;
      ban.userData.ownMat = true;
      ban.userData.ownTex = true;
      place(ban, 0, 0, 9.6);
      grp.add(ban);
    },
    frame(s, out) {
      const N = this.N;
      const L = this.L;
      s = ((s % L) + L) % L;
      const f = (s / L) * N;
      const i = Math.floor(f) % N;
      const j = (i + 1) % N;
      const a = f - Math.floor(f);
      out.p.lerpVectors(this.P[i], this.P[j], a);
      out.t.lerpVectors(this.T[i], this.T[j], a).normalize();
      out.side.lerpVectors(this.S[i], this.S[j], a).normalize();
      out.up.lerpVectors(this.U[i], this.U[j], a).normalize();
      return out;
    },
    isNearTunnel(s, margin = 24) {
      const L = this.L;
      const ms = ((s % L) + L) % L;
      for (const t of this.tunnelRanges) {
        if (ms >= t.startS - margin && ms <= t.endS + margin) return true;
      }
      return false;
    },
    tunnelFactor(s) {
      const L = this.L;
      const ms = ((s % L) + L) % L;
      let best = 0;
      const rampDist = 14;
      for (const t of this.tunnelRanges) {
        if (ms >= t.startS - rampDist && ms <= t.endS + rampDist) {
          const inA = clamp((ms - (t.startS - rampDist)) / rampDist, 0, 1);
          const inB = clamp((t.endS + rampDist - ms) / rampDist, 0, 1);
          best = Math.max(best, Math.min(inA, inB));
        }
      }
      return best;
    },
    near(x, z, d) {
      const d2 = d * d;
      for (let i = 0; i < this.N; i += 8) {
        const p = this.P[i];
        const dx = p.x - x;
        const dz = p.z - z;
        if (dx * dx + dz * dz < d2) return true;
      }
      return false;
    }
  };

  const makeFrame = () => ({ p: new V3(), t: new V3(), side: new V3(), up: new V3() });
  const _f = makeFrame();
  const _m4 = new THREE.Matrix4();
  const _nt = new V3();

  function place(obj, s, x, y, yaw) {
    Track.frame(s, _f);
    obj.position.copy(_f.p).addScaledVector(_f.side, x).addScaledVector(_f.up, y || 0);
    _nt.copy(_f.t).negate();
    _m4.makeBasis(_f.side, _f.up, _nt);
    obj.quaternion.setFromRotationMatrix(_m4);
    if (yaw) obj.rotateY(yaw);
  }

  function trackPoint(s, x, y, out) {
    Track.frame(s, _f);
    return out.copy(_f.p).addScaledVector(_f.side, x).addScaledVector(_f.up, y || 0);
  }

  function updateShadowTarget(anchorPos) {
    if (!anchorPos || !sunL) return;
    sunL.target.position.copy(anchorPos);
    sunL.position.copy(anchorPos).add(sunOffset);
    sunL.target.updateMatrixWorld();
  }

  function applyWorldAtmosphere(biomeId, tunnelDim = 0, { forceHdri = false } = {}) {
    const cfg = BIOME_CONFIGS[biomeId] || BIOME_CONFIGS.jungle;
    const preset = getPreset?.();
    const dim = 1 - clamp(tunnelDim, 0, 1) * 0.45;
    hemi.color.set(cfg.hemi[0]);
    hemi.groundColor.set(cfg.hemi[1]);
    hemi.intensity = cfg.hemi[2] * dim;
    sunL.color.set(cfg.sun);
    sunL.intensity = cfg.sunI * dim;

    const dirArr = cfg.sunDir || [0.5, 0.8, 0.35];
    sunDirVec.set(dirArr[0], dirArr[1], dirArr[2]).normalize();
    sunOffset.copy(sunDirVec).multiplyScalar(115);
    kit.setSunDirection?.(sunDirVec, cfg.transColor ?? 0xc5f068);
    configureSunShadow(sunL, preset, { halfExtent: 38, near: 20, far: 260 });

    const weatherOn = isWeatherEnabled();
    const fogNear = weatherOn && cfg.weather?.fogNear ? cfg.weather.fogNear : 440;
    const fogFar = weatherOn && cfg.weather?.fogFar ? cfg.weather.fogFar : 1900;
    if (
      !scene.fog ||
      scene.fog.color.getHex() !== cfg.fog ||
      scene.fog.near !== fogNear ||
      scene.fog.far !== fogFar
    ) {
      scene.fog = new THREE.Fog(cfg.fog, fogNear, fogFar);
    }

    const useEnvMap = preset?.useEnvMap !== false;
    const useHDRI = Boolean(useEnvMap && preset?.useHDRI && pbr && cfg.hdri);
    if (!useEnvMap) {
      hemi.intensity = cfg.hemi[2] * 1.45 * dim;
      sunL.intensity = cfg.sunI * 1.1 * dim;
    }
    if (worldSky) worldSky.visible = !useHDRI;

    if (pbr && (forceHdri || activeHdriBiome !== `${biomeId}|${useHDRI ? 1 : 0}|${useEnvMap ? 1 : 0}`)) {
      activeHdriBiome = `${biomeId}|${useHDRI ? 1 : 0}|${useEnvMap ? 1 : 0}`;
      const myToken = ++hdriTokenId;
      if (!useHDRI) {
        scene.background = new THREE.Color(cfg.fog);
      }
      pbr.applyHDRI(scene, cfg.hdri, {
        useEnvMap,
        useHDRI,
        asBackground: useHDRI,
        envIntensity: (cfg.envIntensity ?? 1.0) * dim,
        bgIntensity: cfg.bgIntensity ?? 0.95,
        bgBlurriness: cfg.isNight ? 0.025 : 0.02,
        fallbackTop: cfg.skyTop,
        fallbackBot: cfg.skyBot,
        fallbackSun: cfg.sun,
        requestToken: { isCurrent: () => myToken === hdriTokenId }
      });
    } else if (scene.environmentIntensity !== undefined) {
      scene.environmentIntensity = (cfg.envIntensity ?? 1.0) * dim;
    }
  }

  function buildWorld(biomeId, { visible, forceRebuild = false } = {}) {
    if (visible !== undefined) worldVisible = Boolean(visible);
    const cfg = BIOME_CONFIGS[biomeId] || BIOME_CONFIGS.jungle;
    if (!forceRebuild && currentBiome === biomeId && worldGroup) {
      weatherFX.configure(cfg.weather);
      setVisible(worldVisible);
      return;
    }
    currentBiome = biomeId;
    activeHdriBiome = "";
    const rnd = seededRng(cfg.seed);
    if (worldGroup) {
      disposeGroupResources(worldGroup);
    }
    const grp = (worldGroup = new THREE.Group());
    grp.visible = worldVisible;
    scene.add(grp);
    fxAdd.clear();
    fxSmoke.clear();
    weatherFX.configure(cfg.weather);
    Track.build(cfg, rnd);

    // Fallback gradient sky dome (shown on Low tier when real HDRI sky background is off)
    const sg = new THREE.SphereGeometry(1800, 24, 14);
    const col = [];
    const top = new THREE.Color(cfg.skyTop);
    const bot = new THREE.Color(cfg.skyBot);
    const c = new THREE.Color();
    const pa = sg.attributes.position;
    for (let i = 0; i < pa.count; i++) {
      const t = clamp((pa.getY(i) / 1800) * 1.6 + 0.05, 0, 1);
      c.copy(bot).lerp(top, Math.pow(t, 0.8));
      col.push(c.r, c.g, c.b);
    }
    sg.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
    worldSky = new THREE.Mesh(
      sg,
      new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, depthWrite: false, fog: false })
    );
    worldSky.userData.own = true;
    worldSky.userData.ownMat = true;
    worldSky.visible = !getPreset?.()?.useHDRI;
    grp.add(worldSky);

    // Photographic PBR terrain ground (#1 Photo Texture, #2 Normal, #3 Roughness, #4 AO)
    const useFullPBR = getPreset?.()?.useNormalRoughMaps !== false;
    const gSet = pbr ? pbr.getPBRSet(cfg.groundTex || "grass", { repeatX: 160, repeatY: 160 }) : null;
    const gLerp = cfg.isNight ? 0.14 : 0.36;
    const gCol = gSet ? new THREE.Color(cfg.ground).lerp(new THREE.Color(0xffffff), gLerp) : cfg.ground;
    const groundMat = useFullPBR
      ? new THREE.MeshStandardMaterial({
          color: gCol,
          map: gSet?.map || null,
          normalMap: gSet?.normalMap || null,
          normalScale: new THREE.Vector2(0.95, 0.95),
          roughnessMap: gSet?.roughnessMap || null,
          aoMap: gSet?.aoMap || null,
          aoMapIntensity: 0.72,
          roughness: cfg.groundTex === "snow" ? 0.58 : 0.92,
          metalness: 0.02,
          envMapIntensity: cfg.isNight ? 0.42 : 0.65
        })
      : new THREE.MeshLambertMaterial({ color: gCol, map: gSet?.map || null });
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(5000, 5000), groundMat);
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    ground.userData.own = true;
    ground.userData.ownMat = true;
    grp.add(ground);

    if (biomeId === "beach") {
      // Reflective coastal ocean water with physical clearcoat sheen
      const seaWet = pbr ? pbr.createWetSurfaceMaps({ baseName: "sand", wetness: 0.92, repeatX: 48, repeatY: 48, seed: 19 }) : null;
      const sea = new THREE.Mesh(
        new THREE.RingGeometry(320, 1800, 48),
        new THREE.MeshPhysicalMaterial({
          color: 0x0b7fab,
          normalMap: seaWet?.normalMap || null,
          normalScale: new THREE.Vector2(0.35, 0.35),
          roughness: 0.08,
          metalness: 0.12,
          clearcoat: 1.0,
          clearcoatRoughness: 0.06,
          envMapIntensity: 1.75
        })
      );
      sea.rotation.x = -Math.PI / 2;
      sea.position.y = 0.15;
      sea.receiveShadow = true;
      sea.userData.own = true;
      sea.userData.ownMat = true;
      grp.add(sea);
    }

    const B = new Batch();
    const spot = (minD, rMin = 90, rMax = 750) => {
      const padD = minD + 3;
      for (let k = 0; k < 45; k++) {
        const a = rnd() * 6.283;
        const r = rMin + rnd() * (rMax - rMin);
        const x = Math.cos(a) * r * 1.2;
        const z = Math.sin(a) * r;
        if (!Track.near(x, z, padD)) return [x, z];
      }
      return null;
    };

    const mc =
      biomeId === "desert"
        ? 0xb5643a
        : biomeId === "volcano"
          ? 0x2a1d1c
          : biomeId === "castle"
            ? 0x24183a
            : biomeId === "beach"
              ? 0x2e829e
              : biomeId === "snow"
                ? 0x9ab8d9
                : biomeId === "city"
                  ? 0x162033
                  : biomeId === "crystal"
                    ? 0x3b0764
                    : 0x3c694b;
    const mtnOpt = biomeId === "city" ? "flat" : pbr ? "rock" : "flat";
    for (let i = 0; i < 20; i++) {
      const a = (i / 20) * 6.283 + rnd() * 0.2;
      const r = rand(1050, 1350);
      const h = rand(130, 260);
      const w = rand(140, 240);
      if (biomeId === "city") {
        B.add("box", mc, "flat", Math.cos(a) * r, h / 2, Math.sin(a) * r, w * 0.45, h, w * 0.45);
      } else {
        B.add("coneLo", mc, mtnOpt, Math.cos(a) * r, h / 2, Math.sin(a) * r, w, h, w, 0, rnd() * 3, 0);
      }
    }

    if (biomeId === "jungle" || biomeId === "beach") {
      // Realistic bark trunks + layered backlit translucent serrated palm fronds (#7 Translucency)
      for (let i = 0; i < 95; i++) {
        const p = spot(22);
        if (!p) continue;
        const [x, z] = p;
        const h = rand(9, 16);
        B.add("cylT", 0x9c7651, pbr ? "bark" : "sway", x, h / 2, z, 0.72, h, 0.72);
        // 2 layered rings of feathered palm fronds for natural volume & backlit sun glow
        for (let ring = 0; ring < 2; ring++) {
          const cnt = ring === 0 ? 7 : 5;
          const yOff = ring === 0 ? h - 0.35 : h + 0.45;
          const droop = ring === 0 ? -0.52 : -0.22;
          const frondLen = ring === 0 ? 7.2 : 5.6;
          for (let k = 0; k < cnt; k++) {
            const a = (k / cnt) * 6.283 + ring * 0.45 + rnd() * 0.2;
            B.add(
              "plane",
              0xd8ffba,
              "foliage",
              x + Math.cos(a) * (frondLen * 0.46),
              yOff,
              z + Math.sin(a) * (frondLen * 0.46),
              frondLen,
              2.6,
              1,
              -Math.PI / 2 + droop,
              -a,
              0
            );
          }
        }
      }
    } else if (biomeId === "desert") {
      for (let i = 0; i < 65; i++) {
        const p = spot(16);
        if (!p) continue;
        const h = rand(4, 9);
        B.add("cylLo", 0x3b7a38, "sway", p[0], h / 2, p[1], 0.8, h, 0.8);
        B.add("sphLo", 0x3b7a38, "sway", p[0], h, p[1], 0.8, 0.8, 0.8);
      }
      for (let i = 0; i < 20; i++) {
        const p = spot(45);
        if (!p) continue;
        const r = rand(18, 38);
        const h = rand(24, 65);
        B.add("cylLo", 0xc46b3b, pbr ? "rock" : "flat", p[0], h / 2, p[1], r, h, r);
      }
    } else if (biomeId === "volcano") {
      for (let i = 0; i < 7; i++) {
        const p = spot(80, 140, 750);
        if (!p) continue;
        const h = rand(70, 130);
        const r = h * 0.75;
        B.add("vol", 0x3a2a28, pbr ? "rock" : "flat", p[0], h / 2, p[1], r, h, r);
        B.add("cylLo", 0xff5a1a, "glow", p[0], h + 0.3, p[1], r * 0.18, 1, r * 0.18);
      }
    } else if (biomeId === "castle") {
      const stoneOpt = pbr ? "rock" : "flat";
      B.add("box", 0x453a5e, stoneOpt, 0, 45, -680, 160, 90, 55);
      for (const [dx, dz, r, h] of [
        [-85, 0, 20, 140],
        [85, 0, 20, 140],
        [0, -15, 24, 210]
      ]) {
        B.add("cylLo", 0x453a5e, stoneOpt, dx, h / 2, -680 + dz, r, h, r);
        B.add("coneLo", 0x6d28d9, "flat", dx, h + r * 1.2, -680 + dz, r * 1.35, r * 2.5, r * 1.35);
      }
      for (let i = 0; i < 40; i++) {
        const p = spot(16);
        if (!p) continue;
        B.add("oct", 0xb15cff, "glow", p[0], 3, p[1], 2, 5, 2);
      }
    } else if (biomeId === "snow") {
      for (let i = 0; i < 85; i++) {
        const p = spot(22);
        if (!p) continue;
        const [x, z] = p;
        const h = rand(9, 16);
        B.add("cylLo", 0x7c5840, pbr ? "bark" : "", x, 2.2, z, 0.75, 4.4, 0.75);
        B.add("coneLo", 0x1d5e58, "sway", x, 4.8 + h * 0.25, z, 3.8, h * 0.55, 3.8);
        B.add("coneLo", 0xf1f5f9, "sway", x, 4.8 + h * 0.56, z, 2.6, h * 0.42, 2.6);
      }
      for (let i = 0; i < 24; i++) {
        const p = spot(34);
        if (!p) continue;
        const r = rand(6, 14);
        B.add("dod", 0xbae6fd, pbr ? "rock" : "flat", p[0], r * 0.45, p[1], r, r * 0.75, r);
      }
    } else if (biomeId === "city") {
      // Textured lit night skyscrapers + neon crown trims (reflects in wet rain asphalt + blooms!)
      const neonAccents = [0x00e5ff, 0xec407a, 0xffd23f, 0x38bdf8];
      const facadeMats = pbr
        ? [
            new THREE.MeshStandardMaterial({
              map: pbr.getBuildingFacadeTex({ isNight: true, accentHex: "#38f2ff", seed: 11 }),
              emissive: 0xffffff,
              emissiveMap: pbr.getBuildingFacadeTex({ isNight: true, accentHex: "#38f2ff", seed: 11 }),
              emissiveIntensity: 0.75,
              roughness: 0.32,
              metalness: 0.45
            }),
            new THREE.MeshStandardMaterial({
              map: pbr.getBuildingFacadeTex({ isNight: true, accentHex: "#ff6fa8", seed: 29 }),
              emissive: 0xffffff,
              emissiveMap: pbr.getBuildingFacadeTex({ isNight: true, accentHex: "#ff6fa8", seed: 29 }),
              emissiveIntensity: 0.75,
              roughness: 0.32,
              metalness: 0.45
            })
          ]
        : null;
      for (let i = 0; i < 62; i++) {
        const p = spot(32, 90, 760);
        if (!p) continue;
        const [x, z] = p;
        const bw = rand(14, 28);
        const bd = rand(14, 28);
        const bh = rand(38, 125);
        if (facadeMats) {
          B.add("box", facadeMats[i % facadeMats.length], "", x, bh / 2, z, bw, bh, bd);
        } else {
          B.add("box", i % 2 === 0 ? 0x1e293b : 0x172038, "flat", x, bh / 2, z, bw, bh, bd);
        }
        const accent = neonAccents[i % neonAccents.length];
        B.add("box", accent, "glow", x, bh - 2.2, z, bw + 0.5, 1.4, bd + 0.5);
        B.add("box", accent, "glow", x, bh * 0.55, z, bw + 0.35, 1.0, bd + 0.35);
      }
    } else if (biomeId === "crystal") {
      const cryColors = [0xe879f9, 0x38f2ff, 0xa855f7, 0xf472b6];
      for (let i = 0; i < 65; i++) {
        const p = spot(22);
        if (!p) continue;
        const [x, z] = p;
        const h = rand(10, 26);
        const w = rand(2.2, 5.2);
        const colHex = cryColors[i % cryColors.length];
        B.add("oct", colHex, "glow", x, h * 0.5, z, w, h, w, rand(-0.22, 0.22), rnd() * 3, rand(-0.22, 0.22));
      }
      for (let i = 0; i < 24; i++) {
        const p = spot(42);
        if (!p) continue;
        const h = rand(35, 85);
        const w = rand(16, 32);
        B.add("coneLo", 0x311457, pbr ? "rock" : "flat", p[0], h / 2, p[1], w, h, w);
      }
    }

    B.build(grp);
  }

  function setVisible(visible) {
    worldVisible = Boolean(visible);
    if (worldGroup) worldGroup.visible = worldVisible;
    if (Track.group) Track.group.visible = worldVisible;
  }

  function getCurrentBiome() {
    return currentBiome;
  }

  function syncSky(cameraPosition) {
    if (worldSky) worldSky.position.copy(cameraPosition);
  }

  function dispose() {
    if (Track.group) {
      disposeGroupResources(Track.group);
      Track.group = null;
    }
    if (worldGroup) {
      disposeGroupResources(worldGroup);
      worldGroup = null;
      worldSky = null;
    }
  }

  return {
    Track,
    makeFrame,
    place,
    trackPoint,
    buildWorld,
    applyWorldAtmosphere,
    updateShadowTarget,
    setVisible,
    getCurrentBiome,
    syncSky,
    dispose
  };
}
