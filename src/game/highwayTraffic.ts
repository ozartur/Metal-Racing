import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { applyCloseRangeGlareClamp } from './models';

/**
 * Original AAA procedural highway traffic fleet (100% custom silhouettes, zero brand plagiarism).
 * Three distinct archetypes batched via `THREE.InstancedMesh` across all viaducts:
 *   1. `coupe` — low-slung sculpted aero fastback GT
 *   2. `suv`   — muscular electric urban crossover SUV
 *   3. `van`   — aerodynamic cab-over utility shuttle / cargo van
 *
 * Orientation contract:
 *   - Local +Z = front nose (headlights), local -Z = rear tail (brake lamps)
 *   - Local Y = 0.0 = bottom of tires resting flush on asphalt
 */

export type TrafficArchetype = 'coupe' | 'suv' | 'van';

export interface HighwayTrafficInstance {
  originX: number;
  originY: number;
  originZ: number;
  dirX: number;
  dirZ: number;
  normX: number;
  normZ: number;
  laneOffset: number;
  minDist: number;
  maxDist: number;
  speed: number;
  phase: number;
  yaw: number;
  archetype: TrafficArchetype;
  colorHex: number;
}

/** Curated realistic automotive metallic paint palette (no neon bricks!). */
export const HIGHWAY_TRAFFIC_PALETTE: readonly number[] = [
  0xdbe2ea, // arctic pearl metallic
  0x263142, // deep midnight slate
  0x7c8696, // titanium silver
  0x8b1e2d, // burgundy garnet metallic
  0x1e3a5f, // cobalt steel blue
  0x3b424c, // graphite gunmetal
  0x5f6b64, // alpine sage metallic
  0x8f5b3c, // brushed copper bronze
  0x1a1e26, // obsidian metallic
  0xb6bcc6, // liquid platinum
  0x2c4a52, // petrol teal metallic
  0x9a3412, // burnt sienna metallic
];

const _dummy = new THREE.Object3D();
const _tmpMat4 = new THREE.Matrix4();
const _tmpQuat = new THREE.Quaternion();
const _tmpPos = new THREE.Vector3();
const _tmpScale = new THREE.Vector3(1, 1, 1);
const _tmpEuler = new THREE.Euler();
const _tmpColor = new THREE.Color();

function normalizeGeo(raw: THREE.BufferGeometry): THREE.BufferGeometry {
  const g = raw.index ? raw.toNonIndexed() : raw.clone();
  if (!g.attributes.normal) g.computeVertexNormals();
  const count = g.attributes.position.count;
  if (!g.attributes.uv) {
    g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(count * 2), 2));
  }
  for (const k of Object.keys(g.attributes)) {
    if (k !== 'position' && k !== 'normal' && k !== 'uv') {
      g.deleteAttribute(k);
    }
  }
  raw.dispose();
  return g;
}

class Bucket {
  private geos: THREE.BufferGeometry[] = [];

  add(geo: THREE.BufferGeometry, mat?: THREE.Matrix4): void {
    const n = normalizeGeo(geo);
    if (mat) n.applyMatrix4(mat);
    this.geos.push(n);
  }

  addAt(
    geo: THREE.BufferGeometry,
    x: number,
    y: number,
    z: number,
    rx = 0,
    ry = 0,
    rz = 0,
    sx = 1,
    sy = 1,
    sz = 1,
  ): void {
    _tmpPos.set(x, y, z);
    _tmpEuler.set(rx, ry, rz);
    _tmpQuat.setFromEuler(_tmpEuler);
    _tmpScale.set(sx, sy, sz);
    _tmpMat4.compose(_tmpPos, _tmpQuat, _tmpScale);
    this.add(geo, _tmpMat4);
  }

  build(): THREE.BufferGeometry | null {
    if (this.geos.length === 0) return null;
    const merged = mergeGeometries(this.geos, false);
    for (const g of this.geos) g.dispose();
    this.geos.length = 0;
    if (!merged) return null;
    merged.computeBoundingSphere();
    return merged;
  }
}

