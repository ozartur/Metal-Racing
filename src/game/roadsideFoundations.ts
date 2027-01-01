import * as THREE from 'three';
import type { ProceduralTextures } from './textures';
import { getOptimalPbrAnisotropy, loadCachedPbrTextureClone } from './glbLoader';

export type FoundationTier = 'pole' | 'tower' | 'structure';

export interface RoadAnchorRef {
  x: number;
  y: number;
  z: number;
  /** Unit normal pointing from road center OUTWARD toward the prop */
  outX: number;
  outZ: number;
  halfWidth: number;
  curbOuterDist?: number;
}

export interface RoadsideFoundationOptions {
  /** Override auto-classification if needed (default 'auto' adapts live from measured GLB footprint) */
  tier?: 'auto' | FoundationTier;
  /** Road edge anchor so the system builds a realistic shoulder apron/extension connecting road -> prop */
  roadAnchor?: RoadAnchorRef;
  /** Extra padding around measured base footprint (meters) */
  padMargin?: number;
  /** Optional explicit ground height override (e.g. gantry arch legs) */
  fixedTopYOffset?: number;
  /** When true, always emit the pad/embankment even if slope gap is small (e.g. grandstands) */
  alwaysBuildPad?: boolean;
  /** Optional label for debugging */
  label?: string;
}

export interface MeasuredBaseFootprint {
  centerX: number;
  centerZ: number;
  baseY: number;
  width: number;
  depth: number;
  height: number;
  source: 'glb' | 'procedural';
}

interface FoundationEntry {
  rig: THREE.Object3D;
  opts: RoadsideFoundationOptions;
  footprint: MeasuredBaseFootprint;
  /** Optional extra anchor offset in rig-local space (used for individual arch legs) */
  localOffsetX: number;
  localOffsetZ: number;
}

export interface RoadsideReliefSample {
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
}

export interface RoadsideFoundationEnv {
  isGasGiant: boolean;
  envBiome?: string;
  biomeTheme?: string;
  biomeMat: THREE.MeshStandardMaterial;
  palette: [THREE.Color, THREE.Color, THREE.Color, THREE.Color, THREE.Color];
  textures: ProceduralTextures;
  getTerrainHeightAt: (x: number, z: number) => number;
  sampleRelief: (wx: number, wz: number) => RoadsideReliefSample;
  isPointNearRoadDeck: (wx: number, wz: number, topY: number) => boolean;
}

const _tmpV = new THREE.Vector3();
const _tmpQ = new THREE.Quaternion();
const _tmpS = new THREE.Vector3();
const _invRoot = new THREE.Matrix4();
const _meshToRoot = new THREE.Matrix4();
const _dummy = new THREE.Object3D();

function isHelperOverlayMaterial(mat: THREE.Material | THREE.Material[] | null | undefined): boolean {
  if (!mat) return false;
  const list = Array.isArray(mat) ? mat : [mat];
  if (list.length === 0) return false;
  return list.every(
    (m) =>
      m.blending === THREE.AdditiveBlending ||
      (m.transparent && m.depthWrite === false),
  );
}

function isObjectTreeVisible(obj: THREE.Object3D, stopAt: THREE.Object3D): boolean {
  let cur: THREE.Object3D | null = obj;
  while (cur) {
    if (!cur.visible) return false;
    if (cur === stopAt) break;
    cur = cur.parent;
  }
  return true;
}

/**
 * Measures the TRUE grounded base footprint of any 3D prop (loaded GLB or procedural fallback)
 * in `rig`'s local coordinate space. Ignores hidden fallback groups, additive glow sprites/cones,
 * and wide high-up canopies/lamp arms so footings hug the real base instead of floating or bloating.
 */
