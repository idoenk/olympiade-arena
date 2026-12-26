/**
 * Procedural 3D circuit track, arched tunnels, biome scenery, sky dome, and world atmosphere.
 */

import { BIOME_CONFIGS, rand, clamp, seededRng, canvasTex } from "../car/catalog.js";

export function createRaceWorld(THREE, kit, { scene, hemi, sunL, fxAdd, fxSmoke, weatherFX, isWeatherEnabled }) {
  const { V3, GEO, Batch } = kit;

  let worldGroup = null;
  let worldSky = null;
  let currentBiome = "";
  let worldVisible = false;

  function makeTunnelTex(style) {
    const t = canvasTex(
      256,
      256,
      (x, w, h) => {
        if (style === "ice") {
          x.fillStyle = "#1b365d";
          x.fillRect(0, 0, w, h);
          x.fillStyle = "rgba(186,230,253,0.18)";
          for (let y = 0; y < h; y += 64) {
            x.fillRect(0, y, w, 14);
          }
          x.strokeStyle = "rgba(125,211,252,0.45)";
          x.lineWidth = 4;
          for (let x0 = 16; x0 < w; x0 += 48) {
            x.beginPath();
            x.moveTo(x0, 0);
            x.lineTo(x0 + 24, h);
            x.stroke();
          }
        } else if (style === "lava") {
          x.fillStyle = "#261816";
          x.fillRect(0, 0, w, h);
          x.fillStyle = "#3a2521";
          for (let y = 0; y < h; y += 64) {
            x.fillRect(0, y, w, 10);
          }
          x.fillStyle = "#ff5722";
          x.fillRect(10, 0, 8, h);
          x.fillRect(w - 18, 0, 8, h);
          x.fillStyle = "rgba(255,145,0,0.55)";
          x.fillRect(26, 28, 6, h * 0.45);
          x.fillRect(w - 32, 96, 6, h * 0.45);
        } else if (style === "crystal") {
          x.fillStyle = "#1c1038";
          x.fillRect(0, 0, w, h);
          x.fillStyle = "rgba(217,70,239,0.22)";
          for (let y = 0; y < h; y += 64) {
            x.fillRect(0, y, w, 12);
          }
          x.fillStyle = "#e879f9";
          x.fillRect(14, 0, 7, h);
          x.fillRect(w - 21, 0, 7, h);
          x.fillStyle = "#38f2ff";
          x.fillRect(36, 0, 4, h * 0.5);
          x.fillRect(w - 40, h * 0.5, 4, h * 0.5);
        } else {
          // neon city tunnel
          x.fillStyle = "#13192c";
          x.fillRect(0, 0, w, h);
          x.fillStyle = "#1f2942";
          for (let y = 0; y < h; y += 48) {
            x.fillRect(0, y, w, 8);
          }
          x.fillStyle = "#00e5ff";
          x.fillRect(14, 0, 8, h);
          x.fillStyle = "#ec407a";
          x.fillRect(w - 22, 0, 8, h);
          x.fillStyle = "rgba(255,216,77,0.45)";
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
        x.fillStyle = "#0b0f1e";
        x.fillRect(0, 0, w, h);
        x.fillStyle = glowColor;
        x.fillRect(10, 28, w - 20, 110);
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
        if (o.material.map) o.material.map.dispose();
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
      const tex = canvasTex(
        256,
        256,
        (x, w, h) => {
          x.fillStyle = cfg.track;
          x.fillRect(0, 0, w, h);
          // Subtle asphalt grain stripes
          x.fillStyle = "rgba(255,255,255,0.03)";
          x.fillRect(w * 0.25, 0, w * 0.25, h);
          x.fillRect(w * 0.75, 0, w * 0.1, h);

          if (Array.isArray(cfg.curb) && cfg.curb.length === 2) {
            // Racing curbs (belang-belang) along both track edges
            const segH = h / 4;
            for (let j = 0; j < 4; j++) {
              x.fillStyle = cfg.curb[j % 2];
              x.fillRect(0, j * segH, 18, segH);
              x.fillRect(w - 18, j * segH, 18, segH);
            }
            x.fillStyle = "rgba(255,255,255,0.5)";
            x.fillRect(20, 0, 4, h);
            x.fillRect(w - 24, 0, 4, h);
          } else {
            // Natural themed edge border
            x.fillStyle = cfg.border || "rgba(0,0,0,0.22)";
            x.fillRect(0, 0, 14, h);
            x.fillRect(w - 14, 0, 14, h);
            x.fillStyle = "rgba(255,255,255,0.2)";
            x.fillRect(18, 0, 4, h);
            x.fillRect(w - 22, 0, 4, h);
          }

          // 4-lane guide markings
          x.fillStyle = cfg.centerLine || "#ffffff";
          x.fillRect(w / 2 - 3, 0, 6, h * 0.56);
          x.fillStyle = "rgba(255,255,255,0.28)";
          x.fillRect(w * 0.27 - 2, h * 0.12, 4, h * 0.34);
          x.fillRect(w * 0.73 - 2, h * 0.12, 4, h * 0.34);
        },
        THREE
      );
      tex.wrapS = tex.wrapT = THREE.RepeatWrapping;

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

      const roadMat = new THREE.MeshLambertMaterial({ map: tex, side: THREE.DoubleSide });
      const road = new THREE.Mesh(ribbon(-hw, hw, 0, 0, 14), roadMat);
      road.userData.own = true;
      road.userData.ownMat = true;
      grp.add(road);

      const wallM = new THREE.MeshLambertMaterial({
        color: cfg.wallColor !== undefined ? cfg.wallColor : new THREE.Color(cfg.track).multiplyScalar(0.82),
        side: THREE.DoubleSide
      });
      for (const sgn of [-1, 1]) {
        const w = new THREE.Mesh(ribbon(sgn * hw, sgn * hw, -0.7, 1.15, 14), wallM);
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
        const tunMat = new THREE.MeshLambertMaterial({ map: tunTex, side: THREE.DoubleSide });
        const shell = new THREE.Mesh(buildTunnelArch(iStart, iEnd, rx, ry, 10, 16), tunMat);
        shell.userData.own = true;
        shell.userData.ownMat = true;
        grp.add(shell);

        // Glowing overhead ceiling light strip inside the tunnel
        const lightTex = makeTunnelLightTex(tun.style);
        const lightMat = new THREE.MeshBasicMaterial({ map: lightTex, side: THREE.DoubleSide });
        const strip = new THREE.Mesh(
          buildTunnelArch(iStart, iEnd, rx - 0.15, ry - 0.2, 2, 18, Math.PI * 0.43, Math.PI * 0.57),
          lightMat
        );
        strip.userData.own = true;
        strip.userData.ownMat = true;
        grp.add(strip);

        // Bold entrance & exit portal collars
        const portalColor =
          tun.style === "ice"
            ? 0x7dd3fc
            : tun.style === "lava"
              ? 0xff5722
              : tun.style === "crystal"
                ? 0xd946ef
                : 0x38f2ff;
        const portalMat = new THREE.MeshBasicMaterial({ color: portalColor, side: THREE.DoubleSide });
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

      const bt = new Batch();
      for (let i = 0; i < N; i += 24) {
        const p = this.P[i];
        const h = p.y - 0.6;
        bt.add("cylLo", cfg.pillar, "", p.x, h / 2, p.z, 1.05, h, 1.05);
      }
      const f0 = this.P[0];
      const s0 = this.S[0];
      for (const sgn of [-1, 1]) {
        const q = f0.clone().addScaledVector(s0, sgn * (hw + 0.8));
        bt.add("cylLo", 0xffffff, "", q.x, q.y + 4.8, q.z, 0.38, 9.6, 0.38);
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
      const banMat = new THREE.MeshBasicMaterial({ map: chk, side: THREE.DoubleSide });
      const ban = new THREE.Mesh(GEO.plane, banMat);
      ban.scale.set(this.W + 1.6, 1.8, 1);
      ban.userData.ownMat = true;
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

  function applyWorldAtmosphere(biomeId, tunnelDim = 0) {
    const cfg = BIOME_CONFIGS[biomeId] || BIOME_CONFIGS.jungle;
    const dim = 1 - clamp(tunnelDim, 0, 1) * 0.42;
    hemi.color.set(cfg.hemi[0]);
    hemi.groundColor.set(cfg.hemi[1]);
    hemi.intensity = cfg.hemi[2] * 0.75 * dim;
    sunL.color.set(cfg.sun);
    sunL.intensity = cfg.sunI * 0.8 * dim;
    const weatherOn = isWeatherEnabled();
    const fogNear = weatherOn && cfg.weather?.fogNear ? cfg.weather.fogNear : 220;
    const fogFar = weatherOn && cfg.weather?.fogFar ? cfg.weather.fogFar : 1400;
    if (
      !scene.fog ||
      scene.fog.color.getHex() !== cfg.fog ||
      scene.fog.near !== fogNear ||
      scene.fog.far !== fogFar
    ) {
      scene.fog = new THREE.Fog(cfg.fog, fogNear, fogFar);
    }
    scene.background = new THREE.Color(cfg.fog);
  }

  function buildWorld(biomeId, { visible } = {}) {
    if (visible !== undefined) worldVisible = Boolean(visible);
    const cfg = BIOME_CONFIGS[biomeId] || BIOME_CONFIGS.jungle;
    if (currentBiome === biomeId && worldGroup) {
      weatherFX.configure(cfg.weather);
      setVisible(worldVisible);
      return;
    }
    currentBiome = biomeId;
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
    grp.add(worldSky);

    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(5000, 5000),
      new THREE.MeshLambertMaterial({ color: cfg.ground })
    );
    ground.rotation.x = -Math.PI / 2;
    ground.userData.own = true;
    ground.userData.ownMat = true;
    grp.add(ground);

    if (biomeId === "beach") {
      const sea = new THREE.Mesh(
        new THREE.RingGeometry(320, 1800, 48),
        new THREE.MeshPhongMaterial({ color: 0x0ea5e9, shininess: 80, specular: 0xffffff })
      );
      sea.rotation.x = -Math.PI / 2;
      sea.position.y = 0.15;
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
              ? 0x38bdf8
              : biomeId === "snow"
                ? 0x93c5fd
                : biomeId === "city"
                  ? 0x1e293b
                  : biomeId === "crystal"
                    ? 0x3b0764
                    : 0x4f7f63;
    for (let i = 0; i < 20; i++) {
      const a = (i / 20) * 6.283 + rnd() * 0.2;
      const r = rand(1050, 1350);
      const h = rand(130, 260);
      const w = rand(140, 240);
      if (biomeId === "city") {
        B.add("box", mc, "flat", Math.cos(a) * r, h / 2, Math.sin(a) * r, w * 0.45, h, w * 0.45);
      } else {
        B.add("coneLo", mc, "flat", Math.cos(a) * r, h / 2, Math.sin(a) * r, w, h, w, 0, rnd() * 3, 0);
      }
    }

    if (biomeId === "jungle" || biomeId === "beach") {
      for (let i = 0; i < 90; i++) {
        const p = spot(22);
        if (!p) continue;
        const [x, z] = p;
        const h = rand(9, 15);
        B.add("cylT", 0x8d5a2b, "sway", x, h / 2, z, 0.7, h, 0.7);
        for (let k = 0; k < 6; k++) {
          const a = (k / 6) * 6.283;
          B.add(
            "box",
            0x2f9a3a,
            "sway",
            x + Math.cos(a) * 3.1,
            h - 0.5,
            z + Math.sin(a) * 3.1,
            6.5,
            0.25,
            1.8,
            0,
            -a,
            -0.45
          );
        }
      }
    } else if (biomeId === "desert") {
      for (let i = 0; i < 65; i++) {
        const p = spot(16);
        if (!p) continue;
        const h = rand(4, 9);
        B.add("cylLo", 0x3f8f3f, "sway", p[0], h / 2, p[1], 0.8, h, 0.8);
        B.add("sphLo", 0x3f8f3f, "sway", p[0], h, p[1], 0.8, 0.8, 0.8);
      }
      for (let i = 0; i < 20; i++) {
        const p = spot(45);
        if (!p) continue;
        const r = rand(18, 38);
        const h = rand(24, 65);
        B.add("cylLo", 0xc4572b, "flat", p[0], h / 2, p[1], r, h, r);
      }
    } else if (biomeId === "volcano") {
      for (let i = 0; i < 7; i++) {
        const p = spot(80, 140, 750);
        if (!p) continue;
        const h = rand(70, 130);
        const r = h * 0.75;
        B.add("vol", 0x2a1d1c, "flat", p[0], h / 2, p[1], r, h, r);
        B.add("cylLo", 0xff5a1a, "glow", p[0], h + 0.3, p[1], r * 0.18, 1, r * 0.18);
      }
    } else if (biomeId === "castle") {
      B.add("box", 0x3a2d55, "flat", 0, 45, -680, 160, 90, 55);
      for (const [dx, dz, r, h] of [
        [-85, 0, 20, 140],
        [85, 0, 20, 140],
        [0, -15, 24, 210]
      ]) {
        B.add("cylLo", 0x3a2d55, "flat", dx, h / 2, -680 + dz, r, h, r);
        B.add("coneLo", 0x7b2cbf, "flat", dx, h + r * 1.2, -680 + dz, r * 1.35, r * 2.5, r * 1.35);
      }
      for (let i = 0; i < 40; i++) {
        const p = spot(16);
        if (!p) continue;
        B.add("oct", 0xb15cff, "glow", p[0], 3, p[1], 2, 5, 2);
      }
    } else if (biomeId === "snow") {
      // Snow-covered pine trees & icy boulders
      for (let i = 0; i < 85; i++) {
        const p = spot(22);
        if (!p) continue;
        const [x, z] = p;
        const h = rand(9, 16);
        B.add("cylLo", 0x5c4033, "", x, 2.2, z, 0.75, 4.4, 0.75);
        B.add("coneLo", 0x1e6070, "sway", x, 4.8 + h * 0.25, z, 3.8, h * 0.55, 3.8);
        B.add("coneLo", 0xf8fafc, "sway", x, 4.8 + h * 0.56, z, 2.6, h * 0.42, 2.6);
      }
      for (let i = 0; i < 24; i++) {
        const p = spot(34);
        if (!p) continue;
        const r = rand(6, 14);
        B.add("dod", 0xbae6fd, "flat", p[0], r * 0.45, p[1], r, r * 0.75, r);
      }
    } else if (biomeId === "city") {
      // Neon-lit skyscrapers around the elevated highway
      const neonAccents = [0x00e5ff, 0xec407a, 0xffd23f, 0x38bdf8];
      for (let i = 0; i < 58; i++) {
        const p = spot(32, 95, 760);
        if (!p) continue;
        const [x, z] = p;
        const bw = rand(14, 28);
        const bd = rand(14, 28);
        const bh = rand(38, 125);
        const bCol = i % 2 === 0 ? 0x1e293b : 0x172038;
        B.add("box", bCol, "flat", x, bh / 2, z, bw, bh, bd);
        const accent = neonAccents[i % neonAccents.length];
        B.add("box", accent, "glow", x, bh - 2.2, z, bw + 0.5, 1.4, bd + 0.5);
        B.add("box", accent, "glow", x, bh * 0.55, z, bw + 0.35, 1.0, bd + 0.35);
      }
    } else if (biomeId === "crystal") {
      // Towering glowing crystal clusters & dark cavern rock spires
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
        B.add("coneLo", 0x2b124c, "flat", p[0], h / 2, p[1], w, h, w);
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
    setVisible,
    getCurrentBiome,
    syncSky,
    dispose
  };
}