/** Extrudes a 2D side silhouette drawn in (shapeX -> +Z forward, shapeY -> +Y up) centered on X. */
function extrudeSideProfile(
  shape: THREE.Shape,
  width: number,
  bevelThickness = 0.08,
  bevelSize = 0.06,
  bevelSegments = 2,
): THREE.BufferGeometry {
  const depth = Math.max(0.1, width - bevelThickness * 2);
  const g = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness,
    bevelSize,
    bevelSegments,
  });
  g.translate(0, 0, -depth * 0.5);
  // Rotate so shape +X maps to +Z (forward), shape +Y stays +Y, extrusion depth maps to X
  g.rotateY(-Math.PI / 2);
  return g;
}

/** Adds 4 grounded wheels (matte tire + alloy rim + dark hubcap) touching y = 0.0. */
function addFourWheels(
  bTrim: Bucket,
  bAlloy: Bucket,
  radius: number,
  width: number,
  trackHalfW: number,
  frontZ: number,
  rearZ: number,
): void {
  const zs = [frontZ, rearZ];
  const xs = [-trackHalfW, trackHalfW];
  for (const wz of zs) {
    for (const wx of xs) {
      // Rubber tire
      bTrim.addAt(
        new THREE.CylinderGeometry(radius, radius, width, 16),
        wx,
        radius,
        wz,
        0,
        0,
        Math.PI / 2,
      );
      // Outer metallic alloy dish rim
      const rimOut = wx + Math.sign(wx) * (width * 0.16);
      bAlloy.addAt(
        new THREE.CylinderGeometry(radius * 0.62, radius * 0.62, width * 0.78, 12),
        rimOut,
        radius,
        wz,
        0,
        0,
        Math.PI / 2,
      );
      // Recessed spoke center cap
      bTrim.addAt(
        new THREE.CylinderGeometry(radius * 0.24, radius * 0.28, width * 0.86, 8),
        rimOut + Math.sign(wx) * 0.02,
        radius,
        wz,
        0,
        0,
        Math.PI / 2,
      );
    }
  }
}

interface ArchetypeGeos {
  body: THREE.BufferGeometry;
  trim: THREE.BufferGeometry;
  glass: THREE.BufferGeometry;
  alloy: THREE.BufferGeometry;
  headLight: THREE.BufferGeometry;
  tailLight: THREE.BufferGeometry;
  noseZ: number;
  tailZ: number;
  beamWidth: number;
}

/* -------------------------------------------------------------------------- */
/* 1. Original Aero Fastback Coupe                                            */
/* -------------------------------------------------------------------------- */

