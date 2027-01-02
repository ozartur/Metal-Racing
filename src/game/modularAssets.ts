import * as THREE from 'three';
import { loadCachedPbrTextureClone, loadGlbSceneOnce } from './glbLoader';

/**
 * Reusable modular 3D asset & "puzzle piece" template library for Poly Haven CC0 GLTF assets:
 * - `modular_chainlink_fence` (2-bay fence with 3 posts, gate assembly, single panel)
 * - `portable_generator` (4-node yellow steel-frame generator unit)
 * - `Barrel_01` (explosive red hazard steel drum)
 * - `barrel_03` (weathered steel drum)
 * - `modular_fort` (22 medieval mossy stone fortress pieces + gatehouse prefab, ready for future maps)
 * - `industrial_storage_cart` (wheeled steel utility cart)
 * - `metal_tool_chest` (open-lid red steel toolbox assembly)
 * - `old_military_crate` (closed / open / pair military wooden-steel crates)
 * - `security_camera_01` / `security_camera_02` (CCTV cameras + mounted pole prefab)
 * - `worn_metal_rack` (4-shelf weathered steel workshop rack)
 * - `spray_paint_bottles_02` (pair of intact + dented aerosol spray paint cans)
 * - `caged_hanging_light` (industrial caged ceiling pendant fixture with emissive tube)
 * - `industrial_wall_lamp` (armored caged wall bulkhead lamp with emissive filament & glass dome)
 *
 * Every template is loaded once, normalized to bottom-center pivot (`min.y = 0`),
 * capped to 1024px textures for 60+ FPS, and tagged with `sharedGeometry` / `sharedMaterial`
 * so track and showroom teardowns never dispose cached GPU buffers.
 */

export type ModularFortPieceId =
  | 'gatehouse_prefab'
  | 'tower_round'
  | 'gate_arch'
  | 'wall_thick_straight'
  | 'wall_thick_straight_02'
  | 'wall_thick_corner'
  | 'wall_thin_straight'
  | 'wall_thin_corner'
  | 'wall_stairs'
  | 'wall_walkway'
  | 'wall_transition'
  | 'full_kit';

const FORT_NODE_BY_PIECE: Record<
  Exclude<ModularFortPieceId, 'gatehouse_prefab' | 'full_kit'>,
  string
> = {
  tower_round: 'modular_fort_01_tower_round',
  gate_arch: 'modular_fort_01_wall_thin_gate_01',
  wall_thick_straight: 'modular_fort_01_wall_thick_straight_01',
  wall_thick_straight_02: 'modular_fort_01_wall_thick_straight_02',
  wall_thick_corner: 'modular_fort_01_wall_thick_corner_01',
  wall_thin_straight: 'modular_fort_01_wall_thin_straight_01',
  wall_thin_corner: 'modular_fort_01_wall_thin_corner_01',
  wall_stairs: 'modular_fort_01_wall_stairs_straight_01',
  wall_walkway: 'modular_fort_01_wall_walkway_straight_01',
  wall_transition: 'modular_fort_01_wall_thick_thin_transition_01',
};

const FENCE_URL = '/3d/modular_chainlink_fence/modular_chainlink_fence_2k.gltf';
const GENERATOR_URL = '/3d/portable_generator/portable_generator_2k.gltf';
const BARREL_01_URL = '/3d/Barrel_01/Barrel_01_2k.gltf';
const BARREL_03_URL = '/3d/barrel_03/barrel_03_2k.gltf';
const FORT_URL = '/3d/modular_fort/modular_fort_01_2k.gltf';
const STORAGE_CART_URL = '/3d/industrial_storage_cart/industrial_storage_cart_2k.gltf';
const TOOL_CHEST_URL = '/3d/metal_tool_chest/metal_tool_chest_2k.gltf';
const MILITARY_CRATE_URL = '/3d/old_military_crate/old_military_crate_2k.gltf';
const SECURITY_CAM_01_URL = '/3d/security_camera_01/security_camera_01_2k.gltf';
const SECURITY_CAM_02_URL = '/3d/security_camera_02/security_camera_02_2k.gltf';
const WORN_METAL_RACK_URL = '/3d/worn_metal_rack/worn_metal_rack_2k.gltf';
const SPRAY_PAINT_02_URL = '/3d/spray_paint_bottles_02/spray_paint_bottles_02_2k.gltf';
const CAGED_HANGING_LIGHT_URL = '/3d/caged_hanging_light/caged_hanging_light_2k.gltf';
const INDUSTRIAL_WALL_LAMP_URL = '/3d/industrial_wall_lamp/industrial_wall_lamp_2k.gltf';
const FLOOD_LIGHTS_URL = '/3d/flood_lights/flood_lights_2k.gltf';
const FLUORESCENT_LIGHTS_URL = '/3d/mounted_fluorescent_lights/mounted_fluorescent_lights_2k.gltf';
const PORTABLE_SEARCHLIGHT_URL = '/3d/portable_searchlight/portable_searchlight_2k.gltf';
const LUBRICANT_SPRAY_URL = '/3d/lubricant_spray_2k/lubricant_spray_2k.gltf';
const SPRAY_PAINT_01_URL = '/3d/spray_paint_bottles/spray_paint_bottles_2k.gltf';
const OLD_TYRE_URL = '/3d/old_tyre/old_tyre_2k.gltf';
const WHEEL_RIM_01_URL = '/3d/rusted_wheel_rim/rusted_wheel_rim_01_2k.gltf';
const WHEEL_RIM_02_URL = '/3d/rusted_wheel_rim_02/rusted_wheel_rim_02_2k.gltf';
const RATCHET_WRENCH_URL = '/3d/ratchet_wrench/ratchet_wrench_2k.gltf';

export type MilitaryCrateVariant = 'closed' | 'open' | 'pair';
export type SecurityCameraVariant = '01' | '02';
export type FloodLightStandVariant = 'double_a' | 'double_b' | 'double_c' | 'single';
export type FloodLightLampMode = 'both' | 'left' | 'right';
export type FluorescentLightVariant = 'b' | 'g';
export type WheelRimVariant = '01' | '02';
export type RatchetWrenchFinish = 'original' | 'rusted';
export type WheelRimFinish =
  | 'rusted'
  | 'brushed_steel'
  | 'gunmetal'
  | 'bronze'
  | 'titanium'
  | 'chrome'
  | 'weathered_iron';

export interface FloodLightHeadInfo {
  side: 'left' | 'right' | 'center';
  /** Exact 3D center of the bulb glass lens in the returned group's local coordinates */
  center: THREE.Vector3;
  /** Unit forward direction the lens points in the returned group's local coordinates */
  forward: THREE.Vector3;
  lit: boolean;
}

/**
 * Enforces the studio pairing rule for two adjacent double-head tripod floodlights:
 * - NEVER allow two `'left'` or two `'right'` fixtures side-by-side.
 * - On `'track'` / checkpoint contexts, completely unlit floodlight fixtures are strictly prohibited
 *   (every paired unit stays lit via `'both'`, `'left'`, or `'right'`, never dark/off).
 * - On `'garage'` / Zen contexts, asymmetric single-head `'left'`/`'right'` pairings are allowed.
 */
export function resolveFloodlightPairModes(
  desiredA: FloodLightLampMode,
  desiredB: FloodLightLampMode,
  context: 'garage' | 'track' = 'garage',
): [FloodLightLampMode, FloodLightLampMode] {
  const safeA: FloodLightLampMode =
    desiredA === 'left' || desiredA === 'right' || desiredA === 'both' ? desiredA : 'both';
  const safeB: FloodLightLampMode =
    desiredB === 'left' || desiredB === 'right' || desiredB === 'both' ? desiredB : 'both';
  if (safeA === 'left' && safeB === 'left') {
    return context === 'track' ? ['both', 'right'] : ['left', 'right'];
  }
  if (safeA === 'right' && safeB === 'right') {
    return context === 'track' ? ['left', 'both'] : ['left', 'right'];
  }
  return [safeA, safeB];
}

