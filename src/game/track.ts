import * as THREE from 'three';
import {
  buildCommsTower,
  buildExplosiveBarrelCluster,
  buildFloodlightTower,
  buildFuelTankComplex,
  buildOverheadTrussArch,
  buildPickupMesh,
  buildPowerGenerator,
  buildShoulderProp,
  buildSpectatorGrandstand,
  buildThermalHazardMesh,
  buildVentilationShaft,
} from './models';
import { CollapsingSegmentSpec } from './collapsingTrack';
import { ProceduralTextures } from './textures';
import { PlanetConfig, PlanetId } from './types';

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
  mesh: THREE.Group;
}

export interface BoostPad {
  t: number;
  x: number;
  y: number;
  z: number;
  tx: number;
  tz: number;
  mesh: THREE.Mesh;
}

export interface RepulsorStrip {
  x: number;
  y: number;
  z: number;
  tx: number;
  tz: number;
  mesh: THREE.Mesh;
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

  if (planetId === 'luna_crater') {
    return [
      new THREE.Vector3(0, 4, -182),
      new THREE.Vector3(160, 10, -168),
      new THREE.Vector3(224, 34, -68),
      new THREE.Vector3(144, 20, 16),
      new THREE.Vector3(198, 8, 128),
      new THREE.Vector3(84, -8, 186),
      new THREE.Vector3(-34, 14, 122),
      new THREE.Vector3(-138, 28, 168),
      new THREE.Vector3(-220, 22, 46),
      new THREE.Vector3(-156, 8, -56),
      new THREE.Vector3(-196, 14, -148),
    ];
  }

