import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { RGBELoader } from 'three/addons/loaders/RGBELoader.js';
import { AVAILABLE_3D_ASSETS } from 'virtual:3d-assets';
import { downscaleMaterialTextures, getActiveGraphicsSettings } from './graphicsSettings';
import { markSharedTexture } from './sceneLifecycle';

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
  '/3d/mlrs_rocket_launcher_spec/base_basic_pbr.glb': [
    '/3d/mlrs_rocket_launcher_spec/base_basic_pbr.glb',
    '/3d/MLRS ROCKET_LAUNCHER_SPEC/base_basic_pbr.glb',
    '/3d/MLRS ROCKET_LAUNCHER_SPEC/base_basic_shaded.glb',
    '/3d/mlrs_rocket_launcher_spec/base_basic_shaded.glb',
  ],
  '/3d/\u0421ustom \u0421yberpunk \u0421ar/CustomCyberpunkCar.glb': [
    '/3d/\u0421ustom \u0421yberpunk \u0421ar/CustomCyberpunkCar.glb',
    '/3d/Custom Cyberpunk Car/CustomCyberpunkCar.glb',
  ],
  '/3d/Custom Cyberpunk Car/CustomCyberpunkCar.glb': [
    '/3d/\u0421ustom \u0421yberpunk \u0421ar/CustomCyberpunkCar.glb',
    '/3d/Custom Cyberpunk Car/CustomCyberpunkCar.glb',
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
  '/3d/\u0421actus/base_basic_pbr.glb': [
    '/3d/\u0421actus/base_basic_pbr.glb',
    '/3d/\u0421actus/base_basic_shaded.glb',
  ],
  '/3d/CAPPED CANYON SPIRE/base_basic_shaded.glb': [
    '/3d/CAPPED CANYON SPIRE/base_basic_shaded.glb',
    '/3d/CAPPED CANYON SPIRE/base_basic_pbr.glb',
  ],
  '/3d/GLACIAL ICE SPIRE CLUSTER/base_basic_shaded.glb': [
    '/3d/GLACIAL ICE SPIRE CLUSTER/base_basic_shaded.glb',
    '/3d/GLACIAL ICE SPIRE CLUSTER/base_basic_pbr.glb',
  ],
  '/3d/CLIFF MONOLITH RIG/base_basic_shaded.glb': [
    '/3d/CLIFF MONOLITH RIG/base_basic_shaded.glb',
    '/3d/CLIFF MONOLITH RIG/base_basic_pbr.glb',
  ],
  '/3d/LUNAR CRATER SHARD/base_basic_shaded.glb': [
    '/3d/LUNAR CRATER SHARD/base_basic_shaded.glb',
    '/3d/LUNAR CRATER SHARD/base_basic_pbr.glb',
  ],
  '/3d/floodlight_tower/base_basic_pbr.glb': [
    '/3d/floodlight_tower/base_basic_pbr.glb',
    '/3d/FLOODLIGHT TOWER/base_basic_pbr.glb',
    '/3d/FLOODLIGHT TOWER/base_basic_shaded.glb',
    '/3d/floodlight_tower/base_basic_shaded.glb',
  ],
  '/3d/floodlight_tower_cp/base_basic_pbr.glb': [
    '/3d/floodlight_tower_cp/base_basic_pbr.glb',
    '/3d/FLOODLIGHT TOWER CP/base_basic_pbr.glb',
    '/3d/FLOODLIGHT TOWER CP/base_basic_shaded.glb',
    '/3d/floodlight_tower_cp/base_basic_shaded.glb',
  ],
  '/3d/spectator_grandstand/base_basic_pbr.glb': [
    '/3d/spectator_grandstand/base_basic_pbr.glb',
    '/3d/SPECTATOR GRANDSTAND/base_basic_pbr.glb',
    '/3d/SPECTATOR GRANDSTAND/base_basic_shaded.glb',
    '/3d/spectator_grandstand/base_basic_shaded.glb',
  ],
  '/3d/fuel_tank_complex/base_basic_pbr.glb': [
    '/3d/fuel_tank_complex/base_basic_pbr.glb',
    '/3d/FUEL TANK COMPLEX/base_basic_pbr.glb',
    '/3d/FUEL TANK COMPLEX/base_basic_shaded.glb',
    '/3d/fuel_tank_complex/base_basic_shaded.glb',
  ],
  '/3d/comms_tower/base_basic_pbr.glb': [
    '/3d/comms_tower/base_basic_pbr.glb',
    '/3d/COMMS TOWER/base_basic_pbr.glb',
    '/3d/COMMS TOWER/base_basic_shaded.glb',
    '/3d/comms_tower/base_basic_shaded.glb',
  ],
  '/3d/vent_shaft/base_basic_pbr.glb': [
    '/3d/vent_shaft/base_basic_pbr.glb',
    '/3d/VENTILATION SHAFT/base_basic_pbr.glb',
    '/3d/VENTILATION SHAFT/base_basic_shaded.glb',
    '/3d/vent_shaft/base_basic_shaded.glb',
  ],
  '/3d/power_generator/base_basic_pbr.glb': [
    '/3d/power_generator/base_basic_pbr.glb',
    '/3d/POWER GENERATOR/base_basic_pbr.glb',
    '/3d/POWER GENERATOR/base_basic_shaded.glb',
    '/3d/power_generator/base_basic_shaded.glb',
  ],
  '/3d/street_lamp/base_basic_pbr.glb': [
    '/3d/street_lamp/base_basic_pbr.glb',
    '/3d/STREET LAMP POST/base_basic_pbr.glb',
    '/3d/STREET LAMP POST/base_basic_shaded.glb',
    '/3d/street_lamp/base_basic_shaded.glb',
  ],
  '/3d/forest_lantern/base_basic_pbr.glb': [
    '/3d/forest_lantern/base_basic_pbr.glb',
    '/3d/FOREST LANTERN POST/base_basic_pbr.glb',
    '/3d/FOREST LANTERN POST/base_basic_shaded.glb',
    '/3d/forest_lantern/base_basic_shaded.glb',
  ],
  '/3d/lunar_he3_silo/base_basic_pbr.glb': [
    '/3d/lunar_he3_silo/base_basic_pbr.glb',
    '/3d/HELIUM-3 SILO/base_basic_pbr.glb',
    '/3d/HELIUM-3 SILO/base_basic_shaded.glb',
  ],
  '/3d/lunar_biodome/base_basic_pbr.glb': [
    '/3d/lunar_biodome/base_basic_pbr.glb',
    '/3d/LUNAR BIODOME/base_basic_pbr.glb',
    '/3d/LUNAR BIODOME/base_basic_shaded.glb',
  ],
  '/3d/lunar_cryo_spire/base_basic_pbr.glb': [
    '/3d/lunar_cryo_spire/base_basic_pbr.glb',
    '/3d/LUNAR CRYO SPIRE/base_basic_pbr.glb',
    '/3d/LUNAR CRYO SPIRE/base_basic_shaded.glb',
  ],
  '/3d/lunar_lava_arch/base_basic_pbr.glb': [
    '/3d/lunar_lava_arch/base_basic_pbr.glb',
    '/3d/LUNAR LAVA ARCH/base_basic_pbr.glb',
    '/3d/LUNAR LAVA ARCH/base_basic_shaded.glb',
  ],
  '/3d/lunar_orbital_arch/base_basic_pbr.glb': [
    '/3d/lunar_orbital_arch/base_basic_pbr.glb',
    '/3d/LUNAR ORBITAL ARCH/base_basic_pbr.glb',
    '/3d/LUNAR ORBITAL ARCH/base_basic_shaded.glb',
  ],
  '/3d/lunar_radar_dish/base_basic_pbr.glb': [
    '/3d/lunar_radar_dish/base_basic_pbr.glb',
    '/3d/LUNAR RADAR DISH/base_basic_pbr.glb',
    '/3d/LUNAR RADAR DISH/base_basic_shaded.glb',
  ],
  '/3d/lunar_spaceport_gantry/base_basic_pbr.glb': [
    '/3d/lunar_spaceport_gantry/base_basic_pbr.glb',
    '/3d/LUNAR SPACEPORT GANTRY/base_basic_pbr.glb',
    '/3d/LUNAR SPACEPORT GANTRY/base_basic_shaded.glb',
    '/3d/LUNAR SPACEPORT GANTRY/base.glb',
  ],
  '/3d/orbital_shuttle/base_basic_pbr.glb': [
    '/3d/orbital_shuttle/base_basic_pbr.glb',
    '/3d/ORBITAL CARGO SHUTTLE/base_basic_pbr.glb',
    '/3d/ORBITAL CARGO SHUTTLE/base_basic_shaded.glb',
  ],
  '/3d/mars_biodome/base_basic_pbr.glb': [
    '/3d/mars_biodome/base_basic_pbr.glb',
    '/3d/MARS TERRAFORMING BIODOME/base_basic_pbr.glb',
    '/3d/MARS TERRAFORMING BIODOME/base_basic_shaded.glb',
  ],
  '/3d/mars_rift_pillar/base_basic_pbr.glb': [
    '/3d/mars_rift_pillar/base_basic_pbr.glb',
    '/3d/MARS RIFT PILLAR/base_basic_pbr.glb',
    '/3d/MARS RIFT PILLAR/base_basic_shaded.glb',
  ],
  '/3d/mars_elevator_spire/base_basic_pbr.glb': [
    '/3d/mars_elevator_spire/base_basic_pbr.glb',
    '/3d/MARS SPACE ELEVATOR SPIRE/base_basic_pbr.glb',
    '/3d/MARS SPACE ELEVATOR SPIRE/base_basic_shaded.glb',
    '/3d/mars_elevator_spire/base_basic_shaded.glb',
  ],
  '/3d/MARS SPACE ELEVATOR SPIRE/base_basic_pbr.glb': [
    '/3d/MARS SPACE ELEVATOR SPIRE/base_basic_pbr.glb',
    '/3d/mars_elevator_spire/base_basic_pbr.glb',
    '/3d/MARS SPACE ELEVATOR SPIRE/base_basic_shaded.glb',
    '/3d/mars_elevator_spire/base_basic_shaded.glb',
  ],
  '/3d/mars_volcano_cone/base_basic_pbr.glb': [
    '/3d/mars_volcano_cone/base_basic_pbr.glb',
    '/3d/MARS VOLCANO CONE/base_basic_pbr.glb',
    '/3d/MARS VOLCANO CONE/base_basic_shaded.glb',
    '/3d/mars_volcano_cone/base_basic_shaded.glb',
  ],
  '/3d/MARS VOLCANO CONE/base_basic_pbr.glb': [
    '/3d/MARS VOLCANO CONE/base_basic_pbr.glb',
    '/3d/mars_volcano_cone/base_basic_pbr.glb',
    '/3d/MARS VOLCANO CONE/base_basic_shaded.glb',
    '/3d/mars_volcano_cone/base_basic_shaded.glb',
  ],
  '/3d/mars_mesa/base_basic_pbr.glb': [
    '/3d/mars_mesa/base_basic_pbr.glb',
    '/3d/MARS FLAT-TOP MESA/base_basic_pbr.glb',
    '/3d/MARS FLAT-TOP MESA/base_basic_shaded.glb',
    '/3d/mars_mesa/base_basic_shaded.glb',
  ],
  '/3d/MARS FLAT-TOP MESA/base_basic_pbr.glb': [
    '/3d/MARS FLAT-TOP MESA/base_basic_pbr.glb',
    '/3d/mars_mesa/base_basic_pbr.glb',
    '/3d/MARS FLAT-TOP MESA/base_basic_shaded.glb',
    '/3d/mars_mesa/base_basic_shaded.glb',
  ],
  '/3d/base_basic_pbr.glb': [
    '/3d/base_basic_pbr.glb',
    '/3d/base_basic_shaded.glb',
  ],
};

