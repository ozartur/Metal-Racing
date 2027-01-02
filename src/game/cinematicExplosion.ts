import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import {
  ANALOG_SYNTH_BLOOM,
  applyToneMappingAndBloom,
  createColorGradingPass,
  isColorGradingEnabled,
  subscribeColorGrading,
  syncColorGradingPass,
} from './colorGrading';

/**
 * Photorealistic AAA Pooled Explosion VFX System (Locked 60 FPS, Zero-GC, 5 Draw Calls Total).
 *
 * Replaces artificial displaced icosahedrons / plasma bubbles / rainbow Fresnel shells with
 * cinema-grade pyroclastic flipbook billowing, blackbody-to-soot thermal cooling, ground blast
 * dust skirts, subtle optical shutter flash, ragged pressure shockwave rings, velocity-stretched
 * ember/spark streaks, and scorched twisted steel shrapnel — all rendered from a single shared
 * PointLight and pre-allocated instanced GPU buffers with zero runtime allocations.
 */

const FLASH_SLOTS = 4;
const MAX_PYRO_PUFFS = 148;
const MAX_SPARKS = 180;
const MAX_SHRAPNEL = 84;

const ATLAS_GRID = 4; // 4x4 = 16 animated billowing pyroclastic frames
const ATLAS_SIZE = 512; // 128x128 per frame (fast ~10ms procedural bake at boot)

const _dummy = new THREE.Object3D();
const _v = new THREE.Vector3();
const _color = new THREE.Color();

// Fast deterministic integer-hash value noise for crisp procedural pyroclastic atlas
function hash2(ix: number, iy: number, seed: number): number {
  let n = Math.imul(ix, 374761393) + Math.imul(iy, 668265263) + Math.imul(seed, 1442695041);
  n = (n ^ (n >>> 13)) >>> 0;
  n = Math.imul(n, 1274126177) >>> 0;
  return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
}

function vnoise2(x: number, y: number, seed: number): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const a = hash2(ix, iy, seed);
  const b = hash2(ix + 1, iy, seed);
  const c = hash2(ix, iy + 1, seed);
  const d = hash2(ix + 1, iy + 1, seed);
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}

function fbm2D(x: number, y: number, seed: number, octaves = 4): number {
  let sum = 0;
  let amp = 0.52;
  let freq = 1.0;
  let norm = 0;
  for (let i = 0; i < octaves; i++) {
    sum += vnoise2(x * freq, y * freq, seed + i * 31) * amp;
    norm += amp;
    freq *= 2.04;
    amp *= 0.48;
  }
  return sum / norm;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

/**
 * Generates a crisp 4x4 (16-frame) evolving volumetric pyroclastic cloud atlas in RGBA:
 *  - R: Billowing density structure (organic cauliflower lobes, zero blurry radial circles)
 *  - G: Internal heat / deep fissure mask (hot inside seams & lower core, cool on outer soot rims)
 *  - B: Directional top-right self-shadowing / AO for true 3D volumetric depth from any angle
 *  - A: Crisp eroded radial alpha silhouette (strictly 0 on tile border to avoid bleed)
 */
function createPyroFlipbookTexture(): THREE.DataTexture {
  const data = new Uint8Array(ATLAS_SIZE * ATLAS_SIZE * 4);
  const cell = ATLAS_SIZE / ATLAS_GRID;

  for (let fy = 0; fy < ATLAS_GRID; fy++) {
    for (let fx = 0; fx < ATLAS_GRID; fx++) {
      const frame = fy * ATLAS_GRID + fx;
      const life = frame / (ATLAS_GRID * ATLAS_GRID - 1); // 0..1 evolution across flipbook
      const seed = 17 + frame * 7;
      // Progressive convective expansion & upward curl evolution
      const baseRadius = 0.31 + smoothstep(0.0, 0.55, life) * 0.14 - smoothstep(0.75, 1.0, life) * 0.05;
      const erosion = 0.16 + life * 0.34;
      const warpAmt = 0.72 + life * 0.65;
      const driftY = life * 1.15;
      const rot = life * 0.45;
      const cosR = Math.cos(rot);
      const sinR = Math.sin(rot);

      for (let py = 0; py < cell; py++) {
        const v = (py + 0.5) / cell; // 0..1 bottom->top
        const cy = v - 0.5;
        for (let px = 0; px < cell; px++) {
          const u = (px + 0.5) / cell;
          const cx = u - 0.5;
          const dist = Math.hypot(cx, cy);

          // Hard border safety margin so linear filtering never leaks adjacent frames
          const outIdx = ((fy * cell + py) * ATLAS_SIZE + (fx * cell + px)) * 4;
          if (dist >= 0.485) {
            data[outIdx] = 0;
            data[outIdx + 1] = 0;
            data[outIdx + 2] = 128;
            data[outIdx + 3] = 0;
            continue;
          }

          // Subtle convective swirl + domain-warped multi-octave fBM for real curling pyro
          const rx = cx * cosR - cy * sinR;
          const ry = cx * sinR + cy * cosR;
          const nx = rx * (4.1 - life * 0.75) + 11.3;
          const ny = ry * (4.1 - life * 0.75) - driftY + 7.1;

          const qx = fbm2D(nx, ny, seed, 3) - 0.5;
          const qy = fbm2D(nx + 5.2, ny + 1.3, seed + 19, 3) - 0.5;

          const fbm = fbm2D(nx + qx * warpAmt * 2.1, ny + qy * warpAmt * 2.1, seed + 53, 4);
          // Secondary puffy cauliflower ridge (abs crease yields authentic billowing folds!)
          const ridge = 1.0 - Math.abs(fbm2D(nx * 1.45 + qx * 1.4, ny * 1.45 + qy * 1.4, seed + 97, 3) * 2.0 - 1.0);
          const puff = fbm * 0.66 + ridge * ridge * 0.34;

          // Offset radial envelope slightly upward/irregularly so it never reads as a perfect circle
          const radialMask = 1.0 - smoothstep(baseRadius * 0.22, Math.min(0.48, baseRadius + 0.085), dist);
          const density = radialMask * smoothstep(erosion * 0.45, Math.min(0.95, erosion + 0.58), puff + radialMask * 0.38);

          // Sample offset along sun vector (+0.075, +0.09) for cheap baked 3D self-shadowing!
          const sunSample = fbm2D(
            nx + qx * warpAmt * 2.1 + 0.34,
            ny + qy * warpAmt * 2.1 + 0.42,
            seed + 53,
            3,
          );
          const verticalBias = smoothstep(-0.36, 0.38, cy);
          const lit = Math.max(
            0.0,
            Math.min(1.0, 0.46 + (fbm - sunSample) * 1.85 + verticalBias * 0.28 + (1.0 - density) * 0.14),
          );

          // Heat concentrates inside deep billowing folds/crevices & lower inner core — outer crests stay dark soot
          const crevice = smoothstep(0.32, 0.88, 1.0 - ridge * 0.65);
          const innerCore = 1.0 - smoothstep(0.06, 0.38, dist);
          const bottomBias = 1.0 - smoothstep(-0.38, 0.32, cy);
          const heat = Math.max(
            0.0,
            Math.min(1.0, innerCore * 0.62 + (fbm * 0.55 + crevice * 0.45) * 0.55 + bottomBias * 0.16 - (1.0 - density) * 0.48),
          );

          const alpha = Math.max(0.0, Math.min(1.0, density * (1.0 - smoothstep(0.41, 0.485, dist))));

          data[outIdx] = Math.round(Math.max(0, Math.min(1, puff)) * 255);
          data[outIdx + 1] = Math.round(heat * 255);
          data[outIdx + 2] = Math.round(lit * 255);
          data[outIdx + 3] = Math.round(alpha * 255);
        }
      }
    }
  }

  const tex = new THREE.DataTexture(data, ATLAS_SIZE, ATLAS_SIZE, THREE.RGBAFormat, THREE.UnsignedByteType);
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearFilter;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates a subtle optical camera detonation flare texture (tight hot core + soft shutter rays).
 */
function createOpticalFlashTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const c = size / 2;

  ctx.clearRect(0, 0, size, size);

  // Tight incandescent core
  const core = ctx.createRadialGradient(c, c, 2, c, c, c * 0.72);
  core.addColorStop(0.0, 'rgba(255, 252, 240, 1.0)');
  core.addColorStop(0.14, 'rgba(255, 224, 150, 0.88)');
  core.addColorStop(0.38, 'rgba(255, 138, 42, 0.28)');
  core.addColorStop(0.72, 'rgba(180, 58, 12, 0.05)');
  core.addColorStop(1.0, 'rgba(0, 0, 0, 0.0)');
  ctx.fillStyle = core;
  ctx.fillRect(0, 0, size, size);

  // Subtle horizontal anamorphic shutter glint
  ctx.save();
  ctx.translate(c, c);
  ctx.scale(1.0, 0.14);
  const anam = ctx.createRadialGradient(0, 0, 1, 0, 0, c * 0.92);
  anam.addColorStop(0.0, 'rgba(255, 246, 214, 0.65)');
  anam.addColorStop(0.35, 'rgba(255, 188, 92, 0.22)');
  anam.addColorStop(1.0, 'rgba(0, 0, 0, 0.0)');
  ctx.fillStyle = anam;
  ctx.beginPath();
  ctx.arc(0, 0, c * 0.92, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}

/**
 * Generates an organic ragged dusty shockwave pressure-ring texture (NOT a clean sci-fi ring).
 */
function createDustShockwaveTexture(): THREE.DataTexture {
  const size = 256;
  const data = new Uint8Array(size * size * 4);
  const c = size / 2;

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dx = (x + 0.5 - c) / c;
      const dy = (y + 0.5 - c) / c;
      const r = Math.hypot(dx, dy);
      const ang = Math.atan2(dy, dx);
      const idx = (y * size + x) * 4;

      if (r < 0.35 || r > 0.99) {
        data[idx] = 0;
        data[idx + 1] = 0;
        data[idx + 2] = 0;
        data[idx + 3] = 0;
        continue;
      }

      // Break ring with angular streaks & turbulent dust clumps
      const n1 = fbm2D(Math.cos(ang) * 4.5 + 9.1, Math.sin(ang) * 4.5 + 3.7, 71, 3);
      const n2 = fbm2D(dx * 6.0 + 13.0, dy * 6.0 + 5.0, 113, 3);
      const ringCenter = 0.72 + (n1 - 0.5) * 0.08;
      const inner = smoothstep(ringCenter - 0.24, ringCenter - 0.03, r);
      const outer = 1.0 - smoothstep(ringCenter + 0.01, ringCenter + 0.14, r);
      const dustyEdge = smoothstep(0.24, 0.78, n2 * 0.72 + n1 * 0.28);
      const alpha = inner * outer * (0.45 + dustyEdge * 0.55);

      // R: sharp compression rim, G: dusty body, B: variation, A: final mask
      const sharpRim = smoothstep(ringCenter - 0.05, ringCenter + 0.01, r) * outer;
      data[idx] = Math.round(Math.min(1, sharpRim) * 255);
      data[idx + 1] = Math.round(Math.min(1, dustyEdge) * 255);
      data[idx + 2] = Math.round(Math.min(1, n2) * 255);
      data[idx + 3] = Math.round(Math.max(0, Math.min(1, alpha)) * 255);
    }
  }

  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat, THREE.UnsignedByteType);
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearFilter;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates irregular bent/torn metallic shrapnel shard geometry (strictly NO cubes).
 */
