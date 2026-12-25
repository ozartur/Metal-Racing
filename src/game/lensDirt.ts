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
  /** Diffuse dust, dried rings, smudges, mud or frost haze weight (R channel). */
  dustWeight: number;
  /** Crisp refracting droplets / melted snow spots weight (G channel). */
  dropWeight: number;
  /** Micro-scratches & optical catchlight streaks weight (B channel). */
  scratchWeight: number;
  /** Overall optical light-reactivity multiplier (kept crisp and cinematic). */
  baseGain: number;
  /** Subtle ambient tint multiplier for boost/lamp catchlights (RGB 0..1). */
  tint: readonly [number, number, number];
}

const PROFILE_CONFIGS: Record<LensProfileId, LensProfileConfig> = {
  desert_dust: {
    id: 'desert_dust',
    dustWeight: 1.0,
    dropWeight: 0.14,
    scratchWeight: 0.68,
    baseGain: 0.92,
    tint: [1.0, 0.72, 0.42],
  },
  volcanic_ash: {
    id: 'volcanic_ash',
    dustWeight: 0.88,
    dropWeight: 0.46,
    scratchWeight: 0.62,
    baseGain: 0.95,
    tint: [1.0, 0.58, 0.34],
  },
  snow_ice: {
    id: 'snow_ice',
    dustWeight: 0.54,
    dropWeight: 1.05,
    scratchWeight: 0.48,
    baseGain: 1.0,
    tint: [0.76, 0.91, 1.0],
  },
  rain_wet: {
    id: 'rain_wet',
    dustWeight: 0.46,
    dropWeight: 1.08,
    scratchWeight: 0.52,
    baseGain: 0.98,
    tint: [0.82, 0.93, 1.0],
  },
  industrial_mud: {
    id: 'industrial_mud',
    dustWeight: 0.9,
    dropWeight: 0.42,
    scratchWeight: 0.72,
    baseGain: 0.9,
    tint: [1.0, 0.83, 0.6],
  },
  cosmic_crystal: {
    id: 'cosmic_crystal',
    dustWeight: 0.42,
    dropWeight: 0.38,
    scratchWeight: 0.84,
    baseGain: 0.88,
    tint: [0.78, 0.88, 1.0],
  },
};

/**
 * Fundamental mapping from every EnvironmentBiome in types.ts to a physical lens imperfection pool.
 */
const BIOME_TO_LENS_PROFILE: Record<EnvironmentBiome, LensProfileId> = {
  industrial: 'industrial_mud',
  cliffs: 'desert_dust',
  snow: 'snow_ice',
  forest: 'rain_wet',
  city: 'rain_wet',
  desert: 'desert_dust',
  crater_colony: 'cosmic_crystal',
  orbital_ring: 'cosmic_crystal',
  helium_mines: 'industrial_mud',
  polar_ice: 'snow_ice',
  lava_tubes: 'volcanic_ash',
  radar_array: 'industrial_mud',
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
  kronos_turbine: 'industrial_mud',
  kronos_voidgate: 'cosmic_crystal',
};

/**
 * Track-specific overrides for flagship biomes whose atmosphere blends dust/lava/wetness/ice.
 */
const TRACK_LENS_OVERRIDES: Partial<Record<string, LensProfileId>> = {
  new_mojave: 'volcanic_ash', // Olympus Caldera: hot ash + wet volcanic steam condensation
  ares_olympus_boss: 'volcanic_ash',
  aegir_ice_canyon: 'snow_ice', // Glacius-VII: melted snow spots + crisp ice droplets + corner frost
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
  fog_downtown: 'rain_wet',
  neon_metropolis: 'rain_wet',
  mist_timberline: 'rain_wet',
  terra_apex_boss: 'rain_wet',
  red_dust_storm: 'desert_dust',
  saguaro_dunes: 'desert_dust',
};

