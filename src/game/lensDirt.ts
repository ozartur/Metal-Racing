import * as THREE from 'three';
import type { EnvironmentBiome, PlanetConfig } from './types';

export type LensProfileId =
  | 'desert_dust'
  | 'volcanic_ash'
  | 'snow_ice'
  | 'rain_wet'
  | 'industrial_mud'
  | 'cosmic_crystal';

export interface LensProfileConfig {
  id: LensProfileId;
  /** Subtle organic dried film & dust haze weight (R channel). */
  filmWeight: number;
  /** Dynamic gameplay-driven splatter micro-speck weight (G channel). */
  splatterWeight: number;
  /** Fine micro-scratches & soft hexagonal bokeh glints weight (B channel). */
  streakWeight: number;
  /** Hard cap gain keeping maximum optical visibility subtle (<= 0.15). */
  maxOpacity: number;
  /** Subtle biome tint for real scene / streetlamp catchlights (RGB 0..1). */
  tint: readonly [number, number, number];
  /** Tint for dynamic road splatter kicked up by rivals/off-road/puddles (RGB 0..1). */
  splatterTint: readonly [number, number, number];
  /** True on wet/snow/fog tracks where fast driving kicks up fine moisture spray. */
  isWetBiome: boolean;
}

const PROFILE_CONFIGS: Record<LensProfileId, LensProfileConfig> = {
  desert_dust: {
    id: 'desert_dust',
    filmWeight: 1.0,
    splatterWeight: 1.0,
    streakWeight: 0.92,
    maxOpacity: 0.22,
    tint: [1.0, 0.58, 0.28], // Warm amber-crimson dust glow
    splatterTint: [0.92, 0.52, 0.24],
    isWetBiome: false,
  },
  volcanic_ash: {
    id: 'volcanic_ash',
    filmWeight: 1.0,
    splatterWeight: 1.0,
    streakWeight: 0.9,
    maxOpacity: 0.22,
    tint: [1.0, 0.42, 0.22], // Warm amber / crimson volcanic ash
    splatterTint: [0.78, 0.34, 0.2],
    isWetBiome: false,
  },
  snow_ice: {
    id: 'snow_ice',
    filmWeight: 0.96,
    splatterWeight: 1.0,
    streakWeight: 0.94,
    maxOpacity: 0.22,
    tint: [0.68, 0.92, 1.0], // Cool cyan-white frost condensation
    splatterTint: [0.8, 0.95, 1.0],
    isWetBiome: true,
  },
  rain_wet: {
    id: 'rain_wet',
    filmWeight: 0.9,
    splatterWeight: 1.0,
    streakWeight: 0.92,
    maxOpacity: 0.22,
    tint: [0.74, 0.92, 1.0], // Cool moisture mist
    splatterTint: [0.78, 0.92, 1.0],
    isWetBiome: true,
  },
  industrial_mud: {
    id: 'industrial_mud',
    filmWeight: 0.96,
    splatterWeight: 1.0,
    streakWeight: 0.88,
    maxOpacity: 0.2,
    tint: [1.0, 0.72, 0.42],
    splatterTint: [0.72, 0.54, 0.34],
    isWetBiome: false,
  },
  cosmic_crystal: {
    id: 'cosmic_crystal',
    filmWeight: 0.88,
    splatterWeight: 0.94,
    streakWeight: 0.98,
    maxOpacity: 0.22,
    tint: [0.7, 0.92, 1.0],
    splatterTint: [0.76, 0.9, 1.0],
    isWetBiome: false,
  },
};

const BIOME_TO_LENS_PROFILE: Record<EnvironmentBiome, LensProfileId> = {
  industrial: 'industrial_mud',
  cliffs: 'desert_dust',
  snow: 'snow_ice',
  forest: 'rain_wet',
  city: 'rain_wet',
  desert: 'desert_dust',
  crater_colony: 'snow_ice',
  orbital_ring: 'snow_ice',
  helium_mines: 'snow_ice',
  polar_ice: 'snow_ice',
  lava_tubes: 'volcanic_ash',
  radar_array: 'snow_ice',
  spaceport_dock: 'industrial_mud',
  mare_dunes: 'desert_dust',
  mars_volcano: 'volcanic_ash',
  mars_biodomes: 'rain_wet',
  mars_rift: 'desert_dust',
  mars_forge: 'volcanic_ash',
  mars_elevator: 'industrial_mud',
  mars_dustsea: 'desert_dust',
  mars_polar: 'snow_ice',
  kronos_citadel: 'cosmic_crystal',
  kronos_rings: 'snow_ice',
  kronos_storm: 'rain_wet',
  kronos_hyperrail: 'cosmic_crystal',
  kronos_dock: 'industrial_mud',
  kronos_prism: 'cosmic_crystal',
  kronos_turbine: 'volcanic_ash',
  kronos_voidgate: 'cosmic_crystal',
};

