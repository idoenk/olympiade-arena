/**
 * Procedural 3D vehicle models, wheel animation, and offscreen PNG sticker snapshot.
 * Reusable across Garage, Circuit Race, and future Three.js car game modes.
 */

export function createCarFactory(THREE, kit) {
  const { GEO, SHADOW_MAT, mat, mk } = kit;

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
    const glass = mat(0x1b2a4a, "shiny");
    const dark = mat(0x222428);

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
      mk("box", dark, body, 1.5, 0.35, 3.1, 0, 1.15, 0);
      mk("box", cm, body, 2.25, 0.75, 3.7, 0, 1.75, 0);
      mk("box", am, body, 2.28, 0.16, 3.74, 0, 1.55, 0);
      mk("box", glass, body, 1.85, 0.62, 1.4, 0, 2.42, 0.25);
      mk("box", cm, body, 1.95, 0.14, 1.5, 0, 2.78, 0.25);
      mk("box", mat(0xc8c8c8, "shiny"), body, 2.35, 0.3, 0.3, 0, 1.45, -1.95);
    } else if (style === "buggy") {
      wr = 0.66;
      ww = 0.55;
      wx = 1.18;
      wz = 1.32;
      zf = -1.75;
      zb = 1.75;
      yl = 0.95;
      roofY = 2.42;
      mk("box", cm, body, 1.95, 0.55, 3.5, 0, 0.92, 0);
      mk("box", am, body, 1.98, 0.14, 3.54, 0, 1.1, 0);
      mk("box", cm, body, 1.55, 0.42, 1.25, 0, 1.3, -1.0);
      mk("box", dark, body, 1.3, 0.7, 0.9, 0, 1.45, 0.55);
      const cage = mat(0xe0e0e0, "shiny");
      for (const sx of [-0.78, 0.78]) {
        const a = mk("cyl", cage, body, 0.08, 1.35, 0.08, sx, 1.75, -0.1);
        a.rotation.x = -0.45;
        mk("cyl", cage, body, 0.08, 1.25, 0.08, sx, 1.75, 1.0);
      }
      const top = mk("cyl", cage, body, 0.08, 1.6, 0.08, 0, 2.35, 0.55);
      top.rotation.z = Math.PI / 2;
    } else if (style === "firetruck") {
      wr = 0.62;
      ww = 0.52;
      wx = 1.18;
      wz = 1.62;
      zf = -2.38;
      zb = 2.48;
      yl = 0.96;
      roofY = 2.38;
      const chrome = mat(0xe2e8f0, "shiny");
      const white = mat(0xf8fafc, "shiny");
      // Chassis & chrome front bumper
      mk("box", dark, body, 1.95, 0.34, 4.7, 0, 0.62, 0.05);
      mk("box", chrome, body, 2.32, 0.32, 0.28, 0, 0.72, -2.32);
      // Cab & windshield
      mk("box", cm, body, 2.18, 1.48, 1.55, 0, 1.48, -1.55);
      mk("box", glass, body, 1.92, 0.62, 0.12, 0, 1.72, -2.31);
      mk("box", chrome, body, 1.45, 0.42, 0.08, 0, 1.08, -2.34);
      // Long fire engine rear body + side compartments & stripe
      mk("box", cm, body, 2.24, 1.38, 3.15, 0, 1.44, 0.85);
      mk("box", white, body, 2.28, 0.2, 4.72, 0, 1.16, 0.06);
      for (const sx of [-1.14, 1.14]) {
        mk("box", chrome, body, 0.06, 0.68, 0.95, sx, 1.36, 0.15);
        mk("box", chrome, body, 0.06, 0.68, 0.95, sx, 1.36, 1.45);
      }
      // Roof ladder rack (rails + rungs)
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
      // Emergency roof beacons on cab
      mk("box", mat(0xff1744, "glow"), body, 0.46, 0.24, 0.34, -0.52, 2.34, -1.62);
      mk("box", mat(0x2979ff, "glow"), body, 0.46, 0.24, 0.34, 0.52, 2.34, -1.62);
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
      // Sleek cruiser body with white side doors & roof
      mk("box", cm, body, 2.12, 0.56, 4.28, 0, 0.68, 0);
      mk("box", white, body, 2.16, 0.46, 1.68, 0, 0.72, 0.15);
      const hood = mk("box", cm, body, 1.92, 0.26, 1.55, 0, 0.98, -1.2);
      hood.rotation.x = 0.08;
      mk("box", glass, body, 1.68, 0.54, 1.72, 0, 1.24, 0.28);
      mk("box", white, body, 1.58, 0.14, 1.38, 0, 1.54, 0.3);
      // Front push bullbar
      mk("box", dark, body, 1.25, 0.42, 0.22, 0, 0.74, -2.22);
      mk("box", dark, body, 0.14, 0.56, 0.26, -0.55, 0.78, -2.22);
      mk("box", dark, body, 0.14, 0.56, 0.26, 0.55, 0.78, -2.22);
      // Police red-white-blue roof lightbar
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
      // Van chassis, cab & high patient box
      mk("box", white, body, 2.16, 1.05, 1.6, 0, 1.12, -1.35);
      mk("box", glass, body, 1.9, 0.58, 0.14, 0, 1.56, -2.08);
      mk("box", white, body, 2.24, 1.62, 2.85, 0, 1.44, 0.76);
      // Custom color accent stripe around ambulance
      mk("box", cm, body, 2.28, 0.28, 4.38, 0, 0.96, 0.02);
      // Red cross emblem on both sides and roof
      for (const sx of [-1.14, 1.14]) {
        mk("box", crossRed, body, 0.06, 0.72, 0.24, sx, 1.65, 0.75);
        mk("box", crossRed, body, 0.06, 0.24, 0.72, sx, 1.65, 0.75);
      }
      mk("box", crossRed, body, 0.78, 0.06, 0.26, 0, 2.27, 0.75);
      mk("box", crossRed, body, 0.26, 0.06, 0.78, 0, 2.27, 0.75);
      // Front roof emergency lightbar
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
      // Wide low F1 front wing
      mk("box", am, body, 2.55, 0.1, 0.62, 0, 0.36, -2.28);
      for (const sx of [-1.25, 1.25]) {
        mk("box", cm, body, 0.1, 0.32, 0.68, sx, 0.46, -2.28);
      }
      // Tapered nose & central monocoque + sidepods
      mk("box", cm, body, 0.72, 0.38, 2.3, 0, 0.56, -1.15);
      mk("box", cm, body, 1.65, 0.44, 2.15, 0, 0.58, 0.35);
      mk("box", am, body, 1.7, 0.1, 1.9, 0, 0.82, 0.35);
      // Open cockpit, driver helmet & safety halo
      mk("box", dark, body, 0.74, 0.3, 1.0, 0, 0.84, 0.15);
      mk("sph", mat(0xffd23f, "shiny"), body, 0.28, 0.28, 0.32, 0, 1.05, 0.2);
      mk("box", cm, body, 0.56, 0.46, 0.9, 0, 1.06, 0.85);
      // Tall F1 rear wing
      for (const sx of [-0.95, 0.95]) {
        mk("box", dark, body, 0.1, 0.75, 0.55, sx, 1.02, 1.95);
      }
      mk("box", am, body, 2.15, 0.12, 0.52, 0, 1.38, 1.98);
      mk("box", cm, body, 2.15, 0.1, 0.34, 0, 1.18, 2.02);
    } else {
      mk("box", cm, body, 2.1, 0.55, 4.2, 0, 0.68, 0);
      const hood = mk("box", cm, body, 1.9, 0.3, 1.7, 0, 0.98, -1.1);
      hood.rotation.x = 0.1;
      mk("box", glass, body, 1.62, 0.52, 1.55, 0, 1.2, 0.4);
      mk("box", cm, body, 1.5, 0.12, 1.25, 0, 1.5, 0.45);
      mk("box", am, body, 0.55, 0.04, 4.24, 0, 0.97, 0);
      mk("box", dark, body, 0.14, 0.42, 0.22, -0.72, 1.15, 1.85);
      mk("box", dark, body, 0.14, 0.42, 0.22, 0.72, 1.15, 1.85);
      mk("box", am, body, 2.1, 0.1, 0.55, 0, 1.38, 1.9);
      mk("box", dark, body, 0.5, 0.3, 0.6, 0, 1.12, -0.7);
    }

    if (flames) {
      const fm = mat(0xffd23f, "shiny");
      const fo = mat(0xff4d00, "shiny");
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
              : 1.06;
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
      const rBody = mk("cyl", mat(0xeceff1, "shiny"), body, 0.24, 1.35, 0.24, 0, roofY + 0.25, 0.55);
      rBody.rotation.x = Math.PI / 2;
      const rNose = mk("cone", mat(0xe53935, "shiny"), body, 0.25, 0.45, 0.25, 0, roofY + 0.25, -0.32);
      rNose.rotation.x = -Math.PI / 2;
      const rFlame = mk("cone", mat(0xff9100, "glow"), body, 0.18, 0.5, 0.18, 0, roofY + 0.25, 1.42);
      rFlame.rotation.x = Math.PI / 2;
    } else if (accessory === "star-crest") {
      mk("cyl", mat(0xffd23f, "shiny"), body, 0.1, 0.35, 0.1, 0, roofY + 0.15, 0.35);
      const star = mk("oct", mat(0xffd23f, "glow"), body, 0.38, 0.38, 0.18, 0, roofY + 0.52, 0.35);
      star.rotation.z = Math.PI / 4;
    }

    const hl = mat(0xfff6a0, "glow");
    const tl = mat(0xff2a2a, "glow");
    for (const sx of [-0.65, 0.65]) {
      mk("box", hl, body, 0.42, 0.18, 0.06, sx, yl, zf - 0.01);
      mk("box", tl, body, 0.42, 0.16, 0.06, sx, yl, zb + 0.01);
    }

    let headlightMat = null;
    const headlightBeams = [];
    if (headlights) {
      headlightMat = new THREE.MeshBasicMaterial({
        color: 0xfff8c4,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide
      });
      for (const sx of [-0.68, 0.68]) {
        const beam = new THREE.Mesh(GEO.cone, headlightMat);
        beam.scale.set(1.55, 10.5, 0.82);
        beam.position.set(sx, Math.max(0.42, yl - 0.12), zf - 5.2);
        beam.rotation.x = Math.PI / 2;
        beam.visible = false;
        body.add(beam);
        headlightBeams.push(beam);
      }
    }

    if (wheelStyle === "monster") {
      wr *= 1.22;
      ww *= 1.2;
    }
    const hubColor = wheelStyle === "gold" ? 0xffd23f : wheelStyle === "sport" ? 0x38f2ff : 0xd5d5d5;
    const wheels = [];
    const tire = mat(0x16171a);
    const hub = mat(hubColor, "shiny");
    const spk = mat(wheelStyle === "gold" ? 0xb45309 : 0x8a8a8a);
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
      mk("cyl", hub, piv, wr * 0.58, ww * 1.05, wr * 0.58).rotation.z = Math.PI / 2;
      mk("box", spk, piv, ww * 1.1, wr * 0.95, 0.14);
      wheels.push(piv);
    }

    if (shadow) {
      const sh = new THREE.Mesh(GEO.plane, SHADOW_MAT);
      sh.rotation.x = -Math.PI / 2;
      sh.scale.set(style === "truck" ? 4 : 3.2, 5.6, 1);
      sh.position.y = 0.05;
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
    snapRenderer.setSize(320, 240);
    snapRenderer.setClearColor(0x000000, 0);

    const snapScene = new THREE.Scene();
    snapScene.add(new THREE.HemisphereLight(0xffffff, 0x444466, 1.15));
    const dir = new THREE.DirectionalLight(0xffffff, 0.9);
    dir.position.set(6, 10, 8);
    snapScene.add(dir);

    const car = makeCar(carConfig, { flames: false, shadow: false });
    car.rotation.y = 0.65;
    snapScene.add(car);

    const snapCam = new THREE.PerspectiveCamera(40, 320 / 240, 0.1, 100);
    snapCam.position.set(0, 2.4, 6.8);
    snapCam.lookAt(0, 0.9, 0);

    snapRenderer.render(snapScene, snapCam);
    const dataUrl = snapRenderer.domElement.toDataURL("image/png");
    snapRenderer.dispose();
    return dataUrl;
  }

  return { makeCar, spinWheels, captureCarSnapshot };
}
