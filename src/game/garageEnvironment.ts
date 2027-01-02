import * as THREE from 'three';
import { loadCachedPbrTextureClone } from './glbLoader';
import {
  cloneSharedTemplate,
  loadCagedHangingLightTemplate,
  loadChainlinkFenceBayTemplate,
  loadFloodLightsTemplate,
  loadIndustrialStorageCartTemplate,
  loadIndustrialWallLampTemplate,
  loadLubricantSprayTemplate,
  loadMetalToolChestTemplate,
  loadMountedFluorescentLightTemplate,
  loadOldMilitaryCrateTemplate,
  loadPortableGeneratorTemplate,
  loadPortableSearchlightTemplate,
  loadScannedBarrelTemplate,
  loadSecurityCameraTemplate,
  loadSprayPaintBottles01Template,
  loadSprayPaintBottlesTemplate,
  loadWornMetalRackTemplate,
} from './modularAssets';
import { buildConcreteBarrierAAAAsync } from './realisticProps';

export type GarageHotspotTab = 'arsenal' | 'upgrades';

export interface GarageHotspot {
  id: 'arsenal_crate' | 'tool_chest';
  tab: GarageHotspotTab;
  titleEn: string;
  titleUk: string;
  hintEn: string;
  hintUk: string;
  hitMesh: THREE.Mesh;
  ringMat: THREE.MeshBasicMaterial;
  anchorWorld: THREE.Vector3;
  anchorLocal: THREE.Vector3;
}

export interface GarageEnvironmentHandle {
  root: THREE.Group;
  hotspots: GarageHotspot[];
  updateScale: (tScale: number, orbitZoom: number) => number;
  update: (dt: number, elapsed: number, hoveredId: string | null) => void;
  dispose: () => void;
}

const BUNKER_FLOOR_Y = -0.34;
const OPENING_YAW = 0.65;

function createHazardStripeTexture(maxAniso: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#181c22';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.fillStyle = '#e59a1a';
  const stripeW = 32;
  for (let x = -64; x < canvas.width + 64; x += stripeW * 2) {
    ctx.beginPath();
    ctx.moveTo(x, 64);
    ctx.lineTo(x + stripeW, 64);
    ctx.lineTo(x + stripeW + 32, 0);
    ctx.lineTo(x + 32, 0);
    ctx.closePath();
    ctx.fill();
  }

  // Subtle grime & scuff marks so it looks grounded inside a real bunker
  for (let i = 0; i < 160; i++) {
    ctx.fillStyle = `rgba(12, 16, 22, ${(0.08 + Math.random() * 0.22).toFixed(2)})`;
    ctx.fillRect(Math.random() * 512, Math.random() * 64, 4 + Math.random() * 24, 2 + Math.random() * 8);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = maxAniso;
  return tex;
}

function createStencilSignTexture(
  title: string,
  subtitle: string,
  accentHex: string,
  maxAniso: number,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.clearRect(0, 0, 1024, 256);

  // Subtle dark painted stencil backing plate
  ctx.fillStyle = 'rgba(10, 15, 24, 0.72)';
  ctx.fillRect(16, 24, 992, 208);

  ctx.strokeStyle = accentHex;
  ctx.lineWidth = 6;
  ctx.strokeRect(20, 28, 984, 200);

  // Left accent bar
  ctx.fillStyle = accentHex;
  ctx.fillRect(36, 48, 18, 160);

  ctx.font = '800 92px "Chakra Petch", "Exo 2", sans-serif';
  ctx.fillStyle = '#f1f5f9';
  ctx.textBaseline = 'middle';
  ctx.fillText(title, 82, 108);

  ctx.font = '700 38px "JetBrains Mono", monospace';
  ctx.fillStyle = accentHex;
  ctx.fillText(subtitle, 84, 178);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

function createFloorApronTexture(maxAniso: number): THREE.CanvasTexture {
  const size = 1024;
  const c = size / 2;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.clearRect(0, 0, size, size);

  // Outer dashed painted safety ring around the turntable
  ctx.save();
  ctx.translate(c, c);
  ctx.strokeStyle = 'rgba(245, 158, 11, 0.58)';
  ctx.lineWidth = 10;
  ctx.setLineDash([42, 26]);
  ctx.beginPath();
  ctx.arc(0, 0, 448, 0, Math.PI * 2);
  ctx.stroke();

  // Inner thin technical circle
  ctx.setLineDash([]);
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.34)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(0, 0, 412, 0, Math.PI * 2);
  ctx.stroke();

  // Four diagonal corner bay markers
  for (let i = 0; i < 4; i++) {
    ctx.save();
    ctx.rotate((i * Math.PI) / 2 + Math.PI / 4);
    ctx.fillStyle = 'rgba(245, 158, 11, 0.72)';
    ctx.fillRect(-38, -478, 76, 16);
    ctx.fillRect(-16, -496, 32, 10);
    ctx.restore();
  }
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

/**
 * Creates a soft downward volumetric light-cone alpha gradient for bunker pendants & floodlight towers.
 */
function createLightConeTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0.0, 'rgba(255, 255, 255, 0.55)');
  grad.addColorStop(0.28, 'rgba(255, 255, 255, 0.24)');
  grad.addColorStop(0.75, 'rgba(255, 255, 255, 0.05)');
  grad.addColorStop(1.0, 'rgba(255, 255, 255, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 256);

  // Soft lateral fade so cone edges never look sharp
  ctx.globalCompositeOperation = 'destination-in';
  const sideGrad = ctx.createLinearGradient(0, 0, 128, 0);
  sideGrad.addColorStop(0.0, 'rgba(0,0,0,0)');
  sideGrad.addColorStop(0.25, 'rgba(0,0,0,1)');
  sideGrad.addColorStop(0.75, 'rgba(0,0,0,1)');
  sideGrad.addColorStop(1.0, 'rgba(0,0,0,0)');
  ctx.fillStyle = sideGrad;
  ctx.fillRect(0, 0, 128, 256);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Creates a soft radial glow texture for wall bulkhead lamp wash halos and floodlight lens flares.
 */
function createWallWashHaloTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  const g = ctx.createRadialGradient(64, 64, 4, 64, 64, 64);
  g.addColorStop(0.0, 'rgba(255, 255, 255, 0.92)');
  g.addColorStop(0.26, 'rgba(255, 255, 255, 0.46)');
  g.addColorStop(0.62, 'rgba(255, 255, 255, 0.12)');
  g.addColorStop(1.0, 'rgba(255, 255, 255, 0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Lightweight ceiling anchor for the real Poly Haven `caged_hanging_light` GLTF fixture.
 * Holds only the steel suspension rods connecting to the ceiling slab and the soft volumetric cone.
 */
function buildCagedPendantAnchor(
  frameMat: THREE.Material,
  coneMat: THREE.Material,
  chainLength: number,
): THREE.Group {
  const grp = new THREE.Group();
  grp.name = 'bunker_caged_hanging_light_anchor';

  // Matches the real GLTF top canopy bar span (±0.29m raw * 1.85 scale = ±0.535m)
  [-0.38, 0.38].forEach((cx) => {
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, chainLength + 0.04, 6), frameMat);
    rod.position.set(cx, chainLength * 0.5 + 0.01, 0);
    grp.add(rod);
  });

  // Soft crossed additive volumetric light shaft positioned below the hanging cage
  const coneGeo = new THREE.PlaneGeometry(3.8, 3.4);
  const coneA = new THREE.Mesh(coneGeo, coneMat);
  coneA.position.y = -2.85;
  grp.add(coneA);

  const coneB = new THREE.Mesh(coneGeo, coneMat);
  coneB.position.y = -2.85;
  coneB.rotation.y = Math.PI / 2;
  grp.add(coneB);

  return grp;
}

/**
 * Lightweight wall anchor for the real Poly Haven `industrial_wall_lamp` GLTF bulkhead fixture.
 * Holds only the soft radial wall-wash halo behind the mounted fixture.
 */
function buildWallLampAnchor(haloMat: THREE.Material): THREE.Group {
  const grp = new THREE.Group();
  grp.name = 'bunker_industrial_wall_lamp_anchor';

  const halo = new THREE.Mesh(new THREE.PlaneGeometry(3.5, 3.5), haloMat);
  halo.position.set(0, 0, 0.06);
  grp.add(halo);

  return grp;
}

function attachFloodlightBeam(
  host: THREE.Group,
  trackMat: <T extends THREE.Material>(m: T) => T,
  options: {
    headY: number;
    headZ: number;
    colorHex: number;
    coneTex: THREE.Texture;
    haloTex: THREE.Texture;
    beamLength: number;
    beamWidth: number;
  },
): void {
  const { headY, headZ, colorHex, coneTex, haloTex, beamLength, beamWidth } = options;
  const lensSprite = new THREE.Sprite(
    trackMat(
      new THREE.SpriteMaterial({
        map: haloTex,
        color: colorHex,
        transparent: true,
        opacity: 0.88,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    ),
  );
  lensSprite.scale.set(1.55, 1.15, 1);
  lensSprite.position.set(0, headY, headZ + 0.14);
  host.add(lensSprite);

  const beamPivot = new THREE.Group();
  beamPivot.position.set(0, headY, headZ + 0.12);
  beamPivot.rotation.x = -0.92;
  const beamMat = trackMat(
    new THREE.MeshBasicMaterial({
      map: coneTex,
      color: colorHex,
      transparent: true,
      opacity: 0.19,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  const bGeo = new THREE.PlaneGeometry(beamWidth, beamLength);
  const bA = new THREE.Mesh(bGeo, beamMat);
  bA.position.y = -beamLength * 0.5;
  beamPivot.add(bA);

  const bB = new THREE.Mesh(bGeo, beamMat);
  bB.position.y = -beamLength * 0.5;
  bB.rotation.y = Math.PI / 2;
  beamPivot.add(bB);

  host.add(beamPivot);
}

// Dummy spray can cylinders removed — real Poly Haven `spray_paint_bottles_02` GLTF mounts asynchronously below!

/**
 * Sleek glowing weapon prop tucked inside the interactive military armory crate.
 */
function buildCrateWeaponCore(): THREE.Group {
  const grp = new THREE.Group();
  grp.name = 'crate_weapon_core';

  const gunMetal = new THREE.MeshStandardMaterial({
    color: 0x334155,
    metalness: 0.88,
    roughness: 0.26,
  });
  const cyanCore = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
  const amberCore = new THREE.MeshBasicMaterial({ color: 0xffb347 });

  const body = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.11, 0.22), gunMetal);
  body.position.set(0, 0.12, 0);
  grp.add(body);

  [-0.06, 0.06].forEach((bz) => {
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.026, 0.58, 10), gunMetal);
    barrel.rotation.z = Math.PI / 2;
    barrel.position.set(0.18, 0.14, bz);
    grp.add(barrel);
  });

  const strip = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.02, 0.04), cyanCore);
  strip.position.set(0, 0.185, 0);
  grp.add(strip);

  const cell = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.06, 0.16), amberCore);
  cell.position.set(-0.22, 0.13, 0);
  grp.add(cell);

  return grp;
}

