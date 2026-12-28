/**
 * Cinematic Street-Racing Post-Processing Pipeline (Three.js r174).
 * Stacks HDR RenderPass -> Screen-Space Wet Reflection Bounce -> UnrealBloomPass ->
 * Radial Speed Motion Blur + Nitro Chromatic Aberration + Filmic Color Grade & Vignette -> OutputPass.
 * Automatically bypasses to direct renderer.render() on Low/Medium quality tiers.
 */

import * as THREE from "three";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { ShaderPass } from "three/addons/postprocessing/ShaderPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";

/**
 * Lightweight Screen-Space Wet Road Reflection Pass (pre-Bloom HDR):
 * Samples mirrored scene luminance/color from above the horizon/road plane into the lower wet road
 * corridor with puddle-ripple distortion, so headlights, neon tunnels, skylines, and fires reflect
 * vividly on curved 3D wet asphalt and feed naturally into UnrealBloomPass.
 */
const WetSSRShader = {
  uniforms: {
    tDiffuse: { value: null },
    uWetStrength: { value: 0.0 },
    uHorizonY: { value: 0.49 },
    uTime: { value: 0.0 },
    uSpeed: { value: 0.0 }
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float uWetStrength;
    uniform float uHorizonY;
    uniform float uTime;
    uniform float uSpeed;
    varying vec2 vUv;

    float hash12(vec2 p) {
      vec3 p3 = fract(vec3(p.xyx) * 0.1031);
      p3 += dot(p3, p3.yzx + 33.33);
      return fract((p3.x + p3.y) * p3.z);
    }

    void main() {
      vec4 base = texture2D(tDiffuse, vUv);
      if (uWetStrength <= 0.01 || vUv.y >= uHorizonY) {
        gl_FragColor = base;
        return;
      }

      // Perspective corridor mask concentrated on road surface (avoids bleeding onto side HUD/sky)
      float distFromHorizon = clamp((uHorizonY - vUv.y) / max(0.05, uHorizonY), 0.0, 1.0);
      float roadHalfW = mix(0.18, 0.52, pow(distFromHorizon, 0.72));
      float centerDist = abs(vUv.x - 0.5);
      float corridor = 1.0 - smoothstep(roadHalfW * 0.55, roadHalfW * 1.12, centerDist);

      // Don't reflect onto already super-bright headlights/car tailglow or dark center car silhouette
      float luma = dot(base.rgb, vec3(0.2126, 0.7152, 0.0722));
      // Keep car region in immediate lower-center less washed out
      float carCut = smoothstep(0.06, 0.17, length((vUv - vec2(0.5, 0.24)) * vec2(1.4, 1.0)));

      // Organic puddle patchiness scrolling with road speed
      vec2 pUv = vec2(vUv.x * 7.5, vUv.y * 14.0 - uTime * (1.2 + uSpeed * 4.5));
      float ripple = sin(pUv.y * 5.2 + sin(pUv.x * 3.1)) * 0.0045 * distFromHorizon;
      float puddle = smoothstep(0.24, 0.72, 0.5 + 0.5 * sin(pUv.x * 1.3 + cos(pUv.y * 0.45)));
      float mask = corridor * mix(0.35, 1.0, puddle) * smoothstep(0.0, 0.16, distFromHorizon) * carCut;

      // Mirror vertical coordinate across horizon with grazing stretch
      float mirrorY = clamp(uHorizonY + (uHorizonY - vUv.y) * 1.08, 0.02, 0.98);
      vec3 refl = vec3(0.0);
      // 4-tap vertically streaked wet-asphalt reflection (authentic stretched street-light reflections!)
      refl += texture2D(tDiffuse, vec2(clamp(vUv.x + ripple, 0.01, 0.99), mirrorY)).rgb * 0.34;
      refl += texture2D(tDiffuse, vec2(clamp(vUv.x - ripple * 0.8, 0.01, 0.99), clamp(mirrorY + 0.045, 0.02, 0.98))).rgb * 0.30;
      refl += texture2D(tDiffuse, vec2(clamp(vUv.x + ripple * 1.4, 0.01, 0.99), clamp(mirrorY + 0.10, 0.02, 0.98))).rgb * 0.22;
      refl += texture2D(tDiffuse, vec2(clamp(vUv.x, 0.01, 0.99), clamp(mirrorY + 0.17, 0.02, 0.98))).rgb * 0.14;

      // Fresnel-like wet asphalt blend: stronger on dark asphalt & bright reflected light sources
      float reflLuma = dot(refl, vec3(0.2126, 0.7152, 0.0722));
      float fresnel = mix(0.22, 0.62, 1.0 - distFromHorizon);
      float strength = uWetStrength * mask * fresnel * (0.45 + 0.85 * smoothstep(0.25, 1.4, reflLuma));
      // Preserve dark asphalt depth while popping bright reflections
      vec3 mixed = mix(base.rgb, max(base.rgb * 0.75 + refl * 0.88, refl * 0.95), clamp(strength, 0.0, 0.68));
      // Subtle specular streak highlight
      mixed += refl * smoothstep(0.75, 2.0, reflLuma) * uWetStrength * mask * 0.26 * (1.0 - smoothstep(0.8, 2.0, luma));

      gl_FragColor = vec4(mixed, base.a);
    }
  `
};

/**
 * Heavy Street Racing Drama Final FX Pass:
 * 1. Radial Edge Speed Motion Blur (active from normal cruise speed, intense on Nitro)
 * 2. Subtle Chromatic Aberration during high-speed / Nitro boost
 * 3. Filmic Color Grading (contrast, saturation, biome shadow/highlight split-tone, vignette, micro-grain)
 */
const StreetCinematicShader = {
  uniforms: {
    tDiffuse: { value: null },
    uBlurAmount: { value: 0.0 },
    uChromaAmount: { value: 0.0 },
    uVignette: { value: 0.36 },
    uContrast: { value: 1.12 },
    uSaturation: { value: 1.14 },
    uShadowTint: { value: new THREE.Color(0x0c192c) },
    uHighlightTint: { value: new THREE.Color(0xfff1dc) },
    uTintStrength: { value: 0.18 },
    uTime: { value: 0.0 }
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float uBlurAmount;
    uniform float uChromaAmount;
    uniform float uVignette;
    uniform float uContrast;
    uniform float uSaturation;
    uniform vec3 uShadowTint;
    uniform vec3 uHighlightTint;
    uniform float uTintStrength;
    uniform float uTime;
    varying vec2 vUv;

    float randGrain(vec2 co) {
      return fract(sin(dot(co, vec2(12.9898, 78.233))) * 43758.5453);
    }

    void main() {
      vec2 center = vec2(0.5, 0.54);
      vec2 dir = vUv - center;
      float dist = length(dir);

      // Edge-weighted radial speed motion blur (keeps center car & track ahead sharp!)
      float edgeWeight = smoothstep(0.16, 0.72, dist);
      vec3 col = vec3(0.0);

      if (uBlurAmount > 0.002) {
        vec2 stepVec = dir * (uBlurAmount * edgeWeight * 0.068);
        // 7-tap radial streak
        col += texture2D(tDiffuse, vUv).rgb * 0.28;
        col += texture2D(tDiffuse, clamp(vUv - stepVec * 0.25, 0.002, 0.998)).rgb * 0.20;
        col += texture2D(tDiffuse, clamp(vUv - stepVec * 0.55, 0.002, 0.998)).rgb * 0.16;
        col += texture2D(tDiffuse, clamp(vUv - stepVec * 0.90, 0.002, 0.998)).rgb * 0.12;
        col += texture2D(tDiffuse, clamp(vUv - stepVec * 1.30, 0.002, 0.998)).rgb * 0.10;
        col += texture2D(tDiffuse, clamp(vUv - stepVec * 1.75, 0.002, 0.998)).rgb * 0.08;
        col += texture2D(tDiffuse, clamp(vUv - stepVec * 2.25, 0.002, 0.998)).rgb * 0.06;
      } else {
        col = texture2D(tDiffuse, vUv).rgb;
      }

      // Subtle nitro / high-speed chromatic aberration at frame edges
      if (uChromaAmount > 0.0005) {
        vec2 cOff = dir * (uChromaAmount * edgeWeight * 0.016);
        float r = texture2D(tDiffuse, clamp(vUv + cOff, 0.002, 0.998)).r;
        float b = texture2D(tDiffuse, clamp(vUv - cOff, 0.002, 0.998)).b;
        col.r = mix(col.r, r, 0.65);
        col.b = mix(col.b, b, 0.65);
      }

      // Filmic color grading (in linear HDR space before OutputPass ACES tone mapping)
      float luma = dot(col, vec3(0.2126, 0.7152, 0.0722));
      // Saturation boost
      col = mix(vec3(luma), col, uSaturation);
      // Contrast pivot around middle grey (0.18 in linear space)
      col = max(vec3(0.0), (col - 0.18) * uContrast + 0.18);
      // Cinema shadow/highlight split-toning
      float shadowMask = 1.0 - smoothstep(0.0, 0.42, luma);
      float hiMask = smoothstep(0.35, 1.35, luma);
      col = mix(col, col * (0.75 + uShadowTint * 0.75), shadowMask * uTintStrength);
      col = mix(col, col * (0.85 + uHighlightTint * 0.35), hiMask * uTintStrength);

      // Dramatic street-racing vignette
      float vig = 1.0 - smoothstep(0.34, 0.96, dist) * uVignette;
      col *= vig;

      // Ultra-subtle film micro-grain to eliminate sky/fog banding
      float g = (randGrain(vUv * 420.0 + fract(uTime * 3.7)) - 0.5) * 0.012;
      col = max(vec3(0.0), col + g);

      gl_FragColor = vec4(col, 1.0);
    }
  `
};

export const BIOME_COLOR_GRADES = {
  garage: {
    bloomStrength: 0.28,
    bloomRadius: 0.4,
    bloomThreshold: 0.9,
    contrast: 1.12,
    saturation: 1.12,
    vignette: 0.34,
    shadowTint: 0x161233,
    highlightTint: 0xffe9c2,
    tintStrength: 0.16,
    exposure: 1.06
  },
  jungle: {
    bloomStrength: 0.44,
    bloomRadius: 0.5,
    bloomThreshold: 0.86,
    contrast: 1.14,
    saturation: 1.16,
    vignette: 0.32,
    shadowTint: 0x0b261e,
    highlightTint: 0xffeec2,
    tintStrength: 0.18,
    exposure: 1.04
  },
  desert: {
    bloomStrength: 0.52,
    bloomRadius: 0.55,
    bloomThreshold: 0.84,
    contrast: 1.16,
    saturation: 1.15,
    vignette: 0.36,
    shadowTint: 0x2a1410,
    highlightTint: 0xffd59a,
    tintStrength: 0.22,
    exposure: 1.05
  },
  beach: {
    bloomStrength: 0.46,
    bloomRadius: 0.5,
    bloomThreshold: 0.88,
    contrast: 1.12,
    saturation: 1.18,
    vignette: 0.28,
    shadowTint: 0x082a42,
    highlightTint: 0xfff5d6,
    tintStrength: 0.16,
    exposure: 1.04
  },
  volcano: {
    bloomStrength: 0.82,
    bloomRadius: 0.62,
    bloomThreshold: 0.72,
    contrast: 1.2,
    saturation: 1.22,
    vignette: 0.44,
    shadowTint: 0x1c080a,
    highlightTint: 0xff9b54,
    tintStrength: 0.25,
    exposure: 1.06
  },
  castle: {
    bloomStrength: 0.78,
    bloomRadius: 0.6,
    bloomThreshold: 0.72,
    contrast: 1.18,
    saturation: 1.18,
    vignette: 0.44,
    shadowTint: 0x14082b,
    highlightTint: 0xd9c2ff,
    tintStrength: 0.24,
    exposure: 1.12
  },
  snow: {
    bloomStrength: 0.45,
    bloomRadius: 0.5,
    bloomThreshold: 0.88,
    contrast: 1.13,
    saturation: 1.12,
    vignette: 0.3,
    shadowTint: 0x0c2142,
    highlightTint: 0xe6f4ff,
    tintStrength: 0.18,
    exposure: 1.0
  },
  city: {
    bloomStrength: 0.88,
    bloomRadius: 0.62,
    bloomThreshold: 0.7,
    contrast: 1.22,
    saturation: 1.24,
    vignette: 0.45,
    shadowTint: 0x081a38,
    highlightTint: 0xff9ad5,
    tintStrength: 0.24,
    exposure: 1.14
  },
  crystal: {
    bloomStrength: 0.9,
    bloomRadius: 0.65,
    bloomThreshold: 0.68,
    contrast: 1.2,
    saturation: 1.24,
    vignette: 0.44,
    shadowTint: 0x190838,
    highlightTint: 0xf5b8ff,
    tintStrength: 0.24,
    exposure: 1.12
  },
  rescue: {
    bloomStrength: 0.56,
    bloomRadius: 0.52,
    bloomThreshold: 0.82,
    contrast: 1.14,
    saturation: 1.15,
    vignette: 0.32,
    shadowTint: 0x0e1d30,
    highlightTint: 0xffe8c4,
    tintStrength: 0.17,
    exposure: 1.05
  }
};

export function createPostPipeline(renderer, scene, camera, initialPreset) {
  let preset = initialPreset;
  let composer = null;
  let renderPass = null;
  let wetPass = null;
  let bloomPass = null;
  let gradePass = null;
  let outputPass = null;
  let width = 1;
  let height = 1;
  let currentGrade = BIOME_COLOR_GRADES.garage;

  function ensureComposer() {
    if (composer) return;
    const rt = new THREE.WebGLRenderTarget(Math.max(1, width), Math.max(1, height), {
      type: THREE.HalfFloatType,
      samples: 0
    });
    composer = new EffectComposer(renderer, rt);
    renderPass = new RenderPass(scene, camera);
    wetPass = new ShaderPass(WetSSRShader);
    bloomPass = new UnrealBloomPass(
      new THREE.Vector2(Math.max(1, width), Math.max(1, height)),
      0.55,
      0.55,
      0.78
    );
    gradePass = new ShaderPass(StreetCinematicShader);
    outputPass = new OutputPass();

    composer.addPass(renderPass);
    composer.addPass(wetPass);
    composer.addPass(bloomPass);
    composer.addPass(gradePass);
    composer.addPass(outputPass);
    applyGrade(currentGrade);
  }

  function applyGrade(gradeCfg) {
    currentGrade = gradeCfg || BIOME_COLOR_GRADES.garage;
    renderer.toneMappingExposure = currentGrade.exposure ?? 1.06;
    if (bloomPass) {
      bloomPass.strength = currentGrade.bloomStrength ?? 0.55;
      bloomPass.radius = currentGrade.bloomRadius ?? 0.52;
      bloomPass.threshold = currentGrade.bloomThreshold ?? 0.8;
    }
    if (gradePass) {
      const u = gradePass.uniforms;
      u.uContrast.value = currentGrade.contrast ?? 1.14;
      u.uSaturation.value = currentGrade.saturation ?? 1.16;
      u.uVignette.value = currentGrade.vignette ?? 0.36;
      u.uShadowTint.value.setHex(currentGrade.shadowTint ?? 0x0c192c);
      u.uHighlightTint.value.setHex(currentGrade.highlightTint ?? 0xfff1dc);
      u.uTintStrength.value = currentGrade.tintStrength ?? 0.18;
    }
  }

  function setPreset(nextPreset) {
    preset = nextPreset;
    if (preset.postFX) {
      ensureComposer();
      setSize(width, height);
      applyGrade(currentGrade);
    }
  }

  function setSize(w, h) {
    width = Math.max(1, Math.floor(w));
    height = Math.max(1, Math.floor(h));
    if (composer && preset?.postFX) {
      composer.setPixelRatio(Math.min(window.devicePixelRatio || 1, preset.pixelRatioCap || 1.5));
      composer.setSize(width, height);
      bloomPass?.setSize(width, height);
    }
  }

  function setBiomeGrade(key) {
    applyGrade(BIOME_COLOR_GRADES[key] || BIOME_COLOR_GRADES.garage);
  }

  function render({
    speedNorm = 0,
    nitroFactor = 0,
    wetStrength = 0,
    horizonY = 0.49,
    time = 0,
    inRace = false
  } = {}) {
    if (!preset?.postFX) {
      renderer.render(scene, camera);
      return;
    }
    ensureComposer();

    // Update Wet SSR bounce uniform
    wetPass.enabled = Boolean(preset.ssrWet && wetStrength > 0.02);
    if (wetPass.enabled) {
      wetPass.uniforms.uWetStrength.value = wetStrength;
      wetPass.uniforms.uHorizonY.value = horizonY;
      wetPass.uniforms.uTime.value = time;
      wetPass.uniforms.uSpeed.value = speedNorm;
    }

    bloomPass.enabled = Boolean(preset.bloom);

    // Heavy Street Racing Drama: edge motion blur starts noticeably at normal speed & surges on Nitro
    const blur = preset.motionBlur && inRace
      ? Math.min(1.0, Math.max(0.0, speedNorm * 0.44 + nitroFactor * 0.56))
      : 0.0;
    const chroma = preset.motionBlur && inRace
      ? Math.min(1.0, Math.max(0.0, (speedNorm - 0.55) * 0.4 + nitroFactor * 0.85))
      : 0.0;

    gradePass.enabled = Boolean(preset.colorGrade || preset.motionBlur);
    gradePass.uniforms.uBlurAmount.value = blur;
    gradePass.uniforms.uChromaAmount.value = chroma;
    gradePass.uniforms.uTime.value = time;

    composer.render();
  }

  function dispose() {
    bloomPass?.dispose?.();
    composer?.dispose?.();
    composer = null;
  }

  if (preset?.postFX) {
    ensureComposer();
  }

  return {
    setPreset,
    setSize,
    setBiomeGrade,
    render,
    dispose
  };
}
