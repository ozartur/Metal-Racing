import * as THREE from 'three';
import {
  getOptimalPbrAnisotropy,
  getRemoteAssetUrl,
  hasGlbAsset,
  loadFirstEmissiveTexture,
  loadGlbSceneOnce,
  whenGlbAssetsReady,
} from './glbLoader';
import {
  markSharedGeometry,
  markSharedMaterial,
  markSharedTexture,
} from './sceneLifecycle';
import { CameraMode, CarId, FrontWeaponId, getHeadlightOption, HeadlightId, HullFinish, PaintOption, PlanetBiomeTheme, PlanetId, RearWeaponId } from './types';
import { ProceduralTextures } from './textures';
import {
  buildConcreteBarrierAAA,
  buildExplosiveBarrelClusterAAA,
  buildShoulderBarrelPalletAAA,
} from './realisticProps';
import { buildRoadsideWarningSignAAA, RoadSignVariant } from './realisticSigns';
import { buildOverheadGantryAAA } from './realisticGantry';
import {
  buildDetourArrowSignAAA,
  buildExcavatorAAA,
  buildRoadsideWreckAAA,
  buildRoadworkConeAAA,
  buildSemiTruckAAA,
  buildTacticalCraneOrTowerAAA,
} from './realisticRoadAssets';
import { downscaleMaterialTextures, getActiveGraphicsSettings } from './graphicsSettings';

export interface CombatCarRig {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  frontWheels: THREE.Group[];
  allWheelSpinners: THREE.Object3D[];
  nitroFlames: THREE.Mesh[];
  jumpJets: THREE.Mesh[];
  exhaustOffsets: THREE.Vector3[];
  headlightLights: Array<THREE.PointLight | THREE.SpotLight>;
  shieldBubble: THREE.Mesh;
  hpBarGroup: THREE.Group;
  hpFillMesh: THREE.Mesh;
  hpFillMat: THREE.MeshBasicMaterial;
  nemesisMarker: THREE.Group;
  primaryMat: THREE.MeshPhysicalMaterial;
  accentMat: THREE.MeshStandardMaterial;
  cockpitGroup: THREE.Group;
  cockpitEyeOffset: THREE.Vector3;
  cockpitLookOffset: THREE.Vector3;
  hoodCamOffset: THREE.Vector3;
  rearMirrorOffset: THREE.Vector3;
  setCameraView: (mode: CameraMode) => void;
  updateCockpitTelemetry: (
    speedRatio: number,
    rpmRatio: number,
    nitroRatio: number,
    steerAngle: number,
  ) => void;
  updatePaint: (paint: PaintOption) => void;
  setFinish?: (finish: HullFinish) => void;
  getFinish?: () => HullFinish;
  updateHpBar: (ratio: number) => void;
  setDamageFlash: (strength: number, isRed?: boolean) => void;
  setFlameStyle: (mode: 'nitro' | 'drift1' | 'drift2' | 'miniTurbo', elapsed?: number) => void;
  setNemesis: (active: boolean) => void;
  setHeadlightMode?: (lowVis: boolean) => void;
  setHeadlightSpec?: (headlightId: HeadlightId) => void;
  setShowroomHeadlightPreview?: (enabled: boolean) => void;
  updateHeadlightFlares?: (
    cameraPos: THREE.Vector3,
    cutsceneDamp?: number,
    victoryDamp?: number,
    suppressDriverFx?: boolean,
    fpViewDamp?: number,
  ) => void;
  updateBrakeLights?: (isBraking: boolean, dt: number) => void;
  setWheelSpinBlur?: (speedRatio: number) => void;
  setHoverThrust?: (thrust: number) => void;
  setGhostPhase?: (alpha: number) => void;
  onAnimate?: (dt: number, elapsed: number, steerAngle: number) => void;
}

export interface PoliceStrobeRig {
  redCoreMat: THREE.SpriteMaterial;
  redStreakMat: THREE.SpriteMaterial;
  blueCoreMat: THREE.SpriteMaterial;
  blueStreakMat: THREE.SpriteMaterial;
  whiteCoreMat: THREE.SpriteMaterial;
  redSprites: Array<{ s: THREE.Sprite; x: number; y: number }>;
  blueSprites: Array<{ s: THREE.Sprite; x: number; y: number }>;
  whiteSprites: Array<{ s: THREE.Sprite; x: number; y: number }>;
  pointLight?: THREE.PointLight;
  pointLightBaseIntensity: number;
  phaseOffset: number;
}

export interface ChopperRig {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  mainRotor: THREE.Group;
  tailRotor: THREE.Group;
  laserBeam: THREE.Mesh;
  laserColor?: number;
  muzzleFlash: THREE.Mesh;
  isPolice?: boolean;
  isHelicopter?: boolean;
  redBeaconMat?: THREE.MeshBasicMaterial;
  blueBeaconMat?: THREE.MeshBasicMaterial;
  policeLight?: THREE.PointLight;
  searchCone?: THREE.Mesh;
  strobeRig?: PoliceStrobeRig;
  setPaint?: (paint: PaintOption) => void;
  setFinish?: (finish: HullFinish) => void;
}

export interface MlrsRig {
  root: THREE.Group;
  turretYaw: THREE.Group;
  podPitch: THREE.Group;
  muzzleGlow: THREE.Mesh;
}

export interface StrikeDroneRig {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  rotors: THREE.Group[];
  laserBeam: THREE.Mesh;
  statusLedMat: THREE.MeshBasicMaterial;
}

export interface RoadblockCarRig {
  root: THREE.Group;
  redMat: THREE.MeshBasicMaterial;
  blueMat: THREE.MeshBasicMaterial;
  strobeRig?: PoliceStrobeRig;
}

let cachedFlareCoreTex: THREE.CanvasTexture | null = null;
let cachedFlareStreakTex: THREE.CanvasTexture | null = null;
let cachedRotorBlurMainTex: THREE.CanvasTexture | null = null;
let cachedRotorBlurTailTex: THREE.CanvasTexture | null = null;
let cachedWheelSpinBlurTex: THREE.CanvasTexture | null = null;
let cachedHoverRotorTex: THREE.CanvasTexture | null = null;
let cachedHoverRingTex: THREE.CanvasTexture | null = null;
let cachedPlumeLatheGeo: THREE.LatheGeometry | null = null;
let cachedPlumeOuterMat: THREE.ShaderMaterial | null = null;
let cachedPlumeInnerMat: THREE.ShaderMaterial | null = null;
let cachedRotorGeo: THREE.CircleGeometry | null = null;
let cachedShockGeo: THREE.PlaneGeometry | null = null;

interface GlbWheelAxleSpec {
  z: number;
  y: number;
  r: number;
  xR: number;
  xL: number;
}

/**
 * Exact lower-tire chord least-squares circle-fitted wheel positions
 * (in normalized GLB car rig space, matching attachCustomGlbCarModel / targetLength).
 */
const GLB_WHEEL_SPECS: Array<{ match: string; axles: GlbWheelAxleSpec[] }> = [
  {
    match: 'dune_crusher',
    axles: [
      { z: -1.562, y: 0.591, r: 0.545, xR: 1.433, xL: -1.438 },
      { z: 1.148, y: 0.536, r: 0.515, xR: 1.432, xL: -1.435 },
    ],
  },
  {
    match: 'v8_interceptor',
    axles: [
      { z: -1.458, y: 0.546, r: 0.500, xR: 1.285, xL: -1.281 },
      { z: 1.229, y: 0.477, r: 0.455, xR: 1.104, xL: -1.098 },
    ],
  },
  {
    match: 'iron_rhino',
    axles: [
      { z: -2.029, y: 0.662, r: 0.595, xR: 1.496, xL: -1.497 },
      { z: -0.280, y: 0.691, r: 0.630, xR: 1.491, xL: -1.494 },
      { z: 1.399, y: 0.601, r: 0.580, xR: 1.496, xL: -1.498 },
    ],
  },
  {
    match: 'havoc_titan',
    axles: [
      { z: -1.541, y: 0.611, r: 0.590, xR: 1.603, xL: -1.622 },
      { z: 1.587, y: 0.575, r: 0.540, xR: 1.434, xL: -1.427 },
    ],
  },
  {
    match: 'CustomCyberpunkCar',
    axles: [
      { z: -1.648, y: 0.513, r: 0.495, xR: 1.248, xL: -1.248 },
      { z: 1.668, y: 0.512, r: 0.495, xR: 1.224, xL: -1.224 },
    ],
  },
  {
    match: 'police_interceptor_spec',
    axles: [
      { z: -1.410, y: 0.465, r: 0.445, xR: 0.966, xL: -0.959 },
      { z: 1.445, y: 0.446, r: 0.425, xR: 0.966, xL: -0.958 },
    ],
  },
];

function getWheelSpinBlurTex(): THREE.CanvasTexture {
  if (cachedWheelSpinBlurTex) return cachedWheelSpinBlurTex;
  const size = 512;
  const half = size * 0.5;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;

  // Soft vulcanized rubber outer sidewall blur fading seamlessly to 0 at edge
  const tire = ctx.createRadialGradient(half, half, half * 0.14, half, half, half * 0.99);
  tire.addColorStop(0.0, 'rgba(18, 22, 28, 0.55)');
  tire.addColorStop(0.24, 'rgba(26, 30, 38, 0.68)');
  tire.addColorStop(0.56, 'rgba(20, 24, 30, 0.56)');
  tire.addColorStop(0.76, 'rgba(14, 16, 22, 0.64)');
  tire.addColorStop(0.91, 'rgba(12, 14, 18, 0.36)');
  tire.addColorStop(1.0, 'rgba(12, 14, 18, 0.0)');
  ctx.fillStyle = tire;
  ctx.fillRect(0, 0, size, size);

  ctx.save();
  ctx.translate(half, half);

  // Subtle metallic outer rim barrel sheen ring
  ctx.strokeStyle = 'rgba(195, 208, 224, 0.42)';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.arc(0, 0, half * 0.64, 0, Math.PI * 2);
  ctx.stroke();

  // Inner brake rotor ring sheen
  ctx.strokeStyle = 'rgba(130, 142, 158, 0.28)';
  ctx.lineWidth = 18;
  ctx.beginPath();
  ctx.arc(0, 0, half * 0.42, 0, Math.PI * 2);
  ctx.stroke();

  // High-RPM swept 5-spoke radial motion-blur arcs (reads immediately as spinning rims!)
  const spokes = 5;
  for (let i = 0; i < spokes; i++) {
    const baseAngle = (i * Math.PI * 2) / spokes;
    for (let s = 0; s < 14; s++) {
      const t = s / 13;
      const a0 = baseAngle - t * 0.58;
      const a1 = a0 + 0.095;
      const alpha = (1 - t) * 0.36;
      ctx.fillStyle = `rgba(205, 218, 234, ${alpha.toFixed(3)})`;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a0) * half * 0.16, Math.sin(a0) * half * 0.16);
      ctx.arc(0, 0, half * 0.63, a0, a1);
      ctx.arc(0, 0, half * 0.16, a1, a0, true);
      ctx.closePath();
      ctx.fill();
    }
    // Thin specular leading streak
    ctx.strokeStyle = 'rgba(240, 246, 255, 0.46)';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(Math.cos(baseAngle) * half * 0.2, Math.sin(baseAngle) * half * 0.2);
    ctx.lineTo(Math.cos(baseAngle) * half * 0.62, Math.sin(baseAngle) * half * 0.62);
    ctx.stroke();
  }

  // Subtle tire sidewall rotation ticks so tire rubber itself reads as rolling fast
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI * 2) / 6;
    ctx.strokeStyle = 'rgba(130, 140, 155, 0.22)';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.arc(0, 0, half * 0.81, a, a + 0.26);
    ctx.stroke();
  }

  // Dark center hub cap with crisp metallic ring
  ctx.fillStyle = 'rgba(16, 20, 26, 0.86)';
  ctx.beginPath();
  ctx.arc(0, 0, half * 0.16, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(185, 198, 214, 0.55)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(0, 0, half * 0.145, 0, Math.PI * 2);
  ctx.stroke();

  ctx.restore();
  cachedWheelSpinBlurTex = new THREE.CanvasTexture(c);
  cachedWheelSpinBlurTex.colorSpace = THREE.SRGBColorSpace;
  markSharedTexture(cachedWheelSpinBlurTex);
  return cachedWheelSpinBlurTex;
}

/**
 * Mounts speed-reactive radial wheel motion-blur discs onto static GLB cars.
 * Each disc is wrapped in a YZ-plane pivot Group so rotating pivot.rotation.x
 * rolls cleanly with zero wobble. Opacity fades smoothly from 0 (parked) to 0.86 (high speed).
 */
function attachGlbWheelSpinOverlays(
  parent: THREE.Object3D,
  glbUrl: string,
  spinnerTarget: THREE.Object3D[],
): ((speedRatio: number) => void) | undefined {
  const entry = GLB_WHEEL_SPECS.find((s) => glbUrl.includes(s.match));
  if (!entry) return undefined;

  const mat = new THREE.MeshBasicMaterial({
    map: getWheelSpinBlurTex(),
    transparent: true,
    opacity: 0.0,
    depthWrite: false,
    side: THREE.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });

  for (const ax of entry.axles) {
    const discGeo = new THREE.CircleGeometry(ax.r * 0.90, 32);
    for (const side of [-1, 1] as const) {
      const pivot = new THREE.Group();
      const xPos = side > 0 ? ax.xR + 0.006 : ax.xL - 0.006;
      pivot.position.set(xPos, ax.y, ax.z);
      const mesh = new THREE.Mesh(discGeo, mat);
      mesh.rotation.y = side > 0 ? Math.PI / 2 : -Math.PI / 2;
      mesh.renderOrder = 3;
      pivot.add(mesh);
      parent.add(pivot);
      spinnerTarget.push(pivot);
    }
  }

  return (speedRatio: number) => {
    const clamped = THREE.MathUtils.clamp(speedRatio, 0, 1);
    const targetOp = clamped < 0.06 ? 0 : Math.min(0.86, (clamped - 0.06) * 1.15);
    mat.opacity = targetOp;
  };
}

function getOpticalFlareCoreTex(): THREE.CanvasTexture {
  if (cachedFlareCoreTex) return cachedFlareCoreTex;
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0.0, 'rgba(255,255,255,1.0)');
  g.addColorStop(0.14, 'rgba(255,255,255,0.92)');
  g.addColorStop(0.32, 'rgba(255,255,255,0.42)');
  g.addColorStop(0.62, 'rgba(255,255,255,0.10)');
  g.addColorStop(1.0, 'rgba(255,255,255,0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  cachedFlareCoreTex = new THREE.CanvasTexture(c);
  cachedFlareCoreTex.colorSpace = THREE.SRGBColorSpace;
  markSharedTexture(cachedFlareCoreTex);
  return cachedFlareCoreTex;
}

function getAnamorphicStreakTex(): THREE.CanvasTexture {
  if (cachedFlareStreakTex) return cachedFlareStreakTex;
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 64;
  const ctx = c.getContext('2d')!;
  ctx.save();
  ctx.translate(128, 32);
  ctx.scale(1.0, 0.24);
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 126);
  g.addColorStop(0.0, 'rgba(255,255,255,1.0)');
  g.addColorStop(0.18, 'rgba(255,255,255,0.72)');
  g.addColorStop(0.50, 'rgba(255,255,255,0.18)');
  g.addColorStop(1.0, 'rgba(255,255,255,0.0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 0, 126, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  cachedFlareStreakTex = new THREE.CanvasTexture(c);
  cachedFlareStreakTex.colorSpace = THREE.SRGBColorSpace;
  markSharedTexture(cachedFlareStreakTex);
  return cachedFlareStreakTex;
}

function getRotorBlurTex(isMain: boolean): THREE.CanvasTexture {
  if (isMain && cachedRotorBlurMainTex) return cachedRotorBlurMainTex;
  if (!isMain && cachedRotorBlurTailTex) return cachedRotorBlurTailTex;
  const size = isMain ? 512 : 256;
  const half = size * 0.5;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;

  // Soft dark translucent radial base disc (no flat saturated toy ring!)
  const rad = ctx.createRadialGradient(half, half, half * 0.08, half, half, half * 0.99);
  rad.addColorStop(0.0, 'rgba(18, 22, 30, 0.0)');
  rad.addColorStop(0.14, 'rgba(16, 20, 28, 0.28)');
  rad.addColorStop(0.65, 'rgba(12, 16, 24, 0.34)');
  rad.addColorStop(0.90, 'rgba(18, 24, 34, 0.44)');
  rad.addColorStop(0.96, 'rgba(140, 160, 185, 0.22)'); // subtle tip-vortex sheen
  rad.addColorStop(1.0, 'rgba(18, 22, 30, 0.0)');
  ctx.fillStyle = rad;
  ctx.fillRect(0, 0, size, size);

  // Swept blade motion-blur wedges for authentic high-RPM read
  const bladeCount = isMain ? 4 : 4;
  ctx.save();
  ctx.translate(half, half);
  for (let b = 0; b < bladeCount; b++) {
    const baseAngle = (b * Math.PI * 2) / bladeCount;
    for (let s = 0; s < 14; s++) {
      const t = s / 13;
      const a0 = baseAngle - t * 0.62;
      const a1 = a0 + 0.085;
      const alpha = (1 - t) * (isMain ? 0.14 : 0.18);
      ctx.fillStyle = `rgba(10, 14, 20, ${alpha.toFixed(3)})`;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a0) * half * 0.12, Math.sin(a0) * half * 0.12);
      ctx.arc(0, 0, half * 0.96, a0, a1);
      ctx.arc(0, 0, half * 0.12, a1, a0, true);
      ctx.closePath();
      ctx.fill();
    }
    // Faint specular leading-edge glint near blade tips
    ctx.strokeStyle = 'rgba(200, 215, 235, 0.14)';
    ctx.lineWidth = isMain ? 2.5 : 1.5;
    ctx.beginPath();
    ctx.arc(0, 0, half * 0.91, baseAngle - 0.18, baseAngle + 0.04);
    ctx.stroke();
  }
  ctx.restore();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  markSharedTexture(tex);
  if (isMain) cachedRotorBlurMainTex = tex;
  else cachedRotorBlurTailTex = tex;
  return tex;
}

const cachedSearchConeMats = new Map<number, THREE.ShaderMaterial>();
const cachedTargetingLaserMats = new Map<number, THREE.ShaderMaterial>();

function getVolumetricSearchConeMat(colorHex: number): THREE.ShaderMaterial {
  let mat = cachedSearchConeMats.get(colorHex);
  if (!mat) {
    mat = new THREE.ShaderMaterial({
      uniforms: {
        uColor: { value: new THREE.Color(colorHex) },
      },
      vertexShader: /* glsl */ `
        varying float vAlong;
        varying vec3 vNormalV;
        varying vec3 vViewDir;
        void main() {
          // Local position.z runs 0.0 at lamp lens -> 1.0 at far end (immune to UV flips)
          vAlong = clamp(position.z, 0.0, 1.0);
          vNormalV = normalize(normalMatrix * normal);
          vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
          vViewDir = normalize(-mvPos.xyz);
          gl_Position = projectionMatrix * mvPos;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform vec3 uColor;
        varying float vAlong;
        varying vec3 vNormalV;
        varying vec3 vViewDir;
        void main() {
          float ndv = abs(dot(normalize(vNormalV), normalize(vViewDir)));
          float edgeSoft = pow(ndv, 2.35);
          float lensFade = smoothstep(0.0, 0.045, vAlong);
          float distFade = pow(clamp(1.0 - vAlong, 0.0, 1.0), 2.15);
          float endKill = smoothstep(1.0, 0.68, vAlong);
          vec3 col = mix(uColor, vec3(0.96, 0.99, 1.0), pow(ndv, 2.8) * (1.0 - vAlong * 0.65));
          float alpha = 0.17 * edgeSoft * lensFade * distFade * endKill;
          gl_FragColor = vec4(col, alpha);
        }
      `,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    });
    mat.userData.sharedMaterial = true;
    cachedSearchConeMats.set(colorHex, mat);
  }
  return mat;
}

function getVolumetricTargetingLaserMat(colorHex: number): THREE.ShaderMaterial {
  let mat = cachedTargetingLaserMats.get(colorHex);
  if (!mat) {
    mat = new THREE.ShaderMaterial({
      uniforms: {
        uColor: { value: new THREE.Color(colorHex) },
      },
      vertexShader: /* glsl */ `
        varying float vAlong;
        varying vec3 vNormalV;
        varying vec3 vViewDir;
        void main() {
          vAlong = clamp(position.z, 0.0, 1.0);
          vNormalV = normalize(normalMatrix * normal);
          vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
          vViewDir = normalize(-mvPos.xyz);
          gl_Position = projectionMatrix * mvPos;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform vec3 uColor;
        varying float vAlong;
        varying vec3 vNormalV;
        varying vec3 vViewDir;
        void main() {
          float ndv = abs(dot(normalize(vNormalV), normalize(vViewDir)));
          float core = pow(ndv, 10.5);
          float innerGlow = pow(ndv, 3.8);
          float outerHalo = pow(ndv, 1.65);
          float emitterFade = smoothstep(0.0, 0.025, vAlong);
          float rangeFade = mix(1.0, 0.42, pow(vAlong, 1.15)) * smoothstep(1.0, 0.88, vAlong);
          vec3 col = mix(uColor, vec3(1.0, 0.96, 0.96), core * 0.78) * 1.15;
          float energy = (core * 0.72 + innerGlow * 0.24 + outerHalo * 0.08) * emitterFade * rangeFade;
          gl_FragColor = vec4(col, clamp(energy, 0.0, 1.0));
        }
      `,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      toneMapped: false,
    });
    mat.userData.sharedMaterial = true;
    cachedTargetingLaserMats.set(colorHex, mat);
  }
  return mat;
}

function createVolumetricSearchCone(nearR: number, farR: number, colorHex: number): THREE.Mesh {
  // rotateX(-PI/2) maps +Y (nearR) -> -Z and -Y (farR) -> +Z, then translate puts lens at z=0 and wide end at z=1
  const coneGeo = new THREE.CylinderGeometry(nearR, farR, 1, 28, 1, true);
  coneGeo.rotateX(-Math.PI / 2);
  coneGeo.translate(0, 0, 0.5);
  const cone = new THREE.Mesh(coneGeo, getVolumetricSearchConeMat(colorHex));
  cone.renderOrder = 10;
  return cone;
}

function createVolumetricTargetingLaser(nearR: number, farR: number, colorHex: number): THREE.Mesh {
  const beamGeo = new THREE.CylinderGeometry(nearR, farR, 1, 16, 1, true);
  beamGeo.rotateX(-Math.PI / 2);
  beamGeo.translate(0, 0, 0.5);
  const beam = new THREE.Mesh(beamGeo, getVolumetricTargetingLaserMat(colorHex));
  beam.renderOrder = 12;
  return beam;
}

interface StrobeEmitterSpec {
  x: number;
  y: number;
  z: number;
  coreSize: number;
  streakW?: number;
  streakH?: number;
}

function createPoliceStrobeRig(
  parent: THREE.Object3D,
  redEmitters: StrobeEmitterSpec[],
  blueEmitters: StrobeEmitterSpec[],
  whiteEmitters: StrobeEmitterSpec[],
  pointLight?: THREE.PointLight,
  pointLightBaseIntensity = 1.05,
  phaseOffset = 0,
): PoliceStrobeRig {
  const coreTex = getOpticalFlareCoreTex();
  const streakTex = getAnamorphicStreakTex();

  const makeMat = (color: number, map: THREE.Texture): THREE.SpriteMaterial =>
    new THREE.SpriteMaterial({
      color,
      map,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      depthTest: true,
      toneMapped: false,
    });

  const redCoreMat = makeMat(0xff1e38, coreTex);
  const redStreakMat = makeMat(0xff2e4c, streakTex);
  const blueCoreMat = makeMat(0x1f7aff, coreTex);
  const blueStreakMat = makeMat(0x4ea3ff, streakTex);
  const whiteCoreMat = makeMat(0xe8f4ff, coreTex);

  const redSprites: Array<{ s: THREE.Sprite; x: number; y: number }> = [];
  const blueSprites: Array<{ s: THREE.Sprite; x: number; y: number }> = [];
  const whiteSprites: Array<{ s: THREE.Sprite; x: number; y: number }> = [];

  const mount = (
    spec: StrobeEmitterSpec,
    coreMat: THREE.SpriteMaterial,
    streakMat: THREE.SpriteMaterial | null,
    target: Array<{ s: THREE.Sprite; x: number; y: number }>,
  ) => {
    const core = new THREE.Sprite(coreMat);
    core.position.set(spec.x, spec.y, spec.z);
    core.scale.set(spec.coreSize, spec.coreSize, 1);
    core.renderOrder = 14;
    parent.add(core);
    target.push({ s: core, x: spec.coreSize, y: spec.coreSize });

    if (streakMat && spec.streakW && spec.streakH) {
      const streak = new THREE.Sprite(streakMat);
      streak.position.set(spec.x, spec.y, spec.z);
      streak.scale.set(spec.streakW, spec.streakH, 1);
      streak.renderOrder = 15;
      parent.add(streak);
      target.push({ s: streak, x: spec.streakW, y: spec.streakH });
    }
  };

  for (const e of redEmitters) mount(e, redCoreMat, redStreakMat, redSprites);
  for (const e of blueEmitters) mount(e, blueCoreMat, blueStreakMat, blueSprites);
  for (const e of whiteEmitters) mount(e, whiteCoreMat, null, whiteSprites);

  return {
    redCoreMat,
    redStreakMat,
    blueCoreMat,
    blueStreakMat,
    whiteCoreMat,
    redSprites,
    blueSprites,
    whiteSprites,
    pointLight,
    pointLightBaseIntensity,
    phaseOffset,
  };
}

function getHoverRotorTex(): THREE.CanvasTexture {
  if (cachedHoverRotorTex) return cachedHoverRotorTex;
  const size = 256;
  const half = size * 0.5;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;

  const glow = ctx.createRadialGradient(half, half, 4, half, half, half);
  glow.addColorStop(0.0, 'rgba(255, 240, 252, 0.96)');
  glow.addColorStop(0.24, 'rgba(255, 72, 214, 0.88)');
  glow.addColorStop(0.62, 'rgba(168, 85, 247, 0.42)');
  glow.addColorStop(0.88, 'rgba(56, 189, 248, 0.28)');
  glow.addColorStop(1.0, 'rgba(56, 189, 248, 0.0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, size, size);

  ctx.save();
  ctx.translate(half, half);
  const blades = 8;
  for (let i = 0; i < blades; i++) {
    const a = (i * Math.PI * 2) / blades;
    ctx.rotate((Math.PI * 2) / blades);
    const g = ctx.createLinearGradient(0, 0, half * 0.9, 0);
    g.addColorStop(0.0, 'rgba(255, 255, 255, 0.95)');
    g.addColorStop(0.45, 'rgba(255, 90, 224, 0.72)');
    g.addColorStop(1.0, 'rgba(56, 189, 248, 0.0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(half * 0.14, -4);
    ctx.quadraticCurveTo(half * 0.52, -16, half * 0.88, -3);
    ctx.lineTo(half * 0.84, 7);
    ctx.quadraticCurveTo(half * 0.48, -2, half * 0.14, 4);
    ctx.closePath();
    ctx.fill();
    void a;
  }
  ctx.restore();

  cachedHoverRotorTex = new THREE.CanvasTexture(c);
  cachedHoverRotorTex.colorSpace = THREE.SRGBColorSpace;
  markSharedTexture(cachedHoverRotorTex);
  return cachedHoverRotorTex;
}

function getHoverRingTex(): THREE.CanvasTexture {
  if (cachedHoverRingTex) return cachedHoverRingTex;
  const size = 128;
  const half = size * 0.5;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;

  const g = ctx.createRadialGradient(half, half, half * 0.25, half, half, half);
  g.addColorStop(0.0, 'rgba(255, 80, 220, 0.0)');
  g.addColorStop(0.48, 'rgba(255, 70, 215, 0.18)');
  g.addColorStop(0.68, 'rgba(255, 220, 250, 0.92)');
  g.addColorStop(0.82, 'rgba(139, 92, 246, 0.55)');
  g.addColorStop(0.94, 'rgba(56, 189, 248, 0.24)');
  g.addColorStop(1.0, 'rgba(56, 189, 248, 0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);

  cachedHoverRingTex = new THREE.CanvasTexture(c);
  cachedHoverRingTex.colorSpace = THREE.SRGBColorSpace;
  markSharedTexture(cachedHoverRingTex);
  return cachedHoverRingTex;
}

function makeOmegaPlumeShaderMaterial(coreMix: number): THREE.ShaderMaterial {
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uCoreMix: { value: coreMix },
      uColorOuter: { value: new THREE.Color(0xff2ad4) },
      uColorInner: { value: new THREE.Color(0xfff0fc) },
    },
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vViewNormal;
      varying vec3 vViewDir;
      void main() {
        vUv = uv;
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vViewNormal = normalize(normalMatrix * normal);
        vViewDir = normalize(-mvPos.xyz);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uCoreMix;
      uniform vec3 uColorOuter;
      uniform vec3 uColorInner;
      varying vec2 vUv;
      varying vec3 vViewNormal;
      varying vec3 vViewDir;
      void main() {
        float ndv = clamp(abs(dot(normalize(vViewNormal), normalize(vViewDir))), 0.0, 1.0);
        float edgeFade = pow(ndv, mix(1.5, 1.12, uCoreMix));

        float tipFade = smoothstep(0.0, 0.26, vUv.y);
        float topFade = smoothstep(1.0, 0.90, vUv.y);
        float env = tipFade * topFade;

        float swirl = 0.5 + 0.5 * sin(vUv.x * 18.84955 + vUv.y * 8.0 + uTime * 17.0);
        float streak = 0.5 + 0.5 * cos(vUv.x * 31.4159 - vUv.y * 10.5 + uTime * 22.0);
        float turb = mix(0.72, 1.34, 0.6 * swirl + 0.4 * streak);
        float shock = pow(0.5 + 0.5 * sin(vUv.y * 24.0 + uTime * 32.0), 4.0);

        vec3 baseCol = mix(uColorOuter, uColorInner, clamp(vUv.y * 0.65 + shock * 0.45 + uCoreMix * 0.42, 0.0, 1.0));
        vec3 cyanHalo = vec3(0.28, 0.86, 1.0) * (1.0 - ndv) * 0.24 * (1.0 - uCoreMix);
        vec3 col = baseCol * mix(1.28, 1.72, uCoreMix) + cyanHalo;

        float alpha = clamp(env * edgeFade * turb * mix(0.84, 1.08, uCoreMix) + shock * env * 0.24, 0.0, 1.0);
        if (alpha < 0.01) discard;
        gl_FragColor = vec4(col, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
  mat.customProgramCacheKey = () => 'mr_omega_turbine_plume_v1';
  return mat;
}

function attachOmegaHoverTurbineFx(modelRoot: THREE.Object3D): {
  update: (dt: number, elapsed: number) => void;
  setThrust: (thrust: number) => void;
} {
  if (!cachedPlumeLatheGeo) {
    const profile = [
      new THREE.Vector2(0.014, -1.0),
      new THREE.Vector2(0.11, -0.86),
      new THREE.Vector2(0.22, -0.68),
      new THREE.Vector2(0.32, -0.46),
      new THREE.Vector2(0.39, -0.25),
      new THREE.Vector2(0.41, -0.1),
      new THREE.Vector2(0.36, 0.0),
    ];
    cachedPlumeLatheGeo = new THREE.LatheGeometry(profile, 18);
    markSharedGeometry(cachedPlumeLatheGeo);
  }
  if (!cachedPlumeOuterMat) {
    cachedPlumeOuterMat = makeOmegaPlumeShaderMaterial(0.0);
    markSharedMaterial(cachedPlumeOuterMat);
  }
  if (!cachedPlumeInnerMat) {
    cachedPlumeInnerMat = makeOmegaPlumeShaderMaterial(1.0);
    markSharedMaterial(cachedPlumeInnerMat);
  }
  if (!cachedRotorGeo) {
    cachedRotorGeo = new THREE.CircleGeometry(0.37, 16);
    markSharedGeometry(cachedRotorGeo);
  }
  if (!cachedShockGeo) {
    cachedShockGeo = new THREE.PlaneGeometry(0.96, 0.96);
    markSharedGeometry(cachedShockGeo);
  }

  const rotorMat = new THREE.MeshBasicMaterial({
    map: getHoverRotorTex(),
    transparent: true,
    opacity: 0.92,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });

  const ringTex = getHoverRingTex();
  const ringMats = [0, 1, 2, 3].map(
    () =>
      new THREE.MeshBasicMaterial({
        map: ringTex,
        transparent: true,
        opacity: 0.0,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
      }),
  );

  // Exact calibrated quad hover-pod nozzle positions on Omega-Archon GLB
  const podSpecs = [
    { x: -1.24, y: 0.27, z: 1.93, rScale: 1.06, len: 0.86, spinDir: 1 },
    { x: 1.26, y: 0.27, z: 1.93, rScale: 1.06, len: 0.86, spinDir: -1 },
    { x: -1.18, y: 0.48, z: -2.02, rScale: 0.96, len: 0.82, spinDir: -1 },
    { x: 1.28, y: 0.48, z: -2.02, rScale: 0.96, len: 0.82, spinDir: 1 },
  ];

  const pods: Array<{
    outer: THREE.Mesh;
    inner: THREE.Mesh;
    rotor: THREE.Mesh;
    rings: THREE.Mesh[];
    rScale: number;
    len: number;
    spinDir: number;
  }> = [];

  for (let i = 0; i < podSpecs.length; i++) {
    const spec = podSpecs[i];
    const group = new THREE.Group();
    group.position.set(spec.x, spec.y, spec.z);

    const outer = new THREE.Mesh(cachedPlumeLatheGeo, cachedPlumeOuterMat);
    outer.scale.set(spec.rScale, spec.len, spec.rScale);
    outer.userData.sharedGeometry = true;
    outer.userData.sharedMaterial = true;
    outer.renderOrder = 6;

    const inner = new THREE.Mesh(cachedPlumeLatheGeo, cachedPlumeInnerMat);
    inner.scale.set(spec.rScale * 0.56, spec.len * 0.78, spec.rScale * 0.56);
    inner.userData.sharedGeometry = true;
    inner.userData.sharedMaterial = true;
    inner.renderOrder = 7;

    const rotor = new THREE.Mesh(cachedRotorGeo, rotorMat);
    rotor.rotation.x = Math.PI / 2;
    rotor.position.y = -0.02;
    rotor.scale.setScalar(spec.rScale);
    rotor.userData.sharedGeometry = true;
    rotor.renderOrder = 8;

    const ringA = new THREE.Mesh(cachedShockGeo, ringMats[i % 2]);
    ringA.rotation.x = -Math.PI / 2;
    ringA.userData.sharedGeometry = true;
    ringA.renderOrder = 7;

    const ringB = new THREE.Mesh(cachedShockGeo, ringMats[2 + (i % 2)]);
    ringB.rotation.x = -Math.PI / 2;
    ringB.userData.sharedGeometry = true;
    ringB.renderOrder = 7;

    group.add(outer, inner, rotor, ringA, ringB);
    modelRoot.add(group);
    pods.push({
      outer,
      inner,
      rotor,
      rings: [ringA, ringB],
      rScale: spec.rScale,
      len: spec.len,
      spinDir: spec.spinDir,
    });
  }

  let targetThrust = 1.0;
  let currentThrust = 1.0;

  return {
    setThrust: (thrust: number) => {
      targetThrust = THREE.MathUtils.clamp(thrust, 0.8, 1.65);
    },
    update: (dt: number, elapsed: number) => {
      currentThrust = THREE.MathUtils.damp(currentThrust, targetThrust, 7.5, dt);
      const lenMul = 0.92 + (currentThrust - 1.0) * 0.42;
      const radMul = 1.0 + (currentThrust - 1.0) * 0.18;
      const spinSpeed = 19.0 * (0.88 + currentThrust * 0.28);

      if (cachedPlumeOuterMat) cachedPlumeOuterMat.uniforms.uTime.value = elapsed;
      if (cachedPlumeInnerMat) cachedPlumeInnerMat.uniforms.uTime.value = elapsed * 1.18 + 2.3;

      for (let i = 0; i < pods.length; i++) {
        const pod = pods[i];
        pod.rotor.rotation.z += dt * spinSpeed * pod.spinDir;

        const flicker = 0.94 + Math.sin(elapsed * 29.0 + i * 1.7) * 0.08 + Math.cos(elapsed * 41.0 + i * 2.9) * 0.05;
        const radialPulse = (0.97 + Math.sin(elapsed * 24.0 + i * 2.1) * 0.05) * radMul;
        const activeLen = pod.len * lenMul;
        pod.outer.scale.set(pod.rScale * radialPulse, activeLen * flicker, pod.rScale * radialPulse);
        pod.inner.scale.set(
          pod.rScale * 0.58 * radialPulse,
          activeLen * 0.8 * (0.95 + flicker * 0.08),
          pod.rScale * 0.58 * radialPulse,
        );

        for (let r = 0; r < 2; r++) {
          const phase = (elapsed * (1.85 + currentThrust * 0.35) + r * 0.5 + i * 0.13) % 1.0;
          const ring = pod.rings[r];
          ring.position.y = -0.14 - phase * (activeLen * 0.78);
          ring.scale.setScalar(pod.rScale * radMul * (0.64 + phase * 0.56));
        }
      }

      const ringPeak = THREE.MathUtils.clamp(0.56 + (currentThrust - 1.0) * 0.22, 0.45, 0.76);
      for (let m = 0; m < ringMats.length; m++) {
        const rIdx = m >= 2 ? 1 : 0;
        const pIdx = m % 2;
        const phase = (elapsed * (1.85 + currentThrust * 0.35) + rIdx * 0.5 + pIdx * 0.13) % 1.0;
        ringMats[m].opacity = Math.sin(phase * Math.PI) * ringPeak;
      }
    },
  };
}

/**
 * Zero-GC realistic asymmetric emergency LED strobe envelope:
 * - Instant sharp attack (~0.04s)
 * - Smooth exponential afterglow decay (~0.18s tau)
 * - Rapid double-pulse Electric Blue (0x0055ff) -> brief overlap (rich violet tint)
 *   -> rapid double-pulse Crimson Red (0xff0d1a) -> dark tail -> loop.
 */
export function samplePoliceDoubleStrobe(
  elapsed: number,
  phaseOffset = 0,
  out: { red: number; blue: number } = { red: 0, blue: 0 },
): { red: number; blue: number } {
  const period = 1.28;
  let t = (elapsed + phaseOffset * period) % period;
  if (t < 0) t += period;

  const attack = 0.04;
  const decayTau = 0.18;

  const asymmetricPulse = (time: number, start: number): number => {
    let dt = time - start;
    if (dt < 0) dt += period;
    if (dt < attack) {
      const u = dt / attack;
      // Fast snap-in curve peaking at 1.0 in 0.04s
      return 1 - (1 - u) * (1 - u) * (1 - u);
    }
    const val = Math.exp(-(dt - attack) / decayTau);
    return val > 0.004 ? val : 0;
  };

  // Double-pulse blue (0.02s, 0.17s) whose afterglow overlaps into red (0.46s, 0.61s) -> rich violet transition
  const b1 = asymmetricPulse(t, 0.02);
  const b2 = asymmetricPulse(t, 0.17);
  const r1 = asymmetricPulse(t, 0.46);
  const r2 = asymmetricPulse(t, 0.61);

  out.blue = Math.min(1, Math.max(b1, b2));
  out.red = Math.min(1, Math.max(r1, r2));
  return out;
}

const _strobeSampleTmp = { red: 0, blue: 0 };

/**
 * Authentic high-voltage LED emergency double-strobe burst curve (zero-GC).
 * Uses sharp flash + exponential afterglow while keeping roof lightbar meshes compact (no white blob).
 */
export function updatePoliceStrobe(
  rig: PoliceStrobeRig | undefined,
  elapsed: number,
  intensityMul = 1.0,
): { redVal: number; blueVal: number } {
  const sample = samplePoliceDoubleStrobe(elapsed, rig?.phaseOffset ?? 0, _strobeSampleTmp);
  const redRaw = sample.red;
  const blueRaw = sample.blue;
  const redVal = redRaw * intensityMul;
  const blueVal = blueRaw * intensityMul;

  if (!rig) return { redVal, blueVal };

  // Keep roof lightbar sprites compact & deeply saturated (no giant white glare blob)
  rig.redCoreMat.color.setHex(0xff0d1a);
  rig.redStreakMat.color.setHex(0xff0d1a);
  rig.blueCoreMat.color.setHex(0x0055ff);
  rig.blueStreakMat.color.setHex(0x0055ff);

  rig.redCoreMat.opacity = Math.min(0.42, 0.018 * intensityMul + redVal * 0.38);
  rig.redStreakMat.opacity = Math.min(0.28, redVal * 0.25);
  rig.blueCoreMat.opacity = Math.min(0.42, 0.018 * intensityMul + blueVal * 0.38);
  rig.blueStreakMat.opacity = Math.min(0.28, blueVal * 0.25);
  rig.whiteCoreMat.opacity = 0;

  const rScale = 0.20 + redVal * 0.16;
  for (let i = 0; i < rig.redSprites.length; i++) {
    const it = rig.redSprites[i];
    it.s.scale.set(it.x * rScale, it.y * rScale, 1);
  }
  const bScale = 0.20 + blueVal * 0.16;
  for (let i = 0; i < rig.blueSprites.length; i++) {
    const it = rig.blueSprites[i];
    it.s.scale.set(it.x * bScale, it.y * bScale, 1);
  }
  for (let i = 0; i < rig.whiteSprites.length; i++) {
    const it = rig.whiteSprites[i];
    it.s.scale.set(0.001, 0.001, 1);
  }

  if (rig.pointLight && rig.pointLightBaseIntensity > 0) {
    const peak = Math.max(blueRaw, redRaw);
    if (peak > 0.03) {
      // Smoothly mix Electric Blue (0x0055ff) and Crimson Red (0xff0d1a) -> rich violet during overlap
      const rMix = (redRaw * 1.0 + blueRaw * 0.0) / Math.max(0.001, redRaw + blueRaw);
      const gMix = (redRaw * 0.05 + blueRaw * 0.333) / Math.max(0.001, redRaw + blueRaw);
      const bMix = (redRaw * 0.102 + blueRaw * 1.0) / Math.max(0.001, redRaw + blueRaw);
      rig.pointLight.color.setRGB(rMix, gMix, bMix);
      rig.pointLight.intensity = rig.pointLightBaseIntensity * peak * intensityMul;
    } else {
      rig.pointLight.intensity = 0;
    }
  }

  return { redVal, blueVal };
}

export interface OpticalBeaconRig {
  baseColor: THREE.Color;
  lensMat: THREE.MeshStandardMaterial;
  coreMat: THREE.SpriteMaterial;
  haloMat: THREE.SpriteMaterial;
  streakMat: THREE.SpriteMaterial;
  coreSprite: THREE.Sprite;
  haloSprite: THREE.Sprite;
  streakSprite: THREE.Sprite;
  baseCoreSize: number;
  baseHaloSize: number;
  baseStreakW: number;
  baseStreakH: number;
  phaseOffset: number;
  cadence: 'aviation' | 'double';
  hasHardware: boolean;
}

let cachedBeaconCollarMat: THREE.MeshStandardMaterial | null = null;
let cachedBeaconCapMat: THREE.MeshStandardMaterial | null = null;

function getBeaconHardwareMats(): { collar: THREE.MeshStandardMaterial; cap: THREE.MeshStandardMaterial } {
  if (!cachedBeaconCollarMat) {
    cachedBeaconCollarMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.42,
      metalness: 0.85,
    });
    cachedBeaconCollarMat.userData.sharedMaterial = true;
  }
  if (!cachedBeaconCapMat) {
    cachedBeaconCapMat = new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      roughness: 0.35,
      metalness: 0.9,
    });
    cachedBeaconCapMat.userData.sharedMaterial = true;
  }
  return { collar: cachedBeaconCollarMat, cap: cachedBeaconCapMat };
}

/**
 * Builds a multi-layered AAA optical aviation/obstruction beacon:
 * - Physical gunmetal mounting collar & protective weather cap (stays solid between flashes)
 * - Glossy tinted Fresnel glass dome that heats up from dark ember to incandescent glow
 * - White-hot optical core sprite + wide atmospheric radial scatter halo + thin anamorphic flare streak
 * Returns the glass dome THREE.Mesh with `userData.opticalBeacon` attached for zero-GC animation.
 */
export function createOpticalBeaconRig(
  colorHex: number,
  radius = 0.4,
  options?: {
    phaseOffset?: number;
    cadence?: 'aviation' | 'double';
    withHardware?: boolean;
  },
): THREE.Mesh {
  const baseColor = new THREE.Color(colorHex);
  const { collar: collarMat, cap: capMat } = getBeaconHardwareMats();

  const hasHardware = options?.withHardware === true;
  const lensMat = new THREE.MeshStandardMaterial({
    color: baseColor.clone().multiplyScalar(0.32),
    emissive: baseColor.clone(),
    emissiveIntensity: 0.25,
    roughness: 0.16,
    metalness: 0.08,
    transparent: !hasHardware,
    opacity: hasHardware ? 0.94 : 0.0,
    depthWrite: hasHardware,
    visible: hasHardware,
  });

  const dome = new THREE.Mesh(new THREE.SphereGeometry(radius, 12, 8), lensMat);

  if (hasHardware) {
    const collar = new THREE.Mesh(
      new THREE.CylinderGeometry(radius * 1.16, radius * 1.28, radius * 0.62, 12),
      collarMat,
    );
    collar.position.y = -radius * 0.72;
    collar.userData.sharedMaterial = true;
    dome.add(collar);

    const flange = new THREE.Mesh(
      new THREE.TorusGeometry(radius * 1.06, radius * 0.09, 6, 14),
      capMat,
    );
    flange.rotation.x = Math.PI / 2;
    flange.position.y = -radius * 0.42;
    flange.userData.sharedMaterial = true;
    dome.add(flange);

    const cap = new THREE.Mesh(
      new THREE.CylinderGeometry(radius * 0.36, radius * 0.62, radius * 0.18, 10),
      capMat,
    );
    cap.position.y = radius * 0.96;
    cap.userData.sharedMaterial = true;
    dome.add(cap);
  }

  const coreTex = getOpticalFlareCoreTex();
  const haloTex = getSoftGlowHaloTexture();
  const streakTex = getAnamorphicStreakTex();

  const coreMat = new THREE.SpriteMaterial({
    color: new THREE.Color().copy(baseColor).lerp(new THREE.Color(0xffffff), 0.55),
    map: coreTex,
    transparent: true,
    opacity: 0.0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    depthTest: true,
    toneMapped: false,
  });
  const haloMat = new THREE.SpriteMaterial({
    color: baseColor.clone(),
    map: haloTex,
    transparent: true,
    opacity: 0.0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    depthTest: true,
    toneMapped: false,
  });
  const streakMat = new THREE.SpriteMaterial({
    color: new THREE.Color().copy(baseColor).lerp(new THREE.Color(0xffffff), 0.25),
    map: streakTex,
    transparent: true,
    opacity: 0.0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    depthTest: true,
    toneMapped: false,
  });

  const baseCoreSize = radius * 8.2;
  const baseHaloSize = radius * 21.0;
  const baseStreakW = radius * 22.0;
  const baseStreakH = radius * 2.1;

  const haloSprite = new THREE.Sprite(haloMat);
  haloSprite.scale.set(baseHaloSize, baseHaloSize, 1);
  haloSprite.renderOrder = 13;

  const coreSprite = new THREE.Sprite(coreMat);
  coreSprite.scale.set(baseCoreSize, baseCoreSize, 1);
  coreSprite.renderOrder = 14;

  const streakSprite = new THREE.Sprite(streakMat);
  streakSprite.scale.set(baseStreakW, baseStreakH, 1);
  streakSprite.renderOrder = 15;

  dome.add(haloSprite, coreSprite, streakSprite);

  const rig: OpticalBeaconRig = {
    baseColor,
    lensMat,
    coreMat,
    haloMat,
    streakMat,
    coreSprite,
    haloSprite,
    streakSprite,
    baseCoreSize,
    baseHaloSize,
    baseStreakW,
    baseStreakH,
    phaseOffset: options?.phaseOffset ?? 0,
    cadence: options?.cadence ?? 'aviation',
    hasHardware,
  };
  dome.userData.opticalBeacon = rig;
  return dome;
}

const _beaconWhite = new THREE.Color(0xffffff);
const _beaconMixTmp = new THREE.Color();

/**
 * Zero-GC realistic aviation obstruction strobe animation:
 * - Physical lens & housing stay visible at all times (never binary visible = false)
 * - Fast rise into incandescent white-hot pinpoint + wide atmospheric radial scatter
 * - Subtle anamorphic streak at peak flash + smooth exponential thermal decay
 */
export function updateOpticalBeacon(beacon: THREE.Mesh, elapsed: number, index: number): void {
  const rig = beacon.userData.opticalBeacon as OpticalBeaconRig | undefined;
  if (!rig) {
    // Graceful smooth pulse for any legacy non-rig beacon
    const mat = beacon.material;
    const wave = 0.5 + 0.5 * Math.sin(elapsed * 3.8 + index * 1.3);
    const glow = Math.pow(wave, 3.0);
    beacon.visible = true;
    if (mat instanceof THREE.MeshStandardMaterial) {
      mat.emissiveIntensity = 0.15 + glow * 2.4;
    } else if (mat instanceof THREE.MeshBasicMaterial) {
      mat.transparent = true;
      mat.opacity = 0.2 + glow * 0.8;
    }
    return;
  }

  let flash = 0;
  if (rig.cadence === 'double') {
    const period = 1.85;
    let t = (elapsed + rig.phaseOffset * period + index * 0.43) % period;
    if (t < 0) t += period;
    const f1 = t < 0.045 ? t / 0.045 : Math.exp(-(t - 0.045) / 0.14);
    const dt2 = t - 0.22;
    const f2 = dt2 < 0 ? 0 : dt2 < 0.045 ? dt2 / 0.045 : Math.exp(-(dt2 - 0.045) / 0.18);
    flash = Math.min(1, Math.max(f1, f2 * 0.92));
  } else {
    // Classic slow rooftop aviation obstruction beacon (incandescent swell + lingering red afterglow)
    const period = 2.15;
    let t = (elapsed + rig.phaseOffset * period + index * 0.71) % period;
    if (t < 0) t += period;
    if (t < 0.22) {
      const u = t / 0.22;
      flash = u * u * (3 - 2 * u);
    } else {
      flash = Math.exp(-(t - 0.22) / 0.46);
    }
  }
  if (flash < 0.005) flash = 0;

  // Lens dome smoothly shifts from dark ruby/tinted glass to incandescent hot center (when hardware is enabled)
  if (rig.hasHardware) {
    rig.lensMat.emissiveIntensity = 0.12 + flash * 3.2;
    rig.lensMat.color.copy(rig.baseColor).multiplyScalar(0.28).lerp(_beaconWhite, flash * 0.52);
  }

  // Hot white-tinted optical pinpoint core
  _beaconMixTmp.copy(rig.baseColor).lerp(_beaconWhite, 0.28 + flash * 0.58);
  rig.coreMat.color.copy(_beaconMixTmp);
  rig.coreMat.opacity = 0.07 + flash * 0.9;
  const cScale = 0.52 + flash * 0.62;
  rig.coreSprite.scale.set(rig.baseCoreSize * cScale, rig.baseCoreSize * cScale, 1);

  // Soft wide atmospheric radial scatter halo (never a solid hard circle)
  rig.haloMat.color.copy(rig.baseColor);
  rig.haloMat.opacity = 0.03 + flash * 0.34;
  const hScale = 0.65 + flash * 0.55;
  rig.haloSprite.scale.set(rig.baseHaloSize * hScale, rig.baseHaloSize * hScale, 1);

  // Subtle horizontal anamorphic lens flare streak appearing cleanly around peak flash
  const streakPeak = Math.pow(flash, 1.85);
  rig.streakMat.opacity = streakPeak * 0.42;
  const sx = 0.35 + streakPeak * 0.85;
  const sy = 0.65 + streakPeak * 0.42;
  rig.streakSprite.scale.set(rig.baseStreakW * sx, rig.baseStreakH * sy, 1);
}

interface CarMaterialPalette {
  primaryMat: THREE.MeshPhysicalMaterial;
  accentMat: THREE.MeshStandardMaterial;
  steelMat: THREE.MeshStandardMaterial;
  armorMat: THREE.MeshStandardMaterial;
  chromeMat: THREE.MeshStandardMaterial;
  rubberMat: THREE.MeshStandardMaterial;
  caliperMat: THREE.MeshStandardMaterial;
  glassMat: THREE.MeshPhysicalMaterial;
  headlightMat: THREE.MeshStandardMaterial;
  taillightMat: THREE.MeshStandardMaterial;
  plasmaMat: THREE.MeshStandardMaterial;
  exhaustGlowMat: THREE.MeshStandardMaterial;
}

function addTubeSegment(
  parent: THREE.Object3D,
  x1: number,
  y1: number,
  z1: number,
  x2: number,
  y2: number,
  z2: number,
  radius: number,
  mat: THREE.Material,
  radialSegments = 8,
): THREE.Mesh {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const dz = z2 - z1;
  const len = Math.hypot(dx, dy, dz) || 0.01;
  const geo = new THREE.CylinderGeometry(radius, radius, len, radialSegments);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set((x1 + x2) * 0.5, (y1 + y2) * 0.5, (z1 + z2) * 0.5);
  const dir = new THREE.Vector3(dx / len, dy / len, dz / len);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
  mesh.castShadow = true;
  parent.add(mesh);
  return mesh;
}

function buildDetailedWheel(
  radius: number,
  width: number,
  sideSign: number,
  lugCount: number,
  mats: CarMaterialPalette,
  options: { lugHeight?: number; shockTiltX?: number; shockLength?: number; beadlock?: boolean } = {},
): { pivot: THREE.Group; spinner: THREE.Group } {
  const pivot = new THREE.Group();
  const spinner = new THREE.Group();
  pivot.add(spinner);

  const lugH = options.lugHeight ?? 0.045;
  const carcassR = radius - lugH * 0.55;

  // 1. Матова гумова шина із заокругленими плечима
  const tireGeo = new THREE.CylinderGeometry(carcassR, carcassR, width, 28);
  tireGeo.rotateZ(Math.PI / 2);
  const tire = new THREE.Mesh(tireGeo, mats.rubberMat);
  tire.castShadow = true;
  tire.receiveShadow = true;
  spinner.add(tire);

  // 2. Рельєфні боковини шини (зовнішня та внутрішня)
  [-width * 0.44, width * 0.44].forEach((sx) => {
    const wall = new THREE.Mesh(new THREE.TorusGeometry(carcassR * 0.8, width * 0.15, 8, 24), mats.rubberMat);
    wall.rotation.y = Math.PI / 2;
    wall.position.x = sx;
    spinner.add(wall);
  });

  // 3. Об'ємний протектор (ґрунтозачепи або шашки сліків)
  const lugGeo = new THREE.BoxGeometry(width * 0.86, lugH * 1.4, (2 * Math.PI * carcassR) / (lugCount * 2.1));
  for (let i = 0; i < lugCount; i++) {
    const a = (i / lugCount) * Math.PI * 2;
    const lug = new THREE.Mesh(lugGeo, mats.rubberMat);
    lug.position.set(0, Math.cos(a) * carcassR, Math.sin(a) * carcassR);
    lug.rotation.x = -a;
    spinner.add(lug);
  }

  // 4. Глибокий обод диска (Deep-dish barrel) + роздвоєні 5-спицеві промені + центральна гайка
  const rimR = carcassR * 0.6;
  const barrelGeo = new THREE.CylinderGeometry(rimR, rimR, width * 0.92, 20);
  barrelGeo.rotateZ(Math.PI / 2);
  const barrel = new THREE.Mesh(barrelGeo, mats.armorMat);
  spinner.add(barrel);

  // Хромована полиця обода (Lip)
  const outerLip = new THREE.Mesh(new THREE.TorusGeometry(rimR * 0.98, 0.032, 8, 24), mats.chromeMat);
  outerLip.rotation.y = Math.PI / 2;
  outerLip.position.x = sideSign * (width * 0.45);
  spinner.add(outerLip);

  // Ступиця та центральна спортивна гайка
  const hubGeo = new THREE.CylinderGeometry(rimR * 0.3, rimR * 0.34, width * 0.98, 14);
  hubGeo.rotateZ(Math.PI / 2);
  const hub = new THREE.Mesh(hubGeo, mats.steelMat);
  const centerLock = new THREE.Mesh(new THREE.CylinderGeometry(rimR * 0.16, rimR * 0.18, 0.08, 6), mats.caliperMat);
  centerLock.rotation.z = Math.PI / 2;
  centerLock.position.x = sideSign * (width * 0.5);
  spinner.add(hub, centerLock);

  // 5 подвійних спиць із легким вильотом назовні
  const spokeGeo = new THREE.BoxGeometry(0.05, rimR * 1.84, rimR * 0.16);
  for (let s = 0; s < 5; s++) {
    const spoke = new THREE.Mesh(spokeGeo, mats.accentMat);
    spoke.position.x = sideSign * (width * 0.38);
    spoke.rotation.x = (s / 5) * Math.PI;
    spinner.add(spoke);
  }

  // Посилене кільце бідлока з болтами для позашляховиків
  if (options.beadlock) {
    const lockRing = new THREE.Mesh(new THREE.TorusGeometry(rimR * 0.94, 0.04, 8, 20), mats.chromeMat);
    lockRing.rotation.y = Math.PI / 2;
    lockRing.position.x = sideSign * (width * 0.47);
    spinner.add(lockRing);
  }

  // 5. Гальмівний ротор та супорт (не обертаються разом із колесом)
  const rotorGeo = new THREE.CylinderGeometry(rimR * 0.82, rimR * 0.82, 0.045, 20);
  rotorGeo.rotateZ(Math.PI / 2);
  const rotor = new THREE.Mesh(rotorGeo, mats.chromeMat);
  rotor.position.x = -sideSign * (width * 0.24);
  pivot.add(rotor);

  const caliper = new THREE.Mesh(
    new THREE.BoxGeometry(0.12, rimR * 0.48, rimR * 0.38),
    mats.caliperMat,
  );
  caliper.position.set(-sideSign * (width * 0.24), rimR * 0.44, -rimR * 0.36);
  pivot.add(caliper);

  // 6. Реалістичний Coil-Over амортизатор із витками пружини + подвійний важіль підвіски
  const shockLen = options.shockLength ?? 0.65;
  const tilt = options.shockTiltX ?? -sideSign * 0.32;
  const shockGroup = new THREE.Group();
  shockGroup.position.set(-sideSign * (width * 0.36), radius * 0.28, 0);
  shockGroup.rotation.z = tilt;

  const damper = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.04, shockLen, 10), mats.chromeMat);
  damper.position.y = shockLen * 0.5;
  shockGroup.add(damper);

  // 5 реальних витків пружини замість суцільного циліндра
  const coilCount = 5;
  for (let c = 0; c < coilCount; c++) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.082, 0.022, 6, 14), mats.accentMat);
    ring.rotation.x = Math.PI / 2 + 0.15;
    ring.position.y = shockLen * (0.24 + (c / coilCount) * 0.48);
    shockGroup.add(ring);
  }

  // V-подібний нижній важіль підвіски (Wishbone)
  [-0.14, 0.14].forEach((armZ) => {
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.055, 0.08), mats.steelMat);
    arm.position.set(-sideSign * 0.22, -radius * 0.16, armZ * 0.6);
    arm.rotation.y = armZ * 1.4;
    pivot.add(arm);
  });

  pivot.add(shockGroup);

  return { pivot, spinner };
}

function buildHoverSkiPod(
  sideSign: number,
  mats: CarMaterialPalette,
): { pivot: THREE.Group; spinner: THREE.Group } {
  const pivot = new THREE.Group();
  const spinner = new THREE.Group();

  // Силовий пілон підвіски + гідравлічний демпфер
  const strut = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.11, 0.32), mats.steelMat);
  strut.position.set(-sideSign * 0.25, 0.22, 0);
  strut.rotation.z = sideSign * 0.28;
  pivot.add(strut);

  // Аеродинамічний корпус гондоли
  const housing = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.2, 1.38), mats.armorMat);
  housing.position.set(0, 0.06, 0);
  housing.castShadow = true;
  pivot.add(housing);

  // Загнутий носок лижі + титанова накладка
  const skiNose = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.09, 0.74), mats.primaryMat);
  skiNose.position.set(0, -0.02, 0.84);
  skiNose.rotation.x = -0.26;
  const edgeBlade = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.12, 1.55), mats.chromeMat);
  edgeBlade.position.set(sideSign * 0.28, -0.05, 0.1);
  pivot.add(skiNose, edgeBlade);

  // Нижнє антигравітаційне кільце
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.04, 10, 20), mats.plasmaMat);
  ring.rotation.x = Math.PI / 2;
  ring.position.set(0, -0.06, 0);
  pivot.add(ring);

  // Роторна турбіна всередині гондоли (6 лопатей під кутом)
  spinner.position.set(0, 0.08, 0);
  const fanCore = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.16, 14), mats.chromeMat);
  fanCore.rotation.z = Math.PI / 2;
  spinner.add(fanCore);
  for (let b = 0; b < 6; b++) {
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.03, 0.11), mats.plasmaMat);
    blade.rotation.x = (b / 6) * Math.PI;
    blade.rotation.z = 0.25;
    spinner.add(blade);
  }
  pivot.add(spinner);

  return { pivot, spinner };
}

function buildRearTrackPod(
  sideSign: number,
  mats: CarMaterialPalette,
): { pivot: THREE.Group; spinners: THREE.Object3D[] } {
  const pivot = new THREE.Group();
  const spinners: THREE.Object3D[] = [];

  // Броньована балка гусеничного візка
  const frame = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.36, 1.72), mats.armorMat);
  frame.position.set(0, 0.08, 0);
  frame.castShadow = true;
  pivot.add(frame);

  // Скруглений гусеничний контур (трапецієподібний профіль замість прямокутної коробки)
  const trackShape = new THREE.Shape();
  trackShape.moveTo(-0.56, -0.28);
  trackShape.lineTo(0.56, -0.28);
  trackShape.lineTo(0.82, 0.02);
  trackShape.lineTo(0.56, 0.28);
  trackShape.lineTo(-0.56, 0.28);
  trackShape.lineTo(-0.82, 0.02);
  trackShape.closePath();

  const beltGeo = new THREE.ExtrudeGeometry(trackShape, {
    depth: 0.58,
    bevelEnabled: true,
    bevelThickness: 0.02,
    bevelSize: 0.02,
    bevelSegments: 2,
  });
  beltGeo.rotateY(Math.PI / 2);
  beltGeo.translate(-0.29, -0.02, 0);
  const belt = new THREE.Mesh(beltGeo, mats.rubberMat);
  belt.castShadow = true;
  pivot.add(belt);

  // Металеві ґрунтозачепи по всій стрічці
  for (let i = -3; i <= 3; i++) {
    const cleat = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.045, 0.07), mats.steelMat);
    cleat.position.set(0, -0.32, i * 0.2);
    const topCleat = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.045, 0.07), mats.steelMat);
    topCleat.position.set(0, 0.28, i * 0.2);
    pivot.add(cleat, topCleat);
  }

  // Ведучі зірочки спереду/ззаду + опорний каток знизу
  [-0.54, 0, 0.54].forEach((zOff, idx) => {
    const isDriveWheel = idx !== 1;
    const r = isDriveWheel ? 0.25 : 0.18;
    const yOff = isDriveWheel ? 0.02 : -0.1;

    const sprocket = new THREE.Group();
    sprocket.position.set(sideSign * 0.21, yOff, zOff);

    const disc = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.22, 16), mats.steelMat);
    disc.rotation.z = Math.PI / 2;
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.45, r * 0.45, 0.26, 12), mats.plasmaMat);
    cap.rotation.z = Math.PI / 2;
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.24, r * 1.5, 0.06), mats.accentMat);

    sprocket.add(disc, cap, bar);
    pivot.add(sprocket);
    spinners.push(sprocket);
  });

  // Посилений важіль кріплення до корпусу
  const arm = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.12, 0.36), mats.steelMat);
  arm.position.set(-sideSign * 0.28, 0.16, 0);
  pivot.add(arm);

  return { pivot, spinners };
}

interface CarHullBuildResult {
  exhaustOffsets: THREE.Vector3[];
  cockpitHiddenMeshes: THREE.Object3D[];
}

function buildDuneCrusher(bodyGroup: THREE.Group, mats: CarMaterialPalette): CarHullBuildResult {
  // 1. Багатошарове днище + ребристий передній захист картера (Skid Plate)
  const bellyPan = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.16, 3.5), mats.armorMat);
  bellyPan.position.set(0, 0.68, 0);
  bellyPan.castShadow = true;

  const frontSkid = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.08, 0.92), mats.steelMat);
  frontSkid.position.set(0, 0.85, 1.96);
  frontSkid.rotation.x = -0.54;
  bodyGroup.add(bellyPan, frontSkid);

  // Ребра жорсткості на передньому захисті
  [-0.36, 0, 0.36].forEach((rx) => {
    const rib = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.11, 0.86), mats.chromeMat);
    rib.position.set(rx, 0.85, 1.96);
    rib.rotation.x = -0.54;
    bodyGroup.add(rib);
  });

  // 2. Аеродинамічний гранований монокок (ExtrudeGeometry із плавним профілем капота)
  const noseShape = new THREE.Shape();
  noseShape.moveTo(-1.38, 0.04);
  noseShape.lineTo(1.86, 0.04);
  noseShape.lineTo(1.94, 0.22); // Агресивний скошений ніс
  noseShape.lineTo(1.55, 0.42);
  noseShape.lineTo(0.62, 0.72); // Плавний перехід у капот
  noseShape.lineTo(-0.88, 0.72);
  noseShape.lineTo(-1.38, 0.46);
  noseShape.closePath();

  const hullGeo = new THREE.ExtrudeGeometry(noseShape, {
    depth: 1.12,
    bevelEnabled: true,
    bevelThickness: 0.09,
    bevelSize: 0.07,
    bevelSegments: 4,
  });
  hullGeo.rotateY(-Math.PI / 2);
  hullGeo.translate(0.56, 0.7, 0);
  const hull = new THREE.Mesh(hullGeo, mats.primaryMat);
  hull.castShadow = true;
  bodyGroup.add(hull);

  // Повітрозабірник на капоті (Hood Scoop)
  const scoopGeo = new THREE.CylinderGeometry(0.18, 0.28, 0.65, 4);
  scoopGeo.rotateY(Math.PI / 4);
  scoopGeo.rotateX(Math.PI / 2);
  const hoodScoop = new THREE.Mesh(scoopGeo, mats.armorMat);
  hoodScoop.scale.set(1.4, 0.45, 1);
  hoodScoop.position.set(0, 1.32, 1.12);
  hoodScoop.rotation.x = 0.26;
  bodyGroup.add(hoodScoop);

  // 3. Вигнуті колісні арки (використовуємо mats.primaryMat із DoubleSide, щоб працювала перефарбовка)
  mats.primaryMat.side = THREE.DoubleSide;
  const createCurvedFender = (radius: number, width: number, arcAngle: number) => {
    const fenderGeo = new THREE.CylinderGeometry(
      radius,
      radius * 0.96,
      width,
      16,
      1,
      true,
      Math.PI * 0.5 - arcAngle * 0.5,
      arcAngle,
    );
    fenderGeo.rotateZ(Math.PI / 2);
    const mesh = new THREE.Mesh(fenderGeo, mats.primaryMat);
    mesh.castShadow = true;
    return mesh;
  };

  [-0.84, 0.84].forEach((sx) => {
    const side = Math.sign(sx);
    // Скошені бічні повітроводи (Side Pods)
    const pod = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.24, 1.95), mats.armorMat);
    pod.position.set(sx, 0.86, 0.02);
    pod.rotation.z = -side * 0.18;

    // Вигнуті передні та задні колісні арки над колесами
    const frontArch = createCurvedFender(0.68, 0.42, Math.PI * 0.68);
    frontArch.position.set(sx * 1.4, 0.62, 1.38);

    const rearArch = createCurvedFender(0.72, 0.48, Math.PI * 0.72);
    rearArch.position.set(sx * 1.42, 0.62, -1.38);

    bodyGroup.add(pod, frontArch, rearArch);
  });

  // 4. Відкритий салон (спортивні ковші + підголівники, видимі під каркасом)
  [-0.26, 0.26].forEach((seatX) => {
    const seatBack = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.36, 0.1), mats.armorMat);
    seatBack.position.set(seatX, 1.5, -0.32);
    seatBack.rotation.x = -0.22;
    const headrest = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.18, 0.11), mats.accentMat);
    headrest.position.set(seatX, 1.72, -0.38);
    bodyGroup.add(seatBack, headrest);
  });

  // 5. Трубчастий каркас безпеки (Roll-Cage) із діагональними розкосами та X-розтяжкою
  [-0.56, 0.56].forEach((cx) => {
    addTubeSegment(bodyGroup, cx, 1.28, 0.82, cx * 0.84, 1.88, 0.16, 0.052, mats.accentMat, 12);
    addTubeSegment(bodyGroup, cx * 0.84, 1.88, 0.16, cx * 0.84, 1.88, -0.82, 0.052, mats.accentMat, 12);
    addTubeSegment(bodyGroup, cx * 0.84, 1.88, -0.82, cx, 1.15, -1.62, 0.052, mats.steelMat, 12);
    // Бічний силовий поріг-відбійник (Nerf Bar) із подвійним кріпленням до рами
    addTubeSegment(bodyGroup, cx * 1.46, 0.76, 0.86, cx * 1.46, 0.76, -0.86, 0.048, mats.steelMat, 10);
    addTubeSegment(bodyGroup, cx * 0.92, 0.78, 0.92, cx * 1.46, 0.76, 0.86, 0.045, mats.steelMat, 10);
    addTubeSegment(bodyGroup, cx * 0.92, 0.78, -0.92, cx * 1.46, 0.76, -0.86, 0.045, mats.steelMat, 10);
    // Діагональний захист дверей
    addTubeSegment(bodyGroup, cx * 0.95, 0.95, 0.65, cx * 0.92, 1.38, -0.55, 0.04, mats.accentMat, 10);
  });
  addTubeSegment(bodyGroup, -0.47, 1.88, 0.16, 0.47, 1.88, 0.16, 0.052, mats.accentMat, 12);
  addTubeSegment(bodyGroup, -0.47, 1.88, -0.82, 0.47, 1.88, -0.82, 0.052, mats.accentMat, 12);
  addTubeSegment(bodyGroup, -0.47, 1.88, -0.82, 0.56, 1.15, -1.62, 0.038, mats.steelMat, 10);
  addTubeSegment(bodyGroup, 0.47, 1.88, -0.82, -0.56, 1.15, -1.62, 0.038, mats.steelMat, 10);

  // 6. Броньоване вітрове скло з козирком
  const visor = new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.44, 0.06), mats.glassMat);
  visor.position.set(0, 1.56, 0.48);
  visor.rotation.x = -0.54;
  const visorGuard = new THREE.Mesh(new THREE.BoxGeometry(1.08, 0.09, 0.11), mats.armorMat);
  visorGuard.position.set(0, 1.72, 0.34);
  visorGuard.rotation.x = -0.54;
  bodyGroup.add(visor, visorGuard);
  const cockpitHiddenMeshes: THREE.Object3D[] = [visor, visorGuard];

  // 7. Деталізований V6 Twin-Turbo двигун ззаду
  const crankCase = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.38, 0.85), mats.steelMat);
  crankCase.position.set(0, 1.12, -1.14);
  bodyGroup.add(crankCase);

  [-0.24, 0.24].forEach((vx) => {
    const side = Math.sign(vx);
    const cylHead = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.26, 0.78), mats.armorMat);
    cylHead.position.set(vx, 1.32, -1.14);
    cylHead.rotation.z = -side * 0.48;

    const valveCover = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.08, 0.76), mats.accentMat);
    valveCover.position.set(vx * 1.15, 1.43, -1.14);
    valveCover.rotation.z = -side * 0.48;

    const turbo = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.065, 10, 18), mats.chromeMat);
    turbo.position.set(vx * 1.65, 1.24, -1.35);
    turbo.rotation.y = Math.PI / 2;

    bodyGroup.add(cylHead, valveCover, turbo);
  });

  // Похилий інтеркулер
  const intercooler = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.26, 0.12), mats.chromeMat);
  intercooler.position.set(0, 1.56, -0.96);
  intercooler.rotation.x = 0.35;
  bodyGroup.add(intercooler);

  // Вихлопні труби
  const exhaustOffsets: THREE.Vector3[] = [];
  [-0.36, 0.36].forEach((ex) => {
    addTubeSegment(bodyGroup, ex, 1.15, -1.42, ex * 1.15, 1.38, -2.02, 0.072, mats.chromeMat, 12);
    const mufflerTip = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.072, 0.18, 12, 1, true), mats.steelMat);
    mufflerTip.rotation.x = Math.PI * 0.36;
    mufflerTip.position.set(ex * 1.14, 1.36, -1.98);

    const tipGlow = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.06, 12), mats.exhaustGlowMat);
    tipGlow.rotation.x = Math.PI * 0.36;
    tipGlow.position.set(ex * 1.15, 1.38, -2.02);

    bodyGroup.add(mufflerTip, tipGlow);
    exhaustOffsets.push(new THREE.Vector3(ex * 1.15, 1.38, -2.08));
  });

  // Задній 4-секційний аеродинамічний дифузор
  const diffBase = new THREE.Mesh(new THREE.BoxGeometry(1.26, 0.12, 0.38), mats.armorMat);
  diffBase.position.set(0, 0.68, -1.82);
  diffBase.rotation.x = 0.18;
  bodyGroup.add(diffBase);
  [-0.45, -0.15, 0.15, 0.45].forEach((fx) => {
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.24, 0.4), mats.steelMat);
    fin.position.set(fx, 0.61, -1.86);
    bodyGroup.add(fin);
  });

  // 8. Трубчастий силовий таран (Pre-Runner Bull-Bar + Лебідка + Шипи)
  addTubeSegment(bodyGroup, -0.86, 0.88, 2.08, -0.52, 0.92, 2.32, 0.055, mats.steelMat, 10);
  addTubeSegment(bodyGroup, -0.52, 0.92, 2.32, 0.52, 0.92, 2.32, 0.055, mats.steelMat, 10);
  addTubeSegment(bodyGroup, 0.52, 0.92, 2.32, 0.86, 0.88, 2.08, 0.055, mats.steelMat, 10);
  addTubeSegment(bodyGroup, -0.55, 0.92, 2.32, -0.38, 1.18, 2.22, 0.045, mats.accentMat, 10);
  addTubeSegment(bodyGroup, -0.38, 1.18, 2.22, 0.38, 1.18, 2.22, 0.045, mats.accentMat, 10);
  addTubeSegment(bodyGroup, 0.38, 1.18, 2.22, 0.55, 0.92, 2.32, 0.045, mats.accentMat, 10);

  const winch = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.36, 14), mats.chromeMat);
  winch.rotation.z = Math.PI / 2;
  winch.position.set(0, 0.96, 2.24);
  bodyGroup.add(winch);

  [-0.64, -0.26, 0.26, 0.64].forEach((sx) => {
    const spike = new THREE.Mesh(new THREE.ConeGeometry(0.068, 0.38, 8), mats.chromeMat);
    spike.rotation.x = Math.PI / 2;
    spike.position.set(sx, 0.9, 2.48);
    bodyGroup.add(spike);
  });

  // 9. Тактична 4-ствольна ракетна турель на даху
  const turretRing = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.38, 0.12, 16), mats.steelMat);
  turretRing.position.set(0, 1.94, -0.32);

  const podBox = new THREE.Mesh(new THREE.BoxGeometry(0.74, 0.42, 1.02), mats.armorMat);
  podBox.position.set(0, 2.18, -0.28);
  podBox.castShadow = true;

  [-0.4, 0.4].forEach((px) => {
    const cheek = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.36, 0.88), mats.primaryMat);
    cheek.position.set(px, 2.18, -0.28);
    bodyGroup.add(cheek);
  });

  const sensorBox = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.12, 0.34), mats.steelMat);
  sensorBox.position.set(0, 2.44, -0.15);
  const sensorLens = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.04, 12), mats.plasmaMat);
  sensorLens.rotation.x = Math.PI / 2;
  sensorLens.position.set(0, 2.44, 0.03);
  bodyGroup.add(turretRing, podBox, sensorBox, sensorLens);

  [-0.18, 0.18].forEach((rx) => {
    [2.08, 2.28].forEach((ry) => {
      const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.072, 1.1, 12), mats.chromeMat);
      tube.rotation.x = Math.PI / 2;
      tube.position.set(rx, ry, -0.24);
      const warhead = new THREE.Mesh(new THREE.ConeGeometry(0.062, 0.15, 10), mats.exhaustGlowMat);
      warhead.rotation.x = Math.PI / 2;
      warhead.position.set(rx, ry, 0.34);
      bodyGroup.add(tube, warhead);
    });
  });

  return { exhaustOffsets, cockpitHiddenMeshes };
}

function buildV8Interceptor(bodyGroup: THREE.Group, mats: CarMaterialPalette): CarHullBuildResult {
  // 1. Клиноподібне силове днище (драг-посадка: занижений ніс, піднята корма)
  const undertray = new THREE.Mesh(new THREE.BoxGeometry(1.98, 0.2, 4.35), mats.armorMat);
  undertray.position.set(0, 0.46, 0.02);
  undertray.rotation.x = 0.048;
  undertray.castShadow = true;
  bodyGroup.add(undertray);

  // 2. Агресивний силует маслкара з плавними металевими фасками (bevelSegments: 4)
  const bodyShape = new THREE.Shape();
  bodyShape.moveTo(-2.06, 0.02);
  bodyShape.lineTo(2.14, 0.02);
  bodyShape.lineTo(2.08, 0.44);
  bodyShape.lineTo(0.76, 0.66); // Мускулистий перехід капота
  bodyShape.lineTo(0.24, 1.18); // Лобове скло
  bodyShape.lineTo(-1.08, 1.2); // Дах фастбека
  bodyShape.lineTo(-1.88, 0.78); // Задня стійка
  bodyShape.lineTo(-2.06, 0.68);
  bodyShape.closePath();

  const bodyGeo = new THREE.ExtrudeGeometry(bodyShape, {
    depth: 1.8,
    bevelEnabled: true,
    bevelThickness: 0.1,
    bevelSize: 0.08,
    bevelSegments: 4,
  });
  bodyGeo.rotateY(-Math.PI / 2);
  bodyGeo.translate(0.9, 0.48, 0);
  const hull = new THREE.Mesh(bodyGeo, mats.primaryMat);
  hull.rotation.x = 0.042;
  hull.castShadow = true;
  bodyGroup.add(hull);

  // Рельєфна решітка радіатора спереду з перемичкою
  const grille = new THREE.Mesh(new THREE.BoxGeometry(1.66, 0.32, 0.1), mats.armorMat);
  grille.position.set(0, 0.74, 2.13);
  const grilleCenter = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.34, 0.14), mats.chromeMat);
  grilleCenter.position.set(0, 0.74, 2.14);
  bodyGroup.add(grille, grilleCenter);

  // 3. М'язисті Widebody-арки (DoubleSide на mats.accentMat, щоб працювала перефарбовка) та пороги
  mats.accentMat.side = THREE.DoubleSide;
  const createMuscleArch = (radius: number, width: number, arc: number) => {
    const geo = new THREE.CylinderGeometry(
      radius,
      radius * 0.94,
      width,
      20,
      1,
      true,
      Math.PI * 0.5 - arc * 0.5,
      arc,
    );
    geo.rotateZ(Math.PI / 2);
    const mesh = new THREE.Mesh(geo, mats.accentMat);
    mesh.castShadow = true;
    return mesh;
  };

  [-0.98, 0.98].forEach((sx) => {
    const side = Math.sign(sx);
    // Аеродинамічні бічні пороги з повітрозабірниками перед задніми колесами
    const skirt = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.16, 2.48), mats.armorMat);
    skirt.position.set(sx, 0.44, 0);
    skirt.rotation.z = -side * 0.15;

    const sideScoop = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.24, 0.55), mats.steelMat);
    sideScoop.position.set(sx * 1.02, 0.66, -0.58);

    // Вигнуті розширювачі колісних арок над передніми та гігантськими задніми колесами
    const frontArch = createMuscleArch(0.54, 0.34, Math.PI * 0.72);
    frontArch.position.set(sx * 1.1, 0.44, 1.38);

    const rearArch = createMuscleArch(0.76, 0.56, Math.PI * 0.78);
    rearArch.position.set(sx * 1.18, 0.64, -1.36);

    bodyGroup.add(skirt, sideScoop, frontArch, rearArch);
  });

  // 4. Броньоване лобове скло + рельєфні жалюзі на задньому фастбеку
  const ws = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.48, 0.08), mats.glassMat);
  ws.position.set(0, 1.38, 0.44);
  ws.rotation.x = -0.54;
  bodyGroup.add(ws);

  const sunVisor = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.11, 0.12), mats.armorMat);
  sunVisor.position.set(0, 1.54, 0.32);
  sunVisor.rotation.x = -0.54;
  bodyGroup.add(sunVisor);
  const cockpitHiddenMeshes: THREE.Object3D[] = [ws, sunVisor];

  for (let i = 0; i < 4; i++) {
    const rearLouver = new THREE.Mesh(new THREE.BoxGeometry(1.38 - i * 0.04, 0.05, 0.22), mats.armorMat);
    rearLouver.position.set(0, 1.58 - i * 0.13, -1.12 - i * 0.21);
    rearLouver.rotation.x = 0.38;
    bodyGroup.add(rearLouver);
  }

  // 5. Деталізований компресор V8 з ременем, шківами та впускними патрубками
  const manifold = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.34, 0.88), mats.armorMat);
  manifold.position.set(0, 1.18, 1.15);
  bodyGroup.add(manifold);

  [-0.34, 0.34].forEach((mx) => {
    for (let p = 0; p < 4; p++) {
      const runner = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.22, 8), mats.steelMat);
      runner.rotation.z = Math.sign(mx) * 0.45;
      runner.position.set(mx, 1.24, 0.86 + p * 0.19);
      bodyGroup.add(runner);
    }
  });

  const blower = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.32, 0.78), mats.chromeMat);
  blower.position.set(0, 1.44, 1.15);

  const scoopBase = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.24, 0.68), mats.chromeMat);
  scoopBase.position.set(0, 1.7, 1.18);
  bodyGroup.add(blower, scoopBase);

  [-0.17, 0, 0.17].forEach((bx) => {
    const butterfly = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.072, 0.06, 14), mats.caliperMat);
    butterfly.rotation.x = Math.PI / 2;
    butterfly.position.set(bx, 1.7, 1.53);
    bodyGroup.add(butterfly);
  });

  const belt = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.38, 0.05), mats.rubberMat);
  belt.position.set(0, 1.44, 1.58);
  bodyGroup.add(belt);
  [1.28, 1.56].forEach((py) => {
    const pulley = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.1, 14), mats.steelMat);
    pulley.rotation.x = Math.PI / 2;
    pulley.position.set(0, py, 1.6);
    bodyGroup.add(pulley);
  });

  // 6. Клиноподібний таранний відвал зі сталевими іклами
  const plow = new THREE.Mesh(new THREE.BoxGeometry(2.14, 0.32, 0.44), mats.steelMat);
  plow.position.set(0, 0.46, 2.26);
  plow.rotation.x = 0.26;
  const plowLip = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.08, 0.22), mats.accentMat);
  plowLip.position.set(0, 0.34, 2.42);
  bodyGroup.add(plow, plowLip);

  [-0.86, -0.43, 0, 0.43, 0.86].forEach((tx) => {
    const blade = new THREE.Mesh(new THREE.ConeGeometry(0.085, 0.42, 6), mats.chromeMat);
    blade.rotation.x = Math.PI / 2;
    blade.position.set(tx, 0.44, 2.58);
    bodyGroup.add(blade);
  });

  // 7. 4 вихлопні труби + драг-вілібар + дифузор + антикрило
  const exhaustOffsets: THREE.Vector3[] = [];
  [-0.64, -0.44, 0.44, 0.64].forEach((ex) => {
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.085, 0.64, 12), mats.chromeMat);
    pipe.rotation.x = Math.PI / 2 - 0.18;
    pipe.position.set(ex, 0.56, -2.14);
    const glow = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.06, 12), mats.exhaustGlowMat);
    glow.rotation.x = Math.PI / 2 - 0.18;
    glow.position.set(ex, 0.61, -2.42);
    bodyGroup.add(pipe, glow);
    if (Math.abs(ex) > 0.5) exhaustOffsets.push(new THREE.Vector3(ex, 0.62, -2.46));
  });

  const diffuser = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.14, 0.44), mats.armorMat);
  diffuser.position.set(0, 0.48, -2.02);
  bodyGroup.add(diffuser);
  [-0.6, -0.2, 0.2, 0.6].forEach((fx) => {
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.26, 0.45), mats.steelMat);
    fin.position.set(fx, 0.44, -2.05);
    bodyGroup.add(fin);
  });

  // Драг-упор ззаду (Wheelie Bar) з опорними коліщатками
  [-0.38, 0.38].forEach((wbx) => {
    addTubeSegment(bodyGroup, wbx, 0.52, -2.0, wbx * 0.7, 0.32, -2.68, 0.032, mats.steelMat, 8);
    const caster = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.06, 12), mats.rubberMat);
    caster.rotation.z = Math.PI / 2;
    caster.position.set(wbx * 0.7, 0.32, -2.68);
    bodyGroup.add(caster);
  });

  // Вигнуте антикрило з торцевими шайбами
  const wingDeck = new THREE.Mesh(new THREE.BoxGeometry(2.06, 0.07, 0.44), mats.accentMat);
  wingDeck.position.set(0, 1.68, -1.84);
  wingDeck.rotation.x = 0.12;
  wingDeck.castShadow = true;
  bodyGroup.add(wingDeck);
  [-0.58, 0.58].forEach((wx) => {
    const pylon = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.48, 0.28), mats.steelMat);
    pylon.position.set(wx, 1.44, -1.82);
    const endplate = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.36, 0.56), mats.armorMat);
    endplate.position.set(wx * 1.78, 1.68, -1.84);
    bodyGroup.add(pylon, endplate);
  });

  // 8. Спарена автогармата на даху з дульними гальмами та коробом набоїв
  const turretBase = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.38, 0.12, 16), mats.steelMat);
  turretBase.position.set(0, 1.72, -0.45);
  const turretBody = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.22, 0.62), mats.armorMat);
  turretBody.position.set(0, 1.84, -0.45);
  const ammoDrum = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.24, 14), mats.accentMat);
  ammoDrum.rotation.z = Math.PI / 2;
  ammoDrum.position.set(0.42, 1.84, -0.48);
  bodyGroup.add(turretBase, turretBody, ammoDrum);

  [-0.2, 0.2].forEach((gx) => {
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.06, 0.96, 12), mats.chromeMat);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(gx, 1.84, 0.02);

    const muzzle = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.068, 0.16, 10), mats.armorMat);
    muzzle.rotation.x = Math.PI / 2;
    muzzle.position.set(gx, 1.84, 0.52);

    bodyGroup.add(barrel, muzzle);
  });

  return { exhaustOffsets, cockpitHiddenMeshes };
}

function buildHoverViper(bodyGroup: THREE.Group, mats: CarMaterialPalette): CarHullBuildResult {
  // Static footprint lock: matches scaled GLB (6.75m L × 4.39m W × 2.33m H) from frame 0 across every quality tier
  const hvGroup = new THREE.Group();
  hvGroup.scale.set(1.56, 1.38, 1.42);
  hvGroup.position.set(0, -0.14, 0);
  bodyGroup.add(hvGroup);

  // 1. Аеродинамічний клиноподібний фюзеляж із глибокими фасками
  const wedgeShape = new THREE.Shape();
  wedgeShape.moveTo(0, 2.58);
  wedgeShape.lineTo(1.24, -0.45);
  wedgeShape.lineTo(1.38, -1.95);
  wedgeShape.lineTo(0.55, -2.15);
  wedgeShape.lineTo(0, -1.88);
  wedgeShape.lineTo(-0.55, -2.15);
  wedgeShape.lineTo(-1.38, -1.95);
  wedgeShape.lineTo(-1.24, -0.45);
  wedgeShape.closePath();

  const wedgeGeo = new THREE.ExtrudeGeometry(wedgeShape, {
    depth: 0.34,
    bevelEnabled: true,
    bevelThickness: 0.11,
    bevelSize: 0.09,
    bevelSegments: 4,
  });
  wedgeGeo.rotateX(-Math.PI / 2);
  const wedgeMesh = new THREE.Mesh(wedgeGeo, mats.primaryMat);
  wedgeMesh.position.y = 0.62;
  wedgeMesh.castShadow = true;
  hvGroup.add(wedgeMesh);

  // Нижній кілевий обтічник
  const keel = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.18, 3.6), mats.armorMat);
  keel.position.set(0, 0.56, -0.1);
  hvGroup.add(keel);

  // 2. Обтічний кокпіт із силовими дугами
  const spine = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.28, 3.25), mats.armorMat);
  spine.position.set(0, 0.98, -0.15);
  const canopy = new THREE.Mesh(new THREE.CapsuleGeometry(0.44, 1.28, 8, 16), mats.glassMat);
  canopy.rotation.x = Math.PI / 2;
  canopy.scale.set(1.0, 1.0, 0.82);
  canopy.position.set(0, 1.16, 0.26);
  hvGroup.add(spine, canopy);
  const cockpitHiddenMeshes: THREE.Object3D[] = [canopy];

  [0.68, 0.18, -0.32].forEach((rz) => {
    const rib = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.038, 8, 16, Math.PI), mats.steelMat);
    rib.position.set(0, 1.16, rz);
    hvGroup.add(rib);
    cockpitHiddenMeshes.push(rib);
  });

  // 3. Похилі бічні повітрозабірники та передні канарди (ПГО)
  [-1.02, 1.02].forEach((sx) => {
    const side = Math.sign(sx);
    const intake = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.34, 1.75), mats.armorMat);
    intake.position.set(sx, 0.88, -0.75);
    intake.rotation.z = -side * 0.14;

    const intakeGlow = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.18, 0.1), mats.plasmaMat);
    intakeGlow.position.set(sx, 0.88, 0.14);

    const canard = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.05, 0.42), mats.accentMat);
    canard.position.set(sx * 0.72, 0.72, 1.65);
    canard.rotation.y = -side * 0.35;
    canard.rotation.z = -side * 0.12;

    hvGroup.add(intake, intakeGlow, canard);
  });

  // 4. Відкритий плазмовий реактор на спині з магнітними кільцями
  const reactorCore = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 1.12, 16), mats.plasmaMat);
  reactorCore.rotation.x = Math.PI / 2;
  reactorCore.position.set(0, 1.24, -1.05);
  hvGroup.add(reactorCore);

  [-0.72, -1.05, -1.38].forEach((rz) => {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.31, 0.042, 8, 18), mats.chromeMat);
    ring.position.set(0, 1.24, rz);
    hvGroup.add(ring);
  });

  // 5. Подвійні кілі з вихлопом та 5-секційний дифузор
  [-0.92, 0.92].forEach((wx) => {
    const side = Math.sign(wx);
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.74, 0.92), mats.accentMat);
    fin.position.set(wx, 1.32, -1.68);
    fin.rotation.z = -side * 0.28;
    fin.rotation.x = -0.18;
    hvGroup.add(fin);
  });
  [-0.6, -0.3, 0, 0.3, 0.6].forEach((dx) => {
    const strake = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.26, 0.55), mats.armorMat);
    strake.position.set(dx, 0.55, -2.02);
    hvGroup.add(strake);
  });

  // 4 іонні сопла з форсажними камерами (вирівняні з GLB-моделлю з 1-го кадру)
  const exhaustOffsets: THREE.Vector3[] = [
    new THREE.Vector3(-0.52, 1.29, -3.38),
    new THREE.Vector3(0.52, 1.29, -3.38),
  ];
  [-0.52, -0.22, 0.22, 0.52].forEach((ex, idx) => {
    const yPos = 0.82 + (idx === 1 || idx === 2 ? 0.14 : 0);
    const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.19, 0.44, 14), mats.chromeMat);
    nozzle.rotation.x = Math.PI / 2;
    nozzle.position.set(ex, yPos, -2.08);
    const core = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.08, 14), mats.plasmaMat);
    core.rotation.x = Math.PI / 2;
    core.position.set(ex, yPos, -2.28);
    hvGroup.add(nozzle, core);
  });

  // Носові таранні леза та спарені лазерні гармати на крилах
  [-0.24, 0.24].forEach((bx) => {
    const ramBlade = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.74, 6), mats.chromeMat);
    ramBlade.rotation.x = Math.PI / 2;
    ramBlade.position.set(bx, 0.72, 2.58);
    hvGroup.add(ramBlade);
  });
  [-0.86, 0.86].forEach((gx) => {
    const cannon = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.11, 1.18, 12), mats.steelMat);
    cannon.rotation.x = Math.PI / 2;
    cannon.position.set(gx, 1.05, 0.75);
    const coil = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.095, 0.28, 12), mats.plasmaMat);
    coil.rotation.x = Math.PI / 2;
    coil.position.set(gx, 1.05, 1.25);
    hvGroup.add(cannon, coil);
  });

  return { exhaustOffsets, cockpitHiddenMeshes };
}

function buildIronRhino(bodyGroup: THREE.Group, mats: CarMaterialPalette): CarHullBuildResult {
  // 1. Силова лонжеронна рама 6×6
  const frame = new THREE.Mesh(new THREE.BoxGeometry(2.08, 0.28, 4.72), mats.steelMat);
  frame.position.set(0, 0.62, 0);
  frame.castShadow = true;
  bodyGroup.add(frame);

  // 2. Профільований броньований силует пікапа (замість 2 накладених коробок)
  const truckProfile = new THREE.Shape();
  truckProfile.moveTo(-2.28, 0.04); // Корма
  truckProfile.lineTo(2.26, 0.04); // Ніс
  truckProfile.lineTo(2.32, 0.48); // Решітка радіатора
  truckProfile.lineTo(1.18, 0.68); // Похилий капот
  truckProfile.lineTo(0.84, 1.24); // Лобове скло
  truckProfile.lineTo(-0.56, 1.24); // Дах бронекабіни
  truckProfile.lineTo(-0.68, 0.72); // Стінка кузова
  truckProfile.lineTo(-2.28, 0.72); // Борт кузова
  truckProfile.closePath();

  const hullGeo = new THREE.ExtrudeGeometry(truckProfile, {
    depth: 1.88,
    bevelEnabled: true,
    bevelThickness: 0.09,
    bevelSize: 0.07,
    bevelSegments: 3,
  });
  hullGeo.rotateY(-Math.PI / 2);
  hullGeo.translate(0.94, 0.72, 0);
  const hull = new THREE.Mesh(hullGeo, mats.primaryMat);
  hull.castShadow = true;
  bodyGroup.add(hull);

  // Броньована решітка радіатора з вертикальними жалюзі
  const grilleFrame = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.38, 0.12), mats.armorMat);
  grilleFrame.position.set(0, 1.02, 2.32);
  bodyGroup.add(grilleFrame);
  for (let gx = -0.68; gx <= 0.68; gx += 0.22) {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.34, 0.15), mats.chromeMat);
    bar.position.set(gx, 1.02, 2.33);
    bodyGroup.add(bar);
  }

  // 3. Вигнуті колісні арки над усіма 6 колесами + силові підніжки
  mats.armorMat.side = THREE.DoubleSide;
  const createHeavyArch = () => {
    const arc = Math.PI * 0.72;
    const geo = new THREE.CylinderGeometry(0.68, 0.64, 0.48, 18, 1, true, Math.PI * 0.5 - arc * 0.5, arc);
    geo.rotateZ(Math.PI / 2);
    const mesh = new THREE.Mesh(geo, mats.armorMat);
    mesh.castShadow = true;
    return mesh;
  };

  [-1.08, 1.08].forEach((sx) => {
    const side = Math.sign(sx);
    // Важкий поріг-підніжка
    const step = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.16, 3.85), mats.steelMat);
    step.position.set(sx * 1.05, 0.68, -0.02);
    bodyGroup.add(step);

    // 3 арки на кожен бік (6×6)
    [1.46, -0.04, -1.52].forEach((wz) => {
      const arch = createHeavyArch();
      arch.position.set(sx * 1.12, 0.62, wz);
      bodyGroup.add(arch);
    });

    // Навісні похилі бронеплити на дверях і бортах
    [0.25, -1.35].forEach((az) => {
      const plate = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.46, 1.15), mats.armorMat);
      plate.position.set(sx * 0.98, 1.24, az);
      plate.rotation.z = -side * 0.12;
      bodyGroup.add(plate);
    });
  });

  // 4. Бронещиток кабіни з оглядовою щілиною та прожекторами на даху
  const wsGlass = new THREE.Mesh(new THREE.BoxGeometry(1.66, 0.42, 0.08), mats.glassMat);
  wsGlass.position.set(0, 1.72, 1.05);
  wsGlass.rotation.x = -0.52;
  const upperVisor = new THREE.Mesh(new THREE.BoxGeometry(1.76, 0.18, 0.14), mats.armorMat);
  upperVisor.position.set(0, 1.85, 0.98);
  upperVisor.rotation.x = -0.52;
  const lowerVisor = new THREE.Mesh(new THREE.BoxGeometry(1.76, 0.14, 0.14), mats.armorMat);
  lowerVisor.position.set(0, 1.56, 1.14);
  lowerVisor.rotation.x = -0.52;
  bodyGroup.add(wsGlass, upperVisor, lowerVisor);
  const cockpitHiddenMeshes: THREE.Object3D[] = [wsGlass, upperVisor, lowerVisor];

  // Люстра тактичних прожекторів на даху кабіни
  const lightBar = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.12, 0.18), mats.steelMat);
  lightBar.position.set(0, 2.06, 0.72);
  bodyGroup.add(lightBar);
  [-0.54, -0.18, 0.18, 0.54].forEach((lx) => {
    const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.08, 12), mats.headlightMat);
    lamp.rotation.x = Math.PI / 2;
    lamp.position.set(lx, 2.06, 0.82);
    bodyGroup.add(lamp);
  });

  // Повітрозабірник на капоті
  const hoodBulge = new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.2, 1.15), mats.armorMat);
  hoodBulge.position.set(0, 1.44, 1.58);
  hoodBulge.rotation.x = 0.14;
  const intakeSlit = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.1, 0.12), mats.exhaustGlowMat);
  intakeSlit.position.set(0, 1.44, 2.15);
  bodyGroup.add(hoodBulge, intakeSlit);

  // 5. Вертикальні фурові вихлопи з перфорованими кожухами та зрізом
  const exhaustOffsets: THREE.Vector3[] = [];
  [-0.86, 0.86].forEach((sx) => {
    const stack = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.11, 1.42, 14), mats.chromeMat);
    stack.position.set(sx, 1.98, -0.68);
    stack.castShadow = true;

    const shield = new THREE.Mesh(
      new THREE.CylinderGeometry(0.135, 0.135, 0.78, 12, 1, true),
      mats.armorMat,
    );
    shield.position.set(sx, 1.76, -0.68);

    const flare = new THREE.Mesh(new THREE.CylinderGeometry(0.125, 0.095, 0.18, 14), mats.steelMat);
    flare.position.set(sx, 2.62, -0.68);

    const tipGlow = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.06, 12), mats.exhaustGlowMat);
    tipGlow.position.set(sx, 2.68, -0.68);

    bodyGroup.add(stack, shield, flare, tipGlow);
    exhaustOffsets.push(new THREE.Vector3(sx, 2.68, -0.68));
  });

  // 6. Бульдозерний відвал із гідравлічними циліндрами та зубами
  const plowBeam = new THREE.Mesh(new THREE.BoxGeometry(2.68, 0.52, 0.34), mats.steelMat);
  plowBeam.position.set(0, 0.74, 2.52);
  plowBeam.rotation.x = -0.18;
  plowBeam.castShadow = true;

  const plowTop = new THREE.Mesh(new THREE.BoxGeometry(2.56, 0.24, 0.28), mats.accentMat);
  plowTop.position.set(0, 1.04, 2.42);
  plowTop.rotation.x = -0.42;
  bodyGroup.add(plowBeam, plowTop);

  [-0.78, 0.78].forEach((hx) => {
    addTubeSegment(bodyGroup, hx, 0.92, 2.15, hx, 0.76, 2.48, 0.065, mats.chromeMat, 10);
  });

  [-1.02, -0.51, 0, 0.51, 1.02].forEach((tx) => {
    const tooth = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.46, 6), mats.chromeMat);
    tooth.rotation.x = Math.PI / 2;
    tooth.position.set(tx, 0.64, 2.84);
    bodyGroup.add(tooth);
  });

  // Задній силовий бампер із буксирувальними гаками
  const rearBumper = new THREE.Mesh(new THREE.BoxGeometry(2.26, 0.3, 0.34), mats.steelMat);
  rearBumper.position.set(0, 0.66, -2.35);
  bodyGroup.add(rearBumper);
  [-0.65, 0.65].forEach((hx) => {
    const hook = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.03, 6, 12), mats.accentMat);
    hook.position.set(hx, 0.66, -2.54);
    bodyGroup.add(hook);
  });

  // 7. Важка баштова турель у кузові з дульними гальмами та коробами БК
  const cupola = new THREE.Mesh(new THREE.CylinderGeometry(0.66, 0.82, 0.32, 16), mats.armorMat);
  cupola.position.set(0, 1.56, -1.42);
  const turretHead = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.4, 0.82), mats.steelMat);
  turretHead.position.set(0, 1.88, -1.4);
  turretHead.castShadow = true;
  bodyGroup.add(cupola, turretHead);

  [-0.28, 0.28].forEach((gx) => {
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.082, 1.38, 12), mats.chromeMat);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(gx, 1.94, -0.58);

    const jacket = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.105, 0.56, 12), mats.armorMat);
    jacket.rotation.x = Math.PI / 2;
    jacket.position.set(gx, 1.94, -0.84);

    const brake = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.14, 0.18), mats.armorMat);
    brake.position.set(gx, 1.94, 0.12);

    const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.26, 14), mats.accentMat);
    drum.rotation.z = Math.PI / 2;
    drum.position.set(gx * 2.05, 1.88, -1.36);

    bodyGroup.add(barrel, jacket, brake, drum);
  });

  return { exhaustOffsets, cockpitHiddenMeshes };
}

function buildHavocTitan(bodyGroup: THREE.Group, mats: CarMaterialPalette): CarHullBuildResult {
  // 1. Низьке карбонове днище + задній 5-канальний дифузор
  const undertray = new THREE.Mesh(new THREE.BoxGeometry(2.16, 0.16, 4.56), mats.armorMat);
  undertray.position.set(0, 0.44, 0.04);
  undertray.castShadow = true;
  bodyGroup.add(undertray);

  // Задній дифузор під бампером
  [-0.72, -0.36, 0, 0.36, 0.72].forEach((dx) => {
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.24, 0.54), mats.armorMat);
    fin.position.set(dx, 0.42, -2.06);
    bodyGroup.add(fin);
  });

  // 2. Аеродинамічний клиноподібний монокок із глибокими фасками
  const bodyShape = new THREE.Shape();
  bodyShape.moveTo(-2.14, 0.02);
  bodyShape.lineTo(2.24, 0.02);
  bodyShape.lineTo(2.18, 0.36); // Гострий ніс гіперкара
  bodyShape.lineTo(0.92, 0.66); // Плавний підйом передніх крил
  bodyShape.lineTo(0.28, 1.06); // Лінія скління
  bodyShape.lineTo(-1.16, 1.08); // Подовжена моторна палуба
  bodyShape.lineTo(-2.04, 0.72); // Задній спойлер-хвіст
  bodyShape.closePath();

  const bodyGeo = new THREE.ExtrudeGeometry(bodyShape, {
    depth: 1.98,
    bevelEnabled: true,
    bevelThickness: 0.12,
    bevelSize: 0.1,
    bevelSegments: 5,
  });
  bodyGeo.rotateY(-Math.PI / 2);
  bodyGeo.translate(0.99, 0.48, 0);
  const bodyMesh = new THREE.Mesh(bodyGeo, mats.primaryMat);
  bodyMesh.castShadow = true;
  bodyGroup.add(bodyMesh);

  // Центральний аеродинамічний кіль-повітрозабірник на моторному відсіку
  const spineIntake = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.22, 1.35), mats.armorMat);
  spineIntake.position.set(0, 1.54, -0.95);
  const spineCore = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.1, 0.08), mats.plasmaMat);
  spineCore.position.set(0, 1.54, -0.26);
  bodyGroup.add(spineIntake, spineCore);

  // 3. Вигнуті Widebody-крила (DoubleSide на mats.accentMat), бічні спліттери та вінглети
  mats.accentMat.side = THREE.DoubleSide;
  const createHyperFender = (radius: number, width: number, arc: number) => {
    const geo = new THREE.CylinderGeometry(
      radius,
      radius * 0.94,
      width,
      22,
      1,
      true,
      Math.PI * 0.5 - arc * 0.5,
      arc,
    );
    geo.rotateZ(Math.PI / 2);
    const mesh = new THREE.Mesh(geo, mats.accentMat);
    mesh.castShadow = true;
    return mesh;
  };

  [-1.08, 1.08].forEach((sx) => {
    const side = Math.sign(sx);
    // Карбонові леза бічних порогів із вертикальними вінглетами
    const skirt = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.12, 2.75), mats.armorMat);
    skirt.position.set(sx * 1.04, 0.44, 0);
    const sideWinglet = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.26, 0.34), mats.accentMat);
    sideWinglet.position.set(sx * 1.15, 0.52, -0.78);
    sideWinglet.rotation.y = side * 0.2;

    // Вигнуті колісні арки під низькопрофільні шини гіперкара
    const frontArch = createHyperFender(0.62, 0.36, Math.PI * 0.72);
    frontArch.position.set(sx * 1.08, 0.5, 1.36);

    const rearArch = createHyperFender(0.66, 0.42, Math.PI * 0.75);
    rearArch.position.set(sx * 1.1, 0.5, -1.42);

    bodyGroup.add(skirt, sideWinglet, frontArch, rearArch);
  });

  // 4. Краплеподібний ліхтар кабіни + подвійні турбозабірники на капоті
  const canopy = new THREE.Mesh(new THREE.CapsuleGeometry(0.56, 1.15, 10, 20), mats.glassMat);
  canopy.rotation.x = Math.PI / 2;
  canopy.scale.set(1.18, 0.75, 0.68);
  canopy.position.set(0, 1.38, -0.14);
  bodyGroup.add(canopy);
  const cockpitHiddenMeshes: THREE.Object3D[] = [canopy];

  // Силові бронедуги навколо скла
  [0.24, -0.45].forEach((rz) => {
    const rib = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.042, 8, 18, Math.PI), mats.armorMat);
    rib.scale.set(1.1, 0.72, 1);
    rib.position.set(0, 1.36, rz);
    bodyGroup.add(rib);
    cockpitHiddenMeshes.push(rib);
  });

  // Подвійні скульптурні турбозабірники на капоті з плазмовим підсвічуванням
  [-0.4, 0.4].forEach((sx) => {
    const intake = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.2, 0.74), mats.chromeMat);
    intake.position.set(sx, 1.24, 1.24);
    intake.rotation.x = 0.08;

    const intakeLip = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.23, 0.12), mats.armorMat);
    intakeLip.position.set(sx, 1.22, 1.58);

    const glow = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.11, 0.06), mats.plasmaMat);
    glow.position.set(sx, 1.22, 1.63);

    bodyGroup.add(intake, intakeLip, glow);
  });

  // 5. Передній карбоновий спліттер із вінглетами та титановими іклами
  const splitter = new THREE.Mesh(new THREE.BoxGeometry(2.36, 0.12, 0.62), mats.armorMat);
  splitter.position.set(0, 0.44, 2.34);
  const splitterAccent = new THREE.Mesh(new THREE.BoxGeometry(2.38, 0.05, 0.14), mats.accentMat);
  splitterAccent.position.set(0, 0.44, 2.62);
  bodyGroup.add(splitter, splitterAccent);

  // Торцеві стабілізатори спліттера (Dive Planes)
  [-1.18, 1.18].forEach((wx) => {
    const endplate = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.28, 0.56), mats.steelMat);
    endplate.position.set(wx, 0.54, 2.32);
    bodyGroup.add(endplate);
  });

  [-0.76, -0.26, 0.26, 0.76].forEach((tx) => {
    const spike = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.4, 6), mats.chromeMat);
    spike.rotation.x = Math.PI / 2;
    spike.position.set(tx, 0.45, 2.74);
    bodyGroup.add(spike);
  });

  // 6. Двоповерхове GT-антикрило з вигнутими пілонами та 4 плазмові вихлопи
  const wingTop = new THREE.Mesh(new THREE.BoxGeometry(2.44, 0.07, 0.46), mats.accentMat);
  wingTop.position.set(0, 1.74, -1.88);
  wingTop.rotation.x = 0.1;
  wingTop.castShadow = true;

  const wingLow = new THREE.Mesh(new THREE.BoxGeometry(2.08, 0.06, 0.34), mats.armorMat);
  wingLow.position.set(0, 1.48, -1.86);
  bodyGroup.add(wingTop, wingLow);

  [-0.64, 0.64].forEach((wx) => {
    const strut = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.64, 0.32), mats.steelMat);
    strut.position.set(wx, 1.44, -1.86);
    strut.rotation.x = -0.14;

    const endplate = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.44, 0.62), mats.armorMat);
    endplate.position.set(wx * 1.9, 1.66, -1.88);
    bodyGroup.add(strut, endplate);
  });

  const exhaustOffsets: THREE.Vector3[] = [];
  [-0.64, -0.34, 0.34, 0.64].forEach((ex, idx) => {
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.105, 0.46, 14), mats.chromeMat);
    pipe.rotation.x = Math.PI / 2;
    pipe.position.set(ex, 0.58, -2.24);

    const glow = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.068, 0.06, 14), mats.plasmaMat);
    glow.rotation.x = Math.PI / 2;
    glow.position.set(ex, 0.58, -2.47);

    bodyGroup.add(pipe, glow);
    if (idx === 0 || idx === 3) exhaustOffsets.push(new THREE.Vector3(ex, 0.58, -2.5));
  });

  // 7. Подвійні рейкові гармати (Twin Dorsal Railguns) із плазмовим каналом
  [-0.64, 0.64].forEach((gx) => {
    const mount = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 0.16, 12), mats.steelMat);
    mount.position.set(gx, 1.48, -0.25);

    const breech = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.22, 0.68), mats.armorMat);
    breech.position.set(gx, 1.62, -0.32);

    [-0.065, 0.065].forEach((ry) => {
      const railBar = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.045, 0.96), mats.chromeMat);
      railBar.position.set(gx, 1.62 + ry, 0.36);
      bodyGroup.add(railBar);
    });

    const plasmaCore = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.04, 0.88), mats.plasmaMat);
    plasmaCore.position.set(gx, 1.62, 0.34);

    bodyGroup.add(mount, breech, plasmaCore);
  });

  return { exhaustOffsets, cockpitHiddenMeshes };
}

/**
 * Procedural 1:1 fallback 3D model for Selene-Cyber (CustomCyberpunkCar.glb).
 * Matches exact Draco-measured normalized bounds: W = 2.553, H = 1.612, L = 6.200 (yaw = 0, front = +Z).
 * Headlights: (±0.794, 0.650, +2.74..+2.86) cyan blades.
 * Taillights: (±0.715, 1.066, -2.90) red/orange horizontal bars.
 * Exhausts:   (±0.28, 0.556, -2.96) twin central jet diffuser ducts.
 * Wheels:     front (±1.224, 0.512, +1.668), rear (±1.248, 0.513, -1.648), r ≈ 0.50.
 */
function buildSeleneCyber(bodyGroup: THREE.Group, mats: CarMaterialPalette): CarHullBuildResult {
  const stealthMat = new THREE.MeshPhysicalMaterial({
    color: 0x161922,
    roughness: 0.44,
    metalness: 0.16,
    clearcoat: 0.1,
    clearcoatRoughness: 0.5,
    envMapIntensity: 0.38,
  });
  const carbonTrimMat = new THREE.MeshStandardMaterial({
    color: 0x0a0d14,
    roughness: 0.68,
    metalness: 0.35,
  });
  const cyanGlowMat = new THREE.MeshStandardMaterial({
    color: 0x67e8f9,
    emissive: 0x22d3ee,
    emissiveIntensity: 1.25,
    roughness: 0.2,
    metalness: 0.1,
  });
  const rearBarGlowMat = new THREE.MeshStandardMaterial({
    color: 0xff6b35,
    emissive: 0xff3b18,
    emissiveIntensity: 1.35,
    roughness: 0.2,
    metalness: 0.1,
  });

  // 1. Ground-hugging beveled carbon undertray & sculpted front aero splitter (matches Node[3])
  const undertray = new THREE.Mesh(new THREE.BoxGeometry(2.14, 0.14, 5.48), carbonTrimMat);
  undertray.position.set(0, 0.22, 0.02);
  undertray.castShadow = true;
  bodyGroup.add(undertray);

  const frontSplitter = new THREE.Mesh(new THREE.BoxGeometry(2.28, 0.10, 0.92), carbonTrimMat);
  frontSplitter.position.set(0, 0.18, 2.56);
  frontSplitter.castShadow = true;
  const splitterLip = new THREE.Mesh(new THREE.BoxGeometry(2.16, 0.04, 0.12), mats.chromeMat);
  splitterLip.position.set(0, 0.24, 2.98);
  bodyGroup.add(frontSplitter, splitterLip);

  // 2. Main low-slung cyberpunk wedge monocoque matching exact 10-slice GLB Z profile
  const hullShape = new THREE.Shape();
  hullShape.moveTo(-2.98, 0.28); // lower rear tail
  hullShape.lineTo(2.96, 0.24); // low nose tip
  hullShape.lineTo(2.92, 0.66); // front fascia edge
  hullShape.lineTo(2.18, 0.92); // low sloping hood
  hullShape.lineTo(1.22, 1.12); // windshield base
  hullShape.lineTo(0.28, 1.44); // cabin roof front
  hullShape.lineTo(-0.78, 1.46); // roof apex (total ≈ 1.61 with bevel)
  hullShape.lineTo(-1.95, 1.32); // fastback louvre slope
  hullShape.lineTo(-2.92, 1.24); // tall rear deck lip
  hullShape.lineTo(-3.04, 0.86); // vertical rear transom
  hullShape.closePath();

  const hullGeo = new THREE.ExtrudeGeometry(hullShape, {
    depth: 1.98,
    bevelEnabled: true,
    bevelThickness: 0.14,
    bevelSize: 0.12,
    bevelSegments: 4,
  });
  hullGeo.rotateY(-Math.PI / 2);
  hullGeo.translate(0.99, 0.0, 0.0);
  const hullMesh = new THREE.Mesh(hullGeo, stealthMat);
  hullMesh.castShadow = true;
  hullMesh.receiveShadow = true;
  bodyGroup.add(hullMesh);

  // 3. Flared widebody haunches, rocker skirts & side intake blades (W = 2.553)
  [-1, 1].forEach((side) => {
    const skirt = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.18, 2.38), carbonTrimMat);
    skirt.position.set(side * 1.12, 0.26, 0.02);
    const skirtGlow = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.035, 1.95), cyanGlowMat);
    skirtGlow.position.set(side * 1.23, 0.30, 0.02);

    const frontFender = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.50, 1.36), stealthMat);
    frontFender.position.set(side * 1.07, 0.68, 1.66);
    frontFender.castShadow = true;

    const rearHaunch = new THREE.Mesh(new THREE.BoxGeometry(0.40, 0.64, 1.56), stealthMat);
    rearHaunch.position.set(side * 1.09, 0.82, -1.64);
    rearHaunch.castShadow = true;

    const sideBlade = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.34, 0.72), mats.chromeMat);
    sideBlade.position.set(side * 1.19, 0.66, -0.58);
    sideBlade.rotation.y = side * 0.14;

    bodyGroup.add(skirt, skirtGlow, frontFender, rearHaunch, sideBlade);
  });

  // 4. Smoked stealth canopy & armored rear engine louvers
  const canopy = new THREE.Mesh(new THREE.BoxGeometry(1.64, 0.38, 1.96), mats.glassMat);
  canopy.position.set(0, 1.32, 0.14);
  canopy.rotation.x = 0.14;
  bodyGroup.add(canopy);
  const cockpitHiddenMeshes: THREE.Object3D[] = [canopy];

  for (let i = 0; i < 4; i++) {
    const slat = new THREE.Mesh(new THREE.BoxGeometry(1.38, 0.05, 0.18), carbonTrimMat);
    slat.position.set(0, 1.44 - i * 0.045, -1.08 - i * 0.34);
    slat.rotation.x = -0.18;
    bodyGroup.add(slat);
    cockpitHiddenMeshes.push(slat);
  }

  // Integrated low-profile rear ducktail aero spoiler
  const ducktail = new THREE.Mesh(new THREE.BoxGeometry(2.26, 0.09, 0.42), carbonTrimMat);
  ducktail.position.set(0, 1.36, -2.78);
  ducktail.rotation.x = 0.24;
  ducktail.castShadow = true;
  bodyGroup.add(ducktail);

  // 5. Exact front cyan headlight blades (±0.794, 0.650, +2.74..+2.86)
  [-1, 1].forEach((side) => {
    const hlHousing = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.14, 0.22), carbonTrimMat);
    hlHousing.position.set(side * 0.794, 0.650, 2.74);
    const hlBlade = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.065, 0.10), cyanGlowMat);
    hlBlade.position.set(side * 0.794, 0.650, 2.84);
    hlBlade.rotation.z = side * -0.12;
    bodyGroup.add(hlHousing, hlBlade);
  });

  // 6. Exact rear red/orange LED taillight bars (±0.715, 1.066, -2.902)
  [-1, 1].forEach((side) => {
    const tlBezel = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.11, 0.14), carbonTrimMat);
    tlBezel.position.set(side * 0.715, 1.066, -2.90);
    const tlBar = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.055, 0.08), rearBarGlowMat);
    tlBar.position.set(side * 0.715, 1.066, -2.95);
    bodyGroup.add(tlBezel, tlBar);
  });

  // 7. Rear cyber diffuser housing (Node[1]) + central twin jet thruster bay (Node[2])
  const diffuserBay = new THREE.Mesh(new THREE.BoxGeometry(1.86, 0.50, 0.58), carbonTrimMat);
  diffuserBay.position.set(0, 0.44, -2.72);
  bodyGroup.add(diffuserBay);

  [-0.78, -0.52, 0, 0.52, 0.78].forEach((dx) => {
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.34, 0.36), carbonTrimMat);
    fin.position.set(dx, 0.34, -2.86);
    bodyGroup.add(fin);
  });

  const exhaustOffsets: THREE.Vector3[] = [];
  [-0.28, 0.28].forEach((ex) => {
    const nozzle = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.19, 0.36), mats.chromeMat);
    nozzle.position.set(ex, 0.556, -2.82);
    const core = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.11, 0.06), cyanGlowMat);
    core.position.set(ex, 0.556, -2.98);
    bodyGroup.add(nozzle, core);
    exhaustOffsets.push(new THREE.Vector3(ex, 0.556, -2.96));
  });

  return { exhaustOffsets, cockpitHiddenMeshes };
}

function buildCockpitInterior(
  carId: CarId,
  mats: CarMaterialPalette,
): {
  cockpitGroup: THREE.Group;
  cockpitEyeOffset: THREE.Vector3;
  cockpitLookOffset: THREE.Vector3;
  hoodCamOffset: THREE.Vector3;
  steeringWheel: THREE.Group;
  speedLedMats: THREE.MeshBasicMaterial[];
  nitroBarMesh: THREE.Mesh;
  nitroBarMat: THREE.MeshBasicMaterial;
} {
  const cockpitGroup = new THREE.Group();
  cockpitGroup.visible = false;

  // Per-car calibrated exterior hood / roof-edge camera, forward look target, and console anchor
  let cockpitEyeOffset = new THREE.Vector3(0, 1.72, 0.42);
  let cockpitLookOffset = new THREE.Vector3(0, 1.48, 22);
  let hoodCamOffset = new THREE.Vector3(0, 1.72, 0.42);
  let dashPos = new THREE.Vector3(0, 1.24, 0.50);

  if (carId === 'marauder') {
    cockpitEyeOffset = new THREE.Vector3(0, 1.86, 0.45);
    cockpitLookOffset = new THREE.Vector3(0, 1.56, 22);
    hoodCamOffset = new THREE.Vector3(0, 1.86, 0.45);
    dashPos = new THREE.Vector3(0, 1.39, 0.96);
  } else if (carId === 'battle_trak') {
    cockpitEyeOffset = new THREE.Vector3(0, 2.02, 0.52);
    cockpitLookOffset = new THREE.Vector3(0, 1.66, 22);
    hoodCamOffset = new THREE.Vector3(0, 2.02, 0.52);
    dashPos = new THREE.Vector3(0, 1.44, 1.36);
  } else if (carId === 'air_blade') {
    cockpitEyeOffset = new THREE.Vector3(0, 1.98, 0.56);
    cockpitLookOffset = new THREE.Vector3(0, 1.64, 24);
    hoodCamOffset = new THREE.Vector3(0, 1.98, 0.56);
    dashPos = new THREE.Vector3(0, 1.42, 0.96);
  } else if (carId === 'havoc_titan' || carId === 'omega_archon') {
    cockpitEyeOffset = new THREE.Vector3(0, 1.68, 0.42);
    cockpitLookOffset = new THREE.Vector3(0, 1.40, 22);
    hoodCamOffset = new THREE.Vector3(0, 1.68, 0.42);
    dashPos = new THREE.Vector3(0, 1.18, 0.56);
  } else if (carId === 'selene_cyber') {
    cockpitEyeOffset = new THREE.Vector3(0, 1.62, 0.28);
    cockpitLookOffset = new THREE.Vector3(0, 1.32, 24);
    hoodCamOffset = new THREE.Vector3(0, 1.62, 0.28);
    dashPos = new THREE.Vector3(0, 1.10, 0.46);
  } else if (
    carId === 'spec_chopper' ||
    carId === 'spec_police_chopper' ||
    carId === 'spec_lunar_dropship' ||
    carId === 'spec_mars_tiltjet'
  ) {
    cockpitEyeOffset = new THREE.Vector3(0, 2.05, 0.48);
    cockpitLookOffset = new THREE.Vector3(0, 1.65, 22);
    hoodCamOffset = new THREE.Vector3(0, 2.05, 0.48);
    dashPos = new THREE.Vector3(0, 1.52, 1.36);
  } else if (carId === 'spec_drone') {
    cockpitEyeOffset = new THREE.Vector3(0, 1.52, 0.35);
    cockpitLookOffset = new THREE.Vector3(0, 1.24, 18);
    hoodCamOffset = new THREE.Vector3(0, 1.52, 0.35);
    dashPos = new THREE.Vector3(0, 1.05, 0.75);
  } else if (carId === 'spec_police_car') {
    cockpitEyeOffset = new THREE.Vector3(0, 1.72, 0.44);
    cockpitLookOffset = new THREE.Vector3(0, 1.44, 22);
    hoodCamOffset = new THREE.Vector3(0, 1.72, 0.44);
    dashPos = new THREE.Vector3(0, 1.16, 0.62);
  } else if (carId.startsWith('spec_')) {
    cockpitEyeOffset = new THREE.Vector3(0, 2.12, 0.52);
    cockpitLookOffset = new THREE.Vector3(0, 1.80, 22);
    hoodCamOffset = new THREE.Vector3(0, 2.12, 0.52);
    dashPos = new THREE.Vector3(0, 1.58, 1.48);
  }

  cockpitGroup.position.copy(dashPos);

  const carbonMat = new THREE.MeshStandardMaterial({
    color: 0x0b101b,
    roughness: 0.72,
    metalness: 0.28,
  });
  const bezelMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.42,
    metalness: 0.75,
  });

  // 1. Matte carbon dashboard cowl & recessed instrument binnacle
  const dashDeck = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.12, 0.26), carbonMat);
  dashDeck.position.set(0, 0.0, 0.04);
  const binnacle = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.13, 0.18), bezelMat);
  binnacle.position.set(0, 0.08, 0.02);
  binnacle.rotation.x = -0.35;
  cockpitGroup.add(dashDeck, binnacle);

  // 2. Peripheral A-pillar rollcage framing (keeps center sightline completely unobstructed)
  [-0.58, 0.58].forEach((px) => {
    const sign = Math.sign(px);
    addTubeSegment(cockpitGroup, px, 0.0, 0.14, px * 0.88, 0.46, -0.26, 0.024, mats.armorMat, 8);
    const doorRail = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.05, 0.48), mats.accentMat);
    doorRail.position.set(px + sign * 0.02, -0.04, -0.14);
    cockpitGroup.add(doorRail);
  });

  // 3. Animated Steering Wheel / Combat Yoke
  const steeringWheel = new THREE.Group();
  steeringWheel.position.set(0, 0.06, -0.10);
  steeringWheel.rotation.x = -0.46;

  const rimMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.85, metalness: 0.15 });
  const wheelRim = new THREE.Mesh(new THREE.TorusGeometry(0.145, 0.021, 10, 24), rimMat);
  const topStripe = new THREE.Mesh(
    new THREE.BoxGeometry(0.032, 0.046, 0.048),
    new THREE.MeshBasicMaterial({ color: 0xfacc15 }),
  );
  topStripe.position.set(0, 0.145, 0);
  const centerHub = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.044, 0.04, 14), bezelMat);
  centerHub.rotation.x = Math.PI / 2;
  const spokeH = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.026, 0.022), mats.chromeMat);
  const spokeV = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.14, 0.022), mats.chromeMat);
  spokeV.position.y = -0.07;
  steeringWheel.add(wheelRim, topStripe, centerHub, spokeH, spokeV);
  cockpitGroup.add(steeringWheel);

  // 4. Live Digital Gauge Cluster (8-segment LED RPM/Speed bar + Nitro Charge Bar)
  const screenBg = new THREE.Mesh(
    new THREE.PlaneGeometry(0.46, 0.095),
    new THREE.MeshBasicMaterial({ color: 0x020617 }),
  );
  screenBg.position.set(0, 0.112, -0.065);
  screenBg.rotation.x = Math.PI - 0.36;
  cockpitGroup.add(screenBg);

  const speedLedMats: THREE.MeshBasicMaterial[] = [];
  for (let i = 0; i < 8; i++) {
    const ledColor = i < 4 ? 0x22c55e : i < 6 ? 0xf59e0b : 0xef4444;
    const mat = new THREE.MeshBasicMaterial({ color: ledColor, transparent: true, opacity: 0.2 });
    speedLedMats.push(mat);
    const seg = new THREE.Mesh(new THREE.PlaneGeometry(0.042, 0.024), mat);
    seg.position.set(-0.175 + i * 0.05, 0.132, -0.074);
    seg.rotation.x = Math.PI - 0.36;
    cockpitGroup.add(seg);
  }

  const nitroTrack = new THREE.Mesh(
    new THREE.PlaneGeometry(0.38, 0.016),
    new THREE.MeshBasicMaterial({ color: 0x0f172a }),
  );
  nitroTrack.position.set(0, 0.092, -0.060);
  nitroTrack.rotation.x = Math.PI - 0.36;
  cockpitGroup.add(nitroTrack);

  const nitroBarMat = new THREE.MeshBasicMaterial({ color: 0x22d3ee });
  const nitroBarMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.37, 0.013), nitroBarMat);
  nitroBarMesh.position.set(0, 0.092, -0.062);
  nitroBarMesh.rotation.x = Math.PI - 0.36;
  cockpitGroup.add(nitroBarMesh);

  // 5. Crisp Translucent Windshield Targeting Reticle (upper glass plane)
  const reticleMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.42,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const reticleGroup = new THREE.Group();
  reticleGroup.position.set(0, 0.27, 0.08);
  const retRing = new THREE.Mesh(new THREE.RingGeometry(0.046, 0.052, 20), reticleMat);
  const retDot = new THREE.Mesh(new THREE.CircleGeometry(0.007, 10), reticleMat);
  const tickL = new THREE.Mesh(new THREE.PlaneGeometry(0.025, 0.004), reticleMat);
  tickL.position.x = -0.07;
  const tickR = tickL.clone();
  tickR.position.x = 0.07;
  reticleGroup.add(retRing, retDot, tickL, tickR);
  cockpitGroup.add(reticleGroup);

  return {
    cockpitGroup,
    cockpitEyeOffset,
    cockpitLookOffset,
    hoodCamOffset,
    steeringWheel,
    speedLedMats,
    nitroBarMesh,
    nitroBarMat,
  };
}

let cachedBeamConeTex: THREE.CanvasTexture | null = null;
let cachedSoftHaloTex: THREE.CanvasTexture | null = null;
function getSoftGlowHaloTexture(): THREE.CanvasTexture {
  if (cachedSoftHaloTex) return cachedSoftHaloTex;
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const g = ctx.createRadialGradient(size / 2, size / 2, 1, size / 2, size / 2, size / 2);
  g.addColorStop(0.0, 'rgba(255,255,255,0.95)');
  g.addColorStop(0.22, 'rgba(255,255,255,0.52)');
  g.addColorStop(0.55, 'rgba(255,255,255,0.14)');
  g.addColorStop(1.0, 'rgba(255,255,255,0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  markSharedTexture(tex);
  cachedSoftHaloTex = tex;
  return tex;
}

function getBeamConeFadeTexture(): THREE.CanvasTexture {
  if (cachedBeamConeTex) return cachedBeamConeTex;
  const w = 32;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  // Top (y=0, v=1) is cone apex next to the lamp; bottom (y=h, v=0) fades smoothly to 0
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0.0, 'rgba(255,255,255,0.95)');
  grad.addColorStop(0.12, 'rgba(255,255,255,0.72)');
  grad.addColorStop(0.45, 'rgba(255,255,255,0.28)');
  grad.addColorStop(0.78, 'rgba(255,255,255,0.06)');
  grad.addColorStop(1.0, 'rgba(255,255,255,0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  markSharedTexture(tex);
  cachedBeamConeTex = tex;
  return tex;
}

function smoothstepJS(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

let cachedHeadlightCookieTex: THREE.CanvasTexture | null = null;

// Pre-allocated scratch vectors for zero-allocation per-frame lens flare angle calculations
const _hlWorldPos = new THREE.Vector3();
const _hlWorldFwd = new THREE.Vector3();
const _hlToCam = new THREE.Vector3();
const _hlWorldQuat = new THREE.Quaternion();

/**
 * Generates a 512x512 procedural automotive low-beam projection cookie (SpotLight.map).
 * Projects a WIDE horizontal elliptical band rather than a round circle:
 * - Top 45% (ny < 0.45) is strictly pitch black (#000000) to prevent upward light spill.
 * - Classic European ECE _/ _ asymmetric step-up notch on the right side of the cutoff line.
 * - Horizontally stretched bright core across the lower-middle zone with smooth vertical
 *   falloff toward the front bumper so zero sharp geometric edges appear on the road.
 */
function getHeadlightCookieTexture(): THREE.CanvasTexture {
  if (cachedHeadlightCookieTex) return cachedHeadlightCookieTex;
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const img = ctx.createImageData(size, size);
  const data = img.data;

  for (let py = 0; py < size; py++) {
    const ny = py / (size - 1); // 0 = top (sky/above cutoff), 1 = bottom (near front bumper)
    for (let px = 0; px < size; px++) {
      const nx = px / (size - 1); // 0 = driver left (+X), 1 = right curb (-X)
      const idx = (py * size + px) * 4;

      // Top 45% is strictly pitch black (#000000)
      if (ny < 0.45) {
        data[idx] = 0;
        data[idx + 1] = 0;
        data[idx + 2] = 0;
        data[idx + 3] = 255;
        continue;
      }

      // 1. Classic European ECE _/ _ asymmetric step-up cutoff line:
      //    Left flat shelf at y=0.505 -> crisp ~17° ramp (nx 0.48..0.63) -> upper right shelf at y=0.458
      let cutoffY = 0.505;
      if (nx > 0.48 && nx <= 0.63) {
        const rampT = (nx - 0.48) / 0.15;
        cutoffY = 0.505 - rampT * 0.047;
      } else if (nx > 0.63) {
        cutoffY = 0.458;
      }

      // Crisp horizontal cutoff with zero upward bleed above the line
      if (ny <= cutoffY - 0.008) {
        data[idx] = 0;
        data[idx + 1] = 0;
        data[idx + 2] = 0;
        data[idx + 3] = 255;
        continue;
      }
      const belowCutoff = smoothstepJS(cutoffY - 0.008, cutoffY + 0.014, ny);

      // 2. Intense wide horizontal hotspot band tucked RIGHT below the upper cutoff line
      //    (aimed far down the road near the horizon, not at the bottom foreground!)
      const hx = (nx - 0.51) / 0.27;
      const hy = (ny - 0.535) / 0.055;
      const hotBand = Math.exp(-(hx * hx * 1.2 + hy * hy * 1.8)) * 1.0;

      // 3. Right-shoulder kick peak tucked tightly beneath the ECE step-up shelf
      const rx = (nx - 0.70) / 0.22;
      const ry = (ny - 0.505) / 0.068;
      const rightShoulder = Math.exp(-(rx * rx * 1.25 + ry * ry * 1.6)) * 0.72;

      // 4. Wide horizontal mid-road sheet illuminating both lanes & guardrails
      const ex = (nx - 0.50) / 0.46;
      const ey = (ny - 0.575) / 0.145;
      const wideSheet = Math.exp(-(ex * ex * 1.1 + ey * ey * 1.4)) * 0.76;

      // 5. Softer foreground scattered light fading smoothly down toward the front bumper
      const gx = (nx - 0.50) / 0.44;
      const gy = (ny - 0.74) / 0.20;
      const fgGrad = Math.exp(-(gx * gx * 1.15 + gy * gy * 1.2)) * 0.26;

      // 6. Wide horizontal elliptical outer envelope & soft border falloff (no circle, no hard edges)
      const envX = (nx - 0.50) / 0.495;
      const envY = (ny - 0.67) / 0.325;
      const envR = Math.sqrt(envX * envX + envY * envY);
      const ellipticalMask = 1.0 - smoothstepJS(0.62, 0.99, envR);
      const sideFade = 1.0 - smoothstepJS(0.42, 0.495, Math.abs(nx - 0.5));
      const bottomFade = 1.0 - smoothstepJS(0.84, 0.995, ny);

      const rawBeam = hotBand + rightShoulder + wideSheet + fgGrad;
      const intensity = Math.max(
        0,
        Math.min(1, rawBeam * belowCutoff * ellipticalMask * sideFade * bottomFade),
      );

      const v = Math.round(255 * Math.pow(intensity, 0.88));
      data[idx] = v;
      data[idx + 1] = v;
      data[idx + 2] = v;
      data[idx + 3] = 255;
    }
  }

  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = true;
  markSharedTexture(tex);
  cachedHeadlightCookieTex = tex;
  return tex;
}

/**
 * Gently curved wide horizontal fan geometry for subtle atmospheric headlight mist.
 * Starts spanning both headlights and opens smoothly wide downrange along +Z.
 */
function createWideMistGeometry(
  nearWidth: number,
  farWidth: number,
  length: number,
  widthSegs = 12,
  lengthSegs = 10,
): THREE.BufferGeometry {
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let iz = 0; iz <= lengthSegs; iz++) {
    const v = iz / lengthSegs;
    const z = v * length;
    const halfW = (nearWidth + (farWidth - nearWidth) * Math.pow(v, 0.92)) * 0.5;
    for (let ix = 0; ix <= widthSegs; ix++) {
      const u = ix / widthSegs;
      const nx = u * 2 - 1; // -1..+1
      const x = nx * halfW;
      // Gentle downward dome so the mist reads with subtle 3D volume from low & high angles
      const y = (1 - nx * nx) * 0.22 * (0.25 + 0.75 * v) - v * 0.15;
      positions.push(x, y, z);
      normals.push(0, 1, 0);
      uvs.push(u, v);
    }
  }

  const stride = widthSegs + 1;
  for (let iz = 0; iz < lengthSegs; iz++) {
    for (let ix = 0; ix < widthSegs; ix++) {
      const a = iz * stride + ix;
      const b = a + 1;
      const c = a + stride;
      const d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  return geo;
}

/**
 * Ultra-soft wide horizontal night-air headlight mist shader (base opacity ~0.06).
 * Zero hard edges from any viewing angle: smooth lateral dissolve, exponential distance decay,
 * asymmetric curb-side reach, and soft head-on / edge-on attenuation.
 */
function createWideMistMaterial(opacity: number): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uColorLeft: { value: new THREE.Color(0xeef6ff) },
      uColorRight: { value: new THREE.Color(0xfff4e0) },
      uOpacity: { value: opacity },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vWorldNormal;
      varying vec3 vWorldPos;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        vWorldNormal = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColorLeft;
      uniform vec3 uColorRight;
      uniform float uOpacity;
      varying vec2 vUv;
      varying vec3 vWorldNormal;
      varying vec3 vWorldPos;
      void main() {
        float u = vUv.x; // 0 = right curb (-X), 1 = driver left (+X) depending on winding
        float v = vUv.y; // 0 = near bumper, 1 = far downrange
        float cx = abs(u - 0.5) * 2.0; // 0 center .. 1 outer edge
        // Silky wide horizontal dissolve so zero side borders ever appear
        float latFade = pow(clamp(1.0 - cx, 0.0, 1.0), 1.85);
        // Gentle near fade right past the lenses + exponential atmospheric decay far ahead
        float nearFade = smoothstep(0.0, 0.09, v);
        // Slight asymmetric longer reach on the right curb side (u < 0.5 => -X)
        float rightReach = mix(1.0, 0.78, smoothstep(0.32, 0.72, u));
        float distFade = exp(-v * (2.25 / rightReach)) * (1.0 - smoothstep(0.72, 1.0, v));
        // Subtle grazing angle softening so mist feels volumetric without harsh card visibility
        vec3 toCam = normalize(cameraPosition - vWorldPos);
        float ndotv = abs(dot(normalize(vWorldNormal), toCam));
        float viewSoft = 0.55 + 0.45 * smoothstep(0.0, 0.45, ndotv);
        vec3 col = mix(uColorRight, uColorLeft, smoothstep(0.25, 0.75, u));
        float alpha = uOpacity * nearFade * distFade * latFade * viewSoft;
        gl_FragColor = vec4(col * alpha, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
}

export function buildCombatCar(
  carId: CarId,
  paint: PaintOption,
  textures: ProceduralTextures,
  isSoftwareGl: boolean,
  showWorldHpBar: boolean,
  enableHeadlights = false,
  skipCustomGlb = false,
): CombatCarRig {
  const root = new THREE.Group();
  root.userData.carId = carId;
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(4.8, 6.6),
    new THREE.MeshBasicMaterial({
      map: textures.contactShadow,
      transparent: true,
      depthWrite: false,
      opacity: 0.62,
    }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.04;
  shadow.renderOrder = 1;
  root.add(shadow);

  const lowVisUniform = { value: 0.0 };
  root.userData.lowVisUniform = lowVisUniform;

  const primaryMat = new THREE.MeshPhysicalMaterial({
    color: paint.primary,
    roughness: 0.48,
    metalness: 0.42,
    clearcoat: 0.06,
    clearcoatRoughness: 0.52,
    envMapIntensity: 0.35,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: paint.accent,
    roughness: 0.46,
    metalness: 0.52,
    envMapIntensity: 0.35,
  });
  applyCloseRangeGlareClamp(primaryMat, lowVisUniform);
  applyCloseRangeGlareClamp(accentMat, lowVisUniform);

  const mats: CarMaterialPalette = {
    primaryMat,
    accentMat,
    steelMat: new THREE.MeshStandardMaterial({ color: 0x3b4252, roughness: 0.3, metalness: 0.85 }),
    armorMat: new THREE.MeshStandardMaterial({ color: 0x1e2430, roughness: 0.38, metalness: 0.72 }),
    chromeMat: new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.18, metalness: 0.9 }),
    rubberMat: new THREE.MeshStandardMaterial({ color: 0x11141a, roughness: 0.92, metalness: 0.05 }),
    caliperMat: new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.32, metalness: 0.65 }),
    glassMat: new THREE.MeshPhysicalMaterial({
      color: 0x09111e,
      roughness: 0.08,
      metalness: 0.25,
      clearcoat: 1.0,
      transparent: true,
      opacity: isSoftwareGl ? 0.78 : 0.92,
    }),
    headlightMat: new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: 0xfef08a,
      emissiveIntensity: 2.4,
      roughness: 0.2,
    }),
    taillightMat: new THREE.MeshStandardMaterial({
      color: 0xff2222,
      emissive: 0xff0000,
      emissiveIntensity: 3.0,
      roughness: 0.22,
    }),
    plasmaMat: new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0ea5e9,
      emissiveIntensity: 2.2,
      roughness: 0.2,
      metalness: 0.5,
    }),
    exhaustGlowMat: new THREE.MeshStandardMaterial({
      color: 0xf97316,
      emissive: 0xea580c,
      emissiveIntensity: 1.8,
      roughness: 0.3,
    }),
  };

  const isSpecial = carId.startsWith('spec_');
  let hullRes: CarHullBuildResult;
  let specialWheelSpinners: THREE.Object3D[] = [];
  let specialAnimate: ((dt: number, elapsed: number, steerAngle: number) => void) | undefined;
  let specialSetPaint: ((p: PaintOption) => void) | undefined;
  let specialSetFinish: ((f: HullFinish) => void) | undefined;

  if (isSpecial) {
    const specRig = buildSpecialVehicleHull(
      carId,
      bodyGroup,
      textures,
      enableHeadlights,
      paint,
      'metallic',
    );
    hullRes = {
      exhaustOffsets: specRig.exhaustOffsets,
      cockpitHiddenMeshes: specRig.cockpitHiddenMeshes,
    };
    specialWheelSpinners = specRig.wheelSpinners;
    specialAnimate = specRig.onAnimate;
    specialSetPaint = specRig.setPaint;
    specialSetFinish = specRig.setFinish;
  } else if (carId === 'dirt_devil') {
    hullRes = buildDuneCrusher(bodyGroup, mats);
  } else if (carId === 'marauder') {
    hullRes = buildV8Interceptor(bodyGroup, mats);
  } else if (carId === 'air_blade') {
    hullRes = buildHoverViper(bodyGroup, mats);
  } else if (carId === 'battle_trak') {
    hullRes = buildIronRhino(bodyGroup, mats);
  } else if (carId === 'selene_cyber') {
    hullRes = buildSeleneCyber(bodyGroup, mats);
  } else {
    hullRes = buildHavocTitan(bodyGroup, mats);
  }
  const { exhaustOffsets, cockpitHiddenMeshes } = hullRes;

  const cockpitData = buildCockpitInterior(carId, mats);
  bodyGroup.add(cockpitData.cockpitGroup);

  // Headlights, Taillights & Real PointLight Beams (racer chassis only — special rigs bring their own lights)
  const hlY =
    carId === 'battle_trak'
      ? 1.12
      : carId === 'dirt_devil'
      ? 1.05
      : carId === 'air_blade'
      ? 1.16
      : carId === 'selene_cyber'
      ? 0.65
      : 0.84;
  const hlZ =
    carId === 'battle_trak'
      ? 2.28
      : carId === 'air_blade'
      ? 2.15
      : carId === 'selene_cyber'
      ? 2.86
      : 2.04;
  const hlX =
    carId === 'dirt_devil'
      ? 0.44
      : carId === 'air_blade'
      ? 1.06
      : carId === 'selene_cyber'
      ? 0.794
      : 0.68;
  const tlY =
    carId === 'battle_trak'
      ? 1.14
      : carId === 'air_blade'
      ? 1.18
      : carId === 'selene_cyber'
      ? 1.066
      : 0.86;
  const tlZ =
    carId === 'battle_trak'
      ? -2.28
      : carId === 'air_blade'
      ? -2.90
      : carId === 'selene_cyber'
      ? -2.92
      : -2.04;

  if (!isSpecial && carId !== 'selene_cyber') {
    [-hlX, hlX].forEach((x) => {
      const hl = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.13, 0.1), mats.headlightMat);
      hl.position.set(x, hlY, hlZ);
      const bezel = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.19, 0.08), mats.chromeMat);
      bezel.position.set(x, hlY, hlZ - 0.03);
      bodyGroup.add(hl, bezel);
    });
  }

  const headlightLights: Array<THREE.PointLight | THREE.SpotLight> = [];
  // Chassis-attached optical lens glow halos & subtle wide horizontal front mist
  const headlightBeams = new THREE.Group();
  headlightBeams.visible = false;
  headlightBeams.userData.preserveOnGlb = true;
  // Separate always-mounted dual rear taillight group (preserved on GLB cars!)
  const rearTailGroup = new THREE.Group();
  rearTailGroup.userData.preserveOnGlb = true;

  const softHaloTex = getSoftGlowHaloTexture();

  // Soft headlight lens glow halos — scaled & faded dynamically by camera-vs-forward angle
  // (+X is driver left / oncoming side, -X is driver right / curb side in +Z forward space)
  const headlightHaloSprites: THREE.Sprite[] = [];
  [-hlX, hlX].forEach((x) => {
    const halo = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: softHaloTex,
        color: x > 0 ? 0xeef6ff : 0xfff4e0,
        transparent: true,
        opacity: 0.24,
        depthTest: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    );
    halo.position.set(x, hlY, hlZ + 0.16);
    halo.scale.set(1.05, 0.72, 1);
    halo.userData.isFrontGlowSprite = true;
    halo.userData.frontSide = Math.sign(x);
    headlightBeams.add(halo);
    headlightHaloSprites.push(halo);
  });

  // Subtle wide horizontal volumetric light mist (opacity: 0.06) extending ahead of headlights
  // so night depth reads naturally without forming narrow triangle cones or blocking visibility.
  const baseMistOpacity = 0.06;
  const wideMistMat = createWideMistMaterial(baseMistOpacity);
  const wideMistMesh = new THREE.Mesh(
    createWideMistGeometry(hlX * 2.4, 28.0, 36.0, 12, 10),
    wideMistMat,
  );
  wideMistMesh.position.set(0, hlY - 0.06, hlZ + 0.22);
  wideMistMesh.rotation.x = 0.022; // ~1.3° shallow grazing angle toward horizon
  headlightBeams.add(wideMistMesh);

  // Compact rear taillight glow sprites only (zero BoxGeometry/PlaneGeometry meshes!)
  // Automatically snapped flush to each loaded GLB model's exact THREE.Box3 rear surface.
  const rearEdgeX = carId === 'selene_cyber' ? 0.715 : hlX * 1.02;
  const tailHaloSprites: THREE.Sprite[] = [];
  [-1, 1].forEach((side) => {
    const x = side * rearEdgeX;
    const tHalo = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: softHaloTex,
        color: 0xff1111,
        transparent: true,
        opacity: 0.42,
        depthTest: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    );
    tHalo.position.set(x, tlY, tlZ + 0.02);
    tHalo.scale.set(0.32, 0.28, 1);
    tHalo.userData.isRearGlowSprite = true;
    tHalo.userData.rearSide = side;
    tHalo.userData.baseSx = 0.32;
    tHalo.userData.baseSy = 0.28;
    rearTailGroup.add(tHalo);
    tailHaloSprites.push(tHalo);
  });

  bodyGroup.add(headlightBeams);
  bodyGroup.add(rearTailGroup);

  let headlightsActive = false;
  let showroomPreviewActive = false;
  let customHeadlightSet = false;
  let activeHeadlightSpec = getHeadlightOption('led_pure');
  const hlBaseLeft = new THREE.Color(0xeef6ff);
  const hlBaseRight = new THREE.Color(0xfff4e0);
  const hlBaseSpill = new THREE.Color(0xfff4e0);
  const hlFpTint = new THREE.Color(0xfff4e4);
  let brakeBlend = 0.0;

  let nearSpillLight: THREE.PointLight | null = null;
  const rearCornerLights: THREE.PointLight[] = [];

  const baseRearTailIntensity = 1.8; // per corner -> 2.5x = 4.5 each when braking
  const baseRearTailDistance = 7.0;

  if (enableHeadlights) {
    // 1. Wide horizontal elliptical ECE cutoff cookie projected by dual overlapping SpotLights.
    //    Positions remain unchanged; right-handed +Z forward puts driver-left at +X and curb-right at -X.
    const cookieTex = getHeadlightCookieTexture();
    const allowSpotShadows = !isSoftwareGl && getActiveGraphicsSettings().shadows === 'high';
    const wideAngle = Math.PI / 2.6; // ~70° wide overlapping carpet

    // Left Headlight (Driver side, +X — pitched shallowly toward horizon Y=0.25 at Z=+40, distance=110, decay=1.5)
    const leftLamp = new THREE.SpotLight(0xeef6ff, 0.0, 110, wideAngle, 0.65, 1.5);
    leftLamp.map = cookieTex;
    leftLamp.castShadow = allowSpotShadows;
    leftLamp.shadow.mapSize.set(512, 512);
    leftLamp.shadow.bias = -0.0005;
    leftLamp.shadow.normalBias = 0.025;
    leftLamp.shadow.camera.near = 0.8;
    leftLamp.shadow.camera.far = 110;
    leftLamp.position.set(hlX, hlY + 0.08, hlZ + 0.20);
    const leftTarget = new THREE.Object3D();
    leftTarget.position.set(-1.6, 0.25 - (hlY + 0.08), 40.0);
    leftLamp.add(leftTarget);
    leftLamp.target = leftTarget;
    leftLamp.userData.isRightBeam = false;
    leftLamp.userData.isHeadlightSpot = true;

    // Right Headlight (Curb side, -X — pitched slightly higher Y=0.45 at Z=+40, distance=140, decay=1.5)
    const rightLamp = new THREE.SpotLight(0xfff4e0, 0.0, 140, wideAngle, 0.65, 1.5);
    rightLamp.map = cookieTex;
    rightLamp.castShadow = allowSpotShadows;
    rightLamp.shadow.mapSize.set(512, 512);
    rightLamp.shadow.bias = -0.0005;
    rightLamp.shadow.normalBias = 0.025;
    rightLamp.shadow.camera.near = 0.8;
    rightLamp.shadow.camera.far = 140;
    rightLamp.position.set(-hlX, hlY + 0.08, hlZ + 0.20);
    const rightTarget = new THREE.Object3D();
    rightTarget.position.set(-3.8, 0.45 - (hlY + 0.08), 40.0);
    rightLamp.add(rightTarget);
    rightLamp.target = rightTarget;
    rightLamp.userData.isRightBeam = true;
    rightLamp.userData.isHeadlightSpot = true;

    // 2. Subtle wide near-field fill light right in front of the grille (distance = 12, low intensity)
    //    blends the wide SpotLight carpet smoothly back up to the front tires with zero rear glare.
    nearSpillLight = new THREE.PointLight(0xfff4e0, 0.0, 12.0, 2.0);
    nearSpillLight.castShadow = false;
    nearSpillLight.position.set(0, Math.max(0.42, hlY - 0.18), hlZ + 1.85);
    nearSpillLight.userData.isNearSpill = true;

    // 3. Two shadowless rear corner PointLights (0xff1111, distance 7, decay 2.0) tucked right
    //    behind the rear bumper edge to reflect red onto the wet road below without washing out the car.
    const leftRearLight = new THREE.PointLight(0xff1111, 0.0, baseRearTailDistance, 2.0);
    leftRearLight.castShadow = false;
    leftRearLight.position.set(rearEdgeX, Math.max(0.48, tlY - 0.22), tlZ - 0.14);
    leftRearLight.userData.isRearTailLight = true;
    leftRearLight.userData.rearSide = 1;

    const rightRearLight = new THREE.PointLight(0xff1111, 0.0, baseRearTailDistance, 2.0);
    rightRearLight.castShadow = false;
    rightRearLight.position.set(-rearEdgeX, Math.max(0.48, tlY - 0.22), tlZ - 0.14);
    rightRearLight.userData.isRearTailLight = true;
    rightRearLight.userData.rearSide = -1;

    rearCornerLights.push(leftRearLight, rightRearLight);
    bodyGroup.add(leftLamp, rightLamp, nearSpillLight, leftRearLight, rightRearLight);
    headlightLights.push(leftLamp, rightLamp, nearSpillLight, leftRearLight, rightRearLight);
  }

  const applyRearLightVisuals = () => {
    const baseOp = headlightsActive ? 0.38 : 0.14;
    const targetOp = baseOp + (0.78 - baseOp) * brakeBlend;
    const scaleBoost = 1.0 + brakeBlend * 0.22;
    for (let i = 0; i < tailHaloSprites.length; i++) {
      const s = tailHaloSprites[i];
      const mat = s.material as THREE.SpriteMaterial;
      mat.opacity = targetOp;
      s.scale.set(
        (s.userData.baseSx as number) * scaleBoost,
        (s.userData.baseSy as number) * scaleBoost,
        1,
      );
    }

    if (rearCornerLights.length > 0) {
      // Night cruising: 1.0x (1.8 each, distance 7) -> Braking: 2.5x (4.5 each, distance 7)
      const activeBaseInt = headlightsActive ? baseRearTailIntensity : 0.0;
      const brakePeakInt = headlightsActive
        ? baseRearTailIntensity * 2.5
        : baseRearTailIntensity * 1.4;
      const curInt = activeBaseInt + (brakePeakInt - activeBaseInt) * brakeBlend;
      for (let i = 0; i < rearCornerLights.length; i++) {
        rearCornerLights[i].intensity = curInt;
        rearCornerLights[i].distance = baseRearTailDistance;
        rearCornerLights[i].decay = 2.0;
      }
    }
  };

  let lastCutsceneDamp = 0.0;
  let lastVictoryDamp = 0.0;
  let lastFpDamp = 0.0;

  const applyShowroomFloorBeams = () => {
    const spotScale = customHeadlightSet ? activeHeadlightSpec.spotScale : 1.0;
    const rangeScale = customHeadlightSet ? activeHeadlightSpec.rangeScale : 1.0;
    for (let i = 0; i < headlightLights.length; i++) {
      const l = headlightLights[i];
      if (l instanceof THREE.SpotLight) {
        const isRight = Boolean(l.userData.isRightBeam);
        l.visible = true;
        l.castShadow = false;
        l.decay = 1.4;
        l.angle = Math.PI / 4.0;
        l.penumbra = 0.68;
        l.distance = 14.5 * rangeScale;
        l.intensity = (isRight ? 240.0 : 210.0) * spotScale;
        l.color.copy(isRight ? hlBaseRight : hlBaseLeft);
      } else if (l.userData.isNearSpill) {
        l.visible = true;
        l.decay = 2.0;
        l.distance = 6.0;
        l.intensity = 9.0 * spotScale;
        l.color.copy(hlBaseSpill);
      }
    }
  };

  const applyActiveBeamCalibration = (fpDamp: number, spotVictoryMul: number) => {
    const fp = THREE.MathUtils.clamp(fpDamp, 0, 1);
    const spotScale = customHeadlightSet ? activeHeadlightSpec.spotScale : 1.0;
    const rangeScale = customHeadlightSet ? activeHeadlightSpec.rangeScale : 1.0;
    // Universal First-Person (hood) anti-glare limiter:
    // Caps peak hotspot luminance across ALL bulbs (even top Xenon / Plasma-Laser upgrades)
    // while keeping full 100% bulb intensity & penumbra=0.65 in Third-Person / Close-Chase (fp === 0).
    const thirdLeftInt = 391.0 * spotScale;
    const thirdRightInt = 529.0 * spotScale;
    const thirdSpillInt = 11.0 * spotScale;

    const fpSafeLeftInt = Math.min(thirdLeftInt * 0.74, 290.0);
    const fpSafeRightInt = Math.min(thirdRightInt * 0.68, 355.0);
    const fpSafeSpillInt = Math.min(thirdSpillInt * 0.42, 4.4);

    const fpPenumbra = THREE.MathUtils.lerp(0.65, 0.74, fp);
    const fpColorMix = fp * (customHeadlightSet ? activeHeadlightSpec.fpTintMix : 0.58);

    for (let i = 0; i < headlightLights.length; i++) {
      const l = headlightLights[i];
      if (l instanceof THREE.SpotLight) {
        const isRight = Boolean(l.userData.isRightBeam);
        const thirdInt = isRight ? thirdRightInt : thirdLeftInt;
        const fpInt = isRight ? fpSafeRightInt : fpSafeLeftInt;
        l.intensity = THREE.MathUtils.lerp(thirdInt, fpInt, fp) * spotVictoryMul;
        l.distance = (isRight ? 140 : 110) * rangeScale;
        l.angle = Math.PI / 2.6;
        l.penumbra = fpPenumbra;
        l.color.copy(isRight ? hlBaseRight : hlBaseLeft);
        if (fpColorMix > 0.001) {
          l.color.lerp(hlFpTint, fpColorMix);
        }
      } else if (l.userData.isNearSpill) {
        l.intensity = THREE.MathUtils.lerp(thirdSpillInt, fpSafeSpillInt, fp) * spotVictoryMul;
        l.distance = 12.0;
        l.color.copy(hlBaseSpill);
        if (fpColorMix > 0.001) {
          l.color.lerp(hlFpTint, fpColorMix);
        }
      }
    }
  };

  const setHeadlightSpec = (headlightId: HeadlightId) => {
    customHeadlightSet = true;
    activeHeadlightSpec = getHeadlightOption(headlightId);
    hlBaseLeft.set(activeHeadlightSpec.leftHex);
    hlBaseRight.set(activeHeadlightSpec.rightHex);
    hlBaseSpill.set(activeHeadlightSpec.spillHex);
    hlFpTint.set(activeHeadlightSpec.fpTintHex);

    wideMistMat.uniforms.uColorLeft.value.copy(hlBaseLeft);
    wideMistMat.uniforms.uColorRight.value.copy(hlBaseRight);

    for (let i = 0; i < headlightHaloSprites.length; i++) {
      const sprite = headlightHaloSprites[i];
      sprite.userData.customHeadlightSet = true;
      (sprite.material as THREE.SpriteMaterial).color.set(activeHeadlightSpec.haloHex);
    }

    mats.headlightMat.emissive.set(activeHeadlightSpec.lensEmissiveHex);
    if (headlightsActive) {
      const spotVictoryMul = THREE.MathUtils.lerp(1.0, 0.05, lastVictoryDamp);
      applyActiveBeamCalibration(lastFpDamp, spotVictoryMul);
    } else if (showroomPreviewActive) {
      mats.headlightMat.emissiveIntensity = 2.8;
      applyShowroomFloorBeams();
    }
  };

  const setShowroomHeadlightPreview = (enabled: boolean) => {
    showroomPreviewActive = enabled;
    if (headlightsActive) return;
    if (enabled) {
      headlightBeams.visible = true;
      wideMistMesh.visible = false;
      wideMistMat.uniforms.uOpacity.value = 0.0;
      mats.headlightMat.emissive.set(
        customHeadlightSet ? activeHeadlightSpec.lensEmissiveHex : 0xf8fbff,
      );
      mats.headlightMat.emissiveIntensity = 2.8;
      applyShowroomFloorBeams();
      for (let i = 0; i < headlightHaloSprites.length; i++) {
        const s = headlightHaloSprites[i];
        s.visible = true;
        (s.material as THREE.SpriteMaterial).opacity = 0.36;
        s.scale.set(0.68, 0.42, 1);
      }
    } else {
      headlightBeams.visible = false;
      wideMistMesh.visible = true;
      for (let i = 0; i < headlightLights.length; i++) {
        const l = headlightLights[i];
        if (l instanceof THREE.SpotLight || l.userData.isNearSpill) {
          l.intensity = 0;
          l.visible = false;
        }
      }
      for (let i = 0; i < headlightHaloSprites.length; i++) {
        headlightHaloSprites[i].visible = false;
      }
    }
  };

  const setHeadlightMode = (lowVis: boolean) => {
    headlightsActive = lowVis;
    lowVisUniform.value = lowVis ? 1.0 : 0.0;
    headlightBeams.visible = lowVis || showroomPreviewActive;
    wideMistMesh.visible = lowVis;
    const mistMul = 1.0 - lastVictoryDamp;
    wideMistMat.uniforms.uOpacity.value = lowVis && lastVictoryDamp < 0.99 ? baseMistOpacity * mistMul : 0.0;
    if (lowVis) {
      mats.headlightMat.emissive.set(
        customHeadlightSet ? activeHeadlightSpec.lensEmissiveHex : 0xf8fbff,
      );
      const baseCutsceneEm = THREE.MathUtils.lerp(3.8, 1.45, lastCutsceneDamp);
      mats.headlightMat.emissiveIntensity = THREE.MathUtils.lerp(baseCutsceneEm, 1.25, lastVictoryDamp);
    } else {
      mats.headlightMat.emissive.set(
        customHeadlightSet ? activeHeadlightSpec.lensEmissiveHex : 0xfef08a,
      );
      mats.headlightMat.emissiveIntensity = showroomPreviewActive ? 2.6 : 1.6;
    }
    const allowSpotShadows = !isSoftwareGl && getActiveGraphicsSettings().shadows === 'high';
    const spotVictoryMul = THREE.MathUtils.lerp(1.0, 0.05, lastVictoryDamp);
    if (lowVis) {
      headlightLights.forEach((l) => {
        if (l instanceof THREE.SpotLight) {
          l.visible = true;
          l.decay = 1.5;
          l.castShadow = allowSpotShadows;
        } else if (l.userData.isNearSpill) {
          l.visible = true;
          l.decay = 2.0;
        }
      });
      applyActiveBeamCalibration(lastFpDamp, spotVictoryMul);
    } else {
      headlightLights.forEach((l) => {
        if (l instanceof THREE.SpotLight || l.userData.isNearSpill) {
          l.intensity = 0.0;
          l.distance = 1;
          l.castShadow = false;
        }
      });
    }
    applyRearLightVisuals();
  };

  const updateHeadlightFlares = (
    cameraPos: THREE.Vector3,
    cutsceneDamp = 0,
    victoryDamp = 0,
    suppressDriverFx = false,
    fpViewDamp = 0,
  ) => {
    const damp = THREE.MathUtils.clamp(cutsceneDamp, 0, 1);
    const vDamp = THREE.MathUtils.clamp(victoryDamp, 0, 1);
    const fpDamp = THREE.MathUtils.clamp(fpViewDamp, 0, 1);
    lastCutsceneDamp = damp;
    lastVictoryDamp = vDamp;
    lastFpDamp = fpDamp;

    if (!headlightsActive) {
      if (showroomPreviewActive && headlightHaloSprites.length > 0) {
        bodyGroup.getWorldQuaternion(_hlWorldQuat);
        _hlWorldFwd.set(0, 0, 1).applyQuaternion(_hlWorldQuat).normalize();
        for (let i = 0; i < headlightHaloSprites.length; i++) {
          const sprite = headlightHaloSprites[i];
          sprite.getWorldPosition(_hlWorldPos);
          _hlToCam.subVectors(cameraPos, _hlWorldPos).normalize();
          const align = _hlWorldFwd.dot(_hlToCam);
          const frontFactor = THREE.MathUtils.clamp((align - 0.08) / 0.92, 0, 1);
          const flare = frontFactor * frontFactor;
          const nextOp = flare * 0.44;
          (sprite.material as THREE.SpriteMaterial).opacity = nextOp;
          sprite.visible = nextOp > 0.01;
          sprite.scale.set(0.46 + flare * 0.44, 0.30 + flare * 0.28, 1);
        }
      }
      return;
    }

    if (headlightHaloSprites.length === 0) return;

    // Gameplay headlight beams, lens emissive, and mist stay 100% untouched during normal 3rd-person racing.
    // Victory / TAC-CAM cutscene: SpotLights & fill -> 5%, lens emissive -> 1.25, flares & mist -> completely hidden (0).
    // Hood/driver camera: hide lens flare sprites & volumetric mist, and apply FPV anti-glare calibration.
    const spotVictoryMul = THREE.MathUtils.lerp(1.0, 0.05, vDamp);
    applyActiveBeamCalibration(fpDamp, spotVictoryMul);

    const baseCutsceneEm = THREE.MathUtils.lerp(3.8, 1.45, damp);
    mats.headlightMat.emissiveIntensity = THREE.MathUtils.lerp(baseCutsceneEm, 1.25, vDamp);

    const hideMist = suppressDriverFx || vDamp >= 0.99;
    headlightBeams.visible = headlightsActive && !hideMist;
    wideMistMesh.visible = headlightsActive && !hideMist;
    wideMistMat.uniforms.uOpacity.value = hideMist
      ? 0.0
      : baseMistOpacity * (1.0 - vDamp);

    const flareCutsceneMul = THREE.MathUtils.lerp(1.0, 0.35, damp);
    const flareVictoryMul = THREE.MathUtils.lerp(1.0, 0.0, vDamp);
    const totalFlareMul = suppressDriverFx ? 0.0 : Math.min(flareCutsceneMul, flareVictoryMul);

    if (totalFlareMul <= 0.005) {
      for (let i = 0; i < headlightHaloSprites.length; i++) {
        headlightHaloSprites[i].visible = false;
        (headlightHaloSprites[i].material as THREE.SpriteMaterial).opacity = 0;
      }
      return;
    }

    bodyGroup.getWorldQuaternion(_hlWorldQuat);
    _hlWorldFwd.set(0, 0, 1).applyQuaternion(_hlWorldQuat).normalize();
    for (let i = 0; i < headlightHaloSprites.length; i++) {
      const sprite = headlightHaloSprites[i];
      sprite.getWorldPosition(_hlWorldPos);
      _hlToCam.subVectors(cameraPos, _hlWorldPos).normalize();
      const align = _hlWorldFwd.dot(_hlToCam);
      // Completely hide front lens halos from behind or oblique side angles next to guardrails;
      // show a crisp, restrained optical flare when facing the front headlights.
      const frontFactor = THREE.MathUtils.clamp((align - 0.22) / 0.78, 0, 1);
      const flare = frontFactor * frontFactor * Math.min(1, frontFactor * 1.2);
      const mat = sprite.material as THREE.SpriteMaterial;
      const nextOp = flare * 0.62 * totalFlareMul;
      mat.opacity = nextOp;
      sprite.visible = nextOp > 0.01;
      const scaleX = (0.52 + flare * 1.12) * totalFlareMul;
      const scaleY = (0.36 + flare * 0.66) * totalFlareMul;
      sprite.scale.set(scaleX, scaleY, 1);
    }
  };

  const updateBrakeLights = (isBraking: boolean, dt: number) => {
    const target = isBraking ? 1.0 : 0.0;
    const speed = isBraking ? 16.0 : 8.5;
    const next = brakeBlend + (target - brakeBlend) * Math.min(1, dt * speed);
    if (Math.abs(next - brakeBlend) < 0.002 && Math.abs(target - next) < 0.002) {
      if (brakeBlend === target) return;
      brakeBlend = target;
    } else {
      brakeBlend = next;
    }
    applyRearLightVisuals();
  };

  // Supersonic Afterburner Nitro Flames anchored tightly at z = 0 extending straight backward (-Z)
  // Translucent Fresnel + Mach shock diamond GLSL shader so pursuing cars remain clearly visible through the jet.
  const createJetFlameMaterial = (
    colorCore: number,
    colorMid: number,
    colorTip: number,
    opacity: number,
    fresnelPow: number,
    diamondBoost: number,
  ) =>
    new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uColorCore: { value: new THREE.Color(colorCore) },
        uColorMid: { value: new THREE.Color(colorMid) },
        uColorTip: { value: new THREE.Color(colorTip) },
        uOpacity: { value: opacity },
        uFresnelPow: { value: fresnelPow },
        uDiamondBoost: { value: diamondBoost },
      },
      vertexShader: `
        varying vec2 vUv;
        varying vec3 vNormalView;
        varying vec3 vViewDir;
        void main() {
          vUv = uv;
          vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
          vNormalView = normalize(normalMatrix * normal);
          vViewDir = normalize(-mvPos.xyz);
          gl_Position = projectionMatrix * mvPos;
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform vec3 uColorCore;
        uniform vec3 uColorMid;
        uniform vec3 uColorTip;
        uniform float uOpacity;
        uniform float uFresnelPow;
        uniform float uDiamondBoost;
        varying vec2 vUv;
        varying vec3 vNormalView;
        varying vec3 vViewDir;
        void main() {
          float axial = clamp(vUv.y, 0.0, 1.0);
          float nozzleFade = smoothstep(0.0, 0.07, axial);
          float tailFade = pow(max(0.0, 1.0 - axial), 1.65);
          float edgeFade = nozzleFade * tailFade;

          float ndv = abs(dot(normalize(vNormalView), normalize(vViewDir)));
          float radial = pow(max(0.0, ndv), uFresnelPow);

          // High-velocity Mach shock diamond standing waves pulsing backward
          float w1 = pow(max(0.0, cos(axial * 19.0 - uTime * 42.0)), 6.0);
          float w2 = pow(max(0.0, cos(axial * 11.5 - uTime * 29.0 + 1.3)), 4.0);
          float flicker = 0.90 + 0.10 * sin(uTime * 61.0 + axial * 8.0);
          float diamonds = (w1 * 0.85 + w2 * 0.35) * (1.0 - axial * 0.68) * smoothstep(0.03, 0.14, axial);

          vec3 col = mix(uColorCore, uColorMid, smoothstep(0.04, 0.42, axial));
          col = mix(col, uColorTip, smoothstep(0.58, 0.95, axial));
          col += mix(uColorCore, vec3(1.0), 0.55) * diamonds * uDiamondBoost;
          col *= flicker;

          float alpha = clamp(edgeFade * radial * (uOpacity + diamonds * 0.22), 0.0, 0.92);
          if (alpha < 0.01) discard;
          gl_FragColor = vec4(col, alpha);
        }
      `,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      toneMapped: false,
    });

  // Base at z = 0 (exhaust mouth), tapered tip extending backward to z = -1.0
  const flameGeo = new THREE.ConeGeometry(0.145, 1.0, 20, 1, true);
  flameGeo.translate(0, 0.5, 0);
  flameGeo.rotateX(-Math.PI / 2);

  const flameCoreGeo = new THREE.ConeGeometry(0.072, 0.68, 16, 1, true);
  flameCoreGeo.translate(0, 0.34, 0);
  flameCoreGeo.rotateX(-Math.PI / 2);

  const flameMat = createJetFlameMaterial(0xeafaff, 0x44aaff, 0xff8822, 0.48, 1.35, 0.95);
  const flameCoreMat = createJetFlameMaterial(0xffffff, 0x67e8f9, 0x38bdf8, 0.72, 0.9, 1.25);

  const flameStreakGeo = new THREE.PlaneGeometry(0.18, 0.92, 1, 1);
  flameStreakGeo.translate(0, 0.46, 0);
  flameStreakGeo.rotateX(-Math.PI / 2);
  const flameStreakMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uColorCore: { value: new THREE.Color(0xffffff) },
      uColorMid: { value: new THREE.Color(0x44aaff) },
      uColorTip: { value: new THREE.Color(0xff8822) },
      uOpacity: { value: 0.42 },
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uColorCore;
      uniform vec3 uColorMid;
      uniform vec3 uColorTip;
      uniform float uOpacity;
      varying vec2 vUv;
      void main() {
        float across = abs(vUv.x - 0.5) * 2.0;
        float crossFade = pow(max(0.0, 1.0 - across), 2.2);
        float axial = vUv.y;
        float lenFade = smoothstep(0.0, 0.08, axial) * pow(max(0.0, 1.0 - axial), 1.8);
        float pulse = 0.85 + 0.15 * sin(axial * 24.0 - uTime * 48.0);
        vec3 col = mix(uColorCore, uColorMid, smoothstep(0.05, 0.45, axial));
        col = mix(col, uColorTip, smoothstep(0.62, 0.98, axial));
        float alpha = crossFade * lenFade * pulse * uOpacity;
        if (alpha < 0.01) discard;
        gl_FragColor = vec4(col, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    toneMapped: false,
  });

  const nitroFlames: THREE.Mesh[] = [];
  exhaustOffsets.forEach((off) => {
    const flame = new THREE.Mesh(flameGeo, flameMat);
    const core = new THREE.Mesh(flameCoreGeo, flameCoreMat);
    flame.add(core);
    const streakA = new THREE.Mesh(flameStreakGeo, flameStreakMat);
    const streakB = new THREE.Mesh(flameStreakGeo, flameStreakMat);
    streakB.rotation.z = Math.PI / 2;
    flame.add(streakA, streakB);
    flame.position.set(off.x, off.y, off.z);
    if (carId === 'battle_trak') {
      // Point vertical stacks cleanly upward (+Y)
      flame.rotation.x = Math.PI / 2;
      flame.position.set(off.x, off.y + 0.04, off.z);
    }
    flame.userData.baseRadiusScale = carId === 'air_blade' ? 1.15 : 1.0;
    flame.visible = false;
    bodyGroup.add(flame);
    nitroFlames.push(flame);
  });

  // Downward Jump-Jet Thruster Flames
  const jetGeo = new THREE.ConeGeometry(0.22, 0.95, 8);
  jetGeo.rotateX(Math.PI);
  const jetMat = new THREE.MeshBasicMaterial({ color: 0xfbbf24, transparent: true, opacity: 0.9 });
  const jumpJets: THREE.Mesh[] = [];
  [-0.72, 0.72].forEach((x) => {
    const jet = new THREE.Mesh(jetGeo, jetMat);
    jet.position.set(x, 0.22, 0);
    jet.visible = false;
    bodyGroup.add(jet);
    jumpJets.push(jet);
  });

  // Legacy anchor kept invisible with 0 geometry: primitive wireframe shield dome replaced by AAA ghost-phase translucency
  const shieldBubble = new THREE.Mesh(
    new THREE.BufferGeometry(),
    new THREE.MeshBasicMaterial({ visible: false }),
  );
  shieldBubble.visible = false;
  root.add(shieldBubble);

  // Sleek Floating 3D Health Bar above Rival Racers (thin profile, dark border, higher roof clearance)
  const hpBarGroup = new THREE.Group();
  hpBarGroup.position.set(0, 3.25, 0);
  hpBarGroup.visible = showWorldHpBar;
  const hpBorder = new THREE.Mesh(
    new THREE.PlaneGeometry(1.92, 0.125),
    new THREE.MeshBasicMaterial({
      color: 0x020617,
      transparent: true,
      opacity: 0.62,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  hpBorder.renderOrder = 0;
  const hpBg = new THREE.Mesh(
    new THREE.PlaneGeometry(1.84, 0.085),
    new THREE.MeshBasicMaterial({
      color: 0x0f172a,
      transparent: true,
      opacity: 0.80,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  hpBg.position.z = 0.015;
  hpBg.renderOrder = 1;
  const hpFillMat = new THREE.MeshBasicMaterial({
    color: 0x22c55e,
    side: THREE.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    depthWrite: false,
  });
  const hpFillGeo = new THREE.PlaneGeometry(1.80, 0.068);
  const hpFillMesh = new THREE.Mesh(hpFillGeo, hpFillMat);
  hpFillMesh.position.z = 0.032;
  hpFillMesh.renderOrder = 2;
  // Crisp bloom-free 2D HUD overlay now renders the tactical armor bar from this group's roof anchor
  hpBorder.visible = false;
  hpBg.visible = false;
  hpFillMesh.visible = false;
  hpBarGroup.add(hpBorder, hpBg, hpFillMesh);

  // Floating 3D Crimson Nemesis Reticle above HP bar
  const nemesisMarker = new THREE.Group();
  nemesisMarker.position.set(0, 0.72, 0);
  const nemDiamond = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.32, 0),
    new THREE.MeshBasicMaterial({ color: 0xff2244 }),
  );
  const nemRing = new THREE.Mesh(
    new THREE.RingGeometry(0.42, 0.54, 16),
    new THREE.MeshBasicMaterial({ color: 0xff4455, side: THREE.DoubleSide }),
  );
  nemesisMarker.add(nemDiamond, nemRing);
  nemesisMarker.visible = false;
  hpBarGroup.add(nemesisMarker);

  root.add(hpBarGroup);

  // Detailed Wheels / Hover-Skis / Tracks (racer chassis only — special rigs manage own wheels/tracks)
  const frontWheels: THREE.Group[] = [];
  const allWheelSpinners: THREE.Object3D[] = [...specialWheelSpinners];

  if (isSpecial) {
    // Special units already include their authentic tracks, wheels, or skids inside bodyGroup.
  } else if (carId === 'air_blade') {
    // Hover-Viper: Twin front grav-turbine skis (NO front wheels) + Twin rear armored crawler tracks (locked to full GLB footprint)
    hpBarGroup.position.y = Math.max(hpBarGroup.position.y, 3.2);
    [-1.70, 1.70].forEach((wx) => {
      const sideSign = Math.sign(wx);
      const frontSki = buildHoverSkiPod(sideSign, mats);
      frontSki.pivot.scale.set(1.42, 1.30, 1.42);
      frontSki.pivot.position.set(wx, 0.34, 2.08);
      root.add(frontSki.pivot);
      frontWheels.push(frontSki.pivot);
      allWheelSpinners.push(frontSki.spinner);

      const rearTrack = buildRearTrackPod(sideSign, mats);
      rearTrack.pivot.scale.set(1.42, 1.30, 1.42);
      rearTrack.pivot.position.set(wx * 1.02, 0.32, -1.88);
      root.add(rearTrack.pivot);
      allWheelSpinners.push(...rearTrack.spinners);
    });
  } else if (carId === 'marauder') {
    // V8 Interceptor: Drag stance — sleeker front tires + massive wide rear drag slicks
    [-1.08, 1.08].forEach((wx) => {
      const sideSign = Math.sign(wx);
      const front = buildDetailedWheel(0.42, 0.34, sideSign, 8, mats, { lugHeight: 0.03, shockLength: 0.56 });
      front.pivot.position.set(wx, 0.42, 1.38);
      root.add(front.pivot);
      frontWheels.push(front.pivot);
      allWheelSpinners.push(front.spinner);

      const rear = buildDetailedWheel(0.62, 0.62, sideSign, 10, mats, { lugHeight: 0.035, shockLength: 0.72 });
      rear.pivot.position.set(wx * 1.08, 0.62, -1.36);
      root.add(rear.pivot);
      allWheelSpinners.push(rear.spinner);
    });
  } else if (carId === 'dirt_devil') {
    // Dune Crusher: High-clearance giant mud-lug wheels with long-travel tilted shocks
    [-1.18, 1.18].forEach((wx) => {
      const sideSign = Math.sign(wx);
      [
        { z: 1.38, isFront: true },
        { z: -1.38, isFront: false },
      ].forEach(({ z, isFront }) => {
        const w = buildDetailedWheel(0.56, 0.46, sideSign, 10, mats, {
          lugHeight: 0.07,
          shockTiltX: -sideSign * 0.45,
          shockLength: 0.88,
          beadlock: true,
        });
        w.pivot.position.set(wx, 0.56, z);
        root.add(w.pivot);
        if (isFront) frontWheels.push(w.pivot);
        allWheelSpinners.push(w.spinner);
      });
    });
  } else if (carId === 'battle_trak') {
    // Iron Rhino: 6 oversized heavy armored wheels with beadlock rings
    [-1.22, 1.22].forEach((wx) => {
      const sideSign = Math.sign(wx);
      [1.46, -0.04, -1.52].forEach((wz, rowIdx) => {
        const w = buildDetailedWheel(0.56, 0.48, sideSign, 10, mats, {
          lugHeight: 0.06,
          shockLength: 0.78,
          beadlock: true,
        });
        w.pivot.position.set(wx, 0.56, wz);
        root.add(w.pivot);
        if (rowIdx === 0) frontWheels.push(w.pivot);
        allWheelSpinners.push(w.spinner);
      });
    });
  } else if (carId === 'omega_archon') {
    // Hover-type boss vehicle: no wheel/hub/suspension meshes so nothing ever clips through the shell
    hpBarGroup.position.y = Math.max(hpBarGroup.position.y, 3.2);
  } else if (carId === 'selene_cyber') {
    // Selene-Cyber: 4 low-profile wheels matched 1:1 to GLB Draco rim centers + glowing cyan rim arcs
    const cyanRingMat = new THREE.MeshBasicMaterial({
      color: 0x38e8ff,
      side: THREE.DoubleSide,
    });
    const wheelPositions = [
      { z: 1.668, xAbs: 1.224, y: 0.512, front: true },
      { z: -1.648, xAbs: 1.248, y: 0.513, front: false },
    ];
    wheelPositions.forEach((wp) => {
      [-1, 1].forEach((sideSign) => {
        const w = buildDetailedWheel(0.495, 0.34, sideSign, 10, mats, {
          lugHeight: 0.015,
          shockLength: 0.42,
        });
        const rimArc = new THREE.Mesh(new THREE.RingGeometry(0.30, 0.355, 28), cyanRingMat);
        rimArc.rotation.y = sideSign > 0 ? Math.PI / 2 : -Math.PI / 2;
        rimArc.position.x = sideSign * 0.18;
        w.spinner.add(rimArc);
        w.pivot.position.set(sideSign * (wp.xAbs - 0.16), wp.y, wp.z);
        root.add(w.pivot);
        if (wp.front) frontWheels.push(w.pivot);
        allWheelSpinners.push(w.spinner);
      });
    });
    hpBarGroup.position.y = Math.max(hpBarGroup.position.y, 2.8);
  } else {
    // Havoc Titan: 4 wide-track hyper-racing combat wheels
    [-1.18, 1.18].forEach((wx) => {
      const sideSign = Math.sign(wx);
      [1.36, -1.42].forEach((wz, rowIdx) => {
        const w = buildDetailedWheel(0.5, 0.48, sideSign, 10, mats, {
          lugHeight: 0.035,
          shockLength: 0.66,
        });
        w.pivot.position.set(wx, 0.5, wz);
        root.add(w.pivot);
        if (rowIdx === 0) frontWheels.push(w.pivot);
        allWheelSpinners.push(w.spinner);
      });
    });
  }

  let currentFinish: HullFinish = 'metallic';
  const applyProceduralFinish = (finish: HullFinish) => {
    currentFinish = finish;
    bodyGroup.userData.hullFinish = finish;
    if (finish === 'gloss') {
      primaryMat.roughness = 0.42;
      primaryMat.metalness = 0.18;
      primaryMat.clearcoat = 0.1;
      primaryMat.clearcoatRoughness = 0.5;
      primaryMat.envMapIntensity = 0.38;
      accentMat.roughness = 0.44;
      accentMat.metalness = 0.32;
    } else if (finish === 'matte') {
      primaryMat.roughness = 0.82;
      primaryMat.metalness = 0.04;
      primaryMat.clearcoat = 0.0;
      primaryMat.clearcoatRoughness = 1.0;
      primaryMat.envMapIntensity = 0.3;
      accentMat.roughness = 0.78;
      accentMat.metalness = 0.08;
    } else {
      primaryMat.roughness = 0.48;
      primaryMat.metalness = 0.42;
      primaryMat.clearcoat = 0.05;
      primaryMat.clearcoatRoughness = 0.55;
      primaryMat.envMapIntensity = 0.35;
      accentMat.roughness = 0.46;
      accentMat.metalness = 0.48;
    }
    primaryMat.needsUpdate = true;
    accentMat.needsUpdate = true;
  };
  applyProceduralFinish(currentFinish);

  const isPoliceVehicle = carId === 'spec_police_chopper' || carId === 'spec_police_car';
  const updatePaint = (newPaint: PaintOption) => {
    if (isPoliceVehicle) return;
    primaryMat.color.set(newPaint.primary);
    accentMat.color.set(newPaint.accent);
    specialSetPaint?.(newPaint);
  };

  const updateFinish = (finish: HullFinish) => {
    if (isPoliceVehicle) return;
    applyProceduralFinish(finish);
    specialSetFinish?.(finish);
  };

  const updateHpBar = (ratio: number) => {
    const clamped = Math.max(0.01, Math.min(1, ratio));
    hpFillMesh.scale.x = clamped;
    hpFillMesh.position.x = -(1 - clamped) * 0.90;
    if (clamped > 0.55) hpFillMat.color.setHex(0x22c55e);
    else if (clamped > 0.28) hpFillMat.color.setHex(0xf59e0b);
    else hpFillMat.color.setHex(0xef4444);
  };

  const setDamageFlash = (strength: number, isRed = true) => {
    if (strength <= 0.01) {
      primaryMat.emissive.setHex(0x000000);
      primaryMat.emissiveIntensity = 0;
      accentMat.emissive.setHex(0x000000);
      accentMat.emissiveIntensity = 0;
      return;
    }
    const flashColor = isRed ? 0xff3b30 : 0xfef08a;
    primaryMat.emissive.setHex(flashColor);
    primaryMat.emissiveIntensity = strength * 1.4;
    accentMat.emissive.setHex(0xffffff);
    accentMat.emissiveIntensity = strength * 0.9;
  };

  const setFlameStyle = (mode: 'nitro' | 'drift1' | 'drift2' | 'miniTurbo', elapsed = 0) => {
    flameMat.uniforms.uTime.value = elapsed;
    flameCoreMat.uniforms.uTime.value = elapsed;
    flameStreakMat.uniforms.uTime.value = elapsed;
    if (mode === 'drift1') {
      flameMat.uniforms.uColorCore.value.setHex(0xe0f7ff);
      flameMat.uniforms.uColorMid.value.setHex(0x38bdf8);
      flameMat.uniforms.uColorTip.value.setHex(0x0284c7);
      flameMat.uniforms.uOpacity.value = 0.36;
      flameCoreMat.uniforms.uColorCore.value.setHex(0xffffff);
      flameCoreMat.uniforms.uColorMid.value.setHex(0x7dd3fc);
      flameCoreMat.uniforms.uColorTip.value.setHex(0x38bdf8);
      flameCoreMat.uniforms.uOpacity.value = 0.56;
      flameStreakMat.uniforms.uColorMid.value.setHex(0x38bdf8);
      flameStreakMat.uniforms.uColorTip.value.setHex(0x0284c7);
      flameStreakMat.uniforms.uOpacity.value = 0.28;
    } else if (mode === 'drift2') {
      flameMat.uniforms.uColorCore.value.setHex(0xfff4e6);
      flameMat.uniforms.uColorMid.value.setHex(0xff7722);
      flameMat.uniforms.uColorTip.value.setHex(0xff2a2a);
      flameMat.uniforms.uOpacity.value = 0.44;
      flameCoreMat.uniforms.uColorCore.value.setHex(0xffffff);
      flameCoreMat.uniforms.uColorMid.value.setHex(0xffa94d);
      flameCoreMat.uniforms.uColorTip.value.setHex(0xff4d2e);
      flameCoreMat.uniforms.uOpacity.value = 0.66;
      flameStreakMat.uniforms.uColorMid.value.setHex(0xff6b1a);
      flameStreakMat.uniforms.uColorTip.value.setHex(0xff2a2a);
      flameStreakMat.uniforms.uOpacity.value = 0.36;
    } else if (mode === 'miniTurbo') {
      flameMat.uniforms.uColorCore.value.setHex(0xffffff);
      flameMat.uniforms.uColorMid.value.setHex(0x22d3ee);
      flameMat.uniforms.uColorTip.value.setHex(0xff9922);
      flameMat.uniforms.uOpacity.value = 0.54;
      flameCoreMat.uniforms.uColorCore.value.setHex(0xffffff);
      flameCoreMat.uniforms.uColorMid.value.setHex(0x67e8f9);
      flameCoreMat.uniforms.uColorTip.value.setHex(0x44aaff);
      flameCoreMat.uniforms.uOpacity.value = 0.8;
      flameStreakMat.uniforms.uColorMid.value.setHex(0x38bdf8);
      flameStreakMat.uniforms.uColorTip.value.setHex(0xffaa33);
      flameStreakMat.uniforms.uOpacity.value = 0.48;
    } else {
      // High-temperature supersonic nitro afterburner: electric blue / cyan-white core -> amber tips
      flameMat.uniforms.uColorCore.value.setHex(0xecfbff);
      flameMat.uniforms.uColorMid.value.setHex(0x44aaff);
      flameMat.uniforms.uColorTip.value.setHex(0xff8822);
      flameMat.uniforms.uOpacity.value = 0.48;
      flameCoreMat.uniforms.uColorCore.value.setHex(0xffffff);
      flameCoreMat.uniforms.uColorMid.value.setHex(0x67e8f9);
      flameCoreMat.uniforms.uColorTip.value.setHex(0x38bdf8);
      flameCoreMat.uniforms.uOpacity.value = 0.72;
      flameStreakMat.uniforms.uColorMid.value.setHex(0x44aaff);
      flameStreakMat.uniforms.uColorTip.value.setHex(0xff8822);
      flameStreakMat.uniforms.uOpacity.value = 0.42;
    }
  };

  const setNemesis = (active: boolean) => {
    nemesisMarker.visible = active;
  };

  let lastCamView: CameraMode = 'third';
  const setCameraView = (mode: CameraMode) => {
    const glbLoaded = Boolean(root.userData.glbReady);
    if (glbLoaded) {
      lastCamView = mode;
      cockpitData.cockpitGroup.visible = false;
      for (let i = 0; i < cockpitHiddenMeshes.length; i++) {
        cockpitHiddenMeshes[i].visible = false;
      }
      return;
    }
    if (mode === lastCamView) return;
    lastCamView = mode;
    const isCockpit = mode === 'cockpit';
    cockpitData.cockpitGroup.visible = isCockpit;
    for (let i = 0; i < cockpitHiddenMeshes.length; i++) {
      cockpitHiddenMeshes[i].visible = !isCockpit;
    }
  };

  const updateCockpitTelemetry = (
    speedRatio: number,
    rpmRatio: number,
    nitroRatio: number,
    steerAngle: number,
  ) => {
    cockpitData.steeringWheel.rotation.z = -steerAngle * 2.1;
    const level = Math.max(speedRatio * 0.45, rpmRatio);
    const activeCount = Math.round(THREE.MathUtils.clamp(level, 0, 1) * 8);
    for (let i = 0; i < cockpitData.speedLedMats.length; i++) {
      cockpitData.speedLedMats[i].opacity = i < activeCount ? 0.96 : 0.14;
    }
    const nClamp = THREE.MathUtils.clamp(nitroRatio, 0.01, 1);
    cockpitData.nitroBarMesh.scale.x = nClamp;
    cockpitData.nitroBarMesh.position.x = -(1 - nClamp) * 0.185;
    cockpitData.nitroBarMat.color.setHex(nClamp > 0.25 ? 0x22d3ee : 0xf97316);
  };

  // Modern AAA racing ghost-phase respawn (Forza / GT / Burnout style):
  // Depth-preserving translucency directly on body materials — zero wireframe grid, zero X-ray soup,
  // zero shader recompiles, and zero per-frame allocations.
  type GhostMatEntry = {
    mat: THREE.Material & { opacity: number; transparent: boolean; depthWrite: boolean };
    origTransparent: boolean;
    origOpacity: number;
    origDepthWrite: boolean;
  };
  let ghostEntries: GhostMatEntry[] = [];
  let ghostActive = false;
  let ghostBodyChildCount = -1;

  const restoreGhostMaterials = () => {
    for (let i = 0; i < ghostEntries.length; i++) {
      const e = ghostEntries[i];
      e.mat.transparent = e.origTransparent;
      e.mat.opacity = e.origOpacity;
      e.mat.depthWrite = e.origDepthWrite;
    }
    ghostActive = false;
  };

  const captureGhostMaterials = () => {
    if (ghostEntries.length > 0) {
      restoreGhostMaterials();
    }
    ghostEntries = [];
    const seen = new Set<THREE.Material>();
    const skipNodes = new Set<THREE.Object3D>([
      cockpitData.cockpitGroup,
      hpBarGroup,
      nemesisMarker,
      ...nitroFlames,
      ...jumpJets,
    ]);
    bodyGroup.traverse((obj) => {
      if (skipNodes.has(obj)) return;
      let p: THREE.Object3D | null = obj.parent;
      while (p && p !== bodyGroup) {
        if (skipNodes.has(p)) return;
        p = p.parent;
      }
      const mesh = obj as THREE.Mesh;
      if (!mesh.isMesh || !mesh.material) return;
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      for (let i = 0; i < mats.length; i++) {
        const raw = mats[i] as THREE.Material & {
          opacity?: number;
          transparent?: boolean;
          depthWrite?: boolean;
          blending?: THREE.Blending;
        };
        if (!raw || seen.has(raw) || raw.userData?.sharedMaterial) continue;
        if (raw.blending === THREE.AdditiveBlending) continue;
        if (typeof raw.opacity !== 'number' || typeof raw.transparent !== 'boolean') continue;
        seen.add(raw);
        ghostEntries.push({
          mat: raw as THREE.Material & { opacity: number; transparent: boolean; depthWrite: boolean },
          origTransparent: raw.transparent,
          origOpacity: raw.opacity,
          origDepthWrite: raw.depthWrite !== false,
        });
      }
    });
    ghostBodyChildCount = bodyGroup.children.length;
  };

  const setGhostPhase = (alpha: number) => {
    const a = THREE.MathUtils.clamp(alpha, 0.18, 1);
    if (a >= 0.995) {
      if (ghostActive) restoreGhostMaterials();
      return;
    }
    if (!ghostActive || bodyGroup.children.length !== ghostBodyChildCount) {
      captureGhostMaterials();
      ghostActive = true;
      for (let i = 0; i < ghostEntries.length; i++) {
        const e = ghostEntries[i];
        e.mat.transparent = true;
        // Keep depthWrite on opaque body shells so the ghost silhouette stays sleek with zero interior X-ray artifacts
        e.mat.depthWrite = e.origDepthWrite;
      }
    }
    for (let i = 0; i < ghostEntries.length; i++) {
      const e = ghostEntries[i];
      e.mat.opacity = e.origOpacity * a;
    }
  };

  const rig: CombatCarRig = {
    root,
    bodyGroup,
    frontWheels,
    allWheelSpinners,
    nitroFlames,
    jumpJets,
    exhaustOffsets,
    headlightLights,
    shieldBubble,
    hpBarGroup,
    hpFillMesh,
    hpFillMat,
    nemesisMarker,
    primaryMat,
    accentMat,
    cockpitGroup: cockpitData.cockpitGroup,
    cockpitEyeOffset: cockpitData.cockpitEyeOffset,
    cockpitLookOffset: cockpitData.cockpitLookOffset,
    hoodCamOffset: cockpitData.hoodCamOffset,
    rearMirrorOffset: new THREE.Vector3(0, 1.92, -0.85),
    setCameraView,
    updateCockpitTelemetry,
    updatePaint,
    setFinish: updateFinish,
    getFinish: () => currentFinish,
    updateHpBar,
    setDamageFlash,
    setFlameStyle,
    setNemesis,
    setHeadlightMode,
    setHeadlightSpec,
    setShowroomHeadlightPreview,
    updateHeadlightFlares,
    updateBrakeLights,
    setGhostPhase,
    onAnimate: specialAnimate,
  };

  if (carId === 'dirt_devil' && !skipCustomGlb) {
    attachCustomGlbCarModel(
      rig,
      '/3d/dune_crusher/base_basic_pbr.glb',
      ['/3d/dune_crusher/texture_emissive.png', '/3d/DUNE CRUSHER/texture_emissive.png'],
      {
        targetLength: 4.85,
        yaw: 0,
        emissiveIntensity: 1.4,
        recolorBlueTo: paint.primary,
        recolorSource: 'blue',
      },
    );
  } else if (carId === 'marauder' && !skipCustomGlb) {
    attachCustomGlbCarModel(
      rig,
      '/3d/v8_interceptor/base_basic_pbr.glb',
      [],
      {
        targetLength: 5.15,
        yaw: 0,
        emissiveIntensity: 1.4,
        recolorBlueTo: paint.primary,
        recolorSource: 'blue',
      },
    );
  } else if (carId === 'battle_trak' && !skipCustomGlb) {
    attachCustomGlbCarModel(
      rig,
      '/3d/iron_rhino/base_basic_pbr.glb',
      [],
      {
        targetLength: 6.15,
        yaw: 0,
        emissiveIntensity: 1.4,
        recolorBlueTo: paint.primary,
        recolorSource: 'blue',
      },
    );
  } else if (carId === 'air_blade' && !skipCustomGlb) {
    attachCustomGlbCarModel(
      rig,
      '/3d/hover_viper/base_basic_pbr.glb',
      ['/3d/hover_viper/texture_emissive.png', '/3d/HOVER-VIPER/texture_emissive.png'],
      {
        targetLength: 6.75,
        widthScale: 1.25,
        heightScale: 1.08,
        yaw: 0,
        emissiveIntensity: 1.55,
        recolorBlueTo: paint.primary,
        recolorSource: 'blue',
        paintMaskMode: 'hover_viper',
      },
    );
  } else if (carId === 'havoc_titan' && !skipCustomGlb) {
    attachCustomGlbCarModel(
      rig,
      '/3d/havoc_titan/base_basic_pbr.glb',
      ['/3d/havoc_titan/texture_emissive.png', '/3d/HAVOC TITAN/texture_emissive.png'],
      {
        targetLength: 5.85,
        yaw: 0,
        emissiveIntensity: 1.45,
        recolorBlueTo: paint.primary,
        recolorSource: 'blue',
      },
    );
  } else if (carId === 'selene_cyber' && !skipCustomGlb) {
    attachCustomGlbCarModel(
      rig,
      '/3d/\u0421ustom \u0421yberpunk \u0421ar/CustomCyberpunkCar.glb',
      [], // CustomCyberpunkCar.glb embeds its emissiveMap on Mat[0]; external 4K PNG would leak onto Mat[1]/Mat[2] and waste VRAM
      {
        targetLength: 6.20,
        yaw: 0,
        emissiveIntensity: 1.2,
        emissiveIntensityCap: 1.45,
        clampPbrFinish: true,
        useStandardMaterial: true,
        useShadowProxy: true,
        maxTextureSize: Math.min(getActiveGraphicsSettings().maxGlbTextureSize, 1024),
        nitroFlameOffsets: [
          { x: -0.28, y: 0.556, z: -2.96, scale: 0.96 },
          { x: 0.28, y: 0.556, z: -2.96, scale: 0.96 },
        ],
        frontLightAnchors: [
          { x: -0.794, y: 0.650, z: 2.86, color: 0x38e8ff, scaleX: 1.05, scaleY: 0.42 },
          { x: 0.794, y: 0.650, z: 2.86, color: 0x38e8ff, scaleX: 1.05, scaleY: 0.42 },
        ],
        rearLightAnchors: [
          { x: -0.715, y: 1.066, z: -2.92, color: 0xff3b18, scaleX: 0.72, scaleY: 0.22 },
          { x: 0.715, y: 1.066, z: -2.92, color: 0xff3b18, scaleX: 0.72, scaleY: 0.22 },
        ],
      },
    );
  } else if (carId === 'omega_archon' && !skipCustomGlb) {
    attachCustomGlbCarModel(
      rig,
      '/3d/base_basic_pbr.glb',
      ['/3d/texture_emissive.png', '/assets/aistudio/texture_emissive_67be0355.png'],
      {
        targetLength: 6.35,
        yaw: 0,
        emissiveIntensity: 1.85,
        enableHoverTurbines: true,
      },
    );
  }

  return rig;
}

export function isCustomGlbCar(carId: CarId): boolean {
  return (
    carId === 'dirt_devil' ||
    carId === 'marauder' ||
    carId === 'battle_trak' ||
    carId === 'air_blade' ||
    carId === 'havoc_titan' ||
    carId === 'selene_cyber' ||
    carId === 'omega_archon'
  );
}

// One-line yaw adjustment if an imported GLB faces -Z instead of +Z (use Math.PI to flip)
const CUSTOM_BOSS_GLB_YAW = 0;

export { whenGlbAssetsReady };

function finishToModeNumber(finish: HullFinish): number {
  if (finish === 'matte') return 1.0;
  if (finish === 'gloss') return 2.0;
  return 0.0; // metallic
}

function applyFinishToPhysicalMat(mat: THREE.MeshPhysicalMaterial, finish: HullFinish): void {
  if (finish === 'gloss') {
    mat.clearcoat = 0.1;
    mat.clearcoatRoughness = 0.5;
    mat.envMapIntensity = 0.38;
  } else if (finish === 'matte') {
    mat.clearcoat = 0.0;
    mat.clearcoatRoughness = 1.0;
    mat.envMapIntensity = 0.3;
  } else {
    mat.clearcoat = 0.05;
    mat.clearcoatRoughness = 0.55;
    mat.envMapIntensity = 0.35;
  }
}

const VEHICLE_CLOSE_GLARE_CLAMP_GLSL = /* glsl */ `
{
  float mrCamDist = length(vViewPosition);
  float mrNear = (1.0 - smoothstep(2.5, 5.0, mrCamDist)) * uLowVis;
  if (mrNear > 0.001) {
    vec3 mrLit = max(outgoingLight - totalEmissiveRadiance, vec3(0.0));
    float mrPeak = max(mrLit.r, max(mrLit.g, mrLit.b));
    if (mrPeak > 0.78) {
      float mrExcess = mrPeak - 0.78;
      float mrRolled = 0.78 + mrExcess / (1.0 + mrExcess * 4.5);
      mrLit *= mix(mrPeak, mrRolled, mrNear) / mrPeak;
      outgoingLight = mrLit + totalEmissiveRadiance;
    }
  }
}
#include <opaque_fragment>`;

export function applyCloseRangeGlareClamp(
  mat: THREE.MeshStandardMaterial,
  lowVisUniform: { value: number },
): void {
  mat.customProgramCacheKey = () => 'mr_close_glare_clamp_v1';
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uLowVis = lowVisUniform;
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <common>',
      `#include <common>
uniform float uLowVis;`,
    );
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <opaque_fragment>',
      VEHICLE_CLOSE_GLARE_CLAMP_GLSL,
    );
  };
}

function applySelectiveBluePaintShader(
  mat: THREE.MeshStandardMaterial,
  paintUniform: { value: THREE.Color },
  strengthUniform: { value: number },
  finishUniform: { value: number },
  lowVisUniform: { value: number },
  recolorSource: 'blue' | 'red' = 'blue',
  paintMaskMode: 'default' | 'hover_viper' = 'default',
): void {
  const isHoverViper = paintMaskMode === 'hover_viper';
  mat.customProgramCacheKey = () => `mr_paint_recolor_v6_${recolorSource}_${paintMaskMode}`;
  const isRed = recolorSource === 'red';
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uPaintColor = paintUniform;
    shader.uniforms.uRecolorStrength = strengthUniform;
    shader.uniforms.uFinishMode = finishUniform;
    shader.uniforms.uLowVis = lowVisUniform;

    if (isHoverViper) {
      shader.vertexShader = shader.vertexShader.replace(
        '#include <common>',
        `#include <common>
varying vec3 vMrLocalPos;`,
      );
      shader.vertexShader = shader.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
vMrLocalPos = position;`,
      );

      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <common>',
        `#include <common>
uniform vec3 uPaintColor;
uniform float uRecolorStrength;
uniform float uFinishMode;
uniform float uLowVis;
varying vec3 vMrLocalPos;`,
      );

      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
float mrPaintMask = 0.0;
{
  vec3 mrSq = sqrt(max(diffuseColor.rgb, vec3(0.0)));
  float mrInvB = 1.0 / max(mrSq.b, 0.001);
  float mrBlueVsR = (mrSq.b - mrSq.r) * mrInvB;
  float mrBlueVsG = (mrSq.b - mrSq.g) * mrInvB;
  float mrMaxC = max(mrSq.r, max(mrSq.g, mrSq.b));
  float mrMinC = min(mrSq.r, min(mrSq.g, mrSq.b));
  float mrSat = (mrMaxC - mrMinC) / max(mrMaxC, 0.001);

  float mrMaskBR = smoothstep(0.08, 0.18, mrBlueVsR);
  float mrMaskBG = smoothstep(-0.08, 0.10, mrBlueVsG);
  float mrMaskSat = smoothstep(0.10, 0.21, mrSat);
  float mrMaskVal = smoothstep(0.14, 0.24, mrSq.b);
  // Protect glowing white-cyan plasma core and rough matte rubber/black steel/skis
  float mrNotGlow = 1.0 - smoothstep(0.60, 0.78, mrSq.g) * smoothstep(0.68, 0.84, mrSq.b);
  float mrNotMatteDark = 1.0 - smoothstep(0.64, 0.78, roughnessFactor) * (1.0 - smoothstep(0.32, 0.48, mrSat));

  float mrColorMask = clamp(mrMaskBR * mrMaskBG * mrMaskSat * mrMaskVal * mrNotGlow * mrNotMatteDark, 0.0, 1.0);

  // Hardware exclusion zones in raw HOVER-VIPER object space (zero extra textures or draw calls)
  float mrAx = abs(vMrLocalPos.x);
  float mrY = vMrLocalPos.y;
  float mrZ = vMrLocalPos.z;
  float mrInCockpit = (1.0 - smoothstep(0.195, 0.23, mrAx)) * smoothstep(0.335, 0.365, mrY) * smoothstep(-0.28, -0.22, mrZ) * (1.0 - smoothstep(0.43, 0.49, mrZ));
  float mrInCoil = (1.0 - smoothstep(0.19, 0.225, mrAx)) * smoothstep(0.315, 0.35, mrY) * smoothstep(-0.80, -0.74, mrZ) * (1.0 - smoothstep(-0.25, -0.20, mrZ));
  float mrInTracks = (1.0 - smoothstep(0.18, 0.21, mrY)) * (1.0 - smoothstep(-0.10, -0.02, mrZ));
  float mrInSkis = (1.0 - smoothstep(0.155, 0.185, mrY)) * smoothstep(0.12, 0.18, mrZ);
  float mrInSpikes = (1.0 - smoothstep(0.14, 0.18, mrAx)) * smoothstep(0.73, 0.79, mrZ);
  float mrInRearBox = smoothstep(0.285, 0.325, mrAx) * smoothstep(0.18, 0.22, mrY) * (1.0 - smoothstep(0.365, 0.40, mrY)) * smoothstep(-0.66, -0.58, mrZ) * (1.0 - smoothstep(-0.08, -0.01, mrZ));
  float mrInNozzle = (1.0 - smoothstep(-0.80, -0.74, mrZ)) * (1.0 - smoothstep(0.22, 0.27, mrAx)) * (1.0 - smoothstep(0.38, 0.43, mrY));
  float mrExcl = max(max(max(mrInCockpit, mrInCoil), max(mrInTracks, mrInSkis)), max(max(mrInSpikes, mrInRearBox), mrInNozzle));

  mrPaintMask = mrColorMask * (1.0 - mrExcl) * uRecolorStrength;
  if (mrPaintMask > 0.001) {
    float mrLum = dot(diffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722));
    float mrRef = max(diffuseColor.b, mrLum * 1.45);
    float mrRel = clamp(mrRef / 0.17, 0.18, 1.85);
    float mrEdge = max(0.0, mrRel - 1.38) * 0.09;
    float mrMaxPaint = max(uPaintColor.r, max(uPaintColor.g, uPaintColor.b));
    float mrIsColor = smoothstep(0.004, 0.04, mrMaxPaint);
    vec3 mrBaseTarget = mix(vec3(0.007), uPaintColor, mrIsColor);
    float mrEdgeScale = mix(0.26, 1.0, mrIsColor);
    vec3 mrRecoloredLinear = clamp(mrBaseTarget * mrRel + vec3(mrEdge * mrEdgeScale), vec3(0.0), vec3(1.18));
    diffuseColor.rgb = mix(diffuseColor.rgb, mrRecoloredLinear, mrPaintMask);

    float mrTargetRough = uFinishMode < 0.5 ? 0.48 : (uFinishMode < 1.5 ? 0.80 : 0.44);
    float mrRoughSpread = uFinishMode < 0.5 ? 0.10 : (uFinishMode < 1.5 ? 0.06 : 0.06);
    float mrRoughVar = (roughnessFactor - 0.55) * mrRoughSpread;
    roughnessFactor = mix(roughnessFactor, clamp(mrTargetRough + mrRoughVar, 0.38, 0.94), mrPaintMask);
  }
}`,
      );

      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <metalnessmap_fragment>',
        `#include <metalnessmap_fragment>
if (mrPaintMask > 0.001) {
  float mrTargetMetal = uFinishMode < 0.5 ? 0.42 : (uFinishMode < 1.5 ? 0.04 : 0.16);
  metalnessFactor = mix(metalnessFactor, mrTargetMetal, mrPaintMask);
}`,
      );
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <opaque_fragment>',
        VEHICLE_CLOSE_GLARE_CLAMP_GLSL,
      );
      return;
    }

    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <common>',
      `#include <common>
uniform vec3 uPaintColor;
uniform float uRecolorStrength;
uniform float uFinishMode;
uniform float uLowVis;`,
    );

    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <map_fragment>',
      isRed
        ? `#include <map_fragment>
float mrPaintMask = 0.0;
{
  vec3 mrSq = sqrt(max(diffuseColor.rgb, vec3(0.0)));
  float mrInvR = 1.0 / max(mrSq.r, 0.001);
  float mrRedVsB = (mrSq.r - mrSq.b) * mrInvR;
  float mrRedVsG = (mrSq.r - mrSq.g) * mrInvR;
  float mrMaskRB = smoothstep(0.14, 0.28, mrRedVsB);
  float mrMaskRG = smoothstep(0.10, 0.24, mrRedVsG);
  float mrMaskVal = smoothstep(0.12, 0.22, mrSq.r);
  mrPaintMask = clamp(mrMaskRB * mrMaskRG * mrMaskVal, 0.0, 1.0) * uRecolorStrength;
  if (mrPaintMask > 0.001) {
    float mrLum = dot(diffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722));
    float mrRef = max(diffuseColor.r, mrLum * 1.45);
    float mrRel = clamp(mrRef / 0.16, 0.18, 1.85);
    float mrEdge = max(0.0, mrRel - 1.38) * 0.09;
    float mrMaxPaint = max(uPaintColor.r, max(uPaintColor.g, uPaintColor.b));
    float mrIsColor = smoothstep(0.004, 0.04, mrMaxPaint);
    vec3 mrBaseTarget = mix(vec3(0.007), uPaintColor, mrIsColor);
    float mrEdgeScale = mix(0.26, 1.0, mrIsColor);
    vec3 mrRecoloredLinear = clamp(mrBaseTarget * mrRel + vec3(mrEdge * mrEdgeScale), vec3(0.0), vec3(1.18));
    diffuseColor.rgb = mix(diffuseColor.rgb, mrRecoloredLinear, mrPaintMask);
  }
}`
        : `#include <map_fragment>
float mrPaintMask = 0.0;
{
  // Direct linear-space steel-blue body paint mask (catches full body panels, leaves neutral grey/chrome/rubber/rust untouched)
  vec3 mrSq = sqrt(max(diffuseColor.rgb, vec3(0.0)));
  float mrInvB = 1.0 / max(mrSq.b, 0.001);
  float mrBlueVsR = (mrSq.b - mrSq.r) * mrInvB;
  float mrBlueVsG = (mrSq.b - mrSq.g) * mrInvB;
  float mrMaskBR = smoothstep(0.08, 0.22, mrBlueVsR);
  float mrMaskBG = smoothstep(-0.06, 0.10, mrBlueVsG);
  float mrMaskVal = smoothstep(0.10, 0.20, mrSq.b);
  mrPaintMask = clamp(mrMaskBR * mrMaskBG * mrMaskVal, 0.0, 1.0) * uRecolorStrength;
  if (mrPaintMask > 0.001) {
    // Preserve baked panel shading, scratches & AO while keeping rich target pigment (including true #000000 obsidian black)
    float mrLum = dot(diffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722));
    float mrRef = max(diffuseColor.b, mrLum * 1.45);
    float mrRel = clamp(mrRef / 0.17, 0.18, 1.85);
    float mrEdge = max(0.0, mrRel - 1.38) * 0.09;
    float mrMaxPaint = max(uPaintColor.r, max(uPaintColor.g, uPaintColor.b));
    float mrIsColor = smoothstep(0.004, 0.04, mrMaxPaint);
    vec3 mrBaseTarget = mix(vec3(0.007), uPaintColor, mrIsColor);
    float mrEdgeScale = mix(0.26, 1.0, mrIsColor);
    vec3 mrRecoloredLinear = clamp(mrBaseTarget * mrRel + vec3(mrEdge * mrEdgeScale), vec3(0.0), vec3(1.18));
    diffuseColor.rgb = mix(diffuseColor.rgb, mrRecoloredLinear, mrPaintMask);
  }
}`,
    );

    // Override PBR roughness & metalness specifically on the painted body panels so Gloss / Metallic / Matte are unmistakably distinct
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <roughnessmap_fragment>',
      `#include <roughnessmap_fragment>
if (mrPaintMask > 0.001) {
  float mrTargetRough = uFinishMode < 0.5 ? 0.48 : (uFinishMode < 1.5 ? 0.80 : 0.44);
  float mrRoughSpread = uFinishMode < 0.5 ? 0.10 : (uFinishMode < 1.5 ? 0.06 : 0.06);
  float mrRoughVar = (roughnessFactor - 0.55) * mrRoughSpread;
  roughnessFactor = mix(roughnessFactor, clamp(mrTargetRough + mrRoughVar, 0.38, 0.94), mrPaintMask);
}`,
    );

    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <metalnessmap_fragment>',
      `#include <metalnessmap_fragment>
if (mrPaintMask > 0.001) {
  float mrTargetMetal = uFinishMode < 0.5 ? 0.42 : (uFinishMode < 1.5 ? 0.04 : 0.16);
  metalnessFactor = mix(metalnessFactor, mrTargetMetal, mrPaintMask);
}`,
    );
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <opaque_fragment>',
        VEHICLE_CLOSE_GLARE_CLAMP_GLSL,
      );
  };
}

function applyAntiGlareFinishShader(
  mat: THREE.MeshStandardMaterial,
  finishUniform: { value: number },
  lowVisUniform: { value: number },
): void {
  mat.customProgramCacheKey = () => 'mr_antiglare_finish_v2';
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uFinishMode = finishUniform;
    shader.uniforms.uLowVis = lowVisUniform;
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <common>',
      `#include <common>
uniform float uFinishMode;
uniform float uLowVis;`,
    );
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <roughnessmap_fragment>',
      `#include <roughnessmap_fragment>
{
  float mrTargetRough = uFinishMode < 0.5 ? 0.48 : (uFinishMode < 1.5 ? 0.80 : 0.44);
  float mrRoughSpread = uFinishMode < 0.5 ? 0.10 : (uFinishMode < 1.5 ? 0.06 : 0.06);
  float mrRoughVar = (roughnessFactor - 0.55) * mrRoughSpread;
  roughnessFactor = clamp(mrTargetRough + mrRoughVar, 0.38, 0.94);
}`,
    );
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <metalnessmap_fragment>',
      `#include <metalnessmap_fragment>
{
  float mrTargetMetal = uFinishMode < 0.5 ? 0.42 : (uFinishMode < 1.5 ? 0.04 : 0.16);
  metalnessFactor = mix(metalnessFactor, mrTargetMetal, 0.85);
}`,
    );
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <opaque_fragment>',
      VEHICLE_CLOSE_GLARE_CLAMP_GLSL,
    );
  };
}

export function attachCustomGlbCarModel(
  rig: CombatCarRig,
  glbUrl: string,
  emissiveUrls: string[] = [],
  options?: {
    targetLength?: number;
    widthScale?: number;
    heightScale?: number;
    yaw?: number;
    emissiveIntensity?: number;
    emissiveIntensityCap?: number;
    clampPbrFinish?: boolean;
    useStandardMaterial?: boolean;
    useShadowProxy?: boolean;
    maxTextureSize?: number;
    recolorBlueTo?: string | number;
    recolorSource?: 'blue' | 'red';
    paintMaskMode?: 'default' | 'hover_viper';
    nitroFlameOffsets?: Array<{ x: number; y: number; z: number; scale?: number }>;
    frontLightAnchors?: Array<{ x: number; y: number; z: number; color?: number; scaleX?: number; scaleY?: number }>;
    rearLightAnchors?: Array<{ x: number; y: number; z: number; color?: number; scaleX?: number; scaleY?: number }>;
    enableHoverTurbines?: boolean;
  },
): void {
  const targetLength = options?.targetLength ?? 5.2;
  const widthScale = options?.widthScale ?? 1.0;
  const heightScale = options?.heightScale ?? 1.0;
  const yaw = options?.yaw ?? CUSTOM_BOSS_GLB_YAW;
  const emissiveIntensity = options?.emissiveIntensity ?? 1.5;
  const emissiveIntensityCap = options?.emissiveIntensityCap;
  const clampPbrFinish = Boolean(options?.clampPbrFinish);
  const useStandardMaterial = Boolean(options?.useStandardMaterial);
  const maxTextureSize = options?.maxTextureSize;
  const recolorSource = options?.recolorSource ?? 'blue';
  const paintMaskMode = options?.paintMaskMode ?? 'default';
  rig.root.userData.glbReady = false;

  const paintUniform =
    options?.recolorBlueTo !== undefined
      ? { value: new THREE.Color(options.recolorBlueTo) }
      : null;
  const strengthUniform = { value: paintUniform ? 1.0 : 0.0 };
  const finishUniform = { value: finishToModeNumber(rig.getFinish?.() ?? 'metallic') };
  const lowVisUniform =
    (rig.root.userData.lowVisUniform as { value: number } | undefined) ?? { value: 0.0 };
  rig.root.userData.lowVisUniform = lowVisUniform;
  const glbPhysicalMats: THREE.MeshPhysicalMaterial[] = [];

  // Wire updatePaint immediately so any paint change before async load resolves is still respected
  if (paintUniform) {
    const origUpdatePaint = rig.updatePaint;
    rig.updatePaint = (newPaint: PaintOption) => {
      origUpdatePaint(newPaint);
      paintUniform.value.set(newPaint.primary);
    };
  }

  // Wire setFinish immediately so Gloss / Metallic / Matte apply both before and after GLB load
  const origSetFinish = rig.setFinish;
  let desiredFinish: HullFinish = rig.getFinish?.() ?? 'metallic';
  rig.setFinish = (finish: HullFinish) => {
    desiredFinish = finish;
    rig.bodyGroup.userData.hullFinish = finish;
    origSetFinish?.(finish);
    finishUniform.value = finishToModeNumber(finish);
    for (const mat of glbPhysicalMats) {
      const hadClearcoat = mat.clearcoat > 0;
      applyFinishToPhysicalMat(mat, finish);
      if (!paintUniform && !clampPbrFinish) {
        if (finish === 'gloss') {
          mat.roughness = 0.45;
          mat.metalness = 0.22;
        } else if (finish === 'matte') {
          mat.roughness = 0.8;
          mat.metalness = 0.06;
        } else {
          mat.roughness = 0.5;
          mat.metalness = 0.38;
        }
      }
      if ((mat.clearcoat > 0) !== hadClearcoat) {
        mat.needsUpdate = true;
      }
    }
  };

  void Promise.all([
    loadGlbSceneOnce(
      glbUrl,
      maxTextureSize !== undefined ? { maxTextureSize } : undefined,
    ),
    emissiveUrls.length > 0 ? loadFirstEmissiveTexture(emissiveUrls) : Promise.resolve(null),
  ]).then(([sourceScene, emissiveTex]) => {
    if (!sourceScene) {
      return;
    }
    // Guard in case the rig was already detached/disposed before the async load completed
    if (!rig.root.parent) return;

    const modelRoot = new THREE.Group();
    modelRoot.name = 'custom_glb_car_model';
    const cloned = sourceScene.clone(true);
    cloned.rotation.y = yaw;

    const glbStandardMats: Array<{
      mat: THREE.MeshStandardMaterial;
      baseEmissive: THREE.Color;
      baseIntensity: number;
    }> = [];

    let totalSourceVerts = 0;
    cloned.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const mesh = obj as THREE.Mesh;
        const pos = mesh.geometry?.getAttribute('position');
        if (pos) totalSourceVerts += pos.count;
      }
    });
    const shadowsEnabled = getActiveGraphicsSettings().shadows !== 'off';
    const useShadowProxy = Boolean(options?.useShadowProxy) || totalSourceVerts > 18000;

    cloned.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const mesh = obj as THREE.Mesh;
        mesh.userData.sharedGeometry = true;
        mesh.castShadow = shadowsEnabled && !useShadowProxy;
        mesh.receiveShadow = shadowsEnabled;
        const srcMats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        const clonedMats = srcMats.map((m) => {
          if (m instanceof THREE.MeshStandardMaterial) {
            let mat: THREE.MeshStandardMaterial;
            if (useStandardMaterial) {
              mat = new THREE.MeshStandardMaterial({
                name: m.name,
                color: m.color.clone(),
                map: m.map,
                normalMap: m.normalMap,
                normalScale: m.normalScale.clone(),
                roughnessMap: m.roughnessMap,
                metalnessMap: m.metalnessMap,
                aoMap: m.aoMap,
                aoMapIntensity: m.aoMapIntensity,
                emissive: m.emissive.clone(),
                emissiveMap: m.emissiveMap,
                emissiveIntensity: m.emissiveIntensity,
                roughness: m.roughness,
                metalness: m.metalness,
                transparent: m.transparent,
                opacity: m.opacity,
                alphaTest: m.alphaTest,
                side: m.side,
                envMapIntensity: desiredFinish === 'gloss' ? 0.38 : desiredFinish === 'matte' ? 0.3 : 0.35,
              });
            } else {
              const physMat =
                m instanceof THREE.MeshPhysicalMaterial
                  ? m.clone()
                  : new THREE.MeshPhysicalMaterial({
                      name: m.name,
                      color: m.color.clone(),
                      map: m.map,
                      normalMap: m.normalMap,
                      normalScale: m.normalScale.clone(),
                      roughnessMap: m.roughnessMap,
                      metalnessMap: m.metalnessMap,
                      aoMap: m.aoMap,
                      aoMapIntensity: m.aoMapIntensity,
                      emissive: m.emissive.clone(),
                      emissiveMap: m.emissiveMap,
                      emissiveIntensity: m.emissiveIntensity,
                      roughness: m.roughness,
                      metalness: m.metalness,
                      transparent: m.transparent,
                      opacity: m.opacity,
                      alphaTest: m.alphaTest,
                      side: m.side,
                    });
              applyFinishToPhysicalMat(physMat, desiredFinish);
              glbPhysicalMats.push(physMat);
              mat = physMat;
            }
            if (!mat.roughnessMap) {
              mat.roughness = THREE.MathUtils.clamp(mat.roughness, 0.45, 0.78);
            }
            if (emissiveTex && !mat.emissiveMap) {
              mat.emissiveMap = emissiveTex;
              mat.emissive.setHex(0xffffff);
              const targetInt = emissiveIntensityCap
                ? Math.min(emissiveIntensity, emissiveIntensityCap)
                : Math.min(emissiveIntensity, 1.15);
              mat.emissiveIntensity = targetInt;
            } else if (mat.emissiveMap) {
              if (emissiveIntensityCap !== undefined) {
                mat.emissiveIntensity = THREE.MathUtils.clamp(
                  mat.emissiveIntensity,
                  Math.min(emissiveIntensity, emissiveIntensityCap),
                  emissiveIntensityCap,
                );
              } else {
                mat.emissiveIntensity = Math.max(mat.emissiveIntensity, Math.min(emissiveIntensity, 1.15));
              }
            }
            if (paintUniform) {
              applySelectiveBluePaintShader(
                mat,
                paintUniform,
                strengthUniform,
                finishUniform,
                lowVisUniform,
                recolorSource,
                paintMaskMode,
              );
            } else if (clampPbrFinish) {
              // Keep scalar roughness/metalness at 1.0 when texture maps exist so shader reads true variation before clamping
              if (mat.roughnessMap) mat.roughness = 1.0;
              if (mat.metalnessMap) mat.metalness = 1.0;
              applyAntiGlareFinishShader(mat, finishUniform, lowVisUniform);
            } else {
              if (desiredFinish === 'gloss') {
                mat.roughness = 0.45;
                mat.metalness = 0.22;
              } else if (desiredFinish === 'matte') {
                mat.roughness = 0.8;
                mat.metalness = 0.06;
              } else {
                mat.roughness = 0.5;
                mat.metalness = 0.38;
              }
              applyCloseRangeGlareClamp(mat, lowVisUniform);
            }
            mat.needsUpdate = true;
            glbStandardMats.push({
              mat,
              baseEmissive: mat.emissive.clone(),
              baseIntensity: mat.emissiveIntensity,
            });
            return mat;
          }
          return m.clone();
        });
        mesh.material = Array.isArray(mesh.material) ? clonedMats : clonedMats[0];
      }
    });

    // Normalize scale & ground placement so the GLB matches car hitbox & track clearance
    cloned.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(cloned);
    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    box.getSize(size);
    box.getCenter(center);

    const horizMax = Math.max(size.x, size.z, 0.001);
    const scale = targetLength / horizMax;
    const sx = scale * widthScale;
    const sy = scale * heightScale;
    const sz = scale;
    cloned.scale.set(sx, sy, sz);
    cloned.position.set(
      -center.x * sx,
      -box.min.y * sy + 0.02,
      -center.z * sz,
    );
    modelRoot.add(cloned);

    if (options?.nitroFlameOffsets && options.nitroFlameOffsets.length > 0) {
      rig.nitroFlames.forEach((flame, idx) => {
        const cfg = options.nitroFlameOffsets![idx];
        if (!cfg) return;
        flame.position.set(cfg.x, cfg.y, cfg.z);
        if (cfg.scale !== undefined) flame.userData.baseRadiusScale = cfg.scale;
      });
    }

    const finalHeight = size.y * sy + 0.02;
    rig.hpBarGroup.position.y = Math.max(rig.hpBarGroup.position.y, finalHeight + 1.15);

    // Hide all procedural chassis meshes (including interior cockpit and any roof turret) while preserving FX & lights
    const keepInBody = new Set<THREE.Object3D>([
      ...rig.nitroFlames,
      ...rig.jumpJets,
      ...rig.headlightLights,
    ]);
    // Compute the loaded GLB model's exact local bounding box in O(1) from pre-scale bounds (no second vertex scan!)
    const finalBox = new THREE.Box3(
      new THREE.Vector3(
        box.min.x * sx + cloned.position.x,
        box.min.y * sy + cloned.position.y,
        box.min.z * sz + cloned.position.z,
      ),
      new THREE.Vector3(
        box.max.x * sx + cloned.position.x,
        box.max.y * sy + cloned.position.y,
        box.max.z * sz + cloned.position.z,
      ),
    );
    const finalSize = new THREE.Vector3();
    const finalCenter = new THREE.Vector3();
    finalBox.getSize(finalSize);
    finalBox.getCenter(finalCenter);

    // Ultra-lightweight 12-triangle shadow proxy box for dense GLB cars (eliminates multi-pass shadow map FPS drops)
    if (shadowsEnabled && useShadowProxy) {
      const shadowProxyMat = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false });
      const shadowProxy = new THREE.Mesh(
        new THREE.BoxGeometry(finalSize.x * 0.88, finalSize.y * 0.72, finalSize.z * 0.9),
        shadowProxyMat,
      );
      shadowProxy.name = 'glb_shadow_proxy';
      shadowProxy.position.set(
        finalCenter.x,
        finalBox.min.y + finalSize.y * 0.44,
        finalCenter.z,
      );
      shadowProxy.castShadow = true;
      shadowProxy.receiveShadow = false;
      modelRoot.add(shadowProxy);
    }

    // True exterior Hood / Roof-Edge camera derived from the loaded GLB Box3 (zero interior clipping!):
    rig.hoodCamOffset.set(
      finalCenter.x,
      finalBox.min.y + finalSize.y * 0.96,
      finalCenter.z + finalSize.z * 0.08,
    );
    rig.cockpitEyeOffset.copy(rig.hoodCamOffset);
    // Automotive Rear Optics camera cleanly above the roofline / rear spoiler (no wing or flame occlusion!)
    rig.rearMirrorOffset.set(
      finalCenter.x,
      finalBox.max.y + 0.24,
      finalBox.min.z + finalSize.z * 0.26,
    );

    const rearBumperZ = finalBox.min.z; // car faces +Z forward, so min.z is the rear face
    const frontBumperZ = finalBox.max.z; // car faces +Z forward, so max.z is the front face

    // Skip expensive vertex extraction when all exhaust & light anchors are explicitly supplied (e.g. selene_cyber)
    const hasAllExplicitAnchors =
      Boolean(options?.nitroFlameOffsets?.length) &&
      Boolean(options?.frontLightAnchors?.length) &&
      Boolean(options?.rearLightAnchors?.length);

    const vertCoords: number[] = [];
    const namedExhaustAnchors: Array<{ pos: THREE.Vector3; radiusScale: number; vertical: boolean }> = [];
    if (!hasAllExplicitAnchors) {
      // Collect model-space vertices once (shared across stack, nozzle, pipe & taillight analyzers)
      modelRoot.updateMatrixWorld(true);
      const _vTmp = new THREE.Vector3();
      const _invModel = new THREE.Matrix4().copy(modelRoot.matrixWorld).invert();
      const _mVert = new THREE.Matrix4();
      const exhaustNameRe = /exhaust|thruster|nozzle|tailpipe|pipe|jet|burner/i;

      cloned.traverse((obj) => {
        if (obj !== cloned && obj.name && obj.name !== 'model' && exhaustNameRe.test(obj.name)) {
          const nodeBox = new THREE.Box3().setFromObject(obj);
          if (!nodeBox.isEmpty()) {
            const nc = new THREE.Vector3();
            const ns = new THREE.Vector3();
            nodeBox.getCenter(nc);
            nodeBox.getSize(ns);
            const isTallVert = ns.y > Math.max(ns.x, ns.z) * 1.45 && nodeBox.max.y > finalBox.min.y + finalSize.y * 0.85;
            const pos = isTallVert
              ? new THREE.Vector3(nc.x, nodeBox.max.y, nc.z)
              : new THREE.Vector3(nc.x, nc.y, nodeBox.min.z);
            const crossDim = isTallVert ? (ns.x + ns.z) * 0.5 : (ns.x + ns.y) * 0.5;
            const rScale = THREE.MathUtils.clamp((crossDim * 0.44) / 0.145, 0.8, 2.35);
            namedExhaustAnchors.push({ pos, radiusScale: rScale, vertical: isTallVert });
          } else {
            const wp = new THREE.Vector3();
            obj.getWorldPosition(wp);
            modelRoot.worldToLocal(wp);
            namedExhaustAnchors.push({ pos: wp, radiusScale: 1.0, vertical: false });
          }
        }

        if ((obj as THREE.Mesh).isMesh) {
          const mesh = obj as THREE.Mesh;
          const posAttr = mesh.geometry?.getAttribute('position');
          if (!posAttr) return;
          _mVert.multiplyMatrices(_invModel, mesh.matrixWorld);
          // Subsample ultra-dense meshes smoothly (>60k verts) so analysis stays <2ms
          const step = posAttr.count > 60000 ? Math.ceil(posAttr.count / 60000) : 1;
          for (let i = 0; i < posAttr.count; i += step) {
            _vTmp.fromBufferAttribute(posAttr, i).applyMatrix4(_mVert);
            vertCoords.push(_vTmp.x, _vTmp.y, _vTmp.z);
          }
        }
      });
      namedExhaustAnchors.sort((a, b) => a.pos.x - b.pos.x);
    }

    const totalVerts = vertCoords.length / 3;
    const cx = finalCenter.x;
    const minY = finalBox.min.y;
    const maxY = finalBox.max.y;
    const sizeX = Math.max(0.1, finalSize.x);
    const sizeY = Math.max(0.1, finalSize.y);
    const sizeZ = Math.max(0.1, finalSize.z);

    // ─── Unified Dynamic Exhaust Detector (zero hardcoded car IDs!) ───
    let targetAnchors: THREE.Vector3[] = [];
    let verticalStacks = false;
    let detectedRadiusScale = 1.0;

    if (options?.nitroFlameOffsets && options.nitroFlameOffsets.length > 0) {
      targetAnchors = options.nitroFlameOffsets.map((cfg) => new THREE.Vector3(cfg.x, cfg.y, cfg.z));
      detectedRadiusScale = options.nitroFlameOffsets[0]?.scale ?? 1.0;
    } else if (namedExhaustAnchors.length > 0) {
      // Priority 1: Named GLB exhaust/thruster/nozzle sub-nodes
      targetAnchors = namedExhaustAnchors.map((a) => a.pos);
      verticalStacks = namedExhaustAnchors.some((a) => a.vertical);
      detectedRadiusScale = namedExhaustAnchors[0].radiusScale;
    } else if (totalVerts > 0) {
      // Priority 2: Automatic tall twin vertical exhaust stack detection (heavy trucks, rigs)
      const roofYs: number[] = [];
      for (let i = 0; i < vertCoords.length; i += 3) {
        if (Math.abs(vertCoords[i] - cx) < sizeX * 0.30 && vertCoords[i + 1] > minY + sizeY * 0.55) {
          roofYs.push(vertCoords[i + 1]);
        }
      }
      roofYs.sort((a, b) => a - b);
      const p90Roof = roofYs.length > 0 ? roofYs[Math.floor(roofYs.length * 0.90)] : maxY;
      const rise = maxY - p90Roof;

      const topCut = maxY - sizeY * 0.12;
      const lBins = new Map<string, { maxY: number; sx: number; sz: number; cnt: number }>();
      const rBins = new Map<string, { maxY: number; sx: number; sz: number; cnt: number }>();
      let topCount = 0;
      for (let i = 0; i < vertCoords.length; i += 3) {
        const x = vertCoords[i];
        const y = vertCoords[i + 1];
        const z = vertCoords[i + 2];
        if (y < topCut) continue;
        topCount++;
        const key = `${Math.round(x / 0.14)},${Math.round(z / 0.14)}`;
        const m = x < cx ? lBins : rBins;
        let cur = m.get(key);
        if (!cur) {
          cur = { maxY: -Infinity, sx: 0, sz: 0, cnt: 0 };
          m.set(key, cur);
        }
        cur.cnt++;
        cur.sx += x;
        cur.sz += z;
        if (y > cur.maxY) cur.maxY = y;
      }

      const measurePeak = (map: Map<string, { maxY: number; sx: number; sz: number; cnt: number }>) => {
        let best: { maxY: number; sx: number; sz: number; cnt: number } | null = null;
        for (const b of map.values()) {
          if (!best || b.maxY > best.maxY || (Math.abs(b.maxY - best.maxY) < 0.04 && b.cnt > best.cnt)) {
            best = b;
          }
        }
        if (!best) return null;
        const px = best.sx / best.cnt;
        const pz = best.sz / best.cnt;
        let pMinX = Infinity, pMaxX = -Infinity, pMinZ = Infinity, pMaxZ = -Infinity, pMaxY = -Infinity;
        let sx = 0, sz = 0, c = 0;
        for (let i = 0; i < vertCoords.length; i += 3) {
          const x = vertCoords[i];
          const y = vertCoords[i + 1];
          const z = vertCoords[i + 2];
          if (y >= maxY - 0.16 && Math.hypot(x - px, z - pz) < 0.25) {
            c++;
            sx += x;
            sz += z;
            if (x < pMinX) pMinX = x;
            if (x > pMaxX) pMaxX = x;
            if (z < pMinZ) pMinZ = z;
            if (z > pMaxZ) pMaxZ = z;
            if (y > pMaxY) pMaxY = y;
          }
        }
        if (c < 8) return null;
        const w = pMaxX - pMinX;
        const d = pMaxZ - pMinZ;
        return {
          x: sx / c,
          y: pMaxY,
          z: sz / c,
          w,
          d,
          aspect: Math.max(w, d) / Math.max(0.01, Math.min(w, d)),
        };
      };

      const pL = measurePeak(lBins);
      const pR = measurePeak(rBins);
      if (
        pL &&
        pR &&
        rise >= sizeY * 0.18 &&
        topCount / Math.max(1, totalVerts) < 0.018 &&
        Math.abs((pL.x - cx) + (pR.x - cx)) < sizeX * 0.12 &&
        Math.abs(pL.x - cx) > sizeX * 0.15 &&
        Math.min(pL.w, pL.d) >= 0.14 &&
        pL.aspect < 2.1 &&
        Math.min(pR.w, pR.d) >= 0.14 &&
        pR.aspect < 2.1
      ) {
        verticalStacks = true;
        detectedRadiusScale = THREE.MathUtils.clamp(((pL.w + pL.d) * 0.25) / 0.145, 0.85, 1.5);
        targetAnchors = [
          new THREE.Vector3(pL.x, pL.y, pL.z),
          new THREE.Vector3(pR.x, pR.y, pR.z),
        ];
      } else {
        // Priority 3: Mirrored rear-face depth analysis for twin jet nozzles, protruding pipe clusters, or clean dual bumper centering
        const cols = 16;
        const rows = 16;
        const xSpan = sizeX * 0.36;
        const yMinBand = minY + sizeY * 0.16;
        const yMaxBand = minY + sizeY * 0.72;
        const zCut = rearBumperZ + sizeZ * 0.20;
        const zGrid: Float32Array[] = Array.from({ length: rows }, () => new Float32Array(cols).fill(Infinity));

        for (let i = 0; i < vertCoords.length; i += 3) {
          const ax = Math.abs(vertCoords[i] - cx);
          const y = vertCoords[i + 1];
          const z = vertCoords[i + 2];
          if (z > zCut || ax >= xSpan || y < yMinBand || y >= yMaxBand) continue;
          const col = Math.min(cols - 1, Math.floor((ax / xSpan) * cols));
          const row = Math.min(rows - 1, Math.floor(((y - yMinBand) / (yMaxBand - yMinBand)) * rows));
          if (z < zGrid[row][col]) zGrid[row][col] = z;
        }

        let rearMinZ = Infinity;
        for (let r = 0; r < rows; r++) {
          for (let c = 0; c < cols; c++) {
            if (zGrid[r][c] < rearMinZ) rearMinZ = zGrid[r][c];
          }
        }
        const cellW = xSpan / cols;
        const cellH = (yMaxBand - yMinBand) / rows;

        // Detect TRUE enclosed recessed twin circular thruster nozzles (all 4 rim sides closer than inner throat)
        let bestNozzle: { score: number; x: number; y: number; z: number; boreH: number } | null = null;
        if (Number.isFinite(rearMinZ)) {
          for (let r = 3; r < rows - 3; r++) {
            for (let c = 2; c < cols - 3; c++) {
              const zC = zGrid[r][c];
              if (!Number.isFinite(zC)) continue;
              const dC = zC - rearMinZ;
              if (dC < 0.08 || dC > 0.30) continue;
              const yC = yMinBand + (r + 0.5) * cellH;
              const xC = (c + 0.5) * cellW;
              if (yC < minY + sizeY * 0.28 || yC > minY + sizeY * 0.54) continue;
              if (xC < sizeX * 0.08 || xC > sizeX * 0.22) continue;

              let topZ = Infinity, botZ = Infinity, leftZ = Infinity, rightZ = Infinity;
              let topR = r, botR = r;
              for (let dr = 1; dr <= 5; dr++) {
                if (r + dr < rows && zGrid[r + dr][c] < topZ) { topZ = zGrid[r + dr][c]; topR = r + dr; }
                if (r - dr >= 0 && zGrid[r - dr][c] < botZ) { botZ = zGrid[r - dr][c]; botR = r - dr; }
              }
              for (let dc = 1; dc <= 4; dc++) {
                if (c - dc >= 0 && zGrid[r][c - dc] < leftZ) leftZ = zGrid[r][c - dc];
                if (c + dc < cols && zGrid[r][c + dc] < rightZ) rightZ = zGrid[r][c + dc];
              }
              const topGap = zC - topZ;
              const botGap = zC - botZ;
              const leftGap = zC - leftZ;
              const rightGap = zC - rightZ;
              const spanH = (topR - botR) * cellH;
              if (
                topZ - rearMinZ < 0.10 &&
                botZ - rearMinZ < 0.22 &&
                topGap > 0.06 &&
                botGap > 0.03 &&
                (leftGap > 0.02 || rightGap > 0.02) &&
                spanH >= sizeY * 0.22 &&
                spanH <= sizeY * 0.48
              ) {
                const score = (topGap + botGap + leftGap + rightGap) * 10 - Math.abs(xC - sizeX * 0.13) * 2;
                if (!bestNozzle || score > bestNozzle.score) {
                  // Refine full hollow circular bore center inside the detected nozzle shroud
                  let bSx = 0, bSy = 0, bSz = 0, bCnt = 0;
                  for (let i = 0; i < vertCoords.length; i += 3) {
                    const vx = vertCoords[i] - cx;
                    const vy = vertCoords[i + 1];
                    const vz = vertCoords[i + 2];
                    if (
                      vx > Math.max(0.05, xC - 0.36) &&
                      vx < xC + 0.36 &&
                      vy > yMinBand + botR * cellH &&
                      vy < yMinBand + topR * cellH &&
                      vz > rearMinZ + 0.15 &&
                      vz < rearMinZ + 0.30
                    ) {
                      bSx += vx;
                      bSy += vy;
                      bSz += vz;
                      bCnt++;
                    }
                  }
                  if (bCnt >= 12) {
                    bestNozzle = {
                      score,
                      x: bSx / bCnt,
                      y: bSy / bCnt,
                      z: bSz / bCnt,
                      boreH: spanH,
                    };
                  } else {
                    const midY = yMinBand + ((topR + botR + 1) * 0.5) * cellH;
                    bestNozzle = { score, x: xC, y: midY, z: zC, boreH: spanH };
                  }
                }
              }
            }
          }
        }

        if (bestNozzle) {
          // Size jet flame generously to fill the recessed circular thruster bore
          detectedRadiusScale = THREE.MathUtils.clamp((bestNozzle.boreH * 0.46) / 0.145, 1.7, 2.25);
          targetAnchors = [
            new THREE.Vector3(cx - bestNozzle.x, bestNozzle.y, bestNozzle.z + 0.03),
            new THREE.Vector3(cx + bestNozzle.x, bestNozzle.y, bestNozzle.z + 0.03),
          ];
        } else {
          // Priority 4: Protruding rear exhaust pipe cluster OR clean dual bumper centering
          let sx = 0, sy = 0, sz = 0, wSum = 0;
          if (Number.isFinite(rearMinZ)) {
            for (let r = 0; r < rows; r++) {
              for (let c = 0; c < cols; c++) {
                const zv = zGrid[r][c];
                if (zv > rearMinZ + 0.12) continue;
                const xC = (c + 0.5) * cellW;
                const yC = yMinBand + (r + 0.5) * cellH;
                if (yC < minY + sizeY * 0.22 || yC > minY + sizeY * 0.54) continue;
                const wt = 1 / (0.04 + (zv - rearMinZ));
                sx += xC * wt;
                sy += yC * wt;
                sz += zv * wt;
                wSum += wt;
              }
            }
          }
          const ex = wSum > 0
            ? THREE.MathUtils.clamp(sx / wSum, sizeX * 0.12, sizeX * 0.24)
            : sizeX * 0.20;
          const ey = wSum > 0 ? sy / wSum : minY + sizeY * 0.36;
          const ez = wSum > 0 ? sz / wSum + 0.04 : rearBumperZ + 0.05;
          detectedRadiusScale = 1.0;
          targetAnchors = [
            new THREE.Vector3(cx - ex, ey, ez),
            new THREE.Vector3(cx + ex, ey, ez),
          ];
        }
      }
    }

    rig.root.userData.isVerticalExhaust = verticalStacks;

    const flameCount = rig.nitroFlames.length;
    if (flameCount > 0 && targetAnchors.length > 0) {
      for (let i = 0; i < flameCount; i++) {
        const flame = rig.nitroFlames[i];
        const anchor = targetAnchors[i % targetAnchors.length];
        if (!anchor) continue;
        flame.position.copy(anchor);
        flame.rotation.set(verticalStacks ? Math.PI / 2 : 0, 0, 0);
        flame.userData.baseRadiusScale = detectedRadiusScale;
        if (rig.exhaustOffsets[i]) {
          rig.exhaustOffsets[i].copy(anchor);
        }
      }
      if (rig.exhaustOffsets.length > flameCount) {
        rig.exhaustOffsets.length = flameCount;
      }
    }

    // ─── Dynamic Rear Taillight Body-Width Fitting (zero floating side dots on tapered hulls!) ───
    let bodyRearHalfW = sizeX * 0.34;
    let bodyRearZ = rearBumperZ + 0.05;
    let bodyRearY = minY + sizeY * 0.44;
    if (totalVerts > 0) {
      const bandLo = minY + sizeY * 0.40;
      const bandHi = minY + sizeY * 0.62;
      const rearSliceZ = rearBumperZ + sizeZ * 0.10;
      let maxAbsX = 0;
      let sumZ = 0, sumY = 0, cnt = 0;
      for (let i = 0; i < vertCoords.length; i += 3) {
        const ax = Math.abs(vertCoords[i] - cx);
        const y = vertCoords[i + 1];
        const z = vertCoords[i + 2];
        if (y >= bandLo && y <= bandHi && z <= rearSliceZ) {
          if (ax > maxAbsX) maxAbsX = ax;
          sumZ += z;
          sumY += y;
          cnt++;
        }
      }
      if (cnt >= 16 && maxAbsX > sizeX * 0.14) {
        // Tuck slightly inside outer fender edge so sprites sit flush against real painted bodywork
        bodyRearHalfW = Math.min(sizeX * 0.34, maxAbsX * 0.78);
        bodyRearZ = Math.max(rearBumperZ + 0.04, Math.min(rearBumperZ + 0.18, sumZ / cnt));
        bodyRearY = THREE.MathUtils.clamp(sumY / cnt, minY + sizeY * 0.34, minY + sizeY * 0.58);
      }
    }

    const snappedRearX = verticalStacks ? sizeX * 0.32 : bodyRearHalfW;
    const snappedSpriteY = verticalStacks ? minY + sizeY * 0.34 : bodyRearY;
    const snappedSpriteZ = verticalStacks ? rearBumperZ + 0.05 : bodyRearZ;
    const snappedLightY = Math.max(0.45, minY + sizeY * 0.42);

    const snappedFrontX = sizeX * 0.34;
    const snappedFrontY = Math.max(0.42, minY + sizeY * 0.32);

    const frontAnchors = options?.frontLightAnchors;
    const rearAnchors = options?.rearLightAnchors;
    const pickAnchor = (
      list: Array<{ x: number; y: number; z: number; color?: number; scaleX?: number; scaleY?: number }> | undefined,
      side: number,
    ) => {
      if (!list || list.length === 0) return undefined;
      if (side < 0) return list.find((a) => a.x < 0) ?? list[0];
      return list.find((a) => a.x > 0) ?? list[list.length - 1];
    };

    for (const child of rig.bodyGroup.children) {
      if (keepInBody.has(child)) {
        if (child.userData?.isRearTailLight) {
          const side = Number(child.userData.rearSide) || 1;
          const rAnchor = pickAnchor(rearAnchors, side);
          if (rAnchor) {
            child.position.set(rAnchor.x, rAnchor.y, rAnchor.z - 0.14);
            if (rAnchor.color !== undefined && child instanceof THREE.PointLight) {
              child.color.setHex(rAnchor.color);
            }
          } else {
            child.position.set(cx + side * snappedRearX, snappedLightY, rearBumperZ - 0.14);
          }
        } else if (child.userData?.isHeadlightSpot && frontAnchors && frontAnchors.length > 0) {
          const isRight = Boolean(child.userData.isRightBeam);
          const fAnchor = pickAnchor(frontAnchors, isRight ? -1 : 1);
          if (fAnchor) {
            child.position.set(fAnchor.x, fAnchor.y + 0.04, fAnchor.z + 0.08);
          }
        } else if (child.userData?.isNearSpill && frontAnchors && frontAnchors.length > 0) {
          const avgZ = frontAnchors.reduce((s, a) => s + a.z, 0) / frontAnchors.length;
          const avgY = frontAnchors.reduce((s, a) => s + a.y, 0) / frontAnchors.length;
          child.position.set(0, Math.max(0.38, avgY - 0.14), avgZ + 1.65);
        }
        continue;
      }
      if (child.userData?.preserveOnGlb) {
        child.children.forEach((sub) => {
          if (sub.userData?.isRearGlowSprite) {
            const side = Number(sub.userData?.rearSide) || 1;
            const rAnchor = pickAnchor(rearAnchors, side);
            if (rAnchor) {
              sub.position.set(rAnchor.x, rAnchor.y, rAnchor.z);
              if (rAnchor.color !== undefined && sub instanceof THREE.Sprite) {
                (sub.material as THREE.SpriteMaterial).color.setHex(rAnchor.color);
              }
              if (rAnchor.scaleX !== undefined) sub.userData.baseSx = rAnchor.scaleX;
              if (rAnchor.scaleY !== undefined) sub.userData.baseSy = rAnchor.scaleY;
              if (rAnchor.scaleX !== undefined || rAnchor.scaleY !== undefined) {
                sub.scale.set(
                  rAnchor.scaleX ?? sub.scale.x,
                  rAnchor.scaleY ?? sub.scale.y,
                  1,
                );
              }
            } else {
              sub.position.set(cx + side * snappedRearX, snappedSpriteY, snappedSpriteZ);
            }
          } else if (sub.userData?.isFrontGlowSprite) {
            const side = Number(sub.userData?.frontSide) || 1;
            const fAnchor = pickAnchor(frontAnchors, side);
            if (fAnchor) {
              sub.position.set(fAnchor.x, fAnchor.y, fAnchor.z + 0.04);
              if (
                fAnchor.color !== undefined &&
                sub instanceof THREE.Sprite &&
                !sub.userData?.customHeadlightSet
              ) {
                (sub.material as THREE.SpriteMaterial).color.setHex(fAnchor.color);
              }
              if (fAnchor.scaleX !== undefined || fAnchor.scaleY !== undefined) {
                sub.scale.set(
                  fAnchor.scaleX ?? sub.scale.x,
                  fAnchor.scaleY ?? sub.scale.y,
                  1,
                );
              }
            } else {
              sub.position.set(cx + side * snappedFrontX, snappedFrontY, frontBumperZ + 0.08);
            }
          }
        });
        continue;
      }
      // Preserve headlightBeams group (contains additive light cones & pools)
      if (
        child instanceof THREE.Group &&
        child.children.some(
          (c) =>
            c instanceof THREE.Mesh &&
            (c.material as THREE.MeshBasicMaterial)?.blending === THREE.AdditiveBlending,
        )
      ) {
        continue;
      }
      child.visible = false;
    }

    // Hide all procedural wheel/hub/track pivots attached directly to root
    for (const fw of rig.frontWheels) {
      fw.visible = false;
    }
    for (const child of rig.root.children) {
      if (child === rig.bodyGroup || child === rig.hpBarGroup || child === rig.shieldBubble) {
        continue;
      }
      if (child instanceof THREE.Group) {
        child.visible = false;
      }
    }

    rig.bodyGroup.add(modelRoot);
    rig.root.userData.glbReady = true;

    // Mount speed-reactive spinning wheel motion-blur overlays onto static GLB wheels
    const wheelBlurFn = attachGlbWheelSpinOverlays(modelRoot, glbUrl, rig.allWheelSpinners);
    if (wheelBlurFn) {
      rig.setWheelSpinBlur = wheelBlurFn;
    }

    if (options?.enableHoverTurbines) {
      const hoverFx = attachOmegaHoverTurbineFx(modelRoot);
      const prevAnimate = rig.onAnimate;
      rig.onAnimate = (dt, elapsed, steerAngle) => {
        prevAnimate?.(dt, elapsed, steerAngle);
        hoverFx.update(dt, elapsed);
      };
      rig.setHoverThrust = hoverFx.setThrust;
    }

    // Route damage flashes onto the GLB materials while preserving base emissive glow
    const origSetDamageFlash = rig.setDamageFlash;
    rig.setDamageFlash = (strength: number, isRed = true) => {
      origSetDamageFlash(strength, isRed);
      for (const entry of glbStandardMats) {
        if (strength <= 0.01) {
          entry.mat.emissive.copy(entry.baseEmissive);
          entry.mat.emissiveIntensity = entry.baseIntensity;
        } else {
          entry.mat.emissive.setHex(isRed ? 0xff3b30 : 0xfef08a);
          entry.mat.emissiveIntensity = entry.baseIntensity + strength * 1.4;
        }
      }
    };
  });
}

function buildSpecialVehicleHull(
  carId: CarId,
  bodyGroup: THREE.Group,
  textures: ProceduralTextures,
  enableHeadlights: boolean,
  initialPaint?: PaintOption,
  initialFinish: HullFinish = 'metallic',
): {
  exhaustOffsets: THREE.Vector3[];
  cockpitHiddenMeshes: THREE.Object3D[];
  wheelSpinners: THREE.Object3D[];
  onAnimate: (dt: number, elapsed: number, steerAngle: number) => void;
  setPaint?: (paint: PaintOption) => void;
  setFinish?: (finish: HullFinish) => void;
} {
  const wrapper = new THREE.Group();
  bodyGroup.add(wrapper);
  const cockpitHiddenMeshes: THREE.Object3D[] = [wrapper];
  const exhaustOffsets: THREE.Vector3[] = [];
  const wheelSpinners: THREE.Object3D[] = [];
  let onAnimate: (dt: number, elapsed: number, steerAngle: number) => void = () => {};
  let setPaint: ((paint: PaintOption) => void) | undefined;
  let setFinish: ((finish: HullFinish) => void) | undefined;

  if (
    carId === 'spec_chopper' ||
    carId === 'spec_police_chopper' ||
    carId === 'spec_lunar_dropship' ||
    carId === 'spec_mars_tiltjet'
  ) {
    const ch =
      carId === 'spec_police_chopper'
        ? buildAttackChopper(false, true)
        : carId === 'spec_lunar_dropship'
        ? buildPlanetAirUnit('luna', true, false, initialPaint, initialFinish)
        : carId === 'spec_mars_tiltjet'
        ? buildPlanetAirUnit('mars', true, false, initialPaint, initialFinish)
        : buildAttackChopper(true, false, false, initialPaint, initialFinish);

    if (ch.searchCone) {
      ch.searchCone.visible = true;
      ch.searchCone.scale.set(0.55, 0.55, 5.2);
    }
    // Keep the garage showcase clean — hide the rigid targeting beam cone sticking out of the nose
    ch.laserBeam.visible = false;
    ch.muzzleFlash.visible = false;
    if (!enableHeadlights && ch.policeLight) {
      ch.policeLight.visible = false;
    }
    if (!ch.isPolice && carId !== 'spec_police_chopper') {
      setPaint = ch.setPaint;
      setFinish = ch.setFinish;
    }

    // Exact 1:1 original in-game model scale (no downscaling)
    wrapper.scale.setScalar(1.0);
    wrapper.position.set(0, 0.85, 0.3);
    wrapper.add(ch.root);

    if (carId === 'spec_lunar_dropship' || carId === 'spec_mars_tiltjet') {
      exhaustOffsets.push(new THREE.Vector3(-1.35, 1.13, -3.15), new THREE.Vector3(1.35, 1.13, -3.15));
    }

    const spinMain = carId === 'spec_chopper' || carId === 'spec_police_chopper';
    onAnimate = (dt, elapsed) => {
      if (spinMain) {
        ch.mainRotor.rotation.y += dt * 24;
        ch.tailRotor.rotation.x += dt * 32;
      }
      if (ch.isPolice) {
        const { redVal, blueVal } = updatePoliceStrobe(ch.strobeRig, elapsed, 1.0);
        if (ch.redBeaconMat) {
          ch.redBeaconMat.color.setRGB(0.2 + redVal * 0.8, 0.02 + redVal * 0.08, 0.05 + redVal * 0.14);
        }
        if (ch.blueBeaconMat) {
          ch.blueBeaconMat.color.setRGB(0.04 + blueVal * 0.18, 0.1 + blueVal * 0.45, 0.24 + blueVal * 0.76);
        }
      }
    };
  } else if (carId === 'spec_mlrs') {
    const mlrs = buildMlrsArtilleryRig('terra');
    mlrs.muzzleGlow.visible = false;
    wrapper.scale.setScalar(1.0);
    wrapper.position.set(0, 0, 0);
    wrapper.add(mlrs.root);
    onAnimate = (_dt, elapsed) => {
      if (mlrs.root.userData.glbReady) {
        mlrs.turretYaw.rotation.y = 0;
        mlrs.podPitch.rotation.x = 0;
        return;
      }
      mlrs.turretYaw.rotation.y = Math.sin(elapsed * 0.65) * 0.38;
      mlrs.podPitch.rotation.x = -0.34 + Math.sin(elapsed * 1.1) * 0.12;
    };
  } else if (carId === 'spec_drone') {
    const drone = buildStrikeDroneRig('terra');
    drone.laserBeam.visible = true;
    drone.laserBeam.scale.set(0.75, 0.75, 3.8);
    wrapper.scale.setScalar(1.0);
    wrapper.position.set(0, 0.8, 0);
    wrapper.add(drone.root);
    onAnimate = (dt, elapsed) => {
      for (let i = 0; i < drone.rotors.length; i++) {
        drone.rotors[i].rotation.y += dt * 28 * (i % 2 === 0 ? 1 : -1);
      }
      drone.statusLedMat.color.setHex(Math.sin(elapsed * 10) > 0 ? 0xff2233 : 0x660011);
    };
  } else if (carId === 'spec_police_car') {
    const cop = buildPursuitInterceptorRig(enableHeadlights);
    cop.hpBarGroup.visible = false;
    wrapper.add(cop.root);
    wheelSpinners.push(...cop.wheels);
    exhaustOffsets.push(new THREE.Vector3(-0.76, 0.54, -2.81), new THREE.Vector3(0.76, 0.54, -2.81));
    onAnimate = (_dt, elapsed) => {
      const { redVal, blueVal } = updatePoliceStrobe(cop.strobeRig, elapsed, 1.0);
      cop.redMat.color.setRGB(0.2 + redVal * 0.8, 0.02 + redVal * 0.08, 0.05 + redVal * 0.14);
      cop.blueMat.color.setRGB(0.04 + blueVal * 0.18, 0.1 + blueVal * 0.45, 0.24 + blueVal * 0.76);
    };
  } else if (
    carId === 'spec_semi_truck' ||
    carId === 'spec_lunar_rover' ||
    carId === 'spec_mars_hauler'
  ) {
    const biome: PlanetBiomeTheme =
      carId === 'spec_lunar_rover' ? 'luna' : carId === 'spec_mars_hauler' ? 'mars' : 'terra';
    const cargo = buildPlanetCargoUnit(biome, textures);
    // Exact 1:1 original in-game scale
    wrapper.scale.setScalar(1.0);
    wrapper.add(cargo.root);
    wheelSpinners.push(...cargo.wheels);
    onAnimate = (_dt, elapsed) => {
      const blink = Math.floor(elapsed * 4.5) % 2 === 0;
      cargo.beaconMat.color.setHex(blink ? 0xf59e0b : 0x451a03);
      for (let i = 0; i < cargo.hazardMats.length; i++) {
        cargo.hazardMats[i].color.setHex(blink ? 0xffa800 : 0x451a03);
      }
    };
  } else {
    const biome: PlanetBiomeTheme =
      carId === 'spec_lunar_harvester' ? 'luna' : carId === 'spec_mars_cutter' ? 'mars' : 'terra';
    const exc = buildPlanetRoadworkRig(biome, textures);
    // Exact 1:1 original in-game scale
    wrapper.scale.setScalar(1.0);
    wrapper.add(exc.root);
    onAnimate = (dt, elapsed) => {
      exc.turretGroup.rotation.y = Math.sin(elapsed * 0.6) * 0.32;
      exc.boomGroup.rotation.x = -0.04 + Math.sin(elapsed * 1.15) * 0.08;
      exc.stickGroup.rotation.x = Math.sin(elapsed * 1.15) * 0.1;
      if (exc.drillBit) {
        if (carId === 'spec_lunar_harvester') exc.drillBit.rotation.y += dt * 14;
        else exc.drillBit.rotation.x += dt * 14;
      }
      const blink = Math.floor(elapsed * 4) % 2 === 0;
      exc.beaconMat.color.setHex(
        carId === 'spec_lunar_harvester' ? (blink ? 0x38bdf8 : 0x0c4a6e) : blink ? 0xffa800 : 0x451a03,
      );
    };
  }

  return { exhaustOffsets, cockpitHiddenMeshes, wheelSpinners, onAnimate, setPaint, setFinish };
}

export function buildProjectileMesh(kind: FrontWeaponId): THREE.Group {
  const g = new THREE.Group();
  if (kind === 'plasma') {
    const bolt = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.14, 0.9, 4, 8),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8 }),
    );
    bolt.rotation.x = Math.PI / 2;
    g.add(bolt);
    return g;
  }

  if (kind === 'laser') {
    const outerMat = new THREE.MeshBasicMaterial({
      color: 0x22d3ee,
      transparent: true,
      opacity: 0.72,
    });
    const coreMat = new THREE.MeshBasicMaterial({ color: 0xf8fafc });
    const outer = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 2.8, 8), outerMat);
    outer.rotation.x = Math.PI / 2;
    const core = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.65, 8), coreMat);
    core.rotation.x = Math.PI / 2;
    g.add(outer, core);
    return g;
  }

  if (kind === 'scatter') {
    const rocket = new THREE.Mesh(
      new THREE.CylinderGeometry(0.13, 0.16, 0.95, 8),
      new THREE.MeshStandardMaterial({ color: 0xf97316, emissive: 0xea580c, emissiveIntensity: 1.4 }),
    );
    rocket.rotation.x = Math.PI / 2;
    const tip = new THREE.Mesh(
      new THREE.ConeGeometry(0.17, 0.34, 8),
      new THREE.MeshBasicMaterial({ color: 0xfef08a }),
    );
    tip.rotation.x = Math.PI / 2;
    tip.position.z = 0.62;
    g.add(rocket, tip);
    return g;
  }

  // Heavy KO-800 Missile
  const body = new THREE.Mesh(
    new THREE.CylinderGeometry(0.16, 0.18, 1.35, 8),
    new THREE.MeshStandardMaterial({ color: 0xf8fafc, metalness: 0.7, roughness: 0.25 }),
  );
  body.rotation.x = Math.PI / 2;
  const cone = new THREE.Mesh(
    new THREE.ConeGeometry(0.19, 0.42, 8),
    new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xdc2626, emissiveIntensity: 1.6 }),
  );
  cone.rotation.x = Math.PI / 2;
  cone.position.z = 0.85;
  const glow = new THREE.Mesh(
    new THREE.SphereGeometry(0.24, 8, 8),
    new THREE.MeshBasicMaterial({ color: 0xfacc15 }),
  );
  glow.position.z = -0.68;
  g.add(body, cone, glow);
  return g;
}

export function buildLaserBeamMesh(colorHex = 0x22d3ee): {
  group: THREE.Group;
  coreMat: THREE.MeshBasicMaterial;
  outerMat: THREE.MeshBasicMaterial;
} {
  const group = new THREE.Group();

  const outerGeo = new THREE.CylinderGeometry(0.26, 0.26, 1, 10, 1, true);
  outerGeo.rotateX(Math.PI / 2);
  outerGeo.translate(0, 0, 0.5);
  const outerMat = new THREE.MeshBasicMaterial({
    color: colorHex,
    transparent: true,
    opacity: 0.68,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const outer = new THREE.Mesh(outerGeo, outerMat);

  const coreGeo = new THREE.CylinderGeometry(0.085, 0.085, 1, 8, 1, false);
  coreGeo.rotateX(Math.PI / 2);
  coreGeo.translate(0, 0, 0.5);
  const coreMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.96,
    depthWrite: false,
  });
  const core = new THREE.Mesh(coreGeo, coreMat);

  group.add(outer, core);
  return { group, coreMat, outerMat };
}

export function buildTrapMesh(kind: RearWeaponId): THREE.Group {
  const g = new THREE.Group();

  if (kind === 'oil') {
    const slick = new THREE.Mesh(
      new THREE.CircleGeometry(2.35, 16),
      new THREE.MeshStandardMaterial({
        color: 0x0b1220,
        roughness: 0.06,
        metalness: 0.7,
        polygonOffset: true,
        polygonOffsetFactor: -1,
      }),
    );
    slick.rotation.x = -Math.PI / 2;
    slick.position.y = 0.08;
    const rim = new THREE.Mesh(
      new THREE.RingGeometry(1.9, 2.25, 16),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.65, side: THREE.DoubleSide }),
    );
    rim.rotation.x = -Math.PI / 2;
    rim.position.y = 0.09;
    g.add(slick, rim);
    return g;
  }

  if (kind === 'repulsor') {
    const pad = new THREE.Mesh(
      new THREE.CylinderGeometry(1.25, 1.45, 0.18, 12),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.35, metalness: 0.8 }),
    );
    pad.position.y = 0.09;
    const coil = new THREE.Mesh(
      new THREE.TorusGeometry(0.95, 0.14, 8, 16),
      new THREE.MeshBasicMaterial({ color: 0xf43f5e }),
    );
    coil.rotation.x = Math.PI / 2;
    coil.position.y = 0.22;
    g.add(pad, coil);
    return g;
  }

  if (kind === 'cluster') {
    const core = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.55, 1),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.85, roughness: 0.25, emissive: 0xff1a00, emissiveIntensity: 0.6 }),
    );
    core.position.y = 0.52;
    g.add(core);
    return g;
  }

  // Spiked Landmine (strictly bottom-center at y=0)
  const base = new THREE.Mesh(
    new THREE.CylinderGeometry(0.7, 0.85, 0.24, 10),
    new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.45, metalness: 0.78 }),
  );
  base.position.y = 0.12;
  const beacon = new THREE.Mesh(
    new THREE.SphereGeometry(0.28, 10, 8),
    new THREE.MeshBasicMaterial({ color: 0xef4444 }),
  );
  beacon.position.y = 0.28;
  g.add(base, beacon);
  return g;
}

export function buildPickupMesh(kind: 'ammo' | 'repair' | 'cash' | 'nitro'): THREE.Group {
  const g = new THREE.Group();
  const color =
    kind === 'ammo'
      ? 0xf97316
      : kind === 'repair'
      ? 0x22c55e
      : kind === 'nitro'
      ? 0x38bdf8
      : 0xfacc15;
  const coreGeo =
    kind === 'nitro'
      ? new THREE.CylinderGeometry(0.42, 0.42, 1.35, 8)
      : new THREE.OctahedronGeometry(0.82, 0);
  const box = new THREE.Mesh(
    coreGeo,
    new THREE.MeshStandardMaterial({
      color,
      emissive: color,
      emissiveIntensity: 1.55,
      roughness: 0.18,
      metalness: 0.55,
    }),
  );
  box.position.y = 1.25;
  if (kind === 'nitro') box.rotation.z = 0.32;

  const holoRing = new THREE.Mesh(
    new THREE.TorusGeometry(1.12, 0.06, 6, 20),
    new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.72 }),
  );
  holoRing.rotation.x = Math.PI / 2;
  holoRing.position.y = 1.25;
  g.add(box, holoRing);
  return g;
}

export function buildExplosiveBarrelCluster(): THREE.Group {
  return buildExplosiveBarrelClusterAAA();
}

export function buildThermalHazardMesh(accentHex: number): {
  group: THREE.Group;
  core: THREE.Mesh;
  beam: THREE.Mesh;
  ringMat: THREE.MeshBasicMaterial;
  beamMat: THREE.MeshBasicMaterial;
} {
  const group = new THREE.Group();
  const baseMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.45,
    metalness: 0.78,
  });
  const base = new THREE.Mesh(new THREE.CylinderGeometry(2.5, 2.8, 0.22, 16), baseMat);
  base.position.y = 0.11;

  const ringMat = new THREE.MeshBasicMaterial({
    color: 0xf59e0b,
    transparent: true,
    opacity: 0.85,
    side: THREE.DoubleSide,
  });
  const ring = new THREE.Mesh(new THREE.RingGeometry(1.85, 2.45, 20), ringMat);
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.24;

  const core = new THREE.Mesh(
    new THREE.CylinderGeometry(1.45, 1.65, 0.26, 14),
    new THREE.MeshBasicMaterial({ color: accentHex }),
  );
  core.position.y = 0.16;

  const beamMat = new THREE.MeshBasicMaterial({
    color: 0xff4500,
    transparent: true,
    opacity: 0.78,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.9, 9.5, 14, 1, true), beamMat);
  beam.position.y = 4.85;
  beam.visible = false;

  group.add(base, ring, core, beam);
  return { group, core, beam, ringMat, beamMat };
}

export function buildOverheadTrussArch(
  width: number,
  accentHex: number,
  planetId: PlanetId = 'chem_vi',
  textures?: ProceduralTextures,
  isStartFinish = false,
): THREE.Group {
  const aniso = textures?.metalPanel?.anisotropy || 8;
  return buildOverheadGantryAAA(width, accentHex, planetId, isStartFinish, aniso);
}

export function buildFloodlightTower(
  accentHex: number,
  textures?: ProceduralTextures,
  lit = true,
  variant: 'standard' | 'cp' = 'standard',
): THREE.Group {
  const g = new THREE.Group();
  const fallbackGroup = new THREE.Group();
  const isCp = variant === 'cp';
  const poleMat = new THREE.MeshStandardMaterial({
    color: 0x263143,
    map: textures?.metalPanel ?? null,
    roughness: 0.52,
    metalness: 0.78,
  });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.6, metalness: 0.7 });
  const trimMat = new THREE.MeshStandardMaterial({
    color: accentHex,
    map: textures?.hazardStripe ?? null,
    roughness: 0.45,
  });
  const bulbMat = new THREE.MeshBasicMaterial({ color: lit ? 0xfef9c3 : 0x64748b });

  // Stepped octagonal footing + junction cabinet
  const footing = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.38, 0.9, 8), darkMat);
  footing.position.y = 0.45;
  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.95, 0.85, 8), trimMat);
  collar.position.y = 1.28;
  const cabinet = new THREE.Mesh(new THREE.BoxGeometry(0.85, 1.15, 0.65), poleMat);
  cabinet.position.set(0.72, 1.45, 0);
  fallbackGroup.add(footing, collar, cabinet);

  // Tapered lattice mast (4 angled legs + cross collars)
  [
    [-0.32, -0.32],
    [0.32, -0.32],
    [-0.32, 0.32],
    [0.32, 0.32],
  ].forEach(([ox, oz]) => {
    addTubeSegment(fallbackGroup, ox * 1.4, 1.4, oz * 1.4, ox * 0.7, 13.8, oz * 0.7, 0.1, poleMat, 6);
  });
  [3.6, 6.2, 8.8, 11.4, 13.6].forEach((cy) => {
    const t = 1 - (cy - 1.4) / 14.5;
    const w = 0.78 * t + 0.35;
    const ring = new THREE.Mesh(new THREE.BoxGeometry(w, 0.18, w), darkMat);
    ring.position.y = cy;
    fallbackGroup.add(ring);
  });

  // Armored floodlight hood + 4 individual reflector lamps + top warning beacon
  const arm = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.4, 1.6), darkMat);
  arm.position.set(0, 14.0, 0.5);
  const head = new THREE.Mesh(new THREE.BoxGeometry(4.2, 1.35, 0.85), poleMat);
  head.position.set(0, 14.3, 1.0);
  head.rotation.x = 0.25;
  head.castShadow = true;
  fallbackGroup.add(arm, head);

  [-1.35, -0.45, 0.45, 1.35].forEach((lx) => {
    const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.85, 0.18), bulbMat);
    lamp.position.set(lx, 14.22, 1.42);
    lamp.rotation.x = 0.25;
    fallbackGroup.add(lamp);
  });
  g.add(fallbackGroup);

  let coreHalo: THREE.Sprite | null = null;
  let beamPivot: THREE.Group | null = null;
  let curtainA: THREE.Mesh | null = null;
  let curtainB: THREE.Mesh | null = null;
  let pool: THREE.Mesh | null = null;

  if (lit) {
    const mistTex = getLampMistCurtainTexture();
    const haloTex = getSoftGlowHaloTexture();
    const beamColor = new THREE.Color(0xfef3c7).lerp(new THREE.Color(accentHex), 0.18);

    // Compact local lens bloom right on the front glass face (no vertical billboard hanging behind the mast)
    coreHalo = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: haloTex,
        color: 0xfef9c3,
        transparent: true,
        opacity: isCp ? 0.68 : 0.62,
        depthTest: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    );
    coreHalo.position.set(0, isCp ? 15.2 : 14.22, isCp ? 1.55 : 1.56);
    coreHalo.scale.set(isCp ? 7.4 : 5.4, isCp ? 3.8 : 3.0, 1);
    g.add(coreHalo);

    // True forward-angled volumetric floodlight shaft aimed from the glass face toward the road (+Z)
    beamPivot = new THREE.Group();
    beamPivot.position.set(0, isCp ? 15.1 : 14.18, isCp ? 1.45 : 1.5);
    beamPivot.rotation.x = isCp ? -0.42 : -0.44;
    const beamMat = new THREE.MeshBasicMaterial({
      map: mistTex,
      color: beamColor,
      transparent: true,
      opacity: isCp ? 0.2 : 0.18,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
    });
    const beamScaleX = isCp ? 1.65 : 1.38;
    const beamScaleY = isCp ? 1.72 : 1.58;
    const beamHalfH = 4.8 * beamScaleY;
    curtainA = new THREE.Mesh(sharedLampCurtainGeo, beamMat);
    curtainA.scale.set(beamScaleX, beamScaleY, 1);
    curtainA.position.set(0, -beamHalfH, 0);
    curtainB = new THREE.Mesh(sharedLampCurtainGeo, beamMat);
    curtainB.scale.set(beamScaleX, beamScaleY, 1);
    curtainB.position.set(0, -beamHalfH, 0);
    curtainB.rotation.y = Math.PI * 0.5;
    curtainA.userData.sharedGeometry = true;
    curtainB.userData.sharedGeometry = true;
    beamPivot.add(curtainA, curtainB);
    g.add(beamPivot);

    // Soft asphalt spill pool right where the angled beam lands on the road shoulder
    pool = new THREE.Mesh(
      sharedLampPoolGeo,
      new THREE.MeshBasicMaterial({
        map: haloTex,
        color: beamColor,
        transparent: true,
        opacity: isCp ? 0.34 : 0.3,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        polygonOffset: true,
        polygonOffsetFactor: -1,
      }),
    );
    pool.userData.sharedGeometry = true;
    pool.scale.set(isCp ? 1.6 : 1.35, isCp ? 1.3 : 1.15, 1);
    pool.rotation.x = -Math.PI / 2;
    pool.position.set(0, 0.09, isCp ? 8.6 : 7.9);
    g.add(pool);
  }

  const beacon = createOpticalBeaconRig(accentHex, 0.24, {
    cadence: 'aviation',
    phaseOffset: isCp ? 0.72 : 0.35,
  });
  beacon.position.set(0, isCp ? 16.65 : 15.2, isCp ? 0 : 0.9);
  g.add(beacon);

  // Bind real FLOODLIGHT TOWER / FLOODLIGHT TOWER CP GLB
  const gfx = getActiveGraphicsSettings();
  const glbUrl = isCp
    ? gfx.overpassMode === 'pbr_glb'
      ? '/3d/floodlight_tower_cp/base_basic_pbr.glb'
      : '/3d/FLOODLIGHT TOWER CP/base_basic_shaded.glb'
    : gfx.overpassMode === 'pbr_glb'
      ? '/3d/floodlight_tower/base_basic_pbr.glb'
      : '/3d/FLOODLIGHT TOWER/base_basic_shaded.glb';
  const emissiveUrl = isCp
    ? '/3d/FLOODLIGHT TOWER CP/texture_emissive.png'
    : '/3d/FLOODLIGHT TOWER/texture_emissive.png';
  attachGlbToRig(g, g, glbUrl, [emissiveUrl], {
    targetHeight: isCp ? 16.5 : 15.0,
    maxHorizWidth: isCp ? 7.0 : 5.0,
    yaw: 0,
    emissiveIntensity: gfx.overpassMode === 'pbr_glb' ? 1.65 : 0.96,
    disableReceiveShadow: true,
    hideObjects: [fallbackGroup],
    shareMaterials: true,
    onPlaced: ({ modelRoot }) => {
      if (isCp) {
        // Shift CP stadium mast base (raw 0.0097, -0.0039) onto (0, 0, 0) at 16.5m uniform scale
        modelRoot.position.x -= 0.094;
        modelRoot.position.z += 0.03;
        if (coreHalo) coreHalo.position.set(0, 15.2, 1.55);
        if (beamPivot) beamPivot.position.set(0, 15.1, 1.45);
        if (pool) pool.position.set(0, 0.09, 8.6);
        beacon.position.set(0, 16.65, 0);
      } else {
        // Shift standard mast base (raw 0.0212, -0.0678) onto (0, 0, 0); floodlight bank faces +Z toward road
        modelRoot.position.x -= 0.018;
        modelRoot.position.z += 0.549;
        // Snap optical lens glow, angled beam pivot & top beacon to measured GLB lamp head
        if (coreHalo) coreHalo.position.set(0, 13.9, 1.78);
        if (beamPivot) beamPivot.position.set(0, 13.85, 1.65);
        if (pool) pool.position.set(0, 0.09, 8.1);
        beacon.position.set(0, 15.1, 1.25);
      }
      modelRoot.traverse((obj) => {
        if (!(obj as THREE.Mesh).isMesh) return;
        const mesh = obj as THREE.Mesh;
        mesh.castShadow = false;
        mesh.receiveShadow = false;
        if (gfx.maxGlbTextureSize < 2048) {
          const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
          for (const mat of mats) {
            if (mat instanceof THREE.MeshStandardMaterial) {
              downscaleMaterialTextures(mat, gfx.maxGlbTextureSize);
            }
          }
        }
      });
    },
  });

  return g;
}

export function buildSpectatorGrandstand(
  accentHex: number,
  textures?: ProceduralTextures,
  isNight = false,
): THREE.Group {
  const g = new THREE.Group();
  const fallbackGroup = new THREE.Group();
  // Flip procedural fallback so open seating, press box glass & banner face +Z (matching lookAt & GLB forward)
  fallbackGroup.rotation.y = Math.PI;
  fallbackGroup.position.z = 2.7;
  g.add(fallbackGroup);

  const concreteMat = new THREE.MeshStandardMaterial({
    color: 0x475569,
    map: textures?.metalPanel ?? null,
    bumpMap: textures?.metalBump ?? null,
    bumpScale: 0.03,
    roughness: 0.78,
    metalness: 0.25,
  });
  const steelMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.45, metalness: 0.78 });
  const trimMat = new THREE.MeshStandardMaterial({
    color: accentHex,
    map: textures?.hazardStripe ?? null,
    roughness: 0.4,
  });
  const neonMat = new THREE.MeshBasicMaterial({ color: accentHex });
  const bannerMat = textures?.scoreboardBanner
    ? new THREE.MeshBasicMaterial({ map: textures.scoreboardBanner })
    : neonMat;

  // Concrete foundation wall + side end-walls + 4 tiered bleacher decks
  const baseWall = new THREE.Mesh(new THREE.BoxGeometry(20.6, 0.9, 7.6), steelMat);
  baseWall.position.set(0, 0.45, 2.7);
  fallbackGroup.add(baseWall);

  for (let tier = 0; tier < 4; tier++) {
    const step = new THREE.Mesh(new THREE.BoxGeometry(20, 0.95, 1.9), concreteMat);
    step.position.set(0, 0.8 + tier * 0.95, tier * 1.65);
    step.castShadow = true;
    step.receiveShadow = true;
    fallbackGroup.add(step);

    // Glowing edge trim on every alternate tier
    if (tier % 2 === 1) {
      const strip = new THREE.Mesh(new THREE.BoxGeometry(19.8, 0.14, 0.12), neonMat);
      strip.position.set(0, 1.2 + tier * 0.95, tier * 1.65 - 0.96);
      fallbackGroup.add(strip);
    }
  }

  // Side armored retaining end-walls
  [-10.1, 10.1].forEach((sx) => {
    const wall = new THREE.Mesh(new THREE.BoxGeometry(0.45, 4.4, 7.2), steelMat);
    wall.position.set(sx, 2.2, 2.7);
    const cap = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.25, 7.3), trimMat);
    cap.position.set(sx, 4.45, 2.7);
    fallbackGroup.add(wall, cap);
  });

  // Rear lattice pillars + angled press box + ribbed roof canopy
  [-8.5, 0, 8.5].forEach((x) => {
    const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.68, 8.4, 0.72), steelMat);
    pillar.position.set(x, 4.2, 5.9);
    pillar.castShadow = true;
    fallbackGroup.add(pillar);
    addTubeSegment(fallbackGroup, x, 4.4, 5.9, x, 8.2, 2.2, 0.14, steelMat, 6);
  });

  const pressBox = new THREE.Mesh(new THREE.BoxGeometry(9.2, 1.85, 2.4), steelMat);
  pressBox.position.set(0, 6.2, 5.2);
  const pressGlass = new THREE.Mesh(
    new THREE.BoxGeometry(8.2, 0.95, 0.16),
    new THREE.MeshBasicMaterial({ color: 0x38bdf8 }),
  );
  pressGlass.position.set(0, 6.25, 3.96);
  fallbackGroup.add(pressBox, pressGlass);

  const roof = new THREE.Mesh(new THREE.BoxGeometry(21.4, 0.45, 7.8), steelMat);
  roof.position.set(0, 8.4, 3.0);
  roof.rotation.x = 0.12;
  roof.castShadow = true;
  const trim = new THREE.Mesh(new THREE.BoxGeometry(21.5, 0.3, 0.32), neonMat);
  trim.position.set(0, 7.95, -0.85);
  const frontBanner = new THREE.Mesh(new THREE.PlaneGeometry(13.5, 1.35), bannerMat);
  frontBanner.position.set(0, 8.65, -0.95);
  frontBanner.rotation.y = Math.PI;
  fallbackGroup.add(roof, trim, frontBanner);

  // Bind real SPECTATOR GRANDSTAND GLB matching highwayOverpass / building 60 FPS optimizations:
  // - Preset-aware asset: local 5.09MB shaded GLB on low/medium/high (1 texture), GitHub Raw PBR GLB on ultra
  // - Shared geometry & shared material across both grandstands, castShadow/receiveShadow disabled
  // - Day/night emissiveIntensity parity with buildings (0.85 day / 1.55 night)
  // - Downscale external 2048px texture_emissive.png to maxGlbTextureSize (512 low / 1024 med-high / 2048 ultra)
  // Verified GLB vertex profile: rear wall at -Z, open tiered seating & front rail at +Z (yaw: 0 faces road on lookAt).
  const gfx = getActiveGraphicsSettings();
  const glbUrl =
    gfx.overpassMode === 'pbr_glb'
      ? '/3d/spectator_grandstand/base_basic_pbr.glb'
      : '/3d/SPECTATOR GRANDSTAND/base_basic_shaded.glb';
  attachGlbToRig(
    g,
    g,
    glbUrl,
    ['/3d/SPECTATOR GRANDSTAND/texture_emissive.png', '/3d/spectator_grandstand/texture_emissive.png'],
    {
      targetLength: 21.5,
      yaw: 0,
      emissiveIntensity: isNight ? 1.55 : 0.85,
      disableReceiveShadow: true,
      hideObjects: [fallbackGroup],
      shareMaterials: true,
      onPlaced: ({ modelRoot }) => {
        if (gfx.maxGlbTextureSize < 2048) {
          modelRoot.traverse((obj) => {
            if (!(obj as THREE.Mesh).isMesh) return;
            const mesh = obj as THREE.Mesh;
            const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
            for (const mat of mats) {
              if (mat instanceof THREE.MeshStandardMaterial) {
                downscaleMaterialTextures(mat, gfx.maxGlbTextureSize);
              }
            }
          });
        }
      },
    },
  );

  return g;
}

export function buildFuelTankComplex(
  accentHex: number,
  textures: ProceduralTextures,
  isNight = false,
): THREE.Group {
  const g = new THREE.Group();
  const fallbackGroup = new THREE.Group();
  g.add(fallbackGroup);

  const metalMat = new THREE.MeshStandardMaterial({
    color: 0x64748b,
    map: textures.metalPanel,
    bumpMap: textures.metalBump,
    bumpScale: 0.05,
    metalness: 0.72,
    roughness: 0.42,
  });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.75, roughness: 0.55 });
  const pipeMat = new THREE.MeshStandardMaterial({ color: 0x9a3412, metalness: 0.6, roughness: 0.45 });
  const hazMat = new THREE.MeshStandardMaterial({ map: textures.hazardStripe, roughness: 0.48, metalness: 0.25 });
  const glowMat = new THREE.MeshBasicMaterial({ color: accentHex });

  // Stepped concrete-steel containment bund platform
  const slab = new THREE.Mesh(new THREE.BoxGeometry(14.6, 1.1, 9.6), darkMat);
  slab.position.set(0, 0.55, 0);
  slab.receiveShadow = true;
  const bundTrim = new THREE.Mesh(new THREE.BoxGeometry(14.9, 0.35, 9.9), hazMat);
  bundTrim.position.set(0, 1.12, 0);
  fallbackGroup.add(slab, bundTrim);

  // Twin vertical pressurized storage silos with domed caps, rib rings & level gauges
  [-3.8, 3.8].forEach((tx, idx) => {
    const h = idx === 0 ? 12.5 : 10.5;
    const r = idx === 0 ? 3.2 : 2.8;
    const body = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 16), metalMat);
    body.position.set(tx, 1.2 + h * 0.5, 0);
    body.castShadow = true;
    const dome = new THREE.Mesh(new THREE.SphereGeometry(r, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.5), metalMat);
    dome.position.set(tx, 1.2 + h, 0);
    const band = new THREE.Mesh(new THREE.CylinderGeometry(r + 0.08, r + 0.08, 1.4, 16), hazMat);
    band.position.set(tx, 1.2 + h * 0.72, 0);
    const rib = new THREE.Mesh(new THREE.TorusGeometry(r + 0.06, 0.14, 6, 18), darkMat);
    rib.rotation.x = Math.PI / 2;
    rib.position.set(tx, 1.2 + h * 0.38, 0);
    const gauge = new THREE.Mesh(new THREE.BoxGeometry(0.28, h * 0.6, 0.25), glowMat);
    gauge.position.set(tx, 1.2 + h * 0.48, r + 0.04);
    fallbackGroup.add(body, dome, band, rib, gauge);
  });

  // Overhead connecting manifold bridge + dual steel pipelines + vertical riser pipes
  const bridge = new THREE.Mesh(new THREE.BoxGeometry(8.2, 0.35, 1.6), darkMat);
  bridge.position.set(0, 10.8, 0);
  fallbackGroup.add(bridge);
  [-0.45, 0.45].forEach((pz) => {
    addTubeSegment(fallbackGroup, -3.8, 11.4, pz, 3.8, 11.4, pz, 0.32, pipeMat, 10);
    addTubeSegment(fallbackGroup, 0, 1.2, pz * 3.5, 0, 11.4, pz, 0.24, pipeMat, 8);
  });
  // Exhaust chimney stack on tank 1
  const stack = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.55, 4.2, 10), darkMat);
  stack.position.set(-4.6, 15.8, -1.2);
  const stackBeacon = new THREE.Mesh(new THREE.SphereGeometry(0.26, 8, 8), glowMat);
  stackBeacon.position.set(-4.6, 18.0, -1.2);
  fallbackGroup.add(stack, stackBeacon);

  // Bind real textured FUEL TANK COMPLEX GLB matching spectator grandstand / highwayOverpass 60 FPS optimizations:
  // - Preset-aware: local 4.79MB shaded GLB on low/medium/high (1 texture), GitHub Raw 10.49MB PBR GLB on ultra
  // - Shared geometry & material across all 4 industrial slots, castShadow/receiveShadow disabled
  // - Day/night emissiveIntensity parity with buildings (0.85 day / 1.55 night)
  // - Downscale external 2048px texture_emissive.png to maxGlbTextureSize (512 low / 1024 med-high / 2048 ultra)
  // Two silos side-by-side along X (1.66 W x 1.84 H x 1.18 D) -> scaled to ~14.9 x 16.5 x 10.6 m, yaw: 0 faces road.
  const gfx = getActiveGraphicsSettings();
  const glbUrl =
    gfx.overpassMode === 'pbr_glb'
      ? '/3d/fuel_tank_complex/base_basic_pbr.glb'
      : '/3d/FUEL TANK COMPLEX/base_basic_shaded.glb';
  attachGlbToRig(
    g,
    g,
    glbUrl,
    ['/3d/FUEL TANK COMPLEX/texture_emissive.png', '/3d/fuel_tank_complex/texture_emissive.png'],
    {
      targetHeight: 16.5,
      maxHorizWidth: 15.5,
      yaw: 0,
      emissiveIntensity: isNight ? 1.55 : 0.85,
      disableReceiveShadow: true,
      hideObjects: [fallbackGroup],
      shareMaterials: true,
      onPlaced: ({ modelRoot }) => {
        if (gfx.maxGlbTextureSize < 2048) {
          modelRoot.traverse((obj) => {
            if (!(obj as THREE.Mesh).isMesh) return;
            const mesh = obj as THREE.Mesh;
            const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
            for (const mat of mats) {
              if (mat instanceof THREE.MeshStandardMaterial) {
                downscaleMaterialTextures(mat, gfx.maxGlbTextureSize);
              }
            }
          });
        }
      },
    },
  );

  return g;
}

export function buildCommsTower(
  accentHex: number,
  textures: ProceduralTextures,
): { group: THREE.Group; beacons: THREE.Mesh[] } {
  const group = new THREE.Group();
  const fallbackGroup = new THREE.Group();
  group.add(fallbackGroup);
  const beacons: THREE.Mesh[] = [];
  const steelMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    map: textures.metalPanel,
    metalness: 0.8,
    roughness: 0.38,
  });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.75, roughness: 0.55 });
  const dishMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.5, roughness: 0.35 });
  const hazMat = new THREE.MeshStandardMaterial({ map: textures.hazardStripe, roughness: 0.5 });

  // Reinforced concrete/steel bunker base with vent louvers
  const bunker = new THREE.Mesh(new THREE.BoxGeometry(6.8, 2.4, 6.8), darkMat);
  bunker.position.set(0, 1.2, 0);
  bunker.castShadow = true;
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.4, 7.2), hazMat);
  plinth.position.set(0, 2.45, 0);
  fallbackGroup.add(bunker, plinth);

  // Tapered 4-leg lattice spire (22m fallback)
  const baseHalf = 2.4;
  const topHalf = 0.65;
  const hTop = 21.0;
  [
    [-1, -1],
    [1, -1],
    [-1, 1],
    [1, 1],
  ].forEach(([sx, sz]) => {
    addTubeSegment(
      fallbackGroup,
      sx * baseHalf,
      2.5,
      sz * baseHalf,
      sx * topHalf,
      hTop,
      sz * topHalf,
      0.18,
      steelMat,
      6,
    );
  });

  // Tiered horizontal platforms + X-braces
  [6.5, 11.5, 16.5, 20.6].forEach((y, tierIdx) => {
    const t = (y - 2.5) / (hTop - 2.5);
    const hw = THREE.MathUtils.lerp(baseHalf, topHalf, t) + 0.35;
    const plat = new THREE.Mesh(new THREE.BoxGeometry(hw * 2, 0.28, hw * 2), darkMat);
    plat.position.y = y;
    fallbackGroup.add(plat);
    if (tierIdx < 3) {
      const yNext = y + 4.8;
      const tNext = (yNext - 2.5) / (hTop - 2.5);
      const hwN = THREE.MathUtils.lerp(baseHalf, topHalf, tNext);
      const hwC = hw - 0.35;
      addTubeSegment(fallbackGroup, -hwC, y, hwC, hwN, yNext, hwN, 0.08, steelMat, 5);
      addTubeSegment(fallbackGroup, hwC, y, hwC, -hwN, yNext, hwN, 0.08, steelMat, 5);
      addTubeSegment(fallbackGroup, -hwC, y, -hwC, hwN, yNext, -hwN, 0.08, steelMat, 5);
      addTubeSegment(fallbackGroup, hwC, y, -hwC, -hwN, yNext, -hwN, 0.08, steelMat, 5);
    }
  });

  // Parabolic radar dishes on upper platform
  [-1.1, 1.1].forEach((dx, i) => {
    const dish = new THREE.Mesh(new THREE.ConeGeometry(1.45, 0.65, 14, 1, true), dishMat);
    dish.position.set(dx, 17.8, i === 0 ? 1.15 : -1.15);
    dish.rotation.x = i === 0 ? -Math.PI * 0.42 : Math.PI * 0.42;
    fallbackGroup.add(dish);
  });

  // Whip antenna spire + fallback blinking beacons
  const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.16, 5.2, 6), steelMat);
  spire.position.set(0, hTop + 2.6, 0);
  fallbackGroup.add(spire);

  [
    [0, hTop + 5.3, 0],
    [-1.0, 16.9, 1.0],
    [1.0, 16.9, -1.0],
  ].forEach(([bx, by, bz], bi) => {
    const beacon = createOpticalBeaconRig(bi === 0 ? 0xff2a4b : accentHex, bi === 0 ? 0.3 : 0.22, {
      cadence: bi === 0 ? 'double' : 'aviation',
      phaseOffset: bi * 0.27,
    });
    beacon.position.set(bx, by, bz);
    fallbackGroup.add(beacon);
    beacons.push(beacon);
  });

  // Uniform real-world GLB scale (~1.9x previous size: 84.0m tall, 18.4m x 18.4m base — proportional W x H x D)
  // Zero dynamic PointLights: aviation beacons & cyan leg LED bars use lightweight emissive meshes.
  const towerHeight = 84.0;
  const rawTowerHeight = 1.712;
  const s = towerHeight / rawTowerHeight;
  const lightScale = towerHeight / 44.0;

  const glbLightsGroup = new THREE.Group();
  glbLightsGroup.visible = false;
  group.add(glbLightsGroup);

  const redPositions: Array<[number, number, number, number, 'double' | 'aviation']> = [
    // Top mast tip
    [0, towerHeight + 0.25, 0, 0.42 * lightScale, 'double'],
    // Upper antenna ring
    [-0.052 * s, 1.54 * s, -0.052 * s, 0.22 * lightScale, 'aviation'],
    [0.052 * s, 1.54 * s, -0.052 * s, 0.22 * lightScale, 'aviation'],
    [-0.052 * s, 1.54 * s, 0.052 * s, 0.22 * lightScale, 'aviation'],
    [0.052 * s, 1.54 * s, 0.052 * s, 0.22 * lightScale, 'aviation'],
    // Platform 2 corners (upper balcony)
    [-0.125 * s, 1.07 * s, -0.125 * s, 0.28 * lightScale, 'aviation'],
    [0.125 * s, 1.07 * s, -0.125 * s, 0.28 * lightScale, 'aviation'],
    [-0.125 * s, 1.07 * s, 0.125 * s, 0.28 * lightScale, 'aviation'],
    [0.125 * s, 1.07 * s, 0.125 * s, 0.28 * lightScale, 'aviation'],
    // Platform 1 corners (lower balcony)
    [-0.115 * s, 0.67 * s, -0.115 * s, 0.26 * lightScale, 'aviation'],
    [0.115 * s, 0.67 * s, -0.115 * s, 0.26 * lightScale, 'aviation'],
    [-0.115 * s, 0.67 * s, 0.115 * s, 0.26 * lightScale, 'aviation'],
    [0.115 * s, 0.67 * s, 0.115 * s, 0.26 * lightScale, 'aviation'],
  ];
  redPositions.forEach(([bx, by, bz, r, cadence], bi) => {
    const b = createOpticalBeaconRig(0xff2a4b, r, {
      cadence,
      phaseOffset: (bi * 0.19) % 1,
    });
    b.position.set(bx, by, bz);
    glbLightsGroup.add(b);
    beacons.push(b);
  });

  // Cyan vertical LED accent strips mounted on the 4 corner truss legs (matching photo)
  const cyanLedMat = new THREE.MeshBasicMaterial({ color: 0x7dd3fc });
  const lowerLedGeo = new THREE.CylinderGeometry(0.14 * lightScale, 0.14 * lightScale, 0.21 * s, 6);
  const midLedGeo = new THREE.CylinderGeometry(0.12 * lightScale, 0.12 * lightScale, 0.16 * s, 6);
  [
    [-1, -1],
    [1, -1],
    [-1, 1],
    [1, 1],
  ].forEach(([cx, cz]) => {
    const lowLed = new THREE.Mesh(lowerLedGeo, cyanLedMat);
    lowLed.position.set(cx * 0.082 * s, 0.34 * s, cz * 0.082 * s);
    const midLed = new THREE.Mesh(midLedGeo, cyanLedMat);
    midLed.position.set(cx * 0.068 * s, 0.84 * s, cz * 0.068 * s);
    glbLightsGroup.add(lowLed, midLed);
  });

  const gfx = getActiveGraphicsSettings();
  const glbUrl =
    gfx.overpassMode === 'pbr_glb'
      ? '/3d/comms_tower/base_basic_pbr.glb'
      : '/3d/COMMS TOWER/base_basic_shaded.glb';
  attachGlbToRig(group, group, glbUrl, [], {
    targetHeight: towerHeight,
    maxHorizWidth: 22.0,
    yaw: 0,
    emissiveIntensity: 0,
    disableReceiveShadow: true,
    hideObjects: [fallbackGroup],
    shareMaterials: true,
    onPlaced: () => {
      glbLightsGroup.visible = true;
    },
  });

  return { group, beacons };
}

export function buildVentilationShaft(
  accentHex: number,
  textures: ProceduralTextures,
): { group: THREE.Group; rotor: THREE.Group } {
  const group = new THREE.Group();
  const fallbackGroup = new THREE.Group();
  group.add(fallbackGroup);

  const housingMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    map: textures.metalPanel,
    bumpMap: textures.metalBump,
    bumpScale: 0.04,
    metalness: 0.72,
    roughness: 0.45,
  });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.7, roughness: 0.6 });
  const hazMat = new THREE.MeshStandardMaterial({ map: textures.hazardStripe, roughness: 0.45 });
  const glowMat = new THREE.MeshBasicMaterial({ color: accentHex });

  // Angled intake housing block with buttresses
  const base = new THREE.Mesh(new THREE.BoxGeometry(7.2, 4.2, 6.2), housingMat);
  base.position.set(0, 2.1, 0);
  base.castShadow = true;
  const collar = new THREE.Mesh(new THREE.BoxGeometry(7.6, 0.45, 6.6), hazMat);
  collar.position.set(0, 4.25, 0);
  const shroud = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 3.1, 1.6, 12), darkMat);
  shroud.position.set(0, 5.0, 0);
  fallbackGroup.add(base, collar, shroud);

  // Side buttress ribs + glowing vent exhaust strips
  [-3.6, 3.6].forEach((sx) => {
    const rib = new THREE.Mesh(new THREE.BoxGeometry(0.55, 3.6, 5.4), darkMat);
    rib.position.set(sx, 1.8, 0);
    const glowStrip = new THREE.Mesh(new THREE.BoxGeometry(0.16, 2.2, 0.35), glowMat);
    glowStrip.position.set(sx + Math.sign(sx) * 0.25, 2.0, 0);
    fallbackGroup.add(rib, glowStrip);
  });

  // Spinning 6-blade heavy industrial turbine fan inside top shroud
  const rotor = new THREE.Group();
  rotor.position.set(0, 4.95, 0);
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.62, 0.55, 10), darkMat);
  rotor.add(hub);
  for (let b = 0; b < 6; b++) {
    const blade = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.08, 0.44), housingMat);
    const a = (b / 6) * Math.PI * 2;
    blade.position.set(Math.cos(a) * 1.15, 0, Math.sin(a) * 1.15);
    blade.rotation.y = -a;
    blade.rotation.x = 0.32;
    rotor.add(blade);
  }
  fallbackGroup.add(rotor);

  // Protective top grille bars across the shroud
  [-1.2, 0, 1.2].forEach((gz) => {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(5.0, 0.14, 0.16), darkMat);
    bar.position.set(0, 5.82, gz);
    fallbackGroup.add(bar);
  });

  // Bind real VENTILATION SHAFT GLB (20k tris, 1 mesh, 6.22MB shaded local / 13.12MB PBR GitHub Raw):
  // Verified orientation: both front round fan and angled top intake fan face +Z (yaw: 0 points vents toward road on lookAt).
  const ventHeight = 9.8;
  const rawVentHeight = 1.821;
  const vs = ventHeight / rawVentHeight;

  const glbLightsGroup = new THREE.Group();
  glbLightsGroup.visible = false;
  group.add(glbLightsGroup);

  const amberLampMat = new THREE.MeshBasicMaterial({ color: 0xffa73b });
  const cyanStatusMat = new THREE.MeshBasicMaterial({ color: 0x67e8f9 });
  const lampGeo = new THREE.BoxGeometry(0.24, 0.34, 0.24);
  const statusGeo = new THREE.BoxGeometry(0.14, 0.16, 0.72);
  // Side caged amber lamps & front hood corner amber indicators (matching photo)
  [
    [-0.61 * vs, 1.14 * vs, 0.42 * vs],
    [0.61 * vs, 1.14 * vs, 0.42 * vs],
    [-0.61 * vs, 1.14 * vs, -0.42 * vs],
    [0.61 * vs, 1.14 * vs, -0.42 * vs],
    [-0.56 * vs, 1.33 * vs, 0.44 * vs],
    [0.56 * vs, 1.33 * vs, 0.44 * vs],
  ].forEach(([lx, ly, lz]) => {
    const lamp = new THREE.Mesh(lampGeo, amberLampMat);
    lamp.position.set(lx, ly, lz);
    glbLightsGroup.add(lamp);
  });
  // Side cyan status bars
  [-0.61 * vs, 0.61 * vs].forEach((lx) => {
    const bar = new THREE.Mesh(statusGeo, cyanStatusMat);
    bar.position.set(lx, 0.72 * vs, 0.05 * vs);
    glbLightsGroup.add(bar);
  });

  const gfx = getActiveGraphicsSettings();
  const glbUrl =
    gfx.overpassMode === 'pbr_glb'
      ? '/3d/vent_shaft/base_basic_pbr.glb'
      : '/3d/VENTILATION SHAFT/base_basic_shaded.glb';
  attachGlbToRig(group, group, glbUrl, [], {
    targetHeight: ventHeight,
    maxHorizWidth: 9.2,
    yaw: 0,
    emissiveIntensity: 0,
    disableReceiveShadow: true,
    hideObjects: [fallbackGroup],
    shareMaterials: true,
    onPlaced: () => {
      glbLightsGroup.visible = true;
    },
  });

  return { group, rotor };
}

let cachedGeneratorPlasmaTex: {
  arcTex: THREE.CanvasTexture;
  glowTex: THREE.CanvasTexture;
  bandTex: THREE.CanvasTexture;
} | null = null;

function getGeneratorPlasmaTextures(): {
  arcTex: THREE.CanvasTexture;
  glowTex: THREE.CanvasTexture;
  bandTex: THREE.CanvasTexture;
} {
  if (cachedGeneratorPlasmaTex) return cachedGeneratorPlasmaTex;

  // 1. Tileable branching electric lightning arc sheet (for counter-rotating cylinder shells)
  const arcCanvas = document.createElement('canvas');
  arcCanvas.width = 512;
  arcCanvas.height = 256;
  const actx = arcCanvas.getContext('2d')!;
  actx.clearRect(0, 0, 512, 256);

  const drawBolt = (
    x1: number,
    y1: number,
    x2: number,
    y2: number,
    disp: number,
    depth: number,
    width: number,
    alpha: number,
    seed: number,
  ) => {
    const pseudo = (n: number) => {
      const s = Math.sin(n * 12.9898 + seed * 78.233) * 43758.5453;
      return s - Math.floor(s);
    };
    const pts: Array<[number, number]> = [[x1, y1], [x2, y2]];
    let d = disp;
    for (let iter = 0; iter < depth; iter++) {
      const next: Array<[number, number]> = [pts[0]];
      for (let i = 0; i < pts.length - 1; i++) {
        const [ax, ay] = pts[i];
        const [bx, by] = pts[i + 1];
        const mx = (ax + bx) * 0.5 + (pseudo(i * 7 + iter * 31) - 0.5) * d;
        const my = (ay + by) * 0.5 + (pseudo(i * 13 + iter * 19 + 5) - 0.5) * d * 0.6;
        next.push([mx, my], [bx, by]);
      }
      pts.length = 0;
      pts.push(...next);
      d *= 0.52;
    }

    const strokePass = (lw: number, col: string) => {
      actx.beginPath();
      actx.moveTo(pts[0][0], pts[0][1]);
      for (let i = 1; i < pts.length; i++) actx.lineTo(pts[i][0], pts[i][1]);
      actx.lineWidth = lw;
      actx.strokeStyle = col;
      actx.lineCap = 'round';
      actx.lineJoin = 'round';
      actx.stroke();
    };
    // Soft electric blue halo -> vivid cyan body -> white-hot filament core
    strokePass(width * 5.2, `rgba(14, 165, 233, ${(alpha * 0.24).toFixed(3)})`);
    strokePass(width * 2.5, `rgba(56, 189, 248, ${(alpha * 0.58).toFixed(3)})`);
    strokePass(width, `rgba(224, 248, 255, ${alpha.toFixed(3)})`);

    // Subtle secondary forks from mid segments
    if (width >= 1.2) {
      for (let b = 0; b < 2; b++) {
        const idx = Math.floor(pts.length * (0.28 + b * 0.36));
        const [sx, sy] = pts[idx];
        const tx = sx + (pseudo(idx + b * 17) - 0.5) * 68;
        const ty = sy + (pseudo(idx + b * 29 + 3) - 0.5) * 64;
        drawBolt(sx, sy, tx, ty, 16, 3, width * 0.48, alpha * 0.72, seed + b * 11 + 3);
      }
    }
  };

  // Vertical core discharges + horizontal ring-to-ring arcs around full 360° circumference
  const columns = [36, 118, 198, 276, 362, 444];
  columns.forEach((cx, ci) => {
    drawBolt(cx, 12, cx + ((ci % 2 === 0 ? 1 : -1) * 10), 244, 34, 4, 1.55, 0.96, ci * 3.1 + 1);
    if (ci % 2 === 0) {
      drawBolt(cx - 22, 68 + (ci % 3) * 18, cx + 66, 148 - (ci % 2) * 26, 26, 4, 1.15, 0.85, ci * 5.7 + 2);
    }
  });
  // Horizontal containment arcs spanning mid-chamber
  for (let h = 0; h < 4; h++) {
    const startX = h * 128 + 10;
    const yBase = 104 + (h % 2) * 44;
    drawBolt(startX, yBase, startX + 110, yBase + (h % 2 === 0 ? 22 : -22), 24, 3, 1.05, 0.78, h * 9.3 + 4);
  }

  // Wrap-safe soft horizontal fade removed by drawing seamless arcs; fade top/bottom cleanly into glass caps
  actx.globalCompositeOperation = 'destination-in';
  const vMask = actx.createLinearGradient(0, 0, 0, 256);
  vMask.addColorStop(0.0, 'rgba(255,255,255,0.0)');
  vMask.addColorStop(0.12, 'rgba(255,255,255,0.9)');
  vMask.addColorStop(0.5, 'rgba(255,255,255,1.0)');
  vMask.addColorStop(0.88, 'rgba(255,255,255,0.9)');
  vMask.addColorStop(1.0, 'rgba(255,255,255,0.0)');
  actx.fillStyle = vMask;
  actx.fillRect(0, 0, 512, 256);
  actx.globalCompositeOperation = 'source-over';

  const arcTex = new THREE.CanvasTexture(arcCanvas);
  arcTex.colorSpace = THREE.SRGBColorSpace;
  arcTex.wrapS = THREE.RepeatWrapping;
  arcTex.wrapT = THREE.ClampToEdgeWrapping;
  markSharedTexture(arcTex);

  // 2. Blazing radial white-cyan plasma core flare sprite
  const glowCanvas = document.createElement('canvas');
  glowCanvas.width = 256;
  glowCanvas.height = 256;
  const gctx = glowCanvas.getContext('2d')!;
  const rg = gctx.createRadialGradient(128, 128, 2, 128, 128, 126);
  rg.addColorStop(0.0, 'rgba(255, 255, 255, 1.0)');
  rg.addColorStop(0.16, 'rgba(210, 248, 255, 0.92)');
  rg.addColorStop(0.36, 'rgba(56, 198, 255, 0.56)');
  rg.addColorStop(0.68, 'rgba(14, 116, 214, 0.16)');
  rg.addColorStop(1.0, 'rgba(0, 40, 120, 0.0)');
  gctx.fillStyle = rg;
  gctx.fillRect(0, 0, 256, 256);
  const glowTex = new THREE.CanvasTexture(glowCanvas);
  glowTex.colorSpace = THREE.SRGBColorSpace;
  markSharedTexture(glowTex);

  // 3. Soft vertical chamber aura band texture (glass tube atmospheric glow)
  const bandCanvas = document.createElement('canvas');
  bandCanvas.width = 128;
  bandCanvas.height = 256;
  const bctx = bandCanvas.getContext('2d')!;
  const bg = bctx.createLinearGradient(0, 0, 0, 256);
  bg.addColorStop(0.0, 'rgba(14, 116, 214, 0.0)');
  bg.addColorStop(0.18, 'rgba(56, 189, 248, 0.42)');
  bg.addColorStop(0.45, 'rgba(186, 240, 255, 0.72)');
  bg.addColorStop(0.5, 'rgba(255, 255, 255, 0.88)');
  bg.addColorStop(0.55, 'rgba(186, 240, 255, 0.72)');
  bg.addColorStop(0.82, 'rgba(56, 189, 248, 0.42)');
  bg.addColorStop(1.0, 'rgba(14, 116, 214, 0.0)');
  bctx.fillStyle = bg;
  bctx.fillRect(0, 0, 128, 256);
  const bandTex = new THREE.CanvasTexture(bandCanvas);
  bandTex.colorSpace = THREE.SRGBColorSpace;
  markSharedTexture(bandTex);

  cachedGeneratorPlasmaTex = { arcTex, glowTex, bandTex };
  return cachedGeneratorPlasmaTex;
}

export function buildPowerGenerator(
  accentHex: number,
  textures: ProceduralTextures,
  isNight = false,
): { group: THREE.Group; core: THREE.Mesh } {
  const group = new THREE.Group();
  const fallbackGroup = new THREE.Group();
  group.add(fallbackGroup);

  const frameMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    map: textures.metalPanel,
    bumpMap: textures.metalBump,
    bumpScale: 0.04,
    metalness: 0.78,
    roughness: 0.42,
  });
  const coilMat = new THREE.MeshStandardMaterial({ color: 0xb45309, metalness: 0.85, roughness: 0.25 });
  const hazMat = new THREE.MeshStandardMaterial({ map: textures.hazardStripe, roughness: 0.45 });
  const coreMat = new THREE.MeshStandardMaterial({
    color: accentHex,
    emissive: accentHex,
    emissiveIntensity: 1.8,
    roughness: 0.15,
    metalness: 0.2,
  });

  // Heavy stepped base plinth (procedural fallback)
  const base = new THREE.Mesh(new THREE.BoxGeometry(7.8, 1.2, 7.8), frameMat);
  base.position.set(0, 0.6, 0);
  const trim = new THREE.Mesh(new THREE.BoxGeometry(8.1, 0.3, 8.1), hazMat);
  trim.position.set(0, 1.25, 0);
  const cap = new THREE.Mesh(new THREE.BoxGeometry(6.2, 0.9, 6.2), frameMat);
  cap.position.set(0, 8.2, 0);
  cap.castShadow = true;
  fallbackGroup.add(base, trim, cap);

  // Glowing central plasma reactor cylinder + containment rings
  const core = new THREE.Mesh(new THREE.CylinderGeometry(1.45, 1.45, 6.4, 16), coreMat);
  core.position.set(0, 4.6, 0);
  fallbackGroup.add(core);

  [2.5, 4.6, 6.7].forEach((ry) => {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1.85, 0.18, 8, 20), coilMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.set(0, ry, 0);
    fallbackGroup.add(ring);
  });

  // 4 armored corner capacitor pylons + copper cooling fins
  [
    [-2.4, -2.4],
    [2.4, -2.4],
    [-2.4, 2.4],
    [2.4, 2.4],
  ].forEach(([px, pz]) => {
    const pylon = new THREE.Mesh(new THREE.BoxGeometry(1.05, 6.6, 1.05), frameMat);
    pylon.position.set(px, 4.6, pz);
    pylon.castShadow = true;
    fallbackGroup.add(pylon);
    addTubeSegment(fallbackGroup, px * 0.72, 2.0, pz * 0.72, px * 0.72, 7.5, pz * 0.72, 0.14, coilMat, 6);
  });

  // Realistic animated electric plasma core overlay for the real GLB (0 dynamic PointLights -> 60 FPS safe)
  const { arcTex, glowTex, bandTex } = getGeneratorPlasmaTextures();
  const glbPlasmaGroup = new THREE.Group();
  glbPlasmaGroup.visible = false;
  group.add(glbPlasmaGroup);

  const chamberY = 4.55;
  const innerAuraMat = new THREE.MeshBasicMaterial({
    map: bandTex,
    color: 0x38bdf8,
    transparent: true,
    opacity: isNight ? 0.56 : 0.36,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const innerAura = new THREE.Mesh(new THREE.CylinderGeometry(1.08, 1.08, 4.65, 16, 1, true), innerAuraMat);
  innerAura.position.y = chamberY;
  glbPlasmaGroup.add(innerAura);

  const arcInnerMat = new THREE.MeshBasicMaterial({
    map: arcTex,
    color: 0xccf4ff,
    transparent: true,
    opacity: isNight ? 0.95 : 0.76,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const arcInnerMesh = new THREE.Mesh(new THREE.CylinderGeometry(1.18, 1.18, 4.45, 18, 1, true), arcInnerMat);
  arcInnerMesh.position.y = chamberY;
  glbPlasmaGroup.add(arcInnerMesh);

  const arcOuterMat = new THREE.MeshBasicMaterial({
    map: arcTex,
    color: 0x38bdf8,
    transparent: true,
    opacity: isNight ? 0.78 : 0.58,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const arcOuterMesh = new THREE.Mesh(new THREE.CylinderGeometry(1.42, 1.42, 4.25, 18, 1, true), arcOuterMat);
  arcOuterMesh.position.y = chamberY;
  arcOuterMesh.rotation.y = Math.PI * 0.43;
  glbPlasmaGroup.add(arcOuterMesh);

  // Central blazing white-cyan electric plasma hotspot (matches concept art core flare)
  const coreSpriteMat = new THREE.SpriteMaterial({
    map: glowTex,
    color: 0xe0f8ff,
    transparent: true,
    opacity: isNight ? 0.94 : 0.76,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    depthTest: true,
  });
  const coreSprite = new THREE.Sprite(coreSpriteMat);
  coreSprite.position.set(0, chamberY, 0);
  coreSprite.scale.set(4.1, 4.4, 1);
  glbPlasmaGroup.add(coreSprite);

  // Upper & lower glowing plasma discharge rings aligned to the containment rings
  const ringMats: THREE.MeshBasicMaterial[] = [];
  [3.25, 5.85].forEach((ry) => {
    const rMat = new THREE.MeshBasicMaterial({
      color: 0x7dd3fc,
      transparent: true,
      opacity: isNight ? 0.85 : 0.62,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    ringMats.push(rMat);
    const ringMesh = new THREE.Mesh(new THREE.TorusGeometry(1.18, 0.09, 6, 20), rMat);
    ringMesh.rotation.x = Math.PI / 2;
    ringMesh.position.y = ry;
    glbPlasmaGroup.add(ringMesh);
  });

  // 4 subtle vertical plasma beam filaments leaping between the rings inside the open chamber faces
  const filamentMat = new THREE.MeshBasicMaterial({
    color: 0xe0faff,
    transparent: true,
    opacity: isNight ? 0.88 : 0.68,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  [
    [0, 1.24],
    [0, -1.24],
    [1.24, 0],
    [-1.24, 0],
  ].forEach(([fx, fz]) => {
    const fil = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 3.8, 5), filamentMat);
    fil.position.set(fx, chamberY, fz);
    glbPlasmaGroup.add(fil);
  });

  // Expose plasma animation hooks cleanly on returned core mesh (zero breaking API changes)
  core.userData.plasmaFx = {
    isNight,
    innerAuraMat,
    arcInnerMesh,
    arcInnerMat,
    arcOuterMesh,
    arcOuterMat,
    coreSprite,
    coreSpriteMat,
    ringMats,
    filamentMat,
  };

  // Bind real POWER GENERATOR GLB (20k tris, 1 mesh, 6.48MB shaded + 4.81MB emissive local / 13.94MB PBR GitHub Raw)
  const gfx = getActiveGraphicsSettings();
  const glbUrl =
    gfx.overpassMode === 'pbr_glb'
      ? '/3d/power_generator/base_basic_pbr.glb'
      : '/3d/POWER GENERATOR/base_basic_shaded.glb';
  attachGlbToRig(group, group, glbUrl, ['/3d/POWER GENERATOR/texture_emissive.png'], {
    targetHeight: 9.0,
    maxHorizWidth: 9.2,
    yaw: 0,
    emissiveIntensity: isNight ? 1.55 : 0.85,
    disableReceiveShadow: true,
    hideObjects: [fallbackGroup],
    shareMaterials: true,
    onPlaced: ({ modelRoot }) => {
      glbPlasmaGroup.visible = true;
      if (gfx.maxGlbTextureSize < 2048) {
        modelRoot.traverse((obj) => {
          if (!(obj as THREE.Mesh).isMesh) return;
          const mesh = obj as THREE.Mesh;
          const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
          for (const mat of mats) {
            if (mat instanceof THREE.MeshStandardMaterial) {
              downscaleMaterialTextures(mat, gfx.maxGlbTextureSize);
            }
          }
        });
      }
    },
  });

  return { group, core };
}

let shoulderSignCounter = 0;

export function buildShoulderProp(
  kind: 'barrels' | 'jersey' | 'sign' | 'wreck',
  accentHex: number,
  textures: ProceduralTextures,
): THREE.Group {
  const g = new THREE.Group();
  const metalMat = new THREE.MeshStandardMaterial({
    color: 0x475569,
    map: textures.metalPanel,
    metalness: 0.7,
    roughness: 0.45,
  });
  const hazMat = new THREE.MeshStandardMaterial({ map: textures.hazardStripe, roughness: 0.45 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.6, roughness: 0.55 });
  const glowMat = new THREE.MeshBasicMaterial({ color: accentHex });

  if (kind === 'barrels') {
    return buildShoulderBarrelPalletAAA();
  }

  if (kind === 'jersey') {
    return buildConcreteBarrierAAA(true);
  }

  if (kind === 'sign') {
    const variants: RoadSignVariant[] = ['wet_road', 'curve_right', 'speed_90', 'curve_left'];
    const pick = variants[Math.abs(shoulderSignCounter++) % variants.length];
    return buildRoadsideWarningSignAAA(pick);
  }

  // 'wreck' — AAA burned-out salvaged buggy hull on shoulder
  return buildRoadsideWreckAAA(textures?.metalPanel?.anisotropy || 8);
}


const sharedBuildingMatCache = new Map<string, (THREE.Material | THREE.Material[])[]>();
const sharedGlbRawBoxCache = new Map<string, THREE.Box3>();

export function attachGlbToRig(
  root: THREE.Object3D,
  targetGroup: THREE.Group,
  glbUrl: string,
  emissiveUrls: string[],
  options: {
    targetLength?: number;
    targetHeight?: number;
    maxHorizWidth?: number;
    centerY?: boolean;
    offsetZ?: number;
    offsetY?: number;
    yaw?: number;
    emissiveIntensity?: number;
    alphaCutout?: number;
    disableReceiveShadow?: boolean;
    hideObjects?: THREE.Object3D[];
    shareMaterials?: boolean;
    paintConfig?: {
      paintUniform: { value: THREE.Color };
      strengthUniform: { value: number };
      finishUniform: { value: number };
      getFinish: () => HullFinish;
      physicalMats: THREE.MeshPhysicalMaterial[];
      recolorSource?: 'blue' | 'red';
    };
    onPlaced?: (bounds: {
      minX: number;
      maxX: number;
      minY: number;
      maxY: number;
      minZ: number;
      maxZ: number;
      modelRoot: THREE.Group;
    }) => void;
  },
): void {
  const activeGfx = getActiveGraphicsSettings();
  const preferPbr = activeGfx.overpassMode === 'pbr_glb';
  const emissiveIntensity = options.emissiveIntensity ?? 1.35;
  const matCacheKey = `${glbUrl}|${emissiveUrls.join(',')}|${emissiveIntensity}|${options.alphaCutout ?? ''}|pbr=${preferPbr ? 1 : 0}`;
  const isPoliceAsset = glbUrl.toLowerCase().includes('police');
  const paintCfg = isPoliceAsset ? undefined : options.paintConfig;

  const glbAvailable = hasGlbAsset(glbUrl);
  if (glbAvailable) {
    root.userData.expectsGlbRig = true;
    targetGroup.userData.expectsGlbRig = true;
  }
  if (glbAvailable && options.hideObjects) {
    for (const h of options.hideObjects) {
      h.visible = false;
    }
  }

  void Promise.all([
    loadGlbSceneOnce(glbUrl, {
      preferPbr,
      maxTextureSize: activeGfx.maxGlbTextureSize,
    }),
    emissiveUrls.length > 0 ? loadFirstEmissiveTexture(emissiveUrls) : Promise.resolve(null),
  ]).then(([sourceScene, emissiveTex]) => {
    if (!sourceScene) {
      if (glbAvailable && options.hideObjects) {
        for (const h of options.hideObjects) {
          h.visible = true;
        }
      }
      return;
    }
    if (!root.parent) return;

    const cloned = sourceScene.clone(true);
    cloned.rotation.y = options.yaw ?? 0;

    const cachedMats =
      options.shareMaterials && !paintCfg ? sharedBuildingMatCache.get(matCacheKey) : undefined;
    const builtMats: (THREE.Material | THREE.Material[])[] = [];
    let meshIdx = 0;

    cloned.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const mesh = obj as THREE.Mesh;
        const idx = meshIdx++;
        mesh.userData.sharedGeometry = true;
        const shadowsOn = getActiveGraphicsSettings().shadows !== 'off';
        mesh.castShadow = !options.shareMaterials && shadowsOn;
        mesh.receiveShadow = !options.disableReceiveShadow && shadowsOn;

        if (options.shareMaterials && !paintCfg) {
          mesh.userData.sharedMaterial = true;
        }

        if (cachedMats && cachedMats[idx] !== undefined) {
          mesh.material = cachedMats[idx];
          return;
        }

        const srcMats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        const clonedMats = srcMats.map((m) => {
          if (paintCfg && m instanceof THREE.MeshStandardMaterial) {
            const pMat =
              m instanceof THREE.MeshPhysicalMaterial
                ? m.clone()
                : new THREE.MeshPhysicalMaterial({
                    name: m.name,
                    color: m.color.clone(),
                    map: m.map,
                    normalMap: m.normalMap,
                    normalScale: m.normalScale.clone(),
                    roughnessMap: m.roughnessMap,
                    metalnessMap: m.metalnessMap,
                    aoMap: m.aoMap,
                    aoMapIntensity: m.aoMapIntensity,
                    emissive: m.emissive.clone(),
                    emissiveMap: m.emissiveMap,
                    emissiveIntensity: m.emissiveIntensity,
                    roughness: m.roughness,
                    metalness: m.metalness,
                    transparent: m.transparent,
                    opacity: m.opacity,
                    alphaTest: m.alphaTest,
                    side: m.side,
                  });
            const clampedEmissive = Math.min(emissiveIntensity, 1.15);
            if (emissiveTex && !pMat.emissiveMap) {
              pMat.emissiveMap = emissiveTex;
              pMat.emissive.setHex(0xffffff);
              pMat.emissiveIntensity = clampedEmissive;
            } else if (pMat.emissiveMap && emissiveIntensity > 0) {
              pMat.emissiveIntensity = Math.max(pMat.emissiveIntensity, clampedEmissive);
            }
            applyFinishToPhysicalMat(pMat, paintCfg.getFinish());
            applySelectiveBluePaintShader(
              pMat,
              paintCfg.paintUniform,
              paintCfg.strengthUniform,
              paintCfg.finishUniform,
              { value: 0.0 },
              paintCfg.recolorSource ?? 'blue',
            );
            pMat.needsUpdate = true;
            paintCfg.physicalMats.push(pMat);
            return pMat;
          }

          const mat = m.clone();
          if (mat instanceof THREE.MeshStandardMaterial) {
            const clampedEmissive = !options.shareMaterials ? Math.min(emissiveIntensity, 1.05) : emissiveIntensity;
            if (emissiveTex && !mat.emissiveMap) {
              mat.emissiveMap = emissiveTex;
              mat.emissive.setHex(0xffffff);
              mat.emissiveIntensity = clampedEmissive;
            } else if (mat.emissiveMap && emissiveIntensity > 0) {
              mat.emissiveIntensity = Math.max(mat.emissiveIntensity, clampedEmissive);
            }
            if (!options.shareMaterials) {
              mat.envMapIntensity = 0.35;
              mat.roughness = Math.max(mat.roughness, 0.48);
              if (mat instanceof THREE.MeshPhysicalMaterial) {
                mat.clearcoat = 0.0;
                mat.clearcoatRoughness = 0.55;
              }
            }
            if (options.alphaCutout !== undefined && (mat.transparent || mat.alphaTest > 0)) {
              mat.alphaTest = options.alphaCutout;
              mat.transparent = false;
              mat.depthWrite = true;
              mat.side = THREE.DoubleSide;
            }
            mat.needsUpdate = true;
          }
          return mat;
        });
        const assigned = Array.isArray(mesh.material) ? clonedMats : clonedMats[0];
        builtMats[idx] = assigned;
        mesh.material = assigned;
      }
    });

    if (options.shareMaterials && !cachedMats && builtMats.length > 0) {
      for (const entry of builtMats) {
        if (Array.isArray(entry)) {
          for (const mat of entry) markSharedMaterial(mat);
        } else {
          markSharedMaterial(entry);
        }
      }
      sharedBuildingMatCache.set(matCacheKey, builtMats);
    }

    let box = sharedGlbRawBoxCache.get(glbUrl);
    if (!box) {
      cloned.updateMatrixWorld(true);
      box = new THREE.Box3().setFromObject(cloned);
      sharedGlbRawBoxCache.set(glbUrl, box);
    }
    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    box.getSize(size);
    box.getCenter(center);

    let scale = 1;
    if (options.targetHeight !== undefined) {
      scale = options.targetHeight / Math.max(size.y, 0.001);
      if (options.maxHorizWidth !== undefined) {
        const horizMax = Math.max(size.x, size.z, 0.001);
        scale = Math.min(scale, options.maxHorizWidth / horizMax);
      }
    } else {
      const horizMax = Math.max(size.x, size.z, 0.001);
      scale = (options.targetLength ?? 5.0) / horizMax;
    }

    cloned.scale.setScalar(scale);
    const posX = -center.x * scale;
    const posY = options.centerY
      ? -center.y * scale + (options.offsetY ?? 0)
      : -box.min.y * scale + (options.offsetY ?? 0);
    const posZ = -center.z * scale + (options.offsetZ ?? 0);
    cloned.position.set(posX, posY, posZ);

    const modelRoot = new THREE.Group();
    modelRoot.name = 'custom_glb_prop_model';
    modelRoot.add(cloned);

    if (options.hideObjects) {
      for (const h of options.hideObjects) {
        h.visible = false;
      }
    }

    targetGroup.add(modelRoot);
    targetGroup.updateMatrixWorld(true);

    if (options.onPlaced) {
      options.onPlaced({
        minX: box.min.x * scale + posX,
        maxX: box.max.x * scale + posX,
        minY: box.min.y * scale + posY,
        maxY: box.max.y * scale + posY,
        minZ: box.min.z * scale + posZ,
        maxZ: box.max.z * scale + posZ,
        modelRoot,
      });
    }

    const cbList = root.userData.__onGlbPlacedCallbacks as Array<() => void> | undefined;
    if (cbList && cbList.length > 0) {
      for (let ci = 0; ci < cbList.length; ci++) {
        cbList[ci]();
      }
    }
    if (targetGroup !== root) {
      const tCbList = targetGroup.userData.__onGlbPlacedCallbacks as Array<() => void> | undefined;
      if (tCbList && tCbList.length > 0) {
        for (let ci = 0; ci < tCbList.length; ci++) {
          tCbList[ci]();
        }
      }
    }
  });
}

/**
 * Finds the exact vertex-cluster anchor on a placed GLB model in `parentSpace` local coordinates.
 * Works regardless of scale, yaw, or centering offsets so beacons sit flush on real geometry tips
 * (e.g. off-center antenna feed horns, gantry masts, dome spires, swept wingtips) instead of floating.
 */
function snapPointToModelExtreme(
  modelRoot: THREE.Object3D,
  parentSpace: THREE.Object3D,
  mode: 'maxY' | 'minX' | 'maxX',
  options?: { band?: number; insetY?: number },
): THREE.Vector3 {
  modelRoot.updateMatrixWorld(true);
  parentSpace.updateMatrixWorld(true);
  const invParent = new THREE.Matrix4().copy(parentSpace.matrixWorld).invert();
  const toParent = new THREE.Matrix4();
  const v = new THREE.Vector3();

  let minX = Infinity, maxX = -Infinity;
  let minY = Infinity, maxY = -Infinity;
  let minZ = Infinity, maxZ = -Infinity;

  const meshes: THREE.Mesh[] = [];
  modelRoot.traverse((obj) => {
    if ((obj as THREE.Mesh).isMesh) {
      const m = obj as THREE.Mesh;
      const pos = m.geometry?.attributes?.position;
      if (!pos) return;
      meshes.push(m);
      toParent.multiplyMatrices(invParent, m.matrixWorld);
      for (let i = 0; i < pos.count; i++) {
        v.fromBufferAttribute(pos, i).applyMatrix4(toParent);
        if (v.x < minX) minX = v.x;
        if (v.x > maxX) maxX = v.x;
        if (v.y < minY) minY = v.y;
        if (v.y > maxY) maxY = v.y;
        if (v.z < minZ) minZ = v.z;
        if (v.z > maxZ) maxZ = v.z;
      }
    }
  });

  if (!Number.isFinite(maxY)) return new THREE.Vector3(0, 0, 0);

  const sizeX = Math.max(0.001, maxX - minX);
  const sizeY = Math.max(0.001, maxY - minY);
  const band = options?.band ?? (mode === 'maxY' ? 0.025 : 0.035);
  const insetY = options?.insetY ?? 0.0;

  let sx = 0, sy = 0, sz = 0, n = 0;
  for (const m of meshes) {
    const pos = m.geometry.attributes.position;
    toParent.multiplyMatrices(invParent, m.matrixWorld);
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i).applyMatrix4(toParent);
      const hit =
        mode === 'maxY'
          ? v.y >= maxY - sizeY * band
          : mode === 'minX'
            ? v.x <= minX + sizeX * band
            : v.x >= maxX - sizeX * band;
      if (hit) {
        sx += v.x;
        sy += v.y;
        sz += v.z;
        n++;
      }
    }
  }

  if (n === 0) {
    return mode === 'maxY'
      ? new THREE.Vector3((minX + maxX) * 0.5, maxY - sizeY * insetY, (minZ + maxZ) * 0.5)
      : mode === 'minX'
        ? new THREE.Vector3(minX, (minY + maxY) * 0.5, (minZ + maxZ) * 0.5)
        : new THREE.Vector3(maxX, (minY + maxY) * 0.5, (minZ + maxZ) * 0.5);
  }

  const res = new THREE.Vector3(sx / n, sy / n, sz / n);
  if (mode === 'maxY' && insetY > 0) {
    res.y = maxY - sizeY * insetY;
  } else if (mode === 'maxY') {
    res.y = maxY;
  } else if (mode === 'minX') {
    res.x = minX;
  } else {
    res.x = maxX;
  }
  return res;
}

interface HeliSplitGeometryCacheEntry {
  bodyGeo: THREE.BufferGeometry;
  bladesGeo: THREE.BufferGeometry;
}

const heliRotorSplitCache = new Map<string, HeliSplitGeometryCacheEntry>();

/**
 * Separates the sculpted static main-rotor blades out of a single-mesh gunship GLB into
 * a dedicated geometry centered on (0, hubY, hubZ) so only the real textured blades spin
 * cleanly with zero frozen duplicate blades. Non-mutating against cached source geometry.
 */
function extractHeliMainRotorBlades(
  cacheKey: string,
  modelRoot: THREE.Group,
  hubY: number,
  hubZ: number,
  bladeBandHalfH: number,
  innerCutR: number,
): THREE.Mesh | null {
  let targetMesh: THREE.Mesh | null = null;
  modelRoot.traverse((obj) => {
    if (!targetMesh && (obj as THREE.Mesh).isMesh) {
      const m = obj as THREE.Mesh;
      if (m.geometry && m.geometry.attributes.position) {
        targetMesh = m;
      }
    }
  });
  if (!targetMesh) return null;
  const mesh = targetMesh as THREE.Mesh;
  const srcGeo = mesh.geometry;

  let cached = heliRotorSplitCache.get(cacheKey);
  if (!cached) {
    modelRoot.updateMatrixWorld(true);
    const invRoot = new THREE.Matrix4().copy(modelRoot.matrixWorld).invert();
    const relMat = new THREE.Matrix4().multiplyMatrices(invRoot, mesh.matrixWorld);
    const invRel = new THREE.Matrix4().copy(relMat).invert();

    const posAttr = srcGeo.attributes.position;
    const vertCount = posAttr.count;
    const isBladeVert = new Uint8Array(vertCount);
    const v = new THREE.Vector3();

    for (let i = 0; i < vertCount; i++) {
      v.fromBufferAttribute(posAttr, i).applyMatrix4(relMat);
      const dx = v.x;
      const dz = v.z - hubZ;
      const r = Math.hypot(dx, dz);
      if (
        Math.abs(v.y - hubY) <= bladeBandHalfH &&
        v.z > -4.5 &&
        r > innerCutR &&
        (Math.abs(dx) < 0.42 || Math.abs(dz) < 0.42)
      ) {
        isBladeVert[i] = 1;
      }
    }

    const indexAttr = srcGeo.index;
    const triCount = indexAttr ? Math.floor(indexAttr.count / 3) : Math.floor(vertCount / 3);
    const bodyIndices: number[] = [];
    const bladeIndices: number[] = [];

    for (let t = 0; t < triCount; t++) {
      const i0 = indexAttr ? indexAttr.getX(t * 3) : t * 3;
      const i1 = indexAttr ? indexAttr.getX(t * 3 + 1) : t * 3 + 1;
      const i2 = indexAttr ? indexAttr.getX(t * 3 + 2) : t * 3 + 2;
      const sum = isBladeVert[i0] + isBladeVert[i1] + isBladeVert[i2];
      if (sum === 3) {
        bladeIndices.push(i0, i1, i2);
      } else if (sum === 0) {
        bodyIndices.push(i0, i1, i2);
      }
    }

    if (bladeIndices.length < 30) return null;

    const buildCompactGeo = (indices: number[], shiftToHub: boolean): THREE.BufferGeometry => {
      const out = new THREE.BufferGeometry();
      const remap = new Int32Array(vertCount);
      remap.fill(-1);
      const usedVerts: number[] = [];
      const newIndices = new Uint32Array(indices.length);
      for (let i = 0; i < indices.length; i++) {
        const oldIdx = indices[i];
        let ni = remap[oldIdx];
        if (ni === -1) {
          ni = usedVerts.length;
          remap[oldIdx] = ni;
          usedVerts.push(oldIdx);
        }
        newIndices[i] = ni;
      }

      const attrNames = Object.keys(srcGeo.attributes);
      for (const name of attrNames) {
        const attr = srcGeo.attributes[name];
        const itemSize = attr.itemSize;
        const arr = new Float32Array(usedVerts.length * itemSize);
        if (name === 'position' && shiftToHub) {
          for (let k = 0; k < usedVerts.length; k++) {
            const old = usedVerts[k];
            v.fromBufferAttribute(attr, old).applyMatrix4(relMat);
            v.y -= hubY;
            v.z -= hubZ;
            arr[k * 3] = v.x;
            arr[k * 3 + 1] = v.y;
            arr[k * 3 + 2] = v.z;
          }
        } else if (name === 'normal' && shiftToHub) {
          const nMat = new THREE.Matrix3().getNormalMatrix(relMat);
          for (let k = 0; k < usedVerts.length; k++) {
            const old = usedVerts[k];
            v.fromBufferAttribute(attr, old).applyMatrix3(nMat).normalize();
            arr[k * 3] = v.x;
            arr[k * 3 + 1] = v.y;
            arr[k * 3 + 2] = v.z;
          }
        } else {
          for (let k = 0; k < usedVerts.length; k++) {
            const old = usedVerts[k];
            for (let c = 0; c < itemSize; c++) {
              arr[k * itemSize + c] = attr.array[old * itemSize + c];
            }
          }
        }
        out.setAttribute(name, new THREE.BufferAttribute(arr, itemSize, attr.normalized));
      }

      // Suppress unused local warning while keeping math clear if non-indexed
      void invRel;
      out.setIndex(new THREE.BufferAttribute(newIndices, 1));
      out.computeBoundingBox();
      out.computeBoundingSphere();
      return out;
    };

    cached = {
      bodyGeo: buildCompactGeo(bodyIndices, false),
      bladesGeo: buildCompactGeo(bladeIndices, true),
    };
    heliRotorSplitCache.set(cacheKey, cached);
  }

  // bodyGeo stays in original mesh local space, so preserve mesh & parent transforms intact
  mesh.geometry = cached.bodyGeo;
  mesh.userData.sharedGeometry = true;

  const bladeMesh = new THREE.Mesh(cached.bladesGeo, mesh.material);
  bladeMesh.castShadow = mesh.castShadow;
  bladeMesh.receiveShadow = mesh.receiveShadow;
  bladeMesh.userData.sharedGeometry = true;
  bladeMesh.userData.sharedMaterial = true;
  bladeMesh.name = 'glb_extracted_main_rotor_blades';
  return bladeMesh;
}

export function buildAttackChopper(
  friendly: boolean,
  isPolice = false,
  skipCustomGlb = false,
  ownerPaint?: PaintOption,
  ownerFinish: HullFinish = 'metallic',
  externalStrobeLight?: THREE.PointLight | null,
): ChopperRig {
  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  const hullColor = isPolice
    ? 0x0f172a
    : ownerPaint
      ? new THREE.Color(ownerPaint.primary).getHex()
      : friendly
        ? 0x1e293b
        : 0x18181b;
  const accentColor = isPolice
    ? 0xf8fafc
    : ownerPaint
      ? new THREE.Color(ownerPaint.accent).getHex()
      : friendly
        ? 0xfacc15
        : 0xef4444;
  const laserColor = isPolice ? 0x3b82f6 : friendly ? 0x38bdf8 : 0xff2222;

  const hullMat = new THREE.MeshStandardMaterial({
    color: hullColor,
    roughness: isPolice ? 0.5 : ownerFinish === 'gloss' ? 0.45 : ownerFinish === 'matte' ? 0.8 : 0.52,
    metalness: isPolice ? 0.4 : ownerFinish === 'gloss' ? 0.22 : ownerFinish === 'matte' ? 0.08 : 0.42,
    envMapIntensity: 0.35,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: accentColor,
    emissive: isPolice ? 0x1e3a8a : accentColor,
    emissiveIntensity: isPolice ? 0.2 : 0.35,
    roughness: 0.35,
    metalness: 0.4,
  });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    roughness: 0.12,
    metalness: 0.85,
  });
  const metalMat = new THREE.MeshStandardMaterial({
    color: 0x475569,
    roughness: 0.35,
    metalness: 0.85,
  });

  const hideOnGlb: THREE.Object3D[] = [];

  // Main Apache-style angular fuselage (+Z forward)
  const fuselage = new THREE.Mesh(new THREE.BoxGeometry(1.75, 1.45, 4.8), hullMat);
  fuselage.position.set(0, 0.4, 0.2);
  fuselage.castShadow = true;

  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.95, 2.2, 6), isPolice ? accentMat : hullMat);
  nose.rotation.x = Math.PI / 2;
  nose.position.set(0, 0.25, 3.3);
  nose.castShadow = true;

  const cockpit = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.85, 2.4), glassMat);
  cockpit.position.set(0, 1.05, 1.2);
  cockpit.rotation.x = 0.22;

  hideOnGlb.push(fuselage, nose, cockpit);

  if (isPolice) {
    const sideDoorL = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.85, 1.9), accentMat);
    sideDoorL.position.set(-0.89, 0.42, 0.45);
    const sideDoorR = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.85, 1.9), accentMat);
    sideDoorR.position.set(0.89, 0.42, 0.45);
    bodyGroup.add(sideDoorL, sideDoorR);
    hideOnGlb.push(sideDoorL, sideDoorR);
  }

  // Twin stub weapon wings & rocket pods
  const wing = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.22, 1.15), accentMat);
  wing.position.set(0, 0.25, 0.3);
  wing.castShadow = true;
  hideOnGlb.push(wing);

  [-1.9, 1.9].forEach((wx) => {
    const pod = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 1.6, 10), metalMat);
    pod.rotation.x = Math.PI / 2;
    pod.position.set(wx, 0.05, 0.5);
    const tip = new THREE.Mesh(
      new THREE.CylinderGeometry(0.24, 0.24, 0.18, 10),
      new THREE.MeshBasicMaterial({ color: isPolice ? (wx < 0 ? 0xef4444 : 0x3b82f6) : accentColor }),
    );
    tip.rotation.x = Math.PI / 2;
    tip.position.set(wx, 0.05, 1.32);
    bodyGroup.add(pod, tip);
    hideOnGlb.push(pod, tip);
  });

  // Chin autocannon turret
  const turret = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.15, 1.3, 8), metalMat);
  turret.rotation.x = Math.PI / 2;
  turret.position.set(0, -0.32, 2.8);
  hideOnGlb.push(turret);

  // Tail boom & vertical stabilizer (hidden on GLB so only the sculpted GLB tail shows!)
  const tailBoom = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.65, 4.4), hullMat);
  tailBoom.position.set(0, 0.55, -3.9);
  tailBoom.castShadow = true;
  hideOnGlb.push(tailBoom);

  const tailFin = new THREE.Mesh(new THREE.BoxGeometry(0.22, 1.65, 1.0), accentMat);
  tailFin.position.set(0, 1.25, -5.85);
  tailFin.rotation.x = -0.25;
  // Hide blocky yellow/white/red tail fin plate once GLB loads; keep only spinning black tail rotor!
  hideOnGlb.push(tailFin);

  // Landing skids
  [-0.95, 0.95].forEach((sx) => {
    const skid = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 3.6, 6), metalMat);
    skid.rotation.x = Math.PI / 2;
    skid.position.set(sx, -0.82, 0.4);
    bodyGroup.add(skid);
    hideOnGlb.push(skid);
  });

  // Rotor mast + 4-blade Main Rotor (sized & positioned to merge flush with GLB static blades!)
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.28, 0.85, 8), metalMat);
  mast.position.set(0, 1.55, 0.1);
  hideOnGlb.push(mast);

  const mainRotorRadius = isPolice ? 3.85 : 4.28;
  const mainBladeLen = mainRotorRadius * 1.98;
  const mainHubY = isPolice ? 1.69 : 1.8;
  const mainHubZ = isPolice ? 0.23 : -0.22;
  const mainRotor = new THREE.Group();
  mainRotor.position.set(0, mainHubY, mainHubZ);
  const bladeMat = new THREE.MeshStandardMaterial({
    color: 0x11161f,
    roughness: 0.36,
    metalness: 0.68,
    transparent: true,
    opacity: 0.86,
  });
  const blade1 = new THREE.Mesh(new THREE.BoxGeometry(mainBladeLen, 0.032, 0.26), bladeMat);
  const blade2 = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.032, mainBladeLen), bladeMat);
  const rotorDisc = new THREE.Mesh(
    new THREE.CircleGeometry(mainRotorRadius, 40),
    new THREE.MeshBasicMaterial({
      map: getRotorBlurTex(true),
      transparent: true,
      opacity: 0.56,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  rotorDisc.rotation.x = -Math.PI / 2;
  rotorDisc.position.y = 0.012;
  const rotorHubCollar = new THREE.Mesh(
    new THREE.CylinderGeometry(0.29, 0.29, 0.14, 16),
    metalMat,
  );
  rotorHubCollar.visible = false;
  mainRotor.add(blade1, blade2, rotorDisc, rotorHubCollar);

  // Tail Rotor seated directly on the tail fin rotor hub (NOT floating above the tail!)
  const tailRotor = new THREE.Group();
  tailRotor.position.set(isPolice ? 0.2 : 0.16, isPolice ? 1.21 : 1.25, isPolice ? -5.31 : -5.5);
  const tBlade1 = new THREE.Mesh(new THREE.BoxGeometry(0.032, 1.24, 0.13), bladeMat);
  const tBlade2 = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.13, 1.24), bladeMat);
  const tBlurDisc = new THREE.Mesh(
    new THREE.CircleGeometry(0.65, 24),
    new THREE.MeshBasicMaterial({
      map: getRotorBlurTex(false),
      transparent: true,
      opacity: 0.56,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  tBlurDisc.rotation.y = Math.PI / 2;
  tailRotor.add(tBlade1, tBlade2, tBlurDisc);

  // Under-chin Volumetric Targeting Laser (narrow at emitter z=0, soft feathered halo toward +Z target)
  const laserBeam = createVolumetricTargetingLaser(0.08, 0.16, laserColor);
  laserBeam.position.set(0, -0.35, 3.0);
  laserBeam.visible = false;
  laserBeam.userData.excludeFromBounds = true;

  const muzzleFlash = new THREE.Mesh(
    new THREE.SphereGeometry(0.55, 8, 8),
    new THREE.MeshBasicMaterial({ color: 0xfef08a }),
  );
  muzzleFlash.position.set(0, -0.32, 3.55);
  muzzleFlash.visible = false;

  bodyGroup.add(
    fuselage,
    nose,
    cockpit,
    wing,
    turret,
    tailBoom,
    tailFin,
    mast,
    mainRotor,
    tailRotor,
    laserBeam,
    muzzleFlash,
  );

  let redBeaconMat: THREE.MeshBasicMaterial | undefined;
  let blueBeaconMat: THREE.MeshBasicMaterial | undefined;
  let policeLight: THREE.PointLight | undefined;
  let searchCone: THREE.Mesh | undefined;
  let strobeRig: PoliceStrobeRig | undefined;

  if (isPolice) {
    // Primitive fallback beacons (hidden automatically when sculpted police GLB loads!)
    redBeaconMat = new THREE.MeshBasicMaterial({ color: 0xff1e3a });
    blueBeaconMat = new THREE.MeshBasicMaterial({ color: 0x2563eb });

    const lightBarRack = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.14, 0.32), metalMat);
    lightBarRack.position.set(0, 1.24, -0.65);
    const redPod = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.22, 0.34), redBeaconMat);
    redPod.position.set(-0.42, 1.32, -0.65);
    const bluePod = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.22, 0.34), blueBeaconMat);
    bluePod.position.set(0.42, 1.32, -0.65);

    const chinRed = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 8), redBeaconMat);
    chinRed.position.set(-0.55, -0.45, 2.2);
    const chinBlue = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 8), blueBeaconMat);
    chinBlue.position.set(0.55, -0.45, 2.2);

    const searchHousing = new THREE.Mesh(
      new THREE.CylinderGeometry(0.24, 0.3, 0.45, 10),
      metalMat,
    );
    searchHousing.rotation.x = Math.PI / 2;
    searchHousing.position.set(0, -0.65, 2.5);
    const searchLens = new THREE.Mesh(
      new THREE.SphereGeometry(0.22, 8, 8),
      new THREE.MeshBasicMaterial({ color: 0xe0f2fe }),
    );
    searchLens.position.set(0, -0.65, 2.74);

    // Hide all chunky primitive boxes & flat white cylinder once the real police GLB loads
    hideOnGlb.push(lightBarRack, redPod, bluePod, chinRed, chinBlue, searchHousing, searchLens);

    // Soft feathered volumetric searchlight beam (narrow lens at z=0, fades smoothly out before z=1)
    searchCone = createVolumetricSearchCone(0.16, 3.2, 0xdbeafe);
    searchCone.position.set(0, -0.58, 2.78);
    searchCone.userData.excludeFromBounds = true;

    const searchFlareMat = new THREE.SpriteMaterial({
      color: 0xe0f2fe,
      map: getOpticalFlareCoreTex(),
      transparent: true,
      opacity: 0.78,
      blending: THREE.AdditiveBlending,
      depthTest: true,
      depthWrite: false,
      toneMapped: false,
    });
    const searchFlare = new THREE.Sprite(searchFlareMat);
    searchFlare.position.set(0, -0.58, 2.86);
    searchFlare.scale.set(0.95, 0.95, 1);
    searchFlare.renderOrder = 14;

    const hasExternalLight = externalStrobeLight !== undefined;
    if (hasExternalLight) {
      policeLight = externalStrobeLight ?? undefined;
    } else {
      policeLight = new THREE.PointLight(0x3b82f6, 1.2, 10, 1.8);
      policeLight.castShadow = false;
      policeLight.position.set(0, -0.9, 1.4);
    }

    // AAA optical strobe flares mounted right on the real GLB lightbar/wingtips/tail tip
    strobeRig = createPoliceStrobeRig(
      bodyGroup,
      [
        { x: -0.32, y: 1.44, z: -0.58, coreSize: 1.35, streakW: 4.2, streakH: 0.85 },
        { x: -2.72, y: 0.12, z: 0.42, coreSize: 0.85, streakW: 2.2, streakH: 0.45 },
      ],
      [
        { x: 0.32, y: 1.44, z: -0.58, coreSize: 1.35, streakW: 4.2, streakH: 0.85 },
        { x: 2.72, y: 0.12, z: 0.42, coreSize: 0.85, streakW: 2.2, streakH: 0.45 },
      ],
      [{ x: 0, y: 2.22, z: -5.28, coreSize: 0.95 }],
      policeLight,
      1.2,
      Math.random() * 0.6,
    );

    bodyGroup.add(
      lightBarRack,
      redPod,
      bluePod,
      chinRed,
      chinBlue,
      searchHousing,
      searchLens,
      searchFlare,
      searchCone,
    );
    if (!hasExternalLight && policeLight) {
      bodyGroup.add(policeLight);
    }
  }

  // Live GPU paint + finish controller (used for Player 1, Player 2, NPCs & Garage showcase)
  let currentChopperFinish: HullFinish = ownerFinish;
  const paintUniform = {
    value: new THREE.Color(ownerPaint?.primary ?? (friendly ? '#2563eb' : '#b91c1c')),
  };
  const strengthUniform = { value: !isPolice && ownerPaint ? 1.0 : 0.0 };
  const finishUniform = { value: finishToModeNumber(currentChopperFinish) };
  const glbPhysicalMats: THREE.MeshPhysicalMaterial[] = [];

  const setPaint = (paint: PaintOption) => {
    if (isPolice) return;
    paintUniform.value.set(paint.primary);
    strengthUniform.value = 1.0;
    hullMat.color.set(paint.primary);
    accentMat.color.set(paint.accent);
    accentMat.emissive.set(paint.accent);
  };

  const setFinish = (finish: HullFinish) => {
    if (isPolice) return;
    currentChopperFinish = finish;
    finishUniform.value = finishToModeNumber(finish);
    hullMat.roughness = finish === 'gloss' ? 0.16 : finish === 'matte' ? 0.88 : 0.34;
    hullMat.metalness = finish === 'gloss' ? 0.3 : finish === 'matte' ? 0.12 : 0.72;
    for (const mat of glbPhysicalMats) {
      applyFinishToPhysicalMat(mat, finish);
      mat.needsUpdate = true;
    }
  };

  if (!skipCustomGlb) {
    attachGlbToRig(
      root,
      bodyGroup,
      isPolice ? '/3d/police_gunship_spec/base_basic_pbr.glb' : '/3d/gunship_spec/base_basic_pbr.glb',
      isPolice ? [] : ['/3d/gunship_spec/texture_emissive.png', '/3d/GUNSHIP SPEC/texture_emissive.png'],
      {
        targetLength: 10.0,
        centerY: true,
        offsetY: 0.55,
        offsetZ: -0.75,
        yaw: 0,
        emissiveIntensity: 1.4,
        hideObjects: hideOnGlb,
        paintConfig: isPolice
          ? undefined
          : {
              paintUniform,
              strengthUniform,
              finishUniform,
              getFinish: () => currentChopperFinish,
              physicalMats: glbPhysicalMats,
              recolorSource: 'blue',
            },
        onPlaced: ({ minZ, modelRoot }) => {
          // Exact measured GLB mast hub & tail rotor hub coordinates
          mainRotor.position.set(0, mainHubY, mainHubZ);
          tailRotor.position.set(
            isPolice ? 0.2 : 0.16,
            isPolice ? 1.21 : 1.25,
            minZ + (isPolice ? 0.44 : 0.25),
          );
          const extractedBlades = extractHeliMainRotorBlades(
            isPolice ? 'police_gunship_spec_blades_v1' : 'gunship_spec_blades_v1',
            modelRoot,
            mainHubY,
            mainHubZ,
            0.11,
            0.28,
          );
          if (extractedBlades) {
            blade1.visible = false;
            blade2.visible = false;
            rotorHubCollar.visible = true;
            mainRotor.add(extractedBlades);
          }
        },
      },
    );
  } else {
    mainRotor.visible = false;
    tailRotor.visible = false;
    root.userData.hideOnSpaceGlb = [...hideOnGlb, mainRotor, tailRotor];
  }

  // True-to-life combat gunship proportions relative to racers (~15.5m attack / ~14.8m SWAT gunship)
  root.scale.setScalar(isPolice ? 1.48 : 1.55);

  return {
    root,
    bodyGroup,
    mainRotor,
    tailRotor,
    laserBeam,
    laserColor,
    muzzleFlash,
    isPolice,
    isHelicopter: true,
    redBeaconMat,
    blueBeaconMat,
    policeLight,
    searchCone,
    strobeRig,
    setPaint: isPolice ? undefined : setPaint,
    setFinish: isPolice ? undefined : setFinish,
  };
}

function buildLunarDropship(
  friendly: boolean,
  isPolice = false,
  ownerPaint?: PaintOption,
  ownerFinish: HullFinish = 'metallic',
  externalStrobeLight?: THREE.PointLight | null,
): ChopperRig {
  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  const hullColor = isPolice
    ? 0x0f172a
    : ownerPaint
      ? new THREE.Color(ownerPaint.primary).getHex()
      : friendly
        ? 0xe2e8f0
        : 0x94a3b8;
  const trimColor = isPolice
    ? 0xf8fafc
    : ownerPaint
      ? new THREE.Color(ownerPaint.accent).getHex()
      : friendly
        ? 0x38bdf8
        : 0xef4444;
  const ionColor = isPolice ? 0x3b82f6 : friendly ? 0x22d3ee : 0xf97316;
  const laserColor = isPolice ? 0x3b82f6 : friendly ? 0x38bdf8 : 0xff2222;

  const hullMat = new THREE.MeshStandardMaterial({ color: hullColor, roughness: 0.28, metalness: 0.72 });
  const darkTileMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.55, metalness: 0.65 });
  const trimMat = new THREE.MeshStandardMaterial({
    color: trimColor,
    emissive: isPolice ? 0x1e3a8a : trimColor,
    emissiveIntensity: 0.35,
    roughness: 0.32,
  });
  const goldCanopyMat = new THREE.MeshStandardMaterial({
    color: 0xfbbf24,
    emissive: 0xb45309,
    emissiveIntensity: 0.28,
    roughness: 0.14,
    metalness: 0.88,
  });
  const ionMat = new THREE.MeshBasicMaterial({ color: ionColor });

  // Orbital Dropship faceted shuttle fuselage (+Z forward)
  const hideOnGlb: THREE.Object3D[] = [];
  const mainHull = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.35, 5.4), hullMat);
  mainHull.position.set(0, 0.35, -0.1);
  mainHull.castShadow = true;

  const heatShield = new THREE.Mesh(new THREE.BoxGeometry(2.35, 0.28, 5.6), darkTileMat);
  heatShield.position.set(0, -0.36, -0.05);

  const shuttleNose = new THREE.Mesh(new THREE.ConeGeometry(1.15, 2.5, 6), hullMat);
  shuttleNose.rotation.x = Math.PI / 2;
  shuttleNose.scale.set(1.0, 0.72, 1.0);
  shuttleNose.position.set(0, 0.2, 3.6);

  const cockpitDome = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.75, 2.2), goldCanopyMat);
  cockpitDome.position.set(0, 1.05, 1.55);
  cockpitDome.rotation.x = 0.24;

  hideOnGlb.push(mainHull, heatShield, shuttleNose, cockpitDome);

  // Swept delta wings & canted vertical stabilizers
  [-1, 1].forEach((side) => {
    const wing = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.18, 2.9), hullMat);
    wing.position.set(side * 2.1, 0.1, -0.8);
    wing.rotation.y = -side * 0.42;
    wing.castShadow = true;

    const wingEdge = new THREE.Mesh(new THREE.BoxGeometry(2.45, 0.2, 0.35), trimMat);
    wingEdge.position.set(side * 2.1, 0.1, 0.52);
    wingEdge.rotation.y = -side * 0.42;

    const tailFin = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.65, 1.45), trimMat);
    tailFin.position.set(side * 1.45, 1.15, -2.25);
    tailFin.rotation.z = -side * 0.28;
    tailFin.rotation.x = -0.22;

    const skid = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 3.4, 6), darkTileMat);
    skid.rotation.x = Math.PI / 2;
    skid.position.set(side * 1.05, -0.82, 0.2);

    bodyGroup.add(wing, wingEdge, tailFin, skid);
    hideOnGlb.push(wing, wingEdge, tailFin, skid);
  });

  // Twin rear/wing ion thruster nacelles (no helicopter rotors on lunar spacecraft)
  const mainRotor = new THREE.Group();
  mainRotor.position.set(0, 0.28, -2.85);
  const tailRotor = new THREE.Group();
  tailRotor.position.set(0, 0.28, -2.85);

  [-1.35, 1.35].forEach((nx) => {
    const pod = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.52, 2.3, 12), darkTileMat);
    pod.rotation.x = Math.PI / 2;
    pod.position.set(nx, 0.28, -2.0);
    const glow = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.22, 0.35, 12), ionMat);
    glow.rotation.x = Math.PI / 2;
    glow.position.set(nx, 0.28, -3.15);
    bodyGroup.add(pod, glow);
    hideOnGlb.push(pod, glow);

    const ionRing = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.06, 6, 12), ionMat);
    ionRing.position.set(nx, 0, -0.28);
    mainRotor.add(ionRing);
  });

  // Top pulse beacon ring so rotor animations look sleek on shuttle
  const haloRing = new THREE.Mesh(
    new THREE.RingGeometry(0.95, 1.15, 16),
    new THREE.MeshBasicMaterial({ color: ionColor, transparent: true, opacity: 0.22, side: THREE.DoubleSide }),
  );
  haloRing.rotation.x = -Math.PI / 2;
  haloRing.position.set(0, 1.6, 2.2);
  mainRotor.add(haloRing);
  hideOnGlb.push(mainRotor, tailRotor);

  const laserBeam = createVolumetricTargetingLaser(0.09, 0.18, laserColor);
  laserBeam.position.set(0, -0.45, 3.6);
  laserBeam.visible = false;
  laserBeam.userData.excludeFromBounds = true;

  const muzzleFlash = new THREE.Mesh(
    new THREE.SphereGeometry(0.6, 8, 8),
    new THREE.MeshBasicMaterial({ color: 0x38bdf8 }),
  );
  muzzleFlash.position.set(0, -0.4, 4.2);
  muzzleFlash.visible = false;

  bodyGroup.add(mainHull, heatShield, shuttleNose, cockpitDome, mainRotor, tailRotor, laserBeam, muzzleFlash);

  let redBeaconMat: THREE.MeshBasicMaterial | undefined;
  let blueBeaconMat: THREE.MeshBasicMaterial | undefined;
  let policeLight: THREE.PointLight | undefined;
  let searchCone: THREE.Mesh | undefined;
  let strobeRig: PoliceStrobeRig | undefined;

  if (isPolice) {
    redBeaconMat = new THREE.MeshBasicMaterial({ color: 0xff1e3a });
    blueBeaconMat = new THREE.MeshBasicMaterial({ color: 0x2563eb });
    const barRack = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.16, 0.34), darkTileMat);
    barRack.position.set(0, 1.35, -0.4);
    const redPod = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.22, 0.36), redBeaconMat);
    redPod.position.set(-0.44, 1.44, -0.4);
    const bluePod = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.22, 0.36), blueBeaconMat);
    bluePod.position.set(0.44, 1.44, -0.4);
    hideOnGlb.push(barRack, redPod, bluePod);

    searchCone = createVolumetricSearchCone(0.2, 3.4, 0xdbeafe);
    searchCone.position.set(0, -0.65, 3.0);
    searchCone.userData.excludeFromBounds = true;
    const hasExternalLight = externalStrobeLight !== undefined;
    if (hasExternalLight) {
      policeLight = externalStrobeLight ?? undefined;
    } else {
      policeLight = new THREE.PointLight(0x3b82f6, 1.1, 10, 1.8);
      policeLight.castShadow = false;
      policeLight.position.set(0, -1.2, 2.0);
    }
    strobeRig = createPoliceStrobeRig(
      bodyGroup,
      [{ x: -0.45, y: 1.42, z: -0.35, coreSize: 1.3, streakW: 3.8, streakH: 0.78 }],
      [{ x: 0.45, y: 1.42, z: -0.35, coreSize: 1.3, streakW: 3.8, streakH: 0.78 }],
      [{ x: 0, y: 1.5, z: -2.2, coreSize: 0.85 }],
      policeLight,
      1.1,
      0.2,
    );
    bodyGroup.add(barRack, redPod, bluePod, searchCone);
    if (!hasExternalLight && policeLight) {
      bodyGroup.add(policeLight);
    }
  }

  let currentFinish: HullFinish = ownerFinish;
  const paintUniform = {
    value: new THREE.Color(ownerPaint?.primary ?? (friendly ? '#e2e8f0' : '#94a3b8')),
  };
  const strengthUniform = { value: !isPolice && ownerPaint ? 1.0 : 0.0 };
  const finishUniform = { value: finishToModeNumber(currentFinish) };
  const glbPhysicalMats: THREE.MeshPhysicalMaterial[] = [];

  const setPaint = (paint: PaintOption) => {
    if (isPolice) return;
    paintUniform.value.set(paint.primary);
    strengthUniform.value = 1.0;
    hullMat.color.set(paint.primary);
    trimMat.color.set(paint.accent);
    trimMat.emissive.set(paint.accent);
  };

  const setFinish = (finish: HullFinish) => {
    if (isPolice) return;
    currentFinish = finish;
    finishUniform.value = finishToModeNumber(finish);
    hullMat.roughness = finish === 'gloss' ? 0.16 : finish === 'matte' ? 0.88 : 0.28;
    hullMat.metalness = finish === 'gloss' ? 0.3 : finish === 'matte' ? 0.12 : 0.72;
    for (const mat of glbPhysicalMats) {
      applyFinishToPhysicalMat(mat, finish);
      mat.needsUpdate = true;
    }
  };

  attachGlbToRig(root, bodyGroup, '/3d/orbital_dropship_spec/base_basic_pbr.glb', [], {
    targetLength: 7.8,
    centerY: true,
    offsetY: 0.35,
    offsetZ: 0.4,
    yaw: 0,
    emissiveIntensity: 1.4,
    hideObjects: hideOnGlb,
    paintConfig: isPolice
      ? undefined
      : {
          paintUniform,
          strengthUniform,
          finishUniform,
          getFinish: () => currentFinish,
          physicalMats: glbPhysicalMats,
          recolorSource: 'blue',
        },
  });

  // True-to-life orbital troop/cargo dropship proportions relative to racers (~15.2m long)
  root.scale.setScalar(1.95);

  return {
    root,
    bodyGroup,
    mainRotor,
    tailRotor,
    laserBeam,
    laserColor,
    muzzleFlash,
    isPolice,
    isHelicopter: false,
    redBeaconMat,
    blueBeaconMat,
    policeLight,
    searchCone,
    strobeRig,
    setPaint: isPolice ? undefined : setPaint,
    setFinish: isPolice ? undefined : setFinish,
  };
}

function buildMarsTiltJet(
  friendly: boolean,
  isPolice = false,
  ownerPaint?: PaintOption,
  ownerFinish: HullFinish = 'metallic',
  externalStrobeLight?: THREE.PointLight | null,
): ChopperRig {
  const rig = buildAttackChopper(friendly, isPolice, true, ownerPaint, ownerFinish, externalStrobeLight);
  rig.isHelicopter = false;
  rig.mainRotor.visible = false;
  rig.tailRotor.visible = false;
  rig.bodyGroup.remove(rig.mainRotor, rig.tailRotor);
  const hideOnGlb: THREE.Object3D[] = [
    ...((rig.root.userData.hideOnSpaceGlb as THREE.Object3D[] | undefined) ?? []),
  ];
  // Tint body hull and add twin heavy armored tilt-nacelle pods on wingtips
  const nacelleMat = new THREE.MeshStandardMaterial({
    color: isPolice ? 0x1e293b : ownerPaint ? new THREE.Color(ownerPaint.primary).getHex() : 0x7f1d1d,
    roughness: isPolice ? 0.42 : ownerFinish === 'gloss' ? 0.16 : ownerFinish === 'matte' ? 0.88 : 0.42,
    metalness: isPolice ? 0.65 : ownerFinish === 'gloss' ? 0.3 : ownerFinish === 'matte' ? 0.12 : 0.65,
  });
  const glowMat = new THREE.MeshBasicMaterial({ color: isPolice ? 0x3b82f6 : 0xf97316 });
  [-2.35, 2.35].forEach((nx) => {
    const shroud = new THREE.Mesh(new THREE.CylinderGeometry(0.58, 0.62, 1.35, 12), nacelleMat);
    shroud.position.set(nx, 0.55, 0.35);
    shroud.rotation.x = 0.25;
    const intake = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.16, 12), glowMat);
    intake.position.set(nx, 1.18, 0.52);
    intake.rotation.x = 0.25;
    rig.bodyGroup.add(shroud, intake);
    hideOnGlb.push(shroud, intake);
  });

  let currentFinish: HullFinish = ownerFinish;
  const paintUniform = {
    value: new THREE.Color(ownerPaint?.primary ?? (friendly ? '#2563eb' : '#b91c1c')),
  };
  const strengthUniform = { value: !isPolice && ownerPaint ? 1.0 : 0.0 };
  const finishUniform = { value: finishToModeNumber(currentFinish) };
  const glbPhysicalMats: THREE.MeshPhysicalMaterial[] = [];

  if (!isPolice) {
    rig.setPaint = (paint: PaintOption) => {
      paintUniform.value.set(paint.primary);
      strengthUniform.value = 1.0;
      nacelleMat.color.set(paint.primary);
    };
    rig.setFinish = (finish: HullFinish) => {
      currentFinish = finish;
      finishUniform.value = finishToModeNumber(finish);
      nacelleMat.roughness = finish === 'gloss' ? 0.16 : finish === 'matte' ? 0.88 : 0.42;
      nacelleMat.metalness = finish === 'gloss' ? 0.3 : finish === 'matte' ? 0.12 : 0.65;
      for (const mat of glbPhysicalMats) {
        applyFinishToPhysicalMat(mat, finish);
        mat.needsUpdate = true;
      }
    };
  }

  // Space/Mars tilt-jet uses no helicopter top/tail rotors
  attachGlbToRig(
    rig.root,
    rig.bodyGroup,
    '/3d/mars_tiltjet_spec/base_basic_pbr.glb',
    ['/3d/mars_tiltjet_spec/texture_emissive.png', '/3d/MARS TILT-JET SPEC/texture_emissive.png'],
    {
      targetLength: 8.6,
      centerY: true,
      offsetY: 0.45,
      offsetZ: -0.2,
      yaw: 0,
      emissiveIntensity: 1.45,
      hideObjects: hideOnGlb,
      paintConfig: isPolice
        ? undefined
        : {
            paintUniform,
            strengthUniform,
            finishUniform,
            getFinish: () => currentFinish,
            physicalMats: glbPhysicalMats,
            recolorSource: 'blue',
          },
    },
  );
  // Override base chopper scale with true heavy VTOL tilt-jet proportions (~15.9m long)
  rig.root.scale.setScalar(1.85);
  return rig;
}

export function buildPlanetAirUnit(
  biome: PlanetBiomeTheme,
  friendly: boolean,
  isPolice = false,
  ownerPaint?: PaintOption,
  ownerFinish: HullFinish = 'metallic',
  externalStrobeLight?: THREE.PointLight | null,
): ChopperRig {
  if (biome === 'luna') {
    return buildLunarDropship(friendly, isPolice, ownerPaint, ownerFinish, externalStrobeLight);
  }
  if (biome === 'mars') {
    return buildMarsTiltJet(friendly, isPolice, ownerPaint, ownerFinish, externalStrobeLight);
  }
  return buildAttackChopper(friendly, isPolice, false, ownerPaint, ownerFinish, externalStrobeLight);
}

export function buildHeavySiegeMissileMesh(isClusterCarrier = false): THREE.Group {
  const g = new THREE.Group();
  const bodyColor = isClusterCarrier ? 0xf59e0b : 0xe2e8f0;
  const coneColor = isClusterCarrier ? 0xd97706 : 0xdc2626;

  const body = new THREE.Mesh(
    new THREE.CylinderGeometry(0.32, 0.36, 2.7, 12),
    new THREE.MeshStandardMaterial({ color: bodyColor, metalness: 0.72, roughness: 0.25 }),
  );
  body.rotation.x = Math.PI / 2;

  const stripe = new THREE.Mesh(
    new THREE.CylinderGeometry(0.37, 0.37, 0.42, 12),
    new THREE.MeshBasicMaterial({ color: isClusterCarrier ? 0xfef08a : 0xef4444 }),
  );
  stripe.rotation.x = Math.PI / 2;
  stripe.position.z = 0.55;

  const cone = new THREE.Mesh(
    new THREE.ConeGeometry(0.38, 0.85, 12),
    new THREE.MeshStandardMaterial({
      color: coneColor,
      emissive: coneColor,
      emissiveIntensity: 1.4,
      roughness: 0.25,
    }),
  );
  cone.rotation.x = Math.PI / 2;
  cone.position.z = 1.75;

  const finMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.8, roughness: 0.35 });
  for (let i = 0; i < 4; i++) {
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.78, 0.55), finMat);
    fin.position.z = -1.0;
    fin.rotation.z = (i * Math.PI) / 2;
    g.add(fin);
  }

  const nozzle = new THREE.Mesh(
    new THREE.SphereGeometry(0.48, 10, 10),
    new THREE.MeshBasicMaterial({ color: isClusterCarrier ? 0xfef08a : 0xf97316 }),
  );
  nozzle.position.z = -1.42;

  g.add(body, stripe, cone, nozzle);
  return g;
}

export function buildTargetZoneMesh(
  radius: number,
  colorHex = 0xff2233,
): {
  group: THREE.Group;
  outerMat: THREE.MeshBasicMaterial;
  innerRing: THREE.Mesh;
  innerMat: THREE.MeshBasicMaterial;
  fillMat: THREE.MeshBasicMaterial;
} {
  const group = new THREE.Group();

  const outerGeo = new THREE.RingGeometry(radius * 0.86, radius, 28);
  outerGeo.rotateX(-Math.PI / 2);
  const outerMat = new THREE.MeshBasicMaterial({
    color: colorHex,
    transparent: true,
    opacity: 0.88,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const outerRing = new THREE.Mesh(outerGeo, outerMat);
  outerRing.position.y = 0.08;

  const innerGeo = new THREE.RingGeometry(radius * 0.72, radius * 0.84, 24);
  innerGeo.rotateX(-Math.PI / 2);
  const innerMat = new THREE.MeshBasicMaterial({
    color: 0xfacc15,
    transparent: true,
    opacity: 0.92,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const innerRing = new THREE.Mesh(innerGeo, innerMat);
  innerRing.position.y = 0.1;

  const fillGeo = new THREE.CircleGeometry(radius * 0.86, 24);
  fillGeo.rotateX(-Math.PI / 2);
  const fillMat = new THREE.MeshBasicMaterial({
    color: colorHex,
    transparent: true,
    opacity: 0.22,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const fill = new THREE.Mesh(fillGeo, fillMat);
  fill.position.y = 0.06;

  group.add(fill, outerRing, innerRing);
  return { group, outerMat, innerRing, innerMat, fillMat };
}

export function buildMlrsArtilleryRig(biome: PlanetBiomeTheme = 'terra'): MlrsRig {
  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);
  const hideOnGlb: THREE.Object3D[] = [];

  const hullColor = biome === 'kronos' ? 0x2e1f4d : biome === 'luna' ? 0xcbd5e1 : biome === 'mars' ? 0x7c2d12 : 0x364134;
  const armorMat = new THREE.MeshStandardMaterial({ color: hullColor, roughness: 0.48, metalness: 0.52 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x1e242b, roughness: 0.68, metalness: 0.55 });
  const steelMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.34, metalness: 0.82 });
  const glassMat = new THREE.MeshStandardMaterial({
    color: biome === 'kronos' ? 0x38bdf8 : biome === 'luna' ? 0xfbbf24 : 0x0ea5e9,
    emissive: biome === 'luna' ? 0xb45309 : 0x0284c7,
    emissiveIntensity: 0.65,
  });

  // Lower crawler tracks + 6 road wheels per side (bottom flush at y=0)
  [-1.38, 1.38].forEach((sx) => {
    const trackPod = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.88, 6.2), darkMat);
    trackPod.position.set(sx, 0.48, 0);
    trackPod.castShadow = true;
    const skirt = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.28, 6.35), armorMat);
    skirt.position.set(sx, 0.92, 0);
    bodyGroup.add(trackPod, skirt);
    hideOnGlb.push(trackPod, skirt);

    for (let i = 0; i < 6; i++) {
      const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.72, 12), steelMat);
      wheel.rotation.z = Math.PI / 2;
      wheel.position.set(sx, 0.38, -2.35 + i * 0.94);
      bodyGroup.add(wheel);
      hideOnGlb.push(wheel);
    }
  });

  // Main armored hull
  const hull = new THREE.Mesh(new THREE.BoxGeometry(2.35, 1.05, 6.0), armorMat);
  hull.position.set(0, 1.25, 0);
  hull.castShadow = true;
  bodyGroup.add(hull);
  hideOnGlb.push(hull);

  // Armored forward cab + viewport slit
  const cab = new THREE.Mesh(new THREE.BoxGeometry(2.25, 1.15, 2.0), armorMat);
  cab.position.set(0, 2.05, 1.85);
  cab.castShadow = true;
  const visor = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.28, 0.14), glassMat);
  visor.position.set(0, 2.25, 2.86);
  const cabBeacon = new THREE.Mesh(
    new THREE.CylinderGeometry(0.18, 0.22, 0.22, 10),
    new THREE.MeshBasicMaterial({ color: biome === 'luna' ? 0x38bdf8 : 0xf59e0b }),
  );
  cabBeacon.position.set(0, 2.74, 2.2);
  bodyGroup.add(cab, visor, cabBeacon);
  hideOnGlb.push(cab, visor, cabBeacon);

  // Rotating turret + elevating 12-tube rocket pod (procedural fallback; hidden when static GLB loads)
  const turretYaw = new THREE.Group();
  turretYaw.position.set(0, 1.82, -1.15);
  root.add(turretYaw);

  const ringBase = new THREE.Mesh(new THREE.CylinderGeometry(1.05, 1.15, 0.36, 14), darkMat);
  ringBase.position.y = 0.18;
  turretYaw.add(ringBase);
  hideOnGlb.push(ringBase);

  const podPitch = new THREE.Group();
  podPitch.position.set(0, 0.72, 0);
  turretYaw.add(podPitch);

  const podCage = new THREE.Mesh(new THREE.BoxGeometry(2.15, 1.35, 3.65), armorMat);
  podCage.castShadow = true;
  podPitch.add(podCage);
  hideOnGlb.push(podCage);

  const tubeMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.78, roughness: 0.3 });
  const warheadMat = new THREE.MeshStandardMaterial({
    color: biome === 'luna' ? 0x38bdf8 : 0xef4444,
    emissive: biome === 'luna' ? 0x0284c7 : 0x991b1b,
    emissiveIntensity: 0.5,
  });
  for (let row = 0; row < 3; row++) {
    for (let col = 0; col < 4; col++) {
      const tx = -0.68 + col * 0.45;
      const ty = -0.36 + row * 0.36;
      const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 3.85, 8), tubeMat);
      tube.rotation.x = Math.PI / 2;
      tube.position.set(tx, ty, 0.05);
      const tip = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.25, 8), warheadMat);
      tip.rotation.x = Math.PI / 2;
      tip.position.set(tx, ty, 2.02);
      podPitch.add(tube, tip);
      hideOnGlb.push(tube, tip);
    }
  }

  const muzzleGlow = new THREE.Mesh(
    new THREE.SphereGeometry(0.95, 10, 10),
    new THREE.MeshBasicMaterial({ color: 0xfef08a, transparent: true, opacity: 0.9 }),
  );
  muzzleGlow.position.set(0, 0, 2.35);
  muzzleGlow.visible = false;
  podPitch.add(muzzleGlow);

  root.userData.glbReady = false;
  attachGlbToRig(
    root,
    bodyGroup,
    '/3d/mlrs_rocket_launcher_spec/base_basic_pbr.glb',
    ['/3d/mlrs_rocket_launcher_spec/texture_emissive.png', '/3d/MLRS ROCKET_LAUNCHER_SPEC/texture_emissive.png'],
    {
      targetLength: 6.35,
      offsetY: 0.0,
      yaw: 0,
      emissiveIntensity: 1.45,
      hideObjects: hideOnGlb,
      onPlaced: () => {
        // Static GLB includes its own elevated launcher pod — keep procedural turret hidden and locked at 0
        root.userData.glbReady = true;
        turretYaw.position.set(0, 0, 0);
        turretYaw.rotation.set(0, 0, 0);
        podPitch.position.set(0, 0, 0);
        podPitch.rotation.set(0, 0, 0);
        // Pin muzzle flash & projectile origin directly to the GLB rocket pod front face
        muzzleGlow.position.set(0, 3.05, 0.45);
      },
    },
  );

  // True heavy armored MLRS artillery carrier proportions relative to racers (~9.8m long)
  root.scale.setScalar(1.55);

  return { root, turretYaw, podPitch, muzzleGlow };
}

export function buildStrikeDroneRig(biome: PlanetBiomeTheme = 'terra'): StrikeDroneRig {
  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  const carbonMat = new THREE.MeshStandardMaterial({
    color: biome === 'kronos' ? 0x2b1647 : biome === 'luna' ? 0xe2e8f0 : biome === 'mars' ? 0x450a0a : 0x111827,
    roughness: 0.32,
    metalness: 0.78,
  });
  const armorMat = new THREE.MeshStandardMaterial({
    color: biome === 'luna' ? 0x475569 : biome === 'mars' ? 0x7f1d1d : 0x334155,
    roughness: 0.38,
    metalness: 0.7,
  });
  const statusLedMat = new THREE.MeshBasicMaterial({ color: biome === 'luna' ? 0x38bdf8 : 0xff2233 });
  const bladeMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.35, metalness: 0.65 });

  // Central stealth diamond hull
  const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.75, 0), carbonMat);
  core.scale.set(1.25, 0.55, 1.45);
  core.castShadow = true;

  // Underslung high-explosive warhead charge
  const warhead = new THREE.Mesh(new THREE.ConeGeometry(0.38, 1.25, 8), armorMat);
  warhead.rotation.x = Math.PI;
  warhead.position.set(0, -0.58, 0.1);
  const eyeLed = new THREE.Mesh(new THREE.SphereGeometry(0.24, 8, 8), statusLedMat);
  eyeLed.position.set(0, -0.08, 0.85);
  bodyGroup.add(core, warhead, eyeLed);

  const rotors: THREE.Group[] = [];
  const armOffsets: Array<[number, number]> = [
    [-1.15, 1.05],
    [1.15, 1.05],
    [-1.15, -1.05],
    [1.15, -1.05],
  ];

  armOffsets.forEach(([ax, az]) => {
    addTubeSegment(bodyGroup, 0, 0.04, 0, ax, 0.12, az, 0.075, armorMat, 6);

    const motor = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.18, 0.24, 8), carbonMat);
    motor.position.set(ax, 0.18, az);
    bodyGroup.add(motor);

    const rotor = new THREE.Group();
    rotor.position.set(ax, 0.34, az);
    const b1 = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.025, 0.12), bladeMat);
    const b2 = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.025, 1.15), bladeMat);
    const disc = new THREE.Mesh(
      new THREE.RingGeometry(0.18, 0.62, 16),
      new THREE.MeshBasicMaterial({
        color: 0xff3b30,
        transparent: true,
        opacity: 0.26,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    disc.rotation.x = -Math.PI / 2;
    rotor.add(b1, b2, disc);
    bodyGroup.add(rotor);
    rotors.push(rotor);
  });

  // Crimson Volumetric Laser Targeter pointing along +Z (scaled dynamically via lookAt)
  const laserBeam = createVolumetricTargetingLaser(0.065, 0.13, 0xff1e3a);
  laserBeam.position.set(0, -0.35, 0.45);
  bodyGroup.add(laserBeam);

  return { root, bodyGroup, rotors, laserBeam, statusLedMat };
}

export function buildPoliceCruiserPropRig(): RoadblockCarRig {
  const root = new THREE.Group();
  const blackMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.28, metalness: 0.65 });
  const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.34, metalness: 0.35 });
  const metalMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.38, metalness: 0.85 });
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x11141a, roughness: 0.92, metalness: 0.05 });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x09111e, roughness: 0.1, metalness: 0.75 });

  // Lower body & hood/trunk
  const hideOnGlb: THREE.Object3D[] = [];
  const body = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.82, 4.65), blackMat);
  body.position.set(0, 0.72, 0);
  body.castShadow = true;

  // White patrol doors & roof
  const doors = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.76, 1.85), whiteMat);
  doors.position.set(0, 0.74, 0.05);
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.68, 2.25), whiteMat);
  cabin.position.set(0, 1.42, -0.2);
  cabin.castShadow = true;
  const glass = new THREE.Mesh(new THREE.BoxGeometry(1.88, 0.48, 1.95), glassMat);
  glass.position.set(0, 1.4, -0.2);

  // Heavy front push-bar ram
  const pushBar = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.48, 0.32), metalMat);
  pushBar.position.set(0, 0.68, 2.42);
  hideOnGlb.push(body, doors, cabin, glass, pushBar);

  // 4 Tires sitting on y=0
  [
    [-1.08, 1.4],
    [1.08, 1.4],
    [-1.08, -1.4],
    [1.08, -1.4],
  ].forEach(([wx, wz]) => {
    const tire = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.38, 14), tireMat);
    tire.rotation.z = Math.PI / 2;
    tire.position.set(wx, 0.45, wz);
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.4, 10), metalMat);
    rim.rotation.z = Math.PI / 2;
    rim.position.set(wx, 0.45, wz);
    root.add(tire, rim);
    hideOnGlb.push(tire, rim);
  });

  // Headlights + Lightbar (blinking beacons stay inside the GLB car mesh)
  const hlMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
  [-0.72, 0.72].forEach((hx) => {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.16, 0.08), hlMat);
    hl.position.set(hx, 0.76, 2.34);
    root.add(hl);
    hideOnGlb.push(hl);
  });

  const redMat = new THREE.MeshBasicMaterial({ color: 0xff1e3a });
  const blueMat = new THREE.MeshBasicMaterial({ color: 0x2563eb });
  const barBase = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.1, 0.32), metalMat);
  barBase.position.set(0, 1.81, -0.15);
  const redDome = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.18, 0.34), redMat);
  redDome.position.set(-0.42, 1.89, -0.15);
  const blueDome = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.18, 0.34), blueMat);
  blueDome.position.set(0.42, 1.89, -0.15);
  // Hide primitive lightbar boxes when sculpted police interceptor GLB loads
  hideOnGlb.push(barBase, redDome, blueDome);

  const strobeRig = createPoliceStrobeRig(
    root,
    [
      { x: -0.34, y: 1.79, z: -0.22, coreSize: 1.12, streakW: 3.6, streakH: 0.68 },
      { x: -0.38, y: 0.72, z: 2.58, coreSize: 0.54, streakW: 1.5, streakH: 0.34 },
    ],
    [
      { x: 0.34, y: 1.79, z: -0.22, coreSize: 1.12, streakW: 3.6, streakH: 0.68 },
      { x: 0.38, y: 0.72, z: 2.58, coreSize: 0.54, streakW: 1.5, streakH: 0.34 },
    ],
    [],
    undefined,
    0,
    Math.random(),
  );

  root.add(body, doors, cabin, glass, pushBar, barBase, redDome, blueDome);

  attachGlbToRig(
    root,
    root,
    '/3d/police_interceptor_spec/base_basic_pbr.glb',
    ['/3d/police_interceptor_spec/texture_emissive.png', '/3d/POLICE INTERCEPTOR SPEC/texture_emissive.png'],
    {
      targetLength: 5.35,
      offsetY: 0.02,
      yaw: 0,
      emissiveIntensity: 1.35,
      hideObjects: hideOnGlb,
    },
  );
  // Full-size heavy patrol interceptor proportions matching racer cars (6.53m × 2.50m × 2.10m)
  root.scale.setScalar(1.22);

  return { root, redMat, blueMat, strobeRig };
}

export function buildRoadblockBarrierMesh(_textures: ProceduralTextures): THREE.Group {
  return buildConcreteBarrierAAA(true);
}

export function buildSpikeStripMesh(width = 6.0): THREE.Group {
  const g = new THREE.Group();
  const baseMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.45, metalness: 0.35 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.65, metalness: 0.4 });
  const spikeMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.2, metalness: 0.92 });

  const rail = new THREE.Mesh(new THREE.BoxGeometry(width, 0.09, 0.56), darkMat);
  rail.position.y = 0.05;
  const trim = new THREE.Mesh(new THREE.BoxGeometry(width + 0.1, 0.06, 0.64), baseMat);
  trim.position.y = 0.03;
  g.add(trim, rail);

  const count = Math.max(8, Math.floor(width * 2.4));
  const spikeGeo = new THREE.ConeGeometry(0.065, 0.28, 4);
  for (let i = 0; i < count; i++) {
    const sx = -width * 0.47 + (i / (count - 1)) * width * 0.94;
    const spike = new THREE.Mesh(spikeGeo, spikeMat);
    spike.position.set(sx, 0.2, (i % 2 === 0 ? 1 : -1) * 0.11);
    g.add(spike);
  }
  return g;
}

export interface RouteChangerHangarRig {
  root: THREE.Group;
  intactGateGroup: THREE.Group;
  breachedWreckGroup: THREE.Group;
  chargeBeacon: THREE.Mesh;
  shieldMesh: THREE.Mesh;
}

export function buildRouteChangerHangar(
  halfWidth: number,
  accentHex: number,
  textures: ProceduralTextures,
): RouteChangerHangarRig {
  const root = new THREE.Group();
  const clearHalf = Math.max(5.8, halfWidth);
  const shellW = clearHalf * 2 + 2.8;
  const shellH = 9.2;
  const shellD = 18.5;

  const steelMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    map: textures.metalPanel,
    bumpMap: textures.metalBump,
    bumpScale: 0.05,
    roughness: 0.5,
    metalness: 0.72,
  });
  const darkArmorMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    roughness: 0.46,
    metalness: 0.78,
  });
  const hazMat = new THREE.MeshStandardMaterial({
    map: textures.hazardStripe,
    roughness: 0.45,
    metalness: 0.3,
  });
  const accentGlowMat = new THREE.MeshStandardMaterial({
    color: accentHex,
    emissive: accentHex,
    emissiveIntensity: 1.6,
    roughness: 0.3,
  });
  const furnaceMat = new THREE.MeshStandardMaterial({
    color: 0xf97316,
    emissive: 0xea580c,
    emissiveIntensity: 2.0,
    roughness: 0.25,
  });
  const chargeRedMat = new THREE.MeshStandardMaterial({
    color: 0xff2244,
    emissive: 0xef4444,
    emissiveIntensity: 2.2,
    roughness: 0.25,
  });

  // 1. Permanent outer industrial ore-smelter / hangar tunnel shell (clear interior!)
  [-clearHalf - 0.85, clearHalf + 0.85].forEach((wx) => {
    const sideWall = new THREE.Mesh(new THREE.BoxGeometry(1.7, shellH, shellD), steelMat);
    sideWall.position.set(wx, shellH * 0.5, 0);
    sideWall.castShadow = true;
    sideWall.receiveShadow = true;
    root.add(sideWall);

    // Angled armored buttresses
    [-6.0, 0, 6.0].forEach((bz) => {
      const rib = new THREE.Mesh(new THREE.BoxGeometry(2.3, shellH + 0.6, 1.3), darkArmorMat);
      rib.position.set(wx * 1.03, shellH * 0.5, bz);
      root.add(rib);
    });

    // Vertical glowing smelter conduits inside tunnel
    [-4.5, 4.5].forEach((cz) => {
      const conduit = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, shellH * 0.78, 8), furnaceMat);
      conduit.position.set(wx - Math.sign(wx) * 0.78, shellH * 0.44, cz);
      root.add(conduit);
    });
  });

  // Roof deck & twin smokestacks
  const roof = new THREE.Mesh(new THREE.BoxGeometry(shellW + 1.2, 1.35, shellD), darkArmorMat);
  roof.position.set(0, shellH + 0.55, 0);
  roof.castShadow = true;
  root.add(roof);

  const roofTrim = new THREE.Mesh(new THREE.BoxGeometry(shellW + 1.4, 0.42, 1.2), hazMat);
  roofTrim.position.set(0, shellH - 0.2, -shellD * 0.5 + 0.4);
  root.add(roofTrim);

  [-clearHalf * 0.6, clearHalf * 0.6].forEach((sx) => {
    const stack = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.35, 5.2, 10), steelMat);
    stack.position.set(sx, shellH + 3.4, -2.5);
    const glowRing = new THREE.Mesh(new THREE.CylinderGeometry(1.02, 1.02, 0.35, 10), furnaceMat);
    glowRing.position.set(sx, shellH + 5.7, -2.5);
    root.add(stack, glowRing);
  });

  // 2. Intact Gate Group (Energy shield + locked blast doors + explosive charge pods)
  const intactGateGroup = new THREE.Group();
  intactGateGroup.position.set(0, 0, -shellD * 0.46);

  [-clearHalf * 0.52, clearHalf * 0.52].forEach((dx) => {
    const door = new THREE.Mesh(new THREE.BoxGeometry(clearHalf * 0.96, 6.8, 0.75), darkArmorMat);
    door.position.set(dx, 3.4, 0);
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(clearHalf * 0.85, 0.85, 0.84), hazMat);
    stripe.position.set(dx, 1.5, 0);
    // Explosive charge tank bolted to each door
    const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 2.2, 10), chargeRedMat);
    tank.position.set(dx * 0.65, 2.2, -0.55);
    intactGateGroup.add(door, stripe, tank);
  });

  const shieldMat = new THREE.MeshBasicMaterial({
    color: 0xff2a4b,
    transparent: true,
    opacity: 0.44,
    side: THREE.DoubleSide,
  });
  const shieldMesh = new THREE.Mesh(new THREE.PlaneGeometry(clearHalf * 1.92, 6.9), shieldMat);
  shieldMesh.position.set(0, 3.55, -0.45);
  intactGateGroup.add(shieldMesh);

  // Floating target diamond beacon above gate
  const chargeBeacon = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.95, 0),
    new THREE.MeshBasicMaterial({ color: 0xff2a4b }),
  );
  chargeBeacon.position.set(0, shellH + 2.4, -shellD * 0.46);
  intactGateGroup.add(chargeBeacon);
  root.add(intactGateGroup);

  // 3. Breached Wreckage Group (Blasted open doors + interior launch ramp + burning side debris)
  const breachedWreckGroup = new THREE.Group();
  breachedWreckGroup.visible = false;

  [-1, 1].forEach((side) => {
    const blownDoor = new THREE.Mesh(new THREE.BoxGeometry(clearHalf * 0.82, 5.4, 0.7), darkArmorMat);
    blownDoor.position.set(side * (clearHalf - 0.55), 2.5, -shellD * 0.4);
    blownDoor.rotation.y = side * 1.18;
    blownDoor.rotation.z = -side * 0.22;
    const scrap = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.5, 2.4), hazMat);
    scrap.position.set(side * (clearHalf - 0.75), 0.3, -shellD * 0.28);
    scrap.rotation.set(0.18, side * 0.4, side * 0.22);
    const ember = new THREE.Mesh(new THREE.SphereGeometry(0.75, 8, 6), furnaceMat);
    ember.scale.set(1.3, 0.4, 1.3);
    ember.position.set(side * (clearHalf - 0.9), 0.15, -shellD * 0.34);
    breachedWreckGroup.add(blownDoor, scrap, ember);
  });

  // Interior glowing launch ramp near tunnel exit so racers fly out!
  const rampShape = new THREE.Shape();
  rampShape.moveTo(-3.6, 0);
  rampShape.lineTo(3.6, 0);
  rampShape.lineTo(3.6, 1.45);
  rampShape.closePath();
  const rampW = clearHalf * 1.45;
  const rampGeo = new THREE.ExtrudeGeometry(rampShape, { depth: rampW, bevelEnabled: false });
  rampGeo.rotateY(-Math.PI / 2);
  rampGeo.translate(rampW * 0.5, 0, 0);
  const rampMesh = new THREE.Mesh(rampGeo, hazMat);
  rampMesh.position.set(0, 0.04, shellD * 0.24);
  const rampGlow = new THREE.Mesh(new THREE.BoxGeometry(rampW + 0.2, 0.22, 0.45), accentGlowMat);
  rampGlow.position.set(0, 1.5, shellD * 0.24 + 3.5);
  breachedWreckGroup.add(rampMesh, rampGlow);

  root.add(breachedWreckGroup);

  return { root, intactGateGroup, breachedWreckGroup, chargeBeacon, shieldMesh };
}

export interface RouteChangerOverpassRig {
  root: THREE.Group;
  overheadGroup: THREE.Group;
  collapsedBridgeGroup: THREE.Group;
  chargeBeacon: THREE.Mesh;
}

export function buildRouteChangerOverpass(
  mainHalfWidth: number,
  shortcutHalfWidth: number,
  accentHex: number,
  textures: ProceduralTextures,
): RouteChangerOverpassRig {
  const root = new THREE.Group();
  const spanW = mainHalfWidth * 2 + 8.5;

  const steelMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    map: textures.metalPanel,
    bumpMap: textures.metalBump,
    bumpScale: 0.04,
    roughness: 0.48,
    metalness: 0.78,
  });
  const hazMat = new THREE.MeshStandardMaterial({ map: textures.hazardStripe, roughness: 0.45 });
  const pipeMat = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.4, metalness: 0.55 });
  const chargeMat = new THREE.MeshStandardMaterial({
    color: 0xff2244,
    emissive: 0xff2a4b,
    emissiveIntensity: 2.2,
  });
  const neonMat = new THREE.MeshBasicMaterial({ color: accentHex });

  // Permanent side support towers outside main track shoulders
  [-mainHalfWidth - 2.6, mainHalfWidth + 2.6].forEach((tx) => {
    const tower = new THREE.Mesh(new THREE.BoxGeometry(2.2, 11.5, 3.2), steelMat);
    tower.position.set(tx, 5.75, 0);
    tower.castShadow = true;
    const cap = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.8, 3.5), hazMat);
    cap.position.set(tx, 11.6, 0);
    root.add(tower, cap);
  });

  // 1. Intact Overhead Metal Pipeline & Freight Viaduct spanning high over the main track
  const overheadGroup = new THREE.Group();
  const bridgeDeck = new THREE.Mesh(new THREE.BoxGeometry(spanW, 1.45, 4.4), steelMat);
  bridgeDeck.position.set(0, 8.6, 0);
  bridgeDeck.castShadow = true;
  overheadGroup.add(bridgeDeck);

  [-1.55, 1.55].forEach((pz) => {
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.65, spanW + 1.2, 12), pipeMat);
    pipe.rotation.z = Math.PI / 2;
    pipe.position.set(0, 9.8, pz);
    const hazTrim = new THREE.Mesh(new THREE.BoxGeometry(spanW * 0.9, 0.42, 0.25), hazMat);
    hazTrim.position.set(0, 8.2, pz * 1.45);
    overheadGroup.add(pipe, hazTrim);
  });

  // Suspended armored freight container + twin demolition charge canisters
  const container = new THREE.Mesh(new THREE.BoxGeometry(7.2, 2.4, 3.2), steelMat);
  container.position.set(0, 10.6, 0);
  overheadGroup.add(container);

  [-4.2, 0, 4.2].forEach((cx) => {
    const pod = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 1.6, 10), chargeMat);
    pod.position.set(cx, 7.6, -2.1);
    overheadGroup.add(pod);
  });

  const chargeBeacon = new THREE.Mesh(
    new THREE.OctahedronGeometry(1.0, 0),
    new THREE.MeshBasicMaterial({ color: 0xff2a4b }),
  );
  chargeBeacon.position.set(0, 13.2, 0);
  overheadGroup.add(chargeBeacon);
  root.add(overheadGroup);

  // 2. Collapsed Bypass Ramp & Twisted Overhead Ruins (revealed after detonation!)
  const collapsedBridgeGroup = new THREE.Group();
  collapsedBridgeGroup.visible = false;

  // Sheared steel girder stubs remaining on towers
  [-mainHalfWidth - 1.0, mainHalfWidth + 1.0].forEach((sx) => {
    const stub = new THREE.Mesh(new THREE.BoxGeometry(3.8, 1.2, 4.0), steelMat);
    stub.position.set(sx, 8.1, 0);
    stub.rotation.z = -Math.sign(sx) * 0.34;
    collapsedBridgeGroup.add(stub);
  });

  // Fallen twisted pipeline ramp leading smoothly onto the viaduct shortcut
  const rampW = shortcutHalfWidth * 1.75;
  const fallenDeck = new THREE.Mesh(new THREE.BoxGeometry(rampW, 0.65, 12.5), steelMat);
  fallenDeck.position.set(0, 0.35, 3.5);
  fallenDeck.rotation.x = -0.09;
  const deckStrip = new THREE.Mesh(new THREE.BoxGeometry(rampW * 0.86, 0.14, 11.5), neonMat);
  deckStrip.position.set(0, 0.72, 3.5);
  deckStrip.rotation.x = -0.09;
  const edgeTrim = new THREE.Mesh(new THREE.BoxGeometry(rampW + 0.5, 0.45, 12.2), hazMat);
  edgeTrim.position.set(0, 0.25, 3.5);
  collapsedBridgeGroup.add(fallenDeck, deckStrip, edgeTrim);

  root.add(collapsedBridgeGroup);

  return { root, overheadGroup, collapsedBridgeGroup, chargeBeacon };
}

export interface PlasmaFuelStationRig {
  root: THREE.Group;
  canopyGroup: THREE.Group;
  glowTanks: THREE.Mesh[];
}

export function buildPlasmaFuelStation(
  accentHex: number,
  textures: ProceduralTextures,
): PlasmaFuelStationRig {
  const root = new THREE.Group();

  const concreteMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.85, metalness: 0.15 });
  const steelMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    map: textures.metalPanel,
    roughness: 0.46,
    metalness: 0.78,
  });
  const hazMat = new THREE.MeshStandardMaterial({ map: textures.hazardStripe, roughness: 0.45 });
  const tankMat = new THREE.MeshStandardMaterial({
    color: 0xef4444,
    emissive: 0xdc2626,
    emissiveIntensity: 1.5,
    roughness: 0.28,
  });
  const neonMat = new THREE.MeshBasicMaterial({ color: accentHex });

  // Fixed concrete base pad
  const pad = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.35, 7.6), concreteMat);
  pad.position.set(0, 0.17, 0);
  root.add(pad);

  // Pivot group sitting at y=0 so rotating around Z by ±Math.PI/2 topples canopy cleanly across road!
  const canopyGroup = new THREE.Group();
  const pylonH = 5.6;

  [-2.2, 2.2].forEach((pz) => {
    const pylon = new THREE.Mesh(new THREE.BoxGeometry(0.65, pylonH, 0.65), steelMat);
    pylon.position.set(0, pylonH * 0.5, pz);
    pylon.castShadow = true;
    const baseCollar = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.9, 0.9), hazMat);
    baseCollar.position.set(0, 0.45, pz);
    canopyGroup.add(pylon, baseCollar);
  });

  // Heavy upper steel fuel station roof canopy extending out from y = 5.6..7.2 (+ taller beacon mast up to 9.8m)
  const canopyRoof = new THREE.Mesh(new THREE.BoxGeometry(3.4, 1.35, 8.2), steelMat);
  canopyRoof.position.set(0, pylonH + 0.68, 0);
  canopyRoof.castShadow = true;
  const canopyFascia = new THREE.Mesh(new THREE.BoxGeometry(3.55, 0.42, 8.3), neonMat);
  canopyFascia.position.set(0, pylonH + 1.05, 0);
  const beaconMast = new THREE.Mesh(new THREE.BoxGeometry(1.1, 3.2, 6.2), hazMat);
  beaconMast.position.set(0, pylonH + 2.8, 0);
  canopyGroup.add(canopyRoof, canopyFascia, beaconMast);

  // 3 explosive plasma tanks mounted right between pylons
  const glowTanks: THREE.Mesh[] = [];
  [-1.6, 0, 1.6].forEach((tz) => {
    const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.58, 0.58, 2.6, 12), tankMat);
    tank.position.set(0, 1.5, tz);
    tank.castShadow = true;
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.58, 10, 8), neonMat);
    cap.position.set(0, 2.82, tz);
    canopyGroup.add(tank, cap);
    glowTanks.push(tank);
  });

  root.add(canopyGroup);
  return { root, canopyGroup, glowTanks };
}

export interface TacticalCraneOrTowerRig {
  root: THREE.Group;
  toppleGroup: THREE.Group;
}

export function buildTacticalCraneOrTower(
  variant: 'crane' | 'tower',
  accentHex: number,
  textures: ProceduralTextures,
): TacticalCraneOrTowerRig {
  return buildTacticalCraneOrTowerAAA(variant, accentHex, textures?.metalPanel?.anisotropy || 8);
}

export interface SemiTruckRig {
  root: THREE.Group;
  hazardMats: THREE.MeshBasicMaterial[];
  reverseMats: THREE.MeshBasicMaterial[];
  beaconMat: THREE.MeshBasicMaterial;
  wheels: THREE.Group[];
}

export function buildSemiTruckRig(textures: ProceduralTextures): SemiTruckRig {
  return buildSemiTruckAAA(textures?.metalPanel?.anisotropy || 8);
}

function buildLunarCargoRover(textures: ProceduralTextures): SemiTruckRig {
  const root = new THREE.Group();

  const whiteMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    map: textures.metalPanel,
    bumpMap: textures.metalBump,
    bumpScale: 0.04,
    roughness: 0.36,
    metalness: 0.42,
  });
  const titaniumMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.42, metalness: 0.78 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.65, metalness: 0.65 });
  const goldVisorMat = new THREE.MeshStandardMaterial({
    color: 0xfbbf24,
    emissive: 0xb45309,
    emissiveIntensity: 0.32,
    roughness: 0.14,
    metalness: 0.9,
  });
  const solarMat = new THREE.MeshStandardMaterial({
    color: 0x1d4ed8,
    emissive: 0x0f172a,
    roughness: 0.2,
    metalness: 0.85,
  });
  const wheelMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.72, metalness: 0.55 });
  const hazMat = new THREE.MeshStandardMaterial({ map: textures.hazardStripe, roughness: 0.45 });

  // Heavy articulated Lunar Rover chassis frame (-5.95 to +5.95 Z)
  const chassis = new THREE.Mesh(new THREE.BoxGeometry(2.25, 0.42, 11.4), darkMat);
  chassis.position.set(0, 0.78, -0.05);
  chassis.castShadow = true;
  root.add(chassis);

  // Pressurized forward crew capsule (+Z) + golden dome bubble cockpit
  const crewPod = new THREE.Mesh(new THREE.BoxGeometry(2.45, 1.55, 2.85), whiteMat);
  crewPod.position.set(0, 1.65, 4.15);
  crewPod.castShadow = true;
  const dome = new THREE.Mesh(new THREE.SphereGeometry(1.08, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.55), goldVisorMat);
  dome.scale.set(1.08, 0.85, 1.15);
  dome.position.set(0, 1.98, 4.78);
  dome.rotation.x = 0.22;
  const frontBumper = new THREE.Mesh(new THREE.BoxGeometry(2.62, 0.48, 0.42), hazMat);
  frontBumper.position.set(0, 0.82, 5.78);
  root.add(crewPod, dome, frontBumper);

  // Dual pressurized cylindrical Helium-3 / cargo tanks + cargo bridge
  const cargoModule = new THREE.Mesh(new THREE.BoxGeometry(2.58, 1.78, 7.6), titaniumMat);
  cargoModule.position.set(0, 1.85, -1.65);
  cargoModule.castShadow = true;
  root.add(cargoModule);

  [-0.72, 0.72].forEach((tx) => {
    const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.62, 7.4, 14), whiteMat);
    tank.rotation.x = Math.PI / 2;
    tank.position.set(tx, 2.65, -1.65);
    tank.castShadow = true;
    root.add(tank);
  });

  // Angled blue solar panel wings atop rear cargo bay
  [-1.12, 1.12].forEach((sx) => {
    const panel = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.08, 4.8), solarMat);
    panel.position.set(sx, 3.22, -1.6);
    panel.rotation.z = Math.sign(sx) * 0.22;
    root.add(panel);
  });

  const rearBumper = new THREE.Mesh(new THREE.BoxGeometry(2.68, 0.44, 0.36), hazMat);
  rearBumper.position.set(0, 0.82, -5.88);
  root.add(rearBumper);

  const beaconMat = new THREE.MeshBasicMaterial({ color: 0xf59e0b });
  const beacon = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.24, 0.3, 10), beaconMat);
  beacon.position.set(0, 2.95, 3.6);
  root.add(beacon);

  const hazardMats: THREE.MeshBasicMaterial[] = [];
  const reverseMats: THREE.MeshBasicMaterial[] = [];
  const hazCoords: [number, number, number][] = [
    [-1.12, 1.38, -5.92],
    [1.12, 1.38, -5.92],
    [-1.34, 1.45, -4.2],
    [1.34, 1.45, -4.2],
    [-1.34, 1.45, 0.8],
    [1.34, 1.45, 0.8],
  ];
  hazCoords.forEach(([hx, hy, hz]) => {
    const hm = new THREE.MeshBasicMaterial({ color: 0xffa800 });
    hazardMats.push(hm);
    const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.24, 0.16), hm);
    lamp.position.set(hx, hy, hz);
    root.add(lamp);
  });

  [-0.65, 0.65].forEach((rx) => {
    const rm = new THREE.MeshBasicMaterial({ color: 0xf8fafc });
    reverseMats.push(rm);
    const revLamp = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.24, 0.12), rm);
    revLamp.position.set(rx, 1.18, -5.92);
    root.add(revLamp);
  });

  // 8 chunky lunar wire-mesh wheels (4 axles × 2 = 8 wheels!)
  const wheels: THREE.Group[] = [];
  const axleZs = [4.55, 1.65, -1.65, -4.55];
  axleZs.forEach((wz) => {
    [-1.32, 1.32].forEach((wx) => {
      const wg = new THREE.Group();
      wg.position.set(wx, 0.62, wz);
      const tire = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.62, 0.56, 16), wheelMat);
      tire.rotation.z = Math.PI / 2;
      const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.6, 10), titaniumMat);
      hub.rotation.z = Math.PI / 2;
      const rib = new THREE.Mesh(new THREE.BoxGeometry(0.58, 1.26, 0.12), darkMat);
      wg.add(tire, hub, rib);
      root.add(wg);
      wheels.push(wg);
    });
  });

  // Full-scale pressurized 8x8 lunar cargo transporter (~15.4m long)
  root.scale.setScalar(1.28);

  return { root, hazardMats, reverseMats, beaconMat, wheels };
}

function buildMarsOreHauler(textures: ProceduralTextures): SemiTruckRig {
  const rig = buildSemiTruckRig(textures);
  const armorRed = new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.48, metalness: 0.62 });
  const prow = new THREE.Mesh(new THREE.ConeGeometry(1.42, 1.45, 4), armorRed);
  prow.rotation.x = Math.PI / 2;
  prow.rotation.z = Math.PI / 4;
  prow.position.set(0, 1.0, 6.25);
  rig.root.add(prow);
  return rig;
}

export function buildPlanetCargoUnit(
  biome: PlanetBiomeTheme,
  textures: ProceduralTextures,
): SemiTruckRig {
  if (biome === 'luna') {
    return buildLunarCargoRover(textures);
  }
  if (biome === 'mars') {
    return buildMarsOreHauler(textures);
  }
  return buildSemiTruckRig(textures);
}

export interface ExcavatorRig {
  root: THREE.Group;
  turretGroup: THREE.Group;
  boomGroup: THREE.Group;
  stickGroup: THREE.Group;
  bucketGroup: THREE.Group;
  beaconMat: THREE.MeshBasicMaterial;
  drillBit?: THREE.Object3D;
}

export function buildExcavatorRig(textures: ProceduralTextures): ExcavatorRig {
  return buildExcavatorAAA(textures?.metalPanel?.anisotropy || 8);
}

function buildLunarMiningHarvester(textures: ProceduralTextures): ExcavatorRig {
  const root = new THREE.Group();

  const whiteMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    map: textures.metalPanel,
    roughness: 0.38,
    metalness: 0.48,
  });
  const titaniumMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.44, metalness: 0.78 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.68, metalness: 0.65 });
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xfbbf24,
    emissive: 0xb45309,
    emissiveIntensity: 0.3,
    roughness: 0.14,
    metalness: 0.9,
  });
  const cyanMat = new THREE.MeshBasicMaterial({ color: 0x22d3ee });
  const regolithMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.95 });
  const hazMat = new THREE.MeshStandardMaterial({ map: textures.hazardStripe, roughness: 0.48 });

  // Excavated lunar regolith crater trench under harvester
  const pitPatch = new THREE.Mesh(new THREE.BoxGeometry(4.8, 0.14, 7.6), regolithMat);
  pitPatch.position.set(0, 0.06, -0.6);
  const pitTrim = new THREE.Mesh(new THREE.BoxGeometry(5.1, 0.08, 7.9), hazMat);
  pitTrim.position.set(0, 0.02, -0.6);
  root.add(pitTrim, pitPatch);

  // Dual wide moon-crawler pods
  [-1.24, 1.24].forEach((tx) => {
    const pod = new THREE.Mesh(new THREE.BoxGeometry(0.74, 0.84, 4.35), darkMat);
    pod.position.set(tx, 0.44, 0);
    pod.castShadow = true;
    const shield = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.24, 4.2), whiteMat);
    shield.position.set(tx, 0.84, 0);
    root.add(pod, shield);
  });
  const slewRing = new THREE.Mesh(new THREE.CylinderGeometry(0.98, 1.05, 0.36, 16), titaniumMat);
  slewRing.position.set(0, 0.9, 0);
  root.add(slewRing);

  const turretGroup = new THREE.Group();
  turretGroup.position.set(0, 1.08, 0);

  const body = new THREE.Mesh(new THREE.BoxGeometry(2.55, 1.28, 3.0), whiteMat);
  body.position.set(0, 0.65, -0.25);
  body.castShadow = true;
  const batteryPack = new THREE.Mesh(new THREE.BoxGeometry(2.45, 1.15, 0.9), titaniumMat);
  batteryPack.position.set(0, 0.72, -1.7);
  const cab = new THREE.Mesh(new THREE.BoxGeometry(1.12, 1.52, 1.55), titaniumMat);
  cab.position.set(-0.64, 1.0, 0.45);
  const goldVisor = new THREE.Mesh(new THREE.BoxGeometry(1.14, 0.78, 1.18), goldMat);
  goldVisor.position.set(-0.64, 1.15, 0.56);

  const beaconMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
  const beacon = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 0.28, 10), beaconMat);
  beacon.position.set(-0.64, 1.92, 0.2);

  turretGroup.add(body, batteryPack, cab, goldVisor, beacon);

  // Mining gantry boom & stick ending in a spinning conical laser/auger drill head!
  const boomGroup = new THREE.Group();
  boomGroup.position.set(0.42, 0.85, 0.72);
  const boomBeam = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.58, 3.35), whiteMat);
  boomBeam.position.set(0, 0.85, 1.35);
  boomBeam.rotation.x = -0.56;
  boomBeam.castShadow = true;
  boomGroup.add(boomBeam);

  const stickGroup = new THREE.Group();
  stickGroup.position.set(0, 1.72, 2.68);
  const stickArm = new THREE.Mesh(new THREE.BoxGeometry(0.44, 2.25, 0.46), titaniumMat);
  stickArm.position.set(0, -0.95, 0.34);
  stickArm.rotation.x = 0.32;
  stickGroup.add(stickArm);

  const bucketGroup = new THREE.Group();
  bucketGroup.position.set(0, -2.02, 0.72);
  const drillHousing = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.46, 0.85, 12), darkMat);
  drillHousing.rotation.x = Math.PI * 0.35;
  drillHousing.position.set(0, -0.1, 0.15);
  bucketGroup.add(drillHousing);

  // Spinning conical mining auger + glowing cyan plasma drill core
  const drillBit = new THREE.Group();
  drillBit.position.set(0, -0.34, 0.46);
  drillBit.rotation.x = Math.PI * 0.35;
  const cone = new THREE.Mesh(new THREE.ConeGeometry(0.44, 1.35, 8), titaniumMat);
  cone.position.y = -0.65;
  cone.rotation.x = Math.PI;
  const spiralRing1 = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.06, 6, 12), cyanMat);
  spiralRing1.rotation.x = Math.PI / 2;
  spiralRing1.position.y = -0.32;
  const spiralRing2 = new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.05, 6, 12), cyanMat);
  spiralRing2.rotation.x = Math.PI / 2;
  spiralRing2.position.y = -0.78;
  const bladeFin1 = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.68, 0.08), whiteMat);
  bladeFin1.position.y = -0.35;
  const bladeFin2 = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.68, 0.92), whiteMat);
  bladeFin2.position.y = -0.35;
  drillBit.add(cone, spiralRing1, spiralRing2, bladeFin1, bladeFin2);
  bucketGroup.add(drillBit);

  stickGroup.add(bucketGroup);
  boomGroup.add(stickGroup);
  turretGroup.add(boomGroup);
  root.add(turretGroup);

  // Heavy mining harvester proportions matching scaled excavator (~1.32x)
  root.scale.setScalar(1.32);

  return { root, turretGroup, boomGroup, stickGroup, bucketGroup, beaconMat, drillBit };
}

function buildMarsTrenchCutter(textures: ProceduralTextures): ExcavatorRig {
  const rig = buildExcavatorRig(textures);
  const sawMat = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.3, metalness: 0.8 });
  const drillBit = new THREE.Group();
  drillBit.position.set(0, -0.45, 0.45);
  const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.62, 0.24, 14), sawMat);
  wheel.rotation.z = Math.PI / 2;
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.64, 0.07, 6, 14), new THREE.MeshBasicMaterial({ color: 0xfb7185 }));
  rim.rotation.y = Math.PI / 2;
  drillBit.add(wheel, rim);
  rig.bucketGroup.add(drillBit);
  rig.drillBit = drillBit;
  return rig;
}

export function buildPlanetRoadworkRig(
  biome: PlanetBiomeTheme,
  textures: ProceduralTextures,
): ExcavatorRig {
  if (biome === 'luna') {
    return buildLunarMiningHarvester(textures);
  }
  if (biome === 'mars') {
    return buildMarsTrenchCutter(textures);
  }
  return buildExcavatorRig(textures);
}

export function buildRoadworkConeMesh(): THREE.Group {
  return buildRoadworkConeAAA(8);
}

export interface DetourSignRig {
  root: THREE.Group;
  chevronMats: THREE.MeshBasicMaterial[];
}

export function buildDetourArrowSignRig(safeDir: -1 | 1): DetourSignRig {
  return buildDetourArrowSignAAA(safeDir, 8);
}

export interface PursuitInterceptorRig {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  redMat: THREE.MeshBasicMaterial;
  blueMat: THREE.MeshBasicMaterial;
  strobeLight: THREE.PointLight | null;
  strobeRig: PoliceStrobeRig;
  wheels: THREE.Group[];
  setWheelSpinBlur?: (speedRatio: number) => void;
  setHeadlightMode?: (lowVis: boolean) => void;
  updateHeadlightFlares?: (
    cameraPos: THREE.Vector3,
    cutsceneDamp?: number,
    victoryDamp?: number,
    suppressDriverFx?: boolean,
  ) => void;
  updateBrakeLights?: (isBraking: boolean, dt: number) => void;
  hpBarGroup: THREE.Group;
  hpFillMesh: THREE.Mesh;
  hpFillMat: THREE.MeshBasicMaterial;
  updateHpBar: (ratio: number) => void;
}

export function buildPursuitInterceptorRig(
  withPointLight = true,
  externalStrobeLight?: THREE.PointLight | null,
  enableCalibratedLights = false,
): PursuitInterceptorRig {
  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  const copLowVisUniform = { value: 0.0 };
  const blackMat = new THREE.MeshStandardMaterial({ color: 0x090d16, roughness: 0.26, metalness: 0.72 });
  const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.3, metalness: 0.38 });
  const steelMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.36, metalness: 0.88 });
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x11141a, roughness: 0.92, metalness: 0.05 });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x060b14, roughness: 0.08, metalness: 0.82 });
  applyCloseRangeGlareClamp(blackMat, copLowVisUniform);
  applyCloseRangeGlareClamp(whiteMat, copLowVisUniform);
  applyCloseRangeGlareClamp(steelMat, copLowVisUniform);
  applyCloseRangeGlareClamp(glassMat, copLowVisUniform);

  // Sleek low-slung police muscle interceptor hull
  const lowerHull = new THREE.Mesh(new THREE.BoxGeometry(2.14, 0.68, 4.72), blackMat);
  lowerHull.position.set(0, 0.66, 0);
  lowerHull.castShadow = true;

  const patrolDoors = new THREE.Mesh(new THREE.BoxGeometry(2.19, 0.62, 1.85), whiteMat);
  patrolDoors.position.set(0, 0.68, 0.02);

  const roofCabin = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.56, 2.2), whiteMat);
  roofCabin.position.set(0, 1.24, -0.22);
  roofCabin.castShadow = true;

  const glass = new THREE.Mesh(new THREE.BoxGeometry(1.82, 0.4, 1.95), glassMat);
  glass.position.set(0, 1.22, -0.22);

  // Heavy front steel push-bar & rear interceptor wing
  const pushBar = new THREE.Mesh(new THREE.BoxGeometry(2.16, 0.52, 0.36), steelMat);
  pushBar.position.set(0, 0.62, 2.48);
  const wing = new THREE.Mesh(new THREE.BoxGeometry(2.08, 0.14, 0.42), blackMat);
  wing.position.set(0, 1.2, -2.14);
  const hoodScoop = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.22, 1.15), steelMat);
  hoodScoop.position.set(0, 1.04, 1.25);

  bodyGroup.add(lowerHull, patrolDoors, roofCabin, glass, pushBar, wing, hoodScoop);
  const hideOnGlb: THREE.Object3D[] = [
    lowerHull,
    patrolDoors,
    roofCabin,
    glass,
    pushBar,
    wing,
    hoodScoop,
  ];

  // Headlights & Taillights
  const hlMat = new THREE.MeshBasicMaterial({ color: 0xe0f2fe });
  const tlMat = new THREE.MeshBasicMaterial({ color: 0xff1e3a });
  [-0.74, 0.74].forEach((lx) => {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.14, 0.08), hlMat);
    hl.position.set(lx, 0.7, 2.38);
    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.15, 0.08), tlMat);
    tl.position.set(lx, 0.72, -2.37);
    bodyGroup.add(hl, tl);
    hideOnGlb.push(hl, tl);
  });

  // Primitive fallback lightbar (hidden when sculpted police interceptor GLB loads)
  const redMat = new THREE.MeshBasicMaterial({ color: 0xff1e3a });
  const blueMat = new THREE.MeshBasicMaterial({ color: 0x2563eb });
  const barBase = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.09, 0.34), steelMat);
  barBase.position.set(0, 1.56, -0.18);
  const redDome = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.18, 0.36), redMat);
  redDome.position.set(-0.4, 1.65, -0.18);
  const blueDome = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.18, 0.36), blueMat);
  blueDome.position.set(0.4, 1.65, -0.18);
  hideOnGlb.push(barBase, redDome, blueDome);
  bodyGroup.add(barBase, redDome, blueDome);

  let strobeLight: THREE.PointLight | null = null;
  if (externalStrobeLight !== undefined) {
    strobeLight = externalStrobeLight;
  } else if (withPointLight) {
    strobeLight = new THREE.PointLight(0xff1e3a, 0.9, 9, 1.8);
    strobeLight.castShadow = false;
    strobeLight.position.set(0, 2.38, -0.20);
    bodyGroup.add(strobeLight);
  }

  // AAA optical roof + grille strobes seated flush on the GLB police lightbar & bumper
  const strobeRig = createPoliceStrobeRig(
    bodyGroup,
    [
      { x: -0.34, y: 1.79, z: -0.22, coreSize: 1.16, streakW: 3.8, streakH: 0.72 },
      { x: -0.38, y: 0.72, z: 2.58, coreSize: 0.56, streakW: 1.55, streakH: 0.36 },
    ],
    [
      { x: 0.34, y: 1.79, z: -0.22, coreSize: 1.16, streakW: 3.8, streakH: 0.72 },
      { x: 0.38, y: 0.72, z: 2.58, coreSize: 0.56, streakW: 1.55, streakH: 0.36 },
    ],
    [],
    strobeLight ?? undefined,
    0.9,
    Math.random() * 0.6,
  );

  // Calibrated lighting parity with player car (asymmetric ECE low-beam, depth-occluded halos,
  // wide volumetric mist, rear taillight glow sprites & shadowless rear corner PointLights)
  let setHeadlightMode: ((lowVis: boolean) => void) | undefined;
  let updateHeadlightFlares:
    | ((
        cameraPos: THREE.Vector3,
        cutsceneDamp?: number,
        victoryDamp?: number,
        suppressDriverFx?: boolean,
      ) => void)
    | undefined;
  let updateBrakeLights: ((isBraking: boolean, dt: number) => void) | undefined;
  let snapCalibratedLightsToGlb:
    | ((bounds: { minY: number; maxY: number; minZ: number; maxZ: number }) => void)
    | undefined;

  if (enableCalibratedLights) {
    const hlX = 0.72;
    const hlY = 0.78;
    const hlZ = 2.58;
    const tlY = 0.8;
    const tlZ = -2.58;
    const rearEdgeX = 0.74;
    const baseMistOpacity = 0.06;
    const baseRearTailIntensity = 1.8;
    const baseRearTailDistance = 7.0;

    const softHaloTex = getSoftGlowHaloTexture();
    const headlightBeams = new THREE.Group();
    headlightBeams.visible = false;
    headlightBeams.userData.preserveOnGlb = true;
    const rearTailGroup = new THREE.Group();
    rearTailGroup.userData.preserveOnGlb = true;

    const headlightHaloSprites: THREE.Sprite[] = [];
    [-hlX, hlX].forEach((x) => {
      const halo = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: softHaloTex,
          color: x > 0 ? 0xeef6ff : 0xfff4e0,
          transparent: true,
          opacity: 0.24,
          depthTest: true,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
        }),
      );
      halo.position.set(x, hlY, hlZ + 0.08);
      halo.scale.set(1.05, 0.72, 1);
      halo.userData.isFrontGlowSprite = true;
      halo.userData.frontSide = Math.sign(x);
      headlightBeams.add(halo);
      headlightHaloSprites.push(halo);
    });

    const wideMistMat = createWideMistMaterial(baseMistOpacity);
    const wideMistMesh = new THREE.Mesh(
      createWideMistGeometry(hlX * 2.4, 28.0, 36.0, 12, 10),
      wideMistMat,
    );
    wideMistMesh.position.set(0, hlY - 0.06, hlZ + 0.14);
    wideMistMesh.rotation.x = 0.022;
    headlightBeams.add(wideMistMesh);

    const tailHaloSprites: THREE.Sprite[] = [];
    [-1, 1].forEach((side) => {
      const tHalo = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: softHaloTex,
          color: 0xff1111,
          transparent: true,
          opacity: 0.42,
          depthTest: true,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
        }),
      );
      tHalo.position.set(side * rearEdgeX, tlY, tlZ + 0.02);
      tHalo.scale.set(0.32, 0.28, 1);
      tHalo.userData.isRearGlowSprite = true;
      tHalo.userData.rearSide = side;
      tHalo.userData.baseSx = 0.32;
      tHalo.userData.baseSy = 0.28;
      rearTailGroup.add(tHalo);
      tailHaloSprites.push(tHalo);
    });

    bodyGroup.add(headlightBeams, rearTailGroup);

    const spotLights: THREE.SpotLight[] = [];
    let nearSpillLight: THREE.PointLight | null = null;
    const rearCornerLights: THREE.PointLight[] = [];

    if (withPointLight) {
      // Dynamic lights stay shadowless on pursuit cops for rock-solid 60+ FPS
      const cookieTex = getHeadlightCookieTexture();
      const wideAngle = Math.PI / 2.6;

      const leftLamp = new THREE.SpotLight(0xeef6ff, 0.0, 110, wideAngle, 0.65, 1.5);
      leftLamp.map = cookieTex;
      leftLamp.castShadow = false;
      leftLamp.position.set(hlX, hlY + 0.08, hlZ + 0.12);
      const leftTarget = new THREE.Object3D();
      leftTarget.position.set(-1.6, 0.25 - (hlY + 0.08), 40.0);
      leftLamp.add(leftTarget);
      leftLamp.target = leftTarget;
      leftLamp.userData.isRightBeam = false;

      const rightLamp = new THREE.SpotLight(0xfff4e0, 0.0, 140, wideAngle, 0.65, 1.5);
      rightLamp.map = cookieTex;
      rightLamp.castShadow = false;
      rightLamp.position.set(-hlX, hlY + 0.08, hlZ + 0.12);
      const rightTarget = new THREE.Object3D();
      rightTarget.position.set(-3.8, 0.45 - (hlY + 0.08), 40.0);
      rightLamp.add(rightTarget);
      rightLamp.target = rightTarget;
      rightLamp.userData.isRightBeam = true;

      nearSpillLight = new THREE.PointLight(0xfff4e0, 0.0, 12.0, 2.0);
      nearSpillLight.castShadow = false;
      nearSpillLight.position.set(0, Math.max(0.42, hlY - 0.18), hlZ + 1.85);

      const leftRearLight = new THREE.PointLight(0xff1111, 0.0, baseRearTailDistance, 2.0);
      leftRearLight.castShadow = false;
      leftRearLight.position.set(rearEdgeX, Math.max(0.48, tlY - 0.22), tlZ - 0.14);

      const rightRearLight = new THREE.PointLight(0xff1111, 0.0, baseRearTailDistance, 2.0);
      rightRearLight.castShadow = false;
      rightRearLight.position.set(-rearEdgeX, Math.max(0.48, tlY - 0.22), tlZ - 0.14);

      spotLights.push(leftLamp, rightLamp);
      rearCornerLights.push(leftRearLight, rightRearLight);
      bodyGroup.add(leftLamp, rightLamp, nearSpillLight, leftRearLight, rightRearLight);
    }

    let headlightsActive = false;
    let brakeBlend = 0.0;

    const applyRearLightVisuals = () => {
      const baseOp = headlightsActive ? 0.38 : 0.14;
      const targetOp = baseOp + (0.78 - baseOp) * brakeBlend;
      const scaleBoost = 1.0 + brakeBlend * 0.22;
      for (let i = 0; i < tailHaloSprites.length; i++) {
        const s = tailHaloSprites[i];
        (s.material as THREE.SpriteMaterial).opacity = targetOp;
        s.scale.set(
          (s.userData.baseSx as number) * scaleBoost,
          (s.userData.baseSy as number) * scaleBoost,
          1,
        );
      }

      if (rearCornerLights.length > 0) {
        const activeBaseInt = headlightsActive ? baseRearTailIntensity : 0.0;
        const brakePeakInt = headlightsActive
          ? baseRearTailIntensity * 2.5
          : baseRearTailIntensity * 1.4;
        const curInt = activeBaseInt + (brakePeakInt - activeBaseInt) * brakeBlend;
        for (let i = 0; i < rearCornerLights.length; i++) {
          rearCornerLights[i].intensity = curInt;
          rearCornerLights[i].distance = baseRearTailDistance;
          rearCornerLights[i].decay = 2.0;
        }
      }
    };

    setHeadlightMode = (lowVis: boolean) => {
      headlightsActive = lowVis;
      copLowVisUniform.value = lowVis ? 1.0 : 0.0;
      headlightBeams.visible = lowVis;
      wideMistMat.uniforms.uOpacity.value = lowVis ? baseMistOpacity : 0.0;
      for (let i = 0; i < spotLights.length; i++) {
        const l = spotLights[i];
        const isRight = Boolean(l.userData.isRightBeam);
        l.intensity = lowVis ? (isRight ? 529.0 : 391.0) : 0.0;
        l.distance = lowVis ? (isRight ? 140 : 110) : 1;
        l.decay = 1.5;
        l.castShadow = false;
      }
      if (nearSpillLight) {
        nearSpillLight.intensity = lowVis ? 11.0 : 0.0;
        nearSpillLight.distance = lowVis ? 12.0 : 1;
        nearSpillLight.decay = 2.0;
      }
      applyRearLightVisuals();
    };

    updateHeadlightFlares = (
      cameraPos: THREE.Vector3,
      cutsceneDamp = 0,
      victoryDamp = 0,
      suppressDriverFx = false,
    ) => {
      if (!headlightsActive || headlightHaloSprites.length === 0) return;
      const damp = THREE.MathUtils.clamp(cutsceneDamp, 0, 1);
      const vDamp = THREE.MathUtils.clamp(victoryDamp, 0, 1);

      const spotVictoryMul = THREE.MathUtils.lerp(1.0, 0.05, vDamp);
      for (let i = 0; i < spotLights.length; i++) {
        const l = spotLights[i];
        const isRight = Boolean(l.userData.isRightBeam);
        l.intensity = (isRight ? 529.0 : 391.0) * spotVictoryMul;
      }
      if (nearSpillLight) {
        nearSpillLight.intensity = 11.0 * spotVictoryMul;
      }
      const hideMist = suppressDriverFx || vDamp >= 0.99;
      headlightBeams.visible = headlightsActive && !hideMist;
      wideMistMat.uniforms.uOpacity.value = hideMist
        ? 0.0
        : baseMistOpacity * (1.0 - vDamp);

      const flareCutsceneMul = THREE.MathUtils.lerp(1.0, 0.35, damp);
      const flareVictoryMul = THREE.MathUtils.lerp(1.0, 0.0, vDamp);
      const totalFlareMul = suppressDriverFx ? 0.0 : Math.min(flareCutsceneMul, flareVictoryMul);

      if (totalFlareMul <= 0.005) {
        for (let i = 0; i < headlightHaloSprites.length; i++) {
          headlightHaloSprites[i].visible = false;
          (headlightHaloSprites[i].material as THREE.SpriteMaterial).opacity = 0;
        }
        return;
      }

      bodyGroup.getWorldQuaternion(_hlWorldQuat);
      _hlWorldFwd.set(0, 0, 1).applyQuaternion(_hlWorldQuat).normalize();
      for (let i = 0; i < headlightHaloSprites.length; i++) {
        const sprite = headlightHaloSprites[i];
        sprite.getWorldPosition(_hlWorldPos);
        _hlToCam.subVectors(cameraPos, _hlWorldPos).normalize();
        const align = _hlWorldFwd.dot(_hlToCam);
        const frontFactor = THREE.MathUtils.clamp((align - 0.22) / 0.78, 0, 1);
        const flare = frontFactor * frontFactor * Math.min(1, frontFactor * 1.2);
        const mat = sprite.material as THREE.SpriteMaterial;
        const nextOp = flare * 0.62 * totalFlareMul;
        mat.opacity = nextOp;
        sprite.visible = nextOp > 0.01;
        const scaleX = (0.52 + flare * 1.12) * totalFlareMul;
        const scaleY = (0.36 + flare * 0.66) * totalFlareMul;
        sprite.scale.set(scaleX, scaleY, 1);
      }
    };

    updateBrakeLights = (isBraking: boolean, dt: number) => {
      const target = isBraking ? 1.0 : 0.0;
      const speed = isBraking ? 16.0 : 8.5;
      const next = brakeBlend + (target - brakeBlend) * Math.min(1, dt * speed);
      if (Math.abs(next - brakeBlend) < 0.002 && Math.abs(target - next) < 0.002) {
        if (brakeBlend === target) return;
        brakeBlend = target;
      } else {
        brakeBlend = next;
      }
      applyRearLightVisuals();
    };

    snapCalibratedLightsToGlb = ({ minY, maxY, minZ, maxZ }) => {
      const bodyH = Math.max(0.6, maxY - minY);
      const frontY = Math.max(0.42, minY + bodyH * 0.34);
      const rearY = Math.max(0.48, minY + bodyH * 0.42);
      const frontFaceZ = maxZ + 0.08;
      const rearFaceZ = minZ + 0.02;

      for (let i = 0; i < headlightHaloSprites.length; i++) {
        const s = headlightHaloSprites[i];
        s.position.y = frontY;
        s.position.z = frontFaceZ;
      }
      wideMistMesh.position.y = frontY - 0.06;
      wideMistMesh.position.z = frontFaceZ + 0.06;

      for (let i = 0; i < spotLights.length; i++) {
        const l = spotLights[i];
        l.position.y = frontY + 0.08;
        l.position.z = frontFaceZ + 0.04;
      }
      if (nearSpillLight) {
        nearSpillLight.position.y = Math.max(0.42, frontY - 0.18);
        nearSpillLight.position.z = maxZ + 1.85;
      }
      for (let i = 0; i < tailHaloSprites.length; i++) {
        const s = tailHaloSprites[i];
        s.position.y = rearY;
        s.position.z = rearFaceZ;
      }
      for (let i = 0; i < rearCornerLights.length; i++) {
        rearCornerLights[i].position.y = Math.max(0.48, rearY - 0.22);
        rearCornerLights[i].position.z = minZ - 0.14;
      }
    };
  }

  // Spinning wheels
  const wheels: THREE.Group[] = [];
  [
    [-1.08, 1.44],
    [1.08, 1.44],
    [-1.08, -1.44],
    [1.08, -1.44],
  ].forEach(([wx, wz]) => {
    const wg = new THREE.Group();
    wg.position.set(wx, 0.44, wz);
    const tire = new THREE.Mesh(new THREE.CylinderGeometry(0.44, 0.44, 0.38, 14), tireMat);
    tire.rotation.z = Math.PI / 2;
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.4, 10), steelMat);
    rim.rotation.z = Math.PI / 2;
    wg.add(tire, rim);
    root.add(wg);
    wheels.push(wg);
    hideOnGlb.push(wg);
  });

  // Sleek overhead HP bar for combat feedback (thin profile, dark border, clear of roof & rear wing)
  const hpBarGroup = new THREE.Group();
  hpBarGroup.position.set(0, 2.85, 0);
  const hpBorder = new THREE.Mesh(
    new THREE.PlaneGeometry(1.86, 0.12),
    new THREE.MeshBasicMaterial({
      color: 0x020617,
      transparent: true,
      opacity: 0.65,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  hpBorder.renderOrder = 0;
  const hpBg = new THREE.Mesh(
    new THREE.PlaneGeometry(1.78, 0.082),
    new THREE.MeshBasicMaterial({
      color: 0x0f172a,
      transparent: true,
      opacity: 0.82,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  hpBg.position.z = 0.015;
  hpBg.renderOrder = 1;
  const hpFillMat = new THREE.MeshBasicMaterial({
    color: 0xef4444,
    side: THREE.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    depthWrite: false,
  });
  const hpFillMesh = new THREE.Mesh(new THREE.PlaneGeometry(1.74, 0.064), hpFillMat);
  hpFillMesh.position.z = 0.032;
  hpFillMesh.renderOrder = 2;
  // Crisp bloom-free 2D HUD overlay renders the tactical armor bar from this group's roof anchor
  hpBorder.visible = false;
  hpBg.visible = false;
  hpFillMesh.visible = false;
  hpBarGroup.add(hpBorder, hpBg, hpFillMesh);
  root.add(hpBarGroup);

  attachGlbToRig(
    root,
    bodyGroup,
    '/3d/police_interceptor_spec/base_basic_pbr.glb',
    ['/3d/police_interceptor_spec/texture_emissive.png', '/3d/POLICE INTERCEPTOR SPEC/texture_emissive.png'],
    {
      targetLength: 5.35,
      offsetY: 0.02,
      yaw: 0,
      emissiveIntensity: 1.45,
      hideObjects: hideOnGlb,
      onPlaced: (bounds) => {
        hpBarGroup.position.y = Math.max(hpBarGroup.position.y, bounds.maxY + 1.18);
        snapCalibratedLightsToGlb?.(bounds);
      },
    },
  );

  const updateHpBar = (ratio: number) => {
    const r = THREE.MathUtils.clamp(ratio, 0, 1);
    hpFillMesh.scale.x = Math.max(0.001, r);
    hpFillMesh.position.x = -(1 - r) * 0.87;
  };

  const wheelSpinOverlays = attachGlbWheelSpinOverlays(
    bodyGroup,
    '/3d/police_interceptor_spec/base_basic_pbr.glb',
    wheels,
  );

  // Full-size heavy pursuit interceptor proportions matching racer cars (6.53m × 2.50m × 2.10m)
  root.scale.setScalar(1.22);

  return {
    root,
    bodyGroup,
    redMat,
    blueMat,
    strobeLight,
    strobeRig,
    wheels,
    setWheelSpinBlur: wheelSpinOverlays,
    setHeadlightMode,
    updateHeadlightFlares,
    updateBrakeLights,
    hpBarGroup,
    hpFillMesh,
    hpFillMat,
    updateHpBar,
  };
}

// =========================================================================
// BIOME SCENERY & NIGHT LIGHTING BUILDERS (Cliffs, Forest, City, Desert, Snow)
// =========================================================================

const cityWindowTexCache = new Map<string, THREE.CanvasTexture>();

function getCityWindowTexture(accentHex: number, isNight: boolean, seed: number): THREE.CanvasTexture {
  const key = `${accentHex.toString(16)}_${isNight ? 'n' : 'd'}_${seed % 3}`;
  const cached = cityWindowTexCache.get(key);
  if (cached) return cached;

  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = isNight ? '#0b1220' : '#334155';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  const accent = `#${accentHex.toString(16).padStart(6, '0')}`;
  const cols = 6;
  const rows = 18;
  const cw = canvas.width / cols;
  const rh = canvas.height / rows;
  let rng = (seed + 1) * 9301 + 49297;
  const rand = () => {
    rng = (rng * 9301 + 49297) % 233280;
    return rng / 233280;
  };

  for (let r = 1; r < rows - 1; r++) {
    for (let c = 0; c < cols; c++) {
      const litRoll = rand();
      if (isNight) {
        if (litRoll > 0.38) {
          ctx.fillStyle =
            litRoll > 0.88 ? accent : litRoll > 0.68 ? '#fde68a' : '#bae6fd';
        } else {
          ctx.fillStyle = '#111827';
        }
      } else {
        ctx.fillStyle = litRoll > 0.55 ? '#94a3b8' : '#1e293b';
      }
      ctx.fillRect(c * cw + 4, r * rh + 3, cw - 8, rh - 6);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  cityWindowTexCache.set(key, tex);
  return tex;
}

export function buildSkyscraperRig(
  accentHex: number,
  isNight: boolean,
  seed: number,
  isTerra = true,
): { group: THREE.Group; height: number; beacon: THREE.Mesh | null } {
  const group = new THREE.Group();
  const baseW = 9.5 + (seed % 4) * 3.2;
  const baseD = 9.5 + ((seed * 3) % 4) * 2.8;
  const totalH = 30 + (seed % 6) * 11;

  const winTex = getCityWindowTexture(accentHex, isNight, seed);
  const bodyMat = new THREE.MeshStandardMaterial({
    map: winTex,
    emissive: isNight ? 0xffffff : 0x000000,
    emissiveMap: isNight ? winTex : null,
    emissiveIntensity: isNight ? 0.92 : 0.0,
    roughness: isNight ? 0.42 : 0.55,
    metalness: 0.48,
  });
  const concreteMat = new THREE.MeshStandardMaterial({
    color: isNight ? 0x111827 : 0x475569,
    roughness: 0.85,
    metalness: 0.25,
  });

  const hideOnGlb: THREE.Object3D[] = [];

  const lower = new THREE.Mesh(new THREE.BoxGeometry(baseW, totalH, baseD), bodyMat);
  lower.position.y = totalH * 0.5;
  group.add(lower);
  hideOnGlb.push(lower);

  const upperH = totalH * 0.28;
  const upper = new THREE.Mesh(new THREE.BoxGeometry(baseW * 0.72, upperH, baseD * 0.72), bodyMat);
  upper.position.y = totalH + upperH * 0.48;
  group.add(upper);
  hideOnGlb.push(upper);

  const roofTrim = new THREE.Mesh(
    new THREE.BoxGeometry(baseW * 0.78, 0.75, baseD * 0.78),
    new THREE.MeshBasicMaterial({ color: isNight ? accentHex : 0x64748b }),
  );
  roofTrim.position.y = totalH + upperH * 0.96;
  group.add(roofTrim);
  hideOnGlb.push(roofTrim);

  let beacon: THREE.Mesh | null = null;
  let spire: THREE.Mesh | null = null;
  if (seed % 2 === 0) {
    const spireH = 8 + (seed % 3) * 4;
    spire = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.45, spireH, 6), concreteMat);
    spire.position.y = totalH + upperH + spireH * 0.5;
    group.add(spire);
    const beaconColor = seed % 4 === 0 ? accentHex : 0xff2a4b;
    beacon = createOpticalBeaconRig(beaconColor, 0.42, {
      cadence: seed % 6 === 0 ? 'double' : 'aviation',
      phaseOffset: (seed * 0.31) % 1,
    });
    beacon.position.y = totalH + upperH + spireH + 0.3;
    group.add(beacon);
  }

  // Glowing horizontal neon sign band near street level on night cities
  if (isNight && seed % 3 === 0) {
    const neonBand = new THREE.Mesh(
      new THREE.BoxGeometry(baseW + 0.4, 1.35, baseD + 0.4),
      new THREE.MeshBasicMaterial({ color: accentHex }),
    );
    neonBand.position.y = Math.min(totalH * 0.58, 18);
    group.add(neonBand);
    hideOnGlb.push(neonBand);
  }

  // Place realistic Terra building GLBs strictly on Terra city buildings matching floor tier & day/night
  const heightTier = seed % 6;
  if (isTerra) {
    let glbUrl: string | null = null;
    let emissiveUrls: string[] = [];
    let targetHeight = totalH + upperH;
    let maxHorizWidth = Math.max(baseW, baseD) * 1.15;
    let roofNorm = 0.9;

    if (isNight) {
      if (heightTier >= 2) {
        // 13-floor night skyscraper on tall Terra night skyscraper slots
        glbUrl = '/3d/home_13_night/base_basic_pbr.glb';
        emissiveUrls = ['/3d/home_13_night/texture_emissive.png', '/3d/Home 13 Night/texture_emissive.png'];
        targetHeight = totalH + upperH;
        maxHorizWidth = 22;
        roofNorm = 0.93;
      } else if (heightTier === 1) {
        // 7-floor night building on medium-height Terra night slots
        glbUrl = '/3d/home_7_night/base_basic_pbr.glb';
        emissiveUrls = ['/3d/home_7_night/texture_emissive.png', '/3d/Home 7 Night/texture_emissive.png'];
        targetHeight = Math.min(totalH + upperH, 48);
        maxHorizWidth = 20;
        roofNorm = 0.855;
      } else {
        // 15-floor wide office building replacing remaining procedural matchbox skyscrapers
        glbUrl = '/3d/home_15_office/base_basic_pbr.glb';
        targetHeight = 52;
        maxHorizWidth = 26;
        roofNorm = 0.885;
      }
    } else {
      if (heightTier >= 2) {
        // 15-floor office skyscraper on tall Terra day slots
        glbUrl = '/3d/home_15_office/base_basic_pbr.glb';
        targetHeight = totalH + upperH;
        maxHorizWidth = 26;
        roofNorm = 0.885;
      } else {
        // 5-floor white day building on shorter Terra day slots
        glbUrl = '/3d/home_white_5_day/base_basic_pbr.glb';
        emissiveUrls = ['/3d/home_white_5_day/texture_emissive.png', '/3d/Home white 5 day/texture_emissive.png'];
        targetHeight = Math.min(totalH, 34);
        maxHorizWidth = 22;
        roofNorm = 0.815;
      }
    }

    if (glbUrl) {
      attachGlbToRig(group, group, glbUrl, emissiveUrls, {
        targetHeight,
        maxHorizWidth,
        yaw: 0,
        emissiveIntensity: isNight ? 1.55 : 0.85,
        hideObjects: hideOnGlb,
        shareMaterials: true,
        onPlaced: ({ minY, maxY, modelRoot }) => {
          if (isNight && glbUrl === '/3d/home_15_office/base_basic_pbr.glb') {
            applyHome15NightGrading(modelRoot);
          }
          // Anchor antenna directly onto the true flat roof slab (not floating above tiny roof vents/parapets)
          const roofY = minY + (maxY - minY) * roofNorm;
          if (spire) {
            const rawSpireH = (spire.geometry as THREE.CylinderGeometry).parameters.height;
            const spireScaleY = 0.55;
            spire.scale.y = spireScaleY;
            const finalSpireH = rawSpireH * spireScaleY;
            spire.position.y = roofY + finalSpireH * 0.5 - 1.2;
            if (beacon) beacon.position.y = roofY + finalSpireH - 1.0;
          } else if (beacon) {
            beacon.position.y = roofY + 0.3;
          }
        },
      });
    }
  }

  return { group, height: totalH + upperH + 10, beacon };
}

const home15NightMatCache = new Map<string, THREE.Material>();

/**
 * Aligns the bright daytime Home 15 office GLB material into the same dark moody
 * slate-indigo night-city palette as Home 13 Night and Home 7 Night.
 * Cached per source material UUID so daytime Terra cities stay untouched with zero VRAM leak.
 */
export function applyHome15NightGrading(modelRoot: THREE.Object3D): void {
  const getGradedMat = (srcMat: THREE.Material): THREE.Material => {
    if (!(srcMat instanceof THREE.MeshStandardMaterial)) return srcMat;
    const cached = home15NightMatCache.get(srcMat.uuid);
    if (cached) return cached;

    const cloned = srcMat.clone();
    // Pull white/light-grey concrete & pale daytime glass down into dark night slate-charcoal
    cloned.color.setHex(0x3b4459);
    cloned.roughness = 0.62;
    cloned.metalness = 0.26;
    cloned.envMapIntensity = 0.24;
    cloned.emissive.setHex(0x000000);
    cloned.emissiveIntensity = 0;
    cloned.fog = true;
    cloned.side = THREE.DoubleSide;
    if (cloned.map) {
      const targetAniso = getOptimalPbrAnisotropy(4);
      let texChanged = false;
      if (cloned.map.colorSpace !== THREE.SRGBColorSpace) {
        cloned.map.colorSpace = THREE.SRGBColorSpace;
        texChanged = true;
      }
      if (cloned.map.anisotropy !== targetAniso) {
        cloned.map.anisotropy = targetAniso;
        texChanged = true;
      }
      if (texChanged) cloned.map.needsUpdate = true;
    }
    cloned.needsUpdate = true;
    cloned.userData.sharedMaterial = true;
    home15NightMatCache.set(srcMat.uuid, cloned);
    return cloned;
  };

  modelRoot.traverse((obj) => {
    if (!(obj as THREE.Mesh).isMesh) return;
    const mesh = obj as THREE.Mesh;
    if (Array.isArray(mesh.material)) {
      mesh.material = mesh.material.map(getGradedMat);
    } else if (mesh.material) {
      mesh.material = getGradedMat(mesh.material);
    }
    mesh.userData.sharedMaterial = true;
  });
}

export interface PineTreePartTemplate {
  geometry: THREE.BufferGeometry;
  material: THREE.Material;
  localMatrix: THREE.Matrix4;
  isLeaves: boolean;
}

let pineTreeTemplatePromise: Promise<PineTreePartTemplate[] | null> | null = null;
const pineFallbackTrunkMat = new THREE.MeshStandardMaterial({ color: 0x3b2314, roughness: 0.95 });
const pineFallbackLeafMat = new THREE.MeshStandardMaterial({ color: 0x166534, roughness: 0.86, flatShading: true });
const pineFallbackSnowLeafMat = new THREE.MeshStandardMaterial({ color: 0x1e403a, roughness: 0.86, flatShading: true });
const pineFallbackSnowMat = new THREE.MeshStandardMaterial({ color: 0xe2f2ff, roughness: 0.72, flatShading: true });
const pineFallbackGeos = {
  trunk: new THREE.CylinderGeometry(0.42, 0.68, 3.8, 7),
  tiers: [
    { r: 3.4, h: 4.8, y: 4.6, geo: new THREE.ConeGeometry(3.4, 4.8, 7), cap: null as THREE.BufferGeometry | null },
    { r: 2.75, h: 4.4, y: 7.4, geo: new THREE.ConeGeometry(2.75, 4.4, 7), cap: new THREE.ConeGeometry(2.75 * 0.78, 4.4 * 0.56, 7) },
    { r: 2.0, h: 3.8, y: 9.8, geo: new THREE.ConeGeometry(2.0, 3.8, 7), cap: new THREE.ConeGeometry(2.0 * 0.78, 3.8 * 0.56, 7) },
    { r: 1.2, h: 2.8, y: 11.8, geo: new THREE.ConeGeometry(1.2, 2.8, 7), cap: new THREE.ConeGeometry(1.2 * 0.78, 2.8 * 0.56, 7) },
  ],
};

export function loadPineTreeTemplate(): Promise<PineTreePartTemplate[] | null> {
  if (pineTreeTemplatePromise) return pineTreeTemplatePromise;
  const glbUrl = '/3d/tree_small/pine_tree-v1.glb';
  pineTreeTemplatePromise = loadGlbSceneOnce(glbUrl).then((sourceScene) => {
    if (!sourceScene) return null;
    sourceScene.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(sourceScene);
    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    box.getSize(size);
    box.getCenter(center);

    const targetHeight = 14.5;
    const maxHorizWidth = 10.5;
    const offsetY = -0.25;
    const horizMax = Math.max(size.x, size.z, 0.001);
    const scale = Math.min(targetHeight / Math.max(size.y, 0.001), maxHorizWidth / horizMax);

    const normRoot = new THREE.Matrix4().compose(
      new THREE.Vector3(-center.x * scale, -box.min.y * scale + offsetY, -center.z * scale),
      new THREE.Quaternion(),
      new THREE.Vector3(scale, scale, scale),
    );

    const parts: PineTreePartTemplate[] = [];
    sourceScene.traverse((obj) => {
      if (!(obj as THREE.Mesh).isMesh) return;
      const mesh = obj as THREE.Mesh;
      const srcMat = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
      const mat = srcMat.clone();
      const matName = (mat.name || '').toLowerCase();
      const isLeaves = matName.includes('leaves') || (mat instanceof THREE.MeshStandardMaterial && (mat.transparent || mat.alphaTest > 0));
      if (mat instanceof THREE.MeshStandardMaterial) {
        if (isLeaves) {
          mat.alphaTest = 0.18;
          mat.transparent = false;
          mat.depthWrite = true;
          mat.side = THREE.DoubleSide;
          if (mat.map) {
            mat.map.wrapS = THREE.ClampToEdgeWrapping;
            mat.map.wrapT = THREE.ClampToEdgeWrapping;
            mat.map.anisotropy = 4;
            mat.map.needsUpdate = true;
          }
        }
        mat.needsUpdate = true;
      }
      const localMatrix = new THREE.Matrix4().multiplyMatrices(normRoot, mesh.matrixWorld);
      parts.push({
        geometry: mesh.geometry,
        material: mat,
        localMatrix,
        isLeaves,
      });
    });
    return parts.length > 0 ? parts : null;
  });
  return pineTreeTemplatePromise;
}

export interface WhiteDayHousePartTemplate {
  geometry: THREE.BufferGeometry;
  material: THREE.Material;
  localMatrix: THREE.Matrix4;
}

let whiteDayHouseTemplatePromise: Promise<WhiteDayHousePartTemplate[] | null> | null = null;

export function loadWhiteDayHouseTemplate(): Promise<WhiteDayHousePartTemplate[] | null> {
  if (whiteDayHouseTemplatePromise) return whiteDayHouseTemplatePromise;
  const glbUrl = '/3d/home_white_5_day/base_basic_pbr.glb';
  whiteDayHouseTemplatePromise = loadGlbSceneOnce(glbUrl).then((sourceScene) => {
    if (!sourceScene) return null;
    sourceScene.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(sourceScene);
    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    box.getSize(size);
    box.getCenter(center);

    const targetHeight = 25.0;
    const maxHorizWidth = 21.0;
    const offsetY = -0.35;
    const horizMax = Math.max(size.x, size.z, 0.001);
    const scale = Math.min(targetHeight / Math.max(size.y, 0.001), maxHorizWidth / horizMax);

    const normRoot = new THREE.Matrix4().compose(
      new THREE.Vector3(-center.x * scale, -box.min.y * scale + offsetY, -center.z * scale),
      new THREE.Quaternion(),
      new THREE.Vector3(scale, scale, scale),
    );

    const parts: WhiteDayHousePartTemplate[] = [];
    sourceScene.traverse((obj) => {
      if (!(obj as THREE.Mesh).isMesh) return;
      const mesh = obj as THREE.Mesh;
      const srcMat = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
      const mat = srcMat.clone();
      if (mat instanceof THREE.MeshStandardMaterial) {
        if (!mat.roughnessMap) {
          mat.roughness = 0.82;
          mat.metalness = 0.05;
        }
        mat.envMapIntensity = 0.72;
        if (mat.map) {
          mat.map.colorSpace = THREE.SRGBColorSpace;
          mat.map.anisotropy = 4;
          mat.map.needsUpdate = true;
        }
        mat.needsUpdate = true;
      }
      const localMatrix = new THREE.Matrix4().multiplyMatrices(normRoot, mesh.matrixWorld);
      parts.push({
        geometry: mesh.geometry,
        material: mat,
        localMatrix,
      });
    });
    return parts.length > 0 ? parts : null;
  });
  return whiteDayHouseTemplatePromise;
}

export interface MagmaCanyonPartTemplate {
  geometry: THREE.BufferGeometry;
  material: THREE.Material;
  localMatrix: THREE.Matrix4;
}

let magmaCanyonAresTemplatePromise: Promise<MagmaCanyonPartTemplate[] | null> | null = null;
let magmaCanyonAresPbrPromise: Promise<MagmaCanyonPartTemplate[] | null> | null = null;

export function loadMagmaCanyonAresTemplate(preferPbr = false): Promise<MagmaCanyonPartTemplate[] | null> {
  if (preferPbr && magmaCanyonAresPbrPromise) return magmaCanyonAresPbrPromise;
  if (!preferPbr && magmaCanyonAresTemplatePromise) return magmaCanyonAresTemplatePromise;
  const glbUrl = preferPbr
    ? '/3d/Magma_Canyon_Ares IV/base_basic_pbr.glb'
    : '/3d/Magma_Canyon_Ares IV/base_basic_shaded.glb';
  const promise = loadGlbSceneOnce(
    glbUrl,
    preferPbr ? { preferPbr: true, maxTextureSize: 2048 } : undefined,
  ).then((sourceScene) => {
    if (!sourceScene) return null;
    sourceScene.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(sourceScene);
    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    box.getSize(size);
    box.getCenter(center);

    // Uniformly normalize by horizontal span so every InstancedMesh instance scales proportionally
    // on all 3 axes (zero stretched skinny tubes; base sits flat at y = 0).
    const maxHoriz = Math.max(size.x, size.z, 0.001);
    const s = 1.0 / maxHoriz;

    const normRoot = new THREE.Matrix4().compose(
      new THREE.Vector3(-center.x * s, -box.min.y * s, -center.z * s),
      new THREE.Quaternion(),
      new THREE.Vector3(s, s, s),
    );

    const parts: MagmaCanyonPartTemplate[] = [];
    sourceScene.traverse((obj) => {
      if (!(obj as THREE.Mesh).isMesh) return;
      const mesh = obj as THREE.Mesh;
      const srcMat = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
      const mat = srcMat.clone();
      if (mat instanceof THREE.MeshStandardMaterial) {
        mat.color.setHex(0xe8c4aa);
        mat.roughness = 0.92;
        mat.metalness = 0.03;
        mat.envMapIntensity = 0.36;
        mat.fog = true;
        mat.side = THREE.DoubleSide;
        if (mat.map) {
          mat.map.colorSpace = THREE.SRGBColorSpace;
          mat.map.anisotropy = 4;
          mat.map.needsUpdate = true;
          mat.emissiveMap = mat.map;
          mat.emissive = new THREE.Color(0xff5a1f);
          mat.emissiveIntensity = 0.22;
        }
        mat.needsUpdate = true;
      }
      const localMatrix = new THREE.Matrix4().multiplyMatrices(normRoot, mesh.matrixWorld);
      parts.push({
        geometry: mesh.geometry,
        material: mat,
        localMatrix,
      });
    });
    return parts.length > 0 ? parts : null;
  });
  if (preferPbr) {
    magmaCanyonAresPbrPromise = promise;
  } else {
    magmaCanyonAresTemplatePromise = promise;
  }
  return promise;
}

// Measured directly from /3d/MARS FLAT-TOP MESA/base_basic_pbr.glb bounds:
// size = (1.8154, 0.4809, 1.7116), min.y = 0 -> natural H/W ≈ 0.2649 (W ≈ 3.78 * H)
export const MARS_MESA_NAT_H_OVER_W = 0.2649;

export interface MarsMesaProportionProfile {
  archetype: number;
  hMult: number;
  wMult: number;
  dMult: number;
  yaw: number;
  tiltX: number;
  tiltZ: number;
}

const MARS_MESA_ARCHETYPES: ReadonlyArray<{ h: number; w: number; d: number }> = [
  { h: 1.0, w: 1.0, d: 0.96 },   // 0: Classic stepped plateau
  { h: 1.32, w: 0.88, d: 0.92 }, // 1: Tall citadel butte
  { h: 0.82, w: 1.28, d: 1.06 }, // 2: Broad sweeping shelf
  { h: 1.4, w: 1.18, d: 1.14 },  // 3: Monumental bastion
  { h: 0.96, w: 1.36, d: 0.86 }, // 4: Elongated canyon ridge
  { h: 0.74, w: 1.12, d: 1.22 }, // 5: Low wide talus outcrop
];

export function getMarsMesaProportionProfile(seed: number): MarsMesaProportionProfile {
  const idx = Math.abs(Math.floor(seed));
  const archetype = idx % MARS_MESA_ARCHETYPES.length;
  const base = MARS_MESA_ARCHETYPES[archetype];
  const j1 = Math.abs(Math.sin(idx * 12.9898 + 41.721) * 43758.5453) % 1;
  const j2 = Math.abs(Math.sin(idx * 39.3468 + 19.137) * 24634.6345) % 1;
  const j3 = Math.abs(Math.sin(idx * 73.156 + 7.419) * 19583.7131) % 1;
  const j4 = Math.abs(Math.sin(idx * 91.773 + 53.219) * 31947.2713) % 1;
  return {
    archetype,
    hMult: base.h * (0.93 + j1 * 0.14),
    wMult: base.w * (0.93 + j2 * 0.14),
    dMult: base.d * (0.93 + j3 * 0.14),
    yaw: j4 * Math.PI * 2,
    tiltX: (j1 - 0.5) * 0.055,
    tiltZ: (j3 - 0.5) * 0.055,
  };
}

let marsFlatTopMesaTemplatePromise: Promise<MagmaCanyonPartTemplate[] | null> | null = null;
let marsFlatTopMesaPbrPromise: Promise<MagmaCanyonPartTemplate[] | null> | null = null;

/**
 * Compute an sRGB-calibrated rock multiplier tint that shifts the pale sandy-peach
 * MARS FLAT-TOP MESA albedo texture into the exact hue, saturation, and value of
 * each planet's neighboring canyon cliffs and terrain (without crushing shadows).
 */
export function computeMarsMesaTint(
  groundHex = 0x6b2c1d,
  cliffHex = 0x3b1712,
  timeOfDay = 'dusk',
  out?: THREE.Color,
): THREE.Color {
  const gR = ((groundHex >> 16) & 255) / 255;
  const gG = ((groundHex >> 8) & 255) / 255;
  const gB = (groundHex & 255) / 255;
  const cR = ((cliffHex >> 16) & 255) / 255;
  const cG = ((cliffHex >> 8) & 255) / 255;
  const cB = (cliffHex & 255) / 255;

  const bR = gR * 0.72 + cR * 0.28;
  const bG = gG * 0.72 + cG * 0.28;
  const bB = gB * 0.72 + cB * 0.28;
  const maxC = Math.max(bR, bG, bB, 0.001);

  // Pull 82% toward the planet's rock hue while preserving readable sedimentary strata
  const hueMix = 0.82;
  const hR = 1.0 * (1 - hueMix) + (bR / maxC) * hueMix;
  const hG = 1.0 * (1 - hueMix) + (bG / maxC) * hueMix;
  const hB = 1.0 * (1 - hueMix) + (bB / maxC) * hueMix;

  const val = timeOfDay === 'night' ? 0.36 : timeOfDay === 'day' ? 0.74 : 0.60;
  const target = out ?? new THREE.Color();
  target.setRGB(
    Math.min(1.0, hR * val),
    Math.min(1.0, hG * val),
    Math.min(1.0, hB * val),
    THREE.SRGBColorSpace,
  );
  return target;
}

const marsMesaTintedMatCache = new Map<string, THREE.Material>();

export function loadMarsFlatTopMesaTemplate(preferPbr = false): Promise<MagmaCanyonPartTemplate[] | null> {
  if (preferPbr && marsFlatTopMesaPbrPromise) return marsFlatTopMesaPbrPromise;
  if (!preferPbr && marsFlatTopMesaTemplatePromise) return marsFlatTopMesaTemplatePromise;
  const glbUrl = preferPbr
    ? '/3d/MARS FLAT-TOP MESA/base_basic_pbr.glb'
    : '/3d/MARS FLAT-TOP MESA/base_basic_shaded.glb';
  const promise = loadGlbSceneOnce(
    glbUrl,
    preferPbr ? { preferPbr: true, maxTextureSize: 2048 } : undefined,
  ).then((sourceScene) => {
    if (!sourceScene) return null;
    sourceScene.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(sourceScene);
    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    box.getSize(size);
    box.getCenter(center);

    // Uniformly normalize horizontally so natural W:D:H (≈3.78:3.56:1.0) is preserved
    // and the flared scree apron sits strictly flat at y = 0.
    const maxHoriz = Math.max(size.x, size.z, 0.001);
    const s = 1.0 / maxHoriz;

    const normRoot = new THREE.Matrix4().compose(
      new THREE.Vector3(-center.x * s, -box.min.y * s, -center.z * s),
      new THREE.Quaternion(),
      new THREE.Vector3(s, s, s),
    );

    const parts: MagmaCanyonPartTemplate[] = [];
    sourceScene.traverse((obj) => {
      if (!(obj as THREE.Mesh).isMesh) return;
      const mesh = obj as THREE.Mesh;
      const srcMat = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
      const mat = srcMat.clone();
      if (mat instanceof THREE.MeshStandardMaterial) {
        // Pure dry Martian sandstone rock — per-planet color arrives via instanceColor
        // Low envMapIntensity prevents pale sky glare from washing the flat top out to beige-pink
        mat.color.setHex(0xffffff);
        mat.roughness = 0.96;
        mat.metalness = 0.03;
        mat.envMapIntensity = 0.16;
        mat.emissive.setHex(0x000000);
        mat.emissiveIntensity = 0;
        mat.fog = true;
        mat.side = THREE.DoubleSide;
        if (mat.map) {
          mat.map.colorSpace = THREE.SRGBColorSpace;
          mat.map.anisotropy = 4;
          mat.map.needsUpdate = true;
        }
        mat.needsUpdate = true;
      }
      const localMatrix = new THREE.Matrix4().multiplyMatrices(normRoot, mesh.matrixWorld);
      parts.push({
        geometry: mesh.geometry,
        material: mat,
        localMatrix,
      });
    });
    return parts.length > 0 ? parts : null;
  });
  if (preferPbr) {
    marsFlatTopMesaPbrPromise = promise;
  } else {
    marsFlatTopMesaTemplatePromise = promise;
  }
  return promise;
}

let diamondOreAresTemplatePromise: Promise<MagmaCanyonPartTemplate[] | null> | null = null;
let diamondOreAresPbrPromise: Promise<MagmaCanyonPartTemplate[] | null> | null = null;

export function loadDiamondOreAresTemplate(preferPbr = false): Promise<MagmaCanyonPartTemplate[] | null> {
  if (preferPbr && diamondOreAresPbrPromise) return diamondOreAresPbrPromise;
  if (!preferPbr && diamondOreAresTemplatePromise) return diamondOreAresTemplatePromise;
  const glbUrl = preferPbr
    ? '/3d/Diamond_for_Ares IV/base_basic_pbr.glb'
    : '/3d/Diamond_for_Ares IV/base_basic_shaded.glb';
  const emissiveUrl = '/3d/Diamond_for_Ares IV/texture_emissive.png';
  const promise = Promise.all([
    loadGlbSceneOnce(glbUrl, preferPbr ? { preferPbr: true, maxTextureSize: 2048 } : undefined),
    loadFirstEmissiveTexture([emissiveUrl]),
  ]).then(([sourceScene, emissiveTex]) => {
    if (!sourceScene) return null;
    sourceScene.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(sourceScene);
    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    box.getSize(size);
    box.getCenter(center);

    // Uniformly normalize horizontally so every InstancedMesh cluster keeps natural proportions
    // and sits strictly with its lowest rock plinth at y = 0.
    const maxHoriz = Math.max(size.x, size.z, 0.001);
    const s = 1.0 / maxHoriz;

    const normRoot = new THREE.Matrix4().compose(
      new THREE.Vector3(-center.x * s, -box.min.y * s, -center.z * s),
      new THREE.Quaternion(),
      new THREE.Vector3(s, s, s),
    );

    const parts: MagmaCanyonPartTemplate[] = [];
    sourceScene.traverse((obj) => {
      if (!(obj as THREE.Mesh).isMesh) return;
      const mesh = obj as THREE.Mesh;
      const srcMat = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
      const mat = srcMat.clone();
      if (mat instanceof THREE.MeshStandardMaterial) {
        // Warm crimson-dusk harmonized base so dark stone blends naturally with Olympus Caldera
        mat.color.setHex(0xdcd0cc);
        mat.roughness = 0.62;
        mat.metalness = 0.14;
        mat.envMapIntensity = 0.48;
        mat.fog = true;
        mat.side = THREE.DoubleSide;
        if (mat.map) {
          mat.map.colorSpace = THREE.SRGBColorSpace;
          mat.map.anisotropy = 4;
          mat.map.needsUpdate = true;
        }
        if (emissiveTex) {
          // Dedicated 2K mask: stone plinth is pure black (matte & grounded), ONLY cyan crystal shards glow
          mat.emissiveMap = emissiveTex;
          mat.emissive = new THREE.Color(0x52d8f0);
          mat.emissiveIntensity = 0.42;
        }
        mat.needsUpdate = true;
      }
      const localMatrix = new THREE.Matrix4().multiplyMatrices(normRoot, mesh.matrixWorld);
      parts.push({
        geometry: mesh.geometry,
        material: mat,
        localMatrix,
      });
    });
    return parts.length > 0 ? parts : null;
  });
  if (preferPbr) {
    diamondOreAresPbrPromise = promise;
  } else {
    diamondOreAresTemplatePromise = promise;
  }
  return promise;
}

let saguaroCactusTemplatePromise: Promise<MagmaCanyonPartTemplate[] | null> | null = null;

export function loadSaguaroCactusTemplate(): Promise<MagmaCanyonPartTemplate[] | null> {
  if (saguaroCactusTemplatePromise) return saguaroCactusTemplatePromise;
  // Note: folder name on disk & GitHub uses Cyrillic capital 'С' (U+0421)
  const glbUrl = '/3d/\u0421actus/base_basic_pbr.glb';
  saguaroCactusTemplatePromise = loadGlbSceneOnce(glbUrl).then((sourceScene) => {
    if (!sourceScene) return null;
    sourceScene.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(sourceScene);
    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    box.getSize(size);
    box.getCenter(center);

    // Uniformly normalize by height so every InstancedMesh instance sits strictly flat at y = 0
    // with unit height = 1.0, allowing natural varied height/width/depth scaling per cactus.
    const maxHeight = Math.max(size.y, 0.001);
    const s = 1.0 / maxHeight;

    const normRoot = new THREE.Matrix4().compose(
      new THREE.Vector3(-center.x * s, -box.min.y * s, -center.z * s),
      new THREE.Quaternion(),
      new THREE.Vector3(s, s, s),
    );

    const parts: MagmaCanyonPartTemplate[] = [];
    sourceScene.traverse((obj) => {
      if (!(obj as THREE.Mesh).isMesh) return;
      const mesh = obj as THREE.Mesh;
      const srcMat = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
      const mat = srcMat.clone();
      if (mat instanceof THREE.MeshStandardMaterial) {
        mat.color.setHex(0xffffff);
        mat.roughness = 0.84;
        mat.metalness = 0.02;
        mat.envMapIntensity = 0.42;
        mat.fog = true;
        mat.side = THREE.DoubleSide;
        if (mat.map) {
          mat.map.colorSpace = THREE.SRGBColorSpace;
          mat.map.anisotropy = 4;
          mat.map.needsUpdate = true;
        }
        mat.needsUpdate = true;
      }
      const localMatrix = new THREE.Matrix4().multiplyMatrices(normRoot, mesh.matrixWorld);
      parts.push({
        geometry: mesh.geometry,
        material: mat,
        localMatrix,
      });
    });
    return parts.length > 0 ? parts : null;
  });
  return saguaroCactusTemplatePromise;
}

let cappedCanyonSpireTemplatePromise: Promise<MagmaCanyonPartTemplate[] | null> | null = null;
let cappedCanyonSpirePbrPromise: Promise<MagmaCanyonPartTemplate[] | null> | null = null;

export function loadCappedCanyonSpireTemplate(preferPbr = false): Promise<MagmaCanyonPartTemplate[] | null> {
  if (preferPbr && cappedCanyonSpirePbrPromise) return cappedCanyonSpirePbrPromise;
  if (!preferPbr && cappedCanyonSpireTemplatePromise) return cappedCanyonSpireTemplatePromise;
  const glbUrl = preferPbr
    ? '/3d/CAPPED CANYON SPIRE/base_basic_pbr.glb'
    : '/3d/CAPPED CANYON SPIRE/base_basic_shaded.glb';
  const promise = loadGlbSceneOnce(
    glbUrl,
    preferPbr ? { preferPbr: true, maxTextureSize: 2048 } : undefined,
  ).then((sourceScene) => {
    if (!sourceScene) return null;
    sourceScene.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(sourceScene);
    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    box.getSize(size);
    box.getCenter(center);

    // Uniformly normalize by height so every InstancedMesh instance sits strictly flat at y = 0
    // with unit height = 1.0, preserving natural spire proportions.
    const maxHeight = Math.max(size.y, 0.001);
    const s = 1.0 / maxHeight;

    const normRoot = new THREE.Matrix4().compose(
      new THREE.Vector3(-center.x * s, -box.min.y * s, -center.z * s),
      new THREE.Quaternion(),
      new THREE.Vector3(s, s, s),
    );

    const parts: MagmaCanyonPartTemplate[] = [];
    sourceScene.traverse((obj) => {
      if (!(obj as THREE.Mesh).isMesh) return;
      const mesh = obj as THREE.Mesh;
      const srcMat = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
      const mat = srcMat.clone();
      if (mat instanceof THREE.MeshStandardMaterial) {
        mat.color.setHex(0xffffff);
        mat.roughness = 0.84;
        mat.metalness = 0.08;
        mat.envMapIntensity = 0.45;
        mat.fog = true;
        mat.side = THREE.DoubleSide;
        if (mat.map) {
          mat.map.colorSpace = THREE.SRGBColorSpace;
          mat.map.anisotropy = 4;
          mat.map.needsUpdate = true;
        }
        if (mat.emissiveMap) {
          mat.emissiveIntensity = Math.min(mat.emissiveIntensity || 0.35, 0.45);
        }
        mat.needsUpdate = true;
      }
      const localMatrix = new THREE.Matrix4().multiplyMatrices(normRoot, mesh.matrixWorld);
      parts.push({
        geometry: mesh.geometry,
        material: mat,
        localMatrix,
      });
    });
    return parts.length > 0 ? parts : null;
  });
  if (preferPbr) {
    cappedCanyonSpirePbrPromise = promise;
  } else {
    cappedCanyonSpireTemplatePromise = promise;
  }
  return promise;
}

let glacialIceSpireTemplatePromise: Promise<MagmaCanyonPartTemplate[] | null> | null = null;
let glacialIceSpirePbrPromise: Promise<MagmaCanyonPartTemplate[] | null> | null = null;

export function loadGlacialIceSpireTemplate(preferPbr = false): Promise<MagmaCanyonPartTemplate[] | null> {
  if (preferPbr && glacialIceSpirePbrPromise) return glacialIceSpirePbrPromise;
  if (!preferPbr && glacialIceSpireTemplatePromise) return glacialIceSpireTemplatePromise;
  const glbUrl = preferPbr
    ? '/3d/GLACIAL ICE SPIRE CLUSTER/base_basic_pbr.glb'
    : '/3d/GLACIAL ICE SPIRE CLUSTER/base_basic_shaded.glb';
  const emissiveUrl = '/3d/GLACIAL ICE SPIRE CLUSTER/texture_emissive.png';
  const promise = Promise.all([
    loadGlbSceneOnce(glbUrl, preferPbr ? { preferPbr: true, maxTextureSize: 2048 } : undefined),
    loadFirstEmissiveTexture([emissiveUrl]),
  ]).then(([sourceScene, emissiveTex]) => {
    if (!sourceScene) return null;
    sourceScene.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(sourceScene);
    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    box.getSize(size);
    box.getCenter(center);

    // Uniformly normalize by height so every InstancedMesh cluster sits strictly flat at y = 0
    // with unit height = 1.0, preserving natural glacial spire proportions.
    const maxHeight = Math.max(size.y, 0.001);
    const s = 1.0 / maxHeight;

    const normRoot = new THREE.Matrix4().compose(
      new THREE.Vector3(-center.x * s, -box.min.y * s, -center.z * s),
      new THREE.Quaternion(),
      new THREE.Vector3(s, s, s),
    );

    const parts: MagmaCanyonPartTemplate[] = [];
    sourceScene.traverse((obj) => {
      if (!(obj as THREE.Mesh).isMesh) return;
      const mesh = obj as THREE.Mesh;
      const srcMat = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
      const mat = srcMat.clone();
      if (mat instanceof THREE.MeshStandardMaterial) {
        mat.color.setHex(0xf0f8ff);
        mat.roughness = 0.42;
        mat.metalness = 0.14;
        mat.envMapIntensity = 0.58;
        mat.fog = true;
        mat.side = THREE.DoubleSide;
        if (mat.map) {
          mat.map.colorSpace = THREE.SRGBColorSpace;
          mat.map.anisotropy = 4;
          mat.map.needsUpdate = true;
        }
        if (emissiveTex) {
          // Dedicated 2K mask: rock base stays dark & grounded, ONLY crystalline ice faces glow
          mat.emissiveMap = emissiveTex;
          mat.emissive = new THREE.Color(0x67e8f9);
          mat.emissiveIntensity = 0.55;
        }
        mat.needsUpdate = true;
      }
      const localMatrix = new THREE.Matrix4().multiplyMatrices(normRoot, mesh.matrixWorld);
      parts.push({
        geometry: mesh.geometry,
        material: mat,
        localMatrix,
      });
    });
    return parts.length > 0 ? parts : null;
  });
  if (preferPbr) {
    glacialIceSpirePbrPromise = promise;
  } else {
    glacialIceSpireTemplatePromise = promise;
  }
  return promise;
}

let cliffMonolithTemplatePromise: Promise<MagmaCanyonPartTemplate[] | null> | null = null;
let cliffMonolithPbrPromise: Promise<MagmaCanyonPartTemplate[] | null> | null = null;

export function loadCliffMonolithTemplate(preferPbr = false): Promise<MagmaCanyonPartTemplate[] | null> {
  if (preferPbr && cliffMonolithPbrPromise) return cliffMonolithPbrPromise;
  if (!preferPbr && cliffMonolithTemplatePromise) return cliffMonolithTemplatePromise;
  const glbUrl = preferPbr
    ? '/3d/CLIFF MONOLITH RIG/base_basic_pbr.glb'
    : '/3d/CLIFF MONOLITH RIG/base_basic_shaded.glb';
  const promise = loadGlbSceneOnce(
    glbUrl,
    preferPbr ? { preferPbr: true, maxTextureSize: 2048 } : undefined,
  ).then((sourceScene) => {
    if (!sourceScene) return null;
    sourceScene.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(sourceScene);
    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    box.getSize(size);
    box.getCenter(center);

    // Uniformly normalize by height so every InstancedMesh monolith sits strictly flat at y = 0
    // with unit height = 1.0, preserving natural rock spire proportions.
    const maxHeight = Math.max(size.y, 0.001);
    const s = 1.0 / maxHeight;

    const normRoot = new THREE.Matrix4().compose(
      new THREE.Vector3(-center.x * s, -box.min.y * s, -center.z * s),
      new THREE.Quaternion(),
      new THREE.Vector3(s, s, s),
    );

    const parts: MagmaCanyonPartTemplate[] = [];
    sourceScene.traverse((obj) => {
      if (!(obj as THREE.Mesh).isMesh) return;
      const mesh = obj as THREE.Mesh;
      const srcMat = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
      const mat = srcMat.clone();
      if (mat instanceof THREE.MeshStandardMaterial) {
        mat.color.setHex(0xffffff);
        mat.roughness = 0.88;
        mat.metalness = 0.06;
        mat.envMapIntensity = 0.42;
        mat.fog = true;
        mat.side = THREE.DoubleSide;
        if (mat.map) {
          mat.map.colorSpace = THREE.SRGBColorSpace;
          mat.map.anisotropy = 4;
          mat.map.needsUpdate = true;
        }
        mat.needsUpdate = true;
      }
      const localMatrix = new THREE.Matrix4().multiplyMatrices(normRoot, mesh.matrixWorld);
      parts.push({
        geometry: mesh.geometry,
        material: mat,
        localMatrix,
      });
    });
    return parts.length > 0 ? parts : null;
  });
  if (preferPbr) {
    cliffMonolithPbrPromise = promise;
  } else {
    cliffMonolithTemplatePromise = promise;
  }
  return promise;
}

let lunarCraterShardTemplatePromise: Promise<MagmaCanyonPartTemplate[] | null> | null = null;
let lunarCraterShardPbrPromise: Promise<MagmaCanyonPartTemplate[] | null> | null = null;

export function loadLunarCraterShardTemplate(preferPbr = false): Promise<MagmaCanyonPartTemplate[] | null> {
  if (preferPbr && lunarCraterShardPbrPromise) return lunarCraterShardPbrPromise;
  if (!preferPbr && lunarCraterShardTemplatePromise) return lunarCraterShardTemplatePromise;
  const glbUrl = preferPbr
    ? '/3d/LUNAR CRATER SHARD/base_basic_pbr.glb'
    : '/3d/LUNAR CRATER SHARD/base_basic_shaded.glb';
  const emissiveUrl = '/3d/LUNAR CRATER SHARD/texture_emissive.png';
  const promise = Promise.all([
    loadGlbSceneOnce(glbUrl, preferPbr ? { preferPbr: true, maxTextureSize: 2048 } : undefined),
    loadFirstEmissiveTexture([emissiveUrl]),
  ]).then(([sourceScene, emissiveTex]) => {
    if (!sourceScene) return null;
    sourceScene.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(sourceScene);
    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    box.getSize(size);
    box.getCenter(center);

    // Uniformly normalize by height so every InstancedMesh shard sits strictly flat at y = 0
    // with unit height = 1.0, preserving natural lunar basalt shard proportions.
    const maxHeight = Math.max(size.y, 0.001);
    const s = 1.0 / maxHeight;

    const normRoot = new THREE.Matrix4().compose(
      new THREE.Vector3(-center.x * s, -box.min.y * s, -center.z * s),
      new THREE.Quaternion(),
      new THREE.Vector3(s, s, s),
    );

    const parts: MagmaCanyonPartTemplate[] = [];
    sourceScene.traverse((obj) => {
      if (!(obj as THREE.Mesh).isMesh) return;
      const mesh = obj as THREE.Mesh;
      const srcMat = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
      const mat = srcMat.clone();
      if (mat instanceof THREE.MeshStandardMaterial) {
        mat.color.setHex(0xeaf2fb);
        mat.roughness = 0.54;
        mat.metalness = 0.16;
        mat.envMapIntensity = 0.52;
        mat.fog = true;
        mat.side = THREE.DoubleSide;
        if (mat.map) {
          mat.map.colorSpace = THREE.SRGBColorSpace;
          mat.map.anisotropy = 4;
          mat.map.needsUpdate = true;
        }
        if (emissiveTex) {
          // Dedicated mask: dark basalt slab stays matte, ONLY silver-cyan shard facets glow
          mat.emissiveMap = emissiveTex;
          mat.emissive = new THREE.Color(0x7dd3fc);
          mat.emissiveIntensity = 0.55;
        }
        mat.needsUpdate = true;
      }
      const localMatrix = new THREE.Matrix4().multiplyMatrices(normRoot, mesh.matrixWorld);
      parts.push({
        geometry: mesh.geometry,
        material: mat,
        localMatrix,
      });
    });
    return parts.length > 0 ? parts : null;
  });
  if (preferPbr) {
    lunarCraterShardPbrPromise = promise;
  } else {
    lunarCraterShardTemplatePromise = promise;
  }
  return promise;
}

export interface GrassTuftTemplate {
  name: string;
  geometry: THREE.BufferGeometry;
  material: THREE.Material;
  isTall: boolean;
}

let grassTuftTemplatesPromise: Promise<GrassTuftTemplate[] | null> | null = null;

// Shared zero-GC GPU uniforms for roadside grass wind & car slipstream wake
const grassWindUniforms = {
  uGrassTime: { value: 0 },
  uCarPos: { value: new THREE.Vector3(99999, 0, 99999) },
  uCarFwd: { value: new THREE.Vector2(0, 1) },
  uWindStrength: { value: 1.0 },
};

export function updateGrassWindUniforms(
  elapsed: number,
  carX?: number,
  carY?: number,
  carZ?: number,
  carFx?: number,
  carFz?: number,
): void {
  grassWindUniforms.uGrassTime.value = elapsed;
  if (carX !== undefined && carY !== undefined && carZ !== undefined) {
    grassWindUniforms.uCarPos.value.set(carX, carY, carZ);
    if (carFx !== undefined && carFz !== undefined) {
      const len = Math.hypot(carFx, carFz) || 1;
      grassWindUniforms.uCarFwd.value.set(carFx / len, carFz / len);
    }
  }
}

// Keep the 5 largest, lushest clumps (drop tiny 79-tri grass_medium_01_tiny_a_LOD0 blade)
const PREFERRED_GRASS_TUFT_NAMES = new Set<string>([
  'grass_medium_01_tall_a_LOD0',
  'grass_medium_01_tall_b_LOD0',
  'grass_medium_01_tall_c_LOD0',
  'grass_medium_01_small_a_LOD0',
  'grass_medium_01_small_b_LOD0',
]);

export function loadGrassTuftTemplates(): Promise<GrassTuftTemplate[] | null> {
  if (grassTuftTemplatesPromise) return grassTuftTemplatesPromise;
  const glbUrl = '/3d/grass_medium.glb?v=2';
  grassTuftTemplatesPromise = loadGlbSceneOnce(glbUrl).then((sourceScene) => {
    if (!sourceScene) {
      console.warn('[grass] Failed to load', glbUrl);
      return null;
    }
    sourceScene.updateMatrixWorld(true);

    const allMeshes: THREE.Mesh[] = [];
    sourceScene.traverse((child) => {
      if ((child as THREE.Mesh).isMesh) {
        allMeshes.push(child as THREE.Mesh);
      }
    });
    if (allMeshes.length === 0) return null;

    // Select the 4–5 largest & lushest clumps (discard tiny sparse single blades) while staying under 1500 tris each
    let chosen = allMeshes.filter((m) => PREFERRED_GRASS_TUFT_NAMES.has(m.name));
    if (chosen.length === 0) {
      const bb = new THREE.Box3();
      const sz = new THREE.Vector3();
      chosen = allMeshes
        .filter((m) => {
          const idxCount = m.geometry.index ? m.geometry.index.count : m.geometry.attributes.position?.count ?? 0;
          return idxCount / 3 >= 180 && idxCount / 3 < 1500;
        })
        .map((m) => {
          m.geometry.computeBoundingBox();
          bb.copy(m.geometry.boundingBox!);
          bb.getSize(sz);
          return { mesh: m, vol: sz.x * sz.y * sz.z };
        })
        .sort((a, b) => b.vol - a.vol)
        .slice(0, 5)
        .map((entry) => entry.mesh);
    }
    if (chosen.length === 0) {
      chosen = allMeshes.slice(0, 5);
    }

    // Clone one shared material across all grass InstancedMeshes (alphaTest cutout, zero overdraw, GPU wind sway)
    const firstSrcMat = Array.isArray(chosen[0].material) ? chosen[0].material[0] : chosen[0].material;
    const sharedMat = firstSrcMat.clone();
    if (sharedMat instanceof THREE.MeshStandardMaterial) {
      sharedMat.color.setHex(0xffffff);
      sharedMat.alphaMap = null;
      sharedMat.alphaTest = 0.5;
      sharedMat.transparent = false;
      sharedMat.depthWrite = true;
      sharedMat.side = THREE.DoubleSide;
      sharedMat.roughness = 0.86;
      sharedMat.metalness = 0.0;
      const grassAniso = getOptimalPbrAnisotropy(4);
      if (sharedMat.map) {
        sharedMat.map.colorSpace = THREE.SRGBColorSpace;
        sharedMat.map.generateMipmaps = true;
        sharedMat.map.minFilter = THREE.LinearMipmapLinearFilter;
        sharedMat.map.magFilter = THREE.LinearFilter;
        sharedMat.map.anisotropy = grassAniso;
        sharedMat.map.needsUpdate = true;
      }
      if (sharedMat.normalMap) {
        sharedMat.normalMap.colorSpace = THREE.NoColorSpace;
        sharedMat.normalMap.generateMipmaps = true;
        sharedMat.normalMap.minFilter = THREE.LinearMipmapLinearFilter;
        sharedMat.normalMap.magFilter = THREE.LinearFilter;
        sharedMat.normalMap.anisotropy = grassAniso;
        sharedMat.normalMap.needsUpdate = true;
      }

      // Lightweight sinusoidal wind breeze + car slipstream wake push (roots pinned at y = 0)
      sharedMat.customProgramCacheKey = () => 'mr_grass_wind_wake_v1';
      sharedMat.onBeforeCompile = (shader) => {
        shader.uniforms.uGrassTime = grassWindUniforms.uGrassTime;
        shader.uniforms.uCarPos = grassWindUniforms.uCarPos;
        shader.uniforms.uCarFwd = grassWindUniforms.uCarFwd;
        shader.uniforms.uWindStrength = grassWindUniforms.uWindStrength;

        shader.vertexShader = shader.vertexShader.replace(
          '#include <common>',
          `#include <common>
uniform float uGrassTime;
uniform vec3 uCarPos;
uniform vec2 uCarFwd;
uniform float uWindStrength;`,
        );

        shader.vertexShader = shader.vertexShader.replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
{
  float gTip = clamp(position.y * 4.2, 0.0, 1.0);
  float gBend = gTip * gTip;
  if (gBend > 0.0005) {
    vec3 gOrigin = vec3(0.0);
    vec2 gColX = vec2(1.0, 0.0);
    vec2 gColZ = vec2(0.0, 1.0);
    #ifdef USE_INSTANCING
      gOrigin = instanceMatrix[3].xyz;
      gColX = normalize(instanceMatrix[0].xz + vec2(1e-5, 0.0));
      gColZ = normalize(instanceMatrix[2].xz + vec2(0.0, 1e-5));
    #endif
    float gPhase = gOrigin.x * 0.17 + gOrigin.z * 0.15;
    float gGust = 0.72 + 0.28 * sin(uGrassTime * 0.65 + gOrigin.x * 0.035);
    float gSwayW = (sin(uGrassTime * 2.15 + gPhase) * 0.032 + sin(uGrassTime * 4.35 + gPhase * 1.8) * 0.011) * gGust * uWindStrength;
    float gSwayZ = cos(uGrassTime * 1.7 + gPhase * 1.25) * 0.022 * gGust * uWindStrength;
    vec2 gWorldDisp = vec2(gSwayW, gSwayZ);

    // Slipstream / air blast push when the player car roars past
    vec2 gToTuft = gOrigin.xz - uCarPos.xz;
    float gDist = length(gToTuft);
    if (gDist < 12.5 && abs(gOrigin.y - uCarPos.y) < 7.0) {
      float gWake = smoothstep(12.5, 1.8, gDist);
      vec2 gAway = gDist > 0.05 ? gToTuft / gDist : vec2(1.0, 0.0);
      float gFlutter = 0.75 + 0.25 * sin(uGrassTime * 18.0 + gPhase * 3.0);
      gWorldDisp += (gAway * 0.085 + uCarFwd * 0.045) * gWake * gFlutter;
    }

    transformed.x += dot(gWorldDisp, gColX) * gBend;
    transformed.z += dot(gWorldDisp, gColZ) * gBend;
  }
}`,
        );
      };

      sharedMat.needsUpdate = true;
    }

    const templates: GrassTuftTemplate[] = [];
    for (const mesh of chosen) {
      const geom = mesh.geometry.clone();
      // Center each tuft mesh at origin and press its bottom flush to y = 0
      geom.center();
      geom.computeBoundingBox();
      if (geom.boundingBox) {
        geom.translate(0, -geom.boundingBox.min.y, 0);
      }
      geom.computeBoundingSphere();

      templates.push({
        name: mesh.name,
        geometry: geom,
        material: sharedMat,
        isTall: mesh.name.toLowerCase().includes('tall'),
      });
    }

    return templates.length > 0 ? templates : null;
  });
  return grassTuftTemplatesPromise;
}

export function buildPineTreeFallbackGroup(snowy: boolean, scale: number, variant: number): THREE.Group {
  const group = new THREE.Group();
  const leafMat = snowy ? pineFallbackSnowLeafMat : pineFallbackLeafMat;

  const trunk = new THREE.Mesh(pineFallbackGeos.trunk, pineFallbackTrunkMat);
  trunk.position.y = 1.9;
  trunk.userData.sharedGeometry = true;
  trunk.userData.sharedMaterial = true;
  group.add(trunk);

  pineFallbackGeos.tiers.forEach((t, idx) => {
    const cone = new THREE.Mesh(t.geo, leafMat);
    cone.position.y = t.y;
    cone.rotation.y = idx * 0.45 + variant;
    cone.userData.sharedGeometry = true;
    cone.userData.sharedMaterial = true;
    group.add(cone);

    if (snowy && t.cap) {
      const cap = new THREE.Mesh(t.cap, pineFallbackSnowMat);
      cap.position.y = t.y + t.h * 0.24;
      cap.rotation.y = idx * 0.45 + variant;
      cap.userData.sharedGeometry = true;
      cap.userData.sharedMaterial = true;
      group.add(cap);
    }
  });

  group.scale.setScalar(scale);
  return group;
}

export function buildPineTreeRig(snowy: boolean, scale: number, variant: number): THREE.Group {
  const group = buildPineTreeFallbackGroup(snowy, 1, variant);
  const hideOnGlb = [...group.children];

  attachGlbToRig(group, group, '/3d/tree_small/pine_tree-v1.glb', [], {
    targetHeight: 14.5,
    maxHorizWidth: 10.5,
    offsetY: -0.25,
    yaw: 0,
    emissiveIntensity: 0,
    alphaCutout: 0.18,
    disableReceiveShadow: true,
    shareMaterials: true,
    hideObjects: hideOnGlb,
  });

  group.scale.setScalar(scale);
  return group;
}

export function buildCactusRig(scale: number, variant: number): THREE.Group {
  const group = new THREE.Group();
  const cactusMat = new THREE.MeshStandardMaterial({
    color: variant % 2 === 0 ? 0x2f6b3a : 0x3a7a42,
    roughness: 0.82,
    flatShading: true,
  });
  const flowerMat = new THREE.MeshBasicMaterial({ color: 0xfacc15 });

  const trunkH = 7.2 + (variant % 3) * 1.4;
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.58, 0.72, trunkH, 7), cactusMat);
  trunk.position.y = trunkH * 0.5;
  group.add(trunk);

  const cap = new THREE.Mesh(new THREE.SphereGeometry(0.58, 7, 6), cactusMat);
  cap.position.y = trunkH;
  group.add(cap);

  // Left arm
  const armLY = trunkH * 0.44;
  const armLJoint = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.42, 1.8, 6), cactusMat);
  armLJoint.rotation.z = Math.PI / 2;
  armLJoint.position.set(-1.1, armLY, 0);
  const armLUp = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.42, 2.8, 6), cactusMat);
  armLUp.position.set(-1.9, armLY + 1.35, 0);
  const armLCap = new THREE.Mesh(new THREE.SphereGeometry(0.36, 6, 5), cactusMat);
  armLCap.position.set(-1.9, armLY + 2.75, 0);
  group.add(armLJoint, armLUp, armLCap);

  // Right arm (staggered height for authentic saguaro silhouette)
  if (variant % 3 !== 0) {
    const armRY = trunkH * 0.58;
    const armRJoint = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.39, 1.5, 6), cactusMat);
    armRJoint.rotation.z = Math.PI / 2;
    armRJoint.position.set(1.0, armRY, 0);
    const armRUp = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.38, 2.3, 6), cactusMat);
    armRUp.position.set(1.7, armRY + 1.1, 0);
    const armRCap = new THREE.Mesh(new THREE.SphereGeometry(0.34, 6, 5), cactusMat);
    armRCap.position.set(1.7, armRY + 2.25, 0);
    group.add(armRJoint, armRUp, armRCap);
  }

  if (variant % 4 === 0) {
    const bloom = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.42, 6), flowerMat);
    bloom.position.y = trunkH + 0.65;
    group.add(bloom);
  }

  group.scale.setScalar(scale);
  return group;
}

export function buildCliffMonolithRig(
  cliffHex: number,
  groundHex: number,
  accentHex: number,
  isNight: boolean,
  scale: number,
  variant: number,
): THREE.Group {
  const group = new THREE.Group();
  const baseMat = new THREE.MeshStandardMaterial({
    color: cliffHex,
    roughness: 0.94,
    flatShading: true,
  });
  const topMat = new THREE.MeshStandardMaterial({
    color: groundHex,
    roughness: 0.9,
    flatShading: true,
  });

  const baseH = 14 + (variant % 4) * 5.2;
  const plinth = new THREE.Mesh(new THREE.CylinderGeometry(3.8, 6.2, baseH * 0.52, 7), baseMat);
  plinth.position.y = baseH * 0.24;
  group.add(plinth);

  const mid = new THREE.Mesh(new THREE.CylinderGeometry(3.0, 4.4, baseH * 0.44, 6), baseMat);
  mid.position.set((variant % 2 === 0 ? 1 : -1) * 0.6, baseH * 0.62, 0.4);
  group.add(mid);

  const crown = new THREE.Mesh(new THREE.DodecahedronGeometry(3.2, 0), topMat);
  crown.scale.set(1.25, 0.48, 1.15);
  crown.position.set((variant % 2 === 0 ? 1 : -1) * 0.6, baseH * 0.86, 0.4);
  group.add(crown);

  const boulder = new THREE.Mesh(new THREE.DodecahedronGeometry(2.6, 0), baseMat);
  boulder.position.set(-4.2, 1.4, 2.2);
  group.add(boulder);

  if (isNight && variant % 3 === 0) {
    const marker = new THREE.Mesh(
      new THREE.SphereGeometry(0.45, 6, 6),
      new THREE.MeshBasicMaterial({ color: accentHex }),
    );
    marker.position.set(0, baseH * 0.98, 0.4);
    group.add(marker);
  }

  group.scale.setScalar(scale);
  return group;
}

let sharedLampMistTex: THREE.CanvasTexture | null = null;
function getLampMistCurtainTexture(): THREE.CanvasTexture {
  if (sharedLampMistTex) return sharedLampMistTex;
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  const img = ctx.createImageData(128, 256);
  for (let y = 0; y < 256; y++) {
    const v = y / 255; // 0=top at luminaire, 1=bottom near road
    // Soft bell width expands gently downward, fades smoothly both horizontally & vertically
    const halfWidth = 0.09 + v * 0.40;
    const vertFade = Math.pow(1 - v, 1.45) * (0.35 + 0.65 * Math.min(1, v * 5.0));
    for (let x = 0; x < 128; x++) {
      const u = Math.abs(x / 127 - 0.5) / Math.max(halfWidth, 0.01);
      const horizFade = u >= 1 ? 0 : Math.pow(1 - u * u, 2.2);
      const a = Math.max(0, Math.min(1, horizFade * vertFade));
      const idx = (y * 128 + x) * 4;
      img.data[idx] = 255;
      img.data[idx + 1] = 255;
      img.data[idx + 2] = 255;
      img.data[idx + 3] = Math.round(a * 255);
    }
  }
  ctx.putImageData(img, 0, 0);
  sharedLampMistTex = new THREE.CanvasTexture(c);
  markSharedTexture(sharedLampMistTex);
  return sharedLampMistTex;
}

let sharedDownwardLampGlowTex: THREE.CanvasTexture | null = null;
function getDownwardLampGlowTexture(): THREE.CanvasTexture {
  if (sharedDownwardLampGlowTex) return sharedDownwardLampGlowTex;
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  const img = ctx.createImageData(size, size);
  for (let y = 0; y < size; y++) {
    const v = y / (size - 1); // 0 = top edge pinned at luminaire hood underside, 1 = bottom
    // Strict flat cutoff above the housing underside so zero light bleeds upward
    const topGate = v <= 0.015 ? 0 : Math.min(1, (v - 0.015) / 0.04);
    // Smooth cosine downward falloff reaching zero before bottom edge
    const vertFalloff = Math.pow(Math.max(0, 1 - v), 1.85);
    for (let x = 0; x < size; x++) {
      const dx = (x / (size - 1) - 0.5) * 2.0; // -1..1
      // Realistic wide downward streetlamp fan (narrow near lens, wider downward)
      const spread = 0.28 + Math.pow(v, 0.7) * 0.72;
      const nx = dx / spread;
      const horiz = nx * nx >= 1 ? 0 : Math.pow(1 - nx * nx, 1.9);
      // Focused hotspot right below the center of the lens
      const distCore = Math.hypot(dx / 0.36, (v - 0.05) / 0.24);
      const coreBoost = distCore >= 1 ? 0 : Math.pow(1 - distCore, 2.2) * 0.65;
      const alpha = Math.max(0, Math.min(1, topGate * (horiz * vertFalloff * 0.85 + coreBoost * (1 - v))));
      const idx = (y * size + x) * 4;
      img.data[idx] = 255;
      img.data[idx + 1] = 255;
      img.data[idx + 2] = 255;
      img.data[idx + 3] = Math.round(alpha * 255);
    }
  }
  ctx.putImageData(img, 0, 0);
  sharedDownwardLampGlowTex = new THREE.CanvasTexture(c);
  markSharedTexture(sharedDownwardLampGlowTex);
  return sharedDownwardLampGlowTex;
}

export function getSharedStreetLampTextures(): {
  haloTex: THREE.CanvasTexture;
  downwardGlowTex: THREE.CanvasTexture;
  mistTex: THREE.CanvasTexture;
} {
  return {
    haloTex: getSoftGlowHaloTexture(),
    downwardGlowTex: getDownwardLampGlowTexture(),
    mistTex: getLampMistCurtainTexture(),
  };
}

const sharedLampPoleMat = markSharedMaterial(new THREE.MeshStandardMaterial({
  color: 0x161e2b,
  roughness: 0.38,
  metalness: 0.86,
}))!;
const sharedLampPlinthMat = markSharedMaterial(new THREE.MeshStandardMaterial({
  color: 0x262d38,
  roughness: 0.88,
  metalness: 0.1,
}))!;
const sharedLampHousingMat = markSharedMaterial(new THREE.MeshStandardMaterial({
  color: 0x0f1520,
  roughness: 0.42,
  metalness: 0.84,
}))!;
const sharedLampPoleGeo = markSharedGeometry(new THREE.CylinderGeometry(0.10, 0.18, 9.2, 8))!;
const sharedLampBaseGeo = markSharedGeometry(new THREE.CylinderGeometry(0.30, 0.42, 0.9, 8))!;
const sharedLampCollarGeo = markSharedGeometry(new THREE.CylinderGeometry(0.19, 0.22, 0.35, 8))!;
const sharedLampArmGeo = markSharedGeometry(new THREE.BoxGeometry(0.15, 0.16, 4.35))!;
const sharedLampHeadGeo = markSharedGeometry(new THREE.BoxGeometry(0.84, 0.22, 1.48))!;
const sharedLampRimGeo = markSharedGeometry(new THREE.BoxGeometry(0.92, 0.08, 1.56))!;
const sharedLampLensGeo = markSharedGeometry(new THREE.BoxGeometry(0.64, 0.08, 1.18))!;
const sharedLampCurtainGeo = markSharedGeometry(new THREE.PlaneGeometry(11.0, 9.6))!;
const sharedLampPoolGeo = markSharedGeometry(new THREE.PlaneGeometry(16.5, 22.0))!;
const sharedLampStreakGeo = markSharedGeometry(new THREE.PlaneGeometry(4.8, 28.0))!;

interface StreetLampMatBundle {
  bulbMat: THREE.MeshBasicMaterial;
  coreHaloMat: THREE.SpriteMaterial | null;
  outerHaloMat: THREE.SpriteMaterial | null;
  mistMat: THREE.MeshBasicMaterial | null;
  poolMat: THREE.MeshBasicMaterial | null;
  streakMat: THREE.MeshBasicMaterial | null;
}
const sharedStreetLampMatCache = new Map<string, StreetLampMatBundle>();

function getSharedStreetLampMats(
  colorHex: number,
  isNight: boolean,
  isFoggy: boolean,
): StreetLampMatBundle {
  const key = `${colorHex}_${isNight ? 1 : 0}_${isFoggy ? 1 : 0}`;
  const cached = sharedStreetLampMatCache.get(key);
  if (cached) return cached;

  const lensColor = new THREE.Color(colorHex).lerp(new THREE.Color(0xffffff), 0.55);
  const bulbMat = markSharedMaterial(new THREE.MeshBasicMaterial({ color: lensColor }))!;
  let coreHaloMat: THREE.SpriteMaterial | null = null;
  let outerHaloMat: THREE.SpriteMaterial | null = null;
  let mistMat: THREE.MeshBasicMaterial | null = null;
  let poolMat: THREE.MeshBasicMaterial | null = null;
  let streakMat: THREE.MeshBasicMaterial | null = null;

  if (isNight || isFoggy) {
    const haloTex = getSoftGlowHaloTexture();
    const downwardGlowTex = getDownwardLampGlowTexture();
    const mistTex = getLampMistCurtainTexture();

    coreHaloMat = markSharedMaterial(
      new THREE.SpriteMaterial({
        map: downwardGlowTex,
        color: lensColor,
        transparent: true,
        opacity: isFoggy ? 0.9 : 0.78,
        depthTest: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    )!;
    outerHaloMat = markSharedMaterial(
      new THREE.SpriteMaterial({
        map: downwardGlowTex,
        color: colorHex,
        transparent: true,
        opacity: isFoggy ? 0.6 : 0.45,
        depthTest: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    )!;
    mistMat = markSharedMaterial(
      new THREE.MeshBasicMaterial({
        map: mistTex,
        color: colorHex,
        transparent: true,
        opacity: isFoggy ? 0.22 : 0.13,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
      }),
    )!;
    poolMat = markSharedMaterial(
      new THREE.MeshBasicMaterial({
        map: haloTex,
        color: colorHex,
        transparent: true,
        opacity: isFoggy ? 0.36 : 0.30,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        polygonOffset: true,
        polygonOffsetFactor: -1,
      }),
    )!;
    streakMat = markSharedMaterial(
      new THREE.MeshBasicMaterial({
        map: haloTex,
        color: lensColor,
        transparent: true,
        opacity: isFoggy ? 0.26 : 0.22,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        polygonOffset: true,
        polygonOffsetFactor: -2,
      }),
    )!;
  }

  const bundle: StreetLampMatBundle = { bulbMat, coreHaloMat, outerHaloMat, mistMat, poolMat, streakMat };
  sharedStreetLampMatCache.set(key, bundle);
  return bundle;
}

export function buildStreetLampRig(colorHex: number, isNight: boolean, isFoggy: boolean): THREE.Group {
  const group = new THREE.Group();
  const fallbackGroup = new THREE.Group();
  const headFxGroup = new THREE.Group();
  const groundFxGroup = new THREE.Group();

  const lampMats = getSharedStreetLampMats(colorHex, isNight, isFoggy);

  // Architectural highway luminaire facing +Z (oriented toward track center using lookAt)
  const base = new THREE.Mesh(sharedLampBaseGeo, sharedLampPlinthMat);
  base.position.y = 0.45;
  const collar = new THREE.Mesh(sharedLampCollarGeo, sharedLampPoleMat);
  collar.position.y = 0.98;
  const mast = new THREE.Mesh(sharedLampPoleGeo, sharedLampPoleMat);
  mast.position.y = 5.05;
  const arm = new THREE.Mesh(sharedLampArmGeo, sharedLampPoleMat);
  arm.position.set(0, 9.5, 2.05);
  arm.rotation.x = -0.07;
  const head = new THREE.Mesh(sharedLampHeadGeo, sharedLampHousingMat);
  head.position.set(0, 9.68, 4.05);
  const rim = new THREE.Mesh(sharedLampRimGeo, sharedLampPoleMat);
  rim.position.set(0, 9.58, 4.05);

  const bulb = new THREE.Mesh(sharedLampLensGeo, lampMats.bulbMat);
  bulb.position.set(0, 9.54, 4.05);
  [base, collar, mast, arm, head, rim, bulb].forEach((m) => {
    m.userData.sharedGeometry = true;
    m.userData.sharedMaterial = true;
  });
  fallbackGroup.add(base, collar, mast, arm, head, rim);
  headFxGroup.add(bulb);
  group.add(fallbackGroup, headFxGroup, groundFxGroup);

  let coreHalo: THREE.Sprite | null = null;
  let outerHalo: THREE.Sprite | null = null;
  let curtainA: THREE.Mesh | null = null;
  let curtainB: THREE.Mesh | null = null;
  let pool: THREE.Mesh | null = null;
  let streak: THREE.Mesh | null = null;

  if ((isNight || isFoggy) && lampMats.coreHaloMat && lampMats.outerHaloMat && lampMats.mistMat && lampMats.poolMat && lampMats.streakMat) {
    // Inner bright downward optical core + wide soft downward atmospheric bloom (zero bleed through hood top)
    coreHalo = new THREE.Sprite(lampMats.coreHaloMat);
    coreHalo.center.set(0.5, 1.0);
    coreHalo.position.set(0, 9.54, 4.05);
    coreHalo.scale.set(isFoggy ? 5.6 : 4.2, isFoggy ? 3.8 : 2.9, 1);

    outerHalo = new THREE.Sprite(lampMats.outerHaloMat);
    outerHalo.center.set(0.5, 1.0);
    outerHalo.position.set(0, 9.53, 4.05);
    outerHalo.scale.set(isFoggy ? 13.5 : 10.6, isFoggy ? 8.2 : 6.4, 1);
    headFxGroup.add(coreHalo, outerHalo);

    // Crossed soft feathered volumetric mist curtains (zero harsh hard-edged cone!)
    curtainA = new THREE.Mesh(sharedLampCurtainGeo, lampMats.mistMat);
    curtainA.position.set(0, 4.72, 4.05);
    curtainB = new THREE.Mesh(sharedLampCurtainGeo, lampMats.mistMat);
    curtainB.position.set(0, 4.72, 4.05);
    curtainB.rotation.y = Math.PI * 0.5;
    groundFxGroup.add(curtainA, curtainB);

    // Wide soft asphalt spill pool + elongated wet-road specular streak along the lane
    pool = new THREE.Mesh(sharedLampPoolGeo, lampMats.poolMat);
    pool.rotation.x = -Math.PI / 2;
    pool.position.set(0, 0.07, 5.2);

    streak = new THREE.Mesh(sharedLampStreakGeo, lampMats.streakMat);
    streak.rotation.x = -Math.PI / 2;
    streak.rotation.z = Math.PI / 2;
    streak.position.set(0, 0.08, 6.0);
    groundFxGroup.add(pool, streak);
  }

  // Bind local STREET LAMP POST GLB (20k tris, 1 mesh, 3.39MB shaded / 7.41MB PBR — both local)
  const gfx = getActiveGraphicsSettings();
  const glbUrl =
    gfx.overpassMode === 'pbr_glb'
      ? '/3d/street_lamp/base_basic_pbr.glb'
      : '/3d/STREET LAMP POST/base_basic_shaded.glb';
  attachGlbToRig(group, group, glbUrl, [], {
    targetHeight: 10.0,
    maxHorizWidth: 8.0,
    yaw: 0,
    emissiveIntensity: isNight ? 0.92 : 1.0,
    disableReceiveShadow: true,
    hideObjects: [fallbackGroup],
    shareMaterials: true,
    onPlaced: ({ modelRoot }) => {
      // Shift pole base (raw -0.0709, -0.5007) onto (0, 0, 0) curb center; arm/head faces +Z toward road
      modelRoot.position.x += 0.29;
      modelRoot.position.z += 2.751;
      // Measured GLB luminaire housing underside: X 0.06..1.00 (center 0.53), Z 4.44..5.93 (center 5.18), flat bottom Y=9.70
      bulb.scale.set(1.18, 0.72, 1.12);
      bulb.position.set(0.53, 9.685, 5.18);
      if (coreHalo) coreHalo.position.set(0.53, 9.67, 5.18);
      if (outerHalo) outerHalo.position.set(0.53, 9.66, 5.18);
      // Keep volumetric mist curtains strictly vertical & flush below Y=9.70 hood underside
      if (curtainA) curtainA.position.set(0.53, 4.82, 5.18);
      if (curtainB) curtainB.position.set(0.53, 4.82, 5.18);
      if (pool) pool.position.set(0.53, 0.07, 5.5);
      if (streak) streak.position.set(0.53, 0.08, 6.15);
      headFxGroup.position.set(0, 0, 0);
      groundFxGroup.position.set(0, 0, 0);
      modelRoot.traverse((obj) => {
        if (!(obj as THREE.Mesh).isMesh) return;
        const mesh = obj as THREE.Mesh;
        mesh.castShadow = false;
        mesh.receiveShadow = false;
        if (gfx.maxGlbTextureSize < 2048) {
          const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
          for (const mat of mats) {
            if (mat instanceof THREE.MeshStandardMaterial && mat.userData.__downscaledFor !== gfx.maxGlbTextureSize) {
              mat.userData.__downscaledFor = gfx.maxGlbTextureSize;
              downscaleMaterialTextures(mat, gfx.maxGlbTextureSize);
            }
          }
        }
      });
    },
  });

  return group;
}

const sharedForestLanternPoolGeo = markSharedGeometry(new THREE.PlaneGeometry(11.0, 11.0))!;

export function buildForestLanternRig(colorHex: number): THREE.Group {
  const group = new THREE.Group();
  const fallbackGroup = new THREE.Group();
  const haloTex = getSoftGlowHaloTexture();
  const downwardGlowTex = getDownwardLampGlowTexture();
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x3b2314, roughness: 0.9 });
  const ironMat = new THREE.MeshStandardMaterial({ color: 0x1e242e, roughness: 0.5, metalness: 0.78 });
  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.24, 4.6, 6), woodMat);
  post.position.y = 2.3;
  const arm = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.18, 1.5), woodMat);
  arm.position.set(0, 4.35, 0.65);
  const cap = new THREE.Mesh(new THREE.ConeGeometry(0.55, 0.35, 6), ironMat);
  cap.position.set(0, 4.18, 1.25);
  const glass = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.36, 0),
    new THREE.MeshBasicMaterial({ color: new THREE.Color(colorHex).lerp(new THREE.Color(0xffffff), 0.4) }),
  );
  glass.position.set(0, 3.82, 1.25);
  fallbackGroup.add(post, arm, cap, glass);

  // Downward-only warm halo anchored beneath the iron lantern cap (zero bleed upward through hood)
  const halo = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: downwardGlowTex,
      color: colorHex,
      transparent: true,
      opacity: 0.72,
      depthTest: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  );
  halo.center.set(0.5, 1.0);
  halo.position.set(0, 7.56, 2.63);
  halo.scale.set(8.0, 6.2, 1);

  const groundPool = new THREE.Mesh(
    sharedForestLanternPoolGeo,
    new THREE.MeshBasicMaterial({
      map: haloTex,
      color: colorHex,
      transparent: true,
      opacity: 0.26,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    }),
  );
  groundPool.userData.sharedGeometry = true;
  groundPool.rotation.x = -Math.PI / 2;
  groundPool.position.set(0, 0.07, 3.3);

  group.add(fallbackGroup, halo, groundPool);

  // Bind local FOREST LANTERN POST GLB (20k tris, 1 mesh, 3.79MB shaded / 7.65MB PBR + 298KB emissive local)
  const gfx = getActiveGraphicsSettings();
  const glbUrl =
    gfx.overpassMode === 'pbr_glb'
      ? '/3d/forest_lantern/base_basic_pbr.glb'
      : '/3d/FOREST LANTERN POST/base_basic_shaded.glb';
  attachGlbToRig(group, group, glbUrl, ['/3d/FOREST LANTERN POST/texture_emissive.png'], {
    targetHeight: 9.0,
    maxHorizWidth: 6.5,
    yaw: 0,
    emissiveIntensity: gfx.overpassMode === 'pbr_glb' ? 1.55 : 0.96,
    disableReceiveShadow: true,
    hideObjects: [fallbackGroup],
    shareMaterials: true,
    onPlaced: ({ modelRoot }) => {
      // Shift pole base (raw 0.0062, -0.2892) onto (0, 0, 0) curb center at 9.0m uniform scale (1.8x of 5.0m)
      modelRoot.position.x -= 0.02;
      modelRoot.position.z += 1.435;
      // Align downward-only halo flush beneath GLB lantern cap rim (x=-0.036, y=7.56, z=2.63)
      halo.position.set(-0.036, 7.56, 2.63);
      groundPool.position.set(-0.036, 0.07, 3.3);
      modelRoot.traverse((obj) => {
        if (!(obj as THREE.Mesh).isMesh) return;
        const mesh = obj as THREE.Mesh;
        mesh.castShadow = false;
        mesh.receiveShadow = false;
        if (gfx.maxGlbTextureSize < 2048) {
          const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
          for (const mat of mats) {
            if (mat instanceof THREE.MeshStandardMaterial) {
              downscaleMaterialTextures(mat, gfx.maxGlbTextureSize);
            }
          }
        }
      });
    },
  });

  return group;
}

type LunarEmissiveFilterMode = 'lava_only' | 'rift_lava_only' | 'cryo_only' | 'orbital_rings';

interface LunarGlbLightingOpts {
  roughness: number;
  metalness: number;
  envMapIntensity: number;
  emissiveColor?: number;
  emissiveIntensity: number;
  colorTint?: number;
  emissiveMaskFilter?: LunarEmissiveFilterMode;
}

const filteredLunarEmissiveCache = new Map<string, THREE.Texture>();

function filterLunarEmissiveTexture(
  srcTex: THREE.Texture,
  mode: LunarEmissiveFilterMode,
): THREE.Texture {
  const cacheKey = `${srcTex.uuid}|${mode}`;
  const cached = filteredLunarEmissiveCache.get(cacheKey);
  if (cached) return cached;

  const img = srcTex.image as HTMLImageElement | HTMLCanvasElement | ImageBitmap | undefined;
  if (!img || typeof document === 'undefined') return srcTex;
  const srcW = (img as HTMLImageElement).naturalWidth || img.width || 0;
  const srcH = (img as HTMLImageElement).naturalHeight || img.height || 0;
  if (srcW <= 0 || srcH <= 0) return srcTex;

  const targetW = Math.min(1024, srcW);
  const targetH = Math.min(1024, srcH);
  const canvas = document.createElement('canvas');
  canvas.width = targetW;
  canvas.height = targetH;
  const ctx = canvas.getContext('2d');
  if (!ctx) return srcTex;

  ctx.drawImage(img as CanvasImageSource, 0, 0, targetW, targetH);
  const imgData = ctx.getImageData(0, 0, targetW, targetH);
  const data = imgData.data;

  for (let i = 0; i < data.length; i += 4) {
    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];
    const mx = r > g ? (r > b ? r : b) : (g > b ? g : b);
    const mn = r < g ? (r < b ? r : b) : (g < b ? g : b);

    if (mode === 'lava_only') {
      // Isolate molten orange/red/yellow cracks; zero out neutral gray basalt patches
      const warmth = r - b;
      if (warmth > 30 && r > g * 1.06 && r > 60) {
        const w = Math.min(1, (warmth - 30) / 48);
        data[i] = Math.min(255, Math.round(r * (0.85 + 0.15 * w)));
        data[i + 1] = Math.round(g * w);
        data[i + 2] = Math.round(b * w * 0.45);
      } else {
        data[i] = 0;
        data[i + 1] = 0;
        data[i + 2] = 0;
      }
    } else if (mode === 'rift_lava_only') {
      // Aggressive filter for MARS RIFT PILLAR where dusty red rock fills 48% of the raw emissive PNG.
      // Only hyper-saturated incandescent orange/yellow fissures remain lit.
      const rbDiff = r - b;
      if (r > 135 && rbDiff > 72 && g < r * 0.92 && b < 110 && (r - b) > (r - g) * 1.05) {
        const w = Math.min(1, (rbDiff - 72) / 68);
        data[i] = Math.min(255, Math.round(r * (0.82 + 0.18 * w)));
        data[i + 1] = Math.round(g * w * 0.92);
        data[i + 2] = Math.round(b * w * 0.25);
      } else {
        data[i] = 0;
        data[i + 1] = 0;
        data[i + 2] = 0;
      }
    } else if (mode === 'cryo_only') {
      // Isolate cool cyan/ice-blue crystals; suppress gray/white rock base islands
      const coolness = b - r;
      if (coolness > 12 && b > 52) {
        const w = Math.min(1, (coolness - 12) / 36);
        data[i] = Math.round(r * w);
        data[i + 1] = Math.round(g * w);
        data[i + 2] = Math.round(b * w);
      } else {
        data[i] = 0;
        data[i + 1] = 0;
        data[i + 2] = 0;
      }
    } else if (mode === 'orbital_rings') {
      // Keep bright white-hot ring cores & cyan glow; strip faint gray column spill
      const sat = mx - mn;
      if (sat < 18 && mx < 145) {
        data[i] = 0;
        data[i + 1] = 0;
        data[i + 2] = 0;
      }
    }
  }

  ctx.putImageData(imgData, 0, 0);
  const filtered = new THREE.CanvasTexture(canvas);
  filtered.flipY = srcTex.flipY;
  filtered.colorSpace = THREE.SRGBColorSpace;
  filtered.wrapS = srcTex.wrapS;
  filtered.wrapT = srcTex.wrapT;
  filtered.generateMipmaps = true;
  filtered.minFilter = THREE.LinearMipmapLinearFilter;
  filtered.magFilter = THREE.LinearFilter;
  filtered.anisotropy = getOptimalPbrAnisotropy(Math.max(srcTex.anisotropy || 1, 4));
  markSharedTexture(filtered);
  filtered.needsUpdate = true;
  filteredLunarEmissiveCache.set(cacheKey, filtered);
  return filtered;
}

function tuneLunarGlbLighting(modelRoot: THREE.Object3D, opts: LunarGlbLightingOpts): void {
  modelRoot.traverse((obj) => {
    if (!(obj as THREE.Mesh).isMesh) return;
    const mesh = obj as THREE.Mesh;
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const mat of mats) {
      if (!(mat instanceof THREE.MeshStandardMaterial)) continue;
      if (mat.userData.lunarLightingTuned) continue;
      mat.userData.lunarLightingTuned = true;
      if (opts.colorTint !== undefined) {
        mat.color.setHex(opts.colorTint);
      }
      mat.roughness = opts.roughness;
      mat.metalness = opts.metalness;
      mat.envMapIntensity = opts.envMapIntensity;
      mat.fog = true;
      mat.side = THREE.DoubleSide;
      const lunarAniso = getOptimalPbrAnisotropy(4);
      if (mat.map) {
        mat.map.colorSpace = THREE.SRGBColorSpace;
        mat.map.generateMipmaps = true;
        mat.map.minFilter = THREE.LinearMipmapLinearFilter;
        mat.map.magFilter = THREE.LinearFilter;
        mat.map.anisotropy = lunarAniso;
        mat.map.needsUpdate = true;
      }
      if (mat.emissiveMap) {
        if (opts.emissiveMaskFilter) {
          mat.emissiveMap = filterLunarEmissiveTexture(mat.emissiveMap, opts.emissiveMaskFilter);
        }
        mat.emissiveMap.colorSpace = THREE.SRGBColorSpace;
        mat.emissiveMap.generateMipmaps = true;
        mat.emissiveMap.minFilter = THREE.LinearMipmapLinearFilter;
        mat.emissiveMap.magFilter = THREE.LinearFilter;
        mat.emissiveMap.anisotropy = lunarAniso;
        mat.emissive.setHex(opts.emissiveColor ?? 0xffffff);
        mat.emissiveIntensity = opts.emissiveIntensity;
        mat.emissiveMap.needsUpdate = true;
      }
      mat.needsUpdate = true;
    }
  });
}

export function buildLunarBiodomeRig(accentHex: number, scale = 1, seed = 0): THREE.Group {
  const group = new THREE.Group();
  const fallbackGroup = new THREE.Group();
  group.add(fallbackGroup);

  const hullMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.72, metalness: 0.45 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.85, metalness: 0.5 });
  const domeMat = new THREE.MeshStandardMaterial({
    color: 0xfef08a,
    emissive: accentHex,
    emissiveIntensity: 0.65,
    roughness: 0.18,
    metalness: 0.25,
    transparent: true,
    opacity: 0.82,
  });
  const rimMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.9, flatShading: true });
  const pipeMat = new THREE.MeshStandardMaterial({
    color: 0xd97706,
    emissive: 0xb45309,
    emissiveIntensity: 0.35,
    roughness: 0.45,
    metalness: 0.65,
  });

  const baseR = (7.2 + (seed % 3) * 2.1) * scale;
  const craterRim = new THREE.Mesh(new THREE.TorusGeometry(baseR * 1.18, baseR * 0.22, 6, 16), rimMat);
  craterRim.rotation.x = Math.PI / 2;
  craterRim.scale.set(1, 1, 0.55);
  craterRim.position.y = 0.5 * scale;
  fallbackGroup.add(craterRim);

  const plinth = new THREE.Mesh(new THREE.CylinderGeometry(baseR * 0.86, baseR * 0.95, 2.2 * scale, 12), darkMat);
  plinth.position.y = 1.1 * scale;
  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(baseR * 0.78, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.52),
    domeMat,
  );
  dome.position.y = 2.0 * scale;
  const cage = new THREE.Mesh(
    new THREE.SphereGeometry(baseR * 0.8, 8, 5, 0, Math.PI * 2, 0, Math.PI * 0.52),
    new THREE.MeshBasicMaterial({ color: 0xfde68a, wireframe: true, transparent: true, opacity: 0.32 }),
  );
  cage.position.y = 2.0 * scale;
  fallbackGroup.add(plinth, dome, cage);

  const pipeLen = baseR * 1.65;
  const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.45 * scale, 0.45 * scale, pipeLen, 6), pipeMat);
  pipe.rotation.z = Math.PI / 2;
  pipe.position.set(baseR * 0.95, 1.3 * scale, 0);
  const sidePod = new THREE.Mesh(
    new THREE.SphereGeometry(baseR * 0.38, 8, 6, 0, Math.PI * 2, 0, Math.PI * 0.5),
    domeMat,
  );
  sidePod.position.set(baseR * 1.72, 0.9 * scale, 0);
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.14 * scale, 0.28 * scale, 14 * scale, 6), hullMat);
  mast.position.set(-baseR * 0.72, 7.2 * scale, -baseR * 0.42);
  fallbackGroup.add(pipe, sidePod, mast);

  const beacon = createOpticalBeaconRig(accentHex, 0.4 * scale, {
    cadence: 'aviation',
    phaseOffset: (seed * 0.23) % 1,
  });
  beacon.position.set(-baseR * 0.72, 14.3 * scale, -baseR * 0.42);
  group.add(beacon);

  // Calibrated emissive mask (4.9% lit pixels, avg RGB 102/108/104)
  attachGlbToRig(
    group,
    group,
    '/3d/LUNAR BIODOME/base_basic_shaded.glb',
    ['/3d/LUNAR BIODOME/texture_emissive.png'],
    {
      // Realistic lunar colony biodome scale relative to ~5m cars & ~2.4m airlock bay:
      // Raw GLB [1.657, 0.966, 1.786] -> height 28-37m, footprint 48-64m x 52-69m (~10-14 car lengths).
      targetHeight: (28.0 + (seed % 3) * 4.5) * scale,
      maxHorizWidth: (64.0 + (seed % 3) * 8.0) * scale,
      yaw: (seed * 0.9) % (Math.PI * 2),
      emissiveIntensity: 1.65,
      disableReceiveShadow: true,
      hideObjects: [fallbackGroup],
      shareMaterials: true,
      onPlaced: ({ modelRoot }) => {
        tuneLunarGlbLighting(modelRoot, {
          roughness: 0.42,
          metalness: 0.36,
          envMapIntensity: 0.65,
          emissiveIntensity: 1.65,
        });
        beacon.position.copy(snapPointToModelExtreme(modelRoot, group, 'maxY', { band: 0.025, insetY: 0.008 }));
      },
    },
  );

  return group;
}

export function buildLunarOrbitalArchRig(accentHex: number, scale = 1): THREE.Group {
  const group = new THREE.Group();
  const fallbackGroup = new THREE.Group();
  group.add(fallbackGroup);

  const metalMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.48, metalness: 0.75 });
  const glowMat = new THREE.MeshBasicMaterial({ color: accentHex });
  const panelMat = new THREE.MeshStandardMaterial({
    color: 0x1e3a5f,
    emissive: 0x0c4a6e,
    emissiveIntensity: 0.35,
    roughness: 0.25,
    metalness: 0.85,
  });

  const ring = new THREE.Mesh(new THREE.TorusGeometry(9.5 * scale, 0.55 * scale, 6, 20, Math.PI), metalMat);
  ring.position.y = 0.2 * scale;
  const glowArc = new THREE.Mesh(new THREE.TorusGeometry(8.9 * scale, 0.18 * scale, 4, 24, Math.PI), glowMat);
  glowArc.position.y = 0.2 * scale;
  fallbackGroup.add(ring, glowArc);

  [-9.5 * scale, 9.5 * scale].forEach((x, idx) => {
    const base = new THREE.Mesh(new THREE.BoxGeometry(2.8 * scale, 3.6 * scale, 2.8 * scale), metalMat);
    base.position.set(x, 1.8 * scale, 0);
    const wing = new THREE.Mesh(new THREE.BoxGeometry(0.25 * scale, 3.2 * scale, 9.5 * scale), panelMat);
    wing.position.set(x + (idx === 0 ? -1.8 : 1.8) * scale, 5.5 * scale, 0);
    wing.rotation.z = idx === 0 ? 0.42 : -0.42;
    fallbackGroup.add(base, wing);
  });

  const beaconL = createOpticalBeaconRig(accentHex, 0.36 * scale, { cadence: 'aviation', phaseOffset: 0.15 });
  const beaconR = createOpticalBeaconRig(accentHex, 0.36 * scale, { cadence: 'aviation', phaseOffset: 0.65 });
  beaconL.position.set(-9.5 * scale, 4.2 * scale, 0);
  beaconR.position.set(9.5 * scale, 4.2 * scale, 0);
  group.add(beaconL, beaconR);

  // Calibrated emissive mask (3.5% lit pixels, avg RGB 69/81/84)
  attachGlbToRig(
    group,
    group,
    '/3d/LUNAR ORBITAL ARCH/base_basic_shaded.glb',
    ['/3d/LUNAR ORBITAL ARCH/texture_emissive.png'],
    {
      targetHeight: 11.5 * scale,
      maxHorizWidth: 28 * scale,
      emissiveIntensity: 2.4,
      disableReceiveShadow: true,
      hideObjects: [fallbackGroup],
      shareMaterials: true,
      onPlaced: ({ minX, maxX, maxY, modelRoot }) => {
        tuneLunarGlbLighting(modelRoot, {
          roughness: 0.38,
          metalness: 0.62,
          envMapIntensity: 0.72,
          emissiveIntensity: 2.4,
          emissiveMaskFilter: 'orbital_rings',
        });
        const spanX = Math.max(4 * scale, (maxX - minX) * 0.36);
        beaconL.position.set(-spanX, maxY * 0.92, 0);
        beaconR.position.set(spanX, maxY * 0.92, 0);
      },
    },
  );

  return group;
}

export function buildLunarHe3SiloRig(accentHex: number, scale = 1, seed = 0): THREE.Group {
  const group = new THREE.Group();
  const fallbackGroup = new THREE.Group();
  group.add(fallbackGroup);

  const hullMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.55, metalness: 0.62 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.78, metalness: 0.5 });
  const glowMat = new THREE.MeshBasicMaterial({ color: accentHex });
  const h = (14 + (seed % 3) * 4.5) * scale;

  const pad = new THREE.Mesh(new THREE.CylinderGeometry(7.2 * scale, 8.2 * scale, 1.6 * scale, 6), darkMat);
  pad.position.y = 0.8 * scale;
  fallbackGroup.add(pad);

  [
    [-2.4, -1.6, 1.0],
    [2.4, -1.6, 0.85],
    [0, 2.2, 1.1],
  ].forEach(([ox, oz, mult]) => {
    const sh = h * mult;
    const silo = new THREE.Mesh(new THREE.CylinderGeometry(1.9 * scale, 2.1 * scale, sh, 10), hullMat);
    silo.position.set(ox * scale, sh * 0.5 + 1.2 * scale, oz * scale);
    const cap = new THREE.Mesh(new THREE.SphereGeometry(1.92 * scale, 10, 6), darkMat);
    cap.position.set(ox * scale, sh + 1.2 * scale, oz * scale);
    const band = new THREE.Mesh(new THREE.TorusGeometry(2.05 * scale, 0.16 * scale, 4, 12), glowMat);
    band.rotation.x = Math.PI / 2;
    band.position.set(ox * scale, sh * 0.68 + 1.2 * scale, oz * scale);
    fallbackGroup.add(silo, cap, band);
  });

  const crane = new THREE.Mesh(new THREE.BoxGeometry(8.5 * scale, 0.7 * scale, 0.8 * scale), glowMat);
  crane.position.set(0, h * 0.92 + 1.2 * scale, 0);
  fallbackGroup.add(crane);

  const beacon = createOpticalBeaconRig(accentHex, 0.4 * scale, {
    cadence: 'aviation',
    phaseOffset: (seed * 0.31) % 1,
  });
  beacon.position.set(0, h * 1.1 + 1.8 * scale, 0);
  group.add(beacon);

  // Calibrated emissive mask (0.8% lit pixels, avg RGB 82/87/91)
  attachGlbToRig(
    group,
    group,
    '/3d/HELIUM-3 SILO/base_basic_shaded.glb',
    ['/3d/HELIUM-3 SILO/texture_emissive.png'],
    {
      targetHeight: (17.5 + (seed % 3) * 3.5) * scale,
      maxHorizWidth: 16 * scale,
      yaw: (seed * 1.15) % (Math.PI * 2),
      emissiveIntensity: 2.6,
      disableReceiveShadow: true,
      hideObjects: [fallbackGroup],
      shareMaterials: true,
      onPlaced: ({ modelRoot }) => {
        tuneLunarGlbLighting(modelRoot, {
          roughness: 0.44,
          metalness: 0.58,
          envMapIntensity: 0.68,
          emissiveIntensity: 2.6,
        });
        beacon.position.copy(snapPointToModelExtreme(modelRoot, group, 'maxY', { band: 0.025, insetY: 0.008 }));
      },
    },
  );

  return group;
}

export function buildLunarRadarDishRig(accentHex: number, scale = 1): { group: THREE.Group; beacon: THREE.Mesh } {
  const group = new THREE.Group();
  const fallbackGroup = new THREE.Group();
  group.add(fallbackGroup);

  const metalMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.5, metalness: 0.7 });
  const dishMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.35, metalness: 0.55, side: THREE.DoubleSide });

  const base = new THREE.Mesh(new THREE.CylinderGeometry(3.2 * scale, 4.6 * scale, 5.5 * scale, 8), metalMat);
  base.position.y = 2.75 * scale;
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.95 * scale, 1.8 * scale, 11.5 * scale, 6), metalMat);
  mast.position.y = 9.0 * scale;

  const dishPivot = new THREE.Group();
  dishPivot.position.set(0, 14.2 * scale, 0);
  dishPivot.rotation.x = -0.68;
  const dish = new THREE.Mesh(new THREE.ConeGeometry(6.2 * scale, 2.8 * scale, 14, 1, true), dishMat);
  dish.rotation.x = Math.PI;
  const emitter = new THREE.Mesh(new THREE.CylinderGeometry(0.18 * scale, 0.25 * scale, 4.8 * scale, 6), metalMat);
  emitter.position.y = -2.2 * scale;
  dishPivot.add(dish, emitter);

  const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.12 * scale, 0.45 * scale, 26 * scale, 5), metalMat);
  spire.position.set(3.4 * scale, 13 * scale, -1.5 * scale);
  fallbackGroup.add(base, mast, dishPivot, spire);

  const beacon = createOpticalBeaconRig(0xff3b30, 0.52 * scale, {
    cadence: 'double',
    phaseOffset: 0.17,
  });
  beacon.position.set(0, 18.2 * scale, 0);
  group.add(beacon);

  // Calibrated emissive mask (0.1% lit pixels, avg RGB 163/86/79)
  attachGlbToRig(
    group,
    group,
    '/3d/LUNAR RADAR DISH/base_basic_shaded.glb',
    ['/3d/LUNAR RADAR DISH/texture_emissive.png'],
    {
      // Realistic deep-space tracking dish scale vs ~5m cars: 32m tall, ~17.8m parabolic dish diameter.
      targetHeight: 32 * scale,
      maxHorizWidth: 24 * scale,
      emissiveIntensity: 3.0,
      disableReceiveShadow: true,
      hideObjects: [fallbackGroup],
      shareMaterials: true,
      onPlaced: ({ modelRoot }) => {
        tuneLunarGlbLighting(modelRoot, {
          roughness: 0.4,
          metalness: 0.64,
          envMapIntensity: 0.7,
          emissiveIntensity: 3.0,
        });
        // Snap flush onto the off-center red feed-horn emitter at the apex of the tripod (raw y≈0.961h, z≈+0.410d)
        beacon.position.copy(snapPointToModelExtreme(modelRoot, group, 'maxY', { band: 0.02, insetY: 0.036 }));
      },
    },
  );

  return { group, beacon };
}

export function buildLunarCryoSpireRig(accentHex: number, scale = 1, seed = 0): THREE.Group {
  const group = new THREE.Group();
  const fallbackGroup = new THREE.Group();
  group.add(fallbackGroup);

  const iceMat = new THREE.MeshStandardMaterial({
    color: 0xa5f3fc,
    emissive: accentHex,
    emissiveIntensity: 0.42,
    roughness: 0.14,
    metalness: 0.35,
    flatShading: true,
  });
  const rockMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.9, flatShading: true });
  const h = (14 + (seed % 4) * 4.2) * scale;

  const plinth = new THREE.Mesh(new THREE.DodecahedronGeometry(4.4 * scale, 0), rockMat);
  plinth.scale.set(1.3, 0.55, 1.2);
  plinth.position.y = 1.4 * scale;
  fallbackGroup.add(plinth);

  [
    [0, 0, 1.0, 0, 0],
    [2.1, 1.0, 0.68, 0.24, -0.1],
    [-2.0, -0.8, 0.58, -0.22, 0.16],
  ].forEach(([ox, oz, sc, rz, rx]) => {
    const spire = new THREE.Mesh(new THREE.ConeGeometry(2.5 * sc * scale, h * sc, 5), iceMat);
    spire.position.set(ox * scale, h * sc * 0.48, oz * scale);
    spire.rotation.set(rx, seed * 0.5, rz);
    fallbackGroup.add(spire);
  });

  // Calibrated emissive mask (37.2% lit pixels, avg RGB 121/170/192) — kept restrained so bloom never clips
  attachGlbToRig(
    group,
    group,
    '/3d/LUNAR CRYO SPIRE/base_basic_shaded.glb',
    ['/3d/LUNAR CRYO SPIRE/texture_emissive.png'],
    {
      // Realistic glacial spire scale with organic width/depth asymmetry so clusters don't look cloned.
      targetHeight: (21.0 + (seed % 4) * 5.2) * scale,
      maxHorizWidth: (24.0 + (seed % 3) * 4.5) * scale,
      yaw: (seed * 1.35) % (Math.PI * 2),
      emissiveIntensity: 0.95,
      disableReceiveShadow: true,
      hideObjects: [fallbackGroup],
      shareMaterials: true,
      onPlaced: ({ modelRoot }) => {
        const sHash = Math.abs(Math.sin(seed * 12.9898 + 78.233) * 43758.5453) % 1;
        const sHash2 = Math.abs(Math.sin(seed * 39.3468 + 11.135) * 24634.6345) % 1;
        modelRoot.scale.set(0.84 + sHash * 0.34, 0.92 + sHash2 * 0.18, 0.84 + sHash2 * 0.32);
        tuneLunarGlbLighting(modelRoot, {
          colorTint: 0xf0f9ff,
          roughness: 0.3,
          metalness: 0.22,
          envMapIntensity: 0.75,
          emissiveColor: 0x7dd3fc,
          emissiveIntensity: 0.95,
          emissiveMaskFilter: 'cryo_only',
        });
      },
    },
  );

  return group;
}

export function buildLunarSpaceportGantryRig(accentHex: number, scale = 1): THREE.Group {
  const group = new THREE.Group();
  const fallbackGroup = new THREE.Group();
  group.add(fallbackGroup);

  const steelMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.55, metalness: 0.72 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.75, metalness: 0.6 });
  const glowMat = new THREE.MeshBasicMaterial({ color: accentHex });

  const pad = new THREE.Mesh(new THREE.CylinderGeometry(8.2 * scale, 9.0 * scale, 1.2 * scale, 12), darkMat);
  pad.position.y = 0.6 * scale;
  const ring = new THREE.Mesh(new THREE.TorusGeometry(6.8 * scale, 0.2 * scale, 4, 18), glowMat);
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 1.25 * scale;
  fallbackGroup.add(pad, ring);

  const tower = new THREE.Mesh(new THREE.BoxGeometry(2.4 * scale, 22 * scale, 2.4 * scale), steelMat);
  tower.position.set(-5.8 * scale, 11 * scale, 0);
  const arm = new THREE.Mesh(new THREE.BoxGeometry(9.5 * scale, 1.1 * scale, 1.3 * scale), steelMat);
  arm.position.set(-1.2 * scale, 17 * scale, 0);
  const arm2 = new THREE.Mesh(new THREE.BoxGeometry(7.2 * scale, 0.8 * scale, 1.0 * scale), steelMat);
  arm2.position.set(-2.4 * scale, 11.5 * scale, 0);

  const shuttle = new THREE.Mesh(
    new THREE.ConeGeometry(2.4 * scale, 12 * scale, 6),
    new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.35, metalness: 0.6 }),
  );
  shuttle.position.set(1.2 * scale, 7.6 * scale, 0);
  const thruster = new THREE.Mesh(new THREE.CylinderGeometry(1.8 * scale, 2.1 * scale, 1.6 * scale, 8), glowMat);
  thruster.position.set(1.2 * scale, 1.8 * scale, 0);
  fallbackGroup.add(tower, arm, arm2, shuttle, thruster);

  const beaconTop = createOpticalBeaconRig(0xff3b30, 0.44 * scale, { cadence: 'aviation', phaseOffset: 0.0 });
  beaconTop.position.set(-5.8 * scale, 22.5 * scale, 0);
  group.add(beaconTop);

  // Calibrated emissive mask (2.2% lit pixels, avg RGB 103/194/202)
  attachGlbToRig(
    group,
    group,
    '/3d/LUNAR SPACEPORT GANTRY/base_basic_shaded.glb',
    ['/3d/LUNAR SPACEPORT GANTRY/texture_emissive.png'],
    {
      // Realistic lunar launch gantry tower scale vs ~5m cars: 46m tall (~28x38m pad footprint).
      targetHeight: 46 * scale,
      maxHorizWidth: 42 * scale,
      emissiveIntensity: 2.2,
      disableReceiveShadow: true,
      hideObjects: [fallbackGroup],
      shareMaterials: true,
      onPlaced: ({ modelRoot }) => {
        tuneLunarGlbLighting(modelRoot, {
          roughness: 0.44,
          metalness: 0.62,
          envMapIntensity: 0.68,
          emissiveIntensity: 2.2,
        });
        beaconTop.position.copy(snapPointToModelExtreme(modelRoot, group, 'maxY', { band: 0.025, insetY: 0.008 }));
      },
    },
  );

  return group;
}

let cachedShuttlePlumeTex: THREE.CanvasTexture | null = null;

function getShuttleThrusterPlumeTexture(): THREE.CanvasTexture {
  if (cachedShuttlePlumeTex) return cachedShuttlePlumeTex;
  const w = 32;
  const h = 128;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    // Three.js ConeGeometry with flipY=true maps bottom of canvas (y=h) to v=0 (nozzle base)
    // and top of canvas (y=0) to v=1 (trailing exhaust tip).
    const grad = ctx.createLinearGradient(0, h, 0, 0);
    grad.addColorStop(0.0, 'rgba(235, 250, 255, 0.96)');
    grad.addColorStop(0.14, 'rgba(105, 212, 255, 0.88)');
    grad.addColorStop(0.42, 'rgba(38, 132, 255, 0.48)');
    grad.addColorStop(0.76, 'rgba(18, 64, 185, 0.14)');
    grad.addColorStop(1.0, 'rgba(0, 24, 96, 0.0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  markSharedTexture(tex);
  cachedShuttlePlumeTex = tex;
  return tex;
}

/**
 * Measures the exact centers and radii of the 4 circular rear engine nozzles (2 stacked left/right)
 * on the Orbital Cargo Shuttle GLB in `parentSpace` coordinates.
 */
function findShuttleRearNozzles(
  modelRoot: THREE.Object3D,
  parentSpace: THREE.Object3D,
): Array<{ center: THREE.Vector3; radius: number }> {
  modelRoot.updateMatrixWorld(true);
  parentSpace.updateMatrixWorld(true);
  const invParent = new THREE.Matrix4().copy(parentSpace.matrixWorld).invert();
  const toParent = new THREE.Matrix4();
  const v = new THREE.Vector3();

  let minY = Infinity;
  let maxY = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;
  const allRearMeshes: THREE.Mesh[] = [];

  modelRoot.traverse((obj) => {
    if ((obj as THREE.Mesh).isMesh) {
      const m = obj as THREE.Mesh;
      const pos = m.geometry?.attributes?.position;
      if (!pos) return;
      allRearMeshes.push(m);
      toParent.multiplyMatrices(invParent, m.matrixWorld);
      for (let i = 0; i < pos.count; i++) {
        v.fromBufferAttribute(pos, i).applyMatrix4(toParent);
        if (v.y < minY) minY = v.y;
        if (v.y > maxY) maxY = v.y;
        if (v.z < minZ) minZ = v.z;
        if (v.z > maxZ) maxZ = v.z;
      }
    }
  });

  const sizeZ = Math.max(0.001, maxZ - minZ);
  const rearCutoff = minZ + sizeZ * 0.025;
  const midY = (minY + maxY) * 0.5 - (maxY - minY) * 0.08;

  // 4 quadrants: UL (x<0, y>=midY), UR (x>=0, y>=midY), LL (x<0, y<midY), LR (x>=0, y<midY)
  const buckets = Array.from({ length: 4 }, () => ({
    minX: Infinity,
    maxX: -Infinity,
    minY: Infinity,
    maxY: -Infinity,
    minZ: Infinity,
    count: 0,
  }));

  for (const m of allRearMeshes) {
    const pos = m.geometry.attributes.position;
    toParent.multiplyMatrices(invParent, m.matrixWorld);
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i).applyMatrix4(toParent);
      if (v.z > rearCutoff) continue;
      if (Math.abs(v.x) < 0.05 * sizeZ) continue;
      const qIdx = (v.y >= midY ? 0 : 2) + (v.x >= 0 ? 1 : 0);
      const b = buckets[qIdx];
      if (v.x < b.minX) b.minX = v.x;
      if (v.x > b.maxX) b.maxX = v.x;
      if (v.y < b.minY) b.minY = v.y;
      if (v.y > b.maxY) b.maxY = v.y;
      if (v.z < b.minZ) b.minZ = v.z;
      b.count++;
    }
  }

  const out: Array<{ center: THREE.Vector3; radius: number }> = [];
  for (const b of buckets) {
    if (b.count < 8) continue;
    const dx = b.maxX - b.minX;
    const dy = b.maxY - b.minY;
    const radius = Math.max(0.2, Math.min(dx, dy) * 0.44);
    out.push({
      center: new THREE.Vector3((b.minX + b.maxX) * 0.5, (b.minY + b.maxY) * 0.5, b.minZ),
      radius,
    });
  }
  return out;
}

export function buildOrbitalCargoShuttleRig(accentHex: number, scale = 1): THREE.Group {
  const group = new THREE.Group();
  const fallbackGroup = new THREE.Group();
  group.add(fallbackGroup);

  const hullMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.42, metalness: 0.72 });
  const glowMat = new THREE.MeshBasicMaterial({ color: accentHex });
  const body = new THREE.Mesh(new THREE.BoxGeometry(4.6 * scale, 2.2 * scale, 13.5 * scale), hullMat);
  const nose = new THREE.Mesh(new THREE.ConeGeometry(2.4 * scale, 4.8 * scale, 4), hullMat);
  nose.rotation.x = Math.PI / 2;
  nose.rotation.y = Math.PI / 4;
  nose.position.z = 9.0 * scale;
  const wing = new THREE.Mesh(new THREE.BoxGeometry(12.5 * scale, 0.45 * scale, 4.2 * scale), hullMat);
  wing.position.set(0, 0, -1.6 * scale);
  const engL = new THREE.Mesh(new THREE.SphereGeometry(0.95 * scale, 8, 6), glowMat);
  engL.position.set(-1.6 * scale, 0, -6.9 * scale);
  const engR = engL.clone();
  engR.position.x = 1.6 * scale;
  fallbackGroup.add(body, nose, wing, engL, engR);

  const thrusterGroup = new THREE.Group();
  thrusterGroup.name = 'shuttle_thruster_plumes';
  group.add(thrusterGroup);

  // Verified 1:1 from ORBITAL CARGO SHUTTLE GLB + texture_emissive.png:
  // - NO blinking red/green aviation strobes anywhere on the hull
  // - Cyan glowing cockpit canopy glass (+Z nose, baked in texture_emissive.png)
  // - 4 steady blue-cyan plasma exhaust plumes blasting aft (-Z) from the 4 circular rear nozzle rings
  attachGlbToRig(
    group,
    group,
    '/3d/ORBITAL CARGO SHUTTLE/base_basic_shaded.glb',
    ['/3d/ORBITAL CARGO SHUTTLE/texture_emissive.png'],
    {
      targetLength: 16.5 * scale,
      centerY: true,
      emissiveIntensity: 3.4,
      disableReceiveShadow: true,
      hideObjects: [fallbackGroup],
      shareMaterials: true,
      onPlaced: ({ minY, maxY, minZ, maxZ, modelRoot }) => {
        tuneLunarGlbLighting(modelRoot, {
          roughness: 0.34,
          metalness: 0.68,
          envMapIntensity: 0.78,
          emissiveIntensity: 3.4,
        });

        const plumeTex = getShuttleThrusterPlumeTexture();
        const haloTex = getSoftGlowHaloTexture();
        const outerPlumeMat = new THREE.MeshBasicMaterial({
          map: plumeTex,
          color: 0x38bdf8,
          transparent: true,
          opacity: 0.86,
          blending: THREE.AdditiveBlending,
          side: THREE.DoubleSide,
          depthWrite: false,
          toneMapped: false,
        });
        const corePlumeMat = new THREE.MeshBasicMaterial({
          map: plumeTex,
          color: 0xe0f7ff,
          transparent: true,
          opacity: 0.94,
          blending: THREE.AdditiveBlending,
          side: THREE.DoubleSide,
          depthWrite: false,
          toneMapped: false,
        });
        const nozzleHaloMat = new THREE.SpriteMaterial({
          map: haloTex,
          color: 0x38bdf8,
          transparent: true,
          opacity: 0.68,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          toneMapped: false,
        });

        const nozzles = findShuttleRearNozzles(modelRoot, group);
        nozzles.forEach((nozzle, idx) => {
          const anchor = new THREE.Group();
          anchor.name = `shuttle_nozzle_${idx}`;
          anchor.position.copy(nozzle.center);
          anchor.userData.lightAnchor = { color: 0x38bdf8, label: 'thruster' };

          const outerLen = nozzle.radius * 7.8;
          const outerGeo = new THREE.ConeGeometry(nozzle.radius * 0.95, outerLen, 14, 1, true);
          outerGeo.rotateX(-Math.PI / 2);
          const outerCone = new THREE.Mesh(outerGeo, outerPlumeMat);
          outerCone.position.z = -outerLen * 0.5 + nozzle.radius * 0.16;
          outerCone.renderOrder = 11;

          const coreLen = nozzle.radius * 4.4;
          const coreGeo = new THREE.ConeGeometry(nozzle.radius * 0.54, coreLen, 12, 1, true);
          coreGeo.rotateX(-Math.PI / 2);
          const coreCone = new THREE.Mesh(coreGeo, corePlumeMat);
          coreCone.position.z = -coreLen * 0.5 + nozzle.radius * 0.18;
          coreCone.renderOrder = 12;

          const glowSprite = new THREE.Sprite(nozzleHaloMat);
          const glowSz = nozzle.radius * 4.2;
          glowSprite.scale.set(glowSz, glowSz, 1);
          glowSprite.position.z = -nozzle.radius * 0.12;
          glowSprite.renderOrder = 13;

          anchor.add(outerCone, coreCone, glowSprite);
          thrusterGroup.add(anchor);
        });

        // Subtle cyan anchor marker on the illuminated cockpit canopy (baked in texture_emissive.png at z ≈ +0.711 / +0.856)
        const cockpitZ = minZ + (maxZ - minZ) * 0.916;
        const cockpitY = minY + (maxY - minY) * 0.522;
        const cockpitAnchor = new THREE.Group();
        cockpitAnchor.name = 'shuttle_cockpit_glass';
        cockpitAnchor.position.set(0, cockpitY, cockpitZ);
        cockpitAnchor.userData.lightAnchor = { color: 0x38bdf8, label: 'cockpit' };
        thrusterGroup.add(cockpitAnchor);
      },
    },
  );

  return group;
}

export function buildLunarLavaArchRig(accentHex: number, scale = 1): THREE.Group {
  const group = new THREE.Group();
  const fallbackGroup = new THREE.Group();
  group.add(fallbackGroup);

  const rockMat = new THREE.MeshStandardMaterial({ color: 0x2a2224, roughness: 0.94, flatShading: true });
  const glowMat = new THREE.MeshStandardMaterial({
    color: accentHex,
    emissive: accentHex,
    emissiveIntensity: 1.25,
    roughness: 0.5,
  });
  const arch = new THREE.Mesh(new THREE.TorusGeometry(9.0 * scale, 1.8 * scale, 5, 10, Math.PI), rockMat);
  arch.position.y = 0.2 * scale;
  const fissure = new THREE.Mesh(new THREE.BoxGeometry(12 * scale, 0.45 * scale, 1.6 * scale), glowMat);
  fissure.position.y = 0.3 * scale;
  fallbackGroup.add(arch, fissure);

  // Calibrated emissive mask (22.8% lit pixels, avg RGB 102/72/65) — matte basalt, glowing lava veins
  attachGlbToRig(
    group,
    group,
    '/3d/LUNAR LAVA ARCH/base_basic_shaded.glb',
    ['/3d/LUNAR LAVA ARCH/texture_emissive.png'],
    {
      targetHeight: 11.5 * scale,
      maxHorizWidth: 28 * scale,
      emissiveIntensity: 2.2,
      disableReceiveShadow: true,
      hideObjects: [fallbackGroup],
      shareMaterials: true,
      onPlaced: ({ modelRoot }) => {
        tuneLunarGlbLighting(modelRoot, {
          roughness: 0.8,
          metalness: 0.12,
          envMapIntensity: 0.42,
          emissiveIntensity: 2.2,
          emissiveMaskFilter: 'lava_only',
        });
      },
    },
  );

  return group;
}

// =============================================================================
// ARES IV — MARS FORGE LANDMARK RIGS (volcanoes, emerald biodomes, rifts,
// smelters, orbital elevator spires, rust mesas, dry-ice spires & satellites)
// =============================================================================

export function buildMarsVolcanoConeRig(accentHex: number, scale = 1, seed = 0): THREE.Group {
  const group = new THREE.Group();
  const fallbackGroup = new THREE.Group();
  group.add(fallbackGroup);

  // Deterministic per-instance organic variation so neighboring volcano cones never look cloned
  const h1 = Math.abs(Math.sin(seed * 19.317 + 41.721) * 43758.5453) % 1;
  const h2 = Math.abs(Math.sin(seed * 47.113 + 17.429) * 24634.6345) % 1;
  const h3 = Math.abs(Math.sin(seed * 83.291 + 9.137) * 19583.7131) % 1;

  const heightMult = 0.84 + h1 * 0.38; // natural ~24m .. ~46m spread
  const widthMultX = 0.9 + h2 * 0.22; // gentle asymmetry preserving crater roundness
  const widthMultZ = 0.9 + h3 * 0.22;
  const yaw = h2 * Math.PI * 2;

  const rockMat = new THREE.MeshStandardMaterial({ color: 0x3b1712, roughness: 0.94, flatShading: true });
  const rimMat = new THREE.MeshStandardMaterial({ color: 0x5c2419, roughness: 0.9, flatShading: true });
  const magmaMat = new THREE.MeshStandardMaterial({
    color: 0xffedd5,
    emissive: accentHex,
    emissiveIntensity: 1.55,
    roughness: 0.35,
  });

  // Lean procedural fallback (hidden automatically once real GLB attaches)
  const h = (26 + (seed % 3) * 5.0) * heightMult * scale;
  const rBase = (28 + (seed % 2) * 4.0) * scale;
  const cone = new THREE.Mesh(new THREE.CylinderGeometry(rBase * 0.28, rBase, h, 8), rockMat);
  cone.position.y = h * 0.48;
  const crater = new THREE.Mesh(new THREE.TorusGeometry(rBase * 0.3, rBase * 0.08, 6, 12), rimMat);
  crater.rotation.x = Math.PI / 2;
  crater.position.y = h * 0.95;
  const lavaPool = new THREE.Mesh(new THREE.CircleGeometry(rBase * 0.27, 10), magmaMat);
  lavaPool.rotation.x = -Math.PI / 2;
  lavaPool.position.y = h * 0.92;
  fallbackGroup.add(cone, crater, lavaPool);

  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + seed * 0.6;
    const vein = new THREE.Mesh(new THREE.BoxGeometry(1.1 * scale, h * 0.85, 0.75 * scale), magmaMat);
    vein.position.set(Math.cos(a) * rBase * 0.56, h * 0.44, Math.sin(a) * rBase * 0.56);
    vein.rotation.z = Math.cos(a) * 0.46;
    vein.rotation.x = -Math.sin(a) * 0.46;
    fallbackGroup.add(vein);
  }

  // Zero-lag subtle molten crater ember glow only (no beacons, no lamps, no dynamic PointLights)
  const craterGlowGroup = new THREE.Group();
  craterGlowGroup.name = 'mars_volcano_crater_glow';
  craterGlowGroup.visible = false;
  group.add(craterGlowGroup);

  // Realistic volcanic cone scale vs ~5-6.35m cars, 20-41m rift pillars, 31-40m biodomes, and 76m elevator spire:
  // Raw concept aspect W ≈ 2.1 * H -> ~28-38m tall cone with ~60-78m wide scalloped basalt apron.
  attachGlbToRig(
    group,
    group,
    '/3d/mars_volcano_cone/base_basic_pbr.glb',
    [
      '/3d/MARS VOLCANO CONE/texture_emissive.png',
      '/3d/mars_volcano_cone/texture_emissive.png',
      getRemoteAssetUrl('/3d/MARS VOLCANO CONE/texture_emissive.png'),
    ],
    {
      targetHeight: (28.0 + (seed % 3) * 5.0) * heightMult * scale,
      maxHorizWidth: (64.0 + (seed % 3) * 8.0) * scale,
      offsetY: -0.9 * scale,
      yaw,
      emissiveIntensity: 1.65,
      disableReceiveShadow: true,
      hideObjects: [fallbackGroup],
      shareMaterials: true,
      onPlaced: ({ minX, maxX, minY, maxY, minZ, maxZ, modelRoot }) => {
        modelRoot.scale.set(widthMultX, 1.0, widthMultZ);
        tuneLunarGlbLighting(modelRoot, {
          roughness: 0.9,
          metalness: 0.06,
          envMapIntensity: 0.34,
          emissiveIntensity: 1.65,
          emissiveMaskFilter: 'rift_lava_only',
        });

        const placedH = Math.max(1.0, maxY - minY);
        const placedW = Math.max(1.0, Math.min((maxX - minX) * widthMultX, (maxZ - minZ) * widthMultZ));
        const craterRadius = placedW * 0.095;
        const craterY = minY + placedH * 0.89;

        const { glowTex } = getGeneratorPlasmaTextures();

        // Subtle molten magma pool disc recessed inside the open crater rim
        const discMat = new THREE.MeshBasicMaterial({
          map: glowTex,
          color: 0xff5a1f,
          transparent: true,
          opacity: 0.62,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          side: THREE.DoubleSide,
        });
        const disc = new THREE.Mesh(new THREE.CircleGeometry(craterRadius, 16), discMat);
        disc.rotation.x = -Math.PI / 2;
        disc.position.y = craterY;
        craterGlowGroup.add(disc);

        // Soft warm accent ember halo lingering just inside the caldera mouth
        const emberMat = new THREE.SpriteMaterial({
          map: glowTex,
          color: 0xff6b24,
          transparent: true,
          opacity: 0.38,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          depthTest: true,
        });
        const ember = new THREE.Sprite(emberMat);
        ember.position.set(0, craterY + placedH * 0.03, 0);
        const sprScale = craterRadius * 2.55;
        ember.scale.set(sprScale, sprScale * 0.72, 1);
        craterGlowGroup.add(ember);

        craterGlowGroup.visible = true;
      },
    },
  );

  return group;
}

export function buildMarsGreenBiodomeRig(accentHex: number, scale = 1, seed = 0): THREE.Group {
  const group = new THREE.Group();
  const fallbackGroup = new THREE.Group();
  group.add(fallbackGroup);

  const baseMat = new THREE.MeshStandardMaterial({ color: 0x3b2a26, roughness: 0.85, metalness: 0.4 });
  const domeMat = new THREE.MeshStandardMaterial({
    color: 0xd9f99d,
    emissive: 0x65a30d,
    emissiveIntensity: 0.95,
    roughness: 0.16,
    metalness: 0.18,
    transparent: true,
    opacity: 0.82,
  });
  const cageMat = new THREE.MeshBasicMaterial({
    color: 0xecfccb,
    wireframe: true,
    transparent: true,
    opacity: 0.38,
  });
  const tubeMat = new THREE.MeshStandardMaterial({
    color: 0xa3a3a3,
    emissive: accentHex,
    emissiveIntensity: 0.25,
    roughness: 0.45,
    metalness: 0.7,
  });

  // Architectural-scale fallback (~54–70m wide complex matching real airlock doors vs ~5m cars)
  const fbScale = scale * 2.4;
  const clusters: Array<[number, number, number]> = [
    [0, 0, 5.4],
    [7.8, -1.8, 3.6],
    [-6.6, 2.8, 3.2],
  ];
  if (seed % 2 === 0) clusters.push([4.2, 6.2, 2.6]);

  clusters.forEach(([ox, oz, rad]) => {
    const r = rad * fbScale;
    const plinth = new THREE.Mesh(new THREE.CylinderGeometry(r * 1.02, r * 1.12, 1.8 * fbScale, 12), baseMat);
    plinth.position.set(ox * fbScale, 0.9 * fbScale, oz * fbScale);
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(r * 0.92, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.52),
      domeMat,
    );
    dome.position.set(ox * fbScale, 1.6 * fbScale, oz * fbScale);
    const cage = new THREE.Mesh(
      new THREE.SphereGeometry(r * 0.95, 8, 5, 0, Math.PI * 2, 0, Math.PI * 0.52),
      cageMat,
    );
    cage.position.set(ox * fbScale, 1.6 * fbScale, oz * fbScale);
    const core = new THREE.Mesh(
      new THREE.ConeGeometry(r * 0.42, r * 0.65, 6),
      new THREE.MeshBasicMaterial({ color: 0x166534 }),
    );
    core.position.set(ox * fbScale, 2.1 * fbScale, oz * fbScale);
    fallbackGroup.add(plinth, dome, cage, core);
  });

  const tube1 = new THREE.Mesh(new THREE.CylinderGeometry(0.65 * fbScale, 0.65 * fbScale, 8.2 * fbScale, 6), tubeMat);
  tube1.rotation.z = Math.PI / 2;
  tube1.rotation.y = 0.22;
  tube1.position.set(3.9 * fbScale, 1.4 * fbScale, -0.9 * fbScale);
  const tube2 = new THREE.Mesh(new THREE.CylinderGeometry(0.55 * fbScale, 0.55 * fbScale, 7.2 * fbScale, 6), tubeMat);
  tube2.rotation.z = Math.PI / 2;
  tube2.rotation.y = -0.38;
  tube2.position.set(-3.3 * fbScale, 1.3 * fbScale, 1.4 * fbScale);
  fallbackGroup.add(tube1, tube2);

  const beacon = createOpticalBeaconRig(accentHex, 0.54 * scale, {
    cadence: 'aviation',
    phaseOffset: (seed * 0.27) % 1,
  });
  beacon.position.set(0, 32 * scale, 0);
  group.add(beacon);

  // Real-world architectural scale relative to ~5m cars & ~2.4m human airlock doors inside ~5.8-7.5m airlock bay:
  // Raw GLB size [1.498, 0.853, 1.823] -> height 31-40m (dome crest 21-27m), footprint 54-70m x 66-85m (~11-17 car lengths).
  // Calibrated emissive mask (12.4% bright: 11.4% emerald/cyan flora & glass, 1.25% dim gray metal spill filtered out).
  attachGlbToRig(
    group,
    group,
    '/3d/MARS TERRAFORMING BIODOME/base_basic_shaded.glb',
    ['/3d/MARS TERRAFORMING BIODOME/texture_emissive.png'],
    {
      targetHeight: (31.0 + (seed % 3) * 4.5) * scale,
      maxHorizWidth: (68.0 + (seed % 3) * 9.0) * scale,
      yaw: (seed * 1.1) % (Math.PI * 2),
      emissiveIntensity: 1.35,
      disableReceiveShadow: true,
      hideObjects: [fallbackGroup],
      shareMaterials: true,
      onPlaced: ({ modelRoot }) => {
        tuneLunarGlbLighting(modelRoot, {
          roughness: 0.36,
          metalness: 0.38,
          envMapIntensity: 0.68,
          emissiveIntensity: 1.35,
          emissiveMaskFilter: 'orbital_rings',
        });
        beacon.position.copy(snapPointToModelExtreme(modelRoot, group, 'maxY', { band: 0.025, insetY: 0.008 }));
      },
    },
  );

  return group;
}

export function buildMarsRiftPillarRig(accentHex: number, scale = 1, seed = 0): THREE.Group {
  const group = new THREE.Group();
  const fallbackGroup = new THREE.Group();
  group.add(fallbackGroup);

  // Deterministic per-instance organic variation so neighboring pillars never look 1:1 cloned
  const h1 = Math.abs(Math.sin(seed * 12.9898 + 78.233) * 43758.5453) % 1;
  const h2 = Math.abs(Math.sin(seed * 39.3468 + 11.135) * 24634.6345) % 1;
  const h3 = Math.abs(Math.sin(seed * 73.156 + 4.719) * 19583.7131) % 1;

  const heightMult = 0.72 + h1 * 0.78; // 0.72x .. 1.50x height spread (~17m .. ~43m)
  const widthMultX = 0.78 + h2 * 0.50; // visible width asymmetry
  const widthMultZ = 0.76 + h3 * 0.48;
  const yaw = h2 * Math.PI * 2;
  const tiltX = (h1 - 0.5) * 0.12;
  const tiltZ = (h3 - 0.5) * 0.12;

  const rockMat = new THREE.MeshStandardMaterial({ color: 0x5c2116, roughness: 0.93, flatShading: true });
  const strataMat = new THREE.MeshStandardMaterial({ color: 0x8a3824, roughness: 0.9, flatShading: true });
  const veinMat = new THREE.MeshBasicMaterial({ color: accentHex });
  const h = (24 * heightMult) * scale;

  const base = new THREE.Mesh(new THREE.DodecahedronGeometry(6.4 * scale, 0), rockMat);
  base.scale.set(1.3 * widthMultX, 0.65, 1.1 * widthMultZ);
  base.position.y = 2.0 * scale;
  const col = new THREE.Mesh(new THREE.CylinderGeometry(3.6 * scale, 5.2 * scale, h, 7), strataMat);
  col.scale.set(widthMultX, 1, widthMultZ);
  col.position.y = h * 0.5;
  const shelf = new THREE.Mesh(new THREE.CylinderGeometry(4.8 * scale, 4.1 * scale, 2.6 * scale, 7), rockMat);
  shelf.position.y = h * 0.66;
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(5.6 * scale, 3.8 * scale, 2.8 * scale, 7), strataMat);
  cap.position.y = h + 0.6 * scale;
  const seam = new THREE.Mesh(new THREE.BoxGeometry(8.8 * scale, 0.45 * scale, 0.6 * scale), veinMat);
  seam.position.set(0, 1.4 * scale, 4.4 * scale);
  fallbackGroup.add(base, col, shelf, cap, seam);

  // Calibrated emissive mask (48% raw bright due to dusty red rock faces) -> strict rift_lava_only filter
  // isolates incandescent orange/yellow magma cracks while basalt rock stays matte Martian stone.
  attachGlbToRig(
    group,
    group,
    '/3d/MARS RIFT PILLAR/base_basic_shaded.glb',
    ['/3d/MARS RIFT PILLAR/texture_emissive.png'],
    {
      targetHeight: 27.5 * heightMult * scale,
      maxHorizWidth: 38.0 * scale,
      offsetY: -0.9 * scale,
      yaw,
      emissiveIntensity: 2.35,
      disableReceiveShadow: true,
      hideObjects: [fallbackGroup],
      shareMaterials: true,
      onPlaced: ({ modelRoot }) => {
        modelRoot.scale.set(widthMultX, 1.0, widthMultZ);
        modelRoot.rotation.set(tiltX, 0, tiltZ);
        tuneLunarGlbLighting(modelRoot, {
          roughness: 0.88,
          metalness: 0.08,
          envMapIntensity: 0.36,
          emissiveIntensity: 2.35,
          emissiveMaskFilter: 'rift_lava_only',
        });
      },
    },
  );

  return group;
}

export function buildMarsSmelterRig(accentHex: number, scale = 1, seed = 0): THREE.Group {
  const group = new THREE.Group();
  const steelMat = new THREE.MeshStandardMaterial({ color: 0x3b2d2b, roughness: 0.62, metalness: 0.68 });
  const rustMat = new THREE.MeshStandardMaterial({ color: 0x7c341f, roughness: 0.78, metalness: 0.42 });
  const glowMat = new THREE.MeshStandardMaterial({
    color: 0xffedd5,
    emissive: accentHex,
    emissiveIntensity: 1.5,
    roughness: 0.35,
  });

  const hall = new THREE.Mesh(new THREE.BoxGeometry(11.5 * scale, 7.2 * scale, 8.2 * scale), rustMat);
  hall.position.y = 3.6 * scale;
  const roof = new THREE.Mesh(new THREE.BoxGeometry(12.2 * scale, 1.1 * scale, 8.8 * scale), steelMat);
  roof.position.y = 7.6 * scale;
  const furnace = new THREE.Mesh(new THREE.CylinderGeometry(2.8 * scale, 3.2 * scale, 9.5 * scale, 8), steelMat);
  furnace.position.set(-2.6 * scale, 4.75 * scale, 0);
  const slag = new THREE.Mesh(new THREE.BoxGeometry(5.8 * scale, 0.6 * scale, 1.8 * scale), glowMat);
  slag.position.set(2.4 * scale, 0.4 * scale, 4.6 * scale);
  const stackH = (18 + (seed % 3) * 4.5) * scale;
  const stack1 = new THREE.Mesh(new THREE.CylinderGeometry(0.9 * scale, 1.35 * scale, stackH, 8), steelMat);
  stack1.position.set(3.4 * scale, stackH * 0.5, -2.0 * scale);
  const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.7 * scale, 8, 6), glowMat);
  beacon.position.set(3.4 * scale, stackH + 0.4 * scale, -2.0 * scale);
  group.add(hall, roof, furnace, slag, stack1, beacon);
  return group;
}

export function buildMarsElevatorSpireRig(
  accentHex: number,
  scale = 1,
): { group: THREE.Group; beacon: THREE.Mesh; core: THREE.Mesh } {
  const group = new THREE.Group();
  const fallbackGroup = new THREE.Group();
  group.add(fallbackGroup);

  // Real-world architectural scale relative to ~5.0-6.3m cars, 35m biodomes, 46m lunar gantry, and 84m comms tower:
  // ~8-9 concrete plinth steps (~2.0m rise) & ~1.1m catwalk railings -> 76m tall anchor spire, ~42-50m wide hex pad.
  const targetHeight = 76.0 * scale;
  const maxHorizWidth = 50.0 * scale;

  const metalMat = new THREE.MeshStandardMaterial({ color: 0x3f3f46, roughness: 0.45, metalness: 0.8 });
  const coreMat = new THREE.MeshStandardMaterial({
    color: 0xe0f8ff,
    emissive: 0x38bdf8,
    emissiveIntensity: 1.75,
    roughness: 0.15,
    metalness: 0.1,
  });
  const glowMat = new THREE.MeshBasicMaterial({ color: 0x7dd3fc });

  // Lean procedural fallback (hidden automatically once real GLB attaches)
  const pad = new THREE.Mesh(
    new THREE.CylinderGeometry(15.5 * scale, 19.5 * scale, 4.2 * scale, 6),
    metalMat,
  );
  pad.position.y = 2.1 * scale;
  const mast = new THREE.Mesh(
    new THREE.CylinderGeometry(1.1 * scale, 3.8 * scale, 70 * scale, 6),
    metalMat,
  );
  mast.position.y = 37 * scale;
  const core = new THREE.Mesh(
    new THREE.CylinderGeometry(1.4 * scale, 1.9 * scale, 42 * scale, 10),
    coreMat,
  );
  core.position.y = 32 * scale;
  const ring1 = new THREE.Mesh(new THREE.TorusGeometry(4.2 * scale, 0.34 * scale, 6, 18), glowMat);
  ring1.rotation.x = Math.PI / 2;
  ring1.position.y = 24 * scale;
  const ring2 = new THREE.Mesh(new THREE.TorusGeometry(3.4 * scale, 0.3 * scale, 6, 18), glowMat);
  ring2.rotation.x = Math.PI / 2;
  ring2.position.y = 44 * scale;
  const fallbackBeacon = createOpticalBeaconRig(0xff3b2f, 0.78 * scale, {
    cadence: 'aviation',
    phaseOffset: 0.41,
  });
  fallbackBeacon.position.y = 74.0 * scale;
  fallbackGroup.add(pad, mast, core, ring1, ring2, fallbackBeacon);

  // Zero-lag AAA internal plasma conduit + coil rings + aviation beacons (0 dynamic PointLights -> 60 FPS safe)
  const glbLightsGroup = new THREE.Group();
  glbLightsGroup.name = 'mars_elevator_spire_lights';
  glbLightsGroup.visible = false;
  group.add(glbLightsGroup);

  const beacon = createOpticalBeaconRig(0xff3b2f, 0.85 * scale, {
    cadence: 'aviation',
    phaseOffset: 0.41,
  });
  beacon.position.y = targetHeight;
  glbLightsGroup.add(beacon);

  const secBeaconL = createOpticalBeaconRig(0xff2a3d, 0.32 * scale, {
    cadence: 'double',
    phaseOffset: 0.17,
  });
  const secBeaconR = createOpticalBeaconRig(0xff2a3d, 0.32 * scale, {
    cadence: 'double',
    phaseOffset: 0.67,
  });
  glbLightsGroup.add(secBeaconL, secBeaconR);

  // Accent rim hint keeps biome tint subtly respected if accentHex differs from cyan
  void accentHex;

  attachGlbToRig(
    group,
    group,
    '/3d/mars_elevator_spire/base_basic_pbr.glb',
    [
      '/3d/MARS SPACE ELEVATOR SPIRE/texture_emissive.png',
      '/3d/mars_elevator_spire/texture_emissive.png',
      getRemoteAssetUrl('/3d/MARS SPACE ELEVATOR SPIRE/texture_emissive.png'),
    ],
    {
      targetHeight,
      maxHorizWidth,
      yaw: 0,
      emissiveIntensity: 1.85,
      disableReceiveShadow: true,
      hideObjects: [fallbackGroup],
      shareMaterials: true,
      onPlaced: ({ minX, maxX, minY, maxY, minZ, maxZ, modelRoot }) => {
        const h = Math.max(1.0, maxY - minY);
        const horizW = Math.max(0.5, Math.min(maxX - minX, maxZ - minZ));

        // Inner vertical plasma shaft coordinates matching the steel lattice cavity
        const shaftBaseY = minY + h * 0.145;
        const shaftTopY = minY + h * 0.725;
        const shaftH = shaftTopY - shaftBaseY;
        const shaftCenterY = (shaftBaseY + shaftTopY) * 0.5;
        const rBase = horizW * 0.056;
        const rTop = horizW * 0.044;

        const { arcTex, glowTex, bandTex } = getGeneratorPlasmaTextures();

        // 1. Hot blinding white-cyan inner plasma column
        const coreBeamMat = new THREE.MeshBasicMaterial({
          map: bandTex,
          color: 0xf0fbff,
          transparent: true,
          opacity: 0.96,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          side: THREE.DoubleSide,
        });
        const coreBeam = new THREE.Mesh(
          new THREE.CylinderGeometry(rTop * 0.44, rBase * 0.46, shaftH, 12, 1, true),
          coreBeamMat,
        );
        coreBeam.position.y = shaftCenterY;
        glbLightsGroup.add(coreBeam);

        // 2. Soft volumetric sky-blue inner shaft aura (illuminates the inner steel truss & catwalks)
        const innerAuraMat = new THREE.MeshBasicMaterial({
          map: bandTex,
          color: 0x38bdf8,
          transparent: true,
          opacity: 0.62,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          side: THREE.DoubleSide,
        });
        const innerAura = new THREE.Mesh(
          new THREE.CylinderGeometry(rTop * 0.9, rBase * 0.96, shaftH * 1.02, 14, 1, true),
          innerAuraMat,
        );
        innerAura.position.y = shaftCenterY;
        glbLightsGroup.add(innerAura);

        // 3. Counter-rotating crackling electric arc shells
        const arcInnerMat = new THREE.MeshBasicMaterial({
          map: arcTex,
          color: 0xccf4ff,
          transparent: true,
          opacity: 0.92,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          side: THREE.DoubleSide,
        });
        const arcInnerMesh = new THREE.Mesh(
          new THREE.CylinderGeometry(rTop * 0.72, rBase * 0.76, shaftH * 0.98, 16, 1, true),
          arcInnerMat,
        );
        arcInnerMesh.position.y = shaftCenterY;
        glbLightsGroup.add(arcInnerMesh);

        const arcOuterMat = new THREE.MeshBasicMaterial({
          map: arcTex,
          color: 0x38bdf8,
          transparent: true,
          opacity: 0.74,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          side: THREE.DoubleSide,
        });
        const arcOuterMesh = new THREE.Mesh(
          new THREE.CylinderGeometry(rTop * 0.98, rBase * 1.06, shaftH * 0.95, 16, 1, true),
          arcOuterMat,
        );
        arcOuterMesh.position.y = shaftCenterY;
        arcOuterMesh.rotation.y = Math.PI * 0.43;
        glbLightsGroup.add(arcOuterMesh);

        // 4. Seven glowing cyan-blue induction coil rings spanning the lattice shaft
        const ringMats: THREE.MeshBasicMaterial[] = [];
        const ringFractions = [0.08, 0.22, 0.36, 0.5, 0.65, 0.8, 0.94];
        for (let ri = 0; ri < ringFractions.length; ri++) {
          const t = ringFractions[ri];
          const ry = shaftBaseY + shaftH * t;
          const rr = THREE.MathUtils.lerp(rBase * 1.18, rTop * 1.04, t);
          const rMat = new THREE.MeshBasicMaterial({
            color: ri === 3 || ri === 6 ? 0xe0f8ff : 0x7dd3fc,
            transparent: true,
            opacity: 0.82,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
          });
          ringMats.push(rMat);
          const ringMesh = new THREE.Mesh(
            new THREE.TorusGeometry(rr, rBase * 0.095, 6, 20),
            rMat,
          );
          ringMesh.rotation.x = Math.PI / 2;
          ringMesh.position.y = ry;
          glbLightsGroup.add(ringMesh);
        }

        // 5. Three vertical thin filament beams leaping along the inner shaft cage
        const filamentMat = new THREE.MeshBasicMaterial({
          color: 0xe0faff,
          transparent: true,
          opacity: 0.82,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        });
        for (let fi = 0; fi < 4; fi++) {
          const ang = (fi / 4) * Math.PI * 2 + Math.PI * 0.25;
          const fil = new THREE.Mesh(
            new THREE.CylinderGeometry(rBase * 0.032, rBase * 0.032, shaftH * 0.94, 5),
            filamentMat,
          );
          fil.position.set(
            Math.cos(ang) * rBase * 0.84,
            shaftCenterY,
            Math.sin(ang) * rBase * 0.84,
          );
          glbLightsGroup.add(fil);
        }

        // 6. Soft volumetric radial bounce scatter sprites inside the shaft (cool blue glow on steel legs, 0 PointLights)
        const baseFlareScale = rBase * 4.4;
        const makeShaftSprite = (yFrac: number, scaleMult: number, colorHex: number, opacity: number) => {
          const sMat = new THREE.SpriteMaterial({
            map: glowTex,
            color: colorHex,
            transparent: true,
            opacity,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
            depthTest: true,
          });
          const spr = new THREE.Sprite(sMat);
          spr.position.set(0, shaftBaseY + shaftH * yFrac, 0);
          const sc = baseFlareScale * scaleMult;
          spr.scale.set(sc, sc * 1.35, 1);
          glbLightsGroup.add(spr);
          return { sprite: spr, mat: sMat, baseScale: sc, baseAspect: 1.35 };
        };

        const midSprite = makeShaftSprite(0.5, 1.12, 0xbfefff, 0.86);
        const lowSprite = makeShaftSprite(0.22, 0.98, 0x5cc9ff, 0.72);
        const highSprite = makeShaftSprite(0.78, 0.92, 0x7dd3fc, 0.76);

        // Snap primary aviation beacon flush to exact needle tip; place secondary mast warnings near crown
        beacon.position.copy(
          snapPointToModelExtreme(modelRoot, group, 'maxY', { band: 0.015, insetY: 0.0 }),
        );
        secBeaconL.position.set(-horizW * 0.052, minY + h * 0.885, 0);
        secBeaconR.position.set(horizW * 0.052, minY + h * 0.885, 0);

        // Expose live animation hooks (same plasmaFx contract as buildPowerGenerator -> 60 FPS in game + Dev Garage)
        core.userData.plasmaFx = {
          isNight: true,
          innerAuraMat,
          arcInnerMesh,
          arcInnerMat,
          arcOuterMesh,
          arcOuterMat,
          coreSprite: midSprite.sprite,
          coreSpriteMat: midSprite.mat,
          baseFlareScale: midSprite.baseScale,
          baseFlareAspect: midSprite.baseAspect,
          extraSprites: [lowSprite, highSprite],
          ringMats,
          filamentMat,
        };

        glbLightsGroup.visible = true;
      },
    },
  );

  return { group, beacon, core };
}

export function buildMarsMesaRig(
  accentHex: number,
  scale = 1,
  seed = 0,
  groundHex = 0x6b2c1d,
  cliffHex = 0x3b1712,
  timeOfDay = 'dusk',
): THREE.Group {
  const group = new THREE.Group();
  const fallbackGroup = new THREE.Group();
  group.add(fallbackGroup);

  const profile = getMarsMesaProportionProfile(seed);
  const planetTint = computeMarsMesaTint(groundHex, cliffHex, timeOfDay);

  // Lean procedural fallback matching the planet's rock palette (hidden once real GLB attaches)
  const baseMat = new THREE.MeshStandardMaterial({ color: cliffHex, roughness: 0.96, flatShading: true });
  const topMat = new THREE.MeshStandardMaterial({ color: groundHex, roughness: 0.94, flatShading: true });
  const h = (14.5 * profile.hMult) * scale;
  const r = (24.0 * profile.wMult) * scale;
  const tier1 = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.72, r, h * 0.55, 7), baseMat);
  tier1.position.y = h * 0.27;
  const tier2 = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.56, r * 0.68, h * 0.45, 7), topMat);
  tier2.position.set(0.6 * scale, h * 0.72, -0.4 * scale);
  fallbackGroup.add(tier1, tier2);
  if (seed % 3 === 0) {
    const marker = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18 * scale, 0.26 * scale, 6.5 * scale, 5),
      new THREE.MeshBasicMaterial({ color: accentHex }),
    );
    marker.position.set(0.6 * scale, h + 2.8 * scale, -0.4 * scale);
    fallbackGroup.add(marker);
  }

  // Real MARS FLAT-TOP MESA PBR GLB (natural W:D:H ≈ 3.78:3.56:1.0, pure rock, zero lights)
  const targetHeight = (15.5 + (Math.abs(Math.floor(seed)) % 3) * 3.0) * profile.hMult * scale;
  const maxHorizWidth = 84.0 * Math.max(profile.wMult, profile.dMult) * scale;

  attachGlbToRig(
    group,
    group,
    '/3d/mars_mesa/base_basic_pbr.glb',
    [],
    {
      targetHeight,
      maxHorizWidth,
      offsetY: -1.4 * scale,
      yaw: profile.yaw,
      disableReceiveShadow: true,
      hideObjects: [fallbackGroup],
      shareMaterials: true,
      onPlaced: ({ modelRoot }) => {
        // Gentle non-repeating horizontal asymmetry keeping real flat-top geological silhouette
        const ratioDenom = Math.max(0.5, (profile.wMult + profile.dMult) * 0.5);
        modelRoot.scale.set(profile.wMult / ratioDenom, 1.0, profile.dMult / ratioDenom);
        modelRoot.rotation.set(profile.tiltX, 0, profile.tiltZ);
        // Apply per-planet cached tinted material so every Mars biome matches its canyon palette
        const tintKey = `${groundHex.toString(16)}_${cliffHex.toString(16)}_${timeOfDay}`;
        modelRoot.traverse((obj) => {
          if (!(obj as THREE.Mesh).isMesh) return;
          const mesh = obj as THREE.Mesh;
          const srcMat = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
          if (!(srcMat instanceof THREE.MeshStandardMaterial)) return;
          const cacheKey = `${tintKey}_${srcMat.uuid}`;
          let cached = marsMesaTintedMatCache.get(cacheKey);
          if (!cached) {
            const cloned = srcMat.clone();
            cloned.color.copy(planetTint);
            cloned.roughness = 0.96;
            cloned.metalness = 0.03;
            cloned.envMapIntensity = 0.16;
            cloned.emissive.setHex(0x000000);
            cloned.emissiveIntensity = 0;
            cloned.fog = true;
            cloned.side = THREE.DoubleSide;
            if (cloned.map) {
              cloned.map.colorSpace = THREE.SRGBColorSpace;
              cloned.map.anisotropy = getOptimalPbrAnisotropy(4);
              cloned.map.needsUpdate = true;
            }
            cloned.needsUpdate = true;
            cloned.userData.sharedMaterial = true;
            cached = cloned;
            marsMesaTintedMatCache.set(cacheKey, cloned);
          }
          mesh.material = cached;
          mesh.userData.sharedMaterial = true;
        });
      },
    },
  );

  return group;
}

export function buildMarsDryIceSpireRig(accentHex: number, scale = 1, seed = 0): THREE.Group {
  const group = new THREE.Group();
  const dustMat = new THREE.MeshStandardMaterial({ color: 0x7c4a4c, roughness: 0.9, flatShading: true });
  const frostMat = new THREE.MeshStandardMaterial({
    color: 0xffe4e6,
    emissive: accentHex,
    emissiveIntensity: 0.26,
    roughness: 0.2,
    metalness: 0.28,
    flatShading: true,
  });
  const h = (14 + (seed % 4) * 3.8) * scale;
  const plinth = new THREE.Mesh(new THREE.DodecahedronGeometry(4.8 * scale, 0), dustMat);
  plinth.scale.set(1.3, 0.52, 1.2);
  plinth.position.y = 1.4 * scale;
  group.add(plinth);
  [
    [0, 0, 1.0, 0],
    [2.3, 0.9, 0.68, 0.2],
    [-2.1, -0.8, 0.56, -0.18],
  ].forEach(([ox, oz, sc, rz]) => {
    const spire = new THREE.Mesh(new THREE.ConeGeometry(2.8 * sc * scale, h * sc, 6), frostMat);
    spire.position.set(ox * scale, h * sc * 0.46, oz * scale);
    spire.rotation.z = rz;
    group.add(spire);
  });
  return group;
}

export function buildMarsSatelliteRig(accentHex: number, scale = 1): THREE.Group {
  const group = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color: 0xd4d4d8, roughness: 0.38, metalness: 0.78 });
  const panelMat = new THREE.MeshStandardMaterial({
    color: 0x1e3a8a,
    emissive: 0x1d4ed8,
    emissiveIntensity: 0.4,
    roughness: 0.22,
    metalness: 0.85,
  });
  const body = new THREE.Mesh(new THREE.CylinderGeometry(1.6 * scale, 1.6 * scale, 5.2 * scale, 8), bodyMat);
  body.rotation.x = Math.PI / 2;
  const wing = new THREE.Mesh(new THREE.BoxGeometry(16.5 * scale, 0.28 * scale, 3.6 * scale), panelMat);
  const beacon = new THREE.Mesh(
    new THREE.SphereGeometry(0.65 * scale, 8, 6),
    new THREE.MeshBasicMaterial({ color: accentHex }),
  );
  beacon.position.z = 3.2 * scale;
  group.add(body, wing, beacon);
  return group;
}

// =============================================================================
// KRONOS-V — STORM GAS GIANT & FLOATING CITADEL LANDMARK RIGS
// Multi-part, richly detailed gothic-orbital silhouettes tuned for the close-chase
// camera: floating citadels, icy ring crystals, lightning coils, golden hyper-rails,
// orbital drydocks, amethyst prisms, spinning plasma turbines, void gates & cruisers.
// =============================================================================

export function buildKronosCitadelRig(
  accentHex: number,
  scale = 1,
  seed = 0,
): { group: THREE.Group; beacon: THREE.Mesh } {
  const group = new THREE.Group();
  const hullMat = new THREE.MeshStandardMaterial({
    color: 0x251d3d,
    roughness: 0.36,
    metalness: 0.82,
    flatShading: true,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: 0x463a6e,
    roughness: 0.32,
    metalness: 0.88,
  });
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xfde68a,
    emissive: 0xf59e0b,
    emissiveIntensity: 1.5,
    roughness: 0.25,
    metalness: 0.6,
  });
  const repulsorMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
  const accentMat = new THREE.MeshBasicMaterial({ color: accentHex });

  // Lower inverted repulsor hull cone & thruster glow
  const lowerHull = new THREE.Mesh(new THREE.ConeGeometry(13.5 * scale, 22 * scale, 8), hullMat);
  lowerHull.rotation.x = Math.PI;
  lowerHull.position.y = 14 * scale;
  const repulsorRing = new THREE.Mesh(new THREE.TorusGeometry(6.2 * scale, 0.55 * scale, 6, 16), repulsorMat);
  repulsorRing.rotation.x = Math.PI / 2;
  repulsorRing.position.y = 9.5 * scale;
  const repulsorCore = new THREE.Mesh(new THREE.CylinderGeometry(3.2 * scale, 1.4 * scale, 6 * scale, 8), repulsorMat);
  repulsorCore.position.y = 3.5 * scale;
  group.add(lowerHull, repulsorRing, repulsorCore);

  // Main stepped citadel plaza decks with warm golden window rings
  const decks: Array<[number, number, number]> = [
    [14.2, 3.2, 26.0],
    [11.0, 3.8, 29.8],
    [7.4, 5.2, 34.0],
  ];
  decks.forEach(([r, h, y], idx) => {
    const slab = new THREE.Mesh(new THREE.CylinderGeometry(r * scale, (r + 1.0) * scale, h * scale, 8), idx % 2 === 0 ? hullMat : trimMat);
    slab.position.y = y * scale;
    const winBand = new THREE.Mesh(
      new THREE.CylinderGeometry((r + 0.16) * scale, (r + 0.16) * scale, h * 0.34 * scale, 8),
      idx === 1 ? accentMat : goldMat,
    );
    winBand.position.y = (y + 0.15) * scale;
    group.add(slab, winBand);
  });

  // Outer transit dock ring halo
  const dockRing = new THREE.Mesh(new THREE.TorusGeometry(17.5 * scale, 0.58 * scale, 6, 20), trimMat);
  dockRing.rotation.x = Math.PI / 2;
  dockRing.position.y = 26.2 * scale;
  const dockGlow = new THREE.Mesh(new THREE.TorusGeometry(17.5 * scale, 0.22 * scale, 6, 20), goldMat);
  dockGlow.rotation.x = Math.PI / 2;
  dockGlow.position.y = 26.6 * scale;
  group.add(dockRing, dockGlow);

  // Central soaring gothic spire + crown needle
  const spireH = (26 + (seed % 3) * 8) * scale;
  const mainSpire = new THREE.Mesh(new THREE.CylinderGeometry(0.65 * scale, 4.4 * scale, spireH, 6), hullMat);
  mainSpire.position.y = 36 * scale + spireH * 0.5;
  const spireCollar = new THREE.Mesh(new THREE.TorusGeometry(2.8 * scale, 0.38 * scale, 6, 12), goldMat);
  spireCollar.rotation.x = Math.PI / 2;
  spireCollar.position.y = 36 * scale + spireH * 0.42;
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.16 * scale, 0.36 * scale, 12 * scale, 5), trimMat);
  mast.position.y = 36 * scale + spireH + 5.8 * scale;
  const beacon = createOpticalBeaconRig(accentHex, 0.85 * scale, {
    cadence: 'double',
    phaseOffset: (seed * 0.29) % 1,
  });
  beacon.position.y = 36 * scale + spireH + 12.1 * scale;
  group.add(mainSpire, spireCollar, mast, beacon);

  // 4 flanking gothic buttress towers + flying struts + sky-dock lights
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + seed * 0.5;
    const rad = 11.4 * scale;
    const tx = Math.cos(a) * rad;
    const tz = Math.sin(a) * rad;
    const th = (15 + ((seed + i) % 3) * 4.5) * scale;
    const tower = new THREE.Mesh(new THREE.CylinderGeometry(0.55 * scale, 1.85 * scale, th, 6), trimMat);
    tower.position.set(tx, 27 * scale + th * 0.5, tz);
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.9 * scale, 5.2 * scale, 5), goldMat);
    tip.position.set(tx, 27 * scale + th + 2.4 * scale, tz);
    const strut = new THREE.Mesh(new THREE.BoxGeometry(0.8 * scale, 0.8 * scale, 9.5 * scale), hullMat);
    strut.position.set(tx * 0.55, 29 * scale, tz * 0.55);
    strut.rotation.y = -a + Math.PI / 2;
    strut.rotation.x = 0.25;
    group.add(tower, tip, strut);
  }

  return { group, beacon };
}

export function buildKronosRingCrystalRig(accentHex: number, scale = 1, seed = 0): THREE.Group {
  const group = new THREE.Group();
  const rockMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.9, flatShading: true });
  const iceMat = new THREE.MeshStandardMaterial({
    color: 0xe0f2fe,
    emissive: 0x0ea5e9,
    emissiveIntensity: 0.55,
    roughness: 0.14,
    metalness: 0.42,
    transparent: true,
    opacity: 0.88,
    flatShading: true,
  });
  const shardMat = new THREE.MeshStandardMaterial({
    color: 0xbae6fd,
    emissive: accentHex,
    emissiveIntensity: 0.72,
    roughness: 0.18,
    metalness: 0.35,
  });

  const asteroid = new THREE.Mesh(new THREE.DodecahedronGeometry(8.5 * scale, 1), rockMat);
  asteroid.scale.set(1.25, 0.72, 1.15);
  asteroid.position.y = 4.2 * scale;
  group.add(asteroid);

  // Cluster of gleaming crystalline ice obelisks
  const shards: Array<[number, number, number, number, number]> = [
    [0, 0, 26, 3.6, 0],
    [3.8, 1.6, 18, 2.5, 0.24],
    [-3.5, -1.8, 16, 2.3, -0.22],
    [1.2, -3.4, 14, 2.1, 0.18],
    [-1.9, 3.2, 12, 1.9, -0.28],
  ];
  shards.forEach(([ox, oz, h, r, tilt], idx) => {
    const ob = new THREE.Mesh(
      new THREE.ConeGeometry(r * scale, h * scale, 6),
      idx % 2 === 0 ? iceMat : shardMat,
    );
    ob.position.set(ox * scale, 4.5 * scale + h * 0.48 * scale, oz * scale);
    ob.rotation.z = tilt;
    ob.rotation.x = ((seed + idx) % 3 - 1) * 0.14;
    group.add(ob);
  });

  // Tilted crystalline debris ring halo
  const halo = new THREE.Mesh(
    new THREE.TorusGeometry(11.5 * scale, 0.42 * scale, 5, 22),
    new THREE.MeshBasicMaterial({ color: 0x7dd3fc, transparent: true, opacity: 0.65 }),
  );
  halo.rotation.x = Math.PI * 0.42;
  halo.rotation.y = seed * 0.7;
  halo.position.y = 14 * scale;
  group.add(halo);
  return group;
}

export function buildKronosStormCoilRig(
  accentHex: number,
  scale = 1,
  seed = 0,
): { group: THREE.Group; beacon: THREE.Mesh } {
  const group = new THREE.Group();
  const baseMat = new THREE.MeshStandardMaterial({ color: 0x1b1530, roughness: 0.44, metalness: 0.85 });
  const copperMat = new THREE.MeshStandardMaterial({
    color: 0xd97706,
    emissive: 0x92400e,
    emissiveIntensity: 0.35,
    roughness: 0.25,
    metalness: 0.9,
  });
  const arcMat = new THREE.MeshBasicMaterial({ color: seed % 2 === 0 ? 0x38bdf8 : 0xc084fc });
  const beaconMat = new THREE.MeshBasicMaterial({ color: accentHex });

  const plinth = new THREE.Mesh(new THREE.CylinderGeometry(5.6 * scale, 8.2 * scale, 5.2 * scale, 6), baseMat);
  plinth.position.y = 2.6 * scale;
  const mastH = (34 + (seed % 3) * 7) * scale;
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(1.15 * scale, 2.8 * scale, mastH, 6), baseMat);
  mast.position.y = 4.5 * scale + mastH * 0.5;
  group.add(plinth, mast);

  // 4 stacked induction coils + plasma halo arcs
  for (let i = 0; i < 4; i++) {
    const r = (5.4 - i * 0.65) * scale;
    const cy = (11 + i * 7.2) * scale;
    const coil = new THREE.Mesh(new THREE.TorusGeometry(r, 0.55 * scale, 6, 18), copperMat);
    coil.rotation.x = Math.PI / 2;
    coil.position.y = cy;
    group.add(coil);
    if (i >= 1) {
      const halo = new THREE.Mesh(new THREE.TorusGeometry(r + 1.15 * scale, 0.16 * scale, 5, 16), arcMat);
      halo.rotation.x = Math.PI / 2 + (i % 2 === 0 ? 0.16 : -0.16);
      halo.position.y = cy + 0.5 * scale;
      group.add(halo);
    }
  }

  // Twin arrestor pylons & top plasma orb
  [-1, 1].forEach((side) => {
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.28 * scale, 0.55 * scale, 18 * scale, 5), baseMat);
    rod.position.set(side * 5.8 * scale, 10 * scale, 0);
    rod.rotation.z = -side * 0.18;
    const orb = new THREE.Mesh(new THREE.SphereGeometry(0.75 * scale, 8, 6), arcMat);
    orb.position.set(side * 7.3 * scale, 18.8 * scale, 0);
    group.add(rod, orb);
  });

  const beacon = new THREE.Mesh(new THREE.OctahedronGeometry(2.1 * scale, 0), beaconMat);
  beacon.position.y = 4.5 * scale + mastH + 2.4 * scale;
  group.add(beacon);
  return { group, beacon };
}

export function buildKronosHyperRailRig(accentHex: number, scale = 1): THREE.Group {
  const group = new THREE.Group();
  const titaniumMat = new THREE.MeshStandardMaterial({ color: 0x1e2235, roughness: 0.32, metalness: 0.88 });
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xfef08a,
    emissive: 0xf59e0b,
    emissiveIntensity: 1.55,
    roughness: 0.2,
    metalness: 0.72,
  });
  const accentMat = new THREE.MeshBasicMaterial({ color: accentHex });

  // Monumental swept magnetic accelerator ring
  const archOuter = new THREE.Mesh(new THREE.TorusGeometry(18.5 * scale, 1.45 * scale, 8, 28), titaniumMat);
  archOuter.position.y = 19 * scale;
  const archGold = new THREE.Mesh(new THREE.TorusGeometry(17.1 * scale, 0.42 * scale, 6, 28), goldMat);
  archGold.position.y = 19 * scale;
  const archInner = new THREE.Mesh(new THREE.TorusGeometry(19.9 * scale, 0.28 * scale, 5, 28), accentMat);
  archInner.position.y = 19 * scale;
  group.add(archOuter, archGold, archInner);

  // Twin flared anchor buttresses
  [-1, 1].forEach((side) => {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(3.2 * scale, 22 * scale, 4.6 * scale), titaniumMat);
    leg.position.set(side * 16.5 * scale, 9.5 * scale, 0);
    leg.rotation.z = side * 0.24;
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.9 * scale, 14 * scale, 6.2 * scale), goldMat);
    fin.position.set(side * 18.6 * scale, 11.5 * scale, 0);
    fin.rotation.z = side * 0.24;
    group.add(leg, fin);
  });

  // Top telemetry crown
  const crown = new THREE.Mesh(new THREE.BoxGeometry(10 * scale, 1.6 * scale, 3.2 * scale), titaniumMat);
  crown.position.y = 38.2 * scale;
  const light = new THREE.Mesh(new THREE.BoxGeometry(7.2 * scale, 0.55 * scale, 1.1 * scale), accentMat);
  light.position.y = 39.2 * scale;
  group.add(crown, light);
  return group;
}

export function buildKronosCruiserRig(accentHex: number, scale = 1): THREE.Group {
  const group = new THREE.Group();
  const hullMat = new THREE.MeshStandardMaterial({ color: 0x3b425c, roughness: 0.36, metalness: 0.82 });
  const armorMat = new THREE.MeshStandardMaterial({ color: 0x1e2538, roughness: 0.42, metalness: 0.85 });
  const cyanMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
  const goldMat = new THREE.MeshBasicMaterial({ color: 0xfde68a });
  const accentMat = new THREE.MeshBasicMaterial({ color: accentHex });

  const fuselage = new THREE.Mesh(new THREE.BoxGeometry(5.2 * scale, 2.8 * scale, 19.5 * scale), hullMat);
  const prow = new THREE.Mesh(new THREE.ConeGeometry(3.2 * scale, 6.8 * scale, 4), armorMat);
  prow.rotation.x = Math.PI / 2;
  prow.rotation.y = Math.PI / 4;
  prow.scale.set(1.15, 1, 0.65);
  prow.position.set(0, -0.2 * scale, 13.0 * scale);
  const bridge = new THREE.Mesh(new THREE.BoxGeometry(3.6 * scale, 1.8 * scale, 5.4 * scale), armorMat);
  bridge.position.set(0, 2.1 * scale, -1.8 * scale);
  const bridgeWin = new THREE.Mesh(new THREE.BoxGeometry(3.8 * scale, 0.45 * scale, 1.2 * scale), goldMat);
  bridgeWin.position.set(0, 2.25 * scale, 0.9 * scale);
  const wing = new THREE.Mesh(new THREE.BoxGeometry(15.5 * scale, 0.65 * scale, 6.8 * scale), armorMat);
  wing.position.set(0, -0.3 * scale, -2.5 * scale);
  group.add(fuselage, prow, bridge, bridgeWin, wing);

  [-4.2, 4.2].forEach((ox) => {
    const pod = new THREE.Mesh(new THREE.CylinderGeometry(1.1 * scale, 1.45 * scale, 9.2 * scale, 8), hullMat);
    pod.rotation.x = Math.PI / 2;
    pod.position.set(ox * scale, -0.2 * scale, -4.8 * scale);
    const thruster = new THREE.Mesh(new THREE.SphereGeometry(1.05 * scale, 8, 6), cyanMat);
    thruster.position.set(ox * scale, -0.2 * scale, -9.6 * scale);
    const plume = new THREE.Mesh(new THREE.ConeGeometry(1.0 * scale, 6.2 * scale, 6), cyanMat);
    plume.rotation.x = -Math.PI / 2;
    plume.position.set(ox * scale, -0.2 * scale, -12.8 * scale);
    group.add(pod, thruster, plume);
  });

  const keelLight = new THREE.Mesh(new THREE.BoxGeometry(1.4 * scale, 0.35 * scale, 12.0 * scale), accentMat);
  keelLight.position.set(0, -1.55 * scale, 1.2 * scale);
  group.add(keelLight);
  return group;
}

export function buildKronosShipyardRig(accentHex: number, scale = 1, seed = 0): THREE.Group {
  const group = new THREE.Group();
  const steelMat = new THREE.MeshStandardMaterial({ color: 0x262d47, roughness: 0.4, metalness: 0.85 });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.35, metalness: 0.8 });
  const glowMat = new THREE.MeshBasicMaterial({ color: accentHex });
  const cyanMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });

  const base = new THREE.Mesh(new THREE.CylinderGeometry(7.2 * scale, 9.4 * scale, 4.8 * scale, 8), steelMat);
  base.position.y = 2.4 * scale;
  const spine = new THREE.Mesh(new THREE.BoxGeometry(4.2 * scale, 36 * scale, 4.2 * scale), steelMat);
  spine.position.y = 20 * scale;
  const gantry = new THREE.Mesh(new THREE.BoxGeometry(22 * scale, 2.2 * scale, 3.6 * scale), trimMat);
  gantry.position.set(4.5 * scale, 32 * scale, 0);
  const gantry2 = new THREE.Mesh(new THREE.BoxGeometry(18 * scale, 1.6 * scale, 2.8 * scale), trimMat);
  gantry2.position.set(3.2 * scale, 21 * scale, 0);
  const padHalo = new THREE.Mesh(new THREE.TorusGeometry(6.8 * scale, 0.34 * scale, 6, 18), cyanMat);
  padHalo.rotation.x = Math.PI / 2;
  padHalo.position.set(9.5 * scale, 17 * scale, 0);
  const cruiser = buildKronosCruiserRig(accentHex, 0.56 * scale);
  cruiser.position.set(9.5 * scale, 26 * scale, 0);
  cruiser.rotation.x = Math.PI * 0.08;
  cruiser.rotation.y = seed % 2 === 0 ? 0.3 : -0.3;
  const topBeacon = new THREE.Mesh(new THREE.SphereGeometry(1.1 * scale, 8, 6), glowMat);
  topBeacon.position.y = 39 * scale;
  group.add(base, spine, gantry, gantry2, padHalo, cruiser, topBeacon);
  return group;
}

export function buildKronosPrismMonolithRig(accentHex: number, scale = 1, seed = 0): THREE.Group {
  const group = new THREE.Group();
  const basaltMat = new THREE.MeshStandardMaterial({ color: 0x1e1330, roughness: 0.72, metalness: 0.55, flatShading: true });
  const crystalMat = new THREE.MeshStandardMaterial({
    color: 0xf5d0fe,
    emissive: accentHex,
    emissiveIntensity: 0.9,
    roughness: 0.12,
    metalness: 0.32,
    transparent: true,
    opacity: 0.9,
    flatShading: true,
  });
  const cyanMat = new THREE.MeshStandardMaterial({
    color: 0xa5f3fc,
    emissive: 0x06b6d4,
    emissiveIntensity: 0.75,
    roughness: 0.15,
    metalness: 0.38,
    flatShading: true,
  });

  const cradle = new THREE.Mesh(new THREE.CylinderGeometry(6.8 * scale, 4.2 * scale, 7.5 * scale, 6), basaltMat);
  cradle.position.y = 3.8 * scale;
  group.add(cradle);

  const mainH = (32 + (seed % 3) * 8) * scale;
  const mainP = new THREE.Mesh(new THREE.OctahedronGeometry(4.6 * scale, 0), crystalMat);
  mainP.scale.set(1.0, mainH / (9.2 * scale), 0.92);
  mainP.position.y = 7.5 * scale + mainH * 0.44;
  group.add(mainP);

  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + seed * 0.6;
    const h = (14 + ((seed + i) % 3) * 5) * scale;
    const sub = new THREE.Mesh(new THREE.OctahedronGeometry(2.6 * scale, 0), i % 2 === 0 ? cyanMat : crystalMat);
    sub.scale.set(0.9, h / (5.2 * scale), 0.9);
    sub.position.set(Math.cos(a) * 5.2 * scale, 6 * scale + h * 0.38, Math.sin(a) * 5.2 * scale);
    sub.rotation.z = Math.cos(a) * -0.24;
    sub.rotation.x = Math.sin(a) * 0.24;
    group.add(sub);
  }

  const belt = new THREE.Mesh(
    new THREE.TorusGeometry(8.6 * scale, 0.32 * scale, 6, 18),
    new THREE.MeshBasicMaterial({ color: 0xfde68a }),
  );
  belt.rotation.x = Math.PI / 2;
  belt.position.y = 18 * scale;
  group.add(belt);
  return group;
}

export function buildKronosStormTurbineRig(
  accentHex: number,
  scale = 1,
): { group: THREE.Group; rotor: THREE.Group; beacon: THREE.Mesh } {
  const group = new THREE.Group();
  const titaniumMat = new THREE.MeshStandardMaterial({ color: 0x242038, roughness: 0.36, metalness: 0.86 });
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    emissive: 0xd97706,
    emissiveIntensity: 0.55,
    roughness: 0.26,
    metalness: 0.88,
  });
  const glowMat = new THREE.MeshBasicMaterial({ color: accentHex });

  const pylon = new THREE.Mesh(new THREE.CylinderGeometry(1.6 * scale, 3.6 * scale, 30 * scale, 8), titaniumMat);
  pylon.position.y = 15 * scale;
  const stator = new THREE.Mesh(new THREE.TorusGeometry(10.5 * scale, 1.15 * scale, 8, 22), goldMat);
  stator.position.y = 30 * scale;
  const shroud = new THREE.Mesh(new THREE.TorusGeometry(11.9 * scale, 0.32 * scale, 6, 22), glowMat);
  shroud.position.y = 30 * scale;
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(2.2 * scale, 2.2 * scale, 4.2 * scale, 10), titaniumMat);
  hub.rotation.x = Math.PI / 2;
  hub.position.y = 30 * scale;
  group.add(pylon, stator, shroud, hub);

  // Spinning 6-blade plasma rotor
  const rotor = new THREE.Group();
  rotor.position.y = 30 * scale;
  for (let b = 0; b < 6; b++) {
    const a = (b / 6) * Math.PI * 2;
    const blade = new THREE.Mesh(new THREE.BoxGeometry(1.4 * scale, 9.2 * scale, 0.32 * scale), b % 2 === 0 ? glowMat : goldMat);
    blade.position.set(Math.cos(a) * 5.0 * scale, Math.sin(a) * 5.0 * scale, 0);
    blade.rotation.z = a - Math.PI / 2;
    rotor.add(blade);
  }
  group.add(rotor);

  const beacon = createOpticalBeaconRig(accentHex, 0.72 * scale, {
    cadence: 'aviation',
    phaseOffset: 0.53,
  });
  beacon.position.y = 43.2 * scale;
  group.add(beacon);
  return { group, rotor, beacon };
}

export function buildKronosVoidGateRig(
  accentHex: number,
  scale = 1,
): { group: THREE.Group; rotor: THREE.Group; beacon: THREE.Mesh } {
  const group = new THREE.Group();
  const obsidianMat = new THREE.MeshStandardMaterial({ color: 0x170f2b, roughness: 0.28, metalness: 0.9 });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0x3b2a66, roughness: 0.34, metalness: 0.85 });
  const violetMat = new THREE.MeshBasicMaterial({ color: 0xc084fc });
  const goldMat = new THREE.MeshBasicMaterial({ color: accentHex });

  const outerFrame = new THREE.Mesh(new THREE.TorusGeometry(20 * scale, 2.2 * scale, 8, 28), obsidianMat);
  outerFrame.position.y = 22 * scale;
  const trimRing = new THREE.Mesh(new THREE.TorusGeometry(22.4 * scale, 0.45 * scale, 6, 28), goldMat);
  trimRing.position.y = 22 * scale;
  group.add(outerFrame, trimRing);

  // 4 cardinal floating buttress fins
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2;
    const fin = new THREE.Mesh(new THREE.BoxGeometry(3.2 * scale, 9.5 * scale, 5.2 * scale), trimMat);
    fin.position.set(Math.cos(a) * 23 * scale, 22 * scale + Math.sin(a) * 23 * scale, 0);
    fin.rotation.z = a + Math.PI / 2;
    group.add(fin);
  }

  // Slowly spinning inner portal ring + suspended diamond core
  const rotor = new THREE.Group();
  rotor.position.y = 22 * scale;
  const innerRing = new THREE.Mesh(new THREE.TorusGeometry(15.5 * scale, 0.55 * scale, 6, 24), violetMat);
  const core = new THREE.Mesh(new THREE.OctahedronGeometry(3.8 * scale, 0), goldMat);
  rotor.add(innerRing, core);
  group.add(rotor);

  const beacon = createOpticalBeaconRig(0xc084fc, 0.95 * scale, {
    cadence: 'double',
    phaseOffset: 0.11,
  });
  beacon.position.y = 48.2 * scale;
  group.add(beacon);
  return { group, rotor, beacon };
}





