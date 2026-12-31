import * as THREE from 'three';
import { ProceduralTextures } from './textures';

export type CollapsingState = 'intact' | 'critical' | 'collapsed';

export interface CollapsingRoadSlice {
  t: number;
  left: [number, number, number];
  right: [number, number, number];
  curbLeft: [number, number, number];
  curbRight: [number, number, number];
}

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
  slices?: CollapsingRoadSlice[];
}

export interface CollapsingRoadMaterials {
  roadMat?: THREE.Material | null;
  curbMat?: THREE.Material | null;
  bellyDepth?: number;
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

function buildFallbackSlices(spec: CollapsingSegmentSpec): CollapsingRoadSlice[] {
  const sl = spec.corners.startLeft;
  const sr = spec.corners.startRight;
  const el = spec.corners.endLeft;
  const er = spec.corners.endRight;
  const curbW = 1.3;
  const curbH = 0.28;
  const outLx = -spec.nx * curbW;
  const outLz = -spec.nz * curbW;
  const outRx = spec.nx * curbW;
  const outRz = spec.nz * curbW;
  const bankLift = Math.sin(spec.bankAngle) * curbW;
  return [
    {
      t: spec.tStart,
      left: sl,
      right: sr,
      curbLeft: [sl[0] + outLx, sl[1] - bankLift + curbH, sl[2] + outLz],
      curbRight: [sr[0] + outRx, sr[1] + bankLift + curbH, sr[2] + outRz],
    },
    {
      t: spec.tEnd,
      left: el,
      right: er,
      curbLeft: [el[0] + outLx, el[1] - bankLift + curbH, el[2] + outLz],
      curbRight: [er[0] + outRx, er[1] + bankLift + curbH, er[2] + outRz],
    },
  ];
}

export class CollapsingTrackSegment {
  public readonly spec: CollapsingSegmentSpec;
  public readonly group: THREE.Group;
  public state: CollapsingState = 'intact';

  private deckMesh: THREE.Mesh;
  private fissureMat: THREE.MeshBasicMaterial;
  private beamMat: THREE.MeshStandardMaterial;
  private concreteSideMat: THREE.MeshStandardMaterial;
  private rebarMat: THREE.MeshStandardMaterial;
  private ownedDeckMat: THREE.MeshStandardMaterial | null = null;
  private ownedCurbMat: THREE.MeshStandardMaterial | null = null;
  private ownedGeos: THREE.BufferGeometry[] = [];

  private stateTimer = 0;
  private respawnTimer = 0;
  private fallVy = 0;
  private fallRotVelX = 0;
  private fallRotVelZ = 0;
  private sinkY = 0;
  private warningTriggeredByPlayer = false;

  constructor(
    spec: CollapsingSegmentSpec,
    textures: ProceduralTextures,
    sharedMats?: CollapsingRoadMaterials,
  ) {
    this.spec = spec;
    this.group = new THREE.Group();
    this.group.position.set(spec.x, spec.y, spec.z);

    const slices = spec.slices && spec.slices.length >= 2 ? spec.slices : buildFallbackSlices(spec);
    const numRows = slices.length;
    const thick = sharedMats?.bellyDepth ?? 2.35;
    const concreteLipDepth = 0.78;
    const heading = Math.atan2(spec.tx, spec.tz);

    // 1. Top driving surface: multi-slice curved/banked ribbon matching main road UV & material 1:1
    const roadPos: number[] = [];
    const roadUv: number[] = [];
    const roadIdx: number[] = [];
    const uCols = [0, 0.25, 0.5, 0.75, 1];

    const fissPos: number[] = [];
    const fissUv: number[] = [];
    const fissIdx: number[] = [];

    const curbPos: number[] = [];
    const curbUv: number[] = [];
    const curbIdx: number[] = [];

    const sidePos: number[] = [];
    const sideUv: number[] = [];
    const sideIdx: number[] = [];

    const pushSideQuad = (
      a: [number, number, number],
      b: [number, number, number],
      c: [number, number, number],
      d: [number, number, number],
      uScale: number,
      vScale: number,
    ) => {
      const base = sidePos.length / 3;
      sidePos.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2], d[0], d[1], d[2]);
      sideUv.push(0, 0, uScale, 0, uScale, vScale, 0, vScale);
      sideIdx.push(base, base + 1, base + 2, base, base + 2, base + 3);
    };