function buildCoupeGeos(): ArchetypeGeos {
  const bBody = new Bucket();
  const bTrim = new Bucket();
  const bGlass = new Bucket();
  const bAlloy = new Bucket();
  const bHead = new Bucket();
  const bTail = new Bucket();

  // Lower sculpted aero body + wedged nose + integrated ducktail rear
  const hull = new THREE.Shape();
  hull.moveTo(-2.22, 0.28);
  hull.lineTo(2.14, 0.26);
  hull.lineTo(2.32, 0.42);
  hull.lineTo(2.26, 0.66); // low nose tip
  hull.lineTo(1.75, 0.80); // sculpted hood slope
  hull.lineTo(0.84, 0.88); // cowl base
  hull.lineTo(-1.35, 0.90); // clean beltline
  hull.lineTo(-2.14, 0.96); // subtle ducktail lip
  hull.lineTo(-2.28, 0.84);
  hull.lineTo(-2.30, 0.44);
  hull.closePath();
  bBody.add(extrudeSideProfile(hull, 1.92, 0.09, 0.07, 2));

  // Fastback roof canopy arch (painted metal shell with recessed glass)
  const roof = new THREE.Shape();
  roof.moveTo(-1.62, 0.86);
  roof.lineTo(0.86, 0.86);
  roof.lineTo(0.18, 1.28); // raked A-pillar line
  roof.lineTo(-0.56, 1.32); // low peak
  roof.lineTo(-1.68, 0.92); // sweeping fastback C-pillar
  roof.closePath();
  bBody.add(extrudeSideProfile(roof, 1.48, 0.08, 0.05, 2));

  // Dark tinted panoramic wraparound glass (windshield + side windows + fastback rear)
  const glassShape = new THREE.Shape();
  glassShape.moveTo(-1.46, 0.91);
  glassShape.lineTo(0.76, 0.90);
  glassShape.lineTo(0.14, 1.23);
  glassShape.lineTo(-0.52, 1.26);
  glassShape.lineTo(-1.48, 0.94);
  glassShape.closePath();
  bGlass.add(extrudeSideProfile(glassShape, 1.54, 0.03, 0.02, 1));
  // Front raked windshield inset slightly proud of hood cowl
  bGlass.addAt(new THREE.BoxGeometry(1.36, 0.44, 0.08), 0, 1.07, 0.56, -0.94, 0, 0);
  // Rear sloped louver window
  bGlass.addAt(new THREE.BoxGeometry(1.28, 0.42, 0.07), 0, 1.11, -1.04, 1.18, 0, 0);

  // Subtle hood aero crease + roof shark-fin antenna + side mirrors
  bBody.addAt(new THREE.BoxGeometry(0.06, 0.12, 0.28), 0, 1.36, -0.78);
  [-0.98, 0.98].forEach((sx) => {
    bTrim.addAt(new THREE.BoxGeometry(0.18, 0.09, 0.24), sx, 0.92, 0.52);
    bTrim.addAt(new THREE.BoxGeometry(0.10, 0.10, 2.30), sx * 0.96, 0.24, -0.02); // side skirts
  });

  // Front aero splitter, intake grille & rear diffuser + twin exhaust tips
  bTrim.addAt(new THREE.BoxGeometry(1.88, 0.07, 0.28), 0, 0.21, 2.24);
  bTrim.addAt(new THREE.BoxGeometry(1.32, 0.20, 0.10), 0, 0.40, 2.31);
  bTrim.addAt(new THREE.BoxGeometry(1.74, 0.22, 0.16), 0, 0.34, -2.28);
  [-0.62, 0.62].forEach((ex) => {
    bAlloy.addAt(new THREE.CylinderGeometry(0.055, 0.062, 0.18, 10), ex, 0.30, -2.35, Math.PI / 2, 0, 0);
  });

  // Crisp slim LED blade headlights (warm-white signature)
  [-0.68, 0.68].forEach((hx) => {
    bTrim.addAt(new THREE.BoxGeometry(0.46, 0.10, 0.08), hx, 0.66, 2.29);
    bHead.addAt(new THREE.BoxGeometry(0.40, 0.065, 0.05), hx, 0.66, 2.33);
  });
  // Recessed continuous rear crimson LED lightbar + twin outer brake accents
  bTrim.addAt(new THREE.BoxGeometry(1.76, 0.12, 0.08), 0, 0.78, -2.28);
  bTail.addAt(new THREE.BoxGeometry(1.64, 0.055, 0.04), 0, 0.78, -2.32);
  [-0.70, 0.70].forEach((tx) => {
    bTail.addAt(new THREE.BoxGeometry(0.28, 0.09, 0.045), tx, 0.78, -2.325);
  });

  addFourWheels(bTrim, bAlloy, 0.35, 0.26, 0.90, 1.38, -1.36);

  return {
    body: bBody.build()!,
    trim: bTrim.build()!,
    glass: bGlass.build()!,
    alloy: bAlloy.build()!,
    headLight: bHead.build()!,
    tailLight: bTail.build()!,
    noseZ: 2.35,
    tailZ: -2.35,
    beamWidth: 2.6,
  };
}

/* -------------------------------------------------------------------------- */
/* 2. Original Urban Electric Crossover SUV                                   */
/* -------------------------------------------------------------------------- */

