import * as THREE from 'three';
import {
  buildPlasmaFuelStation,
  buildRouteChangerHangar,
  buildRouteChangerOverpass,
  buildTacticalCraneOrTower,
  PlasmaFuelStationRig,
  RouteChangerHangarRig,
  RouteChangerOverpassRig,
  TacticalCraneOrTowerRig,
} from './models';
import { ProceduralTextures } from './textures';
import { RaceTrack, ShortcutBranch } from './track';
import { CarSpec } from './types';

export interface RouteChangerEntity {
  id: string;
  kind: 'hangar' | 'overpass';
  branch: ShortcutBranch;
  side: -1 | 1;
  triggerX: number;
  triggerY: number;
  triggerZ: number;
  blastX: number;
  blastY: number;
  blastZ: number;
  approachTx: number;
  approachTz: number;
  detonated: boolean;
  detonatedTimer: number;
  root: THREE.Group;
  hangarRig?: RouteChangerHangarRig;
  overpassRig?: RouteChangerOverpassRig;
  isStationCollapse?: boolean;
  stationHoverGroup?: THREE.Group;
  stationRingMesh?: THREE.Mesh;
  stationFallProgress?: number;
  stationBlockGateGroup?: THREE.Group;
  stationDeckGroup?: THREE.Group;
}

export interface TacticalPropEntity {
  id: string;
  kind: 'fuel_station' | 'crane' | 'tower';
  t: number;
  side: -1 | 1;
  x: number;
  y: number;
  z: number;
  fallDirX: number;
  fallDirZ: number;
  fallLength: number;
  state: 'intact' | 'falling' | 'fallen' | 'smashed';
  fallAngle: number;
  root: THREE.Group;
  pivotGroup: THREE.Group;
  fuelRig?: PlasmaFuelStationRig;
  craneRig?: TacticalCraneOrTowerRig;
  hitCooldownByCar: Map<string, number>;
}

export interface FallenObstacleInfo {
  id: string;
  x1: number;
  z1: number;
  x2: number;
  z2: number;
  t: number;
  side: -1 | 1;
  halfWidth: number;
}

export interface RouteChangerRacerProxy {
  id: string;
  isPlayer: boolean;
  spec: CarSpec;
  maxHp: number;
  isBoostingNow: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  respawnTimer: number;
  shieldTimer: number;
  airborne: boolean;
}

export interface ActiveChopperProxy {
  x: number;
  y: number;
  z: number;
  friendly: boolean;
  isPolice: boolean;
}

export interface RouteChangerCallbacks {
  onRouteChangerDetonated: (
    rc: RouteChangerEntity,
    attackerId: string,
    info?: { chopperResult: 'none' | 'destroyed' | 'missed'; hitRivalCount: number },
  ) => void;
  onTacticalPropTriggered: (
    prop: TacticalPropEntity,
    blastX: number,
    blastY: number,
    blastZ: number,
    attackerId: string,
    hitRivalCount: number,
  ) => void;
  onDamageRacer: (
    racerId: string,
    damage: number,
    attackerId: string,
    impulseX: number,
    impulseZ: number,
    heavyLaunch: boolean,
  ) => void;
  onDebrisSmashed: (
    prop: TacticalPropEntity,
    racerId: string,
    x: number,
    y: number,
    z: number,
  ) => void;
  onImpactSparks: (x: number, y: number, z: number, vx: number, vz: number, count?: number) => void;
}

function pointToSegDistSq(
  px: number,
  pz: number,
  ax: number,
  az: number,
  bx: number,
  bz: number,
): { distSq: number; cx: number; cz: number } {
  const abx = bx - ax;
  const abz = bz - az;
  const abLenSq = abx * abx + abz * abz;
  if (abLenSq < 0.0001) {
    const dx = px - ax;
    const dz = pz - az;
    return { distSq: dx * dx + dz * dz, cx: ax, cz: az };
  }
  let u = ((px - ax) * abx + (pz - az) * abz) / abLenSq;
  if (u < 0) u = 0;
  else if (u > 1) u = 1;
  const cx = ax + abx * u;
  const cz = az + abz * u;
  const dx = px - cx;
  const dz = pz - cz;
  return { distSq: dx * dx + dz * dz, cx, cz };
}

export class RouteChangerSystem {
  public group = new THREE.Group();
  public routeChangers: RouteChangerEntity[] = [];
  public tacticalProps: TacticalPropEntity[] = [];

  private track: RaceTrack;

