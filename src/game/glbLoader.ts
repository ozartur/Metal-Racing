import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { AVAILABLE_3D_ASSETS } from 'virtual:3d-assets';
import { downscaleMaterialTextures, getActiveGraphicsSettings } from './graphicsSettings';

const availableAssetSet = new Set<string>(AVAILABLE_3D_ASSETS);
const availableAssetsByDir = new Map<string, string[]>();
const availableAssetsByNormKey = new Map<string, string[]>();

function normalizeFolderKey(segment: string): string {
  return segment
    .toLowerCase()
    .replace(/[-_\s]+/g, '')
    .replace(/building$/g, '')
    .trim();
}

for (const assetPath of AVAILABLE_3D_ASSETS) {
  const parts = assetPath.split('/');
  const fileName = parts[parts.length - 1].toLowerCase();
  const dir = parts.slice(0, -1).join('/');

  const dirList = availableAssetsByDir.get(dir) ?? [];
  dirList.push(assetPath);
  availableAssetsByDir.set(dir, dirList);

  if (parts.length >= 4) {
    const folderNorm = normalizeFolderKey(parts[2]);
    const key = `${folderNorm}/${fileName}`;
    const list = availableAssetsByNormKey.get(key) ?? [];
    list.push(assetPath);
    availableAssetsByNormKey.set(key, list);
  }
}

export function getAvailable3dAssets(): string[] {
  return AVAILABLE_3D_ASSETS;
}

const GLB_ALIAS_MAP: Record<string, string[]> = {
  '/3d/dune_crusher/base_basic_pbr.glb': [
    '/3d/dune_crusher/base_basic_pbr.glb',
    '/3d/DUNE CRUSHER/base_basic_pbr.glb',
    '/3d/DUNE CRUSHER/base_basic_shaded.glb',
    '/3d/dune_crusher/base_basic_shaded.glb',
  ],
  '/3d/v8_interceptor/base_basic_pbr.glb': [
    '/3d/v8_interceptor/base_basic_pbr.glb',
    '/3d/V8 INTERCEPTOR/base_basic_pbr.glb',
    '/3d/V8 INTERCEPTOR/base_basic_shaded.glb',
    '/3d/v8_interceptor/base_basic_shaded.glb',
  ],
  '/3d/iron_rhino/base_basic_pbr.glb': [
    '/3d/iron_rhino/base_basic_pbr.glb',
    '/3d/IRON RHINO/base_basic_pbr.glb',
    '/3d/IRON RHINO/base_basic_shaded.glb',
    '/3d/iron_rhino/base_basic_shaded.glb',
  ],
  '/3d/hover_viper/base_basic_pbr.glb': [
    '/3d/hover_viper/base_basic_pbr.glb',
    '/3d/HOVER-VIPER/base_basic_pbr.glb',
    '/3d/HOVER-VIPER/base_basic_shaded.glb',
    '/3d/hover_viper/base_basic_shaded.glb',
  ],
  '/3d/havoc_titan/base_basic_pbr.glb': [
    '/3d/havoc_titan/base_basic_pbr.glb',
    '/3d/HAVOC TITAN/base_basic_pbr.glb',
    '/3d/HAVOC TITAN/base_basic_shaded.glb',
    '/3d/havoc_titan/base_basic_shaded.glb',
  ],
  '/3d/gunship_spec/base_basic_pbr.glb': [
    '/3d/gunship_spec/base_basic_pbr.glb',
    '/3d/GUNSHIP SPEC/base_basic_pbr.glb',
    '/3d/GUNSHIP SPEC/base_basic_shaded.glb',
    '/3d/gunship_spec/base_basic_shaded.glb',
  ],
  '/3d/police_gunship_spec/base_basic_pbr.glb': [
    '/3d/police_gunship_spec/base_basic_pbr.glb',
    '/3d/POLICE GUNSHIP SPEC/base_basic_pbr.glb',
    '/3d/POLICE GUNSHIP SPEC/base_basic_shaded.glb',
    '/3d/police_gunship_spec/base_basic_shaded.glb',
  ],
  '/3d/orbital_dropship_spec/base_basic_pbr.glb': [
    '/3d/orbital_dropship_spec/base_basic_pbr.glb',
    '/3d/ORBITAL DROPSHIP SPEC/base_basic_pbr.glb',
    '/3d/ORBITAL DROPSHIP SPEC/base_basic_shaded.glb',
    '/3d/orbital_dropship_spec/base_basic_shaded.glb',
  ],
  '/3d/mars_tiltjet_spec/base_basic_pbr.glb': [
    '/3d/mars_tiltjet_spec/base_basic_pbr.glb',
    '/3d/MARS TILT-JET SPEC/base_basic_pbr.glb',
    '/3d/MARS TILT-JET SPEC/base_basic_shaded.glb',
    '/3d/mars_tiltjet_spec/base_basic_shaded.glb',
  ],
  '/3d/police_interceptor_spec/base_basic_pbr.glb': [
    '/3d/police_interceptor_spec/base_basic_pbr.glb',
    '/3d/POLICE INTERCEPTOR SPEC/base_basic_pbr.glb',
    '/3d/POLICE INTERCEPTOR SPEC/base_basic_shaded.glb',
    '/3d/police_interceptor_spec/base_basic_shaded.glb',
  ],
  '/3d/home_13_night/base_basic_pbr.glb': [
    '/3d/home_13_night/base_basic_pbr.glb',
    '/3d/Home 13 Night/base_basic_pbr.glb',
    '/3d/Home 13 Night/base_basic_shaded.glb',
    '/3d/home_13_night/base_basic_shaded.glb',
  ],
  '/3d/home_7_night/base_basic_pbr.glb': [
    '/3d/home_7_night/base_basic_pbr.glb',
    '/3d/Home 7 Night/base_basic_pbr.glb',
    '/3d/Home 7 Night/base_basic_shaded.glb',
    '/3d/home_7_night/base_basic_shaded.glb',
  ],
  '/3d/home_15_office/base_basic_pbr.glb': [
    '/3d/home_15_office/base_basic_pbr.glb',
    '/3d/Home 15 office building/base_basic_pbr.glb',
    '/3d/Home 15 office building/base_basic_shaded.glb',
    '/3d/home_15_office/base_basic_shaded.glb',
  ],
  '/3d/home_white_5_day/base_basic_pbr.glb': [
    '/3d/home_white_5_day/base_basic_pbr.glb',
    '/3d/Home white 5 day/base_basic_pbr.glb',
    '/3d/Home white 5 day/base_basic_shaded.glb',
    '/3d/home_white_5_day/base_basic_shaded.glb',
  ],
  '/3d/Highway_overpass/base_basic_pbr.glb': [
    '/3d/Highway_overpass/base_basic_pbr.glb',
    '/3d/Highway_overpass/base_basic_shaded.glb',
  ],
  '/3d/Magma_Canyon_Ares IV/base_basic_pbr.glb': [
    '/3d/Magma_Canyon_Ares IV/base_basic_shaded.glb',
    '/3d/Magma_Canyon_Ares IV/base_basic_pbr.glb',
  ],
  '/3d/Diamond_for_Ares IV/base_basic_pbr.glb': [
    '/3d/Diamond_for_Ares IV/base_basic_shaded.glb',
    '/3d/Diamond_for_Ares IV/base_basic_pbr.glb',
  ],
  '/3d/base_basic_pbr.glb': [
    '/3d/base_basic_pbr.glb',
    '/3d/base_basic_shaded.glb',
  ],
};

