import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { DetourSignRig, ExcavatorRig, SemiTruckRig, TacticalCraneOrTowerRig } from './models';

/**
 * Shared AAA procedural PBR asset library for road traffic & hazard elements
 * that were previously boxy placeholders:
 * 1. Semi-Truck 18-Wheeler (`buildSemiTruckAAA`) — beveled aero sleeper cab,
 *    louvered chrome grille, curved exhaust stacks, corrugated ribbed trailer,
 *    Thermo-King reefer unit, rear barn doors w/ locking bars, DOT tape & 10 deep-tread wheels.
 * 2. Tracked Hydraulic Excavator (`buildExcavatorAAA`) — extruded gooseneck boom/stick,
 *    hydraulic cylinders & hoses, stadium crawler tracks w/ grousers, cast counterweight,
 *    ROPS cab, C-curved toothed bucket & sculpted rubble pit.
 * 3. Roadwork Traffic Cone (`buildRoadworkConeAAA`) — lathed weighted rubber base,
 *    molded PVC cone, dual micro-prismatic retro-reflective collars.
 * 4. Mobile Solar LED Detour Arrow Board (`buildDetourArrowSignAAA`) — wheeled A-frame
 *    trailer, outrigger jacks, battery cabinet, tilted solar panel, octagonal hood &
 *    recessed multi-diode chevron clusters.
 * 5. Burned-Out Buggy Wreck (`buildRoadsideWreckAAA`) — sculpted crumpled wedge shell,
 *    twisted tubular roll-cage, exposed V8 block, deflated tires, charred rim & scorch decal.
 * 6. Tactical Lattice Crane / Comms Tower (`buildTacticalCraneOrTowerAAA`) — open 4-chord
 *    lattice steel mast & jib boom, concrete counterweight slabs, hoist cables,
 *    corrugated ISO cargo container, or EMP comms mast w/ radar dish.
 *
 * Performance & Memory Rules:
 * - Static sub-parts are merged per material via `BufferGeometryUtils.mergeGeometries`.
 * - Shared textures & materials are cached once and tagged `userData.sharedMaterial = true`.
 * - Exact rig interface & pivot compatibility with `trafficEvents.ts` and `highwayOverpass.ts`.
 */

/* -------------------------------------------------------------------------- */
/* Module-Scope Reusable Math Helpers (Zero GC)                               */
/* -------------------------------------------------------------------------- */

const _mat4 = new THREE.Matrix4();
const _quat = new THREE.Quaternion();
const _pos = new THREE.Vector3();
const _scale = new THREE.Vector3(1, 1, 1);
const _up = new THREE.Vector3(0, 1, 0);
const _dir = new THREE.Vector3();
const _mid = new THREE.Vector3();
const _pA = new THREE.Vector3();
const _pB = new THREE.Vector3();

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')!];
}

function makeTex(
  canvas: HTMLCanvasElement,
  isSrgb: boolean,
  rx = 1,
  ry = 1,
  aniso = 8,
  clamp = false,
): THREE.CanvasTexture {
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = isSrgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.wrapS = clamp ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
  t.wrapT = clamp ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
  if (!clamp) t.repeat.set(rx, ry);
  t.anisotropy = aniso;
  t.needsUpdate = true;
  return t;
}

function tagSharedMat<T extends THREE.Material>(m: T): T {
  m.userData.sharedMaterial = true;
  return m;
}

function tagSharedGeo<T extends THREE.BufferGeometry>(g: T): T {
  g.userData.sharedGeometry = true;
  return g;
}

/* -------------------------------------------------------------------------- */
/* Per-Material Geometry Merger                                               */
/* -------------------------------------------------------------------------- */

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

class GeoBucket {
  private list: THREE.BufferGeometry[] = [];

  add(geo: THREE.BufferGeometry, matrix?: THREE.Matrix4): void {
    const n = normalizeGeo(geo);
    if (matrix) n.applyMatrix4(matrix);
    this.list.push(n);
  }

  addAt(
    geo: THREE.BufferGeometry,
    px: number,
    py: number,
    pz: number,
    rx = 0,
    ry = 0,
    rz = 0,
    sx = 1,
    sy = 1,
    sz = 1,
  ): void {
    _pos.set(px, py, pz);
    _quat.setFromEuler(new THREE.Euler(rx, ry, rz));
    _scale.set(sx, sy, sz);
    _mat4.compose(_pos, _quat, _scale);
    this.add(geo, _mat4);
  }

  addTube(
    x0: number,
    y0: number,
    z0: number,
    x1: number,
    y1: number,
    z1: number,
    r: number,
    segs = 6,
  ): void {
    _pA.set(x0, y0, z0);
    _pB.set(x1, y1, z1);
    _dir.subVectors(_pB, _pA);
    const len = _dir.length();
    if (len < 0.001) return;
    _mid.addVectors(_pA, _pB).multiplyScalar(0.5);
    _dir.normalize();
    _quat.setFromUnitVectors(_up, _dir);
    _scale.set(1, 1, 1);
    _mat4.compose(_mid, _quat, _scale);
    this.add(new THREE.CylinderGeometry(r, r, len, segs, 1, false), _mat4);
  }

  build(mat: THREE.Material, castShadow = false, receiveShadow = true): THREE.Mesh | null {
    if (this.list.length === 0) return null;
    const merged = mergeGeometries(this.list, false);
    for (const g of this.list) g.dispose();
    this.list.length = 0;
    if (!merged) return null;
    merged.computeBoundingSphere();
    const mesh = new THREE.Mesh(merged, mat);
    mesh.castShadow = castShadow;
    mesh.receiveShadow = receiveShadow;
    return mesh;
  }
}

/* -------------------------------------------------------------------------- */
/* Procedural PBR Texture Cache                                               */
/* -------------------------------------------------------------------------- */

interface RoadAssetsCache {
  // Textures
  trailerAlbedo: THREE.CanvasTexture;
  trailerBump: THREE.CanvasTexture;
  trailerRough: THREE.CanvasTexture;
  steelAlbedo: THREE.CanvasTexture;
  steelRough: THREE.CanvasTexture;
  steelBump: THREE.CanvasTexture;
  hazardAlbedo: THREE.CanvasTexture;
  hazardRough: THREE.CanvasTexture;
  containerAlbedo: THREE.CanvasTexture;
  containerBump: THREE.CanvasTexture;
  gravelAlbedo: THREE.CanvasTexture;
  gravelBump: THREE.CanvasTexture;
  concreteAlbedo: THREE.CanvasTexture;
  concreteBump: THREE.CanvasTexture;
  tireTreadBump: THREE.CanvasTexture;
  reflectiveAlbedo: THREE.CanvasTexture;
  solarAlbedo: THREE.CanvasTexture;
  rustedCharAlbedo: THREE.CanvasTexture;
  rustedCharBump: THREE.CanvasTexture;
  scorchAlpha: THREE.CanvasTexture;
  // Shared Materials
  trailerMat: THREE.MeshStandardMaterial;
  steelDarkMat: THREE.MeshStandardMaterial;
  steelMidMat: THREE.MeshStandardMaterial;
  chromeMat: THREE.MeshStandardMaterial;
  tireMat: THREE.MeshStandardMaterial;
  glassMat: THREE.MeshPhysicalMaterial;
  hazardMat: THREE.MeshStandardMaterial;
  dotTapeMat: THREE.MeshStandardMaterial;
  reeferWhiteMat: THREE.MeshStandardMaterial;
  yellowMachMat: THREE.MeshStandardMaterial;
  concreteMat: THREE.MeshStandardMaterial;
  gravelMat: THREE.MeshStandardMaterial;
  coneOrangeMat: THREE.MeshStandardMaterial;
  coneBaseMat: THREE.MeshStandardMaterial;
  reflectiveMat: THREE.MeshStandardMaterial;
  solarMat: THREE.MeshPhysicalMaterial;
  rustWreckMat: THREE.MeshStandardMaterial;
  scorchDecalMat: THREE.MeshBasicMaterial;
  containerRedMat: THREE.MeshStandardMaterial;
  headlightMat: THREE.MeshBasicMaterial;
  tailGlowMat: THREE.MeshBasicMaterial;
  // Shared Geometries
  semiTireGeo: THREE.LatheGeometry;
  semiRimGeo: THREE.CylinderGeometry;
  semiHubGeo: THREE.CylinderGeometry;
  coneBaseGeo: THREE.LatheGeometry;
  coneBodyGeo: THREE.LatheGeometry;
  coneCollarLoGeo: THREE.CylinderGeometry;
  coneCollarHiGeo: THREE.CylinderGeometry;
  wreckTireGeo: THREE.LatheGeometry;
}

let cached: RoadAssetsCache | null = null;
const _towerAccentMats = new Map<number, THREE.MeshStandardMaterial>();