  constructor(track: RaceTrack, accentHex: number, textures: ProceduralTextures) {
    this.track = track;
    this.buildRouteChangers(accentHex, textures);
    this.buildTacticalProps(accentHex, textures);
  }

  private buildRouteChangers(accentHex: number, textures: ProceduralTextures): void {
    const rcBranches = this.track.shortcuts.filter((sc) => sc.isRouteChanger);
    for (const sc of rcBranches) {
      const kind = sc.routeChangerKind ?? 'hangar';
      if (kind === 'hangar') {
        const sCenter = sc.samples[Math.min(sc.samples.length - 1, 14)];
        const sDoor = sc.samples[Math.min(sc.samples.length - 1, 8)];
        const rig = buildRouteChangerHangar(sc.halfWidth, accentHex, textures);
        rig.root.position.set(sCenter.x, sCenter.y, sCenter.z);
        rig.root.rotation.order = 'YXZ';
        rig.root.rotation.y = Math.atan2(sCenter.tx, sCenter.tz);
        rig.root.rotation.x = -Math.asin(THREE.MathUtils.clamp(sCenter.ty, -0.5, 0.5));
        rig.root.rotation.z = -sCenter.bankAngle;
        this.group.add(rig.root);

        this.routeChangers.push({
          id: sc.id,
          kind: 'hangar',
          branch: sc,
          side: sc.side,
          triggerX: sDoor.x,
          triggerY: sDoor.y + 3.2,
          triggerZ: sDoor.z,
          blastX: sDoor.x,
          blastY: sDoor.y + 3.8,
          blastZ: sDoor.z,
          approachTx: sDoor.tx,
          approachTz: sDoor.tz,
          detonated: false,
          detonatedTimer: 0,
          root: rig.root,
          hangarRig: rig,
        });
      } else {
        const sEntry = this.track.getSampleAtT(sc.tEntry);
        const rig = buildRouteChangerOverpass(sEntry.halfWidth, sc.halfWidth, accentHex, textures);
        rig.root.position.set(sEntry.x, sEntry.y, sEntry.z);
        rig.root.rotation.order = 'YXZ';
        rig.root.rotation.y = Math.atan2(sEntry.tx, sEntry.tz);
        rig.root.rotation.x = -Math.asin(THREE.MathUtils.clamp(sEntry.ty, -0.5, 0.5));
        rig.root.rotation.z = -sEntry.bankAngle;

        // Shift the collapsed bypass ramp meshes onto the shortcut entry side & angle outward
        const rampLatLocalX = -sc.side * (sEntry.halfWidth * 0.68);
        const rampYawLocalY = -sc.side * 0.42;
        for (let i = 2; i < rig.collapsedBridgeGroup.children.length; i++) {
          const child = rig.collapsedBridgeGroup.children[i];
          child.position.x = rampLatLocalX;
          child.position.z = 4.5;
          child.rotation.y = rampYawLocalY;
        }

        this.group.add(rig.root);

        const isStationCollapse = sc.id === 'kronos_omega_sovereign_rc2';
        let stationHoverGroup: THREE.Group | undefined;
        let stationRingMesh: THREE.Mesh | undefined;
        let stationBlockGateGroup: THREE.Group | undefined;
        let stationDeckGroup: THREE.Group | undefined;

        if (isStationCollapse) {
          // Hovering Orbital Space Station superstructure poised right above the main road edge
          const hullMat = new THREE.MeshStandardMaterial({
            color: 0x334155,
            metalness: 0.78,
            roughness: 0.32,
          });
          const darkHullMat = new THREE.MeshStandardMaterial({
            color: 0x1e1b4b,
            metalness: 0.82,
            roughness: 0.28,
          });
          const cyanGlow = new THREE.MeshBasicMaterial({ color: 0x22d3ee });
          const goldGlow = new THREE.MeshBasicMaterial({ color: 0xfde047 });
          const redWarn = new THREE.MeshBasicMaterial({ color: 0xff2244 });

          stationHoverGroup = new THREE.Group();
          const sMidMain = this.track.getSampleAtT((sc.tEntry + sc.tExit) * 0.5);
          stationHoverGroup.position.set(
            sMidMain.x + sMidMain.nx * (-sc.side) * 32,
            sMidMain.y + 42,
            sMidMain.z + sMidMain.nz * (-sc.side) * 32,
          );
          stationHoverGroup.rotation.order = 'YXZ';
          stationHoverGroup.rotation.y = Math.atan2(sMidMain.tx, sMidMain.tz);

          // Central cylindrical station spine + glowing docking ring + solar wings
          const spine = new THREE.Mesh(new THREE.CylinderGeometry(4.5, 5.2, 54, 12), hullMat);
          spine.rotation.z = Math.PI / 2;
          const coreBand = new THREE.Mesh(new THREE.CylinderGeometry(5.6, 5.6, 6, 12), darkHullMat);
          coreBand.rotation.z = Math.PI / 2;
          stationRingMesh = new THREE.Mesh(new THREE.TorusGeometry(13.5, 1.5, 8, 28), darkHullMat);
          stationRingMesh.rotation.y = Math.PI / 2;
          const ringLight = new THREE.Mesh(new THREE.TorusGeometry(13.5, 0.35, 6, 28), cyanGlow);
          ringLight.rotation.y = Math.PI / 2;
          stationRingMesh.add(ringLight);
          stationHoverGroup.add(spine, coreBand, stationRingMesh);
          [-24, 24].forEach((ox) => {
            const pod = new THREE.Mesh(new THREE.BoxGeometry(6, 14, 18), darkHullMat);
            pod.position.set(ox, 0, 0);
            const strip = new THREE.Mesh(new THREE.BoxGeometry(6.3, 0.7, 17.5), goldGlow);
            strip.position.set(ox, 6.2, 0);
            stationHoverGroup!.add(pod, strip);
          });
          this.group.add(stationHoverGroup);

          // Physical main-road blockade gate revealed once the Orbital Space Station crashes across the track!
          stationBlockGateGroup = new THREE.Group();
          stationBlockGateGroup.visible = false;
          const sBlock = this.track.getSampleAtT(sc.tEntry + 0.008);
          stationBlockGateGroup.position.set(sBlock.x, sBlock.y, sBlock.z);
          stationBlockGateGroup.rotation.order = 'YXZ';
          stationBlockGateGroup.rotation.y = Math.atan2(sBlock.tx, sBlock.tz);
          stationBlockGateGroup.rotation.z = -sBlock.bankAngle;
          const slabW = sBlock.halfWidth * 2.08;
          const hullWall = new THREE.Mesh(new THREE.BoxGeometry(slabW, 8.5, 5.2), darkHullMat);
          hullWall.position.y = 4.25;
          stationBlockGateGroup.add(hullWall);
          // Huge glowing red X blockade sign on the crashed bulkhead
          [-1, 1].forEach((s) => {
            const xBar = new THREE.Mesh(new THREE.BoxGeometry(slabW * 0.58, 0.75, 0.5), redWarn);
            xBar.position.set(0, 4.4, -2.85);
            xBar.rotation.z = s * 0.36;
            stationBlockGateGroup!.add(xBar);
          });
          // Bright cyan reroute arrow chevrons pointing players smoothly onto the fallen station detour!
          for (let ci = 0; ci < 3; ci++) {
            const arrow = new THREE.Mesh(new THREE.ConeGeometry(1.4, 3.2, 4), cyanGlow);
            arrow.position.set(-sc.side * (sBlock.halfWidth * 0.55) - sc.side * ci * 3.8, 3.0, -5.5 - ci * 2.2);
            arrow.rotation.z = sc.side * Math.PI * 0.5;
            stationBlockGateGroup.add(arrow);
          }
          this.group.add(stationBlockGateGroup);

          // Drivable fallen Space Station corridor deck along the detour branch!
          stationDeckGroup = new THREE.Group();
          stationDeckGroup.visible = false;
          const brSamples = sc.samples;
          for (let si = 2; si < brSamples.length - 2; si += 3) {
            const sm = brSamples[si];
            const rib = new THREE.Group();
            rib.position.set(sm.x, sm.y, sm.z);
            rib.rotation.order = 'YXZ';
            rib.rotation.y = Math.atan2(sm.tx, sm.tz);
            rib.rotation.x = -Math.asin(THREE.MathUtils.clamp(sm.ty, -0.5, 0.5));
            rib.rotation.z = -sm.bankAngle;
            const deckW = sc.halfWidth * 2.08;
            const floorSlab = new THREE.Mesh(new THREE.BoxGeometry(deckW, 0.35, 11.5), darkHullMat);
            floorSlab.position.y = 0.08;
            rib.add(floorSlab);
            [-deckW * 0.44, deckW * 0.44].forEach((sx) => {
              const rail = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.5, 11.2), cyanGlow);
              rail.position.set(sx, 0.35, 0);
              const pillar = new THREE.Mesh(new THREE.BoxGeometry(1.4, 9.2, 2.2), hullMat);
              pillar.position.set(sx * 1.06, 4.6, 0);
              rib.add(rail, pillar);
            });
            if (si % 6 === 2) {
              const arch = new THREE.Mesh(new THREE.BoxGeometry(deckW + 2.2, 1.8, 2.6), hullMat);
              arch.position.y = 9.4;
              const archStrip = new THREE.Mesh(new THREE.BoxGeometry(deckW * 0.72, 0.35, 0.6), goldGlow);
              archStrip.position.y = 8.4;
              rib.add(arch, archStrip);
            }
            stationDeckGroup.add(rib);
          }
          this.group.add(stationDeckGroup);
        }

        this.routeChangers.push({
          id: sc.id,
          kind: 'overpass',
          branch: sc,
          side: sc.side,
          triggerX: sEntry.x,
          triggerY: sEntry.y + 6.5,
          triggerZ: sEntry.z,
          blastX: sEntry.x,
          blastY: sEntry.y + 8.6,
          blastZ: sEntry.z,
          approachTx: sEntry.tx,
          approachTz: sEntry.tz,
          detonated: false,
          detonatedTimer: 0,
          root: rig.root,
          overpassRig: rig,
          isStationCollapse,
          stationHoverGroup,
          stationRingMesh,
          stationFallProgress: 0,
          stationBlockGateGroup,
          stationDeckGroup,
        });
      }
    }
  }

  private buildTacticalProps(accentHex: number, textures: ProceduralTextures): void {
    const specs: Array<{ baseT: number; side: -1 | 1; kind: 'fuel_station' | 'crane' | 'tower' }> = [
      { baseT: 0.11, side: 1, kind: 'fuel_station' },
      { baseT: 0.48, side: -1, kind: 'crane' },
      { baseT: 0.74, side: 1, kind: 'tower' },
    ];

    specs.forEach((sp, idx) => {
      let t = sp.baseT;
      for (let attempt = 0; attempt < 12; attempt++) {
        const sTest = this.track.getSampleAtT(t);
        const nearGap = this.track.isPointOverPermanentGap(t, sp.side * sTest.halfWidth * 0.5, sTest.halfWidth).overGap ||
          this.track.roadGaps.some((g) => Math.abs(t - g.tStart) < 0.018 || Math.abs(t - g.tEnd) < 0.018);
        const nearCol = this.track.collapsingSpecs.some((c) => t >= c.tStart - 0.018 && t <= c.tEnd + 0.018);
        const nearMouth = this.track.hasAnyShortcutMouth(t, sp.side);
        if (!nearGap && !nearCol && !nearMouth) break;
        t = (t + 0.022) % 1;
      }

      const s = this.track.getSampleAtT(t);
      const edgeDist = s.halfWidth + 0.45;
      const px = s.x + s.nx * edgeDist * sp.side;
      const py = s.y + Math.sin(s.bankAngle) * edgeDist * sp.side;
      const pz = s.z + s.nz * edgeDist * sp.side;

      // Inward across the road
      const fallDirX = -sp.side * s.nx;
      const fallDirZ = -sp.side * s.nz;

      if (sp.kind === 'fuel_station') {
        const fuelRig = buildPlasmaFuelStation(accentHex, textures);
        fuelRig.root.position.set(px, py, pz);
        fuelRig.root.rotation.order = 'YXZ';
        fuelRig.root.rotation.y = Math.atan2(s.tx, s.tz);
        this.group.add(fuelRig.root);

        this.tacticalProps.push({
          id: `tac_fuel_${idx}`,
          kind: 'fuel_station',
          t,
          side: sp.side,
          x: px,
          y: py,
          z: pz,
          fallDirX,
          fallDirZ,
          fallLength: 8.6,
          state: 'intact',
          fallAngle: 0,
          root: fuelRig.root,
          pivotGroup: fuelRig.canopyGroup,
          fuelRig,
          hitCooldownByCar: new Map(),
        });
      } else {
        const craneRig = buildTacticalCraneOrTower(sp.kind, accentHex, textures);
        craneRig.root.position.set(px, py, pz);
        craneRig.root.rotation.order = 'YXZ';
        craneRig.root.rotation.y = Math.atan2(s.tx, s.tz);
        this.group.add(craneRig.root);

        this.tacticalProps.push({
          id: `tac_${sp.kind}_${idx}`,
          kind: sp.kind,
          t,
          side: sp.side,
          x: px,
          y: py,
          z: pz,
          fallDirX,
          fallDirZ,
          fallLength: 9.8,
          state: 'intact',
          fallAngle: 0,
          root: craneRig.root,
          pivotGroup: craneRig.toppleGroup,
          craneRig,
          hitCooldownByCar: new Map(),
        });
      }
    });
  }

  public getProximityPrompt(
    px: number,
    pz: number,
    racers: RouteChangerRacerProxy[] = [],
    cops: Array<{ x: number; z: number }> = [],
    activeChopper: ActiveChopperProxy | null = null,
  ): { id: string; kind: 'hangar' | 'overpass'; dist: number; targetKind: 'vehicle' | 'chopper' | 'station' } | null {
    let best: { id: string; kind: 'hangar' | 'overpass'; dist: number; targetKind: 'vehicle' | 'chopper' | 'station' } | null = null;
    for (const rc of this.routeChangers) {
      if (rc.detonated) continue;
      const dist = Math.hypot(rc.triggerX - px, rc.triggerZ - pz);
      if (dist > 64) continue;

      // Check if an active hostile/police chopper is near an overhead structure
      const chopperInRange =
        !!activeChopper &&
        !activeChopper.friendly &&
        rc.kind === 'overpass' &&
        Math.hypot(activeChopper.x - rc.blastX, activeChopper.z - rc.blastZ) <= 82;

      // Check if any rival racer or police car is actually inside the blast zone
      let vehicleInRange = false;
      for (let i = 0; i < racers.length; i++) {
        const r = racers[i];
        if (r.isPlayer || r.respawnTimer > 0) continue;
        if (Math.hypot(r.x - rc.blastX, r.z - rc.blastZ) <= 38) {
          vehicleInRange = true;
          break;
        }
      }
      if (!vehicleInRange) {
        for (let i = 0; i < cops.length; i++) {
          const c = cops[i];
          if (Math.hypot(c.x - rc.blastX, c.z - rc.blastZ) <= 38) {
            vehicleInRange = true;
            break;
          }
        }
      }

      // Only show [E] prompt when a real target is present (or on the Stage 33 collapsing Orbital Station prototype!)
      if (!chopperInRange && !vehicleInRange && !rc.isStationCollapse) continue;

      const targetKind: 'vehicle' | 'chopper' | 'station' = chopperInRange
        ? 'chopper'
        : vehicleInRange
        ? 'vehicle'
        : 'station';

      if (!best || dist < best.dist) {
        best = { id: rc.id, kind: rc.kind, dist: Math.round(dist), targetKind };
      }
    }
    return best;
  }

  public detonateNearest(
    px: number,
    pz: number,
    attackerId: string,
    callbacks: RouteChangerCallbacks,
    racers: RouteChangerRacerProxy[] = [],
    activeChopper: ActiveChopperProxy | null = null,
  ): RouteChangerEntity | null {
    let best: RouteChangerEntity | null = null;
    let bestDist = 70;
    for (const rc of this.routeChangers) {
      if (rc.detonated) continue;
      const d = Math.hypot(rc.triggerX - px, rc.triggerZ - pz);
      if (d <= bestDist) {
        bestDist = d;
        best = rc;
      }
    }
    if (!best) return null;
    this.triggerRouteChanger(best, attackerId, callbacks, racers, activeChopper);
    return best;
  }

  public triggerRouteChanger(
    rc: RouteChangerEntity,
    attackerId: string,
    callbacks: RouteChangerCallbacks,
    racers: RouteChangerRacerProxy[] = [],
    activeChopper: ActiveChopperProxy | null = null,
  ): void {
    if (rc.detonated) return;
    rc.detonated = true;
    rc.detonatedTimer = 0;
    this.track.unlockRouteChangerBranch(rc.id);

    if (rc.hangarRig) {
      rc.hangarRig.intactGateGroup.visible = false;
      rc.hangarRig.breachedWreckGroup.visible = true;
    }
    if (rc.overpassRig) {
      rc.overpassRig.overheadGroup.visible = false;
      rc.overpassRig.collapsedBridgeGroup.visible = true;
    }
    if (rc.isStationCollapse) {
      if (rc.stationBlockGateGroup) rc.stationBlockGateGroup.visible = true;
      if (rc.stationDeckGroup) rc.stationDeckGroup.visible = true;
    }

    // Blast any rival cars caught inside the route-changer zone!
    let hitRivalCount = 0;
    for (const r of racers) {
      if (r.respawnTimer > 0 || r.shieldTimer > 0 || r.id === attackerId) continue;
      const dist = Math.hypot(r.x - rc.blastX, r.z - rc.blastZ);
      if (dist <= 38) {
        const dx = (r.x - rc.blastX) / (dist || 1);
        const dz = (r.z - rc.blastZ) / (dist || 1);
        r.vy = Math.max(r.vy, 11.5);
        r.airborne = true;
        callbacks.onDamageRacer(r.id, 65, attackerId, dx * 20, dz * 20, true);
        if (!r.isPlayer) hitRivalCount++;
      }
    }

    // Overhead bridge / overpass blast has a 50% chance to destroy an active hostile or police helicopter nearby!
    let chopperResult: 'none' | 'destroyed' | 'missed' = 'none';
    if (
      activeChopper &&
      !activeChopper.friendly &&
      rc.kind === 'overpass' &&
      Math.hypot(activeChopper.x - rc.blastX, activeChopper.z - rc.blastZ) <= 82
    ) {
      chopperResult = Math.random() < 0.5 ? 'destroyed' : 'missed';
    }

    callbacks.onRouteChangerDetonated(rc, attackerId, { chopperResult, hitRivalCount });
  }

  private triggerTacticalProp(
    prop: TacticalPropEntity,
    attackerId: string,
    racers: RouteChangerRacerProxy[],
    callbacks: RouteChangerCallbacks,
  ): void {
    if (prop.state !== 'intact') return;
    prop.state = 'falling';
    prop.fallAngle = 0;

    // Blast center sits slightly onto the road beside the structure
    const bx = prop.x + prop.fallDirX * 5.0;
    const by = prop.y + 1.2;
    const bz = prop.z + prop.fallDirZ * 5.0;

    const aoeRadius = 15.0;
    let hitRivalCount = 0;
    for (const r of racers) {
      if (r.respawnTimer > 0 || r.shieldTimer > 0) continue;
      if (r.id === attackerId) continue;
      const dx = r.x - bx;
      const dz = r.z - bz;
      const dist = Math.hypot(dx, dz);
      if (dist < aoeRadius && Math.abs(r.y - prop.y) < 5.5) {
        const nx = dx / (dist || 1);
        const nz = dz / (dist || 1);
        const falloff = 1 - dist / aoeRadius;
        r.vy = Math.max(r.vy, 11.5 * falloff + 4.5);
        r.airborne = true;
        const dmg = Math.round(45 * (0.55 + falloff * 0.45));
        callbacks.onDamageRacer(r.id, dmg, attackerId, nx * 22, nz * 22, true);
        if (!r.isPlayer) hitRivalCount++;
      }
    }

    callbacks.onTacticalPropTriggered(prop, bx, by, bz, attackerId, hitRivalCount);
  }

  public checkProjectileHit(
    px: number,
    py: number,
    pz: number,
    hitRadius: number,
    attackerId: string,
    racers: RouteChangerRacerProxy[],
    callbacks: RouteChangerCallbacks,
  ): boolean {
    for (const rc of this.routeChangers) {
      if (rc.detonated) continue;
      const dx = rc.triggerX - px;
      const dz = rc.triggerZ - pz;
      const distXZ = Math.hypot(dx, dz);
      if (distXZ < hitRadius + (rc.kind === 'hangar' ? 5.6 : 6.2) && Math.abs(rc.triggerY - py) < 8.5) {
        this.triggerRouteChanger(rc, attackerId, callbacks);
        return true;
      }
    }

    for (const prop of this.tacticalProps) {
      if (prop.state !== 'intact') continue;
      const distXZ = Math.hypot(prop.x - px, prop.z - pz);
      if (distXZ < hitRadius + 3.4 && py >= prop.y - 1 && py <= prop.y + 11.5) {
        this.triggerTacticalProp(prop, attackerId, racers, callbacks);
        return true;
      }
    }

    return false;
  }

  public checkRayHit(
    sx: number,
    sy: number,
    sz: number,
    fx: number,
    fz: number,
    maxDist: number,
    attackerId: string,
    racers: RouteChangerRacerProxy[],
    callbacks: RouteChangerCallbacks,
  ): number | null {
    let bestDist: number | null = null;
    let bestRc: RouteChangerEntity | null = null;
    let bestProp: TacticalPropEntity | null = null;

    for (const rc of this.routeChangers) {
      if (rc.detonated) continue;
      const dx = rc.triggerX - sx;
      const dz = rc.triggerZ - sz;
      const fwd = dx * fx + dz * fz;
      if (fwd < 0 || fwd > maxDist) continue;
      const perp = Math.abs(dx * -fz + dz * fx);
      const rad = rc.kind === 'hangar' ? 6.0 : 6.8;
      if (perp < rad && Math.abs(rc.triggerY - sy) < 9.5) {
        if (bestDist === null || fwd < bestDist) {
          bestDist = fwd;
          bestRc = rc;
          bestProp = null;
        }
      }
    }

    for (const prop of this.tacticalProps) {
      if (prop.state !== 'intact') continue;
      const dx = prop.x - sx;
      const dz = prop.z - sz;
      const fwd = dx * fx + dz * fz;
      if (fwd < 0 || fwd > maxDist) continue;
      const perp = Math.abs(dx * -fz + dz * fx);
      if (perp < 3.8 && Math.abs(prop.y + 2.5 - sy) < 6.5) {
        if (bestDist === null || fwd < bestDist) {
          bestDist = fwd;
          bestProp = prop;
          bestRc = null;
        }
      }
    }

    if (bestRc) {
      this.triggerRouteChanger(bestRc, attackerId, callbacks);
      return bestDist;
    }
    if (bestProp) {
      this.triggerTacticalProp(bestProp, attackerId, racers, callbacks);
      return bestDist;
    }
    return null;
  }

  public update(
    dt: number,
    elapsed: number,
    racers: RouteChangerRacerProxy[],
    callbacks: RouteChangerCallbacks,
  ): void {
    // 1. Animate pulsing detonation beacons & shields on untriggered Route Changers
    for (const rc of this.routeChangers) {
      if (!rc.detonated) {
        const pulse = 1.0 + Math.sin(elapsed * 6.5) * 0.22;
        if (rc.hangarRig) {
          rc.hangarRig.chargeBeacon.rotation.y += dt * 3.2;
          rc.hangarRig.chargeBeacon.scale.setScalar(pulse);
          (rc.hangarRig.shieldMesh.material as THREE.MeshBasicMaterial).opacity =
            0.34 + Math.sin(elapsed * 8.0) * 0.14;
        }
        if (rc.overpassRig) {
          rc.overpassRig.chargeBeacon.rotation.y += dt * 3.2;
          rc.overpassRig.chargeBeacon.scale.setScalar(pulse);
        }
      } else {
        rc.detonatedTimer += dt;
      }

      // Animate the Stage 33 Orbital Space Station hovering & crashing across the main road on detonation!
      if (rc.isStationCollapse && rc.stationHoverGroup) {
        if (rc.stationRingMesh) {
          rc.stationRingMesh.rotation.z += dt * (rc.detonated ? 0.35 : 0.9);
        }
        if (rc.detonated && (rc.stationFallProgress ?? 0) < 1) {
          rc.stationFallProgress = Math.min(1, (rc.stationFallProgress ?? 0) + dt * 1.15);
          const p = rc.stationFallProgress;
          const ease = p * p;
          const sMidMain = this.track.getSampleAtT((rc.branch.tEntry + rc.branch.tExit) * 0.5);
          const startX = sMidMain.x + sMidMain.nx * (-rc.side) * 32;
          const startY = sMidMain.y + 42;
          const startZ = sMidMain.z + sMidMain.nz * (-rc.side) * 32;
          rc.stationHoverGroup.position.set(
            THREE.MathUtils.lerp(startX, sMidMain.x, ease),
            THREE.MathUtils.lerp(startY, sMidMain.y + 5.5, ease),
            THREE.MathUtils.lerp(startZ, sMidMain.z, ease),
          );
          rc.stationHoverGroup.rotation.z = ease * rc.side * 0.42;
          rc.stationHoverGroup.rotation.x = ease * 0.16;
          if (p >= 1) {
            callbacks.onImpactSparks(sMidMain.x, sMidMain.y + 2, sMidMain.z, 0, 0, 28);
          }
        }
      }
    }

    // 2. Animate Tactical Props & resolve ramming / fallen wreckage collisions
    for (const prop of this.tacticalProps) {
      // Tick per-racer collision cooldown
      prop.hitCooldownByCar.forEach((tRem, id) => {
        if (tRem - dt <= 0) prop.hitCooldownByCar.delete(id);
        else prop.hitCooldownByCar.set(id, tRem - dt);
      });

      if (prop.state === 'intact') {
        if (prop.fuelRig) {
          const glow = 1.3 + Math.sin(elapsed * 5 + prop.t * 20) * 0.5;
          for (const tk of prop.fuelRig.glowTanks) {
            (tk.material as THREE.MeshStandardMaterial).emissiveIntensity = glow;
          }
        }
        // Ramming the structure support at speed topples it!
        for (const r of racers) {
          if (r.respawnTimer > 0) continue;
          const speed = Math.hypot(r.vx, r.vz);
          if (speed < 12) continue;
          if (Math.hypot(r.x - prop.x, r.z - prop.z) < 3.4 && Math.abs(r.y - prop.y) < 3.5) {
            this.triggerTacticalProp(prop, r.id, racers, callbacks);
            break;
          }
        }
      } else if (prop.state === 'falling') {
        prop.fallAngle = Math.min(Math.PI / 2, prop.fallAngle + dt * 3.4);
        // Smooth gravity-accelerated fall curve
        const ease = Math.sin((prop.fallAngle / (Math.PI / 2)) * (Math.PI / 2));
        prop.pivotGroup.rotation.z = -prop.side * ease * (Math.PI / 2);
        if (prop.fallAngle >= Math.PI / 2) {
          prop.state = 'fallen';
          callbacks.onImpactSparks(
            prop.x + prop.fallDirX * 5.0,
            prop.y + 0.5,
            prop.z + prop.fallDirZ * 5.0,
            0,
            0,
            18,
          );
        }
      } else if (prop.state === 'fallen') {
        const x1 = prop.x;
        const z1 = prop.z;
        const x2 = prop.x + prop.fallDirX * prop.fallLength;
        const z2 = prop.z + prop.fallDirZ * prop.fallLength;

        for (const r of racers) {
          if (r.respawnTimer > 0 || r.airborne || prop.hitCooldownByCar.has(r.id)) continue;
          if (Math.abs(r.y - prop.y) > 3.6) continue;
          const seg = pointToSegDistSq(r.x, r.z, x1, z1, x2, z2);
          if (seg.distSq < 2.25 * 2.25) {
            prop.hitCooldownByCar.set(r.id, 0.7);
            const isHeavyBreakthrough =
              r.spec.id === 'battle_trak' ||
              r.spec.id === 'havoc_titan' ||
              (r.isBoostingNow && r.maxHp >= 140);

            if (isHeavyBreakthrough) {
              prop.state = 'smashed';
              prop.root.visible = false;
              callbacks.onDebrisSmashed(prop, r.id, seg.cx, prop.y + 1.0, seg.cz);
              break;
            } else {
              // Deflect lighter vehicles cleanly toward the open bypass side & deal minor damage
              const outX = prop.fallDirX;
              const outZ = prop.fallDirZ;
              r.x += outX * 2.2;
              r.z += outZ * 2.2;
              r.vx = r.vx * 0.65 + outX * 14;
              r.vz = r.vz * 0.65 + outZ * 14;
              callbacks.onImpactSparks(seg.cx, prop.y + 0.6, seg.cz, outX * 10, outZ * 10, 12);
              if (r.shieldTimer <= 0) {
                callbacks.onDamageRacer(r.id, 14, 'debris', outX * 12, outZ * 12, false);
              }
            }
          }
        }
      }
    }
  }

  public getFallenObstacles(): FallenObstacleInfo[] {
    const out: FallenObstacleInfo[] = [];
    for (const prop of this.tacticalProps) {
      if (prop.state !== 'falling' && prop.state !== 'fallen') continue;
      const s = this.track.getSampleAtT(prop.t);
      out.push({
        id: prop.id,
        x1: prop.x,
        z1: prop.z,
        x2: prop.x + prop.fallDirX * prop.fallLength,
        z2: prop.z + prop.fallDirZ * prop.fallLength,
        t: prop.t,
        side: prop.side,
        halfWidth: s.halfWidth,
      });
    }
    return out;
  }

  public dispose(): void {
    this.group.traverse((child) => {
      if ((child as THREE.Mesh).isMesh) {
        const m = child as THREE.Mesh;
        m.geometry?.dispose();
        if (Array.isArray(m.material)) {
          m.material.forEach((mat) => mat.dispose());
        } else {
          m.material?.dispose();
        }
      }
    });
  }
}
