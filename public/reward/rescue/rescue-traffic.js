/**
 * Civilian TrafficSystem for Rescue Missions.
 * Reuses shared carFactory.makeCar for civilian cars, enforces safe following distance
 * (anti-clipping), guarantees max 1 STUBBORN car per wave (anti-deadlock), handles
 * auto-yield NORMAL cars, HONK-triggered STUBBORN yielding, contextual THANKS pop-ups,
 * blinking klakson hints after 1.5s, and soft collision bounce without Game Over.
 */

import { rand, pick, clamp, damp, canvasTex } from "../car/catalog.js";
import { FIREFIGHTER_CFG } from "./rescue-config.js";

const CIVILIAN_COLORS = [
  "#3b82f6",
  "#10b981",
  "#f59e0b",
  "#8b5cf6",
  "#ec4899",
  "#06b6d4",
  "#64748b",
  "#eab308"
];
const CIVILIAN_STYLES = ["racer", "racer", "buggy", "truck"];

export function createTrafficSystem(THREE, kit, carFactory, { scene }) {
  const { makeCar, spinWheels } = carFactory;

  let cars = [];
  let nextId = 1;
  let lastYieldedCar = null;
  let thanksPopups = [];

  // Shared floating badge textures (📣 Klakson hint & 👍❤️ Thanks feedback)
  const honkHintTex = canvasTex(
    128,
    128,
    (ctx, w, h) => {
      ctx.fillStyle = "#ef4444";
      ctx.beginPath();
      ctx.arc(w / 2, h / 2, 54, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 8;
      ctx.stroke();
      ctx.font = "bold 62px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("📣", w / 2, h / 2 + 4);
    },
    THREE
  );
  const honkHintMat = new THREE.SpriteMaterial({ map: honkHintTex, depthTest: false });

  const thanksTex = canvasTex(
    128,
    128,
    (ctx, w, h) => {
      ctx.fillStyle = "#10b981";
      ctx.beginPath();
      ctx.arc(w / 2, h / 2, 54, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#fef08a";
      ctx.lineWidth = 8;
      ctx.stroke();
      ctx.font = "bold 56px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("👍", w / 2, h / 2 + 2);
    },
    THREE
  );
  const thanksMat = new THREE.SpriteMaterial({ map: thanksTex, transparent: true, depthTest: false });

  function clear() {
    for (const c of cars) {
      scene.remove(c.mesh);
    }
    cars = [];
    lastYieldedCar = null;
    for (const p of thanksPopups) {
      scene.remove(p.sprite);
    }
    thanksPopups = [];
  }

  function spawnMissionTraffic(missionNumber = 1) {
    clear();
    const lanes = FIREFIGHTER_CFG.laneX;
    // Start spawning after station exit and stop well before TKP plaza so auto-park is clear
    const startZ = -40;
    const endZ = FIREFIGHTER_CFG.tkpTriggerZ + 38;
    const spacing = clamp(FIREFIGHTER_CFG.waveSpacing - Math.min(4, (missionNumber - 1) * 1.2), 21, 28);

    let waveIdx = 0;
    for (let z = startZ; z >= endZ; z -= spacing) {
      waveIdx++;
      // Spawn 1 or 2 cars per wave across the 3 lanes so there is ALWAYS maneuvering room
      const carCount = waveIdx % 3 === 0 ? 1 : 2;
      const laneOrder = [0, 1, 2].sort(() => Math.random() - 0.5).slice(0, carCount);

      // Guarantee AT MOST 1 STUBBORN car per wave (anti-deadlock contract)
      const hasStubborn = waveIdx >= 2 && (waveIdx % 2 === 0 || Math.random() < 0.45);
      const stubbornSlot = hasStubborn ? Math.floor(Math.random() * laneOrder.length) : -1;

      laneOrder.forEach((laneIndex, slotIdx) => {
        const isStubborn = slotIdx === stubbornSlot;
        const style = pick(CIVILIAN_STYLES);
        const primaryColor = isStubborn ? "#f97316" : pick(CIVILIAN_COLORS);
        const mesh = makeCar(
          {
            body: style,
            primaryColor,
            accentColor: isStubborn ? "#1e293b" : "#ffffff",
            wheelStyle: "standard",
            accessory: "none"
          },
          { flames: false, shadow: true }
        );
        mesh.scale.setScalar(0.86);

        // Attach hidden klakson hint sprite to stubborn cars
        let hintSprite = null;
        if (isStubborn) {
          hintSprite = new THREE.Sprite(honkHintMat);
          hintSprite.scale.set(2.3, 2.3, 1);
          hintSprite.position.set(0, 3.8, 0);
          hintSprite.visible = false;
          mesh.add(hintSprite);
        }

        const x = lanes[laneIndex];
        const carZ = z + rand(-3.5, 3.5);
        mesh.position.set(x, 0, carZ);
        scene.add(mesh);

        const baseSpeed = rand(4.8, 7.2);
        cars.push({
          id: nextId++,
          mesh,
          hintSprite,
          laneIndex,
          x,
          targetX: x,
          z: carZ,
          speed: baseSpeed,
          baseSpeed,
          behavior: isStubborn ? "STUBBORN" : "NORMAL",
          hasYielded: false,
          hasThanked: false,
          blockedTimer: 0,
          stubbornHintShown: false,
          hitCooldown: 0
        });
      });
    }
  }

  function pickYieldTargetX(car, truckX) {
    // Pull cleanly toward nearest road shoulder away from the firetruck
    if (car.laneIndex === 0) return -FIREFIGHTER_CFG.yieldShoulderX;
    if (car.laneIndex === 2) return FIREFIGHTER_CFG.yieldShoulderX;
    // Center lane moves away from the firetruck's X side
    return truckX >= 0 ? -FIREFIGHTER_CFG.yieldShoulderX : FIREFIGHTER_CFG.yieldShoulderX;
  }

  function triggerHonk(truckX, truckZ, onYielded) {
    let yieldedCount = 0;
    for (const c of cars) {
      const ahead = truckZ - c.z; // positive when car is ahead of truck (smaller Z)
      if (ahead < -2 || ahead > FIREFIGHTER_CFG.honkRadius) continue;
      if (c.behavior === "STUBBORN") {
        c.behavior = "YIELDING";
        c.targetX = pickYieldTargetX(c, truckX);
        c.hasYielded = true;
        c.blockedTimer = 0;
        if (c.hintSprite) c.hintSprite.visible = false;
        lastYieldedCar = c;
        yieldedCount++;
        onYielded?.(c, true);
      } else if (c.behavior === "NORMAL" && !c.hasYielded) {
        c.behavior = "YIELDING";
        c.targetX = pickYieldTargetX(c, truckX);
        c.hasYielded = true;
        lastYieldedCar = c;
        yieldedCount++;
        onYielded?.(c, false);
      }
    }
    return yieldedCount;
  }

  function triggerThanks() {
    if (!lastYieldedCar || lastYieldedCar.hasThanked) return null;
    lastYieldedCar.hasThanked = true;
    const sprite = new THREE.Sprite(thanksMat);
    sprite.scale.set(2.4, 2.4, 1);
    sprite.position.set(lastYieldedCar.x, 3.2, lastYieldedCar.z);
    scene.add(sprite);
    thanksPopups.push({
      sprite,
      age: 0,
      life: 1.35,
      car: lastYieldedCar
    });
    const pos = new THREE.Vector3(lastYieldedCar.x, 2.5, lastYieldedCar.z);
    lastYieldedCar = null;
    return { ok: true, position: pos };
  }

  function update(dt, elapsed, { truckX, truckZ, active, onYielded, onStubbornHint }) {
    let softCollision = null;

    // Group active cars roughly by X band to maintain safe following gaps (anti-clipping)
    for (let i = 0; i < cars.length; i++) {
      const c = cars[i];
      c.hitCooldown = Math.max(0, c.hitCooldown - dt);

      const ahead = truckZ - c.z; // > 0 means civilian car is in front of firetruck

      if (active) {
        // Normal cars automatically yield when firetruck approaches
        if (
          c.behavior === "NORMAL" &&
          ahead > 1 &&
          ahead < FIREFIGHTER_CFG.yieldRadius &&
          Math.abs(c.x - truckX) < 4.8
        ) {
          c.behavior = "YIELDING";
          c.targetX = pickYieldTargetX(c, truckX);
          c.hasYielded = true;
          lastYieldedCar = c;
          onYielded?.(c, false);
        }

        // Stubborn car hint: if firetruck is stuck behind >1.5s without honking, flash klakson icon
        if (c.behavior === "STUBBORN") {
          const behindStubborn = ahead > 2 && ahead < FIREFIGHTER_CFG.yieldRadius + 3 && Math.abs(c.x - truckX) < 3.4;
          if (behindStubborn) {
            c.blockedTimer += dt;
            if (c.blockedTimer >= FIREFIGHTER_CFG.stubbornHintDelay) {
              if (!c.stubbornHintShown) {
                c.stubbornHintShown = true;
                onStubbornHint?.(c);
              }
              if (c.hintSprite) {
                c.hintSprite.visible = true;
                const pulse = 1 + Math.sin(elapsed * 12) * 0.22;
                c.hintSprite.scale.set(2.3 * pulse, 2.3 * pulse, 1);
                c.hintSprite.position.y = 3.8 + Math.sin(elapsed * 8) * 0.28;
              }
            }
          } else {
            c.blockedTimer = Math.max(0, c.blockedTimer - dt * 0.8);
            if (c.hintSprite && ahead < -6) c.hintSprite.visible = false;
          }
        }
      }

      // Safe following distance check against any car directly ahead in the same lateral corridor
      let targetSpeed = c.behavior === "YIELDING" ? c.baseSpeed * 0.55 : c.baseSpeed;
      for (let j = 0; j < cars.length; j++) {
        if (i === j) continue;
        const other = cars[j];
        const gap = c.z - other.z; // > 0 when `other` is ahead of `c`
        if (gap > 0 && gap < FIREFIGHTER_CFG.minFollowGap && Math.abs(c.x - other.x) < 2.3) {
          targetSpeed = Math.min(targetSpeed, other.speed * 0.85);
          if (gap < 6.2) targetSpeed = Math.min(targetSpeed, 1.0);
        }
      }

      // Stop civilian cars safely before entering TKP plaza
      if (c.z <= FIREFIGHTER_CFG.tkpTriggerZ + 12) {
        targetSpeed = 0;
      }

      c.speed = damp(c.speed, targetSpeed, 3.2, dt);
      c.z -= c.speed * dt;
      const prevX = c.x;
      c.x = damp(c.x, c.targetX, c.behavior === "YIELDING" ? 3.8 : 2.5, dt);
      const lateralVel = dt > 0 ? (c.x - prevX) / dt : 0;

      c.mesh.position.set(c.x, 0, c.z);
      c.mesh.rotation.y = clamp(-lateralVel * 0.045, -0.28, 0.28);
      spinWheels(c.mesh, c.speed * dt);

      // Soft collision AABB check (no Game Over!)
      if (active && c.hitCooldown <= 0) {
        const dx = truckX - c.x;
        const dz = truckZ - c.z;
        if (Math.abs(dx) < 1.95 && Math.abs(dz) < 3.7) {
          c.hitCooldown = 0.65;
          const pushDir = dx >= 0 ? 1 : -1;
          // Nudge civilian car gently away too so player never gets wedged
          c.targetX = clamp(c.x - pushDir * 2.2, -FIREFIGHTER_CFG.yieldShoulderX, FIREFIGHTER_CFG.yieldShoulderX);
          if (c.behavior === "STUBBORN") {
            c.behavior = "YIELDING";
            if (c.hintSprite) c.hintSprite.visible = false;
          }
          softCollision = { hit: true, pushDir, car: c };
        }
      }
    }

    // Animate rising 👍 thanks popups
    for (let k = thanksPopups.length - 1; k >= 0; k--) {
      const p = thanksPopups[k];
      p.age += dt;
      if (p.age >= p.life) {
        scene.remove(p.sprite);
        thanksPopups.splice(k, 1);
        continue;
      }
      const frac = p.age / p.life;
      p.sprite.position.set(p.car.x, 3.1 + frac * 2.4, p.car.z);
      const s = 2.2 + Math.sin(frac * Math.PI) * 0.65;
      p.sprite.scale.set(s, s, 1);
    }

    return { softCollision };
  }

  function dispose() {
    clear();
    honkHintTex.dispose();
    honkHintMat.dispose();
    thanksTex.dispose();
    thanksMat.dispose();
  }

  return {
    spawnMissionTraffic,
    triggerHonk,
    triggerThanks,
    update,
    clear,
    dispose
  };
}
