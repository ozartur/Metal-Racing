import * as THREE from 'three';
import { loadFirstEmissiveTexture, loadGlbSceneOnce } from './glbLoader';
import { buildSemiTruckRig, getSharedStreetLampTextures, SemiTruckRig } from './models';
import {
  createTruckRoadGlowMesh,
  HIGHWAY_TRAFFIC_PALETTE,
  HighwayTrafficBatch,
  HighwayTrafficInstance,
  TrafficArchetype,
} from './highwayTraffic';
import type { RaceTrack, TrackSample } from './track';
import type { ProceduralTextures } from './textures';
import type { PlanetConfig, PlanetId } from './types';
import { downscaleMaterialTextures, getActiveGraphicsSettings, OverpassDetailMode } from './graphicsSettings';

// Exact bounds measured directly from public/3d/Highway_overpass/base_basic_pbr.glb
const GLB_URL_PBR = '/3d/Highway_overpass/base_basic_pbr.glb';
const GLB_URL_SHADED = '/3d/Highway_overpass/base_basic_shaded.glb';
const EMISSIVE_URL = '/3d/Highway_overpass/texture_emissive.png';

// Optional future swap-in path for custom semi-truck GLB on overpasses (uses procedural buildSemiTruckRig when null)
export const OVERPASS_TRUCK_GLB_URL: string | null = null;

const RAW_SPAN_X = 1.7655; // bridge travel direction X: [-0.8825, +0.8830]
const RAW_SPAN_Z = 0.8905; // bridge deck width Z: [-0.4450, +0.4455]
const RAW_PILLAR_INNER_HALF_X = 0.668; // inner concrete face of V-pillars
const RAW_UNDER_CLEAR_Y = 0.4167; // uniform flat soffit underside height
const RAW_DECK_TOP_Y = 0.5356; // exact flat upper roadway surface height (raycasted from Highway_overpass GLB)
const RAW_DECK_CLEAR_HALF_Z = 0.305; // clear lane half-width inside parapets/guardrails

const UNDERPASS_CLEARANCE_HEIGHT = 9.2; // realistic 8–10m clearance above asphalt
const UNDERPASS_DECK_WIDTH = 28.0; // monumental multi-lane highway crossing width
const ELEVATED_DECK_HEIGHT = 10.95; // deck top height (matches ~9.0m underside clearance)
const ELEVATED_RAMP_LEN = 82.0; // smooth cosine S-curve climb & descent length (max slope ~14%)

interface OverpassGlbAsset {
  meshes: Array<{
    geometry: THREE.BufferGeometry;
    material: THREE.Material;
    localMatrix: THREE.Matrix4;
  }>;
  emissiveTexture: THREE.Texture | null;
}

interface OverpassInstanceTransform {
  position: THREE.Vector3;
  yaw: number;
  scale: THREE.Vector3;
  pitch?: number;
}

interface TunnelContinuation {
  startD: number;
  endD: number;
  crossD: number;
  crossHalfWidth: number;
  crossAlignDot: number;
  tunnelTStart: number;
  tunnelTEnd: number;
  tunnelTCenter: number;
}

interface CanyonTunnelZone {
  id: string;
  tStart: number;
  tEnd: number;
  tCenter: number;
  vaultHeight: number;
  deckTopY: number;
  crossOriginX: number;
  crossOriginZ: number;
  crossDirX: number;
  crossDirZ: number;
  crossNormX: number;
  crossNormZ: number;
  startDist: number;
  endDist: number;
}

interface UnderpassZone {
  id: string;
  tCenter: number;
  halfTSpan: number;
  centerX: number;
  centerY: number;
  centerZ: number;
  ceilingY: number;
  deckTopY: number;
  halfRoadWidth: number;
  tx: number;
  tz: number;
  nx: number;
  nz: number;
  deckWidth: number;
  scaleX: number;
  scaleY: number;
  scaleZ: number;
  spanWorldLen: number;
  spanStep: number;
  leftWingSpans: number;
  rightWingSpans: number;
  leftHitsTerrain: boolean;
  rightHitsTerrain: boolean;
  leftTunnelCont?: TunnelContinuation;
  rightTunnelCont?: TunnelContinuation;
  amberLights: Array<{ x: number; y: number; z: number }>;
}

interface PlacedBridgeSegment {
  ax: number;
  az: number;
  bx: number;
  bz: number;
  halfWidth: number;
}

interface ElevatedZone {
  id: string;
  tStart: number;
  tRampUpEnd: number;
  tDeckEnd: number;
  tEnd: number;
  totalArcLen: number;
  rampUpLen: number;
  deckLen: number;
  rampDownLen: number;
  deckHeight: number;
  guardrailHalfWidth: number;
  boostTStart: number;
  boostTEnd: number;
  midX: number;
  midY: number;
  midZ: number;
  crossLeftLen: number;
  crossRightLen: number;
  amberLights: Array<{ x: number; y: number; z: number }>;
}

export interface OverpassElevationQuery {
  onElevated: boolean;
  deckOffsetY: number;
  pitchSlope: number; // dy / ds along track tangent
  guardrailHalfWidth: number;
  onBoostPad: boolean;
  zoneId: string | null;
  deckCenterY: number;
}

export interface UnderpassCeilingQuery {
  inUnderpass: boolean;
  ceilingY: number;
  deckTopY: number;
  zoneId: string | null;
}

/**
 * Per-player active camera descriptor.
 * Designed for 1P now and 2P split-screen later: pass all active player cameras into `update()`.
 */
export interface ActiveCameraView {
  mode: 'isometric' | 'chase' | 'hood';
  isJumpCamActive: boolean;
}

/**
 * Returns true when ANY active camera can see the distant horizon (chase, hood, or jump pullback).
 * Returns false when ALL active cameras are pure top-down isometric view, skipping horizon wing draw calls.
 */
export function shouldShowExtendedHorizonDetail(views: ActiveCameraView[]): boolean {
  if (views.length === 0) return false;
  return views.some((v) => v.mode !== 'isometric' || v.isJumpCamActive);
}

// (Traffic vehicle descriptor now imported from ./highwayTraffic)

interface BridgeSemiTruck {
  rig: SemiTruckRig;
  originX: number;
  originY: number;
  originZ: number;
  dirX: number;
  dirZ: number;
  normX: number;
  normZ: number;
  laneOffset: number;
  minDist: number;
  maxDist: number;
  speed: number;
  phase: number;
  wheelSpin: number;
  passByCooldown: number;
}

interface TrackOverpassQuota {
  underpasses: number;
  elevated: number;
}

// Curated quotas for Planet 1 (terra_prime) — extra dual-level spectacle on flatter/open maps
const PLANET1_OVERPASS_QUOTAS: Partial<Record<PlanetId, TrackOverpassQuota>> = {
  // Open / flatter / fast maps prioritized for maximum viral wow effect
  saguaro_dunes: { underpasses: 3, elevated: 2 },
  red_dust_storm: { underpasses: 3, elevated: 2 },
  chem_vi: { underpasses: 3, elevated: 1 },
  drakonis: { underpasses: 3, elevated: 1 },
  rust_gorge: { underpasses: 3, elevated: 1 },
  neon_metropolis: { underpasses: 3, elevated: 2 },
  fog_downtown: { underpasses: 3, elevated: 2 },
  pine_hollow: { underpasses: 3, elevated: 1 },
  mist_timberline: { underpasses: 3, elevated: 1 },
  // Elevation-heavy / canyon / glacier / boss tracks
  canyon_monolith: { underpasses: 2, elevated: 1 },
  black_ridge_night: { underpasses: 2, elevated: 1 },
  cryo_spire: { underpasses: 2, elevated: 1 },
  midnight_glacier: { underpasses: 2, elevated: 1 },
  frost_pines: { underpasses: 2, elevated: 1 },
  terra_apex_boss: { underpasses: 2, elevated: 1 },
  aegir_ice_canyon: { underpasses: 3, elevated: 2 },
};

// Cached asset promise (loaded once per app session via shared glbLoader)
const cachedAssetPromises = new Map<string, Promise<OverpassGlbAsset | null>>();
let cachedUnderpassDecalTex: THREE.CanvasTexture | null = null;
let cachedGlowHaloTex: THREE.CanvasTexture | null = null;
let cachedExpresswayRoadTex: THREE.CanvasTexture | null = null;

function loadOverpassAssetOnce(
  maxAnisotropy: number,
  mode: OverpassDetailMode,
  maxTexSize: number,
): Promise<OverpassGlbAsset | null> {
  const effectiveMode: 'shaded_glb' | 'pbr_glb' = mode === 'pbr_glb' ? 'pbr_glb' : 'shaded_glb';
  const cacheKey = `${effectiveMode}|${maxTexSize}`;
  const existing = cachedAssetPromises.get(cacheKey);
  if (existing) return existing;
  const promise = (async () => {
    const primaryUrl = effectiveMode === 'pbr_glb' ? GLB_URL_PBR : GLB_URL_SHADED;
    const [sourceScene, emissiveTex] = await Promise.all([
      loadGlbSceneOnce(primaryUrl),
      loadFirstEmissiveTexture([EMISSIVE_URL]),
    ]);
    if (!sourceScene) return null;

    sourceScene.updateMatrixWorld(true);
    const meshes: OverpassGlbAsset['meshes'] = [];
    sourceScene.traverse((obj) => {
      if (!(obj as THREE.Mesh).isMesh) return;
      const mesh = obj as THREE.Mesh;
      const geo = mesh.geometry;
      if (!geo) return;
      geo.computeBoundingBox();

      const rawMat = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
      let mat: THREE.Material;
      if ((rawMat as THREE.MeshStandardMaterial)?.isMeshStandardMaterial) {
        const std = (rawMat as THREE.MeshStandardMaterial).clone();
        downscaleMaterialTextures(std, maxTexSize);
        // base_basic_shaded.glb stores its full 2048x2048 albedo inside emissiveMap with black baseColorFactor (0,0,0).
        // Promote it to `map` with white color so applying `texture_emissive.png` doesn't turn the entire bridge black.
        if (!std.map && std.emissiveMap) {
          std.map = std.emissiveMap;
          std.color.setHex(0xffffff);
          std.emissiveMap = null;
          std.emissive.setHex(0x000000);
          std.emissiveIntensity = 0;
        }
        if (std.map) {
          std.map.colorSpace = THREE.SRGBColorSpace;
          std.map.anisotropy = Math.min(effectiveMode === 'pbr_glb' ? 8 : 4, Math.max(1, maxAnisotropy));
          std.map.needsUpdate = true;
        }
        if (std.normalMap) {
          std.normalMap.anisotropy = Math.min(4, Math.max(1, maxAnisotropy));
        }
        std.roughness = THREE.MathUtils.clamp(std.roughness ?? 0.78, 0.58, 0.9);
        std.metalness = THREE.MathUtils.clamp(std.metalness ?? 0.14, 0.08, 0.35);
        std.envMapIntensity = 0.85;
        if (emissiveTex) {
          std.emissiveMap = emissiveTex;
          std.emissive = new THREE.Color(0xffb55a);
          std.emissiveIntensity = 1.9;
        }
        std.side = rawMat.side === THREE.DoubleSide ? THREE.DoubleSide : THREE.FrontSide;
        std.needsUpdate = true;
        mat = std;
      } else {
        mat = new THREE.MeshStandardMaterial({
          color: 0x8a919b,
          roughness: 0.78,
          metalness: 0.18,
          emissive: emissiveTex ? 0xffb55a : 0x000000,
          emissiveMap: emissiveTex ?? null,
          emissiveIntensity: emissiveTex ? 1.9 : 0,
          side: THREE.FrontSide,
        });
      }

      meshes.push({
        geometry: geo,
        material: mat,
        localMatrix: mesh.matrixWorld.clone(),
      });
    });

    if (meshes.length === 0) return null;
    return { meshes, emissiveTexture: emissiveTex };
  })();
  cachedAssetPromises.set(cacheKey, promise);
  return promise;
}

/**
 * Reuses the exact in-game overpass loader, materials, PBR channels, and emissive lamp texture
 * for 1-to-1 preview rendering without duplicating geometry or falling back to placeholders.
 */
export async function loadOverpassPreviewGroup(
  mode: OverpassDetailMode = 'pbr_glb',
): Promise<THREE.Group | null> {
  const asset = await loadOverpassAssetOnce(8, mode, 2048);
  if (!asset || asset.meshes.length === 0) return null;
  const group = new THREE.Group();
  group.name = 'highway_overpass_game_asset';
  for (const part of asset.meshes) {
    const mesh = new THREE.Mesh(part.geometry, part.material);
    mesh.userData.sharedGeometry = true;
    mesh.userData.sharedMaterial = true;
    mesh.applyMatrix4(part.localMatrix);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
  }
  return group;
}

function getUnderpassDecalTexture(maxAnisotropy: number): THREE.CanvasTexture {
  if (cachedUnderpassDecalTex) return cachedUnderpassDecalTex;
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, 512, 512);

  // Soft cool-dark deck shadow zone spanning the middle band
  const shGrad = ctx.createLinearGradient(0, 0, 0, 512);
  shGrad.addColorStop(0.0, 'rgba(6, 10, 18, 0.0)');
  shGrad.addColorStop(0.16, 'rgba(6, 10, 18, 0.56)');
  shGrad.addColorStop(0.32, 'rgba(6, 10, 18, 0.72)');
  shGrad.addColorStop(0.68, 'rgba(6, 10, 18, 0.72)');
  shGrad.addColorStop(0.84, 'rgba(6, 10, 18, 0.56)');
  shGrad.addColorStop(1.0, 'rgba(6, 10, 18, 0.0)');
  ctx.fillStyle = shGrad;
  ctx.fillRect(0, 0, 512, 512);

  // Warm-amber sodium under-deck reflection pools on wet asphalt
  const pools = [
    [136, 182], [376, 182],
    [136, 330], [376, 330],
    [256, 256],
  ];
  ctx.globalCompositeOperation = 'lighter';
  for (const [px, py] of pools) {
    const r = px === 256 ? 132 : 98;
    const g = ctx.createRadialGradient(px, py, 8, px, py, r);
    g.addColorStop(0.0, 'rgba(255, 178, 72, 0.34)');
    g.addColorStop(0.45, 'rgba(255, 138, 36, 0.16)');
    g.addColorStop(1.0, 'rgba(255, 110, 20, 0.0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(px, py, r * 0.75, r * 1.15, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Elongated specular wet-asphalt light streaks under the central light bars
  for (const lx of [136, 256, 376]) {
    const streak = ctx.createLinearGradient(0, 96, 0, 416);
    streak.addColorStop(0.0, 'rgba(255, 185, 92, 0.0)');
    streak.addColorStop(0.32, 'rgba(255, 188, 96, 0.18)');
    streak.addColorStop(0.5, 'rgba(255, 214, 145, 0.28)');
    streak.addColorStop(0.68, 'rgba(255, 188, 96, 0.18)');
    streak.addColorStop(1.0, 'rgba(255, 185, 92, 0.0)');
    ctx.fillStyle = streak;
    ctx.fillRect(lx - 14, 96, 28, 320);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, Math.max(1, maxAnisotropy));
  tex.needsUpdate = true;
  cachedUnderpassDecalTex = tex;
  return tex;
}

function getAmberHaloTexture(): THREE.CanvasTexture {
  if (cachedGlowHaloTex) return cachedGlowHaloTex;
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(64, 64, 4, 64, 64, 62);
  g.addColorStop(0.0, 'rgba(255, 232, 178, 0.95)');
  g.addColorStop(0.28, 'rgba(255, 168, 56, 0.48)');
  g.addColorStop(0.65, 'rgba(255, 122, 24, 0.14)');
  g.addColorStop(1.0, 'rgba(255, 100, 10, 0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  cachedGlowHaloTex = tex;
  return tex;
}

function getExpresswayRoadTexture(maxAnisotropy: number): THREE.CanvasTexture {
  if (cachedExpresswayRoadTex) return cachedExpresswayRoadTex;
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;

  // Dark weathered asphalt base
  ctx.fillStyle = '#181c24';
  ctx.fillRect(0, 0, 512, 512);

  // Subtle aggregate grain & damp sheen streaks
  for (let i = 0; i < 650; i++) {
    const x = (i * 97) % 512;
    const y = (i * 193) % 512;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.08)';
    ctx.fillRect(x, y, 2, 2);
  }
  for (const laneY of [96, 192, 320, 416]) {
    const g = ctx.createLinearGradient(0, laneY - 26, 0, laneY + 26);
    g.addColorStop(0, 'rgba(10,12,18,0)');
    g.addColorStop(0.5, 'rgba(10,12,18,0.28)');
    g.addColorStop(1, 'rgba(10,12,18,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, laneY - 26, 512, 52);
  }

  // White shoulder edge lines (U runs along road length X, V across width)
  ctx.fillStyle = 'rgba(226, 232, 240, 0.85)';
  ctx.fillRect(0, 26, 512, 10);
  ctx.fillRect(0, 476, 512, 10);

  // Double amber center median stripes
  ctx.fillStyle = 'rgba(250, 178, 52, 0.92)';
  ctx.fillRect(0, 242, 512, 9);
  ctx.fillRect(0, 261, 512, 9);

  // Crisp dashed white lane dividers (4-lane expressway)
  ctx.fillStyle = 'rgba(235, 241, 248, 0.78)';
  for (const dy of [138, 366]) {
    for (let x = 22; x < 512; x += 96) {
      ctx.fillRect(x, dy, 48, 8);
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = Math.min(8, Math.max(1, maxAnisotropy));
  tex.needsUpdate = true;
  cachedExpresswayRoadTex = tex;
  return tex;
}

function wrapDeltaT(a: number, b: number): number {
  let d = a - b;
  while (d > 0.5) d -= 1;
  while (d < -0.5) d += 1;
  return d;
}

function isRangeOverlapping(a0: number, a1: number, b0: number, b1: number, pad: number): boolean {
  const s0 = a0 - pad;
  const s1 = a1 + pad;
  const test = (x: number, y: number, u: number, v: number) => x <= v && u <= y;
  return (
    test(s0, s1, b0, b1) ||
    test(s0 + 1, s1 + 1, b0, b1) ||
    test(s0 - 1, s1 - 1, b0, b1)
  );
}

function pointToSegDist2D(px: number, pz: number, ax: number, az: number, bx: number, bz: number): number {
  const vx = bx - ax;
  const vz = bz - az;
  const lenSq = vx * vx + vz * vz;
  if (lenSq < 1e-6) return Math.hypot(px - ax, pz - az);
  const t = THREE.MathUtils.clamp(((px - ax) * vx + (pz - az) * vz) / lenSq, 0, 1);
  return Math.hypot(px - (ax + t * vx), pz - (az + t * vz));
}

function orient2D(ax: number, az: number, bx: number, bz: number, cx: number, cz: number): number {
  return (bx - ax) * (cz - az) - (bz - az) * (cx - ax);
}

function segToSegDist2D(
  ax: number,
  az: number,
  bx: number,
  bz: number,
  cx: number,
  cz: number,
  dx: number,
  dz: number,
): number {
  const o1 = orient2D(ax, az, bx, bz, cx, cz);
  const o2 = orient2D(ax, az, bx, bz, dx, dz);
  const o3 = orient2D(cx, cz, dx, dz, ax, az);
  const o4 = orient2D(cx, cz, dx, dz, bx, bz);
  if (((o1 > 0 && o2 < 0) || (o1 < 0 && o2 > 0)) && ((o3 > 0 && o4 < 0) || (o3 < 0 && o4 > 0))) {
    return 0;
  }
  return Math.min(
    pointToSegDist2D(ax, az, cx, cz, dx, dz),
    pointToSegDist2D(bx, bz, cx, cz, dx, dz),
    pointToSegDist2D(cx, cz, ax, az, bx, bz),
    pointToSegDist2D(dx, dz, ax, az, bx, bz),
  );
}

// Procedural multi-part V-pillar concrete overpass fallback (matches exact normalized GLB coordinates!)
function createProceduralOverpassFallback(): THREE.Group {
  const g = new THREE.Group();
  const concreteMat = new THREE.MeshStandardMaterial({ color: 0x7e858f, roughness: 0.84, metalness: 0.08 });
  const darkSteelMat = new THREE.MeshStandardMaterial({ color: 0x2b313a, roughness: 0.46, metalness: 0.72 });
  const asphaltMat = new THREE.MeshStandardMaterial({ color: 0x262b33, roughness: 0.65, metalness: 0.14 });
  const lampMat = new THREE.MeshStandardMaterial({
    color: 0xffd28a,
    emissive: 0xffa430,
    emissiveIntensity: 2.2,
    roughness: 0.25,
  });

  // Main deck slab & box girder
  const girder = new THREE.Mesh(new THREE.BoxGeometry(RAW_SPAN_X, 0.09, RAW_SPAN_Z * 0.94), concreteMat);
  girder.position.y = (RAW_UNDER_CLEAR_Y + RAW_DECK_TOP_Y) * 0.5;
  g.add(girder);

  // Asphalt top carriageway
  const roadTop = new THREE.Mesh(new THREE.BoxGeometry(RAW_SPAN_X, 0.014, RAW_DECK_CLEAR_HALF_Z * 2.04), asphaltMat);
  roadTop.position.y = RAW_DECK_TOP_Y - 0.004;
  g.add(roadTop);

  // Concrete parapets & steel guardrails on both flanks
  for (const side of [-1, 1]) {
    const parapet = new THREE.Mesh(new THREE.BoxGeometry(RAW_SPAN_X, 0.11, 0.07), concreteMat);
    parapet.position.set(0, RAW_DECK_TOP_Y + 0.045, side * 0.39);
    g.add(parapet);

    const rail = new THREE.Mesh(new THREE.BoxGeometry(RAW_SPAN_X, 0.032, 0.035), darkSteelMat);
    rail.position.set(0, RAW_DECK_TOP_Y + 0.115, side * 0.405);
    g.add(rail);
  }

  // Twin V-shaped concrete piers sitting outside |X| >= 0.668
  for (const sideX of [-1, 1]) {
    const base = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.05, 0.44), concreteMat);
    base.position.set(sideX * 0.728, 0.025, 0);
    g.add(base);

    for (const sZ of [-1, 1]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.43, 0.085), concreteMat);
      leg.position.set(sideX * 0.728, 0.215, sZ * 0.15);
      leg.rotation.x = sZ * 0.22;
      g.add(leg);
    }

    const cap = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.06, RAW_SPAN_Z * 0.86), concreteMat);
    cap.position.set(sideX * 0.728, 0.395, 0);
    g.add(cap);
  }

  // Streetlamp masts on both edges
  for (const lx of [-0.55, 0.0, 0.55]) {
    for (const sideZ of [-1, 1]) {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.018, 0.36, 8), darkSteelMat);
      pole.position.set(lx, RAW_DECK_TOP_Y + 0.22, sideZ * 0.42);
      g.add(pole);
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.014, 0.09), darkSteelMat);
      arm.position.set(lx, RAW_DECK_TOP_Y + 0.39, sideZ * 0.38);
      g.add(arm);
      const head = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.016, 0.045), lampMat);
      head.position.set(lx, RAW_DECK_TOP_Y + 0.382, sideZ * 0.345);
      g.add(head);
    }
  }

  return g;
}

