/**
 * Procedural 3D props, pickups, jump ramps, and road obstacles for Circuit Race.
 */

import { canvasTex } from "../car/catalog.js";

export function createRaceProps(THREE, kit, carFactory) {
  const { GEO, mat, mk } = kit;
  const { makeCar } = carFactory;

  const BAKSO_SIGN_TEX = canvasTex(
    128,
    48,
    (x, w, h) => {
      x.fillStyle = "#ffd23f";
      x.fillRect(0, 0, w, h);
      x.strokeStyle = "#1d1546";
      x.lineWidth = 5;
      x.strokeRect(3, 3, w - 6, h - 6);
      x.fillStyle = "#d32f2f";
      x.font = "900 28px sans-serif";
      x.textAlign = "center";
      x.textBaseline = "middle";
      x.fillText("BAKSO", w / 2, h / 2 + 2);
    },
    THREE
  );

  const baksoSignMat = new THREE.MeshBasicMaterial({
    map: BAKSO_SIGN_TEX,
    side: THREE.DoubleSide
  });

  function makeNitroBottle() {
    const g = new THREE.Group();
    const pad = mk("cyl", mat(0x00e5ff, "glow"), g, 1.45, 0.08, 1.45, 0, 0.06, 0);
    pad.material.transparent = true;
    const bottle = new THREE.Group();
    bottle.position.set(0, 1.35, 0);
    bottle.rotation.z = -0.32;
    g.add(bottle);
    mk("cyl", mat(0x00e5ff, "shiny"), bottle, 0.42, 1.25, 0.42, 0, 0, 0);
    mk("cyl", mat(0x1d1546, "shiny"), bottle, 0.44, 0.42, 0.44, 0, 0, 0);
    mk("cyl", mat(0xffd23f, "shiny"), bottle, 0.22, 0.32, 0.22, 0, 0.74, 0);
    mk("cone", mat(0xff9100, "glow"), bottle, 0.24, 0.46, 0.24, 0, 1.08, 0);
    g.userData = { bottle };
    return g;
  }

  function makeCoinMesh() {
    const g = new THREE.Group();
    const coin = mk("cyl", mat(0xffd23f, "shiny"), g, 0.82, 0.22, 0.82, 0, 1.15, 0);
    coin.rotation.x = Math.PI / 2;
    mk("cyl", mat(0xff9100, "glow"), g, 0.48, 0.25, 0.48, 0, 1.15, 0).rotation.x = Math.PI / 2;
    return g;
  }

  function makeRamp() {
    const g = new THREE.Group();
    const deck = mk("box", mat(0xff9100, "shiny"), g, 3.8, 0.28, 5.2, 0, 0.72, 0);
    deck.rotation.x = 0.26;
    const stripe = mk("box", mat(0xffd23f, "glow"), g, 2.4, 0.31, 4.6, 0, 0.74, 0);
    stripe.rotation.x = 0.26;
    for (const sx of [-1.85, 1.85]) {
      const rail = mk("box", mat(0x1d1546, "shiny"), g, 0.22, 0.42, 5.2, sx, 0.82, 0);
      rail.rotation.x = 0.26;
      mk("cyl", mat(0x1d1546, "shiny"), g, 0.18, 1.35, 0.18, sx, 0.68, -2.2);
    }
    return g;
  }

  function makeDinoObstacle(variant = 0) {
    const g = new THREE.Group();
    const root = new THREE.Group();
    g.add(root);
    const bodyCol = variant % 2 === 0 ? 0x3fa34d : 0xe65100;
    const bellyCol = variant % 2 === 0 ? 0xc8e86b : 0xffcc80;
    const m = mat(bodyCol, "flat");
    const bm = mat(bellyCol, "flat");
    const horn = mat(0xfff8e1, "flat");

    if (variant % 2 === 0) {
      // Cute T-Rex obstacle
      mk("sph", m, root, 0.95, 0.95, 1.35, 0, 1.95, 0.15).rotation.x = -0.2;
      mk("sph", bm, root, 0.72, 0.72, 1.05, 0, 1.75, -0.15);
      const head = new THREE.Group();
      head.position.set(0, 2.85, -1.05);
      root.add(head);
      mk("box", m, head, 0.95, 0.72, 1.25, 0, 0.18, -0.35);
      mk("box", bm, head, 0.82, 0.26, 1.1, 0, -0.22, -0.42);
      for (const sx of [-0.46, 0.46]) {
        mk("sph", mat(0xffffff), head, 0.18, 0.2, 0.18, sx, 0.38, -0.45);
        mk("sph", mat(0x111111), head, 0.09, 0.11, 0.09, sx * 1.06, 0.39, -0.54);
      }
      const legs = [];
      for (const sx of [-0.55, 0.55]) {
        const hip = new THREE.Group();
        hip.position.set(sx, 1.65, 0.25);
        root.add(hip);
        mk("box", m, hip, 0.34, 1.45, 0.38, 0, -0.75, 0);
        mk("box", bm, hip, 0.48, 0.22, 0.68, 0, -1.52, -0.15);
        legs.push(hip);
      }
      mk("cone", m, root, 0.52, 2.2, 0.52, 0, 1.95, 1.85).rotation.x = Math.PI / 2;
      g.userData = { root, legs, head };
    } else {
      // Cute Triceratops obstacle
      mk("sph", m, root, 1.05, 0.9, 1.5, 0, 1.45, 0.1);
      const legs = [];
      for (const [lx, lz] of [
        [-0.62, -0.75],
        [0.62, -0.75],
        [-0.62, 0.8],
        [0.62, 0.8]
      ]) {
        const hip = new THREE.Group();
        hip.position.set(lx, 1.15, lz);
        root.add(hip);
        mk("cylLo", m, hip, 0.26, 1.15, 0.26, 0, -0.55, 0);
        legs.push(hip);
      }
      const head = new THREE.Group();
      head.position.set(0, 1.55, -1.35);
      root.add(head);
      mk("cyl", bm, head, 1.05, 0.18, 1.05, 0, 0.35, 0.15).rotation.x = Math.PI / 2 - 0.35;
      mk("sph", m, head, 0.58, 0.52, 0.8, 0, 0, -0.4);
      for (const sx of [-0.28, 0.28]) {
        mk("cone", horn, head, 0.1, 0.9, 0.1, sx, 0.55, -0.75).rotation.x = -1.15;
      }
      mk("cone", horn, head, 0.09, 0.35, 0.09, 0, 0.1, -1.15).rotation.x = -1.35;
      g.userData = { root, legs, head };
    }
    return g;
  }

  function makeBaksoCart() {
    const g = new THREE.Group();
    const blue = mat(0x1e88e5, "shiny");
    const wood = mat(0x8d5a2b);
    const glass = mat(0xe0f7fa, "shiny");
    const steel = mat(0xcfd8dc, "shiny");
    const dark = mat(0x263238);

    // Cart body & wheels
    mk("box", blue, g, 2.2, 1.05, 1.55, 0, 0.95, 0);
    mk("box", wood, g, 2.28, 0.14, 1.62, 0, 1.5, 0);
    for (const sx of [-1.18, 1.18]) {
      mk("cyl", dark, g, 0.46, 0.16, 0.46, sx, 0.46, 0).rotation.z = Math.PI / 2;
    }
    // Glass display with bakso balls + soup pot
    mk("box", glass, g, 1.05, 0.68, 1.1, -0.42, 1.9, 0);
    for (const [bx, by] of [
      [-0.6, 1.75],
      [-0.25, 1.75],
      [-0.42, 2.02]
    ]) {
      mk("sphLo", mat(0xf5f5f5), g, 0.16, 0.16, 0.16, bx, by, 0);
    }
    mk("cyl", steel, g, 0.42, 0.48, 0.42, 0.55, 1.8, 0);
    mk("cyl", mat(0x90a4ae, "shiny"), g, 0.45, 0.08, 0.45, 0.55, 2.06, 0);
    // Umbrella canopy
    mk("cyl", wood, g, 0.07, 1.8, 0.07, 0, 2.4, 0);
    mk("cone", mat(0xff5252, "shiny"), g, 1.55, 0.65, 1.55, 0, 3.35, 0);
    // Front & back BAKSO sign
    const sign = new THREE.Mesh(GEO.plane, baksoSignMat);
    sign.scale.set(1.7, 0.62, 1);
    sign.position.set(0, 0.95, 0.8);
    g.add(sign);
    const signBack = sign.clone();
    signBack.position.z = -0.8;
    g.add(signBack);
    return g;
  }

  function makeConeCluster() {
    const g = new THREE.Group();
    const orange = mat(0xff6d00, "shiny");
    const white = mat(0xffffff, "shiny");
    for (const dx of [-0.75, 0.75]) {
      mk("box", orange, g, 0.95, 0.12, 0.95, dx, 0.06, 0);
      mk("cone", orange, g, 0.38, 1.25, 0.38, dx, 0.7, 0);
      mk("cyl", white, g, 0.26, 0.24, 0.26, dx, 0.72, 0);
    }
    return g;
  }

  function makeBarrier() {
    const g = new THREE.Group();
    const red = mat(0xe53935, "shiny");
    const white = mat(0xffffff, "shiny");
    const dark = mat(0x263238);
    for (const sx of [-1.1, 1.1]) {
      mk("box", dark, g, 0.22, 1.25, 0.55, sx, 0.62, 0);
    }
    mk("box", red, g, 2.8, 0.48, 0.22, 0, 1.05, 0);
    for (const bx of [-0.8, 0, 0.8]) {
      mk("box", white, g, 0.38, 0.5, 0.24, bx, 1.05, 0);
    }
    return g;
  }

  function makeAccidentScene() {
    const g = new THREE.Group();
    const carA = makeCar(
      { body: "racer", primaryColor: "#e53935", accentColor: "#ffffff", wheelStyle: "standard", accessory: "none" },
      { flames: false, shadow: true }
    );
    carA.scale.setScalar(0.78);
    carA.position.set(-0.65, 0, 0.45);
    carA.rotation.set(0, 0.52, 0.1);
    g.add(carA);

    const carB = makeCar(
      { body: "buggy", primaryColor: "#ffc107", accentColor: "#1d1546", wheelStyle: "standard", accessory: "none" },
      { flames: false, shadow: true }
    );
    carB.scale.setScalar(0.78);
    carB.position.set(0.75, 0, -0.55);
    carB.rotation.set(0, -0.68, -0.08);
    g.add(carB);

    const orange = mat(0xff6d00, "shiny");
    for (const [cx, cz] of [
      [-1.5, 1.9],
      [1.4, -1.9]
    ]) {
      mk("cone", orange, g, 0.32, 0.95, 0.32, cx, 0.48, cz);
    }
    const beacon = mk("oct", mat(0xff9100, "glow"), g, 0.42, 0.42, 0.42, 0, 2.35, 0);
    g.userData = { beacon };
    return g;
  }

  function makeContainerTruck(variant = 0) {
    const g = new THREE.Group();
    const containerPalette = [0xd32f2f, 0x1565c0, 0x2e7d32, 0xef6c00];
    const cabPalette = [0xf8fafc, 0xffc107, 0x37474f, 0x1e88e5];
    const boxCol = mat(containerPalette[variant % containerPalette.length], "shiny");
    const ribCol = mat(
      new THREE.Color(containerPalette[variant % containerPalette.length]).multiplyScalar(0.75).getHex()
    );
    const cabCol = mat(cabPalette[variant % cabPalette.length], "shiny");
    const dark = mat(0x1f242c);
    const chrome = mat(0xdce3ea, "shiny");
    const glass = mat(0x1b2a4a, "shiny");

    // Flatbed trailer chassis
    mk("box", dark, g, 2.32, 0.32, 8.6, 0, 0.72, 0.3);
    // Long corrugated shipping container box
    mk("box", boxCol, g, 2.42, 2.36, 6.2, 0, 2.06, 1.35);
    for (let z = -1.45; z <= 4.15; z += 0.7) {
      mk("box", ribCol, g, 2.48, 2.15, 0.14, 0, 2.06, z);
    }
    // Rear container doors & tail lights
    mk("box", dark, g, 0.08, 2.24, 0.08, 0, 2.06, 4.46);
    for (const sx of [-0.9, 0.9]) {
      mk("box", mat(0xff2a2a, "glow"), g, 0.36, 0.18, 0.08, sx, 0.76, 4.62);
    }
    // Front tractor cab
    mk("box", cabCol, g, 2.28, 2.05, 2.1, 0, 1.78, -3.15);
    mk("box", glass, g, 1.98, 0.76, 0.12, 0, 2.18, -4.19);
    mk("box", chrome, g, 1.5, 0.56, 0.1, 0, 1.24, -4.22);
    mk("box", chrome, g, 2.36, 0.32, 0.24, 0, 0.72, -4.24);
    for (const sx of [-0.82, 0.82]) {
      mk("box", mat(0xfff6a0, "glow"), g, 0.36, 0.2, 0.08, sx, 1.18, -4.22);
      mk("cyl", chrome, g, 0.08, 1.65, 0.08, sx * 1.32, 2.25, -2.02);
    }
    // 6 heavy truck wheels
    for (const wz of [-3.3, 1.8, 3.25]) {
      for (const sx of [-1.22, 1.22]) {
        mk("cyl", dark, g, 0.58, 0.44, 0.58, sx, 0.58, wz).rotation.z = Math.PI / 2;
        mk("cyl", chrome, g, 0.28, 0.46, 0.28, sx, 0.58, wz).rotation.z = Math.PI / 2;
      }
    }
    // Amber hazard beacon on cab roof
    const beacon = mk("oct", mat(0xffab00, "glow"), g, 0.38, 0.38, 0.38, 0, 3.08, -3.1);
    g.userData = { beacon };
    return g;
  }

  function dispose() {
    BAKSO_SIGN_TEX.dispose();
    baksoSignMat.dispose();
  }

  return {
    makeNitroBottle,
    makeCoinMesh,
    makeRamp,
    makeDinoObstacle,
    makeBaksoCart,
    makeConeCluster,
    makeBarrier,
    makeAccidentScene,
    makeContainerTruck,
    dispose
  };
}