function buildTrailerMaps(aniso: number) {
  const w = 512;
  const h = 256;
  const [ac, ax] = makeCanvas(w, h);
  const [bc, bx] = makeCanvas(w, h);
  const [rc, rx] = makeCanvas(w, h);
  const rng = mulberry32(3107);

  ax.fillStyle = '#e5e9ef';
  ax.fillRect(0, 0, w, h);
  bx.fillStyle = '#808080';
  bx.fillRect(0, 0, w, h);
  rx.fillStyle = '#707070';
  rx.fillRect(0, 0, w, h);

  // Corrugated vertical aluminum ribs & rivet columns
  for (let x = 0; x < w; x += 16) {
    ax.fillStyle = 'rgba(255,255,255,0.45)';
    ax.fillRect(x, 0, 5, h);
    ax.fillStyle = 'rgba(70,80,96,0.22)';
    ax.fillRect(x + 11, 0, 5, h);
    bx.fillStyle = '#d4d4d4';
    bx.fillRect(x, 0, 6, h);
    bx.fillStyle = '#484848';
    bx.fillRect(x + 10, 0, 6, h);
  }
  // Horizontal sheet seam lines & aluminum top/bottom rail trim
  ax.fillStyle = '#cbd5e1';
  ax.fillRect(0, 0, w, 18);
  ax.fillRect(0, h - 22, w, 22);
  // Subtle logistics badge band (clean geometric racing stripe)
  ax.fillStyle = 'rgba(30,41,59,0.12)';
  ax.fillRect(0, 96, w, 64);

  // Road spray grime along lower third
  const grime = ax.createLinearGradient(0, h - 90, 0, h);
  grime.addColorStop(0, 'rgba(60,52,44,0)');
  grime.addColorStop(1, 'rgba(54,44,36,0.42)');
  ax.fillStyle = grime;
  ax.fillRect(0, h - 90, w, 90);
  rx.fillStyle = 'rgba(200,200,200,0.45)';
  rx.fillRect(0, h - 42, w, 42);

  // Vertical rain streaks & rivet dots
  for (let i = 0; i < 60; i++) {
    const x = rng() * w;
    const len = 30 + rng() * 90;
    const g = ax.createLinearGradient(0, 18, 0, 18 + len);
    g.addColorStop(0, 'rgba(42,48,58,0.22)');
    g.addColorStop(1, 'rgba(42,48,58,0)');
    ax.fillStyle = g;
    ax.fillRect(x, 18, 2 + rng() * 3, len);
  }
  // DOT red/white conspicuity reflective tape along bottom rail
  for (let x = 0; x < w; x += 48) {
    ax.fillStyle = (x / 48) % 2 === 0 ? '#dc2626' : '#f8fafc';
    ax.fillRect(x, h - 18, 44, 10);
  }

  return {
    albedo: makeTex(ac, true, 1, 1, aniso),
    bump: makeTex(bc, false, 1, 1, aniso),
    rough: makeTex(rc, false, 1, 1, aniso),
  };
}

function buildContainerMaps(aniso: number) {
  const w = 512;
  const h = 256;
  const [ac, ax] = makeCanvas(w, h);
  const [bc, bx] = makeCanvas(w, h);
  const rng = mulberry32(8821);

  ax.fillStyle = '#b91c1c';
  ax.fillRect(0, 0, w, h);
  bx.fillStyle = '#808080';
  bx.fillRect(0, 0, w, h);

  // Deep trapezoidal ISO shipping container ribs
  for (let x = 20; x < w - 20; x += 24) {
    ax.fillStyle = 'rgba(255,140,140,0.2)';
    ax.fillRect(x, 18, 8, h - 36);
    ax.fillStyle = 'rgba(40,8,8,0.34)';
    ax.fillRect(x + 12, 18, 10, h - 36);
    bx.fillStyle = '#ececec';
    bx.fillRect(x, 18, 10, h - 36);
    bx.fillStyle = '#282828';
    bx.fillRect(x + 12, 18, 10, h - 36);
  }
  // Corner frame & white shipping stencil
  ax.strokeStyle = '#7f1d1d';
  ax.lineWidth = 14;
  ax.strokeRect(7, 7, w - 14, h - 14);
  ax.fillStyle = 'rgba(248,250,252,0.72)';
  ax.font = 'bold 26px monospace';
  ax.fillText('MR-4092  22G1', 42, 62);
  ax.fillRect(42, 74, 110, 6);

  // Scuffs & rust drips
  for (let i = 0; i < 240; i++) {
    ax.fillStyle = rng() > 0.5 ? 'rgba(60,24,14,0.32)' : 'rgba(180,185,192,0.2)';
    ax.fillRect(rng() * w, rng() * h, 2 + rng() * 14, 1 + rng() * 4);
  }

  return {
    albedo: makeTex(ac, true, 1, 1, aniso),
    bump: makeTex(bc, false, 1, 1, aniso),
  };
}

function buildSteelPlateMaps(aniso: number) {
  const s = 256;
  const [ac, ax] = makeCanvas(s, s);
  const [rc, rx] = makeCanvas(s, s);
  const [bc, bx] = makeCanvas(s, s);
  const rng = mulberry32(5513);

  ax.fillStyle = '#b6bec9';
  ax.fillRect(0, 0, s, s);
  rx.fillStyle = '#767676';
  rx.fillRect(0, 0, s, s);
  bx.fillStyle = '#808080';
  bx.fillRect(0, 0, s, s);

  for (let i = 0; i < 320; i++) {
    const v = 145 + Math.floor(rng() * 55);
    ax.fillStyle = `rgba(${v},${v},${v + 4},0.16)`;
    ax.fillRect(rng() * s, rng() * s, 16 + rng() * 64, 1);
  }
  for (let g = 0; g < s; g += 64) {
    ax.fillStyle = 'rgba(30,36,44,0.36)';
    ax.fillRect(g, 0, 2, s);
    ax.fillRect(0, g, s, 2);
    bx.fillStyle = '#404040';
    bx.fillRect(g, 0, 2, s);
    bx.fillRect(0, g, s, 2);
    rx.fillStyle = '#b8b8b8';
    rx.fillRect(g, 0, 2, s);
  }
  return {
    albedo: makeTex(ac, true, 1, 1, aniso),
    rough: makeTex(rc, false, 1, 1, aniso),
    bump: makeTex(bc, false, 1, 1, aniso),
  };
}

function buildHazardMaps(aniso: number) {
  const [ac, ax] = makeCanvas(256, 128);
  const [rc, rx] = makeCanvas(256, 128);
  ax.fillStyle = '#f59e0b';
  ax.fillRect(0, 0, 256, 128);
  rx.fillStyle = '#747474';
  rx.fillRect(0, 0, 256, 128);
  ax.fillStyle = '#181a1f';
  for (let x = -128; x < 384; x += 48) {
    ax.beginPath();
    ax.moveTo(x, 128);
    ax.lineTo(x + 24, 128);
    ax.lineTo(x + 152, 0);
    ax.lineTo(x + 128, 0);
    ax.closePath();
    ax.fill();
  }
  const rng = mulberry32(411);
  for (let i = 0; i < 120; i++) {
    ax.fillStyle = 'rgba(120,126,136,0.35)';
    ax.fillRect(rng() * 256, rng() * 128, 2 + rng() * 8, 2);
  }
  return {
    albedo: makeTex(ac, true, 1, 1, aniso),
    rough: makeTex(rc, false, 1, 1, aniso),
  };
}

function buildGravelMaps(aniso: number) {
  const s = 256;
  const [ac, ax] = makeCanvas(s, s);
  const [bc, bx] = makeCanvas(s, s);
  const rng = mulberry32(6619);

  ax.fillStyle = '#4a3b2e';
  ax.fillRect(0, 0, s, s);
  bx.fillStyle = '#727272';
  bx.fillRect(0, 0, s, s);

  for (let i = 0; i < 2400; i++) {
    const x = rng() * s;
    const y = rng() * s;
    const r = 1 + rng() * 4.5;
    const shade = 48 + Math.floor(rng() * 68);
    ax.fillStyle = `rgb(${shade + 12},${shade + 2},${shade - 10})`;
    ax.beginPath();
    ax.arc(x, y, r, 0, Math.PI * 2);
    ax.fill();
    const bv = 90 + Math.floor(rng() * 120);
    bx.fillStyle = `rgb(${bv},${bv},${bv})`;
    bx.beginPath();
    bx.arc(x, y, r, 0, Math.PI * 2);
    bx.fill();
  }
  return {
    albedo: makeTex(ac, true, 2, 2, aniso),
    bump: makeTex(bc, false, 2, 2, aniso),
  };
}

function buildConcreteMaps(aniso: number) {
  const s = 256;
  const [ac, ax] = makeCanvas(s, s);
  const [bc, bx] = makeCanvas(s, s);
  const rng = mulberry32(2203);
  ax.fillStyle = '#909498';
  ax.fillRect(0, 0, s, s);
  bx.fillStyle = '#808080';
  bx.fillRect(0, 0, s, s);
  for (let i = 0; i < 1600; i++) {
    const v = 115 + Math.floor(rng() * 55);
    ax.fillStyle = `rgba(${v},${v},${v - 2},0.35)`;
    ax.fillRect(rng() * s, rng() * s, 2 + rng() * 3, 2 + rng() * 3);
    bx.fillStyle = `rgba(${v},${v},${v},0.4)`;
    bx.fillRect(rng() * s, rng() * s, 2, 2);
  }
  return {
    albedo: makeTex(ac, true, 1, 1, aniso),
    bump: makeTex(bc, false, 1, 1, aniso),
  };
}

function buildTireTreadBump(aniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 128);
  ctx.fillStyle = '#404040';
  ctx.fillRect(0, 0, 256, 128);
  ctx.fillStyle = '#d8d8d8';
  for (let y = 0; y < 128; y += 16) {
    ctx.fillRect(10, y, 42, 10);
    ctx.fillRect(66, y + 6, 48, 10);
    ctx.fillRect(128, y, 48, 10);
    ctx.fillRect(190, y + 6, 42, 10);
  }
  return makeTex(c, false, 3, 1, aniso);
}

function buildReflectiveAlbedo(aniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(128, 64);
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, 128, 64);
  ctx.strokeStyle = 'rgba(148,163,184,0.45)';
  ctx.lineWidth = 2;
  for (let i = -64; i < 192; i += 8) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + 64, 64);
    ctx.moveTo(i + 64, 0);
    ctx.lineTo(i, 64);
    ctx.stroke();
  }
  return makeTex(c, true, 2, 1, aniso);
}

function buildSolarAlbedo(aniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 128);
  ctx.fillStyle = '#0f2544';
  ctx.fillRect(0, 0, 256, 128);
  ctx.strokeStyle = '#60a5fa';
  ctx.lineWidth = 2;
  for (let x = 0; x <= 256; x += 32) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 128);
    ctx.stroke();
  }
  for (let y = 0; y <= 128; y += 32) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(256, y);
    ctx.stroke();
  }
  return makeTex(c, true, 1, 1, aniso);
}

