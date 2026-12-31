import * as THREE from 'three';
import { ProceduralTextures } from './textures';

export type CollapsingState = 'intact' | 'critical' | 'collapsed';

export interface CollapsingSegmentSpec {
  id: string;
  tStart: number;
  tEnd: number;
  tCenter: number;
  x: number;
  y: number;
  z: number;
  tx: number;
  ty: number;
  tz: number;
  nx: number;
  nz: number;
  bankAngle: number;
  width: number;
  length: number;
  corners: {
    startLeft: [number, number, number];
    startRight: [number, number, number];
    endLeft: [number, number, number];
    endRight: [number, number, number];
  };
}

const MAX_COLLAPSE_DEBRIS = 48;
const _collapseDebrisDummy = new THREE.Object3D();

interface DebrisChunk {
  active: boolean;
  x: number;
  y: number;
  z: number;
  sx: number;
  sy: number;
  sz: number;
  rx: number;
  ry: number;
  rz: number;
  vx: number;
  vy: number;
  vz: number;
  vrx: number;
  vry: number;
  vrz: number;
  life: number;
}

function isTInWrapRange(t: number, start: number, end: number): boolean {
  if (start <= end) {
    return t >= start && t <= end;
  }
  return t >= start || t <= end;
}

export class CollapsingTrackSegment {
  public readonly spec: CollapsingSegmentSpec;
  public readonly group: THREE.Group;
  public state: CollapsingState = 'intact';

  private deckMesh: THREE.Mesh;
  private deckMat: THREE.MeshStandardMaterial;
  private underBeamMesh: THREE.Mesh;
  private beamMat: THREE.MeshStandardMaterial;
  private ownedGeos: THREE.BufferGeometry[] = [];

  private stateTimer = 0;
  private respawnTimer = 0;
  private fallVy = 0;
  private fallRotVelX = 0;
  private fallRotVelZ = 0;
  private sinkY = 0;
  private warningTriggeredByPlayer = false;

