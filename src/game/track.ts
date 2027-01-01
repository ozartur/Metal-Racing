import * as THREE from 'three';
import {
  getOptimalPbrAnisotropy,
  loadCachedPbrTextureClone,
  loadPbrTexturePromise,
} from './glbLoader';
import {
  cloneSharedTemplate,
  loadChainlinkFenceBayTemplate,
  loadIndustrialStorageCartTemplate,
  loadMetalToolChestTemplate,
  loadOldMilitaryCrateTemplate,
  loadPortableGeneratorTemplate,
  loadTracksideSecurityPoleTemplate,
} from './modularAssets';
import { buildHazardBeaconLampAAA, buildTireBarrierStackAAA } from './realisticProps';
import {
  buildBrakingMarkerSignAAA,
  buildCurveChevronSignAAA,
  buildRoadsideWarningSignAAA,
  getDelineatorResources,
} from './realisticSigns';
import {
  buildCactusRig,
  buildCliffMonolithRig,
  buildCommsTower,
  buildExplosiveBarrelCluster,
  buildFloodlightTower,
  buildForestLanternRig,
  buildFuelTankComplex,
  buildKronosCitadelRig,
  buildKronosCruiserRig,
  buildKronosHyperRailRig,
  buildKronosPrismMonolithRig,
  buildKronosRingCrystalRig,
  buildKronosShipyardRig,
  buildKronosStormCoilRig,
  buildKronosStormTurbineRig,
  buildKronosVoidGateRig,
  buildLunarBiodomeRig,
  buildLunarCryoSpireRig,
  buildLunarHe3SiloRig,
  buildLunarLavaArchRig,
  buildLunarOrbitalArchRig,
  buildLunarRadarDishRig,
  buildLunarSpaceportGantryRig,
  buildMarsDryIceSpireRig,
  buildMarsElevatorSpireRig,
  buildMarsGreenBiodomeRig,
  buildMarsMesaRig,
  buildMarsRiftPillarRig,
  buildMarsSatelliteRig,
  buildMarsSmelterRig,
  buildMarsVolcanoConeRig,
  getMarsMesaProportionProfile,
  buildOrbitalCargoShuttleRig,
  buildOverheadTrussArch,
  buildPickupMesh,
  buildPineTreeFallbackGroup,
  buildPowerGenerator,
  buildShoulderProp,
  buildSkyscraperRig,
  buildSpectatorGrandstand,
  buildStreetLampRig,
  buildThermalHazardMesh,
  buildVentilationShaft,
  loadCappedCanyonSpireTemplate,
  loadCliffMonolithTemplate,
  loadDiamondOreAresTemplate,
  loadGlacialIceSpireTemplate,
  loadGrassTuftTemplates,
  loadLunarCraterShardTemplate,
  loadMagmaCanyonAresTemplate,
  loadMarsFlatTopMesaTemplate,
  computeMarsMesaTint,
  loadPineTreeTemplate,
  loadSaguaroCactusTemplate,
  loadWhiteDayHouseTemplate,
  updateGrassWindUniforms,
  updateOpticalBeacon,
} from './models';
import { CollapsingSegmentSpec } from './collapsingTrack';
import { RoadsideFoundationEnv, RoadsideFoundationManager } from './roadsideFoundations';
import { getActiveGraphicsSettings } from './graphicsSettings';
import { ProceduralTextures } from './textures';
import { updateGantryTime } from './realisticGantry';
import { PlanetConfig, PlanetId } from './types';

const compositedAsphaltCanvasCache = new Map<string, HTMLCanvasElement>();
const compositedCurbCanvasCache = new Map<string, HTMLCanvasElement>();
const compositedGuardrailCanvasCache = new Map<string, HTMLCanvasElement>();
const rotatedNormal90CanvasCache = new Map<string, HTMLCanvasElement>();
const rotatedGray90CanvasCache = new Map<string, HTMLCanvasElement>();

export const MAJOR_COLLAPSE_IDS = new Set<string>([
  'boss_rc_overpass',
  'luna_boss_rc2',
  'mars_boss_rc2',
  'kronos_omega_sovereign_rc2',
]);

export interface TrackSample {
  t: number;
  x: number;
  y: number;
  z: number;
  tx: number;
  ty: number;
  tyNorm?: number;
  tz: number;
  nx: number;
  nz: number;
  bankAngle: number;
  halfWidth: number;
  lanes: 2 | 3 | 4;
}

export interface StreetLampLightData {
  x: number;
  y: number;
  z: number;
  color: number;
  t: number;
}

export interface LensLightNode {
  x: number;
  y: number;
  z: number;
  color: number;
  radius: number;
  strength: number;
}

export type RoadGapKind = 'left' | 'right' | 'center' | 'full';

export interface RoadGap {
  id: string;
  tStart: number;
  tEnd: number;
  tCenter: number;
  kind: RoadGapKind;
  hasLaunchRamp?: boolean;
  x: number;
  y: number;
  z: number;
}

export interface ShortcutBranch {
  id: string;
  side: -1 | 1;
  tEntry: number;
  tExit: number;
  halfWidth: number;
  samples: TrackSample[];
  length: number;
  isRouteChanger?: boolean;
  routeChangerKind?: 'hangar' | 'overpass';
  unlocked?: boolean;
}

export interface JumpRamp {
  t: number;
  x: number;
  y: number;
  z: number;
  tx: number;
  tz: number;
  halfWidth?: number;
  isGapLauncher?: boolean;
  gapLength?: number;
  gapHeightDelta?: number;
  mesh: THREE.Group;
}

export interface BoostPad {
  t: number;
  x: number;
  y: number;
  z: number;
  tx: number;
  tz: number;
  mesh: THREE.Object3D;
}

export interface RepulsorStrip {
  x: number;
  y: number;
  z: number;
  tx: number;
  tz: number;
  mesh: THREE.Object3D;
}

export interface OilHazard {
  x: number;
  y: number;
  z: number;
  mesh: THREE.Mesh;
}

export interface TrackPickup {
  kind: 'ammo' | 'repair' | 'cash' | 'nitro';
  x: number;
  y: number;
  z: number;
  mesh: THREE.Group;
  respawnTimer: number;
}

export interface DestructibleBarrel {
  x: number;
  y: number;
  z: number;
  mesh: THREE.Group;
  respawnTimer: number;
}

export interface TimedHazard {
  x: number;
  y: number;
  z: number;
  cycleOffset: number;
  active: boolean;
  warning: boolean;
  group: THREE.Group;
  beam: THREE.Mesh;
  ringMat: THREE.MeshBasicMaterial;
  beamMat: THREE.MeshBasicMaterial;
}

export interface PlanetTrackFeatureLayout {
  ramps: Array<{ t: number; lat: number }>;
  boosts: Array<{ t: number; lat: number }>;
  repulsors: Array<{ t: number; lat: number }>;
  oils: Array<{ t: number; lat: number }>;
  pickups: Array<{ t: number; lat: number; kind: TrackPickup['kind'] }>;
  barrels: Array<{ t: number; lat: number }>;
  timedHazards: Array<{ t: number; lat: number; offset: number }>;
  arches: number[];
}

export interface PlanetTrackPreview {
  path: string;
  sectorPaths: Array<{ path: string; lanes: 2 | 3 | 4 }>;
  shortcutPaths: string[];
  gapPaths: Array<{ path: string; kind: RoadGapKind }>;
  collapsingPaths: string[];
  startLine: { x1: number; y1: number; x2: number; y2: number };
  minAlt: number;
  maxAlt: number;
  ramps: number;
  boosts: number;
  shortcutsCount: number;
  gapsCount: number;
  collapsingCount: number;
}

export interface OccluderMeshEntry {
  mesh: THREE.Mesh;
  opaqueMat: THREE.Material | THREE.Material[];
  fadeMat: THREE.Material | THREE.Material[] | null;
}

export interface OccluderProp {
  group: THREE.Object3D;
  x: number;
  baseY: number;
  topY: number;
  z: number;
  radius: number;
  opacity: number;
  faded: boolean;
  entries: OccluderMeshEntry[];
}

const TRACK_SAMPLES = 760;
export const TRACK_HALF_WIDTH = 11.4;

function getControlPoints(planetId: PlanetId): THREE.Vector3[] {
  if (planetId === 'chem_vi') {
    return [
      new THREE.Vector3(0, 2, -165),
      new THREE.Vector3(128, 4, -158),
      new THREE.Vector3(198, 16, -86),
      new THREE.Vector3(110, 26, -12),
      new THREE.Vector3(192, 22, 92),
      new THREE.Vector3(96, 8, 166),
      new THREE.Vector3(-12, -6, 108),
      new THREE.Vector3(-118, 12, 168),
      new THREE.Vector3(-202, 28, 64),
      new THREE.Vector3(-135, 10, -44),
      new THREE.Vector3(-175, 2, -135),
    ];
  }

  if (planetId === 'drakonis') {
    return [
      new THREE.Vector3(0, 8, -182),
      new THREE.Vector3(156, 22, -130),
      new THREE.Vector3(210, 42, -8),
      new THREE.Vector3(132, 26, 72),
      new THREE.Vector3(172, 6, 174),
      new THREE.Vector3(22, -10, 148),
      new THREE.Vector3(-88, 6, 190),
      new THREE.Vector3(-204, 28, 106),
      new THREE.Vector3(-152, 16, -10),
      new THREE.Vector3(-208, 22, -112),
      new THREE.Vector3(-106, 8, -178),
    ];
  }

  const scaleLoop = (pts: THREE.Vector3[], s: number, yScale = 1.25): THREE.Vector3[] =>
    pts.map((p) => new THREE.Vector3(p.x * s, p.y * yScale, p.z * s));
  const revLoop = (pts: THREE.Vector3[]): THREE.Vector3[] => [
    pts[0].clone(),
    ...pts.slice(1).reverse().map((p) => p.clone()),
  ];

  // ── LUNA-IX (19 DOUBLE-LENGTH UNIQUE CIRCUITS, ~2× EARTH LENGTH!) ──
  if (planetId === 'luna_crater') {
    return scaleLoop([
      new THREE.Vector3(0, 4, -192),
      new THREE.Vector3(165, 14, -172),
      new THREE.Vector3(236, 36, -68),
      new THREE.Vector3(148, 22, 18),
      new THREE.Vector3(210, 8, 134),
      new THREE.Vector3(88, -10, 196),
      new THREE.Vector3(-36, 16, 128),
      new THREE.Vector3(-144, 30, 178),
      new THREE.Vector3(-232, 24, 48),
      new THREE.Vector3(-162, 8, -58),
      new THREE.Vector3(-206, 16, -154),
    ], 1.92, 1.3);
  }
  // 02: Mare Tranquillitatis — Giant Fast Crescent Dust-Sea Sweeper
  if (planetId === 'mare_tranquil') {
    return scaleLoop([
      new THREE.Vector3(0, 6, -225),
      new THREE.Vector3(185, 10, -210),
      new THREE.Vector3(270, 22, -75),
      new THREE.Vector3(250, 16, 95),
      new THREE.Vector3(135, 4, 215),
      new THREE.Vector3(0, -6, 165),
      new THREE.Vector3(-155, 10, 220),
      new THREE.Vector3(-265, 24, 105),
      new THREE.Vector3(-235, 18, -35),
      new THREE.Vector3(-265, 12, -165),
      new THREE.Vector3(-135, 8, -225),
    ], 1.96, 1.25);
  }
  // 03: Helios Orbital Ring — Sweeping Double-Arc Figure Ring
  if (planetId === 'helios_ring') {
    return scaleLoop([
      new THREE.Vector3(0, 18, -245),
      new THREE.Vector3(140, 28, -220),
      new THREE.Vector3(245, 34, -120),
      new THREE.Vector3(205, 16, 15),
      new THREE.Vector3(260, 4, 145),
      new THREE.Vector3(145, -8, 238),
      new THREE.Vector3(0, 6, 180),
      new THREE.Vector3(-145, 22, 238),
      new THREE.Vector3(-258, 30, 130),
      new THREE.Vector3(-188, 12, -15),
      new THREE.Vector3(-242, 24, -145),
      new THREE.Vector3(-130, 18, -230),
    ], 1.95, 1.3);
  }
  // 04: Helium-3 Refinery — Crisp Industrial Hexagonal Extraction Yard
  if (planetId === 'he3_refinery') {
    return scaleLoop([
      new THREE.Vector3(-115, 4, -225),
      new THREE.Vector3(115, 4, -225),
      new THREE.Vector3(235, 14, -115),
      new THREE.Vector3(235, 24, 10),
      new THREE.Vector3(175, 18, 95),
      new THREE.Vector3(235, 8, 185),
      new THREE.Vector3(95, -4, 228),
      new THREE.Vector3(-95, 10, 228),
      new THREE.Vector3(-235, 22, 125),
      new THREE.Vector3(-170, 14, 12),
      new THREE.Vector3(-235, 6, -125),
    ], 1.9, 1.25);
  }
  // 05: Shackleton Polar Ice — Deep Polar Bowl Serpentine with steep crater rim plunge
  if (planetId === 'shackleton_ice') {
    return scaleLoop([
      new THREE.Vector3(0, 36, -242),
      new THREE.Vector3(165, 28, -198),
      new THREE.Vector3(248, 14, -85),
      new THREE.Vector3(152, 2, -18),
      new THREE.Vector3(228, -8, 128),
      new THREE.Vector3(92, -12, 232),
      new THREE.Vector3(-35, 4, 152),
      new THREE.Vector3(-135, 18, 228),
      new THREE.Vector3(-242, 32, 118),
      new THREE.Vector3(-175, 24, -12),
      new THREE.Vector3(-245, 34, -135),
      new THREE.Vector3(-132, 38, -222),
    ], 1.98, 1.35);
  }
  // 06: Tycho Lava Tubes — Winding Sub-Surface Basalt Canyon Ribbon
  if (planetId === 'tycho_basalt') {
    return scaleLoop([
      new THREE.Vector3(0, 6, -238),
      new THREE.Vector3(130, 18, -195),
      new THREE.Vector3(105, 28, -88),
      new THREE.Vector3(235, 18, -42),
      new THREE.Vector3(215, 2, 125),
      new THREE.Vector3(85, -8, 225),
      new THREE.Vector3(0, 8, 128),
      new THREE.Vector3(-115, 22, 225),
      new THREE.Vector3(-235, 16, 108),
      new THREE.Vector3(-198, 4, -55),
      new THREE.Vector3(-98, 16, -95),
      new THREE.Vector3(-148, 8, -212),
    ], 1.92, 1.28);
  }
  // 07: Deep-Space Relay — Twin-Dish Dumbbell Loop
  if (planetId === 'deep_relay') {
    return scaleLoop([
      new THREE.Vector3(0, 12, -155),
      new THREE.Vector3(128, 22, -238),
      new THREE.Vector3(258, 28, -168),
      new THREE.Vector3(268, 14, -22),
      new THREE.Vector3(148, 4, 48),
      new THREE.Vector3(248, 18, 168),
      new THREE.Vector3(132, 26, 238),
      new THREE.Vector3(-12, 8, 138),
      new THREE.Vector3(-142, 20, 235),
      new THREE.Vector3(-262, 16, 135),
      new THREE.Vector3(-165, 6, 12),
      new THREE.Vector3(-252, 22, -142),
      new THREE.Vector3(-130, 20, -232),
    ], 1.94, 1.25);
  }
  // 08: Apollo Spaceport — High-Speed Runway Straight & Launchpad Chicane
  if (planetId === 'apollo_dock') {
    return scaleLoop([
      new THREE.Vector3(-185, 6, -218),
      new THREE.Vector3(0, 6, -218),
      new THREE.Vector3(195, 6, -218),
      new THREE.Vector3(258, 16, -135),
      new THREE.Vector3(192, 24, -25),
      new THREE.Vector3(262, 18, 108),
      new THREE.Vector3(185, 8, 212),
      new THREE.Vector3(58, 6, 212),
      new THREE.Vector3(0, -4, 125),
      new THREE.Vector3(-68, 10, 212),
      new THREE.Vector3(-195, 16, 212),
      new THREE.Vector3(-258, 20, 78),
      new THREE.Vector3(-198, 12, -32),
      new THREE.Vector3(-256, 8, -145),
    ], 1.96, 1.25);
  }
  // 11: Kepler Biodomes — 4-Crater Clover Habitat Circuit
  if (planetId === 'kepler_domes') {
    return scaleLoop([
      new THREE.Vector3(0, 10, -135),
      new THREE.Vector3(115, 22, -242),
      new THREE.Vector3(248, 28, -142),
      new THREE.Vector3(155, 12, -18),
      new THREE.Vector3(248, 18, 138),
      new THREE.Vector3(118, 6, 242),
      new THREE.Vector3(0, -6, 132),
      new THREE.Vector3(-118, 14, 242),
      new THREE.Vector3(-248, 26, 138),
      new THREE.Vector3(-155, 12, -18),
      new THREE.Vector3(-248, 22, -142),
      new THREE.Vector3(-115, 16, -242),
    ], 1.98, 1.3);
  }
  // 13: Selene Solar Ridge — High-Altitude Terminator Ridge S-Drop
  if (planetId === 'selene_spire') {
    return scaleLoop([
      new THREE.Vector3(-215, 42, -215),
      new THREE.Vector3(-65, 36, -248),
      new THREE.Vector3(98, 26, -182),
      new THREE.Vector3(235, 34, -205),
      new THREE.Vector3(262, 16, -55),
      new THREE.Vector3(142, 4, 28),
      new THREE.Vector3(245, -6, 162),
      new THREE.Vector3(105, -10, 245),
      new THREE.Vector3(-55, 6, 188),
      new THREE.Vector3(-205, 18, 228),
      new THREE.Vector3(-262, 28, 72),
      new THREE.Vector3(-165, 34, -48),
      new THREE.Vector3(-242, 40, -142),
    ], 2.02, 1.35);
  }
  // 16: Orbital Gantry Yard — Giant Asymmetric Launch Loop
  if (planetId === 'gantry_orbit') {
    return scaleLoop([
      new THREE.Vector3(-160, 8, -238),
      new THREE.Vector3(85, 12, -248),
      new THREE.Vector3(262, 24, -185),
      new THREE.Vector3(275, 18, -12),
      new THREE.Vector3(212, 8, 168),
      new THREE.Vector3(48, -6, 242),
      new THREE.Vector3(-52, 12, 138),
      new THREE.Vector3(-188, 24, 218),
      new THREE.Vector3(-272, 28, 65),
      new THREE.Vector3(-195, 14, -45),
      new THREE.Vector3(-255, 10, -168),
    ], 2.04, 1.3);
  }
  // Reversed Luna-IX remix variants
  if (planetId === 'mare_tranquil_rev') return revLoop(getControlPoints('mare_tranquil'));
  if (planetId === 'cryo_rift') return revLoop(getControlPoints('shackleton_ice'));
  if (planetId === 'helios_ring_rev') return revLoop(getControlPoints('helios_ring'));
  if (planetId === 'he3_refinery_rev') return revLoop(getControlPoints('he3_refinery'));
  if (planetId === 'tycho_basalt_rev') return revLoop(getControlPoints('tycho_basalt'));
  if (planetId === 'kepler_domes_rev') return revLoop(getControlPoints('kepler_domes'));
  if (planetId === 'deep_relay_rev') return revLoop(getControlPoints('deep_relay'));
  // 19: Luna Citadel · BOSS — Grand 6-Point Orbital Crown Arena (2.1×!)
  if (planetId === 'luna_citadel_boss') {
    return scaleLoop([
      new THREE.Vector3(0, 18, -275),
      new THREE.Vector3(105, 28, -172),
      new THREE.Vector3(245, 36, -162),
      new THREE.Vector3(192, 20, -28),
      new THREE.Vector3(278, 14, 118),
      new THREE.Vector3(135, 2, 142),
      new THREE.Vector3(122, -8, 258),
      new THREE.Vector3(0, 6, 188),
      new THREE.Vector3(-122, 18, 258),
      new THREE.Vector3(-135, 28, 142),
      new THREE.Vector3(-278, 34, 118),
      new THREE.Vector3(-192, 22, -28),
      new THREE.Vector3(-245, 28, -162),
      new THREE.Vector3(-105, 16, -172),
    ], 2.08, 1.35);
  }

  // =========================================================================
  // ARES IV — 16 Clean, Verified, Non-Overlapping Martian Circuits (2.7–3.3×)
  // =========================================================================
  const revMars = (pts: THREE.Vector3[]): THREE.Vector3[] => [
    pts[0].clone(),
    ...pts.slice(1).reverse().map((p) => p.clone()),
  ];

  if (planetId === 'new_mojave') {
    return [
      new THREE.Vector3(0, 8, -455),
      new THREE.Vector3(255, 18, -425),
      new THREE.Vector3(485, 34, -275),
      new THREE.Vector3(560, 46, -20),
      new THREE.Vector3(485, 36, 245),
      new THREE.Vector3(290, 18, 405),
      new THREE.Vector3(70, 6, 295),
      new THREE.Vector3(-145, -4, 400),
      new THREE.Vector3(-395, 16, 320),
      new THREE.Vector3(-535, 34, 95),
      new THREE.Vector3(-495, 28, -185),
      new THREE.Vector3(-295, 14, -400),
    ];
  }
  if (planetId === 'olympus_domes') {
    return [
      new THREE.Vector3(0, 12, -515),
      new THREE.Vector3(235, 20, -420),
      new THREE.Vector3(365, 30, -195),
      new THREE.Vector3(540, 38, -35),
      new THREE.Vector3(525, 28, 225),
      new THREE.Vector3(325, 14, 415),
      new THREE.Vector3(70, 4, 365),
      new THREE.Vector3(-165, 12, 445),
      new THREE.Vector3(-435, 26, 340),
      new THREE.Vector3(-540, 34, 65),
      new THREE.Vector3(-390, 22, -155),
      new THREE.Vector3(-265, 12, -415),
    ];
  }
  if (planetId === 'marineris_rift') {
    return [
      new THREE.Vector3(-190, 14, -370),
      new THREE.Vector3(185, 18, -320),
      new THREE.Vector3(490, 28, -385),
      new THREE.Vector3(695, 46, -195),
      new THREE.Vector3(655, 38, 110),
      new THREE.Vector3(455, 24, 335),
      new THREE.Vector3(180, 8, 295),
      new THREE.Vector3(-110, 4, 385),
      new THREE.Vector3(-435, 22, 340),
      new THREE.Vector3(-685, 40, 125),
      new THREE.Vector3(-645, 32, -175),
      new THREE.Vector3(-465, 20, -355),
    ];
  }
  if (planetId === 'iron_foundry') {
    return [
      new THREE.Vector3(-250, 8, -490),
      new THREE.Vector3(135, 8, -490),
      new THREE.Vector3(455, 14, -445),
      new THREE.Vector3(555, 26, -235),
      new THREE.Vector3(435, 30, 15),
      new THREE.Vector3(575, 24, 265),
      new THREE.Vector3(405, 12, 445),
      new THREE.Vector3(95, 2, 455),
      new THREE.Vector3(-225, 6, 435),
      new THREE.Vector3(-485, 18, 325),
      new THREE.Vector3(-575, 28, 65),
      new THREE.Vector3(-545, 22, -225),
      new THREE.Vector3(-445, 14, -425),
    ];
  }
  if (planetId === 'elevator_ring') {
    return [
      new THREE.Vector3(-80, 14, -530),
      new THREE.Vector3(245, 24, -515),
      new THREE.Vector3(525, 38, -345),
      new THREE.Vector3(615, 44, -45),
      new THREE.Vector3(465, 30, 225),
      new THREE.Vector3(220, 16, 355),
      new THREE.Vector3(-35, 6, 215),
      new THREE.Vector3(-245, 14, 395),
      new THREE.Vector3(-495, 28, 315),
      new THREE.Vector3(-605, 36, 45),
      new THREE.Vector3(-505, 26, -255),
      new THREE.Vector3(-325, 16, -455),
    ];
  }
  if (planetId === 'obsidian_core') {
    return [
      new THREE.Vector3(0, 16, -515),
      new THREE.Vector3(295, 28, -485),
      new THREE.Vector3(545, 42, -285),
      new THREE.Vector3(595, 48, 20),
      new THREE.Vector3(475, 34, 305),
      new THREE.Vector3(235, 16, 465),
      new THREE.Vector3(-20, 0, 475),
      new THREE.Vector3(-285, 14, 425),
      new THREE.Vector3(-525, 30, 275),
      new THREE.Vector3(-575, 40, -10),
      new THREE.Vector3(-395, 28, -165),
      new THREE.Vector3(-285, 16, -395),
    ];
  }
  if (planetId === 'phobos_plains') {
    return [
      new THREE.Vector3(0, 8, -575),
      new THREE.Vector3(255, 18, -425),
      new THREE.Vector3(465, 28, -225),
      new THREE.Vector3(655, 34, -20),
      new THREE.Vector3(525, 24, 235),
      new THREE.Vector3(295, 10, 415),
      new THREE.Vector3(0, -4, 495),
      new THREE.Vector3(-295, 10, 415),
      new THREE.Vector3(-525, 24, 235),
      new THREE.Vector3(-655, 34, -20),
      new THREE.Vector3(-465, 28, -225),
      new THREE.Vector3(-255, 18, -425),
    ];
  }
  if (planetId === 'tharsis_frost') {
    return [
      new THREE.Vector3(0, 20, -560),
      new THREE.Vector3(275, 30, -485),
      new THREE.Vector3(445, 40, -275),
      new THREE.Vector3(285, 26, -15),
      new THREE.Vector3(435, 18, 245),
      new THREE.Vector3(285, 6, 465),
      new THREE.Vector3(0, -6, 525),
      new THREE.Vector3(-285, 8, 465),
      new THREE.Vector3(-435, 20, 245),
      new THREE.Vector3(-285, 26, -15),
      new THREE.Vector3(-445, 36, -275),
      new THREE.Vector3(-275, 26, -485),
    ];
  }
  if (planetId === 'emerald_corridor') {
    return [
      new THREE.Vector3(-210, 10, -525),
      new THREE.Vector3(180, 14, -525),
      new THREE.Vector3(505, 26, -385),
      new THREE.Vector3(645, 36, -110),
      new THREE.Vector3(510, 28, 155),
      new THREE.Vector3(390, 16, 385),
      new THREE.Vector3(135, 6, 495),
      new THREE.Vector3(-145, 4, 365),
      new THREE.Vector3(-355, 18, 455),
      new THREE.Vector3(-595, 30, 275),
      new THREE.Vector3(-625, 32, -35),
      new THREE.Vector3(-485, 24, -315),
      new THREE.Vector3(-395, 16, -475),
    ];
  }
  if (planetId === 'caldera_foundry') {
    return [
      new THREE.Vector3(0, 12, -565),
      new THREE.Vector3(295, 22, -515),
      new THREE.Vector3(535, 36, -335),
      new THREE.Vector3(665, 44, -55),
      new THREE.Vector3(585, 32, 235),
      new THREE.Vector3(375, 16, 445),
      new THREE.Vector3(125, 4, 325),
      new THREE.Vector3(-125, -6, 465),
      new THREE.Vector3(-415, 16, 415),
      new THREE.Vector3(-625, 30, 215),
      new THREE.Vector3(-655, 38, -95),
      new THREE.Vector3(-525, 28, -355),
      new THREE.Vector3(-295, 16, -515),
    ];
  }
  if (planetId === 'olympus_domes_rev') return revMars(getControlPoints('olympus_domes'));
  if (planetId === 'marineris_rift_rev') return revMars(getControlPoints('marineris_rift'));
  if (planetId === 'iron_foundry_rev') return revMars(getControlPoints('iron_foundry'));
  if (planetId === 'phobos_plains_rev') return revMars(getControlPoints('phobos_plains'));
  if (planetId === 'tharsis_frost_rev') return revMars(getControlPoints('tharsis_frost'));
  if (planetId === 'ares_olympus_boss') {
    return [
      new THREE.Vector3(0, 20, -615),
      new THREE.Vector3(255, 30, -525),
      new THREE.Vector3(505, 44, -365),
      new THREE.Vector3(635, 52, -115),
      new THREE.Vector3(545, 42, 145),
      new THREE.Vector3(495, 26, 405),
      new THREE.Vector3(225, 10, 545),
      new THREE.Vector3(0, -4, 435),
      new THREE.Vector3(-225, 10, 545),
      new THREE.Vector3(-495, 28, 405),
      new THREE.Vector3(-545, 42, 145),
      new THREE.Vector3(-635, 50, -115),
      new THREE.Vector3(-505, 36, -365),
      new THREE.Vector3(-255, 24, -525),
    ];
  }

  // =========================================================================
  // KRONOS-V — BATCH 1 (Stages 1–15 of 33) · Storm Gas Giant Hyper-Circuits
  // 15 unique silhouettes (8 CW, 7 CCW), 3.8×–5.0× Earth length, Δy 90–145m,
  // mathematically verified: loopInter=0, brInter=0, clear>=308m, bend<=27°
  // =========================================================================
  const makePolarLoop = (
    N: number,
    fn: (a: number) => { r: number; y: number },
    rot = -Math.PI / 2,
    reverse = false,
  ): THREE.Vector3[] => {
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i < N; i++) {
      const a = (i / N) * Math.PI * 2 + rot;
      const { r, y } = fn(a);
      pts.push(new THREE.Vector3(Math.round(Math.cos(a) * r), Math.round(y), Math.round(Math.sin(a) * r)));
    }
    return reverse ? [pts[0], ...pts.slice(1).reverse()] : pts;
  };
  const revK = (pts: THREE.Vector3[]) => [pts[0], ...pts.slice(1).reverse()];

  if (planetId === 'kronos_citadel_gate') {
    return makePolarLoop(16, (a) => ({
      r: 680 + 135 * Math.cos(4 * a) + 45 * Math.sin(2 * a),
      y: 36 + 38 * Math.sin(2 * a - 0.5) + 18 * Math.cos(4 * a),
    }));
  }
  if (planetId === 'kronos_ice_ring') {
    return makePolarLoop(16, (a) => ({
      r: 720 + 145 * Math.cos(2 * a) - 70 * Math.cos(3 * a),
      y: 34 + 44 * Math.sin(a + 0.4) + 22 * Math.sin(3 * a),
    }), -Math.PI / 2, true);
  }
  if (planetId === 'kronos_storm_eye') {
    return makePolarLoop(16, (a) => ({
      r: 700 + 160 * Math.sin(a) + 95 * Math.cos(2 * a + 0.6),
      y: 34 + 46 * Math.cos(a - 0.8) + 22 * Math.sin(3 * a),
    }));
  }
  if (planetId === 'kronos_hyper_rail') {
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2 - Math.PI / 2;
      const ca = Math.cos(a), sa = Math.sin(a);
      pts.push(new THREE.Vector3(
        Math.round(Math.sign(ca) * Math.pow(Math.abs(ca), 0.72) * 860),
        Math.round(38 + 42 * Math.sin(2 * a) + 16 * Math.cos(a)),
        Math.round(Math.sign(sa) * Math.pow(Math.abs(sa), 0.72) * 530),
      ));
    }
    return revK(pts);
  }
  if (planetId === 'kronos_shipyard') {
    return makePolarLoop(16, (a) => ({
      r: 695 + 115 * Math.cos(3 * a - 0.4) + 55 * Math.sin(5 * a),
      y: 30 + 36 * Math.cos(2 * a + 0.7) + 26 * Math.sin(a),
    }));
  }
  if (planetId === 'kronos_prism_spire') {
    return makePolarLoop(18, (a) => ({
      r: 725 + 110 * Math.cos(6 * a) * 0.55 + 90 * Math.sin(2 * a),
      y: 40 + 44 * Math.sin(3 * a) + 18 * Math.cos(a),
    }), -Math.PI / 2, true);
  }
  if (planetId === 'kronos_turbine_deck') {
    return makePolarLoop(18, (a) => ({
      r: 680 + 185 * Math.cos(3 * a),
      y: 38 + 30 * Math.sin(3 * a + 0.5) + 18 * Math.cos(a),
    }));
  }
  if (planetId === 'kronos_void_arch') {
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2 - Math.PI / 2;
      pts.push(new THREE.Vector3(
        Math.round(Math.cos(a) * 820),
        Math.round(44 + 48 * Math.sin(a - 0.3) + 20 * Math.cos(3 * a)),
        Math.round(Math.sin(a) * 610 + 125 * Math.cos(2 * a)),
      ));
    }
    return revK(pts);
  }
  if (planetId === 'kronos_sky_bridges') {
    return makePolarLoop(16, (a) => ({
      r: 735 + 150 * Math.sin(2 * a - 0.6) + 75 * Math.cos(4 * a),
      y: 42 + 46 * Math.cos(2 * a) + 20 * Math.sin(a),
    }), -Math.PI / 2, true);
  }
  if (planetId === 'kronos_frost_shard') {
    return makePolarLoop(20, (a) => ({
      r: 710 + 125 * Math.cos(5 * a) + 45 * Math.sin(2 * a),
      y: 36 + 38 * Math.sin(2 * a + 0.8) + 20 * Math.cos(5 * a),
    }));
  }
  if (planetId === 'kronos_tesla_ridge') {
    return makePolarLoop(18, (a) => ({
      r: 740 + 150 * Math.cos(2 * a + 0.5) - 90 * Math.sin(4 * a) * 0.65,
      y: 46 + 52 * Math.sin(a + 0.7) + 22 * Math.cos(4 * a),
    }), -Math.PI / 2, true);
  }
  if (planetId === 'kronos_golden_arc') {
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2 - Math.PI / 2;
      pts.push(new THREE.Vector3(
        Math.round(Math.cos(a) * 890 + 95 * Math.sin(2 * a)),
        Math.round(38 + 42 * Math.cos(2 * a - 0.5) + 20 * Math.sin(a)),
        Math.round(Math.sin(a) * 585 - 95 * Math.cos(2 * a)),
      ));
    }
    return pts;
  }
  if (planetId === 'kronos_freight_bay') {
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2 - Math.PI / 2;
      const ca = Math.cos(a), sa = Math.sin(a);
      pts.push(new THREE.Vector3(
        Math.round(Math.sign(ca) * Math.pow(Math.abs(ca), 0.58) * 760),
        Math.round(36 + 24 * Math.sin(3 * a) + 18 * Math.cos(2 * a)),
        Math.round(Math.sign(sa) * Math.pow(Math.abs(sa), 0.58) * 655),
      ));
    }
    return revK(pts);
  }
  if (planetId === 'kronos_crystal_vein') {
    return makePolarLoop(20, (a) => ({
      r: 760 + 165 * Math.cos(4 * a + 0.4) * 0.72 + 80 * Math.cos(a),
      y: 42 + 48 * Math.sin(2 * a - 0.3) + 20 * Math.cos(4 * a),
    }));
  }
  if (planetId === 'kronos_storm_archon') {
    return makePolarLoop(20, (a) => ({
      r: 820 + 145 * Math.cos(5 * a) + 55 * Math.sin(2 * a),
      y: 46 + 48 * Math.sin(2 * a) + 22 * Math.cos(5 * a),
    }));
  }

  // =========================================================================
  // KRONOS-V — BATCH 2 (Stages 16–33 of 33) · Extreme Finale Hyper-Circuits
  // 18 unique silhouettes (9 CW, 9 CCW), 5.3–6.8km, Δy 103–162m,
  // mathematically verified: inter=0, clear>=420m, bend<=56.8°
  // =========================================================================
  const makeSuperLoop = (
    N: number,
    rx: number,
    rz: number,
    p: number,
    yFn: (a: number) => number,
    reverse = false,
  ): THREE.Vector3[] => {
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i < N; i++) {
      const a = (i / N) * Math.PI * 2 - Math.PI / 2;
      const ca = Math.cos(a), sa = Math.sin(a);
      pts.push(new THREE.Vector3(
        Math.round(Math.sign(ca) * Math.pow(Math.abs(ca), p) * rx),
        Math.round(yFn(a)),
        Math.round(Math.sign(sa) * Math.pow(Math.abs(sa), p) * rz),
      ));
    }
    return reverse ? revK(pts) : pts;
  };
  if (planetId === 'kronos_aurora_belt') {
    return makePolarLoop(20, (a) => ({
      r: 810 + 125 * Math.cos(3 * a + 0.3) + 36 * Math.sin(5 * a),
      y: 46 + 52 * Math.sin(2 * a) + 20 * Math.cos(4 * a),
    }));
  }
  if (planetId === 'kronos_monolith_spire') {
    return makePolarLoop(18, (a) => ({
      r: 790 + 175 * Math.sin(2 * a) + 85 * Math.cos(4 * a - 0.4),
      y: 52 + 58 * Math.cos(a + 0.5) + 26 * Math.sin(3 * a),
    }), -Math.PI / 2, true);
  }
  if (planetId === 'kronos_ion_maelstrom') {
    return makePolarLoop(20, (a) => ({
      r: 830 + 105 * Math.cos(4 * a - 0.2) - 65 * Math.sin(3 * a),
      y: 48 + 54 * Math.sin(3 * a) + 22 * Math.cos(2 * a),
    }));
  }
  if (planetId === 'kronos_chrono_rail') {
    return makeSuperLoop(20, 960, 620, 0.68, (a) => 44 + 46 * Math.sin(2 * a + 0.4) + 22 * Math.cos(3 * a), true);
  }
  if (planetId === 'kronos_dreadnought_yard') {
    return makeSuperLoop(20, 860, 740, 0.52, (a) => 42 + 38 * Math.cos(2 * a) + 26 * Math.sin(4 * a));
  }
  if (planetId === 'kronos_obsidian_prism') {
    return makePolarLoop(22, (a) => ({
      r: 860 + 60 * Math.cos(7 * a) + 85 * Math.sin(2 * a),
      y: 50 + 52 * Math.sin(2 * a - 0.5) + 22 * Math.cos(3 * a),
    }), -Math.PI / 2, true);
  }
  if (planetId === 'kronos_vortex_stators') {
    return makePolarLoop(20, (a) => ({
      r: 810 + 165 * Math.cos(3 * a) - 42 * Math.cos(6 * a),
      y: 46 + 48 * Math.sin(3 * a + 0.4) + 26 * Math.cos(a),
    }));
  }
  if (planetId === 'kronos_eclipse_gate') {
    return makePolarLoop(20, (a) => ({
      r: 860 + 130 * Math.sin(a + 0.3) + 80 * Math.cos(2 * a),
      y: 56 + 62 * Math.sin(a - 0.4) + 22 * Math.cos(3 * a),
    }), -Math.PI / 2, true);
  }
  if (planetId === 'kronos_celestial_arch') {
    return makePolarLoop(20, (a) => ({
      r: 845 + 135 * Math.cos(4 * a + 0.5) + 85 * Math.sin(2 * a),
      y: 50 + 56 * Math.cos(2 * a - 0.3) + 20 * Math.sin(4 * a),
    }));
  }
  if (planetId === 'kronos_cryo_comet') {
    return makePolarLoop(20, (a) => ({
      r: 875 + 150 * Math.cos(2 * a - 0.4) - 40 * Math.cos(5 * a),
      y: 46 + 50 * Math.sin(2 * a + 0.6) + 22 * Math.cos(3 * a),
    }), -Math.PI / 2, true);
  }
  if (planetId === 'kronos_lightning_anvil') {
    return makePolarLoop(20, (a) => ({
      r: 860 + 135 * Math.sin(3 * a) + 45 * Math.cos(5 * a + 0.2),
      y: 56 + 62 * Math.sin(a + 0.6) + 24 * Math.cos(4 * a),
    }));
  }
  if (planetId === 'kronos_solar_slingshot') {
    return makeSuperLoop(20, 1040, 680, 0.78, (a) => 52 + 50 * Math.cos(2 * a - 0.4) + 22 * Math.sin(3 * a), true);
  }
  if (planetId === 'kronos_leviathan_dock') {
    return makeSuperLoop(20, 920, 770, 0.5, (a) => 44 + 42 * Math.sin(2 * a) + 28 * Math.cos(4 * a - 0.3));
  }
  if (planetId === 'kronos_starlight_vein') {
    return makePolarLoop(24, (a) => ({
      r: 890 + 85 * Math.cos(6 * a) + 90 * Math.sin(3 * a),
      y: 52 + 54 * Math.cos(3 * a) + 24 * Math.sin(2 * a),
    }), -Math.PI / 2, true);
  }
  if (planetId === 'kronos_magma_turbine') {
    return makePolarLoop(20, (a) => ({
      r: 875 + 125 * Math.cos(4 * a) + 75 * Math.sin(2 * a + 0.7),
      y: 50 + 56 * Math.sin(2 * a - 0.5) + 24 * Math.cos(4 * a),
    }));
  }
  if (planetId === 'kronos_nexus_abyss') {
    return makePolarLoop(22, (a) => ({
      r: 915 + 155 * Math.sin(2 * a + 0.4) + 60 * Math.cos(5 * a),
      y: 58 + 62 * Math.cos(a + 0.8) + 26 * Math.sin(3 * a),
    }), -Math.PI / 2, true);
  }
  if (planetId === 'kronos_imperial_crown') {
    return makePolarLoop(24, (a) => ({
      r: 940 + 115 * Math.cos(5 * a) + 85 * Math.sin(2 * a - 0.3),
      y: 60 + 60 * Math.sin(2 * a + 0.5) + 26 * Math.cos(5 * a),
    }));
  }
  if (planetId === 'kronos_omega_sovereign') {
    return makePolarLoop(24, (a) => ({
      r: 1010 + 95 * Math.cos(6 * a) + 110 * Math.sin(2 * a) + 40 * Math.cos(3 * a),
      y: 66 + 64 * Math.sin(2 * a - 0.3) + 26 * Math.cos(4 * a),
    }));
  }

  if (planetId === 'rust_gorge') {
    return [
      new THREE.Vector3(0, 4, -172),
      new THREE.Vector3(145, 6, -168),
      new THREE.Vector3(226, 20, -96),
      new THREE.Vector3(212, 34, 18),
      new THREE.Vector3(122, 26, 72),
      new THREE.Vector3(166, 12, 168),
      new THREE.Vector3(38, -6, 182),
      new THREE.Vector3(-44, 14, 118),
      new THREE.Vector3(-158, 28, 162),
      new THREE.Vector3(-224, 18, 42),
      new THREE.Vector3(-188, 6, -86),
      new THREE.Vector3(-128, 4, -168),
    ];
  }

  if (planetId === 'cryo_spire') {
    return [
      new THREE.Vector3(0, 10, -184),
      new THREE.Vector3(162, 18, -172),
      new THREE.Vector3(230, 38, -74),
      new THREE.Vector3(154, 44, 24),
      new THREE.Vector3(208, 22, 134),
      new THREE.Vector3(98, 4, 192),
      new THREE.Vector3(-18, -8, 132),
      new THREE.Vector3(-124, 16, 184),
      new THREE.Vector3(-218, 32, 86),
      new THREE.Vector3(-164, 22, -28),
      new THREE.Vector3(-214, 14, -134),
      new THREE.Vector3(-118, 10, -182),
    ];
  }

  // Reverse helper: keeps start/finish anchor at index 0 and reverses direction 180°
  const reverseLoop = (pts: THREE.Vector3[]): THREE.Vector3[] => [
    pts[0].clone(),
    ...pts.slice(1).reverse().map((p) => p.clone()),
  ];

  // 05: Basalt Cliffs — Tall North-South Hourglass Switchback with twin canyon pinches
  if (planetId === 'canyon_monolith') {
    return [
      new THREE.Vector3(0, 6, -240),
      new THREE.Vector3(110, 18, -210),
      new THREE.Vector3(135, 36, -105),
      new THREE.Vector3(52, 22, -25),
      new THREE.Vector3(148, 8, 85),
      new THREE.Vector3(118, -6, 210),
      new THREE.Vector3(0, 14, 245),
      new THREE.Vector3(-130, 32, 185),
      new THREE.Vector3(-168, 20, 62),
      new THREE.Vector3(-82, 10, -28),
      new THREE.Vector3(-156, 24, -145),
      new THREE.Vector3(-96, 10, -228),
    ];
  }
  // 06: Pine Hollow — Asymmetric 3-Lobe Forest Rally Cloverleaf with tight S-curves
  if (planetId === 'pine_hollow') {
    return [
      new THREE.Vector3(0, 4, -140),
      new THREE.Vector3(105, 10, -225),
      new THREE.Vector3(215, 22, -165),
      new THREE.Vector3(218, 12, -35),
      new THREE.Vector3(130, 4, 22),
      new THREE.Vector3(195, 16, 145),
      new THREE.Vector3(78, 6, 208),
      new THREE.Vector3(-42, -4, 118),
      new THREE.Vector3(-158, 18, 198),
      new THREE.Vector3(-238, 28, 72),
      new THREE.Vector3(-148, 14, -24),
      new THREE.Vector3(-188, 6, -152),
      new THREE.Vector3(-92, 2, -135),
    ];
  }
  // 07: Pine Hollow · Reverse Fog — Opposite direction, opposite ramps & arrows
  if (planetId === 'mist_timberline') {
    return reverseLoop(getControlPoints('pine_hollow'));
  }
  // 08: Saguaro Dunes — Wide High-Speed Desert Tri-Oval Speedway
  if (planetId === 'saguaro_dunes') {
    return [
      new THREE.Vector3(0, 4, -230),
      new THREE.Vector3(165, 16, -170),
      new THREE.Vector3(275, 26, -35),
      new THREE.Vector3(248, 14, 118),
      new THREE.Vector3(125, 2, 165),
      new THREE.Vector3(-15, -4, 120),
      new THREE.Vector3(-145, 6, 168),
      new THREE.Vector3(-268, 22, 92),
      new THREE.Vector3(-255, 28, -58),
      new THREE.Vector3(-145, 12, -175),
    ];
  }
  // 09: Saguaro Dunes · Reverse Storm — Opposite direction sandstorm
  if (planetId === 'red_dust_storm') {
    return reverseLoop(getControlPoints('saguaro_dunes'));
  }
  // 10: Alpine Pines — Diagonal Mountain Serpentine with 50m vertical drop
  if (planetId === 'frost_pines') {
    return [
      new THREE.Vector3(-190, 42, -195),
      new THREE.Vector3(-65, 36, -210),
      new THREE.Vector3(78, 28, -145),
      new THREE.Vector3(215, 22, -188),
      new THREE.Vector3(245, 12, -45),
      new THREE.Vector3(135, 6, 42),
      new THREE.Vector3(208, -2, 168),
      new THREE.Vector3(68, -8, 215),
      new THREE.Vector3(-82, 4, 172),
      new THREE.Vector3(-228, 16, 185),
      new THREE.Vector3(-245, 26, 38),
      new THREE.Vector3(-148, 34, -68),
    ];
  }
  // 11: Metro Skyline — Crisp 90° Downtown Skyscraper Avenue Grid
  if (planetId === 'neon_metropolis') {
    return [
      new THREE.Vector3(-160, 4, -185),
      new THREE.Vector3(0, 4, -185),
      new THREE.Vector3(165, 4, -185),
      new THREE.Vector3(185, 8, -165),
      new THREE.Vector3(185, 12, -55),
      new THREE.Vector3(185, 18, 55),
      new THREE.Vector3(165, 22, 155),
      new THREE.Vector3(65, 22, 165),
      new THREE.Vector3(55, 8, 95),
      new THREE.Vector3(-55, 8, 95),
      new THREE.Vector3(-65, 18, 165),
      new THREE.Vector3(-165, 18, 165),
      new THREE.Vector3(-185, 10, 145),
      new THREE.Vector3(-185, 6, 0),
      new THREE.Vector3(-185, 4, -165),
    ];
  }
  // 12: Metro Skyline · Reverse Fog — Opposite night smog run through skyscraper grid
  if (planetId === 'fog_downtown') {
    return reverseLoop(getControlPoints('neon_metropolis'));
  }
  // 13: Cryo Spire · Reverse Night — Opposite glacier run under aurora fog
  if (planetId === 'midnight_glacier') {
    return reverseLoop(getControlPoints('cryo_spire'));
  }
  // 14: Basalt Cliffs · Reverse Night — Opposite moonlit hourglass ridge
  if (planetId === 'black_ridge_night') {
    return reverseLoop(getControlPoints('canyon_monolith'));
  }
  // 15: Apex Citadel · BOSS — Grand 5-Wing Star/Crown Championship Arena
  if (planetId === 'terra_apex_boss') {
    return [
      new THREE.Vector3(0, 12, -265),
      new THREE.Vector3(112, 24, -168),
      new THREE.Vector3(248, 36, -155),
      new THREE.Vector3(182, 22, -28),
      new THREE.Vector3(268, 16, 118),
      new THREE.Vector3(125, 2, 138),
      new THREE.Vector3(78, -6, 252),
      new THREE.Vector3(-78, 8, 252),
      new THREE.Vector3(-125, 24, 138),
      new THREE.Vector3(-268, 38, 118),
      new THREE.Vector3(-182, 22, -28),
      new THREE.Vector3(-248, 30, -155),
      new THREE.Vector3(-112, 16, -168),
    ];
  }
  // Glacius-VII Stage 01: Aegir Ice Canyon — sweeping 2.2× multi-elevation glacial rift gorge
  if (planetId === 'aegir_ice_canyon') {
    return [
      new THREE.Vector3(0, 14, -445),
      new THREE.Vector3(240, 26, -415),
      new THREE.Vector3(465, 44, -255),
      new THREE.Vector3(525, 22, -10),
      new THREE.Vector3(430, -8, 225),
      new THREE.Vector3(235, -16, 385),
      new THREE.Vector3(15, 6, 265),
      new THREE.Vector3(-195, 28, 395),
      new THREE.Vector3(-425, 48, 285),
      new THREE.Vector3(-520, 20, 55),
      new THREE.Vector3(-455, -6, -195),
      new THREE.Vector3(-255, 8, -385),
    ];
  }

  // obsidian_core
  return [
    new THREE.Vector3(0, 6, -180),
    new THREE.Vector3(174, 16, -162),
    new THREE.Vector3(234, 34, -44),
    new THREE.Vector3(178, 40, 84),
    new THREE.Vector3(76, 22, 102),
    new THREE.Vector3(34, -8, 186),
    new THREE.Vector3(-94, 4, 184),
    new THREE.Vector3(-184, 24, 108),
    new THREE.Vector3(-232, 36, -16),
    new THREE.Vector3(-154, 20, -82),
    new THREE.Vector3(-192, 10, -158),
  ];
}

function getFeatureLayout(planetId: PlanetId): PlanetTrackFeatureLayout {
  if (planetId === 'chem_vi') {
    return {
      ramps: [
        { t: 0.14, lat: 0 },
        { t: 0.37, lat: 0 },
        { t: 0.58, lat: 0 },
        { t: 0.77, lat: 0 },
      ],
      boosts: [
        { t: 0.07, lat: -4.2 },
        { t: 0.25, lat: 4.0 },
        { t: 0.48, lat: -4.2 },
        { t: 0.67, lat: 4.2 },
        { t: 0.91, lat: -3.8 },
      ],
      repulsors: [
        { t: 0.31, lat: 4.6 },
        { t: 0.72, lat: -4.6 },
      ],
      oils: [
        { t: 0.2, lat: 3.8 },
        { t: 0.52, lat: 0 },
        { t: 0.83, lat: -4.0 },
      ],
      pickups: [
        { t: 0.11, lat: 4.4, kind: 'ammo' },
        { t: 0.17, lat: -3.8, kind: 'nitro' },
        { t: 0.22, lat: -4.4, kind: 'cash' },
        { t: 0.34, lat: 0, kind: 'repair' },
        { t: 0.45, lat: 4.2, kind: 'ammo' },
        { t: 0.54, lat: 3.6, kind: 'nitro' },
        { t: 0.61, lat: -4.2, kind: 'cash' },
        { t: 0.74, lat: 0, kind: 'repair' },
        { t: 0.86, lat: 4.0, kind: 'ammo' },
        { t: 0.94, lat: -4.0, kind: 'nitro' },
      ],
      barrels: [
        { t: 0.13, lat: 7.4 },
        { t: 0.27, lat: -6.2 },
        { t: 0.39, lat: 7.2 },
        { t: 0.55, lat: -7.4 },
        { t: 0.69, lat: 7.2 },
        { t: 0.82, lat: -6.2 },
        { t: 0.92, lat: 7.4 },
      ],
      timedHazards: [
        { t: 0.29, lat: -1.8, offset: 0.0 },
        { t: 0.64, lat: 2.2, offset: 2.1 },
        { t: 0.88, lat: -2.0, offset: 4.2 },
      ],
      arches: [0.23, 0.53, 0.77],
    };
  }

  if (planetId === 'drakonis') {
    return {
      ramps: [
        { t: 0.12, lat: 0 },
        { t: 0.29, lat: 0 },
        { t: 0.48, lat: 0 },
        { t: 0.67, lat: 0 },
        { t: 0.87, lat: 0 },
      ],
      boosts: [
        { t: 0.05, lat: 4.2 },
        { t: 0.19, lat: -4.2 },
        { t: 0.39, lat: 3.4 },
        { t: 0.58, lat: -8.6 },
        { t: 0.76, lat: 4.2 },
        { t: 0.93, lat: -4.0 },
      ],
      repulsors: [
        { t: 0.34, lat: -3.4 },
        { t: 0.63, lat: 4.5 },
        { t: 0.8, lat: -4.0 },
      ],
      oils: [
        { t: 0.16, lat: 4.2 },
        { t: 0.4, lat: -3.4 },
        { t: 0.74, lat: 0 },
      ],
      pickups: [
        { t: 0.09, lat: -4.4, kind: 'ammo' },
        { t: 0.15, lat: 3.6, kind: 'nitro' },
        { t: 0.24, lat: 4.4, kind: 'cash' },
        { t: 0.36, lat: 0, kind: 'repair' },
        { t: 0.52, lat: -3.2, kind: 'ammo' },
        { t: 0.61, lat: 4.2, kind: 'nitro' },
        { t: 0.65, lat: 4.2, kind: 'cash' },
        { t: 0.79, lat: 0, kind: 'repair' },
        { t: 0.89, lat: 4.0, kind: 'ammo' },
        { t: 0.95, lat: -4.0, kind: 'nitro' },
      ],
      barrels: [
        { t: 0.11, lat: -7.2 },
        { t: 0.245, lat: 7.4 },
        { t: 0.38, lat: -6.0 },
        { t: 0.55, lat: 7.2 },
        { t: 0.68, lat: -7.4 },
        { t: 0.86, lat: 7.2 },
        { t: 0.91, lat: -7.2 },
      ],
      timedHazards: [
        { t: 0.26, lat: 2.0, offset: 0.5 },
        { t: 0.54, lat: -2.2, offset: 2.6 },
        { t: 0.75, lat: 1.8, offset: 4.5 },
      ],
      arches: [0.18, 0.47, 0.76],
    };
  }

  if (planetId === 'luna_crater') {
    return {
      ramps: [
        { t: 0.1, lat: 0 },
        { t: 0.27, lat: 0 },
        { t: 0.45, lat: 0 },
        { t: 0.65, lat: 0 },
        { t: 0.85, lat: 0 },
      ],
      boosts: [
        { t: 0.05, lat: -4.0 },
        { t: 0.19, lat: 4.0 },
        { t: 0.38, lat: -4.0 },
        { t: 0.57, lat: 4.2 },
        { t: 0.76, lat: -4.0 },
        { t: 0.93, lat: 3.8 },
      ],
      repulsors: [
        { t: 0.31, lat: 4.2 },
        { t: 0.7, lat: -4.2 },
      ],
      oils: [
        { t: 0.21, lat: -3.6 },
        { t: 0.52, lat: 0 },
        { t: 0.81, lat: 3.8 },
      ],
      pickups: [
        { t: 0.08, lat: 4.2, kind: 'ammo' },
        { t: 0.14, lat: -3.6, kind: 'nitro' },
        { t: 0.23, lat: 4.0, kind: 'cash' },
        { t: 0.33, lat: 0, kind: 'repair' },
        { t: 0.49, lat: 4.2, kind: 'ammo' },
        { t: 0.59, lat: -3.6, kind: 'nitro' },
        { t: 0.67, lat: -4.0, kind: 'cash' },
        { t: 0.74, lat: 0, kind: 'repair' },
        { t: 0.88, lat: 4.0, kind: 'ammo' },
        { t: 0.95, lat: -3.8, kind: 'nitro' },
      ],
      barrels: [
        { t: 0.12, lat: 7.0 },
        { t: 0.29, lat: -6.2 },
        { t: 0.42, lat: 7.0 },
        { t: 0.56, lat: -7.0 },
        { t: 0.68, lat: 7.0 },
        { t: 0.83, lat: -6.4 },
        { t: 0.92, lat: 7.0 },
      ],
      timedHazards: [
        { t: 0.24, lat: -2.0, offset: 0.2 },
        { t: 0.54, lat: 2.0, offset: 2.4 },
        { t: 0.78, lat: -1.8, offset: 4.4 },
      ],
      arches: [0.16, 0.48, 0.77],
    };
  }

  if (planetId === 'rust_gorge') {
    return {
      ramps: [
        { t: 0.11, lat: 0 },
        { t: 0.29, lat: 0 },
        { t: 0.58, lat: 0 },
        { t: 0.74, lat: 0 },
        { t: 0.9, lat: 0 },
      ],
      boosts: [
        { t: 0.06, lat: -4.2 },
        { t: 0.21, lat: 3.6 },
        { t: 0.43, lat: -4.2 },
        { t: 0.66, lat: 4.2 },
        { t: 0.85, lat: -3.6 },
        { t: 0.94, lat: 4.0 },
      ],
      repulsors: [
        { t: 0.27, lat: -3.6 },
        { t: 0.63, lat: 4.5 },
        { t: 0.83, lat: -3.6 },
      ],
      oils: [
        { t: 0.18, lat: 3.6 },
        { t: 0.53, lat: 0 },
        { t: 0.72, lat: -3.8 },
      ],
      pickups: [
        { t: 0.09, lat: 4.4, kind: 'ammo' },
        { t: 0.14, lat: -3.4, kind: 'nitro' },
        { t: 0.24, lat: -3.4, kind: 'cash' },
        { t: 0.36, lat: 0, kind: 'repair' },
        { t: 0.45, lat: 4.2, kind: 'ammo' },
        { t: 0.55, lat: 3.6, kind: 'nitro' },
        { t: 0.61, lat: -4.2, kind: 'cash' },
        { t: 0.7, lat: 0, kind: 'repair' },
        { t: 0.87, lat: 3.6, kind: 'ammo' },
        { t: 0.95, lat: -4.0, kind: 'nitro' },
      ],
      barrels: [
        { t: 0.13, lat: 6.4 },
        { t: 0.26, lat: -6.0 },
        { t: 0.37, lat: 7.4 },
        { t: 0.54, lat: -7.2 },
        { t: 0.69, lat: 7.2 },
        { t: 0.81, lat: -6.0 },
        { t: 0.92, lat: 7.4 },
      ],
      timedHazards: [
        { t: 0.23, lat: -1.8, offset: 0.0 },
        { t: 0.51, lat: 2.2, offset: 1.9 },
        { t: 0.68, lat: -2.0, offset: 3.6 },
        { t: 0.88, lat: 1.8, offset: 5.1 },
      ],
      arches: [0.22, 0.52, 0.76],
    };
  }

  if (planetId === 'cryo_spire') {
    return {
      ramps: [
        { t: 0.12, lat: 0 },
        { t: 0.29, lat: 0 },
        { t: 0.48, lat: 0 },
        { t: 0.67, lat: 0 },
        { t: 0.87, lat: 0 },
      ],
      boosts: [
        { t: 0.05, lat: 4.2 },
        { t: 0.17, lat: -4.2 },
        { t: 0.38, lat: 3.4 },
        { t: 0.61, lat: -6.4 },
        { t: 0.76, lat: 4.2 },
        { t: 0.93, lat: -4.0 },
      ],
      repulsors: [
        { t: 0.34, lat: -3.4 },
        { t: 0.64, lat: 4.5 },
        { t: 0.79, lat: -4.0 },
      ],
      oils: [
        { t: 0.15, lat: 4.2 },
        { t: 0.39, lat: -3.4 },
        { t: 0.75, lat: 0 },
      ],
      pickups: [
        { t: 0.09, lat: -4.4, kind: 'ammo' },
        { t: 0.14, lat: 3.6, kind: 'nitro' },
        { t: 0.25, lat: 4.2, kind: 'cash' },
        { t: 0.36, lat: 0, kind: 'repair' },
        { t: 0.52, lat: -3.2, kind: 'ammo' },
        { t: 0.6, lat: 4.2, kind: 'nitro' },
        { t: 0.66, lat: 4.2, kind: 'cash' },
        { t: 0.78, lat: 0, kind: 'repair' },
        { t: 0.89, lat: 4.0, kind: 'ammo' },
        { t: 0.95, lat: -4.0, kind: 'nitro' },
      ],
      barrels: [
        { t: 0.11, lat: -7.2 },
        { t: 0.24, lat: 7.2 },
        { t: 0.37, lat: -6.0 },
        { t: 0.54, lat: 7.2 },
        { t: 0.68, lat: -7.4 },
        { t: 0.86, lat: 7.2 },
        { t: 0.91, lat: -7.2 },
      ],
      timedHazards: [
        { t: 0.26, lat: 2.0, offset: 0.5 },
        { t: 0.53, lat: -2.2, offset: 2.6 },
        { t: 0.75, lat: 1.8, offset: 4.5 },
      ],
      arches: [0.18, 0.47, 0.76],
    };
  }

  const reverseLayout = (base: PlanetTrackFeatureLayout): PlanetTrackFeatureLayout => {
    const revT = (t: number) => (1 - t + 1) % 1;
    return {
      ramps: base.ramps.map((r) => ({ t: revT(r.t), lat: -r.lat })),
      boosts: base.boosts.map((b) => ({ t: revT(b.t), lat: -b.lat })),
      repulsors: base.repulsors.map((r) => ({ t: revT(r.t), lat: -r.lat })),
      oils: base.oils.map((o) => ({ t: revT(o.t), lat: -o.lat })),
      pickups: base.pickups.map((p) => ({ t: revT(p.t), lat: -p.lat, kind: p.kind })),
      barrels: base.barrels.map((b) => ({ t: revT(b.t), lat: -b.lat })),
      timedHazards: base.timedHazards.map((h) => ({ t: revT(h.t), lat: -h.lat, offset: h.offset })),
      arches: base.arches.map((t) => revT(t)),
    };
  };

  if (planetId === 'canyon_monolith') {
    return {
      ramps: [
        { t: 0.16, lat: 0 },
        { t: 0.42, lat: 0 },
        { t: 0.63, lat: 0 },
        { t: 0.86, lat: 0 },
      ],
      boosts: [
        { t: 0.06, lat: 3.8 },
        { t: 0.28, lat: -3.6 },
        { t: 0.51, lat: 4.0 },
        { t: 0.74, lat: -3.8 },
        { t: 0.93, lat: 3.6 },
      ],
      repulsors: [
        { t: 0.24, lat: 4.2 },
        { t: 0.68, lat: -4.2 },
      ],
      oils: [
        { t: 0.35, lat: -3.2 },
        { t: 0.56, lat: 3.6 },
        { t: 0.81, lat: 0 },
      ],
      pickups: [
        { t: 0.09, lat: -4.0, kind: 'ammo' },
        { t: 0.19, lat: 3.4, kind: 'nitro' },
        { t: 0.32, lat: 4.0, kind: 'cash' },
        { t: 0.47, lat: 0, kind: 'repair' },
        { t: 0.59, lat: -4.0, kind: 'ammo' },
        { t: 0.71, lat: 3.6, kind: 'nitro' },
        { t: 0.79, lat: 4.0, kind: 'cash' },
        { t: 0.9, lat: 0, kind: 'repair' },
      ],
      barrels: [
        { t: 0.14, lat: 6.8 },
        { t: 0.36, lat: -6.2 },
        { t: 0.53, lat: 6.8 },
        { t: 0.76, lat: -6.8 },
      ],
      timedHazards: [
        { t: 0.29, lat: 1.6, offset: 0.3 },
        { t: 0.66, lat: -1.8, offset: 2.2 },
      ],
      arches: [0.22, 0.52, 0.82],
    };
  }

  if (planetId === 'pine_hollow') {
    return {
      ramps: [
        { t: 0.18, lat: 0 },
        { t: 0.46, lat: 0 },
        { t: 0.73, lat: 0 },
      ],
      boosts: [
        { t: 0.08, lat: -4.0 },
        { t: 0.31, lat: 3.8 },
        { t: 0.58, lat: -3.8 },
        { t: 0.84, lat: 4.0 },
      ],
      repulsors: [
        { t: 0.26, lat: -3.8 },
        { t: 0.64, lat: 3.8 },
      ],
      oils: [
        { t: 0.14, lat: 3.4 },
        { t: 0.42, lat: -3.4 },
        { t: 0.79, lat: 3.2 },
      ],
      pickups: [
        { t: 0.11, lat: 4.0, kind: 'ammo' },
        { t: 0.23, lat: -3.6, kind: 'nitro' },
        { t: 0.38, lat: 0, kind: 'repair' },
        { t: 0.52, lat: 4.0, kind: 'cash' },
        { t: 0.69, lat: -3.6, kind: 'ammo' },
        { t: 0.88, lat: 0, kind: 'nitro' },
      ],
      barrels: [
        { t: 0.16, lat: -6.4 },
        { t: 0.39, lat: 6.4 },
        { t: 0.62, lat: -6.4 },
        { t: 0.86, lat: 6.4 },
      ],
      timedHazards: [
        { t: 0.34, lat: 0, offset: 0.8 },
        { t: 0.76, lat: 0, offset: 3.1 },
      ],
      arches: [0.27, 0.56, 0.85],
    };
  }

  if (planetId === 'saguaro_dunes') {
    return {
      ramps: [
        { t: 0.12, lat: 0 },
        { t: 0.35, lat: 0 },
        { t: 0.57, lat: 0 },
        { t: 0.79, lat: 0 },
      ],
      boosts: [
        { t: 0.04, lat: 4.6 },
        { t: 0.22, lat: -4.6 },
        { t: 0.44, lat: 4.4 },
        { t: 0.66, lat: -4.6 },
        { t: 0.88, lat: 4.2 },
      ],
      repulsors: [
        { t: 0.29, lat: 4.4 },
        { t: 0.71, lat: -4.4 },
      ],
      oils: [
        { t: 0.18, lat: -3.8 },
        { t: 0.49, lat: 3.8 },
        { t: 0.83, lat: 0 },
      ],
      pickups: [
        { t: 0.07, lat: -4.2, kind: 'nitro' },
        { t: 0.16, lat: 4.2, kind: 'ammo' },
        { t: 0.31, lat: 0, kind: 'repair' },
        { t: 0.46, lat: -4.4, kind: 'cash' },
        { t: 0.61, lat: 4.2, kind: 'nitro' },
        { t: 0.75, lat: 0, kind: 'repair' },
        { t: 0.91, lat: -4.0, kind: 'ammo' },
      ],
      barrels: [
        { t: 0.13, lat: 7.4 },
        { t: 0.4, lat: -7.4 },
        { t: 0.69, lat: 7.4 },
        { t: 0.92, lat: -7.0 },
      ],
      timedHazards: [
        { t: 0.25, lat: -2.0, offset: 0.4 },
        { t: 0.54, lat: 2.0, offset: 2.3 },
        { t: 0.81, lat: -1.8, offset: 4.1 },
      ],
      arches: [0.24, 0.53, 0.82],
    };
  }

  if (planetId === 'frost_pines') {
    return {
      ramps: [
        { t: 0.14, lat: 0 },
        { t: 0.38, lat: 0 },
        { t: 0.61, lat: 0 },
        { t: 0.84, lat: 0 },
      ],
      boosts: [
        { t: 0.06, lat: -4.0 },
        { t: 0.26, lat: 4.0 },
        { t: 0.49, lat: -4.0 },
        { t: 0.72, lat: 4.0 },
        { t: 0.92, lat: -3.8 },
      ],
      repulsors: [
        { t: 0.21, lat: -3.8 },
        { t: 0.55, lat: 4.0 },
        { t: 0.79, lat: -3.8 },
      ],
      oils: [
        { t: 0.33, lat: 3.4 },
        { t: 0.67, lat: -3.4 },
      ],
      pickups: [
        { t: 0.09, lat: 4.0, kind: 'ammo' },
        { t: 0.19, lat: -3.6, kind: 'nitro' },
        { t: 0.44, lat: 0, kind: 'repair' },
        { t: 0.58, lat: 4.0, kind: 'cash' },
        { t: 0.76, lat: -3.6, kind: 'ammo' },
        { t: 0.89, lat: 0, kind: 'repair' },
      ],
      barrels: [
        { t: 0.17, lat: -6.8 },
        { t: 0.42, lat: 6.8 },
        { t: 0.69, lat: -6.8 },
        { t: 0.88, lat: 6.8 },
      ],
      timedHazards: [
        { t: 0.29, lat: 1.8, offset: 0.6 },
        { t: 0.64, lat: -1.8, offset: 2.8 },
        { t: 0.86, lat: 1.6, offset: 4.4 },
      ],
      arches: [0.18, 0.48, 0.78],
    };
  }

  if (planetId === 'neon_metropolis') {
    return {
      ramps: [
        { t: 0.09, lat: 0 },
        { t: 0.33, lat: 0 },
        { t: 0.59, lat: 0 },
        { t: 0.83, lat: 0 },
      ],
      boosts: [
        { t: 0.04, lat: 4.2 },
        { t: 0.18, lat: -4.2 },
        { t: 0.41, lat: 4.2 },
        { t: 0.68, lat: -4.2 },
        { t: 0.91, lat: 4.0 },
      ],
      repulsors: [
        { t: 0.25, lat: 4.2 },
        { t: 0.52, lat: -4.2 },
        { t: 0.77, lat: 4.2 },
      ],
      oils: [
        { t: 0.14, lat: -3.6 },
        { t: 0.47, lat: 3.6 },
        { t: 0.74, lat: 0 },
      ],
      pickups: [
        { t: 0.06, lat: -4.0, kind: 'nitro' },
        { t: 0.13, lat: 4.2, kind: 'ammo' },
        { t: 0.28, lat: 0, kind: 'repair' },
        { t: 0.45, lat: -4.0, kind: 'cash' },
        { t: 0.64, lat: 4.0, kind: 'nitro' },
        { t: 0.79, lat: 0, kind: 'repair' },
        { t: 0.93, lat: -4.0, kind: 'ammo' },
      ],
      barrels: [
        { t: 0.11, lat: 7.2 },
        { t: 0.37, lat: -7.0 },
        { t: 0.62, lat: 7.2 },
        { t: 0.87, lat: -7.0 },
      ],
      timedHazards: [
        { t: 0.22, lat: 2.0, offset: 0.2 },
        { t: 0.56, lat: -2.0, offset: 2.0 },
        { t: 0.85, lat: 1.8, offset: 3.8 },
      ],
      arches: [0.16, 0.44, 0.72, 0.92],
    };
  }

  if (planetId === 'terra_apex_boss') {
    return {
      ramps: [
        { t: 0.1, lat: 0 },
        { t: 0.28, lat: 0 },
        { t: 0.48, lat: 0 },
        { t: 0.68, lat: 0 },
        { t: 0.88, lat: 0 },
      ],
      boosts: [
        { t: 0.05, lat: -4.4 },
        { t: 0.19, lat: 4.4 },
        { t: 0.38, lat: -4.4 },
        { t: 0.58, lat: 4.4 },
        { t: 0.78, lat: -4.4 },
        { t: 0.94, lat: 4.2 },
      ],
      repulsors: [
        { t: 0.23, lat: -4.4 },
        { t: 0.53, lat: 4.4 },
        { t: 0.83, lat: -4.4 },
      ],
      oils: [
        { t: 0.15, lat: 3.6 },
        { t: 0.42, lat: -3.6 },
        { t: 0.73, lat: 3.6 },
      ],
      pickups: [
        { t: 0.07, lat: 4.2, kind: 'ammo' },
        { t: 0.14, lat: -4.0, kind: 'nitro' },
        { t: 0.33, lat: 0, kind: 'repair' },
        { t: 0.46, lat: 4.2, kind: 'ammo' },
        { t: 0.63, lat: -4.0, kind: 'nitro' },
        { t: 0.75, lat: 0, kind: 'repair' },
        { t: 0.91, lat: 4.2, kind: 'ammo' },
      ],
      barrels: [
        { t: 0.12, lat: 7.4 },
        { t: 0.31, lat: -7.4 },
        { t: 0.51, lat: 7.4 },
        { t: 0.71, lat: -7.4 },
        { t: 0.89, lat: 7.4 },
      ],
      timedHazards: [
        { t: 0.21, lat: 2.0, offset: 0.0 },
        { t: 0.44, lat: -2.0, offset: 1.5 },
        { t: 0.66, lat: 2.0, offset: 3.0 },
        { t: 0.86, lat: -2.0, offset: 4.5 },
      ],
      arches: [0.16, 0.36, 0.56, 0.76, 0.92],
    };
  }

  // Reversed tracks mirror their base track features exactly!
  if (planetId === 'mist_timberline') return reverseLayout(getFeatureLayout('pine_hollow'));
  if (planetId === 'red_dust_storm') return reverseLayout(getFeatureLayout('saguaro_dunes'));
  if (planetId === 'fog_downtown') return reverseLayout(getFeatureLayout('neon_metropolis'));
  if (planetId === 'midnight_glacier') return reverseLayout(getFeatureLayout('cryo_spire'));
  if (planetId === 'black_ridge_night') return reverseLayout(getFeatureLayout('canyon_monolith'));

  // Double-length Luna-IX feature layouts (more ramps, boosts, pickups & arches for 2× circuits!)
  const makeLunarLayout = (seed: number, isBoss = false): PlanetTrackFeatureLayout => {
    const s = (v: number) => (((v + seed * 0.037) % 0.94) + 0.03);
    return {
      ramps: [
        { t: s(0.08), lat: 0 },
        { t: s(0.2), lat: 0 },
        { t: s(0.34), lat: 0 },
        { t: s(0.49), lat: 0 },
        { t: s(0.63), lat: 0 },
        { t: s(0.77), lat: 0 },
        { t: s(0.9), lat: 0 },
      ],
      boosts: [
        { t: s(0.04), lat: -4.2 },
        { t: s(0.14), lat: 4.2 },
        { t: s(0.26), lat: -3.8 },
        { t: s(0.39), lat: 4.2 },
        { t: s(0.54), lat: -4.2 },
        { t: s(0.68), lat: 4.0 },
        { t: s(0.81), lat: -3.8 },
        { t: s(0.94), lat: 4.2 },
      ],
      repulsors: isBoss
        ? [
            { t: s(0.28), lat: 4.2 },
            { t: s(0.57), lat: -4.4 },
            { t: s(0.84), lat: 4.2 },
          ]
        : [
            { t: s(0.31), lat: 4.4 },
            { t: s(0.66), lat: -4.2 },
          ],
      oils: [
        { t: s(0.17), lat: -3.8 },
        { t: s(0.43), lat: 0 },
        { t: s(0.72), lat: 3.8 },
        { t: s(0.88), lat: -3.6 },
      ],
      pickups: [
        { t: s(0.06), lat: 4.2, kind: 'ammo' },
        { t: s(0.12), lat: -3.8, kind: 'nitro' },
        { t: s(0.22), lat: 4.0, kind: 'cash' },
        { t: s(0.3), lat: 0, kind: 'repair' },
        { t: s(0.41), lat: -4.2, kind: 'ammo' },
        { t: s(0.52), lat: 3.8, kind: 'nitro' },
        { t: s(0.61), lat: -4.0, kind: 'cash' },
        { t: s(0.71), lat: 0, kind: 'repair' },
        { t: s(0.8), lat: 4.2, kind: 'ammo' },
        { t: s(0.89), lat: -3.8, kind: 'nitro' },
        { t: s(0.95), lat: 4.0, kind: 'cash' },
      ],
      barrels: [
        { t: s(0.11), lat: 7.4 },
        { t: s(0.24), lat: -7.0 },
        { t: s(0.38), lat: 7.2 },
        { t: s(0.51), lat: -7.4 },
        { t: s(0.65), lat: 7.2 },
        { t: s(0.79), lat: -7.0 },
        { t: s(0.92), lat: 7.4 },
      ],
      timedHazards: [
        { t: s(0.19), lat: -2.0, offset: 0.2 },
        { t: s(0.46), lat: 2.2, offset: 2.0 },
        { t: s(0.74), lat: -2.0, offset: 3.8 },
        { t: s(0.86), lat: 2.0, offset: 5.2 },
      ],
      arches: [0.12, 0.28, 0.44, 0.6, 0.76, 0.9],
    };
  };

  if (planetId === 'mare_tranquil') return makeLunarLayout(1);
  if (planetId === 'helios_ring') return makeLunarLayout(2);
  if (planetId === 'he3_refinery') return makeLunarLayout(3);
  if (planetId === 'shackleton_ice') return makeLunarLayout(4);
  if (planetId === 'tycho_basalt') return makeLunarLayout(5);
  if (planetId === 'deep_relay') return makeLunarLayout(6);
  if (planetId === 'apollo_dock') return makeLunarLayout(7);
  if (planetId === 'kepler_domes') return makeLunarLayout(8);
  if (planetId === 'selene_spire') return makeLunarLayout(9);
  if (planetId === 'gantry_orbit') return makeLunarLayout(10);
  if (planetId === 'luna_citadel_boss') return makeLunarLayout(11, true);
  if (planetId === 'mare_tranquil_rev') return reverseLayout(getFeatureLayout('mare_tranquil'));
  if (planetId === 'cryo_rift') return reverseLayout(getFeatureLayout('shackleton_ice'));
  if (planetId === 'helios_ring_rev') return reverseLayout(getFeatureLayout('helios_ring'));
  if (planetId === 'he3_refinery_rev') return reverseLayout(getFeatureLayout('he3_refinery'));
  if (planetId === 'tycho_basalt_rev') return reverseLayout(getFeatureLayout('tycho_basalt'));
  if (planetId === 'kepler_domes_rev') return reverseLayout(getFeatureLayout('kepler_domes'));
  if (planetId === 'deep_relay_rev') return reverseLayout(getFeatureLayout('deep_relay'));

  // Ares IV — clean spaced feature layouts (strictly clear of disjoint branch & gap mouths)
  const makeMarsLayout = (seed: number, isBoss = false): PlanetTrackFeatureLayout => {
    const shift = (seed * 0.008) % 0.025;
    const s = (t: number) => (t + shift) % 1;
    return {
      ramps: [
        { t: s(0.055), lat: 0 },
        { t: s(0.23), lat: 0 },
        { t: s(0.375), lat: 0 },
        { t: s(0.49), lat: 0 },
        { t: s(0.62), lat: 0 },
        { t: s(0.84), lat: 0 },
      ],
      boosts: [
        { t: s(0.03), lat: -4.2 },
        { t: s(0.175), lat: 4.0 },
        { t: s(0.355), lat: -4.2 },
        { t: s(0.465), lat: 4.2 },
        { t: s(0.61), lat: -4.0 },
        { t: s(0.715), lat: 4.2 },
        { t: s(0.855), lat: -3.8 },
        { t: s(0.945), lat: 3.8 },
      ],
      repulsors: isBoss
        ? [
            { t: s(0.255), lat: -4.4 },
            { t: s(0.69), lat: 4.4 },
          ]
        : [
            { t: s(0.255), lat: -4.2 },
            { t: s(0.505), lat: 4.2 },
            { t: s(0.72), lat: -4.0 },
          ],
      oils: [
        { t: s(0.185), lat: -3.8 },
        { t: s(0.475), lat: 0 },
        { t: s(0.705), lat: 3.8 },
        { t: s(0.915), lat: -3.6 },
      ],
      pickups: [
        { t: s(0.045), lat: 4.2, kind: 'ammo' },
        { t: s(0.165), lat: -3.8, kind: 'nitro' },
        { t: s(0.245), lat: 4.0, kind: 'cash' },
        { t: s(0.365), lat: 0, kind: 'repair' },
        { t: s(0.455), lat: -4.2, kind: 'ammo' },
        { t: s(0.51), lat: 3.8, kind: 'nitro' },
        { t: s(0.635), lat: -4.0, kind: 'cash' },
        { t: s(0.725), lat: 0, kind: 'repair' },
        { t: s(0.83), lat: 4.2, kind: 'ammo' },
        { t: s(0.925), lat: -3.8, kind: 'nitro' },
        { t: s(0.96), lat: 4.0, kind: 'cash' },
      ],
      barrels: [
        { t: s(0.07), lat: 7.4 },
        { t: s(0.225), lat: -7.2 },
        { t: s(0.385), lat: 7.2 },
        { t: s(0.48), lat: -7.4 },
        { t: s(0.64), lat: 7.2 },
        { t: s(0.825), lat: -7.0 },
        { t: s(0.935), lat: 7.4 },
      ],
      timedHazards: [
        { t: s(0.18), lat: -2.0, offset: 0.2 },
        { t: s(0.485), lat: 2.2, offset: 2.0 },
        { t: s(0.695), lat: -2.0, offset: 3.8 },
        { t: s(0.93), lat: 2.0, offset: 5.2 },
      ],
      arches: [0.06, 0.23, 0.4, 0.56, 0.72, 0.89],
    };
  };

  if (planetId === 'aegir_ice_canyon') return makeMarsLayout(2);
  if (planetId === 'new_mojave') return makeMarsLayout(1);
  if (planetId === 'olympus_domes') return makeMarsLayout(2);
  if (planetId === 'marineris_rift') return makeMarsLayout(3);
  if (planetId === 'iron_foundry') return makeMarsLayout(4);
  if (planetId === 'elevator_ring') return makeMarsLayout(5);
  if (planetId === 'obsidian_core') return makeMarsLayout(6);
  if (planetId === 'phobos_plains') return makeMarsLayout(7);
  if (planetId === 'tharsis_frost') return makeMarsLayout(8);
  if (planetId === 'emerald_corridor') return makeMarsLayout(9);
  if (planetId === 'caldera_foundry') return makeMarsLayout(10);
  if (planetId === 'ares_olympus_boss') return makeMarsLayout(11, true);
  if (planetId === 'olympus_domes_rev') return reverseLayout(getFeatureLayout('olympus_domes'));
  if (planetId === 'marineris_rift_rev') return reverseLayout(getFeatureLayout('marineris_rift'));
  if (planetId === 'iron_foundry_rev') return reverseLayout(getFeatureLayout('iron_foundry'));
  if (planetId === 'phobos_plains_rev') return reverseLayout(getFeatureLayout('phobos_plains'));
  if (planetId === 'tharsis_frost_rev') return reverseLayout(getFeatureLayout('tharsis_frost'));

  // Kronos-V Batch 2 (Stages 16–33) — 8 distinct high-difficulty archetypes with escalating variability
  const kronosB2Order: PlanetId[] = [
    'kronos_aurora_belt',
    'kronos_monolith_spire',
    'kronos_ion_maelstrom',
    'kronos_chrono_rail',
    'kronos_dreadnought_yard',
    'kronos_obsidian_prism',
    'kronos_vortex_stators',
    'kronos_eclipse_gate',
    'kronos_celestial_arch',
    'kronos_cryo_comet',
    'kronos_lightning_anvil',
    'kronos_solar_slingshot',
    'kronos_leviathan_dock',
    'kronos_starlight_vein',
    'kronos_magma_turbine',
    'kronos_nexus_abyss',
    'kronos_imperial_crown',
    'kronos_omega_sovereign',
  ];
  const kb2Idx = kronosB2Order.indexOf(planetId);
  if (kb2Idx >= 0) {
    const isFinalBoss = planetId === 'kronos_omega_sovereign';
    const isSpeedway = planetId === 'kronos_chrono_rail' || planetId === 'kronos_solar_slingshot';
    const isGauntlet =
      planetId === 'kronos_ion_maelstrom' ||
      planetId === 'kronos_vortex_stators' ||
      planetId === 'kronos_magma_turbine' ||
      planetId === 'kronos_imperial_crown';
    const isPrismOrDock =
      planetId === 'kronos_obsidian_prism' ||
      planetId === 'kronos_starlight_vein' ||
      planetId === 'kronos_leviathan_dock' ||
      planetId === 'kronos_dreadnought_yard';
    const shift = ((kb2Idx + 1) * 0.004) % 0.016;
    const w = (t: number) => +((t + shift) % 1).toFixed(4);
    const ramps = isFinalBoss || planetId === 'kronos_lightning_anvil'
      ? [
          { t: w(0.03), lat: 0 },
          { t: w(0.16), lat: 0 },
          { t: w(0.32), lat: -2.4 },
          { t: w(0.41), lat: 2.4 },
          { t: w(0.54), lat: 0 },
          { t: w(0.69), lat: -2.2 },
          { t: w(0.76), lat: 2.2 },
          { t: w(0.91), lat: 0 },
        ]
      : isSpeedway
      ? [
          { t: w(0.14), lat: 0 },
          { t: w(0.38), lat: 0 },
          { t: w(0.63), lat: 0 },
          { t: w(0.86), lat: 0 },
        ]
      : [
          { t: w(0.035), lat: kb2Idx % 2 === 0 ? 0 : -2.6 },
          { t: w(0.19), lat: kb2Idx % 2 === 0 ? 2.8 : 0 },
          { t: w(0.375), lat: 0 },
          { t: w(0.55), lat: kb2Idx % 3 === 0 ? -2.8 : 2.6 },
          { t: w(0.72), lat: 0 },
          { t: w(0.895), lat: 0 },
        ];
    const boosts = isSpeedway || isFinalBoss
      ? [
          { t: w(0.02), lat: -4.6 },
          { t: w(0.04), lat: 4.6 },
          { t: w(0.145), lat: -4.2 },
          { t: w(0.19), lat: 4.2 },
          { t: w(0.275), lat: 0 },
          { t: w(0.365), lat: -4.4 },
          { t: w(0.42), lat: 4.4 },
          { t: w(0.52), lat: -4.2 },
          { t: w(0.59), lat: 4.2 },
          { t: w(0.68), lat: 0 },
          { t: w(0.76), lat: -4.5 },
          { t: w(0.835), lat: 4.5 },
          { t: w(0.905), lat: -4.0 },
          { t: w(0.955), lat: 4.0 },
        ]
      : [
          { t: w(0.025), lat: -4.2 },
          { t: w(0.155), lat: 4.0 },
          { t: w(0.255), lat: -3.8 },
          { t: w(0.36), lat: 4.2 },
          { t: w(0.46), lat: -4.0 },
          { t: w(0.565), lat: 3.8 },
          { t: w(0.66), lat: -4.2 },
          { t: w(0.755), lat: 4.2 },
          { t: w(0.855), lat: -3.8 },
          { t: w(0.945), lat: 3.8 },
        ];
    const repulsors = isPrismOrDock || isGauntlet
      ? [
          { t: w(0.175), lat: -4.4 },
          { t: w(0.345), lat: 4.2 },
          { t: w(0.505), lat: -4.2 },
          { t: w(0.645), lat: 4.4 },
          { t: w(0.775), lat: -4.0 },
          { t: w(0.925), lat: 4.2 },
        ]
      : [
          { t: w(0.205), lat: -4.4 },
          { t: w(0.465), lat: 4.4 },
          { t: w(0.695), lat: -4.2 },
          { t: w(0.92), lat: 4.2 },
        ];
    const oils =
      planetId === 'kronos_cryo_comet' || isPrismOrDock || isGauntlet
        ? [
            { t: w(0.165), lat: -3.6 },
            { t: w(0.265), lat: 3.6 },
            { t: w(0.39), lat: 0 },
            { t: w(0.525), lat: -3.8 },
            { t: w(0.655), lat: 3.8 },
            { t: w(0.765), lat: -3.4 },
            { t: w(0.935), lat: 3.4 },
          ]
        : [
            { t: w(0.18), lat: -3.8 },
            { t: w(0.405), lat: 3.8 },
            { t: w(0.625), lat: 0 },
            { t: w(0.87), lat: -3.8 },
          ];
    const timedHazards = isGauntlet || planetId === 'kronos_lightning_anvil' || isFinalBoss
      ? [
          { t: w(0.16), lat: -2.6, offset: 0.2 },
          { t: w(0.22), lat: 2.6, offset: 1.4 },
          { t: w(0.365), lat: -2.4, offset: 2.7 },
          { t: w(0.48), lat: 2.8, offset: 0.9 },
          { t: w(0.575), lat: -2.8, offset: 3.4 },
          { t: w(0.695), lat: 2.4, offset: 1.8 },
          { t: w(0.795), lat: -2.2, offset: 4.2 },
          { t: w(0.935), lat: 2.4, offset: 2.9 },
        ]
      : [
          { t: w(0.175), lat: -2.2, offset: 0.3 },
          { t: w(0.395), lat: 2.2, offset: 1.9 },
          { t: w(0.57), lat: -2.4, offset: 3.6 },
          { t: w(0.76), lat: 2.2, offset: 5.0 },
          { t: w(0.93), lat: -2.0, offset: 1.2 },
        ];
    const barrels =
      planetId === 'kronos_starlight_vein' || isGauntlet || isFinalBoss
        ? [
            { t: w(0.045), lat: 7.4 },
            { t: w(0.155), lat: -7.2 },
            { t: w(0.245), lat: 7.2 },
            { t: w(0.335), lat: -7.4 },
            { t: w(0.425), lat: 7.2 },
            { t: w(0.515), lat: -7.2 },
            { t: w(0.59), lat: 7.4 },
            { t: w(0.675), lat: -7.0 },
            { t: w(0.755), lat: 7.2 },
            { t: w(0.845), lat: -7.4 },
            { t: w(0.945), lat: 7.2 },
          ]
        : [
            { t: w(0.055), lat: 7.4 },
            { t: w(0.215), lat: -7.2 },
            { t: w(0.38), lat: 7.2 },
            { t: w(0.53), lat: -7.4 },
            { t: w(0.685), lat: 7.2 },
            { t: w(0.845), lat: -7.2 },
            { t: w(0.94), lat: 7.4 },
          ];
    return {
      ramps,
      boosts,
      repulsors,
      oils,
      pickups: [
        { t: w(0.03), lat: 4.2, kind: 'ammo' },
        { t: w(0.15), lat: -4.0, kind: 'nitro' },
        { t: w(0.21), lat: 4.0, kind: 'cash' },
        { t: w(0.34), lat: 0, kind: 'repair' },
        { t: w(0.415), lat: -4.2, kind: 'ammo' },
        { t: w(0.49), lat: 4.0, kind: 'nitro' },
        { t: w(0.575), lat: -4.0, kind: 'cash' },
        { t: w(0.685), lat: 0, kind: 'repair' },
        { t: w(0.765), lat: 4.2, kind: 'ammo' },
        { t: w(0.845), lat: -4.0, kind: 'nitro' },
        { t: w(0.92), lat: 4.0, kind: 'cash' },
        { t: w(0.96), lat: 0, kind: 'repair' },
      ],
      barrels,
      timedHazards,
      arches: isFinalBoss
        ? [0.04, 0.16, 0.29, 0.42, 0.55, 0.68, 0.81, 0.93]
        : [0.05, 0.2, 0.35, 0.5, 0.66, 0.82, 0.94],
    };
  }

  // Kronos-V Batch 1 — high-speed spaced feature layouts strictly clear of branch & gap mouths
  if (planetId.startsWith('kronos_')) {
    const seed =
      planetId === 'kronos_citadel_gate' ? 1 :
      planetId === 'kronos_ice_ring' ? 2 :
      planetId === 'kronos_storm_eye' ? 3 :
      planetId === 'kronos_hyper_rail' ? 4 :
      planetId === 'kronos_shipyard' ? 5 :
      planetId === 'kronos_prism_spire' ? 6 :
      planetId === 'kronos_turbine_deck' ? 7 :
      planetId === 'kronos_void_arch' ? 8 :
      planetId === 'kronos_sky_bridges' ? 9 :
      planetId === 'kronos_frost_shard' ? 10 :
      planetId === 'kronos_tesla_ridge' ? 11 :
      planetId === 'kronos_golden_arc' ? 12 :
      planetId === 'kronos_freight_bay' ? 13 :
      planetId === 'kronos_crystal_vein' ? 14 : 15;
    const isBoss = planetId === 'kronos_storm_archon';
    const shift = (seed * 0.006) % 0.022;
    const s = (t: number) => (t + shift) % 1;
    return {
      ramps: [
        { t: s(0.045), lat: 0 },
        { t: s(0.22), lat: 0 },
        { t: s(0.365), lat: 0 },
        { t: s(0.475), lat: 0 },
        { t: s(0.61), lat: 0 },
        { t: s(0.845), lat: 0 },
      ],
      boosts: [
        { t: s(0.025), lat: -4.2 },
        { t: s(0.165), lat: 4.2 },
        { t: s(0.35), lat: -4.2 },
        { t: s(0.455), lat: 4.2 },
        { t: s(0.595), lat: -4.2 },
        { t: s(0.715), lat: 4.2 },
        { t: s(0.855), lat: -4.0 },
        { t: s(0.915), lat: 4.0 },
        { t: s(0.955), lat: -3.6 },
      ],
      repulsors: isBoss
        ? [
            { t: s(0.235), lat: -4.4 },
            { t: s(0.695), lat: 4.4 },
          ]
        : [
            { t: s(0.235), lat: -4.2 },
            { t: s(0.485), lat: 4.2 },
            { t: s(0.705), lat: -4.0 },
          ],
      oils: [
        { t: s(0.18), lat: -3.8 },
        { t: s(0.465), lat: 0 },
        { t: s(0.695), lat: 3.8 },
        { t: s(0.925), lat: -3.6 },
      ],
      pickups: [
        { t: s(0.035), lat: 4.2, kind: 'ammo' },
        { t: s(0.16), lat: -3.8, kind: 'nitro' },
        { t: s(0.24), lat: 4.0, kind: 'cash' },
        { t: s(0.355), lat: 0, kind: 'repair' },
        { t: s(0.445), lat: -4.2, kind: 'ammo' },
        { t: s(0.49), lat: 3.8, kind: 'nitro' },
        { t: s(0.62), lat: -4.0, kind: 'cash' },
        { t: s(0.72), lat: 0, kind: 'repair' },
        { t: s(0.835), lat: 4.2, kind: 'ammo' },
        { t: s(0.92), lat: -3.8, kind: 'nitro' },
        { t: s(0.96), lat: 4.0, kind: 'cash' },
      ],
      barrels: [
        { t: s(0.06), lat: 7.4 },
        { t: s(0.215), lat: -7.2 },
        { t: s(0.375), lat: 7.2 },
        { t: s(0.47), lat: -7.4 },
        { t: s(0.63), lat: 7.2 },
        { t: s(0.83), lat: -7.0 },
        { t: s(0.94), lat: 7.4 },
      ],
      timedHazards: [
        { t: s(0.175), lat: -2.0, offset: 0.2 },
        { t: s(0.46), lat: 2.2, offset: 1.9 },
        { t: s(0.685), lat: -2.0, offset: 3.7 },
        { t: s(0.935), lat: 2.0, offset: 5.1 },
      ],
      arches: [0.055, 0.22, 0.39, 0.56, 0.725, 0.895],
    };
  }

  // fallback
  return {
    ramps: [
      { t: 0.11, lat: 0 },
      { t: 0.25, lat: 0 },
      { t: 0.4, lat: 0 },
      { t: 0.6, lat: 0 },
      { t: 0.75, lat: 0 },
      { t: 0.89, lat: 0 },
    ],
    boosts: [
      { t: 0.06, lat: -4.2 },
      { t: 0.19, lat: 3.4 },
      { t: 0.32, lat: -6.2 },
      { t: 0.52, lat: 4.2 },
      { t: 0.68, lat: -4.2 },
      { t: 0.84, lat: 3.6 },
      { t: 0.94, lat: -3.8 },
    ],
    repulsors: [
      { t: 0.23, lat: 3.4 },
      { t: 0.49, lat: -4.6 },
      { t: 0.72, lat: 4.0 },
    ],
    oils: [
      { t: 0.15, lat: 0 },
      { t: 0.38, lat: 4.2 },
      { t: 0.64, lat: -4.2 },
      { t: 0.78, lat: 0 },
    ],
    pickups: [
      { t: 0.08, lat: 4.4, kind: 'ammo' },
      { t: 0.14, lat: -3.4, kind: 'nitro' },
      { t: 0.21, lat: -3.4, kind: 'cash' },
      { t: 0.31, lat: 0, kind: 'repair' },
      { t: 0.42, lat: 4.2, kind: 'ammo' },
      { t: 0.5, lat: -3.8, kind: 'nitro' },
      { t: 0.59, lat: -4.2, kind: 'cash' },
      { t: 0.66, lat: 0, kind: 'repair' },
      { t: 0.77, lat: 3.4, kind: 'ammo' },
      { t: 0.92, lat: -4.0, kind: 'nitro' },
    ],
    barrels: [
      { t: 0.1, lat: 7.2 },
      { t: 0.24, lat: -6.0 },
      { t: 0.37, lat: 7.2 },
      { t: 0.53, lat: -7.2 },
      { t: 0.65, lat: 7.4 },
      { t: 0.79, lat: -6.0 },
      { t: 0.91, lat: 7.2 },
    ],
    timedHazards: [
      { t: 0.18, lat: -2.0, offset: 0.0 },
      { t: 0.49, lat: 2.0, offset: 1.8 },
      { t: 0.7, lat: -2.2, offset: 3.4 },
      { t: 0.86, lat: 2.0, offset: 5.0 },
    ],
    arches: [0.17, 0.51, 0.78],
  };
}

interface WidthSectorSpec {
  tStart: number;
  tEnd: number;
  lanes: 2 | 3 | 4;
  halfWidth: number;
}

function getWidthSectors(planetId: PlanetId): WidthSectorSpec[] {
  // Maps 1-3: Classic uniform 3-lane width circuits
  if (planetId === 'chem_vi' || planetId === 'drakonis') {
    return [{ tStart: 0.0, tEnd: 1.0, lanes: 3, halfWidth: TRACK_HALF_WIDTH }];
  }
  if (planetId === 'luna_crater') {
    return [
      { tStart: 0.0, tEnd: 0.16, lanes: 4, halfWidth: 13.0 },
      { tStart: 0.16, tEnd: 0.36, lanes: 3, halfWidth: 11.4 },
      { tStart: 0.36, tEnd: 0.58, lanes: 4, halfWidth: 13.4 },
      { tStart: 0.58, tEnd: 0.78, lanes: 3, halfWidth: 11.4 },
      { tStart: 0.78, tEnd: 1.0, lanes: 4, halfWidth: 13.0 },
    ];
  }
  // Maps 4-6: Dynamic variable 2-4 lane width sectors
  if (planetId === 'rust_gorge') {
    return [
      { tStart: 0.0, tEnd: 0.12, lanes: 4, halfWidth: 13.2 },
      { tStart: 0.12, tEnd: 0.28, lanes: 2, halfWidth: 8.4 },
      { tStart: 0.28, tEnd: 0.52, lanes: 4, halfWidth: 13.6 },
      { tStart: 0.52, tEnd: 0.72, lanes: 3, halfWidth: 11.2 },
      { tStart: 0.72, tEnd: 0.89, lanes: 2, halfWidth: 8.6 },
      { tStart: 0.89, tEnd: 1.0, lanes: 4, halfWidth: 13.2 },
    ];
  }
  if (planetId === 'cryo_spire') {
    return [
      { tStart: 0.0, tEnd: 0.12, lanes: 4, halfWidth: 13.2 },
      { tStart: 0.12, tEnd: 0.33, lanes: 3, halfWidth: 11.2 },
      { tStart: 0.33, tEnd: 0.53, lanes: 2, halfWidth: 8.4 },
      { tStart: 0.53, tEnd: 0.77, lanes: 4, halfWidth: 13.6 },
      { tStart: 0.77, tEnd: 0.89, lanes: 3, halfWidth: 11.2 },
      { tStart: 0.89, tEnd: 1.0, lanes: 4, halfWidth: 13.2 },
    ];
  }
  const reverseSectors = (base: WidthSectorSpec[]): WidthSectorSpec[] =>
    base
      .map((s) => ({
        tStart: +(1 - s.tEnd).toFixed(4),
        tEnd: +(1 - s.tStart).toFixed(4),
        lanes: s.lanes,
        halfWidth: s.halfWidth,
      }))
      .sort((a, b) => a.tStart - b.tStart);

  if (planetId === 'canyon_monolith') {
    return [
      { tStart: 0.0, tEnd: 0.2, lanes: 4, halfWidth: 13.0 },
      { tStart: 0.2, tEnd: 0.34, lanes: 2, halfWidth: 8.6 },
      { tStart: 0.34, tEnd: 0.68, lanes: 3, halfWidth: 11.4 },
      { tStart: 0.68, tEnd: 0.82, lanes: 2, halfWidth: 8.6 },
      { tStart: 0.82, tEnd: 1.0, lanes: 4, halfWidth: 13.0 },
    ];
  }
  if (planetId === 'pine_hollow') {
    return [{ tStart: 0.0, tEnd: 1.0, lanes: 3, halfWidth: 11.2 }];
  }
  if (planetId === 'saguaro_dunes') {
    return [
      { tStart: 0.0, tEnd: 0.35, lanes: 4, halfWidth: 13.8 },
      { tStart: 0.35, tEnd: 0.62, lanes: 4, halfWidth: 14.2 },
      { tStart: 0.62, tEnd: 1.0, lanes: 4, halfWidth: 13.4 },
    ];
  }
  if (planetId === 'frost_pines') {
    return [
      { tStart: 0.0, tEnd: 0.22, lanes: 3, halfWidth: 11.4 },
      { tStart: 0.22, tEnd: 0.44, lanes: 2, halfWidth: 8.8 },
      { tStart: 0.44, tEnd: 0.72, lanes: 4, halfWidth: 13.2 },
      { tStart: 0.72, tEnd: 1.0, lanes: 3, halfWidth: 11.4 },
    ];
  }
  if (planetId === 'neon_metropolis') {
    return [
      { tStart: 0.0, tEnd: 0.24, lanes: 4, halfWidth: 13.6 },
      { tStart: 0.24, tEnd: 0.48, lanes: 3, halfWidth: 11.4 },
      { tStart: 0.48, tEnd: 0.74, lanes: 4, halfWidth: 13.6 },
      { tStart: 0.74, tEnd: 1.0, lanes: 4, halfWidth: 13.4 },
    ];
  }
  if (planetId === 'terra_apex_boss') {
    return [
      { tStart: 0.0, tEnd: 0.18, lanes: 4, halfWidth: 13.8 },
      { tStart: 0.18, tEnd: 0.34, lanes: 3, halfWidth: 11.4 },
      { tStart: 0.34, tEnd: 0.56, lanes: 4, halfWidth: 14.0 },
      { tStart: 0.56, tEnd: 0.74, lanes: 3, halfWidth: 11.4 },
      { tStart: 0.74, tEnd: 1.0, lanes: 4, halfWidth: 13.8 },
    ];
  }
  if (planetId === 'mist_timberline') return reverseSectors(getWidthSectors('pine_hollow'));
  if (planetId === 'red_dust_storm') return reverseSectors(getWidthSectors('saguaro_dunes'));
  if (planetId === 'fog_downtown') return reverseSectors(getWidthSectors('neon_metropolis'));
  if (planetId === 'midnight_glacier') return reverseSectors(getWidthSectors('cryo_spire'));
  if (planetId === 'black_ridge_night') return reverseSectors(getWidthSectors('canyon_monolith'));
  if (
    planetId === 'mare_tranquil' ||
    planetId === 'apollo_dock' ||
    planetId === 'gantry_orbit' ||
    planetId === 'luna_citadel_boss'
  ) {
    return [
      { tStart: 0.0, tEnd: 0.24, lanes: 4, halfWidth: 14.0 },
      { tStart: 0.24, tEnd: 0.48, lanes: 3, halfWidth: 11.8 },
      { tStart: 0.48, tEnd: 0.74, lanes: 4, halfWidth: 14.2 },
      { tStart: 0.74, tEnd: 1.0, lanes: 4, halfWidth: 13.8 },
    ];
  }
  if (
    planetId === 'helios_ring' ||
    planetId === 'he3_refinery' ||
    planetId === 'shackleton_ice' ||
    planetId === 'tycho_basalt' ||
    planetId === 'deep_relay' ||
    planetId === 'kepler_domes' ||
    planetId === 'selene_spire'
  ) {
    return [
      { tStart: 0.0, tEnd: 0.16, lanes: 4, halfWidth: 13.6 },
      { tStart: 0.16, tEnd: 0.34, lanes: 3, halfWidth: 11.4 },
      { tStart: 0.34, tEnd: 0.5, lanes: 2, halfWidth: 9.0 },
      { tStart: 0.5, tEnd: 0.76, lanes: 4, halfWidth: 13.8 },
      { tStart: 0.76, tEnd: 1.0, lanes: 3, halfWidth: 11.6 },
    ];
  }
  if (planetId === 'mare_tranquil_rev') return reverseSectors(getWidthSectors('mare_tranquil'));
  if (planetId === 'cryo_rift') return reverseSectors(getWidthSectors('shackleton_ice'));
  if (planetId === 'helios_ring_rev') return reverseSectors(getWidthSectors('helios_ring'));
  if (planetId === 'he3_refinery_rev') return reverseSectors(getWidthSectors('he3_refinery'));
  if (planetId === 'tycho_basalt_rev') return reverseSectors(getWidthSectors('tycho_basalt'));
  if (planetId === 'kepler_domes_rev') return reverseSectors(getWidthSectors('kepler_domes'));
  if (planetId === 'deep_relay_rev') return reverseSectors(getWidthSectors('deep_relay'));

  if (
    planetId === 'new_mojave' ||
    planetId === 'olympus_domes' ||
    planetId === 'elevator_ring' ||
    planetId === 'phobos_plains' ||
    planetId === 'ares_olympus_boss'
  ) {
    return [
      { tStart: 0.0, tEnd: 0.25, lanes: 4, halfWidth: 14.2 },
      { tStart: 0.25, tEnd: 0.48, lanes: 3, halfWidth: 12.2 },
      { tStart: 0.48, tEnd: 0.76, lanes: 4, halfWidth: 14.2 },
      { tStart: 0.76, tEnd: 1.0, lanes: 4, halfWidth: 14.0 },
    ];
  }
  if (
    planetId === 'marineris_rift' ||
    planetId === 'iron_foundry' ||
    planetId === 'obsidian_core' ||
    planetId === 'tharsis_frost' ||
    planetId === 'emerald_corridor' ||
    planetId === 'caldera_foundry'
  ) {
    return [
      { tStart: 0.0, tEnd: 0.19, lanes: 4, halfWidth: 13.8 },
      { tStart: 0.19, tEnd: 0.36, lanes: 3, halfWidth: 11.6 },
      { tStart: 0.36, tEnd: 0.51, lanes: 2, halfWidth: 9.6 },
      { tStart: 0.51, tEnd: 0.78, lanes: 4, halfWidth: 14.0 },
      { tStart: 0.78, tEnd: 1.0, lanes: 3, halfWidth: 12.0 },
    ];
  }
  if (planetId === 'olympus_domes_rev') return reverseSectors(getWidthSectors('olympus_domes'));
  if (planetId === 'marineris_rift_rev') return reverseSectors(getWidthSectors('marineris_rift'));
  if (planetId === 'iron_foundry_rev') return reverseSectors(getWidthSectors('iron_foundry'));
  if (planetId === 'phobos_plains_rev') return reverseSectors(getWidthSectors('phobos_plains'));
  if (planetId === 'tharsis_frost_rev') return reverseSectors(getWidthSectors('tharsis_frost'));
  if (planetId.startsWith('kronos_')) {
    // Batch 2 — bespoke dynamic lane width choreography per stage
    if (planetId === 'kronos_aurora_belt' || planetId === 'kronos_celestial_arch') {
      return [
        { tStart: 0.0, tEnd: 0.16, lanes: 4, halfWidth: 14.4 },
        { tStart: 0.16, tEnd: 0.28, lanes: 2, halfWidth: 9.4 },
        { tStart: 0.28, tEnd: 0.44, lanes: 4, halfWidth: 14.2 },
        { tStart: 0.44, tEnd: 0.58, lanes: 2, halfWidth: 9.6 },
        { tStart: 0.58, tEnd: 0.78, lanes: 3, halfWidth: 12.0 },
        { tStart: 0.78, tEnd: 1.0, lanes: 4, halfWidth: 14.4 },
      ];
    }
    if (planetId === 'kronos_monolith_spire' || planetId === 'kronos_leviathan_dock') {
      return [
        { tStart: 0.0, tEnd: 0.18, lanes: 3, halfWidth: 12.2 },
        { tStart: 0.18, tEnd: 0.42, lanes: 2, halfWidth: 9.2 },
        { tStart: 0.42, tEnd: 0.64, lanes: 4, halfWidth: 14.4 },
        { tStart: 0.64, tEnd: 0.82, lanes: 2, halfWidth: 9.4 },
        { tStart: 0.82, tEnd: 1.0, lanes: 3, halfWidth: 12.2 },
      ];
    }
    if (planetId === 'kronos_ion_maelstrom' || planetId === 'kronos_imperial_crown') {
      return [
        { tStart: 0.0, tEnd: 0.15, lanes: 4, halfWidth: 14.6 },
        { tStart: 0.15, tEnd: 0.27, lanes: 2, halfWidth: 9.0 },
        { tStart: 0.27, tEnd: 0.4, lanes: 3, halfWidth: 11.8 },
        { tStart: 0.4, tEnd: 0.53, lanes: 2, halfWidth: 8.8 },
        { tStart: 0.53, tEnd: 0.69, lanes: 4, halfWidth: 14.4 },
        { tStart: 0.69, tEnd: 0.83, lanes: 2, halfWidth: 9.0 },
        { tStart: 0.83, tEnd: 1.0, lanes: 4, halfWidth: 14.2 },
      ];
    }
    if (planetId === 'kronos_chrono_rail' || planetId === 'kronos_solar_slingshot') {
      return [
        { tStart: 0.0, tEnd: 0.36, lanes: 4, halfWidth: 15.0 },
        { tStart: 0.36, tEnd: 0.48, lanes: 2, halfWidth: 9.6 },
        { tStart: 0.48, tEnd: 0.86, lanes: 4, halfWidth: 15.0 },
        { tStart: 0.86, tEnd: 1.0, lanes: 3, halfWidth: 12.6 },
      ];
    }
    if (
      planetId === 'kronos_obsidian_prism' ||
      planetId === 'kronos_cryo_comet' ||
      planetId === 'kronos_magma_turbine'
    ) {
      return [
        { tStart: 0.0, tEnd: 0.14, lanes: 3, halfWidth: 12.0 },
        { tStart: 0.14, tEnd: 0.3, lanes: 2, halfWidth: 9.0 },
        { tStart: 0.3, tEnd: 0.46, lanes: 3, halfWidth: 11.6 },
        { tStart: 0.46, tEnd: 0.62, lanes: 2, halfWidth: 9.0 },
        { tStart: 0.62, tEnd: 0.8, lanes: 4, halfWidth: 14.2 },
        { tStart: 0.8, tEnd: 1.0, lanes: 2, halfWidth: 9.2 },
      ];
    }
    if (planetId === 'kronos_dreadnought_yard' || planetId === 'kronos_starlight_vein' || planetId === 'kronos_nexus_abyss') {
      return [
        { tStart: 0.0, tEnd: 0.17, lanes: 3, halfWidth: 12.2 },
        { tStart: 0.17, tEnd: 0.31, lanes: 2, halfWidth: 9.2 },
        { tStart: 0.31, tEnd: 0.5, lanes: 4, halfWidth: 14.2 },
        { tStart: 0.5, tEnd: 0.66, lanes: 2, halfWidth: 9.2 },
        { tStart: 0.66, tEnd: 0.84, lanes: 3, halfWidth: 12.0 },
        { tStart: 0.84, tEnd: 1.0, lanes: 4, halfWidth: 14.4 },
      ];
    }
    if (planetId === 'kronos_vortex_stators' || planetId === 'kronos_eclipse_gate' || planetId === 'kronos_lightning_anvil') {
      return [
        { tStart: 0.0, tEnd: 0.22, lanes: 4, halfWidth: 14.6 },
        { tStart: 0.22, tEnd: 0.39, lanes: 2, halfWidth: 9.0 },
        { tStart: 0.39, tEnd: 0.6, lanes: 4, halfWidth: 14.4 },
        { tStart: 0.6, tEnd: 0.78, lanes: 2, halfWidth: 9.2 },
        { tStart: 0.78, tEnd: 1.0, lanes: 3, halfWidth: 12.2 },
      ];
    }
    if (planetId === 'kronos_omega_sovereign') {
      return [
        { tStart: 0.0, tEnd: 0.2, lanes: 4, halfWidth: 15.2 },
        { tStart: 0.2, tEnd: 0.34, lanes: 3, halfWidth: 12.4 },
        { tStart: 0.34, tEnd: 0.48, lanes: 2, halfWidth: 9.8 },
        { tStart: 0.48, tEnd: 0.68, lanes: 4, halfWidth: 15.2 },
        { tStart: 0.68, tEnd: 0.82, lanes: 2, halfWidth: 10.0 },
        { tStart: 0.82, tEnd: 1.0, lanes: 4, halfWidth: 15.0 },
      ];
    }
    if (
      planetId === 'kronos_hyper_rail' ||
      planetId === 'kronos_golden_arc' ||
      planetId === 'kronos_citadel_gate' ||
      planetId === 'kronos_storm_archon'
    ) {
      return [
        { tStart: 0.0, tEnd: 0.28, lanes: 4, halfWidth: 14.4 },
        { tStart: 0.28, tEnd: 0.52, lanes: 3, halfWidth: 12.2 },
        { tStart: 0.52, tEnd: 0.8, lanes: 4, halfWidth: 14.4 },
        { tStart: 0.8, tEnd: 1.0, lanes: 4, halfWidth: 14.2 },
      ];
    }
    return [
      { tStart: 0.0, tEnd: 0.19, lanes: 4, halfWidth: 14.0 },
      { tStart: 0.19, tEnd: 0.37, lanes: 3, halfWidth: 11.8 },
      { tStart: 0.37, tEnd: 0.52, lanes: 2, halfWidth: 9.8 },
      { tStart: 0.52, tEnd: 0.78, lanes: 4, halfWidth: 14.2 },
      { tStart: 0.78, tEnd: 1.0, lanes: 3, halfWidth: 12.0 },
    ];
  }

  return [
    { tStart: 0.0, tEnd: 0.11, lanes: 4, halfWidth: 13.2 },
    { tStart: 0.11, tEnd: 0.26, lanes: 2, halfWidth: 8.4 },
    { tStart: 0.26, tEnd: 0.51, lanes: 4, halfWidth: 13.8 },
    { tStart: 0.51, tEnd: 0.72, lanes: 3, halfWidth: 11.2 },
    { tStart: 0.72, tEnd: 0.89, lanes: 2, halfWidth: 8.6 },
    { tStart: 0.89, tEnd: 1.0, lanes: 4, halfWidth: 13.2 },
  ];
}

function evalWidthAtT(sectors: WidthSectorSpec[], t: number): { halfWidth: number; lanes: 2 | 3 | 4 } {
  const tw = ((t % 1) + 1) % 1;
  let idx = 0;
  for (let i = 0; i < sectors.length; i++) {
    if (tw >= sectors[i].tStart && tw <= sectors[i].tEnd) {
      idx = i;
      break;
    }
  }
  const cur = sectors[idx];
  const prev = sectors[(idx - 1 + sectors.length) % sectors.length];
  const next = sectors[(idx + 1) % sectors.length];
  const blendSpan = 0.022;

  let hw = cur.halfWidth;
  if (tw - cur.tStart < blendSpan && prev.halfWidth !== cur.halfWidth) {
    const u = THREE.MathUtils.clamp((tw - cur.tStart) / blendSpan, 0, 1);
    const s = u * u * (3 - 2 * u);
    hw = THREE.MathUtils.lerp((prev.halfWidth + cur.halfWidth) * 0.5, cur.halfWidth, s);
  } else if (cur.tEnd - tw < blendSpan && next.halfWidth !== cur.halfWidth) {
    const u = THREE.MathUtils.clamp((cur.tEnd - tw) / blendSpan, 0, 1);
    const s = u * u * (3 - 2 * u);
    hw = THREE.MathUtils.lerp((next.halfWidth + cur.halfWidth) * 0.5, cur.halfWidth, s);
  }
  return { halfWidth: hw, lanes: cur.lanes };
}

function getRoadGapDefs(planetId: PlanetId): Array<{
  id: string;
  tStart: number;
  tEnd: number;
  kind: RoadGapKind;
  hasLaunchRamp?: boolean;
}> {
  if (planetId === 'chem_vi' || planetId === 'drakonis' || planetId === 'aegir_ice_canyon') {
    return [];
  }
  if (planetId === 'luna_crater') {
    return [
      { id: 'luna_gap_1', tStart: 0.41, tEnd: 0.432, kind: 'full', hasLaunchRamp: true },
    ];
  }
  if (planetId === 'rust_gorge') {
    return [
      { id: 'rust_gap_1', tStart: 0.32, tEnd: 0.34, kind: 'left' },
      { id: 'rust_gap_2', tStart: 0.47, tEnd: 0.488, kind: 'full', hasLaunchRamp: true },
    ];
  }
  if (planetId === 'cryo_spire') {
    return [
      { id: 'cryo_gap_1', tStart: 0.56, tEnd: 0.58, kind: 'center' },
      { id: 'cryo_gap_2', tStart: 0.71, tEnd: 0.73, kind: 'right' },
    ];
  }
  if (planetId === 'pine_hollow' || planetId === 'saguaro_dunes') {
    return [];
  }
  if (planetId === 'canyon_monolith') {
    return [
      { id: 'canyon_gap_1', tStart: 0.44, tEnd: 0.458, kind: 'full', hasLaunchRamp: true },
    ];
  }
  if (planetId === 'black_ridge_night') {
    return [
      { id: 'br_gap_1', tStart: 0.542, tEnd: 0.56, kind: 'full', hasLaunchRamp: true },
    ];
  }
  if (planetId === 'frost_pines') {
    return [
      { id: 'fp_gap_1', tStart: 0.52, tEnd: 0.538, kind: 'center' },
      { id: 'fp_gap_2', tStart: 0.76, tEnd: 0.778, kind: 'full', hasLaunchRamp: true },
    ];
  }
  if (planetId === 'mist_timberline' || planetId === 'red_dust_storm') {
    return [
      { id: `${planetId}_gap_1`, tStart: 0.48, tEnd: 0.498, kind: 'full', hasLaunchRamp: true },
    ];
  }
  if (planetId === 'midnight_glacier') {
    return [
      { id: 'mg_gap_1', tStart: 0.27, tEnd: 0.29, kind: 'left' },
      { id: 'mg_gap_2', tStart: 0.42, tEnd: 0.44, kind: 'center' },
    ];
  }
  if (planetId === 'neon_metropolis') {
    return [
      { id: 'nm_gap_1', tStart: 0.31, tEnd: 0.328, kind: 'center' },
      { id: 'nm_gap_2', tStart: 0.71, tEnd: 0.728, kind: 'full', hasLaunchRamp: true },
    ];
  }
  if (planetId === 'fog_downtown') {
    return [
      { id: 'fd_gap_1', tStart: 0.272, tEnd: 0.29, kind: 'full', hasLaunchRamp: true },
    ];
  }
  if (planetId === 'terra_apex_boss') {
    return [
      { id: 'boss_gap_1', tStart: 0.24, tEnd: 0.258, kind: 'center' },
      { id: 'boss_gap_2', tStart: 0.61, tEnd: 0.628, kind: 'full', hasLaunchRamp: true },
    ];
  }
  if (planetId === 'luna_citadel_boss') {
    return [
      { id: 'lboss_gap_1', tStart: 0.22, tEnd: 0.236, kind: 'center' },
      { id: 'lboss_gap_2', tStart: 0.54, tEnd: 0.556, kind: 'full', hasLaunchRamp: true },
      { id: 'lboss_gap_3', tStart: 0.78, tEnd: 0.796, kind: 'right' },
    ];
  }
  if (planetId === 'mare_tranquil' || planetId === 'kepler_domes' || planetId === 'apollo_dock') {
    return [];
  }
  if (
    planetId === 'helios_ring' ||
    planetId === 'he3_refinery' ||
    planetId === 'shackleton_ice' ||
    planetId === 'tycho_basalt' ||
    planetId === 'deep_relay' ||
    planetId === 'selene_spire' ||
    planetId === 'gantry_orbit' ||
    planetId === 'mare_tranquil_rev' ||
    planetId === 'cryo_rift' ||
    planetId === 'helios_ring_rev' ||
    planetId === 'he3_refinery_rev' ||
    planetId === 'tycho_basalt_rev' ||
    planetId === 'kepler_domes_rev' ||
    planetId === 'deep_relay_rev'
  ) {
    return [
      { id: `${planetId}_gap_1`, tStart: 0.36, tEnd: 0.376, kind: 'center' },
      { id: `${planetId}_gap_2`, tStart: 0.69, tEnd: 0.706, kind: 'full', hasLaunchRamp: true },
    ];
  }
  if (planetId === 'new_mojave' || planetId === 'olympus_domes') {
    return [];
  }
  if (
    planetId === 'marineris_rift' ||
    planetId === 'iron_foundry' ||
    planetId === 'elevator_ring' ||
    planetId === 'obsidian_core' ||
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
    return [
      { id: `${planetId}_gap_1`, tStart: 0.425, tEnd: 0.439, kind: 'center' },
      { id: `${planetId}_gap_2`, tStart: 0.875, tEnd: 0.889, kind: 'full', hasLaunchRamp: true },
    ];
  }
  if (planetId.startsWith('kronos_')) {
    if (planetId === 'kronos_citadel_gate' || planetId === 'kronos_hyper_rail') {
      return [];
    }
    if (
      planetId === 'kronos_aurora_belt' ||
      planetId === 'kronos_celestial_arch' ||
      planetId === 'kronos_dreadnought_yard'
    ) {
      return [
        { id: `${planetId}_gap_1`, tStart: 0.165, tEnd: 0.177, kind: 'left' },
        { id: `${planetId}_gap_2`, tStart: 0.57, tEnd: 0.582, kind: 'center' },
      ];
    }
    if (
      planetId === 'kronos_eclipse_gate' ||
      planetId === 'kronos_solar_slingshot' ||
      planetId === 'kronos_omega_sovereign'
    ) {
      return [
        { id: `${planetId}_gap_1`, tStart: 0.365, tEnd: 0.3755, kind: 'full', hasLaunchRamp: true },
        { id: `${planetId}_gap_2`, tStart: 0.895, tEnd: 0.9055, kind: 'full', hasLaunchRamp: true },
      ];
    }
    if (
      planetId === 'kronos_ion_maelstrom' ||
      planetId === 'kronos_vortex_stators' ||
      planetId === 'kronos_cryo_comet' ||
      planetId === 'kronos_lightning_anvil' ||
      planetId === 'kronos_leviathan_dock' ||
      planetId === 'kronos_magma_turbine' ||
      planetId === 'kronos_nexus_abyss' ||
      planetId === 'kronos_imperial_crown'
    ) {
      return [
        { id: `${planetId}_gap_1`, tStart: 0.185, tEnd: 0.1955, kind: 'left' },
        { id: `${planetId}_gap_2`, tStart: 0.385, tEnd: 0.3955, kind: 'right' },
        { id: `${planetId}_gap_3`, tStart: 0.935, tEnd: 0.9455, kind: 'full', hasLaunchRamp: true },
      ];
    }
    if (
      planetId === 'kronos_monolith_spire' ||
      planetId === 'kronos_chrono_rail' ||
      planetId === 'kronos_obsidian_prism' ||
      planetId === 'kronos_starlight_vein'
    ) {
      return [
        { id: `${planetId}_gap_1`, tStart: 0.395, tEnd: 0.4055, kind: 'center' },
        { id: `${planetId}_gap_2`, tStart: 0.91, tEnd: 0.9205, kind: 'full', hasLaunchRamp: true },
      ];
    }
    return [
      { id: `${planetId}_gap_1`, tStart: 0.415, tEnd: 0.4255, kind: 'center' },
      { id: `${planetId}_gap_2`, tStart: 0.88, tEnd: 0.8905, kind: 'full', hasLaunchRamp: true },
    ];
  }
  return [
    { id: `${planetId}_gap_1`, tStart: 0.34, tEnd: 0.36, kind: 'right' },
    { id: `${planetId}_gap_2`, tStart: 0.45, tEnd: 0.468, kind: 'full', hasLaunchRamp: true },
  ];
}

function getCollapsingDefs(planetId: PlanetId): Array<{ id: string; tStart: number; tEnd: number }> {
  if (
    planetId === 'chem_vi' ||
    planetId === 'drakonis' ||
    planetId === 'new_mojave' ||
    planetId === 'aegir_ice_canyon' ||
    planetId === 'pine_hollow' ||
    planetId === 'saguaro_dunes'
  ) {
    return [];
  }
  if (planetId === 'luna_crater') {
    return [
      { id: 'luna_col_1', tStart: 0.62, tEnd: 0.638 },
    ];
  }
  if (planetId === 'rust_gorge') {
    return [
      { id: 'rust_col_1', tStart: 0.39, tEnd: 0.408 },
      { id: 'rust_col_2', tStart: 0.78, tEnd: 0.798 },
    ];
  }
  if (planetId === 'cryo_spire') {
    return [
      { id: 'cryo_col_1', tStart: 0.2, tEnd: 0.217 },
      { id: 'cryo_col_2', tStart: 0.42, tEnd: 0.437 },
      { id: 'cryo_col_3', tStart: 0.82, tEnd: 0.837 },
    ];
  }
  if (planetId === 'midnight_glacier') {
    return [
      { id: 'mg_col_1', tStart: 0.163, tEnd: 0.18 },
      { id: 'mg_col_2', tStart: 0.563, tEnd: 0.58 },
      { id: 'mg_col_3', tStart: 0.783, tEnd: 0.8 },
    ];
  }
  if (planetId === 'canyon_monolith') {
    return [{ id: 'cm_col_1', tStart: 0.61, tEnd: 0.627 }];
  }
  if (planetId === 'black_ridge_night') {
    return [{ id: 'br_col_1', tStart: 0.373, tEnd: 0.39 }];
  }
  if (planetId === 'frost_pines') {
    return [
      { id: 'fp_col_1', tStart: 0.29, tEnd: 0.307 },
      { id: 'fp_col_2', tStart: 0.66, tEnd: 0.677 },
    ];
  }
  if (planetId === 'neon_metropolis') {
    return [
      { id: 'nm_col_1', tStart: 0.43, tEnd: 0.447 },
      { id: 'nm_col_2', tStart: 0.84, tEnd: 0.857 },
    ];
  }
  if (planetId === 'fog_downtown') {
    return [
      { id: 'fd_col_1', tStart: 0.143, tEnd: 0.16 },
      { id: 'fd_col_2', tStart: 0.553, tEnd: 0.57 },
    ];
  }
  if (planetId === 'terra_apex_boss') {
    return [
      { id: 'boss_col_1', tStart: 0.16, tEnd: 0.177 },
      { id: 'boss_col_2', tStart: 0.46, tEnd: 0.477 },
      { id: 'boss_col_3', tStart: 0.81, tEnd: 0.827 },
    ];
  }
  if (planetId === 'mist_timberline' || planetId === 'red_dust_storm') {
    return [];
  }
  if (planetId === 'luna_citadel_boss') {
    return [
      { id: 'lboss_col_1', tStart: 0.16, tEnd: 0.175 },
      { id: 'lboss_col_2', tStart: 0.44, tEnd: 0.455 },
      { id: 'lboss_col_3', tStart: 0.85, tEnd: 0.865 },
    ];
  }
  if (planetId === 'mare_tranquil' || planetId === 'mare_tranquil_rev') return [];
  if (
    planetId === 'helios_ring' ||
    planetId === 'he3_refinery' ||
    planetId === 'shackleton_ice' ||
    planetId === 'tycho_basalt' ||
    planetId === 'deep_relay' ||
    planetId === 'apollo_dock' ||
    planetId === 'cryo_rift' ||
    planetId === 'kepler_domes' ||
    planetId === 'helios_ring_rev' ||
    planetId === 'selene_spire' ||
    planetId === 'he3_refinery_rev' ||
    planetId === 'tycho_basalt_rev' ||
    planetId === 'gantry_orbit' ||
    planetId === 'kepler_domes_rev' ||
    planetId === 'deep_relay_rev'
  ) {
    return [
      { id: `${planetId}_col_1`, tStart: 0.25, tEnd: 0.264 },
      { id: `${planetId}_col_2`, tStart: 0.62, tEnd: 0.634 },
    ];
  }
  if (planetId === 'olympus_domes' || planetId === 'olympus_domes_rev') {
    return [];
  }
  if (
    planetId === 'marineris_rift' ||
    planetId === 'iron_foundry' ||
    planetId === 'elevator_ring' ||
    planetId === 'obsidian_core' ||
    planetId === 'phobos_plains' ||
    planetId === 'tharsis_frost' ||
    planetId === 'marineris_rift_rev' ||
    planetId === 'emerald_corridor' ||
    planetId === 'caldera_foundry' ||
    planetId === 'iron_foundry_rev' ||
    planetId === 'phobos_plains_rev' ||
    planetId === 'tharsis_frost_rev' ||
    planetId === 'ares_olympus_boss'
  ) {
    return [
      { id: `${planetId}_col_1`, tStart: 0.2, tEnd: 0.214 },
      { id: `${planetId}_col_2`, tStart: 0.655, tEnd: 0.669 },
    ];
  }
  if (planetId.startsWith('kronos_')) {
    if (
      planetId === 'kronos_citadel_gate' ||
      planetId === 'kronos_ice_ring' ||
      planetId === 'kronos_chrono_rail' ||
      planetId === 'kronos_solar_slingshot'
    ) {
      return [];
    }
    if (
      planetId === 'kronos_vortex_stators' ||
      planetId === 'kronos_leviathan_dock' ||
      planetId === 'kronos_magma_turbine' ||
      planetId === 'kronos_nexus_abyss' ||
      planetId === 'kronos_imperial_crown'
    ) {
      return [
        { id: `${planetId}_col_1`, tStart: 0.16, tEnd: 0.172 },
        { id: `${planetId}_col_2`, tStart: 0.41, tEnd: 0.422 },
        { id: `${planetId}_col_3`, tStart: 0.705, tEnd: 0.717 },
        { id: `${planetId}_col_4`, tStart: 0.885, tEnd: 0.897 },
      ];
    }
    if (
      planetId === 'kronos_aurora_belt' ||
      planetId === 'kronos_ion_maelstrom' ||
      planetId === 'kronos_dreadnought_yard' ||
      planetId === 'kronos_cryo_comet' ||
      planetId === 'kronos_starlight_vein' ||
      planetId === 'kronos_omega_sovereign'
    ) {
      return [
        { id: `${planetId}_col_1`, tStart: 0.15, tEnd: 0.162 },
        { id: `${planetId}_col_2`, tStart: 0.545, tEnd: 0.557 },
        { id: `${planetId}_col_3`, tStart: 0.865, tEnd: 0.877 },
      ];
    }
    return [
      { id: `${planetId}_col_1`, tStart: 0.195, tEnd: 0.207 },
      { id: `${planetId}_col_2`, tStart: 0.655, tEnd: 0.667 },
    ];
  }
  return [
    { id: 'obs_col_1', tStart: 0.28, tEnd: 0.297 },
    { id: 'obs_col_2', tStart: 0.55, tEnd: 0.567 },
    { id: 'obs_col_3', tStart: 0.8, tEnd: 0.817 },
  ];
}

function getShortcutDefs(planetId: PlanetId): Array<{
  id: string;
  tEntry: number;
  tExit: number;
  side: -1 | 1;
  outerOffset?: number;
  midOffset?: number;
}> {
  const revSc = (
    defs: Array<{ id: string; tEntry: number; tExit: number; side: -1 | 1; outerOffset?: number; midOffset?: number }>,
  ) =>
    defs.map((d) => ({
      ...d,
      id: `${d.id}_rev`,
      tEntry: +(1 - d.tExit).toFixed(4),
      tExit: +(1 - d.tEntry).toFixed(4),
      side: (d.side * -1) as -1 | 1,
    }));

  if (planetId === 'chem_vi' || planetId === 'drakonis') {
    return [];
  }
  // Ares IV — mathematically verified ZERO-intersection, wide-median disjoint shortcuts
  if (planetId === 'aegir_ice_canyon') {
    return [
      { id: 'glacius_ac_sc1', tEntry: 0.1, tExit: 0.17, side: 1, outerOffset: 24, midOffset: 34 },
      { id: 'glacius_ac_sc2', tEntry: 0.54, tExit: 0.61, side: -1, outerOffset: 24, midOffset: 34 },
    ];
  }
  if (planetId === 'new_mojave') {
    return [
      { id: 'mars_nm_sc1', tEntry: 0.09, tExit: 0.155, side: 1, outerOffset: 24, midOffset: 34 },
      { id: 'mars_nm_sc2', tEntry: 0.525, tExit: 0.59, side: 1, outerOffset: 24, midOffset: 34 },
    ];
  }
  if (planetId === 'olympus_domes') {
    return [
      { id: 'mars_od_sc1', tEntry: 0.09, tExit: 0.155, side: 1, outerOffset: 24, midOffset: 34 },
      { id: 'mars_od_sc2', tEntry: 0.525, tExit: 0.59, side: 1, outerOffset: 24, midOffset: 34 },
    ];
  }
  if (planetId === 'marineris_rift') {
    return [
      { id: 'mars_mr_sc1', tEntry: 0.09, tExit: 0.155, side: -1, outerOffset: 24, midOffset: 34 },
      { id: 'mars_mr_sc2', tEntry: 0.525, tExit: 0.59, side: 1, outerOffset: 24, midOffset: 34 },
    ];
  }
  if (planetId === 'iron_foundry') {
    return [
      { id: 'mars_if_sc1', tEntry: 0.09, tExit: 0.155, side: 1, outerOffset: 24, midOffset: 34 },
      { id: 'mars_if_sc2', tEntry: 0.525, tExit: 0.59, side: 1, outerOffset: 24, midOffset: 34 },
    ];
  }
  if (planetId === 'elevator_ring') {
    return [
      { id: 'mars_er_sc1', tEntry: 0.09, tExit: 0.155, side: 1, outerOffset: 24, midOffset: 34 },
      { id: 'mars_er_sc2', tEntry: 0.525, tExit: 0.59, side: 1, outerOffset: 24, midOffset: 34 },
    ];
  }
  if (planetId === 'obsidian_core') {
    return [
      { id: 'mars_oc_sc1', tEntry: 0.09, tExit: 0.155, side: 1, outerOffset: 24, midOffset: 34 },
      { id: 'mars_oc_sc2', tEntry: 0.525, tExit: 0.59, side: 1, outerOffset: 24, midOffset: 34 },
    ];
  }
  if (planetId === 'phobos_plains') {
    return [
      { id: 'mars_pp_sc1', tEntry: 0.09, tExit: 0.155, side: 1, outerOffset: 24, midOffset: 34 },
      { id: 'mars_pp_sc2', tEntry: 0.525, tExit: 0.59, side: 1, outerOffset: 24, midOffset: 34 },
    ];
  }
  if (planetId === 'tharsis_frost') {
    return [
      { id: 'mars_tf_sc1', tEntry: 0.09, tExit: 0.155, side: 1, outerOffset: 24, midOffset: 34 },
      { id: 'mars_tf_sc2', tEntry: 0.525, tExit: 0.59, side: 1, outerOffset: 24, midOffset: 34 },
    ];
  }
  if (planetId === 'emerald_corridor') {
    return [
      { id: 'mars_ec_sc1', tEntry: 0.09, tExit: 0.155, side: 1, outerOffset: 24, midOffset: 34 },
      { id: 'mars_ec_sc2', tEntry: 0.525, tExit: 0.59, side: -1, outerOffset: 24, midOffset: 34 },
    ];
  }
  if (planetId === 'caldera_foundry') {
    return [
      { id: 'mars_cf_sc1', tEntry: 0.09, tExit: 0.155, side: 1, outerOffset: 24, midOffset: 34 },
      { id: 'mars_cf_sc2', tEntry: 0.525, tExit: 0.59, side: 1, outerOffset: 24, midOffset: 34 },
    ];
  }
  if (planetId === 'ares_olympus_boss') {
    return [
      { id: 'mars_boss_sc1', tEntry: 0.09, tExit: 0.155, side: 1, outerOffset: 24, midOffset: 34 },
      { id: 'mars_boss_sc2', tEntry: 0.525, tExit: 0.59, side: 1, outerOffset: 24, midOffset: 34 },
    ];
  }
  if (planetId === 'olympus_domes_rev') return revSc(getShortcutDefs('olympus_domes'));
  if (planetId === 'marineris_rift_rev') return revSc(getShortcutDefs('marineris_rift'));
  if (planetId === 'iron_foundry_rev') return revSc(getShortcutDefs('iron_foundry'));
  if (planetId === 'phobos_plains_rev') return revSc(getShortcutDefs('phobos_plains'));
  if (planetId === 'tharsis_frost_rev') return revSc(getShortcutDefs('tharsis_frost'));
  if (planetId.startsWith('kronos_')) {
    if (
      planetId === 'kronos_aurora_belt' ||
      planetId === 'kronos_celestial_arch' ||
      planetId === 'kronos_imperial_crown'
    ) {
      return [
        { id: `${planetId}_sc1`, tEntry: 0.06, tExit: 0.125, side: 1, outerOffset: 38, midOffset: 52 },
        { id: `${planetId}_sc2`, tEntry: 0.46, tExit: 0.525, side: 1, outerOffset: 40, midOffset: 55 },
        { id: `${planetId}_sc3`, tEntry: 0.805, tExit: 0.86, side: 1, outerOffset: 38, midOffset: 52 },
      ];
    }
    if (planetId === 'kronos_monolith_spire' || planetId === 'kronos_cryo_comet') {
      return [
        { id: `${planetId}_sc1`, tEntry: 0.075, tExit: 0.135, side: -1, outerOffset: 38, midOffset: 52 },
        { id: `${planetId}_sc2`, tEntry: 0.5, tExit: 0.57, side: -1, outerOffset: 40, midOffset: 54 },
      ];
    }
    if (planetId === 'kronos_ion_maelstrom' || planetId === 'kronos_lightning_anvil') {
      return [
        { id: `${planetId}_sc1`, tEntry: 0.28, tExit: 0.34, side: -1, outerOffset: 40, midOffset: 54 },
        { id: `${planetId}_sc2`, tEntry: 0.7, tExit: 0.76, side: -1, outerOffset: 40, midOffset: 54 },
      ];
    }
    if (planetId === 'kronos_chrono_rail' || planetId === 'kronos_solar_slingshot') {
      return [
        { id: `${planetId}_sc1`, tEntry: 0.05, tExit: 0.115, side: 1, outerOffset: 42, midOffset: 58 },
        { id: `${planetId}_sc2`, tEntry: 0.29, tExit: 0.355, side: -1, outerOffset: 42, midOffset: 58 },
        { id: `${planetId}_sc3`, tEntry: 0.74, tExit: 0.805, side: -1, outerOffset: 42, midOffset: 58 },
      ];
    }
    if (planetId === 'kronos_dreadnought_yard' || planetId === 'kronos_leviathan_dock') {
      return [
        { id: `${planetId}_sc1`, tEntry: 0.065, tExit: 0.13, side: -1, outerOffset: 38, midOffset: 54 },
        { id: `${planetId}_sc2`, tEntry: 0.63, tExit: 0.695, side: 1, outerOffset: 38, midOffset: 54 },
      ];
    }
    if (planetId === 'kronos_obsidian_prism' || planetId === 'kronos_starlight_vein') {
      return [
        { id: `${planetId}_sc1`, tEntry: 0.08, tExit: 0.14, side: 1, outerOffset: 38, midOffset: 52 },
        { id: `${planetId}_sc2`, tEntry: 0.45, tExit: 0.515, side: -1, outerOffset: 40, midOffset: 54 },
        { id: `${planetId}_sc3`, tEntry: 0.79, tExit: 0.855, side: 1, outerOffset: 38, midOffset: 52 },
      ];
    }
    if (planetId === 'kronos_vortex_stators' || planetId === 'kronos_magma_turbine') {
      return [
        { id: `${planetId}_sc1`, tEntry: 0.3, tExit: 0.365, side: 1, outerOffset: 40, midOffset: 55 },
        { id: `${planetId}_sc2`, tEntry: 0.75, tExit: 0.815, side: 1, outerOffset: 40, midOffset: 55 },
      ];
    }
    if (
      planetId === 'kronos_eclipse_gate' ||
      planetId === 'kronos_nexus_abyss' ||
      planetId === 'kronos_omega_sovereign'
    ) {
      return [
        { id: `${planetId}_sc1`, tEntry: 0.055, tExit: 0.12, side: 1, outerOffset: 42, midOffset: 58 },
        { id: `${planetId}_sc2`, tEntry: 0.43, tExit: 0.495, side: 1, outerOffset: 42, midOffset: 58 },
        { id: `${planetId}_sc3`, tEntry: 0.78, tExit: 0.84, side: -1, outerOffset: 42, midOffset: 58 },
      ];
    }
    return [
      { id: `${planetId}_sc1`, tEntry: 0.08, tExit: 0.145, side: 1, outerOffset: 38, midOffset: 52 },
      { id: `${planetId}_sc2`, tEntry: 0.515, tExit: 0.58, side: 1, outerOffset: 38, midOffset: 52 },
    ];
  }
  if (planetId === 'luna_crater') {
    return [
      { id: 'luna_sc_1', tEntry: 0.16, tExit: 0.26, side: 1 },
    ];
  }
  if (planetId === 'rust_gorge') {
    return [
      { id: 'rust_sc_1', tEntry: 0.15, tExit: 0.25, side: 1 },
      { id: 'rust_sc_2', tEntry: 0.57, tExit: 0.69, side: -1 },
    ];
  }
  if (planetId === 'cryo_spire') {
    return [
      { id: 'cryo_sc_1', tEntry: 0.24, tExit: 0.34, side: 1 },
      { id: 'cryo_sc_2', tEntry: 0.6, tExit: 0.69, side: -1 },
    ];
  }
  if (planetId === 'midnight_glacier') {
    return [
      { id: 'mg_sc_1', tEntry: 0.31, tExit: 0.4, side: 1 },
      { id: 'mg_sc_2', tEntry: 0.66, tExit: 0.76, side: -1 },
    ];
  }
  if (planetId === 'canyon_monolith') {
    return [
      { id: 'cm_sc_1', tEntry: 0.16, tExit: 0.26, side: 1 },
    ];
  }
  if (planetId === 'black_ridge_night') {
    return [
      { id: 'br_sc_1', tEntry: 0.74, tExit: 0.84, side: -1 },
    ];
  }
  if (planetId === 'pine_hollow') {
    return [{ id: 'ph_sc_1', tEntry: 0.22, tExit: 0.32, side: 1 }];
  }
  if (planetId === 'mist_timberline') {
    return [{ id: 'mt_sc_1', tEntry: 0.68, tExit: 0.78, side: -1 }];
  }
  if (planetId === 'saguaro_dunes') {
    return [{ id: 'sd_sc_1', tEntry: 0.38, tExit: 0.49, side: -1 }];
  }
  if (planetId === 'red_dust_storm') {
    return [{ id: 'rds_sc_1', tEntry: 0.51, tExit: 0.62, side: 1 }];
  }
  if (planetId === 'frost_pines') {
    return [{ id: 'fp_sc_1', tEntry: 0.15, tExit: 0.25, side: 1 }];
  }
  if (planetId === 'neon_metropolis') {
    return [{ id: 'nm_sc_1', tEntry: 0.18, tExit: 0.28, side: -1 }];
  }
  if (planetId === 'fog_downtown') {
    return [{ id: 'fd_sc_1', tEntry: 0.72, tExit: 0.82, side: 1 }];
  }
  if (planetId === 'terra_apex_boss') {
    return [
      { id: 'boss_sc_1', tEntry: 0.18, tExit: 0.27, side: 1 },
      { id: 'boss_sc_2', tEntry: 0.58, tExit: 0.67, side: -1 },
    ];
  }
  return [
    { id: 'obs_sc_1', tEntry: 0.14, tExit: 0.25, side: 1 },
    { id: 'obs_sc_2', tEntry: 0.6, tExit: 0.72, side: -1 },
  ];
}

function getRouteChangerDefs(planetId: PlanetId): Array<{
  id: string;
  kind: 'hangar' | 'overpass';
  tEntry: number;
  tExit: number;
  side: -1 | 1;
  outerOffset?: number;
  midOffset?: number;
}> {
  const revRc = (
    defs: Array<{
      id: string;
      kind: 'hangar' | 'overpass';
      tEntry: number;
      tExit: number;
      side: -1 | 1;
      outerOffset?: number;
      midOffset?: number;
    }>,
  ) =>
    defs.map((d) => ({
      ...d,
      id: `${d.id}_rev`,
      tEntry: +(1 - d.tExit).toFixed(4),
      tExit: +(1 - d.tEntry).toFixed(4),
      side: (d.side * -1) as -1 | 1,
    }));

  if (planetId === 'chem_vi') {
    return [
      { id: 'chem_rc_hangar', kind: 'hangar', tEntry: 0.16, tExit: 0.25, side: 1 },
      { id: 'chem_rc_overpass', kind: 'overpass', tEntry: 0.56, tExit: 0.65, side: -1 },
    ];
  }
  if (planetId === 'drakonis') {
    return [
      { id: 'drak_rc_hangar', kind: 'hangar', tEntry: 0.18, tExit: 0.27, side: 1 },
      { id: 'drak_rc_overpass', kind: 'overpass', tEntry: 0.6, tExit: 0.69, side: -1 },
    ];
  }
  if (planetId === 'luna_crater') {
    return [
      { id: 'luna_rc_hangar', kind: 'hangar', tEntry: 0.32, tExit: 0.398, side: 1 },
      { id: 'luna_rc_overpass', kind: 'overpass', tEntry: 0.7, tExit: 0.79, side: -1 },
    ];
  }
  if (planetId === 'luna_citadel_boss') {
    return [
      { id: 'luna_boss_rc1', kind: 'hangar', tEntry: 0.29, tExit: 0.36, side: -1, outerOffset: 24, midOffset: 34 },
      { id: 'luna_boss_rc2', kind: 'overpass', tEntry: 0.62, tExit: 0.7, side: 1, outerOffset: 24, midOffset: 34 },
    ];
  }
  // Ares IV — mathematically verified disjoint route changers with clean rock medians
  if (planetId === 'aegir_ice_canyon') {
    return [
      { id: 'glacius_ac_rc1', kind: 'hangar', tEntry: 0.275, tExit: 0.345, side: 1, outerOffset: 24, midOffset: 34 },
      { id: 'glacius_ac_rc2', kind: 'overpass', tEntry: 0.74, tExit: 0.81, side: 1, outerOffset: 24, midOffset: 34 },
    ];
  }
  if (planetId === 'new_mojave') {
    return [
      { id: 'mars_nm_rc1', kind: 'hangar', tEntry: 0.275, tExit: 0.34, side: 1, outerOffset: 24, midOffset: 34 },
      { id: 'mars_nm_rc2', kind: 'overpass', tEntry: 0.745, tExit: 0.81, side: 1, outerOffset: 24, midOffset: 34 },
    ];
  }
  if (planetId === 'olympus_domes') {
    return [
      { id: 'mars_od_rc1', kind: 'hangar', tEntry: 0.275, tExit: 0.34, side: 1, outerOffset: 24, midOffset: 34 },
      { id: 'mars_od_rc2', kind: 'overpass', tEntry: 0.745, tExit: 0.81, side: 1, outerOffset: 24, midOffset: 34 },
    ];
  }
  if (planetId === 'marineris_rift') {
    return [
      { id: 'mars_mr_rc1', kind: 'hangar', tEntry: 0.275, tExit: 0.34, side: 1, outerOffset: 24, midOffset: 34 },
      { id: 'mars_mr_rc2', kind: 'overpass', tEntry: 0.745, tExit: 0.81, side: 1, outerOffset: 24, midOffset: 34 },
    ];
  }
  if (planetId === 'iron_foundry') {
    return [
      { id: 'mars_if_rc1', kind: 'hangar', tEntry: 0.275, tExit: 0.34, side: -1, outerOffset: 24, midOffset: 34 },
      { id: 'mars_if_rc2', kind: 'overpass', tEntry: 0.745, tExit: 0.81, side: 1, outerOffset: 24, midOffset: 34 },
    ];
  }
  if (planetId === 'elevator_ring') {
    return [
      { id: 'mars_er_rc1', kind: 'hangar', tEntry: 0.275, tExit: 0.34, side: 1, outerOffset: 24, midOffset: 34 },
      { id: 'mars_er_rc2', kind: 'overpass', tEntry: 0.745, tExit: 0.81, side: 1, outerOffset: 24, midOffset: 34 },
    ];
  }
  if (planetId === 'obsidian_core') {
    return [
      { id: 'mars_oc_rc1', kind: 'hangar', tEntry: 0.275, tExit: 0.34, side: 1, outerOffset: 24, midOffset: 34 },
      { id: 'mars_oc_rc2', kind: 'overpass', tEntry: 0.745, tExit: 0.81, side: 1, outerOffset: 24, midOffset: 34 },
    ];
  }
  if (planetId === 'phobos_plains') {
    return [
      { id: 'mars_pp_rc1', kind: 'hangar', tEntry: 0.275, tExit: 0.34, side: 1, outerOffset: 24, midOffset: 34 },
      { id: 'mars_pp_rc2', kind: 'overpass', tEntry: 0.745, tExit: 0.81, side: 1, outerOffset: 24, midOffset: 34 },
    ];
  }
  if (planetId === 'tharsis_frost') {
    return [
      { id: 'mars_tf_rc1', kind: 'hangar', tEntry: 0.275, tExit: 0.34, side: 1, outerOffset: 24, midOffset: 34 },
      { id: 'mars_tf_rc2', kind: 'overpass', tEntry: 0.745, tExit: 0.81, side: -1, outerOffset: 24, midOffset: 34 },
    ];
  }
  if (planetId === 'emerald_corridor') {
    return [
      { id: 'mars_ec_rc1', kind: 'hangar', tEntry: 0.275, tExit: 0.34, side: -1, outerOffset: 24, midOffset: 34 },
      { id: 'mars_ec_rc2', kind: 'overpass', tEntry: 0.745, tExit: 0.81, side: 1, outerOffset: 24, midOffset: 34 },
    ];
  }
  if (planetId === 'caldera_foundry') {
    return [
      { id: 'mars_cf_rc1', kind: 'hangar', tEntry: 0.275, tExit: 0.34, side: 1, outerOffset: 24, midOffset: 34 },
      { id: 'mars_cf_rc2', kind: 'overpass', tEntry: 0.745, tExit: 0.81, side: 1, outerOffset: 24, midOffset: 34 },
    ];
  }
  if (planetId === 'ares_olympus_boss') {
    return [
      { id: 'mars_boss_rc1', kind: 'hangar', tEntry: 0.275, tExit: 0.34, side: -1, outerOffset: 24, midOffset: 34 },
      { id: 'mars_boss_rc2', kind: 'overpass', tEntry: 0.745, tExit: 0.81, side: 1, outerOffset: 24, midOffset: 34 },
    ];
  }
  if (planetId === 'olympus_domes_rev') return revRc(getRouteChangerDefs('olympus_domes'));
  if (planetId === 'marineris_rift_rev') return revRc(getRouteChangerDefs('marineris_rift'));
  if (planetId === 'iron_foundry_rev') return revRc(getRouteChangerDefs('iron_foundry'));
  if (planetId === 'phobos_plains_rev') return revRc(getRouteChangerDefs('phobos_plains'));
  if (planetId === 'tharsis_frost_rev') return revRc(getRouteChangerDefs('tharsis_frost'));
  if (planetId.startsWith('kronos_')) {
    if (
      planetId === 'kronos_aurora_belt' ||
      planetId === 'kronos_celestial_arch' ||
      planetId === 'kronos_imperial_crown'
    ) {
      return [
        { id: `${planetId}_rc1`, kind: 'hangar', tEntry: 0.24, tExit: 0.305, side: -1, outerOffset: 38, midOffset: 52 },
        { id: `${planetId}_rc2`, kind: 'overpass', tEntry: 0.66, tExit: 0.725, side: -1, outerOffset: 40, midOffset: 55 },
      ];
    }
    if (planetId === 'kronos_monolith_spire' || planetId === 'kronos_cryo_comet') {
      return [
        { id: `${planetId}_rc1`, kind: 'overpass', tEntry: 0.25, tExit: 0.32, side: 1, outerOffset: 40, midOffset: 54 },
        { id: `${planetId}_rc2`, kind: 'hangar', tEntry: 0.73, tExit: 0.8, side: 1, outerOffset: 40, midOffset: 54 },
      ];
    }
    if (planetId === 'kronos_ion_maelstrom' || planetId === 'kronos_lightning_anvil') {
      return [
        { id: `${planetId}_rc1`, kind: 'hangar', tEntry: 0.08, tExit: 0.145, side: 1, outerOffset: 38, midOffset: 52 },
        { id: `${planetId}_rc2`, kind: 'overpass', tEntry: 0.49, tExit: 0.555, side: 1, outerOffset: 40, midOffset: 55 },
        { id: `${planetId}_rc3`, kind: 'hangar', tEntry: 0.86, tExit: 0.92, side: 1, outerOffset: 38, midOffset: 52 },
      ];
    }
    if (planetId === 'kronos_chrono_rail' || planetId === 'kronos_solar_slingshot') {
      return [
        { id: `${planetId}_rc1`, kind: 'overpass', tEntry: 0.51, tExit: 0.575, side: 1, outerOffset: 42, midOffset: 58 },
      ];
    }
    if (planetId === 'kronos_dreadnought_yard' || planetId === 'kronos_leviathan_dock') {
      return [
        { id: `${planetId}_rc1`, kind: 'hangar', tEntry: 0.22, tExit: 0.29, side: 1, outerOffset: 38, midOffset: 54 },
        { id: `${planetId}_rc2`, kind: 'overpass', tEntry: 0.44, tExit: 0.51, side: -1, outerOffset: 40, midOffset: 56 },
        { id: `${planetId}_rc3`, kind: 'hangar', tEntry: 0.8, tExit: 0.865, side: -1, outerOffset: 38, midOffset: 54 },
      ];
    }
    if (planetId === 'kronos_obsidian_prism' || planetId === 'kronos_starlight_vein') {
      return [
        { id: `${planetId}_rc1`, kind: 'hangar', tEntry: 0.26, tExit: 0.325, side: -1, outerOffset: 38, midOffset: 52 },
        { id: `${planetId}_rc2`, kind: 'overpass', tEntry: 0.61, tExit: 0.68, side: 1, outerOffset: 40, midOffset: 54 },
      ];
    }
    if (planetId === 'kronos_vortex_stators' || planetId === 'kronos_magma_turbine') {
      return [
        { id: `${planetId}_rc1`, kind: 'overpass', tEntry: 0.09, tExit: 0.155, side: -1, outerOffset: 40, midOffset: 54 },
        { id: `${planetId}_rc2`, kind: 'hangar', tEntry: 0.54, tExit: 0.605, side: -1, outerOffset: 40, midOffset: 54 },
      ];
    }
    if (
      planetId === 'kronos_eclipse_gate' ||
      planetId === 'kronos_nexus_abyss' ||
      planetId === 'kronos_omega_sovereign'
    ) {
      return [
        { id: `${planetId}_rc1`, kind: 'hangar', tEntry: 0.23, tExit: 0.3, side: -1, outerOffset: 42, midOffset: 58 },
        { id: `${planetId}_rc2`, kind: 'overpass', tEntry: 0.6, tExit: 0.67, side: -1, outerOffset: 42, midOffset: 58 },
      ];
    }
    return [
      { id: `${planetId}_rc1`, kind: 'hangar', tEntry: 0.27, tExit: 0.335, side: -1, outerOffset: 38, midOffset: 52 },
      { id: `${planetId}_rc2`, kind: 'overpass', tEntry: 0.745, tExit: 0.81, side: -1, outerOffset: 38, midOffset: 52 },
    ];
  }
  if (planetId === 'rust_gorge') {
    return [
      { id: 'rust_rc_hangar', kind: 'hangar', tEntry: 0.352, tExit: 0.442, side: 1 },
      { id: 'rust_rc_overpass', kind: 'overpass', tEntry: 0.81, tExit: 0.895, side: -1 },
    ];
  }
  if (planetId === 'cryo_spire') {
    return [
      { id: 'cryo_rc_hangar', kind: 'hangar', tEntry: 0.075, tExit: 0.165, side: 1 },
      { id: 'cryo_rc_overpass', kind: 'overpass', tEntry: 0.455, tExit: 0.54, side: -1 },
    ];
  }
  if (planetId === 'midnight_glacier') {
    return [
      { id: 'mg_rc_hangar', kind: 'hangar', tEntry: 0.46, tExit: 0.545, side: 1 },
      { id: 'mg_rc_overpass', kind: 'overpass', tEntry: 0.835, tExit: 0.925, side: -1 },
    ];
  }
  if (planetId === 'canyon_monolith') {
    return [
      { id: 'cm_rc_hangar', kind: 'hangar', tEntry: 0.29, tExit: 0.39, side: -1 },
      { id: 'cm_rc_overpass', kind: 'overpass', tEntry: 0.71, tExit: 0.81, side: 1 },
    ];
  }
  if (planetId === 'black_ridge_night') {
    return [
      { id: 'br_rc_hangar', kind: 'hangar', tEntry: 0.19, tExit: 0.29, side: -1 },
      { id: 'br_rc_overpass', kind: 'overpass', tEntry: 0.61, tExit: 0.71, side: 1 },
    ];
  }
  if (planetId === 'pine_hollow') {
    return [
      { id: 'ph_rc_hangar', kind: 'hangar', tEntry: 0.4, tExit: 0.5, side: -1 },
      { id: 'ph_rc_overpass', kind: 'overpass', tEntry: 0.78, tExit: 0.88, side: 1 },
    ];
  }
  if (planetId === 'mist_timberline') {
    return [
      { id: 'mt_rc_hangar', kind: 'hangar', tEntry: 0.12, tExit: 0.22, side: -1 },
      { id: 'mt_rc_overpass', kind: 'overpass', tEntry: 0.5, tExit: 0.6, side: 1 },
    ];
  }
  if (planetId === 'saguaro_dunes') {
    return [
      { id: 'sd_rc_hangar', kind: 'hangar', tEntry: 0.15, tExit: 0.25, side: 1 },
      { id: 'sd_rc_overpass', kind: 'overpass', tEntry: 0.7, tExit: 0.8, side: -1 },
    ];
  }
  if (planetId === 'red_dust_storm') {
    return [
      { id: 'rds_rc_hangar', kind: 'hangar', tEntry: 0.2, tExit: 0.3, side: 1 },
      { id: 'rds_rc_overpass', kind: 'overpass', tEntry: 0.75, tExit: 0.85, side: -1 },
    ];
  }
  if (planetId === 'frost_pines') {
    return [
      { id: 'fp_rc_hangar', kind: 'hangar', tEntry: 0.34, tExit: 0.44, side: -1 },
      { id: 'fp_rc_overpass', kind: 'overpass', tEntry: 0.81, tExit: 0.9, side: 1 },
    ];
  }
  if (planetId === 'neon_metropolis') {
    return [
      { id: 'nm_rc_hangar', kind: 'hangar', tEntry: 0.49, tExit: 0.59, side: 1 },
      { id: 'nm_rc_overpass', kind: 'overpass', tEntry: 0.87, tExit: 0.95, side: -1 },
    ];
  }
  if (planetId === 'fog_downtown') {
    return [
      { id: 'fd_rc_hangar', kind: 'hangar', tEntry: 0.05, tExit: 0.13, side: 1 },
      { id: 'fd_rc_overpass', kind: 'overpass', tEntry: 0.41, tExit: 0.51, side: -1 },
    ];
  }
  if (planetId === 'terra_apex_boss') {
    return [
      { id: 'boss_rc_hangar', kind: 'hangar', tEntry: 0.31, tExit: 0.41, side: -1 },
      { id: 'boss_rc_overpass', kind: 'overpass', tEntry: 0.71, tExit: 0.79, side: 1 },
    ];
  }
  return [
    { id: 'obs_rc_hangar', kind: 'hangar', tEntry: 0.315, tExit: 0.42, side: 1 },
    { id: 'obs_rc_overpass', kind: 'overpass', tEntry: 0.83, tExit: 0.915, side: -1 },
  ];
}

function buildShortcutCurve(
  getSample: (t: number) => TrackSample,
  def: { tEntry: number; tExit: number; side: -1 | 1; outerOffset?: number; midOffset?: number },
): THREE.CatmullRomCurve3 {
  const sIn = getSample(def.tEntry);
  const sMid = getSample((def.tEntry + def.tExit) * 0.5);
  const sOut = getSample(def.tExit);
  const outerOff = def.outerOffset ?? 16;
  const midOff = def.midOffset ?? 22;

  const pIn = new THREE.Vector3(
    sIn.x + sIn.nx * def.side * (sIn.halfWidth * 0.38),
    sIn.y + Math.sin(sIn.bankAngle) * def.side * (sIn.halfWidth * 0.38),
    sIn.z + sIn.nz * def.side * (sIn.halfWidth * 0.38),
  );
  const pOut = new THREE.Vector3(
    sOut.x + sOut.nx * def.side * (sOut.halfWidth * 0.38),
    sOut.y + Math.sin(sOut.bankAngle) * def.side * (sOut.halfWidth * 0.38),
    sOut.z + sOut.nz * def.side * (sOut.halfWidth * 0.38),
  );

  const p1 = pIn
    .clone()
    .add(new THREE.Vector3(sIn.tx * 24 + sIn.nx * def.side * outerOff, sIn.ty * 6, sIn.tz * 24 + sIn.nz * def.side * outerOff));
  const p3 = pOut
    .clone()
    .add(
      new THREE.Vector3(-sOut.tx * 24 + sOut.nx * def.side * outerOff, -sOut.ty * 6, -sOut.tz * 24 + sOut.nz * def.side * outerOff),
    );
  const pMid = new THREE.Vector3(
    (p1.x + p3.x) * 0.5 + sMid.nx * def.side * midOff,
    (sIn.y + sOut.y) * 0.5 + 1.2,
    (p1.z + p3.z) * 0.5 + sMid.nz * def.side * midOff,
  );

  return new THREE.CatmullRomCurve3([pIn, p1, pMid, p3, pOut], false, 'catmullrom', 0.5);
}

const previewCache = new Map<PlanetId, PlanetTrackPreview>();

export function getPlanetTrackPreview(planetId: PlanetId): PlanetTrackPreview {
  const cached = previewCache.get(planetId);
  if (cached) return cached;

  const curve = new THREE.CatmullRomCurve3(getControlPoints(planetId), true, 'catmullrom', 0.5);
  const widthSectors = getWidthSectors(planetId);
  const count = 240;
  const samples: TrackSample[] = [];
  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;

  for (let i = 0; i < count; i++) {
    const t = i / count;
    const p = curve.getPointAt(t);
    const tan = curve.getTangentAt(t).normalize();
    const lenXZ = Math.hypot(tan.x, tan.z) || 1;
    const nx = -(tan.z / lenXZ);
    const nz = tan.x / lenXZ;
    const { halfWidth, lanes } = evalWidthAtT(widthSectors, t);
    samples.push({
      t,
      x: p.x,
      y: p.y,
      z: p.z,
      tx: tan.x,
      ty: tan.y,
      tz: tan.z,
      nx,
      nz,
      bankAngle: 0,
      halfWidth,
      lanes,
    });
    if (p.x < minX) minX = p.x;
    if (p.x > maxX) maxX = p.x;
    if (p.z < minZ) minZ = p.z;
    if (p.z > maxZ) maxZ = p.z;
    if (p.y < minY) minY = p.y;
    if (p.y > maxY) maxY = p.y;
  }

  const getSample = (t: number): TrackSample => {
    const tw = ((t % 1) + 1) % 1;
    return samples[Math.floor(tw * count) % count];
  };

  const scDefs = getShortcutDefs(planetId);
  const shortcutPolys: THREE.Vector3[][] = scDefs.map((def) => {
    const scCurve = buildShortcutCurve(getSample, def);
    const pts: THREE.Vector3[] = [];
    for (let k = 0; k <= 24; k++) {
      const pt = scCurve.getPointAt(k / 24);
      pts.push(pt);
      if (pt.x < minX) minX = pt.x;
      if (pt.x > maxX) maxX = pt.x;
      if (pt.z < minZ) minZ = pt.z;
      if (pt.z > maxZ) maxZ = pt.z;
    }
    return pts;
  });

  const pad = 14;
  minX -= pad;
  maxX += pad;
  minZ -= pad;
  maxZ += pad;

  const spanX = Math.max(1, maxX - minX);
  const spanZ = Math.max(1, maxZ - minZ);
  const scale = Math.min(84 / spanX, 48 / spanZ);
  const cx = (minX + maxX) * 0.5;
  const cz = (minZ + maxZ) * 0.5;
  const toSvg = (x: number, z: number) => ({
    x: 50 + (x - cx) * scale,
    y: 31 + (z - cz) * scale,
  });

  const mainSvgPts = samples
    .filter((_, idx) => idx % 2 === 0)
    .map((s) => {
      const pt = toSvg(s.x, s.z);
      return `${pt.x.toFixed(1)},${pt.y.toFixed(1)}`;
    });

  // Variable lane-width sector ribbons
  const sectorPaths: Array<{ path: string; lanes: 2 | 3 | 4 }> = [];
  let curLanes = samples[0].lanes;
  let segPts: string[] = [];
  for (let i = 0; i <= count; i++) {
    const s = samples[i % count];
    const pt = toSvg(s.x, s.z);
    const coord = `${pt.x.toFixed(1)},${pt.y.toFixed(1)}`;
    segPts.push(coord);
    if (s.lanes !== curLanes || i === count) {
      if (segPts.length >= 2) {
        sectorPaths.push({ path: `M ${segPts.join(' L ')}`, lanes: curLanes });
      }
      curLanes = s.lanes;
      segPts = [coord];
    }
  }

  const shortcutPaths = shortcutPolys.map((poly) => {
    const pts = poly.map((p) => {
      const pt = toSvg(p.x, p.z);
      return `${pt.x.toFixed(1)},${pt.y.toFixed(1)}`;
    });
    return `M ${pts.join(' L ')}`;
  });

  const gapDefs = getRoadGapDefs(planetId);
  const gapPaths = gapDefs.map((g) => {
    const pts: string[] = [];
    for (let k = 0; k <= 6; k++) {
      const s = getSample(THREE.MathUtils.lerp(g.tStart, g.tEnd, k / 6));
      const pt = toSvg(s.x, s.z);
      pts.push(`${pt.x.toFixed(1)},${pt.y.toFixed(1)}`);
    }
    return { path: `M ${pts.join(' L ')}`, kind: g.kind };
  });

  const colDefs = getCollapsingDefs(planetId);
  const collapsingPaths = colDefs.map((c) => {
    const pts: string[] = [];
    for (let k = 0; k <= 6; k++) {
      const s = getSample(THREE.MathUtils.lerp(c.tStart, c.tEnd, k / 6));
      const pt = toSvg(s.x, s.z);
      pts.push(`${pt.x.toFixed(1)},${pt.y.toFixed(1)}`);
    }
    return `M ${pts.join(' L ')}`;
  });

  const s0 = samples[0];
  const pA = toSvg(s0.x - s0.nx * s0.halfWidth * 1.1, s0.z - s0.nz * s0.halfWidth * 1.1);
  const pB = toSvg(s0.x + s0.nx * s0.halfWidth * 1.1, s0.z + s0.nz * s0.halfWidth * 1.1);

  const layout = getFeatureLayout(planetId);
  const preview: PlanetTrackPreview = {
    path: `M ${mainSvgPts.join(' L ')} Z`,
    sectorPaths,
    shortcutPaths,
    gapPaths,
    collapsingPaths,
    startLine: {
      x1: Number(pA.x.toFixed(1)),
      y1: Number(pA.y.toFixed(1)),
      x2: Number(pB.x.toFixed(1)),
      y2: Number(pB.y.toFixed(1)),
    },
    minAlt: Math.round(minY),
    maxAlt: Math.round(maxY),
    ramps: layout.ramps.length,
    boosts: layout.boosts.length,
    shortcutsCount: scDefs.length,
    gapsCount: gapDefs.length,
    collapsingCount: colDefs.length,
  };
  previewCache.set(planetId, preview);
  return preview;
}

export class RaceTrack {
  public group = new THREE.Group();
  public samples: TrackSample[] = [];
  public ramps: JumpRamp[] = [];
  public boostPads: BoostPad[] = [];
  public repulsorStrips: RepulsorStrip[] = [];
  public hazards: OilHazard[] = [];
  public pickups: TrackPickup[] = [];
  public destructibles: DestructibleBarrel[] = [];
  public timedHazards: TimedHazard[] = [];
  public occluders: OccluderProp[] = [];
  public roadGaps: RoadGap[] = [];
  public collapsingSpecs: CollapsingSegmentSpec[] = [];
  public shortcuts: ShortcutBranch[] = [];
  public blockedMainSegments: Array<{
    id: string;
    tStart: number;
    tEnd: number;
    detourId: string;
    redirectSide: -1 | 1;
  }> = [];
  public shortcutMinimapPaths: string[] = [];
  private shortcutMeshGroups = new Map<string, THREE.Group>();
  public totalLength = 0;

  public minimapPath = '';
  public roadMesh: THREE.Mesh | null = null;
  public curbMesh: THREE.Mesh | null = null;
  public terrainMesh: THREE.Mesh | null = null;
  public streetLampLights: StreetLampLightData[] = [];
  public lensLightNodes: LensLightNode[] = [];
  private foundations: RoadsideFoundationManager | null = null;
  private foundationEnv: RoadsideFoundationEnv | null = null;
  private disposed = false;
  private isMarsCanyonFloor = false;
  private minX = -240;
  private maxX = 240;
  private minZ = -240;
  private maxZ = 240;

  private ownedTextures: THREE.Texture[] = [];
  private sharedDisposableGeos: THREE.BufferGeometry[] = [];
  private sharedDisposableMats: THREE.Material[] = [];
  private ventRotors: THREE.Group[] = [];
  private blinkingBeacons: THREE.Mesh[] = [];
  private hazardStrobes: Array<{
    coreMat: THREE.MeshBasicMaterial;
    lensMat: THREE.MeshPhysicalMaterial;
    phase: number;
    isAmber: boolean;
  }> = [];
  private railReflectorUniforms: {
    uPlayerPos: { value: THREE.Vector3 };
    uPlayerFwd: { value: THREE.Vector2 };
  } | null = null;
  private generatorCores: THREE.Mesh[] = [];
  private animatedBoostTexture: THREE.Texture | null = null;
  private animatedBoostMat: THREE.MeshBasicMaterial | null = null;
  private boostPhaseMats: THREE.MeshStandardMaterial[] = [];
  private repulsorPhaseMats: THREE.MeshStandardMaterial[] = [];
  private rampPhaseMats: THREE.MeshStandardMaterial[] = [];
  private boostGlowMat: THREE.MeshBasicMaterial | null = null;
  private repulsorGlowMat: THREE.MeshBasicMaterial | null = null;
  private rampLipGlowMat: THREE.MeshBasicMaterial | null = null;
  private chevronAssets: {
    boostBladeGeo: THREE.BufferGeometry;
    boostCradleGeo: THREE.BufferGeometry;
    boostGlowGeo: THREE.BufferGeometry;
    repBladeGeo: THREE.BufferGeometry;
    repCradleGeo: THREE.BufferGeometry;
    repGlowGeo: THREE.BufferGeometry;
    rampBladeGeo: THREE.BufferGeometry;
    rampCradleGeo: THREE.BufferGeometry;
    gapBladeGeo: THREE.BufferGeometry;
    gapCradleGeo: THREE.BufferGeometry;
    housingMat: THREE.MeshStandardMaterial;
    tabMat: THREE.MeshStandardMaterial;
    tabGeo: THREE.BufferGeometry;
    tabPipBoostGeo: THREE.BufferGeometry;
    tabPipBoostMat: THREE.MeshBasicMaterial;
    tabPipRepMat: THREE.MeshBasicMaterial;
    glowPlaneMat: THREE.MeshBasicMaterial;
    repGlowPlaneMat: THREE.MeshBasicMaterial;
    rampLipHaloGeo: THREE.BufferGeometry;
    rampLipHaloMat: THREE.MeshBasicMaterial;
  } | null = null;
  private cloudLayer: THREE.Group | null = null;
  private weatherParticles: THREE.Points | null = null;
  private weatherKind: 'none' | 'blizzard' | 'sandstorm' = 'none';
  private mistLayer: THREE.Group | null = null;
  private mistShaderUniforms: { uTime: { value: number } } | null = null;
  private heavyFogLayer: THREE.Group | null = null;
  private heavyFogUniforms: { uTime: { value: number } } | null = null;
  private fogElevationProfile = {
    minY: 0,
    midY: 0,
    maxY: 0,
    spanY: 1,
    isFoggy: false,
    isHeavyFogTrack: false,
  };
  private orbitalRingGroup: THREE.Group | null = null;
  private orbitalShuttlesGroup: THREE.Group | null = null;
  private shipAudioAnchors: Array<{ obj: THREE.Object3D; maxRange: number; gainScale: number }> = [];
  private kronosRotors: THREE.Group[] = [];
  private kronosLightningBolts: THREE.Mesh[] = [];
  private worldScale = 1;

  public getShipAudioAnchors(): ReadonlyArray<{ obj: THREE.Object3D; maxRange: number; gainScale: number }> {
    return this.shipAudioAnchors;
  }

  public getFogElevationProfile(): {
    minY: number;
    midY: number;
    maxY: number;
    spanY: number;
    isFoggy: boolean;
    isHeavyFogTrack: boolean;
  } {
    return this.fogElevationProfile;
  }

  constructor(planet: PlanetConfig, textures: ProceduralTextures) {
    this.isMarsCanyonFloor =
      planet.envBiome === 'mars_dustsea' ||
      planet.id === 'new_mojave' ||
      planet.id === 'aegir_ice_canyon';
    const controlPts = getControlPoints(planet.id);
    const curve = new THREE.CatmullRomCurve3(controlPts, true, 'catmullrom', 0.5);
    this.totalLength = curve.getLength();

    let minX = Infinity;
    let maxX = -Infinity;
    let minZ = Infinity;
    let maxZ = -Infinity;

    const widthSectors = getWidthSectors(planet.id);
    const gapDefsForWidth = getRoadGapDefs(planet.id);
    for (let i = 0; i < TRACK_SAMPLES; i++) {
      const t = i / TRACK_SAMPLES;
      const pos = curve.getPointAt(t);
      const tan = curve.getTangentAt(t).normalize();
      const lenXZ = Math.hypot(tan.x, tan.z) || 1;
      const txz = tan.x / lenXZ;
      const tzz = tan.z / lenXZ;
      const nx = -tzz;
      const nz = txz;

      const nextTan = curve.getTangentAt((t + 0.01) % 1).normalize();
      const crossY = tan.x * nextTan.z - tan.z * nextTan.x;
      const bankAngle = THREE.MathUtils.clamp(crossY * 2.2, -0.2, 0.2);
      let { halfWidth, lanes } = evalWidthAtT(widthSectors, t);

      // Smoothly ensure every road gap has a wide 4-lane approach/landing deck so players can line up ramps or dodge cleanly
      for (const gd of gapDefsForWidth) {
        const startPad = 0.028;
        const endPad = 0.024;
        const blendSpan = 0.016;
        const dStart = ((gd.tStart - startPad - t + 1.5) % 1) - 0.5;
        const dEnd = ((t - (gd.tEnd + endPad) + 1.5) % 1) - 0.5;
        const inside =
          dStart <= 0 && dEnd <= 0;
        let widenAlpha = inside ? 1 : 0;
        if (!inside) {
          if (dStart > 0 && dStart < blendSpan) {
            const u = 1 - dStart / blendSpan;
            widenAlpha = Math.max(widenAlpha, u * u * (3 - 2 * u));
          } else if (dEnd > 0 && dEnd < blendSpan) {
            const u = 1 - dEnd / blendSpan;
            widenAlpha = Math.max(widenAlpha, u * u * (3 - 2 * u));
          }
        }
        if (widenAlpha > 0) {
          const targetHw = Math.max(halfWidth, 13.6);
          halfWidth = THREE.MathUtils.lerp(halfWidth, targetHw, widenAlpha);
          if (widenAlpha > 0.45) lanes = 4;
        }
      }

      this.samples.push({
        t,
        x: pos.x,
        y: pos.y,
        z: pos.z,
        tx: tan.x,
        ty: tan.y,
        tz: tan.z,
        nx,
        nz,
        bankAngle,
        halfWidth,
        lanes,
      });

      if (pos.x < minX) minX = pos.x;
      if (pos.x > maxX) maxX = pos.x;
      if (pos.z < minZ) minZ = pos.z;
      if (pos.z > maxZ) maxZ = pos.z;
    }

    const pad = 28;
    this.minX = minX - pad;
    this.maxX = maxX + pad;
    this.minZ = minZ - pad;
    this.maxZ = maxZ + pad;
    const maxAbsExtent = Math.max(
      Math.abs(minX),
      Math.abs(maxX),
      Math.abs(minZ),
      Math.abs(maxZ),
    );
    this.worldScale = THREE.MathUtils.clamp(maxAbsExtent / 245, 1, 4.2);

    this.initGapsCollapsingAndShortcuts(planet);

    const pathPts = this.samples
      .filter((_, idx) => idx % 8 === 0)
      .map((s) => {
        const m = this.worldToMinimap(s.x, s.z);
        return `${m.x.toFixed(1)},${m.y.toFixed(1)}`;
      });
    this.minimapPath = `M ${pathPts.join(' L ')} Z`;

    this.buildSkyAndHorizon(planet, textures);
    this.buildSculptedTerrain(planet, textures);
    this.buildTrackRibbonAndCurbs(planet, textures);
    this.buildGapDecorAndLaunchLips(planet, textures);
    this.buildShortcuts(planet, textures);
    this.buildViaductPiers(planet, textures);
    this.buildCornerChevronsAndShoulders(planet, textures);
    this.buildStartGantry(planet, textures);
    this.buildFeatures(planet, textures);
    this.buildDetailedScenery(planet, textures);
    this.foundations?.flush();
  }

  private initGapsCollapsingAndShortcuts(planet: PlanetConfig): void {
    const gapDefs = getRoadGapDefs(planet.id);
    for (const gd of gapDefs) {
      const tCenter = (gd.tStart + gd.tEnd) * 0.5;
      const sc = this.getSampleAtT(tCenter);
      this.roadGaps.push({
        id: gd.id,
        tStart: gd.tStart,
        tEnd: gd.tEnd,
        tCenter,
        kind: gd.kind,
        hasLaunchRamp: gd.hasLaunchRamp,
        x: sc.x,
        y: sc.y,
        z: sc.z,
      });
    }

    const colDefs = getCollapsingDefs(planet.id);
    const n = this.samples.length;
    for (const cd of colDefs) {
      const idxStart = Math.max(0, Math.min(n - 1, Math.round(cd.tStart * n)));
      const idxEnd = Math.max(0, Math.min(n - 1, Math.round(cd.tEnd * n)));
      const s0 = this.samples[idxStart];
      const s1 = this.samples[idxEnd];
      const tCenter = (cd.tStart + cd.tEnd) * 0.5;
      const sc = this.getSampleAtT(tCenter);
      const b0 = Math.sin(s0.bankAngle) * s0.halfWidth;
      const b1 = Math.sin(s1.bankAngle) * s1.halfWidth;
      const length = Math.hypot(s1.x - s0.x, s1.y - s0.y, s1.z - s0.z) || 12;

      const curbWidth = 1.3;
      const curbHeight = 0.28;
      const slices: NonNullable<CollapsingSegmentSpec['slices']> = [];
      const pushSlice = (sampleIdx: number, tVal: number) => {
        const s = this.samples[sampleIdx % n];
        const hw = s.halfWidth;
        const bSin = Math.sin(s.bankAngle);
        const railOff = hw + curbWidth;
        const outBank = bSin * railOff;
        slices.push({
          t: tVal,
          left: [s.x - s.nx * hw, s.y - bSin * hw, s.z - s.nz * hw],
          right: [s.x + s.nx * hw, s.y + bSin * hw, s.z + s.nz * hw],
          curbLeft: [s.x - s.nx * railOff, s.y - outBank + curbHeight, s.z - s.nz * railOff],
          curbRight: [s.x + s.nx * railOff, s.y + outBank + curbHeight, s.z + s.nz * railOff],
        });
      };
      if (idxEnd >= idxStart) {
        for (let si = idxStart; si <= idxEnd; si++) {
          pushSlice(si, si / n);
        }
      } else {
        for (let si = idxStart; si < n; si++) pushSlice(si, si / n);
        for (let si = 0; si <= idxEnd; si++) pushSlice(si, 1 + si / n);
      }

      this.collapsingSpecs.push({
        id: cd.id,
        tStart: cd.tStart,
        tEnd: cd.tEnd,
        tCenter,
        x: sc.x,
        y: sc.y,
        z: sc.z,
        tx: sc.tx,
        ty: sc.ty,
        tz: sc.tz,
        nx: sc.nx,
        nz: sc.nz,
        bankAngle: sc.bankAngle,
        width: sc.halfWidth * 2,
        length,
        corners: {
          startLeft: [s0.x - s0.nx * s0.halfWidth, s0.y - b0, s0.z - s0.nz * s0.halfWidth],
          startRight: [s0.x + s0.nx * s0.halfWidth, s0.y + b0, s0.z + s0.nz * s0.halfWidth],
          endLeft: [s1.x - s1.nx * s1.halfWidth, s1.y - b1, s1.z - s1.nz * s1.halfWidth],
          endRight: [s1.x + s1.nx * s1.halfWidth, s1.y + b1, s1.z + s1.nz * s1.halfWidth],
        },
        slices,
      });
    }

    const allBranchDefs: Array<{
      id: string;
      tEntry: number;
      tExit: number;
      side: -1 | 1;
      outerOffset?: number;
      midOffset?: number;
      isRouteChanger: boolean;
      routeChangerKind?: 'hangar' | 'overpass';
    }> = [
      ...getShortcutDefs(planet.id).map((d) => ({ ...d, isRouteChanger: false })),
      ...getRouteChangerDefs(planet.id).map((d) => ({
        id: d.id,
        tEntry: d.tEntry,
        tExit: d.tExit,
        side: d.side,
        outerOffset: d.outerOffset,
        midOffset: d.midOffset,
        isRouteChanger: true,
        routeChangerKind: d.kind,
      })),
    ];

    const scHalfWidth = 6.2;
    for (const def of allBranchDefs) {
      const scCurve = buildShortcutCurve((t) => this.getSampleAtT(t), def);
      const scCount = 68;
      const scSamples: TrackSample[] = [];
      for (let k = 0; k < scCount; k++) {
        const u = k / (scCount - 1);
        const pt = scCurve.getPointAt(u);
        const tan = scCurve.getTangentAt(u).normalize();
        const lxz = Math.hypot(tan.x, tan.z) || 1;
        const nx = -(tan.z / lxz);
        const nz = tan.x / lxz;
        const nextTan = scCurve.getTangentAt(Math.min(1, u + 0.02)).normalize();
        const crossY = tan.x * nextTan.z - tan.z * nextTan.x;
        const bankAngle = THREE.MathUtils.clamp(crossY * 1.4, -0.14, 0.14);
        scSamples.push({
          t: THREE.MathUtils.lerp(def.tEntry, def.tExit, u),
          x: pt.x,
          y: pt.y,
          z: pt.z,
          tx: tan.x,
          ty: tan.y,
          tz: tan.z,
          nx,
          nz,
          bankAngle,
          halfWidth: scHalfWidth,
          lanes: 2,
        });
        if (pt.x - 16 < this.minX) this.minX = pt.x - 16;
        if (pt.x + 16 > this.maxX) this.maxX = pt.x + 16;
        if (pt.z - 16 < this.minZ) this.minZ = pt.z - 16;
        if (pt.z + 16 > this.maxZ) this.maxZ = pt.z + 16;
      }

      this.shortcuts.push({
        id: def.id,
        side: def.side,
        tEntry: def.tEntry,
        tExit: def.tExit,
        halfWidth: scHalfWidth,
        samples: scSamples,
        length: scCurve.getLength(),
        isRouteChanger: def.isRouteChanger,
        routeChangerKind: def.routeChangerKind,
        unlocked: !def.isRouteChanger,
      });
    }

    this.refreshShortcutMinimapPaths();
  }

  public refreshShortcutMinimapPaths(): void {
    // Build shortcut minimap paths after unified bounding box (minX..maxZ) includes all shortcuts
    this.shortcutMinimapPaths = this.shortcuts
      .filter((sc) => sc.unlocked !== false)
      .map((sc) => {
        const miniPts = sc.samples
          .filter((_, idx) => idx % 4 === 0 || idx === sc.samples.length - 1)
          .map((s) => {
            const m = this.worldToMinimap(s.x, s.z);
            return `${m.x.toFixed(1)},${m.y.toFixed(1)}`;
          });
        return `M ${miniPts.join(' L ')}`;
      });
  }

  public revealShortcutMesh(id: string): void {
    const grp = this.shortcutMeshGroups.get(id);
    if (grp) grp.visible = true;
  }

  public unlockRouteChangerBranch(id: string): ShortcutBranch | null {
    const sc = this.shortcuts.find((item) => item.id === id);
    if (!sc) return null;
    const isMajorCollapse = MAJOR_COLLAPSE_IDS.has(id);
    if (sc.unlocked !== true) {
      sc.unlocked = true;
      if (!isMajorCollapse) {
        this.revealShortcutMesh(id);
      }
      this.refreshShortcutMinimapPaths();

      // Register launch ramp physics inside breached hangar or collapsed overpass bypass
      const rampIdx = sc.routeChangerKind === 'hangar' ? 18 : 5;
      const sRamp = sc.samples[Math.min(sc.samples.length - 1, rampIdx)];
      if (sRamp) {
        this.ramps.push({
          t: sRamp.t,
          x: sRamp.x,
          y: sRamp.y,
          z: sRamp.z,
          tx: sRamp.tx,
          tz: sRamp.tz,
          mesh: new THREE.Group(),
        });
      }
      // Permanent dynamic main-road collapse across all 4 boss planets (Terra skyscraper,
      // Luna-IX orbital solar relay, Ares IV volcanic basalt cliff, Kronos-V orbital station):
      if (isMajorCollapse) {
        if (!this.blockedMainSegments.some((b) => b.id === id)) {
          this.blockedMainSegments.push({
            id,
            tStart: Math.min(0.99, sc.tEntry + 0.008),
            tEnd: Math.max(sc.tEntry + 0.012, sc.tExit - 0.008),
            detourId: sc.id,
            redirectSide: sc.side,
          });
        }
      }
    }
    return sc;
  }

  public getBlockedMainSegmentAtT(t: number): {
    id: string;
    tStart: number;
    tEnd: number;
    detourId: string;
    redirectSide: -1 | 1;
  } | null {
    for (let i = 0; i < this.blockedMainSegments.length; i++) {
      const b = this.blockedMainSegments[i];
      if (t >= b.tStart && t <= b.tEnd) return b;
    }
    return null;
  }

  private static makeSculptedChevronGeometry(
    width: number,
    length: number,
    thickness: number,
    height: number,
  ): THREE.ExtrudeGeometry {
    const hw = width * 0.5;
    const hl = length * 0.5;
    const bevel = Math.min(0.009, height * 0.45);
    // Drawn in XY pointing strictly toward +Y (tip at +hl, swept wings at -hl)
    const s = new THREE.Shape();
    s.moveTo(0, hl);
    s.lineTo(hw, -hl + thickness * 0.62);
    s.lineTo(hw - thickness * 0.64, -hl);
    s.lineTo(0, hl - thickness * 1.18);
    s.lineTo(-(hw - thickness * 0.64), -hl);
    s.lineTo(-hw, -hl + thickness * 0.62);
    s.closePath();

    const geo = new THREE.ExtrudeGeometry(s, {
      depth: height,
      bevelEnabled: true,
      bevelThickness: bevel,
      bevelSize: 0.022,
      bevelSegments: 2,
      curveSegments: 1,
    });
    // rotateX(+PI/2): +Y tip -> +Z (forward along track), +Z depth -> -Y
    geo.rotateX(Math.PI / 2);
    // Shift up so bottom sits flat at y = 0 and chamfered top sits at y = height + bevel*2
    geo.translate(0, height + bevel, 0);
    return geo;
  }

  private static makeFeatheredGlowTexture(
    innerColor: string,
    midColor: string,
    outerColor: string,
  ): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 256;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.clearRect(0, 0, 128, 256);
      ctx.save();
      ctx.translate(64, 128);
      ctx.scale(1, 2);
      const grad = ctx.createRadialGradient(0, 0, 4, 0, 0, 62);
      grad.addColorStop(0, innerColor);
      grad.addColorStop(0.42, midColor);
      grad.addColorStop(0.76, outerColor);
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(0, 0, 62, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  private ensureRoadElementAssets() {
    if (this.chevronAssets) return this.chevronAssets;

    const regGeo = <T extends THREE.BufferGeometry>(g: T): T => {
      this.sharedDisposableGeos.push(g);
      return g;
    };
    const regMat = <T extends THREE.Material>(m: T): T => {
      this.sharedDisposableMats.push(m);
      return m;
    };

    const boostBladeGeo = regGeo(RaceTrack.makeSculptedChevronGeometry(3.25, 1.48, 0.44, 0.02));
    const boostCradleGeo = regGeo(RaceTrack.makeSculptedChevronGeometry(3.48, 1.66, 0.58, 0.013));
    const boostGlowGeo = regGeo(new THREE.PlaneGeometry(5.6, 10.6));
    boostGlowGeo.rotateX(-Math.PI / 2);

    const repBladeGeo = regGeo(RaceTrack.makeSculptedChevronGeometry(3.05, 1.32, 0.42, 0.022));
    const repCradleGeo = regGeo(RaceTrack.makeSculptedChevronGeometry(3.28, 1.5, 0.56, 0.014));
    const repGlowGeo = regGeo(new THREE.PlaneGeometry(5.2, 7.8));
    repGlowGeo.rotateX(-Math.PI / 2);

    const rampBladeGeo = regGeo(RaceTrack.makeSculptedChevronGeometry(2.85, 1.34, 0.38, 0.018));
    const rampCradleGeo = regGeo(RaceTrack.makeSculptedChevronGeometry(3.06, 1.5, 0.5, 0.011));
    const gapBladeGeo = regGeo(RaceTrack.makeSculptedChevronGeometry(2.2, 1.18, 0.34, 0.018));
    const gapCradleGeo = regGeo(RaceTrack.makeSculptedChevronGeometry(2.38, 1.32, 0.46, 0.011));

    const tabGeo = regGeo(new THREE.BoxGeometry(0.14, 0.028, 0.86));
    const tabPipBoostGeo = regGeo(new THREE.BoxGeometry(0.055, 0.016, 0.56));

    const housingMat = regMat(
      new THREE.MeshStandardMaterial({
        color: 0x0d131d,
        roughness: 0.34,
        metalness: 0.86,
        envMapIntensity: 1.25,
      }),
    );
    const tabMat = regMat(
      new THREE.MeshStandardMaterial({
        color: 0x1e293b,
        roughness: 0.38,
        metalness: 0.82,
        envMapIntensity: 1.2,
      }),
    );

    // 4-phase sequential LED blade materials (shared across all pads/strips/ramps)
    this.boostPhaseMats = [0, 1, 2, 3].map(() =>
      regMat(
        new THREE.MeshStandardMaterial({
          color: 0x0c4a6e,
          emissive: 0x38bdf8,
          emissiveIntensity: 1.4,
          roughness: 0.16,
          metalness: 0.35,
          envMapIntensity: 1.3,
        }),
      ),
    );
    this.repulsorPhaseMats = [0, 1, 2, 3].map(() =>
      regMat(
        new THREE.MeshStandardMaterial({
          color: 0x4c0519,
          emissive: 0xf43f5e,
          emissiveIntensity: 1.45,
          roughness: 0.18,
          metalness: 0.32,
          envMapIntensity: 1.25,
        }),
      ),
    );
    this.rampPhaseMats = [0, 1, 2, 3].map(() =>
      regMat(
        new THREE.MeshStandardMaterial({
          color: 0x451a03,
          emissive: 0xf59e0b,
          emissiveIntensity: 1.35,
          roughness: 0.18,
          metalness: 0.38,
          envMapIntensity: 1.25,
        }),
      ),
    );

    const boostGlowTex = RaceTrack.makeFeatheredGlowTexture(
      'rgba(56, 189, 248, 0.72)',
      'rgba(14, 165, 233, 0.34)',
      'rgba(2, 132, 199, 0.08)',
    );
    const repGlowTex = RaceTrack.makeFeatheredGlowTexture(
      'rgba(251, 113, 133, 0.78)',
      'rgba(244, 63, 94, 0.38)',
      'rgba(159, 18, 57, 0.09)',
    );
    const rampHaloTex = RaceTrack.makeFeatheredGlowTexture(
      'rgba(254, 240, 138, 0.85)',
      'rgba(245, 158, 11, 0.38)',
      'rgba(180, 83, 9, 0.07)',
    );
    this.ownedTextures.push(boostGlowTex, repGlowTex, rampHaloTex);

    const glowPlaneMat = regMat(
      new THREE.MeshBasicMaterial({
        map: boostGlowTex,
        transparent: true,
        opacity: 0.36,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -1,
      }),
    );
    const repGlowPlaneMat = regMat(
      new THREE.MeshBasicMaterial({
        map: repGlowTex,
        transparent: true,
        opacity: 0.4,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -1,
      }),
    );
    const rampLipHaloMat = regMat(
      new THREE.MeshBasicMaterial({
        map: rampHaloTex,
        transparent: true,
        opacity: 0.56,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    );
    this.boostGlowMat = glowPlaneMat;
    this.repulsorGlowMat = repGlowPlaneMat;
    this.rampLipGlowMat = rampLipHaloMat;

    const tabPipBoostMat = regMat(new THREE.MeshBasicMaterial({ color: 0x38bdf8 }));
    const tabPipRepMat = regMat(new THREE.MeshBasicMaterial({ color: 0xfb7185 }));
    const rampLipHaloGeo = regGeo(new THREE.PlaneGeometry(1, 0.95));
    rampLipHaloGeo.rotateX(-Math.PI / 2);

    this.chevronAssets = {
      boostBladeGeo,
      boostCradleGeo,
      boostGlowGeo,
      repBladeGeo,
      repCradleGeo,
      repGlowGeo,
      rampBladeGeo,
      rampCradleGeo,
      gapBladeGeo,
      gapCradleGeo,
      housingMat,
      tabMat,
      tabGeo,
      tabPipBoostGeo,
      tabPipBoostMat,
      tabPipRepMat,
      glowPlaneMat,
      repGlowPlaneMat,
      rampLipHaloGeo,
      rampLipHaloMat,
    };
    return this.chevronAssets;
  }

  private buildBoostChevronAssembly(scaleX = 1, scaleZ = 1): THREE.Group {
    const a = this.ensureRoadElementAssets();
    const g = new THREE.Group();

    const markShared = (m: THREE.Mesh) => {
      m.userData.sharedGeometry = true;
      m.userData.sharedMaterial = true;
      return m;
    };

    // Soft feathered additive glow pool (zero hard rectangle border)
    const glow = markShared(new THREE.Mesh(a.boostGlowGeo, a.glowPlaneMat));
    glow.position.set(0, 0.015, 0);
    glow.scale.set(scaleX, 1, scaleZ);
    g.add(glow);

    // 4 sculpted beveled chevrons pointing strictly toward +Z (FORWARD)
    const zPositions = [-2.85, -0.95, 0.95, 2.85];
    for (let i = 0; i < 4; i++) {
      const z = zPositions[i] * scaleZ;
      const cradle = markShared(new THREE.Mesh(a.boostCradleGeo, a.housingMat));
      cradle.position.set(0, 0.008, z);
      cradle.scale.set(scaleX, 1, scaleZ);
      const blade = markShared(new THREE.Mesh(a.boostBladeGeo, this.boostPhaseMats[i]));
      blade.position.set(0, 0.021, z);
      blade.scale.set(scaleX, 1, scaleZ);
      g.add(cradle, blade);
    }

    // Ultra-low-profile brushed titanium corner anchor tabs (no blocky side walls)
    const xTab = 2.08 * scaleX;
    const zEnds = [-3.05 * scaleZ, 3.05 * scaleZ];
    for (const sx of [-xTab, xTab]) {
      for (const sz of zEnds) {
        const tab = markShared(new THREE.Mesh(a.tabGeo, a.tabMat));
        tab.position.set(sx, 0.014, sz);
        const pip = markShared(new THREE.Mesh(a.tabPipBoostGeo, a.tabPipBoostMat));
        pip.position.set(sx, 0.028, sz);
        g.add(tab, pip);
      }
    }
    return g;
  }

  private buildRepulsorChevronAssembly(): THREE.Group {
    const a = this.ensureRoadElementAssets();
    const g = new THREE.Group();

    const markShared = (m: THREE.Mesh) => {
      m.userData.sharedGeometry = true;
      m.userData.sharedMaterial = true;
      return m;
    };

    // Soft feathered crimson asphalt glow pool (zero opaque maroon rectangle)
    const glow = markShared(new THREE.Mesh(a.repGlowGeo, a.repGlowPlaneMat));
    glow.position.set(0, 0.016, 0);
    g.add(glow);

    // 4 sculpted beveled chevrons rotated 180 deg so tips point strictly toward -Z (BACKWARD)
    // matching physical knockback (-rs.tx, -rs.tz)
    const zPositions = [-2.18, -0.72, 0.72, 2.18];
    for (let i = 0; i < 4; i++) {
      const z = zPositions[i];
      const cradle = markShared(new THREE.Mesh(a.repCradleGeo, a.housingMat));
      cradle.rotation.y = Math.PI;
      cradle.position.set(0, 0.009, z);
      const blade = markShared(new THREE.Mesh(a.repBladeGeo, this.repulsorPhaseMats[i]));
      blade.rotation.y = Math.PI;
      blade.position.set(0, 0.022, z);
      g.add(cradle, blade);
    }

    // Minimal recessed titanium wing anchors with crimson caution micro-pips
    for (const sx of [-1.96, 1.96]) {
      for (const sz of [-2.15, 2.15]) {
        const tab = markShared(new THREE.Mesh(a.tabGeo, a.tabMat));
        tab.position.set(sx, 0.014, sz);
        const pip = markShared(new THREE.Mesh(a.tabPipBoostGeo, a.tabPipRepMat));
        pip.position.set(sx, 0.028, sz);
        g.add(tab, pip);
      }
    }
    return g;
  }

  public updateEnvironment(
    dt: number,
    elapsed: number,
    playerX?: number,
    playerY?: number,
    playerZ?: number,
    playerFx?: number,
    playerFz?: number,
  ): void {
    // 0. Update headlight-responsive highway guardrail retro-reflectors (real cats-eye falloff)
    if (this.railReflectorUniforms && playerX !== undefined && playerY !== undefined && playerZ !== undefined) {
      this.railReflectorUniforms.uPlayerPos.value.set(playerX, playerY, playerZ);
      if (playerFx !== undefined && playerFz !== undefined) {
        const fl = Math.hypot(playerFx, playerFz) || 1;
        this.railReflectorUniforms.uPlayerFwd.value.set(playerFx / fl, playerFz / fl);
      }
    }
    // 0b. Animate roadside grass breeze + car slipstream wake in GPU vertex shader
    updateGrassWindUniforms(elapsed, playerX, playerY, playerZ, playerFx, playerFz);

    // 1. Scroll boost pad UV forward (+Z) — subtracting offset.y moves canvas-top (v=1, +Z) forward!
    if (this.animatedBoostTexture) {
      this.animatedBoostTexture.offset.y = (this.animatedBoostTexture.offset.y - dt * 2.4 + 1) % 1;
    }
    if (this.animatedBoostMat) {
      this.animatedBoostMat.opacity = 0.84 + Math.sin(elapsed * 8) * 0.14;
    }

    // 1b. Sequential 3D chevron LED wave pulses (directions mathematically verified):
    // - Boost pads: idx 0 -> 3 (-Z -> +Z FORWARD, matching forward acceleration)
    updateBoostChevronWave(this.boostPhaseMats, this.boostGlowMat, elapsed);
    // - Repulsor strips: idx 3 -> 0 (+Z -> -Z BACKWARD, matching backward knockback)
    for (let i = 0; i < this.repulsorPhaseMats.length; i++) {
      const wave = 0.5 + 0.5 * Math.sin(elapsed * 8.8 + i * 1.25);
      const peak = wave * wave * wave;
      const mat = this.repulsorPhaseMats[i];
      mat.emissiveIntensity = 0.34 + peak * 2.65;
      mat.emissive.setRGB(
        0.72 + peak * 0.28,
        0.07 + peak * 0.36,
        0.18 + peak * 0.22,
      );
    }
    // - Ramp launch chevrons: idx 0 -> 3 (-Z -> +Z up slope toward launch lip)
    for (let i = 0; i < this.rampPhaseMats.length; i++) {
      const wave = 0.5 + 0.5 * Math.sin(elapsed * 7.6 - i * 1.15);
      const peak = wave * wave;
      const mat = this.rampPhaseMats[i];
      mat.emissiveIntensity = 0.38 + peak * 2.15;
      mat.emissive.setRGB(
        0.78 + peak * 0.22,
        0.44 + peak * 0.46,
        0.04 + peak * 0.42,
      );
    }
    if (this.repulsorGlowMat) {
      this.repulsorGlowMat.opacity = 0.34 + Math.sin(elapsed * 6.8) * 0.08;
    }
    if (this.rampLipGlowMat) {
      this.rampLipGlowMat.opacity = 0.46 + Math.sin(elapsed * 5.2) * 0.1;
    }

    // 1b. Drive all AAA overhead gantry GPU shaders (single float write, zero GC)
    updateGantryTime(elapsed);

    // 2. Spin industrial ventilation shaft turbine rotors
    for (let i = 0; i < this.ventRotors.length; i++) {
      this.ventRotors[i].rotation.y += dt * 7.5;
    }

    // 3. Smooth AAA optical aviation & hazard beacons (physical lens + radial scatter + anamorphic flare)
    for (let i = 0; i < this.blinkingBeacons.length; i++) {
      updateOpticalBeacon(this.blinkingBeacons[i], elapsed, i);
    }

    // 3b. Realistic caged industrial xenon warning strobes (double-flash cadence; housing stays solid!)
    for (let i = 0; i < this.hazardStrobes.length; i++) {
      const hs = this.hazardStrobes[i];
      const cycle = ((elapsed * 1.15 + hs.phase) % 1.0 + 1.0) % 1.0;
      const flash1 = Math.exp(-Math.pow((cycle - 0.10) / 0.042, 2));
      const flash2 = Math.exp(-Math.pow((cycle - 0.25) / 0.045, 2));
      const flash = Math.min(1.0, flash1 + flash2 * 0.85);
      hs.coreMat.opacity = 0.22 + flash * 0.78;
      if (hs.isAmber) {
        hs.coreMat.color.setRGB(1.0, 0.72 + flash * 0.24, 0.15 + flash * 0.6);
        hs.lensMat.emissiveIntensity = 0.28 + flash * 2.9;
      } else {
        hs.coreMat.color.setRGB(1.0, 0.16 + flash * 0.56, 0.14 + flash * 0.42);
        hs.lensMat.emissiveIntensity = 0.26 + flash * 3.1;
      }
    }

    // 4. Throb power generator plasma cores & crackling electric discharge shells
    for (let i = 0; i < this.generatorCores.length; i++) {
      const coreMesh = this.generatorCores[i];
      const mat = coreMesh.material as THREE.MeshStandardMaterial;
      const pulse = Math.sin(elapsed * 5.2 + i);
      mat.emissiveIntensity = 1.45 + pulse * 0.65;
      const fx = coreMesh.userData.plasmaFx as
        | {
            isNight: boolean;
            innerAuraMat: THREE.MeshBasicMaterial;
            arcInnerMesh: THREE.Mesh;
            arcInnerMat: THREE.MeshBasicMaterial;
            arcOuterMesh: THREE.Mesh;
            arcOuterMat: THREE.MeshBasicMaterial;
            coreSprite: THREE.Sprite;
            coreSpriteMat: THREE.SpriteMaterial;
            baseFlareScale?: number;
            baseFlareAspect?: number;
            extraSprites?: Array<{
              sprite: THREE.Sprite;
              mat: THREE.SpriteMaterial;
              baseScale: number;
              baseAspect: number;
            }>;
            ringMats: THREE.MeshBasicMaterial[];
            filamentMat: THREE.MeshBasicMaterial;
          }
        | undefined;
      if (fx) {
        const gain = fx.isNight ? 1.0 : 0.76;
        const crackle =
          0.72 +
          0.18 * Math.sin(elapsed * 19.5 + i * 2.7) +
          0.1 * Math.sin(elapsed * 43.0 + i * 5.1);
        const surge = Math.sin(elapsed * 3.4 + i * 1.9) > 0.88 ? 1.32 : 1.0;
        const surgeScale = surge > 1 ? 1.18 : 1.0;
        fx.arcInnerMesh.rotation.y += dt * (2.6 + (i % 3) * 0.45);
        fx.arcOuterMesh.rotation.y -= dt * (1.85 + (i % 2) * 0.35);
        fx.innerAuraMat.opacity = Math.min(0.92, (0.46 + pulse * 0.1) * gain * surge);
        fx.arcInnerMat.opacity = Math.min(1.0, 0.88 * gain * crackle * surge);
        fx.arcOuterMat.opacity = Math.min(0.95, 0.72 * gain * (1.1 - crackle * 0.28) * surge);
        fx.coreSpriteMat.opacity = Math.min(1.0, (0.82 + pulse * 0.12) * gain * surge);
        const baseScale = fx.baseFlareScale ?? 3.85;
        const baseAspect = fx.baseFlareAspect ?? 1.08;
        const flareScale = (baseScale + pulse * (baseScale * 0.117)) * surgeScale;
        fx.coreSprite.scale.set(flareScale, flareScale * baseAspect, 1);
        if (fx.extraSprites) {
          for (let s = 0; s < fx.extraSprites.length; s++) {
            const es = fx.extraSprites[s];
            const esPulse = Math.sin(elapsed * 5.2 + i + s * 1.7);
            es.mat.opacity = Math.min(0.95, (0.68 + esPulse * 0.14) * gain * surge);
            const esScale = (es.baseScale + esPulse * (es.baseScale * 0.1)) * surgeScale;
            es.sprite.scale.set(esScale, esScale * es.baseAspect, 1);
          }
        }
        const ringOp = Math.min(0.95, (0.68 + crackle * 0.2) * gain * surge);
        for (let r = 0; r < fx.ringMats.length; r++) {
          fx.ringMats[r].opacity = ringOp;
        }
        fx.filamentMat.opacity = Math.min(1.0, 0.78 * gain * crackle * surge);
      }
    }

    // 5. Gently drift high-altitude clouds & low fog mist banks
    if (this.cloudLayer) {
      this.cloudLayer.rotation.y += dt * 0.012;
    }
    if (this.mistShaderUniforms) {
      this.mistShaderUniforms.uTime.value = elapsed;
    } else if (this.mistLayer) {
      this.mistLayer.rotation.y += dt * 0.025;
      this.mistLayer.position.y = Math.sin(elapsed * 0.35) * 1.4;
    }
    if (this.heavyFogUniforms) {
      this.heavyFogUniforms.uTime.value = elapsed;
    }
    if (this.orbitalRingGroup) {
      this.orbitalRingGroup.rotation.y += dt * 0.008;
    }
    if (this.orbitalShuttlesGroup) {
      this.orbitalShuttlesGroup.rotation.y -= dt * 0.032;
    }
    for (let i = 0; i < this.kronosRotors.length; i++) {
      this.kronosRotors[i].rotation.z += dt * (i % 2 === 0 ? 1.35 : -0.65);
    }
    for (let i = 0; i < this.kronosLightningBolts.length; i++) {
      const bolt = this.kronosLightningBolts[i];
      const wave = Math.sin(elapsed * (3.8 + i * 0.9) + i * 2.1);
      const flash = wave > 0.86 ? (wave - 0.86) / 0.14 : 0;
      bolt.visible = flash > 0.05;
      if (bolt.visible) {
        (bolt.material as THREE.MeshBasicMaterial).opacity = flash * 0.92;
      }
    }

    // 5b. Animate Weather Particles (Blizzard Snow / Sandstorm Dust)
    if (this.weatherParticles) {
      const ws = this.worldScale;
      const halfSpan = 270 * ws;
      const fullSpan = 540 * ws;
      const posAttr = this.weatherParticles.geometry.attributes.position as THREE.BufferAttribute;
      const isSnow = this.weatherKind === 'blizzard';
      for (let i = 0; i < posAttr.count; i++) {
        let px = posAttr.getX(i);
        let py = posAttr.getY(i);
        let pz = posAttr.getZ(i);
        if (isSnow) {
          py -= dt * 16;
          px += Math.sin(elapsed * 1.1 + i) * dt * 4.5;
          pz += dt * 5.2;
          if (py < -14) {
            py = 72;
            px = ((i * 73) % fullSpan) - halfSpan;
            pz = ((i * 137) % fullSpan) - halfSpan;
          }
        } else {
          px += dt * 52;
          py -= dt * 2.2;
          if (px > halfSpan) {
            px = -halfSpan;
            py = -4 + (i % 52);
          }
          if (py < -10) py = 48;
        }
        posAttr.setXYZ(i, px, py, pz);
      }
      posAttr.needsUpdate = true;
    }

    // 6. Animate Timed Thermal Flame Geysers (Idle -> Warning -> Erupting)
    const cycleLen = 6.2;
    for (let i = 0; i < this.timedHazards.length; i++) {
      const th = this.timedHazards[i];
      const phase = (elapsed + th.cycleOffset) % cycleLen;
      th.warning = phase >= 3.2 && phase < 4.6;
      th.active = phase >= 4.6;

      if (th.active) {
        th.beam.visible = true;
        const pulse = 0.88 + Math.sin(elapsed * 28 + i) * 0.16;
        th.beam.scale.set(pulse, 1, pulse);
        th.beamMat.opacity = 0.68 + Math.sin(elapsed * 22) * 0.16;
        th.ringMat.color.setHex(0xff2200);
        th.ringMat.opacity = 0.95;
      } else if (th.warning) {
        th.beam.visible = false;
        const blink = Math.sin(elapsed * 18) > 0;
        th.ringMat.color.setHex(blink ? 0xfacc15 : 0xff5500);
        th.ringMat.opacity = blink ? 0.95 : 0.45;
      } else {
        th.beam.visible = false;
        th.ringMat.color.setHex(0x38bdf8);
        th.ringMat.opacity = 0.35;
      }
    }
  }

  public worldToMinimap(x: number, z: number): { x: number; y: number } {
    const span = Math.max(this.maxX - this.minX, this.maxZ - this.minZ) || 1;
    const cx = (this.minX + this.maxX) * 0.5;
    const cz = (this.minZ + this.maxZ) * 0.5;
    return {
      x: 50 + ((x - cx) / span) * 88,
      y: 50 + ((z - cz) / span) * 88,
    };
  }

  private isTInAbyssZone(t: number): boolean {
    for (let i = 0; i < this.roadGaps.length; i++) {
      const g = this.roadGaps[i];
      if (t >= g.tStart - 0.008 && t <= g.tEnd + 0.008) return true;
    }
    for (let i = 0; i < this.collapsingSpecs.length; i++) {
      const c = this.collapsingSpecs[i];
      if (t >= c.tStart - 0.008 && t <= c.tEnd + 0.008) return true;
    }
    return false;
  }

  private getTerrainFloorAt(vx: number, vz: number, proj: { sample: TrackSample; lateral: number }): number {
    const hw = proj.sample.halfWidth || TRACK_HALF_WIDTH;
    const distFromCenter = Math.abs(proj.lateral);
    const bankDrop = Math.abs(Math.sin(proj.sample.bankAngle)) * hw;
    const inAbyss = this.isTInAbyssZone(proj.sample.t);
    const roadFloor = proj.sample.y - bankDrop - (inAbyss ? 22.0 : 2.2);

    if (distFromCenter < hw + 6.5) {
      if (inAbyss) return Math.min(roadFloor, proj.sample.y - 20.0);
      return proj.sample.y > 14 ? Math.min(roadFloor, 6.0) : roadFloor;
    }

    const edgeDist = Math.min(1, (distFromCenter - (hw + 6.5)) / 42);
    const baseHeight = inAbyss
      ? proj.sample.y - 20.0
      : proj.sample.y > 14
      ? Math.min(roadFloor, 6.0)
      : roadFloor;
    if (this.isMarsCanyonFloor) {
      // Smooth low canyon basin floor so jagged low-poly triangles never poke between sculpted Magma Canyon walls
      const gentleSand =
        Math.sin(vx * 0.011) * Math.cos(vz * 0.011) * 2.4 +
        Math.sin(vx * 0.029 - vz * 0.023) * 0.9;
      return baseHeight - 2.6 + edgeDist * gentleSand;
    }
    // Multi-layered ridges + stepped crater/terrace undulations
    const primaryRidge = Math.sin(vx * 0.024) * Math.cos(vz * 0.024) * 18;
    const secondaryCrags = Math.sin(vx * 0.068 + vz * 0.052) * 7.5;
    const microDunes = Math.cos(vx * 0.13 - vz * 0.11) * 2.4;
    const rawHeight = primaryRidge + secondaryCrags + microDunes + edgeDist * 15;
    const terraced = Math.round(rawHeight / 3.5) * 2.1 + rawHeight * 0.4;
    return baseHeight + edgeDist * (terraced - 2);
  }

  public getTerrainHeightAt(x: number, z: number): number {
    const proj = this.projectPointCoarse(x, z);
    return this.getTerrainFloorAt(x, z, proj);
  }

  private registerOccluder(
    group: THREE.Object3D,
    x: number,
    baseY: number,
    topY: number,
    z: number,
    radius: number,
  ): void {
    const entries: OccluderMeshEntry[] = [];
    group.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const mesh = obj as THREE.Mesh;
        entries.push({
          mesh,
          opaqueMat: mesh.material,
          fadeMat: null,
        });
      }
    });
    if (entries.length > 0) {
      this.occluders.push({
        group,
        x,
        baseY,
        topY,
        z,
        radius,
        opacity: 1,
        faded: false,
        entries,
      });
    }
  }

  private buildSkyAndHorizon(planet: PlanetConfig, textures: ProceduralTextures): void {
    const envBiome = planet.envBiome ?? 'industrial';
    const timeOfDay = planet.timeOfDay ?? 'day';
    const weather = planet.weather ?? 'clear';
    const isFrost = envBiome === 'snow' || planet.id === 'drakonis' || planet.id === 'cryo_spire';
    const isForest = envBiome === 'forest';
    const isDesert = envBiome === 'desert';
    const isCity = envBiome === 'city';
    const isNight = timeOfDay === 'night';
    const isFoggy = weather === 'fog';
    const isLuna = planet.biomeTheme === 'luna';
    const isVolcano = planet.biomeTheme === 'mars';
    const isKronos = planet.biomeTheme === 'kronos';

    // 1. 3D Skybox Dome (textured nebula/starfield atmospheric sphere)
    const skyTint = isKronos
      ? envBiome === 'kronos_rings'
        ? 0x2a3b6e
        : envBiome === 'kronos_hyperrail'
        ? 0x4c2d5e
        : envBiome === 'kronos_dock'
        ? 0x1e2c52
        : 0x3b1f66
      : isLuna
      ? 0x94a3b8
      : isNight
      ? isCity
        ? 0x1e2942
        : isFrost
        ? 0x1d405c
        : 0x1a2236
      : isDesert
      ? weather === 'sandstorm'
        ? 0xd97706
        : 0xfde68a
      : isForest
      ? isFoggy
        ? 0x64746f
        : 0x86efac
      : isFrost
      ? 0xbae6fd
      : isVolcano
      ? envBiome === 'mars_polar'
        ? 0xf5d0fe
        : 0xfb923c
      : 0xfed7aa;

    const skyMat = new THREE.MeshBasicMaterial({
      map: textures.skyDome,
      color: skyTint,
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
    });
    const ws = this.worldScale;
    const isPineHollowHdr = planet.id === 'pine_hollow' || planet.id === 'mist_timberline';
    const isTerraSnowHdr = planet.biomeTheme === 'terra' && planet.envBiome === 'snow';
    const isTerraCanyonHdr = planet.biomeTheme === 'terra' && (planet.envBiome === 'desert' || planet.envBiome === 'cliffs');
    const isTerraCityHdr = planet.biomeTheme === 'terra' && planet.envBiome === 'city';
    const isMarsHdr = planet.biomeTheme === 'mars';
    if (!isPineHollowHdr && !isTerraSnowHdr && !isTerraCanyonHdr && !isTerraCityHdr && !isKronos && !isMarsHdr && !isLuna) {
      const skyDome = new THREE.Mesh(new THREE.SphereGeometry(520 * ws, 32, 20), skyMat);
      this.group.add(skyDome);
    } else if (isMarsHdr) {
      // Equirectangular Ares IV panorama renders directly as scene.background;
      // on foggy Mars tracks, add a fog-matched vertical veil so lower horizons melt into fog
      if (isFoggy) {
        const fr = (planet.skyHex >> 16) & 255;
        const fg = (planet.skyHex >> 8) & 255;
        const fb = planet.skyHex & 255;
        const fogCanvas = document.createElement('canvas');
        fogCanvas.width = 16;
        fogCanvas.height = 256;
        const fCtx = fogCanvas.getContext('2d');
        if (fCtx) {
          const grad = fCtx.createLinearGradient(0, 0, 0, 256);
          grad.addColorStop(0.0, `rgba(${fr}, ${fg}, ${fb}, 0.42)`);
          grad.addColorStop(0.36, `rgba(${fr}, ${fg}, ${fb}, 0.62)`);
          grad.addColorStop(0.5, `rgba(${fr}, ${fg}, ${fb}, 0.86)`);
          grad.addColorStop(0.62, `rgba(${fr}, ${fg}, ${fb}, 0.96)`);
          grad.addColorStop(1.0, `rgba(${fr}, ${fg}, ${fb}, 0.98)`);
          fCtx.fillStyle = grad;
          fCtx.fillRect(0, 0, 16, 256);
        }
        const fogTex = new THREE.CanvasTexture(fogCanvas);
        fogTex.colorSpace = THREE.SRGBColorSpace;
        this.ownedTextures.push(fogTex);
        const fogDome = new THREE.Mesh(
          new THREE.SphereGeometry(520 * ws, 32, 20),
          new THREE.MeshBasicMaterial({
            map: fogTex,
            side: THREE.BackSide,
            transparent: true,
            depthWrite: false,
            fog: false,
          }),
        );
        fogDome.renderOrder = -10;
        this.group.add(fogDome);
      }
    } else if (isKronos) {
      // Equirectangular Kronos-V panorama renders directly as scene.background
    } else if (isLuna) {
      // Equirectangular Luna-IX panorama renders directly as scene.background;
      // on foggy Luna tracks, soften the lower horizon into the scene fog
      if (isFoggy) {
        const fr = (planet.skyHex >> 16) & 255;
        const fg = (planet.skyHex >> 8) & 255;
        const fb = planet.skyHex & 255;
        const lunaFogCanvas = document.createElement('canvas');
        lunaFogCanvas.width = 16;
        lunaFogCanvas.height = 256;
        const lCtx = lunaFogCanvas.getContext('2d');
        if (lCtx) {
          const grad = lCtx.createLinearGradient(0, 0, 0, 256);
          grad.addColorStop(0.0, `rgba(${fr}, ${fg}, ${fb}, 0.22)`);
          grad.addColorStop(0.42, `rgba(${fr}, ${fg}, ${fb}, 0.44)`);
          grad.addColorStop(0.56, `rgba(${fr}, ${fg}, ${fb}, 0.78)`);
          grad.addColorStop(0.75, `rgba(${fr}, ${fg}, ${fb}, 0.94)`);
          grad.addColorStop(1.0, `rgba(${fr}, ${fg}, ${fb}, 0.96)`);
          lCtx.fillStyle = grad;
          lCtx.fillRect(0, 0, 16, 256);
        }
        const lunaFogTex = new THREE.CanvasTexture(lunaFogCanvas);
        lunaFogTex.colorSpace = THREE.SRGBColorSpace;
        this.ownedTextures.push(lunaFogTex);
        const lunaFogDome = new THREE.Mesh(
          new THREE.SphereGeometry(520 * ws, 32, 20),
          new THREE.MeshBasicMaterial({
            map: lunaFogTex,
            side: THREE.BackSide,
            transparent: true,
            depthWrite: false,
            fog: false,
          }),
        );
        lunaFogDome.renderOrder = -10;
        this.group.add(lunaFogDome);
      }
    } else if (isTerraCityHdr) {
      // On foggy city maps, scene.fog does not affect scene.background (HDRI),
      // so add a fog-colored vertical veil dome that hides the sharp lower city base seamlessly into fog
      if (isFoggy) {
        const fr = (planet.skyHex >> 16) & 255;
        const fg = (planet.skyHex >> 8) & 255;
        const fb = planet.skyHex & 255;
        const fogStrength = THREE.MathUtils.clamp(planet.fogDensity / 0.01, 0.72, 1.0);
        const cityFogCanvas = document.createElement('canvas');
        cityFogCanvas.width = 16;
        cityFogCanvas.height = 256;
        const cCtx = cityFogCanvas.getContext('2d');
        if (cCtx) {
          const grad = cCtx.createLinearGradient(0, 0, 0, 256);
          grad.addColorStop(0.0, `rgba(${fr}, ${fg}, ${fb}, ${(0.56 * fogStrength).toFixed(3)})`);
          grad.addColorStop(0.32, `rgba(${fr}, ${fg}, ${fb}, ${(0.72 * fogStrength).toFixed(3)})`);
          grad.addColorStop(0.46, `rgba(${fr}, ${fg}, ${fb}, ${(0.90 * fogStrength).toFixed(3)})`);
          grad.addColorStop(0.55, `rgba(${fr}, ${fg}, ${fb}, ${(0.97 * fogStrength).toFixed(3)})`);
          grad.addColorStop(1.0, `rgba(${fr}, ${fg}, ${fb}, 0.99)`);
          cCtx.fillStyle = grad;
          cCtx.fillRect(0, 0, 16, 256);
        }
        const cityFogTex = new THREE.CanvasTexture(cityFogCanvas);
        cityFogTex.colorSpace = THREE.SRGBColorSpace;
        this.ownedTextures.push(cityFogTex);
        const cityFogDome = new THREE.Mesh(
          new THREE.SphereGeometry(520 * ws, 32, 20),
          new THREE.MeshBasicMaterial({
            map: cityFogTex,
            side: THREE.BackSide,
            transparent: true,
            depthWrite: false,
            fog: false,
          }),
        );
        cityFogDome.renderOrder = -10;
        this.group.add(cityFogDome);
      }
    } else if (isTerraCanyonHdr) {
      // Subtle translucent dusk tint dome so canyon_dusk.hdr shows warm sunset clouds while keeping deep moody tone
      if (isNight) {
        const duskCanvas = document.createElement('canvas');
        duskCanvas.width = 16;
        duskCanvas.height = 256;
        const dCtx = duskCanvas.getContext('2d');
        if (dCtx) {
          const grad = dCtx.createLinearGradient(0, 0, 0, 256);
          grad.addColorStop(0.0, 'rgba(10, 10, 24, 0.72)');
          grad.addColorStop(0.4, 'rgba(18, 16, 30, 0.46)');
          grad.addColorStop(0.55, 'rgba(32, 20, 24, 0.28)');
          grad.addColorStop(1.0, 'rgba(14, 10, 14, 0.68)');
          dCtx.fillStyle = grad;
          dCtx.fillRect(0, 0, 16, 256);
        }
        const duskTex = new THREE.CanvasTexture(duskCanvas);
        duskTex.colorSpace = THREE.SRGBColorSpace;
        this.ownedTextures.push(duskTex);
        const duskDome = new THREE.Mesh(
          new THREE.SphereGeometry(520 * ws, 32, 20),
          new THREE.MeshBasicMaterial({
            map: duskTex,
            side: THREE.BackSide,
            transparent: true,
            depthWrite: false,
            fog: false,
          }),
        );
        duskDome.renderOrder = -10;
        this.group.add(duskDome);
      }
    } else {
      // Translucent deep night blue-slate dome layered over the dimmed HDRI background
      // so distant hill/peak silhouettes stay subtly visible without bright daytime sky wash
      const nightCanvas = document.createElement('canvas');
      nightCanvas.width = 16;
      nightCanvas.height = 256;
      const nCtx = nightCanvas.getContext('2d');
      if (nCtx) {
        const grad = nCtx.createLinearGradient(0, 0, 0, 256);
        if (isTerraSnowHdr) {
          if (isNight) {
            grad.addColorStop(0.0, 'rgba(3, 9, 22, 0.88)');
            grad.addColorStop(0.32, 'rgba(6, 16, 34, 0.74)');
            grad.addColorStop(0.5, 'rgba(10, 24, 46, 0.56)');
            grad.addColorStop(0.62, 'rgba(5, 14, 28, 0.78)');
            grad.addColorStop(1.0, 'rgba(3, 8, 16, 0.92)');
          } else {
            grad.addColorStop(0.0, 'rgba(6, 14, 30, 0.82)');
            grad.addColorStop(0.32, 'rgba(11, 24, 44, 0.66)');
            grad.addColorStop(0.5, 'rgba(16, 34, 58, 0.46)');
            grad.addColorStop(0.62, 'rgba(10, 22, 38, 0.7)');
            grad.addColorStop(1.0, 'rgba(5, 11, 22, 0.86)');
          }
        } else if (isFoggy) {
          // Foggy forest reverse (mist_timberline): veil dimmed HDRI smoothly into exact sRGB forest fog
          const fr = (planet.skyHex >> 16) & 255;
          const fg = (planet.skyHex >> 8) & 255;
          const fb = planet.skyHex & 255;
          grad.addColorStop(0.0, `rgba(${fr}, ${fg}, ${fb}, 0.72)`);
          grad.addColorStop(0.32, `rgba(${fr}, ${fg}, ${fb}, 0.80)`);
          grad.addColorStop(0.48, `rgba(${fr}, ${fg}, ${fb}, 0.90)`);
          grad.addColorStop(0.58, `rgba(${fr}, ${fg}, ${fb}, 0.97)`);
          grad.addColorStop(1.0, `rgba(${fr}, ${fg}, ${fb}, 0.99)`);
        } else {
          grad.addColorStop(0.0, 'rgba(5, 11, 24, 0.82)');
          grad.addColorStop(0.32, 'rgba(9, 19, 36, 0.66)');
          grad.addColorStop(0.5, 'rgba(13, 25, 42, 0.48)');
          grad.addColorStop(0.62, 'rgba(8, 16, 28, 0.72)');
          grad.addColorStop(1.0, 'rgba(5, 10, 18, 0.88)');
        }
        nCtx.fillStyle = grad;
        nCtx.fillRect(0, 0, 16, 256);
      }
      const nightTex = new THREE.CanvasTexture(nightCanvas);
      nightTex.colorSpace = THREE.SRGBColorSpace;
      this.ownedTextures.push(nightTex);
      const nightDome = new THREE.Mesh(
        new THREE.SphereGeometry(520 * ws, 32, 20),
        new THREE.MeshBasicMaterial({
          map: nightTex,
          side: THREE.BackSide,
          transparent: true,
          depthWrite: false,
          fog: false,
        }),
      );
      nightDome.renderOrder = -10;
      this.group.add(nightDome);
    }

    // Night starfield & moon for non-lunar night maps
    if (isNight && !isLuna) {
      const starVerts: number[] = [];
      for (let s = 0; s < 380; s++) {
        const theta = (s * 2.39996) % (Math.PI * 2);
        const phi = Math.acos(THREE.MathUtils.clamp(0.06 + ((s * 0.61803) % 0.9), 0.04, 0.98));
        const r = 472;
        starVerts.push(
          r * Math.sin(phi) * Math.cos(theta),
          r * Math.cos(phi),
          r * Math.sin(phi) * Math.sin(theta),
        );
      }
      const starGeo = new THREE.BufferGeometry();
      starGeo.setAttribute('position', new THREE.Float32BufferAttribute(starVerts, 3));
      this.group.add(
        new THREE.Points(
          starGeo,
          new THREE.PointsMaterial({ color: 0xe2e8f0, size: isFoggy ? 1.4 : 2.2, fog: false }),
        ),
      );

      // Luminous Full Moon casting cool night mood
      const nightMoon = new THREE.Mesh(
        new THREE.SphereGeometry(24, 20, 14),
        new THREE.MeshBasicMaterial({ color: isFrost ? 0xdbeafe : 0xfef9c3, fog: false }),
      );
      nightMoon.position.set(185, 220, -340);
      this.group.add(nightMoon);

      // Northern Aurora Ribbon for Night Snow / Glacier circuits
      if (isFrost) {
        const auroraColors = [0x22d3ee, 0x34d399];
        auroraColors.forEach((hex, idx) => {
          const ribbon = new THREE.Mesh(
            new THREE.TorusGeometry(280 + idx * 18, 12, 6, 48, Math.PI * 0.9),
            new THREE.MeshBasicMaterial({
              color: hex,
              transparent: true,
              opacity: 0.22,
              blending: THREE.AdditiveBlending,
              depthWrite: false,
              fog: false,
            }),
          );
          ribbon.rotation.x = Math.PI * 0.42;
          ribbon.rotation.z = idx * 0.4 - 0.5;
          ribbon.position.set(-40, 155 + idx * 16, -240);
          this.group.add(ribbon);
        });
      }
    }

    // Active Weather Particle Layer (Blizzard Snow / Desert Sandstorm)
    if (weather === 'blizzard' || weather === 'sandstorm') {
      this.weatherKind = weather;
      const pCount = weather === 'blizzard' ? 900 : 750;
      const pVerts = new Float32Array(pCount * 3);
      for (let i = 0; i < pCount; i++) {
        pVerts[i * 3] = (((i * 73) % 540) - 270);
        pVerts[i * 3 + 1] = -8 + ((i * 29) % 78);
        pVerts[i * 3 + 2] = (((i * 137) % 540) - 270);
      }
      const pGeo = new THREE.BufferGeometry();
      pGeo.setAttribute('position', new THREE.BufferAttribute(pVerts, 3));
      const spriteCanvas = document.createElement('canvas');
      spriteCanvas.width = 64;
      spriteCanvas.height = 64;
      const sctx = spriteCanvas.getContext('2d');
      if (sctx) {
        const g = sctx.createRadialGradient(32, 32, 2, 32, 32, 30);
        if (weather === 'blizzard') {
          g.addColorStop(0.0, 'rgba(248, 252, 255, 1.0)');
          g.addColorStop(0.45, 'rgba(232, 244, 255, 0.55)');
          g.addColorStop(1.0, 'rgba(232, 244, 255, 0.0)');
        } else {
          // Soft warm glowing Martian dust mote (eliminates harsh floating square cubes!)
          g.addColorStop(0.0, 'rgba(245, 186, 120, 0.92)');
          g.addColorStop(0.38, 'rgba(205, 128, 72, 0.42)');
          g.addColorStop(1.0, 'rgba(130, 72, 38, 0.0)');
        }
        sctx.fillStyle = g;
        sctx.fillRect(0, 0, 64, 64);
      }
      const spriteTex = new THREE.CanvasTexture(spriteCanvas);
      spriteTex.colorSpace = THREE.SRGBColorSpace;
      const pMat = new THREE.PointsMaterial({
        color: weather === 'blizzard' ? 0xf0f9ff : 0xe8a768,
        map: spriteTex,
        size: weather === 'blizzard' ? 2.1 : 3.6,
        transparent: true,
        opacity: weather === 'blizzard' ? 0.85 : 0.34,
        depthWrite: false,
      });
      this.weatherParticles = new THREE.Points(pGeo, pMat);
      this.group.add(this.weatherParticles);
    }

    // Drifting low-altitude mist banks for foggy/sandstorm/volcanic/glacial crystal maps (skip on clear HDR Pine Hollow)
    const isDiamondVolcanoHaze = planet.id === 'new_mojave';
    const isGlaciusCrystalHaze = planet.id === 'aegir_ice_canyon';
    if (
      (isFoggy || weather === 'sandstorm' || isDiamondVolcanoHaze || isGlaciusCrystalHaze) &&
      planet.id !== 'pine_hollow'
    ) {
      const mistGroup = new THREE.Group();
      const isSandstorm = weather === 'sandstorm';
      const mistColor = isSandstorm
        ? 0x8a512a
        : isGlaciusCrystalHaze
        ? 0x1e6188
        : isDiamondVolcanoHaze
        ? 0x4f352c
        : isCity
        ? 0x334155
        : isForest
        ? 0x5f7468
        : isFrost
        ? 0x94a3b8
        : 0x64748b;
      if (isSandstorm || isDiamondVolcanoHaze || isGlaciusCrystalHaze) {
        const hazeCanvas = document.createElement('canvas');
        hazeCanvas.width = 128;
        hazeCanvas.height = 64;
        const hctx = hazeCanvas.getContext('2d');
        if (hctx) {
          const hg = hctx.createRadialGradient(64, 32, 4, 64, 32, 58);
          if (isGlaciusCrystalHaze) {
            hg.addColorStop(0.0, 'rgba(92, 192, 236, 0.44)');
            hg.addColorStop(0.55, 'rgba(28, 76, 114, 0.24)');
            hg.addColorStop(1.0, 'rgba(12, 34, 54, 0.0)');
          } else if (isDiamondVolcanoHaze) {
            hg.addColorStop(0.0, 'rgba(154, 96, 62, 0.34)');
            hg.addColorStop(0.55, 'rgba(84, 56, 48, 0.18)');
            hg.addColorStop(1.0, 'rgba(58, 28, 20, 0.0)');
          } else {
            hg.addColorStop(0.0, 'rgba(165, 98, 52, 0.62)');
            hg.addColorStop(0.55, 'rgba(116, 66, 36, 0.28)');
            hg.addColorStop(1.0, 'rgba(92, 51, 28, 0.0)');
          }
          hctx.fillStyle = hg;
          hctx.fillRect(0, 0, 128, 64);
        }
        const hazeTex = new THREE.CanvasTexture(hazeCanvas);
        hazeTex.colorSpace = THREE.SRGBColorSpace;
        const mistMat = new THREE.MeshBasicMaterial({
          map: hazeTex,
          color: isGlaciusCrystalHaze ? 0xbae6fd : isDiamondVolcanoHaze ? 0xd8a88c : 0xdca06b,
          transparent: true,
          opacity: isGlaciusCrystalHaze ? 0.22 : isDiamondVolcanoHaze ? 0.11 : 0.24,
          depthWrite: false,
          side: THREE.DoubleSide,
        });
        const hazeCount = 26;
        for (let m = 0; m < hazeCount; m++) {
          const s = this.samples[Math.floor((m / hazeCount) * this.samples.length)];
          const side = m % 2 === 0 ? 1 : -1;
          const distOut = s.halfWidth + 55 + (m % 3) * 78;
          const bank = new THREE.Mesh(
            new THREE.PlaneGeometry(210 + (m % 4) * 55, 78 + (m % 3) * 28),
            mistMat,
          );
          bank.position.set(
            s.x + s.nx * side * distOut,
            s.y + 18 + (m % 4) * 14,
            s.z + s.nz * side * distOut,
          );
          bank.lookAt(s.x, s.y + 14, s.z);
          mistGroup.add(bank);
        }
      } else {
        // AAA single-draw-call physical ground mist & atmospheric haze layer (zero Dodecahedron slabs):
        // - Placed strictly outside ALL road spline loops (cloverleaf/figure-8 safe)
        // - Gaussian radial fade + 2-octave wind-drifting FBM noise (no hard edges ever)
        // - Camera-proximity soft dissolve (impossible to clip harshly into hood/cockpit camera)
        // - Grazing-angle fade + Mie forward scattering matched to each planet's night/dusk palette
        const mistBaseCol = isLuna
          ? new THREE.Color(isNight ? 0x1e2230 : 0x3b4252)
          : isCity
          ? new THREE.Color(isNight ? 0x141d2c : 0x2a3748)
          : isForest
          ? new THREE.Color(isNight ? 0x1c2824 : 0x35463e)
          : isFrost
          ? new THREE.Color(isNight ? 0x263a52 : 0x627c96)
          : isVolcano
          ? new THREE.Color(isNight ? 0x2a1816 : 0x4f3028)
          : isKronos
          ? new THREE.Color(0x1b122c)
          : new THREE.Color(mistColor).multiplyScalar(isNight ? 0.45 : 0.72);
        const accentTint = new THREE.Color(planet.accentHex);
        const mistScatterCol = mistBaseCol
          .clone()
          .lerp(
            isLuna
              ? accentTint.clone().lerp(new THREE.Color(0x94a3b8), 0.45)
              : isCity
              ? new THREE.Color(0x475e7e).lerp(accentTint, 0.25)
              : isForest
              ? new THREE.Color(0x6b8476)
              : isFrost
              ? new THREE.Color(0x9ec5e6)
              : isVolcano
              ? new THREE.Color(0x8c523c)
              : isKronos
              ? new THREE.Color(0x6d4a9a)
              : accentTint.clone().lerp(mistBaseCol, 0.5),
            0.55,
          );

        const mistUniforms = {
          uTime: { value: 0 },
          uMistBase: { value: mistBaseCol },
          uMistScatter: { value: mistScatterCol },
          uLightDir: { value: new THREE.Vector3(0.45, 0.32, 0.83).normalize() },
        };
        this.mistShaderUniforms = mistUniforms;

        const mistShaderMat = new THREE.ShaderMaterial({
          uniforms: mistUniforms,
          vertexShader: /* glsl */ `
            attribute float aMistSeed;
            attribute float aMistOpacity;
            varying vec2 vUv;
            varying vec3 vWorldPos;
            varying vec3 vWorldNormal;
            varying float vSeed;
            varying float vOp;
            void main() {
              vUv = uv;
              vSeed = aMistSeed;
              vOp = aMistOpacity;
              vec4 wp = modelMatrix * instanceMatrix * vec4(position, 1.0);
              vWorldPos = wp.xyz;
              vWorldNormal = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * normal);
              gl_Position = projectionMatrix * viewMatrix * wp;
            }
          `,
          fragmentShader: /* glsl */ `
            uniform float uTime;
            uniform vec3 uMistBase;
            uniform vec3 uMistScatter;
            uniform vec3 uLightDir;
            varying vec2 vUv;
            varying vec3 vWorldPos;
            varying vec3 vWorldNormal;
            varying float vSeed;
            varying float vOp;

            float mistHash(vec2 p) {
              return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
            }
            float mistNoise(vec2 p) {
              vec2 i = floor(p);
              vec2 f = fract(p);
              f = f * f * (3.0 - 2.0 * f);
              float a = mistHash(i);
              float b = mistHash(i + vec2(1.0, 0.0));
              float c = mistHash(i + vec2(0.0, 1.0));
              float d = mistHash(i + vec2(1.0, 1.0));
              return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
            }
            float mistFbm(vec2 p) {
              float v = 0.56 * mistNoise(p);
              p = p * 2.07 + vec2(17.1, 9.2);
              v += 0.29 * mistNoise(p);
              return v;
            }

            void main() {
              vec2 p = vUv * 2.0 - 1.0;
              float r2 = dot(p, p);
              if (r2 >= 1.0) discard;

              // Smooth Gaussian-like radial envelope -> zero geometric border edges
              float edgeEnv = pow(max(1.0 - r2, 0.0), 2.15);

              // Wind-drifting 2-octave FBM noise wisps (organic atmospheric movement)
              vec2 flowUv = vUv * 2.75 + vec2(uTime * 0.032 + vSeed, -uTime * 0.016 + vSeed * 0.63);
              float warp = mistNoise(flowUv * 0.85 + vec2(0.0, uTime * 0.018));
              float wisp = mistFbm(flowUv + vec2(warp * 0.55, -warp * 0.35));
              float density = smoothstep(0.16, 0.80, wisp);

              vec3 toCam = cameraPosition - vWorldPos;
              float camDist = length(toCam);
              vec3 viewDir = toCam / max(camDist, 0.001);

              // Soft camera-proximity & grazing-angle dissolve (never slices across hood or screen)
              float nearFade = smoothstep(18.0, 52.0, camDist);
              float ndotv = abs(dot(normalize(vWorldNormal), viewDir));
              float angleFade = smoothstep(0.05, 0.40, ndotv);

              // Subtle physical Mie forward-scattering toward horizon light
              float forward = pow(max(dot(-viewDir, normalize(uLightDir)), 0.0), 4.0);
              float heightGlow = smoothstep(-0.6, 0.9, p.y);
              vec3 col = mix(uMistBase, uMistScatter, clamp(forward * 0.55 + heightGlow * 0.22, 0.0, 0.7));

              float farFade = 1.0 - smoothstep(190.0, 440.0, camDist);
              float alpha = vOp * edgeEnv * density * nearFade * angleFade * farFade;
              if (alpha < 0.002) discard;
              gl_FragColor = vec4(col, alpha);
            }
          `,
          transparent: true,
          depthWrite: false,
          side: THREE.DoubleSide,
          toneMapped: true,
        });

        const nSamp = this.samples.length;
        const sampleStride = Math.max(1, Math.floor(nSamp / 90));
        const isClearOfAllRoadLoops = (px: number, pz: number, minPad: number): boolean => {
          for (let j = 0; j < nSamp; j += sampleStride) {
            const rs = this.samples[j];
            const minD = rs.halfWidth + minPad;
            const dx = px - rs.x;
            const dz = pz - rs.z;
            if (dx * dx + dz * dz < minD * minD) return false;
          }
          return true;
        };

        const placements: Array<{
          pos: THREE.Vector3;
          rotX: number;
          rotY: number;
          scaleX: number;
          scaleY: number;
          seed: number;
          opacity: number;
        }> = [];
        const attemptCount = 52;
        const maxInstances = 42;
        const baseDensityScale = THREE.MathUtils.clamp((planet.fogDensity || 0.004) / 0.006, 0.65, 1.25);

        for (let m = 0; m < attemptCount && placements.length < maxInstances; m++) {
          const sIdx = Math.floor((m / attemptCount) * nSamp) % nSamp;
          const s = this.samples[sIdx];
          const side = m % 2 === 0 ? 1 : -1;
          const isHighVeil = m % 3 === 2;
          const distOut = isHighVeil
            ? s.halfWidth + 68 + ((m * 17) % 92)
            : s.halfWidth + 32 + ((m * 23) % 74);
          const px = s.x + s.nx * side * distOut;
          const pz = s.z + s.nz * side * distOut;

          // Strictly forbid placing a mist wisp overlapping ANY segment of the road spline
          if (!isClearOfAllRoadLoops(px, pz, isHighVeil ? 42 : 24)) continue;

          const py = isHighVeil
            ? s.y + 10 + (m % 4) * 5.0
            : s.y - 1.5 + (m % 3) * 3.8;
          const roadYaw = Math.atan2(s.x - px, s.z - pz);
          placements.push({
            pos: new THREE.Vector3(px, py, pz),
            rotX: isHighVeil ? -0.14 : -0.82 + (m % 3) * 0.14,
            rotY: roadYaw + ((m % 5) - 2) * 0.18,
            scaleX: isHighVeil ? 128 + (m % 4) * 26 : 84 + (m % 4) * 20,
            scaleY: isHighVeil ? 44 + (m % 3) * 14 : 58 + (m % 3) * 16,
            seed: (m * 3.713) % 100.0,
            opacity: (isHighVeil ? 0.11 : 0.17) * baseDensityScale,
          });
        }

        if (placements.length > 0) {
          const mistGeo = new THREE.PlaneGeometry(1, 1);
          const seeds = new Float32Array(placements.length);
          const opacities = new Float32Array(placements.length);
          const mistMesh = new THREE.InstancedMesh(mistGeo, mistShaderMat, placements.length);
          const dummy = new THREE.Object3D();
          for (let i = 0; i < placements.length; i++) {
            const pl = placements[i];
            dummy.position.copy(pl.pos);
            dummy.rotation.set(pl.rotX, pl.rotY, 0, 'YXZ');
            dummy.scale.set(pl.scaleX, pl.scaleY, 1);
            dummy.updateMatrix();
            mistMesh.setMatrixAt(i, dummy.matrix);
            seeds[i] = pl.seed;
            opacities[i] = pl.opacity;
          }
          mistGeo.setAttribute('aMistSeed', new THREE.InstancedBufferAttribute(seeds, 1));
          mistGeo.setAttribute('aMistOpacity', new THREE.InstancedBufferAttribute(opacities, 1));
          mistMesh.instanceMatrix.needsUpdate = true;
          mistMesh.frustumCulled = false;
          mistMesh.renderOrder = 2;
          mistGroup.add(mistMesh);
          this.sharedDisposableGeos.push(mistGeo);
          this.sharedDisposableMats.push(mistShaderMat);
        }
      }
      this.mistLayer = mistGroup;
      this.group.add(mistGroup);

      // Tier 2 Heavy Fog: barometric elevation profile + dense low-valley fog banks (leaves Tier 1 light mist untouched)
      if (!isSandstorm && !isDiamondVolcanoHaze && !isGlaciusCrystalHaze) {
        let minY = Infinity;
        let maxY = -Infinity;
        for (let i = 0; i < this.samples.length; i++) {
          const sy = this.samples[i].y;
          if (sy < minY) minY = sy;
          if (sy > maxY) maxY = sy;
        }
        if (!Number.isFinite(minY) || !Number.isFinite(maxY)) {
          minY = 0;
          maxY = 1;
        }
        const midY = (minY + maxY) * 0.5;
        const spanY = Math.max(1, maxY - minY);
        const isHeavyFogTrack = (planet.fogDensity || 0) >= 0.0045;
        this.fogElevationProfile = {
          minY,
          midY,
          maxY,
          spanY,
          isFoggy: true,
          isHeavyFogTrack,
        };
        this.buildHeavyFogBanks(planet, isLuna, isCity, isForest, isFrost, isVolcano, isKronos, isNight, mistColor, minY, midY, spanY, isHeavyFogTrack);
      }
    }

    if (isLuna) {
      // Keep animated orbital cargo shuttles patrolling high above the Luna-IX HDRI panorama
      // (primitive sky stars, flat rings, wireframe Earth & companion moon removed so HDRI shines cleanly)
      const shuttleGroup = new THREE.Group();
      for (let sh = 0; sh < 5; sh++) {
        const a = (sh / 5) * Math.PI * 2;
        const r = 345 * ws;
        const shuttle = buildOrbitalCargoShuttleRig(planet.accentHex, 1.55);
        shuttle.position.set(Math.cos(a) * r, 118 + (sh % 3) * 32, Math.sin(a) * r);
        shuttle.rotation.y = -a;
        shuttle.traverse((obj) => {
          if ((obj as THREE.Mesh).isMesh && obj.userData.opticalBeacon) {
            this.blinkingBeacons.push(obj as THREE.Mesh);
          }
        });
        shuttleGroup.add(shuttle);
        this.shipAudioAnchors.push({ obj: shuttle, maxRange: 460 * ws, gainScale: 0.72 });
      }
      this.orbitalShuttlesGroup = shuttleGroup;
      this.group.add(shuttleGroup);
    } else if (isKronos) {
      // =====================================================================
      // KRONOS-V STORM GAS GIANT SKYBOX (faithful to reference artwork):
      // Deep violet nebula starfield + giant banded purple/gold storm planet
      // with crackling lightning bolts + double icy crystalline planetary rings
      // + intersecting golden orbital hyper-rail + floating citadel silhouettes
      // + patrolling cyan-thruster space freighters.
      // =====================================================================
      const starVerts: number[] = [];
      for (let s = 0; s < 680; s++) {
        const theta = (s * 2.39996) % (Math.PI * 2);
        const phi = Math.acos(THREE.MathUtils.clamp(0.04 + ((s * 0.61803) % 0.96), 0.03, 0.99));
        const r = 482 * ws;
        starVerts.push(
          r * Math.sin(phi) * Math.cos(theta),
          r * Math.cos(phi),
          r * Math.sin(phi) * Math.sin(theta),
        );
      }
      const starGeo = new THREE.BufferGeometry();
      starGeo.setAttribute('position', new THREE.Float32BufferAttribute(starVerts, 3));
      this.group.add(
        new THREE.Points(
          starGeo,
          new THREE.PointsMaterial({ color: 0xe9d5ff, size: isNight ? 2.8 : 2.1, fog: false }),
        ),
      );

      // Procedural swirling purple/gold storm gas giant texture
      const pCanvas = document.createElement('canvas');
      pCanvas.width = 512;
      pCanvas.height = 256;
      const pCtx = pCanvas.getContext('2d');
      if (pCtx) {
        const grad = pCtx.createLinearGradient(0, 0, 0, 256);
        grad.addColorStop(0.0, '#3b1d6e');
        grad.addColorStop(0.18, '#6d28d9');
        grad.addColorStop(0.32, '#4c1d95');
        grad.addColorStop(0.45, '#d97706');
        grad.addColorStop(0.52, '#fbbf24');
        grad.addColorStop(0.60, '#7e22ce');
        grad.addColorStop(0.76, '#312e81');
        grad.addColorStop(0.88, '#9333ea');
        grad.addColorStop(1.0, '#2e1065');
        pCtx.fillStyle = grad;
        pCtx.fillRect(0, 0, 512, 256);
        // Storm bands
        for (let b = 0; b < 32; b++) {
          pCtx.fillStyle = b % 3 === 0 ? 'rgba(251,191,36,0.22)' : b % 2 === 0 ? 'rgba(192,132,252,0.18)' : 'rgba(15,23,42,0.24)';
          const y = (b / 32) * 256;
          pCtx.fillRect(0, y, 512, 4 + (b % 4) * 2);
        }
        // Swirling Great Cyclone Eyes
        const drawEye = (cx: number, cy: number, rx: number, ry: number) => {
          const eg = pCtx.createRadialGradient(cx, cy, 4, cx, cy, rx);
          eg.addColorStop(0, 'rgba(224,242,254,0.95)');
          eg.addColorStop(0.35, 'rgba(192,132,252,0.7)');
          eg.addColorStop(0.7, 'rgba(56,189,248,0.35)');
          eg.addColorStop(1, 'rgba(46,16,101,0)');
          pCtx.fillStyle = eg;
          pCtx.beginPath();
          pCtx.ellipse(cx, cy, rx, ry, 0.15, 0, Math.PI * 2);
          pCtx.fill();
        };
        drawEye(170, 58, 56, 22);
        drawEye(355, 192, 68, 28);
      }
      const gasTex = new THREE.CanvasTexture(pCanvas);
      gasTex.colorSpace = THREE.SRGBColorSpace;
      this.ownedTextures.push(gasTex);

      const giantGroup = new THREE.Group();
      const giantOrb = new THREE.Mesh(
        new THREE.SphereGeometry(132 * ws * 0.45, 36, 24),
        new THREE.MeshBasicMaterial({ map: gasTex, fog: false }),
      );
      const giantHalo = new THREE.Mesh(
        new THREE.SphereGeometry(142 * ws * 0.45, 28, 18),
        new THREE.MeshBasicMaterial({
          color: 0xa855f7,
          transparent: true,
          opacity: 0.18,
          side: THREE.BackSide,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          fog: false,
        }),
      );
      // Icy-blue double rings tilted across the looming gas giant
      const iceRingInner = new THREE.Mesh(
        new THREE.RingGeometry(165 * ws * 0.45, 205 * ws * 0.45, 64),
        new THREE.MeshBasicMaterial({
          color: 0xbae6fd,
          transparent: true,
          opacity: 0.48,
          side: THREE.DoubleSide,
          depthWrite: false,
          fog: false,
        }),
      );
      iceRingInner.rotation.x = Math.PI * 0.42;
      iceRingInner.rotation.y = 0.24;
      const iceRingOuter = new THREE.Mesh(
        new THREE.RingGeometry(214 * ws * 0.45, 232 * ws * 0.45, 64),
        new THREE.MeshBasicMaterial({
          color: 0x7dd3fc,
          transparent: true,
          opacity: 0.32,
          side: THREE.DoubleSide,
          depthWrite: false,
          fog: false,
        }),
      );
      iceRingOuter.rotation.x = Math.PI * 0.42;
      iceRingOuter.rotation.y = 0.24;
      // Procedural gas-giant sphere skipped so Kronos-V equirectangular panoramas show unobstructed

      // Flickering electric cyan & violet lightning bolts slashing across the storm giant
      for (let lb = 0; lb < 5; lb++) {
        const boltMat = new THREE.MeshBasicMaterial({
          color: lb % 2 === 0 ? 0x38bdf8 : 0xe879f9,
          transparent: true,
          opacity: 0.85,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          fog: false,
        });
        const bolt = new THREE.Mesh(new THREE.BoxGeometry(2.2 * ws, 42 * ws * 0.55, 0.8 * ws), boltMat);
        bolt.position.set(
          giantGroup.position.x + (lb - 2) * 32 * ws * 0.55,
          giantGroup.position.y + (lb % 2 === 0 ? 18 : -16) * ws * 0.5,
          giantGroup.position.z + 62 * ws * 0.46,
        );
        bolt.rotation.z = (lb % 2 === 0 ? 0.32 : -0.28) + lb * 0.08;
        this.kronosLightningBolts.push(bolt);
        this.group.add(bolt);
      }

      // Sweeping orbital double-ring sky canopy: Icy-blue ring + Golden intersecting hyper-rail!
      const orbitalGroup = new THREE.Group();
      const skyIceRing = new THREE.Mesh(
        new THREE.RingGeometry(360 * ws, 378 * ws, 80),
        new THREE.MeshBasicMaterial({
          color: 0xbae6fd,
          transparent: true,
          opacity: 0.32,
          side: THREE.DoubleSide,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          fog: false,
        }),
      );
      skyIceRing.rotation.x = Math.PI * 0.47;
      skyIceRing.rotation.y = 0.14;
      skyIceRing.position.y = 92 * ws * 0.65;

      const skyGoldRail = new THREE.Mesh(
        new THREE.RingGeometry(392 * ws, 399 * ws, 80),
        new THREE.MeshBasicMaterial({
          color: 0xfbbf24,
          transparent: true,
          opacity: 0.56,
          side: THREE.DoubleSide,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          fog: false,
        }),
      );
      skyGoldRail.rotation.x = Math.PI * 0.39;
      skyGoldRail.rotation.y = -0.34;
      skyGoldRail.position.y = 112 * ws * 0.65;
      orbitalGroup.add(skyIceRing, skyGoldRail);
      this.orbitalRingGroup = orbitalGroup;
      this.group.add(orbitalGroup);

      // Patrolling fleet of sleek cyan-thruster cruisers & floating distant citadels
      const cruiserGroup = new THREE.Group();
      for (let sh = 0; sh < 8; sh++) {
        const a = (sh / 8) * Math.PI * 2;
        const r = (340 + (sh % 2) * 32) * ws;
        const cruiser = buildKronosCruiserRig(planet.accentHex, 2.25);
        cruiser.position.set(Math.cos(a) * r, 108 + (sh % 4) * 36, Math.sin(a) * r);
        cruiser.rotation.y = -a;
        cruiserGroup.add(cruiser);
        this.shipAudioAnchors.push({ obj: cruiser, maxRange: 460 * ws, gainScale: 0.76 });
      }
      this.orbitalShuttlesGroup = cruiserGroup;
      this.group.add(cruiserGroup);

      // Distant floating gothic citadels crowning the outer ring skyline
      for (let ct = 0; ct < 6; ct++) {
        const a = (ct / 6) * Math.PI * 2 + 0.38;
        const r = 368 * ws;
        const cit = buildKronosCitadelRig(planet.accentHex, 1.85 + (ct % 2) * 0.4, ct);
        cit.group.position.set(Math.cos(a) * r, 55 + (ct % 3) * 28, Math.sin(a) * r);
        cit.group.rotation.y = -a;
        this.blinkingBeacons.push(cit.beacon);
        this.group.add(cit.group);
      }

      // Luminous violet storm cloud horizon puffs
      const cloudGroup = new THREE.Group();
      const cloudMat = new THREE.MeshBasicMaterial({
        color: envBiome === 'kronos_rings' ? 0x7dd3fc : envBiome === 'kronos_hyperrail' ? 0xfbbf24 : 0xa855f7,
        transparent: true,
        opacity: isNight ? 0.14 : 0.2,
        depthWrite: false,
        fog: false,
      });
      for (let c = 0; c < 20; c++) {
        const a = (c / 20) * Math.PI * 2;
        const dist = (355 + (c % 3) * 28) * ws;
        const puff = new THREE.Mesh(new THREE.DodecahedronGeometry(30 + (c % 4) * 10, 1), cloudMat);
        puff.scale.set(3.2, 0.44, 1.6);
        puff.position.set(Math.cos(a) * dist, 96 + (c % 5) * 18, Math.sin(a) * dist);
        puff.rotation.y = -a;
        cloudGroup.add(puff);
      }
      this.cloudLayer = cloudGroup;
      this.group.add(cloudGroup);
    } else if (isVolcano) {
      // Ares IV Mars Forge Skybox (from concept art: golden orbital rings, satellites, crimson Phobos, smoking Olympus silhouette)
      const starVerts: number[] = [];
      for (let s = 0; s < 520; s++) {
        const theta = (s * 2.39996) % (Math.PI * 2);
        const phi = Math.acos(THREE.MathUtils.clamp(0.06 + ((s * 0.61803) % 0.94), 0.04, 0.99));
        const r = 475 * ws;
        starVerts.push(
          r * Math.sin(phi) * Math.cos(theta),
          r * Math.cos(phi),
          r * Math.sin(phi) * Math.sin(theta),
        );
      }
      const starGeo = new THREE.BufferGeometry();
      starGeo.setAttribute('position', new THREE.Float32BufferAttribute(starVerts, 3));
      this.group.add(
        new THREE.Points(
          starGeo,
          new THREE.PointsMaterial({ color: 0xffe4e6, size: isNight ? 2.6 : 1.7, fog: false }),
        ),
      );

      // Golden orbital ring arcs encircling Mars Forge sky
      const orbitalGroup = new THREE.Group();
      const marsRingHex = envBiome === 'mars_polar' ? 0x7dd3fc : 0xfbbf24;
      const goldRingMat = new THREE.MeshBasicMaterial({
        color: marsRingHex,
        transparent: true,
        opacity: 0.44,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        fog: false,
      });
      const mainArc = new THREE.Mesh(new THREE.RingGeometry(365 * ws, 372 * ws, 72), goldRingMat);
      mainArc.rotation.x = Math.PI * 0.45;
      mainArc.rotation.y = -0.22;
      mainArc.position.y = 88 * ws;
      const outerArc = new THREE.Mesh(new THREE.RingGeometry(414 * ws, 418 * ws, 72), goldRingMat.clone());
      (outerArc.material as THREE.MeshBasicMaterial).opacity = 0.24;
      outerArc.rotation.x = Math.PI * 0.47;
      outerArc.rotation.y = 0.16;
      outerArc.position.y = 104 * ws;
      orbitalGroup.add(mainArc, outerArc);
      this.orbitalRingGroup = orbitalGroup;
      this.group.add(orbitalGroup);

      // Orbiting solar satellites & industrial ore freighters
      const satGroup = new THREE.Group();
      for (let sh = 0; sh < 6; sh++) {
        const a = (sh / 6) * Math.PI * 2;
        const r = 348 * ws;
        const craft =
          sh % 2 === 0
            ? buildMarsSatelliteRig(planet.accentHex, 1.95)
            : buildOrbitalCargoShuttleRig(planet.accentHex, 1.7);
        craft.position.set(Math.cos(a) * r, 128 + (sh % 3) * 34, Math.sin(a) * r);
        craft.rotation.y = -a;
        craft.traverse((obj) => {
          if ((obj as THREE.Mesh).isMesh && obj.userData.opticalBeacon) {
            this.blinkingBeacons.push(obj as THREE.Mesh);
          }
        });
        satGroup.add(craft);
        if (sh % 2 !== 0) {
          this.shipAudioAnchors.push({ obj: craft, maxRange: 460 * ws, gainScale: 0.72 });
        }
      }
      this.orbitalShuttlesGroup = satGroup;
      this.group.add(satGroup);

      // Duplicate Phobos sphere, pancake cloud puffs & flat Olympus volcano cone skipped so Ares IV panoramas show cleanly
    } else {
      // 2. Giant Distant Planet + Planetary Ring in Upper Sky
      const planetGroup = new THREE.Group();
      const orbColor = isFrost ? 0x7dd3fc : isVolcano ? 0xfb7185 : 0xf59e0b;
      const orb = new THREE.Mesh(
        new THREE.SphereGeometry(48, 24, 18),
        new THREE.MeshStandardMaterial({
          color: orbColor,
          emissive: orbColor,
          emissiveIntensity: 0.25,
          roughness: 0.85,
          fog: false,
        }),
      );
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(64, 92, 48),
        new THREE.MeshBasicMaterial({
          color: planet.accentHex,
          transparent: true,
          opacity: 0.32,
          side: THREE.DoubleSide,
          fog: false,
        }),
      );
      ring.rotation.x = Math.PI * 0.38;
      ring.rotation.y = 0.32;
      planetGroup.add(orb, ring);
      planetGroup.position.set(-280, 195, -340);
      this.group.add(planetGroup);

      // Companion Moon
      const moon = new THREE.Mesh(
        new THREE.SphereGeometry(16, 16, 12),
        new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.9, fog: false }),
      );
      moon.position.set(270, 165, -320);
      this.group.add(moon);

      // 3. Soft Layered Horizon Cloud Mist (replaces flat oval pancake dodecahedrons!)
      const cloudGroup = new THREE.Group();
      this.cloudLayer = cloudGroup;
      this.group.add(cloudGroup);
    }

    // 4. 360° Distant Industrial Skyline & Jagged Mountain Silhouettes on Horizon
    // Skip giant horizon pyramids/towers on HDR tracks so real HDR horizons stay unobstructed
    if (isKronos || isPineHollowHdr || isTerraSnowHdr || isTerraCityHdr || isMarsHdr) return;
    const canyonHorizonPbr = isTerraCanyonHdr ? this.createPhotorealCanyonRockPbrTextures(10) : null;
    const silhouetteMat = canyonHorizonPbr
      ? new THREE.MeshStandardMaterial({
          color: isNight ? 0x5c473e : 0xb08a6d,
          map: canyonHorizonPbr.map,
          bumpMap: canyonHorizonPbr.bumpMap,
          bumpScale: 1.05,
          roughnessMap: canyonHorizonPbr.roughnessMap,
          roughness: 1.0,
          metalness: 0.04,
          envMapIntensity: 0.22,
          flatShading: false,
        })
      : new THREE.MeshStandardMaterial({
          color: planet.cliffHex,
          roughness: 0.95,
          flatShading: true,
        });
    const beaconMat = new THREE.MeshBasicMaterial({ color: planet.accentHex });

    for (let i = 0; i < 36; i++) {
      const a = (i / 36) * Math.PI * 2;
      const r = (345 + (i % 3) * 16) * ws;
      const sx = Math.cos(a) * r;
      const sz = Math.sin(a) * r;

      if (isTerraCanyonHdr) {
        // Lower, organically smoothed sandstone mesas & rounded canyon ridges so the dusk HDR sky stays open
        const mesaH = 22 + (i % 5) * 7.5;
        const baseR = 34 + (i % 3) * 11;
        const topR = i % 2 === 0 ? baseR * 0.56 : baseR * 0.28;
        const mesaGeo = new THREE.CylinderGeometry(topR, baseR, mesaH, 20, 4);
        const mPos = mesaGeo.attributes.position;
        for (let vi = 0; vi < mPos.count; vi++) {
          const vx = mPos.getX(vi);
          const vy = mPos.getY(vi);
          const vz = mPos.getZ(vi);
          const ang = Math.atan2(vz, vx);
          const ridge = 1 + Math.sin(ang * 3 + i * 1.1) * 0.14 + Math.cos(ang * 5 - vy * 0.09) * 0.08;
          mPos.setX(vi, vx * ridge);
          mPos.setZ(vi, vz * ridge);
          if (vy > mesaH * 0.42) {
            mPos.setY(vi, vy + Math.sin(ang * 2.5 + i) * 2.6);
          }
        }
        mesaGeo.computeVertexNormals();
        const mesa = new THREE.Mesh(mesaGeo, silhouetteMat);
        mesa.position.set(sx, mesaH * 0.5 - 12, sz);
        mesa.rotation.y = i * 0.7;
        this.group.add(mesa);
      } else if (i % 3 === 0) {
        // Distant industrial refinery / lunar radar array megastructure silhouette
        const mega = new THREE.Group();
        const towerH = (48 + (i % 4) * 18) * (isLuna ? 1.35 : 1);
        const body = new THREE.Mesh(new THREE.CylinderGeometry(8 * (isLuna ? 1.25 : 1), 12 * (isLuna ? 1.25 : 1), towerH, 8), silhouetteMat);
        body.position.y = towerH * 0.5 - 12;
        const sidePod = new THREE.Mesh(new THREE.BoxGeometry(22, towerH * 0.55, 14), silhouetteMat);
        sidePod.position.set(10, towerH * 0.27 - 12, 0);
        const topLight = new THREE.Mesh(new THREE.SphereGeometry(2.0, 6, 6), beaconMat);
        topLight.position.y = towerH - 11;
        mega.add(body, sidePod, topLight);
        mega.position.set(sx, 0, sz);
        mega.lookAt(0, 0, 0);
        this.group.add(mega);
      } else {
        // Sculpted distant mountain crag / lunar crater rim
        const peakH = ((isLuna ? 48 : 52) + (i % 5) * 16) * (isLuna ? 1.2 : 1);
        const peak = new THREE.Mesh(new THREE.ConeGeometry((28 + (i % 3) * 8) * (isLuna ? 1.35 : 1), peakH, 6), silhouetteMat);
        peak.position.set(sx, peakH * 0.5 - 14, sz);
        peak.rotation.y = i * 0.7;
        this.group.add(peak);
      }
    }
  }

  private createPhotorealCanyonRockPbrTextures(repeatCount = 28): {
    map: THREE.CanvasTexture;
    bumpMap: THREE.CanvasTexture;
    roughnessMap: THREE.CanvasTexture;
  } {
    const size = 512;
    const mapCanvas = document.createElement('canvas');
    mapCanvas.width = size;
    mapCanvas.height = size;
    const mCtx = mapCanvas.getContext('2d')!;

    const bumpCanvas = document.createElement('canvas');
    bumpCanvas.width = size;
    bumpCanvas.height = size;
    const bCtx = bumpCanvas.getContext('2d')!;

    const roughCanvas = document.createElement('canvas');
    roughCanvas.width = size;
    roughCanvas.height = size;
    const rCtx = roughCanvas.getContext('2d')!;

    // Warm dry canyon sandstone & earth base matching canyon_dusk.hdr
    mCtx.fillStyle = '#7e5940';
    mCtx.fillRect(0, 0, size, size);
    bCtx.fillStyle = '#7c7c7c';
    bCtx.fillRect(0, 0, size, size);
    rCtx.fillStyle = '#dcdcdc';
    rCtx.fillRect(0, 0, size, size);

    let seed = 4242;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };

    // Stratified sedimentary canyon bands (seamless horizontally)
    for (let i = 0; i < 64; i++) {
      const y = (i / 64) * size + (rand() - 0.5) * 6;
      const h = 4 + rand() * 14;
      const tone = rand();
      const mCol =
        tone < 0.25
          ? `rgba(88, 56, 38, ${0.28 + rand() * 0.24})`
          : tone < 0.58
          ? `rgba(146, 98, 66, ${0.22 + rand() * 0.2})`
          : tone < 0.82
          ? `rgba(116, 82, 58, ${0.25 + rand() * 0.2})`
          : `rgba(176, 132, 96, ${0.2 + rand() * 0.16})`;
      const bVal = tone < 0.35 ? 62 : tone > 0.72 ? 192 : 128;
      const rVal = tone < 0.35 ? 210 : tone > 0.75 ? 245 : 226;
      mCtx.fillStyle = mCol;
      mCtx.fillRect(0, y, size, h);
      bCtx.fillStyle = `rgba(${bVal}, ${bVal}, ${bVal}, 0.26)`;
      bCtx.fillRect(0, y, size, h);
      rCtx.fillStyle = `rgba(${rVal}, ${rVal}, ${rVal}, 0.28)`;
      rCtx.fillRect(0, y, size, h);
    }

    // Wrapped rocky patches, weathered dust pockets & scree variation
    const stampWrapped = (ctx: CanvasRenderingContext2D, x: number, y: number, r: number, color: string) => {
      ctx.fillStyle = color;
      for (let ox = -size; ox <= size; ox += size) {
        if (x + ox + r < 0 || x + ox - r > size) continue;
        for (let oy = -size; oy <= size; oy += size) {
          if (y + oy + r < 0 || y + oy - r > size) continue;
          ctx.beginPath();
          ctx.arc(x + ox, y + oy, r, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    };
    for (let i = 0; i < 220; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const r = 12 + rand() * 36;
      const k = rand();
      if (k < 0.34) {
        stampWrapped(mCtx, x, y, r, `rgba(64, 42, 28, ${0.14 + rand() * 0.18})`);
        stampWrapped(bCtx, x, y, r, `rgba(42, 42, 42, ${0.16 + rand() * 0.16})`);
        stampWrapped(rCtx, x, y, r, `rgba(204, 204, 204, ${0.22 + rand() * 0.16})`);
      } else if (k < 0.7) {
        stampWrapped(mCtx, x, y, r, `rgba(154, 108, 72, ${0.12 + rand() * 0.16})`);
        stampWrapped(bCtx, x, y, r, `rgba(164, 164, 164, ${0.14 + rand() * 0.16})`);
        stampWrapped(rCtx, x, y, r, `rgba(242, 242, 242, ${0.2 + rand() * 0.16})`);
      } else {
        stampWrapped(mCtx, x, y, r, `rgba(182, 146, 112, ${0.1 + rand() * 0.14})`);
        stampWrapped(bCtx, x, y, r, `rgba(196, 196, 196, ${0.14 + rand() * 0.14})`);
      }
    }

    // Eroded rock fissures & dry fracture veins
    for (let i = 0; i < 360; i++) {
      let x = rand() * size;
      let y = rand() * size;
      const segs = 3 + Math.floor(rand() * 4);
      mCtx.strokeStyle = rand() > 0.3 ? 'rgba(48, 30, 20, 0.34)' : 'rgba(188, 152, 118, 0.24)';
      mCtx.lineWidth = 0.8 + rand() * 1.4;
      bCtx.strokeStyle = 'rgba(26, 26, 26, 0.42)';
      bCtx.lineWidth = mCtx.lineWidth + 0.5;
      mCtx.beginPath();
      bCtx.beginPath();
      mCtx.moveTo(x, y);
      bCtx.moveTo(x, y);
      for (let s = 0; s < segs; s++) {
        x += (rand() - 0.5) * 28;
        y += (rand() - 0.2) * 18;
        mCtx.lineTo(x, y);
        bCtx.lineTo(x, y);
      }
      mCtx.stroke();
      bCtx.stroke();
    }

    // Fine dry gravel & stone grain speckle
    for (let i = 0; i < 4200; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const r = 0.8 + rand() * 2.4;
      const isLight = rand() > 0.52;
      mCtx.fillStyle = isLight ? 'rgba(198, 162, 126, 0.24)' : 'rgba(46, 30, 20, 0.26)';
      mCtx.fillRect(x, y, r, r);
      bCtx.fillStyle = isLight ? 'rgba(218, 218, 218, 0.28)' : 'rgba(32, 32, 32, 0.3)';
      bCtx.fillRect(x, y, r, r);
    }

    const configure = (canvas: HTMLCanvasElement, isColor: boolean): THREE.CanvasTexture => {
      const tex = new THREE.CanvasTexture(canvas);
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.RepeatWrapping;
      tex.repeat.set(repeatCount, repeatCount);
      tex.generateMipmaps = true;
      tex.minFilter = THREE.LinearMipmapLinearFilter;
      tex.magFilter = THREE.LinearFilter;
      tex.anisotropy = getOptimalPbrAnisotropy(4);
      tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
      tex.needsUpdate = true;
      this.ownedTextures.push(tex);
      return tex;
    };

    return {
      map: configure(mapCanvas, true),
      bumpMap: configure(bumpCanvas, false),
      roughnessMap: configure(roughCanvas, false),
    };
  }

  private createPhotorealGrassPbrTextures(): {
    map: THREE.CanvasTexture;
    bumpMap: THREE.CanvasTexture;
    roughnessMap: THREE.CanvasTexture;
  } {
    const size = 512;
    const mapCanvas = document.createElement('canvas');
    mapCanvas.width = size;
    mapCanvas.height = size;
    const mCtx = mapCanvas.getContext('2d')!;

    const bumpCanvas = document.createElement('canvas');
    bumpCanvas.width = size;
    bumpCanvas.height = size;
    const bCtx = bumpCanvas.getContext('2d')!;

    const roughCanvas = document.createElement('canvas');
    roughCanvas.width = size;
    roughCanvas.height = size;
    const rCtx = roughCanvas.getContext('2d')!;

    // Base rich natural meadow green + organic earth undertone
    mCtx.fillStyle = '#4a6432';
    mCtx.fillRect(0, 0, size, size);
    bCtx.fillStyle = '#787878';
    bCtx.fillRect(0, 0, size, size);
    rCtx.fillStyle = '#e0e0e0';
    rCtx.fillRect(0, 0, size, size);

    let seed = 1337;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };

    // Seamless wrapped patch stamps for mossy turf, sunlit grass & dark damp soil
    const stampWrapped = (
      ctx: CanvasRenderingContext2D,
      x: number,
      y: number,
      r: number,
      color: string,
    ) => {
      ctx.fillStyle = color;
      for (let ox = -size; ox <= size; ox += size) {
        if (x + ox + r < 0 || x + ox - r > size) continue;
        for (let oy = -size; oy <= size; oy += size) {
          if (y + oy + r < 0 || y + oy - r > size) continue;
          ctx.beginPath();
          ctx.arc(x + ox, y + oy, r, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    };

    // Macro organic turf/soil breakup
    for (let i = 0; i < 240; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const r = 18 + rand() * 44;
      const kind = rand();
      if (kind < 0.28) {
        // Damp forest soil / humus patch
        stampWrapped(mCtx, x, y, r, `rgba(74, 58, 36, ${0.14 + rand() * 0.2})`);
        stampWrapped(bCtx, x, y, r, `rgba(48, 48, 48, ${0.12 + rand() * 0.16})`);
        stampWrapped(rCtx, x, y, r, `rgba(212, 212, 212, ${0.22 + rand() * 0.18})`);
      } else if (kind < 0.65) {
        // Deep moss & shaded meadow
        stampWrapped(mCtx, x, y, r, `rgba(48, 76, 30, ${0.16 + rand() * 0.2})`);
        stampWrapped(bCtx, x, y, r, `rgba(148, 148, 148, ${0.12 + rand() * 0.16})`);
        stampWrapped(rCtx, x, y, r, `rgba(232, 232, 232, ${0.18 + rand() * 0.18})`);
      } else {
        // Sunlit warm olive/ryegrass patch
        stampWrapped(mCtx, x, y, r, `rgba(104, 128, 52, ${0.14 + rand() * 0.18})`);
        stampWrapped(bCtx, x, y, r, `rgba(168, 168, 168, ${0.14 + rand() * 0.16})`);
        stampWrapped(rCtx, x, y, r, `rgba(246, 246, 246, ${0.2 + rand() * 0.16})`);
      }
    }

    // Fine pebble & soil crumb speckle
    for (let i = 0; i < 1200; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const r = 1.0 + rand() * 2.8;
      const isLight = rand() > 0.55;
      mCtx.fillStyle = isLight ? 'rgba(138, 126, 86, 0.22)' : 'rgba(42, 34, 22, 0.24)';
      mCtx.fillRect(x, y, r, r);
      bCtx.fillStyle = isLight ? 'rgba(195, 195, 195, 0.28)' : 'rgba(38, 38, 38, 0.28)';
      bCtx.fillRect(x, y, r, r);
    }

    // Thousands of overlapping curved grass-blade strokes for crisp photorealistic turf detail
    for (let i = 0; i < 6500; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const len = 4 + rand() * 11;
      const ang = (rand() - 0.5) * Math.PI * 1.1;
      const ex = x + Math.sin(ang) * len;
      const ey = y - Math.cos(ang) * len;
      const shade = rand();

      let strokeColor = 'rgba(72, 108, 40, 0.52)';
      let bumpColor = 'rgba(175, 175, 175, 0.35)';
      let roughColor = 'rgba(225, 225, 225, 0.24)';
      if (shade < 0.2) {
        strokeColor = 'rgba(36, 56, 22, 0.55)';
        bumpColor = 'rgba(65, 65, 65, 0.32)';
      } else if (shade > 0.86) {
        strokeColor = 'rgba(148, 152, 74, 0.44)'; // dry straw / sunlit tips
        bumpColor = 'rgba(228, 228, 228, 0.42)';
        roughColor = 'rgba(248, 248, 248, 0.3)';
      } else if (shade > 0.56) {
        strokeColor = 'rgba(98, 134, 48, 0.48)';
        bumpColor = 'rgba(204, 204, 204, 0.38)';
      }

      const lw = 0.7 + rand() * 1.15;
      mCtx.strokeStyle = strokeColor;
      mCtx.lineWidth = lw;
      mCtx.beginPath();
      mCtx.moveTo(x, y);
      mCtx.lineTo(ex, ey);
      mCtx.stroke();

      bCtx.strokeStyle = bumpColor;
      bCtx.lineWidth = lw;
      bCtx.beginPath();
      bCtx.moveTo(x, y);
      bCtx.lineTo(ex, ey);
      bCtx.stroke();

      if (i % 3 === 0) {
        rCtx.strokeStyle = roughColor;
        rCtx.lineWidth = lw + 0.4;
        rCtx.beginPath();
        rCtx.moveTo(x, y);
        rCtx.lineTo(ex, ey);
        rCtx.stroke();
      }
    }

    const configure = (canvas: HTMLCanvasElement, isColor: boolean): THREE.CanvasTexture => {
      const tex = new THREE.CanvasTexture(canvas);
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.RepeatWrapping;
      tex.repeat.set(38, 38);
      tex.generateMipmaps = true;
      tex.minFilter = THREE.LinearMipmapLinearFilter;
      tex.magFilter = THREE.LinearFilter;
      tex.anisotropy = getOptimalPbrAnisotropy(4);
      tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
      tex.needsUpdate = true;
      this.ownedTextures.push(tex);
      return tex;
    };

    return {
      map: configure(mapCanvas, true),
      bumpMap: configure(bumpCanvas, false),
      roughnessMap: configure(roughCanvas, false),
    };
  }

  private buildSculptedTerrain(planet: PlanetConfig, textures: ProceduralTextures): void {
    const ws = this.worldScale;
    const isPineHollowHdr = planet.id === 'pine_hollow' || planet.id === 'mist_timberline';
    const isTerraSnowHdr = planet.biomeTheme === 'terra' && planet.envBiome === 'snow';
    const isTerraCanyonHdr = planet.biomeTheme === 'terra' && (planet.envBiome === 'desert' || planet.envBiome === 'cliffs');
    const size = 760 * ws;
    const isRockReliefTerrain =
      planet.id === 'aegir_ice_canyon' ||
      planet.biomeTheme === 'mars' ||
      planet.biomeTheme === 'luna' ||
      (planet.biomeTheme === 'terra' && planet.envBiome !== 'forest');
    const segs = isPineHollowHdr || isTerraSnowHdr || isTerraCanyonHdr || isRockReliefTerrain ? 128 : ws > 1.35 ? 112 : 96;
    const geo = new THREE.PlaneGeometry(size, size, segs, segs);
    geo.rotateX(-Math.PI / 2);

    const pos = geo.attributes.position;
    if (planet.biomeTheme === 'kronos') {
      // Swirling storm-giant cloud abyss well below the lowest elevated viaduct plunge!
      for (let i = 0; i < pos.count; i++) {
        const vx = pos.getX(i);
        const vz = pos.getZ(i);
        const wave = Math.sin(vx * 0.014) * 6.5 + Math.cos(vz * 0.014) * 6.5;
        pos.setY(i, -62 + wave);
      }
    } else {
      for (let i = 0; i < pos.count; i++) {
        const vx = pos.getX(i);
        const vz = pos.getZ(i);
        let proj = this.projectPointCoarse(vx, vz);
        if (this.isMarsCanyonFloor) {
          for (let si = 0; si < this.shortcuts.length; si++) {
            const scProj = this.projectOnPolyline(this.shortcuts[si].samples, false, vx, vz);
            if (scProj.distSq < proj.distSq) proj = scProj;
          }
        }
        pos.setY(i, this.getTerrainFloorAt(vx, vz, proj));
      }
    }
    geo.computeVertexNormals();

    let kronosCloudTex: THREE.CanvasTexture | null = null;
    if (planet.biomeTheme === 'kronos') {
      const kc = document.createElement('canvas');
      kc.width = 512;
      kc.height = 512;
      const ctx = kc.getContext('2d');
      if (ctx) {
        const rg = ctx.createRadialGradient(256, 256, 20, 256, 256, 260);
        rg.addColorStop(0.0, planet.envBiome === 'kronos_rings' ? '#0c4a6e' : '#6d28d9');
        rg.addColorStop(0.45, '#3b0764');
        rg.addColorStop(0.72, '#d97706');
        rg.addColorStop(1.0, '#1e1b4b');
        ctx.fillStyle = rg;
        ctx.fillRect(0, 0, 512, 512);
        for (let r = 0; r < 14; r++) {
          ctx.strokeStyle = r % 3 === 0 ? 'rgba(56,189,248,0.28)' : 'rgba(251,191,36,0.22)';
          ctx.lineWidth = 5 + (r % 3) * 3;
          ctx.beginPath();
          ctx.arc(256, 256, 36 + r * 17, r * 0.4, r * 0.4 + Math.PI * 1.45);
          ctx.stroke();
        }
      }
      kronosCloudTex = new THREE.CanvasTexture(kc);
      kronosCloudTex.colorSpace = THREE.SRGBColorSpace;
      this.ownedTextures.push(kronosCloudTex);
    }

    const grassPbr = isPineHollowHdr ? this.createPhotorealGrassPbrTextures() : null;
    const canyonPbr = isTerraCanyonHdr ? this.createPhotorealCanyonRockPbrTextures(32) : null;
    const isAegirRockGround = planet.id === 'aegir_ice_canyon';
    const isMarsRockGround = planet.biomeTheme === 'mars';
    const isLunaRockGround = planet.biomeTheme === 'luna';
    const isTerraDesertGround = planet.biomeTheme === 'terra' && planet.envBiome === 'desert';
    const isTerraCliffsGround = planet.biomeTheme === 'terra' && planet.envBiome === 'cliffs';
    const isTerraIndustrialGround = planet.biomeTheme === 'terra' && planet.envBiome === 'industrial';
    const isTerraCityGround = planet.biomeTheme === 'terra' && planet.envBiome === 'city';
    const isTerraForestGround =
      planet.biomeTheme === 'terra' && planet.envBiome === 'forest';
    const isTerraSnowGround =
      (planet.biomeTheme === 'terra' &&
        planet.envBiome === 'snow' &&
        planet.id !== 'aegir_ice_canyon') ||
      (planet.biomeTheme === 'mars' && planet.envBiome === 'mars_polar');
    const isTerraGreyGround = isTerraIndustrialGround || isTerraCityGround;
    const isTerraRockGround = isTerraDesertGround || isTerraCliffsGround;
    const isTerraPbrGround = isTerraRockGround || isTerraGreyGround || isTerraForestGround || isTerraSnowGround;
    const isTerraNightCliffs = isTerraCliffsGround && planet.timeOfDay === 'night';

    const isMarsObsidianGround =
      isMarsRockGround && (planet.id === 'obsidian_core' || planet.id === 'ares_olympus_boss');
    const isMarsDustTrailGround =
      isMarsRockGround &&
      !isTerraSnowGround &&
      (planet.envBiome === 'mars_dustsea' ||
        planet.envBiome === 'mars_rift' ||
        planet.id === 'new_mojave');

    let rockFaceDiff: THREE.Texture | null = null;
    let rockFaceNor: THREE.Texture | null = null;
    let rockFaceRough: THREE.Texture | null = null;
    let terrainBlendDiff: THREE.Texture | null = null;
    let terrainBlendBasePath = '';
    let rockFaceDiffUrl = '';
    let rockFaceNorUrl = '';
    let rockFaceRoughUrl = '';
    const pbrAniso = getOptimalPbrAnisotropy(4);
    if (isAegirRockGround || isMarsRockGround || isLunaRockGround || isTerraPbrGround) {
      const groundRepeat = isTerraSnowGround
        ? 58
        : isTerraForestGround
        ? 68
        : isTerraGreyGround
        ? 56
        : isTerraDesertGround
        ? 72
        : isTerraCliffsGround
        ? 64
        : 76;

      let primaryBase = '/3d/textures/rock_face_04';
      let primaryDiffFile = 'rock_face_04_diff_2k.jpg';
      let primaryRoughFile = 'rock_face_04_rough_2k.jpg';
      if (isTerraGreyGround) {
        primaryBase = '/3d/textures/ground_grey';
        primaryDiffFile = 'ground_grey_disp_2k.jpg';
        primaryRoughFile = 'ground_grey_rough_ao_2k.jpg';
        terrainBlendBasePath = '/3d/textures/rocky_gravel';
      } else if (isTerraSnowGround) {
        primaryBase = '/3d/textures/snow_02';
        primaryDiffFile = 'snow_02_diff_2k.jpg';
        primaryRoughFile = 'snow_02_rough_2k.jpg';
        terrainBlendBasePath = '/3d/textures/rock_face_04';
      } else if (isTerraForestGround) {
        primaryBase = '/3d/textures/leafy_grass';
        primaryDiffFile = 'leafy_grass_diff_2k.jpg';
        primaryRoughFile = 'leafy_grass_rough_2k.jpg';
        terrainBlendBasePath =
          planet.weather === 'fog' || planet.timeOfDay === 'night'
            ? '/3d/textures/mud_forest'
            : '/3d/textures/roots';
      } else if (isTerraCliffsGround && !isTerraNightCliffs) {
        primaryBase = '/3d/textures/aerial_grass_rock';
        primaryDiffFile = 'aerial_grass_rock_diff_2k.jpg';
        primaryRoughFile = 'aerial_grass_rock_rough_2k.jpg';
        terrainBlendBasePath = '/3d/textures/rocky_trail_02';
      } else if (isTerraDesertGround) {
        primaryBase = '/3d/textures/gravelly_sand';
        primaryDiffFile = 'gravelly_sand_diff_2k.jpg';
        primaryRoughFile = 'gravelly_sand_rough_2k.jpg';
        terrainBlendBasePath = '/3d/textures/sandy_gravel_02';
      } else if (isLunaRockGround || isTerraNightCliffs || isMarsObsidianGround) {
        primaryBase = '/3d/textures/dark_rock';
        primaryDiffFile = 'dark_rock_diff_2k.jpg';
        primaryRoughFile = 'dark_rock_rough_2k.jpg';
        terrainBlendBasePath = isLunaRockGround ? '/3d/textures/ground_grey' : '/3d/textures/rocky_gravel';
      } else if (isMarsRockGround) {
        primaryBase = '/3d/textures/red_laterite_soil_stones';
        primaryDiffFile = 'red_laterite_soil_stones_diff_2k.jpg';
        primaryRoughFile = 'red_laterite_soil_stones_rough_2k.jpg';
        terrainBlendBasePath = isMarsDustTrailGround ? '/3d/textures/rocky_trail_02' : '/3d/textures/rock_face_04';
      } else {
        terrainBlendBasePath = '/3d/textures/snow_02';
      }

      const diffUrl = `/3d/textures/${primaryDiffFile}`;
      const norUrl = `${primaryBase}_nor_gl_2k.jpg`;
      const roughUrl = `/3d/textures/${primaryRoughFile}`;

      rockFaceDiffUrl = diffUrl;
      rockFaceNorUrl = norUrl;
      rockFaceRoughUrl = roughUrl;

      rockFaceDiff = loadCachedPbrTextureClone(diffUrl, {
        srgb: true,
        repeatX: groundRepeat,
        repeatY: groundRepeat,
        anisotropy: pbrAniso,
      });

      rockFaceNor = loadCachedPbrTextureClone(norUrl, {
        srgb: false,
        repeatX: groundRepeat,
        repeatY: groundRepeat,
        anisotropy: pbrAniso,
      });

      rockFaceRough = loadCachedPbrTextureClone(roughUrl, {
        srgb: false,
        repeatX: groundRepeat,
        repeatY: groundRepeat,
        anisotropy: pbrAniso,
      });

      const blendDiffUrl =
        terrainBlendBasePath === '/3d/textures/ground_grey'
          ? '/3d/textures/ground_grey_disp_2k.jpg'
          : `${terrainBlendBasePath}_diff_2k.jpg`;
      terrainBlendDiff = loadCachedPbrTextureClone(blendDiffUrl, {
        srgb: true,
        repeatX: 1,
        repeatY: 1,
        anisotropy: pbrAniso,
      });

      this.ownedTextures.push(rockFaceDiff, rockFaceNor, rockFaceRough, terrainBlendDiff);
    }

    const marsRockTint = isMarsRockGround && !isTerraSnowGround
      ? new THREE.Color(isMarsObsidianGround ? 0x6b5a58 : 0xdcb09c)
      : null;
    const terraRockTint = isTerraDesertGround
      ? new THREE.Color(0xdfd0bc)
      : isTerraForestGround
      ? new THREE.Color(0xcad6c2)
      : isTerraCliffsGround
      ? isTerraNightCliffs
        ? new THREE.Color(0x706c75)
        : new THREE.Color(0xd2d6cc)
      : isTerraIndustrialGround
      ? new THREE.Color(planet.groundHex).multiplyScalar(1.18)
      : isTerraCityGround
      ? new THREE.Color(planet.groundHex).multiplyScalar(1.15)
      : isTerraSnowGround
      ? new THREE.Color(0xe1ecf8)
      : null;

    const rockGroundColor = isLunaRockGround
      ? 0x7a828f
      : isAegirRockGround
      ? 0x4b89ab
      : terraRockTint ?? marsRockTint ?? planet.groundHex;
    const rockGroundEmissive = isLunaRockGround
      ? 0x0f131a
      : isAegirRockGround
      ? 0x0b2438
      : isTerraNightCliffs
      ? 0x120f18
      : planet.skyHex;
    const rockGroundEmissiveIntensity = isLunaRockGround
      ? 0.16
      : isAegirRockGround
      ? 0.22
      : isTerraCityGround || isTerraSnowGround
      ? 0.12
      : isTerraIndustrialGround
      ? 0.14
      : isTerraDesertGround
      ? 0.16
      : isTerraCliffsGround
      ? 0.18
      : 0.24;
    const rockGroundRoughness = isLunaRockGround
      ? 0.78
      : isAegirRockGround
      ? 0.78
      : isTerraDesertGround || isTerraIndustrialGround
      ? 0.88
      : isTerraSnowGround
      ? 0.86
      : isTerraCityGround || isTerraCliffsGround
      ? 0.82
      : isTerraNightCliffs
      ? 0.80
      : 0.80;
    const rockGroundMetalness = isLunaRockGround
      ? 0.12
      : isAegirRockGround
      ? 0.08
      : isTerraCityGround || isTerraNightCliffs
      ? 0.10
      : isTerraDesertGround
      ? 0.03
      : isTerraIndustrialGround || isTerraSnowGround
      ? 0.04
      : 0.06;
    const rockGroundEnvIntensity = isLunaRockGround
      ? 0.48
      : isAegirRockGround
      ? 0.45
      : isTerraSnowGround
      ? 0.22
      : isTerraIndustrialGround
      ? 0.24
      : isTerraDesertGround
      ? 0.28
      : isTerraCityGround
      ? 0.30
      : isTerraNightCliffs
      ? 0.38
      : isTerraCliffsGround
      ? 0.34
      : 0.42;
    const rockGroundNormalScale = isTerraCityGround
      ? 1.8
      : isTerraSnowGround
      ? 2.0
      : isTerraIndustrialGround
      ? 2.8
      : isTerraDesertGround
      ? 4.5
      : isTerraNightCliffs
      ? 5.5
      : isTerraCliffsGround
      ? 6.0
      : 12;
    const rockGroundBumpScale = isTerraCityGround
      ? 0.09
      : isTerraSnowGround
      ? 0.10
      : isTerraIndustrialGround
      ? 0.14
      : isTerraDesertGround
      ? 0.22
      : isTerraNightCliffs
      ? 0.26
      : isTerraCliffsGround
      ? 0.28
      : 0.45;
    const rockGroundDispScale = isTerraCityGround
      ? 0.22
      : isTerraSnowGround
      ? 0.42
      : isTerraIndustrialGround
      ? 0.45
      : isTerraDesertGround
      ? 0.60
      : isTerraNightCliffs
      ? 0.78
      : isTerraCliffsGround
      ? 0.85
      : 1.4;

    const terrMat =
      planet.biomeTheme === 'kronos' && kronosCloudTex
        ? new THREE.MeshBasicMaterial({ map: kronosCloudTex })
        : (isAegirRockGround || isMarsRockGround || isLunaRockGround || isTerraPbrGround) &&
          rockFaceDiff &&
          rockFaceNor
        ? new THREE.MeshStandardMaterial({
            color: rockGroundColor,
            emissive: rockGroundEmissive,
            emissiveIntensity: rockGroundEmissiveIntensity,
            map: rockFaceDiff,
            normalMap: rockFaceNor,
            normalScale: new THREE.Vector2(rockGroundNormalScale, rockGroundNormalScale),
            bumpMap: rockFaceDiff,
            bumpScale: rockGroundBumpScale,
            displacementMap: rockFaceDiff,
            displacementScale: rockGroundDispScale,
            displacementBias: -rockGroundDispScale * 0.5,
            roughnessMap: rockFaceRough ?? undefined,
            roughness: rockFaceRough ? 1.0 : rockGroundRoughness,
            metalness: rockGroundMetalness,
            envMapIntensity: rockGroundEnvIntensity,
            flatShading: false,
          })
        : grassPbr
        ? new THREE.MeshStandardMaterial({
            color: 0x526b5c,
            map: grassPbr.map,
            bumpMap: grassPbr.bumpMap,
            bumpScale: 1.15,
            roughnessMap: grassPbr.roughnessMap,
            roughness: 1.0,
            metalness: 0.0,
            envMapIntensity: 0.08,
            flatShading: false,
          })
        : canyonPbr
        ? new THREE.MeshStandardMaterial({
            color: planet.timeOfDay === 'night' ? 0x624d44 : planet.envBiome === 'desert' ? 0xc29873 : 0xa3785c,
            map: canyonPbr.map,
            bumpMap: canyonPbr.bumpMap,
            bumpScale: 1.1,
            roughnessMap: canyonPbr.roughnessMap,
            roughness: 1.0,
            metalness: 0.02,
            envMapIntensity: 0.16,
            flatShading: false,
          })
        : new THREE.MeshStandardMaterial({
            color: planet.groundHex,
            map: textures.terrainGrit,
            bumpMap: textures.terrainBump,
            bumpScale: planet.biomeTheme === 'luna' ? 0.65 : isTerraSnowHdr ? 0.55 : 0.45,
            roughness: 0.94,
            metalness: 0.06,
            envMapIntensity: isTerraSnowHdr ? 0.08 : 1.0,
            flatShading: !isTerraSnowHdr,
          });
    // Zero-draw-call world-space terrain biome patch & slope-cliff transition shader (e.g. snow->rock, grass->roots, laterite->basalt)
    if (terrainBlendDiff && terrMat instanceof THREE.MeshStandardMaterial) {
      const blendTex = terrainBlendDiff;
      const slopeWeight = isTerraSnowGround ? 0.92 : isTerraForestGround ? 0.72 : 0.80;
      const patchTintHex = isTerraSnowGround
        ? 0x728092
        : isTerraForestGround
        ? 0xb8a086
        : isMarsRockGround
        ? 0x6e544c
        : isTerraDesertGround
        ? 0xd4b694
        : isLunaRockGround
        ? 0xc2c8d2
        : 0xaab2bc;
      const patchTint = new THREE.Color(patchTintHex);
      const cacheTag = `mr_terr_blend_${planet.biomeTheme}_${planet.envBiome}_${isTerraSnowGround ? 'sn' : planet.weather === 'fog' || planet.timeOfDay === 'night' ? 'dm' : 'nm'}`;
      terrMat.customProgramCacheKey = () => cacheTag;
      terrMat.onBeforeCompile = (shader) => {
        shader.uniforms.uBlendTex = { value: blendTex };
        shader.uniforms.uBlendTint = { value: patchTint };
        shader.uniforms.uSlopeWeight = { value: slopeWeight };
        shader.vertexShader = shader.vertexShader
          .replace(
            '#include <common>',
            `#include <common>
varying vec3 vMrTerrPos;
varying vec3 vMrTerrNorm;`,
          )
          .replace(
            '#include <project_vertex>',
            `#include <project_vertex>
vec4 mrTerrWp = modelMatrix * vec4(transformed, 1.0);
vMrTerrPos = mrTerrWp.xyz;
vMrTerrNorm = normalize(mat3(modelMatrix) * objectNormal);`,
          );
        shader.fragmentShader = shader.fragmentShader
          .replace(
            '#include <common>',
            `#include <common>
uniform sampler2D uBlendTex;
uniform vec3 uBlendTint;
uniform float uSlopeWeight;
varying vec3 vMrTerrPos;
varying vec3 vMrTerrNorm;`,
          )
          .replace(
            '#include <map_fragment>',
            `#include <map_fragment>
{
  vec2 mrBUv = vMrTerrPos.xz * 0.042;
  float mrWaveA = sin(vMrTerrPos.x * 0.017 + vMrTerrPos.z * 0.013);
  float mrWaveB = cos(vMrTerrPos.x * 0.031 - vMrTerrPos.z * 0.027 + mrWaveA * 1.3);
  float mrPatch = smoothstep(0.18, 0.72, 0.5 + 0.34 * mrWaveA + 0.24 * mrWaveB);
  float mrSlope = smoothstep(0.76, 0.96, 1.0 - abs(normalize(vMrTerrNorm).y));
  float mrMix = clamp(max(mrPatch * 0.58, mrSlope * uSlopeWeight), 0.0, 0.88);
  vec3 mrSec = texture2D(uBlendTex, mrBUv).rgb * uBlendTint;
  diffuseColor.rgb = mix(diffuseColor.rgb, mrSec, mrMix);
  // Subtle micro-height elevation macro shading breaks visible UV tiling from afar
  float mrMacro = 0.90 + 0.18 * sin(vMrTerrPos.x * 0.009 + cos(vMrTerrPos.z * 0.011) * 1.5);
  diffuseColor.rgb *= mrMacro;
}`,
          );
      };
    }

    const terrain = new THREE.Mesh(geo, terrMat);
    terrain.receiveShadow = planet.biomeTheme !== 'kronos';
    terrain.userData.laserSurface = 'terrain';
    this.terrainMesh = terrain;
    this.group.add(terrain);

    // Single-draw-call InstancedMesh seam-stitching boulders along road shoulders & GLB cliff/crystal bases
    // Skip city blocks so urban streets stay clean and uncluttered
    const useSeamBoulders =
      (isAegirRockGround ||
        isMarsRockGround ||
        isLunaRockGround ||
        isTerraRockGround ||
        isTerraIndustrialGround ||
        isTerraSnowGround) &&
      rockFaceDiff &&
      rockFaceNor &&
      this.samples.length > 0;
    if (useSeamBoulders && rockFaceDiff && rockFaceNor) {
      // Pair desert/industrial/snow ground with rock_face_04 outcrops for realistic Earth geology
      const useExternalRockBoulders =
        isTerraDesertGround || isTerraIndustrialGround || isTerraSnowGround;
      const boulderDiffUrl = useExternalRockBoulders
        ? '/3d/textures/rock_face_04_diff_2k.jpg'
        : rockFaceDiffUrl;
      const boulderNorUrl = useExternalRockBoulders
        ? '/3d/textures/rock_face_04_nor_gl_2k.jpg'
        : rockFaceNorUrl;
      const boulderRoughUrl = useExternalRockBoulders
        ? '/3d/textures/rock_face_04_rough_2k.jpg'
        : rockFaceRoughUrl;

      const boulderDiff = loadCachedPbrTextureClone(boulderDiffUrl, {
        srgb: true,
        repeatX: 2,
        repeatY: 2,
        anisotropy: pbrAniso,
      });
      const boulderNor = loadCachedPbrTextureClone(boulderNorUrl, {
        srgb: false,
        repeatX: 2,
        repeatY: 2,
        anisotropy: pbrAniso,
      });
      const boulderRough = boulderRoughUrl
        ? loadCachedPbrTextureClone(boulderRoughUrl, {
            srgb: false,
            repeatX: 2,
            repeatY: 2,
            anisotropy: pbrAniso,
          })
        : null;

      this.ownedTextures.push(boulderDiff, boulderNor);
      if (boulderRough) this.ownedTextures.push(boulderRough);

      const boulderGeo = new THREE.DodecahedronGeometry(1, 1);
      const bPos = boulderGeo.attributes.position;
      for (let vi = 0; vi < bPos.count; vi++) {
        const vx = bPos.getX(vi);
        let vy = bPos.getY(vi);
        const vz = bPos.getZ(vi);
        const crag =
          1.0 +
          Math.sin(vx * 3.7 + vz * 2.9) * 0.16 +
          Math.cos(vy * 4.1 - vx * 2.3) * 0.12 +
          Math.sin(vz * 5.2 + vy * 3.1) * 0.08;
        if (vy < -0.25) {
          vy = -0.25 + (vy + 0.25) * 0.42;
        }
        bPos.setXYZ(vi, vx * crag, vy * crag, vz * crag);
      }
      bPos.needsUpdate = true;
      boulderGeo.computeVertexNormals();

      const boulderColor = isTerraSnowGround
        ? planet.timeOfDay === 'night' || planet.timeOfDay === 'dusk'
          ? 0x5c7288
          : 0x7c8e9e
        : isTerraDesertGround || isTerraIndustrialGround
        ? new THREE.Color(planet.groundHex).multiplyScalar(1.16)
        : rockGroundColor;

      const boulderMat = new THREE.MeshStandardMaterial({
        color: boulderColor,
        emissive: rockGroundEmissive,
        emissiveIntensity: rockGroundEmissiveIntensity,
        map: boulderDiff,
        normalMap: boulderNor,
        normalScale: new THREE.Vector2(isTerraPbrGround ? 3.2 : 4.5, isTerraPbrGround ? 3.2 : 4.5),
        bumpMap: boulderDiff,
        bumpScale: isTerraPbrGround ? 0.18 : 0.28,
        roughnessMap: boulderRough ?? undefined,
        roughness: boulderRough ? 1.0 : rockGroundRoughness,
        metalness: rockGroundMetalness,
        envMapIntensity: rockGroundEnvIntensity,
        flatShading: false,
      });

      // Deterministic PRNG seeded from planet ID
      let seed = 2166136261;
      for (let ci = 0; ci < planet.id.length; ci++) {
        seed ^= planet.id.charCodeAt(ci);
        seed = Math.imul(seed, 16777619);
      }
      const nextRand = () => {
        seed = (seed + 0x6d2b79f5) >>> 0;
        let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
      };

      const isMarsVolcLake =
        isMarsRockGround &&
        ((((planet.envBiome === 'mars_volcano' || planet.envBiome === 'mars_rift') &&
          planet.id !== 'new_mojave') ||
          planet.id === 'obsidian_core'));
      const isLunaLavaLake = isLunaRockGround && planet.envBiome === 'lava_tubes';

      const maxBoulders = 260;
      const boulderMesh = new THREE.InstancedMesh(boulderGeo, boulderMat, maxBoulders);
      boulderMesh.castShadow = false;
      boulderMesh.receiveShadow = true;

      const dummy = new THREE.Object3D();
      const tint = new THREE.Color();
      const nSamples = this.samples.length;
      const sampleStep = Math.max(1, Math.floor(nSamples / 70));
      let placed = 0;

      for (let si = 0; si < nSamples && placed < maxBoulders; si += sampleStep) {
        const s = this.samples[si];
        if (this.isTInAbyssZone(s.t)) continue;
        const hw = s.halfWidth || TRACK_HALF_WIDTH;

        for (let sideIdx = 0; sideIdx < 2 && placed < maxBoulders; sideIdx++) {
          const side: -1 | 1 = sideIdx === 0 ? -1 : 1;
          if (this.hasAnyShortcutMouth(s.t, side)) continue;

          // Band A: roadside shoulder scree; Band B: GLB cliff/crystal base talus
          const bands: Array<{ minOff: number; maxOff: number; isTalus: boolean }> = [
            { minOff: hw + 3.5, maxOff: hw + 10.7, isTalus: false },
            { minOff: hw + 10.0, maxOff: hw + 38.0, isTalus: true },
          ];

          for (let bi = 0; bi < bands.length && placed < maxBoulders; bi++) {
            const band = bands[bi];
            if (nextRand() < (band.isTalus ? 0.14 : 0.22)) continue;

            const offset = band.minOff + nextRand() * (band.maxOff - band.minOff);
            const alongJitter = (nextRand() - 0.5) * 9.0;
            const bx = s.x + s.nx * side * offset + s.tx * alongJitter;
            const bz = s.z + s.nz * side * offset + s.tz * alongJitter;

            let proj = this.projectPointCoarse(bx, bz);
            let minHw = proj.sample.halfWidth || TRACK_HALF_WIDTH;
            if (Math.abs(proj.lateral) < minHw + 3.0) continue;

            let blockedByShortcut = false;
            for (let sci = 0; sci < this.shortcuts.length; sci++) {
              const scProj = this.projectOnPolyline(this.shortcuts[sci].samples, false, bx, bz);
              const scHw = scProj.sample.halfWidth || TRACK_HALF_WIDTH;
              if (Math.abs(scProj.lateral) < scHw + 3.0) {
                blockedByShortcut = true;
                break;
              }
              if (scProj.distSq < proj.distSq) {
                proj = scProj;
              }
            }
            if (blockedByShortcut) continue;

            const groundY = this.getTerrainFloorAt(bx, bz, proj);
            if (isMarsVolcLake && groundY < -9.5) continue;
            if (isLunaLavaLake && groundY < -10.8) continue;

            const sx = band.isTalus ? 2.2 + nextRand() * 4.0 : 0.85 + nextRand() * 1.7;
            const sy = band.isTalus ? 1.0 + nextRand() * 2.2 : 0.45 + nextRand() * 0.9;
            const sz = band.isTalus ? 2.0 + nextRand() * 3.8 : 0.85 + nextRand() * 1.6;

            dummy.position.set(bx, groundY - sy * 0.42 - 0.18, bz);
            dummy.rotation.set(
              (nextRand() - 0.5) * 0.34,
              nextRand() * Math.PI * 2,
              (nextRand() - 0.5) * 0.34,
            );
            dummy.scale.set(sx, sy, sz);
            dummy.updateMatrix();
            boulderMesh.setMatrixAt(placed, dummy.matrix);

            const shade = 0.84 + nextRand() * 0.30;
            tint.setRGB(shade, shade, shade);
            boulderMesh.setColorAt(placed, tint);
            placed++;
          }
        }
      }

      if (placed > 0) {
        boulderMesh.count = placed;
        boulderMesh.instanceMatrix.needsUpdate = true;
        if (boulderMesh.instanceColor) boulderMesh.instanceColor.needsUpdate = true;
        boulderMesh.computeBoundingSphere();
        boulderMesh.matrixAutoUpdate = false;
        boulderMesh.updateMatrix();
        this.group.add(boulderMesh);
      } else {
        boulderGeo.dispose();
        boulderMat.dispose();
      }
    }

    // Lower caldera / glacial lake / regolith dust basin with sculpted crater rings
    if (planet.biomeTheme === 'kronos') {
      // Glowing orbital trajectory grid halo suspended beneath the cloud deck
      const energyRing = new THREE.Mesh(
        new THREE.RingGeometry(210 * ws, 218 * ws, 64),
        new THREE.MeshBasicMaterial({
          color: planet.accentHex,
          transparent: true,
          opacity: 0.36,
          side: THREE.DoubleSide,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        }),
      );
      energyRing.rotation.x = -Math.PI / 2;
      energyRing.position.y = -32;
      this.group.add(energyRing);
    } else if (planet.biomeTheme === 'luna') {
      const isPolarIce = planet.envBiome === 'polar_ice';
      const isLavaTube = planet.envBiome === 'lava_tubes';
      const seaColor = isPolarIce ? 0x0e7490 : isLavaTube ? 0x451a03 : 0x606670;
      const useLunaDarkRockSea = !isPolarIce && !isLavaTube && rockFaceDiff && rockFaceNor;
      const regolithSea = new THREE.Mesh(
        new THREE.CircleGeometry(335 * ws, 40),
        useLunaDarkRockSea
          ? new THREE.MeshStandardMaterial({
              color: seaColor,
              emissive: 0x0d1118,
              emissiveIntensity: 0.14,
              map: rockFaceDiff,
              normalMap: rockFaceNor,
              normalScale: new THREE.Vector2(12, 12),
              bumpMap: rockFaceDiff,
              bumpScale: 0.45,
              roughness: 0.80,
              metalness: 0.10,
              envMapIntensity: 0.46,
            })
          : new THREE.MeshStandardMaterial({
              color: seaColor,
              emissive: isPolarIce ? 0x06b6d4 : isLavaTube ? 0xea580c : 0x000000,
              emissiveIntensity: isPolarIce ? 0.28 : isLavaTube ? 0.48 : 0,
              roughness: isPolarIce ? 0.14 : 0.95,
              metalness: isPolarIce ? 0.65 : 0.08,
            }),
      );
      regolithSea.rotation.x = -Math.PI / 2;
      regolithSea.position.y = -12.2;
      this.group.add(regolithSea);

      // Sculpted lunar impact craters across the surface outside the roadbed (scaled for 2× worlds!)
      let rimMat: THREE.MeshStandardMaterial;
      if (rockFaceDiffUrl && rockFaceNorUrl && !isPolarIce) {
        const rimDiff = loadCachedPbrTextureClone(rockFaceDiffUrl, {
          srgb: true,
          repeatX: 4,
          repeatY: 2,
          anisotropy: pbrAniso,
        });
        const rimNor = loadCachedPbrTextureClone(rockFaceNorUrl, {
          srgb: false,
          repeatX: 4,
          repeatY: 2,
          anisotropy: pbrAniso,
        });

        this.ownedTextures.push(rimDiff, rimNor);
        rimMat = new THREE.MeshStandardMaterial({
          color: 0x767e8a,
          emissive: 0x0f131a,
          emissiveIntensity: 0.16,
          map: rimDiff,
          normalMap: rimNor,
          normalScale: new THREE.Vector2(4, 4),
          bumpMap: rimDiff,
          bumpScale: 0.25,
          roughness: 0.78,
          metalness: 0.12,
          envMapIntensity: 0.48,
          flatShading: false,
        });
      } else {
        rimMat = new THREE.MeshStandardMaterial({
          color: isPolarIce ? 0x93c5fd : 0x565c66,
          map: textures.terrainGrit,
          roughness: 0.92,
          flatShading: true,
        });
      }
      const pitMat = new THREE.MeshStandardMaterial({
        color: isPolarIce ? 0x0891b2 : isLavaTube ? 0x7c2d12 : 0x0f172a,
        emissive: isPolarIce ? 0x0891b2 : isLavaTube ? 0xf97316 : 0x000000,
        emissiveIntensity: isPolarIce ? 0.35 : isLavaTube ? 0.45 : 0,
        roughness: isPolarIce ? 0.18 : 0.96,
      });
      const craterCount = Math.round(28 * ws);
      for (let c = 0; c < craterCount; c++) {
        const a = (c * 2.39996) % (Math.PI * 2);
        const dist = (54 + ((c * 43) % 235)) * ws;
        const cx = Math.cos(a) * dist;
        const cz = Math.sin(a) * dist;
        const rad = (8 + (c % 5) * 4.2) * (ws > 1.35 ? 1.35 : 1);
        const proj = this.projectDrivingSurface(cx, cz);
        if (proj.distSq < (proj.sample.halfWidth + rad + 12) ** 2) continue;
        const baseY = this.getTerrainFloorAt(cx, cz, proj) + 0.12;
        const crater = new THREE.Group();
        const rim = new THREE.Mesh(new THREE.TorusGeometry(rad, rad * 0.22, 6, 16), rimMat);
        rim.rotation.x = Math.PI / 2;
        rim.scale.set(1, 1, 0.55);
        const pit = new THREE.Mesh(new THREE.CircleGeometry(rad * 0.85, 14), pitMat);
        pit.rotation.x = -Math.PI / 2;
        pit.position.y = -0.25;
        crater.add(rim, pit);
        crater.position.set(cx, baseY, cz);
        this.group.add(crater);
      }
    } else if (planet.biomeTheme === 'mars') {
      const isMarsPolar = planet.envBiome === 'mars_polar';
      const isMarsVolc = planet.envBiome === 'mars_volcano' || planet.envBiome === 'mars_rift';
      const isMarsBio = planet.envBiome === 'mars_biodomes';
      const basinColor = isMarsPolar
        ? 0x7c5860
        : isMarsBio
        ? 0x5c2b1e
        : planet.id === 'obsidian_core'
        ? 0xdb2777
        : planet.id === 'new_mojave'
        ? 0x2d1210
        : isMarsVolc
        ? 0xea580c
        : 0x451a12;
      const useMarsRockBasin =
        !((isMarsVolc && planet.id !== 'new_mojave') || planet.id === 'obsidian_core') &&
        rockFaceDiff &&
        rockFaceNor;
      const marsFloor = new THREE.Mesh(
        new THREE.CircleGeometry(335 * ws, 40),
        (isMarsVolc && planet.id !== 'new_mojave') || planet.id === 'obsidian_core'
          ? new THREE.MeshBasicMaterial({ color: basinColor })
          : useMarsRockBasin
          ? new THREE.MeshStandardMaterial({
              color: new THREE.Color(basinColor).multiplyScalar(1.38),
              emissive: planet.skyHex,
              emissiveIntensity: 0.22,
              map: rockFaceDiff,
              normalMap: rockFaceNor,
              normalScale: new THREE.Vector2(12, 12),
              bumpMap: rockFaceDiff,
              bumpScale: 0.45,
              roughness: isMarsPolar ? 0.55 : 0.82,
              metalness: isMarsPolar ? 0.2 : 0.06,
              envMapIntensity: 0.42,
            })
          : new THREE.MeshStandardMaterial({
              color: basinColor,
              roughness: isMarsPolar ? 0.35 : 0.94,
              metalness: isMarsPolar ? 0.3 : 0.06,
            }),
      );
      marsFloor.rotation.x = -Math.PI / 2;
      marsFloor.position.y = -11.0;
      this.group.add(marsFloor);
    } else if (
      planet.id !== 'aegir_ice_canyon' &&
      (planet.envBiome === 'snow' || planet.id === 'drakonis' || planet.id === 'cryo_spire')
    ) {
      const iceLake = new THREE.Mesh(
        new THREE.CircleGeometry(330, 32),
        new THREE.MeshStandardMaterial({
          color: planet.timeOfDay === 'night' ? 0x0c2e4e : 0x0284c7,
          roughness: 0.14,
          metalness: 0.5,
        }),
      );
      iceLake.rotation.x = -Math.PI / 2;
      iceLake.position.y = -12.5;
      this.group.add(iceLake);
    } else if (planet.envBiome === 'city') {
      const cityDeck = new THREE.Mesh(
        new THREE.CircleGeometry(330, 32),
        new THREE.MeshStandardMaterial({
          color: 0x0f172a,
          roughness: 0.45,
          metalness: 0.5,
        }),
      );
      cityDeck.rotation.x = -Math.PI / 2;
      cityDeck.position.y = -12.0;
      this.group.add(cityDeck);
    } else if (planet.envBiome === 'forest') {
      const forestPond = new THREE.Mesh(
        new THREE.CircleGeometry(320, 32),
        new THREE.MeshStandardMaterial({
          color: 0x1e3a2f,
          roughness: 0.25,
          metalness: 0.35,
        }),
      );
      forestPond.rotation.x = -Math.PI / 2;
      forestPond.position.y = -12.0;
      this.group.add(forestPond);
    } else if (planet.envBiome === 'desert') {
      const saltFlat = new THREE.Mesh(
        new THREE.CircleGeometry(330, 32),
        new THREE.MeshStandardMaterial({
          color: 0x9c6b3d,
          roughness: 0.92,
          metalness: 0.05,
        }),
      );
      saltFlat.rotation.x = -Math.PI / 2;
      saltFlat.position.y = -12.0;
      this.group.add(saltFlat);
    } else if (planet.envBiome === 'cliffs') {
      const canyonFloor = new THREE.Mesh(
        new THREE.CircleGeometry(330, 32),
        new THREE.MeshStandardMaterial({
          color: planet.cliffHex,
          roughness: 0.94,
          metalness: 0.08,
        }),
      );
      canyonFloor.rotation.x = -Math.PI / 2;
      canyonFloor.position.y = -12.0;
      this.group.add(canyonFloor);
    } else {
      const coolantBasin = new THREE.Mesh(
        new THREE.CircleGeometry(320, 32),
        new THREE.MeshStandardMaterial({
          color: 0x365314,
          emissive: 0x4d7c0f,
          emissiveIntensity: 0.25,
          roughness: 0.22,
          metalness: 0.35,
        }),
      );
      coolantBasin.rotation.x = -Math.PI / 2;
      coolantBasin.position.y = -12.0;
      this.group.add(coolantBasin);
    }
  }

  private getStepGapInfo(tMid: number): {
    isCollapsingCutout: boolean;
    gapKind: RoadGapKind | null;
  } {
    for (let i = 0; i < this.collapsingSpecs.length; i++) {
      const c = this.collapsingSpecs[i];
      if (tMid >= c.tStart && tMid <= c.tEnd) {
        return { isCollapsingCutout: true, gapKind: null };
      }
    }
    for (let i = 0; i < this.roadGaps.length; i++) {
      const g = this.roadGaps[i];
      if (tMid >= g.tStart && tMid <= g.tEnd) {
        return { isCollapsingCutout: false, gapKind: g.kind };
      }
    }
    return { isCollapsingCutout: false, gapKind: null };
  }

  public hasAnyShortcutMouth(tMid: number, side: -1 | 1): boolean {
    for (let i = 0; i < this.shortcuts.length; i++) {
      const sc = this.shortcuts[i];
      if (sc.side !== side) continue;
      if (Math.abs(tMid - sc.tEntry) < 0.015 || Math.abs(tMid - sc.tExit) < 0.015) {
        return true;
      }
    }
    return false;
  }

  public isShortcutMouthOpen(tMid: number, side: -1 | 1): boolean {
    for (let i = 0; i < this.shortcuts.length; i++) {
      const sc = this.shortcuts[i];
      if (sc.unlocked === false || sc.side !== side) continue;
      if (Math.abs(tMid - sc.tEntry) < 0.015 || Math.abs(tMid - sc.tExit) < 0.015) {
        return true;
      }
    }
    return false;
  }

  private buildTrackRibbonAndCurbs(planet: PlanetConfig, textures: ProceduralTextures): void {
    const n = this.samples.length;
    const roadVerts: number[] = [];
    const roadUvs: number[] = [];
    const roadIndices: number[] = [];

    const curbVerts: number[] = [];
    const curbUvs: number[] = [];
    const curbIndices: number[] = [];

    const railVerts: number[] = [];
    const railUvs: number[] = [];
    const railIndices: number[] = [];

    const neonVerts: number[] = [];
    const neonUvs: number[] = [];
    const neonIndices: number[] = [];

    const skirtVerts: number[] = [];
    const skirtUvs: number[] = [];
    const skirtColors: number[] = [];
    const skirtIndices: number[] = [];
    const isGasGiantTrack = planet.biomeTheme === 'kronos';
    const roadsideCfg = this.createRoadsideBiomeConfig(planet, textures, getOptimalPbrAnisotropy(4));
    const vergeWidth = isGasGiantTrack ? 1.15 : 1.35;
    const vergeDrop = isGasGiantTrack ? -0.14 : -0.14;
    const underDeckVerts: number[] = [];
    const underDeckIndices: number[] = [];
    const underDeckUvs: number[] = [];
    let roadDistAccum = 0;
    const pierTransforms: Array<{ x: number; y: number; z: number; yaw: number; h: number; w: number }> = [];
    const pierStep = 14;
    const skirtSampleStride = Math.max(1, Math.floor(n / 90));
    const isPierClearOfOtherRoad = (px: number, pz: number, selfIdx: number, minPad: number): boolean => {
      for (let j = 0; j < n; j += skirtSampleStride) {
        const distIdx = Math.min(Math.abs(j - selfIdx), n - Math.abs(j - selfIdx));
        if (distIdx < 16) continue;
        const rs = this.samples[j];
        const minD = rs.halfWidth + minPad;
        const dx = px - rs.x;
        const dz = pz - rs.z;
        if (dx * dx + dz * dz < minD * minD) return false;
      }
      return true;
    };

    const getCutoutEdgeFactor = (tVal: number): number => {
      const taperT = Math.min(0.024, 28.0 / Math.max(800, this.totalLength));
      let best = 0;
      const checkEdge = (edgeT: number): void => {
        let d = Math.abs(tVal - edgeT);
        if (d > 0.5) d = 1.0 - d;
        if (d < taperT) {
          const u = 1.0 - d / taperT;
          const smooth = u * u * (3.0 - 2.0 * u);
          if (smooth > best) best = smooth;
        }
      };
      for (let ci = 0; ci < this.collapsingSpecs.length; ci++) {
        const cs = this.collapsingSpecs[ci];
        checkEdge(cs.tStart);
        checkEdge(cs.tEnd);
      }
      for (let gi = 0; gi < this.roadGaps.length; gi++) {
        const g = this.roadGaps[gi];
        if (g.kind === 'full') {
          checkEdge(g.tStart);
          checkEdge(g.tEnd);
        }
      }
      return best;
    };

    const roadRepeatY = Math.round(this.totalLength / 20);
    const roadTexWet = textures.trackRoad.clone();
    roadTexWet.needsUpdate = true;
    roadTexWet.repeat.set(1, roadRepeatY);
    const roadTexDay = textures.trackRoadDay.clone();
    roadTexDay.needsUpdate = true;
    roadTexDay.repeat.set(1, roadRepeatY);
    const roadTex = roadTexWet;

    const roadBumpTex = textures.trackRoadBump.clone();
    roadBumpTex.needsUpdate = true;
    roadBumpTex.repeat.set(1, roadRepeatY);

    const roadRoughTex = textures.trackRoadRoughness.clone();
    roadRoughTex.needsUpdate = true;
    roadRoughTex.repeat.set(1, roadRepeatY);

    const curbTex = textures.curbStripe.clone();
    curbTex.needsUpdate = true;
    curbTex.repeat.set(1, Math.max(40, Math.round(this.totalLength / 4.5)));

    const railTex = textures.barrierSide.clone();
    railTex.needsUpdate = true;
    railTex.repeat.set(1, 1);

    const railBumpTex = textures.barrierBump.clone();
    railBumpTex.needsUpdate = true;
    railBumpTex.repeat.set(1, 1);

    const railRoughTex = textures.barrierRoughness.clone();
    railRoughTex.needsUpdate = true;
    railRoughTex.repeat.set(1, 1);

    this.ownedTextures.push(roadTexWet, roadTexDay, roadBumpTex, roadRoughTex, curbTex, railTex, railBumpTex, railRoughTex);

    const curbWidth = 1.3;
    const curbHeight = 0.28;
    const uCols = [-1, -0.5, 0, 0.5, 1];
    const uvCols = [0, 0.25, 0.5, 0.75, 1];

    for (let i = 0; i <= n; i++) {
      const s = this.samples[i % n];
      const hw = s.halfWidth;
      const bankSin = Math.sin(s.bankAngle);
      const railOffset = hw + curbWidth;
      const outerBankY = bankSin * railOffset;

      // 5 lateral vertices across road width so left/center/right lane gaps carve out cleanly
      for (let c = 0; c < 5; c++) {
        const lat = uCols[c] * hw;
        const vy = s.y + bankSin * lat;
        roadVerts.push(s.x + s.nx * lat, vy, s.z + s.nz * lat);
        roadUvs.push(uvCols[c], i / n);
      }

      const lx = s.x - s.nx * hw;
      const ly = s.y - bankSin * hw;
      const lz = s.z - s.nz * hw;
      const rx = s.x + s.nx * hw;
      const ry = s.y + bankSin * hw;
      const rz = s.z + s.nz * hw;

      // Raised 3D angled rumble curbs
      const clx = s.x - s.nx * railOffset;
      const cly = s.y - outerBankY + curbHeight;
      const clz = s.z - s.nz * railOffset;

      const crx = s.x + s.nx * railOffset;
      const cry = s.y + outerBankY + curbHeight;
      const crz = s.z + s.nz * railOffset;

      curbVerts.push(clx, cly, clz, lx, ly + 0.02, lz, rx, ry + 0.02, rz, crx, cry, crz);
      curbUvs.push(0, i / n, 1, i / n, 1, i / n, 0, i / n);

      const vLen = i > 0
        ? Math.hypot(s.x - this.samples[(i - 1) % n].x, s.z - this.samples[(i - 1) % n].z)
        : 0;
      roadDistAccum += vLen;
      const uvAlong = roadDistAccum / 12.0;
      const uRailWorld = roadDistAccum / 4.2;

      // Sculpted 6-point 3D corrugated steel W-beam cross-section (AASHTO M180 inspired):
      // [bottom lip, lower bulge, lower valley, upper valley, upper bulge, top lip]
      const wProfile: ReadonlyArray<readonly [number, number, number]> = [
        [0.0, 0.38, 0.0],
        [0.16, 0.56, 0.22],
        [0.03, 0.77, 0.42],
        [0.03, 0.99, 0.58],
        [0.16, 1.2, 0.78],
        [0.0, 1.38, 1.0],
      ];
      for (let p = 0; p < 6; p++) {
        const [inset, hOff, vCoord] = wProfile[p];
        const offL = railOffset - inset;
        railVerts.push(s.x - s.nx * offL, cly + hOff, s.z - s.nz * offL);
        railUvs.push(uRailWorld, vCoord);
      }
      for (let p = 0; p < 6; p++) {
        const [inset, hOff, vCoord] = wProfile[p];
        const offR = railOffset - inset;
        railVerts.push(s.x + s.nx * offR, cry + hOff, s.z + s.nz * offR);
        railUvs.push(uRailWorld, vCoord);
      }

      // Recessed slim cyberpunk LED light bar nestled snugly inside the W-beam central concave trough
      const nlx = s.x - s.nx * (railOffset - 0.055);
      const nly = cly + 0.88;
      const nlz = s.z - s.nz * (railOffset - 0.055);
      const nrx = s.x + s.nx * (railOffset - 0.055);
      const nry = cry + 0.88;
      const nrz = s.z + s.nz * (railOffset - 0.055);
      neonVerts.push(
        nlx,
        nly - 0.058,
        nlz,
        nlx,
        nly + 0.058,
        nlz,
        nrx,
        nry - 0.058,
        nrz,
        nrx,
        nry + 0.058,
        nrz,
      );
      neonUvs.push(uRailWorld, 0, uRailWorld, 1, uRailWorld, 0, uRailWorld, 1);

      // AAA 5-point biome-aware roadside cross-section per side:
      // - Solid planets: guardrail AO base -> gravel verge -> wind-pushed earthen berm lip -> mid-slope rocky shelf -> flared talus toe buried in terrain
      // - Gas giant (kronos): stepped concrete/steel box-girder viaduct (catwalk -> cornice lip -> recessed girder web -> bottom flange)

      const emitMainSide = (sideSign: -1 | 1, ax: number, ay: number, az: number): void => {
        const ox = s.nx * sideSign;
        const oz = s.nz * sideSign;
        const r = this.sampleRoadsideRelief(ax + ox * 3.0, az + oz * 3.0);
        const pal = roadsideCfg.palette;

        let p0x = ax, p0y = ay - 0.04, p0z = az;
        let p1x: number, p1y: number, p1z: number;
        let p2x: number, p2y: number, p2z: number;
        let p3x: number, p3y: number, p3z: number;
        let p4x: number, p4y: number, p4z: number;
        let u0 = 0.0, u1 = 0.16, u2 = 0.34, u3 = 0.72, u4 = 1.22;

        if (isGasGiantTrack) {
          // Architectural stepped box-girder profile (zero random dirt wobble on gas giant!)
          p1x = ax + ox * vergeWidth;
          p1y = ay + vergeDrop;
          p1z = az + oz * vergeWidth;
          p2x = ax + ox * (vergeWidth + 0.18);
          p2y = ay - 0.56;
          p2z = az + oz * (vergeWidth + 0.18);
          p3x = ax + ox * (vergeWidth - 0.65);
          p3y = ay - 2.35;
          p3z = az + oz * (vergeWidth - 0.65);
          p4x = ax + ox * (vergeWidth - 1.15);
          p4y = ay - 4.20;
          p4z = az + oz * (vergeWidth - 1.15);
          u1 = 0.18; u2 = 0.32; u3 = 0.68; u4 = 1.0;
        } else {
          // Smoothly wrap & tuck the embankment inward near collapsing/full-gap abutments (zero knife-edge wings!)
          const cutoutProx = getCutoutEdgeFactor(s.t);
          const shoulderOut = vergeWidth + r.vergeWobble * (1.0 - cutoutProx * 0.65);
          p1x = ax + ox * shoulderOut;
          p1y = ay + vergeDrop + r.vergeTilt * (1.0 - cutoutProx * 0.5);
          p1z = az + oz * shoulderOut;

          const bermOut = shoulderOut + THREE.MathUtils.lerp(1.05 + r.bermOut, 0.55, cutoutProx);
          p2x = ax + ox * bermOut;
          p2y = p1y + r.bermLift * (1.0 - cutoutProx * 0.85) - cutoutProx * 0.35;
          p2z = az + oz * bermOut;

          const drop = THREE.MathUtils.clamp(
            ay - this.getTerrainHeightAt(p2x + ox * 13.0, p2z + oz * 13.0) + 9.0,
            14.0,
            38.0,
          );
          const baseFlare = THREE.MathUtils.clamp(drop * r.toeFlare, 9.5, 26.0);
          // Tuck flare cleanly down to a tight rounded abutment wing-cone at the bridge break
          const flare = THREE.MathUtils.lerp(baseFlare, Math.min(baseFlare, 4.2 + drop * 0.14), cutoutProx);
          const midFrac = 0.44 + r.shelfFrac * (1.0 - cutoutProx * 0.6);
          const midOut = bermOut + flare * (midFrac * 0.86) + r.shelfBulge * (1.0 - cutoutProx * 0.85);
          p3x = ax + ox * midOut;
          p3y = p2y - drop * midFrac + r.shelfDrop * (1.0 - cutoutProx * 0.8);
          p3z = az + oz * midOut;

          const toeOut = Math.max(midOut + THREE.MathUtils.lerp(2.8, 1.4, cutoutProx), bermOut + flare);
          p4x = ax + ox * toeOut;
          const groundUnderToe = this.getTerrainHeightAt(p4x, az + oz * toeOut);
          p4y = Math.min(p2y - drop, groundUnderToe - 2.6);
          p4z = az + oz * toeOut;

          u1 = 0.15;
          u2 = 0.30;
          u3 = 0.30 + Math.min(0.9, drop * 0.025);
          u4 = 0.30 + Math.min(1.8, drop * 0.052);
        }

        skirtVerts.push(
          p0x, p0y, p0z,
          p1x, p1y, p1z,
          p2x, p2y, p2z,
          p3x, p3y, p3z,
          p4x, p4y, p4z,
        );
        skirtUvs.push(
          u0, uvAlong,
          u1, uvAlong,
          u2, uvAlong,
          u3, uvAlong,
          u4, uvAlong,
        );

        const strata = isGasGiantTrack ? 1.0 : r.strataShade;
        const ptsY = [p0y, p1y, p2y, p3y, p4y];
        for (let k = 0; k < 5; k++) {
          const baseC = pal[k];
          // Geological elevation band modulation breaks flat slope uniformity
          const band = isGasGiantTrack ? 1.0 : 0.92 + 0.14 * Math.sin(ptsY[k] * 0.55 + r.bandPhase);
          const m = k === 0 ? 1.0 : strata * band;
          skirtColors.push(
            Math.min(1, baseC.r * m),
            Math.min(1, baseC.g * m),
            Math.min(1, baseC.b * m),
          );
        }
      };

      emitMainSide(-1, clx, cly, clz);
      emitMainSide(1, crx, cry, crz);

      // Solid underside belly tray sealing the roadbed from underneath (prevents paper-thin look on jumps & bridges)
      const bellyDepth = isGasGiantTrack ? 4.2 : 2.35;
      const ulx = clx + s.nx * (isGasGiantTrack ? 1.15 : 0.4);
      const uly = cly - bellyDepth;
      const ulz = clz + s.nz * (isGasGiantTrack ? 1.15 : 0.4);
      const urx = crx - s.nx * (isGasGiantTrack ? 1.15 : 0.4);
      const ury = cry - bellyDepth;
      const urz = crz - s.nz * (isGasGiantTrack ? 1.15 : 0.4);
      underDeckVerts.push(ulx, uly, ulz, urx, ury, urz);
      underDeckUvs.push(0, uvAlong, 1, uvAlong);

      // Queue elevated viaduct piers on solid planets where road stands high above terrain
      if (!isGasGiantTrack && i < n && i % pierStep === 4) {
        const { isCollapsingCutout, gapKind } = this.getStepGapInfo(s.t);
        if (
          !isCollapsingCutout &&
          !gapKind &&
          getCutoutEdgeFactor(s.t) < 0.25 &&
          !this.hasAnyShortcutMouth(s.t, -1) &&
          !this.hasAnyShortcutMouth(s.t, 1)
        ) {
          const groundH = this.getTerrainHeightAt(s.x, s.z);
          const clearance = s.y - bellyDepth - groundH;
          if (clearance > 6.5 && clearance < 62 && isPierClearOfOtherRoad(s.x, s.z, i, 5.0)) {
            pierTransforms.push({
              x: s.x,
              y: groundH + (s.y - bellyDepth - groundH) * 0.5 - 2.0,
              z: s.z,
              yaw: Math.atan2(s.tx, s.tz),
              h: clearance + 4.5,
              w: Math.max(8.5, hw * 1.45),
            });
          }
        }
      }

      if (i < n) {
        const tMid = (i + 0.5) / n;
        const { isCollapsingCutout, gapKind } = this.getStepGapInfo(tMid);

        // Emit road strips depending on gap cutout
        if (!isCollapsingCutout && gapKind !== 'full') {
          const base = i * 5;
          for (let strip = 0; strip < 4; strip++) {
            if (gapKind === 'left' && (strip === 0 || strip === 1)) continue;
            if (gapKind === 'right' && (strip === 2 || strip === 3)) continue;
            if (gapKind === 'center' && (strip === 1 || strip === 2)) continue;
            const a = base + strip;
            const b = a + 1;
            const c = a + 5;
            const d = b + 5;
            roadIndices.push(a, b, c, b, d, c);
          }
        }

        const cb = i * 4;
        const sb = i * 10;
        const ub = i * 2;
        const leftOpen = this.hasAnyShortcutMouth(tMid, -1) || gapKind === 'full';
        const rightOpen = this.hasAnyShortcutMouth(tMid, 1) || gapKind === 'full';

        // Underside belly plate seals non-gap roadbed (including intact flanks of partial gaps)
        if (!isCollapsingCutout && !gapKind) {
          underDeckIndices.push(ub, ub + 2, ub + 1, ub + 1, ub + 2, ub + 3);
        }

        const rb = i * 12;
        if (!leftOpen) {
          if (!isCollapsingCutout && gapKind !== 'left') {
            curbIndices.push(cb, cb + 1, cb + 4, cb + 1, cb + 5, cb + 4);
            // 4 connected quads per side (guardrail -> verge -> berm -> rocky shelf -> buried toe)
            for (let k = 0; k < 4; k++) {
              const a = sb + k;
              skirtIndices.push(a, a + 1, a + 10, a + 1, a + 11, a + 10);
            }
          }
          // 5 connected corrugated quads forming the sculpted 3D W-beam steel rail (stops cleanly at collapsing/gap cutouts)
          if (!isCollapsingCutout) {
            for (let k = 0; k < 5; k++) {
              const a = rb + k;
              railIndices.push(a, a + 12, a + 1, a + 1, a + 12, a + 13);
            }
            neonIndices.push(cb, cb + 4, cb + 1, cb + 1, cb + 4, cb + 5);
          }
        }

        if (!rightOpen) {
          if (!isCollapsingCutout && gapKind !== 'right') {
            curbIndices.push(cb + 2, cb + 3, cb + 6, cb + 3, cb + 7, cb + 6);
            // 4 connected quads per side (outward winding)
            for (let k = 0; k < 4; k++) {
              const a = sb + 5 + k;
              skirtIndices.push(a, a + 10, a + 1, a + 1, a + 10, a + 11);
            }
          }
          if (!isCollapsingCutout) {
            for (let k = 0; k < 5; k++) {
              const a = rb + 6 + k;
              railIndices.push(a, a + 1, a + 12, a + 1, a + 13, a + 12);
            }
            neonIndices.push(cb + 2, cb + 3, cb + 6, cb + 3, cb + 7, cb + 6);
          }
        }
      }
    }

    const roadGeo = new THREE.BufferGeometry();
    roadGeo.setAttribute('position', new THREE.Float32BufferAttribute(roadVerts, 3));
    roadGeo.setAttribute('uv', new THREE.Float32BufferAttribute(roadUvs, 2));
    roadGeo.setIndex(roadIndices);
    roadGeo.computeVertexNormals();

    const isWetTrack =
      planet.timeOfDay === 'night' ||
      planet.id === 'ares_olympus_boss' ||
      planet.id === 'caldera_foundry' ||
      planet.id === 'olympus_domes_rev' ||
      (planet.timeOfDay === 'dusk' && planet.weather === 'fog');

    // Strict asphalt-vs-rock separation: use ONLY real 2K photoreal asphalt PBR sets on driving surfaces.
    const isWornAsphaltRoad =
      (planet.biomeTheme === 'terra' &&
        (planet.envBiome === 'forest' ||
          planet.envBiome === 'cliffs' ||
          planet.envBiome === 'desert')) ||
      (planet.biomeTheme === 'mars' &&
        (planet.envBiome === 'mars_dustsea' ||
          planet.envBiome === 'mars_rift' ||
          planet.id === 'new_mojave' ||
          planet.id === 'obsidian_core'));

    const roadBasePath = isWornAsphaltRoad
      ? '/3d/textures/worn_asphalt'
      : '/3d/textures/asphalt_pit_lane';
    const roadDiffUrl = `${roadBasePath}_diff_2k.jpg`;
    // Note: worn_asphalt_nor_gl_2k.jpg on disk is truncated at 4.00 MB (corrupt JPEG EOI); use intact 2K asphalt_pit_lane normal map so road lighting never collapses to black.
    const roadNorUrl = '/3d/textures/asphalt_pit_lane_nor_gl_2k.jpg';
    const roadRoughUrl = `${roadBasePath}_rough_2k.jpg`;

    const roadTileY = Math.max(40, Math.round(this.totalLength / 18));
    const roadAniso = getOptimalPbrAnisotropy(4);
    const asphaltNor = loadCachedPbrTextureClone(roadNorUrl, {
      srgb: false,
      repeatX: 1,
      repeatY: roadTileY,
      anisotropy: roadAniso,
    });
    const asphaltRough = loadCachedPbrTextureClone(roadRoughUrl, {
      srgb: false,
      repeatX: 1,
      repeatY: roadTileY,
      anisotropy: roadAniso,
    });
    this.ownedTextures.push(asphaltNor, asphaltRough);

    // Use bright sunlit slate asphalt fallback on dry tracks so roads never flash dark black before 2K decode finishes
    const roadInitialMap = isWetTrack ? roadTex : roadTexDay;

    const roadMat = new THREE.MeshPhysicalMaterial({
      map: roadInitialMap,
      normalMap: asphaltNor,
      normalScale: new THREE.Vector2(isWornAsphaltRoad ? 0.92 : 0.78, isWornAsphaltRoad ? 0.92 : 0.78),
      roughnessMap: asphaltRough,
      clearcoatRoughnessMap: isWetTrack ? asphaltRough : undefined,
      color: isWetTrack ? 0x9aa4b4 : 0xeef1f5,
      roughness: isWetTrack ? 0.56 : 0.88,
      metalness: isWetTrack ? 0.08 : 0.04,
      clearcoat: isWetTrack ? 0.34 : 0.06,
      clearcoatRoughness: isWetTrack ? 0.42 : 0.86,
      envMapIntensity: isWetTrack ? 0.58 : 0.42,
    });

    const isRoadFrost =
      planet.envBiome === 'snow' ||
      planet.envBiome === 'mars_polar' ||
      planet.id === 'drakonis' ||
      planet.id === 'cryo_spire' ||
      planet.id === 'aegir_ice_canyon' ||
      planet.id === 'cryo_rift' ||
      planet.id === 'midnight_glacier' ||
      planet.id === 'tharsis_frost_rev';
    const roadSurfaceTheme: 'terra' | 'luna' | 'mars' | 'frost' | 'kronos' =
      planet.biomeTheme === 'kronos'
        ? 'kronos'
        : isRoadFrost
        ? 'frost'
        : planet.biomeTheme === 'luna'
        ? 'luna'
        : planet.biomeTheme === 'mars'
        ? 'mars'
        : 'terra';

    // Zero-draw-call world-space drifting biome patches on asphalt (snow drifts, Martian dust, desert sand, forest mud/leaves, lunar regolith)
    if (roadSurfaceTheme !== 'kronos') {
      const isDampForest =
        planet.envBiome === 'forest' &&
        (planet.weather === 'fog' || planet.timeOfDay === 'night');
      const driftUrl =
        roadSurfaceTheme === 'frost'
          ? '/3d/textures/snow_02_diff_2k.jpg'
          : roadSurfaceTheme === 'mars'
          ? '/3d/textures/red_laterite_soil_stones_diff_2k.jpg'
          : roadSurfaceTheme === 'luna'
          ? '/3d/textures/ground_grey_disp_2k.jpg'
          : planet.envBiome === 'desert'
          ? '/3d/textures/gravelly_sand_diff_2k.jpg'
          : planet.envBiome === 'forest'
          ? isDampForest
            ? '/3d/textures/mud_forest_diff_2k.jpg'
            : '/3d/textures/forest_ground_04_diff_2k.jpg'
          : '/3d/textures/sandy_gravel_02_diff_2k.jpg';
      const driftTex = loadCachedPbrTextureClone(driftUrl, {
        srgb: true,
        repeatX: 1,
        repeatY: 1,
        anisotropy: roadAniso,
      });
      this.ownedTextures.push(driftTex);
      // Calibrated neutral-bright tint multipliers so linear PBR albedo never crushes shoulders to black
      const driftColor =
        roadSurfaceTheme === 'frost'
          ? new THREE.Color(0xf0f6fc)
          : roadSurfaceTheme === 'mars'
          ? new THREE.Color(0xe0a27e)
          : roadSurfaceTheme === 'luna'
          ? new THREE.Color(0xcad2de)
          : planet.envBiome === 'desert'
          ? new THREE.Color(0xe8cfa4)
          : planet.envBiome === 'forest'
          ? new THREE.Color(isDampForest ? 0xc2b29a : 0xd4cbb8)
          : new THREE.Color(0xc8c2b4);
      const driftStrength =
        roadSurfaceTheme === 'frost'
          ? 0.72
          : roadSurfaceTheme === 'mars'
          ? 0.54
          : planet.envBiome === 'desert'
          ? 0.58
          : planet.envBiome === 'forest'
          ? isDampForest
            ? 0.44
            : 0.48
          : 0.42;
      const roadDriftKey = `mr_road_drift_v2_${roadSurfaceTheme}_${planet.envBiome}_${isDampForest ? 'dm' : 'dr'}`;
      roadMat.customProgramCacheKey = () => roadDriftKey;
      roadMat.onBeforeCompile = (shader) => {
        shader.uniforms.uDriftTex = { value: driftTex };
        shader.uniforms.uDriftColor = { value: driftColor };
        shader.uniforms.uDriftStrength = { value: driftStrength };
        shader.uniforms.uIsFrostRoad = { value: roadSurfaceTheme === 'frost' ? 1.0 : 0.0 };
        shader.vertexShader = shader.vertexShader
          .replace(
            '#include <common>',
            `#include <common>
varying vec3 vMrRoadWp;
varying vec2 vMrRoadUv;`,
          )
          .replace(
            '#include <project_vertex>',
            `#include <project_vertex>
vec4 mrRdW = modelMatrix * vec4(transformed, 1.0);
vMrRoadWp = mrRdW.xyz;
vMrRoadUv = uv;`,
          );
        shader.fragmentShader = shader.fragmentShader
          .replace(
            '#include <common>',
            `#include <common>
uniform sampler2D uDriftTex;
uniform vec3 uDriftColor;
uniform float uDriftStrength;
uniform float uIsFrostRoad;
varying vec3 vMrRoadWp;
varying vec2 vMrRoadUv;
float mrComputeRoadDrift(vec3 wp, vec2 ruv, float strength, float isFrost) {
  float mrEdge = abs(ruv.x * 2.0 - 1.0);
  float mrW1 = sin(wp.x * 0.019 + wp.z * 0.015);
  float mrW2 = cos(wp.x * 0.047 - wp.z * 0.041 + mrW1 * 1.8);
  float mrW3 = sin(wp.x * 0.13 + wp.z * 0.11);
  float mrZone = smoothstep(0.18, 0.78, 0.44 + 0.34 * mrW1 + 0.24 * mrW2);
  float mrShoulderMask = smoothstep(0.46 - mrZone * 0.22, 0.96, mrEdge + mrW3 * 0.10);
  float mrCrossPatch = smoothstep(0.70, 0.92, mrW1 * 0.5 + 0.5) * smoothstep(0.34, 0.85, mrW2 * 0.5 + 0.5) * (0.36 + 0.42 * isFrost);
  return clamp(max(mrShoulderMask, mrCrossPatch * 0.56) * strength, 0.0, 0.74);
}`,
          )
          .replace(
            '#include <map_fragment>',
            `#include <map_fragment>
{
  float mrDrift = mrComputeRoadDrift(vMrRoadWp, vMrRoadUv, uDriftStrength, uIsFrostRoad);
  vec3 mrDriftRaw = texture2D(uDriftTex, vMrRoadWp.xz * 0.085).rgb;
  // Guard against sampling black placeholder texels before async JPG decode finishes
  float mrDriftValid = step(0.004, dot(mrDriftRaw, vec3(0.3333)));
  vec3 mrDriftSample = mrDriftRaw * uDriftColor;
  diffuseColor.rgb = mix(diffuseColor.rgb, mrDriftSample, mrDrift * mrDriftValid);
}`,
          )
          .replace(
            '#include <roughnessmap_fragment>',
            `#include <roughnessmap_fragment>
{
  float mrDriftR = mrComputeRoadDrift(vMrRoadWp, vMrRoadUv, uDriftStrength, uIsFrostRoad);
  roughnessFactor = mix(roughnessFactor, 0.94, mrDriftR * 0.65);
}`,
          );
      };
    }

    // Composite the real 2K asphalt diffuse photo underneath biome-aware weathered roadbed details (cached per URL + wetness + theme).
    void loadPbrTexturePromise(roadDiffUrl).then((loaded) => {
      if (!loaded || !loaded.image || this.disposed) return;
      const canvas = createCompositedAsphaltCanvas(
        loaded.image as CanvasImageSource,
        roadDiffUrl,
        isWetTrack,
        roadSurfaceTheme,
      );
      if (!canvas) return;

      const compTex = new THREE.CanvasTexture(canvas);
      compTex.colorSpace = THREE.SRGBColorSpace;
      compTex.wrapS = THREE.ClampToEdgeWrapping;
      compTex.wrapT = THREE.RepeatWrapping;
      compTex.repeat.set(1, roadRepeatY);
      compTex.generateMipmaps = true;
      compTex.minFilter = THREE.LinearMipmapLinearFilter;
      compTex.magFilter = THREE.LinearFilter;
      compTex.anisotropy = roadAniso;
      compTex.needsUpdate = true;
      this.ownedTextures.push(compTex);
      roadMat.map = compTex;
      roadMat.needsUpdate = true;
    });

    const roadMesh = new THREE.Mesh(roadGeo, roadMat);
    roadMesh.receiveShadow = true;
    roadMesh.matrixAutoUpdate = false;
    roadMesh.updateMatrix();
    roadMesh.userData.laserSurface = 'road';
    this.roadMesh = roadMesh;
    this.group.add(roadMesh);

    const curbGeo = new THREE.BufferGeometry();
    curbGeo.setAttribute('position', new THREE.Float32BufferAttribute(curbVerts, 3));
    curbGeo.setAttribute('uv', new THREE.Float32BufferAttribute(curbUvs, 2));
    curbGeo.setIndex(curbIndices);
    curbGeo.computeVertexNormals();

    const curbRepeatY = Math.max(40, Math.round(this.totalLength / 4.5));
    const curbNorUrl = '/3d/textures/painted_concrete_02_nor_gl_2k.jpg';
    const curbRoughUrl = '/3d/textures/painted_concrete_02_rough_2k.jpg';
    const curbDiffUrl = '/3d/textures/painted_concrete_02_diff_2k.jpg';
    const curbNor = loadCachedPbrTextureClone(curbNorUrl, {
      srgb: false,
      repeatX: 1,
      repeatY: curbRepeatY,
      anisotropy: roadAniso,
    });
    const curbRough = loadCachedPbrTextureClone(curbRoughUrl, {
      srgb: false,
      repeatX: 1,
      repeatY: curbRepeatY,
      anisotropy: roadAniso,
    });
    this.ownedTextures.push(curbNor, curbRough);

    const curbMat = new THREE.MeshStandardMaterial({
      map: curbTex,
      normalMap: curbNor,
      normalScale: new THREE.Vector2(0.85, 0.85),
      roughnessMap: curbRough,
      color: planet.biomeTheme === 'kronos' ? planet.accentHex : 0xcad3df,
      roughness: isWetTrack ? 0.56 : 0.94,
      metalness: 0.06,
    });
    const curbAoUrl = '/3d/textures/painted_concrete_02_ao_2k.jpg';
    void Promise.all([
      loadPbrTexturePromise(curbDiffUrl),
      loadPbrTexturePromise(curbAoUrl),
    ]).then(([loaded, aoLoaded]) => {
      if (!loaded || !loaded.image || this.disposed) return;
      const compCanvas = createCompositedCurbCanvas(
        loaded.image as CanvasImageSource,
        textures.curbStripe.image as CanvasImageSource,
        isWetTrack,
        aoLoaded?.image ? (aoLoaded.image as CanvasImageSource) : null,
      );
      if (!compCanvas) return;
      const compTex = new THREE.CanvasTexture(compCanvas);
      compTex.colorSpace = THREE.SRGBColorSpace;
      compTex.wrapS = THREE.RepeatWrapping;
      compTex.wrapT = THREE.RepeatWrapping;
      compTex.repeat.set(1, curbRepeatY);
      compTex.generateMipmaps = true;
      compTex.minFilter = THREE.LinearMipmapLinearFilter;
      compTex.magFilter = THREE.LinearFilter;
      compTex.anisotropy = roadAniso;
      compTex.needsUpdate = true;
      this.ownedTextures.push(compTex);
      curbMat.map = compTex;
      curbMat.needsUpdate = true;
    });

    const curbMesh = new THREE.Mesh(curbGeo, curbMat);
    curbMesh.receiveShadow = true;
    curbMesh.matrixAutoUpdate = false;
    curbMesh.updateMatrix();
    curbMesh.userData.laserSurface = 'curb';
    this.curbMesh = curbMesh;
    this.group.add(curbMesh);

    const railGeo = new THREE.BufferGeometry();
    railGeo.setAttribute('position', new THREE.Float32BufferAttribute(railVerts, 3));
    railGeo.setAttribute('uv', new THREE.Float32BufferAttribute(railUvs, 2));
    railGeo.setIndex(railIndices);
    railGeo.computeVertexNormals();

    const isLowVisTrack =
      planet.timeOfDay === 'night' ||
      planet.timeOfDay === 'dusk' ||
      planet.weather === 'fog' ||
      planet.weather === 'sandstorm';

    const railMat = new THREE.MeshStandardMaterial({
      map: railTex,
      bumpMap: railBumpTex,
      bumpScale: 0.045,
      roughnessMap: railRoughTex,
      roughness: isWetTrack ? 0.68 : 0.96,
      metalness: 0.84,
      envMapIntensity: 0.70,
      side: THREE.DoubleSide,
    });

    const railRustStrength =
      planet.biomeTheme === 'kronos'
        ? 0.14
        : planet.biomeTheme === 'mars' || planet.envBiome === 'desert'
        ? 0.44
        : 0.26;
    const zincDiffUrl = '/3d/textures/corrugated_iron_diff_2k.jpg';
    const zincNorUrl = '/3d/textures/corrugated_iron_nor_gl_2k.jpg';
    const zincArmUrl = '/3d/textures/corrugated_iron_arm_2k.jpg';
    const rustDiffUrl = '/3d/textures/rusty_metal_04_diff_2k.jpg';

    void Promise.all([
      loadPbrTexturePromise(zincDiffUrl),
      loadPbrTexturePromise(zincNorUrl),
      loadPbrTexturePromise(zincArmUrl),
      loadPbrTexturePromise(rustDiffUrl),
    ]).then(([zincDiffLoaded, zincNorLoaded, zincArmLoaded, rustDiffLoaded]) => {
      if (this.disposed) return;

      if (zincDiffLoaded?.image) {
        const compRailCanvas = createCompositedGuardrailCanvas(
          zincDiffLoaded.image as CanvasImageSource,
          rustDiffLoaded?.image ? (rustDiffLoaded.image as CanvasImageSource) : null,
          textures.barrierSide.image as CanvasImageSource,
          railRustStrength,
          isWetTrack,
        );
        if (compRailCanvas) {
          const compRailTex = new THREE.CanvasTexture(compRailCanvas);
          compRailTex.colorSpace = THREE.SRGBColorSpace;
          compRailTex.wrapS = THREE.RepeatWrapping;
          compRailTex.wrapT = THREE.ClampToEdgeWrapping;
          compRailTex.generateMipmaps = true;
          compRailTex.minFilter = THREE.LinearMipmapLinearFilter;
          compRailTex.magFilter = THREE.LinearFilter;
          compRailTex.anisotropy = roadAniso;
          compRailTex.needsUpdate = true;
          this.ownedTextures.push(compRailTex);
          railMat.map = compRailTex;
        }
      }

      if (zincNorLoaded?.image) {
        const rotNorCanvas = createRotated90NormalCanvas(zincNorLoaded.image as CanvasImageSource, zincNorUrl);
        if (rotNorCanvas) {
          const rotNorTex = new THREE.CanvasTexture(rotNorCanvas);
          rotNorTex.colorSpace = THREE.NoColorSpace;
          rotNorTex.wrapS = THREE.RepeatWrapping;
          rotNorTex.wrapT = THREE.RepeatWrapping;
          rotNorTex.generateMipmaps = true;
          rotNorTex.minFilter = THREE.LinearMipmapLinearFilter;
          rotNorTex.magFilter = THREE.LinearFilter;
          rotNorTex.anisotropy = roadAniso;
          rotNorTex.needsUpdate = true;
          this.ownedTextures.push(rotNorTex);
          railMat.normalMap = rotNorTex;
          railMat.normalScale = new THREE.Vector2(0.32, 0.32);
        }
      }

      if (zincArmLoaded?.image) {
        // Packed ARM (R=AO, G=Roughness, B=Metalness) rotated 90° CCW to align pixel-for-pixel with diff & normal
        const rotArmCanvas = createRotated90GrayCanvas(zincArmLoaded.image as CanvasImageSource, zincArmUrl);
        if (rotArmCanvas) {
          const rotArmTex = new THREE.CanvasTexture(rotArmCanvas);
          rotArmTex.colorSpace = THREE.NoColorSpace;
          rotArmTex.wrapS = THREE.RepeatWrapping;
          rotArmTex.wrapT = THREE.RepeatWrapping;
          rotArmTex.generateMipmaps = true;
          rotArmTex.minFilter = THREE.LinearMipmapLinearFilter;
          rotArmTex.magFilter = THREE.LinearFilter;
          rotArmTex.anisotropy = roadAniso;
          rotArmTex.needsUpdate = true;
          this.ownedTextures.push(rotArmTex);
          railMat.roughnessMap = rotArmTex;
          railMat.metalnessMap = rotArmTex;
          railMat.metalness = 1.0;
        }
      }

      railMat.needsUpdate = true;
    });

    if (isLowVisTrack) {
      railMat.customProgramCacheKey = () => 'mr_rail_close_glare_v2';
      railMat.onBeforeCompile = (shader) => {
        shader.fragmentShader = shader.fragmentShader.replace(
          '#include <opaque_fragment>',
          `{
  float mrCamDist = length(vViewPosition);
  float mrNear = 1.0 - smoothstep(2.5, 9.5, mrCamDist);
  if (mrNear > 0.001) {
    vec3 mrLit = max(outgoingLight - totalEmissiveRadiance, vec3(0.0));
    float mrPeak = max(mrLit.r, max(mrLit.g, mrLit.b));
    if (mrPeak > 0.58) {
      float mrExcess = mrPeak - 0.58;
      float mrRolled = 0.58 + mrExcess / (1.0 + mrExcess * 5.2);
      mrLit *= mix(mrPeak, mrRolled, mrNear) / mrPeak;
      outgoingLight = mrLit + totalEmissiveRadiance;
    }
  }
}
#include <opaque_fragment>`,
        );
      };
    }

    const railMesh = new THREE.Mesh(railGeo, railMat);
    railMesh.castShadow = true;
    railMesh.receiveShadow = true;
    railMesh.matrixAutoUpdate = false;
    railMesh.updateMatrix();
    this.group.add(railMesh);

    const railReflectorUniforms = {
      uPlayerPos: { value: new THREE.Vector3(0, 0, 0) },
      uPlayerFwd: { value: new THREE.Vector2(0, 1) },
    };
    this.railReflectorUniforms = railReflectorUniforms;

    const neonGeo = new THREE.BufferGeometry();
    neonGeo.setAttribute('position', new THREE.Float32BufferAttribute(neonVerts, 3));
    neonGeo.setAttribute('uv', new THREE.Float32BufferAttribute(neonUvs, 2));
    neonGeo.setIndex(neonIndices);
    neonGeo.computeVertexNormals();
    const guardrailAccentMat = createGuardrailAccentMaterial(
      railReflectorUniforms.uPlayerPos,
      railReflectorUniforms.uPlayerFwd,
      planet.accentHex,
      isLowVisTrack,
    );
    const neonMesh = new THREE.Mesh(neonGeo, guardrailAccentMat);
    this.sharedDisposableMats.push(railMat, guardrailAccentMat);
    this.group.add(neonMesh);

    const skirtGeo = new THREE.BufferGeometry();
    skirtGeo.setAttribute('position', new THREE.Float32BufferAttribute(skirtVerts, 3));
    skirtGeo.setAttribute('uv', new THREE.Float32BufferAttribute(skirtUvs, 2));
    skirtGeo.setAttribute('color', new THREE.Float32BufferAttribute(skirtColors, 3));
    skirtGeo.setIndex(skirtIndices);
    skirtGeo.computeVertexNormals();
    const skirtMesh = new THREE.Mesh(skirtGeo, roadsideCfg.material);
    skirtMesh.receiveShadow = true;
    skirtMesh.matrixAutoUpdate = false;
    skirtMesh.updateMatrix();
    this.sharedDisposableGeos.push(skirtGeo);
    this.group.add(skirtMesh);

    // Initialize shared adaptive foundation manager reusing the exact same 2K PBR biome material & organic relief
    this.foundationEnv = {
      isGasGiant: isGasGiantTrack,
      envBiome: planet.envBiome,
      biomeTheme: planet.biomeTheme,
      biomeMat: roadsideCfg.material,
      palette: roadsideCfg.palette,
      textures,
      getTerrainHeightAt: (x, z) => this.getTerrainHeightAt(x, z),
      sampleRelief: (wx, wz) => this.sampleRoadsideRelief(wx, wz),
      isPointNearRoadDeck: (wx, wz, topY) => {
        for (let ri = 0; ri < this.samples.length; ri += 4) {
          const rs = this.samples[ri];
          const dx = wx - rs.x;
          const dz = wz - rs.z;
          const clearR = rs.halfWidth + 2.4;
          if (dx * dx + dz * dz < clearR * clearR && rs.y <= topY + 2.0 && Math.abs(rs.y - topY) < 16) {
            return true;
          }
        }
        return false;
      },
    };
    this.foundations = new RoadsideFoundationManager(this.foundationEnv);
    this.group.add(this.foundations.group);

    const isIndustrialOrCity =
      planet.envBiome === 'city' || planet.envBiome === 'industrial';

    if (underDeckIndices.length > 0) {
      const underGeo = new THREE.BufferGeometry();
      underGeo.setAttribute('position', new THREE.Float32BufferAttribute(underDeckVerts, 3));
      underGeo.setAttribute('uv', new THREE.Float32BufferAttribute(underDeckUvs, 2));
      underGeo.setIndex(underDeckIndices);
      underGeo.computeVertexNormals();
      const underBasePath =
        isGasGiantTrack || isIndustrialOrCity
          ? '/3d/textures/metal_grate_rusty'
          : '/3d/textures/rusty_metal_grid';
      const uDiff = loadCachedPbrTextureClone(`${underBasePath}_diff_2k.jpg`, {
        srgb: true,
        repeatX: 4,
        repeatY: 3,
        anisotropy: roadAniso,
      });
      const uNor = loadCachedPbrTextureClone(`${underBasePath}_nor_gl_2k.jpg`, {
        srgb: false,
        repeatX: 4,
        repeatY: 3,
        anisotropy: roadAniso,
      });
      const uArm = loadCachedPbrTextureClone(`${underBasePath}_arm_2k.jpg`, {
        srgb: false,
        repeatX: 4,
        repeatY: 3,
        anisotropy: roadAniso,
      });
      uArm.channel = 0;
      this.ownedTextures.push(uDiff, uNor, uArm);
      const underMat = new THREE.MeshStandardMaterial({
        // Cool dark gunmetal tint on Kronos so raised grating reads as weathered cyberpunk steel, not barn rust
        color: isGasGiantTrack ? 0x627084 : isIndustrialOrCity ? 0x867468 : 0x6e7580,
        map: uDiff,
        normalMap: uNor,
        normalScale: new THREE.Vector2(1.1, 1.1),
        aoMap: uArm,
        aoMapIntensity: 0.8,
        roughnessMap: uArm,
        metalnessMap: uArm,
        roughness: isGasGiantTrack ? 0.82 : 0.94,
        metalness: isGasGiantTrack ? 0.95 : 0.85,
        envMapIntensity: isGasGiantTrack ? 0.65 : 0.45,
        side: THREE.DoubleSide,
      });
      const underMesh = new THREE.Mesh(underGeo, underMat);
      underMesh.matrixAutoUpdate = false;
      underMesh.updateMatrix();
      this.sharedDisposableGeos.push(underGeo);
      this.sharedDisposableMats.push(underMat);
      this.group.add(underMesh);
    }

    // Batched InstancedMesh concrete viaduct piers supporting elevated road decks on solid planets (1 draw call!)
    if (!isGasGiantTrack && pierTransforms.length > 0) {
      const pierGeo = new THREE.BoxGeometry(1, 1, 2.8);
      const pDiff = loadCachedPbrTextureClone('/3d/textures/concrete_wall_008_diff_2k.jpg', {
        srgb: true,
        repeatX: 1,
        repeatY: 3,
        anisotropy: roadAniso,
      });
      const pNor = loadCachedPbrTextureClone('/3d/textures/concrete_wall_008_nor_gl_2k.jpg', {
        srgb: false,
        repeatX: 1,
        repeatY: 3,
        anisotropy: roadAniso,
      });
      const pRough = loadCachedPbrTextureClone('/3d/textures/concrete_wall_008_rough_2k.jpg', {
        srgb: false,
        repeatX: 1,
        repeatY: 3,
        anisotropy: roadAniso,
      });
      const pAo = loadCachedPbrTextureClone('/3d/textures/concrete_wall_008_ao_2k.jpg', {
        srgb: false,
        repeatX: 1,
        repeatY: 3,
        anisotropy: roadAniso,
      });
      pAo.channel = 0;
      this.ownedTextures.push(pDiff, pNor, pRough, pAo);
      const pierMat = new THREE.MeshStandardMaterial({
        color:
          planet.biomeTheme === 'luna'
            ? 0x808996
            : planet.biomeTheme === 'mars'
            ? 0x94796e
            : 0x8e96a0,
        map: pDiff,
        normalMap: pNor,
        normalScale: new THREE.Vector2(1.0, 1.0),
        roughnessMap: pRough,
        aoMap: pAo,
        aoMapIntensity: 0.78,
        roughness: 0.92,
        metalness: 0.08,
      });
      const piersInst = new THREE.InstancedMesh(pierGeo, pierMat, pierTransforms.length);
      const pDummy = new THREE.Object3D();
      for (let pi = 0; pi < pierTransforms.length; pi++) {
        const pt = pierTransforms[pi];
        pDummy.position.set(pt.x, pt.y, pt.z);
        pDummy.rotation.set(0, pt.yaw, 0);
        pDummy.scale.set(pt.w, pt.h, 1);
        pDummy.updateMatrix();
        piersInst.setMatrixAt(pi, pDummy.matrix);
      }
      piersInst.instanceMatrix.needsUpdate = true;
      piersInst.computeBoundingSphere();
      piersInst.receiveShadow = true;
      this.sharedDisposableGeos.push(pierGeo);
      this.sharedDisposableMats.push(pierMat);
      this.group.add(piersInst);
    }

    // Dynamic 3D Dashed Lane Dividers matching sector lane count (2, 3, or 4 lanes)
    const dashLen = Math.max(2.2, (this.totalLength / n) * 1.45);
    const dashGeo = new THREE.PlaneGeometry(0.28, dashLen);
    dashGeo.rotateX(-Math.PI / 2);
    const dashMat = new THREE.MeshBasicMaterial({
      color: 0xf8fafc,
      transparent: true,
      opacity: 0.54,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    });
    const maxDashes = n * 3;
    const laneDashes = new THREE.InstancedMesh(dashGeo, dashMat, maxDashes);
    const dummy = new THREE.Object3D();
    let dIdx = 0;

    for (let i = 2; i < n; i += 2) {
      if (i % 6 === 4) continue; // dashed spacing
      const s = this.samples[i];
      const { isCollapsingCutout, gapKind } = this.getStepGapInfo(s.t);
      if (isCollapsingCutout || gapKind === 'full') continue;

      const yaw = Math.atan2(s.tx, s.tz);
      const pitch = -Math.asin(THREE.MathUtils.clamp(s.ty, -0.5, 0.5));
      const usableHalf = s.halfWidth * 0.92;
      const laneOffsets: number[] =
        s.lanes === 2
          ? [0]
          : s.lanes === 3
          ? [-usableHalf * 0.333, usableHalf * 0.333]
          : [-usableHalf * 0.5, 0, usableHalf * 0.5];

      for (const lat of laneOffsets) {
        if (gapKind === 'left' && lat <= 0) continue;
        if (gapKind === 'right' && lat >= 0) continue;
        if (gapKind === 'center' && Math.abs(lat) < usableHalf * 0.3) continue;
        if (dIdx >= maxDashes) break;
        dummy.position.set(
          s.x + s.nx * lat,
          s.y + Math.sin(s.bankAngle) * lat + 0.045,
          s.z + s.nz * lat,
        );
        dummy.rotation.order = 'YXZ';
        dummy.rotation.set(pitch, yaw, -s.bankAngle);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        laneDashes.setMatrixAt(dIdx++, dummy.matrix);
      }
    }
    laneDashes.count = dIdx;
    laneDashes.instanceMatrix.needsUpdate = true;
    laneDashes.computeBoundingSphere();
    this.group.add(laneDashes);

    // Instanced Flanged Barrier Pylons + Illuminated Energy Caps
    const postStep = 5;
    const postCount = Math.ceil(n / postStep) * 2;
    const postGeo = new THREE.BoxGeometry(0.48, 1.65, 0.56);
    const postMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      map: textures.metalPanel,
      roughness: 0.52,
      metalness: 0.78,
    });
    const posts = new THREE.InstancedMesh(postGeo, postMat, postCount);
    posts.castShadow = true;

    // Sleek angled highway guardrail retro-reflector caps (replace chunky glowing firefly cubes)
    const capGeo = new THREE.BoxGeometry(0.32, 0.14, 0.26);
    const capMat = new THREE.MeshStandardMaterial({
      color: 0x1e2530,
      roughness: 0.48,
      metalness: 0.82,
    });
    const maxCaps = Math.ceil(postCount / 2);
    const railCaps = new THREE.InstancedMesh(capGeo, capMat, maxCaps);
    railCaps.castShadow = false;

    const reflectorGeo = new THREE.BoxGeometry(0.24, 0.085, 0.29);
    const reflectorMat = new THREE.ShaderMaterial({
      uniforms: railReflectorUniforms,
      vertexShader: /* glsl */ `
        attribute vec3 aReflectColor;
        varying vec3 vReflectColor;
        varying vec3 vWorldPos;
        varying vec3 vWorldNormal;
        void main() {
          vReflectColor = aReflectColor;
          vec4 wp = modelMatrix * instanceMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          vWorldNormal = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * normal);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform vec3 uPlayerPos;
        uniform vec2 uPlayerFwd;
        varying vec3 vReflectColor;
        varying vec3 vWorldPos;
        varying vec3 vWorldNormal;
        void main() {
          vec3 toPost = vWorldPos - uPlayerPos;
          float dist = length(toPost);
          vec2 fwd = normalize(uPlayerFwd + vec2(0.0001));
          vec2 rightXZ = vec2(-fwd.y, fwd.x);
          vec2 dirXZ = normalize(toPost.xz + vec2(0.0001));
          float inFront = smoothstep(0.05, 0.62, dot(dirXZ, fwd));
          float maxReach = mix(66.0, 82.0, smoothstep(-0.25, 0.25, dot(dirXZ, rightXZ)));
          // Real highway retro-reflector falloff: dark matte in shadow/behind car, flares bright inside headlight cone
          float range = 1.0 - smoothstep(10.0, maxReach, dist);
          float closeBoost = 1.0 - smoothstep(2.0, 34.0, dist);
          float flare = range * inFront * (0.95 + closeBoost * 1.15);
          // Subtle base glass sheen so caps read crisply as real hardware even unlit
          vec3 baseGlass = vReflectColor * 0.14;
          vec3 litColor = vReflectColor * (flare * 1.65) + vec3(1.0) * (pow(max(flare, 0.0), 2.6) * 0.42);
          vec3 postCol = baseGlass + litColor;
          // Soft-knee roll-off ONLY at point-blank 2.5–5.0m in low-vis so close posts never flash white
          float closePostZone = (1.0 - smoothstep(2.5, 5.0, dist)) * ${(isLowVisTrack ? '1.0' : '0.0')};
          float postPeak = max(postCol.r, max(postCol.g, postCol.b));
          if (closePostZone > 0.001 && postPeak > 0.80) {
            float pExcess = postPeak - 0.80;
            float pRolled = 0.80 + pExcess / (1.0 + pExcess * 4.5);
            postCol *= mix(postPeak, pRolled, closePostZone) / postPeak;
          }
          gl_FragColor = vec4(postCol, 1.0);
        }
      `,
      toneMapped: true,
    });
    const reflectColors = new Float32Array(maxCaps * 3);
    reflectorGeo.setAttribute('aReflectColor', new THREE.InstancedBufferAttribute(reflectColors, 3));
    const railReflectors = new THREE.InstancedMesh(reflectorGeo, reflectorMat, maxCaps);
    this.sharedDisposableGeos.push(capGeo, reflectorGeo);
    this.sharedDisposableMats.push(capMat, reflectorMat);

    const rightRefColor = new THREE.Color(0xeef4fb); // White/silver right highway edge reflector
    const leftRefColor = new THREE.Color(0xffae19);  // Amber left highway edge reflector

    let pIdx = 0;
    let bIdx = 0;
    for (let i = 0; i < n; i += postStep) {
      const s = this.samples[i];
      const { isCollapsingCutout, gapKind } = this.getStepGapInfo(s.t);
      if (isCollapsingCutout || gapKind === 'full') continue;

      const yaw = Math.atan2(s.tx, s.tz);
      const railOffset = s.halfWidth + curbWidth;
      const outerBankY = Math.sin(s.bankAngle) * railOffset;
      ([-1, 1] as const).forEach((side) => {
        if (this.hasAnyShortcutMouth(s.t, side)) return;
        const px = s.x + s.nx * (railOffset + 0.24) * side;
        const py = s.y + outerBankY * side + curbHeight;
        const pz = s.z + s.nz * (railOffset + 0.24) * side;

        dummy.position.set(px, py + 0.78, pz);
        dummy.rotation.set(0, yaw, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        if (pIdx < postCount) posts.setMatrixAt(pIdx++, dummy.matrix);

        if ((i / postStep) % 2 === 0 && bIdx < maxCaps) {
          dummy.position.set(px, py + 1.66, pz);
          dummy.rotation.set(0, yaw, 0);
          dummy.updateMatrix();
          railCaps.setMatrixAt(bIdx, dummy.matrix);

          dummy.position.set(px - s.nx * 0.08 * side, py + 1.665, pz - s.nz * 0.08 * side);
          dummy.updateMatrix();
          railReflectors.setMatrixAt(bIdx, dummy.matrix);

          const c = side > 0 ? rightRefColor : leftRefColor;
          reflectColors[bIdx * 3] = c.r;
          reflectColors[bIdx * 3 + 1] = c.g;
          reflectColors[bIdx * 3 + 2] = c.b;
          bIdx++;
        }
      });
    }
    posts.count = pIdx;
    posts.instanceMatrix.needsUpdate = true;
    posts.computeBoundingSphere();

    railCaps.count = bIdx;
    railCaps.instanceMatrix.needsUpdate = true;
    railCaps.computeBoundingSphere();

    railReflectors.count = bIdx;
    railReflectors.instanceMatrix.needsUpdate = true;
    (reflectorGeo.attributes.aReflectColor as THREE.BufferAttribute).needsUpdate = true;
    railReflectors.computeBoundingSphere();
    this.group.add(posts, railCaps, railReflectors);

    // Recessed Road Ventilation Grates & Industrial Drainage Manholes (Instanced)
    const grateGeo = new THREE.PlaneGeometry(3.2, 2.2);
    grateGeo.rotateX(-Math.PI / 2);
    const grateMat = new THREE.MeshStandardMaterial({
      map: textures.ventGrate,
      roughness: 0.45,
      metalness: 0.72,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    });
    const grateStep = 34;
    const grateCount = Math.ceil(n / grateStep);
    const grates = new THREE.InstancedMesh(grateGeo, grateMat, grateCount);
    let gIdx = 0;
    for (let i = 16; i < n; i += grateStep) {
      const s = this.samples[i];
      const { isCollapsingCutout, gapKind } = this.getStepGapInfo(s.t);
      if (isCollapsingCutout || gapKind) continue;

      const lat = ((i / grateStep) % 2 === 0 ? -1 : 1) * Math.min(6.8, s.halfWidth * 0.56);
      dummy.position.set(
        s.x + s.nx * lat,
        s.y + Math.sin(s.bankAngle) * lat + 0.05,
        s.z + s.nz * lat,
      );
      dummy.rotation.order = 'YXZ';
      dummy.rotation.set(-Math.asin(THREE.MathUtils.clamp(s.ty, -0.5, 0.5)), Math.atan2(s.tx, s.tz), -s.bankAngle);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      if (gIdx < grateCount) grates.setMatrixAt(gIdx++, dummy.matrix);
    }
    grates.count = gIdx;
    grates.instanceMatrix.needsUpdate = true;
    grates.computeBoundingSphere();
    this.group.add(grates);
  }

  private buildGapDecorAndLaunchLips(planet: PlanetConfig, textures: ProceduralTextures): void {
    const aniso = getOptimalPbrAnisotropy(4);
    const isGasPlanet = planet.biomeTheme === 'kronos';
    const isMars = planet.biomeTheme === 'mars';
    const isFrost =
      planet.envBiome === 'snow' ||
      planet.envBiome === 'mars_polar' ||
      planet.id === 'drakonis' ||
      planet.id === 'cryo_spire' ||
      planet.id === 'aegir_ice_canyon' ||
      planet.id === 'cryo_rift' ||
      planet.id === 'midnight_glacier' ||
      planet.id === 'tharsis_frost_rev';
    const isLuna = planet.biomeTheme === 'luna';

    const makeTiledPbr = (
      basePath: string,
      colorHex: number,
      rx: number,
      ry: number,
      roughness: number,
      metalness: number,
      norScale = 0.85,
      norUrlOverride?: string,
    ): THREE.MeshStandardMaterial => {
      const diff = loadCachedPbrTextureClone(`${basePath}_diff_2k.jpg`, { srgb: true, repeatX: rx, repeatY: ry, anisotropy: aniso });
      const nor = loadCachedPbrTextureClone(norUrlOverride ?? `${basePath}_nor_gl_2k.jpg`, { srgb: false, repeatX: rx, repeatY: ry, anisotropy: aniso });
      const rough = loadCachedPbrTextureClone(`${basePath}_rough_2k.jpg`, { srgb: false, repeatX: rx, repeatY: ry, anisotropy: aniso });
      this.ownedTextures.push(diff, nor, rough);
      const m = new THREE.MeshStandardMaterial({
        map: diff,
        normalMap: nor,
        normalScale: new THREE.Vector2(norScale, norScale),
        roughnessMap: rough,
        color: colorHex,
        roughness,
        metalness,
      });
      this.sharedDisposableMats.push(m);
      return m;
    };

    const concreteMat = makeTiledPbr(
      '/3d/textures/brushed_concrete',
      isGasPlanet ? 0x6f7a8c : isMars ? 0x9b867b : isFrost ? 0xa6b2c0 : 0x959ca5,
      2.5,
      1.6,
      0.88,
      0.12,
      0.95,
    );
    const gravelMat = makeTiledPbr(
      '/3d/textures/gravel',
      isMars ? 0xb08069 : isFrost ? 0xbfc9d4 : isLuna ? 0x9aa0aa : 0xc0b9ae,
      3.4,
      1.1,
      0.96,
      0.04,
      1.15,
    );
    gravelMat.side = THREE.DoubleSide;
    const sandBasePath =
      planet.envBiome === 'forest'
        ? '/3d/textures/roots'
        : isMars
        ? '/3d/textures/red_laterite_soil_stones'
        : isFrost
        ? '/3d/textures/snow_02'
        : '/3d/textures/gravelly_sand';
    const sandMat = makeTiledPbr(
      sandBasePath,
      isMars ? 0xd29678 : isFrost ? 0xd8e6f4 : isLuna ? 0x868c96 : planet.envBiome === 'forest' ? 0xb0987e : 0xdcc2a0,
      3.6,
      1.0,
      0.96,
      0.02,
      0.95,
    );
    sandMat.side = THREE.DoubleSide;
    const brokenAsphaltMat = makeTiledPbr(
      '/3d/textures/worn_asphalt',
      0x88909c,
      2.8,
      0.8,
      0.88,
      0.05,
      0.95,
      '/3d/textures/asphalt_pit_lane_nor_gl_2k.jpg',
    );
    const rebarArm = loadCachedPbrTextureClone('/3d/textures/rusty_metal_04_arm_2k.jpg', {
      srgb: false,
      repeatX: 1.5,
      repeatY: 1.5,
      anisotropy: aniso,
    });
    this.ownedTextures.push(rebarArm);
    const rebarMat = makeTiledPbr(
      '/3d/textures/rusty_metal_04',
      0x9a5c44,
      1.5,
      1.5,
      1.0,
      1.0,
      0.85,
    );
    rebarMat.roughnessMap = rebarArm;
    rebarMat.metalnessMap = rebarArm;
    const warnMat = new THREE.MeshStandardMaterial({
      map: textures.hazardStripe,
      roughness: 0.5,
      metalness: 0.25,
    });
    const beaconRedMat = new THREE.MeshBasicMaterial({ color: 0xff2a4b });
    this.sharedDisposableMats.push(warnMat, beaconRedMat);

    // Deterministic pseudo-random helper so jagged breaks & rubble are organic and identical every load
    const seededRand = (seedInit: number) => {
      let st = (Math.floor(seedInit * 9973) ^ 0x51a7c3) >>> 0;
      return (): number => {
        st = (st * 1664525 + 1013904223) >>> 0;
        return st / 4294967296;
      };
    };

    // Builds an organic sloped earth/gravel/sand spill-cone that wraps smoothly around an abutment wing-wall
    const buildSpillCone = (
      cx: number,
      topY: number,
      cz: number,
      outDirX: number,
      outDirZ: number,
      fwdX: number,
      fwdZ: number,
      baseRad: number,
      mat: THREE.Material,
    ): void => {
      const segs = 12;
      const verts: number[] = [];
      const uvs: number[] = [];
      const idxs: number[] = [];
      // Center apex tucked slightly inside the wing-wall top
      verts.push(cx, topY, cz);
      uvs.push(0.5, 0.5);
      for (let k = 0; k <= segs; k++) {
        // Semi-elliptical apron fanning outward and slightly forward/back to blend smoothly into terrain
        const ang = -Math.PI * 0.62 + (k / segs) * Math.PI * 1.24;
        const cosA = Math.cos(ang);
        const sinA = Math.sin(ang);
        const radJitter = 0.86 + 0.28 * Math.sin(k * 2.7 + cx * 0.17);
        const r = baseRad * radJitter;
        const px = cx + (outDirX * cosA + fwdX * sinA * 0.9) * r;
        const pz = cz + (outDirZ * cosA + fwdZ * sinA * 0.9) * r;
        const gy = this.getTerrainHeightAt(px, pz) - 1.35;
        verts.push(px, Math.min(topY - 0.6, gy), pz);
        uvs.push(0.5 + cosA * 1.25, 0.5 + sinA * 1.25);
        if (k > 0) {
          idxs.push(0, k, k + 1);
        }
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
      g.setIndex(idxs);
      g.computeVertexNormals();
      const m = new THREE.Mesh(g, mat);
      m.receiveShadow = true;
      this.sharedDisposableGeos.push(g);
      this.group.add(m);
    };

    // Builds an organic scalloped gravel/sand construction bed directly on the ground underneath a collapsing cutout
    const buildGroundExcavationApron = (
      cx: number,
      cz: number,
      tx: number,
      tz: number,
      nx: number,
      nz: number,
      halfW: number,
      len: number,
      deckY: number,
      seed: number,
    ): void => {
      if (isGasPlanet) return;
      const gY = this.getTerrainHeightAt(cx, cz);
      if (deckY - gY > 28) return; // Tall canyon bridges stay open below

      const rand = seededRand(seed);
      const rings = 3;
      const angSegs = 20;
      const emitPad = (scaleW: number, scaleL: number, liftCenter: number, sinkEdge: number, mat: THREE.Material) => {
        const verts: number[] = [];
        const uvs: number[] = [];
        const idxs: number[] = [];
        for (let r = 0; r <= rings; r++) {
          const rf = r / rings;
          for (let a = 0; a <= angSegs; a++) {
            const theta = (a / angSegs) * Math.PI * 2;
            const cT = Math.cos(theta);
            const sT = Math.sin(theta);
            const edgeNoise = 0.84 + 0.30 * Math.sin(theta * 5.0 + seed * 3.1) + 0.14 * Math.cos(theta * 9.0 - seed);
            const rx = cT * halfW * scaleW * rf * edgeNoise;
            const rz = sT * len * scaleL * rf * edgeNoise;
            const px = cx + nx * rx + tx * rz;
            const pz = cz + nz * rx + tz * rz;
            const terrainY = this.getTerrainHeightAt(px, pz);
            const mound = THREE.MathUtils.lerp(liftCenter, sinkEdge, rf * rf);
            verts.push(px, terrainY + mound, pz);
            uvs.push(rx * 0.16 + 0.5, rz * 0.16 + 0.5);
          }
        }
        const stride = angSegs + 1;
        for (let r = 0; r < rings; r++) {
          for (let a = 0; a < angSegs; a++) {
            const i0 = r * stride + a;
            const i1 = i0 + 1;
            const i2 = i0 + stride;
            const i3 = i2 + 1;
            idxs.push(i0, i2, i1, i1, i2, i3);
          }
        }
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
        geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
        geo.setIndex(idxs);
        geo.computeVertexNormals();
        const mesh = new THREE.Mesh(geo, mat);
        mesh.receiveShadow = true;
        this.sharedDisposableGeos.push(geo);
        this.group.add(mesh);
      };

      // Wide compacted sand/subgrade apron feathered into native planet ground, topped with narrower gravel bed
      emitPad(1.55, 0.88, 0.42, -0.55, sandMat);
      emitPad(1.18, 0.68, 0.68, -0.35, gravelMat);

      // Scattered fallen concrete/asphalt chunks & crushed boulders resting firmly on the excavation floor
      const chunkCount = 14;
      for (let k = 0; k < chunkCount; k++) {
        const lat = (rand() - 0.5) * halfW * 2.1;
        const along = (rand() - 0.5) * len * 0.92;
        const rx = cx + nx * lat + tx * along;
        const rz = cz + nz * lat + tz * along;
        const ry = this.getTerrainHeightAt(rx, rz);
        const w = 0.7 + rand() * 1.9;
        const h = 0.25 + rand() * 0.58;
        const d = 0.6 + rand() * 1.6;
        const isSlab = k % 3 !== 0;
        const chunkGeo = new THREE.BoxGeometry(w, h, d);
        const chunk = new THREE.Mesh(chunkGeo, isSlab ? concreteMat : brokenAsphaltMat);
        chunk.position.set(rx, ry + h * 0.25 + 0.18, rz);
        chunk.rotation.set((rand() - 0.5) * 0.55, rand() * Math.PI, (rand() - 0.5) * 0.55);
        chunk.receiveShadow = true;
        this.sharedDisposableGeos.push(chunkGeo);
        this.group.add(chunk);
      }
    };

    // Builds realistic multi-layer highway roadbed cutaway + concrete bridge abutment + flared wing-walls + rebar
    const buildEngineeredCutawayEdge = (
      s: TrackSample,
      dir: 1 | -1,
      latMin: number,
      latMax: number,
      withWingWalls: boolean,
      seed: number,
    ): THREE.Group => {
      const rand = seededRand(seed);
      const gGroup = new THREE.Group();
      const yaw = Math.atan2(s.tx, s.tz);
      gGroup.position.set(s.x, s.y, s.z);
      gGroup.rotation.order = 'YXZ';
      gGroup.rotation.y = yaw;
      gGroup.rotation.z = -s.bankAngle;

      const spanW = Math.max(2.5, latMax - latMin);
      const midLat = (latMin + latMax) * 0.5;
      const curbExtra = withWingWalls ? 1.3 : 0.3;
      const fullW = spanW + curbExtra * 2;
      const slabDepth = isGasPlanet ? 4.2 : 2.35;

      // 1. Fractured irregular asphalt wearing-course teeth (breaks any flat razor-straight 90° line!)
      const toothCount = Math.max(7, Math.floor(spanW / 1.35));
      for (let ti = 0; ti < toothCount; ti++) {
        const u = ti / Math.max(1, toothCount - 1);
        const lx = -(latMin + spanW * u);
        const tw = (spanW / toothCount) * (0.85 + rand() * 0.45);
        const td = 0.55 + rand() * 0.85;
        const th = 0.19 + rand() * 0.08;
        const tGeo = new THREE.BoxGeometry(tw, th, td);
        const tooth = new THREE.Mesh(tGeo, brokenAsphaltMat);
        tooth.position.set(lx, -th * 0.42 + (rand() - 0.5) * 0.03, -dir * (0.18 - td * 0.25));
        tooth.rotation.set((rand() - 0.5) * 0.06, (rand() - 0.5) * 0.24, (rand() - 0.5) * 0.05);
        tooth.receiveShadow = true;
        this.sharedDisposableGeos.push(tGeo);
        gGroup.add(tooth);
      }

      // 2. Stepped crushed-stone / gravel subbase stratum (`щебінь`, 0.48m)
      const gravelGeo = new THREE.BoxGeometry(fullW - 0.2, 0.48, 2.2);
      const gravelLayer = new THREE.Mesh(gravelGeo, gravelMat);
      gravelLayer.position.set(-midLat, -0.44, -dir * 1.05);
      gravelLayer.receiveShadow = true;
      this.sharedDisposableGeos.push(gravelGeo);
      gGroup.add(gravelLayer);

      // Irregular protruding crushed-rock lip clusters along the subbase band
      const rockLipCount = Math.max(6, Math.floor(spanW / 1.55));
      for (let ri = 0; ri < rockLipCount; ri++) {
        const u = (ri + rand() * 0.65) / rockLipCount;
        const lx = -(latMin + spanW * u);
        const rGeo = new THREE.DodecahedronGeometry(0.24 + rand() * 0.18, 0);
        const rock = new THREE.Mesh(rGeo, gravelMat);
        rock.scale.set(1.25 + rand() * 0.5, 0.68, 0.95);
        rock.position.set(lx, -0.44 + (rand() - 0.5) * 0.18, dir * (0.04 + rand() * 0.18));
        rock.rotation.set(rand() * 2, rand() * 2, rand() * 2);
        rock.receiveShadow = true;
        this.sharedDisposableGeos.push(rGeo);
        gGroup.add(rock);
      }

      // 3. Compacted sand / subgrade bedding layer (`пісок`, 0.62m)
      const sandGeo = new THREE.BoxGeometry(fullW - 0.3, 0.62, 2.5);
      const sandLayer = new THREE.Mesh(sandGeo, sandMat);
      sandLayer.position.set(-midLat, -0.96, -dir * 1.24);
      sandLayer.receiveShadow = true;
      this.sharedDisposableGeos.push(sandGeo);
      gGroup.add(sandLayer);

      // 4. Reinforced concrete abutment headwall + bearing seat buried into the terrain
      const deckSlabGeo = new THREE.BoxGeometry(fullW + 0.5, Math.max(1.2, slabDepth - 1.15), isGasPlanet ? 2.4 : 2.9);
      const deckSlab = new THREE.Mesh(deckSlabGeo, concreteMat);
      deckSlab.position.set(-midLat, -1.25 - (slabDepth - 1.15) * 0.5, -dir * 1.48);
      deckSlab.receiveShadow = true;
      this.sharedDisposableGeos.push(deckSlabGeo);
      gGroup.add(deckSlab);

      // Concrete bearing shelf lip where the collapsing deck slab seats
      const shelfGeo = new THREE.BoxGeometry(fullW + 0.8, 0.42, 1.35);
      const shelf = new THREE.Mesh(shelfGeo, concreteMat);
      shelf.position.set(-midLat, -slabDepth - 0.18, -dir * 0.72);
      shelf.receiveShadow = true;
      this.sharedDisposableGeos.push(shelfGeo);
      gGroup.add(shelf);

      if (!isGasPlanet) {
        const gapGroundY = this.getTerrainHeightAt(s.x, s.z);
        const wallDrop = THREE.MathUtils.clamp(s.y - slabDepth - gapGroundY + 5.5, 8.0, 36.0);
        const abutWallGeo = new THREE.BoxGeometry(fullW + 1.8, wallDrop, 3.4);
        const abutWall = new THREE.Mesh(abutWallGeo, concreteMat);
        abutWall.position.set(-midLat, -slabDepth - wallDrop * 0.5, -dir * 1.78);
        abutWall.receiveShadow = true;
        this.sharedDisposableGeos.push(abutWallGeo);
        gGroup.add(abutWall);

        // Twin diagonal concrete wing-walls + guardrail anchor blocks + earth spill cones wrapping down to terrain
        if (withWingWalls) {
          ([-1, 1] as const).forEach((sideSign) => {
            const wx = -(midLat + sideSign * (fullW * 0.5 + 0.55));
            const wingGeo = new THREE.BoxGeometry(1.15, wallDrop + 2.5, 5.4);
            const wing = new THREE.Mesh(wingGeo, concreteMat);
            wing.position.set(wx - sideSign * 0.65, -wallDrop * 0.5 - 0.55, -dir * 3.1);
            wing.rotation.y = sideSign * dir * 0.34;
            wing.receiveShadow = true;
            this.sharedDisposableGeos.push(wingGeo);
            gGroup.add(wing);

            // Guardrail end-terminal anchor parapet so the steel rail terminates solidly into concrete
            const blockGeo = new THREE.BoxGeometry(1.15, 1.55, 1.45);
            const block = new THREE.Mesh(blockGeo, concreteMat);
            block.position.set(wx + sideSign * 0.12, 0.72, -dir * 0.85);
            block.receiveShadow = true;
            this.sharedDisposableGeos.push(blockGeo);
            gGroup.add(block);

            // Wrapped organic gravel/sand abutment cone burying the outer wing flank into the terrain
            const outX = s.nx * sideSign;
            const outZ = s.nz * sideSign;
            const coneX = s.x + outX * (fullW * 0.5 + 1.1) - s.tx * dir * 2.4;
            const coneZ = s.z + outZ * (fullW * 0.5 + 1.1) - s.tz * dir * 2.4;
            const coneTopY = s.y - 0.65;
            const coneRad = THREE.MathUtils.clamp((s.y - this.getTerrainHeightAt(coneX, coneZ)) * 0.78 + 4.5, 6.0, 15.0);
            buildSpillCone(coneX, coneTopY, coneZ, outX, outZ, -s.tx * dir, -s.tz * dir, coneRad, gravelMat);
          });
        }
      }

      // 5. Recessed steel rebar stubs & galvanized bearing brackets projecting from the fracture face
      const rodCount = Math.max(5, Math.floor(spanW / 1.35));
      for (let r = 0; r < rodCount; r++) {
        const u = r / Math.max(1, rodCount - 1);
        const rx = -(latMin + spanW * u);
        const rodGeo = new THREE.CylinderGeometry(0.048, 0.058, 1.55 + (r % 3) * 0.42, 5);
        const rebar = new THREE.Mesh(rodGeo, rebarMat);
        rebar.rotation.x = Math.PI / 2 + (r % 2 === 0 ? 0.18 : -0.14) * dir;
        rebar.rotation.z = ((r % 5) - 2) * 0.10;
        rebar.position.set(rx, -0.22 - (r % 2) * 0.24, dir * 0.58);
        this.sharedDisposableGeos.push(rodGeo);
        gGroup.add(rebar);

        if (r % 2 === 0) {
          const padGeo = new THREE.BoxGeometry(1.15, 0.24, 0.88);
          const pad = new THREE.Mesh(padGeo, concreteMat);
          pad.position.set(rx, -0.32, dir * 0.16);
          pad.rotation.set(dir * 0.28, (rand() - 0.5) * 0.32, (rand() - 0.5) * 0.16);
          this.sharedDisposableGeos.push(padGeo);
          gGroup.add(pad);
        }
      }

      this.group.add(gGroup);
      return gGroup;
    };

    // 1. Decorate permanent road gaps with multi-layer subbase cutaway, wing-walls, warning strobes, and launch ramps
    for (const gap of this.roadGaps) {
      const s0 = this.getSampleAtT(gap.tStart);
      const s1 = this.getSampleAtT(gap.tEnd);

      const latRange: [number, number] =
        gap.kind === 'left'
          ? [-s0.halfWidth * 0.92, -0.5]
          : gap.kind === 'right'
          ? [0.5, s0.halfWidth * 0.92]
          : gap.kind === 'center'
          ? [-s0.halfWidth * 0.48, s0.halfWidth * 0.48]
          : [-s0.halfWidth * 0.94, s0.halfWidth * 0.94];

      if (gap.kind === 'full') {
        const gMid = this.getSampleAtT(((gap.tStart + gap.tEnd) * 0.5 + (gap.tStart > gap.tEnd ? 0.5 : 0)) % 1);
        const spanT = (gap.tEnd - gap.tStart + 1) % 1;
        buildGroundExcavationApron(
          gMid.x,
          gMid.z,
          gMid.tx,
          gMid.tz,
          gMid.nx,
          gMid.nz,
          gMid.halfWidth + 2.2,
          Math.max(12, spanT * this.totalLength * 1.1),
          gMid.y,
          gap.tStart * 1000,
        );
      }

      [
        { s: s0, dir: 1 as const },
        { s: s1, dir: -1 as const },
      ].forEach(({ s, dir }, idx) => {
        const gGroup = buildEngineeredCutawayEdge(
          s,
          dir,
          latRange[0],
          latRange[1],
          gap.kind === 'full',
          (s.t + idx * 0.37) * 991,
        );

        // Subtle recessed caution edge trim behind the jagged asphalt fracture lip
        const spanW = Math.max(2.5, latRange[1] - latRange[0]);
        const midLat = (latRange[0] + latRange[1]) * 0.5;
        const edgeBeamGeo = new THREE.BoxGeometry(spanW, 0.22, 0.34);
        const edgeBeam = new THREE.Mesh(edgeBeamGeo, warnMat);
        edgeBeam.position.set(-midLat, -0.06, -dir * 0.32);
        this.sharedDisposableGeos.push(edgeBeamGeo);
        gGroup.add(edgeBeam);

        // Flanking realistic caged industrial red strobe hazard beacons at road gap lips
        [latRange[0], latRange[1]].forEach((edgeLat, bIdx) => {
          const flange = new THREE.Mesh(
            new THREE.CylinderGeometry(0.24, 0.28, 0.08, 8),
            concreteMat,
          );
          flange.position.set(-edgeLat, 0.04, -dir * 0.4);
          const post = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.115, 1.38, 8), warnMat);
          post.position.set(-edgeLat, 0.73, -dir * 0.4);
          const lamp = buildHazardBeaconLampAAA('red');
          lamp.group.position.set(-edgeLat, 1.42, -dir * 0.4);
          lamp.group.scale.setScalar(1.25);
          this.hazardStrobes.push({
            coreMat: lamp.coreMat,
            lensMat: lamp.lensMat,
            phase: (s.t * 3.1 + bIdx * 0.5) % 1,
            isAmber: false,
          });
          gGroup.add(flange, post, lamp.group);
        });

        this.group.add(gGroup);
      });

      // Full-width broken bridge gets a full-deck launch lip ramp right at tStart with exact jump metadata!
      if (gap.hasLaunchRamp) {
        const offsetT = Math.min(0.0018, 7.0 / Math.max(1000, this.totalLength));
        const rampT = (gap.tStart - offsetT + 1) % 1;
        const rs = this.getSampleAtT(rampT);
        const landT = (gap.tEnd + Math.min(0.0025, 9.0 / Math.max(1000, this.totalLength))) % 1;
        const ls = this.getSampleAtT(landT);
        const spanT = (landT - rampT + 1) % 1;
        const gapLength = spanT * this.totalLength;
        const gapHeightDelta = ls.y - rs.y;

        const lipShape = new THREE.Shape();
        lipShape.moveTo(-4.0, 0);
        lipShape.lineTo(4.0, 0);
        lipShape.lineTo(4.0, 1.95);
        lipShape.closePath();

        const lipW = rs.halfWidth * 1.96;
        const lipGeo = new THREE.ExtrudeGeometry(lipShape, {
          depth: lipW,
          bevelEnabled: true,
          bevelThickness: 0.05,
          bevelSize: 0.04,
          bevelSegments: 2,
        });
        lipGeo.rotateY(-Math.PI / 2);
        lipGeo.translate(lipW * 0.5, 0, 0);

        const chevronAssets = this.ensureRoadElementAssets();
        const gapSteelMat = new THREE.MeshStandardMaterial({
          color: 0x1a2230,
          roughness: 0.34,
          metalness: 0.78,
          envMapIntensity: 1.35,
        });
        const gapGuardMat = new THREE.MeshStandardMaterial({
          color: 0x0f1520,
          roughness: 0.38,
          metalness: 0.85,
          envMapIntensity: 1.3,
        });
        const gapLipBarMat = new THREE.MeshStandardMaterial({
          color: 0x451a03,
          emissive: 0xf59e0b,
          emissiveIntensity: 2.0,
          roughness: 0.2,
          metalness: 0.3,
        });

        const lipGroup = new THREE.Group();
        const lipMesh = new THREE.Mesh(lipGeo, gapSteelMat);
        lipMesh.castShadow = true;
        lipMesh.receiveShadow = true;
        lipGroup.add(lipMesh);

        // Brushed steel surface deck sloping up toward +Z launch lip
        const gapSlopeAngle = Math.atan2(1.95, 8.0);
        const gapSlopeLen = Math.hypot(8.0, 1.95);
        const gapDeckGeo = new THREE.PlaneGeometry(lipW - 0.16, gapSlopeLen);
        gapDeckGeo.rotateX(-Math.PI / 2);
        gapDeckGeo.rotateY(Math.PI);
        const gapDeck = new THREE.Mesh(gapDeckGeo, gapSteelMat);
        gapDeck.position.set(0, 1.0, 0);
        gapDeck.rotation.x = -gapSlopeAngle;
        gapDeck.receiveShadow = true;
        lipGroup.add(gapDeck);

        // Sleek tapered low-profile steel edge curbs (replacing flat yellow blocks)
        const curbShape = new THREE.Shape();
        curbShape.moveTo(-4.0, 0);
        curbShape.lineTo(4.0, 0);
        curbShape.lineTo(4.0, 2.08);
        curbShape.lineTo(-4.0, 0.16);
        curbShape.closePath();
        const curbGeo = new THREE.ExtrudeGeometry(curbShape, {
          depth: 0.22,
          bevelEnabled: true,
          bevelThickness: 0.025,
          bevelSize: 0.02,
          bevelSegments: 2,
        });
        curbGeo.rotateY(-Math.PI / 2);
        curbGeo.translate(0.11, 0, 0);
        [-lipW * 0.5, lipW * 0.5].forEach((cx) => {
          const curb = new THREE.Mesh(curbGeo, gapGuardMat);
          curb.position.set(cx, 0, 0);
          lipGroup.add(curb);
        });

        // Slim recessed launch-lip LED bar + soft feathered additive halo
        const glowLip = new THREE.Mesh(
          new THREE.BoxGeometry(lipW + 0.1, 0.08, 0.2),
          gapLipBarMat,
        );
        glowLip.position.set(0, 2.01, 3.94);
        lipGroup.add(glowLip);

        const lipHalo = new THREE.Mesh(chevronAssets.rampLipHaloGeo, chevronAssets.rampLipHaloMat);
        lipHalo.userData.sharedGeometry = true;
        lipHalo.userData.sharedMaterial = true;
        lipHalo.scale.set(lipW + 0.4, 1, 1);
        lipHalo.position.set(0, 2.05, 3.85);
        lipHalo.rotation.x = -gapSlopeAngle;
        lipGroup.add(lipHalo);

        // 3 lanes of sequential animated beveled chevrons pointing strictly up & forward (+Z)
        const laneXs = [-lipW * 0.28, 0, lipW * 0.28];
        const cosG = Math.cos(gapSlopeAngle);
        const sinG = Math.sin(gapSlopeAngle);
        const sPositions = [-2.55, -0.85, 0.85, 2.55];
        laneXs.forEach((ax) => {
          for (let i = 0; i < 4; i++) {
            const dist = sPositions[i];
            const cz = dist * cosG;
            const cy = 0.99 + dist * sinG + 0.032;
            const cradle = new THREE.Mesh(chevronAssets.gapCradleGeo, chevronAssets.housingMat);
            cradle.userData.sharedGeometry = true;
            cradle.userData.sharedMaterial = true;
            cradle.position.set(ax, cy, cz);
            cradle.rotation.x = -gapSlopeAngle;
            const blade = new THREE.Mesh(chevronAssets.gapBladeGeo, this.rampPhaseMats[i]);
            blade.userData.sharedGeometry = true;
            blade.userData.sharedMaterial = true;
            blade.position.set(ax, cy + 0.011, cz);
            blade.rotation.x = -gapSlopeAngle;
            lipGroup.add(cradle, blade);
          }
        });

        lipGroup.position.set(rs.x, rs.y + 0.02, rs.z);
        lipGroup.rotation.order = 'YXZ';
        lipGroup.rotation.y = Math.atan2(rs.tx, rs.tz);
        lipGroup.rotation.x = -Math.asin(THREE.MathUtils.clamp(rs.ty, -0.5, 0.5));
        lipGroup.rotation.z = -rs.bankAngle;
        this.group.add(lipGroup);

        // Register in ramps so cars driving across launch cleanly over the entire abyss on any planet!
        this.ramps.push({
          t: rampT,
          x: rs.x,
          y: rs.y,
          z: rs.z,
          tx: rs.tx,
          tz: rs.tz,
          halfWidth: rs.halfWidth * 1.05,
          isGapLauncher: true,
          gapLength,
          gapHeightDelta,
          mesh: lipGroup,
        });
      }
    }

    // 2. Real engineered bridge abutments, multi-layer subbase cutaways, wrapped wing-cones & grounded excavation rubble at every Collapsing Bridge Deck
    for (const cs of this.collapsingSpecs) {
      const sStart = this.getSampleAtT(cs.tStart);
      const sEnd = this.getSampleAtT(cs.tEnd);

      buildEngineeredCutawayEdge(sStart, 1, -sStart.halfWidth, sStart.halfWidth, true, cs.tStart * 1777 + 11);
      buildEngineeredCutawayEdge(sEnd, -1, -sEnd.halfWidth, sEnd.halfWidth, true, cs.tEnd * 1777 + 29);

      buildGroundExcavationApron(
        cs.x,
        cs.z,
        cs.tx,
        cs.tz,
        cs.nx,
        cs.nz,
        cs.width * 0.5 + 2.6,
        Math.max(14, cs.length * 1.12),
        cs.y,
        cs.tStart * 2333,
      );

      [-sStart.halfWidth - 0.5, sStart.halfWidth + 0.5].forEach((lat, bIdx) => {
        const px = sStart.x + sStart.nx * lat;
        const py = sStart.y + Math.sin(sStart.bankAngle) * lat;
        const pz = sStart.z + sStart.nz * lat;
        const pylonGeo = new THREE.BoxGeometry(0.38, 2.05, 0.38);
        const pylon = new THREE.Mesh(pylonGeo, warnMat);
        pylon.position.set(px, py + 1.025, pz);
        pylon.rotation.y = Math.atan2(sStart.tx, sStart.tz);
        const baseGeo = new THREE.BoxGeometry(0.56, 0.14, 0.56);
        const base = new THREE.Mesh(baseGeo, concreteMat);
        base.position.set(px, py + 0.07, pz);
        base.rotation.y = Math.atan2(sStart.tx, sStart.tz);
        this.sharedDisposableGeos.push(pylonGeo, baseGeo);
        const lamp = buildHazardBeaconLampAAA('amber');
        lamp.group.position.set(px, py + 2.05, pz);
        lamp.group.scale.setScalar(1.35);
        this.hazardStrobes.push({
          coreMat: lamp.coreMat,
          lensMat: lamp.lensMat,
          phase: (cs.tStart * 4.3 + bIdx * 0.5) % 1,
          isAmber: true,
        });
        this.group.add(base, pylon, lamp.group);
      });
    }
    void beaconRedMat;
    void planet;
  }

  /**
   * World-space deterministic organic relief function so main road and shortcuts
   * share matching berm undulations, rocky shelves, and natural edge variation (zero straight CAD lines).
   */
  private sampleRoadsideRelief(wx: number, wz: number): {
    vergeWobble: number;
    vergeTilt: number;
    bermOut: number;
    bermLift: number;
    shelfFrac: number;
    shelfBulge: number;
    shelfDrop: number;
    toeFlare: number;
    strataShade: number;
    bandPhase: number;
  } {
    const a = Math.sin(wx * 0.043 + wz * 0.031);
    const b = Math.cos(wx * 0.079 - wz * 0.057);
    const c = Math.sin(wx * 0.145 + wz * 0.118 + a * 1.4);
    const d = Math.cos(wx * 0.024 + wz * 0.029);
    return {
      vergeWobble: a * 0.24 + c * 0.11,
      vergeTilt: b * 0.05,
      bermOut: 0.28 * a + 0.18 * b + 0.10 * c,
      bermLift: THREE.MathUtils.clamp(0.24 + 0.16 * a + 0.11 * c, 0.06, 0.52),
      shelfFrac: 0.07 * b + 0.05 * c,
      shelfBulge: 1.35 * d + 0.85 * a + 0.45 * c,
      shelfDrop: 0.72 * b + 0.48 * c,
      toeFlare: THREE.MathUtils.clamp(0.76 + 0.18 * d + 0.10 * b, 0.58, 0.98),
      strataShade: THREE.MathUtils.clamp(0.96 + 0.10 * a + 0.08 * c, 0.82, 1.14),
      bandPhase: d * 1.8,
    };
  }

  /**
   * Builds one shared biome-matched AAA roadside embankment material backed by the real 2K PBR
   * texture sets already in /public/3d/textures/ plus 5-band vertex-color strata (AO + gravel + rock + toe).
   */
  private createRoadsideBiomeConfig(
    planet: PlanetConfig,
    textures: ProceduralTextures,
    aniso: number,
  ): {
    material: THREE.MeshStandardMaterial;
    palette: [THREE.Color, THREE.Color, THREE.Color, THREE.Color, THREE.Color];
  } {
    const isGas = planet.biomeTheme === 'kronos';
    const isFrost =
      planet.envBiome === 'snow' ||
      planet.envBiome === 'mars_polar' ||
      planet.id === 'drakonis' ||
      planet.id === 'cryo_spire' ||
      planet.id === 'aegir_ice_canyon' ||
      planet.id === 'cryo_rift' ||
      planet.id === 'midnight_glacier' ||
      planet.id === 'tharsis_frost_rev';
    const isVolcano =
      planet.biomeTheme === 'mars' &&
      (planet.id === 'caldera_foundry' ||
        planet.id === 'obsidian_core' ||
        planet.id === 'ares_olympus_boss' ||
        planet.id === 'iron_foundry_rev' ||
        planet.id === 'new_mojave');

    let palette: [THREE.Color, THREE.Color, THREE.Color, THREE.Color, THREE.Color];
    let pbrBasePath: string | null = null;
    let hasAoMap = false;

    if (isGas) {
      // Engineered precast architectural concrete viaduct fascia with subtle drips (concrete_slab_wall_02)
      pbrBasePath = '/3d/textures/concrete_slab_wall_02';
      hasAoMap = true;
      palette = [
        new THREE.Color(0x5f6d82),
        new THREE.Color(0x8a98ae),
        new THREE.Color(0x6e7d94),
        new THREE.Color(0x4e5b70),
        new THREE.Color(0x3a4558),
      ];
    } else if (isFrost) {
      // Slushy gravel curb -> crisp matte snow_02 berm -> exposed glacial slate
      pbrBasePath = '/3d/textures/snow_02';
      palette = [
        new THREE.Color(0x637384),
        new THREE.Color(0xb8c8d8),
        new THREE.Color(0xe6eff8),
        new THREE.Color(0x7c92a8),
        new THREE.Color(0x4a6076),
      ];
    } else if (planet.biomeTheme === 'luna') {
      // Pale silver regolith shoulder -> dark crater basalt scree
      pbrBasePath = '/3d/textures/dark_rock';
      palette = [
        new THREE.Color(0x4e5462),
        new THREE.Color(0x969eae),
        new THREE.Color(0x808798),
        new THREE.Color(0x525868),
        new THREE.Color(0x343946),
      ];
    } else if (planet.biomeTheme === 'mars') {
      // Real Martian red laterite soil & stones (or dark volcanic obsidian on caldera tracks)
      pbrBasePath = isVolcano ? '/3d/textures/dark_rock' : '/3d/textures/red_laterite_soil_stones';
      palette = isVolcano
        ? [
            new THREE.Color(0x342422),
            new THREE.Color(0x69463c),
            new THREE.Color(0x543831),
            new THREE.Color(0x382624),
            new THREE.Color(0x241818),
          ]
        : [
            new THREE.Color(0x6e4332),
            new THREE.Color(0xca9278),
            new THREE.Color(0xdaa082),
            new THREE.Color(0x9e634b),
            new THREE.Color(0x5f3526),
          ];
    } else if (planet.envBiome === 'desert' || planet.envBiome === 'cliffs') {
      // Sun-baked sandy gravel & rocky sandstone strata
      pbrBasePath = planet.envBiome === 'desert' ? '/3d/textures/sandy_gravel_02' : '/3d/textures/aerial_grass_rock';
      palette = [
        new THREE.Color(0x6e5946),
        new THREE.Color(0xcab090),
        new THREE.Color(0xd2b898),
        new THREE.Color(0x9e8064),
        new THREE.Color(0x68503c),
      ];
    } else if (planet.envBiome === 'city' || planet.envBiome === 'industrial') {
      // Layered architectural retaining concrete for urban & industrial embankments
      pbrBasePath = '/3d/textures/concrete_layers';
      palette = [
        new THREE.Color(0x68707c),
        new THREE.Color(0x9ca4b0),
        new THREE.Color(0x88909c),
        new THREE.Color(0x6e7682),
        new THREE.Color(0x4e5662),
      ];
    } else {
      // Terra forest/alpine: real exposed roots, moss & forest loam embankment
      pbrBasePath = '/3d/textures/roots';
      palette = [
        new THREE.Color(0x4f483b),
        new THREE.Color(0x9b947c),
        new THREE.Color(0x888f6c),
        new THREE.Color(0x6f6250),
        new THREE.Color(0x463d32),
      ];
    }

    // Immediate zero-flash fallback texture while async 2K PBR maps finish streaming
    const fallbackDiff = (isGas ? textures.metalPanel : textures.terrainGrit).clone();
    fallbackDiff.colorSpace = THREE.SRGBColorSpace;
    fallbackDiff.wrapS = THREE.RepeatWrapping;
    fallbackDiff.wrapT = THREE.RepeatWrapping;
    fallbackDiff.repeat.set(1, 1);
    fallbackDiff.anisotropy = aniso;
    fallbackDiff.needsUpdate = true;

    const fallbackBump = (isGas ? textures.metalBump : textures.terrainBump).clone();
    fallbackBump.wrapS = THREE.RepeatWrapping;
    fallbackBump.wrapT = THREE.RepeatWrapping;
    fallbackBump.repeat.set(1, 1);
    fallbackBump.needsUpdate = true;
    this.ownedTextures.push(fallbackDiff, fallbackBump);

    const material = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      vertexColors: true,
      map: fallbackDiff,
      bumpMap: fallbackBump,
      bumpScale: isGas ? 0.08 : 0.24,
      roughness: isGas ? 0.48 : isFrost ? 0.84 : 0.94,
      metalness: isGas ? 0.72 : 0.03,
      side: THREE.DoubleSide,
    });
    this.sharedDisposableMats.push(material);

    if (pbrBasePath) {
      const diffUrl = `${pbrBasePath}_diff_2k.jpg`;
      const norUrl = `${pbrBasePath}_nor_gl_2k.jpg`;
      const roughUrl = `${pbrBasePath}_rough_2k.jpg`;
      const pbrNor = loadCachedPbrTextureClone(norUrl, {
        srgb: false,
        repeatX: 1,
        repeatY: 1,
        anisotropy: aniso,
      });
      const pbrRough = loadCachedPbrTextureClone(roughUrl, {
        srgb: false,
        repeatX: 1,
        repeatY: 1,
        anisotropy: aniso,
      });
      this.ownedTextures.push(pbrNor, pbrRough);
      material.normalMap = pbrNor;
      material.normalScale.set(isFrost ? 0.95 : 1.15, isFrost ? 0.95 : 1.15);
      material.roughnessMap = pbrRough;
      material.bumpMap = null;
      if (hasAoMap) {
        const pbrAo = loadCachedPbrTextureClone(`${pbrBasePath}_ao_2k.jpg`, {
          srgb: false,
          repeatX: 1,
          repeatY: 1,
          anisotropy: aniso,
        });
        pbrAo.channel = 0;
        this.ownedTextures.push(pbrAo);
        material.aoMap = pbrAo;
        material.aoMapIntensity = 0.78;
      }
      if (isGas) {
        material.roughness = 0.76;
        material.metalness = 0.24;
      }

      void loadPbrTexturePromise(diffUrl).then((loaded) => {
        if (!loaded || !loaded.image || this.disposed) return;
        const tex = loaded.clone();
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.wrapS = THREE.RepeatWrapping;
        tex.wrapT = THREE.RepeatWrapping;
        tex.repeat.set(1, 1);
        tex.anisotropy = aniso;
        tex.needsUpdate = true;
        this.ownedTextures.push(tex);
        material.map = tex;
        material.needsUpdate = true;
      });
    }

    return { material, palette };
  }

  private buildShortcuts(planet: PlanetConfig, textures: ProceduralTextures): void {
    const isWetTrack =
      planet.timeOfDay === 'night' ||
      planet.id === 'ares_olympus_boss' ||
      planet.id === 'caldera_foundry' ||
      planet.id === 'olympus_domes_rev' ||
      (planet.timeOfDay === 'dusk' && planet.weather === 'fog');
    const scRoadMat = new THREE.MeshPhysicalMaterial({
      map: textures.trackRoad,
      bumpMap: textures.trackRoadBump,
      bumpScale: 0.02,
      roughnessMap: textures.trackRoadRoughness,
      clearcoatRoughnessMap: isWetTrack ? textures.trackRoadRoughness : undefined,
      color: isWetTrack ? 0x555860 : 0xcbd0d8,
      roughness: isWetTrack ? 0.65 : 0.78,
      metalness: isWetTrack ? 0.08 : 0.04,
      clearcoat: isWetTrack ? 0.22 : 0.0,
      clearcoatRoughness: isWetTrack ? 0.56 : 1.0,
      envMapIntensity: isWetTrack ? 0.35 : 0.25,
    });
    const scCurbMat = new THREE.MeshStandardMaterial({
      map: textures.curbStripe,
      color: planet.biomeTheme === 'kronos' ? 0x22d3ee : 0xb8c4d4,
      roughness: 0.42,
      metalness: 0.25,
    });
    const scRailMat = new THREE.MeshStandardMaterial({
      map: textures.barrierSide,
      roughness: 0.65,
      metalness: 0.84,
      envMapIntensity: 0.3,
      side: THREE.DoubleSide,
    });
    const portalMat = new THREE.MeshBasicMaterial({ color: 0x22d3ee });
    const portalFrameMat = new THREE.MeshStandardMaterial({
      map: textures.hazardStripe,
      roughness: 0.5,
      metalness: 0.45,
    });

    const isGasGiantTrack = planet.biomeTheme === 'kronos';
    const scVergeWidth = isGasGiantTrack ? 1.15 : 1.35;
    const scVergeDrop = isGasGiantTrack ? -0.14 : -0.14;
    const scBellyDepth = isGasGiantTrack ? 3.8 : 2.35;
    const scAniso = getOptimalPbrAnisotropy(4);
    const scRoadsideCfg = this.createRoadsideBiomeConfig(planet, textures, scAniso);
    const scIsIndustrialOrCity =
      planet.envBiome === 'city' || planet.envBiome === 'industrial';
    const scUnderBase =
      isGasGiantTrack || scIsIndustrialOrCity
        ? '/3d/textures/metal_grate_rusty'
        : '/3d/textures/rusty_metal_grid';
    const scUDiff = loadCachedPbrTextureClone(`${scUnderBase}_diff_2k.jpg`, {
      srgb: true,
      repeatX: 4,
      repeatY: 3,
      anisotropy: scAniso,
    });
    const scUNor = loadCachedPbrTextureClone(`${scUnderBase}_nor_gl_2k.jpg`, {
      srgb: false,
      repeatX: 4,
      repeatY: 3,
      anisotropy: scAniso,
    });
    const scUArm = loadCachedPbrTextureClone(`${scUnderBase}_arm_2k.jpg`, {
      srgb: false,
      repeatX: 4,
      repeatY: 3,
      anisotropy: scAniso,
    });
    scUArm.channel = 0;
    const scPDiff = loadCachedPbrTextureClone('/3d/textures/concrete_wall_008_diff_2k.jpg', {
      srgb: true,
      repeatX: 1,
      repeatY: 3,
      anisotropy: scAniso,
    });
    const scPNor = loadCachedPbrTextureClone('/3d/textures/concrete_wall_008_nor_gl_2k.jpg', {
      srgb: false,
      repeatX: 1,
      repeatY: 3,
      anisotropy: scAniso,
    });
    const scPRough = loadCachedPbrTextureClone('/3d/textures/concrete_wall_008_rough_2k.jpg', {
      srgb: false,
      repeatX: 1,
      repeatY: 3,
      anisotropy: scAniso,
    });
    const scPAo = loadCachedPbrTextureClone('/3d/textures/concrete_wall_008_ao_2k.jpg', {
      srgb: false,
      repeatX: 1,
      repeatY: 3,
      anisotropy: scAniso,
    });
    scPAo.channel = 0;
    this.ownedTextures.push(scUDiff, scUNor, scUArm, scPDiff, scPNor, scPRough, scPAo);

    const scUnderMat = new THREE.MeshStandardMaterial({
      color: isGasGiantTrack ? 0x627084 : scIsIndustrialOrCity ? 0x867468 : 0x6e7580,
      map: scUDiff,
      normalMap: scUNor,
      normalScale: new THREE.Vector2(1.05, 1.05),
      aoMap: scUArm,
      aoMapIntensity: 0.78,
      roughnessMap: scUArm,
      metalnessMap: scUArm,
      roughness: isGasGiantTrack ? 0.82 : 0.94,
      metalness: isGasGiantTrack ? 0.95 : 0.85,
      envMapIntensity: isGasGiantTrack ? 0.65 : 0.45,
      side: THREE.DoubleSide,
    });
    const scPierMat = new THREE.MeshStandardMaterial({
      color:
        planet.biomeTheme === 'luna'
          ? 0x808996
          : planet.biomeTheme === 'mars'
          ? 0x94796e
          : 0x8e96a0,
      map: scPDiff,
      normalMap: scPNor,
      normalScale: new THREE.Vector2(1.0, 1.0),
      roughnessMap: scPRough,
      aoMap: scPAo,
      aoMapIntensity: 0.78,
      roughness: 0.92,
      metalness: 0.08,
    });
    this.sharedDisposableMats.push(scUnderMat, scPierMat);

    // Spatial lookup helper over main road loop so shortcut soil NEVER pokes through or covers a road underneath/beside it
    const mainN = this.samples.length;
    const mainStride = Math.max(1, Math.floor(mainN / 180));
    const isPointOnOrAboveMainRoad = (px: number, py: number, pz: number, extraPad: number): boolean => {
      for (let j = 0; j < mainN; j += mainStride) {
        const rs = this.samples[j];
        // Only reject if the main road sits below or near the same height as this embankment point
        if (rs.y > py + 2.2) continue;
        const minD = rs.halfWidth + extraPad;
        const dx = px - rs.x;
        const dz = pz - rs.z;
        if (dx * dx + dz * dz < minD * minD) return true;
      }
      return false;
    };
    const isOverMainRoad = (px: number, py: number, pz: number, extraPad: number): boolean => {
      for (let j = 0; j < mainN; j += mainStride) {
        const rs = this.samples[j];
        if (rs.y > py - 1.0) continue;
        const minD = rs.halfWidth + extraPad;
        const dx = px - rs.x;
        const dz = pz - rs.z;
        if (dx * dx + dz * dz < minD * minD) return true;
      }
      return false;
    };

    const scPierGeo = new THREE.BoxGeometry(1, 1, 2.4);
    let addedPierGeo = false;

    for (let bIdx = 0; bIdx < this.shortcuts.length; bIdx++) {
      const sc = this.shortcuts[bIdx];
      const scN = sc.samples.length;
      const isMajorCollapse = MAJOR_COLLAPSE_IDS.has(sc.id);
      const scGroup = new THREE.Group();
      scGroup.visible = !isMajorCollapse || sc.unlocked !== false;
      this.shortcutMeshGroups.set(sc.id, scGroup);
      this.group.add(scGroup);
      const roadVerts: number[] = [];
      const roadUvs: number[] = [];
      const roadIdx: number[] = [];
      const curbVerts: number[] = [];
      const curbUvs: number[] = [];
      const curbIdx: number[] = [];
      const railVerts: number[] = [];
      const railUvs: number[] = [];
      const railIdx: number[] = [];
      const skirtVerts: number[] = [];
      const skirtUvs: number[] = [];
      const skirtColors: number[] = [];
      const skirtIdx: number[] = [];
      const underVerts: number[] = [];
      const underUvs: number[] = [];
      const underIdx: number[] = [];
      const scPierList: Array<{ x: number; y: number; z: number; yaw: number; h: number; w: number }> = [];
      let scDistAccum = 0;

      const hw = sc.halfWidth;
      const curbW = 0.85;
      for (let i = 0; i < scN; i++) {
        const s = sc.samples[i];
        const bankSin = Math.sin(s.bankAngle);
        const by = bankSin * hw;
        const oby = bankSin * (hw + curbW);
        const lx = s.x - s.nx * hw;
        const ly = s.y - by + 0.03;
        const lz = s.z - s.nz * hw;
        const rx = s.x + s.nx * hw;
        const ry = s.y + by + 0.03;
        const rz = s.z + s.nz * hw;
        roadVerts.push(lx, ly, lz, rx, ry, rz);
        roadUvs.push(0, (i / scN) * 8, 1, (i / scN) * 8);

        const clx = s.x - s.nx * (hw + curbW);
        const cly = s.y - oby + 0.24;
        const clz = s.z - s.nz * (hw + curbW);
        const crx = s.x + s.nx * (hw + curbW);
        const cry = s.y + oby + 0.24;
        const crz = s.z + s.nz * (hw + curbW);
        curbVerts.push(clx, cly, clz, lx, ly + 0.02, lz, rx, ry + 0.02, rz, crx, cry, crz);
        curbUvs.push(0, i / 4, 1, i / 4, 1, i / 4, 0, i / 4);

        railVerts.push(clx, cly + 0.25, clz, clx, cly + 1.15, clz, crx, cry + 0.25, crz, crx, cry + 1.15, crz);
        railUvs.push(i / 4, 0, i / 4, 1, i / 4, 0, i / 4, 1);

        // AAA 5-point organic roadside cross-section matching main road seamlessly (overlap-guarded over main road)
        const vLen = i > 0
          ? Math.hypot(s.x - sc.samples[i - 1].x, s.z - sc.samples[i - 1].z)
          : 0;
        scDistAccum += vLen;
        const uvAlong = scDistAccum / 12.0;
        const mouthFade = Math.min(1, i / 6, (scN - 1 - i) / 6);

        const emitScSide = (sideSign: -1 | 1, ax: number, ay: number, az: number): void => {
          const ox = s.nx * sideSign;
          const oz = s.nz * sideSign;
          const r = this.sampleRoadsideRelief(ax + ox * 3.0, az + oz * 3.0);
          const pal = scRoadsideCfg.palette;

          let p0x = ax, p0y = ay - 0.04, p0z = az;
          let p1x: number, p1y: number, p1z: number;
          let p2x: number, p2y: number, p2z: number;
          let p3x: number, p3y: number, p3z: number;
          let p4x: number, p4y: number, p4z: number;
          let u0 = 0.0, u1 = 0.15, u2 = 0.30, u3 = 0.68, u4 = 1.18;

          if (isGasGiantTrack) {
            const effV = scVergeWidth * (0.4 + 0.6 * mouthFade);
            p1x = ax + ox * effV;
            p1y = ay + scVergeDrop;
            p1z = az + oz * effV;
            p2x = ax + ox * (effV + 0.14);
            p2y = ay - 0.52;
            p2z = az + oz * (effV + 0.14);
            p3x = ax + ox * (effV - 0.58);
            p3y = ay - 2.15;
            p3z = az + oz * (effV - 0.58);
            p4x = ax + ox * (effV - 1.05);
            p4y = ay - scBellyDepth;
            p4z = az + oz * (effV - 1.05);
            u1 = 0.18; u2 = 0.32; u3 = 0.68; u4 = 1.0;
          } else {
            const hitsMain = isPointOnOrAboveMainRoad(ax + ox * 8.5, ay, az + oz * 8.5, 3.2);
            const effVerge = (scVergeWidth + r.vergeWobble) * (0.38 + 0.62 * mouthFade);
            p1x = ax + ox * effVerge;
            p1y = ay + scVergeDrop + r.vergeTilt * mouthFade;
            p1z = az + oz * effVerge;

            if (hitsMain) {
              // Clean vertical retaining bridge fascia (zero soil spilling onto main road below!)
              p2x = p1x + ox * 0.18;
              p2y = p1y - 0.48;
              p2z = p1z + oz * 0.18;
              p3x = p1x - ox * 0.15;
              p3y = p1y - 1.45;
              p3z = p1z - oz * 0.15;
              p4x = p1x - ox * 0.35;
              p4y = p1y - scBellyDepth;
              p4z = p1z - oz * 0.35;
              u2 = 0.28; u3 = 0.48; u4 = 0.68;
            } else {
              const bermOut = effVerge + (1.05 + r.bermOut) * (0.35 + 0.65 * mouthFade);
              p2x = ax + ox * bermOut;
              p2y = p1y + r.bermLift * mouthFade;
              p2z = az + oz * bermOut;

              const drop = THREE.MathUtils.clamp(
                ay - this.getTerrainHeightAt(p2x + ox * 12.0, p2z + oz * 12.0) + 9.0,
                14.0,
                38.0,
              );
              const flare = THREE.MathUtils.clamp(drop * r.toeFlare, 9.5, 25.0);
              const midFrac = 0.44 + r.shelfFrac;
              const midOut = bermOut + flare * (midFrac * 0.86) + r.shelfBulge;
              p3x = ax + ox * midOut;
              p3y = p2y - drop * midFrac + r.shelfDrop;
              p3z = az + oz * midOut;

              const toeOut = Math.max(midOut + 2.6, bermOut + flare);
              p4x = ax + ox * toeOut;
              p4y = p2y - drop;
              p4z = az + oz * toeOut;

              u2 = 0.30;
              u3 = 0.30 + Math.min(0.9, drop * 0.025);
              u4 = 0.30 + Math.min(1.8, drop * 0.052);
            }
          }

          skirtVerts.push(
            p0x, p0y, p0z,
            p1x, p1y, p1z,
            p2x, p2y, p2z,
            p3x, p3y, p3z,
            p4x, p4y, p4z,
          );
          skirtUvs.push(
            u0, uvAlong,
            u1, uvAlong,
            u2, uvAlong,
            u3, uvAlong,
            u4, uvAlong,
          );

          const strata = isGasGiantTrack ? 1.0 : r.strataShade;
          const ptsY = [p0y, p1y, p2y, p3y, p4y];
          for (let k = 0; k < 5; k++) {
            const baseC = pal[k];
            const band = isGasGiantTrack ? 1.0 : 0.92 + 0.14 * Math.sin(ptsY[k] * 0.55 + r.bandPhase);
            const m = k === 0 ? 1.0 : strata * band;
            skirtColors.push(
              Math.min(1, baseC.r * m),
              Math.min(1, baseC.g * m),
              Math.min(1, baseC.b * m),
            );
          }
        };

        emitScSide(-1, clx, cly, clz);
        emitScSide(1, crx, cry, crz);

        // Solid underside belly plate (seals shortcut roadbed from below)
        const ulx = clx + s.nx * (isGasGiantTrack ? 1.05 : 0.35);
        const uly = cly - scBellyDepth;
        const ulz = clz + s.nz * (isGasGiantTrack ? 1.05 : 0.35);
        const urx = crx - s.nx * (isGasGiantTrack ? 1.05 : 0.35);
        const ury = cry - scBellyDepth;
        const urz = crz - s.nz * (isGasGiantTrack ? 1.05 : 0.35);
        underVerts.push(ulx, uly, ulz, urx, ury, urz);
        underUvs.push(0, uvAlong, 1, uvAlong);

        // Queue concrete viaduct piers on elevated solid-planet shortcut stretches clear of main road
        if (!isGasGiantTrack && i >= 6 && i <= scN - 7 && i % 12 === 0) {
          const groundH = this.getTerrainHeightAt(s.x, s.z);
          const clearance = s.y - scBellyDepth - groundH;
          if (clearance > 6.5 && clearance < 62 && !isOverMainRoad(s.x, s.y, s.z, 5.5)) {
            scPierList.push({
              x: s.x,
              y: groundH + (s.y - scBellyDepth - groundH) * 0.5 - 2.0,
              z: s.z,
              yaw: Math.atan2(s.tx, s.tz),
              h: clearance + 4.5,
              w: Math.max(7.2, hw * 1.45),
            });
          }
        }

        if (i < scN - 1) {
          const b = i * 2;
          const sb = i * 10;
          roadIdx.push(b, b + 1, b + 2, b + 1, b + 3, b + 2);
          underIdx.push(b, b + 2, b + 1, b + 1, b + 2, b + 3);
          // Skip inner mouth curbs/rails so driving surface merges cleanly; keep outer soil skirt continuous!
          if (i >= 4 && i <= scN - 6) {
            const cb = i * 4;
            curbIdx.push(cb, cb + 1, cb + 4, cb + 1, cb + 5, cb + 4);
            curbIdx.push(cb + 2, cb + 3, cb + 6, cb + 3, cb + 7, cb + 6);
            railIdx.push(cb, cb + 4, cb + 1, cb + 1, cb + 4, cb + 5);
            railIdx.push(cb + 2, cb + 3, cb + 6, cb + 3, cb + 7, cb + 6);
          }

          // Emit shortcut skirt sides only where they won't poke directly through the main road deck at junction mouth
          const sMid = sc.samples[i];
          const emitLeftSkirt =
            isGasGiantTrack ||
            (i >= 3 && i <= scN - 5) ||
            !isPointOnOrAboveMainRoad(sMid.x - sMid.nx * (hw + 2.0), sMid.y, sMid.z - sMid.nz * (hw + 2.0), 1.5);
          const emitRightSkirt =
            isGasGiantTrack ||
            (i >= 3 && i <= scN - 5) ||
            !isPointOnOrAboveMainRoad(sMid.x + sMid.nx * (hw + 2.0), sMid.y, sMid.z + sMid.nz * (hw + 2.0), 1.5);

          if (emitLeftSkirt) {
            for (let k = 0; k < 4; k++) {
              const a = sb + k;
              skirtIdx.push(a, a + 1, a + 10, a + 1, a + 11, a + 10);
            }
          }
          if (emitRightSkirt) {
            for (let k = 0; k < 4; k++) {
              const a = sb + 5 + k;
              skirtIdx.push(a, a + 10, a + 1, a + 1, a + 10, a + 11);
            }
          }
        }
      }

      const rGeo = new THREE.BufferGeometry();
      rGeo.setAttribute('position', new THREE.Float32BufferAttribute(roadVerts, 3));
      rGeo.setAttribute('uv', new THREE.Float32BufferAttribute(roadUvs, 2));
      rGeo.setIndex(roadIdx);
      rGeo.computeVertexNormals();
      const rMesh = new THREE.Mesh(rGeo, scRoadMat);
      rMesh.receiveShadow = true;

      const cGeo = new THREE.BufferGeometry();
      cGeo.setAttribute('position', new THREE.Float32BufferAttribute(curbVerts, 3));
      cGeo.setAttribute('uv', new THREE.Float32BufferAttribute(curbUvs, 2));
      cGeo.setIndex(curbIdx);
      cGeo.computeVertexNormals();
      const cMesh = new THREE.Mesh(cGeo, scCurbMat);

      const gGeo = new THREE.BufferGeometry();
      gGeo.setAttribute('position', new THREE.Float32BufferAttribute(railVerts, 3));
      gGeo.setAttribute('uv', new THREE.Float32BufferAttribute(railUvs, 2));
      gGeo.setIndex(railIdx);
      gGeo.computeVertexNormals();
      const gMesh = new THREE.Mesh(gGeo, scRailMat);
      scGroup.add(rMesh, cMesh, gMesh);

      if (skirtIdx.length > 0) {
        const sGeo = new THREE.BufferGeometry();
        sGeo.setAttribute('position', new THREE.Float32BufferAttribute(skirtVerts, 3));
        sGeo.setAttribute('uv', new THREE.Float32BufferAttribute(skirtUvs, 2));
        sGeo.setAttribute('color', new THREE.Float32BufferAttribute(skirtColors, 3));
        sGeo.setIndex(skirtIdx);
        sGeo.computeVertexNormals();
        const sMesh = new THREE.Mesh(sGeo, scRoadsideCfg.material);
        sMesh.receiveShadow = true;
        sMesh.matrixAutoUpdate = false;
        sMesh.updateMatrix();
        this.sharedDisposableGeos.push(sGeo);
        scGroup.add(sMesh);
      }

      if (underIdx.length > 0) {
        const uGeo = new THREE.BufferGeometry();
        uGeo.setAttribute('position', new THREE.Float32BufferAttribute(underVerts, 3));
        uGeo.setAttribute('uv', new THREE.Float32BufferAttribute(underUvs, 2));
        uGeo.setIndex(underIdx);
        uGeo.computeVertexNormals();
        const uMesh = new THREE.Mesh(uGeo, scUnderMat);
        uMesh.matrixAutoUpdate = false;
        uMesh.updateMatrix();
        this.sharedDisposableGeos.push(uGeo);
        scGroup.add(uMesh);
      }

      if (scPierList.length > 0) {
        if (!addedPierGeo) {
          this.sharedDisposableGeos.push(scPierGeo);
          addedPierGeo = true;
        }
        const scPiersInst = new THREE.InstancedMesh(scPierGeo, scPierMat, scPierList.length);
        const pDummy = new THREE.Object3D();
        for (let pi = 0; pi < scPierList.length; pi++) {
          const pt = scPierList[pi];
          pDummy.position.set(pt.x, pt.y, pt.z);
          pDummy.rotation.set(0, pt.yaw, 0);
          pDummy.scale.set(pt.w, pt.h, 1);
          pDummy.updateMatrix();
          scPiersInst.setMatrixAt(pi, pDummy.matrix);
        }
        scPiersInst.instanceMatrix.needsUpdate = true;
        scPiersInst.computeBoundingSphere();
        scPiersInst.receiveShadow = true;
        scGroup.add(scPiersInst);
      }

      // Glowing Cyan Shortcut Entry Arch near entry mouth for static shortcuts (Route Changers own their portals)
      if (!sc.isRouteChanger) {
        const sGate = sc.samples[6];
        const gate = new THREE.Group();
        const gateYaw = Math.atan2(sGate.tx, sGate.tz);
        gate.position.set(sGate.x, sGate.y, sGate.z);
        gate.rotation.y = gateYaw;
        [-hw - 0.5, hw + 0.5].forEach((gx) => {
          const leg = new THREE.Mesh(new THREE.BoxGeometry(0.75, 6.2, 0.75), portalFrameMat);
          leg.position.set(gx, 3.1, 0);
          const strip = new THREE.Mesh(new THREE.BoxGeometry(0.28, 5.4, 0.85), portalMat);
          strip.position.set(gx, 3.1, 0);
          gate.add(leg, strip);
        });
        const beam = new THREE.Mesh(new THREE.BoxGeometry((hw + 1.2) * 2, 0.85, 0.85), portalFrameMat);
        beam.position.set(0, 6.2, 0);
        const glowBar = new THREE.Mesh(new THREE.BoxGeometry(hw * 1.8, 0.34, 0.95), portalMat);
        glowBar.position.set(0, 6.2, 0);
        gate.add(beam, glowBar);
        scGroup.add(gate);
        this.registerOccluder(gate, sGate.x, sGate.y, sGate.y + 6.8, sGate.z, hw + 2.5);
      }

      // Shortcut reward pad + pickup + barrel inside the branch
      const sBoost = sc.samples[Math.floor(scN * 0.45)];
      const boostMesh = this.buildBoostChevronAssembly(0.92, 0.92);
      boostMesh.rotation.order = 'YXZ';
      boostMesh.rotation.set(
        -Math.asin(THREE.MathUtils.clamp(sBoost.ty, -0.5, 0.5)),
        Math.atan2(sBoost.tx, sBoost.tz),
        -sBoost.bankAngle,
      );
      boostMesh.position.set(sBoost.x, sBoost.y + 0.085, sBoost.z);
      scGroup.add(boostMesh);
      this.boostPads.push({
        t: sBoost.t,
        x: sBoost.x,
        y: sBoost.y,
        z: sBoost.z,
        tx: sBoost.tx,
        tz: sBoost.tz,
        mesh: boostMesh,
      });

      const sPick = sc.samples[Math.floor(scN * 0.65)];
      const pKind: TrackPickup['kind'] = bIdx === 0 ? 'nitro' : 'cash';
      const pMesh = buildPickupMesh(pKind);
      pMesh.position.set(sPick.x, sPick.y + 0.05, sPick.z);
      scGroup.add(pMesh);
      this.pickups.push({
        kind: pKind,
        x: sPick.x,
        y: sPick.y,
        z: sPick.z,
        mesh: pMesh,
        respawnTimer: 0,
      });

      const sBar = sc.samples[Math.floor(scN * 0.28)];
      const barLat = sc.side * 2.4;
      const bx = sBar.x + sBar.nx * barLat;
      const bz = sBar.z + sBar.nz * barLat;
      const bMesh = buildExplosiveBarrelCluster();
      bMesh.position.set(bx, sBar.y + 0.05, bz);
      bMesh.rotation.y = Math.atan2(sBar.tx, sBar.tz);
      scGroup.add(bMesh);
      this.destructibles.push({ x: bx, y: sBar.y, z: bz, mesh: bMesh, respawnTimer: 0 });
    }
    if (!addedPierGeo) {
      scPierGeo.dispose();
    }
  }

  private buildViaductPiers(planet: PlanetConfig, textures: ProceduralTextures): void {
    const vAniso = getOptimalPbrAnisotropy(4);
    const vIsKronos = planet.biomeTheme === 'kronos';
    const vBase = vIsKronos ? '/3d/textures/concrete_slab_wall_02' : '/3d/textures/concrete_wall_008';
    const vDiff = loadCachedPbrTextureClone(`${vBase}_diff_2k.jpg`, {
      srgb: true,
      repeatX: 1,
      repeatY: 4,
      anisotropy: vAniso,
    });
    const vNor = loadCachedPbrTextureClone(`${vBase}_nor_gl_2k.jpg`, {
      srgb: false,
      repeatX: 1,
      repeatY: 4,
      anisotropy: vAniso,
    });
    const vRough = loadCachedPbrTextureClone(`${vBase}_rough_2k.jpg`, {
      srgb: false,
      repeatX: 1,
      repeatY: 4,
      anisotropy: vAniso,
    });
    const vAo = loadCachedPbrTextureClone(`${vBase}_ao_2k.jpg`, {
      srgb: false,
      repeatX: 1,
      repeatY: 4,
      anisotropy: vAniso,
    });
    vAo.channel = 0;
    this.ownedTextures.push(vDiff, vNor, vRough, vAo);

    const pierMat = new THREE.MeshStandardMaterial({
      color: vIsKronos
        ? 0x627086
        : planet.id === 'drakonis' || planet.id === 'cryo_spire'
        ? 0x7c8ea6
        : planet.biomeTheme === 'mars'
        ? 0x8d7268
        : 0x858d96,
      map: vDiff,
      normalMap: vNor,
      normalScale: new THREE.Vector2(1.05, 1.05),
      roughnessMap: vRough,
      aoMap: vAo,
      aoMapIntensity: 0.8,
      roughness: vIsKronos ? 0.72 : 0.9,
      metalness: vIsKronos ? 0.28 : 0.1,
    });
    const capMat = new THREE.MeshStandardMaterial({
      color: 0x3b4454,
      map: textures.hazardStripe,
      roughness: 0.65,
      metalness: 0.45,
    });
    this.sharedDisposableMats.push(pierMat, capMat);

    const pierGeo = new THREE.BoxGeometry(2.6, 1, 2.6);
    const capGeo = new THREE.BoxGeometry(1, 1.0, 2.9);

    for (let i = 0; i < this.samples.length; i += 28) {
      const s = this.samples[i];
      if (s.y < 11) continue;
      const { isCollapsingCutout, gapKind } = this.getStepGapInfo(s.t);
      if (isCollapsingCutout || gapKind === 'full') continue;

      const yaw = Math.atan2(s.tx, s.tz);

      const cap = new THREE.Mesh(capGeo, capMat);
      cap.scale.x = s.halfWidth * 1.9;
      cap.position.set(s.x, s.y - 1.35, s.z);
      cap.rotation.order = 'YXZ';
      cap.rotation.y = yaw;
      cap.rotation.z = -s.bankAngle;
      this.group.add(cap);

      const colOffset = s.halfWidth * 0.65;
      [-colOffset, colOffset].forEach((lat) => {
        const topY = s.y + Math.sin(s.bankAngle) * lat - 1.3;
        const baseFloorY = planet.biomeTheme === 'kronos' ? -62 : -14;
        const pierHeight = Math.max(4, topY - baseFloorY);
        const col = new THREE.Mesh(pierGeo, pierMat);
        col.scale.y = pierHeight;
        col.position.set(s.x + s.nx * lat, topY - pierHeight * 0.5, s.z + s.nz * lat);
        col.rotation.y = yaw;
        col.castShadow = true;
        this.group.add(col);
        if (planet.biomeTheme === 'kronos' && i % 56 === 0) {
          const halo = new THREE.Mesh(
            new THREE.TorusGeometry(2.6, 0.28, 6, 12),
            new THREE.MeshBasicMaterial({ color: planet.accentHex }),
          );
          halo.rotation.x = Math.PI / 2;
          halo.position.set(s.x + s.nx * lat, topY - 4.5, s.z + s.nz * lat);
          this.group.add(halo);
        }
      });
    }
  }

  private buildCornerChevronsAndShoulders(planet: PlanetConfig, textures: ProceduralTextures): void {
    const n = this.samples.length;
    const isCornerAt = (idx: number) => Math.abs(this.samples[(idx + n) % n].bankAngle) >= 0.085;
    const getBendRightDot = (idx: number) => {
      const s0 = this.samples[(idx + n) % n];
      const s1 = this.samples[(idx + 6 + n) % n];
      return (s1.tx - s0.tx) * s0.nx + (s1.tz - s0.tz) * s0.nz;
    };

    // 1. Real-world curve alignment chevron boards (>>> / <<< always pointing INTO the turn)
    let lastApproachIdx = -60;
    for (let i = 0; i < n; i += 14) {
      const s = this.samples[i];
      if (this.getStepGapInfo(s.t).gapKind === 'full') continue;

      if (Math.abs(s.bankAngle) >= 0.085) {
        const outerSide = (s.bankAngle > 0 ? 1 : -1) as -1 | 1;
        if (this.hasAnyShortcutMouth(s.t, outerSide)) continue;
        const turnRight = getBendRightDot(i) >= 0;
        const edgeDist = s.halfWidth + 2.3;
        const sx = s.x + s.nx * edgeDist * outerSide;
        const sy = s.y + Math.sin(s.bankAngle) * edgeDist * outerSide;
        const sz = s.z + s.nz * edgeDist * outerSide;

        const board = buildCurveChevronSignAAA(turnRight);
        board.position.set(sx, sy, sz);
        board.lookAt(s.x - s.tx * 12, sy, s.z - s.tz * 12);
        this.group.add(board);
        this.foundations?.registerProp(board, {
          tier: 'pole',
          fixedTopYOffset: 0,
          roadAnchor: {
            x: s.x,
            y: s.y + Math.sin(s.bankAngle) * s.halfWidth * outerSide,
            z: s.z,
            outX: s.nx * outerSide,
            outZ: s.nz * outerSide,
            halfWidth: s.halfWidth,
          },
          label: 'curve_chevron',
        });

        if (i % 28 === 0) {
          const stack = buildTireBarrierStackAAA(planet.accentHex);
          const tireOffset = s.halfWidth + 2.28;
          stack.position.set(
            s.x + s.nx * tireOffset * outerSide + s.tx * 1.45,
            sy + 0.02,
            s.z + s.nz * tireOffset * outerSide + s.tz * 1.45,
          );
          stack.rotation.order = 'YXZ';
          stack.rotation.y = Math.atan2(s.tx, s.tz) + (i % 3) * 0.4;
          stack.rotation.z = -s.bankAngle;
          this.group.add(stack);
        }

        // Entering a curve from a straight -> add MUTCD curve warning + FIA 150/100/50 braking markers
        if (!isCornerAt(i - 14) && i - lastApproachIdx >= 52) {
          lastApproachIdx = i;
          const warnIdx = (i - 22 + n) % n;
          const ws = this.samples[warnIdx];
          if (
            this.getStepGapInfo(ws.t).gapKind !== 'full' &&
            !this.hasAnyShortcutMouth(ws.t, outerSide)
          ) {
            const wDist = ws.halfWidth + 2.45;
            const wy = ws.y + Math.sin(ws.bankAngle) * wDist * outerSide;
            const warnSign = buildRoadsideWarningSignAAA(turnRight ? 'curve_right' : 'curve_left');
            warnSign.position.set(
              ws.x + ws.nx * wDist * outerSide,
              wy,
              ws.z + ws.nz * wDist * outerSide,
            );
            warnSign.lookAt(ws.x - ws.tx * 14, wy, ws.z - ws.tz * 14);
            this.group.add(warnSign);
            this.foundations?.registerProp(warnSign, {
              tier: 'pole',
              fixedTopYOffset: 0,
              roadAnchor: {
                x: ws.x,
                y: ws.y + Math.sin(ws.bankAngle) * ws.halfWidth * outerSide,
                z: ws.z,
                outX: ws.nx * outerSide,
                outZ: ws.nz * outerSide,
                halfWidth: ws.halfWidth,
              },
              label: 'warning_sign',
            });
          }

          // FIA / Le Mans braking countdown boards (150m / 100m / 50m) on outer shoulder
          const brakeDefs: Array<{ offset: number; dist: 150 | 100 | 50 }> = [
            { offset: 26, dist: 150 },
            { offset: 17, dist: 100 },
            { offset: 8, dist: 50 },
          ];
          for (const bd of brakeDefs) {
            const bIdx = (i - bd.offset + n) % n;
            const bs = this.samples[bIdx];
            if (
              this.getStepGapInfo(bs.t).gapKind === 'full' ||
              this.hasAnyShortcutMouth(bs.t, outerSide)
            ) {
              continue;
            }
            const bDist = bs.halfWidth + 2.15;
            const by = bs.y + Math.sin(bs.bankAngle) * bDist * outerSide;
            const brakeBoard = buildBrakingMarkerSignAAA(bd.dist);
            brakeBoard.position.set(
              bs.x + bs.nx * bDist * outerSide,
              by,
              bs.z + bs.nz * bDist * outerSide,
            );
            brakeBoard.lookAt(bs.x - bs.tx * 12, by, bs.z - bs.tz * 12);
            this.group.add(brakeBoard);
            this.foundations?.registerProp(brakeBoard, {
              tier: 'pole',
              fixedTopYOffset: 0,
              roadAnchor: {
                x: bs.x,
                y: bs.y + Math.sin(bs.bankAngle) * bs.halfWidth * outerSide,
                z: bs.z,
                outX: bs.nx * outerSide,
                outZ: bs.nz * outerSide,
                halfWidth: bs.halfWidth,
              },
              label: 'braking_sign',
            });
          }
        }
      }
    }

    // 2. Instanced Highway Edge Delineator Reflector Posts (crisp night speed cues, 3 draw calls total)
    const delin = getDelineatorResources();
    const delinStep = 14;
    const maxDelin = Math.ceil(n / delinStep) * 2;
    const postInst = new THREE.InstancedMesh(delin.postGeo, delin.postMat, maxDelin);
    const whiteReflInst = new THREE.InstancedMesh(delin.reflGeo, delin.reflWhiteMat, maxDelin);
    const amberReflInst = new THREE.InstancedMesh(delin.reflGeo, delin.reflAmberMat, maxDelin);
    postInst.userData.sharedGeometry = true;
    postInst.userData.sharedMaterial = true;
    whiteReflInst.userData.sharedGeometry = true;
    whiteReflInst.userData.sharedMaterial = true;
    amberReflInst.userData.sharedGeometry = true;
    amberReflInst.userData.sharedMaterial = true;

    const dDummy = new THREE.Object3D();
    let pCount = 0;
    let wCount = 0;
    let aCount = 0;
    for (let i = 4; i < n; i += delinStep) {
      const s = this.samples[i];
      if (this.getStepGapInfo(s.t).gapKind === 'full') continue;
      if (Math.abs(s.bankAngle) >= 0.085) continue; // curves already have chevron alignment boards
      const yaw = Math.atan2(s.tx, s.tz);
      ([-1, 1] as const).forEach((side) => {
        if (this.hasAnyShortcutMouth(s.t, side)) return;
        const dist = s.halfWidth + 1.88;
        const px = s.x + s.nx * dist * side;
        const py = s.y + Math.sin(s.bankAngle) * dist * side;
        const pz = s.z + s.nz * dist * side;

        dDummy.position.set(px, py + 0.56, pz);
        dDummy.rotation.set(0, yaw, -s.bankAngle);
        dDummy.scale.set(1, 1, 1);
        dDummy.updateMatrix();
        if (pCount < maxDelin) postInst.setMatrixAt(pCount++, dDummy.matrix);

        dDummy.position.set(px - s.tx * 0.012, py + 0.88, pz - s.tz * 0.012);
        dDummy.updateMatrix();
        if (side > 0) {
          if (wCount < maxDelin) whiteReflInst.setMatrixAt(wCount++, dDummy.matrix);
        } else {
          if (aCount < maxDelin) amberReflInst.setMatrixAt(aCount++, dDummy.matrix);
        }
      });
    }
    postInst.count = pCount;
    postInst.instanceMatrix.needsUpdate = true;
    postInst.computeBoundingSphere();
    whiteReflInst.count = wCount;
    whiteReflInst.instanceMatrix.needsUpdate = true;
    whiteReflInst.computeBoundingSphere();
    amberReflInst.count = aCount;
    amberReflInst.instanceMatrix.needsUpdate = true;
    amberReflInst.computeBoundingSphere();
    this.group.add(postInst, whiteReflInst, amberReflInst);

    // Shoulder Micro-Props (fuel barrel pallets, Jersey barriers, hazard signs, wrecked car hulls)
    const propKinds: Array<'barrels' | 'jersey' | 'sign' | 'wreck'> = ['barrels', 'jersey', 'sign', 'wreck'];
    for (let i = 20; i < this.samples.length; i += 32) {
      const s = this.samples[i];
      if (s.y > 14 || this.isTInAbyssZone(s.t)) continue;
      const side = ((i / 32) % 2 === 0 ? 1 : -1) as -1 | 1;
      if (this.hasAnyShortcutMouth(s.t, side)) continue;
      const dist = s.halfWidth + 4.2 + (i % 3) * 0.6;
      const px = s.x + s.nx * dist * side;
      const pz = s.z + s.nz * dist * side;
      const surf = this.projectDrivingSurface(px, pz);
      if (surf.onShortcut && surf.distSq < 121) continue;
      const proj = this.projectPointCoarse(px, pz);
      const py = this.getTerrainFloorAt(px, pz, proj);
      const kind = propKinds[(i / 32) % propKinds.length];
      const prop = buildShoulderProp(kind, planet.accentHex, textures);
      prop.position.set(px, py - 0.1, pz);
      prop.rotation.y = Math.atan2(s.tx, s.tz) + (kind === 'jersey' ? Math.PI * 0.5 : (i % 5) * 0.4);
      this.group.add(prop);
    }
  }

  private buildStartGantry(planet: PlanetConfig, textures: ProceduralTextures): void {
    const s = this.samples[0];
    const startHW = s.halfWidth;
    const gantry = new THREE.Group();
    gantry.position.set(s.x, s.y, s.z);
    gantry.rotation.y = Math.atan2(s.tx, s.tz);

    const strip = new THREE.Mesh(
      new THREE.PlaneGeometry(startHW * 1.9, 4.6),
      new THREE.MeshStandardMaterial({
        map: textures.checkeredFinish,
        roughness: 0.6,
        polygonOffset: true,
        polygonOffsetFactor: -1,
      }),
    );
    strip.rotation.x = -Math.PI / 2;
    strip.position.y = 0.08;
    gantry.add(strip);

    const arch = buildOverheadTrussArch(startHW * 2, planet.accentHex, planet.id, textures, true);
    gantry.add(arch);
    this.group.add(gantry);
    this.registerOccluder(arch, s.x, s.y, s.y + 12.6, s.z, startHW + 3.2);
    if (this.foundations) {
      for (const legSide of [-1, 1] as const) {
        this.foundations.registerArchLeg(gantry, legSide * (startHW + 1.4), 0, 2.2, 2.8, {
          x: s.x,
          y: s.y,
          z: s.z,
          outX: s.nx * legSide,
          outZ: s.nz * legSide,
          halfWidth: startHW,
        });
      }
    }

    // Spectator Grandstands flanking the Start/Finish straight
    const isNightTrack = (planet.timeOfDay ?? 'day') === 'night';
    [0.97, 0.03].forEach((gt, idx) => {
      const gs = this.getSampleAtT(gt);
      const side = idx === 0 ? -1 : 1;
      const stand = buildSpectatorGrandstand(planet.accentHex, textures, isNightTrack);
      const dist = gs.halfWidth + 11.2;
      const sx = gs.x + gs.nx * dist * side;
      const sy = gs.y - 0.3;
      const sz = gs.z + gs.nz * dist * side;
      stand.position.set(sx, sy, sz);
      stand.lookAt(gs.x, sy, gs.z);
      this.group.add(stand);
      this.registerOccluder(stand, sx, sy, sy + 13.5, sz, 11.5);
      this.foundations?.registerProp(stand, {
        tier: 'auto',
        alwaysBuildPad: true,
        roadAnchor: {
          x: gs.x,
          y: gs.y + Math.sin(gs.bankAngle) * gs.halfWidth * side,
          z: gs.z,
          outX: gs.nx * side,
          outZ: gs.nz * side,
          halfWidth: gs.halfWidth,
        },
        label: 'grandstand',
      });
    });
  }

  private buildFeatures(planet: PlanetConfig, textures: ProceduralTextures): void {
    const layout = getFeatureLayout(planet.id);

    // 1. Sleek Brushed Carbon-Steel Launch Ramps with Tapered Curbs, Hydraulics & Sequential LED Launch Chevrons
    const chevronAssets = this.ensureRoadElementAssets();
    const rampMat = new THREE.MeshStandardMaterial({
      color: 0x1e2634,
      map: textures.metalPanel,
      bumpMap: textures.metalBump,
      bumpScale: 0.035,
      roughness: 0.34,
      metalness: 0.78,
      envMapIntensity: 1.35,
    });
    const darkSteelMat = new THREE.MeshStandardMaterial({
      color: 0x0e141f,
      roughness: 0.38,
      metalness: 0.86,
      envMapIntensity: 1.3,
    });
    const chromeMat = new THREE.MeshStandardMaterial({
      color: 0xdbe4ee,
      roughness: 0.16,
      metalness: 0.94,
      envMapIntensity: 1.4,
    });
    const rampLipLedMat = new THREE.MeshStandardMaterial({
      color: 0x451a03,
      emissive: 0xf59e0b,
      emissiveIntensity: 2.05,
      roughness: 0.2,
      metalness: 0.3,
    });

    const rampShape = new THREE.Shape();
    rampShape.moveTo(-4.4, 0);
    rampShape.lineTo(4.4, 0);
    rampShape.lineTo(4.4, 1.95);
    rampShape.closePath();

    const rampGeo = new THREE.ExtrudeGeometry(rampShape, {
      depth: 9.4,
      bevelEnabled: true,
      bevelThickness: 0.06,
      bevelSize: 0.05,
      bevelSegments: 2,
    });
    rampGeo.rotateY(-Math.PI / 2);
    rampGeo.translate(4.7, 0, 0);

    // Tapered low-profile chamfered steel edge guard matching the exact ramp slope (no chunky yellow blocks)
    const guardShape = new THREE.Shape();
    guardShape.moveTo(-4.4, 0);
    guardShape.lineTo(4.4, 0);
    guardShape.lineTo(4.4, 2.08);
    guardShape.lineTo(-4.4, 0.15);
    guardShape.closePath();
    const guardGeo = new THREE.ExtrudeGeometry(guardShape, {
      depth: 0.2,
      bevelEnabled: true,
      bevelThickness: 0.025,
      bevelSize: 0.02,
      bevelSegments: 2,
    });
    guardGeo.rotateY(-Math.PI / 2);
    guardGeo.translate(0.1, 0, 0);

    const slopeAngle = Math.atan2(1.95, 8.8);
    const slopeLen = Math.hypot(8.8, 1.95);
    const deckGeo = new THREE.PlaneGeometry(9.05, slopeLen);
    deckGeo.rotateX(-Math.PI / 2);
    deckGeo.rotateY(Math.PI);
    // PBR brushed steel grip deck (responds to sky, streetlamps & car headlights)
    const deckMat = new THREE.MeshStandardMaterial({
      map: textures.rampDeck,
      bumpMap: textures.metalBump,
      bumpScale: 0.025,
      roughness: 0.36,
      metalness: 0.72,
      envMapIntensity: 1.35,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    });

    const railLedGeo = new THREE.BoxGeometry(0.055, 0.05, slopeLen - 0.55);
    const cylGeo = new THREE.CylinderGeometry(0.14, 0.18, 1.4, 10);
    const rodGeo = new THREE.CylinderGeometry(0.08, 0.08, 1.62, 10);
    const lipBarGeo = new THREE.BoxGeometry(9.2, 0.08, 0.18);
    const cosS = Math.cos(slopeAngle);
    const sinS = Math.sin(slopeAngle);
    const rampChevronDists = [-2.85, -0.95, 0.95, 2.85];

    this.sharedDisposableGeos.push(rampGeo, guardGeo, deckGeo, railLedGeo, cylGeo, rodGeo, lipBarGeo);
    this.sharedDisposableMats.push(rampMat, darkSteelMat, chromeMat, rampLipLedMat, deckMat);

    const markShared = (m: THREE.Mesh) => {
      m.userData.sharedGeometry = true;
      m.userData.sharedMaterial = true;
      return m;
    };

    layout.ramps.forEach(({ t, lat }) => {
      const s = this.getSampleAtT(t);
      const maxRampLat = Math.max(0, s.halfWidth - 4.9);
      const cLat = THREE.MathUtils.clamp(lat, -maxRampLat, maxRampLat);
      const bankY = Math.sin(s.bankAngle) * cLat;
      const rx = s.x + s.nx * cLat;
      const ry = s.y + bankY;
      const rz = s.z + s.nz * cLat;

      const rg = new THREE.Group();
      const mesh = markShared(new THREE.Mesh(rampGeo, rampMat));
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      rg.add(mesh);

      const deck = markShared(new THREE.Mesh(deckGeo, deckMat));
      deck.position.set(0, 1.03, 0);
      deck.rotation.x = -slopeAngle;
      deck.receiveShadow = true;
      rg.add(deck);

      // Flush animated sculpted chevrons ascending toward +Z launch lip
      for (let i = 0; i < 4; i++) {
        const dist = rampChevronDists[i];
        const cz = dist * cosS;
        const cy = 1.03 + dist * sinS + 0.025;
        const cradle = markShared(new THREE.Mesh(chevronAssets.rampCradleGeo, chevronAssets.housingMat));
        cradle.position.set(0, cy, cz);
        cradle.rotation.x = -slopeAngle;
        const blade = markShared(new THREE.Mesh(chevronAssets.rampBladeGeo, this.rampPhaseMats[i]));
        blade.position.set(0, cy + 0.011, cz);
        blade.rotation.x = -slopeAngle;
        rg.add(cradle, blade);
      }

      // Tapered steel edge guards, slim recessed amber LED guide strips & hydraulic actuators
      [-4.76, 4.76].forEach((sx) => {
        const guard = markShared(new THREE.Mesh(guardGeo, darkSteelMat));
        guard.position.set(sx, 0, 0);
        guard.castShadow = true;

        const ledStrip = markShared(new THREE.Mesh(railLedGeo, rampLipLedMat));
        ledStrip.position.set(sx * 0.96, 1.15, 0);
        ledStrip.rotation.x = -slopeAngle;

        const cyl = markShared(new THREE.Mesh(cylGeo, darkSteelMat));
        cyl.position.set(sx * 0.94, 0.72, 3.65);
        const rod = markShared(new THREE.Mesh(rodGeo, chromeMat));
        rod.position.set(sx * 0.94, 1.16, 3.65);

        rg.add(guard, ledStrip, cyl, rod);
      });

      // Slim machined launch-lip LED bar + soft feathered additive glow strip
      const edge = markShared(new THREE.Mesh(lipBarGeo, rampLipLedMat));
      edge.position.set(0, 2.01, 4.34);
      rg.add(edge);

      const lipHalo = markShared(new THREE.Mesh(chevronAssets.rampLipHaloGeo, chevronAssets.rampLipHaloMat));
      lipHalo.scale.set(9.4, 1, 1);
      lipHalo.position.set(0, 2.05, 4.24);
      lipHalo.rotation.x = -slopeAngle;
      rg.add(lipHalo);

      rg.position.set(rx, ry + 0.02, rz);
      rg.rotation.order = 'YXZ';
      rg.rotation.y = Math.atan2(s.tx, s.tz);
      rg.rotation.x = -Math.asin(THREE.MathUtils.clamp(s.ty, -0.5, 0.5));
      rg.rotation.z = -s.bankAngle;
      this.group.add(rg);
      this.ramps.push({ t, x: rx, y: ry, z: rz, tx: s.tx, tz: s.tz, mesh: rg });

      // Real-life Jump Ahead warning sign on nearest outer shoulder before each ramp
      const jSide = (cLat >= 0 ? 1 : -1) as -1 | 1;
      const js = this.getSampleAtT((t - 0.018 + 1) % 1);
      if (
        this.getStepGapInfo(js.t).gapKind !== 'full' &&
        !this.hasAnyShortcutMouth(js.t, jSide)
      ) {
        const jDist = js.halfWidth + 2.35;
        const jy = js.y + Math.sin(js.bankAngle) * jDist * jSide;
        const jumpSign = buildRoadsideWarningSignAAA('jump_ahead');
        jumpSign.position.set(
          js.x + js.nx * jDist * jSide,
          jy,
          js.z + js.nz * jDist * jSide,
        );
        jumpSign.lookAt(js.x - js.tx * 12, jy, js.z - js.tz * 12);
        this.group.add(jumpSign);
      }
    });

    // 2. Sculpted Flush Boost Chevron Arrays (+Z FORWARD) — dark wet asphalt shows cleanly between blades
    layout.boosts.forEach(({ t, lat }) => {
      const s = this.getSampleAtT(t);
      const cLat = THREE.MathUtils.clamp(lat, -s.halfWidth + 2.4, s.halfWidth - 2.4);
      const bankY = Math.sin(s.bankAngle) * cLat;
      const bx = s.x + s.nx * cLat;
      const by = s.y + bankY;
      const bz = s.z + s.nz * cLat;

      const rotY = Math.atan2(s.tx, s.tz);
      const rotX = -Math.asin(THREE.MathUtils.clamp(s.ty, -0.5, 0.5));
      const rotZ = -s.bankAngle;

      const pad = this.buildBoostChevronAssembly(1, 1);
      pad.rotation.order = 'YXZ';
      pad.rotation.set(rotX, rotY, rotZ);
      pad.position.set(bx, by + 0.065, bz);
      this.group.add(pad);

      this.boostPads.push({ t, x: bx, y: by, z: bz, tx: s.tx, tz: s.tz, mesh: pad });
    });

    // 3. Sculpted Flush Repulsor Reverse-Chevron Arrays (-Z BACKWARD, sequential warning pulse backward)
    layout.repulsors.forEach(({ t, lat }) => {
      const s = this.getSampleAtT(t);
      const cLat = THREE.MathUtils.clamp(lat, -s.halfWidth + 2.4, s.halfWidth - 2.4);
      const bankY = Math.sin(s.bankAngle) * cLat;
      const rx = s.x + s.nx * cLat;
      const ry = s.y + bankY;
      const rz = s.z + s.nz * cLat;

      const strip = this.buildRepulsorChevronAssembly();
      strip.rotation.order = 'YXZ';
      strip.rotation.set(
        -Math.asin(THREE.MathUtils.clamp(s.ty, -0.5, 0.5)),
        Math.atan2(s.tx, s.tz),
        -s.bankAngle,
      );
      strip.position.set(rx, ry + 0.065, rz);
      this.group.add(strip);
      this.repulsorStrips.push({ x: rx, y: ry, z: rz, tx: s.tx, tz: s.tz, mesh: strip });
    });

    // 4. Oil Slick Hazards
    const oilGeo = new THREE.CircleGeometry(2.85, 16);
    oilGeo.rotateX(-Math.PI / 2);
    const oilMat = new THREE.MeshStandardMaterial({
      color: 0x090c12,
      roughness: 0.06,
      metalness: 0.72,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    });
    layout.oils.forEach(({ t, lat }) => {
      const s = this.getSampleAtT(t);
      const cLat = THREE.MathUtils.clamp(lat, -s.halfWidth + 2.4, s.halfWidth - 2.4);
      const bankY = Math.sin(s.bankAngle) * cLat;
      const ox = s.x + s.nx * cLat;
      const oy = s.y + bankY;
      const oz = s.z + s.nz * cLat;

      const oil = new THREE.Mesh(oilGeo, oilMat);
      oil.rotation.order = 'YXZ';
      oil.rotation.y = Math.atan2(s.tx, s.tz);
      oil.rotation.x = -Math.asin(THREE.MathUtils.clamp(s.ty, -0.5, 0.5));
      oil.rotation.z = -s.bankAngle;
      oil.position.set(ox, oy + 0.09, oz);
      this.group.add(oil);
      this.hazards.push({ x: ox, y: oy, z: oz, mesh: oil });
    });

    // 5. Trackside Pickups
    layout.pickups.forEach((pd) => {
      const s = this.getSampleAtT(pd.t);
      const cLat = THREE.MathUtils.clamp(pd.lat, -s.halfWidth + 2.2, s.halfWidth - 2.2);
      const bankY = Math.sin(s.bankAngle) * cLat;
      const px = s.x + s.nx * cLat;
      const py = s.y + bankY;
      const pz = s.z + s.nz * cLat;
      const mesh = buildPickupMesh(pd.kind);
      mesh.position.set(px, py, pz);
      this.group.add(mesh);
      this.pickups.push({ kind: pd.kind, x: px, y: py, z: pz, mesh, respawnTimer: 0 });
    });

    // 6. Destructible Explosive Barrel Clusters
    layout.barrels.forEach((bd) => {
      const s = this.getSampleAtT(bd.t);
      const cLat = THREE.MathUtils.clamp(bd.lat, -s.halfWidth + 1.6, s.halfWidth - 1.6);
      const bankY = Math.sin(s.bankAngle) * cLat;
      const bx = s.x + s.nx * cLat;
      const by = s.y + bankY;
      const bz = s.z + s.nz * cLat;
      const mesh = buildExplosiveBarrelCluster();
      mesh.position.set(bx, by, bz);
      mesh.rotation.order = 'YXZ';
      mesh.rotation.y = Math.atan2(s.tx, s.tz);
      mesh.rotation.z = -s.bankAngle;
      this.group.add(mesh);
      this.destructibles.push({ x: bx, y: by, z: bz, mesh, respawnTimer: 0 });
    });

    // 7. Timed Thermal Geyser Hazards
    layout.timedHazards.forEach((hd) => {
      const s = this.getSampleAtT(hd.t);
      const cLat = THREE.MathUtils.clamp(hd.lat, -s.halfWidth + 2.2, s.halfWidth - 2.2);
      const bankY = Math.sin(s.bankAngle) * cLat;
      const hx = s.x + s.nx * cLat;
      const hy = s.y + bankY;
      const hz = s.z + s.nz * cLat;
      const built = buildThermalHazardMesh(planet.accentHex);
      built.group.position.set(hx, hy + 0.04, hz);
      built.group.rotation.order = 'YXZ';
      built.group.rotation.y = Math.atan2(s.tx, s.tz);
      built.group.rotation.x = -Math.asin(THREE.MathUtils.clamp(s.ty, -0.5, 0.5));
      built.group.rotation.z = -s.bankAngle;
      this.group.add(built.group);
      this.timedHazards.push({
        x: hx,
        y: hy,
        z: hz,
        cycleOffset: hd.offset,
        active: false,
        warning: false,
        group: built.group,
        beam: built.beam,
        ringMat: built.ringMat,
        beamMat: built.beamMat,
      });
    });
  }

  private mountIndustrialPerimeterProps(planet: PlanetConfig): void {
    const spots: Array<{
      x: number;
      y: number;
      z: number;
      yaw: number;
      outX: number;
      outZ: number;
      tanX: number;
      tanZ: number;
      roadX: number;
      roadY: number;
      roadZ: number;
      halfWidth: number;
      withGenerator: boolean;
      index: number;
      label: string;
    }> = [];

    // 1. Flanking collapsing bridge maintenance zones (keep racing line 100% clear!)
    for (let ci = 0; ci < this.collapsingSpecs.length; ci++) {
      const cs = this.collapsingSpecs[ci];
      const s = this.getSampleAtT(cs.tStart);
      const side = ci % 2 === 0 ? 1 : -1;
      const dist = s.halfWidth + 4.4;
      const px = s.x + s.nx * dist * side;
      const pz = s.z + s.nz * dist * side;
      const proj = this.projectDrivingSurface(px, pz);
      if (proj.distSq < (proj.sample.halfWidth + 2.8) ** 2) continue;
      const baseY = planet.biomeTheme === 'kronos' ? s.y : this.getTerrainFloorAt(px, pz, proj);
      spots.push({
        x: px,
        y: baseY,
        z: pz,
        yaw: Math.atan2(s.tx, s.tz) + Math.PI * 0.5,
        outX: s.nx * side,
        outZ: s.nz * side,
        tanX: s.tx,
        tanZ: s.tz,
        roadX: s.x,
        roadY: s.y,
        roadZ: s.z,
        halfWidth: s.halfWidth,
        withGenerator: true,
        index: spots.length,
        label: 'cutaway_fence',
      });
    }

    // 2. Trackside industrial / city maintenance compounds (up to 6 clean sites per track for 60+ FPS)
    const isUrbanInd = planet.envBiome === 'industrial' || planet.envBiome === 'city';
    const siteCount = isUrbanInd ? 6 : 0;
    for (let i = 0; i < siteCount; i++) {
      const t = (i + 0.18) / siteCount;
      const s = this.getSampleAtT(t);
      const side = i % 2 === 0 ? 1 : -1;
      const dist = s.halfWidth + 11.5;
      const px = s.x + s.nx * dist * side;
      const pz = s.z + s.nz * dist * side;
      const proj = this.projectDrivingSurface(px, pz);
      if (proj.distSq < (proj.sample.halfWidth + 7.5) ** 2) continue;
      const baseY = planet.biomeTheme === 'kronos' ? s.y : this.getTerrainFloorAt(px, pz, proj);
      spots.push({
        x: px,
        y: baseY,
        z: pz,
        yaw: Math.atan2(s.tx, s.tz) + Math.PI * 0.5,
        outX: s.nx * side,
        outZ: s.nz * side,
        tanX: s.tx,
        tanZ: s.tz,
        roadX: s.x,
        roadY: s.y,
        roadZ: s.z,
        halfWidth: s.halfWidth,
        withGenerator: i % 2 === 0,
        index: spots.length,
        label: 'service_fence',
      });
    }

    const notifyRefit = (rig: THREE.Object3D) => {
      const cbs = rig.userData.__onGlbPlacedCallbacks as Array<() => void> | undefined;
      if (cbs) for (const cb of cbs) cb();
    };

    const placeGrounded = (
      tpl: THREE.Group,
      px: number,
      pz: number,
      rotY: number,
      sp: {
        y: number;
        outX: number;
        outZ: number;
        roadX: number;
        roadY: number;
        roadZ: number;
        halfWidth: number;
      },
      tier: 'tower' | 'pole',
      padMargin: number,
      label: string,
      yOffset = 0,
    ) => {
      const rig = new THREE.Group();
      rig.name = 'custom_glb_prop_model';
      const pProj = this.projectDrivingSurface(px, pz);
      const py = (planet.biomeTheme === 'kronos' ? sp.y : this.getTerrainFloorAt(px, pz, pProj)) + yOffset;
      rig.position.set(px, py, pz);
      rig.rotation.y = rotY;
      rig.add(cloneSharedTemplate(tpl));
      this.group.add(rig);
      if (yOffset === 0) {
        this.foundations?.registerProp(rig, {
          tier,
          padMargin,
          alwaysBuildPad: true,
          roadAnchor: {
            x: sp.roadX,
            y: sp.roadY,
            z: sp.roadZ,
            outX: sp.outX,
            outZ: sp.outZ,
            halfWidth: sp.halfWidth,
          },
          label,
        });
        notifyRefit(rig);
      }
      return py;
    };

    // Lightweight CCTV poles even on non-industrial tracks (2 per track at sector flanks)
    const cctvStandaloneSpots: Array<{
      x: number;
      y: number;
      z: number;
      outX: number;
      outZ: number;
      roadX: number;
      roadY: number;
      roadZ: number;
      halfWidth: number;
      variant: '01' | '02';
    }> = [];
    if (spots.length === 0) {
      [0.14, 0.62].forEach((tVal, idx) => {
        const s = this.getSampleAtT(tVal);
        const side = idx % 2 === 0 ? 1 : -1;
        const dist = s.halfWidth + 4.8;
        const px = s.x + s.nx * dist * side;
        const pz = s.z + s.nz * dist * side;
        const proj = this.projectDrivingSurface(px, pz);
        if (proj.distSq < (proj.sample.halfWidth + 2.8) ** 2) return;
        const baseY = planet.biomeTheme === 'kronos' ? s.y : this.getTerrainFloorAt(px, pz, proj);
        cctvStandaloneSpots.push({
          x: px,
          y: baseY,
          z: pz,
          outX: s.nx * side,
          outZ: s.nz * side,
          roadX: s.x,
          roadY: s.y,
          roadZ: s.z,
          halfWidth: s.halfWidth,
          variant: idx % 2 === 0 ? '01' : '02',
        });
      });
    }

    if (spots.length > 0) {
      void loadChainlinkFenceBayTemplate().then((fenceTpl) => {
        if (!fenceTpl || this.disposed) return;
        for (const sp of spots) {
          placeGrounded(fenceTpl, sp.x, sp.z, sp.yaw, sp, 'tower', 0.65, sp.label);
        }
      });

      void loadPortableGeneratorTemplate(1.45).then((genTpl) => {
        if (!genTpl || this.disposed) return;
        for (const sp of spots) {
          if (!sp.withGenerator) continue;
          const gx = sp.x + sp.outX * 2.1;
          const gz = sp.z + sp.outZ * 2.1;
          placeGrounded(genTpl, gx, gz, sp.yaw + Math.PI, sp, 'pole', 0.55, 'portable_generator');
        }
      });

      void loadIndustrialStorageCartTemplate(1.38).then((cartTpl) => {
        if (!cartTpl || this.disposed) return;
        for (const sp of spots) {
          if (!sp.withGenerator) continue;
          const cx = sp.x + sp.outX * 2.0 + sp.tanX * 2.4;
          const cz = sp.z + sp.outZ * 2.0 + sp.tanZ * 2.4;
          placeGrounded(cartTpl, cx, cz, sp.yaw + 0.4, sp, 'pole', 0.45, 'industrial_storage_cart');
        }
      });

      void Promise.all([
        loadOldMilitaryCrateTemplate('closed', 0.52),
        loadOldMilitaryCrateTemplate('open', 0.58),
        loadMetalToolChestTemplate(0.56),
      ]).then(([closedTpl, openTpl, chestTpl]) => {
        if (this.disposed) return;
        for (const sp of spots) {
          const kx = sp.x + sp.outX * 2.1 - sp.tanX * 2.25;
          const kz = sp.z + sp.outZ * 2.1 - sp.tanZ * 2.25;
          const crateTpl = sp.index % 2 === 0 ? closedTpl : openTpl;
          if (crateTpl) {
            placeGrounded(crateTpl, kx, kz, sp.yaw - 0.35, sp, 'pole', 0.4, 'old_military_crate');
          }
          // Stack metal tool chest flush atop closed military crates
          if (sp.index % 2 === 0 && closedTpl && chestTpl) {
            placeGrounded(
              chestTpl,
              kx,
              kz,
              sp.yaw - 0.2,
              sp,
              'pole',
              0.3,
              'metal_tool_chest',
              0.51,
            );
          } else if (chestTpl && sp.withGenerator) {
            const tx = kx + sp.tanX * 0.95;
            const tz = kz + sp.tanZ * 0.95;
            placeGrounded(chestTpl, tx, tz, sp.yaw + 0.22, sp, 'pole', 0.32, 'metal_tool_chest');
          }
        }
      });
    }

    // Mount alternating CCTV surveillance poles (`security_camera_01` & `security_camera_02`) aimed at the road
    void Promise.all([
      loadTracksideSecurityPoleTemplate('01', 4.6),
      loadTracksideSecurityPoleTemplate('02', 4.2),
    ]).then(([pole01, pole02]) => {
      if (this.disposed) return;
      for (const sp of spots) {
        const poleTpl = sp.index % 2 === 0 ? pole01 : pole02;
        if (!poleTpl) continue;
        const px = sp.x - sp.outX * 0.9 - sp.tanX * 3.4;
        const pz = sp.z - sp.outZ * 0.9 - sp.tanZ * 3.4;
        const aimRoadYaw = Math.atan2(-sp.outX, -sp.outZ);
        placeGrounded(poleTpl, px, pz, aimRoadYaw, sp, 'pole', 0.35, 'security_camera_pole');
      }
      for (const sp of cctvStandaloneSpots) {
        const poleTpl = sp.variant === '01' ? pole01 : pole02;
        if (!poleTpl) continue;
        const aimRoadYaw = Math.atan2(-sp.outX, -sp.outZ);
        placeGrounded(poleTpl, sp.x, sp.z, aimRoadYaw, sp, 'pole', 0.35, 'security_camera_pole');
      }
    });
  }

  private buildDetailedScenery(planet: PlanetConfig, textures: ProceduralTextures): void {
    const layout = getFeatureLayout(planet.id);

    // 1. Sector Overhead Truss Arches + Lattice Floodlight Towers
    layout.arches.forEach((t) => {
      const s = this.getSampleAtT(t);
      const hw = s.halfWidth;
      const arch = buildOverheadTrussArch(hw * 2, planet.accentHex, planet.id, textures, false);
      arch.position.set(s.x, s.y, s.z);
      arch.rotation.y = Math.atan2(s.tx, s.tz);
      this.group.add(arch);
      this.registerOccluder(arch, s.x, s.y, s.y + 12.6, s.z, hw + 3.2);
      if (this.foundations) {
        for (const legSide of [-1, 1] as const) {
          this.foundations.registerArchLeg(arch, legSide * (hw + 1.4), 0, 2.2, 2.8, {
            x: s.x,
            y: s.y,
            z: s.z,
            outX: s.nx * legSide,
            outZ: s.nz * legSide,
            halfWidth: hw,
          });
        }
      }
      this.lensLightNodes.push({
        x: s.x,
        y: s.y + 10.5,
        z: s.z,
        color: planet.accentHex,
        radius: 40,
        strength: 0.78,
      });
    });

    const envBiome = planet.envBiome ?? 'industrial';
    const isNight = planet.timeOfDay === 'night';
    const isDusk = planet.timeOfDay === 'dusk';
    const isFoggy = planet.weather === 'fog' || planet.weather === 'sandstorm';
    const useStreetLights = isNight || isDusk || isFoggy;

    if (useStreetLights) {
      // Highway Streetlamps / Forest Lanterns lining both curbs with real pooled dynamic lights & optical halos!
      const lampStep = envBiome === 'city' ? 18 : 26;
      // 4-district cinematic night-city lighting progression: Cobalt -> Sodium Amber -> Cyber Teal -> Violet
      const cityDistricts = [0x38bdf8, 0xffa040, 0x2dd4bf, 0xe879f9];

      for (let i = 0; i < this.samples.length; i += lampStep) {
        const s = this.samples[i];
        if (this.isTInAbyssZone(s.t)) continue;
        const side = ((i / lampStep) % 2 === 0 ? 1 : -1) as -1 | 1;
        if (this.hasAnyShortcutMouth(s.t, side)) continue;
        const dist = s.halfWidth + 2.8;
        const lx = s.x + s.nx * dist * side;
        const ly = s.y + Math.sin(s.bankAngle) * dist * side;
        const lz = s.z + s.nz * dist * side;

        let lampColor: number;
        if (envBiome === 'city' && isNight) {
          const districtIdx = s.t < 0.28 ? 0 : s.t < 0.52 ? 1 : s.t < 0.76 ? 2 : 3;
          lampColor = cityDistricts[districtIdx];
        } else if (envBiome === 'forest') {
          lampColor = (i / lampStep) % 2 === 0 ? 0xfbbf24 : 0xfde68a;
        } else if (envBiome === 'snow') {
          lampColor = (i / lampStep) % 2 === 0 ? 0x7dd3fc : 0xdbeafe;
        } else if (envBiome === 'city') {
          lampColor = (i / lampStep) % 2 === 0 ? 0xffa64d : 0x38bdf8;
        } else {
          lampColor = isNight ? 0xffad5a : 0xfde68a;
        }

        const lamp =
          envBiome === 'forest'
            ? buildForestLanternRig(lampColor)
            : buildStreetLampRig(lampColor, isNight || isDusk, isFoggy);
        lamp.position.set(lx, ly - 0.1, lz);
        lamp.lookAt(s.x, s.y, s.z);
        this.group.add(lamp);
        this.foundations?.registerProp(lamp, {
          tier: 'pole',
          fixedTopYOffset: 0,
          roadAnchor: {
            x: s.x,
            y: s.y + Math.sin(s.bankAngle) * s.halfWidth * side,
            z: s.z,
            outX: s.nx * side,
            outZ: s.nz * side,
            halfWidth: s.halfWidth,
          },
          label: 'street_lamp',
        });

        // Record actual luminaire head position (forest lantern @9.0m: 2.63m inset/7.20m height; street lamp: 5.18m inset/9.55m height)
        const armInset = envBiome === 'forest' ? 2.63 : 5.18;
        const armHeight = envBiome === 'forest' ? 7.2 : 9.55;
        const hx = lx - s.nx * armInset * side;
        const hy = ly + armHeight;
        const hz = lz - s.nz * armInset * side;
        this.streetLampLights.push({
          x: hx,
          y: hy,
          z: hz,
          color: lampColor,
          t: s.t,
        });
        this.lensLightNodes.push({
          x: hx,
          y: hy,
          z: hz,
          color: lampColor,
          radius: 36,
          strength: 1.0,
        });
      }
    }

    for (let i = 0; i < this.samples.length; i += 44) {
      const s = this.samples[i];
      if (this.isTInAbyssZone(s.t)) continue;
      const side = ((i / 44) % 2 === 0 ? 1 : -1) as -1 | 1;
      if (this.hasAnyShortcutMouth(s.t, side)) continue;
      const towerVariant = (i / 44) % 2 === 1 ? 'cp' : 'standard';
      const tower = buildFloodlightTower(planet.accentHex, textures, useStreetLights, towerVariant);
      const dist = s.halfWidth + 7.2;
      const tx = s.x + s.nx * dist * side;
      const ty = s.y + Math.sin(s.bankAngle) * dist * side - 0.5;
      const tz = s.z + s.nz * dist * side;
      tower.position.set(tx, ty, tz);
      tower.lookAt(s.x, s.y, s.z);
      this.group.add(tower);
      this.registerOccluder(tower, tx, ty, ty + 15.6, tz, 3.0);
      this.foundations?.registerProp(tower, {
        tier: 'auto',
        alwaysBuildPad: true,
        roadAnchor: {
          x: s.x,
          y: s.y + Math.sin(s.bankAngle) * s.halfWidth * side,
          z: s.z,
          outX: s.nx * side,
          outZ: s.nz * side,
          halfWidth: s.halfWidth,
        },
        label: 'floodlight_tower',
      });
      this.lensLightNodes.push({
        x: tx,
        y: ty + 14.0,
        z: tz,
        color:
          planet.worldId === 'glacius_vii' || planet.id === 'new_mojave'
            ? 0x7dd3fc
            : planet.envBiome === 'lava_tubes' || planet.envBiome === 'mars_volcano'
            ? 0xff7a2f
            : planet.accentHex,
        radius: 46,
        strength: 0.92,
      });
    }

    // Trackside volcanic lava river / molten vent light nodes (works even during daytime Mars/caldera runs)
    if (
      planet.envBiome === 'lava_tubes' ||
      planet.envBiome === 'mars_volcano' ||
      planet.envBiome === 'mars_forge' ||
      planet.id === 'ares_olympus_boss' ||
      planet.id === 'new_mojave' ||
      planet.id === 'caldera_foundry'
    ) {
      const lavaStep = 34;
      for (let i = 10; i < this.samples.length; i += lavaStep) {
        const s = this.samples[i];
        if (this.isTInAbyssZone(s.t)) continue;
        const side = ((Math.floor(i / lavaStep)) % 2 === 0 ? 1 : -1) as -1 | 1;
        const dist = s.halfWidth + 14.0;
        this.lensLightNodes.push({
          x: s.x + s.nx * dist * side,
          y: s.y + 1.8,
          z: s.z + s.nz * dist * side,
          color: 0xff5a1f,
          radius: 48,
          strength: 0.85,
        });
      }
    }

    // 2. Trackside Industrial Complexes (skip heavy industrial tanks on pure forest/desert/city maps)
    const complexCount = envBiome === 'industrial' ? 16 : envBiome === 'city' ? 6 : 8;
    for (let idx = 0; idx < complexCount; idx++) {
      const t = (idx + 0.35) / complexCount;
      const s = this.getSampleAtT(t);
      const side = idx % 2 === 0 ? 1 : -1;
      const dist = s.halfWidth + 22.0 + (idx % 3) * 4.5;
      const fx = s.x + s.nx * dist * side;
      const fz = s.z + s.nz * dist * side;
      const proj = this.projectDrivingSurface(fx, fz);
      if (proj.distSq < (proj.sample.halfWidth + 16.5) ** 2) continue;

      const baseY = this.getTerrainFloorAt(fx, fz, proj) - 0.4;
      const kind = idx % 4;
      if (kind === 0 && envBiome === 'industrial') {
        const tank = buildFuelTankComplex(
          planet.accentHex,
          textures,
          (planet.timeOfDay ?? 'day') === 'night',
        );
        tank.position.set(fx, baseY, fz);
        tank.lookAt(s.x, baseY, s.z);
        this.group.add(tank);
        this.registerOccluder(tank, fx, baseY, baseY + 18.5, fz, 9.5);
        this.foundations?.registerProp(tank, {
          tier: 'auto',
          alwaysBuildPad: true,
          roadAnchor: { x: s.x, y: s.y, z: s.z, outX: s.nx * side, outZ: s.nz * side, halfWidth: s.halfWidth },
          label: 'fuel_tank',
        });
      } else if (kind === 1) {
        const { group, beacons } = buildCommsTower(planet.accentHex, textures);
        group.position.set(fx, baseY, fz);
        group.rotation.y = idx * 0.8;
        this.group.add(group);
        this.blinkingBeacons.push(...beacons);
        this.registerOccluder(group, fx, baseY, baseY + 86.0, fz, 11.5);
        this.foundations?.registerProp(group, {
          tier: 'auto',
          roadAnchor: { x: s.x, y: s.y, z: s.z, outX: s.nx * side, outZ: s.nz * side, halfWidth: s.halfWidth },
          label: 'comms_tower',
        });
      } else if (kind === 2 && envBiome === 'industrial') {
        const { group, rotor } = buildVentilationShaft(planet.accentHex, textures);
        group.position.set(fx, baseY, fz);
        group.lookAt(s.x, baseY, s.z);
        this.group.add(group);
        this.ventRotors.push(rotor);
        this.registerOccluder(group, fx, baseY, baseY + 10.2, fz, 6.0);
        this.foundations?.registerProp(group, {
          tier: 'auto',
          roadAnchor: { x: s.x, y: s.y, z: s.z, outX: s.nx * side, outZ: s.nz * side, halfWidth: s.halfWidth },
          label: 'vent_shaft',
        });
      } else if (envBiome === 'industrial' || envBiome === 'city') {
        const { group, core } = buildPowerGenerator(planet.accentHex, textures, isNight);
        group.position.set(fx, baseY, fz);
        group.rotation.y = idx * 0.6;
        this.group.add(group);
        this.generatorCores.push(core);
        this.registerOccluder(group, fx, baseY, baseY + 9.2, fz, 5.8);
        this.foundations?.registerProp(group, {
          tier: 'auto',
          roadAnchor: { x: s.x, y: s.y, z: s.z, outX: s.nx * side, outZ: s.nz * side, halfWidth: s.halfWidth },
          label: 'power_generator',
        });
      }
    }

    // 2b. New CC0 Poly Haven Modular Chainlink Fence (clean 2-bay assembled panels+posts) & Portable Generator
    // Mounted beside collapsing bridge approaches & industrial/city trackside service compounds (zero junkyard pile!)
    this.mountIndustrialPerimeterProps(planet);

    // 3. Sculpted Multi-Part Natural, Urban & Planetary Landmarks
    const isFrost = envBiome === 'snow' || planet.id === 'drakonis' || planet.id === 'cryo_spire';
    const isLuna = planet.biomeTheme === 'luna';
    const isVolcano = planet.biomeTheme === 'mars';
    const isKronos = planet.biomeTheme === 'kronos';
    const isForest = envBiome === 'forest';
    const isDesert = envBiome === 'desert';
    const isCity = envBiome === 'city';
    const isCliffs = envBiome === 'cliffs';
    const isTerraCanyonHdr = planet.biomeTheme === 'terra' && (isDesert || isCliffs);
    const canyonPropPbr = isTerraCanyonHdr ? this.createPhotorealCanyonRockPbrTextures(2.5) : null;

    const rockMat = canyonPropPbr
      ? new THREE.MeshStandardMaterial({
          color: isNight ? 0x614a40 : isDesert ? 0xc2936b : 0xa3785a,
          map: canyonPropPbr.map,
          bumpMap: canyonPropPbr.bumpMap,
          bumpScale: 0.85,
          roughnessMap: canyonPropPbr.roughnessMap,
          roughness: 1.0,
          metalness: 0.04,
          envMapIntensity: 0.2,
          flatShading: false,
        })
      : new THREE.MeshStandardMaterial({
          color: isKronos ? 0x261a42 : isLuna ? 0x475569 : isFrost ? 0x476488 : isVolcano ? 0x3b1718 : isDesert ? 0x9c6b3d : 0x573b2c,
          map: textures.terrainGrit,
          bumpMap: textures.terrainBump,
          bumpScale: 0.35,
          roughness: 0.9,
          flatShading: planet.id !== 'pine_hollow' && planet.id !== 'mist_timberline',
        });
    const trimMat = new THREE.MeshStandardMaterial({
      color: isKronos ? planet.accentHex : isLuna ? 0x38bdf8 : isFrost ? 0xe0f2fe : isVolcano ? 0xf97316 : 0xb45309,
      emissive: isKronos ? planet.accentHex : isLuna ? 0x0284c7 : isVolcano ? 0xea580c : isFrost ? 0x0284c7 : 0x000000,
      emissiveIntensity: isKronos ? 1.1 : isLuna ? 0.65 : isVolcano ? 1.35 : isFrost ? 0.35 : 0,
      roughness: isFrost ? 0.22 : 0.7,
      flatShading: true,
    });

    const targetCount = isKronos
      ? Math.round(92 * Math.min(1.55, this.worldScale * 0.45))
      : isLuna || isVolcano
      ? Math.round((isCity ? 88 : 112) * Math.min(1.6, this.worldScale * 0.85))
      : isForest
      ? 220
      : isDesert
      ? 132
      : isFrost
      ? 190
      : isCity
      ? 78
      : 104;
    let placed = 0;
    let attempts = 0;
    const pineTreePlacements: Array<{
      x: number;
      y: number;
      z: number;
      rotY: number;
      scale: number;
      snowy: boolean;
      variant: number;
    }> = [];
    const pineFallbackHolder = new THREE.Group();
    this.group.add(pineFallbackHolder);
    const cappedSpirePlacements: Array<{
      x: number;
      y: number;
      z: number;
      rotY: number;
      height: number;
      variant: number;
    }> = [];
    const cappedSpireFallbackHolder = new THREE.Group();
    this.group.add(cappedSpireFallbackHolder);
    const glacialIceSpirePlacements: Array<{
      x: number;
      y: number;
      z: number;
      rotY: number;
      height: number;
      variant: number;
    }> = [];
    const glacialIceSpireFallbackHolder = new THREE.Group();
    this.group.add(glacialIceSpireFallbackHolder);
    const cliffMonolithPlacements: Array<{
      x: number;
      y: number;
      z: number;
      rotY: number;
      height: number;
      variant: number;
    }> = [];
    const cliffMonolithFallbackHolder = new THREE.Group();
    this.group.add(cliffMonolithFallbackHolder);
    const lunarCraterShardPlacements: Array<{
      x: number;
      y: number;
      z: number;
      rotY: number;
      height: number;
      variant: number;
    }> = [];
    const lunarCraterShardFallbackHolder = new THREE.Group();
    this.group.add(lunarCraterShardFallbackHolder);
    const magmaCanyonPlacements: Array<{
      x: number;
      y: number;
      z: number;
      rotX: number;
      rotY: number;
      rotZ: number;
      sx: number;
      sy: number;
      sz: number;
      variant: number;
    }> = [];
    const flatTopMesaPlacements: Array<{
      x: number;
      y: number;
      z: number;
      rotX: number;
      rotY: number;
      rotZ: number;
      sx: number;
      sy: number;
      sz: number;
      variant: number;
    }> = [];
    const diamondCanyonPlacements: Array<{
      x: number;
      y: number;
      z: number;
      rotX: number;
      rotY: number;
      rotZ: number;
      sx: number;
      sy: number;
      sz: number;
      variant: number;
    }> = [];
    // Dramatic alternating height rhythm so neighbors NEVER look like Ctrl+C / Ctrl+V copies
    const magmaHeightTiers = [0.64, 1.48, 0.86, 1.68, 0.74, 1.24, 1.76, 0.92, 1.38, 0.7];
    // Lower panoramic red mesa profile for Olympus Caldera (80/20 loading-screen sky framing!)
    const olympusMesaTiers = [0.38, 0.66, 0.44, 0.78, 0.42, 0.58, 0.86, 0.48, 0.68, 0.36];
    const diamondHeightTiers = [0.65, 1.55, 0.9, 1.85, 0.72, 1.32, 2.05, 0.96, 1.48, 0.78];
    const isSaguaroDunes = planet.id === 'saguaro_dunes';
    const saguaroCactusPlacements: Array<{
      x: number;
      y: number;
      z: number;
      rotX: number;
      rotY: number;
      rotZ: number;
      sx: number;
      sy: number;
      sz: number;
      variant: number;
    }> = [];
    const saguaroCactusFallbackHolder = new THREE.Group();
    if (isSaguaroDunes) this.group.add(saguaroCactusFallbackHolder);
    // Alternating height rhythm inspired by Magma Canyon so neighboring saguaros never look like clones
    const saguaroHeightTiers = [0.68, 1.38, 0.88, 1.56, 0.74, 1.18, 1.66, 0.94, 1.28, 0.62];
    const cactusHash01 = (seed: number) => {
      const v = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
      return v - Math.floor(v);
    };
    const tryAddSaguaroCactus = (
      cx: number,
      cz: number,
      floorY: number,
      baseHeight: number,
      seed: number,
      minClearRoad: number,
      minSep: number,
    ): boolean => {
      const projCheck = this.projectDrivingSurface(cx, cz);
      if (projCheck.distSq < minClearRoad * minClearRoad) return false;
      for (let i = 0; i < saguaroCactusPlacements.length; i++) {
        const prev = saguaroCactusPlacements[i];
        const dx = cx - prev.x;
        const dz = cz - prev.z;
        if (dx * dx + dz * dz < minSep * minSep) return false;
      }
      const r1 = cactusHash01(seed * 3.17);
      const r2 = cactusHash01(seed * 5.93);
      const r3 = cactusHash01(seed * 8.41);
      const hTier = saguaroHeightTiers[seed % saguaroHeightTiers.length];
      const sy = baseHeight * hTier * (0.9 + r1 * 0.24);
      // Independent width & depth variation relative to height keeps realistic saguaro arm thickness
      const sx = sy * (0.86 + r2 * 0.42);
      const sz = sy * (0.88 + r3 * 0.44);
      const rotY = cactusHash01(seed * 11.73) * Math.PI * 2;
      const rotX = (cactusHash01(seed * 19.3) - 0.5) * 0.09;
      const rotZ = (cactusHash01(seed * 23.7) - 0.5) * 0.09;
      // Anchor slightly below the dune surface so no root corner floats on slopes
      const seatedY = floorY - Math.max(0.85, sy * 0.09);
      saguaroCactusPlacements.push({
        x: cx,
        y: seatedY,
        z: cz,
        rotX,
        rotY,
        rotZ,
        sx,
        sy,
        sz,
        variant: seed,
      });
      const fb = buildCactusRig(Math.max(0.75, sy / 9.2), seed);
      fb.position.set(cx, seatedY, cz);
      fb.rotation.set(rotX, rotY, rotZ);
      saguaroCactusFallbackHolder.add(fb);
      return true;
    };
    const maxAttempts = isKronos || isLuna || isVolcano || isForest || isFrost ? 3200 : 1400;
    const isDenseMagmaCanyon = envBiome === 'mars_dustsea';
    const isDenseGlaciusCrystal = planet.id === 'aegir_ice_canyon';
    const isOlympusHybrid = planet.id === 'new_mojave';
    if (isDenseMagmaCanyon || isDenseGlaciusCrystal || isOlympusHybrid) {
      const getMinEdgeClear = (cx: number, cz: number): number => {
        let best = Infinity;
        for (let i = 0; i < this.samples.length; i += 2) {
          const s = this.samples[i];
          const d = Math.hypot(cx - s.x, cz - s.z) - s.halfWidth;
          if (d < best) best = d;
        }
        for (let si = 0; si < this.shortcuts.length; si++) {
          const scs = this.shortcuts[si];
          for (let i = 0; i < scs.samples.length; i += 2) {
            const s = scs.samples[i];
            const d = Math.hypot(cx - s.x, cz - s.z) - scs.halfWidth;
            if (d < best) best = d;
          }
        }
        return best;
      };

      const hash01 = (seed: number) => {
        const v = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
        return v - Math.floor(v);
      };

      const canyonOccupied: Array<{ x: number; z: number; r: number }> = [];
      let mesaPickCount = 0;
      let mesaArchetypeCursor = 0;

      const tryAddInto = (
        list: typeof magmaCanyonPlacements,
        isDiamond: boolean,
        cx: number,
        cz: number,
        sx: number,
        sy: number,
        sz: number,
        rotY: number,
        variant: number,
        baseRoadY: number,
        minClearRatio: number,
        minSepRatio: number,
        extraSink = 0,
        allowMesaSplit = false,
        tier: 'inner' | 'outer' | 'fill' = 'inner',
      ): boolean => {
        const useFlatTopMesa = allowMesaSplit && !isDiamond && mesaPickCount % 2 === 1;
        let finalSx = sx;
        let finalSy = sy;
        let finalSz = sz;
        let finalTiltRange = isDiamond ? 0.11 : 0.065;
        let finalSink = extraSink;
        if (useFlatTopMesa) {
          const profile = getMarsMesaProportionProfile(mesaArchetypeCursor);
          const isOuterHero =
            tier === 'outer' &&
            (isOlympusHybrid
              ? mesaArchetypeCursor % 4 === 3
              : mesaArchetypeCursor % 3 === 1);
          const baseSpan = Math.max(sx, sz);
          const heroW = isOuterHero ? (isOlympusHybrid ? 1.28 : 1.38) : 1.0;
          const heroH = isOuterHero ? (isOlympusHybrid ? 1.24 : 1.46) : 1.0;
          // Keep natural W:D:H (≈3.78:3.56:1.0) proportions with 6 non-repeating silhouettes
          finalSx = baseSpan * profile.wMult * heroW;
          finalSz = baseSpan * profile.dMult * heroW;
          // Olympus Caldera keeps inner rim low/open for HDRI sky framing; Phobos Plains builds towering canyon walls
          const biomeHScale = isOlympusHybrid
            ? tier === 'inner'
              ? 0.78
              : tier === 'outer'
              ? 1.04
              : 0.88
            : tier === 'inner'
            ? 1.06
            : tier === 'outer'
            ? 1.24
            : 1.02;
          finalSy = baseSpan * profile.hMult * heroH * biomeHScale;
          finalTiltRange = 0.032; // Flat-top geological mesas stay nearly level
          finalSink = Math.max(extraSink, 3.0);
        }

        const maxFootprintR = Math.max(finalSx, finalSz) * 0.5;
        const clear = getMinEdgeClear(cx, cz);
        if (clear < maxFootprintR * minClearRatio + 1.5) return false;
        const occList = isDiamond ? list : canyonOccupied;
        for (let i = 0; i < occList.length; i++) {
          const prev = occList[i];
          const prevR = isDiamond
            ? Math.max((prev as typeof magmaCanyonPlacements[number]).sx, (prev as typeof magmaCanyonPlacements[number]).sz) * 0.5
            : (prev as { x: number; z: number; r: number }).r;
          const minSep = (maxFootprintR + prevR) * minSepRatio;
          const dx = cx - prev.x;
          const dz = cz - prev.z;
          if (dx * dx + dz * dz < minSep * minSep) return false;
        }
        const sp = this.projectPointCoarse(cx, cz);
        const floorY = this.getTerrainFloorAt(cx, cz, sp);
        // Anchor deep below the lowest local basin/road floor so NO corner or plinth EVER floats in mid-air
        const minY = Math.min(floorY, baseRoadY - 3.0, sp.sample.y - 3.0);
        const baseSink = isDiamond
          ? Math.max(isOlympusHybrid ? 6.0 : 12.0, maxFootprintR * 0.19, finalSy * 0.1)
          : useFlatTopMesa
          ? Math.max(9.5, maxFootprintR * 0.16)
          : Math.max(8.0, maxFootprintR * 0.14);
        const seatedY = minY - baseSink - finalSink;
        const rotX = (hash01(variant * 19.3) - 0.5) * finalTiltRange;
        const rotZ = (hash01(variant * 23.7) - 0.5) * finalTiltRange;
        const item = {
          x: cx,
          y: seatedY,
          z: cz,
          rotX,
          rotY,
          rotZ,
          sx: finalSx,
          sy: finalSy,
          sz: finalSz,
          variant: useFlatTopMesa ? mesaArchetypeCursor : variant,
        };
        if (allowMesaSplit && !isDiamond) {
          canyonOccupied.push({ x: cx, z: cz, r: maxFootprintR });
          mesaPickCount++;
          if (useFlatTopMesa) {
            mesaArchetypeCursor++;
            flatTopMesaPlacements.push(item);
          } else {
            list.push(item);
          }
        } else {
          if (!isDiamond) {
            canyonOccupied.push({ x: cx, z: cz, r: maxFootprintR });
          }
          list.push(item);
        }
        return true;
      };

      let seedIdx = 1;
      if (isOlympusHybrid) {
        // 80/20 LOADING-SCREEN MASTERPIECE for Olympus Caldera:
        // 80% wide lower-profile red volcanic mesas (keeps HDRI sky, giant crystals & horizon wide open!)
        const stepMesaInner = Math.max(6, Math.floor(this.samples.length / 36));
        for (const side of [-1, 1] as const) {
          for (let si = side === 1 ? 0 : Math.floor(stepMesaInner * 0.5); si < this.samples.length; si += stepMesaInner) {
            seedIdx++;
            const s = this.samples[si];
            const r1 = hash01(seedIdx * 3.1);
            const r2 = hash01(seedIdx * 5.9);
            const r3 = hash01(seedIdx * 8.3);
            const hTier = olympusMesaTiers[seedIdx % olympusMesaTiers.length];
            const baseDiam = 165 + r1 * 105;
            const sx = baseDiam * (0.88 + r2 * 0.54);
            const sz = baseDiam * (0.84 + r3 * 0.52);
            const sy = baseDiam * hTier * (0.88 + r1 * 0.24);
            const maxR = Math.max(sx, sz) * 0.5;
            const offset = s.halfWidth + maxR * 0.88 + 18 + r2 * 22;
            const cx = s.x + s.nx * side * offset;
            const cz = s.z + s.nz * side * offset;
            const towardRoad = Math.atan2(s.x - cx, s.z - cz);
            const rotY = towardRoad + (hash01(seedIdx * 7.7) - 0.5) * 1.6;
            tryAddInto(magmaCanyonPlacements, false, cx, cz, sx, sy, sz, rotY, seedIdx, s.y, 0.72, 0.34, 4.0, true, 'inner');
          }
        }
        const stepMesaOuter = Math.max(9, Math.floor(this.samples.length / 22));
        for (const side of [-1, 1] as const) {
          for (let si = side === 1 ? 0 : Math.floor(stepMesaOuter * 0.5); si < this.samples.length; si += stepMesaOuter) {
            seedIdx++;
            const s = this.samples[si];
            const r1 = hash01(seedIdx * 4.7);
            const r2 = hash01(seedIdx * 6.3);
            const r3 = hash01(seedIdx * 9.7);
            const hTier = olympusMesaTiers[(seedIdx + 3) % olympusMesaTiers.length];
            const baseDiam = 250 + r1 * 140;
            const sx = baseDiam * (0.9 + r2 * 0.5);
            const sz = baseDiam * (0.85 + r3 * 0.48);
            const sy = baseDiam * Math.max(0.45, hTier) * (0.9 + r2 * 0.22);
            const maxR = Math.max(sx, sz) * 0.5;
            const offset = s.halfWidth + maxR * 1.05 + 88 + r1 * 56;
            const cx = s.x + s.nx * side * offset;
            const cz = s.z + s.nz * side * offset;
            const towardRoad = Math.atan2(s.x - cx, s.z - cz);
            const rotY = towardRoad + (hash01(seedIdx * 11.3) - 0.5) * 2.2;
            tryAddInto(magmaCanyonPlacements, false, cx, cz, sx, sy, sz, rotY, seedIdx, s.y, 0.78, 0.38, 12.0, true, 'outer');
          }
        }
        for (let i = 0; i < 52; i++) {
          seedIdx++;
          const ang = (i * 2.39996) % (Math.PI * 2);
          const rad = 45 + hash01(seedIdx * 13.7) * 510 * this.worldScale;
          const cx = Math.cos(ang) * rad;
          const cz = Math.sin(ang) * rad;
          const r1 = hash01(seedIdx * 9.1);
          const r2 = hash01(seedIdx * 14.3);
          const r3 = hash01(seedIdx * 18.7);
          const hTier = olympusMesaTiers[(seedIdx + 5) % olympusMesaTiers.length];
          const baseDiam = 155 + r1 * 125;
          const sx = baseDiam * (0.86 + r2 * 0.5);
          const sz = baseDiam * (0.84 + r3 * 0.48);
          const sy = baseDiam * hTier;
          const sp = this.projectPointCoarse(cx, cz);
          const rotY = hash01(seedIdx * 17.9) * Math.PI * 2;
          tryAddInto(magmaCanyonPlacements, false, cx, cz, sx, sy, sz, rotY, seedIdx, sp.sample.y, 0.76, 0.38, 8.0, true, 'fill');
        }

        // 20% glowing cyan Diamond_for_Ares IV contrast accents bursting from the red canyon floor near the road
        const stepCrystal = Math.max(9, Math.floor(this.samples.length / 24));
        for (let si = 4; si < this.samples.length; si += stepCrystal) {
          seedIdx++;
          const s = this.samples[si];
          const side = (seedIdx % 2 === 0 ? 1 : -1) as -1 | 1;
          const r1 = hash01(seedIdx * 6.7);
          const r2 = hash01(seedIdx * 11.9);
          const r3 = hash01(seedIdx * 15.1);
          const baseDiam = 32 + r1 * 48;
          const sx = baseDiam * (0.82 + r2 * 0.42);
          const sz = baseDiam * (0.82 + r3 * 0.42);
          const sy = baseDiam * (0.88 + r1 * 0.78);
          const maxR = Math.max(sx, sz) * 0.5;
          const offset = s.halfWidth + maxR * 0.85 + 8 + r2 * 26;
          const cx = s.x + s.nx * side * offset;
          const cz = s.z + s.nz * side * offset;
          const towardRoad = Math.atan2(s.x - cx, s.z - cz);
          const rotY = towardRoad + (hash01(seedIdx * 19.1) - 0.5) * 2.6;
          tryAddInto(diamondCanyonPlacements, true, cx, cz, sx, sy, sz, rotY, seedIdx, s.y, 0.62, 0.7, 2.0);
        }
      } else {
        const targetPlacements = isDenseGlaciusCrystal ? diamondCanyonPlacements : magmaCanyonPlacements;
        const activeHeightTiers = isDenseGlaciusCrystal ? diamondHeightTiers : magmaHeightTiers;
        // Tier 1: Tightly interlocking inner canyon walls hugging both sides of the entire track (zero gaps!)
        const stepInner = Math.max(5, Math.floor(this.samples.length / (isDenseGlaciusCrystal ? 44 : 46)));
        for (const side of [-1, 1] as const) {
          for (let si = side === 1 ? 0 : Math.floor(stepInner * 0.5); si < this.samples.length; si += stepInner) {
            seedIdx++;
            const s = this.samples[si];
            const r1 = hash01(seedIdx * 3.1);
            const r2 = hash01(seedIdx * 5.9);
            const r3 = hash01(seedIdx * 8.3);
            const hTier = activeHeightTiers[seedIdx % activeHeightTiers.length];
            const baseDiam = isDenseGlaciusCrystal ? 135 + r1 * 95 : 185 + r1 * 115;
            // Independent width, depth, and height so NO two formations ever look like clones
            const sx = baseDiam * (0.82 + r2 * 0.56);
            const sz = baseDiam * (0.82 + r3 * 0.54);
            const sy = baseDiam * hTier * (isDenseGlaciusCrystal ? 0.96 + r1 * 0.34 : 0.9 + r1 * 0.28);
            const maxR = Math.max(sx, sz) * 0.5;
            // Pull formations right up flush against the road shoulder
            const offset = s.halfWidth + maxR * (isDenseGlaciusCrystal ? 0.7 : 0.72) + r2 * 10;
            const cx = s.x + s.nx * side * offset;
            const cz = s.z + s.nz * side * offset;
            const towardRoad = Math.atan2(s.x - cx, s.z - cz);
            const rotY = towardRoad + (hash01(seedIdx * 7.7) - 0.5) * (isDenseGlaciusCrystal ? 2.4 : 1.45);
            tryAddInto(
              targetPlacements,
              isDenseGlaciusCrystal,
              cx,
              cz,
              sx,
              sy,
              sz,
              rotY,
              seedIdx,
              s.y,
              isDenseGlaciusCrystal ? 0.68 : 0.66,
              isDenseGlaciusCrystal ? 0.3 : 0.28,
              0,
              !isDenseGlaciusCrystal,
              'inner',
            );
          }
        }

        // Tier 2: Colossal overlapping outer rim mega-formations that frame jumps & mirror the sky horizon
        const stepOuter = Math.max(8, Math.floor(this.samples.length / (isDenseGlaciusCrystal ? 26 : 28)));
        for (const side of [-1, 1] as const) {
          for (let si = side === 1 ? 0 : Math.floor(stepOuter * 0.5); si < this.samples.length; si += stepOuter) {
            seedIdx++;
            const s = this.samples[si];
            const r1 = hash01(seedIdx * 4.7);
            const r2 = hash01(seedIdx * 6.3);
            const r3 = hash01(seedIdx * 9.7);
            const hTier = activeHeightTiers[(seedIdx + 3) % activeHeightTiers.length];
            const baseDiam = isDenseGlaciusCrystal ? 225 + r1 * 145 : 290 + r1 * 170;
            const sx = baseDiam * (0.86 + r2 * 0.52);
            const sz = baseDiam * (0.84 + r3 * 0.48);
            const sy = baseDiam * Math.max(0.92, hTier) * (isDenseGlaciusCrystal ? 1.06 + r2 * 0.38 : 1.02 + r2 * 0.35);
            const maxR = Math.max(sx, sz) * 0.5;
            const offset = s.halfWidth + maxR * 0.94 + (isDenseGlaciusCrystal ? 56 : 62) + r1 * 48;
            const cx = s.x + s.nx * side * offset;
            const cz = s.z + s.nz * side * offset;
            const towardRoad = Math.atan2(s.x - cx, s.z - cz);
            const rotY = towardRoad + (hash01(seedIdx * 11.3) - 0.5) * 2.4;
            tryAddInto(
              targetPlacements,
              isDenseGlaciusCrystal,
              cx,
              cz,
              sx,
              sy,
              sz,
              rotY,
              seedIdx,
              s.y,
              0.72,
              0.32,
              isDenseGlaciusCrystal ? 18.0 : -16.0,
              !isDenseGlaciusCrystal,
              'outer',
            );
          }
        }

        // Tier 3: Dense interior valley & behind-shortcut gap-fillers so NO empty flat floor peeks through
        const fillCount = isDenseGlaciusCrystal ? 82 : 88;
        for (let i = 0; i < fillCount; i++) {
          seedIdx++;
          const ang = (i * 2.39996) % (Math.PI * 2);
          const rad = 35 + hash01(seedIdx * 13.7) * 520 * this.worldScale;
          const cx = Math.cos(ang) * rad;
          const cz = Math.sin(ang) * rad;
          const r1 = hash01(seedIdx * 9.1);
          const r2 = hash01(seedIdx * 14.3);
          const r3 = hash01(seedIdx * 18.7);
          const hTier = activeHeightTiers[(seedIdx + 5) % activeHeightTiers.length];
          const baseDiam = isDenseGlaciusCrystal ? 140 + r1 * 125 : 175 + r1 * 145;
          const sx = baseDiam * (0.82 + r2 * 0.56);
          const sz = baseDiam * (0.82 + r3 * 0.52);
          const sy = baseDiam * hTier;
          const sp = this.projectPointCoarse(cx, cz);
          const rotY = hash01(seedIdx * 17.9) * Math.PI * 2;
          tryAddInto(
            targetPlacements,
            isDenseGlaciusCrystal,
            cx,
            cz,
            sx,
            sy,
            sz,
            rotY,
            seedIdx,
            sp.sample.y,
            0.74,
            0.34,
            isDenseGlaciusCrystal ? 10.0 : -4.0,
            !isDenseGlaciusCrystal,
            'fill',
          );
        }
      }
    }
    const marsBiodomePlaced: Array<{ x: number; z: number; r: number }> = [];
    while (!isDenseMagmaCanyon && !isDenseGlaciusCrystal && !isOlympusHybrid && placed < targetCount && attempts < maxAttempts) {
      attempts++;
      const angle = (attempts * 2.39996) % (Math.PI * 2);
      const dist = (46 + ((attempts * 29) % 256)) * this.worldScale;
      const px = Math.cos(angle) * dist;
      const pz = Math.sin(angle) * dist;

      let propRadius = isCity ? 8.2 : isForest ? 4.2 : isDesert ? 3.8 : 5.2;
      let propHeight = 16;
      if (isKronos) {
        propRadius = 15.0;
        propHeight = 42 + (placed % 4) * 10;
      } else if (isFrost) {
        propHeight = placed % 3 === 0 ? 19 + (placed % 4) * 3.5 : 13.5;
        propRadius = placed % 3 === 0 ? 4.6 : 4.0;
      } else if (isCity) {
        propHeight = 42 + (placed % 5) * 14;
      } else if (isLuna || isVolcano) {
        const isLunaLargeProp =
          isLuna &&
          (envBiome === 'crater_colony' ||
            envBiome === 'orbital_ring' ||
            envBiome === 'helium_mines' ||
            envBiome === 'polar_ice' ||
            envBiome === 'spaceport_dock' ||
            envBiome === 'mare_dunes');
        const isBiodomeBiome =
          isVolcano &&
          (envBiome === 'mars_biodomes' ||
            envBiome === 'mars_elevator' ||
            envBiome === 'mars_polar');
        const isForgeSpire = isVolcano && envBiome === 'mars_forge' && placed % 3 === 1;
        const isVolcanoCone =
          isVolcano &&
          ((envBiome === 'mars_volcano' && placed % 3 === 0) ||
            (envBiome === 'mars_rift' && placed % 3 === 1));
        const isMarsMesa =
          isVolcano &&
          (envBiome === 'mars_biodomes' ||
            envBiome === 'mars_rift' ||
            envBiome === 'mars_polar') &&
          placed % 3 === 2;
        propRadius = isBiodomeBiome
          ? 38.0
          : isVolcanoCone
          ? 36.0
          : isMarsMesa
          ? 32.0
          : isForgeSpire
          ? 32.0
          : isLunaLargeProp
          ? 30.0
          : 8.4;
        propHeight =
          envBiome === 'mars_elevator'
            ? 76.0
            : isForgeSpire
            ? 62.0
            : isVolcanoCone
            ? 34.0
            : isMarsMesa
            ? 22.0
            : isBiodomeBiome
            ? 38.0
            : isLunaLargeProp
            ? 36.0
            : 22 + (placed % 5) * 5.0;
      } else {
        propHeight = 13 + (placed % 6) * 4.5;
      }

      const proj = this.projectDrivingSurface(px, pz);
      const minClearance = proj.sample.halfWidth + (isKronos ? 34.0 : isCity || isLuna || isVolcano ? 22.0 : 15.0) + propRadius;
      if (proj.distSq < minClearance * minClearance) continue;

      const baseY = isKronos ? proj.sample.y - 26 + ((placed % 5) * 9) : this.getTerrainFloorAt(px, pz, proj) - 0.6;
      let prop: THREE.Group;

      if (isLuna) {
        const sc = 0.88 + (placed % 4) * 0.16;
        const willPlaceLunaBiodome =
          (envBiome === 'crater_colony' && placed % 3 === 0) ||
          (envBiome === 'orbital_ring' && placed % 3 === 1) ||
          (envBiome === 'helium_mines' && placed % 3 === 2) ||
          (envBiome === 'polar_ice' && placed % 3 === 1) ||
          (envBiome === 'mare_dunes' && placed % 4 === 0);
        if (willPlaceLunaBiodome) {
          const domeR = 34.0 * sc;
          let overlaps = false;
          for (let bi = 0; bi < marsBiodomePlaced.length; bi++) {
            const b = marsBiodomePlaced[bi];
            const minGap = b.r + domeR;
            const dx = px - b.x;
            const dz = pz - b.z;
            if (dx * dx + dz * dz < minGap * minGap) {
              overlaps = true;
              break;
            }
          }
          if (overlaps) continue;
          marsBiodomePlaced.push({ x: px, z: pz, r: domeR });
        }
        if (envBiome === 'crater_colony') {
          prop =
            placed % 3 === 0
              ? buildLunarBiodomeRig(planet.accentHex, sc, placed)
              : placed % 3 === 1
              ? buildLunarRadarDishRig(planet.accentHex, sc * 0.85).group
              : buildLunarHe3SiloRig(planet.accentHex, sc * 0.85, placed);
        } else if (envBiome === 'orbital_ring') {
          prop =
            placed % 3 === 0
              ? buildLunarOrbitalArchRig(planet.accentHex, sc * 0.95)
              : placed % 3 === 1
              ? buildLunarBiodomeRig(planet.accentHex, sc * 0.85, placed)
              : buildLunarRadarDishRig(planet.accentHex, sc * 0.9).group;
        } else if (envBiome === 'helium_mines') {
          prop =
            placed % 3 === 0
              ? buildLunarHe3SiloRig(planet.accentHex, sc, placed)
              : placed % 3 === 1
              ? (() => {
                  const g = buildLunarSpaceportGantryRig(planet.accentHex, sc * 0.85);
                  this.shipAudioAnchors.push({ obj: g, maxRange: 175, gainScale: 0.85 });
                  return g;
                })()
              : buildLunarBiodomeRig(planet.accentHex, sc * 0.72, placed);
        } else if (envBiome === 'polar_ice') {
          prop =
            placed % 3 === 0
              ? buildLunarCryoSpireRig(planet.accentHex, sc * 1.05, placed)
              : placed % 3 === 1
              ? buildLunarBiodomeRig(0x38bdf8, sc * 0.75, placed)
              : buildLunarRadarDishRig(0x22d3ee, sc * 0.8).group;
        } else if (envBiome === 'lava_tubes') {
          prop =
            placed % 3 === 0
              ? buildLunarLavaArchRig(planet.accentHex, sc)
              : placed % 3 === 1
              ? buildLunarHe3SiloRig(planet.accentHex, sc * 0.82, placed)
              : buildLunarCryoSpireRig(planet.accentHex, sc * 0.85, placed);
        } else if (envBiome === 'radar_array') {
          if (placed % 2 === 0) {
            prop = buildLunarRadarDishRig(planet.accentHex, sc * 1.05).group;
          } else {
            prop = buildLunarOrbitalArchRig(planet.accentHex, sc * 0.78);
          }
        } else if (envBiome === 'spaceport_dock') {
          prop =
            placed % 3 === 0
              ? (() => {
                  const g = buildLunarSpaceportGantryRig(planet.accentHex, sc);
                  this.shipAudioAnchors.push({ obj: g, maxRange: 185, gainScale: 0.9 });
                  return g;
                })()
              : placed % 3 === 1
              ? buildLunarHe3SiloRig(planet.accentHex, sc * 0.85, placed)
              : buildLunarOrbitalArchRig(planet.accentHex, sc * 0.85);
        } else {
          // mare_dunes
          if (placed % 4 === 0) {
            prop = buildLunarBiodomeRig(planet.accentHex, sc * 0.85, placed);
          } else if (placed % 4 === 1) {
            prop = buildLunarRadarDishRig(planet.accentHex, sc * 0.85).group;
          } else {
            prop = new THREE.Group();
            const baseRock = new THREE.Mesh(new THREE.DodecahedronGeometry(propRadius * 0.9, 0), rockMat);
            baseRock.scale.set(1.4, 0.52, 1.3);
            baseRock.position.y = 1.6;
            const shard = new THREE.Mesh(new THREE.ConeGeometry(propRadius * 0.45, propHeight * 0.68, 5), rockMat);
            shard.position.set(0.4, propHeight * 0.34, 0);
            shard.rotation.z = 0.18;
            prop.add(baseRock, shard);

            const rotY = placed * 0.9;
            lunarCraterShardPlacements.push({
              x: px,
              y: baseY - 0.5,
              z: pz,
              rotY,
              height: propHeight * 1.05,
              variant: placed,
            });
            prop.position.set(px, baseY, pz);
            prop.rotation.y = rotY;
            lunarCraterShardFallbackHolder.add(prop);
            placed++;
            continue;
          }
        }
        prop.traverse((obj) => {
          if ((obj as THREE.Mesh).isMesh && obj.userData.opticalBeacon) {
            this.blinkingBeacons.push(obj as THREE.Mesh);
          }
        });
      } else if (isVolcano) {
        const sc = 0.92 + (placed % 4) * 0.18;
        const willPlaceBiodome =
          (envBiome === 'mars_biodomes' && (placed % 3 === 0 || placed % 3 === 1)) ||
          (envBiome === 'mars_elevator' && placed % 2 !== 0) ||
          (envBiome === 'mars_polar' && placed % 3 === 1);
        if (willPlaceBiodome) {
          const domeR = 42.0 * sc;
          let overlaps = false;
          for (let bi = 0; bi < marsBiodomePlaced.length; bi++) {
            const b = marsBiodomePlaced[bi];
            const minGap = b.r + domeR;
            const dx = px - b.x;
            const dz = pz - b.z;
            if (dx * dx + dz * dz < minGap * minGap) {
              overlaps = true;
              break;
            }
          }
          if (overlaps) continue;
          marsBiodomePlaced.push({ x: px, z: pz, r: domeR });
        }
        if (envBiome === 'mars_volcano') {
          prop =
            placed % 3 === 0
              ? buildMarsVolcanoConeRig(planet.accentHex, sc * 1.05, placed)
              : placed % 3 === 1
              ? buildMarsSmelterRig(planet.accentHex, sc * 0.92, placed)
              : buildMarsRiftPillarRig(planet.accentHex, sc * 0.95, placed);
        } else if (envBiome === 'mars_biodomes') {
          prop =
            placed % 3 === 0
              ? buildMarsGreenBiodomeRig(planet.accentHex, sc * 1.15, placed)
              : placed % 3 === 1
              ? buildMarsGreenBiodomeRig(0x84cc16, sc * 0.88, placed + 1)
              : buildMarsMesaRig(planet.accentHex, sc * 0.92, Math.floor(placed / 3), planet.groundHex, planet.cliffHex, planet.timeOfDay);
        } else if (envBiome === 'mars_rift') {
          prop =
            placed % 3 === 0
              ? buildMarsRiftPillarRig(planet.accentHex, sc * 1.15, placed)
              : placed % 3 === 1
              ? buildMarsVolcanoConeRig(planet.accentHex, sc * 0.88, placed)
              : buildMarsMesaRig(planet.accentHex, sc * 0.95, Math.floor(placed / 3), planet.groundHex, planet.cliffHex, planet.timeOfDay);
        } else if (envBiome === 'mars_forge') {
          if (placed % 3 === 1) {
            const spire = buildMarsElevatorSpireRig(planet.accentHex, sc * 0.78);
            this.generatorCores.push(spire.core);
            prop = spire.group;
          } else {
            prop =
              placed % 3 === 0
                ? buildMarsSmelterRig(planet.accentHex, sc * 1.08, placed)
                : buildMarsRiftPillarRig(planet.accentHex, sc * 0.88, placed);
          }
        } else if (envBiome === 'mars_elevator') {
          if (placed % 2 === 0) {
            const spire = buildMarsElevatorSpireRig(planet.accentHex, sc * 0.96);
            this.generatorCores.push(spire.core);
            prop = spire.group;
          } else {
            prop = buildMarsGreenBiodomeRig(0x84cc16, sc * 0.9, placed);
          }
        } else if (envBiome === 'mars_polar') {
          prop =
            placed % 3 === 0
              ? buildMarsDryIceSpireRig(planet.accentHex, sc * 1.08, placed)
              : placed % 3 === 1
              ? buildMarsGreenBiodomeRig(0x38bdf8, sc * 0.76, placed)
              : buildMarsMesaRig(planet.accentHex, sc * 0.88, Math.floor(placed / 3), planet.groundHex, planet.cliffHex, planet.timeOfDay);
        } else {
          // mars_dustsea is populated by the dense 2-tier Magma_Canyon_Ares IV corridor builder above
          continue;
        }
        prop.traverse((obj) => {
          if ((obj as THREE.Mesh).isMesh && obj.userData.opticalBeacon) {
            this.blinkingBeacons.push(obj as THREE.Mesh);
          }
        });
      } else if (isKronos) {
        const sc = 1.05 + (placed % 4) * 0.24;
        if (envBiome === 'kronos_citadel') {
          if (placed % 3 === 0) {
            const cit = buildKronosCitadelRig(planet.accentHex, sc * 1.15, placed);
            this.blinkingBeacons.push(cit.beacon);
            prop = cit.group;
          } else if (placed % 3 === 1) {
            prop = buildKronosHyperRailRig(planet.accentHex, sc * 1.05);
          } else {
            prop = buildKronosCruiserRig(planet.accentHex, sc * 1.35);
            this.shipAudioAnchors.push({ obj: prop, maxRange: 195, gainScale: 0.88 });
          }
        } else if (envBiome === 'kronos_rings') {
          prop =
            placed % 3 === 0
              ? buildKronosRingCrystalRig(planet.accentHex, sc * 1.35, placed)
              : placed % 3 === 1
              ? (() => {
                  const c = buildKronosCruiserRig(0x38bdf8, sc * 1.25);
                  this.shipAudioAnchors.push({ obj: c, maxRange: 195, gainScale: 0.88 });
                  return c;
                })()
              : buildKronosHyperRailRig(0x7dd3fc, sc * 0.95);
        } else if (envBiome === 'kronos_storm') {
          if (placed % 2 === 0) {
            const coil = buildKronosStormCoilRig(planet.accentHex, sc * 1.2, placed);
            this.blinkingBeacons.push(coil.beacon);
            prop = coil.group;
          } else {
            const turb = buildKronosStormTurbineRig(planet.accentHex, sc * 1.05);
            this.kronosRotors.push(turb.rotor);
            this.blinkingBeacons.push(turb.beacon);
            prop = turb.group;
          }
        } else if (envBiome === 'kronos_hyperrail') {
          if (placed % 3 === 0) {
            prop = buildKronosHyperRailRig(planet.accentHex, sc * 1.28);
          } else if (placed % 3 === 1) {
            const cit = buildKronosCitadelRig(0xfbbf24, sc * 0.95, placed);
            this.blinkingBeacons.push(cit.beacon);
            prop = cit.group;
          } else {
            prop = buildKronosCruiserRig(0xfde047, sc * 1.2);
            this.shipAudioAnchors.push({ obj: prop, maxRange: 195, gainScale: 0.88 });
          }
        } else if (envBiome === 'kronos_dock') {
          prop =
            placed % 3 === 0
              ? (() => {
                  const y = buildKronosShipyardRig(planet.accentHex, sc * 1.18, placed);
                  this.shipAudioAnchors.push({ obj: y, maxRange: 205, gainScale: 0.95 });
                  return y;
                })()
              : placed % 3 === 1
              ? (() => {
                  const c = buildKronosCruiserRig(0x38bdf8, sc * 1.45);
                  this.shipAudioAnchors.push({ obj: c, maxRange: 205, gainScale: 0.95 });
                  return c;
                })()
              : buildKronosHyperRailRig(planet.accentHex, sc * 0.95);
        } else if (envBiome === 'kronos_prism') {
          prop =
            placed % 3 === 0
              ? buildKronosPrismMonolithRig(planet.accentHex, sc * 1.32, placed)
              : placed % 3 === 1
              ? buildKronosRingCrystalRig(0xe879f9, sc * 1.1, placed)
              : buildKronosHyperRailRig(0xc084fc, sc * 0.92);
        } else if (envBiome === 'kronos_turbine') {
          if (placed % 2 === 0) {
            const turb = buildKronosStormTurbineRig(planet.accentHex, sc * 1.28);
            this.kronosRotors.push(turb.rotor);
            this.blinkingBeacons.push(turb.beacon);
            prop = turb.group;
          } else {
            const coil = buildKronosStormCoilRig(0xfb923c, sc * 1.1, placed);
            this.blinkingBeacons.push(coil.beacon);
            prop = coil.group;
          }
        } else {
          // kronos_voidgate
          if (placed % 3 === 0) {
            const vg = buildKronosVoidGateRig(planet.accentHex, sc * 1.18);
            this.kronosRotors.push(vg.rotor);
            this.blinkingBeacons.push(vg.beacon);
            prop = vg.group;
          } else if (placed % 3 === 1) {
            const cit = buildKronosCitadelRig(0xc084fc, sc * 1.12, placed);
            this.blinkingBeacons.push(cit.beacon);
            prop = cit.group;
          } else {
            const coil = buildKronosStormCoilRig(0xfbbf24, sc * 1.1, placed);
            this.blinkingBeacons.push(coil.beacon);
            prop = coil.group;
          }
        }
      } else if (isCity) {
        const sky = buildSkyscraperRig(
          planet.accentHex,
          isNight,
          placed,
          planet.biomeTheme === 'terra',
        );
        prop = sky.group;
        propHeight = sky.height;
        if (sky.beacon) this.blinkingBeacons.push(sky.beacon);
      } else if (isForest) {
        if (placed % 5 === 0) {
          const monoScale = 0.65;
          const rotY = placed * 0.9;
          prop = buildCliffMonolithRig(planet.cliffHex, planet.groundHex, planet.accentHex, isNight, monoScale, placed);
          cliffMonolithPlacements.push({
            x: px,
            y: baseY - 0.6,
            z: pz,
            rotY,
            height: (14 + (placed % 4) * 5.2) * monoScale * 1.15,
            variant: placed,
          });
          prop.position.set(px, baseY, pz);
          prop.rotation.y = rotY;
          cliffMonolithFallbackHolder.add(prop);
          placed++;
          continue;
        } else {
          const treeScale = 0.95 + (placed % 4) * 0.22;
          const rotY = placed * 0.9;
          pineTreePlacements.push({ x: px, y: baseY, z: pz, rotY, scale: treeScale, snowy: false, variant: placed });
          const fb = buildPineTreeFallbackGroup(false, treeScale, placed);
          fb.position.set(px, baseY, pz);
          fb.rotation.y = rotY;
          pineFallbackHolder.add(fb);
          placed++;
          continue;
        }
      } else if (isDesert) {
        if (placed % 3 === 0) {
          const monoScale = 0.95;
          const rotY = placed * 0.9;
          prop = buildCliffMonolithRig(planet.cliffHex, planet.groundHex, planet.accentHex, isNight, monoScale, placed);
          if (canyonPropPbr) {
            prop.traverse((child) => {
              if ((child as THREE.Mesh).isMesh && !((child as THREE.Mesh).material instanceof THREE.MeshBasicMaterial)) {
                const m = child as THREE.Mesh;
                m.geometry.computeVertexNormals();
                m.material = rockMat;
              }
            });
          }
          cliffMonolithPlacements.push({
            x: px,
            y: baseY - 0.6,
            z: pz,
            rotY,
            height: (14 + (placed % 4) * 5.2) * monoScale * 1.15,
            variant: placed,
          });
          prop.position.set(px, baseY, pz);
          prop.rotation.y = rotY;
          cliffMonolithFallbackHolder.add(prop);
          placed++;
          continue;
        } else {
          if (isSaguaroDunes) {
            if (tryAddSaguaroCactus(px, pz, baseY + 0.6, 12.2, placed + 1, proj.sample.halfWidth + 15.0 + propRadius, 7.5)) {
              placed++;
            }
            continue;
          }
          prop = buildCactusRig(0.95 + (placed % 4) * 0.24, placed);
        }
      } else if (isCliffs && !isVolcano) {
        const monoScale = 1.15 + (placed % 3) * 0.28;
        const rotY = placed * 0.9;
        prop = buildCliffMonolithRig(planet.cliffHex, planet.groundHex, planet.accentHex, isNight, monoScale, placed);
        if (canyonPropPbr) {
          prop.traverse((child) => {
            if ((child as THREE.Mesh).isMesh && !((child as THREE.Mesh).material instanceof THREE.MeshBasicMaterial)) {
              const m = child as THREE.Mesh;
              m.geometry.computeVertexNormals();
              m.material = rockMat;
            }
          });
        }
        cliffMonolithPlacements.push({
          x: px,
          y: baseY - 0.6,
          z: pz,
          rotY,
          height: (14 + (placed % 4) * 5.2) * monoScale * 1.18,
          variant: placed,
        });
        prop.position.set(px, baseY, pz);
        prop.rotation.y = rotY;
        cliffMonolithFallbackHolder.add(prop);
        placed++;
        continue;
      } else if (isFrost) {
        if (placed % 3 === 0) {
          prop = new THREE.Group();
          const plinth = new THREE.Mesh(new THREE.DodecahedronGeometry(propRadius * 0.72, 0), rockMat);
          plinth.scale.set(1.2, 0.5, 1.2);
          plinth.position.y = 1.2;
          prop.add(plinth);
          [
            [0, 0, 1.0, 0],
            [1.6, 0.8, 0.65, 0.22],
            [-1.4, -0.7, 0.55, -0.25],
          ].forEach(([cx, cz, sc, tilt]) => {
            const spire = new THREE.Mesh(new THREE.ConeGeometry(2.6 * sc, propHeight * sc, 5), trimMat);
            spire.position.set(cx, (propHeight * sc) * 0.5, cz);
            spire.rotation.z = tilt;
            prop.add(spire);
          });
          const rotY = placed * 0.9;
          glacialIceSpirePlacements.push({
            x: px,
            y: baseY - 0.5,
            z: pz,
            rotY,
            height: propHeight * 1.15,
            variant: placed,
          });
          prop.position.set(px, baseY, pz);
          prop.rotation.y = rotY;
          glacialIceSpireFallbackHolder.add(prop);
          placed++;
          continue;
        } else {
          const treeScale = 1.0 + (placed % 4) * 0.2;
          const rotY = placed * 0.9;
          pineTreePlacements.push({ x: px, y: baseY, z: pz, rotY, scale: treeScale, snowy: true, variant: placed });
          const fb = buildPineTreeFallbackGroup(true, treeScale, placed);
          fb.position.set(px, baseY, pz);
          fb.rotation.y = rotY;
          pineFallbackHolder.add(fb);
          placed++;
          continue;
        }
      } else {
        prop = new THREE.Group();
        const lowerShelf = new THREE.Mesh(new THREE.DodecahedronGeometry(propRadius * 0.85, 0), rockMat);
        lowerShelf.scale.set(1.25, 0.65, 1.15);
        lowerShelf.position.set(0, propHeight * 0.22, 0);

        const mainSpire = new THREE.Mesh(
          new THREE.CylinderGeometry(propRadius * 0.42, propRadius * 0.78, propHeight * 0.78, 7),
          rockMat,
        );
        mainSpire.position.set(0, propHeight * 0.44, 0);

        const capCrown = new THREE.Mesh(new THREE.DodecahedronGeometry(propRadius * 0.54, 0), trimMat);
        capCrown.scale.set(1.1, 0.52, 1.1);
        capCrown.position.set(0, propHeight * 0.86, 0);

        const sideBoulder = new THREE.Mesh(new THREE.DodecahedronGeometry(propRadius * 0.48, 0), rockMat);
        sideBoulder.position.set(propRadius * 0.72, propRadius * 0.35, 0.4);
        prop.add(lowerShelf, mainSpire, capCrown, sideBoulder);

        const rotY = placed * 0.9;
        cappedSpirePlacements.push({
          x: px,
          y: baseY - 0.6,
          z: pz,
          rotY,
          height: propHeight * 1.12,
          variant: placed,
        });
        prop.position.set(px, baseY, pz);
        prop.rotation.y = rotY;
        cappedSpireFallbackHolder.add(prop);
        placed++;
        continue;
      }

      prop.position.set(px, baseY, pz);
      prop.rotation.y = isCity ? Math.round((placed % 4) * 0.5) * Math.PI : placed * 0.9;
      this.group.add(prop);
      this.registerOccluder(prop, px, baseY, baseY + propHeight, pz, propRadius);
      // Ground EVERY non-Kronos landmark (biodomes, silos, radars, smelters, gantries, skyscrapers, mesas)
      // with adaptive retaining plinth + 360° 2K PBR talus embankment that auto-refits when GLB loads!
      if (!isKronos && this.foundations) {
        this.foundations.registerProp(prop, {
          tier: 'structure',
          padMargin: Math.min(4.2, Math.max(1.4, propRadius * 0.08)),
          alwaysBuildPad: isVolcano || isLuna || isCity,
          label: `landmark_${envBiome}`,
        });
      }
      placed++;
    }

    // Scenic Alpine Roadside Pine Groves (frost/forest) + curated urban park & ridge pines on Terra tracks
    // (0 extra draw calls — every tree shares the single cached InstancedMesh batch!)
    const isTerraNonAlpine = planet.biomeTheme === 'terra' && !isFrost && !isForest;
    const isPineHollowHills = planet.id === 'pine_hollow' || planet.id === 'mist_timberline';
    if ((isFrost || isForest || isTerraNonAlpine) && !isDenseGlaciusCrystal) {
      const sampleStep = isPineHollowHills
        ? Math.max(5, Math.floor(this.samples.length / 98))
        : isFrost || isForest
        ? Math.max(8, Math.floor(this.samples.length / 68))
        : isCity
        ? Math.max(12, Math.floor(this.samples.length / 32))
        : Math.max(14, Math.floor(this.samples.length / 26));
      let groveIdx = 0;
      for (let si = 6; si < this.samples.length - 6; si += sampleStep) {
        const s = this.samples[si];
        // Skip tight start-line arch clearance
        if (s.t < 0.03 || s.t > 0.97) continue;
        // Skip Route-Changer shortcut entrances so sightlines stay clean
        if (this.shortcuts.some((sc) => Math.abs(sc.tEntry - s.t) < 0.025)) continue;

        for (const side of [-1, 1] as const) {
          groveIdx++;
          const jitter = Math.sin(si * 12.9898 + side * 78.233) * 43758.5453;
          const rand01 = jitter - Math.floor(jitter);
          const skipChance = isPineHollowHills ? 0.05 : isFrost || isForest ? 0.14 : isCity ? 0.42 : 0.34;
          if (rand01 < skipChance) continue;

          const clusterCount =
            isPineHollowHills
              ? rand01 > 0.62
                ? 4
                : rand01 > 0.28
                ? 3
                : 2
              : isFrost || isForest
              ? rand01 > 0.68
                ? 3
                : rand01 > 0.36
                ? 2
                : 1
              : rand01 > 0.72
              ? 2
              : 1;
          for (let ci = 0; ci < clusterCount; ci++) {
            const h2 = Math.sin((groveIdx * 7 + ci * 13) * 41.31) * 19423.17;
            const r2 = h2 - Math.floor(h2);
            const h3 = Math.sin((groveIdx * 11 + ci * 29) * 17.73) * 28411.91;
            const r3 = h3 - Math.floor(h3);

            const lateralOffset = isCity
              ? s.halfWidth + 5.8 + ci * 4.2 + r2 * 5.6
              : isPineHollowHills
              ? s.halfWidth + 7.2 + ci * 9.5 + r2 * 14.5
              : s.halfWidth + 7.5 + ci * 6.8 + r2 * 10.5;
            const alongShift = (r3 - 0.5) * (isCity ? 9.5 : 14.0);
            const px = s.x + s.nx * side * lateralOffset + s.tx * alongShift;
            const pz = s.z + s.nz * side * lateralOffset + s.tz * alongShift;

            const proj = this.projectDrivingSurface(px, pz);
            const minRoadClear = proj.sample.halfWidth + (isCity ? 5.1 : 6.4);
            if (proj.distSq < minRoadClear * minRoadClear) continue;

            // Keep urban/roadside pines outside building & cliff footprints
            if (isCity) {
              let blockedByProp = false;
              for (let oi = 0; oi < this.occluders.length; oi++) {
                const oc = this.occluders[oi];
                const minD = oc.radius + 3.2;
                const dx = px - oc.x;
                const dz = pz - oc.z;
                if (dx * dx + dz * dz < minD * minD) {
                  blockedByProp = true;
                  break;
                }
              }
              if (blockedByProp) continue;
            }

            const baseY = this.getTerrainFloorAt(px, pz, proj) - 0.75;
            // Urban boulevard pines are sleek & sculptural; alpine slope pines tower higher
            const treeScale = isCity
              ? 0.68 + ci * 0.12 + r2 * 0.36
              : 0.82 + ci * 0.16 + r2 * 0.58;
            const rotY = r3 * Math.PI * 2;
            const variant = groveIdx * 3 + ci;

            if (isSaguaroDunes) {
              tryAddSaguaroCactus(
                px,
                pz,
                baseY + 0.75,
                10.6 + ci * 1.4,
                variant + 300,
                proj.sample.halfWidth + 6.4,
                5.8,
              );
              continue;
            }

            pineTreePlacements.push({
              x: px,
              y: baseY,
              z: pz,
              rotY,
              scale: treeScale,
              snowy: isFrost,
              variant,
            });
            const fb = buildPineTreeFallbackGroup(isFrost, treeScale, variant);
            fb.position.set(px, baseY, pz);
            fb.rotation.y = rotY;
            pineFallbackHolder.add(fb);
          }
        }
      }
    }

    // Curated scenic alpine village clusters using Home white 5 day GLB strictly on Terra Prime winter maps
    // (1 single InstancedMesh draw call; overlapping pine trees are relocated right beside the houses!)
    const isTerraWinter = (planet.worldId ?? 'terra_prime') === 'terra_prime' && isFrost;
    if (isTerraWinter) {
      const whiteHousePlacements: Array<{
        x: number;
        y: number;
        z: number;
        rotY: number;
        scale: number;
        radius: number;
      }> = [];
      const maxWhiteHouses = 16;
      const anchorTs = [0.09, 0.21, 0.34, 0.48, 0.62, 0.76, 0.88];

      for (let ai = 0; ai < anchorTs.length && whiteHousePlacements.length < maxWhiteHouses; ai++) {
        const baseT = anchorTs[ai];
        const centerIdx = Math.floor(baseT * this.samples.length) % this.samples.length;
        const sBase = this.samples[centerIdx];
        if (sBase.t < 0.05 || sBase.t > 0.95) continue;
        if (this.shortcuts.some((sc) => Math.abs(sc.tEntry - sBase.t) < 0.035 || Math.abs(sc.tExit - sBase.t) < 0.035)) {
          continue;
        }
        if (this.ramps.some((r) => Math.abs(r.t - sBase.t) < 0.035)) continue;

        const preferredSide: -1 | 1 = ai % 2 === 0 ? 1 : -1;
        for (const side of [preferredSide, (preferredSide * -1) as -1 | 1]) {
          if (whiteHousePlacements.length >= maxWhiteHouses) break;
          let placedInCluster = 0;
          const slots = [-24, 0, 24];
          for (let si = 0; si < slots.length && placedInCluster < 2 && whiteHousePlacements.length < maxWhiteHouses; si++) {
            const along = slots[si];
            const hash = Math.sin((ai * 19 + si * 37 + (side > 0 ? 5 : 13)) * 23.17) * 43758.5453;
            const r01 = hash - Math.floor(hash);
            const hScale = 0.84 + r01 * 0.3;
            const houseRadius = 11.4 * hScale;
            const lateral = sBase.halfWidth + 14.5 + (si === 1 ? 3.5 : 0) + r01 * 5.0;

            const hx = sBase.x + sBase.nx * side * lateral + sBase.tx * along;
            const hz = sBase.z + sBase.nz * side * lateral + sBase.tz * along;

            const proj = this.projectDrivingSurface(hx, hz);
            const minRoadClear = proj.sample.halfWidth + houseRadius + 4.2;
            if (proj.distSq < minRoadClear * minRoadClear) continue;

            // Keep clear of previously placed white houses
            let blocked = false;
            for (let wi = 0; wi < whiteHousePlacements.length; wi++) {
              const w = whiteHousePlacements[wi];
              const minD = w.radius + houseRadius + 3.2;
              const dx = hx - w.x;
              const dz = hz - w.z;
              if (dx * dx + dz * dz < minD * minD) {
                blocked = true;
                break;
              }
            }
            if (blocked) continue;

            // Keep clear of existing rock/landmark occluders
            for (let oi = 0; oi < this.occluders.length; oi++) {
              const oc = this.occluders[oi];
              const minD = oc.radius + houseRadius + 1.5;
              const dx = hx - oc.x;
              const dz = hz - oc.z;
              if (dx * dx + dz * dz < minD * minD) {
                blocked = true;
                break;
              }
            }
            if (blocked) continue;

            const baseY = this.getTerrainFloorAt(hx, hz, proj) - 1.25;
            const roadYaw = Math.atan2(sBase.tx, sBase.tz);
            const rotY = roadYaw + (side === -1 ? Math.PI * 0.5 : -Math.PI * 0.5) + (r01 - 0.5) * 0.16;

            whiteHousePlacements.push({
              x: hx,
              y: baseY,
              z: hz,
              rotY,
              scale: hScale,
              radius: houseRadius,
            });
            placedInCluster++;
          }
          if (placedInCluster > 0) break; // keep clusters focused & alternating left/right along the lap
        }
      }

      if (whiteHousePlacements.length > 0) {
        // Relocate any overlapping pine trees right beside the white houses (keeps every tree framing the town!)
        for (let ti = 0; ti < pineTreePlacements.length; ti++) {
          const p = pineTreePlacements[ti];
          let hitHouse: (typeof whiteHousePlacements)[number] | null = null;
          for (let wi = 0; wi < whiteHousePlacements.length; wi++) {
            const h = whiteHousePlacements[wi];
            const minClear = h.radius + 3.4;
            const dx = p.x - h.x;
            const dz = p.z - h.z;
            if (dx * dx + dz * dz < minClear * minClear) {
              hitHouse = h;
              break;
            }
          }
          if (!hitHouse) continue;

          const baseAngle = Math.atan2(p.z - hitHouse.z, p.x - hitHouse.x);
          let relocated = false;
          for (const extra of [4.8, 7.6, 10.6]) {
            if (relocated) break;
            const rad = hitHouse.radius + extra;
            for (let k = 0; k < 8; k++) {
              const ang = baseAngle + k * (Math.PI / 4);
              const nx = hitHouse.x + Math.cos(ang) * rad;
              const nz = hitHouse.z + Math.sin(ang) * rad;
              const nProj = this.projectDrivingSurface(nx, nz);
              const minRoad = nProj.sample.halfWidth + 5.8;
              if (nProj.distSq < minRoad * minRoad) continue;
              let hitsAnyHouse = false;
              for (let wi = 0; wi < whiteHousePlacements.length; wi++) {
                const other = whiteHousePlacements[wi];
                const dClear = other.radius + 3.0;
                const ddx = nx - other.x;
                const ddz = nz - other.z;
                if (ddx * ddx + ddz * ddz < dClear * dClear) {
                  hitsAnyHouse = true;
                  break;
                }
              }
              if (hitsAnyHouse) continue;
              p.x = nx;
              p.z = nz;
              p.y = this.getTerrainFloorAt(nx, nz, nProj) - 0.75;
              const fb = pineFallbackHolder.children[ti];
              if (fb) fb.position.set(p.x, p.y, p.z);
              relocated = true;
              break;
            }
          }
          if (!relocated) {
            p.scale = 0.001;
            const fb = pineFallbackHolder.children[ti];
            if (fb) fb.visible = false;
          }
        }

        void loadWhiteDayHouseTemplate().then((parts) => {
          if (!parts || this.disposed) return;
          const count = whiteHousePlacements.length;
          const instGroup = new THREE.Group();
          instGroup.name = 'instanced_terra_winter_white_houses';
          const houseMat = new THREE.Matrix4();
          const partMat = new THREE.Matrix4();
          const quat = new THREE.Quaternion();
          const pos = new THREE.Vector3();
          const scl = new THREE.Vector3();
          const upAxis = new THREE.Vector3(0, 1, 0);

          for (const part of parts) {
            const inst = new THREE.InstancedMesh(part.geometry, part.material, count);
            inst.castShadow = false;
            inst.receiveShadow = true;
            inst.frustumCulled = true;
            inst.matrixAutoUpdate = false;
            inst.userData.sharedGeometry = true;
            inst.userData.sharedMaterial = true;

            for (let i = 0; i < count; i++) {
              const h = whiteHousePlacements[i];
              pos.set(h.x, h.y, h.z);
              quat.setFromAxisAngle(upAxis, h.rotY);
              scl.setScalar(h.scale);
              houseMat.compose(pos, quat, scl);
              partMat.multiplyMatrices(houseMat, part.localMatrix);
              inst.setMatrixAt(i, partMat);
            }
            inst.instanceMatrix.needsUpdate = true;
            inst.computeBoundingSphere();
            inst.updateMatrix();
            instGroup.add(inst);
          }

          this.group.add(instGroup);
        });
      }
    }

    if (pineTreePlacements.length > 0) {
      void loadPineTreeTemplate().then((parts) => {
        if (!parts || this.disposed) return;
        const count = pineTreePlacements.length;
        const instGroup = new THREE.Group();
        instGroup.name = 'instanced_pine_trees';
        const treeMat = new THREE.Matrix4();
        const partMat = new THREE.Matrix4();
        const quat = new THREE.Quaternion();
        const pos = new THREE.Vector3();
        const scl = new THREE.Vector3();
        const upAxis = new THREE.Vector3(0, 1, 0);
        const tint = new THREE.Color();

        for (const part of parts) {
          const inst = new THREE.InstancedMesh(part.geometry, part.material, count);
          inst.castShadow = false;
          inst.receiveShadow = false;
          inst.frustumCulled = true;
          inst.matrixAutoUpdate = false;
          inst.userData.sharedGeometry = true;
          inst.userData.sharedMaterial = true;

          for (let i = 0; i < count; i++) {
            const p = pineTreePlacements[i];
            pos.set(p.x, p.y, p.z);
            quat.setFromAxisAngle(upAxis, p.rotY);
            scl.setScalar(p.scale);
            treeMat.compose(pos, quat, scl);
            partMat.multiplyMatrices(treeMat, part.localMatrix);
            inst.setMatrixAt(i, partMat);

            if (part.isLeaves) {
              const v = (p.variant % 5) * 0.04;
              if (p.snowy) {
                tint.setRGB(0.86 + v, 0.94 + v * 0.5, 1.04);
              } else {
                tint.setRGB(0.88 + v, 0.96 + v * 0.4, 0.88 + v * 0.4);
              }
              inst.setColorAt(i, tint);
            }
          }
          inst.instanceMatrix.needsUpdate = true;
          if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
          inst.computeBoundingSphere();
          inst.updateMatrix();
          instGroup.add(inst);
        }

        this.group.remove(pineFallbackHolder);
        this.group.add(instGroup);
      });
    }

    if (magmaCanyonPlacements.length > 0) {
      void loadMagmaCanyonAresTemplate().then((parts) => {
        if (!parts || this.disposed) return;
        const count = magmaCanyonPlacements.length;
        const instGroup = new THREE.Group();
        instGroup.name = 'instanced_mars_magma_canyon';
        const rockMat4 = new THREE.Matrix4();
        const partMat = new THREE.Matrix4();
        const quat = new THREE.Quaternion();
        const euler = new THREE.Euler(0, 0, 0, 'YXZ');
        const pos = new THREE.Vector3();
        const scl = new THREE.Vector3();
        const tint = new THREE.Color();

        for (const part of parts) {
          const inst = new THREE.InstancedMesh(part.geometry, part.material, count);
          inst.castShadow = false;
          inst.receiveShadow = true;
          inst.frustumCulled = true;
          inst.matrixAutoUpdate = false;
          inst.userData.sharedGeometry = true;
          inst.userData.sharedMaterial = true;

          for (let i = 0; i < count; i++) {
            const p = magmaCanyonPlacements[i];
            pos.set(p.x, p.y, p.z);
            euler.set(p.rotX, p.rotY, p.rotZ);
            quat.setFromEuler(euler);
            scl.set(p.sx, p.sy, p.sz);
            rockMat4.compose(pos, quat, scl);
            partMat.multiplyMatrices(rockMat4, part.localMatrix);
            inst.setMatrixAt(i, partMat);

            // Varied geological rock shading across warm crimson, dark basalt, and ember-lit sandstone
            const tone = ((p.variant * 37) % 11) / 10;
            const shift = (tone - 0.5) * 0.28;
            tint.setRGB(
              Math.min(1.18, Math.max(0.76, 1.0 + shift)),
              Math.min(1.1, Math.max(0.68, 0.9 + shift * 0.85)),
              Math.min(1.06, Math.max(0.64, 0.85 + shift * 0.7)),
            );
            inst.setColorAt(i, tint);
          }
          inst.instanceMatrix.needsUpdate = true;
          if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
          inst.computeBoundingSphere();
          inst.updateMatrix();
          instGroup.add(inst);
        }

        this.group.add(instGroup);
      });
    }

    if (flatTopMesaPlacements.length > 0) {
      const preferMesaPbr = getActiveGraphicsSettings().overpassMode === 'pbr_glb';
      void loadMarsFlatTopMesaTemplate(preferMesaPbr).then((parts) => {
        if (!parts || this.disposed) return;
        const count = flatTopMesaPlacements.length;
        const instGroup = new THREE.Group();
        instGroup.name = 'instanced_mars_flat_top_mesas';
        const rockMat4 = new THREE.Matrix4();
        const partMat = new THREE.Matrix4();
        const quat = new THREE.Quaternion();
        const euler = new THREE.Euler(0, 0, 0, 'YXZ');
        const pos = new THREE.Vector3();
        const scl = new THREE.Vector3();
        const tint = new THREE.Color();

        const mesaBaseTint = computeMarsMesaTint(planet.groundHex, planet.cliffHex, planet.timeOfDay);
        for (const part of parts) {
          const inst = new THREE.InstancedMesh(part.geometry, part.material, count);
          inst.castShadow = false;
          inst.receiveShadow = true;
          inst.frustumCulled = true;
          inst.matrixAutoUpdate = false;
          inst.userData.sharedGeometry = true;
          inst.userData.sharedMaterial = true;

          for (let i = 0; i < count; i++) {
            const p = flatTopMesaPlacements[i];
            pos.set(p.x, p.y, p.z);
            euler.set(p.rotX, p.rotY, p.rotZ);
            quat.setFromEuler(euler);
            scl.set(p.sx, p.sy, p.sz);
            rockMat4.compose(pos, quat, scl);
            partMat.multiplyMatrices(rockMat4, part.localMatrix);
            inst.setMatrixAt(i, partMat);

            // Harmonize each mesa to this planet's canyon palette with subtle strata variation
            const tone = ((p.variant * 37 + 5) % 11) / 10;
            const shift = (tone - 0.5) * 0.24;
            tint.setRGB(
              Math.min(1.16, Math.max(0.76, 1.0 + shift)),
              Math.min(1.08, Math.max(0.7, 0.94 + shift * 0.85)),
              Math.min(1.04, Math.max(0.66, 0.9 + shift * 0.72)),
              THREE.SRGBColorSpace,
            );
            tint.multiply(mesaBaseTint);
            inst.setColorAt(i, tint);
          }
          inst.instanceMatrix.needsUpdate = true;
          if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
          inst.computeBoundingSphere();
          inst.updateMatrix();
          instGroup.add(inst);
        }

        this.group.add(instGroup);
      });
    }

    if (diamondCanyonPlacements.length > 0) {
      // Register glowing crystal clusters as lens flyby light nodes (synchronously so zero frame delay)
      const crystalHex = isOlympusHybrid ? 0x5eead4 : 0x7dd3fc;
      for (let i = 0; i < diamondCanyonPlacements.length; i += 2) {
        const p = diamondCanyonPlacements[i];
        this.lensLightNodes.push({
          x: p.x,
          y: p.y + Math.min(18, p.sy * 0.25),
          z: p.z,
          color: crystalHex,
          radius: Math.max(46, Math.min(72, Math.max(p.sx, p.sz) * 0.6 + 26)),
          strength: 0.82,
        });
      }
      void loadDiamondOreAresTemplate().then((parts) => {
        if (!parts || this.disposed) return;
        const count = diamondCanyonPlacements.length;
        const instGroup = new THREE.Group();
        instGroup.name = 'instanced_mars_diamond_canyon';
        const rockMat4 = new THREE.Matrix4();
        const partMat = new THREE.Matrix4();
        const quat = new THREE.Quaternion();
        const euler = new THREE.Euler(0, 0, 0, 'YXZ');
        const pos = new THREE.Vector3();
        const scl = new THREE.Vector3();
        const tint = new THREE.Color();

        for (const part of parts) {
          // Match Olympus Caldera's diamond ore crystals to the muted seafoam-jade / dusty turquoise crystals in ares_crystal_canyon.jpg
          let crystalMat: THREE.Material = part.material;
          let isClonedMat = false;
          if (isOlympusHybrid && part.material instanceof THREE.MeshStandardMaterial) {
            const m = part.material.clone();
            m.color.setHex(0xb8cabf);
            m.emissive.setHex(0x4cb8a0);
            m.emissiveIntensity = 0.28;
            m.roughness = 0.72;
            m.metalness = 0.08;
            m.envMapIntensity = 0.34;
            m.fog = true;
            m.needsUpdate = true;
            crystalMat = m;
            isClonedMat = true;
          }
          const inst = new THREE.InstancedMesh(part.geometry, crystalMat, count);
          inst.castShadow = false;
          inst.receiveShadow = true;
          inst.frustumCulled = true;
          inst.matrixAutoUpdate = false;
          inst.userData.sharedGeometry = true;
          inst.userData.sharedMaterial = !isClonedMat;

          for (let i = 0; i < count; i++) {
            const p = diamondCanyonPlacements[i];
            pos.set(p.x, p.y, p.z);
            euler.set(p.rotX, p.rotY, p.rotZ);
            quat.setFromEuler(euler);
            scl.set(p.sx, p.sy, p.sz);
            rockMat4.compose(pos, quat, scl);
            partMat.multiplyMatrices(rockMat4, part.localMatrix);
            inst.setMatrixAt(i, partMat);

            const tone = ((p.variant * 37) % 11) / 10;
            const shift = (tone - 0.5) * 0.22;
            if (isOlympusHybrid) {
              // Pull down electric blue and lift seafoam-jade so crystals blend seamlessly with the HDRI sky crystals
              tint.setRGB(
                Math.min(0.95, Math.max(0.7, 0.82 + shift * 0.65)),
                Math.min(1.16, Math.max(0.88, 1.04 + shift * 0.8)),
                Math.min(0.9, Math.max(0.68, 0.78 + shift * 0.6)),
              );
            } else {
              // Crisp frosty cyan-sapphire variation for Glacius-VII
              tint.setRGB(
                Math.min(1.12, Math.max(0.76, 0.94 + shift * 0.8)),
                Math.min(1.18, Math.max(0.8, 1.0 + shift)),
                Math.min(1.22, Math.max(0.84, 1.04 + shift * 1.1)),
              );
            }
            inst.setColorAt(i, tint);
          }
          inst.instanceMatrix.needsUpdate = true;
          if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
          inst.computeBoundingSphere();
          inst.updateMatrix();
          instGroup.add(inst);
        }

        this.group.add(instGroup);
      });
    }

    if (saguaroCactusPlacements.length > 0) {
      void loadSaguaroCactusTemplate().then((parts) => {
        if (!parts || this.disposed) return;
        const count = saguaroCactusPlacements.length;
        const instGroup = new THREE.Group();
        instGroup.name = 'instanced_saguaro_cacti';
        const cactusMat4 = new THREE.Matrix4();
        const partMat = new THREE.Matrix4();
        const quat = new THREE.Quaternion();
        const euler = new THREE.Euler(0, 0, 0, 'YXZ');
        const pos = new THREE.Vector3();
        const scl = new THREE.Vector3();
        const tint = new THREE.Color();

        for (const part of parts) {
          const inst = new THREE.InstancedMesh(part.geometry, part.material, count);
          inst.castShadow = false;
          inst.receiveShadow = true;
          inst.frustumCulled = true;
          inst.matrixAutoUpdate = false;
          inst.userData.sharedGeometry = true;
          inst.userData.sharedMaterial = true;

          for (let i = 0; i < count; i++) {
            const p = saguaroCactusPlacements[i];
            pos.set(p.x, p.y, p.z);
            euler.set(p.rotX, p.rotY, p.rotZ);
            quat.setFromEuler(euler);
            scl.set(p.sx, p.sy, p.sz);
            cactusMat4.compose(pos, quat, scl);
            partMat.multiplyMatrices(cactusMat4, part.localMatrix);
            inst.setMatrixAt(i, partMat);

            // Organic desert botanical shading across deep saguaro green, warm olive, and dusty sage
            const tone = ((p.variant * 37) % 11) / 10;
            const shift = (tone - 0.5) * 0.24;
            tint.setRGB(
              Math.min(1.14, Math.max(0.78, 0.96 + shift * 0.85)),
              Math.min(1.16, Math.max(0.82, 1.0 + shift * 0.72)),
              Math.min(1.06, Math.max(0.72, 0.88 + shift * 0.65)),
            );
            inst.setColorAt(i, tint);
          }
          inst.instanceMatrix.needsUpdate = true;
          if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
          inst.computeBoundingSphere();
          inst.updateMatrix();
          instGroup.add(inst);
        }

        this.group.remove(saguaroCactusFallbackHolder);
        this.group.add(instGroup);
      });
    }

    if (cappedSpirePlacements.length > 0) {
      void loadCappedCanyonSpireTemplate().then((parts) => {
        if (!parts || this.disposed) return;
        const count = cappedSpirePlacements.length;
        const instGroup = new THREE.Group();
        instGroup.name = 'instanced_capped_canyon_spires';
        const spireMat4 = new THREE.Matrix4();
        const partMat = new THREE.Matrix4();
        const quat = new THREE.Quaternion();
        const euler = new THREE.Euler(0, 0, 0, 'YXZ');
        const pos = new THREE.Vector3();
        const scl = new THREE.Vector3();
        const tint = new THREE.Color();

        for (const part of parts) {
          const inst = new THREE.InstancedMesh(part.geometry, part.material, count);
          inst.castShadow = false;
          inst.receiveShadow = true;
          inst.frustumCulled = true;
          inst.matrixAutoUpdate = false;
          inst.userData.sharedGeometry = true;
          inst.userData.sharedMaterial = true;

          for (let i = 0; i < count; i++) {
            const p = cappedSpirePlacements[i];
            pos.set(p.x, p.y, p.z);
            euler.set(0, p.rotY, 0);
            quat.setFromEuler(euler);
            const widthJitter = 0.92 + ((p.variant * 13) % 7) * 0.03;
            scl.set(p.height * widthJitter, p.height, p.height * widthJitter);
            spireMat4.compose(pos, quat, scl);
            partMat.multiplyMatrices(spireMat4, part.localMatrix);
            inst.setMatrixAt(i, partMat);

            const tone = ((p.variant * 29) % 11) / 10;
            const shift = (tone - 0.5) * 0.22;
            tint.setRGB(
              Math.min(1.12, Math.max(0.8, 0.98 + shift)),
              Math.min(1.1, Math.max(0.76, 0.96 + shift * 0.85)),
              Math.min(1.1, Math.max(0.76, 0.96 + shift * 0.75)),
            );
            inst.setColorAt(i, tint);
          }
          inst.instanceMatrix.needsUpdate = true;
          if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
          inst.computeBoundingSphere();
          inst.updateMatrix();
          instGroup.add(inst);
        }

        this.group.remove(cappedSpireFallbackHolder);
        this.group.add(instGroup);
      });
    }

    if (glacialIceSpirePlacements.length > 0) {
      void loadGlacialIceSpireTemplate().then((parts) => {
        if (!parts || this.disposed) return;
        const count = glacialIceSpirePlacements.length;
        const instGroup = new THREE.Group();
        instGroup.name = 'instanced_glacial_ice_spires';
        const spireMat4 = new THREE.Matrix4();
        const partMat = new THREE.Matrix4();
        const quat = new THREE.Quaternion();
        const euler = new THREE.Euler(0, 0, 0, 'YXZ');
        const pos = new THREE.Vector3();
        const scl = new THREE.Vector3();
        const tint = new THREE.Color();

        for (const part of parts) {
          const inst = new THREE.InstancedMesh(part.geometry, part.material, count);
          inst.castShadow = false;
          inst.receiveShadow = true;
          inst.frustumCulled = true;
          inst.matrixAutoUpdate = false;
          inst.userData.sharedGeometry = true;
          inst.userData.sharedMaterial = true;

          for (let i = 0; i < count; i++) {
            const p = glacialIceSpirePlacements[i];
            pos.set(p.x, p.y, p.z);
            euler.set(0, p.rotY, 0);
            quat.setFromEuler(euler);
            const widthJitter = 0.92 + ((p.variant * 17) % 7) * 0.03;
            scl.set(p.height * widthJitter, p.height, p.height * widthJitter);
            spireMat4.compose(pos, quat, scl);
            partMat.multiplyMatrices(spireMat4, part.localMatrix);
            inst.setMatrixAt(i, partMat);

            const tone = ((p.variant * 31) % 11) / 10;
            const shift = (tone - 0.5) * 0.2;
            tint.setRGB(
              Math.min(1.12, Math.max(0.8, 0.94 + shift * 0.8)),
              Math.min(1.16, Math.max(0.84, 1.0 + shift)),
              Math.min(1.2, Math.max(0.88, 1.04 + shift * 1.1)),
            );
            inst.setColorAt(i, tint);
          }
          inst.instanceMatrix.needsUpdate = true;
          if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
          inst.computeBoundingSphere();
          inst.updateMatrix();
          instGroup.add(inst);
        }

        this.group.remove(glacialIceSpireFallbackHolder);
        this.group.add(instGroup);
      });
    }

    if (cliffMonolithPlacements.length > 0) {
      void loadCliffMonolithTemplate().then((parts) => {
        if (!parts || this.disposed) return;
        const count = cliffMonolithPlacements.length;
        const instGroup = new THREE.Group();
        instGroup.name = 'instanced_cliff_monoliths';
        const monoMat4 = new THREE.Matrix4();
        const partMat = new THREE.Matrix4();
        const quat = new THREE.Quaternion();
        const euler = new THREE.Euler(0, 0, 0, 'YXZ');
        const pos = new THREE.Vector3();
        const scl = new THREE.Vector3();
        const tint = new THREE.Color();

        for (const part of parts) {
          const inst = new THREE.InstancedMesh(part.geometry, part.material, count);
          inst.castShadow = false;
          inst.receiveShadow = true;
          inst.frustumCulled = true;
          inst.matrixAutoUpdate = false;
          inst.userData.sharedGeometry = true;
          inst.userData.sharedMaterial = true;

          for (let i = 0; i < count; i++) {
            const p = cliffMonolithPlacements[i];
            pos.set(p.x, p.y, p.z);
            euler.set(0, p.rotY, 0);
            quat.setFromEuler(euler);
            const widthJitter = 0.92 + ((p.variant * 19) % 7) * 0.03;
            scl.set(p.height * widthJitter, p.height, p.height * widthJitter);
            monoMat4.compose(pos, quat, scl);
            partMat.multiplyMatrices(monoMat4, part.localMatrix);
            inst.setMatrixAt(i, partMat);

            const tone = ((p.variant * 37) % 11) / 10;
            const shift = (tone - 0.5) * 0.22;
            tint.setRGB(
              Math.min(1.12, Math.max(0.78, 0.98 + shift)),
              Math.min(1.1, Math.max(0.76, 0.96 + shift * 0.85)),
              Math.min(1.1, Math.max(0.76, 0.96 + shift * 0.8)),
            );
            inst.setColorAt(i, tint);
          }
          inst.instanceMatrix.needsUpdate = true;
          if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
          inst.computeBoundingSphere();
          inst.updateMatrix();
          instGroup.add(inst);
        }

        this.group.remove(cliffMonolithFallbackHolder);
        this.group.add(instGroup);
      });
    }

    if (lunarCraterShardPlacements.length > 0) {
      void loadLunarCraterShardTemplate().then((parts) => {
        if (!parts || this.disposed) return;
        const count = lunarCraterShardPlacements.length;
        const instGroup = new THREE.Group();
        instGroup.name = 'instanced_lunar_crater_shards';
        const shardMat4 = new THREE.Matrix4();
        const partMat = new THREE.Matrix4();
        const quat = new THREE.Quaternion();
        const euler = new THREE.Euler(0, 0, 0, 'YXZ');
        const pos = new THREE.Vector3();
        const scl = new THREE.Vector3();
        const tint = new THREE.Color();

        for (const part of parts) {
          const inst = new THREE.InstancedMesh(part.geometry, part.material, count);
          inst.castShadow = false;
          inst.receiveShadow = true;
          inst.frustumCulled = true;
          inst.matrixAutoUpdate = false;
          inst.userData.sharedGeometry = true;
          inst.userData.sharedMaterial = true;

          for (let i = 0; i < count; i++) {
            const p = lunarCraterShardPlacements[i];
            pos.set(p.x, p.y, p.z);
            euler.set(0, p.rotY, 0);
            quat.setFromEuler(euler);
            const widthJitter = 0.92 + ((p.variant * 23) % 7) * 0.03;
            scl.set(p.height * widthJitter, p.height, p.height * widthJitter);
            shardMat4.compose(pos, quat, scl);
            partMat.multiplyMatrices(shardMat4, part.localMatrix);
            inst.setMatrixAt(i, partMat);

            const tone = ((p.variant * 29) % 11) / 10;
            const shift = (tone - 0.5) * 0.2;
            tint.setRGB(
              Math.min(1.12, Math.max(0.8, 0.96 + shift * 0.85)),
              Math.min(1.14, Math.max(0.82, 0.98 + shift * 0.9)),
              Math.min(1.18, Math.max(0.84, 1.02 + shift)),
            );
            inst.setColorAt(i, tint);
          }
          inst.instanceMatrix.needsUpdate = true;
          if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
          inst.computeBoundingSphere();
          inst.updateMatrix();
          instGroup.add(inst);
        }

        this.group.remove(lunarCraterShardFallbackHolder);
        this.group.add(instGroup);
      });
    }

    // Instanced roadside grass tufts (public/3d/grass_medium.glb) strictly on Terra Prime forest/grass tracks
    const isTerraGrass = (planet.worldId ?? 'terra_prime') === 'terra_prime' && isForest;
    if (isTerraGrass) {
      interface GrassPlacement {
        x: number;
        y: number;
        z: number;
        rotY: number;
        scaleXZ: number;
        scaleY: number;
        tintSeed: number;
        variantIdx: number;
        isUnderRail: boolean;
      }
      const grassPlacements: GrassPlacement[] = [];
      const curbWidth = 1.3;
      const curbHeight = 0.28;
      const hash01 = (seed: number) => {
        const v = Math.sin(seed * 127.1 + 311.7) * 43758.5453123;
        return v - Math.floor(v);
      };

      // Band 1: Dense lush border directly under & just outside the Armco guardrail beam (zero overlap onto asphalt)
      const railStep = 1;
      for (let si = 0; si < this.samples.length; si += railStep) {
        const s = this.samples[si];
        const { gapKind } = this.getStepGapInfo(s.t);
        if (gapKind === 'full') continue;
        const bankSin = Math.sin(s.bankAngle);
        const railOffset = s.halfWidth + curbWidth;

        for (const side of [-1, 1] as const) {
          if (this.hasAnyShortcutMouth(s.t, side)) continue;
          const baseSeed = si * 17.3 + (side > 0 ? 5.1 : 11.7);
          if (hash01(baseSeed) < 0.08) continue;

          const rLat = hash01(baseSeed + 1.3);
          const rAlong = hash01(baseSeed + 2.9);
          const rRot = hash01(baseSeed + 4.7);
          const rScale = hash01(baseSeed + 6.1);
          const rVar = hash01(baseSeed + 8.3);
          const rTint = hash01(baseSeed + 9.7);

          const lateral = railOffset - 0.16 + rLat * 1.15; // hw + 1.14 .. hw + 2.29 (tucked under & hugging rail)
          const along = (rAlong - 0.5) * 2.6;
          const gx = s.x + s.nx * side * lateral + s.tx * along;
          const gz = s.z + s.nz * side * lateral + s.tz * along;
          const gy = s.y + s.ty * along + bankSin * railOffset * side + curbHeight - 0.14;

          // ~2.5–3.0x fuller/taller than original sparse tufts for unmistakable speed readability
          const scaleXZ = 7.6 + rScale * 5.2;
          const scaleY = 6.2 + hash01(baseSeed + 12.1) * 4.4;

          grassPlacements.push({
            x: gx,
            y: gy,
            z: gz,
            rotY: rRot * Math.PI * 2,
            scaleXZ,
            scaleY,
            tintSeed: rTint,
            variantIdx: Math.floor(rVar * 100),
            isUnderRail: true,
          });
        }
      }

      // Band 2: High-density camera focus zone (0.5m – 6.0m beyond the guardrail)
      const focusStep = 1;
      for (let si = 0; si < this.samples.length; si += focusStep) {
        const s = this.samples[si];
        if (this.isTInAbyssZone(s.t)) continue;
        const bankSin = Math.sin(s.bankAngle);
        const railOffset = s.halfWidth + curbWidth;

        for (const side of [-1, 1] as const) {
          if (this.hasAnyShortcutMouth(s.t, side)) continue;
          const pairCount = hash01(si * 43.1 + side * 9.7) < 0.4 ? 2 : 1;
          for (let ci = 0; ci < pairCount; ci++) {
            const baseSeed = si * 29.7 + ci * 53.1 + (side > 0 ? 19.3 : 37.9);
            const rLat = hash01(baseSeed + 1.9);
            const rAlong = hash01(baseSeed + 3.1);
            const rRot = hash01(baseSeed + 5.3);
            const rScale = hash01(baseSeed + 7.1);
            const rVar = hash01(baseSeed + 10.3);
            const rTint = hash01(baseSeed + 13.7);

            const lateral = railOffset + 0.5 + (ci === 0 ? rLat * 3.1 : 2.6 + rLat * 3.4); // strictly 0.5–6.0m beyond rail
            const along = (rAlong - 0.5) * 4.2;
            const gx = s.x + s.nx * side * lateral + s.tx * along;
            const gz = s.z + s.nz * side * lateral + s.tz * along;

            const proj = this.projectDrivingSurface(gx, gz);
            const minRoadClear = proj.sample.halfWidth + 1.65;
            if (proj.distSq < minRoadClear * minRoadClear) continue;

            const roadEdgeY = s.y + bankSin * railOffset * side;
            const floorY = this.getTerrainFloorAt(gx, gz, proj);
            if (Math.abs(roadEdgeY - floorY) > 12.0) continue;

            // ~2.6–3.4x fuller lush bushes in camera focus zone
            const scaleXZ = 9.2 + rScale * 6.8;
            const scaleY = 7.4 + hash01(baseSeed + 15.9) * 5.6;

            grassPlacements.push({
              x: gx,
              y: floorY - 0.22,
              z: gz,
              rotY: rRot * Math.PI * 2,
              scaleXZ,
              scaleY,
              tintSeed: rTint,
              variantIdx: Math.floor(rVar * 100),
              isUnderRail: false,
            });
          }
        }
      }

      // Band 3: Outer embankment / rolling hills (sparser on other forest tracks, densely seeded on Pine Hollow HDR hills)
      const isPineHollowMeadow = planet.id === 'pine_hollow' || planet.id === 'mist_timberline';
      const outerStep = isPineHollowMeadow ? 2 : 5;
      const outerPerSide = isPineHollowMeadow ? 2 : 1;
      for (let si = 0; si < this.samples.length; si += outerStep) {
        const s = this.samples[si];
        if (this.isTInAbyssZone(s.t)) continue;
        const bankSin = Math.sin(s.bankAngle);
        const railOffset = s.halfWidth + curbWidth;

        for (const side of [-1, 1] as const) {
          if (this.hasAnyShortcutMouth(s.t, side)) continue;
          for (let ci = 0; ci < outerPerSide; ci++) {
            const baseSeed = si * 71.3 + ci * 41.7 + (side > 0 ? 23.1 : 61.9);
            if (hash01(baseSeed) < (isPineHollowMeadow ? 0.14 : 0.35)) continue;

            const rLat = hash01(baseSeed + 2.3);
            const rAlong = hash01(baseSeed + 4.1);
            const rRot = hash01(baseSeed + 6.7);
            const rScale = hash01(baseSeed + 8.9);
            const rVar = hash01(baseSeed + 11.3);
            const rTint = hash01(baseSeed + 14.9);

            const lateral = isPineHollowMeadow
              ? railOffset + 6.2 + ci * 12.0 + rLat * 18.0
              : railOffset + 6.2 + rLat * 15.8;
            const along = (rAlong - 0.5) * (isPineHollowMeadow ? 10.0 : 8.0);
            const gx = s.x + s.nx * side * lateral + s.tx * along;
            const gz = s.z + s.nz * side * lateral + s.tz * along;

            const proj = this.projectDrivingSurface(gx, gz);
            const minRoadClear = proj.sample.halfWidth + 4.5;
            if (proj.distSq < minRoadClear * minRoadClear) continue;

            const roadEdgeY = s.y + bankSin * railOffset * side;
            const floorY = this.getTerrainFloorAt(gx, gz, proj);
            if (Math.abs(roadEdgeY - floorY) > (isPineHollowMeadow ? 22.0 : 14.0)) continue;

            const scaleXZ = 11.0 + rScale * 8.5;
            const scaleY = 8.2 + hash01(baseSeed + 17.3) * 6.4;

            grassPlacements.push({
              x: gx,
              y: floorY - 0.24,
              z: gz,
              rotY: rRot * Math.PI * 2,
              scaleXZ,
              scaleY,
              tintSeed: rTint,
              variantIdx: Math.floor(rVar * 100),
              isUnderRail: false,
            });
          }
        }
      }

      if (grassPlacements.length > 0) {
        const isDuskGrass = planet.timeOfDay === 'dusk' || planet.timeOfDay === 'night';
        void loadGrassTuftTemplates().then((templates) => {
          if (!templates || templates.length === 0 || this.disposed) return;

          const buckets: GrassPlacement[][] = templates.map(() => []);
          for (let i = 0; i < grassPlacements.length; i++) {
            const p = grassPlacements[i];
            buckets[p.variantIdx % templates.length].push(p);
          }

          const instGroup = new THREE.Group();
          instGroup.name = 'instanced_roadside_grass';
          const dummy = new THREE.Object3D();
          const tint = new THREE.Color();

          for (let ti = 0; ti < templates.length; ti++) {
            const list = buckets[ti];
            if (list.length === 0) continue;
            const tpl = templates[ti];
            const inst = new THREE.InstancedMesh(tpl.geometry, tpl.material, list.length);
            inst.castShadow = false;
            inst.receiveShadow = false;
            inst.frustumCulled = true;
            inst.matrixAutoUpdate = false;
            inst.userData.sharedGeometry = true;
            inst.userData.sharedMaterial = true;

            for (let i = 0; i < list.length; i++) {
              const p = list[i];
              // Tall tufts natively ~0.28m; small/tiny tufts ~0.10–0.14m -> normalize heights gracefully
              const tallFactor = tpl.isTall ? 0.85 : 1.38;
              const sx = p.scaleXZ * tallFactor;
              const sy = p.scaleY * tallFactor * (p.isUnderRail ? 0.9 : 1.0);

              dummy.position.set(p.x, p.y, p.z);
              dummy.rotation.set(0, p.rotY, 0);
              dummy.scale.set(sx, sy, sx);
              dummy.updateMatrix();
              inst.setMatrixAt(i, dummy.matrix);

              // Subtle lush meadow -> mossy forest variation (slightly cooler/deeper on dusk mist track)
              const t = p.tintSeed;
              if (isDuskGrass) {
                tint.setRGB(0.72 + t * 0.18, 0.84 + t * 0.18, 0.72 + t * 0.14);
              } else if (planet.id === 'pine_hollow' || planet.id === 'mist_timberline') {
                // Deep cool forest-night tone harmonized with darkened PBR hills
                tint.setRGB(0.46 + t * 0.14, 0.6 + t * 0.16, 0.48 + t * 0.14);
              } else {
                tint.setRGB(0.86 + t * 0.22, 0.96 + t * 0.18, 0.76 + t * 0.18);
              }
              inst.setColorAt(i, tint);
            }

            inst.instanceMatrix.needsUpdate = true;
            if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
            inst.computeBoundingSphere();
            inst.updateMatrix();
            instGroup.add(inst);
          }

          this.group.add(instGroup);
        });
      }
    }
  }

  public getSampleAtT(t: number): TrackSample {
    const wrapped = ((t % 1) + 1) % 1;
    const idx = Math.floor(wrapped * TRACK_SAMPLES) % TRACK_SAMPLES;
    return this.samples[idx];
  }

  public isPointOverPermanentGap(
    t: number,
    lateral: number,
    halfWidth: number,
  ): { overGap: boolean; gap: RoadGap | null; safeLateralSign: number } {
    for (let i = 0; i < this.roadGaps.length; i++) {
      const g = this.roadGaps[i];
      if (t < g.tStart || t > g.tEnd) continue;

      if (g.kind === 'full') {
        return { overGap: true, gap: g, safeLateralSign: 0 };
      }
      if (g.kind === 'left') {
        const over = lateral <= -0.35;
        return { overGap: over, gap: g, safeLateralSign: 1 };
      }
      if (g.kind === 'right') {
        const over = lateral >= 0.35;
        return { overGap: over, gap: g, safeLateralSign: -1 };
      }
      if (g.kind === 'center') {
        const centerBand = halfWidth * 0.44;
        const over = Math.abs(lateral) <= centerBand;
        return { overGap: over, gap: g, safeLateralSign: lateral >= 0 ? 1 : -1 };
      }
    }
    return { overGap: false, gap: null, safeLateralSign: 0 };
  }

  public getSafeRespawnPoint(t: number): {
    sample: TrackSample;
    lateral: number;
    onShortcut: boolean;
    shortcutId: string | null;
  } {
    const tw = ((t % 1) + 1) % 1;
    // Check if the car died inside a blocked main-road segment (e.g. collapsed orbital station on Kronos-V finale)
    for (let bi = 0; bi < this.blockedMainSegments.length; bi++) {
      const b = this.blockedMainSegments[bi];
      if (tw >= b.tStart - 0.008 && tw <= b.tEnd + 0.008) {
        const sc = this.shortcuts.find((s) => s.id === b.detourId && s.unlocked !== false);
        if (sc && sc.samples.length > 0) {
          const span = Math.max(0.001, sc.tExit - sc.tEntry);
          const u = THREE.MathUtils.clamp((tw - sc.tEntry) / span, 0.14, 0.82);
          const idx = Math.min(
            Math.max(0, sc.samples.length - 4),
            Math.max(Math.min(3, sc.samples.length - 1), Math.round(u * (sc.samples.length - 1))),
          );
          return {
            sample: sc.samples[idx],
            lateral: 0,
            onShortcut: true,
            shortcutId: sc.id,
          };
        }
      }
    }

    // Step slightly ahead of any collapsing deck, blocked segment, or full gap so respawn puts the car cleanly back on solid road
    let safeT = tw;
    for (let attempt = 0; attempt < 16; attempt++) {
      const s = this.getSampleAtT(safeT);
      const gapCheck = this.isPointOverPermanentGap(safeT, 0, s.halfWidth);
      const overCol = this.collapsingSpecs.some((c) => safeT >= c.tStart - 0.004 && safeT <= c.tEnd + 0.004);
      const inBlocked = this.blockedMainSegments.some((b) => safeT >= b.tStart - 0.008 && safeT <= b.tEnd + 0.008);
      if (!overCol && !inBlocked && gapCheck.gap === null) {
        return { sample: s, lateral: 0, onShortcut: false, shortcutId: null };
      }
      if (gapCheck.gap && gapCheck.gap.kind !== 'full' && !overCol && !inBlocked) {
        const safeLat = gapCheck.safeLateralSign * Math.min(s.halfWidth * 0.56, 6.2);
        return { sample: s, lateral: safeLat, onShortcut: false, shortcutId: null };
      }
      safeT = (safeT + 0.012) % 1;
    }
    return { sample: this.getSampleAtT(safeT), lateral: 0, onShortcut: false, shortcutId: null };
  }

  private projectPointCoarse(x: number, z: number): {
    t: number;
    sample: TrackSample;
    lateral: number;
    distSq: number;
  } {
    let bestIdx = 0;
    let bestDistSq = Infinity;
    for (let i = 0; i < this.samples.length; i += 6) {
      const s = this.samples[i];
      const dx = x - s.x;
      const dz = z - s.z;
      const d2 = dx * dx + dz * dz;
      if (d2 < bestDistSq) {
        bestDistSq = d2;
        bestIdx = i;
      }
    }
    const n = this.samples.length;
    for (let off = -5; off <= 5; off++) {
      const idx = (bestIdx + off + n) % n;
      const s = this.samples[idx];
      const dx = x - s.x;
      const dz = z - s.z;
      const d2 = dx * dx + dz * dz;
      if (d2 < bestDistSq) {
        bestDistSq = d2;
        bestIdx = idx;
      }
    }
    const s = this.samples[bestIdx];
    const lateral = (x - s.x) * s.nx + (z - s.z) * s.nz;
    return { t: s.t, sample: s, lateral, distSq: bestDistSq };
  }

  private projectOnPolyline(
    pts: TrackSample[],
    closed: boolean,
    x: number,
    z: number,
  ): {
    t: number;
    sample: TrackSample;
    lateral: number;
    distSq: number;
  } {
    const n = pts.length;
    let bestIdx = 0;
    let bestDistSq = Infinity;
    for (let i = 0; i < n; i++) {
      const s = pts[i];
      const dx = x - s.x;
      const dz = z - s.z;
      const d2 = dx * dx + dz * dz;
      if (d2 < bestDistSq) {
        bestDistSq = d2;
        bestIdx = i;
      }
    }

    const projectOnSeg = (a: TrackSample, b: TrackSample) => {
      const abx = b.x - a.x;
      const abz = b.z - a.z;
      const abLenSq = abx * abx + abz * abz || 1;
      const u = Math.max(0, Math.min(1, ((x - a.x) * abx + (z - a.z) * abz) / abLenSq));
      const cx = a.x + abx * u;
      const cz = a.z + abz * u;
      const d2 = (x - cx) * (x - cx) + (z - cz) * (z - cz);
      return { a, b, u, cx, cz, d2 };
    };

    const prevIdx = closed ? (bestIdx - 1 + n) % n : Math.max(0, bestIdx - 1);
    const nextIdx = closed ? (bestIdx + 1) % n : Math.min(n - 1, bestIdx + 1);

    const segPrev = prevIdx !== bestIdx ? projectOnSeg(pts[prevIdx], pts[bestIdx]) : null;
    const segNext = nextIdx !== bestIdx ? projectOnSeg(pts[bestIdx], pts[nextIdx]) : null;
    const chosen =
      segPrev && segNext ? (segPrev.d2 <= segNext.d2 ? segPrev : segNext) : segPrev ?? segNext!;
    const { a, b, u, cx, cz, d2 } = chosen;

    let tx = a.tx + (b.tx - a.tx) * u;
    let ty = a.ty + (b.ty - a.ty) * u;
    let tz = a.tz + (b.tz - a.tz) * u;
    const tLen = Math.hypot(tx, ty, tz) || 1;
    tx /= tLen;
    ty /= tLen;
    tz /= tLen;

    let nx = a.nx + (b.nx - a.nx) * u;
    let nz = a.nz + (b.nz - a.nz) * u;
    const nLen = Math.hypot(nx, nz) || 1;
    nx /= nLen;
    nz /= nLen;

    const bT = b.t < a.t ? b.t + 1 : b.t;
    const t = (a.t + (bT - a.t) * u) % 1;

    const sample: TrackSample = {
      t,
      x: cx,
      y: a.y + (b.y - a.y) * u,
      z: cz,
      tx,
      ty,
      tz,
      nx,
      nz,
      bankAngle: a.bankAngle + (b.bankAngle - a.bankAngle) * u,
      halfWidth: a.halfWidth + (b.halfWidth - a.halfWidth) * u,
      lanes: u < 0.5 ? a.lanes : b.lanes,
    };

    const lateral = (x - cx) * nx + (z - cz) * nz;
    return {
      t,
      sample,
      lateral,
      distSq: d2,
    };
  }

  public projectPoint(x: number, z: number): {
    t: number;
    sample: TrackSample;
    lateral: number;
    distSq: number;
  } {
    return this.projectOnPolyline(this.samples, true, x, z);
  }

  public projectDrivingSurface(
    x: number,
    z: number,
  ): {
    t: number;
    sample: TrackSample;
    lateral: number;
    distSq: number;
    onShortcut: boolean;
    shortcutId: string | null;
  } {
    const mainProj = this.projectOnPolyline(this.samples, true, x, z);

    for (let i = 0; i < this.shortcuts.length; i++) {
      const sc = this.shortcuts[i];
      if (sc.unlocked === false) continue;
      if (mainProj.t < sc.tEntry - 0.025 || mainProj.t > sc.tExit + 0.025) continue;
      const scProj = this.projectOnPolyline(sc.samples, false, x, z);
      if (scProj.distSq <= (sc.halfWidth + 2.2) ** 2 && scProj.distSq < mainProj.distSq) {
        return {
          ...scProj,
          onShortcut: true,
          shortcutId: sc.id,
        };
      }
    }

    return {
      ...mainProj,
      onShortcut: false,
      shortcutId: null,
    };
  }

  /**
   * Tier 2 Heavy Fog banks: dense rolling low-elevation fog pockets rendered in a single
   * InstancedMesh draw call. Kept strictly separate from Tier 1 mistLayer so both systems
   * coexist cleanly without modifying Tier 1 visuals.
   */
  private buildHeavyFogBanks(
    planet: PlanetConfig,
    isLuna: boolean,
    isCity: boolean,
    isForest: boolean,
    isFrost: boolean,
    isVolcano: boolean,
    isKronos: boolean,
    isNight: boolean,
    mistColor: number,
    minY: number,
    midY: number,
    spanY: number,
    isHeavyFogTrack: boolean,
  ): void {
    const bankGroup = new THREE.Group();
    const baseCol = isLuna
      ? new THREE.Color(isNight ? 0x262c3d : 0x475166)
      : isCity
      ? new THREE.Color(isNight ? 0x1a2638 : 0x334459)
      : isForest
      ? new THREE.Color(isNight ? 0x23332d : 0x3f544b)
      : isFrost
      ? new THREE.Color(isNight ? 0x314a66 : 0x6f8ca8)
      : isVolcano
      ? new THREE.Color(isNight ? 0x341f1c : 0x5c382f)
      : isKronos
      ? new THREE.Color(0x231738)
      : new THREE.Color(mistColor).multiplyScalar(isNight ? 0.56 : 0.80);

    const accentTint = new THREE.Color(planet.accentHex);
    const scatterCol = baseCol.clone().lerp(
      isLuna
        ? accentTint.clone().lerp(new THREE.Color(0xa6b6c9), 0.48)
        : isCity
        ? new THREE.Color(0x557196).lerp(accentTint, 0.22)
        : isForest
        ? new THREE.Color(0x7c9688)
        : isFrost
        ? new THREE.Color(0xadd0ee)
        : isVolcano
        ? new THREE.Color(0x9b5d46)
        : isKronos
        ? new THREE.Color(0x7c55b0)
        : accentTint.clone().lerp(baseCol, 0.48),
      0.52,
    );

    const heavyUniforms = {
      uTime: { value: 0 },
      uFogBase: { value: baseCol },
      uFogScatter: { value: scatterCol },
      uLightDir: { value: new THREE.Vector3(0.45, 0.30, 0.84).normalize() },
    };
    this.heavyFogUniforms = heavyUniforms;

    const bankMat = new THREE.ShaderMaterial({
      uniforms: heavyUniforms,
      vertexShader: /* glsl */ `
        attribute float aBankSeed;
        attribute float aBankOpacity;
        varying vec2 vUv;
        varying vec3 vWorldPos;
        varying vec3 vWorldNormal;
        varying float vSeed;
        varying float vOp;
        void main() {
          vUv = uv;
          vSeed = aBankSeed;
          vOp = aBankOpacity;
          vec4 wp = modelMatrix * instanceMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          vWorldNormal = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * normal);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uTime;
        uniform vec3 uFogBase;
        uniform vec3 uFogScatter;
        uniform vec3 uLightDir;
        varying vec2 vUv;
        varying vec3 vWorldPos;
        varying vec3 vWorldNormal;
        varying float vSeed;
        varying float vOp;

        float hfHash(vec2 p) {
          return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
        }
        float hfNoise(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          float a = hfHash(i);
          float b = hfHash(i + vec2(1.0, 0.0));
          float c = hfHash(i + vec2(0.0, 1.0));
          float d = hfHash(i + vec2(1.0, 1.0));
          return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
        }
        float hfFbm(vec2 p) {
          float v = 0.58 * hfNoise(p);
          p = p * 1.98 + vec2(13.7, 7.9);
          v += 0.30 * hfNoise(p);
          return v;
        }

        void main() {
          vec2 p = vUv * 2.0 - 1.0;
          float r2 = dot(p, p);
          if (r2 >= 1.0) discard;

          // Smooth Gaussian radial falloff -> zero visible card edges
          float edgeEnv = pow(max(1.0 - r2, 0.0), 2.30);

          // Slower, denser rolling valley fog billows with domain warp
          vec2 flowUv = vUv * 2.15 + vec2(uTime * 0.024 + vSeed, -uTime * 0.011 + vSeed * 0.51);
          float warp = hfNoise(flowUv * 0.72 + vec2(uTime * 0.012, -uTime * 0.009));
          float billow = hfFbm(flowUv + vec2(warp * 0.65, -warp * 0.42));
          float density = smoothstep(0.14, 0.76, billow);

          // Barometric stratification inside each bank: heavier near bottom, wispy at top
          float verticalPool = mix(1.0, 0.55, smoothstep(-0.55, 0.85, p.y));

          vec3 toCam = cameraPosition - vWorldPos;
          float camDist = length(toCam);
          vec3 viewDir = toCam / max(camDist, 0.001);

          // Soft camera-proximity & grazing-angle dissolve (never slices across cockpit/hood)
          float nearFade = smoothstep(14.0, 44.0, camDist);
          float ndotv = abs(dot(normalize(vWorldNormal), viewDir));
          float angleFade = smoothstep(0.06, 0.42, ndotv);

          // Subtle Mie forward-scattering toward horizon glow
          float forward = pow(max(dot(-viewDir, normalize(uLightDir)), 0.0), 3.6);
          float topRim = smoothstep(-0.2, 0.9, p.y);
          vec3 col = mix(uFogBase, uFogScatter, clamp(forward * 0.48 + topRim * 0.24, 0.0, 0.68));

          float farFade = 1.0 - smoothstep(200.0, 460.0, camDist);
          float alpha = vOp * edgeEnv * density * verticalPool * nearFade * angleFade * farFade;
          if (alpha < 0.002) discard;
          gl_FragColor = vec4(col, alpha);
        }
      `,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      toneMapped: true,
    });

    const nSamp = this.samples.length;
    const sampleStride = Math.max(1, Math.floor(nSamp / 90));
    const isClearOfAllRoadLoops = (px: number, pz: number, minPad: number): boolean => {
      for (let j = 0; j < nSamp; j += sampleStride) {
        const rs = this.samples[j];
        const minD = rs.halfWidth + minPad;
        const dx = px - rs.x;
        const dz = pz - rs.z;
        if (dx * dx + dz * dz < minD * minD) return false;
      }
      return true;
    };

    const placements: Array<{
      pos: THREE.Vector3;
      rotX: number;
      rotY: number;
      scaleX: number;
      scaleY: number;
      seed: number;
      opacity: number;
    }> = [];
    const hasRelief = spanY >= 6.0;
    const maxBankElevation = midY + spanY * 0.22;
    const maxInstances = 36;
    const attemptCount = 68;
    const densityBoost = THREE.MathUtils.clamp(
      (planet.fogDensity || 0.004) / 0.0055,
      0.85,
      1.30,
    ) * (isHeavyFogTrack ? 1.12 : 0.96);

    for (let m = 0; m < attemptCount && placements.length < maxInstances; m++) {
      const sIdx = Math.floor((m / attemptCount) * nSamp) % nSamp;
      const s = this.samples[sIdx];
      // Cluster banks in low-elevation troughs (or periodic pockets on flatter tracks)
      if (hasRelief) {
        if (s.y > maxBankElevation) continue;
      } else {
        const pocketWave = Math.sin((m / attemptCount) * Math.PI * 6.0 + 0.7);
        if (pocketWave < -0.15) continue;
      }

      const side = m % 2 === 0 ? 1 : -1;
      const distOut = s.halfWidth + 28 + ((m * 19) % 72);
      const px = s.x + s.nx * side * distOut;
      const pz = s.z + s.nz * side * distOut;
      if (!isClearOfAllRoadLoops(px, pz, 22)) continue;

      const relLow = hasRelief ? 1.0 - THREE.MathUtils.clamp((s.y - minY) / spanY, 0, 1) : 0.75;
      const py = s.y + 1.2 + (m % 3) * 3.2;
      const roadYaw = Math.atan2(s.x - px, s.z - pz);
      placements.push({
        pos: new THREE.Vector3(px, py, pz),
        rotX: -0.68 + (m % 3) * 0.16,
        rotY: roadYaw + ((m % 5) - 2) * 0.22,
        scaleX: 108 + (m % 4) * 24,
        scaleY: 64 + (m % 3) * 18,
        seed: (m * 5.137 + 19.4) % 100.0,
        opacity: THREE.MathUtils.clamp((0.22 + relLow * 0.12) * densityBoost, 0.20, 0.34),
      });
    }

    if (placements.length > 0) {
      const bankGeo = new THREE.PlaneGeometry(1, 1);
      const seeds = new Float32Array(placements.length);
      const opacities = new Float32Array(placements.length);
      const bankMesh = new THREE.InstancedMesh(bankGeo, bankMat, placements.length);
      const dummy = new THREE.Object3D();
      for (let i = 0; i < placements.length; i++) {
        const pl = placements[i];
        dummy.position.copy(pl.pos);
        dummy.rotation.set(pl.rotX, pl.rotY, 0, 'YXZ');
        dummy.scale.set(pl.scaleX, pl.scaleY, 1);
        dummy.updateMatrix();
        bankMesh.setMatrixAt(i, dummy.matrix);
        seeds[i] = pl.seed;
        opacities[i] = pl.opacity;
      }
      bankGeo.setAttribute('aBankSeed', new THREE.InstancedBufferAttribute(seeds, 1));
      bankGeo.setAttribute('aBankOpacity', new THREE.InstancedBufferAttribute(opacities, 1));
      bankMesh.instanceMatrix.needsUpdate = true;
      bankMesh.frustumCulled = false;
      bankMesh.renderOrder = 3;
      bankGroup.add(bankMesh);
      this.sharedDisposableGeos.push(bankGeo);
      this.sharedDisposableMats.push(bankMat);
      this.heavyFogLayer = bankGroup;
      this.group.add(bankGroup);
    } else {
      bankMat.dispose();
      this.heavyFogUniforms = null;
    }
  }

  public dispose(): void {
    this.disposed = true;
    this.shipAudioAnchors.length = 0;
    const mats = new Set<THREE.Material>();
    const collect = (m: THREE.Material | THREE.Material[] | null | undefined, isShared?: boolean) => {
      if (!m || isShared) return;
      if (Array.isArray(m)) m.forEach((x) => mats.add(x));
      else mats.add(m);
    };

    for (const occ of this.occluders) {
      for (const entry of occ.entries) {
        collect(entry.opaqueMat, !!entry.mesh.userData.sharedMaterial);
        collect(entry.fadeMat);
      }
    }

    this.group.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const m = obj as THREE.Mesh;
        if (!m.userData.sharedGeometry) {
          m.geometry?.dispose();
        }
        collect(m.material, !!m.userData.sharedMaterial);
      }
    });

    mats.forEach((mat) => mat.dispose());
    this.sharedDisposableMats.forEach((mat) => mat.dispose());
    this.sharedDisposableMats = [];
    this.sharedDisposableGeos.forEach((geo) => geo.dispose());
    this.sharedDisposableGeos = [];
    this.ownedTextures.forEach((tex) => tex.dispose());
    this.ownedTextures = [];
    this.foundations?.dispose();
    this.foundations = null;
    this.foundationEnv = null;
  }

  /**
   * Builds a live adaptive foundation pad, road apron extension, and organic 2K PBR embankment
   * beneath any dynamically spawned roadside rig (e.g. random MLRS artillery turret).
   * Auto-refits if/when a GLB finishes mounting on the rig; call dispose() when despawning.
   */
  public createDynamicFoundationForRig(
    rig: THREE.Object3D,
    sample: TrackSample,
    side: -1 | 1,
    opts?: { alwaysBuildPad?: boolean; padMargin?: number; label?: string },
  ): { dispose: () => void } | null {
    if (!this.foundationEnv) return null;
    const mgr = new RoadsideFoundationManager(this.foundationEnv);
    mgr.registerProp(rig, {
      tier: 'auto',
      alwaysBuildPad: opts?.alwaysBuildPad ?? true,
      padMargin: opts?.padMargin ?? 1.8,
      roadAnchor: {
        x: sample.x,
        y: sample.y + Math.sin(sample.bankAngle) * sample.halfWidth * side,
        z: sample.z,
        outX: sample.nx * side,
        outZ: sample.nz * side,
        halfWidth: sample.halfWidth,
      },
      label: opts?.label ?? 'dynamic_turret',
    });
    mgr.flush();
    this.group.add(mgr.group);
    return {
      dispose: () => {
        this.group.remove(mgr.group);
        mgr.dispose();
      },
    };
  }
}

export type RoadSurfaceTheme = 'terra' | 'luna' | 'mars' | 'frost' | 'kronos';

export function createCompositedAsphaltCanvas(
  image: CanvasImageSource,
  roadDiffUrl: string,
  isWetTrack: boolean,
  surfaceTheme: RoadSurfaceTheme = 'terra',
): HTMLCanvasElement | null {
  const cacheKey = `${roadDiffUrl}|${isWetTrack ? 'wet' : 'dry'}|${surfaceTheme}`;
  const cached = compositedAsphaltCanvasCache.get(cacheKey);
  if (cached) return cached;

  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 1024;
  const ctx = c.getContext('2d');
  if (!ctx) return null;
  ctx.drawImage(image, 0, 0, 1024, 1024);

  // Subtle neutral slate luminance lift so photographed dark asphalt reads like crisp Forza/NFS tarmac instead of crushed black
  const isWorn = roadDiffUrl.includes('worn_asphalt');
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  ctx.fillStyle = isWetTrack
    ? isWorn
      ? 'rgba(66, 74, 88, 0.24)'
      : 'rgba(54, 62, 76, 0.18)'
    : isWorn
    ? 'rgba(92, 98, 108, 0.34)'
    : 'rgba(72, 78, 88, 0.24)';
  ctx.fillRect(0, 0, 1024, 1024);
  ctx.restore();

  // Deterministic PRNG so road aging is crisp, seamless, and identical every load
  let seed = 133791;
  const rand = (): number => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  if (isWetTrack) {
    ctx.fillStyle = 'rgba(10, 14, 22, 0.14)';
    ctx.fillRect(0, 0, 1024, 1024);
  }

  // 1. Subtle architectural concrete/bridge expansion joints (cleanest rhythm on Kronos decks)
  const jointCount = surfaceTheme === 'kronos' ? 4 : 2;
  for (let j = 0; j < jointCount; j++) {
    const jy = Math.round(((j + 0.5) / jointCount) * 1024);
    ctx.fillStyle =
      surfaceTheme === 'kronos'
        ? 'rgba(8, 12, 18, 0.42)'
        : 'rgba(14, 16, 20, 0.22)';
    ctx.fillRect(0, jy, 1024, surfaceTheme === 'kronos' ? 6 : 3);
    ctx.fillStyle =
      surfaceTheme === 'kronos'
        ? 'rgba(165, 185, 210, 0.18)'
        : 'rgba(205, 212, 224, 0.12)';
    ctx.fillRect(0, jy + (surfaceTheme === 'kronos' ? 6 : 3), 1024, 2);
  }

  // 2. Organic multi-pass rubberized racing-line grooves (subtle worn vulcanized rubber, never black stripes)
  const wheelTracks = [
    { x: 222, w: 66, op: isWetTrack ? 0.24 : 0.17 },
    { x: 382, w: 62, op: isWetTrack ? 0.20 : 0.14 },
    { x: 642, w: 62, op: isWetTrack ? 0.20 : 0.14 },
    { x: 802, w: 66, op: isWetTrack ? 0.24 : 0.17 },
  ];
  for (const wt of wheelTracks) {
    const wear = ctx.createLinearGradient(wt.x - wt.w, 0, wt.x + wt.w, 0);
    wear.addColorStop(0.0, 'rgba(8, 10, 14, 0.0)');
    wear.addColorStop(0.32, `rgba(10, 12, 16, ${wt.op * 0.72})`);
    wear.addColorStop(0.5, `rgba(6, 8, 12, ${wt.op})`);
    wear.addColorStop(0.68, `rgba(10, 12, 16, ${wt.op * 0.72})`);
    wear.addColorStop(1.0, 'rgba(8, 10, 14, 0.0)');
    ctx.fillStyle = wear;
    ctx.fillRect(wt.x - wt.w, 0, wt.w * 2, 1024);

    // Subtle longitudinal tread scuff hairlines inside each worn track
    for (let s = 0; s < 14; s++) {
      const sx = wt.x + (rand() - 0.5) * wt.w * 1.1;
      const sy = rand() * 1024;
      const sh = 60 + rand() * 210;
      ctx.fillStyle = `rgba(6, 7, 10, ${0.05 + rand() * 0.08})`;
      ctx.fillRect(sx, sy, 1.5 + rand() * 2.5, sh);
    }
  }

  // 3. Vulcanized rubber "marbles" scattered outside the racing grooves
  for (let m = 0; m < 420; m++) {
    const sideBand = rand();
    let mx: number;
    if (sideBand < 0.35) mx = 52 + rand() * 110;
    else if (sideBand < 0.65) mx = 445 + rand() * 134;
    else mx = 862 + rand() * 110;
    const my = rand() * 1024;
    const r = 1.0 + rand() * 2.3;
    ctx.fillStyle = `rgba(8, 9, 12, ${0.18 + rand() * 0.28})`;
    ctx.fillRect(mx, my, r, r * (0.8 + rand() * 0.8));
  }

  // 4. Tar-sealed meandering asphalt cracks (authentic patched highway seams; lighter on Kronos bridges)
  const crackCount = surfaceTheme === 'kronos' ? 2 : surfaceTheme === 'mars' ? 7 : 5;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (let k = 0; k < crackCount; k++) {
    let cx = 80 + rand() * 864;
    let cy = rand() * 1024;
    const segs = 12 + Math.floor(rand() * 14);
    const dxBias = (rand() - 0.5) * 18;
    const dyStep = 24 + rand() * 28;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    const pts: Array<[number, number]> = [[cx, cy]];
    for (let s = 0; s < segs; s++) {
      cx += dxBias + (rand() - 0.5) * 28;
      cy += dyStep;
      pts.push([cx, cy]);
      ctx.lineTo(cx, cy);
    }
    // Glossy dark bitumen crack sealant
    ctx.strokeStyle = isWetTrack ? 'rgba(6, 8, 12, 0.52)' : 'rgba(14, 15, 18, 0.42)';
    ctx.lineWidth = surfaceTheme === 'kronos' ? 2.5 : 4.2 + rand() * 2.8;
    ctx.stroke();

    // Fine fracture hairline down the center of the sealant
    ctx.beginPath();
    ctx.moveTo(pts[0][0] + 0.5, pts[0][1]);
    for (let p = 1; p < pts.length; p++) {
      ctx.lineTo(pts[p][0] + 0.5, pts[p][1]);
    }
    ctx.strokeStyle = 'rgba(205, 212, 224, 0.08)';
    ctx.lineWidth = 1.0;
    ctx.stroke();
  }

  // 5. Biome-aware shoulder bleed-in (dust / regolith / gravel / frost accumulating along curbs)
  const shoulderColor =
    surfaceTheme === 'mars'
      ? [118, 66, 42]
      : surfaceTheme === 'luna'
      ? [118, 124, 138]
      : surfaceTheme === 'frost'
      ? [164, 192, 216]
      : surfaceTheme === 'kronos'
      ? [18, 22, 30]
      : [76, 72, 62];
  const shoulderStrength =
    surfaceTheme === 'frost' ? 0.34 : surfaceTheme === 'mars' ? 0.32 : surfaceTheme === 'luna' ? 0.24 : 0.22;

  const leftBleed = ctx.createLinearGradient(0, 0, 148, 0);
  leftBleed.addColorStop(0.0, `rgba(${shoulderColor[0]}, ${shoulderColor[1]}, ${shoulderColor[2]}, ${shoulderStrength})`);
  leftBleed.addColorStop(0.45, `rgba(${shoulderColor[0]}, ${shoulderColor[1]}, ${shoulderColor[2]}, ${shoulderStrength * 0.38})`);
  leftBleed.addColorStop(1.0, `rgba(${shoulderColor[0]}, ${shoulderColor[1]}, ${shoulderColor[2]}, 0.0)`);
  ctx.fillStyle = leftBleed;
  ctx.fillRect(0, 0, 148, 1024);

  const rightBleed = ctx.createLinearGradient(1024, 0, 1024 - 148, 0);
  rightBleed.addColorStop(0.0, `rgba(${shoulderColor[0]}, ${shoulderColor[1]}, ${shoulderColor[2]}, ${shoulderStrength})`);
  rightBleed.addColorStop(0.45, `rgba(${shoulderColor[0]}, ${shoulderColor[1]}, ${shoulderColor[2]}, ${shoulderStrength * 0.38})`);
  rightBleed.addColorStop(1.0, `rgba(${shoulderColor[0]}, ${shoulderColor[1]}, ${shoulderColor[2]}, 0.0)`);
  ctx.fillStyle = rightBleed;
  ctx.fillRect(1024 - 148, 0, 148, 1024);

  // Fine mineral grit / frost speckles scattered organically along both curb aprons
  for (let g = 0; g < 680; g++) {
    const isLeft = g % 2 === 0;
    const dist = Math.pow(rand(), 1.8) * 135;
    const gx = isLeft ? dist : 1024 - dist;
    const gy = rand() * 1024;
    const sz = 1.0 + rand() * 2.8;
    const bright = rand() > 0.45 ? 1.12 : 0.78;
    const rr = Math.min(255, Math.round(shoulderColor[0] * bright));
    const gg = Math.min(255, Math.round(shoulderColor[1] * bright));
    const bb = Math.min(255, Math.round(shoulderColor[2] * bright));
    ctx.fillStyle = `rgba(${rr}, ${gg}, ${bb}, ${0.14 + rand() * 0.28})`;
    ctx.fillRect(gx, gy, sz, sz * (0.8 + rand() * 0.9));
  }

  // 6. Weathered dashed centerline & crisp shoulder boundary stripes aligned to curbs
  ctx.fillStyle = isWetTrack ? 'rgba(218, 226, 238, 0.50)' : 'rgba(226, 232, 240, 0.60)';
  for (let y = 32; y < 1024; y += 256) {
    ctx.fillRect(507, y, 10, 128);
  }
  ctx.fillStyle = isWetTrack ? 'rgba(222, 228, 238, 0.70)' : 'rgba(228, 232, 238, 0.78)';
  ctx.fillRect(28, 0, 14, 1024);
  ctx.fillRect(1024 - 42, 0, 14, 1024);
  ctx.fillStyle = surfaceTheme === 'frost' ? 'rgba(125, 211, 252, 0.30)' : 'rgba(245, 158, 11, 0.30)';
  ctx.fillRect(50, 0, 5, 1024);
  ctx.fillRect(1024 - 55, 0, 5, 1024);

  // 7. Organic paint chipping & tire scuff erosion across lane markings (replaces crude uniform blocks)
  for (let i = 0; i < 240; i++) {
    const sy = rand() * 1024;
    const w = 2 + rand() * 12;
    const h = 2 + rand() * 10;
    const alpha = 0.22 + rand() * 0.36;
    ctx.fillStyle = `rgba(18, 22, 28, ${alpha})`;
    if (i % 3 === 0) ctx.fillRect(26 + rand() * 16, sy, w, h);
    else if (i % 3 === 1) ctx.fillRect(1024 - 44 + rand() * 16, sy, w, h);
    else ctx.fillRect(506 + rand() * 12, sy, Math.min(8, w), h);
  }

  // Faint diagonal tire smear crossing center paint near worn sections
  ctx.strokeStyle = 'rgba(12, 14, 18, 0.16)';
  for (let st = 0; st < 16; st++) {
    const sy = rand() * 1024;
    ctx.lineWidth = 4 + rand() * 8;
    ctx.beginPath();
    ctx.moveTo(460 + rand() * 40, sy);
    ctx.lineTo(540 + rand() * 40, sy + 60 + rand() * 90);
    ctx.stroke();
  }

  compositedAsphaltCanvasCache.set(cacheKey, c);
  return c;
}

function createRotated90NormalCanvas(
  image: CanvasImageSource,
  cacheKey: string,
): HTMLCanvasElement | null {
  const cached = rotatedNormal90CanvasCache.get(cacheKey);
  if (cached) return cached;

  const size = 1024;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return null;

  ctx.save();
  ctx.translate(0, size);
  ctx.rotate(-Math.PI / 2);
  ctx.drawImage(image, 0, 0, size, size);
  ctx.restore();

  // Rotate tangent-space normal vector XY 90° CCW so shading matches rotated texels: (nx, ny) -> (-ny, nx)
  const imgData = ctx.getImageData(0, 0, size, size);
  const d = imgData.data;
  for (let i = 0; i < d.length; i += 4) {
    const r = d[i];
    const g = d[i + 1];
    d[i] = 255 - g;
    d[i + 1] = r;
  }
  ctx.putImageData(imgData, 0, 0);

  rotatedNormal90CanvasCache.set(cacheKey, c);
  return c;
}

function createRotated90GrayCanvas(
  image: CanvasImageSource,
  cacheKey: string,
): HTMLCanvasElement | null {
  const cached = rotatedGray90CanvasCache.get(cacheKey);
  if (cached) return cached;

  const size = 1024;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return null;

  ctx.save();
  ctx.translate(0, size);
  ctx.rotate(-Math.PI / 2);
  ctx.drawImage(image, 0, 0, size, size);
  ctx.restore();

  rotatedGray90CanvasCache.set(cacheKey, c);
  return c;
}

function createCompositedCurbCanvas(
  concreteImg: CanvasImageSource,
  curbOverlayImg: CanvasImageSource,
  isWetTrack: boolean,
  aoImg: CanvasImageSource | null = null,
): HTMLCanvasElement | null {
  const cacheKey = `${isWetTrack ? 'wet' : 'dry'}|${aoImg ? 'ao1' : 'ao0'}`;
  const cached = compositedCurbCanvasCache.get(cacheKey);
  if (cached) return cached;

  const size = 512;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return null;

  // Base FIA concrete block layout with expansion joints, chipped edges, tire scuffs & contact AO
  ctx.drawImage(curbOverlayImg, 0, 0, size, size);

  // Stamp real 2K Poly Haven painted_concrete_02 micro-grain & cracks over both painted and exposed blocks
  ctx.save();
  ctx.globalCompositeOperation = 'overlay';
  ctx.globalAlpha = 0.72;
  ctx.drawImage(concreteImg, 0, 0, size, size);
  ctx.globalCompositeOperation = 'multiply';
  ctx.globalAlpha = 0.24;
  ctx.drawImage(concreteImg, 0, 0, size, size);
  if (aoImg) {
    ctx.globalCompositeOperation = 'multiply';
    ctx.globalAlpha = 0.52;
    ctx.drawImage(aoImg, 0, 0, size, size);
  }
  ctx.restore();

  if (isWetTrack) {
    ctx.fillStyle = 'rgba(10, 14, 22, 0.22)';
    ctx.fillRect(0, 0, size, size);
  }

  compositedCurbCanvasCache.set(cacheKey, c);
  return c;
}

function createCompositedGuardrailCanvas(
  zincImg: CanvasImageSource,
  rustImg: CanvasImageSource | null,
  railOverlayImg: CanvasImageSource,
  rustStrength: number,
  isWetTrack: boolean,
): HTMLCanvasElement | null {
  const cacheKey = `${rustStrength.toFixed(2)}|${isWetTrack ? 'wet' : 'dry'}|${rustImg ? 'r1' : 'r0'}`;
  const cached = compositedGuardrailCanvasCache.get(cacheKey);
  if (cached) return cached;

  const W = 1024;
  const H = 512;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d');
  if (!ctx) return null;

  // 1. Tile galvanized corrugated_iron photo rotated 90° CCW twice across 1024x512 (1:1 aspect, zero stretch)
  for (let tile = 0; tile < 2; tile++) {
    ctx.save();
    ctx.translate(tile * 512, H);
    ctx.rotate(-Math.PI / 2);
    ctx.drawImage(zincImg, 0, 0, H, 512);
    ctx.restore();
  }

  // Slight metallic brightness/coolness balance so steel reads crisp under night headlights & daylight
  ctx.fillStyle = isWetTrack ? 'rgba(12, 18, 28, 0.20)' : 'rgba(205, 214, 226, 0.08)';
  ctx.fillRect(0, 0, W, H);

  // 2. Subtle biome-scaled rusty_metal_04 weathering masked near bottom splash band & bolt stations
  if (rustImg && rustStrength > 0.01) {
    const rCanvas = document.createElement('canvas');
    rCanvas.width = W;
    rCanvas.height = H;
    const rCtx = rCanvas.getContext('2d');
    if (rCtx) {
      // Build combined alpha mask first (bottom road-splash band + bolt stations), then mask rustImg via source-in
      const bottomMask = rCtx.createLinearGradient(0, 0, 0, H);
      bottomMask.addColorStop(0.0, 'rgba(255,255,255,0.08)');
      bottomMask.addColorStop(0.32, 'rgba(255,255,255,0.03)');
      bottomMask.addColorStop(0.68, 'rgba(255,255,255,0.08)');
      bottomMask.addColorStop(0.86, 'rgba(255,255,255,0.45)');
      bottomMask.addColorStop(1.0, 'rgba(255,255,255,0.88)');
      rCtx.fillStyle = bottomMask;
      rCtx.fillRect(0, 0, W, H);

      for (const bx of [22, 490, 534, 1002]) {
        for (const by of [H * 0.2, H * 0.8]) {
          const g = rCtx.createRadialGradient(bx, by, 4, bx, by, 64);
          g.addColorStop(0, 'rgba(255,255,255,0.72)');
          g.addColorStop(1, 'rgba(255,255,255,0)');
          rCtx.fillStyle = g;
          rCtx.fillRect(bx - 66, Math.max(0, by - 66), 132, 132);
        }
      }

      rCtx.globalCompositeOperation = 'source-in';
      rCtx.drawImage(rustImg, 0, 0, W, H);

      ctx.save();
      ctx.globalCompositeOperation = 'multiply';
      ctx.globalAlpha = Math.min(0.65, rustStrength * 1.15);
      ctx.drawImage(rCanvas, 0, 0);
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = Math.min(0.42, rustStrength * 0.72);
      ctx.drawImage(rCanvas, 0, 0);
      ctx.restore();
    }
  }

  // 3. Layer procedural engineering details (bolts, lap seams, scrape marks, tire smears, splash grime)
  ctx.save();
  ctx.globalCompositeOperation = 'multiply';
  ctx.globalAlpha = 0.62;
  ctx.drawImage(railOverlayImg, 0, 0, W, H);
  ctx.restore();

  // 4. Re-stamp razor-sharp recessed dark anodized LED channel bezel along W-beam valley (40..60% H)
  const chTop = Math.round(H * 0.40);
  const chBot = Math.round(H * 0.60);
  ctx.fillStyle = '#0d1118';
  ctx.fillRect(0, chTop, W, chBot - chTop);
  ctx.fillStyle = 'rgba(220, 232, 248, 0.28)';
  ctx.fillRect(0, chTop - 2, W, 2);
  ctx.fillRect(0, chBot, W, 2);

  // Subtle vertical lap-joint seams & crisp bolt heads on top of the zinc photo
  for (const sx of [0, 512]) {
    ctx.fillStyle = 'rgba(6, 9, 14, 0.72)';
    ctx.fillRect(sx, 0, 4, H);
    ctx.fillStyle = 'rgba(235, 242, 250, 0.30)';
    ctx.fillRect(sx + 4, 0, 2, H);
  }
  const boltYs = [Math.round(H * 0.20), Math.round(H * 0.80)];
  for (const bx of [22, 490, 534, 1002]) {
    for (const by of boltYs) {
      ctx.fillStyle = 'rgba(12, 16, 22, 0.62)';
      ctx.beginPath();
      ctx.arc(bx, by, 10, 0, Math.PI * 2);
      ctx.fill();
      const bg = ctx.createRadialGradient(bx - 2, by - 2, 1, bx, by, 7);
      bg.addColorStop(0, '#c8d2de');
      bg.addColorStop(1, '#4b5563');
      ctx.fillStyle = bg;
      ctx.beginPath();
      ctx.arc(bx, by, 7, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  compositedGuardrailCanvasCache.set(cacheKey, c);
  return c;
}

export function createGuardrailAccentMaterial(
  uPlayerPos: { value: THREE.Vector3 },
  uPlayerFwd: { value: THREE.Vector2 },
  accentHex: number,
  isLowVisTrack: boolean,
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uPlayerPos,
      uPlayerFwd,
      uAccentColor: { value: new THREE.Color(accentHex) },
      uLowVis: { value: isLowVisTrack ? 1.0 : 0.0 },
    },
    vertexShader: /* glsl */ `
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;
      varying vec2 vRailUv;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        vWorldNormal = normalize(mat3(modelMatrix) * normal);
        vRailUv = uv;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uPlayerPos;
      uniform vec2 uPlayerFwd;
      uniform vec3 uAccentColor;
      uniform float uLowVis;
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;
      varying vec2 vRailUv;
      void main() {
        vec3 toFrag = vWorldPos - uPlayerPos;
        float dist = length(toFrag);
        vec2 fwd = normalize(uPlayerFwd + vec2(0.0001));
        vec2 rightXZ = vec2(-fwd.y, fwd.x);
        vec2 dirXZ = normalize(toFrag.xz + vec2(0.0001));
        float forwardDot = dot(dirXZ, fwd);
        float rightSide = dot(dirXZ, rightXZ);

        // Real ECE R112 asymmetric highway reach: right guardrail reflects slightly farther than left,
        // and rails behind the front axle drop cleanly into dark shadow.
        float maxReach = mix(66.0, 82.0, smoothstep(-0.25, 0.25, rightSide));
        float inCone = smoothstep(0.04, 0.56, forwardDot);
        float distFall = 1.0 - smoothstep(8.0, maxReach, dist);
        float closeSweep = 1.0 - smoothstep(2.0, 28.0, dist);
        float beam = inCone * distFall;

        // Recessed machined LED housing inside the W-beam trough:
        // dark bezel edges top/bottom + crisp optical fiber core along center + segmented aluminum dividers every ~2.1m
        float coreProfile = smoothstep(0.0, 0.28, vRailUv.y) * smoothstep(1.0, 0.72, vRailUv.y);
        float hotCore = exp(-pow((vRailUv.y - 0.5) * 4.2, 2.0));
        float modPhase = fract(vRailUv.x * 2.0);
        float mullionGap = smoothstep(0.025, 0.06, modPhase) * smoothstep(0.975, 0.94, modPhase);
        float dustVar = 0.80 + 0.20 * sin(vRailUv.x * 7.3 + sin(vRailUv.x * 2.1));

        // Subtle architectural shadow modulation from passing canyon walls / overhead gantries
        float shadowBand = 0.72 + 0.28 * smoothstep(-0.35, 0.55, sin(vWorldPos.x * 0.085 + vWorldPos.z * 0.085));
        // Grazing-angle retro-reflection boost
        vec3 viewDir = normalize(cameraPosition - vWorldPos);
        float grazing = pow(1.0 - abs(dot(normalize(vWorldNormal), viewDir)), 1.6);

        float dayBase = 0.72 * shadowBand;
        float nightBase = 0.14 * shadowBand;
        float baseLevel = mix(dayBase, nightBase, uLowVis);

        float headlightBounce = beam * (0.95 + closeSweep * 0.72 + grazing * 0.38) * uLowVis;
        float energy = (baseLevel + headlightBounce) * coreProfile * mullionGap * dustVar;
        vec3 bezelCol = vec3(0.04, 0.05, 0.07);
        vec3 col = mix(bezelCol, uAccentColor * (0.72 + 0.58 * hotCore), clamp(energy, 0.0, 1.4));
        // Subtle crisp white-cyan fiber-optic filament sheen inside center diffuser
        col += vec3(0.88, 0.96, 1.0) * (hotCore * mullionGap * energy * 0.24);
        // Subtle specular glint strictly inside the brightest headlight sweep
        col += vec3(1.0, 0.94, 0.84) * (pow(max(beam, 0.0), 2.1) * (0.16 + grazing * 0.2) * uLowVis * mullionGap);
        // Hue-preserving soft-knee roll-off ONLY at point-blank 2.5–5.0m in low-vis so glare stays crisp without whiteout
        float closeBlindZone = (1.0 - smoothstep(2.5, 5.0, dist)) * uLowVis;
        float colPeak = max(col.r, max(col.g, col.b));
        if (closeBlindZone > 0.001 && colPeak > 0.78) {
          float excess = colPeak - 0.78;
          float rolled = 0.78 + excess / (1.0 + excess * 4.0);
          col *= mix(colPeak, rolled, closeBlindZone) / colPeak;
        }
        gl_FragColor = vec4(col, 1.0);
      }
    `,
    side: THREE.DoubleSide,
    toneMapped: true,
  });
}

export interface StandaloneBoostChevronRig {
  group: THREE.Group;
  phaseMats: THREE.MeshStandardMaterial[];
  glowMat: THREE.MeshBasicMaterial;
  dispose: () => void;
}

export function updateBoostChevronWave(
  phaseMats: THREE.MeshStandardMaterial[],
  glowMat: THREE.MeshBasicMaterial | null,
  elapsed: number,
): void {
  for (let i = 0; i < phaseMats.length; i++) {
    const wave = 0.5 + 0.5 * Math.sin(elapsed * 8.2 - i * 1.18);
    const peak = wave * wave * wave;
    const mat = phaseMats[i];
    mat.emissiveIntensity = 0.36 + peak * 2.45;
    mat.emissive.setRGB(
      0.04 + peak * 0.72,
      0.48 + peak * 0.48,
      0.82 + peak * 0.18,
    );
  }
  if (glowMat) {
    glowMat.opacity = 0.30 + Math.sin(elapsed * 4.6) * 0.06;
  }
}

/**
 * Builds the exact sculpted 3D beveled boost chevron pad used on live race tracks
 * (pointing strictly toward +Z FORWARD) with animated 4-phase LED wave materials
 * and a feathered additive ground glow pool.
 */
export function createStandaloneBoostChevronRig(
  scaleX = 1,
  scaleZ = 1,
): StandaloneBoostChevronRig {
  const g = new THREE.Group();
  const buildChevronGeo = (RaceTrack as unknown as {
    makeSculptedChevronGeometry: (w: number, l: number, t: number, h: number) => THREE.ExtrudeGeometry;
  }).makeSculptedChevronGeometry;
  const buildGlowTex = (RaceTrack as unknown as {
    makeFeatheredGlowTexture: (a: string, b: string, c: string) => THREE.CanvasTexture;
  }).makeFeatheredGlowTexture;

  const boostBladeGeo = buildChevronGeo(3.25, 1.48, 0.44, 0.02);
  const boostCradleGeo = buildChevronGeo(3.48, 1.66, 0.58, 0.013);
  const boostGlowGeo = new THREE.PlaneGeometry(5.6, 10.6);
  boostGlowGeo.rotateX(-Math.PI / 2);
  const tabGeo = new THREE.BoxGeometry(0.14, 0.028, 0.86);
  const tabPipBoostGeo = new THREE.BoxGeometry(0.055, 0.016, 0.56);

  const housingMat = new THREE.MeshStandardMaterial({
    color: 0x0d131d,
    roughness: 0.34,
    metalness: 0.86,
    envMapIntensity: 1.25,
  });
  const tabMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.38,
    metalness: 0.82,
    envMapIntensity: 1.2,
  });
  const phaseMats = [0, 1, 2, 3].map(
    () =>
      new THREE.MeshStandardMaterial({
        color: 0x0c4a6e,
        emissive: 0x38bdf8,
        emissiveIntensity: 1.4,
        roughness: 0.16,
        metalness: 0.35,
        envMapIntensity: 1.3,
      }),
  );
  const boostGlowTex = buildGlowTex(
    'rgba(56, 189, 248, 0.72)',
    'rgba(14, 165, 233, 0.34)',
    'rgba(2, 132, 199, 0.08)',
  );
  const glowMat = new THREE.MeshBasicMaterial({
    map: boostGlowTex,
    transparent: true,
    opacity: 0.36,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
  });
  const tabPipBoostMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });

  const markShared = (m: THREE.Mesh) => {
    m.userData.sharedGeometry = true;
    m.userData.sharedMaterial = true;
    return m;
  };

  const glow = markShared(new THREE.Mesh(boostGlowGeo, glowMat));
  glow.position.set(0, 0.015, 0);
  glow.scale.set(scaleX, 1, scaleZ);
  g.add(glow);

  // 4 sculpted beveled chevrons pointing strictly toward +Z (FORWARD)
  const zPositions = [-2.85, -0.95, 0.95, 2.85];
  for (let i = 0; i < 4; i++) {
    const z = zPositions[i] * scaleZ;
    const cradle = markShared(new THREE.Mesh(boostCradleGeo, housingMat));
    cradle.position.set(0, 0.008, z);
    cradle.scale.set(scaleX, 1, scaleZ);
    const blade = markShared(new THREE.Mesh(boostBladeGeo, phaseMats[i]));
    blade.position.set(0, 0.021, z);
    blade.scale.set(scaleX, 1, scaleZ);
    g.add(cradle, blade);
  }

  // Ultra-low-profile brushed titanium corner anchor tabs
  const xTab = 2.08 * scaleX;
  const zEnds = [-3.05 * scaleZ, 3.05 * scaleZ];
  for (const sx of [-xTab, xTab]) {
    for (const sz of zEnds) {
      const tab = markShared(new THREE.Mesh(tabGeo, tabMat));
      tab.position.set(sx, 0.014, sz);
      const pip = markShared(new THREE.Mesh(tabPipBoostGeo, tabPipBoostMat));
      pip.position.set(sx, 0.028, sz);
      g.add(tab, pip);
    }
  }

  return {
    group: g,
    phaseMats,
    glowMat,
    dispose: () => {
      boostBladeGeo.dispose();
      boostCradleGeo.dispose();
      boostGlowGeo.dispose();
      tabGeo.dispose();
      tabPipBoostGeo.dispose();
      housingMat.dispose();
      tabMat.dispose();
      tabPipBoostMat.dispose();
      glowMat.dispose();
      phaseMats.forEach((m) => m.dispose());
      boostGlowTex.dispose();
    },
  };
}