const REMOTE_GITHUB_RAW_BASE = 'https://raw.githubusercontent.com/ozartur/Metal-Racing/main/public';

// Exact paths verified in ozartur/Metal-Racing/main (skipped by importer because each is >10 MB)
const REMOTE_PBR_MAP: Record<string, string> = {
  '/3d/dune_crusher/base_basic_pbr.glb': '/3d/DUNE CRUSHER/base_basic_pbr.glb',
  '/3d/v8_interceptor/base_basic_pbr.glb': '/3d/V8 INTERCEPTOR/base_basic_pbr.glb',
  '/3d/iron_rhino/base_basic_pbr.glb': '/3d/IRON RHINO/base_basic_pbr.glb',
  '/3d/hover_viper/base_basic_pbr.glb': '/3d/HOVER-VIPER/base_basic_pbr.glb',
  '/3d/havoc_titan/base_basic_pbr.glb': '/3d/HAVOC TITAN/base_basic_pbr.glb',
  '/3d/gunship_spec/base_basic_pbr.glb': '/3d/GUNSHIP SPEC/base_basic_pbr.glb',
  '/3d/orbital_dropship_spec/base_basic_pbr.glb': '/3d/ORBITAL DROPSHIP SPEC/base_basic_pbr.glb',
  '/3d/mars_tiltjet_spec/base_basic_pbr.glb': '/3d/MARS TILT-JET SPEC/base_basic_pbr.glb',
  '/3d/police_interceptor_spec/base_basic_pbr.glb': '/3d/POLICE INTERCEPTOR SPEC/base_basic_pbr.glb',
  '/3d/home_7_night/base_basic_pbr.glb': '/3d/Home 7 Night/base_basic_pbr.glb',
  '/3d/home_15_office/base_basic_pbr.glb': '/3d/Home 15 office building/base_basic_pbr.glb',
  '/3d/home_white_5_day/base_basic_pbr.glb': '/3d/Home white 5 day/base_basic_pbr.glb',
  '/3d/Highway_overpass/base_basic_pbr.glb': '/3d/Highway_overpass/base_basic_pbr.glb',
  '/3d/base_basic_pbr.glb': '/3d/base_basic_pbr.glb',
};