let fenceBayPromise: Promise<THREE.Group | null> | null = null;
let fenceGatePromise: Promise<THREE.Group | null> | null = null;
let fencePanelPromise: Promise<THREE.Group | null> | null = null;
const generatorPromises = new Map<number, Promise<THREE.Group | null>>();
const barrelPromises = new Map<string, Promise<THREE.Group | null>>();
let fortRawPromise: Promise<THREE.Group | null> | null = null;
const fortPiecePromises = new Map<ModularFortPieceId, Promise<THREE.Group | null>>();
const storageCartPromises = new Map<number, Promise<THREE.Group | null>>();
const toolChestPromises = new Map<number, Promise<THREE.Group | null>>();
let crateRawPromise: Promise<THREE.Group | null> | null = null;
const cratePromises = new Map<string, Promise<THREE.Group | null>>();
const securityCamPromises = new Map<string, Promise<THREE.Group | null>>();
const securityPolePromises = new Map<string, Promise<THREE.Group | null>>();
const wornMetalRackPromises = new Map<number, Promise<THREE.Group | null>>();
const sprayPaintPromises = new Map<number, Promise<THREE.Group | null>>();
const cagedHangingLightPromises = new Map<number, Promise<THREE.Group | null>>();
const industrialWallLampPromises = new Map<number, Promise<THREE.Group | null>>();
const floodLightsPromises = new Map<string, Promise<THREE.Group | null>>();
const fluorescentLightPromises = new Map<string, Promise<THREE.Group | null>>();
const portableSearchlightPromises = new Map<number, Promise<THREE.Group | null>>();
const lubricantSprayPromises = new Map<number, Promise<THREE.Group | null>>();
const sprayPaint01Promises = new Map<number, Promise<THREE.Group | null>>();
const oldTyrePromises = new Map<string, Promise<THREE.Group | null>>();
const wheelRimPromises = new Map<string, Promise<THREE.Group | null>>();
const mountedWheelPromises = new Map<string, Promise<THREE.Group | null>>();
const ratchetWrenchPromises = new Map<string, Promise<THREE.Group | null>>();

let sharedPoleMat: THREE.MeshStandardMaterial | null = null;
let sharedRecLedMat: THREE.MeshBasicMaterial | null = null;
let sharedPoleGeo: THREE.CylinderGeometry | null = null;
let sharedPoleBaseGeo: THREE.CylinderGeometry | null = null;
let sharedBracketGeo: THREE.BoxGeometry | null = null;
let sharedRecLedGeo: THREE.SphereGeometry | null = null;

function getSharedPoleResources() {
  if (!sharedPoleMat) {
    sharedPoleMat = new THREE.MeshStandardMaterial({
      color: 0x222c3c,
      metalness: 0.78,
      roughness: 0.38,
    });
    sharedPoleMat.userData.sharedMaterial = true;
  }
  if (!sharedRecLedMat) {
    sharedRecLedMat = new THREE.MeshBasicMaterial({ color: 0xff2b2b });
    sharedRecLedMat.userData.sharedMaterial = true;
  }
  if (!sharedPoleGeo) {
    sharedPoleGeo = new THREE.CylinderGeometry(0.055, 0.085, 1, 10);
    sharedPoleGeo.userData.sharedGeometry = true;
  }
  if (!sharedPoleBaseGeo) {
    sharedPoleBaseGeo = new THREE.CylinderGeometry(0.24, 0.3, 0.14, 12);
    sharedPoleBaseGeo.userData.sharedGeometry = true;
  }
  if (!sharedBracketGeo) {
    sharedBracketGeo = new THREE.BoxGeometry(0.08, 0.08, 0.42);
    sharedBracketGeo.userData.sharedGeometry = true;
  }
  if (!sharedRecLedGeo) {
    sharedRecLedGeo = new THREE.SphereGeometry(0.022, 8, 8);
    sharedRecLedGeo.userData.sharedGeometry = true;
  }
  return {
    poleMat: sharedPoleMat,
    ledMat: sharedRecLedMat,
    poleGeo: sharedPoleGeo,
    baseGeo: sharedPoleBaseGeo,
    bracketGeo: sharedBracketGeo,
    ledGeo: sharedRecLedGeo,
  };
}

function tagSharedMeshes(
  root: THREE.Object3D,
  options?: { castShadow?: boolean; receiveShadow?: boolean; alphaCutoutWire?: boolean },
): void {
  const castShadow = options?.castShadow ?? true;
  const receiveShadow = options?.receiveShadow ?? true;
  const alphaCutoutWire = options?.alphaCutoutWire ?? false;

  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh) return;
    mesh.castShadow = castShadow;
    mesh.receiveShadow = receiveShadow;
    mesh.userData.sharedGeometry = true;
    mesh.userData.sharedMaterial = true;

    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const mat of mats) {
      if (!mat || !mat.name) continue;
      const lower = mat.name.toLowerCase();
      if (alphaCutoutWire && lower.includes('wire')) {
        const sm = mat as THREE.MeshStandardMaterial;
        // Crisp alpha-cutout wire mesh (eliminates alpha sorting glitches & overdraw at 60+ FPS)
        sm.alphaTest = 0.42;
        sm.transparent = false;
        sm.depthWrite = true;
        sm.side = THREE.DoubleSide;
        sm.needsUpdate = true;
      } else if (lower.includes('glass')) {
        const gm = mat as THREE.MeshStandardMaterial;
        // Glossy dark optical lens finish for CCTV camera glass (zero extra render pass)
        gm.color.setHex(0x0b1524);
        gm.metalness = 0.92;
        gm.roughness = 0.08;
        gm.envMapIntensity = 1.4;
        gm.transparent = false;
        gm.needsUpdate = true;
      }
    }
  });
}

function normalizeToOrigin(
  src: THREE.Object3D,
  options?: {
    targetHeight?: number;
    castShadow?: boolean;
    receiveShadow?: boolean;
    alphaCutoutWire?: boolean;
    resetTransform?: boolean;
    groupName?: string;
  },
): { group: THREE.Group; size: THREE.Vector3 } {
  const clone = src.clone(true);
  if (options?.resetTransform !== false) {
    clone.position.set(0, 0, 0);
    clone.rotation.set(0, 0, 0);
    clone.scale.set(1, 1, 1);
  }
  clone.updateMatrixWorld(true);

  const box = new THREE.Box3().setFromObject(clone);
  const size = new THREE.Vector3();
  const center = new THREE.Vector3();
  box.getSize(size);
  box.getCenter(center);

  const scale =
    options?.targetHeight && size.y > 0.01 ? options.targetHeight / size.y : 1;
  clone.scale.multiplyScalar(scale);
  clone.position.x -= center.x * scale;
  clone.position.y -= box.min.y * scale;
  clone.position.z -= center.z * scale;

  tagSharedMeshes(clone, {
    castShadow: options?.castShadow ?? true,
    receiveShadow: options?.receiveShadow ?? true,
    alphaCutoutWire: options?.alphaCutoutWire ?? false,
  });

  const wrapper = new THREE.Group();
  if (options?.groupName) wrapper.name = options.groupName;
  wrapper.add(clone);
  size.multiplyScalar(scale);
  return { group: wrapper, size };
}

export function cloneSharedTemplate(tpl: THREE.Group): THREE.Group {
  const clone = tpl.clone(true);
  clone.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh) return;
    mesh.userData.sharedGeometry = true;
    mesh.userData.sharedMaterial = true;
  });
  return clone;
}

/**
 * Loads a clean 2-bay chainlink fence with 3 posts and alphaTest wire cutout.
 */