const REMOTE_GITHUB_RAW_BASE = 'https://raw.githubusercontent.com/ozartur/Metal-Racing/clean/public';

export function getRemoteAssetUrl(publicRelPath: string): string {
  const clean = publicRelPath.startsWith('/') ? publicRelPath : `/${publicRelPath}`;
  return `${REMOTE_GITHUB_RAW_BASE}${clean}`;
}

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
  '/3d/mlrs_rocket_launcher_spec/base_basic_pbr.glb': '/3d/MLRS ROCKET_LAUNCHER_SPEC/base_basic_pbr.glb',
  '/3d/home_7_night/base_basic_pbr.glb': '/3d/Home 7 Night/base_basic_pbr.glb',
  '/3d/home_15_office/base_basic_pbr.glb': '/3d/Home 15 office building/base_basic_pbr.glb',
  '/3d/home_white_5_day/base_basic_pbr.glb': '/3d/Home white 5 day/base_basic_pbr.glb',
  '/3d/Highway_overpass/base_basic_pbr.glb': '/3d/Highway_overpass/base_basic_pbr.glb',
  '/3d/Magma_Canyon_Ares IV/base_basic_pbr.glb': '/3d/Magma_Canyon_Ares IV/base_basic_pbr.glb',
  '/3d/Diamond_for_Ares IV/base_basic_pbr.glb': '/3d/Diamond_for_Ares IV/base_basic_pbr.glb',
  '/3d/CAPPED CANYON SPIRE/base_basic_pbr.glb': '/3d/CAPPED CANYON SPIRE/base_basic_pbr.glb',
  '/3d/CLIFF MONOLITH RIG/base_basic_pbr.glb': '/3d/CLIFF MONOLITH RIG/base_basic_pbr.glb',
  '/3d/FLOODLIGHT TOWER CP/base_basic_pbr.glb': '/3d/FLOODLIGHT TOWER CP/base_basic_pbr.glb',
  '/3d/GLACIAL ICE SPIRE CLUSTER/base_basic_pbr.glb': '/3d/GLACIAL ICE SPIRE CLUSTER/base_basic_pbr.glb',
  '/3d/LUNAR CRATER SHARD/base_basic_pbr.glb': '/3d/LUNAR CRATER SHARD/base_basic_pbr.glb',
  '/3d/spectator_grandstand/base_basic_pbr.glb': '/3d/SPECTATOR GRANDSTAND/base_basic_pbr.glb',
  '/3d/fuel_tank_complex/base_basic_pbr.glb': '/3d/FUEL TANK COMPLEX/base_basic_pbr.glb',
  '/3d/comms_tower/base_basic_pbr.glb': '/3d/COMMS TOWER/base_basic_pbr.glb',
  '/3d/vent_shaft/base_basic_pbr.glb': '/3d/VENTILATION SHAFT/base_basic_pbr.glb',
  '/3d/power_generator/base_basic_pbr.glb': '/3d/POWER GENERATOR/base_basic_pbr.glb',
  '/3d/mars_elevator_spire/base_basic_pbr.glb': '/3d/MARS SPACE ELEVATOR SPIRE/base_basic_pbr.glb',
  '/3d/MARS SPACE ELEVATOR SPIRE/base_basic_pbr.glb': '/3d/MARS SPACE ELEVATOR SPIRE/base_basic_pbr.glb',
  '/3d/mars_volcano_cone/base_basic_pbr.glb': '/3d/MARS VOLCANO CONE/base_basic_pbr.glb',
  '/3d/MARS VOLCANO CONE/base_basic_pbr.glb': '/3d/MARS VOLCANO CONE/base_basic_pbr.glb',
  '/3d/mars_mesa/base_basic_pbr.glb': '/3d/MARS FLAT-TOP MESA/base_basic_pbr.glb',
  '/3d/MARS FLAT-TOP MESA/base_basic_pbr.glb': '/3d/MARS FLAT-TOP MESA/base_basic_pbr.glb',
  '/3d/\u0421actus/base_basic_pbr.glb': '/3d/\u0421actus/base_basic_pbr.glb',
  '/3d/\u0421ustom \u0421yberpunk \u0421ar/CustomCyberpunkCar.glb': '/3d/\u0421ustom \u0421yberpunk \u0421ar/CustomCyberpunkCar.glb',
  '/3d/Custom Cyberpunk Car/CustomCyberpunkCar.glb': '/3d/\u0421ustom \u0421yberpunk \u0421ar/CustomCyberpunkCar.glb',
  '/3d/base_basic_pbr.glb': '/3d/base_basic_pbr.glb',
};

