/**
 * Smooth Three.js CameraRig for Rescue Missions.
 * Supports ISOMETRIC (default elevated 3/4 view), CHASE (third-person),
 * TKP_CLOSEUP (extinguishing phase), and VICTORY angles, plus dynamic portrait FOV.
 */

export function createRescueCamera(THREE, camera) {
  const V3 = THREE.Vector3;
  const BASE_FOV = 54;
  const BASE_ASPECT = 16 / 9;
  const MAX_FOV = 96;
  const BASE_TAN_HALF_HFOV = Math.tan(((BASE_FOV / 2) * Math.PI) / 180) * BASE_ASPECT;

  let mode = "ISOMETRIC"; // "ISOMETRIC" | "CHASE"
  let snapped = true;
  const curPos = new V3(0, 14, 24);
  const curLook = new V3(0, 1.5, 0);
  const dstPos = new V3();
  const dstLook = new V3();

  function setMode(next) {
    mode = next === "CHASE" ? "CHASE" : "ISOMETRIC";
    return mode;
  }

  function toggleMode() {
    return setMode(mode === "ISOMETRIC" ? "CHASE" : "ISOMETRIC");
  }

  function getMode() {
    return mode;
  }

  function snap() {
    snapped = true;
  }

  function handleResize(width, height) {
    if (width <= 0 || height <= 0) return;
    const aspect = width / height;
    camera.aspect = aspect;
    if (aspect < BASE_ASPECT) {
      const vFovDeg = (2 * Math.atan(BASE_TAN_HALF_HFOV / aspect) * 180) / Math.PI;
      camera.fov = Math.min(MAX_FOV, Math.max(BASE_FOV, vFovDeg));
    } else {
      camera.fov = BASE_FOV;
    }
    camera.updateProjectionMatrix();
  }

  function update(dt, { phase, truckX, truckZ, tkpZ, shake = 0 }) {
    if (phase === "EXTINGUISH_FIRE") {
      // Framed nicely behind-left of parked firetruck looking straight at burning facade (+X)
      dstPos.set(-14.6, 9.2, tkpZ + 14.2);
      dstLook.set(8.2, 4.9, tkpZ - 0.4);
    } else if (phase === "VICTORY") {
      dstPos.set(-10.5, 7.6, tkpZ + 14.5);
      dstLook.set(4.0, 3.6, tkpZ - 0.5);
    } else if (phase === "AUTO_PARK") {
      dstPos.set(-10.0, 11.2, truckZ + 15.5);
      dstLook.set(5.5, 3.5, tkpZ);
    } else if (mode === "CHASE") {
      dstPos.set(truckX * 0.62, 6.8, truckZ + 13.5);
      dstLook.set(truckX * 0.42, 1.9, truckZ - 18.0);
    } else {
      // ISOMETRIC (default): elevated diagonal angle keeping all 3 lanes & traffic clearly readable
      dstPos.set(truckX * 0.48 - 10.5, 14.8, truckZ + 16.5);
      dstLook.set(truckX * 0.35 + 0.6, 1.4, truckZ - 14.0);
    }

    if (snapped) {
      curPos.copy(dstPos);
      curLook.copy(dstLook);
      snapped = false;
    } else {
      const speed = phase === "EXTINGUISH_FIRE" ? 4.5 : 5.8;
      const k = 1 - Math.exp(-dt * speed);
      curPos.lerp(dstPos, k);
      curLook.lerp(dstLook, k);
    }

    camera.position.copy(curPos);
    if (shake > 0.005) {
      camera.position.x += (Math.random() - 0.5) * shake;
      camera.position.y += (Math.random() - 0.5) * shake;
    }
    camera.lookAt(curLook);
  }

  return {
    setMode,
    toggleMode,
    getMode,
    snap,
    handleResize,
    update
  };
}
