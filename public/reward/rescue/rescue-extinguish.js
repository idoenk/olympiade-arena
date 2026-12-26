/**
 * AutoParkSystem & ExtinguishSystem for Firefighter Rescue TKP phase.
 * Smoothly docks the firetruck facing the burning building, then enables
 * hold & drag pointer raycasting to shoot a curved 3D water jet stream
 * that shrinks and extinguishes fire hotspots until Victory.
 */

import { rand, pick, clamp, lerp } from "../car/catalog.js";
import { FIREFIGHTER_CFG } from "./rescue-config.js";

export function createExtinguishSystem(THREE, kit, { scene, fxAdd, fxSmoke }) {
  const { V3 } = kit;
  const raycaster = new THREE.Raycaster();
  const ndc = new THREE.Vector2();

  // Glowing cyan target reticle on the building surface during spraying
  const reticleGeo = new THREE.RingGeometry(0.65, 1.0, 24);
  const reticleMat = new THREE.MeshBasicMaterial({
    color: 0x38f2ff,
    transparent: true,
    opacity: 0.85,
    side: THREE.DoubleSide,
    depthWrite: false
  });
  const reticle = new THREE.Mesh(reticleGeo, reticleMat);
  reticle.rotation.y = -Math.PI / 2;
  reticle.visible = false;
  scene.add(reticle);

  let parkStart = { x: 0, z: 0, yaw: 0 };
  let parkElapsed = 0;
  let isSpraying = false;
  let pointerClientX = 0;
  let pointerClientY = 0;
  const aimPoint = new V3();
  const nozzleWorld = new V3();
  let hasValidAim = false;

  function beginAutoPark(truckState) {
    parkStart = { x: truckState.x, z: truckState.z, yaw: truckState.yaw || 0 };
    parkElapsed = 0;
    isSpraying = false;
    hasValidAim = false;
    reticle.visible = false;
  }

  function updateAutoPark(dt, truckState) {
    parkElapsed += dt;
    const rawT = clamp(parkElapsed / FIREFIGHTER_CFG.parkDuration, 0, 1);
    // Smoothstep easing for natural docking deceleration
    const t = rawT * rawT * (3 - 2 * rawT);
    const dst = FIREFIGHTER_CFG.parkSpot;
    truckState.x = lerp(parkStart.x, dst.x, t);
    truckState.z = lerp(parkStart.z, dst.z, t);
    truckState.yaw = lerp(parkStart.yaw, dst.yaw, t);
    truckState.speed = (1 - rawT) * 8;
    return rawT >= 1;
  }

  function setSprayInput(active, clientX = pointerClientX, clientY = pointerClientY) {
    isSpraying = Boolean(active);
    if (active) {
      pointerClientX = clientX;
      pointerClientY = clientY;
    } else {
      reticle.visible = false;
      hasValidAim = false;
    }
  }

  function computeAim(camera, domElement, hotspots, tkpHitPlane) {
    if (!domElement || !tkpHitPlane) return false;
    const rect = domElement.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return false;
    ndc.x = ((pointerClientX - rect.left) / rect.width) * 2 - 1;
    ndc.y = -((pointerClientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(ndc, camera);

    // Check generous hotspot hit spheres first so young children easily lock onto flames
    const activeSpheres = hotspots.filter((h) => !h.extinguished).map((h) => h.hitSphere);
    if (activeSpheres.length > 0) {
      const hsHits = raycaster.intersectObjects(activeSpheres, false);
      if (hsHits.length > 0) {
        const hitObj = hsHits[0].object;
        const matched = hotspots.find((h) => h.hitSphere === hitObj);
        if (matched) {
          aimPoint.copy(matched.position);
          return true;
        }
      }
    }

    // Fallback to building facade hit plane so water jet still follows finger smoothly anywhere on wall
    const planeHits = raycaster.intersectObject(tkpHitPlane, false);
    if (planeHits.length > 0) {
      aimPoint.copy(planeHits[0].point);
      return true;
    }
    return false;
  }

  function emitWaterStream(truckMesh) {
    // Nozzle sits on top of the firetruck cab/ladder
    nozzleWorld.set(0, 2.55, -0.8);
    truckMesh.localToWorld(nozzleWorld);

    const dx = aimPoint.x - nozzleWorld.x;
    const dy = aimPoint.y - nozzleWorld.y;
    const dz = aimPoint.z - nozzleWorld.z;
    const flightT = 0.42;
    const grav = 14;
    const vx = dx / flightT;
    const vy = (dy + 0.5 * grav * flightT * flightT) / flightT;
    const vz = dz / flightT;

    for (let i = 0; i < 4; i++) {
      fxAdd.add(
        nozzleWorld.x + rand(-0.12, 0.12),
        nozzleWorld.y + rand(-0.1, 0.1),
        nozzleWorld.z + rand(-0.12, 0.12),
        vx + rand(-1.1, 1.1),
        vy + rand(-0.8, 0.8),
        vz + rand(-1.1, 1.1),
        flightT + 0.06,
        0.75,
        1.35,
        pick([0x38f2ff, 0x7dd3fc, 0xe0f2fe]),
        grav,
        0.15,
        0.92
      );
    }

    // Splash droplets at impact point
    fxAdd.add(
      aimPoint.x,
      aimPoint.y,
      aimPoint.z,
      rand(-3.5, 3.5),
      rand(1.2, 4.5),
      rand(-3.5, 3.5),
      0.32,
      0.9,
      0.2,
      pick([0xbae6fd, 0xffffff, 0x38f2ff]),
      14,
      0.8,
      0.85
    );
  }

  function updateExtinguish(dt, { camera, domElement, truckMesh, hotspots, tkpHitPlane, onFireOut, onAllOut }) {
    if (!isSpraying || !truckMesh) {
      reticle.visible = false;
      return { spraying: false, remaining: hotspots.filter((h) => !h.extinguished).length };
    }

    hasValidAim = computeAim(camera, domElement, hotspots, tkpHitPlane);
    if (!hasValidAim) {
      reticle.visible = false;
      return { spraying: false, remaining: hotspots.filter((h) => !h.extinguished).length };
    }

    reticle.visible = true;
    reticle.position.set(aimPoint.x - 0.12, aimPoint.y, aimPoint.z);
    const pulse = 0.9 + Math.sin(performance.now() * 0.015) * 0.14;
    reticle.scale.setScalar(pulse);

    emitWaterStream(truckMesh);

    let extinguishedNow = 0;
    for (const hs of hotspots) {
      if (hs.extinguished) continue;
      if (aimPoint.distanceTo(hs.position) <= FIREFIGHTER_CFG.sprayHitRadius) {
        hs.hp = Math.max(0, hs.hp - FIREFIGHTER_CFG.sprayDps * dt);
        // Sizzling white steam when hitting flames
        if (Math.random() < dt * 16) {
          fxSmoke.add(
            hs.position.x + rand(-0.5, 0.5),
            hs.position.y + 0.5,
            hs.position.z + rand(-0.5, 0.5),
            rand(-1.2, 1.2),
            rand(2.4, 4.5),
            rand(-1.2, 1.2),
            0.65,
            1.2,
            2.8,
            0xf8fafc,
            -0.8,
            1.0,
            0.7
          );
        }
        if (hs.hp <= 0) {
          hs.extinguished = true;
          hs.group.visible = false;
          extinguishedNow++;
          fxSmoke.burst(hs.position, 14, 6, 0.85, 1.8, 3.8, [0xf8fafc, 0xe2e8f0], -1, 2);
          fxAdd.burst(hs.position, 18, 9, 0.55, 1.4, 0.25, [0x38f2ff, 0xffd23f, 0xffffff], 8, 3);
        }
      }
    }

    const remaining = hotspots.filter((h) => !h.extinguished).length;
    if (extinguishedNow > 0) {
      onFireOut?.(remaining, hotspots.length);
      if (remaining === 0) {
        isSpraying = false;
        reticle.visible = false;
        onAllOut?.();
      }
    }

    return { spraying: true, remaining };
  }

  function triggerVictoryConfetti(centerPos) {
    fxAdd.burst(
      centerPos,
      95,
      20,
      1.45,
      2.2,
      0.35,
      [0xffd23f, 0x38f2ff, 0xff6fa8, 0x7cff6b, 0xfb923c],
      9,
      9
    );
  }

  function reset() {
    isSpraying = false;
    hasValidAim = false;
    reticle.visible = false;
  }

  function dispose() {
    scene.remove(reticle);
    reticleGeo.dispose();
    reticleMat.dispose();
  }

  return {
    beginAutoPark,
    updateAutoPark,
    setSprayInput,
    updateExtinguish,
    triggerVictoryConfetti,
    reset,
    dispose
  };
}
