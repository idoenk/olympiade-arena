/**
 * Configuration constants for Rescue Mission modes (Firefighter MVP, plus future Ambulance & Patwal).
 * Coordinate contract: straight city avenue running along -Z (forward = -Z, right = +X, up = +Y).
 */

export const RESCUE_MISSIONS = [
  {
    id: "firefighter",
    label: "Pemadam Kebakaran",
    icon: "🚒",
    requiredBody: "firetruck",
    requiredLabel: "Truk Pemadam",
    requiredCost: 260,
    available: true,
    badge: "Misi Aktif",
    desc: "Belah kemacetan kota dengan sirine & klakson, lalu semprot padamkan api di TKP!"
  },
  {
    id: "ambulance",
    label: "Misi Ambulans",
    icon: "🚑",
    requiredBody: "ambulance",
    requiredLabel: "Ambulans",
    requiredCost: 280,
    available: false,
    badge: "Segera Hadir",
    desc: "Jemput dan antar pasien dengan cepat & aman menuju rumah sakit."
  },
  {
    id: "patwal",
    label: "Patwal Pengawal",
    icon: "🚓",
    requiredBody: "police",
    requiredLabel: "Mobil Polisi",
    requiredCost: 240,
    available: false,
    badge: "Segera Hadir",
    desc: "Buka jalan dan kawal ambulans menembus kemacetan kota."
  }
];

export const FIREFIGHTER_CFG = {
  laneX: [-3.6, 0, 3.6],
  roadHalfWidth: 7.4,
  truckMaxX: 4.9,
  yieldShoulderX: 5.5,
  stationZ: 12,
  exitTargetZ: -15,
  exitDuration: 1.55,
  tkpTriggerZ: -312,
  tkpZ: -332,
  parkDuration: 1.85,
  parkSpot: { x: -2.2, z: -328.5, yaw: -0.78 },
  baseCruiseSpeed: 14.2,
  brakeSpeed: 5.2,
  steerSpeed: 9.2,
  softCrashFactor: 0.4,
  softCrashDuration: 0.45,
  yieldRadius: 21,
  honkRadius: 30,
  stubbornHintDelay: 1.5,
  thanksWindowSec: 2.35,
  minFollowGap: 11.5,
  waveSpacing: 26,
  coinsMissionComplete: 35,
  coinsPerThanks: 5,
  maxThanksBonusPerMission: 30,
  fireMaxHp: 100,
  sprayDps: 145,
  sprayHitRadius: 3.3
};

export const TKP_VARIANTS = [
  {
    id: "house",
    label: "Rumah Warga",
    icon: "🏠",
    wallColor: 0xfef3c7,
    roofColor: 0xc2410c,
    trimColor: 0x78350f,
    width: 11,
    height: 6.2,
    depth: 9,
    hotspots: [
      { x: -3.2, y: 2.4, z: -2.0 },
      { x: -3.2, y: 2.5, z: 2.2 },
      { x: -1.4, y: 5.4, z: 0.0 }
    ]
  },
  {
    id: "shop",
    label: "Toko Kelontong",
    icon: "🏪",
    wallColor: 0xe0f2fe,
    roofColor: 0x0284c7,
    trimColor: 0xf59e0b,
    width: 12.5,
    height: 7.0,
    depth: 10,
    hotspots: [
      { x: -3.8, y: 2.1, z: -2.6 },
      { x: -3.8, y: 2.2, z: 2.5 },
      { x: -3.6, y: 5.0, z: -1.2 },
      { x: -3.6, y: 5.0, z: 1.8 }
    ]
  },
  {
    id: "tower",
    label: "Gedung Bertingkat",
    icon: "🏢",
    wallColor: 0xdbeafe,
    roofColor: 0x334155,
    trimColor: 0x1e3a8a,
    width: 12,
    height: 10.2,
    depth: 11,
    hotspots: [
      { x: -3.6, y: 2.4, z: -2.4 },
      { x: -3.6, y: 2.4, z: 2.4 },
      { x: -3.6, y: 5.5, z: -2.0 },
      { x: -3.6, y: 5.5, z: 2.2 },
      { x: -3.2, y: 8.2, z: 0.0 }
    ]
  }
];

/**
 * Optional local recorded voice clips (.mp3/.ogg) under public/assets/audio/rescue/.
 * Keep arrays empty until real clips are added so zero 404 requests occur offline.
 * Example once recorded:
 *   honk: ["../assets/audio/rescue/honk-1.mp3", "../assets/audio/rescue/honk-2.mp3"],
 *   thanks: ["../assets/audio/rescue/thanks-1.mp3"],
 *   victory: ["../assets/audio/rescue/victory-1.mp3"]
 */
export const AUDIO_CLIP_MANIFEST = {
  honk: [],
  thanks: [],
  victory: []
};