const remotePbrByNormKey = new Map<string, string>();
for (const [key, remotePath] of Object.entries(REMOTE_PBR_MAP)) {
  const parts = key.split('/');
  if (parts.length >= 4 && parts[1] === '3d') {
    const fileName = parts[parts.length - 1].toLowerCase();
    remotePbrByNormKey.set(`${normalizeFolderKey(parts[2])}/${fileName}`, remotePath);
  }
}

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
export function resolveGlbCandidates(
  url: string,
  options?: { preferPbr?: boolean },
): string[] {
  const clean = stripQuery(url);
  const query = getQuery(url);
  const ordered = new Set<string>();
  const preferPbr = options?.preferPbr === true;

  const pushIfLocalExists = (candidate: string) => {
    if (availableAssetSet.has(candidate)) ordered.add(candidate + query);
  };

  // Non-/3d/ URLs pass through unchanged
  if (!clean.startsWith('/3d/')) return [url];

  const parts = clean.split('/');
  const requestedFile = parts[parts.length - 1];
  const wantsShaded = !preferPbr && requestedFile.toLowerCase().includes('shaded');

  // Explicit shaded request (when NOT forcing PBR) uses local shaded first
  if (wantsShaded) {
    pushIfLocalExists(clean);
  }

  // 1. Prefer any local PBR asset first (zero network overhead)
  const mapped = GLB_ALIAS_MAP[clean] ?? [];
  for (const candidate of mapped) {
    if (candidate.toLowerCase().includes('pbr')) pushIfLocalExists(candidate);
  }
  if (!wantsShaded && (!preferPbr || !clean.toLowerCase().includes('shaded'))) {
    pushIfLocalExists(clean);
  }
  for (const candidate of findNormalizedFolderMatches(clean, [requestedFile, 'base_basic_pbr.glb'])) {
    if (candidate.toLowerCase().includes('pbr')) pushIfLocalExists(candidate);
  }

  // When preferPbr is set (e.g. 1:1 dev showcase), check remote GitHub Raw PBR BEFORE falling back to local shaded!
  const addRemotePbrIfAvailable = () => {
    let remotePath: string | undefined = REMOTE_PBR_MAP[clean];
    if (!remotePath && parts.length >= 4 && parts[1] === '3d') {
      const key = `${normalizeFolderKey(parts[2])}/${requestedFile.toLowerCase()}`;
      remotePath = remotePbrByNormKey.get(key);
      if (!remotePath) {
        const pbrKey = `${normalizeFolderKey(parts[2])}/base_basic_pbr.glb`;
        remotePath = remotePbrByNormKey.get(pbrKey);
      }
    }
    if (remotePath) {
      ordered.add(`${REMOTE_GITHUB_RAW_BASE}${encodeURI(remotePath)}`);
    }
  };

  if (preferPbr) {
    addRemotePbrIfAvailable();
  }

  // 2. Local shaded GLB fallback
  for (const candidate of mapped) {
    if (candidate.toLowerCase().includes('shaded')) pushIfLocalExists(candidate);
  }
  for (const candidate of findNormalizedFolderMatches(clean, ['base_basic_shaded.glb'])) {
    pushIfLocalExists(candidate);
  }

  // 3. Default mode: only fall back to GitHub Raw when no local GLB is indexed in virtual:3d-assets
  const hasAnyLocal = ordered.size > 0;
  if (!preferPbr && !wantsShaded && !hasAnyLocal) {
    addRemotePbrIfAvailable();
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
    for (const candidate of findNormalizedFolderMatches(clean, [
      'texture_emissive.png',
      'cb_car_emissive_0.png',
    ])) {
      pushIfExists(candidate);
    }
  }

  return Array.from(ordered);
}