const TRACK_LENS_OVERRIDES: Partial<Record<string, LensProfileId>> = {
  // Olympus Caldera & Caldera tracks -> cool cyan-white frost condensation & moisture mist
  new_mojave: 'snow_ice',
  caldera_foundry: 'snow_ice',
  // Volcanic / Desert / Phobos canyon tracks -> warm amber-crimson volcanic ash & fine dust
  ares_olympus_boss: 'volcanic_ash',
  phobos_plains: 'desert_dust',
  phobos_plains_rev: 'desert_dust',
  marineris_rift: 'volcanic_ash',
  marineris_rift_rev: 'volcanic_ash',
  iron_foundry: 'volcanic_ash',
  iron_foundry_rev: 'volcanic_ash',
  obsidian_core: 'volcanic_ash',
  red_dust_storm: 'desert_dust',
  saguaro_dunes: 'desert_dust',
  rust_gorge: 'desert_dust',
  // Ice / Night / Luna tracks -> cool cyan-white frost condensation & moisture mist
  aegir_ice_canyon: 'snow_ice',
  frost_pines: 'snow_ice',
  cryo_spire: 'snow_ice',
  midnight_glacier: 'snow_ice',
  shackleton_ice: 'snow_ice',
  cryo_rift: 'snow_ice',
  tharsis_frost: 'snow_ice',
  tharsis_frost_rev: 'snow_ice',
  kronos_ice_ring: 'snow_ice',
  kronos_frost_shard: 'snow_ice',
  kronos_cryo_comet: 'snow_ice',
  luna_crater: 'snow_ice',
  luna_citadel_boss: 'snow_ice',
  fog_downtown: 'rain_wet',
  neon_metropolis: 'rain_wet',
  mist_timberline: 'rain_wet',
  terra_apex_boss: 'rain_wet',
};

export function resolveLensProfile(planet: PlanetConfig | undefined): LensProfileConfig {
  if (!planet) return PROFILE_CONFIGS.snow_ice;

  let id: LensProfileId | undefined = TRACK_LENS_OVERRIDES[planet.id];
  if (!id) {
    const pid = planet.id.toLowerCase();
    if (pid.includes('caldera') || pid.includes('luna') || pid.includes('glacius') || pid.includes('frost') || pid.includes('ice') || pid.includes('cryo')) {
      id = 'snow_ice';
    } else if (planet.worldId === 'glacius_vii' || planet.worldId === 'luna_ix' || planet.weather === 'blizzard') {
      id = 'snow_ice';
    } else if (pid.includes('phobos') || pid.includes('desert') || pid.includes('dune') || pid.includes('canyon') || planet.weather === 'sandstorm') {
      id = 'desert_dust';
    } else if (planet.worldId === 'ares_iv' || pid.includes('volcan') || pid.includes('magma') || pid.includes('lava')) {
      id = 'volcanic_ash';
    } else if (planet.timeOfDay === 'night') {
      id = 'snow_ice';
    } else if (planet.envBiome && BIOME_TO_LENS_PROFILE[planet.envBiome]) {
      id = BIOME_TO_LENS_PROFILE[planet.envBiome];
    } else if (planet.worldId === 'kronos_v') {
      id = 'cosmic_crystal';
    } else {
      id = 'industrial_mud';
    }
  }

  const base = PROFILE_CONFIGS[id];
  if (planet.weather === 'fog' || planet.weather === 'blizzard') {
    return { ...base, isWetBiome: true, maxOpacity: 0.22 };
  }
  return base;
}