  constructor(spec: CollapsingSegmentSpec, textures: ProceduralTextures) {
    this.spec = spec;
    this.group = new THREE.Group();
    this.group.position.set(spec.x, spec.y, spec.z);

    // Build custom prism slab directly from world corners converted into local coordinates
    // around (spec.x, spec.y, spec.z) so it aligns seamlessly with curved/banked bridge edges.
    const sl = spec.corners.startLeft;
    const sr = spec.corners.startRight;
    const el = spec.corners.endLeft;
    const er = spec.corners.endRight;
    const thick = 0.72;

    const topVerts: [number, number, number][] = [
      [sl[0] - spec.x, sl[1] - spec.y + 0.015, sl[2] - spec.z], // 0: start-left top
      [sr[0] - spec.x, sr[1] - spec.y + 0.015, sr[2] - spec.z], // 1: start-right top
      [er[0] - spec.x, er[1] - spec.y + 0.015, er[2] - spec.z], // 2: end-right top
      [el[0] - spec.x, el[1] - spec.y + 0.015, el[2] - spec.z], // 3: end-left top
    ];
    const botVerts: [number, number, number][] = topVerts.map(([vx, vy, vz]) => [
      vx,
      vy - thick,
      vz,
    ]);

    const positions: number[] = [];
    const uvs: number[] = [];
    const indices: number[] = [];

    const pushQuad = (
      a: [number, number, number],
      b: [number, number, number],
      c: [number, number, number],
      d: [number, number, number],
      uvScaleX = 1,
      uvScaleY = 1,
    ) => {
      const base = positions.length / 3;
      positions.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2], d[0], d[1], d[2]);
      uvs.push(0, 0, uvScaleX, 0, uvScaleX, uvScaleY, 0, uvScaleY);
      indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
    };

    // Top deck (flipped order so normal points +Y)
    pushQuad(topVerts[0], topVerts[3], topVerts[2], topVerts[1], 1, 1);
    // Bottom face
    pushQuad(botVerts[0], botVerts[1], botVerts[2], botVerts[3], 1, 1);
    // Start edge face
    pushQuad(topVerts[0], topVerts[1], botVerts[1], botVerts[0], 1, 0.25);
    // End edge face
    pushQuad(topVerts[2], topVerts[3], botVerts[3], botVerts[2], 1, 0.25);
    // Left edge face
    pushQuad(topVerts[3], topVerts[0], botVerts[0], botVerts[3], 1, 0.25);
    // Right edge face
    pushQuad(topVerts[1], topVerts[2], botVerts[2], botVerts[1], 1, 0.25);

    const slabGeo = new THREE.BufferGeometry();
    slabGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    slabGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    slabGeo.setIndex(indices);
    slabGeo.computeVertexNormals();
    this.ownedGeos.push(slabGeo);

    this.deckMat = new THREE.MeshStandardMaterial({
      map: textures.crackedDeck,
      bumpMap: textures.trackRoadBump,
      bumpScale: 0.14,
      emissive: new THREE.Color('#ff5511'),
      emissiveMap: textures.crackedDeckEmissive,
      emissiveIntensity: 0.24,
      roughness: 0.85,
      metalness: 0.14,
    });

    this.deckMesh = new THREE.Mesh(slabGeo, this.deckMat);
    this.deckMesh.castShadow = true;
    this.deckMesh.receiveShadow = true;
    this.group.add(this.deckMesh);

    // Underside broken steel girders & warning underside ribs
    const girderGeo = new THREE.BoxGeometry(spec.width * 0.92, 0.34, spec.length * 0.84);
    this.ownedGeos.push(girderGeo);
    this.beamMat = new THREE.MeshStandardMaterial({
      color: '#1e293b',
      roughness: 0.65,
      metalness: 0.55,
      emissive: new THREE.Color('#ff4500'),
      emissiveIntensity: 0.12,
    });
    this.underBeamMesh = new THREE.Mesh(girderGeo, this.beamMat);
    const heading = Math.atan2(spec.tx, spec.tz);
    this.underBeamMesh.rotation.order = 'YXZ';
    this.underBeamMesh.rotation.y = heading;
    this.underBeamMesh.rotation.z = -spec.bankAngle;
    this.underBeamMesh.position.set(0, -thick - 0.16, 0);
    this.group.add(this.underBeamMesh);
  }

  public triggerCrack(byPlayer: boolean, immediateCollapse = false): {
    justCracked: boolean;
    justCollapsed: boolean;
  } {
    let justCracked = false;
    let justCollapsed = false;

    if (this.state === 'intact') {
      if (immediateCollapse) {
        this.enterCollapsedState();
        justCollapsed = true;
      } else {
        this.state = 'critical';
        this.stateTimer = 0.44;
        this.sinkY = -0.18;
        this.warningTriggeredByPlayer = byPlayer;
        justCracked = true;
      }
    } else if (this.state === 'critical' && immediateCollapse) {
      this.enterCollapsedState();
      justCollapsed = true;
    }

    return { justCracked, justCollapsed };
  }

  private enterCollapsedState(): void {
    this.state = 'collapsed';
    this.stateTimer = 0;
    this.respawnTimer = 8.5;
    this.fallVy = -3.8;
    this.fallRotVelX = (Math.random() - 0.5) * 1.45;
    this.fallRotVelZ = (Math.random() - 0.5) * 1.85;
  }

  public reset(): void {
    this.state = 'intact';
    this.stateTimer = 0;
    this.respawnTimer = 0;
    this.fallVy = 0;
    this.sinkY = 0;
    this.warningTriggeredByPlayer = false;
    this.group.visible = true;
    this.group.position.set(this.spec.x, this.spec.y, this.spec.z);
    this.group.rotation.set(0, 0, 0);
    this.deckMat.emissiveIntensity = 0.24;
    this.beamMat.emissiveIntensity = 0.12;
  }

  public update(
    dt: number,
    elapsed: number,
    spawnDebris: (x: number, y: number, z: number, count: number) => void,
  ): { collapsedNow: boolean; playerTriggered: boolean } {
    let collapsedNow = false;
    const playerTriggered = this.warningTriggeredByPlayer;

    if (this.state === 'intact') {
      this.deckMat.emissiveIntensity = 0.2 + Math.sin(elapsed * 3.5) * 0.05;
      return { collapsedNow: false, playerTriggered: false };
    }

    if (this.state === 'critical') {
      this.stateTimer -= dt;
      const shakeX = (Math.random() - 0.5) * 0.22;
      const shakeZ = (Math.random() - 0.5) * 0.22;
      this.group.position.set(this.spec.x + shakeX, this.spec.y + this.sinkY, this.spec.z + shakeZ);
      this.group.rotation.set((Math.random() - 0.5) * 0.03, 0, (Math.random() - 0.5) * 0.035);
      this.deckMat.emissiveIntensity = 0.95 + Math.sin(elapsed * 38) * 0.35;
      this.beamMat.emissiveIntensity = 0.75;

      if (this.stateTimer <= 0) {
        this.enterCollapsedState();
        spawnDebris(this.spec.x, this.spec.y, this.spec.z, 12);
        collapsedNow = true;
      }
      return { collapsedNow, playerTriggered };
    }

    // state === 'collapsed'
    this.respawnTimer -= dt;
    this.fallVy -= 28 * dt;
    this.group.position.y += this.fallVy * dt;
    this.group.rotation.x += this.fallRotVelX * dt;
    this.group.rotation.z += this.fallRotVelZ * dt;

    if (this.group.position.y < this.spec.y - 38) {
      this.group.visible = false;
    }

    if (this.respawnTimer <= 0) {
      this.reset();
    }

    return { collapsedNow: false, playerTriggered };
  }

  public dispose(): void {
    for (const g of this.ownedGeos) {
      g.dispose();
    }
    this.deckMat.dispose();
    this.beamMat.dispose();
  }
}

