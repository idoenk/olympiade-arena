/**
 * Procedural 3D city avenue, Fire Station with animated roll-up door,
 * batched roadside scenery, and 3 burning TKP building variants (House, Shop, Tower)
 * with animated 3D fire hotspots.
 */

import { rand, clamp, seededRng, canvasTex } from "../car/catalog.js";
import { FIREFIGHTER_CFG, TKP_VARIANTS } from "./rescue-config.js";

export function createRescueWorld(THREE, kit, { scene, hemi, sunL, fxSmoke }) {
  const { GEO, mat, mk, Batch } = kit;

  let worldGroup = null;
  let tkpGroup = null;
  let stationDoor = null;
  let stationDoorBaseY = 2.6;
  let stationBeacons = [];
  let skyMesh = null;
  let activeVariant = TKP_VARIANTS[0];
  let hotspots = [];
  let tkpHitPlane = null;
  const ownedGeos = [];
  const ownedMats = [];
  const ownedTex = [];
  const tkpOwnedGeos = [];
  const tkpOwnedMats = [];
  const tkpOwnedTex = [];

  function track(geo, m, tex, isTkp = false) {
    if (geo) (isTkp ? tkpOwnedGeos : ownedGeos).push(geo);
    if (m) (isTkp ? tkpOwnedMats : ownedMats).push(m);
    if (tex) (isTkp ? tkpOwnedTex : ownedTex).push(tex);
  }

  function applyAtmosphere() {
    hemi.color.setHex(0xe0f4ff);
    hemi.groundColor.setHex(0x4b7740);
    hemi.intensity = 1.02;
    sunL.color.setHex(0xfff5d8);
    sunL.intensity = 0.92;
    scene.fog = new THREE.Fog(0xbfe6ff, 95, 290);
    scene.background = new THREE.Color(0xbfe6ff);
  }

  function ensureBuilt() {
    if (worldGroup) return;
    const grp = (worldGroup = new THREE.Group());
    scene.add(grp);

    // Sunny gradient sky dome
    const sg = new THREE.SphereGeometry(480, 22, 12);
    const cols = [];
    const top = new THREE.Color(0x2563eb);
    const bot = new THREE.Color(0xc8ecff);
    const tmp = new THREE.Color();
    const posAttr = sg.attributes.position;
    for (let i = 0; i < posAttr.count; i++) {
      const t = clamp((posAttr.getY(i) / 480) * 1.6 + 0.08, 0, 1);
      tmp.copy(bot).lerp(top, Math.pow(t, 0.78));
      cols.push(tmp.r, tmp.g, tmp.b);
    }
    sg.setAttribute("color", new THREE.Float32BufferAttribute(cols, 3));
    const skyMat = new THREE.MeshBasicMaterial({
      vertexColors: true,
      side: THREE.BackSide,
      depthWrite: false,
      fog: false
    });
    track(sg, skyMat);
    skyMesh = new THREE.Mesh(sg, skyMat);
    grp.add(skyMesh);

    // Grassy city ground
    const groundGeo = new THREE.PlaneGeometry(520, 620);
    const groundMat = new THREE.MeshLambertMaterial({ color: 0x62b453 });
    track(groundGeo, groundMat);
    const ground = new THREE.Mesh(groundGeo, groundMat);
    ground.rotation.x = -Math.PI / 2;
    ground.position.set(0, -0.04, -170);
    grp.add(ground);

    // Straight 3-lane city asphalt road running from +30 to -390 along -Z
    const roadLen = 420;
    const roadWidth = FIREFIGHTER_CFG.roadHalfWidth * 2;
    const roadTex = canvasTex(
      256,
      256,
      (ctx, w, h) => {
        ctx.fillStyle = "#3b4252";
        ctx.fillRect(0, 0, w, h);
        // Subtle asphalt shade strips
        ctx.fillStyle = "rgba(255,255,255,0.03)";
        ctx.fillRect(w * 0.25, 0, w * 0.25, h);
        // Solid outer shoulder lines
        ctx.fillStyle = "#e2e8f0";
        ctx.fillRect(10, 0, 6, h);
        ctx.fillRect(w - 16, 0, 6, h);
        // Dashed dividers for 3 lanes
        ctx.fillStyle = "#ffd23f";
        ctx.fillRect(w * 0.35 - 3, 18, 6, h * 0.48);
        ctx.fillRect(w * 0.65 - 3, 18, 6, h * 0.48);
      },
      THREE
    );
    roadTex.wrapS = roadTex.wrapT = THREE.RepeatWrapping;
    roadTex.repeat.set(1, 34);
    const roadGeo = new THREE.PlaneGeometry(roadWidth, roadLen);
    const roadMat = new THREE.MeshLambertMaterial({ map: roadTex });
    track(roadGeo, roadMat, roadTex);
    const road = new THREE.Mesh(roadGeo, roadMat);
    road.rotation.x = -Math.PI / 2;
    road.position.set(0, 0.01, -180);
    grp.add(road);

    // Left & right raised sidewalks + curb stripes
    const sidewalkMat = mat(0xdbe3ec);
    const curbMat = mat(0x94a3b8);
    for (const side of [-1, 1]) {
      const sx = side * (FIREFIGHTER_CFG.roadHalfWidth + 1.85);
      mk("box", sidewalkMat, grp, 3.7, 0.22, roadLen, sx, 0.09, -180);
      mk("box", curbMat, grp, 0.28, 0.26, roadLen, side * (FIREFIGHTER_CFG.roadHalfWidth + 0.14), 0.11, -180);
    }

    // Fire Station (Markas Pemadam) behind start at z = stationZ + 4
    const station = new THREE.Group();
    station.position.set(0, 0, FIREFIGHTER_CFG.stationZ + 4.5);
    grp.add(station);
    const brickRed = mat(0xc62828, "shiny");
    const cream = mat(0xf8fafc, "shiny");
    const darkRoof = mat(0x334155);
    // Side walls, back wall, upper fascia & roof leaving wide garage bay opening in front (-Z)
    mk("box", brickRed, station, 1.4, 7.6, 13.5, -5.8, 3.8, 0);
    mk("box", brickRed, station, 1.4, 7.6, 13.5, 5.8, 3.8, 0);
    mk("box", brickRed, station, 13.0, 7.6, 1.4, 0, 3.8, 6.2);
    mk("box", brickRed, station, 13.0, 2.5, 1.4, 0, 6.35, -6.1);
    mk("box", cream, station, 13.4, 0.45, 14.0, 0, 7.7, 0);
    mk("box", darkRoof, station, 12.8, 0.5, 13.2, 0, 8.15, 0);
    // "PEMADAM" banner facing -Z (visible as truck pulls out)
    const signTex = canvasTex(
      384,
      80,
      (ctx, w, h) => {
        ctx.fillStyle = "#ffd23f";
        ctx.fillRect(0, 0, w, h);
        ctx.strokeStyle = "#b91c1c";
        ctx.lineWidth = 8;
        ctx.strokeRect(4, 4, w - 8, h - 8);
        ctx.fillStyle = "#991b1b";
        ctx.font = "900 44px sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText("🚒 MARKAS PEMADAM", w / 2, h / 2 + 2);
      },
      THREE
    );
    const signMat = new THREE.MeshBasicMaterial({ map: signTex, side: THREE.DoubleSide });
    track(null, signMat, signTex);
    const signMesh = new THREE.Mesh(GEO.plane, signMat);
    signMesh.scale.set(9.4, 1.85, 1);
    signMesh.position.set(0, 6.35, -6.86);
    signMesh.rotation.y = Math.PI;
    station.add(signMesh);

    // Animated roll-up garage door
    const doorTex = canvasTex(
      128,
      128,
      (ctx, w, h) => {
        ctx.fillStyle = "#e2e8f0";
        ctx.fillRect(0, 0, w, h);
        ctx.fillStyle = "#94a3b8";
        for (let y = 0; y < h; y += 16) ctx.fillRect(0, y, w, 3);
        ctx.fillStyle = "#ef4444";
        ctx.fillRect(0, h - 18, w, 14);
      },
      THREE
    );
    const doorMat = new THREE.MeshLambertMaterial({ map: doorTex, side: THREE.DoubleSide });
    track(null, doorMat, doorTex);
    stationDoor = new THREE.Mesh(GEO.plane, doorMat);
    stationDoor.scale.set(10.2, 5.1, 1);
    stationDoorBaseY = 2.55;
    stationDoor.position.set(0, stationDoorBaseY, -6.2);
    station.add(stationDoor);

    stationBeacons = [
      mk("sphLo", mat(0xff1744, "glow"), station, 0.35, 0.35, 0.35, -4.6, 5.8, -6.9),
      mk("sphLo", mat(0x2979ff, "glow"), station, 0.35, 0.35, 0.35, 4.6, 5.8, -6.9)
    ];

    // Batched colorful city buildings, trees & streetlights flanking the avenue
    const B = new Batch();
    const rnd = seededRng(202612);
    const houseColors = [0xfef3c7, 0xdbeafe, 0xfce7f3, 0xdcfce7, 0xffedd5, 0xe0e7ff];
    const roofColors = [0xc2410c, 0x0284c7, 0x7c3aed, 0x0f766e, 0xb91c1c, 0x475569];

    for (let z = -12; z >= -368; z -= 18) {
      for (const side of [-1, 1]) {
        // Keep the TKP plaza clear on the right (+1) around tkpZ!
        if (side === 1 && Math.abs(z - FIREFIGHTER_CFG.tkpZ) < 26) continue;
        // Streetlights every 36 units
        if (Math.abs(z) % 36 === 12) {
          const lx = side * (FIREFIGHTER_CFG.roadHalfWidth + 1.1);
          B.add("cylLo", 0x475569, "", lx, 3.2, z, 0.14, 6.4, 0.14);
          B.add("box", 0x475569, "", lx - side * 0.7, 6.3, z, 1.5, 0.16, 0.16);
          B.add("box", 0xfff8c4, "glow", lx - side * 1.25, 6.15, z, 0.55, 0.14, 0.35);
        }

        const bx = side * (FIREFIGHTER_CFG.roadHalfWidth + 9.2 + rnd() * 5.0);
        if (rnd() < 0.32) {
          // Park tree cluster
          const th = 4.2 + rnd() * 2.5;
          B.add("cylLo", 0x78350f, "", bx, 1.4, z, 0.42, 2.8, 0.42);
          B.add("sphLo", 0x22c55e, "sway", bx, 2.8 + th * 0.35, z, 2.2, th * 0.5, 2.2);
        } else {
          // City building
          const bw = 7.5 + rnd() * 4.5;
          const bd = 8.0 + rnd() * 4.0;
          const bh = 5.5 + rnd() * 11.5;
          const cIdx = Math.floor(rnd() * houseColors.length);
          B.add("box", houseColors[cIdx], "flat", bx, bh / 2, z, bw, bh, bd);
          B.add("box", roofColors[cIdx], "flat", bx, bh + 0.55, z, bw + 0.5, 1.1, bd + 0.5);
          // Accent window stripe facing the avenue
          const wx = bx - side * (bw / 2 + 0.06);
          for (let wy = 2.2; wy < bh - 1.2; wy += 2.6) {
            B.add("box", 0x38bdf8, "", wx, wy, z - bd * 0.22, 0.1, 1.2, 1.4);
            B.add("box", 0x38bdf8, "", wx, wy, z + bd * 0.22, 0.1, 1.2, 1.4);
          }
        }
      }
    }

    // Roadblock cones beyond TKP so city looks neatly closed off
    for (let cx = -5.4; cx <= 5.4; cx += 2.7) {
      B.add("coneLo", 0xff6d00, "", cx, 0.6, FIREFIGHTER_CFG.tkpZ - 22, 0.45, 1.2, 0.45);
    }
    B.build(grp);
  }

  function clearTkp() {
    if (tkpGroup) {
      scene.remove(tkpGroup);
      tkpGroup = null;
    }
    for (const g of tkpOwnedGeos) g.dispose();
    for (const m of tkpOwnedMats) m.dispose();
    for (const t of tkpOwnedTex) t.dispose();
    tkpOwnedGeos.length = 0;
    tkpOwnedMats.length = 0;
    tkpOwnedTex.length = 0;
    hotspots = [];
    tkpHitPlane = null;
  }

  function buildTkpScene(variantIndex = 0) {
    ensureBuilt();
    clearTkp();
    const variant = TKP_VARIANTS[variantIndex % TKP_VARIANTS.length] || TKP_VARIANTS[0];
    activeVariant = variant;

    const grp = (tkpGroup = new THREE.Group());
    const centerX = FIREFIGHTER_CFG.roadHalfWidth + 2.6 + variant.width / 2;
    const centerZ = FIREFIGHTER_CFG.tkpZ;
    grp.position.set(centerX, 0, centerZ);
    scene.add(grp);

    // Concrete emergency plaza pad under building
    mk("box", mat(0xcbd5e1), grp, variant.width + 4.2, 0.24, variant.depth + 6.5, -1.2, 0.1, 0);

    // Main building body
    const wallM = mat(variant.wallColor, "flat");
    const roofM = mat(variant.roofColor, "flat");
    const trimM = mat(variant.trimColor, "shiny");
    const winM = mat(0x1e293b, "shiny");
    const faceX = -variant.width / 2 - 0.08;

    mk("box", wallM, grp, variant.width, variant.height, variant.depth, 0, variant.height / 2, 0);
    if (variant.id === "house") {
      // Pitched house roof
      const roof = mk("coneLo", roofM, grp, variant.width * 0.78, 3.2, variant.depth * 0.78, 0, variant.height + 1.6, 0);
      roof.rotation.y = Math.PI / 4;
      // Front door & windows facing road (-X)
      mk("box", trimM, grp, 0.2, 2.4, 1.6, faceX, 1.2, 0);
      for (const wz of [-2.5, 2.5]) {
        mk("box", winM, grp, 0.2, 1.5, 1.6, faceX, 2.7, wz);
      }
    } else if (variant.id === "shop") {
      // Flat roof + colorful striped shop awning + wide windows
      mk("box", roofM, grp, variant.width + 0.6, 0.9, variant.depth + 0.6, 0, variant.height + 0.45, 0);
      const awning = mk("box", trimM, grp, 1.8, 0.32, variant.depth - 0.8, faceX - 0.8, 3.55, 0);
      awning.rotation.z = 0.25;
      mk("box", winM, grp, 0.2, 2.2, 2.4, faceX, 1.5, -2.5);
      mk("box", winM, grp, 0.2, 2.2, 2.4, faceX, 1.5, 2.5);
      mk("box", winM, grp, 0.2, 1.5, 6.2, faceX, 5.2, 0);
      const shopTex = canvasTex(
        256,
        64,
        (ctx, w, h) => {
          ctx.fillStyle = "#f59e0b";
          ctx.fillRect(0, 0, w, h);
          ctx.fillStyle = "#ffffff";
          ctx.font = "900 32px sans-serif";
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText("TOKO KOTA", w / 2, h / 2 + 2);
        },
        THREE
      );
      const shopMat = new THREE.MeshBasicMaterial({ map: shopTex, side: THREE.DoubleSide });
      track(null, shopMat, shopTex, true);
      const sign = new THREE.Mesh(GEO.plane, shopMat);
      sign.scale.set(5.6, 1.35, 1);
      sign.position.set(faceX - 0.15, 6.9, 0);
      sign.rotation.y = -Math.PI / 2;
      grp.add(sign);
    } else {
      // Multi-story tower with rows of windows + rooftop parapet
      mk("box", roofM, grp, variant.width + 0.5, 0.8, variant.depth + 0.5, 0, variant.height + 0.4, 0);
      mk("box", trimM, grp, 3.6, 1.8, 3.6, 0.8, variant.height + 1.5, 0);
      for (const wy of [2.5, 5.8, 8.9]) {
        for (const wz of [-2.8, 0, 2.8]) {
          mk("box", winM, grp, 0.2, 1.7, 1.8, faceX, wy, wz);
        }
      }
    }

    // Invisible raycast plane right along the road-facing facade so hold & drag works anywhere on the building
    const planeGeo = new THREE.PlaneGeometry(variant.depth + 8, variant.height + 7);
    const planeMat = new THREE.MeshBasicMaterial({ visible: false, side: THREE.DoubleSide });
    track(planeGeo, planeMat, null, true);
    tkpHitPlane = new THREE.Mesh(planeGeo, planeMat);
    tkpHitPlane.rotation.y = -Math.PI / 2;
    tkpHitPlane.position.set(centerX + faceX - 0.4, variant.height * 0.5 + 0.6, centerZ);
    scene.add(tkpHitPlane);
    // Track it inside tkpGroup cleanly via a world-space helper
    scene.remove(tkpHitPlane);
    tkpHitPlane.position.set(faceX - 0.4, variant.height * 0.5 + 0.6, 0);
    grp.add(tkpHitPlane);

    // Spawn 3-5 Fire Hotspots on facade/roof
    const hitSphereGeo = new THREE.SphereGeometry(2.8, 10, 8);
    const hitSphereMat = new THREE.MeshBasicMaterial({ visible: false });
    track(hitSphereGeo, hitSphereMat, null, true);

    hotspots = variant.hotspots.map((pt, idx) => {
      const localX = faceX - 0.35 + (pt.x > -2.5 ? 0.9 : 0);
      const hsGroup = new THREE.Group();
      hsGroup.position.set(localX, pt.y, pt.z);
      grp.add(hsGroup);

      const outerFlame = mk("cone", mat(0xff5722, "glow"), hsGroup, 1.05, 2.35, 1.05, 0, 0.8, 0);
      const midFlame = mk("cone", mat(0xff9800, "glow"), hsGroup, 0.78, 1.85, 0.78, -0.2, 0.65, 0.25);
      const coreFlame = mk("cone", mat(0xfff176, "glow"), hsGroup, 0.48, 1.25, 0.48, 0.15, 0.5, -0.2);
      const emberBase = mk("sphLo", mat(0xff3d00, "glow"), hsGroup, 0.85, 0.55, 0.85, 0, 0.1, 0);
      // Keep hitSphere on parent tkpGroup so shrinking flame visuals never shrink the touch target!
      const hitSphere = new THREE.Mesh(hitSphereGeo, hitSphereMat);
      hitSphere.position.set(localX, pt.y + 0.7, pt.z);
      grp.add(hitSphere);

      const worldPos = new THREE.Vector3(centerX + localX, pt.y + 0.7, centerZ + pt.z);
      return {
        id: idx,
        position: worldPos,
        hp: FIREFIGHTER_CFG.fireMaxHp,
        maxHp: FIREFIGHTER_CFG.fireMaxHp,
        extinguished: false,
        group: hsGroup,
        flames: [outerFlame, midFlame, coreFlame, emberBase],
        hitSphere,
        phase: rand(0, 6.28)
      };
    });

    return { variant, hotspots, tkpHitPlane };
  }

  function setStationDoor(openFrac) {
    if (!stationDoor) return;
    const f = clamp(openFrac, 0, 1);
    stationDoor.position.y = stationDoorBaseY + f * 4.4;
    stationDoor.scale.y = Math.max(0.2, 5.1 * (1 - f * 0.82));
  }

  function update(dt, elapsed) {
    // Pulse Fire Station entrance beacons
    const blink = Math.floor(elapsed * 5) % 2 === 0;
    if (stationBeacons.length === 2) {
      stationBeacons[0].scale.setScalar(blink ? 0.44 : 0.24);
      stationBeacons[1].scale.setScalar(blink ? 0.24 : 0.44);
    }

    // Animate burning hotspots + rising smoke
    for (const hs of hotspots) {
      if (hs.extinguished) {
        hs.group.visible = false;
        continue;
      }
      hs.group.visible = true;
      const hpFrac = clamp(hs.hp / hs.maxHp, 0.18, 1);
      const flicker = 0.88 + Math.sin(elapsed * 14 + hs.phase) * 0.16;
      hs.group.scale.set(hpFrac * flicker, hpFrac * (0.9 + Math.cos(elapsed * 17 + hs.phase) * 0.2), hpFrac * flicker);
      hs.flames[0].rotation.y = elapsed * 2.4 + hs.phase;
      hs.flames[1].rotation.y = -elapsed * 3.1 + hs.phase;
      if (fxSmoke && Math.random() < dt * (3.5 + hpFrac * 4)) {
        fxSmoke.add(
          hs.position.x + rand(-0.6, 0.6),
          hs.position.y + 1.0,
          hs.position.z + rand(-0.6, 0.6),
          rand(-0.5, 0.5),
          rand(2.0, 3.8),
          rand(-0.5, 0.5),
          1.1,
          1.3 * hpFrac,
          3.4 * hpFrac,
          0x475569,
          -0.5,
          0.7,
          0.55
        );
      }
    }
  }

  function syncSky(cameraPosition) {
    if (skyMesh) skyMesh.position.copy(cameraPosition);
  }

  function dispose() {
    clearTkp();
    if (worldGroup) {
      scene.remove(worldGroup);
      worldGroup = null;
    }
    for (const g of ownedGeos) g.dispose();
    for (const m of ownedMats) m.dispose();
    for (const t of ownedTex) t.dispose();
    ownedGeos.length = 0;
    ownedMats.length = 0;
    ownedTex.length = 0;
    stationDoor = null;
    stationBeacons = [];
    skyMesh = null;
  }

  return {
    ensureBuilt,
    applyAtmosphere,
    buildTkpScene,
    setStationDoor,
    update,
    syncSky,
    getActiveVariant: () => activeVariant,
    getHotspots: () => hotspots,
    getTkpHitPlane: () => tkpHitPlane,
    dispose
  };
}