export function measureBaseFootprint(rig: THREE.Object3D): MeasuredBaseFootprint {
  rig.updateMatrixWorld(true);
  _invRoot.copy(rig.matrixWorld).invert();

  let hasGlb = false;
  let fullMinX = Infinity;
  let fullMaxX = -Infinity;
  let fullMinY = Infinity;
  let fullMaxY = -Infinity;
  let fullMinZ = Infinity;
  let fullMaxZ = -Infinity;

  const meshes: THREE.Mesh[] = [];
  rig.traverse((obj) => {
    if (obj.name === 'custom_glb_prop_model') hasGlb = true;
    if (!(obj as THREE.Mesh).isMesh) return;
    const mesh = obj as THREE.Mesh;
    if (!isObjectTreeVisible(mesh, rig)) return;
    if (isHelperOverlayMaterial(mesh.material)) return;
    const pos = mesh.geometry?.attributes?.position;
    if (!pos || pos.count === 0) return;
    meshes.push(mesh);
  });

  if (meshes.length === 0) {
    return {
      centerX: 0,
      centerZ: 0,
      baseY: 0,
      width: 1.6,
      depth: 1.6,
      height: 2.0,
      source: hasGlb ? 'glb' : 'procedural',
    };
  }

  // Pass 1: find overall local Y bounds using subsampled vertices (fast even on 20k-tri GLBs!)
  for (let m = 0; m < meshes.length; m++) {
    const mesh = meshes[m];
    const pos = mesh.geometry.attributes.position;
    _meshToRoot.multiplyMatrices(_invRoot, mesh.matrixWorld);
    const step = Math.max(1, Math.floor(pos.count / 600));
    for (let i = 0; i < pos.count; i += step) {
      _tmpV.fromBufferAttribute(pos, i).applyMatrix4(_meshToRoot);
      if (_tmpV.x < fullMinX) fullMinX = _tmpV.x;
      if (_tmpV.x > fullMaxX) fullMaxX = _tmpV.x;
      if (_tmpV.y < fullMinY) fullMinY = _tmpV.y;
      if (_tmpV.y > fullMaxY) fullMaxY = _tmpV.y;
      if (_tmpV.z < fullMinZ) fullMinZ = _tmpV.z;
      if (_tmpV.z > fullMaxZ) fullMaxZ = _tmpV.z;
    }
  }

  const totalH = Math.max(0.25, fullMaxY - fullMinY);
  // Bottom slice ignores overhanging streetlamp arms, floodlight hoods, and stadium roof eaves!
  const sliceMaxY = fullMinY + Math.max(0.95, Math.min(3.2, totalH * 0.24));

  let baseMinX = Infinity;
  let baseMaxX = -Infinity;
  let baseMinZ = Infinity;
  let baseMaxZ = -Infinity;
  let baseHits = 0;

  for (let m = 0; m < meshes.length; m++) {
    const mesh = meshes[m];
    const pos = mesh.geometry.attributes.position;
    _meshToRoot.multiplyMatrices(_invRoot, mesh.matrixWorld);
    const step = Math.max(1, Math.floor(pos.count / 600));
    for (let i = 0; i < pos.count; i += step) {
      _tmpV.fromBufferAttribute(pos, i).applyMatrix4(_meshToRoot);
      if (_tmpV.y <= sliceMaxY) {
        if (_tmpV.x < baseMinX) baseMinX = _tmpV.x;
        if (_tmpV.x > baseMaxX) baseMaxX = _tmpV.x;
        if (_tmpV.z < baseMinZ) baseMinZ = _tmpV.z;
        if (_tmpV.z > baseMaxZ) baseMaxZ = _tmpV.z;
        baseHits++;
      }
    }
  }

  const useBase = baseHits >= 3 && isFinite(baseMinX);
  const minX = useBase ? baseMinX : fullMinX;
  const maxX = useBase ? baseMaxX : fullMaxX;
  const minZ = useBase ? baseMinZ : fullMinZ;
  const maxZ = useBase ? baseMaxZ : fullMaxZ;

  return {
    centerX: (minX + maxX) * 0.5,
    centerZ: (minZ + maxZ) * 0.5,
    baseY: isFinite(fullMinY) ? fullMinY : 0,
    width: Math.max(0.85, maxX - minX),
    depth: Math.max(0.85, maxZ - minZ),
    height: totalH,
    source: hasGlb ? 'glb' : 'procedural',
  };
}

function classifyTier(fp: MeasuredBaseFootprint, override?: 'auto' | FoundationTier): FoundationTier {
  if (override && override !== 'auto') return override;
  const maxSpan = Math.max(fp.width, fp.depth);
  const minSpan = Math.min(fp.width, fp.depth);
  if (maxSpan <= 3.6 && minSpan <= 3.2) return 'pole';
  if (maxSpan <= 9.5 || (fp.height / Math.max(1, maxSpan) >= 1.9 && minSpan <= 7.5)) return 'tower';
  return 'structure';
}

/**
 * Adaptive, batched, 60 FPS roadside foundation manager.
 *
 * Automatically measures every trackside prop's active visible footprint (procedural OR loaded GLB,
 * and re-fits automatically whenever a GLB mounts or is replaced in the future) and generates:
 *  - Pole props (streetlamps, lanterns, signs): battered concrete footing + narrow shoulder pad extending from road
 *  - Tower props (floodlights, comms masts, arch legs): stepped spread-footing concrete pier + gravel service apron + compact talus collar
 *  - Wide structures (grandstands, fuel tanks, generators): terraced asphalt/gravel pad + walkway to road + concrete retaining plinth + organic 5-band 2K PBR earthen embankment
 *  - Gas giant (kronos): architectural steel/concrete outrigger decks & box-girder piers (zero dirt)
 */
export class RoadsideFoundationManager {
  public readonly group = new THREE.Group();
  private readonly env: RoadsideFoundationEnv;
  private readonly entries: FoundationEntry[] = [];