// Unified global LoadingManager + ASSETS_CACHE across GLTF, PBR textures, HDRI, and UI images
export const globalLoadingManager = new THREE.LoadingManager();

// Fix .gltf assets whose external image URIs reference a missing "textures/" subfolder
// (e.g., public/3d/tree_small/tree_small_02_1k.gltf -> flat files in /3d/tree_small/)
globalLoadingManager.setURLModifier((url) => {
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

let managerItemsLoaded = 0;
let managerItemsTotal = 0;
let managerActive = false;
let managerLastItem = '';

const rawStart = globalLoadingManager.onStart;
globalLoadingManager.onStart = (url, itemsLoaded, itemsTotal) => {
  managerActive = true;
  managerItemsLoaded = itemsLoaded;
  managerItemsTotal = Math.max(managerItemsTotal, itemsTotal);
  managerLastItem = url;
  rawStart?.(url, itemsLoaded, itemsTotal);
};

globalLoadingManager.onProgress = (url, itemsLoaded, itemsTotal) => {
  managerActive = true;
  managerItemsLoaded = itemsLoaded;
  managerItemsTotal = Math.max(managerItemsTotal, itemsTotal);
  managerLastItem = url;
};

globalLoadingManager.onLoad = () => {
  managerActive = false;
  managerItemsLoaded = managerItemsTotal;
};

globalLoadingManager.onError = (url) => {
  console.warn(`[Metal Racing] LoadingManager failed to fetch: ${url}`);
};

export interface AssetLoadStats {
  active: boolean;
  loaded: number;
  total: number;
  pendingGlbs: number;
  pendingTextures: number;
  pendingImages: number;
  lastItem: string;
}

export function resetAssetLoadCounters(): void {
  managerItemsLoaded = 0;
  managerItemsTotal = 0;
  managerLastItem = '';
}

// Single shared Draco + GLTF + Texture + RGBE loader pool across the entire app
let sharedDracoLoader: DRACOLoader | null = null;
let sharedGltfLoader: GLTFLoader | null = null;
let sharedTexLoader: THREE.TextureLoader | null = null;
let sharedRgbeLoader: RGBELoader | null = null;

const dracoLibraryCache = new Map<string, Promise<string | ArrayBuffer>>();

async function fetchDracoLibraryWithRetry(
  fullUrl: string,
  responseType: 'text' | 'arraybuffer',
): Promise<string | ArrayBuffer> {
  const delays = [0, 500, 1200, 2400, 4000];
  let lastErr: unknown = null;
  for (let attempt = 0; attempt < delays.length; attempt++) {
    if (delays[attempt] > 0) {
      await new Promise((r) => window.setTimeout(r, delays[attempt]));
    }
    try {
      const res = await fetch(fullUrl, { cache: 'force-cache' });
      if (res.ok) {
        return responseType === 'arraybuffer' ? await res.arrayBuffer() : await res.text();
      }
      if (res.status !== 429 && res.status < 500) {
        throw new Error(`HTTP ${res.status} loading ${fullUrl}`);
      }
      lastErr = new Error(`HTTP ${res.status} loading ${fullUrl}`);
    } catch (err) {
      lastErr = err;
    }
  }
  throw lastErr ?? new Error(`Failed loading ${fullUrl}`);
}

export function getSharedDracoLoader(): DRACOLoader {
  if (!sharedDracoLoader) {
    // Keep DRACOLoader on its own manager so internal WASM/worker fetches don't trigger unhandled global failures
    const draco = new DRACOLoader();
    draco.setDecoderPath('/draco/');

    const dracoAny = draco as unknown as {
      _loadLibrary: (url: string, responseType: string) => Promise<string | ArrayBuffer>;
    };
    dracoAny._loadLibrary = (url: string, responseType: string) => {
      const fullUrl = url.startsWith('/') || url.startsWith('http') ? url : `/draco/${url}`;
      const existing = dracoLibraryCache.get(fullUrl);
      if (existing) return existing;
      const promise = fetchDracoLibraryWithRetry(
        fullUrl,
        responseType === 'arraybuffer' ? 'arraybuffer' : 'text',
      ).catch((err) => {
        dracoLibraryCache.delete(fullUrl);
        (draco as unknown as { decoderPending: Promise<unknown> | null }).decoderPending = null;
        throw err;
      });
      dracoLibraryCache.set(fullUrl, promise);
      return promise;
    };

    sharedDracoLoader = draco;
    // Safely pre-warm Draco decoder once without throwing unhandled rejections
    try {
      const initResult = (draco as unknown as { _initDecoder?: () => Promise<unknown> | void })._initDecoder?.();
      if (initResult && typeof (initResult as Promise<unknown>).catch === 'function') {
        (initResult as Promise<unknown>).catch(() => {
          // Will retry cleanly when a Draco-compressed GLB is requested
        });
      }
    } catch {
      // Ignore transient preload error
    }
  }
  return sharedDracoLoader;
}

export function getSharedGltfLoader(): GLTFLoader {
  if (!sharedGltfLoader) {
    sharedGltfLoader = new GLTFLoader(globalLoadingManager);
    sharedGltfLoader.setCrossOrigin('anonymous');
    sharedGltfLoader.setDRACOLoader(getSharedDracoLoader());
  }
  return sharedGltfLoader;
}

export function getSharedTextureLoader(): THREE.TextureLoader {
  if (!sharedTexLoader) {
    sharedTexLoader = new THREE.TextureLoader(globalLoadingManager);
    sharedTexLoader.setCrossOrigin('anonymous');
  }
  return sharedTexLoader;
}

export function getSharedRgbeLoader(): RGBELoader {
  if (!sharedRgbeLoader) {
    sharedRgbeLoader = new RGBELoader(globalLoadingManager);
    sharedRgbeLoader.setCrossOrigin('anonymous');
  }
  return sharedRgbeLoader;
}

function isNearBlackColor(color: THREE.Color): boolean {
  return color.r <= 0.02 && color.g <= 0.02 && color.b <= 0.02;
}

let maxHardwareAnisotropy = 4;

/**
 * Registers the active WebGLRenderer's max anisotropy capability so cached 2K PBR
 * textures stay safely clamped without exceeding GPU limits or hurting frame pacing.
 */
export function setRendererMaxAnisotropy(maxAnisotropy: number): void {
  if (Number.isFinite(maxAnisotropy) && maxAnisotropy >= 1) {
    maxHardwareAnisotropy = Math.floor(maxAnisotropy);
  }
}

export function getOptimalPbrAnisotropy(requested = 4): number {
  return Math.min(Math.max(1, requested), Math.max(1, maxHardwareAnisotropy), 4);
}

/**
 * Fixes colors and PBR channel wiring on imported GLB/GLTF materials:
 * - Promotes `base_basic_shaded.glb` albedo from `emissiveMap` (with black baseColorFactor) to `map` + white base color
 *   so lighting, shadows, paint recoloring, and separate `texture_emissive.png` glow maps all work accurately.
 * - Enforces SRGBColorSpace on color/albedo/emissive maps and linear NoColorSpace on normal/roughness/metalness/ao maps.
 * - Enforces trilinear mipmaps and clamped anisotropic filtering for grazing camera angles.
 */
export function normalizeGlbSceneMaterials(
  scene: THREE.Object3D,
  options?: {
    maxAnisotropy?: number;
    maxTextureSize?: number;
  },
): void {
  const maxAniso = getOptimalPbrAnisotropy(options?.maxAnisotropy ?? 4);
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

      if (rawMat instanceof THREE.MeshPhysicalMaterial && rawMat.clearcoat > 0.1) {
        rawMat.clearcoat = 0;
        rawMat.clearcoatRoughness = 0.55;
      }

      if (rawMat.userData?.__mrNormalizedFor === maxTexSize) continue;
      rawMat.userData = { ...rawMat.userData, __mrNormalizedFor: maxTexSize };

      if (rawMat.map) {
        rawMat.map.colorSpace = THREE.SRGBColorSpace;
        rawMat.map.generateMipmaps = true;
        rawMat.map.minFilter = THREE.LinearMipmapLinearFilter;
        rawMat.map.magFilter = THREE.LinearFilter;
        rawMat.map.anisotropy = Math.min(Math.max(rawMat.map.anisotropy || 1, maxAniso), maxAniso);
        markSharedTexture(rawMat.map);
      }
      if (rawMat.emissiveMap) {
        rawMat.emissiveMap.colorSpace = THREE.SRGBColorSpace;
        rawMat.emissiveMap.generateMipmaps = true;
        rawMat.emissiveMap.minFilter = THREE.LinearMipmapLinearFilter;
        rawMat.emissiveMap.magFilter = THREE.LinearFilter;
        rawMat.emissiveMap.anisotropy = Math.min(Math.max(rawMat.emissiveMap.anisotropy || 1, maxAniso), maxAniso);
        markSharedTexture(rawMat.emissiveMap);
      }
      if (rawMat.normalMap) {
        rawMat.normalMap.colorSpace = THREE.NoColorSpace;
        rawMat.normalMap.generateMipmaps = true;
        rawMat.normalMap.minFilter = THREE.LinearMipmapLinearFilter;
        rawMat.normalMap.magFilter = THREE.LinearFilter;
        rawMat.normalMap.anisotropy = Math.min(Math.max(rawMat.normalMap.anisotropy || 1, maxAniso), maxAniso);
        markSharedTexture(rawMat.normalMap);
      }
      if (rawMat.roughnessMap) {
        rawMat.roughnessMap.colorSpace = THREE.NoColorSpace;
        rawMat.roughnessMap.generateMipmaps = true;
        rawMat.roughnessMap.minFilter = THREE.LinearMipmapLinearFilter;
        rawMat.roughnessMap.magFilter = THREE.LinearFilter;
        markSharedTexture(rawMat.roughnessMap);
      }
      if (rawMat.metalnessMap) {
        rawMat.metalnessMap.colorSpace = THREE.NoColorSpace;
        rawMat.metalnessMap.generateMipmaps = true;
        rawMat.metalnessMap.minFilter = THREE.LinearMipmapLinearFilter;
        rawMat.metalnessMap.magFilter = THREE.LinearFilter;
        markSharedTexture(rawMat.metalnessMap);
      }
      if (rawMat.aoMap) {
        rawMat.aoMap.colorSpace = THREE.NoColorSpace;
        rawMat.aoMap.generateMipmaps = true;
        rawMat.aoMap.minFilter = THREE.LinearMipmapLinearFilter;
        rawMat.aoMap.magFilter = THREE.LinearFilter;
        markSharedTexture(rawMat.aoMap);
      }
      if (rawMat.alphaMap) markSharedTexture(rawMat.alphaMap);
      if (rawMat.bumpMap) {
        rawMat.bumpMap.colorSpace = THREE.NoColorSpace;
        markSharedTexture(rawMat.bumpMap);
      }
      if (rawMat.displacementMap) {
        rawMat.displacementMap.colorSpace = THREE.NoColorSpace;
        markSharedTexture(rawMat.displacementMap);
      }
      if (rawMat.lightMap) markSharedTexture(rawMat.lightMap);

      if (maxTexSize < 2048) {
        downscaleMaterialTextures(rawMat, maxTexSize);
      }

      if (rawMat.map) rawMat.map.needsUpdate = true;
      if (rawMat.emissiveMap) rawMat.emissiveMap.needsUpdate = true;
      if (rawMat.normalMap) rawMat.normalMap.needsUpdate = true;
      if (rawMat.roughnessMap) rawMat.roughnessMap.needsUpdate = true;
      if (rawMat.metalnessMap) rawMat.metalnessMap.needsUpdate = true;
      if (rawMat.aoMap) rawMat.aoMap.needsUpdate = true;

      rawMat.needsUpdate = true;
    }
  });
}