    const tSpan = Math.max(1e-5, slices[numRows - 1].t - slices[0].t);
    let distAlong = 0;

    for (let i = 0; i < numRows; i++) {
      const sl = slices[i];
      const lx = sl.left[0] - spec.x;
      const ly = sl.left[1] - spec.y + 0.008;
      const lz = sl.left[2] - spec.z;
      const rx = sl.right[0] - spec.x;
      const ry = sl.right[1] - spec.y + 0.008;
      const rz = sl.right[2] - spec.z;

      const clx = sl.curbLeft[0] - spec.x;
      const cly = sl.curbLeft[1] - spec.y;
      const clz = sl.curbLeft[2] - spec.z;
      const crx = sl.curbRight[0] - spec.x;
      const cry = sl.curbRight[1] - spec.y;
      const crz = sl.curbRight[2] - spec.z;

      if (i > 0) {
        const prev = slices[i - 1];
        const mx0 = (prev.left[0] + prev.right[0]) * 0.5;
        const mz0 = (prev.left[2] + prev.right[2]) * 0.5;
        const mx1 = (sl.left[0] + sl.right[0]) * 0.5;
        const mz1 = (sl.left[2] + sl.right[2]) * 0.5;
        distAlong += Math.hypot(mx1 - mx0, mz1 - mz0);
      }

      // 5 lateral vertices across width -> exact match with main road geometry & UV flow
      for (let c = 0; c < 5; c++) {
        const u = uCols[c];
        roadPos.push(
          lx + (rx - lx) * u,
          ly + (ry - ly) * u,
          lz + (rz - lz) * u,
        );
        roadUv.push(u, sl.t);
      }

      // Warning fissure overlay sits cleanly above asphalt (+0.026) so AAA road shows cleanly through cracks
      const uNorm = (sl.t - slices[0].t) / tSpan;
      fissPos.push(lx, ly + 0.026, lz, rx, ry + 0.026, rz);
      fissUv.push(0, uNorm, 1, uNorm);

      // Curb ribbon matching main road's curbVerts / curbUvs layout (4 verts/row: outerL, innerL, innerR, outerR)
      const curbV = sharedMats?.curbMat
        ? sl.t
        : sl.t * Math.max(20, Math.round(spec.length / Math.max(0.001, tSpan) / 10));
      curbPos.push(
        clx, cly, clz,
        lx, ly + 0.02, lz,
        rx, ry + 0.02, rz,
        crx, cry, crz,
      );
      curbUv.push(0, curbV, 1, curbV, 1, curbV, 0, curbV);

      if (i < numRows - 1) {
        const rb = i * 5;
        for (let s = 0; s < 4; s++) {
          const a = rb + s;
          roadIdx.push(a, a + 1, a + 5, a + 1, a + 6, a + 5);
        }

        const fb = i * 2;
        fissIdx.push(fb, fb + 1, fb + 2, fb + 1, fb + 3, fb + 2);

        const cb = i * 4;
        curbIdx.push(
          cb, cb + 1, cb + 4, cb + 1, cb + 5, cb + 4,
          cb + 2, cb + 3, cb + 6, cb + 3, cb + 7, cb + 6,
        );

        // Layered concrete deck sides & solid underside tray matching main roadbed thickness
        const nxt = slices[i + 1];
        const nlx = nxt.curbLeft[0] - spec.x;
        const nly = nxt.curbLeft[1] - spec.y;
        const nlz = nxt.curbLeft[2] - spec.z;
        const nrx = nxt.curbRight[0] - spec.x;
        const nry = nxt.curbRight[1] - spec.y;
        const nrz = nxt.curbRight[2] - spec.z;
        const segLen = Math.max(0.5, Math.hypot(nlx - clx, nlz - clz));
        const uLen = segLen / 6.0;

        // Left vertical fascia
        pushSideQuad(
          [clx, cly, clz],
          [nlx, nly, nlz],
          [nlx, nly - concreteLipDepth, nlz],
          [clx, cly - concreteLipDepth, clz],
          uLen,
          0.35,
        );
        // Right vertical fascia
        pushSideQuad(
          [nrx, nry, nrz],
          [crx, cry, crz],
          [crx, cry - concreteLipDepth, crz],
          [nrx, nry - concreteLipDepth, nrz],
          uLen,
          0.35,
        );
        // Left sloped box-girder cheek
        const cheekInX = spec.nx * 0.65;
        const cheekInZ = spec.nz * 0.65;
        pushSideQuad(
          [clx, cly - concreteLipDepth, clz],
          [nlx, nly - concreteLipDepth, nlz],
          [nlx + cheekInX, nly - thick, nlz + cheekInZ],
          [clx + cheekInX, cly - thick, clz + cheekInZ],
          uLen,
          0.6,
        );
        // Right sloped box-girder cheek
        pushSideQuad(
          [nrx, nry - concreteLipDepth, nrz],
          [crx, cry - concreteLipDepth, crz],
          [crx - cheekInX, cry - thick, crz - cheekInZ],
          [nrx - cheekInX, nry - thick, nrz - cheekInZ],
          uLen,
          0.6,
        );
        // Underside belly plate
        pushSideQuad(
          [clx + cheekInX, cly - thick, clz + cheekInZ],
          [crx - cheekInX, cry - thick, crz - cheekInZ],
          [nrx - cheekInX, nry - thick, nrz - cheekInZ],
          [nlx + cheekInX, nly - thick, nlz + cheekInZ],
          Math.max(1, spec.width / 8),
          uLen,
        );
      }
    }