export function resolveLensProfile(planet: PlanetConfig | undefined): LensProfileConfig {
  if (!planet) return PROFILE_CONFIGS.rain_wet;

  // 1. Explicit flagship track override
  let id: LensProfileId | undefined = TRACK_LENS_OVERRIDES[planet.id];

  // 2. Strong weather adaptation overrides base biome when active
  if (!id) {
    if (planet.weather === 'blizzard') {
      id = 'snow_ice';
    } else if (planet.weather === 'sandstorm') {
      id = 'desert_dust';
    } else if (planet.envBiome && BIOME_TO_LENS_PROFILE[planet.envBiome]) {
      id = BIOME_TO_LENS_PROFILE[planet.envBiome];
    } else if (planet.worldId === 'glacius_vii') {
      id = 'snow_ice';
    } else if (planet.worldId === 'ares_iv') {
      id = 'volcanic_ash';
    } else if (planet.worldId === 'luna_ix') {
      id = 'cosmic_crystal';
    } else if (planet.worldId === 'kronos_v') {
      id = 'cosmic_crystal';
    } else {
      id = 'industrial_mud';
    }
  }

  // Wet/night/foggy tuning without losing the biome's base identity
  const base = PROFILE_CONFIGS[id];
  if (planet.weather === 'fog' || planet.timeOfDay === 'night') {
    return {
      ...base,
      dropWeight: Math.min(1.22, base.dropWeight + (planet.weather === 'fog' ? 0.24 : 0.1)),
      baseGain: Math.min(1.12, base.baseGain + (planet.timeOfDay === 'night' ? 0.08 : 0.04)),
    };
  }
  return base;
}

// Fast deterministic PRNG (Mulberry32) so every biome lens looks curated & repeatable across reloads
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

const PROFILE_SEEDS: Record<LensProfileId, number> = {
  desert_dust: 0x1a7f3e91,
  volcanic_ash: 0x4e2b8c17,
  snow_ice: 0x9c3d51a5,
  rain_wet: 0x72b6f043,
  industrial_mud: 0x3f88d219,
  cosmic_crystal: 0xd541a82b,
};

/**
 * Returns smooth 0..1 periphery mask guaranteeing central 45% of the screen
 * (radius <= 0.225 in normalized 0..1 space) stays completely clean and unobstructed.
 */
function edgeFactor(nx: number, ny: number): number {
  const dx = nx - 0.5;
  const dy = ny - 0.5;
  // Slightly elliptical to match widescreen camera FOV naturally
  const dist = Math.hypot(dx * 0.92, dy * 1.06);
  if (dist <= 0.235) return 0;
  const t = Math.min(1, (dist - 0.235) / 0.36);
  return t * t * (3 - 2 * t);
}

function makeScratchCanvas(size: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, size, size);
  return [c, ctx];
}

/**
 * Generates a single 1024x1024 RGB-packed procedural lens imperfection CanvasTexture:
 * - R: organic dust specks, dried water/mud rings, soft smudges, edge frost/condensation
 * - G: crisp refracting water droplets & melted snow spots with meniscus rings
 * - B: micro-scratches & optical catchlight streaks
 * Zero external image assets; cached once per biome profile.
 */
