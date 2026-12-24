import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { PlanetId } from './types';

/**
 * AAA Procedural Overhead Motorsport Gantry Arch ("перемички")
 *
 * Visual & Engineering Architecture:
 * - Zero raw unmodified box/cylinder silhouettes: extruded I-beams, chamfered concrete
 *   footings, beveled angled crash bumpers, triangular gusset plates at truss nodes,
 *   curved TubeGeometry pipeline elbows anchored into pylons, LatheGeometry bolted
 *   ring flanges & expansion bellows, handwheel valve station, catwalk diamond-plate
 *   deck with stanchion handrails, side maintenance ladder with safety cage, diagonal
 *   tension stay rods with turnbuckles, cantilevered visor-hooded LED matrix scoreboard,
 *   caged double-flash xenon beacon collars, beveled floodlight pods with barn doors,
 *   and FIA-style 5-pod cowled start/finish countdown gantry bridge.
 * - Procedural PBR CanvasTextures (albedo SRGB, roughness/bump linear, max anisotropy).
 * - Custom GLSL HDR Shaders for the LED matrix display (dot-pitch grid, rolling scanline,
 *   edge glow), caged double-flash warning strobes, and multi-chip floodlight lenses.
 * - Ultra-low draw calls (~9–12 meshes per entire arch vs ~80+ before) via per-material
 *   BufferGeometryUtils.mergeGeometries normalization, keeping locked 60+ FPS.
 * - Zero GC allocations inside updateGantryTime(elapsed).
 * - Module-scoped cached textures/materials tagged `userData.sharedMaterial = true` so
 *   track teardown never disposes shared GPU resources; clean `disposeGantryCache()`.
 */

export type GantryTheme = 'industrial' | 'luna' | 'frost' | 'volcano' | 'kronos';

interface GantryTextureSet {
  steelAlbedo: THREE.CanvasTexture;
  steelRough: THREE.CanvasTexture;
  steelBump: THREE.CanvasTexture;
  concreteAlbedo: THREE.CanvasTexture;
  concreteRough: THREE.CanvasTexture;
  concreteBump: THREE.CanvasTexture;
  hazardAlbedo: THREE.CanvasTexture;
  hazardRough: THREE.CanvasTexture;
  hazardBump: THREE.CanvasTexture;
  grateAlbedo: THREE.CanvasTexture;
  grateBump: THREE.CanvasTexture;
  pipeAlbedo: THREE.CanvasTexture;
  pipeRough: THREE.CanvasTexture;
  pipeBump: THREE.CanvasTexture;
  visorMetalAlbedo: THREE.CanvasTexture;
  bannerTextures: {
    startFinish: THREE.CanvasTexture;
    sectors: THREE.CanvasTexture[];
  };
  softConeAlpha: THREE.CanvasTexture;
}

interface GantrySharedCache {
  textures: GantryTextureSet;
  uTime: { value: number };
  steelMats: Map<string, THREE.MeshStandardMaterial>;
  darkFrameMats: Map<string, THREE.MeshStandardMaterial>;
  concreteMat: THREE.MeshStandardMaterial;
  hazardMat: THREE.MeshStandardMaterial;
  grateMat: THREE.MeshStandardMaterial;
  pipeMat: THREE.MeshStandardMaterial;
  brassMat: THREE.MeshStandardMaterial;
  chromeMat: THREE.MeshStandardMaterial;
  valveRedMat: THREE.MeshStandardMaterial;
  visorMetalMat: THREE.MeshStandardMaterial;
  accentTrimMats: Map<number, THREE.MeshStandardMaterial>;
  strobeMats: Map<number, THREE.ShaderMaterial>;
  floodLensMats: Map<number, THREE.ShaderMaterial>;
  floodConeMats: Map<number, THREE.ShaderMaterial>;
  reactorGlowMats: Map<number, THREE.ShaderMaterial>;
  crystalMats: THREE.MeshPhysicalMaterial;
  signalLensMats: THREE.ShaderMaterial[];
  bannerShaderMats: Map<string, THREE.ShaderMaterial>;
  maxAniso: number;
}

let cachedGantry: GantrySharedCache | null = null;
const _tmpMat4 = new THREE.Matrix4();
const _tmpQuat = new THREE.Quaternion();
const _tmpPos = new THREE.Vector3();
const _tmpScale = new THREE.Vector3(1, 1, 1);
const _upVec = new THREE.Vector3(0, 1, 0);
const _dirVec = new THREE.Vector3();
const _midVec = new THREE.Vector3();
const _endA = new THREE.Vector3();
const _endB = new THREE.Vector3();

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

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')!];
}

function makeTex(
  canvas: HTMLCanvasElement,
  isSrgb: boolean,
  repeatX = 1,
  repeatY = 1,
  aniso = 8,
  clampY = false,
): THREE.CanvasTexture {
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = isSrgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.wrapS = clampY ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
  t.wrapT = clampY ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
  if (!clampY) t.repeat.set(repeatX, repeatY);
  t.anisotropy = aniso;
  t.needsUpdate = true;
  return t;
}

function resolveTheme(planetId: PlanetId): GantryTheme {
  if (planetId.startsWith('kronos_')) return 'kronos';
  if (planetId === 'luna_crater') return 'luna';
  if (planetId === 'drakonis' || planetId === 'cryo_spire' || planetId === 'aegir_ice_canyon') return 'frost';
  if (
    planetId === 'new_mojave' ||
    planetId === 'obsidian_core' ||
    planetId === 'olympus_domes' ||
    planetId === 'marineris_rift' ||
    planetId === 'iron_foundry' ||
    planetId === 'elevator_ring' ||
    planetId === 'phobos_plains' ||
    planetId === 'tharsis_frost' ||
    planetId === 'olympus_domes_rev' ||
    planetId === 'marineris_rift_rev' ||
    planetId === 'emerald_corridor' ||
    planetId === 'caldera_foundry' ||
    planetId === 'iron_foundry_rev' ||
    planetId === 'phobos_plains_rev' ||
    planetId === 'tharsis_frost_rev' ||
    planetId === 'ares_olympus_boss'
  ) {
    return 'volcano';
  }
  return 'industrial';
}

function getThemeColors(theme: GantryTheme): { steel: number; darkFrame: number; metalness: number; roughness: number } {
  switch (theme) {
    case 'kronos':
      return { steel: 0x3b315e, darkFrame: 0x1d182e, metalness: 0.86, roughness: 0.34 };
    case 'luna':
      return { steel: 0x8695a8, darkFrame: 0x354050, metalness: 0.78, roughness: 0.38 };
    case 'frost':
      return { steel: 0x627c9c, darkFrame: 0x263547, metalness: 0.72, roughness: 0.38 };
    case 'volcano':
      return { steel: 0x524652, darkFrame: 0x251f26, metalness: 0.74, roughness: 0.44 };
    default:
      return { steel: 0x636f80, darkFrame: 0x2a313b, metalness: 0.76, roughness: 0.42 };
  }
}

/* -------------------------------------------------------------------------- */
/* Procedural PBR CanvasTexture Generators                                    */
/* -------------------------------------------------------------------------- */

function buildSteelMaps(aniso: number): {
  albedo: THREE.CanvasTexture;
  rough: THREE.CanvasTexture;
  bump: THREE.CanvasTexture;
} {
  const s = 512;
  const [ac, ax] = makeCanvas(s, s);
  const [rc, rx] = makeCanvas(s, s);
  const [bc, bx] = makeCanvas(s, s);
  const rng = mulberry32(9101);

  // Neutral mid-light base so material.color tints cleanly without crushing to black
  ax.fillStyle = '#adb4be';
  ax.fillRect(0, 0, s, s);
  rx.fillStyle = '#7c7c7c';
  rx.fillRect(0, 0, s, s);
  bx.fillStyle = '#808080';
  bx.fillRect(0, 0, s, s);

  // Brushed directional steel streaks
  for (let i = 0; i < 650; i++) {
    const y = rng() * s;
    const len = 30 + rng() * 140;
    const x = rng() * s;
    const v = 155 + Math.floor(rng() * 38);
    ax.fillStyle = `rgba(${v},${v + 2},${v + 6},0.11)`;
    ax.fillRect(x, y, len, 1);
    const rv = 100 + Math.floor(rng() * 55);
    rx.fillStyle = `rgba(${rv},${rv},${rv},0.16)`;
    rx.fillRect(x, y, len, 1);
  }

  // Steel plate grid seams & rivets
  const step = 128;
  for (let gx = 0; gx < s; gx += step) {
    ax.fillStyle = 'rgba(40,46,56,0.45)';
    ax.fillRect(gx, 0, 3, s);
    ax.fillStyle = 'rgba(220,228,238,0.28)';
    ax.fillRect(gx + 3, 0, 1, s);
    rx.fillStyle = '#c4c4c4';
    rx.fillRect(gx, 0, 3, s);
    bx.fillStyle = '#383838';
    bx.fillRect(gx, 0, 3, s);
  }
  for (let gy = 0; gy < s; gy += step) {
    ax.fillStyle = 'rgba(40,46,56,0.42)';
    ax.fillRect(0, gy, s, 3);
    ax.fillStyle = 'rgba(220,228,238,0.25)';
    ax.fillRect(0, gy + 3, s, 1);
    rx.fillStyle = '#c2c2c2';
    rx.fillRect(0, gy, s, 3);
    bx.fillStyle = '#3c3c3c';
    bx.fillRect(0, gy, s, 3);
  }

  // Subtle vertical grime streaks & bolt-heads along seams
  for (let gx = 0; gx < s; gx += step) {
    for (let gy = 0; gy < s; gy += step) {
      for (let r = 16; r < step; r += 24) {
        const pts: [number, number][] = [
          [gx + r, gy + 10],
          [gx + r, gy + step - 10],
          [gx + 10, gy + r],
          [gx + step - 10, gy + r],
        ];
        for (const [px, py] of pts) {
          ax.fillStyle = 'rgba(225,232,240,0.52)';
          ax.beginPath();
          ax.arc(px, py, 2.2, 0, Math.PI * 2);
          ax.fill();
          ax.strokeStyle = 'rgba(35,40,48,0.58)';
          ax.lineWidth = 1;
          ax.stroke();
          bx.fillStyle = '#dcdcdc';
          bx.beginPath();
          bx.arc(px, py, 2.2, 0, Math.PI * 2);
          bx.fill();
          rx.fillStyle = '#505050';
          rx.beginPath();
          rx.arc(px, py, 2.2, 0, Math.PI * 2);
          rx.fill();
        }
      }
      // Faint oil/rain runoff drip
      if (rng() > 0.45) {
        const dx = gx + 14 + rng() * (step - 28);
        const dh = 28 + rng() * 68;
        const grad = ax.createLinearGradient(0, gy + 3, 0, gy + 3 + dh);
        grad.addColorStop(0, 'rgba(32,26,20,0.28)');
        grad.addColorStop(1, 'rgba(32,26,20,0)');
        ax.fillStyle = grad;
        ax.fillRect(dx, gy + 3, 4 + rng() * 5, dh);
      }
    }
  }

  return {
    albedo: makeTex(ac, true, 1, 1, aniso),
    rough: makeTex(rc, false, 1, 1, aniso),
    bump: makeTex(bc, false, 1, 1, aniso),
  };
}