    // Seal start & end fracture cross-section faces so broken slab looks like solid reinforced concrete
    const first = slices[0];
    const last = slices[numRows - 1];
    const capInX = spec.nx * 0.65;
    const capInZ = spec.nz * 0.65;
    const addEndCap = (sl: CollapsingRoadSlice, flip: boolean) => {
      const cl: [number, number, number] = [sl.curbLeft[0] - spec.x, sl.curbLeft[1] - spec.y, sl.curbLeft[2] - spec.z];
      const cr: [number, number, number] = [sl.curbRight[0] - spec.x, sl.curbRight[1] - spec.y, sl.curbRight[2] - spec.z];
      const bl: [number, number, number] = [cl[0] + capInX, cl[1] - thick, cl[2] + capInZ];
      const br: [number, number, number] = [cr[0] - capInX, cr[1] - thick, cr[2] - capInZ];
      const wScale = Math.max(1, spec.width / 6.0);
      if (flip) {
        pushSideQuad(cr, cl, bl, br, wScale, 0.55);
      } else {
        pushSideQuad(cl, cr, br, bl, wScale, 0.55);
      }
    };
    addEndCap(first, false);
    addEndCap(last, true);

    const roadGeo = new THREE.BufferGeometry();
    roadGeo.setAttribute('position', new THREE.Float32BufferAttribute(roadPos, 3));
    roadGeo.setAttribute('uv', new THREE.Float32BufferAttribute(roadUv, 2));
    roadGeo.setIndex(roadIdx);
    roadGeo.computeVertexNormals();
    this.ownedGeos.push(roadGeo);

    // Borrow the track's live AAA road Material when provided (shares exact 2K asphalt PBR, lane lines, grooves & wetness!)
    let topMat: THREE.Material;
    if (sharedMats?.roadMat) {
      topMat = sharedMats.roadMat;
    } else {
      this.ownedDeckMat = new THREE.MeshStandardMaterial({
        map: textures.crackedDeck,
        bumpMap: textures.trackRoadBump,
        bumpScale: 0.14,
        roughness: 0.85,
        metalness: 0.14,
      });
      topMat = this.ownedDeckMat;
    }

