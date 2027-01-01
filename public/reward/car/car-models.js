/**
 * Procedural Semi-Realistic 3D PBR Vehicle Models, wheel animation, and offscreen PNG sticker snapshot.
 * Features automotive clearcoat paint, reflective tinted glass, chrome grilles/exhausts,
 * multi-spoke alloy wheels, sloped windshields, HDR emissive lamps, and deep undercarriage contact AO.
 * Reusable across Garage, Circuit Race, and Rescue Mission modes.
 */

import { canvasTex } from "./catalog.js";

export function createCarFactory(THREE, kit) {
  const { GEO, SHADOW_MAT, mat, mk } = kit;
  let sharedBeamTex = null;

  function getHeadlightBeamTex() {
    if (sharedBeamTex) return sharedBeamTex;
    sharedBeamTex = canvasTex(
      32,
      128,
      (x, w, h) => {
        const g = x.createLinearGradient(0, 0, 0, h);
        g.addColorStop(0.0, "rgba(255, 245, 192, 0.0)");
        g.addColorStop(0.45, "rgba(255, 245, 192, 0.35)");
        g.addColorStop(0.92, "rgba(255, 248, 215, 0.85)");
        g.addColorStop(1.0, "rgba(255, 255, 240, 0.0)");
        x.fillStyle = g;
        x.fillRect(0, 0, w, h);
      },
      THREE
    );
    return sharedBeamTex;
  }

  function makeCar(cfg, { flames = false, shadow = true, headlights = false } = {}) {
    const style = cfg.body || "racer";
    const color = new THREE.Color(cfg.primaryColor || "#e53935").getHex();
    const accent = new THREE.Color(cfg.accentColor || "#ffd23f").getHex();
    const wheelStyle = cfg.wheelStyle || "standard";
    const accessory = cfg.accessory || "none";

    const g = new THREE.Group();
    const body = new THREE.Group();
    g.add(body);
    const cm = mat(color, "shiny");
    const am = mat(accent, "shiny");
    const glass = mat(0x132238, "glass");
    const dark = mat(0x1b1e24, "rubber");
    const chassis = mat(0x1e2430);
    const chrome = mat(0xdce3ec, "chrome");

    let wr = 0.52;
    let ww = 0.46;
    let wx = 1.12;
    let wz = 1.38;
    let zf = -2.1;
    let zb = 2.1;
    let yl = 0.7;
    let roofY = 1.56;

    if (style === "truck") {
      wr = 0.95;
      ww = 0.75;
      wx = 1.38;
      wz = 1.45;
      zf = -1.86;
      zb = 1.86;
      yl = 1.85;
      roofY = 2.86;
      // Heavy lifted undercarriage & shock struts
      mk("box", chassis, body, 1.5, 0.36, 3.15, 0, 1.15, 0);
      mk("box", cm, body, 2.26, 0.72, 3.74, 0, 1.76, 0);
      mk("box", am, body, 2.3, 0.16, 3.78, 0, 1.56, 0);
      // Tapered pickup cab with angled front windshield
      mk("box", glass, body, 1.84, 0.62, 1.44, 0, 2.42, 0.24);
      const ws = mk("box", glass, body, 1.82, 0.66, 0.14, 0, 2.42, -0.5);
      ws.rotation.x = -0.3;
      mk("box", cm, body, 1.94, 0.14, 1.52, 0, 2.78, 0.25);
      // Chrome bullbar, grille & twin chrome exhaust stacks
      mk("box", chrome, body, 2.38, 0.28, 0.32, 0, 1.44, -1.96);
      mk("box", dark, body, 1.45, 0.32, 0.1, 0, 1.82, -1.88);
      for (const sx of [-0.92, 0.92]) {
        mk("cyl", chrome, body, 0.08, 1.15, 0.08, sx, 2.32, 1.15);
      }
      // Wheel arch fender flares
      for (const sx of [-1.14, 1.14]) {
        mk("box", dark, body, 0.14, 0.22, 1.25, sx, 1.48, -1.42);
        mk("box", dark, body, 0.14, 0.22, 1.25, sx, 1.48, 1.42);
      }
    } else if (style === "buggy") {
      wr = 0.66;
      ww = 0.55;
      wx = 1.18;
      wz = 1.32;
      zf = -1.75;
      zb = 1.75;
      yl = 0.95;
      roofY = 2.42;
      mk("box", chassis, body, 1.65, 0.26, 3.25, 0, 0.62, 0);
      mk("box", cm, body, 1.96, 0.52, 3.5, 0, 0.92, 0);
      mk("box", am, body, 2.0, 0.14, 3.54, 0, 1.1, 0);
      const nose = mk("box", cm, body, 1.54, 0.38, 1.32, 0, 1.28, -1.04);
      nose.rotation.x = 0.14;
      mk("box", dark, body, 1.3, 0.7, 0.9, 0, 1.45, 0.55);
      // Chrome roll cage & roof LED lightbar
      for (const sx of [-0.78, 0.78]) {
        const a = mk("cyl", chrome, body, 0.08, 1.35, 0.08, sx, 1.75, -0.1);
        a.rotation.x = -0.45;
        mk("cyl", chrome, body, 0.08, 1.25, 0.08, sx, 1.75, 1.0);
      }
      const top = mk("cyl", chrome, body, 0.08, 1.6, 0.08, 0, 2.35, 0.55);
      top.rotation.z = Math.PI / 2;
      mk("box", mat(0xfff6c0, "glow"), body, 1.24, 0.14, 0.16, 0, 2.45, 0.24);
      mk("box", chrome, body, 1.85, 0.2, 0.22, 0, 0.85, -1.82);
    } else if (style === "firetruck") {
      wr = 0.62;
      ww = 0.52;
      wx = 1.18;
      wz = 1.62;
      zf = -2.38;
      zb = 2.48;
      yl = 0.96;
      roofY = 2.38;
      const white = mat(0xf8fafc, "shiny");
      mk("box", chassis, body, 1.95, 0.34, 4.7, 0, 0.62, 0.05);
      mk("box", chrome, body, 2.34, 0.34, 0.3, 0, 0.72, -2.34);
      // Cab, windshield & side mirrors
      mk("box", cm, body, 2.18, 1.48, 1.55, 0, 1.48, -1.55);
      mk("box", glass, body, 1.94, 0.62, 0.14, 0, 1.72, -2.31);
      mk("box", chrome, body, 1.48, 0.44, 0.1, 0, 1.08, -2.35);
      for (const sx of [-1.18, 1.18]) {
        mk("box", chrome, body, 0.14, 0.34, 0.12, sx, 1.64, -2.18);
      }
      // Long fire engine rear body + chrome shutter lockers & reflective stripe
      mk("box", cm, body, 2.24, 1.38, 3.15, 0, 1.44, 0.85);
      mk("box", white, body, 2.28, 0.2, 4.72, 0, 1.16, 0.06);
      for (const sx of [-1.14, 1.14]) {
        mk("box", chrome, body, 0.06, 0.68, 0.95, sx, 1.36, 0.15);
        mk("box", chrome, body, 0.06, 0.68, 0.95, sx, 1.36, 1.45);
      }
      // Roof ladder rack
      const ladder = new THREE.Group();
      ladder.position.set(0, 2.36, 0.65);
      ladder.rotation.x = 0.05;
      body.add(ladder);
      for (const sx of [-0.46, 0.46]) {
        mk("box", chrome, ladder, 0.12, 0.12, 3.3, sx, 0, 0);
      }
      for (let r = -1.35; r <= 1.35; r += 0.54) {
        mk("box", chrome, ladder, 0.92, 0.08, 0.08, 0, 0, r);
      }
      mk("box", mat(0xff1744, "glow"), body, 0.48, 0.24, 0.34, -0.52, 2.35, -1.62);
      mk("box", mat(0x2979ff, "glow"), body, 0.48, 0.24, 0.34, 0.52, 2.35, -1.62);
    } else if (style === "police") {
      wr = 0.54;
      ww = 0.46;
      wx = 1.14;
      wz = 1.42;
      zf = -2.18;
      zb = 2.18;
      yl = 0.72;
      roofY = 1.62;
      const white = mat(0xf8fafc, "shiny");
      mk("box", chassis, body, 2.16, 0.18, 4.34, 0, 0.4, 0);
      mk("box", cm, body, 2.12, 0.52, 4.28, 0, 0.68, 0);
      mk("box", white, body, 2.16, 0.46, 1.68, 0, 0.72, 0.15);
      const hood = mk("box", cm, body, 1.92, 0.26, 1.58, 0, 0.97, -1.2);
      hood.rotation.x = 0.09;
      mk("box", glass, body, 1.68, 0.52, 1.65, 0, 1.24, 0.28);
      const ws = mk("box", glass, body, 1.66, 0.56, 0.14, 0, 1.21, -0.56);
      ws.rotation.x = -0.45;
      mk("box", white, body, 1.58, 0.14, 1.38, 0, 1.54, 0.3);
      for (const sx of [-1.06, 1.06]) {
        mk("box", dark, body, 0.18, 0.12, 0.14, sx, 1.08, -0.52);
      }
      // Front push bullbar
      mk("box", dark, body, 1.25, 0.42, 0.22, 0, 0.74, -2.22);
      mk("box", chrome, body, 0.14, 0.56, 0.26, -0.55, 0.78, -2.22);
      mk("box", chrome, body, 0.14, 0.56, 0.26, 0.55, 0.78, -2.22);
      mk("box", dark, body, 1.18, 0.08, 0.34, 0, 1.64, 0.24);
      mk("box", mat(0xff1744, "glow"), body, 0.42, 0.2, 0.28, -0.34, 1.76, 0.24);
      mk("box", mat(0xffffff, "glow"), body, 0.26, 0.2, 0.28, 0, 1.76, 0.24);
      mk("box", mat(0x2979ff, "glow"), body, 0.42, 0.2, 0.28, 0.34, 1.76, 0.24);
    } else if (style === "ambulance") {
      wr = 0.58;
      ww = 0.48;
      wx = 1.16;
      wz = 1.48;
      zf = -2.22;
      zb = 2.24;
      yl = 0.85;
      roofY = 2.28;
      const white = mat(0xf8fafc, "shiny");
      const crossRed = mat(0xe53935, "glow");
      mk("box", chassis, body, 2.18, 0.2, 4.44, 0, 0.5, 0);
      mk("box", white, body, 2.16, 1.05, 1.6, 0, 1.12, -1.35);
      const ws = mk("box", glass, body, 1.9, 0.62, 0.14, 0, 1.56, -2.08);
      ws.rotation.x = -0.22;
      mk("box", chrome, body, 1.42, 0.34, 0.1, 0, 0.94, -2.18);
      mk("box", white, body, 2.24, 1.62, 2.85, 0, 1.44, 0.76);
      mk("box", cm, body, 2.28, 0.28, 4.38, 0, 0.96, 0.02);
      for (const sx of [-1.14, 1.14]) {
        mk("box", crossRed, body, 0.06, 0.72, 0.24, sx, 1.65, 0.75);
        mk("box", crossRed, body, 0.06, 0.24, 0.72, sx, 1.65, 0.75);
      }
      mk("box", crossRed, body, 0.78, 0.06, 0.26, 0, 2.27, 0.75);
      mk("box", crossRed, body, 0.26, 0.06, 0.78, 0, 2.27, 0.75);
      mk("box", mat(0xff1744, "glow"), body, 0.52, 0.2, 0.3, -0.42, 2.34, -0.62);
      mk("box", mat(0x2979ff, "glow"), body, 0.52, 0.2, 0.3, 0.42, 2.34, -0.62);
    } else if (style === "formula") {
      wr = 0.56;
      ww = 0.58;
      wx = 1.32;
      wz = 1.56;
      zf = -2.45;
      zb = 2.15;
      yl = 0.52;
      roofY = 1.28;
      // Wide low F1 front wing + carbon splitter
      mk("box", am, body, 2.58, 0.1, 0.62, 0, 0.36, -2.28);
      for (const sx of [-1.26, 1.26]) {
        mk("box", cm, body, 0.1, 0.34, 0.68, sx, 0.46, -2.28);
      }
      const nose = mk("box", cm, body, 0.72, 0.34, 2.32, 0, 0.54, -1.15);
      nose.rotation.x = 0.07;
      mk("box", cm, body, 1.68, 0.44, 2.15, 0, 0.58, 0.35);
      mk("box", am, body, 1.72, 0.1, 1.9, 0, 0.82, 0.35);
      // Carbon floor & diffuser
      mk("box", dark, body, 1.85, 0.08, 3.1, 0, 0.32, 0.35);
      mk("box", dark, body, 0.74, 0.3, 1.0, 0, 0.84, 0.15);
      mk("sph", mat(0xffd23f, "shiny"), body, 0.28, 0.28, 0.32, 0, 1.05, 0.2);
      mk("box", cm, body, 0.56, 0.46, 0.9, 0, 1.06, 0.85);
      for (const sx of [-0.95, 0.95]) {
        mk("box", dark, body, 0.1, 0.75, 0.55, sx, 1.02, 1.95);
      }
      mk("box", am, body, 2.18, 0.12, 0.52, 0, 1.38, 1.98);
      mk("box", cm, body, 2.18, 0.1, 0.34, 0, 1.18, 2.02);
    } else {
      // Street Sports Racer with sculpted aero nose, carbon splitter, side skirts, mirrors, diffuser & twin chrome exhausts
      mk("box", dark, body, 2.18, 0.14, 4.38, 0, 0.38, 0); // carbon splitter & side skirts
      mk("box", cm, body, 2.12, 0.48, 4.22, 0, 0.68, 0);
      // Sloped aero hood + recessed front intake grille
      const hood = mk("box", cm, body, 1.92, 0.28, 1.76, 0, 0.94, -1.14);
      hood.rotation.x = 0.14;
      mk("box", dark, body, 1.36, 0.22, 0.08, 0, 0.58, -2.12);
      // Aerodynamic greenhouse (sloped windshield + side windows + fastback rear glass)
      mk("box", glass, body, 1.62, 0.5, 1.42, 0, 1.2, 0.38);
      const ws = mk("box", glass, body, 1.58, 0.58, 0.12, 0, 1.18, -0.42);
      ws.rotation.x = -0.58;
      const rearGlass = mk("box", glass, body, 1.56, 0.56, 0.12, 0, 1.18, 1.18);
      rearGlass.rotation.x = 0.54;
      mk("box", cm, body, 1.5, 0.12, 1.18, 0, 1.49, 0.38);
      // Side mirrors
      for (const sx of [-1.06, 1.06]) {
        mk("box", cm, body, 0.2, 0.12, 0.16, sx, 1.06, -0.45);
      }
      // Racing center stripe & hood vent
      mk("box", am, body, 0.52, 0.04, 4.24, 0, 0.95, 0);
      mk("box", dark, body, 0.56, 0.16, 0.54, 0, 1.04, -0.86);
      // Street GT rear wing
      mk("box", dark, body, 0.12, 0.44, 0.22, -0.74, 1.16, 1.86);
      mk("box", dark, body, 0.12, 0.44, 0.22, 0.74, 1.16, 1.86);
      mk("box", am, body, 2.14, 0.1, 0.56, 0, 1.4, 1.92);
      for (const sx of [-1.08, 1.08]) {
        mk("box", dark, body, 0.06, 0.24, 0.6, sx, 1.4, 1.92);
      }
      // Rear diffuser + twin chrome exhaust tips
      mk("box", dark, body, 1.65, 0.22, 0.18, 0, 0.46, 2.14);
      for (const sx of [-0.52, 0.52]) {
        const pipe = mk("cyl", chrome, body, 0.1, 0.26, 0.1, sx, 0.46, 2.18);
        pipe.rotation.x = Math.PI / 2;
      }
    }

    if (flames) {
      const fm = mat(0xffd23f, "glow");
      const fo = mat(0xff5500, "glow");
      const fy =
        style === "truck"
          ? 1.75
          : style === "firetruck" || style === "ambulance"
            ? 1.12
            : style === "buggy"
              ? 0.92
              : style === "formula"
                ? 0.58
                : 0.68;
      const fx =
        style === "truck" || style === "firetruck" || style === "ambulance"
          ? 1.15
          : style === "formula"
            ? 0.88
            : style === "buggy"
              ? 0.99
              : 1.07;
      for (const sx of [-1, 1]) {
        for (let i = 0; i < 3; i++) {
          const f = mk("coneLo", i % 2 ? fo : fm, body, 0.04, 1.3 - i * 0.2, 0.24, sx * fx, fy, -1.1 + i * 0.5);
          f.rotation.x = Math.PI / 2;
        }
      }
    }

    // Roof accessories
    if (accessory === "spoiler") {
      mk("box", dark, body, 0.14, 0.55, 0.2, -0.75, roofY + 0.15, 1.55);
      mk("box", dark, body, 0.14, 0.55, 0.2, 0.75, roofY + 0.15, 1.55);
      mk("box", am, body, 2.35, 0.14, 0.65, 0, roofY + 0.45, 1.6);
    } else if (accessory === "dino-horns") {
      const horn = mat(0xfff8e1, "shiny");
      for (const sx of [-0.45, 0.45]) {
        const h = mk("cone", horn, body, 0.18, 0.85, 0.18, sx, roofY + 0.35, 0.2);
        h.rotation.x = -0.45;
        h.rotation.z = -sx * 0.35;
      }
    } else if (accessory === "siren") {
      mk("box", dark, body, 0.95, 0.12, 0.35, 0, roofY + 0.06, 0.35);
      mk("box", mat(0xff1744, "glow"), body, 0.38, 0.22, 0.3, -0.24, roofY + 0.2, 0.35);
      mk("box", mat(0x2979ff, "glow"), body, 0.38, 0.22, 0.3, 0.24, roofY + 0.2, 0.35);
    } else if (accessory === "rocket") {
      const rBody = mk("cyl", chrome, body, 0.24, 1.35, 0.24, 0, roofY + 0.25, 0.55);
      rBody.rotation.x = Math.PI / 2;
      const rNose = mk("cone", mat(0xe53935, "shiny"), body, 0.25, 0.45, 0.25, 0, roofY + 0.25, -0.32);
      rNose.rotation.x = -Math.PI / 2;
      const rFlame = mk("cone", mat(0xff9100, "glow"), body, 0.18, 0.5, 0.18, 0, roofY + 0.25, 1.42);
      rFlame.rotation.x = Math.PI / 2;
    } else if (accessory === "star-crest") {
      mk("cyl", mat(0xffd23f, "chrome"), body, 0.1, 0.35, 0.1, 0, roofY + 0.15, 0.35);
      const star = mk("oct", mat(0xffd23f, "glow"), body, 0.38, 0.38, 0.18, 0, roofY + 0.52, 0.35);
      star.rotation.z = Math.PI / 4;
    }

    // HDR Emissive Headlights & Tail Lights (triggers dramatic street bloom!)
    const hl = mat(0xfff6cc, "glow");
    const tl = mat(0xff1f2d, "glow");
    for (const sx of [-0.66, 0.66]) {
      mk("box", hl, body, 0.46, 0.16, 0.08, sx, yl, zf - 0.02);
      mk("box", tl, body, 0.48, 0.16, 0.08, sx, yl, zb + 0.02);
    }
    // Modern LED rear lightbar strip on sports/police cars
    if (style === "racer" || style === "police") {
      mk("box", tl, body, 1.64, 0.07, 0.06, 0, yl, zb + 0.03);
    }

    let headlightMat = null;
    const headlightBeams = [];
    if (headlights) {
      headlightMat = new THREE.MeshBasicMaterial({
        color: 0xfff5c0,
        map: getHeadlightBeamTex(),
        transparent: true,
        opacity: 0,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.FrontSide
      });
      for (const sx of [-0.68, 0.68]) {
        const beam = new THREE.Mesh(GEO.cone, headlightMat);
        beam.scale.set(1.75, 12.0, 0.88);
        beam.position.set(sx, Math.max(0.42, yl - 0.12), zf - 5.8);
        beam.rotation.x = Math.PI / 2;
        beam.visible = false;
        beam.castShadow = false;
        beam.receiveShadow = false;
        body.add(beam);
        headlightBeams.push(beam);
      }
    }

    if (wheelStyle === "monster") {
      wr *= 1.22;
      ww *= 1.2;
    }
    const hubColor = wheelStyle === "gold" ? 0xf5c84c : wheelStyle === "sport" ? 0x38f2ff : 0xdbe2ea;
    const wheels = [];
    const tire = mat(0x14161a, "rubber");
    const hub = mat(hubColor, "chrome");
    const spk = mat(wheelStyle === "gold" ? 0xc28a1a : 0x6b7280, "chrome");
    const caliper = mat(0xe11d48, "shiny");
    for (const [x, z] of [
      [-wx, -wz],
      [wx, -wz],
      [-wx, wz],
      [wx, wz]
    ]) {
      const piv = new THREE.Group();
      piv.position.set(x, wr, z);
      g.add(piv);
      mk("cyl", tire, piv, wr, ww, wr).rotation.z = Math.PI / 2;
      mk("cyl", hub, piv, wr * 0.6, ww * 1.04, wr * 0.6).rotation.z = Math.PI / 2;
      // Cross-spoke alloy wheel detail + center cap
      mk("box", spk, piv, ww * 1.08, wr * 0.96, 0.13);
      mk("box", spk, piv, ww * 1.08, 0.13, wr * 0.96);
      mk("cyl", caliper, piv, wr * 0.24, ww * 1.1, wr * 0.24).rotation.z = Math.PI / 2;
      wheels.push(piv);
    }

    if (shadow) {
      const sh = new THREE.Mesh(GEO.plane, SHADOW_MAT);
      sh.rotation.x = -Math.PI / 2;
      sh.scale.set(style === "truck" ? 4.3 : 3.4, 5.9, 1);
      sh.position.y = 0.04;
      sh.castShadow = false;
      sh.receiveShadow = false;
      g.add(sh);
    }
    g.userData = { wheels, body, wr, headlightMat, headlightBeams };
    return g;
  }

  function spinWheels(car, dist) {
    const u = car.userData;
    for (const w of u.wheels) w.rotation.x -= dist / u.wr;
  }

  function captureCarSnapshot(carConfig) {
    const snapRenderer = new THREE.WebGLRenderer({
      alpha: true,
      antialias: true,
      preserveDrawingBuffer: true
    });
    snapRenderer.outputColorSpace = THREE.SRGBColorSpace;
    snapRenderer.toneMapping = THREE.ACESFilmicToneMapping;
    snapRenderer.toneMappingExposure = 1.12;
    snapRenderer.setSize(320, 240);
    snapRenderer.setClearColor(0x000000, 0);

    const snapScene = new THREE.Scene();
    // Lightweight studio PMREM so clearcoat car sticker gleams cleanly
    const pmrem = new THREE.PMREMGenerator(snapRenderer);
    const envScene = new THREE.Scene();
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(20, 12, 8),
      new THREE.MeshBasicMaterial({ color: 0x26324d, side: THREE.BackSide })
    );
    envScene.add(dome);
    const softbox = new THREE.Mesh(
      new THREE.PlaneGeometry(16, 8),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(3.2, 3.1, 2.9), side: THREE.DoubleSide })
    );
    softbox.position.set(0, 10, 4);
    softbox.rotation.x = Math.PI / 2;
    envScene.add(softbox);
    const envRT = pmrem.fromScene(envScene, 0.04);
    snapScene.environment = envRT.texture;
    snapScene.environmentIntensity = 1.25;

    snapScene.add(new THREE.HemisphereLight(0xfff8ef, 0x334155, 1.15));
    const dir = new THREE.DirectionalLight(0xffffff, 1.35);
    dir.position.set(6, 10, 8);
    snapScene.add(dir);
    const rim = new THREE.DirectionalLight(0x93c5fd, 0.65);
    rim.position.set(-7, 5, -6);
    snapScene.add(rim);

    const car = makeCar(carConfig, { flames: false, shadow: false });
    car.rotation.y = 0.65;
    snapScene.add(car);

    const snapCam = new THREE.PerspectiveCamera(40, 320 / 240, 0.1, 100);
    snapCam.position.set(0, 2.4, 6.8);
    snapCam.lookAt(0, 0.9, 0);

    snapRenderer.render(snapScene, snapCam);
    const dataUrl = snapRenderer.domElement.toDataURL("image/png");
    dome.geometry.dispose();
    dome.material.dispose();
    softbox.geometry.dispose();
    softbox.material.dispose();
    envRT.dispose();
    pmrem.dispose();
    snapRenderer.dispose();
    return dataUrl;
  }

  return { makeCar, spinWheels, captureCarSnapshot };
}