function stripQuery(url: string): string {
  return url.split('?')[0];
}

function getQuery(url: string): string {
  const idx = url.indexOf('?');
  return idx >= 0 ? url.slice(idx) : '';
}

function findNormalizedFolderMatches(cleanUrl: string, targetFiles: string[]): string[] {
  const parts = cleanUrl.split('/');
  if (parts.length < 4 || parts[1] !== '3d') return [];
  const folderNorm = normalizeFolderKey(parts[2]);
  const found: string[] = [];
  for (const file of targetFiles) {
    const matches = availableAssetsByNormKey.get(`${folderNorm}/${file.toLowerCase()}`);
    if (matches) found.push(...matches);
  }
  return found;
}

/**
 * Resolves GLB candidates in strict quality order with zero 404s:
 * 1. Local base_basic_pbr.glb (fastest, if present in public/3d/)
 * 2. Original >10MB base_basic_pbr.glb straight from ozartur/Metal-Racing on GitHub Raw (CORS-enabled)
 * 3. Local color-normalized base_basic_shaded.glb (instant offline fallback)
 */
export function resolveGlbCandidates(url: string): string[] {
  const clean = stripQuery(url);
  const query = getQuery(url);
  const ordered = new Set<string>();

  const pushIfLocalExists = (candidate: string) => {
    if (availableAssetSet.has(candidate)) ordered.add(candidate + query);
  };

  // Non-/3d/ URLs pass through unchanged
  if (!clean.startsWith('/3d/')) return [url];

  const parts = clean.split('/');
  const requestedFile = parts[parts.length - 1];
  const wantsShaded = requestedFile.toLowerCase().includes('shaded');

  // Explicit shaded request uses local shaded first
  if (wantsShaded) {
    pushIfLocalExists(clean);
  }

  // 1. Prefer any local PBR asset first (zero network overhead)
  const mapped = GLB_ALIAS_MAP[clean] ?? [];
  for (const candidate of mapped) {
    if (candidate.toLowerCase().includes('pbr')) pushIfLocalExists(candidate);
  }
  if (!wantsShaded) {
    pushIfLocalExists(clean);
  }
  for (const candidate of findNormalizedFolderMatches(clean, [requestedFile, 'base_basic_pbr.glb'])) {
    if (candidate.toLowerCase().includes('pbr')) pushIfLocalExists(candidate);
  }

  // 2. If no local PBR exists, pull the exact original PBR GLB from the GitHub repo
  const hasLocalPbr = Array.from(ordered).some((c) => c.toLowerCase().includes('pbr'));
  if (!wantsShaded && !hasLocalPbr) {
    const remotePath = REMOTE_PBR_MAP[clean];
    if (remotePath) {
      ordered.add(`${REMOTE_GITHUB_RAW_BASE}${remotePath}`);
    }
  }

  // 3. Always include local shaded GLB fallback
  for (const candidate of mapped) {
    if (candidate.toLowerCase().includes('shaded')) pushIfLocalExists(candidate);
  }
  for (const candidate of findNormalizedFolderMatches(clean, ['base_basic_shaded.glb'])) {
    pushIfLocalExists(candidate);
  }

  return Array.from(ordered);
}

export function hasGlbAsset(url: string): boolean {
  return resolveGlbCandidates(url).length > 0;
}

export function resolveEmissiveCandidates(urls: string[]): string[] {
  const ordered = new Set<string>();
  const pushIfExists = (candidate: string) => {
    if (availableAssetSet.has(candidate)) ordered.add(candidate);
  };

  for (const rawUrl of urls) {
    const clean = stripQuery(rawUrl);
    if (!clean.startsWith('/3d/')) {
      ordered.add(rawUrl);
      continue;
    }
    pushIfExists(clean);
    for (const candidate of findNormalizedFolderMatches(clean, ['texture_emissive.png'])) {
      pushIfExists(candidate);
    }
  }

  return Array.from(ordered);
}

