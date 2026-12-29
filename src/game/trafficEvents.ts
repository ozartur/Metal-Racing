import * as THREE from 'three';
import { getVehicleObbHalfExtents, ObbContact2D, testObbOverlap2D, VehicleObbDims } from './collision';
import {
  buildDetourArrowSignRig,
  buildPlanetCargoUnit,
  buildPlanetRoadworkRig,
  buildPursuitInterceptorRig,
  buildRoadblockBarrierMesh,
  buildRoadworkConeMesh,
  DetourSignRig,
  ExcavatorRig,
  PursuitInterceptorRig,
  SemiTruckRig,
  updatePoliceStrobe,
} from './models';
import { ProceduralTextures } from './textures';
import { RaceTrack } from './track';
import { PlanetBiomeTheme } from './types';

export type TrafficEventType = 'reversing_truck' | 'excavator_work' | 'police_pursuit';

export interface TrafficRacerProxy {
  id: string;
  isPlayer: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  heading: number;
  airborne: boolean;
  respawnTimer: number;
  shieldTimer: number;
  isBoostingNow: boolean;
  hp: number;
  maxHp: number;
  spinTimer: number;
  empSlowTimer: number;
  repulseTimer: number;
}

export interface TrafficAlertInfo {
  kind: TrafficEventType;
  dist: number;
  laneHint?: 'left' | 'right';
  activeCops?: number;
}

export interface TrafficObstacleAvoidance {
  x: number;
  z: number;
  radius: number;
  blockSide: -1 | 1;
  safeSideLat: number;
}

export interface PursuitCopProxy {
  id: string;
  x: number;
  y: number;
  z: number;
  vx: number;
  vz: number;
  hp: number;
  maxHp: number;
}

export interface TrafficEventsCallbacks {
  biomeTheme: PlanetBiomeTheme;
  track: RaceTrack;
  textures: ProceduralTextures;
  spawnSparks: (x: number, y: number, z: number, dvx: number, dvz: number, count: number, scale: number) => void;
  spawnExplosion: (x: number, y: number, z: number, count?: number, scale?: number, kind?: 'car' | 'barrel') => void;
  triggerCameraShake: (amount: number) => void;
  triggerSlowMo: (scale: number, dur: number) => void;
  damageRacer: (
    racerId: string,
    amount: number,
    attackerId: string,
    knockX: number,
    knockZ: number,
    heavyLaunch: boolean,
  ) => void;
  nudgeRacer: (
    racerId: string,
    vxScale: number,
    vzScale: number,
    addVx: number,
    addVz: number,
    addSpin?: number,
    setPos?: { x: number; z: number },
  ) => void;
  addRewardCash: (amount: number, strikePts: number) => void;
  onTruckSpawn?: (laneHint: 'left' | 'right') => void;
  onExcavatorSpawn?: (laneHint: 'left' | 'right') => void;
  onPursuitSpawn?: (count: number) => void;
  onCopWrecked?: () => void;
  playTruckHorn: (includeHorn?: boolean) => void;
  playPoliceSiren: () => void;
  stopPoliceSiren?: () => void;
  playPolicePreWarning?: () => void;
  playPoliceCarVoice?: () => void;
  stopPoliceVoice?: () => void;
  playMetalCrash: (heavy: boolean) => void;
  playConeHit: () => void;
  hasRoadblockNearT?: (t: number) => boolean;
  acquirePoliceLight?: () => THREE.PointLight | null;
  releasePoliceLight?: (light: THREE.PointLight) => void;
  isLowVis?: () => boolean;
  getPlanetGripFactor?: () => number;
  isPlayerBraking?: () => boolean;
  applyBoxInEffects?: (
    speedCapMult: number,
    overheatPct: number,
    rearTireWearPct: number,
    empKnockoutDur?: number,
  ) => void;
  onSquadCallout?: (title: string, sub: string, tone: 'red' | 'cyan' | 'gold' | 'amber') => void;
  onBreakTether?: () => void;
  getLanguage?: () => 'uk' | 'en';
  emitGuardrailSparks?: (
    x: number,
    y: number,
    z: number,
    dirX: number,
    dirZ: number,
    count: number,
    speedScale?: number,
  ) => void;
  triggerDirectionalShake?: (dirX: number, dirZ: number, amount: number) => void;
  getRacerObb?: (racerId: string) => VehicleObbDims;
  getRacerMass?: (racerId: string) => number;
  onCounterReward?: (cash: number, strikePts: number, nitroRefill?: number) => void;
  playPhaseLockSound?: (phase: 1 | 2 | 3) => void;
  onPoliceEscape?: () => void;
  onBaitTakedown?: () => void;
}

interface ActiveTruckHazard {
  rig: SemiTruckRig;
  x: number;
  y: number;
  z: number;
  yaw: number;
  awayX: number;
  awayZ: number;
  sampleX: number;
  sampleZ: number;
  sampleNx: number;
  sampleNz: number;
  sampleY: number;
  bankAngle: number;
  halfWidth: number;
  t: number;
  blockSide: -1 | 1;
  laneHint: 'left' | 'right';
  currentLat: number;
  targetLat: number;
  hornTimer: number;
  wheelSpin: number;
  life: number;
  hitCooldowns: Map<string, number>;
}

interface KnockableRoadworkProp {
  mesh: THREE.Group;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  angVelX: number;
  angVelZ: number;
  radius: number;
  isBarrier: boolean;
  knocked: boolean;
}

interface ActiveRoadworkZone {
  excavatorRig: ExcavatorRig;
  signRig: DetourSignRig;
  exX: number;
  exY: number;
  exZ: number;
  centerX: number;
  centerZ: number;
  halfWidth: number;
  t: number;
  blockSide: -1 | 1;
  laneHint: 'left' | 'right';
  props: KnockableRoadworkProp[];
  life: number;
  hitCooldowns: Map<string, number>;
}

type PoliceRole = 'anchor' | 'flank_left' | 'flank_right';
type SquadState = 'pursuit' | 'forming' | 'clamp' | 'regroup';

interface ActivePursuitCop {
  id: string;
  rig: PursuitInterceptorRig;
  role: PoliceRole;
  mass: number;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  heading: number;
  pitch: number;
  bankRoll: number;
  wheelSpin: number;
  hp: number;
  maxHp: number;
  airborne: boolean;
  spinTimer: number;
  empSlowTimer: number;
  pitPhaseTimer: number;
  pitLunging: boolean;
  slamCooldown: number;
  rammedByPlayerTimer: number;
  wallCrushCooldown: number;
  scrapeSparkCooldown: number;
  lastLowVis: boolean;
  sirenTimer: number;
  life: number;
  ionMineCooldown: number;
  tetherActive: boolean;
  inSlot: boolean;
}

interface PooledIonMine {
  group: THREE.Group;
  ring: THREE.Mesh;
  coreMat: THREE.MeshBasicMaterial;
  active: boolean;
  x: number;
  y: number;
  z: number;
  life: number;
}

interface SquadBlackboard {
  state: SquadState;
  boxPhase: 0 | 1 | 2 | 3;
  lastPlayedPhase: 0 | 1 | 2 | 3;
  boxTimer: number;
  arrestPct: number;
  regroupTimer: number;
  arrestGraceTimer: number;
  evadeTimer: number;
  blackoutTimer: number;
  overheatPct: number;
  rearTireWearPct: number;
  warnedLock: boolean;
  lastSpeedCapMult: number;
  overshootCool: number;
  anchorLatBias: number;
}

const ROLE_SPECS: Record<PoliceRole, { mass: number; hp: number }> = {
  anchor: { mass: 2.35, hp: 95 },
  flank_left: { mass: 1.45, hp: 65 },
  flank_right: { mass: 0.92, hp: 45 },
};

const _beamUp = new THREE.Vector3(0, 1, 0);
const _beamDir = new THREE.Vector3();
const _beamStart = new THREE.Vector3();
const _beamEnd = new THREE.Vector3();

function disposeObjectTree(obj: THREE.Object3D): void {
  obj.traverse((child) => {
    const mesh = child as THREE.Mesh;
    if (mesh.isMesh) {
      mesh.geometry?.dispose();
      if (Array.isArray(mesh.material)) {
        mesh.material.forEach((m) => m.dispose());
      } else {
        mesh.material?.dispose();
      }
    }
  });
}

export class TrafficEventsDirector {
  private scene: THREE.Scene;
  private cb: TrafficEventsCallbacks;

  private eventTimer = 10.5;
  private lastEventType: TrafficEventType | null = null;
  private copIdCounter = 0;
  private pursuitVoiceTimer = 0;
  private pursuitVoiceRepeatCooldown = 0;
  private pursuitPreWarnFired = false;

  private trucks: ActiveTruckHazard[] = [];
  private roadworks: ActiveRoadworkZone[] = [];
  private cops: ActivePursuitCop[] = [];
  private _obbContact: ObbContact2D = { overlap: 0, nx: 0, nz: 1, contactX: 0, contactZ: 0 };
  private _copObb = getVehicleObbHalfExtents('police_interceptor');

  // Trident ("Тризуб") Blackboard AI Squad Coordinator
  private squad: SquadBlackboard = {
    state: 'pursuit',
    boxPhase: 0,
    lastPlayedPhase: 0,
    boxTimer: 0,
    arrestPct: 0,
    regroupTimer: 0,
    arrestGraceTimer: 0,
    evadeTimer: 0,
    blackoutTimer: 0,
    overheatPct: 0,
    rearTireWearPct: 0,
    warnedLock: false,
    lastSpeedCapMult: 1.0,
    overshootCool: 0,
    anchorLatBias: 0,
  };

  // Pre-allocated zero-GC 3D energy tether beams forming the Cyber Box-In triangle
  // [0]: flank_left -> anchor, [1]: flank_right -> anchor, [2]: flank_left -> flank_right
  private tetherBeams: THREE.Mesh[] = [];
  private tetherBeamMats: THREE.MeshBasicMaterial[] = [];
  private tetherGeo: THREE.CylinderGeometry;

  // Pre-allocated zero-GC holographic shield barrier (flank_right -> anchor)
  private shieldBarrierMesh: THREE.Mesh;
  private shieldBarrierMat: THREE.MeshBasicMaterial;
  private shieldBarrierTex: THREE.CanvasTexture;
  private shieldBarrierGeo: THREE.PlaneGeometry;

  // Pre-allocated zero-GC world-space ground EMP lock ring under player car
  private groundLockRing: THREE.Mesh;
  private groundLockMat: THREE.MeshBasicMaterial;
  private groundLockGeo: THREE.RingGeometry;

  // Pre-allocated zero-GC pool of 3 ion slow mines dropped by the heavy anchor interceptor
  private ionMines: PooledIonMine[] = [];
  private mineCoreGeo: THREE.OctahedronGeometry;
  private mineRingGeo: THREE.RingGeometry;

