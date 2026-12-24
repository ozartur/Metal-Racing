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
  playPoliceCarVoice?: () => void;
  stopPoliceVoice?: () => void;
  playMetalCrash: (heavy: boolean) => void;
  playConeHit: () => void;
  hasRoadblockNearT?: (t: number) => boolean;
  acquirePoliceLight?: () => THREE.PointLight | null;
  releasePoliceLight?: (light: THREE.PointLight) => void;
  isLowVis?: () => boolean;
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

interface ActivePursuitCop {
  id: string;
  rig: PursuitInterceptorRig;
  role: 'flank_left' | 'flank_right';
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
}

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

  private trucks: ActiveTruckHazard[] = [];
  private roadworks: ActiveRoadworkZone[] = [];
  private cops: ActivePursuitCop[] = [];
  private _obbContact: ObbContact2D = { overlap: 0, nx: 0, nz: 1, contactX: 0, contactZ: 0 };
  private _copObb = getVehicleObbHalfExtents('police_interceptor');

  constructor(scene: THREE.Scene, callbacks: TrafficEventsCallbacks) {
    this.scene = scene;
    this.cb = callbacks;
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
    this.pursuitVoiceTimer = 0;
    this.pursuitVoiceRepeatCooldown = 0;
    this.cb.stopPoliceSiren?.();
    this.cb.stopPoliceVoice?.();

    this.eventTimer = 9.5 + Math.random() * 3.5;
    this.lastEventType = null;
  }

  public dispose(): void {
    this.reset();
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

  // BRANCH 3: Police Pursuit Interceptors spawning behind the player
  private spawnPolicePursuit(player: TrafficRacerProxy): boolean {
    const proj = this.cb.track.projectPoint(player.x, player.z);
    const totalLen = Math.max(100, this.cb.track.totalLength);
    const roles: Array<{ role: 'flank_left' | 'flank_right'; backDist: number; latOff: number }> = [
      { role: 'flank_left', backDist: 25, latOff: -3.2 },
      { role: 'flank_right', backDist: 31, latOff: 3.2 },
    ];

    let spawned = 0;
    roles.forEach((spec, idx) => {
      const spawnT = (proj.t - spec.backDist / totalLen + 1) % 1;
      const s = this.cb.track.getSampleAtT(spawnT);
      const lat = THREE.MathUtils.clamp(spec.latOff, -s.halfWidth + 1.8, s.halfWidth - 1.8);
      const cx = s.x + s.nx * lat;
      const cz = s.z + s.nz * lat;
      const cy = s.y + Math.sin(s.bankAngle) * lat;
      const heading = Math.atan2(s.tx, s.tz);
      const startSpeed = Math.max(38, Math.hypot(player.vx, player.vz) * 1.1);

      const pooledLight = idx === 0 && this.cb.acquirePoliceLight ? this.cb.acquirePoliceLight() : undefined;
      const rig =
        pooledLight !== undefined
          ? buildPursuitInterceptorRig(Boolean(pooledLight), pooledLight, true)
          : buildPursuitInterceptorRig(idx === 0, undefined, true);
      const lowVis = this.cb.isLowVis ? this.cb.isLowVis() : false;
      rig.setHeadlightMode?.(lowVis);
      rig.root.position.set(cx, cy, cz);
      rig.root.rotation.y = heading;
      rig.updateHpBar(1);
      if (pooledLight) {
        pooledLight.position.set(cx, cy + 2.38, cz);
      }
      this.scene.add(rig.root);

      this.cops.push({
        id: `police_cop_${++this.copIdCounter}`,
        rig,
        role: spec.role,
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
        hp: 60,
        maxHp: 60,
        airborne: false,
        spinTimer: 0,
        empSlowTimer: 0,
        pitPhaseTimer: 1.5 + idx * 1.1,
        pitLunging: false,
        slamCooldown: 0,
        rammedByPlayerTimer: 0,
        wallCrushCooldown: 0,
        scrapeSparkCooldown: 0,
        lastLowVis: lowVis,
        sirenTimer: 2.4 + idx * 1.2,
        life: 28.0,
      });
      spawned++;
    });

    if (spawned > 0) {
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

        // Semi-truck scaled 1.26x (~14.8m long, ~3.38m wide -> extends ~-7.55 to +7.50)
        if (localZ > -8.6 && localZ < 8.5 && Math.abs(localX) < 2.65) {
          tr.hitCooldowns.set(r.id, 0.55);
          const speed = Math.hypot(r.vx, r.vz);
          const pushSignX = localX >= 0 ? 1 : -1;
          // Determine shortest push normal (trailer flank vs rear/front bumper)
          const penX = 2.28 - Math.abs(localX);
          const penZ = Math.min(Math.abs(localZ - -6.95), Math.abs(6.85 - localZ));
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
        if (dist < 3.05) {
          rw.hitCooldowns.set(r.id, 0.55);
          const nx = dx / (dist || 1);
          const nz = dz / (dist || 1);
          const speed = Math.hypot(r.vx, r.vz);
          const bounce = Math.max(12, speed * 0.44);
          const dmg = r.shieldTimer > 0 ? 0 : Math.min(34, Math.max(16, Math.round(speed * 0.5)));
          this.cb.nudgeRacer(r.id, 0.34, 0.34, nx * bounce, nz * bounce, 0, {
            x: rw.exX + nx * 3.2,
            z: rw.exZ + nz * 3.2,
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

  private updatePursuitCops(
    dt: number,
    elapsed: number,
    racers: TrafficRacerProxy[],
    player: TrafficRacerProxy | null,
    cameraPos: THREE.Vector3,
    cutsceneFlareDamp = 0,
    victoryLightDamp = 0,
  ): void {
    if (this.pursuitVoiceRepeatCooldown > 0) {
      this.pursuitVoiceRepeatCooldown = Math.max(0, this.pursuitVoiceRepeatCooldown - dt);
    }
    if (this.pursuitVoiceTimer > 0 && this.cops.length > 0) {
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
          // Wait briefly until interceptors close within audible megaphone range
          this.pursuitVoiceTimer = 0.25;
        }
      }
    }

    const lowVis = this.cb.isLowVis ? this.cb.isLowVis() : false;

    for (let i = this.cops.length - 1; i >= 0; i--) {
      const cop = this.cops[i];
      cop.life -= dt;
      if (cop.spinTimer > 0) cop.spinTimer = Math.max(0, cop.spinTimer - dt);
      if (cop.empSlowTimer > 0) cop.empSlowTimer = Math.max(0, cop.empSlowTimer - dt);
      if (cop.slamCooldown > 0) cop.slamCooldown = Math.max(0, cop.slamCooldown - dt);
      if (cop.rammedByPlayerTimer > 0) cop.rammedByPlayerTimer = Math.max(0, cop.rammedByPlayerTimer - dt);
      if (cop.wallCrushCooldown > 0) cop.wallCrushCooldown = Math.max(0, cop.wallCrushCooldown - dt);
      if (cop.scrapeSparkCooldown > 0) cop.scrapeSparkCooldown = Math.max(0, cop.scrapeSparkCooldown - dt);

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

      // Flashing AAA optical lightbar & overhead HP bar billboard
      const { redVal, blueVal } = updatePoliceStrobe(cop.rig.strobeRig, elapsed, 1.0);
      cop.rig.redMat.color.setRGB(0.2 + redVal * 0.8, 0.02 + redVal * 0.08, 0.05 + redVal * 0.14);
      cop.rig.blueMat.color.setRGB(0.04 + blueVal * 0.18, 0.1 + blueVal * 0.45, 0.24 + blueVal * 0.76);
      cop.rig.hpBarGroup.lookAt(cameraPos);

      if (!player || cop.life <= 0) {
        this.removeCop(i);
        continue;
      }

      // Check player-to-cop distance along track; if player completely shook them off far ahead, clean up
      const distToPlayer = Math.hypot(player.x - cop.x, player.z - cop.z);
      if (distToPlayer > 175 && cop.life < 23.0) {
        this.removeCop(i);
        continue;
      }

      // Periodic PIT maneuver timing (flanks player then lunges inward to slam!)
      cop.pitPhaseTimer -= dt;
      if (cop.pitPhaseTimer <= 0) {
        cop.pitLunging = !cop.pitLunging;
        cop.pitPhaseTimer = cop.pitLunging ? 1.1 : 1.7 + Math.random() * 1.1;
      }

      const proj = this.cb.track.projectDrivingSurface(cop.x, cop.z);
      const pFwdX = Math.sin(player.heading);
      const pFwdZ = Math.cos(player.heading);
      const pRightX = -pFwdZ;
      const pRightZ = pFwdX;

      const flankSign = cop.role === 'flank_left' ? -1 : 1;
      const desiredLatOffset = cop.pitLunging ? flankSign * 0.45 : flankSign * 2.75;
      const desiredFwdOffset = distToPlayer > 12 ? 1.2 : cop.role === 'flank_left' ? 0.9 : -0.4;

      const targetX = player.x + pRightX * desiredLatOffset + pFwdX * desiredFwdOffset;
      const targetZ = player.z + pRightZ * desiredLatOffset + pFwdZ * desiredFwdOffset;

      // Steer toward pursuit intercept target
      const dxTarget = targetX - cop.x;
      const dzTarget = targetZ - cop.z;
      const targetYaw = Math.atan2(dxTarget, dzTarget);
      let yawDiff = targetYaw - cop.heading;
      while (yawDiff > Math.PI) yawDiff -= Math.PI * 2;
      while (yawDiff < -Math.PI) yawDiff += Math.PI * 2;

      if (cop.spinTimer > 0) {
        cop.heading += 8.2 * dt;
      } else {
        cop.heading += THREE.MathUtils.clamp(yawDiff, -1, 1) * 4.4 * dt;
      }

      // Rubber-band pursuit speed so interceptors catch up rapidly and stay aggressive
      const playerSpeed = Math.hypot(player.vx, player.vz);
      const catchUpBonus =
        distToPlayer > 28
          ? 24
          : distToPlayer > 14
          ? 14
          : cop.pitLunging
          ? 7.5
          : 4.5;
      const empFactor = cop.empSlowTimer > 0 ? 0.48 : cop.spinTimer > 0 ? 0.62 : 1.0;
      const targetSpeed = Math.min(88, Math.max(44, playerSpeed + catchUpBonus)) * empFactor;

      const fx = Math.sin(cop.heading);
      const fz = Math.cos(cop.heading);
      const blend = 1 - Math.exp(-5.4 * dt);
      cop.vx = THREE.MathUtils.lerp(cop.vx, fx * targetSpeed, blend);
      cop.vz = THREE.MathUtils.lerp(cop.vz, fz * targetSpeed, blend);

      cop.x += cop.vx * dt;
      cop.z += cop.vz * dt;

      // Track surface height & heading-aware OBB wall clamping so front bumpers & headlight halos
      // never penetrate guardrails (+ Wall-Crush damage & sparks when contacting barriers!)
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
          const died = this.applyDamageToCopIndex(i, 36, 'player', 0, 0, true);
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
      const copIsBraking = hitWall || cop.empSlowTimer > 0 || cop.spinTimer > 0 || copSpeed > targetSpeed + 4.5;
      cop.rig.updateBrakeLights?.(copIsBraking, dt);

      // Solid 2D OBB SAT separation: Cop vs Player / Rival (ZERO bumper/exhaust overlap!)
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

        // Normal points from cop -> racer
        const nx = contact.nx;
        const nz = contact.nz;
        const sep = contact.overlap + 0.04;
        const copShare = 0.62;
        const racerShare = 0.38;

        cop.x -= nx * sep * copShare;
        cop.z -= nz * sep * copShare;

        const relVx = r.vx - cop.vx;
        const relVz = r.vz - cop.vz;
        const sepVel = relVx * nx + relVz * nz;
        const closing = sepVel < 0 ? -sepVel : 0;

        // Realistic normal-based momentum transfer (rear-end pushes player forward; side-hit nudges sideways)
        let pushVx = 0;
        let pushVz = 0;
        if (sepVel < 0) {
          const impulse = Math.max(4.5, closing * 0.88);
          pushVx = nx * impulse * 0.68;
          pushVz = nz * impulse * 0.68;
          cop.vx -= nx * impulse * 0.82;
          cop.vz -= nz * impulse * 0.82;
        }

        this.cb.nudgeRacer(r.id, 1.0, 1.0, pushVx, pushVz, 0, {
          x: r.x + nx * sep * racerShare,
          z: r.z + nz * sep * racerShare,
        });

        // Re-sync cop rig transform immediately so rendered mesh never lags 1 frame inside player bumper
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
            if (r.isBoostingNow || playerIntoCop > 9) {
              cop.rammedByPlayerTimer = 1.6;
              cop.vx -= nx * (r.isBoostingNow ? 26 : 16);
              cop.vz -= nz * (r.isBoostingNow ? 26 : 16);
              this.cb.playMetalCrash(true);
              if (this.cb.triggerDirectionalShake) {
                this.cb.triggerDirectionalShake(nx, nz, 0.72);
              } else {
                this.cb.triggerCameraShake(0.68);
              }
              const copDmg = r.isBoostingNow ? 34 : 20;
              const died = this.applyDamageToCopIndex(i, copDmg, 'player', -nx * 18, -nz * 18, false);
              if (r.shieldTimer <= 0) {
                this.cb.damageRacer('player', 4, cop.id, nx * 4, nz * 4, false);
              }
              if (died) break;
            } else {
              // Interceptor rear-end / PIT slam against player along exact contact normal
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
              const spinKick = cop.pitLunging && sideDot > 0.55 ? (cop.role === 'flank_left' ? 0.30 : -0.30) : 0;
              const slamBoost = cop.pitLunging ? 8.5 : 5.5;
              this.cb.nudgeRacer('player', 1.0, 1.0, nx * slamBoost, nz * slamBoost, spinKick);
              if (r.shieldTimer <= 0) {
                this.cb.damageRacer('player', 9, cop.id, nx * 6, nz * 6, false);
              }
            }
          } else {
            // Rival bump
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

    // Solid OBB separation between chasing police interceptors so they never overlap each other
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
          const halfPush = (contact.overlap + 0.04) * 0.5;
          a.x -= contact.nx * halfPush;
          a.z -= contact.nz * halfPush;
          b.x += contact.nx * halfPush;
          b.z += contact.nz * halfPush;
          const relVx = b.vx - a.vx;
          const relVz = b.vz - a.vz;
          const sepVel = relVx * contact.nx + relVz * contact.nz;
          if (sepVel < 0) {
            const imp = -sepVel * 0.6;
            a.vx -= contact.nx * imp;
            a.vz -= contact.nz * imp;
            b.vx += contact.nx * imp;
            b.vz += contact.nz * imp;
          }
          a.rig.root.position.set(a.x, a.y, a.z);
          b.rig.root.position.set(b.x, b.y, b.z);
        }
      }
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

  public getAvoidanceZones(): TrafficObstacleAvoidance[] {
    const zones: TrafficObstacleAvoidance[] = [];
    for (const tr of this.trucks) {
      zones.push({
        x: tr.sampleX + tr.sampleNx * (tr.blockSide * tr.halfWidth * 0.45),
        z: tr.sampleZ + tr.sampleNz * (tr.blockSide * tr.halfWidth * 0.45),
        radius: 6.8,
        blockSide: tr.blockSide,
        safeSideLat: tr.laneHint === 'left' ? -tr.halfWidth * 0.56 : tr.halfWidth * 0.56,
      });
    }
    for (const rw of this.roadworks) {
      zones.push({
        x: rw.exX,
        z: rw.exZ,
        radius: 6.5,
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
      this.cb.stopPoliceSiren?.();
    }
  }
}