export class CollapsingTrackManager {
  public readonly group = new THREE.Group();
  public readonly segments: CollapsingTrackSegment[] = [];

  private debrisChunks: DebrisChunk[] = [];
  private debrisCursor = 0;
  private debrisMesh: THREE.InstancedMesh;
  private sharedDebrisGeo: THREE.BoxGeometry;
  private sharedDebrisMat: THREE.MeshStandardMaterial;

  constructor(specs: CollapsingSegmentSpec[], textures: ProceduralTextures) {
    this.sharedDebrisGeo = new THREE.BoxGeometry(0.95, 0.42, 0.95);
    this.sharedDebrisMat = new THREE.MeshStandardMaterial({
      map: textures.crackedDeck,
      color: '#475569',
      roughness: 0.88,
      metalness: 0.15,
    });
    this.debrisMesh = new THREE.InstancedMesh(
      this.sharedDebrisGeo,
      this.sharedDebrisMat,
      MAX_COLLAPSE_DEBRIS,
    );
    this.debrisMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.debrisMesh.frustumCulled = false;
    _collapseDebrisDummy.position.set(0, -9999, 0);
    _collapseDebrisDummy.scale.set(0, 0, 0);
    _collapseDebrisDummy.updateMatrix();
    for (let i = 0; i < MAX_COLLAPSE_DEBRIS; i++) {
      this.debrisMesh.setMatrixAt(i, _collapseDebrisDummy.matrix);
      this.debrisChunks.push({
        active: false,
        x: 0,
        y: -9999,
        z: 0,
        sx: 1,
        sy: 1,
        sz: 1,
        rx: 0,
        ry: 0,
        rz: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        vrx: 0,
        vry: 0,
        vrz: 0,
        life: 0,
      });
    }
    this.debrisMesh.instanceMatrix.needsUpdate = true;
    this.group.add(this.debrisMesh);

    for (const spec of specs) {
      const seg = new CollapsingTrackSegment(spec, textures);
      this.segments.push(seg);
      this.group.add(seg.group);
    }
  }

  public getStateAtT(t: number): CollapsingState | null {
    for (let i = 0; i < this.segments.length; i++) {
      const s = this.segments[i];
      if (isTInWrapRange(t, s.spec.tStart, s.spec.tEnd)) {
        return s.state;
      }
    }
    return null;
  }