export function loadChainlinkFenceBayTemplate(): Promise<THREE.Group | null> {
  if (!fenceBayPromise) {
    fenceBayPromise = loadGlbSceneOnce(FENCE_URL, { maxTextureSize: 1024 }).then((raw) => {
      if (!raw) return null;
      let doublePanelSrc: THREE.Object3D | null = null;
      let postSrc: THREE.Object3D | null = null;
      raw.traverse((obj) => {
        if (obj.name === 'modular_chainlink_fence_double') doublePanelSrc = obj;
        else if (obj.name === 'modular_chainlink_fence_post') postSrc = obj;
      });
      if (!doublePanelSrc) return null;

      const panelInfo = normalizeToOrigin(doublePanelSrc, {
        castShadow: false,
        receiveShadow: true,
        alphaCutoutWire: true,
      });
      const panelW = Math.max(1.5, panelInfo.size.x);
      const bay = new THREE.Group();
      bay.name = 'chainlink_fence_2bay';

      [-panelW * 0.5, panelW * 0.5].forEach((px) => {
        const p = cloneSharedTemplate(panelInfo.group);
        p.position.set(px, 0, 0);
        bay.add(p);
      });

      if (postSrc) {
        const postInfo = normalizeToOrigin(postSrc, {
          castShadow: false,
          receiveShadow: true,
          alphaCutoutWire: true,
        });
        [-panelW, 0, panelW].forEach((px) => {
          const post = cloneSharedTemplate(postInfo.group);
          post.position.set(px, 0, 0);
          bay.add(post);
        });
      }

      // Subtle ~1.18x boost so perimeter fencing reads cleanly beside wide race cars
      bay.scale.setScalar(1.18);
      return bay;
    });
  }
  return fenceBayPromise;
}

/**
 * Loads the assembled chainlink door frame + swinging gate + latch preserving exact GLTF offsets.
 */
export function loadChainlinkFenceGateTemplate(): Promise<THREE.Group | null> {
  if (!fenceGatePromise) {
    fenceGatePromise = loadGlbSceneOnce(FENCE_URL, { maxTextureSize: 1024 }).then((raw) => {
      if (!raw) return null;
      const wanted = new Set([
        'modular_chainlink_fence_door_frame',
        'modular_chainlink_fence_door_gate',
        'modular_chainlink_fence_door_latch',
      ]);
      const assembly = new THREE.Group();
      raw.traverse((obj) => {
        if (wanted.has(obj.name)) {
          assembly.add(obj.clone(true));
        }
      });
      if (assembly.children.length === 0) return null;
      return normalizeToOrigin(assembly, {
        castShadow: true,
        receiveShadow: true,
        alphaCutoutWire: true,
        resetTransform: false,
        groupName: 'chainlink_fence_gate_assembly',
      }).group;
    });
  }
  return fenceGatePromise;
}

/**
 * Loads a single chainlink fence panel framed by two end posts.
 */
export function loadChainlinkFencePanelTemplate(): Promise<THREE.Group | null> {
  if (!fencePanelPromise) {
    fencePanelPromise = loadGlbSceneOnce(FENCE_URL, { maxTextureSize: 1024 }).then((raw) => {
      if (!raw) return null;
      let panelSrc: THREE.Object3D | null = null;
      let postSrc: THREE.Object3D | null = null;
      raw.traverse((obj) => {
        if (obj.name === 'modular_chainlink_fence') panelSrc = obj;
        else if (obj.name === 'modular_chainlink_fence_post') postSrc = obj;
      });
      if (!panelSrc) return null;

      const panelInfo = normalizeToOrigin(panelSrc, {
        castShadow: true,
        receiveShadow: true,
        alphaCutoutWire: true,
      });
      const out = new THREE.Group();
      out.name = 'chainlink_fence_single_panel';
      out.add(cloneSharedTemplate(panelInfo.group));
      if (postSrc) {
        const postInfo = normalizeToOrigin(postSrc, {
          castShadow: true,
          receiveShadow: true,
          alphaCutoutWire: true,
        });
        [-panelInfo.size.x * 0.5, panelInfo.size.x * 0.5].forEach((px) => {
          const post = cloneSharedTemplate(postInfo.group);
          post.position.set(px, 0, 0);
          out.add(post);
        });
      }
      return out;
    });
  }
  return fencePanelPromise;
}

/**
 * Loads the complete 4-node portable generator normalized to `targetHeight` (default 1.45 m).
 */
export function loadPortableGeneratorTemplate(targetHeight = 1.45): Promise<THREE.Group | null> {
  const key = Math.round(targetHeight * 100);
  const existing = generatorPromises.get(key);
  if (existing) return existing;

  const p = loadGlbSceneOnce(GENERATOR_URL, { maxTextureSize: 1024 }).then((raw) => {
    if (!raw) return null;
    return normalizeToOrigin(raw, {
      targetHeight,
      castShadow: true,
      receiveShadow: true,
      resetTransform: false,
      groupName: 'portable_generator_unit',
    }).group;
  });
  generatorPromises.set(key, p);
  return p;
}

/**
 * Loads either scanned steel barrel (`Barrel_01` explosive red or `barrel_03` weathered metal).
 */
export function loadScannedBarrelTemplate(
  kind: 'explosive' | 'weathered',
  targetHeight = 1.485,
): Promise<THREE.Group | null> {
  const key = `${kind}_${Math.round(targetHeight * 1000)}`;
  const existing = barrelPromises.get(key);
  if (existing) return existing;

  const url = kind === 'explosive' ? BARREL_01_URL : BARREL_03_URL;
  const p = loadGlbSceneOnce(url, { maxTextureSize: 1024 }).then((raw) => {
    if (!raw) return null;
    return normalizeToOrigin(raw, {
      targetHeight,
      castShadow: true,
      receiveShadow: true,
      resetTransform: false,
      groupName: kind === 'explosive' ? 'barrel_01_explosive' : 'barrel_03_weathered',
    }).group;
  });
  barrelPromises.set(key, p);
  return p;
}

function getModularFortRaw(): Promise<THREE.Group | null> {
  if (!fortRawPromise) {
    fortRawPromise = loadGlbSceneOnce(FORT_URL, { maxTextureSize: 1024 });
  }
  return fortRawPromise;
}

/**
 * Loads any reusable `modular_fort` puzzle piece (or the composite gatehouse prefab / full kit)
 * normalized to ground (`min.y = 0`) and ready to drop into a future map.
 */
export function loadModularFortPiece(pieceId: ModularFortPieceId): Promise<THREE.Group | null> {
  const existing = fortPiecePromises.get(pieceId);
  if (existing) return existing;

  const p = getModularFortRaw().then((raw) => {
    if (!raw) return null;

    if (pieceId === 'full_kit') {
      return normalizeToOrigin(raw, {
        castShadow: true,
        receiveShadow: true,
        resetTransform: false,
        groupName: 'modular_fort_full_kit',
      }).group;
    }

    const findNode = (name: string): THREE.Object3D | null => {
      let found: THREE.Object3D | null = null;
      raw.traverse((obj) => {
        if (!found && obj.name === name) found = obj;
      });
      return found;
    };

    if (pieceId === 'gatehouse_prefab') {
      const gateSrc = findNode('modular_fort_01_wall_thin_gate_01');
      const wall1Src = findNode('modular_fort_01_wall_thin_straight_01');
      const wall2Src = findNode('modular_fort_01_wall_thin_straight_02');
      const towerSrc = findNode('modular_fort_01_tower_round');
      if (!gateSrc || !wall1Src || !towerSrc) return null;

      const gate = normalizeToOrigin(gateSrc);
      const wallL = normalizeToOrigin(wall1Src);
      const wallR = normalizeToOrigin(wall2Src ?? wall1Src);
      const tower = normalizeToOrigin(towerSrc);

      const assembly = new THREE.Group();
      assembly.name = 'modular_fort_gatehouse_prefab';

      // Exact Z-axis wall span snapping from GLTF accessor bounds (gate Z=7.41, wall Z=14.82, tower r=7.92)
      const gateHalfZ = gate.size.z * 0.5;
      const wallHalfZ = wallL.size.z * 0.5;
      const wallCenterZ = gateHalfZ + wallHalfZ;
      const towerCenterZ = gateHalfZ + wallL.size.z + tower.size.z * 0.37;

      const gateInstance = cloneSharedTemplate(gate.group);
      assembly.add(gateInstance);

      const leftWall = cloneSharedTemplate(wallL.group);
      leftWall.position.set(0, 0, -wallCenterZ);
      assembly.add(leftWall);

      const rightWall = cloneSharedTemplate(wallR.group);
      rightWall.position.set(0, 0, wallCenterZ);
      assembly.add(rightWall);

      const leftTower = cloneSharedTemplate(tower.group);
      leftTower.position.set(0, 0, -towerCenterZ);
      assembly.add(leftTower);

      const rightTower = cloneSharedTemplate(tower.group);
      rightTower.position.set(0, 0, towerCenterZ);
      rightTower.rotation.y = Math.PI;
      assembly.add(rightTower);

      // Rotate so the gate archway faces +Z toward the camera
      assembly.rotation.y = Math.PI * 0.5;
      return normalizeToOrigin(assembly, {
        castShadow: true,
        receiveShadow: true,
        resetTransform: false,
        groupName: 'modular_fort_gatehouse_prefab',
      }).group;
    }

    const nodeName = FORT_NODE_BY_PIECE[pieceId];
    const src = findNode(nodeName);
    if (!src) return null;
    return normalizeToOrigin(src, {
      castShadow: true,
      receiveShadow: true,
      groupName: `modular_fort_${pieceId}`,
    }).group;
  });

  fortPiecePromises.set(pieceId, p);
  return p;
}