function createJaggedShardGeometry(): THREE.BufferGeometry {
  const geo = new THREE.OctahedronGeometry(0.19, 1);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const n1 = Math.sin(x * 23.1 + y * 17.7 + z * 13.3);
    const n2 = Math.cos(x * 11.4 - z * 29.5);
    const stretchX = 1.45 + Math.abs(n1) * 0.95;
    const flattenY = 0.2 + Math.abs(n2) * 0.22;
    const skewZ = 0.62 + Math.abs(n1 * n2) * 0.88;
    const bendY = (x * x) * 0.85 * Math.sign(n2 || 1);
    pos.setXYZ(i, x * stretchX, y * flattenY + bendY, z * skewZ);
  }
  geo.computeVertexNormals();
  return geo;
}

function hash1(n: number): number {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
  return (s - Math.floor(s)) * 2 - 1;
}

function noise1D(x: number): number {
  const i = Math.floor(x);
  const f = x - i;
  const u = f * f * (3 - 2 * f);
  return hash1(i) * (1 - u) + hash1(i + 1) * u;
}

interface BlastSlot {
  active: boolean;
  age: number;
  duration: number;
  scale: number;
  seed: number;
  x: number;
  y: number;
  z: number;
  groundY: number;
}

interface PyroPuff {
  active: boolean;
  age: number;
  maxLife: number;
  kind: number; // 0 = fireball billow, 1 = dark soot plume, 2 = ground blast dust skirt, 3 = hot core burst
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  rot: number;
  vRot: number;
  startSize: number;
  endSize: number;
  seed: number;
  heatBias: number;
}

interface SparkParticle {
  active: boolean;
  age: number;
  maxLife: number;
  groundY: number;
  isEmber: boolean; // false = fast ballistic streak spark, true = buoyant glowing soot ember
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  seed: number;
  heat: number;
}

interface ShrapnelParticle {
  active: boolean;
  age: number;
  maxLife: number;
  groundY: number;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  rx: number;
  ry: number;
  rz: number;
  vrx: number;
  vry: number;
  vrz: number;
  scale: number;
  heat: number;
}

export class CinematicExplosionSystem {
  public readonly group = new THREE.Group();
  private readonly isSoftwareGl: boolean;

  // Single pooled HDR blast PointLight kept permanently in scene (cuts scene shader cost 5x vs 5 lights)
  private readonly blastLight: THREE.PointLight;
  private readonly blastSlots: BlastSlot[] = [];
  private blastCursor = 0;

  // Draw call 1: Optical core detonation flash billboards (FLASH_SLOTS)
  private readonly flashMesh: THREE.Mesh;
  private readonly flashCenters: Float32Array;
  private readonly flashSizes: Float32Array;
  private readonly flashAlphas: Float32Array;
  private readonly flashRots: Float32Array;

  // Draw call 2: Ground dust/pressure shockwave rings (FLASH_SLOTS)
  private readonly ringMesh: THREE.Mesh;
  private readonly ringCenters: Float32Array;
  private readonly ringScales: Float32Array;
  private readonly ringProgress: Float32Array;
  private readonly ringRots: Float32Array;

  // Draw call 3: Unified pyroclastic billboard pool (fireballs + soot plumes + ground dust skirts)
  private readonly pyroMesh: THREE.Mesh;
  private readonly pyroCenters: Float32Array;
  private readonly pyroParams: Float32Array; // vec4: size, rot, ageNorm, kind
  private readonly pyroExtras: Float32Array; // vec4: alpha, heatBias, seed, flashTint
  private readonly pyroPool: PyroPuff[] = [];
  private pyroCursor = 0;

  // Draw call 4: Velocity-stretched glowing spark streaks & buoyant embers
  private readonly sparkMesh: THREE.Mesh;
  private readonly sparkCenters: Float32Array;
  private readonly sparkVels: Float32Array;
  private readonly sparkParams: Float32Array; // vec4: length, width, heat, alpha
  private readonly sparkPool: SparkParticle[] = [];
  private sparkCursor = 0;

  // Draw call 5: Jagged scorched steel shrapnel shards
  private readonly shrapnelMesh: THREE.InstancedMesh;
  private readonly shrapnelPool: ShrapnelParticle[] = [];
  private shrapnelCursor = 0;

  // Shared GPU resources for clean disposal
  private readonly pyroAtlasTex: THREE.DataTexture;
  private readonly flashTex: THREE.CanvasTexture;
  private readonly ringTex: THREE.DataTexture;
  private readonly sharedGeos: THREE.BufferGeometry[] = [];
  private readonly sharedMats: THREE.Material[] = [];

  // Smooth value-noise trauma camera shake
  private trauma = 0;
  private shakeClock = 0;