  private concreteMat: THREE.MeshStandardMaterial;
  private apronMat: THREE.MeshStandardMaterial;
  private capMat: THREE.MeshStandardMaterial;
  private ownedTextures: THREE.Texture[] = [];
  private ownedGeos: THREE.BufferGeometry[] = [];
  private ownedMeshes: THREE.Object3D[] = [];
  private rebuildQueued = false;
  private disposed = false;

  private readonly unitBoxGeo: THREE.BoxGeometry;
  private readonly unitBatteredCylGeo: THREE.CylinderGeometry;
  private readonly unitBatteredBoxGeo: THREE.BufferGeometry;

  constructor(env: RoadsideFoundationEnv) {
    this.env = env;
    this.group.name = 'adaptive_roadside_foundations';

    const pal = env.palette;
    const isUrbanOrGas =
      env.isGasGiant || env.envBiome === 'city' || env.envBiome === 'industrial';
    const aniso = getOptimalPbrAnisotropy(4);

    const makePbrMat = (
      basePath: string,
      opts: {
        color: THREE.Color | number;
        repeatX: number;
        repeatY: number;
        roughness: number;
        metalness: number;
        normalScale: number;
        hasAo?: boolean;
        aoIntensity?: number;
      },
    ): THREE.MeshStandardMaterial => {
      const diff = loadCachedPbrTextureClone(`${basePath}_diff_2k.jpg`, {
        srgb: true,
        repeatX: opts.repeatX,
        repeatY: opts.repeatY,
        anisotropy: aniso,
      });
      const nor = loadCachedPbrTextureClone(`${basePath}_nor_gl_2k.jpg`, {
        srgb: false,
        repeatX: opts.repeatX,
        repeatY: opts.repeatY,
        anisotropy: aniso,
      });
      const rough = loadCachedPbrTextureClone(`${basePath}_rough_2k.jpg`, {
        srgb: false,
        repeatX: opts.repeatX,
        repeatY: opts.repeatY,
        anisotropy: aniso,
      });
      this.ownedTextures.push(diff, nor, rough);

      let aoTex: THREE.Texture | null = null;
      if (opts.hasAo) {
        aoTex = loadCachedPbrTextureClone(`${basePath}_ao_2k.jpg`, {
          srgb: false,
          repeatX: opts.repeatX,
          repeatY: opts.repeatY,
          anisotropy: aniso,
        });
        aoTex.channel = 0;
        this.ownedTextures.push(aoTex);
      }

      return new THREE.MeshStandardMaterial({
        color: opts.color,
        map: diff,
        normalMap: nor,
        normalScale: new THREE.Vector2(opts.normalScale, opts.normalScale),
        roughnessMap: rough,
        aoMap: aoTex ?? undefined,
        aoMapIntensity: aoTex ? (opts.aoIntensity ?? 0.72) : 0,
        roughness: opts.roughness,
        metalness: opts.metalness,
      });
    };

    const concreteColor = isUrbanOrGas
      ? new THREE.Color(env.isGasGiant ? 0x627086 : 0x767f8c)
      : new THREE.Color(0x9aa2ad).lerp(pal[1], 0.24);
    const apronColor = isUrbanOrGas
      ? new THREE.Color(env.isGasGiant ? 0x4b576c : 0x5d6673)
      : new THREE.Color(0x7c828c).lerp(pal[0], 0.26);
    const capColor = isUrbanOrGas
      ? new THREE.Color(env.isGasGiant ? 0x3b485e : 0x4b5462)
      : new THREE.Color(0x5d6470);

    // Retaining walls, pole footings & piers: brushed_concrete (cyberpunk/urban) or concrete_wall_008 (solid planets)
    this.concreteMat = makePbrMat(
      isUrbanOrGas ? '/3d/textures/brushed_concrete' : '/3d/textures/concrete_wall_008',
      {
        color: concreteColor,
        repeatX: 2.0,
        repeatY: 1.5,
        roughness: env.isGasGiant ? 0.72 : 0.9,
        metalness: env.isGasGiant ? 0.24 : 0.06,
        normalScale: 0.95,
        hasAo: !isUrbanOrGas,
        aoIntensity: 0.78,
      },
    );
    // Terraced aprons & walkways: granite_tile (cyberpunk/urban plazas) or concrete_layers (solid-planet service pads)
    this.apronMat = makePbrMat(
      isUrbanOrGas ? '/3d/textures/granite_tile' : '/3d/textures/concrete_layers',
      {
        color: apronColor,
        repeatX: 2.5,
        repeatY: 2.5,
        roughness: env.isGasGiant ? 0.62 : 0.92,
        metalness: env.isGasGiant ? 0.22 : 0.05,
        normalScale: isUrbanOrGas ? 0.85 : 1.05,
        hasAo: isUrbanOrGas,
        aoIntensity: 0.72,
      },
    );
    // Architectural coping caps: granite_tile across the entire game (zero extra draw calls)
    this.capMat = makePbrMat('/3d/textures/granite_tile', {
      color: capColor,
      repeatX: 2.0,
      repeatY: 1.0,
      roughness: env.isGasGiant ? 0.56 : 0.78,
      metalness: env.isGasGiant ? 0.3 : 0.14,
      normalScale: 0.85,
      hasAo: true,
      aoIntensity: 0.75,
    });

    this.unitBoxGeo = new THREE.BoxGeometry(1, 1, 1);
    this.unitBatteredCylGeo = new THREE.CylinderGeometry(0.46, 0.58, 1, 8);
    // Battered rectangular spread footing frustum (top slightly narrower than bottom)
    const frustum = new THREE.CylinderGeometry(0.707, 0.84, 1, 4, 1);
    frustum.rotateY(Math.PI / 4);
    frustum.computeVertexNormals();
    this.unitBatteredBoxGeo = frustum;

    this.ownedGeos.push(this.unitBoxGeo, this.unitBatteredCylGeo, this.unitBatteredBoxGeo);
  }