/**
 * Loads the wheeled steel `industrial_storage_cart` normalized to `targetHeight` (default 1.38 m).
 */
export function loadIndustrialStorageCartTemplate(targetHeight = 1.38): Promise<THREE.Group | null> {
  const key = Math.round(targetHeight * 100);
  const existing = storageCartPromises.get(key);
  if (existing) return existing;

  const p = loadGlbSceneOnce(STORAGE_CART_URL, { maxTextureSize: 1024 }).then((raw) => {
    if (!raw) return null;
    return normalizeToOrigin(raw, {
      targetHeight,
      castShadow: true,
      receiveShadow: true,
      resetTransform: false,
      groupName: 'industrial_storage_cart',
    }).group;
  });
  storageCartPromises.set(key, p);
  return p;
}

/**
 * Loads the 4-shelf weathered steel `worn_metal_rack` normalized to `targetHeight` (default 2.08 m).
 */
export function loadWornMetalRackTemplate(targetHeight = 2.08): Promise<THREE.Group | null> {
  const key = Math.round(targetHeight * 100);
  const existing = wornMetalRackPromises.get(key);
  if (existing) return existing;

  const p = loadGlbSceneOnce(WORN_METAL_RACK_URL, { maxTextureSize: 1024 }).then((raw) => {
    if (!raw) return null;
    return normalizeToOrigin(raw, {
      targetHeight,
      castShadow: true,
      receiveShadow: true,
      resetTransform: false,
      groupName: 'worn_metal_rack',
    }).group;
  });
  wornMetalRackPromises.set(key, p);
  return p;
}

/**
 * Loads the real Poly Haven `caged_hanging_light` ceiling pendant normalized to `targetWidth`
 * (default 2.15 m) with a top-center pivot (`max.y = 0`) so it hangs naturally down from chains.
 */
export function loadCagedHangingLightTemplate(targetWidth = 2.15): Promise<THREE.Group | null> {
  const key = Math.round(targetWidth * 100);
  const existing = cagedHangingLightPromises.get(key);
  if (existing) return existing;

  const p = loadGlbSceneOnce(CAGED_HANGING_LIGHT_URL, { maxTextureSize: 1024 }).then((raw) => {
    if (!raw) return null;
    const clone = raw.clone(true);
    clone.position.set(0, 0, 0);
    clone.rotation.set(0, 0, 0);
    clone.scale.set(1, 1, 1);
    clone.updateMatrixWorld(true);

    const box = new THREE.Box3().setFromObject(clone);
    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    box.getSize(size);
    box.getCenter(center);

    const scale = size.x > 0.01 ? targetWidth / size.x : 1;
    clone.scale.multiplyScalar(scale);
    clone.position.x -= center.x * scale;
    // Top-center pivot so fixture hangs straight down from ceiling suspension rods
    clone.position.y -= box.max.y * scale;
    clone.position.z -= center.z * scale;

    clone.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (!mesh.isMesh) return;
      mesh.castShadow = false;
      mesh.receiveShadow = true;
      mesh.userData.sharedGeometry = true;
      mesh.userData.sharedMaterial = true;
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      for (const m of mats) {
        if (m instanceof THREE.MeshStandardMaterial) {
          // glTF leaves emissiveFactor at [0,0,0]; explicitly enable the glowing tube mask
          m.emissive.setHex(0xffe1ad);
          m.emissiveIntensity = 2.6;
          m.roughness = 0.72;
          m.envMapIntensity = 0.9;
          m.needsUpdate = true;
        }
      }
    });

    const wrapper = new THREE.Group();
    wrapper.name = 'caged_hanging_light';
    wrapper.add(clone);
    return wrapper;
  });

  cagedHangingLightPromises.set(key, p);
  return p;
}

/**
 * Loads the real Poly Haven `industrial_wall_lamp` bulkhead fixture normalized to `targetHeight`
 * (default 0.78 m) with back-center pivot (`min.z = 0`, protruding along +Z).
 * Replaces transmission glass with single-pass translucent glass for crisp 60+ FPS rendering.
 */
export function loadIndustrialWallLampTemplate(targetHeight = 0.78): Promise<THREE.Group | null> {
  const key = Math.round(targetHeight * 100);
  const existing = industrialWallLampPromises.get(key);
  if (existing) return existing;

  const p = loadGlbSceneOnce(INDUSTRIAL_WALL_LAMP_URL, { maxTextureSize: 1024 }).then((raw) => {
    if (!raw) return null;
    const clone = raw.clone(true);
    clone.position.set(0, 0, 0);
    clone.rotation.set(0, 0, 0);
    clone.scale.set(1, 1, 1);
    clone.updateMatrixWorld(true);

    const box = new THREE.Box3().setFromObject(clone);
    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    box.getSize(size);
    box.getCenter(center);

    const scale = size.y > 0.01 ? targetHeight / size.y : 1;
    clone.scale.multiplyScalar(scale);
    clone.position.x -= center.x * scale;
    clone.position.y -= center.y * scale;
    // Flush backplate pivot so lamp mounts cleanly against concrete walls & columns
    clone.position.z -= box.min.z * scale;

    clone.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (!mesh.isMesh) return;
      mesh.castShadow = false;
      mesh.receiveShadow = true;
      mesh.userData.sharedGeometry = true;
      mesh.userData.sharedMaterial = true;

      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      const nextMats = mats.map((m) => {
        if (!(m instanceof THREE.MeshStandardMaterial)) return m;
        const lower = (m.name || '').toLowerCase();
        if (lower.includes('glass')) {
          // Avoid expensive multi-pass transmission & do NOT darken like CCTV camera glass
          const glassMat = new THREE.MeshStandardMaterial({
            name: m.name,
            color: 0xfff0d4,
            map: m.map,
            normalMap: m.normalMap,
            emissive: new THREE.Color(0xffb85c),
            emissiveIntensity: 0.42,
            roughness: 0.18,
            metalness: 0.05,
            transparent: true,
            opacity: 0.36,
            depthWrite: false,
            envMapIntensity: 1.0,
          });
          glassMat.userData.sharedMaterial = true;
          return glassMat;
        }
        // Clamp glTF emissiveStrength=100 to a balanced luminous filament glow
        m.emissive.setHex(0xffcb78);
        m.emissiveIntensity = 3.8;
        m.envMapIntensity = 0.85;
        m.needsUpdate = true;
        return m;
      });
      mesh.material = Array.isArray(mesh.material) ? nextMats : nextMats[0];
    });

    const wrapper = new THREE.Group();
    wrapper.name = 'industrial_wall_lamp';
    wrapper.add(clone);
    return wrapper;
  });

  industrialWallLampPromises.set(key, p);
  return p;
}