const _dummy = new THREE.Object3D();
const _mat4 = new THREE.Matrix4();
const _pos = new THREE.Vector3();
const _quat = new THREE.Quaternion();
const _scale = new THREE.Vector3();
const _euler = new THREE.Euler();

export class HighwayOverpassSystem {
  public readonly group = new THREE.Group();
  private readonly underpasses: UnderpassZone[] = [];
  private readonly canyonTunnels: CanyonTunnelZone[] = [];
  private readonly elevatedZones: ElevatedZone[] = [];
  private readonly coreInstances: OverpassInstanceTransform[] = [];
  private readonly wingInstances: OverpassInstanceTransform[] = [];
  private readonly fallbackGroup = new THREE.Group();
  private readonly instancedGlbGroup = new THREE.Group();
  private readonly wingFallbackGroup = new THREE.Group();
  private readonly wingInstancedGlbGroup = new THREE.Group();
  /** Extended GLB side viaduct wings, distant portals & traffic — shown only when ANY active camera views the horizon (chase/hood/jump). */
  private readonly horizonDetailGroup = new THREE.Group();
  private readonly trafficStreaks: HighwayTrafficInstance[] = [];
  private readonly bridgeTrucks: BridgeSemiTruck[] = [];
  private trafficBatch: HighwayTrafficBatch | null = null;
  private trafficTime = 0;
  private horizonDetailEnabled = true;
  private readonly disposableGeos: THREE.BufferGeometry[] = [];
  private readonly disposableMats: THREE.Material[] = [];
  private readonly animatedBoostMats: THREE.MeshBasicMaterial[] = [];
  private readonly allAmberLights: Array<{ x: number; y: number; z: number }> = [];
  private readonly dynamicAmberLight: THREE.PointLight;
  private disposed = false;
  private glbReady = false;
  private boostTex: THREE.CanvasTexture | null = null;
  private truckGlowTex: THREE.CanvasTexture | null = null;
  private readonly track: RaceTrack;
  private readonly planet: PlanetConfig;
  private readonly isNightLike: boolean;

  constructor(
    track: RaceTrack,
    planet: PlanetConfig,
    textures: ProceduralTextures,
    maxAnisotropy: number,
  ) {
    this.track = track;
    this.planet = planet;
    this.group.name = 'highway_overpass_system';
    const tod = planet.timeOfDay ?? 'day';
    const wx = planet.weather ?? 'clear';
    this.isNightLike = tod === 'night' || tod === 'dusk' || wx === 'fog' || wx === 'sandstorm';

    // Reuse the track's existing pooled streetLampLights instead of adding an extra scene-wide PointLight
    this.dynamicAmberLight = new THREE.PointLight(0xffa638, 0, 1, 2);
    this.dynamicAmberLight.castShadow = false;
    this.dynamicAmberLight.visible = false;

    this.group.add(this.fallbackGroup);
    this.group.add(this.instancedGlbGroup);
    this.horizonDetailGroup.name = 'highway_overpass_horizon_wings';
    this.horizonDetailGroup.add(this.wingFallbackGroup);
    this.horizonDetailGroup.add(this.wingInstancedGlbGroup);
    this.group.add(this.horizonDetailGroup);

    // Only enrich Planet 1 (terra_prime) tracks
    const worldId = planet.worldId ?? 'terra_prime';
    if (worldId !== 'terra_prime') {
      return;
    }

    const quota = PLANET1_OVERPASS_QUOTAS[planet.id] ?? { underpasses: 2, elevated: 1 };
    if (track.samples.length < 40 || track.totalLength < 600) {
      return;
    }

    this.planZones(quota);
    this.buildElevatedStructures(textures, maxAnisotropy);
    this.buildUnderpassStructures(textures, maxAnisotropy);
    this.buildCanyonTunnels(textures, maxAnisotropy);
    this.buildProceduralFallbacks();
    this.buildOverpassStreetLampLights();

    // Load & mount custom Highway_overpass .glb asynchronously with InstancedMesh
    const gfx = getActiveGraphicsSettings();
    const effectiveMode: OverpassDetailMode =
      gfx.overpassMode === 'pbr_glb' ? 'pbr_glb' : 'shaded_glb';
    void loadOverpassAssetOnce(maxAnisotropy, effectiveMode, gfx.maxGlbTextureSize).then((asset) => {
      if (this.disposed) return;
      if (asset && (this.coreInstances.length > 0 || this.wingInstances.length > 0)) {
        this.mountGlbInstances(asset);
      }
    });
  }

  public get hasElevatedZones(): boolean {
    return this.elevatedZones.length > 0;
  }

  public get hasUnderpasses(): boolean {
    return this.underpasses.length > 0;
  }

  private sampleAtT(t: number): TrackSample {
    const samples = this.track.samples;
    const n = samples.length;
    const tw = ((t % 1) + 1) % 1;
    const f = tw * n;
    const i0 = Math.floor(f) % n;
    const i1 = (i0 + 1) % n;
    const a = f - Math.floor(f);
    const s0 = samples[i0];
    const s1 = samples[i1];
    const tx = THREE.MathUtils.lerp(s0.tx, s1.tx, a);
    const ty = THREE.MathUtils.lerp(s0.ty, s1.ty, a);
    const tz = THREE.MathUtils.lerp(s0.tz, s1.tz, a);
    const tLen = Math.hypot(tx, tz) || 1;
    const nx = THREE.MathUtils.lerp(s0.nx, s1.nx, a);
    const nz = THREE.MathUtils.lerp(s0.nz, s1.nz, a);
    const nLen = Math.hypot(nx, nz) || 1;
    return {
      t: tw,
      x: THREE.MathUtils.lerp(s0.x, s1.x, a),
      y: THREE.MathUtils.lerp(s0.y, s1.y, a),
      z: THREE.MathUtils.lerp(s0.z, s1.z, a),
      tx: tx / tLen,
      ty,
      tz: tz / tLen,
      nx: nx / nLen,
      nz: nz / nLen,
      bankAngle: THREE.MathUtils.lerp(s0.bankAngle, s1.bankAngle, a),
      halfWidth: THREE.MathUtils.lerp(s0.halfWidth, s1.halfWidth, a),
      lanes: s0.lanes,
    };
  }

  private isSegmentClear(t0: number, t1: number, pad: number): boolean {
    // Keep start/finish straight, gantry & opening sightline completely clean
    if (isRangeOverlapping(t0, t1, 0.92, 1.08, pad * 0.5)) return false;

    for (const g of this.track.roadGaps) {
      if (isRangeOverlapping(t0, t1, g.tStart, g.tEnd, pad + 0.022)) return false;
    }
    for (const c of this.track.collapsingSpecs) {
      if (isRangeOverlapping(t0, t1, c.tStart, c.tEnd, pad + 0.025)) return false;
    }
    for (const sc of this.track.shortcuts) {
      const a = Math.min(sc.tEntry, sc.tExit);
      const b = Math.max(sc.tEntry, sc.tExit);
      if (isRangeOverlapping(t0, t1, a, b, pad + 0.024)) return false;
    }
    for (const r of this.track.ramps) {
      if (isRangeOverlapping(t0, t1, r.t - 0.036, r.t + 0.036, pad)) return false;
    }
    return true;
  }

  private isWorldPointClear(
    px: number,
    pz: number,
    ignoreTCenter: number,
    ignoreHalfT: number,
    trackExtraPad: number,
    placedBridges: PlacedBridgeSegment[],
    bridgeClearDist: number,
  ): boolean {
    // 1. Keep clear of all other track centerline segments
    const samples = this.track.samples;
    for (let i = 0; i < samples.length; i += 2) {
      const s = samples[i];
      if (ignoreHalfT >= 0 && Math.abs(wrapDeltaT(s.t, ignoreTCenter)) <= ignoreHalfT) continue;
      if (Math.hypot(px - s.x, pz - s.z) < s.halfWidth + trackExtraPad) {
        return false;
      }
    }

    // 2. Keep clear of all shortcuts & route changers (hangar/overpass branches)
    for (const sc of this.track.shortcuts) {
      for (let i = 0; i < sc.samples.length; i += 2) {
        const sp = sc.samples[i];
        if (Math.hypot(px - sp.x, pz - sp.z) < sc.halfWidth + trackExtraPad) {
          return false;
        }
      }
    }

    // 3. Keep clear of jump ramps and their 58m forward launch sightline/landing cone
    for (const r of this.track.ramps) {
      const rHalfW = r.halfWidth ?? 12;
      const dCenter = Math.hypot(px - r.x, pz - r.z);
      if (dCenter < rHalfW + 16) return false;
      const rEndX = r.x + r.tx * 58;
      const rEndZ = r.z + r.tz * 58;
      if (pointToSegDist2D(px, pz, r.x, r.z, rEndX, rEndZ) < rHalfW + 12) {
        return false;
      }
    }

    // 4. Keep clear of already placed bridge centerlines & wings (zero bridge-on-bridge!)
    for (const b of placedBridges) {
      if (pointToSegDist2D(px, pz, b.ax, b.az, b.bx, b.bz) < b.halfWidth + bridgeClearDist) {
        return false;
      }
    }

    return true;
  }

  private isWorldSegmentClear(
    ax: number,
    az: number,
    bx: number,
    bz: number,
    ignoreTCenter: number,
    ignoreHalfT: number,
    trackExtraPad: number,
    placedBridges: PlacedBridgeSegment[],
    bridgeClearDist: number,
  ): boolean {
    const len = Math.hypot(bx - ax, bz - az);
    const steps = Math.max(2, Math.ceil(len / 9));
    for (let i = 0; i <= steps; i++) {
      const u = i / steps;
      const px = ax + (bx - ax) * u;
      const pz = az + (bz - az) * u;
      if (!this.isWorldPointClear(px, pz, ignoreTCenter, ignoreHalfT, trackExtraPad, placedBridges, bridgeClearDist)) {
        return false;
      }
    }
    for (const b of placedBridges) {
      if (segToSegDist2D(ax, az, bx, bz, b.ax, b.az, b.bx, b.bz) < b.halfWidth + bridgeClearDist) {
        return false;
      }
    }
    return true;
  }

  private measureCurvature(t0: number, t1: number): { maxTurn: number; maxGrade: number; avgBank: number } {
    const steps = 16;
    let maxTurn = 0;
    let maxGrade = 0;
    let sumBank = 0;
    const prev = this.sampleAtT(t0);
    let ptx = prev.tx;
    let ptz = prev.tz;
    for (let i = 1; i <= steps; i++) {
      const u = i / steps;
      const s = this.sampleAtT(t0 + (t1 - t0) * u);
      const dot = THREE.MathUtils.clamp(ptx * s.tx + ptz * s.tz, -1, 1);
      maxTurn += Math.acos(dot);
      maxGrade = Math.max(maxGrade, Math.abs(s.ty));
      sumBank += Math.abs(s.bankAngle);
      ptx = s.tx;
      ptz = s.tz;
    }
    return { maxTurn, maxGrade, avgBank: sumBank / steps };
  }

  private isBermFootprintClear(
    bermX: number,
    bermZ: number,
    ignoreTCenter: number,
    ignoreHalfT: number,
    bermRadius: number,
    placedBridges: PlacedBridgeSegment[],
    extraIgnoreRange?: [number, number],
  ): boolean {
    const samples = this.track.samples;
    for (let i = 0; i < samples.length; i += 2) {
      const s = samples[i];
      if (ignoreHalfT >= 0 && Math.abs(wrapDeltaT(s.t, ignoreTCenter)) <= ignoreHalfT) continue;
      if (extraIgnoreRange && isRangeOverlapping(s.t, s.t, extraIgnoreRange[0], extraIgnoreRange[1], 0.015)) {
        continue;
      }
      if (Math.hypot(bermX - s.x, bermZ - s.z) < s.halfWidth + bermRadius) {
        return false;
      }
    }
    for (const sc of this.track.shortcuts) {
      for (let i = 0; i < sc.samples.length; i += 2) {
        const sp = sc.samples[i];
        if (Math.hypot(bermX - sp.x, bermZ - sp.z) < sc.halfWidth + bermRadius) {
          return false;
        }
      }
    }
    for (const r of this.track.ramps) {
      const rHalfW = r.halfWidth ?? 12;
      if (Math.hypot(bermX - r.x, bermZ - r.z) < rHalfW + bermRadius) return false;
      const rEndX = r.x + r.tx * 62;
      const rEndZ = r.z + r.tz * 62;
      if (pointToSegDist2D(bermX, bermZ, r.x, r.z, rEndX, rEndZ) < rHalfW + bermRadius * 0.8) {
        return false;
      }
    }
    for (const b of placedBridges) {
      if (pointToSegDist2D(bermX, bermZ, b.ax, b.az, b.bx, b.bz) < b.halfWidth + bermRadius * 0.55) {
        return false;
      }
    }
    return true;
  }

  private computeSideWingSpans(
    originX: number,
    originZ: number,
    dirX: number,
    dirZ: number,
    deckTopY: number,
    spanWorldLen: number,
    spanStep: number,
    ignoreTCenter: number,
    ignoreHalfT: number,
    placedBridges: PlacedBridgeSegment[],
    maxSpans: number,
  ): { spans: number; hitTerrain: boolean } {
    let spans = 0;
    let hitTerrain = false;
    const prevEdge = spanWorldLen * 0.5;

    for (let k = 1; k <= maxSpans; k++) {
      const startD = prevEdge + (k - 1) * spanStep;
      const endD = k * spanStep + spanWorldLen * 0.5;
      const ax = originX + dirX * startD;
      const az = originZ + dirZ * startD;
      const bx = originX + dirX * (endD + 18); // reserve room for portal collar & earthen berm skirt
      const bz = originZ + dirZ * (endD + 18);

      if (!this.isWorldSegmentClear(ax, az, bx, bz, ignoreTCenter, ignoreHalfT, 14, placedBridges, 24)) {
        break;
      }

      spans = k;
      const terrainAtEnd = this.track.getTerrainHeightAt(originX + dirX * endD, originZ + dirZ * endD);
      if (terrainAtEnd >= deckTopY - 2.2) {
        hitTerrain = true;
        break;
      }
    }

    return { spans, hitTerrain };
  }

