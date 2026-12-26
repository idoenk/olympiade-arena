/**
 * Shared Three.js r128 rendering primitives: cached materials, base geometries,
 * static mesh batching, additive/smoke particle FX, and GPU-friendly WeatherFX.
 * Reusable across Garage, Circuit Race, and future Three.js car game modes.
 */

import { rand, pick, clamp, lerp, canvasTex } from "./catalog.js";

export function createSceneKit(THREE, { scene } = {}) {
  const V3 = THREE.Vector3;
  const _mats = {};
  const SWAY = { value: 0 };

  function mat(c, opt) {
    const k = `${c}|${opt || ""}`;
    if (_mats[k]) return _mats[k];
    let m;
    if (opt === "shiny") {
      m = new THREE.MeshPhongMaterial({ color: c, shininess: 90, specular: 0x777777 });
    } else if (opt === "glow") {
      m = new THREE.MeshBasicMaterial({ color: c });
    } else if (opt === "flat") {
      m = new THREE.MeshPhongMaterial({ color: c, flatShading: true, shininess: 12, specular: 0x222222 });
    } else if (opt === "sway") {
      m = new THREE.MeshLambertMaterial({ color: c });
      m.onBeforeCompile = (sh) => {
        sh.uniforms.uTime = SWAY;
        sh.vertexShader =
          "uniform float uTime;\n" +
          sh.vertexShader.replace(
            "#include <begin_vertex>",
            "#include <begin_vertex>\nfloat sw=sin(uTime*1.7+position.x*0.06+position.z*0.045);float hh=max(0.0,position.y-1.5);transformed.x+=sw*hh*0.04;transformed.z+=cos(uTime*1.3+position.x*0.05)*hh*0.025;"
          );
      };
    } else if (opt === "dbl") {
      m = new THREE.MeshLambertMaterial({ color: c, side: THREE.DoubleSide });
    } else {
      m = new THREE.MeshLambertMaterial({ color: c });
    }
    _mats[k] = m;
    return m;
  }

  const GEO = {
    box: new THREE.BoxGeometry(1, 1, 1),
    sph: new THREE.SphereGeometry(1, 16, 12),
    sphLo: new THREE.SphereGeometry(1, 8, 6),
    cyl: new THREE.CylinderGeometry(1, 1, 1, 16),
    cylLo: new THREE.CylinderGeometry(1, 1, 1, 7),
    cylT: new THREE.CylinderGeometry(0.6, 1, 1, 7),
    cone: new THREE.ConeGeometry(1, 1, 12),
    coneLo: new THREE.ConeGeometry(1, 1, 6),
    dod: new THREE.DodecahedronGeometry(1, 0),
    oct: new THREE.OctahedronGeometry(1, 0),
    plane: new THREE.PlaneGeometry(1, 1),
    vol: new THREE.CylinderGeometry(0.2, 1, 1, 9)
  };

  function mk(g, c, parent, sx, sy, sz, x, y, z, opt) {
    const m = new THREE.Mesh(
      typeof g === "string" ? GEO[g] : g,
      c && c.isMaterial ? c : mat(c, opt)
    );
    m.scale.set(sx, sy === undefined ? sx : sy, sz === undefined ? sx : sz);
    m.position.set(x || 0, y || 0, z || 0);
    if (parent) parent.add(m);
    return m;
  }

  const DOT_TEX = canvasTex(
    64,
    64,
    (x) => {
      const g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
      g.addColorStop(0, "rgba(255,255,255,1)");
      g.addColorStop(0.45, "rgba(255,255,255,.75)");
      g.addColorStop(1, "rgba(255,255,255,0)");
      x.fillStyle = g;
      x.fillRect(0, 0, 64, 64);
    },
    THREE
  );

  const SHADOW_MAT = new THREE.MeshBasicMaterial({
    map: canvasTex(
      64,
      64,
      (x) => {
        const g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
        g.addColorStop(0, "rgba(0,0,0,.55)");
        g.addColorStop(1, "rgba(0,0,0,0)");
        x.fillStyle = g;
        x.fillRect(0, 0, 64, 64);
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
      this.m = new THREE.Matrix4();
      this.q = new THREE.Quaternion();
      this.e = new THREE.Euler();
    }
    add(g, color, opt, x, y, z, sx, sy, sz, rx = 0, ry = 0, rz = 0) {
      const key = `${color}|${opt || ""}`;
      if (!this.parts.has(key)) this.parts.set(key, []);
      this.q.setFromEuler(this.e.set(rx, ry, rz));
      this.m.compose(new V3(x, y, z), this.q, new V3(sx, sy, sz));
      this.parts.get(key).push([g, this.m.clone()]);
    }
    build(parent) {
      for (const [key, list] of this.parts) {
        let count = 0;
        const gs = list.map(([g, m]) => {
          let base = GEO[g];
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
        let o = 0;
        for (const g of gs) {
          pos.set(g.attributes.position.array, o * 3);
          nor.set(g.attributes.normal.array, o * 3);
          o += g.attributes.position.count;
          g.dispose();
        }
        const bg = new THREE.BufferGeometry();
        bg.setAttribute("position", new THREE.BufferAttribute(pos, 3));
        bg.setAttribute("normal", new THREE.BufferAttribute(nor, 3));
        bg.computeBoundingSphere();
        const [c, opt] = key.split("|");
        parent.add(new THREE.Mesh(bg, mat(+c, opt || undefined)));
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
        uniforms: { map: { value: DOT_TEX }, scale: { value: 400 } },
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
      this.maxN = 200;
      this.ox = new Float32Array(this.maxN);
      this.oy = new Float32Array(this.maxN);
      this.oz = new Float32Array(this.maxN);
      this.phase = new Float32Array(this.maxN);
      this.speedMul = new Float32Array(this.maxN);

      this.rainPos = new Float32Array(this.maxN * 6);
      this.rainGeo = new THREE.BufferGeometry();
      this.rainGeo.setAttribute("position", new THREE.BufferAttribute(this.rainPos, 3));
      this.rainMat = new THREE.LineBasicMaterial({
        color: 0xbae6fd,
        transparent: true,
        opacity: 0.36,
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
      this.count = Math.min(this.maxN, this.cfg.count || 120);
      for (let i = 0; i < this.count; i++) {
        this.ox[i] = rand(-this.boxX * 0.5, this.boxX * 0.5);
        this.oy[i] = rand(-4, this.boxY - 4);
        this.oz[i] = rand(-this.boxZ * 0.6, this.boxZ * 0.4);
        this.phase[i] = rand(0, 6.283);
        this.speedMul[i] = rand(0.75, 1.3);
      }
      if (this.cfg.type === "rain") {
        this.rainMat.color.setHex(this.cfg.color || 0xbae6fd);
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
              ? 0.46
              : this.cfg.type === "embers"
                ? 0.52
                : 0.58;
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
        this.rainMat.opacity = 0.36 * fade;
        const pos = this.rainPos;
        for (let i = 0; i < this.count; i++) {
          const sp = this.speedMul[i];
          this.oy[i] -= 36 * sp * dt;
          this.ox[i] -= 3.2 * dt;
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
          pos[idx + 3] = x - 0.16;
          pos[idx + 4] = y - 1.55;
          pos[idx + 5] = z;
        }
        this.rainGeo.attributes.position.needsUpdate = true;
      } else {
        this.rainMesh.visible = false;
        this.ptMesh.visible = true;
        const baseOp =
          this.cfg.type === "dust" ? 0.32 : this.cfg.type === "snow" ? 0.72 : 0.76;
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
            this.oy[i] += 5.2 * sp * dt;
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
    SHADOW_MAT,
    mat,
    mk,
    Batch,
    FX,
    WeatherFX
  };
}