// Single shared Draco + GLTF + Texture loader pool across the entire app
let sharedDracoLoader: DRACOLoader | null = null;
let sharedGltfLoader: GLTFLoader | null = null;
let sharedTexLoader: THREE.TextureLoader | null = null;

export function getSharedDracoLoader(): DRACOLoader {
  if (!sharedDracoLoader) {
    sharedDracoLoader = new DRACOLoader();
    sharedDracoLoader.setDecoderPath('/draco/');
    sharedDracoLoader.preload();
  }
  return sharedDracoLoader;
}

export function getSharedGltfLoader(): GLTFLoader {
  if (!sharedGltfLoader) {
    const manager = new THREE.LoadingManager();
    // Fix .gltf assets whose external image URIs reference a missing "textures/" subfolder
    // (e.g., public/3d/tree_small/tree_small_02_1k.gltf -> flat files in /3d/tree_small/)
    manager.setURLModifier((url) => {
      try {
        const decoded = decodeURI(url);
        if (decoded.startsWith('/3d/') && !availableAssetSet.has(stripQuery(decoded))) {
          const withoutTexturesSubdir = decoded.replace('/textures/', '/');
          if (availableAssetSet.has(stripQuery(withoutTexturesSubdir))) {
            return encodeURI(withoutTexturesSubdir);
          }
        }
      } catch {
        // Leave URL unchanged if decode fails
      }
      return url;
    });

    sharedGltfLoader = new GLTFLoader(manager);
    sharedGltfLoader.setCrossOrigin('anonymous');
    sharedGltfLoader.setDRACOLoader(getSharedDracoLoader());
  }
  return sharedGltfLoader;
}

export function getSharedTextureLoader(): THREE.TextureLoader {
  if (!sharedTexLoader) {
    sharedTexLoader = new THREE.TextureLoader();
  }
  return sharedTexLoader;
}

function isNearBlackColor(color: THREE.Color): boolean {
  return color.r <= 0.02 && color.g <= 0.02 && color.b <= 0.02;
}

/**
 * Fixes colors and PBR channel wiring on imported GLB/GLTF materials:
 * - Promotes `base_basic_shaded.glb` albedo from `emissiveMap` (with black baseColorFactor) to `map` + white base color
 *   so lighting, shadows, paint recoloring, and separate `texture_emissive.png` glow maps all work accurately.
 * - Enforces SRGBColorSpace on color/albedo/emissive maps and linear NoColorSpace on normal/roughness/metalness/ao maps.
 * - Applies crisp anisotropic filtering for grazing camera angles.
 */
export function normalizeGlbSceneMaterials(
  scene: THREE.Object3D,
  options?: {
    maxAnisotropy?: number;
    maxTextureSize?: number;
  },
): void {
  const maxAniso = options?.maxAnisotropy ?? 4;
  const maxTexSize = options?.maxTextureSize ?? getActiveGraphicsSettings().maxGlbTextureSize;

  scene.traverse((obj) => {
    if (!(obj as THREE.Mesh).isMesh) return;
    const mesh = obj as THREE.Mesh;
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];

    for (const rawMat of mats) {
      if (!(rawMat instanceof THREE.MeshStandardMaterial)) continue;

      // Detect `base_basic_shaded.glb` exports: albedo stored inside emissiveMap while baseColorFactor is [0,0,0,1]
      const isShadedAlbedoInEmissive =
        !rawMat.map &&
        Boolean(rawMat.emissiveMap) &&
        !rawMat.normalMap &&
        !rawMat.roughnessMap &&
        !rawMat.metalnessMap &&
        isNearBlackColor(rawMat.color);

      if (isShadedAlbedoInEmissive && rawMat.emissiveMap) {
        rawMat.map = rawMat.emissiveMap;
        rawMat.color.setHex(0xffffff);
        rawMat.emissiveMap = null;
        rawMat.emissive.setHex(0x000000);
        rawMat.emissiveIntensity = 0;
        rawMat.roughness = 0.72;
        rawMat.metalness = 0.08;
      }

      if (rawMat.map) {
        rawMat.map.colorSpace = THREE.SRGBColorSpace;
        rawMat.map.anisotropy = Math.max(rawMat.map.anisotropy || 1, maxAniso);
        rawMat.map.needsUpdate = true;
      }
      if (rawMat.emissiveMap) {
        rawMat.emissiveMap.colorSpace = THREE.SRGBColorSpace;
        rawMat.emissiveMap.anisotropy = Math.max(rawMat.emissiveMap.anisotropy || 1, maxAniso);
        rawMat.emissiveMap.needsUpdate = true;
      }
      if (rawMat.normalMap) {
        rawMat.normalMap.colorSpace = THREE.NoColorSpace;
        rawMat.normalMap.anisotropy = Math.max(rawMat.normalMap.anisotropy || 1, Math.min(4, maxAniso));
        rawMat.normalMap.needsUpdate = true;
      }
      if (rawMat.roughnessMap) {
        rawMat.roughnessMap.colorSpace = THREE.NoColorSpace;
        rawMat.roughnessMap.needsUpdate = true;
      }
      if (rawMat.metalnessMap) {
        rawMat.metalnessMap.colorSpace = THREE.NoColorSpace;
        rawMat.metalnessMap.needsUpdate = true;
      }
      if (rawMat.aoMap) {
        rawMat.aoMap.colorSpace = THREE.NoColorSpace;
        rawMat.aoMap.needsUpdate = true;
      }

      if (maxTexSize < 2048) {
        downscaleMaterialTextures(rawMat, maxTexSize);
      }

      rawMat.needsUpdate = true;
    }
  });
}