  if (planetId === 'new_mojave') {
    return [
      new THREE.Vector3(0, 4, -176),
      new THREE.Vector3(168, 14, -160),
      new THREE.Vector3(222, 30, -52),
      new THREE.Vector3(174, 36, 68),
      new THREE.Vector3(64, 18, 86),
      new THREE.Vector3(14, -7, 168),
      new THREE.Vector3(-108, 6, 172),
      new THREE.Vector3(-164, 24, 92),
      new THREE.Vector3(-224, 32, -24),
      new THREE.Vector3(-168, 12, -148),
    ];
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

  if (planetId === 'new_mojave') {
    return {
      ramps: [
        { t: 0.11, lat: 0 },
        { t: 0.255, lat: 0 },
        { t: 0.41, lat: 0 },
        { t: 0.6, lat: 0 },
        { t: 0.76, lat: 0 },
        { t: 0.89, lat: 0 },
      ],
      boosts: [
        { t: 0.06, lat: -4.2 },
        { t: 0.19, lat: 3.8 },
        { t: 0.35, lat: -4.2 },
        { t: 0.52, lat: 4.2 },
        { t: 0.68, lat: -4.2 },
        { t: 0.84, lat: 3.8 },
        { t: 0.94, lat: -3.8 },
      ],
      repulsors: [
        { t: 0.23, lat: 4.0 },
        { t: 0.49, lat: -4.6 },
        { t: 0.72, lat: 4.2 },
      ],
      oils: [
        { t: 0.15, lat: 0 },
        { t: 0.39, lat: 4.2 },
        { t: 0.64, lat: -4.2 },
        { t: 0.79, lat: 0 },
      ],
      pickups: [
        { t: 0.08, lat: 4.4, kind: 'ammo' },
        { t: 0.14, lat: -3.8, kind: 'nitro' },
        { t: 0.21, lat: -4.2, kind: 'cash' },
        { t: 0.31, lat: 0, kind: 'repair' },
        { t: 0.41, lat: 4.2, kind: 'ammo' },
        { t: 0.5, lat: -3.8, kind: 'nitro' },
        { t: 0.54, lat: -4.2, kind: 'cash' },
        { t: 0.66, lat: 0, kind: 'repair' },
        { t: 0.78, lat: 3.8, kind: 'ammo' },
        { t: 0.92, lat: -4.0, kind: 'nitro' },
      ],
      barrels: [
        { t: 0.1, lat: 7.2 },
        { t: 0.25, lat: -7.0 },
        { t: 0.37, lat: 7.2 },
        { t: 0.54, lat: -7.2 },
        { t: 0.65, lat: 7.4 },
        { t: 0.79, lat: -6.8 },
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

  // obsidian_core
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
  if (planetId === 'chem_vi' || planetId === 'drakonis' || planetId === 'new_mojave') {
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
  if (planetId === 'chem_vi' || planetId === 'drakonis' || planetId === 'new_mojave') {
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
  return [
    { id: 'obs_gap_1', tStart: 0.34, tEnd: 0.36, kind: 'right' },
    { id: 'obs_gap_2', tStart: 0.45, tEnd: 0.468, kind: 'full', hasLaunchRamp: true },
  ];
}

function getCollapsingDefs(planetId: PlanetId): Array<{ id: string; tStart: number; tEnd: number }> {
  if (planetId === 'chem_vi' || planetId === 'drakonis' || planetId === 'new_mojave') {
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
}> {
  if (planetId === 'chem_vi' || planetId === 'drakonis' || planetId === 'new_mojave') {
    return [];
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
}> {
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
  if (planetId === 'new_mojave') {
    return [
      { id: 'moj_rc_hangar', kind: 'hangar', tEntry: 0.17, tExit: 0.26, side: 1 },
      { id: 'moj_rc_overpass', kind: 'overpass', tEntry: 0.6, tExit: 0.69, side: -1 },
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
  return [
    { id: 'obs_rc_hangar', kind: 'hangar', tEntry: 0.315, tExit: 0.42, side: 1 },
    { id: 'obs_rc_overpass', kind: 'overpass', tEntry: 0.83, tExit: 0.915, side: -1 },
  ];
}

function buildShortcutCurve(
  getSample: (t: number) => TrackSample,
  def: { tEntry: number; tExit: number; side: -1 | 1 },
): THREE.CatmullRomCurve3 {
  const sIn = getSample(def.tEntry);
  const sMid = getSample((def.tEntry + def.tExit) * 0.5);
  const sOut = getSample(def.tExit);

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
    .add(new THREE.Vector3(sIn.tx * 20 + sIn.nx * def.side * 16, sIn.ty * 6, sIn.tz * 20 + sIn.nz * def.side * 16));
  const p3 = pOut
    .clone()
    .add(
      new THREE.Vector3(-sOut.tx * 20 + sOut.nx * def.side * 16, -sOut.ty * 6, -sOut.tz * 20 + sOut.nz * def.side * 16),
    );
  const pMid = new THREE.Vector3(
    (p1.x + p3.x) * 0.5 + sMid.nx * def.side * 22,
    (sIn.y + sOut.y) * 0.5 + 1.2,
    (p1.z + p3.z) * 0.5 + sMid.nz * def.side * 22,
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
  public shortcutMinimapPaths: string[] = [];
  public totalLength = 0;

  public minimapPath = '';
  private minX = -240;
  private maxX = 240;
  private minZ = -240;
  private maxZ = 240;

  private ownedTextures: THREE.Texture[] = [];
  private ventRotors: THREE.Group[] = [];
  private blinkingBeacons: THREE.Mesh[] = [];
  private generatorCores: THREE.Mesh[] = [];
  private animatedBoostTexture: THREE.Texture | null = null;
  private animatedBoostMat: THREE.MeshBasicMaterial | null = null;
  private cloudLayer: THREE.Group | null = null;

  constructor(planet: PlanetConfig, textures: ProceduralTextures) {
    const controlPts = getControlPoints(planet.id);
    const curve = new THREE.CatmullRomCurve3(controlPts, true, 'catmullrom', 0.5);
    this.totalLength = curve.getLength();

    let minX = Infinity;
    let maxX = -Infinity;
    let minZ = Infinity;
    let maxZ = -Infinity;

    const widthSectors = getWidthSectors(planet.id);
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
      const { halfWidth, lanes } = evalWidthAtT(widthSectors, t);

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
      });
    }

    const allBranchDefs: Array<{
      id: string;
      tEntry: number;
      tExit: number;
      side: -1 | 1;
      isRouteChanger: boolean;
      routeChangerKind?: 'hangar' | 'overpass';
    }> = [
      ...getShortcutDefs(planet.id).map((d) => ({ ...d, isRouteChanger: false })),
      ...getRouteChangerDefs(planet.id).map((d) => ({
        id: d.id,
        tEntry: d.tEntry,
        tExit: d.tExit,
        side: d.side,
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

  public unlockRouteChangerBranch(id: string): ShortcutBranch | null {
    const sc = this.shortcuts.find((item) => item.id === id);
    if (!sc) return null;
    if (sc.unlocked !== true) {
      sc.unlocked = true;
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
    }
    return sc;
  }

  public updateEnvironment(dt: number, elapsed: number): void {
    // 1. Scroll boost pad chevrons forward & pulse glow
    if (this.animatedBoostTexture) {
      this.animatedBoostTexture.offset.y = (this.animatedBoostTexture.offset.y + dt * 2.4) % 1;
    }
    if (this.animatedBoostMat) {
      this.animatedBoostMat.opacity = 0.84 + Math.sin(elapsed * 8) * 0.14;
    }

    // 2. Spin industrial ventilation shaft turbine rotors
    for (let i = 0; i < this.ventRotors.length; i++) {
      this.ventRotors[i].rotation.y += dt * 7.5;
    }

    // 3. Pulse warning beacons on comms towers & arches
    for (let i = 0; i < this.blinkingBeacons.length; i++) {
      const b = this.blinkingBeacons[i];
      const pulse = Math.sin(elapsed * 4.5 + i * 1.3) > 0.15;
      b.visible = pulse;
    }

    // 4. Throb power generator plasma cores
    for (let i = 0; i < this.generatorCores.length; i++) {
      const mat = this.generatorCores[i].material as THREE.MeshStandardMaterial;
      mat.emissiveIntensity = 1.45 + Math.sin(elapsed * 5.2 + i) * 0.65;
    }

    // 5. Gently drift high-altitude clouds
    if (this.cloudLayer) {
      this.cloudLayer.rotation.y += dt * 0.012;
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
    const isFrost = planet.id === 'drakonis' || planet.id === 'cryo_spire';
    const isLuna = planet.biomeTheme === 'luna';
    const isVolcano = planet.biomeTheme === 'mars';

    // 1. 3D Skybox Dome (textured nebula/starfield atmospheric sphere)
    const skyMat = new THREE.MeshBasicMaterial({
      map: textures.skyDome,
      color: isLuna ? 0x94a3b8 : isFrost ? 0xbae6fd : isVolcano ? 0xfecdd3 : 0xfed7aa,
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
    });
    const skyDome = new THREE.Mesh(new THREE.SphereGeometry(520, 32, 20), skyMat);
    this.group.add(skyDome);

    if (isLuna) {
      // Crisp deep-space starfield particles & Earth rising over lunar horizon
      const starVerts: number[] = [];
      for (let s = 0; s < 320; s++) {
        const theta = (s * 2.39996) % (Math.PI * 2);
        const phi = Math.acos(THREE.MathUtils.clamp(0.08 + ((s * 0.61803) % 0.92), 0.05, 0.99));
        const r = 470;
        starVerts.push(
          r * Math.sin(phi) * Math.cos(theta),
          r * Math.cos(phi),
          r * Math.sin(phi) * Math.sin(theta),
        );
      }
      const starGeo = new THREE.BufferGeometry();
      starGeo.setAttribute('position', new THREE.Float32BufferAttribute(starVerts, 3));
      const stars = new THREE.Points(
        starGeo,
        new THREE.PointsMaterial({ color: 0xe2e8f0, size: 2.2, fog: false }),
      );
      this.group.add(stars);

      const earthGroup = new THREE.Group();
      const earthSphere = new THREE.Mesh(
        new THREE.SphereGeometry(42, 26, 20),
        new THREE.MeshStandardMaterial({
          color: 0x0284c7,
          emissive: 0x0369a1,
          emissiveIntensity: 0.42,
          roughness: 0.65,
          fog: false,
        }),
      );
      const earthCloudRing = new THREE.Mesh(
        new THREE.SphereGeometry(43.2, 20, 14),
        new THREE.MeshBasicMaterial({
          color: 0xe0f2fe,
          transparent: true,
          opacity: 0.28,
          wireframe: true,
          fog: false,
        }),
      );
      const earthHalo = new THREE.Mesh(
        new THREE.RingGeometry(43.5, 49, 40),
        new THREE.MeshBasicMaterial({
          color: 0x38bdf8,
          transparent: true,
          opacity: 0.22,
          side: THREE.DoubleSide,
          fog: false,
        }),
      );
      earthHalo.lookAt(0, -1, 1);
      earthGroup.add(earthSphere, earthCloudRing, earthHalo);
      earthGroup.position.set(-240, 185, -350);
      this.group.add(earthGroup);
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

      // 3. Drifting Volumetric Cloud Ring Band (only in atmospheres, omitted in lunar vacuum)
      const cloudGroup = new THREE.Group();
      const cloudMat = new THREE.MeshBasicMaterial({
        color: isFrost ? 0xe0f2fe : isVolcano ? 0xfca5a5 : 0xfdba74,
        transparent: true,
        opacity: 0.16,
        depthWrite: false,
        fog: false,
      });
      for (let c = 0; c < 18; c++) {
        const a = (c / 18) * Math.PI * 2;
        const dist = 340 + (c % 3) * 28;
        const puff = new THREE.Mesh(new THREE.DodecahedronGeometry(22 + (c % 4) * 7, 1), cloudMat);
        puff.scale.set(2.4, 0.38, 1.3);
        puff.position.set(Math.cos(a) * dist, 95 + (c % 5) * 14, Math.sin(a) * dist);
        puff.rotation.y = -a;
        cloudGroup.add(puff);
      }
      this.cloudLayer = cloudGroup;
      this.group.add(cloudGroup);
    }

    // 4. 360° Distant Industrial Skyline & Jagged Mountain Silhouettes on Horizon
    const silhouetteMat = new THREE.MeshStandardMaterial({
      color: planet.cliffHex,
      roughness: 0.95,
      flatShading: true,
    });
    const beaconMat = new THREE.MeshBasicMaterial({ color: planet.accentHex });

    for (let i = 0; i < 36; i++) {
      const a = (i / 36) * Math.PI * 2;
      const r = 345 + (i % 3) * 16;
      const sx = Math.cos(a) * r;
      const sz = Math.sin(a) * r;

      if (i % 3 === 0) {
        // Distant industrial refinery / lunar radar array megastructure silhouette
        const mega = new THREE.Group();
        const towerH = 48 + (i % 4) * 18;
        const body = new THREE.Mesh(new THREE.CylinderGeometry(8, 12, towerH, 8), silhouetteMat);
        body.position.y = towerH * 0.5 - 12;
        const sidePod = new THREE.Mesh(new THREE.BoxGeometry(22, towerH * 0.55, 14), silhouetteMat);
        sidePod.position.set(10, towerH * 0.27 - 12, 0);
        const topLight = new THREE.Mesh(new THREE.SphereGeometry(1.4, 6, 6), beaconMat);
        topLight.position.y = towerH - 11;
        mega.add(body, sidePod, topLight);
        mega.position.set(sx, 0, sz);
        mega.lookAt(0, 0, 0);
        this.group.add(mega);
      } else {
        // Sculpted distant mountain crag / lunar crater rim
        const peakH = (isLuna ? 38 : 52) + (i % 5) * 16;
        const peak = new THREE.Mesh(new THREE.ConeGeometry(28 + (i % 3) * 8, peakH, 6), silhouetteMat);
        peak.position.set(sx, peakH * 0.5 - 14, sz);
        peak.rotation.y = i * 0.7;
        this.group.add(peak);
      }
    }
  }

  private buildSculptedTerrain(planet: PlanetConfig, textures: ProceduralTextures): void {
    const size = 760;
    const segs = 96;
    const geo = new THREE.PlaneGeometry(size, size, segs, segs);
    geo.rotateX(-Math.PI / 2);

    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const vx = pos.getX(i);
      const vz = pos.getZ(i);
      const proj = this.projectPointCoarse(vx, vz);
      pos.setY(i, this.getTerrainFloorAt(vx, vz, proj));
    }
    geo.computeVertexNormals();

    const terrMat = new THREE.MeshStandardMaterial({
      color: planet.groundHex,
      map: textures.terrainGrit,
      bumpMap: textures.terrainBump,
      bumpScale: planet.biomeTheme === 'luna' ? 0.62 : 0.45,
      roughness: 0.94,
      metalness: 0.06,
      flatShading: true,
    });
    const terrain = new THREE.Mesh(geo, terrMat);
    terrain.receiveShadow = true;
    this.group.add(terrain);

    // Lower caldera / glacial lake / regolith dust basin with sculpted crater rings
    if (planet.biomeTheme === 'luna') {
      const regolithSea = new THREE.Mesh(
        new THREE.CircleGeometry(330, 32),
        new THREE.MeshStandardMaterial({
          color: 0x1e293b,
          roughness: 0.95,
          metalness: 0.08,
        }),
      );
      regolithSea.rotation.x = -Math.PI / 2;
      regolithSea.position.y = -12.2;
      this.group.add(regolithSea);

      // Sculpted lunar impact craters across the surface outside the roadbed
      const rimMat = new THREE.MeshStandardMaterial({
        color: 0x94a3b8,
        map: textures.terrainGrit,
        roughness: 0.92,
        flatShading: true,
      });
      const pitMat = new THREE.MeshStandardMaterial({
        color: 0x0f172a,
        roughness: 0.96,
      });
      for (let c = 0; c < 26; c++) {
        const a = (c * 2.39996) % (Math.PI * 2);
        const dist = 54 + ((c * 37) % 225);
        const cx = Math.cos(a) * dist;
        const cz = Math.sin(a) * dist;
        const rad = 7 + (c % 5) * 3.4;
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
      const lava = new THREE.Mesh(
        new THREE.CircleGeometry(330, 32),
        new THREE.MeshBasicMaterial({ color: planet.id === 'obsidian_core' ? 0xdb2777 : 0xea580c }),
      );
      lava.rotation.x = -Math.PI / 2;
      lava.position.y = -11.0;
      this.group.add(lava);
    } else if (planet.id === 'drakonis' || planet.id === 'cryo_spire') {
      const iceLake = new THREE.Mesh(
        new THREE.CircleGeometry(330, 32),
        new THREE.MeshStandardMaterial({
          color: 0x0284c7,
          roughness: 0.14,
          metalness: 0.5,
        }),
      );
      iceLake.rotation.x = -Math.PI / 2;
      iceLake.position.y = -12.5;
      this.group.add(iceLake);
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
    const neonIndices: number[] = [];

    const skirtVerts: number[] = [];
    const skirtIndices: number[] = [];

    const roadRepeatY = Math.round(this.totalLength / 20);
    const roadTex = textures.trackRoad.clone();
    roadTex.needsUpdate = true;
    roadTex.repeat.set(1, roadRepeatY);

    const roadBumpTex = textures.trackRoadBump.clone();
    roadBumpTex.needsUpdate = true;
    roadBumpTex.repeat.set(1, roadRepeatY);

    const roadRoughTex = textures.trackRoadRoughness.clone();
    roadRoughTex.needsUpdate = true;
    roadRoughTex.repeat.set(1, roadRepeatY);

    const curbTex = textures.curbStripe.clone();
    curbTex.needsUpdate = true;
    curbTex.repeat.set(1, Math.round(this.totalLength / 10));

    const railTex = textures.barrierSide.clone();
    railTex.needsUpdate = true;
    railTex.repeat.set(Math.round(this.totalLength / 12), 1);

    this.ownedTextures.push(roadTex, roadBumpTex, roadRoughTex, curbTex, railTex);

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

      // Continuous Armco double-wall guardrail ribbons
      const railTop = 1.38;
      const railBot = 0.42;
      railVerts.push(
        clx,
        cly + railBot,
        clz,
        clx,
        cly + railTop,
        clz,
        crx,
        cry + railBot,
        crz,
        crx,
        cry + railTop,
        crz,
      );
      railUvs.push(i / n, 0, i / n, 1, i / n, 0, i / n, 1);

      // Continuous glowing energy cross-bar along inner face of barrier
      const nlx = s.x - s.nx * (railOffset - 0.14);
      const nly = cly + 0.9;
      const nlz = s.z - s.nz * (railOffset - 0.14);
      const nrx = s.x + s.nx * (railOffset - 0.14);
      const nry = cry + 0.9;
      const nrz = s.z + s.nz * (railOffset - 0.14);
      neonVerts.push(
        nlx,
        nly - 0.1,
        nlz,
        nlx,
        nly + 0.1,
        nlz,
        nrx,
        nry - 0.1,
        nrz,
        nrx,
        nry + 0.1,
        nrz,
      );

      // Sculpted embankment cliff skirts under the roadbed
      skirtVerts.push(
        clx,
        cly,
        clz,
        clx - s.nx * 4.2,
        cly - 24,
        clz - s.nz * 4.2,
        crx,
        cry,
        crz,
        crx + s.nx * 4.2,
        cry - 24,
        crz + s.nz * 4.2,
      );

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
        const leftOpen = this.hasAnyShortcutMouth(tMid, -1) || gapKind === 'full';
        const rightOpen = this.hasAnyShortcutMouth(tMid, 1) || gapKind === 'full';

        if (!leftOpen) {
          if (!isCollapsingCutout && gapKind !== 'left') {
            curbIndices.push(cb, cb + 1, cb + 4, cb + 1, cb + 5, cb + 4);
            skirtIndices.push(cb, cb + 1, cb + 4, cb + 1, cb + 5, cb + 4);
          }
          railIndices.push(cb, cb + 4, cb + 1, cb + 1, cb + 4, cb + 5);
          neonIndices.push(cb, cb + 4, cb + 1, cb + 1, cb + 4, cb + 5);
        }

        if (!rightOpen) {
          if (!isCollapsingCutout && gapKind !== 'right') {
            curbIndices.push(cb + 2, cb + 3, cb + 6, cb + 3, cb + 7, cb + 6);
            skirtIndices.push(cb + 2, cb + 6, cb + 3, cb + 3, cb + 6, cb + 7);
          }
          railIndices.push(cb + 2, cb + 3, cb + 6, cb + 3, cb + 7, cb + 6);
          neonIndices.push(cb + 2, cb + 3, cb + 6, cb + 3, cb + 7, cb + 6);
        }
      }
    }

    const roadGeo = new THREE.BufferGeometry();
    roadGeo.setAttribute('position', new THREE.Float32BufferAttribute(roadVerts, 3));
    roadGeo.setAttribute('uv', new THREE.Float32BufferAttribute(roadUvs, 2));
    roadGeo.setIndex(roadIndices);
    roadGeo.computeVertexNormals();

    const roadMesh = new THREE.Mesh(
      roadGeo,
      new THREE.MeshStandardMaterial({
        map: roadTex,
        bumpMap: roadBumpTex,
        bumpScale: 0.045,
        roughnessMap: roadRoughTex,
        color: planet.id === 'drakonis' || planet.id === 'cryo_spire' ? 0xdbeafe : 0xffffff,
        roughness: planet.id === 'drakonis' || planet.id === 'cryo_spire' ? 0.56 : 0.92,
        metalness: 0.1,
      }),
    );
    roadMesh.receiveShadow = true;
    this.group.add(roadMesh);

    const curbGeo = new THREE.BufferGeometry();
    curbGeo.setAttribute('position', new THREE.Float32BufferAttribute(curbVerts, 3));
    curbGeo.setAttribute('uv', new THREE.Float32BufferAttribute(curbUvs, 2));
    curbGeo.setIndex(curbIndices);
    curbGeo.computeVertexNormals();

    const curbMesh = new THREE.Mesh(
      curbGeo,
      new THREE.MeshStandardMaterial({
        map: curbTex,
        color: planet.accentHex,
        roughness: 0.55,
        metalness: 0.18,
      }),
    );
    curbMesh.receiveShadow = true;
    this.group.add(curbMesh);

    const railGeo = new THREE.BufferGeometry();
    railGeo.setAttribute('position', new THREE.Float32BufferAttribute(railVerts, 3));
    railGeo.setAttribute('uv', new THREE.Float32BufferAttribute(railUvs, 2));
    railGeo.setIndex(railIndices);
    railGeo.computeVertexNormals();

    const railMesh = new THREE.Mesh(
      railGeo,
      new THREE.MeshStandardMaterial({
        map: railTex,
        bumpMap: textures.metalBump,
        bumpScale: 0.03,
        roughness: 0.36,
        metalness: 0.8,
        side: THREE.DoubleSide,
      }),
    );
    railMesh.castShadow = true;
    railMesh.receiveShadow = true;
    this.group.add(railMesh);

    const neonGeo = new THREE.BufferGeometry();
    neonGeo.setAttribute('position', new THREE.Float32BufferAttribute(neonVerts, 3));
    neonGeo.setIndex(neonIndices);
    const neonMesh = new THREE.Mesh(
      neonGeo,
      new THREE.MeshBasicMaterial({
        color: planet.accentHex,
        side: THREE.DoubleSide,
      }),
    );
    this.group.add(neonMesh);

    const skirtGeo = new THREE.BufferGeometry();
    skirtGeo.setAttribute('position', new THREE.Float32BufferAttribute(skirtVerts, 3));
    skirtGeo.setIndex(skirtIndices);
    skirtGeo.computeVertexNormals();
    const skirtMesh = new THREE.Mesh(
      skirtGeo,
      new THREE.MeshStandardMaterial({
        color: planet.cliffHex,
        map: textures.terrainGrit,
        bumpMap: textures.terrainBump,
        bumpScale: 0.3,
        roughness: 0.9,
        side: THREE.DoubleSide,
      }),
    );
    skirtMesh.receiveShadow = true;
    this.group.add(skirtMesh);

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

    const beaconGeo = new THREE.BoxGeometry(0.62, 0.28, 0.62);
    const beaconMat = new THREE.MeshBasicMaterial({ color: planet.accentHex });
    const beacons = new THREE.InstancedMesh(beaconGeo, beaconMat, Math.ceil(postCount / 2));

    let pIdx = 0;
    let bIdx = 0;
    for (let i = 0; i < n; i += postStep) {
      const s = this.samples[i];
      const { gapKind } = this.getStepGapInfo(s.t);
      if (gapKind === 'full') continue;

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

        if ((i / postStep) % 2 === 0 && bIdx < Math.ceil(postCount / 2)) {
          dummy.position.set(px, py + 1.66, pz);
          dummy.updateMatrix();
          beacons.setMatrixAt(bIdx++, dummy.matrix);
        }
      });
    }
    posts.count = pIdx;
    posts.instanceMatrix.needsUpdate = true;
    posts.computeBoundingSphere();

    beacons.count = bIdx;
    beacons.instanceMatrix.needsUpdate = true;
    beacons.computeBoundingSphere();
    this.group.add(posts, beacons);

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
    const concreteMat = new THREE.MeshStandardMaterial({
      map: textures.crackedDeck,
      color: 0x475569,
      roughness: 0.9,
      metalness: 0.12,
    });
    const rebarMat = new THREE.MeshStandardMaterial({
      color: 0x7c2d12,
      roughness: 0.55,
      metalness: 0.85,
    });
    const warnMat = new THREE.MeshStandardMaterial({
      map: textures.hazardStripe,
      roughness: 0.5,
      metalness: 0.25,
    });
    const beaconRedMat = new THREE.MeshBasicMaterial({ color: 0xff2a4b });

    // 1. Decorate permanent road gaps with rebar, broken concrete lips, warning lights, and launch ramps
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

      // Add broken jagged concrete edge + protruding rebar on both start and end lips
      [
        { s: s0, dir: 1 },
        { s: s1, dir: -1 },
      ].forEach(({ s, dir }) => {
        const gGroup = new THREE.Group();
        const yaw = Math.atan2(s.tx, s.tz);
        gGroup.position.set(s.x, s.y, s.z);
        gGroup.rotation.order = 'YXZ';
        gGroup.rotation.y = yaw;
        gGroup.rotation.z = -s.bankAngle;

        const spanW = Math.max(2.5, latRange[1] - latRange[0]);
        const midLat = (latRange[0] + latRange[1]) * 0.5;
        // Caution curb stripe along the sheared fracture edge
        const edgeBeam = new THREE.Mesh(new THREE.BoxGeometry(spanW, 0.36, 0.65), warnMat);
        edgeBeam.position.set(-midLat, -0.1, dir * 0.15);
        gGroup.add(edgeBeam);

        const rodCount = Math.max(4, Math.floor(spanW / 1.4));
        for (let r = 0; r < rodCount; r++) {
          const u = r / Math.max(1, rodCount - 1);
          const rx = -(latRange[0] + spanW * u);
          const rebar = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.065, 1.8 + (r % 3) * 0.45, 5), rebarMat);
          rebar.rotation.x = Math.PI / 2 + (r % 2 === 0 ? 0.16 : -0.12) * dir;
          rebar.rotation.z = ((r % 5) - 2) * 0.09;
          rebar.position.set(rx, -0.16 - (r % 2) * 0.08, dir * 0.72);
          gGroup.add(rebar);

          if (r % 2 === 0) {
            const slab = new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.38, 1.1), concreteMat);
            slab.position.set(rx, -0.25, dir * 0.28);
            slab.rotation.set(dir * 0.35, r * 0.3, (r % 3 - 1) * 0.18);
            gGroup.add(slab);
          }
        }

        // Flanking blinking red hazard beacons
        [latRange[0], latRange[1]].forEach((edgeLat) => {
          const post = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 1.45, 6), warnMat);
          post.position.set(-edgeLat, 0.72, -dir * 0.4);
          const light = new THREE.Mesh(new THREE.SphereGeometry(0.32, 8, 6), beaconRedMat);
          light.position.set(-edgeLat, 1.56, -dir * 0.4);
          this.blinkingBeacons.push(light);
          gGroup.add(post, light);
        });

        this.group.add(gGroup);
      });

      // Full-width broken bridge gets a high-visibility launch lip ramp right before tStart!
      if (gap.hasLaunchRamp) {
        const rampT = (gap.tStart - 0.0045 + 1) % 1;
        const rs = this.getSampleAtT(rampT);
        const lipShape = new THREE.Shape();
        lipShape.moveTo(-3.4, 0);
        lipShape.lineTo(3.4, 0);
        lipShape.lineTo(3.4, 1.65);
        lipShape.closePath();

        const lipW = rs.halfWidth * 1.78;
        const lipGeo = new THREE.ExtrudeGeometry(lipShape, {
          depth: lipW,
          bevelEnabled: false,
        });
        lipGeo.rotateY(-Math.PI / 2);
        lipGeo.translate(lipW * 0.5, 0, 0);

        const lipGroup = new THREE.Group();
        const lipMesh = new THREE.Mesh(lipGeo, warnMat);
        lipMesh.castShadow = true;
        lipGroup.add(lipMesh);

        const glowLip = new THREE.Mesh(
          new THREE.BoxGeometry(lipW + 0.2, 0.24, 0.45),
          new THREE.MeshBasicMaterial({ color: 0xfef08a }),
        );
        glowLip.position.set(0, 1.72, 3.35);
        lipGroup.add(glowLip);

        lipGroup.position.set(rs.x, rs.y + 0.02, rs.z);
        lipGroup.rotation.order = 'YXZ';
        lipGroup.rotation.y = Math.atan2(rs.tx, rs.tz);
        lipGroup.rotation.x = -Math.asin(THREE.MathUtils.clamp(rs.ty, -0.5, 0.5));
        lipGroup.rotation.z = -rs.bankAngle;
        this.group.add(lipGroup);

        // Register in ramps so cars driving fast over the lip launch smoothly over the abyss!
        this.ramps.push({
          t: rampT,
          x: rs.x,
          y: rs.y,
          z: rs.z,
          tx: rs.tx,
          tz: rs.tz,
          halfWidth: rs.halfWidth * 0.9,
          mesh: lipGroup,
        });
      }
    }

    // 2. Flanking warning beacons at every Collapsing Bridge Deck entry
    for (const cs of this.collapsingSpecs) {
      const s = this.getSampleAtT(cs.tStart);
      [-s.halfWidth - 0.5, s.halfWidth + 0.5].forEach((lat) => {
        const px = s.x + s.nx * lat;
        const py = s.y + Math.sin(s.bankAngle) * lat;
        const pz = s.z + s.nz * lat;
        const pylon = new THREE.Mesh(new THREE.BoxGeometry(0.45, 2.2, 0.45), warnMat);
        pylon.position.set(px, py + 1.1, pz);
        pylon.rotation.y = Math.atan2(s.tx, s.tz);
        const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.32, 8, 6), beaconRedMat);
        bulb.position.set(px, py + 2.35, pz);
        this.blinkingBeacons.push(bulb);
        this.group.add(pylon, bulb);
      });
    }
    void planet;
  }

  private buildShortcuts(planet: PlanetConfig, textures: ProceduralTextures): void {
    const scRoadMat = new THREE.MeshStandardMaterial({
      map: textures.trackRoad,
      bumpMap: textures.trackRoadBump,
      bumpScale: 0.04,
      color: planet.id === 'drakonis' || planet.id === 'cryo_spire' ? 0xcffafe : 0xd1d5db,
      roughness: 0.88,
      metalness: 0.12,
    });
    const scCurbMat = new THREE.MeshStandardMaterial({
      map: textures.curbStripe,
      color: 0x22d3ee,
      roughness: 0.5,
      metalness: 0.25,
    });
    const scRailMat = new THREE.MeshStandardMaterial({
      map: textures.barrierSide,
      roughness: 0.4,
      metalness: 0.78,
      side: THREE.DoubleSide,
    });
    const portalMat = new THREE.MeshBasicMaterial({ color: 0x22d3ee });
    const portalFrameMat = new THREE.MeshStandardMaterial({
      map: textures.hazardStripe,
      roughness: 0.5,
      metalness: 0.45,
    });

    for (let bIdx = 0; bIdx < this.shortcuts.length; bIdx++) {
      const sc = this.shortcuts[bIdx];
      const scN = sc.samples.length;
      const roadVerts: number[] = [];
      const roadUvs: number[] = [];
      const roadIdx: number[] = [];
      const curbVerts: number[] = [];
      const curbUvs: number[] = [];
      const curbIdx: number[] = [];
      const railVerts: number[] = [];
      const railUvs: number[] = [];
      const railIdx: number[] = [];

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

        if (i < scN - 1) {
          const b = i * 2;
          roadIdx.push(b, b + 1, b + 2, b + 1, b + 3, b + 2);
          // Skip curbs/rails at very first & last 4 samples so junction merges cleanly
          if (i >= 4 && i <= scN - 6) {
            const cb = i * 4;
            curbIdx.push(cb, cb + 1, cb + 4, cb + 1, cb + 5, cb + 4);
            curbIdx.push(cb + 2, cb + 3, cb + 6, cb + 3, cb + 7, cb + 6);
            railIdx.push(cb, cb + 4, cb + 1, cb + 1, cb + 4, cb + 5);
            railIdx.push(cb + 2, cb + 3, cb + 6, cb + 3, cb + 7, cb + 6);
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
      this.group.add(rMesh, cMesh, gMesh);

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
        this.group.add(gate);
        this.registerOccluder(gate, sGate.x, sGate.y, sGate.y + 6.8, sGate.z, hw + 2.5);
      }

      // Shortcut reward pad + pickup + barrel inside the branch
      const sBoost = sc.samples[Math.floor(scN * 0.45)];
      const boostMesh = new THREE.Mesh(
        new THREE.PlaneGeometry(4.2, 8.2),
        new THREE.MeshBasicMaterial({
          map: this.animatedBoostTexture ?? textures.boostChevron,
          transparent: true,
          opacity: 0.96,
          polygonOffset: true,
          polygonOffsetFactor: -1,
        }),
      );
      boostMesh.rotation.order = 'YXZ';
      boostMesh.rotation.set(-Math.PI / 2, Math.atan2(sBoost.tx, sBoost.tz) + Math.PI, 0);
      boostMesh.position.set(sBoost.x, sBoost.y + 0.14, sBoost.z);
      this.group.add(boostMesh);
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
      this.group.add(pMesh);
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
      this.group.add(bMesh);
      this.destructibles.push({ x: bx, y: sBar.y, z: bz, mesh: bMesh, respawnTimer: 0 });
    }
  }

  private buildViaductPiers(planet: PlanetConfig, textures: ProceduralTextures): void {
    const pierMat = new THREE.MeshStandardMaterial({
      color:
        planet.id === 'drakonis' || planet.id === 'cryo_spire'
          ? 0x3b4d68
          : planet.id === 'new_mojave' || planet.id === 'obsidian_core'
          ? 0x221c27
          : 0x362925,
      map: textures.metalPanel,
      bumpMap: textures.metalBump,
      bumpScale: 0.04,
      roughness: 0.78,
      metalness: 0.35,
    });
    const capMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      map: textures.hazardStripe,
      roughness: 0.65,
      metalness: 0.45,
    });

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
        const pierHeight = Math.max(4, topY + 14);
        const col = new THREE.Mesh(pierGeo, pierMat);
        col.scale.y = pierHeight;
        col.position.set(s.x + s.nx * lat, topY - pierHeight * 0.5, s.z + s.nz * lat);
        col.rotation.y = yaw;
        col.castShadow = true;
        this.group.add(col);
      });
    }
  }

  private buildCornerChevronsAndShoulders(planet: PlanetConfig, textures: ProceduralTextures): void {
    const signGeo = new THREE.BoxGeometry(3.4, 1.7, 0.22);
    const signMat = new THREE.MeshStandardMaterial({
      map: textures.cornerSign,
      roughness: 0.35,
      metalness: 0.2,
    });
    const postMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.6, metalness: 0.6 });
    const tireMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.9 });
    const stripeTireMat = new THREE.MeshStandardMaterial({ color: planet.accentHex, roughness: 0.65 });

    for (let i = 0; i < this.samples.length; i += 14) {
      const s = this.samples[i];
      if (Math.abs(s.bankAngle) >= 0.085) {
        const outerSide = (s.bankAngle > 0 ? 1 : -1) as -1 | 1;
        if (this.hasAnyShortcutMouth(s.t, outerSide)) continue;
        const edgeDist = s.halfWidth + 2.3;
        const sx = s.x + s.nx * edgeDist * outerSide;
        const sy = s.y + Math.sin(s.bankAngle) * edgeDist * outerSide;
        const sz = s.z + s.nz * edgeDist * outerSide;

        const board = new THREE.Group();
        const panel = new THREE.Mesh(signGeo, signMat);
        panel.position.y = 2.5;
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 2.2, 6), postMat);
        leg.position.y = 1.1;
        board.add(panel, leg);

        board.position.set(sx, sy, sz);
        board.lookAt(s.x - s.tx * 12, sy + 2.2, s.z - s.tz * 12);
        this.group.add(board);

        if (i % 28 === 0) {
          const stack = new THREE.Group();
          for (let t = 0; t < 3; t++) {
            const tire = new THREE.Mesh(
              new THREE.TorusGeometry(0.62, 0.28, 8, 12),
              t === 1 ? stripeTireMat : tireMat,
            );
            tire.rotation.x = Math.PI / 2;
            tire.position.y = 0.28 + t * 0.52;
            stack.add(tire);
          }
          stack.position.set(
            s.x + s.nx * (s.halfWidth + 1.6) * outerSide,
            sy + 0.15,
            s.z + s.nz * (s.halfWidth + 1.6) * outerSide,
          );
          this.group.add(stack);
        }
      }
    }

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

    // Spectator Grandstands flanking the Start/Finish straight
    [0.97, 0.03].forEach((gt, idx) => {
      const gs = this.getSampleAtT(gt);
      const side = idx === 0 ? -1 : 1;
      const stand = buildSpectatorGrandstand(planet.accentHex, textures);
      const dist = gs.halfWidth + 6.8;
      const sx = gs.x + gs.nx * dist * side;
      const sy = gs.y - 0.3;
      const sz = gs.z + gs.nz * dist * side;
      stand.position.set(sx, sy, sz);
      stand.lookAt(gs.x, gs.y + 1.5, gs.z);
      this.group.add(stand);
      this.registerOccluder(stand, sx, sy, sy + 9.0, sz, 11.5);
    });
  }

  private buildFeatures(planet: PlanetConfig, textures: ProceduralTextures): void {
    const layout = getFeatureLayout(planet.id);

    // 1. Multi-Part Launch Jump Ramps with Hydraulic Shock Struts & Directional LEDs
    const rampMat = new THREE.MeshStandardMaterial({
      color: planet.accentHex,
      map: textures.metalPanel,
      bumpMap: textures.metalBump,
      bumpScale: 0.04,
      roughness: 0.36,
      metalness: 0.65,
    });
    const darkSteelMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.5, metalness: 0.8 });
    const chromeMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.2, metalness: 0.9 });
    const hazMat = new THREE.MeshStandardMaterial({ map: textures.hazardStripe, roughness: 0.45 });

    const rampShape = new THREE.Shape();
    rampShape.moveTo(-4.4, 0);
    rampShape.lineTo(4.4, 0);
    rampShape.lineTo(4.4, 1.95);
    rampShape.closePath();

    const rampGeo = new THREE.ExtrudeGeometry(rampShape, {
      depth: 9.4,
      bevelEnabled: true,
      bevelThickness: 0.08,
      bevelSize: 0.06,
      bevelSegments: 2,
    });
    rampGeo.rotateY(-Math.PI / 2);
    rampGeo.translate(4.7, 0, 0);

    const deckGeo = new THREE.PlaneGeometry(9.0, 9.0);
    deckGeo.rotateX(-Math.PI / 2);
    deckGeo.rotateY(Math.PI);
    const deckMat = new THREE.MeshBasicMaterial({
      map: textures.rampDeck,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    });
    const slopeAngle = Math.atan2(1.95, 8.8);

    layout.ramps.forEach(({ t, lat }) => {
      const s = this.getSampleAtT(t);
      const maxRampLat = Math.max(0, s.halfWidth - 4.9);
      const cLat = THREE.MathUtils.clamp(lat, -maxRampLat, maxRampLat);
      const bankY = Math.sin(s.bankAngle) * cLat;
      const rx = s.x + s.nx * cLat;
      const ry = s.y + bankY;
      const rz = s.z + s.nz * cLat;

      const rg = new THREE.Group();
      const mesh = new THREE.Mesh(rampGeo, rampMat);
      mesh.castShadow = true;
      rg.add(mesh);

      const deck = new THREE.Mesh(deckGeo, deckMat);
      deck.position.set(0, 1.04, 0);
      deck.rotation.x = -slopeAngle;
      rg.add(deck);

      // Side hazard guard rails & dual hydraulic shock struts + glowing directional lip
      [-4.85, 4.85].forEach((sx) => {
        const rail = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.42, 8.8), hazMat);
        rail.position.set(sx, 1.06, 0);
        rail.rotation.x = -slopeAngle;
        const cyl = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 1.45, 8), darkSteelMat);
        cyl.position.set(sx, 0.72, 3.6);
        const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 1.65, 8), chromeMat);
        rod.position.set(sx, 1.15, 3.6);
        const lightRail = new THREE.Mesh(
          new THREE.BoxGeometry(0.12, 0.14, 8.5),
          new THREE.MeshBasicMaterial({ color: 0xfef08a }),
        );
        lightRail.position.set(sx * 0.96, 1.32, 0);
        lightRail.rotation.x = -slopeAngle;
        rg.add(rail, cyl, rod, lightRail);
      });

      const edge = new THREE.Mesh(
        new THREE.BoxGeometry(9.6, 0.26, 0.48),
        new THREE.MeshBasicMaterial({ color: 0xfef08a }),
      );
      edge.position.set(0, 2.02, 4.34);
      rg.add(edge);

      rg.position.set(rx, ry + 0.02, rz);
      rg.rotation.order = 'YXZ';
      rg.rotation.y = Math.atan2(s.tx, s.tz);
      rg.rotation.x = -Math.asin(THREE.MathUtils.clamp(s.ty, -0.5, 0.5));
      rg.rotation.z = -s.bankAngle;
      this.group.add(rg);
      this.ramps.push({ t, x: rx, y: ry, z: rz, tx: s.tx, tz: s.tz, mesh: rg });
    });

    // 2. Animated Speed Boost Pads with Beveled Armored Housing & Pulsing Neon Side Rails
    const boostTex = textures.boostChevron.clone();
    boostTex.needsUpdate = true;
    this.ownedTextures.push(boostTex);
    this.animatedBoostTexture = boostTex;

    const boostPadGeo = new THREE.PlaneGeometry(4.6, 9.0);
    boostPadGeo.rotateX(-Math.PI / 2);
    boostPadGeo.rotateY(Math.PI);

    const boostMat = new THREE.MeshBasicMaterial({
      map: boostTex,
      transparent: true,
      opacity: 0.96,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    });
    this.animatedBoostMat = boostMat;
    const boostRailMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });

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

      const pad = new THREE.Mesh(boostPadGeo, boostMat);
      pad.rotation.order = 'YXZ';
      pad.rotation.set(rotX, rotY, rotZ);
      pad.position.set(bx, by + 0.12, bz);
      this.group.add(pad);

      // Armored frame & side emitter rails surrounding the boost strip
      const frame = new THREE.Group();
      frame.rotation.order = 'YXZ';
      frame.rotation.set(rotX, rotY, rotZ);
      frame.position.set(bx, by + 0.06, bz);
      [-2.42, 2.42].forEach((sx) => {
        const rail = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.16, 9.2), darkSteelMat);
        rail.position.set(sx, 0.08, 0);
        const neon = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.22, 8.8), boostRailMat);
        neon.position.set(sx, 0.14, 0);
        frame.add(rail, neon);
      });
      this.group.add(frame);

      this.boostPads.push({ t, x: bx, y: by, z: bz, tx: s.tx, tz: s.tz, mesh: pad });
    });

    // 3. Repulsor Knockback Hazard Strips
    const repPadGeo = new THREE.PlaneGeometry(4.4, 6.2);
    repPadGeo.rotateX(-Math.PI / 2);
    repPadGeo.rotateY(Math.PI);

    const repMat = new THREE.MeshBasicMaterial({
      map: textures.repulsorPad,
      transparent: true,
      opacity: 0.96,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    });

    layout.repulsors.forEach(({ t, lat }) => {
      const s = this.getSampleAtT(t);
      const cLat = THREE.MathUtils.clamp(lat, -s.halfWidth + 2.4, s.halfWidth - 2.4);
      const bankY = Math.sin(s.bankAngle) * cLat;
      const rx = s.x + s.nx * cLat;
      const ry = s.y + bankY;
      const rz = s.z + s.nz * cLat;

      const strip = new THREE.Mesh(repPadGeo, repMat);
      strip.rotation.order = 'YXZ';
      strip.rotation.y = Math.atan2(s.tx, s.tz);
      strip.rotation.x = -Math.asin(THREE.MathUtils.clamp(s.ty, -0.5, 0.5));
      strip.rotation.z = -s.bankAngle;
      strip.position.set(rx, ry + 0.11, rz);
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
    });

    for (let i = 0; i < this.samples.length; i += 44) {
      const s = this.samples[i];
      if (this.isTInAbyssZone(s.t)) continue;
      const side = ((i / 44) % 2 === 0 ? 1 : -1) as -1 | 1;
      if (this.hasAnyShortcutMouth(s.t, side)) continue;
      const tower = buildFloodlightTower(planet.accentHex, textures);
      const dist = s.halfWidth + 7.2;
      const tx = s.x + s.nx * dist * side;
      const ty = s.y + Math.sin(s.bankAngle) * dist * side - 0.5;
      const tz = s.z + s.nz * dist * side;
      tower.position.set(tx, ty, tz);
      tower.lookAt(s.x, s.y, s.z);
      this.group.add(tower);
      this.registerOccluder(tower, tx, ty, ty + 15.6, tz, 3.0);
    }

    // 2. Trackside Industrial Complexes (Fuel Tanks, Comms Towers, Vent Shafts, Power Generators)
    for (let idx = 0; idx < 16; idx++) {
      const t = (idx + 0.35) / 16;
      const s = this.getSampleAtT(t);
      const side = idx % 2 === 0 ? 1 : -1;
      const dist = s.halfWidth + 20.5 + (idx % 3) * 4.0;
      const fx = s.x + s.nx * dist * side;
      const fz = s.z + s.nz * dist * side;
      const proj = this.projectDrivingSurface(fx, fz);
      if (proj.distSq < (proj.sample.halfWidth + 15.5) ** 2) continue;

      const baseY = this.getTerrainFloorAt(fx, fz, proj) - 0.4;
      const kind = idx % 4;
      if (kind === 0) {
        const tank = buildFuelTankComplex(planet.accentHex, textures);
        tank.position.set(fx, baseY, fz);
        tank.lookAt(s.x, baseY, s.z);
        this.group.add(tank);
        this.registerOccluder(tank, fx, baseY, baseY + 18.5, fz, 9.5);
      } else if (kind === 1) {
        const { group, beacons } = buildCommsTower(planet.accentHex, textures);
        group.position.set(fx, baseY, fz);
        group.rotation.y = idx * 0.8;
        this.group.add(group);
        this.blinkingBeacons.push(...beacons);
        this.registerOccluder(group, fx, baseY, baseY + 26.5, fz, 5.2);
      } else if (kind === 2) {
        const { group, rotor } = buildVentilationShaft(planet.accentHex, textures);
        group.position.set(fx, baseY, fz);
        group.lookAt(s.x, baseY, s.z);
        this.group.add(group);
        this.ventRotors.push(rotor);
        this.registerOccluder(group, fx, baseY, baseY + 6.5, fz, 5.5);
      } else {
        const { group, core } = buildPowerGenerator(planet.accentHex, textures);
        group.position.set(fx, baseY, fz);
        group.rotation.y = idx * 0.6;
        this.group.add(group);
        this.generatorCores.push(core);
        this.registerOccluder(group, fx, baseY, baseY + 9.2, fz, 5.8);
      }
    }

    // 3. Sculpted Multi-Part Natural & Planetary Landmarks (Rock Cascades, Ice Monoliths, Lunar Monoliths/Refinery Towers, Volcanic Chimneys)
    const isFrost = planet.id === 'drakonis' || planet.id === 'cryo_spire';
    const isLuna = planet.biomeTheme === 'luna';
    const isVolcano = planet.biomeTheme === 'mars';

    const rockMat = new THREE.MeshStandardMaterial({
      color: isLuna ? 0x475569 : isFrost ? 0x476488 : isVolcano ? 0x3b1718 : 0x7c3323,
      map: textures.terrainGrit,
      bumpMap: textures.terrainBump,
      bumpScale: 0.35,
      roughness: 0.9,
      flatShading: true,
    });
    const trimMat = new THREE.MeshStandardMaterial({
      color: isLuna ? 0x38bdf8 : isFrost ? 0xe0f2fe : isVolcano ? 0xf97316 : 0xb45309,
      emissive: isLuna ? 0x0284c7 : isVolcano ? 0xea580c : isFrost ? 0x0284c7 : 0x000000,
      emissiveIntensity: isLuna ? 0.65 : isVolcano ? 1.35 : isFrost ? 0.35 : 0,
      roughness: isFrost ? 0.22 : 0.7,
      flatShading: true,
    });

    let placed = 0;
    let attempts = 0;
    while (placed < 96 && attempts < 1000) {
      attempts++;
      const angle = (attempts * 2.39996) % (Math.PI * 2);
      const dist = 48 + ((attempts * 29) % 248);
      const px = Math.cos(angle) * dist;
      const pz = Math.sin(angle) * dist;

      let propRadius = 5.2;
      let propHeight = 16;
      if (isFrost) {
        propHeight = placed % 3 === 0 ? 19 + (placed % 4) * 3.5 : 11.2;
        propRadius = placed % 3 === 0 ? 4.6 : 3.8;
      } else {
        propHeight = 13 + (placed % 6) * 4.5;
        propRadius = 4.8 + (placed % 4) * 1.6;
      }

      const proj = this.projectDrivingSurface(px, pz);
      const minClearance = proj.sample.halfWidth + 16.5 + propRadius;
      if (proj.distSq < minClearance * minClearance) continue;

      const baseY = this.getTerrainFloorAt(px, pz, proj) - 0.6;
      const prop = new THREE.Group();

      if (isLuna) {
        if (placed % 4 === 0) {
          // Lunar Helium-3 Pressurized Geodesic Biodome & Solar Mast
          const dome = new THREE.Mesh(
            new THREE.SphereGeometry(propRadius * 0.95, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.5),
            trimMat,
          );
          dome.position.y = 0.2;
          const collar = new THREE.Mesh(new THREE.CylinderGeometry(propRadius * 1.02, propRadius * 1.08, 1.2, 10), rockMat);
          collar.position.y = 0.4;
          const antenna = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.22, propHeight * 0.65, 6), rockMat);
          antenna.position.set(propRadius * 0.4, propHeight * 0.32, 0);
          prop.add(collar, dome, antenna);
        } else {
          // Sharp jagged lunar basalt rock cluster
          const baseRock = new THREE.Mesh(new THREE.DodecahedronGeometry(propRadius * 0.9, 0), rockMat);
          baseRock.scale.set(1.3, 0.55, 1.2);
          baseRock.position.y = 1.6;
          const shard = new THREE.Mesh(new THREE.ConeGeometry(propRadius * 0.48, propHeight * 0.7, 5), rockMat);
          shard.position.set(0.4, propHeight * 0.34, 0);
          shard.rotation.z = 0.16;
          prop.add(baseRock, shard);
        }
      } else if (isFrost) {
        if (placed % 3 === 0) {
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
        } else {
          const trunk = new THREE.Mesh(
            new THREE.CylinderGeometry(0.55, 0.85, 3.4, 7),
            new THREE.MeshStandardMaterial({ color: 0x451a03, roughness: 0.9 }),
          );
          trunk.position.y = 1.7;
          const c1 = new THREE.Mesh(
            new THREE.ConeGeometry(3.8, 5.8, 7),
            new THREE.MeshStandardMaterial({ color: 0x14532d, roughness: 0.8 }),
          );
          c1.position.y = 5.0;
          const c2 = new THREE.Mesh(new THREE.ConeGeometry(2.7, 4.8, 7), trimMat);
          c2.position.y = 8.2;
          prop.add(trunk, c1, c2);
        }
      } else {
        const lowerShelf = new THREE.Mesh(
          new THREE.DodecahedronGeometry(propRadius * 0.85, 0),
          rockMat,
        );
        lowerShelf.scale.set(1.25, 0.65, 1.15);
        lowerShelf.position.set(0, propHeight * 0.22, 0);

        const mainSpire = new THREE.Mesh(
          new THREE.CylinderGeometry(propRadius * 0.42, propRadius * 0.78, propHeight * 0.78, 7),
          rockMat,
        );
        mainSpire.position.set(0, propHeight * 0.44, 0);

        const capCrown = new THREE.Mesh(
          new THREE.DodecahedronGeometry(propRadius * 0.54, 0),
          trimMat,
        );
        capCrown.scale.set(1.1, 0.52, 1.1);
        capCrown.position.set(0, propHeight * 0.86, 0);

        const sideBoulder = new THREE.Mesh(
          new THREE.DodecahedronGeometry(propRadius * 0.48, 0),
          rockMat,
        );
        sideBoulder.position.set(propRadius * 0.72, propRadius * 0.35, 0.4);
        prop.add(lowerShelf, mainSpire, capCrown, sideBoulder);
      }

      prop.position.set(px, baseY, pz);
      prop.rotation.y = placed * 0.9;
      this.group.add(prop);
      this.registerOccluder(prop, px, baseY, baseY + propHeight, pz, propRadius);
      placed++;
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

  public getSafeRespawnPoint(t: number): { sample: TrackSample; lateral: number } {
    const tw = ((t % 1) + 1) % 1;
    // Step slightly ahead of any collapsing deck or full gap so respawn puts the car cleanly back on solid road
    let safeT = tw;
    for (let attempt = 0; attempt < 10; attempt++) {
      const s = this.getSampleAtT(safeT);
      const gapCheck = this.isPointOverPermanentGap(safeT, 0, s.halfWidth);
      const overCol = this.collapsingSpecs.some((c) => safeT >= c.tStart - 0.004 && safeT <= c.tEnd + 0.004);
      if (!overCol && gapCheck.gap === null) {
        return { sample: s, lateral: 0 };
      }
      if (gapCheck.gap && gapCheck.gap.kind !== 'full' && !overCol) {
        const safeLat = gapCheck.safeLateralSign * Math.min(s.halfWidth * 0.56, 6.2);
        return { sample: s, lateral: safeLat };
      }
      safeT = (safeT + 0.012) % 1;
    }
    return { sample: this.getSampleAtT(safeT), lateral: 0 };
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

  public dispose(): void {
    const mats = new Set<THREE.Material>();
    const collect = (m: THREE.Material | THREE.Material[] | null | undefined) => {
      if (!m) return;
      if (Array.isArray(m)) m.forEach((x) => mats.add(x));
      else mats.add(m);
    };

    for (const occ of this.occluders) {
      for (const entry of occ.entries) {
        collect(entry.opaqueMat);
        collect(entry.fadeMat);
      }
    }

    this.group.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const m = obj as THREE.Mesh;
        m.geometry?.dispose();
        collect(m.material);
      }
    });

    mats.forEach((mat) => mat.dispose());
    this.ownedTextures.forEach((tex) => tex.dispose());
    this.ownedTextures = [];
  }
}