function buildSuvGeos(): ArchetypeGeos {
  const bBody = new Bucket();
  const bTrim = new Bucket();
  const bGlass = new Bucket();
  const bAlloy = new Bucket();
  const bHead = new Bucket();
  const bTail = new Bucket();

  // Lower muscular sculpted crossover hull
  const hull = new THREE.Shape();
  hull.moveTo(-2.36, 0.34);
  hull.lineTo(2.26, 0.32);
  hull.lineTo(2.44, 0.50);
  hull.lineTo(2.40, 0.94); // upright sculpted fascia
  hull.lineTo(1.88, 1.06); // flat clamshell hood
  hull.lineTo(1.06, 1.12);
  hull.lineTo(-1.82, 1.14);
  hull.lineTo(-2.40, 1.08);
  hull.lineTo(-2.46, 0.52);
  hull.closePath();
  bBody.add(extrudeSideProfile(hull, 2.02, 0.09, 0.07, 2));

  // Floating upper cabin roof cap
  const cabin = new THREE.Shape();
  cabin.moveTo(-2.14, 1.08);
  cabin.lineTo(1.02, 1.08);
  cabin.lineTo(0.42, 1.66);
  cabin.lineTo(-1.76, 1.68);
  cabin.lineTo(-2.22, 1.24);
  cabin.closePath();
  bBody.add(extrudeSideProfile(cabin, 1.66, 0.08, 0.05, 2));

  // Wraparound tinted SUV greenhouse
  const greenhouse = new THREE.Shape();
  greenhouse.moveTo(-1.98, 1.14);
  greenhouse.lineTo(0.92, 1.14);
  greenhouse.lineTo(0.38, 1.59);
  greenhouse.lineTo(-1.68, 1.61);
  greenhouse.lineTo(-2.06, 1.24);
  greenhouse.closePath();
  bGlass.add(extrudeSideProfile(greenhouse, 1.72, 0.03, 0.02, 1));
  bGlass.addAt(new THREE.BoxGeometry(1.52, 0.56, 0.08), 0, 1.38, 0.72, -0.78, 0, 0);
  bGlass.addAt(new THREE.BoxGeometry(1.48, 0.44, 0.08), 0, 1.38, -2.02, 0.58, 0, 0);

  // Rugged lower cladding, wheel arch flares, front/rear skid plates & roof rails
  bTrim.addAt(new THREE.BoxGeometry(2.08, 0.24, 4.74), 0, 0.42, -0.02);
  bAlloy.addAt(new THREE.BoxGeometry(1.24, 0.14, 0.16), 0, 0.34, 2.40);
  bAlloy.addAt(new THREE.BoxGeometry(1.30, 0.14, 0.16), 0, 0.34, -2.42);
  [-0.70, 0.70].forEach((rx) => {
    bAlloy.addAt(new THREE.BoxGeometry(0.06, 0.07, 2.25), rx, 1.74, -0.72);
    bTrim.addAt(new THREE.BoxGeometry(0.07, 0.06, 0.18), rx, 1.70, 0.25);
    bTrim.addAt(new THREE.BoxGeometry(0.07, 0.06, 0.18), rx, 1.70, -1.65);
  });
  [-1.06, 1.06].forEach((sx) => {
    bTrim.addAt(new THREE.BoxGeometry(0.20, 0.12, 0.28), sx, 1.18, 0.64);
  });

  // Subtle recessed dark grille + dual stacked LED headlamps
  bTrim.addAt(new THREE.BoxGeometry(1.18, 0.30, 0.08), 0, 0.76, 2.42);
  [-0.78, 0.78].forEach((hx) => {
    bTrim.addAt(new THREE.BoxGeometry(0.32, 0.28, 0.08), hx, 0.88, 2.41);
    bHead.addAt(new THREE.BoxGeometry(0.28, 0.06, 0.045), hx, 0.96, 2.45);
    bHead.addAt(new THREE.BoxGeometry(0.18, 0.09, 0.045), hx, 0.81, 2.45);
  });

  // Split C-blade rear crimson LED taillights
  [-0.76, 0.76].forEach((tx) => {
    bTrim.addAt(new THREE.BoxGeometry(0.46, 0.16, 0.08), tx, 1.00, -2.42);
    bTail.addAt(new THREE.BoxGeometry(0.40, 0.07, 0.045), tx, 1.02, -2.46);
    bTail.addAt(new THREE.BoxGeometry(0.09, 0.22, 0.045), tx + Math.sign(tx) * 0.16, 0.94, -2.46);
  });

  addFourWheels(bTrim, bAlloy, 0.41, 0.28, 0.95, 1.50, -1.48);

  return {
    body: bBody.build()!,
    trim: bTrim.build()!,
    glass: bGlass.build()!,
    alloy: bAlloy.build()!,
    headLight: bHead.build()!,
    tailLight: bTail.build()!,
    noseZ: 2.46,
    tailZ: -2.46,
    beamWidth: 2.8,
  };
}

/* -------------------------------------------------------------------------- */
/* 3. Original Aerodynamic Cab-Over Cargo Shuttle / Van                       */
/* -------------------------------------------------------------------------- */