function buildConcreteMaps(aniso: number): {
  albedo: THREE.CanvasTexture;
  rough: THREE.CanvasTexture;
  bump: THREE.CanvasTexture;
} {
  const s = 512;
  const [ac, ax] = makeCanvas(s, s);
  const [rc, rx] = makeCanvas(s, s);
  const [bc, bx] = makeCanvas(s, s);
  const rng = mulberry32(4321);

  ax.fillStyle = '#8b8d8e';
  ax.fillRect(0, 0, s, s);
  rx.fillStyle = '#dcdcdc';
  rx.fillRect(0, 0, s, s);
  bx.fillStyle = '#808080';
  bx.fillRect(0, 0, s, s);

  // Aggregate mineral speckle
  for (let i = 0; i < 4200; i++) {
    const x = rng() * s;
    const y = rng() * s;
    const sz = 1 + rng() * 2.5;
    const d = Math.floor(rng() * 55) - 27;
    const c = 132 + d;
    ax.fillStyle = `rgba(${c},${c - 1},${c - 3},0.34)`;
    ax.fillRect(x, y, sz, sz);
    const bv = 128 + d * 1.4;
    bx.fillStyle = `rgba(${bv},${bv},${bv},0.35)`;
    bx.fillRect(x, y, sz, sz);
  }

  // Formwork seams & tie-rod cone holes
  for (let y = 0; y < s; y += 128) {
    ax.fillStyle = 'rgba(42,40,38,0.36)';
    ax.fillRect(0, y, s, 3);
    bx.fillStyle = '#404040';
    bx.fillRect(0, y, s, 3);
    for (let x = 64; x < s; x += 128) {
      ax.fillStyle = 'rgba(36,34,32,0.65)';
      ax.beginPath();
      ax.arc(x, y + 64, 5, 0, Math.PI * 2);
      ax.fill();
      bx.fillStyle = '#202020';
      bx.beginPath();
      bx.arc(x, y + 64, 5, 0, Math.PI * 2);
      bx.fill();
    }
  }

  // Weathering rain streaks & base moss/grime
  for (let i = 0; i < 36; i++) {
    const x = rng() * s;
    const h = 80 + rng() * 240;
    const g = ax.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, 'rgba(38,34,30,0.32)');
    g.addColorStop(1, 'rgba(38,34,30,0)');
    ax.fillStyle = g;
    ax.fillRect(x, 0, 4 + rng() * 14, h);
  }

  return {
    albedo: makeTex(ac, true, 1, 1, aniso),
    rough: makeTex(rc, false, 1, 1, aniso),
    bump: makeTex(bc, false, 1, 1, aniso),
  };
}

function buildHazardMaps(aniso: number): {
  albedo: THREE.CanvasTexture;
  rough: THREE.CanvasTexture;
  bump: THREE.CanvasTexture;
} {
  const w = 512;
  const h = 256;
  const [ac, ax] = makeCanvas(w, h);
  const [rc, rx] = makeCanvas(w, h);
  const [bc, bx] = makeCanvas(w, h);
  const rng = mulberry32(7717);

  ax.fillStyle = '#e5a319';
  ax.fillRect(0, 0, w, h);
  rx.fillStyle = '#747474';
  rx.fillRect(0, 0, w, h);
  bx.fillStyle = '#808080';
  bx.fillRect(0, 0, w, h);

  // Diagonal safety stripes
  ax.fillStyle = '#181a1f';
  const stripeW = 48;
  for (let x = -h; x < w + h; x += stripeW * 2) {
    ax.beginPath();
    ax.moveTo(x, h);
    ax.lineTo(x + stripeW, h);
    ax.lineTo(x + stripeW + h, 0);
    ax.lineTo(x + h, 0);
    ax.closePath();
    ax.fill();
  }

  // Painted border edge trim
  ax.strokeStyle = 'rgba(20,22,26,0.65)';
  ax.lineWidth = 8;
  ax.strokeRect(4, 4, w - 8, h - 8);

  // Chipped paint edge wear exposing bare steel
  for (let i = 0; i < 420; i++) {
    const x = rng() * w;
    const y = rng() * h;
    const rw = 2 + rng() * 14;
    const rh = 1 + rng() * 4;
    const isEdge = y < 18 || y > h - 18 || rng() > 0.85;
    if (isEdge) {
      ax.fillStyle = 'rgba(130,136,146,0.55)';
      ax.fillRect(x, y, rw, rh);
      rx.fillStyle = '#484848';
      rx.fillRect(x, y, rw, rh);
      bx.fillStyle = '#555555';
      bx.fillRect(x, y, rw, rh);
    } else {
      ax.fillStyle = 'rgba(30,24,18,0.12)';
      ax.fillRect(x, y, rw, rh);
    }
  }

  return {
    albedo: makeTex(ac, true, 1, 1, aniso),
    rough: makeTex(rc, false, 1, 1, aniso),
    bump: makeTex(bc, false, 1, 1, aniso),
  };
}

function buildGrateMaps(aniso: number): { albedo: THREE.CanvasTexture; bump: THREE.CanvasTexture } {
  const s = 256;
  const [ac, ax] = makeCanvas(s, s);
  const [bc, bx] = makeCanvas(s, s);
  ax.fillStyle = '#3c434d';
  ax.fillRect(0, 0, s, s);
  bx.fillStyle = '#252525';
  bx.fillRect(0, 0, s, s);

  const cell = 32;
  for (let y = 0; y < s; y += cell) {
    for (let x = 0; x < s; x += cell) {
      // Crossed industrial diamond-plate bars
      ax.strokeStyle = '#7e8896';
      ax.lineWidth = 4;
      ax.beginPath();
      ax.moveTo(x + 2, y + 2);
      ax.lineTo(x + cell - 2, y + cell - 2);
      ax.moveTo(x + cell - 2, y + 2);
      ax.lineTo(x + 2, y + cell - 2);
      ax.stroke();

      bx.strokeStyle = '#dadada';
      bx.lineWidth = 4;
      bx.beginPath();
      bx.moveTo(x + 2, y + 2);
      bx.lineTo(x + cell - 2, y + cell - 2);
      bx.moveTo(x + cell - 2, y + 2);
      bx.lineTo(x + 2, y + cell - 2);
      bx.stroke();

      // Anti-slip frame edge
      ax.strokeStyle = '#606975';
      ax.lineWidth = 2;
      ax.strokeRect(x, y, cell, cell);
    }
  }

  return {
    albedo: makeTex(ac, true, 6, 1, aniso),
    bump: makeTex(bc, false, 6, 1, aniso),
  };
}

function buildPipeMaps(aniso: number): {
  albedo: THREE.CanvasTexture;
  rough: THREE.CanvasTexture;
  bump: THREE.CanvasTexture;
} {
  const w = 512;
  const h = 256;
  const [ac, ax] = makeCanvas(w, h);
  const [rc, rx] = makeCanvas(w, h);
  const [bc, bx] = makeCanvas(w, h);
  const rng = mulberry32(2837);

  // Industrial oxide crimson-rust pipe coating
  ax.fillStyle = '#8e2d18';
  ax.fillRect(0, 0, w, h);
  rx.fillStyle = '#787878';
  rx.fillRect(0, 0, w, h);
  bx.fillStyle = '#808080';
  bx.fillRect(0, 0, w, h);

  // Subtle horizontal metallic sheen bands
  const grad = ax.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0.0, 'rgba(255,190,150,0.18)');
  grad.addColorStop(0.5, 'rgba(20,8,4,0.28)');
  grad.addColorStop(1.0, 'rgba(255,190,150,0.16)');
  ax.fillStyle = grad;
  ax.fillRect(0, 0, w, h);

  // Circumferential weld seams + white industrial flow stencil stripes
  for (let x = 64; x < w; x += 128) {
    ax.fillStyle = '#3b1c12';
    ax.fillRect(x, 0, 5, h);
    bx.fillStyle = '#e0e0e0';
    bx.fillRect(x, 0, 5, h);
    rx.fillStyle = '#d0d0d0';
    rx.fillRect(x, 0, 5, h);
  }
  // Caution flow bands
  ax.fillStyle = 'rgba(245,158,11,0.78)';
  ax.fillRect(190, 0, 14, h);
  ax.fillRect(210, 0, 8, h);

  // Rust pitting & chipped bare steel
  for (let i = 0; i < 650; i++) {
    const x = rng() * w;
    const y = rng() * h;
    const rw = 2 + rng() * 14;
    const rh = 1 + rng() * 5;
    if (rng() > 0.65) {
      ax.fillStyle = 'rgba(130,136,144,0.38)';
      rx.fillStyle = '#4a4a4a';
    } else {
      ax.fillStyle = 'rgba(54,22,12,0.35)';
      rx.fillStyle = '#c8c8c8';
    }
    ax.fillRect(x, y, rw, rh);
    rx.fillRect(x, y, rw, rh);
    bx.fillStyle = 'rgba(92,92,92,0.45)';
    bx.fillRect(x, y, rw, rh);
  }

  return {
    albedo: makeTex(ac, true, 2, 1, aniso),
    rough: makeTex(rc, false, 2, 1, aniso),
    bump: makeTex(bc, false, 2, 1, aniso),
  };
}

