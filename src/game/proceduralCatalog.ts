import * as THREE from 'three';
import * as gameModels from './models';
import * as roadProps from './realisticProps';
import * as roadAssets from './realisticRoadAssets';
import * as roadSigns from './realisticSigns';
import * as gantryMod from './realisticGantry';
import { loadOverpassPreviewGroup } from './highwayOverpass';
import { getAvailable3dAssets, resolveGlbCandidates } from './glbLoader';
import { ProceduralTextures } from './textures';

export type ProceduralAssetCategory =
  | 'terrain_rock'
  | 'terra'
  | 'luna'
  | 'mars'
  | 'kronos'
  | 'road_prop'
  | 'sign_gantry'
  | 'vehicle_threat'
  | 'pickup_fx';

export type ProceduralGlbStatus = 'procedural_only' | 'fallback_no_glb' | 'auto_detected';

export type ResolvedGlbState = 'bound_local' | 'bound_remote' | 'drop_detected' | 'missing';

export interface ResolvedGlbInfo {
  state: ResolvedGlbState;
  hasGlb: boolean;
  resolvedUrl: string | null;
  candidates: string[];
  isRemote: boolean;
}

export interface ProceduralAssetEntry {
  id: string;
  nameUk: string;
  nameEn: string;
  category: ProceduralAssetCategory;
  status: ProceduralGlbStatus;
  /** Exact GLB URL already wired in game code (if any). */
  boundGlbUrl?: string;
  sourceFile: string;
  builderName: string;
  suggestedGlbPath: string;
  whereUsedUk: string;
  whereUsedEn: string;
  descriptionUk: string;
  descriptionEn: string;
  geometryHint: string;
  buildPreview: (textures: ProceduralTextures) => THREE.Object3D;
  /** Loads the exact in-game GLB template (with PBR materials, emissive masks, alpha cutouts). */
  loadGameAsset?: () => Promise<THREE.Object3D | null>;
}

export function suggestedPathToUrl(suggestedGlbPath: string): string {
  return suggestedGlbPath.replace(/^public/, '').replace(/^([^/])/, '/$1');
}

/**
 * Checks the REAL project filesystem (`virtual:3d-assets`) + `REMOTE_PBR_MAP`
 * via `glbLoader.resolveGlbCandidates` — zero guessing.
 */
export function resolveCatalogGlbInfo(entry: ProceduralAssetEntry): ResolvedGlbInfo {
  const localAssets = new Set(getAvailable3dAssets());

  if (entry.boundGlbUrl) {
    const candidates = resolveGlbCandidates(entry.boundGlbUrl, { preferPbr: true });
    const localPbrHit = candidates.find((c) => localAssets.has(c) && c.toLowerCase().includes('pbr'));
    if (localPbrHit) {
      return {
        state: 'bound_local',
        hasGlb: true,
        resolvedUrl: localPbrHit,
        candidates,
        isRemote: false,
      };
    }
    const remoteHit = candidates.find((c) => c.startsWith('http'));
    if (remoteHit) {
      return {
        state: 'bound_remote',
        hasGlb: true,
        resolvedUrl: remoteHit,
        candidates,
        isRemote: true,
      };
    }
    const localHit = candidates.find((c) => localAssets.has(c));
    if (localHit) {
      return {
        state: 'bound_local',
        hasGlb: true,
        resolvedUrl: localHit,
        candidates,
        isRemote: false,
      };
    }
    if (candidates.length > 0) {
      return {
        state: 'bound_local',
        hasGlb: true,
        resolvedUrl: candidates[0],
        candidates,
        isRemote: false,
      };
    }
  }

  // Check if user already dropped a GLB file at the suggested target path
  const targetUrl = suggestedPathToUrl(entry.suggestedGlbPath);
  const dropCandidates = resolveGlbCandidates(targetUrl, { preferPbr: true });
  const dropLocal = dropCandidates.find((c) => localAssets.has(c));
  if (dropLocal) {
    return {
      state: 'drop_detected',
      hasGlb: true,
      resolvedUrl: dropLocal,
      candidates: dropCandidates,
      isRemote: false,
    };
  }

  return {
    state: 'missing',
    hasGlb: false,
    resolvedUrl: null,
    candidates: [],
    isRemote: false,
  };
}

/**
 * Live HTTP check for newly dropped files on disk while the dev server is already running.
 * Rejects Vite's text/html SPA fallback so it never reports false positives.
 */
export async function probeGlbUrlExists(url: string): Promise<boolean> {
  try {
    const res = await fetch(url, { method: 'HEAD', cache: 'no-store' });
    if (!res.ok) return false;
    const ct = (res.headers.get('content-type') || '').toLowerCase();
    if (ct.includes('text/html')) return false;
    return true;
  } catch {
    return false;
  }
}

export interface ProceduralCategoryMeta {
  id: ProceduralAssetCategory;
  labelUk: string;
  labelEn: string;
  accent: string;
}

export const PROCEDURAL_CATEGORIES: ProceduralCategoryMeta[] = [
  { id: 'terrain_rock', labelUk: 'Скелі', labelEn: 'Rocks', accent: '#f97316' },
  { id: 'terra', labelUk: 'Terra', labelEn: 'Terra', accent: '#22d3ee' },
  { id: 'luna', labelUk: 'Luna', labelEn: 'Luna', accent: '#a855f7' },
  { id: 'mars', labelUk: 'Ares IV', labelEn: 'Ares IV', accent: '#ef4444' },
  { id: 'kronos', labelUk: 'Kronos', labelEn: 'Kronos', accent: '#fbbf24' },
  { id: 'road_prop', labelUk: 'Декор', labelEn: 'Props', accent: '#10b981' },
  { id: 'sign_gantry', labelUk: 'Знаки', labelEn: 'Signs', accent: '#38bdf8' },
  { id: 'vehicle_threat', labelUk: 'Техніка', labelEn: 'Units', accent: '#f43f5e' },
  { id: 'pickup_fx', labelUk: 'Пікапи', labelEn: 'FX/Items', accent: '#eab308' },
];

/** Extracts a THREE.Object3D cleanly whether a builder returns a Group or { group / root }. */
function extractObject3D(result: unknown): THREE.Object3D | null {
  if (!result) return null;
  if (result instanceof THREE.Object3D) return result;
  if (typeof result === 'object') {
    const rec = result as Record<string, unknown>;
    if (rec.root instanceof THREE.Object3D) return rec.root;
    if (rec.group instanceof THREE.Object3D) return rec.group;
    if (rec.mesh instanceof THREE.Object3D) return rec.mesh;
  }
  return null;
}

export interface PreviewAnimHandles {
  ventRotors?: THREE.Group[];
  generatorCores?: THREE.Mesh[];
  kronosRotors?: THREE.Group[];
  hazardStrobes?: Array<{
    coreMat: THREE.MeshBasicMaterial;
    lensMat: THREE.MeshPhysicalMaterial;
    isAmber: boolean;
    phase: number;
  }>;
}

function attachPreviewAnim(obj: THREE.Object3D, handles: PreviewAnimHandles): THREE.Object3D {
  obj.userData.previewAnim = handles;
  return obj;
}