// Fast deterministic PRNG (Mulberry32)
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Fast smooth 2D hash value noise for organic multi-scale fractal lens films & irregular splatter
function makeValueNoise(seed: number) {
  const s = seed >>> 0;
  const hash = (ix: number, iy: number): number => {
    let h = Math.imul(ix, 374761393) + Math.imul(iy, 668265263) + Math.imul(s, 1442695041);
    h = (h ^ (h >>> 13)) | 0;
    h = Math.imul(h, 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  };

  const sample = (x: number, y: number): number => {
    const ix = Math.floor(x);
    const iy = Math.floor(y);
    const fx = x - ix;
    const fy = y - iy;
    const ux = fx * fx * (3 - 2 * fx);
    const uy = fy * fy * (3 - 2 * fy);
    const a = hash(ix, iy);
    const b = hash(ix + 1, iy);
    const c = hash(ix, iy + 1);
    const d = hash(ix + 1, iy + 1);
    return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
  };

  const fbm = (x: number, y: number, octaves: number): number => {
    let sum = 0;
    let amp = 0.5;
    let freq = 1.0;
    let norm = 0;
    for (let i = 0; i < octaves; i++) {
      sum += amp * sample(x * freq, y * freq);
      norm += amp;
      amp *= 0.5;
      freq *= 2.04;
    }
    return sum / norm;
  };

  return { fbm };
}

const PROFILE_SEEDS: Record<LensProfileId, number> = {
  desert_dust: 0x1a7f3e91,
  volcanic_ash: 0x4e2b8c17,
  snow_ice: 0x9c3d51a5,
  rain_wet: 0x72b6f043,
  industrial_mud: 0x3f88d219,
  cosmic_crystal: 0xd541a82b,
};

/**
 * Guarantees central 50% of the screen (normalized radius <= 0.25) stays 100% crystal clear,
 * smoothly ramping organic lens optics into the outer 50% periphery and corners.
 */
function outerMask(nx: number, ny: number): number {
  const dx = nx - 0.5;
  const dy = ny - 0.5;
  const dist = Math.hypot(dx * 0.96, dy * 1.04);
  if (dist <= 0.25) return 0;
  const t = Math.min(1, (dist - 0.25) / 0.32);
  return t * t * (3 - 2 * t);
}

/**
 * Generates an RGB-packed organic lens optics CanvasTexture (ZERO circular arcs/bubbles!):
 * - R: multi-scale domain-warped fBM fractal film (irregular volcanic ash, fine dust, or frost condensation)
 * - G: dynamic irregular high-frequency ridged splatter & wind-streaked micro-specks (shoulder/drafting)
 * - B: soft horizontal anamorphic glare streaks & fine optical coating micro-scratches
 */
function buildLensTextureForProfile(profileId: LensProfileId): THREE.CanvasTexture {
  const SIZE = 512; // 512x512 silky bilinear upsampled organic noise — instant init, zero GPU bandwidth spike
  const seed = PROFILE_SEEDS[profileId];
  const rand = mulberry32(seed ^ 0x55aa55aa);
  const nFilm = makeValueNoise(seed);
  const nWarp = makeValueNoise(seed + 131);
  const nSplat = makeValueNoise(seed + 919);

  // Layer B: Micro-scratches & soft hexagonal bokeh drawn with strokes/polygons ONLY (zero circles!)
  const bCanvas = document.createElement('canvas');
  bCanvas.width = SIZE;
  bCanvas.height = SIZE;
  const bCtx = bCanvas.getContext('2d')!;
  bCtx.fillStyle = '#000';
  bCtx.fillRect(0, 0, SIZE, SIZE);
  bCtx.globalCompositeOperation = 'lighter';

  const pickOuter = (minMask = 0.14): [number, number, number] => {
    for (let k = 0; k < 20; k++) {
      const nx = rand();
      const ny = rand();
      const m = outerMask(nx, ny);
      if (m >= minMask) return [nx * SIZE, ny * SIZE, m];
    }
    const ang = rand() * Math.PI * 2;
    const rad = 0.36 + rand() * 0.22;
    const nx = Math.min(0.98, Math.max(0.02, 0.5 + Math.cos(ang) * rad));
    const ny = Math.min(0.98, Math.max(0.02, 0.5 + Math.sin(ang) * rad));
    return [nx * SIZE, ny * SIZE, outerMask(nx, ny)];
  };

  // Fine directional optical micro-scratches (tapered hairlines)
  const scratchCount = profileId === 'cosmic_crystal' ? 76 : profileId === 'industrial_mud' ? 68 : 54;
  for (let i = 0; i < scratchCount; i++) {
    const [x, y, m] = pickOuter(0.16);
    const len = 14 + rand() * 76;
    // Slight brushed wipe bias
    const ang = (rand() - 0.5) * Math.PI * 1.4;
    const ex = x + Math.cos(ang) * len;
    const ey = y + Math.sin(ang) * len;
    const alpha = (0.06 + rand() * 0.18) * m;
    const g = bCtx.createLinearGradient(x, y, ex, ey);
    g.addColorStop(0, 'rgba(255,255,255,0)');
    g.addColorStop(0.5, `rgba(255,255,255,${alpha.toFixed(4)})`);
    g.addColorStop(1, 'rgba(255,255,255,0)');
    bCtx.strokeStyle = g;
    bCtx.lineWidth = 0.5 + rand() * 0.85;
    bCtx.beginPath();
    bCtx.moveTo(x, y);
    bCtx.lineTo(ex, ey);
    bCtx.stroke();
  }

  // Soft horizontal anamorphic glare streaks along outer upper/lower edges (zero circles!)
  for (let i = 0; i < 16; i++) {
    const [x, y, m] = pickOuter(0.28);
    const halfLen = 42 + rand() * 110;
    const thick = 2.0 + rand() * 7.5;
    const alpha = (0.09 + rand() * 0.16) * m;
    const ag = bCtx.createLinearGradient(x - halfLen, y, x + halfLen, y);
    ag.addColorStop(0, 'rgba(255,255,255,0)');
    ag.addColorStop(0.5, `rgba(255,255,255,${alpha.toFixed(4)})`);
    ag.addColorStop(1, 'rgba(255,255,255,0)');
    bCtx.strokeStyle = ag;
    bCtx.lineWidth = thick;
    bCtx.beginPath();
    bCtx.moveTo(x - halfLen, y);
    bCtx.lineTo(x + halfLen, y);
    bCtx.stroke();
  }

  // Sparse soft 6-sided hexagonal bokeh glints along extreme outer corners (strictly polygons, zero arcs)
  const hexCount = profileId === 'cosmic_crystal' ? 16 : 10;
  for (let i = 0; i < hexCount; i++) {
    const [x, y, m] = pickOuter(0.45);
    const r = 10 + rand() * 22;
    const rot = rand() * (Math.PI / 3);
    const alpha = (0.05 + rand() * 0.1) * m;
    bCtx.save();
    bCtx.translate(x, y);
    bCtx.rotate(rot);
    bCtx.beginPath();
    for (let s = 0; s < 6; s++) {
      const a = (s * Math.PI) / 3;
      const px = Math.cos(a) * r;
      const py = Math.sin(a) * r;
      if (s === 0) bCtx.moveTo(px, py);
      else bCtx.lineTo(px, py);
    }
    bCtx.closePath();
    const hg = bCtx.createLinearGradient(-r, -r, r, r);
    hg.addColorStop(0, `rgba(255,255,255,${(alpha * 0.9).toFixed(4)})`);
    hg.addColorStop(0.5, `rgba(255,255,255,${(alpha * 0.25).toFixed(4)})`);
    hg.addColorStop(1, `rgba(255,255,255,${(alpha * 0.75).toFixed(4)})`);
    bCtx.fillStyle = hg;
    bCtx.fill();
    bCtx.restore();
  }

  const bData = bCtx.getImageData(0, 0, SIZE, SIZE).data;

  // Dynamic irregular wind-streaked micro-specks painted via tapered diagonal strokes into G channel
  const sCanvas = document.createElement('canvas');
  sCanvas.width = SIZE;
  sCanvas.height = SIZE;
  const sCtx = sCanvas.getContext('2d')!;
  sCtx.fillStyle = '#000';
  sCtx.fillRect(0, 0, SIZE, SIZE);
  sCtx.globalCompositeOperation = 'lighter';

  const streakCount = profileId === 'desert_dust' || profileId === 'industrial_mud' ? 420 : 360;
  for (let i = 0; i < streakCount; i++) {
    const [x, y, m] = pickOuter(0.10);
    const dx = x - SIZE * 0.5;
    const dy = y - SIZE * 0.5;
    const ang = Math.atan2(dy, dx) + (rand() - 0.5) * 0.22;
    const len = 3 + Math.pow(rand(), 2.1) * (profileId === 'rain_wet' || profileId === 'snow_ice' ? 26 : 12);
    const alpha = (0.14 + rand() * 0.34) * m;
    const ex = x + Math.cos(ang) * len;
    const ey = y + Math.sin(ang) * len;
    const sg = sCtx.createLinearGradient(x, y, ex, ey);
    sg.addColorStop(0, `rgba(255,255,255,${alpha.toFixed(4)})`);
    sg.addColorStop(0.35, `rgba(255,255,255,${(alpha * 0.65).toFixed(4)})`);
    sg.addColorStop(1, 'rgba(255,255,255,0)');
    sCtx.strokeStyle = sg;
    sCtx.lineWidth = 0.7 + rand() * (profileId === 'industrial_mud' ? 2.4 : 1.6);
    sCtx.lineCap = 'butt';
    sCtx.beginPath();
    sCtx.moveTo(x, y);
    sCtx.lineTo(ex, ey);
    sCtx.stroke();
  }
  const sData = sCtx.getImageData(0, 0, SIZE, SIZE).data;

  // Combine organic multi-scale domain-warped fBM (R), irregular fractal splatter + micro-streaks (G), scratches/hex bokeh (B)
  const outCanvas = document.createElement('canvas');
  outCanvas.width = SIZE;
  outCanvas.height = SIZE;
  const outCtx = outCanvas.getContext('2d')!;
  const outImg = outCtx.createImageData(SIZE, SIZE);
  const dst = outImg.data;

  const isCoarseFilm = profileId === 'desert_dust' || profileId === 'industrial_mud' || profileId === 'volcanic_ash';
  const filmScale = isCoarseFilm ? 6.5 : 5.2;
  const splatScale = 18.0;

  for (let py = 0; py < SIZE; py++) {
    const ny = py / SIZE;
    for (let px = 0; px < SIZE; px++) {
      const nx = px / SIZE;
      const idx = (py * SIZE + px) * 4;
      const m = outerMask(nx, ny);
      if (m <= 0) {
        dst[idx] = 0;
        dst[idx + 1] = 0;
        dst[idx + 2] = 0;
        dst[idx + 3] = 255;
        continue;
      }

      // Domain-warped organic volcanic ash / frost condensation film (zero geometric circles)
      const wx = nWarp.fbm(nx * 4.0 + 3.1, ny * 4.0 + 1.7, 3) - 0.5;
      const wy = nWarp.fbm(nx * 4.0 + 8.3, ny * 4.0 + 5.9, 3) - 0.5;
      const filmBase = nFilm.fbm((nx + wx * 0.26) * filmScale, (ny + wy * 0.26) * filmScale, 4);
      // Soft mineral/frost edge ridge where film settles organically toward outer corners
      const filmEdge = 1.0 - Math.min(1, Math.abs(filmBase - 0.54) * 5.2);
      const filmVal = Math.min(1, Math.max(0, (filmBase - 0.34) * 1.65) * 0.8 + Math.max(0, filmEdge) * 0.52);

      // High-frequency irregular splatter flecks combined with outward wind micro-streaks
      const spNoise = nSplat.fbm((nx + wx * 0.12) * splatScale, (ny + wy * 0.12) * splatScale, 4);
      const spFine = nSplat.fbm(nx * 36.0 + 11.4, ny * 36.0 + 7.2, 2);
      const irregularFleck = Math.max(0, (spNoise * 0.65 + spFine * 0.35 - 0.48) * 3.8);
      const streakVal = sData[idx] / 255;
      const splatVal = Math.min(1, irregularFleck * 0.74 + streakVal * 0.98);

      // Anamorphic streaks + micro-scratches + sparse soft hex bokeh
      const scratchVal = Math.min(1, (bData[idx] / 255) * 1.35);

      dst[idx] = Math.min(255, Math.round(filmVal * m * 255));
      dst[idx + 1] = Math.min(255, Math.round(splatVal * m * 255));
      dst[idx + 2] = Math.min(255, Math.round(scratchVal * m * 255));
      dst[idx + 3] = 255;
    }
  }
  outCtx.putImageData(outImg, 0, 0);

  const tex = new THREE.CanvasTexture(outCanvas);
  tex.colorSpace = THREE.NoColorSpace;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = true;
  tex.needsUpdate = true;
  return tex;
}

const textureCache = new Map<LensProfileId, THREE.CanvasTexture>();
let fallbackEmptyTex: THREE.DataTexture | null = null;

export function getEmptyLensTexture(): THREE.DataTexture {
  if (!fallbackEmptyTex) {
    const data = new Uint8Array([0, 0, 0, 255]);
    fallbackEmptyTex = new THREE.DataTexture(data, 1, 1);
    fallbackEmptyTex.colorSpace = THREE.NoColorSpace;
    fallbackEmptyTex.needsUpdate = true;
  }
  return fallbackEmptyTex;
}

export function getLensDirtTexture(profileId: LensProfileId): THREE.CanvasTexture {
  const existing = textureCache.get(profileId);
  if (existing) return existing;
  const created = buildLensTextureForProfile(profileId);
  textureCache.set(profileId, created);
  return created;
}

export function disposeLensDirtTextures(): void {
  for (const tex of textureCache.values()) {
    tex.dispose();
  }
  textureCache.clear();
  if (fallbackEmptyTex) {
    fallbackEmptyTex.dispose();
    fallbackEmptyTex = null;
  }
}