  /**
   * Registers any roadside prop (standalone rig or GLB-upgradable rig).
   * Automatically hooks into `attachGlbToRig` so future/async GLB replacements re-measure & refit live.
   */
  public registerProp(
    rig: THREE.Object3D,
    opts: RoadsideFoundationOptions = {},
    localOffsetX = 0,
    localOffsetZ = 0,
  ): void {
    const entry: FoundationEntry = {
      rig,
      opts,
      footprint:
        opts.fixedTopYOffset !== undefined && opts.tier === 'pole'
          ? {
              centerX: localOffsetX,
              centerZ: localOffsetZ,
              baseY: opts.fixedTopYOffset,
              width: 1.4,
              depth: 1.4,
              height: 10.0,
              source: 'procedural',
            }
          : measureBaseFootprint(rig),
      localOffsetX,
      localOffsetZ,
    };
    this.entries.push(entry);

    // Subscribe to async GLB mount / replacement callback emitted by attachGlbToRig
    if (!rig.userData.__onGlbPlacedCallbacks) {
      rig.userData.__onGlbPlacedCallbacks = [];
    }
    const callbacks = rig.userData.__onGlbPlacedCallbacks as Array<() => void>;
    callbacks.push(() => {
      if (this.disposed) return;
      entry.footprint = measureBaseFootprint(rig);
      this.scheduleRebuild();
    });
  }

  /** Registers an explicit point footing (e.g. left/right legs of an overhead truss arch/gantry). */
  public registerArchLeg(
    rig: THREE.Object3D,
    localX: number,
    localZ: number,
    legWidth: number,
    legDepth: number,
    roadAnchor: RoadAnchorRef,
  ): void {
    const entry: FoundationEntry = {
      rig,
      opts: {
        tier: 'tower',
        roadAnchor,
        padMargin: 0.75,
        alwaysBuildPad: true,
        label: 'arch_leg',
      },
      footprint: {
        centerX: localX,
        centerZ: localZ,
        baseY: 0,
        width: legWidth,
        depth: legDepth,
        height: 12,
        source: 'procedural',
      },
      localOffsetX: localX,
      localOffsetZ: localZ,
    };
    this.entries.push(entry);
  }

  private scheduleRebuild(): void {
    if (this.rebuildQueued || this.disposed) return;
    this.rebuildQueued = true;
    queueMicrotask(() => {
      this.rebuildQueued = false;
      if (!this.disposed) this.rebuild();
    });
  }

  public flush(): void {
    this.rebuild();
  }

  private clearOwnedMeshes(): void {
    for (let i = 0; i < this.ownedMeshes.length; i++) {
      const obj = this.ownedMeshes[i];
      this.group.remove(obj);
      if ((obj as THREE.Mesh).isMesh) {
        const m = obj as THREE.Mesh;
        if (!m.userData.sharedGeometry) {
          m.geometry?.dispose();
        }
      }
      if ((obj as THREE.InstancedMesh).isInstancedMesh) {
        (obj as THREE.InstancedMesh).dispose();
      }
    }
    this.ownedMeshes.length = 0;
  }