function assemblePartsTemplateGroup(
  parts: Array<{ geometry: THREE.BufferGeometry; material: THREE.Material; localMatrix: THREE.Matrix4 }> | null,
  groupName: string,
): THREE.Group | null {
  if (!parts || parts.length === 0) return null;
  const group = new THREE.Group();
  group.name = groupName;
  for (const part of parts) {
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

async function loadGrassTuftPreviewGroup(): Promise<THREE.Group | null> {
  const tufts = await gameModels.loadGrassTuftTemplates();
  if (!tufts || tufts.length === 0) return null;
  const group = new THREE.Group();
  group.name = 'grass_medium_game_tufts';
  const count = Math.min(tufts.length, 5);
  tufts.slice(0, count).forEach((t, idx) => {
    const mesh = new THREE.Mesh(t.geometry, t.material);
    mesh.userData.sharedGeometry = true;
    mesh.userData.sharedMaterial = true;
    mesh.castShadow = false;
    mesh.receiveShadow = true;
    const angle = (idx / Math.max(1, count)) * Math.PI * 2;
    const dist = idx === 0 ? 0 : 0.42;
    mesh.position.set(Math.cos(angle) * dist, 0, Math.sin(angle) * dist);
    mesh.rotation.y = idx * 1.25;
    group.add(mesh);
  });
  return group;
}

function emptyFallbackGroup(name: string): THREE.Group {
  const g = new THREE.Group();
  g.name = name;
  return g;
}

const KNOWN_PROCEDURAL_CATALOG: ProceduralAssetEntry[] = [
  // ── TERRAIN & ROCKS (including screenshot #2) ─────────────────────────────
  {
    id: 'chem_vi_capped_spire',
    nameUk: 'Скельна колона з шапочкою',
    nameEn: 'Capped Canyon Spire',
    category: 'terrain_rock',
    status: 'fallback_no_glb',
    boundGlbUrl: '/3d/CAPPED CANYON SPIRE/base_basic_pbr.glb',
    sourceFile: 'src/game/track.ts (L9348)',
    builderName: 'loadCappedCanyonSpireTemplate',
    suggestedGlbPath: 'public/3d/CAPPED CANYON SPIRE/base_basic_pbr.glb',
    whereUsedUk: 'Chem VI та стандартні каньйонні/індустріальні траси Terra.',
    whereUsedEn: 'Chem VI and default canyon/industrial Terra circuits.',
    descriptionUk:
      'Підключено реальну GLB-модель через InstancedMesh із миттєвим процедурним резервом під час завантаження.',
    descriptionEn:
      'Wired to the real GLB via InstancedMesh with instant procedural fallback while loading.',
    geometryHint: 'GLB: CAPPED CANYON SPIRE/base_basic_pbr.glb',
    buildPreview: () => emptyFallbackGroup('chem_vi_capped_spire'),
    loadGameAsset: async () =>
      assemblePartsTemplateGroup(
        await gameModels.loadCappedCanyonSpireTemplate(true),
        'capped_canyon_spire_game_asset',
      ),
  },
  {
    id: 'glacius_ice_spire_cluster',
    nameUk: 'Кластер крижаних шпилів',
    nameEn: 'Glacial Ice Spire Cluster',
    category: 'terrain_rock',
    status: 'fallback_no_glb',
    boundGlbUrl: '/3d/GLACIAL ICE SPIRE CLUSTER/base_basic_pbr.glb',
    sourceFile: 'src/game/track.ts (L9321)',
    builderName: 'loadGlacialIceSpireTemplate',
    suggestedGlbPath: 'public/3d/GLACIAL ICE SPIRE CLUSTER/base_basic_pbr.glb',
    whereUsedUk: 'Сектори Glacius-VII та зимові гірські траси.',
    whereUsedEn: 'Glacius-VII sectors and alpine snow circuits.',
    descriptionUk:
      'Підключено реальну GLB-модель з окремою emissive-маскою кристалів через InstancedMesh із процедурним резервом.',
    descriptionEn:
      'Wired to the real GLB with dedicated crystal emissive mask via InstancedMesh and procedural fallback.',
    geometryHint: 'GLB: GLACIAL ICE SPIRE CLUSTER/base_basic_pbr.glb (+ emissive)',
    buildPreview: () => emptyFallbackGroup('glacius_ice_spire_cluster'),
    loadGameAsset: async () =>
      assemblePartsTemplateGroup(
        await gameModels.loadGlacialIceSpireTemplate(true),
        'glacial_ice_spire_game_asset',
      ),
  },
  {
    id: 'lunar_crater_shard',
    nameUk: 'Місячний уламок кратера',
    nameEn: 'Lunar Crater Shard',
    category: 'terrain_rock',
    status: 'fallback_no_glb',
    boundGlbUrl: '/3d/LUNAR CRATER SHARD/base_basic_pbr.glb',
    sourceFile: 'src/game/track.ts (L9144)',
    builderName: 'loadLunarCraterShardTemplate',
    suggestedGlbPath: 'public/3d/LUNAR CRATER SHARD/base_basic_pbr.glb',
    whereUsedUk: 'Luna-IX (рівнини mare_dunes).',
    whereUsedEn: 'Luna-IX (mare_dunes tracks).',
    descriptionUk:
      'Підключено реальну GLB-модель з emissive-маскою кристалів через InstancedMesh із процедурним резервом.',
    descriptionEn:
      'Wired to the real GLB with emissive facet mask via InstancedMesh and procedural fallback.',
    geometryHint: 'GLB: LUNAR CRATER SHARD/base_basic_pbr.glb (+ emissive)',
    buildPreview: () => emptyFallbackGroup('lunar_crater_shard'),
    loadGameAsset: async () =>
      assemblePartsTemplateGroup(
        await gameModels.loadLunarCraterShardTemplate(true),
        'lunar_crater_shard_game_asset',
      ),
  },
  {
    id: 'cliff_monolith_rig',
    nameUk: 'Скельний моноліт-уступ',
    nameEn: 'Cliff Monolith Rig',
    category: 'terrain_rock',
    status: 'fallback_no_glb',
    boundGlbUrl: '/3d/CLIFF MONOLITH RIG/base_basic_pbr.glb',
    sourceFile: 'src/game/models.ts',
    builderName: 'loadCliffMonolithTemplate',
    suggestedGlbPath: 'public/3d/CLIFF MONOLITH RIG/base_basic_pbr.glb',
    whereUsedUk: 'Basalt Cliffs, Saguaro Dunes та Pine Hollow (усі денні й нічні версії Terra Prime).',
    whereUsedEn: 'Basalt Cliffs, Saguaro Dunes, and Pine Hollow (day & night Terra Prime tracks).',
    descriptionUk:
      'Підключено реальну GLB-модель через InstancedMesh із миттєвим процедурним резервом під час завантаження.',
    descriptionEn:
      'Wired to the real GLB via InstancedMesh with instant procedural fallback while loading.',
    geometryHint: 'GLB: CLIFF MONOLITH RIG/base_basic_pbr.glb',
    buildPreview: () => gameModels.buildCliffMonolithRig(0x451c14, 0x6b2f20, 0xf59e0b, false, 0.85, 2),
    loadGameAsset: async () =>
      assemblePartsTemplateGroup(
        await gameModels.loadCliffMonolithTemplate(true),
        'cliff_monolith_game_asset',
      ),
  },

  // ── TERRA PROPS & BUILDINGS ───────────────────────────────────────────────
  {
    id: 'floodlight_tower',
    nameUk: 'Прожекторна щогла (GLB)',
    nameEn: 'Floodlight Tower (GLB)',
    category: 'terra',
    status: 'fallback_no_glb',
    boundGlbUrl: '/3d/FLOODLIGHT TOWER/base_basic_pbr.glb',
    sourceFile: 'src/game/models.ts',
    builderName: 'buildFloodlightTower',
    suggestedGlbPath: 'public/3d/FLOODLIGHT TOWER/base_basic_pbr.glb',
    whereUsedUk: 'Старти/фініші, повороти та індустріальні сектори Terra.',
    whereUsedEn: 'Start/finish zones, corners, and industrial Terra circuits.',
    descriptionUk:
      'Підключено реальну GLB-модель прожекторної щогли (4.58MB shaded / 9.93MB PBR + texture_emissive.png локально) із спрямованим до траси світловим променем і плямою на асфальті.',
    descriptionEn:
      'Bound to real FLOODLIGHT TOWER GLB (4.58MB shaded / 9.93MB PBR + texture_emissive.png local) with forward-aimed volumetric floodlight beam and road pool.',
    geometryHint: 'GLB: FLOODLIGHT TOWER (shaded/PBR + emissive local)',
    buildPreview: (tex) => gameModels.buildFloodlightTower(0xf59e0b, tex, true, 'standard'),
  },
  {
    id: 'floodlight_tower_cp',
    nameUk: 'Стадіонна щогла CP (GLB)',
    nameEn: 'Floodlight Tower CP (GLB)',
    category: 'terra',
    status: 'fallback_no_glb',
    boundGlbUrl: '/3d/FLOODLIGHT TOWER CP/base_basic_pbr.glb',
    sourceFile: 'src/game/models.ts',
    builderName: 'buildFloodlightTower (cp)',
    suggestedGlbPath: 'public/3d/FLOODLIGHT TOWER CP/base_basic_pbr.glb',
    whereUsedUk: 'Старти/фініші та контрольні сектори трас (чергується зі стандартною щоглою).',
    whereUsedEn: 'Checkpoints and track straights (alternates with standard floodlight mast).',
    descriptionUk:
      'Підключено GLB-модель стадіонної щогли CP (6.48MB shaded + 161KB emissive локально / PBR з GitHub Raw на ultra, 16.5 м) із широким світловим променем і плямою на дорозі.',
    descriptionEn:
      'Bound to FLOODLIGHT TOWER CP GLB (6.48MB shaded + 161KB emissive local / remote PBR on ultra, 16.5m) with wide forward stadium floodlight beam and road pool.',
    geometryHint: 'GLB: FLOODLIGHT TOWER CP (PBR + emissive)',
    buildPreview: (tex) => gameModels.buildFloodlightTower(0xf59e0b, tex, true, 'cp'),
  },
  {
    id: 'spectator_grandstand',
    nameUk: 'Трибуна для глядачів (GLB)',
    nameEn: 'Spectator Grandstand (GLB)',
    category: 'terra',
    status: 'fallback_no_glb',
    boundGlbUrl: '/3d/SPECTATOR GRANDSTAND/base_basic_pbr.glb',
    sourceFile: 'src/game/models.ts',
    builderName: 'buildSpectatorGrandstand',
    suggestedGlbPath: 'public/3d/SPECTATOR GRANDSTAND/base_basic_pbr.glb',
    whereUsedUk: 'Стартова пряма та головні арени Terra.',
    whereUsedEn: 'Start/finish straight and main Terra arenas.',
    descriptionUk:
      'Прив’язана до реального GLB (GitHub Raw PBR + локальний shaded fallback + texture_emissive.png). Розвернута передом (+Z) до траси на обох боках стартової прямої.',
    descriptionEn:
      'Bound to real GLB (GitHub Raw PBR + local shaded fallback + texture_emissive.png). Oriented forward (+Z) toward the road on both sides of the start straight.',
    geometryHint: 'GLB: public/3d/SPECTATOR GRANDSTAND/base_basic_pbr.glb',
    buildPreview: (tex) => gameModels.buildSpectatorGrandstand(0xf59e0b, tex, true),
  },
  {
    id: 'fuel_tank_complex',
    nameUk: 'Паливний комплекс (GLB)',
    nameEn: 'Fuel Tank Complex (GLB)',
    category: 'terra',
    status: 'fallback_no_glb',
    boundGlbUrl: '/3d/FUEL TANK COMPLEX/base_basic_pbr.glb',
    sourceFile: 'src/game/models.ts',
    builderName: 'buildFuelTankComplex',
    suggestedGlbPath: 'public/3d/FUEL TANK COMPLEX/base_basic_pbr.glb',
    whereUsedUk: 'Chem VI та промислові траси Terra.',
    whereUsedEn: 'Chem VI and Terra industrial tracks.',
    descriptionUk:
      'Прив’язаний до текстурованого GLB (локальний 4.79 МБ shaded на low/med/high, GitHub Raw PBR на ultra + texture_emissive.png). Спільна геометрія/матеріал, без cast/receive shadow, автозменшення текстур.',
    descriptionEn:
      'Bound to textured GLB (local 4.79 MB shaded on low/med/high, GitHub Raw PBR on ultra + texture_emissive.png). Shared geometry/material, no cast/receive shadow, auto texture downscaling.',
    geometryHint: 'GLB: public/3d/FUEL TANK COMPLEX/base_basic_pbr.glb',
    buildPreview: (tex) => gameModels.buildFuelTankComplex(0xf59e0b, tex, true),
  },
  {
    id: 'comms_tower',
    nameUk: 'Вежа зв’язку (GLB)',
    nameEn: 'Comms Tower (GLB)',
    category: 'terra',
    status: 'fallback_no_glb',
    boundGlbUrl: '/3d/COMMS TOWER/base_basic_pbr.glb',
    sourceFile: 'src/game/models.ts',
    builderName: 'buildCommsTower',
    suggestedGlbPath: 'public/3d/COMMS TOWER/base_basic_pbr.glb',
    whereUsedUk: 'Пагорби й узбіччя більшості секторів.',
    whereUsedEn: 'Ridges and roadsides across most sectors.',
    descriptionUk:
      'Прив’язана до реального GLB (84 м у пропорційному масштабі W×H×D, база ~18.4×18.4 м, локальний 6.33 МБ shaded на low/med/high, GitHub Raw PBR на ultra). Додано миготливі червоні маячки й блакитні LED-стійки без PointLight.',
    descriptionEn:
      'Bound to real GLB (84 m uniform W×H×D scale, ~18.4×18.4 m base, local 6.33 MB shaded on low/med/high, GitHub Raw PBR on ultra). Added blinking red beacons and cyan leg LEDs with zero PointLights.',
    geometryHint: 'GLB: public/3d/COMMS TOWER/base_basic_pbr.glb',
    buildPreview: (tex) => gameModels.buildCommsTower(0x22d3ee, tex).group,
  },
  {
    id: 'ventilation_shaft',
    nameUk: 'Вентиляційна шахта (GLB)',
    nameEn: 'Ventilation Shaft (GLB)',
    category: 'terra',
    status: 'fallback_no_glb',
    boundGlbUrl: '/3d/VENTILATION SHAFT/base_basic_pbr.glb',
    sourceFile: 'src/game/models.ts',
    builderName: 'buildVentilationShaft',
    suggestedGlbPath: 'public/3d/VENTILATION SHAFT/base_basic_pbr.glb',
    whereUsedUk: 'Промзони, тунелі та підземні бази.',
    whereUsedEn: 'Industrial zones, tunnels, and bunker tracks.',
    descriptionUk:
      'Прив’язана до реального GLB (9.8 м, обидва вентиляторні отвори розвернуто +Z до траси, локальний 6.22 МБ shaded на low/med/high, GitHub Raw PBR на ultra). Додано бурштинові й блакитні індикатори.',
    descriptionEn:
      'Bound to real GLB (9.8 m, both fan vents oriented +Z toward road, local 6.22 MB shaded on low/med/high, GitHub Raw PBR on ultra). Added amber and cyan indicator lights.',
    geometryHint: 'GLB: public/3d/VENTILATION SHAFT/base_basic_pbr.glb',
    buildPreview: (tex) => {
      const built = gameModels.buildVentilationShaft(0xf97316, tex);
      return attachPreviewAnim(built.group, { ventRotors: [built.rotor] });
    },
  },
  {
    id: 'power_generator',
    nameUk: 'Енергогенератор',
    nameEn: 'Power Generator',
    category: 'terra',
    status: 'fallback_no_glb',
    boundGlbUrl: '/3d/POWER GENERATOR/base_basic_pbr.glb',
    sourceFile: 'src/game/models.ts',
    builderName: 'buildPowerGenerator',
    suggestedGlbPath: 'public/3d/POWER GENERATOR/base_basic_pbr.glb',
    whereUsedUk: 'Промзони Terra та наукові сектори.',
    whereUsedEn: 'Terra industrial zones and research sectors.',
    descriptionUk:
      'Підключено реальний GLB (9.0 м, локальний 6.48 МБ shaded + texture_emissive на low/med/high, GitHub Raw PBR на ultra). Додано анімоване електричне плазмове ядро з блискавками всередині.',
    descriptionEn:
      'Bound to real GLB (9.0 m, local 6.48 MB shaded + texture_emissive on low/med/high, GitHub Raw PBR on ultra). Added animated crackling electric plasma core inside.',
    geometryHint: 'GLB: public/3d/POWER GENERATOR/base_basic_pbr.glb',
    buildPreview: (tex) => {
      const built = gameModels.buildPowerGenerator(0x38bdf8, tex, true);
      return attachPreviewAnim(built.group, { generatorCores: [built.core] });
    },
  },
  {
    id: 'skyscraper_rig',
    nameUk: 'Хмарочос міста (Home 13/7/15)',
    nameEn: 'City Skyscraper (Home 13/7/15)',
    category: 'terra',
    status: 'fallback_no_glb',
    boundGlbUrl: '/3d/home_13_night/base_basic_pbr.glb',
    sourceFile: 'src/game/models.ts',
    builderName: 'buildSkyscraperRig',
    suggestedGlbPath: 'public/3d/home_13_night/base_basic_pbr.glb',
    whereUsedUk: 'Нічні та денні міста Terra (Home 13 Night, Home 7 Night, Home 15, Home white 5).',
    whereUsedEn: 'Terra night & day cities (Home 13 Night, Home 7 Night, Home 15, Home white 5).',
    descriptionUk:
      'Вже підключений до реальних GLB-будівель (Home 13 Night, Home 7 Night, Home 15 office building, Home white 5 day). Процедурна коробка використовується лише як резерв до завантаження.',
    descriptionEn:
      'Already wired to real GLB buildings (Home 13 Night, Home 7 Night, Home 15 office building, Home white 5 day). Procedural box is fallback only.',
    geometryHint: 'GLB: Home 13/7/15/white 5 (fallback: BoxGeometry)',
    buildPreview: () => gameModels.buildSkyscraperRig(0x22d3ee, true, 3, true).group,
  },
  {
    id: 'street_lamp_rig',
    nameUk: 'Вуличний ліхтар',
    nameEn: 'Street Lamp Post',
    category: 'terra',
    status: 'fallback_no_glb',
    boundGlbUrl: '/3d/STREET LAMP POST/base_basic_pbr.glb',
    sourceFile: 'src/game/models.ts',
    builderName: 'buildStreetLampRig',
    suggestedGlbPath: 'public/3d/STREET LAMP POST/base_basic_pbr.glb',
    whereUsedUk: 'Уздовж трас Terra та міських магістралей.',
    whereUsedEn: 'Along Terra circuits and urban highways.',
    descriptionUk:
      'Підключено реальну GLB-модель вуличного ліхтаря (20k трикутників, 3.39MB shaded / 7.41MB PBR локально). Процедурний стовп слугує лише резервом; кольорові ореоли та світлові плями збережено без додаткових PointLight.',
    descriptionEn:
      'Bound to real STREET LAMP POST GLB (20k tris, 3.39MB shaded / 7.41MB PBR local). Procedural pole is fallback only; colored optical halos and road pools preserved with zero extra PointLights.',
    geometryHint: 'GLB: STREET LAMP POST (shaded/PBR local, fallback: pole)',
    buildPreview: () => gameModels.buildStreetLampRig(0xfbbf24, true, false),
  },
  {
    id: 'forest_lantern_rig',
    nameUk: 'Лісовий ліхтар / маячок',
    nameEn: 'Forest Lantern Post',
    category: 'terra',
    status: 'fallback_no_glb',
    boundGlbUrl: '/3d/FOREST LANTERN POST/base_basic_pbr.glb',
    sourceFile: 'src/game/models.ts',
    builderName: 'buildForestLanternRig',
    suggestedGlbPath: 'public/3d/FOREST LANTERN POST/base_basic_pbr.glb',
    whereUsedUk: 'Лісові та альпійські траси (Pine Hollow, Mist Timberline).',
    whereUsedEn: 'Forest and alpine tracks (Pine Hollow, Mist Timberline).',
    descriptionUk:
      'Підключено реальну GLB-модель лісового ліхтаря (20k трикутників, 3.79MB shaded / 7.65MB PBR + texture_emissive.png локально). Світло спрямоване вниз під дашок без просвічування вгору.',
    descriptionEn:
      'Bound to real FOREST LANTERN POST GLB (20k tris, 3.79MB shaded / 7.65MB PBR + texture_emissive.png local). Downward-only glow anchored beneath the lantern cap.',
    geometryHint: 'GLB: FOREST LANTERN POST (shaded/PBR + emissive local)',
    buildPreview: () => gameModels.buildForestLanternRig(0xf59e0b),
  },
  {
    id: 'pine_tree_fallback',
    nameUk: 'Сосна (Pine Tree GLB)',
    nameEn: 'Pine Tree (GLB)',
    category: 'terra',
    status: 'fallback_no_glb',
    boundGlbUrl: '/3d/tree_small/pine_tree-v1.glb',
    sourceFile: 'src/game/models.ts',
    builderName: 'loadPineTreeTemplate',
    suggestedGlbPath: 'public/3d/tree_small/pine_tree-v1.glb',
    whereUsedUk: 'Лісові та снігові траси Terra / Glacius.',
    whereUsedEn: 'Forest and snowy Terra / Glacius circuits.',
    descriptionUk:
      'Вже має реальну локальну GLB-модель (public/3d/tree_small/pine_tree-v1.glb). Перемикач GLB / ПРОЦЕДУРНА нижче дозволяє порівняти її з резервною конусною ялинкою.',
    descriptionEn:
      'Already bound to local GLB (public/3d/tree_small/pine_tree-v1.glb). Use the GLB / Procedural toggle below to compare against the cone fallback.',
    geometryHint: 'GLB: pine_tree-v1.glb (fallback: ConeGeometry)',
    buildPreview: () => gameModels.buildPineTreeFallbackGroup(true, 1.0, 1),
    loadGameAsset: async () =>
      assemblePartsTemplateGroup(await gameModels.loadPineTreeTemplate(), 'pine_tree_game_asset'),
  },
  {
    id: 'cactus_rig',
    nameUk: 'Кактус Сагуаро (Cactus GLB)',
    nameEn: 'Saguaro Cactus (GLB)',
    category: 'terra',
    status: 'fallback_no_glb',
    boundGlbUrl: '/3d/\u0421actus/base_basic_pbr.glb',
    sourceFile: 'src/game/models.ts',
    builderName: 'loadSaguaroCactusTemplate',
    suggestedGlbPath: 'public/3d/Сactus/base_basic_pbr.glb',
    whereUsedUk: 'Пустельні траси Terra / Ares IV.',
    whereUsedEn: 'Desert tracks on Terra / Ares IV.',
    descriptionUk:
      'Прив’язаний до реального GLB (GitHub Raw: /3d/Сactus/base_basic_pbr.glb, кирилична «С»). Перемикач нижче дозволяє порівняти GLB-модель із процедурним запасним кактусом.',
    descriptionEn:
      'Bound to real GLB (GitHub Raw: /3d/Сactus/base_basic_pbr.glb, Cyrillic "С"). Toggle below to compare GLB vs procedural fallback.',
    geometryHint: 'GLB: Сactus/base_basic_pbr.glb (fallback: Cylinder)',
    buildPreview: () => gameModels.buildCactusRig(1.0, 2),
    loadGameAsset: async () =>
      assemblePartsTemplateGroup(
        await gameModels.loadSaguaroCactusTemplate(),
        'saguaro_cactus_game_asset',
      ),
  },
  {
    id: 'grass_medium_glb',
    nameUk: 'Трава узбіччя (Grass GLB)',
    nameEn: 'Roadside Grass (GLB)',
    category: 'terra',
    status: 'fallback_no_glb',
    boundGlbUrl: '/3d/grass_medium.glb',
    sourceFile: 'src/game/models.ts',
    builderName: 'loadGrassTuftTemplates',
    suggestedGlbPath: 'public/3d/grass_medium.glb',
    whereUsedUk: 'Узбіччя зелених та лісових трас Terra.',
    whereUsedEn: 'Roadsides of green and forest Terra circuits.',
    descriptionUk:
      'Локальна GLB-модель трави для заповнення газонів та узбіч через InstancedMesh.',
    descriptionEn: 'Local grass tuft GLB instanced along green Terra roadsides.',
    geometryHint: 'GLB: public/3d/grass_medium.glb',
    buildPreview: () => emptyFallbackGroup('grass_medium_glb'),
    loadGameAsset: () => loadGrassTuftPreviewGroup(),
  },
  {
    id: 'highway_overpass_glb',
    nameUk: 'Естакада / шляхопровід (GLB)',
    nameEn: 'Highway Overpass (GLB)',
    category: 'road_prop',
    status: 'fallback_no_glb',
    boundGlbUrl: '/3d/Highway_overpass/base_basic_pbr.glb',
    sourceFile: 'src/game/highwayOverpass.ts',
    builderName: 'loadOverpassPreviewGroup',
    suggestedGlbPath: 'public/3d/Highway_overpass/base_basic_pbr.glb',
    whereUsedUk: 'Міські та магістральні траси з естакадами.',
    whereUsedEn: 'City and highway circuits with elevated overpasses.',
    descriptionUk:
      'Реальна GLB-естакада, підключена замість процедурної коробки.',
    descriptionEn: 'Real GLB highway overpass replacing the procedural box fallback.',
    geometryHint: 'GLB: Highway_overpass/base_basic_pbr.glb (+ emissive)',
    buildPreview: () => emptyFallbackGroup('highway_overpass_glb'),
    loadGameAsset: () => loadOverpassPreviewGroup('pbr_glb'),
  },
  {
    id: 'magma_canyon_ares_glb',
    nameUk: 'Скелі Magma Canyon (Ares IV GLB)',
    nameEn: 'Magma Canyon Rocks (Ares IV GLB)',
    category: 'mars',
    status: 'fallback_no_glb',
    boundGlbUrl: '/3d/Magma_Canyon_Ares IV/base_basic_pbr.glb',
    sourceFile: 'src/game/models.ts',
    builderName: 'loadMagmaCanyonAresTemplate',
    suggestedGlbPath: 'public/3d/Magma_Canyon_Ares IV/base_basic_pbr.glb',
    whereUsedUk: 'Траси Ares IV (Olympus / Magma Canyon).',
    whereUsedEn: 'Ares IV tracks (Olympus / Magma Canyon).',
    descriptionUk:
      'Реальна GLB-скеля, що обрамляє коридори Ares IV.',
    descriptionEn: 'Real GLB canyon rock wall lining Ares IV corridors.',
    geometryHint: 'GLB: Magma_Canyon_Ares IV/base_basic_pbr.glb',
    buildPreview: () => emptyFallbackGroup('magma_canyon_ares_glb'),
    loadGameAsset: async () =>
      assemblePartsTemplateGroup(
        await gameModels.loadMagmaCanyonAresTemplate(true),
        'magma_canyon_ares_game_asset',
      ),
  },
  {
    id: 'diamond_ore_ares_glb',
    nameUk: 'Кристали Diamond Ore (Ares IV GLB)',
    nameEn: 'Diamond Ore Crystals (Ares IV GLB)',
    category: 'mars',
    status: 'fallback_no_glb',
    boundGlbUrl: '/3d/Diamond_for_Ares IV/base_basic_pbr.glb',
    sourceFile: 'src/game/models.ts',
    builderName: 'loadDiamondOreAresTemplate',
    suggestedGlbPath: 'public/3d/Diamond_for_Ares IV/base_basic_pbr.glb',
    whereUsedUk: 'Кристалічні каньйони Ares IV.',
    whereUsedEn: 'Crystal canyon sectors on Ares IV.',
    descriptionUk:
      'Реальна GLB-модель кристалічної руди Ares IV.',
    descriptionEn: 'Real GLB crystal ore cluster for Ares IV.',
    geometryHint: 'GLB: Diamond_for_Ares IV/base_basic_pbr.glb (+ emissive)',
    buildPreview: () => emptyFallbackGroup('diamond_ore_ares_glb'),
    loadGameAsset: async () =>
      assemblePartsTemplateGroup(
        await gameModels.loadDiamondOreAresTemplate(true),
        'diamond_ore_ares_game_asset',
      ),
  },

  // ── LUNA-IX PROPS ─────────────────────────────────────────────────────────
  {
    id: 'lunar_biodome',
    nameUk: 'Місячний біокупол',
    nameEn: 'Lunar Biodome',
    category: 'luna',
    status: 'fallback_no_glb',
    boundGlbUrl: '/3d/LUNAR BIODOME/base_basic_shaded.glb',
    sourceFile: 'src/game/models.ts',
    builderName: 'buildLunarBiodomeRig',
    suggestedGlbPath: 'public/3d/LUNAR BIODOME/base_basic_shaded.glb',
    whereUsedUk: 'Luna-IX (crater_colony, orbital_ring, helium_mines, polar_ice, mare_dunes).',
    whereUsedEn: 'Luna-IX (crater_colony, orbital_ring, helium_mines, polar_ice, mare_dunes).',
    descriptionUk:
      'Геодезичний купол бази на Місяці з 2K emissive-маскою та оптичним маяком.',
    descriptionEn: 'Pressurized geodesic lunar colony dome with 2K emissive mask and optical beacon.',
    geometryHint: 'LUNAR BIODOME GLB + texture_emissive.png',
    buildPreview: () => gameModels.buildLunarBiodomeRig(0xa855f7, 0.7, 1),
  },
  {
    id: 'lunar_orbital_arch',
    nameUk: 'Орбітальна арка Luna-IX',
    nameEn: 'Lunar Orbital Arch',
    category: 'luna',
    status: 'fallback_no_glb',
    boundGlbUrl: '/3d/LUNAR ORBITAL ARCH/base_basic_shaded.glb',
    sourceFile: 'src/game/models.ts',
    builderName: 'buildLunarOrbitalArchRig',
    suggestedGlbPath: 'public/3d/LUNAR ORBITAL ARCH/base_basic_shaded.glb',
    whereUsedUk: 'Luna-IX (orbital_ring, radar_array, spaceport_dock).',
    whereUsedEn: 'Luna-IX (orbital_ring, radar_array, spaceport_dock).',
    descriptionUk:
      'Футуристична напівкругла арка космопорту з 2K emissive-маскою та навігаційними маяками.',
    descriptionEn: 'Monumental curved lunar orbital arch with 2K emissive mask and nav beacons.',
    geometryHint: 'LUNAR ORBITAL ARCH GLB + texture_emissive.png',
    buildPreview: () => gameModels.buildLunarOrbitalArchRig(0x38bdf8, 0.65),
  },
  {
    id: 'lunar_he3_silo',
    nameUk: 'Сховище Гелію-3',
    nameEn: 'Helium-3 Silo',
    category: 'luna',
    status: 'fallback_no_glb',
    boundGlbUrl: '/3d/HELIUM-3 SILO/base_basic_shaded.glb',
    sourceFile: 'src/game/models.ts',
    builderName: 'buildLunarHe3SiloRig',
    suggestedGlbPath: 'public/3d/HELIUM-3 SILO/base_basic_shaded.glb',
    whereUsedUk: 'Luna-IX (crater_colony, helium_mines, lava_tubes, spaceport_dock).',
    whereUsedEn: 'Luna-IX (crater_colony, helium_mines, lava_tubes, spaceport_dock).',
    descriptionUk:
      'Місячні промислові баки видобутку Helium-3 з 2K emissive-маскою та маяком.',
    descriptionEn: 'Lunar Helium-3 extraction storage silos with 2K emissive mask and beacon.',
    geometryHint: 'HELIUM-3 SILO GLB + texture_emissive.png',
    buildPreview: () => gameModels.buildLunarHe3SiloRig(0x22d3ee, 0.85, 2),
  },
  {
    id: 'lunar_radar_dish',
    nameUk: 'Місячна радарна антена',
    nameEn: 'Lunar Radar Dish',
    category: 'luna',
    status: 'fallback_no_glb',
    boundGlbUrl: '/3d/LUNAR RADAR DISH/base_basic_shaded.glb',
    sourceFile: 'src/game/models.ts',
    builderName: 'buildLunarRadarDishRig',
    suggestedGlbPath: 'public/3d/LUNAR RADAR DISH/base_basic_shaded.glb',
    whereUsedUk: 'Luna-IX (crater_colony, radar_array, polar_ice, mare_dunes).',
    whereUsedEn: 'Luna-IX (crater_colony, radar_array, polar_ice, mare_dunes).',
    descriptionUk:
      'Супутникова параболічна тарілка далекого зв’язку з 2K emissive-маскою та миготливим маяком.',
    descriptionEn: 'Deep-space parabolic radar dish with 2K emissive mask and blinking beacon.',
    geometryHint: 'LUNAR RADAR DISH GLB + texture_emissive.png',
    buildPreview: () => gameModels.buildLunarRadarDishRig(0x38bdf8, 0.8).group,
  },
  {
    id: 'lunar_cryo_spire',
    nameUk: 'Кріогенний шпиль',
    nameEn: 'Lunar Cryo Spire',
    category: 'luna',
    status: 'fallback_no_glb',
    boundGlbUrl: '/3d/LUNAR CRYO SPIRE/base_basic_shaded.glb',
    sourceFile: 'src/game/models.ts',
    builderName: 'buildLunarCryoSpireRig',
    suggestedGlbPath: 'public/3d/LUNAR CRYO SPIRE/base_basic_shaded.glb',
    whereUsedUk: 'Luna-IX (polar_ice, lava_tubes).',
    whereUsedEn: 'Luna-IX (polar_ice, lava_tubes).',
    descriptionUk:
      'Гострий кристалічний стовп льоду/базальту зі збалансованою 2K emissive-маскою.',
    descriptionEn: 'Tall crystalline cryo spire with balanced 2K emissive ice glow.',
    geometryHint: 'LUNAR CRYO SPIRE GLB + texture_emissive.png',
    buildPreview: () => gameModels.buildLunarCryoSpireRig(0x7dd3fc, 0.8, 1),
  },
  {
    id: 'lunar_spaceport_gantry',
    nameUk: 'Ферма космопорту Luna-IX',
    nameEn: 'Lunar Spaceport Gantry',
    category: 'luna',
    status: 'fallback_no_glb',
    boundGlbUrl: '/3d/LUNAR SPACEPORT GANTRY/base_basic_shaded.glb',
    sourceFile: 'src/game/models.ts',
    builderName: 'buildLunarSpaceportGantryRig',
    suggestedGlbPath: 'public/3d/LUNAR SPACEPORT GANTRY/base_basic_shaded.glb',
    whereUsedUk: 'Luna-IX (helium_mines, spaceport_dock).',
    whereUsedEn: 'Luna-IX (helium_mines, spaceport_dock).',
    descriptionUk:
      'Обслуговуюча вежа космодрому з 2K emissive-маскою та авіаційним маяком.',
    descriptionEn: 'Spaceport launch gantry tower with 2K emissive mask and aviation beacon.',
    geometryHint: 'LUNAR SPACEPORT GANTRY GLB + texture_emissive.png',
    buildPreview: () => gameModels.buildLunarSpaceportGantryRig(0xa855f7, 0.7),
  },
  {
    id: 'orbital_cargo_shuttle',
    nameUk: 'Орбітальний вантажний шатл',
    nameEn: 'Orbital Cargo Shuttle',
    category: 'luna',
    status: 'fallback_no_glb',
    boundGlbUrl: '/3d/ORBITAL CARGO SHUTTLE/base_basic_shaded.glb',
    sourceFile: 'src/game/models.ts',
    builderName: 'buildOrbitalCargoShuttleRig',
    suggestedGlbPath: 'public/3d/ORBITAL CARGO SHUTTLE/base_basic_shaded.glb',
    whereUsedUk: 'Пролітає в небі або стоїть біля космопортів.',
    whereUsedEn: 'Overhead flyovers and docked beside spaceports.',
    descriptionUk:
      'Вантажний космічний корабель із бірюзовою підсвіткою кабіни та 4 постійними синіми плазмовими соплами ззаду (без миготливих маячків).',
    descriptionEn: 'Cargo shuttle spacecraft with cyan cockpit canopy glow and 4 steady rear blue plasma thrusters (no blinking strobes).',
    geometryHint: 'ORBITAL CARGO SHUTTLE GLB + texture_emissive.png',
    buildPreview: () => gameModels.buildOrbitalCargoShuttleRig(0x38bdf8, 0.8),
  },
  {
    id: 'lunar_lava_arch',
    nameUk: 'Місячна лавова арка',
    nameEn: 'Lunar Lava Arch',
    category: 'luna',
    status: 'fallback_no_glb',
    boundGlbUrl: '/3d/LUNAR LAVA ARCH/base_basic_shaded.glb',
    sourceFile: 'src/game/models.ts',
    builderName: 'buildLunarLavaArchRig',
    suggestedGlbPath: 'public/3d/LUNAR LAVA ARCH/base_basic_shaded.glb',
    whereUsedUk: 'Luna-IX (lava_tubes).',
    whereUsedEn: 'Luna-IX (lava_tubes).',
    descriptionUk:
      'Базальтова вулканічна арка з розжареними лавовими жилами (2K emissive-маска).',
    descriptionEn: 'Basalt volcanic arch with glowing lava veins (2K emissive mask).',
    geometryHint: 'LUNAR LAVA ARCH GLB + texture_emissive.png',
    buildPreview: () => gameModels.buildLunarLavaArchRig(0xf97316, 0.7),
  },

  // ── ARES IV / MARS PROPS ──────────────────────────────────────────────────
  {
    id: 'mars_volcano_cone',
    nameUk: 'Вулканічний конус Ares IV (GLB)',
    nameEn: 'Mars Volcano Cone (GLB)',
    category: 'mars',
    status: 'fallback_no_glb',
    boundGlbUrl: '/3d/MARS VOLCANO CONE/base_basic_pbr.glb',
    sourceFile: 'src/game/models.ts',
    builderName: 'buildMarsVolcanoConeRig',
    suggestedGlbPath: 'public/3d/MARS VOLCANO CONE/base_basic_pbr.glb',
    whereUsedUk: 'Ares IV (mars_volcano, mars_rift).',
    whereUsedEn: 'Ares IV (mars_volcano, mars_rift).',
    descriptionUk:
      'Прив’язаний до реального PBR GLB (28–38 м заввишки, база ~60–78 м у реалістичному масштабі до ~5–6 м авто). Без ліхтарів і маячків — лише делікатне акцентне світіння лавових тріщин (rift_lava_only) та легкий жар у кратері.',
    descriptionEn:
      'Bound to real PBR GLB (28–38 m tall, ~60–78 m wide basalt apron vs ~5–6 m cars). No lamps or beacons — subtle molten lava fissure glow (rift_lava_only) and soft crater ember warmth only.',
    geometryHint: 'GLB: public/3d/MARS VOLCANO CONE/base_basic_pbr.glb',
    buildPreview: () => gameModels.buildMarsVolcanoConeRig(0xf97316, 1.0, 1),
  },
  {
    id: 'mars_green_biodome',
    nameUk: 'Зелений біокупол тераформування',
    nameEn: 'Mars Terraforming Biodome',
    category: 'mars',
    status: 'fallback_no_glb',
    boundGlbUrl: '/3d/MARS TERRAFORMING BIODOME/base_basic_shaded.glb',
    sourceFile: 'src/game/models.ts',
    builderName: 'buildMarsGreenBiodomeRig',
    suggestedGlbPath: 'public/3d/MARS TERRAFORMING BIODOME/base_basic_shaded.glb',
    whereUsedUk: 'Ares IV (mars_biodomes, mars_elevator, mars_polar).',
    whereUsedEn: 'Ares IV (mars_biodomes, mars_elevator, mars_polar).',
    descriptionUk:
      'Повнорозмірний марсіанський біокупол тераформування (31–40 м заввишки, 54–85 м завширшки) із 2K emissive-маскою зелені й маяком.',
    descriptionEn: 'Full-scale Martian terraforming biodome (31-40m tall, 54-85m wide) with 2K emissive flora mask and beacon.',
    geometryHint: 'MARS TERRAFORMING BIODOME GLB + texture_emissive.png',
    buildPreview: () => gameModels.buildMarsGreenBiodomeRig(0x84cc16, 0.75, 1),
  },
  {
    id: 'mars_rift_pillar',
    nameUk: 'Базальтовий стовп розлому',
    nameEn: 'Mars Rift Pillar',
    category: 'mars',
    status: 'fallback_no_glb',
    boundGlbUrl: '/3d/MARS RIFT PILLAR/base_basic_shaded.glb',
    sourceFile: 'src/game/models.ts',
    builderName: 'buildMarsRiftPillarRig',
    suggestedGlbPath: 'public/3d/MARS RIFT PILLAR/base_basic_shaded.glb',
    whereUsedUk: 'Ares IV (mars_volcano, mars_rift, mars_forge).',
    whereUsedEn: 'Ares IV (mars_volcano, mars_rift, mars_forge).',
    descriptionUk:
      'Високий розколотий стовп марсіанського розлому (17–43 м із варіацією ширини та нахилу) із фільтрованими магмовими жилами.',
    descriptionEn: 'Varied fractured Martian rift pillar (17-43m tall with width/tilt spread) and filtered molten magma veins.',
    geometryHint: 'MARS RIFT PILLAR GLB + texture_emissive.png',
    buildPreview: () => gameModels.buildMarsRiftPillarRig(0xef4444, 0.75, 2),
  },
  {
    id: 'mars_smelter',
    nameUk: 'Марсіанська плавильня',
    nameEn: 'Mars Ore Smelter',
    category: 'mars',
    status: 'procedural_only',
    sourceFile: 'src/game/models.ts',
    builderName: 'buildMarsSmelterRig',
    suggestedGlbPath: 'public/3d/mars_smelter/base_basic_pbr.glb',
    whereUsedUk: 'Ares IV (mars_volcano, mars_forge).',
    whereUsedEn: 'Ares IV (mars_volcano, mars_forge).',
    descriptionUk:
      'Промисловий плавильний комплекс із трубами та розплавленим ядром.',
    descriptionEn: 'Heavy Martian foundry smelter with stacks and glowing furnace vents.',
    geometryHint: 'Box factory + chimneys + lava vents',
    buildPreview: () => gameModels.buildMarsSmelterRig(0xf97316, 0.75, 1),
  },
  {
    id: 'mars_elevator_spire',
    nameUk: 'Вежа космічного ліфта (GLB)',
    nameEn: 'Mars Space Elevator Spire (GLB)',
    category: 'mars',
    status: 'fallback_no_glb',
    boundGlbUrl: '/3d/MARS SPACE ELEVATOR SPIRE/base_basic_pbr.glb',
    sourceFile: 'src/game/models.ts',
    builderName: 'buildMarsElevatorSpireRig',
    suggestedGlbPath: 'public/3d/MARS SPACE ELEVATOR SPIRE/base_basic_pbr.glb',
    whereUsedUk: 'Ares IV (mars_forge, mars_elevator).',
    whereUsedEn: 'Ares IV (mars_forge, mars_elevator).',
    descriptionUk:
      'Прив’язана до реального PBR GLB (76 м у реалістичному масштабі до ~5–6 м авто, база ~42–50 м). Додано внутрішнє блакитне плазмове ядро, 7 індукційних кілець, дуги та верхні авіаційні маячки без PointLight.',
    descriptionEn:
      'Bound to real PBR GLB (76 m realistic scale vs ~5–6 m cars, ~42–50 m hex base). Features zero-lag blue plasma core shaft, 7 induction rings, electric arcs, and aviation beacons.',
    geometryHint: 'GLB: public/3d/MARS SPACE ELEVATOR SPIRE/base_basic_pbr.glb',
    buildPreview: () => {
      const built = gameModels.buildMarsElevatorSpireRig(0xff3b2f, 1.0);
      return attachPreviewAnim(built.group, { generatorCores: [built.core] });
    },
  },
  {
    id: 'mars_mesa',
    nameUk: 'Марсіанське плато (Меса)',
    nameEn: 'Mars Flat-Top Mesa',
    category: 'mars',
    status: 'fallback_no_glb',
    boundGlbUrl: '/3d/MARS FLAT-TOP MESA/base_basic_pbr.glb',
    sourceFile: 'src/game/models.ts',
    builderName: 'buildMarsMesaRig',
    suggestedGlbPath: 'public/3d/MARS FLAT-TOP MESA/base_basic_pbr.glb',
    whereUsedUk: 'Ares IV: Olympus Caldera, Phobos Plains, Phobos Plains · Rev (50% каньйону), Emerald Biodomes, Marineris Rift, Tharsis Frost.',
    whereUsedEn: 'Ares IV: Olympus Caldera, Phobos Plains, Phobos Plains · Rev (50% canyon), Emerald Biodomes, Marineris Rift, Tharsis Frost.',
    descriptionUk:
      'Реальна PBR-модель східчастого марсіанського плато (пропорція W:D:H ≈ 3.78:3.56:1.0) без штучних ліхтарів. 6 неповторюваних профілів пропорцій (вищі, ширші, монументальні) + 50/50 мікс із Magma Canyon.',
    descriptionEn:
      'Real PBR stepped Martian flat-top mesa (natural aspect W:D:H ≈ 3.78:3.56:1.0) with no artificial lights. Uses 6 non-repeating proportion profiles plus a 50/50 canyon mix with Magma Canyon.',
    geometryHint: 'GLB: public/3d/MARS FLAT-TOP MESA/base_basic_pbr.glb',
    buildPreview: () => gameModels.buildMarsMesaRig(0xf97316, 1.0, 1),
  },
  {
    id: 'mars_dry_ice_spire',
    nameUk: 'Шпиль сухого льоду',
    nameEn: 'Mars Dry-Ice Spire',
    category: 'mars',
    status: 'procedural_only',
    sourceFile: 'src/game/models.ts',
    builderName: 'buildMarsDryIceSpireRig',
    suggestedGlbPath: 'public/3d/mars_dry_ice_spire/base_basic_pbr.glb',
    whereUsedUk: 'Ares IV (mars_polar).',
    whereUsedEn: 'Ares IV (mars_polar).',
    descriptionUk:
      'Замерзлий CO₂ крижаний пік для полярних трас Марсу.',
    descriptionEn: 'Frozen CO₂ dry-ice spire flanking Martian polar stages.',
    geometryHint: 'Sharp angled ConeGeometry crystals',
    buildPreview: () => gameModels.buildMarsDryIceSpireRig(0x38bdf8, 0.75, 1),
  },
  {
    id: 'mars_satellite',
    nameUk: 'Марсіанський супутник / антена',
    nameEn: 'Mars Comm Satellite',
    category: 'mars',
    status: 'procedural_only',
    sourceFile: 'src/game/models.ts',
    builderName: 'buildMarsSatelliteRig',
    suggestedGlbPath: 'public/3d/mars_satellite/base_basic_pbr.glb',
    whereUsedUk: 'Ares IV (фоновий декор і орбітальні сцени).',
    whereUsedEn: 'Ares IV ambient sky and orbital staging.',
    descriptionUk:
      'Космічний апарат із сонячними панелями та антеною.',
    descriptionEn: 'Orbital satellite rig with solar arrays and relay dish.',
    geometryHint: 'Cylinder core + flat solar wings',
    buildPreview: () => gameModels.buildMarsSatelliteRig(0xf59e0b, 0.8),
  },

  // ── KRONOS-V PROPS ────────────────────────────────────────────────────────
  {
    id: 'kronos_citadel',
    nameUk: 'Цитадель Kronos-V',
    nameEn: 'Kronos Citadel Spire',
    category: 'kronos',
    status: 'procedural_only',
    sourceFile: 'src/game/models.ts',
    builderName: 'buildKronosCitadelRig',
    suggestedGlbPath: 'public/3d/kronos_citadel/base_basic_pbr.glb',
    whereUsedUk: 'Kronos-V (kronos_citadel, kronos_hyperrail).',
    whereUsedEn: 'Kronos-V (kronos_citadel, kronos_hyperrail).',
    descriptionUk:
      'Монументальна готично-футуристична башта Цитаделі з фіолетово-золотим підсвічуванням.',
    descriptionEn: 'Monumental dark gothic-sci-fi citadel spire with violet and gold accents.',
    geometryHint: 'Stepped obsidian towers + beacon',
    buildPreview: () => gameModels.buildKronosCitadelRig(0xfbbf24, 0.55, 1).group,
  },
  {
    id: 'kronos_ring_crystal',
    nameUk: 'Кристал кільця Kronos',
    nameEn: 'Kronos Ring Crystal',
    category: 'kronos',
    status: 'procedural_only',
    sourceFile: 'src/game/models.ts',
    builderName: 'buildKronosRingCrystalRig',
    suggestedGlbPath: 'public/3d/kronos_ring_crystal/base_basic_pbr.glb',
    whereUsedUk: 'Kronos-V (kronos_rings).',
    whereUsedEn: 'Kronos-V (kronos_rings).',
    descriptionUk:
      'Гігантський крижано-плазмовий кристал, що оточує траси кілець Kronos-V.',
    descriptionEn: 'Giant crystalline shard flanking Kronos-V orbital ring tracks.',
    geometryHint: 'Octahedron/Cone crystalline formation',
    buildPreview: () => gameModels.buildKronosRingCrystalRig(0x38bdf8, 0.65, 1),
  },
  {
    id: 'kronos_storm_coil',
    nameUk: 'Штормова котушка Тесли',
    nameEn: 'Kronos Storm Coil',
    category: 'kronos',
    status: 'procedural_only',
    sourceFile: 'src/game/models.ts',
    builderName: 'buildKronosStormCoilRig',
    suggestedGlbPath: 'public/3d/kronos_storm_coil/base_basic_pbr.glb',
    whereUsedUk: 'Kronos-V (kronos_storm).',
    whereUsedEn: 'Kronos-V (kronos_storm).',
    descriptionUk:
      'Електрична башта-котушка з мідними кільцями та енергетичною короною.',
    descriptionEn: 'High-voltage Tesla coil tower with copper rings and plasma crown.',
    geometryHint: 'Cylinder core + Torus rings + beacon',
    buildPreview: () => gameModels.buildKronosStormCoilRig(0x06b6d4, 0.65, 1).group,
  },
  {
    id: 'kronos_hyper_rail',
    nameUk: 'Гіперрейкова опора',
    nameEn: 'Kronos Hyper-Rail Rig',
    category: 'kronos',
    status: 'procedural_only',
    sourceFile: 'src/game/models.ts',
    builderName: 'buildKronosHyperRailRig',
    suggestedGlbPath: 'public/3d/kronos_hyper_rail/base_basic_pbr.glb',
    whereUsedUk: 'Kronos-V (kronos_citadel, kronos_rings, kronos_hyperrail).',
    whereUsedEn: 'Kronos-V (kronos_citadel, kronos_rings, kronos_hyperrail).',
    descriptionUk:
      'Арка прискорення над трасою Kronos-V із сяючими напрямними.',
    descriptionEn: 'Elevated hyper-rail structural pylon arching over Kronos-V roads.',
    geometryHint: 'Arched steel trusses + energy rails',
    buildPreview: () => gameModels.buildKronosHyperRailRig(0xfacc15, 0.65),
  },
  {
    id: 'kronos_cruiser',
    nameUk: 'Флагманський крейсер Kronos',
    nameEn: 'Kronos Sky Cruiser',
    category: 'kronos',
    status: 'procedural_only',
    sourceFile: 'src/game/models.ts',
    builderName: 'buildKronosCruiserRig',
    suggestedGlbPath: 'public/3d/kronos_cruiser/base_basic_pbr.glb',
    whereUsedUk: 'Kronos-V (парить над трасами Цитаделі та Кілець).',
    whereUsedEn: 'Kronos-V (hovers above Citadel and Ring tracks).',
    descriptionUk:
      'Великий бойовий корабель, що висить у повітрі як орієнтир на горизонті.',
    descriptionEn: 'Monumental hovering sky cruiser serving as a horizon landmark.',
    geometryHint: 'Faceted hull + glowing engine bays',
    buildPreview: () => gameModels.buildKronosCruiserRig(0xfde047, 0.6),
  },
  {
    id: 'kronos_shipyard',
    nameUk: 'Орбітальна верф Kronos',
    nameEn: 'Kronos Orbital Shipyard',
    category: 'kronos',
    status: 'procedural_only',
    sourceFile: 'src/game/models.ts',
    builderName: 'buildKronosShipyardRig',
    suggestedGlbPath: 'public/3d/kronos_shipyard/base_basic_pbr.glb',
    whereUsedUk: 'Kronos-V (kronos_dock).',
    whereUsedEn: 'Kronos-V (kronos_dock).',
    descriptionUk:
      'Доковий комплекс ремонту кораблів уздовж вантажних трас.',
    descriptionEn: 'Industrial orbital shipyard drydock rig flanking freight tracks.',
    geometryHint: 'Modular gantry frames + lights',
    buildPreview: () => gameModels.buildKronosShipyardRig(0x60a5fa, 0.65, 1),
  },
  {
    id: 'kronos_prism_monolith',
    nameUk: 'Призматичний моноліт',
    nameEn: 'Kronos Prism Monolith',
    category: 'kronos',
    status: 'procedural_only',
    sourceFile: 'src/game/models.ts',
    builderName: 'buildKronosPrismMonolithRig',
    suggestedGlbPath: 'public/3d/kronos_prism_monolith/base_basic_pbr.glb',
    whereUsedUk: 'Kronos-V (kronos_prism).',
    whereUsedEn: 'Kronos-V (kronos_prism).',
    descriptionUk:
      'Огранована фіолетово-рожева призма з неоновими гранями.',
    descriptionEn: 'Faceted prismatic monolith glowing along Kronos crystal canyons.',
    geometryHint: 'Faceted prisms + emissive veins',
    buildPreview: () => gameModels.buildKronosPrismMonolithRig(0xf472b6, 0.65, 1),
  },
  {
    id: 'kronos_storm_turbine',
    nameUk: 'Штормова турбіна',
    nameEn: 'Kronos Storm Turbine',
    category: 'kronos',
    status: 'procedural_only',
    sourceFile: 'src/game/models.ts',
    builderName: 'buildKronosStormTurbineRig',
    suggestedGlbPath: 'public/3d/kronos_storm_turbine/base_basic_pbr.glb',
    whereUsedUk: 'Kronos-V (kronos_storm, kronos_turbine).',
    whereUsedEn: 'Kronos-V (kronos_storm, kronos_turbine).',
    descriptionUk:
      'Величезний вітрогенератор із ротором, що обертається під час гонки.',
    descriptionEn: 'Colossal atmospheric turbine with rotating blades.',
    geometryHint: 'Pylon + gold hub + spinning blades',
    buildPreview: () => {
      const built = gameModels.buildKronosStormTurbineRig(0xfb923c, 0.6);
      return attachPreviewAnim(built.group, { kronosRotors: [built.rotor] });
    },
  },
  {
    id: 'kronos_void_gate',
    nameUk: 'Портальна брама Void Gate',
    nameEn: 'Kronos Void Gate',
    category: 'kronos',
    status: 'procedural_only',
    sourceFile: 'src/game/models.ts',
    builderName: 'buildKronosVoidGateRig',
    suggestedGlbPath: 'public/3d/kronos_void_gate/base_basic_pbr.glb',
    whereUsedUk: 'Kronos-V (kronos_voidgate, фінал боса).',
    whereUsedEn: 'Kronos-V (kronos_voidgate, final boss).',
    descriptionUk:
      'Гігантське кільце порталу із золотим і фіолетовим енергетичним контуром.',
    descriptionEn: 'Colossal obsidian portal torus ringed with violet/gold energy.',
    geometryHint: 'TorusGeometry(20) + rotating core',
    buildPreview: () => {
      const built = gameModels.buildKronosVoidGateRig(0xc084fc, 0.45);
      return attachPreviewAnim(built.group, { kronosRotors: [built.rotor] });
    },
  },

  // ── ROAD PROPS & BARRIERS ─────────────────────────────────────────────────
  {
    id: 'explosive_barrel_cluster',
    nameUk: 'Кластер вибухових бочок',
    nameEn: 'Explosive Barrel Cluster',
    category: 'road_prop',
    status: 'procedural_only',
    sourceFile: 'src/game/realisticProps.ts',
    builderName: 'buildExplosiveBarrelClusterAAA',
    suggestedGlbPath: 'public/3d/explosive_barrels/base_basic_pbr.glb',
    whereUsedUk: 'На всіх трасах як руйнівна перешкода, що вибухає від пострілу/удару.',
    whereUsedEn: 'Placed across tracks as destructible explosive hazards.',
    descriptionUk:
      'Три сталеві бочки з паливом на дерев’яній палеті з попереджувальною розміткою.',
    descriptionEn: 'Steel hazard fuel drums mounted on a wooden pallet; explodes on hit.',
    geometryHint: 'LatheGeometry drums + pallet boxes',
    buildPreview: () => roadProps.buildExplosiveBarrelClusterAAA(),
  },
  {
    id: 'shoulder_barrel_pallet',
    nameUk: 'Палета бочок (узбіччя)',
    nameEn: 'Shoulder Barrel Pallet',
    category: 'road_prop',
    status: 'procedural_only',
    sourceFile: 'src/game/realisticProps.ts',
    builderName: 'buildShoulderBarrelPalletAAA',
    suggestedGlbPath: 'public/3d/shoulder_barrels/base_basic_pbr.glb',
    whereUsedUk: 'Декоративне узбіччя індустріальних трас.',
    whereUsedEn: 'Roadside clutter along industrial circuits.',
    descriptionUk:
      'Складовані технічні бочки на палеті вздовж дороги.',
    descriptionEn: 'Cluster of non-explosive roadside cargo drums on pallet.',
    geometryHint: 'LatheGeometry drums + wooden slats',
    buildPreview: () => roadProps.buildShoulderBarrelPalletAAA(),
  },
  {
    id: 'tire_barrier_stack',
    nameUk: 'Бар’єр із шин',
    nameEn: 'Tire Barrier Stack',
    category: 'road_prop',
    status: 'procedural_only',
    sourceFile: 'src/game/realisticProps.ts',
    builderName: 'buildTireBarrierStackAAA',
    suggestedGlbPath: 'public/3d/tire_barrier/base_basic_pbr.glb',
    whereUsedUk: 'Повороти та зони безпеки уздовж траси.',
    whereUsedEn: 'Sharp corners and trackside runoff zones.',
    descriptionUk:
      'Стопки гоночних шин із кольоровим акцентом для позначення апексів.',
    descriptionEn: 'Stacked rubber tire barrier marking tight apexes.',
    geometryHint: 'LatheGeometry tires + painted bands',
    buildPreview: () => roadProps.buildTireBarrierStackAAA(0xf59e0b),
  },
  {
    id: 'concrete_barrier',
    nameUk: 'Бетонний відбійник (Jersey)',
    nameEn: 'Concrete Jersey Barrier',
    category: 'road_prop',
    status: 'procedural_only',
    sourceFile: 'src/game/realisticProps.ts',
    builderName: 'buildConcreteBarrierAAA',
    suggestedGlbPath: 'public/3d/concrete_barrier/base_basic_pbr.glb',
    whereUsedUk: 'Дорожні блокпости, ремонти та огорожі.',
    whereUsedEn: 'Roadblocks, construction detours, and track fences.',
    descriptionUk:
      'Дорожній бетонний блок зі світловідбивною пластиною та сигнальним маячком.',
    descriptionEn: 'Beveled Jersey concrete barrier with hazard stripe plate and strobe.',
    geometryHint: 'Extrude/Box profile + beacon lamp',
    buildPreview: () => roadProps.buildConcreteBarrierAAA(true),
  },
  {
    id: 'hazard_beacon_lamp',
    nameUk: 'Сигнальний маячок',
    nameEn: 'Hazard Beacon Lamp',
    category: 'road_prop',
    status: 'procedural_only',
    sourceFile: 'src/game/realisticProps.ts',
    builderName: 'buildHazardBeaconLampAAA',
    suggestedGlbPath: 'public/3d/hazard_beacon/base_basic_pbr.glb',
    whereUsedUk: 'Небезпечні ділянки, обвали та блокпости.',
    whereUsedEn: 'Hazards, collapsing decks, and roadblocks.',
    descriptionUk:
      'Світячийся стробоскопічний маяк у захисній клітці.',
    descriptionEn: 'Caged flashing amber/red safety beacon marking track dangers.',
    geometryHint: 'Lathe lens + metal cage',
    buildPreview: () => {
      const built = roadProps.buildHazardBeaconLampAAA('red');
      return attachPreviewAnim(built.group, {
        hazardStrobes: [{ coreMat: built.coreMat, lensMat: built.lensMat, isAmber: false, phase: 0 }],
      });
    },
  },
  {
    id: 'roadwork_cone',
    nameUk: 'Дорожній конус',
    nameEn: 'Roadwork Cone',
    category: 'road_prop',
    status: 'procedural_only',
    sourceFile: 'src/game/realisticRoadAssets.ts',
    builderName: 'buildRoadworkConeAAA',
    suggestedGlbPath: 'public/3d/roadwork_cone/base_basic_pbr.glb',
    whereUsedUk: 'Зони ремонту дороги та об’їзди.',
    whereUsedEn: 'Roadwork hazards and detour lanes.',
    descriptionUk:
      'Помаранчевий пластиковий конус зі світловідбивними смугами.',
    descriptionEn: 'High-visibility orange traffic cone with reflective bands.',
    geometryHint: 'ConeGeometry + square base',
    buildPreview: () => roadAssets.buildRoadworkConeAAA(4),
  },
  {
    id: 'spike_strip',
    nameUk: 'Смуга шипів (поліція)',
    nameEn: 'Spike Strip Trap',
    category: 'road_prop',
    status: 'procedural_only',
    sourceFile: 'src/game/models.ts',
    builderName: 'buildSpikeStripMesh',
    suggestedGlbPath: 'public/3d/spike_strip/base_basic_pbr.glb',
    whereUsedUk: 'Поліцейські блокпости на трасах.',
    whereUsedEn: 'Police roadblock encounters.',
    descriptionUk:
      'Розгорнутий металевий бар’єр із шипами, що сповільнює та пошкоджує авто.',
    descriptionEn: 'Deployable police spike strip across highway lanes.',
    geometryHint: 'Box bar + ConeGeometry spikes',
    buildPreview: () => gameModels.buildSpikeStripMesh(5.5),
  },
  {
    id: 'plasma_fuel_station',
    nameUk: 'Плазмова заправка (піт-стоп)',
    nameEn: 'Plasma Fuel Station',
    category: 'road_prop',
    status: 'procedural_only',
    sourceFile: 'src/game/models.ts',
    builderName: 'buildPlasmaFuelStation',
    suggestedGlbPath: 'public/3d/plasma_fuel_station/base_basic_pbr.glb',
    whereUsedUk: 'Спеціальні секції заправки та ремонту вздовж треку.',
    whereUsedEn: 'Refuel/repair service bays alongside tracks.',
    descriptionUk:
      'Футуристична станція з навісом та енергетичними колонками.',
    descriptionEn: 'Sci-fi roadside service station with canopy and plasma pumps.',
    geometryHint: 'Canopy roof + columns + pump kiosks',
    buildPreview: (tex) => gameModels.buildPlasmaFuelStation(0x22d3ee, tex).root,
  },
  {
    id: 'route_changer_hangar',
    nameUk: 'Ангар зміни маршруту',
    nameEn: 'Route Changer Hangar',
    category: 'road_prop',
    status: 'procedural_only',
    sourceFile: 'src/game/models.ts',
    builderName: 'buildRouteChangerHangar',
    suggestedGlbPath: 'public/3d/route_changer_hangar/base_basic_pbr.glb',
    whereUsedUk: 'Розгалуження та обвали на бос-трасах.',
    whereUsedEn: 'Shortcut junctions and boss route-changer events.',
    descriptionUk:
      'Великий ангар-портал над дорогою для динамічної зміни маршруту під час гонки.',
    descriptionEn: 'Overhead hangar framing dynamic route-change track splits.',
    geometryHint: 'Box walls + angled truss roof',
    buildPreview: (tex) => gameModels.buildRouteChangerHangar(7.5, 0xf97316, tex).root,
  },
  {
    id: 'tactical_crane',
    nameUk: 'Будівельний кран',
    nameEn: 'Tactical Construction Crane',
    category: 'road_prop',
    status: 'procedural_only',
    sourceFile: 'src/game/realisticRoadAssets.ts',
    builderName: 'buildTacticalCraneOrTowerAAA',
    suggestedGlbPath: 'public/3d/tactical_crane/base_basic_pbr.glb',
    whereUsedUk: 'Промислові та будівельні ділянки біля дороги.',
    whereUsedEn: 'Roadside construction and industrial landmarks.',
    descriptionUk:
      'Висока стріла крана з кабіною та сигнальними вогнями.',
    descriptionEn: 'Tall lattice construction crane rig with jib arm and beacons.',
    geometryHint: 'Lattice steel segments + boom arm',
    buildPreview: () => roadAssets.buildTacticalCraneOrTowerAAA('crane', 0xf59e0b, 4).root,
  },

  // ── SIGNS & GANTRIES ──────────────────────────────────────────────────────
  {
    id: 'overhead_gantry',
    nameUk: 'Стартова/інформаційна арка (Gantry)',
    nameEn: 'Overhead Truss Gantry',
    category: 'sign_gantry',
    status: 'procedural_only',
    sourceFile: 'src/game/realisticGantry.ts',
    builderName: 'buildOverheadGantryAAA',
    suggestedGlbPath: 'public/3d/overhead_gantry/base_basic_pbr.glb',
    whereUsedUk: 'Лінія старту/фінішу та контрольні точки на всіх трасах.',
    whereUsedEn: 'Start/finish lines and checkpoints on every circuit.',
    descriptionUk:
      'Металева портальна ферма через усю дорогу з LED-банером, світлофорами та прожекторами.',
    descriptionEn: 'Spanning steel highway truss gantry with animated LED banner and lights.',
    geometryHint: 'Truss steel beams + shader LED sign',
    buildPreview: () => gantryMod.buildOverheadGantryAAA(16, 0xf59e0b, 'new_mojave', true, 4),
  },
  {
    id: 'curve_chevron_sign',
    nameUk: 'Знак повороту (шеврон)',
    nameEn: 'Curve Chevron Sign',
    category: 'sign_gantry',
    status: 'procedural_only',
    sourceFile: 'src/game/realisticSigns.ts',
    builderName: 'buildCurveChevronSignAAA',
    suggestedGlbPath: 'public/3d/sign_chevron/base_basic_pbr.glb',
    whereUsedUk: 'Зовнішній радіус різких поворотів на всіх трасах.',
    whereUsedEn: 'Outer edges of tight curves on every track.',
    descriptionUk:
      'Металевий знак-стрілка, що попереджає про напрямок повороту.',
    descriptionEn: 'Reflective arrow chevron panel warning drivers of sharp turns.',
    geometryHint: 'Cylinder post + canvas chevron plate',
    buildPreview: () => roadSigns.buildCurveChevronSignAAA(true),
  },
  {
    id: 'braking_marker_sign',
    nameUk: 'Табличка гальмування (100 м)',
    nameEn: 'Braking Marker Sign (100)',
    category: 'sign_gantry',
    status: 'procedural_only',
    sourceFile: 'src/game/realisticSigns.ts',
    builderName: 'buildBrakingMarkerSignAAA',
    suggestedGlbPath: 'public/3d/sign_braking_100/base_basic_pbr.glb',
    whereUsedUk: 'Перед складними шпильками (150 / 100 / 50 м).',
    whereUsedEn: 'Before heavy braking zones (150 / 100 / 50 m).',
    descriptionUk:
      'Гоночний маркер відстані до повороту на стійці.',
    descriptionEn: 'Trackside braking distance marker sign.',
    geometryHint: 'Post + reflective numbered board',
    buildPreview: () => roadSigns.buildBrakingMarkerSignAAA(100),
  },
  {
    id: 'warning_diamond_sign',
    nameUk: 'Попереджувальний ромб-знак',
    nameEn: 'Roadside Warning Sign',
    category: 'sign_gantry',
    status: 'procedural_only',
    sourceFile: 'src/game/realisticSigns.ts',
    builderName: 'buildRoadsideWarningSignAAA',
    suggestedGlbPath: 'public/3d/sign_warning/base_basic_pbr.glb',
    whereUsedUk: 'Перед трамплінами, обвалами та звуженнями дороги.',
    whereUsedEn: 'Ahead of jumps, narrow sections, and hazards.',
    descriptionUk:
      'Жовтий дорожній знак-ромб із піктограмою небезпеки.',
    descriptionEn: 'Diamond warning road sign indicating upcoming hazards.',
    geometryHint: 'Metal post + rotated sign plate',
    buildPreview: () => roadSigns.buildRoadsideWarningSignAAA('speed_90'),
  },
  {
    id: 'detour_arrow_sign',
    nameUk: 'Табло об’їзду зі стрілкою',
    nameEn: 'Detour Arrow Sign',
    category: 'sign_gantry',
    status: 'procedural_only',
    sourceFile: 'src/game/realisticRoadAssets.ts',
    builderName: 'buildDetourArrowSignAAA',
    suggestedGlbPath: 'public/3d/detour_sign/base_basic_pbr.glb',
    whereUsedUk: 'Місця ремонту, обвалів і зміни смуги.',
    whereUsedEn: 'Roadwork, wrecks, and lane-closure events.',
    descriptionUk:
      'Світячийся причіпний вказівник об’їзду праворуч/ліворуч.',
    descriptionEn: 'Illuminated arrow board trailer directing traffic around hazards.',
    geometryHint: 'Stand frame + arrow LED board',
    buildPreview: () => roadAssets.buildDetourArrowSignAAA(1, 4).root,
  },

  // ── VEHICLES & THREATS (NON-GLB) ──────────────────────────────────────────
  {
    id: 'roadside_wreck',
    nameUk: 'Згорілий остов авто',
    nameEn: 'Roadside Wrecked Car',
    category: 'vehicle_threat',
    status: 'procedural_only',
    sourceFile: 'src/game/realisticRoadAssets.ts',
    builderName: 'buildRoadsideWreckAAA',
    suggestedGlbPath: 'public/3d/roadside_wreck/base_basic_pbr.glb',
    whereUsedUk: 'Узбіччя та аварійні події на шосе.',
    whereUsedEn: 'Highway shoulders and wreck hazard events.',
    descriptionUk:
      'Іржавий пошкоджений корпус автомобіля, що створює перешкоду або декор узбіччя.',
    descriptionEn: 'Charred rusted car wreck used for debris events and roadside ambiance.',
    geometryHint: 'Deformed Box hulls + wheel arches',
    buildPreview: () => roadAssets.buildRoadsideWreckAAA(4),
  },
  {
    id: 'semi_truck_procedural',
    nameUk: 'Вантажівка Semi-Truck',
    nameEn: 'Highway Semi-Truck',
    category: 'vehicle_threat',
    status: 'procedural_only',
    sourceFile: 'src/game/realisticRoadAssets.ts',
    builderName: 'buildSemiTruckAAA',
    suggestedGlbPath: 'public/3d/semi_truck/base_basic_pbr.glb',
    whereUsedUk: 'Зустрічний та попутний трафік на трасах.',
    whereUsedEn: 'Ambient and hazard cargo traffic on highway stages.',
    descriptionUk:
      'Тягач із великим причепом/контейнером. Повністю зібраний із процедурної геометрії.',
    descriptionEn: 'Articulated highway semi-truck and cargo trailer built procedurally.',
    geometryHint: 'Box cab + trailer + Cylinder wheels',
    buildPreview: () => roadAssets.buildSemiTruckAAA(4).root,
  },
  {
    id: 'excavator_procedural',
    nameUk: 'Екскаватор дорожній',
    nameEn: 'Roadwork Excavator',
    category: 'vehicle_threat',
    status: 'procedural_only',
    sourceFile: 'src/game/realisticRoadAssets.ts',
    builderName: 'buildExcavatorAAA',
    suggestedGlbPath: 'public/3d/excavator/base_basic_pbr.glb',
    whereUsedUk: 'Будівельні перекриття та кар’єри.',
    whereUsedEn: 'Construction zones and mine tracks.',
    descriptionUk:
      'Гусеничний екскаватор зі стрілою та ковшем без GLB-моделі.',
    descriptionEn: 'Tracked construction excavator with articulated boom and bucket.',
    geometryHint: 'Tracks + cab + multi-segment boom',
    buildPreview: () => roadAssets.buildExcavatorAAA(4).root,
  },
  {
    id: 'strike_drone',
    nameUk: 'Ударний дрон',
    nameEn: 'Combat Strike Drone',
    category: 'vehicle_threat',
    status: 'procedural_only',
    sourceFile: 'src/game/models.ts',
    builderName: 'buildStrikeDroneRig',
    suggestedGlbPath: 'public/3d/strike_drone/base_basic_pbr.glb',
    whereUsedUk: 'Атакує гравця з повітря під час бойових подій.',
    whereUsedEn: 'Airborne combat threat harassing racers.',
    descriptionUk:
      'Невеликий літаючий дрон із роторами та лазерним сенсором.',
    descriptionEn: 'Compact hovering combat drone with twin rotors and targeting eye.',
    geometryHint: 'Chassis + twin rotor rings + sensor',
    buildPreview: () => gameModels.buildStrikeDroneRig('terra').root,
  },
  {
    id: 'police_cruiser_prop',
    nameUk: 'Поліцейський автоблокпост',
    nameEn: 'Police Roadblock Cruiser',
    category: 'vehicle_threat',
    status: 'procedural_only',
    sourceFile: 'src/game/models.ts',
    builderName: 'buildPoliceCruiserPropRig',
    suggestedGlbPath: 'public/3d/police_roadblock_car/base_basic_pbr.glb',
    whereUsedUk: 'Статичні перекриття траси поліцією.',
    whereUsedEn: 'Static police roadblock barricades.',
    descriptionUk:
      'Процедурна машина поліції з мигалкою, яка перекриває частину смуги.',
    descriptionEn: 'Procedural police cruiser with lightbar used in roadblocks.',
    geometryHint: 'Box/Extrude body + flashing lightbar',
    buildPreview: () => gameModels.buildPoliceCruiserPropRig().root,
  },

  // ── PICKUPS, TRAPS & FX ───────────────────────────────────────────────────
  {
    id: 'pickup_repair',
    nameUk: 'Пікап ремонту (Repair)',
    nameEn: 'Repair Pickup',
    category: 'pickup_fx',
    status: 'procedural_only',
    sourceFile: 'src/game/models.ts',
    builderName: 'buildPickupMesh',
    suggestedGlbPath: 'public/3d/pickup_repair/base_basic_pbr.glb',
    whereUsedUk: 'Підбір прямо на трасі під час гонки.',
    whereUsedEn: 'Floating collectible on all race tracks.',
    descriptionUk:
      'Обертова іконка відновлення броні авто.',
    descriptionEn: 'Rotating glowing armor repair pickup.',
    geometryHint: 'Cross/Box meshes + halo ring',
    buildPreview: () => gameModels.buildPickupMesh('repair'),
  },
  {
    id: 'pickup_ammo',
    nameUk: 'Пікап боєприпасів (Ammo)',
    nameEn: 'Ammo Pickup',
    category: 'pickup_fx',
    status: 'procedural_only',
    sourceFile: 'src/game/models.ts',
    builderName: 'buildPickupMesh',
    suggestedGlbPath: 'public/3d/pickup_ammo/base_basic_pbr.glb',
    whereUsedUk: 'Підбір прямо на трасі під час гонки.',
    whereUsedEn: 'Floating collectible on all race tracks.',
    descriptionUk:
      'Поповнює ракети/патрони та міни.',
    descriptionEn: 'Refills rockets and rear trap ammo.',
    geometryHint: 'Cylinders/Boxes + glowing ring',
    buildPreview: () => gameModels.buildPickupMesh('ammo'),
  },
  {
    id: 'pickup_cash',
    nameUk: 'Пікап кредитів (Cash)',
    nameEn: 'Cash Pickup',
    category: 'pickup_fx',
    status: 'procedural_only',
    sourceFile: 'src/game/models.ts',
    builderName: 'buildPickupMesh',
    suggestedGlbPath: 'public/3d/pickup_cash/base_basic_pbr.glb',
    whereUsedUk: 'Підбір прямо на трасі під час гонки.',
    whereUsedEn: 'Floating collectible on all race tracks.',
    descriptionUk:
      'Золотий бонус грошей на покупку авто та покращень.',
    descriptionEn: 'Spinning golden cash bonus token on the track.',
    geometryHint: 'Beveled coin/diamond + halo',
    buildPreview: () => gameModels.buildPickupMesh('cash'),
  },
  {
    id: 'pickup_nitro',
    nameUk: 'Пікап нітро (Nitro)',
    nameEn: 'Nitro Pickup',
    category: 'pickup_fx',
    status: 'procedural_only',
    sourceFile: 'src/game/models.ts',
    builderName: 'buildPickupMesh',
    suggestedGlbPath: 'public/3d/pickup_nitro/base_basic_pbr.glb',
    whereUsedUk: 'Підбір прямо на трасі під час гонки.',
    whereUsedEn: 'Floating collectible on all race tracks.',
    descriptionUk:
      'Поповнює заряд нітро-прискорювача.',
    descriptionEn: 'Refills nitro boost gauge on pickup.',
    geometryHint: 'Canister + emissive glow ring',
    buildPreview: () => gameModels.buildPickupMesh('nitro'),
  },
  {
    id: 'thermal_hazard',
    nameUk: 'Термічна пастка / лава',
    nameEn: 'Thermal Hazard Pool',
    category: 'pickup_fx',
    status: 'procedural_only',
    sourceFile: 'src/game/models.ts',
    builderName: 'buildThermalHazardMesh',
    suggestedGlbPath: 'public/3d/thermal_hazard/base_basic_pbr.glb',
    whereUsedUk: 'Лавові та промислові ділянки трас.',
    whereUsedEn: 'Volcanic and industrial track hazards.',
    descriptionUk:
      'Гаряча зона на поверхні дороги, яка завдає шкоди при проїзді.',
    descriptionEn: 'Glowing ground thermal hazard that damages vehicles driving over it.',
    geometryHint: 'Flat disk/ring + emissive core',
    buildPreview: () => gameModels.buildThermalHazardMesh(0xf97316).group,
  },
  {
    id: 'trap_mine',
    nameUk: 'Міна (задня зброя)',
    nameEn: 'Rear Mine Trap',
    category: 'pickup_fx',
    status: 'procedural_only',
    sourceFile: 'src/game/models.ts',
    builderName: 'buildTrapMesh',
    suggestedGlbPath: 'public/3d/trap_mine/base_basic_pbr.glb',
    whereUsedUk: 'Скидається машинами на трасу під час бою.',
    whereUsedEn: 'Dropped behind racers during combat.',
    descriptionUk:
      'Контактна протитранспортна міна з червоним світлодіодом.',
    descriptionEn: 'Proximity road mine with pulsing warning light.',
    geometryHint: 'Cylinder body + spikes + beacon',
    buildPreview: () => gameModels.buildTrapMesh('mine'),
  },
];

/** Builder names intentionally excluded from automatic discovery (cars, GLB loaders, wrappers). */
const SKIP_AUTO_BUILDERS = new Set<string>([
  'buildCombatCar',
  'buildAttackChopper',
  'buildPlanetAirUnit',
  'buildPlanetCargoUnit',
  'buildPlanetRoadworkRig',
  'buildPursuitInterceptorRig',
  'buildMlrsArtilleryRig',
  'buildPineTreeRig',
  'buildRoadblockBarrierMesh',
  'buildExplosiveBarrelCluster',
  'buildOverheadTrussArch',
  'buildTacticalCraneOrTower',
  'buildSemiTruckRig',
  'buildExcavatorRig',
  'buildRoadworkConeMesh',
  'buildDetourArrowSignRig',
  'buildShoulderProp',
  'buildRouteChangerOverpass',
  'buildProjectileMesh',
  'buildLaserBeamMesh',
  'buildHeavySiegeMissileMesh',
  'buildTargetZoneMesh',
]);

function inferCategoryFromName(name: string): ProceduralAssetCategory {
  const n = name.toLowerCase();
  if (n.includes('lunar') || n.includes('orbital')) return 'luna';
  if (n.includes('mars')) return 'mars';
  if (n.includes('kronos')) return 'kronos';
  if (n.includes('rock') || n.includes('cliff') || n.includes('spire') || n.includes('mesa')) return 'terrain_rock';
  if (n.includes('sign') || n.includes('gantry') || n.includes('chevron') || n.includes('marker')) return 'sign_gantry';
  if (n.includes('truck') || n.includes('car') || n.includes('drone') || n.includes('excavator') || n.includes('wreck')) return 'vehicle_threat';
  if (n.includes('pickup') || n.includes('trap') || n.includes('hazard') || n.includes('missile')) return 'pickup_fx';
  if (n.includes('barrel') || n.includes('barrier') || n.includes('cone') || n.includes('lamp') || n.includes('beacon')) return 'road_prop';
  return 'terra';
}

function prettifyBuilderName(fnName: string): string {
  return fnName
    .replace(/^build/, '')
    .replace(/(AAA|Rig|Mesh|Group)$/, '')
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .trim();
}

function toSnakeSlug(fnName: string): string {
  return fnName
    .replace(/^build/, '')
    .replace(/(AAA|Rig|Mesh|Group)$/, '')
    .replace(/([a-z0-9])([A-Z])/g, '$1_$2')
    .toLowerCase();
}

let cachedCatalog: ProceduralAssetEntry[] | null = null;

/**
 * Returns the full list of procedural (non-GLB) 3D assets in the game.
 * Automatically scans exported `build*` functions across core asset modules so
 * any newly created procedural object without a GLB binding appears automatically.
 */
export function getDiscoveredProceduralCatalog(): ProceduralAssetEntry[] {
  if (cachedCatalog) return cachedCatalog;

  const catalog: ProceduralAssetEntry[] = [...KNOWN_PROCEDURAL_CATALOG];
  const registeredBuilders = new Set(KNOWN_PROCEDURAL_CATALOG.map((e) => e.builderName));

  const scanSources: Array<{ file: string; mod: Record<string, unknown> }> = [
    { file: 'src/game/models.ts', mod: gameModels as unknown as Record<string, unknown> },
    { file: 'src/game/realisticProps.ts', mod: roadProps as unknown as Record<string, unknown> },
    { file: 'src/game/realisticRoadAssets.ts', mod: roadAssets as unknown as Record<string, unknown> },
    { file: 'src/game/realisticSigns.ts', mod: roadSigns as unknown as Record<string, unknown> },
    { file: 'src/game/realisticGantry.ts', mod: gantryMod as unknown as Record<string, unknown> },
  ];

  for (const src of scanSources) {
    for (const key of Object.keys(src.mod)) {
      if (!/^build[A-Z]/.test(key)) continue;
      if (registeredBuilders.has(key) || SKIP_AUTO_BUILDERS.has(key)) continue;
      const fn = src.mod[key];
      if (typeof fn !== 'function') continue;

      const label = prettifyBuilderName(key);
      const slug = toSnakeSlug(key);
      const category = inferCategoryFromName(key);
      registeredBuilders.add(key);

      catalog.push({
        id: `auto_${slug}`,
        nameUk: `${label} (авто)`,
        nameEn: `${label} (Auto)`,
        category,
        status: 'auto_detected',
        sourceFile: src.file,
        builderName: key,
        suggestedGlbPath: `public/3d/${slug}/base_basic_pbr.glb`,
        whereUsedUk: 'Автоматично знайдено в коді гри (без прив’язки до GLB).',
        whereUsedEn: 'Automatically detected in game code (no GLB binding yet).',
        descriptionUk: `Новий процедурний 3D-об’єкт (${key}), знайдений автоматично у ${src.file}. Створи відповідну GLB-модель і поклади за рекомендованим шляхом.`,
        descriptionEn: `Newly detected procedural 3D builder (${key}) in ${src.file}. Create a matching GLB asset and drop it at the suggested path.`,
        geometryHint: 'Auto-discovered Three.js builder',
        buildPreview: (textures) => {
          try {
            const out =
              fn.length >= 2
                ? (fn as (a: number, b: ProceduralTextures) => unknown)(0xf59e0b, textures)
                : (fn as () => unknown)();
            return extractObject3D(out) ?? emptyFallbackGroup(key);
          } catch {
            return emptyFallbackGroup(key);
          }
        },
      });
    }
  }

  cachedCatalog = catalog;
  return catalog;
}