  public findUpcomingSegment(t: number, maxLookaheadT = 0.055): CollapsingTrackSegment | null {
    for (let i = 0; i < this.segments.length; i++) {
      const s = this.segments[i];
      const dt = (s.spec.tCenter - t + 1) % 1;
      if (dt >= 0 && dt <= maxLookaheadT) {
        return s;
      }
    }
    return null;
  }

  public checkCarInteraction(
    t: number,
    y: number,
    speed: number,
    isBoosting: boolean,
    onMainTrack: boolean,
    isPlayer: boolean,
  ): {
    inCollapsedAbyss: boolean;
    surfaceOffsetY: number;
    justCracked: boolean;
    justCollapsed: boolean;
    segment: CollapsingTrackSegment | null;
  } {
    if (!onMainTrack) {
      return {
        inCollapsedAbyss: false,
        surfaceOffsetY: 0,
        justCracked: false,
        justCollapsed: false,
        segment: null,
      };
    }

    for (let i = 0; i < this.segments.length; i++) {
      const seg = this.segments[i];
      if (!isTInWrapRange(t, seg.spec.tStart, seg.spec.tEnd)) continue;

      if (seg.state === 'collapsed') {
        // Nitro-boosting or ultra-high-speed cars near surface skim over the gap lip; slower cars plunge!
        const skimSafe = isBoosting && speed >= 34 && y >= seg.spec.y - 0.55;
        return {
          inCollapsedAbyss: !skimSafe,
          surfaceOffsetY: skimSafe ? 0 : -28,
          justCracked: false,
          justCollapsed: false,
          segment: seg,
        };
      }

      // Only trigger deck cracking if car wheels are physically on/near deck height
      if (y <= seg.spec.y + 1.15) {
        if (seg.state === 'intact') {
          const { justCracked, justCollapsed } = seg.triggerCrack(isPlayer, false);
          if (justCracked) {
            this.spawnDebris(seg.spec.x, seg.spec.y, seg.spec.z, 5);
          }
          return {
            inCollapsedAbyss: false,
            surfaceOffsetY: -0.18,
            justCracked,
            justCollapsed,
            segment: seg,
          };
        }

        // Already 'critical': heavy/slow vehicles below boost speed can push it into immediate collapse unless Nitro-boosting!
        if (!isBoosting && speed < 24) {
          const { justCracked, justCollapsed } = seg.triggerCrack(isPlayer, true);
          if (justCollapsed) {
            this.spawnDebris(seg.spec.x, seg.spec.y, seg.spec.z, 12);
          }
          return {
            inCollapsedAbyss: true,
            surfaceOffsetY: -28,
            justCracked,
            justCollapsed,
            segment: seg,
          };
        }

        return {
          inCollapsedAbyss: false,
          surfaceOffsetY: -0.18,
          justCracked: false,
          justCollapsed: false,
          segment: seg,
        };
      }

      return {
        inCollapsedAbyss: false,
        surfaceOffsetY: seg.state === 'critical' ? -0.18 : 0,
        justCracked: false,
        justCollapsed: false,
        segment: seg,
      };
    }

    return {
      inCollapsedAbyss: false,
      surfaceOffsetY: 0,
      justCracked: false,
      justCollapsed: false,
      segment: null,
    };
  }

  public damageNear(x: number, y: number, z: number, radius: number): boolean {
    let affected = false;
    const maxDistSq = radius * radius;
    for (let i = 0; i < this.segments.length; i++) {
      const seg = this.segments[i];
      if (seg.state === 'collapsed') continue;
      const dx = seg.spec.x - x;
      const dy = seg.spec.y - y;
      const dz = seg.spec.z - z;
      if (dx * dx + dy * dy + dz * dz <= maxDistSq + (seg.spec.length * 0.5) ** 2) {
        const res = seg.triggerCrack(false, seg.state === 'critical');
        if (res.justCracked) {
          this.spawnDebris(seg.spec.x, seg.spec.y, seg.spec.z, 6);
        } else if (res.justCollapsed) {
          this.spawnDebris(seg.spec.x, seg.spec.y, seg.spec.z, 12);
        }
        affected = true;
      }
    }
    return affected;
  }

