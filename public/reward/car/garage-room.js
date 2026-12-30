/**
 * 3D Workshop Garage Showroom Environment:
 * - CC0 Photographic Concrete/Epoxy PBR floor + Planar Reflector mirror on High tier
 * - CC0 Studio HDRI (garage.hdr) for realistic clearcoat paint & chrome reflections
 * - CC0 Brick & Concrete PBR workshop walls, HDR LED overhead softboxes, soft shadows,
 *   turntable pedestal, biome preview monitor, and animated repair bay diorama.
 */

import { Reflector } from "three/addons/objects/Reflector.js";
import { GARAGE_CATALOG, BIOME_CONFIGS, canvasTex } from "./catalog.js";
import { configureSunShadow } from "./scene-kit.js";

export function createGarageRoom(THREE, kit, { scene, hemi, sunL, pbr = null, getPreset = null }) {
  const { GEO, mat, mk } = kit;

  let garageGroup = null;
  let pedestal = null;
  let garageCar = null;
  let garageBiomeScreen = null;
  let garageBiomeTex = null;
  let garageMechanicArm = null;
  let floorMirror = null;
  let floorOverlay = null;
  let hdriTokenId = 0;

  const ownedTextures = [];
  const ownedGeos = [];
  const ownedMats = [];

  function trackTex(t) {
    ownedTextures.push(t);
    return t;
  }

  function trackGeo(g) {
    ownedGeos.push(g);
    return g;
  }

  function trackMat(m) {
    ownedMats.push(m);
    return m;
  }

  function syncPlanarReflection() {
    const preset = getPreset?.();
    const enableMirror = Boolean(preset?.planarReflection);
    if (enableMirror && !floorMirror && garageGroup) {
      const mirrorGeo = trackGeo(new THREE.PlaneGeometry(32, 26));
      floorMirror = new Reflector(mirrorGeo, {
        clipBias: 0.004,
        textureWidth: 512,
        textureHeight: 512,
        color: 0x7a8098
      });
      floorMirror.rotation.x = -Math.PI / 2;
      floorMirror.position.y = -0.015;
      garageGroup.add(floorMirror);
    }
    if (floorMirror) floorMirror.visible = enableMirror;
    if (floorOverlay) {
      floorOverlay.material.opacity = enableMirror ? 0.76 : 1.0;
      floorOverlay.material.transparent = enableMirror;
      floorOverlay.material.needsUpdate = true;
    }
  }

  function applyAtmosphere() {
    const preset = getPreset?.();
    hemi.color.setHex(0xfff4e0);
    hemi.groundColor.setHex(0x23203d);
    hemi.intensity = preset?.useEnvMap === false ? 1.05 : 0.56;
    sunL.color.setHex(0xfff5e4);
    sunL.intensity = preset?.useEnvMap === false ? 1.65 : 1.25;
    sunL.position.set(10, 16, 12);
    sunL.target.position.set(0, 1.0, 0);
    sunL.target.updateMatrixWorld();
    configureSunShadow(sunL, preset, { halfExtent: 16, near: 2, far: 48 });

    scene.fog = new THREE.Fog(0x141326, 30, 82);
    scene.background = new THREE.Color(0x141326);

    if (pbr) {
      const myToken = ++hdriTokenId;
      pbr.applyHDRI(scene, "garage", {
        useEnvMap: preset?.useEnvMap !== false,
        useHDRI: Boolean(preset?.useHDRI),
        asBackground: false,
        envIntensity: 0.92,
        fallbackTop: 0x3b3564,
        fallbackBot: 0x16132b,
        fallbackSun: 0xfff5e0,
        isIndoor: true,
        requestToken: { isCurrent: () => myToken === hdriTokenId }
      });
    }
    syncPlanarReflection();
  }

  function updateBiomeMonitor(biomeId) {
    if (!garageBiomeScreen) return;
    const cfg = BIOME_CONFIGS[biomeId] || BIOME_CONFIGS.jungle;
    const meta = GARAGE_CATALOG.biomes.find((b) => b.id === biomeId) || GARAGE_CATALOG.biomes[0];
    if (garageBiomeTex) garageBiomeTex.dispose();
    garageBiomeTex = canvasTex(
      256,
      144,
      (x, w, h) => {
        const skyHex = `#${new THREE.Color(cfg.skyTop).getHexString()}`;
        const botHex = `#${new THREE.Color(cfg.skyBot).getHexString()}`;
        const gndHex = `#${new THREE.Color(cfg.ground).getHexString()}`;
        const grad = x.createLinearGradient(0, 0, 0, h * 0.62);
        grad.addColorStop(0, skyHex);
        grad.addColorStop(1, botHex);
        x.fillStyle = grad;
        x.fillRect(0, 0, w, h * 0.62);
        x.fillStyle = gndHex;
        x.fillRect(0, h * 0.62, w, h * 0.38);
        x.fillStyle = cfg.track;
        x.beginPath();
        x.moveTo(w * 0.35, h);
        x.lineTo(w * 0.46, h * 0.62);
        x.lineTo(w * 0.54, h * 0.62);
        x.lineTo(w * 0.65, h);
        x.closePath();
        x.fill();
        x.fillStyle = "rgba(16, 10, 44, 0.78)";
        x.fillRect(10, 10, w - 20, 34);
        x.fillStyle = "#ffd84d";
        x.font = "bold 16px sans-serif";
        x.textAlign = "center";
        x.textBaseline = "middle";
        x.fillText(`${meta.icon || "🏁"} ${meta.label}`, w / 2, 27);
      },
      THREE
    );
    garageBiomeTex.colorSpace = THREE.SRGBColorSpace;
    garageBiomeScreen.material.map = garageBiomeTex;
    garageBiomeScreen.material.needsUpdate = true;
  }

  function ensureBuilt() {
    if (!garageGroup) {
      const grp = (garageGroup = new THREE.Group());
      scene.add(grp);

      // Photographic Concrete + Waxed Epoxy PBR Floor (glossy wet/wax roughness variation!)
      const floorGeo = trackGeo(new THREE.PlaneGeometry(32, 26));
      const useFullPBR = getPreset?.()?.useNormalRoughMaps !== false;
      let floorMat;
      if (pbr) {
        const floorDiff = trackTex(
          pbr.createCompositeRoadDiffuse({
            baseName: "concrete",
            tintColor: "#23253b",
            tintAlpha: 0.66,
            wetness: 0.35,
            repeatX: 6,
            repeatY: 5,
            drawMarkings(x, w, h) {
              x.strokeStyle = "rgba(255,255,255,0.08)";
              x.lineWidth = 4;
              x.strokeRect(2, 2, w - 4, h - 4);
              x.strokeRect(2, h / 2, w - 4, 2);
              x.strokeRect(w / 2, 2, 2, h - 4);
            }
          })
        );
        if (useFullPBR) {
          const wetConcrete = pbr.createWetSurfaceMaps({
            baseName: "concrete",
            wetness: 0.58,
            repeatX: 6,
            repeatY: 5,
            seed: 77
          });
          floorMat = trackMat(
            new THREE.MeshStandardMaterial({
              map: floorDiff,
              normalMap: wetConcrete.normalMap,
              normalScale: new THREE.Vector2(0.55, 0.55),
              roughnessMap: wetConcrete.roughnessMap,
              aoMap: wetConcrete.aoMap,
              aoMapIntensity: 0.65,
              roughness: 0.42,
              metalness: 0.14,
              envMapIntensity: 1.35
            })
          );
        } else {
          floorMat = trackMat(new THREE.MeshLambertMaterial({ map: floorDiff }));
        }
      } else {
        floorMat = trackMat(
          new THREE.MeshStandardMaterial({ color: 0x262442, roughness: 0.3, metalness: 0.12 })
        );
      }
      floorOverlay = new THREE.Mesh(floorGeo, floorMat);
      floorOverlay.rotation.x = -Math.PI / 2;
      floorOverlay.receiveShadow = true;
      grp.add(floorOverlay);
      syncPlanarReflection();

      // Glowing yellow safety ring around turntable
      const safetyRing = new THREE.Mesh(
        trackGeo(new THREE.RingGeometry(4.85, 5.15, 48)),
        mat(0xffd23f, "glow")
      );
      safetyRing.rotation.x = -Math.PI / 2;
      safetyRing.position.y = 0.025;
      grp.add(safetyRing);

      // Photographic Brick back wall & Concrete side walls (with real normal + AO crevices)
      const backWallMat = pbr ? mat(0x5b4c5e, "brick") : mat(0x26204d);
      const sideWallMat = pbr ? mat(0x3a3b52, "concrete") : mat(0x1f1a40);
      const backWall = mk("box", backWallMat, grp, 32, 11, 0.5, 0, 5.5, -9.6);
      backWall.castShadow = false;
      backWall.receiveShadow = true;
      const leftWall = mk("box", sideWallMat, grp, 0.5, 11, 26, -14.5, 5.5, 0);
      leftWall.castShadow = false;
      leftWall.receiveShadow = true;
      const rightWall = mk("box", sideWallMat, grp, 0.5, 11, 26, 14.5, 5.5, 0);
      rightWall.castShadow = false;
      rightWall.receiveShadow = true;

      // Hazard skirting strip along back wall
      const hazardTex = trackTex(
        canvasTex(
          256,
          32,
          (x, w, h) => {
            x.fillStyle = "#ffd23f";
            x.fillRect(0, 0, w, h);
            x.fillStyle = "#1d1546";
            for (let i = -32; i < w + 32; i += 32) {
              x.beginPath();
              x.moveTo(i, h);
              x.lineTo(i + 16, h);
              x.lineTo(i + 28, 0);
              x.lineTo(i + 12, 0);
              x.closePath();
              x.fill();
            }
          },
          THREE
        )
      );
      hazardTex.colorSpace = THREE.SRGBColorSpace;
      hazardTex.wrapS = THREE.RepeatWrapping;
      hazardTex.repeat.set(8, 1);
      const skirt = new THREE.Mesh(
        GEO.plane,
        trackMat(new THREE.MeshStandardMaterial({ map: hazardTex, roughness: 0.65, metalness: 0.05 }))
      );
      skirt.scale.set(31, 0.55, 1);
      skirt.position.set(0, 0.28, -9.32);
      skirt.receiveShadow = true;
      grp.add(skirt);

      // Industrial ceiling beams & HDR emissive studio LED softbox bars
      for (const bz of [-6.5, -1.5, 3.5]) {
        mk("box", mat(0x1a1c2b, "chrome"), grp, 30, 0.45, 0.55, 0, 9.8, bz);
        mk("box", mat(0xfff8e6, "glow"), grp, 12, 0.14, 0.34, 0, 9.52, bz);
      }

      // Neon Box Sign "GARAGE" on back wall
      const neonTex = trackTex(
        canvasTex(
          512,
          144,
          (x, w, h) => {
            x.fillStyle = "#0d0924";
            x.fillRect(0, 0, w, h);
            x.strokeStyle = "#38f2ff";
            x.lineWidth = 8;
            x.strokeRect(10, 10, w - 20, h - 20);
            x.strokeStyle = "#ff6fa8";
            x.lineWidth = 3;
            x.strokeRect(20, 20, w - 40, h - 40);
            x.fillStyle = "#ffd84d";
            x.font = "900 68px sans-serif";
            x.textAlign = "center";
            x.textBaseline = "middle";
            x.fillText("⚡ GARAGE ⚡", w / 2, h / 2 + 4);
          },
          THREE
        )
      );
      neonTex.colorSpace = THREE.SRGBColorSpace;
      mk("box", mat(0x141628, "chrome"), grp, 8.4, 2.5, 0.35, 0, 5.6, -9.25);
      const neonFace = new THREE.Mesh(
        GEO.plane,
        trackMat(
          new THREE.MeshStandardMaterial({
            map: neonTex,
            emissive: 0xffffff,
            emissiveMap: neonTex,
            emissiveIntensity: 1.35,
            roughness: 0.2
          })
        )
      );
      neonFace.scale.set(8.0, 2.2, 1);
      neonFace.position.set(0, 5.6, -9.05);
      grp.add(neonFace);

      // Biome Preview Monitor on right back wall
      mk("box", mat(0x141628, "chrome"), grp, 4.8, 2.8, 0.3, 7.4, 4.8, -9.25);
      garageBiomeScreen = new THREE.Mesh(
        GEO.plane,
        trackMat(new THREE.MeshBasicMaterial({ color: 0xffffff }))
      );
      garageBiomeScreen.scale.set(4.4, 2.45, 1);
      garageBiomeScreen.position.set(7.4, 4.8, -9.08);
      grp.add(garageBiomeScreen);

      // Red Toolbox Cabinet, Wall Pegboard, Spare Tires & Oil Drums (Right Bay)
      const toolBay = new THREE.Group();
      toolBay.position.set(7.6, 0, -5.8);
      toolBay.rotation.y = -0.35;
      grp.add(toolBay);

      const redChest = mat(0xd32f2f, "shiny");
      const silver = mat(0xdce3ec, "chrome");
      const dark = mat(0x1b1e24, "rubber");
      mk("box", redChest, toolBay, 2.8, 2.1, 1.2, 0, 1.2, 0);
      mk("box", dark, toolBay, 2.9, 0.12, 1.28, 0, 2.28, 0);
      for (let d = 0; d < 4; d++) {
        mk("box", silver, toolBay, 2.2, 0.08, 0.08, 0, 0.55 + d * 0.42, 0.62);
      }
      for (const [cx, cz] of [
        [-1.1, -0.45],
        [1.1, -0.45],
        [-1.1, 0.45],
        [1.1, 0.45]
      ]) {
        mk("cyl", dark, toolBay, 0.14, 0.16, 0.14, cx, 0.08, cz);
      }
      const pegTex = trackTex(
        canvasTex(
          256,
          160,
          (x, w, h) => {
            x.fillStyle = "#374151";
            x.fillRect(0, 0, w, h);
            x.strokeStyle = "#9ca3af";
            x.lineWidth = 6;
            x.strokeRect(6, 6, w - 12, h - 12);
            x.fillStyle = "#e5e7eb";
            for (let i = 0; i < 5; i++) {
              x.fillRect(28 + i * 44, 28, 12, 88);
              x.beginPath();
              x.arc(34 + i * 44, 28, 12, 0, Math.PI * 2);
              x.fill();
            }
          },
          THREE
        )
      );
      pegTex.colorSpace = THREE.SRGBColorSpace;
      const peg = new THREE.Mesh(
        GEO.plane,
        trackMat(new THREE.MeshStandardMaterial({ map: pegTex, roughness: 0.6, metalness: 0.35 }))
      );
      peg.scale.set(3.4, 2.1, 1);
      peg.position.set(0, 3.6, -0.55);
      toolBay.add(peg);

      for (let t = 0; t < 3; t++) {
        mk("cyl", dark, grp, 0.72, 0.38, 0.72, 10.4, 0.2 + t * 0.39, -4.2);
        mk("cyl", silver, grp, 0.36, 0.4, 0.36, 10.4, 0.2 + t * 0.39, -4.2);
      }
      mk("cyl", mat(0x1e88e5, "shiny"), grp, 0.62, 1.65, 0.62, 10.6, 0.82, -6.8);
      mk("cyl", mat(0xff9100, "shiny"), grp, 0.62, 1.65, 0.62, 9.2, 0.82, -7.4);

      // Second Car Under Repair (Left Bay)
      const repairBay = new THREE.Group();
      repairBay.position.set(-6.8, 0, -3.8);
      repairBay.rotation.y = 0.48;
      grp.add(repairBay);

      const jackCol = mat(0xffd23f, "shiny");
      for (const [jx, jz] of [
        [-1.05, -1.35],
        [1.05, -1.35],
        [-1.05, 1.35],
        [1.05, 1.35]
      ]) {
        mk("cylT", jackCol, repairBay, 0.24, 0.65, 0.24, jx, 0.32, jz);
      }

      const repairCar = new THREE.Group();
      repairCar.position.y = 0.38;
      repairBay.add(repairCar);
      const rBlue = mat(0x1e6fe8, "shiny");
      const rGlass = mat(0x132238, "glass");
      mk("box", rBlue, repairCar, 2.05, 0.52, 2.6, 0, 0.68, 0.75);
      mk("box", rGlass, repairCar, 1.6, 0.5, 1.45, 0, 1.18, 0.65);
      mk("box", rBlue, repairCar, 1.48, 0.12, 1.2, 0, 1.48, 0.7);
      mk("box", dark, repairCar, 1.85, 0.36, 1.55, 0, 0.58, -1.25);
      mk("box", silver, repairCar, 0.85, 0.48, 0.95, 0, 0.92, -1.25);
      mk("box", redChest, repairCar, 0.62, 0.16, 0.75, 0, 1.2, -1.25);
      const hoodPivot = new THREE.Group();
      hoodPivot.position.set(0, 0.96, -0.52);
      hoodPivot.rotation.x = 0.78;
      repairCar.add(hoodPivot);
      mk("box", rBlue, hoodPivot, 1.88, 0.1, 1.55, 0, 0, -0.78);
      for (const [wx, wz, mounted] of [
        [-1.1, -1.35, true],
        [1.1, -1.35, false],
        [-1.1, 1.35, true],
        [1.1, 1.35, true]
      ]) {
        if (mounted) {
          mk("cyl", dark, repairCar, 0.5, 0.42, 0.5, wx, 0.5, wz).rotation.z = Math.PI / 2;
          mk("cyl", silver, repairCar, 0.28, 0.44, 0.28, wx, 0.5, wz).rotation.z = Math.PI / 2;
        } else {
          mk("cyl", silver, repairCar, 0.32, 0.14, 0.32, wx - 0.08, 0.5, wz).rotation.z = Math.PI / 2;
        }
      }
      const looseTire = mk("cyl", dark, repairBay, 0.5, 0.42, 0.5, 2.15, 0.5, -1.1);
      looseTire.rotation.z = Math.PI / 2 - 0.28;
      looseTire.rotation.y = 0.35;

      // Mechanic on red creeper
      const mechUnder = new THREE.Group();
      mechUnder.position.set(0.15, 0.12, -2.15);
      repairBay.add(mechUnder);
      const overall = mat(0x1565c0);
      const skin = mat(0xffcc99);
      const cap = mat(0xffd23f, "shiny");
      mk("box", redChest, mechUnder, 0.75, 0.1, 1.55, 0, 0.06, 0);
      mk("box", overall, mechUnder, 0.58, 0.28, 0.85, 0, 0.24, 0.15);
      mk("sph", skin, mechUnder, 0.22, 0.22, 0.22, 0, 0.28, -0.42);
      mk("box", cap, mechUnder, 0.36, 0.14, 0.36, 0, 0.36, -0.42);
      for (const lx of [-0.16, 0.16]) {
        mk("box", overall, mechUnder, 0.2, 0.22, 0.75, lx, 0.22, 0.92);
        mk("box", dark, mechUnder, 0.22, 0.26, 0.22, lx, 0.24, 1.32);
      }
      garageMechanicArm = new THREE.Group();
      garageMechanicArm.position.set(0.32, 0.32, -0.15);
      mechUnder.add(garageMechanicArm);
      mk("box", overall, garageMechanicArm, 0.16, 0.55, 0.16, 0, 0.25, 0);
      mk("box", silver, garageMechanicArm, 0.08, 0.38, 0.12, 0, 0.55, -0.05);

      // Second mechanic standing beside open hood
      const mechStand = new THREE.Group();
      mechStand.position.set(1.65, 0, -2.1);
      mechStand.rotation.y = -0.8;
      repairBay.add(mechStand);
      for (const lx of [-0.16, 0.16]) {
        mk("box", overall, mechStand, 0.22, 0.75, 0.22, lx, 0.38, 0);
      }
      mk("box", overall, mechStand, 0.62, 0.78, 0.36, 0, 1.12, 0);
      mk("sph", skin, mechStand, 0.24, 0.24, 0.24, 0, 1.72, 0);
      mk("cyl", cap, mechStand, 0.26, 0.14, 0.26, 0, 1.9, 0);
    }

    if (!pedestal) {
      pedestal = new THREE.Group();
      const base = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(4.3, 4.7, 0.55, 42)),
        mat(0x1f2238, "chrome")
      );
      base.position.y = 0.275;
      base.castShadow = true;
      base.receiveShadow = true;
      pedestal.add(base);
      const rim = new THREE.Mesh(
        trackGeo(new THREE.TorusGeometry(4.35, 0.08, 10, 48)),
        mat(0x38f2ff, "glow")
      );
      rim.rotation.x = Math.PI / 2;
      rim.position.y = 0.54;
      pedestal.add(rim);
      const innerRim = new THREE.Mesh(
        trackGeo(new THREE.TorusGeometry(3.55, 0.05, 10, 48)),
        mat(0xffd23f, "glow")
      );
      innerRim.rotation.x = Math.PI / 2;
      innerRim.position.y = 0.55;
      pedestal.add(innerRim);
      scene.add(pedestal);
    }
  }

  function setCar(carMesh, { yaw = 0, visible = true } = {}) {
    ensureBuilt();
    if (garageCar) scene.remove(garageCar);
    garageCar = carMesh;
    if (garageCar) {
      scene.add(garageCar);
      garageCar.position.set(0, 0.55, 0);
      garageCar.rotation.set(0, yaw, 0);
      garageCar.visible = visible;
    }
    if (pedestal) {
      pedestal.position.set(0, 0, 0);
      pedestal.rotation.set(0, yaw, 0);
      pedestal.visible = visible;
    }
  }

  function setVisible(visible) {
    const on = Boolean(visible);
    if (garageGroup) garageGroup.visible = on;
    if (pedestal) pedestal.visible = on;
    if (garageCar) garageCar.visible = on;
    if (on) syncPlanarReflection();
  }

  function update(elapsed, yaw) {
    if (pedestal) {
      pedestal.position.set(0, 0, 0);
      pedestal.rotation.set(0, yaw, 0);
    }
    if (garageCar) {
      garageCar.position.set(0, 0.55, 0);
      garageCar.rotation.set(0, yaw, 0);
    }
    if (garageMechanicArm) {
      garageMechanicArm.rotation.x = Math.sin(elapsed * 4.5) * 0.22;
    }
  }

  function dispose() {
    if (garageCar) {
      scene.remove(garageCar);
      garageCar = null;
    }
    if (pedestal) {
      scene.remove(pedestal);
      pedestal = null;
    }
    if (garageGroup) {
      scene.remove(garageGroup);
      garageGroup = null;
    }
    floorMirror?.dispose?.();
    floorMirror = null;
    floorOverlay = null;
    if (garageBiomeTex) {
      garageBiomeTex.dispose();
      garageBiomeTex = null;
    }
    for (const t of ownedTextures) t.dispose();
    for (const g of ownedGeos) g.dispose();
    for (const m of ownedMats) m.dispose();
    ownedTextures.length = 0;
    ownedGeos.length = 0;
    ownedMats.length = 0;
  }

  return {
    ensureBuilt,
    setVisible,
    applyAtmosphere,
    syncPlanarReflection,
    updateBiomeMonitor,
    setCar,
    update,
    dispose
  };
}