const glbSceneCache = new Map<string, Promise<THREE.Group | null>>();
const glbEmissiveCache = new Map<string, Promise<THREE.Texture | null>>();
const warnedMissingUrls = new Set<string>();

let activeGlbLoads = 0;
const MAX_CONCURRENT_GLB_LOADS = 4;
const glbLoadQueue: Array<() => void> = [];

function pumpGlbQueue(): void {
  while (activeGlbLoads < MAX_CONCURRENT_GLB_LOADS && glbLoadQueue.length > 0) {
    const start = glbLoadQueue.shift();
    if (!start) break;
    activeGlbLoads += 1;
    start();
  }
}

function loadSingleGlb(url: string): Promise<THREE.Group | null> {
  return new Promise((resolve) => {
    const run = () => {
      getSharedGltfLoader().load(
        encodeURI(url),
        (gltf) => {
          normalizeGlbSceneMaterials(gltf.scene);
          resolve(gltf.scene);
          activeGlbLoads = Math.max(0, activeGlbLoads - 1);
          // Yield one frame so Chrome paints UI & responds to clicks between heavy GLB decodes
          window.setTimeout(pumpGlbQueue, 16);
        },
        undefined,
        (err) => {
          console.warn(`[Metal Racing] Failed to load GLB ${url}:`, err);
          resolve(null);
          activeGlbLoads = Math.max(0, activeGlbLoads - 1);
          window.setTimeout(pumpGlbQueue, 16);
        },
      );
    };
    glbLoadQueue.push(run);
    pumpGlbQueue();
  });
}

export function loadGlbSceneOnce(url: string): Promise<THREE.Group | null> {
  const candidates = resolveGlbCandidates(url);
  if (candidates.length === 0) {
    if (!warnedMissingUrls.has(url)) {
      warnedMissingUrls.add(url);
      console.info(`[Metal Racing] Optional 3D asset not yet present in public/3d/: ${url} (using procedural fallback)`);
    }
    return Promise.resolve(null);
  }

  const cacheKey = candidates.join('|');
  const existing = glbSceneCache.get(cacheKey);
  if (existing) return existing;

  const promise = (async () => {
    for (const candidate of candidates) {
      const scene = await loadSingleGlb(candidate);
      if (scene) return scene;
    }
    return null;
  })();
  glbSceneCache.set(cacheKey, promise);
  return promise;
}

export function whenGlbAssetsReady(urls: string[]): Promise<void> {
  return Promise.all(urls.map((u) => loadGlbSceneOnce(u).catch(() => null))).then(() => undefined);
}

export function loadFirstEmissiveTexture(urls: string[]): Promise<THREE.Texture | null> {
  const candidates = resolveEmissiveCandidates(urls);
  if (candidates.length === 0) return Promise.resolve(null);

  const cacheKey = candidates.join('|');
  const existing = glbEmissiveCache.get(cacheKey);
  if (existing) return existing;

  const promise = (async () => {
    for (const url of candidates) {
      const tex = await new Promise<THREE.Texture | null>((resolve) => {
        getSharedTextureLoader().load(
          encodeURI(url),
          (loaded) => {
            loaded.flipY = false;
            loaded.colorSpace = THREE.SRGBColorSpace;
            loaded.anisotropy = 4;
            loaded.needsUpdate = true;
            resolve(loaded);
          },
          undefined,
          () => resolve(null),
        );
      });
      if (tex) return tex;
    }
    return null;
  })();

  glbEmissiveCache.set(cacheKey, promise);
  return promise;
}