  constructor(scene: THREE.Scene, isSoftwareGl = false) {
    this.isSoftwareGl = isSoftwareGl;
    this.group.name = 'cinematic_explosion_vfx';
    scene.add(this.group);

    // Procedural textures baked ONCE at boot (zero network requests, zero 404s, zero runtime alloc)
    this.pyroAtlasTex = createPyroFlipbookTexture();
    this.flashTex = createOpticalFlashTexture();
    this.ringTex = createDustShockwaveTexture();

    // Single shadowless blast PointLight permanently in scene (intensity = 0 when idle)
    this.blastLight = new THREE.PointLight(0xffcf8f, 0, 56, 1.85);
    this.blastLight.castShadow = false;
    this.group.add(this.blastLight);

    for (let i = 0; i < FLASH_SLOTS; i++) {
      this.blastSlots.push({
        active: false,
        age: 0,
        duration: 0.48,
        scale: 1,
        seed: i * 19.7,
        x: 0,
        y: -9999,
        z: 0,
        groundY: -9999,
      });
    }

    const baseQuad = new THREE.PlaneGeometry(1, 1);
    const posArr = baseQuad.attributes.position.array as Float32Array;
    const uvArr = baseQuad.attributes.uv.array as Float32Array;
    const idxArr = baseQuad.index!.array;

    // -------------------------------------------------------------------------
    // DRAW CALL 1: Camera-facing Optical Detonation Flash Billboards
    // -------------------------------------------------------------------------
    const flashGeo = new THREE.InstancedBufferGeometry();
    flashGeo.setAttribute('position', new THREE.BufferAttribute(posArr.slice(), 3));
    flashGeo.setAttribute('uv', new THREE.BufferAttribute(uvArr.slice(), 2));
    flashGeo.setIndex(new THREE.BufferAttribute(idxArr.slice(), 1));
    flashGeo.instanceCount = FLASH_SLOTS;

    this.flashCenters = new Float32Array(FLASH_SLOTS * 3);
    this.flashSizes = new Float32Array(FLASH_SLOTS);
    this.flashAlphas = new Float32Array(FLASH_SLOTS);
    this.flashRots = new Float32Array(FLASH_SLOTS);
    for (let i = 0; i < FLASH_SLOTS; i++) this.flashCenters[i * 3 + 1] = -9999;

    flashGeo.setAttribute('aCenter', new THREE.InstancedBufferAttribute(this.flashCenters, 3).setUsage(THREE.DynamicDrawUsage));
    flashGeo.setAttribute('aSize', new THREE.InstancedBufferAttribute(this.flashSizes, 1).setUsage(THREE.DynamicDrawUsage));
    flashGeo.setAttribute('aAlpha', new THREE.InstancedBufferAttribute(this.flashAlphas, 1).setUsage(THREE.DynamicDrawUsage));
    flashGeo.setAttribute('aRot', new THREE.InstancedBufferAttribute(this.flashRots, 1).setUsage(THREE.DynamicDrawUsage));

    const flashMat = new THREE.ShaderMaterial({
      uniforms: {
        uMap: { value: this.flashTex },
      },
      vertexShader: /* glsl */ `
        attribute vec3 aCenter;
        attribute float aSize;
        attribute float aAlpha;
        attribute float aRot;
        varying vec2 vUv;
        varying float vAlpha;
        void main() {
          vUv = uv;
          vAlpha = aAlpha;
          if (aAlpha <= 0.002) {
            gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
            return;
          }
          float c = cos(aRot);
          float s = sin(aRot);
          vec2 local = vec2(position.x * c - position.y * s, position.x * s + position.y * c) * aSize;
          vec3 camRight = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
          vec3 camUp    = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
          vec3 worldPos = aCenter + camRight * local.x + camUp * local.y;
          vec4 mvPos = viewMatrix * vec4(worldPos, 1.0);
          float nearFade = smoothstep(1.8, 5.5, -mvPos.z);
          vAlpha *= nearFade;
          gl_Position = projectionMatrix * mvPos;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform sampler2D uMap;
        varying vec2 vUv;
        varying float vAlpha;
        void main() {
          vec4 tex = texture2D(uMap, vUv);
          float a = tex.a * vAlpha;
          if (a < 0.005) discard;
          // Crisp warm HDR shutter punch (caught tightly by bloom threshold 1.08 without screen whiteout)
          gl_FragColor = vec4(tex.rgb * vec3(2.45, 1.92, 1.35) * a, a);
        }
      `,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.flashMesh = new THREE.Mesh(flashGeo, flashMat);
    this.flashMesh.frustumCulled = false;
    this.flashMesh.renderOrder = 8;
    this.group.add(this.flashMesh);
    this.sharedGeos.push(flashGeo);
    this.sharedMats.push(flashMat);

    // -------------------------------------------------------------------------
    // DRAW CALL 2: Ground Pressure / Dust Shockwave Rings
    // -------------------------------------------------------------------------
    const ringGeo = new THREE.InstancedBufferGeometry();
    const ringPos = posArr.slice();
    for (let i = 0; i < ringPos.length; i += 3) {
      // Lay flat on XZ plane
      const px = ringPos[i];
      const py = ringPos[i + 1];
      ringPos[i] = px;
      ringPos[i + 1] = 0;
      ringPos[i + 2] = -py;
    }
    ringGeo.setAttribute('position', new THREE.BufferAttribute(ringPos, 3));
    ringGeo.setAttribute('uv', new THREE.BufferAttribute(uvArr.slice(), 2));
    ringGeo.setIndex(new THREE.BufferAttribute(idxArr.slice(), 1));
    ringGeo.instanceCount = FLASH_SLOTS;

    this.ringCenters = new Float32Array(FLASH_SLOTS * 3);
    this.ringScales = new Float32Array(FLASH_SLOTS);
    this.ringProgress = new Float32Array(FLASH_SLOTS);
    this.ringRots = new Float32Array(FLASH_SLOTS);
    for (let i = 0; i < FLASH_SLOTS; i++) {
      this.ringCenters[i * 3 + 1] = -9999;
      this.ringProgress[i] = 1.0;
    }

    ringGeo.setAttribute('aCenter', new THREE.InstancedBufferAttribute(this.ringCenters, 3).setUsage(THREE.DynamicDrawUsage));
    ringGeo.setAttribute('aScale', new THREE.InstancedBufferAttribute(this.ringScales, 1).setUsage(THREE.DynamicDrawUsage));
    ringGeo.setAttribute('aProgress', new THREE.InstancedBufferAttribute(this.ringProgress, 1).setUsage(THREE.DynamicDrawUsage));
    ringGeo.setAttribute('aRot', new THREE.InstancedBufferAttribute(this.ringRots, 1).setUsage(THREE.DynamicDrawUsage));

    const ringMat = new THREE.ShaderMaterial({
      uniforms: {
        uMap: { value: this.ringTex },
      },
      vertexShader: /* glsl */ `
        attribute vec3 aCenter;
        attribute float aScale;
        attribute float aProgress;
        attribute float aRot;
        varying vec2 vUv;
        varying float vProg;
        void main() {
          vUv = uv;
          vProg = aProgress;
          if (aProgress >= 0.999) {
            gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
            return;
          }
          float c = cos(aRot);
          float s = sin(aRot);
          vec2 p = vec2(position.x * c - position.z * s, position.x * s + position.z * c) * aScale;
          vec3 worldPos = aCenter + vec3(p.x, 0.0, p.y);
          gl_Position = projectionMatrix * viewMatrix * vec4(worldPos, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform sampler2D uMap;
        varying vec2 vUv;
        varying float vProg;
        void main() {
          vec4 tex = texture2D(uMap, vUv);
          float fade = (1.0 - vProg) * (1.0 - vProg);
          float a = tex.a * fade * 0.56;
          if (a < 0.008) discard;
          // Early warm blast-lit dust rim fading cleanly to cool asphalt mist
          vec3 dustCol = vec3(0.46, 0.42, 0.37);
          vec3 rimCol = mix(vec3(1.55, 0.95, 0.48), vec3(0.86, 0.84, 0.80), smoothstep(0.0, 0.45, vProg));
          vec3 col = mix(dustCol, rimCol, tex.r * (0.85 - vProg * 0.35));
          gl_FragColor = vec4(col, a);
        }
      `,
      transparent: true,
      depthWrite: false,
      blending: THREE.NormalBlending,
      side: THREE.DoubleSide,
    });
    this.ringMesh = new THREE.Mesh(ringGeo, ringMat);
    this.ringMesh.frustumCulled = false;
    this.ringMesh.renderOrder = 3;
    this.group.add(this.ringMesh);
    this.sharedGeos.push(ringGeo);
    this.sharedMats.push(ringMat);

    // -------------------------------------------------------------------------
    // DRAW CALL 3: Unified Pyroclastic Flipbook Billboards (Fireball + Soot + Dust)
    // -------------------------------------------------------------------------
    const pyroGeo = new THREE.InstancedBufferGeometry();
    pyroGeo.setAttribute('position', new THREE.BufferAttribute(posArr.slice(), 3));
    pyroGeo.setAttribute('uv', new THREE.BufferAttribute(uvArr.slice(), 2));
    pyroGeo.setIndex(new THREE.BufferAttribute(idxArr.slice(), 1));
    pyroGeo.instanceCount = MAX_PYRO_PUFFS;

    this.pyroCenters = new Float32Array(MAX_PYRO_PUFFS * 3);
    this.pyroParams = new Float32Array(MAX_PYRO_PUFFS * 4);
    this.pyroExtras = new Float32Array(MAX_PYRO_PUFFS * 4);
    for (let i = 0; i < MAX_PYRO_PUFFS; i++) {
      this.pyroCenters[i * 3 + 1] = -9999;
      this.pyroPool.push({
        active: false,
        age: 0,
        maxLife: 1.8,
        kind: 0,
        x: 0,
        y: -9999,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        rot: 0,
        vRot: 0,
        startSize: 2,
        endSize: 6,
        seed: 0,
        heatBias: 1,
      });
    }

    pyroGeo.setAttribute('aCenter', new THREE.InstancedBufferAttribute(this.pyroCenters, 3).setUsage(THREE.DynamicDrawUsage));
    pyroGeo.setAttribute('aParams', new THREE.InstancedBufferAttribute(this.pyroParams, 4).setUsage(THREE.DynamicDrawUsage));
    pyroGeo.setAttribute('aExtras', new THREE.InstancedBufferAttribute(this.pyroExtras, 4).setUsage(THREE.DynamicDrawUsage));

    const pyroMat = new THREE.ShaderMaterial({
      uniforms: {
        uAtlas: { value: this.pyroAtlasTex },
      },
      vertexShader: /* glsl */ `
        attribute vec3 aCenter;
        attribute vec4 aParams; // size, rot, ageNorm, kind
        attribute vec4 aExtras; // alpha, heatBias, seed, flashTint
        varying vec2 vUvA;
        varying vec2 vUvB;
        varying float vFrameBlend;
        varying float vAge;
        varying float vKind;
        varying float vAlpha;
        varying float vHeatBias;
        varying float vFlashTint;
        varying float vCamFade;

        vec2 atlasUv(vec2 baseUv, float frameIdx) {
          float fi = mod(floor(frameIdx), 16.0);
          float col = mod(fi, 4.0);
          float row = floor(fi * 0.25);
          // Inset 3% inside tile to guarantee zero cross-frame bleeding under linear filtering
          vec2 inner = baseUv * 0.94 + 0.03;
          return vec2((col + inner.x) * 0.25, (row + inner.y) * 0.25);
        }

        void main() {
          float alpha = aExtras.x;
          if (alpha <= 0.002) {
            gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
            return;
          }

          float size = aParams.x;
          float rot = aParams.y;
          float age = aParams.z;
          float kind = aParams.w;

          // Subtle horizontal stretch on ground blast dust skirts (kind == 2)
          vec2 scaledPos = position.xy;
          if (kind > 1.5 && kind < 2.5) {
            scaledPos.x *= 1.38;
            scaledPos.y *= 0.82;
          }

          float c = cos(rot);
          float s = sin(rot);
          vec2 local = vec2(scaledPos.x * c - scaledPos.y * s, scaledPos.x * s + scaledPos.y * c) * size;

          vec3 camRight = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
          vec3 camUp    = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
          vec3 worldPos = aCenter + camRight * local.x + camUp * local.y;
          vec4 mvPos = viewMatrix * vec4(worldPos, 1.0);

          // Fade smoothly before quad clips camera (zero blind white/blackout fill-rate spikes)
          vCamFade = smoothstep(2.0, 7.2, -mvPos.z);

          float framePos = clamp(age * 14.5 + aExtras.z * 0.35, 0.0, 14.99);
          float f0 = floor(framePos);
          vFrameBlend = fract(framePos);
          vUvA = atlasUv(uv, f0);
          vUvB = atlasUv(uv, f0 + 1.0);

          vAge = age;
          vKind = kind;
          vAlpha = alpha;
          vHeatBias = aExtras.y;
          vFlashTint = aExtras.w;

          gl_Position = projectionMatrix * mvPos;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform sampler2D uAtlas;
        varying vec2 vUvA;
        varying vec2 vUvB;
        varying float vFrameBlend;
        varying float vAge;
        varying float vKind;
        varying float vAlpha;
        varying float vHeatBias;
        varying float vFlashTint;
        varying float vCamFade;

        void main() {
          vec4 sA = texture2D(uAtlas, vUvA);
          vec4 sB = texture2D(uAtlas, vUvB);
          vec4 samp = mix(sA, sB, vFrameBlend);

          float density = samp.r;
          float cavityHeat = samp.g;
          float lit3D = samp.b;
          float rawAlpha = samp.a;

          // Progressive organic noise erosion as the puff dissolves into lacy smoke wisps
          float erodeMin = vAge * 0.56;
          float erodeMask = smoothstep(erodeMin, min(0.98, erodeMin + 0.36), rawAlpha * 0.72 + density * 0.42);
          float a = rawAlpha * erodeMask * vAlpha * vCamFade;
          if (a < 0.008) discard;

          vec3 col;
          if (vKind < 0.5) {
            // KIND 0: Photorealistic pyroclastic fuel fireball (dark soot wrapping incandescent fissures)
            float coolCurve = pow(max(0.0, 1.0 - vAge * 1.18), 1.38);
            float temp = clamp((cavityHeat * 1.18 + 0.14) * coolCurve * vHeatBias, 0.0, 1.0);

            // Physically-grounded soot-to-blackbody ramp
            vec3 sootDark  = vec3(0.048, 0.044, 0.042);
            vec3 sootLit   = vec3(0.165, 0.155, 0.148);
            vec3 sootBase  = mix(sootDark, sootLit, smoothstep(0.15, 0.92, lit3D));

            vec3 emberRed  = vec3(0.76, 0.10, 0.018);
            vec3 fuelOrg   = vec3(1.58, 0.42, 0.045);
            vec3 brightYlw = vec3(2.35, 1.38, 0.28);
            vec3 whiteCore = vec3(3.15, 2.75, 1.98);

            col = mix(sootBase, emberRed, smoothstep(0.12, 0.34, temp));
            col = mix(col, fuelOrg, smoothstep(0.28, 0.56, temp));
            col = mix(col, brightYlw, smoothstep(0.52, 0.78, temp));
            col = mix(col, whiteCore, smoothstep(0.76, 0.96, temp));
          } else if (vKind < 1.5) {
            // KIND 1: Heavy billowing dark charcoal smoke plume with warm core under-lighting
            vec3 shadowSoot = vec3(0.055, 0.058, 0.066);
            vec3 sunlitSoot = vec3(0.24, 0.235, 0.23);
            vec3 base = mix(shadowSoot, sunlitSoot, smoothstep(0.12, 0.94, lit3D));
            float underGlow = max(0.0, 1.0 - vAge * 2.9) * vFlashTint * (0.35 + cavityHeat * 0.65);
            vec3 bounce = vec3(1.25, 0.38, 0.06) * underGlow * (1.0 - lit3D * 0.55);
            col = base + bounce;
          } else if (vKind < 2.5) {
            // KIND 2: Ground blast dust skirt (concrete/asphalt/earth wave radiating outward)
            vec3 dustShadow = vec3(0.18, 0.16, 0.14);
            vec3 dustLit    = vec3(0.46, 0.41, 0.35);
            vec3 base = mix(dustShadow, dustLit, smoothstep(0.15, 0.9, lit3D));
            float warmBounce = max(0.0, 1.0 - vAge * 3.4) * vFlashTint * cavityHeat;
            col = base + vec3(0.95, 0.45, 0.12) * warmBounce * 0.52;
          } else {
            // KIND 3: Ultra-fast incandescent inner core burst wisp
            float hot = max(0.0, 1.0 - vAge * 1.45);
            vec3 amber = vec3(1.75, 0.58, 0.08);
            vec3 coreW = vec3(3.40, 2.90, 2.05);
            col = mix(amber, coreW, smoothstep(0.18, 0.72, cavityHeat * 0.7 + hot * 0.65));
            a *= hot;
          }

          gl_FragColor = vec4(col, clamp(a, 0.0, 0.96));
        }
      `,
      transparent: true,
      depthWrite: false,
      blending: THREE.NormalBlending,
    });
    this.pyroMesh = new THREE.Mesh(pyroGeo, pyroMat);
    this.pyroMesh.frustumCulled = false;
    this.pyroMesh.renderOrder = 5;
    this.group.add(this.pyroMesh);
    this.sharedGeos.push(pyroGeo);
    this.sharedMats.push(pyroMat);

    // -------------------------------------------------------------------------
    // DRAW CALL 4: Velocity-Stretched Glowing Spark Streaks & Buoyant Embers
    // -------------------------------------------------------------------------
    const sparkGeo = new THREE.InstancedBufferGeometry();
    sparkGeo.setAttribute('position', new THREE.BufferAttribute(posArr.slice(), 3));
    sparkGeo.setAttribute('uv', new THREE.BufferAttribute(uvArr.slice(), 2));
    sparkGeo.setIndex(new THREE.BufferAttribute(idxArr.slice(), 1));
    sparkGeo.instanceCount = MAX_SPARKS;

    this.sparkCenters = new Float32Array(MAX_SPARKS * 3);
    this.sparkVels = new Float32Array(MAX_SPARKS * 3);
    this.sparkParams = new Float32Array(MAX_SPARKS * 4);
    for (let i = 0; i < MAX_SPARKS; i++) {
      this.sparkCenters[i * 3 + 1] = -9999;
      this.sparkPool.push({
        active: false,
        age: 0,
        maxLife: 1.0,
        groundY: 0,
        isEmber: false,
        x: 0,
        y: -9999,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        seed: i * 5.71,
        heat: 1,
      });
    }

    sparkGeo.setAttribute('aCenter', new THREE.InstancedBufferAttribute(this.sparkCenters, 3).setUsage(THREE.DynamicDrawUsage));
    sparkGeo.setAttribute('aVel', new THREE.InstancedBufferAttribute(this.sparkVels, 3).setUsage(THREE.DynamicDrawUsage));
    sparkGeo.setAttribute('aParams', new THREE.InstancedBufferAttribute(this.sparkParams, 4).setUsage(THREE.DynamicDrawUsage));

    const sparkMat = new THREE.ShaderMaterial({
      vertexShader: /* glsl */ `
        attribute vec3 aCenter;
        attribute vec3 aVel;
        attribute vec4 aParams; // length, width, heat, alpha
        varying vec2 vUv;
        varying float vHeat;
        varying float vAlpha;
        void main() {
          float alpha = aParams.w;
          if (alpha <= 0.004) {
            gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
            return;
          }
          vUv = uv;
          vHeat = aParams.z;
          vAlpha = alpha;

          float len = aParams.x;
          float width = aParams.y;
          float spd = length(aVel);
          vec3 dir = spd > 0.05 ? aVel / spd : vec3(0.0, 1.0, 0.0);
          vec3 toCam = normalize(cameraPosition - aCenter);
          vec3 side = cross(dir, toCam);
          float sideLen = length(side);
          side = sideLen > 0.001 ? side / sideLen : vec3(1.0, 0.0, 0.0);

          // position.x runs along tail (-0.5) -> head (+0.5); position.y across thickness
          vec3 worldPos = aCenter + dir * (position.x * len) + side * (position.y * width);
          gl_Position = projectionMatrix * viewMatrix * vec4(worldPos, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        varying vec2 vUv;
        varying float vHeat;
        varying float vAlpha;
        void main() {
          // Crisp tapered hot spark filament (bright white-gold head -> deep orange tail)
          float along = vUv.x; // 0 = tail, 1 = head
          float across = abs(vUv.y - 0.5) * 2.0;
          float taper = 0.25 + along * 0.75;
          float core = smoothstep(taper, 0.0, across);
          float headFade = smoothstep(1.0, 0.84, along) * smoothstep(0.0, 0.72, along);
          float a = core * headFade * vAlpha;
          if (a < 0.01) discard;

          vec3 tailCol = vec3(1.15, 0.24, 0.02);
          vec3 headCol = vec3(2.85, 2.05, 0.92);
          vec3 col = mix(tailCol, headCol, along * vHeat) * (0.7 + core * 0.85);
          gl_FragColor = vec4(col * a, a);
        }
      `,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.sparkMesh = new THREE.Mesh(sparkGeo, sparkMat);
    this.sparkMesh.frustumCulled = false;
    this.sparkMesh.renderOrder = 7;
    this.group.add(this.sparkMesh);
    this.sharedGeos.push(sparkGeo);
    this.sharedMats.push(sparkMat);

    // -------------------------------------------------------------------------
    // DRAW CALL 5: Jagged Scorched Steel Shrapnel Shards
    // -------------------------------------------------------------------------
    const shardGeo = createJaggedShardGeometry();
    const shardMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      metalness: 0.78,
      roughness: 0.44,
      emissive: 0x220800,
      emissiveIntensity: 0.35,
    });
    this.shrapnelMesh = new THREE.InstancedMesh(shardGeo, shardMat, MAX_SHRAPNEL);
    this.shrapnelMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.shrapnelMesh.frustumCulled = false;
    this.shrapnelMesh.castShadow = false;
    this.shrapnelMesh.receiveShadow = false;

    _dummy.position.set(0, -9999, 0);
    _dummy.scale.set(0, 0, 0);
    _dummy.updateMatrix();
    for (let i = 0; i < MAX_SHRAPNEL; i++) {
      this.shrapnelMesh.setMatrixAt(i, _dummy.matrix);
      this.shrapnelMesh.setColorAt(i, _color.setHex(0x282d35));
      this.shrapnelPool.push({
        active: false,
        age: 0,
        maxLife: 1.5,
        groundY: 0,
        x: 0,
        y: -9999,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        rx: 0,
        ry: 0,
        rz: 0,
        vrx: 0,
        vry: 0,
        vrz: 0,
        scale: 1,
        heat: 0,
      });
    }
    this.shrapnelMesh.instanceMatrix.needsUpdate = true;
    if (this.shrapnelMesh.instanceColor) this.shrapnelMesh.instanceColor.needsUpdate = true;
    this.group.add(this.shrapnelMesh);
    this.sharedGeos.push(shardGeo);
    this.sharedMats.push(shardMat);

    baseQuad.dispose();
  }

  /**
   * Pre-compiles ALL 5 pooled explosion shader programs behind the loading screen
   * so the very first detonation and abyss fall run at a locked 60 FPS with zero hitch.
   */
  public async prewarm(
    renderer: THREE.WebGLRenderer,
    scene: THREE.Scene,
    camera: THREE.Camera,
  ): Promise<void> {
    if (this.isSoftwareGl) return;
    try {
      const anyRenderer = renderer as THREE.WebGLRenderer & {
        compileAsync?: (s: THREE.Scene, c: THREE.Camera) => Promise<unknown>;
      };
      if (typeof anyRenderer.compileAsync === 'function') {
        await Promise.race([
          anyRenderer.compileAsync(scene, camera),
          new Promise<void>((resolve) => window.setTimeout(resolve, 3500)),
        ]);
      } else {
        renderer.compile(scene, camera);
      }
    } catch {
      // ignore transient shader warmup issues
    }
  }

  public triggerExplosion(
    position: THREE.Vector3,
    scale = 1.0,
    addCameraTrauma = true,
    distanceToCamera = 0,
  ): void {
    const s = THREE.MathUtils.clamp(scale, 0.45, 2.8);
    // Automatic distance-based LOD keeps chain reactions silky 60 FPS even with 4 concurrent blasts
    const lod = distanceToCamera > 170 ? 0.42 : distanceToCamera > 95 ? 0.68 : 1.0;
    const groundY = position.y - 0.35;

    // Slot for flash billboard, ground shockwave ring, and shared PointLight source
    const slot = this.blastSlots[this.blastCursor];
    this.blastCursor = (this.blastCursor + 1) % FLASH_SLOTS;
    slot.active = true;
    slot.age = 0;
    slot.duration = 0.46;
    slot.scale = s;
    slot.seed = Math.random() * 100;
    slot.x = position.x;
    slot.y = position.y + 0.65 * s;
    slot.z = position.z;
    slot.groundY = groundY + 0.14;

    // Layer 1a: Instantaneous blazing inner core wisp (kind 3) — 2 offset wisps
    const coreCount = Math.max(1, Math.round(2 * lod));
    for (let i = 0; i < coreCount; i++) {
      const p = this.pyroPool[this.pyroCursor];
      this.pyroCursor = (this.pyroCursor + 1) % MAX_PYRO_PUFFS;
      p.active = true;
      p.age = 0;
      p.maxLife = 0.2 + Math.random() * 0.08;
      p.kind = 3;
      p.x = position.x + (Math.random() - 0.5) * 0.45 * s;
      p.y = position.y + 0.55 * s + (Math.random() - 0.5) * 0.35 * s;
      p.z = position.z + (Math.random() - 0.5) * 0.45 * s;
      p.vx = (Math.random() - 0.5) * 1.4;
      p.vy = 1.6 + Math.random() * 1.8;
      p.vz = (Math.random() - 0.5) * 1.4;
      p.rot = Math.random() * Math.PI * 2;
      p.vRot = (Math.random() - 0.5) * 1.2;
      p.startSize = 2.4 * s;
      p.endSize = 5.6 * s;
      p.seed = Math.random() * 16;
      p.heatBias = 1.25;
    }

    // Layer 2: Pyroclastic fireball cauliflower cluster (kind 0) — dark soot crust cracking open with white-orange fire
    const fireCount = Math.max(4, Math.round((this.isSoftwareGl ? 6 : 11) * Math.min(s, 1.35) * lod));
    for (let i = 0; i < fireCount; i++) {
      const p = this.pyroPool[this.pyroCursor];
      this.pyroCursor = (this.pyroCursor + 1) % MAX_PYRO_PUFFS;
      const theta = Math.random() * Math.PI * 2;
      const elev = Math.random() * 0.85;
      const spd = (2.6 + Math.random() * 5.8) * Math.sqrt(s);
      p.active = true;
      p.age = -Math.random() * 0.055; // Crisp staggered rolling ignition
      p.maxLife = 0.72 + Math.random() * 0.62;
      p.kind = 0;
      p.x = position.x + Math.cos(theta) * (0.35 + Math.random() * 0.95) * s;
      p.y = position.y + (0.35 + elev * 1.35) * s;
      p.z = position.z + Math.sin(theta) * (0.35 + Math.random() * 0.95) * s;
      p.vx = Math.cos(theta) * spd * 0.68;
      p.vy = (2.6 + elev * 6.8) * Math.sqrt(s);
      p.vz = Math.sin(theta) * spd * 0.68;
      p.rot = Math.random() * Math.PI * 2;
      p.vRot = (Math.random() - 0.5) * 0.95;
      p.startSize = (2.2 + Math.random() * 1.3) * s;
      p.endSize = (5.8 + Math.random() * 2.8) * s;
      p.seed = Math.random() * 16;
      p.heatBias = 0.88 + Math.random() * 0.42;
    }

    // Layer 3a: Heavy billowing dark charcoal soot column (kind 1) — rises lazily with warm base glow
    const smokeCount = Math.max(3, Math.round((this.isSoftwareGl ? 5 : 9) * Math.min(s, 1.35) * lod));
    for (let i = 0; i < smokeCount; i++) {
      const p = this.pyroPool[this.pyroCursor];
      this.pyroCursor = (this.pyroCursor + 1) % MAX_PYRO_PUFFS;
      const theta = Math.random() * Math.PI * 2;
      const radial = (0.4 + Math.random() * 1.65) * s;
      p.active = true;
      p.age = -0.08 - Math.random() * 0.24;
      p.maxLife = 1.9 + Math.random() * 1.15;
      p.kind = 1;
      p.x = position.x + Math.cos(theta) * radial;
      p.y = position.y + (0.65 + Math.random() * 1.8) * s;
      p.z = position.z + Math.sin(theta) * radial;
      p.vx = Math.cos(theta) * (1.2 + Math.random() * 2.8) * Math.sqrt(s);
      p.vy = (2.8 + Math.random() * 4.4) * Math.sqrt(s);
      p.vz = Math.sin(theta) * (1.2 + Math.random() * 2.8) * Math.sqrt(s);
      p.rot = Math.random() * Math.PI * 2;
      p.vRot = (Math.random() - 0.5) * 0.52;
      p.startSize = (2.6 + Math.random() * 1.5) * s;
      p.endSize = (7.4 + Math.random() * 3.8) * s;
      p.seed = Math.random() * 16;
      p.heatBias = 0.8 + Math.random() * 0.35;
    }

    // Layer 3b: Low-lying asphalt blast dust skirt (kind 2) — signature AAA radial ground wave
    const dustCount = Math.max(3, Math.round((this.isSoftwareGl ? 4 : 7) * Math.min(s, 1.3) * lod));
    for (let i = 0; i < dustCount; i++) {
      const p = this.pyroPool[this.pyroCursor];
      this.pyroCursor = (this.pyroCursor + 1) % MAX_PYRO_PUFFS;
      const theta = (i / dustCount) * Math.PI * 2 + (Math.random() - 0.5) * 0.45;
      const spd = (6.8 + Math.random() * 5.2) * Math.sqrt(s);
      p.active = true;
      p.age = -Math.random() * 0.04;
      p.maxLife = 0.95 + Math.random() * 0.65;
      p.kind = 2;
      p.x = position.x + Math.cos(theta) * 0.9 * s;
      p.y = groundY + (0.65 + Math.random() * 0.35) * s;
      p.z = position.z + Math.sin(theta) * 0.9 * s;
      p.vx = Math.cos(theta) * spd;
      p.vy = (0.8 + Math.random() * 1.2) * Math.sqrt(s);
      p.vz = Math.sin(theta) * spd;
      p.rot = Math.random() * Math.PI * 2;
      p.vRot = (Math.random() - 0.5) * 0.7;
      p.startSize = (2.1 + Math.random() * 0.8) * s;
      p.endSize = (5.4 + Math.random() * 2.2) * s;
      p.seed = Math.random() * 16;
      p.heatBias = 1.0;
    }

    // Layer 4a: Fast velocity-stretched incandescent sparks (gravity + drag + road bounce)
    const sparkCount = Math.max(8, Math.round((this.isSoftwareGl ? 14 : 34) * Math.min(s, 1.4) * lod));
    for (let i = 0; i < sparkCount; i++) {
      const sp = this.sparkPool[this.sparkCursor];
      this.sparkCursor = (this.sparkCursor + 1) % MAX_SPARKS;
      const theta = Math.random() * Math.PI * 2;
      const phi = 0.18 + Math.random() * Math.PI * 0.52;
      const speed = (14 + Math.random() * 32) * Math.sqrt(s);
      sp.active = true;
      sp.isEmber = false;
      sp.age = 0;
      sp.maxLife = 0.38 + Math.random() * 0.72;
      sp.groundY = groundY;
      sp.x = position.x + (Math.random() - 0.5) * 0.65 * s;
      sp.y = position.y + 0.45 + Math.random() * 0.55 * s;
      sp.z = position.z + (Math.random() - 0.5) * 0.65 * s;
      sp.vx = Math.cos(theta) * Math.sin(phi) * speed;
      sp.vy = Math.abs(Math.cos(phi)) * speed * 0.96 + 3.5;
      sp.vz = Math.sin(theta) * Math.sin(phi) * speed;
      sp.heat = 0.78 + Math.random() * 0.25;
    }

    // Layer 4b: Floating buoyant glowing embers lingering inside the dark smoke plume
    const emberCount = Math.max(4, Math.round((this.isSoftwareGl ? 6 : 16) * Math.min(s, 1.35) * lod));
    for (let i = 0; i < emberCount; i++) {
      const sp = this.sparkPool[this.sparkCursor];
      this.sparkCursor = (this.sparkCursor + 1) % MAX_SPARKS;
      const theta = Math.random() * Math.PI * 2;
      const radial = (0.5 + Math.random() * 2.2) * s;
      sp.active = true;
      sp.isEmber = true;
      sp.age = -Math.random() * 0.25;
      sp.maxLife = 1.65 + Math.random() * 1.45;
      sp.groundY = groundY;
      sp.x = position.x + Math.cos(theta) * radial;
      sp.y = position.y + 0.4 + Math.random() * 1.2 * s;
      sp.z = position.z + Math.sin(theta) * radial;
      sp.vx = Math.cos(theta) * (1.2 + Math.random() * 3.8);
      sp.vy = (2.6 + Math.random() * 5.2) * Math.sqrt(s);
      sp.vz = Math.sin(theta) * (1.2 + Math.random() * 3.8);
      sp.heat = 0.55 + Math.random() * 0.45;
    }

    // Layer 5: Jagged scorched steel shrapnel shards
    const shardCount = Math.max(4, Math.round((this.isSoftwareGl ? 8 : 22) * Math.min(s, 1.4) * lod));
    for (let i = 0; i < shardCount; i++) {
      const sh = this.shrapnelPool[this.shrapnelCursor];
      this.shrapnelCursor = (this.shrapnelCursor + 1) % MAX_SHRAPNEL;
      const theta = Math.random() * Math.PI * 2;
      const up = 0.28 + Math.random() * 0.92;
      const speed = (10 + Math.random() * 24) * Math.sqrt(s);
      sh.active = true;
      sh.age = 0;
      sh.maxLife = 1.05 + Math.random() * 0.85;
      sh.groundY = groundY;
      sh.x = position.x + (Math.random() - 0.5) * 0.8 * s;
      sh.y = position.y + 0.4 + Math.random() * 0.7 * s;
      sh.z = position.z + (Math.random() - 0.5) * 0.8 * s;
      sh.vx = Math.cos(theta) * speed;
      sh.vy = up * speed * 0.9;
      sh.vz = Math.sin(theta) * speed;
      sh.rx = Math.random() * Math.PI * 2;
      sh.ry = Math.random() * Math.PI * 2;
      sh.rz = Math.random() * Math.PI * 2;
      sh.vrx = (Math.random() - 0.5) * 18;
      sh.vry = (Math.random() - 0.5) * 18;
      sh.vrz = (Math.random() - 0.5) * 18;
      sh.scale = (0.6 + Math.random() * 1.1) * Math.min(s, 1.55);
      sh.heat = 0.55 + Math.random() * 0.45;
    }

    if (addCameraTrauma) {
      this.addTrauma(THREE.MathUtils.clamp(0.4 + s * 0.22, 0.3, 0.95));
    }
  }

  public addTrauma(amount: number): void {
    this.trauma = Math.min(1.0, this.trauma + amount);
  }

  public getTrauma(): number {
    return this.trauma;
  }

  public sampleCameraShake(deltaTime: number, outOffset: THREE.Vector3): THREE.Vector3 {
    if (this.trauma <= 0.001) {
      this.trauma = 0;
      return outOffset.set(0, 0, 0);
    }
    this.shakeClock += deltaTime * 22.0;
    const shake = this.trauma * this.trauma;
    outOffset.set(
      noise1D(this.shakeClock + 1.3) * 0.62 * shake,
      noise1D(this.shakeClock + 19.7) * 0.46 * shake,
      noise1D(this.shakeClock + 41.2) * 0.52 * shake,
    );
    this.trauma = Math.max(0, this.trauma - deltaTime * 1.75);
    return outOffset;
  }

  public update(deltaTime: number): void {
    const dt = Math.min(Math.max(deltaTime, 0), 0.05);
    if (dt <= 0) return;

    // -------------------------------------------------------------------------
    // Update Flash Billboards, Shockwave Rings & Single Shared Blast PointLight
    // -------------------------------------------------------------------------
    let bestLightIntensity = 0;
    let bestLightIdx = -1;
    let bestLightT = 0;
    let flashDirty = false;
    let ringDirty = false;

    for (let i = 0; i < FLASH_SLOTS; i++) {
      const slot = this.blastSlots[i];
      if (!slot.active) continue;
      flashDirty = true;
      ringDirty = true;
      slot.age += dt;
      const t = slot.age;
      const s = slot.scale;

      if (t >= slot.duration) {
        slot.active = false;
        this.flashAlphas[i] = 0;
        this.ringProgress[i] = 1.0;
        continue;
      }

      // Single PointLight driven by brightest active blast with realistic turbulent flicker
      const flicker = 0.88 + 0.12 * Math.sin(t * 72.0 + slot.seed);
      const li = 46.0 * s * Math.exp(-t * 9.5) * flicker;
      if (li > bestLightIntensity) {
        bestLightIntensity = li;
        bestLightIdx = i;
        bestLightT = t;
      }

      // Crisp short shutter flash (0.00s - 0.14s)
      if (t < 0.14) {
        const u = t / 0.14;
        this.flashCenters[i * 3] = slot.x;
        this.flashCenters[i * 3 + 1] = slot.y;
        this.flashCenters[i * 3 + 2] = slot.z;
        this.flashSizes[i] = (3.6 + Math.pow(u, 0.45) * 8.4) * s;
        this.flashAlphas[i] = (1.0 - u) * (1.0 - u) * 0.92;
        this.flashRots[i] = slot.seed * 0.1;
      } else {
        this.flashAlphas[i] = 0;
      }

      // Fast dusty pressure wave ring expanding across asphalt (0.00s - 0.44s)
      if (t < 0.44) {
        const u = t / 0.44;
        this.ringCenters[i * 3] = slot.x;
        this.ringCenters[i * 3 + 1] = slot.groundY;
        this.ringCenters[i * 3 + 2] = slot.z;
        this.ringScales[i] = (2.2 + Math.pow(u, 0.56) * 20.5) * s;
        this.ringProgress[i] = u;
        this.ringRots[i] = slot.seed;
      } else {
        this.ringProgress[i] = 1.0;
      }
    }

    if (bestLightIdx >= 0) {
      const slot = this.blastSlots[bestLightIdx];
      this.blastLight.position.set(slot.x, slot.y + 1.1 * slot.scale, slot.z);
      this.blastLight.intensity = bestLightIntensity;
      // Realistic blackbody cooling tint: warm white-yellow -> fiery orange -> ember crimson
      if (bestLightT < 0.06) {
        this.blastLight.color.setHex(0xfff0d4);
      } else if (bestLightT < 0.19) {
        this.blastLight.color.setHex(0xffa442);
      } else {
        this.blastLight.color.setHex(0xd95314);
      }
    } else if (this.blastLight.intensity > 0) {
      this.blastLight.intensity = 0;
    }

    if (flashDirty) {
      (this.flashMesh.geometry.attributes.aCenter as THREE.InstancedBufferAttribute).needsUpdate = true;
      (this.flashMesh.geometry.attributes.aSize as THREE.InstancedBufferAttribute).needsUpdate = true;
      (this.flashMesh.geometry.attributes.aAlpha as THREE.InstancedBufferAttribute).needsUpdate = true;
      (this.flashMesh.geometry.attributes.aRot as THREE.InstancedBufferAttribute).needsUpdate = true;
    }
    if (ringDirty) {
      (this.ringMesh.geometry.attributes.aCenter as THREE.InstancedBufferAttribute).needsUpdate = true;
      (this.ringMesh.geometry.attributes.aScale as THREE.InstancedBufferAttribute).needsUpdate = true;
      (this.ringMesh.geometry.attributes.aProgress as THREE.InstancedBufferAttribute).needsUpdate = true;
      (this.ringMesh.geometry.attributes.aRot as THREE.InstancedBufferAttribute).needsUpdate = true;
    }

    // -------------------------------------------------------------------------
    // Update Unified Pyroclastic Billboards (Fireball + Soot + Ground Dust)
    // -------------------------------------------------------------------------
    let pyroDirty = false;
    for (let i = 0; i < MAX_PYRO_PUFFS; i++) {
      const p = this.pyroPool[i];
      if (!p.active) continue;
      pyroDirty = true;
      p.age += dt;
      if (p.age < 0) {
        this.pyroExtras[i * 4] = 0;
        continue;
      }
      if (p.age >= p.maxLife) {
        p.active = false;
        this.pyroExtras[i * 4] = 0;
        this.pyroCenters[i * 3 + 1] = -9999;
        continue;
      }

      const u = p.age / p.maxLife;
      const b3 = i * 3;
      const b4 = i * 4;

      // Physically distinct drag & buoyancy per layer
      const dragRate = p.kind === 2 ? 2.65 : p.kind === 1 ? 1.55 : 2.15;
      const drag = Math.exp(-dragRate * dt);
      p.vx *= drag;
      p.vz *= drag;
      if (p.kind === 0) {
        p.vy = THREE.MathUtils.lerp(p.vy, 3.8, dt * 1.8);
      } else if (p.kind === 1) {
        p.vy = THREE.MathUtils.lerp(p.vy, 3.4, dt * 1.25);
        // Gentle billowing curl drift in rising soot plume
        p.x += Math.sin(p.age * 2.1 + p.seed) * 1.15 * dt;
        p.z += Math.cos(p.age * 1.9 + p.seed * 1.3) * 1.15 * dt;
      } else if (p.kind === 2) {
        p.vy *= Math.exp(-3.0 * dt);
      }

      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      p.rot += p.vRot * dt;

      const expand = Math.pow(u, p.kind === 1 ? 0.58 : 0.42);
      const curSize = p.startSize + (p.endSize - p.startSize) * expand;
      const fadeIn = Math.min(1.0, u * (p.kind === 3 ? 18.0 : 8.5));
      const fadeOut = Math.pow(1.0 - u, p.kind === 1 ? 1.35 : 1.15);
      const peakAlpha = p.kind === 0 ? 0.94 : p.kind === 1 ? 0.78 : p.kind === 2 ? 0.56 : 0.92;

      this.pyroCenters[b3] = p.x;
      this.pyroCenters[b3 + 1] = p.y;
      this.pyroCenters[b3 + 2] = p.z;

      this.pyroParams[b4] = curSize;
      this.pyroParams[b4 + 1] = p.rot;
      this.pyroParams[b4 + 2] = u;
      this.pyroParams[b4 + 3] = p.kind;

      this.pyroExtras[b4] = fadeIn * fadeOut * peakAlpha;
      this.pyroExtras[b4 + 1] = p.heatBias;
      this.pyroExtras[b4 + 2] = p.seed;
      this.pyroExtras[b4 + 3] = bestLightIdx >= 0 ? Math.min(1.0, bestLightIntensity / 28.0) : 0.0;
    }

    if (pyroDirty) {
      (this.pyroMesh.geometry.attributes.aCenter as THREE.InstancedBufferAttribute).needsUpdate = true;
      (this.pyroMesh.geometry.attributes.aParams as THREE.InstancedBufferAttribute).needsUpdate = true;
      (this.pyroMesh.geometry.attributes.aExtras as THREE.InstancedBufferAttribute).needsUpdate = true;
    }

    // -------------------------------------------------------------------------
    // Update Velocity-Stretched Glowing Sparks & Buoyant Embers
    // -------------------------------------------------------------------------
    let sparkDirty = false;
    for (let i = 0; i < MAX_SPARKS; i++) {
      const sp = this.sparkPool[i];
      if (!sp.active) continue;
      sparkDirty = true;
      sp.age += dt;
      if (sp.age < 0) {
        this.sparkParams[i * 4 + 3] = 0;
        continue;
      }
      if (sp.age >= sp.maxLife) {
        sp.active = false;
        this.sparkParams[i * 4 + 3] = 0;
        this.sparkCenters[i * 3 + 1] = -9999;
        continue;
      }

      const u = sp.age / sp.maxLife;
      const b3 = i * 3;
      const b4 = i * 4;

      if (sp.isEmber) {
        // Turbulent floating embers rising with smoke plume
        const drag = Math.exp(-1.1 * dt);
        sp.vx *= drag;
        sp.vz *= drag;
        sp.vy = THREE.MathUtils.lerp(sp.vy, 3.2, dt * 1.4);
        sp.x += (sp.vx + Math.sin(sp.age * 4.5 + sp.seed) * 1.8) * dt;
        sp.y += sp.vy * dt;
        sp.z += (sp.vz + Math.cos(sp.age * 3.9 + sp.seed * 1.7) * 1.8) * dt;
        const pulse = 0.62 + 0.38 * Math.sin(sp.age * 16.0 + sp.seed);
        this.sparkCenters[b3] = sp.x;
        this.sparkCenters[b3 + 1] = sp.y;
        this.sparkCenters[b3 + 2] = sp.z;
        this.sparkVels[b3] = sp.vx;
        this.sparkVels[b3 + 1] = sp.vy;
        this.sparkVels[b3 + 2] = sp.vz;
        this.sparkParams[b4] = 0.24;
        this.sparkParams[b4 + 1] = 0.14;
        this.sparkParams[b4 + 2] = sp.heat * (1.0 - u * 0.45);
        this.sparkParams[b4 + 3] = Math.min(1.0, u * 7.0) * (1.0 - u) * pulse * 0.88;
      } else {
        // Fast ballistic metallic spark with drag + gravity + asphalt bounce
        const drag = Math.exp(-1.45 * dt);
        sp.vx *= drag;
        sp.vz *= drag;
        sp.vy -= 28.0 * dt;
        sp.x += sp.vx * dt;
        sp.y += sp.vy * dt;
        sp.z += sp.vz * dt;
        if (sp.y < sp.groundY + 0.04) {
          sp.y = sp.groundY + 0.04;
          sp.vy = Math.abs(sp.vy) * 0.44;
          sp.vx *= 0.76;
          sp.vz *= 0.76;
        }
        const spd = Math.hypot(sp.vx, sp.vy, sp.vz);
        const fade = Math.max(0, 1.0 - u);
        this.sparkCenters[b3] = sp.x;
        this.sparkCenters[b3 + 1] = sp.y;
        this.sparkCenters[b3 + 2] = sp.z;
        this.sparkVels[b3] = sp.vx;
        this.sparkVels[b3 + 1] = sp.vy;
        this.sparkVels[b3 + 2] = sp.vz;
        this.sparkParams[b4] = THREE.MathUtils.clamp(spd * 0.068, 0.28, 2.35);
        this.sparkParams[b4 + 1] = 0.11;
        this.sparkParams[b4 + 2] = sp.heat * fade;
        this.sparkParams[b4 + 3] = fade * 0.95;
      }
    }

    if (sparkDirty) {
      (this.sparkMesh.geometry.attributes.aCenter as THREE.InstancedBufferAttribute).needsUpdate = true;
      (this.sparkMesh.geometry.attributes.aVel as THREE.InstancedBufferAttribute).needsUpdate = true;
      (this.sparkMesh.geometry.attributes.aParams as THREE.InstancedBufferAttribute).needsUpdate = true;
    }

    // -------------------------------------------------------------------------
    // Update Jagged Scorched Steel Shrapnel Shards
    // -------------------------------------------------------------------------
    let shrapnelDirty = false;
    for (let i = 0; i < MAX_SHRAPNEL; i++) {
      const sh = this.shrapnelPool[i];
      if (!sh.active) continue;
      shrapnelDirty = true;
      sh.age += dt;
      if (sh.age >= sh.maxLife) {
        sh.active = false;
        _dummy.position.set(0, -9999, 0);
        _dummy.scale.set(0, 0, 0);
        _dummy.updateMatrix();
        this.shrapnelMesh.setMatrixAt(i, _dummy.matrix);
        continue;
      }
      const drag = Math.exp(-0.98 * dt);
      sh.vx *= drag;
      sh.vz *= drag;
      sh.vy -= 27.0 * dt;
      sh.x += sh.vx * dt;
      sh.y += sh.vy * dt;
      sh.z += sh.vz * dt;
      sh.rx += sh.vrx * dt;
      sh.ry += sh.vry * dt;
      sh.rz += sh.vrz * dt;

      if (sh.y < sh.groundY + 0.08) {
        sh.y = sh.groundY + 0.08;
        sh.vy = -sh.vy * 0.34;
        sh.vx *= 0.72;
        sh.vz *= 0.72;
        sh.vrx *= 0.65;
        sh.vry *= 0.65;
        sh.vrz *= 0.65;
      }

      const lifeRatio = 1.0 - sh.age / sh.maxLife;
      const curScale = sh.scale * THREE.MathUtils.clamp(lifeRatio * 2.4, 0.01, 1.0);
      _dummy.position.set(sh.x, sh.y, sh.z);
      _dummy.rotation.set(sh.rx, sh.ry, sh.rz);
      _dummy.scale.setScalar(curScale);
      _dummy.updateMatrix();
      this.shrapnelMesh.setMatrixAt(i, _dummy.matrix);

      // Glowing hot edges cool rapidly into matte burnt soot steel
      const cooling = Math.max(0, sh.heat * (1.0 - sh.age / (sh.maxLife * 0.42)));
      _color.setRGB(
        0.14 + cooling * 1.15,
        0.14 + cooling * 0.32,
        0.16 + cooling * 0.04,
      );
      this.shrapnelMesh.setColorAt(i, _color);
    }
    if (shrapnelDirty) {
      this.shrapnelMesh.instanceMatrix.needsUpdate = true;
      if (this.shrapnelMesh.instanceColor) this.shrapnelMesh.instanceColor.needsUpdate = true;
    }
  }

  public dispose(): void {
    this.pyroAtlasTex.dispose();
    this.flashTex.dispose();
    this.ringTex.dispose();
    for (let i = 0; i < this.sharedGeos.length; i++) {
      this.sharedGeos[i].dispose();
    }
    for (let i = 0; i < this.sharedMats.length; i++) {
      this.sharedMats[i].dispose();
    }
    this.group.parent?.remove(this.group);
  }
}

/**
 * Minimal standalone preview scene with OrbitControls + UnrealBloomPass for isolated testing.
 */
export function createExplosionPreviewScene(container: HTMLElement): {
  trigger: (scale?: number) => void;
  dispose: () => void;
} {
  const width = container.clientWidth || 800;
  const height = container.clientHeight || 600;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x090c12);

  const camera = new THREE.PerspectiveCamera(48, width / height, 0.1, 200);
  camera.position.set(11, 5.2, 14.5);

  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setSize(width, height);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.96;
  container.appendChild(renderer.domElement);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.target.set(0, 2.2, 0);

  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(80, 80),
    new THREE.MeshStandardMaterial({ color: 0x161920, roughness: 0.78, metalness: 0.18 }),
  );
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);
  scene.add(new THREE.HemisphereLight(0x8899ad, 0x090d14, 0.65));

  const composer = new EffectComposer(renderer);
  const renderPass = new RenderPass(scene, camera);
  composer.addPass(renderPass);
  const bloom = new UnrealBloomPass(
    new THREE.Vector2(Math.max(1, Math.floor(width / 2)), Math.max(1, Math.floor(height / 2))),
    ANALOG_SYNTH_BLOOM.strength,
    ANALOG_SYNTH_BLOOM.radius,
    ANALOG_SYNTH_BLOOM.threshold,
  );
  composer.addPass(bloom);
  const outputPass = new OutputPass();
  composer.addPass(outputPass);
  const colorGradingPass = createColorGradingPass();
  composer.addPass(colorGradingPass);

  const syncGrading = () => {
    applyToneMappingAndBloom(
      renderer,
      0.96,
      bloom,
      { threshold: 1.08, strength: 0.52, radius: 0.45, enabled: true },
      true,
    );
  };
  syncGrading();
  const unsubGrading = subscribeColorGrading(syncGrading);

  const system = new CinematicExplosionSystem(scene, false);
  const shakeVec = _v;
  const baseTarget = new THREE.Vector3(0, 2.2, 0);
  let lastTime = performance.now();
  let rafId = 0;
  let disposed = false;

  const animate = () => {
    if (disposed) return;
    rafId = requestAnimationFrame(animate);
    const now = performance.now();
    const dt = Math.min((now - lastTime) / 1000, 0.05);
    lastTime = now;
    system.update(dt);
    system.sampleCameraShake(dt, shakeVec);
    controls.target.copy(baseTarget).add(shakeVec);
    controls.update();
    syncColorGradingPass(colorGradingPass, isColorGradingEnabled(), now * 0.001, width, height);
    composer.render();
  };
  animate();

  const trigger = (scale = 1.4) => {
    system.triggerExplosion(new THREE.Vector3(0, 0.5, 0), scale, true, 16);
  };
  trigger(1.4);

  return {
    trigger,
    dispose: () => {
      disposed = true;
      unsubGrading();
      cancelAnimationFrame(rafId);
      controls.dispose();
      system.dispose();
      floor.geometry.dispose();
      (floor.material as THREE.Material).dispose();
      renderPass.dispose();
      bloom.dispose();
      outputPass.dispose();
      colorGradingPass.dispose();
      composer.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    },
  };
}