  private tryPlanCanyonTunnelContinuation(
    originX: number,
    originZ: number,
    dirX: number,
    dirZ: number,
    deckTopY: number,
    baseSpans: number,
    spanWorldLen: number,
    spanStep: number,
    underTCenter: number,
    ignoreHalfT: number,
    placedBridges: PlacedBridgeSegment[],
    blocked: Array<[number, number]>,
  ): TunnelContinuation | undefined {
    const startD = baseSpans * spanStep + spanWorldLen * 0.5 - 1.0;
    const L = this.track.totalLength;
    const samples = this.track.samples;

    let crossD = -1;
    let crossSample: TrackSample | null = null;
    for (let d = startD + 18; d <= startD + 96; d += 4) {
      const px = originX + dirX * d;
      const pz = originZ + dirZ * d;
      let bestDist = Infinity;
      let bestS: TrackSample | null = null;
      for (let i = 0; i < samples.length; i += 2) {
        const s = samples[i];
        if (Math.abs(wrapDeltaT(s.t, underTCenter)) <= ignoreHalfT) continue;
        const dist = Math.hypot(px - s.x, pz - s.z);
        if (dist < bestDist) {
          bestDist = dist;
          bestS = s;
        }
      }
      if (bestS && bestDist <= bestS.halfWidth + 4.5) {
        crossD = d;
        crossSample = bestS;
        break;
      }
    }

    if (!crossSample || crossD < 0) return undefined;
    if (deckTopY - crossSample.y < 19.5) return undefined;
    if (Math.abs(dirX * crossSample.tx + dirZ * crossSample.tz) > 0.72) return undefined;

    const tunnelHalfT = 28 / L;
    const t0 = ((crossSample.t - tunnelHalfT) % 1 + 1) % 1;
    const t1 = ((crossSample.t + tunnelHalfT) % 1 + 1) % 1;
    if (t1 < t0) return undefined;
    if (!this.isSegmentClear(t0, t1, 0.015)) return undefined;
    if (blocked.some(([b0, b1]) => isRangeOverlapping(t0, t1, b0, b1, 0.035))) return undefined;

    if (
      crossD - 18 > startD + 4 &&
      !this.isWorldSegmentClear(
        originX + dirX * (startD + 4),
        originZ + dirZ * (startD + 4),
        originX + dirX * (crossD - 18),
        originZ + dirZ * (crossD - 18),
        underTCenter,
        ignoreHalfT,
        13,
        placedBridges,
        24,
      )
    ) {
      return undefined;
    }

    for (let farD = crossD + 26; farD <= crossD + 110; farD += 8) {
      const fx = originX + dirX * farD;
      const fz = originZ + dirZ * farD;
      const clearSpan = this.isWorldSegmentClear(
        originX + dirX * (crossD + 16),
        originZ + dirZ * (crossD + 16),
        fx,
        fz,
        crossSample.t,
        tunnelHalfT + 0.025,
        13,
        placedBridges,
        24,
      );
      if (!clearSpan) continue;
      if (this.isWorldPointClear(fx + dirX * 14, fz + dirZ * 14, underTCenter, ignoreHalfT, 16, placedBridges, 24)) {
        return {
          startD,
          endD: farD,
          crossD,
          crossHalfWidth: crossSample.halfWidth,
          crossAlignDot: Math.abs(dirX * crossSample.tx + dirZ * crossSample.tz),
          tunnelTStart: t0,
          tunnelTEnd: t1,
          tunnelTCenter: crossSample.t,
        };
      }
    }

    return undefined;
  }

  private computeCrossRoadHalfLen(
    originX: number,
    originZ: number,
    originY: number,
    dirX: number,
    dirZ: number,
    ignoreTCenter: number,
    ignoreHalfT: number,
    placedBridges: PlacedBridgeSegment[],
  ): number {
    let validLen = 24;
    const maxLen = 128;
    const step = 13;
    for (let d = 24; d <= maxLen; d += step) {
      const px = originX + dirX * d;
      const pz = originZ + dirZ * d;
      if (d > 28) {
        if (!this.isWorldPointClear(px, pz, ignoreTCenter, ignoreHalfT, 14, placedBridges, 24)) {
          break;
        }
        const terrainY = this.track.getTerrainHeightAt(px, pz);
        if (terrainY >= originY + 6.5) {
          validLen = d;
          break;
        }
      }
      validLen = d;
    }
    return validLen;
  }

  private planZones(quota: TrackOverpassQuota): void {
    const L = this.track.totalLength;
    const blocked: Array<[number, number]> = [];
    const placedBridges: PlacedBridgeSegment[] = [];

    const conflictsWithBlocked = (t0: number, t1: number, pad: number) =>
      blocked.some(([b0, b1]) => isRangeOverlapping(t0, t1, b0, b1, pad));

    // 1. Select flattest, straightest, 2D-conflict-free segments for ELEVATED SKY-DECK overpasses
    const deckLen = 84.0;
    const totalElevLen = ELEVATED_RAMP_LEN * 2 + deckLen;
    const elevSpanT = totalElevLen / L;

    if (quota.elevated > 0 && elevSpanT < 0.36) {
      const candidates: Array<{ t0: number; score: number }> = [];
      const scanSteps = 96;
      for (let i = 0; i < scanSteps; i++) {
        const t0 = i / scanSteps;
        const t1 = t0 + elevSpanT;
        if (t1 >= 0.91 || t0 <= 0.085) continue;
        if (!this.isSegmentClear(t0, t1, 0.012)) continue;
        const { maxTurn, maxGrade, avgBank } = this.measureCurvature(t0, t1);
        if (maxTurn > 1.05 || maxGrade > 0.22) continue;
        const score = maxTurn * 2.4 + maxGrade * 1.6 + avgBank * 1.2;
        candidates.push({ t0, score });
      }
      candidates.sort((a, b) => a.score - b.score);

      for (const cand of candidates) {
        if (this.elevatedZones.length >= quota.elevated) break;
        const t0 = cand.t0;
        const t1 = t0 + elevSpanT;
        if (conflictsWithBlocked(t0, t1, 0.08)) continue;

        const tRampUpEnd = t0 + ELEVATED_RAMP_LEN / L;
        const tDeckEnd = tRampUpEnd + deckLen / L;
        const midT = (tRampUpEnd + tDeckEnd) * 0.5;
        const sA = this.sampleAtT(tRampUpEnd);
        const sB = this.sampleAtT(tDeckEnd);
        const midS = this.sampleAtT(midT);

        // Verify 2D separation from any previously placed elevated deck or overpass
        if (!this.isWorldSegmentClear(sA.x, sA.z, sB.x, sB.z, midT, elevSpanT * 0.55 + 0.02, 12, placedBridges, 32)) {
          continue;
        }

        const crossLeftLen = this.computeCrossRoadHalfLen(
          midS.x,
          midS.z,
          midS.y,
          -midS.nx,
          -midS.nz,
          midT,
          0.055,
          placedBridges,
        );
        const crossRightLen = this.computeCrossRoadHalfLen(
          midS.x,
          midS.z,
          midS.y,
          midS.nx,
          midS.nz,
          midT,
          0.055,
          placedBridges,
        );

        const zoneId = `${this.planet.id}_elev_${this.elevatedZones.length}`;
        let minHalfW = 14;
        for (let k = 0; k <= 8; k++) {
          const sk = this.sampleAtT(tRampUpEnd + (tDeckEnd - tRampUpEnd) * (k / 8));
          minHalfW = Math.min(minHalfW, sk.halfWidth);
        }

        const zone: ElevatedZone = {
          id: zoneId,
          tStart: t0,
          tRampUpEnd,
          tDeckEnd,
          tEnd: t1,
          totalArcLen: totalElevLen,
          rampUpLen: ELEVATED_RAMP_LEN,
          deckLen,
          rampDownLen: ELEVATED_RAMP_LEN,
          deckHeight: ELEVATED_DECK_HEIGHT,
          guardrailHalfWidth: Math.max(7.6, minHalfW - 0.15),
          boostTStart: tRampUpEnd + (deckLen * 0.22) / L,
          boostTEnd: tRampUpEnd + (deckLen * 0.72) / L,
          midX: midS.x,
          midY: midS.y + ELEVATED_DECK_HEIGHT,
          midZ: midS.z,
          crossLeftLen,
          crossRightLen,
          amberLights: [],
        };
        this.elevatedZones.push(zone);
        blocked.push([t0, t1]);
        placedBridges.push({
          ax: sA.x,
          az: sA.z,
          bx: sB.x,
          bz: sB.z,
          halfWidth: 16,
        });
        placedBridges.push({
          ax: midS.x - midS.nx * crossLeftLen,
          az: midS.z - midS.nz * crossLeftLen,
          bx: midS.x + midS.nx * crossRightLen,
          bz: midS.z + midS.nz * crossRightLen,
          halfWidth: 14,
        });
      }
    }

    // 2. Select straight / sweeping highway crossings for UNDERPASS bridges with strict 2D wing clearance
    const underCandidates: Array<{ t: number; score: number }> = [];
    const scanSteps = 140;
    const underHalfT = 18 / L;
    for (let i = 0; i < scanSteps; i++) {
      const t = i / scanSteps;
      if (t < 0.085 || t > 0.905) continue;
      if (!this.isSegmentClear(t - underHalfT, t + underHalfT, 0.01)) continue;
      if (conflictsWithBlocked(t - underHalfT, t + underHalfT, 0.055)) continue;
      const { maxTurn, maxGrade } = this.measureCurvature(t - underHalfT, t + underHalfT);
      if (maxTurn > 0.75) continue;
      const s = this.sampleAtT(t);
      const score = maxTurn * 2.2 + maxGrade * 1.4 - s.halfWidth * 0.04;
      underCandidates.push({ t, score });
    }
    underCandidates.sort((a, b) => a.score - b.score);

    const MAX_WING_SPANS = 3;
    for (const cand of underCandidates) {
      if (this.underpasses.length >= quota.underpasses) break;
      const t0 = cand.t - underHalfT;
      const t1 = cand.t + underHalfT;
      if (conflictsWithBlocked(t0, t1, 0.085)) continue;

      const s = this.sampleAtT(cand.t);
      const innerClearHalfW = s.halfWidth + 3.8;
      const scaleX = innerClearHalfW / RAW_PILLAR_INNER_HALF_X;
      const scaleY = UNDERPASS_CLEARANCE_HEIGHT / RAW_UNDER_CLEAR_Y;
      const scaleZ = UNDERPASS_DECK_WIDTH / RAW_SPAN_Z;
      const spanWorldLen = RAW_SPAN_X * scaleX;
      const spanStep = spanWorldLen * 0.985;
      const clearanceY = s.y + UNDERPASS_CLEARANCE_HEIGHT;
      const deckTopY = s.y - 0.35 + RAW_DECK_TOP_Y * scaleY;
      const ignoreHalfT = Math.max(0.048, underHalfT * 1.85);

      // Center span + portal collar & berm skirt clearance check (never cross another road, shortcut, ramp, or bridge!)
      const coreHalfReach = spanWorldLen * 0.5 + 16;
      const coreAx = s.x - s.nx * coreHalfReach;
      const coreAz = s.z - s.nz * coreHalfReach;
      const coreBx = s.x + s.nx * coreHalfReach;
      const coreBz = s.z + s.nz * coreHalfReach;
      if (!this.isWorldSegmentClear(coreAx, coreAz, coreBx, coreBz, cand.t, ignoreHalfT, 13, placedBridges, 28)) {
        continue;
      }

      // Compute asymmetric GLB wing span counts independently for left (-1) and right (+1)
      const leftRes = this.computeSideWingSpans(
        s.x,
        s.z,
        -s.nx,
        -s.nz,
        deckTopY,
        spanWorldLen,
        spanStep,
        cand.t,
        ignoreHalfT,
        placedBridges,
        MAX_WING_SPANS,
      );
      const rightRes = this.computeSideWingSpans(
        s.x,
        s.z,
        s.nx,
        s.nz,
        deckTopY,
        spanWorldLen,
        spanStep,
        cand.t,
        ignoreHalfT,
        placedBridges,
        MAX_WING_SPANS,
      );

      const isChemVi = this.planet.id === 'chem_vi';
      const leftTunnelCont =
        isChemVi && !leftRes.hitTerrain
          ? this.tryPlanCanyonTunnelContinuation(
              s.x,
              s.z,
              -s.nx,
              -s.nz,
              deckTopY,
              leftRes.spans,
              spanWorldLen,
              spanStep,
              cand.t,
              ignoreHalfT,
              placedBridges,
              blocked,
            )
          : undefined;
      const rightTunnelCont =
        isChemVi && !rightRes.hitTerrain
          ? this.tryPlanCanyonTunnelContinuation(
              s.x,
              s.z,
              s.nx,
              s.nz,
              deckTopY,
              rightRes.spans,
              spanWorldLen,
              spanStep,
              cand.t,
              ignoreHalfT,
              placedBridges,
              blocked,
            )
          : undefined;

      // Reject cramped pinch spots where neither side can extend naturally into a viaduct/hillside
      if (
        leftRes.spans + rightRes.spans < 1 &&
        !leftRes.hitTerrain &&
        !rightRes.hitTerrain &&
        !leftTunnelCont &&
        !rightTunnelCont
      ) {
        continue;
      }

      const zoneId = `${this.planet.id}_under_${this.underpasses.length}`;
      const zone: UnderpassZone = {
        id: zoneId,
        tCenter: cand.t,
        halfTSpan: (UNDERPASS_DECK_WIDTH * 0.62) / L,
        centerX: s.x,
        centerY: s.y,
        centerZ: s.z,
        ceilingY: clearanceY - 0.35,
        deckTopY,
        halfRoadWidth: s.halfWidth,
        tx: s.tx,
        tz: s.tz,
        nx: s.nx,
        nz: s.nz,
        deckWidth: UNDERPASS_DECK_WIDTH,
        scaleX,
        scaleY,
        scaleZ,
        spanWorldLen,
        spanStep,
        leftWingSpans: leftRes.spans,
        rightWingSpans: rightRes.spans,
        leftHitsTerrain: leftRes.hitTerrain,
        rightHitsTerrain: rightRes.hitTerrain,
        leftTunnelCont,
        rightTunnelCont,
        amberLights: [],
      };
      this.underpasses.push(zone);
      blocked.push([t0, t1]);

      if (leftTunnelCont) {
        this.canyonTunnels.push({
          id: `${zoneId}_tunL`,
          tStart: leftTunnelCont.tunnelTStart,
          tEnd: leftTunnelCont.tunnelTEnd,
          tCenter: leftTunnelCont.tunnelTCenter,
          vaultHeight: 16.0,
          deckTopY,
          crossOriginX: s.x,
          crossOriginZ: s.z,
          crossDirX: -s.nx,
          crossDirZ: -s.nz,
          crossNormX: s.tx,
          crossNormZ: s.tz,
          startDist: leftTunnelCont.startD,
          endDist: leftTunnelCont.endD,
        });
        blocked.push([leftTunnelCont.tunnelTStart, leftTunnelCont.tunnelTEnd]);
      }

      if (rightTunnelCont) {
        this.canyonTunnels.push({
          id: `${zoneId}_tunR`,
          tStart: rightTunnelCont.tunnelTStart,
          tEnd: rightTunnelCont.tunnelTEnd,
          tCenter: rightTunnelCont.tunnelTCenter,
          vaultHeight: 16.0,
          deckTopY,
          crossOriginX: s.x,
          crossOriginZ: s.z,
          crossDirX: s.nx,
          crossDirZ: s.nz,
          crossNormX: s.tx,
          crossNormZ: s.tz,
          startDist: rightTunnelCont.startD,
          endDist: rightTunnelCont.endD,
        });
        blocked.push([rightTunnelCont.tunnelTStart, rightTunnelCont.tunnelTEnd]);
      }

      const leftEnd = (leftTunnelCont ? leftTunnelCont.endD : leftRes.spans * spanStep + spanWorldLen * 0.5) + 14;
      const rightEnd = (rightTunnelCont ? rightTunnelCont.endD : rightRes.spans * spanStep + spanWorldLen * 0.5) + 14;
      placedBridges.push({
        ax: s.x - s.nx * leftEnd,
        az: s.z - s.nz * leftEnd,
        bx: s.x + s.nx * rightEnd,
        bz: s.z + s.nz * rightEnd,
        halfWidth: UNDERPASS_DECK_WIDTH * 0.52,
      });
    }
  }