function buildRustedCharMaps(aniso: number) {
  const s = 256;
  const [ac, ax] = makeCanvas(s, s);
  const [bc, bx] = makeCanvas(s, s);
  const rng = mulberry32(9907);

  ax.fillStyle = '#2c2522';
  ax.fillRect(0, 0, s, s);
  bx.fillStyle = '#7c7c7c';
  bx.fillRect(0, 0, s, s);

  for (let i = 0; i < 950; i++) {
    const x = rng() * s;
    const y = rng() * s;
    const sz = 2 + rng() * 14;
    if (rng() > 0.55) {
      // Burnt oxide rust patches
      ax.fillStyle = `rgba(${102 + Math.floor(rng() * 44)},${46 + Math.floor(rng() * 24)},22,0.5)`;
    } else {
      // Charred soot
      ax.fillStyle = 'rgba(18,16,16,0.58)';
    }
    ax.fillRect(x, y, sz, sz * 0.7);
    bx.fillStyle = rng() > 0.5 ? '#a8a8a8' : '#4a4a4a';
    bx.fillRect(x, y, sz * 0.6, sz * 0.6);
  }
  return {
    albedo: makeTex(ac, true, 1, 1, aniso),
    bump: makeTex(bc, false, 1, 1, aniso),
  };
}

function buildScorchAlpha(aniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(128, 128);
  const g = ctx.createRadialGradient(64, 64, 8, 64, 64, 62);
  g.addColorStop(0, 'rgba(255,255,255,0.82)');
  g.addColorStop(0.55, 'rgba(255,255,255,0.42)');
  g.addColorStop(1, 'rgba(255,255,255,0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  return makeTex(c, false, 1, 1, aniso, true);
}

/* -------------------------------------------------------------------------- */
/* Shared Tire & Cone Lathe Profiles                                          */
/* -------------------------------------------------------------------------- */

function makeTireLathe(outerR: number, width: number): THREE.LatheGeometry {
  const hw = width * 0.5;
  const innerR = outerR * 0.52;
  const shR = outerR * 0.94;
  const pts = [
    new THREE.Vector2(innerR, -hw * 0.85),
    new THREE.Vector2(outerR * 0.78, -hw),
    new THREE.Vector2(shR, -hw * 0.96),
    new THREE.Vector2(outerR, -hw * 0.82),
    new THREE.Vector2(outerR, hw * 0.82),
    new THREE.Vector2(shR, hw * 0.96),
    new THREE.Vector2(outerR * 0.78, hw),
    new THREE.Vector2(innerR, hw * 0.85),
    new THREE.Vector2(innerR, -hw * 0.85),
  ];
  const g = new THREE.LatheGeometry(pts, 18);
  g.rotateZ(Math.PI / 2); // Wheel axle aligned along X
  return g;
}

function getCache(aniso = 8): RoadAssetsCache {
  if (cached) return cached;

  const tr = buildTrailerMaps(aniso);
  const st = buildSteelPlateMaps(aniso);
  const hz = buildHazardMaps(aniso);
  const ct = buildContainerMaps(aniso);
  const gr = buildGravelMaps(aniso);
  const co = buildConcreteMaps(aniso);
  const tt = buildTireTreadBump(aniso);
  const rf = buildReflectiveAlbedo(aniso);
  const sl = buildSolarAlbedo(aniso);
  const rw = buildRustedCharMaps(aniso);
  const sc = buildScorchAlpha(aniso);

  const trailerMat = tagSharedMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: tr.albedo,
      bumpMap: tr.bump,
      bumpScale: 0.055,
      roughnessMap: tr.rough,
      roughness: 0.42,
      metalness: 0.36,
    }),
  );
  const steelDarkMat = tagSharedMat(
    new THREE.MeshStandardMaterial({
      color: 0x262e3a,
      map: st.albedo,
      roughnessMap: st.rough,
      bumpMap: st.bump,
      bumpScale: 0.03,
      roughness: 0.56,
      metalness: 0.78,
    }),
  );
  const steelMidMat = tagSharedMat(
    new THREE.MeshStandardMaterial({
      color: 0x6b7788,
      map: st.albedo,
      roughnessMap: st.rough,
      bumpMap: st.bump,
      bumpScale: 0.03,
      roughness: 0.38,
      metalness: 0.85,
    }),
  );
  const chromeMat = tagSharedMat(
    new THREE.MeshStandardMaterial({
      color: 0xdce7f5,
      roughness: 0.16,
      metalness: 0.96,
    }),
  );
  const tireMat = tagSharedMat(
    new THREE.MeshStandardMaterial({
      color: 0x16191f,
      bumpMap: tt,
      bumpScale: 0.045,
      roughness: 0.9,
      metalness: 0.06,
    }),
  );
  const glassMat = tagSharedMat(
    new THREE.MeshPhysicalMaterial({
      color: 0x0c1b2e,
      roughness: 0.08,
      metalness: 0.72,
      clearcoat: 1.0,
      clearcoatRoughness: 0.05,
    }),
  );
  const hazardMat = tagSharedMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: hz.albedo,
      roughnessMap: hz.rough,
      roughness: 0.5,
      metalness: 0.25,
    }),
  );
  const dotTapeMat = tagSharedMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: rf,
      emissive: 0xdc2626,
      emissiveIntensity: 0.22,
      roughness: 0.25,
      metalness: 0.3,
    }),
  );
  const reeferWhiteMat = tagSharedMat(
    new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      map: st.albedo,
      roughness: 0.38,
      metalness: 0.25,
    }),
  );
  const yellowMachMat = tagSharedMat(
    new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      map: st.albedo,
      roughnessMap: st.rough,
      bumpMap: st.bump,
      bumpScale: 0.035,
      roughness: 0.4,
      metalness: 0.46,
    }),
  );
  const concreteMat = tagSharedMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: co.albedo,
      bumpMap: co.bump,
      bumpScale: 0.06,
      roughness: 0.92,
      metalness: 0.04,
    }),
  );
  const gravelMat = tagSharedMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: gr.albedo,
      bumpMap: gr.bump,
      bumpScale: 0.09,
      roughness: 0.96,
      metalness: 0.03,
    }),
  );
  const coneOrangeMat = tagSharedMat(
    new THREE.MeshStandardMaterial({
      color: 0xff620f,
      emissive: 0xc2410c,
      emissiveIntensity: 0.22,
      roughness: 0.38,
      metalness: 0.08,
    }),
  );
  const coneBaseMat = tagSharedMat(
    new THREE.MeshStandardMaterial({
      color: 0x15181e,
      roughness: 0.92,
      metalness: 0.05,
    }),
  );
  const reflectiveMat = tagSharedMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: rf,
      emissive: 0xe2e8f0,
      emissiveIntensity: 0.28,
      roughness: 0.18,
      metalness: 0.55,
    }),
  );
  const solarMat = tagSharedMat(
    new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      map: sl,
      roughness: 0.14,
      metalness: 0.6,
      clearcoat: 1.0,
      clearcoatRoughness: 0.06,
    }),
  );
  const rustWreckMat = tagSharedMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: rw.albedo,
      bumpMap: rw.bump,
      bumpScale: 0.065,
      roughness: 0.88,
      metalness: 0.36,
    }),
  );
  const scorchDecalMat = tagSharedMat(
    new THREE.MeshBasicMaterial({
      color: 0x090808,
      alphaMap: sc,
      transparent: true,
      opacity: 0.78,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    }),
  );
  const containerRedMat = tagSharedMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: ct.albedo,
      bumpMap: ct.bump,
      bumpScale: 0.06,
      roughness: 0.56,
      metalness: 0.42,
    }),
  );
  const headlightMat = tagSharedMat(new THREE.MeshBasicMaterial({ color: 0xfef3c7 }));
  const tailGlowMat = tagSharedMat(new THREE.MeshBasicMaterial({ color: 0xef4444 }));

  // Shared geometries
  const semiTireGeo = tagSharedGeo(makeTireLathe(0.54, 0.44));
  const semiRimGeo = tagSharedGeo(new THREE.CylinderGeometry(0.28, 0.28, 0.46, 12));
  semiRimGeo.rotateZ(Math.PI / 2);
  const semiHubGeo = tagSharedGeo(new THREE.CylinderGeometry(0.11, 0.13, 0.5, 8));
  semiHubGeo.rotateZ(Math.PI / 2);

  // Molded octagonal weighted rubber cone base + tapered PVC cone + collars
  const coneBasePts = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(0.39, 0),
    new THREE.Vector2(0.37, 0.09),
    new THREE.Vector2(0.30, 0.12),
    new THREE.Vector2(0.27, 0.14),
    new THREE.Vector2(0, 0.14),
  ];
  const coneBaseGeo = tagSharedGeo(new THREE.LatheGeometry(coneBasePts, 8));
  coneBaseGeo.rotateY(Math.PI / 8);

  const coneBodyPts = [
    new THREE.Vector2(0.26, 0.12),
    new THREE.Vector2(0.22, 0.26),
    new THREE.Vector2(0.085, 0.90),
    new THREE.Vector2(0.10, 0.94),
    new THREE.Vector2(0.072, 0.96),
    new THREE.Vector2(0.055, 0.92),
  ];
  const coneBodyGeo = tagSharedGeo(new THREE.LatheGeometry(coneBodyPts, 14));
  const coneCollarLoGeo = tagSharedGeo(new THREE.CylinderGeometry(0.155, 0.18, 0.13, 14, 1, true));
  const coneCollarHiGeo = tagSharedGeo(new THREE.CylinderGeometry(0.115, 0.136, 0.16, 14, 1, true));

  const wreckTireGeo = tagSharedGeo(makeTireLathe(0.46, 0.36));

  cached = {
    trailerAlbedo: tr.albedo,
    trailerBump: tr.bump,
    trailerRough: tr.rough,
    steelAlbedo: st.albedo,
    steelRough: st.rough,
    steelBump: st.bump,
    hazardAlbedo: hz.albedo,
    hazardRough: hz.rough,
    containerAlbedo: ct.albedo,
    containerBump: ct.bump,
    gravelAlbedo: gr.albedo,
    gravelBump: gr.bump,
    concreteAlbedo: co.albedo,
    concreteBump: co.bump,
    tireTreadBump: tt,
    reflectiveAlbedo: rf,
    solarAlbedo: sl,
    rustedCharAlbedo: rw.albedo,
    rustedCharBump: rw.bump,
    scorchAlpha: sc,
    trailerMat,
    steelDarkMat,
    steelMidMat,
    chromeMat,
    tireMat,
    glassMat,
    hazardMat,
    dotTapeMat,
    reeferWhiteMat,
    yellowMachMat,
    concreteMat,
    gravelMat,
    coneOrangeMat,
    coneBaseMat,
    reflectiveMat,
    solarMat,
    rustWreckMat,
    scorchDecalMat,
    containerRedMat,
    headlightMat,
    tailGlowMat,
    semiTireGeo,
    semiRimGeo,
    semiHubGeo,
    coneBaseGeo,
    coneBodyGeo,
    coneCollarLoGeo,
    coneCollarHiGeo,
    wreckTireGeo,
  };
  return cached;
}