const glbSceneCache = new Map<string, Promise<THREE.Group | null>>();
const glbEmissiveCache = new Map<string, Promise<THREE.Texture | null>>();
const rawTextureCache = new Map<string, THREE.Texture>();
const textureLoadPromises = new Map<string, Promise<THREE.Texture | null>>();
const imagePreloadCache = new Map<string, Promise<void>>();
const warnedMissingUrls = new Set<string>();

let activeTextureLoads = 0;
let activeImageLoads = 0;

export const ASSETS_CACHE = {
  glbs: glbSceneCache,
  emissives: glbEmissiveCache,
  rawTextures: rawTextureCache,
  textures: textureLoadPromises,
  images: imagePreloadCache,
};

function ensureBasePbrTexture(url: string): THREE.Texture {
  let baseTex = rawTextureCache.get(url);
  if (baseTex) return baseTex;

  activeTextureLoads += 1;
  const loader = getSharedTextureLoader();
  let resolvePromise!: (tex: THREE.Texture | null) => void;
  const loadPromise = new Promise<THREE.Texture | null>((resolve) => {
    resolvePromise = resolve;
  });
  textureLoadPromises.set(url, loadPromise);

  baseTex = loader.load(
    url,
    (loaded) => {
      activeTextureLoads = Math.max(0, activeTextureLoads - 1);
      loaded.wrapS = THREE.RepeatWrapping;
      loaded.wrapT = THREE.RepeatWrapping;
      loaded.generateMipmaps = true;
      loaded.minFilter = THREE.LinearMipmapLinearFilter;
      loaded.magFilter = THREE.LinearFilter;
      markSharedTexture(loaded);
      loaded.needsUpdate = true;
      resolvePromise(loaded);
    },
    undefined,
    () => {
      activeTextureLoads = Math.max(0, activeTextureLoads - 1);
      resolvePromise(null);
    },
  );
  baseTex.wrapS = THREE.RepeatWrapping;
  baseTex.wrapT = THREE.RepeatWrapping;
  baseTex.generateMipmaps = true;
  baseTex.minFilter = THREE.LinearMipmapLinearFilter;
  baseTex.magFilter = THREE.LinearFilter;
  markSharedTexture(baseTex);
  rawTextureCache.set(url, baseTex);
  return baseTex;
}