function buildVanGeos(): ArchetypeGeos {
  const bBody = new Bucket();
  const bTrim = new Bucket();
  const bGlass = new Bucket();
  const bAlloy = new Bucket();
  const bHead = new Bucket();
  const bTail = new Bucket();

  // Chamfered monolithic cargo van silhouette
  const hull = new THREE.Shape();
  hull.moveTo(-2.62, 0.36);
  hull.lineTo(2.44, 0.34);
  hull.lineTo(2.64, 0.52);
  hull.lineTo(2.62, 1.08);
  hull.lineTo(2.26, 1.32); // short aero nose hood
  hull.lineTo(1.76, 1.98); // raked panoramic windshield
  hull.lineTo(1.42, 2.08); // smooth roof bow
  hull.lineTo(-2.46, 2.08);
  hull.lineTo(-2.64, 1.90);
  hull.lineTo(-2.66, 0.56);
  hull.closePath();
  bBody.add(extrudeSideProfile(hull, 2.08, 0.08, 0.06, 2));

  // Panoramic cab windshield + side cab windows
  bGlass.addAt(new THREE.BoxGeometry(1.86, 0.68, 0.10), 0, 1.62, 2.04, -0.66, 0, 0);
  [-1.05, 1.05].forEach((sx) => {
    bGlass.addAt(new THREE.BoxGeometry(0.06, 0.54, 0.92), sx, 1.54, 1.36);
    // Dark lower rub-strip cladding along cargo bay
    bTrim.addAt(new THREE.BoxGeometry(0.08, 0.24, 4.96), sx * 0.99, 0.54, -0.02);
    // Side mirror arm
    bTrim.addAt(new THREE.BoxGeometry(0.22, 0.24, 0.16), sx + Math.sign(sx) * 0.06, 1.38, 1.72);
    // Vertical rear pillar LED tail lamps
    bTrim.addAt(new THREE.BoxGeometry(0.16, 0.86, 0.08), sx * 0.90, 1.12, -2.64);
    bTail.addAt(new THREE.BoxGeometry(0.10, 0.72, 0.045), sx * 0.90, 1.12, -2.68);
  });

  // Front/rear protective commercial bumpers + grille slot
  bTrim.addAt(new THREE.BoxGeometry(2.14, 0.30, 0.24), 0, 0.44, 2.60);
  bTrim.addAt(new THREE.BoxGeometry(1.38, 0.22, 0.08), 0, 0.78, 2.63);
  bTrim.addAt(new THREE.BoxGeometry(2.14, 0.26, 0.22), 0, 0.44, -2.62);
  // Subtle roof utility climate pod
  bTrim.addAt(new THREE.BoxGeometry(1.06, 0.18, 1.16), 0, 2.16, -0.35);
  bAlloy.addAt(new THREE.BoxGeometry(0.76, 0.10, 0.14), 0, 2.16, 0.24);

  // Dual recessed LED headlamp housings
  [-0.78, 0.78].forEach((hx) => {
    bTrim.addAt(new THREE.BoxGeometry(0.38, 0.18, 0.08), hx, 0.92, 2.61);
    bHead.addAt(new THREE.BoxGeometry(0.30, 0.10, 0.045), hx, 0.92, 2.65);
  });

  // Rear center third brake lamp
  bTail.addAt(new THREE.BoxGeometry(0.46, 0.06, 0.045), 0, 2.00, -2.64);

  addFourWheels(bTrim, bAlloy, 0.39, 0.27, 0.96, 1.72, -1.66);

  return {
    body: bBody.build()!,
    trim: bTrim.build()!,
    glass: bGlass.build()!,
    alloy: bAlloy.build()!,
    headLight: bHead.build()!,
    tailLight: bTail.build()!,
    noseZ: 2.66,
    tailZ: -2.68,
    beamWidth: 3.0,
  };
}

/* -------------------------------------------------------------------------- */
/* Soft Ground-Hugging Headlight & Taillight Pool Texture (Zero GC!)          */
/* -------------------------------------------------------------------------- */

function buildCarGlowPoolTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, 128, 256);

  // With PlaneGeometry.rotateX(-PI/2):
  //   top of canvas (y=0..128, UV v=1..0.5) maps to local -Z (REAR)
  //   bottom of canvas (y=128..256, UV v=0.5..0) maps to local +Z (FRONT)

  // Rear soft crimson brake reflection (-Z, placed past rear bumper)
  const tg = ctx.createRadialGradient(64, 84, 6, 64, 52, 48);
  tg.addColorStop(0.0, 'rgba(255, 42, 68, 0.55)');
  tg.addColorStop(0.45, 'rgba(255, 34, 58, 0.18)');
  tg.addColorStop(1.0, 'rgba(255, 34, 58, 0.0)');
  ctx.fillStyle = tg;
  ctx.fillRect(0, 0, 128, 128);

  // Front twin warm-white soft headlight cones (+Z, fanning ahead of bumper)
  [-22, 22].forEach((ox) => {
    const g = ctx.createRadialGradient(64 + ox, 160, 4, 64 + ox, 212, 62);
    g.addColorStop(0.0, 'rgba(255, 244, 214, 0.72)');
    g.addColorStop(0.35, 'rgba(255, 236, 190, 0.28)');
    g.addColorStop(1.0, 'rgba(255, 236, 190, 0.0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 128, 128, 128);
  });

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.needsUpdate = true;
  return tex;
}