export function buildGarageEnvironment(options: {
  maxAniso: number;
  isSoftwareGl: boolean;
}): GarageEnvironmentHandle {
  const { maxAniso, isSoftwareGl } = options;
  const root = new THREE.Group();
  root.name = 'bunker_garage_root';
  root.rotation.y = OPENING_YAW;

  const hallGroup = new THREE.Group();
  hallGroup.name = 'bunker_arch_shell';
  root.add(hallGroup);

  const propsGroup = new THREE.Group();
  propsGroup.name = 'bunker_props_layer';
  root.add(propsGroup);

  const ownedTextures: THREE.Texture[] = [];
  const ownedMaterials: THREE.Material[] = [];
  const trackTex = <T extends THREE.Texture>(t: T): T => {
    ownedTextures.push(t);
    return t;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    ownedMaterials.push(m);
    return m;
  };

  const loadTiled = (
    url: string,
    opts: { srgb: boolean; rx: number; ry: number },
  ): THREE.Texture =>
    trackTex(
      loadCachedPbrTextureClone(url, {
        srgb: opts.srgb,
        repeatX: opts.rx,
        repeatY: opts.ry,
        anisotropy: maxAniso,
      }),
    );

  // ---- Real Poly Haven PBR Materials (all capped at 1024px internally for 60+ FPS) ----
  const floorMat = new THREE.MeshStandardMaterial({
    color: 0xaab4c4,
    map: loadTiled('/3d/textures/brushed_concrete_diff_2k.jpg', { srgb: true, rx: 6, ry: 6 }),
    normalMap: loadTiled('/3d/textures/brushed_concrete_nor_gl_2k.jpg', { srgb: false, rx: 6, ry: 6 }),
    normalScale: new THREE.Vector2(0.85, 0.85),
    roughnessMap: loadTiled('/3d/textures/brushed_concrete_rough_2k.jpg', { srgb: false, rx: 6, ry: 6 }),
    roughness: 0.72,
    metalness: 0.16,
    envMapIntensity: 0.78,
  });

  const pitStripMat = new THREE.MeshStandardMaterial({
    color: 0x7c8696,
    map: loadTiled('/3d/textures/asphalt_pit_lane_diff_2k.jpg', { srgb: true, rx: 1.5, ry: 6 }),
    normalMap: loadTiled('/3d/textures/asphalt_pit_lane_nor_gl_2k.jpg', { srgb: false, rx: 1.5, ry: 6 }),
    normalScale: new THREE.Vector2(0.75, 0.75),
    roughnessMap: loadTiled('/3d/textures/asphalt_pit_lane_rough_2k.jpg', { srgb: false, rx: 1.5, ry: 6 }),
    roughness: 0.84,
    metalness: 0.08,
    envMapIntensity: 0.58,
  });

  const wallUpperMat = new THREE.MeshStandardMaterial({
    color: 0xbcc7d8,
    map: loadTiled('/3d/textures/concrete_slab_wall_02_diff_2k.jpg', { srgb: true, rx: 4, ry: 1.5 }),
    normalMap: loadTiled('/3d/textures/concrete_slab_wall_02_nor_gl_2k.jpg', { srgb: false, rx: 4, ry: 1.5 }),
    normalScale: new THREE.Vector2(1.0, 1.0),
    roughnessMap: loadTiled('/3d/textures/concrete_slab_wall_02_rough_2k.jpg', { srgb: false, rx: 4, ry: 1.5 }),
    roughness: 0.86,
    metalness: 0.08,
    envMapIntensity: 0.65,
  });

  const wallLowerMat = new THREE.MeshStandardMaterial({
    color: 0x8e9bae,
    map: loadTiled('/3d/textures/painted_concrete_02_diff_2k.jpg', { srgb: true, rx: 6, ry: 1 }),
    normalMap: loadTiled('/3d/textures/painted_concrete_02_nor_gl_2k.jpg', { srgb: false, rx: 6, ry: 1 }),
    normalScale: new THREE.Vector2(0.95, 0.95),
    roughnessMap: loadTiled('/3d/textures/painted_concrete_02_rough_2k.jpg', { srgb: false, rx: 6, ry: 1 }),
    roughness: 0.82,
    metalness: 0.1,
    envMapIntensity: 0.6,
  });

  const pillarMat = new THREE.MeshStandardMaterial({
    color: 0xa6b1c2,
    map: loadTiled('/3d/textures/concrete_wall_008_diff_2k.jpg', { srgb: true, rx: 1, ry: 2.5 }),
    normalMap: loadTiled('/3d/textures/concrete_wall_008_nor_gl_2k.jpg', { srgb: false, rx: 1, ry: 2.5 }),
    normalScale: new THREE.Vector2(1.05, 1.05),
    roughnessMap: loadTiled('/3d/textures/concrete_wall_008_rough_2k.jpg', { srgb: false, rx: 1, ry: 2.5 }),
    roughness: 0.84,
    metalness: 0.12,
    envMapIntensity: 0.62,
  });

  const ceilingMat = new THREE.MeshStandardMaterial({
    color: 0x808b9e,
    map: loadTiled('/3d/textures/concrete_layers_diff_2k.jpg', { srgb: true, rx: 4, ry: 4 }),
    normalMap: loadTiled('/3d/textures/concrete_layers_nor_gl_2k.jpg', { srgb: false, rx: 4, ry: 4 }),
    roughnessMap: loadTiled('/3d/textures/concrete_layers_rough_2k.jpg', { srgb: false, rx: 4, ry: 4 }),
    roughness: 0.88,
    metalness: 0.1,
    envMapIntensity: 0.45,
  });

  const blastDoorMat = new THREE.MeshStandardMaterial({
    color: 0x707b8a,
    map: loadTiled('/3d/textures/corrugated_iron_diff_2k.jpg', { srgb: true, rx: 3, ry: 1.5 }),
    normalMap: loadTiled('/3d/textures/corrugated_iron_nor_gl_2k.jpg', { srgb: false, rx: 3, ry: 1.5 }),
    normalScale: new THREE.Vector2(1.25, 1.25),
    roughnessMap: loadTiled('/3d/textures/corrugated_iron_rough_2k.jpg', { srgb: false, rx: 3, ry: 1.5 }),
    metalness: 0.72,
    roughness: 0.62,
    envMapIntensity: 0.62,
  });

  const grateMat = new THREE.MeshStandardMaterial({
    color: 0x626b78,
    map: loadTiled('/3d/textures/metal_grate_rusty_diff_2k.jpg', { srgb: true, rx: 5, ry: 1 }),
    normalMap: loadTiled('/3d/textures/metal_grate_rusty_nor_gl_2k.jpg', { srgb: false, rx: 5, ry: 1 }),
    roughnessMap: loadTiled('/3d/textures/metal_grate_rusty_rough_2k.jpg', { srgb: false, rx: 5, ry: 1 }),
    metalness: 0.78,
    roughness: 0.56,
    envMapIntensity: 0.58,
  });

  const plateMat = new THREE.MeshStandardMaterial({
    color: 0x566173,
    map: loadTiled('/3d/textures/metal_plate_diff_2k.jpg', { srgb: true, rx: 4, ry: 2 }),
    normalMap: loadTiled('/3d/textures/metal_plate_nor_gl_2k.jpg', { srgb: false, rx: 4, ry: 2 }),
    normalScale: new THREE.Vector2(0.85, 0.85),
    roughnessMap: loadTiled('/3d/textures/metal_plate_rough_2k.jpg', { srgb: false, rx: 4, ry: 2 }),
    metalness: 0.64,
    roughness: 0.62,
    envMapIntensity: 0.6,
  });

  const steelBeamMat = new THREE.MeshStandardMaterial({
    color: 0x454e5c,
    map: loadTiled('/3d/textures/rusty_metal_04_diff_2k.jpg', { srgb: true, rx: 3, ry: 1 }),
    normalMap: loadTiled('/3d/textures/rusty_metal_04_nor_gl_2k.jpg', { srgb: false, rx: 3, ry: 1 }),
    roughnessMap: loadTiled('/3d/textures/rusty_metal_04_rough_2k.jpg', { srgb: false, rx: 3, ry: 1 }),
    metalness: 0.76,
    roughness: 0.52,
    envMapIntensity: 0.5,
  });

  const darkMetalMat = new THREE.MeshStandardMaterial({
    color: 0x1e2632,
    metalness: 0.84,
    roughness: 0.36,
  });

  const hazardMat = new THREE.MeshStandardMaterial({
    map: trackTex(createHazardStripeTexture(maxAniso)),
    roughness: 0.68,
    metalness: 0.14,
  });
  hazardMat.map!.repeat.set(6, 1);

  const coolGlowMat = new THREE.MeshBasicMaterial({ color: 0xe6f8ff });
  const cyanStripMat = new THREE.MeshBasicMaterial({ color: 0x38e8ff });
  const amberStripMat = new THREE.MeshBasicMaterial({ color: 0xffb336 });
  const lightConeTex = trackTex(createLightConeTexture());
  const haloTex = trackTex(createWallWashHaloTexture());
  const warmConeMat = new THREE.MeshBasicMaterial({
    map: lightConeTex,
    color: 0xffcc78,
    transparent: true,
    opacity: 0.22,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const coolConeMat = new THREE.MeshBasicMaterial({
    map: lightConeTex,
    color: 0x9de6ff,
    transparent: true,
    opacity: 0.22,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const warmHaloMat = new THREE.MeshBasicMaterial({
    map: haloTex,
    color: 0xffb84d,
    transparent: true,
    opacity: 0.52,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const coolHaloMat = new THREE.MeshBasicMaterial({
    map: haloTex,
    color: 0x45dfff,
    transparent: true,
    opacity: 0.48,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const cableMat = new THREE.MeshStandardMaterial({
    color: 0x14181f,
    roughness: 0.88,
    metalness: 0.1,
  });

  // ---- BUNKER ARCHITECTURE (Width 30m x Depth 28m x Height 8.4m) ----
  const HALL_W = 30.0;
  const HALL_D = 28.0;
  const HALL_H = 8.4;
  const HALF_W = HALL_W * 0.5;
  const HALF_D = HALL_D * 0.5;
  const FLOOR_Y = BUNKER_FLOOR_Y;

  // Main concrete floor slab
  const floorMesh = new THREE.Mesh(new THREE.PlaneGeometry(HALL_W + 2, HALL_D + 2), floorMat);
  floorMesh.rotation.x = -Math.PI / 2;
  floorMesh.position.y = FLOOR_Y;
  floorMesh.receiveShadow = true;
  hallGroup.add(floorMesh);

  // Pit-lane asphalt approach strip leading from blast door to the turntable
  const pitLaneStrip = new THREE.Mesh(new THREE.PlaneGeometry(5.6, HALL_D), pitStripMat);
  pitLaneStrip.rotation.x = -Math.PI / 2;
  pitLaneStrip.position.set(0, FLOOR_Y + 0.006, 0);
  pitLaneStrip.receiveShadow = true;
  hallGroup.add(pitLaneStrip);

  // Painted hazard safety ring decal around the turntable
  const apronTex = trackTex(createFloorApronTexture(maxAniso));
  const apronMat = new THREE.MeshBasicMaterial({
    map: apronTex,
    transparent: true,
    opacity: 0.82,
    depthWrite: false,
  });
  const apronRing = new THREE.Mesh(new THREE.PlaneGeometry(10.6, 10.6), apronMat);
  apronRing.rotation.x = -Math.PI / 2;
  apronRing.position.set(0, FLOOR_Y + 0.012, 0);
  hallGroup.add(apronRing);

  // Twin recessed metal floor grates flanking the pit lane
  [-4.4, 4.4].forEach((gx) => {
    const grate = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.02, 13.0), grateMat);
    grate.position.set(gx, FLOOR_Y + 0.008, -1.8);
    grate.receiveShadow = true;
    hallGroup.add(grate);
  });

  // Back/front/left/right bunker concrete walls (upper poured slab + lower painted dado + hazard stripe)
  const addBunkerWall = (
    w: number,
    px: number,
    pz: number,
    rotY: number,
  ) => {
    const wg = new THREE.Group();
    wg.position.set(px, FLOOR_Y, pz);
    wg.rotation.y = rotY;

    const dadoH = 1.95;
    const lower = new THREE.Mesh(new THREE.BoxGeometry(w, dadoH, 0.4), wallLowerMat);
    lower.position.set(0, dadoH * 0.5, -0.2);
    lower.receiveShadow = true;
    wg.add(lower);

    const upperH = HALL_H - dadoH;
    const upper = new THREE.Mesh(new THREE.BoxGeometry(w, upperH, 0.4), wallUpperMat);
    upper.position.set(0, dadoH + upperH * 0.5, -0.2);
    upper.receiveShadow = true;
    wg.add(upper);

    const band = new THREE.Mesh(new THREE.BoxGeometry(w, 0.24, 0.06), hazardMat);
    band.position.set(0, dadoH, 0.03);
    wg.add(band);

    const rail = new THREE.Mesh(new THREE.BoxGeometry(w, 0.14, 0.16), darkMetalMat);
    rail.position.set(0, 0.95, 0.08);
    wg.add(rail);

    const baseboard = new THREE.Mesh(new THREE.BoxGeometry(w, 0.22, 0.18), darkMetalMat);
    baseboard.position.set(0, 0.11, 0.09);
    wg.add(baseboard);

    hallGroup.add(wg);
  };

  addBunkerWall(HALL_W, 0, -HALF_D, 0);
  addBunkerWall(HALL_W, 0, HALF_D, Math.PI);
  addBunkerWall(HALL_D, -HALF_W, 0, Math.PI / 2);
  addBunkerWall(HALL_D, HALF_W, 0, -Math.PI / 2);

  // Structural reinforced concrete columns framing all 4 walls + wall bulkhead sconces
  const colGeo = new THREE.BoxGeometry(1.15, HALL_H, 0.95);
  const colBaseGeo = new THREE.BoxGeometry(1.42, 0.48, 1.2);
  const pillarPositions: Array<[number, number, number]> = [
    [-9.6, -HALF_D + 0.45, 0],
    [-4.2, -HALF_D + 0.45, 0],
    [4.2, -HALF_D + 0.45, 0],
    [9.6, -HALF_D + 0.45, 0],
    [-HALF_W + 0.45, -6.5, Math.PI / 2],
    [-HALF_W + 0.45, 2.5, Math.PI / 2],
    [HALF_W - 0.45, -6.5, -Math.PI / 2],
    [HALF_W - 0.45, 2.5, -Math.PI / 2],
  ];
  const wallLampAnchors: Array<{ group: THREE.Group; warm: boolean }> = [];
  pillarPositions.forEach(([px, pz, ry], idx) => {
    const col = new THREE.Mesh(colGeo, pillarMat);
    col.position.set(px, FLOOR_Y + HALL_H * 0.5, pz);
    col.rotation.y = ry;
    col.receiveShadow = true;
    hallGroup.add(col);

    const base = new THREE.Mesh(colBaseGeo, darkMetalMat);
    base.position.set(px, FLOOR_Y + 0.24, pz);
    base.rotation.y = ry;
    hallGroup.add(base);

    // Mount anchor for real Poly Haven `industrial_wall_lamp` flush on concrete column face (half-depth = 0.475)
    const warm = idx % 2 === 0;
    const sconceAnchor = buildWallLampAnchor(warm ? warmHaloMat : coolHaloMat);
    const nx = Math.sin(ry);
    const nz = Math.cos(ry);
    sconceAnchor.position.set(px + nx * 0.478, FLOOR_Y + 3.05, pz + nz * 0.478);
    sconceAnchor.rotation.y = ry;
    hallGroup.add(sconceAnchor);
    wallLampAnchors.push({ group: sconceAnchor, warm });
  });

  // Hero Armored Corrugated Blast Door centered on the rear wall (-Z)
  const blastGroup = new THREE.Group();
  blastGroup.position.set(0, FLOOR_Y, -HALF_D + 0.16);
  const doorSlab = new THREE.Mesh(new THREE.BoxGeometry(6.6, 5.1, 0.28), blastDoorMat);
  doorSlab.position.set(0, 2.55, 0);
  doorSlab.receiveShadow = true;
  blastGroup.add(doorSlab);

  const doorFrameTop = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.48, 0.52), hazardMat);
  doorFrameTop.position.set(0, 5.25, 0.12);
  blastGroup.add(doorFrameTop);

  [-3.45, 3.45].forEach((fx) => {
    const jamb = new THREE.Mesh(new THREE.BoxGeometry(0.36, 5.4, 0.5), steelBeamMat);
    jamb.position.set(fx, 2.7, 0.12);
    blastGroup.add(jamb);

    // Vertical glowing amber/cyan entry edge strip
    const led = new THREE.Mesh(new THREE.BoxGeometry(0.06, 4.4, 0.05), fx < 0 ? amberStripMat : cyanStripMat);
    led.position.set(fx * 0.94, 2.45, 0.32);
    blastGroup.add(led);
  });

  // Stencil Sector signage above the blast door
  const mainSignTex = trackTex(
    createStencilSignTexture('SECTOR 04 // PIT BUNKER', 'ARMORY & CHASSIS BAY · CLEARANCE ALPHA', '#f59e0b', maxAniso),
  );
  const mainSign = new THREE.Mesh(
    new THREE.PlaneGeometry(5.6, 1.35),
    new THREE.MeshBasicMaterial({ map: mainSignTex, transparent: true }),
  );
  mainSign.position.set(0, 6.28, 0.24);
  blastGroup.add(mainSign);

  // Side stencil signs flanking left (Armory) and right (Tuning)
  const armorySignTex = trackTex(
    createStencilSignTexture('ARMORY', 'CLICK CRATE · WEAPONS', '#f59e0b', maxAniso),
  );
  const armorySign = new THREE.Mesh(
    new THREE.PlaneGeometry(3.2, 0.8),
    new THREE.MeshBasicMaterial({ map: armorySignTex, transparent: true }),
  );
  armorySign.position.set(-6.05, 4.55, 0.08);
  blastGroup.add(armorySign);

  const tuningSignTex = trackTex(
    createStencilSignTexture('TUNING', 'GENERATOR & TOOL BAY', '#22d3ee', maxAniso),
  );
  const tuningSign = new THREE.Mesh(
    new THREE.PlaneGeometry(3.2, 0.8),
    new THREE.MeshBasicMaterial({ map: tuningSignTex, transparent: true }),
  );
  tuningSign.position.set(6.05, 4.55, 0.08);
  blastGroup.add(tuningSign);

  // Twin real Poly Haven `industrial_wall_lamp` mounts flush on the concrete wall flanking the blast door
  [-8.05, 8.05].forEach((sx) => {
    const warm = sx < 0;
    const wallLampAnchor = buildWallLampAnchor(warm ? warmHaloMat : coolHaloMat);
    // blastGroup sits at z = -HALF_D + 0.16; front concrete wall face is at -HALF_D => local z = -0.155
    wallLampAnchor.position.set(sx, 3.05, -0.155);
    blastGroup.add(wallLampAnchor);
    wallLampAnchors.push({ group: wallLampAnchor, warm });
  });

  hallGroup.add(blastGroup);

  // Ceiling slab + heavy steel I-beam trusses + ventilation ducts
  const ceiling = new THREE.Mesh(new THREE.PlaneGeometry(HALL_W + 2, HALL_D + 2), ceilingMat);
  ceiling.rotation.x = Math.PI / 2;
  ceiling.position.y = FLOOR_Y + HALL_H;
  hallGroup.add(ceiling);

  [-8.5, -2.8, 2.8, 8.5].forEach((tz) => {
    const beam = new THREE.Mesh(new THREE.BoxGeometry(HALL_W, 0.42, 0.36), steelBeamMat);
    beam.position.set(0, FLOOR_Y + HALL_H - 0.21, tz);
    hallGroup.add(beam);
  });

  // Heavy ventilation duct along the back ceiling ridge
  const duct = new THREE.Mesh(new THREE.BoxGeometry(HALL_W - 2, 0.62, 0.92), steelBeamMat);
  duct.position.set(0, FLOOR_Y + HALL_H - 0.85, -HALF_D + 1.8);
  hallGroup.add(duct);

  // Overhead NFS-style twin automotive lightbar strips directly above the turntable
  const lightFrame = new THREE.Group();
  lightFrame.position.set(0, FLOOR_Y + 6.05, 0);
  const frameOuter = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.14, 3.6), darkMetalMat);
  frameOuter.position.y = 0.08;
  lightFrame.add(frameOuter);

  // Real Poly Haven `mounted_fluorescent_lights` anchors under the overhead lightbar frame
  // and along the front/back ceiling steel I-beam trusses (replacing fake white BoxGeometry tubes)
  const lightbarFluorescentAnchors: THREE.Group[] = [];
  [-1.35, 1.35].forEach((lz) => {
    const anchor = new THREE.Group();
    anchor.position.set(0, 0.02, lz);
    lightFrame.add(anchor);
    lightbarFluorescentAnchors.push(anchor);
  });
  [-3.15, 3.15].forEach((lx) => {
    const endTube = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.055, 2.5), amberStripMat);
    endTube.position.set(lx, 0, 0);
    lightFrame.add(endTube);
  });
  [-2.6, 2.6].forEach((rx) => {
    [-1.4, 1.4].forEach((rz) => {
      const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 2.4, 6), darkMetalMat);
      rod.position.set(rx, 1.25, rz);
      lightFrame.add(rod);
    });
  });
  hallGroup.add(lightFrame);

  const trussFluorescentAnchors: THREE.Group[] = [];
  [-8.5, 8.5].forEach((tz) => {
    [-7.2, 7.2].forEach((tx) => {
      const anchor = new THREE.Group();
      anchor.position.set(tx, FLOOR_Y + HALL_H - 0.42, tz);
      hallGroup.add(anchor);
      trussFluorescentAnchors.push(anchor);
    });
  });

  // 6 real Poly Haven `caged_hanging_light` ceiling pendant mounts framing the car & work zones
  const pendantCoords: Array<[number, number, number, boolean]> = [
    [-5.4, 5.5, -5.6, true],
    [5.4, 5.5, -5.6, false],
    [-4.2, 5.8, -0.8, false],
    [4.2, 5.8, -0.8, true],
    [-6.6, 6.25, 3.6, false],
    [6.6, 6.25, 3.6, true],
  ];
  const pendantAnchors: Array<{ group: THREE.Group; warm: boolean }> = [];
  pendantCoords.forEach(([px, py, pz, warm]) => {
    const chainLen = Math.max(0.8, HALL_H - py);
    const anchor = buildCagedPendantAnchor(
      darkMetalMat,
      warm ? warmConeMat : coolConeMat,
      chainLen,
    );
    anchor.position.set(px, FLOOR_Y + py, pz);
    hallGroup.add(anchor);
    pendantAnchors.push({ group: anchor, warm });
  });

  // Heavy steel cable tray / power lines snaking along concrete floor from generator to turntable
  const cableCurves = [
    new THREE.CatmullRomCurve3([
      new THREE.Vector3(4.35, FLOOR_Y + 0.05, -5.55),
      new THREE.Vector3(3.95, FLOOR_Y + 0.05, -4.45),
      new THREE.Vector3(3.15, FLOOR_Y + 0.04, -3.55),
      new THREE.Vector3(2.45, FLOOR_Y + 0.04, -2.95),
    ]),
    new THREE.CatmullRomCurve3([
      new THREE.Vector3(4.65, FLOOR_Y + 0.05, -5.55),
      new THREE.Vector3(4.95, FLOOR_Y + 0.05, -4.85),
      new THREE.Vector3(5.65, FLOOR_Y + 0.05, -5.25),
    ]),
  ];
  cableCurves.forEach((curve, idx) => {
    const tube = new THREE.Mesh(
      new THREE.TubeGeometry(curve, 18, idx === 0 ? 0.052 : 0.036, 8, false),
      cableMat,
    );
    tube.receiveShadow = true;
    propsGroup.add(tube);
  });

  // Right service pad under generator + rolling cart + tool chest
  const servicePad = new THREE.Mesh(new THREE.BoxGeometry(5.8, 0.04, 3.6), plateMat);
  servicePad.position.set(5.4, FLOOR_Y + 0.02, -5.85);
  servicePad.receiveShadow = true;
  propsGroup.add(servicePad);

  const padTrim = new THREE.Mesh(new THREE.BoxGeometry(5.84, 0.025, 0.14), hazardMat);
  padTrim.position.set(5.4, FLOOR_Y + 0.032, -4.08);
  propsGroup.add(padTrim);

  // Left armory pad under military crates + tripod work light
  const armoryPad = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.04, 3.4), plateMat);
  armoryPad.position.set(-5.3, FLOOR_Y + 0.02, -5.95);
  armoryPad.receiveShadow = true;
  propsGroup.add(armoryPad);

  const armoryTrim = new THREE.Mesh(new THREE.BoxGeometry(5.24, 0.025, 0.14), hazardMat);
  armoryTrim.position.set(-5.3, FLOOR_Y + 0.032, -4.28);
  propsGroup.add(armoryTrim);

  // Real Poly Haven `flood_lights` standing double tripod lamps mount asynchronously below at both former tower positions.

  // Subtle steel workbench / plinth under the interactive red tool chest
  const chestStand = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.72, 0.78), darkMetalMat);
  chestStand.position.set(5.95, FLOOR_Y + 0.4, -6.55);
  chestStand.castShadow = true;
  chestStand.receiveShadow = true;
  propsGroup.add(chestStand);

  // Subtle timber/steel riser pallet under the interactive military crate so it reads heroically
  const cratePallet = new THREE.Mesh(new THREE.BoxGeometry(1.65, 0.14, 1.05), steelBeamMat);
  cratePallet.position.set(-4.75, FLOOR_Y + 0.11, -5.45);
  cratePallet.rotation.y = 0.34;
  cratePallet.receiveShadow = true;
  propsGroup.add(cratePallet);

  // ---- Interactive Hotspots (invisible fast raycast boxes + pulsing floor rings) ----
  const hotspots: GarageHotspot[] = [];

  const crateRingMat = new THREE.MeshBasicMaterial({
    color: 0xf59e0b,
    transparent: true,
    opacity: 0.48,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const crateRing = new THREE.Mesh(new THREE.RingGeometry(0.95, 1.12, 32), crateRingMat);
  crateRing.rotation.x = -Math.PI / 2;
  crateRing.position.set(-4.75, FLOOR_Y + 0.055, -5.45);
  propsGroup.add(crateRing);

  const crateHit = new THREE.Mesh(
    new THREE.BoxGeometry(1.85, 1.45, 1.35),
    new THREE.MeshBasicMaterial({ visible: false }),
  );
  crateHit.position.set(-4.75, FLOOR_Y + 0.76, -5.45);
  crateHit.rotation.y = 0.34;
  propsGroup.add(crateHit);

  hotspots.push({
    id: 'arsenal_crate',
    tab: 'arsenal',
    titleEn: 'ARMORY CRATE',
    titleUk: 'ЯЩИК ЗБРОЇ',
    hintEn: 'CLICK TO OPEN WEAPONS',
    hintUk: 'НАТИСНИ · ВИБІР ЗБРОЇ',
    hitMesh: crateHit,
    ringMat: crateRingMat,
    anchorLocal: new THREE.Vector3(-4.75, FLOOR_Y + 1.55, -5.45),
    anchorWorld: new THREE.Vector3(),
  });

  const chestRingMat = new THREE.MeshBasicMaterial({
    color: 0x22d3ee,
    transparent: true,
    opacity: 0.4,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const chestRing = new THREE.Mesh(new THREE.RingGeometry(0.88, 1.03, 32), chestRingMat);
  chestRing.rotation.x = -Math.PI / 2;
  chestRing.position.set(5.95, FLOOR_Y + 0.055, -6.55);
  propsGroup.add(chestRing);

  const chestHit = new THREE.Mesh(
    new THREE.BoxGeometry(1.65, 1.65, 1.15),
    new THREE.MeshBasicMaterial({ visible: false }),
  );
  chestHit.position.set(5.95, FLOOR_Y + 0.85, -6.55);
  propsGroup.add(chestHit);

  hotspots.push({
    id: 'tool_chest',
    tab: 'upgrades',
    titleEn: 'TOOL CHEST',
    titleUk: 'ІНСТРУМЕНТИ',
    hintEn: 'CLICK TO TUNE & UPGRADE',
    hintUk: 'НАТИСНИ · ТЮНІНГ АВТО',
    hitMesh: chestHit,
    ringMat: chestRingMat,
    anchorLocal: new THREE.Vector3(5.95, FLOOR_Y + 1.75, -6.55),
    anchorWorld: new THREE.Vector3(),
  });

  // Glowing weapon core revealed when the interactive military crate lid swings open!
  const weaponCore = buildCrateWeaponCore();
  weaponCore.position.set(-4.75, FLOOR_Y + 0.24, -5.45);
  weaponCore.rotation.y = 0.34;
  weaponCore.visible = false;
  propsGroup.add(weaponCore);

  // Subtle ambient bunker point lights (strictly 2 non-shadow lights for rock-solid 60+ FPS)
  if (!isSoftwareGl) {
    const armoryLight = new THREE.PointLight(0xffbe6b, 46.0, 24.0, 1.35);
    armoryLight.position.set(-5.6, FLOOR_Y + 4.35, -7.2);
    armoryLight.castShadow = false;
    hallGroup.add(armoryLight);

    const bayLight = new THREE.PointLight(0x9be0ff, 46.0, 24.0, 1.35);
    bayLight.position.set(5.6, FLOOR_Y + 4.35, -7.2);
    bayLight.castShadow = false;
    hallGroup.add(bayLight);
  }

  // ---- Async mount ALL real uploaded Poly Haven 3D assets ----
  let disposed = false;
  let interactiveLid: THREE.Object3D | null = null;
  let interactiveLatchLoop: THREE.Object3D | null = null;
  let lidBaseRotX = 0;
  let loopBaseRotX = 0;
  let lidAngle = 0;

  void Promise.all([
    loadChainlinkFenceBayTemplate(),
    loadPortableGeneratorTemplate(1.48),
    loadScannedBarrelTemplate('weathered', 1.18),
    loadScannedBarrelTemplate('explosive', 1.18),
    loadIndustrialStorageCartTemplate(1.36),
    loadMetalToolChestTemplate(0.64),
    loadOldMilitaryCrateTemplate('closed', 0.62),
    loadOldMilitaryCrateTemplate('open', 0.72),
    loadSecurityCameraTemplate('01', 0.44),
    loadSecurityCameraTemplate('02', 0.38),
    loadWornMetalRackTemplate(2.08),
    loadSprayPaintBottlesTemplate(0.25),
    loadSprayPaintBottles01Template(0.26),
    loadLubricantSprayTemplate(0.21),
    loadCagedHangingLightTemplate(2.15),
    loadIndustrialWallLampTemplate(0.82),
    loadMountedFluorescentLightTemplate('b', 6.2),
    loadMountedFluorescentLightTemplate('g', 3.6),
    loadPortableSearchlightTemplate(0.36),
    loadFloodLightsTemplate('double_a', 2.65),
    loadFloodLightsTemplate('double_b', 2.65),
    buildConcreteBarrierAAAAsync('painted', true),
    buildConcreteBarrierAAAAsync('damaged', false),
  ]).then(
    ([
      fenceTpl,
      genTpl,
      barrel03Tpl,
      barrel01Tpl,
      cartTpl,
      chestTpl,
      crateClosedTpl,
      crateOpenTpl,
      cam01Tpl,
      cam02Tpl,
      rackTpl,
      sprayTpl,
      spray01Tpl,
      lubeTpl,
      cagedLightTpl,
      wallLampTpl,
      fluorBarTpl,
      fluorTrussTpl,
      searchlightTpl,
      floodStandLeftTpl,
      floodStandRightTpl,
      barrierPainted,
      barrierDamaged,
    ]) => {
      if (disposed) {
        barrierPainted.traverse((o) => {
          const m = o as THREE.Mesh;
          if (m.isMesh) m.geometry?.dispose();
        });
        barrierDamaged.traverse((o) => {
          const m = o as THREE.Mesh;
          if (m.isMesh) m.geometry?.dispose();
        });
        return;
      }

      // Chainlink fence cages framing the left armory zone
      if (fenceTpl) {
        const fenceL = cloneSharedTemplate(fenceTpl);
        fenceL.scale.multiplyScalar(0.86);
        fenceL.position.set(-5.6, FLOOR_Y, -7.85);
        propsGroup.add(fenceL);

        const fenceR = cloneSharedTemplate(fenceTpl);
        fenceR.scale.multiplyScalar(0.86);
        fenceR.position.set(5.8, FLOOR_Y, -8.35);
        propsGroup.add(fenceR);
      }

      // Portable yellow generator humming right behind-right near the turntable
      if (genTpl) {
        const gen = cloneSharedTemplate(genTpl);
        gen.position.set(4.5, FLOOR_Y + 0.04, -5.85);
        gen.rotation.y = -0.45;
        propsGroup.add(gen);
      }

      // Rolling steel storage cart + real Poly Haven spray paint cans on its upper shelf
      if (cartTpl) {
        const cart = cloneSharedTemplate(cartTpl);
        cart.position.set(6.75, FLOOR_Y + 0.04, -4.95);
        cart.rotation.y = -0.62;
        propsGroup.add(cart);

        if (sprayTpl) {
          const cartSpraysA = cloneSharedTemplate(sprayTpl);
          cartSpraysA.position.set(6.55, FLOOR_Y + 0.96, -4.85);
          cartSpraysA.rotation.y = -0.45;
          propsGroup.add(cartSpraysA);
        }
        if (spray01Tpl) {
          const cartSprays01 = cloneSharedTemplate(spray01Tpl);
          cartSprays01.position.set(6.88, FLOOR_Y + 0.96, -5.06);
          cartSprays01.rotation.y = 1.1;
          propsGroup.add(cartSprays01);
        }
        if (lubeTpl) {
          const cartLube = cloneSharedTemplate(lubeTpl);
          cartLube.position.set(6.74, FLOOR_Y + 0.96, -4.74);
          cartLube.rotation.y = 0.55;
          propsGroup.add(cartLube);
        }
        if (searchlightTpl) {
          const cartSpot = cloneSharedTemplate(searchlightTpl);
          cartSpot.position.set(6.62, FLOOR_Y + 0.96, -5.12);
          cartSpot.rotation.y = -0.68;
          propsGroup.add(cartSpot);
        }
      }

      // Real Poly Haven 4-shelf worn metal racks framing the bunker armory & service bays
      if (rackTpl) {
        const rackR = cloneSharedTemplate(rackTpl);
        rackR.position.set(3.18, FLOOR_Y + 0.04, -6.92);
        rackR.rotation.y = -0.18;

        // Exact GLTF shelf plane heights scaled to 2.08 m (0.46 / 0.985 / 1.53 / 2.08 m)
        if (sprayTpl) {
          const sLow = cloneSharedTemplate(sprayTpl);
          sLow.position.set(-0.22, 0.46, 0.03);
          sLow.rotation.y = 0.4;
          rackR.add(sLow);

          const sMidA = cloneSharedTemplate(sprayTpl);
          sMidA.position.set(-0.2, 0.985, 0.02);
          sMidA.rotation.y = -0.25;
          rackR.add(sMidA);

          const sTop = cloneSharedTemplate(sprayTpl);
          sTop.position.set(0.12, 1.53, 0.02);
          sTop.rotation.y = 0.85;
          rackR.add(sTop);
        }
        if (spray01Tpl) {
          const sMid01 = cloneSharedTemplate(spray01Tpl);
          sMid01.position.set(0.2, 0.985, -0.02);
          sMid01.rotation.y = 2.05;
          rackR.add(sMid01);

          const sLow01 = cloneSharedTemplate(spray01Tpl);
          sLow01.position.set(0.18, 0.46, 0.04);
          sLow01.rotation.y = -0.5;
          rackR.add(sLow01);
        }
        if (lubeTpl) {
          const rLubeTop = cloneSharedTemplate(lubeTpl);
          rLubeTop.position.set(-0.18, 1.53, 0.05);
          rLubeTop.rotation.y = 0.35;
          rackR.add(rLubeTop);

          const rLubeMid = cloneSharedTemplate(lubeTpl);
          rLubeMid.position.set(0.0, 0.985, 0.08);
          rLubeMid.rotation.y = -0.7;
          rackR.add(rLubeMid);
        }

        propsGroup.add(rackR);

        const rackL = cloneSharedTemplate(rackTpl);
        rackL.position.set(-3.18, FLOOR_Y + 0.04, -6.92);
        rackL.rotation.y = 0.18;

        if (sprayTpl) {
          const sLeftMid = cloneSharedTemplate(sprayTpl);
          sLeftMid.position.set(0.16, 0.985, 0.02);
          sLeftMid.rotation.y = -0.6;
          rackL.add(sLeftMid);
        }
        if (spray01Tpl) {
          const sLeftTop = cloneSharedTemplate(spray01Tpl);
          sLeftTop.position.set(-0.16, 1.53, 0.02);
          sLeftTop.rotation.y = 0.42;
          rackL.add(sLeftTop);
        }
        if (lubeTpl) {
          const sLeftLow = cloneSharedTemplate(lubeTpl);
          sLeftLow.position.set(-0.08, 0.46, 0.05);
          sLeftLow.rotation.y = 0.95;
          rackL.add(sLeftLow);

          const sLeftMidLube = cloneSharedTemplate(lubeTpl);
          sLeftMidLube.position.set(-0.22, 0.985, 0.04);
          sLeftMidLube.rotation.y = -0.2;
          rackL.add(sLeftMidLube);
        }

        propsGroup.add(rackL);

        // Exact 180-degree diagonal clone of rackL/rackR across the turntable center (0, 0):
        // same x/z distance from center and walls (±3.18, +6.92), same ±0.18 angle flipped Math.PI,
        // scaled up to 6.2 m tall warehouse racks.
        const TALL_RACK_HEIGHT = 6.2;
        const tallRackScale = TALL_RACK_HEIGHT / 2.08;

        const rackTallL = cloneSharedTemplate(rackTpl);
        rackTallL.name = 'worn_metal_rack_tall_left';
        rackTallL.scale.setScalar(tallRackScale);
        rackTallL.position.set(-3.18, FLOOR_Y, 6.92);
        rackTallL.rotation.y = Math.PI - 0.18;
        hallGroup.add(rackTallL);

        const rackTallR = cloneSharedTemplate(rackTpl);
        rackTallR.name = 'worn_metal_rack_tall_right';
        rackTallR.scale.setScalar(tallRackScale);
        rackTallR.position.set(3.18, FLOOR_Y, 6.92);
        rackTallR.rotation.y = Math.PI + 0.18;
        hallGroup.add(rackTallR);
      }

      // Interactive red metal tool chest perched flush on the workbench stand + spray cans
      if (chestTpl) {
        const chest = cloneSharedTemplate(chestTpl);
        chest.position.set(5.95, FLOOR_Y + 0.76, -6.55);
        chest.rotation.y = -0.35;
        propsGroup.add(chest);
      }
      if (lubeTpl) {
        const benchLube = cloneSharedTemplate(lubeTpl);
        benchLube.position.set(5.42, FLOOR_Y + 0.76, -6.32);
        benchLube.rotation.y = 0.3;
        propsGroup.add(benchLube);
      }
      if (spray01Tpl) {
        const benchSprays = cloneSharedTemplate(spray01Tpl);
        benchSprays.position.set(6.48, FLOOR_Y + 0.76, -6.42);
        benchSprays.rotation.y = -0.8;
        propsGroup.add(benchSprays);
      }
      if (searchlightTpl) {
        const armorySpot = cloneSharedTemplate(searchlightTpl);
        armorySpot.position.set(-6.62, FLOOR_Y + 0.04, -5.65);
        armorySpot.rotation.y = 0.85;
        propsGroup.add(armorySpot);
      }

      // Interactive closed military crate with real GLTF hinged lid (swings open on hover!)
      if (crateClosedTpl) {
        const crate = cloneSharedTemplate(crateClosedTpl);
        crate.position.set(-4.75, FLOOR_Y + 0.18, -5.45);
        crate.rotation.y = 0.34;
        crate.traverse((obj) => {
          if (obj.name === 'old_military_crate_lid_a') {
            interactiveLid = obj;
            lidBaseRotX = obj.rotation.x;
          } else if (obj.name === 'old_military_crate_loop_a') {
            interactiveLatchLoop = obj;
            loopBaseRotX = obj.rotation.x;
          }
        });
        propsGroup.add(crate);
        weaponCore.visible = true;
      }

      // Open companion military crate right next to the interactive crate
      if (crateOpenTpl) {
        const cOpen = cloneSharedTemplate(crateOpenTpl);
        cOpen.position.set(-6.35, FLOOR_Y + 0.04, -6.35);
        cOpen.rotation.y = 0.58;
        propsGroup.add(cOpen);
      }

      // Steel barrels grouped organically near the concrete bunker columns
      if (barrel01Tpl) {
        const b1 = cloneSharedTemplate(barrel01Tpl);
        b1.position.set(-7.95, FLOOR_Y, -6.8);
        b1.rotation.y = 0.92;
        propsGroup.add(b1);

        const b2 = cloneSharedTemplate(barrel01Tpl);
        b2.position.set(8.65, FLOOR_Y, -6.65);
        b2.rotation.y = -0.4;
        propsGroup.add(b2);
      }
      if (barrel03Tpl) {
        const b3 = cloneSharedTemplate(barrel03Tpl);
        b3.position.set(-8.6, FLOOR_Y, -5.95);
        b3.rotation.y = -0.7;
        propsGroup.add(b3);

        const b4 = cloneSharedTemplate(barrel03Tpl);
        b4.position.set(7.95, FLOOR_Y, -7.25);
        b4.rotation.y = 1.2;
        propsGroup.add(b4);
      }

      // Security CCTV cameras mounted on concrete columns aiming toward the car turntable
      if (cam01Tpl) {
        const camL = cloneSharedTemplate(cam01Tpl);
        camL.position.set(-4.2, FLOOR_Y + 4.35, -HALF_D + 1.05);
        camL.rotation.set(0.32, 0.42, 0);
        hallGroup.add(camL);
      }
      if (cam02Tpl) {
        const camR = cloneSharedTemplate(cam02Tpl);
        camR.position.set(4.2, FLOOR_Y + 4.35, -HALF_D + 1.05);
        camR.rotation.set(0.32, -0.42, 0);
        hallGroup.add(camR);
      }

      // Real Poly Haven `caged_hanging_light` GLTF fixtures mounted on all 6 ceiling pendants
      if (cagedLightTpl) {
        const foundPendantMats: THREE.MeshStandardMaterial[] = [];
        cagedLightTpl.traverse((obj) => {
          const m = obj as THREE.Mesh;
          if (m.isMesh && m.material instanceof THREE.MeshStandardMaterial) {
            foundPendantMats.push(m.material);
          }
        });
        const baseLightMat = foundPendantMats[0] ?? null;
        const warmPendantMat = baseLightMat ? trackMat(baseLightMat.clone()) : null;
        const coolPendantMat = baseLightMat ? trackMat(baseLightMat.clone()) : null;
        if (warmPendantMat) {
          warmPendantMat.emissive.setHex(0xffd288);
          warmPendantMat.emissiveIntensity = 2.6;
        }
        if (coolPendantMat) {
          coolPendantMat.emissive.setHex(0xbef0ff);
          coolPendantMat.emissiveIntensity = 2.6;
        }

        pendantAnchors.forEach(({ group, warm }) => {
          const fixture = cloneSharedTemplate(cagedLightTpl);
          const targetMat = warm ? warmPendantMat : coolPendantMat;
          if (targetMat) {
            fixture.traverse((obj) => {
              const mesh = obj as THREE.Mesh;
              if (mesh.isMesh) mesh.material = targetMat;
            });
          }
          group.add(fixture);
        });
      }

      // Real Poly Haven `industrial_wall_lamp` GLTF bulkhead fixtures mounted flush on all columns & rear wall
      if (wallLampTpl) {
        const bodyMats: THREE.MeshStandardMaterial[] = [];
        const glassMats: THREE.MeshStandardMaterial[] = [];
        wallLampTpl.traverse((obj) => {
          const m = obj as THREE.Mesh;
          if (!m.isMesh) return;
          const mats = Array.isArray(m.material) ? m.material : [m.material];
          for (const mat of mats) {
            if (!(mat instanceof THREE.MeshStandardMaterial)) continue;
            if ((mat.name || '').toLowerCase().includes('glass')) {
              glassMats.push(mat);
            } else {
              bodyMats.push(mat);
            }
          }
        });

        const baseBodyMat = bodyMats[0] ?? null;
        const baseGlassMat = glassMats[0] ?? null;
        const warmBodyMat = baseBodyMat ? trackMat(baseBodyMat.clone()) : null;
        const coolBodyMat = baseBodyMat ? trackMat(baseBodyMat.clone()) : null;
        const warmGlassMat = baseGlassMat ? trackMat(baseGlassMat.clone()) : null;
        const coolGlassMat = baseGlassMat ? trackMat(baseGlassMat.clone()) : null;

        if (warmBodyMat) {
          warmBodyMat.emissive.setHex(0xffc870);
          warmBodyMat.emissiveIntensity = 3.8;
        }
        if (coolBodyMat) {
          coolBodyMat.emissive.setHex(0x7ce6ff);
          coolBodyMat.emissiveIntensity = 3.8;
        }
        if (warmGlassMat) {
          warmGlassMat.color.setHex(0xfff0d4);
          warmGlassMat.emissive.setHex(0xffb85c);
          warmGlassMat.emissiveIntensity = 0.45;
        }
        if (coolGlassMat) {
          coolGlassMat.color.setHex(0xd6f6ff);
          coolGlassMat.emissive.setHex(0x45dfff);
          coolGlassMat.emissiveIntensity = 0.48;
        }

        wallLampAnchors.forEach(({ group, warm }) => {
          const lamp = cloneSharedTemplate(wallLampTpl);
          const bodyMat = warm ? warmBodyMat : coolBodyMat;
          const glassMat = warm ? warmGlassMat : coolGlassMat;
          if (bodyMat && glassMat) {
            lamp.traverse((obj) => {
              const mesh = obj as THREE.Mesh;
              if (!mesh.isMesh) return;
              const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
              const swapped = mats.map((mat) =>
                (mat.name || '').toLowerCase().includes('glass') ? glassMat : bodyMat,
              );
              mesh.material = Array.isArray(mesh.material) ? swapped : swapped[0];
            });
          }
          group.add(lamp);
        });
      }

      // Real Poly Haven `flood_lights` standing double tripod lamps scaled to 2.65 m
      // (realistic industrial mast proportion vs 1.18 m barrels, 1.48 m generator & race cars)
      if (floodStandLeftTpl) {
        const floodL = cloneSharedTemplate(floodStandLeftTpl);
        floodL.position.set(-7.35, FLOOR_Y + 0.04, -5.05);
        floodL.rotation.y = 0.92;
        attachFloodlightBeam(floodL, trackMat, {
          headY: 2.33,
          headZ: 0.16,
          colorHex: 0xffd28a,
          coneTex: lightConeTex,
          haloTex,
          beamLength: 5.4,
          beamWidth: 2.9,
        });
        propsGroup.add(floodL);

        // Exact 180° diagonal mirror on the opposite +Z side (anchored in hallGroup)
        const floodFrontL = cloneSharedTemplate(floodStandLeftTpl);
        floodFrontL.position.set(7.35, FLOOR_Y, 5.05);
        floodFrontL.rotation.y = 0.92 - Math.PI;
        attachFloodlightBeam(floodFrontL, trackMat, {
          headY: 2.33,
          headZ: 0.16,
          colorHex: 0xffd28a,
          coneTex: lightConeTex,
          haloTex,
          beamLength: 5.4,
          beamWidth: 2.9,
        });
        hallGroup.add(floodFrontL);
      }
      if (floodStandRightTpl) {
        const floodR = cloneSharedTemplate(floodStandRightTpl);
        floodR.position.set(7.55, FLOOR_Y + 0.04, -5.0);
        floodR.rotation.y = -0.96;
        attachFloodlightBeam(floodR, trackMat, {
          headY: 2.4,
          headZ: 0.16,
          colorHex: 0x9ce8ff,
          coneTex: lightConeTex,
          haloTex,
          beamLength: 5.6,
          beamWidth: 3.0,
        });
        propsGroup.add(floodR);

        // Exact 180° diagonal mirror on the opposite +Z side (anchored in hallGroup)
        const floodFrontR = cloneSharedTemplate(floodStandRightTpl);
        floodFrontR.position.set(-7.55, FLOOR_Y, 5.0);
        floodFrontR.rotation.y = -0.96 + Math.PI;
        attachFloodlightBeam(floodFrontR, trackMat, {
          headY: 2.4,
          headZ: 0.16,
          colorHex: 0x9ce8ff,
          coneTex: lightConeTex,
          haloTex,
          beamLength: 5.6,
          beamWidth: 3.0,
        });
        hallGroup.add(floodFrontR);
      }

      // Real Poly Haven `mounted_fluorescent_lights` on overhead lightbar & ceiling steel trusses
      if (fluorBarTpl) {
        lightbarFluorescentAnchors.forEach((anchor) => {
          anchor.add(cloneSharedTemplate(fluorBarTpl));
        });
      }
      if (fluorTrussTpl) {
        trussFluorescentAnchors.forEach((anchor) => {
          anchor.add(cloneSharedTemplate(fluorTrussTpl));
        });
      }

      // Both scanned concrete road barrier variants flanking the bunker blast door ramp
      barrierPainted.position.set(-5.35, FLOOR_Y, -HALF_D + 1.45);
      barrierPainted.scale.setScalar(0.88);
      barrierPainted.rotation.y = 0.14;
      hallGroup.add(barrierPainted);

      barrierDamaged.position.set(5.35, FLOOR_Y, -HALF_D + 1.45);
      barrierDamaged.scale.setScalar(0.88);
      barrierDamaged.rotation.y = -0.14;
      hallGroup.add(barrierDamaged);
    },
  );

  // ---- Dynamic scaling for giant ships/helicopters vs cars ----
  const updateScale = (tScale: number, orbitZoom: number): number => {
    const hallScale = Math.max(1.0, tScale * 0.78, (orbitZoom + 4.2) / 13.0);
    hallGroup.scale.setScalar(hallScale);
    // Shift props back smoothly only if a huge aircraft/dropship needs extra turntable clearance
    const propPush = Math.max(0, (tScale - 1.0) * 3.8);
    propsGroup.position.set(0, 0, -propPush);
    root.updateMatrixWorld(true);
    // Return max safe camera orbit radius strictly inside all 4 bunker concrete walls
    return Math.min(HALF_W, HALF_D) * hallScale - 1.65;
  };

  const update = (dt: number, elapsed: number, hoveredId: string | null) => {
    const crateHovered = hoveredId === 'arsenal_crate';
    const chestHovered = hoveredId === 'tool_chest';

    // Smoothly swing the real GLTF military crate lid open on hover!
    const targetLid = crateHovered ? -1.12 : 0.0;
    lidAngle = THREE.MathUtils.damp(lidAngle, targetLid, 7.5, dt);
    if (interactiveLid) {
      interactiveLid.rotation.x = lidBaseRotX + lidAngle;
    }
    if (interactiveLatchLoop) {
      interactiveLatchLoop.rotation.x = loopBaseRotX + Math.abs(lidAngle) * 0.45;
    }
    weaponCore.position.y = FLOOR_Y + 0.24 + Math.max(0, -lidAngle) * 0.22;
    weaponCore.rotation.y = 0.34 + (crateHovered ? Math.sin(elapsed * 2.1) * 0.14 : 0);

    // Subtle breathing glow rings on interactive floor hotspots
    const pulse = 0.5 + 0.5 * Math.sin(elapsed * 3.4);
    crateRingMat.opacity = crateHovered ? 0.92 : 0.34 + pulse * 0.2;
    crateRingMat.color.setHex(crateHovered ? 0x00f0ff : 0xf59e0b);
    chestRingMat.opacity = chestHovered ? 0.92 : 0.28 + pulse * 0.16;
    chestRingMat.color.setHex(chestHovered ? 0xffb347 : 0x22d3ee);

    // Update cached world-space label anchor points
    hotspots.forEach((h) => {
      h.anchorWorld.copy(h.anchorLocal).add(propsGroup.position);
      h.anchorWorld.applyAxisAngle(THREE.Object3D.DEFAULT_UP, root.rotation.y);
    });
  };

  const dispose = () => {
    disposed = true;
    ownedTextures.forEach((t) => t.dispose());
    ownedMaterials.forEach((m) => m.dispose());
  };

  return {
    root,
    hotspots,
    updateScale,
    update,
    dispose,
  };
}