/**
 * Loads a 2K PBR texture ONCE over globalLoadingManager and returns an independent clone
 * sharing the cached THREE.Source, configured with explicit colorSpace, trilinear mipmaps,
 * repeat, and GPU-clamped anisotropy. Safe to dispose on track unload without discarding
 * the cached base texture in ASSETS_CACHE.
 */
export function loadCachedPbrTextureClone(
  url: string,
  options?: {
    srgb?: boolean;
    repeatX?: number;
    repeatY?: number;
    anisotropy?: number;
  },
): THREE.Texture {
  const srgb = options?.srgb ?? false;
  const repeatX = options?.repeatX ?? 1;
  const repeatY = options?.repeatY ?? 1;
  const anisotropy = getOptimalPbrAnisotropy(options?.anisotropy ?? 4);

  const baseTex = ensureBasePbrTexture(url);

  const clone = baseTex.clone();
  clone.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  clone.wrapS = THREE.RepeatWrapping;
  clone.wrapT = THREE.RepeatWrapping;
  clone.repeat.set(repeatX, repeatY);
  clone.generateMipmaps = true;
  clone.minFilter = THREE.LinearMipmapLinearFilter;
  clone.magFilter = THREE.LinearFilter;
  clone.anisotropy = anisotropy;

  const existingPromise = textureLoadPromises.get(url);
  if (existingPromise && !baseTex.image) {
    let cloneDisposed = false;
    const onDispose = () => {
      cloneDisposed = true;
      clone.removeEventListener('dispose', onDispose);
    };
    clone.addEventListener('dispose', onDispose);
    existingPromise.then((loaded) => {
      clone.removeEventListener('dispose', onDispose);
      if (!cloneDisposed && loaded && loaded.image) {
        clone.image = loaded.image;
        clone.needsUpdate = true;
      }
    });
  } else if (baseTex.image) {
    clone.needsUpdate = true;
  }

  return clone;
}