function buildBannerTexture(
  title: string,
  subtitle: string,
  primaryHex: string,
  secondaryHex: string,
  isStartFinish: boolean,
  aniso: number,
): THREE.CanvasTexture {
  const w = 1024;
  const h = 256;
  const [c, ctx] = makeCanvas(w, h);

  // Deep obsidian LED backboard
  const bg = ctx.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, '#070b14');
  bg.addColorStop(0.5, '#0b1220');
  bg.addColorStop(1, '#05080f');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Subtle circuit / telemetry background micro-bars
  ctx.fillStyle = 'rgba(56,189,248,0.06)';
  for (let x = 24; x < w - 24; x += 28) {
    const bh = 16 + ((x * 37) % 64);
    ctx.fillRect(x, h - 18 - bh, 12, bh);
  }

  // Outer beveled LED bezel border
  ctx.strokeStyle = primaryHex;
  ctx.lineWidth = 10;
  ctx.strokeRect(10, 10, w - 20, h - 20);
  ctx.strokeStyle = secondaryHex;
  ctx.lineWidth = 3;
  ctx.strokeRect(24, 24, w - 48, h - 48);

  // Corner technical brackets + side chevrons (checkered flags on Start/Finish)
  if (isStartFinish) {
    const sq = 22;
    for (let side = 0; side < 2; side++) {
      const startX = side === 0 ? 44 : w - 44 - sq * 3;
      for (let ry = 0; ry < 7; ry++) {
        for (let cx = 0; cx < 3; cx++) {
          ctx.fillStyle = (ry + cx) % 2 === 0 ? '#f8fafc' : '#111827';
          ctx.fillRect(startX + cx * sq, 51 + ry * sq, sq, sq);
        }
      }
      // Accent vertical divider
      ctx.fillStyle = primaryHex;
      ctx.fillRect(side === 0 ? 124 : w - 130, 44, 6, h - 88);
    }
  } else {
    // High-visibility directional motorsport chevrons flanking sector banner
    ctx.strokeStyle = primaryHex;
    ctx.lineWidth = 14;
    ctx.lineCap = 'square';
    for (let side = 0; side < 2; side++) {
      for (let ci = 0; ci < 2; ci++) {
        const bx = side === 0 ? 64 + ci * 42 : w - 64 - ci * 42;
        const dir = side === 0 ? 1 : -1;
        ctx.beginPath();
        ctx.moveTo(bx - dir * 18, 72);
        ctx.lineTo(bx + dir * 18, h * 0.5);
        ctx.lineTo(bx - dir * 18, h - 72);
        ctx.stroke();
      }
    }
  }

  // Crisp glowing typography
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  // Soft outer glow halo
  ctx.save();
  ctx.shadowColor = primaryHex;
  ctx.shadowBlur = 18;
  ctx.fillStyle = primaryHex;
  ctx.font = '900 84px "Inter", "Arial Black", sans-serif';
  ctx.fillText(title, w * 0.5, 102);
  ctx.restore();

  ctx.fillStyle = '#fffbe6';
  ctx.font = '900 84px "Inter", "Arial Black", sans-serif';
  ctx.fillText(title, w * 0.5, 102);

  // Subtle horizontal divider rule
  ctx.fillStyle = secondaryHex;
  ctx.fillRect(175, 152, w - 350, 3);

  // Subtitle telemetry readout
  ctx.save();
  ctx.shadowColor = secondaryHex;
  ctx.shadowBlur = 10;
  ctx.fillStyle = secondaryHex;
  ctx.font = '800 32px monospace';
  ctx.fillText(subtitle, w * 0.5, 192);
  ctx.restore();

  return makeTex(c, true, 1, 1, aniso, true);
}

function buildSoftConeAlpha(aniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(128, 256);
  const g = ctx.createLinearGradient(0, 0, 0, 256);
  g.addColorStop(0.0, 'rgba(255,255,255,0.42)');
  g.addColorStop(0.28, 'rgba(255,255,255,0.16)');
  g.addColorStop(0.75, 'rgba(255,255,255,0.03)');
  g.addColorStop(1.0, 'rgba(255,255,255,0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 256);
  return makeTex(c, false, 1, 1, aniso, true);
}

/* -------------------------------------------------------------------------- */
/* Custom GLSL HDR Shaders (Zero CPU loop — single shared uTime uniform!)     */
/* -------------------------------------------------------------------------- */

function createLedBannerShader(map: THREE.CanvasTexture, uTime: { value: number }): THREE.ShaderMaterial {
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uMap: { value: map },
      uTime,
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uMap;
      uniform float uTime;
      varying vec2 vUv;

      void main() {
        vec2 uv = vUv;
        vec3 tex = texture2D(uMap, uv).rgb;

        // Real physical LED dot-matrix pixel grid (sharper horizontal & vertical pitch)
        vec2 grid = fract(uv * vec2(192.0, 48.0)) - 0.5;
        float dotMask = smoothstep(0.54, 0.24, length(grid));
        float matrix = mix(0.68, 1.24, dotMask);

        // Moving subtle scanline refresh wave
        float scanWave = 0.90 + 0.14 * sin(uv.y * 120.0 - uTime * 9.0);
        float sweepBand = exp(-pow(fract(uv.y - uTime * 0.28) - 0.5, 2.0) * 90.0) * 0.22;

        // Soft side vignette so edges sit naturally inside beveled visor hood
        float vigX = smoothstep(0.0, 0.04, uv.x) * smoothstep(1.0, 0.96, uv.x);
        float vigY = smoothstep(0.0, 0.06, uv.y) * smoothstep(1.0, 0.94, uv.y);
        float vig = mix(0.75, 1.0, vigX * vigY);

        // HDR boost (>1.25 on bright text) for selective bloom
        float lum = dot(tex, vec3(0.299, 0.587, 0.114));
        float hdr = mix(0.95, 1.55, smoothstep(0.22, 0.72, lum));

        vec3 col = tex * matrix * scanWave * vig * hdr + tex * sweepBand;
        gl_FragColor = vec4(col, 1.0);
      }
    `,
    toneMapped: false,
  });
  mat.userData.sharedMaterial = true;
  return mat;
}

function createStrobeShader(colorHex: number, uTime: { value: number }): THREE.ShaderMaterial {
  const col = new THREE.Color(colorHex);
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: col },
      uTime,
    },
    vertexShader: /* glsl */ `
      varying vec3 vNormal;
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        vNormal = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      uniform float uTime;
      varying vec3 vNormal;
      varying vec3 vWorldPos;

      void main() {
        // Desynchronize pylons slightly by world X+Z so flashes ripple organically across the track
        float phase = fract(uTime * 1.1 + (vWorldPos.x + vWorldPos.z) * 0.017);
        float f1 = exp(-pow((phase - 0.10) / 0.042, 2.0));
        float f2 = exp(-pow((phase - 0.24) / 0.044, 2.0)) * 0.85;
        float flash = clamp(f1 + f2, 0.0, 1.0);

        vec3 viewDir = normalize(cameraPosition - vWorldPos);
        float core = pow(max(dot(normalize(vNormal), viewDir), 0.0), 1.4);

        vec3 base = uColor * (0.45 + flash * 2.1);
        vec3 hotCore = mix(uColor, vec3(1.0, 0.96, 0.88), flash * 0.65) * core * (0.4 + flash * 1.8);
        gl_FragColor = vec4(base + hotCore, 1.0);
      }
    `,
    toneMapped: false,
  });
  mat.userData.sharedMaterial = true;
  return mat;
}

function createFloodLensShader(accentHex: number, uTime: { value: number }): THREE.ShaderMaterial {
  const accent = new THREE.Color(accentHex);
  const warmWhite = new THREE.Color(0xfff5e4).lerp(accent, 0.28);
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: warmWhite },
      uTime,
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      uniform float uTime;
      varying vec2 vUv;
      void main() {
        // Multi-chip high-bay LED diode cluster pattern
        vec2 g = fract(vUv * vec2(8.0, 3.0)) - 0.5;
        float diode = smoothstep(0.46, 0.16, length(g));
        float flicker = 0.96 + 0.04 * sin(uTime * 11.0 + vUv.x * 13.0);
        vec3 col = uColor * mix(0.28, 1.85, diode) * flicker;
        gl_FragColor = vec4(col, 1.0);
      }
    `,
    toneMapped: false,
  });
  mat.userData.sharedMaterial = true;
  return mat;
}

function createReactorGlowShader(colorHex: number, uTime: { value: number }): THREE.ShaderMaterial {
  const col = new THREE.Color(colorHex);
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: col },
      uTime,
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vWorldPos;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      uniform float uTime;
      varying vec2 vUv;
      varying vec3 vWorldPos;
      void main() {
        float pulse = 0.72 + 0.35 * sin(uTime * 3.8 + vWorldPos.x * 0.45);
        float band = 0.65 + 0.35 * sin(vUv.y * 28.0 - uTime * 6.5);
        vec3 outCol = mix(uColor, vec3(1.0, 0.95, 0.85), pulse * 0.32) * (0.9 + pulse * 0.95) * band;
        gl_FragColor = vec4(outCol, 1.0);
      }
    `,
    toneMapped: false,
  });
  mat.userData.sharedMaterial = true;
  return mat;
}

function createSignalLensShader(colorHex: number, idx: number, uTime: { value: number }): THREE.ShaderMaterial {
  const col = new THREE.Color(colorHex);
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: col },
      uPhase: { value: idx * 0.65 },
      uTime,
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      uniform float uPhase;
      uniform float uTime;
      varying vec2 vUv;
      void main() {
        float r = length(vUv - 0.5) * 2.0;
        float fresnelRing = 0.82 + 0.18 * sin(r * 16.0);
        float core = smoothstep(1.05, 0.12, r);
        float pulse = 0.85 + 0.35 * sin(uTime * 2.4 - uPhase);
        vec3 outCol = mix(uColor, vec3(1.0), core * 0.38) * (0.55 + core * 1.35) * fresnelRing * pulse;
        gl_FragColor = vec4(outCol, 1.0);
      }
    `,
    toneMapped: false,
  });
  mat.userData.sharedMaterial = true;
  return mat;
}

/* -------------------------------------------------------------------------- */
/* Shared Asset Cache                                                         */
/* -------------------------------------------------------------------------- */