export function disposeRoadAssetsCache(): void {
  if (!cached) return;
  const c = cached;
  c.trailerAlbedo.dispose();
  c.trailerBump.dispose();
  c.trailerRough.dispose();
  c.steelAlbedo.dispose();
  c.steelRough.dispose();
  c.steelBump.dispose();
  c.hazardAlbedo.dispose();
  c.hazardRough.dispose();
  c.containerAlbedo.dispose();
  c.containerBump.dispose();
  c.gravelAlbedo.dispose();
  c.gravelBump.dispose();
  c.concreteAlbedo.dispose();
  c.concreteBump.dispose();
  c.tireTreadBump.dispose();
  c.reflectiveAlbedo.dispose();
  c.solarAlbedo.dispose();
  c.rustedCharAlbedo.dispose();
  c.rustedCharBump.dispose();
  c.scorchAlpha.dispose();
  c.trailerMat.dispose();
  c.steelDarkMat.dispose();
  c.steelMidMat.dispose();
  c.chromeMat.dispose();
  c.tireMat.dispose();
  c.glassMat.dispose();
  c.hazardMat.dispose();
  c.dotTapeMat.dispose();
  c.reeferWhiteMat.dispose();
  c.yellowMachMat.dispose();
  c.concreteMat.dispose();
  c.gravelMat.dispose();
  c.coneOrangeMat.dispose();
  c.coneBaseMat.dispose();
  c.reflectiveMat.dispose();
  c.solarMat.dispose();
  c.rustWreckMat.dispose();
  c.scorchDecalMat.dispose();
  c.containerRedMat.dispose();
  c.headlightMat.dispose();
  c.tailGlowMat.dispose();
  c.semiTireGeo.dispose();
  c.semiRimGeo.dispose();
  c.semiHubGeo.dispose();
  c.coneBaseGeo.dispose();
  c.coneBodyGeo.dispose();
  c.coneCollarLoGeo.dispose();
  c.coneCollarHiGeo.dispose();
  c.wreckTireGeo.dispose();
  _towerAccentMats.forEach((m) => m.dispose());
  _towerAccentMats.clear();
  if (_sharedAmberMarkerMat) {
    _sharedAmberMarkerMat.dispose();
    _sharedAmberMarkerMat = null;
  }
  cached = null;
}

/* -------------------------------------------------------------------------- */
/* Sculpted Profile Helpers                                                   */
/* -------------------------------------------------------------------------- */

function makeBeveledSemiCabProfile(): THREE.BufferGeometry {
  // Side silhouette in Z-Y plane (positive Z = forward nose) extruded along X
  const s = new THREE.Shape();
  s.moveTo(-1.85, 0.90); // rear sleeper base
  s.lineTo(1.22, 0.90); // front lower sill
  s.lineTo(1.36, 1.02); // nose bumper lip
  s.lineTo(1.36, 1.72); // front grille face
  s.lineTo(1.24, 1.88); // sloped hood lip
  s.lineTo(0.32, 2.02); // cowl / windshield base
  s.lineTo(0.06, 2.98); // raked windshield top
  s.lineTo(-0.36, 3.16); // cab brow
  s.lineTo(-1.72, 3.22); // sleeper roofline
  s.lineTo(-1.85, 3.04); // rear bevel corner
  s.closePath();

  const geo = new THREE.ExtrudeGeometry(s, {
    depth: 2.34,
    bevelEnabled: true,
    bevelThickness: 0.08,
    bevelSize: 0.06,
    bevelSegments: 2,
  });
  geo.translate(0, 0, -1.17);
  // Rotate so shape X maps to +Z (forward)
  geo.rotateY(-Math.PI / 2);
  geo.translate(0, 0, 4.35);
  return geo;
}

function makeAeroRoofDeflector(): THREE.BufferGeometry {
  const s = new THREE.Shape();
  s.moveTo(-0.92, 0);
  s.lineTo(0.75, 0);
  s.quadraticCurveTo(0.15, 0.56, -0.92, 0.66);
  s.closePath();
  const geo = new THREE.ExtrudeGeometry(s, {
    depth: 2.18,
    bevelEnabled: true,
    bevelThickness: 0.05,
    bevelSize: 0.04,
    bevelSegments: 2,
  });
  geo.translate(0, 0, -1.09);
  geo.rotateY(-Math.PI / 2);
  return geo;
}

function makeGooseneckBoom(): THREE.BufferGeometry {
  const s = new THREE.Shape();
  s.moveTo(0, -0.25);
  s.lineTo(0.65, 0.35);
  s.lineTo(1.75, 1.48);
  s.lineTo(2.75, 1.72);
  s.lineTo(2.75, 1.38);
  s.lineTo(1.88, 1.05);
  s.lineTo(0.68, -0.08);
  s.lineTo(0, -0.25);
  s.closePath();
  const geo = new THREE.ExtrudeGeometry(s, {
    depth: 0.44,
    bevelEnabled: true,
    bevelThickness: 0.03,
    bevelSize: 0.025,
    bevelSegments: 2,
  });
  geo.translate(0, 0, -0.22);
  // Rotate so shape X maps along +Z
  geo.rotateY(-Math.PI / 2);
  return geo;
}

function makeExcavatorTrackFrame(len: number, h: number): THREE.BufferGeometry {
  const r = h * 0.5;
  const half = len * 0.5 - r;
  const s = new THREE.Shape();
  s.absarc(half, 0, r, -Math.PI / 2, Math.PI / 2, false);
  s.absarc(-half, 0, r, Math.PI / 2, (3 * Math.PI) / 2, false);
  s.closePath();
  const g = new THREE.ExtrudeGeometry(s, {
    depth: 0.58,
    bevelEnabled: true,
    bevelThickness: 0.04,
    bevelSize: 0.035,
    bevelSegments: 2,
  });
  g.translate(0, 0, -0.29);
  g.rotateY(-Math.PI / 2);
  return g;
}

function makeCurvedBucketScoop(): THREE.BufferGeometry {
  const s = new THREE.Shape();
  s.moveTo(-0.35, 0.32);
  s.lineTo(0.18, 0.32);
  s.lineTo(0.58, -0.35);
  s.lineTo(0.42, -0.52);
  s.quadraticCurveTo(-0.18, -0.58, -0.46, -0.08);
  s.closePath();
  const g = new THREE.ExtrudeGeometry(s, {
    depth: 1.18,
    bevelEnabled: true,
    bevelThickness: 0.035,
    bevelSize: 0.03,
    bevelSegments: 2,
  });
  g.translate(0, 0, -0.59);
  g.rotateY(-Math.PI / 2);
  return g;
}

function makeWreckWedgeHull(): THREE.BufferGeometry {
  const s = new THREE.Shape();
  s.moveTo(-1.55, 0.16);
  s.lineTo(1.55, 0.12);
  s.lineTo(1.62, 0.44);
  s.lineTo(0.62, 0.64); // crumpled nose
  s.lineTo(0.28, 1.02); // cabin A-pillar stump
  s.lineTo(-0.62, 0.98);
  s.lineTo(-1.38, 0.72);
  s.lineTo(-1.62, 0.42);
  s.closePath();
  const g = new THREE.ExtrudeGeometry(s, {
    depth: 1.62,
    bevelEnabled: true,
    bevelThickness: 0.05,
    bevelSize: 0.04,
    bevelSegments: 2,
  });
  g.translate(0, 0, -0.81);
  g.rotateY(-Math.PI / 2);
  return g;
}

/* -------------------------------------------------------------------------- */
/* 1. AAA Highway 18-Wheeler Semi-Truck                                       */
/* -------------------------------------------------------------------------- */

let _sharedAmberMarkerMat: THREE.MeshBasicMaterial | null = null;
function getSharedAmberMarkerMat(): THREE.MeshBasicMaterial {
  if (!_sharedAmberMarkerMat) {
    _sharedAmberMarkerMat = tagSharedMat(new THREE.MeshBasicMaterial({ color: 0xffaa2b }));
  }
  return _sharedAmberMarkerMat;
}

