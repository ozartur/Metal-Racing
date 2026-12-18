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
}

export interface JumpRamp {
  t: number;
  x: number;
  y: number;
  z: number;
  tx: number;
  tz: number;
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
  minAlt: number;
  maxAlt: number;
  ramps: number;
  boosts: number;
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
        { t: 0.27, lat: -7.2 },
        { t: 0.41, lat: 7.2 },
        { t: 0.55, lat: -7.4 },
        { t: 0.69, lat: 7.2 },
        { t: 0.82, lat: -7.2 },
        { t: 0.92, lat: 7.4 },
      ],
      timedHazards: [
        { t: 0.29, lat: -1.8, offset: 0.0 },
        { t: 0.64, lat: 2.2, offset: 2.1 },
        { t: 0.88, lat: -2.0, offset: 4.2 },
      ],
      arches: [0.23, 0.5, 0.78],
    };
  }

  if (planetId === 'drakonis') {
    return {
      ramps: [
        { t: 0.12, lat: 0 },
        { t: 0.29, lat: 0 },
        { t: 0.48, lat: 0 },
        { t: 0.68, lat: 0 },
        { t: 0.86, lat: 0 },
      ],
      boosts: [
        { t: 0.05, lat: 4.2 },
        { t: 0.2, lat: -4.2 },
        { t: 0.39, lat: 4.2 },
        { t: 0.58, lat: -4.0 },
        { t: 0.76, lat: 4.2 },
        { t: 0.93, lat: -4.0 },
      ],
      repulsors: [
        { t: 0.34, lat: -4.5 },
        { t: 0.63, lat: 4.5 },
        { t: 0.81, lat: -4.5 },
      ],
      oils: [
        { t: 0.16, lat: 4.2 },
        { t: 0.43, lat: -4.0 },
        { t: 0.72, lat: 0 },
      ],
      pickups: [
        { t: 0.09, lat: -4.4, kind: 'ammo' },
        { t: 0.15, lat: 3.6, kind: 'nitro' },
        { t: 0.24, lat: 4.4, kind: 'cash' },
        { t: 0.36, lat: 0, kind: 'repair' },
        { t: 0.52, lat: -4.2, kind: 'ammo' },
        { t: 0.6, lat: 3.8, kind: 'nitro' },
        { t: 0.65, lat: 4.2, kind: 'cash' },
        { t: 0.79, lat: 0, kind: 'repair' },
        { t: 0.89, lat: 4.0, kind: 'ammo' },
        { t: 0.95, lat: -4.0, kind: 'nitro' },
      ],
      barrels: [
        { t: 0.11, lat: -7.2 },
        { t: 0.22, lat: 7.4 },
        { t: 0.38, lat: -7.2 },
        { t: 0.55, lat: 7.2 },
        { t: 0.71, lat: -7.4 },
        { t: 0.84, lat: 7.2 },
        { t: 0.91, lat: -7.2 },
      ],
      timedHazards: [
        { t: 0.26, lat: 2.0, offset: 0.5 },
        { t: 0.54, lat: -2.2, offset: 2.6 },
        { t: 0.74, lat: 1.8, offset: 4.5 },
      ],
      arches: [0.19, 0.46, 0.74],
    };
  }

  return {
    ramps: [
      { t: 0.11, lat: 0 },
      { t: 0.27, lat: 0 },
      { t: 0.44, lat: 0 },
      { t: 0.6, lat: 0 },
      { t: 0.76, lat: 0 },
      { t: 0.89, lat: 0 },
    ],
    boosts: [
      { t: 0.06, lat: -4.2 },
      { t: 0.19, lat: 4.2 },
      { t: 0.35, lat: -4.2 },
      { t: 0.52, lat: 4.2 },
      { t: 0.68, lat: -4.2 },
      { t: 0.83, lat: 4.2 },
      { t: 0.94, lat: -3.8 },
    ],
    repulsors: [
      { t: 0.23, lat: 4.6 },
      { t: 0.48, lat: -4.6 },
      { t: 0.72, lat: 4.6 },
    ],
    oils: [
      { t: 0.15, lat: 0 },
      { t: 0.39, lat: 4.2 },
      { t: 0.64, lat: -4.2 },
      { t: 0.8, lat: 0 },
    ],
    pickups: [
      { t: 0.08, lat: 4.4, kind: 'ammo' },
      { t: 0.14, lat: -3.8, kind: 'nitro' },
      { t: 0.21, lat: -4.4, kind: 'cash' },
      { t: 0.31, lat: 0, kind: 'repair' },
      { t: 0.41, lat: 4.2, kind: 'ammo' },
      { t: 0.5, lat: -3.8, kind: 'nitro' },
      { t: 0.56, lat: -4.2, kind: 'cash' },
      { t: 0.66, lat: 0, kind: 'repair' },
      { t: 0.78, lat: 4.0, kind: 'ammo' },
      { t: 0.92, lat: -4.0, kind: 'nitro' },
    ],
    barrels: [
      { t: 0.1, lat: 7.2 },
      { t: 0.25, lat: -7.4 },
      { t: 0.37, lat: 7.2 },
      { t: 0.54, lat: -7.2 },
      { t: 0.65, lat: 7.4 },
      { t: 0.79, lat: -7.2 },
      { t: 0.91, lat: 7.2 },
    ],
    timedHazards: [
      { t: 0.18, lat: -2.0, offset: 0.0 },
      { t: 0.46, lat: 2.0, offset: 1.8 },
      { t: 0.7, lat: -2.2, offset: 3.4 },
      { t: 0.86, lat: 2.0, offset: 5.0 },
    ],
    arches: [0.18, 0.5, 0.82],
  };
}