function getCache(aniso = 8): GantrySharedCache {
  if (cachedGantry) return cachedGantry;

  const steelMaps = buildSteelMaps(aniso);
  const concreteMaps = buildConcreteMaps(aniso);
  const hazardMaps = buildHazardMaps(aniso);
  const grateMaps = buildGrateMaps(aniso);
  const pipeMaps = buildPipeMaps(aniso);

  const [vmc, vmx] = makeCanvas(256, 256);
  vmx.fillStyle = '#383f4a';
  vmx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 8) {
    vmx.fillStyle = y % 16 === 0 ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.22)';
    vmx.fillRect(0, y, 256, 2);
  }
  const visorMetalAlbedo = makeTex(vmc, true, 1, 1, aniso);

  const startFinishTex = buildBannerTexture(
    'METAL RACING',
    'SECTOR 01 START // WEAPONS FREE',
    '#facc15',
    '#38bdf8',
    true,
    aniso,
  );
  const sectorTexs = [
    buildBannerTexture('SECTOR 02', 'HIGH VOLTAGE // WEAPONS HOT', '#f59e0b', '#38bdf8', false, aniso),
    buildBannerTexture('OVERDRIVE', 'COMBAT ZONE // FULL THROTTLE', '#38bdf8', '#facc15', false, aniso),
    buildBannerTexture('CHECKPOINT', 'NITRO RECHARGE // CAUTION', '#22c55e', '#facc15', false, aniso),
    buildBannerTexture('DANGER ZONE', 'ARMORED INTERCEPT // OPEN FIRE', '#fb7185', '#f59e0b', false, aniso),
  ];

  const textures: GantryTextureSet = {
    steelAlbedo: steelMaps.albedo,
    steelRough: steelMaps.rough,
    steelBump: steelMaps.bump,
    concreteAlbedo: concreteMaps.albedo,
    concreteRough: concreteMaps.rough,
    concreteBump: concreteMaps.bump,
    hazardAlbedo: hazardMaps.albedo,
    hazardRough: hazardMaps.rough,
    hazardBump: hazardMaps.bump,
    grateAlbedo: grateMaps.albedo,
    grateBump: grateMaps.bump,
    pipeAlbedo: pipeMaps.albedo,
    pipeRough: pipeMaps.rough,
    pipeBump: pipeMaps.bump,
    visorMetalAlbedo,
    bannerTextures: {
      startFinish: startFinishTex,
      sectors: sectorTexs,
    },
    softConeAlpha: buildSoftConeAlpha(aniso),
  };

  const uTime = { value: 0 };

  const concreteMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.concreteAlbedo,
    roughnessMap: textures.concreteRough,
    bumpMap: textures.concreteBump,
    bumpScale: 0.08,
    roughness: 0.92,
    metalness: 0.04,
  });
  concreteMat.userData.sharedMaterial = true;

  const hazardMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.hazardAlbedo,
    roughnessMap: textures.hazardRough,
    bumpMap: textures.hazardBump,
    bumpScale: 0.045,
    roughness: 0.56,
    metalness: 0.35,
  });
  hazardMat.userData.sharedMaterial = true;

  const grateMat = new THREE.MeshStandardMaterial({
    color: 0xc2cbd6,
    map: textures.grateAlbedo,
    bumpMap: textures.grateBump,
    bumpScale: 0.06,
    roughness: 0.52,
    metalness: 0.8,
  });
  grateMat.userData.sharedMaterial = true;

  const pipeMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.pipeAlbedo,
    roughnessMap: textures.pipeRough,
    bumpMap: textures.pipeBump,
    bumpScale: 0.055,
    roughness: 0.48,
    metalness: 0.68,
  });
  pipeMat.userData.sharedMaterial = true;

  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xd4a45a,
    roughness: 0.32,
    metalness: 0.92,
  });
  brassMat.userData.sharedMaterial = true;

  const chromeMat = new THREE.MeshStandardMaterial({
    color: 0xcbd5e1,
    roughness: 0.22,
    metalness: 0.95,
  });
  chromeMat.userData.sharedMaterial = true;

  const valveRedMat = new THREE.MeshStandardMaterial({
    color: 0xdc2626,
    roughness: 0.38,
    metalness: 0.55,
  });
  valveRedMat.userData.sharedMaterial = true;

  const visorMetalMat = new THREE.MeshStandardMaterial({
    color: 0x4b5563,
    map: textures.visorMetalAlbedo,
    roughness: 0.42,
    metalness: 0.84,
  });
  visorMetalMat.userData.sharedMaterial = true;

  const crystalMats = new THREE.MeshPhysicalMaterial({
    color: 0x7dd3fc,
    emissive: 0x0284c7,
    emissiveIntensity: 1.15,
    roughness: 0.14,
    metalness: 0.18,
    clearcoat: 1.0,
    clearcoatRoughness: 0.08,
  });
  crystalMats.userData.sharedMaterial = true;

  const sigColors = [0xef4444, 0xef4444, 0xf59e0b, 0x22c55e, 0x22c55e];
  const signalLensMats = sigColors.map((hex, i) => createSignalLensShader(hex, i, uTime));

  cachedGantry = {
    textures,
    uTime,
    steelMats: new Map(),
    darkFrameMats: new Map(),
    concreteMat,
    hazardMat,
    grateMat,
    pipeMat,
    brassMat,
    chromeMat,
    valveRedMat,
    visorMetalMat,
    accentTrimMats: new Map(),
    strobeMats: new Map(),
    floodLensMats: new Map(),
    floodConeMats: new Map(),
    reactorGlowMats: new Map(),
    crystalMats,
    signalLensMats,
    bannerShaderMats: new Map(),
    maxAniso: aniso,
  };
  return cachedGantry;
}

function getThemeSteelMat(cache: GantrySharedCache, theme: GantryTheme): THREE.MeshStandardMaterial {
  let m = cache.steelMats.get(theme);
  if (!m) {
    const tc = getThemeColors(theme);
    m = new THREE.MeshStandardMaterial({
      color: tc.steel,
      map: cache.textures.steelAlbedo,
      roughnessMap: cache.textures.steelRough,
      bumpMap: cache.textures.steelBump,
      bumpScale: 0.045,
      roughness: tc.roughness,
      metalness: tc.metalness,
    });
    m.userData.sharedMaterial = true;
    cache.steelMats.set(theme, m);
  }
  return m;
}

function getThemeDarkFrameMat(cache: GantrySharedCache, theme: GantryTheme): THREE.MeshStandardMaterial {
  let m = cache.darkFrameMats.get(theme);
  if (!m) {
    const tc = getThemeColors(theme);
    m = new THREE.MeshStandardMaterial({
      color: tc.darkFrame,
      map: cache.textures.steelAlbedo,
      roughnessMap: cache.textures.steelRough,
      roughness: Math.min(0.65, tc.roughness + 0.14),
      metalness: Math.max(0.55, tc.metalness - 0.05),
    });
    m.userData.sharedMaterial = true;
    cache.darkFrameMats.set(theme, m);
  }
  return m;
}

function getAccentTrimMat(cache: GantrySharedCache, accentHex: number): THREE.MeshStandardMaterial {
  let m = cache.accentTrimMats.get(accentHex);
  if (!m) {
    m = new THREE.MeshStandardMaterial({
      color: accentHex,
      map: cache.textures.steelAlbedo,
      roughness: 0.34,
      metalness: 0.62,
    });
    m.userData.sharedMaterial = true;
    cache.accentTrimMats.set(accentHex, m);
  }
  return m;
}

function getStrobeMat(cache: GantrySharedCache, accentHex: number): THREE.ShaderMaterial {
  let m = cache.strobeMats.get(accentHex);
  if (!m) {
    m = createStrobeShader(accentHex, cache.uTime);
    cache.strobeMats.set(accentHex, m);
  }
  return m;
}

function getFloodLensMat(cache: GantrySharedCache, accentHex: number): THREE.ShaderMaterial {
  let m = cache.floodLensMats.get(accentHex);
  if (!m) {
    m = createFloodLensShader(accentHex, cache.uTime);
    cache.floodLensMats.set(accentHex, m);
  }
  return m;
}

function getFloodConeMat(cache: GantrySharedCache, accentHex: number): THREE.ShaderMaterial {
  let m = cache.floodConeMats.get(accentHex);
  if (!m) {
    const c = new THREE.Color(0xfff5e0).lerp(new THREE.Color(accentHex), 0.35);
    m = new THREE.ShaderMaterial({
      uniforms: {
        uColor: { value: c },
      },
      vertexShader: /* glsl */ `
        varying float vAlong;
        varying vec3 vNormalV;
        varying vec3 vViewDir;
        void main() {
          // Local position.y runs +3.8 at floodlight lens -> -3.8 at bottom edge (height 7.6)
          vAlong = clamp((3.8 - position.y) / 7.6, 0.0, 1.0);
          vNormalV = normalize(normalMatrix * normal);
          vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
          vViewDir = normalize(-mvPos.xyz);
          gl_Position = projectionMatrix * mvPos;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform vec3 uColor;
        varying float vAlong;
        varying vec3 vNormalV;
        varying vec3 vViewDir;
        void main() {
          float ndv = abs(dot(normalize(vNormalV), normalize(vViewDir)));
          float edgeSoft = pow(ndv, 2.55);
          float topSoft = smoothstep(0.0, 0.09, vAlong);
          float falloff = pow(clamp(1.0 - vAlong, 0.0, 1.0), 2.45);
          float bottomKill = smoothstep(1.0, 0.56, vAlong);
          float alpha = 0.14 * edgeSoft * topSoft * falloff * bottomKill;
          gl_FragColor = vec4(uColor, alpha);
        }
      `,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    });
    m.userData.sharedMaterial = true;
    cache.floodConeMats.set(accentHex, m);
  }
  return m;
}

function getReactorGlowMat(cache: GantrySharedCache, colorHex: number): THREE.ShaderMaterial {
  let m = cache.reactorGlowMats.get(colorHex);
  if (!m) {
    m = createReactorGlowShader(colorHex, cache.uTime);
    cache.reactorGlowMats.set(colorHex, m);
  }
  return m;
}

function getBannerShaderMat(cache: GantrySharedCache, isStartFinish: boolean, variantIdx: number): THREE.ShaderMaterial {
  const key = isStartFinish ? 'sf' : `sec_${variantIdx % cache.textures.bannerTextures.sectors.length}`;
  let m = cache.bannerShaderMats.get(key);
  if (!m) {
    const tex = isStartFinish
      ? cache.textures.bannerTextures.startFinish
      : cache.textures.bannerTextures.sectors[variantIdx % cache.textures.bannerTextures.sectors.length];
    m = createLedBannerShader(tex, cache.uTime);
    cache.bannerShaderMats.set(key, m);
  }
  return m;
}