/**
 * Loads a standalone tripod work floodlight (`double_a`, `double_b`, `double_c`, or `single`)
 * extracted from the real Poly Haven `flood_lights_2k.gltf` kit, normalized to `targetHeight`
 * with bottom-center pivot (`min.y = 0`).
 *
 * Automatically detects the real 3D center and forward direction of EVERY bulb/glass head
 * after scaling & centering, stores them in `group.userData.floodHeads`, and configures
 * per-head emissive/frosted glass materials according to `lampMode` (`'both' | 'left' | 'right'`).
 * When placing two double-head units together, always validate with `resolveFloodlightPairModes()`.
 */
export function loadFloodLightsTemplate(
  variant: FloodLightStandVariant = 'double_a',
  targetHeight = 2.65,
  lampMode: FloodLightLampMode = 'both',
): Promise<THREE.Group | null> {
  const effectiveMode: FloodLightLampMode = variant === 'single' ? 'both' : lampMode;
  const key = `${variant}_${Math.round(targetHeight * 100)}_${effectiveMode}`;
  const existing = floodLightsPromises.get(key);
  if (existing) return existing;

  const prefix = `flood_lights_standing_${variant}_`;
  const p = loadGlbSceneOnce(FLOOD_LIGHTS_URL, { maxTextureSize: 1024 }).then((raw) => {
    if (!raw) return null;

    const partsGroup = new THREE.Group();
    const matchedNodes: THREE.Object3D[] = [];
    raw.traverse((obj) => {
      if (obj.name && obj.name.startsWith(prefix)) {
        matchedNodes.push(obj);
      }
    });
    if (matchedNodes.length === 0) return null;

    for (const node of matchedNodes) {
      partsGroup.add(node.clone(true));
    }
    partsGroup.updateMatrixWorld(true);

    const box = new THREE.Box3().setFromObject(partsGroup);
    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    box.getSize(size);
    box.getCenter(center);

    const scale = size.y > 0.01 ? targetHeight / size.y : 1;
    partsGroup.scale.multiplyScalar(scale);
    partsGroup.position.x -= center.x * scale;
    partsGroup.position.y -= box.min.y * scale;
    partsGroup.position.z -= center.z * scale;

    const wrapper = new THREE.Group();
    wrapper.name = `flood_lights_${variant}_${effectiveMode}`;
    wrapper.add(partsGroup);
    wrapper.updateMatrixWorld(true);

    // STRICT regex: match ONLY actual bulb head nodes (`..._light`, `..._light_01`, `..._light_02`).
    // Never use `.includes('_light')` because ALL nodes start with `flood_lights_`, which falsely
    // attached flares/beams to the pole, bar, cable, handle, stand, and support brackets!
    const HEAD_NODE_RE = /_light(_\d+)?$/i;
    const headRoots: THREE.Object3D[] = [];
    for (const child of partsGroup.children) {
      if (HEAD_NODE_RE.test(child.name)) {
        headRoots.push(child);
      }
    }

    const headRecords = headRoots
      .map((headObj) => {
        const glassMeshes: THREE.Mesh[] = [];
        const allMeshes: THREE.Mesh[] = [];
        headObj.traverse((o) => {
          const m = o as THREE.Mesh;
          if (!m.isMesh) return;
          allMeshes.push(m);
          const mats = Array.isArray(m.material) ? m.material : [m.material];
          if (mats.some((mat) => (mat?.name || '').toLowerCase().includes('glass'))) {
            glassMeshes.push(m);
          }
        });

        const headBox = new THREE.Box3();
        const targetMeshes = glassMeshes.length > 0 ? glassMeshes : allMeshes;
        for (const tm of targetMeshes) {
          headBox.expandByObject(tm);
        }
        const lensCenter = new THREE.Vector3();
        headBox.getCenter(lensCenter);
        // Convert from world to wrapper-local coordinates cleanly (wrapper is at identity)
        wrapper.worldToLocal(lensCenter);

        const q = new THREE.Quaternion();
        headObj.getWorldQuaternion(q);
        const forward = new THREE.Vector3(0, 0, 1).applyQuaternion(q).normalize();

        return { headObj, allMeshes, glassMeshes, lensCenter, forward };
      })
      .sort((a, b) => a.lensCenter.x - b.lensCenter.x);

    // Clone distinct lit vs unlit materials per head so sharing the base GLTF texture never cross-lights unlit heads
    const headInfos: FloodLightHeadInfo[] = [];

    // First tag non-head stand/cable/bar meshes as shared without emissive blowout
    partsGroup.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (!mesh.isMesh) return;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.userData.sharedGeometry = true;
      mesh.userData.sharedMaterial = true;
    });

    const isHeadMesh = new Set<THREE.Mesh>();
    headRecords.forEach((hr) => hr.allMeshes.forEach((m) => isHeadMesh.add(m)));

    partsGroup.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (!mesh.isMesh || isHeadMesh.has(mesh)) return;
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      const nextMats = mats.map((m) => {
        if (!(m instanceof THREE.MeshStandardMaterial)) return m;
        const bodyClone = m.clone();
        bodyClone.emissive.setHex(0x000000);
        bodyClone.emissiveIntensity = 0;
        bodyClone.envMapIntensity = 0.85;
        bodyClone.userData.sharedMaterial = true;
        return bodyClone;
      });
      mesh.material = Array.isArray(mesh.material) ? nextMats : nextMats[0];
    });

    headRecords.forEach((hr, idx) => {
      const side: 'left' | 'right' | 'center' =
        headRecords.length === 1 ? 'center' : idx === 0 ? 'left' : 'right';
      const lit =
        side === 'center'
          ? true
          : effectiveMode === 'both'
            ? true
            : effectiveMode === side;

      for (const mesh of hr.allMeshes) {
        const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        const nextMats = mats.map((m) => {
          if (!(m instanceof THREE.MeshStandardMaterial)) return m;
          const lower = (m.name || '').toLowerCase();
          if (lower.includes('glass')) {
            const glassMat = new THREE.MeshStandardMaterial({
              name: m.name,
              color: lit ? 0xffffff : 0x26303d,
              map: m.map,
              normalMap: m.normalMap,
              emissive: new THREE.Color(lit ? 0xfff1d2 : 0x05080d),
              emissiveIntensity: lit ? 1.85 : 0.04,
              roughness: lit ? 0.14 : 0.34,
              metalness: lit ? 0.04 : 0.12,
              transparent: true,
              opacity: lit ? 0.62 : 0.72,
              depthWrite: false,
              envMapIntensity: lit ? 1.1 : 0.55,
            });
            glassMat.userData.sharedMaterial = true;
            return glassMat;
          }
          const bodyMat = m.clone();
          if (lit) {
            bodyMat.emissive.setHex(0xfff0d4);
            bodyMat.emissiveIntensity = 3.2;
          } else {
            bodyMat.emissive.setHex(0x000000);
            bodyMat.emissiveIntensity = 0.0;
          }
          bodyMat.envMapIntensity = 0.9;
          bodyMat.userData.sharedMaterial = true;
          return bodyMat;
        });
        mesh.material = Array.isArray(mesh.material) ? nextMats : nextMats[0];
      }

      headInfos.push({
        side,
        center: hr.lensCenter,
        forward: hr.forward,
        lit,
      });
    });

    wrapper.userData.floodHeads = headInfos;
    wrapper.userData.floodVariant = variant;
    wrapper.userData.floodLampMode = effectiveMode;
    return wrapper;
  });

  floodLightsPromises.set(key, p);
  return p;
}

/**
 * Loads a linear ceiling fixture from the restored Poly Haven `mounted_fluorescent_lights`
 * kit (`b` twin-tube / `g` baffled industrial), normalized to `targetWidth` with top-center pivot (`max.y = 0`).
 */
