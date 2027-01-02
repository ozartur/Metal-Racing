import * as THREE from 'three';
import * as gameModels from './models';
import * as roadProps from './realisticProps';
import * as roadAssets from './realisticRoadAssets';
import * as roadSigns from './realisticSigns';
import * as gantryMod from './realisticGantry';
import * as modularAssets from './modularAssets';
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
  | 'pickup_fx'
  | 'modular_kit';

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
  { id: 'modular_kit', labelUk: 'Пазли / Замок', labelEn: 'Castle Kit', accent: '#c084fc' },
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
    nameUk: 'Кластер вибухових бочок (GLTF)',
    nameEn: 'Explosive Barrel Cluster (GLTF)',
    category: 'road_prop',
    status: 'fallback_no_glb',
    boundGlbUrl: '/3d/Barrel_01/Barrel_01_2k.gltf',
    sourceFile: 'src/game/realisticProps.ts',
    builderName: 'buildExplosiveBarrelClusterAAA',
    suggestedGlbPath: 'public/3d/Barrel_01/Barrel_01_2k.gltf',
    whereUsedUk: 'На всіх трасах як руйнівна перешкода, що вибухає від пострілу/удару.',
    whereUsedEn: 'Placed across tracks as destructible explosive hazards.',
    descriptionUk:
      'Підключено скановані Poly Haven PBR-бочки Barrel_01 + barrel_03 поверх процедурного резерву разом із накладеними сталевими стяжками, пряжками, дротами детонатора, масляною плямою та стробоскопами.',
    descriptionEn:
      'Bound to scanned Poly Haven PBR Barrel_01 + barrel_03 drums with overlaid steel straps, ratchet buckles, detonation wires, oil decal, and caged strobe beacons.',
    geometryHint: 'GLTF: Barrel_01 + barrel_03 + 3D straps/wires/beacons',
    buildPreview: () => roadProps.buildExplosiveBarrelClusterAAA(true),
    loadGameAsset: () => roadProps.buildExplosiveBarrelClusterAAAAsync(),
  },
  {
    id: 'shoulder_barrel_pallet',
    nameUk: 'Палета бочок (GLTF)',
    nameEn: 'Shoulder Barrel Pallet (GLTF)',
    category: 'road_prop',
    status: 'fallback_no_glb',
    boundGlbUrl: '/3d/barrel_03/barrel_03_2k.gltf',
    sourceFile: 'src/game/realisticProps.ts',
    builderName: 'buildShoulderBarrelPalletAAA',
    suggestedGlbPath: 'public/3d/barrel_03/barrel_03_2k.gltf',
    whereUsedUk: 'Декоративне узбіччя індустріальних трас.',
    whereUsedEn: 'Roadside clutter along industrial circuits.',
    descriptionUk:
      'Підключено скановані Poly Haven бочки Barrel_01 та barrel_03 на дерев’яній європалеті з клином, ременем-стяжкою та плямою мастила.',
    descriptionEn:
      'Upgraded with scanned Poly Haven Barrel_01 and barrel_03 drums mounted on a timber Euro-pallet with wheel chock, strap, and oil spill decal.',
    geometryHint: 'GLTF: Barrel_01 + barrel_03 + Euro-pallet overlay',
    buildPreview: () => roadProps.buildShoulderBarrelPalletAAA(true),
    loadGameAsset: () => roadProps.buildShoulderBarrelPalletAAAAsync(),
  },
  {
    id: 'poly_barrel_01_explosive',
    nameUk: 'Вибухова бочка (Barrel_01)',
    nameEn: 'Explosive Fuel Barrel (Barrel_01)',
    category: 'road_prop',
    status: 'fallback_no_glb',
    boundGlbUrl: '/3d/Barrel_01/Barrel_01_2k.gltf',
    sourceFile: 'src/game/modularAssets.ts',
    builderName: 'loadScannedBarrelTemplate(explosive)',
    suggestedGlbPath: 'public/3d/Barrel_01/Barrel_01_2k.gltf',
    whereUsedUk: 'У кластерах бочок на трасах, на палетах узбіччя та у тех-відсіку 3D-гаража.',
    whereUsedEn: 'Track explosive clusters, shoulder pallets, and 3D garage service bay.',
    descriptionUk:
      'Окрема 3D-деталь (пазлик): червона вибухова бочка 2K PBR (2 682 трикутники, спільна геометрія та матеріали).',
    descriptionEn:
      'Standalone puzzle-piece prop: red explosive hazard steel drum 2K PBR (2,682 tris, shared geometry/material).',
    geometryHint: 'GLTF: public/3d/Barrel_01/Barrel_01_2k.gltf',
    buildPreview: () => emptyFallbackGroup('poly_barrel_01_explosive'),
    loadGameAsset: () => modularAssets.loadScannedBarrelTemplate('explosive', 1.485),
  },
  {
    id: 'poly_barrel_03_weathered',
    nameUk: 'Сталева бочка зношена (barrel_03)',
    nameEn: 'Weathered Steel Barrel (barrel_03)',
    category: 'road_prop',
    status: 'fallback_no_glb',
    boundGlbUrl: '/3d/barrel_03/barrel_03_2k.gltf',
    sourceFile: 'src/game/modularAssets.ts',
    builderName: 'loadScannedBarrelTemplate(weathered)',
    suggestedGlbPath: 'public/3d/barrel_03/barrel_03_2k.gltf',
    whereUsedUk: 'У кластерах бочок на трасах, на палетах узбіччя та у тех-відсіку 3D-гаража.',
    whereUsedEn: 'Track explosive clusters, shoulder pallets, and 3D garage service bay.',
    descriptionUk:
      'Окрема 3D-деталь (пазлик): побита сталева бочка 2K PBR (1 473 трикутники, спільна геометрія та матеріали).',
    descriptionEn:
      'Standalone puzzle-piece prop: weathered steel drum 2K PBR (1,473 tris, shared geometry/material).',
    geometryHint: 'GLTF: public/3d/barrel_03/barrel_03_2k.gltf',
    buildPreview: () => emptyFallbackGroup('poly_barrel_03_weathered'),
    loadGameAsset: () => modularAssets.loadScannedBarrelTemplate('weathered', 1.485),
  },
  {
    id: 'portable_generator_unit',
    nameUk: 'Портативний генератор (GLTF)',
    nameEn: 'Portable Generator (GLTF)',
    category: 'road_prop',
    status: 'fallback_no_glb',
    boundGlbUrl: '/3d/portable_generator/portable_generator_2k.gltf',
    sourceFile: 'src/game/modularAssets.ts',
    builderName: 'loadPortableGeneratorTemplate',
    suggestedGlbPath: 'public/3d/portable_generator/portable_generator_2k.gltf',
    whereUsedUk: 'Встановлено у тех-відсіку 3D-гаража та біля зон ремонту/обвалів на трасах.',
    whereUsedEn: 'Placed inside the 3D garage service bay and trackside bridge/industrial repair zones.',
    descriptionUk:
      'Повна 4-вузлова модель жовтого бензинового генератора (корпус, циферблат, перемикач, тумблер). Не замінює великий футуристичний Power Generator.',
    descriptionEn:
      'Complete 4-node yellow frame portable generator (body, dial, switch, toggle). Complements the large futuristic Power Generator complex.',
    geometryHint: 'GLTF: public/3d/portable_generator/portable_generator_2k.gltf',
    buildPreview: () => emptyFallbackGroup('portable_generator_unit'),
    loadGameAsset: () => modularAssets.loadPortableGeneratorTemplate(1.45),
  },
  {
    id: 'modular_chainlink_fence_bay',
    nameUk: 'Паркан-сітка 2 секції (GLTF)',
    nameEn: 'Chainlink Fence 2-Bay (GLTF)',
    category: 'road_prop',
    status: 'fallback_no_glb',
    boundGlbUrl: '/3d/modular_chainlink_fence/modular_chainlink_fence_2k.gltf',
    sourceFile: 'src/game/modularAssets.ts',
    builderName: 'loadChainlinkFenceBayTemplate',
    suggestedGlbPath: 'public/3d/modular_chainlink_fence/modular_chainlink_fence_2k.gltf',
    whereUsedUk: 'Огородження промзон, ділянок обвалу мостів і фонова стіна тех-відсіку 3D-гаража.',
    whereUsedEn: 'Industrial compounds, collapsing bridge perimeters, and 3D garage service bay backdrop.',
    descriptionUk:
      'Зібраний модуль із 2 подвійних секцій та 3 стовпів із оптимізованою alphaTest-сіткою без втрат FPS.',
    descriptionEn:
      'Assembled 2-bay double-panel perimeter fence with 3 posts and crisp alphaTest wire cutout for 60+ FPS.',
    geometryHint: 'GLTF: modular_chainlink_fence (2-bay + alphaTest wire)',
    buildPreview: () => emptyFallbackGroup('modular_chainlink_fence_bay'),
    loadGameAsset: () => modularAssets.loadChainlinkFenceBayTemplate(),
  },
  {
    id: 'modular_chainlink_fence_gate',
    nameUk: 'Хвіртка паркана-сітки (пазл)',
    nameEn: 'Chainlink Fence Gate (Puzzle)',
    category: 'road_prop',
    status: 'fallback_no_glb',
    boundGlbUrl: '/3d/modular_chainlink_fence/modular_chainlink_fence_2k.gltf',
    sourceFile: 'src/game/modularAssets.ts',
    builderName: 'loadChainlinkFenceGateTemplate',
    suggestedGlbPath: 'public/3d/modular_chainlink_fence/modular_chainlink_fence_2k.gltf',
    whereUsedUk: 'Готовий модуль входу (рама + дверцята + засув) для промислових зон та майбутніх карт.',
    whereUsedEn: 'Ready-made entry assembly (frame + gate + latch) for compounds and future maps.',
    descriptionUk:
      'Точно зібрана хвіртка з рамкою, сітчастими дверцятами та засувом із набору modular_chainlink_fence.',
    descriptionEn:
      'Precisely aligned gate door, frame, and latch extracted from modular_chainlink_fence.',
    geometryHint: 'GLTF: modular_chainlink_fence (door frame + gate + latch)',
    buildPreview: () => emptyFallbackGroup('modular_chainlink_fence_gate'),
    loadGameAsset: () => modularAssets.loadChainlinkFenceGateTemplate(),
  },
  {
    id: 'modular_chainlink_fence_single',
    nameUk: 'Секція паркана одинарна (пазл)',
    nameEn: 'Chainlink Fence Single Panel',
    category: 'road_prop',
    status: 'fallback_no_glb',
    boundGlbUrl: '/3d/modular_chainlink_fence/modular_chainlink_fence_2k.gltf',
    sourceFile: 'src/game/modularAssets.ts',
    builderName: 'loadChainlinkFencePanelTemplate',
    suggestedGlbPath: 'public/3d/modular_chainlink_fence/modular_chainlink_fence_2k.gltf',
    whereUsedUk: 'Готовий вузький пазл паркана (1 секція + 2 стовпи) для швидкого збирання огорож.',
    whereUsedEn: 'Compact single-bay fence piece (1 panel + 2 posts) for snapping custom perimeters.',
    descriptionUk:
      'Одинарна секція рабиці зі стовпами та alphaTest-матеріалом для швидкого компонування периметрів.',
    descriptionEn:
      'Single chainlink wire panel flanked by end posts using alphaTest cutout shading.',
    geometryHint: 'GLTF: modular_chainlink_fence (single panel + 2 posts)',
    buildPreview: () => emptyFallbackGroup('modular_chainlink_fence_single'),
    loadGameAsset: () => modularAssets.loadChainlinkFencePanelTemplate(),
  },
  {
    id: 'industrial_storage_cart_unit',
    nameUk: 'Індустріальний візок (GLTF)',
    nameEn: 'Industrial Storage Cart (GLTF)',
    category: 'road_prop',
    status: 'fallback_no_glb',
    boundGlbUrl: '/3d/industrial_storage_cart/industrial_storage_cart_2k.gltf',
    sourceFile: 'src/game/modularAssets.ts',
    builderName: 'loadIndustrialStorageCartTemplate',
    suggestedGlbPath: 'public/3d/industrial_storage_cart/industrial_storage_cart_2k.gltf',
    whereUsedUk: 'У тех-відсіку 3D-гаража та біля зон ремонту/генераторів на трасах.',
    whereUsedEn: '3D garage service bay and trackside repair/generator compounds.',
    descriptionUk:
      'Металевий двоярусний візок на колесах (2K PBR, 18 902 трикутники, спільна геометрія/матеріали).',
    descriptionEn:
      'Wheeled steel industrial utility cart (2K PBR, 18,902 tris, shared geometry/material).',
    geometryHint: 'GLTF: public/3d/industrial_storage_cart/industrial_storage_cart_2k.gltf',
    buildPreview: () => emptyFallbackGroup('industrial_storage_cart_unit'),
    loadGameAsset: () => modularAssets.loadIndustrialStorageCartTemplate(1.38),
  },
  {
    id: 'worn_metal_rack_unit',
    nameUk: 'Металевий стелаж (GLTF)',
    nameEn: 'Worn Metal Rack (GLTF)',
    category: 'road_prop',
    status: 'fallback_no_glb',
    boundGlbUrl: '/3d/worn_metal_rack/worn_metal_rack_2k.gltf',
    sourceFile: 'src/game/modularAssets.ts',
    builderName: 'loadWornMetalRackTemplate',
    suggestedGlbPath: 'public/3d/worn_metal_rack/worn_metal_rack_2k.gltf',
    whereUsedUk: 'У 3D-гаражі (обабіч зони зброї та тех-відсіку з балончиками фарби на полицях).',
    whereUsedEn: '3D garage bunker flanking the armory and tuning bay (stocked with spray cans).',
    descriptionUk:
      'Зношений 4-ярусний сталевий стелаж (2K PBR: diff/nor_gl/arm, 7 224 вершини, спільна геометрія/матеріали).',
    descriptionEn:
      'Weathered 4-shelf steel workshop rack (2K PBR: diff/nor_gl/arm, 7,224 verts, shared geometry/material).',
    geometryHint: 'GLTF: public/3d/worn_metal_rack/worn_metal_rack_2k.gltf',
    buildPreview: () => emptyFallbackGroup('worn_metal_rack_unit'),
    loadGameAsset: () => modularAssets.loadWornMetalRackTemplate(2.08),
  },
  {
    id: 'spray_paint_bottles_02_unit',
    nameUk: 'Балончики фарби 02 (GLTF)',
    nameEn: 'Spray Paint Bottles 02 (GLTF)',
    category: 'road_prop',
    status: 'fallback_no_glb',
    boundGlbUrl: '/3d/spray_paint_bottles_02/spray_paint_bottles_02_2k.gltf',
    sourceFile: 'src/game/modularAssets.ts',
    builderName: 'loadSprayPaintBottlesTemplate',
    suggestedGlbPath: 'public/3d/spray_paint_bottles_02/spray_paint_bottles_02_2k.gltf',
    whereUsedUk: 'У 3D-гаражі на полицях металевих стелажів та на індустріальному візку.',
    whereUsedEn: '3D garage bunker across the worn metal rack shelves and rolling storage cart.',
    descriptionUk:
      'Реальна пара балончиків фарби Poly Haven (цілий + помʼятий, 2K PBR: diff/nor_gl/arm, спільна геометрія/матеріали).',
    descriptionEn:
      'Real Poly Haven aerosol spray can pair (intact + dented, 2K PBR: diff/nor_gl/arm, shared geometry/material).',
    geometryHint: 'GLTF: public/3d/spray_paint_bottles_02/spray_paint_bottles_02_2k.gltf',
    buildPreview: () => emptyFallbackGroup('spray_paint_bottles_02_unit'),
    loadGameAsset: () => modularAssets.loadSprayPaintBottlesTemplate(0.25),
  },
  {
    id: 'spray_paint_bottles_01_unit',
    nameUk: 'Балончики фарби 01 (GLTF)',
    nameEn: 'Spray Paint Bottles 01 (GLTF)',
    category: 'road_prop',
    status: 'fallback_no_glb',
    boundGlbUrl: '/3d/spray_paint_bottles/spray_paint_bottles_2k.gltf',
    sourceFile: 'src/game/modularAssets.ts',
    builderName: 'loadSprayPaintBottles01Template',
    suggestedGlbPath: 'public/3d/spray_paint_bottles/spray_paint_bottles_2k.gltf',
    whereUsedUk: 'У 3D-гаражі на стелажах, візку та верстаку біля ящика інструментів.',
    whereUsedEn: '3D garage bunker across racks, rolling cart, and right workbench.',
    descriptionUk: 'Пара чистий + забруднений аерозольний балончик Poly Haven (2K PBR).',
    descriptionEn: 'Poly Haven clean + weathered aerosol spray can pair (2K PBR).',
    geometryHint: 'GLTF: public/3d/spray_paint_bottles/spray_paint_bottles_2k.gltf',
    buildPreview: () => emptyFallbackGroup('spray_paint_bottles_01_unit'),
    loadGameAsset: () => modularAssets.loadSprayPaintBottles01Template(0.26),
  },
  {
    id: 'lubricant_spray_2k_unit',
    nameUk: 'Мастило-спрей WD-тип (GLTF)',
    nameEn: 'Lubricant Spray Can (GLTF)',
    category: 'road_prop',
    status: 'fallback_no_glb',
    boundGlbUrl: '/3d/lubricant_spray_2k/lubricant_spray_2k.gltf',
    sourceFile: 'src/game/modularAssets.ts',
    builderName: 'loadLubricantSprayTemplate',
    suggestedGlbPath: 'public/3d/lubricant_spray_2k/lubricant_spray_2k.gltf',
    whereUsedUk: 'У 3D-гаражі на стелажах, індустріальному візку та верстаку.',
    whereUsedEn: '3D garage shelves, rolling cart, and workbench.',
    descriptionUk: 'Металевий балончик мастила з приклеєною трубочкою (2K PBR).',
    descriptionEn: 'Aerosol lubricant tin with taped precision straw (2K PBR).',
    geometryHint: 'GLTF: public/3d/lubricant_spray_2k/lubricant_spray_2k.gltf',
    buildPreview: () => emptyFallbackGroup('lubricant_spray_2k_unit'),
    loadGameAsset: () => modularAssets.loadLubricantSprayTemplate(0.21),
  },
  {
    id: 'ratchet_wrench_large_original',
    nameUk: 'Вороток / тріскачка велика (оригінал, GLTF)',
    nameEn: 'Ratchet Wrench Large (Original Chrome, GLTF)',
    category: 'road_prop',
    status: 'fallback_no_glb',
    boundGlbUrl: '/3d/ratchet_wrench/ratchet_wrench_2k.gltf',
    sourceFile: 'src/game/modularAssets.ts',
    builderName: 'loadRatchetWrenchTemplate(0.2462, original)',
    suggestedGlbPath: 'public/3d/ratchet_wrench/ratchet_wrench_2k.gltf',
    whereUsedUk: 'У 3D-гаражі на правому малому стелажі (`rackR`, полиця 1.544 м).',
    whereUsedEn: '3D garage right small rack (`rackR`, eye-level shelf 1.544 m).',
    descriptionUk: 'Повнорозмірний вороток Poly Haven в оригінальному масштабі 24.6 см із заводським хром-PBR.',
    descriptionEn: 'Full-size Poly Haven ratchet wrench at native 24.6 cm scale with original chrome PBR.',
    geometryHint: 'GLTF: public/3d/ratchet_wrench/ratchet_wrench_2k.gltf',
    buildPreview: () => emptyFallbackGroup('ratchet_wrench_large_original'),
    loadGameAsset: () => modularAssets.loadRatchetWrenchTemplate(0.2462, 'original'),
  },
  {
    id: 'ratchet_wrench_small_original',
    nameUk: 'Вороток / тріскачка мала (16.5 см, GLTF)',
    nameEn: 'Ratchet Wrench Small (16.5 cm Chrome, GLTF)',
    category: 'road_prop',
    status: 'fallback_no_glb',
    boundGlbUrl: '/3d/ratchet_wrench/ratchet_wrench_2k.gltf',
    sourceFile: 'src/game/modularAssets.ts',
    builderName: 'loadRatchetWrenchTemplate(0.165, original)',
    suggestedGlbPath: 'public/3d/ratchet_wrench/ratchet_wrench_2k.gltf',
    whereUsedUk: 'У 3D-гаражі на правому малому стелажі (`rackR`) поруч із великим воротком.',
    whereUsedEn: '3D garage right small rack (`rackR`) paired beside the full-size wrench.',
    descriptionUk: 'Компактна версія 16.5 см (як реальний 1/4" вороток) в оригінальному хром-PBR.',
    descriptionEn: 'Compact 16.5 cm ratchet wrench (real 1/4" drive ratio) in original chrome PBR.',
    geometryHint: 'GLTF: ratchet_wrench scaled to 0.165 m',
    buildPreview: () => emptyFallbackGroup('ratchet_wrench_small_original'),
    loadGameAsset: () => modularAssets.loadRatchetWrenchTemplate(0.165, 'original'),
  },
  {
    id: 'ratchet_wrench_rusted_pbr',
    nameUk: 'Вороток / тріскачка іржава (rusty_metal_04 PBR)',
    nameEn: 'Ratchet Wrench Rusted (PBR)',
    category: 'road_prop',
    status: 'fallback_no_glb',
    boundGlbUrl: '/3d/ratchet_wrench/ratchet_wrench_2k.gltf',
    sourceFile: 'src/game/modularAssets.ts',
    builderName: 'loadRatchetWrenchTemplate(0.2462, rusted)',
    suggestedGlbPath: 'public/3d/textures/rusty_metal_04_diff_2k.jpg',
    whereUsedUk: 'У 3D-гаражі на правому малому стелажі (`rackR`) справа від пари хромованих воротків.',
    whereUsedEn: '3D garage right small rack (`rackR`) beside the chrome wrench pair.',
    descriptionUk:
      'Реалістично зістарений вороток 24.6 см із накладеними PBR-картами `rusty_metal_04` (diff/nor_gl/rough).',
    descriptionEn:
      'Weathered 24.6 cm ratchet wrench textured with real `rusty_metal_04` PBR maps (diff/nor_gl/rough).',
    geometryHint: 'GLTF ratchet_wrench + rusty_metal_04 2K PBR',
    buildPreview: () => emptyFallbackGroup('ratchet_wrench_rusted_pbr'),
    loadGameAsset: () => modularAssets.loadRatchetWrenchTemplate(0.2462, 'rusted'),
  },
  {
    id: 'old_tyre_unit',
    nameUk: 'Автомобільна шина (GLTF)',
    nameEn: 'Old Tyre (GLTF)',
    category: 'road_prop',
    status: 'fallback_no_glb',
    boundGlbUrl: '/3d/old_tyre/old_tyre_2k.gltf',
    sourceFile: 'src/game/modularAssets.ts',
    builderName: 'loadOldTyreTemplate',
    suggestedGlbPath: 'public/3d/old_tyre/old_tyre_2k.gltf',
    whereUsedUk: 'У 3D-гаражі на високому лівому стелажі 6.2 м (різна ширина та діаметр, рядами й стопками).',
    whereUsedEn: '3D garage tall left 6.2 m rack (varied widths/diameters in rows and flat stacks).',
    descriptionUk:
      'Скан старої автошини Poly Haven (0.60 × 0.60 × 0.165 м, внутрішній отвір 0.3305 м, 2K PBR).',
    descriptionEn:
      'Poly Haven scanned rubber tire (0.60 × 0.60 × 0.165 m native, 0.3305 m inner bead, 2K PBR).',
    geometryHint: 'GLTF: public/3d/old_tyre/old_tyre_2k.gltf',
    buildPreview: () => emptyFallbackGroup('old_tyre_unit'),
    loadGameAsset: () => modularAssets.loadOldTyreTemplate(0.88, 1.35),
  },
  {
    id: 'rusted_wheel_rim_01_unit',
    nameUk: 'Іржавий диск 01 (GLTF)',
    nameEn: 'Rusted Wheel Rim 01 (GLTF)',
    category: 'road_prop',
    status: 'fallback_no_glb',
    boundGlbUrl: '/3d/rusted_wheel_rim/rusted_wheel_rim_01_2k.gltf',
    sourceFile: 'src/game/modularAssets.ts',
    builderName: 'loadRustedWheelRimTemplate(01, rusted)',
    suggestedGlbPath: 'public/3d/rusted_wheel_rim/rusted_wheel_rim_01_2k.gltf',
    whereUsedUk: 'У 3D-гаражі на високому правому стелажі дисків 6.2 м.',
    whereUsedEn: '3D garage tall right 6.2 m rim & hardware rack.',
    descriptionUk:
      'Старий сталевий колісний диск Poly Haven (01, 2K PBR). Підтримує металеві PBR-фініші (brushed_steel / gunmetal / bronze / titanium / chrome / weathered_iron).',
    descriptionEn:
      'Poly Haven steel wheel rim 01 (2K PBR). Supports restored metal PBR finishes.',
    geometryHint: 'GLTF: public/3d/rusted_wheel_rim/rusted_wheel_rim_01_2k.gltf',
    buildPreview: () => emptyFallbackGroup('rusted_wheel_rim_01_unit'),
    loadGameAsset: () => modularAssets.loadRustedWheelRimTemplate('01', 0.72, 'rusted', 1.2),
  },
  {
    id: 'rusted_wheel_rim_02_unit',
    nameUk: 'Іржавий диск 02 (GLTF)',
    nameEn: 'Rusted Wheel Rim 02 (GLTF)',
    category: 'road_prop',
    status: 'fallback_no_glb',
    boundGlbUrl: '/3d/rusted_wheel_rim_02/rusted_wheel_rim_02_2k.gltf',
    sourceFile: 'src/game/modularAssets.ts',
    builderName: 'loadRustedWheelRimTemplate(02, rusted)',
    suggestedGlbPath: 'public/3d/rusted_wheel_rim_02/rusted_wheel_rim_02_2k.gltf',
    whereUsedUk: 'У 3D-гаражі на високому правому стелажі дисків 6.2 м.',
    whereUsedEn: '3D garage tall right 6.2 m rim & hardware rack.',
    descriptionUk:
      'Другий варіант штампованого диска Poly Haven (02, 2K PBR; текстури вирівняно у підпапці textures/).',
    descriptionEn:
      'Second Poly Haven stamped wheel rim variant (02, 2K PBR; textures placed in textures/ matching GLTF URIs).',
    geometryHint: 'GLTF: public/3d/rusted_wheel_rim_02/rusted_wheel_rim_02_2k.gltf',
    buildPreview: () => emptyFallbackGroup('rusted_wheel_rim_02_unit'),
    loadGameAsset: () => modularAssets.loadRustedWheelRimTemplate('02', 0.68, 'rusted', 1.15),
  },
  {
    id: 'wheel_rim_01_brushed_steel',
    nameUk: 'Диск 01 — шліфована сталь (PBR)',
    nameEn: 'Wheel Rim 01 — Brushed Steel (PBR)',
    category: 'road_prop',
    status: 'fallback_no_glb',
    boundGlbUrl: '/3d/rusted_wheel_rim/rusted_wheel_rim_01_2k.gltf',
    sourceFile: 'src/game/modularAssets.ts',
    builderName: 'loadRustedWheelRimTemplate(01, brushed_steel)',
    suggestedGlbPath: 'public/3d/textures/metal_plate_diff_2k.jpg',
    whereUsedUk: 'На правому високому стелажі 3D-гаража (без шини, полупрофілем).',
    whereUsedEn: 'Tall right 3D garage rack (bare restored rim displayed semi-profile).',
    descriptionUk: 'Реставрований металевий диск 01 із реальними PBR-картами metal_plate (diff/nor/rough).',
    descriptionEn: 'Restored rim 01 using real metal_plate PBR maps (diff/nor/rough).',
    geometryHint: 'GLTF rim 01 + metal_plate 2K PBR',
    buildPreview: () => emptyFallbackGroup('wheel_rim_01_brushed_steel'),
    loadGameAsset: () => modularAssets.loadRustedWheelRimTemplate('01', 0.74, 'brushed_steel', 1.35),
  },
  {
    id: 'wheel_rim_02_bronze',
    nameUk: 'Диск 02 — анодована бронза (PBR)',
    nameEn: 'Wheel Rim 02 — Anodized Bronze (PBR)',
    category: 'road_prop',
    status: 'fallback_no_glb',
    boundGlbUrl: '/3d/rusted_wheel_rim_02/rusted_wheel_rim_02_2k.gltf',
    sourceFile: 'src/game/modularAssets.ts',
    builderName: 'loadRustedWheelRimTemplate(02, bronze)',
    suggestedGlbPath: 'public/3d/textures/metal_plate_diff_2k.jpg',
    whereUsedUk: 'На правому високому стелажі 3D-гаража (без шини, полупрофілем).',
    whereUsedEn: 'Tall right 3D garage rack (bare anodized bronze rim).',
    descriptionUk: 'Реставрований металевий диск 02 із бронзовим PBR-покриттям metal_plate.',
    descriptionEn: 'Restored rim 02 with anodized bronze metal_plate PBR finish.',
    geometryHint: 'GLTF rim 02 + metal_plate 2K PBR',
    buildPreview: () => emptyFallbackGroup('wheel_rim_02_bronze'),
    loadGameAsset: () => modularAssets.loadRustedWheelRimTemplate('02', 0.68, 'bronze', 1.25),
  },
  {
    id: 'mounted_wheel_01_chrome',
    nameUk: 'Колесо в зборі: шина + хром диск 01',
    nameEn: 'Mounted Wheel: Tyre + Chrome Rim 01',
    category: 'road_prop',
    status: 'fallback_no_glb',
    boundGlbUrl: '/3d/old_tyre/old_tyre_2k.gltf',
    sourceFile: 'src/game/modularAssets.ts',
    builderName: 'loadMountedWheelTemplate(01, chrome)',
    suggestedGlbPath: 'public/3d/old_tyre/old_tyre_2k.gltf',
    whereUsedUk: 'Вітринне колесо на високих стелажах 3D-гаража (виставлене полупрофілем).',
    whereUsedEn: 'Showcase mounted wheel on tall 3D garage racks (angled semi-profile).',
    descriptionUk: 'Точна посадка диска 01 (chrome PBR) всередині шини old_tyre без зазорів.',
    descriptionEn: 'Precision bead-seated chrome rim 01 mounted inside old_tyre.',
    geometryHint: 'old_tyre + rim_01 (0.595 bead ratio)',
    buildPreview: () => emptyFallbackGroup('mounted_wheel_01_chrome'),
    loadGameAsset: () => modularAssets.loadMountedWheelTemplate('01', 'chrome', 0.94, 1.45),
  },
  {
    id: 'mounted_wheel_02_gunmetal',
    nameUk: 'Колесо в зборі: шина + gunmetal диск 02',
    nameEn: 'Mounted Wheel: Tyre + Gunmetal Rim 02',
    category: 'road_prop',
    status: 'fallback_no_glb',
    boundGlbUrl: '/3d/old_tyre/old_tyre_2k.gltf',
    sourceFile: 'src/game/modularAssets.ts',
    builderName: 'loadMountedWheelTemplate(02, gunmetal)',
    suggestedGlbPath: 'public/3d/old_tyre/old_tyre_2k.gltf',
    whereUsedUk: 'Вітринне колесо на високому правому стелажі 3D-гаража.',
    whereUsedEn: 'Showcase mounted wheel on tall right 3D garage rack.',
    descriptionUk: 'Точна посадка диска 02 (gunmetal PBR) всередині широкої шини old_tyre.',
    descriptionEn: 'Precision bead-seated gunmetal rim 02 mounted inside wide old_tyre.',
    geometryHint: 'old_tyre + rim_02 (0.602 bead ratio)',
    buildPreview: () => emptyFallbackGroup('mounted_wheel_02_gunmetal'),
    loadGameAsset: () => modularAssets.loadMountedWheelTemplate('02', 'gunmetal', 0.96, 1.52),
  },
  {
    id: 'caged_hanging_light_unit',
    nameUk: 'Підвісний світильник у клітці (GLTF)',
    nameEn: 'Caged Hanging Light (GLTF)',
    category: 'road_prop',
    status: 'fallback_no_glb',
    boundGlbUrl: '/3d/caged_hanging_light/caged_hanging_light_2k.gltf',
    sourceFile: 'src/game/modularAssets.ts',
    builderName: 'loadCagedHangingLightTemplate',
    suggestedGlbPath: 'public/3d/caged_hanging_light/caged_hanging_light_2k.gltf',
    whereUsedUk: '6 стельових підвісів 3D-гаража (теплі та холодні).',
    whereUsedEn: '6 ceiling pendants inside the 3D garage bunker (warm/cool).',
    descriptionUk: 'Індустріальний світильник у захисній сітці з emissive-трубкою (2K PBR).',
    descriptionEn: 'Caged industrial ceiling pendant with emissive tube (2K PBR).',
    geometryHint: 'GLTF: public/3d/caged_hanging_light/caged_hanging_light_2k.gltf',
    buildPreview: () => emptyFallbackGroup('caged_hanging_light_unit'),
    loadGameAsset: () => modularAssets.loadCagedHangingLightTemplate(2.15),
  },
  {
    id: 'industrial_wall_lamp_unit',
    nameUk: 'Настінний бронеліхтар (GLTF)',
    nameEn: 'Industrial Wall Lamp (GLTF)',
    category: 'road_prop',
    status: 'fallback_no_glb',
    boundGlbUrl: '/3d/industrial_wall_lamp/industrial_wall_lamp_2k.gltf',
    sourceFile: 'src/game/modularAssets.ts',
    builderName: 'loadIndustrialWallLampTemplate',
    suggestedGlbPath: 'public/3d/industrial_wall_lamp/industrial_wall_lamp_2k.gltf',
    whereUsedUk: '10 бра на колонах і задній стіні 3D-гаража.',
    whereUsedEn: '10 column and rear wall bulkhead sconces in the 3D garage.',
    descriptionUk: 'Настінний ліхтар із прозорим склом (не затемнюється як CCTV) та теплою/холодною колбою.',
    descriptionEn: 'Armored wall bulkhead lamp with translucent glass dome and filament glow.',
    geometryHint: 'GLTF: public/3d/industrial_wall_lamp/industrial_wall_lamp_2k.gltf',
    buildPreview: () => emptyFallbackGroup('industrial_wall_lamp_unit'),
    loadGameAsset: () => modularAssets.loadIndustrialWallLampTemplate(0.82),
  },
  {
    id: 'mounted_fluorescent_lights_b',
    nameUk: 'Стельова лампа денного світла B (GLTF)',
    nameEn: 'Mounted Fluorescent Light B (GLTF)',
    category: 'road_prop',
    status: 'fallback_no_glb',
    boundGlbUrl: '/3d/mounted_fluorescent_lights/mounted_fluorescent_lights_2k.gltf',
    sourceFile: 'src/game/modularAssets.ts',
    builderName: 'loadMountedFluorescentLightTemplate(b)',
    suggestedGlbPath: 'public/3d/mounted_fluorescent_lights/mounted_fluorescent_lights_2k.gltf',
    whereUsedUk: 'Над подіумом 3D-гаража замість процедурних білих коробів.',
    whereUsedEn: 'Mounted under the overhead lightbar rig in the 3D garage.',
    descriptionUk: 'Здвоєна люмінесцентна балка Poly Haven (варіант B, 2K PBR).',
    descriptionEn: 'Twin-tube Poly Haven mounted fluorescent fixture (variant B, 2K PBR).',
    geometryHint: 'GLTF: mounted_fluorescent_lights_b',
    buildPreview: () => emptyFallbackGroup('mounted_fluorescent_lights_b'),
    loadGameAsset: () => modularAssets.loadMountedFluorescentLightTemplate('b', 4.6),
  },
  {
    id: 'mounted_fluorescent_lights_g',
    nameUk: 'Стельова лампа з решіткою G (GLTF)',
    nameEn: 'Mounted Fluorescent Light G (GLTF)',
    category: 'road_prop',
    status: 'fallback_no_glb',
    boundGlbUrl: '/3d/mounted_fluorescent_lights/mounted_fluorescent_lights_2k.gltf',
    sourceFile: 'src/game/modularAssets.ts',
    builderName: 'loadMountedFluorescentLightTemplate(g)',
    suggestedGlbPath: 'public/3d/mounted_fluorescent_lights/mounted_fluorescent_lights_2k.gltf',
    whereUsedUk: '4 світильники під сталевими фермами стелі 3D-гаража.',
    whereUsedEn: '4 fixtures suspended beneath the steel ceiling trusses in the 3D garage.',
    descriptionUk: 'Промисловий люмінесцентний корпус із відбивачем (варіант G, 2K PBR).',
    descriptionEn: 'Baffled industrial mounted fluorescent fixture (variant G, 2K PBR).',
    geometryHint: 'GLTF: mounted_fluorescent_lights_g',
    buildPreview: () => emptyFallbackGroup('mounted_fluorescent_lights_g'),
    loadGameAsset: () => modularAssets.loadMountedFluorescentLightTemplate('g', 3.6),
  },
  {
    id: 'portable_searchlight_unit',
    nameUk: 'Переносний ліхтар-прожектор (GLTF)',
    nameEn: 'Portable Searchlight (GLTF)',
    category: 'road_prop',
    status: 'fallback_no_glb',
    boundGlbUrl: '/3d/portable_searchlight/portable_searchlight_2k.gltf',
    sourceFile: 'src/game/modularAssets.ts',
    builderName: 'loadPortableSearchlightTemplate',
    suggestedGlbPath: 'public/3d/portable_searchlight/portable_searchlight_2k.gltf',
    whereUsedUk: 'У 3D-гаражі на передньому краю візка, на правому верстаку біля тулбокса та біля збройового ящика.',
    whereUsedEn: '3D garage front edge of rolling cart, right workbench beside tool chest, and armory crate pad.',
    descriptionUk: 'Ручний акумуляторний прожектор Poly Haven у реальному масштабі (~26 см) зі збалансованим склом лінзи (2K PBR).',
    descriptionEn: 'Handheld Poly Haven portable searchlight at true ~26 cm scale with balanced lens glass (2K PBR).',
    geometryHint: 'GLTF: public/3d/portable_searchlight/portable_searchlight_2k.gltf',
    buildPreview: () => emptyFallbackGroup('portable_searchlight_unit'),
    loadGameAsset: () => modularAssets.loadPortableSearchlightTemplate(0.26),
  },
  {
    id: 'flood_lights_double_a_both',
    nameUk: 'Штативний прожектор Double A (обидві лампи)',
    nameEn: 'Tripod Floodlight Double A (Both Heads)',
    category: 'road_prop',
    status: 'fallback_no_glb',
    boundGlbUrl: '/3d/flood_lights/flood_lights_2k.gltf',
    sourceFile: 'src/game/modularAssets.ts',
    builderName: 'loadFloodLightsTemplate(double_a, both)',
    suggestedGlbPath: 'public/3d/flood_lights/flood_lights_2k.gltf',
    whereUsedUk:
      'У 3D-гаражі (пара з double_b right) та готовий модуль для блокпостів на НЕ-футуристичних планетах (НЕ для Kronos-V!).',
    whereUsedEn:
      '3D garage and ready-made module for checkpoints on non-Kronos planets (NOT futuristic Kronos-V).',
    descriptionUk:
      'Автодетекція реального 3D-центру кожної лампи (без фейкового x=0 променя). Правило пари: resolveFloodlightPairModes() забороняє left+left та right+right.',
    descriptionEn:
      'Auto-detects actual 3D bulb lens centers for accurate per-head glare/beams. Pair rule forbids left+left or right+right.',
    geometryHint: 'GLTF: flood_lights_standing_double_a (both)',
    buildPreview: () => emptyFallbackGroup('flood_lights_double_a_both'),
    loadGameAsset: () => modularAssets.loadFloodLightsTemplate('double_a', 2.65, 'both'),
  },
  {
    id: 'flood_lights_double_b_right',
    nameUk: 'Штативний прожектор Double B (права лампа)',
    nameEn: 'Tripod Floodlight Double B (Right Head)',
    category: 'road_prop',
    status: 'fallback_no_glb',
    boundGlbUrl: '/3d/flood_lights/flood_lights_2k.gltf',
    sourceFile: 'src/game/modularAssets.ts',
    builderName: 'loadFloodLightsTemplate(double_b, right)',
    suggestedGlbPath: 'public/3d/flood_lights/flood_lights_2k.gltf',
    whereUsedUk:
      'У 3D-гаражі та для блокпостів НЕ-Kronos планет. Ставити лише в парі з left або both (НІКОЛИ з іншим right!).',
    whereUsedEn:
      '3D garage and non-Kronos planet checkpoints. Pair ONLY with left or both (NEVER right+right).',
    descriptionUk:
      'Ліва колба вимкнена (матово-темна), світить лише права голова з реального 3D-центру лінзи.',
    descriptionEn:
      'Left bulb unlit/frosted, right head emissive with beam anchored strictly at its real glass center.',
    geometryHint: 'GLTF: flood_lights_standing_double_b (right)',
    buildPreview: () => emptyFallbackGroup('flood_lights_double_b_right'),
    loadGameAsset: () => modularAssets.loadFloodLightsTemplate('double_b', 2.65, 'right'),
  },
  {
    id: 'flood_lights_double_c_left',
    nameUk: 'Штативний прожектор Double C (ліва лампа)',
    nameEn: 'Tripod Floodlight Double C (Left Head)',
    category: 'road_prop',
    status: 'fallback_no_glb',
    boundGlbUrl: '/3d/flood_lights/flood_lights_2k.gltf',
    sourceFile: 'src/game/modularAssets.ts',
    builderName: 'loadFloodLightsTemplate(double_c, left)',
    suggestedGlbPath: 'public/3d/flood_lights/flood_lights_2k.gltf',
    whereUsedUk:
      'У 3D-гаражі (+Z діагональ) та для блокпостів НЕ-Kronos планет. Ставити лише в парі з right або both (НІКОЛИ з іншим left!).',
    whereUsedEn:
      '3D garage (+Z diagonal) and non-Kronos planet checkpoints. Pair ONLY with right or both (NEVER left+left).',
    descriptionUk:
      'Світить лише ліва голова (нижчий штатив Double C); права вимкнена. Перевіряти через resolveFloodlightPairModes().',
    descriptionEn:
      'Left head emissive on lower-bar Double C tripod; right bulb off. Validate pairs via resolveFloodlightPairModes().',
    geometryHint: 'GLTF: flood_lights_standing_double_c (left)',
    buildPreview: () => emptyFallbackGroup('flood_lights_double_c_left'),
    loadGameAsset: () => modularAssets.loadFloodLightsTemplate('double_c', 2.65, 'left'),
  },
  {
    id: 'flood_lights_single_unit',
    nameUk: 'Штативний прожектор Single (1 лампа)',
    nameEn: 'Tripod Floodlight Single (1 Head)',
    category: 'road_prop',
    status: 'fallback_no_glb',
    boundGlbUrl: '/3d/flood_lights/flood_lights_2k.gltf',
    sourceFile: 'src/game/modularAssets.ts',
    builderName: 'loadFloodLightsTemplate(single)',
    suggestedGlbPath: 'public/3d/flood_lights/flood_lights_2k.gltf',
    whereUsedUk:
      'Готовий одиночний штативний прожектор для ремонтних зон та блокпостів НЕ-Kronos планет.',
    whereUsedEn:
      'Ready-made single-head tripod floodlight for service bays & non-Kronos planet checkpoints.',
    descriptionUk: 'Компактна однолампова стійка Poly Haven (2K PBR) з авто-центрованим променем.',
    descriptionEn: 'Compact single-head Poly Haven tripod floodlight (2K PBR) with auto-centered beam.',
    geometryHint: 'GLTF: flood_lights_standing_single',
    buildPreview: () => emptyFallbackGroup('flood_lights_single_unit'),
    loadGameAsset: () => modularAssets.loadFloodLightsTemplate('single', 2.55, 'both'),
  },
  {
    id: 'metal_tool_chest_unit',
    nameUk: 'Металевий ящик інструментів (GLTF)',
    nameEn: 'Metal Tool Chest (GLTF)',
    category: 'road_prop',
    status: 'fallback_no_glb',
    boundGlbUrl: '/3d/metal_tool_chest/metal_tool_chest_2k.gltf',
    sourceFile: 'src/game/modularAssets.ts',
    builderName: 'loadMetalToolChestTemplate',
    suggestedGlbPath: 'public/3d/metal_tool_chest/metal_tool_chest_2k.gltf',
    whereUsedUk: 'Стоїть на військовому ящику в 3D-гаражі та на пунктах обслуговування трас.',
    whereUsedEn: 'Resting atop the crate in the 3D garage bay and trackside maintenance zones.',
    descriptionUk:
      'Повна 7-вузлова модель відкритої скрині з інструментами (корпус, кришка, завіси, замок, ручки).',
    descriptionEn:
      'Complete 7-node open-lid metal toolbox (body, lid, hinges, lock, side handles).',
    geometryHint: 'GLTF: public/3d/metal_tool_chest/metal_tool_chest_2k.gltf',
    buildPreview: () => emptyFallbackGroup('metal_tool_chest_unit'),
    loadGameAsset: () => modularAssets.loadMetalToolChestTemplate(0.62),
  },
  {
    id: 'old_military_crate_closed',
    nameUk: 'Військовий ящик закритий (GLTF)',
    nameEn: 'Military Crate Closed (GLTF)',
    category: 'road_prop',
    status: 'fallback_no_glb',
    boundGlbUrl: '/3d/old_military_crate/old_military_crate_2k.gltf',
    sourceFile: 'src/game/modularAssets.ts',
    builderName: 'loadOldMilitaryCrateTemplate(closed)',
    suggestedGlbPath: 'public/3d/old_military_crate/old_military_crate_2k.gltf',
    whereUsedUk: 'У тех-відсіку 3D-гаража (під ящиком інструментів) та на трасах.',
    whereUsedEn: '3D garage service bay (supporting the tool chest) and trackside depots.',
    descriptionUk:
      'Закритий варіант (_a) зі стяжкою, замком і тканинною підкладкою всередині (2K PBR).',
    descriptionEn:
      'Closed variant (_a) with latch, loop, and cloth liner extracted from old_military_crate.',
    geometryHint: 'GLTF: old_military_crate (_a closed)',
    buildPreview: () => emptyFallbackGroup('old_military_crate_closed'),
    loadGameAsset: () => modularAssets.loadOldMilitaryCrateTemplate('closed', 0.48),
  },
  {
    id: 'old_military_crate_open',
    nameUk: 'Військовий ящик відкритий (GLTF)',
    nameEn: 'Military Crate Open (GLTF)',
    category: 'road_prop',
    status: 'fallback_no_glb',
    boundGlbUrl: '/3d/old_military_crate/old_military_crate_2k.gltf',
    sourceFile: 'src/game/modularAssets.ts',
    builderName: 'loadOldMilitaryCrateTemplate(open)',
    suggestedGlbPath: 'public/3d/old_military_crate/old_military_crate_2k.gltf',
    whereUsedUk: 'У тех-відсіку 3D-гаража та біля зон ремонту/обвалу мостів.',
    whereUsedEn: '3D garage service bay and bridge/industrial repair stations.',
    descriptionUk:
      'Відкритий варіант (_b) з відкинутою кришкою та тканинною вставкою (2K PBR).',
    descriptionEn:
      'Open-lid variant (_b) preserving original hinged lid rotation and cloth liner.',
    geometryHint: 'GLTF: old_military_crate (_b open)',
    buildPreview: () => emptyFallbackGroup('old_military_crate_open'),
    loadGameAsset: () => modularAssets.loadOldMilitaryCrateTemplate('open', 0.56),
  },
  {
    id: 'old_military_crate_pair',
    nameUk: 'Пара військових ящиків (набір)',
    nameEn: 'Military Crates Pair (Set)',
    category: 'road_prop',
    status: 'fallback_no_glb',
    boundGlbUrl: '/3d/old_military_crate/old_military_crate_2k.gltf',
    sourceFile: 'src/game/modularAssets.ts',
    builderName: 'loadOldMilitaryCrateTemplate(pair)',
    suggestedGlbPath: 'public/3d/old_military_crate/old_military_crate_2k.gltf',
    whereUsedUk: 'На індустріальних складах уздовж трас (закритий + відкритий разом).',
    whereUsedEn: 'Trackside industrial compounds (both closed and open crates together).',
    descriptionUk:
      'Повний комплект із двох ящиків поруч (закритий та відкритий, 2K PBR).',
    descriptionEn:
      'Complete pair combining closed and open old_military_crate units side-by-side.',
    geometryHint: 'GLTF: public/3d/old_military_crate/old_military_crate_2k.gltf',
    buildPreview: () => emptyFallbackGroup('old_military_crate_pair'),
    loadGameAsset: () => modularAssets.loadOldMilitaryCrateTemplate('pair', 0.56),
  },
  {
    id: 'security_camera_01_unit',
    nameUk: 'Камера спостереження 01 (GLTF)',
    nameEn: 'Security Camera 01 (GLTF)',
    category: 'road_prop',
    status: 'fallback_no_glb',
    boundGlbUrl: '/3d/security_camera_01/security_camera_01_2k.gltf',
    sourceFile: 'src/game/modularAssets.ts',
    builderName: 'loadSecurityCameraTemplate(01)',
    suggestedGlbPath: 'public/3d/security_camera_01/security_camera_01_2k.gltf',
    whereUsedUk: 'На щоглі ліхтаря в 3D-гаражі та на CCTV-стовпах уздовж трас.',
    whereUsedEn: 'Mounted on the 3D garage light pole and trackside CCTV masts.',
    descriptionUk:
      'Класична прямокутна камера нагляду з глянцевим темним об’єктивом і червоним REC-індикатором (без PointLight).',
    descriptionEn:
      'Classic box surveillance camera with glossy optical lens finish and tiny red REC LED (zero PointLight cost).',
    geometryHint: 'GLTF: public/3d/security_camera_01/security_camera_01_2k.gltf',
    buildPreview: () => emptyFallbackGroup('security_camera_01_unit'),
    loadGameAsset: () => modularAssets.loadSecurityCameraTemplate('01', 0.42),
  },
  {
    id: 'security_camera_02_unit',
    nameUk: 'Камера спостереження 02 (GLTF)',
    nameEn: 'Security Camera 02 (GLTF)',
    category: 'road_prop',
    status: 'fallback_no_glb',
    boundGlbUrl: '/3d/security_camera_02/security_camera_02_2k.gltf',
    sourceFile: 'src/game/modularAssets.ts',
    builderName: 'loadSecurityCameraTemplate(02)',
    suggestedGlbPath: 'public/3d/security_camera_02/security_camera_02_2k.gltf',
    whereUsedUk: 'На стійці паркана в 3D-гаражі та на CCTV-щоглах трас.',
    whereUsedEn: 'Mounted on the 3D garage fence post and trackside CCTV masts.',
    descriptionUk:
      'Компактна 2-вузлова камера з кронштейном, темною лінзою та червоним REC-діодом.',
    descriptionEn:
      'Compact 2-node turret CCTV camera with wall mount, glossy lens, and red REC LED.',
    geometryHint: 'GLTF: public/3d/security_camera_02/security_camera_02_2k.gltf',
    buildPreview: () => emptyFallbackGroup('security_camera_02_unit'),
    loadGameAsset: () => modularAssets.loadSecurityCameraTemplate('02', 0.36),
  },
  {
    id: 'security_camera_pole_rig',
    nameUk: 'Щогла відеоспостереження CCTV (збірка)',
    nameEn: 'Trackside CCTV Pole Rig (Assembly)',
    category: 'road_prop',
    status: 'fallback_no_glb',
    boundGlbUrl: '/3d/security_camera_01/security_camera_01_2k.gltf',
    sourceFile: 'src/game/modularAssets.ts',
    builderName: 'loadTracksideSecurityPoleTemplate',
    suggestedGlbPath: 'public/3d/security_camera_01/security_camera_01_2k.gltf',
    whereUsedUk: 'Біля індустріальних зон, поворотів і місць обвалу мостів на трасах.',
    whereUsedEn: 'Flanking industrial compounds, city straights, and collapsing bridge approaches.',
    descriptionUk:
      'Готовий пазл-модуль: сталевий стовп, кронштейн та накладена камера security_camera_01 із REC-індикатором.',
    descriptionEn:
      'Ready-to-place composite CCTV pole mounting security_camera_01 on a steel mast and bracket with REC LED.',
    geometryHint: 'GLTF: security_camera_01 + steel pole assembly',
    buildPreview: () => emptyFallbackGroup('security_camera_pole_rig'),
    loadGameAsset: () => modularAssets.loadTracksideSecurityPoleTemplate('01', 4.6),
  },
  {
    id: 'tire_barrier_stack',
    nameUk: 'Бар’єр із шин (GLTF old_tyre)',
    nameEn: 'Tire Barrier Stack (GLTF old_tyre)',
    category: 'road_prop',
    status: 'fallback_no_glb',
    boundGlbUrl: '/3d/old_tyre/old_tyre_2k.gltf',
    sourceFile: 'src/game/realisticProps.ts',
    builderName: 'buildTireBarrierStackAAAAsync',
    suggestedGlbPath: 'public/3d/old_tyre/old_tyre_2k.gltf',
    whereUsedUk: 'Зовнішня узбічна зона поворотів на всіх трасах (`src/game/track.ts:10084`, кожен 28-й сегмент повороту).',
    whereUsedEn: 'Outer shoulder of sharp corners across tracks (`src/game/track.ts:10084`, every 28th curve segment).',
    descriptionUk:
      'Використовує спільний реальний скан Poly Haven `old_tyre` (4 шини горизонтально + сталева стійка, верхня кришка й ремені).',
    descriptionEn:
      'Reuses the shared real Poly Haven `old_tyre` GLTF (4 stacked tires + bolted steel anchor cage and belts).',
    geometryHint: 'GLTF: public/3d/old_tyre/old_tyre_2k.gltf × 4 + steel cage',
    buildPreview: () => roadProps.buildTireBarrierStackAAA(0xf59e0b),
    loadGameAsset: () => roadProps.buildTireBarrierStackAAAAsync(0xf59e0b),
  },
  {
    id: 'concrete_barrier',
    nameUk: 'Бетонний відбійник (Chipped Painted PBR)',
    nameEn: 'Concrete Jersey Barrier (Painted)',
    category: 'road_prop',
    status: 'fallback_no_glb',
    boundGlbUrl: '/3d/textures/concrete_road_barrier_diff_2k.jpg',
    sourceFile: 'src/game/realisticProps.ts',
    builderName: 'buildConcreteBarrierAAA',
    suggestedGlbPath: 'public/3d/textures/concrete_road_barrier_diff_2k.jpg',
    whereUsedUk: 'Дорожні блокпости, ремонти та огорожі (чергується з пошкодженим варіантом 02).',
    whereUsedEn: 'Roadblocks, construction detours, and track fences (alternates with damaged variant 02).',
    descriptionUk:
      'Підключено реальний скан Poly Haven concrete_road_barrier (diff + normal + roughness) без UV-розтягувань разом із 3D-пластиною, катафотами, вушками, штифтами та маячком.',
    descriptionEn:
      'Bound to real Poly Haven concrete_road_barrier PBR scans (diff + normal + roughness) with zero UV bleed plus overlaid 3D hazard plate, reflectors, lifting eyes, pins, and caged strobe.',
    geometryHint: 'PBR: concrete_road_barrier (diff/nor/rough) + 3D hardware',
    buildPreview: () => roadProps.buildConcreteBarrierAAA(true, 'painted', true),
    loadGameAsset: () => roadProps.buildConcreteBarrierAAAAsync('painted', true),
  },
  {
    id: 'concrete_barrier_02',
    nameUk: 'Бетонний відбійник пошкоджений (02 PBR)',
    nameEn: 'Concrete Jersey Barrier (Rebar 02)',
    category: 'road_prop',
    status: 'fallback_no_glb',
    boundGlbUrl: '/3d/textures/concrete_road_barrier_02_diff_2k.jpg',
    sourceFile: 'src/game/realisticProps.ts',
    builderName: 'buildConcreteBarrierAAA(damaged)',
    suggestedGlbPath: 'public/3d/textures/concrete_road_barrier_02_diff_2k.jpg',
    whereUsedUk: 'Дорожні блокпости та пошкоджені ділянки (чергується з painted варіантом).',
    whereUsedEn: 'Roadblocks and damaged track barriers (alternates with painted variant).',
    descriptionUk:
      'Підключено другий скан Poly Haven concrete_road_barrier_02 (відбитий бетон із видимою іржавою арматурою знизу) разом із 3D-фурнітурою та маячком.',
    descriptionEn:
      'Bound to the second Poly Haven scan concrete_road_barrier_02 (chipped precast concrete with exposed rusty rebar along base) plus overlaid 3D hardware and strobe beacon.',
    geometryHint: 'PBR: concrete_road_barrier_02 + 3D hardware',
    buildPreview: () => roadProps.buildConcreteBarrierAAA(true, 'damaged', true),
    loadGameAsset: () => roadProps.buildConcreteBarrierAAAAsync('damaged', true),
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

  // ── MODULAR FORT / CASTLE PUZZLE PIECES (READY FOR FUTURE MAP) ───────────
  {
    id: 'modular_fort_gatehouse',
    nameUk: 'Фортечна брама (збірка-префаб)',
    nameEn: 'Castle Gatehouse Prefab',
    category: 'modular_kit',
    status: 'fallback_no_glb',
    boundGlbUrl: '/3d/modular_fort/modular_fort_01_2k.gltf',
    sourceFile: 'src/game/modularAssets.ts',
    builderName: 'loadModularFortPiece(gatehouse_prefab)',
    suggestedGlbPath: 'public/3d/modular_fort/modular_fort_01_2k.gltf',
    whereUsedUk: 'Підготовлено для майбутньої середньовічної/історичної карти (не спавниться на sci-fi трасах).',
    whereUsedEn: 'Prepared for a future medieval ruins map (not spawned on current sci-fi tracks).',
    descriptionUk:
      'Готовий зібраний префаб із модулів замку: центральна брама, 2 стіни та 2 круглі вежі, стиковані без щілин.',
    descriptionEn:
      'Pre-assembled castle gatehouse combining gate arch, twin walls, and two round bastion towers.',
    geometryHint: 'GLTF: modular_fort_01 (assembled prefab)',
    buildPreview: () => emptyFallbackGroup('modular_fort_gatehouse'),
    loadGameAsset: () => modularAssets.loadModularFortPiece('gatehouse_prefab'),
  },
  {
    id: 'modular_fort_tower_round',
    nameUk: 'Кругла вежа замку',
    nameEn: 'Fort Round Tower',
    category: 'modular_kit',
    status: 'fallback_no_glb',
    boundGlbUrl: '/3d/modular_fort/modular_fort_01_2k.gltf',
    sourceFile: 'src/game/modularAssets.ts',
    builderName: 'loadModularFortPiece(tower_round)',
    suggestedGlbPath: 'public/3d/modular_fort/modular_fort_01_2k.gltf',
    whereUsedUk: 'Пазл для майбутньої карти фортеці.',
    whereUsedEn: 'Puzzle piece ready for a future fortress map.',
    descriptionUk:
      'Кам’яна кругла башта з мохом (15.8×13.5×15.8 м, 4 772 трикутники).',
    descriptionEn:
      'Mossy stone round bastion tower (15.8×13.5×15.8 m, 4,772 tris).',
    geometryHint: 'GLTF: modular_fort_01_tower_round',
    buildPreview: () => emptyFallbackGroup('modular_fort_tower_round'),
    loadGameAsset: () => modularAssets.loadModularFortPiece('tower_round'),
  },
  {
    id: 'modular_fort_gate_arch',
    nameUk: 'Арка воріт замку',
    nameEn: 'Fort Gate Arch',
    category: 'modular_kit',
    status: 'fallback_no_glb',
    boundGlbUrl: '/3d/modular_fort/modular_fort_01_2k.gltf',
    sourceFile: 'src/game/modularAssets.ts',
    builderName: 'loadModularFortPiece(gate_arch)',
    suggestedGlbPath: 'public/3d/modular_fort/modular_fort_01_2k.gltf',
    whereUsedUk: 'Пазл для майбутньої карти фортеці.',
    whereUsedEn: 'Puzzle piece ready for a future fortress map.',
    descriptionUk:
      'Арочна секція брами (2.67×8.62×7.41 м, 1 368 трикутників).',
    descriptionEn:
      'Stone archway gate section (2.67×8.62×7.41 m, 1,368 tris).',
    geometryHint: 'GLTF: modular_fort_01_wall_thin_gate_01',
    buildPreview: () => emptyFallbackGroup('modular_fort_gate_arch'),
    loadGameAsset: () => modularAssets.loadModularFortPiece('gate_arch'),
  },
  {
    id: 'modular_fort_wall_thick',
    nameUk: 'Товста стіна замку (1)',
    nameEn: 'Fort Thick Wall (01)',
    category: 'modular_kit',
    status: 'fallback_no_glb',
    boundGlbUrl: '/3d/modular_fort/modular_fort_01_2k.gltf',
    sourceFile: 'src/game/modularAssets.ts',
    builderName: 'loadModularFortPiece(wall_thick_straight)',
    suggestedGlbPath: 'public/3d/modular_fort/modular_fort_01_2k.gltf',
    whereUsedUk: 'Пазл для майбутньої карти фортеці.',
    whereUsedEn: 'Puzzle piece ready for a future fortress map.',
    descriptionUk:
      'Масивна пряма фортечна стіна (4.17×8.53×14.56 м, 2 340 трикутників).',
    descriptionEn:
      'Heavy straight fortress curtain wall (4.17×8.53×14.56 m, 2,340 tris).',
    geometryHint: 'GLTF: modular_fort_01_wall_thick_straight_01',
    buildPreview: () => emptyFallbackGroup('modular_fort_wall_thick'),
    loadGameAsset: () => modularAssets.loadModularFortPiece('wall_thick_straight'),
  },
  {
    id: 'modular_fort_wall_thick_02',
    nameUk: 'Товста стіна замку (2)',
    nameEn: 'Fort Thick Wall (02)',
    category: 'modular_kit',
    status: 'fallback_no_glb',
    boundGlbUrl: '/3d/modular_fort/modular_fort_01_2k.gltf',
    sourceFile: 'src/game/modularAssets.ts',
    builderName: 'loadModularFortPiece(wall_thick_straight_02)',
    suggestedGlbPath: 'public/3d/modular_fort/modular_fort_01_2k.gltf',
    whereUsedUk: 'Пазл для майбутньої карти фортеці.',
    whereUsedEn: 'Puzzle piece ready for a future fortress map.',
    descriptionUk:
      'Варіант деталізованої товстої стіни (5 996 трикутників).',
    descriptionEn:
      'High-detail alternate thick fortress wall segment (5,996 tris).',
    geometryHint: 'GLTF: modular_fort_01_wall_thick_straight_02',
    buildPreview: () => emptyFallbackGroup('modular_fort_wall_thick_02'),
    loadGameAsset: () => modularAssets.loadModularFortPiece('wall_thick_straight_02'),
  },
  {
    id: 'modular_fort_wall_corner',
    nameUk: 'Кут товстої стіни',
    nameEn: 'Fort Thick Corner',
    category: 'modular_kit',
    status: 'fallback_no_glb',
    boundGlbUrl: '/3d/modular_fort/modular_fort_01_2k.gltf',
    sourceFile: 'src/game/modularAssets.ts',
    builderName: 'loadModularFortPiece(wall_thick_corner)',
    suggestedGlbPath: 'public/3d/modular_fort/modular_fort_01_2k.gltf',
    whereUsedUk: 'Пазл для майбутньої карти фортеці.',
    whereUsedEn: 'Puzzle piece ready for a future fortress map.',
    descriptionUk:
      'Кутовий стик 90° для товстої стіни (5.84×8.53×5.84 м, 816 трикутників).',
    descriptionEn:
      '90-degree thick wall corner joint (5.84×8.53×5.84 m, 816 tris).',
    geometryHint: 'GLTF: modular_fort_01_wall_thick_corner_01',
    buildPreview: () => emptyFallbackGroup('modular_fort_wall_corner'),
    loadGameAsset: () => modularAssets.loadModularFortPiece('wall_thick_corner'),
  },
  {
    id: 'modular_fort_wall_thin',
    nameUk: 'Тонка стіна замку',
    nameEn: 'Fort Thin Wall',
    category: 'modular_kit',
    status: 'fallback_no_glb',
    boundGlbUrl: '/3d/modular_fort/modular_fort_01_2k.gltf',
    sourceFile: 'src/game/modularAssets.ts',
    builderName: 'loadModularFortPiece(wall_thin_straight)',
    suggestedGlbPath: 'public/3d/modular_fort/modular_fort_01_2k.gltf',
    whereUsedUk: 'Пазл для майбутньої карти фортеці.',
    whereUsedEn: 'Puzzle piece ready for a future fortress map.',
    descriptionUk:
      'Пряма внутрішня стіна форту (2.55×8.61×14.82 м, 1 076 трикутників).',
    descriptionEn:
      'Straight thin inner fort wall (2.55×8.61×14.82 m, 1,076 tris).',
    geometryHint: 'GLTF: modular_fort_01_wall_thin_straight_01',
    buildPreview: () => emptyFallbackGroup('modular_fort_wall_thin'),
    loadGameAsset: () => modularAssets.loadModularFortPiece('wall_thin_straight'),
  },
  {
    id: 'modular_fort_wall_thin_corner',
    nameUk: 'Кут тонкої стіни',
    nameEn: 'Fort Thin Corner',
    category: 'modular_kit',
    status: 'fallback_no_glb',
    boundGlbUrl: '/3d/modular_fort/modular_fort_01_2k.gltf',
    sourceFile: 'src/game/modularAssets.ts',
    builderName: 'loadModularFortPiece(wall_thin_corner)',
    suggestedGlbPath: 'public/3d/modular_fort/modular_fort_01_2k.gltf',
    whereUsedUk: 'Пазл для майбутньої карти фортеці.',
    whereUsedEn: 'Puzzle piece ready for a future fortress map.',
    descriptionUk:
      'Кутовий блок тонкої фортечної стіни (654 трикутники).',
    descriptionEn:
      'Corner joint block for thin fort walls (654 tris).',
    geometryHint: 'GLTF: modular_fort_01_wall_thin_corner_01',
    buildPreview: () => emptyFallbackGroup('modular_fort_wall_thin_corner'),
    loadGameAsset: () => modularAssets.loadModularFortPiece('wall_thin_corner'),
  },
  {
    id: 'modular_fort_stairs',
    nameUk: 'Кам’яні сходи стіни',
    nameEn: 'Fort Wall Stairs',
    category: 'modular_kit',
    status: 'fallback_no_glb',
    boundGlbUrl: '/3d/modular_fort/modular_fort_01_2k.gltf',
    sourceFile: 'src/game/modularAssets.ts',
    builderName: 'loadModularFortPiece(wall_stairs)',
    suggestedGlbPath: 'public/3d/modular_fort/modular_fort_01_2k.gltf',
    whereUsedUk: 'Пазл для майбутньої карти фортеці.',
    whereUsedEn: 'Puzzle piece ready for a future fortress map.',
    descriptionUk:
      'Прямий сходовий проліт уздовж стіни (3.54×7.53×14.82 м, 1 196 трикутників).',
    descriptionEn:
      'Straight stone staircase leading to wall battlements (3.54×7.53×14.82 m, 1,196 tris).',
    geometryHint: 'GLTF: modular_fort_01_wall_stairs_straight_01',
    buildPreview: () => emptyFallbackGroup('modular_fort_stairs'),
    loadGameAsset: () => modularAssets.loadModularFortPiece('wall_stairs'),
  },
  {
    id: 'modular_fort_walkway',
    nameUk: 'Галерея / місток стіни',
    nameEn: 'Fort Wall Walkway',
    category: 'modular_kit',
    status: 'fallback_no_glb',
    boundGlbUrl: '/3d/modular_fort/modular_fort_01_2k.gltf',
    sourceFile: 'src/game/modularAssets.ts',
    builderName: 'loadModularFortPiece(wall_walkway)',
    suggestedGlbPath: 'public/3d/modular_fort/modular_fort_01_2k.gltf',
    whereUsedUk: 'Пазл для майбутньої карти фортеці.',
    whereUsedEn: 'Puzzle piece ready for a future fortress map.',
    descriptionUk:
      'Дерев’яно-кам’яна дозорна галерея (3.37×7.7×14.56 м, 2 654 трикутники).',
    descriptionEn:
      'Battlement walkway section lining interior walls (3.37×7.7×14.56 m, 2,654 tris).',
    geometryHint: 'GLTF: modular_fort_01_wall_walkway_straight_01',
    buildPreview: () => emptyFallbackGroup('modular_fort_walkway'),
    loadGameAsset: () => modularAssets.loadModularFortPiece('wall_walkway'),
  },
  {
    id: 'modular_fort_transition',
    nameUk: 'Перехід товста→тонка стіна',
    nameEn: 'Fort Wall Transition',
    category: 'modular_kit',
    status: 'fallback_no_glb',
    boundGlbUrl: '/3d/modular_fort/modular_fort_01_2k.gltf',
    sourceFile: 'src/game/modularAssets.ts',
    builderName: 'loadModularFortPiece(wall_transition)',
    suggestedGlbPath: 'public/3d/modular_fort/modular_fort_01_2k.gltf',
    whereUsedUk: 'Пазл для майбутньої карти фортеці.',
    whereUsedEn: 'Puzzle piece ready for a future fortress map.',
    descriptionUk:
      'Стиковочний блок переходу між товстою та тонкою стінами (434 трикутники).',
    descriptionEn:
      'Transition piece linking thick outer walls to thin inner walls (434 tris).',
    geometryHint: 'GLTF: modular_fort_01_wall_thick_thin_transition_01',
    buildPreview: () => emptyFallbackGroup('modular_fort_transition'),
    loadGameAsset: () => modularAssets.loadModularFortPiece('wall_transition'),
  },
  {
    id: 'modular_fort_full_kit',
    nameUk: 'Весь набір замку (22 деталі)',
    nameEn: 'Modular Fort Full Kit (22 pcs)',
    category: 'modular_kit',
    status: 'fallback_no_glb',
    boundGlbUrl: '/3d/modular_fort/modular_fort_01_2k.gltf',
    sourceFile: 'src/game/modularAssets.ts',
    builderName: 'loadModularFortPiece(full_kit)',
    suggestedGlbPath: 'public/3d/modular_fort/modular_fort_01_2k.gltf',
    whereUsedUk: 'Загальний огляд усіх 22 деталей набору modular_fort для планування майбутньої карти.',
    whereUsedEn: 'Overview of all 22 modular_fort pieces for planning a future map.',
    descriptionUk:
      'Повний комплект із 22 середньовічних модулів (лише ~28k трикутників разом — дуже легкий).',
    descriptionEn:
      'Complete 22-piece medieval stone fortress kit (~28k tris total, lightweight).',
    geometryHint: 'GLTF: public/3d/modular_fort/modular_fort_01_2k.gltf',
    buildPreview: () => emptyFallbackGroup('modular_fort_full_kit'),
    loadGameAsset: () => modularAssets.loadModularFortPiece('full_kit'),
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