export function loadPbrTexturePromise(url: string): Promise<THREE.Texture | null> {
  const existing = rawTextureCache.get(url);
  if (existing && existing.image) {
    return Promise.resolve(existing);
  }
  const existingPromise = textureLoadPromises.get(url);
  if (existingPromise) return existingPromise;
  ensureBasePbrTexture(url);
  return textureLoadPromises.get(url) ?? Promise.resolve(null);
}

export async function preloadUiImages(urls: readonly string[]): Promise<void> {
  // Load sequentially so UI images never cause a burst of 429 requests during race preload
  for (const url of urls) {
    let p = imagePreloadCache.get(url);
    if (!p) {
      activeImageLoads += 1;
      p = new Promise<void>((resolve) => {
        const img = new Image();
        img.onload = () => {
          activeImageLoads = Math.max(0, activeImageLoads - 1);
          resolve();
        };
        img.onerror = () => {
          activeImageLoads = Math.max(0, activeImageLoads - 1);
          resolve();
        };
        img.src = url;
      });
      imagePreloadCache.set(url, p);
    }
    await p;
  }
}

let activeGlbLoads = 0;
const MAX_CONCURRENT_GLB_LOADS = 6;
const glbLoadQueue: Array<() => void> = [];
let glbPumpScheduled = false;

export function getAssetLoadStats(): AssetLoadStats {
  const pendingGlbs = activeGlbLoads + glbLoadQueue.length + (glbPumpScheduled ? 1 : 0);
  const total = Math.max(
    managerItemsTotal,
    managerItemsLoaded + pendingGlbs + activeTextureLoads + activeImageLoads,
  );
  return {
    active: managerActive || pendingGlbs > 0 || activeTextureLoads > 0 || activeImageLoads > 0,
    loaded: managerItemsLoaded,
    total,
    pendingGlbs,
    pendingTextures: activeTextureLoads,
    pendingImages: activeImageLoads,
    lastItem: managerLastItem,
  };
}