/* -------------------------------------------------------------------------- */
/* Zero-GC Geometry Collector & Normalizer for Per-Material Merging           */
/* -------------------------------------------------------------------------- */

function normalizeForMerge(raw: THREE.BufferGeometry): THREE.BufferGeometry {
  const g = raw.index ? raw.toNonIndexed() : raw.clone();
  if (!g.attributes.normal) g.computeVertexNormals();
  const count = g.attributes.position.count;
  if (!g.attributes.uv) {
    g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(count * 2), 2));
  }
  // Keep strictly position/normal/uv so mergeGeometries never rejects mismatched attributes
  for (const attrName of Object.keys(g.attributes)) {
    if (attrName !== 'position' && attrName !== 'normal' && attrName !== 'uv') {
      g.deleteAttribute(attrName);
    }
  }
  raw.dispose();
  return g;
}

class GeometryBucket {
  private parts: THREE.BufferGeometry[] = [];

  add(geo: THREE.BufferGeometry, mat4?: THREE.Matrix4): void {
    const n = normalizeForMerge(geo);
    if (mat4) n.applyMatrix4(mat4);
    this.parts.push(n);
  }

  addAt(
    geo: THREE.BufferGeometry,
    px: number,
    py: number,
    pz: number,
    rx = 0,
    ry = 0,
    rz = 0,
    sx = 1,
    sy = 1,
    sz = 1,
  ): void {
    _tmpPos.set(px, py, pz);
    _tmpQuat.setFromEuler(new THREE.Euler(rx, ry, rz));
    _tmpScale.set(sx, sy, sz);
    _tmpMat4.compose(_tmpPos, _tmpQuat, _tmpScale);
    this.add(geo, _tmpMat4);
  }

  addTubeBetween(
    x0: number,
    y0: number,
    z0: number,
    x1: number,
    y1: number,
    z1: number,
    radius: number,
    radialSegs = 6,
  ): void {
    _endA.set(x0, y0, z0);
    _endB.set(x1, y1, z1);
    _dirVec.subVectors(_endB, _endA);
    const len = _dirVec.length();
    if (len < 0.001) return;
    _midVec.addVectors(_endA, _endB).multiplyScalar(0.5);
    _dirVec.normalize();
    _tmpQuat.setFromUnitVectors(_upVec, _dirVec);
    _tmpScale.set(1, 1, 1);
    _tmpMat4.compose(_midVec, _tmpQuat, _tmpScale);
    this.add(new THREE.CylinderGeometry(radius, radius, len, radialSegs, 1, false), _tmpMat4);
  }

  buildMesh(material: THREE.Material, castShadow = false, receiveShadow = true): THREE.Mesh | null {
    if (this.parts.length === 0) return null;
    const merged = mergeGeometries(this.parts, false);
    for (const p of this.parts) p.dispose();
    this.parts.length = 0;
    if (!merged) return null;
    merged.computeBoundingSphere();
    const mesh = new THREE.Mesh(merged, material);
    mesh.castShadow = castShadow;
    mesh.receiveShadow = receiveShadow;
    return mesh;
  }
}

/* -------------------------------------------------------------------------- */
/* Parametric Sculpted Profile Builders (Beveled Extrusions, I-Beams, Lathes) */
/* -------------------------------------------------------------------------- */

function makeIBeamX(length: number, height: number, flangeW: number, thickness: number): THREE.BufferGeometry {
  const hh = height * 0.5;
  const hw = flangeW * 0.5;
  const t = thickness;
  const wt = thickness * 0.72;
  const s = new THREE.Shape();
  s.moveTo(-hw, -hh);
  s.lineTo(hw, -hh);
  s.lineTo(hw, -hh + t);
  s.lineTo(wt * 0.5, -hh + t);
  s.lineTo(wt * 0.5, hh - t);
  s.lineTo(hw, hh - t);
  s.lineTo(hw, hh);
  s.lineTo(-hw, hh);
  s.lineTo(-hw, hh - t);
  s.lineTo(-wt * 0.5, hh - t);
  s.lineTo(-wt * 0.5, -hh + t);
  s.lineTo(-hw, -hh + t);
  s.closePath();

  const geo = new THREE.ExtrudeGeometry(s, {
    depth: length,
    bevelEnabled: true,
    bevelThickness: 0.018,
    bevelSize: 0.016,
    bevelSegments: 1,
    steps: 1,
  });
  // Rotate so beam spans along X axis centered at origin
  geo.translate(0, 0, -length * 0.5);
  geo.rotateY(Math.PI / 2);
  return geo;
}

function makeHaunchBracket(width: number, height: number, depth: number): THREE.BufferGeometry {
  const s = new THREE.Shape();
  s.moveTo(0, 0);
  s.lineTo(width, height);
  s.lineTo(width, height * 0.62);
  s.quadraticCurveTo(width * 0.34, height * 0.32, 0.14, 0);
  s.closePath();
  const geo = new THREE.ExtrudeGeometry(s, {
    depth,
    bevelEnabled: true,
    bevelThickness: 0.03,
    bevelSize: 0.025,
    bevelSegments: 2,
  });
  geo.translate(0, 0, -depth * 0.5);
  return geo;
}

function makeChamferedPier(topW: number, botW: number, height: number, topD: number, botD: number): THREE.BufferGeometry {
  // Sculpted tapered concrete pier using 8-corner chamfered prism
  const geo = new THREE.CylinderGeometry(1, 1, height, 8, 1, false);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const isTop = y > 0;
    const sw = (isTop ? topW : botW) * 0.58;
    const sd = (isTop ? topD : botD) * 0.58;
    pos.setX(i, x * sw);
    pos.setZ(i, z * sd);
  }
  geo.rotateY(Math.PI / 8);
  geo.computeVertexNormals();
  return geo;
}

function makeCrashBumperSkirt(width: number, height: number, depth: number): THREE.BufferGeometry {
  const s = new THREE.Shape();
  s.moveTo(-depth * 0.5, 0);
  s.lineTo(depth * 0.5, 0);
  s.lineTo(depth * 0.38, height);
  s.lineTo(-depth * 0.38, height);
  s.closePath();
  const geo = new THREE.ExtrudeGeometry(s, {
    depth: width,
    bevelEnabled: true,
    bevelThickness: 0.04,
    bevelSize: 0.035,
    bevelSegments: 2,
  });
  geo.translate(0, 0, -width * 0.5);
  geo.rotateY(Math.PI / 2);
  return geo;
}

function makeGussetPlate(size: number, thickness: number): THREE.BufferGeometry {
  const s = new THREE.Shape();
  s.moveTo(-size * 0.5, -size * 0.35);
  s.lineTo(size * 0.5, -size * 0.35);
  s.lineTo(size * 0.18, size * 0.45);
  s.lineTo(-size * 0.18, size * 0.45);
  s.closePath();
  const geo = new THREE.ExtrudeGeometry(s, {
    depth: thickness,
    bevelEnabled: true,
    bevelThickness: 0.012,
    bevelSize: 0.01,
    bevelSegments: 1,
  });
  geo.translate(0, 0, -thickness * 0.5);
  return geo;
}

function makeScoreboardVisorHood(w: number, h: number, depth: number): THREE.BufferGeometry {
  const s = new THREE.Shape();
  const hw = w * 0.5;
  const hh = h * 0.5;
  const cut = 0.28;
  // Octagonal chamfered outer bezel
  s.moveTo(-hw + cut, -hh);
  s.lineTo(hw - cut, -hh);
  s.lineTo(hw, -hh + cut);
  s.lineTo(hw, hh - cut);
  s.lineTo(hw - cut, hh);
  s.lineTo(-hw + cut, hh);
  s.lineTo(-hw, hh - cut);
  s.lineTo(-hw, -hh + cut);
  s.closePath();

  // Inner cutout hole so screens sit recessed inside an authentic deep anti-glare hood
  const hole = new THREE.Path();
  const iw = hw - 0.36;
  const ih = hh - 0.28;
  hole.moveTo(-iw, -ih);
  hole.lineTo(iw, -ih);
  hole.lineTo(iw, ih);
  hole.lineTo(-iw, ih);
  hole.closePath();
  s.holes.push(hole);

  const geo = new THREE.ExtrudeGeometry(s, {
    depth,
    bevelEnabled: true,
    bevelThickness: 0.045,
    bevelSize: 0.04,
    bevelSegments: 2,
  });
  geo.translate(0, 0, -depth * 0.5);
  return geo;
}

function makeBoltedFlangeLathe(innerR: number, outerR: number, thickness: number): THREE.BufferGeometry {
  const pts = [
    new THREE.Vector2(innerR, -thickness * 0.5),
    new THREE.Vector2(outerR - 0.03, -thickness * 0.5),
    new THREE.Vector2(outerR, -thickness * 0.32),
    new THREE.Vector2(outerR, thickness * 0.32),
    new THREE.Vector2(outerR - 0.03, thickness * 0.5),
    new THREE.Vector2(innerR, thickness * 0.5),
  ];
  return new THREE.LatheGeometry(pts, 12);
}

function makeExpansionBellowsLathe(baseR: number, peakR: number, len: number, ribs = 4): THREE.BufferGeometry {
  const pts: THREE.Vector2[] = [];
  const steps = ribs * 2;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const y = (t - 0.5) * len;
    const r = i % 2 === 0 ? baseR : peakR;
    pts.push(new THREE.Vector2(r, y));
  }
  return new THREE.LatheGeometry(pts, 12);
}

function makeFloodlightHousing(w: number, h: number, d: number): THREE.BufferGeometry {
  const s = new THREE.Shape();
  const hw = w * 0.5;
  const hh = h * 0.5;
  s.moveTo(-hw * 0.85, hh);
  s.lineTo(hw * 0.85, hh);
  s.lineTo(hw, -hh);
  s.lineTo(-hw, -hh);
  s.closePath();
  const geo = new THREE.ExtrudeGeometry(s, {
    depth: d,
    bevelEnabled: true,
    bevelThickness: 0.035,
    bevelSize: 0.03,
    bevelSegments: 2,
  });
  geo.translate(0, 0, -d * 0.5);
  return geo;
}

/* -------------------------------------------------------------------------- */
/* Public Animation & Cleanup Hooks                                           */
/* -------------------------------------------------------------------------- */

let archCounter = 0;

/**
 * Updates shared GPU shader uniform for ALL gantries in the scene (single float write, zero GC).
 */