  constructor(scene: THREE.Scene, callbacks: TrafficEventsCallbacks) {
    this.scene = scene;
    this.cb = callbacks;

    this.tetherGeo = new THREE.CylinderGeometry(0.11, 0.11, 1, 8, 1, true);
    const beamColors = [0xff2d55, 0x38bdf8, 0xff2d55];
    for (let i = 0; i < 3; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: beamColors[i],
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      const mesh = new THREE.Mesh(this.tetherGeo, mat);
      mesh.visible = false;
      mesh.frustumCulled = false;
      this.scene.add(mesh);
      this.tetherBeams.push(mesh);
      this.tetherBeamMats.push(mat);
    }

    this.mineCoreGeo = new THREE.OctahedronGeometry(0.52, 0);
    this.mineRingGeo = new THREE.RingGeometry(0.85, 1.38, 16);
    this.mineRingGeo.rotateX(-Math.PI / 2);
    for (let i = 0; i < 3; i++) {
      const group = new THREE.Group();
      const coreMat = new THREE.MeshBasicMaterial({
        color: 0x22d3ee,
        transparent: true,
        opacity: 0.92,
      });
      const core = new THREE.Mesh(this.mineCoreGeo, coreMat);
      core.position.y = 0.48;
      group.add(core);
      const ringMat = new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.72,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      const ring = new THREE.Mesh(this.mineRingGeo, ringMat);
      ring.position.y = 0.12;
      group.add(ring);
      group.visible = false;
      this.scene.add(group);
      this.ionMines.push({ group, ring, coreMat, active: false, x: 0, y: 0, z: 0, life: 0 });
    }

    // Build crisp procedural holographic hex-grid texture once for the flank_right -> anchor barrier
    const texCanvas = document.createElement('canvas');
    texCanvas.width = 256;
    texCanvas.height = 64;
    const tctx = texCanvas.getContext('2d');
    if (tctx) {
      tctx.clearRect(0, 0, 256, 64);
      tctx.strokeStyle = 'rgba(56, 189, 248, 0.72)';
      tctx.lineWidth = 2;
      for (let y = 8; y < 64; y += 16) {
        tctx.beginPath();
        tctx.moveTo(0, y);
        tctx.lineTo(256, y);
        tctx.stroke();
      }
      tctx.strokeStyle = 'rgba(244, 63, 94, 0.6)';
      for (let x = 0; x < 256; x += 24) {
        tctx.beginPath();
        tctx.moveTo(x, 0);
        tctx.lineTo(x + 12, 64);
        tctx.stroke();
      }
      const grad = tctx.createLinearGradient(0, 0, 0, 64);
      grad.addColorStop(0, 'rgba(56,189,248,0)');
      grad.addColorStop(0.5, 'rgba(56,189,248,0.28)');
      grad.addColorStop(1, 'rgba(244,63,94,0)');
      tctx.fillStyle = grad;
      tctx.fillRect(0, 0, 256, 64);
    }
    this.shieldBarrierTex = new THREE.CanvasTexture(texCanvas);
    this.shieldBarrierTex.wrapS = THREE.RepeatWrapping;
    this.shieldBarrierTex.wrapT = THREE.ClampToEdgeWrapping;
    this.shieldBarrierGeo = new THREE.PlaneGeometry(1, 1.35);
    this.shieldBarrierMat = new THREE.MeshBasicMaterial({
      map: this.shieldBarrierTex,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.shieldBarrierMesh = new THREE.Mesh(this.shieldBarrierGeo, this.shieldBarrierMat);
    this.shieldBarrierMesh.visible = false;
    this.shieldBarrierMesh.frustumCulled = false;
    this.scene.add(this.shieldBarrierMesh);

    // Pre-allocated ground-level tactical EMP lock ring beneath the player
    this.groundLockGeo = new THREE.RingGeometry(0.88, 1.0, 48);
    this.groundLockGeo.rotateX(-Math.PI / 2);
    this.groundLockMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.groundLockRing = new THREE.Mesh(this.groundLockGeo, this.groundLockMat);
    this.groundLockRing.visible = false;
    this.groundLockRing.frustumCulled = false;
    this.scene.add(this.groundLockRing);
  }

  public reset(): void {
    for (const tr of this.trucks) {
      this.scene.remove(tr.rig.root);
      disposeObjectTree(tr.rig.root);
    }
    this.trucks = [];

    for (const rw of this.roadworks) {
      this.scene.remove(rw.excavatorRig.root);
      disposeObjectTree(rw.excavatorRig.root);
      this.scene.remove(rw.signRig.root);
      disposeObjectTree(rw.signRig.root);
      for (const prop of rw.props) {
        this.scene.remove(prop.mesh);
        disposeObjectTree(prop.mesh);
      }
    }
    this.roadworks = [];

    for (const cop of this.cops) {
      if (cop.rig.strobeLight && this.cb.releasePoliceLight) {
        this.cb.releasePoliceLight(cop.rig.strobeLight);
      }
      this.scene.remove(cop.rig.root);
      disposeObjectTree(cop.rig.root);
    }
    this.cops = [];
    this.resetSquadState(true);
    this.hideAllMines();
    this.pursuitVoiceTimer = 0;
    this.pursuitVoiceRepeatCooldown = 0;
    this.pursuitPreWarnFired = false;
    this.cb.stopPoliceSiren?.();
    this.cb.stopPoliceVoice?.();

    this.eventTimer = 9.5 + Math.random() * 3.5;
    this.lastEventType = null;
  }

  public dispose(): void {
    this.reset();
    for (let i = 0; i < this.tetherBeams.length; i++) {
      this.scene.remove(this.tetherBeams[i]);
      this.tetherBeamMats[i].dispose();
    }
    this.tetherGeo.dispose();
    this.tetherBeams = [];
    this.tetherBeamMats = [];

    for (let i = 0; i < this.ionMines.length; i++) {
      const m = this.ionMines[i];
      this.scene.remove(m.group);
      m.coreMat.dispose();
      (m.ring.material as THREE.Material).dispose();
    }
    this.mineCoreGeo.dispose();
    this.mineRingGeo.dispose();
    this.ionMines = [];

    this.scene.remove(this.shieldBarrierMesh);
    this.shieldBarrierGeo.dispose();
    this.shieldBarrierMat.dispose();
    this.shieldBarrierTex.dispose();

    this.scene.remove(this.groundLockRing);
    this.groundLockGeo.dispose();
    this.groundLockMat.dispose();
  }

  private resetSquadState(clearWear = false): void {
    this.squad.state = 'pursuit';
    this.squad.boxPhase = 0;
    this.squad.lastPlayedPhase = 0;
    this.squad.boxTimer = 0;
    this.squad.arrestPct = 0;
    this.squad.regroupTimer = 0;
    this.squad.evadeTimer = 0;
    this.squad.warnedLock = false;
    this.squad.lastSpeedCapMult = 1.0;
    if (clearWear) {
      this.squad.arrestGraceTimer = 0;
      this.squad.blackoutTimer = 0;
      this.squad.overheatPct = 0;
      this.squad.rearTireWearPct = 0;
      this.squad.overshootCool = 0;
    }
    for (let i = 0; i < this.tetherBeams.length; i++) {
      this.tetherBeams[i].visible = false;
      this.tetherBeamMats[i].opacity = 0;
    }
    this.shieldBarrierMesh.visible = false;
    this.shieldBarrierMat.opacity = 0;
    this.groundLockRing.visible = false;
    this.groundLockMat.opacity = 0;
    for (let i = 0; i < this.cops.length; i++) {
      this.cops[i].tetherActive = false;
      this.cops[i].inSlot = false;
    }
    if (clearWear) {
      this.cb.applyBoxInEffects?.(1.0, 0, 0, 0);
    }
  }

  private hideAllMines(): void {
    for (let i = 0; i < this.ionMines.length; i++) {
      this.ionMines[i].active = false;
      this.ionMines[i].group.visible = false;
      this.ionMines[i].life = 0;
    }
  }

  private spawnIonMine(x: number, y: number, z: number): void {
    for (let i = 0; i < this.ionMines.length; i++) {
      const m = this.ionMines[i];
      if (!m.active) {
        m.active = true;
        m.x = x;
        m.y = y;
        m.z = z;
        m.life = 8.5;
        m.group.position.set(x, y, z);
        m.group.visible = true;
        return;
      }
    }
  }

  private reassignSquadRoles(player: TrafficRacerProxy): void {
    if (this.cops.length === 0) return;
    const pFwdX = Math.sin(player.heading);
    const pFwdZ = Math.cos(player.heading);
    const pRightX = -pFwdZ;
    const pRightZ = pFwdX;

    // Pick Anchor by combining forward advantage with real chassis mass & remaining HP ratio
    // so heavy healthy units naturally lead the block instead of a nearly-wrecked light flanker!
    let bestAnchorIdx = 0;
    let bestScore = -Infinity;
    for (let i = 0; i < this.cops.length; i++) {
      const c = this.cops[i];
      const fwd = (c.x - player.x) * pFwdX + (c.z - player.z) * pFwdZ;
      const hpRatio = c.hp / Math.max(1, c.maxHp);
      const score = fwd * 0.65 + c.mass * 12 + hpRatio * 10;
      if (score > bestScore) {
        bestScore = score;
        bestAnchorIdx = i;
      }
    }
    this.cops[bestAnchorIdx].role = 'anchor';

    const others: ActivePursuitCop[] = [];
    for (let i = 0; i < this.cops.length; i++) {
      if (i !== bestAnchorIdx) others.push(this.cops[i]);
    }
    if (others.length === 1) {
      const lat = (others[0].x - player.x) * pRightX + (others[0].z - player.z) * pRightZ;
      others[0].role = lat < 0 ? 'flank_left' : 'flank_right';
    } else if (others.length >= 2) {
      const lat0 = (others[0].x - player.x) * pRightX + (others[0].z - player.z) * pRightZ;
      const lat1 = (others[1].x - player.x) * pRightX + (others[1].z - player.z) * pRightZ;
      if (lat0 <= lat1) {
        others[0].role = 'flank_left';
        others[1].role = 'flank_right';
      } else {
        others[0].role = 'flank_right';
        others[1].role = 'flank_left';
      }
    }
  }

  private enterRegroup(
    reason: 'emp' | 'nitro' | 'juke' | 'narrow' | 'wreck' | 'arrest',
    player: TrafficRacerProxy | null,
  ): void {
    const wasActive = this.squad.boxPhase > 0 || this.squad.state === 'clamp' || this.squad.state === 'forming';
    this.squad.state = 'regroup';
    this.squad.boxPhase = 0;
    this.squad.lastPlayedPhase = 0;
    this.squad.boxTimer = 0;
    this.squad.arrestPct = 0;
    this.squad.warnedLock = false;
    this.squad.regroupTimer = reason === 'arrest' ? 6.0 : reason === 'wreck' ? 6.2 : 4.2;
    this.squad.lastSpeedCapMult = 1.0;

    for (let i = 0; i < this.tetherBeams.length; i++) {
      this.tetherBeams[i].visible = false;
      this.tetherBeamMats[i].opacity = 0;
    }
    this.shieldBarrierMesh.visible = false;
    this.shieldBarrierMat.opacity = 0;
    this.groundLockRing.visible = false;
    this.groundLockMat.opacity = 0;
    for (let i = 0; i < this.cops.length; i++) {
      this.cops[i].tetherActive = false;
      this.cops[i].inSlot = false;
    }
    if (player && this.cops.length > 0 && reason !== 'arrest') {
      this.reassignSquadRoles(player);
    }

    if (wasActive && reason !== 'arrest') {
      const uk = (this.cb.getLanguage?.() ?? 'uk') === 'uk';
      if (reason === 'emp') {
        this.cb.onCounterReward?.(120, 18, 0);
        this.cb.onSquadCallout?.(
          uk ? 'ПРОМЕНІ EMP РОЗІРВАНО · +$120' : 'TETHERS SEVERED BY EMP · +$120',
          uk ? 'Електроніка «Тризуба» перевантажена!' : 'Trident array overloaded!',
          'cyan',
        );
      } else if (reason === 'nitro') {
        this.cb.onCounterReward?.(120, 18, 0);
        this.cb.onSquadCallout?.(
          uk ? 'ФОРСАЖ: ЗАТИСК РОЗІРВАНО! · +$120' : 'NITRO BREAKOUT! · +$120',
          uk ? 'Ви вирвались із силового трикутника!' : 'Escaped the cyber box-in!',
          'cyan',
        );
      } else if (reason === 'juke') {
        this.cb.onCounterReward?.(150, 22, 20);
        this.cb.onSquadCallout?.(
          uk ? 'МАНЕВР УХИЛЕННЯ! · +$150' : 'EVASIVE JUKE! · +$150',
          uk ? 'Копи пролетіли вперед і зіткнулись · +20% Нітро!' : 'Interceptors overshot & collided · +20% Nitro!',
          'gold',
        );
      } else if (reason === 'narrow') {
        this.cb.onCounterReward?.(100, 14, 0);
        this.cb.onSquadCallout?.(
          uk ? 'ВУЗЬКИЙ СЕКТОР: ПРОРИВ!' : 'NARROW SECTOR ESCAPE!',
          uk ? 'Формація «Тризуб» розпалася!' : 'Trident formation broke apart!',
          'cyan',
        );
      } else if (reason === 'wreck') {
        this.cb.onCounterReward?.(0, 0, 30);
        this.cb.onSquadCallout?.(
          uk ? 'ТРИКУТНИК РОЗБИТО!' : 'TRIANGLE SHATTERED!',
          uk ? 'Втрата перехоплювача зламала затиск · +30% Нітро!' : 'Squad unit wrecked · +30% Nitro!',
          'gold',
        );
      }
      this.cb.onBreakTether?.();
    }
  }

  public breakBoxInByCounter(kind: 'emp' | 'nitro', player?: TrafficRacerProxy | null): boolean {
    if (this.cops.length === 0) return false;
    if (this.squad.boxPhase === 0 && this.squad.state !== 'forming' && this.squad.state !== 'clamp') {
      return false;
    }
    const knock = kind === 'emp' ? 14 : 9.5;
    for (let i = 0; i < this.cops.length; i++) {
      const c = this.cops[i];
      if (kind === 'emp') {
        c.empSlowTimer = Math.max(c.empSlowTimer, 2.8);
        c.spinTimer = Math.max(c.spinTimer, 0.65);
      }
      const sideSign = c.role === 'flank_left' ? -1 : c.role === 'flank_right' ? 1 : 0;
      const rx = Math.cos(c.heading);
      const rz = -Math.sin(c.heading);
      c.vx += rx * sideSign * knock;
      c.vz += rz * sideSign * knock;
      this.cb.spawnSparks(c.x, c.y + 1.0, c.z, rx * sideSign * 10, rz * sideSign * 10, 12, 1.05);
    }
    this.cb.triggerCameraShake(0.45);
    this.enterRegroup(kind, player ?? null);
    this.cb.applyBoxInEffects?.(1.0, this.squad.overheatPct, this.squad.rearTireWearPct, 0);
    return true;
  }

  public update(
    dt: number,
    elapsed: number,
    canTrigger: boolean,
    racers: TrafficRacerProxy[],
    cameraPos: THREE.Vector3,
    cutsceneFlareDamp = 0,
    victoryLightDamp = 0,
  ): void {
    const player = racers.find((r) => r.isPlayer) ?? null;

    if (canTrigger && player) {
      this.eventTimer -= dt;
      if (this.eventTimer <= 0) {
        const triggered = this.triggerRandomEvent(player);
        this.eventTimer = triggered ? 15 + Math.random() * 7 : 3.5;
      }
    }

    this.updateTrucks(dt, elapsed, racers, player);
    this.updateRoadworks(dt, elapsed, racers, player);
    this.updatePursuitCops(dt, elapsed, racers, player, cameraPos, cutsceneFlareDamp, victoryLightDamp);
  }

  private triggerRandomEvent(player: TrafficRacerProxy): boolean {
    const candidates: TrafficEventType[] = [];
    if (this.trucks.length === 0) candidates.push('reversing_truck');
    if (this.roadworks.length === 0) candidates.push('excavator_work');
    if (this.cops.length === 0) candidates.push('police_pursuit');
    if (candidates.length === 0) return false;

    const filtered = candidates.filter((c) => c !== this.lastEventType);
    const pool = filtered.length > 0 ? filtered : candidates;
    const chosen = pool[Math.floor(Math.random() * pool.length)];
    this.lastEventType = chosen;

    if (chosen === 'reversing_truck') {
      return this.spawnReversingTruck(player);
    }
    if (chosen === 'excavator_work') {
      return this.spawnExcavatorWorkzone(player);
    }
    return this.spawnPolicePursuit(player);
  }

  private findSafeForwardT(player: TrafficRacerProxy, minDist: number, maxDist: number): number | null {
    const proj = this.cb.track.projectPoint(player.x, player.z);
    const totalLen = Math.max(100, this.cb.track.totalLength);
    const dist = minDist + Math.random() * (maxDist - minDist);
    let targetT = (proj.t + dist / totalLen) % 1;

    for (let attempt = 0; attempt < 8; attempt++) {
      const s = this.cb.track.getSampleAtT(targetT);
      const hasGap = this.cb.track.isPointOverPermanentGap(targetT, 0, s.halfWidth).gap !== null;
      const hasCol = this.cb.track.collapsingSpecs.some(
        (c) => targetT >= c.tStart - 0.01 && targetT <= c.tEnd + 0.01,
      );
      const hasRb = this.cb.hasRoadblockNearT?.(targetT) ?? false;
      const hasOtherTraffic =
        this.trucks.some((tr) => Math.abs(tr.t - targetT) < 0.04) ||
        this.roadworks.some((rw) => Math.abs(rw.t - targetT) < 0.04);

      if (!hasGap && !hasCol && !hasRb && !hasOtherTraffic) {
        return targetT;
      }
      targetT = (targetT + 0.022) % 1;
    }
    return null;
  }

  // BRANCH 1 (IF): Reversing Semi-Truck backing T-style into 1 lane
  private spawnReversingTruck(player: TrafficRacerProxy): boolean {
    const t = this.findSafeForwardT(player, 92, 114);
    if (t === null) return false;

    const sample = this.cb.track.getSampleAtT(t);
    const blockSide: -1 | 1 = Math.random() > 0.5 ? 1 : -1;
    const laneHint: 'left' | 'right' = blockSide === 1 ? 'left' : 'right';

    // Truck nose points outward (+blockSide * nx/nz) so reversing (-Z) backs the trailer onto the road!
    const awayX = sample.nx * blockSide;
    const awayZ = sample.nz * blockSide;
    const truckYaw = Math.atan2(awayX, awayZ);

    const startLat = blockSide * (sample.halfWidth + 4.8);
    const targetLat = blockSide * (sample.halfWidth * 0.42 + 2.4);

    const wx = sample.x + sample.nx * startLat;
    const wz = sample.z + sample.nz * startLat;
    const wy = sample.y + Math.sin(sample.bankAngle) * Math.min(Math.abs(startLat), sample.halfWidth) * Math.sign(startLat);

    const rig = buildPlanetCargoUnit(this.cb.biomeTheme, this.cb.textures);
    rig.root.position.set(wx, wy, wz);
    rig.root.rotation.order = 'YXZ';
    rig.root.rotation.y = truckYaw;
    rig.root.rotation.z = -sample.bankAngle * 0.35 * blockSide;
    this.scene.add(rig.root);

    this.trucks.push({
      rig,
      x: wx,
      y: wy,
      z: wz,
      yaw: truckYaw,
      awayX,
      awayZ,
      sampleX: sample.x,
      sampleZ: sample.z,
      sampleNx: sample.nx,
      sampleNz: sample.nz,
      sampleY: sample.y,
      bankAngle: sample.bankAngle,
      halfWidth: sample.halfWidth,
      t,
      blockSide,
      laneHint,
      currentLat: startLat,
      targetLat,
      hornTimer: 1.8,
      wheelSpin: 0,
      life: 24.0,
      hitCooldowns: new Map(),
    });

    this.cb.playTruckHorn(true);
    this.cb.onTruckSpawn?.(laneHint);
    return true;
  }

  // BRANCH 2 (ELSE IF): Roadwork Zone with Heavy Excavator, Cones & Illuminated Arrow Sign
  private spawnExcavatorWorkzone(player: TrafficRacerProxy): boolean {
    const t = this.findSafeForwardT(player, 92, 114);
    if (t === null) return false;

    const sample = this.cb.track.getSampleAtT(t);
    const blockSide: -1 | 1 = Math.random() > 0.5 ? 1 : -1;
    const laneHint: 'left' | 'right' = blockSide === 1 ? 'left' : 'right';
    const trackYaw = Math.atan2(sample.tx, sample.tz);

    const laneCenterLat = blockSide * Math.max(3.4, sample.halfWidth * 0.56);
    const exX = sample.x + sample.nx * laneCenterLat + sample.tx * 1.5;
    const exZ = sample.z + sample.nz * laneCenterLat + sample.tz * 1.5;
    const exY = sample.y + Math.sin(sample.bankAngle) * laneCenterLat;

    const excavatorRig = buildPlanetRoadworkRig(this.cb.biomeTheme, this.cb.textures);
    excavatorRig.root.position.set(exX, exY, exZ);
    excavatorRig.root.rotation.order = 'YXZ';
    excavatorRig.root.rotation.y = trackYaw + (blockSide === 1 ? -0.32 : 0.32);
    excavatorRig.root.rotation.z = -sample.bankAngle * 0.7;
    this.scene.add(excavatorRig.root);

    // Illuminated detour arrow board facing oncoming traffic
    const signLat = laneCenterLat - blockSide * 1.25;
    const signX = sample.x + sample.nx * signLat - sample.tx * 9.5;
    const signZ = sample.z + sample.nz * signLat - sample.tz * 9.5;
    const signY = sample.y + Math.sin(sample.bankAngle) * signLat;
    const safeDir: -1 | 1 = blockSide === 1 ? -1 : 1;
    const signRig = buildDetourArrowSignRig(safeDir);
    signRig.root.position.set(signX, signY, signZ);
    signRig.root.rotation.order = 'YXZ';
    signRig.root.rotation.y = trackYaw + Math.PI;
    signRig.root.rotation.z = sample.bankAngle;
    this.scene.add(signRig.root);

    const props: KnockableRoadworkProp[] = [];
    const latScale = sample.halfWidth / 11.4;

    // 2 Concrete jersey barriers guarding the excavator pit
    [-5.8, 7.2].forEach((fwdOff) => {
      const bLat = laneCenterLat - blockSide * 0.35;
      const bx = sample.x + sample.nx * bLat + sample.tx * fwdOff;
      const bz = sample.z + sample.nz * bLat + sample.tz * fwdOff;
      const by = sample.y + Math.sin(sample.bankAngle) * bLat;
      const mesh = buildRoadblockBarrierMesh(this.cb.textures);
      mesh.position.set(bx, by, bz);
      mesh.rotation.y = trackYaw;
      mesh.rotation.z = -sample.bankAngle;
      this.scene.add(mesh);
      props.push({
        mesh,
        x: bx,
        y: by,
        z: bz,
        vx: 0,
        vy: 0,
        vz: 0,
        angVelX: 0,
        angVelZ: 0,
        radius: 1.9,
        isBarrier: true,
        knocked: false,
      });
    });

    // 6 Orange cones forming an unmistakable workzone taper
    const coneSpecs = [
      { fwd: -13.5, lat: blockSide * (sample.halfWidth - 1.2) },
      { fwd: -10.5, lat: blockSide * (sample.halfWidth * 0.72) },
      { fwd: -7.5, lat: laneCenterLat - blockSide * (2.6 * latScale) },
      { fwd: -2.0, lat: laneCenterLat - blockSide * (2.8 * latScale) },
      { fwd: 4.5, lat: laneCenterLat - blockSide * (2.7 * latScale) },
      { fwd: 9.8, lat: blockSide * (sample.halfWidth * 0.75) },
    ];
    coneSpecs.forEach((cs) => {
      const cx = sample.x + sample.nx * cs.lat + sample.tx * cs.fwd;
      const cz = sample.z + sample.nz * cs.lat + sample.tz * cs.fwd;
      const cy = sample.y + Math.sin(sample.bankAngle) * cs.lat;
      const mesh = buildRoadworkConeMesh();
      mesh.position.set(cx, cy, cz);
      this.scene.add(mesh);
      props.push({
        mesh,
        x: cx,
        y: cy,
        z: cz,
        vx: 0,
        vy: 0,
        vz: 0,
        angVelX: 0,
        angVelZ: 0,
        radius: 0.95,
        isBarrier: false,
        knocked: false,
      });
    });

    this.roadworks.push({
      excavatorRig,
      signRig,
      exX,
      exY,
      exZ,
      centerX: sample.x,
      centerZ: sample.z,
      halfWidth: sample.halfWidth,
      t,
      blockSide,
      laneHint,
      props,
      life: 24.0,
      hitCooldowns: new Map(),
    });

    this.cb.onExcavatorSpawn?.(laneHint);
    return true;
  }

  // BRANCH 3: AAA Trident ("Тризуб") Police Pursuit Squad — 3 specialized interceptors
  private spawnPolicePursuit(player: TrafficRacerProxy): boolean {
    const proj = this.cb.track.projectPoint(player.x, player.z);
    const totalLen = Math.max(100, this.cb.track.totalLength);
    const roles: Array<{ role: PoliceRole; backDist: number; latOff: number }> = [
      { role: 'anchor', backDist: 16, latOff: 0.0 },
      { role: 'flank_left', backDist: 26, latOff: -3.2 },
      { role: 'flank_right', backDist: 32, latOff: 3.2 },
    ];

    this.resetSquadState(true);
    let spawned = 0;
    roles.forEach((spec, idx) => {
      const spawnT = (proj.t - spec.backDist / totalLen + 1) % 1;
      const s = this.cb.track.getSampleAtT(spawnT);
      const lat = THREE.MathUtils.clamp(spec.latOff, -s.halfWidth + 2.1, s.halfWidth - 2.1);
      const cx = s.x + s.nx * lat;
      const cz = s.z + s.nz * lat;
      const cy = s.y + Math.sin(s.bankAngle) * lat;
      const heading = Math.atan2(s.tx, s.tz);
      const roleSpec = ROLE_SPECS[spec.role];
      const startSpeed = Math.max(42, Math.hypot(player.vx, player.vz) * (spec.role === 'anchor' ? 1.24 : 1.12));

      const rig = buildPursuitInterceptorRig(false, null, true);
      if (rig.strobeRig) {
        rig.strobeRig.phaseOffset = (idx * 0.31 + Math.random() * 0.09) % 1.0;
      }
      const lowVis = this.cb.isLowVis ? this.cb.isLowVis() : false;
      rig.setHeadlightMode?.(lowVis);
      rig.root.position.set(cx, cy, cz);
      rig.root.rotation.y = heading;
      rig.updateHpBar(1);
      this.scene.add(rig.root);

      this.cops.push({
        id: `police_cop_${++this.copIdCounter}`,
        rig,
        role: spec.role,
        mass: roleSpec.mass,
        x: cx,
        y: cy,
        z: cz,
        vx: Math.sin(heading) * startSpeed,
        vy: 0,
        vz: Math.cos(heading) * startSpeed,
        heading,
        pitch: 0,
        bankRoll: s.bankAngle,
        wheelSpin: 0,
        hp: roleSpec.hp,
        maxHp: roleSpec.hp,
        airborne: false,
        spinTimer: 0,
        empSlowTimer: 0,
        pitPhaseTimer: 1.6 + idx * 1.1,
        pitLunging: false,
        slamCooldown: 0,
        rammedByPlayerTimer: 0,
        wallCrushCooldown: 0,
        scrapeSparkCooldown: 0,
        lastLowVis: lowVis,
        sirenTimer: 2.4 + idx * 1.2,
        life: 36.0,
        ionMineCooldown: 4.0 + Math.random() * 1.8,
        tetherActive: false,
        inSlot: false,
      });
      spawned++;
    });

    if (spawned > 0) {
      this.squad.state = 'pursuit';
      this.cb.playPoliceSiren();
      this.pursuitVoiceTimer = 0.95;
      this.cb.onPursuitSpawn?.(spawned);
      return true;
    }
    return false;
  }

  private updateTrucks(
    dt: number,
    elapsed: number,
    racers: TrafficRacerProxy[],
    player: TrafficRacerProxy | null,
  ): void {
    const blinkOn = Math.sin(elapsed * 14) > 0;

    for (let i = this.trucks.length - 1; i >= 0; i--) {
      const tr = this.trucks[i];
      tr.life -= dt;

      // Cooldown map tick
      tr.hitCooldowns.forEach((cd, id) => {
        if (cd - dt <= 0) tr.hitCooldowns.delete(id);
        else tr.hitCooldowns.set(id, cd - dt);
      });

      // Slowly reverse T-style until blocking 1 lane cleanly
      const distToTarget = Math.abs(tr.currentLat - tr.targetLat);
      if (distToTarget > 0.08) {
        const moveStep = Math.min(distToTarget, 2.55 * dt);
        tr.currentLat -= tr.blockSide * moveStep;
        tr.x = tr.sampleX + tr.sampleNx * tr.currentLat;
        tr.z = tr.sampleZ + tr.sampleNz * tr.currentLat;
        const clampedLat = THREE.MathUtils.clamp(tr.currentLat, -tr.halfWidth, tr.halfWidth);
        tr.y = tr.sampleY + Math.sin(tr.bankAngle) * clampedLat;
        tr.rig.root.position.set(tr.x, tr.y, tr.z);
        tr.wheelSpin -= moveStep * 1.8;
        for (const w of tr.rig.wheels) {
          w.rotation.x = tr.wheelSpin;
        }
        tr.hornTimer -= dt;
        if (tr.hornTimer <= 0 && player && Math.hypot(player.x - tr.x, player.z - tr.z) < 75) {
          tr.hornTimer = 2.8;
          this.cb.playTruckHorn(false);
        }
      }

      // Flash hazard & cab beacon lights
      const hazColor = blinkOn ? 0xffaa00 : 0x451a03;
      for (const hm of tr.rig.hazardMats) hm.color.setHex(hazColor);
      tr.rig.beaconMat.color.setHex(blinkOn ? 0xffc300 : 0x78350f);
      const revColor = distToTarget > 0.08 ? 0xffffff : 0x475569;
      for (const rm of tr.rig.reverseMats) rm.color.setHex(revColor);

      // Oriented bounding-box collision with all active racers
      const rightX = -tr.awayZ;
      const rightZ = tr.awayX;
      for (const r of racers) {
        if (r.respawnTimer > 0 || tr.hitCooldowns.has(r.id)) continue;
        if (Math.abs(r.y - tr.y) > 3.8) continue;
        const dx = r.x - tr.x;
        const dz = r.z - tr.z;
        const localZ = dx * tr.awayX + dz * tr.awayZ;
        const localX = dx * rightX + dz * rightZ;

        // Semi-truck scaled 1.40x (~16.4m long, ~3.76m wide)
        if (localZ > -9.5 && localZ < 9.4 && Math.abs(localX) < 2.95) {
          tr.hitCooldowns.set(r.id, 0.55);
          const speed = Math.hypot(r.vx, r.vz);
          const pushSignX = localX >= 0 ? 1 : -1;
          // Determine shortest push normal (trailer flank vs rear/front bumper)
          const penX = 2.54 - Math.abs(localX);
          const penZ = Math.min(Math.abs(localZ - -7.72), Math.abs(7.61 - localZ));
          let nx = 0;
          let nz = 0;
          if (penX < penZ) {
            nx = rightX * pushSignX;
            nz = rightZ * pushSignX;
          } else {
            const zSign = localZ >= 0 ? 1 : -1;
            nx = tr.awayX * zSign;
            nz = tr.awayZ * zSign;
          }

          const bounce = Math.max(12, speed * 0.45);
          const dmg = r.shieldTimer > 0 ? 0 : Math.min(38, Math.max(18, Math.round(speed * 0.55)));
          this.cb.nudgeRacer(r.id, 0.32, 0.32, nx * bounce, nz * bounce, 0, {
            x: r.x + nx * 1.15,
            z: r.z + nz * 1.15,
          });
          if (dmg > 0) {
            this.cb.damageRacer(r.id, dmg, 'traffic_truck', nx * 8, nz * 8, speed > 52);
          }
          this.cb.spawnSparks(r.x, r.y + 1.0, r.z, nx * 12, nz * 12, 20, 1.35);
          if (r.isPlayer) {
            this.cb.playMetalCrash(true);
            this.cb.triggerCameraShake(0.92);
          }
        }
      }

      // Despawn when expired or player is well past
      const pDist = player ? Math.hypot(player.x - tr.x, player.z - tr.z) : 0;
      const pProj = player ? this.cb.track.projectPoint(player.x, player.z).t : tr.t;
      const dT = (pProj - tr.t + 1) % 1;
      const passedFar = player && dT > 0.045 && dT < 0.5 && pDist > 68;
      if (tr.life <= 0 || passedFar) {
        this.scene.remove(tr.rig.root);
        disposeObjectTree(tr.rig.root);
        this.trucks.splice(i, 1);
      }
    }
  }

  private updateRoadworks(
    dt: number,
    elapsed: number,
    racers: TrafficRacerProxy[],
    player: TrafficRacerProxy | null,
  ): void {
    const chevronPhase = Math.floor(elapsed * 5.5) % 3;

    for (let i = this.roadworks.length - 1; i >= 0; i--) {
      const rw = this.roadworks[i];
      rw.life -= dt;

      rw.hitCooldowns.forEach((cd, id) => {
        if (cd - dt <= 0) rw.hitCooldowns.delete(id);
        else rw.hitCooldowns.set(id, cd - dt);
      });

      // Animate excavator turret swinging & digging boom/stick/bucket
      const digCycle = elapsed * 1.45;
      rw.excavatorRig.turretGroup.rotation.y = Math.sin(digCycle * 0.72) * 0.52;
      rw.excavatorRig.boomGroup.rotation.x = Math.sin(digCycle) * 0.14;
      rw.excavatorRig.stickGroup.rotation.x = -0.18 + Math.cos(digCycle) * 0.22;
      rw.excavatorRig.bucketGroup.rotation.x = Math.sin(digCycle * 1.3) * 0.38;
      if (rw.excavatorRig.drillBit) {
        if (this.cb.biomeTheme === 'luna') {
          rw.excavatorRig.drillBit.rotation.y += dt * 14;
        } else {
          rw.excavatorRig.drillBit.rotation.x += dt * 14;
        }
      }
      rw.excavatorRig.beaconMat.color.setHex(Math.sin(elapsed * 12) > 0 ? 0xffb703 : 0x78350f);

      // Animate detour arrow sign chevrons sequentially pointing toward open lane
      rw.signRig.chevronMats.forEach((cm, idx) => {
        // When blockSide == 1 (safeDir == -1, pointing left), sweep right->left (2->1->0)
        const orderIdx = rw.blockSide === 1 ? 2 - idx : idx;
        cm.color.setHex(orderIdx === chevronPhase ? 0xfef08a : 0x92400e);
      });

      // Update knockable cones & concrete barriers
      for (const prop of rw.props) {
        if (prop.knocked) {
          prop.vy -= 30 * dt;
          prop.x += prop.vx * dt;
          prop.y += prop.vy * dt;
          prop.z += prop.vz * dt;
          const groundProj = this.cb.track.projectDrivingSurface(prop.x, prop.z);
          const groundY =
            groundProj.sample.y +
            Math.sin(groundProj.sample.bankAngle) *
              THREE.MathUtils.clamp(groundProj.lateral, -groundProj.sample.halfWidth, groundProj.sample.halfWidth);
          if (prop.y < groundY) {
            prop.y = groundY;
            prop.vy = Math.abs(prop.vy) > 4 ? -prop.vy * 0.3 : 0;
            prop.vx *= 0.74;
            prop.vz *= 0.74;
            prop.angVelX *= 0.65;
            prop.angVelZ *= 0.65;
          }
          prop.mesh.position.set(prop.x, prop.y, prop.z);
          prop.mesh.rotation.x += prop.angVelX * dt;
          prop.mesh.rotation.z += prop.angVelZ * dt;
          continue;
        }

        for (const r of racers) {
          if (r.respawnTimer > 0 || r.airborne) continue;
          const dx = prop.x - r.x;
          const dz = prop.z - r.z;
          const dist = Math.hypot(dx, dz);
          if (dist < prop.radius + 1.1 && Math.abs(r.y - prop.y) < 2.2) {
            prop.knocked = true;
            const nx = dx / (dist || 1);
            const nz = dz / (dist || 1);
            const rSpd = Math.hypot(r.vx, r.vz);
            prop.vx = r.vx * 0.85 + nx * (prop.isBarrier ? 14 : 22);
            prop.vy = prop.isBarrier ? 7.2 + Math.random() * 2.5 : 10.5 + Math.random() * 4.5;
            prop.vz = r.vz * 0.85 + nz * (prop.isBarrier ? 14 : 22);
            prop.angVelX = (Math.random() - 0.5) * 14;
            prop.angVelZ = (Math.random() - 0.5) * 14;

            if (prop.isBarrier) {
              this.cb.nudgeRacer(r.id, 0.72, 0.72, 0, 0);
              if (r.shieldTimer <= 0) {
                this.cb.damageRacer(r.id, 10, 'roadwork_barrier', 0, 0, false);
              }
              this.cb.spawnSparks(prop.x, prop.y + 0.7, prop.z, -nx * 8, -nz * 8, 12, 1.0);
              if (r.isPlayer) {
                this.cb.playMetalCrash(false);
                this.cb.triggerCameraShake(0.45);
              }
            } else {
              this.cb.nudgeRacer(r.id, 0.96, 0.96, 0, 0);
              if (r.isPlayer && rSpd > 8) {
                this.cb.playConeHit();
              }
            }
            break;
          }
        }
      }

      // Heavy Excavator solid collision
      for (const r of racers) {
        if (r.respawnTimer > 0 || rw.hitCooldowns.has(r.id)) continue;
        if (Math.abs(r.y - rw.exY) > 3.6) continue;
        const dx = r.x - rw.exX;
        const dz = r.z - rw.exZ;
        const dist = Math.hypot(dx, dz);
        if (dist < 4.0) {
          rw.hitCooldowns.set(r.id, 0.55);
          const nx = dx / (dist || 1);
          const nz = dz / (dist || 1);
          const speed = Math.hypot(r.vx, r.vz);
          const bounce = Math.max(12, speed * 0.44);
          const dmg = r.shieldTimer > 0 ? 0 : Math.min(34, Math.max(16, Math.round(speed * 0.5)));
          this.cb.nudgeRacer(r.id, 0.34, 0.34, nx * bounce, nz * bounce, 0, {
            x: rw.exX + nx * 4.2,
            z: rw.exZ + nz * 4.2,
          });
          if (dmg > 0) {
            this.cb.damageRacer(r.id, dmg, 'traffic_excavator', nx * 8, nz * 8, speed > 50);
          }
          this.cb.spawnSparks(r.x, r.y + 1.0, r.z, nx * 12, nz * 12, 18, 1.3);
          if (r.isPlayer) {
            this.cb.playMetalCrash(true);
            this.cb.triggerCameraShake(0.86);
          }
        }
      }

      const pDist = player ? Math.hypot(player.x - rw.centerX, player.z - rw.centerZ) : 0;
      const pProj = player ? this.cb.track.projectPoint(player.x, player.z).t : rw.t;
      const dT = (pProj - rw.t + 1) % 1;
      const passedFar = player && dT > 0.045 && dT < 0.5 && pDist > 72;
      if (rw.life <= 0 || passedFar) {
        this.scene.remove(rw.excavatorRig.root);
        disposeObjectTree(rw.excavatorRig.root);
        this.scene.remove(rw.signRig.root);
        disposeObjectTree(rw.signRig.root);
        for (const prop of rw.props) {
          this.scene.remove(prop.mesh);
          disposeObjectTree(prop.mesh);
        }
        this.roadworks.splice(i, 1);
      }
    }
  }

  private positionTetherBeam(
    idx: number,
    ax: number,
    ay: number,
    az: number,
    bx: number,
    by: number,
    bz: number,
    opacity: number,
    thickness: number,
    colorHex: number,
  ): void {
    const beam = this.tetherBeams[idx];
    const mat = this.tetherBeamMats[idx];
    if (!beam || !mat) return;
    _beamStart.set(ax, ay + 1.05, az);
    _beamEnd.set(bx, by + 1.05, bz);
    _beamDir.subVectors(_beamEnd, _beamStart);
    const len = _beamDir.length();
    if (len < 0.4 || opacity <= 0.01) {
      beam.visible = false;
      return;
    }
    beam.visible = true;
    beam.position.copy(_beamStart).addScaledVector(_beamDir, 0.5);
    _beamDir.multiplyScalar(1 / len);
    beam.quaternion.setFromUnitVectors(_beamUp, _beamDir);
    beam.scale.set(thickness, len, thickness);
    mat.color.setHex(colorHex);
    mat.opacity = opacity;
  }

  private updateIonMines(dt: number, elapsed: number, player: TrafficRacerProxy | null): void {
    for (let i = 0; i < this.ionMines.length; i++) {
      const m = this.ionMines[i];
      if (!m.active) continue;
      m.life -= dt;
      if (m.life <= 0) {
        m.active = false;
        m.group.visible = false;
        continue;
      }
      const pulse = 0.88 + Math.sin(elapsed * 14 + i * 2.1) * 0.22;
      m.ring.scale.set(pulse, pulse, 1);
      m.group.children[0].rotation.y += dt * 3.8;
      if (player && player.respawnTimer <= 0 && !player.airborne) {
        const dx = player.x - m.x;
        const dz = player.z - m.z;
        if (dx * dx + dz * dz < 6.76 && Math.abs(player.y - m.y) < 2.6) {
          m.active = false;
          m.group.visible = false;
          this.cb.spawnSparks(m.x, m.y + 0.65, m.z, -player.vx * 0.25, -player.vz * 0.25, 16, 1.15);
          if (player.shieldTimer <= 0) {
            this.cb.nudgeRacer('player', 0.72, 0.72, 0, 0, 0);
            this.cb.damageRacer('player', 8, 'police_ion_mine', 0, 0, false);
            this.squad.overheatPct = Math.min(100, this.squad.overheatPct + 22);
            this.squad.rearTireWearPct = Math.min(100, this.squad.rearTireWearPct + 14);
            this.cb.triggerCameraShake(0.42);
            this.cb.playMetalCrash(false);
          }
        }
      }
    }
  }

  private updatePursuitCops(
    dt: number,
    elapsed: number,
    racers: TrafficRacerProxy[],
    player: TrafficRacerProxy | null,
    cameraPos: THREE.Vector3,
    cutsceneFlareDamp = 0,
    victoryLightDamp = 0,
  ): void {
    this.updateIonMines(dt, elapsed, player);

    if (this.cops.length === 0) {
      if (this.squad.overheatPct > 0 || this.squad.rearTireWearPct > 0) {
        this.squad.overheatPct = Math.max(0, this.squad.overheatPct - 18 * dt);
        this.squad.rearTireWearPct = Math.max(0, this.squad.rearTireWearPct - 12 * dt);
        this.cb.applyBoxInEffects?.(1.0, this.squad.overheatPct, this.squad.rearTireWearPct, 0);
      }
      return;
    }

    if (this.pursuitVoiceRepeatCooldown > 0) {
      this.pursuitVoiceRepeatCooldown = Math.max(0, this.pursuitVoiceRepeatCooldown - dt);
    }
    if (this.pursuitVoiceTimer > 0) {
      this.pursuitVoiceTimer -= dt;
      if (this.pursuitVoiceTimer <= 0) {
        let nearDist = Infinity;
        if (player) {
          for (let ci = 0; ci < this.cops.length; ci++) {
            const c = this.cops[ci];
            const d = Math.hypot(c.x - player.x, c.z - player.z);
            if (d < nearDist) nearDist = d;
          }
        }
        if (player && player.respawnTimer <= 0 && nearDist < 78) {
          this.cb.playPoliceCarVoice?.();
          this.pursuitVoiceRepeatCooldown = 16.0;
        } else if (player && nearDist >= 78 && nearDist < 175) {
          // TODO [PENDING_AUDIO]: Triggers early police radio pre-warning ~5-10s before units close within 78m
          if (!this.pursuitPreWarnFired) {
            this.pursuitPreWarnFired = true;
            this.cb.playPolicePreWarning?.();
          }
          this.pursuitVoiceTimer = 0.25;
        }
      }
    }

    const lowVis = this.cb.isLowVis ? this.cb.isLowVis() : false;
    const planetGrip = this.cb.getPlanetGripFactor ? this.cb.getPlanetGripFactor() : 1.0;
    const playerBraking = this.cb.isPlayerBraking ? this.cb.isPlayerBraking() : false;
    const playerSpeed = player ? Math.hypot(player.vx, player.vz) : 0;
    const playerProj = player ? this.cb.track.projectDrivingSurface(player.x, player.z) : null;
    const roadHalfW = playerProj ? playerProj.sample.halfWidth : 10;

    // ─── BLACKBOARD AI SQUAD COORDINATOR ───
    if (this.squad.overshootCool > 0) this.squad.overshootCool = Math.max(0, this.squad.overshootCool - dt);
    if (this.squad.arrestGraceTimer > 0) this.squad.arrestGraceTimer = Math.max(0, this.squad.arrestGraceTimer - dt);
    if (this.squad.blackoutTimer > 0) this.squad.blackoutTimer = Math.max(0, this.squad.blackoutTimer - dt);

    let anchorCop: ActivePursuitCop | null = null;
    let leftCop: ActivePursuitCop | null = null;
    let rightCop: ActivePursuitCop | null = null;
    let nearestCopDist = Infinity;
    for (let i = 0; i < this.cops.length; i++) {
      const c = this.cops[i];
      if (c.role === 'anchor') anchorCop = c;
      else if (c.role === 'flank_left') leftCop = c;
      else if (c.role === 'flank_right') rightCop = c;
      if (player) {
        const d = Math.hypot(c.x - player.x, c.z - player.z);
        if (d < nearestCopDist) nearestCopDist = d;
      }
    }
    const fullTriangle = Boolean(anchorCop && leftCop && rightCop);

    // Thrilling Escape / Cooldown Loop: hold >95m gap for 4.0s to cleanly break pursuit for +$450!
    if (player && player.respawnTimer <= 0 && nearestCopDist > 95) {
      this.squad.evadeTimer += dt;
      if (this.squad.evadeTimer >= 4.0) {
        this.cb.onCounterReward?.(450, 55, 25);
        this.cb.onPoliceEscape?.();
        for (let i = this.cops.length - 1; i >= 0; i--) {
          this.removeCop(i);
        }
        return;
      }
    } else {
      this.squad.evadeTimer = Math.max(0, this.squad.evadeTimer - dt * 1.4);
    }

    if (!player || player.respawnTimer > 0) {
      this.resetSquadState(false);
    } else if (this.squad.state === 'regroup') {
      this.squad.regroupTimer -= dt;
      if (this.squad.regroupTimer <= 0) {
        this.squad.state = fullTriangle && roadHalfW >= 6.8 && this.squad.arrestGraceTimer <= 0 ? 'forming' : 'pursuit';
      }
    } else if (!fullTriangle) {
      if (this.squad.boxPhase > 0) {
        this.enterRegroup('wreck', player);
      } else {
        this.squad.state = 'pursuit';
      }
    } else if (roadHalfW < 6.4 && (this.squad.state === 'forming' || this.squad.state === 'clamp')) {
      this.enterRegroup('narrow', player);
    } else if (this.squad.state === 'pursuit') {
      if (roadHalfW >= 6.8 && this.squad.arrestGraceTimer <= 0) {
        let closeCount = 0;
        for (let i = 0; i < this.cops.length; i++) {
          if (Math.hypot(this.cops[i].x - player.x, this.cops[i].z - player.z) < 42) closeCount++;
        }
        if (closeCount >= 2) {
          this.squad.state = 'forming';
          this.squad.anchorLatBias = Math.sin(elapsed * 0.45) * 0.8;
        }
      }
    } else if (this.squad.state === 'forming') {
      let inSlotCount = 0;
      for (let i = 0; i < this.cops.length; i++) {
        if (this.cops[i].inSlot) inSlotCount++;
      }
      if (inSlotCount >= 3 && playerSpeed > 18 && this.squad.arrestGraceTimer <= 0) {
        this.squad.state = 'clamp';
        this.squad.boxPhase = 1;
        this.squad.boxTimer = 0;
        this.squad.arrestPct = 0;
        this.squad.warnedLock = false;
      }
    }

    // Counter-play 1: Hard brake / handbrake drift juke during Phase 1 or Phase 2
    if (
      player &&
      this.squad.state === 'clamp' &&
      (this.squad.boxPhase === 1 || this.squad.boxPhase === 2) &&
      playerBraking &&
      this.squad.overshootCool <= 0
    ) {
      this.squad.overshootCool = 2.6;
      const pFwdX = Math.sin(player.heading);
      const pFwdZ = Math.cos(player.heading);
      for (let i = 0; i < this.cops.length; i++) {
        const c = this.cops[i];
        c.vx += pFwdX * 16;
        c.vz += pFwdZ * 16;
      }
      if (leftCop && rightCop) {
        leftCop.vx += -pFwdZ * 6.5;
        leftCop.vz += pFwdX * 6.5;
        rightCop.vx += pFwdZ * 6.5;
        rightCop.vz += -pFwdX * 6.5;
      }
      this.enterRegroup('juke', player);
    }

    // Step Cyber Box-In Timeline (0-1.5s / 1.5-3.0s / 3.0-6.0s -> 2.6s true EMP Blackout)
    let speedCapMult = 1.0;
    let empKnockoutDur = 0;
    if (player && this.squad.state === 'clamp' && fullTriangle) {
      this.squad.boxTimer += dt;
      if (this.squad.boxTimer < 1.5) {
        this.squad.boxPhase = 1;
        if (!this.squad.warnedLock) {
          this.squad.warnedLock = true;
          const uk = (this.cb.getLanguage?.() ?? 'uk') === 'uk';
          this.cb.onSquadCallout?.(
            uk ? 'УВАГА: ТАКТИЧНЕ ОТОЧЕННЯ!' : 'WARNING: TACTICAL BOX-IN!',
            uk ? 'Форсаж [Shift], гальмо чи EMP [F] щоб вирватись!' : 'Nitro [Shift], brake juke or EMP [F] to break!',
            'red',
          );
        }
      } else if (this.squad.boxTimer < 3.0) {
        this.squad.boxPhase = 2;
        this.squad.overheatPct = Math.min(100, this.squad.overheatPct + 11 * dt);
        this.squad.rearTireWearPct = Math.min(100, this.squad.rearTireWearPct + 12 * dt);
      } else if (this.squad.boxTimer < 6.0) {
        this.squad.boxPhase = 3;
        const drainSec = this.squad.boxTimer - 3.0;
        speedCapMult = Math.max(0.35, 1.0 - drainSec * 0.15);
        this.squad.arrestPct = Math.min(100, (drainSec / 3.0) * 100);
        this.squad.overheatPct = Math.min(100, this.squad.overheatPct + 20 * dt);
        this.squad.rearTireWearPct = Math.min(100, this.squad.rearTireWearPct + 16 * dt);
      } else {
        // 6.0s -> REAL EMP BLACKOUT (2.6s electronics cut + 6.0s post-arrest grace immunity!)
        empKnockoutDur = 2.6;
        this.squad.blackoutTimer = 2.6;
        this.squad.arrestGraceTimer = 6.0;
        this.squad.arrestPct = 100;
        this.cb.spawnSparks(player.x, player.y + 1.0, player.z, 0, 0, 32, 1.45);
        this.cb.triggerCameraShake(0.95);
        this.cb.playMetalCrash(true);
        const uk = (this.cb.getLanguage?.() ?? 'uk') === 'uk';
        this.cb.onSquadCallout?.(
          uk ? 'EMP НОКАУТ! ЕЛЕКТРОНІКУ ВИМКНЕНО' : 'EMP KNOCKOUT! SYSTEMS OFFLINE',
          uk ? 'Повне знерухомлення на 2.6 сек · потім імунітет 6с' : '2.6s full blackout · then 6s recovery grace',
          'red',
        );
        this.enterRegroup('arrest', player);
      }

      if (this.squad.state === 'clamp' && anchorCop && leftCop && rightCop) {
        const dA = Math.hypot(anchorCop.x - player.x, anchorCop.z - player.z);
        const dL = Math.hypot(leftCop.x - player.x, leftCop.z - player.z);
        const dR = Math.hypot(rightCop.x - player.x, rightCop.z - player.z);
        if (dA > 32 || dL > 22 || dR > 22) {
          this.squad.state = 'forming';
          this.squad.boxPhase = 0;
          this.squad.boxTimer = 0;
          this.squad.arrestPct = 0;
        }
      }
    } else {
      this.squad.boxPhase = 0;
      this.squad.arrestPct = Math.max(0, this.squad.arrestPct - 35 * dt);
      this.squad.overheatPct = Math.max(0, this.squad.overheatPct - 14 * dt);
      this.squad.rearTireWearPct = Math.max(0, this.squad.rearTireWearPct - 9 * dt);
    }

    // Play sharp escalating lock-on audio tick on phase transitions
    if (this.squad.boxPhase > this.squad.lastPlayedPhase && this.squad.boxPhase >= 1) {
      this.cb.playPhaseLockSound?.(this.squad.boxPhase as 1 | 2 | 3);
    }
    this.squad.lastPlayedPhase = this.squad.boxPhase;

    this.squad.lastSpeedCapMult = speedCapMult;
    this.cb.applyBoxInEffects?.(
      speedCapMult,
      this.squad.overheatPct,
      this.squad.rearTireWearPct,
      empKnockoutDur,
    );

    const freezeLifeInClamp =
      (this.squad.state === 'clamp' || this.squad.state === 'forming') && nearestCopDist < 34;

    // ─── UPDATE EACH INTERCEPTOR WITH SPECIALIZED ROLE LOGIC ───
    for (let i = this.cops.length - 1; i >= 0; i--) {
      const cop = this.cops[i];
      if (!freezeLifeInClamp) {
        cop.life -= dt;
      }
      if (cop.spinTimer > 0) cop.spinTimer = Math.max(0, cop.spinTimer - dt);
      if (cop.empSlowTimer > 0) cop.empSlowTimer = Math.max(0, cop.empSlowTimer - dt);
      if (cop.slamCooldown > 0) cop.slamCooldown = Math.max(0, cop.slamCooldown - dt);
      if (cop.rammedByPlayerTimer > 0) cop.rammedByPlayerTimer = Math.max(0, cop.rammedByPlayerTimer - dt);
      if (cop.wallCrushCooldown > 0) cop.wallCrushCooldown = Math.max(0, cop.wallCrushCooldown - dt);
      if (cop.scrapeSparkCooldown > 0) cop.scrapeSparkCooldown = Math.max(0, cop.scrapeSparkCooldown - dt);
      if (cop.ionMineCooldown > 0) cop.ionMineCooldown = Math.max(0, cop.ionMineCooldown - dt);

      if (cop.lastLowVis !== lowVis) {
        cop.lastLowVis = lowVis;
        cop.rig.setHeadlightMode?.(lowVis);
      }

      cop.sirenTimer -= dt;
      if (cop.sirenTimer <= 0 && player && Math.hypot(cop.x - player.x, cop.z - player.z) < 42) {
        cop.sirenTimer = 5.5 + Math.random() * 2.5;
        this.cb.playPoliceSiren();
        if (this.pursuitVoiceRepeatCooldown <= 0 && this.pursuitVoiceTimer <= 0) {
          this.pursuitVoiceTimer = 0.85;
        }
      }

      const { redVal, blueVal } = updatePoliceStrobe(cop.rig.strobeRig, elapsed, 1.0);
      cop.rig.redMat.color.setRGB(0.16 + redVal * 0.84, 0.01 + redVal * 0.06, 0.02 + redVal * 0.12);
      cop.rig.blueMat.color.setRGB(0.01 + blueVal * 0.02, 0.04 + blueVal * 0.30, 0.18 + blueVal * 0.82);
      cop.rig.hpBarGroup.lookAt(cameraPos);

      if (!player || cop.life <= 0) {
        this.removeCop(i);
        continue;
      }

      const distToPlayer = Math.hypot(player.x - cop.x, player.z - cop.z);
      if (distToPlayer > 175 && cop.life < 28.0) {
        this.removeCop(i);
        continue;
      }

      const pFwdX = Math.sin(player.heading);
      const pFwdZ = Math.cos(player.heading);
      const pRightX = -pFwdZ;
      const pRightZ = pFwdX;

      // Specialized Trident anchor targets
      let desiredLatOffset = 0;
      let desiredFwdOffset = -12;
      let extraBonus = 0;

      // On slippery planets (planetGrip < 1), flankers drift wider leaving natural escape gaps!
      const slipDriftAmp = planetGrip < 0.95 ? (1.0 - planetGrip) * 5.8 : 0;
      const slipWobble = slipDriftAmp > 0 ? Math.sin(elapsed * 2.8 + i * 2.1) * slipDriftAmp : 0;

      if (this.squad.state === 'pursuit' || this.squad.state === 'regroup') {
        cop.pitPhaseTimer -= dt;
        if (cop.pitPhaseTimer <= 0) {
          cop.pitLunging = !cop.pitLunging;
          cop.pitPhaseTimer = cop.pitLunging ? 1.0 : 1.8 + Math.random() * 1.1;
        }
        if (cop.role === 'anchor') {
          desiredFwdOffset = this.squad.state === 'regroup' ? 14 : 18;
          desiredLatOffset = Math.sin(elapsed * 0.8) * 1.5;
          extraBonus = 8;
        } else {
          const sign = cop.role === 'flank_left' ? -1 : 1;
          desiredLatOffset = (cop.pitLunging && this.squad.state === 'pursuit' ? sign * 1.2 : sign * 3.8) + slipWobble;
          desiredFwdOffset = cop.role === 'flank_left' ? -4.5 : -2.5;
        }
      } else {
        // Forming or active Cyber Box-In clamp
        if (cop.role === 'anchor') {
          // Ahead center 15–22m, pulls closer during Phase 3 magnetic retro-braking
          desiredFwdOffset = this.squad.boxPhase === 3 ? 11.5 : 17.5;
          desiredLatOffset = THREE.MathUtils.clamp(this.squad.anchorLatBias, -1.6, 1.6);
          // Heavy anchor drops ion slow mines directly in front of player radiator/bumper
          if (
            cop.ionMineCooldown <= 0 &&
            this.squad.boxPhase >= 1 &&
            distToPlayer > 7 &&
            distToPlayer < 26
          ) {
            cop.ionMineCooldown = this.squad.boxPhase === 3 ? 3.2 : 4.6;
            this.spawnIonMine(cop.x - pFwdX * 3.1, cop.y, cop.z - pFwdZ * 3.1);
          }
        } else if (cop.role === 'flank_left') {
          // Left blind spot (-3.1m lat, -1.4m fwd)
          const clampTight = this.squad.boxPhase === 3 ? -2.7 : -3.1;
          desiredLatOffset = clampTight - Math.abs(slipWobble) * 0.65;
          desiredFwdOffset = -1.4;
        } else {
          // Right beside cockpit (+3.0m lat, +0.6m fwd)
          const clampTight = this.squad.boxPhase === 3 ? 2.65 : 3.0;
          desiredLatOffset = clampTight + Math.abs(slipWobble) * 0.72;
          desiredFwdOffset = 0.6;
        }
      }

      let targetX = player.x + pRightX * desiredLatOffset + pFwdX * desiredFwdOffset;
      let targetZ = player.z + pRightZ * desiredLatOffset + pFwdZ * desiredFwdOffset;

      // Subtle obstacle avoidance so interceptors try to steer around trucks & roadworks (with high-speed error window for baiting!)
      for (let ti = 0; ti < this.trucks.length; ti++) {
        const tr = this.trucks[ti];
        const dTr = Math.hypot(tr.x - cop.x, tr.z - cop.z);
        if (dTr < 28) {
          const safeLat = tr.laneHint === 'left' ? -tr.halfWidth * 0.56 : tr.halfWidth * 0.56;
          targetX = THREE.MathUtils.lerp(targetX, tr.sampleX + tr.sampleNx * safeLat, 0.52);
          targetZ = THREE.MathUtils.lerp(targetZ, tr.sampleZ + tr.sampleNz * safeLat, 0.52);
        }
      }
      for (let ri = 0; ri < this.roadworks.length; ri++) {
        const rw = this.roadworks[ri];
        const dRw = Math.hypot(rw.exX - cop.x, rw.exZ - cop.z);
        if (dRw < 26) {
          const safeLat = rw.laneHint === 'left' ? -rw.halfWidth * 0.56 : rw.halfWidth * 0.56;
          targetX = THREE.MathUtils.lerp(targetX, rw.centerX + (rw.exX - rw.centerX) * -0.5 + safeLat * 0.1, 0.42);
          targetZ = THREE.MathUtils.lerp(targetZ, rw.centerZ + (rw.exZ - rw.centerZ) * -0.5, 0.42);
        }
      }

      const dxTarget = targetX - cop.x;
      const dzTarget = targetZ - cop.z;
      const slotDist = Math.hypot(dxTarget, dzTarget);
      cop.inSlot = slotDist < (cop.role === 'anchor' ? 7.5 : 4.8);
      cop.tetherActive = this.squad.state === 'clamp' && this.squad.boxPhase >= 2;

      const targetYaw = Math.atan2(dxTarget, dzTarget);
      let yawDiff = targetYaw - cop.heading;
      while (yawDiff > Math.PI) yawDiff -= Math.PI * 2;
      while (yawDiff < -Math.PI) yawDiff += Math.PI * 2;

      if (cop.spinTimer > 0) {
        cop.heading += 8.2 * dt;
      } else {
        const turnGain = cop.role === 'anchor' ? 4.2 : 4.8 * Math.max(0.68, planetGrip);
        cop.heading += THREE.MathUtils.clamp(yawDiff, -1, 1) * turnGain * dt;
      }

      const fwdGap = (targetX - cop.x) * pFwdX + (targetZ - cop.z) * pFwdZ;
      const catchUpBonus =
        slotDist > 26 ? 24 : slotDist > 12 ? 14 : fwdGap > 3.5 ? 9.5 + extraBonus : fwdGap < -3.5 ? -5.0 : 1.5;
      const empFactor = cop.empSlowTimer > 0 ? 0.48 : cop.spinTimer > 0 ? 0.62 : 1.0;
      let targetSpeed = Math.min(92, Math.max(36, playerSpeed + catchUpBonus)) * empFactor;

      // Honest cornering physics: sharp turns ahead slow cops down instead of magically sticking on rails
      const aheadProj = this.cb.track.projectDrivingSurface(cop.x, cop.z);
      const aheadSample = this.cb.track.getSampleAtT((aheadProj.t + 0.014) % 1);
      const turnDot = THREE.MathUtils.clamp(
        aheadProj.sample.tx * aheadSample.tx + aheadProj.sample.tz * aheadSample.tz,
        -1,
        1,
      );
      if (turnDot < 0.96) {
        const cornerScale = Math.max(0.72, 1.0 - (0.96 - turnDot) * 2.4);
        targetSpeed *= cornerScale;
      }

      if (cop.role === 'anchor' && this.squad.boxPhase === 3 && slotDist < 10) {
        targetSpeed *= 0.72;
      }

      const fx = Math.sin(cop.heading);
      const fz = Math.cos(cop.heading);
      const blendRate = (cop.role === 'anchor' ? 5.0 : 5.6) * Math.max(0.55, planetGrip);
      const blend = 1 - Math.exp(-blendRate * dt);
      cop.vx = THREE.MathUtils.lerp(cop.vx, fx * targetSpeed, blend);
      cop.vz = THREE.MathUtils.lerp(cop.vz, fz * targetSpeed, blend);

      cop.x += cop.vx * dt;
      cop.z += cop.vz * dt;

      // Environmental Bait Takedowns: baited interceptors actually crash into trucks & excavators!
      let baitWrecked = false;
      for (let ti = 0; ti < this.trucks.length; ti++) {
        const tr = this.trucks[ti];
        if (Math.hypot(cop.x - tr.x, cop.z - tr.z) < 6.4 && Math.abs(cop.y - tr.y) < 3.6) {
          this.cb.spawnSparks(cop.x, cop.y + 0.9, cop.z, -cop.vx * 0.4, -cop.vz * 0.4, 24, 1.4);
          this.cb.playMetalCrash(true);
          if (this.applyDamageToCopIndex(i, 62, 'player', -cop.vx * 0.45, -cop.vz * 0.45, true)) {
            this.cb.onCounterReward?.(100, 20, 35);
            this.cb.onBaitTakedown?.();
            baitWrecked = true;
            break;
          }
          cop.vx *= -0.25;
          cop.vz *= -0.25;
          cop.spinTimer = 0.85;
        }
      }
      if (baitWrecked) continue;

      for (let ri = 0; ri < this.roadworks.length; ri++) {
        const rw = this.roadworks[ri];
        if (Math.hypot(cop.x - rw.exX, cop.z - rw.exZ) < 3.4 && Math.abs(cop.y - rw.exY) < 3.4) {
          this.cb.spawnSparks(cop.x, cop.y + 0.9, cop.z, -cop.vx * 0.4, -cop.vz * 0.4, 22, 1.35);
          this.cb.playMetalCrash(true);
          if (this.applyDamageToCopIndex(i, 58, 'player', -cop.vx * 0.45, -cop.vz * 0.45, true)) {
            this.cb.onCounterReward?.(100, 20, 35);
            this.cb.onBaitTakedown?.();
            baitWrecked = true;
            break;
          }
          cop.vx *= -0.25;
          cop.vz *= -0.25;
          cop.spinTimer = 0.85;
        }
      }
      if (baitWrecked) continue;

      const nextProj = this.cb.track.projectDrivingSurface(cop.x, cop.z);
      const wallDotFwd = Math.abs(fx * nextProj.sample.nx + fz * nextProj.sample.nz);
      const wallDotSide = Math.abs(fz * nextProj.sample.nx - fx * nextProj.sample.nz);
      const copObbHalfExtent = wallDotFwd * 2.72 + wallDotSide * 1.35;
      const copWallClearance = Math.max(1.4, copObbHalfExtent + 0.16 - 1.25);
      const wallLimit = Math.max(2.5, nextProj.sample.halfWidth - copWallClearance);
      let hitWall = false;
      if (Math.abs(nextProj.lateral) > wallLimit) {
        hitWall = true;
        const wallSign = Math.sign(nextProj.lateral);
        const clampedLat = wallSign * wallLimit;
        cop.x = nextProj.sample.x + nextProj.sample.nx * clampedLat;
        cop.z = nextProj.sample.z + nextProj.sample.nz * clampedLat;
        cop.vx *= 0.72;
        cop.vz *= 0.72;

        if (cop.scrapeSparkCooldown <= 0 && Math.hypot(cop.vx, cop.vz) > 10) {
          cop.scrapeSparkCooldown = 0.07;
          const contactOff = Math.max(1.05, copObbHalfExtent - 0.06);
          const sparkX = cop.x + nextProj.sample.nx * wallSign * contactOff;
          const sparkZ = cop.z + nextProj.sample.nz * wallSign * contactOff;
          this.cb.emitGuardrailSparks?.(
            sparkX,
            cop.y + 0.72,
            sparkZ,
            -nextProj.sample.nx * wallSign,
            -nextProj.sample.nz * wallSign,
            6,
            0.95,
          );
        }

        if (cop.rammedByPlayerTimer > 0 && cop.wallCrushCooldown <= 0) {
          cop.wallCrushCooldown = 0.6;
          this.cb.spawnSparks(cop.x, cop.y + 0.9, cop.z, -nextProj.sample.nx * clampedLat * 0.8, 0, 22, 1.35);
          this.cb.playMetalCrash(true);
          const wallDmg = cop.role === 'flank_right' ? 48 : 36;
          const died = this.applyDamageToCopIndex(i, wallDmg, 'player', 0, 0, true);
          if (died) continue;
        }
      }

      const roadY =
        nextProj.sample.y +
        Math.sin(nextProj.sample.bankAngle) *
          THREE.MathUtils.clamp(nextProj.lateral, -nextProj.sample.halfWidth, nextProj.sample.halfWidth);

      if (cop.airborne) {
        cop.vy -= 30 * dt;
        cop.y += cop.vy * dt;
        if (cop.y <= roadY) {
          cop.y = roadY;
          cop.vy = 0;
          cop.airborne = false;
        }
      } else {
        cop.y = roadY;
      }

      cop.pitch = cop.airborne
        ? THREE.MathUtils.clamp(-cop.vy * 0.032, -0.4, 0.35)
        : THREE.MathUtils.damp(cop.pitch, -Math.asin(THREE.MathUtils.clamp(nextProj.sample.ty, -0.55, 0.55)), 9, dt);
      cop.bankRoll = THREE.MathUtils.damp(cop.bankRoll, nextProj.sample.bankAngle, 9, dt);
      const copSpeed = Math.hypot(cop.vx, cop.vz);
      cop.wheelSpin += copSpeed * dt * 1.8;

      cop.rig.root.position.set(cop.x, cop.y, cop.z);
      cop.rig.root.rotation.y = cop.heading;
      cop.rig.bodyGroup.rotation.x = cop.pitch;
      cop.rig.bodyGroup.rotation.z = -cop.bankRoll;
      if (cop.rig.strobeLight && this.cb.releasePoliceLight) {
        cop.rig.strobeLight.position.set(cop.x, cop.y + 2.38, cop.z);
      }
      for (const w of cop.rig.wheels) {
        w.rotation.x = cop.wheelSpin;
      }
      cop.rig.setWheelSpinBlur?.(Math.min(1, copSpeed / 34));
      cop.rig.updateHeadlightFlares?.(cameraPos, cutsceneFlareDamp, victoryLightDamp);
      const copIsBraking =
        hitWall ||
        cop.empSlowTimer > 0 ||
        cop.spinTimer > 0 ||
        (cop.role === 'anchor' && this.squad.boxPhase === 3) ||
        copSpeed > targetSpeed + 4.5;
      cop.rig.updateBrakeLights?.(copIsBraking, dt);

      // Mass-weighted 2D OBB SAT separation: Cop vs Player / Rival
      const contact = this._obbContact;
      for (const r of racers) {
        if (r.respawnTimer > 0) continue;
        if (Math.abs(r.y - cop.y) > 2.6) continue;
        const rDims = this.cb.getRacerObb ? this.cb.getRacerObb(r.id) : getVehicleObbHalfExtents(undefined);
        if (
          !testObbOverlap2D(
            cop.x,
            cop.z,
            cop.heading,
            this._copObb.halfLen,
            this._copObb.halfW,
            r.x,
            r.z,
            r.heading,
            rDims.halfLen,
            rDims.halfW,
            contact,
          )
        ) {
          continue;
        }

        const nx = contact.nx;
        const nz = contact.nz;
        const sep = contact.overlap + 0.04;
        const racerMass = this.cb.getRacerMass ? this.cb.getRacerMass(r.id) : 1.4;
        const invSum = 1 / (cop.mass + racerMass);
        const copShare = racerMass * invSum;
        const racerShare = cop.mass * invSum;

        cop.x -= nx * sep * copShare;
        cop.z -= nz * sep * copShare;

        const relVx = r.vx - cop.vx;
        const relVz = r.vz - cop.vz;
        const sepVel = relVx * nx + relVz * nz;
        const closing = sepVel < 0 ? -sepVel : 0;

        let pushVx = 0;
        let pushVz = 0;
        if (sepVel < 0) {
          const impulse = Math.max(4.5, closing * 1.15);
          pushVx = nx * impulse * racerShare * 1.1;
          pushVz = nz * impulse * racerShare * 1.1;
          cop.vx -= nx * impulse * copShare * 1.25;
          cop.vz -= nz * impulse * copShare * 1.25;
        }

        this.cb.nudgeRacer(r.id, 1.0, 1.0, pushVx, pushVz, 0, {
          x: r.x + nx * sep * racerShare,
          z: r.z + nz * sep * racerShare,
        });

        cop.rig.root.position.set(cop.x, cop.y, cop.z);
        if (cop.rig.strobeLight && this.cb.releasePoliceLight) {
          cop.rig.strobeLight.position.set(cop.x, cop.y + 2.38, cop.z);
        }

        if (cop.slamCooldown <= 0) {
          cop.slamCooldown = 0.42;
          const contactY = (r.y + cop.y) * 0.5 + 0.78;
          this.cb.emitGuardrailSparks?.(
            contact.contactX,
            contactY,
            contact.contactZ,
            nx,
            nz,
            12,
            1.15,
          );

          if (r.isPlayer) {
            const playerIntoCop = relVx * -nx + relVz * -nz;
            if (r.isBoostingNow || playerIntoCop > 7.5) {
              cop.rammedByPlayerTimer = 1.9;
              const pushMult = 1.55 / cop.mass;
              cop.vx -= nx * (r.isBoostingNow ? 26 : 16) * pushMult;
              cop.vz -= nz * (r.isBoostingNow ? 26 : 16) * pushMult;
              this.cb.playMetalCrash(true);
              if (this.cb.triggerDirectionalShake) {
                this.cb.triggerDirectionalShake(nx, nz, 0.72);
              } else {
                this.cb.triggerCameraShake(0.68);
              }
              const copDmg = r.isBoostingNow ? 36 : 22;
              const died = this.applyDamageToCopIndex(i, copDmg, 'player', -nx * 18 * pushMult, -nz * 18 * pushMult, false);
              if (r.shieldTimer <= 0) {
                this.cb.damageRacer('player', cop.role === 'anchor' ? 7 : 4, cop.id, nx * 4, nz * 4, false);
              }
              if (died) break;
            } else {
              this.cb.playMetalCrash(closing > 14);
              const shakeAmt = Math.min(0.68, 0.34 + closing * 0.015);
              if (this.cb.triggerDirectionalShake) {
                this.cb.triggerDirectionalShake(nx, nz, shakeAmt);
              } else {
                this.cb.triggerCameraShake(shakeAmt);
              }
              const rFwdX = Math.sin(r.heading);
              const rFwdZ = Math.cos(r.heading);
              const sideDot = Math.abs(nx * rFwdZ - nz * rFwdX);
              const spinKick = cop.pitLunging && sideDot > 0.55 ? (cop.role === 'flank_left' ? 0.28 : -0.28) : 0;
              const slamBoost = cop.role === 'anchor' ? 7.5 : cop.pitLunging ? 8.2 : 5.2;
              this.cb.nudgeRacer('player', 1.0, 1.0, nx * slamBoost * racerShare, nz * slamBoost * racerShare, spinKick);
              if (r.shieldTimer <= 0) {
                this.cb.damageRacer('player', cop.role === 'anchor' ? 11 : 8, cop.id, nx * 6, nz * 6, false);
              }
            }
          } else {
            cop.vx -= nx * 10;
            cop.vz -= nz * 10;
            const impactSpeed = Math.hypot(relVx, relVz);
            if (impactSpeed > 14 && this.applyDamageToCopIndex(i, 12, r.id, -nx * 10, -nz * 10, false)) {
              break;
            }
          }
        }
      }
    }

    // Mass-weighted OBB separation between chasing police interceptors
    const contact = this._obbContact;
    for (let i = 0; i < this.cops.length; i++) {
      const a = this.cops[i];
      for (let j = i + 1; j < this.cops.length; j++) {
        const b = this.cops[j];
        if (Math.abs(a.y - b.y) > 2.6) continue;
        if (
          testObbOverlap2D(
            a.x,
            a.z,
            a.heading,
            this._copObb.halfLen,
            this._copObb.halfW,
            b.x,
            b.z,
            b.heading,
            this._copObb.halfLen,
            this._copObb.halfW,
            contact,
          )
        ) {
          const invSum = 1 / (a.mass + b.mass);
          const aShare = b.mass * invSum;
          const bShare = a.mass * invSum;
          const sep = contact.overlap + 0.04;
          a.x -= contact.nx * sep * aShare;
          a.z -= contact.nz * sep * aShare;
          b.x += contact.nx * sep * bShare;
          b.z += contact.nz * sep * bShare;
          const relVx = b.vx - a.vx;
          const relVz = b.vz - a.vz;
          const sepVel = relVx * contact.nx + relVz * contact.nz;
          if (sepVel < 0) {
            const imp = -sepVel * 0.85;
            a.vx -= contact.nx * imp * aShare;
            a.vz -= contact.nz * imp * aShare;
            b.vx += contact.nx * imp * bShare;
            b.vz += contact.nz * imp * bShare;
          }
          a.rig.root.position.set(a.x, a.y, a.z);
          b.rig.root.position.set(b.x, b.y, b.z);
        }
      }
    }

    // Update 3D Cyber Box-In energy tether triangle (zero allocations)
    let curA: ActivePursuitCop | null = null;
    let curL: ActivePursuitCop | null = null;
    let curR: ActivePursuitCop | null = null;
    for (let i = 0; i < this.cops.length; i++) {
      const c = this.cops[i];
      if (c.role === 'anchor') curA = c;
      else if (c.role === 'flank_left') curL = c;
      else if (c.role === 'flank_right') curR = c;
    }

    if (this.squad.state === 'clamp' && this.squad.boxPhase >= 1 && curA && curL && curR) {
      const pulse = 0.72 + Math.sin(elapsed * 20) * 0.22;
      const isLock = this.squad.boxPhase === 1;
      const isDrain = this.squad.boxPhase === 3;
      const thick = isLock ? 0.45 : isDrain ? 1.55 : 1.05;
      const op = isLock ? 0.24 * pulse : isDrain ? 0.88 * pulse : 0.62 * pulse;
      this.positionTetherBeam(0, curL.x, curL.y, curL.z, curA.x, curA.y, curA.z, op, thick, isDrain ? 0xff1e4d : 0xf43f5e);
      this.positionTetherBeam(1, curR.x, curR.y, curR.z, curA.x, curA.y, curA.z, op, thick, isDrain ? 0x38bdf8 : 0x22d3ee);
      this.positionTetherBeam(2, curL.x, curL.y, curL.z, curR.x, curR.y, curR.z, op * 0.9, thick * 0.9, 0xfb7185);

      // Holographic shield barrier between right flanker & heavy anchor (Phase 2–3)
      if (this.squad.boxPhase >= 2) {
        const dxB = curA.x - curR.x;
        const dyB = curA.y - curR.y;
        const dzB = curA.z - curR.z;
        const lenB = Math.hypot(dxB, dzB);
        if (lenB > 1.2) {
          this.shieldBarrierMesh.visible = true;
          this.shieldBarrierMesh.position.set(
            (curA.x + curR.x) * 0.5,
            (curA.y + curR.y) * 0.5 + 1.0,
            (curA.z + curR.z) * 0.5,
          );
          this.shieldBarrierMesh.rotation.set(0, Math.atan2(dxB, dzB) + Math.PI * 0.5, 0);
          this.shieldBarrierMesh.scale.set(lenB, isDrain ? 1.15 : 0.95, 1);
          this.shieldBarrierTex.offset.x = (elapsed * (isDrain ? 1.8 : 0.95)) % 1;
          this.shieldBarrierMat.opacity = (isDrain ? 0.58 : 0.36) * pulse;
          void dyB;
        }
      } else {
        this.shieldBarrierMesh.visible = false;
      }

      // Ground-level pulsing EMP lock ring closing in under the player vehicle
      if (player) {
        this.groundLockRing.visible = true;
        this.groundLockRing.position.set(player.x, player.y + 0.14, player.z);
        const tighten = isDrain ? 4.8 - (this.squad.arrestPct / 100) * 1.4 : isLock ? 6.2 : 5.4;
        this.groundLockRing.scale.set(tighten, tighten, 1);
        this.groundLockMat.color.setHex(isDrain ? 0xff1e4d : isLock ? 0x38bdf8 : 0xfbbf24);
        this.groundLockMat.opacity = (isLock ? 0.32 : isDrain ? 0.72 : 0.5) * pulse;
      }
    } else {
      for (let i = 0; i < this.tetherBeams.length; i++) {
        this.tetherBeams[i].visible = false;
      }
      this.shieldBarrierMesh.visible = false;
      this.groundLockRing.visible = false;
    }
  }

  public getHudAlert(player: TrafficRacerProxy | null): TrafficAlertInfo | null {
    if (!player || player.respawnTimer > 0) return null;

    let bestAheadDist = 170;
    let aheadAlert: TrafficAlertInfo | null = null;

    for (const tr of this.trucks) {
      const d = Math.hypot(tr.x - player.x, tr.z - player.z);
      if (d < bestAheadDist) {
        bestAheadDist = d;
        aheadAlert = { kind: 'reversing_truck', dist: Math.round(d), laneHint: tr.laneHint };
      }
    }
    for (const rw of this.roadworks) {
      const d = Math.hypot(rw.centerX - player.x, rw.centerZ - player.z);
      if (d < bestAheadDist) {
        bestAheadDist = d;
        aheadAlert = { kind: 'excavator_work', dist: Math.round(d), laneHint: rw.laneHint };
      }
    }

    if (aheadAlert) return aheadAlert;

    if (this.cops.length > 0) {
      let nearest = Infinity;
      for (const cop of this.cops) {
        const d = Math.hypot(cop.x - player.x, cop.z - player.z);
        if (d < nearest) nearest = d;
      }
      return {
        kind: 'police_pursuit',
        dist: Math.round(nearest),
        activeCops: this.cops.length,
      };
    }

    return null;
  }

  public getPoliceBoxInHud(player: TrafficRacerProxy | null): {
    state: SquadState;
    boxPhase: 0 | 1 | 2 | 3;
    arrestPct: number;
    overheatPct: number;
    rearTireWearPct: number;
    evadePct: number;
    blackoutActive: boolean;
    hasAnchor: boolean;
    hasLeft: boolean;
    hasRight: boolean;
  } | null {
    if (!player || player.respawnTimer > 0 || this.cops.length === 0) return null;
    let hasAnchor = false;
    let hasLeft = false;
    let hasRight = false;
    for (let i = 0; i < this.cops.length; i++) {
      const r = this.cops[i].role;
      if (r === 'anchor') hasAnchor = true;
      else if (r === 'flank_left') hasLeft = true;
      else if (r === 'flank_right') hasRight = true;
    }
    return {
      state: this.squad.state,
      boxPhase: this.squad.boxPhase,
      arrestPct: Math.round(this.squad.arrestPct),
      overheatPct: Math.round(this.squad.overheatPct),
      rearTireWearPct: Math.round(this.squad.rearTireWearPct),
      evadePct: Math.round(THREE.MathUtils.clamp((this.squad.evadeTimer / 4.0) * 100, 0, 100)),
      blackoutActive: this.squad.blackoutTimer > 0,
      hasAnchor,
      hasLeft,
      hasRight,
    };
  }

  public getAvoidanceZones(): TrafficObstacleAvoidance[] {
    const zones: TrafficObstacleAvoidance[] = [];
    for (const tr of this.trucks) {
      zones.push({
        x: tr.sampleX + tr.sampleNx * (tr.blockSide * tr.halfWidth * 0.45),
        z: tr.sampleZ + tr.sampleNz * (tr.blockSide * tr.halfWidth * 0.45),
        radius: 7.6,
        blockSide: tr.blockSide,
        safeSideLat: tr.laneHint === 'left' ? -tr.halfWidth * 0.56 : tr.halfWidth * 0.56,
      });
    }
    for (const rw of this.roadworks) {
      zones.push({
        x: rw.exX,
        z: rw.exZ,
        radius: 8.4,
        blockSide: rw.blockSide,
        safeSideLat: rw.laneHint === 'left' ? -rw.halfWidth * 0.56 : rw.halfWidth * 0.56,
      });
    }
    return zones;
  }

  public getPursuitCops(): PursuitCopProxy[] {
    return this.cops.map((c) => ({
      id: c.id,
      x: c.x,
      y: c.y,
      z: c.z,
      vx: c.vx,
      vz: c.vz,
      hp: c.hp,
      maxHp: c.maxHp,
    }));
  }

  public hasCopNear(x: number, z: number, radius: number): boolean {
    for (let i = 0; i < this.cops.length; i++) {
      const c = this.cops[i];
      if (Math.hypot(c.x - x, c.z - z) <= radius) {
        return true;
      }
    }
    return false;
  }

  public getNearestCopDist(x: number, z: number): number {
    let bestSq = Infinity;
    for (let i = 0; i < this.cops.length; i++) {
      const c = this.cops[i];
      const dx = c.x - x;
      const dz = c.z - z;
      const dSq = dx * dx + dz * dz;
      if (dSq < bestSq) bestSq = dSq;
    }
    return bestSq < Infinity ? Math.sqrt(bestSq) : Infinity;
  }

  public forEachPursuitCopHpAnchor(
    fn: (id: string, x: number, y: number, z: number, hp: number, maxHp: number) => void,
  ): void {
    for (let i = 0; i < this.cops.length; i++) {
      const c = this.cops[i];
      const anchorY = c.y + Math.max(2.6, c.rig.hpBarGroup.position.y);
      fn(c.id, c.x, anchorY, c.z, c.hp, c.maxHp);
    }
  }

  /**
   * Zero-allocation lookup of the closest 1-2 active pursuing police interceptors
   * within maxDist units. Writes straight into caller-provided pre-allocated entries.
   */
  public getClosestPursuitCops(
    x: number,
    z: number,
    maxDist: number,
    out: Array<{ x: number; y: number; z: number; dist: number; phaseOffset: number }>,
  ): number {
    const maxSq = maxDist * maxDist;
    let firstIdx = -1;
    let firstSq = maxSq;
    let secondIdx = -1;
    let secondSq = maxSq;

    for (let i = 0; i < this.cops.length; i++) {
      const c = this.cops[i];
      const dx = c.x - x;
      const dz = c.z - z;
      const dSq = dx * dx + dz * dz;
      if (dSq > maxSq) continue;
      if (dSq < firstSq) {
        secondIdx = firstIdx;
        secondSq = firstSq;
        firstIdx = i;
        firstSq = dSq;
      } else if (dSq < secondSq && out.length >= 2) {
        secondIdx = i;
        secondSq = dSq;
      }
    }

    let count = 0;
    if (firstIdx >= 0 && out.length >= 1) {
      const c = this.cops[firstIdx];
      const slot = out[count++];
      slot.x = c.x;
      slot.y = c.y;
      slot.z = c.z;
      slot.dist = Math.sqrt(firstSq);
      slot.phaseOffset = c.rig.strobeRig?.phaseOffset ?? 0;
    }
    if (secondIdx >= 0 && out.length >= 2) {
      const c = this.cops[secondIdx];
      const slot = out[count++];
      slot.x = c.x;
      slot.y = c.y;
      slot.z = c.z;
      slot.dist = Math.sqrt(secondSq);
      slot.phaseOffset = c.rig.strobeRig?.phaseOffset ?? 0;
    }
    return count;
  }

  public damageCop(
    copId: string,
    amount: number,
    attackerId: string,
    knockX: number,
    knockZ: number,
    heavyLaunch: boolean,
  ): boolean {
    const idx = this.cops.findIndex((c) => c.id === copId);
    if (idx === -1) return false;
    return this.applyDamageToCopIndex(idx, amount, attackerId, knockX, knockZ, heavyLaunch);
  }

  public checkRayHitCop(
    sx: number,
    sy: number,
    sz: number,
    fx: number,
    fz: number,
    maxDist: number,
    ownerId: string,
  ): { dist: number; copId: string; hitPos: THREE.Vector3 } | null {
    if (ownerId.startsWith('police_cop_')) return null;
    let closest = maxDist;
    let hitCop: ActivePursuitCop | null = null;
    for (const cop of this.cops) {
      const dx = cop.x - sx;
      const dz = cop.z - sz;
      const fwd = dx * fx + dz * fz;
      if (fwd < 0 || fwd > closest) continue;
      const perp = Math.abs(dx * -fz + dz * fx);
      if (perp < 2.6 && Math.abs(cop.y + 0.9 - sy) < 3.2) {
        closest = fwd;
        hitCop = cop;
      }
    }
    if (!hitCop) return null;
    return {
      dist: closest,
      copId: hitCop.id,
      hitPos: new THREE.Vector3(sx + fx * closest, hitCop.y + 0.95, sz + fz * closest),
    };
  }

  public checkProjectileHitCop(
    px: number,
    py: number,
    pz: number,
    hitRadius: number,
    damage: number,
    vx: number,
    vz: number,
    ownerId: string,
    heavyLaunch: boolean,
  ): boolean {
    if (ownerId.startsWith('police_cop_')) return false;
    for (let i = this.cops.length - 1; i >= 0; i--) {
      const cop = this.cops[i];
      if (Math.hypot(cop.x - px, cop.z - pz) < hitRadius && Math.abs(cop.y + 0.9 - py) < 3.0) {
        this.applyDamageToCopIndex(i, damage, ownerId, vx * 0.25, vz * 0.25, heavyLaunch);
        return true;
      }
    }
    return false;
  }

  public applyAreaBlastToCops(
    cx: number,
    cy: number,
    cz: number,
    radius: number,
    maxDamage: number,
    knockForce: number,
    attackerId: string,
    heavyLaunch: boolean,
    empStun = false,
  ): number {
    let hits = 0;
    for (let i = this.cops.length - 1; i >= 0; i--) {
      const cop = this.cops[i];
      const dx = cop.x - cx;
      const dz = cop.z - cz;
      const dist = Math.hypot(dx, dz);
      if (dist <= radius && Math.abs(cop.y - cy) < 5.0) {
        hits++;
        const falloff = 1 - (dist / radius) * 0.55;
        const nx = dx / (dist || 1);
        const nz = dz / (dist || 1);
        if (empStun) {
          cop.empSlowTimer = 2.6;
          cop.spinTimer = 0.7;
          cop.vx *= 0.45;
          cop.vz *= 0.45;
        }
        this.applyDamageToCopIndex(
          i,
          Math.round(maxDamage * falloff),
          attackerId,
          nx * knockForce * falloff,
          nz * knockForce * falloff,
          heavyLaunch,
        );
      }
    }
    return hits;
  }

  public applyTrapHitToCops(
    tx: number,
    tz: number,
    radius: number,
    effect: 'explode' | 'spin' | 'knockback',
    damage: number,
    ownerId: string,
  ): boolean {
    for (let i = this.cops.length - 1; i >= 0; i--) {
      const cop = this.cops[i];
      if (Math.hypot(cop.x - tx, cop.z - tz) < radius) {
        if (effect === 'spin') {
          cop.spinTimer = 1.05;
          cop.vx *= 0.5;
          cop.vz *= 0.5;
          this.applyDamageToCopIndex(i, damage, ownerId, 0, 0, false);
        } else if (effect === 'knockback') {
          const fx = Math.sin(cop.heading);
          const fz = Math.cos(cop.heading);
          cop.vx = -fx * 34;
          cop.vz = -fz * 34;
          cop.vy = 6.8;
          cop.airborne = true;
          this.applyDamageToCopIndex(i, damage, ownerId, 0, 0, false);
        } else {
          cop.vy = 11.5;
          cop.airborne = true;
          cop.spinTimer = 0.65;
          this.applyDamageToCopIndex(i, damage, ownerId, 0, 0, true);
        }
        return true;
      }
    }
    return false;
  }

  private applyDamageToCopIndex(
    idx: number,
    amount: number,
    attackerId: string,
    knockX: number,
    knockZ: number,
    heavyLaunch: boolean,
  ): boolean {
    const cop = this.cops[idx];
    if (!cop) return false;
    cop.hp = Math.max(0, cop.hp - amount);
    cop.vx += knockX;
    cop.vz += knockZ;
    if (attackerId === 'player') {
      cop.rammedByPlayerTimer = Math.max(cop.rammedByPlayerTimer, 1.2);
    }
    if (heavyLaunch && !cop.airborne) {
      cop.vy = 9.5;
      cop.airborne = true;
    }
    cop.rig.updateHpBar(cop.hp / cop.maxHp);
    this.cb.spawnSparks(cop.x, cop.y + 0.95, cop.z, knockX * 0.4, knockZ * 0.4, 10, 1.0);

    if (cop.hp <= 0) {
      this.cb.spawnExplosion(cop.x, cop.y + 0.5, cop.z, 46, 1.6, 'car');
      this.cb.triggerCameraShake(0.86);
      this.cb.triggerSlowMo(0.35, 0.32);
      if (attackerId === 'player') {
        this.cb.addRewardCash(400, 48);
        this.cb.onCopWrecked?.();
      }
      this.removeCop(idx);
      return true;
    }
    return false;
  }

  private removeCop(index: number): void {
    const cop = this.cops[index];
    if (!cop) return;
    if (cop.rig.strobeLight && this.cb.releasePoliceLight) {
      this.cb.releasePoliceLight(cop.rig.strobeLight);
    }
    this.scene.remove(cop.rig.root);
    disposeObjectTree(cop.rig.root);
    this.cops.splice(index, 1);
    if (this.cops.length === 0) {
      this.pursuitVoiceTimer = 0;
      this.pursuitPreWarnFired = false;
      this.resetSquadState(false);
      this.hideAllMines();
      this.cb.stopPoliceSiren?.();
    } else if (this.squad.boxPhase > 0) {
      this.enterRegroup('wreck', null);
    }
  }
}