export function loadMountedFluorescentLightTemplate(
  variant: FluorescentLightVariant = 'b',
  targetWidth = 3.0,
): Promise<THREE.Group | null> {
  const key = `${variant}_${Math.round(targetWidth * 100)}`;
  const existing = fluorescentLightPromises.get(key);
  if (existing) return existing;

  const nodeName = `mounted_fluorescent_lights_${variant}`;
  const p = loadGlbSceneOnce(FLUORESCENT_LIGHTS_URL, { maxTextureSize: 1024 }).then((raw) => {
    if (!raw) return null;
    let src: THREE.Object3D | null = null;
    raw.traverse((obj) => {
      if (obj.name === nodeName) src = obj;
    });
    if (!src) return null;

    const clone = (src as THREE.Object3D).clone(true);
    clone.position.set(0, 0, 0);
    clone.rotation.set(0, 0, 0);
    clone.scale.set(1, 1, 1);
    clone.updateMatrixWorld(true);

    const box = new THREE.Box3().setFromObject(clone);
    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    box.getSize(size);
    box.getCenter(center);

    const scale = size.x > 0.01 ? targetWidth / size.x : 1;
    clone.scale.multiplyScalar(scale);
    clone.position.x -= center.x * scale;
    // Top-center pivot so fixture mounts flush under steel ceiling trusses & lightbar frames
    clone.position.y -= box.max.y * scale;
    clone.position.z -= center.z * scale;

    clone.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (!mesh.isMesh) return;
      mesh.castShadow = false;
      mesh.receiveShadow = true;
      mesh.userData.sharedGeometry = true;
      mesh.userData.sharedMaterial = true;

      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      const nextMats = mats.map((m) => {
        if (!(m instanceof THREE.MeshStandardMaterial)) return m;
        const lower = (m.name || '').toLowerCase();
        if (lower.includes('glass')) {
          const tubeMat = new THREE.MeshStandardMaterial({
            name: m.name,
            color: 0xf4fcff,
            emissive: new THREE.Color(0xcff3ff),
            emissiveIntensity: 3.1,
            roughness: 0.14,
            metalness: 0.02,
          });
          tubeMat.userData.sharedMaterial = true;
          return tubeMat;
        }
        m.envMapIntensity = 0.85;
        m.needsUpdate = true;
        return m;
      });
      mesh.material = Array.isArray(mesh.material) ? nextMats : nextMats[0];
    });

    const wrapper = new THREE.Group();
    wrapper.name = `mounted_fluorescent_lights_${variant}`;
    wrapper.add(clone);
    return wrapper;
  });

  fluorescentLightPromises.set(key, p);
  return p;
}

/**
 * Loads the restored Poly Haven handheld `portable_searchlight` normalized to `targetLength`
 * (default 0.36 m) with bottom-center pivot (`min.y = 0`) and glowing lens.
 */
export function loadPortableSearchlightTemplate(
  targetLength = 0.36,
): Promise<THREE.Group | null> {
  const key = Math.round(targetLength * 1000);
  const existing = portableSearchlightPromises.get(key);
  if (existing) return existing;

  const p = loadGlbSceneOnce(PORTABLE_SEARCHLIGHT_URL, { maxTextureSize: 1024 }).then((raw) => {
    if (!raw) return null;
    const clone = raw.clone(true);
    clone.position.set(0, 0, 0);
    clone.rotation.set(0, 0, 0);
    clone.scale.set(1, 1, 1);
    clone.updateMatrixWorld(true);

    const box = new THREE.Box3().setFromObject(clone);
    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    box.getSize(size);
    box.getCenter(center);

    const maxAxis = Math.max(size.x, size.y, size.z, 0.01);
    const scale = targetLength / maxAxis;
    clone.scale.multiplyScalar(scale);
    clone.position.x -= center.x * scale;
    clone.position.y -= box.min.y * scale;
    clone.position.z -= center.z * scale;

    clone.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (!mesh.isMesh) return;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.userData.sharedGeometry = true;
      mesh.userData.sharedMaterial = true;

      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      const nextMats = mats.map((m) => {
        if (!(m instanceof THREE.MeshStandardMaterial)) return m;
        const lower = (m.name || '').toLowerCase();
        if (lower.includes('glass')) {
          const lensMat = new THREE.MeshStandardMaterial({
            name: m.name,
            color: 0xffffff,
            map: m.map,
            normalMap: m.normalMap,
            emissive: new THREE.Color(0xffeec8),
            emissiveIntensity: 1.15,
            roughness: 0.16,
            metalness: 0.06,
            transparent: true,
            opacity: 0.54,
            depthWrite: false,
            envMapIntensity: 1.15,
          });
          lensMat.userData.sharedMaterial = true;
          return lensMat;
        }
        return m;
      });
      mesh.material = Array.isArray(mesh.material) ? nextMats : nextMats[0];
    });

    const wrapper = new THREE.Group();
    wrapper.name = 'portable_searchlight';
    wrapper.add(clone);
    return wrapper;
  });

  portableSearchlightPromises.set(key, p);
  return p;
}

/**
 * Loads the restored Poly Haven `lubricant_spray_2k` tin + taped straw normalized to
 * `targetHeight` (default 0.21 m) with bottom-center pivot.
 */
export function loadLubricantSprayTemplate(targetHeight = 0.21): Promise<THREE.Group | null> {
  const key = Math.round(targetHeight * 1000);
  const existing = lubricantSprayPromises.get(key);
  if (existing) return existing;

  const p = loadGlbSceneOnce(LUBRICANT_SPRAY_URL, { maxTextureSize: 1024 }).then((raw) => {
    if (!raw) return null;
    return normalizeToOrigin(raw, {
      targetHeight,
      castShadow: true,
      receiveShadow: true,
      resetTransform: false,
      groupName: 'lubricant_spray_2k',
    }).group;
  });

  lubricantSprayPromises.set(key, p);
  return p;
}

/**
 * Loads the restored Poly Haven `spray_paint_bottles` pair (clean + dirty cans)
 * normalized to `targetHeight` (default 0.26 m) with bottom-center pivot.
 */
export function loadSprayPaintBottles01Template(targetHeight = 0.26): Promise<THREE.Group | null> {
  const key = Math.round(targetHeight * 1000);
  const existing = sprayPaint01Promises.get(key);
  if (existing) return existing;

  const p = loadGlbSceneOnce(SPRAY_PAINT_01_URL, { maxTextureSize: 1024 }).then((raw) => {
    if (!raw) return null;
    return normalizeToOrigin(raw, {
      targetHeight,
      castShadow: true,
      receiveShadow: true,
      resetTransform: false,
      groupName: 'spray_paint_bottles',
    }).group;
  });

  sprayPaint01Promises.set(key, p);
  return p;
}

/**
 * Loads the real Poly Haven `spray_paint_bottles_02` pair (intact + dented can)
 * normalized to `targetHeight` (default 0.25 m) with bottom-center pivot.
 */
export function loadSprayPaintBottlesTemplate(targetHeight = 0.25): Promise<THREE.Group | null> {
  const key = Math.round(targetHeight * 1000);
  const existing = sprayPaintPromises.get(key);
  if (existing) return existing;

  const p = loadGlbSceneOnce(SPRAY_PAINT_02_URL, { maxTextureSize: 1024 }).then((raw) => {
    if (!raw) return null;
    return normalizeToOrigin(raw, {
      targetHeight,
      castShadow: true,
      receiveShadow: true,
      resetTransform: false,
      groupName: 'spray_paint_bottles_02',
    }).group;
  });
  sprayPaintPromises.set(key, p);
  return p;
}

/**
 * Loads the 7-node open-lid `metal_tool_chest` preserving exact hinge/lid/handle/lock offsets.
 */
export function loadMetalToolChestTemplate(targetHeight = 0.62): Promise<THREE.Group | null> {
  const key = Math.round(targetHeight * 100);
  const existing = toolChestPromises.get(key);
  if (existing) return existing;

  const p = loadGlbSceneOnce(TOOL_CHEST_URL, { maxTextureSize: 1024 }).then((raw) => {
    if (!raw) return null;
    return normalizeToOrigin(raw, {
      targetHeight,
      castShadow: true,
      receiveShadow: true,
      resetTransform: false,
      groupName: 'metal_tool_chest',
    }).group;
  });
  toolChestPromises.set(key, p);
  return p;
}

function getMilitaryCrateRaw(): Promise<THREE.Group | null> {
  if (!crateRawPromise) {
    crateRawPromise = loadGlbSceneOnce(MILITARY_CRATE_URL, { maxTextureSize: 1024 });
  }
  return crateRawPromise;
}