export function buildSemiTruckAAA(aniso = 8): SemiTruckRig {
  const c = getCache(aniso);
  const root = new THREE.Group();

  // Per-truck cloned cab material (default 0xb91c1c) so highwayOverpass.ts can tint
  // each individual bridge semi-truck cab without affecting other trucks!
  const cabPaintMat = new THREE.MeshStandardMaterial({
    color: 0xb91c1c,
    map: c.steelAlbedo,
    roughnessMap: c.steelRough,
    bumpMap: c.steelBump,
    bumpScale: 0.025,
    roughness: 0.32,
    metalness: 0.62,
  });

  const bCab = new GeoBucket();
  const bDark = new GeoBucket();
  const bChrome = new GeoBucket();
  const bGlass = new GeoBucket();
  const bTrailer = new GeoBucket();
  const bReefer = new GeoBucket();
  const bHaz = new GeoBucket();
  const bTape = new GeoBucket();
  const bTail = new GeoBucket();
  const bAmber = new GeoBucket();

  // --- Chassis Twin I-Beam Frame Rails + Crossmembers + Fifth Wheel ---
  [-0.52, 0.52].forEach((fx) => {
    bDark.addAt(new THREE.BoxGeometry(0.18, 0.34, 11.4), fx, 0.76, -0.05);
  });
  for (let cz = -5.2; cz <= 5.2; cz += 1.7) {
    bDark.addAt(new THREE.BoxGeometry(1.18, 0.22, 0.16), 0, 0.74, cz);
  }
  // Fifth-wheel coupling turntable plate + rear tractor mudflaps
  bDark.addAt(new THREE.CylinderGeometry(0.55, 0.62, 0.18, 12), 0, 1.02, 1.95);
  [-1.08, 1.08].forEach((mx) => {
    bDark.addAt(new THREE.BoxGeometry(0.54, 0.52, 0.06), mx, 0.52, 0.92);
  });
  // Aluminum catwalk deck behind sleeper & side steps
  bChrome.addAt(new THREE.BoxGeometry(2.1, 0.08, 0.85), 0, 0.98, 2.28);

  // --- Sculpted Aerodynamic Sleeper Cab (Extruded + Beveled) ---
  bCab.add(makeBeveledSemiCabProfile());
  bCab.addAt(makeAeroRoofDeflector(), 0, 3.16, 3.25);

  // Sleeper rear aero side fairings bridging smoothly toward the trailer
  [-1.18, 1.18].forEach((fx) => {
    bCab.addAt(new THREE.BoxGeometry(0.10, 1.72, 0.62), fx, 2.15, 2.28);
  });

  // Front sculpted fender flares enveloping steer wheels
  [-1.16, 1.16].forEach((fx) => {
    bCab.addAt(new THREE.CylinderGeometry(0.68, 0.68, 0.36, 12, 1, false, 0, Math.PI), fx, 0.82, 4.92, 0, Math.PI / 2, Math.PI / 2);
  });

  // Recessed tinted panoramic windshield + sun visor + side door windows
  bGlass.addAt(new THREE.BoxGeometry(2.14, 0.76, 0.12), 0, 2.48, 4.58, -0.26, 0, 0);
  bChrome.addAt(new THREE.BoxGeometry(2.38, 0.18, 0.36), 0, 2.94, 4.56, 0.22, 0, 0);
  [-1.23, 1.23].forEach((sx) => {
    bGlass.addAt(new THREE.BoxGeometry(0.08, 0.58, 0.92), sx, 2.42, 3.92);
    bGlass.addAt(new THREE.BoxGeometry(0.08, 0.42, 0.44), sx, 2.44, 3.02);
    // Side step boards & mirror brackets
    bChrome.addAt(new THREE.BoxGeometry(0.22, 0.08, 1.15), sx + Math.sign(sx) * 0.06, 0.62, 3.9);
    // Cylindrical brushed-chrome saddle fuel tanks
    bChrome.addAt(new THREE.CylinderGeometry(0.32, 0.32, 1.75, 12), sx - Math.sign(sx) * 0.12, 0.68, 2.75, Math.PI / 2, 0, 0);
    // Tubular West-Coast side mirrors
    bChrome.addTube(sx, 2.75, 4.25, sx + Math.sign(sx) * 0.36, 2.75, 4.25, 0.025, 5);
    bChrome.addTube(sx, 2.15, 4.25, sx + Math.sign(sx) * 0.36, 2.15, 4.25, 0.025, 5);
    bChrome.addAt(new THREE.BoxGeometry(0.08, 0.58, 0.24), sx + Math.sign(sx) * 0.36, 2.45, 4.25);
  });

  // Louvered Chrome Grille, Heavy Bumper & Bull-Bar Guard
  bChrome.addAt(new THREE.BoxGeometry(1.66, 0.88, 0.12), 0, 1.44, 5.75);
  for (let gy = 1.12; gy <= 1.74; gy += 0.12) {
    bDark.addAt(new THREE.BoxGeometry(1.48, 0.05, 0.14), 0, gy, 5.76);
  }
  bChrome.addAt(new THREE.BoxGeometry(2.62, 0.42, 0.30), 0, 0.72, 5.84);
  // Swept bull-bar uprights & twin cross rails
  [-0.78, 0.78].forEach((bx) => {
    bChrome.addTube(bx, 0.72, 6.02, bx, 1.62, 5.96, 0.055, 6);
  });
  bChrome.addTube(-0.98, 1.56, 5.96, 0.98, 1.56, 5.96, 0.048, 6);
  bChrome.addTube(-1.02, 1.14, 5.98, 1.02, 1.14, 5.98, 0.048, 6);

  // Dual Vertical Chrome Exhaust Stacks w/ Perforated Heat Shields & Angled Tips
  [-1.22, 1.22].forEach((ex) => {
    bChrome.addAt(new THREE.CylinderGeometry(0.095, 0.105, 2.72, 10), ex, 2.66, 2.42);
    // Curved rain-tip elbow
    bChrome.addTube(ex, 4.0, 2.42, ex + Math.sign(ex) * 0.18, 4.22, 2.28, 0.09, 8);
    // Heat shield bands
    bDark.addAt(new THREE.CylinderGeometry(0.12, 0.12, 1.15, 10), ex, 2.25, 2.42);
  });

  // Twin Roof Air Horns
  [-0.45, 0.45].forEach((hx) => {
    bChrome.addAt(new THREE.CylinderGeometry(0.05, 0.09, 0.56, 8), hx, 3.24, 4.05, Math.PI / 2, 0, 0);
  });

  // Headlight bezels + glowing bulbs + lower bumper fog LEDs
  [-0.96, 0.96].forEach((hx) => {
    bDark.addAt(new THREE.BoxGeometry(0.46, 0.24, 0.14), hx, 1.16, 5.74);
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.16, 0.06), c.headlightMat);
    hl.position.set(hx, 1.16, 5.82);
    root.add(hl);
    bAmber.addAt(new THREE.BoxGeometry(0.24, 0.07, 0.05), hx, 0.72, 6.00);
  });
  // 5 DOT Amber Cab Roof Clearance Marker LEDs
  [-0.78, -0.39, 0, 0.39, 0.78].forEach((mx) => {
    bAmber.addAt(new THREE.BoxGeometry(0.11, 0.06, 0.06), mx, 3.24, 4.46);
  });

  // Amber Roof Beacon
  const beaconMat = new THREE.MeshBasicMaterial({ color: 0xf59e0b });
  const beacon = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.22, 0.26, 10), beaconMat);
  beacon.position.set(0, 3.44, 3.75);
  root.add(beacon);

  // --- Corrugated Aluminum 53ft Box Semi-Trailer (-5.95 to +2.35) ---
  bTrailer.addAt(new THREE.BoxGeometry(2.62, 2.74, 8.32), 0, 2.42, -1.78);
  // Extruded aluminum corner posts, top rail & bottom rub rail
  [-1.33, 1.33].forEach((sx) => {
    bChrome.addAt(new THREE.BoxGeometry(0.09, 0.14, 8.38), sx, 3.78, -1.78);
    bChrome.addAt(new THREE.BoxGeometry(0.09, 0.18, 8.38), sx, 1.06, -1.78);
    bChrome.addAt(new THREE.BoxGeometry(0.10, 2.84, 0.12), sx, 2.42, 2.38);
    bChrome.addAt(new THREE.BoxGeometry(0.10, 2.84, 0.12), sx, 2.42, -5.94);
    // Side aerodynamic trailer skirt panels with DOT conspicuity tape
    bDark.addAt(new THREE.BoxGeometry(0.08, 0.44, 4.45), sx, 0.80, -1.15);
    bTape.addAt(new THREE.BoxGeometry(0.10, 0.09, 4.42), sx, 0.92, -1.15);
  });
  // Trailer accent livery stripe in cab color
  bCab.addAt(new THREE.BoxGeometry(2.66, 0.24, 8.15), 0, 2.28, -1.78);

  // Front Thermo-King Refrigeration Unit with louvered grille
  bReefer.addAt(new THREE.BoxGeometry(1.75, 1.32, 0.52), 0, 3.04, 2.52);
  bDark.addAt(new THREE.BoxGeometry(1.18, 0.72, 0.10), 0, 3.08, 2.78);

  // Recessed Rear Barn Doors, Vertical Chrome Lock Rods & Hinges
  bDark.addAt(new THREE.BoxGeometry(0.06, 2.66, 0.08), 0, 2.42, -5.96);
  [-0.36, 0.36].forEach((lx) => {
    bChrome.addTube(lx, 1.18, -6.00, lx, 3.68, -6.00, 0.032, 6);
    bDark.addAt(new THREE.BoxGeometry(0.16, 0.12, 0.08), lx, 1.38, -6.02);
  });
  // Rear hazard ICC underride bumper bar, recessed dual-quad LED brake clusters & rubber dock bumpers
  bHaz.addAt(new THREE.BoxGeometry(2.64, 0.34, 0.24), 0, 0.70, -5.96);
  [-1.08, 1.08].forEach((rx) => {
    bDark.addAt(new THREE.BoxGeometry(0.24, 0.26, 0.22), rx, 1.04, -6.02);
  });
  [-0.96, -0.72, 0.72, 0.96].forEach((tx) => {
    bDark.addAt(new THREE.BoxGeometry(0.20, 0.16, 0.06), tx, 0.88, -6.00);
    bTail.addAt(new THREE.BoxGeometry(0.14, 0.10, 0.045), tx, 0.88, -6.04);
  });
  // 5 Red DOT Upper Trailer Header Clearance LEDs + center rear ID bar
  [-1.12, -0.18, 0, 0.18, 1.12].forEach((rx) => {
    bTail.addAt(new THREE.BoxGeometry(0.10, 0.06, 0.05), rx, 3.74, -5.96);
  });
  // Side amber running marker LEDs along trailer rub rail
  [-1.35, 1.35].forEach((sx) => {
    [-3.4, -1.6, 0.2, 1.9].forEach((mz) => {
      bAmber.addAt(new THREE.BoxGeometry(0.05, 0.06, 0.14), sx, 1.06, mz);
    });
  });
  // Rear mudflaps behind trailer tandem axles
  [-1.05, 1.05].forEach((mx) => {
    bDark.addAt(new THREE.BoxGeometry(0.56, 0.58, 0.06), mx, 0.44, -5.58);
  });

  // --- Merge static buckets (NOTE: cab mesh added FIRST so overpass color tint hits cabPaintMat!) ---
  const cabMesh = bCab.build(cabPaintMat, true, true);
  if (cabMesh) root.add(cabMesh);
  [
    bTrailer.build(c.trailerMat, true, true),
    bDark.build(c.steelDarkMat, false, true),
    bChrome.build(c.chromeMat, false, false),
    bGlass.build(c.glassMat, false, false),
    bReefer.build(c.reeferWhiteMat, false, true),
    bHaz.build(c.hazardMat, false, true),
    bTape.build(c.dotTapeMat, false, false),
    bTail.build(c.tailGlowMat, false, false),
    bAmber.build(getSharedAmberMarkerMat(), false, false),
  ].forEach((m) => {
    if (m) root.add(m);
  });

  // Blinking amber hazard lamps & bright white reverse lights (exact SemiTruckRig contract!)
  const hazardMats: THREE.MeshBasicMaterial[] = [];
  const reverseMats: THREE.MeshBasicMaterial[] = [];
  const hazPositions: [number, number, number][] = [
    [-1.12, 1.34, -6.00],
    [1.12, 1.34, -6.00],
    [-1.35, 1.24, -4.6],
    [1.35, 1.24, -4.6],
    [-1.35, 1.24, 0.6],
    [1.35, 1.24, 0.6],
  ];
  hazPositions.forEach(([hx, hy, hz]) => {
    const hm = new THREE.MeshBasicMaterial({ color: 0xffa800 });
    hazardMats.push(hm);
    const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.18, 0.12), hm);
    lamp.position.set(hx, hy, hz);
    root.add(lamp);
  });

  [-0.65, 0.65].forEach((rx) => {
    const rm = new THREE.MeshBasicMaterial({ color: 0xf8fafc });
    reverseMats.push(rm);
    const revLamp = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.18, 0.08), rm);
    revLamp.position.set(rx, 1.18, -5.99);
    root.add(revLamp);
  });

  // 10 Detailed Lathed Wheels (deep-tread tires + vented chrome rims + axle hubs)
  const wheels: THREE.Group[] = [];
  const axleZs = [4.9, 2.75, 1.55, -3.7, -4.95];
  axleZs.forEach((wz) => {
    [-1.22, 1.22].forEach((wx) => {
      const wg = new THREE.Group();
      wg.position.set(wx, 0.54, wz);
      const tire = new THREE.Mesh(c.semiTireGeo, c.tireMat);
      const rim = new THREE.Mesh(c.semiRimGeo, c.chromeMat);
      const hub = new THREE.Mesh(c.semiHubGeo, c.steelDarkMat);
      wg.add(tire, rim, hub);
      root.add(wg);
      wheels.push(wg);
    });
  });

  // True highway 18-wheeler proportions (~16.4m long, ~3.76m wide)
  root.scale.setScalar(1.40);
  return { root, hazardMats, reverseMats, beaconMat, wheels };
}