  /**
   * Builds a long, continuous, semi-rounded textured canyon mountain massif extending smoothly
   * behind an outer tunnel portal so vehicles never appear to drive into an isolated floating rock.
   * Uses the planet's exact terrainGrit + terrainBump material & smooth road-safe lateral clamping.
   */
  private buildContinuousMountainRidge(
    parent: THREE.Group,
    portalX: number,
    portalZ: number,
    collarTopY: number,
    baseRefY: number,
    collarBaseY: number,
    collarDepth: number,
    dirX: number,
    dirZ: number,
    openingW: number,
    wallThick: number,
    ridgeMat: THREE.Material,
    ignoreTCenter: number,
    ignoreHalfT: number,
  ): void {
    const pointClearanceToRoads = (px: number, pz: number, ignoreRoad: boolean): number => {
      let minClear = Infinity;
      const samples = this.track.samples;
      for (let i = 0; i < samples.length; i += 2) {
        const s = samples[i];
        if (ignoreRoad && ignoreHalfT >= 0 && Math.abs(wrapDeltaT(s.t, ignoreTCenter)) <= ignoreHalfT) continue;
        const c = Math.hypot(px - s.x, pz - s.z) - s.halfWidth;
        if (c < minClear) minClear = c;
      }
      for (const sc of this.track.shortcuts) {
        for (let i = 0; i < sc.samples.length; i += 2) {
          const sp = sc.samples[i];
          const c = Math.hypot(px - sp.x, pz - sp.z) - sc.halfWidth;
          if (c < minClear) minClear = c;
        }
      }
      for (const r of this.track.ramps) {
        const rHalfW = r.halfWidth ?? 12;
        const rEndX = r.x + r.tx * 58;
        const rEndZ = r.z + r.tz * 58;
        const c = pointToSegDist2D(px, pz, r.x, r.z, rEndX, rEndZ) - rHalfW;
        if (c < minClear) minClear = c;
      }
      return minClear;
    };

    // 1. Plan smooth canyon ridge spine up to 144m outward from the portal mouth
    const stepLen = 12.0;
    const maxSteps = 12;
    const spine: Array<{ x: number; z: number; dx: number; dz: number; dist: number }> = [];
    const startX = portalX + dirX * (collarDepth * 0.45);
    const startZ = portalZ + dirZ * (collarDepth * 0.45);
    spine.push({ x: startX, z: startZ, dx: dirX, dz: dirZ, dist: 0 });

    let curX = startX;
    let curZ = startZ;
    let curDx = dirX;
    let curDz = dirZ;
    const baseAngle = Math.atan2(dirZ, dirX);

    const wrapAngle = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

    for (let step = 1; step <= maxSteps; step++) {
      let bestAngle = Math.atan2(curDz, curDx);
      if (step >= 2) {
        const curAng = bestAngle;
        const candOffsets = [0, -10, 10, -20, 20, -28, 28];
        let bestScore = -Infinity;
        for (const deg of candOffsets) {
          const rad = curAng + (deg * Math.PI) / 180;
          const cumTurnDeg = Math.abs((wrapAngle(rad - baseAngle) * 180) / Math.PI);
          if (cumTurnDeg > 55) continue;
          const vx = Math.cos(rad);
          const vz = Math.sin(rad);

          const c1 = pointClearanceToRoads(curX + vx * stepLen, curZ + vz * stepLen, false);
          if (c1 < 13.0) continue;
          const c2 = pointClearanceToRoads(curX + vx * (stepLen * 2.1), curZ + vz * (stepLen * 2.1), false);
          const c3 = pointClearanceToRoads(curX + vx * (stepLen * 3.4), curZ + vz * (stepLen * 3.4), false);
          const minFwd = Math.min(c1, c2, c3 * 1.15);
          const score = Math.min(minFwd, 52) - Math.abs(deg) * 0.36 - cumTurnDeg * 0.14;
          if (score > bestScore) {
            bestScore = score;
            bestAngle = rad;
          }
        }
        if (bestScore === -Infinity) break;
      }

      const ndx = Math.cos(bestAngle);
      const ndz = Math.sin(bestAngle);
      const nxPos = curX + ndx * stepLen;
      const nzPos = curZ + ndz * stepLen;
      if (step >= 2 && pointClearanceToRoads(nxPos, nzPos, false) < 11.5) {
        break;
      }
      curX = nxPos;
      curZ = nzPos;
      curDx = ndx;
      curDz = ndz;
      spine.push({ x: curX, z: curZ, dx: curDx, dz: curDz, dist: step * stepLen });
    }

    // Fallback: if tightly pinched, always build at least a 2-station portal cap
    if (spine.length < 2) {
      spine.push({
        x: startX + dirX * 14,
        z: startZ + dirZ * 14,
        dx: dirX,
        dz: dirZ,
        dist: 14,
      });
    }

    // 2. Build continuous 9-point semi-round textured mountain cross-section along spine
    const profCols = 9;
    const tNorms = [-1.0, -0.78, -0.52, -0.26, 0.0, 0.26, 0.52, 0.78, 1.0];
    const positions: number[] = [];
    const uvs: number[] = [];
    const indices: number[] = [];
    const seed = Math.abs(Math.sin(portalX * 0.071 + portalZ * 0.113)) * Math.PI * 2;
    const minPortalHalf = Math.max(openingW * 0.5 + wallThick + 1.8, 13.5);
    const totalLen = Math.max(18, spine[spine.length - 1].dist);

    const clampSideReach = (sx: number, sz: number, rx: number, rz: number, desiredW: number, minW: number, stepIdx: number) => {
      if (stepIdx === 0) return Math.max(minW, desiredW * 0.85);
      let safe = minW;
      for (let probe = minW; probe <= desiredW; probe += 3.5) {
        const c = pointClearanceToRoads(sx + rx * probe, sz + rz * probe, stepIdx <= 1);
        if (c < 5.5) break;
        safe = probe;
      }
      return safe;
    };

    for (let i = 0; i < spine.length; i++) {
      const st = spine[i];
      const u = i / Math.max(1, spine.length - 1);
      // Outward lateral right vector = (-dz, dx)
      const rx = -st.dz;
      const rz = st.dx;

      const bodySwell = Math.sin(Math.PI * Math.min(1, u * 0.92));
      const desiredW = i === 0 ? minPortalHalf + 5.5 : 22.0 + bodySwell * 13.0 - Math.max(0, u - 0.72) * 18.0;
      const leftW = clampSideReach(st.x, st.z, -rx, -rz, desiredW, i === 0 ? minPortalHalf : 11.0, i);
      const rightW = clampSideReach(st.x, st.z, rx, rz, desiredW, i === 0 ? minPortalHalf : 11.0, i);

      const terCenter = this.track.getTerrainHeightAt(st.x, st.z);
      const rawPeak =
        Math.max(collarTopY + 2.6, terCenter + 18.0) +
        Math.sin(u * Math.PI * 2.2 + seed) * 2.8 +
        Math.sin(u * Math.PI) * 4.2;

      let crestY: number;
      if (i === 0) {
        crestY = collarTopY + 3.2;
      } else if (u < 0.12) {
        const k = u / 0.12;
        crestY = THREE.MathUtils.lerp(collarTopY + 3.2, rawPeak, k);
      } else if (u <= 0.72) {
        crestY = rawPeak;
      } else {
        const k = (u - 0.72) / 0.28;
        const fade = 0.5 * (1 + Math.cos(Math.PI * k));
        crestY = THREE.MathUtils.lerp(terCenter - 2.0, rawPeak, fade);
      }

      const terLeft = this.track.getTerrainHeightAt(st.x - rx * leftW, st.z - rz * leftW);
      const terRight = this.track.getTerrainHeightAt(st.x + rx * rightW, st.z + rz * rightW);
      const leftFootY = Math.min(terLeft, i === 0 ? collarBaseY : terCenter) - 6.5;
      const rightFootY = Math.min(terRight, i === 0 ? collarBaseY : terCenter) - 6.5;

      for (let j = 0; j < profCols; j++) {
        const tn = tNorms[j];
        const lat = tn < 0 ? tn * leftW : tn * rightW;
        const footY = tn < 0 ? THREE.MathUtils.lerp(terCenter - 5.0, leftFootY, -tn) : THREE.MathUtils.lerp(terCenter - 5.0, rightFootY, tn);
        const hFac = Math.pow(Math.cos(tn * Math.PI * 0.5), 0.72);
        const crag =
          i === 0 || Math.abs(tn) > 0.95
            ? 0
            : Math.sin(i * 1.85 + j * 2.15 + seed) * 1.35 * (1 - Math.abs(tn) * 0.65);
        const py = Math.max(footY, footY + Math.max(0, crestY - footY) * hFac + crag);

        positions.push(st.x + rx * lat, py, st.z + rz * lat);
        uvs.push(st.dist / 26.0, (lat + 32.0) / 26.0);
      }

      if (i < spine.length - 1) {
        const r0 = i * profCols;
        const r1 = (i + 1) * profCols;
        for (let j = 0; j < profCols - 1; j++) {
          const a = r0 + j;
          const b = r0 + j + 1;
          const c = r1 + j;
          const d = r1 + j + 1;
          indices.push(a, b, c, b, d, c);
        }
      }
    }

    // Seal front skirt at i=0 cleanly down below portal foundation behind portal mouth
    const skirtRowStart = positions.length / 3;
    const st0 = spine[0];
    const rx0 = -st0.dz;
    const rz0 = st0.dx;
    const skirtDepthOffset = 2.6; // slightly behind front portal mouth so dark mouth & neon strip render cleanly in front
    const frontLeftW = minPortalHalf + 4.0;
    const frontRightW = minPortalHalf + 4.0;
    for (let j = 0; j < profCols; j++) {
      const tn = tNorms[j];
      const lat = tn < 0 ? tn * frontLeftW : tn * frontRightW;
      const baseFoot = Math.min(collarBaseY - 7.5, baseRefY - 9.5);
      positions.push(
        st0.x + st0.dx * skirtDepthOffset + rx0 * lat,
        baseFoot,
        st0.z + st0.dz * skirtDepthOffset + rz0 * lat,
      );
      uvs.push(0, (lat + 32.0) / 26.0);
    }
    for (let j = 0; j < profCols - 1; j++) {
      indices.push(j, skirtRowStart + j, j + 1, j + 1, skirtRowStart + j, skirtRowStart + j + 1);
    }

    void totalLen;
    const ridgeGeo = new THREE.BufferGeometry();
    ridgeGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    ridgeGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    ridgeGeo.setIndex(indices);
    ridgeGeo.computeVertexNormals();
    this.disposableGeos.push(ridgeGeo);

    const ridgeMesh = new THREE.Mesh(ridgeGeo, ridgeMat);
    ridgeMesh.receiveShadow = true;
    parent.add(ridgeMesh);
  }

  /**
   * Builds a grounded concrete tunnel portal frame + darkened tunnel mouth + sloped earthen/rock
   * abutment embankment matching the current planet's cliff/ground colors so no bridge end ever floats.
   */
  private buildPortalAndBerm(
    parent: THREE.Group,
    portalX: number,
    portalZ: number,
    deckTopY: number,
    baseRefY: number,
    dirX: number,
    dirZ: number,
    normX: number,
    normZ: number,
    yaw: number,
    deckWidth: number,
    portalMat: THREE.Material,
    mouthMat: THREE.Material,
    bermMat: THREE.Material,
    accentMat: THREE.Material,
    haloMat: THREE.SpriteMaterial,
    isGroundRoad: boolean,
    bermIgnore?: { ignoreTCenter: number; ignoreHalfT: number },
  ): void {
    const openingW = deckWidth * 0.72;
    const openingH = isGroundRoad ? 7.4 : 8.4;
    const collarDepth = 5.4;
    const wallThick = 2.4;
    const roofThick = 2.8;
    const collarTopY = deckTopY + openingH + roofThick;
    const collarBaseY = deckTopY - 0.8;

    const px = portalX + dirX * (collarDepth * 0.35);
    const pz = portalZ + dirZ * (collarDepth * 0.35);

    const wallH = collarTopY - collarBaseY;
    const groundBelowPortal = this.track.getTerrainHeightAt(px, pz);
    const subWallBottom = Math.min(groundBelowPortal, baseRefY) - 5.5;
    const subWallH = Math.max(2.5, collarBaseY - subWallBottom);

    // Side wing walls + grounded sub-abutment foundation
    const wallGeo = new THREE.BoxGeometry(collarDepth, wallH, wallThick);
    const lintelGeo = new THREE.BoxGeometry(collarDepth + 0.6, roofThick, openingW + wallThick * 2.1);
    const mouthGeo = new THREE.BoxGeometry(2.2, openingH + 0.4, openingW + 0.4);
    const subGeo = new THREE.BoxGeometry(collarDepth + 1.2, subWallH, openingW + wallThick * 2.6);
    const stripGeo = new THREE.BoxGeometry(0.35, 0.38, openingW + 1.2);
    this.disposableGeos.push(wallGeo, lintelGeo, mouthGeo, subGeo, stripGeo);

    for (const side of [-1, 1]) {
      const wOff = side * (openingW * 0.5 + wallThick * 0.5);
      const wall = new THREE.Mesh(wallGeo, portalMat);
      wall.position.set(px + normX * wOff, collarBaseY + wallH * 0.5, pz + normZ * wOff);
      wall.rotation.y = yaw;
      parent.add(wall);
    }

    const lintel = new THREE.Mesh(lintelGeo, portalMat);
    lintel.position.set(px, deckTopY + openingH + roofThick * 0.5, pz);
    lintel.rotation.y = yaw;
    parent.add(lintel);

    const mouth = new THREE.Mesh(mouthGeo, mouthMat);
    mouth.position.set(px + dirX * (collarDepth * 0.25), deckTopY + openingH * 0.5, pz + dirZ * (collarDepth * 0.25));
    mouth.rotation.y = yaw;
    parent.add(mouth);

    const sub = new THREE.Mesh(subGeo, portalMat);
    sub.position.set(px, subWallBottom + subWallH * 0.5, pz);
    sub.rotation.y = yaw;
    parent.add(sub);

    const strip = new THREE.Mesh(stripGeo, accentMat);
    strip.position.set(px - dirX * (collarDepth * 0.5 + 0.12), deckTopY + openingH + 0.55, pz - dirZ * (collarDepth * 0.5 + 0.12));
    strip.rotation.y = yaw;
    parent.add(strip);

    if (this.isNightLike && !isGroundRoad) {
      for (const side of [-1, 1]) {
        const halo = new THREE.Sprite(haloMat);
        halo.position.set(
          px - dirX * (collarDepth * 0.55) + normX * side * (openingW * 0.36),
          deckTopY + openingH - 0.6,
          pz - dirZ * (collarDepth * 0.55) + normZ * side * (openingW * 0.36),
        );
        halo.scale.set(5.2, 5.2, 1);
        parent.add(halo);
      }
    }

    if (this.planet.id === 'chem_vi' && !isGroundRoad) {
      // Build a long, semi-round, canyon-textured mountain range extending continuously behind the portal!
      this.buildContinuousMountainRidge(
        parent,
        px,
        pz,
        collarTopY,
        baseRefY,
        collarBaseY,
        collarDepth,
        dirX,
        dirZ,
        openingW,
        wallThick,
        bermMat,
        bermIgnore?.ignoreTCenter ?? -1,
        bermIgnore?.ignoreHalfT ?? -1,
      );
      return;
    }

    // Sloped rock/earthen embankment mound behind the tunnel portal matching planet terrain colors
    const bermDepth = isGroundRoad ? 24 : 34;
    const bermX = px + dirX * (collarDepth * 0.5 + bermDepth * 0.36);
    const bermZ = pz + dirZ * (collarDepth * 0.5 + bermDepth * 0.36);
    const groundAtBerm = Math.min(
      groundBelowPortal,
      this.track.getTerrainHeightAt(bermX, bermZ),
      this.track.getTerrainHeightAt(px + dirX * bermDepth, pz + dirZ * bermDepth),
      baseRefY,
    );
    const bermBottomY = groundAtBerm - 7.0;
    const bermTopY = collarTopY + (isGroundRoad ? 2.2 : 3.2);
    const bermH = Math.max(12, bermTopY - bermBottomY);

    // Tapered trapezoidal rock ridge (compact footprint so embankments never clip nearby asphalt)
    const bermTopR = Math.max(deckWidth * 0.52, 11);
    const bermBotR = bermTopR + bermH * 0.48;
    const bermGeo = new THREE.CylinderGeometry(bermTopR, bermBotR, bermH, 7, 1);
    this.disposableGeos.push(bermGeo);
    const berm = new THREE.Mesh(bermGeo, bermMat);
    berm.position.set(bermX, bermBottomY + bermH * 0.5, bermZ);
    berm.rotation.y = yaw + 0.35;
    berm.scale.set(bermDepth / (bermTopR * 1.55), 1, 1.22);
    berm.receiveShadow = true;
    parent.add(berm);
  }

