import * as THREE from 'three';
import {
  attachGlbToRig,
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
  isBuildingCollapse?: boolean;
  isLunarCollapse?: boolean;
  isMarsCollapse?: boolean;
  isMajorCollapse?: boolean;
  stationHoverGroup?: THREE.Group;
  stationRingMesh?: THREE.Mesh;
  stationFallProgress?: number;
  stationBlockGateGroup?: THREE.Group;
  stationDeckGroup?: THREE.Group;
  buildingPivotGroup?: THREE.Group;
  buildingBeacons?: THREE.Mesh[];
  buildingStartPos?: THREE.Vector3;
  lunarDishGroup?: THREE.Group;
  collapseStageMask?: number;
  collapseTopY?: number;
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
  onCollapseStage?: (
    rc: RouteChangerEntity,
    stage: 'blast' | 'impact',
    x: number,
    y: number,
    z: number,
  ) => void;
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
        const isBuildingCollapse = sc.id === 'boss_rc_overpass';
        const isLunarCollapse = sc.id === 'luna_boss_rc2';
        const isMarsCollapse = sc.id === 'mars_boss_rc2';
        const isMajorCollapse = isStationCollapse || isBuildingCollapse || isLunarCollapse || isMarsCollapse;
        let stationHoverGroup: THREE.Group | undefined;
        let stationRingMesh: THREE.Mesh | undefined;
        let stationBlockGateGroup: THREE.Group | undefined;
        let stationDeckGroup: THREE.Group | undefined;
        let buildingPivotGroup: THREE.Group | undefined;
        let buildingBeacons: THREE.Mesh[] | undefined;
        let buildingStartPos: THREE.Vector3 | undefined;
        let lunarDishGroup: THREE.Group | undefined;
        let collapseTopY: number | undefined;
        let blastX = sEntry.x;
        let blastY = sEntry.y + 8.6;
        let blastZ = sEntry.z;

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
          blastX = sMidMain.x;
          blastY = sMidMain.y + 12;
          blastZ = sMidMain.z;
          collapseTopY = sMidMain.y + 42;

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
        } else if (isBuildingCollapse) {
          // Hide default overpass frame — replaced by colossal 13-story Terra GLB skyscraper!
          rig.overheadGroup.visible = false;
          rig.collapsedBridgeGroup.visible = false;
          rig.chargeBeacon.visible = false;

          const concreteMat = new THREE.MeshStandardMaterial({
            color: 0x334155,
            roughness: 0.86,
            metalness: 0.25,
          });
          const rubbleMat = new THREE.MeshStandardMaterial({
            color: 0x1e293b,
            roughness: 0.92,
            metalness: 0.18,
          });
          const windowGlowMat = new THREE.MeshBasicMaterial({ color: 0xfde68a });
          const cyanGlow = new THREE.MeshBasicMaterial({ color: 0x22d3ee });
          const redWarn = new THREE.MeshBasicMaterial({ color: 0xff2244 });
          const amberWarn = new THREE.MeshBasicMaterial({ color: 0xf59e0b });

          // Pivot stands beside the shortcut entry mouth, oriented so +Z aims straight down the shortcut span like a felled tree!
          const sBridgeMid = sc.samples[Math.floor(sc.samples.length * 0.55)] ?? sEntry;
          const basePos = new THREE.Vector3(
            sEntry.x + sEntry.nx * sc.side * (sEntry.halfWidth * 0.72) + sEntry.tx * 8,
            sEntry.y - 0.6,
            sEntry.z + sEntry.nz * sc.side * (sEntry.halfWidth * 0.72) + sEntry.tz * 8,
          );
          const dirX = sBridgeMid.x - basePos.x;
          const dirZ = sBridgeMid.z - basePos.z;
          const dirYaw = Math.atan2(dirX, dirZ);

          buildingPivotGroup = new THREE.Group();
          buildingPivotGroup.position.copy(basePos);
          buildingPivotGroup.rotation.order = 'YXZ';
          buildingPivotGroup.rotation.y = dirYaw;
          this.group.add(buildingPivotGroup);
          buildingStartPos = basePos.clone();

          const towerHeight = 82;
          const towerWidth = 26;
          collapseTopY = basePos.y + towerHeight;
          blastX = sEntry.x + sEntry.nx * sc.side * (sEntry.halfWidth * 0.35) + sEntry.tx * 16;
          blastY = sEntry.y + 11.0;
          blastZ = sEntry.z + sEntry.nz * sc.side * (sEntry.halfWidth * 0.35) + sEntry.tz * 16;

          // Fallback placeholder hidden once the real 13-story GLB finishes loading
          const placeholder = new THREE.Mesh(
            new THREE.BoxGeometry(towerWidth * 0.78, towerHeight, towerWidth * 0.72),
            concreteMat,
          );
          placeholder.position.y = towerHeight * 0.5;
          buildingPivotGroup.add(placeholder);

          attachGlbToRig(
            buildingPivotGroup,
            buildingPivotGroup,
            '/3d/home_13_night/base_basic_pbr.glb',
            ['/3d/home_13_night/texture_emissive.png', '/3d/Home 13 Night/texture_emissive.png'],
            {
              targetHeight: towerHeight,
              maxHorizWidth: towerWidth,
              yaw: 0,
              emissiveIntensity: 1.65,
              hideObjects: [placeholder],
              shareMaterials: true,
            },
          );

          // Glowing demolition C4 charges & hazard beacons around the lower floors
          buildingBeacons = [];
          const chargeRingY = [4.5, 11.0, 22.0];
          for (const cy of chargeRingY) {
            for (const cx of [-8.5, 8.5]) {
              const beacon = new THREE.Mesh(
                new THREE.OctahedronGeometry(cy === 4.5 ? 1.4 : 1.05, 0),
                cy === 4.5 ? redWarn : amberWarn,
              );
              beacon.position.set(cx, cy, -9.8);
              buildingPivotGroup.add(beacon);
              buildingBeacons.push(beacon);
            }
          }

          // Massive permanent main-road rubble blockade revealed right as the 13-story tower slams down!
          stationBlockGateGroup = new THREE.Group();
          stationBlockGateGroup.visible = false;
          const sBlock = this.track.getSampleAtT(sc.tEntry + 0.008);
          stationBlockGateGroup.position.set(sBlock.x, sBlock.y, sBlock.z);
          stationBlockGateGroup.rotation.order = 'YXZ';
          stationBlockGateGroup.rotation.y = Math.atan2(sBlock.tx, sBlock.tz);
          stationBlockGateGroup.rotation.z = -sBlock.bankAngle;
          const slabW = sBlock.halfWidth * 2.15;
          const mainRubble = new THREE.Mesh(new THREE.BoxGeometry(slabW, 8.2, 6.2), rubbleMat);
          mainRubble.position.y = 4.1;
          stationBlockGateGroup.add(mainRubble);
          // Fallen rebar chunks & angled broken floor slabs
          for (let ri = -2; ri <= 2; ri++) {
            const chunk = new THREE.Mesh(new THREE.BoxGeometry(4.2, 3.2, 4.8), concreteMat);
            chunk.position.set(ri * (slabW * 0.18), 2.1 + Math.abs(ri % 2) * 1.4, -2.5);
            chunk.rotation.set(0.2 * ri, 0.18 * ri, -0.22 * ri);
            stationBlockGateGroup.add(chunk);
          }
          // Glowing red X blockade sign on the collapsed building wall
          [-1, 1].forEach((s) => {
            const xBar = new THREE.Mesh(new THREE.BoxGeometry(slabW * 0.62, 0.85, 0.55), redWarn);
            xBar.position.set(0, 4.8, -3.5);
            xBar.rotation.z = s * 0.36;
            stationBlockGateGroup!.add(xBar);
          });
          // Bright cyan reroute chevrons pointing straight onto the fallen skyscraper bridge!
          for (let ci = 0; ci < 4; ci++) {
            const arrow = new THREE.Mesh(new THREE.ConeGeometry(1.55, 3.6, 4), cyanGlow);
            arrow.position.set(-sc.side * (sBlock.halfWidth * 0.42) - sc.side * ci * 3.8, 3.2, -6.2 - ci * 2.4);
            arrow.rotation.z = sc.side * Math.PI * 0.5;
            stationBlockGateGroup.add(arrow);
          }
          this.group.add(stationBlockGateGroup);

          // Fallen 13-story skyscraper facade deck along the shortcut branch (appears on impact!)
          stationDeckGroup = new THREE.Group();
          stationDeckGroup.visible = false;
          const brSamples = sc.samples;
          for (let si = 1; si < brSamples.length - 1; si += 2) {
            const sm = brSamples[si];
            const seg = new THREE.Group();
            seg.position.set(sm.x, sm.y, sm.z);
            seg.rotation.order = 'YXZ';
            seg.rotation.y = Math.atan2(sm.tx, sm.tz);
            seg.rotation.x = -Math.asin(THREE.MathUtils.clamp(sm.ty, -0.5, 0.5));
            seg.rotation.z = -sm.bankAngle;
            const deckW = sc.halfWidth * 2.18;
            // Side-turned skyscraper slab underneath the wheels
            const bodySlab = new THREE.Mesh(new THREE.BoxGeometry(deckW + 2.6, 3.6, 9.8), concreteMat);
            bodySlab.position.y = -1.78;
            seg.add(bodySlab);
            // Warm lit skyscraper window strips along both fallen side flanks
            [-deckW * 0.5 - 1.35, deckW * 0.5 + 1.35].forEach((sx) => {
              const rail = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.65, 9.2), cyanGlow);
              rail.position.set(sx * 0.88, 0.42, 0);
              const winBand = new THREE.Mesh(new THREE.BoxGeometry(0.25, 1.3, 6.2), windowGlowMat);
              winBand.position.set(sx, -1.6, 0);
              const parapet = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.15, 9.6), rubbleMat);
              parapet.position.set(sx * 0.92, 0.15, 0);
              seg.add(rail, winBand, parapet);
            });
            // Subtle guiding amber/cyan floor edge markers
            if (si % 4 === 1) {
              const centerStrip = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.08, 4.2), amberWarn);
              centerStrip.position.y = 0.06;
              seg.add(centerStrip);
            }
            stationDeckGroup.add(seg);
          }
          this.group.add(stationDeckGroup);
        } else if (isLunarCollapse) {
          // Unique Luna-IX boss landmark: Giant Orbital Solar Relay & Communications Dish Tower!
          rig.overheadGroup.visible = false;
          rig.collapsedBridgeGroup.visible = false;
          rig.chargeBeacon.visible = false;

          const titaniumMat = new THREE.MeshStandardMaterial({
            color: 0xcbd5e1,
            metalness: 0.82,
            roughness: 0.28,
          });
          const darkTiMat = new THREE.MeshStandardMaterial({
            color: 0x334155,
            metalness: 0.72,
            roughness: 0.36,
          });
          const solarMat = new THREE.MeshStandardMaterial({
            color: 0x0c4a6e,
            emissive: 0x0284c7,
            emissiveIntensity: 0.45,
            metalness: 0.86,
            roughness: 0.18,
          });
          const goldFoilMat = new THREE.MeshStandardMaterial({
            color: 0xf59e0b,
            metalness: 0.9,
            roughness: 0.22,
          });
          const cyanGlow = new THREE.MeshBasicMaterial({ color: 0x22d3ee });
          const redWarn = new THREE.MeshBasicMaterial({ color: 0xff2244 });
          const amberWarn = new THREE.MeshBasicMaterial({ color: 0xf59e0b });

          const sBridgeMid = sc.samples[Math.floor(sc.samples.length * 0.55)] ?? sEntry;
          const basePos = new THREE.Vector3(
            sEntry.x + sEntry.nx * sc.side * (sEntry.halfWidth * 0.78) + sEntry.tx * 8,
            sEntry.y - 0.5,
            sEntry.z + sEntry.nz * sc.side * (sEntry.halfWidth * 0.78) + sEntry.tz * 8,
          );
          const dirYaw = Math.atan2(sBridgeMid.x - basePos.x, sBridgeMid.z - basePos.z);

          buildingPivotGroup = new THREE.Group();
          buildingPivotGroup.position.copy(basePos);
          buildingPivotGroup.rotation.order = 'YXZ';
          buildingPivotGroup.rotation.y = dirYaw;
          this.group.add(buildingPivotGroup);
          buildingStartPos = basePos.clone();

          const towerHeight = 76;
          collapseTopY = basePos.y + towerHeight;
          blastX = sEntry.x + sEntry.nx * sc.side * (sEntry.halfWidth * 0.35) + sEntry.tx * 16;
          blastY = sEntry.y + 11.0;
          blastZ = sEntry.z + sEntry.nz * sc.side * (sEntry.halfWidth * 0.35) + sEntry.tz * 16;

          // Octagonal armored anchor base + lower titanium blast collar
          const basePad = new THREE.Mesh(new THREE.CylinderGeometry(8.5, 11.5, 7.5, 8), darkTiMat);
          basePad.position.y = 3.75;
          const baseCollar = new THREE.Mesh(new THREE.CylinderGeometry(6.8, 7.8, 3.2, 8), goldFoilMat);
          baseCollar.position.y = 8.4;
          // Main tapered spine mast + 4 vertical truss pylons
          const coreMast = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 5.2, towerHeight - 8, 8), titaniumMat);
          coreMast.position.y = 42;
          buildingPivotGroup.add(basePad, baseCollar, coreMast);
          for (let pi = 0; pi < 4; pi++) {
            const ang = (pi * Math.PI) / 2 + Math.PI / 4;
            const pylon = new THREE.Mesh(new THREE.BoxGeometry(1.1, towerHeight - 14, 1.1), darkTiMat);
            pylon.position.set(Math.cos(ang) * 4.6, 38, Math.sin(ang) * 4.6);
            buildingPivotGroup.add(pylon);
          }
          // Pressurized mid-height orbital ring deck
          const habRing = new THREE.Mesh(new THREE.TorusGeometry(9.6, 1.65, 8, 24), titaniumMat);
          habRing.rotation.x = Math.PI / 2;
          habRing.position.y = 32;
          const habGlow = new THREE.Mesh(new THREE.TorusGeometry(9.6, 0.32, 6, 24), cyanGlow);
          habGlow.rotation.x = Math.PI / 2;
          habGlow.position.y = 32;
          buildingPivotGroup.add(habRing, habGlow);
          // Huge sweeping photovoltaic solar wing panels on left & right flanks
          [-1, 1].forEach((ws) => {
            const arm = new THREE.Mesh(new THREE.BoxGeometry(16, 1.2, 1.8), darkTiMat);
            arm.position.set(ws * 11.5, 48, 0);
            const wing = new THREE.Mesh(new THREE.BoxGeometry(18, 0.4, 11.5), solarMat);
            wing.position.set(ws * 18.5, 48, 0);
            wing.rotation.x = 0.25;
            const frame = new THREE.Mesh(new THREE.BoxGeometry(18.5, 0.55, 0.6), goldFoilMat);
            frame.position.set(ws * 18.5, 48, -5.8);
            buildingPivotGroup!.add(arm, wing, frame);
          });
          // Rotating upper twin golden parabolic dish array
          lunarDishGroup = new THREE.Group();
          lunarDishGroup.position.y = 66;
          [-1, 1].forEach((ds) => {
            const dish = new THREE.Mesh(
              new THREE.ConeGeometry(8.5, 4.2, 14, 1, true),
              goldFoilMat,
            );
            dish.position.set(ds * 8.2, 2.2, 0);
            dish.rotation.z = ds * -1.05;
            const horn = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 6.2, 6), titaniumMat);
            horn.position.set(ds * 10.6, 3.6, 0);
            horn.rotation.z = ds * -1.05;
            const tip = new THREE.Mesh(new THREE.SphereGeometry(0.85, 8, 6), cyanGlow);
            tip.position.set(ds * 13.0, 5.1, 0);
            lunarDishGroup!.add(dish, horn, tip);
          });
          const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 1.2, 12, 8), titaniumMat);
          spire.position.y = 8.5;
          const spireBeacon = new THREE.Mesh(new THREE.SphereGeometry(1.3, 8, 6), redWarn);
          spireBeacon.position.y = 14.8;
          lunarDishGroup.add(spire, spireBeacon);
          buildingPivotGroup.add(lunarDishGroup);

          // Demolition C4 charges wrapped around the base
          buildingBeacons = [];
          for (const cy of [4.2, 11.5, 22.0]) {
            for (const cx of [-7.5, 7.5]) {
              const beacon = new THREE.Mesh(
                new THREE.OctahedronGeometry(cy === 4.2 ? 1.45 : 1.05, 0),
                cy === 4.2 ? redWarn : amberWarn,
              );
              beacon.position.set(cx, cy, -8.8);
              buildingPivotGroup.add(beacon);
              buildingBeacons.push(beacon);
            }
          }

          // Titanium orbital bulkhead blockade revealed at impact
          stationBlockGateGroup = new THREE.Group();
          stationBlockGateGroup.visible = false;
          const sBlock = this.track.getSampleAtT(sc.tEntry + 0.008);
          stationBlockGateGroup.position.set(sBlock.x, sBlock.y, sBlock.z);
          stationBlockGateGroup.rotation.order = 'YXZ';
          stationBlockGateGroup.rotation.y = Math.atan2(sBlock.tx, sBlock.tz);
          stationBlockGateGroup.rotation.z = -sBlock.bankAngle;
          const slabW = sBlock.halfWidth * 2.15;
          const gateSlab = new THREE.Mesh(new THREE.BoxGeometry(slabW, 8.2, 5.8), darkTiMat);
          gateSlab.position.y = 4.1;
          const goldBand = new THREE.Mesh(new THREE.BoxGeometry(slabW + 0.8, 1.2, 6.2), goldFoilMat);
          goldBand.position.y = 7.4;
          stationBlockGateGroup.add(gateSlab, goldBand);
          [-1, 1].forEach((s) => {
            const xBar = new THREE.Mesh(new THREE.BoxGeometry(slabW * 0.6, 0.8, 0.55), redWarn);
            xBar.position.set(0, 4.4, -3.2);
            xBar.rotation.z = s * 0.36;
            stationBlockGateGroup!.add(xBar);
          });
          for (let ci = 0; ci < 4; ci++) {
            const arrow = new THREE.Mesh(new THREE.ConeGeometry(1.55, 3.6, 4), cyanGlow);
            arrow.position.set(-sc.side * (sBlock.halfWidth * 0.42) - sc.side * ci * 3.8, 3.2, -6.2 - ci * 2.4);
            arrow.rotation.z = sc.side * Math.PI * 0.5;
            stationBlockGateGroup.add(arrow);
          }
          this.group.add(stationBlockGateGroup);

          // Fallen golden-solar & titanium corridor bridge along the lunar detour!
          stationDeckGroup = new THREE.Group();
          stationDeckGroup.visible = false;
          for (let si = 1; si < sc.samples.length - 1; si += 2) {
            const sm = sc.samples[si];
            const seg = new THREE.Group();
            seg.position.set(sm.x, sm.y, sm.z);
            seg.rotation.order = 'YXZ';
            seg.rotation.y = Math.atan2(sm.tx, sm.tz);
            seg.rotation.x = -Math.asin(THREE.MathUtils.clamp(sm.ty, -0.5, 0.5));
            seg.rotation.z = -sm.bankAngle;
            const deckW = sc.halfWidth * 2.15;
            const slab = new THREE.Mesh(new THREE.BoxGeometry(deckW + 2.4, 2.8, 9.8), darkTiMat);
            slab.position.y = -1.38;
            seg.add(slab);
            [-deckW * 0.5 - 1.2, deckW * 0.5 + 1.2].forEach((sx) => {
              const rail = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.65, 9.2), cyanGlow);
              rail.position.set(sx * 0.88, 0.42, 0);
              const solarStrip = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.5, 8.6), solarMat);
              solarStrip.position.set(sx, -0.4, 0);
              const foilTrim = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.85, 9.4), goldFoilMat);
              foilTrim.position.set(sx * 0.94, 0.05, 0);
              seg.add(rail, solarStrip, foilTrim);
            });
            stationDeckGroup.add(seg);
          }
          this.group.add(stationDeckGroup);
        } else if (isMarsCollapse) {
          // Unique Ares IV boss landmark: Colossal Martian Volcanic Basalt Cliff Monolith with Molten Magma Faults!
          rig.overheadGroup.visible = false;
          rig.collapsedBridgeGroup.visible = false;
          rig.chargeBeacon.visible = false;

          const basaltMat = new THREE.MeshStandardMaterial({
            color: 0x2b1d1b,
            roughness: 0.92,
            metalness: 0.14,
            flatShading: true,
          });
          const rustRockMat = new THREE.MeshStandardMaterial({
            color: 0x7c2d12,
            roughness: 0.86,
            metalness: 0.1,
            flatShading: true,
          });
          const gantryMat = new THREE.MeshStandardMaterial({
            color: 0x475569,
            roughness: 0.48,
            metalness: 0.72,
          });
          const magmaMat = new THREE.MeshBasicMaterial({ color: 0xff5a1f });
          const cyanGlow = new THREE.MeshBasicMaterial({ color: 0x22d3ee });
          const redWarn = new THREE.MeshBasicMaterial({ color: 0xff2244 });
          const amberWarn = new THREE.MeshBasicMaterial({ color: 0xf59e0b });

          const sBridgeMid = sc.samples[Math.floor(sc.samples.length * 0.55)] ?? sEntry;
          const basePos = new THREE.Vector3(
            sEntry.x + sEntry.nx * sc.side * (sEntry.halfWidth * 0.8) + sEntry.tx * 8,
            sEntry.y - 0.6,
            sEntry.z + sEntry.nz * sc.side * (sEntry.halfWidth * 0.8) + sEntry.tz * 8,
          );
          const dirYaw = Math.atan2(sBridgeMid.x - basePos.x, sBridgeMid.z - basePos.z);

          buildingPivotGroup = new THREE.Group();
          buildingPivotGroup.position.copy(basePos);
          buildingPivotGroup.rotation.order = 'YXZ';
          buildingPivotGroup.rotation.y = dirYaw;
          this.group.add(buildingPivotGroup);
          buildingStartPos = basePos.clone();

          const cliffHeight = 78;
          collapseTopY = basePos.y + cliffHeight;
          blastX = sEntry.x + sEntry.nx * sc.side * (sEntry.halfWidth * 0.35) + sEntry.tx * 16;
          blastY = sEntry.y + 11.0;
          blastZ = sEntry.z + sEntry.nz * sc.side * (sEntry.halfWidth * 0.35) + sEntry.tz * 16;

          // Multi-tiered jagged basalt & iron-oxide rock spire
          const rockTiers: Array<{ rTop: number; rBot: number; h: number; y: number; offX: number; mat: THREE.Material }> = [
            { rTop: 11.5, rBot: 14.5, h: 22, y: 11, offX: 0, mat: basaltMat },
            { rTop: 9.8, rBot: 12.2, h: 22, y: 31, offX: -1.1, mat: rustRockMat },
            { rTop: 7.4, rBot: 10.2, h: 20, y: 50, offX: 0.9, mat: basaltMat },
            { rTop: 3.2, rBot: 7.8, h: 18, y: 68, offX: -0.5, mat: rustRockMat },
          ];
          rockTiers.forEach((tier, ti) => {
            const m = new THREE.Mesh(
              new THREE.CylinderGeometry(tier.rTop, tier.rBot, tier.h, 7),
              tier.mat,
            );
            m.position.set(tier.offX, tier.y, 0);
            m.rotation.y = ti * 0.65;
            buildingPivotGroup!.add(m);
          });
          // Glowing molten magma fault fissures cutting up the cliff face
          for (let fi = 0; fi < 4; fi++) {
            const fissure = new THREE.Mesh(new THREE.BoxGeometry(1.15, 16 + fi * 4, 2.2), magmaMat);
            fissure.position.set((fi - 1.5) * 3.8, 12 + fi * 13, -9.8 + fi * 0.9);
            fissure.rotation.z = (fi % 2 === 0 ? 1 : -1) * 0.22;
            buildingPivotGroup.add(fissure);
          }
          // Heavy steel industrial mining brace collars bolted around the monolith
          for (const cy of [18, 42]) {
            const ring = new THREE.Mesh(new THREE.TorusGeometry(12.2 - cy * 0.06, 1.05, 6, 8), gantryMat);
            ring.rotation.x = Math.PI / 2;
            ring.position.y = cy;
            buildingPivotGroup.add(ring);
          }

          // Demolition charges wedged into the molten fault line
          buildingBeacons = [];
          for (const cy of [4.8, 12.5, 24.0]) {
            for (const cx of [-8.8, 8.8]) {
              const beacon = new THREE.Mesh(
                new THREE.OctahedronGeometry(cy === 4.8 ? 1.5 : 1.1, 0),
                cy === 4.8 ? redWarn : amberWarn,
              );
              beacon.position.set(cx, cy, -11.5);
              buildingPivotGroup.add(beacon);
              buildingBeacons.push(beacon);
            }
          }

          // Jagged fallen boulder & magma slab blockade across the main road (revealed at impact!)
          stationBlockGateGroup = new THREE.Group();
          stationBlockGateGroup.visible = false;
          const sBlock = this.track.getSampleAtT(sc.tEntry + 0.008);
          stationBlockGateGroup.position.set(sBlock.x, sBlock.y, sBlock.z);
          stationBlockGateGroup.rotation.order = 'YXZ';
          stationBlockGateGroup.rotation.y = Math.atan2(sBlock.tx, sBlock.tz);
          stationBlockGateGroup.rotation.z = -sBlock.bankAngle;
          const slabW = sBlock.halfWidth * 2.15;
          const wallBase = new THREE.Mesh(new THREE.BoxGeometry(slabW, 7.6, 6.4), basaltMat);
          wallBase.position.y = 3.8;
          stationBlockGateGroup.add(wallBase);
          for (let bi = -2; bi <= 2; bi++) {
            const boulder = new THREE.Mesh(
              new THREE.DodecahedronGeometry(3.4 + (bi % 2 === 0 ? 0.9 : 0), 0),
              bi % 2 === 0 ? rustRockMat : basaltMat,
            );
            boulder.position.set(bi * (slabW * 0.19), 2.8 + Math.abs(bi % 2) * 1.5, -2.4);
            stationBlockGateGroup.add(boulder);
          }
          const magmaCrack = new THREE.Mesh(new THREE.BoxGeometry(slabW * 0.85, 0.7, 6.6), magmaMat);
          magmaCrack.position.y = 1.6;
          stationBlockGateGroup.add(magmaCrack);
          [-1, 1].forEach((s) => {
            const xBar = new THREE.Mesh(new THREE.BoxGeometry(slabW * 0.6, 0.85, 0.55), redWarn);
            xBar.position.set(0, 4.8, -3.7);
            xBar.rotation.z = s * 0.36;
            stationBlockGateGroup!.add(xBar);
          });
          for (let ci = 0; ci < 4; ci++) {
            const arrow = new THREE.Mesh(new THREE.ConeGeometry(1.55, 3.6, 4), cyanGlow);
            arrow.position.set(-sc.side * (sBlock.halfWidth * 0.42) - sc.side * ci * 3.8, 3.2, -6.2 - ci * 2.4);
            arrow.rotation.z = sc.side * Math.PI * 0.5;
            stationBlockGateGroup.add(arrow);
          }
          this.group.add(stationBlockGateGroup);

          // Hardened basalt & magma-lit rock bridge revealed along the caldera detour!
          stationDeckGroup = new THREE.Group();
          stationDeckGroup.visible = false;
          for (let si = 1; si < sc.samples.length - 1; si += 2) {
            const sm = sc.samples[si];
            const seg = new THREE.Group();
            seg.position.set(sm.x, sm.y, sm.z);
            seg.rotation.order = 'YXZ';
            seg.rotation.y = Math.atan2(sm.tx, sm.tz);
            seg.rotation.x = -Math.asin(THREE.MathUtils.clamp(sm.ty, -0.5, 0.5));
            seg.rotation.z = -sm.bankAngle;
            const deckW = sc.halfWidth * 2.18;
            const rockSlab = new THREE.Mesh(new THREE.BoxGeometry(deckW + 3.2, 3.8, 10.2), basaltMat);
            rockSlab.position.y = -1.85;
            seg.add(rockSlab);
            [-deckW * 0.5 - 1.35, deckW * 0.5 + 1.35].forEach((sx) => {
              const rail = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.65, 9.2), cyanGlow);
              rail.position.set(sx * 0.88, 0.42, 0);
              const lavaVein = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.9, 8.2), magmaMat);
              lavaVein.position.set(sx, -1.2, 0);
              const ridge = new THREE.Mesh(new THREE.BoxGeometry(1.3, 1.35, 9.6), rustRockMat);
              ridge.position.set(sx * 0.94, 0.2, 0);
              seg.add(rail, lavaVein, ridge);
            });
            stationDeckGroup.add(seg);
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
          blastX,
          blastY,
          blastZ,
          approachTx: sEntry.tx,
          approachTz: sEntry.tz,
          detonated: false,
          detonatedTimer: 0,
          root: rig.root,
          overpassRig: rig,
          isStationCollapse,
          isBuildingCollapse,
          isLunarCollapse,
          isMarsCollapse,
          isMajorCollapse,
          stationHoverGroup,
          stationRingMesh,
          stationFallProgress: 0,
          stationBlockGateGroup,
          stationDeckGroup,
          buildingPivotGroup,
          buildingBeacons,
          buildingStartPos,
          lunarDishGroup,
          collapseStageMask: 0,
          collapseTopY,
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
  ): { id: string; kind: 'hangar' | 'overpass'; dist: number; targetKind: 'vehicle' | 'chopper' | 'station' | 'building' | 'lunar_tower' | 'mars_cliff' } | null {
    let best: { id: string; kind: 'hangar' | 'overpass'; dist: number; targetKind: 'vehicle' | 'chopper' | 'station' | 'building' | 'lunar_tower' | 'mars_cliff' } | null = null;
    for (const rc of this.routeChangers) {
      if (rc.detonated) continue;
      const toX = rc.triggerX - px;
      const toZ = rc.triggerZ - pz;
      const dist = Math.hypot(toX, toZ);
      const maxRange = rc.isMajorCollapse ? 150 : 64;
      if (dist > maxRange) continue;

      // Require major collapses to be ahead of the player so the cutscene plays directly in front of them
      if (rc.isMajorCollapse) {
        const fwdDot = toX * rc.approachTx + toZ * rc.approachTz;
        if (fwdDot < -12) continue;
      }

      // Check if an active hostile/police chopper is near the collapsing structure
      const chopperBlastRadius = rc.isMajorCollapse ? 115 : 82;
      const chopperInRange =
        !!activeChopper &&
        !activeChopper.friendly &&
        rc.kind === 'overpass' &&
        Math.hypot(activeChopper.x - rc.blastX, activeChopper.z - rc.blastZ) <= chopperBlastRadius;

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

      // Only show [E] prompt when a real target is present (or on major collapsing landmarks!)
      if (!chopperInRange && !vehicleInRange && !rc.isMajorCollapse) continue;

      const targetKind: 'vehicle' | 'chopper' | 'station' | 'building' | 'lunar_tower' | 'mars_cliff' = chopperInRange
        ? 'chopper'
        : rc.isBuildingCollapse
        ? 'building'
        : rc.isLunarCollapse
        ? 'lunar_tower'
        : rc.isMarsCollapse
        ? 'mars_cliff'
        : rc.isStationCollapse
        ? 'station'
        : 'vehicle';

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
    let bestDist = Infinity;
    for (const rc of this.routeChangers) {
      if (rc.detonated) continue;
      const toX = rc.triggerX - px;
      const toZ = rc.triggerZ - pz;
      const d = Math.hypot(toX, toZ);
      const maxRange = rc.isMajorCollapse ? 155 : 70;
      if (d > maxRange) continue;
      // Don't hijack [E] weapon fire if the structure is already behind the player!
      const fwdDot = toX * rc.approachTx + toZ * rc.approachTz;
      if (fwdDot < -12) continue;
      if (d < bestDist) {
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
    rc.collapseStageMask = 0;
    this.track.unlockRouteChangerBranch(rc.id);

    if (rc.hangarRig) {
      rc.hangarRig.intactGateGroup.visible = false;
      rc.hangarRig.breachedWreckGroup.visible = true;
    }
    if (rc.overpassRig && !rc.isBuildingCollapse && !rc.isLunarCollapse && !rc.isMarsCollapse) {
      rc.overpassRig.overheadGroup.visible = false;
      rc.overpassRig.collapsedBridgeGroup.visible = true;
    }
    // For major collapses across all 4 boss planets, delay revealing
    // the blockade gate and drivable collapsed road until the slam impact!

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

    // Major boss collapse guarantees destroying a nearby hostile/police chopper inside the cutscene!
    // Regular overpasses on every track have a thrilling 60% takedown roll inside the takedown cutscene.
    let chopperResult: 'none' | 'destroyed' | 'missed' = 'none';
    const chopperRadius = rc.isMajorCollapse ? 120 : 96;
    if (
      activeChopper &&
      !activeChopper.friendly &&
      rc.kind === 'overpass' &&
      Math.hypot(activeChopper.x - rc.blastX, activeChopper.z - rc.blastZ) <= chopperRadius
    ) {
      chopperResult = rc.isMajorCollapse || Math.random() < 0.6 ? 'destroyed' : 'missed';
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
    realDt = dt,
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
        if (rc.overpassRig && !rc.isBuildingCollapse && !rc.isLunarCollapse && !rc.isMarsCollapse) {
          rc.overpassRig.chargeBeacon.rotation.y += dt * 3.2;
          rc.overpassRig.chargeBeacon.scale.setScalar(pulse);
        }
        if (rc.lunarDishGroup) {
          rc.lunarDishGroup.rotation.y += dt * 0.55;
        }
        if (rc.buildingBeacons) {
          const fastPulse = 0.85 + Math.sin(elapsed * 9.0) * 0.35;
          for (const b of rc.buildingBeacons) {
            b.rotation.y += dt * 4.0;
            b.scale.setScalar(fastPulse);
          }
        }
      } else {
        rc.detonatedTimer += realDt;
      }

      // Animate the Stage 33 Orbital Space Station hovering & crashing across the main road on detonation!
      if (rc.isStationCollapse && rc.stationHoverGroup) {
        if (rc.stationRingMesh) {
          rc.stationRingMesh.rotation.z += dt * (rc.detonated ? 0.35 : 0.9);
        }
        if (rc.detonated && (rc.stationFallProgress ?? 0) < 1) {
          // Real-time progress synced cleanly with the 4.0s forward-zoom collapse cutscene
          const delay = 0.55;
          const fallDur = 1.75;
          const p = THREE.MathUtils.clamp((rc.detonatedTimer - delay) / fallDur, 0, 1);
          rc.stationFallProgress = p;
          const ease = p * p;
          const sMidMain = this.track.getSampleAtT((rc.branch.tEntry + rc.branch.tExit) * 0.5);
          const startX = sMidMain.x + sMidMain.nx * (-rc.side) * 32;
          const startY = sMidMain.y + 42;
          const startZ = sMidMain.z + sMidMain.nz * (-rc.side) * 32;
          const curX = THREE.MathUtils.lerp(startX, sMidMain.x, ease);
          const curY = THREE.MathUtils.lerp(startY, sMidMain.y + 5.5, ease);
          const curZ = THREE.MathUtils.lerp(startZ, sMidMain.z, ease);
          rc.stationHoverGroup.position.set(curX, curY, curZ);
          rc.stationHoverGroup.rotation.z = ease * rc.side * 0.42;
          rc.stationHoverGroup.rotation.x = ease * 0.16;

          const mask = rc.collapseStageMask ?? 0;
          if ((mask & 1) === 0 && rc.detonatedTimer >= 0.35) {
            rc.collapseStageMask = mask | 1;
            callbacks.onCollapseStage?.(rc, 'blast', curX, curY, curZ);
          } else if ((mask & 2) === 0 && p >= 0.38) {
            rc.collapseStageMask = mask | 2;
            callbacks.onCollapseStage?.(rc, 'blast', curX, curY - 4, curZ);
          }
          if ((rc.collapseStageMask ?? 0) < 4 && p >= 0.72) {
            rc.collapseStageMask = (rc.collapseStageMask ?? 0) | 4;
            if (rc.stationBlockGateGroup) rc.stationBlockGateGroup.visible = true;
            if (rc.stationDeckGroup) rc.stationDeckGroup.visible = true;
            this.track.revealShortcutMesh(rc.id);
            callbacks.onCollapseStage?.(rc, 'impact', sMidMain.x, sMidMain.y + 4, sMidMain.z);
          }
          if (p >= 1) {
            callbacks.onImpactSparks(sMidMain.x, sMidMain.y + 2, sMidMain.z, 0, 0, 32);
          }
        }
      }

      // Animate all toppling landmark collapses (Terra 13-story GLB skyscraper, Luna-IX solar relay, Ares IV basalt cliff)!
      if ((rc.isBuildingCollapse || rc.isLunarCollapse || rc.isMarsCollapse) && rc.buildingPivotGroup && rc.buildingStartPos) {
        if (rc.detonated && (rc.stationFallProgress ?? 0) < 1) {
          const delay = 0.55;
          const fallDur = 1.85;
          const p = THREE.MathUtils.clamp((rc.detonatedTimer - delay) / fallDur, 0, 1);
          rc.stationFallProgress = p;
          const ease = Math.pow(p, 2.25);

          // Subtle pre-fall structural tremor while base demolition charges blast
          const quake = p < 0.25 ? (1 - p / 0.25) * 0.45 : 0;
          const shakeX = Math.sin(elapsed * 42) * quake;
          const shakeZ = Math.cos(elapsed * 37) * quake;
          // Sink gently so fallen facade / mast / cliff rests cleanly beneath the drivable bridge surface
          const sinkDepth = rc.isLunarCollapse ? 6.5 : 11.5;
          rc.buildingPivotGroup.position.set(
            rc.buildingStartPos.x + shakeX,
            rc.buildingStartPos.y - ease * sinkDepth,
            rc.buildingStartPos.z + shakeZ,
          );
          // Rotate +X so local +Y (top) topples straight toward local +Z (across the shortcut span!)
          rc.buildingPivotGroup.rotation.x = ease * (Math.PI * 0.5);

          const mask = rc.collapseStageMask ?? 0;
          if ((mask & 1) === 0 && rc.detonatedTimer >= 0.22) {
            rc.collapseStageMask = mask | 1;
            callbacks.onCollapseStage?.(rc, 'blast', rc.buildingStartPos.x, rc.buildingStartPos.y + 8, rc.buildingStartPos.z);
          } else if ((mask & 2) === 0 && p >= 0.28) {
            rc.collapseStageMask = mask | 2;
            callbacks.onCollapseStage?.(rc, 'blast', rc.buildingStartPos.x, rc.buildingStartPos.y + 24, rc.buildingStartPos.z);
          }
          if ((rc.collapseStageMask ?? 0) < 4 && p >= 0.72) {
            rc.collapseStageMask = (rc.collapseStageMask ?? 0) | 4;
            if (rc.buildingBeacons) {
              for (const b of rc.buildingBeacons) b.visible = false;
            }
            if (rc.stationBlockGateGroup) rc.stationBlockGateGroup.visible = true;
            if (rc.stationDeckGroup) rc.stationDeckGroup.visible = true;
            this.track.revealShortcutMesh(rc.id);
            const sMid = rc.branch.samples[Math.floor(rc.branch.samples.length * 0.45)];
            callbacks.onCollapseStage?.(rc, 'impact', sMid.x, sMid.y + 3.5, sMid.z);
          }
          if (p >= 1) {
            const sEnd = rc.branch.samples[Math.floor(rc.branch.samples.length * 0.65)];
            callbacks.onImpactSparks(sEnd.x, sEnd.y + 1.5, sEnd.z, 0, 0, 36);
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
