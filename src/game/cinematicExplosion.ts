import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';

/**
 * Self-contained AAA 5-Stage Cinematic 3D Explosion VFX System (Zero-GC Pooled).
 *
 * Lifecycle (2.5s total):
 *  1. Initial Flash & Implosion (0.00s - 0.12s): HDR PointLight (intensity 55+, exponential decay)
 *     + micro-implosion vacuum pinch + 10,000K white-blue expanding plasma core.
 *  2. Volumetric Fireball (0.05s - 0.92s): High-subdivision icosahedron displaced by 3D Simplex fBm
 *     in GLSL vertex shader + blackbody radiation fragment shader (white -> yellow -> orange -> crimson -> soot).
 *  3. Supersonic Shockwave & Heat Distortion (0.05s - 0.52s): Ground-plane shockwave ring + spherical
 *     Fresnel chromatic-aberration refraction shell.
 *  4. Shrapnel & Sparks (0.10s - 2.00s): 320 instanced jagged deformed metallic shards (NO cubes)
 *     with hot-to-cool emissive tint + 560 velocity-stretched spark streaks with gravity, drag & ground bounce.
 *  5. Thick Volumetric Smoke & Polish (0.30s - 2.50s): Multi-layered billowing smoke puffs with
 *     buoyancy, curl turbulence, ember underglow cooling to soot + trauma-based smooth value-noise camera shake.
 */

const EXPLOSION_DURATION = 2.4;
const POOL_SLOTS = 5;
const SHRAPNEL_COUNT = 160;
const SPARK_COUNT = 280;
const SMOKE_COUNT = 110;

const _dummy = new THREE.Object3D();
const _v = new THREE.Vector3();
const _color = new THREE.Color();

// 3D Simplex noise + 3-octave fBm shared by fireball vertex & fragment shaders
const GLSL_SIMPLEX_FBM = /* glsl */ `
vec4 permute(vec4 x) { return mod(((x * 34.0) + 1.0) * x, 289.0); }
vec4 taylorInvSqrt(vec4 r) { return 1.79284291400159 - 0.85373472095314 * r; }

float snoise(vec3 v) {
  const vec2 C = vec2(1.0 / 6.0, 1.0 / 3.0);
  const vec4 D = vec4(0.0, 0.5, 1.0, 2.0);
  vec3 i = floor(v + dot(v, C.yyy));
  vec3 x0 = v - i + dot(i, C.xxx);
  vec3 g = step(x0.yzx, x0.xyz);
  vec3 l = 1.0 - g;
  vec3 i1 = min(g.xyz, l.zxy);
  vec3 i2 = max(g.xyz, l.zxy);
  vec3 x1 = x0 - i1 + C.xxx;
  vec3 x2 = x0 - i2 + C.yyy;
  vec3 x3 = x0 - D.yyy;
  i = mod(i, 289.0);
  vec4 p = permute(permute(permute(
             i.z + vec4(0.0, i1.z, i2.z, 1.0))
           + i.y + vec4(0.0, i1.y, i2.y, 1.0))
           + i.x + vec4(0.0, i1.x, i2.x, 1.0));
  float n_ = 0.142857142857;
  vec3 ns = n_ * D.wyz - D.xzx;
  vec4 j = p - 49.0 * floor(p * ns.z * ns.z);
  vec4 x_ = floor(j * ns.z);
  vec4 y_ = floor(j - 7.0 * x_);
  vec4 x = x_ * ns.x + ns.yyyy;
  vec4 y = y_ * ns.x + ns.yyyy;
  vec4 h = 1.0 - abs(x) - abs(y);
  vec4 b0 = vec4(x.xy, y.xy);
  vec4 b1 = vec4(x.zw, y.zw);
  vec4 s0 = floor(b0) * 2.0 + 1.0;
  vec4 s1 = floor(b1) * 2.0 + 1.0;
  vec4 sh = -step(h, vec4(0.0));
  vec4 a0 = b0.xzyw + s0.xzyw * sh.xxyy;
  vec4 a1 = b1.xzyw + s1.xzyw * sh.zzww;
  vec3 p0 = vec3(a0.xy, h.x);
  vec3 p1 = vec3(a0.zw, h.y);
  vec3 p2 = vec3(a1.xy, h.z);
  vec3 p3 = vec3(a1.zw, h.w);
  vec4 norm = taylorInvSqrt(vec4(dot(p0, p0), dot(p1, p1), dot(p2, p2), dot(p3, p3)));
  p0 *= norm.x; p1 *= norm.y; p2 *= norm.z; p3 *= norm.w;
  vec4 m = max(0.6 - vec4(dot(x0, x0), dot(x1, x1), dot(x2, x2), dot(x3, x3)), 0.0);
  m = m * m;
  return 42.0 * dot(m * m, vec4(dot(p0, x0), dot(p1, x1), dot(p2, x2), dot(p3, x3)));
}

float fbm(vec3 p) {
  float val = 0.0;
  float amp = 0.54;
  float freq = 1.0;
  for (int i = 0; i < 3; i++) {
    val += amp * (snoise(p * freq) * 0.5 + 0.5);
    freq *= 2.08;
    amp *= 0.46;
  }
  return val;
}

float fbm2(vec3 p) {
  return 0.62 * (snoise(p) * 0.5 + 0.5) + 0.38 * (snoise(p * 2.1) * 0.5 + 0.5);
}
`;

// Smooth deterministic 1D value noise for trauma-based camera shake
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

function createVolumetricSmokeTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const cx = size / 2;
  const cy = size / 2;

  ctx.clearRect(0, 0, size, size);

  // Layered soft radial puffs forming an organic billowing cloud sprite
  const puffs: Array<[number, number, number, number]> = [
    [0, 0, 108, 0.55],
    [-34, -22, 68, 0.38],
    [38, -18, 66, 0.36],
    [-22, 32, 72, 0.34],
    [30, 26, 62, 0.32],
    [0, -40, 56, 0.28],
    [-46, 10, 50, 0.25],
    [48, 8, 48, 0.24],
  ];
  for (const [ox, oy, rad, alpha] of puffs) {
    const grad = ctx.createRadialGradient(cx + ox, cy + oy, rad * 0.08, cx + ox, cy + oy, rad);
    grad.addColorStop(0.0, `rgba(255, 255, 255, ${alpha})`);
    grad.addColorStop(0.45, `rgba(232, 232, 238, ${alpha * 0.58})`);
    grad.addColorStop(0.8, `rgba(180, 180, 188, ${alpha * 0.16})`);
    grad.addColorStop(1.0, 'rgba(140, 140, 148, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(cx + ox, cy + oy, rad, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Generates irregular razor-sharp deformed metallic shrapnel shard geometry (strictly NO cubes).
 */
function createJaggedShardGeometry(): THREE.BufferGeometry {
  const geo = new THREE.OctahedronGeometry(0.18, 1);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const n1 = Math.sin(x * 23.1 + y * 17.7 + z * 13.3);
    const n2 = Math.cos(x * 11.4 - z * 29.5);
    const stretchX = 1.45 + Math.abs(n1) * 0.85;
    const flattenY = 0.28 + Math.abs(n2) * 0.26;
    const skewZ = 0.68 + Math.abs(n1 * n2) * 0.9;
    pos.setXYZ(i, x * stretchX, y * flattenY, z * skewZ);
  }
  geo.computeVertexNormals();
  return geo;
}

interface ExplosionSlot {
  active: boolean;
  age: number;
  duration: number;
  scale: number;
  seed: number;
  pos: THREE.Vector3;
  light: THREE.PointLight;
  coreMesh: THREE.Mesh;
  coreMat: THREE.MeshBasicMaterial;
  implosionMesh: THREE.Mesh;
  implosionMat: THREE.MeshBasicMaterial;
  fireballMesh: THREE.Mesh;
  fireballMat: THREE.ShaderMaterial;
  groundRingMesh: THREE.Mesh;
  groundRingMat: THREE.ShaderMaterial;
  refractShellMesh: THREE.Mesh;
  refractShellMat: THREE.ShaderMaterial;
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

interface SparkParticle {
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
  heat: number;
}

interface SmokeParticle {
  active: boolean;
  age: number;
  maxLife: number;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  seed: number;
  scale: number;
}

export class CinematicExplosionSystem {
  public readonly group = new THREE.Group();
  private readonly isSoftwareGl: boolean;
  private readonly slots: ExplosionSlot[] = [];
  private slotCursor = 0;

  // Stage 4: Instanced jagged metallic shrapnel (320 shards)
  private readonly shrapnelMesh: THREE.InstancedMesh;
  private readonly shrapnelPool: ShrapnelParticle[] = [];
  private shrapnelCursor = 0;

  // Stage 4: Velocity-stretched spark streaks with gravity + drag + ground bounce (560 sparks)
  private readonly sparkLines: THREE.LineSegments;
  private readonly sparkPositions: Float32Array;
  private readonly sparkColors: Float32Array;
  private readonly sparkPool: SparkParticle[] = [];
  private sparkCursor = 0;

  // Stage 5: Thick volumetric billowing smoke plumes (240 puffs)
  private readonly smokePoints: THREE.Points;
  private readonly smokePositions: Float32Array;
  private readonly smokeColors: Float32Array;
  private readonly smokeSizes: Float32Array;
  private readonly smokeAlphas: Float32Array;
  private readonly smokePool: SmokeParticle[] = [];
  private readonly smokeTex: THREE.CanvasTexture;
  private smokeCursor = 0;

  // Shared geometries disposed cleanly on dispose()
  private readonly sharedGeos: THREE.BufferGeometry[] = [];
  private readonly sharedMats: THREE.Material[] = [];

  // Stage 5: Procedural trauma-based Perlin-style camera shake
  private trauma = 0;
  private shakeClock = 0;

  constructor(scene: THREE.Scene, isSoftwareGl = false) {
    this.isSoftwareGl = isSoftwareGl;
    this.group.name = 'cinematic_explosion_vfx';
    scene.add(this.group);

    // Shared geometries across all pooled explosion slots (balanced for silky 60fps)
    const coreGeo = new THREE.SphereGeometry(1, isSoftwareGl ? 12 : 18, isSoftwareGl ? 10 : 14);
    const implosionGeo = new THREE.SphereGeometry(1, isSoftwareGl ? 10 : 16, isSoftwareGl ? 8 : 12);
    const fireballGeo = new THREE.IcosahedronGeometry(1, isSoftwareGl ? 2 : 3);
    const groundRingGeo = new THREE.RingGeometry(0.68, 1.0, 40, 1);
    groundRingGeo.rotateX(-Math.PI / 2);
    const refractGeo = new THREE.SphereGeometry(1, isSoftwareGl ? 14 : 22, isSoftwareGl ? 12 : 16);
    this.sharedGeos.push(coreGeo, implosionGeo, fireballGeo, groundRingGeo, refractGeo);

    for (let i = 0; i < POOL_SLOTS; i++) {
      // Shadowless HDR blast flash avoids catastrophic 6-face cube shadow-map re-renders every frame
      const light = new THREE.PointLight(0xdff2ff, 0, 56, 1.75);
      light.castShadow = false;
      this.group.add(light);

      const coreMat = new THREE.MeshBasicMaterial({
        color: 0xeef7ff,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        toneMapped: false,
      });
      const coreMesh = new THREE.Mesh(coreGeo, coreMat);
      coreMesh.visible = false;
      coreMesh.frustumCulled = false;
      this.group.add(coreMesh);

      const implosionMat = new THREE.MeshBasicMaterial({
        color: 0x7dd3fc,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.BackSide,
      });
      const implosionMesh = new THREE.Mesh(implosionGeo, implosionMat);
      implosionMesh.visible = false;
      implosionMesh.frustumCulled = false;
      this.group.add(implosionMesh);

      // Stage 2: Custom GLSL Volumetric Fireball (3D Simplex fBm displacement + blackbody radiation)
      const fireballMat = new THREE.ShaderMaterial({
        uniforms: {
          uTime: { value: 0 },
          uProgress: { value: 0 },
          uSeed: { value: i * 17.3 },
          uOpacity: { value: 0 },
        },
        vertexShader: /* glsl */ `
          ${GLSL_SIMPLEX_FBM}
          uniform float uTime;
          uniform float uProgress;
          uniform float uSeed;
          varying float vHeat;
          varying vec3 vNormalW;
          varying vec3 vViewDir;

          void main() {
            vec3 nPos = position * (1.55 + uProgress * 0.9) + vec3(uSeed, uTime * 1.45, -uTime * 0.85);
            float n = fbm(nPos);
            float detail = fbm2(nPos * 2.15 - vec3(0.0, uTime * 2.2, 0.0));
            float disp = (n * 0.72 + detail * 0.38);
            // Slightly elongated mushroom-upward buoyancy displacement
            vec3 displaced = position * (0.72 + disp * (0.68 + uProgress * 0.42));
            displaced.y += uProgress * 0.55 * smoothstep(-0.3, 1.0, position.y);
            vHeat = clamp(disp * 1.15 - uProgress * 0.48 + (position.y * 0.12), 0.0, 1.0);

            vec4 worldPos = modelMatrix * vec4(displaced, 1.0);
            vNormalW = normalize(mat3(modelMatrix) * normal);
            vViewDir = normalize(cameraPosition - worldPos.xyz);
            gl_Position = projectionMatrix * viewMatrix * worldPos;
          }
        `,
        fragmentShader: /* glsl */ `
          uniform float uProgress;
          uniform float uOpacity;
          varying float vHeat;
          varying vec3 vNormalW;
          varying vec3 vViewDir;

          void main() {
            float fresnel = pow(1.0 - max(dot(normalize(vNormalW), normalize(vViewDir)), 0.0), 2.1);
            float temp = clamp(vHeat * 1.25 - uProgress * 0.55 - fresnel * 0.35, 0.0, 1.0);

            // Blackbody radiation gradient: dark soot -> crimson -> deep orange -> bright yellow -> HDR white
            vec3 soot = vec3(0.05, 0.04, 0.04);
            vec3 crimson = vec3(0.95, 0.10, 0.03);
            vec3 orange = vec3(1.45, 0.42, 0.05);
            vec3 yellow = vec3(2.15, 1.35, 0.25);
            vec3 whiteHot = vec3(3.10, 2.85, 2.40);

            vec3 col = mix(soot, crimson, smoothstep(0.05, 0.28, temp));
            col = mix(col, orange, smoothstep(0.24, 0.52, temp));
            col = mix(col, yellow, smoothstep(0.48, 0.76, temp));
            col = mix(col, whiteHot, smoothstep(0.74, 0.96, temp));

            // Progressive billowing alpha cutout as outer skin cools into soot
            float edgeFade = smoothstep(0.02, 0.24, vHeat - uProgress * 0.42);
            float alpha = uOpacity * edgeFade * (1.0 - fresnel * 0.45);
            if (alpha < 0.01) discard;
            gl_FragColor = vec4(col, clamp(alpha, 0.0, 1.0));
          }
        `,
        transparent: true,
        depthWrite: false,
        blending: THREE.NormalBlending,
      });
      const fireballMesh = new THREE.Mesh(fireballGeo, fireballMat);
      fireballMesh.visible = false;
      fireballMesh.frustumCulled = false;
      this.group.add(fireballMesh);

      // Stage 3a: Supersonic Ground-Plane Shockwave Ring
      const groundRingMat = new THREE.ShaderMaterial({
        uniforms: {
          uOpacity: { value: 0 },
          uProgress: { value: 0 },
        },
        vertexShader: /* glsl */ `
          varying vec2 vLocal;
          void main() {
            vLocal = position.xz;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `,
        fragmentShader: /* glsl */ `
          uniform float uOpacity;
          uniform float uProgress;
          varying vec2 vLocal;
          void main() {
            float r = length(vLocal);
            float ring = smoothstep(0.68, 0.88, r) * (1.0 - smoothstep(0.92, 1.0, r));
            float heatRim = smoothstep(0.78, 0.93, r);
            vec3 col = mix(vec3(1.15, 0.62, 0.25), vec3(1.65, 1.95, 2.35), heatRim * (1.0 - uProgress * 0.5));
            float alpha = ring * uOpacity;
            if (alpha < 0.01) discard;
            gl_FragColor = vec4(col, alpha);
          }
        `,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
      });
      const groundRingMesh = new THREE.Mesh(groundRingGeo, groundRingMat);
      groundRingMesh.visible = false;
      groundRingMesh.frustumCulled = false;
      this.group.add(groundRingMesh);

      // Stage 3b: Spherical Fresnel Heat-Distortion / Chromatic Aberration Rim Shell
      const refractShellMat = new THREE.ShaderMaterial({
        uniforms: {
          uOpacity: { value: 0 },
          uProgress: { value: 0 },
        },
        vertexShader: /* glsl */ `
          varying vec3 vNormalW;
          varying vec3 vViewDir;
          void main() {
            vec4 wp = modelMatrix * vec4(position, 1.0);
            vNormalW = normalize(mat3(modelMatrix) * normal);
            vViewDir = normalize(cameraPosition - wp.xyz);
            gl_Position = projectionMatrix * viewMatrix * wp;
          }
        `,
        fragmentShader: /* glsl */ `
          uniform float uOpacity;
          uniform float uProgress;
          varying vec3 vNormalW;
          varying vec3 vViewDir;
          void main() {
            float ndv = max(dot(normalize(vNormalW), normalize(vViewDir)), 0.0);
            // Chromatic Fresnel dispersion bands simulating air shockwave compression rim
            float fR = pow(1.0 - clamp(ndv + 0.055, 0.0, 1.0), 4.6);
            float fG = pow(1.0 - clamp(ndv, 0.0, 1.0), 4.8);
            float fB = pow(1.0 - clamp(ndv - 0.055, 0.0, 1.0), 5.0);
            vec3 col = vec3(fR * 1.45, fG * 1.12, fB * 1.38) * (1.15 - uProgress * 0.45);
            float alpha = max(fR, max(fG, fB)) * uOpacity;
            if (alpha < 0.01) discard;
            gl_FragColor = vec4(col, alpha);
          }
        `,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      });
      const refractShellMesh = new THREE.Mesh(refractGeo, refractShellMat);
      refractShellMesh.visible = false;
      refractShellMesh.frustumCulled = false;
      this.group.add(refractShellMesh);

      this.sharedMats.push(coreMat, implosionMat, fireballMat, groundRingMat, refractShellMat);

      this.slots.push({
        active: false,
        age: 0,
        duration: EXPLOSION_DURATION,
        scale: 1,
        seed: i * 17.3,
        pos: new THREE.Vector3(),
        light,
        coreMesh,
        coreMat,
        implosionMesh,
        implosionMat,
        fireballMesh,
        fireballMat,
        groundRingMesh,
        groundRingMat,
        refractShellMesh,
        refractShellMat,
      });
    }

    // Stage 4a: 320 Instanced Jagged Deformed Metallic Shrapnel Shards (zero cubes!)
    const shardGeo = createJaggedShardGeometry();
    const shardMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      metalness: 0.88,
      roughness: 0.34,
      emissive: 0x330d00,
      emissiveIntensity: 0.45,
    });
    this.shrapnelMesh = new THREE.InstancedMesh(shardGeo, shardMat, SHRAPNEL_COUNT);
    this.shrapnelMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.shrapnelMesh.frustumCulled = false;
    this.shrapnelMesh.castShadow = false;
    this.sharedGeos.push(shardGeo);
    this.sharedMats.push(shardMat);

    _dummy.position.set(0, -9999, 0);
    _dummy.scale.set(0, 0, 0);
    _dummy.updateMatrix();
    for (let i = 0; i < SHRAPNEL_COUNT; i++) {
      this.shrapnelMesh.setMatrixAt(i, _dummy.matrix);
      this.shrapnelMesh.setColorAt(i, _color.setHex(0x475569));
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

    // Stage 4b: 560 Velocity-Stretched Spark Streak Lines
    this.sparkPositions = new Float32Array(SPARK_COUNT * 2 * 3);
    this.sparkColors = new Float32Array(SPARK_COUNT * 2 * 3);
    for (let i = 0; i < SPARK_COUNT; i++) {
      this.sparkPositions[i * 6 + 1] = -9999;
      this.sparkPositions[i * 6 + 4] = -9999;
      this.sparkPool.push({
        active: false,
        age: 0,
        maxLife: 1,
        groundY: 0,
        x: 0,
        y: -9999,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        heat: 0,
      });
    }
    const sparkGeo = new THREE.BufferGeometry();
    sparkGeo.setAttribute('position', new THREE.BufferAttribute(this.sparkPositions, 3));
    sparkGeo.setAttribute('color', new THREE.BufferAttribute(this.sparkColors, 3));
    const sparkMat = new THREE.LineBasicMaterial({
      vertexColors: true,
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.sparkLines = new THREE.LineSegments(sparkGeo, sparkMat);
    this.sparkLines.frustumCulled = false;
    this.sharedGeos.push(sparkGeo);
    this.sharedMats.push(sparkMat);
    this.group.add(this.sparkLines);

    // Stage 5: 240 Thick Volumetric Billowing Smoke Puffs
    this.smokeTex = createVolumetricSmokeTexture();
    this.smokePositions = new Float32Array(SMOKE_COUNT * 3);
    this.smokeColors = new Float32Array(SMOKE_COUNT * 3);
    this.smokeSizes = new Float32Array(SMOKE_COUNT);
    this.smokeAlphas = new Float32Array(SMOKE_COUNT);
    for (let i = 0; i < SMOKE_COUNT; i++) {
      this.smokePositions[i * 3 + 1] = -9999;
      this.smokePool.push({
        active: false,
        age: 0,
        maxLife: 2.2,
        x: 0,
        y: -9999,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        seed: i * 3.17,
        scale: 1,
      });
    }
    const smokeGeo = new THREE.BufferGeometry();
    smokeGeo.setAttribute('position', new THREE.BufferAttribute(this.smokePositions, 3));
    smokeGeo.setAttribute('color', new THREE.BufferAttribute(this.smokeColors, 3));
    smokeGeo.setAttribute('aSize', new THREE.BufferAttribute(this.smokeSizes, 1));
    smokeGeo.setAttribute('aAlpha', new THREE.BufferAttribute(this.smokeAlphas, 1));
    const smokeMat = new THREE.ShaderMaterial({
      uniforms: {
        uMap: { value: this.smokeTex },
      },
      vertexShader: /* glsl */ `
        attribute float aSize;
        attribute float aAlpha;
        attribute vec3 color;
        varying vec3 vColor;
        varying float vAlpha;
        void main() {
          vColor = color;
          vAlpha = aAlpha;
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          gl_PointSize = clamp(aSize * (320.0 / max(-mv.z, 1.0)), 0.0, 165.0);
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform sampler2D uMap;
        varying vec3 vColor;
        varying float vAlpha;
        void main() {
          vec4 tex = texture2D(uMap, gl_PointCoord);
          float a = tex.a * vAlpha;
          if (a < 0.01) discard;
          gl_FragColor = vec4(vColor * tex.rgb, a);
        }
      `,
      transparent: true,
      depthWrite: false,
      blending: THREE.NormalBlending,
    });
    this.smokePoints = new THREE.Points(smokeGeo, smokeMat);
    this.smokePoints.frustumCulled = false;
    this.smokePoints.renderOrder = 4;
    this.sharedGeos.push(smokeGeo);
    this.sharedMats.push(smokeMat);
    this.group.add(this.smokePoints);
  }

  /**
   * Pre-compiles every hidden explosion shader (fireball fBm GLSL, shockwave ring,
   * Fresnel refraction shell, plasma core, implosion, shrapnel, sparks & smoke)
   * behind the loading screen so the first explosion triggers at a locked 60 FPS.
   */
  public async prewarm(
    renderer: THREE.WebGLRenderer,
    scene: THREE.Scene,
    camera: THREE.Camera,
  ): Promise<void> {
    const slot = this.slots[0];
    if (!slot) return;

    const prevVis = [
      slot.coreMesh.visible,
      slot.implosionMesh.visible,
      slot.fireballMesh.visible,
      slot.groundRingMesh.visible,
      slot.refractShellMesh.visible,
    ];
    const prevScales = [
      slot.coreMesh.scale.clone(),
      slot.implosionMesh.scale.clone(),
      slot.fireballMesh.scale.clone(),
      slot.groundRingMesh.scale.clone(),
      slot.refractShellMesh.scale.clone(),
    ];
    const prevOpacities = [
      slot.coreMat.opacity,
      slot.implosionMat.opacity,
      slot.fireballMat.uniforms.uOpacity.value as number,
    ];

    slot.coreMesh.visible = true;
    slot.implosionMesh.visible = true;
    slot.fireballMesh.visible = true;
    slot.groundRingMesh.visible = true;
    slot.refractShellMesh.visible = true;
    slot.coreMesh.scale.setScalar(0.0001);
    slot.implosionMesh.scale.setScalar(0.0001);
    slot.fireballMesh.scale.setScalar(0.0001);
    slot.groundRingMesh.scale.setScalar(0.0001);
    slot.refractShellMesh.scale.setScalar(0.0001);
    slot.coreMat.opacity = 0;
    slot.implosionMat.opacity = 0;
    slot.fireballMat.uniforms.uOpacity.value = 0;

    try {
      const anyRenderer = renderer as THREE.WebGLRenderer & {
        compileAsync?: (s: THREE.Scene, c: THREE.Camera) => Promise<unknown>;
      };
      if (!this.isSoftwareGl && typeof anyRenderer.compileAsync === 'function') {
        await Promise.race([
          anyRenderer.compileAsync(scene, camera),
          new Promise<void>((resolve) => window.setTimeout(resolve, 4000)),
        ]);
      } else if (!this.isSoftwareGl) {
        renderer.compile(scene, camera);
      }
    } catch {
      // ignore transient shader warmup issues
    } finally {
      slot.coreMesh.visible = prevVis[0];
      slot.implosionMesh.visible = prevVis[1];
      slot.fireballMesh.visible = prevVis[2];
      slot.groundRingMesh.visible = prevVis[3];
      slot.refractShellMesh.visible = prevVis[4];
      slot.coreMesh.scale.copy(prevScales[0]);
      slot.implosionMesh.scale.copy(prevScales[1]);
      slot.fireballMesh.scale.copy(prevScales[2]);
      slot.groundRingMesh.scale.copy(prevScales[3]);
      slot.refractShellMesh.scale.copy(prevScales[4]);
      slot.coreMat.opacity = prevOpacities[0];
      slot.implosionMat.opacity = prevOpacities[1];
      slot.fireballMat.uniforms.uOpacity.value = prevOpacities[2];
    }
  }

  public triggerExplosion(position: THREE.Vector3, scale = 1.0, addCameraTrauma = true): void {
    const slot = this.slots[this.slotCursor];
    this.slotCursor = (this.slotCursor + 1) % POOL_SLOTS;

    const s = THREE.MathUtils.clamp(scale, 0.45, 3.2);
    slot.active = true;
    slot.age = 0;
    slot.duration = EXPLOSION_DURATION;
    slot.scale = s;
    slot.seed = Math.random() * 100.0;
    slot.pos.copy(position);

    const groundY = Math.max(position.y - 0.55 * s, position.y - 1.2);

    // Stage 1: HDR flash light + micro-implosion + 10,000K white-blue core
    slot.light.position.set(position.x, position.y + 1.4 * s, position.z);
    slot.light.color.setHex(0xe0f2ff);
    slot.light.intensity = 65.0 * s;

    slot.coreMesh.position.set(position.x, position.y + 0.5 * s, position.z);
    slot.coreMesh.visible = true;
    slot.coreMat.opacity = 1.0;

    slot.implosionMesh.position.set(position.x, position.y + 0.5 * s, position.z);
    slot.implosionMesh.visible = true;
    slot.implosionMat.opacity = 0.85;

    // Stage 2: Volumetric fireball
    slot.fireballMesh.position.set(position.x, position.y + 0.55 * s, position.z);
    slot.fireballMat.uniforms.uSeed.value = slot.seed;
    slot.fireballMat.uniforms.uProgress.value = 0;
    slot.fireballMat.uniforms.uOpacity.value = 0;
    slot.fireballMesh.visible = false;

    // Stage 3: Supersonic ground ring & spherical heat distortion shell
    slot.groundRingMesh.position.set(position.x, groundY + 0.14, position.z);
    slot.groundRingMesh.scale.setScalar(0.5 * s);
    slot.groundRingMesh.visible = false;

    slot.refractShellMesh.position.set(position.x, position.y + 0.55 * s, position.z);
    slot.refractShellMesh.scale.setScalar(0.5 * s);
    slot.refractShellMesh.visible = false;

    // Stage 4a: Emit 56 jagged razor-sharp metallic shrapnel shards per detonation
    const shardsToEmit = Math.round(52 * Math.min(s, 1.5));
    for (let i = 0; i < shardsToEmit; i++) {
      const sh = this.shrapnelPool[this.shrapnelCursor];
      this.shrapnelCursor = (this.shrapnelCursor + 1) % SHRAPNEL_COUNT;
      const theta = Math.random() * Math.PI * 2;
      const up = 0.25 + Math.random() * 0.95;
      const speed = (12 + Math.random() * 28) * Math.sqrt(s);
      sh.active = true;
      sh.age = 0;
      sh.maxLife = 1.15 + Math.random() * 0.9;
      sh.groundY = groundY;
      sh.x = position.x + (Math.random() - 0.5) * 0.8 * s;
      sh.y = position.y + 0.35 + Math.random() * 0.8 * s;
      sh.z = position.z + (Math.random() - 0.5) * 0.8 * s;
      sh.vx = Math.cos(theta) * speed;
      sh.vy = up * speed * 0.92;
      sh.vz = Math.sin(theta) * speed;
      sh.rx = Math.random() * Math.PI * 2;
      sh.ry = Math.random() * Math.PI * 2;
      sh.rz = Math.random() * Math.PI * 2;
      sh.vrx = (Math.random() - 0.5) * 18;
      sh.vry = (Math.random() - 0.5) * 18;
      sh.vrz = (Math.random() - 0.5) * 18;
      sh.scale = (0.65 + Math.random() * 1.15) * Math.min(s, 1.65);
      sh.heat = 0.65 + Math.random() * 0.35;
    }

    // Stage 4b: Emit 95 velocity-stretched sparks with gravity, drag & ground bounce
    const sparksToEmit = Math.round(92 * Math.min(s, 1.55));
    for (let i = 0; i < sparksToEmit; i++) {
      const sp = this.sparkPool[this.sparkCursor];
      this.sparkCursor = (this.sparkCursor + 1) % SPARK_COUNT;
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.random() * Math.PI * 0.62;
      const speed = (18 + Math.random() * 38) * Math.sqrt(s);
      sp.active = true;
      sp.age = 0;
      sp.maxLife = 0.55 + Math.random() * 1.25;
      sp.groundY = groundY;
      sp.x = position.x + (Math.random() - 0.5) * 0.6 * s;
      sp.y = position.y + 0.4 + Math.random() * 0.6 * s;
      sp.z = position.z + (Math.random() - 0.5) * 0.6 * s;
      sp.vx = Math.cos(theta) * Math.sin(phi) * speed;
      sp.vy = Math.abs(Math.cos(phi)) * speed * 1.05 + 4;
      sp.vz = Math.sin(theta) * Math.sin(phi) * speed;
      sp.heat = 0.75 + Math.random() * 0.25;
    }

    // Stage 5: Emit 38 thick billowing volumetric smoke puffs
    const puffsToEmit = Math.round(36 * Math.min(s, 1.55));
    for (let i = 0; i < puffsToEmit; i++) {
      const sm = this.smokePool[this.smokeCursor];
      this.smokeCursor = (this.smokeCursor + 1) % SMOKE_COUNT;
      const theta = Math.random() * Math.PI * 2;
      const radial = (0.8 + Math.random() * 4.5) * s;
      sm.active = true;
      sm.age = -Math.random() * 0.22; // Staggered billow onset
      sm.maxLife = 1.65 + Math.random() * 0.85;
      sm.x = position.x + Math.cos(theta) * radial * 0.45;
      sm.y = position.y + 0.35 + Math.random() * 1.2 * s;
      sm.z = position.z + Math.sin(theta) * radial * 0.45;
      sm.vx = Math.cos(theta) * radial * 1.1;
      sm.vy = (2.8 + Math.random() * 5.2) * Math.sqrt(s);
      sm.vz = Math.sin(theta) * radial * 1.1;
      sm.seed = Math.random() * 50;
      sm.scale = (2.6 + Math.random() * 3.4) * s;
    }

    if (addCameraTrauma) {
      this.addTrauma(THREE.MathUtils.clamp(0.42 + s * 0.24, 0.35, 1.0));
    }
  }

  public addTrauma(amount: number): void {
    this.trauma = Math.min(1.0, this.trauma + amount);
  }

  public getTrauma(): number {
    return this.trauma;
  }

  /**
   * Procedural trauma-based smooth value-noise camera shake (zero GC).
   */
  public sampleCameraShake(deltaTime: number, outOffset: THREE.Vector3): THREE.Vector3 {
    if (this.trauma <= 0.001) {
      this.trauma = 0;
      return outOffset.set(0, 0, 0);
    }
    this.shakeClock += deltaTime * 22.0;
    const shake = this.trauma * this.trauma;
    outOffset.set(
      noise1D(this.shakeClock + 1.3) * 0.65 * shake,
      noise1D(this.shakeClock + 19.7) * 0.48 * shake,
      noise1D(this.shakeClock + 41.2) * 0.55 * shake,
    );
    this.trauma = Math.max(0, this.trauma - deltaTime * 1.65);
    return outOffset;
  }

  public update(deltaTime: number): void {
    const dt = Math.min(Math.max(deltaTime, 0), 0.05);
    if (dt <= 0) return;

    // Update 5-stage pooled explosion shells & HDR lights
    for (let i = 0; i < POOL_SLOTS; i++) {
      const slot = this.slots[i];
      if (!slot.active) continue;
      slot.age += dt;
      const t = slot.age;
      const s = slot.scale;

      if (t >= slot.duration) {
        slot.active = false;
        slot.light.intensity = 0;
        slot.coreMesh.visible = false;
        slot.implosionMesh.visible = false;
        slot.fireballMesh.visible = false;
        slot.groundRingMesh.visible = false;
        slot.refractShellMesh.visible = false;
        continue;
      }

      // STAGE 1: Initial HDR Flash & Micro-Implosion (0.00s - 0.16s; kill light quickly after flash)
      if (t < 0.55) {
        const lightDecay = Math.exp(-t * 14.0);
        slot.light.intensity = 58.0 * s * lightDecay;
        if (t > 0.06) {
          slot.light.color.setHex(0xffb35c);
        }
      } else {
        slot.light.intensity = 0;
      }

      if (t < 0.055) {
        const u = t / 0.055;
        slot.implosionMesh.visible = true;
        slot.implosionMesh.scale.setScalar((2.4 - u * 2.05) * s);
        slot.implosionMat.opacity = 0.8 * (1 - u * 0.35);
      } else {
        slot.implosionMesh.visible = false;
      }

      if (t < 0.16) {
        const u = t / 0.16;
        slot.coreMesh.visible = true;
        slot.coreMesh.scale.setScalar((0.35 + Math.pow(u, 0.55) * 3.1) * s);
        slot.coreMat.opacity = (1 - u * u) * 0.96;
      } else {
        slot.coreMesh.visible = false;
      }

      // STAGE 2: Volumetric GLSL Fireball (0.04s - 0.98s)
      if (t >= 0.04 && t <= 1.0) {
        const u = (t - 0.04) / 0.96;
        slot.fireballMesh.visible = true;
        const grow = 0.65 + Math.pow(u, 0.42) * 3.45;
        slot.fireballMesh.scale.setScalar(grow * s);
        slot.fireballMesh.position.y = slot.pos.y + (0.45 + u * 2.1) * s;
        slot.fireballMat.uniforms.uTime.value = t;
        slot.fireballMat.uniforms.uProgress.value = u;
        slot.fireballMat.uniforms.uOpacity.value = Math.sin(Math.min(1, u * 5.0) * Math.PI * 0.5) * (1 - Math.pow(u, 1.8));
      } else {
        slot.fireballMesh.visible = false;
      }

      // STAGE 3: Supersonic Ground Shockwave Ring & Fresnel Refraction Shell (0.04s - 0.56s)
      if (t >= 0.04 && t <= 0.56) {
        const u = (t - 0.04) / 0.52;
        const expand = (0.8 + Math.pow(u, 0.55) * 14.5) * s;
        slot.groundRingMesh.visible = true;
        slot.groundRingMesh.scale.setScalar(expand);
        slot.groundRingMat.uniforms.uProgress.value = u;
        slot.groundRingMat.uniforms.uOpacity.value = (1 - u) * (1 - u) * 0.72;

        slot.refractShellMesh.visible = true;
        slot.refractShellMesh.scale.setScalar((0.75 + Math.pow(u, 0.58) * 10.2) * s);
        slot.refractShellMat.uniforms.uProgress.value = u;
        slot.refractShellMat.uniforms.uOpacity.value = (1 - u) * 0.62;
      } else {
        slot.groundRingMesh.visible = false;
        slot.refractShellMesh.visible = false;
      }
    }

    // STAGE 4a: Update Instanced Jagged Metallic Shrapnel Shards
    let shrapnelDirty = false;
    for (let i = 0; i < SHRAPNEL_COUNT; i++) {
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
      const drag = Math.exp(-0.95 * dt);
      sh.vx *= drag;
      sh.vz *= drag;
      sh.vy -= 26.0 * dt;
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

      const lifeRatio = 1 - sh.age / sh.maxLife;
      const curScale = sh.scale * THREE.MathUtils.clamp(lifeRatio * 2.2, 0.01, 1.0);
      _dummy.position.set(sh.x, sh.y, sh.z);
      _dummy.rotation.set(sh.rx, sh.ry, sh.rz);
      _dummy.scale.setScalar(curScale);
      _dummy.updateMatrix();
      this.shrapnelMesh.setMatrixAt(i, _dummy.matrix);

      // Hot glowing orange-amber cooling into dark metallic steel
      const cooling = Math.max(0, sh.heat * (1 - sh.age / (sh.maxLife * 0.65)));
      _color.setRGB(
        0.24 + cooling * 1.4,
        0.24 + cooling * 0.48,
        0.27 + cooling * 0.06,
      );
      this.shrapnelMesh.setColorAt(i, _color);
    }
    if (shrapnelDirty) {
      this.shrapnelMesh.instanceMatrix.needsUpdate = true;
      if (this.shrapnelMesh.instanceColor) this.shrapnelMesh.instanceColor.needsUpdate = true;
    }

    // STAGE 4b: Update 560 Velocity-Stretched Sparks (gravity + drag + ground bounce)
    let sparkDirty = false;
    for (let i = 0; i < SPARK_COUNT; i++) {
      const sp = this.sparkPool[i];
      if (!sp.active) continue;
      sparkDirty = true;
      sp.age += dt;
      if (sp.age >= sp.maxLife) {
        sp.active = false;
        this.sparkPositions[i * 6 + 1] = -9999;
        this.sparkPositions[i * 6 + 4] = -9999;
        continue;
      }
      const drag = Math.exp(-1.25 * dt);
      sp.vx *= drag;
      sp.vz *= drag;
      sp.vy -= 29.0 * dt;
      sp.x += sp.vx * dt;
      sp.y += sp.vy * dt;
      sp.z += sp.vz * dt;

      if (sp.y < sp.groundY + 0.04) {
        sp.y = sp.groundY + 0.04;
        sp.vy = Math.abs(sp.vy) * 0.46;
        sp.vx *= 0.78;
        sp.vz *= 0.78;
      }

      const stretch = 0.042;
      const base = i * 6;
      // Head
      this.sparkPositions[base] = sp.x;
      this.sparkPositions[base + 1] = sp.y;
      this.sparkPositions[base + 2] = sp.z;
      // Stretched tail opposite velocity vector
      this.sparkPositions[base + 3] = sp.x - sp.vx * stretch;
      this.sparkPositions[base + 4] = sp.y - sp.vy * stretch;
      this.sparkPositions[base + 5] = sp.z - sp.vz * stretch;

      const fade = Math.max(0, 1 - sp.age / sp.maxLife);
      const hot = fade * sp.heat;
      // Head bright white-gold, tail deep orange-red
      this.sparkColors[base] = Math.min(1.5, 1.4 * hot);
      this.sparkColors[base + 1] = 0.92 * hot;
      this.sparkColors[base + 2] = 0.42 * hot * hot;
      this.sparkColors[base + 3] = 0.85 * fade * fade;
      this.sparkColors[base + 4] = 0.22 * fade * fade;
      this.sparkColors[base + 5] = 0.03 * fade;
    }
    if (sparkDirty) {
      (this.sparkLines.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;
      (this.sparkLines.geometry.attributes.color as THREE.BufferAttribute).needsUpdate = true;
    }

    // STAGE 5: Update 240 Thick Volumetric Billowing Smoke Puffs
    let smokeDirty = false;
    for (let i = 0; i < SMOKE_COUNT; i++) {
      const sm = this.smokePool[i];
      if (!sm.active) continue;
      smokeDirty = true;
      sm.age += dt;
      if (sm.age < 0) {
        this.smokeAlphas[i] = 0;
        continue;
      }
      if (sm.age >= sm.maxLife) {
        sm.active = false;
        this.smokePositions[i * 3 + 1] = -9999;
        this.smokeAlphas[i] = 0;
        continue;
      }
      const u = sm.age / sm.maxLife;
      const drag = Math.exp(-1.55 * dt);
      sm.vx *= drag;
      sm.vz *= drag;
      // Buoyancy lift + curling turbulence
      sm.vy = THREE.MathUtils.lerp(sm.vy, 3.6, dt * 1.4);
      const curlX = Math.sin(sm.age * 2.4 + sm.seed) * 1.65;
      const curlZ = Math.cos(sm.age * 2.1 + sm.seed * 1.3) * 1.65;
      sm.x += (sm.vx + curlX) * dt;
      sm.y += sm.vy * dt;
      sm.z += (sm.vz + curlZ) * dt;

      this.smokePositions[i * 3] = sm.x;
      this.smokePositions[i * 3 + 1] = sm.y;
      this.smokePositions[i * 3 + 2] = sm.z;
      this.smokeSizes[i] = sm.scale * (0.65 + u * 1.65);

      const fadeIn = Math.min(1, u * 6.5);
      const fadeOut = Math.pow(1 - u, 1.5);
      this.smokeAlphas[i] = fadeIn * fadeOut * 0.56;

      // Warm fireball underglow early -> thick dark charcoal soot
      const glow = Math.max(0, 1 - u * 3.4);
      this.smokeColors[i * 3] = 0.08 + glow * 0.85;
      this.smokeColors[i * 3 + 1] = 0.075 + glow * 0.34;
      this.smokeColors[i * 3 + 2] = 0.075 + glow * 0.06;
    }
    if (smokeDirty) {
      (this.smokePoints.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;
      (this.smokePoints.geometry.attributes.color as THREE.BufferAttribute).needsUpdate = true;
      (this.smokePoints.geometry.attributes.aSize as THREE.BufferAttribute).needsUpdate = true;
      (this.smokePoints.geometry.attributes.aAlpha as THREE.BufferAttribute).needsUpdate = true;
    }
  }

  public dispose(): void {
    this.smokeTex.dispose();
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
  scene.background = new THREE.Color(0x05080f);

  const camera = new THREE.PerspectiveCamera(50, width / height, 0.1, 200);
  camera.position.set(12, 6, 16);

  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setSize(width, height);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.96;
  container.appendChild(renderer.domElement);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.target.set(0, 1.8, 0);

  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(80, 80),
    new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.72, metalness: 0.25 }),
  );
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);
  scene.add(new THREE.HemisphereLight(0x64748b, 0x090d14, 0.55));

  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(width, height), 0.75, 0.45, 0.92);
  composer.addPass(bloom);

  const system = new CinematicExplosionSystem(scene, false);
  const shakeVec = _v;
  const baseTarget = new THREE.Vector3(0, 1.8, 0);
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
    composer.render();
  };
  animate();

  const trigger = (scale = 1.4) => {
    system.triggerExplosion(new THREE.Vector3(0, 0.5, 0), scale, true);
  };
  trigger(1.4);

  return {
    trigger,
    dispose: () => {
      disposed = true;
      cancelAnimationFrame(rafId);
      controls.dispose();
      system.dispose();
      floor.geometry.dispose();
      (floor.material as THREE.Material).dispose();
      composer.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    },
  };
}