/**
 * Loads `old_military_crate` as `'closed'` (`_a`), `'open'` (`_b`), or `'pair'` (both crates).
 */
export function loadOldMilitaryCrateTemplate(
  variant: MilitaryCrateVariant = 'closed',
  targetHeight = 0.48,
): Promise<THREE.Group | null> {
  const key = `${variant}_${Math.round(targetHeight * 100)}`;
  const existing = cratePromises.get(key);
  if (existing) return existing;

  const p = getMilitaryCrateRaw().then((raw) => {
    if (!raw) return null;
    if (variant === 'pair') {
      return normalizeToOrigin(raw, {
        targetHeight,
        castShadow: true,
        receiveShadow: true,
        resetTransform: false,
        groupName: 'old_military_crate_pair',
      }).group;
    }

    const suffix = variant === 'closed' ? '_a' : '_b';
    const assembly = new THREE.Group();
    raw.traverse((obj) => {
      if (obj.name && obj.name.startsWith('old_military_crate') && obj.name.endsWith(suffix)) {
        assembly.add(obj.clone(true));
      }
    });
    if (assembly.children.length === 0) return null;
    return normalizeToOrigin(assembly, {
      targetHeight,
      castShadow: true,
      receiveShadow: true,
      resetTransform: false,
      groupName: `old_military_crate_${variant}`,
    }).group;
  });
  cratePromises.set(key, p);
  return p;
}

/**
 * Loads either `security_camera_01` (classic box cam) or `security_camera_02` (compact turret cam).
 */
export function loadSecurityCameraTemplate(
  variant: SecurityCameraVariant = '01',
  targetHeight = 0.36,
): Promise<THREE.Group | null> {
  const key = `${variant}_${Math.round(targetHeight * 100)}`;
  const existing = securityCamPromises.get(key);
  if (existing) return existing;

  const url = variant === '01' ? SECURITY_CAM_01_URL : SECURITY_CAM_02_URL;
  const p = loadGlbSceneOnce(url, { maxTextureSize: 1024 }).then((raw) => {
    if (!raw) return null;
    const grp = normalizeToOrigin(raw, {
      targetHeight,
      castShadow: true,
      receiveShadow: true,
      resetTransform: false,
      groupName: `security_camera_${variant}`,
    }).group;

    // Tiny unlit red REC status LED on the camera housing front (zero PointLight cost)
    const { ledGeo, ledMat } = getSharedPoleResources();
    const box = new THREE.Box3().setFromObject(grp);
    const sz = new THREE.Vector3();
    box.getSize(sz);
    const led = new THREE.Mesh(ledGeo, ledMat);
    led.position.set(sz.x * 0.24, sz.y * 0.68, box.max.z - sz.z * 0.06);
    led.scale.setScalar(Math.max(0.65, targetHeight * 2.1));
    led.userData.sharedGeometry = true;
    led.userData.sharedMaterial = true;
    grp.add(led);

    return grp;
  });
  securityCamPromises.set(key, p);
  return p;
}

/**
 * Ready-to-place trackside CCTV pole combining a grounded steel mast, arm bracket,
 * and either `security_camera_01` or `security_camera_02` aimed along +Z.
 */
export function loadTracksideSecurityPoleTemplate(
  variant: SecurityCameraVariant = '01',
  poleHeight = 4.6,
): Promise<THREE.Group | null> {
  const key = `${variant}_${Math.round(poleHeight * 10)}`;
  const existing = securityPolePromises.get(key);
  if (existing) return existing;

  const camHeight = variant === '01' ? 0.56 : 0.44;
  const p = loadSecurityCameraTemplate(variant, camHeight).then((camTpl) => {
    if (!camTpl) return null;
    const res = getSharedPoleResources();
    const rig = new THREE.Group();
    rig.name = `security_camera_pole_${variant}`;

    const base = new THREE.Mesh(res.baseGeo, res.poleMat);
    base.position.set(0, 0.07, 0);
    base.castShadow = true;
    base.receiveShadow = true;
    base.userData.sharedGeometry = true;
    base.userData.sharedMaterial = true;
    rig.add(base);

    const pole = new THREE.Mesh(res.poleGeo, res.poleMat);
    pole.scale.set(1, poleHeight, 1);
    pole.position.set(0, poleHeight * 0.5, 0);
    pole.castShadow = true;
    pole.receiveShadow = true;
    pole.userData.sharedGeometry = true;
    pole.userData.sharedMaterial = true;
    rig.add(pole);

    const bracket = new THREE.Mesh(res.bracketGeo, res.poleMat);
    bracket.position.set(0, poleHeight - 0.14, 0.18);
    bracket.userData.sharedGeometry = true;
    bracket.userData.sharedMaterial = true;
    rig.add(bracket);

    const cam = cloneSharedTemplate(camTpl);
    cam.position.set(0, poleHeight - 0.24, 0.42);
    cam.rotation.x = 0.22; // tilted slightly down toward the road surface
    rig.add(cam);

    return rig;
  });
  securityPolePromises.set(key, p);
  return p;
}

const RIM_FINISH_MAT_CACHE = new Map<WheelRimFinish, THREE.MeshStandardMaterial>();

function getRimFinishMaterial(finish: Exclude<WheelRimFinish, 'rusted'>): THREE.MeshStandardMaterial {
  const existing = RIM_FINISH_MAT_CACHE.get(finish);
  if (existing) return existing;

  const isWeathered = finish === 'weathered_iron';
  const basePath = isWeathered
    ? '/3d/textures/rusty_metal_04'
    : '/3d/textures/metal_plate';
  const map = loadCachedPbrTextureClone(`${basePath}_diff_2k.jpg`, {
    srgb: true,
    repeatX: 2,
    repeatY: 2,
    anisotropy: 4,
  });
  const normalMap = loadCachedPbrTextureClone(`${basePath}_nor_gl_2k.jpg`, {
    srgb: false,
    repeatX: 2,
    repeatY: 2,
    anisotropy: 4,
  });
  const roughnessMap = loadCachedPbrTextureClone(`${basePath}_rough_2k.jpg`, {
    srgb: false,
    repeatX: 2,
    repeatY: 2,
    anisotropy: 4,
  });

  const presets: Record<
    Exclude<WheelRimFinish, 'rusted'>,
    { color: number; metalness: number; roughness: number; normalScale: number; env: number }
  > = {
    brushed_steel: { color: 0xdce6f0, metalness: 0.94, roughness: 0.24, normalScale: 0.55, env: 1.35 },
    gunmetal: { color: 0x525f70, metalness: 0.92, roughness: 0.30, normalScale: 0.65, env: 1.25 },
    bronze: { color: 0xa6804e, metalness: 0.90, roughness: 0.26, normalScale: 0.55, env: 1.3 },
    titanium: { color: 0xc2bcb0, metalness: 0.95, roughness: 0.20, normalScale: 0.45, env: 1.4 },
    chrome: { color: 0xf1f5f9, metalness: 0.98, roughness: 0.12, normalScale: 0.3, env: 1.55 },
    weathered_iron: { color: 0x9aa2ab, metalness: 0.78, roughness: 0.48, normalScale: 0.9, env: 1.0 },
  };
  const cfg = presets[finish];
  const mat = new THREE.MeshStandardMaterial({
    name: `wheel_rim_${finish}`,
    color: cfg.color,
    map,
    normalMap,
    normalScale: new THREE.Vector2(cfg.normalScale, cfg.normalScale),
    roughnessMap,
    roughness: cfg.roughness,
    metalness: cfg.metalness,
    envMapIntensity: cfg.env,
  });
  mat.userData.sharedMaterial = true;
  RIM_FINISH_MAT_CACHE.set(finish, mat);
  return mat;
}

/**
 * Loads the real Poly Haven `old_tyre` GLTF normalized to `targetDiameter` (default 0.68 m)
 * with optional `widthScale` for narrow front vs wide rear slick tires.
 * Stands upright in X-Y plane with face normal along ±Z and bottom-center pivot (`min.y = 0`).
 */