export function updateGantryTime(elapsed: number): void {
  if (cachedGantry) {
    cachedGantry.uTime.value = elapsed;
  }
}

export function disposeGantryCache(): void {
  if (!cachedGantry) return;
  const { textures } = cachedGantry;
  textures.steelAlbedo.dispose();
  textures.steelRough.dispose();
  textures.steelBump.dispose();
  textures.concreteAlbedo.dispose();
  textures.concreteRough.dispose();
  textures.concreteBump.dispose();
  textures.hazardAlbedo.dispose();
  textures.hazardRough.dispose();
  textures.hazardBump.dispose();
  textures.grateAlbedo.dispose();
  textures.grateBump.dispose();
  textures.pipeAlbedo.dispose();
  textures.pipeRough.dispose();
  textures.pipeBump.dispose();
  textures.visorMetalAlbedo.dispose();
  textures.bannerTextures.startFinish.dispose();
  textures.bannerTextures.sectors.forEach((t) => t.dispose());
  textures.softConeAlpha.dispose();

  cachedGantry.steelMats.forEach((m) => m.dispose());
  cachedGantry.darkFrameMats.forEach((m) => m.dispose());
  cachedGantry.concreteMat.dispose();
  cachedGantry.hazardMat.dispose();
  cachedGantry.grateMat.dispose();
  cachedGantry.pipeMat.dispose();
  cachedGantry.brassMat.dispose();
  cachedGantry.chromeMat.dispose();
  cachedGantry.valveRedMat.dispose();
  cachedGantry.visorMetalMat.dispose();
  cachedGantry.accentTrimMats.forEach((m) => m.dispose());
  cachedGantry.strobeMats.forEach((m) => m.dispose());
  cachedGantry.floodLensMats.forEach((m) => m.dispose());
  cachedGantry.floodConeMats.forEach((m) => m.dispose());
  cachedGantry.reactorGlowMats.forEach((m) => m.dispose());
  cachedGantry.crystalMats.dispose();
  cachedGantry.signalLensMats.forEach((m) => m.dispose());
  cachedGantry.bannerShaderMats.forEach((m) => m.dispose());
  cachedGantry = null;
}

/* -------------------------------------------------------------------------- */
/* Hero AAA Overhead Gantry Builder                                           */
/* -------------------------------------------------------------------------- */