    this.deckMesh = new THREE.Mesh(roadGeo, topMat);
    this.deckMesh.castShadow = true;
    this.deckMesh.receiveShadow = true;
    this.group.add(this.deckMesh);

    // Glowing fracture warning seams floating cleanly over the real asphalt (subtle when intact, fierce pulse when critical)
    const fissGeo = new THREE.BufferGeometry();
    fissGeo.setAttribute('position', new THREE.Float32BufferAttribute(fissPos, 3));
    fissGeo.setAttribute('uv', new THREE.Float32BufferAttribute(fissUv, 2));
    fissGeo.setIndex(fissIdx);
    fissGeo.computeVertexNormals();
    this.ownedGeos.push(fissGeo);

    this.fissureMat = new THREE.MeshBasicMaterial({
      map: textures.crackedDeckEmissive,
      color: new THREE.Color('#ff6a1a'),
      transparent: true,
      opacity: 0.28,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
    const fissureMesh = new THREE.Mesh(fissGeo, this.fissureMat);
    fissureMesh.renderOrder = 1;
    this.group.add(fissureMesh);

    // Matching rumble curbs along both flanks of the collapsing slab
    const curbGeo = new THREE.BufferGeometry();
    curbGeo.setAttribute('position', new THREE.Float32BufferAttribute(curbPos, 3));
    curbGeo.setAttribute('uv', new THREE.Float32BufferAttribute(curbUv, 2));
    curbGeo.setIndex(curbIdx);
    curbGeo.computeVertexNormals();
    this.ownedGeos.push(curbGeo);

    let curbMat: THREE.Material;
    if (sharedMats?.curbMat) {
      curbMat = sharedMats.curbMat;
    } else {
      this.ownedCurbMat = new THREE.MeshStandardMaterial({
        map: textures.curbStripe,
        color: 0xb8c4d4,
        roughness: 0.65,
        metalness: 0.2,
      });
      curbMat = this.ownedCurbMat;
    }
    const curbMesh = new THREE.Mesh(curbGeo, curbMat);
    curbMesh.receiveShadow = true;
    this.group.add(curbMesh);

    // Solid weathered concrete deck casing & fractured cross-sections
    const sideGeo = new THREE.BufferGeometry();
    sideGeo.setAttribute('position', new THREE.Float32BufferAttribute(sidePos, 3));
    sideGeo.setAttribute('uv', new THREE.Float32BufferAttribute(sideUv, 2));
    sideGeo.setIndex(sideIdx);
    sideGeo.computeVertexNormals();
    this.ownedGeos.push(sideGeo);

    this.concreteSideMat = new THREE.MeshStandardMaterial({
      color: 0x3f4652,
      map: textures.terrainGrit,
      bumpMap: textures.trackRoadBump,
      bumpScale: 0.09,
      roughness: 0.92,
      metalness: 0.08,
    });
    const sideMesh = new THREE.Mesh(sideGeo, this.concreteSideMat);
    sideMesh.castShadow = true;
    sideMesh.receiveShadow = true;
    this.group.add(sideMesh);

    // Underside steel box girders & cross-ribs
    this.beamMat = new THREE.MeshStandardMaterial({
      color: '#1e293b',
      roughness: 0.62,
      metalness: 0.62,
      emissive: new THREE.Color('#ff4500'),
      emissiveIntensity: 0.08,
    });
    const girderGroup = new THREE.Group();
    girderGroup.rotation.order = 'YXZ';
    girderGroup.rotation.y = heading;
    girderGroup.rotation.z = -spec.bankAngle;

    const beamLen = Math.max(4, (distAlong || spec.length) * 0.94);
    const sideGirderGeo = new THREE.BoxGeometry(0.55, 0.72, beamLen);
    const crossRibGeo = new THREE.BoxGeometry(spec.width * 0.86, 0.42, 0.42);
    this.ownedGeos.push(sideGirderGeo, crossRibGeo);

    for (const latFrac of [-0.34, 0, 0.34]) {
      const g = new THREE.Mesh(sideGirderGeo, this.beamMat);
      g.position.set(latFrac * spec.width, -thick - 0.28, 0);
      girderGroup.add(g);
    }
    const ribCount = Math.max(2, Math.min(4, Math.round(beamLen / 8)));
    for (let r = 0; r < ribCount; r++) {
      const f = ribCount === 1 ? 0 : r / (ribCount - 1) - 0.5;
      const rib = new THREE.Mesh(crossRibGeo, this.beamMat);
      rib.position.set(0, -thick - 0.16, f * beamLen * 0.78);
      girderGroup.add(rib);
    }
    this.group.add(girderGroup);

    // Exposed severed rebar stubs along start & end concrete fracture faces
    this.rebarMat = new THREE.MeshStandardMaterial({
      color: 0x5c463a,
      roughness: 0.72,
      metalness: 0.68,
    });
    const rebarGeo = new THREE.CylinderGeometry(0.055, 0.055, 0.95, 5);
    rebarGeo.rotateX(Math.PI / 2);
    this.ownedGeos.push(rebarGeo);

    const rebarGroup = new THREE.Group();
    rebarGroup.rotation.order = 'YXZ';
    rebarGroup.rotation.y = heading;
    rebarGroup.rotation.z = -spec.bankAngle;
    const barCount = 5;
    for (const endSign of [-1, 1]) {
      for (let b = 0; b < barCount; b++) {
        const lat = ((b / (barCount - 1)) - 0.5) * spec.width * 0.78;
        const bar = new THREE.Mesh(rebarGeo, this.rebarMat);
        bar.position.set(lat, -0.42 - (b % 2) * 0.24, endSign * (beamLen * 0.52));
        bar.rotation.y = ((b % 3) - 1) * 0.12;
        rebarGroup.add(bar);
      }
    }
    this.group.add(rebarGroup);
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
    this.fissureMat.opacity = 0.28;
    this.beamMat.emissiveIntensity = 0.08;
  }

  public update(
    dt: number,
    elapsed: number,
    spawnDebris: (x: number, y: number, z: number, count: number) => void,
  ): { collapsedNow: boolean; playerTriggered: boolean } {
    let collapsedNow = false;
    const playerTriggered = this.warningTriggeredByPlayer;

    if (this.state === 'intact') {
      this.fissureMat.opacity = 0.24 + Math.sin(elapsed * 3.5) * 0.07;
      return { collapsedNow: false, playerTriggered: false };
    }

    if (this.state === 'critical') {
      this.stateTimer -= dt;
      const shakeX = (Math.random() - 0.5) * 0.22;
      const shakeZ = (Math.random() - 0.5) * 0.22;
      this.group.position.set(this.spec.x + shakeX, this.spec.y + this.sinkY, this.spec.z + shakeZ);
      this.group.rotation.set((Math.random() - 0.5) * 0.03, 0, (Math.random() - 0.5) * 0.035);
      this.fissureMat.opacity = 0.85 + Math.sin(elapsed * 38) * 0.15;
      this.beamMat.emissiveIntensity = 0.65;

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
    this.fissureMat.dispose();
    this.beamMat.dispose();
    this.concreteSideMat.dispose();
    this.rebarMat.dispose();
    this.ownedDeckMat?.dispose();
    this.ownedCurbMat?.dispose();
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

  constructor(
    specs: CollapsingSegmentSpec[],
    textures: ProceduralTextures,
    sharedMats?: CollapsingRoadMaterials,
  ) {
    this.sharedDebrisGeo = new THREE.BoxGeometry(0.95, 0.42, 0.95);
    this.sharedDebrisMat = new THREE.MeshStandardMaterial({
      map: textures.terrainGrit,
      bumpMap: textures.trackRoadBump,
      bumpScale: 0.08,
      color: '#3f4652',
      roughness: 0.9,
      metalness: 0.1,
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
      const seg = new CollapsingTrackSegment(spec, textures, sharedMats);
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