export async function whenAllPendingLoadsSettled(timeoutMs = 30000): Promise<void> {
  const deadline = performance.now() + timeoutMs;
  let quietTicks = 0;
  let managerOnlyBusyTicks = 0;
  while (performance.now() < deadline) {
    const glbPromises = Array.from(glbSceneCache.values());
    const texPromises = Array.from(textureLoadPromises.values());
    const imgPromises = Array.from(imagePreloadCache.values());
    const emiPromises = Array.from(glbEmissiveCache.values());
    await Promise.allSettled([...glbPromises, ...texPromises, ...imgPromises, ...emiPromises]);

    const trackedBusy =
      activeGlbLoads > 0 ||
      glbLoadQueue.length > 0 ||
      glbPumpScheduled ||
      activeTextureLoads > 0 ||
      activeImageLoads > 0;
    const busy = trackedBusy || managerActive;
    if (!busy) {
      quietTicks += 1;
      managerOnlyBusyTicks = 0;
      if (quietTicks >= 2) return;
    } else if (!trackedBusy && managerActive) {
      quietTicks = 0;
      managerOnlyBusyTicks += 1;
      // Recover cleanly if Three.js LoadingManager missed an itemEnd after a timed-out/aborted sub-request
      if (managerOnlyBusyTicks >= 40) {
        managerActive = false;
        return;
      }
    } else {
      quietTicks = 0;
      managerOnlyBusyTicks = 0;
    }
    await new Promise((r) => window.setTimeout(r, 60));
  }
}

function pumpGlbQueue(): void {
  glbPumpScheduled = false;
  while (activeGlbLoads < MAX_CONCURRENT_GLB_LOADS && glbLoadQueue.length > 0) {
    const start = glbLoadQueue.shift();
    if (!start) break;
    activeGlbLoads += 1;
    start();
  }
}

function schedulePumpGlbQueue(): void {
  if (glbPumpScheduled || glbLoadQueue.length === 0) return;
  glbPumpScheduled = true;
  if (typeof window === 'undefined') {
    pumpGlbQueue();
    return;
  }
  let fired = false;
  const run = () => {
    if (fired) return;
    fired = true;
    pumpGlbQueue();
  };
  const fallback = window.setTimeout(run, 60);
  window.requestAnimationFrame(() => {
    window.clearTimeout(fallback);
    window.setTimeout(run, 0);
  });
}

const GLB_FETCH_TIMEOUT_MS = 45000;

function loadSingleGlb(
  url: string,
  retried = false,
  maxTextureSize?: number,
): Promise<THREE.Group | null> {
  return new Promise((resolve) => {
    const run = () => {
      let settled = false;
      const finish = (scene: THREE.Group | null, shouldRetry: boolean, err?: unknown) => {
        if (settled) return;
        settled = true;
        window.clearTimeout(timeoutId);
        activeGlbLoads = Math.max(0, activeGlbLoads - 1);
        if (shouldRetry && !retried) {
          // Back off once on transient HTTP 429 / network hiccup before giving up
          window.setTimeout(() => {
            loadSingleGlb(url, true, maxTextureSize).then(resolve);
          }, 900);
        } else {
          if (err) console.warn(`[Metal Racing] Failed to load GLB ${url}:`, err);
          resolve(scene);
        }
        schedulePumpGlbQueue();
      };

      const encodedUrl = encodeURI(url);
      const timeoutId = window.setTimeout(() => {
        globalLoadingManager.itemEnd(encodedUrl);
        finish(null, false, new Error(`Timed out after ${GLB_FETCH_TIMEOUT_MS}ms`));
      }, GLB_FETCH_TIMEOUT_MS);

      getSharedGltfLoader().load(
        encodedUrl,
        (gltf) => {
          window.setTimeout(() => {
            normalizeGlbSceneMaterials(
              gltf.scene,
              maxTextureSize !== undefined ? { maxTextureSize } : undefined,
            );
            finish(gltf.scene, false);
          }, 0);
        },
        undefined,
        (err) => {
          finish(null, true, err);
        },
      );
    };
    glbLoadQueue.push(run);
    pumpGlbQueue();
  });
}

export function loadGlbSceneOnce(
  url: string,
  options?: { preferPbr?: boolean; maxTextureSize?: number },
): Promise<THREE.Group | null> {
  const candidates = resolveGlbCandidates(url, options?.preferPbr ? { preferPbr: true } : undefined);
  if (candidates.length === 0) {
    if (!warnedMissingUrls.has(url)) {
      warnedMissingUrls.add(url);
      console.info(`[Metal Racing] Optional 3D asset not yet present in public/3d/: ${url} (using procedural fallback)`);
    }
    return Promise.resolve(null);
  }

  const cacheSuffix =
    options?.preferPbr || options?.maxTextureSize !== undefined
      ? `|pbr=${options.preferPbr ? 1 : 0}|t=${options.maxTextureSize ?? ''}`
      : '';
  const cacheKey = candidates.join('|') + cacheSuffix;
  const existing = glbSceneCache.get(cacheKey);
  if (existing) return existing;

  const promise = (async () => {
    for (const candidate of candidates) {
      const scene = await loadSingleGlb(candidate, false, options?.maxTextureSize);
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
            loaded.generateMipmaps = true;
            loaded.minFilter = THREE.LinearMipmapLinearFilter;
            loaded.magFilter = THREE.LinearFilter;
            loaded.anisotropy = getOptimalPbrAnisotropy(4);
            const emiMax = getActiveGraphicsSettings().maxGlbTextureSize;
            if (emiMax < 2048) {
              downscaleMaterialTextures({ emissiveMap: loaded }, emiMax);
            }
            markSharedTexture(loaded);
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