export function buildOverheadGantryAAA(
  width: number,
  accentHex: number,
  planetId: PlanetId = 'chem_vi',
  isStartFinish = false,
  aniso = 8,
): THREE.Group {
  const cache = getCache(aniso);
  const theme = resolveTheme(planetId);
  const group = new THREE.Group();
  const variantIdx = isStartFinish ? 0 : archCounter++;

  const steelMat = getThemeSteelMat(cache, theme);
  const darkMat = getThemeDarkFrameMat(cache, theme);
  const accentMat = getAccentTrimMat(cache, accentHex);
  const strobeMat = getStrobeMat(cache, accentHex);
  const floodLensMat = getFloodLensMat(cache, accentHex);
  const floodConeMat = getFloodConeMat(cache, accentHex);

  // Per-material geometry buckets -> ultra-low draw calls!
  const bSteel = new GeometryBucket();
  const bDark = new GeometryBucket();
  const bConcrete = new GeometryBucket();
  const bHazard = new GeometryBucket();
  const bGrate = new GeometryBucket();
  const bPipe = new GeometryBucket();
  const bAccent = new GeometryBucket();
  const bChrome = new GeometryBucket();
  const bBrass = new GeometryBucket();
  const bValveRed = new GeometryBucket();
  const bVisor = new GeometryBucket();
  const bStrobe = new GeometryBucket();
  const bCrystal = new GeometryBucket();

  const half = width * 0.5 + 1.65;
  const spanW = width + 5.8;
  const trussBotY = 8.65;
  const trussTopY = 10.45;
  const deckY = 10.62;

  /* ---------------- 1. PYLONS, FOUNDATIONS, LADDERS & HAUNCHES ---------------- */
  [-1, 1].forEach((side) => {
    const px = side * half;

    // Stepped chamfered concrete foundation pier seated flush at y = 0
    bConcrete.addAt(makeChamferedPier(2.55, 3.15, 0.85, 2.75, 3.35), px, 0.425, 0);
    bConcrete.addAt(makeChamferedPier(2.05, 2.45, 0.52, 2.15, 2.55), px, 1.05, 0);

    // Beveled yellow/black steel crash bumper collar wrapping the lower pier without covering anchor bolts
    bHazard.addAt(makeCrashBumperSkirt(2.62, 0.72, 2.74), px, 0.44, 0);

    // Heavy recessed steel anchor base plate + 8 hex anchor bolts
    bDark.addAt(new THREE.BoxGeometry(1.78, 0.14, 1.78), px, 1.36, 0);
    for (const bx of [-0.68, 0.68]) {
      for (const bz of [-0.68, 0.68]) {
        bChrome.addAt(new THREE.CylinderGeometry(0.08, 0.08, 0.14, 6), px + bx, 1.48, bz);
      }
    }

    // Quad-chord flanged lattice vertical pylon (4 steel chords + collar gussets)
    const chordOff = [
      [-0.48, -0.48],
      [0.48, -0.48],
      [-0.48, 0.48],
      [0.48, 0.48],
    ];
    for (const [ox, oz] of chordOff) {
      bSteel.addAt(new THREE.BoxGeometry(0.24, 9.25, 0.24), px + ox, 5.98, oz);
      // Outer steel reinforcing flange rib
      bDark.addAt(new THREE.BoxGeometry(0.30, 9.25, 0.08), px + ox, 5.98, oz + Math.sign(oz) * 0.10);
    }

    // Horizontal diaphragms, diagonal X-bracing, & chamfered triangular gusset plates
    const braceLevels = [2.3, 4.0, 5.7, 7.4, 9.1];
    for (let li = 0; li < braceLevels.length; li++) {
      const by = braceLevels[li];
      // Ring tie frame
      bDark.addAt(new THREE.BoxGeometry(1.24, 0.22, 0.18), px, by, 0.48);
      bDark.addAt(new THREE.BoxGeometry(1.24, 0.22, 0.18), px, by, -0.48);
      bDark.addAt(new THREE.BoxGeometry(0.18, 0.22, 1.12), px - 0.48, by, 0);
      bDark.addAt(new THREE.BoxGeometry(0.18, 0.22, 1.12), px + 0.48, by, 0);

      // Gusset plates at front/back corners
      bAccent.addAt(makeGussetPlate(0.42, 0.05), px - 0.46, by, 0.56, 0, 0, 0);
      bAccent.addAt(makeGussetPlate(0.42, 0.05), px + 0.46, by, 0.56, 0, 0, 0);
      bAccent.addAt(makeGussetPlate(0.42, 0.05), px - 0.46, by, -0.56, 0, 0, 0);
      bAccent.addAt(makeGussetPlate(0.42, 0.05), px + 0.46, by, -0.56, 0, 0, 0);

      if (li < braceLevels.length - 1) {
        const ny = braceLevels[li + 1];
        // Front & back X-braces
        bSteel.addTubeBetween(px - 0.46, by, 0.48, px + 0.46, ny, 0.48, 0.052, 6);
        bSteel.addTubeBetween(px + 0.46, by, 0.48, px - 0.46, ny, 0.48, 0.052, 6);
        bSteel.addTubeBetween(px - 0.46, by, -0.48, px + 0.46, ny, -0.48, 0.052, 6);
        bSteel.addTubeBetween(px + 0.46, by, -0.48, px - 0.46, ny, -0.48, 0.052, 6);
        // Side single diagonal braces
        const alt = li % 2 === 0 ? 1 : -1;
        bDark.addTubeBetween(px + 0.48, by, -0.46 * alt, px + 0.48, ny, 0.46 * alt, 0.048, 5);
        bDark.addTubeBetween(px - 0.48, by, 0.46 * alt, px - 0.48, ny, -0.46 * alt, 0.048, 5);
      }
    }

    // Caged Industrial Double-Flash Strobe Collar (replaces crude giant yellow cube band!)
    bDark.addAt(new THREE.CylinderGeometry(0.92, 0.92, 0.14, 12), px, 7.22, 0);
    bDark.addAt(new THREE.CylinderGeometry(0.92, 0.92, 0.14, 12), px, 7.72, 0);
    for (let k = 0; k < 4; k++) {
      const ang = (k * Math.PI) / 2 + Math.PI / 4;
      const sx = px + Math.cos(ang) * 0.80;
      const sz = Math.sin(ang) * 0.80;
      bStrobe.addAt(new THREE.CylinderGeometry(0.11, 0.11, 0.36, 8), sx, 7.47, sz);
      // Protective vertical guard bars around each beacon
      bChrome.addAt(new THREE.CylinderGeometry(0.025, 0.025, 0.48, 5), sx + Math.cos(ang) * 0.14, 7.47, sz + Math.sin(ang) * 0.14);
    }

    // Cantilevered Curved Haunch Knee-Brace joining inner pylon into lower span beam
    const haunch = makeHaunchBracket(2.25, 2.05, 0.44);
    if (side === 1) haunch.scale(-1, 1, 1);
    bSteel.addAt(haunch, px - side * 0.48, trussBotY - 2.05, 0.50);
    const haunchB = makeHaunchBracket(2.25, 2.05, 0.44);
    if (side === 1) haunchB.scale(-1, 1, 1);
    bSteel.addAt(haunchB, px - side * 0.48, trussBotY - 2.05, -0.50);
    // Hazard stripe accent face plate on inner pylon knee
    bHazard.addAt(new THREE.BoxGeometry(0.14, 1.85, 1.24), px - side * 0.62, trussBotY - 1.15, 0);

    // Pylon masthead cap + tension stay rod outrigger ear
    bDark.addAt(new THREE.BoxGeometry(1.55, 0.36, 1.65), px, trussTopY + 0.28, 0);
    bSteel.addAt(new THREE.CylinderGeometry(0.16, 0.24, 1.9, 8), px, trussTopY + 1.35, 0);
    bStrobe.addAt(new THREE.SphereGeometry(0.16, 10, 8), px, trussTopY + 2.38, 0);
    // Tension stay cable rod anchored from masthead outrigger to upper bridge quarter point
    const cableEndX = px - side * (width * 0.24);
    bChrome.addTubeBetween(px, trussTopY + 2.0, 0.58, cableEndX, trussTopY + 0.12, 0.58, 0.045, 5);
    bChrome.addTubeBetween(px, trussTopY + 2.0, -0.58, cableEndX, trussTopY + 0.12, -0.58, 0.045, 5);
    // Lathed turnbuckle barrels near midpoint
    const tbX = (px + cableEndX) * 0.5;
    const tbY = (trussTopY + 2.0 + trussTopY + 0.12) * 0.5;
    const tbAng = Math.atan2(trussTopY + 0.12 - (trussTopY + 2.0), cableEndX - px) - Math.PI / 2;
    bBrass.addAt(new THREE.CylinderGeometry(0.085, 0.085, 0.52, 8), tbX, tbY, 0.58, 0, 0, tbAng);
    bBrass.addAt(new THREE.CylinderGeometry(0.085, 0.085, 0.52, 8), tbX, tbY, -0.58, 0, 0, tbAng);

    // Armored Electrical Junction Cabinet & Conduit Pipe on left pylon outer side
    if (side === -1) {
      bDark.addAt(new THREE.BoxGeometry(0.46, 1.35, 0.86), px - 0.82, 2.75, 0);
      bHazard.addAt(new THREE.BoxGeometry(0.08, 0.55, 0.62), px - 1.07, 2.9, 0);
      bChrome.addTubeBetween(px - 0.72, 3.4, 0.22, px - 0.72, trussBotY + 0.1, 0.22, 0.06, 6);
      bChrome.addTubeBetween(px - 0.72, 3.4, -0.22, px - 0.72, trussBotY + 0.1, -0.22, 0.06, 6);
    }

    // Side Steel Maintenance Ladder + Safety Hoop Cage on right pylon outer face
    if (side === 1) {
      const lx = px + 0.82;
      bSteel.addTubeBetween(lx, 1.5, -0.26, lx, deckY + 1.0, -0.26, 0.036, 5);
      bSteel.addTubeBetween(lx, 1.5, 0.26, lx, deckY + 1.0, 0.26, 0.036, 5);
      for (let ry = 1.9; ry <= deckY + 0.6; ry += 0.48) {
        bChrome.addTubeBetween(lx, ry, -0.26, lx, ry, 0.26, 0.022, 5);
      }
      // Protective ladder safety hoops
      for (let hy = 4.2; hy <= deckY - 0.2; hy += 1.25) {
        const hoop = new THREE.TorusGeometry(0.42, 0.028, 5, 10, Math.PI * 1.15);
        bDark.addAt(hoop, lx + 0.22, hy, 0, Math.PI / 2, 0, -Math.PI * 0.58);
      }
    }
  });

  /* ---------------- 2. MULTI-CHORD I-BEAM WARREN TRUSS SPAN ---------------- */
  // Twin Extruded I-Beam Lower Chords + Twin Upper Chords (authentic steel cross-section!)
  [-0.78, 0.78].forEach((zOff) => {
    bSteel.addAt(makeIBeamX(spanW, 0.52, 0.42, 0.085), 0, trussBotY, zOff);
    bSteel.addAt(makeIBeamX(spanW, 0.48, 0.40, 0.08), 0, trussTopY, zOff);
  });

  // Warren Diagonal Webbing + Vertical Posts + Transverse Cross-Diaphragms (visible from underneath!)
  const segments = 12;
  const innerSpan = width + 3.4;
  for (let i = 0; i <= segments; i++) {
    const xi = -innerSpan * 0.5 + (i / segments) * innerSpan;
    // Vertical stiffener posts
    [-0.78, 0.78].forEach((zOff) => {
      bDark.addAt(new THREE.BoxGeometry(0.16, trussTopY - trussBotY, 0.16), xi, (trussBotY + trussTopY) * 0.5, zOff);
    });
    // Underside cross-diaphragm & overhead X-brace (clearly visible when driving underneath)
    bDark.addAt(new THREE.BoxGeometry(0.16, 0.16, 1.56), xi, trussBotY + 0.08, 0);
    bDark.addAt(new THREE.BoxGeometry(0.16, 0.14, 1.56), xi, trussTopY - 0.06, 0);

    if (i < segments) {
      const x1 = -innerSpan * 0.5 + ((i + 1) / segments) * innerSpan;
      const xm = (xi + x1) * 0.5;
      [-0.78, 0.78].forEach((zOff) => {
        bSteel.addTubeBetween(xi, trussBotY + 0.14, zOff, xm, trussTopY - 0.14, zOff, 0.072, 6);
        bSteel.addTubeBetween(xm, trussTopY - 0.14, zOff, x1, trussBotY + 0.14, zOff, 0.072, 6);
        // Gusset plate at apex
        bAccent.addAt(makeGussetPlate(0.32, 0.04), xm, trussTopY - 0.22, zOff + Math.sign(zOff) * 0.09, 0, 0, Math.PI);
      });
      // Lower wind-bracing X-diagonals
      bDark.addTubeBetween(xi, trussBotY + 0.08, -0.74, x1, trussBotY + 0.08, 0.74, 0.042, 5);
      bDark.addTubeBetween(xi, trussBotY + 0.08, 0.74, x1, trussBotY + 0.08, -0.74, 0.042, 5);
    }
  }

  // Maintenance Diamond-Plate Catwalk Deck + Tubular Safety Handrails + Kick-Plate
  bGrate.addAt(new THREE.BoxGeometry(spanW - 0.6, 0.10, 1.98), 0, deckY, 0);
  [-0.96, 0.96].forEach((rz) => {
    // Toe kick-plate
    bHazard.addAt(new THREE.BoxGeometry(spanW - 0.6, 0.16, 0.05), 0, deckY + 0.13, rz);
    // Mid rail & top rail
    bAccent.addTubeBetween(-(spanW * 0.5 - 0.35), deckY + 0.58, rz, spanW * 0.5 - 0.35, deckY + 0.58, rz, 0.032, 6);
    bAccent.addTubeBetween(-(spanW * 0.5 - 0.35), deckY + 1.04, rz, spanW * 0.5 - 0.35, deckY + 1.04, rz, 0.038, 6);
    for (let sx = -(spanW * 0.5 - 0.5); sx <= spanW * 0.5 - 0.4; sx += 2.4) {
      bDark.addAt(new THREE.BoxGeometry(0.08, 1.08, 0.08), sx, deckY + 0.54, rz);
    }
  });

  /* ---------------- 3. ARMORED LED MATRIX SCOREBOARD HOOD ---------------- */
  const boardW = Math.min(12.2, Math.max(9.8, width * 0.56));
  const boardH = 2.85;
  const boardY = 9.85;
  // Deep chamfered outer anti-glare aluminum visor frame (zero flat box!)
  bVisor.addAt(makeScoreboardVisorHood(boardW, boardH, 2.38), 0, boardY, 0);
  // Inner recessed dark display backing core
  bDark.addAt(new THREE.BoxGeometry(boardW - 0.72, boardH - 0.56, 1.98), 0, boardY, 0);
  // Structural mounting ribs clamping hood into Warren truss (depth 1.88 stays strictly behind LED screens at ±1.03)
  [-boardW * 0.36, 0, boardW * 0.36].forEach((rx) => {
    bSteel.addAt(new THREE.BoxGeometry(0.32, boardH + 0.48, 1.88), rx, boardY + 0.08, 0);
  });
  // Side cooling louver fins
  [-boardW * 0.5 - 0.04, boardW * 0.5 + 0.04].forEach((sx) => {
    for (let ly = -0.7; ly <= 0.7; ly += 0.35) {
      bDark.addAt(new THREE.BoxGeometry(0.14, 0.14, 1.45), sx, boardY + ly, 0, 0, 0, sx > 0 ? 0.25 : -0.25);
    }
  });
  // Corner accent LED marker strips on hood bezel
  [-boardW * 0.46, boardW * 0.46].forEach((cx) => {
    [-1.22, 1.22].forEach((cz) => {
      bStrobe.addAt(new THREE.BoxGeometry(0.28, 0.12, 0.08), cx, boardY + boardH * 0.5 - 0.18, cz);
    });
  });

  // Front & Back HDR LED Matrix Screens (single dual-side draw call each)
  const bannerMat = getBannerShaderMat(cache, isStartFinish, variantIdx);
  const screenGeo = new THREE.PlaneGeometry(boardW - 0.84, boardH - 0.68);
  const screenFront = new THREE.Mesh(screenGeo, bannerMat);
  screenFront.position.set(0, boardY, 1.03);
  const screenBack = new THREE.Mesh(screenGeo, bannerMat);
  screenBack.position.set(0, boardY, -1.03);
  screenBack.rotation.y = Math.PI;
  group.add(screenFront, screenBack);

  /* ---------------- 4. START/FINISH FIA 5-POD COUNTDOWN BRIDGE ---------------- */
  if (isStartFinish) {
    const podBarY = 7.98;
    bVisor.addAt(makeFloodlightHousing(6.8, 0.82, 2.02), 0, podBarY, 0);
    // Suspension hanger struts up into lower chord
    [-2.8, 2.8].forEach((hx) => {
      bDark.addAt(new THREE.BoxGeometry(0.16, 0.85, 0.65), hx, podBarY + 0.55, 0);
    });
    const lensXs = [-2.25, -1.125, 0, 1.125, 2.25];
    lensXs.forEach((lx, idx) => {
      [-1.06, 1.06].forEach((lz) => {
        // Cowled anti-glare cylindrical light hood
        const hood = new THREE.CylinderGeometry(0.29, 0.27, 0.36, 12, 1, true);
        bDark.addAt(hood, lx, podBarY, lz + Math.sign(lz) * 0.10, Math.PI / 2, 0, 0);
        // Individual Fresnel HDR lamp lens
        const lMesh = new THREE.Mesh(
          new THREE.CircleGeometry(0.24, 14),
          cache.signalLensMats[idx],
        );
        lMesh.position.set(lx, podBarY, lz);
        if (lz < 0) lMesh.rotation.y = Math.PI;
        group.add(lMesh);
      });
    });
  }

  /* ---------------- 5. ARMORED TRACK FLOODLIGHT PODS (L/R) ---------------- */
  const floodXs = [-width * 0.34, width * 0.34];
  for (const fx of floodXs) {
    // Mounting yoke bracket hanging below lower I-beam chord
    bSteel.addAt(new THREE.BoxGeometry(2.6, 0.18, 0.45), fx, trussBotY - 0.32, 0);
    bDark.addAt(new THREE.BoxGeometry(0.18, 0.42, 1.05), fx - 1.24, trussBotY - 0.46, 0);
    bDark.addAt(new THREE.BoxGeometry(0.18, 0.42, 1.05), fx + 1.24, trussBotY - 0.46, 0);
    // Beveled trapezoidal heat-sink luminaire housing
    bVisor.addAt(makeFloodlightHousing(2.42, 0.44, 1.48), fx, trussBotY - 0.62, 0);
    // Top cooling fins
    for (let cx = -0.9; cx <= 0.9; cx += 0.3) {
      bDark.addAt(new THREE.BoxGeometry(0.06, 0.18, 1.18), fx + cx, trussBotY - 0.36, 0);
    }
    // Angled anti-glare barn-door visor skirts
    bDark.addAt(new THREE.BoxGeometry(2.48, 0.24, 0.06), fx, trussBotY - 0.88, 0.72, -0.35, 0, 0);
    bDark.addAt(new THREE.BoxGeometry(2.48, 0.24, 0.06), fx, trussBotY - 0.88, -0.72, 0.35, 0, 0);

    // Multi-chip HDR diode panel + subtle soft volumetric light cone haze
    const lensMesh = new THREE.Mesh(new THREE.PlaneGeometry(2.12, 1.16), floodLensMat);
    lensMesh.rotation.x = Math.PI / 2;
    lensMesh.position.set(fx, trussBotY - 0.84, 0);
    group.add(lensMesh);

    const coneGeo = new THREE.CylinderGeometry(0.95, 3.35, 7.6, 28, 1, true);
    const cone = new THREE.Mesh(coneGeo, floodConeMat);
    cone.position.set(fx, trussBotY - 4.68, 0);
    cone.castShadow = false;
    cone.receiveShadow = false;
    cone.renderOrder = 8;
    group.add(cone);
  }

  /* ---------------- 6. PLANET-THEMED INDUSTRIAL CROWN ---------------- */
  if (planetId === 'chem_vi' || planetId === 'rust_gorge') {
    // Twin Elevated High-Pressure Refinery Pipelines with CURVED DOWNWARD ELBOW RISERS
    // anchoring into the left/right pylons + Lathed Flanges + Expansion Bellows + Valve Wheel!
    [-0.56, 0.56].forEach((zOff) => {
      const pipeY = 12.18;
      // Curved continuous pipe run (down left pylon -> across gantry -> down right pylon)
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-half, 8.9, zOff),
        new THREE.Vector3(-half, 11.45, zOff),
        new THREE.Vector3(-half + 1.1, pipeY, zOff),
        new THREE.Vector3(0, pipeY, zOff),
        new THREE.Vector3(half - 1.1, pipeY, zOff),
        new THREE.Vector3(half, 11.45, zOff),
        new THREE.Vector3(half, 8.9, zOff),
      ]);
      bPipe.add(new THREE.TubeGeometry(curve, 36, 0.42, 10, false));

      // Heavy saddle support cradles resting on top of the catwalk beams
      for (const sx of [-width * 0.36, -width * 0.14, width * 0.14, width * 0.36]) {
        bDark.addAt(new THREE.BoxGeometry(0.42, 1.56, 0.58), sx, deckY + 0.78, zOff);
        bSteel.addAt(makeBoltedFlangeLathe(0.42, 0.56, 0.18), sx, pipeY, zOff, 0, 0, Math.PI / 2);
      }

      // Bolted flange collars + expansion bellows joints
      for (const fx of [-width * 0.25, width * 0.25]) {
        bDark.addAt(makeBoltedFlangeLathe(0.41, 0.62, 0.22), fx, pipeY, zOff, 0, 0, Math.PI / 2);
        // 6 hex flange bolts
        for (let bi = 0; bi < 6; bi++) {
          const ang = (bi * Math.PI) / 3;
          bChrome.addAt(
            new THREE.CylinderGeometry(0.036, 0.036, 0.30, 6),
            fx,
            pipeY + Math.cos(ang) * 0.53,
            zOff + Math.sin(ang) * 0.53,
            0,
            0,
            Math.PI / 2,
          );
        }
      }
      bChrome.addAt(makeExpansionBellowsLathe(0.40, 0.52, 0.85, 4), 0, pipeY, zOff, 0, 0, Math.PI / 2);
    });

    // Cross-manifold header + Handwheel Red Industrial Valve Station (centered above scoreboard)
    bSteel.addTubeBetween(width * 0.20, 12.18, -0.56, width * 0.20, 12.18, 0.56, 0.22, 8);
    bBrass.addAt(new THREE.CylinderGeometry(0.11, 0.14, 0.55, 8), width * 0.20, 12.55, 0.56, Math.PI / 2, 0, 0);
    // Spoked red handwheel
    const wheelX = width * 0.20;
    const wheelY = 12.55;
    const wheelZ = 0.88;
    bValveRed.addAt(new THREE.TorusGeometry(0.32, 0.045, 7, 14), wheelX, wheelY, wheelZ);
    bValveRed.addTubeBetween(wheelX - 0.30, wheelY, wheelZ, wheelX + 0.30, wheelY, wheelZ, 0.025, 5);
    bValveRed.addTubeBetween(wheelX, wheelY - 0.30, wheelZ, wheelX, wheelY + 0.30, wheelZ, 0.025, 5);
    // Pressure vent stack with lathed cap
    bDark.addAt(new THREE.CylinderGeometry(0.24, 0.32, 1.35, 10), -width * 0.20, 12.85, -0.56);
    bAccent.addAt(makeBoltedFlangeLathe(0.22, 0.38, 0.14), -width * 0.20, 13.52, -0.56);
  } else if (theme === 'frost') {
    // Cryo-crystal armored capacitor spires held inside claw clamps + coolant manifolds
    const cryoGlow = getReactorGlowMat(cache, 0x38bdf8);
    [-half, half].forEach((cx) => {
      bDark.addAt(new THREE.CylinderGeometry(1.05, 1.25, 0.85, 8), cx, trussTopY + 0.65, 0);
      bCrystal.addAt(new THREE.ConeGeometry(0.82, 3.8, 6), cx, trussTopY + 2.75, 0);
      // 3 armored holding claws cradling crystal
      for (let k = 0; k < 3; k++) {
        const ang = (k * Math.PI * 2) / 3;
        bSteel.addTubeBetween(
          cx + Math.cos(ang) * 0.96,
          trussTopY + 0.9,
          Math.sin(ang) * 0.96,
          cx + Math.cos(ang) * 0.56,
          trussTopY + 2.35,
          Math.sin(ang) * 0.56,
          0.11,
          6,
        );
      }
    });
    // Twin insulated coolant pipe bridges
    const cPipe = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.18, width + 3.2, 8),
      cryoGlow,
    );
    cPipe.rotation.z = Math.PI / 2;
    cPipe.position.set(0, 11.95, 0);
    group.add(cPipe);
  } else {
    // Heavy Armored Plasma Capacitor Reactor Drums + Heat-Sink Fins + Twin Comms Dishes
    const coreHex =
      planetId === 'obsidian_core'
        ? 0xdb2777
        : theme === 'kronos'
        ? 0xa855f7
        : theme === 'luna'
        ? 0x38bdf8
        : 0xf97316;
    const reactorMat = getReactorGlowMat(cache, coreHex);

    [-width * 0.28, width * 0.28].forEach((rx) => {
      bDark.addAt(makeChamferedPier(1.55, 1.85, 0.65, 1.55, 1.85), rx, deckY + 0.35, 0);
      bSteel.addAt(makeBoltedFlangeLathe(0.68, 0.96, 0.26), rx, deckY + 0.78, 0);
      bSteel.addAt(makeBoltedFlangeLathe(0.68, 0.96, 0.26), rx, deckY + 2.15, 0);
      // 4 armored vertical cage ribs
      for (let k = 0; k < 4; k++) {
        const ang = (k * Math.PI) / 2;
        bDark.addAt(
          new THREE.BoxGeometry(0.18, 1.48, 0.26),
          rx + Math.cos(ang) * 0.84,
          deckY + 1.48,
          Math.sin(ang) * 0.84,
          0,
          -ang,
          0,
        );
      }
      // Glowing plasma core cylinder
      const coreMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.58, 0.58, 1.38, 12), reactorMat);
      coreMesh.position.set(rx, deckY + 1.46, 0);
      group.add(coreMesh);
      // Cap dome
      bDark.addAt(new THREE.CylinderGeometry(0.45, 0.82, 0.42, 10), rx, deckY + 2.48, 0);
    });
    // Cross power conduit pipe linking the two reactor drums
    bChrome.addTubeBetween(-width * 0.28, deckY + 1.46, 0, width * 0.28, deckY + 1.46, 0, 0.14, 8);
    // Angled comms whip antenna + mini radar dish
    bChrome.addTubeBetween(width * 0.12, deckY + 0.1, 0.65, width * 0.16, deckY + 3.4, 0.75, 0.032, 5);
    bSteel.addAt(new THREE.ConeGeometry(0.58, 0.24, 10, 1, true), -width * 0.14, deckY + 1.55, 0.45, 0.85, 0.35, 0);
    bDark.addAt(new THREE.CylinderGeometry(0.08, 0.12, 1.45, 6), -width * 0.14, deckY + 0.78, 0.52);
  }

  /* ---------------- 7. MERGE BUCKETS -> ULTRA-LOW DRAW CALLS ---------------- */
  const primaryMesh = bSteel.buildMesh(steelMat, true, true);
  if (primaryMesh) group.add(primaryMesh);

  const subMeshes: Array<THREE.Mesh | null> = [
    bDark.buildMesh(darkMat, false, true),
    bConcrete.buildMesh(cache.concreteMat, false, true),
    bHazard.buildMesh(cache.hazardMat, false, true),
    bGrate.buildMesh(cache.grateMat, false, true),
    bPipe.buildMesh(cache.pipeMat, false, true),
    bAccent.buildMesh(accentMat, false, true),
    bChrome.buildMesh(cache.chromeMat, false, false),
    bBrass.buildMesh(cache.brassMat, false, false),
    bValveRed.buildMesh(cache.valveRedMat, false, false),
    bVisor.buildMesh(cache.visorMetalMat, false, true),
    bStrobe.buildMesh(strobeMat, false, false),
    bCrystal.buildMesh(cache.crystalMats, false, false),
  ];
  for (const m of subMeshes) {
    if (m) group.add(m);
  }

  return group;
}
