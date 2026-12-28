/**
 * Shared 3D Graphics Quality Manager (Auto / Rendah / Sedang / Tinggi).
 * Persists user preference in localStorage and detects software WebGL or mobile GPUs
 * so low-end tablets and headless Chromium stay smooth while desktop GPUs unlock full FX.
 */

const STORAGE_KEY = "oa_3d_quality_v1";

export const QUALITY_CHOICES = [
  { id: "auto", label: "Auto", shortLabel: "Auto" },
  { id: "low", label: "Rendah", shortLabel: "Rendah" },
  { id: "medium", label: "Sedang", shortLabel: "Sedang" },
  { id: "high", label: "Tinggi", shortLabel: "Tinggi" }
];

export const QUALITY_PRESETS = {
  low: {
    tier: "low",
    label: "Rendah",
    pixelRatioCap: 1.0,
    anisotropy: 1,
    usePBR: true,
    useEnvMap: false,
    useHDRI: false,
    useClearcoat: false,
    useNormalRoughMaps: false,
    shadows: false,
    shadowSize: 0,
    translucency: false,
    planarReflection: false,
    ssrWet: false,
    postFX: false,
    bloom: false,
    motionBlur: false,
    colorGrade: false,
    extraParticles: false
  },
  medium: {
    tier: "medium",
    label: "Sedang",
    pixelRatioCap: 1.5,
    anisotropy: 4,
    usePBR: true,
    useEnvMap: true,
    useHDRI: true,
    useClearcoat: true,
    useNormalRoughMaps: true,
    shadows: true,
    shadowSize: 1024,
    translucency: true,
    planarReflection: false,
    ssrWet: false,
    postFX: false,
    bloom: false,
    motionBlur: false,
    colorGrade: false,
    extraParticles: true
  },
  high: {
    tier: "high",
    label: "Tinggi",
    pixelRatioCap: 1.85,
    anisotropy: 8,
    usePBR: true,
    useEnvMap: true,
    useHDRI: true,
    useClearcoat: true,
    useNormalRoughMaps: true,
    shadows: true,
    shadowSize: 2048,
    translucency: true,
    planarReflection: true,
    ssrWet: true,
    postFX: true,
    bloom: true,
    motionBlur: true,
    colorGrade: true,
    extraParticles: true
  }
};

export function getSavedQualityChoice() {
  try {
    const val = localStorage.getItem(STORAGE_KEY);
    if (val === "auto" || val === "low" || val === "medium" || val === "high") return val;
  } catch {
    // Ignore storage restriction
  }
  return "auto";
}

export function setSavedQualityChoice(choice) {
  const safe =
    choice === "low" || choice === "medium" || choice === "high" || choice === "auto"
      ? choice
      : "auto";
  try {
    localStorage.setItem(STORAGE_KEY, safe);
  } catch {
    // Ignore storage restriction
  }
  window.dispatchEvent(new CustomEvent("oa:quality-change", { detail: { choice: safe } }));
  return safe;
}

export function isSoftwareWebGL(renderer) {
  try {
    const gl = renderer?.getContext?.();
    if (!gl) return false;
    const dbg = gl.getExtension("WEBGL_debug_renderer_info");
    const rawRenderer = dbg ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || "") : "";
    const rawVendor = dbg ? String(gl.getParameter(dbg.UNMASKED_VENDOR_WEBGL) || "") : "";
    const gpu = `${rawVendor} ${rawRenderer}`.toLowerCase();
    return (
      gpu.includes("swiftshader") ||
      gpu.includes("llvmpipe") ||
      gpu.includes("software") ||
      gpu.includes("microsoft basic render") ||
      gpu.includes("mesa offscreen")
    );
  } catch {
    return false;
  }
}

export function detectAutoTier(renderer) {
  try {
    if (isSoftwareWebGL(renderer)) return "low";
    const gl = renderer?.getContext?.();
    if (gl) {
      const dbg = gl.getExtension("WEBGL_debug_renderer_info");
      const rawRenderer = dbg ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || "") : "";
      const rawVendor = dbg ? String(gl.getParameter(dbg.UNMASKED_VENDOR_WEBGL) || "") : "";
      const gpu = `${rawVendor} ${rawRenderer}`.toLowerCase();
      // Mobile / low-power embedded GPUs default to medium for solid 60fps
      const coarse =
        typeof window.matchMedia === "function" && window.matchMedia("(pointer: coarse)").matches;
      const cores = navigator.hardwareConcurrency || 4;
      const mem = navigator.deviceMemory || 8;
      if (coarse || cores <= 4 || mem <= 4) {
        return "medium";
      }
      if (gpu.includes("mali-g5") || gpu.includes("adreno (tm) 5") || gpu.includes("adreno 61")) {
        return "medium";
      }
    }
  } catch {
    // Fallback safely
  }
  return "high";
}

export function resolveQualityPreset(renderer, choice = getSavedQualityChoice()) {
  const sw = isSoftwareWebGL(renderer);
  const tier = choice === "auto" ? detectAutoTier(renderer) : choice;
  const preset = QUALITY_PRESETS[tier] || QUALITY_PRESETS.medium;
  return {
    choice,
    ...preset,
    pixelRatioCap: sw && tier === "low" ? 0.65 : preset.pixelRatioCap
  };
}