/* -------------------------------------------------------------------------- */
/* 2. AAA Tracked Hydraulic Excavator                                         */
/* -------------------------------------------------------------------------- */

export function buildExcavatorAAA(aniso = 8): ExcavatorRig {
  const c = getCache(aniso);
  const root = new THREE.Group();

  const bPit = new GeoBucket();
  const bHaz = new GeoBucket();
  const bUndDark = new GeoBucket();
  const bUndSteel = new GeoBucket();

  // Sculpted gravel roadwork patch with raised irregular rubble mound
  bPit.addAt(new THREE.CylinderGeometry(2.8, 3.35, 0.14, 12), 0, 0.05, -0.5, 0, 0.25, 0, 0.92, 1, 1.38);
  const rng = mulberry32(4211);
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    const rx = Math.cos(a) * (2.15 + rng() * 0.5);
    const rz = -0.5 + Math.sin(a) * (3.1 + rng() * 0.5);
    bPit.addAt(new THREE.DodecahedronGeometry(0.28 + rng() * 0.22, 0), rx, 0.16, rz, rng(), rng(), rng());
  }
  // Recessed hazard roadwork curbing segments
  bHaz.addAt(new THREE.BoxGeometry(4.95, 0.08, 0.18), 0, 0.04, 3.35);
  bHaz.addAt(new THREE.BoxGeometry(4.95, 0.08, 0.18), 0, 0.04, -4.35);

  // Heavy Stadium Crawler Track Undercarriage with Grouser Cleats & Rollers
  [-1.18, 1.18].forEach((tx) => {
    bUndDark.addAt(makeExcavatorTrackFrame(4.25, 0.80), tx, 0.42, 0);
    // Molded steel grouser cleats around top & bottom belts
    for (let gz = -1.75; gz <= 1.75; gz += 0.35) {
      bUndSteel.addAt(new THREE.BoxGeometry(0.68, 0.05, 0.10), tx, 0.84, gz);
      bUndSteel.addAt(new THREE.BoxGeometry(0.68, 0.05, 0.10), tx, 0.02, gz);
    }
    // Drive sprocket, front idler & lower rollers
    bUndSteel.addAt(new THREE.CylinderGeometry(0.32, 0.32, 0.68, 10), tx, 0.42, -1.7, 0, 0, Math.PI / 2);
    bUndSteel.addAt(new THREE.CylinderGeometry(0.30, 0.30, 0.68, 10), tx, 0.42, 1.7, 0, 0, Math.PI / 2);
  });
  // Central H-frame carbody & bolted slew ring gear
  bUndDark.addAt(new THREE.BoxGeometry(1.92, 0.38, 1.92), 0, 0.54, 0);
  bUndSteel.addAt(new THREE.CylinderGeometry(0.96, 1.02, 0.30, 18), 0, 0.88, 0);

  [
    bPit.build(c.gravelMat, false, true),
    bHaz.build(c.hazardMat, false, true),
    bUndDark.build(c.steelDarkMat, true, true),
    bUndSteel.build(c.steelMidMat, false, true),
  ].forEach((m) => {
    if (m) root.add(m);
  });

  // --- Rotating Upper House (`turretGroup` @ 0, 1.04, 0) ---
  const turretGroup = new THREE.Group();
  turretGroup.position.set(0, 1.04, 0);

  const tYellow = new GeoBucket();
  const tDark = new GeoBucket();
  const tChrome = new GeoBucket();
  const tGlass = new GeoBucket();
  const tHaz = new GeoBucket();

  // Beveled main deck & curved cast-iron rear counterweight
  tYellow.addAt(new THREE.BoxGeometry(2.42, 0.42, 3.1), 0, 0.24, -0.25);
  tYellow.addAt(new THREE.BoxGeometry(1.78, 1.02, 2.38), 0.34, 0.84, -0.22);
  // Sculpted rounded rear counterweight
  tDark.addAt(new THREE.CylinderGeometry(1.22, 1.26, 1.18, 14, 1, false, 0, Math.PI), 0, 0.72, -1.32, 0, Math.PI / 2, 0);
  tHaz.addAt(new THREE.BoxGeometry(2.38, 0.26, 0.12), 0, 0.52, -2.02);
  // Exhaust stack & air cyclone intake
  tDark.addAt(new THREE.CylinderGeometry(0.08, 0.10, 0.88, 8), 0.82, 1.62, -0.82);
  tDark.addAt(new THREE.CylinderGeometry(0.18, 0.16, 0.34, 8), 0.24, 1.48, -0.85);
  // Engine cooling side louvers
  for (let lz = -1.0; lz <= 0.4; lz += 0.22) {
    tDark.addAt(new THREE.BoxGeometry(0.06, 0.52, 0.10), 1.24, 0.86, lz);
  }
  // ROPS Safety Cab (structural A/B/C pillars + tinted safety glass + roof lights)
  tDark.addAt(new THREE.BoxGeometry(1.06, 0.58, 1.56), -0.66, 0.58, 0.44);
  [
    [-1.14, 1.14],
    [-0.18, 1.14],
    [-1.14, -0.24],
    [-0.18, -0.24],
  ].forEach(([px, pz]) => {
    tDark.addTube(px, 0.86, pz, px, 1.88, pz, 0.055, 6);
  });
  tGlass.addAt(new THREE.BoxGeometry(0.94, 0.96, 1.32), -0.66, 1.36, 0.46);
  tYellow.addAt(new THREE.BoxGeometry(1.16, 0.16, 1.68), -0.66, 1.94, 0.44);
  // Safety grab handrails on turret edge
  tChrome.addTube(1.18, 0.55, 1.15, 1.18, 1.42, 1.15, 0.025, 5);
  tChrome.addTube(1.18, 1.42, 1.15, 1.18, 1.42, 0.25, 0.025, 5);

  [
    tYellow.build(c.yellowMachMat, true, true),
    tDark.build(c.steelDarkMat, true, true),
    tChrome.build(c.chromeMat, false, false),
    tGlass.build(c.glassMat, false, false),
    tHaz.build(c.hazardMat, false, true),
  ].forEach((m) => {
    if (m) turretGroup.add(m);
  });

  const beaconMat = new THREE.MeshBasicMaterial({ color: 0xffa800 });
  const beacon = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.20, 0.28, 10), beaconMat);
  beacon.position.set(-0.66, 2.15, 0.15);
  turretGroup.add(beacon);

  // --- Articulated Curved Gooseneck Boom (`boomGroup` @ 0.38, 0.85, 0.72) ---
  const boomGroup = new THREE.Group();
  boomGroup.position.set(0.38, 0.85, 0.72);
  const bmY = new GeoBucket();
  const bmD = new GeoBucket();
  const bmC = new GeoBucket();
  bmY.add(makeGooseneckBoom());
  // Twin hydraulic lift cylinders (painted barrel + chrome piston rod)
  [-0.32, 0.32].forEach((cx) => {
    bmD.addTube(cx, -0.35, -0.15, cx, 0.48, 0.78, 0.09, 8);
    bmC.addTube(cx, 0.48, 0.78, cx, 1.12, 1.45, 0.055, 8);
  });
  // Top stick-cylinder barrel & hydraulic hose line
  bmD.addTube(0, 1.72, 1.18, 0, 1.92, 2.02, 0.085, 8);
  bmC.addTube(0, 1.92, 2.02, 0, 2.05, 2.65, 0.05, 8);
  [bmY.build(c.yellowMachMat, true, true), bmD.build(c.steelDarkMat, false, true), bmC.build(c.chromeMat, false, false)].forEach((m) => {
    if (m) boomGroup.add(m);
  });

  // --- Tapered Stick Arm (`stickGroup` @ 0, 1.72, 2.68) ---
  const stickGroup = new THREE.Group();
  stickGroup.position.set(0, 1.72, 2.68);
  const skY = new GeoBucket();
  const skD = new GeoBucket();
  const skC = new GeoBucket();
  skY.addAt(new THREE.BoxGeometry(0.36, 2.48, 0.46), 0, -1.05, 0.36, 0.34, 0, 0);
  skD.addAt(new THREE.CylinderGeometry(0.18, 0.18, 0.56, 10), 0, 0, 0, 0, 0, Math.PI / 2);
  skD.addTube(0, -0.22, 0.34, 0, -1.12, 0.76, 0.08, 8);
  skC.addTube(0, -1.12, 0.76, 0, -1.85, 1.02, 0.048, 8);
  [skY.build(c.yellowMachMat, true, true), skD.build(c.steelDarkMat, false, true), skC.build(c.chromeMat, false, false)].forEach((m) => {
    if (m) stickGroup.add(m);
  });

  // --- Curved Steel Scoop Bucket w/ 5 Forged Teeth (`bucketGroup` @ 0, -2.18, 0.74) ---
  const bucketGroup = new THREE.Group();
  bucketGroup.position.set(0, -2.18, 0.74);
  const bkS = new GeoBucket();
  bkS.addAt(makeCurvedBucketScoop(), 0, 0.02, 0.18);
  for (let i = -2; i <= 2; i++) {
    bkS.addAt(new THREE.ConeGeometry(0.072, 0.38, 4), i * 0.24, -0.46, 0.72, Math.PI * 0.68, 0, 0);
  }
  const bkMesh = bkS.build(c.steelMidMat, true, true);
  if (bkMesh) bucketGroup.add(bkMesh);

  stickGroup.add(bucketGroup);
  boomGroup.add(stickGroup);
  turretGroup.add(boomGroup);
  root.add(turretGroup);

  // True heavy industrial excavator proportions relative to racers (~1.32x)
  root.scale.setScalar(1.32);
  return { root, turretGroup, boomGroup, stickGroup, bucketGroup, beaconMat };
}