  public rebuild(): void {
    if (this.disposed) return;
    this.clearOwnedMeshes();
    if (this.entries.length === 0) return;

    const cylFootings: THREE.Matrix4[] = [];
    const boxFootings: THREE.Matrix4[] = [];
    const aprons: THREE.Matrix4[] = [];
    const caps: THREE.Matrix4[] = [];

    // Merged organic 5-band talus embankment geometry (shares exact roadside 2K PBR material!)
    const skirtVerts: number[] = [];
    const skirtUvs: number[] = [];
    const skirtColors: number[] = [];
    const skirtIdx: number[] = [];

    const pal = this.env.palette;
    const isGas = this.env.isGasGiant;

    const emitTalusSkirt = (
      cx: number,
      cz: number,
      topY: number,
      yaw: number,
      halfW: number,
      halfD: number,
      roadAnchor?: RoadAnchorRef,
    ) => {
      if (isGas) return;
      // Oriented ring around the concrete pad matching roadbed 5-band organic relief!
      const cosY = Math.cos(yaw);
      const sinY = Math.sin(yaw);
      const toWorld = (lx: number, lz: number): [number, number] => [
        cx + lx * cosY + lz * sinY,
        cz - lx * sinY + lz * cosY,
      ];

      // Build rounded perimeter points (3 subdivisions per edge -> smooth organic contour, never blocky!)
      const perimeter: Array<{ lx: number; lz: number; nx: number; nz: number }> = [];
      const stepsPerEdge = 3;
      const pushEdge = (
        ax: number,
        az: number,
        bx: number,
        bz: number,
        enx: number,
        enz: number,
      ) => {
        for (let k = 0; k < stepsPerEdge; k++) {
          const u = k / stepsPerEdge;
          perimeter.push({
            lx: ax + (bx - ax) * u,
            lz: az + (bz - az) * u,
            nx: enx,
            nz: enz,
          });
        }
      };
      pushEdge(-halfW, -halfD, halfW, -halfD, 0, -1);
      pushEdge(halfW, -halfD, halfW, halfD, 1, 0);
      pushEdge(halfW, halfD, -halfW, halfD, 0, 1);
      pushEdge(-halfW, halfD, -halfW, -halfD, -1, 0);

      // Corner smooth outward normal
      for (let p = 0; p < perimeter.length; p++) {
        const prev = perimeter[(p - 1 + perimeter.length) % perimeter.length];
        const curr = perimeter[p];
        const next = perimeter[(p + 1) % perimeter.length];
        const ax = prev.nx + curr.nx + next.nx;
        const az = prev.nz + curr.nz + next.nz;
        const al = Math.hypot(ax, az) || 1;
        curr.nx = ax / al;
        curr.nz = az / al;
      }

      const ringCount = perimeter.length;
      // Check if slope warrants a real embankment skirt (skip flat buried corners)
      let maxDrop = 0;
      for (let p = 0; p < ringCount; p++) {
        const pt = perimeter[p];
        const [wx, wz] = toWorld(pt.lx, pt.lz);
        const gh = this.env.getTerrainHeightAt(wx, wz);
        maxDrop = Math.max(maxDrop, topY - gh);
      }
      if (maxDrop < 0.75) return;

      const baseRowIdx = skirtVerts.length / 3;
      let distAccum = 0;
      let prevWx = 0;
      let prevWz = 0;

      for (let p = 0; p <= ringCount; p++) {
        const pt = perimeter[p % ringCount];
        const [wx, wz] = toWorld(pt.lx, pt.lz);
        if (p > 0) distAccum += Math.hypot(wx - prevWx, wz - prevWz);
        prevWx = wx;
        prevWz = wz;

        const uvAlong = distAccum / 12.0;
        const wnx = pt.nx * cosY + pt.nz * sinY;
        const wnz = -pt.nx * sinY + pt.nz * cosY;

        // Keep road-facing edge tight so embankment doesn't bury the road guardrail or asphalt!
        let facingRoadDot = 0;
        if (roadAnchor) {
          facingRoadDot = -(wnx * roadAnchor.outX + wnz * roadAnchor.outZ);
        }
        const nearRoadDeck =
          facingRoadDot > 0.35 || this.env.isPointNearRoadDeck(wx + wnx * 4.0, wz + wnz * 4.0, topY);

        const r = this.env.sampleRelief(wx, wz);
        const groundAtBase = this.env.getTerrainHeightAt(wx + wnx * 6.0, wz + wnz * 6.0);
        const drop = THREE.MathUtils.clamp(topY - groundAtBase + 2.2, 1.5, 40.0);
        const flare = nearRoadDeck
          ? Math.min(2.4, drop * 0.25)
          : THREE.MathUtils.clamp(drop * r.toeFlare * 0.85, 3.2, 21.0);

        const p0: [number, number, number] = [wx, topY - 0.14, wz];
        const p1: [number, number, number] = nearRoadDeck
          ? [wx + wnx * 0.22, topY - 0.22, wz + wnz * 0.22]
          : [wx + wnx * (0.95 + r.vergeWobble * 0.6), topY - 0.24 + r.vergeTilt, wz + wnz * (0.95 + r.vergeWobble * 0.6)];
        const p2: [number, number, number] = nearRoadDeck
          ? [wx + wnx * 0.36, topY - drop * 0.36, wz + wnz * 0.36]
          : [
              wx + wnx * (1.75 + r.bermOut * 0.7),
              topY - 0.08 + r.bermLift * 0.65,
              wz + wnz * (1.75 + r.bermOut * 0.7),
            ];
        const sf = THREE.MathUtils.clamp(0.46 + r.shelfFrac, 0.34, 0.62);
        const sDist = nearRoadDeck ? flare * 0.55 : Math.max(2.6, flare * sf + r.shelfBulge * 0.55);
        const p3: [number, number, number] = [
          wx + wnx * sDist,
          topY - drop * sf + r.shelfDrop * 0.5,
          wz + wnz * sDist,
        ];
        const toeWx = wx + wnx * flare;
        const toeWz = wz + wnz * flare;
        const toeGroundY = this.env.getTerrainHeightAt(toeWx, toeWz);
        const p4: [number, number, number] = [
          toeWx,
          Math.min(topY - drop * 0.82, toeGroundY - 2.4),
          toeWz,
        ];

        const pts = [p0, p1, p2, p3, p4];
        const vDist = [0, 0.14, 0.30, 0.64, 1.0];
        const uDepth = Math.max(0.45, Math.min(2.6, drop / 10.0));
        for (let b = 0; b < 5; b++) {
          skirtVerts.push(pts[b][0], pts[b][1], pts[b][2]);
          skirtUvs.push(vDist[b] * uDepth, uvAlong);
          const strataMod =
            (b === 2 ? 1.04 : b === 3 ? 0.94 + 0.08 * Math.sin(uvAlong * 2.1 + r.bandPhase) : 1.0) *
            r.strataShade;
          const baseC = pal[b];
          skirtColors.push(
            Math.min(1, baseC.r * strataMod),
            Math.min(1, baseC.g * strataMod),
            Math.min(1, baseC.b * strataMod),
          );
        }
      }

      for (let p = 0; p < ringCount; p++) {
        const a = baseRowIdx + p * 5;
        const nIdx = baseRowIdx + ((p + 1) % ringCount) * 5;
        for (let k = 0; k < 4; k++) {
          // Outward-facing winding
          skirtIdx.push(a + k, nIdx + k, a + k + 1, a + k + 1, nIdx + k, nIdx + k + 1);
        }
      }
    };

    for (let i = 0; i < this.entries.length; i++) {
      const e = this.entries[i];
      if (!e.rig.parent) continue;
      e.rig.updateMatrixWorld(true);

      const fp = e.footprint;
      const tier = classifyTier(fp, e.opts.tier);

      // Compute anchor world position & yaw from rig's live matrix
      e.rig.matrixWorld.decompose(_tmpV, _tmpQ, _tmpS);
      const localX = e.localOffsetX !== 0 ? e.localOffsetX : fp.centerX;
      const localZ = e.localOffsetZ !== 0 ? e.localOffsetZ : fp.centerZ;
      const worldCenter = new THREE.Vector3(localX, e.opts.fixedTopYOffset ?? fp.baseY, localZ).applyMatrix4(
        e.rig.matrixWorld,
      );

      // Extract yaw around world +Y
      const fwd = new THREE.Vector3(0, 0, 1).applyQuaternion(_tmpQ);
      const yaw = Math.atan2(fwd.x, fwd.z);
      const sx = Math.abs(_tmpS.x) || 1;
      const sz = Math.abs(_tmpS.z) || 1;
      const worldW = fp.width * sx;
      const worldD = fp.depth * sz;

      const margin = e.opts.padMargin ?? (tier === 'pole' ? 0.45 : tier === 'tower' ? 1.15 : 2.6);
      const padW = worldW + margin * 2;
      const padD = worldD + margin * 2;
      const topY = worldCenter.y + 0.04;

      // Sample terrain under center + 4 corners so sloped drops never leave one corner floating!
      const cosY = Math.cos(yaw);
      const sinY = Math.sin(yaw);
      const hw = padW * 0.5;
      const hd = padD * 0.5;
      let minTerrainY = this.env.getTerrainHeightAt(worldCenter.x, worldCenter.z);
      let maxGap = topY - minTerrainY;
      for (const cxSign of [-1, 1]) {
        for (const czSign of [-1, 1]) {
          const lx = cxSign * hw;
          const lz = czSign * hd;
          const wx = worldCenter.x + lx * cosY + lz * sinY;
          const wz = worldCenter.z - lx * sinY + lz * cosY;
          const gy = this.env.getTerrainHeightAt(wx, wz);
          if (gy < minTerrainY) minTerrainY = gy;
          const g = topY - gy;
          if (g > maxGap) maxGap = g;
        }
      }

      // Skip props already deeply seated on flat solid ground (unless alwaysBuildPad, e.g. grandstands)
      const needsFoundation = e.opts.alwaysBuildPad || maxGap > (tier === 'pole' ? 0.35 : 0.45);
      if (!needsFoundation && !isGas) continue;

      const bottomY = isGas
        ? topY - (tier === 'pole' ? 3.2 : tier === 'tower' ? 6.5 : 8.5)
        : Math.min(minTerrainY - (tier === 'pole' ? 2.2 : 3.0), topY - (tier === 'pole' ? 1.6 : 2.4));
      const footingH = Math.max(1.4, topY - bottomY);

      if (tier === 'pole') {
        // Battered octagonal concrete footing right under pole base
        const diam = Math.max(1.35, Math.min(3.4, Math.max(padW, padD)));
        _dummy.position.set(worldCenter.x, bottomY + footingH * 0.5, worldCenter.z);
        _dummy.rotation.set(0, yaw, 0);
        _dummy.scale.set(diam, footingH, diam);
        _dummy.updateMatrix();
        cylFootings.push(_dummy.matrix.clone());

        // Crisp concrete/steel collar cap flush at base
        _dummy.position.set(worldCenter.x, topY - 0.14, worldCenter.z);
        _dummy.scale.set(diam * 0.96, 0.3, diam * 0.96);
        _dummy.updateMatrix();
        caps.push(_dummy.matrix.clone());

        // Realistic narrow shoulder pad extending directly from the road guardrail out to the pole!
        if (e.opts.roadAnchor) {
          const ra = e.opts.roadAnchor;
          const curbEdgeDist = ra.curbOuterDist ?? ra.halfWidth + 1.25;
          const propOutDist =
            (worldCenter.x - ra.x) * ra.outX + (worldCenter.z - ra.z) * ra.outZ;
          const extLen = Math.max(1.6, propOutDist - curbEdgeDist + diam * 0.45);
          const midDist = curbEdgeDist + extLen * 0.5;
          const midX = ra.x + ra.outX * midDist;
          const midZ = ra.z + ra.outZ * midDist;
          const bridgeThick = isGas ? 1.45 : Math.min(1.6, Math.max(0.75, footingH * 0.45));
          _dummy.position.set(midX, topY - bridgeThick * 0.5, midZ);
          _dummy.rotation.set(0, Math.atan2(ra.outX, ra.outZ), 0);
          _dummy.scale.set(Math.max(1.9, diam * 1.15), bridgeThick, extLen);
          _dummy.updateMatrix();
          aprons.push(_dummy.matrix.clone());
        }
      } else if (tier === 'tower') {
        // Stepped spread-footing concrete pier (widens slightly downward like real tower foundations)
        _dummy.position.set(worldCenter.x, bottomY + footingH * 0.5, worldCenter.z);
        _dummy.rotation.set(0, yaw, 0);
        _dummy.scale.set(padW, footingH, padD);
        _dummy.updateMatrix();
        boxFootings.push(_dummy.matrix.clone());

        // Top concrete service collar / slab
        _dummy.position.set(worldCenter.x, topY - 0.22, worldCenter.z);
        _dummy.scale.set(padW + 0.5, 0.44, padD + 0.5);
        _dummy.updateMatrix();
        caps.push(_dummy.matrix.clone());

        // Service pad extension linking road shoulder -> tower base (no giant full-width dirt cliff!)
        if (e.opts.roadAnchor) {
          const ra = e.opts.roadAnchor;
          const curbEdgeDist = ra.curbOuterDist ?? ra.halfWidth + 1.25;
          const propOutDist =
            (worldCenter.x - ra.x) * ra.outX + (worldCenter.z - ra.z) * ra.outZ;
          const extLen = propOutDist - curbEdgeDist + Math.max(padW, padD) * 0.28;
          if (extLen > 1.2) {
            const midDist = curbEdgeDist + extLen * 0.5;
            const bridgeThick = isGas ? 2.1 : 1.15;
            _dummy.position.set(
              ra.x + ra.outX * midDist,
              topY - bridgeThick * 0.5 - 0.04,
              ra.z + ra.outZ * midDist,
            );
            _dummy.rotation.set(0, Math.atan2(ra.outX, ra.outZ), 0);
            _dummy.scale.set(Math.min(7.5, Math.max(3.6, Math.min(padW, padD) * 0.92)), bridgeThick, extLen);
            _dummy.updateMatrix();
            aprons.push(_dummy.matrix.clone());
          }
        }

        // Compact biome-matched talus collar only when rising noticeably above a solid slope
        if (!isGas && maxGap > 1.8) {
          emitTalusSkirt(
            worldCenter.x,
            worldCenter.z,
            topY - 0.4,
            yaw,
            hw + 0.35,
            hd + 0.35,
            e.opts.roadAnchor,
          );
        }
      } else {
        // Wide structure (spectator grandstands, fuel complexes, wide buildings):
        // 1. Concrete retaining plinth deeply anchored below lowest terrain corner
        _dummy.position.set(worldCenter.x, bottomY + footingH * 0.5, worldCenter.z);
        _dummy.rotation.set(0, yaw, 0);
        _dummy.scale.set(padW, footingH, padD);
        _dummy.updateMatrix();
        boxFootings.push(_dummy.matrix.clone());

        // 2. Full terraced spectator/service apron slab right underneath the building
        const slabThick = 0.72;
        _dummy.position.set(worldCenter.x, topY - slabThick * 0.5, worldCenter.z);
        _dummy.scale.set(padW + 1.4, slabThick, padD + 1.4);
        _dummy.updateMatrix();
        aprons.push(_dummy.matrix.clone());

        // 3. Architectural perimeter cap curb around the terrace rim
        _dummy.position.set(worldCenter.x, topY - 0.14, worldCenter.z);
        _dummy.scale.set(padW + 1.75, 0.32, padD + 1.75);
        _dummy.updateMatrix();
        caps.push(_dummy.matrix.clone());

        // 4. Road-side entry walkway connecting terrace flush to the road guardrail shoulder
        if (e.opts.roadAnchor) {
          const ra = e.opts.roadAnchor;
          const curbEdgeDist = ra.curbOuterDist ?? ra.halfWidth + 1.25;
          const propOutDist =
            (worldCenter.x - ra.x) * ra.outX + (worldCenter.z - ra.z) * ra.outZ;
          const extLen = propOutDist - curbEdgeDist + Math.min(padW, padD) * 0.2;
          if (extLen > 1.2) {
            const midDist = curbEdgeDist + extLen * 0.5;
            const walkThick = isGas ? 2.4 : 1.1;
            _dummy.position.set(
              ra.x + ra.outX * midDist,
              Math.max(ra.y, topY) - walkThick * 0.5 - 0.05,
              ra.z + ra.outZ * midDist,
            );
            _dummy.rotation.set(0, Math.atan2(ra.outX, ra.outZ), 0);
            _dummy.scale.set(Math.min(18, Math.max(8, Math.max(padW, padD) * 0.58)), walkThick, extLen);
            _dummy.updateMatrix();
            aprons.push(_dummy.matrix.clone());
          }
        }

        // 5. Full organic 5-band sloped biome-matched talus embankment wrapping around the terrace!
        if (!isGas) {
          emitTalusSkirt(
            worldCenter.x,
            worldCenter.z,
            topY,
            yaw,
            hw + 0.7,
            hd + 0.7,
            e.opts.roadAnchor,
          );
        }
      }
    }

    const emitInst = (
      geo: THREE.BufferGeometry,
      mat: THREE.Material,
      mats: THREE.Matrix4[],
    ) => {
      if (mats.length === 0) return;
      const inst = new THREE.InstancedMesh(geo, mat, mats.length);
      inst.castShadow = false;
      inst.receiveShadow = true;
      inst.userData.sharedGeometry = true;
      inst.userData.sharedMaterial = true;
      for (let i = 0; i < mats.length; i++) {
        inst.setMatrixAt(i, mats[i]);
      }
      inst.instanceMatrix.needsUpdate = true;
      inst.computeBoundingSphere();
      this.group.add(inst);
      this.ownedMeshes.push(inst);
    };

    emitInst(this.unitBatteredCylGeo, this.concreteMat, cylFootings);
    emitInst(this.unitBatteredBoxGeo, this.concreteMat, boxFootings);
    emitInst(this.unitBoxGeo, this.apronMat, aprons);
    emitInst(this.unitBoxGeo, this.capMat, caps);

    if (skirtIdx.length > 0) {
      const sGeo = new THREE.BufferGeometry();
      sGeo.setAttribute('position', new THREE.Float32BufferAttribute(skirtVerts, 3));
      sGeo.setAttribute('uv', new THREE.Float32BufferAttribute(skirtUvs, 2));
      sGeo.setAttribute('color', new THREE.Float32BufferAttribute(skirtColors, 3));
      sGeo.setIndex(skirtIdx);
      sGeo.computeVertexNormals();
      const sMesh = new THREE.Mesh(sGeo, this.env.biomeMat);
      sMesh.castShadow = false;
      sMesh.receiveShadow = true;
      sMesh.matrixAutoUpdate = false;
      sMesh.updateMatrix();
      sMesh.userData.sharedMaterial = true;
      this.group.add(sMesh);
      this.ownedMeshes.push(sMesh);
    }
  }

  public dispose(): void {
    this.disposed = true;
    this.clearOwnedMeshes();
    for (const g of this.ownedGeos) g.dispose();
    this.ownedGeos.length = 0;
    this.concreteMat.dispose();
    this.apronMat.dispose();
    this.capMat.dispose();
    for (const t of this.ownedTextures) t.dispose();
    this.ownedTextures.length = 0;
    this.entries.length = 0;
  }
}