function buildLensTextureForProfile(profileId: LensProfileId): THREE.CanvasTexture {
  const SIZE = 1024;
  const rand = mulberry32(PROFILE_SEEDS[profileId]);

  const [rCanvas, rCtx] = makeScratchCanvas(SIZE);
  const [gCanvas, gCtx] = makeScratchCanvas(SIZE);
  const [bCanvas, bCtx] = makeScratchCanvas(SIZE);

  // Subtle helper to pick a point guaranteed outside the clean central 45%
  const pickOuterPoint = (minEdge = 0.08): [number, number, number] => {
    for (let attempt = 0; attempt < 16; attempt++) {
      const nx = rand();
      const ny = rand();
      const e = edgeFactor(nx, ny);
      if (e >= minEdge) return [nx * SIZE, ny * SIZE, e];
    }
    const ang = rand() * Math.PI * 2;
    const rad = 0.34 + rand() * 0.26;
    const nx = Math.min(0.99, Math.max(0.01, 0.5 + Math.cos(ang) * rad));
    const ny = Math.min(0.99, Math.max(0.01, 0.5 + Math.sin(ang) * rad));
    return [nx * SIZE, ny * SIZE, edgeFactor(nx, ny)];
  };

  // --- R CHANNEL: Organic smudges, dried rings, dust specks, mud splatters, corner frost ---
  rCtx.globalCompositeOperation = 'lighter';

  // Soft outer corner condensation / atmospheric haze film
  const hazeCount = profileId === 'snow_ice' ? 42 : profileId === 'rain_wet' ? 30 : 24;
  for (let i = 0; i < hazeCount; i++) {
    const [x, y, e] = pickOuterPoint(0.28);
    const radius = (48 + rand() * 140) * (0.65 + e * 0.6);
    const alpha = (profileId === 'snow_ice' ? 0.095 : profileId === 'desert_dust' ? 0.08 : 0.055) * e;
    const grad = rCtx.createRadialGradient(x, y, radius * 0.08, x, y, radius);
    grad.addColorStop(0, `rgba(255,255,255,${alpha.toFixed(4)})`);
    grad.addColorStop(0.65, `rgba(255,255,255,${(alpha * 0.36).toFixed(4)})`);
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    rCtx.fillStyle = grad;
    rCtx.beginPath();
    rCtx.arc(x, y, radius, 0, Math.PI * 2);
    rCtx.fill();
  }

  // Dried water / mud / mineral deposit rings
  const ringCount =
    profileId === 'industrial_mud'
      ? 58
      : profileId === 'desert_dust'
        ? 42
        : profileId === 'volcanic_ash'
          ? 38
          : profileId === 'snow_ice'
            ? 34
            : 26;
  for (let i = 0; i < ringCount; i++) {
    const [x, y, e] = pickOuterPoint(0.14);
    const rad = 10 + rand() * (profileId === 'industrial_mud' ? 46 : 30);
    const alpha = (0.06 + rand() * 0.14) * e;
    // Soft interior film
    const inner = rCtx.createRadialGradient(x, y, rad * 0.25, x, y, rad);
    inner.addColorStop(0, `rgba(255,255,255,${(alpha * 0.18).toFixed(4)})`);
    inner.addColorStop(0.8, `rgba(255,255,255,${(alpha * 0.85).toFixed(4)})`);
    inner.addColorStop(0.95, `rgba(255,255,255,${(alpha * 1.15).toFixed(4)})`);
    inner.addColorStop(1, 'rgba(255,255,255,0)');
    rCtx.fillStyle = inner;
    rCtx.beginPath();
    rCtx.arc(x, y, rad, 0, Math.PI * 2);
    rCtx.fill();
  }

  // Fine organic dust / sand / ash / soot specks
  const speckCount =
    profileId === 'desert_dust'
      ? 680
      : profileId === 'volcanic_ash'
        ? 560
        : profileId === 'industrial_mud'
          ? 520
          : profileId === 'cosmic_crystal'
            ? 240
            : 320;
  for (let i = 0; i < speckCount; i++) {
    const [x, y, e] = pickOuterPoint(0.06);
    const rad = 0.8 + Math.pow(rand(), 2.8) * (profileId === 'industrial_mud' ? 7.5 : 5.4);
    const alpha = (0.12 + rand() * 0.42) * e;
    const grad = rCtx.createRadialGradient(x, y, 0, x, y, rad);
    grad.addColorStop(0, `rgba(255,255,255,${alpha.toFixed(4)})`);
    grad.addColorStop(0.6, `rgba(255,255,255,${(alpha * 0.42).toFixed(4)})`);
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    rCtx.fillStyle = grad;
    rCtx.beginPath();
    rCtx.arc(x, y, rad, 0, Math.PI * 2);
    rCtx.fill();
  }

  // --- G CHANNEL: Crisp refracting water droplets & melted snow spots ---
  gCtx.globalCompositeOperation = 'lighter';
  const dropCount =
    profileId === 'rain_wet'
      ? 155
      : profileId === 'snow_ice'
        ? 145
        : profileId === 'volcanic_ash'
          ? 44
          : profileId === 'industrial_mud'
            ? 38
            : profileId === 'cosmic_crystal'
              ? 34
              : 18;

  for (let i = 0; i < dropCount; i++) {
    const [x, y, e] = pickOuterPoint(0.10);
    const rad = 3.2 + Math.pow(rand(), 1.9) * (profileId === 'snow_ice' ? 24 : 20);
    const alpha = (0.28 + rand() * 0.54) * e;

    // Slightly elongated outward along velocity vector for realistic car-mounted lens feel
    const dx = x - SIZE * 0.5;
    const dy = y - SIZE * 0.5;
    const ang = Math.atan2(dy, dx);
    const stretch = profileId === 'rain_wet' ? 1.0 + rand() * 0.55 : 1.0 + rand() * 0.25;

    gCtx.save();
    gCtx.translate(x, y);
    gCtx.rotate(ang);
    gCtx.scale(stretch, 1.0);

    // Subtle droplet body refraction halo
    const bodyGrad = gCtx.createRadialGradient(0, 0, rad * 0.15, 0, 0, rad);
    bodyGrad.addColorStop(0, `rgba(255,255,255,${(alpha * 0.08).toFixed(4)})`);
    bodyGrad.addColorStop(0.68, `rgba(255,255,255,${(alpha * 0.24).toFixed(4)})`);
    bodyGrad.addColorStop(0.90, `rgba(255,255,255,${(alpha * 0.96).toFixed(4)})`);
    bodyGrad.addColorStop(1, 'rgba(255,255,255,0)');
    gCtx.fillStyle = bodyGrad;
    gCtx.beginPath();
    gCtx.arc(0, 0, rad, 0, Math.PI * 2);
    gCtx.fill();

    // Bright pinpoint specular catchlight inside upper meniscus
    const specX = -rad * 0.28;
    const specY = -rad * 0.24;
    const specR = Math.max(1.2, rad * 0.26);
    const specGrad = gCtx.createRadialGradient(specX, specY, 0, specX, specY, specR);
    specGrad.addColorStop(0, `rgba(255,255,255,${Math.min(1, alpha * 1.25).toFixed(4)})`);
    specGrad.addColorStop(1, 'rgba(255,255,255,0)');
    gCtx.fillStyle = specGrad;
    gCtx.beginPath();
    gCtx.arc(specX, specY, specR, 0, Math.PI * 2);
    gCtx.fill();

    gCtx.restore();

    // Tiny speed-blown trail for wet raindrop streaks
    if ((profileId === 'rain_wet' || profileId === 'snow_ice') && rand() > 0.58) {
      const trailLen = rad * (1.8 + rand() * 3.8);
      const nxDir = Math.cos(ang);
      const nyDir = Math.sin(ang);
      const tx = x + nxDir * trailLen;
      const ty = y + nyDir * trailLen;
      const tGrad = gCtx.createLinearGradient(x, y, tx, ty);
      tGrad.addColorStop(0, `rgba(255,255,255,${(alpha * 0.34).toFixed(4)})`);
      tGrad.addColorStop(1, 'rgba(255,255,255,0)');
      gCtx.strokeStyle = tGrad;
      gCtx.lineWidth = Math.max(1.0, rad * 0.22);
      gCtx.lineCap = 'round';
      gCtx.beginPath();
      gCtx.moveTo(x, y);
      gCtx.lineTo(tx, ty);
      gCtx.stroke();
    }
  }

  // Extra crystalline frost flecks in extreme outer corners for snow/ice biomes
  if (profileId === 'snow_ice') {
    for (let i = 0; i < 210; i++) {
      const [x, y, e] = pickOuterPoint(0.42);
      const rad = 1.1 + rand() * 3.2;
      const alpha = (0.18 + rand() * 0.44) * e;
      gCtx.fillStyle = `rgba(255,255,255,${alpha.toFixed(4)})`;
      gCtx.beginPath();
      gCtx.arc(x, y, rad, 0, Math.PI * 2);
      gCtx.fill();
    }
  }

  // --- B CHANNEL: Fine micro-scratches & subtle optical bokeh catchlights ---
  bCtx.globalCompositeOperation = 'lighter';
  const scratchCount = profileId === 'cosmic_crystal' ? 78 : profileId === 'industrial_mud' ? 66 : 48;
  for (let i = 0; i < scratchCount; i++) {
    const [x, y, e] = pickOuterPoint(0.16);
    const len = 18 + rand() * 110;
    const ang = rand() * Math.PI * 2;
    const ex = x + Math.cos(ang) * len;
    const ey = y + Math.sin(ang) * len;
    const alpha = (0.08 + rand() * 0.22) * e;
    const grad = bCtx.createLinearGradient(x, y, ex, ey);
    grad.addColorStop(0, 'rgba(255,255,255,0)');
    grad.addColorStop(0.5, `rgba(255,255,255,${alpha.toFixed(4)})`);
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    bCtx.strokeStyle = grad;
    bCtx.lineWidth = 0.65 + rand() * 1.15;
    bCtx.beginPath();
    bCtx.moveTo(x, y);
    bCtx.lineTo(ex, ey);
    bCtx.stroke();
  }

  // Sparse soft out-of-focus bokeh discs on outer rim (catchlights under police strobes & lamps)
  const bokehCount = profileId === 'cosmic_crystal' ? 22 : 16;
  for (let i = 0; i < bokehCount; i++) {
    const [x, y, e] = pickOuterPoint(0.32);
    const rad = 16 + rand() * 44;
    const alpha = (0.04 + rand() * 0.08) * e;
    const grad = bCtx.createRadialGradient(x, y, rad * 0.55, x, y, rad);
    grad.addColorStop(0, `rgba(255,255,255,${(alpha * 0.28).toFixed(4)})`);
    grad.addColorStop(0.84, `rgba(255,255,255,${alpha.toFixed(4)})`);
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    bCtx.fillStyle = grad;
    bCtx.beginPath();
    bCtx.arc(x, y, rad, 0, Math.PI * 2);
    bCtx.fill();
  }

  // Combine R, G, B channels into one 1024x1024 RGB CanvasTexture & guarantee central 45% pure zero
  const outCanvas = document.createElement('canvas');
  outCanvas.width = SIZE;
  outCanvas.height = SIZE;
  const outCtx = outCanvas.getContext('2d')!;
  const outImg = outCtx.createImageData(SIZE, SIZE);
  const rData = rCtx.getImageData(0, 0, SIZE, SIZE).data;
  const gData = gCtx.getImageData(0, 0, SIZE, SIZE).data;
  const bData = bCtx.getImageData(0, 0, SIZE, SIZE).data;
  const dst = outImg.data;

  for (let py = 0; py < SIZE; py++) {
    const ny = py / SIZE;
    for (let px = 0; px < SIZE; px++) {
      const idx = (py * SIZE + px) * 4;
      const mask = edgeFactor(px / SIZE, ny);
      if (mask <= 0) {
        dst[idx] = 0;
        dst[idx + 1] = 0;
        dst[idx + 2] = 0;
        dst[idx + 3] = 255;
        continue;
      }
      dst[idx] = Math.min(255, Math.round(rData[idx] * mask));
      dst[idx + 1] = Math.min(255, Math.round(gData[idx] * mask));
      dst[idx + 2] = Math.min(255, Math.round(bData[idx] * mask));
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