/* -------------------------------------------------------------------------- */
/* 3. AAA Roadwork Safety Cone                                                */
/* -------------------------------------------------------------------------- */

export function buildRoadworkConeAAA(aniso = 8): THREE.Group {
  const c = getCache(aniso);
  const g = new THREE.Group();

  const base = new THREE.Mesh(c.coneBaseGeo, c.coneBaseMat);
  const body = new THREE.Mesh(c.coneBodyGeo, c.coneOrangeMat);
  body.castShadow = true;
  const collarLo = new THREE.Mesh(c.coneCollarLoGeo, c.reflectiveMat);
  collarLo.position.y = 0.48;
  const collarHi = new THREE.Mesh(c.coneCollarHiGeo, c.reflectiveMat);
  collarHi.position.y = 0.72;
  g.add(base, body, collarLo, collarHi);
  return g;
}

/* -------------------------------------------------------------------------- */
/* 4. AAA Mobile Solar LED Detour Arrow Trailer Board                         */
/* -------------------------------------------------------------------------- */

export function buildDetourArrowSignAAA(safeDir: -1 | 1, aniso = 8): DetourSignRig {
  const c = getCache(aniso);
  const root = new THREE.Group();

  const bDark = new GeoBucket();
  const bMid = new GeoBucket();
  const bHaz = new GeoBucket();
  const bSolar = new GeoBucket();
  const bTire = new GeoBucket();

  // Wheeled A-frame DOT trailer chassis + outrigger stabilizing jacks
  bDark.addAt(new THREE.BoxGeometry(1.75, 0.14, 1.05), 0, 0.42, 0);
  bDark.addTube(-0.85, 0.42, 0.50, 0, 0.42, 1.25, 0.06, 6);
  bDark.addTube(0.85, 0.42, 0.50, 0, 0.42, 1.25, 0.06, 6);
  // 4 corner outrigger jack legs with ground foot pads
  [
    [-0.95, 0.55],
    [0.95, 0.55],
    [-0.95, -0.55],
    [0.95, -0.55],
  ].forEach(([jx, jz]) => {
    bMid.addAt(new THREE.CylinderGeometry(0.036, 0.036, 0.48, 6), jx, 0.24, jz);
    bDark.addAt(new THREE.BoxGeometry(0.20, 0.05, 0.20), jx, 0.025, jz);
  });
  // Trailer tires
  [-0.98, 0.98].forEach((wx) => {
    bTire.addAt(new THREE.CylinderGeometry(0.32, 0.32, 0.18, 12), wx, 0.32, 0, 0, 0, Math.PI / 2);
    bMid.addAt(new THREE.CylinderGeometry(0.15, 0.15, 0.20, 8), wx, 0.32, 0, 0, 0, Math.PI / 2);
  });
  // Steel battery / controller cabinet + hazard bumper trim
  bDark.addAt(new THREE.BoxGeometry(1.18, 0.48, 0.62), 0, 0.72, -0.05);
  bHaz.addAt(new THREE.BoxGeometry(1.78, 0.12, 0.08), 0, 0.42, -0.56);

  // Telescoping lift mast & diagonal rear support struts
  bMid.addAt(new THREE.BoxGeometry(0.16, 1.48, 0.16), 0, 1.22, -0.05);
  bDark.addTube(-0.62, 0.52, -0.22, -0.62, 1.48, 0, 0.04, 5);
  bDark.addTube(0.62, 0.52, -0.22, 0.62, 1.48, 0, 0.04, 5);

  // Tilted photovoltaic solar panel mounted above LED board
  bMid.addAt(new THREE.BoxGeometry(1.42, 0.06, 0.72), 0, 2.86, 0, -0.35, 0, 0);
  bSolar.addAt(new THREE.BoxGeometry(1.32, 0.04, 0.62), 0, 2.88, 0, -0.35, 0, 0);

  // Octagonal chamfered anti-glare LED arrow display board frame
  const bW = 2.72;
  const bH = 1.38;
  bDark.addAt(new THREE.BoxGeometry(bW, bH, 0.22), 0, 2.04, 0);
  // Perimeter yellow hazard border bars
  bHaz.addAt(new THREE.BoxGeometry(bW + 0.14, 0.10, 0.16), 0, 2.04 + bH * 0.5 + 0.02, 0);
  bHaz.addAt(new THREE.BoxGeometry(bW + 0.14, 0.10, 0.16), 0, 2.04 - bH * 0.5 - 0.02, 0);
  bHaz.addAt(new THREE.BoxGeometry(0.10, bH + 0.12, 0.16), -(bW * 0.5 + 0.04), 2.04, 0);
  bHaz.addAt(new THREE.BoxGeometry(0.10, bH + 0.12, 0.16), bW * 0.5 + 0.04, 2.04, 0);

  [
    bDark.build(c.steelDarkMat, true, true),
    bMid.build(c.steelMidMat, false, true),
    bHaz.build(c.hazardMat, false, true),
    bSolar.build(c.solarMat, false, false),
    bTire.build(c.tireMat, false, true),
  ].forEach((m) => {
    if (m) root.add(m);
  });

  // 3 illuminated multi-diode chevron arrows pointing toward safeDir (-1 left, +1 right)
  const chevronMats: THREE.MeshBasicMaterial[] = [];
  [-0.78, 0, 0.78].forEach((cx) => {
    const cm = new THREE.MeshBasicMaterial({ color: 0xffb703 });
    chevronMats.push(cm);
    const arrowGroup = new THREE.Group();
    arrowGroup.position.set(cx, 2.04, 0);
    // 5 circular LED pods forming a crisp highway-grade chevron arrowhead (front & back!)
    const offsets: [number, number][] = [
      [0.24 * safeDir, 0],
      [0.02 * safeDir, 0.18],
      [-0.18 * safeDir, 0.34],
      [0.02 * safeDir, -0.18],
      [-0.18 * safeDir, -0.34],
    ];
    offsets.forEach(([ox, oy]) => {
      const pod = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.088, 0.27, 8), cm);
      pod.rotation.x = Math.PI / 2;
      pod.position.set(ox, oy, 0);
      arrowGroup.add(pod);
    });
    root.add(arrowGroup);
  });

  return { root, chevronMats };
}

/* -------------------------------------------------------------------------- */
/* 5. AAA Burned-Out Roadside Buggy Wreck                                     */
/* -------------------------------------------------------------------------- */