  private buildUnderpassStructures(textures: ProceduralTextures, maxAnisotropy: number): void {
    if (this.underpasses.length === 0) return;

    const decalTex = getUnderpassDecalTexture(maxAnisotropy);
    const haloTex = getAmberHaloTexture();

    const decalMat = new THREE.MeshBasicMaterial({
      map: decalTex,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
    const fixtureMat = new THREE.MeshBasicMaterial({ color: 0xffc66e });
    const housingMat = new THREE.MeshStandardMaterial({ color: 0x1b2029, roughness: 0.55, metalness: 0.72 });
    const volShaftMat = new THREE.MeshBasicMaterial({
      color: 0xffa638,
      transparent: true,
      opacity: this.isNightLike ? 0.12 : 0.0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.FrontSide,
    });

    // Concrete footings & tunnel portals tuned to blend with the Highway_overpass GLB concrete tone
    const plinthConcreteMat = new THREE.MeshStandardMaterial({
      color: this.isNightLike ? 0x3b414c : 0x6f757f,
      roughness: 0.88,
      metalness: 0.06,
    });
    const tunnelMouthMat = new THREE.MeshBasicMaterial({ color: 0x090c12 });
    const isChemVi = this.planet.id === 'chem_vi';
    const bermColor = isChemVi
      ? new THREE.Color(this.planet.groundHex ?? 0x6b2f20).lerp(
          new THREE.Color(this.planet.cliffHex ?? 0x451c14),
          0.18,
        )
      : new THREE.Color(this.planet.cliffHex ?? 0x451c14).lerp(
          new THREE.Color(this.planet.groundHex ?? 0x6b2f20),
          0.38,
        );
    const bermMat = new THREE.MeshStandardMaterial({
      color: bermColor,
      map: isChemVi ? textures.terrainGrit : undefined,
      bumpMap: isChemVi ? textures.terrainBump : undefined,
      bumpScale: isChemVi ? 0.45 : 0,
      roughness: 0.94,
      metalness: isChemVi ? 0.06 : 0.04,
      flatShading: true,
      side: isChemVi ? THREE.DoubleSide : THREE.FrontSide,
    });
    const accentMat = new THREE.MeshBasicMaterial({
      color: this.planet.accentHex ?? 0xf59e0b,
    });
    const haloMat = new THREE.SpriteMaterial({
      map: haloTex,
      color: 0xffb24c,
      transparent: true,
      opacity: this.isNightLike ? 0.85 : 0.42,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    this.disposableMats.push(
      decalMat,
      fixtureMat,
      housingMat,
      volShaftMat,
      plinthConcreteMat,
      tunnelMouthMat,
      bermMat,
      accentMat,
      haloMat,
    );

    const fixturesPerBridge = 6;
    const totalFixtures = this.underpasses.length * fixturesPerBridge;
    const housingGeo = new THREE.BoxGeometry(0.95, 0.32, 3.8);
    const bulbGeo = new THREE.BoxGeometry(0.72, 0.16, 3.4);
    const shaftGeo = new THREE.PlaneGeometry(9.5, UNDERPASS_CLEARANCE_HEIGHT * 0.92);
    this.disposableGeos.push(housingGeo, bulbGeo, shaftGeo);

    const housingInst = new THREE.InstancedMesh(housingGeo, housingMat, totalFixtures);
    const bulbInst = new THREE.InstancedMesh(bulbGeo, fixtureMat, totalFixtures);
    housingInst.userData.sharedGeometry = true;
    housingInst.userData.sharedMaterial = true;
    bulbInst.userData.sharedGeometry = true;
    bulbInst.userData.sharedMaterial = true;

    let fIdx = 0;

    for (const up of this.underpasses) {
      // Align GLB X-axis (bridge span) perpendicular across the track along (nx, nz)
      const yaw = Math.atan2(-up.nz, up.nx);
      const { scaleX, scaleY, scaleZ, spanWorldLen, spanStep } = up;
      const baseSpanPosY = up.centerY - 0.35;

      // Center span (always visible in coreInstances)
      this.coreInstances.push({
        position: new THREE.Vector3(up.centerX, baseSpanPosY, up.centerZ),
        yaw,
        scale: new THREE.Vector3(scaleX, scaleY, scaleZ),
      });

      // Helper to add grounded foundation plinths directly beneath a GLB span's V-pillars if terrain dips
      const addSpanPlinths = (parent: THREE.Group, sx: number, sz: number) => {
        for (const pSide of [-1, 1]) {
          const legOff = pSide * 0.728 * scaleX;
          const px = sx + up.nx * legOff;
          const pz = sz + up.nz * legOff;
          const terrainY = this.track.getTerrainHeightAt(px, pz);
          const footingTopY = baseSpanPosY + 0.08 * scaleY;
          const footingBottomY = terrainY - 4.5;
          if (footingBottomY < footingTopY - 0.8) {
            const h = footingTopY - footingBottomY;
            const plinthGeo = new THREE.BoxGeometry(0.14 * scaleX, h, 0.56 * scaleZ);
            this.disposableGeos.push(plinthGeo);
            const plinth = new THREE.Mesh(plinthGeo, plinthConcreteMat);
            plinth.position.set(px, footingBottomY + h * 0.5, pz);
            plinth.rotation.y = yaw;
            parent.add(plinth);
          }
        }
      };

      addSpanPlinths(this.group, up.centerX, up.centerZ);

      const deckClearHalfW = RAW_DECK_CLEAR_HALF_Z * scaleZ;
      const roadW = deckClearHalfW * 1.92;

      // Track exact outer portal distance per side (matches GLB end faces cleanly)
      let leftOuterDist = up.leftWingSpans * spanStep + spanWorldLen * 0.5;
      let rightOuterDist = up.rightWingSpans * spanStep + spanWorldLen * 0.5;

      // Tile seamless GLB Highway_overpass blocks left (-1) and right (+1)
      for (const side of [-1, 1] as const) {
        const wingCount = side === -1 ? up.leftWingSpans : up.rightWingSpans;
        const tunnelCont = side === -1 ? up.leftTunnelCont : up.rightTunnelCont;
        const dirX = up.nx * side;
        const dirZ = up.nz * side;

        for (let k = 1; k <= wingCount; k++) {
          const d = k * spanStep;
          const wx = up.centerX + dirX * d;
          const wz = up.centerZ + dirZ * d;
          this.wingInstances.push({
            position: new THREE.Vector3(wx, baseSpanPosY, wz),
            yaw,
            scale: new THREE.Vector3(scaleX, scaleY, scaleZ),
          });
          addSpanPlinths(this.horizonDetailGroup, wx, wz);
        }

        if (tunnelCont) {
          // Helper to add grounded foundation plinths beneath a scaled GLB span only on clear terrain
          const addScaledClearPlinths = (
            parent: THREE.Group,
            sx: number,
            sz: number,
            sX: number,
          ) => {
            for (const pSide of [-1, 1]) {
              const legOff = pSide * 0.728 * sX;
              const px = sx + dirX * legOff;
              const pz = sz + dirZ * legOff;
              if (!this.isWorldPointClear(px, pz, -1, -1, 13.5, [], 0)) continue;
              const terrainY = this.track.getTerrainHeightAt(px, pz);
              const footingTopY = baseSpanPosY + 0.08 * scaleY;
              const footingBottomY = terrainY - 4.5;
              if (footingBottomY < footingTopY - 0.8) {
                const h = footingTopY - footingBottomY;
                const plinthGeo = new THREE.BoxGeometry(0.14 * sX, h, 0.56 * scaleZ);
                this.disposableGeos.push(plinthGeo);
                const plinth = new THREE.Mesh(plinthGeo, plinthConcreteMat);
                plinth.position.set(px, footingBottomY + h * 0.5, pz);
                plinth.rotation.y = yaw;
                parent.add(plinth);
              }
            }
          };

          // Center a real Highway_overpass GLB span directly over the canyon tunnel crossing so
          // its V-pillars straddle outside the tunnel walls (never hanging into the roadway).
          const sinCross = Math.sqrt(Math.max(0.45, 1 - tunnelCont.crossAlignDot * tunnelCont.crossAlignDot));
          const requiredInnerHalf = (tunnelCont.crossHalfWidth + 4.2) / sinCross;
          const heroScaleX = Math.max(scaleX, requiredInnerHalf / RAW_PILLAR_INNER_HALF_X);
          const heroWorldLen = RAW_SPAN_X * heroScaleX;
          const crossStart = tunnelCont.crossD - heroWorldLen * 0.5;
          const crossEnd = tunnelCont.crossD + heroWorldLen * 0.5;
          const effectiveEndD = Math.max(tunnelCont.endD, crossEnd - 1.0);

          if (side === -1) leftOuterDist = effectiveEndD;
          else rightOuterDist = effectiveEndD;

          const placeConnectorGlbSpans = (segStart: number, segEnd: number) => {
            const segLen = segEnd - segStart;
            if (segLen <= 2.0) return;
            const numSpans = Math.max(1, Math.round(segLen / spanStep));
            const pieceLen = segLen / numSpans;
            const pieceScaleX = (pieceLen * 1.035) / RAW_SPAN_X;
            for (let sIdx = 0; sIdx < numSpans; sIdx++) {
              const d = segStart + pieceLen * (sIdx + 0.5);
              const wx = up.centerX + dirX * d;
              const wz = up.centerZ + dirZ * d;
              this.wingInstances.push({
                position: new THREE.Vector3(wx, baseSpanPosY, wz),
                yaw,
                scale: new THREE.Vector3(pieceScaleX, scaleY, scaleZ),
              });
              addScaledClearPlinths(this.horizonDetailGroup, wx, wz, pieceScaleX);
            }
          };

          // Approach GLB connector spans (from last wing span to the canyon tunnel hero span)
          placeConnectorGlbSpans(tunnelCont.startD, crossStart);

          // Hero GLB overpass span directly above the canyon tunnel (placed in coreInstances so it is always visible)
          const heroX = up.centerX + dirX * tunnelCont.crossD;
          const heroZ = up.centerZ + dirZ * tunnelCont.crossD;
          this.coreInstances.push({
            position: new THREE.Vector3(heroX, baseSpanPosY, heroZ),
            yaw,
            scale: new THREE.Vector3(heroScaleX, scaleY, scaleZ),
          });
          addScaledClearPlinths(this.group, heroX, heroZ, heroScaleX);

          // Exit GLB connector spans (from canyon tunnel hero span to the far portal)
          placeConnectorGlbSpans(crossEnd, effectiveEndD);

          const portalX = up.centerX + dirX * effectiveEndD;
          const portalZ = up.centerZ + dirZ * effectiveEndD;
          this.buildPortalAndBerm(
            this.horizonDetailGroup,
            portalX,
            portalZ,
            up.deckTopY,
            up.centerY,
            dirX,
            dirZ,
            up.tx,
            up.tz,
            yaw,
            up.deckWidth,
            plinthConcreteMat,
            tunnelMouthMat,
            bermMat,
            accentMat,
            haloMat,
            false,
            { ignoreTCenter: up.tCenter, ignoreHalfT: Math.max(0.048, up.halfTSpan * 2) },
          );
        } else {
          const outerDist = wingCount * spanStep + spanWorldLen * 0.5 - 1.0;
          const portalX = up.centerX + dirX * outerDist;
          const portalZ = up.centerZ + dirZ * outerDist;
          const portalParent = wingCount === 0 ? this.group : this.horizonDetailGroup;

          // Always cap each outer end with a grounded concrete tunnel portal & mountain ridge
          this.buildPortalAndBerm(
            portalParent,
            portalX,
            portalZ,
            up.deckTopY,
            up.centerY,
            dirX,
            dirZ,
            up.tx,
            up.tz,
            yaw,
            up.deckWidth,
            plinthConcreteMat,
            tunnelMouthMat,
            bermMat,
            accentMat,
            haloMat,
            false,
            { ignoreTCenter: up.tCenter, ignoreHalfT: Math.max(0.048, up.halfTSpan * 2) },
          );
        }
      }

      // Single continuous lane-marking asphalt ribbon inside GLB clear deck width from portal to portal
      const fullLeftOuter = -leftOuterDist + 0.8;
      const fullRightOuter = +rightOuterDist - 0.8;
      const ribbonLen = Math.max(10, fullRightOuter - fullLeftOuter);
      const ribbonCenterD = (fullLeftOuter + fullRightOuter) * 0.5;
      const ribbonTex = getExpresswayRoadTexture(maxAnisotropy).clone();
      ribbonTex.repeat.set(Math.max(1.5, ribbonLen / 28), 1);
      ribbonTex.needsUpdate = true;
      const ribbonMat = new THREE.MeshStandardMaterial({
        map: ribbonTex,
        roughness: this.isNightLike ? 0.52 : 0.78,
        metalness: this.isNightLike ? 0.22 : 0.08,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      });
      this.disposableMats.push(ribbonMat);
      const ribbonGeo = new THREE.PlaneGeometry(ribbonLen, roadW);
      this.disposableGeos.push(ribbonGeo);
      const ribbon = new THREE.Mesh(ribbonGeo, ribbonMat);
      ribbon.position.set(
        up.centerX + up.nx * ribbonCenterD,
        up.deckTopY + 0.05,
        up.centerZ + up.nz * ribbonCenterD,
      );
      ribbon.rotation.order = 'YXZ';
      ribbon.rotation.y = yaw;
      ribbon.rotation.x = -Math.PI / 2;
      this.horizonDetailGroup.add(ribbon);

      // Compute exact asymmetric viaduct bounds so traffic & semi-trucks spawn/vanish INSIDE tunnel portals
      const leftEdge = -leftOuterDist + 4;
      const rightEdge = +rightOuterDist - 4;
      const innerLane = Math.min(3.3, deckClearHalfW * 0.36);
      const outerLane = Math.min(6.1, deckClearHalfW * 0.65);

      const totalViaductLen = rightEdge - leftEdge;
      const archetypes: readonly TrafficArchetype[] = ['coupe', 'suv', 'van', 'coupe', 'suv'];
      const eastYaw = Math.atan2(up.nx, up.nz);
      const westYaw = Math.atan2(-up.nx, -up.nz);
      if (totalViaductLen >= 34) {
        const numCarsPerDir = Math.max(2, Math.min(4, Math.floor(totalViaductLen / 52)));
        for (let k = 0; k < numCarsPerDir; k++) {
          const seedE = this.trafficStreaks.length + k * 3;
          // Eastbound traffic grounded flush on asphalt along +nx/+nz
          this.trafficStreaks.push({
            originX: up.centerX,
            originY: up.deckTopY + 0.06,
            originZ: up.centerZ,
            dirX: up.nx,
            dirZ: up.nz,
            normX: up.tx,
            normZ: up.tz,
            laneOffset: innerLane + (k % 2) * 0.3,
            minDist: leftEdge,
            maxDist: rightEdge,
            speed: 30 + (k % 3) * 6,
            phase: k / numCarsPerDir,
            yaw: eastYaw,
            archetype: archetypes[seedE % archetypes.length],
            colorHex: HIGHWAY_TRAFFIC_PALETTE[seedE % HIGHWAY_TRAFFIC_PALETTE.length],
          });
          const seedW = this.trafficStreaks.length + k * 5 + 2;
          // Westbound traffic grounded flush on asphalt along -nx/-nz
          this.trafficStreaks.push({
            originX: up.centerX,
            originY: up.deckTopY + 0.06,
            originZ: up.centerZ,
            dirX: -up.nx,
            dirZ: -up.nz,
            normX: up.tx,
            normZ: up.tz,
            laneOffset: -(innerLane + (k % 2) * 0.3),
            minDist: -rightEdge,
            maxDist: -leftEdge,
            speed: 28 + (k % 3) * 7,
            phase: (k + 0.41) / numCarsPerDir,
            yaw: westYaw,
            archetype: archetypes[seedW % archetypes.length],
            colorHex: HIGHWAY_TRAFFIC_PALETTE[seedW % HIGHWAY_TRAFFIC_PALETTE.length],
          });
        }
      }

      // Spawn existing block semi-trucks (buildSemiTruckRig) cruising inside opposing outer lanes
      if (totalViaductLen >= 58) {
        const truckConfigs =
          totalViaductLen >= 135
            ? [
                { dirSign: 1, laneOffset: outerLane, speed: 18, phase: 0.18 + (this.bridgeTrucks.length % 3) * 0.11 },
                { dirSign: -1, laneOffset: -outerLane, speed: 20, phase: 0.62 + (this.bridgeTrucks.length % 2) * 0.12 },
                { dirSign: 1, laneOffset: outerLane, speed: 16, phase: 0.72 },
              ]
            : [
                { dirSign: 1, laneOffset: outerLane, speed: 18, phase: 0.25 },
                { dirSign: -1, laneOffset: -outerLane, speed: 19, phase: 0.74 },
              ];
        const cabColors = [0xb91c1c, 0xd97706, 0x1d4ed8, 0x334155, 0x0f766e];
        for (let tIdx = 0; tIdx < truckConfigs.length; tIdx++) {
          const cfg = truckConfigs[tIdx];
          const rig = buildSemiTruckRig(textures);
          const dirX = up.nx * cfg.dirSign;
          const dirZ = up.nz * cfg.dirSign;
          rig.root.rotation.y = Math.atan2(dirX, dirZ);
          rig.root.scale.setScalar(1.04);

          const cabTint = cabColors[(this.bridgeTrucks.length + tIdx) % cabColors.length];
          let tintApplied = false;
          rig.root.traverse((obj) => {
            if ((obj as THREE.Mesh).isMesh) {
              const m = obj as THREE.Mesh;
              m.castShadow = false;
              m.receiveShadow = false;
              const std = m.material as THREE.MeshStandardMaterial;
              if (!tintApplied && std?.isMeshStandardMaterial && std.color.getHex() === 0xb91c1c) {
                std.color.setHex(cabTint);
                tintApplied = true;
              }
            }
          });

          // Ground-hugging soft headlight beams + crimson tail reflection (replaces giant red rear brick!)
          const truckGlow = createTruckRoadGlowMesh(this.isNightLike, this.truckGlowTex ?? undefined);
          if (!this.truckGlowTex && truckGlow.ownedTex) {
            this.truckGlowTex = truckGlow.ownedTex;
          }
          this.disposableGeos.push(truckGlow.geo);
          this.disposableMats.push(truckGlow.mat);
          rig.root.add(truckGlow.mesh);

          this.horizonDetailGroup.add(rig.root);
          const minD = cfg.dirSign === 1 ? leftEdge + 5 : -rightEdge + 5;
          const maxD = cfg.dirSign === 1 ? rightEdge - 5 : -leftEdge - 5;
          this.bridgeTrucks.push({
            rig,
            originX: up.centerX,
            originY: up.deckTopY + 0.08,
            originZ: up.centerZ,
            dirX,
            dirZ,
            normX: up.tx,
            normZ: up.tz,
            laneOffset: cfg.laneOffset,
            minDist: minD,
            maxDist: maxD,
            speed: cfg.speed,
            phase: cfg.phase % 1,
            wheelSpin: 0,
            passByCooldown: 0,
          });
        }
      }

      // Warm-amber under-deck shadow & wet-asphalt reflection decal
      const decalW = up.halfRoadWidth * 2.08;
      const decalL = up.deckWidth * 1.9;
      const decalGeo = new THREE.PlaneGeometry(decalW, decalL);
      this.disposableGeos.push(decalGeo);
      const decalMesh = new THREE.Mesh(decalGeo, decalMat);
      const roadYaw = Math.atan2(up.tx, up.tz);
      decalMesh.position.set(up.centerX, up.centerY + 0.08, up.centerZ);
      decalMesh.rotation.order = 'YXZ';
      decalMesh.rotation.y = roadYaw;
      decalMesh.rotation.x = -Math.PI / 2;
      decalMesh.renderOrder = 2;
      this.group.add(decalMesh);

      // Recessed linear amber soffit luminaires + subtle volumetric shafts
      const lateralOffsets = [-up.halfRoadWidth * 0.52, 0, up.halfRoadWidth * 0.52];
      const longOffsets = [-up.deckWidth * 0.26, up.deckWidth * 0.26];
      for (const lz of longOffsets) {
        for (const lx of lateralOffsets) {
          const fx = up.centerX + up.nx * lx + up.tx * lz;
          const fz = up.centerZ + up.nz * lx + up.tz * lz;
          const fy = up.ceilingY - 0.14;

          _dummy.position.set(fx, fy, fz);
          _dummy.rotation.set(0, roadYaw, 0);
          _dummy.scale.set(1, 1, 1);
          _dummy.updateMatrix();
          housingInst.setMatrixAt(fIdx, _dummy.matrix);

          _dummy.position.set(fx, fy - 0.16, fz);
          _dummy.updateMatrix();
          bulbInst.setMatrixAt(fIdx, _dummy.matrix);
          fIdx++;

          const halo = new THREE.Sprite(haloMat);
          halo.position.set(fx, fy - 0.45, fz);
          halo.scale.set(this.isNightLike ? 11.5 : 7.5, this.isNightLike ? 11.5 : 7.5, 1);
          this.group.add(halo);

          const lightPos = { x: fx, y: fy - 0.5, z: fz };
          up.amberLights.push(lightPos);
          this.allAmberLights.push(lightPos);

          if (this.isNightLike && Math.abs(lx) < 0.5) {
            const shaft = new THREE.Mesh(shaftGeo, volShaftMat);
            shaft.position.set(fx, up.centerY + UNDERPASS_CLEARANCE_HEIGHT * 0.44, fz);
            shaft.rotation.y = roadYaw;
            this.group.add(shaft);
          }

          if (Math.abs(lx) < 0.5) {
            this.track.streetLampLights.push({
              x: fx,
              y: fy + 2.5,
              z: fz,
              color: 0xffa638,
              t: up.tCenter,
            });
          }
        }
      }
    }

    housingInst.count = fIdx;
    bulbInst.count = fIdx;
    housingInst.instanceMatrix.needsUpdate = true;
    bulbInst.instanceMatrix.needsUpdate = true;
    housingInst.computeBoundingSphere();
    bulbInst.computeBoundingSphere();
    this.group.add(housingInst);
    this.group.add(bulbInst);

    // Batch original AAA sculpted highway traffic (coupe, SUV, cargo van) in InstancedMesh
    if (this.trafficStreaks.length > 0) {
      this.trafficBatch = new HighwayTrafficBatch(this.trafficStreaks, this.isNightLike);
      this.horizonDetailGroup.add(this.trafficBatch.group);
    }
  }

  /**
   * Builds monumental 16m high-vaulted Canyon Tunnels wherever an elevated viaduct ridge crosses
   * over a lower track curve (Chem VI): concrete interior arch vault, entry/exit portals,
   * overhead luminaires, and canyon-textured exterior mountain flanks clear of all nearby asphalt.
   */
  private buildCanyonTunnels(textures: ProceduralTextures, maxAnisotropy: number): void {
    if (this.canyonTunnels.length === 0) return;

    const haloTex = getAmberHaloTexture();
    const decalTex = getUnderpassDecalTexture(maxAnisotropy);

    const liningMat = new THREE.MeshStandardMaterial({
      color: this.isNightLike ? 0x222731 : 0x353b45,
      roughness: 0.9,
      metalness: 0.1,
      side: THREE.DoubleSide,
    });
    const portalConcreteMat = new THREE.MeshStandardMaterial({
      color: this.isNightLike ? 0x3b414c : 0x6f757f,
      roughness: 0.86,
      metalness: 0.08,
    });
    const ribConcreteMat = new THREE.MeshStandardMaterial({
      color: this.isNightLike ? 0x2d333d : 0x525864,
      roughness: 0.84,
      metalness: 0.12,
    });
    const rockColor = new THREE.Color(this.planet.groundHex ?? 0x6b2f20).lerp(
      new THREE.Color(this.planet.cliffHex ?? 0x451c14),
      0.18,
    );
    const rockMat = new THREE.MeshStandardMaterial({
      color: rockColor,
      map: textures.terrainGrit,
      bumpMap: textures.terrainBump,
      bumpScale: 0.45,
      roughness: 0.94,
      metalness: 0.06,
      flatShading: true,
      side: THREE.DoubleSide,
    });
    const accentMat = new THREE.MeshBasicMaterial({
      color: this.planet.accentHex ?? 0xf59e0b,
    });
    const bulbMat = new THREE.MeshBasicMaterial({ color: 0xffc66e });
    const housingMat = new THREE.MeshStandardMaterial({ color: 0x1a1f28, roughness: 0.52, metalness: 0.72 });
    const haloMat = new THREE.SpriteMaterial({
      map: haloTex,
      color: 0xffb24c,
      transparent: true,
      opacity: this.isNightLike ? 0.82 : 0.4,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const decalMat = new THREE.MeshBasicMaterial({
      map: decalTex,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });

    this.disposableMats.push(
      liningMat,
      portalConcreteMat,
      ribConcreteMat,
      rockMat,
      accentMat,
      bulbMat,
      housingMat,
      haloMat,
      decalMat,
    );

    const lampHousingGeo = new THREE.BoxGeometry(4.4, 0.36, 1.05);
    const lampBulbGeo = new THREE.BoxGeometry(3.8, 0.18, 0.82);
    this.disposableGeos.push(lampHousingGeo, lampBulbGeo);

    const lampMatrices: THREE.Matrix4[] = [];
    const bulbMatrices: THREE.Matrix4[] = [];

    const computeSafeFlankReach = (
      sx: number,
      sz: number,
      dirX: number,
      dirZ: number,
      inW: number,
      desiredExtra: number,
      tStart: number,
      tEnd: number,
    ): number => {
      let maxAllowed = desiredExtra;
      const samples = this.track.samples;
      for (let probe = 4; probe <= desiredExtra; probe += 4) {
        const px = sx + dirX * (inW + probe);
        const pz = sz + dirZ * (inW + probe);
        let hit = false;
        for (let i = 0; i < samples.length; i += 2) {
          const sp = samples[i];
          if (sp.t >= tStart - 0.032 && sp.t <= tEnd + 0.032) continue;
          if (Math.hypot(px - sp.x, pz - sp.z) < sp.halfWidth + 6.0) {
            hit = true;
            break;
          }
        }
        if (!hit) {
          for (const sc of this.track.shortcuts) {
            for (let i = 0; i < sc.samples.length; i += 2) {
              const sp = sc.samples[i];
              if (Math.hypot(px - sp.x, pz - sp.z) < sc.halfWidth + 6.0) {
                hit = true;
                break;
              }
            }
            if (hit) break;
          }
        }
        if (hit) {
          maxAllowed = Math.max(3.6, probe - 4);
          break;
        }
      }
      return maxAllowed;
    };

    for (const ct of this.canyonTunnels) {
      const steps = 12;
      const V = ct.vaultHeight;

      const inPos: number[] = [];
      const inIdx: number[] = [];
      const profCount = 8;

      const rockPos: number[] = [];
      const rockUvs: number[] = [];
      const rockIdx: number[] = [];
      const rockProfCount = 8;

      const sliceSamples: TrackSample[] = [];
      const sliceInW: number[] = [];

      for (let i = 0; i <= steps; i++) {
        const u = i / steps;
        const t = ct.tStart + (ct.tEnd - ct.tStart) * u;
        const s = this.sampleAtT(t);
        sliceSamples.push(s);

        const inW = s.halfWidth + 3.1;
        sliceInW.push(inW);

        const wallTop = V * 0.66;
        const shoulderY = V * 0.9;
        const crownY = V;
        const yB = s.y - 3.5;

        const pts: Array<[number, number]> = [
          [-inW, yB],
          [-inW, s.y + wallTop],
          [-inW * 0.72, s.y + shoulderY],
          [-inW * 0.32, s.y + crownY],
          [+inW * 0.32, s.y + crownY],
          [+inW * 0.72, s.y + shoulderY],
          [+inW, s.y + wallTop],
          [+inW, yB],
        ];
        for (const [lat, py] of pts) {
          inPos.push(s.x + s.nx * lat, py, s.z + s.nz * lat);
        }

        if (i < steps) {
          const b = i * profCount;
          const n = (i + 1) * profCount;
          for (let k = 0; k < profCount - 1; k++) {
            inIdx.push(b + k, n + k, b + k + 1, b + k + 1, n + k, n + k + 1);
          }
        }

        const sinU = Math.sin(Math.PI * u);
        const rawSkirt = 13.0 + sinU * 15.0;
        const lSkirt = computeSafeFlankReach(s.x, s.z, -s.nx, -s.nz, inW, rawSkirt, ct.tStart, ct.tEnd);
        const rSkirt = computeSafeFlankReach(s.x, s.z, +s.nx, +s.nz, inW, rawSkirt, ct.tStart, ct.tEnd);

        const tL = this.track.getTerrainHeightAt(s.x - s.nx * (inW + lSkirt), s.z - s.nz * (inW + lSkirt));
        const tR = this.track.getTerrainHeightAt(s.x + s.nx * (inW + rSkirt), s.z + s.nz * (inW + rSkirt));
        const jitL = Math.sin(i * 2.1 + 0.5) * 1.35;
        const jitR = Math.cos(i * 1.9 + 0.8) * 1.35;

        const maxRockTop = ct.deckTopY - 0.35;
        const shoulderRockY = Math.min(maxRockTop - 0.6, s.y + V + 1.4 + sinU * 4.8);
        const crestRockY = Math.min(maxRockTop, s.y + V + 2.4 + sinU * 8.2);

        const rPts: Array<[number, number]> = [
          [-(inW + lSkirt), Math.min(s.y, tL) - 5.5],
          [-(inW + lSkirt * 0.52), s.y + wallTop * 0.92 + jitL],
          [-(inW + 2.5), shoulderRockY + jitL * 0.45],
          [-inW * 0.42, crestRockY],
          [+inW * 0.42, crestRockY],
          [+(inW + 2.5), shoulderRockY + jitR * 0.45],
          [+(inW + rSkirt * 0.52), s.y + wallTop * 0.92 + jitR],
          [+(inW + rSkirt), Math.min(s.y, tR) - 5.5],
        ];
        const longU = (u * (ct.tEnd - ct.tStart) * this.track.totalLength) / 26.0;
        for (const [lat, py] of rPts) {
          rockPos.push(s.x + s.nx * lat, py, s.z + s.nz * lat);
          rockUvs.push(longU, (lat + 32.0) / 26.0);
        }

        if (i < steps) {
          const b = i * rockProfCount;
          const n = (i + 1) * rockProfCount;
          for (let k = 0; k < rockProfCount - 1; k++) {
            rockIdx.push(b + k, b + k + 1, n + k, b + k + 1, n + k + 1, n + k);
          }
        }
      }

      for (const endIdx of [0, steps]) {
        const s = sliceSamples[endIdx];
        const inW = sliceInW[endIdx];
        const ringBase = endIdx * rockProfCount;
        const vInnerStart = rockPos.length / 3;
        const yBot = s.y - 4.0;
        const yLintTop = s.y + V + 2.4;

        rockPos.push(
          s.x - s.nx * inW, yBot, s.z - s.nz * inW,
          s.x - s.nx * inW, yLintTop, s.z - s.nz * inW,
          s.x + s.nx * inW, yLintTop, s.z + s.nz * inW,
          s.x + s.nx * inW, yBot, s.z + s.nz * inW,
        );
        rockUvs.push(0, 0, 0, 0.7, 1, 0.7, 1, 0);
        rockIdx.push(
          ringBase + 0, ringBase + 1, vInnerStart + 0,
          ringBase + 1, vInnerStart + 1, vInnerStart + 0,
          ringBase + 1, ringBase + 2, vInnerStart + 1,
          ringBase + 2, ringBase + 3, vInnerStart + 1,
          vInnerStart + 1, ringBase + 3, ringBase + 4,
          vInnerStart + 1, ringBase + 4, vInnerStart + 2,
          ringBase + 4, ringBase + 5, vInnerStart + 2,
          ringBase + 5, ringBase + 6, vInnerStart + 2,
          ringBase + 6, ringBase + 7, vInnerStart + 3,
          ringBase + 6, vInnerStart + 3, vInnerStart + 2,
        );
      }

      const liningGeo = new THREE.BufferGeometry();
      liningGeo.setAttribute('position', new THREE.Float32BufferAttribute(inPos, 3));
      liningGeo.setIndex(inIdx);
      liningGeo.computeVertexNormals();
      this.disposableGeos.push(liningGeo);
      const liningMesh = new THREE.Mesh(liningGeo, liningMat);
      liningMesh.receiveShadow = true;
      this.group.add(liningMesh);

      const rockGeo = new THREE.BufferGeometry();
      rockGeo.setAttribute('position', new THREE.Float32BufferAttribute(rockPos, 3));
      rockGeo.setAttribute('uv', new THREE.Float32BufferAttribute(rockUvs, 2));
      rockGeo.setIndex(rockIdx);
      rockGeo.computeVertexNormals();
      this.disposableGeos.push(rockGeo);
      const rockMesh = new THREE.Mesh(rockGeo, rockMat);
      rockMesh.receiveShadow = true;
      this.group.add(rockMesh);

      for (const endIdx of [0, steps]) {
        const s = sliceSamples[endIdx];
        const inW = sliceInW[endIdx];
        const yaw = Math.atan2(s.tx, s.tz);
        const portalH = V + 3.2;
        const pierW = 2.9;
        const pierDepth = 4.6;
        const lintelH = 3.2;
        const spanW = inW * 2 + pierW * 2;

        const pierGeo = new THREE.BoxGeometry(pierW, portalH + 4.0, pierDepth);
        const lintelGeo = new THREE.BoxGeometry(spanW, lintelH, pierDepth + 0.5);
        const barGeo = new THREE.BoxGeometry(inW * 1.68, 0.42, 0.32);
        this.disposableGeos.push(pierGeo, lintelGeo, barGeo);

        for (const pSide of [-1, 1]) {
          const pier = new THREE.Mesh(pierGeo, portalConcreteMat);
          pier.position.set(
            s.x + s.nx * pSide * (inW + pierW * 0.5),
            s.y + portalH * 0.5 - 2.0,
            s.z + s.nz * pSide * (inW + pierW * 0.5),
          );
          pier.rotation.y = yaw;
          this.group.add(pier);
        }

        const lintel = new THREE.Mesh(lintelGeo, portalConcreteMat);
        lintel.position.set(s.x, s.y + V + lintelH * 0.5, s.z);
        lintel.rotation.y = yaw;
        this.group.add(lintel);

        const outSign = endIdx === 0 ? -1 : 1;
        const accentBar = new THREE.Mesh(barGeo, accentMat);
        accentBar.position.set(
          s.x + s.tx * outSign * (pierDepth * 0.5 + 0.14),
          s.y + V + 0.65,
          s.z + s.tz * outSign * (pierDepth * 0.5 + 0.14),
        );
        accentBar.rotation.y = yaw;
        this.group.add(accentBar);

        for (const hSide of [-1, 1]) {
          const halo = new THREE.Sprite(haloMat);
          halo.position.set(
            s.x + s.tx * outSign * (pierDepth * 0.62) + s.nx * hSide * (inW * 0.72),
            s.y + V - 1.1,
            s.z + s.tz * outSign * (pierDepth * 0.62) + s.nz * hSide * (inW * 0.72),
          );
          halo.scale.set(this.isNightLike ? 7.5 : 4.5, this.isNightLike ? 7.5 : 4.5, 1);
          this.group.add(halo);
        }
      }

      for (const ribStep of [2, 4, 6, 8, 10]) {
        const s = sliceSamples[ribStep];
        const inW = sliceInW[ribStep];
        const yaw = Math.atan2(s.tx, s.tz);

        const ribColGeo = new THREE.BoxGeometry(0.9, V * 0.68 + 3.0, 1.35);
        const ribBeamGeo = new THREE.BoxGeometry(inW * 1.45, 0.95, 1.35);
        this.disposableGeos.push(ribColGeo, ribBeamGeo);

        for (const side of [-1, 1]) {
          const col = new THREE.Mesh(ribColGeo, ribConcreteMat);
          col.position.set(
            s.x + s.nx * side * (inW - 0.35),
            s.y + V * 0.34 - 1.5,
            s.z + s.nz * side * (inW - 0.35),
          );
          col.rotation.y = yaw;
          this.group.add(col);
        }

        const beam = new THREE.Mesh(ribBeamGeo, ribConcreteMat);
        beam.position.set(s.x, s.y + V - 0.38, s.z);
        beam.rotation.y = yaw;
        this.group.add(beam);

        _dummy.position.set(s.x, s.y + V - 0.92, s.z);
        _dummy.rotation.set(0, yaw, 0);
        _dummy.scale.set(1, 1, 1);
        _dummy.updateMatrix();
        lampMatrices.push(_dummy.matrix.clone());

        _dummy.position.set(s.x, s.y + V - 1.1, s.z);
        _dummy.updateMatrix();
        bulbMatrices.push(_dummy.matrix.clone());

        const lightPos = { x: s.x, y: s.y + V - 1.4, z: s.z };
        this.allAmberLights.push(lightPos);
        this.track.streetLampLights.push({
          x: s.x,
          y: s.y + V - 1.5,
          z: s.z,
          color: 0xffa83c,
          t: s.t,
        });

        const halo = new THREE.Sprite(haloMat);
        halo.position.set(s.x, s.y + V - 1.5, s.z);
        halo.scale.set(this.isNightLike ? 13.5 : 8.0, this.isNightLike ? 13.5 : 8.0, 1);
        this.group.add(halo);
      }

      const midS = sliceSamples[Math.floor(steps * 0.5)];
      const tunnelLen = (ct.tEnd - ct.tStart) * this.track.totalLength;
      const tDecalGeo = new THREE.PlaneGeometry(midS.halfWidth * 1.95, tunnelLen * 0.86);
      this.disposableGeos.push(tDecalGeo);
      const tDecal = new THREE.Mesh(tDecalGeo, decalMat);
      tDecal.position.set(midS.x, midS.y + 0.08, midS.z);
      tDecal.rotation.order = 'YXZ';
      tDecal.rotation.y = Math.atan2(midS.tx, midS.tz);
      tDecal.rotation.x = -Math.PI / 2;
      tDecal.renderOrder = 2;
      this.group.add(tDecal);
    }

    if (lampMatrices.length > 0) {
      const hInst = new THREE.InstancedMesh(lampHousingGeo, housingMat, lampMatrices.length);
      const bInst = new THREE.InstancedMesh(lampBulbGeo, bulbMat, bulbMatrices.length);
      hInst.userData.sharedGeometry = true;
      hInst.userData.sharedMaterial = true;
      bInst.userData.sharedGeometry = true;
      bInst.userData.sharedMaterial = true;
      for (let i = 0; i < lampMatrices.length; i++) {
        hInst.setMatrixAt(i, lampMatrices[i]);
        bInst.setMatrixAt(i, bulbMatrices[i]);
      }
      hInst.instanceMatrix.needsUpdate = true;
      bInst.instanceMatrix.needsUpdate = true;
      hInst.computeBoundingSphere();
      bInst.computeBoundingSphere();
      this.group.add(hInst);
      this.group.add(bInst);
    }
  }

  private buildElevatedStructures(textures: ProceduralTextures, maxAnisotropy: number): void {
    if (this.elevatedZones.length === 0) return;

    const roadMat = new THREE.MeshStandardMaterial({
      map: this.isNightLike ? textures.trackRoad : textures.trackRoadDay,
      bumpMap: textures.trackRoadBump,
      bumpScale: 0.08,
      roughnessMap: textures.trackRoadRoughness,
      roughness: this.isNightLike ? 0.58 : 0.78,
      metalness: this.isNightLike ? 0.24 : 0.1,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const concreteMat = new THREE.MeshStandardMaterial({
      color: 0x7b828d,
      roughness: 0.85,
      metalness: 0.09,
    });
    const barrierMat = new THREE.MeshStandardMaterial({
      map: textures.barrierSide,
      roughness: 0.65,
      metalness: 0.28,
      envMapIntensity: 0.3,
    });
    const steelMat = new THREE.MeshStandardMaterial({
      color: 0x374151,
      roughness: 0.42,
      metalness: 0.78,
    });
    const beaconMat = new THREE.MeshBasicMaterial({ color: 0xffb340 });
    const soffitMat = new THREE.MeshBasicMaterial({ color: 0xffad42 });
    const boostTex = textures.boostChevron.clone();
    boostTex.needsUpdate = true;
    boostTex.anisotropy = Math.min(8, Math.max(1, maxAnisotropy));
    boostTex.wrapS = THREE.RepeatWrapping;
    boostTex.wrapT = THREE.RepeatWrapping;
    boostTex.repeat.set(1, 3.2);
    this.boostTex = boostTex;
    const boostMat = new THREE.MeshBasicMaterial({
      map: boostTex,
      color: 0xffd270,
      transparent: true,
      opacity: 0.88,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -3,
      polygonOffsetUnits: -3,
    });
    this.animatedBoostMats.push(boostMat);

    const crossRoadMat = new THREE.MeshStandardMaterial({
      map: this.isNightLike ? textures.trackRoad : textures.trackRoadDay,
      roughness: 0.72,
      metalness: 0.16,
    });
    const decalMat = new THREE.MeshBasicMaterial({
      map: getUnderpassDecalTexture(maxAnisotropy),
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });

    this.disposableMats.push(roadMat, concreteMat, barrierMat, steelMat, beaconMat, soffitMat, boostMat, crossRoadMat, decalMat);

    // Collect instanced bollards along all ramps
    const bollardMatrices: THREE.Matrix4[] = [];
    const bollardTopMatrices: THREE.Matrix4[] = [];

    for (const ez of this.elevatedZones) {
      const L = this.track.totalLength;
      const numRampSteps = 22;

      // Build curved approach ramp + exit descent ramp (seamless cosine S-curve!)
      const buildRampSegment = (tA: number, tB: number, isClimb: boolean) => {
        const positions: number[] = [];
        const uvs: number[] = [];
        const indices: number[] = [];

        const soffitPositions: number[] = [];
        const soffitIndices: number[] = [];

        const railLPos: number[] = [];
        const railRPos: number[] = [];
        const railIdx: number[] = [];

        for (let i = 0; i <= numRampSteps; i++) {
          const u = i / numRampSteps;
          const t = tA + (tB - tA) * u;
          const s = this.sampleAtT(t);
          const elev = isClimb
            ? ez.deckHeight * 0.5 * (1 - Math.cos(Math.PI * u))
            : ez.deckHeight * 0.5 * (1 + Math.cos(Math.PI * u));
          const hw = Math.min(s.halfWidth, ez.guardrailHalfWidth + 0.35);
          const yC = s.y + elev + 0.04;
          const lx = s.x - s.nx * hw;
          const lz = s.z - s.nz * hw;
          const rx = s.x + s.nx * hw;
          const rz = s.z + s.nz * hw;

          positions.push(lx, yC, lz, rx, yC, rz);
          uvs.push(0, u * 5.2, 1, u * 5.2);

          // Box-girder concrete underside & walls
          const deckThick = 1.65;
          soffitPositions.push(
            lx - s.nx * 0.7, yC, lz - s.nz * 0.7,
            rx + s.nx * 0.7, yC, rz + s.nz * 0.7,
            lx - s.nx * 0.55, yC - deckThick, lz - s.nz * 0.55,
            rx + s.nx * 0.55, yC - deckThick, rz + s.nz * 0.55,
          );

          // Side jersey barrier walls
          const wallH = 1.35;
          const wallOut = 0.78;
          railLPos.push(
            lx, yC - 0.1, lz,
            lx, yC + wallH, lz,
            lx - s.nx * wallOut, yC + wallH, lz - s.nz * wallOut,
            lx - s.nx * wallOut, yC - 0.6, lz - s.nz * wallOut,
          );
          railRPos.push(
            rx, yC - 0.1, rz,
            rx + s.nx * wallOut, yC - 0.6, rz + s.nz * wallOut,
            rx + s.nx * wallOut, yC + wallH, rz + s.nz * wallOut,
            rx, yC + wallH, rz,
          );

          if (i < numRampSteps) {
            const bi = i * 2;
            indices.push(bi, bi + 2, bi + 1, bi + 1, bi + 2, bi + 3);

            const si = i * 4;
            const sn = (i + 1) * 4;
            // left wall, right wall, underside
            soffitIndices.push(
              si, si + 2, sn, sn, si + 2, sn + 2,
              si + 1, sn + 1, si + 3, si + 3, sn + 1, sn + 3,
              si + 2, si + 3, sn + 2, sn + 2, si + 3, sn + 3,
            );

            const ri = i * 4;
            const rn = (i + 1) * 4;
            for (let k = 0; k < 3; k++) {
              railIdx.push(ri + k, rn + k, ri + k + 1, ri + k + 1, rn + k, rn + k + 1);
            }
          }

          // Place glowing amber edge bollards & concrete support piers periodically
          if (i > 0 && i < numRampSteps && i % 4 === 0) {
            for (const side of [-1, 1]) {
              const bx = s.x + s.nx * side * (hw + 0.42);
              const bz = s.z + s.nz * side * (hw + 0.42);
              _dummy.position.set(bx, yC + 1.55, bz);
              _dummy.rotation.set(0, Math.atan2(s.tx, s.tz), 0);
              _dummy.scale.set(1, 1, 1);
              _dummy.updateMatrix();
              bollardMatrices.push(_dummy.matrix.clone());

              _dummy.position.set(bx, yC + 2.02, bz);
              _dummy.updateMatrix();
              bollardTopMatrices.push(_dummy.matrix.clone());
            }

            // Support concrete column beneath ramp midpoint & upper climb grounded into terrain
            if (elev > 2.2) {
              const groundBelow = this.track.getTerrainHeightAt(s.x, s.z);
              const pierBottom = Math.min(s.y, groundBelow) - 3.0;
              const pierTop = yC - 1.2;
              const pierH = Math.max(2.0, pierTop - pierBottom);
              const pierGeo = new THREE.BoxGeometry(2.6, pierH, hw * 1.45);
              this.disposableGeos.push(pierGeo);
              const pier = new THREE.Mesh(pierGeo, concreteMat);
              pier.position.set(s.x, pierBottom + pierH * 0.5, s.z);
              pier.rotation.y = Math.atan2(-s.nz, s.nx) + Math.PI * 0.5;
              this.group.add(pier);
            }
          }
        }

        const roadGeo = new THREE.BufferGeometry();
        roadGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
        roadGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
        roadGeo.setIndex(indices);
        roadGeo.computeVertexNormals();
        this.disposableGeos.push(roadGeo);
        const roadMesh = new THREE.Mesh(roadGeo, roadMat);
        roadMesh.receiveShadow = true;
        this.group.add(roadMesh);

        const soffitGeo = new THREE.BufferGeometry();
        soffitGeo.setAttribute('position', new THREE.Float32BufferAttribute(soffitPositions, 3));
        soffitGeo.setIndex(soffitIndices);
        soffitGeo.computeVertexNormals();
        this.disposableGeos.push(soffitGeo);
        const soffitMesh = new THREE.Mesh(soffitGeo, concreteMat);
        soffitMesh.castShadow = false;
        soffitMesh.receiveShadow = true;
        this.group.add(soffitMesh);

        for (const rPos of [railLPos, railRPos]) {
          const rGeo = new THREE.BufferGeometry();
          rGeo.setAttribute('position', new THREE.Float32BufferAttribute(rPos, 3));
          rGeo.setIndex(railIdx);
          rGeo.computeVertexNormals();
          this.disposableGeos.push(rGeo);
          const rMesh = new THREE.Mesh(rGeo, barrierMat);
          rMesh.receiveShadow = true;
          this.group.add(rMesh);
        }
      };

      buildRampSegment(ez.tStart, ez.tRampUpEnd, true);
      buildRampSegment(ez.tDeckEnd, ez.tEnd, false);

      // Build seamless top HIGHWAY OVERPASS .glb deck spans (2 or 3 spans end-to-end)
      const numSpans = 2;
      const spanLen = ez.deckLen / numSpans;
      const scaleY = ez.deckHeight / RAW_DECK_TOP_Y;
      const deckRoadHalfW = ez.guardrailHalfWidth + 0.55;
      const scaleZ = deckRoadHalfW / RAW_DECK_CLEAR_HALF_Z;
      const scaleX = (spanLen * 1.035) / RAW_SPAN_X; // slight overlap eliminates any hairline seam

      for (let sIdx = 0; sIdx < numSpans; sIdx++) {
        const u0 = sIdx / numSpans;
        const u1 = (sIdx + 1) / numSpans;
        const tMid = ez.tRampUpEnd + (ez.tDeckEnd - ez.tRampUpEnd) * ((u0 + u1) * 0.5);
        const sA = this.sampleAtT(ez.tRampUpEnd + (ez.tDeckEnd - ez.tRampUpEnd) * u0);
        const sB = this.sampleAtT(ez.tRampUpEnd + (ez.tDeckEnd - ez.tRampUpEnd) * u1);
        const sM = this.sampleAtT(tMid);

        const dirX = sB.x - sA.x;
        const dirY = sB.y - sA.y;
        const dirZ = sB.z - sA.z;
        const hLen = Math.hypot(dirX, dirZ) || 1;
        // Align GLB X-axis along travel tangent (dirX, dirZ)
        const yaw = Math.atan2(-dirZ, dirX);
        const pitch = Math.atan2(dirY, hLen);

        this.coreInstances.push({
          position: new THREE.Vector3(sM.x, sM.y + 0.04, sM.z),
          yaw,
          pitch,
          scale: new THREE.Vector3(scaleX, scaleY, scaleZ),
        });

        // Register amber luminaire coordinates above elevated deck for dynamic night clearcoat sweeps
        ez.amberLights.push({ x: sM.x, y: sM.y + ez.deckHeight + 5.5, z: sM.z });
        this.allAmberLights.push({ x: sM.x, y: sM.y + ez.deckHeight + 4.0, z: sM.z });
        this.track.streetLampLights.push({
          x: sM.x,
          y: sM.y + ez.deckHeight + 6.5,
          z: sM.z,
          color: 0xffb347,
          t: tMid,
        });
      }

      // Smooth elevated asphalt overlay strip flush over the GLB deck top so tire contact & visuals match 100%
      const deckSteps = 14;
      const dPos: number[] = [];
      const dUvs: number[] = [];
      const dIdx: number[] = [];
      for (let i = 0; i <= deckSteps; i++) {
        const u = i / deckSteps;
        const t = ez.tRampUpEnd + (ez.tDeckEnd - ez.tRampUpEnd) * u;
        const s = this.sampleAtT(t);
        const hw = Math.min(s.halfWidth, ez.guardrailHalfWidth + 0.35);
        const yD = s.y + ez.deckHeight + 0.08;
        dPos.push(s.x - s.nx * hw, yD, s.z - s.nz * hw, s.x + s.nx * hw, yD, s.z + s.nz * hw);
        dUvs.push(0, u * 5.0, 1, u * 5.0);
        if (i < deckSteps) {
          const b = i * 2;
          dIdx.push(b, b + 2, b + 1, b + 1, b + 2, b + 3);
        }
      }
      const deckOverlayGeo = new THREE.BufferGeometry();
      deckOverlayGeo.setAttribute('position', new THREE.Float32BufferAttribute(dPos, 3));
      deckOverlayGeo.setAttribute('uv', new THREE.Float32BufferAttribute(dUvs, 2));
      deckOverlayGeo.setIndex(dIdx);
      deckOverlayGeo.computeVertexNormals();
      this.disposableGeos.push(deckOverlayGeo);
      const deckOverlay = new THREE.Mesh(deckOverlayGeo, roadMat);
      deckOverlay.receiveShadow = true;
      this.group.add(deckOverlay);

      // Glowing boost chevron strip centered along the elevated sky-deck crest
      const midT = (ez.boostTStart + ez.boostTEnd) * 0.5;
      const ms = this.sampleAtT(midT);
      const boostLen = Math.max(26, (ez.boostTEnd - ez.boostTStart) * L);
      const boostGeo = new THREE.PlaneGeometry(Math.min(10.5, ez.guardrailHalfWidth * 1.15), boostLen);
      this.disposableGeos.push(boostGeo);
      const boostMesh = new THREE.Mesh(boostGeo, boostMat);
      boostMesh.position.set(ms.x, ms.y + ez.deckHeight + 0.16, ms.z);
      boostMesh.rotation.order = 'YXZ';
      boostMesh.rotation.y = Math.atan2(ms.tx, ms.tz);
      boostMesh.rotation.x = -Math.PI / 2;
      this.group.add(boostMesh);

      // Ground-level multi-lane cross-highway passing *underneath* the elevated bridge deck
      // Clamped per-side so it never cuts across other tracks or floats off cliffs
      const crossS = this.sampleAtT((ez.tRampUpEnd + ez.tDeckEnd) * 0.5);
      const crossYaw = Math.atan2(-crossS.nz, crossS.nx);
      const totalCrossLen = ez.crossLeftLen + ez.crossRightLen;
      const crossCenterOffset = (ez.crossRightLen - ez.crossLeftLen) * 0.5;
      const crossCX = crossS.x + crossS.nx * crossCenterOffset;
      const crossCZ = crossS.z + crossS.nz * crossCenterOffset;

      const crossTex = getExpresswayRoadTexture(maxAnisotropy).clone();
      crossTex.repeat.set(Math.max(2.0, totalCrossLen / 30), 1);
      crossTex.needsUpdate = true;
      const crossRichMat = new THREE.MeshStandardMaterial({
        map: crossTex,
        roughness: this.isNightLike ? 0.54 : 0.78,
        metalness: this.isNightLike ? 0.22 : 0.08,
      });
      const crossMouthMat = new THREE.MeshBasicMaterial({ color: 0x090c12 });
      const crossBermColor = new THREE.Color(this.planet.cliffHex ?? 0x451c14).lerp(
        new THREE.Color(this.planet.groundHex ?? 0x6b2f20),
        0.38,
      );
      const crossBermMat = new THREE.MeshStandardMaterial({
        color: crossBermColor,
        roughness: 0.94,
        metalness: 0.04,
        flatShading: true,
      });
      const crossAccentMat = new THREE.MeshBasicMaterial({ color: this.planet.accentHex ?? 0xf59e0b });
      const crossHaloMat = new THREE.SpriteMaterial({
        map: getAmberHaloTexture(),
        color: 0xffb24c,
        transparent: true,
        opacity: this.isNightLike ? 0.7 : 0.35,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      this.disposableMats.push(crossRichMat, crossMouthMat, crossBermMat, crossAccentMat, crossHaloMat);

      const crossGeo = new THREE.PlaneGeometry(totalCrossLen, 22);
      this.disposableGeos.push(crossGeo);
      const crossRoad = new THREE.Mesh(crossGeo, crossRichMat);
      crossRoad.position.set(crossCX, crossS.y + 0.03, crossCZ);
      crossRoad.rotation.order = 'YXZ';
      crossRoad.rotation.y = crossYaw;
      crossRoad.rotation.x = -Math.PI / 2;
      crossRoad.receiveShadow = true;
      this.horizonDetailGroup.add(crossRoad);

      const crossCurbGeo = new THREE.BoxGeometry(totalCrossLen, 0.9, 0.8);
      this.disposableGeos.push(crossCurbGeo);
      for (const edge of [-1, 1]) {
        const curb = new THREE.Mesh(crossCurbGeo, barrierMat);
        curb.position.set(
          crossCX + crossS.tx * edge * 11.4,
          crossS.y + 0.45,
          crossCZ + crossS.tz * edge * 11.4,
        );
        curb.rotation.y = crossYaw;
        this.horizonDetailGroup.add(curb);
      }

      // Cap both outer ends of the ground-level cross-highway with tunnel portals & earthen berms
      for (const side of [-1, 1] as const) {
        const len = side === -1 ? ez.crossLeftLen : ez.crossRightLen;
        this.buildPortalAndBerm(
          this.horizonDetailGroup,
          crossS.x + crossS.nx * side * (len - 1.5),
          crossS.z + crossS.nz * side * (len - 1.5),
          crossS.y,
          crossS.y,
          crossS.nx * side,
          crossS.nz * side,
          crossS.tx,
          crossS.tz,
          crossYaw,
          24,
          concreteMat,
          crossMouthMat,
          crossBermMat,
          crossAccentMat,
          crossHaloMat,
          true,
        );
      }

      const decalGeo = new THREE.PlaneGeometry(34, 48);
      this.disposableGeos.push(decalGeo);
      const underDecal = new THREE.Mesh(decalGeo, decalMat);
      underDecal.position.set(crossS.x, crossS.y + 0.07, crossS.z);
      underDecal.rotation.order = 'YXZ';
      underDecal.rotation.y = crossYaw + Math.PI * 0.5;
      underDecal.rotation.x = -Math.PI / 2;
      this.group.add(underDecal);

      // Under-deck amber light bar beneath elevated crossing
      const stripGeo = new THREE.BoxGeometry(10, 0.25, 0.8);
      this.disposableGeos.push(stripGeo);
      const strip = new THREE.Mesh(stripGeo, soffitMat);
      strip.position.set(crossS.x, crossS.y + ez.deckHeight - 2.05, crossS.z);
      strip.rotation.y = crossYaw + Math.PI * 0.5;
      this.group.add(strip);
    }

    if (bollardMatrices.length > 0) {
      const postGeo = new THREE.BoxGeometry(0.28, 0.85, 0.28);
      const topGeo = new THREE.BoxGeometry(0.32, 0.24, 0.32);
      this.disposableGeos.push(postGeo, topGeo);
      const postInst = new THREE.InstancedMesh(postGeo, steelMat, bollardMatrices.length);
      const topInst = new THREE.InstancedMesh(topGeo, beaconMat, bollardTopMatrices.length);
      postInst.userData.sharedGeometry = true;
      postInst.userData.sharedMaterial = true;
      topInst.userData.sharedGeometry = true;
      topInst.userData.sharedMaterial = true;
      for (let i = 0; i < bollardMatrices.length; i++) {
        postInst.setMatrixAt(i, bollardMatrices[i]);
        topInst.setMatrixAt(i, bollardTopMatrices[i]);
      }
      postInst.instanceMatrix.needsUpdate = true;
      topInst.instanceMatrix.needsUpdate = true;
      postInst.computeBoundingSphere();
      topInst.computeBoundingSphere();
      this.group.add(postInst);
      this.group.add(topInst);
    }
  }

  private buildInstanceBatch(
    targetGroup: THREE.Group,
    instances: OverpassInstanceTransform[],
    parts: Array<{ geometry: THREE.BufferGeometry; material: THREE.Material; localMatrix: THREE.Matrix4 }>,
  ): void {
    if (instances.length === 0) return;
    for (const part of parts) {
      const inst = new THREE.InstancedMesh(part.geometry, part.material, instances.length);
      inst.castShadow = false;
      inst.receiveShadow = true;
      inst.userData.sharedGeometry = true;
      inst.userData.sharedMaterial = true;

      for (let i = 0; i < instances.length; i++) {
        const tf = instances[i];
        _euler.set(0, tf.yaw, tf.pitch ?? 0, 'YXZ');
        _quat.setFromEuler(_euler);
        _pos.copy(tf.position);
        _scale.copy(tf.scale);
        _mat4.compose(_pos, _quat, _scale);
        _mat4.multiply(part.localMatrix);
        inst.setMatrixAt(i, _mat4);
      }
      inst.instanceMatrix.needsUpdate = true;
      inst.computeBoundingSphere();
      targetGroup.add(inst);
    }
  }

  private buildProceduralFallbacks(): void {
    if (this.coreInstances.length === 0 && this.wingInstances.length === 0) return;
    const proto = createProceduralOverpassFallback();
    proto.updateMatrixWorld(true);

    const parts: Array<{ geometry: THREE.BufferGeometry; material: THREE.Material; localMatrix: THREE.Matrix4 }> = [];
    proto.traverse((obj) => {
      if (!(obj as THREE.Mesh).isMesh) return;
      const mesh = obj as THREE.Mesh;
      this.disposableGeos.push(mesh.geometry);
      if (Array.isArray(mesh.material)) {
        mesh.material.forEach((m) => this.disposableMats.push(m));
      } else {
        this.disposableMats.push(mesh.material);
      }
      parts.push({
        geometry: mesh.geometry,
        material: Array.isArray(mesh.material) ? mesh.material[0] : mesh.material,
        localMatrix: mesh.matrixWorld.clone(),
      });
    });

    this.buildInstanceBatch(this.fallbackGroup, this.coreInstances, parts);
    this.buildInstanceBatch(this.wingFallbackGroup, this.wingInstances, parts);
  }

  private buildOverpassStreetLampLights(): void {
    if (!this.isNightLike) return;
    if (this.coreInstances.length === 0 && this.wingInstances.length === 0) return;

    const tod = this.planet.timeOfDay ?? 'day';
    const wx = this.planet.weather ?? 'clear';
    const isFoggy = wx === 'fog' || wx === 'sandstorm';
    const isNight = tod === 'night';
    const envBiome = this.planet.envBiome ?? 'industrial';

    // Exact luminaire head undersides measured directly from public/3d/Highway_overpass/base_basic_shaded.glb
    const GLB_LAMP_HEADS: ReadonlyArray<readonly [number, number, number]> = [
      [-0.6936, 0.8935, -0.3341],
      [-0.6936, 0.8935, 0.3341],
      [0.0, 0.8935, -0.3341],
      [0.0, 0.8935, 0.3341],
      [0.6945, 0.8935, -0.3341],
      [0.6945, 0.8935, 0.3341],
    ];

    const lampHex =
      envBiome === 'snow'
        ? 0xcce7ff
        : envBiome === 'city'
        ? 0xffa64d
        : isNight
        ? 0xffb34e
        : 0xfde29a;

    const { haloTex, downwardGlowTex, mistTex } = getSharedStreetLampTextures();
    const bulbColor = new THREE.Color(lampHex).lerp(new THREE.Color(0xffffff), 0.45);
    const bulbScale = isNight ? 1.28 : 1.12;
    const bulbMat = new THREE.MeshBasicMaterial({
      color: bulbColor.clone().multiplyScalar(bulbScale),
      toneMapped: false,
      side: THREE.DoubleSide,
    });
    const haloMat = new THREE.MeshBasicMaterial({
      map: downwardGlowTex,
      color: lampHex,
      transparent: true,
      opacity: isFoggy ? 0.62 : isNight ? 0.46 : 0.30,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
    });
    const mistMat = new THREE.MeshBasicMaterial({
      map: mistTex,
      color: lampHex,
      transparent: true,
      opacity: isFoggy ? 0.24 : isNight ? 0.16 : 0.09,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
    });
    const poolMat = new THREE.MeshBasicMaterial({
      map: haloTex,
      color: lampHex,
      transparent: true,
      opacity: isFoggy ? 0.32 : isNight ? 0.26 : 0.14,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });

    const bulbGeo = new THREE.BoxGeometry(1.18, 0.16, 0.7);
    const curtainGeo = new THREE.PlaneGeometry(1, 1);
    const poolGeo = new THREE.PlaneGeometry(13.5, 11.5);
    this.disposableGeos.push(bulbGeo, curtainGeo, poolGeo);
    this.disposableMats.push(bulbMat, haloMat, mistMat, poolMat);

    const buildGroupBatch = (
      targetGroup: THREE.Group,
      instances: OverpassInstanceTransform[],
      registerElevatedPointLights: boolean,
    ) => {
      if (instances.length === 0) return;
      const totalLamps = instances.length * GLB_LAMP_HEADS.length;
      const bulbInst = new THREE.InstancedMesh(bulbGeo, bulbMat, totalLamps);
      const haloInst = new THREE.InstancedMesh(curtainGeo, haloMat, totalLamps * 2);
      const mistInst = new THREE.InstancedMesh(curtainGeo, mistMat, totalLamps * 2);
      const poolInst = new THREE.InstancedMesh(poolGeo, poolMat, totalLamps);
      [bulbInst, haloInst, mistInst, poolInst].forEach((m) => {
        m.castShadow = false;
        m.receiveShadow = false;
        m.userData.sharedGeometry = true;
        m.userData.sharedMaterial = true;
      });

      const headV = new THREE.Vector3();
      const deckV = new THREE.Vector3();
      const poolV = new THREE.Vector3();
      const curtainW = isFoggy ? 11.0 : 8.4;
      const haloW = isFoggy ? 8.2 : 6.0;
      const haloH = isFoggy ? 5.6 : 4.2;

      let lIdx = 0;
      let pIdx = 0;
      for (let i = 0; i < instances.length; i++) {
        const tf = instances[i];
        _euler.set(0, tf.yaw, tf.pitch ?? 0, 'YXZ');
        _quat.setFromEuler(_euler);
        _pos.copy(tf.position);
        _scale.copy(tf.scale);
        _mat4.compose(_pos, _quat, _scale);

        let isElevatedSpan = false;
        if (registerElevatedPointLights) {
          for (let e = 0; e < this.elevatedZones.length; e++) {
            const ez = this.elevatedZones[e];
            const ms = this.sampleAtT((ez.tRampUpEnd + ez.tDeckEnd) * 0.5);
            if (Math.hypot(tf.position.x - ms.x, tf.position.z - ms.z) < ez.deckLen * 0.65) {
              isElevatedSpan = true;
              break;
            }
          }
        }

        for (let h = 0; h < GLB_LAMP_HEADS.length; h++) {
          const [lx, ly, lz] = GLB_LAMP_HEADS[h];
          headV.set(lx, ly, lz).applyMatrix4(_mat4);
          deckV.set(lx, RAW_DECK_TOP_Y, lz).applyMatrix4(_mat4);
          poolV.set(lx, RAW_DECK_TOP_Y, lz * 0.54).applyMatrix4(_mat4);
          const beamH = Math.max(2.4, headV.y - deckV.y);

          // 1. Glowing LED/sodium luminaire lens underside
          _dummy.position.set(headV.x, headV.y - 0.06, headV.z);
          _dummy.rotation.set(0, tf.yaw, tf.pitch ?? 0, 'YXZ');
          _dummy.scale.set(1, 1, 1);
          _dummy.updateMatrix();
          bulbInst.setMatrixAt(lIdx, _dummy.matrix);

          // 2. Soft warm asphalt spill pool on bridge driving deck
          _dummy.position.set(poolV.x, poolV.y + 0.14, poolV.z);
          _dummy.rotation.set(-Math.PI / 2, tf.yaw, 0, 'YXZ');
          _dummy.scale.set(1, 1, 1);
          _dummy.updateMatrix();
          poolInst.setMatrixAt(lIdx, _dummy.matrix);

          // 3. Crossed downward halo fans (strictly below lamp hood) + volumetric mist curtains
          for (let c = 0; c < 2; c++) {
            const cYaw = tf.yaw + c * (Math.PI * 0.5);
            _dummy.position.set(headV.x, headV.y - haloH * 0.5 - 0.02, headV.z);
            _dummy.rotation.set(0, cYaw, 0, 'YXZ');
            _dummy.scale.set(haloW, haloH, 1);
            _dummy.updateMatrix();
            haloInst.setMatrixAt(pIdx, _dummy.matrix);

            _dummy.position.set(headV.x, deckV.y + beamH * 0.5, headV.z);
            _dummy.rotation.set(0, cYaw, 0, 'YXZ');
            _dummy.scale.set(curtainW, beamH, 1);
            _dummy.updateMatrix();
            mistInst.setMatrixAt(pIdx, _dummy.matrix);
            pIdx++;
          }

          if (isElevatedSpan && h % 2 === 0) {
            this.track.streetLampLights.push({
              x: headV.x,
              y: headV.y,
              z: headV.z,
              color: lampHex,
              t: 0,
            });
          }

          lIdx++;
        }
      }

      [bulbInst, haloInst, mistInst, poolInst].forEach((m) => {
        m.instanceMatrix.needsUpdate = true;
        m.computeBoundingSphere();
        targetGroup.add(m);
      });
    };

    buildGroupBatch(this.group, this.coreInstances, true);
    buildGroupBatch(this.horizonDetailGroup, this.wingInstances, false);
  }

  private mountGlbInstances(asset: OverpassGlbAsset): void {
    if (this.glbReady || this.disposed) return;
    this.glbReady = true;

    this.buildInstanceBatch(this.instancedGlbGroup, this.coreInstances, asset.meshes);
    this.buildInstanceBatch(this.wingInstancedGlbGroup, this.wingInstances, asset.meshes);

    this.fallbackGroup.visible = false;
    this.wingFallbackGroup.visible = false;
  }

  /**
   * Synchronized elevation, pitch slope, and guardrail bounds for any racer at normalized `t`.
   * Returns zero-cost default when not on an elevated overpass segment.
   */
  public queryElevation(t: number, onShortcut: boolean): OverpassElevationQuery {
    if (onShortcut || this.elevatedZones.length === 0) {
      return {
        onElevated: false,
        deckOffsetY: 0,
        pitchSlope: 0,
        guardrailHalfWidth: Infinity,
        onBoostPad: false,
        zoneId: null,
        deckCenterY: 0,
      };
    }

    const tw = ((t % 1) + 1) % 1;
    for (let i = 0; i < this.elevatedZones.length; i++) {
      const ez = this.elevatedZones[i];
      if (tw < ez.tStart || tw > ez.tEnd) continue;

      if (tw <= ez.tRampUpEnd) {
        const u = THREE.MathUtils.clamp((tw - ez.tStart) / Math.max(0.0001, ez.tRampUpEnd - ez.tStart), 0, 1);
        const deckOffsetY = ez.deckHeight * 0.5 * (1 - Math.cos(Math.PI * u));
        const pitchSlope = (ez.deckHeight * 0.5 * Math.PI * Math.sin(Math.PI * u)) / ez.rampUpLen;
        return {
          onElevated: true,
          deckOffsetY,
          pitchSlope,
          guardrailHalfWidth: ez.guardrailHalfWidth,
          onBoostPad: false,
          zoneId: ez.id,
          deckCenterY: ez.midY,
        };
      }

      if (tw <= ez.tDeckEnd) {
        return {
          onElevated: true,
          deckOffsetY: ez.deckHeight,
          pitchSlope: 0,
          guardrailHalfWidth: ez.guardrailHalfWidth,
          onBoostPad: tw >= ez.boostTStart && tw <= ez.boostTEnd,
          zoneId: ez.id,
          deckCenterY: ez.midY,
        };
      }

      const u = THREE.MathUtils.clamp((tw - ez.tDeckEnd) / Math.max(0.0001, ez.tEnd - ez.tDeckEnd), 0, 1);
      const deckOffsetY = ez.deckHeight * 0.5 * (1 + Math.cos(Math.PI * u));
      const pitchSlope = -(ez.deckHeight * 0.5 * Math.PI * Math.sin(Math.PI * u)) / ez.rampDownLen;
      return {
        onElevated: true,
        deckOffsetY,
        pitchSlope,
        guardrailHalfWidth: ez.guardrailHalfWidth,
        onBoostPad: false,
        zoneId: ez.id,
        deckCenterY: ez.midY,
      };
    }

    return {
      onElevated: false,
      deckOffsetY: 0,
      pitchSlope: 0,
      guardrailHalfWidth: Infinity,
      onBoostPad: false,
      zoneId: null,
      deckCenterY: 0,
    };
  }

  /**
   * Used by chase / hood cameras and airborne jump physics to stay cleanly inside
   * both underpass deck soffits and high-vaulted canyon tunnel roofs.
   */
  public queryUnderpassCeiling(t: number, onShortcut: boolean): UnderpassCeilingQuery {
    if (onShortcut || (this.underpasses.length === 0 && this.canyonTunnels.length === 0)) {
      return { inUnderpass: false, ceilingY: Infinity, deckTopY: 0, zoneId: null };
    }
    const tw = ((t % 1) + 1) % 1;
    for (let i = 0; i < this.underpasses.length; i++) {
      const up = this.underpasses[i];
      if (Math.abs(wrapDeltaT(tw, up.tCenter)) <= up.halfTSpan) {
        return {
          inUnderpass: true,
          ceilingY: up.ceilingY,
          deckTopY: up.deckTopY,
          zoneId: up.id,
        };
      }
    }
    for (let i = 0; i < this.canyonTunnels.length; i++) {
      const ct = this.canyonTunnels[i];
      if (tw >= ct.tStart && tw <= ct.tEnd) {
        const roadY = this.sampleAtT(tw).y;
        return {
          inUnderpass: true,
          ceilingY: roadY + ct.vaultHeight - 0.35,
          deckTopY: ct.deckTopY,
          zoneId: ct.id,
        };
      }
    }
    return { inUnderpass: false, ceilingY: Infinity, deckTopY: 0, zoneId: null };
  }

  /**
   * Updates animated boost chevrons, distant highway traffic streaks, and toggles extended horizon
   * wing expressway detail based on ALL active player cameras (1P today, 2P split-screen ready).
   */
  public update(
    dt: number,
    playerX: number,
    playerY: number,
    playerZ: number,
    activeCameraViews?: ActiveCameraView[],
    camRightX?: number,
    camRightZ?: number,
    onTruckPassBy?: (direction: 'rtl' | 'ltr' | 'center', distance: number, heightDiff: number, speed: number) => void,
  ): void {
    // Scroll boost pad chevrons along the elevated sky-deck
    if (this.boostTex) {
      this.boostTex.offset.y -= dt * 1.65;
    }

    // Multiplayer-ready horizon LOD: render full distant side expressways iff ANY player sees horizon
    const showDetail = activeCameraViews
      ? shouldShowExtendedHorizonDetail(activeCameraViews)
      : true;
    if (showDetail !== this.horizonDetailEnabled) {
      this.horizonDetailEnabled = showDetail;
      this.horizonDetailGroup.visible = showDetail;
    }

    // Only animate distant overpass traffic streaks & semi-trucks when horizon detail is visible
    if (!showDetail) return;
    this.trafficTime += dt;

    if (this.trafficBatch) {
      this.trafficBatch.update(this.trafficTime);
    }

    const rLen = camRightX !== undefined && camRightZ !== undefined ? Math.hypot(camRightX, camRightZ) : 0;
    const rx = rLen > 0.1 ? camRightX! / rLen : 1;
    const rz = rLen > 0.1 ? camRightZ! / rLen : 0;

    for (let i = 0; i < this.bridgeTrucks.length; i++) {
      const bt = this.bridgeTrucks[i];
      if (bt.passByCooldown > 0) bt.passByCooldown -= dt;
      const travelLen = Math.max(16, bt.maxDist - bt.minDist);
      const u = (bt.phase + (this.trafficTime * bt.speed) / travelLen) % 1;
      const distAlong = bt.minDist + u * travelLen;
      const tx = bt.originX + bt.dirX * distAlong + bt.normX * bt.laneOffset;
      const tz = bt.originZ + bt.dirZ * distAlong + bt.normZ * bt.laneOffset;
      bt.rig.root.position.set(tx, bt.originY, tz);
      bt.wheelSpin += bt.speed * dt * 1.1;
      for (let w = 0; w < bt.rig.wheels.length; w++) {
        bt.rig.wheels[w].rotation.x = bt.wheelSpin;
      }

      if (onTruckPassBy && bt.passByCooldown <= 0) {
        const dx = tx - playerX;
        const dy = bt.originY - playerY;
        const dz = tz - playerZ;
        const dist = Math.hypot(dx, dy, dz);
        if (dist < 88) {
          const approachDot = -(dx * bt.dirX + dz * bt.dirZ);
          if (approachDot > -18 || dist < 44) {
            const crossRight = bt.dirX * rx + bt.dirZ * rz;
            const direction: 'rtl' | 'ltr' | 'center' =
              crossRight < -0.18 ? 'rtl' : crossRight > 0.18 ? 'ltr' : 'center';
            onTruckPassBy(direction, dist, Math.max(0, dy), bt.speed);
            bt.passByCooldown = 6.2;
          }
        }
      }
    }
  }

  public dispose(): void {
    this.disposed = true;
    for (const geo of this.disposableGeos) {
      geo.dispose();
    }
    this.disposableGeos.length = 0;
    for (const mat of this.disposableMats) {
      mat.dispose();
    }
    this.disposableMats.length = 0;
    if (this.trafficBatch) {
      this.trafficBatch.dispose();
      this.trafficBatch = null;
    }
    if (this.truckGlowTex) {
      this.truckGlowTex.dispose();
      this.truckGlowTex = null;
    }
    if (this.boostTex) {
      this.boostTex.dispose();
      this.boostTex = null;
    }
  }
}