const previewCache = new Map<PlanetId, PlanetTrackPreview>();

export function getPlanetTrackPreview(planetId: PlanetId): PlanetTrackPreview {
  const cached = previewCache.get(planetId);
  if (cached) return cached;

  const curve = new THREE.CatmullRomCurve3(getControlPoints(planetId), true, 'catmullrom', 0.5);
  const pts: THREE.Vector3[] = [];
  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;

  const count = 90;
  for (let i = 0; i < count; i++) {
    const p = curve.getPointAt(i / count);
    pts.push(p);
    if (p.x < minX) minX = p.x;
    if (p.x > maxX) maxX = p.x;
    if (p.z < minZ) minZ = p.z;
    if (p.z > maxZ) maxZ = p.z;
    if (p.y < minY) minY = p.y;
    if (p.y > maxY) maxY = p.y;
  }

  const spanX = Math.max(1, maxX - minX);
  const spanZ = Math.max(1, maxZ - minZ);
  const scale = Math.min(82 / spanX, 48 / spanZ);
  const cx = (minX + maxX) * 0.5;
  const cz = (minZ + maxZ) * 0.5;

  const pathPts = pts.map((p) => {
    const sx = 50 + (p.x - cx) * scale;
    const sy = 32 + (p.z - cz) * scale;
    return `${sx.toFixed(1)},${sy.toFixed(1)}`;
  });

  const layout = getFeatureLayout(planetId);
  const preview: PlanetTrackPreview = {
    path: `M ${pathPts.join(' L ')} Z`,
    minAlt: Math.round(minY),
    maxAlt: Math.round(maxY),
    ramps: layout.ramps.length,
    boosts: layout.boosts.length,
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
    this.buildViaductPiers(planet, textures);
    this.buildCornerChevronsAndShoulders(planet, textures);
    this.buildStartGantry(planet, textures);
    this.buildFeatures(planet, textures);
    this.buildDetailedScenery(planet, textures);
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

  private getTerrainFloorAt(vx: number, vz: number, proj: { sample: TrackSample; lateral: number }): number {
    const distFromCenter = Math.abs(proj.lateral);
    const bankDrop = Math.abs(Math.sin(proj.sample.bankAngle)) * TRACK_HALF_WIDTH;
    const roadFloor = proj.sample.y - bankDrop - 2.2;

    if (distFromCenter < TRACK_HALF_WIDTH + 6.5) {
      return proj.sample.y > 14 ? Math.min(roadFloor, 6.0) : roadFloor;
    }

    const edgeDist = Math.min(1, (distFromCenter - (TRACK_HALF_WIDTH + 6.5)) / 42);
    const baseHeight = proj.sample.y > 14 ? Math.min(roadFloor, 6.0) : roadFloor;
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
    // 1. 3D Skybox Dome (textured nebula/starfield atmospheric sphere)
    const skyMat = new THREE.MeshBasicMaterial({
      map: textures.skyDome,
      color: planet.id === 'drakonis' ? 0xbae6fd : planet.id === 'new_mojave' ? 0xfecdd3 : 0xfed7aa,
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
    });
    const skyDome = new THREE.Mesh(new THREE.SphereGeometry(520, 32, 20), skyMat);
    this.group.add(skyDome);

    // 2. Giant Distant Planet + Planetary Ring in Upper Sky
    const planetGroup = new THREE.Group();
    const orbColor = planet.id === 'drakonis' ? 0x7dd3fc : planet.id === 'new_mojave' ? 0xfb7185 : 0xf59e0b;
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

    // 3. Drifting Volumetric Cloud Ring Band
    const cloudGroup = new THREE.Group();
    const cloudMat = new THREE.MeshBasicMaterial({
      color: planet.id === 'drakonis' ? 0xe0f2fe : planet.id === 'new_mojave' ? 0xfca5a5 : 0xfdba74,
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
        // Distant industrial refinery megastructure silhouette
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
        // Sculpted distant mountain crag
        const peakH = 52 + (i % 5) * 16;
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
      bumpScale: 0.45,
      roughness: 0.92,
      metalness: 0.06,
      flatShading: true,
    });
    const terrain = new THREE.Mesh(geo, terrMat);
    terrain.receiveShadow = true;
    this.group.add(terrain);

    // Lower caldera / glacial lake / industrial coolant basin with sculpted rock rim
    if (planet.id === 'new_mojave') {
      const lava = new THREE.Mesh(
        new THREE.CircleGeometry(330, 32),
        new THREE.MeshBasicMaterial({ color: 0xea580c }),
      );
      lava.rotation.x = -Math.PI / 2;
      lava.position.y = -11.0;
      this.group.add(lava);
    } else if (planet.id === 'drakonis') {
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
    const railOffset = TRACK_HALF_WIDTH + curbWidth;

    for (let i = 0; i <= n; i++) {
      const s = this.samples[i % n];
      const bankSin = Math.sin(s.bankAngle);
      const bankY = bankSin * TRACK_HALF_WIDTH;
      const outerBankY = bankSin * railOffset;

      const lx = s.x - s.nx * TRACK_HALF_WIDTH;
      const ly = s.y - bankY;
      const lz = s.z - s.nz * TRACK_HALF_WIDTH;
      const rx = s.x + s.nx * TRACK_HALF_WIDTH;
      const ry = s.y + bankY;
      const rz = s.z + s.nz * TRACK_HALF_WIDTH;

      roadVerts.push(lx, ly, lz, rx, ry, rz);
      roadUvs.push(0, i / n, 1, i / n);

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
        const base = i * 2;
        roadIndices.push(base, base + 1, base + 2, base + 1, base + 3, base + 2);

        const cb = i * 4;
        curbIndices.push(cb, cb + 1, cb + 4, cb + 1, cb + 5, cb + 4);
        curbIndices.push(cb + 2, cb + 3, cb + 6, cb + 3, cb + 7, cb + 6);

        railIndices.push(cb, cb + 4, cb + 1, cb + 1, cb + 4, cb + 5);
        railIndices.push(cb + 2, cb + 3, cb + 6, cb + 3, cb + 7, cb + 6);

        neonIndices.push(cb, cb + 4, cb + 1, cb + 1, cb + 4, cb + 5);
        neonIndices.push(cb + 2, cb + 3, cb + 6, cb + 3, cb + 7, cb + 6);

        skirtIndices.push(cb, cb + 1, cb + 4, cb + 1, cb + 5, cb + 4);
        skirtIndices.push(cb + 2, cb + 6, cb + 3, cb + 3, cb + 6, cb + 7);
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
        color: planet.id === 'drakonis' ? 0xdbeafe : 0xffffff,
        roughness: planet.id === 'drakonis' ? 0.56 : 0.92,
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

    const dummy = new THREE.Object3D();
    let pIdx = 0;
    let bIdx = 0;
    for (let i = 0; i < n; i += postStep) {
      const s = this.samples[i];
      const yaw = Math.atan2(s.tx, s.tz);
      const outerBankY = Math.sin(s.bankAngle) * railOffset;
      [-1, 1].forEach((side) => {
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
      const lat = ((i / grateStep) % 2 === 0 ? -1 : 1) * 6.8;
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

  private buildViaductPiers(planet: PlanetConfig, textures: ProceduralTextures): void {
    const pierMat = new THREE.MeshStandardMaterial({
      color: planet.id === 'drakonis' ? 0x3b4d68 : planet.id === 'new_mojave' ? 0x221c27 : 0x362925,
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
    const capGeo = new THREE.BoxGeometry(TRACK_HALF_WIDTH * 1.9, 1.0, 2.9);

    for (let i = 0; i < this.samples.length; i += 28) {
      const s = this.samples[i];
      if (s.y < 11) continue;

      const yaw = Math.atan2(s.tx, s.tz);

      const cap = new THREE.Mesh(capGeo, capMat);
      cap.position.set(s.x, s.y - 1.35, s.z);
      cap.rotation.order = 'YXZ';
      cap.rotation.y = yaw;
      cap.rotation.z = -s.bankAngle;
      this.group.add(cap);

      [-7.4, 7.4].forEach((lat) => {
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
        const outerSide = s.bankAngle > 0 ? 1 : -1;
        const edgeDist = TRACK_HALF_WIDTH + 2.3;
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
            s.x + s.nx * (TRACK_HALF_WIDTH + 1.6) * outerSide,
            sy + 0.15,
            s.z + s.nz * (TRACK_HALF_WIDTH + 1.6) * outerSide,
          );
          this.group.add(stack);
        }
      }
    }

    // Shoulder Micro-Props (fuel barrel pallets, Jersey barriers, hazard signs, wrecked car hulls)
    const propKinds: Array<'barrels' | 'jersey' | 'sign' | 'wreck'> = ['barrels', 'jersey', 'sign', 'wreck'];
    for (let i = 20; i < this.samples.length; i += 32) {
      const s = this.samples[i];
      if (s.y > 14) continue; // keep elevated bridge shoulders tidy
      const side = (i / 32) % 2 === 0 ? 1 : -1;
      const dist = TRACK_HALF_WIDTH + 4.2 + (i % 3) * 0.6;
      const px = s.x + s.nx * dist * side;
      const pz = s.z + s.nz * dist * side;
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
    const gantry = new THREE.Group();
    gantry.position.set(s.x, s.y, s.z);
    gantry.rotation.y = Math.atan2(s.tx, s.tz);

    const strip = new THREE.Mesh(
      new THREE.PlaneGeometry(TRACK_HALF_WIDTH * 1.9, 4.6),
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

    const arch = buildOverheadTrussArch(TRACK_HALF_WIDTH * 2, planet.accentHex, planet.id, textures, true);
    gantry.add(arch);
    this.group.add(gantry);
    this.registerOccluder(arch, s.x, s.y, s.y + 12.6, s.z, TRACK_HALF_WIDTH + 3.2);

    // Spectator Grandstands flanking the Start/Finish straight
    [0.97, 0.03].forEach((gt, idx) => {
      const gs = this.getSampleAtT(gt);
      const side = idx === 0 ? -1 : 1;
      const stand = buildSpectatorGrandstand(planet.accentHex, textures);
      const dist = TRACK_HALF_WIDTH + 6.8;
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
      const bankY = Math.sin(s.bankAngle) * lat;
      const rx = s.x + s.nx * lat;
      const ry = s.y + bankY;
      const rz = s.z + s.nz * lat;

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
      const bankY = Math.sin(s.bankAngle) * lat;
      const bx = s.x + s.nx * lat;
      const by = s.y + bankY;
      const bz = s.z + s.nz * lat;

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
      const bankY = Math.sin(s.bankAngle) * lat;
      const rx = s.x + s.nx * lat;
      const ry = s.y + bankY;
      const rz = s.z + s.nz * lat;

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
      const bankY = Math.sin(s.bankAngle) * lat;
      const ox = s.x + s.nx * lat;
      const oy = s.y + bankY;
      const oz = s.z + s.nz * lat;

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
      const bankY = Math.sin(s.bankAngle) * pd.lat;
      const px = s.x + s.nx * pd.lat;
      const py = s.y + bankY;
      const pz = s.z + s.nz * pd.lat;
      const mesh = buildPickupMesh(pd.kind);
      mesh.position.set(px, py, pz);
      this.group.add(mesh);
      this.pickups.push({ kind: pd.kind, x: px, y: py, z: pz, mesh, respawnTimer: 0 });
    });

    // 6. Destructible Explosive Barrel Clusters
    layout.barrels.forEach((bd) => {
      const s = this.getSampleAtT(bd.t);
      const bankY = Math.sin(s.bankAngle) * bd.lat;
      const bx = s.x + s.nx * bd.lat;
      const by = s.y + bankY;
      const bz = s.z + s.nz * bd.lat;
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
      const bankY = Math.sin(s.bankAngle) * hd.lat;
      const hx = s.x + s.nx * hd.lat;
      const hy = s.y + bankY;
      const hz = s.z + s.nz * hd.lat;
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
      const arch = buildOverheadTrussArch(TRACK_HALF_WIDTH * 2, planet.accentHex, planet.id, textures, false);
      arch.position.set(s.x, s.y, s.z);
      arch.rotation.y = Math.atan2(s.tx, s.tz);
      this.group.add(arch);
      this.registerOccluder(arch, s.x, s.y, s.y + 12.6, s.z, TRACK_HALF_WIDTH + 3.2);
    });

    for (let i = 0; i < this.samples.length; i += 44) {
      const s = this.samples[i];
      const side = (i / 44) % 2 === 0 ? 1 : -1;
      const tower = buildFloodlightTower(planet.accentHex, textures);
      const dist = TRACK_HALF_WIDTH + 7.2;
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
      const dist = TRACK_HALF_WIDTH + 19.5 + (idx % 3) * 4.0;
      const fx = s.x + s.nx * dist * side;
      const fz = s.z + s.nz * dist * side;
      const proj = this.projectPoint(fx, fz);
      if (proj.distSq < (TRACK_HALF_WIDTH + 15.5) ** 2) continue;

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

    // 3. Sculpted Multi-Part Natural & Planetary Landmarks (Rock Cascades, Ice Monoliths, Pines, Volcanic Chimneys)
    const isFrost = planet.id === 'drakonis';
    const isVolcano = planet.id === 'new_mojave';

    const rockMat = new THREE.MeshStandardMaterial({
      color: isFrost ? 0x476488 : isVolcano ? 0x201928 : 0x7c3323,
      map: textures.terrainGrit,
      bumpMap: textures.terrainBump,
      bumpScale: 0.35,
      roughness: 0.9,
      flatShading: true,
    });
    const trimMat = new THREE.MeshStandardMaterial({
      color: isFrost ? 0xe0f2fe : isVolcano ? 0xf97316 : 0xb45309,
      emissive: isVolcano ? 0xea580c : isFrost ? 0x0284c7 : 0x000000,
      emissiveIntensity: isVolcano ? 1.35 : isFrost ? 0.35 : 0,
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

      const proj = this.projectPoint(px, pz);
      const minClearance = TRACK_HALF_WIDTH + 16.5 + propRadius;
      if (proj.distSq < minClearance * minClearance) continue;

      const baseY = this.getTerrainFloorAt(px, pz, proj) - 0.6;
      const prop = new THREE.Group();

      if (isFrost) {
        if (placed % 3 === 0) {
          // Clustered multi-crystal glacial formation (3 interlocking crystal shards + rock plinth)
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
        // Multi-tiered sculpted canyon rock cascade / volcanic spire cluster (never a bare prism)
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

  public projectPoint(x: number, z: number): {
    t: number;
    sample: TrackSample;
    lateral: number;
    distSq: number;
  } {
    const n = this.samples.length;
    let bestIdx = 0;
    let bestDistSq = Infinity;
    for (let i = 0; i < n; i++) {
      const s = this.samples[i];
      const dx = x - s.x;
      const dz = z - s.z;
      const d2 = dx * dx + dz * dz;
      if (d2 < bestDistSq) {
        bestDistSq = d2;
        bestIdx = i;
      }
    }

    const prevIdx = (bestIdx - 1 + n) % n;
    const nextIdx = (bestIdx + 1) % n;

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

    const segPrev = projectOnSeg(this.samples[prevIdx], this.samples[bestIdx]);
    const segNext = projectOnSeg(this.samples[bestIdx], this.samples[nextIdx]);
    const chosen = segPrev.d2 <= segNext.d2 ? segPrev : segNext;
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
    };

    const lateral = (x - cx) * nx + (z - cz) * nz;
    return {
      t,
      sample,
      lateral,
      distSq: d2,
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