/** Ground-hugging soft headlight beam + rear crimson reflection pool for semi-trucks on overpasses. */
export function createTruckRoadGlowMesh(
  isNightLike: boolean,
  sharedTex?: THREE.CanvasTexture,
): { mesh: THREE.Mesh; ownedTex: THREE.CanvasTexture | null; mat: THREE.MeshBasicMaterial; geo: THREE.PlaneGeometry } {
  const ownedTex = sharedTex ? null : buildCarGlowPoolTexture();
  const tex = sharedTex ?? ownedTex!;
  const geo = new THREE.PlaneGeometry(4.6, 30.0);
  geo.rotateX(-Math.PI / 2);
  const mat = new THREE.MeshBasicMaterial({
    map: tex,
    transparent: true,
    opacity: isNightLike ? 0.58 : 0.12,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const mesh = new THREE.Mesh(geo, mat);
  // Centered cleanly so red glow trails behind trailer bumper (-6m) and warm cones fan ahead of nose (+6m)
  mesh.position.set(0, 0.06, -0.3);
  mesh.renderOrder = 3;
  return { mesh, ownedTex, mat, geo };
}

/* -------------------------------------------------------------------------- */
/* Batched InstancedMesh Highway Traffic Controller                           */
/* -------------------------------------------------------------------------- */

interface ArchetypeBatch {
  items: HighwayTrafficInstance[];
  meshes: THREE.InstancedMesh[];
  glowMesh: THREE.InstancedMesh;
}

export class HighwayTrafficBatch {
  public readonly group = new THREE.Group();
  private readonly batches: ArchetypeBatch[] = [];
  private readonly disposableGeos: THREE.BufferGeometry[] = [];
  private readonly disposableMats: THREE.Material[] = [];
  private readonly glowTex: THREE.CanvasTexture;

  constructor(instances: HighwayTrafficInstance[], isNightLike: boolean) {
    this.glowTex = buildCarGlowPoolTexture();

    const byType: Record<TrafficArchetype, HighwayTrafficInstance[]> = {
      coupe: [],
      suv: [],
      van: [],
    };
    for (const inst of instances) {
      byType[inst.archetype].push(inst);
    }

    const bodyMat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      roughness: 0.5,
      metalness: 0.42,
      clearcoat: 0.0,
      clearcoatRoughness: 0.55,
      envMapIntensity: 0.35,
    });
    const trimMat = new THREE.MeshStandardMaterial({
      color: 0x161a22,
      roughness: 0.84,
      metalness: 0.14,
    });
    const glassMat = new THREE.MeshPhysicalMaterial({
      color: 0x091322,
      roughness: 0.24,
      metalness: 0.55,
      clearcoat: 0.25,
      clearcoatRoughness: 0.38,
      envMapIntensity: 0.38,
    });
    const alloyMat = new THREE.MeshStandardMaterial({
      color: 0xd0d9e4,
      roughness: 0.24,
      metalness: 0.92,
    });
    const lowVisUniform = { value: isNightLike ? 1.0 : 0.0 };
    applyCloseRangeGlareClamp(bodyMat, lowVisUniform);
    applyCloseRangeGlareClamp(glassMat, lowVisUniform);
    applyCloseRangeGlareClamp(alloyMat, lowVisUniform);
    const headLightMat = new THREE.MeshBasicMaterial({
      color: isNightLike ? 0xfff7e0 : 0xeef2f6,
      toneMapped: false,
    });
    const tailLightMat = new THREE.MeshBasicMaterial({
      color: isNightLike ? 0xff243c : 0xc81e32,
      toneMapped: false,
    });
    const glowMat = new THREE.MeshBasicMaterial({
      map: this.glowTex,
      transparent: true,
      opacity: isNightLike ? 0.56 : 0.11,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });

    this.disposableMats.push(bodyMat, trimMat, glassMat, alloyMat, headLightMat, tailLightMat, glowMat);

    const builders: Record<TrafficArchetype, () => ArchetypeGeos> = {
      coupe: buildCoupeGeos,
      suv: buildSuvGeos,
      van: buildVanGeos,
    };

    (['coupe', 'suv', 'van'] as const).forEach((type) => {
      const items = byType[type];
      if (items.length === 0) return;

      const geos = builders[type]();
      const glowGeo = new THREE.PlaneGeometry(geos.beamWidth * 1.4, (geos.noseZ - geos.tailZ) + 12.5);
      glowGeo.rotateX(-Math.PI / 2);
      // Centered so rear tail reflection trails behind -Z bumper and headlights fan ahead of +Z nose
      glowGeo.translate(0, 0.05, 0.0);

      this.disposableGeos.push(
        geos.body,
        geos.trim,
        geos.glass,
        geos.alloy,
        geos.headLight,
        geos.tailLight,
        glowGeo,
      );

      const count = items.length;
      const bodyInst = new THREE.InstancedMesh(geos.body, bodyMat, count);
      const trimInst = new THREE.InstancedMesh(geos.trim, trimMat, count);
      const glassInst = new THREE.InstancedMesh(geos.glass, glassMat, count);
      const alloyInst = new THREE.InstancedMesh(geos.alloy, alloyMat, count);
      const headInst = new THREE.InstancedMesh(geos.headLight, headLightMat, count);
      const tailInst = new THREE.InstancedMesh(geos.tailLight, tailLightMat, count);
      const glowInst = new THREE.InstancedMesh(glowGeo, glowMat, count);

      for (let i = 0; i < count; i++) {
        _tmpColor.setHex(items[i].colorHex);
        bodyInst.setColorAt(i, _tmpColor);
      }
      if (bodyInst.instanceColor) bodyInst.instanceColor.needsUpdate = true;

      const meshes = [bodyInst, trimInst, glassInst, alloyInst, headInst, tailInst];
      for (const m of meshes) {
        m.castShadow = false;
        m.receiveShadow = false;
        m.frustumCulled = false;
        m.userData.sharedGeometry = true;
        m.userData.sharedMaterial = true;
        this.group.add(m);
      }
      glowInst.castShadow = false;
      glowInst.receiveShadow = false;
      glowInst.frustumCulled = false;
      glowInst.renderOrder = 3;
      glowInst.userData.sharedGeometry = true;
      glowInst.userData.sharedMaterial = true;
      this.group.add(glowInst);

      this.batches.push({ items, meshes, glowMesh: glowInst });
    });

    this.update(0);
  }

  public getGlowTexture(): THREE.CanvasTexture {
    return this.glowTex;
  }

  public update(trafficTime: number): void {
    for (let b = 0; b < this.batches.length; b++) {
      const batch = this.batches[b];
      const { items, meshes, glowMesh } = batch;
      for (let i = 0; i < items.length; i++) {
        const tr = items[i];
        const travelLen = Math.max(10, tr.maxDist - tr.minDist);
        const u = (tr.phase + (trafficTime * tr.speed) / travelLen) % 1;
        const dist = tr.minDist + u * travelLen;

        _dummy.position.set(
          tr.originX + tr.dirX * dist + tr.normX * tr.laneOffset,
          tr.originY,
          tr.originZ + tr.dirZ * dist + tr.normZ * tr.laneOffset,
        );
        _dummy.rotation.set(0, tr.yaw, 0);
        _dummy.scale.set(1, 1, 1);
        _dummy.updateMatrix();

        for (let m = 0; m < meshes.length; m++) {
          meshes[m].setMatrixAt(i, _dummy.matrix);
        }
        glowMesh.setMatrixAt(i, _dummy.matrix);
      }
      for (let m = 0; m < meshes.length; m++) {
        meshes[m].instanceMatrix.needsUpdate = true;
      }
      glowMesh.instanceMatrix.needsUpdate = true;
    }
  }

  public dispose(): void {
    for (const g of this.disposableGeos) g.dispose();
    this.disposableGeos.length = 0;
    for (const m of this.disposableMats) m.dispose();
    this.disposableMats.length = 0;
    this.glowTex.dispose();
  }
}