export function buildRoadsideWreckAAA(aniso = 8): THREE.Group {
  const c = getCache(aniso);
  const g = new THREE.Group();

  const bRust = new GeoBucket();
  const bMetal = new GeoBucket();
  const bDark = new GeoBucket();

  // Soot-blackened scorch decal on ground
  const scorch = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 5.4), c.scorchDecalMat);
  scorch.rotation.x = -Math.PI / 2;
  scorch.position.y = 0.03;
  g.add(scorch);

  // Sculpted crumpled wedge buggy shell tilted slightly onto its deflated side
  bRust.addAt(makeWreckWedgeHull(), 0, 0.20, 0, 0.07, 0.16, 0.20);
  // Bent detached hood/fender sheet lying beside wreck
  bRust.addAt(new THREE.BoxGeometry(1.15, 0.06, 0.92), 1.38, 0.08, 0.65, 0.12, 0.55, -0.06);

  // Exposed rusted V8 engine block + intake + curved exhaust headers
  bMetal.addAt(new THREE.BoxGeometry(0.68, 0.44, 0.76), 0.14, 0.80, -0.82, 0.08, 0.16, 0.20);
  bDark.addAt(new THREE.BoxGeometry(0.38, 0.24, 0.52), 0.14, 1.06, -0.82, 0.08, 0.16, 0.20);
  [-0.36, 0.36].forEach((hx) => {
    bMetal.addTube(0.14 + hx, 0.82, -0.58, 0.14 + hx * 1.45, 0.66, -1.18, 0.055, 6);
  });

  // Twisted welded tubular roll-cage hoops
  bMetal.addTube(-0.68, 0.78, 0.48, -0.48, 1.48, -0.22, 0.052, 6);
  bMetal.addTube(0.62, 0.96, 0.42, 0.42, 1.42, -0.32, 0.052, 6);
  bMetal.addTube(-0.48, 1.48, -0.22, 0.42, 1.42, -0.32, 0.052, 6);
  bMetal.addTube(-0.48, 1.48, -0.22, -0.62, 0.72, -1.15, 0.048, 6);
  bMetal.addTube(0.42, 1.42, -0.32, 0.56, 0.88, -1.18, 0.048, 6);

  // Exposed crooked axles + 2 intact/canted tires + 1 bare charred steel rim
  bDark.addTube(-1.02, 0.38, 0.95, 1.02, 0.52, 0.95, 0.06, 6);
  bDark.addTube(-1.05, 0.36, -0.95, 1.05, 0.50, -0.95, 0.06, 6);

  const w1 = new THREE.Mesh(c.wreckTireGeo, c.tireMat);
  w1.position.set(-0.96, 0.38, 0.96);
  w1.rotation.set(0.18, 0.25, 0.22);
  w1.castShadow = true;
  const w2 = new THREE.Mesh(c.wreckTireGeo, c.tireMat);
  w2.position.set(0.98, 0.44, -0.96);
  w2.rotation.set(-0.1, -0.15, 0.14);
  w2.castShadow = true;
  g.add(w1, w2);

  // Bare charred rim at front-right corner
  bMetal.addAt(new THREE.CylinderGeometry(0.28, 0.28, 0.34, 10), 0.98, 0.32, 0.96, 0, 0, Math.PI / 2 + 0.16);

  [
    bRust.build(c.rustWreckMat, true, true),
    bMetal.build(c.steelMidMat, false, true),
    bDark.build(c.steelDarkMat, false, true),
  ].forEach((m) => {
    if (m) g.add(m);
  });

  return g;
}

/* -------------------------------------------------------------------------- */
/* 6. AAA Tactical Open-Lattice Tower Crane / EMP Comms Tower                 */
/* -------------------------------------------------------------------------- */

export function buildTacticalCraneOrTowerAAA(
  variant: 'crane' | 'tower',
  accentHex: number,
  aniso = 8,
): TacticalCraneOrTowerRig {
  const c = getCache(aniso);
  const root = new THREE.Group();

  const mainMat = variant === 'crane' ? c.yellowMachMat : c.steelMidMat;
  let accentMat = _towerAccentMats.get(accentHex);
  if (!accentMat) {
    accentMat = tagSharedMat(
      new THREE.MeshStandardMaterial({
        color: accentHex,
        map: c.steelAlbedo,
        roughness: 0.36,
        metalness: 0.65,
      }),
    );
    _towerAccentMats.set(accentHex, accentMat);
  }

  // Stepped chamfered concrete pier footing + anchor plate seated at y = 0
  const bFoot = new GeoBucket();
  bFoot.addAt(new THREE.CylinderGeometry(1.55, 1.88, 0.52, 8), 0, 0.26, 0, 0, Math.PI / 8, 0);
  const footMesh = bFoot.build(c.concreteMat, false, true);
  if (footMesh) root.add(footMesh);

  const toppleGroup = new THREE.Group();
  const bMain = new GeoBucket();
  const bDark = new GeoBucket();
  const bChrome = new GeoBucket();
  const bHaz = new GeoBucket();
  const bConcrete = new GeoBucket();
  const bContainer = new GeoBucket();
  const bAccent = new GeoBucket();

  // Heavy anchor base collar
  bDark.addAt(new THREE.BoxGeometry(1.62, 0.18, 1.62), 0, 0.58, 0);
  bHaz.addAt(new THREE.BoxGeometry(1.38, 1.12, 1.38), 0, 1.18, 0);

  // Open 4-Chord Lattice Steel Mast (~10.6m tall) — NO solid box column!
  const hw = 0.54;
  [
    [-hw, -hw],
    [hw, -hw],
    [-hw, hw],
    [hw, hw],
  ].forEach(([cx, cz]) => {
    bMain.addAt(new THREE.BoxGeometry(0.18, 9.8, 0.18), cx, 5.5, cz);
  });
  for (let by = 1.8; by < 10.2; by += 1.4) {
    const ny = Math.min(10.35, by + 1.4);
    bDark.addAt(new THREE.BoxGeometry(1.22, 0.12, 0.12), 0, by, hw);
    bDark.addAt(new THREE.BoxGeometry(1.22, 0.12, 0.12), 0, by, -hw);
    bDark.addAt(new THREE.BoxGeometry(0.12, 0.12, 1.18), hw, by, 0);
    bDark.addAt(new THREE.BoxGeometry(0.12, 0.12, 1.18), -hw, by, 0);
    // Diagonal lattice X-braces
    bMain.addTube(-hw, by, hw, hw, ny, hw, 0.042, 5);
    bMain.addTube(hw, by, hw, -hw, ny, hw, 0.042, 5);
    bMain.addTube(-hw, by, -hw, hw, ny, -hw, 0.042, 5);
    bMain.addTube(hw, by, -hw, -hw, ny, -hw, 0.042, 5);
  }

  if (variant === 'crane') {
    // Slewing operator cab ring + glass box
    bDark.addAt(new THREE.CylinderGeometry(0.72, 0.78, 0.35, 10), 0, 9.3, 0);
    bMain.addAt(new THREE.BoxGeometry(0.95, 1.02, 1.25), 0.72, 9.65, 0.35);

    // Open-Lattice Jib Boom extending forward (+Z) and counter-jib (-Z)
    bMain.addAt(new THREE.BoxGeometry(0.18, 0.18, 7.6), -0.45, 9.9, 0.6);
    bMain.addAt(new THREE.BoxGeometry(0.18, 0.18, 7.6), 0.45, 9.9, 0.6);
    bMain.addAt(new THREE.BoxGeometry(0.16, 0.16, 7.4), 0, 10.65, 0.6);
    for (let bz = -2.8; bz < 4.0; bz += 1.3) {
      bMain.addTube(-0.45, 9.9, bz, 0, 10.65, bz + 0.65, 0.038, 5);
      bMain.addTube(0.45, 9.9, bz, 0, 10.65, bz + 0.65, 0.038, 5);
      bMain.addTube(-0.45, 9.9, bz + 1.3, 0, 10.65, bz + 0.65, 0.038, 5);
      bMain.addTube(0.45, 9.9, bz + 1.3, 0, 10.65, bz + 0.65, 0.038, 5);
    }
    // Apex masthead & stay cables
    bMain.addAt(new THREE.ConeGeometry(0.42, 1.65, 4), 0, 11.45, 0, 0, Math.PI / 4, 0);
    bChrome.addTube(0, 12.15, 0, 0, 10.65, 3.8, 0.032, 5);
    bChrome.addTube(0, 12.15, 0, 0, 10.65, -2.9, 0.032, 5);

    // Stacked chamfered concrete counterweight slabs on rear
    for (let si = 0; si < 3; si++) {
      bConcrete.addAt(new THREE.BoxGeometry(1.65, 0.42, 0.56), 0, 9.85, -2.25 - si * 0.62);
    }
    // Hoist trolley + twin steel cables suspending corrugated 20ft ISO Cargo Container
    bDark.addAt(new THREE.BoxGeometry(0.95, 0.28, 0.95), 0, 9.65, 1.45);
    [-0.95, 0.95].forEach((cx) => {
      bChrome.addTube(cx * 0.4, 9.55, 1.45 + cx * 0.4, cx, 8.45, 1.45 + cx * 0.9, 0.025, 5);
    });
    bContainer.addAt(new THREE.BoxGeometry(2.38, 2.48, 5.25), 0, 7.18, 0.65);
    // ISO Corner Casting Blocks
    for (const cx of [-1.20, 1.20]) {
      for (const cy of [5.98, 8.38]) {
        for (const cz of [-1.96, 3.26]) {
          bDark.addAt(new THREE.BoxGeometry(0.18, 0.18, 0.18), cx, cy, cz);
        }
      }
    }
  } else {
    // Open Lattice Tactical Comms / EMP Relay Tower
    [4.4, 7.2, 9.7].forEach((hy, idx) => {
      const span = 4.6 - idx * 0.7;
      bDark.addAt(new THREE.BoxGeometry(0.22, 0.26, span), 0, hy, 0);
      bDark.addTube(-0.55, hy - 0.55, 0, 0, hy, span * 0.44, 0.035, 5);
      bDark.addTube(0.55, hy - 0.55, 0, 0, hy, -span * 0.44, 0.035, 5);
      // Armored cylindrical transmitter pod + cooling rings
      const sideZ = (idx % 2 === 0 ? 1 : -1) * (span * 0.34);
      bAccent.addAt(new THREE.CylinderGeometry(0.36, 0.42, 1.28, 10), 0, hy + 0.62, sideZ);
      bChrome.addAt(new THREE.TorusGeometry(0.42, 0.045, 6, 12), 0, hy + 0.92, sideZ, Math.PI / 2, 0, 0);
    });
    // Tilted parabolic comms dish
    bChrome.addAt(new THREE.ConeGeometry(0.95, 0.38, 14, 1, true), 0.72, 8.6, 0.65, 0.9, 0.6, 0);
  }

  [
    bMain.build(mainMat, true, true),
    bDark.build(c.steelDarkMat, false, true),
    bChrome.build(c.chromeMat, false, false),
    bHaz.build(c.hazardMat, false, true),
    bConcrete.build(c.concreteMat, false, true),
    bContainer.build(c.containerRedMat, true, true),
    bAccent.build(accentMat, false, true),
  ].forEach((m) => {
    if (m) toppleGroup.add(m);
  });

  // Top aircraft warning strobe
  const strobeMat = new THREE.MeshBasicMaterial({ color: 0xff2a4b });
  const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.36, 10, 8), strobeMat);
  beacon.position.set(0, variant === 'crane' ? 12.4 : 10.75, 0);
  toppleGroup.add(beacon);

  root.add(toppleGroup);
  return { root, toppleGroup };
}