  private spawnDebris = (x: number, y: number, z: number, count: number): void => {
    for (let i = 0; i < count; i++) {
      const d = this.debrisChunks[this.debrisCursor];
      this.debrisCursor = (this.debrisCursor + 1) % MAX_COLLAPSE_DEBRIS;
      const s = 0.55 + Math.random() * 0.95;
      d.active = true;
      d.x = x + (Math.random() - 0.5) * 9.5;
      d.y = y - 0.1 + Math.random() * 0.4;
      d.z = z + (Math.random() - 0.5) * 7.0;
      d.sx = s;
      d.sy = s * (0.6 + Math.random() * 0.5);
      d.sz = s * (0.7 + Math.random() * 0.6);
      d.rx = Math.random() * Math.PI;
      d.ry = Math.random() * Math.PI;
      d.rz = Math.random() * Math.PI;
      d.vx = (Math.random() - 0.5) * 11;
      d.vy = 1.5 + Math.random() * 5.5;
      d.vz = (Math.random() - 0.5) * 11;
      d.vrx = (Math.random() - 0.5) * 8;
      d.vry = (Math.random() - 0.5) * 8;
      d.vrz = (Math.random() - 0.5) * 8;
      d.life = 1.8 + Math.random() * 0.8;
    }
  };

  public update(dt: number, elapsed: number): {
    anyCollapsed: boolean;
    playerTriggeredCollapse: boolean;
  } {
    let anyCollapsed = false;
    let playerTriggeredCollapse = false;

    for (let i = 0; i < this.segments.length; i++) {
      const res = this.segments[i].update(dt, elapsed, this.spawnDebris);
      if (res.collapsedNow) {
        anyCollapsed = true;
        if (res.playerTriggered) playerTriggeredCollapse = true;
      }
    }

    let debrisDirty = false;
    for (let i = 0; i < MAX_COLLAPSE_DEBRIS; i++) {
      const d = this.debrisChunks[i];
      if (!d.active) continue;
      debrisDirty = true;
      d.life -= dt;
      if (d.life <= 0) {
        d.active = false;
        _collapseDebrisDummy.position.set(0, -9999, 0);
        _collapseDebrisDummy.scale.set(0, 0, 0);
        _collapseDebrisDummy.updateMatrix();
        this.debrisMesh.setMatrixAt(i, _collapseDebrisDummy.matrix);
        continue;
      }
      d.vy -= 26 * dt;
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      d.z += d.vz * dt;
      d.rx += d.vrx * dt;
      d.ry += d.vry * dt;
      d.rz += d.vrz * dt;
      _collapseDebrisDummy.position.set(d.x, d.y, d.z);
      _collapseDebrisDummy.rotation.set(d.rx, d.ry, d.rz);
      _collapseDebrisDummy.scale.set(d.sx, d.sy, d.sz);
      _collapseDebrisDummy.updateMatrix();
      this.debrisMesh.setMatrixAt(i, _collapseDebrisDummy.matrix);
    }
    if (debrisDirty) {
      this.debrisMesh.instanceMatrix.needsUpdate = true;
    }

    return { anyCollapsed, playerTriggeredCollapse };
  }

  public resetAll(): void {
    for (let i = 0; i < this.segments.length; i++) {
      this.segments[i].reset();
    }
    _collapseDebrisDummy.position.set(0, -9999, 0);
    _collapseDebrisDummy.scale.set(0, 0, 0);
    _collapseDebrisDummy.updateMatrix();
    for (let i = 0; i < MAX_COLLAPSE_DEBRIS; i++) {
      this.debrisChunks[i].active = false;
      this.debrisMesh.setMatrixAt(i, _collapseDebrisDummy.matrix);
    }
    this.debrisMesh.instanceMatrix.needsUpdate = true;
  }

  public dispose(): void {
    for (let i = 0; i < this.segments.length; i++) {
      this.segments[i].dispose();
    }
    this.group.remove(this.debrisMesh);
    this.debrisMesh.dispose();
    this.sharedDebrisGeo.dispose();
    this.sharedDebrisMat.dispose();
  }
}