export function loadOldTyreTemplate(
  targetDiameter = 0.68,
  widthScale = 1.0,
): Promise<THREE.Group | null> {
  const key = `${Math.round(targetDiameter * 1000)}_${Math.round(widthScale * 100)}`;
  const existing = oldTyrePromises.get(key);
  if (existing) return existing;

  const p = loadGlbSceneOnce(OLD_TYRE_URL, { maxTextureSize: 1024 }).then((raw) => {
    if (!raw) return null;
    const { group } = normalizeToOrigin(raw, {
      targetHeight: targetDiameter,
      castShadow: true,
      receiveShadow: true,
      resetTransform: false,
      groupName: 'old_tyre',
    });
    if (Math.abs(widthScale - 1.0) > 0.001) {
      const inner = group.children[0];
      if (inner) {
        inner.scale.z *= widthScale;
      }
    }
    return group;
  });
  oldTyrePromises.set(key, p);
  return p;
}

/**
 * Loads Poly Haven `rusted_wheel_rim_01` or `rusted_wheel_rim_02` normalized to `targetDiameter`.
 * Uses original rusted scan PBR maps when `finish === 'rusted'`, or applies real PBR metal
 * textures from `public/3d/textures/` (`metal_plate` / `rusty_metal_04`) for restored metal rims.
 * Bottom-center pivot (`min.y = 0`), face oriented along `+Z`.
 */
export function loadRustedWheelRimTemplate(
  variant: WheelRimVariant = '01',
  targetDiameter = 0.45,
  finish: WheelRimFinish = 'rusted',
  widthScale = 1.0,
): Promise<THREE.Group | null> {
  const key = `${variant}_${Math.round(targetDiameter * 1000)}_${finish}_${Math.round(widthScale * 100)}`;
  const existing = wheelRimPromises.get(key);
  if (existing) return existing;

  const url = variant === '01' ? WHEEL_RIM_01_URL : WHEEL_RIM_02_URL;
  const p = loadGlbSceneOnce(url, { maxTextureSize: 1024 }).then((raw) => {
    if (!raw) return null;
    const { group } = normalizeToOrigin(raw, {
      targetHeight: targetDiameter,
      castShadow: true,
      receiveShadow: true,
      resetTransform: false,
      groupName: `wheel_rim_${variant}_${finish}`,
    });
    if (Math.abs(widthScale - 1.0) > 0.001) {
      const inner = group.children[0];
      if (inner) {
        inner.scale.z *= widthScale;
      }
    }
    if (finish !== 'rusted') {
      const finishMat = getRimFinishMaterial(finish);
      group.traverse((obj) => {
        const mesh = obj as THREE.Mesh;
        if (!mesh.isMesh) return;
        mesh.material = finishMat;
        mesh.userData.sharedMaterial = true;
      });
    }
    return group;
  });
  wheelRimPromises.set(key, p);
  return p;
}

/**
 * Assembles a complete mounted wheel (`old_tyre` + precisely fitted `rusted_wheel_rim_01/02`)
 * with restored PBR metal or rusted finish. Exact inner bead fit derived from GLTF measurements
 * (`old_tyre` inner hole = 0.5508 * outer diameter → rim outer lip = 0.598 * outer diameter).
 */
export function loadMountedWheelTemplate(
  rimVariant: WheelRimVariant = '01',
  rimFinish: WheelRimFinish = 'brushed_steel',
  targetDiameter = 0.72,
  tireWidthScale = 1.15,
): Promise<THREE.Group | null> {
  const key = `${rimVariant}_${rimFinish}_${Math.round(targetDiameter * 1000)}_${Math.round(tireWidthScale * 100)}`;
  const existing = mountedWheelPromises.get(key);
  if (existing) return existing;

  // Rim fits cleanly inside the tire bead opening (0.5508 inner hole → 0.598 lip seat)
  const rimDiameter = targetDiameter * (rimVariant === '01' ? 0.595 : 0.602);
  const rimWidthScale = tireWidthScale * 0.94;

  const p = Promise.all([
    loadOldTyreTemplate(targetDiameter, tireWidthScale),
    loadRustedWheelRimTemplate(rimVariant, rimDiameter, rimFinish, rimWidthScale),
  ]).then(([tyreTpl, rimTpl]) => {
    if (!tyreTpl || !rimTpl) return null;
    const assembly = new THREE.Group();
    assembly.name = `mounted_wheel_${rimVariant}_${rimFinish}`;

    const tyre = cloneSharedTemplate(tyreTpl);
    assembly.add(tyre);

    const rim = cloneSharedTemplate(rimTpl);
    // Shift rim vertically so its center coincides with the tire center (targetDiameter * 0.5)
    rim.position.y = (targetDiameter - rimDiameter) * 0.5;
    // Slight forward offset (+Z) highlights deep-dish spokes without poking out the sidewall
    rim.position.z = targetDiameter * 0.012 * tireWidthScale;
    assembly.add(rim);

    return assembly;
  });
  mountedWheelPromises.set(key, p);
  return p;
}

let sharedRustedToolMat: THREE.MeshStandardMaterial | null = null;

function getRustedToolMaterial(): THREE.MeshStandardMaterial {
  if (sharedRustedToolMat) return sharedRustedToolMat;
  const basePath = '/3d/textures/rusty_metal_04';
  const map = loadCachedPbrTextureClone(`${basePath}_diff_2k.jpg`, {
    srgb: true,
    repeatX: 1.5,
    repeatY: 1.5,
    anisotropy: 4,
  });
  const normalMap = loadCachedPbrTextureClone(`${basePath}_nor_gl_2k.jpg`, {
    srgb: false,
    repeatX: 1.5,
    repeatY: 1.5,
    anisotropy: 4,
  });
  const roughnessMap = loadCachedPbrTextureClone(`${basePath}_rough_2k.jpg`, {
    srgb: false,
    repeatX: 1.5,
    repeatY: 1.5,
    anisotropy: 4,
  });

  sharedRustedToolMat = new THREE.MeshStandardMaterial({
    name: 'ratchet_wrench_rusted_pbr',
    color: 0xffffff,
    map,
    normalMap,
    normalScale: new THREE.Vector2(1.15, 1.15),
    roughnessMap,
    roughness: 0.86,
    metalness: 0.42,
    envMapIntensity: 0.85,
  });
  sharedRustedToolMat.userData.sharedMaterial = true;
  return sharedRustedToolMat;
}

/**
 * Loads the Poly Haven `ratchet_wrench` GLTF (native length `0.2462 m` along Y axis)
 * normalized to `targetLength`. Supports `'original'` chrome steel PBR maps or `'rusted'`
 * weathered steel using real `rusty_metal_04` PBR textures from `public/3d/textures/`.
 * Bottom-center pivot (`min.y = 0`).
 */
export function loadRatchetWrenchTemplate(
  targetLength = 0.2462,
  finish: RatchetWrenchFinish = 'original',
): Promise<THREE.Group | null> {
  const key = `${Math.round(targetLength * 1000)}_${finish}`;
  const existing = ratchetWrenchPromises.get(key);
  if (existing) return existing;

  const p = loadGlbSceneOnce(RATCHET_WRENCH_URL, { maxTextureSize: 1024 }).then((raw) => {
    if (!raw) return null;
    const { group } = normalizeToOrigin(raw, {
      targetHeight: targetLength,
      castShadow: true,
      receiveShadow: true,
      resetTransform: false,
      groupName: `ratchet_wrench_${finish}`,
    });

    if (finish === 'rusted') {
      const rustMat = getRustedToolMaterial();
      group.traverse((obj) => {
        const mesh = obj as THREE.Mesh;
        if (!mesh.isMesh) return;
        mesh.material = rustMat;
        mesh.userData.sharedMaterial = true;
      });
    } else {
      group.traverse((obj) => {
        const mesh = obj as THREE.Mesh;
        if (!mesh.isMesh) return;
        const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        for (const m of mats) {
          if (m instanceof THREE.MeshStandardMaterial) {
            m.envMapIntensity = 1.35;
            m.needsUpdate = true;
          }
        }
      });
    }

    return group;
  });

  ratchetWrenchPromises.set(key, p);
  return p;
}
