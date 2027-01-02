import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { soundEngine } from './audio';
import { CinematicDirector } from './cinematic';
import { CinematicExplosionSystem } from './cinematicExplosion';
import { ClusterBombSystem } from './clusterBomb';
import {
  ANALOG_SYNTH_BLOOM,
  applyToneMappingAndBloom,
  createColorGradingPass,
  isColorGradingEnabled,
  resolveEffectiveExposure,
  subscribeColorGrading,
  syncColorGradingPass,
} from './colorGrading';
import { getVehicleObbHalfExtents, ObbContact2D, testObbOverlap2D } from './collision';
import { CollapsingTrackManager } from './collapsingTrack';
import {
  buildTargetInfoFromHit,
  buildTargetInfoFromObject,
  computeWorldBoundingBox,
  DevMarkerPoint,
  DevTargetInfo,
  DevTransformDelta,
  getObjectUid,
  isLowPrioritySurface,
  renderMarkedScreenshot,
  ZERO_TRANSFORM_DELTA,
} from './devInspector';
import {
  getAssetLoadStats,
  getSharedRgbeLoader,
  getSharedTextureLoader,
  loadFirstEmissiveTexture,
  loadGlbSceneOnce,
  preloadUiImages,
  resetAssetLoadCounters,
  setRendererMaxAnisotropy,
  whenAllPendingLoadsSettled,
} from './glbLoader';
import { ActiveCameraView, HighwayOverpassSystem } from './highwayOverpass';
import { GamepadInputState, pollGamepadInput, triggerRumblePreset } from './gamepad';
import {
  getActiveGraphicsSettings,
  getEffectivePixelRatio,
  getEffectiveShadowMapSize,
  GraphicsSettings,
  setActiveGraphicsSettings,
} from './graphicsSettings';
import { getLocale } from './i18n';
import {
  disposeSceneResources,
  prewarmSceneAsync,
  yieldFrame,
} from './sceneLifecycle';
import {
  attachCustomGlbCarModel,
  buildCombatCar,
  buildHeavySiegeMissileMesh,
  buildLaserBeamMesh,
  buildMlrsArtilleryRig,
  buildPlanetAirUnit,
  buildPoliceCruiserPropRig,
  buildProjectileMesh,
  buildRoadblockBarrierMesh,
  buildSpikeStripMesh,
  buildStrikeDroneRig,
  buildTargetZoneMesh,
  buildTrapMesh,
  ChopperRig,
  CombatCarRig,
  MlrsRig,
  RoadblockCarRig,
  StrikeDroneRig,
  samplePoliceDoubleStrobe,
  updatePoliceStrobe,
} from './models';
import { ThreatAttackMode, ThreatDirector } from './threatDirector';
import { RouteChangerCallbacks, RouteChangerSystem } from './routeChanger';
import { TrafficEventsDirector } from './trafficEvents';
import { LaserRacerTarget, TargetingLaserSystem } from './targetingLaser';
import { createProceduralTextures, ProceduralTextures } from './textures';
import {
  disposeLensDirtTextures,
  getEmptyLensTexture,
  getLensDirtTexture,
  LensProfileConfig,
  resolveLensProfile,
} from './lensDirt';
import { isDesktopShowcaseViewport, TitleHeroShowcase, TitleMenuHoverTarget } from './titleShowcase';
import { TitleIntroSnapshot, TitleIntroTeaser } from './titleIntroTeaser';
import { OccluderProp, RaceTrack } from './track';
import {
  computeSpeedSensitiveYawDelta,
  createTransmissionState,
  createTransmissionStepResult,
  getVehicleHandlingProfile,
  resetTransmissionState,
  stepVehicleTransmission,
  TransmissionState,
  VehicleHandlingProfile,
} from './vehiclePhysics';
import {
  AnnouncerCallout,
  CameraMode,
  CAR_CATALOG,
  CarId,
  CarSpec,
  FRONT_WEAPONS,
  FrontWeaponId,
  GamePhase,
  HudSnapshot,
  HullFinish,
  MinimapDot,
  PAINT_OPTIONS,
  PaintOption,
  loadMenuBackdropPlanetId,
  resolveIntroCutscenePlanetId,
  saveMenuBackdropPlanetId,
  PLANETS,
  PlanetConfig,
  PlanetId,
  REAR_WEAPONS,
  RearWeaponId,
  SaveState,
} from './types';

const _camTarget = new THREE.Vector3();
const _camLook = new THREE.Vector3();
const _blastPos = new THREE.Vector3();
const _expShake = new THREE.Vector3();
const _sunTarget = new THREE.Vector3();
const _shipWorldPos = new THREE.Vector3();
const _abyssImpactPos = new THREE.Vector3();
const _fpEyePos = new THREE.Vector3();
const _fpEyeLook = new THREE.Vector3();
const _fpChasePos = new THREE.Vector3();
const _fpChaseLook = new THREE.Vector3();
const _rearCamPos = new THREE.Vector3();
const _rearCamLook = new THREE.Vector3();

const REAR_MIRROR_W = 512;
const REAR_MIRROR_H = 128;
const REAR_APPROACH_MAX_TIME = 1.45;
const REAR_IMPACT_DURATION = 1.65;
const REAR_RETURN_DURATION = 0.45;
// Layer 1 isolates player-car VFX (flames, dust, smoke, sparks, skidmarks, HP bar, shield)
// so they render normally on the main camera while staying completely hidden in the Rear Optics mirror.
const LAYER_PLAYER_VFX = 1;
const REAR_LINEAR_TO_SRGB_LUT = (() => {
  const lut = new Uint8Array(256);
  for (let i = 0; i < 256; i++) {
    const lin = (i / 255) * 1.15;
    // Gentle ACES-like filmic curve + sRGB gamma so offscreen linear RT matches main camera contrast
    const mapped = (lin * (2.51 * lin + 0.03)) / (lin * (2.43 * lin + 0.59) + 0.14);
    const clamped = Math.max(0, Math.min(1, mapped));
    const srgb =
      clamped <= 0.0031308
        ? clamped * 12.92
        : 1.055 * Math.pow(clamped, 1 / 2.4) - 0.055;
    lut[i] = Math.min(255, Math.max(0, Math.round(srgb * 255)));
  }
  return lut;
})();

function disposeObject3D(obj: THREE.Object3D): void {
  disposeSceneResources(obj);
}

interface RacerState {
  id: string;
  name: string;
  isPlayer: boolean;
  spec: CarSpec;
  paint: PaintOption;
  finish: HullFinish;
  rig: CombatCarRig;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  heading: number;
  pitch: number;
  bankRoll: number;
  bodyTilt: number;
  bodyTiltVel: number;
  suspY: number;
  suspVelY: number;
  suspPitch: number;
  suspPitchVel: number;
  squashTimer: number;
  airTime: number;
  airPitchOffset: number;
  driftCharge: number;
  wasDrifting: boolean;
  miniTurboTimer: number;
  skidCooldown: number;
  steerAngle: number;
  wheelSpin: number;
  hp: number;
  maxHp: number;
  nitro: number;
  nitroEngaged: boolean;
  wasBoostHeld: boolean;
  isBoostingNow: boolean;
  jumpCharge: number;
  jumpJetTimer: number;
  empCharge: number;
  empSlowTimer: number;
  spikeSlowTimer: number;
  policeSpeedCapMult: number;
  policeOverheat: number;
  policeTireWear: number;
  policeBlackoutTimer: number;
  rockets: number;
  maxRockets: number;
  mines: number;
  maxMines: number;
  frontWeapon: FrontWeaponId;
  rearWeapon: RearWeaponId;
  fireCooldown: number;
  lap: number;
  lastT: number;
  totalProgress: number;
  finished: boolean;
  respawnTimer: number;
  shieldTimer: number;
  spinTimer: number;
  repulseTimer: number;
  damageFlashTimer: number;
  damageFlashRed: boolean;
  wallHitCooldown: number;
  ramHitCooldown: number;
  thermalCooldown: number;
  passByCooldown: number;
  gravelSkidCooldown: number;
  airborne: boolean;
  rampCooldown: number;
  boostPadCooldown: number;
  wrongWay: boolean;
  wrongWayTimer: number;
  laneOffset: number;
  aiFireCooldown: number;
  aiMineCooldown: number;
  aiSkill: number;
  aiShortcutId: string | null;
  aiShortcutTimer: number;
  aiStuckTimer: number;
  aiMistakeTimer: number;
  aiRepulsorHits: number;
  onShortcut: boolean;
  abyssFallTriggered: boolean;
  fallenIntoAbyss?: boolean;
  handling: VehicleHandlingProfile;
  tx: TransmissionState;
  lastBackfireFlag: boolean;
  lastRevLimitFlag: boolean;
}

interface Projectile {
  mesh: THREE.Group;
  ownerId: string;
  kind: FrontWeaponId;
  homing: boolean;
  lockWarned?: boolean;
  aerial?: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  damage: number;
  life: number;
  age: number;
}

interface ActiveChopper {
  rig: ChopperRig;
  friendly: boolean;
  isPolice: boolean;
  ownerId?: string;
  policeVoiceTimer: number;
  attackMode: 'classic' | ThreatAttackMode;
  targetId: string;
  phase: 'approach' | 'orbit' | 'strafe' | 'retreat';
  phaseTimer: number;
  orbitAngle: number;
  shotsRemaining: number;
  shotTimer: number;
  muzzleTimer: number;
  hitsLanded: number;
  targetDestroyed: boolean;
  outcomeAnnounced: boolean;
  x: number;
  y: number;
  z: number;
  yaw: number;
  retreatDirX: number;
  retreatDirZ: number;
}

interface TargetZoneRig {
  group: THREE.Group;
  outerMat: THREE.MeshBasicMaterial;
  innerRing: THREE.Mesh;
  innerMat: THREE.MeshBasicMaterial;
  fillMat: THREE.MeshBasicMaterial;
}

interface SiegeMissileStrike {
  mesh: THREE.Group;
  targetZone: TargetZoneRig;
  attackerId: string;
  isClusterCarrier: boolean;
  startX: number;
  startY: number;
  startZ: number;
  targetX: number;
  targetY: number;
  targetZ: number;
  targetBankAngle: number;
  targetTx: number;
  targetTz: number;
  duration: number;
  elapsed: number;
  radius: number;
  damage: number;
  cutsceneTriggered?: boolean;
}

interface ClusterDropHazard {
  zone: TargetZoneRig;
  bombMesh: THREE.Group;
  attackerId: string;
  x: number;
  y: number;
  z: number;
  startY: number;
  duration: number;
  elapsed: number;
  radius: number;
  damage: number;
  beeped: boolean;
  cutsceneTriggered?: boolean;
}

interface ActiveArtillery {
  rig: MlrsRig;
  attackMode: ThreatAttackMode;
  aimPos: { x: number; y: number; z: number; tx: number; tz: number; bankAngle: number };
  x: number;
  y: number;
  z: number;
  phase: 'deploy' | 'aim' | 'cooldown';
  timer: number;
  fired: boolean;
  muzzleFlashTimer: number;
  foundationPad?: { dispose: () => void } | null;
}

interface ActiveStrikeDrone {
  rig: StrikeDroneRig;
  targetId: string;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  phase: 'approach' | 'lock' | 'dive';
  timer: number;
  lockX: number;
  lockY: number;
  lockZ: number;
  cutsceneTriggered?: boolean;
}

interface RoadblockCruiser {
  rig: RoadblockCarRig;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  yaw: number;
  angVelY: number;
  angVelX: number;
  rotX: number;
  knocked: boolean;
}

interface RoadblockBarrier {
  mesh: THREE.Group;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  knocked: boolean;
}

interface RoadblockMine {
  mesh: THREE.Group;
  x: number;
  y: number;
  z: number;
  triggered: boolean;
}

interface ActiveRoadblock {
  cruisers: RoadblockCruiser[];
  barriers: RoadblockBarrier[];
  mines: RoadblockMine[];
  spikeMesh: THREE.Group;
  spikeX: number;
  spikeY: number;
  spikeZ: number;
  spikeNx: number;
  spikeNz: number;
  spikeHalfWidth: number;
  centerX: number;
  centerY: number;
  centerZ: number;
  laneHint: 'left' | 'right';
  life: number;
}

interface PlacedTrap {
  mesh: THREE.Group;
  ownerId: string;
  kind: RearWeaponId;
  x: number;
  y: number;
  vy: number;
  z: number;
  groundY: number;
  landed: boolean;
  armTimer: number;
  life: number;
}

interface Particle {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  r: number;
  g: number;
  b: number;
}

interface DebrisChunk {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  rx: number;
  ry: number;
  life: number;
}

interface EmpWave {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  life: number;
  maxLife: number;
}

interface LaserBeamEffect {
  group: THREE.Group;
  coreMat: THREE.MeshBasicMaterial;
  outerMat: THREE.MeshBasicMaterial;
  life: number;
  maxLife: number;
}

const MAX_PARTICLES = 480;
const MAX_GUARDRAIL_SPARKS = 180;
const MAX_SKIDMARKS = 720;
const MAX_DEBRIS = 96;

const RadialBlurShader = {
  uniforms: {
    tDiffuse: { value: null },
    uIntensity: { value: 0.0 },
    uChroma: { value: 0.0 },
    uCenter: { value: new THREE.Vector2(0.5, 0.45) },
    uAspect: { value: 16 / 9 },
    uSirenColor: { value: new THREE.Vector3(0.0, 0.33, 1.0) },
    uSirenWash: { value: 0.0 },
    uSirenChroma: { value: 0.0 },
    uSirenBiasX: { value: 0.0 },
    uLensDirtTex: { value: null },
    uLensStrength: { value: 0.0 },
    uLensWeights: { value: new THREE.Vector3(0.85, 1.0, 0.7) },
    uLensTint: { value: new THREE.Vector3(1.0, 1.0, 1.0) },
    uLensSplatter: { value: 0.0 },
    uLensSplatterTint: { value: new THREE.Vector3(0.76, 0.86, 0.96) },
    uLensBoost: { value: 0.0 },
    uLensBoostColor: { value: new THREE.Vector3(1.0, 0.85, 0.65) },
    uLensSpark: { value: 0.0 },
    uHeavyFogVeil: { value: 0.0 },
    uHeavyFogColor: { value: new THREE.Vector3(0.28, 0.34, 0.42) },
    uHeavyFogScroll: { value: 0.0 },
  },
  vertexShader: `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: `
    uniform sampler2D tDiffuse;
    uniform float uIntensity;
    uniform float uChroma;
    uniform vec2 uCenter;
    uniform float uAspect;
    uniform vec3 uSirenColor;
    uniform float uSirenWash;
    uniform float uSirenChroma;
    uniform float uSirenBiasX;
    uniform sampler2D uLensDirtTex;
    uniform float uLensStrength;
    uniform vec3 uLensWeights;
    uniform vec3 uLensTint;
    uniform float uLensSplatter;
    uniform vec3 uLensSplatterTint;
    uniform float uLensBoost;
    uniform vec3 uLensBoostColor;
    uniform float uLensSpark;
    uniform float uHeavyFogVeil;
    uniform vec3 uHeavyFogColor;
    uniform float uHeavyFogScroll;
    varying vec2 vUv;

    void main() {
      if (
        uIntensity <= 0.0001 &&
        uChroma <= 0.0001 &&
        uSirenWash <= 0.0001 &&
        uSirenChroma <= 0.0001 &&
        uLensStrength <= 0.0001 &&
        uLensSplatter <= 0.0001 &&
        uLensSpark <= 0.0001 &&
        uHeavyFogVeil <= 0.0001
      ) {
        gl_FragColor = texture2D(tDiffuse, vUv);
        return;
      }
      vec2 dir = vUv - uCenter;
      vec2 aspectDir = vec2(dir.x * uAspect, dir.y);
      float dist = length(aspectDir);
      // Keep the center road and car razor-sharp, blur only the periphery
      float edgeMask = smoothstep(0.15, 0.75, dist);

      vec4 outCol;
      if (uIntensity > 0.0001) {
        vec4 color = vec4(0.0);
        const int SAMPLES = 8;
        for (int i = 0; i < SAMPLES; i++) {
          float scale = 1.0 - (uIntensity * edgeMask * (float(i) / float(SAMPLES)));
          vec2 sampleUv = clamp(uCenter + dir * scale, vec2(0.001), vec2(0.999));
          color += texture2D(tDiffuse, sampleUv);
        }
        outCol = color / float(SAMPLES);
      } else {
        outCol = texture2D(tDiffuse, vUv);
      }

      // Subtle outer-edge RGB chromatic shift strictly during Nitro / Mini-Turbo (center 70%+ untouched)
      if (uChroma > 0.0001) {
        float chromaMask = smoothstep(0.55, 1.0, dist);
        if (chromaMask > 0.001) {
          vec2 shift = dir * (uChroma * chromaMask);
          float rEdge = texture2D(tDiffuse, clamp(vUv + shift, vec2(0.001), vec2(0.999))).r;
          float bEdge = texture2D(tDiffuse, clamp(vUv - shift, vec2(0.001), vec2(0.999))).b;
          float blend = chromaMask * 0.65;
          outCol.r = mix(outCol.r, rEdge, blend);
          outCol.b = mix(outCol.b, bEdge, blend);
        }
      }

      // Micro strobe RGB pulse on peak siren flashes (< 15 units, road center stays crisp)
      if (uSirenChroma > 0.0001) {
        float sChromaMask = smoothstep(0.18, 0.85, dist);
        vec2 sShift = normalize(dir + vec2(1e-4)) * (uSirenChroma * sChromaMask);
        float rS = texture2D(tDiffuse, clamp(vUv + sShift, vec2(0.001), vec2(0.999))).r;
        float bS = texture2D(tDiffuse, clamp(vUv - sShift, vec2(0.001), vec2(0.999))).b;
        outCol.r = mix(outCol.r, rS, 0.78);
        outCol.b = mix(outCol.b, bS, 0.78);
      }

      // Full-frame soft atmospheric police lens wash & subtle anamorphic glare
      if (uSirenWash > 0.0001) {
        float luma = dot(outCol.rgb, vec3(0.299, 0.587, 0.114));
        // Favor lower/outer frame & shadow regions so center road stays ultra-readable
        float outerMask = smoothstep(0.12, 0.92, dist);
        float lowerMask = 1.0 - smoothstep(0.05, 0.78, vUv.y);
        float sideBias = clamp(0.72 + (vUv.x - 0.5) * uSirenBiasX * 0.85, 0.32, 1.18);
        float shadowBoost = mix(1.0, 0.42, smoothstep(0.10, 0.78, luma));
        float washAlpha = clamp(uSirenWash * (outerMask * 0.72 + lowerMask * 0.62) * sideBias * shadowBoost, 0.0, 0.24);

        // Subtle horizontal anamorphic lens glare across lower-mid outer horizon
        float bandY = exp(-pow((vUv.y - 0.24) / 0.11, 2.0));
        float anamorphic = bandY * smoothstep(0.16, 0.62, abs(vUv.x - 0.5)) * uSirenWash * 0.42;

        // Soft screen/additive blend for rich cinematic blue -> violet -> red glare
        vec3 tint = uSirenColor * (washAlpha + anamorphic);
        outCol.rgb = outCol.rgb + tint * (1.0 - outCol.rgb * 0.68);
      }

      // Organic biome-aware lens optics, anamorphic light flybys & dynamic splatter (center 50% stays 100% pure)
      if (uLensStrength > 0.0001 || uLensSplatter > 0.0001 || uLensSpark > 0.0001) {
        vec3 dirt = texture2D(uLensDirtTex, vUv).rgb;
        float filmMask = dirt.r * uLensWeights.x;
        float streakMask = dirt.b * uLensWeights.z;
        float splatMask = dirt.g * uLensWeights.y * uLensSplatter;
        if (filmMask > 0.004 || streakMask > 0.004 || splatMask > 0.004) {
          // Sample neighboring scene brightness only on outer edge pixels (zero cost inside clean center)
          vec2 off = vec2(0.028, 0.028 * uAspect);
          vec3 envLight = (
            outCol.rgb +
            texture2D(tDiffuse, clamp(vUv + vec2(off.x, off.y), 0.001, 0.999)).rgb +
            texture2D(tDiffuse, clamp(vUv + vec2(-off.x, off.y), 0.001, 0.999)).rgb +
            texture2D(tDiffuse, clamp(vUv + vec2(off.x, -off.y), 0.001, 0.999)).rgb +
            texture2D(tDiffuse, clamp(vUv + vec2(-off.x, -off.y), 0.001, 0.999)).rgb
          ) * 0.2;
          float envLuma = dot(envLight, vec3(0.299, 0.587, 0.114));
          // Ambient biome glow + scene highlights (volcanic ash/dust or cool frost/mist on outer 50%)
          float brightGate = smoothstep(0.28, 0.95, envLuma);
          vec3 sceneCatch = uLensTint * (0.14 + brightGate * 0.62);

          // Saturated Electric Blue / Crimson Red flare synced to pursuing police strobes (< 30 units)
          float sirenDir = clamp(0.68 + (vUv.x - 0.5) * uSirenBiasX * 0.95, 0.28, 1.32);
          vec3 sirenCatch = uSirenColor * (uSirenWash * 4.6 * sirenDir);

          // Trackside streetlamps, crystals, lava falls, floodlights & arches -> soft anamorphic glare streaks
          vec3 flybyCatch = uLensBoostColor * uLensBoost;

          // Brief warm-gold guardrail scrape spark glint
          vec3 sparkCatch = vec3(1.0, 0.78, 0.28) * (uLensSpark * 0.95);

          float activeScale = clamp(uLensStrength / 0.22, 0.0, 1.0);
          float combinedFilm = filmMask * 0.85 + streakMask * 1.15;
          vec3 filmAdd = (sceneCatch * filmMask * 0.52 + (flybyCatch + sirenCatch + sparkCatch) * combinedFilm) * activeScale * 0.22;

          // Dynamic outer-edge dust/frost specks from lane shoulder crossing & drafting (< 18 units)
          vec3 splatTint = uLensSplatterTint * 0.55 + flybyCatch * 0.45 + sirenCatch * 0.35 + sparkCatch * 0.25;
          vec3 splatAdd = splatTint * splatMask * 0.20;

          // Strict peak opacity cap <= 0.22
          outCol.rgb += clamp(filmAdd + splatAdd, vec3(0.0), vec3(0.22));
        }
      }

      // Tier 2 Heavy Fog: immersive peripheral moisture wisps (zero extra texture fetches, center road stays sharp)
      if (uHeavyFogVeil > 0.0001) {
        float periph = smoothstep(0.10, 0.72, dist);
        float horizonBand = 1.0 - smoothstep(0.22, 0.92, abs(vUv.y - 0.42));
        float lowerMist = 1.0 - smoothstep(0.0, 0.62, vUv.y);
        vec2 radUv = aspectDir / max(dist, 0.08);
        float flowA = sin(radUv.x * 4.2 + dist * 6.5 - uHeavyFogScroll * 1.8) *
                      cos(radUv.y * 3.6 - dist * 5.0 + uHeavyFogScroll * 1.2);
        float flowB = sin((radUv.x - radUv.y) * 5.4 + dist * 9.0 - uHeavyFogScroll * 2.5);
        float wisps = 0.60 + 0.40 * (0.62 * flowA + 0.38 * flowB);
        float veilShape = clamp(periph * 0.85 + lowerMist * 0.35 + horizonBand * 0.14, 0.0, 1.0);
        float veilAlpha = clamp(uHeavyFogVeil * veilShape * clamp(wisps, 0.25, 1.0), 0.0, 0.28);
        // Physical optical softening toward ambient scattered fog hue (preserves bright taillights & headlights)
        float luma = dot(outCol.rgb, vec3(0.299, 0.587, 0.114));
        float lightPunch = 1.0 - smoothstep(0.35, 1.15, luma) * 0.58;
        outCol.rgb = mix(outCol.rgb, uHeavyFogColor, veilAlpha * lightPunch);
      }

      gl_FragColor = outCol;
    }
  `,
};

export interface RaceLoadProgress {
  phase: 'clearing' | 'textures' | 'models' | 'environment' | 'shaders' | 'ready';
  progress: number;
  loaded: number;
  total: number;
  currentItem: string;
}

export class RockRacingEngine {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private defaultEnvironmentTex: THREE.Texture | null = null;
  private hdrCache = new Map<string, { bgTex: THREE.Texture; envRT: THREE.WebGLRenderTarget }>();
  private hdrLoading = new Set<string>();
  private hdrPromises = new Map<string, Promise<void>>();
  private preparedPlanetId: PlanetId | null = null;
  private preparedCarId: string | null = null;
  private menuBackdropPlanetId: PlanetId = loadMenuBackdropPlanetId();
  private testModeActive = false;
  private sceneSuspended = false;
  private onIntroComplete?: () => void;
  private camera: THREE.PerspectiveCamera;
  private speedBlurComposer: EffectComposer | null = null;
  private mainRenderPass: RenderPass | null = null;
  private titleShowcaseRenderPass: RenderPass | null = null;
  private bloomPass: UnrealBloomPass | null = null;
  private radialBlurPass: ShaderPass | null = null;
  private outputPass: OutputPass | null = null;
  private colorGradingPass: ShaderPass | null = null;
  private baseToneMappingExposure = 0.96;
  private renderViewportW = 1920;
  private renderViewportH = 1080;
  private unsubscribeColorGrading: (() => void) | null = null;
  private radialBlurIntensity = 0;
  private nitroChromaIntensity = 0;
  private nitroVibeAmp = 0;
  private fogBaseDensity = 0.002;
  private fogBaseColor = new THREE.Color(0x0b1220);
  private fogProfile = {
    minY: 0,
    midY: 0,
    maxY: 0,
    spanY: 1,
    isFoggy: false,
    isHeavyFogTrack: false,
  };
  private heavyFogDensityFactor = 1.0;
  private heavyFogVeil = 0.0;
  private heavyFogScroll = 0.0;
  private _heavyFogScatterTarget = new THREE.Color(0x4b5c70);
  private _heavyFogColorVec = new THREE.Vector3(0.28, 0.34, 0.42);
  private windStreaksMesh!: THREE.InstancedMesh;
  private windStreakGeo!: THREE.PlaneGeometry;
  private windStreakMat!: THREE.MeshBasicMaterial;
  private windStreakTex!: THREE.CanvasTexture;
  private windStreakStates: Array<{
    angle: number;
    radius: number;
    depth: number;
    speed: number;
    len: number;
    width: number;
  }> = [];
  private readonly maxWindStreaks = 22;
  private windStreakFade = 0;
  private _streakColorTmp = new THREE.Color();
  private _streakColorTurbo = new THREE.Color(0xede7db);
  private _streakColorNitro = new THREE.Color(0xdce6f0);
  private _streakMat4 = new THREE.Matrix4();
  private _streakPos = new THREE.Vector3();
  private _streakQuat = new THREE.Quaternion();
  private _streakScale = new THREE.Vector3();
  private _streakEuler = new THREE.Euler();
  // Crisp bloom-free 2D projected tactical vehicle HP/armor micro-bars (zero React re-renders)
  private hpOverlayEl: HTMLDivElement | null = null;
  private hpSlotPool: Array<{
    el: HTMLDivElement;
    ghostEl: HTMLDivElement;
    fillEl: HTMLDivElement;
    visible: boolean;
    tone: 'cyan' | 'amber' | 'crit';
    isPlayer: boolean;
    ownerId: string;
  }> = [];
  private hpBarStates = new Map<
    string,
    { lastRatio: number; ghostRatio: number; holdTimer: number; lastHitAt: number; opacity: number }
  >();
  private _hpProjVec = new THREE.Vector3();
  private _hpViewW = 1280;
  private _hpViewH = 720;
  private sunLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private rimLight: THREE.DirectionalLight;
  private lampLightPool: THREE.PointLight[] = [];
  private lampPoolSlotIdx: number[] = [-1, -1, -1, -1];
  // Permanently mounted pooled lights for closest 1-2 police pursuit interceptors & air unit (zero mid-race shader churn)
  private policePursuitLight!: THREE.PointLight;
  private policePursuitLight2!: THREE.PointLight;
  private policeThrowSpot!: THREE.SpotLight;
  private policeAirLight!: THREE.PointLight;
  private readonly _closestCopsBuf: Array<{ x: number; y: number; z: number; dist: number; phaseOffset: number }> = [
    { x: 0, y: 0, z: 0, dist: Infinity, phaseOffset: 0 },
    { x: 0, y: 0, z: 0, dist: Infinity, phaseOffset: 0 },
  ];
  private readonly _policeStrobeSample = { red: 0, blue: 0 };
  private readonly _sirenColorVec = new THREE.Vector3(0.0, 0.33, 1.0);
  private sirenWashIntensity = 0;
  private sirenChromaIntensity = 0;
  private sirenBiasX = 0;
  private activeLensProfile: LensProfileConfig = resolveLensProfile(undefined);
  private lensDirtActiveStrength = 0;
  private lensBoostFlare = 0;
  private lensSplatterIntensity = 0;
  private lensSparkGlint = 0;
  private readonly _lensBoostColorVec = new THREE.Vector3(1.0, 0.82, 0.56);
  private readonly _lensTargetColorVec = new THREE.Vector3(1.0, 0.82, 0.56);
  private readonly _lensSplatterTintVec = new THREE.Vector3(0.76, 0.86, 0.96);
  private policeEdgeEl: HTMLDivElement | null = null;
  private policeEdgeLeftEl: HTMLDivElement | null = null;
  private policeEdgeRightEl: HTMLDivElement | null = null;
  private policeEdgeBottomEl: HTMLDivElement | null = null;
  private policeEdgeTone: '' | 'blue' | 'violet' | 'red' = '';
  private sirenBorrowedLamps = false;
  private baseSunIntensity = 2.15;
  private _lampColorTmp = new THREE.Color();
  private _rimTargetColor = new THREE.Color();
  private textures: ProceduralTextures;
  private isSoftwareGl: boolean;

  private planet: PlanetConfig;
  private track!: RaceTrack;
  private collapsingTrack: CollapsingTrackManager | null = null;
  private highwayOverpass: HighwayOverpassSystem | null = null;
  private overpassBoostCooldown = 0;
  private lastOverpassBoostZone: string | null = null;
  // Multiplayer-ready camera view list (1P now; append player 2 camera here for 2P split-screen)
  private readonly activeCameraViews: ActiveCameraView[] = [{ mode: 'chase', isJumpCamActive: false }];
  private racers: RacerState[] = [];
  private projectiles: Projectile[] = [];
  private traps: PlacedTrap[] = [];
  private clusterBombs!: ClusterBombSystem;
  private explosionVfx!: CinematicExplosionSystem;
  private shakeKickX = 0;
  private shakeKickZ = 0;
  private cutsceneFlareDamp = 0;
  private victoryLightDamp = 0;
  private readonly rearCam = new THREE.PerspectiveCamera(40, REAR_MIRROR_W / REAR_MIRROR_H, 0.3, 1600);
  private rearRT: THREE.WebGLRenderTarget | null = null;
  private rearPixelBuf: Uint8Array | null = null;
  private rearImageData: ImageData | null = null;
  private rearMirrorCanvas: HTMLCanvasElement | null = null;
  private rearMirrorCtx: CanvasRenderingContext2D | null = null;
  private rearMirrorFrame = 0;
  private rearKillcamActive = false;
  private rearKillcamPhase: 'idle' | 'approach' | 'impact' | 'return' = 'idle';
  private rearKillcamTimer = 0;
  private rearKillcamElapsed = 0;
  private rearKillcamOrbitAngle = 0;
  private rearKillcamSide: -1 | 1 = 1;
  private rearKillcamMinePos = new THREE.Vector3();
  private rearKillcamHasMine = false;
  private readonly rearKillcamTarget = new THREE.Vector3();
  private rearKillcamTrackRacerId: string | null = null;
  private rearKillcamTrackCopId: string | null = null;
  private rearKillcamIsAerial = false;
  private rearKillcamLabel = '';
  private rearKillcamBlend = 0;
  private rearKillcamCooldown = 0;
  private readonly _rearLookTmp = new THREE.Vector3();
  private readonly _rearClosePosTmp = new THREE.Vector3();
  private readonly _obbContact: ObbContact2D = { overlap: 0, nx: 0, nz: 1, contactX: 0, contactZ: 0 };
  private readonly _txResult = createTransmissionStepResult();
  private cinematic!: CinematicDirector;
  private threatDirector!: ThreatDirector;
  private trafficEvents: TrafficEventsDirector | null = null;

  private particlePool: Particle[] = [];
  private particleCursor = 0;
  private particlePositions = new Float32Array(MAX_PARTICLES * 3);
  private particleColors = new Float32Array(MAX_PARTICLES * 3);
  private particleGeo: THREE.BufferGeometry;

  private sparkPool: Particle[] = [];
  private sparkCursor = 0;
  private sparkPositions = new Float32Array(MAX_GUARDRAIL_SPARKS * 3);
  private sparkColors = new Float32Array(MAX_GUARDRAIL_SPARKS * 3);
  private sparkGeo: THREE.BufferGeometry;
  private sparkMat: THREE.PointsMaterial;

  private skidMesh!: THREE.InstancedMesh;
  private skidCursor = 0;
  private skidDummy = new THREE.Object3D();
  private skidPrevMap = new Map<
    string,
    { lx: number; ly: number; lz: number; rx: number; ry: number; rz: number; t: number }
  >();
  private _skidColorTmp = new THREE.Color();

  private debrisPool: DebrisChunk[] = [];
  private debrisCursor = 0;
  private debrisMesh!: THREE.InstancedMesh;
  private debrisDummy = new THREE.Object3D();

  private empWaves: EmpWave[] = [];
  private laserBeams: LaserBeamEffect[] = [];
  private targetingLasers!: TargetingLaserSystem;
  private laserTargetsBuf: LaserRacerTarget[] = [];

  private siegeMissiles: SiegeMissileStrike[] = [];
  private clusterDrops: ClusterDropHazard[] = [];
  private activeArtillery: ActiveArtillery | null = null;
  private activeDrone: ActiveStrikeDrone | null = null;
  private roadblocks: ActiveRoadblock[] = [];

  private keysHeld = new Set<string>();
  private fireQueued = false;
  private devModeActive = false;
  private devFrozen = true;
  private devHighlightBox: THREE.Box3Helper | null = null;
  private devMarkerBox: THREE.Box3 | null = null;
  private devRaycaster = new THREE.Raycaster();
  private devObjectMap = new Map<string, { obj: THREE.Object3D; instanceId: number | null }>();
  private devChildHistory = new Map<string, { obj: THREE.Object3D; instanceId: number | null }>();
  private devHiddenObjects = new Map<string, { obj: THREE.Object3D; prevVisible: boolean }>();
  private devSwapPreviews = new Map<
    string,
    {
      origObj: THREE.Object3D;
      origVisible: boolean;
      previewGroup: THREE.Group;
      glbUrl: string;
    }
  >();
  private devOrigTransforms = new Map<
    string,
    {
      targetObj: THREE.Object3D;
      pos: THREE.Vector3;
      rotY: number;
      scale: THREE.Vector3;
      delta: DevTransformDelta;
    }
  >();
  private devLastOverpassCam = new THREE.Vector3(Infinity, Infinity, Infinity);
  private devCamYaw = 0;
  private devCamPitch = -0.35;
  private devSavedFov = 34;
  private devSavedFogDensity: number | null = null;
  private trapQueued = false;
  private jumpQueued = false;
  private empQueued = false;
  private virtualThrottle = 0;
  private virtualSteer = 0;
  private virtualDrift = false;
  private virtualNitro = false;
  private gamepadState: GamepadInputState = {
    connected: false,
    name: '',
    throttle: 0,
    steer: 0,
    drift: false,
    nitro: false,
    firePressed: false,
    trapPressed: false,
    jumpPressed: false,
    empPressed: false,
    chopperPressed: false,
    cameraPressed: false,
    pausePressed: false,
    recoverPressed: false,
    detonatePressed: false,
  };
  private playerStuckTimer = 0;
  private playerOffTrackTimer = 0;
  private playerFlippedTimer = 0;
  private cameraMode: CameraMode = 'cockpit';
  private fpAirCamBlend = 0;
  private fpAirCamHold = 0;
  private fpAirCamYaw = 0;
  private fpAirCamInit = false;
  private fpRoadLookY = 0;
  private fpRoadLookInit = false;

  private phase: GamePhase = 'title';
  private saveState: SaveState;
  private cash = 0;
  private raceEarnings = 0;
  private prizeCash = 0;
  private playerWrecks = 0;
  private raceElapsedSec = 0;
  private takedowns = 0;
  private countdownTimer = 0;
  private lastCountdownInt = 4;
  private hitstopTimer = 0;
  private slowMoTimer = 0;
  private slowMoScale = 1.0;
  private finishCamTimer = 0;
  private shakeIntensity = 0;
  private camLeadX = 0;
  private camLeadZ = 0;
  private lastPlayerGear = 1;
  private wasPlayerBoosting = false;
  private lastPlayerPlace = 4;
  private firstBloodDone = false;
  private lowArmorAnnounced = false;
  private nemesisId: string | null = null;
  private strikePoints = 0;
  private chopperReadyNotified = false;
  private activeChopper: ActiveChopper | null = null;
  private doomedChopper: {
    rcId: string;
    detonated: boolean;
    attackerId: string;
    hoverX: number;
    hoverY: number;
    hoverZ: number;
    blastX: number;
    blastZ: number;
    takedownTimer?: number;
  } | null = null;
  private chopperCutsceneToggle = false;
  private hostileChopperTimer = 0;
  private hostileChopperSpawned = false;
  private impactCutsceneCooldown = 0;
  private lastExplosiveHitAt = -10;
  private routeChangers: RouteChangerSystem | null = null;
  private titleShowcase: TitleHeroShowcase | null = null;
  private titleIntro: TitleIntroTeaser | null = null;
  private titleIntroSnap: TitleIntroSnapshot = {
    active: false,
    sceneIndex: 0,
    progress: 0,
    blackAlpha: 1,
    titleText: '',
    subtitleText: '',
  };
  private callout: AnnouncerCallout | null = null;
  private calloutTimer = 0;
  private calloutId = 1;

  private onHudUpdate: (snapshot: HudSnapshot) => void;
  private onPhaseRequest: (phase: GamePhase) => void;
  private hudEmitAccum = 0;
  private elapsed = 0;
  private terraDogTimer = 5.0;
  private frameId = 0;
  private lastTime = performance.now();
  private disposed = false;

  constructor(
    container: HTMLElement,
    initialSave: SaveState,
    onHudUpdate: (snapshot: HudSnapshot) => void,
    onPhaseRequest: (phase: GamePhase) => void,
    options?: { deferBoot?: boolean },
  ) {
    this.container = container;
    this.saveState = initialSave;
    soundEngine.setLanguage(initialSave.language);
    this.cash = initialSave.cash;
    this.onHudUpdate = onHudUpdate;
    this.onPhaseRequest = onPhaseRequest;
    this.planet = this.getIntroCutscenePlanet(initialSave.selectedPlanet);

    this.isSoftwareGl = (() => {
      const probe = document.createElement('canvas').getContext('webgl2');
      if (!probe) return true;
      const ext = probe.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : probe.RENDERER;
      const gpu = String(probe.getParameter(param));
      probe.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    const gfx = getActiveGraphicsSettings();
    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl && gfx.preset !== 'low',
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.baseToneMappingExposure = 0.96;
    this.renderer.toneMappingExposure = resolveEffectiveExposure(this.baseToneMappingExposure);
    const isLowPreset = gfx.preset === 'low';
    const initialPixelRatio = isLowPreset
      ? 0.75
      : gfx.preset === 'medium'
        ? 1.0
        : getEffectivePixelRatio(this.isSoftwareGl, gfx);
    this.renderer.setPixelRatio(initialPixelRatio);
    const shadowSize = isLowPreset ? 0 : getEffectiveShadowMapSize(this.isSoftwareGl, gfx);
    this.renderer.shadowMap.enabled = shadowSize > 0;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.domElement.addEventListener('webglcontextlost', this.handleWebGlContextLost);
    this.renderer.domElement.addEventListener('webglcontextrestored', this.handleWebGlContextRestored);

    const w = container.clientWidth || window.innerWidth;
    const h = container.clientHeight || window.innerHeight;
    this.renderViewportW = w;
    this.renderViewportH = h;
    this.renderer.setSize(w, h);
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.style.backgroundColor = '#060911';
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    // Cinematic outdoor automotive environment map: crisp sky & specular light strips above,
    // deep dark charcoal ground below so cars & night choppers keep rich shadow contrast!
    const envScene = new THREE.Scene();
    envScene.background = new THREE.Color(0x0c1424);
    const groundCard = new THREE.Mesh(
      new THREE.PlaneGeometry(80, 80),
      new THREE.MeshBasicMaterial({ color: 0x090d14 }),
    );
    groundCard.rotation.x = -Math.PI / 2;
    groundCard.position.y = -6;
    envScene.add(groundCard);

    const horizonBand = new THREE.Mesh(
      new THREE.CylinderGeometry(28, 28, 9, 24, 1, true),
      new THREE.MeshBasicMaterial({ color: 0x2f4b78, side: THREE.BackSide }),
    );
    horizonBand.position.y = 1.5;
    envScene.add(horizonBand);

    const skyDome = new THREE.Mesh(
      new THREE.SphereGeometry(28, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.48),
      new THREE.MeshBasicMaterial({ color: 0x4b6e9e, side: THREE.BackSide }),
    );
    envScene.add(skyDome);

    const stripGeo = new THREE.PlaneGeometry(24, 3.2);
    const keyStrip = new THREE.Mesh(stripGeo, new THREE.MeshBasicMaterial({ color: 0xfff3dc }));
    keyStrip.position.set(12, 16, 10);
    keyStrip.lookAt(0, 0, 0);
    envScene.add(keyStrip);

    const rimStrip = new THREE.Mesh(
      new THREE.PlaneGeometry(22, 2.4),
      new THREE.MeshBasicMaterial({ color: 0x99ccff }),
    );
    rimStrip.position.set(-14, 11, -12);
    rimStrip.lookAt(0, 0, 0);
    envScene.add(rimStrip);

    const zenithStrip = new THREE.Mesh(
      new THREE.PlaneGeometry(18, 4.5),
      new THREE.MeshBasicMaterial({ color: 0xdbeafe }),
    );
    zenithStrip.position.set(0, 22, 0);
    zenithStrip.rotation.x = Math.PI / 2;
    envScene.add(zenithStrip);

    this.scene.environment = pmrem.fromScene(envScene, 0.035).texture;
    this.defaultEnvironmentTex = this.scene.environment;
    this.scene.environmentIntensity = 0.72;
    groundCard.geometry.dispose();
    (groundCard.material as THREE.Material).dispose();
    horizonBand.geometry.dispose();
    (horizonBand.material as THREE.Material).dispose();
    skyDome.geometry.dispose();
    (skyDome.material as THREE.Material).dispose();
    stripGeo.dispose();
    (keyStrip.material as THREE.Material).dispose();
    rimStrip.geometry.dispose();
    (rimStrip.material as THREE.Material).dispose();
    zenithStrip.geometry.dispose();
    (zenithStrip.material as THREE.Material).dispose();
    pmrem.dispose();

    // Elevated wide isometric chase camera showing multi-tier track & distant horizon skybox
    this.camera = new THREE.PerspectiveCamera(34, w / h, 0.5, 4800);
    this.camera.layers.enable(LAYER_PLAYER_VFX);
    this.rearCam.layers.disable(LAYER_PLAYER_VFX);
    this.camera.position.set(44, 48, -110);

    // Post-processing composer: half-res cinematic UnrealBloomPass + peripheral radial speed blur + ACES OutputPass + Analog Synth-Realism Grading
    this.speedBlurComposer = new EffectComposer(this.renderer);
    this.speedBlurComposer.setPixelRatio(initialPixelRatio);
    this.speedBlurComposer.setSize(w, h);
    this.mainRenderPass = new RenderPass(this.scene, this.camera);
    this.speedBlurComposer.addPass(this.mainRenderPass);
    this.titleShowcaseRenderPass = new RenderPass(this.scene, this.camera);
    this.titleShowcaseRenderPass.clear = false;
    this.titleShowcaseRenderPass.clearDepth = true;
    this.titleShowcaseRenderPass.enabled = false;
    this.speedBlurComposer.addPass(this.titleShowcaseRenderPass);
    this.bloomPass = new UnrealBloomPass(
      new THREE.Vector2(Math.max(1, Math.floor(w / 2)), Math.max(1, Math.floor(h / 2))),
      ANALOG_SYNTH_BLOOM.strength,
      ANALOG_SYNTH_BLOOM.radius,
      ANALOG_SYNTH_BLOOM.threshold,
    );
    this.bloomPass.enabled = !this.isSoftwareGl && !isLowPreset;
    this.speedBlurComposer.addPass(this.bloomPass);
    this.radialBlurPass = new ShaderPass(RadialBlurShader);
    this.radialBlurPass.uniforms.uAspect.value = w / Math.max(1, h);
    this.radialBlurPass.uniforms.uLensDirtTex.value = getEmptyLensTexture();
    this.speedBlurComposer.addPass(this.radialBlurPass);
    this.outputPass = new OutputPass();
    this.speedBlurComposer.addPass(this.outputPass);
    this.colorGradingPass = createColorGradingPass();
    this.speedBlurComposer.addPass(this.colorGradingPass);
    this.syncColorGradingVisuals();
    this.unsubscribeColorGrading = subscribeColorGrading(() => {
      this.syncColorGradingVisuals();
    });

    const hemi = new THREE.HemisphereLight(0xcbd5e1, 0x161c28, 0.39);
    this.scene.add(hemi);
    this.hemiLight = hemi;

    const sun = new THREE.DirectionalLight(0xffe7c7, 2.15);
    sun.position.set(58, 54, 38);
    sun.castShadow = shadowSize > 0;
    sun.shadow.mapSize.width = shadowSize > 0 ? shadowSize : 1024;
    sun.shadow.mapSize.height = shadowSize > 0 ? shadowSize : 1024;
    const d = 82;
    sun.shadow.camera.left = -d;
    sun.shadow.camera.right = d;
    sun.shadow.camera.top = d;
    sun.shadow.camera.bottom = -d;
    sun.shadow.camera.near = 5;
    sun.shadow.camera.far = 230;
    sun.shadow.bias = -0.0005;
    sun.shadow.normalBias = 0.025;
    this.scene.add(sun);
    this.scene.add(sun.target);
    this.sunLight = sun;

    const rim = new THREE.DirectionalLight(0x60a5fa, 0.72);
    rim.position.set(-60, 28, -56);
    rim.castShadow = false;
    this.scene.add(rim);
    this.rimLight = rim;

    // Reusable pool of dynamic physical PointLights for nearest streetlamps (zero GC, zero shader churn)
    const lampPoolSize = this.isSoftwareGl ? 2 : 4;
    for (let i = 0; i < lampPoolSize; i++) {
      const pl = new THREE.PointLight(0xffffff, 0, 42, 1.55);
      pl.position.set(0, -500, 0);
      pl.castShadow = false;
      this.scene.add(pl);
      this.lampLightPool.push(pl);
    }

    // Pre-allocated long-throw shadowless pooled lights for closest 1-2 pursuit interceptors (distance=45, decay=1.4, zero GC)
    this.policePursuitLight = new THREE.PointLight(0x0055ff, 0, 45, 1.4);
    this.policePursuitLight.position.set(0, -500, 0);
    this.policePursuitLight.castShadow = false;
    this.scene.add(this.policePursuitLight);

    this.policePursuitLight2 = new THREE.PointLight(0xff0d1a, 0, 45, 1.4);
    this.policePursuitLight2.position.set(0, -500, 0);
    this.policePursuitLight2.castShadow = false;
    this.scene.add(this.policePursuitLight2);

    // Wide-angle forward-pitched shadowless SpotLight projecting siren waves ahead of the player's bumper & onto guardrails
    this.policeThrowSpot = new THREE.SpotLight(0x0055ff, 0, 58, Math.PI * 0.44, 0.85, 1.35);
    this.policeThrowSpot.position.set(0, -500, 0);
    this.policeThrowSpot.castShadow = false;
    this.policeThrowSpot.target.position.set(0, -500, 1);
    this.scene.add(this.policeThrowSpot);
    this.scene.add(this.policeThrowSpot.target);

    this.policeAirLight = new THREE.PointLight(0x3b82f6, 0, 10, 1.8);
    this.policeAirLight.position.set(0, -500, 0);
    this.policeAirLight.castShadow = false;
    this.scene.add(this.policeAirLight);

    this.targetingLasers = new TargetingLaserSystem();
    this.scene.add(this.targetingLasers.group);

    // Photorealistic cinematic-grade atmospheric airflow wisps (single InstancedMesh, 1 draw call, zero cartoon blue arrows)
    const streakCanvas = document.createElement('canvas');
    streakCanvas.width = 8;
    streakCanvas.height = 128;
    const sCtx = streakCanvas.getContext('2d');
    if (sCtx) {
      // Long ultra-soft feathered longitudinal fade
      const vGrad = sCtx.createLinearGradient(0, 0, 0, 128);
      vGrad.addColorStop(0.0, 'rgba(255,255,255,0)');
      vGrad.addColorStop(0.22, 'rgba(255,255,255,0.22)');
      vGrad.addColorStop(0.5, 'rgba(255,255,255,0.92)');
      vGrad.addColorStop(0.78, 'rgba(255,255,255,0.2)');
      vGrad.addColorStop(1.0, 'rgba(255,255,255,0)');
      sCtx.fillStyle = vGrad;
      sCtx.fillRect(0, 0, 8, 128);
      // Soft horizontal feather so edges dissolve into air instead of hard vector strips
      sCtx.globalCompositeOperation = 'destination-in';
      const hGrad = sCtx.createLinearGradient(0, 0, 8, 0);
      hGrad.addColorStop(0.0, 'rgba(255,255,255,0)');
      hGrad.addColorStop(0.5, 'rgba(255,255,255,1)');
      hGrad.addColorStop(1.0, 'rgba(255,255,255,0)');
      sCtx.fillStyle = hGrad;
      sCtx.fillRect(0, 0, 8, 128);
      sCtx.globalCompositeOperation = 'source-over';
    }
    this.windStreakTex = new THREE.CanvasTexture(streakCanvas);
    this.windStreakGeo = new THREE.PlaneGeometry(1, 1);
    this.windStreakGeo.rotateX(Math.PI / 2);
    this.windStreakMat = new THREE.MeshBasicMaterial({
      color: 0xdce6f0,
      map: this.windStreakTex,
      transparent: true,
      opacity: 0,
      blending: THREE.NormalBlending,
      depthWrite: false,
      depthTest: false,
      side: THREE.DoubleSide,
    });
    this.windStreaksMesh = new THREE.InstancedMesh(
      this.windStreakGeo,
      this.windStreakMat,
      this.maxWindStreaks,
    );
    this.windStreaksMesh.layers.set(LAYER_PLAYER_VFX);
    this.windStreaksMesh.frustumCulled = false;
    this.windStreaksMesh.renderOrder = 26;
    this.windStreaksMesh.visible = false;
    this.windStreaksMesh.count = 0;
    for (let i = 0; i < this.maxWindStreaks; i++) {
      // Favor left/right peripheral corridors with subtle organic variance
      const side = i % 2 === 0 ? 0 : Math.PI;
      const spread = (Math.random() - 0.5) * 1.65;
      const angle = side + spread;
      const radius = 0.94 + Math.random() * 0.36;
      const depth = 2.0 + Math.random() * 24.0;
      const speed = 92 + Math.random() * 64;
      const len = 8.5 + Math.random() * 7.0;
      const width = 0.0055 + Math.random() * 0.006;
      this.windStreakStates.push({ angle, radius, depth, speed, len, width });
      this.windStreaksMesh.setMatrixAt(i, this._streakMat4);
    }
    this.windStreaksMesh.instanceMatrix.needsUpdate = true;
    this.scene.add(this.windStreaksMesh);

    // Mount crisp bloom-free 2D tactical HP bar overlay directly above canvas
    const hpOverlay = document.createElement('div');
    hpOverlay.className = 'tac-hp-overlay';
    for (let i = 0; i < 14; i++) {
      const slotEl = document.createElement('div');
      slotEl.className = 'tac-hp-slot';
      const track = document.createElement('div');
      track.className = 'tac-hp-track';
      const ghost = document.createElement('div');
      ghost.className = 'tac-hp-ghost';
      const fill = document.createElement('div');
      fill.className = 'tac-hp-fill';
      const ticks = document.createElement('div');
      ticks.className = 'tac-hp-ticks';
      track.appendChild(ghost);
      track.appendChild(fill);
      track.appendChild(ticks);
      slotEl.appendChild(track);
      hpOverlay.appendChild(slotEl);
      this.hpSlotPool.push({
        el: slotEl,
        ghostEl: ghost,
        fillEl: fill,
        visible: false,
        tone: 'cyan',
        isPlayer: false,
        ownerId: '',
      });
    }
    this.container.appendChild(hpOverlay);
    this.hpOverlayEl = hpOverlay;

    // Directional peripheral police strobe edge vignette (outer 12% edges only, central 76% clean)
    const policeEdge = document.createElement('div');
    policeEdge.className = 'police-edge-overlay';
    const peLeft = document.createElement('div');
    peLeft.className = 'police-edge-left';
    const peRight = document.createElement('div');
    peRight.className = 'police-edge-right';
    const peBottom = document.createElement('div');
    peBottom.className = 'police-edge-bottom';
    policeEdge.appendChild(peLeft);
    policeEdge.appendChild(peRight);
    policeEdge.appendChild(peBottom);
    this.container.appendChild(policeEdge);
    this.policeEdgeEl = policeEdge;
    this.policeEdgeLeftEl = peLeft;
    this.policeEdgeRightEl = peRight;
    this.policeEdgeBottomEl = peBottom;

    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    setRendererMaxAnisotropy(maxAniso);
    this.textures = createProceduralTextures(maxAniso);

    for (let i = 0; i < MAX_PARTICLES; i++) {
      this.particlePool.push({
        active: false,
        x: 0,
        y: -120,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        life: 0,
        maxLife: 1,
        r: 1,
        g: 1,
        b: 1,
      });
      this.particlePositions[i * 3 + 1] = -120;
    }
    this.particleGeo = new THREE.BufferGeometry();
    this.particleGeo.setAttribute('position', new THREE.BufferAttribute(this.particlePositions, 3));
    this.particleGeo.setAttribute('color', new THREE.BufferAttribute(this.particleColors, 3));
    const pMat = new THREE.PointsMaterial({
      size: 1.85,
      map: this.textures.particleSoft,
      vertexColors: true,
      transparent: true,
      opacity: 0.92,
      depthWrite: false,
    });
    const pPoints = new THREE.Points(this.particleGeo, pMat);
    pPoints.frustumCulled = false;
    pPoints.layers.set(LAYER_PLAYER_VFX);
    this.scene.add(pPoints);

    // Pooled additive metallic sparks for guardrail impacts & scrapes (zero per-frame allocations)
    for (let i = 0; i < MAX_GUARDRAIL_SPARKS; i++) {
      this.sparkPool.push({
        active: false,
        x: 0,
        y: -120,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        life: 0,
        maxLife: 1,
        r: 1,
        g: 0.72,
        b: 0.16,
      });
      this.sparkPositions[i * 3 + 1] = -120;
    }
    this.sparkGeo = new THREE.BufferGeometry();
    this.sparkGeo.setAttribute('position', new THREE.BufferAttribute(this.sparkPositions, 3));
    this.sparkGeo.setAttribute('color', new THREE.BufferAttribute(this.sparkColors, 3));
    this.sparkMat = new THREE.PointsMaterial({
      size: 0.72,
      map: this.textures.particleSoft,
      vertexColors: true,
      transparent: true,
      opacity: 0.96,
      blending: THREE.AdditiveBlending,
      depthTest: true,
      depthWrite: false,
      toneMapped: false,
    });
    const sparkPoints = new THREE.Points(this.sparkGeo, this.sparkMat);
    sparkPoints.frustumCulled = false;
    sparkPoints.layers.set(LAYER_PLAYER_VFX);
    this.scene.add(sparkPoints);

    // Instanced AAA Continuous 4-Rib Tire-Tread Skidmarks Pool (1 draw call total)
    const skidCanvas = document.createElement('canvas');
    skidCanvas.width = 256;
    skidCanvas.height = 512;
    const sctx = skidCanvas.getContext('2d');
    if (sctx) {
      sctx.clearRect(0, 0, 256, 512);
      // 4 rubber tread ribs separated by 3 crisp drainage channels (zero flat rectangle look)
      const ribs: Array<[number, number, number]> = [
        [24, 52, 0.72],
        [72, 108, 0.96],
        [124, 162, 0.96],
        [178, 212, 0.78],
      ];
      for (let r = 0; r < ribs.length; r++) {
        const [x0, x1, baseOp] = ribs[r];
        const w = x1 - x0;
        const gradX = sctx.createLinearGradient(x0, 0, x1, 0);
        gradX.addColorStop(0.0, `rgba(255,255,255,${baseOp * 0.45})`);
        gradX.addColorStop(0.2, `rgba(255,255,255,${baseOp})`);
        gradX.addColorStop(0.8, `rgba(255,255,255,${baseOp})`);
        gradX.addColorStop(1.0, `rgba(255,255,255,${baseOp * 0.45})`);
        sctx.fillStyle = gradX;
        sctx.fillRect(x0, 0, w, 512);

        // Angled micro-sipes & rubber shear streaks inside each rib
        sctx.save();
        sctx.globalCompositeOperation = 'destination-out';
        for (let y = 14; y < 512; y += 34) {
          sctx.fillStyle = 'rgba(0,0,0,0.42)';
          sctx.beginPath();
          sctx.moveTo(x0, y);
          sctx.lineTo(x1, y + (r < 2 ? -6 : 6));
          sctx.lineTo(x1, y + (r < 2 ? -2 : 10));
          sctx.lineTo(x0, y + 4);
          sctx.closePath();
          sctx.fill();
        }
        sctx.restore();
      }
      // Subtle burnt-rubber scrub speckle across tread grooves
      for (let i = 0; i < 380; i++) {
        const px = 22 + ((i * 73) % 192);
        const py = (i * 137) % 512;
        sctx.fillStyle = 'rgba(255,255,255,0.20)';
        sctx.fillRect(px, py, 2 + (i % 3), 10 + (i % 24));
      }
      // Soft longitudinal head & tail feather so overlapping segments blend seamlessly into continuous ribbons
      sctx.save();
      sctx.globalCompositeOperation = 'destination-in';
      const fadeY = sctx.createLinearGradient(0, 0, 0, 512);
      fadeY.addColorStop(0.0, 'rgba(0,0,0,0.0)');
      fadeY.addColorStop(0.14, 'rgba(0,0,0,1.0)');
      fadeY.addColorStop(0.86, 'rgba(0,0,0,1.0)');
      fadeY.addColorStop(1.0, 'rgba(0,0,0,0.0)');
      sctx.fillStyle = fadeY;
      sctx.fillRect(0, 0, 256, 512);
      sctx.restore();
    }
    const skidTex = new THREE.CanvasTexture(skidCanvas);
    skidTex.colorSpace = THREE.SRGBColorSpace;
    skidTex.anisotropy = Math.min(4, this.renderer.capabilities.getMaxAnisotropy());
    skidTex.needsUpdate = true;

    const skidGeo = new THREE.PlaneGeometry(0.42, 1.0);
    skidGeo.rotateX(-Math.PI / 2);
    const skidMat = new THREE.MeshBasicMaterial({
      map: skidTex,
      color: 0xffffff,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -3,
      polygonOffsetUnits: -3,
    });
    this.skidMesh = new THREE.InstancedMesh(skidGeo, skidMat, MAX_SKIDMARKS);
    this.skidMesh.frustumCulled = false;
    this.skidMesh.layers.set(LAYER_PLAYER_VFX);
    this.skidDummy.position.set(0, -140, 0);
    this.skidDummy.scale.set(0.001, 0.001, 0.001);
    this.skidDummy.updateMatrix();
    this._skidColorTmp.setHex(0x0b0d12);
    for (let i = 0; i < MAX_SKIDMARKS; i++) {
      this.skidMesh.setMatrixAt(i, this.skidDummy.matrix);
      this.skidMesh.setColorAt(i, this._skidColorTmp);
    }
    this.skidMesh.instanceMatrix.needsUpdate = true;
    if (this.skidMesh.instanceColor) this.skidMesh.instanceColor.needsUpdate = true;
    this.scene.add(this.skidMesh);

    // Instanced 3D Wreckage Debris Pool
    const debGeo = new THREE.BoxGeometry(0.36, 0.22, 0.52);
    const debMat = new THREE.MeshStandardMaterial({
      color: 0x334155,
      emissive: 0x9a3412,
      emissiveIntensity: 0.45,
      roughness: 0.4,
      metalness: 0.75,
    });
    this.debrisMesh = new THREE.InstancedMesh(debGeo, debMat, MAX_DEBRIS);
    this.debrisMesh.frustumCulled = false;
    this.debrisDummy.position.set(0, -140, 0);
    this.debrisDummy.updateMatrix();
    for (let i = 0; i < MAX_DEBRIS; i++) {
      this.debrisPool.push({
        active: false,
        x: 0,
        y: -140,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        rx: 0,
        ry: 0,
        life: 0,
      });
      this.debrisMesh.setMatrixAt(i, this.debrisDummy.matrix);
    }
    this.debrisMesh.instanceMatrix.needsUpdate = true;
    this.scene.add(this.debrisMesh);

    this.explosionVfx = new CinematicExplosionSystem(this.scene, this.isSoftwareGl);
    this.clusterBombs = new ClusterBombSystem(this.scene, {
      sampleGround: (x, z) => {
        const proj = this.track.projectDrivingSurface(x, z);
        const clampedLat = THREE.MathUtils.clamp(
          proj.lateral,
          -proj.sample.halfWidth + 0.6,
          proj.sample.halfWidth - 0.6,
        );
        const y = proj.sample.y + Math.sin(proj.sample.bankAngle) * clampedLat;
        return {
          y,
          bankAngle: proj.sample.bankAngle,
          tx: proj.sample.tx,
          ty: proj.sample.ty,
          tz: proj.sample.tz,
        };
      },
      onCountdownStart: (pos, ownerId) => {
        const player = this.racers[0];
        const dist = ownerId === 'player' || !player ? 0 : Math.hypot(pos.x - player.x, pos.z - player.z);
        soundEngine.playBombCountdown(dist);
      },
      onMainExplosion: (pos, ownerId) => {
        this.spawnExplosion(pos.x, pos.y, pos.z, 40, 1.4);
        this.trafficEvents?.applyAreaBlastToCops(pos.x, pos.y, pos.z, 8.5, 95, 24, ownerId, true);
        const player = this.racers[0];
        const dist = player ? Math.hypot(pos.x - player.x, pos.z - player.z) : 0;
        if (dist < 110) {
          soundEngine.playBigExplosion('car');
        }
        if (dist < 42) {
          this.shakeIntensity = Math.max(this.shakeIntensity, dist < 14 ? 0.98 : 0.55);
        }
      },
      onSubExplosion: (pos, ownerId) => {
        this.spawnExplosion(pos.x, pos.y, pos.z, 18, 1.15);
        this.trafficEvents?.applyAreaBlastToCops(pos.x, pos.y, pos.z, 7.5, 38, 16, ownerId, true);
        const player = this.racers[0];
        const dist = player ? Math.hypot(pos.x - player.x, pos.z - player.z) : 0;
        if (dist < 105) {
          soundEngine.playClusterSubExplosion(dist);
        }
        if (dist < 32) {
          this.shakeIntensity = Math.max(this.shakeIntensity, 0.35);
        }
      },
      shouldProximityDetonate: (x, z, radius) => {
        return !!this.trafficEvents?.hasCopNear(x, z, radius);
      },
      applyDamage: (car, damage, impulseX, impulseZ, heavyLaunch, ownerId) => {
        const target = this.racers.find((rc) => rc.id === car.id);
        if (!target) return;
        this.applyDamage(target, damage, ownerId, impulseX, impulseZ, heavyLaunch);
      },
    });

    this.cinematic = new CinematicDirector(
      this.camera,
      () => this.racers[0] ?? null,
      (x, z) => (this.track ? this.track.getTerrainHeightAt(x, z) : 0),
      () => {
        if (!this.disposed && this.racers.length > 0) {
          this.emitHud();
        }
      },
    );

    this.threatDirector = new ThreatDirector(this.cinematic, {
      spawnCombatHeli: (mode) => this.triggerThreatCombatHeli(mode),
      spawnPoliceHeli: (mode) => this.triggerThreatPoliceHeli(mode),
      spawnArtilleryLauncher: (mode) => this.triggerThreatArtillery(mode),
      spawnDrone: () => this.triggerThreatDrone(),
      spawnRoadblock: () => this.triggerThreatRoadblock(),
    });

    if (options?.deferBoot) {
      this.sceneSuspended = true;
      this.titleIntro = null;
      this.titleIntroSnap = {
        active: false,
        sceneIndex: 0,
        progress: 0,
        blackAlpha: 1,
        titleText: '',
        subtitleText: '',
      };
      this.renderer.setClearColor(0x000000, 1);
      this.renderer.clear(true, true, true);
    } else {
      this.loadPlanetScene(this.planet);

      const startupGfx = getActiveGraphicsSettings();
      if (startupGfx.introEnabled) {
        try {
          this.titleIntro = new TitleIntroTeaser(
            this.scene.environment,
            this.textures,
            this.isSoftwareGl,
            w / h,
            () => this.hdrCache.get('/3d/massive_dark_industrial_cyber-metropoli.hdr') ?? null,
          );
          this.titleIntroSnap = {
            active: true,
            sceneIndex: 0,
            progress: 0,
            blackAlpha: 0.45,
            titleText: 'TERRA PRIME · 02:40',
            subtitleText: this.saveState.language === 'uk' ? 'Сектор Apex Citadel' : 'Apex Citadel Sector',
          };
        } catch (err) {
          console.error('[Metal Racing] Failed to initialize TitleIntroTeaser:', err);
          this.titleIntro = null;
          this.titleIntroSnap = {
            active: false,
            sceneIndex: 4,
            progress: 1,
            blackAlpha: 0,
            titleText: '',
            subtitleText: '',
          };
        }
      } else {
        this.titleIntro = null;
        this.titleIntroSnap = {
          active: false,
          sceneIndex: 4,
          progress: 1,
          blackAlpha: 0,
          titleText: '',
          subtitleText: '',
        };
      }

      this.ensureTitleShowcase();
      if (this.titleIntro?.active) {
        soundEngine.startIntroMusic();
      } else {
        soundEngine.startMenuMusic();
      }
    }

    window.addEventListener('resize', this.handleResize);
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('blur', this.handleBlur);

    this.emitHud();
    this.startLoop();
  }

  private contextLost = false;

  private handleWebGlContextLost = (e: Event): void => {
    e.preventDefault();
    this.contextLost = true;
    console.warn('[Metal Racing] WebGL context lost — waiting for recovery.');
  };

  private handleWebGlContextRestored = (): void => {
    this.contextLost = false;
    console.info('[Metal Racing] WebGL context restored — rebuilding scene.');
    try {
      this.renderer.setRenderTarget(null);
      this.renderer.autoClear = true;
      this.renderer.setClearColor(0x000000, 1);
      for (const entry of this.hdrCache.values()) {
        entry.bgTex.dispose();
        entry.envRT.dispose();
      }
      this.hdrCache.clear();
      this.hdrLoading.clear();
      this.hdrPromises.clear();
      this.handleResize();
      if (this.phase === 'title') {
        const titleBackdrop = this.getTitleBackdropPlanet();
        this.loadPlanetScene(titleBackdrop);
        if (this.titleShowcase) {
          this.titleShowcase.dispose();
          this.titleShowcase = null;
        }
        this.ensureTitleShowcase(true);
        const restoredShowcase = this.titleShowcase as TitleHeroShowcase | null;
        restoredShowcase?.setEnvironment(this.scene.environment);
        restoredShowcase?.resetEntrance(false);
      } else if (this.track) {
        this.loadPlanetScene(this.planet);
        this.spawnRacers();
      }
      this.renderer.render(this.scene, this.camera);
    } catch (err) {
      console.error('[Metal Racing] Failed to rebuild after WebGL context restore:', err);
    }
  };

  public setOnIntroComplete(cb?: () => void): void {
    this.onIntroComplete = cb;
  }

  /**
   * Stage 2 of the Cold-Boot Startup Sequence:
   * Preloads fonts, UI images, planet HDRI/textures, and ALL opening intro GLB scenes,
   * then runs renderer.compile + 2 hidden warmup frames behind the black LOADING... screen
   * so the opening intro cutscene launches at 100% readiness from exact frame 0.
   */
  public async prepareColdBootIntroAsync(
    onProgress?: (info: { progress: number; statusText: string }) => void,
    uiImageUrls: readonly string[] = [],
  ): Promise<boolean> {
    if (this.disposed) return false;
    this.sceneSuspended = true;
    this.phase = 'title';
    resetAssetLoadCounters();

    const uk = this.saveState.language === 'uk';
    onProgress?.({
      progress: 0.04,
      statusText: uk ? 'ЗАВАНТАЖЕННЯ ШРИФТІВ ТА ІКОНОК...' : 'LOADING FONTS & UI ASSETS...',
    });
    await yieldFrame();
    if (this.disposed) return false;

    const fontReady =
      typeof document !== 'undefined' && 'fonts' in document
        ? Promise.race([
            document.fonts.ready.catch(() => undefined),
            new Promise<void>((resolve) => window.setTimeout(resolve, 3500)),
          ])
        : Promise.resolve();
    const uiReady = uiImageUrls.length > 0 ? preloadUiImages(uiImageUrls) : Promise.resolve();
    await Promise.allSettled([fontReady, uiReady]);
    if (this.disposed) return false;

    onProgress?.({
      progress: 0.12,
      statusText: uk ? 'ЗАВАНТАЖЕННЯ 3D-МОДЕЛЕЙ ТА ТЕКСТУР...' : 'LOADING 3D MODELS & TEXTURES...',
    });
    await yieldFrame();
    if (this.disposed) return false;

    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    const startupGfx = getActiveGraphicsSettings();
    const bootBackdrop = startupGfx.introEnabled
      ? this.getIntroCutscenePlanet()
      : this.getTitleBackdropPlanet();
    if (!this.track || this.planet.id !== bootBackdrop.id) {
      this.loadPlanetScene(bootBackdrop);
    }

    if (startupGfx.introEnabled) {
      try {
        this.titleIntro = new TitleIntroTeaser(
          this.scene.environment,
          this.textures,
          this.isSoftwareGl,
          w / Math.max(1, h),
          () => this.hdrCache.get('/3d/massive_dark_industrial_cyber-metropoli.hdr') ?? null,
        );
        this.titleIntroSnap = {
          active: true,
          sceneIndex: 0,
          progress: 0,
          blackAlpha: 0.45,
          titleText: 'TERRA PRIME · 02:40',
          subtitleText: uk ? 'Сектор Apex Citadel' : 'Apex Citadel Sector',
        };
      } catch (err) {
        console.error('[Metal Racing] Failed to initialize TitleIntroTeaser:', err);
        this.titleIntro = null;
        this.titleIntroSnap = {
          active: false,
          sceneIndex: 4,
          progress: 1,
          blackAlpha: 0,
          titleText: '',
          subtitleText: '',
        };
      }
    } else {
      this.titleIntro = null;
      this.titleIntroSnap = {
        active: false,
        sceneIndex: 4,
        progress: 1,
        blackAlpha: 0,
        titleText: '',
        subtitleText: '',
      };
      this.ensureTitleShowcase();
    }

    let polling = true;
    const reportStats = () => {
      if (!polling || this.disposed) return;
      const stats = getAssetLoadStats();
      const hdrPending = this.hdrPromises.size;
      const total = Math.max(1, stats.total + hdrPending);
      const loaded = Math.min(total, stats.loaded);
      const ratio = total > 0 ? loaded / total : 0;
      onProgress?.({
        progress: Math.min(0.68, 0.12 + ratio * 0.56),
        statusText:
          hdrPending > 0 && stats.pendingGlbs === 0
            ? uk
              ? 'ПІДГОТОВКА ОСВІТЛЕННЯ ТА HDRI...'
              : 'PREPARING LIGHTING & HDRI...'
            : uk
            ? 'ЗАВАНТАЖЕННЯ 3D-МОДЕЛЕЙ ТА ТЕКСТУР...'
            : 'LOADING 3D MODELS & TEXTURES...',
      });
    };

    reportStats();
    const pollTimer = window.setInterval(reportStats, 80);
    try {
      await whenAllPendingLoadsSettled(30000);
      while (this.hdrPromises.size > 0 && !this.disposed) {
        reportStats();
        await Promise.allSettled(Array.from(this.hdrPromises.values()));
      }
      await whenAllPendingLoadsSettled(8000);
    } finally {
      polling = false;
      window.clearInterval(pollTimer);
    }
    if (this.disposed) return false;

    onProgress?.({
      progress: 0.72,
      statusText: uk ? 'КОМПІЛЯЦІЯ ШЕЙДЕРІВ...' : 'COMPILING SHADERS...',
    });
    await yieldFrame();
    if (this.disposed) return false;

    const ang = this.elapsed * 0.085;
    this.camera.position.set(Math.cos(ang) * 196, 92, Math.sin(ang) * 196);
    this.camera.lookAt(0, 18, 0);
    await prewarmSceneAsync(this.renderer, this.scene, this.camera, 2, this.isSoftwareGl);
    if (this.disposed) return false;
    await this.explosionVfx.prewarm(this.renderer, this.scene, this.camera);
    if (this.disposed) return false;

    if (this.titleIntro) {
      this.titleIntro.resetToFrameZero();
      this.titleIntroSnap = {
        active: true,
        sceneIndex: 0,
        progress: 0,
        blackAlpha: 0.45,
        titleText: 'TERRA PRIME · 02:40',
        subtitleText: uk ? 'Сектор Apex Citadel' : 'Apex Citadel Sector',
      };
    } else if (this.titleShowcase) {
      await prewarmSceneAsync(
        this.renderer,
        this.titleShowcase.scene,
        this.titleShowcase.camera,
        2,
        this.isSoftwareGl,
      );
      if (this.disposed) return false;
      this.titleShowcase.resetEntrance(true);
    }

    onProgress?.({
      progress: 1,
      statusText: uk ? 'ГОТОВО' : 'READY',
    });
    await yieldFrame();
    return Boolean(this.titleIntro?.active);
  }

  /** Stage 3 of the Cold-Boot Startup Sequence: begins rendering at exact frame 0. */
  public launchColdBoot(options?: { deferMusic?: boolean }): void {
    if (this.disposed) return;
    this.lastTime = performance.now();
    this.sceneSuspended = false;
    if (!options?.deferMusic) {
      if (this.titleIntro?.active) {
        soundEngine.startIntroMusic();
      } else {
        soundEngine.startMenuMusic();
      }
    }
    this.emitHud();
  }

  /** Renders a silent warmup frame behind the pitch-black LOADING... screen during the 3.5s GPU settle window. */
  public renderWarmupFrame(): void {
    if (this.disposed || this.contextLost || !this.renderer || !this.scene || !this.camera) return;
    try {
      this.renderer.setRenderTarget(null);
      this.renderer.autoClear = true;
      this.renderer.setClearColor(0x000000, 1);
      this.renderer.render(this.scene, this.camera);
    } catch {
      // Ignore transient warmup render issues while scene finishes settling
    }
  }

  public isSceneSuspended(): boolean {
    return this.sceneSuspended;
  }

  public suspendSceneLoop(): void {
    this.sceneSuspended = true;
    this.keysHeld.clear();
    this.virtualThrottle = 0;
    this.virtualSteer = 0;
    this.virtualDrift = false;
    this.virtualNitro = false;
    soundEngine.updateEngine(false, 0, false, false);
    soundEngine.updateChopperAudio(false, 999);
    soundEngine.updateQuadcopterAudio(false, 999);
    soundEngine.stopCountdownBeeps();
    soundEngine.stopPoliceVoice();
    soundEngine.stopBombCountdowns();
    soundEngine.setNatureAmbienceActive(false);
    soundEngine.setIndustrialAmbienceActive(false);
    soundEngine.updateOverheadShipAudio(0, 0, false);
  }

  /**
   * Step 2 of the strict scene transition pipeline:
   * Completely destroys the outgoing scene's per-scene meshes, entities, track,
   * HDRI/PMREM caches, intro teaser, and hero showcase, and flushes renderer lists
   * so 0% of the previous scene remains in GPU/RAM before loading the next scene.
   */
  public wipeActiveScene(): void {
    this.suspendSceneLoop();
    this.cinematic?.cancel();
    this.disposeTitleIntro();
    if (this.titleShowcase) {
      this.titleShowcase.dispose();
      this.titleShowcase = null;
    }
    this.clearTrackEntities();
    this.clearSkidmarksAndDebris();
    for (const entry of this.hdrCache.values()) {
      entry.bgTex.dispose();
      entry.envRT.dispose();
    }
    this.hdrCache.clear();
    this.hdrLoading.clear();
    this.hdrPromises.clear();
    this.scene.background = new THREE.Color(0x000000);
    this.scene.environment = null;
    this.preparedPlanetId = null;
    this.preparedCarId = null;
    this.track = null as unknown as RaceTrack;
    this.titleIntroSnap = {
      active: false,
      sceneIndex: 4,
      progress: 1,
      blackAlpha: 0,
      titleText: '',
      subtitleText: '',
    };
    this.renderer.renderLists?.dispose();
    if (!this.contextLost) {
      this.renderer.setRenderTarget(null);
      this.renderer.autoClear = true;
      this.renderer.setClearColor(0x000000, 1);
      this.renderer.clear(true, true, true);
    }
  }

  public enterGaragePhase(options?: { deferMusic?: boolean }): void {
    this.phase = 'shop';
    this.suspendSceneLoop();
    if (!options?.deferMusic) {
      soundEngine.startGarageMusic();
    }
    this.emitHud();
  }

  public async prepareTitleSceneAsync(options?: { deferMusic?: boolean }): Promise<void> {
    if (this.disposed) return;
    this.suspendSceneLoop();
    this.phase = 'title';
    if (!options?.deferMusic) {
      soundEngine.startMenuMusic();
    }
    this.cinematic?.cancel();
    this.resetAllOccluders();
    this.disposeTitleIntro();
    this.titleIntroSnap = {
      active: false,
      sceneIndex: 4,
      progress: 1,
      blackAlpha: 0,
      titleText: '',
      subtitleText: '',
    };
    const titleBackdrop = this.getTitleBackdropPlanet();
    if (!this.track || this.planet.id !== titleBackdrop.id) {
      this.loadPlanetScene(titleBackdrop);
    }
    this.ensureTitleShowcase(true);
    this.syncTitleShowcaseCar();
    this.titleShowcase?.setEnvironment(this.scene.environment);
    this.titleShowcase?.resetEntrance(true);

    await whenAllPendingLoadsSettled(20000);
    while (this.hdrPromises.size > 0 && !this.disposed) {
      await Promise.allSettled(Array.from(this.hdrPromises.values()));
    }
    if (this.disposed) return;

    const ang = this.elapsed * 0.085;
    this.camera.position.set(Math.cos(ang) * 196, 92, Math.sin(ang) * 196);
    this.camera.lookAt(0, 18, 0);
    await prewarmSceneAsync(
      this.renderer,
      this.scene,
      this.camera,
      this.isSoftwareGl ? 1 : 2,
      this.isSoftwareGl,
    );
    if (this.disposed) return;

    if (this.titleShowcase) {
      await prewarmSceneAsync(
        this.renderer,
        this.titleShowcase.scene,
        this.titleShowcase.camera,
        1,
        this.isSoftwareGl,
      );
    }
    if (this.disposed) return;

    this.sceneSuspended = false;
    this.emitHud();
  }

  public setTitleMenuHover(target: TitleMenuHoverTarget): void {
    this.titleShowcase?.setHoverTarget(target);
  }

  public getMenuBackdropPlanetId(): PlanetId {
    return this.menuBackdropPlanetId;
  }

  public setMenuBackdropPlanetId(planetId: PlanetId): void {
    this.menuBackdropPlanetId = planetId;
    saveMenuBackdropPlanetId(planetId);
  }

  public setTestModeActive(active: boolean): void {
    this.testModeActive = active;
  }

  private getIntroCutscenePlanet(fallbackId?: PlanetId): PlanetConfig {
    const introPlanetId = resolveIntroCutscenePlanetId(this.menuBackdropPlanetId);
    return (
      PLANETS.find((p) => p.id === introPlanetId) ??
      PLANETS.find((p) => p.id === 'terra_apex_boss') ??
      (fallbackId ? PLANETS.find((p) => p.id === fallbackId) : undefined) ??
      PLANETS[0]
    );
  }

  private getTitleBackdropPlanet(fallbackId?: PlanetId): PlanetConfig {
    if (this.testModeActive) {
      return (
        PLANETS.find((p) => p.id === this.menuBackdropPlanetId) ??
        PLANETS.find((p) => p.id === 'new_mojave') ??
        (fallbackId ? PLANETS.find((p) => p.id === fallbackId) : undefined) ??
        PLANETS[0]
      );
    }
    return (
      PLANETS.find((p) => p.id === this.saveState.selectedPlanet) ??
      PLANETS.find((p) => p.id === 'terra_apex_boss') ??
      (fallbackId ? PLANETS.find((p) => p.id === fallbackId) : undefined) ??
      PLANETS[0]
    );
  }

  private syncTitleShowcaseCar(): void {
    if (!this.titleShowcase) return;
    const paint =
      PAINT_OPTIONS.find((p) => p.id === this.saveState.selectedPaint) ?? PAINT_OPTIONS[0];
    this.titleShowcase.setCar(
      this.saveState.selectedCar,
      paint,
      this.saveState.hullFinish ?? 'metallic',
    );
  }

  private disposeTitleIntro(): void {
    if (!this.titleIntro) return;
    this.titleIntro.skip();
    this.titleIntro.dispose();
    this.titleIntro = null;
  }

  private ensureTitleShowcase(allowWhileSuspended = false): void {
    if (this.disposed) return;
    if (this.phase !== 'title' || (!allowWhileSuspended && this.sceneSuspended)) return;
    if (this.titleShowcase) return;
    if (this.titleIntro?.active) return;
    if (!isDesktopShowcaseViewport() || getActiveGraphicsSettings().menuBackdrop !== 'full') return;
    try {
      const w = this.container.clientWidth || window.innerWidth;
      const h = this.container.clientHeight || window.innerHeight;
      const paint =
        PAINT_OPTIONS.find((p) => p.id === this.saveState.selectedPaint) ?? PAINT_OPTIONS[0];
      this.titleShowcase = new TitleHeroShowcase(
        this.scene.environment,
        this.textures,
        this.isSoftwareGl,
        w / h,
        this.saveState.selectedCar,
        paint,
        this.saveState.hullFinish ?? 'metallic',
      );
    } catch (err) {
      console.error('[Metal Racing] Failed to initialize TitleHeroShowcase:', err);
      this.titleShowcase = null;
    }
  }

  public applyGraphicsSettings(settings: GraphicsSettings): void {
    const prev = getActiveGraphicsSettings();
    setActiveGraphicsSettings(settings);
    if (this.disposed) return;

    const isLow = settings.preset === 'low';
    const targetPixelRatio = isLow
      ? 0.75
      : settings.preset === 'medium'
        ? 1.0
        : getEffectivePixelRatio(this.isSoftwareGl, settings);
    this.renderer.setPixelRatio(targetPixelRatio);
    this.speedBlurComposer?.setPixelRatio(targetPixelRatio);
    this.syncColorGradingVisuals();
    const shadowSize = isLow ? 0 : getEffectiveShadowMapSize(this.isSoftwareGl, settings);
    const shadowsEnabled = shadowSize > 0;
    this.renderer.shadowMap.enabled = shadowsEnabled;
    this.sunLight.castShadow = shadowsEnabled;
    if (shadowsEnabled && this.sunLight.shadow.mapSize.width !== shadowSize) {
      this.sunLight.shadow.mapSize.width = shadowSize;
      this.sunLight.shadow.mapSize.height = shadowSize;
      this.sunLight.shadow.map?.dispose();
      this.sunLight.shadow.map = null;
    }
    this.scene.traverse((obj) => {
      if ((obj as THREE.Light).isLight && obj !== this.sunLight && 'castShadow' in obj) {
        const light = obj as THREE.DirectionalLight | THREE.PointLight | THREE.SpotLight;
        light.castShadow = Boolean(light.userData.isHeadlightSpot) && settings.shadows === 'high' && shadowsEnabled;
      }
      if (!(obj as THREE.Mesh).isMesh) return;
      const mesh = obj as THREE.Mesh;
      if (mesh.userData.sharedGeometry && !mesh.userData.sharedMaterial) {
        mesh.castShadow = shadowsEnabled;
        mesh.receiveShadow = shadowsEnabled;
      }
    });

    if (settings.menuBackdrop === 'lite' && this.titleShowcase) {
      this.titleShowcase.dispose();
      this.titleShowcase = null;
    } else if (settings.menuBackdrop === 'full') {
      this.ensureTitleShowcase();
    }

    if (!settings.introEnabled && this.titleIntro) {
      this.disposeTitleIntro();
      this.titleIntroSnap = {
        active: false,
        sceneIndex: 4,
        progress: 1,
        blackAlpha: 0,
        titleText: '',
        subtitleText: '',
      };
    }

    if (prev.overpassMode !== settings.overpassMode || prev.maxGlbTextureSize !== settings.maxGlbTextureSize) {
      if (!this.sceneSuspended && this.track) {
        this.loadPlanetScene(this.planet);
      }
    }
    this.handleResize();
    this.emitHud();
  }

  private setBaselineExposure(exposure: number): void {
    this.baseToneMappingExposure = exposure;
    this.renderer.toneMappingExposure = resolveEffectiveExposure(exposure);
  }

  private syncColorGradingVisuals(): void {
    if (this.disposed) return;
    const isLow = getActiveGraphicsSettings().preset === 'low';
    const allowBloom = !this.isSoftwareGl && !isLow;
    applyToneMappingAndBloom(
      this.renderer,
      this.baseToneMappingExposure,
      this.bloomPass,
      {
        threshold: 1.08,
        strength: 0.5,
        radius: 0.5,
        enabled: allowBloom,
      },
      allowBloom,
    );
    syncColorGradingPass(
      this.colorGradingPass,
      isColorGradingEnabled(),
      this.elapsed,
      this.renderViewportW,
      this.renderViewportH,
    );
  }

  private handleResize = (): void => {
    if (this.disposed) return;
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.renderViewportW = w;
    this.renderViewportH = h;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    this.speedBlurComposer?.setSize(w, h);
    if (this.bloomPass) {
      this.bloomPass.resolution.set(Math.max(1, Math.floor(w / 2)), Math.max(1, Math.floor(h / 2)));
    }
    if (this.radialBlurPass) {
      this.radialBlurPass.uniforms.uAspect.value = w / Math.max(1, h);
    }
    syncColorGradingPass(
      this.colorGradingPass,
      isColorGradingEnabled(),
      this.elapsed,
      w,
      h,
    );
    this.titleIntro?.resize(w / h);
    if (this.titleShowcase) {
      this.titleShowcase.resize(w / h);
    } else if (this.phase === 'title' && !this.sceneSuspended) {
      this.ensureTitleShowcase();
    }
  };

  private handleBlur = (): void => {
    this.keysHeld.clear();
    this.virtualThrottle = 0;
    this.virtualSteer = 0;
    this.virtualDrift = false;
    this.virtualNitro = false;
  };

  private handleKeyDown = (e: KeyboardEvent): void => {
    if (this.devModeActive) return;
    soundEngine.unlock();
    const code = e.code;

    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(code) && this.phase === 'playing') {
      e.preventDefault();
    }

    if (code === 'Escape' || code === 'KeyP') {
      if (this.phase === 'playing') {
        this.setPhase('paused');
        this.onPhaseRequest('paused');
      } else if (this.phase === 'paused') {
        this.setPhase('playing');
        this.onPhaseRequest('playing');
      }
      return;
    }

    if (code === 'KeyB' || code === 'Tab') {
      if (this.phase === 'playing') {
        e.preventDefault();
        this.setPhase('shop');
        this.onPhaseRequest('shop');
        return;
      }
    }

    if (!e.repeat && code === 'KeyM') {
      this.cycleMusic();
      return;
    }

    if (!e.repeat && this.phase === 'playing') {
      if (code === 'KeyE') {
        if (!this.triggerDetonateRouteChanger()) {
          this.fireQueued = true;
        }
      }
      if (code === 'KeyJ') this.fireQueued = true;
      if (code === 'KeyQ' || code === 'KeyK') this.trapQueued = true;
      if (code === 'KeyC') this.jumpQueued = true;
      if (code === 'KeyV') this.cycleCameraMode();
      if (code === 'KeyF') this.empQueued = true;
      if (code === 'KeyR') {
        if (this.strikePoints >= 100 && !this.activeChopper) {
          this.triggerChopper();
        } else if (!this.triggerDetonateRouteChanger()) {
          this.triggerChopper();
        }
      }
      if (code === 'KeyH') this.triggerChopper();
      if (code === 'Backspace') this.triggerManualPlayerRecovery();
    }

    this.keysHeld.add(code);
  };

  private handleKeyUp = (e: KeyboardEvent): void => {
    this.keysHeld.delete(e.code);
  };

  public setVirtualInput(throttle: number, steer: number, drift: boolean, nitro = false): void {
    this.virtualThrottle = throttle;
    this.virtualSteer = steer;
    this.virtualDrift = drift;
    this.virtualNitro = nitro;
  }

  public triggerFire(): void {
    soundEngine.unlock();
    this.fireQueued = true;
  }

  public triggerMine(): void {
    soundEngine.unlock();
    this.trapQueued = true;
  }

  public triggerJump(): void {
    soundEngine.unlock();
    this.jumpQueued = true;
  }

  public triggerEmp(): void {
    soundEngine.unlock();
    this.empQueued = true;
  }

  public cycleCameraMode(): CameraMode {
    soundEngine.unlock();
    soundEngine.playUiClick();
    const order: CameraMode[] = ['third', 'hood', 'cockpit'];
    const nextIdx = (order.indexOf(this.cameraMode) + 1) % order.length;
    this.cameraMode = order[nextIdx];
    this.fpAirCamBlend = 0;
    this.fpAirCamHold = 0;
    this.fpAirCamInit = false;
    this.fpRoadLookInit = false;
    const player = this.racers[0];
    if (player && !this.cinematic.isActive && this.phase === 'playing') {
      player.rig.setCameraView(this.cameraMode === 'cockpit' ? 'third' : this.cameraMode);
    }
    if (this.cameraMode !== 'hood' && this.rearKillcamActive) {
      this.resetRearKillcam();
    }
    this.emitHud();
    return this.cameraMode;
  }

  public cycleMusic(): number {
    soundEngine.unlock();
    if (this.phase === 'shop') {
      return soundEngine.getCurrentTrackIdx();
    }
    const idx = soundEngine.cycleMusicTrack(this.phase === 'title');
    const uk = this.saveState.language === 'uk';
    if (this.phase === 'playing') {
      this.triggerCallout(
        soundEngine.getTrackName(idx),
        uk ? 'Трек змінено · Натисни M' : 'Music Switched · Press M',
        'cyan',
      );
    }
    this.emitHud();
    return idx;
  }

  public selectMusic(trackIdx: number): number {
    soundEngine.unlock();
    if (this.phase === 'shop') {
      return soundEngine.getCurrentTrackIdx();
    }
    const idx = soundEngine.selectMusicTrack(trackIdx);
    this.emitHud();
    return idx;
  }

  public triggerChopper(): void {
    soundEngine.unlock();
    if (this.phase !== 'playing' || this.countdownTimer > 0) return;
    if (this.strikePoints < 100 || this.activeChopper) return;

    const sorted = this.getSortedRacers();
    const playerPlace = sorted.findIndex((r) => r.isPlayer) + 1;
    // Target the leader ahead if player is trailing, or the closest rival behind if player leads
    const target =
      playerPlace > 1
        ? sorted.find((r) => !r.isPlayer && r.respawnTimer <= 0) ?? sorted.find((r) => !r.isPlayer)
        : sorted.find((r) => !r.isPlayer && r.respawnTimer <= 0) ?? sorted.find((r) => !r.isPlayer);
    if (!target) return;

    this.strikePoints = 0;
    this.chopperReadyNotified = false;
    this.spawnChopper(true, target, false, 'classic', this.racers[0]);
    soundEngine.playChopperLock(true);
    const uk = this.saveState.language === 'uk';
    this.triggerCallout(
      uk ? 'БОЙОВИЙ ВЕРТОЛІТ У ПОВІТРІ!' : 'GUNSHIP STRIKE INBOUND!',
      uk ? `Полювання на ${target.name}!` : `Hunting ${target.name}!`,
      'gold',
    );
    this.emitHud();
  }

  public triggerDetonateRouteChanger(): boolean {
    soundEngine.unlock();
    if (this.phase !== 'playing' || this.countdownTimer > 0 || !this.routeChangers) return false;
    const player = this.racers[0];
    if (!player || player.respawnTimer > 0 || player.finished) return false;
    const ch = this.activeChopper;
    const hit = this.routeChangers.detonateNearest(
      player.x,
      player.z,
      'player',
      this.getRouteChangerCallbacks(),
      this.racers,
      ch ? { x: ch.x, y: ch.y, z: ch.z, friendly: ch.friendly, isPolice: ch.isPolice } : null,
    );
    if (hit) {
      this.emitHud();
      return true;
    }
    return false;
  }

  private getRouteChangerCallbacks(): RouteChangerCallbacks {
    return {
      onRouteChangerDetonated: (rc, attackerId, info) => {
        soundEngine.playDemolitionBlast();
        this.spawnExplosion(rc.blastX, rc.blastY, rc.blastZ, 64, 1.9, 'car');
        this.trafficEvents?.applyAreaBlastToCops(rc.blastX, rc.blastY, rc.blastZ, 38, 120, 26, attackerId, true);
        this.shakeIntensity = Math.max(this.shakeIntensity, 0.92);
        const tHud = getLocale(this.saveState.language).hud;
        const uk = this.saveState.language === 'uk';
        if (attackerId === 'player') {
          this.cash += 110;
          this.raceEarnings += 110;
          this.addStrikePoints(18);
        }

        // Handle helicopter takedown result:
        // On major boss collapses, keep the chopper visibly in frame and detonate it mid-cutscene!
        let framedChopperPos: THREE.Vector3 | undefined;
        if (info?.chopperResult === 'destroyed' && this.activeChopper && rc.isMajorCollapse) {
          const ch = this.activeChopper;
          const hoverX = rc.blastX + (ch.x - rc.blastX) * 0.25;
          const hoverZ = rc.blastZ + (ch.z - rc.blastZ) * 0.25;
          const hoverY = rc.blastY + 24;
          const dx = hoverX - rc.blastX;
          const dz = hoverZ - rc.blastZ;
          const dLen = Math.hypot(dx, dz) || 1;
          const finalHoverX = dLen < 12 ? rc.blastX + (dx / dLen) * 16 : hoverX;
          const finalHoverZ = dLen < 12 ? rc.blastZ + (dz / dLen) * 16 : hoverZ;
          this.doomedChopper = {
            rcId: rc.id,
            detonated: false,
            attackerId,
            hoverX: finalHoverX,
            hoverY,
            hoverZ: finalHoverZ,
            blastX: rc.blastX,
            blastZ: rc.blastZ,
          };
          framedChopperPos = new THREE.Vector3(finalHoverX, hoverY, finalHoverZ);
          this.triggerCallout(
            uk ? 'ВЕРТОЛІТ У ЗОНІ ОБВАЛУ!' : 'CHOPPER CAUGHT IN COLLAPSE!',
            uk ? 'Конструкція затягує вертоліт у вибух!' : 'Falling structure dragging chopper down!',
            'gold',
          );
        } else if (info?.chopperResult === 'destroyed' && this.activeChopper) {
          const canPlayTakedown =
            attackerId === 'player' &&
            this.phase === 'playing' &&
            this.finishCamTimer <= 0 &&
            !this.cinematic.isActive;
          if (canPlayTakedown) {
            const ch = this.activeChopper;
            const hoverX = rc.blastX + (ch.x - rc.blastX) * 0.35;
            const hoverZ = rc.blastZ + (ch.z - rc.blastZ) * 0.35;
            const hoverY = Math.max(rc.blastY + 14, ch.y);
            const dx = hoverX - rc.blastX;
            const dz = hoverZ - rc.blastZ;
            const dLen = Math.hypot(dx, dz) || 1;
            const finalHoverX = dLen < 12 ? rc.blastX + (dx / dLen) * 14 : hoverX;
            const finalHoverZ = dLen < 12 ? rc.blastZ + (dz / dLen) * 14 : hoverZ;
            this.doomedChopper = {
              rcId: rc.id,
              detonated: false,
              attackerId,
              hoverX: finalHoverX,
              hoverY,
              hoverZ: finalHoverZ,
              blastX: rc.blastX,
              blastZ: rc.blastZ,
              takedownTimer: 1.25,
            };
            framedChopperPos = new THREE.Vector3(finalHoverX, hoverY, finalHoverZ);
            this.triggerCallout(
              uk ? 'ЕСТАКАДА ПІДБИЛА ВЕРТОЛІТ!' : 'OVERPASS HIT THE CHOPPER!',
              uk ? 'Ударна хвиля розриває ціль у повітрі (60%)' : 'Shockwave tearing target apart mid-air (60% roll)',
              'gold',
            );
          } else {
            const cx = this.activeChopper.x;
            const cy = this.activeChopper.y;
            const cz = this.activeChopper.z;
            this.spawnExplosion(cx, cy, cz, 78, 2.7, 'car');
            this.spawnSparks(cx, cy, cz, 0, 0, 48, 2.0);
            soundEngine.playDemolitionBlast();
            this.clearActiveChopper();
            this.triggerSlowMo(0.42, 0.32);
            if (attackerId === 'player') {
              this.cash += 650;
              this.raceEarnings += 650;
              this.addStrikePoints(45);
            }
            this.triggerCallout(
              uk ? 'ВЕРТОЛІТ ЗБИТО ВИБУХОМ! +$650' : 'HOSTILE CHOPPER BLASTED! +$650',
              uk ? 'Пряме влучання обвалом естакади (60%)' : 'Direct overpass blast strike (60% roll)',
              'gold',
            );
          }
        } else if (info?.chopperResult === 'missed' && this.activeChopper) {
          this.spawnExplosion(this.activeChopper.x, this.activeChopper.y - 3, this.activeChopper.z, 28, 1.3);
          this.triggerCallout(
            uk ? 'ВИБУХ МИМО! ВЕРТОЛІТ УХИЛИВСЯ' : 'CHOPPER EVADED BLAST!',
            uk ? 'Уламки пройшли поруч — шанс був 60%' : 'Debris narrowly missed (60% roll)',
            'cyan',
          );
        } else if (rc.isBuildingCollapse) {
          this.triggerCallout(
            uk ? '13-ПОВЕРХІВКУ ЗНЕСЕНО!' : '13-STORY SKYSCRAPER TOPPLED!',
            uk ? 'Основну трасу перекрито — їдь по впалому будинку!' : 'Main road sealed — drive across the fallen skyscraper!',
            'gold',
          );
        } else if (rc.isLunarCollapse) {
          this.triggerCallout(
            uk ? 'ОРБІТАЛЬНУ ВЕЖУ ЗНЕСЕНО!' : 'ORBITAL RELAY TOPPLED!',
            uk ? 'Трасу перекрито — їдь по сонячному мосту!' : 'Main road sealed — cross the fallen solar relay!',
            'gold',
          );
        } else if (rc.isMarsCollapse) {
          this.triggerCallout(
            uk ? 'ВУЛКАНІЧНУ СКЕЛЮ ОБВАЛЕНО!' : 'VOLCANIC CLIFF COLLAPSED!',
            uk ? 'Трасу засипано — об’їжджай по базальтовому мосту!' : 'Main road buried — drive across the magma cliff bridge!',
            'gold',
          );
        } else if (rc.isStationCollapse) {
          this.triggerCallout(
            uk ? 'ОРБІТАЛЬНА СТАНЦІЯ ВПАЛА!' : 'ORBITAL STATION COLLAPSED!',
            uk ? 'Основну трасу перекрито — їдь через відсік станції!' : 'Main road sealed — detour through station deck!',
            'gold',
          );
        } else {
          this.triggerCallout(tHud.routeChangedTitle, tHud.routeChangedSub, 'gold');
        }

        if (
          attackerId === 'player' &&
          this.phase === 'playing' &&
          this.finishCamTimer <= 0 &&
          !this.cinematic.isActive
        ) {
          const isMajor = Boolean(rc.isMajorCollapse);
          const collapseCaption = framedChopperPos
            ? uk
              ? 'ОБВАЛ ЗНИЩУЄ ВЕРТОЛІТ І ВІДКРИВАЄ НОВИЙ ШЛЯХ!'
              : 'COLLAPSE TAKES DOWN THE CHOPPER & OPENS A SHORTCUT!'
            : rc.isBuildingCollapse
            ? uk
              ? 'ХМАРОЧОС ПАДАЄ НА ТРАСУ — ВІДКРИТО НОВИЙ ШЛЯХ!'
              : 'SKYSCRAPER COLLAPSING — NEW SHORTCUT FORMED!'
            : rc.isLunarCollapse
            ? uk
              ? 'СОНЯЧНА ВЕЖА ПАДАЄ — НОВИЙ МІСТ НА ТРАСІ!'
              : 'SOLAR RELAY TOPPLING — NEW BRIDGE FORMED!'
            : rc.isMarsCollapse
            ? uk
              ? 'БАЗАЛЬТОВА СКЕЛЯ ОБВАЛЮЄТЬСЯ — НОВИЙ ПРОЇЗД!'
              : 'BASALT CLIFF COLLAPSING — NEW DETOUR FORMED!'
            : rc.isStationCollapse
            ? uk
              ? 'СТАНЦІЯ ПЕРЕКРИЛА ТРАСУ — ОБ’ЇЗД ЧЕРЕЗ ВІДСІК!'
              : 'STATION BLOCKED ROAD — DETOUR THROUGH HULL!'
            : tHud.routeChangerCaption;

          const structureHeight = rc.isBuildingCollapse
            ? 82
            : rc.isLunarCollapse
            ? 76
            : rc.isMarsCollapse
            ? 78
            : 42;

          const finishDoomedChopperSafetyNet = () => {
            // Safety net: ensure doomed chopper always detonates even if camera skipped mid-fall
            if (this.doomedChopper && !this.doomedChopper.detonated && this.activeChopper) {
              const cx = this.activeChopper.x;
              const cy = this.activeChopper.y;
              const cz = this.activeChopper.z;
              const aid = this.doomedChopper.attackerId;
              this.doomedChopper.detonated = true;
              this.spawnExplosion(cx, cy, cz, 78, 2.7, 'car');
              this.spawnSparks(cx, cy, cz, 0, 0, 48, 2.0);
              soundEngine.playDemolitionBlast();
              this.clearActiveChopper();
              if (aid === 'player') {
                this.cash += 650;
                this.raceEarnings += 650;
                this.addStrikePoints(45);
              }
            }
          };

          if (!isMajor && framedChopperPos) {
            soundEngine.playBassDowner('boss_fall', 1.0);
            this.cinematic.playChopperTakedown(
              new THREE.Vector3(rc.blastX, rc.blastY, rc.blastZ),
              framedChopperPos,
              new THREE.Vector3(rc.approachTx, 0, rc.approachTz),
              uk
                ? 'УДАРНА ХВИЛЯ ЕСТАКАДИ ЗНИЩУЄ ВЕРТОЛІТ!'
                : 'OVERPASS BLAST TAKES DOWN THE CHOPPER!',
              finishDoomedChopperSafetyNet,
            );
          } else {
            this.cinematic.playRouteChangerBlast(
              new THREE.Vector3(rc.blastX, rc.blastY, rc.blastZ),
              new THREE.Vector3(rc.approachTx, 0, rc.approachTz),
              collapseCaption,
              finishDoomedChopperSafetyNet,
              isMajor
                ? {
                    isMajorCollapse: true,
                    side: rc.side,
                    structureHeight,
                    chopperPos: framedChopperPos,
                  }
                : undefined,
            );
          }
        }
      },
      onCollapseStage: (rc, stage, x, y, z) => {
        if (stage === 'blast') {
          soundEngine.playDemolitionBlast();
          this.spawnExplosion(x, y, z, 52, 2.2, 'car');
          this.shakeIntensity = Math.max(this.shakeIntensity, 0.85);
        } else {
          soundEngine.playDemolitionBlast();
          this.spawnExplosion(x, y, z, 72, 2.75, 'car');
          this.spawnSparks(x, y, z, 0, 0, 42, 1.8);
          this.shakeIntensity = Math.max(this.shakeIntensity, 1.0);
        }
        if (this.isIceBiome()) {
          const camEls = this.camera.matrixWorld.elements;
          const dx = x - this.camera.position.x;
          const dz = z - this.camera.position.z;
          const dist = Math.hypot(dx, dz);
          const pan = dist > 0.5 ? (dx * camEls[0] + dz * camEls[2]) / dist : 0;
          soundEngine.playIceCrack(pan, dist, 0.94, stage === 'blast' ? 0.92 : 0.8);
        }

        // Detonate doomed helicopter right inside the collapse cutscene on the second blast (or impact)!
        if (
          this.doomedChopper &&
          this.doomedChopper.rcId === rc.id &&
          !this.doomedChopper.detonated &&
          this.activeChopper &&
          (stage === 'impact' || (stage === 'blast' && (rc.collapseStageMask ?? 0) >= 2))
        ) {
          const cx = this.activeChopper.x;
          const cy = this.activeChopper.y;
          const cz = this.activeChopper.z;
          const aid = this.doomedChopper.attackerId;
          const uk = this.saveState.language === 'uk';
          this.doomedChopper.detonated = true;
          soundEngine.playDemolitionBlast();
          this.spawnExplosion(cx, cy, cz, 78, 2.8, 'car');
          this.spawnSparks(cx, cy, cz, 0, 0, 48, 2.0);
          this.shakeIntensity = Math.max(this.shakeIntensity, 1.0);
          this.clearActiveChopper();
          if (aid === 'player') {
            this.cash += 650;
            this.raceEarnings += 650;
            this.addStrikePoints(45);
          }
          this.triggerCallout(
            uk ? 'ВЕРТОЛІТ ЗБИТО ОБВАЛОМ! +$650' : 'CHOPPER CRUSHED BY COLLAPSE! +$650',
            uk ? 'Пряме влучання обвалом у кат-сцені!' : 'Direct mid-air collapse takedown!',
            'gold',
          );
        }
      },
      onTacticalPropTriggered: (prop, bx, by, bz, attackerId, hitRivalCount) => {
        soundEngine.playDemolitionBlast();
        this.spawnExplosion(bx, by, bz, 52, 1.65, 'barrel');
        this.shakeIntensity = Math.max(this.shakeIntensity, 0.8);
        this.triggerSlowMo(0.32, 0.42);
        if (attackerId === 'player') {
          const bonus = 95 + hitRivalCount * 40;
          this.cash += bonus;
          this.raceEarnings += bonus;
          this.addStrikePoints(18);
          const tHud = getLocale(this.saveState.language).hud;
          const title = prop.kind === 'fuel_station' ? tHud.tacticalTakedownFuel : tHud.tacticalTakedownCrane;
          const uk = this.saveState.language === 'uk';
          this.triggerCallout(
            title,
            hitRivalCount > 0
              ? uk
                ? `Уражено суперників: ${hitRivalCount}! +$${bonus}`
                : `${hitRivalCount} rival${hitRivalCount > 1 ? 's' : ''} blasted! +$${bonus}`
              : uk
              ? `Шлях частково перекрито уламками! +$${bonus}`
              : `Road partially blocked by wreckage! +$${bonus}`,
            'gold',
          );
        }
      },
      onDamageRacer: (racerId, damage, attackerId, impulseX, impulseZ, heavyLaunch) => {
        const target = this.racers.find((rc) => rc.id === racerId);
        if (target) {
          this.applyDamage(target, damage, attackerId, impulseX, impulseZ, heavyLaunch);
        }
      },
      onDebrisSmashed: (_prop, racerId, x, y, z) => {
        this.spawnExplosion(x, y, z, 36, 1.35, 'barrel');
        this.shakeIntensity = Math.max(this.shakeIntensity, 0.55);
        if (racerId === 'player') {
          this.cash += 75;
          this.raceEarnings += 75;
          this.addStrikePoints(12);
          const tHud = getLocale(this.saveState.language).hud;
          this.triggerCallout(tHud.debrisSmashed, undefined, 'emerald');
        }
      },
      onImpactSparks: (x, y, z, vx, vz, count) => {
        this.spawnSparks(x, y, z, vx, vz, count ?? 10, 1.0);
      },
    };
  }

  private clearActiveChopper(): void {
    this.doomedChopper = null;
    this.targetingLasers?.hide('chopper');
    if (this.activeChopper) {
      if (this.activeChopper.isPolice) {
        soundEngine.stopPoliceVoice('heli');
        this.policeAirLight.intensity = 0;
        this.policeAirLight.position.set(0, -500, 0);
      }
      this.scene.remove(this.activeChopper.rig.root);
      disposeObject3D(this.activeChopper.rig.root);
      this.activeChopper = null;
    }
    soundEngine.updateChopperAudio(false, 999);
    soundEngine.updateQuadcopterAudio(false, 999);
  }

  private clearStage2Threats(): void {
    this.siegeMissiles.forEach((m) => {
      this.scene.remove(m.mesh);
      disposeObject3D(m.mesh);
      this.scene.remove(m.targetZone.group);
      disposeObject3D(m.targetZone.group);
    });
    this.siegeMissiles = [];

    this.clusterDrops.forEach((c) => {
      this.scene.remove(c.zone.group);
      disposeObject3D(c.zone.group);
      this.scene.remove(c.bombMesh);
      disposeObject3D(c.bombMesh);
    });
    this.clusterDrops = [];

    if (this.activeArtillery) {
      this.activeArtillery.foundationPad?.dispose();
      this.scene.remove(this.activeArtillery.rig.root);
      disposeObject3D(this.activeArtillery.rig.root);
      this.activeArtillery = null;
    }

    if (this.activeDrone) {
      this.targetingLasers?.hide('drone');
      this.scene.remove(this.activeDrone.rig.root);
      disposeObject3D(this.activeDrone.rig.root);
      this.activeDrone = null;
      soundEngine.updateQuadcopterAudio(false, 999);
    }

    this.roadblocks.forEach((rb) => {
      rb.cruisers.forEach((c) => {
        this.scene.remove(c.rig.root);
        disposeObject3D(c.rig.root);
      });
      rb.barriers.forEach((b) => {
        this.scene.remove(b.mesh);
        disposeObject3D(b.mesh);
      });
      rb.mines.forEach((m) => {
        this.scene.remove(m.mesh);
        disposeObject3D(m.mesh);
      });
      this.scene.remove(rb.spikeMesh);
      disposeObject3D(rb.spikeMesh);
    });
    this.roadblocks = [];
    this.threatDirector?.reset();
    this.trafficEvents?.reset();
  }

  private clearTrackEntities(): void {
    this.targetingLasers?.hideAll();
    this.clearActiveChopper();
    this.clearStage2Threats();
    this.racers.forEach((r) => {
      this.scene.remove(r.rig.root);
      disposeSceneResources(r.rig.root);
    });
    this.racers = [];
    this.projectiles.forEach((p) => {
      this.scene.remove(p.mesh);
      disposeSceneResources(p.mesh);
    });
    this.projectiles = [];
    this.traps.forEach((t) => {
      this.scene.remove(t.mesh);
      disposeSceneResources(t.mesh);
    });
    this.traps = [];
    this.clusterBombs?.clear();
    soundEngine.stopBombCountdowns();
    this.empWaves.forEach((w) => {
      this.scene.remove(w.mesh);
      w.mesh.geometry.dispose();
      w.mat.dispose();
    });
    this.empWaves = [];
    this.laserBeams.forEach((b) => {
      this.scene.remove(b.group);
      b.coreMat.dispose();
      b.outerMat.dispose();
    });
    this.laserBeams = [];
    if (this.routeChangers) {
      this.scene.remove(this.routeChangers.group);
      this.routeChangers.dispose();
      this.routeChangers = null;
    }
    if (this.trafficEvents) {
      this.trafficEvents.dispose();
      this.trafficEvents = null;
    }
    if (this.collapsingTrack) {
      this.scene.remove(this.collapsingTrack.group);
      this.collapsingTrack.dispose();
      this.collapsingTrack = null;
    }
    if (this.highwayOverpass) {
      this.scene.remove(this.highwayOverpass.group);
      this.highwayOverpass.dispose();
      this.highwayOverpass = null;
    }
    this.lastOverpassBoostZone = null;
    this.overpassBoostCooldown = 0;
    if (this.track) {
      this.scene.remove(this.track.group);
      this.track.dispose();
      this.track = null as unknown as RaceTrack;
    }
  }

  private applyDimmedHdrEnvironment(
    planetId: string,
    url: string,
    bgIntensity: number,
    envIntensity: number,
    bgBlurriness = 0,
  ): void {
    const applyLoaded = (bgTex: THREE.Texture, envRT: THREE.WebGLRenderTarget) => {
      if (this.disposed || this.planet.id !== planetId) return;
      this.scene.background = bgTex;
      this.scene.backgroundBlurriness = bgBlurriness;
      // Keep bright panoramas dimmed so original mood & contrast stay intact
      this.scene.backgroundIntensity = bgIntensity;
      this.scene.environment = envRT.texture;
      this.scene.environmentIntensity = envIntensity;
    };

    const cached = this.hdrCache.get(url);
    if (cached) {
      applyLoaded(cached.bgTex, cached.envRT);
      return;
    }
    if (this.hdrLoading.has(url)) return;
    this.hdrLoading.add(url);

    let resolveHdr!: () => void;
    const hdrPromise = new Promise<void>((resolve) => {
      resolveHdr = resolve;
    });
    this.hdrPromises.set(url, hdrPromise);

    const finishHdr = () => {
      this.hdrLoading.delete(url);
      this.hdrPromises.delete(url);
      resolveHdr();
    };

    const onLoaded = (tex: THREE.Texture, isLdrColor: boolean) => {
      if (this.disposed) {
        tex.dispose();
        finishHdr();
        return;
      }
      window.setTimeout(() => {
        if (this.disposed) {
          tex.dispose();
          finishHdr();
          return;
        }
        try {
          if (isLdrColor) {
            tex.colorSpace = THREE.SRGBColorSpace;
          }
          tex.mapping = THREE.EquirectangularReflectionMapping;
          const pmrem = new THREE.PMREMGenerator(this.renderer);
          pmrem.compileEquirectangularShader();
          const envRT = pmrem.fromEquirectangular(tex);
          pmrem.dispose();
          this.hdrCache.set(url, { bgTex: tex, envRT });
          applyLoaded(tex, envRT);
        } catch (err) {
          console.warn(`[Metal Racing] Failed to build PMREM for ${url}:`, err);
        } finally {
          finishHdr();
        }
      }, 0);
    };
    const onError = (err: unknown) => {
      console.warn(`[Metal Racing] Failed to load ${url}:`, err);
      finishHdr();
    };

    if (/\.(jpe?g|png|webp)$/i.test(url)) {
      getSharedTextureLoader().load(url, (tex) => onLoaded(tex, true), undefined, onError);
    } else {
      getSharedRgbeLoader().load(url, (hdrTex) => onLoaded(hdrTex, false), undefined, onError);
    }
  }

  private loadPlanetScene(planet: PlanetConfig): void {
    this.clearTrackEntities();
    this.planet = planet;
    // Bind biome- & weather-aware procedural organic fractal lens optics map (cached once per profile)
    const lensProfile = resolveLensProfile(planet);
    this.activeLensProfile = lensProfile;
    this.lensSplatterIntensity = 0;
    this.lensBoostFlare = 0;
    this.lensSparkGlint = 0;
    this._lensSplatterTintVec.set(
      lensProfile.splatterTint[0],
      lensProfile.splatterTint[1],
      lensProfile.splatterTint[2],
    );
    this._lensBoostColorVec.set(
      lensProfile.tint[0],
      lensProfile.tint[1],
      lensProfile.tint[2],
    );
    this._lensTargetColorVec.copy(this._lensBoostColorVec);
    if (this.radialBlurPass) {
      this.radialBlurPass.uniforms.uLensDirtTex.value = getLensDirtTexture(lensProfile.id);
      this.radialBlurPass.uniforms.uLensWeights.value.set(
        lensProfile.filmWeight,
        lensProfile.splatterWeight,
        lensProfile.streakWeight,
      );
      this.radialBlurPass.uniforms.uLensTint.value.set(
        lensProfile.tint[0],
        lensProfile.tint[1],
        lensProfile.tint[2],
      );
      this.radialBlurPass.uniforms.uLensSplatter.value = 0;
      this.radialBlurPass.uniforms.uLensSpark.value = 0;
      this.radialBlurPass.uniforms.uLensSplatterTint.value.copy(this._lensSplatterTintVec);
    }
    this.scene.background = new THREE.Color(planet.skyHex);
    this.scene.backgroundIntensity = 1.0;
    this.scene.backgroundBlurriness = 0;
    if (planet.id === 'phobos_plains') {
      // Warm amber-ochre dust haze matched directly to ares_dune.jpg so magma cliffs melt naturally into the sky
      this.scene.fog = new THREE.FogExp2(0x5c331c, 0.0031);
    } else if (planet.id === 'phobos_plains_rev') {
      this.scene.fog = new THREE.FogExp2(0x2f1816, 0.0028);
    } else if (planet.id === 'new_mojave') {
      // Open warm crimson-umber volcanic mist matched to ares_crystal_canyon.jpg so HDRI mesas & ringed sky breathe
      this.scene.fog = new THREE.FogExp2(0x3a1c14, 0.0018);
    } else if (planet.id === 'aegir_ice_canyon') {
      // Deep arctic sapphire mist matched to Glacius-VII Aegir Ice Canyon HDRI
      this.scene.fog = new THREE.FogExp2(0x0c2236, 0.0020);
    } else {
      this.scene.fog = new THREE.FogExp2(planet.skyHex, planet.fogDensity);
    }
    if (this.defaultEnvironmentTex) {
      this.scene.environment = this.defaultEnvironmentTex;
    }

    // Dynamic lighting mood per time-of-day & weather
    const tod = planet.timeOfDay ?? 'day';
    const wx = planet.weather ?? 'clear';
    if (planet.biomeTheme === 'kronos') {
      if (tod === 'night') {
        this.hemiLight.color.setHex(0xc4b5fd);
        this.hemiLight.groundColor.setHex(0x120926);
        this.hemiLight.intensity = wx === 'fog' ? 0.36 : 0.31;
        this.sunLight.color.setHex(planet.envBiome === 'kronos_rings' ? 0xbae6fd : 0xfde68a);
        this.sunLight.intensity = 1.15;
        this.rimLight.color.setHex(planet.accentHex);
        this.rimLight.intensity = 1.2;
        this.scene.environmentIntensity = 0.36;
        this.setBaselineExposure(0.96);
      } else if (tod === 'dusk') {
        this.hemiLight.color.setHex(0xd8b4fe);
        this.hemiLight.groundColor.setHex(0x1c0d2c);
        this.hemiLight.intensity = 0.39;
        this.sunLight.color.setHex(0xfcd34d);
        this.sunLight.intensity = 1.75;
        this.rimLight.color.setHex(0x38bdf8);
        this.rimLight.intensity = 1.0;
        this.scene.environmentIntensity = 0.54;
        this.setBaselineExposure(0.97);
      } else {
        this.hemiLight.color.setHex(0xe0e7ff);
        this.hemiLight.groundColor.setHex(0x1e1133);
        this.hemiLight.intensity = 0.44;
        this.sunLight.color.setHex(planet.envBiome === 'kronos_rings' ? 0xe0f2fe : 0xfef08a);
        this.sunLight.intensity = 2.05;
        this.rimLight.color.setHex(0xc084fc);
        this.rimLight.intensity = 0.9;
        this.scene.environmentIntensity = 0.68;
        this.setBaselineExposure(0.98);
      }
    } else if (tod === 'night') {
      this.hemiLight.color.setHex(planet.envBiome === 'snow' ? 0x6b9ad4 : 0x4b5c78);
      this.hemiLight.groundColor.setHex(0x060910);
      this.hemiLight.intensity = wx === 'fog' ? 0.25 : 0.21;
      this.sunLight.color.setHex(planet.envBiome === 'snow' ? 0xb4d0f8 : 0xc7d2fe);
      this.sunLight.intensity = 0.88;
      this.rimLight.color.setHex(planet.accentHex);
      this.rimLight.intensity = 1.05;
      this.scene.environmentIntensity = 0.28;
      this.setBaselineExposure(0.94);
    } else if (tod === 'dusk') {
      this.hemiLight.color.setHex(wx === 'sandstorm' ? 0xf59e0b : 0x89a0c8);
      this.hemiLight.groundColor.setHex(0x0c1018);
      this.hemiLight.intensity = 0.28;
      this.sunLight.color.setHex(wx === 'sandstorm' ? 0xfb923c : 0xffdfbe);
      this.sunLight.intensity = 1.88;
      this.rimLight.color.setHex(0x60a5fa);
      this.rimLight.intensity = 0.96;
      this.scene.environmentIntensity = 0.52;
      this.setBaselineExposure(0.95);
    } else {
      const isSnowDay = planet.envBiome === 'snow';
      this.hemiLight.color.setHex(isSnowDay ? 0xcce4fa : 0xcbd5e1);
      this.hemiLight.groundColor.setHex(planet.envBiome === 'desert' ? 0x3b2612 : 0x161c28);
      this.hemiLight.intensity = isSnowDay ? (wx === 'blizzard' ? 0.32 : 0.34) : 0.38;
      this.sunLight.color.setHex(planet.envBiome === 'desert' ? 0xfff0c2 : 0xfff0d8);
      this.sunLight.intensity = wx === 'blizzard' ? 1.82 : 2.18;
      this.rimLight.color.setHex(isSnowDay ? 0x7dd3fc : 0x60a5fa);
      this.rimLight.intensity = isSnowDay ? 0.72 : 0.64;
      this.scene.environmentIntensity = isSnowDay ? 0.64 : 0.72;
      this.setBaselineExposure(isSnowDay ? 0.92 : 0.96);
    }
    if (planet.id === 'pine_hollow' || planet.id === 'mist_timberline') {
      const isFoggyForest = planet.id === 'mist_timberline';
      this.applyDimmedHdrEnvironment(
        planet.id,
        '/3d/sky_grass_day.hdr',
        isFoggyForest ? 0.06 : 0.08,
        isFoggyForest ? 0.13 : 0.15,
        isFoggyForest ? 0.06 : 0,
      );
    } else if (planet.id === 'aegir_ice_canyon') {
      this.hemiLight.color.setHex(0xbae6fd);
      this.hemiLight.groundColor.setHex(0x0a1c2e);
      this.hemiLight.intensity = 0.56;
      this.sunLight.color.setHex(0xdbeafe);
      this.sunLight.intensity = 1.68;
      this.rimLight.color.setHex(0x22d3ee);
      this.rimLight.intensity = 1.25;
      this.scene.environmentIntensity = 0.42;
      this.setBaselineExposure(0.96);
      this.applyDimmedHdrEnvironment(
        planet.id,
        '/3d/Glacius-VII Glacial Rift Gorge (Aegir Ice Canyon) HDRI_1.jpg',
        0.58,
        0.38,
      );
    } else if (planet.biomeTheme === 'terra' && planet.envBiome === 'snow') {
      const isNightSnow = tod === 'night';
      this.applyDimmedHdrEnvironment(
        planet.id,
        '/3d/horn-koppe_snow_2k.hdr',
        isNightSnow ? 0.06 : 0.08,
        isNightSnow ? 0.12 : 0.15,
      );
    } else if (planet.biomeTheme === 'terra' && (planet.envBiome === 'desert' || planet.envBiome === 'cliffs')) {
      this.applyDimmedHdrEnvironment(planet.id, '/3d/canyon_dusk.hdr', 0.25, 0.35);
    } else if (planet.biomeTheme === 'terra' && planet.envBiome === 'city') {
      const isFoggyCity = wx === 'fog';
      this.applyDimmedHdrEnvironment(
        planet.id,
        '/3d/massive_dark_industrial_cyber-metropoli.hdr',
        isFoggyCity ? 0.36 : 0.55,
        isFoggyCity ? 0.26 : 0.32,
        isFoggyCity ? 0.08 : 0,
      );
    } else if (planet.biomeTheme === 'kronos') {
      const id = planet.id;
      const kronosEnv = planet.envBiome;
      let kronosUrl: string;
      if (id === 'kronos_storm_archon' || id === 'kronos_omega_sovereign') {
        // Exclusive personal panorama for Kronos-V bosses only
        kronosUrl = '/3d/kronos_apex_boss.jpg';
      } else if (kronosEnv === 'kronos_rings' || kronosEnv === 'kronos_hyperrail') {
        // 8 tracks
        kronosUrl = '/3d/kronos_hdri_1.jpg';
      } else if (kronosEnv === 'kronos_prism' || kronosEnv === 'kronos_storm') {
        // 8 tracks
        kronosUrl = '/3d/kronos_hdri_2.jpg';
      } else if (kronosEnv === 'kronos_citadel' || id === 'kronos_eclipse_gate' || id === 'kronos_nexus_abyss') {
        // 7 tracks
        kronosUrl = '/3d/kronos_metro_fog.jpg';
      } else {
        // kronos_dock (4) + kronos_turbine (3) + kronos_void_arch (1) = 8 tracks
        kronosUrl = '/3d/kronos_hdri_3.jpg';
      }
      const bgInt = tod === 'night' ? 0.34 : tod === 'dusk' ? 0.44 : 0.50;
      const envInt = tod === 'night' ? 0.24 : tod === 'dusk' ? 0.30 : 0.34;
      this.applyDimmedHdrEnvironment(planet.id, kronosUrl, bgInt, envInt);
    } else if (planet.biomeTheme === 'mars') {
      const id = planet.id;
      let aresUrl: string;
      let bgInt: number;
      let envInt: number;
      const bgBlur = wx === 'fog' ? 0.06 : 0;
      if (id === 'ares_olympus_boss') {
        // Exclusive personal panorama for Ares IV boss (Olympus Citadel · BOSS)
        aresUrl = '/3d/ares_olympus_boss.jpg';
        bgInt = 0.50;
        envInt = 0.32;
      } else if (tod === 'night') {
        // All 6 nocturnal Mars tracks
        aresUrl = '/3d/ares_night_storm.jpg';
        bgInt = wx === 'fog' ? 0.40 : 0.48;
        envInt = wx === 'fog' ? 0.24 : 0.30;
      } else if (id === 'phobos_plains' || id === 'iron_foundry' || id === 'marineris_rift_rev') {
        // 3 dusty sandstorm Mars tracks
        aresUrl = '/3d/ares_dune.jpg';
        bgInt = 0.28;
        envInt = 0.22;
      } else if (id === 'olympus_domes' || id === 'emerald_corridor' || id === 'elevator_ring') {
        // 3 geodesic biodome & orbital elevator ring tracks
        aresUrl = '/3d/ares_biodomes_dawn.jpg';
        bgInt = tod === 'day' ? 0.32 : 0.28;
        envInt = tod === 'day' ? 0.24 : 0.22;
      } else {
        // Remaining 3 canyon/caldera/polar tracks (marineris_rift, new_mojave, tharsis_frost)
        aresUrl = '/3d/ares_crystal_canyon.jpg';
        bgInt = 0.24;
        envInt = 0.22;
      }
      this.applyDimmedHdrEnvironment(planet.id, aresUrl, bgInt, envInt, bgBlur);
    } else if (planet.biomeTheme === 'luna') {
      const id = planet.id;
      let lunaUrl: string;
      let bgInt: number;
      let envInt: number;
      const bgBlur = wx === 'fog' ? 0.05 : 0;

      if (id === 'luna_citadel_boss') {
        // Exclusive jaw-dropping Solar Eclipse panorama for Luna-IX Boss Duel only
        lunaUrl = '/3d/Luna-IX Solar Eclipse Nightside (Umbra Darkside Outpost).jpg';
        bgInt = 0.72;
        envInt = 0.34;
        this.sunLight.color.setHex(0xfde68a);
        this.sunLight.intensity = 1.65;
        this.rimLight.color.setHex(0xf59e0b);
        this.rimLight.intensity = 1.35;
        this.hemiLight.color.setHex(0xcbd5e1);
        this.hemiLight.groundColor.setHex(0x0b0d14);
        this.hemiLight.intensity = 0.44;
      } else if (
        id === 'shackleton_ice' ||
        id === 'cryo_rift' ||
        id === 'mare_tranquil' ||
        id === 'mare_tranquil_rev'
      ) {
        // 4 tracks — Cryo-Fissure Polar Abyss
        lunaUrl = '/3d/Luna-IX Cryo-Fissure Polar Abyss (Nyx Sub-Zero Trench).jpg';
        bgInt = 0.62;
        envInt = 0.34;
      } else if (
        id === 'luna_crater' ||
        id === 'kepler_domes' ||
        id === 'kepler_domes_rev' ||
        id === 'selene_spire'
      ) {
        // 4 tracks — Geodesic Biodome Terraces
        lunaUrl = '/3d/Luna-IX Geodesic Biodome Terraces (Selene Botanical Sector).jpg';
        bgInt = 0.58;
        envInt = 0.32;
      } else if (
        id === 'he3_refinery' ||
        id === 'he3_refinery_rev' ||
        id === 'tycho_basalt' ||
        id === 'tycho_basalt_rev' ||
        id === 'deep_relay'
      ) {
        // 5 tracks — Helium-3 Crater Citadel
        lunaUrl = '/3d/Luna-IX Helium-3 Crater Citadel (Helios-Prime Basin).jpg';
        bgInt = 0.60;
        envInt = 0.34;
      } else {
        // 5 tracks (helios_ring, helios_ring_rev, apollo_dock, gantry_orbit, deep_relay_rev) — Titanium Rift & Orbital Tether
        lunaUrl = '/3d/Luna-IX Titanium Rift & Orbital Tether (Aether Spaceport Canyon).jpg';
        bgInt = 0.64;
        envInt = 0.34;
      }
      this.setBaselineExposure(0.98);
      this.applyDimmedHdrEnvironment(planet.id, lunaUrl, bgInt, envInt, bgBlur);
    }
    this.baseSunIntensity = this.sunLight.intensity;
    for (let i = 0; i < this.lampLightPool.length; i++) {
      this.lampLightPool[i].intensity = 0;
      this.lampLightPool[i].distance = 42;
      this.lampLightPool[i].decay = 1.55;
      this.lampPoolSlotIdx[i] = -1;
    }
    this.sirenBorrowedLamps = false;

    this.track = new RaceTrack(planet, this.textures);
    this.scene.add(this.track.group);
    // Tier 2 Heavy Fog initialization: capture baseline fog + barometric elevation profile
    this.fogProfile = this.track.getFogElevationProfile();
    this.heavyFogDensityFactor = 1.0;
    this.heavyFogVeil = 0.0;
    this.heavyFogScroll = 0.0;
    if (this.scene.fog instanceof THREE.FogExp2) {
      this.fogBaseDensity = this.scene.fog.density;
      this.fogBaseColor.copy(this.scene.fog.color);
    } else {
      this.fogBaseDensity = planet.fogDensity || 0.002;
      this.fogBaseColor.setHex(planet.skyHex);
    }
    const baseLum =
      this.fogBaseColor.r * 0.299 +
      this.fogBaseColor.g * 0.587 +
      this.fogBaseColor.b * 0.114;
    const liftAmt = baseLum < 0.18 ? 0.22 : 0.10;
    this._heavyFogScatterTarget
      .copy(this.fogBaseColor)
      .lerp(new THREE.Color(0x7c8ea3), liftAmt);
    this._heavyFogColorVec.set(
      this._heavyFogScatterTarget.r,
      this._heavyFogScatterTarget.g,
      this._heavyFogScatterTarget.b,
    );
    if (this.radialBlurPass) {
      this.radialBlurPass.uniforms.uHeavyFogVeil.value = 0.0;
      this.radialBlurPass.uniforms.uHeavyFogColor.value.copy(this._heavyFogColorVec);
      this.radialBlurPass.uniforms.uHeavyFogScroll.value = 0.0;
    }
    this.collapsingTrack = new CollapsingTrackManager(this.track.collapsingSpecs, this.textures, {
      roadMat: this.track.roadMesh?.material as THREE.Material | undefined,
      curbMat: this.track.curbMesh?.material as THREE.Material | undefined,
      bellyDepth: planet.biomeTheme === 'kronos' ? 4.2 : 2.35,
    });
    this.scene.add(this.collapsingTrack.group);
    this.highwayOverpass = new HighwayOverpassSystem(
      this.track,
      planet,
      this.textures,
      this.renderer.capabilities.getMaxAnisotropy(),
    );
    this.scene.add(this.highwayOverpass.group);
    this.routeChangers = new RouteChangerSystem(this.track, planet.accentHex, this.textures);
    this.scene.add(this.routeChangers.group);
    this.scene.traverse((obj) => {
      if ((obj as THREE.Light).isLight && obj !== this.sunLight && 'castShadow' in obj) {
        const light = obj as THREE.DirectionalLight | THREE.PointLight | THREE.SpotLight;
        light.castShadow =
          Boolean(light.userData.isHeadlightSpot) &&
          !this.isSoftwareGl &&
          getActiveGraphicsSettings().shadows === 'high';
      }
    });
    this.trafficEvents = new TrafficEventsDirector(this.scene, {
      biomeTheme: planet.biomeTheme,
      track: this.track,
      textures: this.textures,
      spawnSparks: (x, y, z, dvx, dvz, count, scale) => this.spawnSparks(x, y, z, dvx, dvz, count, scale),
      spawnExplosion: (x, y, z, count, scale, kind) => this.spawnExplosion(x, y, z, count, scale, kind),
      triggerCameraShake: (amount) => {
        this.shakeIntensity = Math.max(this.shakeIntensity, amount);
      },
      triggerSlowMo: (scale, dur) => this.triggerSlowMo(scale, dur),
      damageRacer: (racerId, amount, attackerId, kx, kz, heavyLaunch) => {
        const target = this.racers.find((rc) => rc.id === racerId);
        if (target) this.applyDamage(target, amount, attackerId, kx, kz, heavyLaunch);
      },
      nudgeRacer: (racerId, vxScale, vzScale, addVx, addVz, addSpin, setPos) => {
        const target = this.racers.find((rc) => rc.id === racerId);
        if (!target) return;
        target.vx = target.vx * vxScale + addVx;
        target.vz = target.vz * vzScale + addVz;
        if (addSpin) {
          target.heading += addSpin;
          target.bodyTiltVel += Math.sign(addSpin) * 8.5;
        }
        if (setPos) {
          target.x = setPos.x;
          target.z = setPos.z;
        }
      },
      addRewardCash: (amount, strikePts) => {
        this.cash += amount;
        this.raceEarnings += amount;
        this.addStrikePoints(strikePts);
      },
      onTruckSpawn: (laneHint) => {
        const tHud = getLocale(this.saveState.language).hud;
        const dirText = laneHint === 'left' ? tHud.keepLeft : tHud.keepRight;
        this.triggerCallout(`${tHud.trafficTruck}`, `${dirText} · ${tHud.trafficTruckSub}`, 'gold');
      },
      onExcavatorSpawn: (laneHint) => {
        const tHud = getLocale(this.saveState.language).hud;
        const dirText = laneHint === 'left' ? tHud.keepLeft : tHud.keepRight;
        this.triggerCallout(`${tHud.trafficExcavator}`, `${dirText} · ${tHud.trafficExcavatorSub}`, 'gold');
      },
      onPursuitSpawn: () => {
        const tHud = getLocale(this.saveState.language).hud;
        this.triggerCallout(tHud.trafficPolicePursuit, tHud.trafficPoliceSub, 'red');
      },
      onCopWrecked: () => {
        this.takedowns += 1;
        const tHud = getLocale(this.saveState.language).hud;
        this.triggerCallout(tHud.copWrecked, tHud.copWreckedSub, 'gold');
      },
      playTruckHorn: (includeHorn = true) => soundEngine.playTruckHorn(includeHorn),
      playPoliceSiren: () => soundEngine.playPoliceSiren(),
      stopPoliceSiren: () => soundEngine.stopPoliceSiren(),
      playPolicePreWarning: () => soundEngine.playPolicePreWarning(),
      playPoliceCarVoice: () => soundEngine.playPoliceVoice('car', this.saveState.language),
      stopPoliceVoice: () => soundEngine.stopPoliceVoice('car'),
      playMetalCrash: (heavy) => {
        if (!heavy) {
          soundEngine.playMetalPropHit(false);
        }
        soundEngine.playCarCollision(heavy ? 1.0 : 0.72);
      },
      playConeHit: () => soundEngine.playMetalPropHit(false),
      hasRoadblockNearT: (t) =>
        this.roadblocks.some((rb) => {
          const rbProj = this.track.projectPoint(rb.centerX, rb.centerZ);
          const diff = Math.abs(rbProj.t - t);
          return Math.min(diff, 1 - diff) < 0.04;
        }),
      acquirePoliceLight: () => {
        this.policePursuitLight.intensity = 0;
        this.policePursuitLight.position.set(0, -500, 0);
        return this.policePursuitLight;
      },
      releasePoliceLight: (light) => {
        light.intensity = 0;
        light.position.set(0, -500, 0);
      },
      isLowVis: () => {
        const tod = this.planet.timeOfDay ?? 'day';
        const wx = this.planet.weather ?? 'clear';
        return tod === 'night' || tod === 'dusk' || wx === 'fog' || wx === 'sandstorm';
      },
      emitGuardrailSparks: (x, y, z, dirX, dirZ, count, speedScale) => {
        this.emitGuardrailSparks(x, y, z, dirX, dirZ, count, speedScale);
      },
      triggerDirectionalShake: (dirX, dirZ, amount) => {
        this.shakeIntensity = Math.max(this.shakeIntensity, amount);
        this.shakeKickX = THREE.MathUtils.clamp(this.shakeKickX + dirX * amount * 0.85, -1.2, 1.2);
        this.shakeKickZ = THREE.MathUtils.clamp(this.shakeKickZ + dirZ * amount * 0.85, -1.2, 1.2);
      },
      getRacerObb: (racerId) => {
        const rc = this.racers.find((x) => x.id === racerId);
        return getVehicleObbHalfExtents(rc?.spec.id);
      },
      getPlanetGripFactor: () => {
        const wx = this.planet.weather ?? 'clear';
        if (this.planet.id === 'drakonis' || this.planet.id === 'cryo_spire') return 0.76;
        if (wx === 'blizzard' || wx === 'sandstorm') return 0.8;
        return 1.0;
      },
      isPlayerBraking: () => {
        const p = this.racers[0];
        if (!p || p.respawnTimer > 0) return false;
        const brakingKey =
          this.keysHeld.has('KeyS') ||
          this.keysHeld.has('ArrowDown') ||
          this.keysHeld.has('Space') ||
          this.virtualDrift ||
          this.gamepadState.drift ||
          this.virtualThrottle < -0.25 ||
          this.gamepadState.throttle < -0.25;
        return brakingKey && Math.hypot(p.vx, p.vz) > 12;
      },
      applyBoxInEffects: (speedCapMult, overheatPct, rearTireWearPct, empKnockoutDur = 0) => {
        const p = this.racers[0];
        if (!p) return;
        p.policeSpeedCapMult = speedCapMult;
        p.policeOverheat = overheatPct;
        p.policeTireWear = rearTireWearPct;
        if (empKnockoutDur > 0) {
          p.empSlowTimer = Math.max(p.empSlowTimer, empKnockoutDur);
          p.policeBlackoutTimer = Math.max(p.policeBlackoutTimer, empKnockoutDur);
          p.vx *= 0.35;
          p.vz *= 0.35;
          soundEngine.playRichGlitch('blackout', 1.0);
        }
      },
      onSquadCallout: (title, sub, tone) => {
        this.triggerCallout(title, sub, tone === 'amber' ? 'gold' : tone);
      },
      onBreakTether: () => {
        soundEngine.playPickup('nitro', false);
      },
      getRacerMass: (racerId) => {
        const rc = this.racers.find((x) => x.id === racerId);
        return rc ? getVehicleHandlingProfile(rc.spec.id).mass : 1.4;
      },
      onCounterReward: (cash, strikePts, nitroRefill = 0) => {
        if (cash > 0) {
          this.cash += cash;
          this.raceEarnings += cash;
          this.addStrikePoints(strikePts);
        }
        if (nitroRefill > 0 && this.racers[0]) {
          this.racers[0].nitro = Math.min(100, this.racers[0].nitro + nitroRefill);
        }
      },
      playPhaseLockSound: (phase) => {
        soundEngine.playLockOnWarning(phase >= 2 ? 'chopper' : 'missile');
      },
      onPoliceEscape: () => {
        const uk = this.saveState.language === 'uk';
        this.triggerCallout(
          uk ? 'ПОГОНЯ ПРОРВАНА! · +$450' : 'PURSUIT EVADED! · +$450',
          uk ? 'Ви відірвалися від загону «Тризуб» · +25% Нітро!' : 'Outran Trident squad · +25% Nitro!',
          'emerald',
        );
        soundEngine.playPickup('nitro', true);
      },
      onBaitTakedown: () => {
        this.takedowns += 1;
        const uk = this.saveState.language === 'uk';
        this.triggerCallout(
          uk ? 'ПІДСТАВА! ЕКО-ТАКДАУН · +$500' : 'ENVIRONMENTAL TAKEDOWN! · +$500',
          uk ? 'Ви заманили перехоплювач у перешкоду!' : 'Baited interceptor into traffic hazard!',
          'gold',
        );
        this.triggerSlowMo(0.32, 0.34);
      },
      getLanguage: () => (this.saveState.language === 'uk' ? 'uk' : 'en'),
    });
    this.spawnRacers();
  }

  private spawnRacers(): void {
    this.racers.forEach((r) => this.scene.remove(r.rig.root));
    this.racers = [];

    const playerSpec = CAR_CATALOG.find((c) => c.id === this.saveState.selectedCar) ?? CAR_CATALOG[0];
    const playerPaint = PAINT_OPTIONS.find((p) => p.id === this.saveState.selectedPaint) ?? PAINT_OPTIONS[0];
    const frontSpec = FRONT_WEAPONS.find((w) => w.id === this.saveState.selectedFrontWeapon) ?? FRONT_WEAPONS[0];
    const rearSpec = REAR_WEAPONS.find((w) => w.id === this.saveState.selectedRearWeapon) ?? REAR_WEAPONS[0];
    const upg = this.saveState.upgrades;

    const isLowVis =
      this.planet.timeOfDay === 'night' ||
      this.planet.timeOfDay === 'dusk' ||
      this.planet.weather === 'fog' ||
      this.planet.weather === 'sandstorm';

    const worldSkillBonus =
      this.planet.worldId === 'kronos_v'
        ? 0.16
        : this.planet.worldId === 'luna_ix'
        ? 0.06
        : this.planet.worldId === 'ares_iv'
        ? 0.1
        : 0;
    const stageOrder = this.planet.isBossDuel ? 19 : (this.planet.order ?? 1);
    const stageSkillBase = 0.89 + worldSkillBonus + Math.min(0.14, (stageOrder - 1) * 0.0085);

    const rivalConfigs: Array<{
      name: string;
      carId: CarId;
      paintIdx: number;
      skill: number;
      tOffset: number;
      lat: number;
      fw: FrontWeaponId;
      rw: RearWeaponId;
      isBoss?: boolean;
    }> = this.planet.isBossDuel
      ? [
          {
            name: this.planet.bossName ?? 'KRONOS REX',
            carId: this.planet.bossCarId ?? 'havoc_titan',
            paintIdx: Math.max(0, PAINT_OPTIONS.findIndex((p) => p.id === (this.planet.bossPaintId ?? 'gold'))),
            skill: 1.1,
            tOffset: 0.986,
            lat: -3.4,
            fw: 'laser',
            rw: 'cluster',
            isBoss: true,
          },
        ]
      : [
          { name: 'Rip', carId: 'marauder', paintIdx: 1, skill: stageSkillBase + 0.01, tOffset: 0.992, lat: -3.6, fw: 'missile', rw: 'oil' },
          { name: 'Shredder', carId: 'battle_trak', paintIdx: 3, skill: stageSkillBase - 0.02, tOffset: 0.986, lat: 3.6, fw: 'scatter', rw: 'cluster' },
          { name: 'Viper', carId: 'air_blade', paintIdx: 2, skill: stageSkillBase + 0.04, tOffset: 0.98, lat: -3.6, fw: 'laser', rw: 'repulsor' },
        ];

    const pT = 0.974;
    const pSample = this.track.getSampleAtT(pT);
    const pLat = 3.6;
    const pRig = buildCombatCar(playerSpec.id, playerPaint, this.textures, this.isSoftwareGl, false, true);
    pRig.setFinish?.(this.saveState.hullFinish ?? 'metallic');
    pRig.setHeadlightMode?.(isLowVis);
    // Keep player's rear red brake PointLights & subtle taillight glow on Layer 0,
    // while moving nitro flames, jump jets, HP bar, and shield bubble to LAYER_PLAYER_VFX
    // so the Rear Optics mirror stays crystal-clear.
    const setLayerRecursive = (obj: THREE.Object3D, layer: number) => {
      obj.traverse((child) => {
        child.layers.set(layer);
      });
    };
    for (let i = 0; i < pRig.nitroFlames.length; i++) {
      setLayerRecursive(pRig.nitroFlames[i], LAYER_PLAYER_VFX);
    }
    for (let i = 0; i < pRig.jumpJets.length; i++) {
      setLayerRecursive(pRig.jumpJets[i], LAYER_PLAYER_VFX);
    }
    setLayerRecursive(pRig.hpBarGroup, LAYER_PLAYER_VFX);
    setLayerRecursive(pRig.shieldBubble, LAYER_PLAYER_VFX);
    const pHeading = Math.atan2(pSample.tx, pSample.tz);
    const pGroundY = pSample.y + Math.sin(pSample.bankAngle) * pLat + playerSpec.hoverHeight;
    pRig.root.position.set(pSample.x + pSample.nx * pLat, pGroundY, pSample.z + pSample.nz * pLat);
    pRig.root.rotation.y = pHeading;
    this.scene.add(pRig.root);

    const pMaxHp = playerSpec.maxHp + (upg.armor - 1) * 24;
    const pMaxRockets = frontSpec.baseAmmo + (upg.weapons - 1) * 2;
    const pMaxMines = rearSpec.baseAmmo + (upg.weapons - 1);

    this.racers.push({
      id: 'player',
      name: 'You',
      isPlayer: true,
      spec: playerSpec,
      paint: playerPaint,
      finish: this.saveState.hullFinish ?? 'metallic',
      rig: pRig,
      x: pRig.root.position.x,
      y: pGroundY,
      z: pRig.root.position.z,
      vx: 0,
      vy: 0,
      vz: 0,
      heading: pHeading,
      pitch: 0,
      bankRoll: 0,
      bodyTilt: 0,
      bodyTiltVel: 0,
      suspY: 0,
      suspVelY: 0,
      suspPitch: 0,
      suspPitchVel: 0,
      squashTimer: 0,
      airTime: 0,
      airPitchOffset: 0,
      driftCharge: 0,
      wasDrifting: false,
      miniTurboTimer: 0,
      skidCooldown: 0,
      steerAngle: 0,
      wheelSpin: 0,
      hp: pMaxHp,
      maxHp: pMaxHp,
      nitro: 100,
      nitroEngaged: false,
      wasBoostHeld: false,
      isBoostingNow: false,
      jumpCharge: 100,
      jumpJetTimer: 0,
      empCharge: 100,
      empSlowTimer: 0,
      spikeSlowTimer: 0,
      policeSpeedCapMult: 1.0,
      policeOverheat: 0,
      policeTireWear: 0,
      policeBlackoutTimer: 0,
      rockets: pMaxRockets,
      maxRockets: pMaxRockets,
      mines: pMaxMines,
      maxMines: pMaxMines,
      frontWeapon: frontSpec.id,
      rearWeapon: rearSpec.id,
      fireCooldown: 0,
      lap: 0,
      lastT: pT,
      totalProgress: pT - 1,
      finished: false,
      respawnTimer: 0,
      shieldTimer: 0,
      spinTimer: 0,
      repulseTimer: 0,
      damageFlashTimer: 0,
      damageFlashRed: true,
      wallHitCooldown: 0,
      ramHitCooldown: 0,
      thermalCooldown: 0,
      passByCooldown: 0,
      gravelSkidCooldown: 0,
      airborne: false,
      rampCooldown: 0,
      boostPadCooldown: 0,
      wrongWay: false,
      wrongWayTimer: 0,
      laneOffset: pLat,
      aiFireCooldown: 0,
      aiMineCooldown: 0,
      aiSkill: 1,
      aiShortcutId: null,
      aiShortcutTimer: 0,
      aiStuckTimer: 0,
      aiMistakeTimer: 0,
      aiRepulsorHits: 0,
      onShortcut: false,
      abyssFallTriggered: false,
      handling: getVehicleHandlingProfile(playerSpec.id),
      tx: createTransmissionState(getVehicleHandlingProfile(playerSpec.id)),
      lastBackfireFlag: false,
      lastRevLimitFlag: false,
    });

    soundEngine.setCarProfile(playerSpec.id);

    rivalConfigs.forEach((rc, idx) => {
      const spec = CAR_CATALOG.find((c) => c.id === rc.carId) ?? CAR_CATALOG[1];
      const paint = PAINT_OPTIONS[rc.paintIdx % PAINT_OPTIONS.length];
      const isKronosFinalBoss = this.planet.id === 'kronos_omega_sovereign' && Boolean(rc.isBoss);
      const needsInlineBossGlb = isKronosFinalBoss && spec.id !== 'omega_archon';
      const rig = buildCombatCar(
        spec.id,
        paint,
        this.textures,
        this.isSoftwareGl,
        true,
        Boolean(rc.isBoss),
        needsInlineBossGlb,
      );
      rig.setHeadlightMode?.(isLowVis);
      if (rc.isBoss) rig.setNemesis(true);
      const s = this.track.getSampleAtT(rc.tOffset);
      const heading = Math.atan2(s.tx, s.tz);
      const gy = s.y + Math.sin(s.bankAngle) * rc.lat + spec.hoverHeight;
      rig.root.position.set(s.x + s.nx * rc.lat, gy, s.z + s.nz * rc.lat);
      rig.root.rotation.y = heading;
      rig.updateHpBar(1);
      this.scene.add(rig.root);
      if (needsInlineBossGlb) {
        attachCustomGlbCarModel(
          rig,
          '/3d/base_basic_pbr.glb',
          ['/3d/texture_emissive.png', '/assets/aistudio/texture_emissive_67be0355.png'],
          { targetLength: 5.2, yaw: 0, emissiveIntensity: 1.85, enableHoverTurbines: true },
        );
      }

      const rivalMaxHp = rc.isBoss ? Math.round(spec.maxHp * 1.45) : spec.maxHp;

      const rivalFinish: HullFinish = rc.isBoss ? 'matte' : idx % 2 === 0 ? 'gloss' : 'metallic';
      rig.setFinish?.(rivalFinish);
      this.racers.push({
        id: `rival_${idx}`,
        name: rc.name,
        isPlayer: false,
        spec,
        paint,
        finish: rivalFinish,
        rig,
        x: rig.root.position.x,
        y: gy,
        z: rig.root.position.z,
        vx: 0,
        vy: 0,
        vz: 0,
        heading,
        pitch: 0,
        bankRoll: 0,
        bodyTilt: 0,
        bodyTiltVel: 0,
        suspY: 0,
        suspVelY: 0,
        suspPitch: 0,
        suspPitchVel: 0,
        squashTimer: 0,
        airTime: 0,
        airPitchOffset: 0,
        driftCharge: 0,
        wasDrifting: false,
        miniTurboTimer: 0,
        skidCooldown: 0,
        steerAngle: 0,
        wheelSpin: 0,
        hp: rivalMaxHp,
        maxHp: rivalMaxHp,
        nitro: rc.isBoss ? 100 : 85,
        nitroEngaged: false,
        wasBoostHeld: false,
        isBoostingNow: false,
        jumpCharge: 100,
        jumpJetTimer: 0,
        empCharge: 100,
        empSlowTimer: 0,
        spikeSlowTimer: 0,
        policeSpeedCapMult: 1.0,
        policeOverheat: 0,
        policeTireWear: 0,
        policeBlackoutTimer: 0,
        rockets: 5,
        maxRockets: 5,
        mines: 4,
        maxMines: 4,
        frontWeapon: rc.fw,
        rearWeapon: rc.rw,
        fireCooldown: 0,
        lap: 0,
        lastT: rc.tOffset,
        totalProgress: rc.tOffset - 1,
        finished: false,
        respawnTimer: 0,
        shieldTimer: 0,
        spinTimer: 0,
        repulseTimer: 0,
        damageFlashTimer: 0,
        damageFlashRed: true,
        wallHitCooldown: 0,
        ramHitCooldown: 0,
        thermalCooldown: 0,
        passByCooldown: 1.5,
        gravelSkidCooldown: 0.4 + idx * 0.15,
        airborne: false,
        rampCooldown: 0,
        boostPadCooldown: 0,
        wrongWay: false,
        wrongWayTimer: 0,
        laneOffset: rc.lat,
        aiFireCooldown: 3.6 + idx * 1.4,
        aiMineCooldown: 5.5 + idx * 1.6,
        aiSkill: rc.skill,
        aiShortcutId: null,
        aiShortcutTimer: 1.5 + idx * 0.6,
        aiStuckTimer: 0,
        aiMistakeTimer: 2.5 + idx * 1.4,
        aiRepulsorHits: 0,
        onShortcut: false,
        abyssFallTriggered: false,
        handling: getVehicleHandlingProfile(spec.id),
        tx: createTransmissionState(getVehicleHandlingProfile(spec.id)),
        lastBackfireFlag: false,
        lastRevLimitFlag: false,
      });
    });
  }

  public syncSaveState(save: SaveState): void {
    const selectedChanged = save.selectedPlanet !== this.saveState.selectedPlanet;
    const planetChanged =
      this.phase !== 'title' && (selectedChanged || save.selectedPlanet !== this.planet.id);
    const carChanged = save.selectedCar !== this.saveState.selectedCar;
    this.saveState = save;
    soundEngine.setLanguage(save.language);
    this.cash = save.cash;
    this.syncTitleShowcaseCar();

    if (this.sceneSuspended || this.phase === 'shop') {
      if (carChanged) {
        soundEngine.unlock();
        soundEngine.playCarSelectPreview(save.selectedCar);
      }
      this.emitHud();
      return;
    }

    if (planetChanged) {
      const nextPlanet = PLANETS.find((p) => p.id === save.selectedPlanet) ?? PLANETS[0];
      this.loadPlanetScene(nextPlanet);
    } else if (carChanged) {
      this.spawnRacers();
      if (this.phase === 'title') {
        soundEngine.unlock();
        soundEngine.playCarSelectPreview(save.selectedCar);
      }
    } else {
      const player = this.racers[0];
      const paint = PAINT_OPTIONS.find((p) => p.id === save.selectedPaint) ?? PAINT_OPTIONS[0];
      const frontSpec = FRONT_WEAPONS.find((w) => w.id === save.selectedFrontWeapon) ?? FRONT_WEAPONS[0];
      const rearSpec = REAR_WEAPONS.find((w) => w.id === save.selectedRearWeapon) ?? REAR_WEAPONS[0];
      if (player) {
        player.rig.updatePaint(paint);
        player.finish = save.hullFinish ?? 'metallic';
        player.rig.setFinish?.(player.finish);
        player.frontWeapon = frontSpec.id;
        player.rearWeapon = rearSpec.id;
        player.maxHp = player.spec.maxHp + (save.upgrades.armor - 1) * 24;
        player.hp = player.maxHp;
        player.maxRockets = frontSpec.baseAmmo + (save.upgrades.weapons - 1) * 2;
        player.rockets = player.maxRockets;
        player.maxMines = rearSpec.baseAmmo + (save.upgrades.weapons - 1);
        player.mines = player.maxMines;
      }
    }
    this.emitHud();
  }

  /**
   * Real blocking preloader: queues all GLBs, cached 2K PBR terrain/road textures,
   * HDRI panorama, and UI images through globalLoadingManager, waits until every
   * asset finishes downloading & decoding, then pre-compiles GPU shaders before
   * revealing the race. Zero network fetches occur once gameplay begins.
   */
  public async prepareRaceAssets(
    planetId: PlanetId,
    onProgress?: (info: RaceLoadProgress) => void,
    uiImageUrls: readonly string[] = [],
  ): Promise<void> {
    if (this.disposed) return;

    this.suspendSceneLoop();
    const targetPlanet = PLANETS.find((p) => p.id === planetId) ?? PLANETS[0];
    resetAssetLoadCounters();

    onProgress?.({
      phase: 'clearing',
      progress: 0.02,
      loaded: 0,
      total: 1,
      currentItem: targetPlanet.name,
    });
    this.disposeTitleIntro();
    if (this.titleShowcase) {
      this.titleShowcase.dispose();
      this.titleShowcase = null;
    }
    await yieldFrame();
    if (this.disposed) return;

    onProgress?.({
      phase: 'models',
      progress: 0.04,
      loaded: 0,
      total: 1,
      currentItem: targetPlanet.name,
    });

    // Yield one frame so the blocking loading screen renders cleanly before scene setup
    await yieldFrame();
    if (this.disposed) return;

    if (this.planet.id !== targetPlanet.id || !this.track) {
      this.loadPlanetScene(targetPlanet);
    }
    this.spawnRacers();
    this.preparedPlanetId = targetPlanet.id;
    this.preparedCarId = this.saveState.selectedCar;

    // Preload dynamic mid-race encounter models & emissives (pursuit interceptor + biome air units)
    // so zero large GLB downloads or texture downscales happen during gameplay.
    const encounterPreloads: Array<Promise<unknown>> = [
      loadGlbSceneOnce('/3d/police_interceptor_spec/base_basic_pbr.glb'),
      loadFirstEmissiveTexture([
        '/3d/police_interceptor_spec/texture_emissive.png',
        '/3d/POLICE INTERCEPTOR SPEC/texture_emissive.png',
      ]),
      loadGlbSceneOnce('/3d/mlrs_rocket_launcher_spec/base_basic_pbr.glb'),
      loadFirstEmissiveTexture([
        '/3d/mlrs_rocket_launcher_spec/texture_emissive.png',
        '/3d/MLRS ROCKET_LAUNCHER_SPEC/texture_emissive.png',
      ]),
    ];
    if (targetPlanet.biomeTheme === 'luna') {
      encounterPreloads.push(loadGlbSceneOnce('/3d/orbital_dropship_spec/base_basic_pbr.glb'));
    } else if (targetPlanet.biomeTheme === 'mars') {
      encounterPreloads.push(
        loadGlbSceneOnce('/3d/mars_tiltjet_spec/base_basic_pbr.glb'),
        loadFirstEmissiveTexture([
          '/3d/mars_tiltjet_spec/texture_emissive.png',
          '/3d/MARS TILT-JET SPEC/texture_emissive.png',
        ]),
      );
    } else {
      encounterPreloads.push(
        loadGlbSceneOnce('/3d/police_gunship_spec/base_basic_pbr.glb'),
        loadGlbSceneOnce('/3d/gunship_spec/base_basic_pbr.glb'),
        loadFirstEmissiveTexture([
          '/3d/gunship_spec/texture_emissive.png',
          '/3d/GUNSHIP SPEC/texture_emissive.png',
        ]),
      );
    }

    const imageTask = uiImageUrls.length > 0 ? preloadUiImages(uiImageUrls) : Promise.resolve();
    const encounterTask = Promise.allSettled(encounterPreloads);

    let polling = true;
    const emitStats = () => {
      if (!polling || this.disposed) return;
      const stats = getAssetLoadStats();
      const hdrPending = this.hdrPromises.size;
      const total = Math.max(1, stats.total + hdrPending);
      const loaded = Math.min(total, stats.loaded);
      const ratio = total > 0 ? loaded / total : 0;
      const phase: RaceLoadProgress['phase'] =
        hdrPending > 0 && stats.pendingGlbs === 0
          ? 'environment'
          : stats.pendingTextures > 0 && stats.pendingGlbs === 0
          ? 'textures'
          : 'models';
      const rawName = stats.lastItem ? stats.lastItem.split('/').pop() ?? '' : '';
      let cleanName = rawName;
      try {
        cleanName = decodeURIComponent(rawName);
      } catch {
        // Keep raw filename
      }
      onProgress?.({
        phase,
        progress: Math.min(0.9, 0.06 + ratio * 0.84),
        loaded,
        total,
        currentItem: cleanName || targetPlanet.name,
      });
    };

    emitStats();
    const pollTimer = window.setInterval(emitStats, 80);

    try {
      await Promise.allSettled([
        imageTask,
        encounterTask,
        whenAllPendingLoadsSettled(35000),
      ]);
      // Ensure any HDRI + PMREM environment compilation triggered during load also settles
      while (this.hdrPromises.size > 0 && !this.disposed) {
        emitStats();
        await Promise.allSettled(Array.from(this.hdrPromises.values()));
      }
      // Second quick quiet check in case a GLB callback queued another asset
      await whenAllPendingLoadsSettled(10000);
    } finally {
      polling = false;
      window.clearInterval(pollTimer);
    }

    if (this.disposed) return;

    const finalStats = getAssetLoadStats();
    onProgress?.({
      phase: 'shaders',
      progress: 0.9,
      loaded: Math.max(1, finalStats.total),
      total: Math.max(1, finalStats.total),
      currentItem: targetPlanet.name,
    });

    // Yield one frame so React paints the "Compiling shaders..." state before GPU compile
    await yieldFrame();
    if (this.disposed) return;

    // Pre-compile GPU shader programs and render hidden warmup frames so first race frame has zero stutter
    this.snapCameraToPlayer();
    await prewarmSceneAsync(
      this.renderer,
      this.scene,
      this.camera,
      2,
      this.isSoftwareGl,
    );
    if (this.disposed) return;
    await this.explosionVfx.prewarm(this.renderer, this.scene, this.camera);
    if (this.disposed) return;

    onProgress?.({
      phase: 'ready',
      progress: 1.0,
      loaded: Math.max(1, finalStats.total),
      total: Math.max(1, finalStats.total),
      currentItem: targetPlanet.name,
    });
  }

  public startRace(options?: { deferMusic?: boolean }): void {
    soundEngine.unlock();
    if (!options?.deferMusic) {
      soundEngine.startMusic();
    }
    soundEngine.playEngineIgnition(this.saveState.selectedCar);

    this.cinematic?.cancel();
    this.clearActiveChopper();
    this.clearStage2Threats();
    this.projectiles.forEach((p) => {
      this.scene.remove(p.mesh);
      disposeSceneResources(p.mesh);
    });
    this.projectiles = [];
    this.traps.forEach((t) => {
      this.scene.remove(t.mesh);
      disposeSceneResources(t.mesh);
    });
    this.traps = [];
    this.clusterBombs?.clear();
    soundEngine.stopBombCountdowns();
    soundEngine.stopCountdownBeeps();
    soundEngine.stopPoliceVoice();
    const targetPlanet = PLANETS.find((p) => p.id === this.saveState.selectedPlanet) ?? PLANETS[0];
    const alreadyPrepared =
      this.preparedPlanetId === targetPlanet.id &&
      this.preparedCarId === this.saveState.selectedCar &&
      this.racers.length > 0;
    if (this.planet.id !== targetPlanet.id || !this.track) {
      this.loadPlanetScene(targetPlanet);
    }
    if (this.track) {
      this.track.pickups.forEach((pk) => {
        pk.respawnTimer = 0;
        pk.mesh.visible = true;
      });
      this.track.destructibles.forEach((d) => {
        d.respawnTimer = 0;
        d.mesh.visible = true;
      });
    }
    this.collapsingTrack?.resetAll();
    this.clearSkidmarksAndDebris();
    if (!alreadyPrepared) {
      this.spawnRacers();
    }
    this.preparedPlanetId = null;
    this.preparedCarId = null;

    this.raceEarnings = 0;
    this.prizeCash = 0;
    this.playerWrecks = 0;
    this.raceElapsedSec = 0;
    this.takedowns = 0;
    this.strikePoints = 0;
    this.chopperReadyNotified = false;
    this.chopperCutsceneToggle = false;
    this.hostileChopperTimer = 0;
    this.hostileChopperSpawned = false;
    this.impactCutsceneCooldown = 0;
    this.lastPlayerGear = 1;
    this.wasPlayerBoosting = false;
    this.lastPlayerPlace = 4;
    this.firstBloodDone = false;
    this.lowArmorAnnounced = false;
    this.nemesisId = null;
    this.slowMoTimer = 0;
    this.slowMoScale = 1.0;
    this.resetRearKillcam(true);
    this.finishCamTimer = 0;
    this.countdownTimer = 3.0;
    this.cutsceneFlareDamp = 1.0;
    this.victoryLightDamp = 0;
    this.lastCountdownInt = 4;
    this.phase = 'playing';
    this.sceneSuspended = false;
    soundEngine.setNatureAmbienceActive(this.isForestAmbienceBiome());
    soundEngine.setIndustrialAmbienceActive(this.isIndustrialHumBiome());
    this.snapCameraToPlayer();
    const uk = this.saveState.language === 'uk';
    this.triggerCallout(
      `${this.planet.name.toUpperCase()}`,
      uk ? 'Двигуни ревуть — готуйся до старту!' : 'Engines roaring — get ready!',
      'cyan',
    );
    soundEngine.announce(
      uk ? `${this.planet.name}. Пілоти, заводьте двигуни!` : `${this.planet.name}. Drivers, start your engines!`,
      true,
    );
    if (this.planet.isBossDuel) {
      soundEngine.playBassDowner('boss_spawn', 0.95);
    }
    this.onPhaseRequest('playing');
    this.emitHud();
  }

  private clearSkidmarksAndDebris(): void {
    this.skidPrevMap.clear();
    this.skidDummy.position.set(0, -140, 0);
    this.skidDummy.scale.set(0.001, 0.001, 0.001);
    this.skidDummy.updateMatrix();
    for (let i = 0; i < MAX_SKIDMARKS; i++) {
      this.skidMesh.setMatrixAt(i, this.skidDummy.matrix);
    }
    this.skidMesh.instanceMatrix.needsUpdate = true;

    this.debrisDummy.position.set(0, -140, 0);
    this.debrisDummy.updateMatrix();
    for (let i = 0; i < MAX_DEBRIS; i++) {
      this.debrisPool[i].active = false;
      this.debrisMesh.setMatrixAt(i, this.debrisDummy.matrix);
    }
    this.debrisMesh.instanceMatrix.needsUpdate = true;

    this.empWaves.forEach((w) => {
      this.scene.remove(w.mesh);
      w.mesh.geometry.dispose();
      w.mat.dispose();
    });
    this.empWaves = [];
    this.laserBeams.forEach((b) => {
      this.scene.remove(b.group);
      b.coreMat.dispose();
      b.outerMat.dispose();
    });
    this.laserBeams = [];
  }

  public setPhase(phase: GamePhase): void {
    const prevPhase = this.phase;
    this.phase = phase;
    if (phase !== 'playing') {
      soundEngine.updateEngine(false, 0, false, false);
      soundEngine.updateChopperAudio(false, 999);
      soundEngine.updateQuadcopterAudio(false, 999);
      soundEngine.stopCountdownBeeps();
      soundEngine.stopPoliceVoice();
      soundEngine.setNatureAmbienceActive(false);
      soundEngine.setIndustrialAmbienceActive(false);
      soundEngine.updateOverheadShipAudio(0, 0, false);
    } else {
      soundEngine.setNatureAmbienceActive(this.isForestAmbienceBiome());
      soundEngine.setIndustrialAmbienceActive(this.isIndustrialHumBiome());
    }
    if (phase === 'shop' && prevPhase !== 'shop') {
      soundEngine.startGarageMusic();
      this.suspendSceneLoop();
      // Free Menu intro & hero-trio GPU buffers while Garage renders its own dedicated WebGL canvas
      this.disposeTitleIntro();
      if (this.titleShowcase) {
        this.titleShowcase.dispose();
        this.titleShowcase = null;
      }
    } else if (prevPhase === 'shop' && phase !== 'shop' && phase !== 'title') {
      soundEngine.exitGarageMusic();
      if (this.track) {
        this.sceneSuspended = false;
      }
    }
    if (phase === 'title') {
      soundEngine.startMenuMusic();
      this.cinematic?.cancel();
      this.clearActiveChopper();
      this.clearStage2Threats();
      this.resetAllOccluders();
      const titleBackdrop = this.titleIntro?.active
        ? this.getIntroCutscenePlanet()
        : this.getTitleBackdropPlanet();
      if (titleBackdrop && (!this.track || this.planet.id !== titleBackdrop.id)) {
        this.loadPlanetScene(titleBackdrop);
      }
      if (prevPhase !== 'title') {
        this.disposeTitleIntro();
        this.titleIntroSnap = { ...this.titleIntroSnap, active: false, progress: 1, blackAlpha: 0 };
        this.sceneSuspended = false;
        this.ensureTitleShowcase();
        this.syncTitleShowcaseCar();
        this.titleShowcase?.setEnvironment(this.scene.environment);
        this.titleShowcase?.resetEntrance(true);
      }
    }
    this.emitHud();
  }

  public skipTitleIntro(): void {
    soundEngine.stopMusic();
    this.disposeTitleIntro();
    this.titleIntroSnap = {
      active: false,
      sceneIndex: 4,
      progress: 1,
      blackAlpha: 0,
      titleText: '',
      subtitleText: '',
    };
    this.ensureTitleShowcase();
    this.titleShowcase?.resetEntrance(true);
    this.emitHud();
  }

  public getCash(): number {
    return Math.round(this.cash);
  }

  public awardBonusCash(amount: number): void {
    if (amount <= 0) return;
    this.cash += amount;
    this.emitHud();
  }

  public getTakedowns(): number {
    return this.takedowns;
  }

  private triggerCallout(
    text: string,
    subtext: string | undefined,
    tone: AnnouncerCallout['tone'],
    voiceLine?: string,
    priorityVoice = false,
  ): void {
    this.callout = { id: this.calloutId++, text, subtext, tone };
    this.calloutTimer = 2.2;
    if (tone === 'red' || tone === 'gold') {
      soundEngine.playRichGlitch('hud', tone === 'red' ? 1.0 : 0.72);
    }
    if (voiceLine) {
      soundEngine.announce(voiceLine, priorityVoice, this.saveState.language);
    }
  }

  private spawnParticle(
    x: number,
    y: number,
    z: number,
    vx: number,
    vy: number,
    vz: number,
    life: number,
    r: number,
    g: number,
    b: number,
  ): void {
    const p = this.particlePool[this.particleCursor];
    this.particleCursor = (this.particleCursor + 1) % MAX_PARTICLES;
    p.active = true;
    p.x = x;
    p.y = y;
    p.z = z;
    p.vx = vx;
    p.vy = vy;
    p.vz = vz;
    p.life = life;
    p.maxLife = life;
    p.r = r;
    p.g = g;
    p.b = b;
  }

  private spawnDebrisBurst(x: number, y: number, z: number, count = 16): void {
    for (let i = 0; i < count; i++) {
      const d = this.debrisPool[this.debrisCursor];
      this.debrisCursor = (this.debrisCursor + 1) % MAX_DEBRIS;
      d.active = true;
      d.x = x + (Math.random() - 0.5) * 1.4;
      d.y = y + 0.7 + Math.random() * 0.6;
      d.z = z + (Math.random() - 0.5) * 1.4;
      const ang = Math.random() * Math.PI * 2;
      const spd = 8 + Math.random() * 18;
      d.vx = Math.cos(ang) * spd;
      d.vy = 9 + Math.random() * 14;
      d.vz = Math.sin(ang) * spd;
      d.rx = Math.random() * Math.PI;
      d.ry = Math.random() * Math.PI;
      d.life = 1.6 + Math.random() * 0.7;
    }
  }

  private spawnSkidmarkPair(
    r: RacerState,
    groundY: number,
    pitch: number,
    bankRoll: number,
    intensity = 1.0,
  ): void {
    const fx = Math.sin(r.heading);
    const fz = Math.cos(r.heading);
    const rx = Math.cos(r.heading);
    const rz = -Math.sin(r.heading);

    const lx = r.x - fx * 1.32 - rx * 1.04;
    const ly = groundY - Math.sin(bankRoll) * 1.04 + 0.025;
    const lz = r.z - fz * 1.32 - rz * 1.04;
    const rwx = r.x - fx * 1.32 + rx * 1.04;
    const rwy = groundY + Math.sin(bankRoll) * 1.04 + 0.025;
    const rwz = r.z - fz * 1.32 + rz * 1.04;

    const prev = this.skidPrevMap.get(r.id);
    const freshGap = !prev || this.elapsed - prev.t > 0.22;

    // Biome-aware vulcanized rubber / slush / dust rut shading
    const isSnowIce =
      this.planet.envBiome === 'snow' ||
      this.planet.envBiome === 'mars_polar' ||
      this.planet.id === 'drakonis' ||
      this.planet.id === 'cryo_spire' ||
      this.planet.id === 'aegir_ice_canyon' ||
      this.planet.id === 'cryo_rift' ||
      this.planet.id === 'midnight_glacier' ||
      this.planet.id === 'tharsis_frost_rev';
    if (isSnowIce) {
      this._skidColorTmp.setHex(0x36475a);
    } else if (this.planet.biomeTheme === 'mars') {
      this._skidColorTmp.setHex(0x241814);
    } else if (this.planet.biomeTheme === 'luna') {
      this._skidColorTmp.setHex(0x141720);
    } else {
      // Slight warm carbon tone when tire is heavily scrubbed in a high-load drift
      const heat = THREE.MathUtils.clamp((intensity - 0.65) * 0.7, 0, 1);
      this._skidColorTmp.setRGB(
        0.04 + heat * 0.045,
        0.044 + heat * 0.022,
        0.056 + heat * 0.008,
      );
    }

    const widthScale = THREE.MathUtils.clamp(0.92 + intensity * 0.34, 0.90, 1.34);

    if (!freshGap && prev) {
      const wheels: Array<[number, number, number, number, number, number]> = [
        [prev.lx, prev.ly, prev.lz, lx, ly, lz],
        [prev.rx, prev.ry, prev.rz, rwx, rwy, rwz],
      ];
      let wroteAny = false;
      for (let wi = 0; wi < 2; wi++) {
        const [px, py, pz, cx, cy, cz] = wheels[wi];
        const dx = cx - px;
        const dy = cy - py;
        const dz = cz - pz;
        const segLen = Math.hypot(dx, dz);
        if (segLen < 0.35 || segLen > 14.0) continue;

        const idx = this.skidCursor;
        this.skidCursor = (this.skidCursor + 1) % MAX_SKIDMARKS;
        const yaw = Math.atan2(dx, dz);
        const segPitch = -Math.atan2(dy, Math.max(0.01, segLen));

        this.skidDummy.position.set((px + cx) * 0.5, (py + cy) * 0.5, (pz + cz) * 0.5);
        this.skidDummy.rotation.order = 'YXZ';
        this.skidDummy.rotation.set(
          THREE.MathUtils.clamp(segPitch, -0.5, 0.5),
          yaw,
          -bankRoll,
        );
        // Overlap slightly (1.28×) so feathered longitudinal edges fuse into seamless ribbons
        this.skidDummy.scale.set(widthScale, 1, segLen * 1.28);
        this.skidDummy.updateMatrix();
        this.skidMesh.setMatrixAt(idx, this.skidDummy.matrix);
        this.skidMesh.setColorAt(idx, this._skidColorTmp);
        wroteAny = true;
      }
      if (wroteAny) {
        this.skidMesh.instanceMatrix.needsUpdate = true;
        if (this.skidMesh.instanceColor) this.skidMesh.instanceColor.needsUpdate = true;
      }
      prev.lx = lx;
      prev.ly = ly;
      prev.lz = lz;
      prev.rx = rwx;
      prev.ry = rwy;
      prev.rz = rwz;
      prev.t = this.elapsed;
    } else {
      // Seed ribbon anchor (next frame draws exact velocity-aligned segment)
      if (prev) {
        prev.lx = lx;
        prev.ly = ly;
        prev.lz = lz;
        prev.rx = rwx;
        prev.ry = rwy;
        prev.rz = rwz;
        prev.t = this.elapsed;
      } else {
        this.skidPrevMap.set(r.id, { lx, ly, lz, rx: rwx, ry: rwy, rz: rwz, t: this.elapsed });
      }
      // Stamp both left & right feathered contact marks symmetrically on sudden lockup/drift start
      const seedWheels: Array<[number, number, number]> = [
        [lx, ly, lz],
        [rwx, rwy, rwz],
      ];
      for (let wi = 0; wi < 2; wi++) {
        const [sx, sy, sz] = seedWheels[wi];
        const idx = this.skidCursor;
        this.skidCursor = (this.skidCursor + 1) % MAX_SKIDMARKS;
        this.skidDummy.position.set(sx, sy, sz);
        this.skidDummy.rotation.order = 'YXZ';
        this.skidDummy.rotation.set(pitch, r.heading, -bankRoll);
        this.skidDummy.scale.set(widthScale, 1, 1.35);
        this.skidDummy.updateMatrix();
        this.skidMesh.setMatrixAt(idx, this.skidDummy.matrix);
        this.skidMesh.setColorAt(idx, this._skidColorTmp);
      }
      this.skidMesh.instanceMatrix.needsUpdate = true;
      if (this.skidMesh.instanceColor) this.skidMesh.instanceColor.needsUpdate = true;
    }
  }

  private triggerSlowMo(duration: number, scale = 0.28): void {
    this.slowMoTimer = Math.max(this.slowMoTimer, duration);
    this.slowMoScale = Math.min(this.slowMoScale, scale);
  }

  private spawnExplosion(
    x: number,
    y: number,
    z: number,
    count = 30,
    scale = 1.0,
    bigKind?: 'car' | 'barrel',
    silentSfx = false,
  ): void {
    if (!silentSfx) {
      if (bigKind) {
        soundEngine.playBigExplosion(bigKind);
      } else {
        soundEngine.playExplosion(scale);
      }
    }
    const player = this.racers[0];
    const pDist = player ? Math.hypot(player.x - x, player.z - z) : 0;
    const isNearPlayer = pDist < 95;
    if (this.phase === 'playing' && pDist < 42) {
      this.lastExplosiveHitAt = this.elapsed;
    }
    const camDist = Math.hypot(
      this.camera.position.x - x,
      this.camera.position.y - y,
      this.camera.position.z - z,
    );
    const vfxScale = bigKind === 'car' ? Math.max(1.25, scale * 0.92) : bigKind === 'barrel' ? Math.max(1.15, scale * 0.95) : scale * 0.72;
    this.explosionVfx.triggerExplosion(
      _blastPos.set(x, y, z),
      vfxScale,
      isNearPlayer && this.phase === 'playing',
      camDist,
    );
    if (this.phase === 'playing' && isNearPlayer) {
      const distFactor = Math.max(0.18, 1 - pDist / 95);
      this.explosionVfx.addTrauma(THREE.MathUtils.clamp((bigKind ? 0.32 : 0.16) * distFactor, 0, 0.45));
      triggerRumblePreset(bigKind ? 'explosion' : 'hit', distFactor * (bigKind ? 1.0 : 0.72));
    }
    if (scale < 1.1) {
      for (let i = 0; i < Math.min(count, 16); i++) {
        const isHot = i % 2 === 0;
        this.spawnParticle(
          x,
          y + 0.6,
          z,
          (Math.random() - 0.5) * 18,
          4 + Math.random() * 10,
          (Math.random() - 0.5) * 18,
          0.35 + Math.random() * 0.25,
          1.0,
          isHot ? 0.85 : 0.32,
          isHot ? 0.22 : 0.08,
        );
      }
    }
    if (this.phase === 'playing') {
      this.collapsingTrack?.damageNear(x, y, z, 9.5 * scale);
    }
  }

  private spawnSparks(
    x: number,
    y: number,
    z: number,
    dirX: number,
    dirZ: number,
    count = 10,
    speedScale = 1.0,
  ): void {
    const len = Math.hypot(dirX, dirZ) || 1;
    const dx = dirX / len;
    const dz = dirZ / len;
    for (let i = 0; i < count; i++) {
      const spread = (Math.random() - 0.5) * 1.1;
      const spd = (8 + Math.random() * 14) * speedScale;
      const vx = (dx - dz * spread) * spd;
      const vz = (dz + dx * spread) * spd;
      const isWhiteHot = i % 4 === 0;
      this.spawnParticle(
        x + (Math.random() - 0.5) * 0.45,
        y + 0.4 + Math.random() * 0.45,
        z + (Math.random() - 0.5) * 0.45,
        vx,
        4.5 + Math.random() * 7.5,
        vz,
        0.22 + Math.random() * 0.18,
        1.0,
        isWhiteHot ? 0.96 : 0.62 + Math.random() * 0.28,
        isWhiteHot ? 0.65 : 0.12,
      );
    }
  }

  private emitGuardrailSparks(
    x: number,
    y: number,
    z: number,
    dirX: number,
    dirZ: number,
    count: number,
    speedScale = 1.0,
  ): void {
    const len = Math.hypot(dirX, dirZ) || 1;
    const dx = dirX / len;
    const dz = dirZ / len;
    for (let i = 0; i < count; i++) {
      const p = this.sparkPool[this.sparkCursor];
      this.sparkCursor = (this.sparkCursor + 1) % MAX_GUARDRAIL_SPARKS;
      const spread = (Math.random() - 0.5) * 0.95;
      const spd = (10 + Math.random() * 18) * speedScale;
      p.active = true;
      p.x = x + (Math.random() - 0.5) * 0.24;
      p.y = y + (Math.random() - 0.5) * 0.2;
      p.z = z + (Math.random() - 0.5) * 0.24;
      p.vx = (dx - dz * spread) * spd;
      p.vy = 2.6 + Math.random() * 6.8 * speedScale;
      p.vz = (dz + dx * spread) * spd;
      const life = 0.14 + Math.random() * 0.22;
      p.life = life;
      p.maxLife = life;
      const isHotGold = i % 3 === 0;
      p.r = 1.55;
      p.g = isHotGold ? 1.28 : 0.72 + Math.random() * 0.34;
      p.b = isHotGold ? 0.42 : 0.09 + Math.random() * 0.12;
    }
  }

  private startLoop(): void {
    const tick = () => {
      if (this.disposed) return;
      const now = performance.now();
      const rawDt = (now - this.lastTime) / 1000;
      this.lastTime = now;
      const dt = Math.min(rawDt, 0.05);

      try {
        const suspended = this.sceneSuspended || (this.phase === 'shop' && !this.devModeActive);
        if (!suspended) {
          this.pollAndHandleGamepadActions();
          this.update(dt);
          this.updateSpeedBlur(dt);
          this.updateWorldHpBars(dt);
        }
        if (!this.contextLost && !suspended) {
          const gradingOn = isColorGradingEnabled();
          if (this.titleShowcaseRenderPass) {
            this.titleShowcaseRenderPass.enabled = false;
          }
          syncColorGradingPass(
            this.colorGradingPass,
            gradingOn,
            now * 0.001,
            this.renderViewportW,
            this.renderViewportH,
          );
          if (this.devModeActive) {
            if (gradingOn && !this.isSoftwareGl && this.speedBlurComposer) {
              this.speedBlurComposer.render();
            } else {
              this.renderer.render(this.scene, this.camera);
            }
          } else {
            const introActive = this.phase === 'title' && Boolean(this.titleIntro?.active);
            if (introActive && this.titleIntro) {
              const useComposer =
                !this.isSoftwareGl &&
                Boolean(this.speedBlurComposer) &&
                (Boolean(this.bloomPass?.enabled) || gradingOn);
              const renderedIntro = this.titleIntro.render(
                this.renderer,
                useComposer ? this.speedBlurComposer : null,
                useComposer ? this.mainRenderPass : null,
              );
              if (!renderedIntro) {
                this.renderer.toneMappingExposure = resolveEffectiveExposure(this.baseToneMappingExposure);
                if (useComposer && this.speedBlurComposer) {
                  this.speedBlurComposer.render();
                } else {
                  this.renderer.render(this.scene, this.camera);
                }
              }
            } else {
              this.renderer.toneMappingExposure = resolveEffectiveExposure(this.baseToneMappingExposure);
              const showHeroTrio =
                this.phase === 'title' &&
                Boolean(this.titleShowcase) &&
                isDesktopShowcaseViewport() &&
                getActiveGraphicsSettings().menuBackdrop === 'full';
              if (showHeroTrio && this.titleShowcase) {
                if (
                  gradingOn &&
                  !this.isSoftwareGl &&
                  this.speedBlurComposer &&
                  this.titleShowcaseRenderPass
                ) {
                  this.titleShowcaseRenderPass.scene = this.titleShowcase.scene;
                  this.titleShowcaseRenderPass.camera = this.titleShowcase.camera;
                  this.titleShowcaseRenderPass.enabled = true;
                  try {
                    this.speedBlurComposer.render();
                  } finally {
                    this.titleShowcaseRenderPass.enabled = false;
                  }
                } else {
                  this.renderer.autoClear = false;
                  try {
                    this.renderer.clear();
                    this.renderer.render(this.scene, this.camera);
                    this.renderer.clearDepth();
                    this.renderer.render(this.titleShowcase.scene, this.titleShowcase.camera);
                  } finally {
                    this.renderer.autoClear = true;
                  }
                }
              } else if (
                !this.isSoftwareGl &&
                this.speedBlurComposer &&
                (gradingOn ||
                  this.radialBlurIntensity > 0.0001 ||
                  this.sirenWashIntensity > 0.0001 ||
                  this.sirenChromaIntensity > 0.0001 ||
                  this.lensDirtActiveStrength > 0.0001 ||
                  this.lensSplatterIntensity > 0.0001 ||
                  this.lensSparkGlint > 0.0001 ||
                  (this.bloomPass && this.bloomPass.enabled))
              ) {
                this.speedBlurComposer.render();
              } else {
                this.renderer.render(this.scene, this.camera);
              }
              this.renderRearOpticalFeed();
            }
          }
        }
      } catch (err) {
        this.renderer.autoClear = true;
        console.error('[Metal Racing] Frame error:', err);
      }

      if (this.isSoftwareGl) {
        this.afterDraw(tick);
      } else {
        this.frameId = requestAnimationFrame(tick);
      }
    };

    if (this.isSoftwareGl) {
      this.afterDraw(tick);
    } else {
      this.frameId = requestAnimationFrame(tick);
    }
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync?.(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) return;
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private update(dt: number): void {
    if (this.sceneSuspended || (this.phase === 'shop' && !this.devModeActive)) return;
    if (!this.track) return;

    if (this.devModeActive) {
      if (!this.devFrozen) {
        this.elapsed += dt;
        const pCar = this.racers[0];
        this.track.updateEnvironment(
          dt,
          this.elapsed,
          this.camera.position.x,
          this.camera.position.y,
          this.camera.position.z,
          pCar ? Math.sin(pCar.heading) : undefined,
          pCar ? Math.cos(pCar.heading) : undefined,
        );
        if (this.highwayOverpass) {
          this.activeCameraViews[0].mode = 'chase';
          this.activeCameraViews[0].isJumpCamActive = true;
          this.highwayOverpass.update(
            dt,
            this.camera.position.x,
            this.camera.position.y,
            this.camera.position.z,
            this.activeCameraViews,
          );
        }
      }
      // Keep directional sun centered around the inspected region for crisp shadows everywhere
      this.sunLight.position.set(
        this.camera.position.x + 58,
        this.camera.position.y + 54,
        this.camera.position.z + 38,
      );
      this.sunLight.target.position.set(
        this.camera.position.x,
        Math.max(0, this.camera.position.y - 30),
        this.camera.position.z,
      );
      return;
    }

    this.elapsed += dt;
    const fxScale =
      this.phase === 'playing' && this.countdownTimer <= 0
        ? this.cinematic.isActive
          ? this.cinematic.timeScale
          : this.slowMoTimer > 0
          ? this.slowMoScale
          : 1.0
        : 1.0;
    const fxDt = dt * fxScale;
    this.updateParticles(fxDt);
    this.updateGuardrailSparks(fxDt);
    this.explosionVfx.update(fxDt);
    this.updateDebris(fxDt);
    this.updateEmpWaves(fxDt);
    this.updateLaserBeams(fxDt);
    this.targetingLasers?.tickParticles(fxDt);
    const pCar = this.racers[0];
    this.track.updateEnvironment(
      dt,
      this.elapsed,
      pCar?.x,
      pCar?.y,
      pCar?.z,
      pCar ? Math.sin(pCar.heading) : undefined,
      pCar ? Math.cos(pCar.heading) : undefined,
    );

    this.track.pickups.forEach((pk) => {
      if (pk.respawnTimer > 0) {
        pk.respawnTimer -= dt;
        if (pk.respawnTimer <= 0) pk.mesh.visible = true;
      } else {
        pk.mesh.rotation.y += dt * 2.4;
        pk.mesh.position.y = pk.y + Math.sin(this.elapsed * 3.5 + pk.x) * 0.28;
      }
    });

    this.track.destructibles.forEach((d) => {
      if (d.respawnTimer > 0) {
        d.respawnTimer -= dt;
        if (d.respawnTimer <= 0) d.mesh.visible = true;
      }
    });

    if (this.phase === 'title') {
      this.racers[0]?.rig.setCameraView('third');
      if (this.titleIntro?.active) {
        const snap = this.titleIntro.update(dt, this.camera, this.saveState.language);
        this.titleIntroSnap = snap;
        if (!snap.active) {
          this.disposeTitleIntro();
          this.titleIntroSnap = {
            active: false,
            sceneIndex: 4,
            progress: 1,
            blackAlpha: 0,
            titleText: '',
            subtitleText: '',
          };
          this.suspendSceneLoop();
          this.emitHud();
          if (this.onIntroComplete) {
            this.onIntroComplete();
          } else {
            void this.prepareTitleSceneAsync();
          }
          return;
        }
        this.hudEmitAccum += dt;
        if (this.hudEmitAccum >= 0.032) {
          this.hudEmitAccum = 0;
          this.emitHud();
        }
        return;
      }
      if (this.titleIntroSnap.active) {
        this.disposeTitleIntro();
        this.titleIntroSnap = {
          active: false,
          sceneIndex: 4,
          progress: 1,
          blackAlpha: 0,
          titleText: '',
          subtitleText: '',
        };
        this.ensureTitleShowcase();
        this.titleShowcase?.resetEntrance(true);
        this.emitHud();
      } else {
        this.ensureTitleShowcase();
      }
      const ang = this.elapsed * 0.085;
      this.camera.position.set(Math.cos(ang) * 196, 92, Math.sin(ang) * 196);
      this.camera.lookAt(0, 18, 0);
      this.titleShowcase?.update(dt, this.elapsed, true);
      return;
    }

    if (this.phase !== 'playing') return;

    if (this.impactCutsceneCooldown > 0) {
      this.impactCutsceneCooldown = Math.max(0, this.impactCutsceneCooldown - dt);
    }

    if (this.calloutTimer > 0) {
      this.calloutTimer -= dt;
      if (this.calloutTimer <= 0) this.callout = null;
    }

    if (this.hitstopTimer > 0) {
      this.hitstopTimer -= dt;
      this.updateCamera(dt);
      return;
    }

    if (this.countdownTimer > 0) {
      this.countdownTimer -= dt;
      const nextInt = Math.ceil(this.countdownTimer);
      if (nextInt < this.lastCountdownInt && nextInt >= 1) {
        this.lastCountdownInt = nextInt;
        soundEngine.playCountdownBeep(false, nextInt);
      }
      if (this.countdownTimer <= 0) {
        soundEngine.playCountdownBeep(true, 0);
        soundEngine.playEngineRoar(this.saveState.selectedCar, 0.72);
        const uk = this.saveState.language === 'uk';
        this.triggerCallout(
          uk ? 'БІЙ РОЗПОЧАТО!' : 'LET THE CARNAGE BEGIN!',
          uk ? '[E] Ракети, [Q] Пастки, [F] EMP, [C] Стрибок' : 'Use [E] Rockets, [Q] Traps, [F] EMP, [C] Jump-Jets',
          'gold',
          uk ? 'Вперед! Бій розпочато!' : 'Let the carnage begin!',
          true,
        );
      }
      for (let ri = 0; ri < this.racers.length; ri++) {
        const r = this.racers[ri];
        if (r.spec.hoverHeight > 0) {
          const gridBob = Math.sin(this.elapsed * 2.5 + ri * 1.37) * 0.075;
          r.rig.root.position.y = r.y + gridBob;
          r.rig.bodyGroup.position.x = 0;
          r.rig.bodyGroup.rotation.y = 0;
          r.rig.bodyGroup.rotation.z = Math.cos(this.elapsed * 1.8 + ri) * 0.013;
          r.rig.bodyGroup.rotation.x = Math.sin(this.elapsed * 1.55 + ri) * 0.01;
          r.rig.setHoverThrust?.(1.06);
        }
        r.rig.onAnimate?.(dt, this.elapsed, r.steerAngle);
      }
      this.updateCamera(dt);
      this.hudEmitAccum += dt;
      if (this.hudEmitAccum >= 0.05) {
        this.hudEmitAccum = 0;
        this.emitHud();
      }
      return;
    }

    // Apply Micro Slow-Mo / Cinematic / Rear Mirror Killcam time dilation (gameplay & steering stay live!)
    this.updateRearKillcam(dt);
    let simDt = dt;
    if (this.slowMoTimer > 0) {
      this.slowMoTimer -= dt;
      if (this.slowMoTimer <= 0) {
        this.slowMoScale = 1.0;
      }
    }
    if (this.cinematic.isActive) {
      simDt = dt * this.cinematic.timeScale;
    } else if (this.rearKillcamActive) {
      // Smooth steady slow-mo with zero speed jump from nested triggerSlowMo
      const rScale =
        this.rearKillcamPhase === 'approach'
          ? 0.56
          : this.rearKillcamPhase === 'impact'
          ? 0.36
          : THREE.MathUtils.lerp(1.0, 0.38, this.rearKillcamBlend);
      simDt = dt * rScale;
    } else if (this.slowMoTimer > 0) {
      simDt = dt * this.slowMoScale;
    }

    this.racers.forEach((r) => this.updateRacer(r, simDt));
    this.resolveCarToCarCollisions();
    if (this.collapsingTrack) {
      const colState = this.collapsingTrack.update(simDt, this.elapsed);
      if (colState.playerTriggeredCollapse) {
        this.shakeIntensity = Math.max(this.shakeIntensity, 0.72);
        const tHud = getLocale(this.saveState.language).hud;
        this.triggerCallout(tHud.bridgeCollapsed, undefined, 'red');
      }
    }
    this.updateChopper(simDt);
    this.updateProjectiles(simDt);
    this.updateTraps(simDt);
    this.clusterBombs.update(simDt, this.racers);
    this.routeChangers?.update(simDt, this.elapsed, this.racers, this.getRouteChangerCallbacks(), dt);

    const player = this.racers[0];
    if (player && !this.cinematic.isActive && this.isTerraDogBiome()) {
      this.terraDogTimer -= simDt;
      if (this.terraDogTimer <= 0) {
        soundEngine.playTerraDogPack(Math.hypot(player.vx, player.vz) * 3.6);
        this.terraDogTimer = 11 + Math.random() * 14;
      }
    }
    const hasOngoingThreat =
      !!this.activeChopper ||
      !!this.activeArtillery ||
      !!this.activeDrone ||
      this.siegeMissiles.length > 0 ||
      this.clusterDrops.length > 0 ||
      this.roadblocks.length > 0;
    const canTriggerThreat =
      !!player &&
      !player.finished &&
      player.respawnTimer <= 0 &&
      this.finishCamTimer <= 0 &&
      !hasOngoingThreat;
    this.threatDirector.update(simDt, canTriggerThreat);
    if (!hasOngoingThreat && this.threatDirector.activeThreatType) {
      this.threatDirector.activeThreatType = null;
    }
    this.updateSiegeMissiles(simDt);
    this.updateClusterDrops(simDt);
    this.updateArtillery(simDt);
    this.updateDrone(simDt);
    this.updateRoadblocks(simDt);
    const canTriggerTraffic =
      !!player &&
      !player.finished &&
      player.respawnTimer <= 0 &&
      this.finishCamTimer <= 0 &&
      !this.cinematic.isActive &&
      this.countdownTimer <= 0;
    this.trafficEvents?.update(
      simDt,
      this.elapsed,
      canTriggerTraffic,
      this.racers,
      this.camera.position,
      this.cutsceneFlareDamp,
      this.victoryLightDamp,
    );
    if (player && this.highwayOverpass) {
      const mappedMode: ActiveCameraView['mode'] =
        this.cameraMode === 'hood'
          ? 'hood'
          : this.cameraMode === 'cockpit'
          ? 'chase'
          : 'isometric';
      this.activeCameraViews[0].mode = mappedMode;
      this.activeCameraViews[0].isJumpCamActive =
        this.fpAirCamBlend > 0.05 || player.airborne || this.cinematic.isActive;
      const camEl = this.camera.matrixWorld.elements;
      this.highwayOverpass.update(
        simDt,
        player.x,
        player.y,
        player.z,
        this.activeCameraViews,
        camEl[0],
        camEl[2],
        (direction, distance, heightDiff, speed) => {
          soundEngine.playBridgeTruckPassBy({ direction, distance, heightDiff, speed });
        },
      );
    }
    if (this.overpassBoostCooldown > 0) {
      this.overpassBoostCooldown = Math.max(0, this.overpassBoostCooldown - simDt);
    }

    // Photo-finish slow-mo orbit & fireworks before showing Podium modal
    if (player && !player.finished && this.finishCamTimer <= 0) {
      this.raceElapsedSec += simDt;
    }
    if (this.finishCamTimer > 0) {
      this.finishCamTimer -= dt;
      if (player && Math.random() < 0.35) {
        const fx = player.x + (Math.random() - 0.5) * 26;
        const fy = player.y + 8 + Math.random() * 10;
        const fz = player.z + (Math.random() - 0.5) * 26;
        for (let k = 0; k < 10; k++) {
          this.spawnParticle(
            fx,
            fy,
            fz,
            (Math.random() - 0.5) * 16,
            4 + Math.random() * 10,
            (Math.random() - 0.5) * 16,
            0.75,
            k % 2 === 0 ? 1.0 : 0.35,
            k % 3 === 0 ? 0.92 : 0.55,
            k % 2 === 0 ? 0.2 : 1.0,
          );
        }
      }
      this.updateCamera(dt);
      if (this.finishCamTimer <= 0) {
        this.cinematic.cancel();
        soundEngine.updateEngine(false, 0, false, false);
        soundEngine.updateChopperAudio(false, 999);
        soundEngine.updateQuadcopterAudio(false, 999);
        this.setPhase('raceFinish');
        this.onPhaseRequest('raceFinish');
        return;
      }
    } else {
      this.updateCamera(dt);
    }

    // Billboard rival 3D HP bars + spin Nemesis marker
    this.racers.forEach((r) => {
      if (!r.isPlayer && r.rig.hpBarGroup.visible) {
        r.rig.hpBarGroup.lookAt(this.camera.position);
        if (r.rig.nemesisMarker.visible) {
          r.rig.nemesisMarker.rotation.z += dt * 4.5;
          const sc = 1.0 + Math.sin(this.elapsed * 9) * 0.16;
          r.rig.nemesisMarker.scale.set(sc, sc, sc);
        }
      }
    });

    if (player && !player.finished && this.finishCamTimer <= 0) {
      const curPlace = this.getRacerPlace(player);
      const uk = this.saveState.language === 'uk';
      if (curPlace === 1 && this.lastPlayerPlace > 1 && this.elapsed > 5) {
        this.triggerCallout(
          uk ? 'ТИ ЛІДИРУЄШ!' : 'TAKING THE LEAD!',
          uk ? 'Тримай 1-ше місце до самого фінішу!' : 'Hold 1st place to the checkered flag!',
          'gold',
          uk ? 'Вихід у лідери!' : 'Taking the lead!',
        );
      }
      this.lastPlayerPlace = curPlace;

      if (player.hp < player.maxHp * 0.28 && !this.lowArmorAnnounced && player.respawnTimer <= 0) {
        this.lowArmorAnnounced = true;
        this.triggerCallout(
          uk ? 'КРИТИЧНА БРОНЯ!' : 'CRITICAL ARMOR!',
          uk ? 'Збирай зелений ремкомплект!' : 'Grab green repair orb!',
          'red',
          uk ? 'Увага! Критична броня!' : 'Warning! Critical armor!',
        );
      } else if (player.hp > player.maxHp * 0.5) {
        this.lowArmorAnnounced = false;
      }
    }

    if (player && player.finished && this.finishCamTimer <= 0) {
      const place = this.getRacerPlace(player);
      const prize = this.planet.prizeTable[place - 1] ?? 180;
      const uk = this.saveState.language === 'uk';
      const tHud = getLocale(this.saveState.language).hud;
      this.prizeCash = prize;
      this.cash += prize;
      this.raceEarnings += prize;
      soundEngine.playFinishFanfare(place === 1);
      if (place === 1) {
        soundEngine.startVictoryMusic();
      }
      this.finishCamTimer = 5.85;
      this.victoryLightDamp = 1.0;
      soundEngine.playBassDowner('cutscene', 0.85);
      this.cinematic.playVictoryMontage(
        [
          place === 1 ? tHud.victoryLap1Win : tHud.victoryLap1Finish,
          tHud.victoryLap2,
          tHud.victoryLap3,
        ],
        place === 1 ? 'amber' : 'cyan',
      );
      this.triggerCallout(
        place === 1
          ? uk
            ? 'ФОТОФІНІШ — 1-ШЕ МІСЦЕ!'
            : 'PHOTO FINISH — 1ST PLACE!'
          : uk
          ? `ФІНІШ #${place}!`
          : `FINISHED #${place}!`,
        uk ? `Призові +$${prize.toLocaleString()}` : `Prize +$${prize.toLocaleString()}`,
        place === 1 ? 'gold' : 'cyan',
        place === 1
          ? uk
            ? 'Перемога! Чемпіон гонки!'
            : 'Victory! First place champion!'
          : uk
          ? `Фініш на позиції ${place}!`
          : `Finished in position ${place}!`,
        true,
      );
      this.emitHud();
      return;
    }

    this.hudEmitAccum += dt;
    if (this.hudEmitAccum >= 0.05) {
      this.hudEmitAccum = 0;
      this.emitHud();
    }
  }

  private updateRacer(r: RacerState, dt: number): void {
    if (r.respawnTimer > 0) {
      r.respawnTimer -= dt;
      const inWreckCutscene = r.isPlayer && this.cinematic.isActive && this.cinematic.mode === 'wrecked';
      r.rig.root.visible = inWreckCutscene;
      if (inWreckCutscene) {
        r.rig.bodyGroup.rotation.z = 0.24;
        r.rig.bodyGroup.rotation.x = -0.14;
        if (Math.random() < 0.45) {
          this.spawnParticle(
            r.x + (Math.random() - 0.5) * 2.2,
            r.y + 0.8 + Math.random() * 1.1,
            r.z + (Math.random() - 0.5) * 2.2,
            (Math.random() - 0.5) * 3.5,
            3.5 + Math.random() * 4.5,
            (Math.random() - 0.5) * 3.5,
            0.55,
            1.0,
            0.42 + Math.random() * 0.35,
            0.08,
          );
        }
      }
      if (r.respawnTimer <= 0) {
        const safe = this.track.getSafeRespawnPoint(r.lastT);
        const s = safe.sample;
        const bankY = Math.sin(s.bankAngle) * safe.lateral;
        r.x = s.x + s.nx * safe.lateral;
        r.y = s.y + bankY + 1.2 + r.spec.hoverHeight;
        r.z = s.z + s.nz * safe.lateral;
        r.vx = s.tx * 16;
        r.vy = 0;
        r.vz = s.tz * 16;
        r.heading = Math.atan2(s.tx, s.tz);
        r.hp = r.maxHp;
        r.nitroEngaged = false;
        r.wasBoostHeld = false;
        r.onShortcut = safe.onShortcut;
        r.abyssFallTriggered = false;
        r.fallenIntoAbyss = false;
        r.aiShortcutId = safe.shortcutId;
        r.aiShortcutTimer = safe.shortcutId ? 2.5 : 0;
        r.wallHitCooldown = 0.6;
        r.rockets = r.maxRockets;
        r.mines = r.maxMines;
        r.shieldTimer = 2.4;
        resetTransmissionState(r.tx, r.handling);
        r.wrongWay = false;
        r.wrongWayTimer = 0;
        if (r.isPlayer) {
          this.playerStuckTimer = 0;
          this.playerOffTrackTimer = 0;
          this.playerFlippedTimer = 0;
        }
        r.rig.bodyGroup.rotation.z = 0;
        r.rig.bodyGroup.rotation.x = 0;
        r.rig.root.visible = true;
        r.rig.setGhostPhase?.(0.55);
        r.rig.updateHpBar(1);
      }
      return;
    }

    if (r.shieldTimer > 0) {
      r.shieldTimer -= dt;
      r.rig.shieldBubble.visible = false;
      if (r.shieldTimer > 0) {
        // Modern AAA ghost-phase pulse: calm translucent shimmer that gently speeds up in the final 0.75s
        const freq = r.shieldTimer < 0.75 ? 24 : 11;
        const wave = 0.5 + 0.5 * Math.sin(this.elapsed * freq);
        const fadeOutEase = r.shieldTimer < 0.25 ? 1 - r.shieldTimer / 0.25 : 0;
        const baseAlpha = 0.28 + wave * 0.58;
        r.rig.setGhostPhase?.(baseAlpha + (1 - baseAlpha) * fadeOutEase);
      } else {
        r.shieldTimer = 0;
        r.rig.setGhostPhase?.(1.0);
      }
    } else {
      r.rig.shieldBubble.visible = false;
      r.rig.setGhostPhase?.(1.0);
    }

    if (r.rampCooldown > 0) r.rampCooldown -= dt;
    if (r.boostPadCooldown > 0) r.boostPadCooldown -= dt;
    if (r.spinTimer > 0) r.spinTimer -= dt;
    if (r.repulseTimer > 0) r.repulseTimer -= dt;
    if (r.fireCooldown > 0) r.fireCooldown -= dt;
    if (r.jumpJetTimer > 0) r.jumpJetTimer -= dt;
    if (r.miniTurboTimer > 0) r.miniTurboTimer -= dt;
    if (r.empSlowTimer > 0) r.empSlowTimer -= dt;
    if (r.spikeSlowTimer > 0) {
      r.spikeSlowTimer = Math.max(0, r.spikeSlowTimer - dt);
      if (!r.airborne && Math.hypot(r.vx, r.vz) > 10 && Math.random() < 0.45) {
        this.spawnSparks(r.x, r.y + 0.25, r.z, -r.vx * 0.35, -r.vz * 0.35, 3, 0.7);
      }
    }
    if (r.squashTimer > 0) r.squashTimer -= dt;
    if (r.skidCooldown > 0) r.skidCooldown -= dt;
    if (r.wallHitCooldown > 0) r.wallHitCooldown -= dt;
    if (r.ramHitCooldown > 0) r.ramHitCooldown -= dt;
    if (r.thermalCooldown > 0) r.thermalCooldown -= dt;
    if (r.passByCooldown > 0) r.passByCooldown -= dt;
    if (r.gravelSkidCooldown > 0) r.gravelSkidCooldown -= dt;
    if (r.damageFlashTimer > 0) r.damageFlashTimer = Math.max(0, r.damageFlashTimer - dt);

    let accelIn = 0;
    let steerIn = 0;
    let driftHeld = false;
    let boostHeld = false;

    const upg = this.saveState.upgrades;
    const player = this.racers[0];

    // Rubber-banding AI pace adjustment so battles stay tight & intense
    let rubberFactor = 1.0;
    if (!r.isPlayer && player) {
      const gap = r.totalProgress - player.totalProgress;
      if (gap < -0.08) {
        rubberFactor = Math.min(1.16, 1.0 + (-gap - 0.08) * 1.1);
      } else if (gap > 0.1) {
        rubberFactor = Math.max(0.92, 1.0 - (gap - 0.1) * 0.45);
      }
    }

    const empPenalty = r.empSlowTimer > 0 ? 0.52 : 1.0;
    const spikeSpeedMult = r.spikeSlowTimer > 0 ? 0.62 : 1.0;
    const policeCapMult = r.isPlayer ? r.policeSpeedCapMult : 1.0;
    const policeOverheatTorque = r.isPlayer ? 1.0 - (r.policeOverheat / 100) * 0.22 : 1.0;
    const maxSpeed =
      (r.isPlayer
        ? r.spec.maxSpeed + (upg.engine - 1) * 3.8
        : r.spec.maxSpeed * r.aiSkill * 1.03 * rubberFactor) *
      empPenalty *
      spikeSpeedMult *
      policeCapMult;
    const baseAccel =
      (r.isPlayer
        ? r.spec.accelForce + (upg.engine - 1) * 4.2
        : r.spec.accelForce * r.aiSkill * rubberFactor) *
      empPenalty *
      spikeSpeedMult *
      policeOverheatTorque;
    const rawStageOrder = this.planet.isBossDuel ? 19 : (this.planet.order ?? 1);
    const stageOrder =
      this.planet.worldId === 'luna_ix' || this.planet.worldId === 'ares_iv'
        ? rawStageOrder + 7
        : rawStageOrder;
    const isBossRacer = Boolean(this.planet.isBossDuel && !r.isPlayer);
    const aiCompetence = isBossRacer
      ? 1.0
      : THREE.MathUtils.clamp((stageOrder - 1) / 13, 0, 1);

    const turnRate = r.isPlayer
      ? r.spec.turnRate + (upg.tires - 1) * 0.16
      : r.spec.turnRate * (isBossRacer ? 1.26 : 0.94 + aiCompetence * 0.2);

    // Recharge Jump-Jets & EMP Electro-Wave
    const jumpRegen = r.isPlayer ? 36 + (upg.nitro - 1) * 8 : 30;
    r.jumpCharge = Math.min(100, r.jumpCharge + jumpRegen * dt);
    const empRegen = r.isPlayer ? 9.5 + (upg.weapons - 1) * 1.5 : 5;
    r.empCharge = Math.min(100, r.empCharge + empRegen * dt);

    const isAlliedChopperAutopilot = r.isPlayer && !r.finished && this.isAlliedAutopilotActive();
    if (isAlliedChopperAutopilot) {
      r.spinTimer = 0;
      r.repulseTimer = 0;
    }

    const isMajorCollapseHold = r.isPlayer && !r.finished && this.cinematic.isActive && this.cinematic.isMajorCollapse;
    if (isMajorCollapseHold) {
      accelIn = 0;
      steerIn = 0;
      driftHeld = false;
      boostHeld = false;
      r.spinTimer = 0;
      r.repulseTimer = 0;
      const brakeDamp = Math.pow(0.06, dt);
      r.vx *= brakeDamp;
      r.vz *= brakeDamp;
    }

    const isPoliceBlackout = r.isPlayer && r.policeBlackoutTimer > 0;
    if (isPoliceBlackout) {
      r.policeBlackoutTimer = Math.max(0, r.policeBlackoutTimer - dt);
      accelIn = 0;
      steerIn = 0;
      driftHeld = false;
      boostHeld = false;
      const damp = Math.pow(0.18, dt);
      r.vx *= damp;
      r.vz *= damp;
      if (Math.random() < 0.38) {
        this.spawnSparks(r.x, r.y + 0.85, r.z, -r.vx * 0.25, -r.vz * 0.25, 3, 0.85);
      }
      if (r.policeBlackoutTimer <= 0) {
        // Post-blackout recovery shield prevents chain-arrest frustration
        r.shieldTimer = Math.max(r.shieldTimer, 1.4);
      }
    }

    if (r.isPlayer && !r.finished && !isAlliedChopperAutopilot && !isMajorCollapseHold && !isPoliceBlackout) {
      const kbThrottle =
        (this.keysHeld.has('KeyW') || this.keysHeld.has('ArrowUp') ? 1 : 0) -
        (this.keysHeld.has('KeyS') || this.keysHeld.has('ArrowDown') ? 1 : 0);
      const kbSteer =
        (this.keysHeld.has('KeyA') || this.keysHeld.has('ArrowLeft') ? 1 : 0) -
        (this.keysHeld.has('KeyD') || this.keysHeld.has('ArrowRight') ? 1 : 0);
      accelIn =
        kbThrottle !== 0
          ? kbThrottle
          : this.virtualThrottle !== 0
            ? this.virtualThrottle
            : this.gamepadState.throttle;
      steerIn =
        kbSteer !== 0
          ? kbSteer
          : this.virtualSteer !== 0
            ? this.virtualSteer
            : this.gamepadState.steer;
      driftHeld = this.keysHeld.has('Space') || this.virtualDrift || this.gamepadState.drift;
      boostHeld =
        this.keysHeld.has('ShiftLeft') ||
        this.keysHeld.has('ShiftRight') ||
        this.virtualNitro ||
        this.gamepadState.nitro;

      if (this.fireQueued) {
        this.fireQueued = false;
        const fwSpec = FRONT_WEAPONS.find((w) => w.id === r.frontWeapon) ?? FRONT_WEAPONS[0];
        if (r.rockets > 0 && r.fireCooldown <= 0) {
          r.rockets -= 1;
          r.fireCooldown = fwSpec.cooldown;
          this.fireFrontWeapon(r);
        }
      }

      if (this.trapQueued) {
        this.trapQueued = false;
        if (r.mines > 0) {
          r.mines -= 1;
          this.dropRearTrap(r);
        }
      }

      if (this.jumpQueued) {
        this.jumpQueued = false;
        if (!r.airborne && r.jumpCharge >= 100) {
          r.jumpCharge = 0;
          r.jumpJetTimer = 0.35;
          r.vy = 14.5 + (upg.tires - 1) * 0.9;
          r.airborne = true;
          r.suspPitchVel -= 3.8;
          soundEngine.playJump();
        }
      }

      if (this.empQueued) {
        this.empQueued = false;
        if (r.empCharge >= 100 && r.respawnTimer <= 0) {
          r.empCharge = 0;
          this.fireEmpShockwave(r);
        }
      }
    } else {
      const proj = this.track.projectDrivingSurface(r.x, r.z);
      let tx: number;
      let tz: number;
      let forceJumpBoost = false;

      if (isAlliedChopperAutopilot) {
        const curSpeed = Math.hypot(r.vx, r.vz);
        const safeTarget = this.computeSafeAutopilotTarget(r, proj.t, proj.lateral, curSpeed, proj.onShortcut, proj.shortcutId);
        tx = safeTarget.x;
        tz = safeTarget.z;
        forceJumpBoost = safeTarget.forceBoost;
      } else {
        // Mandatory detour lock: when main road is sealed (e.g. collapsed Orbital Space Station after E),
        // AI & Boss must always take the open detour branch instead of slamming into the blockade!
        let forcedDetourId: string | null = null;
        for (let bi = 0; bi < this.track.blockedMainSegments.length; bi++) {
          const blk = this.track.blockedMainSegments[bi];
          const distToBlk = (blk.tStart - proj.t + 1) % 1;
          const nearBlk =
            distToBlk <= 0.07 ||
            (proj.t >= blk.tStart - 0.025 && proj.t <= blk.tEnd + 0.008);
          if (nearBlk) {
            forcedDetourId = blk.detourId;
            r.aiShortcutId = blk.detourId;
            r.aiShortcutTimer = 1.5;
            break;
          }
        }

        // Keep AI committed to whichever shortcut it is already physically driving on
        if (proj.onShortcut && proj.shortcutId) {
          r.aiShortcutId = proj.shortcutId;
        }

        if (r.aiShortcutTimer > 0) r.aiShortcutTimer -= dt;
        if (!r.isPlayer && !r.aiShortcutId && r.aiShortcutTimer <= 0) {
          for (let si = 0; si < this.track.shortcuts.length; si++) {
            const sc = this.track.shortcuts[si];
            if (sc.unlocked === false) continue;
            const distToEntry = (sc.tEntry - proj.t + 1) % 1;
            if (distToEntry >= 0.002 && distToEntry <= 0.025) {
              r.aiShortcutTimer = 6.5;
              const chance = sc.isRouteChanger ? 0.62 : 0.38;
              if (Math.random() < chance) {
                r.aiShortcutId = sc.id;
              }
              break;
            }
          }
        }

        const activeSc = r.aiShortcutId
          ? this.track.shortcuts.find((sc) => sc.id === r.aiShortcutId && sc.unlocked !== false) ?? null
          : null;
        if (
          activeSc &&
          !proj.onShortcut &&
          forcedDetourId !== activeSc.id &&
          (proj.t > activeSc.tExit + 0.008 || proj.t < activeSc.tEntry - 0.04)
        ) {
          r.aiShortcutId = null;
        }

        const followSc = r.aiShortcutId ? activeSc : null;
        if (followSc && followSc.samples.length > 0) {
          let bestIdx = 0;
          let bestDistSq = Infinity;
          for (let k = 0; k < followSc.samples.length; k++) {
            const s = followSc.samples[k];
            const d2 = (s.x - r.x) * (s.x - r.x) + (s.z - r.z) * (s.z - r.z);
            if (d2 < bestDistSq) {
              bestDistSq = d2;
              bestIdx = k;
            }
          }
          if (!proj.onShortcut && bestIdx < 4) {
            // Aim cleanly through the open entry mouth first rather than cutting sideways through the guardrail
            const entryIdx = Math.min(followSc.samples.length - 1, Math.max(2, bestIdx + 2));
            tx = followSc.samples[entryIdx].x;
            tz = followSc.samples[entryIdx].z;
          } else if (bestIdx >= followSc.samples.length - 3) {
            const exitSample = this.track.getSampleAtT((followSc.tExit + 0.015) % 1);
            tx = exitSample.x;
            tz = exitSample.z;
            if (proj.t > followSc.tExit - 0.004 && !proj.onShortcut) {
              r.aiShortcutId = null;
            }
          } else {
            const scSample = followSc.samples[Math.min(followSc.samples.length - 1, bestIdx + 4)];
            tx = scSample.x;
            tz = scSample.z;
          }
        } else {
          const trackLenScale = THREE.MathUtils.clamp(1650 / Math.max(1, this.track.totalLength), 0.42, 1.0);
          const lookAhead =
            (isBossRacer ? 0.022 : THREE.MathUtils.lerp(0.032, 0.023, aiCompetence)) * trackLenScale;
          const lookAheadT = (proj.t + lookAhead) % 1;
          const targetSample = this.track.getSampleAtT(lookAheadT);
          const wallSafeMargin = isBossRacer ? 4.4 : THREE.MathUtils.lerp(2.2, 3.6, aiCompetence);
          let targetLat = THREE.MathUtils.clamp(
            r.isPlayer ? 0 : r.laneOffset,
            -targetSample.halfWidth + wallSafeMargin,
            targetSample.halfWidth - wallSafeMargin,
          );

          // Pull sharply back toward center when drifting too close to outer walls (Boss & late AI never hug walls)
          const edgeLimit = targetSample.halfWidth - (isBossRacer ? 4.2 : 3.4);
          if (Math.abs(proj.lateral) > edgeLimit && (isBossRacer || aiCompetence >= 0.45)) {
            targetLat = THREE.MathUtils.lerp(targetLat, 0, isBossRacer ? 0.85 : 0.6);
          }

          // Rookie human-like mistakes ONLY on early stages (never on Boss or late-stage rivals!)
          if (!r.isPlayer && !isBossRacer && aiCompetence < 0.45) {
            r.aiMistakeTimer -= dt;
            if (r.aiMistakeTimer <= -1.2) {
              r.aiMistakeTimer = 4.2 + Math.random() * 5.2;
            }
            if (r.aiMistakeTimer < 0) {
              const wobbleDir = Math.sin(this.elapsed * 1.4 + r.laneOffset) >= 0 ? 1 : -1;
              const wobbleAmt = (1 - aiCompetence / 0.45) * (targetSample.halfWidth * 0.58);
              targetLat = THREE.MathUtils.clamp(
                targetLat + wobbleDir * wobbleAmt,
                -targetSample.halfWidth + 1.6,
                targetSample.halfWidth - 1.6,
              );
            }
          }

          // Proactively steer around backward repulsor arrow strips:
          // - Boss: always avoids them cleanly with wide margin (a priori never targets them)
          // - Mid/late non-boss rivals after first 7 maps: avoid them, strictly after 2 hits
          const shouldAvoidRepulsors =
            !r.isPlayer && (isBossRacer || stageOrder > 7);
          if (shouldAvoidRepulsors) {
            const lookDist = isBossRacer ? 66 : r.aiRepulsorHits >= 2 ? 60 : 44;
            let nearestAheadDist = Infinity;
            let avoidSafeLat: number | null = null;
            for (let ri = 0; ri < this.track.repulsorStrips.length; ri++) {
              const rs = this.track.repulsorStrips[ri];
              if (Math.abs(rs.y - r.y) > 5.5) continue;
              const dx = rs.x - r.x;
              const dz = rs.z - r.z;
              const dist = Math.hypot(dx, dz);
              if (dist > lookDist || dist >= nearestAheadDist) continue;
              const aheadDot = dx * proj.sample.tx + dz * proj.sample.tz;
              if (aheadDot < -3.5) continue;

              const rsProj = this.track.projectPoint(rs.x, rs.z);
              const distT = (rsProj.t - proj.t + 1) % 1;
              if (distT > 0.06 && distT < 0.994) continue;

              const rsLat = rsProj.lateral;
              const clearance = isBossRacer ? 5.8 : 4.8;
              if (Math.abs(targetLat - rsLat) < clearance || Math.abs(proj.lateral - rsLat) < clearance) {
                nearestAheadDist = dist;
                const safeSign = rsLat >= 0 ? -1 : 1;
                const maxBypass = Math.max(2.6, targetSample.halfWidth - 2.4);
                avoidSafeLat = safeSign * Math.min(maxBypass, Math.max(clearance + 0.6, targetSample.halfWidth * 0.66));
              }
            }
            if (avoidSafeLat !== null) {
              targetLat = avoidSafeLat;
              r.laneOffset = avoidSafeLat;
            }
          }

          // Avoid permanent road gaps & boost across full-width broken bridge jumps
          for (let gi = 0; gi < this.track.roadGaps.length; gi++) {
            const g = this.track.roadGaps[gi];
            const distToGap = (g.tStart - proj.t + 1) % 1;
            const inOrApproaching =
              distToGap <= 0.044 || (proj.t >= g.tStart - 0.005 && proj.t <= g.tEnd + 0.005);
            if (!inOrApproaching) continue;
            if (g.kind === 'left') {
              targetLat = Math.max(targetLat, Math.min(targetSample.halfWidth - 2.2, targetSample.halfWidth * 0.56));
            } else if (g.kind === 'right') {
              targetLat = Math.min(targetLat, -Math.min(targetSample.halfWidth - 2.2, targetSample.halfWidth * 0.56));
            } else if (g.kind === 'center') {
              const sideSign = (proj.lateral || r.laneOffset || 1) >= 0 ? 1 : -1;
              targetLat = sideSign * Math.min(targetSample.halfWidth - 2.2, targetSample.halfWidth * 0.65);
            } else if (g.kind === 'full') {
              targetLat = 0;
              forceJumpBoost = true;
            }
          }

          // Steer smoothly around fallen Stage 4 tactical debris into open bypass lane
          const fallenObs = this.routeChangers?.getFallenObstacles() ?? [];
          for (let oi = 0; oi < fallenObs.length; oi++) {
            const obs = fallenObs[oi];
            const distToObs = (obs.t - proj.t + 1) % 1;
            if (distToObs < 0.042 || distToObs > 0.992) {
              const safeSide = -obs.side;
              targetLat = safeSide * Math.min(targetSample.halfWidth - 2.1, targetSample.halfWidth * 0.64);
              break;
            }
          }

          // Boost across cracked or collapsed bridge decks
          const upCol = this.collapsingTrack?.findUpcomingSegment(proj.t, 0.045);
          if (upCol && upCol.state !== 'intact') {
            forceJumpBoost = true;
          }

          tx = targetSample.x + targetSample.nx * targetLat;
          tz = targetSample.z + targetSample.nz * targetLat;
        }
      }

      // Measure upcoming track curvature so smart AI & Boss brake cleanly into tight hairpins
      const curTrackLenScale = THREE.MathUtils.clamp(1650 / Math.max(1, this.track.totalLength), 0.42, 1.0);
      const curHeadingAtTrack = Math.atan2(proj.sample.tx, proj.sample.tz);
      const farSample = this.track.getSampleAtT((proj.t + 0.042 * curTrackLenScale) % 1);
      const farHeadingAtTrack = Math.atan2(farSample.tx, farSample.tz);
      let upcomingCurvature = farHeadingAtTrack - curHeadingAtTrack;
      while (upcomingCurvature > Math.PI) upcomingCurvature -= Math.PI * 2;
      while (upcomingCurvature < -Math.PI) upcomingCurvature += Math.PI * 2;
      const absCurvature = Math.abs(upcomingCurvature);

      const desiredHeading = Math.atan2(tx - r.x, tz - r.z);
      let diff = desiredHeading - r.heading;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;

      const steerGain = isAlliedChopperAutopilot
        ? 2.8
        : isBossRacer
        ? 3.35
        : THREE.MathUtils.lerp(2.05, 2.95, aiCompetence);
      steerIn = THREE.MathUtils.clamp(diff * steerGain, -1, 1);

      const absDiff = Math.abs(diff);
      if (isAlliedChopperAutopilot) {
        accelIn = absDiff > 1.05 ? 0.84 : 1.0;
      } else if (isBossRacer || aiCompetence >= 0.45) {
        const turnSeverity = Math.max(absDiff, absCurvature * (isBossRacer ? 0.78 : 0.62));
        const safeCornerSpeed = turnSeverity > 0.9 ? 22 : turnSeverity > 0.58 ? 33 : turnSeverity > 0.34 ? 44 : 999;
        const speedNow = Math.hypot(r.vx, r.vz);
        if (absDiff > 1.15) {
          accelIn = speedNow > 16 ? -0.45 : 0.42;
        } else if (speedNow > safeCornerSpeed + (isBossRacer ? 2 : 5)) {
          accelIn = -0.35;
        } else if (turnSeverity > 0.62) {
          accelIn = 0.56;
        } else if (turnSeverity > 0.38) {
          accelIn = 0.82;
        } else {
          accelIn = 1.0;
        }
      } else {
        // Early-stage rookies overshoot hairpins occasionally instead of perfect braking
        accelIn = absDiff > 1.05 ? 0.68 : 1.0;
      }

      // Aggressive Nitro usage on straights, jumps, or when catching up (never into tight hairpins for smart AI)
      const behindPlayer = player ? r.totalProgress < player.totalProgress - 0.03 : false;
      const straightEnoughForBoost =
        absDiff < (isBossRacer ? 0.16 : 0.2) && (!isBossRacer || absCurvature < 0.28);
      boostHeld =
        (forceJumpBoost && r.nitro > 12 && r.empSlowTimer <= 0) ||
        (r.nitro > 35 &&
          r.empSlowTimer <= 0 &&
          straightEnoughForBoost &&
          (r.isPlayer
            ? !isAlliedChopperAutopilot && Math.random() < 0.16
            : isBossRacer
            ? behindPlayer || Math.random() < 0.22
            : behindPlayer
            ? Math.random() < 0.14
            : Math.random() < 0.045));

      if (!r.isPlayer) {
        r.aiFireCooldown -= dt;
        if (r.aiFireCooldown <= 0 && r.rockets > 0) {
          r.aiFireCooldown = isBossRacer
            ? 1.85 + Math.random() * 1.2
            : THREE.MathUtils.lerp(4.8, 2.7, aiCompetence) + Math.random() * 2.2;
          const fx = Math.sin(r.heading);
          const fz = Math.cos(r.heading);
          const hasTarget = this.racers.some((other) => {
            if (other.id === r.id || other.respawnTimer > 0) return false;
            const dx = other.x - r.x;
            const dz = other.z - r.z;
            const dist = Math.hypot(dx, dz);
            if (dist > (isBossRacer ? 62 : 48) || dist < 5) return false;
            return (dx * fx + dz * fz) / dist > (isBossRacer ? 0.78 : 0.84);
          });
          if (hasTarget) {
            r.rockets -= 1;
            this.fireFrontWeapon(r);
          }
        }

        // Drop rear traps smartly when someone is tailgating behind!
        r.aiMineCooldown -= dt;
        if (r.aiMineCooldown <= 0 && r.mines > 0) {
          const fx = Math.sin(r.heading);
          const fz = Math.cos(r.heading);
          const hasTailgater = this.racers.some((other) => {
            if (other.id === r.id || other.respawnTimer > 0) return false;
            const dx = other.x - r.x;
            const dz = other.z - r.z;
            const dist = Math.hypot(dx, dz);
            if (dist > 22 || dist < 3) return false;
            return (dx * fx + dz * fz) / dist < -0.62;
          });
          if (hasTailgater) {
            r.aiMineCooldown = isBossRacer
              ? 5.2 + Math.random() * 2.4
              : (r.rearWeapon === 'cluster' ? 8.5 : 5.5) + Math.random() * 4.0;
            r.mines -= 1;
            this.dropRearTrap(r);
          } else {
            r.aiMineCooldown = isBossRacer ? 0.9 : 1.4;
          }
        }
      }
    }

    if (r.spinTimer > 0) {
      r.heading += 9.5 * dt;
      steerIn = 0;
    }

    const fx = Math.sin(r.heading);
    const fz = Math.cos(r.heading);
    const rx = Math.cos(r.heading);
    const rz = -Math.sin(r.heading);

    const forwardVel = r.vx * fx + r.vz * fz;
    const lateralVel = r.vx * rx + r.vz * rz;
    const speed = Math.hypot(r.vx, r.vz);

    const steerFactor = Math.abs(accelIn) > 0.05 ? Math.max(0.55, Math.min(1, speed / 7.5)) : Math.min(1, speed / 7.5);
    const revSign = forwardVel < -1.5 ? -1 : 1;
    const handling = r.handling;
    const tx = r.tx;
    // Detect controlled drift initiation: handbrake/drift button OR hard brake+steer OR V8 power oversteer
    const brakeDriftInit =
      !r.airborne && accelIn < -0.28 && Math.abs(steerIn) > 0.35 && speed > 18;
    const powerOversteerInit =
      !r.airborne &&
      handling.powerOversteer > 0.32 &&
      accelIn > 0.65 &&
      Math.abs(steerIn) > 0.68 &&
      speed > 15 &&
      speed < maxSpeed * 0.72;
    const isDrifting =
      !r.airborne &&
      ((driftHeld && speed > 16 && Math.abs(steerIn) > 0.1) || brakeDriftInit || powerOversteerInit);

    if (!r.airborne && r.spinTimer <= 0 && r.repulseTimer <= 0) {
      r.heading += computeSpeedSensitiveYawDelta(
        tx,
        handling,
        steerIn,
        turnRate,
        speed,
        maxSpeed,
        lateralVel,
        driftHeld,
        isDrifting,
        revSign,
        dt,
      );
    } else if (r.airborne && r.isPlayer && r.spinTimer <= 0 && r.repulseTimer <= 0) {
      // Air Control: slight mid-air yaw & pitch stabilization
      r.heading += steerIn * 0.72 * dt;
      r.airPitchOffset = THREE.MathUtils.clamp(r.airPitchOffset - accelIn * 1.45 * dt, -0.45, 0.45);
    }

    const nfx = Math.sin(r.heading);
    const nfz = Math.cos(r.heading);
    const nrx = Math.cos(r.heading);
    const nrz = -Math.sin(r.heading);

    // Nitro boost & Drift Mini-Turbo with anti-sputter hysteresis when Shift is held on empty
    const canBoostCondition = boostHeld && accelIn > 0 && r.repulseTimer <= 0 && r.empSlowTimer <= 0;
    const freshBoostPress = boostHeld && !r.wasBoostHeld;
    if (!canBoostCondition || r.nitro <= 1.5) {
      r.nitroEngaged = false;
    } else if (!r.nitroEngaged) {
      // Fresh press allows tap-boost down to >3.5%; continuous held Shift waits until 16% to stop starter-like sputter
      const engageThreshold = freshBoostPress ? 3.5 : 16;
      if (r.nitro >= engageThreshold) {
        r.nitroEngaged = true;
      }
    }
    r.wasBoostHeld = boostHeld;

    const nitroActive = canBoostCondition && r.nitroEngaged && r.nitro > 1.5;
    const miniTurboActive = r.miniTurboTimer > 0 && r.empSlowTimer <= 0;
    const boosting = nitroActive || miniTurboActive;
    r.isBoostingNow = boosting;
    if (r.isPlayer) {
      if (nitroActive && !this.wasPlayerBoosting) {
        soundEngine.playBoost(r.nitro);
        if (r.nitro >= 10) {
          soundEngine.playEngineRoar(r.spec.id, 0.45);
          // Counter-play 4: Fresh Nitro overload burst shatters Cyber Box-In energy tethers
          this.trafficEvents?.breakBoxInByCounter('nitro', r);
        }
      }
      this.wasPlayerBoosting = nitroActive;
    }
    if (nitroActive) {
      r.nitro = Math.max(0, r.nitro - (32 - (r.isPlayer ? (upg.nitro - 1) * 3 : 0)) * dt);
    } else {
      const regen = r.isPlayer ? 8 + (upg.nitro - 1) * 2.5 : 7;
      r.nitro = Math.min(100, r.nitro + (driftHeld && speed > 16 ? regen * 2.2 : regen) * dt);
    }

    // Real 6-Speed + Reverse Gearbox, Torque Curve, Rev-Limiter, Aero Drag & Engine Braking
    const projBefore = this.track.projectDrivingSurface(r.x, r.z);
    const slopeGravity = -projBefore.sample.ty * 24;
    const capSpeed = miniTurboActive ? maxSpeed * 1.34 : nitroActive ? maxSpeed * 1.28 : maxSpeed;
    const txOut = this._txResult;
    stepVehicleTransmission(
      tx,
      handling,
      forwardVel,
      accelIn,
      baseAccel,
      maxSpeed,
      capSpeed,
      slopeGravity,
      nitroActive,
      miniTurboActive,
      r.airborne,
      r.repulseTimer > 0,
      dt,
      txOut,
    );
    let newForward = txOut.newForward;
    r.lastRevLimitFlag = txOut.isRevLimiting;
    r.lastBackfireFlag = txOut.backfireIntensity > 0;

    if (r.isPlayer && r.respawnTimer <= 0) {
      if (txOut.upshifted && speed > 12) {
        soundEngine.playGearShift();
      }
      if (txOut.blowOffIntensity > 0) {
        soundEngine.playTurboBlowOff(txOut.blowOffIntensity);
      }
      if (txOut.backfireIntensity > 0) {
        soundEngine.playBackfirePop(txOut.backfireIntensity);
      }
      this.lastPlayerGear = tx.gear;
    }
    if (txOut.backfireIntensity > 0 && r.respawnTimer <= 0 && !r.airborne) {
      const bfAmt = Math.min(1, txOut.backfireIntensity);
      this.spawnSparks(
        r.x - nfx * 2.2,
        r.y + 0.45,
        r.z - nfz * 2.2,
        -nfx * 10,
        -nfz * 10,
        Math.max(3, Math.round(6 * bfAmt)),
        0.75 + bfAmt * 0.35,
      );
      this.spawnParticle(
        r.x - nfx * 2.25,
        r.y + 0.46,
        r.z - nfz * 2.25,
        -nfx * 5,
        0.9,
        -nfz * 5,
        0.16,
        1.0,
        0.58,
        0.18,
      );
    }

    // Banking & Drift Grip + Drift-Boost Charge & Slingshot Release
    if (isDrifting) {
      if (r.isPlayer && !r.wasDrifting) {
        const entryGravel = this.getGravelSurfaceFactor(projBefore.lateral, projBefore.sample.halfWidth);
        soundEngine.playDriftEntry(entryGravel);
        const hoverScale = r.spec.hoverHeight > 0 ? 0.35 : 1.0;
        const speedIntensity = THREE.MathUtils.clamp(0.65 + (speed / Math.max(25, maxSpeed)) * 0.65, 0.5, 1.3);
        soundEngine.playGravelSkid({
          isPlayer: true,
          pan: 0,
          distance: 0,
          intensity: speedIntensity * hoverScale,
          surfaceFactor: entryGravel,
        });
        r.gravelSkidCooldown = 0.65 + Math.random() * 0.25;
      }
      r.driftCharge = Math.min(2.2, r.driftCharge + dt);
      r.wasDrifting = true;
    } else if (r.wasDrifting) {
      if (r.isPlayer) r.gravelSkidCooldown = Math.min(r.gravelSkidCooldown, 0.12);
      if (r.driftCharge >= 0.75 && !r.airborne && r.empSlowTimer <= 0) {
        const tier = r.driftCharge >= 1.45 ? 2 : 1;
        r.miniTurboTimer = tier === 2 ? 1.25 : 0.8;
        const boostSpeed = Math.max(newForward + (tier === 2 ? 18 : 12), maxSpeed * (tier === 2 ? 1.3 : 1.2));
        newForward = boostSpeed;
        if (r.isPlayer) {
          soundEngine.playMiniTurbo(tier);
          this.shakeIntensity = Math.max(this.shakeIntensity, tier === 2 ? 0.42 : 0.25);
          this.addStrikePoints(tier === 2 ? 18 : 10);
          if (tier === 2) {
            this.cash += 25;
            this.raceEarnings += 25;
            const uk = this.saveState.language === 'uk';
            this.triggerCallout(
              uk ? 'СУПЕР МІНІ-ТУРБО! +$25' : 'SUPER MINI-TURBO! +$25',
              uk ? 'Вибуховий вихід із дрифту!' : 'Explosive drift slingshot!',
              'cyan',
            );
          }
        }
        this.spawnSparks(r.x - nfx * 1.8, r.y + 0.35, r.z - nfz * 1.8, -nfx * 14, -nfz * 14, 12, 1.1);
      }
      r.driftCharge = 0;
      r.wasDrifting = false;
    }

    const planetSlip =
      this.planet.id === 'drakonis' || this.planet.id === 'cryo_spire' ? 0.8 : 1.0;
    const spikeGripMult = r.spikeSlowTimer > 0 ? 0.45 : 1.0;
    const policeTireGripMult = r.isPlayer ? Math.max(0.58, 1.0 - (r.policeTireWear / 100) * 0.36) : 1.0;
    // Dynamic weight transfer: forward load lightens rear slightly for agile drift initiation
    const weightRearGripMult = 1.0 - tx.weightLong * 0.22;
    const tireUpgBonus = r.isPlayer ? (upg.tires - 1) * 0.68 : 0;
    const grip =
      (isDrifting
        ? handling.driftGrip * planetSlip
        : (handling.normalGrip + tireUpgBonus) * planetSlip * weightRearGripMult) *
      spikeGripMult *
      policeTireGripMult;
    const newLateral = r.airborne ? lateralVel : lateralVel * Math.exp(-grip * dt);

    if (r.repulseTimer <= 0) {
      r.vx = nfx * newForward + nrx * newLateral;
      r.vz = nfz * newForward + nrz * newLateral;
    } else {
      r.vx *= Math.exp(-2.8 * dt);
      r.vz *= Math.exp(-2.8 * dt);
    }

    r.x += r.vx * dt;
    r.z += r.vz * dt;

    // Project onto banked 3D track / shortcut & Pro Arcade Wall-Slide + Escape Mechanics
    const proj = this.track.projectDrivingSurface(r.x, r.z);
    if (proj.onShortcut && !r.onShortcut && r.isPlayer) {
      const tHud = getLocale(this.saveState.language).hud;
      this.triggerCallout(tHud.shortcutEntered, tHud.shortcutSub, 'cyan');
      soundEngine.playPickup('nitro', false);
    }
    r.onShortcut = proj.onShortcut;

    const overpassElev = this.highwayOverpass
      ? this.highwayOverpass.queryElevation(proj.t, proj.onShortcut)
      : null;
    const curFxPre = Math.sin(r.heading);
    const curFzPre = Math.cos(r.heading);
    const carHalfLen =
      r.spec.id === 'air_blade'
        ? 3.45
        : r.spec.id === 'omega_archon'
        ? 3.25
        : r.spec.id === 'selene_cyber'
        ? 3.12
        : r.spec.id === 'battle_trak'
        ? 3.15
        : r.spec.id === 'havoc_titan'
        ? 2.98
        : 2.65;
    const carHalfW =
      r.spec.id === 'air_blade'
        ? 2.15
        : r.spec.id === 'omega_archon'
        ? 2.02
        : r.spec.id === 'selene_cyber'
        ? 1.78
        : 1.75;
    // Heading-aware OBB extent toward the barrier normal so the front bumper never penetrates guardrails
    const wallDotFwd = Math.abs(curFxPre * proj.sample.nx + curFzPre * proj.sample.nz);
    const wallDotSide = Math.abs(curFzPre * proj.sample.nx - curFxPre * proj.sample.nz);
    const obbHalfExtent = wallDotFwd * carHalfLen + wallDotSide * carHalfW;
    const requiredWallClearance = Math.max(1.5, obbHalfExtent + 0.18 - 1.25);
    const maxLat = overpassElev?.onElevated
      ? Math.max(
          1.5,
          Math.min(
            proj.sample.halfWidth - requiredWallClearance,
            overpassElev.guardrailHalfWidth - Math.max(1.45, obbHalfExtent + 0.18),
          ),
        )
      : Math.max(1.5, proj.sample.halfWidth - requiredWallClearance);
    let scrapeIntensity = 0;
    const latSign = Math.sign(proj.lateral) as -1 | 0 | 1;
    const openForMain = !proj.onShortcut && latSign !== 0 && this.track.isShortcutMouthOpen(proj.t, latSign);
    const openForShortcutReturn =
      proj.onShortcut && latSign !== 0 && this.track.isShortcutMouthOpen(proj.t, (-latSign) as -1 | 1);

    if (Math.abs(proj.lateral) > maxLat && !openForMain && !openForShortcutReturn) {
      const sign = Math.sign(proj.lateral);
      // Pure perpendicular penetration push (preserves continuous longitudinal track position)
      const penetration = Math.abs(proj.lateral) - maxLat;
      const wnx = -proj.sample.nx * sign;
      const wnz = -proj.sample.nz * sign;
      const wtx = proj.sample.tx;
      const wtz = proj.sample.tz;

      r.x += wnx * penetration;
      r.z += wnz * penetration;

      const vnIntoWall = -(r.vx * wnx + r.vz * wnz);
      const vTangent = r.vx * wtx + r.vz * wtz;
      const curSpeed = Math.hypot(r.vx, r.vz);
      const impactRatio = curSpeed > 0.5 ? Math.max(0, vnIntoWall) / curSpeed : 0;

      const curFx = Math.sin(r.heading);
      const curFz = Math.cos(r.heading);
      const curRx = Math.cos(r.heading);
      const curRz = -Math.sin(r.heading);

      // Positive when driver is turning nose away from barrier toward track interior
      const turnTowardTrack = curRx * wnx + curRz * wnz;
      const steerAwayDot = steerIn * revSign * turnTowardTrack;
      // Positive when car nose points into the barrier
      const noseIntoWall = -(curFx * wnx + curFz * wnz);

      if (vnIntoWall > 14 && impactRatio >= 0.78 && r.wallHitCooldown <= 0) {
        // Case 1: High-speed blunt/head-on slam -> single clean rebound + yaw kick + impact SFX
        const bounceOut = Math.max(7.0, vnIntoWall * 0.42);
        const keptTang = vTangent * 0.52;
        r.vx = wtx * keptTang + wnx * bounceOut;
        r.vz = wtz * keptTang + wnz * bounceOut;

        const fwdTangDot = curFx * wtx + curFz * wtz;
        const travelSign = Math.abs(vTangent) > 1.5 ? Math.sign(vTangent) : (fwdTangDot >= 0 ? 1 : -1);
        const slideHeading = Math.atan2(wtx * travelSign, wtz * travelSign);
        let angleDiff = slideHeading - r.heading;
        while (angleDiff > Math.PI) angleDiff -= Math.PI * 2;
        while (angleDiff < -Math.PI) angleDiff += Math.PI * 2;
        r.heading += angleDiff * 0.55;
        r.bodyTiltVel += -sign * 9.5;

        const contactOff = Math.max(1.1, obbHalfExtent - 0.05);
        const contactX = r.x - wnx * contactOff;
        const contactZ = r.z - wnz * contactOff;
        this.emitGuardrailSparks(
          contactX,
          r.y + 0.56,
          contactZ,
          wnx * 16 - r.vx * 0.24,
          wnz * 16 - r.vz * 0.24,
          Math.min(26, 16 + Math.round(vnIntoWall * 0.35)),
          Math.min(1.45, 0.95 + vnIntoWall / 40),
        );

        if (r.isPlayer) {
          this.lensSparkGlint = Math.max(
            this.lensSparkGlint,
            Math.min(1.0, 0.55 + Math.max(0, vnIntoWall) * 0.03),
          );
          const inChopperBlast =
            (this.elapsed >= this.lastExplosiveHitAt && this.elapsed - this.lastExplosiveHitAt < 1.35) ||
            r.damageFlashTimer > 0 ||
            (this.cinematic.isActive &&
              (this.cinematic.mode === 'threat_chase' || this.cinematic.mode === 'allied_strike'));
          if (!inChopperBlast) {
            soundEngine.playGuardrailHit(Math.min(1, vnIntoWall / 24));
            if (vnIntoWall > 20 && Math.hypot(r.vx, r.vz) < 18) {
              soundEngine.playGlassShatter(0, 0, 0.78);
            }
            triggerRumblePreset('hit', Math.min(1.1, 0.35 + vnIntoWall / 30));
          }
          this.shakeIntensity = Math.max(this.shakeIntensity, Math.min(0.65, 0.20 + vnIntoWall / 48));
        }

        if (vnIntoWall > 16 && r.shieldTimer <= 0) {
          const wallDmg = Math.min(14, Math.round((vnIntoWall - 14) * 0.35));
          if (wallDmg > 0) {
            r.hp = Math.max(1, r.hp - wallDmg);
            r.rig.updateHpBar(r.hp / r.maxHp);
            r.damageFlashTimer = 0.22;
            r.damageFlashRed = true;
          }
        }
        r.wallHitCooldown = 0.45;
      } else {
        // Case 2: Smooth Arcade Wall-Slide & Escape (zero ping-pong, zero camera jitter!)
        const slideFriction = Math.exp(-1.1 * dt);
        let slideSpeed = vTangent * slideFriction;

        if (steerAwayDot > 0.05) {
          // Driver is steering away -> assist cleanly off the barrier, never fight steering
          r.heading += Math.sign(turnTowardTrack || 1) * 1.45 * steerAwayDot * dt;
        } else if (noseIntoWall > 0.02) {
          // Nose is angled into the wall -> align smoothly along barrier tangent
          const fwdTangDot = curFx * wtx + curFz * wtz;
          const travelSign = Math.abs(vTangent) > 1.2
            ? Math.sign(vTangent)
            : (Math.abs(fwdTangDot) >= 0.15 ? Math.sign(fwdTangDot) : 1);
          const slideHeading = Math.atan2(wtx * travelSign, wtz * travelSign);
          let angleDiff = slideHeading - r.heading;
          while (angleDiff > Math.PI) angleDiff -= Math.PI * 2;
          while (angleDiff < -Math.PI) angleDiff += Math.PI * 2;
          r.heading += angleDiff * Math.min(1, 5.5 * dt);
        }

        // Prevent dead-on low-speed wedging if throttle is held straight into barrier
        if (Math.abs(slideSpeed) < 6 && accelIn > 0.1 && noseIntoWall > 0.1) {
          const fwdTangDot = curFx * wtx + curFz * wtz;
          const pushSign = Math.abs(fwdTangDot) >= 0.1 ? Math.sign(fwdTangDot) : 1;
          slideSpeed += pushSign * 8 * dt;
        }

        // Clamp inward velocity to 0 and apply tiny non-jerky separation cushion
        const vnOut = vnIntoWall > 0 ? (noseIntoWall > 0.05 && steerAwayDot <= 0 ? 0.85 : 0.25) : Math.max(0, -vnIntoWall);
        r.vx = wtx * slideSpeed + wnx * vnOut;
        r.vz = wtz * slideSpeed + wnz * vnOut;

        if (Math.abs(slideSpeed) > 5 && !r.airborne) {
          scrapeIntensity = Math.min(1, Math.abs(slideSpeed) / 45);
          const contactOff = Math.max(1.05, obbHalfExtent - 0.08);
          const contactX = r.x - wnx * contactOff;
          const contactZ = r.z - wnz * contactOff;
          const sparkCount = Math.max(2, Math.round(2 + scrapeIntensity * 5));
          if (Math.random() < 0.72 + scrapeIntensity * 0.26) {
            this.emitGuardrailSparks(
              contactX,
              r.y + 0.52,
              contactZ,
              -wtx * slideSpeed * 0.36 + wnx * 6.5,
              -wtz * slideSpeed * 0.36 + wnz * 6.5,
              sparkCount,
              0.68 + scrapeIntensity * 0.48,
            );
          }
          if (r.isPlayer && (scrapeIntensity > 0.14 || vnIntoWall > 4.0)) {
            this.lensSparkGlint = Math.max(
              this.lensSparkGlint,
              Math.min(1.0, 0.42 + scrapeIntensity * 0.58),
            );
            const impactBoost = Math.min(0.26, Math.max(0, vnIntoWall - 3.0) * 0.022);
            const scrapeShake = Math.min(0.26, 0.04 + scrapeIntensity * 0.12 + impactBoost);
            this.shakeIntensity = Math.max(this.shakeIntensity, scrapeShake);
          }
        }
      }
    }

    // Wrong-way check + automatic fast recovery after 5 seconds
    const flowDot = (nfx * proj.sample.tx + nfz * proj.sample.tz);
    r.wrongWay = r.isPlayer && flowDot < -0.35 && speed > 5;
    if (r.isPlayer && this.phase === 'playing' && this.finishCamTimer <= 0 && !r.finished) {
      if (this.countdownTimer <= 0 && !this.cinematic.isActive && r.respawnTimer <= 0) {
        const isStuckNow =
          !r.airborne &&
          Math.abs(accelIn) > 0.2 &&
          speed < 3.5 &&
          !isMajorCollapseHold;
        const isOffTrackNow = !proj.onShortcut && Math.abs(proj.lateral) > proj.sample.halfWidth + 4.5;
        const isFlippedNow =
          Math.abs(r.rig.bodyGroup.rotation.z) > 1.1 || Math.abs(r.rig.bodyGroup.rotation.x) > 1.1;

        this.playerStuckTimer = isStuckNow ? this.playerStuckTimer + dt : Math.max(0, this.playerStuckTimer - dt * 2.5);
        this.playerOffTrackTimer = isOffTrackNow
          ? this.playerOffTrackTimer + dt
          : Math.max(0, this.playerOffTrackTimer - dt * 2.5);
        this.playerFlippedTimer = isFlippedNow
          ? this.playerFlippedTimer + dt
          : Math.max(0, this.playerFlippedTimer - dt * 3.0);

        if (this.playerStuckTimer >= 1.5 || this.playerOffTrackTimer >= 1.5 || this.playerFlippedTimer >= 1.5) {
          const reason =
            this.playerFlippedTimer >= 1.5
              ? 'flipped'
              : this.playerOffTrackTimer >= 1.5
                ? 'offtrack'
                : 'stuck';
          this.triggerManualPlayerRecovery(reason);
          return;
        }
      } else {
        this.playerStuckTimer = 0;
        this.playerOffTrackTimer = 0;
        this.playerFlippedTimer = 0;
      }

      if (r.wrongWay) {
        r.wrongWayTimer += dt;
        if (r.wrongWayTimer >= 5.0) {
          r.wrongWayTimer = 0;
          r.wrongWay = false;
          r.respawnTimer = 0.55;
          r.rig.root.visible = false;
          this.spawnSparks(r.x, r.y + 0.9, r.z, 0, 0, 18, 1.0);
          soundEngine.playUiClick();
          const uk = this.saveState.language === 'uk';
          this.triggerCallout(
            uk ? 'ПОВЕРНЕННЯ НА ТРАСУ' : 'RECOVERING TO TRACK',
            uk ? 'Рух проти напрямку траси' : 'Wrong-way auto reset',
            'gold',
          );
          return;
        }
      } else {
        r.wrongWayTimer = Math.max(0, r.wrongWayTimer - dt * 2.0);
      }
    } else if (!r.isPlayer && this.phase === 'playing' && this.finishCamTimer <= 0 && !r.finished && this.countdownTimer <= 0) {
      // Stage-scaled AI wrong-way & wall-stuck recovery:
      // Early-stage rivals recover slowly (can scrape walls or turn backwards briefly);
      // Final Boss recovers almost instantly and never gets stuck slamming walls!
      const aiWrongWay = flowDot < -0.25 && speed > 2.0;
      const aiStuck = speed < 4.5 && !r.airborne;
      const wrongWayLimit = isBossRacer ? 0.65 : aiCompetence >= 0.5 ? 1.4 : 3.8;
      const stuckLimit = isBossRacer ? 0.85 : aiCompetence >= 0.5 ? 1.8 : 4.2;

      r.wrongWayTimer = aiWrongWay ? r.wrongWayTimer + dt : Math.max(0, r.wrongWayTimer - dt * 2.5);
      r.aiStuckTimer = aiStuck ? r.aiStuckTimer + dt : Math.max(0, r.aiStuckTimer - dt * 2.5);

      if (r.wrongWayTimer >= wrongWayLimit || r.aiStuckTimer >= stuckLimit) {
        r.wrongWayTimer = 0;
        r.aiStuckTimer = 0;
        r.spinTimer = 0;
        r.repulseTimer = 0;
        const safeSample = this.track.getSampleAtT((proj.t + 0.008) % 1);
        const recLat = THREE.MathUtils.clamp(
          r.laneOffset * 0.4,
          -safeSample.halfWidth * 0.35,
          safeSample.halfWidth * 0.35,
        );
        const recSpeed = isBossRacer ? 26 : 18;
        r.x = safeSample.x + safeSample.nx * recLat;
        r.z = safeSample.z + safeSample.nz * recLat;
        r.y = safeSample.y + Math.sin(safeSample.bankAngle) * recLat + r.spec.hoverHeight + 0.1;
        r.heading = Math.atan2(safeSample.tx, safeSample.tz);
        r.vx = safeSample.tx * recSpeed;
        r.vz = safeSample.tz * recSpeed;
        r.vy = 0;
        this.spawnSparks(r.x, r.y + 0.6, r.z, 0, 0, 8, 0.7);
      }
    }

    // Exact banked road height beneath car + Elevated Highway Overpass Deck + Road Gap / Collapsing Deck detection
    const clampedLatNow = THREE.MathUtils.clamp(proj.lateral, -proj.sample.halfWidth, proj.sample.halfWidth);
    const baseRoadSurfaceY = proj.sample.y + Math.sin(proj.sample.bankAngle) * clampedLatNow;
    const roadSurfaceY = overpassElev?.onElevated
      ? baseRoadSurfaceY + overpassElev.deckOffsetY
      : baseRoadSurfaceY;
    if (
      overpassElev?.onBoostPad &&
      !r.airborne &&
      r.boostPadCooldown <= 0
    ) {
      r.boostPadCooldown = 0.7;
      const boostedSpeed = Math.max(speed + 18, maxSpeed * 1.24);
      r.vx = nfx * boostedSpeed;
      r.vz = nfz * boostedSpeed;
      r.nitro = Math.min(100, r.nitro + 22);
      if (r.isPlayer) {
        soundEngine.playBoost(r.nitro);
        this.addStrikePoints(14);
        this.shakeIntensity = Math.max(this.shakeIntensity, 0.28);
        if (this.overpassBoostCooldown <= 0 || this.lastOverpassBoostZone !== overpassElev.zoneId) {
          this.lastOverpassBoostZone = overpassElev.zoneId;
          this.overpassBoostCooldown = 6.0;
          const uk = this.saveState.language === 'uk';
          this.triggerCallout(
            uk ? 'НЕБЕСНА ЕСТАКАДА! +22% НІТРО' : 'OVERPASS SKY-DECK! +22% NITRO',
            uk ? 'Прискорення на верхньому мосту' : 'Upper highway deck boost',
            'gold',
          );
        }
      }
    }
    const gapCheck = !proj.onShortcut
      ? this.track.isPointOverPermanentGap(proj.t, proj.lateral, proj.sample.halfWidth)
      : { overGap: false, gap: null, safeLateralSign: 0 };
    const colCheck = this.collapsingTrack
      ? this.collapsingTrack.checkCarInteraction(
          proj.t,
          r.y,
          speed,
          boosting || r.airborne,
          !proj.onShortcut,
          r.isPlayer,
        )
      : { inCollapsedAbyss: false, surfaceOffsetY: 0, justCracked: false, justCollapsed: false, segment: null };

    if (colCheck.justCracked && r.isPlayer) {
      this.shakeIntensity = Math.max(this.shakeIntensity, 0.58);
      if (this.isIceBiome()) {
        soundEngine.playIceCrack(0, 0, 0.92, 0.88);
      } else {
        soundEngine.playBridgeCrack();
      }
      const tHud = getLocale(this.saveState.language).hud;
      this.triggerCallout(tHud.bridgeCracked, undefined, 'red');
    } else if (colCheck.justCollapsed && r.isPlayer) {
      this.shakeIntensity = Math.max(this.shakeIntensity, 0.78);
      const tHud = getLocale(this.saveState.language).hud;
      this.triggerCallout(tHud.bridgeCollapsed, undefined, 'red');
    }

    // Stage 33 prototype: cleanly guide anyone entering the sealed main road onto the fallen Space Station detour
    // without ever shoving cars sideways through closed guardrail meshes!
    if (!proj.onShortcut && r.respawnTimer <= 0) {
      const blocked = this.track.getBlockedMainSegmentAtT(proj.t);
      if (blocked) {
        const sc = this.track.shortcuts.find((s) => s.id === blocked.detourId && s.unlocked !== false);
        const mouthOpen = this.track.isShortcutMouthOpen(proj.t, blocked.redirectSide);
        if (mouthOpen && sc && sc.samples.length > 0) {
          // Near the open mouth: gently guide toward the detour entrance direction
          const targetIdx = Math.min(sc.samples.length - 1, 3);
          const dx = sc.samples[targetIdx].x - r.x;
          const dz = sc.samples[targetIdx].z - r.z;
          const dLen = Math.hypot(dx, dz) || 1;
          r.vx = r.vx * 0.8 + (dx / dLen) * 14;
          r.vz = r.vz * 0.8 + (dz / dLen) * 14;
          if (!r.isPlayer) {
            r.aiShortcutId = sc.id;
            r.aiShortcutTimer = 2.0;
          }
        } else if (sc && sc.samples.length > 0 && proj.t > blocked.tStart + 0.008 && proj.t < blocked.tEnd - 0.008) {
          // Deeply behind the sealed gate where guardrails are closed: place cleanly on the matching detour deck sample
          const span = Math.max(0.001, sc.tExit - sc.tEntry);
          const u = THREE.MathUtils.clamp((proj.t - sc.tEntry) / span, 0.14, 0.82);
          const idx = Math.min(
            Math.max(0, sc.samples.length - 4),
            Math.max(Math.min(3, sc.samples.length - 1), Math.round(u * (sc.samples.length - 1))),
          );
          const dest = sc.samples[idx];
          r.x = dest.x;
          r.z = dest.z;
          r.y = dest.y + r.spec.hoverHeight + 0.2;
          r.vx = dest.tx * Math.max(18, speed * 0.7);
          r.vz = dest.tz * Math.max(18, speed * 0.7);
          r.heading = Math.atan2(dest.tx, dest.tz);
          r.onShortcut = true;
          r.aiShortcutId = sc.id;
          r.aiShortcutTimer = 2.0;
        } else {
          // Right against the blockade wall: bounce cleanly backwards along road tangent (never into side guardrail)
          r.vx = -proj.sample.tx * 12;
          r.vz = -proj.sample.tz * 12;
        }
        if (r.isPlayer) {
          this.spawnSparks(r.x, r.y + 0.6, r.z, -proj.sample.tx * 8, -proj.sample.tz * 8, 8, 0.85);
          const uk = this.saveState.language === 'uk';
          const blockTitle =
            blocked.id === 'boss_rc_overpass'
              ? uk
                ? 'ДОРОГУ ЗАВАЛЕНО БУДИНКОМ!'
                : 'ROAD BLOCKED BY SKYSCRAPER!'
              : blocked.id === 'luna_boss_rc2'
              ? uk
                ? 'ТРАСУ ПЕРЕКРИТО ВЕЖЕЮ!'
                : 'ROAD BLOCKED BY SOLAR RELAY!'
              : blocked.id === 'mars_boss_rc2'
              ? uk
                ? 'ТРАСУ ЗАСИПАНО СКЕЛЕЮ!'
                : 'ROAD BURIED BY BASALT CLIFF!'
              : uk
              ? 'ПРОХІД ПЕРЕКРИТО СТАНЦІЄЮ!'
              : 'ROAD BLOCKED BY STATION!';
          const blockSub =
            blocked.id === 'boss_rc_overpass'
              ? uk
                ? 'Повертай на міст із впалого хмарочоса!'
                : 'Turn onto the fallen skyscraper bridge!'
              : blocked.id === 'luna_boss_rc2'
              ? uk
                ? 'Тримайся об’їзду по сонячному мосту!'
                : 'Take the fallen solar relay bridge!'
              : blocked.id === 'mars_boss_rc2'
              ? uk
                ? 'Звертай на базальтовий міст над лавою!'
                : 'Take the basalt magma cliff bridge!'
              : uk
              ? 'Тримайся об’їзду через відсік станції!'
              : 'Take the station hull detour!';
          this.triggerCallout(blockTitle, blockSub, 'red');
        }
      }
    }

    const overAbyss = gapCheck.overGap || colCheck.inCollapsedAbyss;
    if (overAbyss) {
      r.fallenIntoAbyss = true;
    }
    const isGasOrVoidWorld = this.planet.biomeTheme === 'kronos';
    const rawTerrainFloor =
      overAbyss || r.fallenIntoAbyss
        ? this.track.getTerrainHeightAt(r.x, r.z)
        : roadSurfaceY - 30;
    const solidAbyssFloorY = isGasOrVoidWorld
      ? roadSurfaceY - 30
      : Math.max(roadSurfaceY - 52, Math.min(roadSurfaceY - 8, rawTerrainFloor));
    const groundY = overAbyss
      ? solidAbyssFloorY
      : roadSurfaceY + colCheck.surfaceOffsetY + r.spec.hoverHeight;

    const triggerAbyssImpact = (impactX: number, impactY: number, impactZ: number, cameraFocusY: number): void => {
      if (r.abyssFallTriggered) return;
      r.abyssFallTriggered = true;
      r.fallenIntoAbyss = false;
      r.vx *= 0.12;
      r.vz *= 0.12;
      r.vy = 0;
      r.rig.root.visible = false;
      // TODO [FUTURE_WATER_BIOME]: Plays deep water plunge/submerge instead of fire explosion when planet is a water/coastal biome.
      if (this.isWaterBiome()) {
        const camEls = this.camera.matrixWorld.elements;
        const dx = impactX - this.camera.position.x;
        const dz = impactZ - this.camera.position.z;
        const dist = Math.hypot(dx, dz);
        const pan = dist > 0.5 ? (dx * camEls[0] + dz * camEls[2]) / dist : 0;
        soundEngine.playWaterPlunge(pan, dist, r.isPlayer ? 0.85 : 0.72, r.isPlayer ? 1.0 : 0.96);
      } else {
        this.spawnExplosion(impactX, impactY, impactZ, 38, 1.4, 'car');
      }
      if (r.isPlayer) {
        this.playerWrecks += 1;
        if (this.phase === 'playing' && this.finishCamTimer <= 0 && !r.finished) {
          r.respawnTimer = 99;
          const tHud = getLocale(this.saveState.language).hud;
          this.triggerCallout(tHud.abyssFallCaption, undefined, 'red');
          _abyssImpactPos.set(impactX, cameraFocusY, impactZ);
          this.cinematic.playAbyssFallSequence(
            _abyssImpactPos,
            tHud.abyssFallCaption,
            () => {
              r.respawnTimer = 0.01;
            },
          );
        } else {
          r.respawnTimer = 1.6;
        }
      } else {
        r.respawnTimer = 2.4;
      }
    };

    const snapDownTol = !r.airborne && !overAbyss && r.vy <= 0.5 ? Math.max(2.6, speed * dt * 3.5) : 0.25;
    if (overAbyss || r.fallenIntoAbyss || r.y > groundY + snapDownTol || r.vy > 0.5) {
      const prevY = r.y;
      r.airborne = true;
      r.airTime += dt;
      r.vy -= 30 * this.planet.gravityScale * dt;
      r.y += r.vy * dt;

      // Realistic nose-dive tumble torque when dropping below the road deck
      if (r.fallenIntoAbyss || overAbyss) {
        const diveTarget = THREE.MathUtils.clamp(-r.vy * 0.018, -0.1, 0.58);
        r.airPitchOffset = THREE.MathUtils.damp(r.airPitchOffset, diveTarget, 4.5, dt);
      }

      const underCeil = this.highwayOverpass?.queryUnderpassCeiling(proj.t, proj.onShortcut);
      if (underCeil?.inUnderpass && r.y < underCeil.ceilingY + 2.5 && r.y + 1.8 > underCeil.ceilingY && r.vy > 0) {
        r.y = underCeil.ceilingY - 1.8;
        r.vy = -2.5;
        this.spawnSparks(r.x, underCeil.ceilingY - 0.15, r.z, -nfx * 6, -nfz * 6, 8, 0.7);
      }

      // Physical roadbed thickness (2.2m) + swept segment catch (prevY -> r.y) to eliminate high-speed landing tunneling
      const deckCatchY = roadSurfaceY - 2.2;
      const sweptDeckCatch = !overAbyss && prevY >= deckCatchY && r.y <= groundY;

      // Case A: Car genuinely arrived BELOW the oncoming deck lip and slammed into its solid concrete abutment face
      if (r.fallenIntoAbyss && !overAbyss && !r.abyssFallTriggered && !sweptDeckCatch && r.y < deckCatchY) {
        const clampedY = Math.max(solidAbyssFloorY + 0.5, r.y);
        triggerAbyssImpact(r.x, clampedY, r.z, Math.max(roadSurfaceY - 18, clampedY));
        return;
      }

      // Case B (solid planets): Hit actual solid terrain floor underneath (clamped so car never goes below mesh).
      // Case C (gas giant Kronos): Drop cleanly past orbital deck silhouette into consistent cloud abyss level.
      if (overAbyss && !r.abyssFallTriggered && r.y <= solidAbyssFloorY + 0.75) {
        const impactY = isGasOrVoidWorld ? roadSurfaceY - 30 : solidAbyssFloorY + 0.45;
        r.y = Math.max(impactY, r.y);
        const focusY = Math.max(roadSurfaceY - 24, impactY);
        triggerAbyssImpact(r.x, impactY, r.z, focusY);
        return;
      }

      // Safety net: prevent any stray extreme physics impulse from plunging infinitely under world terrain
      if (!overAbyss && !r.abyssFallTriggered && r.y < solidAbyssFloorY - 2.0) {
        const safeFloorY = solidAbyssFloorY + 0.45;
        r.y = safeFloorY;
        triggerAbyssImpact(r.x, safeFloorY, r.z, Math.max(roadSurfaceY - 24, safeFloorY));
        return;
      }

      if (!overAbyss && !r.fallenIntoAbyss && r.y <= groundY) {
        r.y = groundY;
        const impactVy = -r.vy;
        if (r.airTime > 0.24 && impactVy > 9.5) {
          // Suspension compression + underbody sparks only on real jumps, never downhill road-hugging!
          r.suspVelY -= Math.min(8.5, impactVy * 0.36);
          this.spawnSparks(r.x, groundY + 0.25, r.z, -nfx * 10, -nfz * 10, 12, 0.95);
          if (r.isPlayer) {
            soundEngine.playLand(impactVy);
            triggerRumblePreset('land', Math.min(1.2, impactVy / 16));
            this.shakeIntensity = Math.max(this.shakeIntensity, Math.min(0.65, 0.22 + impactVy * 0.02));
          }
        }
        // Check Perfect 4-Wheel Landing bonus after meaningful jump
        if (r.airTime > 0.55 && Math.abs(r.airPitchOffset) < 0.22 && r.isPlayer) {
          const boostSpd = Math.max(speed + 12, maxSpeed * 1.18);
          r.vx = nfx * boostSpd;
          r.vz = nfz * boostSpd;
          r.nitro = Math.min(100, r.nitro + 18);
          this.cash += 50;
          this.raceEarnings += 50;
          this.addStrikePoints(14);
          const uk = this.saveState.language === 'uk';
          this.triggerCallout(
            uk ? 'ІДЕАЛЬНЕ ПРИЗЕМЛЕННЯ! +$50' : 'PERFECT LANDING! +$50',
            uk ? '+18% Нітро та ривок швидкості' : '+18% Nitro & Speed Surge',
            'emerald',
          );
        }
        r.vy = 0;
        r.airborne = false;
        r.airTime = 0;
        r.airPitchOffset = 0;
        r.fallenIntoAbyss = false;
      } else if (r.fallenIntoAbyss && sweptDeckCatch) {
        // Swept catch: cleared the gap lip safely onto the thick 2.2m oncoming road deck (zero tunneling!)
        r.y = groundY;
        const impactVy = -r.vy;
        if (r.airTime > 0.24 && impactVy > 9.5) {
          r.suspVelY -= Math.min(8.5, impactVy * 0.36);
          this.spawnSparks(r.x, groundY + 0.25, r.z, -nfx * 10, -nfz * 10, 12, 0.95);
          if (r.isPlayer) {
            soundEngine.playLand(impactVy);
            triggerRumblePreset('land', Math.min(1.2, impactVy / 16));
            this.shakeIntensity = Math.max(this.shakeIntensity, Math.min(0.65, 0.22 + impactVy * 0.02));
          }
        }
        r.vy = 0;
        r.airborne = false;
        r.airTime = 0;
        r.airPitchOffset = 0;
        r.fallenIntoAbyss = false;
      }
    } else {
      r.y = groundY;
      r.vy = 0;
      r.airborne = false;
      r.airTime = 0;
      r.fallenIntoAbyss = false;
      r.airPitchOffset = THREE.MathUtils.damp(r.airPitchOffset, 0, 12, dt);
    }

    // Jump Ramps & Broken Bridge Launch Lips
    if (r.rampCooldown <= 0 && speed > 14) {
      for (let i = 0; i < this.track.ramps.length; i++) {
        const ramp = this.track.ramps[i];
        const canTrigger = ramp.isGapLauncher ? !r.airborne || r.vy < 8 : !r.airborne;
        if (!canTrigger) continue;
        const tWindow = ramp.isGapLauncher
          ? Math.max(0.005, 16 / Math.max(1000, this.track.totalLength))
          : 0.0045;
        const hitRamp = ramp.halfWidth
          ? !proj.onShortcut &&
            Math.hypot(r.x - ramp.x, r.z - ramp.z) < ramp.halfWidth + 2.6 &&
            Math.abs(((proj.t - ramp.t + 1.5) % 1) - 0.5) < tWindow &&
            Math.abs(r.y - ramp.y) < 4.8
          : Math.hypot(r.x - ramp.x, r.z - ramp.z) < 5.6 && Math.abs(r.y - ramp.y) < 3.8;
        if (hitRamp) {
          r.rampCooldown = 1.05;
          if (ramp.isGapLauncher) {
            // Exact gravity-compensated ballistic arc so every gap is cleanly clearable on any planet
            const g = 30 * this.planet.gravityScale;
            const fwdSpeed = Math.max(speed + 16, maxSpeed * 0.94);
            const gapDist = Math.max(30, ramp.gapLength ?? 62);
            const hDelta = ramp.gapHeightDelta ?? 0;
            const flightTime = (gapDist * 1.24) / fwdSpeed;
            const neededVy = 0.5 * g * flightTime + Math.max(0, hDelta) / Math.max(0.4, flightTime) + 4.5;
            r.vy = THREE.MathUtils.clamp(neededVy, 22, 48);
            const boostAdd = Math.max(12, maxSpeed * 0.94 - speed);
            r.vx += ramp.tx * boostAdd;
            r.vz += ramp.tz * boostAdd;
          } else {
            r.vy = 16.5 + speed * 0.17;
            r.vx += ramp.tx * 10;
            r.vz += ramp.tz * 10;
          }
          r.airborne = true;
          if (r.isPlayer) {
            soundEngine.playJump();
            this.cash += 35;
            this.raceEarnings += 35;
            this.addStrikePoints(20);
            const uk = this.saveState.language === 'uk';
            this.triggerCallout(
              uk ? 'ПОЛІТ! +$35' : 'AIRBORNE! +$35',
              uk ? 'Стрибок із мегатрампліну' : 'Mega ramp launch',
              'cyan',
            );
          }
          break;
        }
      }
    }

    // Boost Pads (forward acceleration burst along pad direction)
    if (!r.airborne && r.boostPadCooldown <= 0) {
      for (let i = 0; i < this.track.boostPads.length; i++) {
        const bp = this.track.boostPads[i];
        if (Math.hypot(r.x - bp.x, r.z - bp.z) < 4.5 && Math.abs(r.y - bp.y) < 3.2) {
          r.boostPadCooldown = 0.45;
          const boostedSpeed = Math.max(speed + 18, maxSpeed * 1.24);
          r.vx = nfx * boostedSpeed;
          r.vz = nfz * boostedSpeed;
          r.nitro = Math.min(100, r.nitro + 24);
          if (r.isPlayer) {
            soundEngine.playBoost(r.nitro);
            this.addStrikePoints(10);
            this.shakeIntensity = Math.max(this.shakeIntensity, 0.25);
          }
          break;
        }
      }
    }

    // Repulsor Knockback Strips (knocks careless cars back several meters; bypassed during allied cutscene autopilot)
    // Hard AI caps under the hood:
    // - Boss: a priori avoids arrows; if somehow forced onto one, max 1 knockback per race, then escapes cleanly forever
    // - Mid/late rivals after first 7 maps (stageOrder > 7): max 2 knockbacks per race, then escape cleanly forever
    // - Early rivals (stageOrder <= 7): unrestricted
    if (!r.airborne && r.repulseTimer <= 0 && r.shieldTimer <= 0 && !isAlliedChopperAutopilot) {
      const maxAllowedRepulsorHits = r.isPlayer
        ? Infinity
        : isBossRacer
        ? 1
        : stageOrder > 7
        ? 2
        : Infinity;

      for (let i = 0; i < this.track.repulsorStrips.length; i++) {
        const rs = this.track.repulsorStrips[i];
        if (Math.hypot(r.x - rs.x, r.z - rs.z) < 3.6 && Math.abs(r.y - rs.y) < 3.2) {
          const rsLat = (rs.x - proj.sample.x) * proj.sample.nx + (rs.z - proj.sample.z) * proj.sample.nz;
          const escapeSign = rsLat >= 0 ? -1 : 1;
          const safeEscapeLat = escapeSign * Math.min(Math.max(2.6, proj.sample.halfWidth - 2.6), proj.sample.halfWidth * 0.66);

          if (!r.isPlayer && r.aiRepulsorHits >= maxAllowedRepulsorHits) {
            // Hit cap already reached — cleanly bypass & slide around the strip forward
            r.laneOffset = safeEscapeLat;
            r.x += proj.sample.nx * escapeSign * 0.45;
            r.z += proj.sample.nz * escapeSign * 0.45;
            const passSpeed = Math.max(speed, isBossRacer ? 26 : 20);
            r.vx = proj.sample.tx * passSpeed;
            r.vz = proj.sample.tz * passSpeed;
            break;
          }

          if (!r.isPlayer) {
            r.aiRepulsorHits += 1;
            if (isBossRacer || stageOrder > 7) {
              r.laneOffset = safeEscapeLat;
            }
          }

          if (isBossRacer) {
            r.repulseTimer = 0.34;
            r.vx = -rs.tx * 20 + proj.sample.nx * escapeSign * 14;
            r.vz = -rs.tz * 20 + proj.sample.nz * escapeSign * 14;
            r.vy = 4.0;
          } else if (!r.isPlayer && stageOrder > 7) {
            r.repulseTimer = 0.42;
            r.vx = -rs.tx * 26 + proj.sample.nx * escapeSign * 12;
            r.vz = -rs.tz * 26 + proj.sample.nz * escapeSign * 12;
            r.vy = 4.8;
          } else {
            r.repulseTimer = 0.55;
            r.vx = -rs.tx * 36;
            r.vz = -rs.tz * 36;
            r.vy = 6.2;
          }
          r.airborne = true;
          if (r.isPlayer) {
            soundEngine.playRepulsorStrip();
            this.shakeIntensity = 0.72;
            const uk = this.saveState.language === 'uk';
            this.triggerCallout(
              uk ? 'ІМПУЛЬСНИЙ УДАР!' : 'REPULSOR BLAST!',
              uk ? 'Відкинуто назад!' : 'Knocked backwards!',
              'red',
            );
          }
          break;
        }
      }
    }

    // Oil Slicks (hovercraft Air Blade glides over oil; allied cutscene autopilot actively dodges & stabilizes)
    if (!r.airborne && r.spinTimer <= 0 && r.shieldTimer <= 0 && r.spec.hoverHeight === 0 && !isAlliedChopperAutopilot) {
      for (let i = 0; i < this.track.hazards.length; i++) {
        const h = this.track.hazards[i];
        if (Math.hypot(r.x - h.x, r.z - h.z) < 2.8 && Math.abs(r.y - h.y) < 3.0) {
          r.spinTimer = 0.65;
          r.vx *= 0.62;
          r.vz *= 0.62;
          if (r.isPlayer) {
            soundEngine.playOilSlip();
            const uk = this.saveState.language === 'uk';
            this.triggerCallout(
              uk ? 'МАСЛЯНА ПЛЯМА!' : 'OIL SLICK!',
              uk ? 'Втрата зчеплення!' : 'Spinout!',
              'red',
            );
          }
          break;
        }
      }
    }

    // Pickups
    for (let i = 0; i < this.track.pickups.length; i++) {
      const pk = this.track.pickups[i];
      if (pk.respawnTimer > 0) continue;
      if (Math.hypot(r.x - pk.x, r.z - pk.z) < 3.4) {
        pk.respawnTimer = 8.0;
        pk.mesh.visible = false;
        if (pk.kind === 'ammo') {
          r.rockets = Math.min(r.maxRockets, r.rockets + 3);
          r.mines = Math.min(r.maxMines, r.mines + 2);
          r.empCharge = Math.min(100, r.empCharge + 40);
          if (r.isPlayer) {
            soundEngine.playPickup('ammo');
            this.addStrikePoints(14);
            const uk = this.saveState.language === 'uk';
            this.triggerCallout(
              uk ? 'БОЄЗАПАС ПОПОВНЕНО' : 'WEAPONS RELOADED',
              uk ? '+3 Ракети · +2 Пастки · +40% EMP' : '+3 Rockets · +2 Traps · +40% EMP',
              'gold',
            );
          }
        } else if (pk.kind === 'repair') {
          r.hp = Math.min(r.maxHp, r.hp + 45);
          r.rig.updateHpBar(r.hp / r.maxHp);
          if (r.isPlayer) {
            soundEngine.playPickup('repair');
            this.addStrikePoints(14);
            const uk = this.saveState.language === 'uk';
            this.triggerCallout(
              uk ? 'БРОНЮ ВІДНОВЛЕНО' : 'ARMOR RESTORED',
              uk ? '+45 міцності корпусу' : '+45 Hull HP',
              'emerald',
            );
          }
        } else if (pk.kind === 'nitro') {
          r.nitro = Math.min(100, r.nitro + 55);
          if (r.isPlayer) {
            soundEngine.playPickup('nitro');
            this.addStrikePoints(14);
            const uk = this.saveState.language === 'uk';
            this.triggerCallout(
              uk ? 'НІТРО-ЯЧЕЙКА +55%' : 'NITRO CELL +55%',
              uk ? 'Форсаж заряджено!' : 'Afterburners supercharged!',
              'cyan',
            );
          }
        } else {
          if (r.isPlayer) {
            this.cash += 120;
            this.raceEarnings += 120;
            soundEngine.playPickup('cash');
            this.addStrikePoints(16);
            const uk = this.saveState.language === 'uk';
            this.triggerCallout(
              uk ? 'ЯЩИК З КЕШЕМ +$120' : 'CASH CRATE +$120',
              uk ? 'Трасовий бонус зібрано' : 'Track bonus collected',
              'gold',
            );
          }
        }
      }
    }

    // Destructible Explosive Barrels (Ramming)
    for (let i = 0; i < this.track.destructibles.length; i++) {
      const d = this.track.destructibles[i];
      if (d.respawnTimer > 0) continue;
      if (Math.hypot(r.x - d.x, r.z - d.z) < 3.35 && Math.abs(r.y - d.y) < 2.6) {
        this.detonateBarrel(d, r.id);
      }
    }

    // Timed Thermal Geyser Hazards (Living Track)
    if (r.isPlayer && this.phase === 'playing' && this.track.timedHazards.length > 0) {
      let bestDistSq = 48 * 48;
      let bestTh: (typeof this.track.timedHazards)[number] | null = null;
      for (let i = 0; i < this.track.timedHazards.length; i++) {
        const th = this.track.timedHazards[i];
        if (!th.active || Math.abs(r.y - th.y) > 12) continue;
        const dx = th.x - r.x;
        const dz = th.z - r.z;
        const dSq = dx * dx + dz * dz;
        if (dSq < bestDistSq) {
          bestDistSq = dSq;
          bestTh = th;
        }
      }
      if (bestTh) {
        const camEls = this.camera.matrixWorld.elements;
        const dx = bestTh.x - this.camera.position.x;
        const dz = bestTh.z - this.camera.position.z;
        const camDist = Math.hypot(dx, dz);
        const pan = camDist > 0.5 ? (dx * camEls[0] + dz * camEls[2]) / camDist : 0;
        soundEngine.playThermalPortal('ignite', pan, Math.sqrt(bestDistSq));
      }
    }

    if (!r.airborne && r.thermalCooldown <= 0 && r.shieldTimer <= 0 && !isAlliedChopperAutopilot) {
      for (let i = 0; i < this.track.timedHazards.length; i++) {
        const th = this.track.timedHazards[i];
        if (!th.active) continue;
        if (Math.hypot(r.x - th.x, r.z - th.z) < 2.75 && Math.abs(r.y - th.y) < 3.0) {
          r.thermalCooldown = 1.2;
          r.vy = 8.8;
          r.airborne = true;
          this.spawnSparks(r.x, r.y + 0.5, r.z, -nfx * 8, -nfz * 8, 14, 1.1);
          this.applyDamage(r, 20, 'track_hazard', 0, 0, false);
          if (r.isPlayer) {
            soundEngine.playThermalPortal('hit', 0, 0);
            const uk = this.saveState.language === 'uk';
            this.triggerCallout(
              uk ? 'ТЕРМАЛЬНИЙ ГЕЙЗЕР!' : 'THERMAL GEYSER HIT!',
              uk ? 'Проскакуй виверження на нітро!' : 'Time your boost past eruptions!',
              'red',
            );
          }
          break;
        }
      }
    }

    // Lap Progress
    const prevT = r.lastT;
    const currT = proj.t;
    let deltaT = currT - prevT;
    if (deltaT < -0.5) {
      deltaT += 1;
      r.lap += 1;
      if (r.isPlayer && r.lap > 1 && r.lap <= this.planet.laps) {
        const isFinal = r.lap === this.planet.laps;
        const uk = this.saveState.language === 'uk';
        soundEngine.playPickup('lap', isFinal);
        this.addStrikePoints(22);
        this.triggerCallout(
          isFinal
            ? uk
              ? 'ФІНАЛЬНЕ КОЛО! ПОВНИЙ ГАЗ!'
              : 'FINAL LAP! ALL OUT!'
            : uk
            ? `КОЛО ${r.lap} / ${this.planet.laps}`
            : `LAP ${r.lap} / ${this.planet.laps}`,
          isFinal ? (uk ? 'Тисни на максимум до фінішу!' : 'Full throttle to the finish!') : undefined,
          'gold',
          isFinal
            ? uk
              ? 'Фінальне коло! Повний вперед!'
              : 'Final lap! Go all out!'
            : uk
            ? `Коло ${r.lap}!`
            : `Lap ${r.lap}!`,
          isFinal,
        );
      }
      if (r.lap > this.planet.laps) {
        r.finished = true;
      }
    } else if (deltaT > 0.5) {
      deltaT -= 1;
      r.lap -= 1;
    }
    r.lastT = currT;
    r.totalProgress += deltaT;

    // Visual Chassis Suspension driven by dynamic weight transfer & per-class spring/damper profile
    const targetSuspPitch = r.airborne
      ? r.airPitchOffset
      : (tx.weightLong * 0.088 + (boosting ? -0.042 : 0)) * handling.pitchDiveGain;
    r.suspPitchVel +=
      ((targetSuspPitch - r.suspPitch) * handling.pitchStiffness - r.suspPitchVel * handling.pitchDamping) * dt;
    r.suspPitch = THREE.MathUtils.clamp(r.suspPitch + r.suspPitchVel * dt, -0.45, 0.45);

    r.suspVelY += (-r.suspY * 145 - r.suspVelY * 12) * dt;
    r.suspY = THREE.MathUtils.clamp(r.suspY + r.suspVelY * dt, -0.34, 0.24);

    // Visual Pitch, Bank Roll, Wheels, Thrusters
    const overpassPitchOffset = overpassElev?.onElevated ? -Math.atan(overpassElev.pitchSlope) : 0;
    const targetPitch = r.airborne
      ? THREE.MathUtils.clamp(-r.vy * 0.032, -0.42, 0.36)
      : THREE.MathUtils.clamp(
          -Math.asin(THREE.MathUtils.clamp(proj.sample.ty, -0.55, 0.55)) + overpassPitchOffset,
          -0.6,
          0.6,
        );
    r.pitch = THREE.MathUtils.damp(r.pitch, targetPitch, 10, dt);

    const targetBank = r.airborne ? 0 : proj.sample.bankAngle;
    r.bankRoll = THREE.MathUtils.damp(r.bankRoll, targetBank, 9, dt);

    const hoverPhase = (r.id.charCodeAt(r.id.length - 1) || 0) * 1.37;
    const bob =
      r.spec.hoverHeight > 0
        ? Math.sin(this.elapsed * 2.8 + hoverPhase) * 0.085
        : 0;
    r.rig.root.position.set(r.x, r.y + bob, r.z);
    r.rig.root.rotation.y = r.heading;

    const turnLean = THREE.MathUtils.clamp(tx.weightLat * 0.115 * handling.bodyRollGain, -0.22, 0.22);
    // Spring-damped collision suspension roll (bodyTilt) tuned per car class
    r.bodyTiltVel += (-r.bodyTilt * handling.rollStiffness - r.bodyTiltVel * handling.rollDamping) * dt;
    r.bodyTilt = THREE.MathUtils.clamp(r.bodyTilt + r.bodyTiltVel * dt, -0.34, 0.34);

    r.rig.bodyGroup.position.set(0, r.suspY, 0);
    r.rig.bodyGroup.rotation.x = r.pitch + r.suspPitch;
    r.rig.bodyGroup.rotation.y = 0;
    r.rig.bodyGroup.rotation.z = -r.bankRoll + turnLean + r.bodyTilt;
    const isDecelerating = !r.airborne && forwardVel > 2.0 && txOut.decelForce < -8.0;
    const isBrakeInput =
      r.isPlayer &&
      (this.keysHeld.has('KeyS') ||
        this.keysHeld.has('ArrowDown') ||
        this.keysHeld.has('Space') ||
        driftHeld ||
        accelIn < -0.15);
    r.rig.updateBrakeLights?.(isBrakeInput || isDecelerating || (isDrifting && forwardVel > 4.0), dt);
    const squashScaleY = r.squashTimer > 0 ? 0.56 + (1 - r.squashTimer / 0.45) * 0.44 : 1.0;
    r.rig.bodyGroup.scale.set(1, squashScaleY, 1);
    r.rig.setDamageFlash(r.damageFlashTimer / 0.22, r.damageFlashRed);

    r.steerAngle = THREE.MathUtils.damp(r.steerAngle, tx.steerCurrent * 0.45, 14, dt);
    r.rig.frontWheels.forEach((fw) => {
      fw.rotation.y = r.steerAngle;
    });
    r.wheelSpin += newForward * dt * 1.8;
    r.rig.allWheelSpinners.forEach((w) => {
      w.rotation.x = r.wheelSpin;
    });
    r.rig.setWheelSpinBlur?.(Math.min(1, Math.abs(newForward) / 36));
    const hoverSpeedRatio = Math.min(1, Math.abs(newForward) / Math.max(1, maxSpeed));
    const hoverThrust =
      1.0 +
      hoverSpeedRatio * 0.22 +
      (boosting ? 0.28 : 0) +
      (r.airborne || r.jumpJetTimer > 0 ? 0.32 : 0);
    r.rig.setHoverThrust?.(hoverThrust);
    r.rig.onAnimate?.(dt, this.elapsed, r.steerAngle);
    if (r.isPlayer) {
      const liveSpd = Math.hypot(r.vx, r.vz);
      r.rig.updateCockpitTelemetry(
        THREE.MathUtils.clamp(liveSpd / Math.max(1, maxSpeed), 0, 1.35),
        tx.rpmRatio,
        r.nitro / 100,
        r.steerAngle,
      );
    }

    // Exhaust Flame Style (Mini-Turbo -> Drift Tier 2 Red -> Drift Tier 1 Blue -> Nitro)
    const driftTier = isDrifting && r.driftCharge >= 1.45 ? 2 : isDrifting && r.driftCharge >= 0.45 ? 1 : 0;
    if (miniTurboActive) {
      r.rig.setFlameStyle('miniTurbo', this.elapsed);
    } else if (driftTier === 2 && !boosting) {
      r.rig.setFlameStyle('drift2', this.elapsed);
    } else if (driftTier === 1 && !boosting) {
      r.rig.setFlameStyle('drift1', this.elapsed);
    } else {
      r.rig.setFlameStyle('nitro', this.elapsed);
    }

    const showFlames = boosting || driftTier > 0;
    r.rig.nitroFlames.forEach((fl, idx) => {
      fl.visible = showFlames;
      if (showFlames) {
        const baseRad = typeof fl.userData.baseRadiusScale === 'number' ? fl.userData.baseRadiusScale : 1.0;
        const pulse = 0.5 + 0.5 * Math.sin(this.elapsed * 46 + idx * 2.1);
        const len = boosting
          ? (miniTurboActive ? 2.1 : 1.82) + pulse * 0.42 + Math.random() * 0.22
          : driftTier === 2
          ? 1.15 + pulse * 0.25
          : 0.72 + pulse * 0.14;
        const rad = boosting ? baseRad * (0.94 + pulse * 0.14) : baseRad * 0.78;
        fl.scale.set(rad, rad, len);
      }
    });
    r.rig.jumpJets.forEach((jet) => {
      jet.visible = r.jumpJetTimer > 0;
    });

    // Subtle supersonic additive exhaust embers (replaces oversized opaque yellow blobs)
    if (boosting && Math.random() < 0.42) {
      const hSin = Math.sin(r.heading);
      const hCos = Math.cos(r.heading);
      const isVerticalStack = Boolean(r.rig.root.userData.isVerticalExhaust ?? r.spec.id === 'battle_trak');
      for (let ei = 0; ei < r.rig.exhaustOffsets.length; ei++) {
        const off = r.rig.exhaustOffsets[ei];
        const zOff = isVerticalStack ? off.z : off.z - 0.8;
        const px = r.x + hCos * off.x + hSin * zOff;
        const py = r.y + off.y + (isVerticalStack ? 0.45 : 0);
        const pz = r.z - hSin * off.x + hCos * zOff;
        const s = this.sparkPool[this.sparkCursor];
        this.sparkCursor = (this.sparkCursor + 1) % MAX_GUARDRAIL_SPARKS;
        s.active = true;
        s.x = px + (Math.random() - 0.5) * 0.16;
        s.y = py + (Math.random() - 0.5) * 0.12;
        s.z = pz + (Math.random() - 0.5) * 0.16;
        s.vx = -hSin * (isVerticalStack ? 4 : 18) + (Math.random() - 0.5) * 2.4;
        s.vy = isVerticalStack ? 8 + Math.random() * 3 : (Math.random() - 0.35) * 1.4;
        s.vz = -hCos * (isVerticalStack ? 4 : 18) + (Math.random() - 0.5) * 2.4;
        s.maxLife = 0.14 + Math.random() * 0.12;
        s.life = s.maxLife;
        if (Math.random() < 0.32) {
          // Subtle ionized amber tip ember
          s.r = 1.0;
          s.g = 0.56;
          s.b = 0.16;
        } else {
          // Crisp electric blue-cyan core ember
          s.r = 0.32;
          s.g = 0.78;
          s.b = 1.0;
        }
      }
    }

    // Continuous AAA Skidmarks (drifting + hard brake lockup) & Thick Drift Tire Smoke
    const isHardBraking = !r.airborne && accelIn < -0.55 && speed > 22;
    if ((isDrifting || isHardBraking) && r.skidCooldown <= 0 && r.spec.hoverHeight === 0) {
      r.skidCooldown = 0.028;
      const slipPower = isDrifting
        ? THREE.MathUtils.clamp(0.75 + Math.abs(lateralVel) / 18, 0.75, 1.35)
        : THREE.MathUtils.clamp(0.65 + (speed - 22) / 55, 0.65, 1.05);
      this.spawnSkidmarkPair(r, roadSurfaceY, targetPitch, targetBank, slipPower);
    }
    if (isDrifting) {
      if (Math.random() < 0.86) {
        const c =
          this.planet.id === 'drakonis' || this.planet.id === 'cryo_spire'
            ? 0.92
            : this.planet.id === 'chem_vi' || this.planet.id === 'rust_gorge'
            ? 0.85
            : 0.72;
        this.spawnParticle(
          r.x - nfx * 1.6 + (Math.random() - 0.5) * 1.6,
          r.y + 0.35,
          r.z - nfz * 1.6 + (Math.random() - 0.5) * 1.6,
          -nfx * 4 + (Math.random() - 0.5) * 3.5,
          2.6 + Math.random() * 2.2,
          -nfz * 4 + (Math.random() - 0.5) * 3.5,
          0.52,
          driftTier === 2 ? 1.0 : c,
          driftTier === 2 ? 0.55 : c * 0.9,
          driftTier === 2 ? 0.2 : c * 0.82,
        );
      }
    }

    if (r.empSlowTimer > 0 && Math.random() < 0.55) {
      this.spawnParticle(
        r.x + (Math.random() - 0.5) * 1.6,
        r.y + 0.9,
        r.z + (Math.random() - 0.5) * 1.6,
        (Math.random() - 0.5) * 4,
        3.5 + Math.random() * 3,
        (Math.random() - 0.5) * 4,
        0.24,
        0.2,
        0.85,
        1.0,
      );
    }

    if (r.hp < r.maxHp * 0.4 && Math.random() < 0.45) {
      this.spawnParticle(
        r.x,
        r.y + 1.1,
        r.z,
        (Math.random() - 0.5) * 2,
        3.5 + Math.random() * 2,
        (Math.random() - 0.5) * 2,
        0.55,
        0.22,
        0.22,
        0.25,
      );
    }

    const gravelSurfaceFactor = this.getGravelSurfaceFactor(proj.lateral, proj.sample.halfWidth);
    const hoverGravelScale = r.spec.hoverHeight > 0 ? 0.3 : 1.0;
    const speedIntensity = THREE.MathUtils.clamp(0.58 + (speed / Math.max(25, maxSpeed)) * 0.72, 0.45, 1.32);

    if (r.isPlayer) {
      if (isDrifting) {
        this.addStrikePoints(14 * dt);
        if (!r.airborne && r.gravelSkidCooldown <= 0) {
          soundEngine.playGravelSkid({
            isPlayer: true,
            pan: 0,
            distance: 0,
            intensity: speedIntensity * hoverGravelScale,
            surfaceFactor: gravelSurfaceFactor,
          });
          r.gravelSkidCooldown = 0.68 + Math.random() * 0.32;
        }
      }
      const audioNitroPct = miniTurboActive ? Math.max(r.nitro, 100) : r.nitro;
      // Low-to-mid speed gravel rolling layer peaks in slow corners, starts, shoulders & sharp steering bites
      const lowSpeedEnv =
        speed <= 2.5
          ? 0
          : speed < 10
            ? (speed - 2.5) / 7.5
            : speed <= 34
              ? 1.0
              : Math.max(0.18, 1.0 - (speed - 34) / 48);
      const turnBite = speed > 6 ? Math.min(1, Math.abs(steerIn) * 1.15) * 0.58 : 0;
      const gravelDriveAmount =
        r.airborne || r.respawnTimer > 0
          ? 0
          : Math.min(1, gravelSurfaceFactor * hoverGravelScale * Math.max(lowSpeedEnv, isDrifting ? 0.65 : turnBite));
      const gravelDriftAmount = r.airborne ? 0 : gravelSurfaceFactor * hoverGravelScale;
      soundEngine.updateEngine(
        true,
        tx.rpmRatio,
        boosting,
        r.airborne,
        isDrifting,
        scrapeIntensity,
        audioNitroPct,
        tx.throttleLoad,
        r.lastRevLimitFlag,
        gravelDriveAmount,
        gravelDriftAmount,
      );
    } else if (player && r.respawnTimer <= 0 && player.respawnTimer <= 0) {
      const dx = r.x - player.x;
      const dz = r.z - player.z;
      const distSq = dx * dx + dz * dz;
      // Spatial rival gravel skids (Mono Left / Mono Right / Stereo center by screen-relative side)
      if (isDrifting && !r.airborne && r.gravelSkidCooldown <= 0 && distSq < 68 * 68) {
        const dist = Math.sqrt(distSq);
        const camEls = this.camera.matrixWorld.elements;
        let rightX = camEls[0];
        let rightZ = camEls[2];
        const rLen = Math.hypot(rightX, rightZ);
        if (rLen > 0.15) {
          rightX /= rLen;
          rightZ /= rLen;
        } else {
          // Camera right vector fallback when viewing near straight top-down
          rightX = -Math.cos(player.heading);
          rightZ = Math.sin(player.heading);
        }
        const pan = THREE.MathUtils.clamp((dx * rightX + dz * rightZ) / Math.max(dist, 6), -0.95, 0.95);
        soundEngine.playGravelSkid({
          isPlayer: false,
          pan,
          distance: dist,
          intensity: speedIntensity * hoverGravelScale,
          surfaceFactor: gravelSurfaceFactor,
        });
        r.gravelSkidCooldown = 1.25 + Math.random() * 0.6;
      }
      if (r.passByCooldown <= 0 && distSq < 121 && distSq > 4) {
        const relVx = r.vx - player.vx;
        const relVz = r.vz - player.vz;
        const relSpeed = Math.hypot(relVx, relVz);
        if (relSpeed > 15 && speed > 22) {
          const rightX = Math.cos(player.heading);
          const rightZ = -Math.sin(player.heading);
          const dist = Math.sqrt(distSq);
          const pan = ((dx * rightX + dz * rightZ) / dist) * 0.85;
          soundEngine.playCarPassBy(r.spec.id, relSpeed, pan);
          r.passByCooldown = 3.2;
        }
      }
    }
  }

  private getGravelSurfaceFactor(lateral: number, halfWidth: number): number {
    const p = this.planet;
    const env = p.envBiome;
    let base = 0.45;
    if (p.biomeTheme === 'mars') {
      base = 1.0;
    } else if (env === 'desert' || env === 'cliffs') {
      base = 0.95;
    } else if (p.biomeTheme === 'luna' && env !== 'polar_ice') {
      base = 0.92;
    } else if (p.id === 'chem_vi' || p.id === 'rust_gorge') {
      base = 0.86;
    } else if (env === 'forest') {
      base = 0.68;
    } else if (env === 'snow' || env === 'polar_ice' || p.biomeTheme === 'kronos' || env === 'city') {
      base = 0.18;
    }
    const latRatio = Math.abs(lateral) / Math.max(4, halfWidth);
    if (latRatio > 0.68 && env !== 'snow' && env !== 'polar_ice') {
      const shoulderT = Math.min(1, (latRatio - 0.68) / 0.28);
      return Math.max(base, 0.45 + shoulderT * 0.52);
    }
    return base;
  }

  private computeGearRpm(speed: number, capSpeed: number): { gear: number; rpmRatio: number } {
    const ratio = Math.min(1, speed / Math.max(1, capSpeed));
    if (ratio < 0.25) return { gear: 1, rpmRatio: 0.25 + (ratio / 0.25) * 0.75 };
    if (ratio < 0.52) return { gear: 2, rpmRatio: 0.35 + ((ratio - 0.25) / 0.27) * 0.65 };
    if (ratio < 0.78) return { gear: 3, rpmRatio: 0.4 + ((ratio - 0.52) / 0.26) * 0.6 };
    return { gear: 4, rpmRatio: 0.45 + ((ratio - 0.78) / 0.22) * 0.55 };
  }

  private pollAndHandleGamepadActions(): void {
    const gp = pollGamepadInput();
    this.gamepadState = gp;
    if (!gp.connected) return;

    if (gp.pausePressed) {
      if (this.phase === 'playing') {
        this.setPhase('paused');
        this.onPhaseRequest('paused');
        return;
      }
      if (this.phase === 'paused') {
        this.setPhase('playing');
        this.onPhaseRequest('playing');
        return;
      }
    }

    if (this.phase !== 'playing') return;
    soundEngine.unlock();

    if (gp.firePressed) {
      if (!this.triggerDetonateRouteChanger()) {
        this.fireQueued = true;
      }
    }
    if (gp.trapPressed) this.trapQueued = true;
    if (gp.jumpPressed) this.jumpQueued = true;
    if (gp.empPressed) this.empQueued = true;
    if (gp.chopperPressed) this.triggerChopper();
    if (gp.cameraPressed) this.cycleCameraMode();
    if (gp.recoverPressed) this.triggerManualPlayerRecovery('manual');
  }

  public triggerManualPlayerRecovery(reason: 'manual' | 'stuck' | 'offtrack' | 'flipped' = 'manual'): void {
    const r = this.racers[0];
    if (!r || !r.isPlayer || this.phase !== 'playing' || r.finished || r.respawnTimer > 0) return;
    this.playerStuckTimer = 0;
    this.playerOffTrackTimer = 0;
    this.playerFlippedTimer = 0;
    r.wrongWay = false;
    r.wrongWayTimer = 0;
    r.spinTimer = 0;
    r.repulseTimer = 0;
    r.respawnTimer = 0.45;
    r.rig.root.visible = false;
    this.spawnSparks(r.x, r.y + 0.9, r.z, 0, 0, 16, 1.0);
    soundEngine.playUiClick();
    triggerRumblePreset('light', 0.8);
    const uk = this.saveState.language === 'uk';
    const sub =
      reason === 'flipped'
        ? uk
          ? 'Перекидання — автоповернення на колеса'
          : 'Flipped — auto righting on wheels'
        : reason === 'offtrack'
          ? uk
            ? 'Виїзд за межі траси'
            : 'Off-track auto recovery'
          : reason === 'stuck'
            ? uk
              ? 'Застрягання — повернення на дорогу'
              : 'Stuck failsafe recovery'
            : uk
              ? 'Ручне повернення на трасу'
              : 'Manual track recovery';
    this.triggerCallout(uk ? 'ПОВЕРНЕННЯ НА ТРАСУ' : 'RECOVERING TO TRACK', sub, 'gold');
  }

  private fireFrontWeapon(r: RacerState): void {
    if (r.isPlayer) {
      triggerRumblePreset('light', 0.65);
    }
    const fwSpec = FRONT_WEAPONS.find((w) => w.id === r.frontWeapon) ?? FRONT_WEAPONS[0];
    const dmgBonus = r.isPlayer ? (this.saveState.upgrades.weapons - 1) * 5 : 0;
    const player = this.racers[0];

    let soundGain = r.isPlayer ? 1.0 : 0;
    if (!r.isPlayer && player) {
      const distToPlayer = Math.hypot(r.x - player.x, r.z - player.z);
      if (distToPlayer < 48) {
        soundGain = Math.max(0.22, 0.55 * (1 - distToPlayer / 48));
      }
    }

    if (fwSpec.delivery === 'instant_beam') {
      const angles = fwSpec.spreadAngles;
      const offsets = fwSpec.lateralOffsets;

      angles.forEach((angOffset, idx) => {
        const shotHeading = r.heading + angOffset;
        const fx = Math.sin(shotHeading);
        const fz = Math.cos(shotHeading);
        const rx = Math.cos(shotHeading);
        const rz = -Math.sin(shotHeading);
        const lat = offsets[idx] ?? 0;

        const sx = r.x + fx * 2.8 + rx * lat;
        const sy = r.y + 0.95;
        const sz = r.z + fz * 2.8 + rz * lat;
        const maxRange = 88;

        let closestDist = maxRange;
        let hitRacer: RacerState | null = null;
        let hitBarrel: { x: number; y: number; z: number; mesh: THREE.Group; respawnTimer: number } | null = null;

        for (const other of this.racers) {
          if (other.id === r.id || other.respawnTimer > 0 || other.shieldTimer > 0) continue;
          const dx = other.x - sx;
          const dz = other.z - sz;
          const forwardProj = dx * fx + dz * fz;
          if (forwardProj < 0 || forwardProj > closestDist) continue;
          const perpDist = Math.abs(dx * -fz + dz * fx);
          if (perpDist < 2.65 && Math.abs(other.y + 0.9 - sy) < 3.2) {
            closestDist = forwardProj;
            hitRacer = other;
            hitBarrel = null;
          }
        }

        for (const d of this.track.destructibles) {
          if (d.respawnTimer > 0) continue;
          const dx = d.x - sx;
          const dz = d.z - sz;
          const forwardProj = dx * fx + dz * fz;
          if (forwardProj < 0 || forwardProj > closestDist) continue;
          const perpDist = Math.abs(dx * -fz + dz * fx);
          if (perpDist < 2.35 && Math.abs(d.y + 0.5 - sy) < 3.0) {
            closestDist = forwardProj;
            hitBarrel = d;
            hitRacer = null;
          }
        }

        const rcHitDist =
          this.routeChangers?.checkRayHit(
            sx,
            sy,
            sz,
            fx,
            fz,
            closestDist,
            r.id,
            this.racers,
            this.getRouteChangerCallbacks(),
          ) ?? null;
        let hitRouteObj = false;
        if (rcHitDist !== null && rcHitDist < closestDist) {
          closestDist = rcHitDist;
          hitRacer = null;
          hitBarrel = null;
          hitRouteObj = true;
        }

        const copRayHit = this.trafficEvents?.checkRayHitCop(sx, sy, sz, fx, fz, closestDist, r.id) ?? null;
        let hitCopId: string | null = null;
        if (copRayHit && copRayHit.dist < closestDist) {
          closestDist = copRayHit.dist;
          hitRacer = null;
          hitBarrel = null;
          hitRouteObj = false;
          hitCopId = copRayHit.copId;
        }

        const ex = sx + fx * closestDist;
        const ez = sz + fz * closestDist;
        const ey = hitRacer
          ? hitRacer.y + 0.95
          : hitBarrel
          ? hitBarrel.y + 0.65
          : copRayHit
          ? copRayHit.hitPos.y
          : sy;

        const beamColor = r.isPlayer ? 0x22d3ee : 0x38bdf8;
        const { group, coreMat, outerMat } = buildLaserBeamMesh(beamColor);
        group.position.set(sx, sy, sz);
        group.lookAt(ex, ey, ez);
        group.scale.set(1.15, 1.15, Math.max(2, Math.hypot(ex - sx, ey - sy, ez - sz)));
        this.scene.add(group);
        this.laserBeams.push({ group, coreMat, outerMat, life: 0.22, maxLife: 0.22 });

        if (hitRacer) {
          this.applyDamage(hitRacer, fwSpec.damage + dmgBonus, r.id, fx * 14, fz * 14, false);
          this.spawnSparks(ex, ey, ez, -fx * 10, -fz * 10, 14, 1.1);
        } else if (hitCopId) {
          this.trafficEvents?.damageCop(hitCopId, fwSpec.damage + dmgBonus, r.id, fx * 14, fz * 14, false);
          this.spawnSparks(ex, ey, ez, -fx * 10, -fz * 10, 14, 1.1);
        } else if (hitBarrel) {
          this.detonateBarrel(hitBarrel, r.id);
        } else if (hitRouteObj) {
          this.spawnSparks(ex, ey, ez, -fx * 12, -fz * 12, 16, 1.2);
        } else {
          this.spawnSparks(ex, ey, ez, -fx * 6, -fz * 6, 4, 0.6);
        }
      });

      if (soundGain > 0) {
        soundEngine.playWeaponFire(fwSpec.soundKind, soundGain);
      }
      return;
    }

    const angles = fwSpec.spreadAngles;
    const offsets = fwSpec.lateralOffsets;

    angles.forEach((angOffset, idx) => {
      const shotHeading = r.heading + angOffset;
      const fx = Math.sin(shotHeading);
      const fz = Math.cos(shotHeading);
      const rx = Math.cos(shotHeading);
      const rz = -Math.sin(shotHeading);

      const lateralSpread = offsets[idx] ?? 0;
      const mesh = buildProjectileMesh(fwSpec.id);
      const sx = r.x + fx * 2.8 + rx * lateralSpread;
      const sy = r.y + 0.95;
      const sz = r.z + fz * 2.8 + rz * lateralSpread;
      mesh.position.set(sx, sy, sz);
      mesh.rotation.y = shotHeading;
      this.scene.add(mesh);

      this.projectiles.push({
        mesh,
        ownerId: r.id,
        kind: fwSpec.id,
        homing: fwSpec.homing,
        x: sx,
        y: sy,
        z: sz,
        vx: fx * fwSpec.speed,
        vy: 0,
        vz: fz * fwSpec.speed,
        damage: fwSpec.damage + dmgBonus,
        life: 1.6,
        age: 0,
      });
    });

    if (soundGain > 0) {
      soundEngine.playWeaponFire(fwSpec.soundKind, soundGain);
    }
  }

  private fireEmpShockwave(r: RacerState): void {
    soundEngine.playEmpBlast();
    this.shakeIntensity = Math.max(this.shakeIntensity, 0.55);

    const ringGeo = new THREE.RingGeometry(0.6, 1.35, 28);
    ringGeo.rotateX(-Math.PI / 2);
    const mat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.92,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(ringGeo, mat);
    mesh.position.set(r.x, r.y + 0.45, r.z);
    this.scene.add(mesh);
    this.empWaves.push({ mesh, mat, life: 0.48, maxLife: 0.48 });

    let hits = 0;
    const radius = 16.5;
    for (const other of this.racers) {
      if (other.id === r.id || other.respawnTimer > 0 || other.shieldTimer > 0) continue;
      const dx = other.x - r.x;
      const dz = other.z - r.z;
      const dist = Math.hypot(dx, dz);
      if (dist < radius && Math.abs(other.y - r.y) < 5) {
        hits++;
        const nx = dx / (dist || 1);
        const nz = dz / (dist || 1);
        other.empSlowTimer = 2.2;
        other.vx *= 0.55;
        other.vz *= 0.55;
        this.applyDamage(other, 20, r.id, nx * 16, nz * 16, false);
      }
    }

    // Also detonate nearby explosive barrels & stun/damage police interceptors!
    for (const d of this.track.destructibles) {
      if (d.respawnTimer > 0) continue;
      if (Math.hypot(d.x - r.x, d.z - r.z) < radius) {
        this.detonateBarrel(d, r.id);
      }
    }
    hits += this.trafficEvents?.applyAreaBlastToCops(r.x, r.y, r.z, radius, 26, 18, r.id, false, true) ?? 0;
    if (r.isPlayer) {
      this.trafficEvents?.breakBoxInByCounter('emp', r);
    }

    if (r.isPlayer) {
      const uk = this.saveState.language === 'uk';
      this.triggerCallout(
        hits > 0
          ? uk
            ? `ЕЛЕКТРОШОК EMP! (${hits} ЗАГЛУШЕНО)`
            : `EMP SHOCKWAVE! (${hits} STALLED)`
          : uk
          ? 'ЕЛЕКТРОШОК EMP!'
          : 'EMP SHOCKWAVE!',
        hits > 0
          ? uk
            ? 'Суперників приголомшено й збито з курсу!'
            : 'Rivals stunned & knocked off-line!'
          : uk
          ? 'Цілей у радіусі 16 м не виявлено'
          : 'No targets in 16m blast radius',
        'cyan',
        hits > 0 ? (uk ? 'Імпульс EMP! Суперники зупинені!' : 'EMP blast! Rivals stalled!') : undefined,
      );
    }
  }

  private detonateBarrel(d: { x: number; y: number; z: number; mesh: THREE.Group; respawnTimer: number }, attackerId: string): void {
    d.respawnTimer = 16.0;
    d.mesh.visible = false;
    this.spawnExplosion(d.x, d.y + 0.5, d.z, 42, 1.45, 'barrel');
    this.shakeIntensity = Math.max(this.shakeIntensity, 0.72);
    this.triggerSlowMo(0.28, 0.36);

    const blastRadius = 11.5;
    let blasted = 0;
    for (const r of this.racers) {
      if (r.respawnTimer > 0 || r.shieldTimer > 0) continue;
      const dx = r.x - d.x;
      const dz = r.z - d.z;
      const dist = Math.hypot(dx, dz);
      if (dist < blastRadius && Math.abs(r.y - d.y) < 4.5) {
        const nx = dx / (dist || 1);
        const nz = dz / (dist || 1);
        const falloff = 1 - dist / blastRadius;
        r.vy = Math.max(r.vy, 11.5 * falloff + 4.5);
        r.airborne = true;
        this.applyDamage(r, Math.round(32 * (0.45 + falloff * 0.55)), attackerId, nx * 18, nz * 18, true);
        if (!r.isPlayer) blasted++;
      }
    }
    blasted +=
      this.trafficEvents?.applyAreaBlastToCops(d.x, d.y, d.z, blastRadius, 48, 20, attackerId, true) ?? 0;
    if (attackerId === 'player' && blasted > 0) {
      this.cash += 65;
      this.raceEarnings += 65;
      const uk = this.saveState.language === 'uk';
      this.triggerCallout(
        uk ? 'ПІДРИВ БОЧКИ! +$65' : 'BARREL BLAST! +$65',
        uk
          ? `Уражено суперників: ${blasted}!`
          : `${blasted} rival${blasted > 1 ? 's' : ''} caught in explosion!`,
        'gold',
      );
    }
  }

  private dropRearTrap(r: RacerState): void {
    const fx = Math.sin(r.heading);
    const fz = Math.cos(r.heading);
    const mx = r.x - fx * 2.9;
    const mz = r.z - fz * 2.9;

    // Snap target ground height directly onto the banked track surface so traps NEVER float in midair!
    const proj = this.track.projectDrivingSurface(mx, mz);
    const clampedLat = THREE.MathUtils.clamp(
      proj.lateral,
      -proj.sample.halfWidth + 0.6,
      proj.sample.halfWidth - 0.6,
    );
    const groundY = proj.sample.y + Math.sin(proj.sample.bankAngle) * clampedLat;
    const startY = Math.max(groundY, r.y);

    if (r.rearWeapon === 'cluster') {
      this.clusterBombs.spawnClusterBomb(mx, startY, mz, r.id);
      return;
    }

    const mesh = buildTrapMesh(r.rearWeapon);
    const landed = startY <= groundY + 0.15;

    mesh.position.set(mx, landed ? groundY : startY, mz);
    mesh.rotation.order = 'YXZ';
    mesh.rotation.y = Math.atan2(proj.sample.tx, proj.sample.tz);
    mesh.rotation.x = -Math.asin(THREE.MathUtils.clamp(proj.sample.ty, -0.55, 0.55));
    mesh.rotation.z = -proj.sample.bankAngle;
    this.scene.add(mesh);

    this.traps.push({
      mesh,
      ownerId: r.id,
      kind: r.rearWeapon,
      x: mx,
      y: landed ? groundY : startY,
      vy: 0,
      z: mz,
      groundY,
      landed,
      armTimer: 0.14,
      life: 20,
    });
    if (r.isPlayer) soundEngine.playTrapDrop();
  }

  private updateProjectiles(dt: number): void {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.life -= dt;
      p.age += dt;

      if (p.homing) {
        let bestTarget: { x: number; y: number; z: number; isPlayer?: boolean } | null = null;
        let bestDist = 52;
        const pSpeed = Math.hypot(p.vx, p.vz) || 1;
        const pfx = p.vx / pSpeed;
        const pfz = p.vz / pSpeed;

        for (const r of this.racers) {
          if (r.id === p.ownerId || r.respawnTimer > 0) continue;
          const dx = r.x - p.x;
          const dz = r.z - p.z;
          const dist = Math.hypot(dx, dz);
          if (dist < bestDist) {
            const dot = (dx * pfx + dz * pfz) / (dist || 1);
            if (dot > 0.72) {
              bestDist = dist;
              bestTarget = r;
            }
          }
        }

        if (p.ownerId === 'player' && this.trafficEvents) {
          for (const cop of this.trafficEvents.getPursuitCops()) {
            const dx = cop.x - p.x;
            const dz = cop.z - p.z;
            const dist = Math.hypot(dx, dz);
            if (dist < bestDist) {
              const dot = (dx * pfx + dz * pfz) / (dist || 1);
              if (dot > 0.65) {
                bestDist = dist;
                bestTarget = cop;
              }
            }
          }
        }

        if (bestTarget) {
          if (bestTarget.isPlayer && p.ownerId !== 'player' && !p.lockWarned) {
            p.lockWarned = true;
            soundEngine.playLockOnWarning('missile');
          }
          const dx = bestTarget.x - p.x;
          const dz = bestTarget.z - p.z;
          const dist = Math.hypot(dx, dz) || 1;
          p.vx = THREE.MathUtils.lerp(p.vx, (dx / dist) * pSpeed, 6.8 * dt);
          p.vz = THREE.MathUtils.lerp(p.vz, (dz / dist) * pSpeed, 6.8 * dt);
          p.mesh.rotation.y = Math.atan2(p.vx, p.vz);
        }
      }

      const prevPx = p.x;
      const prevPz = p.z;
      p.x += p.vx * dt;
      p.z += p.vz * dt;
      const proj = this.track.projectDrivingSurface(p.x, p.z);
      const pLat = THREE.MathUtils.clamp(proj.lateral, -proj.sample.halfWidth, proj.sample.halfWidth);
      const roadY = proj.sample.y + Math.sin(proj.sample.bankAngle) * pLat;

      let groundImpact = false;
      if (p.aerial) {
        p.y += p.vy * dt;
        if (p.y <= roadY + 0.45) {
          p.y = roadY + 0.45;
          groundImpact = true;
        }
      } else {
        p.y = roadY + 1.0;
      }
      p.mesh.position.set(p.x, p.y, p.z);

      // Spiral smoke trail for homing missiles, standard trail for others
      if (p.kind === 'missile') {
        const spAng = p.age * 26;
        const pSpd = Math.hypot(p.vx, p.vz) || 1;
        const rx = p.vz / pSpd;
        const rz = -p.vx / pSpd;
        const off = Math.cos(spAng) * 0.48;
        const offY = Math.sin(spAng) * 0.48;
        this.spawnParticle(
          p.x + rx * off,
          p.y + offY,
          p.z + rz * off,
          rx * off * 2,
          1.2 + offY * 2,
          rz * off * 2,
          0.35,
          0.95,
          0.78,
          0.42,
        );
      } else if (Math.random() < 0.72) {
        const isHostileLaser = p.kind === 'laser' && p.ownerId === 'bounty_chopper';
        const isEnergy = p.kind === 'plasma' || p.kind === 'laser';
        this.spawnParticle(
          p.x,
          p.y,
          p.z,
          0,
          1.4,
          0,
          0.22,
          isHostileLaser ? 1.0 : isEnergy ? 0.25 : 1.0,
          isHostileLaser ? 0.25 : isEnergy ? 0.85 : 0.7,
          isHostileLaser ? 0.38 : isEnergy ? 1.0 : 0.22,
        );
      }

      let hit = false;
      for (const r of this.racers) {
        if (r.id === p.ownerId || r.respawnTimer > 0 || r.shieldTimer > 0) continue;
        const hitRadius = p.aerial ? 3.6 : 3.2;
        const segDx = p.x - prevPx;
        const segDz = p.z - prevPz;
        const segLenSq = segDx * segDx + segDz * segDz;
        let u = segLenSq > 0.0001 ? ((r.x - prevPx) * segDx + (r.z - prevPz) * segDz) / segLenSq : 1;
        if (u < 0) u = 0;
        else if (u > 1) u = 1;
        const cx = prevPx + segDx * u;
        const cz = prevPz + segDz * u;
        if (Math.hypot(r.x - cx, r.z - cz) < hitRadius && Math.abs(r.y + 0.9 - p.y) < 3.8) {
          hit = true;
          this.applyDamage(
            r,
            p.damage,
            p.ownerId,
            p.vx * 0.2,
            p.vz * 0.2,
            p.kind === 'missile',
            !!p.aerial,
          );
          if (p.aerial && p.ownerId === 'player' && this.activeChopper?.friendly) {
            this.activeChopper.hitsLanded += 1;
            const tHud = getLocale(this.saveState.language).hud;
            if (r.hp <= 0) {
              this.activeChopper.targetDestroyed = true;
              this.activeChopper.outcomeAnnounced = true;
              this.cinematic.updateAlliedStrikeCaption(tHud.alliedStrikeDestroyed, 'amber', 0.26);
            } else if (!this.activeChopper.targetDestroyed) {
              this.activeChopper.outcomeAnnounced = true;
              this.cinematic.updateAlliedStrikeCaption(tHud.alliedStrikeHit, 'amber');
            }
          }
          break;
        }
      }

      // Check collision with destructible explosive barrels
      if (!hit) {
        for (const d of this.track.destructibles) {
          if (d.respawnTimer > 0) continue;
          if (Math.hypot(d.x - p.x, d.z - p.z) < 3.1 && Math.abs(d.y + 0.9 - p.y) < 2.8) {
            hit = true;
            this.detonateBarrel(d, p.ownerId);
            break;
          }
        }
      }

      // Check collision with Stage 4 Route Changers & Tactical Takedown Props
      if (
        !hit &&
        this.routeChangers?.checkProjectileHit(
          p.x,
          p.y,
          p.z,
          2.8,
          p.ownerId,
          this.racers,
          this.getRouteChangerCallbacks(),
        )
      ) {
        hit = true;
      }

      // Check collision with Stage 5 Police Pursuit Interceptors
      if (
        !hit &&
        this.trafficEvents?.checkProjectileHitCop(
          p.x,
          p.y,
          p.z,
          p.aerial ? 3.2 : 2.8,
          p.damage,
          p.vx,
          p.vz,
          p.ownerId,
          p.kind === 'missile',
        )
      ) {
        hit = true;
      }

      if (hit || groundImpact || p.life <= 0) {
        if (hit || groundImpact) {
          if (p.aerial) {
            this.lastExplosiveHitAt = this.elapsed;
            soundEngine.playAerialShotExplosion(hit);
            this.spawnExplosion(p.x, p.y, p.z, 30, 1.32, undefined, true);
          } else {
            const expScale = p.kind === 'missile' || p.kind === 'scatter' ? 1.25 : 1.0;
            this.spawnExplosion(p.x, p.y, p.z, 26, expScale);
            if (groundImpact && !hit) {
              const gProj = this.track.projectPoint(p.x, p.z);
              if (Math.abs(gProj.lateral) > gProj.sample.halfWidth - 0.8) {
                const isIce = this.isIceBiome();
                const isWater = !isIce && this.isWaterBiome();
                if (isIce || isWater) {
                  const camEls = this.camera.matrixWorld.elements;
                  const dx = p.x - this.camera.position.x;
                  const dz = p.z - this.camera.position.z;
                  const dist = Math.hypot(dx, dz);
                  const pan = dist > 0.5 ? (dx * camEls[0] + dz * camEls[2]) / dist : 0;
                  if (isIce) {
                    soundEngine.playIceCrack(pan, dist, 0.82, p.kind === 'missile' ? 0.88 : 1.02);
                  } else {
                    soundEngine.playWaterPlunge(pan, dist, 0.72, p.kind === 'missile' ? 0.92 : 1.18);
                  }
                }
              }
            }
          }
        }
        this.scene.remove(p.mesh);
        this.projectiles.splice(i, 1);
      }
    }
  }

  private isIceBiome(): boolean {
    return (
      this.planet.envBiome === 'snow' ||
      this.planet.envBiome === 'polar_ice' ||
      /ice|frost|cryo|glacier/i.test(this.planet.id)
    );
  }

  // Ready for future water/ocean/coastal biomes without triggering false splashes on dry, lava, or space tracks.
  private isWaterBiome(): boolean {
    const biome = String(this.planet.envBiome ?? '');
    return (
      /^(ocean|coastal|water|lagoon|fjord|swamp|marsh|river|arctic_sea|bay)$/i.test(biome) ||
      /ocean|coast|water|lagoon|fjord|swamp|marsh|river|aqua|harbor|bay/i.test(this.planet.id)
    );
  }

  // Living-world distant dogs strictly on populated Terra biomes (never desert/snow/Mars/Luna/Kronos)
  private isTerraDogBiome(): boolean {
    if (this.planet.biomeTheme !== 'terra') return false;
    const biome = this.planet.envBiome;
    return biome === 'industrial' || biome === 'city' || biome === 'forest' || biome === 'cliffs';
  }

  // Forest & nature ambience on Terra forest and future forest/jungle/meadow/woods planets
  private isForestAmbienceBiome(): boolean {
    const biome = String(this.planet.envBiome ?? '');
    if (this.planet.biomeTheme === 'terra' && biome === 'forest') return true;
    return /forest|jungle|woods|meadow|nature|grove/i.test(biome) || /forest|jungle|woods|meadow|nature|grove/i.test(this.planet.id);
  }

  // Distant industrial/ship-hull drone for night city/industrial/orbital scenes and dusk shuttle/cruiser docks
  private isIndustrialHumBiome(): boolean {
    if (this.isForestAmbienceBiome()) return false;
    const tod = this.planet.timeOfDay ?? 'day';
    const isNight = tod === 'night';
    const isDusk = tod === 'dusk';
    const theme = this.planet.biomeTheme;
    const biome = String(this.planet.envBiome ?? '');
    if (
      isNight &&
      (theme === 'kronos' ||
        theme === 'luna' ||
        biome === 'city' ||
        biome === 'industrial' ||
        biome === 'mars_forge' ||
        biome === 'mars_elevator' ||
        biome === 'mars_biodomes')
    ) {
      return true;
    }
    return (
      isDusk &&
      (biome === 'orbital_ring' ||
        biome === 'spaceport_dock' ||
        biome === 'kronos_dock' ||
        biome === 'kronos_turbine' ||
        biome === 'kronos_voidgate')
    );
  }

  // Reusable hook for future sprint slow low-altitude overhead ship flyover scenes (dynamic rumble + stereo pan + music duck)
  private customOverheadFlyover: {
    x: number;
    y: number;
    z: number;
    maxRange: number;
    gainScale: number;
  } | null = null;

  public setOverheadFlyoverAnchor(x: number, y: number, z: number, maxRange = 320, gainScale = 1.15): void {
    if (!this.customOverheadFlyover) {
      this.customOverheadFlyover = { x, y, z, maxRange, gainScale };
    } else {
      this.customOverheadFlyover.x = x;
      this.customOverheadFlyover.y = y;
      this.customOverheadFlyover.z = z;
      this.customOverheadFlyover.maxRange = maxRange;
      this.customOverheadFlyover.gainScale = gainScale;
    }
  }

  public clearOverheadFlyoverAnchor(): void {
    this.customOverheadFlyover = null;
  }

  private updateOverheadShipAudio(player: RacerState): void {
    if (!this.track || this.phase !== 'playing') {
      soundEngine.updateOverheadShipAudio(0, 0, false);
      return;
    }
    let bestProx = 0;
    let bestPan = 0;

    // Camera right vector derived cheaply from player heading for stereo sweep (zero allocations)
    const sinH = Math.sin(player.heading);
    const cosH = Math.cos(player.heading);

    const anchors = this.track.getShipAudioAnchors();
    for (let i = 0; i < anchors.length; i++) {
      const a = anchors[i];
      a.obj.getWorldPosition(_shipWorldPos);
      const dx = _shipWorldPos.x - player.x;
      const dy = _shipWorldPos.y - player.y;
      const dz = _shipWorldPos.z - player.z;
      const distSq = dx * dx + dy * dy + dz * dz;
      const maxR = a.maxRange;
      if (distSq >= maxR * maxR) continue;
      const dist = Math.sqrt(distSq);
      const prox = Math.min(1, (1 - dist / maxR) * a.gainScale);
      if (prox > bestProx) {
        bestProx = prox;
        const rightDot = dz * sinH - dx * cosH;
        bestPan = dist > 1 ? Math.max(-0.88, Math.min(0.88, rightDot / dist)) : 0;
      }
    }

    // Future sprint slow-flyover ship overrides if closer/louder
    if (this.customOverheadFlyover) {
      const f = this.customOverheadFlyover;
      const dx = f.x - player.x;
      const dy = f.y - player.y;
      const dz = f.z - player.z;
      const distSq = dx * dx + dy * dy + dz * dz;
      if (distSq < f.maxRange * f.maxRange) {
        const dist = Math.sqrt(distSq);
        const prox = Math.min(1, (1 - dist / f.maxRange) * f.gainScale);
        if (prox > bestProx) {
          bestProx = prox;
          const rightDot = dz * sinH - dx * cosH;
          bestPan = dist > 1 ? Math.max(-0.88, Math.min(0.88, rightDot / dist)) : 0;
        }
      }
    }

    soundEngine.updateOverheadShipAudio(bestProx, bestPan, bestProx > 0.01);
  }

  private addStrikePoints(pts: number): void {
    if (this.strikePoints >= 100) return;
    this.strikePoints = Math.min(100, this.strikePoints + pts);
    if (this.strikePoints >= 100 && !this.chopperReadyNotified) {
      this.chopperReadyNotified = true;
      soundEngine.playChopperLock(true);
      const uk = this.saveState.language === 'uk';
      this.triggerCallout(
        uk ? 'ВЕРТОЛІТ ГОТОВИЙ! [R]' : 'GUNSHIP READY! [R]',
        uk ? 'Натисни [R], щоб викликати ударний гелікоптер' : 'Press [R] to call Attack Chopper on leader',
        'gold',
      );
    }
  }

  private pickRandomThreatTarget(preferPlayerChance = 0.75): RacerState | null {
    const player = this.racers[0];
    if (!player || player.finished) return null;
    if (Math.random() < preferPlayerChance && player.respawnTimer <= 0) {
      return player;
    }
    const sorted = this.getSortedRacers().filter((r) => !r.isPlayer && r.respawnTimer <= 0);
    return sorted[0] ?? (player.respawnTimer <= 0 ? player : null);
  }

  private triggerThreatCombatHeli(attackMode: ThreatAttackMode): void {
    const target = this.pickRandomThreatTarget(0.8);
    if (!target || this.activeChopper) return;
    const enemyOwner = this.pickRivalAirUnitOwner(target);
    this.spawnChopper(false, target, false, attackMode, enemyOwner);
    soundEngine.playChopperLock(false);
    const tHud = getLocale(this.saveState.language).hud;
    const uk = this.saveState.language === 'uk';
    this.triggerCallout(
      attackMode === 'cluster_scatter' ? tHud.threatClusterBarrage : tHud.threatSiegeMissile,
      uk ? 'Увага на червоні зони на асфальті!' : 'Watch the red drop zones on asphalt!',
      'red',
    );
  }

  private triggerThreatPoliceHeli(attackMode: ThreatAttackMode): void {
    const target = this.pickRandomThreatTarget(0.82);
    if (!target || this.activeChopper) return;
    this.spawnChopper(false, target, true, attackMode);
    soundEngine.playChopperLock(false);
    const tHud = getLocale(this.saveState.language).hud;
    this.triggerCallout(
      tHud.policeChopper,
      tHud.policeChopperIntro,
      'red',
    );
  }

  private triggerThreatArtillery(attackMode: ThreatAttackMode): void {
    const player = this.racers[0];
    if (!player || player.respawnTimer > 0 || this.activeArtillery) return;
    this.spawnArtilleryLauncher(player, attackMode);
  }

  private triggerThreatDrone(): void {
    const target = this.pickRandomThreatTarget(0.7);
    if (!target || this.activeDrone) return;
    this.spawnStrikeDrone(target);
  }

  private triggerThreatRoadblock(): void {
    const player = this.racers[0];
    if (!player || player.respawnTimer > 0 || this.roadblocks.length > 0) return;
    this.spawnRoadblock(player);
  }

  private pointToSegDistSq(
    px: number,
    pz: number,
    ax: number,
    az: number,
    bx: number,
    bz: number,
  ): number {
    const abx = bx - ax;
    const abz = bz - az;
    const abLenSq = abx * abx + abz * abz;
    if (abLenSq < 0.0001) {
      const dx = px - ax;
      const dz = pz - az;
      return dx * dx + dz * dz;
    }
    let t = ((px - ax) * abx + (pz - az) * abz) / abLenSq;
    if (t < 0) t = 0;
    else if (t > 1) t = 1;
    const cx = ax + abx * t;
    const cz = az + abz * t;
    const dx = px - cx;
    const dz = pz - cz;
    return dx * dx + dz * dz;
  }

  private computeSafeAutopilotTarget(
    r: RacerState,
    projT: number,
    curLat: number,
    curSpeed: number,
    onShortcut = false,
    shortcutId: string | null = null,
  ): { x: number; z: number; forceBoost: boolean } {
    if (onShortcut && shortcutId) {
      const sc = this.track.shortcuts.find((s) => s.id === shortcutId);
      if (sc && sc.samples.length > 0) {
        let bestIdx = 0;
        let bestD2 = Infinity;
        for (let k = 0; k < sc.samples.length; k++) {
          const s = sc.samples[k];
          const d2 = (s.x - r.x) * (s.x - r.x) + (s.z - r.z) * (s.z - r.z);
          if (d2 < bestD2) {
            bestD2 = d2;
            bestIdx = k;
          }
        }
        const tgt = sc.samples[Math.min(sc.samples.length - 1, bestIdx + 3)];
        return { x: tgt.x, z: tgt.z, forceBoost: false };
      }
    }

    const totalLen = Math.max(100, this.track.totalLength);
    const lookDist = THREE.MathUtils.clamp(curSpeed * 0.52, 16, 28);
    const midT = (projT + (lookDist * 0.48) / totalLen) % 1;
    const endT = (projT + lookDist / totalLen) % 1;
    const midSample = this.track.getSampleAtT(midT);
    const endSample = this.track.getSampleAtT(endT);

    const maxSafeLat = Math.max(2.0, Math.min(midSample.halfWidth, endSample.halfWidth) - 2.4);
    const clusterDanger = this.clusterBombs.getNearestDanger(r.x, r.z, 34);
    const candidates = [-9.6, -7.2, -5.4, -3.6, -1.8, 0, 1.8, 3.6, 5.4, 7.2, 9.6];

    const fullGapUpcoming = this.track.roadGaps.some(
      (g) => g.kind === 'full' && ((g.tStart - projT + 1) % 1 < 0.044 || (projT >= g.tStart - 0.004 && projT <= g.tEnd + 0.004)),
    );
    const upCol = this.collapsingTrack?.findUpcomingSegment(projT, 0.045);
    const collapsingUpcoming = !!upCol && upCol.state !== 'intact';
    const forceBoost = fullGapUpcoming || collapsingUpcoming;

    let bestLat = THREE.MathUtils.clamp(curLat, -maxSafeLat, maxSafeLat);
    let bestScore = Infinity;

    for (let i = 0; i < candidates.length; i++) {
      const candLat = candidates[i];
      if (Math.abs(candLat) > maxSafeLat) continue;

      const midLat = THREE.MathUtils.lerp(curLat, candLat, 0.55);
      const mx = midSample.x + midSample.nx * midLat;
      const mz = midSample.z + midSample.nz * midLat;
      const ex = endSample.x + endSample.nx * candLat;
      const ez = endSample.z + endSample.nz * candLat;

      let penalty = Math.abs(candLat - curLat) * 0.5 + Math.abs(candLat) * 0.25;
      if (forceBoost) {
        penalty += Math.abs(candLat) * 20;
      }

      // Strongly avoid permanent road gaps along lookahead
      const midGap = this.track.isPointOverPermanentGap(midT, midLat, midSample.halfWidth);
      const endGap = this.track.isPointOverPermanentGap(endT, candLat, endSample.halfWidth);
      if ((midGap.overGap && midGap.gap?.kind !== 'full') || (endGap.overGap && endGap.gap?.kind !== 'full')) {
        penalty += 950;
      }

      // Avoid oil slicks
      for (let j = 0; j < this.track.hazards.length; j++) {
        const h = this.track.hazards[j];
        if (Math.abs(h.y - r.y) > 5) continue;
        const dSq = Math.min(
          this.pointToSegDistSq(h.x, h.z, r.x, r.z, mx, mz),
          this.pointToSegDistSq(h.x, h.z, mx, mz, ex, ez),
        );
        if (dSq < 4.8 * 4.8) {
          penalty += 420 * (1 - Math.sqrt(dSq) / 4.8);
        }
      }

      // Avoid repulsor strips
      for (let j = 0; j < this.track.repulsorStrips.length; j++) {
        const rs = this.track.repulsorStrips[j];
        if (Math.abs(rs.y - r.y) > 5) continue;
        const dSq = Math.min(
          this.pointToSegDistSq(rs.x, rs.z, r.x, r.z, mx, mz),
          this.pointToSegDistSq(rs.x, rs.z, mx, mz, ex, ez),
        );
        if (dSq < 5.0 * 5.0) {
          penalty += 440 * (1 - Math.sqrt(dSq) / 5.0);
        }
      }

      // Avoid thermal geysers
      for (let j = 0; j < this.track.timedHazards.length; j++) {
        const th = this.track.timedHazards[j];
        if (Math.abs(th.y - r.y) > 5) continue;
        const dSq = Math.min(
          this.pointToSegDistSq(th.x, th.z, r.x, r.z, mx, mz),
          this.pointToSegDistSq(th.x, th.z, mx, mz, ex, ez),
        );
        if (dSq < 4.6 * 4.6) {
          penalty += 380 * (1 - Math.sqrt(dSq) / 4.6);
        }
      }

      // Avoid live explosive barrels
      for (let j = 0; j < this.track.destructibles.length; j++) {
        const d = this.track.destructibles[j];
        if (d.respawnTimer > 0 || Math.abs(d.y - r.y) > 5) continue;
        const dSq = Math.min(
          this.pointToSegDistSq(d.x, d.z, r.x, r.z, mx, mz),
          this.pointToSegDistSq(d.x, d.z, mx, mz, ex, ez),
        );
        if (dSq < 4.2 * 4.2) {
          penalty += 320 * (1 - Math.sqrt(dSq) / 4.2);
        }
      }

      // Avoid dropped traps (mines, cryo-oil, repulsor traps)
      for (let j = 0; j < this.traps.length; j++) {
        const tr = this.traps[j];
        if (Math.abs(tr.y - r.y) > 5) continue;
        const dSq = Math.min(
          this.pointToSegDistSq(tr.x, tr.z, r.x, r.z, mx, mz),
          this.pointToSegDistSq(tr.x, tr.z, mx, mz, ex, ez),
        );
        if (dSq < 4.6 * 4.6) {
          penalty += 400 * (1 - Math.sqrt(dSq) / 4.6);
        }
      }

      // Avoid ticking cluster bombs
      if (clusterDanger) {
        const dSq = Math.min(
          this.pointToSegDistSq(clusterDanger.worldX, clusterDanger.worldZ, r.x, r.z, mx, mz),
          this.pointToSegDistSq(clusterDanger.worldX, clusterDanger.worldZ, mx, mz, ex, ez),
        );
        if (dSq < 5.5 * 5.5) {
          penalty += 460 * (1 - Math.sqrt(dSq) / 5.5);
        }
      }

      // Avoid active roadblocks & follow clean lane hint
      for (let j = 0; j < this.roadblocks.length; j++) {
        const rb = this.roadblocks[j];
        const rbDistSq = (rb.centerX - r.x) * (rb.centerX - r.x) + (rb.centerZ - r.z) * (rb.centerZ - r.z);
        if (rbDistSq < 85 * 85) {
          const safeSideLat = rb.laneHint === 'left' ? -4.2 : 4.2;
          penalty += Math.abs(candLat - safeSideLat) * 18;
          for (let k = 0; k < rb.cruisers.length; k++) {
            const c = rb.cruisers[k];
            if (c.knocked) continue;
            const dSq = Math.min(
              this.pointToSegDistSq(c.x, c.z, r.x, r.z, mx, mz),
              this.pointToSegDistSq(c.x, c.z, mx, mz, ex, ez),
            );
            if (dSq < 4.8 * 4.8) penalty += 520;
          }
          for (let k = 0; k < rb.mines.length; k++) {
            const m = rb.mines[k];
            if (m.triggered) continue;
            const dSq = Math.min(
              this.pointToSegDistSq(m.x, m.z, r.x, r.z, mx, mz),
              this.pointToSegDistSq(m.x, m.z, mx, mz, ex, ez),
            );
            if (dSq < 4.4 * 4.4) penalty += 480;
          }
        }
      }

      // Cleanly steer around nearby rivals so autopilot doesn't rear-end
      for (let j = 0; j < this.racers.length; j++) {
        const other = this.racers[j];
        if (other.id === r.id || other.respawnTimer > 0) continue;
        const dx = other.x - r.x;
        const dz = other.z - r.z;
        if (dx * dx + dz * dz > 36 * 36) continue;
        const dSq = Math.min(
          this.pointToSegDistSq(other.x, other.z, r.x, r.z, mx, mz),
          this.pointToSegDistSq(other.x, other.z, mx, mz, ex, ez),
        );
        if (dSq < 3.4 * 3.4) {
          penalty += 130 * (1 - Math.sqrt(dSq) / 3.4);
        }
      }

      // Avoid Stage 4 fallen tactical debris & stay in open bypass lane
      const fallenObs = this.routeChangers?.getFallenObstacles() ?? [];
      for (let j = 0; j < fallenObs.length; j++) {
        const obs = fallenObs[j];
        const midObsX = (obs.x1 + obs.x2) * 0.5;
        const midObsZ = (obs.z1 + obs.z2) * 0.5;
        const qx = (obs.x1 + midObsX) * 0.5;
        const qz = (obs.z1 + midObsZ) * 0.5;
        const tqx = (midObsX + obs.x2) * 0.5;
        const tqz = (midObsZ + obs.z2) * 0.5;
        const dSq = Math.min(
          this.pointToSegDistSq(obs.x1, obs.z1, r.x, r.z, mx, mz),
          this.pointToSegDistSq(qx, qz, r.x, r.z, mx, mz),
          this.pointToSegDistSq(midObsX, midObsZ, mx, mz, ex, ez),
          this.pointToSegDistSq(tqx, tqz, mx, mz, ex, ez),
          this.pointToSegDistSq(obs.x2, obs.z2, mx, mz, ex, ez),
        );
        if (dSq < 3.6 * 3.6) {
          penalty += 620 * (1 - Math.sqrt(dSq) / 3.6);
        }
      }

      // Avoid Stage 5 Traffic Hazards (Reversing Semi-Truck & Roadwork Excavator)
      const trafficZones = this.trafficEvents?.getAvoidanceZones() ?? [];
      for (let j = 0; j < trafficZones.length; j++) {
        const tz = trafficZones[j];
        const distToZoneSq = (tz.x - r.x) * (tz.x - r.x) + (tz.z - r.z) * (tz.z - r.z);
        if (distToZoneSq < 92 * 92) {
          penalty += Math.abs(candLat - tz.safeSideLat) * 24;
          const dSq = Math.min(
            this.pointToSegDistSq(tz.x, tz.z, r.x, r.z, mx, mz),
            this.pointToSegDistSq(tz.x, tz.z, mx, mz, ex, ez),
          );
          if (dSq < tz.radius * tz.radius) {
            penalty += 740 * (1 - Math.sqrt(dSq) / tz.radius);
          }
        }
      }

      // Slight positive pull toward boost pads when safe
      for (let j = 0; j < this.track.boostPads.length; j++) {
        const bp = this.track.boostPads[j];
        const dSq = Math.min(
          this.pointToSegDistSq(bp.x, bp.z, r.x, r.z, mx, mz),
          this.pointToSegDistSq(bp.x, bp.z, mx, mz, ex, ez),
        );
        if (dSq < 2.8 * 2.8) {
          penalty -= 18;
        }
      }

      if (penalty < bestScore) {
        bestScore = penalty;
        bestLat = candLat;
      }
    }

    return {
      x: endSample.x + endSample.nx * bestLat,
      z: endSample.z + endSample.nz * bestLat,
      forceBoost,
    };
  }

  private isAlliedAutopilotActive(): boolean {
    if (!this.cinematic.isActive) return false;
    if (this.cinematic.mode === 'route_changer') return !this.cinematic.isMajorCollapse;
    if (this.cinematic.mode === 'chopper_takedown') return false;
    return (
      !!this.activeChopper?.friendly &&
      (this.cinematic.mode === 'threat_intro' ||
        this.cinematic.mode === 'threat_chase' ||
        this.cinematic.mode === 'allied_strike')
    );
  }

  private startAlliedStrikeCutscene(initialTargetId: string): void {
    const ch = this.activeChopper;
    if (
      !ch ||
      !ch.friendly ||
      this.phase !== 'playing' ||
      this.finishCamTimer > 0 ||
      this.cinematic.isActive
    ) {
      return;
    }

    let target = this.racers.find((r) => r.id === initialTargetId && !r.isPlayer && r.respawnTimer <= 0);
    if (!target) {
      target = this.getSortedRacers().find((r) => !r.isPlayer && r.respawnTimer <= 0);
      if (!target) return;
      ch.targetId = target.id;
    }

    // Reposition chopper cleanly into firing orbit if it is still far away
    const dist = Math.hypot(target.x - ch.x, target.z - ch.z);
    if (dist > 26) {
      ch.x = target.x + Math.cos(ch.orbitAngle) * 14.5;
      ch.y = target.y + 11.8;
      ch.z = target.z + Math.sin(ch.orbitAngle) * 14.5;
      ch.rig.root.position.set(ch.x, ch.y, ch.z);
    }

    ch.phase = 'strafe';
    ch.phaseTimer = 1.25;
    ch.shotsRemaining = 3;
    ch.shotTimer = 0.04;
    soundEngine.playChopperLock(true);
    soundEngine.updateChopperAudio(true, 16, ch.rig.isHelicopter !== false, true);

    const tHud = getLocale(this.saveState.language).hud;
    this.cinematic.playAlliedStrike(
      ch.rig.root,
      () => this.racers.find((r) => r.id === ch.targetId) ?? null,
      tHud.alliedStrikeFiring,
      'amber',
    );
  }

  private triggerInevitableExplosionCutscene(x: number, y: number, z: number): void {
    const player = this.racers[0];
    if (
      !player ||
      player.finished ||
      player.respawnTimer > 0 ||
      this.phase !== 'playing' ||
      this.finishCamTimer > 0 ||
      this.cinematic.isActive ||
      this.impactCutsceneCooldown > 0
    ) {
      return;
    }
    this.impactCutsceneCooldown = 6.5;
    const tHud = getLocale(this.saveState.language).hud;
    this.cinematic.playImpactExplosion(
      new THREE.Vector3(x, y, z),
      tHud.impactImminent,
    );
  }

  private pickRivalAirUnitOwner(target?: RacerState | null): RacerState | null {
    const rivals = this.racers.filter((r) => !r.isPlayer && r.id !== target?.id);
    if (rivals.length > 0) return rivals[Math.floor(Math.random() * rivals.length)];
    return this.racers.find((r) => !r.isPlayer) ?? null;
  }

  private spawnChopper(
    friendly: boolean,
    target: RacerState,
    isPolice = false,
    attackMode: 'classic' | ThreatAttackMode = 'classic',
    owner?: RacerState | null,
  ): void {
    this.clearActiveChopper();
    const resolvedOwner = isPolice
      ? null
      : owner ?? (friendly ? this.racers[0] ?? null : this.pickRivalAirUnitOwner(target));
    const fallbackEnemyPaint: PaintOption =
      PAINT_OPTIONS.find((p) => p.id !== (this.racers[0]?.paint.id ?? '') && (p.id === 'crimson' || p.id === 'inferno' || p.id === 'cobalt')) ??
      PAINT_OPTIONS.find((p) => p.id !== (this.racers[0]?.paint.id ?? '')) ??
      PAINT_OPTIONS[0];
    const ownerPaint = isPolice ? undefined : (resolvedOwner?.paint ?? fallbackEnemyPaint);
    const ownerFinish: HullFinish = isPolice ? 'metallic' : (resolvedOwner?.finish ?? 'matte');

    const rig = buildPlanetAirUnit(
      this.planet.biomeTheme,
      friendly,
      isPolice,
      ownerPaint,
      ownerFinish,
      isPolice ? this.policeAirLight : null,
    );
    const entryAngle = Math.atan2(target.x, target.z) + 0.75;
    const isCloseView = this.cameraMode === 'cockpit' || this.cameraMode === 'hood';
    const startDist = isCloseView ? 48 : 64;
    const startX = target.x + Math.cos(entryAngle) * startDist;
    const startY = target.y + (isCloseView ? 14 : 22);
    const startZ = target.z + Math.sin(entryAngle) * startDist;

    rig.root.position.set(startX, startY, startZ);
    this.scene.add(rig.root);

    const isTruePoliceHeli = !friendly && isPolice && rig.isHelicopter === true;

    this.activeChopper = {
      rig,
      friendly,
      isPolice,
      ownerId: resolvedOwner?.id,
      policeVoiceTimer: isTruePoliceHeli ? 1.15 : -1,
      attackMode,
      targetId: target.id,
      phase: 'approach',
      phaseTimer: friendly ? 0.42 : 1.35,
      orbitAngle: entryAngle,
      shotsRemaining: attackMode === 'classic' ? 3 : 2,
      shotTimer: 0,
      muzzleTimer: 0,
      hitsLanded: 0,
      targetDestroyed: false,
      outcomeAnnounced: false,
      x: startX,
      y: startY,
      z: startZ,
      yaw: Math.atan2(target.x - startX, target.z - startZ),
      retreatDirX: Math.cos(entryAngle + 1.2),
      retreatDirZ: Math.sin(entryAngle + 1.2),
    };

    if (this.phase === 'playing' && this.finishCamTimer <= 0) {
      const tHud = getLocale(this.saveState.language).hud;
      const caption = isPolice
        ? tHud.policeChopperIntro
        : friendly
        ? tHud.alliedChopperIntro
        : tHud.hostileChopperIntro;
      const tone = friendly ? 'amber' : 'red';
      const introDuration = friendly ? 1.25 : undefined;
      const introTimeScale = friendly ? 0.55 : undefined;
      const onPart1Done = friendly ? () => this.startAlliedStrikeCutscene(target.id) : undefined;
      this.chopperCutsceneToggle = !this.chopperCutsceneToggle;
      if (this.chopperCutsceneToggle) {
        this.cinematic.playThreatIntro(rig.root, caption, tone, () => target, onPart1Done, introDuration, introTimeScale);
      } else {
        this.cinematic.playClassicThreatLetterbox(caption, tone, onPart1Done, introDuration, introTimeScale);
      }
      if (!friendly) {
        soundEngine.playBassDowner('boss_spawn', isPolice ? 0.78 : 0.9);
      }
      soundEngine.updateChopperAudio(true, 28, rig.isHelicopter !== false, true);
    }
  }

  private updateChopper(dt: number): void {
    const player = this.racers[0];
    if (!player) return;

    // Rare Rogue Bounty Chopper ambush when player leads in 1st place on Lap >= 2
    if (!this.activeChopper && !this.hostileChopperSpawned && !player.finished && player.respawnTimer <= 0) {
      if (player.lap >= 2 && this.getRacerPlace(player) === 1) {
        this.hostileChopperTimer += dt;
        if (this.hostileChopperTimer >= 8.5) {
          this.hostileChopperSpawned = true;
          this.spawnChopper(false, player, false, 'classic', this.pickRivalAirUnitOwner(player));
          soundEngine.playChopperLock(false);
          const uk = this.saveState.language === 'uk';
          this.triggerCallout(
            uk ? 'ВОРОЖИЙ ВЕРТОЛІТ!' : 'BOUNTY CHOPPER INBOUND!',
            uk ? 'Кружить над тобою — маневруй або тисни нітро!' : 'Circling you — weave or boost to evade!',
            'red',
          );
        }
      }
    }

    const ch = this.activeChopper;
    if (!ch) {
      this.targetingLasers?.hide('chopper');
      soundEngine.updateChopperAudio(false, 999);
      return;
    }

    const rotorDt = this.cinematic.isActive ? (dt / Math.max(0.15, this.cinematic.timeScale)) * 0.85 : dt;
    ch.rig.mainRotor.rotation.y += rotorDt * 28;
    ch.rig.tailRotor.rotation.x += rotorDt * 36;
    if (ch.muzzleTimer > 0) {
      ch.muzzleTimer -= dt;
      if (ch.muzzleTimer <= 0) ch.rig.muzzleFlash.visible = false;
    }

    if (ch.policeVoiceTimer > 0) {
      const voiceDt = this.cinematic.isActive ? dt / Math.max(0.15, this.cinematic.timeScale) : dt;
      ch.policeVoiceTimer -= voiceDt;
      if (ch.policeVoiceTimer <= 0) {
        ch.policeVoiceTimer = -1;
        if (
          !ch.friendly &&
          ch.isPolice &&
          ch.rig.isHelicopter === true &&
          ch.phase !== 'retreat' &&
          !this.doomedChopper
        ) {
          soundEngine.playPoliceVoice('heli', this.saveState.language);
        }
      }
    }

    // Hold doomed chopper dramatically beside the collapsing landmark so it explodes visibly in the cutscene!
    if (this.doomedChopper) {
      const dc = this.doomedChopper;
      const realHoldDt = this.cinematic.isActive ? dt / Math.max(0.15, this.cinematic.timeScale) : dt;
      const holdK = 1 - Math.exp(-5.0 * realHoldDt);
      ch.x = THREE.MathUtils.lerp(ch.x, dc.hoverX, holdK);
      ch.y = THREE.MathUtils.lerp(ch.y, dc.hoverY + Math.sin(this.elapsed * 9) * 1.1, holdK);
      ch.z = THREE.MathUtils.lerp(ch.z, dc.hoverZ, holdK);
      ch.yaw = Math.atan2(dc.blastX - ch.x, dc.blastZ - ch.z);
      ch.rig.bodyGroup.rotation.x = 0.22 + Math.sin(this.elapsed * 14) * 0.12;
      ch.rig.bodyGroup.rotation.z = Math.cos(this.elapsed * 17) * 0.34;
      ch.rig.laserBeam.visible = false;
      this.targetingLasers?.hide('chopper');
      ch.rig.root.position.set(ch.x, ch.y, ch.z);
      ch.rig.root.rotation.y = ch.yaw;
      soundEngine.updateChopperAudio(true, 32, ch.rig.isHelicopter !== false, true);

      // Regular overpass takedown: detonate mid-air right inside Beat 2 of the chopper_takedown cutscene!
      if (dc.takedownTimer !== undefined && !dc.detonated) {
        dc.takedownTimer -= realHoldDt;
        if (Math.random() < realHoldDt * 8) {
          this.spawnSparks(ch.x, ch.y - 0.5, ch.z, 0, 0, 6, 0.85);
        }
        if (dc.takedownTimer <= 0) {
          const cx = ch.x;
          const cy = ch.y;
          const cz = ch.z;
          const aid = dc.attackerId;
          const uk = this.saveState.language === 'uk';
          dc.detonated = true;
          soundEngine.playDemolitionBlast();
          this.spawnExplosion(cx, cy, cz, 78, 2.7, 'car');
          this.spawnSparks(cx, cy, cz, 0, 0, 48, 2.0);
          this.shakeIntensity = Math.max(this.shakeIntensity, 1.0);
          this.clearActiveChopper();
          if (aid === 'player') {
            this.cash += 650;
            this.raceEarnings += 650;
            this.addStrikePoints(45);
          }
          this.triggerCallout(
            uk ? 'ВЕРТОЛІТ ЗБИТО ВИБУХОМ! +$650' : 'HOSTILE CHOPPER BLASTED! +$650',
            uk ? 'Ефектний підрив у повітрі!' : 'Cinematic mid-air overpass takedown!',
            'gold',
          );
          if (aid === 'player') {
            this.tryTriggerRearKillcam(
              cx,
              cy,
              cz,
              uk ? 'ВЕРТОЛІТ ЗБИТО' : 'CHOPPER DOWN',
              null,
              true,
            );
          }
        }
      }
      return;
    }

    const target = this.racers.find((r) => r.id === ch.targetId);
    let chopperLaserActive = false;
    ch.phaseTimer -= dt;

    if (ch.phase === 'approach') {
      if (!target || target.respawnTimer > 0) {
        ch.phase = 'retreat';
        ch.phaseTimer = 1.5;
      } else {
        const isCloseView = this.cameraMode === 'cockpit' || this.cameraMode === 'hood';
        const approachRadius = isCloseView ? 17.5 : 15.0;
        const approachHeight = isCloseView ? 5.8 : 9.0;
        const destX = target.x + Math.cos(ch.orbitAngle) * approachRadius;
        const destY = target.y + approachHeight;
        const destZ = target.z + Math.sin(ch.orbitAngle) * approachRadius;
        const lerpK = 1 - Math.exp(-4.2 * dt);
        ch.x = THREE.MathUtils.lerp(ch.x, destX, lerpK);
        ch.y = THREE.MathUtils.lerp(ch.y, destY, lerpK);
        ch.z = THREE.MathUtils.lerp(ch.z, destZ, lerpK);

        const desiredYaw = Math.atan2(target.x - ch.x, target.z - ch.z);
        ch.yaw = desiredYaw;
        ch.rig.bodyGroup.rotation.x = 0.18;
        ch.rig.bodyGroup.rotation.z = 0;
        ch.rig.laserBeam.visible = false;
        chopperLaserActive =
          this.cinematic.isActive &&
          (this.cinematic.mode === 'threat_intro' || this.cinematic.mode === 'threat_chase');

        if (ch.phaseTimer <= 0) {
          ch.phase = 'orbit';
          ch.phaseTimer = ch.friendly ? 0.35 : 2.6;
          soundEngine.playChopperLock(ch.friendly);
        }
      }
    } else if (ch.phase === 'orbit') {
      if (!target || target.respawnTimer > 0) {
        ch.phase = 'retreat';
        ch.phaseTimer = 1.5;
      } else {
        const isCloseView = this.cameraMode === 'cockpit' || this.cameraMode === 'hood';
        const orbitRadius = isCloseView ? 16.5 : 14.0;
        const orbitHeight = isCloseView ? 5.2 : 8.5;
        ch.orbitAngle += dt * 1.95;
        const destX = target.x + Math.cos(ch.orbitAngle) * orbitRadius;
        const destY = target.y + orbitHeight;
        const destZ = target.z + Math.sin(ch.orbitAngle) * orbitRadius;
        const lerpK = 1 - Math.exp(-7.5 * dt);
        ch.x = THREE.MathUtils.lerp(ch.x, destX, lerpK);
        ch.y = THREE.MathUtils.lerp(ch.y, destY, lerpK);
        ch.z = THREE.MathUtils.lerp(ch.z, destZ, lerpK);

        ch.yaw = Math.atan2(target.x - ch.x, target.z - ch.z);
        ch.rig.bodyGroup.rotation.x = 0.1;
        ch.rig.bodyGroup.rotation.z = -0.2;
        ch.rig.laserBeam.visible = false;
        chopperLaserActive = ch.phaseTimer > 0.35 || Math.sin(this.elapsed * 32) > 0;

        if (ch.phaseTimer <= 0) {
          ch.phase = 'strafe';
          ch.phaseTimer = 1.25;
          ch.shotsRemaining = 3;
          ch.shotTimer = 0.02;
        }
      }
    } else if (ch.phase === 'strafe') {
      if (!target || target.respawnTimer > 0) {
        ch.phase = 'retreat';
        ch.phaseTimer = 1.5;
      } else {
        const isCloseView = this.cameraMode === 'cockpit' || this.cameraMode === 'hood';
        const strafeRadius = isCloseView ? 16.5 : 14.0;
        const strafeHeight = isCloseView ? 5.2 : 8.5;
        ch.orbitAngle += dt * 1.45;
        const destX = target.x + Math.cos(ch.orbitAngle) * strafeRadius;
        const destY = target.y + strafeHeight;
        const destZ = target.z + Math.sin(ch.orbitAngle) * strafeRadius;
        const lerpK = 1 - Math.exp(-7.5 * dt);
        ch.x = THREE.MathUtils.lerp(ch.x, destX, lerpK);
        ch.y = THREE.MathUtils.lerp(ch.y, destY, lerpK);
        ch.z = THREE.MathUtils.lerp(ch.z, destZ, lerpK);
        ch.yaw = Math.atan2(target.x - ch.x, target.z - ch.z);
        ch.rig.laserBeam.visible = false;
        chopperLaserActive = Math.sin(this.elapsed * 36) > 0;

        ch.shotTimer -= dt;
        if (ch.shotTimer <= 0 && ch.shotsRemaining > 0) {
          const isPrimaryStrike =
            ch.attackMode !== 'classic' && !ch.friendly && ch.shotsRemaining === 2;
          ch.shotsRemaining -= 1;
          ch.shotTimer = isPrimaryStrike ? 0.52 : ch.friendly ? 0.24 : 0.36;
          ch.muzzleTimer = 0.12;
          ch.rig.muzzleFlash.visible = true;

          if (isPrimaryStrike) {
            const proj = this.track.projectDrivingSurface(target.x, target.z);
            const leadMeters = ch.attackMode === 'cluster_scatter' ? 34 : 38;
            const aimT = (proj.t + leadMeters / Math.max(100, this.track.totalLength)) % 1;
            const aimSample = this.track.getSampleAtT(aimT);
            const aimMaxLat = Math.max(1.5, aimSample.halfWidth - 3.2);
            const aimLat = THREE.MathUtils.clamp(proj.lateral * 0.55, -aimMaxLat, aimMaxLat);
            const attackerId = ch.isPolice ? 'police_chopper' : 'bounty_chopper';

            soundEngine.playChopperWeapon('rocket', false);
            if (ch.attackMode === 'cluster_scatter') {
              this.spawnClusterCarpet(
                ch.x,
                ch.y - 0.6,
                ch.z,
                aimSample,
                aimLat,
                attackerId,
              );
            } else {
              this.spawnSiegeMissile(
                ch.x,
                ch.y - 0.6,
                ch.z,
                aimSample,
                aimLat,
                attackerId,
              );
            }
          } else {
            const shotMode: 'laser' | 'rocket' = Math.random() < 0.55 ? 'laser' : 'rocket';
            soundEngine.playChopperWeapon(shotMode, ch.friendly);

            // Slight predictive lead — dodgeable by sharp evasive steering/boost!
            const aimX = target.x + target.vx * 0.15;
            const aimY = target.y + 0.7;
            const aimZ = target.z + target.vz * 0.15;
            const dx = aimX - ch.x;
            const dy = aimY - (ch.y - 0.4);
            const dz = aimZ - ch.z;
            const len = Math.hypot(dx, dy, dz) || 1;
            const projSpeed = ch.friendly
              ? shotMode === 'laser'
                ? 118
                : 82
              : shotMode === 'laser'
              ? 108
              : 74;

            const mesh = buildProjectileMesh(shotMode === 'laser' ? 'laser' : 'scatter');
            if (shotMode === 'laser') {
              mesh.scale.setScalar(1.2);
              if (!ch.friendly && mesh.children[0] instanceof THREE.Mesh) {
                const mat = mesh.children[0].material;
                if (mat instanceof THREE.MeshBasicMaterial) {
                  mat.color.setHex(ch.isPolice ? 0x3b82f6 : 0xf43f5e);
                }
              }
            }
            mesh.position.set(ch.x, ch.y - 0.4, ch.z);
            mesh.lookAt(aimX, aimY, aimZ);
            this.scene.add(mesh);

            this.projectiles.push({
              mesh,
              ownerId: ch.friendly ? 'player' : ch.isPolice ? 'police_chopper' : 'bounty_chopper',
              kind: shotMode === 'laser' ? 'laser' : 'scatter',
              homing: false,
              aerial: true,
              x: ch.x,
              y: ch.y - 0.4,
              z: ch.z,
              vx: (dx / len) * projSpeed,
              vy: (dy / len) * projSpeed,
              vz: (dz / len) * projSpeed,
              damage: ch.friendly ? 28 : 16,
              life: 1.5,
              age: 0,
            });
          }
        }

        if (ch.phaseTimer <= 0) {
          ch.phase = 'retreat';
          ch.phaseTimer = 1.6;
          const angleAway = ch.orbitAngle + 0.5;
          ch.retreatDirX = Math.cos(angleAway);
          ch.retreatDirZ = Math.sin(angleAway);
        }
      }
    } else {
      // Steep climb & bank out of frame
      if (ch.friendly && !ch.outcomeAnnounced) {
        const hasPendingAlliedShots = this.projectiles.some((p) => p.aerial && p.ownerId === 'player');
        if (!hasPendingAlliedShots && ch.hitsLanded === 0) {
          ch.outcomeAnnounced = true;
          const tHud = getLocale(this.saveState.language).hud;
          this.cinematic.updateAlliedStrikeCaption(tHud.alliedStrikeMissed, 'cyan');
        }
      }
      ch.rig.laserBeam.visible = false;
      chopperLaserActive = false;
      ch.x += ch.retreatDirX * 48 * dt;
      ch.z += ch.retreatDirZ * 48 * dt;
      ch.y += 28 * dt;
      ch.yaw = Math.atan2(ch.retreatDirX, ch.retreatDirZ);
      ch.rig.bodyGroup.rotation.x = -0.22;
      ch.rig.bodyGroup.rotation.z = 0.28;

      if (ch.phaseTimer <= 0) {
        this.clearActiveChopper();
        return;
      }
    }

    ch.rig.root.position.set(ch.x, ch.y, ch.z);
    ch.rig.root.rotation.y = ch.yaw;
    if (ch.rig.isPolice && ch.rig.policeLight === this.policeAirLight) {
      this.policeAirLight.position.set(ch.x, ch.y - 0.9, ch.z);
    }
    ch.rig.laserBeam.visible = false;
    if (chopperLaserActive && target) {
      ch.rig.root.updateMatrixWorld(true);
      const lockFactor =
        ch.phase === 'strafe'
          ? 1.0
          : ch.phase === 'orbit'
          ? THREE.MathUtils.clamp(1 - ch.phaseTimer / 2.6, 0.32, 0.96)
          : 0.22;
      this.targetingLasers.updateChannel({
        channelId: 'chopper',
        active: true,
        emitter: ch.rig.laserBeam,
        aimX: target.x,
        aimY: target.y + 0.85,
        aimZ: target.z,
        lockFactor,
        colorHex:
          ch.rig.laserColor ?? (ch.isPolice ? 0x3b82f6 : ch.friendly ? 0x38bdf8 : 0xff1e3a),
        nearRadius: ch.rig.isHelicopter === false ? 0.085 : 0.075,
        farRadius: ch.rig.isHelicopter === false ? 0.16 : 0.14,
        targetRacerId: target.id,
        racers: this.syncLaserTargets(),
        track: this.track,
        planet: this.planet,
        elapsed: this.elapsed,
        dt,
      });
    } else {
      this.targetingLasers.hide('chopper');
    }

    if (ch.rig.isPolice) {
      const mul = ch.phase === 'retreat' ? 0.45 : 1.0;
      const { redVal, blueVal } = updatePoliceStrobe(ch.rig.strobeRig, this.elapsed, mul);
      if (ch.rig.redBeaconMat) {
        ch.rig.redBeaconMat.color.setRGB(0.2 + redVal * 0.8, 0.02 + redVal * 0.08, 0.05 + redVal * 0.14);
      }
      if (ch.rig.blueBeaconMat) {
        ch.rig.blueBeaconMat.color.setRGB(0.04 + blueVal * 0.18, 0.1 + blueVal * 0.45, 0.24 + blueVal * 0.76);
      }
      if (ch.rig.policeLight && !ch.rig.strobeRig) {
        ch.rig.policeLight.color.setHex(redVal >= blueVal ? 0xff2244 : 0x3b82f6);
        ch.rig.policeLight.intensity = ch.phase === 'retreat' ? 0.35 : 1.05;
      }
      if (ch.rig.searchCone) {
        ch.rig.searchCone.visible = ch.phase !== 'retreat' && !!target;
        if (target && ch.rig.searchCone.visible) {
          const beamDist = Math.hypot(target.x - ch.x, target.y - ch.y, target.z - ch.z);
          const invParentScale = 1 / Math.max(0.1, ch.rig.root.scale.z);
          ch.rig.searchCone.scale.set(1, 1, Math.max(3, beamDist * invParentScale));
          ch.rig.searchCone.lookAt(target.x, target.y + 0.4, target.z);
        }
      }
    }

    const distFromPlayer = Math.hypot(ch.x - player.x, ch.z - player.z);
    const distFromCamera = Math.hypot(
      ch.x - this.camera.position.x,
      ch.y - this.camera.position.y,
      ch.z - this.camera.position.z,
    );
    const inChopperCutscene =
      this.cinematic.isActive &&
      (this.cinematic.mode === 'threat_intro' ||
        this.cinematic.mode === 'threat_chase' ||
        this.cinematic.mode === 'allied_strike');
    soundEngine.updateChopperAudio(
      true,
      Math.min(distFromPlayer, distFromCamera),
      ch.rig.isHelicopter !== false,
      inChopperCutscene,
    );
  }

  private spawnSiegeMissile(
    startX: number,
    startY: number,
    startZ: number,
    targetSample: { t: number; x: number; y: number; z: number; tx: number; tz: number; nx: number; nz: number; bankAngle: number },
    lat: number,
    attackerId: string,
  ): void {
    const tx = targetSample.x + targetSample.nx * lat;
    const ty = targetSample.y + Math.sin(targetSample.bankAngle) * lat;
    const tz = targetSample.z + targetSample.nz * lat;

    const mesh = buildHeavySiegeMissileMesh(false);
    mesh.position.set(startX, startY, startZ);
    this.scene.add(mesh);

    const targetZone = buildTargetZoneMesh(7.2, 0xff2233);
    targetZone.group.position.set(tx, ty + 0.06, tz);
    targetZone.group.rotation.y = Math.atan2(targetSample.tx, targetSample.tz);
    targetZone.group.rotation.z = -targetSample.bankAngle;
    this.scene.add(targetZone.group);

    soundEngine.playIncomingDelay('missile');
    this.siegeMissiles.push({
      mesh,
      targetZone,
      attackerId,
      isClusterCarrier: false,
      startX,
      startY,
      startZ,
      targetX: tx,
      targetY: ty,
      targetZ: tz,
      targetBankAngle: targetSample.bankAngle,
      targetTx: targetSample.tx,
      targetTz: targetSample.tz,
      duration: 1.48,
      elapsed: 0,
      radius: 7.6,
      damage: 42,
    });
  }

  private spawnClusterCarpet(
    startX: number,
    startY: number,
    startZ: number,
    centerSample: { t: number; x: number; y: number; z: number; tx: number; tz: number; nx: number; nz: number; bankAngle: number },
    lat: number,
    attackerId: string,
  ): void {
    const cx = centerSample.x + centerSample.nx * lat;
    const cy = centerSample.y + Math.sin(centerSample.bankAngle) * lat;
    const cz = centerSample.z + centerSample.nz * lat;

    const mesh = buildHeavySiegeMissileMesh(true);
    mesh.position.set(startX, startY, startZ);
    this.scene.add(mesh);

    const targetZone = buildTargetZoneMesh(4.6, 0xf59e0b);
    targetZone.group.position.set(cx, cy + 0.05, cz);
    targetZone.group.rotation.y = Math.atan2(centerSample.tx, centerSample.tz);
    targetZone.group.rotation.z = -centerSample.bankAngle;
    this.scene.add(targetZone.group);

    soundEngine.playIncomingDelay('cluster');
    this.siegeMissiles.push({
      mesh,
      targetZone,
      attackerId,
      isClusterCarrier: true,
      startX,
      startY,
      startZ,
      targetX: cx,
      targetY: cy + 16.5,
      targetZ: cz,
      targetBankAngle: centerSample.bankAngle,
      targetTx: centerSample.tx,
      targetTz: centerSample.tz,
      duration: 0.88,
      elapsed: 0,
      radius: 4.6,
      damage: 26,
    });
  }

  private spawnClusterScatterDrops(
    burstX: number,
    burstY: number,
    burstZ: number,
    attackerId: string,
  ): void {
    const baseProj = this.track.projectPoint(burstX, burstZ);
    const totalLen = Math.max(100, this.track.totalLength);
    // 7 staggered checkerboard drop points spread along 22..34m ahead
    const offsets: Array<{ dist: number; lat: number }> = [
      { dist: -6, lat: -5.4 },
      { dist: -1, lat: 4.6 },
      { dist: 4, lat: -1.4 },
      { dist: 10, lat: 6.2 },
      { dist: 15, lat: -6.0 },
      { dist: 21, lat: 1.8 },
      { dist: 26, lat: -3.2 },
    ];

    offsets.forEach((slot, idx) => {
      const sampleT = (((baseProj.t + slot.dist / totalLen) % 1) + 1) % 1;
      const sample = this.track.getSampleAtT(sampleT);
      const maxDropLat = Math.max(1.2, sample.halfWidth - 2.4);
      const lat = THREE.MathUtils.clamp(slot.lat, -maxDropLat, maxDropLat);
      const gx = sample.x + sample.nx * lat;
      const gy = sample.y + Math.sin(sample.bankAngle) * lat;
      const gz = sample.z + sample.nz * lat;

      const zone = buildTargetZoneMesh(4.2, 0xff2233);
      zone.group.position.set(gx, gy + 0.06, gz);
      zone.group.rotation.y = Math.atan2(sample.tx, sample.tz);
      zone.group.rotation.z = -sample.bankAngle;
      this.scene.add(zone.group);

      const bombMesh = buildProjectileMesh('scatter');
      bombMesh.scale.setScalar(1.35);
      bombMesh.position.set(burstX, burstY, burstZ);
      this.scene.add(bombMesh);

      this.clusterDrops.push({
        zone,
        bombMesh,
        attackerId,
        x: gx,
        y: gy,
        z: gz,
        startY: burstY,
        duration: 1.24 + idx * 0.11, // Guaranteed >= 1.2s danger ring visibility before detonation
        elapsed: 0,
        radius: 4.5,
        damage: 26,
        beeped: false,
      });
    });

    const player = this.racers[0];
    const dist = player ? Math.hypot(burstX - player.x, burstZ - player.z) : 0;
    soundEngine.playExplosion(0.85);
    if (dist < 140) {
      soundEngine.playBombCountdown(dist);
    }
  }

  private updateSiegeMissiles(dt: number): void {
    const player = this.racers[0];
    for (let i = this.siegeMissiles.length - 1; i >= 0; i--) {
      const m = this.siegeMissiles[i];
      m.elapsed += dt;
      const p = Math.min(1, m.elapsed / Math.max(0.01, m.duration));
      const prevP = Math.max(0, (m.elapsed - dt) / Math.max(0.01, m.duration));

      const arcH = m.isClusterCarrier ? 12 : 16;
      const posAt = (u: number) => ({
        x: THREE.MathUtils.lerp(m.startX, m.targetX, u),
        y: THREE.MathUtils.lerp(m.startY, m.targetY, u) + Math.sin(u * Math.PI) * arcH,
        z: THREE.MathUtils.lerp(m.startZ, m.targetZ, u),
      });

      const cur = posAt(p);
      const next = posAt(Math.min(1, p + 0.04));
      m.mesh.position.set(cur.x, cur.y, cur.z);
      m.mesh.lookAt(next.x, next.y, next.z);

      // Thick rocket exhaust smoke + ember trail
      if (Math.random() < 0.85) {
        const prev = posAt(prevP);
        this.spawnParticle(
          cur.x + (Math.random() - 0.5) * 0.4,
          cur.y + (Math.random() - 0.5) * 0.4,
          cur.z + (Math.random() - 0.5) * 0.4,
          (cur.x - prev.x) * -2,
          1.2 + Math.random() * 2.2,
          (cur.z - prev.z) * -2,
          0.55,
          1.0,
          m.isClusterCarrier ? 0.72 : 0.48,
          0.16,
        );
      }

      // Pulse & shrink danger ring
      const shrink = Math.max(0.18, 1 - p * 0.78);
      m.targetZone.innerRing.scale.setScalar(shrink);
      const pulse = 0.65 + Math.sin(this.elapsed * 20) * 0.35;
      m.targetZone.outerMat.opacity = 0.55 + pulse * 0.35;
      m.targetZone.fillMat.opacity = 0.14 + (1 - shrink) * 0.28;

      if (!m.cutsceneTriggered && !m.isClusterCarrier && m.duration - m.elapsed <= 0.24) {
        if (player && player.respawnTimer <= 0 && player.shieldTimer <= 0) {
          const distToPlayer = Math.hypot(player.x - m.targetX, player.z - m.targetZ);
          if (distToPlayer < m.radius * 0.92 && Math.abs(player.y - m.targetY) < 6) {
            m.cutsceneTriggered = true;
            this.triggerInevitableExplosionCutscene(m.targetX, m.targetY + 0.8, m.targetZ);
          }
        }
      }

      if (p >= 1) {
        if (m.isClusterCarrier) {
          this.spawnExplosion(cur.x, cur.y, cur.z, 26, 0.95);
          this.spawnClusterScatterDrops(cur.x, cur.y, cur.z, m.attackerId);
        } else {
          this.spawnExplosion(m.targetX, m.targetY + 0.5, m.targetZ, 52, 1.8, 'barrel');
          const pDist = player ? Math.hypot(m.targetX - player.x, m.targetZ - player.z) : 999;
          if (pDist < 42) {
            this.lastExplosiveHitAt = this.elapsed;
          }
          if (pDist < 55) {
            this.shakeIntensity = Math.max(this.shakeIntensity, pDist < 16 ? 1.1 : 0.65);
          }
          if (pDist < 14) {
            this.triggerSlowMo(0.24, 0.4);
          }

          for (const r of this.racers) {
            if (r.respawnTimer > 0 || r.shieldTimer > 0) continue;
            const dx = r.x - m.targetX;
            const dz = r.z - m.targetZ;
            const dist = Math.hypot(dx, dz);
            if (dist < m.radius && Math.abs(r.y - m.targetY) < 6) {
              const falloff = 1 - dist / m.radius;
              const nx = dx / (dist || 1);
              const nz = dz / (dist || 1);
              r.vy = Math.max(r.vy, 11.5 * falloff + 4.5);
              r.airborne = true;
              this.applyDamage(
                r,
                Math.round(m.damage * (0.45 + falloff * 0.55)),
                m.attackerId,
                nx * 20 * (0.5 + falloff),
                nz * 20 * (0.5 + falloff),
                true,
              );
            }
          }
        }

        this.scene.remove(m.mesh);
        disposeObject3D(m.mesh);
        this.scene.remove(m.targetZone.group);
        disposeObject3D(m.targetZone.group);
        this.siegeMissiles.splice(i, 1);
      }
    }
  }

  private updateClusterDrops(dt: number): void {
    const player = this.racers[0];
    for (let i = this.clusterDrops.length - 1; i >= 0; i--) {
      const c = this.clusterDrops[i];
      c.elapsed += dt;
      const p = Math.min(1, c.elapsed / Math.max(0.01, c.duration));

      // First half lingers high/spreads out horizontally, second half drops sharply onto asphalt
      const fallEase = p * p;
      const curY = THREE.MathUtils.lerp(c.startY, c.y + 0.4, fallEase);
      const horizLerp = Math.min(1, p * 1.65);
      const curX = THREE.MathUtils.lerp(c.x + (i % 2 === 0 ? -2.2 : 2.2), c.x, horizLerp);
      const curZ = THREE.MathUtils.lerp(c.z - 4, c.z, horizLerp);

      c.bombMesh.position.set(curX, curY, curZ);
      c.bombMesh.rotation.x += dt * 7.5;
      c.bombMesh.rotation.z += dt * 4.2;

      const shrink = Math.max(0.15, 1 - p * 0.82);
      c.zone.innerRing.scale.setScalar(shrink);
      c.zone.outerMat.opacity = 0.6 + Math.sin(this.elapsed * 26 + i) * 0.3;
      c.zone.fillMat.opacity = 0.16 + p * 0.28;

      if (!c.cutsceneTriggered && c.duration - c.elapsed <= 0.22) {
        if (player && player.respawnTimer <= 0 && player.shieldTimer <= 0) {
          const distToPlayer = Math.hypot(player.x - c.x, player.z - c.z);
          if (distToPlayer < c.radius * 0.85 && Math.abs(player.y - c.y) < 5) {
            c.cutsceneTriggered = true;
            this.triggerInevitableExplosionCutscene(c.x, c.y + 0.7, c.z);
          }
        }
      }

      if (p >= 1) {
        this.spawnExplosion(c.x, c.y + 0.4, c.z, 26, 1.15);
        const pDist = player ? Math.hypot(c.x - player.x, c.z - player.z) : 999;
        if (pDist < 36) {
          this.lastExplosiveHitAt = this.elapsed;
        }
        if (pDist < 110) {
          soundEngine.playClusterSubExplosion(pDist);
        }
        if (pDist < 40) {
          this.shakeIntensity = Math.max(this.shakeIntensity, pDist < 12 ? 0.68 : 0.35);
        }

        for (const r of this.racers) {
          if (r.respawnTimer > 0 || r.shieldTimer > 0) continue;
          const dx = r.x - c.x;
          const dz = r.z - c.z;
          const dist = Math.hypot(dx, dz);
          if (dist < c.radius && Math.abs(r.y - c.y) < 5) {
            const falloff = 1 - dist / c.radius;
            const nx = dx / (dist || 1);
            const nz = dz / (dist || 1);
            r.vy = Math.max(r.vy, 7.5 * falloff + 3.0);
            r.airborne = true;
            this.applyDamage(
              r,
              Math.round(c.damage * (0.5 + falloff * 0.5)),
              c.attackerId,
              nx * 14,
              nz * 14,
              true,
            );
          }
        }

        this.scene.remove(c.zone.group);
        disposeObject3D(c.zone.group);
        this.scene.remove(c.bombMesh);
        disposeObject3D(c.bombMesh);
        this.clusterDrops.splice(i, 1);
      }
    }
  }

  private spawnArtilleryLauncher(player: RacerState, attackMode: ThreatAttackMode): void {
    const proj = this.track.projectPoint(player.x, player.z);
    const totalLen = Math.max(100, this.track.totalLength);
    const artT = (proj.t + 96 / totalLen) % 1;
    const artSample = this.track.getSampleAtT(artT);
    const side = Math.random() > 0.5 ? 1 : -1;
    const lat = side * (artSample.halfWidth + 4.8);
    const ax = artSample.x + artSample.nx * lat;
    const az = artSample.z + artSample.nz * lat;
    const ay = Math.max(artSample.y - 0.35, this.track.getTerrainHeightAt(ax, az));

    const aimT = (artT + 46 / totalLen) % 1;
    const aimSample = this.track.getSampleAtT(aimT);

    const rig = buildMlrsArtilleryRig(this.planet.biomeTheme);
    rig.root.position.set(ax, ay, az);
    rig.root.rotation.y = Math.atan2(aimSample.x - ax, aimSample.z - az) * 0.35 + Math.atan2(artSample.tx, artSample.tz) * 0.65;
    this.scene.add(rig.root);
    const foundationPad = this.track.createDynamicFoundationForRig(
      rig.root,
      artSample,
      side as -1 | 1,
      { alwaysBuildPad: true, padMargin: 1.85, label: 'mlrs_turret' },
    );

    this.activeArtillery = {
      rig,
      attackMode,
      aimPos: {
        x: aimSample.x,
        y: aimSample.y,
        z: aimSample.z,
        tx: aimSample.tx,
        tz: aimSample.tz,
        bankAngle: aimSample.bankAngle,
      },
      x: ax,
      y: ay,
      z: az,
      phase: 'deploy',
      timer: 1.65,
      fired: false,
      muzzleFlashTimer: 0,
      foundationPad,
    };

    const tHud = getLocale(this.saveState.language).hud;
    this.triggerCallout(
      tHud.threatArtillery,
      tHud.artilleryIntro,
      'red',
    );
    soundEngine.playLockOnWarning('missile');
    if (this.phase === 'playing' && this.finishCamTimer <= 0) {
      this.cinematic.playArtilleryDeploy(
        rig.root,
        new THREE.Vector3(aimSample.x, aimSample.y, aimSample.z),
        tHud.artilleryIntro,
      );
    }
  }

  private updateArtillery(dt: number): void {
    const art = this.activeArtillery;
    if (!art) return;

    if (art.muzzleFlashTimer > 0) {
      art.muzzleFlashTimer -= dt;
      if (art.muzzleFlashTimer <= 0) {
        art.rig.muzzleGlow.visible = false;
      }
    }

    const desiredYawWorld = Math.atan2(art.aimPos.x - art.x, art.aimPos.z - art.z);
    if (art.rig.root.userData.glbReady) {
      // Static GLB chassis: lock turret/pod cleanly and rotate the whole vehicle smoothly toward aim
      art.rig.turretYaw.rotation.y = 0;
      art.rig.podPitch.rotation.x = 0;
      art.rig.root.rotation.y = THREE.MathUtils.lerp(art.rig.root.rotation.y, desiredYawWorld, 1 - Math.exp(-3.2 * dt));
    } else {
      const desiredLocalYaw = desiredYawWorld - art.rig.root.rotation.y;
      art.rig.turretYaw.rotation.y = THREE.MathUtils.lerp(art.rig.turretYaw.rotation.y, desiredLocalYaw, 1 - Math.exp(-6 * dt));
      art.rig.podPitch.rotation.x = THREE.MathUtils.lerp(art.rig.podPitch.rotation.x, -0.52, 1 - Math.exp(-4.5 * dt));
    }

    art.timer -= dt;
    if (art.phase === 'deploy' && art.timer <= 0) {
      art.phase = 'aim';
      art.timer = 0.4;
    } else if (art.phase === 'aim' && art.timer <= 0 && !art.fired) {
      art.fired = true;
      art.phase = 'cooldown';
      art.timer = 3.2;
      art.muzzleFlashTimer = 0.28;
      art.rig.muzzleGlow.visible = true;

      const muzzlePos = new THREE.Vector3();
      art.rig.muzzleGlow.getWorldPosition(muzzlePos);
      soundEngine.playWeaponFire('missile', 1.0);
      this.spawnSparks(muzzlePos.x, muzzlePos.y, muzzlePos.z, -art.aimPos.tx * 8, -art.aimPos.tz * 8, 16, 1.1);

      const player = this.racers[0];
      const aimT = player
        ? (this.track.projectPoint(player.x, player.z).t + 54 / Math.max(100, this.track.totalLength)) % 1
        : 0;
      const sample = player ? this.track.getSampleAtT(aimT) : { ...art.aimPos, t: 0, nx: 1, nz: 0 };
      const lat = (Math.random() - 0.5) * 8.0;

      if (art.attackMode === 'cluster_scatter') {
        this.spawnClusterCarpet(muzzlePos.x, muzzlePos.y, muzzlePos.z, sample, lat, 'mlrs_artillery');
      } else {
        this.spawnSiegeMissile(muzzlePos.x, muzzlePos.y, muzzlePos.z, sample, lat, 'mlrs_artillery');
      }
    } else if (art.phase === 'cooldown' && art.timer <= 0) {
      art.foundationPad?.dispose();
      this.scene.remove(art.rig.root);
      disposeObject3D(art.rig.root);
      this.activeArtillery = null;
    }
  }

  private spawnStrikeDrone(target: RacerState): void {
    const proj = this.track.projectPoint(target.x, target.z);
    const totalLen = Math.max(100, this.track.totalLength);
    const spawnT = (proj.t + 52 / totalLen) % 1;
    const s = this.track.getSampleAtT(spawnT);
    const lat = THREE.MathUtils.clamp((Math.random() - 0.5) * 10, -8, 8);
    const sx = s.x + s.nx * lat;
    const sy = s.y + 18.5;
    const sz = s.z + s.nz * lat;

    const rig = buildStrikeDroneRig(this.planet.biomeTheme);
    rig.root.position.set(sx, sy, sz);
    this.scene.add(rig.root);

    this.activeDrone = {
      rig,
      targetId: target.id,
      x: sx,
      y: sy,
      z: sz,
      vx: 0,
      vy: 0,
      vz: 0,
      phase: 'approach',
      timer: 0.9,
      lockX: target.x,
      lockY: target.y + 0.8,
      lockZ: target.z,
    };

    soundEngine.playLockOnWarning('chopper', 0.55);
    const tHud = getLocale(this.saveState.language).hud;
    const uk = this.saveState.language === 'uk';
    this.triggerCallout(
      tHud.threatDrone,
      uk ? `Наведення на ${target.name} — ухиляйся вбік або тисни Нітро!` : `Locked on ${target.name} — swerve or boost to dodge!`,
      'red',
    );
  }

  private syncLaserTargets(): readonly LaserRacerTarget[] {
    const racers = this.racers;
    const buf = this.laserTargetsBuf;
    while (buf.length < racers.length) {
      buf.push({
        id: '',
        carId: '',
        x: 0,
        y: 0,
        z: 0,
        heading: 0,
        pitch: 0,
        roll: 0,
        respawnTimer: 0,
        finish: 'metallic',
        isHover: false,
      });
    }
    buf.length = racers.length;
    for (let i = 0; i < racers.length; i++) {
      const r = racers[i];
      const slot = buf[i];
      slot.id = r.id;
      slot.carId = r.spec.id;
      slot.x = r.rig.root.position.x;
      slot.y = r.rig.root.position.y + r.rig.bodyGroup.position.y;
      slot.z = r.rig.root.position.z;
      slot.heading = r.heading;
      slot.pitch = r.rig.bodyGroup.rotation.x;
      slot.roll = r.rig.bodyGroup.rotation.z;
      slot.respawnTimer = r.respawnTimer;
      slot.finish = r.finish;
      slot.isHover = r.spec.hoverHeight > 0;
    }
    return buf;
  }

  private updateDrone(dt: number): void {
    const drone = this.activeDrone;
    if (!drone) {
      this.targetingLasers?.hide('drone');
      soundEngine.updateQuadcopterAudio(false, 999);
      return;
    }

    drone.rig.rotors.forEach((rot, idx) => {
      rot.rotation.y += dt * (idx % 2 === 0 ? 44 : -44);
    });
    const ledBlink = Math.sin(this.elapsed * 28) > 0;
    drone.rig.statusLedMat.color.setHex(ledBlink ? 0xff1e3a : 0xfacc15);

    const target = this.racers.find((r) => r.id === drone.targetId && r.respawnTimer <= 0);
    drone.timer -= dt;

    if (drone.phase === 'approach') {
      if (!target) {
        drone.phase = 'dive';
        drone.timer = 1.1;
      } else {
        const hoverX = target.x + Math.sin(target.heading) * 20;
        const hoverY = target.y + 11.5;
        const hoverZ = target.z + Math.cos(target.heading) * 20;
        const k = 1 - Math.exp(-5.0 * dt);
        drone.x = THREE.MathUtils.lerp(drone.x, hoverX, k);
        drone.y = THREE.MathUtils.lerp(drone.y, hoverY, k);
        drone.z = THREE.MathUtils.lerp(drone.z, hoverZ, k);
        drone.lockX = target.x;
        drone.lockY = target.y + 0.8;
        drone.lockZ = target.z;
        if (drone.timer <= 0) {
          drone.phase = 'lock';
          drone.timer = 0.65;
          soundEngine.playLockOnWarning('missile', 0.7);
        }
      }
    } else if (drone.phase === 'lock') {
      if (target) {
        // Predictive lock point tracks smoothly until final dive commit
        drone.lockX = THREE.MathUtils.lerp(drone.lockX, target.x + target.vx * 0.22, 1 - Math.exp(-6.5 * dt));
        drone.lockY = THREE.MathUtils.lerp(drone.lockY, target.y + 0.7, 1 - Math.exp(-6.5 * dt));
        drone.lockZ = THREE.MathUtils.lerp(drone.lockZ, target.z + target.vz * 0.22, 1 - Math.exp(-6.5 * dt));
      }
      if (drone.timer <= 0) {
        drone.phase = 'dive';
        drone.timer = 2.0;
        soundEngine.playIncomingDelay('drone');
        const dx = drone.lockX - drone.x;
        const dy = drone.lockY - drone.y;
        const dz = drone.lockZ - drone.z;
        const len = Math.hypot(dx, dy, dz) || 1;
        const diveSpeed = 76;
        drone.vx = (dx / len) * diveSpeed;
        drone.vy = (dy / len) * diveSpeed;
        drone.vz = (dz / len) * diveSpeed;
      }
    } else {
      // Final dive: weak damped steering at > 16m, commits to ballistic line inside 16m so Nitro / sharp turn dodges!
      if (target) {
        const distToTarget = Math.hypot(target.x - drone.x, target.y - drone.y, target.z - drone.z);
        if (distToTarget > 16 && !target.isBoostingNow) {
          const dx = target.x - drone.x;
          const dy = target.y + 0.7 - drone.y;
          const dz = target.z - drone.z;
          const len = Math.hypot(dx, dy, dz) || 1;
          const spd = Math.hypot(drone.vx, drone.vy, drone.vz) || 76;
          const k = 1 - Math.exp(-2.8 * dt);
          drone.vx = THREE.MathUtils.lerp(drone.vx, (dx / len) * spd, k);
          drone.vy = THREE.MathUtils.lerp(drone.vy, (dy / len) * spd, k);
          drone.vz = THREE.MathUtils.lerp(drone.vz, (dz / len) * spd, k);
        }
      }
      if (
        !drone.cutsceneTriggered &&
        target &&
        target.isPlayer &&
        target.respawnTimer <= 0 &&
        target.shieldTimer <= 0
      ) {
        const dx = target.x - drone.x;
        const dy = target.y + 0.7 - drone.y;
        const dz = target.z - drone.z;
        const dist = Math.hypot(dx, dy, dz);
        if (dist > 0.1 && dist < 11.0) {
          const dSpd = Math.hypot(drone.vx, drone.vy, drone.vz) || 1;
          const align = (dx * drone.vx + dy * drone.vy + dz * drone.vz) / (dist * dSpd);
          if (align > 0.86) {
            drone.cutsceneTriggered = true;
            this.triggerInevitableExplosionCutscene(target.x, target.y + 0.9, target.z);
          }
        }
      }
      drone.x += drone.vx * dt;
      drone.y += drone.vy * dt;
      drone.z += drone.vz * dt;
      drone.rig.bodyGroup.rotation.x = 0.45;
    }

    drone.rig.root.position.set(drone.x, drone.y, drone.z);
    if (drone.phase !== 'dive') {
      drone.rig.root.lookAt(drone.lockX, drone.lockY, drone.lockZ);
    } else {
      drone.rig.root.lookAt(drone.x + drone.vx, drone.y + drone.vy, drone.z + drone.vz);
    }
    const droneLaserActive = drone.phase !== 'dive' || ledBlink;
    drone.rig.laserBeam.visible = false;
    if (droneLaserActive) {
      drone.rig.root.updateMatrixWorld(true);
      const lx = target && drone.phase !== 'dive' ? target.x : drone.lockX;
      const ly = target && drone.phase !== 'dive' ? target.y + 0.78 : drone.lockY;
      const lz = target && drone.phase !== 'dive' ? target.z : drone.lockZ;
      this.targetingLasers.updateChannel({
        channelId: 'drone',
        active: true,
        emitter: drone.rig.laserBeam,
        aimX: lx,
        aimY: ly,
        aimZ: lz,
        lockFactor: drone.phase === 'dive' ? 1.0 : drone.phase === 'lock' ? 0.85 : 0.3,
        colorHex: 0xff1e3a,
        nearRadius: 0.06,
        farRadius: 0.115,
        targetRacerId: target?.id ?? null,
        racers: this.syncLaserTargets(),
        track: this.track,
        planet: this.planet,
        elapsed: this.elapsed,
        dt,
      });
    } else {
      this.targetingLasers.hide('drone');
    }

    const listenerCar = this.racers[0];
    if (listenerCar) {
      const dx = drone.x - listenerCar.x;
      const dy = drone.y - listenerCar.y;
      const dz = drone.z - listenerCar.z;
      const dist = Math.hypot(dx, dy, dz);
      const camEl = this.camera.matrixWorld.elements;
      const rx = camEl[0];
      const rz = camEl[2];
      const rLen = Math.hypot(rx, rz) || 1;
      const pan = THREE.MathUtils.clamp(((dx * rx + dz * rz) / rLen) / Math.max(8, dist), -0.92, 0.92);
      soundEngine.updateQuadcopterAudio(true, dist, pan, drone.phase);
    }

    const groundProj = this.track.projectDrivingSurface(drone.x, drone.z);
    const groundY =
      groundProj.sample.y +
      Math.sin(groundProj.sample.bankAngle) *
        THREE.MathUtils.clamp(groundProj.lateral, -groundProj.sample.halfWidth, groundProj.sample.halfWidth);
    let hitCar: RacerState | null = null;
    for (const r of this.racers) {
      if (r.respawnTimer > 0) continue;
      if (Math.hypot(r.x - drone.x, r.z - drone.z) < 2.9 && Math.abs(r.y + 0.8 - drone.y) < 2.4) {
        hitCar = r;
        break;
      }
    }

    if (hitCar || drone.y <= groundY + 0.45 || drone.timer <= -0.5) {
      this.spawnExplosion(drone.x, Math.max(groundY + 0.3, drone.y), drone.z, 38, 1.35, 'car');
      const player = this.racers[0];
      const pDist = player ? Math.hypot(drone.x - player.x, drone.z - player.z) : 999;
      if (pDist < 42) {
        this.shakeIntensity = Math.max(this.shakeIntensity, pDist < 12 ? 0.85 : 0.42);
      }
      for (const r of this.racers) {
        if (r.respawnTimer > 0 || r.shieldTimer > 0) continue;
        const dx = r.x - drone.x;
        const dz = r.z - drone.z;
        const d = Math.hypot(dx, dz);
        if (d < 5.5 && Math.abs(r.y - drone.y) < 4.0) {
          const nx = dx / (d || 1);
          const nz = dz / (d || 1);
          this.applyDamage(r, Math.round(34 * (1 - (d / 5.5) * 0.45)), 'kamikaze_drone', nx * 16, nz * 16, true);
        }
      }
      this.targetingLasers?.hide('drone');
      soundEngine.updateQuadcopterAudio(false, 999);
      this.scene.remove(drone.rig.root);
      disposeObject3D(drone.rig.root);
      this.activeDrone = null;
    }
  }

  private spawnRoadblock(player: RacerState): void {
    const proj = this.track.projectPoint(player.x, player.z);
    const totalLen = Math.max(100, this.track.totalLength);
    let rbT = (proj.t + 108 / totalLen) % 1;
    // Nudge roadblock forward if it would land inside a road gap or collapsing deck
    for (let attempt = 0; attempt < 6; attempt++) {
      const s = this.track.getSampleAtT(rbT);
      const hasGap = this.track.isPointOverPermanentGap(rbT, 0, s.halfWidth).gap !== null;
      const hasCol = this.track.collapsingSpecs.some((c) => rbT >= c.tStart - 0.008 && rbT <= c.tEnd + 0.008);
      if (!hasGap && !hasCol) break;
      rbT = (rbT + 0.018) % 1;
    }
    const sample = this.track.getSampleAtT(rbT);
    const trackYaw = Math.atan2(sample.tx, sample.tz);
    const latScale = sample.halfWidth / 11.4;

    // Block at most 1.5 lanes scaled to current sector width, leaving clear corridor
    const blockSide = Math.random() > 0.5 ? -1 : 1;
    const laneHint: 'left' | 'right' = blockSide === -1 ? 'right' : 'left';

    const cruisers: RoadblockCruiser[] = [];
    const cruiserSpecs = [
      { lat: blockSide * 7.2 * latScale, distOff: 0, yawOff: blockSide * -0.55 },
      { lat: blockSide * 2.5 * latScale, distOff: 4.5, yawOff: blockSide * -0.78 },
    ];
    cruiserSpecs.forEach((cs) => {
      const cx = sample.x + sample.nx * cs.lat + sample.tx * cs.distOff;
      const cz = sample.z + sample.nz * cs.lat + sample.tz * cs.distOff;
      const cy = sample.y + Math.sin(sample.bankAngle) * cs.lat;
      const rig = buildPoliceCruiserPropRig();
      const yaw = trackYaw + Math.PI * 0.5 + cs.yawOff;
      rig.root.position.set(cx, cy, cz);
      rig.root.rotation.y = yaw;
      rig.root.rotation.z = -sample.bankAngle * 0.5;
      this.scene.add(rig.root);
      cruisers.push({
        rig,
        x: cx,
        y: cy,
        z: cz,
        vx: 0,
        vy: 0,
        vz: 0,
        yaw,
        angVelY: 0,
        angVelX: 0,
        rotX: 0,
        knocked: false,
      });
    });

    const barriers: RoadblockBarrier[] = [];
    const barrierLats = [blockSide * 9.0 * latScale, blockSide * 4.8 * latScale];
    barrierLats.forEach((bl, idx) => {
      const bx = sample.x + sample.nx * bl - sample.tx * (3.2 + idx * 0.6);
      const bz = sample.z + sample.nz * bl - sample.tz * (3.2 + idx * 0.6);
      const by = sample.y + Math.sin(sample.bankAngle) * bl;
      const mesh = buildRoadblockBarrierMesh(this.textures);
      mesh.position.set(bx, by, bz);
      mesh.rotation.y = trackYaw;
      mesh.rotation.z = -sample.bankAngle;
      this.scene.add(mesh);
      barriers.push({ mesh, x: bx, y: by, z: bz, vx: 0, vy: 0, vz: 0, knocked: false });
    });

    const mines: RoadblockMine[] = [];
    [blockSide * 6.2 * latScale, blockSide * 1.6 * latScale].forEach((ml, idx) => {
      const mx = sample.x + sample.nx * ml + sample.tx * (7.2 + idx * 2.0);
      const mz = sample.z + sample.nz * ml + sample.tz * (7.2 + idx * 2.0);
      const my = sample.y + Math.sin(sample.bankAngle) * ml;
      const mesh = buildTrapMesh('mine');
      mesh.position.set(mx, my + 0.08, mz);
      this.scene.add(mesh);
      mines.push({ mesh, x: mx, y: my, z: mz, triggered: false });
    });

    // Spike strip placed near the edge of the roadblock leaving outer corridor free
    const spikeLat = blockSide * 0.3 * latScale;
    const spikeHalfWidth = 2.8 * Math.min(1.0, latScale);
    const spikeX = sample.x + sample.nx * spikeLat - sample.tx * 2.4;
    const spikeZ = sample.z + sample.nz * spikeLat - sample.tz * 2.4;
    const spikeY = sample.y + Math.sin(sample.bankAngle) * spikeLat;
    const spikeMesh = buildSpikeStripMesh(spikeHalfWidth * 2);
    spikeMesh.position.set(spikeX, spikeY + 0.05, spikeZ);
    spikeMesh.rotation.y = trackYaw;
    spikeMesh.rotation.z = -sample.bankAngle;
    this.scene.add(spikeMesh);

    this.roadblocks.push({
      cruisers,
      barriers,
      mines,
      spikeMesh,
      spikeX,
      spikeY,
      spikeZ,
      spikeNx: sample.nx,
      spikeNz: sample.nz,
      spikeHalfWidth,
      centerX: sample.x,
      centerY: sample.y,
      centerZ: sample.z,
      laneHint,
      life: 24.0,
    });

    const tHud = getLocale(this.saveState.language).hud;
    const hintText = laneHint === 'left' ? tHud.keepLeft : tHud.keepRight;
    this.triggerCallout(
      tHud.threatRoadblock,
      hintText,
      'red',
    );
    soundEngine.playLockOnWarning('chopper');
  }

  private updateRoadblocks(dt: number): void {
    const player = this.racers[0];

    for (let i = this.roadblocks.length - 1; i >= 0; i--) {
      const rb = this.roadblocks[i];
      rb.life -= dt;

      // Update cruisers: AAA optical lightbar strobes + knockback physics + collisions
      for (const c of rb.cruisers) {
        const { redVal, blueVal } = updatePoliceStrobe(c.rig.strobeRig, this.elapsed, c.knocked ? 0.55 : 1.0);
        c.rig.redMat.color.setRGB(0.16 + redVal * 0.84, 0.01 + redVal * 0.06, 0.02 + redVal * 0.12);
        c.rig.blueMat.color.setRGB(0.01 + blueVal * 0.02, 0.04 + blueVal * 0.30, 0.18 + blueVal * 0.82);

        if (c.knocked) {
          c.vy -= 30 * dt;
          c.x += c.vx * dt;
          c.y += c.vy * dt;
          c.z += c.vz * dt;
          c.yaw += c.angVelY * dt;
          c.rotX += c.angVelX * dt;
          const floorY = this.track.getTerrainHeightAt(c.x, c.z);
          if (c.y < floorY) {
            c.y = floorY;
            c.vy = Math.abs(c.vy) * 0.28;
            c.vx *= 0.65;
            c.vz *= 0.65;
          }
          c.rig.root.position.set(c.x, c.y, c.z);
          c.rig.root.rotation.set(c.rotX, c.yaw, 0);
          continue;
        }

        for (const r of this.racers) {
          if (r.respawnTimer > 0 || r.airborne) continue;
          const dx = c.x - r.x;
          const dz = c.z - r.z;
          const dist = Math.hypot(dx, dz);
          if (dist < 4.15 && Math.abs(r.y - c.y) < 2.9) {
            c.knocked = true;
            const speed = Math.max(22, Math.hypot(r.vx, r.vz));
            const nx = dx / (dist || 1);
            const nz = dz / (dist || 1);
            c.vx = r.vx * 1.15 + nx * 16;
            c.vy = 7.5 + Math.min(8, speed * 0.14);
            c.vz = r.vz * 1.15 + nz * 16;
            c.angVelY = (Math.random() > 0.5 ? 1 : -1) * 5.8;
            c.angVelX = 2.4;

            soundEngine.playCarCollision(0.95);
            this.spawnSparks(c.x, c.y + 0.9, c.z, -r.vx * 0.4, -r.vz * 0.4, 22, 1.35);

            const isHeavyRam = r.isBoostingNow || r.spec.id === 'battle_trak';
            r.vx *= isHeavyRam ? 0.84 : 0.64;
            r.vz *= isHeavyRam ? 0.84 : 0.64;
            if (r.isPlayer && !isHeavyRam && Math.hypot(r.vx, r.vz) < 24) {
              soundEngine.playGlassShatter(0, 0, 0.8);
            }
            if (r.shieldTimer <= 0) {
              this.applyDamage(r, isHeavyRam ? 6 : 14, 'police_roadblock', -nx * 8, -nz * 8, false);
            }
            if (r.isPlayer) {
              this.shakeIntensity = Math.max(this.shakeIntensity, 0.72);
              this.cash += 75;
              this.raceEarnings += 75;
              const uk = this.saveState.language === 'uk';
              this.triggerCallout(
                uk ? 'ТАРАН БЛОКПОСТА! +$75' : 'ROADBLOCK SMASH! +$75',
                uk ? 'Патруль знесено з траси!' : 'Patrol cruiser sent flying!',
                'gold',
              );
            }
            break;
          }
        }
      }

      // Barriers
      for (const b of rb.barriers) {
        if (b.knocked) {
          b.vy -= 32 * dt;
          b.x += b.vx * dt;
          b.y += b.vy * dt;
          b.z += b.vz * dt;
          b.mesh.position.set(b.x, b.y, b.z);
          b.mesh.rotation.x += dt * 4.5;
          continue;
        }
        for (const r of this.racers) {
          if (r.respawnTimer > 0 || r.airborne) continue;
          const dx = b.x - r.x;
          const dz = b.z - r.z;
          const dist = Math.hypot(dx, dz);
          if (dist < 2.65 && Math.abs(r.y - b.y) < 2.2) {
            b.knocked = true;
            b.vx = r.vx * 1.1;
            b.vy = 8.0;
            b.vz = r.vz * 1.1;
            soundEngine.playCarCollision(0.75);
            this.spawnSparks(b.x, b.y + 0.6, b.z, 0, 0, 14, 1.1);
            r.vx *= 0.72;
            r.vz *= 0.72;
            if (r.isPlayer && Math.hypot(r.vx, r.vz) < 22) {
              soundEngine.playGlassShatter(0, 0, 0.74);
            }
            if (r.shieldTimer <= 0) {
              this.applyDamage(r, 12, 'roadblock_barrier', 0, 0, false);
            }
            break;
          }
        }
      }

      // Roadblock mines
      for (const m of rb.mines) {
        if (m.triggered) continue;
        for (const r of this.racers) {
          if (r.respawnTimer > 0 || r.airborne || r.shieldTimer > 0) continue;
          if (Math.hypot(r.x - m.x, r.z - m.z) < 2.55 && Math.abs(r.y - m.y) < 2.4) {
            m.triggered = true;
            m.mesh.visible = false;
            this.spawnExplosion(m.x, m.y + 0.4, m.z, 26, 1.1);
            r.vy = 10.5;
            r.airborne = true;
            this.applyDamage(r, 28, 'roadblock_mine', 0, 0, true);
            break;
          }
        }
      }

      // Spike strip
      for (const r of this.racers) {
        if (r.respawnTimer > 0 || r.airborne || r.spikeSlowTimer > 2.2) continue;
        const dx = r.x - rb.spikeX;
        const dz = r.z - rb.spikeZ;
        const alongStrip = Math.abs(dx * rb.spikeNx + dz * rb.spikeNz);
        const acrossStrip = Math.abs(dx * -rb.spikeNz + dz * rb.spikeNx);
        if (alongStrip < rb.spikeHalfWidth + 0.6 && acrossStrip < 1.35 && Math.abs(r.y - rb.spikeY) < 2.0) {
          r.spikeSlowTimer = 2.6;
          soundEngine.playTrapDrop();
          this.spawnSparks(r.x, r.y + 0.2, r.z, -r.vx * 0.4, -r.vz * 0.4, 16, 1.1);
          if (r.isPlayer) {
            this.shakeIntensity = Math.max(this.shakeIntensity, 0.35);
            const uk = this.saveState.language === 'uk';
            this.triggerCallout(
              uk ? 'ШИПИ НА ТРАСІ!' : 'SPIKE STRIP HIT!',
              uk ? 'Швидкість і зчеплення тимчасово знижено' : 'Speed & grip temporarily reduced',
              'red',
            );
          }
        }
      }

      // Despawn when expired or player has cleanly cleared the roadblock by >120m
      const distSqFromPlayer = player
        ? (rb.centerX - player.x) ** 2 + (rb.centerZ - player.z) ** 2
        : 0;
      const behindPlayer =
        player &&
        distSqFromPlayer > 110 * 110 &&
        rb.life < 20.0;

      if (rb.life <= 0 || behindPlayer) {
        rb.cruisers.forEach((c) => {
          this.scene.remove(c.rig.root);
          disposeObject3D(c.rig.root);
        });
        rb.barriers.forEach((b) => {
          this.scene.remove(b.mesh);
          disposeObject3D(b.mesh);
        });
        rb.mines.forEach((m) => {
          this.scene.remove(m.mesh);
          disposeObject3D(m.mesh);
        });
        this.scene.remove(rb.spikeMesh);
        disposeObject3D(rb.spikeMesh);
        this.roadblocks.splice(i, 1);
      }
    }
  }

  private updateTraps(dt: number): void {
    for (let i = this.traps.length - 1; i >= 0; i--) {
      const tr = this.traps[i];
      tr.life -= dt;
      if (tr.armTimer > 0) tr.armTimer -= dt;

      // If dropped while airborne, fall rapidly onto road surface so it never floats!
      if (!tr.landed) {
        tr.vy -= 36 * dt;
        tr.y += tr.vy * dt;
        if (tr.y <= tr.groundY) {
          tr.y = tr.groundY;
          tr.vy = 0;
          tr.landed = true;
        }
        tr.mesh.position.y = tr.y;
      }

      let triggered = false;
      if (tr.landed && tr.armTimer <= 0) {
        // Pre-impact live close-up: if an enemy or cop is barreling straight toward a player mine behind us,
        // snap the rear mirror camera right next to the mine BEFORE detonation so the player sees the approach + blast!
        if (
          tr.ownerId === 'player' &&
          !this.rearKillcamActive &&
          this.rearKillcamCooldown <= 0 &&
          this.cameraMode === 'hood' &&
          this.phase === 'playing' &&
          !this.cinematic.isActive
        ) {
          for (const r of this.racers) {
            if (r.isPlayer || r.respawnTimer > 0 || r.shieldTimer > 0) continue;
            const dx = tr.x - r.x;
            const dz = tr.z - r.z;
            const dist = Math.hypot(dx, dz);
            if (dist > 2.2 && dist < 16.5) {
              const rSpd = Math.hypot(r.vx, r.vz);
              if (rSpd > 8) {
                const headingDot = (dx * r.vx + dz * r.vz) / (dist * rSpd);
                if (headingDot > 0.68) {
                  const uk = this.saveState.language === 'uk';
                  this.tryTriggerRearApproach(
                    tr.x,
                    tr.y + 0.55,
                    tr.z,
                    r.x,
                    r.y + 1.0,
                    r.z,
                    uk ? 'ЗАХОПЛЕННЯ · МІНА' : 'MINE LOCK',
                    r.id,
                    null,
                  );
                  break;
                }
              }
            }
          }
          if (!this.rearKillcamActive && this.trafficEvents) {
            const cops = this.trafficEvents.getPursuitCops();
            for (let ci = 0; ci < cops.length; ci++) {
              const cop = cops[ci];
              const dx = tr.x - cop.x;
              const dz = tr.z - cop.z;
              const dist = Math.hypot(dx, dz);
              if (dist > 2.2 && dist < 16.5) {
                const copSpd = Math.hypot(cop.vx, cop.vz);
                if (copSpd > 8) {
                  const headingDot = (dx * cop.vx + dz * cop.vz) / (dist * copSpd);
                  if (headingDot > 0.68) {
                    const uk = this.saveState.language === 'uk';
                    this.tryTriggerRearApproach(
                      tr.x,
                      tr.y + 0.55,
                      tr.z,
                      cop.x,
                      cop.y + 1.0,
                      cop.z,
                      uk ? 'ЗАХОПЛЕННЯ · КОП' : 'PURSUIT LOCK',
                      null,
                      cop.id,
                    );
                    break;
                  }
                }
              }
            }
          }
        }
        for (const r of this.racers) {
          if (r.respawnTimer > 0 || r.shieldTimer > 0 || r.airborne) continue;
          if (r.isPlayer && this.isAlliedAutopilotActive()) continue;
          if (r.id === tr.ownerId && tr.life > 18.0) continue;
          if (Math.hypot(r.x - tr.x, r.z - tr.z) < 3.4) {
            triggered = true;
            const trapSpec = REAR_WEAPONS.find((w) => w.id === tr.kind) ?? REAR_WEAPONS[0];
            if (trapSpec.effect === 'spin') {
              r.spinTimer = 0.8;
              r.vx *= 0.55;
              r.vz *= 0.55;
              this.applyDamage(r, trapSpec.damage, tr.ownerId, 0, 0, false);
            } else if (trapSpec.effect === 'knockback') {
              const fx = Math.sin(r.heading);
              const fz = Math.cos(r.heading);
              r.repulseTimer = 0.55;
              r.vx = -fx * 36;
              r.vz = -fz * 36;
              r.vy = 6.5;
              r.airborne = true;
              soundEngine.playRepulsor();
              this.applyDamage(r, trapSpec.damage, tr.ownerId, 0, 0, false);
            } else {
              r.vy = 11.5;
              r.airborne = true;
              r.spinTimer = 0.55;
              this.applyDamage(r, trapSpec.damage, tr.ownerId, 0, 0, true);
            }
            if (tr.ownerId === 'player' && !r.isPlayer) {
              const uk = this.saveState.language === 'uk';
              this.tryTriggerRearKillcam(
                r.x,
                r.y + 1.0,
                r.z,
                uk ? 'ПІДРИВ НА МІНІ' : 'MINE IMPACT',
                r.id,
                false,
                tr.x,
                tr.y + 0.5,
                tr.z,
              );
            }
            break;
          }
        }
        if (!triggered && this.trafficEvents) {
          let hitCopX = tr.x;
          let hitCopY = tr.y + 1.0;
          let hitCopZ = tr.z;
          let hitCopId: string | null = null;
          let bestCopDist = 5.5;
          const copsBefore = this.trafficEvents.getPursuitCops();
          for (let ci = 0; ci < copsBefore.length; ci++) {
            const c = copsBefore[ci];
            const d = Math.hypot(c.x - tr.x, c.z - tr.z);
            if (d < bestCopDist) {
              bestCopDist = d;
              hitCopX = c.x;
              hitCopY = c.y + 1.0;
              hitCopZ = c.z;
              hitCopId = c.id;
            }
          }
          const trapSpec = REAR_WEAPONS.find((w) => w.id === tr.kind) ?? REAR_WEAPONS[0];
          if (
            this.trafficEvents.applyTrapHitToCops(
              tr.x,
              tr.z,
              5.5,
              trapSpec.effect === 'spin' ? 'spin' : trapSpec.effect === 'knockback' ? 'knockback' : 'explode',
              trapSpec.damage,
              tr.ownerId,
            )
          ) {
            triggered = true;
            if (trapSpec.effect === 'knockback') {
              soundEngine.playRepulsor();
            }
            if (tr.ownerId === 'player') {
              const uk = this.saveState.language === 'uk';
              this.tryTriggerRearKillcam(
                hitCopX,
                hitCopY,
                hitCopZ,
                uk ? 'ПІДРИВ ПЕРЕСЛІДУВАЧА' : 'PURSUIT BLAST',
                null,
                false,
                tr.x,
                tr.y + 0.5,
                tr.z,
                hitCopId,
              );
            }
          }
        }
      }

      if (triggered || tr.life <= 0) {
        if (triggered) this.spawnExplosion(tr.x, tr.y, tr.z, 26);
        this.scene.remove(tr.mesh);
        this.traps.splice(i, 1);
      }
    }
  }

  private applyDamage(
    target: RacerState,
    amount: number,
    attackerId: string,
    knockX: number,
    knockZ: number,
    heavyLaunch: boolean,
    suppressArmorSfx = false,
  ): void {
    target.hp = Math.max(0, target.hp - amount);
    target.vx += knockX;
    target.vz += knockZ;
    target.vx *= 0.72;
    target.vz *= 0.72;
    if (heavyLaunch && !target.airborne) {
      target.vy = 9.5;
      target.airborne = true;
    }
    target.damageFlashTimer = 0.22;
    target.damageFlashRed = true;
    target.bodyTiltVel += (Math.random() > 0.5 ? 1 : -1) * 7.5;
    target.rig.updateHpBar(target.hp / target.maxHp);

    if (target.isPlayer) {
      this.lastExplosiveHitAt = this.elapsed;
    }
    if (target.isPlayer || attackerId === 'player') {
      if (target.hp > 0 && !suppressArmorSfx) {
        soundEngine.playArmorHit(heavyLaunch || amount >= 35);
      }
      this.shakeIntensity = Math.max(this.shakeIntensity, target.hp <= 0 ? 0.85 : 0.78);
      this.hitstopTimer = target.hp <= 0 ? 0.05 : 0.04;
    }

    if (target.hp <= 0) {
      target.respawnTimer = 3.2; // significant time penalty on track!
      this.spawnExplosion(target.x, target.y, target.z, 44, 1.5, 'car');
      if (!target.isPlayer) {
        const camEls = this.camera.matrixWorld.elements;
        const dx = target.x - this.camera.position.x;
        const dz = target.z - this.camera.position.z;
        const dist = Math.hypot(dx, dz);
        const pan = dist > 0.5 ? (dx * camEls[0] + dz * camEls[2]) / dist : 0;
        soundEngine.playGlassShatter(pan, dist, 0.85);
      }
      if (this.planet.isBossDuel && !target.isPlayer) {
        soundEngine.playBassDowner('boss_fall', 1.0);
      }
      this.triggerSlowMo(0.38, 0.28);

      if (attackerId === 'player' && !target.isPlayer) {
        const ukKill = this.saveState.language === 'uk';
        this.tryTriggerRearKillcam(
          target.x,
          target.y + 1.2,
          target.z,
          ukKill ? 'ЗНИЩЕННЯ ЗЗАДУ' : 'REAR TAKEDOWN',
          target.id,
          false,
        );
        this.takedowns += 1;
        const isNemesis = this.nemesisId === target.id;
        const bounty = isNemesis ? 540 : 180;
        this.cash += bounty;
        this.raceEarnings += bounty;
        this.addStrikePoints(isNemesis ? 60 : 42);
        if (isNemesis) {
          this.nemesisId = null;
          target.rig.setNemesis(false);
          const pl = this.racers[0];
          if (pl) pl.nitro = 100;
          const uk = this.saveState.language === 'uk';
          this.triggerCallout(
            uk ? `НЕМЕЗІДУ ЗНИЩЕНО! +$${bounty}` : `NEMESIS SLAIN! +$${bounty}`,
            uk ? `${target.name} розгромлено · 3X Нагорода і Повне Нітро!` : `${target.name} crushed · 3X Bounty & Full Nitro!`,
            'gold',
            uk ? 'Немезіду знищено! Потрійна нагорода!' : 'Nemesis eliminated! Triple bounty!',
            true,
          );
        } else if (!this.firstBloodDone) {
          this.firstBloodDone = true;
          const uk = this.saveState.language === 'uk';
          this.triggerCallout(
            uk ? `ПЕРШЕ ЗНИЩЕННЯ! +$${bounty}` : `FIRST BLOOD! +$${bounty}`,
            uk ? `${target.name} вибув із боротьби!` : `${target.name} wiped out!`,
            'gold',
            uk ? `Перше знищення! ${target.name} підбито!` : `First blood! ${target.name} wiped out!`,
            true,
          );
        } else {
          const uk = this.saveState.language === 'uk';
          this.triggerCallout(
            uk ? `${target.name.toUpperCase()} ЗНИЩЕНО! +$${bounty}` : `${target.name.toUpperCase()} WIPED OUT! +$${bounty}`,
            uk ? 'Суперник затриманий на 3 с' : 'Rival delayed 3s',
            'gold',
            uk ? `${target.name} знищено!` : `${target.name} wiped out!`,
          );
        }
      } else if (target.isPlayer) {
        this.playerWrecks += 1;
        if (this.phase === 'playing' && this.finishCamTimer <= 0 && !target.finished) {
          target.respawnTimer = 99;
          const tHud = getLocale(this.saveState.language).hud;
          this.cinematic.playWreckedSequence(
            new THREE.Vector3(target.x, target.y, target.z),
            tHud.wreckedCaption,
            () => {
              target.respawnTimer = 0.01;
            },
          );
        }
        const attacker = this.racers.find((r) => r.id === attackerId && !r.isPlayer);
        const uk = this.saveState.language === 'uk';
        if (attacker) {
          this.racers.forEach((r) => r.rig.setNemesis(r.id === attacker.id));
          this.nemesisId = attacker.id;
          this.triggerCallout(
            uk ? `ВОРОГ: ${attacker.name.toUpperCase()}!` : `NEMESIS: ${attacker.name.toUpperCase()}!`,
            uk ? 'Знищ його за 3X Кешу та Повне Нітро!' : 'Destroy them for 3X Cash & Full Nitro!',
            'red',
            uk ? `Вас підбив ${attacker.name}! Помста активована!` : `Destroyed by ${attacker.name}! Revenge target marked!`,
            true,
          );
        } else {
          this.triggerCallout(
            uk ? 'АВТО ЗНИЩЕНО!' : 'VEHICLE DESTROYED!',
            uk ? 'Повернення на трасу...' : 'Pit drop respawning...',
            'red',
            uk ? 'Авто знищено!' : 'Vehicle destroyed!',
          );
        }
      }
    } else if (attackerId === 'player' && !target.isPlayer) {
      this.cash += 40;
      this.raceEarnings += 40;
      this.addStrikePoints(22);
      const uk = this.saveState.language === 'uk';
      this.triggerCallout(
        uk ? 'ПРЯМЕ ВЛУЧАННЯ! +$40' : 'DIRECT HIT! +$40',
        `${target.name} HP: ${Math.round(target.hp)}`,
        'cyan',
      );
    }
  }

  private resolveCarToCarCollisions(): void {
    const contact = this._obbContact;
    for (let i = 0; i < this.racers.length; i++) {
      const a = this.racers[i];
      if (a.respawnTimer > 0 || a.shieldTimer > 0) continue;
      const aDims = getVehicleObbHalfExtents(a.spec.id);
      for (let j = i + 1; j < this.racers.length; j++) {
        const b = this.racers[j];
        if (b.respawnTimer > 0 || b.shieldTimer > 0) continue;
        const bDims = getVehicleObbHalfExtents(b.spec.id);

        const dx = b.x - a.x;
        const dz = b.z - a.z;
        const dist = Math.hypot(dx, dz);

        // Roof-Slam Takedown check when one car lands on top of another!
        if (dist < 2.95) {
          const aSlamsB = a.airborne && a.vy < -1.5 && a.y > b.y + 1.05 && a.y < b.y + 3.2;
          const bSlamsA = b.airborne && b.vy < -1.5 && b.y > a.y + 1.05 && b.y < a.y + 3.2;
          if (aSlamsB || bSlamsA) {
            const slammer = aSlamsB ? a : b;
            const victim = aSlamsB ? b : a;
            if (victim.ramHitCooldown <= 0 && victim.shieldTimer <= 0) {
              victim.ramHitCooldown = 0.65;
              victim.squashTimer = 0.45;
              victim.spinTimer = 0.45;
              slammer.vy = 11.5;
              slammer.vx += Math.sin(slammer.heading) * 10;
              slammer.vz += Math.cos(slammer.heading) * 10;
              this.spawnSparks(victim.x, victim.y + 1.2, victim.z, 0, 0, 18, 1.3);
              this.applyDamage(victim, 30, slammer.id, 0, 0, false);
              if (slammer.isPlayer) {
                this.cash += 90;
                this.raceEarnings += 90;
                this.addStrikePoints(25);
                const uk = this.saveState.language === 'uk';
                this.triggerCallout(
                  uk ? 'ТАРАН ЗГОРИ! +$90' : 'ROOF SLAM! +$90',
                  uk ? `Розчавлено ${victim.name} зверху!` : `Crushed ${victim.name} from above!`,
                  'gold',
                  uk ? 'Таран згори!' : 'Roof slam!',
                  true,
                );
              }
            }
            continue;
          }
        }

        if (Math.abs(a.y - b.y) > 2.4) continue;
        if (
          testObbOverlap2D(
            a.x,
            a.z,
            a.heading,
            aDims.halfLen,
            aDims.halfW,
            b.x,
            b.z,
            b.heading,
            bDims.halfLen,
            bDims.halfW,
            contact,
          )
        ) {
          const nx = contact.nx;
          const nz = contact.nz;
          const invMassA = 1 / a.handling.mass;
          const invMassB = 1 / b.handling.mass;
          const invMassSum = invMassA + invMassB;
          const ratioA = invMassA / invMassSum;
          const ratioB = invMassB / invMassSum;
          const totalPush = contact.overlap + 0.04;
          a.x -= nx * totalPush * ratioA;
          a.z -= nz * totalPush * ratioA;
          b.x += nx * totalPush * ratioB;
          b.z += nz * totalPush * ratioB;

          const relVx = b.vx - a.vx;
          const relVz = b.vz - a.vz;
          const sepVel = relVx * nx + relVz * nz;
          if (sepVel < 0) {
            const closing = -sepVel;
            const aPush = a.vx * nx + a.vz * nz;
            const bPush = -(b.vx * nx + b.vz * nz);
            const aNitroRam = a.isBoostingNow && aPush > 8;
            const bNitroRam = b.isBoostingNow && bPush > 8;

            const baseImpulse = Math.max(4.5, closing * 1.15);
            const aMult = bNitroRam ? 2.0 : 1.0;
            const bMult = aNitroRam ? 2.0 : 1.0;

            a.vx -= nx * baseImpulse * aMult * ratioA * 1.45;
            a.vz -= nz * baseImpulse * aMult * ratioA * 1.45;
            b.vx += nx * baseImpulse * bMult * ratioB * 1.45;
            b.vz += nz * baseImpulse * bMult * ratioB * 1.45;

            // Suspension roll shock + pooled metallic sparks at exact contact surface
            const rollSign = Math.sin(a.heading) * nz - Math.cos(a.heading) * nx >= 0 ? 1 : -1;
            a.bodyTiltVel += rollSign * Math.min(9, (2.5 + closing * 0.28) * (0.65 + ratioA * 0.7));
            b.bodyTiltVel -= rollSign * Math.min(9, (2.5 + closing * 0.28) * (0.65 + ratioB * 0.7));

            if (closing > 5 || aNitroRam || bNitroRam) {
              this.emitGuardrailSparks(
                contact.contactX,
                (a.y + b.y) * 0.5 + 0.72,
                contact.contactZ,
                aNitroRam ? nx : -nx,
                aNitroRam ? nz : -nz,
                aNitroRam || bNitroRam ? 14 : 9,
                aNitroRam || bNitroRam ? 1.25 : 1.0,
              );
            }

            // Nitro Ramming Damage + Hull Flash
            if (aNitroRam && b.ramHitCooldown <= 0 && b.shieldTimer <= 0) {
              const ramDmg = Math.round(12 * a.handling.ramDamageMult);
              b.ramHitCooldown = 0.55;
              b.damageFlashTimer = 0.24;
              b.damageFlashRed = true;
              this.applyDamage(b, ramDmg, a.id, nx * 10, nz * 10, false);
              if (a.isPlayer) {
                this.addStrikePoints(12);
                const uk = this.saveState.language === 'uk';
                this.triggerCallout(
                  uk ? 'НІТРО-ТАРАН!' : 'NITRO RAM!',
                  uk ? `Збито ${b.name}!` : `Slammed ${b.name}!`,
                  'gold',
                );
              }
            }
            if (bNitroRam && a.ramHitCooldown <= 0 && a.shieldTimer <= 0) {
              const ramDmg = Math.round(12 * b.handling.ramDamageMult);
              a.ramHitCooldown = 0.55;
              a.damageFlashTimer = 0.24;
              a.damageFlashRed = true;
              this.applyDamage(a, ramDmg, b.id, -nx * 10, -nz * 10, false);
            }

            if (a.isPlayer || b.isPlayer) {
              if (closing > 1.8) {
                soundEngine.playCarCollision(Math.min(1, closing / 20));
              }
              const sAmt = aNitroRam || bNitroRam ? 0.58 : Math.min(0.45, 0.16 + closing * 0.015);
              this.shakeIntensity = Math.max(this.shakeIntensity, sAmt);
              const kickSign = a.isPlayer ? -1 : 1;
              this.shakeKickX = THREE.MathUtils.clamp(this.shakeKickX + nx * kickSign * sAmt * 0.75, -1.2, 1.2);
              this.shakeKickZ = THREE.MathUtils.clamp(this.shakeKickZ + nz * kickSign * sAmt * 0.75, -1.2, 1.2);
            }
          }
        }
      }
    }
  }

  private snapCameraToPlayer(): void {
    const player = this.racers[0];
    if (!player) return;
    this.camLeadX = 0;
    this.camLeadZ = 0;
    this.fpAirCamBlend = 0;
    this.fpAirCamHold = 0;
    this.fpAirCamInit = false;
    this.fpRoadLookInit = false;
    _camLook.set(player.x, player.y + 1.4, player.z);
    this.camera.position.set(player.x + 38, player.y + 44, player.z + 38);
    const camFloor = this.track.getTerrainHeightAt(this.camera.position.x, this.camera.position.z);
    if (this.camera.position.y < camFloor + 12) {
      this.camera.position.y = camFloor + 12;
    }
    this.camera.lookAt(_camLook);
    this.resetAllOccluders();
    this.updateOccluders(1.0);
  }

  private resetAllOccluders(): void {
    if (!this.track) return;
    for (const occ of this.track.occluders) {
      occ.opacity = 1;
      if (occ.faded) {
        for (const entry of occ.entries) {
          entry.mesh.material = entry.opaqueMat;
          entry.mesh.renderOrder = 0;
        }
        occ.faded = false;
      }
    }
  }

  private cloneMaterialForFade(mat: THREE.Material): THREE.Material {
    const cloned = mat.clone();
    cloned.transparent = true;
    cloned.depthWrite = false;
    cloned.opacity = 1;
    cloned.needsUpdate = true;
    return cloned;
  }

  private setFadeOpacity(occ: OccluderProp, opacity: number): void {
    if (!occ.faded) {
      for (const entry of occ.entries) {
        if (!entry.fadeMat) {
          entry.fadeMat = Array.isArray(entry.opaqueMat)
            ? entry.opaqueMat.map((m) => this.cloneMaterialForFade(m))
            : this.cloneMaterialForFade(entry.opaqueMat);
        }
        entry.mesh.material = entry.fadeMat;
        entry.mesh.renderOrder = 20;
      }
      occ.faded = true;
    }
    for (const entry of occ.entries) {
      const fm = entry.fadeMat;
      if (!fm) continue;
      if (Array.isArray(fm)) {
        for (const m of fm) m.opacity = opacity;
      } else {
        fm.opacity = opacity;
      }
    }
  }

  private updateOccluders(dt: number): void {
    const player = this.racers[0];
    if (!player || !this.track) return;

    const camX = this.camera.position.x;
    const camY = this.camera.position.y;
    const camZ = this.camera.position.z;
    const tgtX = player.x;
    const tgtY = player.y + 1.4;
    const tgtZ = player.z;

    const dx = tgtX - camX;
    const dy = tgtY - camY;
    const dz = tgtZ - camZ;
    const xzLenSq = dx * dx + dz * dz || 1;

    const occluders = this.track.occluders;
    for (let i = 0; i < occluders.length; i++) {
      const occ = occluders[i];
      const ox = occ.x - camX;
      const oz = occ.z - camZ;
      const tRaw = (ox * dx + oz * dz) / xzLenSq;

      let isBlocking = false;
      let nearLens = false;

      if (tRaw >= -0.22 && tRaw <= 1.08) {
        const t = tRaw < 0 ? 0 : tRaw > 1 ? 1 : tRaw;
        const rx = camX + dx * t;
        const ry = camY + dy * t;
        const rz = camZ + dz * t;
        const horizDistSq = (occ.x - rx) * (occ.x - rx) + (occ.z - rz) * (occ.z - rz);
        const corridor = occ.radius + 7.5 + (1 - t) * 4.5;

        if (horizDistSq < corridor * corridor && ry >= occ.baseY - 4.5 && ry <= occ.topY + 6.5) {
          isBlocking = true;
          nearLens = t < 0.28;
        }
      }

      if (!nearLens) {
        const camDistSq = ox * ox + oz * oz;
        const lensRadius = occ.radius + 9.5;
        if (camDistSq < lensRadius * lensRadius && camY >= occ.baseY - 3.5 && camY <= occ.topY + 8.5) {
          isBlocking = true;
          nearLens = true;
        }
      }

      const targetOpacity = isBlocking ? (nearLens ? 0.06 : 0.18) : 1.0;
      occ.opacity = THREE.MathUtils.damp(occ.opacity, targetOpacity, isBlocking ? 16 : 10, dt);

      if (occ.opacity < 0.985) {
        this.setFadeOpacity(occ, occ.opacity);
      } else if (occ.faded) {
        for (const entry of occ.entries) {
          entry.mesh.material = entry.opaqueMat;
          entry.mesh.renderOrder = 0;
        }
        occ.faded = false;
        occ.opacity = 1.0;
      }
    }
  }

  private applyNitroMicroVibe(dt: number, player: RacerState, ampScale: number): void {
    const overdriveTarget =
      this.phase === 'playing' &&
      this.finishCamTimer <= 0 &&
      !this.cinematic?.isActive &&
      player.respawnTimer <= 0 &&
      (player.isBoostingNow || player.miniTurboTimer > 0)
        ? player.miniTurboTimer > 0
          ? 1.0
          : 0.72
        : 0;
    this.nitroVibeAmp = THREE.MathUtils.damp(this.nitroVibeAmp, overdriveTarget, 12.5, dt);
    if (this.nitroVibeAmp < 0.008) {
      if (overdriveTarget === 0) this.nitroVibeAmp = 0;
      return;
    }
    const a = ampScale * this.nitroVibeAmp;
    const vx = Math.sin(this.elapsed * 73.0) * 0.6 + Math.sin(this.elapsed * 119.0) * 0.4;
    const vy = Math.cos(this.elapsed * 89.0) * 0.55 + Math.sin(this.elapsed * 137.0) * 0.45;
    this.camera.position.x += vx * a;
    this.camera.position.y += vy * a * 0.85;
    this.camera.position.z += Math.sin(this.elapsed * 103.0) * a * 0.45;
  }

  private updateSpeedBlur(dt: number): void {
    const player = this.racers[0];
    let targetIntensity = 0.0;
    let targetChroma = 0.0;
    let targetWind = 0.0;
    const isOverdrive =
      Boolean(player) &&
      (player.isBoostingNow || player.miniTurboTimer > 0);
    const inActiveRace =
      Boolean(player) &&
      this.phase === 'playing' &&
      this.finishCamTimer <= 0 &&
      !this.cinematic?.isActive &&
      !this.devModeActive;

    const gfxPreset = getActiveGraphicsSettings().preset;
    const isLowGfx = gfxPreset === 'low' || this.isSoftwareGl;
    const allowedStreaks =
      isLowGfx ? 0 : gfxPreset === 'medium' ? 12 : gfxPreset === 'high' ? 18 : this.maxWindStreaks;

    if (inActiveRace && player && !this.isSoftwareGl) {
      const speedKmh = Math.hypot(player.vx, player.vz) * 3.4;
      const maxSpeedKmh =
        (player.spec.maxSpeed + (this.saveState.upgrades.engine - 1) * 3.8) * 3.4;
      const speedFactor = THREE.MathUtils.clamp(
        (speedKmh - 160) / Math.max(40, maxSpeedKmh - 160),
        0,
        1,
      );
      targetIntensity = isOverdrive
        ? (player.miniTurboTimer > 0 ? 0.034 : 0.031) + speedFactor * 0.008
        : speedFactor * 0.018;
      // Scale chroma cost off on Low preset; keep full crisp edge RGB shift on Medium+
      targetChroma =
        !isLowGfx && isOverdrive
          ? player.miniTurboTimer > 0
            ? 0.0115
            : 0.0085
          : 0.0;
    }

    if (inActiveRace && player && isOverdrive && allowedStreaks > 0) {
      targetWind = player.miniTurboTimer > 0 ? 1.0 : 0.86;
    }

    const alpha = 1 - Math.exp(-7.5 * dt);
    this.radialBlurIntensity = THREE.MathUtils.lerp(
      this.radialBlurIntensity,
      targetIntensity,
      alpha,
    );
    if (this.radialBlurIntensity < 0.00015 && targetIntensity === 0) {
      this.radialBlurIntensity = 0;
    }
    this.nitroChromaIntensity = THREE.MathUtils.lerp(
      this.nitroChromaIntensity,
      targetChroma,
      1 - Math.exp(-9.0 * dt),
    );
    if (this.nitroChromaIntensity < 0.00015 && targetChroma === 0) {
      this.nitroChromaIntensity = 0;
    }
    // Smoothly enable biome lens optics strictly during active race (crystal clear in Garage/Showroom/Title)
    const targetLensStrength =
      inActiveRace && !this.isSoftwareGl ? Math.min(0.22, this.activeLensProfile.maxOpacity) : 0;
    this.lensDirtActiveStrength = THREE.MathUtils.damp(
      this.lensDirtActiveStrength,
      targetLensStrength,
      targetLensStrength > this.lensDirtActiveStrength ? 5.5 : 8.0,
      dt,
    );
    if (this.lensDirtActiveStrength < 0.0005 && targetLensStrength === 0) {
      this.lensDirtActiveStrength = 0;
    }

    // Guaranteed light-source flybys across EVERY planet (streetlamps, floodlights, arches, crystals, lava, chopper searchlight)
    let bestFlyby = 0;
    let flybyHex = -1;
    let useHeliTint = false;
    if (inActiveRace && player) {
      const nodes = this.track?.lensLightNodes;
      if (nodes && nodes.length > 0) {
        for (let i = 0; i < nodes.length; i++) {
          const n = nodes[i];
          const dx = n.x - player.x;
          const dz = n.z - player.z;
          const dSq = dx * dx + dz * dz;
          const rSq = n.radius * n.radius;
          if (dSq < rSq) {
            const prox = 1 - Math.sqrt(dSq) / n.radius;
            const contrib = prox * (0.45 + 0.55 * prox) * n.strength;
            if (contrib > bestFlyby) {
              bestFlyby = contrib;
              flybyHex = n.color;
              useHeliTint = false;
            }
          }
        }
      }
      if (this.activeChopper && this.activeChopper.phase !== 'retreat') {
        const chDx = this.activeChopper.x - player.x;
        const chDz = this.activeChopper.z - player.z;
        const chDSq = chDx * chDx + chDz * chDz;
        if (chDSq < 4624) {
          const chProx = 1 - Math.sqrt(chDSq) / 68;
          const chContrib = chProx * chProx * (this.activeChopper.isPolice ? 1.0 : 0.78);
          if (chContrib > bestFlyby) {
            bestFlyby = chContrib;
            useHeliTint = true;
          }
        }
      }
    }
    const targetLensBoost = Math.min(1.0, bestFlyby);
    // Smooth rise on approach, ~0.4s smooth fade after passing (lambda 7.5 -> ~5% remaining at 0.4s)
    this.lensBoostFlare = THREE.MathUtils.damp(
      this.lensBoostFlare,
      targetLensBoost,
      targetLensBoost > this.lensBoostFlare ? 12.0 : 7.5,
      dt,
    );
    if (this.lensBoostFlare < 0.002 && targetLensBoost === 0) {
      this.lensBoostFlare = 0;
    }
    if (useHeliTint) {
      this._lensTargetColorVec.set(0.84, 0.94, 1.0);
    } else if (flybyHex >= 0) {
      this._lensTargetColorVec.set(
        ((flybyHex >> 16) & 255) / 255,
        ((flybyHex >> 8) & 255) / 255,
        (flybyHex & 255) / 255,
      );
    } else {
      this._lensTargetColorVec.set(
        this.activeLensProfile.tint[0],
        this.activeLensProfile.tint[1],
        this.activeLensProfile.tint[2],
      );
    }
    const colBlend = 1 - Math.exp(-10.0 * dt);
    this._lensBoostColorVec.lerp(this._lensTargetColorVec, colBlend);

    // Smooth fade for warm-gold guardrail scrape spark glints (~0.28s decay)
    this.lensSparkGlint = THREE.MathUtils.damp(this.lensSparkGlint, 0, inActiveRace ? 9.5 : 14.0, dt);
    if (this.lensSparkGlint < 0.002) {
      this.lensSparkGlint = 0;
    }

    // Dynamic outer-edge dust/frost splatter from road shoulder crossing & drafting (< 18 units), cleared by wind (> 160 km/h)
    if (!inActiveRace || !player || this.isSoftwareGl || player.respawnTimer > 0) {
      this.lensSplatterIntensity = THREE.MathUtils.damp(this.lensSplatterIntensity, 0, 8.0, dt);
      if (this.lensSplatterIntensity < 0.001) this.lensSplatterIntensity = 0;
    } else {
      const speedKmh = Math.hypot(player.vx, player.vz) * 3.4;
      let isDrafting = false;
      let draftStrength = 0;
      if (speedKmh > 55) {
        const fx = Math.sin(player.heading);
        const fz = Math.cos(player.heading);
        for (let i = 1; i < this.racers.length; i++) {
          const other = this.racers[i];
          if (!other || other.isPlayer || other.respawnTimer > 0) continue;
          const rx = other.x - player.x;
          const rz = other.z - player.z;
          const fwdDot = rx * fx + rz * fz;
          if (fwdDot > 3.5 && fwdDot < 18.0) {
            const latDot = Math.abs(rx * fz - rz * fx);
            if (latDot < 4.6) {
              isDrafting = true;
              const prox = 1 - (fwdDot - 3.5) / 14.5;
              const latProx = 1 - latDot / 4.6;
              const s = prox * latProx;
              if (s > draftStrength) draftStrength = s;
            }
          }
        }
      }

      let isShoulder = false;
      if (!player.airborne && speedKmh > 35) {
        const proj = this.track.projectDrivingSurface(player.x, player.z);
        if (Math.abs(proj.lateral) > proj.sample.halfWidth * 0.62) {
          isShoulder = true;
        }
      }

      const isFrostMist =
        this.activeLensProfile.isWetBiome && !player.airborne && speedKmh > 80;

      if (isDrafting) {
        this.lensSplatterIntensity += (0.55 + draftStrength * 0.65) * dt;
      }
      if (isShoulder) {
        const speedFactor = Math.min(1.3, speedKmh / 140);
        this.lensSplatterIntensity += 0.62 * speedFactor * dt;
      }
      if (isFrostMist && this.lensSplatterIntensity < 0.34) {
        const mistFactor = Math.min(1, (speedKmh - 80) / 140);
        this.lensSplatterIntensity = Math.min(0.34, this.lensSplatterIntensity + 0.14 * mistFactor * dt);
      }

      // Smooth wind clearing in open air when speed exceeds 160 km/h
      if (!isShoulder && !isDrafting) {
        if (speedKmh > 160) {
          const windRate = 0.34 + Math.min(0.24, (speedKmh - 160) / 500);
          this.lensSplatterIntensity -= windRate * dt;
        } else {
          this.lensSplatterIntensity -= 0.08 * dt;
        }
      }
      this.lensSplatterIntensity = THREE.MathUtils.clamp(this.lensSplatterIntensity, 0, 1);
    }

    // Tier 2 Heavy Fog: barometric altitude stratification + drifting spatial fog pockets + first-person veil
    if (
      this.fogProfile.isFoggy &&
      this.devSavedFogDensity === null &&
      this.scene.fog instanceof THREE.FogExp2
    ) {
      let targetFogFactor = 1.0;
      let targetVeil = 0.0;
      let backscatter = 0.0;
      if (inActiveRace && player && player.respawnTimer <= 0) {
        const spanY = this.fogProfile.spanY;
        const relHeight =
          spanY >= 6.0
            ? THREE.MathUtils.clamp((player.y - this.fogProfile.minY) / spanY, 0, 1)
            : 0.35;
        // Real barometric exponential decay: thick dense fog low in valleys, lighter/clear on ridges
        const altFactor = Math.exp(-relHeight * 2.15);
        // Drifting spatial fog pockets across world coordinates so density ebbs & surges naturally
        const pocket =
          0.5 +
          0.5 *
            Math.sin(player.x * 0.0085 + this.elapsed * 0.14) *
            Math.cos(player.z * 0.0092 - this.elapsed * 0.11);
        const pocketStrong = pocket * pocket;
        const isHeavy = this.fogProfile.isHeavyFogTrack;
        const depthMix = THREE.MathUtils.clamp(
          altFactor * 0.72 + pocketStrong * 0.55 + (isHeavy ? 0.18 : 0.0) - 0.12,
          0,
          1,
        );
        targetFogFactor = isHeavy
          ? 0.95 + altFactor * 0.95 + pocketStrong * 0.72
          : 0.85 + altFactor * 0.78 + pocketStrong * 0.58;
        backscatter = depthMix * 0.12;
        const isFirstPerson = this.cameraMode === 'cockpit' || this.cameraMode === 'hood';
        const viewMult = isFirstPerson ? 1.28 : 0.78;
        targetVeil = Math.min(
          0.28,
          Math.max(0, depthMix - 0.08) * 0.28 * viewMult * (isHeavy ? 1.15 : 0.95),
        );
        const fogSpeedKmh = Math.hypot(player.vx, player.vz) * 3.4;
        this.heavyFogScroll += dt * (0.25 + fogSpeedKmh / 240);
      }
      this.heavyFogDensityFactor = THREE.MathUtils.damp(
        this.heavyFogDensityFactor,
        targetFogFactor,
        2.0,
        dt,
      );
      this.scene.fog.density = Math.min(0.022, this.fogBaseDensity * this.heavyFogDensityFactor);
      this.scene.fog.color.copy(this.fogBaseColor).lerp(this._heavyFogScatterTarget, backscatter);
      this.heavyFogVeil = THREE.MathUtils.damp(this.heavyFogVeil, targetVeil, 2.4, dt);
      if (this.heavyFogVeil < 0.0005 && targetVeil === 0) {
        this.heavyFogVeil = 0;
      }
    } else if (this.heavyFogVeil !== 0) {
      this.heavyFogVeil = 0;
    }

    if (this.radialBlurPass) {
      this.radialBlurPass.uniforms.uIntensity.value = this.radialBlurIntensity;
      this.radialBlurPass.uniforms.uChroma.value = this.nitroChromaIntensity;
      this.radialBlurPass.uniforms.uSirenWash.value = this.sirenWashIntensity;
      this.radialBlurPass.uniforms.uSirenChroma.value = this.sirenChromaIntensity;
      this.radialBlurPass.uniforms.uSirenBiasX.value = this.sirenBiasX;
      this.radialBlurPass.uniforms.uSirenColor.value.copy(this._sirenColorVec);
      this.radialBlurPass.uniforms.uLensStrength.value = this.lensDirtActiveStrength;
      this.radialBlurPass.uniforms.uLensSplatter.value = this.lensSplatterIntensity;
      this.radialBlurPass.uniforms.uLensBoost.value = this.lensBoostFlare;
      this.radialBlurPass.uniforms.uLensSpark.value = this.lensSparkGlint;
      this.radialBlurPass.uniforms.uLensBoostColor.value.copy(this._lensBoostColorVec);
      this.radialBlurPass.uniforms.uLensSplatterTint.value.copy(this._lensSplatterTintVec);
      this.radialBlurPass.uniforms.uHeavyFogVeil.value = this.heavyFogVeil;
      this.radialBlurPass.uniforms.uHeavyFogColor.value.copy(this._heavyFogColorVec);
      this.radialBlurPass.uniforms.uHeavyFogScroll.value = this.heavyFogScroll;
    }

    // Update single InstancedMesh for pooled 3D peripheral wind slipstream streaks (1 draw call total)
    this.windStreakFade = THREE.MathUtils.damp(
      this.windStreakFade,
      targetWind,
      targetWind > this.windStreakFade ? 10 : 7.5,
      dt,
    );
    if ((this.windStreakFade < 0.01 && targetWind === 0) || allowedStreaks === 0) {
      if (targetWind === 0) this.windStreakFade = 0;
      this.windStreaksMesh.visible = false;
    } else if (this.windStreaksMesh) {
      this.windStreaksMesh.visible = true;
      this.windStreaksMesh.count = allowedStreaks;
      this.windStreaksMesh.position.copy(this.camera.position);
      this.windStreaksMesh.quaternion.copy(this.camera.quaternion);
      this._streakColorTmp.copy(
        player?.miniTurboTimer && player.miniTurboTimer > 0
          ? this._streakColorTurbo
          : this._streakColorNitro,
      );
      this.windStreakMat.color.copy(this._streakColorTmp);
      // Ultra-subtle atmospheric optical flow (zero cartoon glow)
      this.windStreakMat.opacity = 0.125 * this.windStreakFade;

      const aspect = Math.max(1.0, this.camera.aspect || 16 / 9);
      const fovRad = THREE.MathUtils.degToRad(this.camera.fov);
      const tanHalfFov = Math.tan(fovRad * 0.5);
      for (let i = 0; i < allowedStreaks; i++) {
        const st = this.windStreakStates[i];
        st.depth -= st.speed * (0.9 + this.windStreakFade * 0.55) * dt;
        if (st.depth < 1.6) {
          st.depth = 20.0 + Math.random() * 10.0;
          const side = i % 2 === 0 ? 0 : Math.PI;
          st.angle = side + (Math.random() - 0.5) * 1.65;
          st.radius = 0.94 + Math.random() * 0.36;
        }
        const halfH = st.depth * tanHalfFov;
        const halfW = halfH * aspect;
        const rx = Math.cos(st.angle) * halfW * st.radius;
        const ry = Math.sin(st.angle) * halfH * st.radius;
        this._streakPos.set(rx, ry, -st.depth);
        this._streakEuler.set(0, 0, st.angle + Math.PI * 0.5);
        this._streakQuat.setFromEuler(this._streakEuler);
        this._streakScale.set(
          st.width * (st.depth * 0.14),
          1,
          st.len * (0.95 + this.windStreakFade * 0.45),
        );
        this._streakMat4.compose(this._streakPos, this._streakQuat, this._streakScale);
        this.windStreaksMesh.setMatrixAt(i, this._streakMat4);
      }
      this.windStreaksMesh.instanceMatrix.needsUpdate = true;
    }
  }

  private updateWorldHpBars(dt: number): void {
    const overlay = this.hpOverlayEl;
    if (!overlay) return;

    const showWorldBars =
      this.phase === 'playing' &&
      !this.cinematic?.isActive &&
      this.countdownTimer <= 0 &&
      this.finishCamTimer <= 0 &&
      !this.devModeActive;

    if (!showWorldBars || this.racers.length === 0) {
      for (let i = 0; i < this.hpSlotPool.length; i++) {
        const s = this.hpSlotPool[i];
        if (s.visible) {
          s.el.style.display = 'none';
          s.visible = false;
        }
      }
      return;
    }

    const player = this.racers[0];
    this.camera.updateMatrixWorld();
    this._hpViewW = this.container.clientWidth || window.innerWidth;
    this._hpViewH = this.container.clientHeight || window.innerHeight;

    let slotIdx = 0;
    const projectAndDraw = (
      ownerId: string,
      wx: number,
      wy: number,
      wz: number,
      hp: number,
      maxHp: number,
      isPlayer: boolean,
    ) => {
      if (slotIdx >= this.hpSlotPool.length) return;
      const dist = isPlayer
        ? 0
        : Math.hypot(wx - player.x, wz - player.z);
      if (!isPlayer && dist > 45) return;

      this._hpProjVec.set(wx, wy, wz).project(this.camera);
      if (this._hpProjVec.z < -1 || this._hpProjVec.z > 1) return;
      const sx = (this._hpProjVec.x * 0.5 + 0.5) * this._hpViewW;
      const sy = (-this._hpProjVec.y * 0.5 + 0.5) * this._hpViewH;
      if (sx < -40 || sx > this._hpViewW + 40 || sy < -20 || sy > this._hpViewH + 20) return;

      const ratio = THREE.MathUtils.clamp(hp / Math.max(1, maxHp), 0, 1);
      let st = this.hpBarStates.get(ownerId);
      if (!st) {
        st = {
          lastRatio: ratio,
          ghostRatio: ratio,
          holdTimer: 0,
          lastHitAt: ratio < 0.99 ? this.elapsed : -10,
          opacity: isPlayer ? 0.32 : 0.75,
        };
        this.hpBarStates.set(ownerId, st);
      }

      if (ratio < st.lastRatio - 0.002) {
        st.lastHitAt = this.elapsed;
        st.holdTimer = 0.06;
      } else if (ratio > st.lastRatio + 0.002) {
        // Healed / respawned: snap ghost bar up immediately
        st.ghostRatio = ratio;
      }
      st.lastRatio = ratio;

      if (st.ghostRatio > ratio) {
        if (st.holdTimer > 0) {
          st.holdTimer = Math.max(0, st.holdTimer - dt);
        } else {
          st.ghostRatio = Math.max(ratio, st.ghostRatio - dt * 1.05);
          st.ghostRatio = THREE.MathUtils.damp(st.ghostRatio, ratio, 7.5, dt);
          if (st.ghostRatio - ratio < 0.004) st.ghostRatio = ratio;
        }
      } else {
        st.ghostRatio = ratio;
      }

      // Smart adaptive opacity
      let targetOpacity: number;
      if (isPlayer) {
        const recentlyHit = this.elapsed - st.lastHitAt < 3.0;
        targetOpacity = ratio > 0.95 && !recentlyHit ? 0.32 : 0.92;
      } else {
        const distFade = dist <= 32 ? 1.0 : THREE.MathUtils.clamp(1 - (dist - 32) / 13, 0, 1);
        targetOpacity = 0.75 * distFade;
      }
      st.opacity = THREE.MathUtils.damp(st.opacity, targetOpacity, targetOpacity > st.opacity ? 12 : 4.5, dt);
      if (st.opacity < 0.02) return;

      const slot = this.hpSlotPool[slotIdx++];
      slot.ownerId = ownerId;
      if (slot.isPlayer !== isPlayer) {
        slot.isPlayer = isPlayer;
        slot.el.classList.toggle('tac-hp-slot--player', isPlayer);
      }

      const tone: 'cyan' | 'amber' | 'crit' =
        ratio <= 0.25 ? 'crit' : ratio <= 0.54 ? 'amber' : 'cyan';
      if (slot.tone !== tone) {
        slot.tone = tone;
        slot.fillEl.className =
          tone === 'crit'
            ? 'tac-hp-fill tac-hp-fill--crit'
            : tone === 'amber'
              ? 'tac-hp-fill tac-hp-fill--amber'
              : 'tac-hp-fill';
      }

      const scale = isPlayer
        ? 1.0
        : THREE.MathUtils.clamp(1.06 - dist * 0.006, 0.78, 1.04);
      slot.el.style.display = 'block';
      slot.el.style.opacity = st.opacity.toFixed(3);
      slot.el.style.transform = `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0) scale(${scale.toFixed(3)})`;
      slot.fillEl.style.transform = `scaleX(${Math.max(0.001, ratio).toFixed(3)})`;
      slot.ghostEl.style.transform = `scaleX(${Math.max(0.001, st.ghostRatio).toFixed(3)})`;
      slot.visible = true;
    };

    for (let i = 0; i < this.racers.length; i++) {
      const r = this.racers[i];
      if (r.respawnTimer > 0) continue;
      // Player health is displayed exclusively in the side HUD panel (never floating above the car)
      if (r.isPlayer) continue;
      const anchorY = r.y + Math.max(2.9, r.rig.hpBarGroup.position.y);
      projectAndDraw(r.id, r.x, anchorY, r.z, r.hp, r.maxHp, false);
    }

    this.trafficEvents?.forEachPursuitCopHpAnchor((id, cx, cy, cz, hp, maxHp) => {
      projectAndDraw(id, cx, cy, cz, hp, maxHp, false);
    });

    for (let i = slotIdx; i < this.hpSlotPool.length; i++) {
      const s = this.hpSlotPool[i];
      if (s.visible) {
        s.el.style.display = 'none';
        s.visible = false;
      }
    }
  }

  private updateCamera(dt: number): void {
    const player = this.racers[0];
    if (!player) return;

    if (this.cinematic.update(dt)) {
      if (this.camera.near !== 0.5) {
        this.camera.near = 0.5;
        this.camera.updateProjectionMatrix();
      }
      player.rig.setCameraView('third');
      // Avoid mid-frame material.clone()/shader recompiles when the camera dives beneath the road deck
      if (
        this.cinematic.mode !== 'abyss_fall' &&
        this.cinematic.mode !== 'impact_explosion' &&
        this.cinematic.mode !== 'wrecked'
      ) {
        this.updateOccluders(dt);
      }
      _sunTarget.set(player.x, player.y, player.z);
      this.sunLight.position.set(player.x + 58, player.y + 54, player.z + 38);
      this.sunLight.target.position.copy(_sunTarget);
      this.updateDynamicLighting(dt, player);
      return;
    }

    const speed = Math.hypot(player.vx, player.vz);
    const boostFov = player.miniTurboTimer > 0 ? 13 : player.isBoostingNow ? 11 : 0;

    if (
      this.phase === 'playing' &&
      this.finishCamTimer <= 0 &&
      (this.cameraMode === 'cockpit' || this.cameraMode === 'hood')
    ) {
      // Sample road heights near and further ahead to track descents & detect jump crests
      const proj = this.track.projectDrivingSurface(player.x, player.z);
      const groundY = proj.sample.y;
      const clearance = player.y - groundY;
      const pfx = Math.sin(player.heading);
      const pfz = Math.cos(player.heading);
      const forwardSign = pfx * proj.sample.tx + pfz * proj.sample.tz >= 0 ? 1 : -1;
      const samples = this.track.samples;
      const sampleAhead = (dist: number) => {
        if (!proj.onShortcut && samples.length > 0) {
          const dtAhead = THREE.MathUtils.clamp(
            dist / Math.max(100, this.track.totalLength),
            0.002,
            0.08,
          );
          const aheadT = (proj.t + forwardSign * dtAhead + 1) % 1;
          const aheadIdx = Math.floor(aheadT * samples.length) % samples.length;
          return samples[aheadIdx];
        }
        return null;
      };

      const nearDist = 14 + speed * 0.22;
      const farDist = 30 + speed * 0.34;
      const nearSample = sampleAhead(nearDist);
      const farSample = sampleAhead(farDist);
      const aheadGroundY = nearSample ? nearSample.y : groundY + proj.sample.ty * nearDist;
      const farGroundY = farSample ? farSample.y : groundY + proj.sample.ty * farDist;
      const crestDrop = groundY - aheadGroundY; // positive when road drops sharply ahead
      const slopeDown = Math.max(0, groundY - farGroundY);

      // Trigger jump pullback when airborne OR cresting a sharp downhill drop
      const wantAirCam =
        (player.airborne && (player.vy > 1.8 || clearance > 0.45 || player.airTime > 0.06)) ||
        (speed > 18 && crestDrop > 2.4);

      if (wantAirCam) {
        this.fpAirCamHold = 0.14;
      } else if (this.fpAirCamHold > 0) {
        this.fpAirCamHold = Math.max(0, this.fpAirCamHold - dt);
      }

      const targetBlend = wantAirCam || (this.fpAirCamHold > 0 && this.fpAirCamBlend > 0.25) ? 1 : 0;
      const blendRate = targetBlend > this.fpAirCamBlend ? 7.8 : 4.4;
      this.fpAirCamBlend = THREE.MathUtils.damp(this.fpAirCamBlend, targetBlend, blendRate, dt);
      if (this.fpAirCamBlend < 0.002 && targetBlend === 0) {
        this.fpAirCamBlend = 0;
      }
      const eased = this.fpAirCamBlend * this.fpAirCamBlend * (3 - 2 * this.fpAirCamBlend);
      const rigScale = THREE.MathUtils.clamp((player.spec.showcaseZoom ?? 7.2) / 7.2, 0.85, 1.5);

      // Smooth flight-direction heading so mid-air spin/wobble never disorients the driver
      const flightYaw = speed > 10 ? Math.atan2(player.vx, player.vz) : player.heading;
      if (!this.fpAirCamInit) {
        this.fpAirCamYaw = flightYaw;
        this.fpAirCamInit = true;
      } else {
        const yawDiff = Math.atan2(
          Math.sin(flightYaw - this.fpAirCamYaw),
          Math.cos(flightYaw - this.fpAirCamYaw),
        );
        const camSens = getActiveGraphicsSettings().cameraSensitivity || 1.0;
        const yawDamp = (this.cameraMode === 'cockpit' && eased < 0.2 ? 10.5 : 8.0) * camSens;
        this.fpAirCamYaw += yawDiff * (1 - Math.exp(-yawDamp * dt));
      }
      const cy = Math.sin(this.fpAirCamYaw);
      const cz = Math.cos(this.fpAirCamYaw);

      if (this.cameraMode === 'cockpit') {
        // Reworked Close-Chase mode (no interior steering wheel/reticle) -> pulls WAY back like nitro on jumps!
        player.rig.setCameraView('third');
        player.rig.root.updateMatrixWorld(true);

        const baseBack =
          9.2 * rigScale + (player.isBoostingNow ? 1.5 : 0) + (speed / 75) * 1.3;
        const baseUp = 4.15 * rigScale + (player.isBoostingNow ? 0.35 : 0);

        const airBack =
          20.5 * rigScale +
          THREE.MathUtils.clamp(clearance * 0.45, 0, 9.5) +
          (player.isBoostingNow ? 2.5 : 0);
        const airUp =
          12.0 * rigScale +
          THREE.MathUtils.clamp(Math.max(0, player.vy) * 0.16 + Math.max(0, clearance) * 0.34, 0, 8.0);

        const backDist = THREE.MathUtils.lerp(baseBack, airBack, eased);
        const upDist = THREE.MathUtils.lerp(baseUp, airUp, eased);

        const underCam = this.highwayOverpass
          ? this.highwayOverpass.queryUnderpassCeiling(proj.t, proj.onShortcut)
          : null;
        const maxCamYUnder = underCam?.inUnderpass ? underCam.ceilingY - 1.25 : Infinity;
        const clampedUpY = Math.min(player.y + upDist, Math.max(player.y + 2.2, maxCamYUnder));

        _camTarget.set(player.x - cy * backDist, clampedUpY, player.z - cz * backDist);

        // Aim past the car and tilt downward onto the road whenever the track drops ahead
        const lookDist = THREE.MathUtils.lerp(13 + speed * 0.12, 18 + speed * 0.16, eased);
        const roadAimY = Math.min(
          player.y + 0.65,
          Math.max(groundY, aheadGroundY) + (eased > 0.1 ? 1.0 : 0.9),
        );
        const rawLookY = THREE.MathUtils.lerp(
          player.y + 0.85,
          roadAimY,
          THREE.MathUtils.clamp(0.45 + eased * 0.25 + (crestDrop > 0.6 ? 0.3 : 0), 0.45, 0.92),
        );
        if (!this.fpRoadLookInit) {
          this.fpRoadLookY = rawLookY;
          this.fpRoadLookInit = true;
        } else {
          this.fpRoadLookY = THREE.MathUtils.damp(this.fpRoadLookY, rawLookY, 9.5, dt);
        }
        _camLook.set(player.x + cy * lookDist, this.fpRoadLookY, player.z + cz * lookDist);

        this.camera.position.copy(_camTarget);
        if (this.shakeIntensity > 0.005) {
          const sAmp = this.shakeIntensity * THREE.MathUtils.lerp(0.38, 0.55, eased);
          this.camera.position.x += (Math.random() - 0.5) * sAmp;
          this.camera.position.y += (Math.random() - 0.5) * sAmp * 0.7;
          this.camera.position.z += (Math.random() - 0.5) * sAmp;
          this.shakeIntensity *= Math.exp(-9.5 * dt);
        } else {
          this.shakeIntensity = 0;
        }
        if (Math.abs(this.shakeKickX) > 0.004 || Math.abs(this.shakeKickZ) > 0.004) {
          this.camera.position.x += this.shakeKickX * 0.65;
          this.camera.position.z += this.shakeKickZ * 0.65;
          const kickDecay = Math.exp(-14.0 * dt);
          this.shakeKickX *= kickDecay;
          this.shakeKickZ *= kickDecay;
        } else {
          this.shakeKickX = 0;
          this.shakeKickZ = 0;
        }
        this.explosionVfx.sampleCameraShake(dt, _expShake);
        this.camera.position.add(_expShake);
        this.applyNitroMicroVibe(dt, player, 0.042);

        const targetChaseFov = 58 + (speed / 70) * 6.5 + boostFov * 0.8 + eased * 8.5;
        this.camera.near = 0.5;
        this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetChaseFov, 7.5, dt);
        this.camera.updateProjectionMatrix();
        this.camera.lookAt(_camLook);
      } else {
        // HOOD FPV mode: tilts automatically downward to follow descending roads -> close-chase pullback on jumps
        player.rig.setCameraView(eased >= 0.14 ? 'third' : 'hood');
        player.rig.root.updateMatrixWorld(true);

        _fpEyePos.copy(player.rig.hoodCamOffset).applyMatrix4(player.rig.bodyGroup.matrixWorld);
        // Subtle crest lift so the hood never hides a plunging road directly beneath the nose
        _fpEyePos.y += THREE.MathUtils.clamp(slopeDown * 0.06 + Math.max(0, crestDrop) * 0.14, 0, 0.75);

        _fpEyeLook.copy(player.rig.cockpitLookOffset);
        _fpEyeLook.x -= player.steerAngle * 2.2;
        _fpEyeLook.applyMatrix4(player.rig.bodyGroup.matrixWorld);

        // Road-tracking target so camera pitches down with the road even if the hood points up/level
        const roadDirX = nearSample ? nearSample.tx * forwardSign * 0.45 + pfx * 0.55 : pfx;
        const roadDirZ = nearSample ? nearSample.tz * forwardSign * 0.45 + pfz * 0.55 : pfz;
        const dirLen = Math.hypot(roadDirX, roadDirZ) || 1;
        const aimDist = 17 + speed * 0.14;
        const roadSurfaceAhead = Math.min(aheadGroundY, aheadGroundY * 0.65 + farGroundY * 0.35);
        const roadDownDrop = Math.max(0, _fpEyeLook.y - (roadSurfaceAhead + 1.1));
        const downBlend = THREE.MathUtils.clamp(0.4 + roadDownDrop * 0.16 + Math.max(0, crestDrop) * 0.14, 0.4, 0.94);
        const rawHoodLookY = THREE.MathUtils.lerp(_fpEyeLook.y, roadSurfaceAhead + 1.1, downBlend);
        if (!this.fpRoadLookInit) {
          this.fpRoadLookY = rawHoodLookY;
          this.fpRoadLookInit = true;
        } else {
          this.fpRoadLookY = THREE.MathUtils.damp(this.fpRoadLookY, rawHoodLookY, 10.5, dt);
        }
        _fpEyeLook.set(
          player.x + (roadDirX / dirLen) * aimDist - player.steerAngle * 1.4 * Math.cos(player.heading),
          this.fpRoadLookY,
          player.z + (roadDirZ / dirLen) * aimDist + player.steerAngle * 1.4 * Math.sin(player.heading),
        );

        if (eased > 0.001) {
          // On jumps from hood view, pull back cleanly to the tight close-chase framing
          const backDist =
            9.0 * rigScale +
            THREE.MathUtils.clamp(clearance * 0.14, 0, 2.2) +
            (player.isBoostingNow ? 1.3 : 0);
          const upDist =
            4.1 * rigScale +
            THREE.MathUtils.clamp(Math.max(0, player.vy) * 0.075 + Math.max(0, clearance) * 0.15, 0, 2.8);

          const underCamHood = this.highwayOverpass
            ? this.highwayOverpass.queryUnderpassCeiling(proj.t, proj.onShortcut)
            : null;
          const hoodMaxY = underCamHood?.inUnderpass
            ? Math.max(player.y + 2.1, underCamHood.ceilingY - 1.25)
            : Infinity;
          _fpChasePos.set(
            player.x - cy * backDist,
            Math.min(player.y + upDist, hoodMaxY),
            player.z - cz * backDist,
          );
          const lookDist = 13 + speed * 0.12;
          const targetRoadY = Math.min(player.y + 0.6, Math.max(groundY, aheadGroundY) + 1.0);
          const lookY = THREE.MathUtils.lerp(player.y + 0.85, targetRoadY, 0.58);
          _fpChaseLook.set(player.x + cy * lookDist, lookY, player.z + cz * lookDist);

          _camTarget.lerpVectors(_fpEyePos, _fpChasePos, eased);
          _camTarget.y += Math.sin(eased * Math.PI) * 1.1;
          _camLook.lerpVectors(_fpEyeLook, _fpChaseLook, eased);
        } else {
          _camTarget.copy(_fpEyePos);
          _camLook.copy(_fpEyeLook);
        }

        this.camera.position.copy(_camTarget);
        if (this.shakeIntensity > 0.005) {
          const sAmp = this.shakeIntensity * THREE.MathUtils.lerp(0.26, 0.44, eased);
          this.camera.position.x += (Math.random() - 0.5) * sAmp;
          this.camera.position.y += (Math.random() - 0.5) * sAmp * 0.7;
          this.camera.position.z += (Math.random() - 0.5) * sAmp;
          this.shakeIntensity *= Math.exp(-9.5 * dt);
        } else {
          this.shakeIntensity = 0;
        }
        if (Math.abs(this.shakeKickX) > 0.004 || Math.abs(this.shakeKickZ) > 0.004) {
          this.camera.position.x += this.shakeKickX * 0.48;
          this.camera.position.z += this.shakeKickZ * 0.48;
          const kickDecay = Math.exp(-14.0 * dt);
          this.shakeKickX *= kickDecay;
          this.shakeKickZ *= kickDecay;
        } else {
          this.shakeKickX = 0;
          this.shakeKickZ = 0;
        }
        this.explosionVfx.sampleCameraShake(dt, _expShake);
        this.camera.position.add(_expShake);
        this.applyNitroMicroVibe(dt, player, THREE.MathUtils.lerp(0.026, 0.042, eased));

        const targetFpFov = 58 + (speed / 70) * 6.5 + boostFov * 0.75 + eased * 5.0;
        this.camera.near = 0.1;
        this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFpFov, 8, dt);
        this.camera.updateProjectionMatrix();
        this.camera.lookAt(_camLook);
      }

      this.updateOccluders(dt);
      _sunTarget.set(player.x, player.y, player.z);
      this.sunLight.position.set(player.x + 58, player.y + 54, player.z + 38);
      this.sunLight.target.position.copy(_sunTarget);
      this.updateDynamicLighting(dt, player);
      return;
    }

    this.fpAirCamBlend = 0;
    this.fpAirCamHold = 0;
    this.fpAirCamInit = false;
    this.fpRoadLookInit = false;
    player.rig.setCameraView('third');

    this.camLeadX = THREE.MathUtils.damp(this.camLeadX, player.vx * 0.26, 8, dt);
    this.camLeadZ = THREE.MathUtils.damp(this.camLeadZ, player.vz * 0.26, 8, dt);

    _camLook.set(player.x + this.camLeadX, player.y + 1.4, player.z + this.camLeadZ);
    const speedPull = (speed / 72) * 10;
    const baseCamX = player.x + this.camLeadX + 38 + speedPull;
    const baseCamZ = player.z + this.camLeadZ + 38 + speedPull;
    const baseCamY = player.y + 44 + speedPull * 0.7;

    // Prevent steep terrain ridges or highway overpass decks from obstructing the helicopter camera lens
    const camFloor = this.track.getTerrainHeightAt(baseCamX, baseCamZ);
    const midFloor = this.track.getTerrainHeightAt((baseCamX + player.x) * 0.5, (baseCamZ + player.z) * 0.5);
    let overpassLift = 0;
    if (this.highwayOverpass) {
      const pProj = this.track.projectDrivingSurface(player.x, player.z);
      const underCam = this.highwayOverpass.queryUnderpassCeiling(pProj.t, pProj.onShortcut);
      if (underCam.inUnderpass) {
        overpassLift = 12;
      } else {
        const elevCam = this.highwayOverpass.queryElevation(pProj.t, pProj.onShortcut);
        if (elevCam.onElevated) {
          overpassLift = 4;
        }
      }
    }
    const minSightY = Math.max(camFloor + 12, midFloor * 2 - (player.y + 1.4) + 12);
    const clearedY = Math.min(baseCamY + 30, Math.max(baseCamY + overpassLift, minSightY));

    _camTarget.set(baseCamX, clearedY, baseCamZ);

    const damp = 1 - Math.exp(-6.5 * dt);
    this.camera.position.lerp(_camTarget, damp);

    if (this.shakeIntensity > 0.005) {
      this.camera.position.x += (Math.random() - 0.5) * this.shakeIntensity;
      this.camera.position.y += (Math.random() - 0.5) * this.shakeIntensity * 0.6;
      this.camera.position.z += (Math.random() - 0.5) * this.shakeIntensity;
      this.shakeIntensity *= Math.exp(-9.5 * dt);
    } else {
      this.shakeIntensity = 0;
    }
    if (Math.abs(this.shakeKickX) > 0.004 || Math.abs(this.shakeKickZ) > 0.004) {
      this.camera.position.x += this.shakeKickX;
      this.camera.position.z += this.shakeKickZ;
      const kickDecay = Math.exp(-14.0 * dt);
      this.shakeKickX *= kickDecay;
      this.shakeKickZ *= kickDecay;
    } else {
      this.shakeKickX = 0;
      this.shakeKickZ = 0;
    }
    this.explosionVfx.sampleCameraShake(dt, _expShake);
    this.camera.position.add(_expShake);
    this.applyNitroMicroVibe(dt, player, 0.085);

    // Dynamic FOV punch (+12° on Nitro/Mini-Turbo, +4° speed, +3° airborne)
    const targetFov = 34 + (speed / 70) * 4.5 + boostFov + (player.airborne ? 2.5 : 0);
    this.camera.near = 0.5;
    this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, 7, dt);
    this.camera.updateProjectionMatrix();
    this.camera.lookAt(_camLook);

    this.updateOccluders(dt);

    _sunTarget.set(player.x, player.y, player.z);
    this.sunLight.position.set(player.x + 58, player.y + 54, player.z + 38);
    this.sunLight.target.position.copy(_sunTarget);
    this.updateDynamicLighting(dt, player);
    this.updateOverheadShipAudio(player);
  }

  private updateDynamicLighting(dt: number, player: RacerState): void {
    const tod = this.planet.timeOfDay ?? 'day';
    const wx = this.planet.weather ?? 'clear';
    const isNight = tod === 'night';
    const isDusk = tod === 'dusk';
    const isLowVis = isNight || isDusk || wx === 'fog' || wx === 'sandstorm';
    const envBiome = this.planet.envBiome ?? 'industrial';

    if (this.bloomPass) {
      if (isColorGradingEnabled()) {
        this.bloomPass.threshold = ANALOG_SYNTH_BLOOM.threshold;
        this.bloomPass.strength = ANALOG_SYNTH_BLOOM.strength;
        this.bloomPass.radius = ANALOG_SYNTH_BLOOM.radius;
      } else {
        this.bloomPass.threshold = 1.08;
        this.bloomPass.strength = 0.5;
        this.bloomPass.radius = 0.5;
      }
    }

    // 1. Dynamic pooled streetlamp PointLights sweeping over car clearcoat, guardrails & wet tarmac
    const lamps = this.track?.streetLampLights;
    const pool = this.lampLightPool;
    if (lamps && lamps.length > 0 && isLowVis && pool.length > 0) {
      // Bias slightly ahead of car so oncoming lamps light hood & windshield first
      const fwdX = Math.sin(player.heading);
      const fwdZ = Math.cos(player.heading);
      const focusX = player.x + fwdX * 11;
      const focusZ = player.z + fwdZ * 11;
      const maxRange = 58;
      const maxRangeSq = maxRange * maxRange;
      const peakIntensity = isNight ? 42 : isDusk ? 22 : 26;

      // Track top-N nearest lamps with fixed arrays (zero heap allocation!)
      const bestIdx = [-1, -1, -1, -1];
      const bestDistSq = [maxRangeSq, maxRangeSq, maxRangeSq, maxRangeSq];
      for (let i = 0; i < lamps.length; i++) {
        const l = lamps[i];
        const dx = l.x - focusX;
        const dz = l.z - focusZ;
        const dy = (l.y - 6.0) - player.y;
        const dSq = dx * dx + dz * dz + dy * dy * 1.6;
        if (dSq >= bestDistSq[pool.length - 1]) continue;

        for (let k = 0; k < pool.length; k++) {
          if (dSq < bestDistSq[k]) {
            for (let m = pool.length - 1; m > k; m--) {
              bestDistSq[m] = bestDistSq[m - 1];
              bestIdx[m] = bestIdx[m - 1];
            }
            bestDistSq[k] = dSq;
            bestIdx[k] = i;
            break;
          }
        }
      }

      // Sticky slot assignment: keep each active lamp pinned to its own PointLight until it leaves range
      const claimed = [false, false, false, false];
      const slotUsed = [false, false, false, false];
      for (let s = 0; s < pool.length; s++) {
        const curIdx = this.lampPoolSlotIdx[s];
        if (curIdx === -1) continue;
        for (let b = 0; b < pool.length; b++) {
          if (!claimed[b] && bestIdx[b] === curIdx) {
            claimed[b] = true;
            slotUsed[s] = true;
            break;
          }
        }
        if (!slotUsed[s]) {
          this.lampPoolSlotIdx[s] = -1;
        }
      }
      for (let b = 0; b < pool.length; b++) {
        if (claimed[b] || bestIdx[b] === -1) continue;
        for (let s = 0; s < pool.length; s++) {
          if (!slotUsed[s]) {
            this.lampPoolSlotIdx[s] = bestIdx[b];
            slotUsed[s] = true;
            break;
          }
        }
      }

      for (let s = 0; s < pool.length; s++) {
        const pl = pool[s];
        const li = this.lampPoolSlotIdx[s];
        if (li === -1) {
          pl.intensity = 0;
          continue;
        }
        const lamp = lamps[li];
        const dx = lamp.x - focusX;
        const dz = lamp.z - focusZ;
        const dy = (lamp.y - 6.0) - player.y;
        const dist = Math.sqrt(dx * dx + dz * dz + dy * dy * 1.6);
        const norm = Math.max(0, 1 - dist / maxRange);
        const falloff = norm * norm * (3 - 2 * norm); // smoothstep 0..1..0 with zero popping!
        pl.position.set(lamp.x, lamp.y - 0.5, lamp.z);
        this._lampColorTmp.setHex(lamp.color);
        pl.color.copy(this._lampColorTmp);
        pl.intensity = peakIntensity * falloff;
      }
    } else {
      for (let k = 0; k < pool.length; k++) {
        pool[k].intensity = 0;
        this.lampPoolSlotIdx[k] = -1;
      }
    }

    // 2. Smooth multi-district rim-light cross-fade for night city atmosphere
    if (envBiome === 'city' && isNight) {
      const t = ((player.lastT % 1) + 1) % 1;
      const distHex = t < 0.28 ? 0x38bdf8 : t < 0.52 ? 0xffa040 : t < 0.76 ? 0x2dd4bf : 0xe879f9;
      this._rimTargetColor.setHex(distHex);
      this.rimLight.color.lerp(this._rimTargetColor, 1 - Math.exp(-2.8 * dt));
    }

    // 3. Dynamic grazing-angle sun specular response across car clearcoat panels
    if (!isNight) {
      const camToCarX = player.x - this.camera.position.x;
      const camToCarZ = player.z - this.camera.position.z;
      const len = Math.hypot(camToCarX, camToCarZ) || 1;
      // Dot against sun horizontal vector (58, 38) normalized
      const sunDot = (camToCarX * 0.836 + camToCarZ * 0.548) / len;
      // Gentle boost when looking toward the sun at grazing angles (vivid fender/windshield glints!)
      const grazeFactor = 0.94 + Math.max(0, sunDot) * 0.24;
      this.sunLight.intensity = THREE.MathUtils.damp(
        this.sunLight.intensity,
        this.baseSunIntensity * grazeFactor,
        5.0,
        dt,
      );
    }

    // 4. Camera-angle-reactive optical headlight lens flare sprites (zero allocations)
    //    Smoothly damp flare scale/opacity (-65%) & emissiveIntensity during cutscenes/intro/showcase only;
    //    restore full finalized gameplay settings the instant normal driving control is active.
    const inCutsceneOrShowcase =
      this.phase !== 'playing' ||
      this.cinematic.isActive ||
      this.countdownTimer > 0 ||
      this.finishCamTimer > 0;
    const dampTarget = inCutsceneOrShowcase ? 1.0 : 0.0;
    this.cutsceneFlareDamp = THREE.MathUtils.damp(
      this.cutsceneFlareDamp,
      dampTarget,
      inCutsceneOrShowcase ? 9.0 : 7.5,
      dt,
    );
    if (this.cutsceneFlareDamp < 0.002 && dampTarget === 0) this.cutsceneFlareDamp = 0;
    if (this.cutsceneFlareDamp > 0.998 && dampTarget === 1) this.cutsceneFlareDamp = 1;

    const camToCarX = player.x - this.camera.position.x;
    const camToCarZ = player.z - this.camera.position.z;
    const camDist = Math.hypot(camToCarX, camToCarZ);
    const pFwdX = Math.sin(player.heading);
    const pFwdZ = Math.cos(player.heading);
    const camInFrontDot = (-camToCarX * pFwdX - camToCarZ * pFwdZ) / (camDist || 1);
    const driverCamActive =
      this.phase === 'playing' &&
      !this.cinematic.isActive &&
      this.finishCamTimer <= 0 &&
      this.cameraMode === 'hood' &&
      this.fpAirCamBlend < 0.25;
    const camFacingFrontBumper =
      !driverCamActive &&
      camDist < 15.0 &&
      camInFrontDot > 0.35 &&
      (this.cinematic.isActive || this.finishCamTimer > 0 || this.phase !== 'playing');
    const inVictoryShot =
      this.finishCamTimer > 0 ||
      this.cinematic.mode === 'victory' ||
      camFacingFrontBumper;
    const victoryTarget = inVictoryShot ? 1.0 : 0.0;
    if (inVictoryShot) {
      this.victoryLightDamp = 1.0;
    } else {
      this.victoryLightDamp = THREE.MathUtils.damp(
        this.victoryLightDamp,
        victoryTarget,
        7.5,
        dt,
      );
      if (this.victoryLightDamp < 0.002) this.victoryLightDamp = 0;
    }

    if (isLowVis) {
      for (let i = 0; i < this.racers.length; i++) {
        const r = this.racers[i];
        r.rig.updateHeadlightFlares?.(
          this.camera.position,
          this.cutsceneFlareDamp,
          this.victoryLightDamp,
          driverCamActive && r.isPlayer,
        );
      }
    }

    // 5. Environmental siren bounce lights reusing the last 2 slots of lampLightPool (ZERO extra PointLights in scene!)
    const allowSirenBounce =
      !this.isSoftwareGl &&
      getActiveGraphicsSettings().preset !== 'low' &&
      pool.length >= 2;
    const sirenActive =
      allowSirenBounce &&
      this.phase === 'playing' &&
      player.respawnTimer <= 0 &&
      !player.finished &&
      this.countdownTimer <= 0 &&
      this.finishCamTimer <= 0;
    const nearestCopDist =
      sirenActive && this.trafficEvents
        ? this.trafficEvents.getNearestCopDist(player.x, player.z)
        : Infinity;
    const activeCh = this.activeChopper;
    const policeAirNear =
      sirenActive &&
      activeCh !== null &&
      activeCh.isPolice &&
      !activeCh.friendly &&
      activeCh.phase !== 'retreat';
    const policeAirDist = policeAirNear && activeCh
      ? Math.hypot(activeCh.x - player.x, activeCh.z - player.z)
      : Infinity;

    const copProx =
      nearestCopDist < 52
        ? Math.pow(Math.max(0, 1 - nearestCopDist / 52), 1.35)
        : 0;
    const airProx =
      policeAirDist < 72
        ? Math.pow(Math.max(0, 1 - policeAirDist / 72), 1.2)
        : 0;
    const sirenProx = Math.max(copProx, airProx * 0.85);

    // 1. Long-throw shadowless pooled PointLights (distance=45, decay=1.4) + wide forward-pitched SpotLight
    // on the closest 1-2 pursuing police interceptors (<= 40 units)
    const copCount =
      sirenActive && this.trafficEvents
        ? this.trafficEvents.getClosestPursuitCops(player.x, player.z, 40, this._closestCopsBuf)
        : 0;
    const peakCopWash = isNight
      ? 112
      : isDusk
        ? 76
        : wx === 'fog' || wx === 'sandstorm'
          ? 82
          : 34;

    for (let k = 0; k < 2; k++) {
      const light = k === 0 ? this.policePursuitLight : this.policePursuitLight2;
      if (k < copCount) {
        const c = this._closestCopsBuf[k];
        const prox = THREE.MathUtils.clamp(1 - (c.dist - 6) / 34, 0.22, 1.0);
        const s = samplePoliceDoubleStrobe(this.elapsed, c.phaseOffset, this._policeStrobeSample);
        const peak = Math.max(s.blue, s.red);
        // Pitch the pool slightly ahead toward the player bumper & wet lane
        light.position.set(c.x + pFwdX * 1.4, c.y + 2.45, c.z + pFwdZ * 1.4);
        light.distance = 45;
        light.decay = 1.4;
        if (peak > 0.025) {
          const sum = Math.max(0.001, s.blue + s.red);
          // Electric Blue (0x0055ff) <-> rich violet overlap <-> Crimson Red (0xff0d1a)
          const rMix = s.red / sum;
          const gMix = (s.blue * 0.333 + s.red * 0.05) / sum;
          const bMix = (s.blue + s.red * 0.102) / sum;
          light.color.setRGB(rMix, gMix, bMix);
          light.intensity = peakCopWash * prox * peak;
        } else {
          light.intensity = 0;
        }
      } else if (light.intensity > 0 || light.position.y > -400) {
        light.intensity = 0;
        light.position.set(0, -500, 0);
      }
    }

    // Forward-pitched wide-angle SpotLight casting emergency waves past the player bumper onto wet road & guardrails
    const closest = copCount > 0 ? this._closestCopsBuf[0] : null;
    if (closest) {
      const s = samplePoliceDoubleStrobe(this.elapsed, closest.phaseOffset, this._policeStrobeSample);
      const peak = Math.max(s.blue, s.red);
      const sum = Math.max(0.001, s.blue + s.red);
      const rMix = s.red / sum;
      const gMix = (s.blue * 0.333 + s.red * 0.05) / sum;
      const bMix = (s.blue + s.red * 0.102) / sum;
      const proxThrow = THREE.MathUtils.clamp(1 - (closest.dist - 6) / 34, 0.2, 1.0);

      this.policeThrowSpot.position.set(closest.x, closest.y + 2.55, closest.z);
      this.policeThrowSpot.target.position.set(
        player.x + pFwdX * 19,
        player.y + 0.15,
        player.z + pFwdZ * 19,
      );
      this.policeThrowSpot.distance = 58;
      this.policeThrowSpot.decay = 1.35;
      if (peak > 0.025) {
        this.policeThrowSpot.color.setRGB(rMix, gMix, bMix);
        const spotPeak = isNight ? 135 : isDusk ? 88 : wx === 'fog' || wx === 'sandstorm' ? 92 : 36;
        this.policeThrowSpot.intensity = spotPeak * proxThrow * peak;
      } else {
        this.policeThrowSpot.intensity = 0;
      }

      // 2. Full-screen post-processing camera lens wash (< 30 units, max opacity 0.22) & micro chroma pulse (< 15 units)
      const pRightX = -pFwdZ;
      const pRightZ = pFwdX;
      const dx = closest.x - player.x;
      const dz = closest.z - player.z;
      const invDist = 1 / Math.max(0.001, closest.dist);
      const relRight = (dx * pRightX + dz * pRightZ) * invDist;

      this._sirenColorVec.set(rMix, gMix, bMix);
      this.sirenBiasX = relRight;

      const lensProx = closest.dist < 30 ? THREE.MathUtils.clamp((30 - closest.dist) / (30 - 5), 0, 1) : 0;
      this.sirenWashIntensity = lensProx * 0.22 * peak;

      if (closest.dist < 15 && peak > 0.55) {
        const chromaProx = THREE.MathUtils.clamp((15 - closest.dist) / (15 - 5), 0, 1);
        const flashSharp = THREE.MathUtils.clamp((peak - 0.55) / 0.45, 0, 1);
        this.sirenChromaIntensity = chromaProx * flashSharp * 0.0024;
      } else {
        this.sirenChromaIntensity = 0;
      }
    } else {
      if (this.policeThrowSpot.intensity > 0 || this.policeThrowSpot.position.y > -400) {
        this.policeThrowSpot.intensity = 0;
        this.policeThrowSpot.position.set(0, -500, 0);
      }
      this.sirenWashIntensity = 0;
      this.sirenChromaIntensity = 0;
      this.sirenBiasX = 0;
    }

    // Fallback DOM wash only when post-processing composer is inactive (e.g., low preset / software GL)
    const composerHandlesWash =
      !this.isSoftwareGl &&
      Boolean(this.speedBlurComposer) &&
      Boolean(this.radialBlurPass);
    const peLeft = this.policeEdgeLeftEl;
    const peRight = this.policeEdgeRightEl;
    const peBottom = this.policeEdgeBottomEl;
    if (peLeft && peRight && peBottom) {
      if (!composerHandlesWash && closest && this.sirenWashIntensity > 0.002) {
        const tone: 'blue' | 'violet' | 'red' =
          this._sirenColorVec.x > 0.35 && this._sirenColorVec.z > 0.35
            ? 'violet'
            : this._sirenColorVec.z >= this._sirenColorVec.x
              ? 'blue'
              : 'red';
        if (this.policeEdgeTone !== tone) {
          this.policeEdgeTone = tone;
          const rgb =
            tone === 'violet'
              ? '145, 45, 255'
              : tone === 'blue'
                ? '0, 85, 255'
                : '255, 13, 26';
          peLeft.style.background = `linear-gradient(to right, rgba(${rgb}, 1) 0%, rgba(${rgb}, 0.35) 55%, transparent 100%)`;
          peRight.style.background = `linear-gradient(to left, rgba(${rgb}, 1) 0%, rgba(${rgb}, 0.35) 55%, transparent 100%)`;
          peBottom.style.background = `linear-gradient(to top, rgba(${rgb}, 0.92) 0%, rgba(${rgb}, 0.32) 55%, transparent 100%)`;
        }
        const leftWeight = this.sirenBiasX < -0.18 ? 1.0 : this.sirenBiasX > 0.28 ? 0.22 : 0.65;
        const rightWeight = this.sirenBiasX > 0.18 ? 1.0 : this.sirenBiasX < -0.28 ? 0.22 : 0.65;
        peLeft.style.opacity = (this.sirenWashIntensity * leftWeight).toFixed(3);
        peRight.style.opacity = (this.sirenWashIntensity * rightWeight).toFixed(3);
        peBottom.style.opacity = (this.sirenWashIntensity * 0.78).toFixed(3);
      } else {
        peLeft.style.opacity = '0';
        peRight.style.opacity = '0';
        peBottom.style.opacity = '0';
      }
    }

    // 3. Keep borrowed lamp fallback for police air unit only (ground pursuit cars use dedicated pooled lights above)
    if (airProx > 0.01 && pool.length >= 2) {
      const sLeft = pool[pool.length - 2];
      const sRight = pool[pool.length - 1];
      this.lampPoolSlotIdx[pool.length - 2] = -1;
      this.lampPoolSlotIdx[pool.length - 1] = -1;
      this.sirenBorrowedLamps = true;

      const sFwdX = pFwdX;
      const sFwdZ = pFwdZ;
      const sRightX = -sFwdZ;
      const sRightZ = sFwdX;

      let halfW = 7.5;
      const trackSamples = this.track?.samples;
      if (trackSamples && trackSamples.length > 0) {
        const sIdx = Math.floor((((player.lastT % 1) + 1) % 1) * trackSamples.length) % trackSamples.length;
        halfW = trackSamples[sIdx].halfWidth;
      }
      const sideOffset = THREE.MathUtils.clamp(halfW * 0.86, 5.2, 9.2);
      const aheadOffset = 5.5;

      const airSample = samplePoliceDoubleStrobe(this.elapsed, 0.15, this._policeStrobeSample);
      const peakAir = isNight ? 46 : isDusk ? 30 : wx === 'fog' || wx === 'sandstorm' ? 32 : 12;

      sLeft.distance = 45;
      sLeft.decay = 1.4;
      sLeft.color.setHex(0x0055ff);
      sLeft.position.set(
        player.x + sFwdX * aheadOffset - sRightX * sideOffset,
        player.y + 4.4,
        player.z + sFwdZ * aheadOffset - sRightZ * sideOffset,
      );
      sLeft.intensity = peakAir * airProx * airSample.blue;

      sRight.distance = 45;
      sRight.decay = 1.4;
      sRight.color.setHex(0xff0d1a);
      sRight.position.set(
        player.x + sFwdX * aheadOffset + sRightX * sideOffset,
        player.y + 4.4,
        player.z + sFwdZ * aheadOffset + sRightZ * sideOffset,
      );
      sRight.intensity = peakAir * airProx * airSample.red;
    } else if (this.sirenBorrowedLamps && pool.length >= 2) {
      const sLeft = pool[pool.length - 2];
      const sRight = pool[pool.length - 1];
      sLeft.distance = 42;
      sLeft.decay = 1.55;
      sRight.distance = 42;
      sRight.decay = 1.55;
      if (!isLowVis) {
        sLeft.intensity = 0;
        sRight.intensity = 0;
      }
      this.sirenBorrowedLamps = false;
    }

    // 4. Reuse existing policeAirLight slot for laser contact rim highlight (ZERO extra PointLights in scene -> 60+ FPS!)
    const policeOwnsAirLight =
      activeCh !== null &&
      activeCh.isPolice &&
      activeCh.rig.policeLight === this.policeAirLight &&
      activeCh.phase !== 'retreat';
    if (!policeOwnsAirLight) {
      const allowLaserLight =
        !this.isSoftwareGl && getActiveGraphicsSettings().preset !== 'low';
      const laserReq = allowLaserLight
        ? this.targetingLasers?.getDominantLightRequest() ?? null
        : null;
      if (laserReq) {
        this.policeAirLight.color.setHex(laserReq.colorHex);
        this.policeAirLight.position.set(laserReq.x, laserReq.y, laserReq.z);
        this.policeAirLight.distance = laserReq.distance;
        this.policeAirLight.decay = 1.85;
        this.policeAirLight.intensity = laserReq.intensity;
      } else if (this.policeAirLight.intensity > 0 || this.policeAirLight.position.y > -400) {
        this.policeAirLight.intensity = 0;
        this.policeAirLight.position.set(0, -500, 0);
      }
    }
  }

  public setRearMirrorCanvas(canvas: HTMLCanvasElement | null): void {
    if (this.rearMirrorCanvas === canvas) return;
    this.rearMirrorCanvas = canvas;
    this.rearMirrorCtx = canvas ? canvas.getContext('2d', { alpha: false }) : null;
    this.rearMirrorFrame = 0;
  }

  private resetRearKillcam(clearCooldown = false): void {
    this.rearKillcamActive = false;
    this.rearKillcamPhase = 'idle';
    this.rearKillcamTimer = 0;
    this.rearKillcamElapsed = 0;
    this.rearKillcamHasMine = false;
    this.rearKillcamTrackRacerId = null;
    this.rearKillcamTrackCopId = null;
    this.rearKillcamIsAerial = false;
    this.rearKillcamLabel = '';
    this.rearKillcamBlend = 0;
    this.rearCam.fov = 40;
    this.rearCam.updateProjectionMatrix();
    if (clearCooldown) {
      this.rearKillcamCooldown = 0;
    }
  }

  private tryTriggerRearApproach(
    mx: number,
    my: number,
    mz: number,
    tx: number,
    ty: number,
    tz: number,
    label: string,
    trackRacerId: string | null,
    trackCopId: string | null = null,
  ): void {
    if (
      this.disposed ||
      this.phase !== 'playing' ||
      this.cameraMode !== 'hood' ||
      this.cinematic.isActive ||
      this.finishCamTimer > 0 ||
      this.countdownTimer > 0 ||
      this.rearKillcamActive ||
      this.rearKillcamCooldown > 0
    ) {
      return;
    }
    const player = this.racers[0];
    if (!player || player.respawnTimer > 0) return;
    const dx = mx - player.x;
    const dz = mz - player.z;
    const dist = Math.hypot(dx, dz);
    if (dist < 2.0 || dist > 165) return;
    const fwdX = Math.sin(player.heading);
    const fwdZ = Math.cos(player.heading);
    if ((dx * fwdX + dz * fwdZ) / dist > 0.35) return;

    this.rearKillcamActive = true;
    this.rearKillcamPhase = 'approach';
    this.rearKillcamTimer = REAR_APPROACH_MAX_TIME;
    this.rearKillcamElapsed = 0;
    this.rearKillcamMinePos.set(mx, my, mz);
    this.rearKillcamHasMine = true;
    this.rearKillcamTarget.set(tx, ty, tz);
    this.rearKillcamTrackRacerId = trackRacerId;
    this.rearKillcamTrackCopId = trackCopId;
    this.rearKillcamIsAerial = false;
    this.rearKillcamLabel = label;
    this.rearKillcamSide = Math.random() > 0.5 ? 1 : -1;
    // Frame nearly perpendicular to the mine->car line so the wide 4:1 mirror puts BOTH right across the lens!
    this.rearKillcamOrbitAngle = Math.atan2(mz - tz, mx - tx) + this.rearKillcamSide * 1.28;
    this.rearKillcamBlend = 1.0;
    this.emitHud();
  }

  private tryTriggerRearKillcam(
    wx: number,
    wy: number,
    wz: number,
    label: string,
    trackRacerId: string | null,
    isAerial: boolean,
    mineX?: number,
    mineY?: number,
    mineZ?: number,
    trackCopId: string | null = null,
  ): void {
    if (
      this.disposed ||
      this.phase !== 'playing' ||
      this.cameraMode !== 'hood' ||
      this.cinematic.isActive ||
      this.finishCamTimer > 0 ||
      this.countdownTimer > 0 ||
      this.rearKillcamCooldown > 0
    ) {
      return;
    }
    // Seamlessly upgrade an active pre-impact approach shot straight into the close-up impact shot!
    if (this.rearKillcamActive) {
      if (this.rearKillcamPhase === 'approach') {
        this.rearKillcamPhase = 'impact';
        this.rearKillcamTimer = REAR_IMPACT_DURATION;
        this.rearKillcamElapsed = 0;
        this.rearKillcamTarget.set(wx, wy, wz);
        if (trackRacerId) this.rearKillcamTrackRacerId = trackRacerId;
        if (trackCopId) this.rearKillcamTrackCopId = trackCopId;
        if (mineX !== undefined && mineY !== undefined && mineZ !== undefined) {
          this.rearKillcamHasMine = true;
          this.rearKillcamMinePos.set(mineX, mineY, mineZ);
        }
        this.rearKillcamLabel = label;
        this.rearKillcamBlend = 1.0;
        this.emitHud();
      }
      return;
    }

    const player = this.racers[0];
    if (!player || player.respawnTimer > 0) return;
    const dx = wx - player.x;
    const dz = wz - player.z;
    const dist = Math.hypot(dx, dz);
    const maxDist = isAerial ? 220 : 175;
    if (dist < 1.5 || dist > maxDist) return;
    const fwdX = Math.sin(player.heading);
    const fwdZ = Math.cos(player.heading);
    if ((dx * fwdX + dz * fwdZ) / dist > 0.3) return;

    this.rearKillcamActive = true;
    this.rearKillcamPhase = 'impact';
    this.rearKillcamTimer = REAR_IMPACT_DURATION;
    this.rearKillcamElapsed = 0;
    this.rearKillcamTarget.set(wx, wy, wz);
    this.rearKillcamHasMine = mineX !== undefined && mineY !== undefined && mineZ !== undefined;
    if (this.rearKillcamHasMine) {
      this.rearKillcamMinePos.set(mineX!, mineY!, mineZ!);
    }
    this.rearKillcamTrackRacerId = trackRacerId;
    this.rearKillcamTrackCopId = trackCopId;
    this.rearKillcamIsAerial = isAerial;
    this.rearKillcamLabel = label;
    this.rearKillcamSide = Math.random() > 0.5 ? 1 : -1;
    this.rearKillcamOrbitAngle = player.heading + this.rearKillcamSide * 1.1;
    this.rearKillcamBlend = 1.0;
    this.emitHud();
  }

  private updateRearKillcam(dt: number): void {
    if (this.rearKillcamCooldown > 0) {
      this.rearKillcamCooldown = Math.max(0, this.rearKillcamCooldown - dt);
    }
    if (!this.rearKillcamActive) {
      this.rearKillcamBlend = 0;
      return;
    }
    if (this.phase !== 'playing' || this.cameraMode !== 'hood' || this.cinematic.isActive || this.finishCamTimer > 0) {
      this.resetRearKillcam();
      this.emitHud();
      return;
    }

    this.rearKillcamElapsed += dt;
    if (this.rearKillcamTrackRacerId) {
      const tr = this.racers.find((r) => r.id === this.rearKillcamTrackRacerId);
      if (tr) {
        this.rearKillcamTarget.lerp(this._rearLookTmp.set(tr.x, tr.y + 1.15, tr.z), 1 - Math.exp(-16 * dt));
      }
    } else if (this.rearKillcamTrackCopId && this.trafficEvents) {
      const cops = this.trafficEvents.getPursuitCops();
      const cop = cops.find((c) => c.id === this.rearKillcamTrackCopId);
      if (cop) {
        this.rearKillcamTarget.lerp(this._rearLookTmp.set(cop.x, cop.y + 1.15, cop.z), 1 - Math.exp(-16 * dt));
      }
    }

    if (this.rearKillcamPhase === 'approach') {
      this.rearKillcamBlend = 1.0;
      this.rearKillcamTimer -= dt;
      if (this.rearKillcamTimer <= 0) {
        // Missed the mine — return smoothly without firing an empty blast shot
        this.rearKillcamPhase = 'return';
        this.rearKillcamTimer = REAR_RETURN_DURATION;
        this.emitHud();
      }
    } else if (this.rearKillcamPhase === 'impact') {
      this.rearKillcamBlend = 1.0;
      this.rearKillcamOrbitAngle += this.rearKillcamSide * 0.48 * dt;
      this.rearKillcamTimer -= dt;
      if (this.rearKillcamTimer <= 0) {
        this.rearKillcamPhase = 'return';
        this.rearKillcamTimer = REAR_RETURN_DURATION;
        this.emitHud();
      }
    } else if (this.rearKillcamPhase === 'return') {
      this.rearKillcamBlend = Math.max(0, this.rearKillcamTimer / REAR_RETURN_DURATION);
      this.rearKillcamTimer -= dt;
      if (this.rearKillcamTimer <= 0) {
        this.resetRearKillcam();
        this.rearKillcamCooldown = 1.0;
        this.emitHud();
      }
    }
  }

  private renderRearOpticalFeed(): void {
    if (
      this.disposed ||
      this.contextLost ||
      this.phase !== 'playing' ||
      this.cameraMode !== 'hood' ||
      this.cinematic.isActive ||
      this.finishCamTimer > 0 ||
      this.countdownTimer > 0 ||
      !this.rearMirrorCanvas ||
      !this.rearMirrorCtx
    ) {
      return;
    }

    const isCloseKillcam = this.rearKillcamActive;
    // Throttle rearview feed to 30Hz normally; run silky 60Hz during close-up mine/explosion killcam!
    if (!isCloseKillcam && (this.rearMirrorFrame++ & 1) !== 0) return;

    const player = this.racers.find((r) => r.isPlayer);
    if (!player || player.respawnTimer > 0) return;

    if (!this.rearRT) {
      this.rearRT = new THREE.WebGLRenderTarget(REAR_MIRROR_W, REAR_MIRROR_H, {
        minFilter: THREE.LinearFilter,
        magFilter: THREE.LinearFilter,
        depthBuffer: true,
        stencilBuffer: false,
      });
      this.rearPixelBuf = new Uint8Array(REAR_MIRROR_W * REAR_MIRROR_H * 4);
      this.rearImageData = new ImageData(REAR_MIRROR_W, REAR_MIRROR_H);
    }
    const buf = this.rearPixelBuf;
    const imgData = this.rearImageData;
    if (!buf || !imgData) return;

    player.rig.root.updateMatrixWorld(true);
    // Standard automotive rearview framing mounted above rear roofline / spoiler
    const rmOff = player.rig.rearMirrorOffset;
    _rearCamPos.copy(rmOff).applyMatrix4(player.rig.bodyGroup.matrixWorld);
    _rearCamLook.set(rmOff.x, rmOff.y - 1.57, rmOff.z - 30.0).applyMatrix4(player.rig.bodyGroup.matrixWorld);

    if (isCloseKillcam && this.rearKillcamBlend > 0.002) {
      const kEase = this.rearKillcamBlend * this.rearKillcamBlend * (3 - 2 * this.rearKillcamBlend);
      const isApproach = this.rearKillcamPhase === 'approach';
      const zoomIn = 1 - Math.exp(-9.0 * this.rearKillcamElapsed);

      // Frame squarely between the mine and the approaching car, or right on the exploding car/chopper!
      if (isApproach && this.rearKillcamHasMine) {
        this._rearLookTmp.lerpVectors(this.rearKillcamMinePos, this.rearKillcamTarget, 0.45);
      } else if (this.rearKillcamHasMine && this.rearKillcamElapsed < 0.35) {
        const blastBlend = Math.min(1, this.rearKillcamElapsed / 0.35);
        this._rearLookTmp.lerpVectors(this.rearKillcamMinePos, this.rearKillcamTarget, 0.35 + blastBlend * 0.65);
      } else {
        this._rearLookTmp.copy(this.rearKillcamTarget);
      }
      if (this.rearKillcamIsAerial) {
        this._rearLookTmp.y += 1.0;
      }

      let orbitDist: number;
      let targetFov: number;
      if (this.rearKillcamIsAerial) {
        orbitDist = THREE.MathUtils.lerp(15.5, 12.6, zoomIn) + Math.min(2.6, this.rearKillcamElapsed * 1.4);
        targetFov = THREE.MathUtils.lerp(36, 27, zoomIn);
      } else if (isApproach) {
        const sep = this.rearKillcamHasMine
          ? Math.hypot(
              this.rearKillcamMinePos.x - this.rearKillcamTarget.x,
              this.rearKillcamMinePos.z - this.rearKillcamTarget.z,
            )
          : 8;
        const tightDist = THREE.MathUtils.clamp(sep * 0.66 + 3.1, 7.0, 11.4);
        orbitDist = THREE.MathUtils.lerp(tightDist + 2.8, tightDist, zoomIn);
        targetFov = THREE.MathUtils.lerp(36, 23, zoomIn);
      } else {
        // Punch right in on detonation, then ease back slightly so the soaring wreck fills the 4:1 mirror
        const impactPull = Math.min(2.8, this.rearKillcamElapsed * 1.85);
        orbitDist = THREE.MathUtils.lerp(9.8, 7.6, zoomIn) + impactPull;
        targetFov = THREE.MathUtils.lerp(24, 30, Math.min(1, this.rearKillcamElapsed / 1.1));
      }

      const camX = this._rearLookTmp.x + Math.cos(this.rearKillcamOrbitAngle) * orbitDist;
      const camZ = this._rearLookTmp.z + Math.sin(this.rearKillcamOrbitAngle) * orbitDist;
      const floorY = this.track ? this.track.getTerrainHeightAt(camX, camZ) : this._rearLookTmp.y - 1.0;
      const camY = this.rearKillcamIsAerial
        ? Math.max(floorY + 2.6, this._rearLookTmp.y - 1.4)
        : Math.max(floorY + 1.45, this._rearLookTmp.y + (isApproach ? 0.95 : 1.35));

      this._rearClosePosTmp.set(camX, camY, camZ);
      _rearCamPos.lerp(this._rearClosePosTmp, kEase);
      _rearCamLook.lerp(this._rearLookTmp, kEase);

      this.rearCam.fov = THREE.MathUtils.lerp(40, targetFov, kEase);
      this.rearCam.updateProjectionMatrix();
    } else if (Math.abs(this.rearCam.fov - 40) > 0.05) {
      this.rearCam.fov = 40;
      this.rearCam.updateProjectionMatrix();
    }

    this.rearCam.position.copy(_rearCamPos);
    this.rearCam.lookAt(_rearCamLook);

    const prevRT = this.renderer.getRenderTarget();
    const prevShadowEnabled = this.renderer.shadowMap.enabled;
    const prevShadowAutoUpdate = this.renderer.shadowMap.autoUpdate;

    try {
      this.renderer.shadowMap.enabled = false;
      this.renderer.shadowMap.autoUpdate = false;
      this.renderer.setRenderTarget(this.rearRT);
      this.renderer.render(this.scene, this.rearCam);
      this.renderer.readRenderTargetPixels(
        this.rearRT,
        0,
        0,
        REAR_MIRROR_W,
        REAR_MIRROR_H,
        buf,
      );
    } finally {
      this.renderer.setRenderTarget(prevRT);
      this.renderer.shadowMap.enabled = prevShadowEnabled;
      this.renderer.shadowMap.autoUpdate = prevShadowAutoUpdate;
    }

    const dst = imgData.data;
    const lut = REAR_LINEAR_TO_SRGB_LUT;
    for (let i = 0; i < buf.length; i += 4) {
      dst[i] = lut[buf[i]];
      dst[i + 1] = lut[buf[i + 1]];
      dst[i + 2] = lut[buf[i + 2]];
      dst[i + 3] = 255;
    }
    this.rearMirrorCtx.putImageData(imgData, 0, 0);
  }

  private updateDebris(dt: number): void {
    let dirty = false;
    for (let i = 0; i < MAX_DEBRIS; i++) {
      const d = this.debrisPool[i];
      if (!d.active) continue;
      dirty = true;
      d.life -= dt;
      if (d.life <= 0) {
        d.active = false;
        this.debrisDummy.position.set(0, -140, 0);
        this.debrisDummy.updateMatrix();
        this.debrisMesh.setMatrixAt(i, this.debrisDummy.matrix);
        continue;
      }
      d.vy -= 26 * dt;
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      d.z += d.vz * dt;
      d.rx += 7.5 * dt;
      d.ry += 6.2 * dt;
      if (d.y < -10) {
        d.vy = Math.abs(d.vy) * 0.45;
        d.y = -10;
      }
      const sc = Math.min(1, d.life * 2);
      this.debrisDummy.position.set(d.x, d.y, d.z);
      this.debrisDummy.rotation.set(d.rx, d.ry, 0);
      this.debrisDummy.scale.set(sc, sc, sc);
      this.debrisDummy.updateMatrix();
      this.debrisMesh.setMatrixAt(i, this.debrisDummy.matrix);
    }
    if (dirty) {
      this.debrisMesh.instanceMatrix.needsUpdate = true;
    }
  }

  private updateEmpWaves(dt: number): void {
    for (let i = this.empWaves.length - 1; i >= 0; i--) {
      const w = this.empWaves[i];
      w.life -= dt;
      if (w.life <= 0) {
        this.scene.remove(w.mesh);
        w.mesh.geometry.dispose();
        w.mat.dispose();
        this.empWaves.splice(i, 1);
        continue;
      }
      const t = 1 - w.life / w.maxLife;
      const s = 1 + t * 14.5;
      w.mesh.scale.set(s, s, s);
      w.mat.opacity = (1 - t) * 0.92;
    }
  }

  private updateLaserBeams(dt: number): void {
    for (let i = this.laserBeams.length - 1; i >= 0; i--) {
      const b = this.laserBeams[i];
      b.life -= dt;
      if (b.life <= 0) {
        this.scene.remove(b.group);
        b.coreMat.dispose();
        b.outerMat.dispose();
        this.laserBeams.splice(i, 1);
        continue;
      }
      const ratio = b.life / b.maxLife;
      b.coreMat.opacity = ratio * 0.98;
      b.outerMat.opacity = ratio * 0.68;
      b.group.scale.x = 0.55 + ratio * 0.75;
      b.group.scale.y = 0.55 + ratio * 0.75;
    }
  }

  private updateParticles(dt: number): void {
    let dirty = false;
    for (let i = 0; i < MAX_PARTICLES; i++) {
      const p = this.particlePool[i];
      if (!p.active) continue;
      dirty = true;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        this.particlePositions[i * 3 + 1] = -120;
        continue;
      }
      p.vy -= 14 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      const fade = p.life / p.maxLife;
      this.particlePositions[i * 3] = p.x;
      this.particlePositions[i * 3 + 1] = p.y;
      this.particlePositions[i * 3 + 2] = p.z;
      this.particleColors[i * 3] = p.r * fade;
      this.particleColors[i * 3 + 1] = p.g * fade;
      this.particleColors[i * 3 + 2] = p.b * fade;
    }
    if (dirty) {
      this.particleGeo.attributes.position.needsUpdate = true;
      this.particleGeo.attributes.color.needsUpdate = true;
    }
  }

  private updateGuardrailSparks(dt: number): void {
    let dirty = false;
    for (let i = 0; i < MAX_GUARDRAIL_SPARKS; i++) {
      const p = this.sparkPool[i];
      if (!p.active) continue;
      dirty = true;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        this.sparkPositions[i * 3 + 1] = -120;
        continue;
      }
      p.vy -= 18 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      const fade = p.life / p.maxLife;
      const idx = i * 3;
      this.sparkPositions[idx] = p.x;
      this.sparkPositions[idx + 1] = p.y;
      this.sparkPositions[idx + 2] = p.z;
      this.sparkColors[idx] = p.r * fade;
      this.sparkColors[idx + 1] = p.g * fade;
      this.sparkColors[idx + 2] = p.b * fade;
    }
    if (dirty) {
      this.sparkGeo.attributes.position.needsUpdate = true;
      this.sparkGeo.attributes.color.needsUpdate = true;
    }
  }

  private getSortedRacers(): RacerState[] {
    return [...this.racers].sort((a, b) => b.totalProgress - a.totalProgress);
  }

  private getRacerPlace(target: RacerState): number {
    const sorted = this.getSortedRacers();
    return sorted.findIndex((r) => r.id === target.id) + 1;
  }

  private emitHud(): void {
    const player = this.racers[0];
    if (!player) return;

    const sorted = this.getSortedRacers();
    const place = sorted.findIndex((r) => r.id === 'player') + 1;
    const speed = Math.hypot(player.vx, player.vz);
    const speedKmh = Math.round(speed * 3.4);
    const gear = player.tx.gear;
    const rpmRatio = player.tx.rpmRatio;

    const fwSpec = FRONT_WEAPONS.find((w) => w.id === player.frontWeapon) ?? FRONT_WEAPONS[0];
    const rwSpec = REAR_WEAPONS.find((w) => w.id === player.rearWeapon) ?? REAR_WEAPONS[0];

    const dots: MinimapDot[] = this.racers.map((r) => {
      const m = this.track.worldToMinimap(r.x, r.z);
      return {
        x: m.x,
        y: m.y,
        isPlayer: r.isPlayer,
        color: r.isPlayer ? '#facc15' : r.id === this.nemesisId ? '#ff1e56' : '#ef4444',
      };
    });

    const danger = player.respawnTimer <= 0 ? this.clusterBombs.getNearestDanger(player.x, player.z, 20) : null;
    let bombAlert: HudSnapshot['bombAlert'] = null;
    if (danger) {
      const pScreen = new THREE.Vector3(player.x, player.y, player.z).project(this.camera);
      const bScreen = new THREE.Vector3(danger.worldX, player.y, danger.worldZ).project(this.camera);
      let sdx = bScreen.x - pScreen.x;
      let sdy = -(bScreen.y - pScreen.y);
      if (bScreen.z > 1) {
        sdx = -sdx;
        sdy = -sdy;
      }
      const angleDeg = Math.round(Math.atan2(sdx, -sdy) * (180 / Math.PI));
      bombAlert = {
        timer: Math.round(danger.timer * 10) / 10,
        dist: Math.round(danger.dist),
        angleDeg,
      };
    }

    let threatAlert: HudSnapshot['threatAlert'] = null;
    if (player.respawnTimer <= 0) {
      if (this.activeDrone) {
        threatAlert = {
          kind: 'drone',
          dist: Math.round(Math.hypot(this.activeDrone.x - player.x, this.activeDrone.z - player.z)),
        };
      } else if (this.clusterDrops.length > 0) {
        let bestDist = Infinity;
        for (const c of this.clusterDrops) {
          const d = Math.hypot(c.x - player.x, c.z - player.z);
          if (d < bestDist) bestDist = d;
        }
        threatAlert = { kind: 'cluster_barrage', dist: Math.round(bestDist) };
      } else if (this.siegeMissiles.length > 0) {
        let bestDist = Infinity;
        for (const m of this.siegeMissiles) {
          const d = Math.hypot(m.targetX - player.x, m.targetZ - player.z);
          if (d < bestDist) bestDist = d;
        }
        threatAlert = { kind: 'siege_missile', dist: Math.round(bestDist) };
      } else if (this.activeArtillery && this.activeArtillery.phase !== 'cooldown') {
        threatAlert = {
          kind: 'artillery',
          dist: Math.round(Math.hypot(this.activeArtillery.x - player.x, this.activeArtillery.z - player.z)),
        };
      } else if (this.roadblocks.length > 0) {
        let nearestRb: ActiveRoadblock | null = null;
        let bestDist = 165;
        for (const rb of this.roadblocks) {
          const d = Math.hypot(rb.centerX - player.x, rb.centerZ - player.z);
          if (d < bestDist) {
            bestDist = d;
            nearestRb = rb;
          }
        }
        if (nearestRb) {
          threatAlert = {
            kind: 'roadblock',
            dist: Math.round(bestDist),
            laneHint: nearestRb.laneHint,
          };
        }
      }
    }

    const chPrompt = this.activeChopper;
    const rcPrompt =
      player.respawnTimer <= 0 &&
      !player.finished &&
      !this.cinematic.isActive &&
      this.countdownTimer <= 0 &&
      this.finishCamTimer <= 0
        ? this.routeChangers?.getProximityPrompt(
            player.x,
            player.z,
            this.racers,
            this.trafficEvents?.getPursuitCops() ?? [],
            chPrompt
              ? {
                  x: chPrompt.x,
                  y: chPrompt.y,
                  z: chPrompt.z,
                  friendly: chPrompt.friendly,
                  isPolice: chPrompt.isPolice,
                }
              : null,
          ) ?? null
        : null;

    this.onHudUpdate({
      phase: this.phase,
      planetId: this.planet.id,
      planetName: this.planet.name,
      isBossDuel: this.planet.isBossDuel,
      bossName: this.planet.bossName,
      envBiome: this.planet.envBiome,
      timeOfDay: this.planet.timeOfDay,
      weather: this.planet.weather,
      place,
      totalRacers: this.racers.length,
      lap: Math.min(this.planet.laps, Math.max(1, player.lap)),
      totalLaps: this.planet.laps,
      countdown: this.countdownTimer > 0 ? Math.ceil(this.countdownTimer) : -1,
      cash: Math.round(this.cash),
      raceEarnings: Math.round(this.raceEarnings),
      prizeCash: Math.round(this.prizeCash),
      playerWrecks: this.playerWrecks,
      raceElapsedSec: Math.round(this.raceElapsedSec * 10) / 10,
      speedKmh,
      gear,
      rpmRatio,
      hp: Math.round(player.hp),
      maxHp: player.maxHp,
      nitro: Math.round(player.nitro),
      jumpCharge: Math.round(player.jumpCharge),
      empCharge: Math.round(player.empCharge),
      driftCharge: Math.min(100, Math.round((player.driftCharge / 1.45) * 100)),
      rockets: player.rockets,
      maxRockets: player.maxRockets,
      mines: player.mines,
      maxMines: player.maxMines,
      frontWeaponName: fwSpec.name,
      rearWeaponName: rwSpec.name,
      isDrifting: player.wasDrifting && speedKmh > 45,
      isBoosting: player.isBoostingNow,
      isMiniTurbo: player.miniTurboTimer > 0,
      isAirborne: player.airborne,
      wrongWay: player.wrongWay,
      wrongWayResetSec: player.wrongWay ? Math.max(0, 5.0 - player.wrongWayTimer) : undefined,
      photoFinish: this.finishCamTimer > 0 && !this.cinematic.showLetterbox,
      takedowns: this.takedowns,
      strikePoints: Math.round(this.strikePoints),
      chopperReady: this.strikePoints >= 100 && !this.activeChopper,
      chopperActive: this.activeChopper
        ? this.activeChopper.isPolice
          ? 'police'
          : this.activeChopper.friendly
          ? 'allied'
          : 'hostile'
        : 'none',
      musicTrackIdx: soundEngine.getCurrentTrackIdx(),
      cameraMode: this.cameraMode,
      rearThreatActive: (() => {
        const pFwdX = Math.sin(player.heading);
        const pFwdZ = Math.cos(player.heading);
        const maxRangeSq = 22 * 22;
        for (let i = 0; i < this.racers.length; i++) {
          const r = this.racers[i];
          if (r.isPlayer || r.respawnTimer > 0) continue;
          const dx = r.x - player.x;
          const dz = r.z - player.z;
          const dSq = dx * dx + dz * dz;
          if (dSq > 0.5 && dSq < maxRangeSq) {
            const dot = (dx * pFwdX + dz * pFwdZ) / Math.sqrt(dSq);
            if (dot < -0.2) return true;
          }
        }
        const cops = this.trafficEvents?.getPursuitCops();
        if (cops && cops.length > 0) {
          for (let i = 0; i < cops.length; i++) {
            const c = cops[i];
            const dx = c.x - player.x;
            const dz = c.z - player.z;
            const dSq = dx * dx + dz * dz;
            if (dSq > 0.5 && dSq < maxRangeSq) {
              const dot = (dx * pFwdX + dz * pFwdZ) / Math.sqrt(dSq);
              if (dot < -0.2) return true;
            }
          }
        }
        return false;
      })(),
      rearKillcam: this.rearKillcamActive
        ? {
            active: this.rearKillcamPhase !== 'return',
            phase: this.rearKillcamPhase === 'idle' ? 'return' : this.rearKillcamPhase,
            label: this.rearKillcamLabel,
            isAerial: this.rearKillcamIsAerial,
          }
        : undefined,
      minimapPath: this.track.minimapPath,
      shortcutMinimapPaths: this.track.shortcutMinimapPaths,
      minimapDots: dots,
      playerHeadingRad: player.heading,
      callout: this.callout,
      bombAlert,
      threatAlert,
      trafficAlert: this.trafficEvents?.getHudAlert(player) ?? null,
      policeBoxIn: this.trafficEvents?.getPoliceBoxInHud(player) ?? null,
      pursuitTension: (() => {
        if (
          this.phase !== 'playing' ||
          player.respawnTimer > 0 ||
          player.finished ||
          this.cinematic.isActive ||
          this.countdownTimer > 0 ||
          this.finishCamTimer > 0
        ) {
          return null;
        }
        const copNearDist = this.trafficEvents
          ? this.trafficEvents.getNearestCopDist(player.x, player.z)
          : Infinity;
        const copDanger =
          copNearDist < 13.5 ? THREE.MathUtils.clamp((13.5 - copNearDist) / 9.5, 0, 1) : 0;

        const ch = this.activeChopper;
        const chopperThreat =
          ch !== null &&
          !ch.friendly &&
          ch.phase !== 'retreat' &&
          (ch.targetId === player.id || (ch.isPolice && Math.hypot(ch.x - player.x, ch.z - player.z) < 62));
        const airDanger = chopperThreat && ch
          ? ch.phase === 'strafe'
            ? 0.92
            : ch.phase === 'orbit'
              ? 0.66
              : 0.42
          : 0;

        const intensity = Math.max(copDanger, airDanger);
        if (intensity <= 0.04) return null;
        const kind: 'cop' | 'chopper' | 'both' =
          copDanger > 0.04 && airDanger > 0.04 ? 'both' : airDanger > copDanger ? 'chopper' : 'cop';
        return { intensity, kind };
      })(),
      routeChangerPrompt: rcPrompt
        ? { kind: rcPrompt.kind, dist: rcPrompt.dist, targetKind: rcPrompt.targetKind }
        : null,
      cinematic: {
        active: this.cinematic.showLetterbox,
        mode: this.cinematic.mode,
        caption: this.cinematic.caption,
        tone: this.cinematic.tone,
        autopilot: this.isAlliedAutopilotActive(),
      },
      titleIntro: this.titleIntroSnap,
      standings: sorted.map((r, idx) => ({
        name: r.name,
        isPlayer: r.isPlayer,
        isNemesis: r.id === this.nemesisId,
        place: idx + 1,
        vehicle: r.spec.name,
        hp: Math.round(r.hp),
        maxHp: r.maxHp,
        respawning: r.respawnTimer > 0,
      })),
    });
  }

  // ─── DEVELOPER FREE-CAM, MARKER & 3D INSPECTOR API ───
  public enterDevMode(planetId?: PlanetId): void {
    soundEngine.updateEngine(false, 0, false, false);
    soundEngine.updateChopperAudio(false, 999);
    soundEngine.updateQuadcopterAudio(false, 999);
    soundEngine.stopCountdownBeeps();
    soundEngine.stopPoliceVoice();
    this.cinematic?.cancel();
    this.disposeTitleIntro();
    this.titleIntroSnap = {
      active: false,
      sceneIndex: 4,
      progress: 1,
      blackAlpha: 0,
      titleText: '',
      subtitleText: '',
    };
    this.clearActiveChopper();
    this.clearStage2Threats();
    this.resetAllOccluders();
    this.keysHeld.clear();

    const targetId = planetId ?? this.saveState.selectedPlanet;
    const targetPlanet = PLANETS.find((p) => p.id === targetId) ?? this.planet;
    if (this.planet.id !== targetPlanet.id || this.racers.length === 0) {
      this.loadPlanetScene(targetPlanet);
      this.spawnRacers();
    }

    this.devModeActive = true;
    this.devFrozen = true;
    this.phase = 'paused';
    this.devObjectMap.clear();
    this.devChildHistory.clear();
    this.ensureDevHighlightBox();
    this.setDevHighlightBoxVisible(false);

    // Wide free-fly lens + lighter fog so the entire map is clear from above
    this.devSavedFov = this.camera.fov;
    this.camera.fov = 58;
    this.camera.updateProjectionMatrix();
    this.applyDevFog(true);

    // Spawn high over the whole map so you can fly freely everywhere
    this.teleportDevCameraToOverview();
    this.syncDevOverpassLod(true);
    this.emitHud();
  }

  private applyDevFog(active: boolean): void {
    const fog = this.scene.fog;
    if (!(fog instanceof THREE.FogExp2)) return;
    if (active) {
      if (this.devSavedFogDensity === null) {
        this.devSavedFogDensity = fog.density;
      }
      fog.density = Math.min(fog.density * 0.28, 0.0012);
    } else if (this.devSavedFogDensity !== null) {
      fog.density = this.devSavedFogDensity;
      this.devSavedFogDensity = null;
    }
  }

  private syncDevOverpassLod(force = false): void {
    if (!this.highwayOverpass) return;
    if (!force && this.camera.position.distanceToSquared(this.devLastOverpassCam) < 900) return;
    this.devLastOverpassCam.copy(this.camera.position);
    this.activeCameraViews[0].mode = 'chase';
    this.activeCameraViews[0].isJumpCamActive = true;
    this.highwayOverpass.update(
      0,
      this.camera.position.x,
      this.camera.position.y,
      this.camera.position.z,
      this.activeCameraViews,
    );
  }

  public exitDevMode(): void {
    if (!this.devModeActive) return;
    this.clearAllDevSwapPreviews();
    this.resetAllDevTransforms();
    this.restoreAllDevHidden();
    this.setDevHighlightBoxVisible(false);
    this.devObjectMap.clear();
    this.devChildHistory.clear();
    this.camera.fov = this.devSavedFov;
    this.camera.updateProjectionMatrix();
    this.applyDevFog(false);
    this.devModeActive = false;
    this.devFrozen = true;
    this.setPhase('title');
  }

  public setDevPlanet(planetId: PlanetId): void {
    if (!this.devModeActive) return;
    const targetPlanet = PLANETS.find((p) => p.id === planetId);
    if (!targetPlanet) return;
    this.clearAllDevSwapPreviews();
    this.resetAllDevTransforms();
    this.restoreAllDevHidden();
    this.setDevHighlightBoxVisible(false);
    this.devObjectMap.clear();
    this.devChildHistory.clear();
    this.devSavedFogDensity = null;
    this.loadPlanetScene(targetPlanet);
    this.applyDevFog(true);
    this.spawnRacers();
    this.teleportDevCameraToOverview();
    this.syncDevOverpassLod(true);
    this.emitHud();
  }

  public setDevFrozen(frozen: boolean): void {
    this.devFrozen = frozen;
  }

  public getDevPlanetInfo(): { id: PlanetId; name: string; totalLength: number } {
    return {
      id: this.planet.id,
      name: this.planet.name,
      totalLength: Math.round(this.track.totalLength),
    };
  }

  public getDevCameraState(): { pos: THREE.Vector3; yaw: number; pitch: number } {
    return {
      pos: this.camera.position.clone(),
      yaw: this.devCamYaw,
      pitch: this.devCamPitch,
    };
  }

  public setDevCameraState(x: number, y: number, z: number, yaw: number, pitch: number): void {
    this.devCamYaw = yaw;
    this.devCamPitch = THREE.MathUtils.clamp(pitch, -Math.PI * 0.49, Math.PI * 0.49);
    this.camera.position.set(x, y, z);
    this.camera.rotation.order = 'YXZ';
    this.camera.rotation.set(this.devCamPitch, this.devCamYaw, 0);
  }

  public moveDevCamera(forward: number, right: number, up: number): void {
    if (!this.devModeActive) return;
    const fwd = new THREE.Vector3(0, 0, -1).applyEuler(this.camera.rotation);
    const flatRight = new THREE.Vector3(1, 0, 0).applyEuler(new THREE.Euler(0, this.devCamYaw, 0));
    this.camera.position.addScaledVector(fwd, forward);
    this.camera.position.addScaledVector(flatRight, right);
    this.camera.position.y += up;
    if (this.devFrozen) this.syncDevOverpassLod(false);
  }

  public rotateDevCamera(deltaYaw: number, deltaPitch: number): void {
    if (!this.devModeActive) return;
    this.devCamYaw += deltaYaw;
    this.devCamPitch = THREE.MathUtils.clamp(this.devCamPitch + deltaPitch, -Math.PI * 0.49, Math.PI * 0.49);
    this.camera.rotation.order = 'YXZ';
    this.camera.rotation.set(this.devCamPitch, this.devCamYaw, 0);
  }

  public teleportDevCameraToTrackT(t: number): void {
    const wrapped = ((t % 1) + 1) % 1;
    const s = this.track.getSampleAtT(wrapped);
    const camX = s.x - s.tx * 52 + s.nx * 18;
    const camY = s.y + 24;
    const camZ = s.z - s.tz * 52 + s.nz * 18;
    this.focusDevCameraOnPoint(camX, camY, camZ, s.x, s.y + 2, s.z);
  }

  public teleportDevCameraToCar(): void {
    const p = this.racers[0];
    if (!p) {
      this.teleportDevCameraToTrackT(0);
      return;
    }
    const fx = Math.sin(p.heading);
    const fz = Math.cos(p.heading);
    this.focusDevCameraOnPoint(p.x - fx * 18 + 6, p.y + 8, p.z - fz * 18 + 6, p.x, p.y + 1.5, p.z);
  }

  public teleportDevCameraToOverview(): void {
    const samples = this.track.samples;
    if (samples.length === 0) {
      this.focusDevCameraOnPoint(0, 260, 280, 0, 10, 0);
      return;
    }
    let minX = Infinity;
    let maxX = -Infinity;
    let minZ = Infinity;
    let maxZ = -Infinity;
    let sumY = 0;
    for (let i = 0; i < samples.length; i++) {
      const s = samples[i];
      if (s.x < minX) minX = s.x;
      if (s.x > maxX) maxX = s.x;
      if (s.z < minZ) minZ = s.z;
      if (s.z > maxZ) maxZ = s.z;
      sumY += s.y;
    }
    const cx = (minX + maxX) * 0.5;
    const cz = (minZ + maxZ) * 0.5;
    const cy = sumY / samples.length;
    const span = Math.max(maxX - minX, maxZ - minZ, 260);
    const height = THREE.MathUtils.clamp(span * 0.42, 160, 520);
    const offset = THREE.MathUtils.clamp(span * 0.48, 190, 560);
    this.focusDevCameraOnPoint(cx, cy + height, cz + offset, cx, cy, cz);
  }

  public focusDevCameraOnTarget(target: DevTargetInfo): void {
    const sizeMax = Math.max(target.boxSize.x, target.boxSize.y, target.boxSize.z, 6);
    const dist = THREE.MathUtils.clamp(sizeMax * 1.65, 14, 140);
    this.focusDevCameraOnPoint(
      target.worldPos.x + dist * 0.72,
      target.worldPos.y + dist * 0.55,
      target.worldPos.z + dist * 0.72,
      target.worldPos.x,
      target.worldPos.y,
      target.worldPos.z,
    );
  }

  private focusDevCameraOnPoint(
    camX: number,
    camY: number,
    camZ: number,
    tx: number,
    ty: number,
    tz: number,
  ): void {
    this.camera.rotation.order = 'YXZ';
    this.camera.position.set(camX, camY, camZ);
    this.camera.lookAt(tx, ty, tz);
    this.devCamYaw = this.camera.rotation.y;
    this.devCamPitch = THREE.MathUtils.clamp(this.camera.rotation.x, -Math.PI * 0.49, Math.PI * 0.49);
    this.camera.rotation.set(this.devCamPitch, this.devCamYaw, 0);
    this.syncDevOverpassLod(true);
  }

  public getDevMinimapData(): {
    path: string;
    shortcutPaths: string[];
    camX: number;
    camY: number;
    dirX: number;
    dirY: number;
  } {
    const camMin = this.track.worldToMinimap(this.camera.position.x, this.camera.position.z);
    const fwd = new THREE.Vector3(0, 0, -1).applyEuler(this.camera.rotation);
    const len = Math.hypot(fwd.x, fwd.z) || 1;
    return {
      path: this.track.minimapPath,
      shortcutPaths: this.track.shortcutMinimapPaths,
      camX: camMin.x,
      camY: camMin.y,
      dirX: fwd.x / len,
      dirY: fwd.z / len,
    };
  }

  public projectWorldToMinimap(x: number, z: number): { x: number; y: number } {
    return this.track.worldToMinimap(x, z);
  }

  public teleportDevCameraToMinimapPoint(mx: number, my: number): void {
    const samples = this.track.samples;
    if (samples.length === 0) return;
    let bestT = 0;
    let bestDist = Infinity;
    for (let i = 0; i < samples.length; i++) {
      const s = samples[i];
      const p = this.track.worldToMinimap(s.x, s.z);
      const d = (p.x - mx) ** 2 + (p.y - my) ** 2;
      if (d < bestDist) {
        bestDist = d;
        bestT = s.t;
      }
    }
    this.teleportDevCameraToTrackT(bestT);
  }

  public projectWorldToNormalizedScreen(pos: { x: number; y: number; z: number }): { x: number; y: number; visible: boolean } {
    const v = new THREE.Vector3(pos.x, pos.y, pos.z).project(this.camera);
    const visible = v.z >= -1 && v.z <= 1 && v.x >= -1.05 && v.x <= 1.05 && v.y >= -1.05 && v.y <= 1.05;
    return {
      x: (v.x + 1) * 0.5,
      y: (1 - v.y) * 0.5,
      visible,
    };
  }

  private ensureDevHighlightBox(): THREE.Box3Helper {
    if (!this.devMarkerBox) {
      this.devMarkerBox = new THREE.Box3();
    }
    if (!this.devHighlightBox) {
      this.devHighlightBox = new THREE.Box3Helper(this.devMarkerBox, 0x00f0ff);
      this.devHighlightBox.name = '__dev_highlight_box__';
      this.devHighlightBox.renderOrder = 999;
      this.scene.add(this.devHighlightBox);
    }
    return this.devHighlightBox;
  }

  private setDevHighlightBoxVisible(visible: boolean, colorHex = 0x00f0ff): void {
    if (!this.devHighlightBox) return;
    this.devHighlightBox.visible = visible;
    const mat = this.devHighlightBox.material;
    if (mat instanceof THREE.LineBasicMaterial) {
      mat.color.setHex(colorHex);
      mat.depthTest = false;
      mat.transparent = true;
      mat.opacity = 0.95;
    }
  }

  private collectDevRaycastHits(nx: number, ny: number): THREE.Intersection[] {
    const ndc = new THREE.Vector2(nx * 2 - 1, -(ny * 2 - 1));
    this.devRaycaster.setFromCamera(ndc, this.camera);
    this.devRaycaster.far = 1800;

    const hits = this.devRaycaster.intersectObjects(this.scene.children, true);
    return hits.filter((h) => {
      const o = h.object;
      if (!o || !(o as THREE.Mesh).isMesh) return false;
      if (o === this.devHighlightBox) return false;
      // Ignore sky domes & huge background spheres or particle points
      if (o.name === '__dev_highlight_box__' || o.name.startsWith('__dev_swap_preview__')) return false;
      if (!o.visible) return false;
      // Walk ancestors to ensure not hidden or skybox
      let p: THREE.Object3D | null = o;
      while (p) {
        if (!p.visible) return false;
        const ln = (p.name || '').toLowerCase();
        if (ln.startsWith('__dev_swap_preview__')) return false;
        if (ln.includes('skydome') || ln.includes('sky_dome') || ln.includes('starfield')) return false;
        p = p.parent;
      }
      return h.distance > 0.5 && h.distance < 1500;
    });
  }

  public inspectAtNormalizedScreenPoint(nx: number, ny: number): DevTargetInfo | null {
    if (!this.devModeActive) return null;
    const hits = this.collectDevRaycastHits(nx, ny);
    if (hits.length === 0) return null;

    // Prefer first non-surface object close to ray hit, otherwise surface itself
    const firstHit = hits[0];
    const firstInfo = buildTargetInfoFromHit(firstHit, this.track, this.camera);
    let chosenHit = firstHit;
    let chosenInfo = firstInfo;

    if (isLowPrioritySurface(firstInfo.category)) {
      for (let i = 1; i < Math.min(hits.length, 6); i++) {
        if (hits[i].distance - firstHit.distance > 8) break;
        const candidate = buildTargetInfoFromHit(hits[i], this.track, this.camera);
        if (!isLowPrioritySurface(candidate.category)) {
          chosenHit = hits[i];
          chosenInfo = candidate;
          break;
        }
      }
    }

    const instId =
      (chosenHit.object as THREE.InstancedMesh).isInstancedMesh &&
      typeof chosenHit.instanceId === 'number'
        ? chosenHit.instanceId
        : null;
    const uid = getObjectUid(chosenHit.object, instId);
    chosenInfo.hiddenPreview = this.devHiddenObjects.has(uid);
    this.devObjectMap.set(uid, { obj: chosenHit.object, instanceId: instId });
    return chosenInfo;
  }

  public inspectInsideNormalizedPolygon(points: DevMarkerPoint[]): DevTargetInfo | null {
    if (!this.devModeActive || points.length === 0) return null;
    let minX = 1;
    let maxX = 0;
    let minY = 1;
    let maxY = 0;
    for (const pt of points) {
      if (pt.x < minX) minX = pt.x;
      if (pt.x > maxX) maxX = pt.x;
      if (pt.y < minY) minY = pt.y;
      if (pt.y > maxY) maxY = pt.y;
    }
    const cx = (minX + maxX) * 0.5;
    const cy = (minY + maxY) * 0.5;

    // Sample center + 3x3 interior grid, score by non-surface priority & frequency
    const sampleCoords: DevMarkerPoint[] = [{ x: cx, y: cy }];
    const dx = (maxX - minX) * 0.25;
    const dy = (maxY - minY) * 0.25;
    if (dx > 0.005 || dy > 0.005) {
      for (const sx of [-1, 0, 1]) {
        for (const sy of [-1, 0, 1]) {
          if (sx === 0 && sy === 0) continue;
          sampleCoords.push({
            x: THREE.MathUtils.clamp(cx + sx * dx, 0.01, 0.99),
            y: THREE.MathUtils.clamp(cy + sy * dy, 0.01, 0.99),
          });
        }
      }
    }

    const candidates = new Map<string, { info: DevTargetInfo; score: number }>();
    sampleCoords.forEach((sc, idx) => {
      const info = this.inspectAtNormalizedScreenPoint(sc.x, sc.y);
      if (!info) return;
      const baseWeight = idx === 0 ? 4 : 2;
      const catBonus = isLowPrioritySurface(info.category) ? 0.5 : 5;
      const prev = candidates.get(info.uid);
      if (prev) {
        prev.score += baseWeight;
      } else {
        candidates.set(info.uid, { info, score: baseWeight + catBonus });
      }
    });

    let best: { info: DevTargetInfo; score: number } | null = null;
    for (const entry of candidates.values()) {
      if (!best || entry.score > best.score) best = entry;
    }
    return best?.info ?? null;
  }

  public highlightDevTarget(target: DevTargetInfo | null, isLocked = false): void {
    const helper = this.ensureDevHighlightBox();
    if (!target) {
      this.setDevHighlightBoxVisible(false);
      return;
    }
    const entry = this.devObjectMap.get(target.uid);
    if (entry && this.devMarkerBox) {
      this.devMarkerBox.copy(computeWorldBoundingBox(entry.obj, entry.instanceId));
    } else if (this.devMarkerBox) {
      this.devMarkerBox.set(
        new THREE.Vector3(target.boxMin.x, target.boxMin.y, target.boxMin.z),
        new THREE.Vector3(target.boxMax.x, target.boxMax.y, target.boxMax.z),
      );
    }
    helper.updateMatrixWorld(true);
    this.setDevHighlightBoxVisible(true, isLocked ? 0xff9d00 : 0x00f0ff);
  }

  public toggleDevObjectHidden(target: DevTargetInfo): boolean {
    const entry = this.devObjectMap.get(target.uid);
    if (!entry) return false;
    if (entry.instanceId !== null) {
      // Instanced meshes share visibility across all instances; skip single-instance hide safely
      return false;
    }
    if (this.devHiddenObjects.has(target.uid)) {
      const saved = this.devHiddenObjects.get(target.uid)!;
      saved.obj.visible = saved.prevVisible;
      this.devHiddenObjects.delete(target.uid);
      return false;
    }
    this.devHiddenObjects.set(target.uid, { obj: entry.obj, prevVisible: entry.obj.visible });
    entry.obj.visible = false;
    return true;
  }

  public restoreAllDevHidden(): void {
    for (const saved of this.devHiddenObjects.values()) {
      saved.obj.visible = saved.prevVisible;
    }
    this.devHiddenObjects.clear();
  }

  public getDevHiddenCount(): number {
    return this.devHiddenObjects.size;
  }

  public ascendDevSelection(target: DevTargetInfo): DevTargetInfo | null {
    const entry = this.devObjectMap.get(target.uid);
    if (!entry || entry.instanceId !== null) return null;
    const parent = entry.obj.parent;
    if (!parent || parent.type === 'Scene' || parent.children.length >= 180) return null;
    const parentUid = getObjectUid(parent, null);
    this.devObjectMap.set(parentUid, { obj: parent, instanceId: null });
    this.devChildHistory.set(parentUid, { obj: entry.obj, instanceId: entry.instanceId });
    return buildTargetInfoFromObject(parent, null, this.track, this.camera, {
      hiddenPreview: this.devHiddenObjects.has(parentUid),
      swapPreviewGlb: this.devSwapPreviews.get(parentUid)?.glbUrl,
      transformDelta: this.devOrigTransforms.get(parentUid)?.delta,
      canDescend: true,
    });
  }

  public descendDevSelection(target: DevTargetInfo): DevTargetInfo | null {
    const child = this.devChildHistory.get(target.uid);
    if (!child) return null;
    const childUid = getObjectUid(child.obj, child.instanceId);
    this.devObjectMap.set(childUid, child);
    return buildTargetInfoFromObject(child.obj, child.instanceId, this.track, this.camera, {
      hiddenPreview: this.devHiddenObjects.has(childUid),
      swapPreviewGlb: this.devSwapPreviews.get(childUid)?.glbUrl,
      transformDelta: this.devOrigTransforms.get(childUid)?.delta,
      canDescend: this.devChildHistory.has(childUid),
    });
  }

  public async previewSwapDevTargetGlb(
    target: DevTargetInfo,
    glbUrl: string,
  ): Promise<DevTargetInfo | null> {
    if (!this.devModeActive || !glbUrl) return null;
    const entry = this.devObjectMap.get(target.uid);
    if (!entry || entry.instanceId !== null) return null;

    // Remove previous preview for this target if switching GLBs
    this.revertDevSwapPreview(target);

    const sourceScene = await loadGlbSceneOnce(glbUrl);
    if (!sourceScene || !this.devModeActive) return null;

    const targetBox = computeWorldBoundingBox(entry.obj, null);
    const targetSize = new THREE.Vector3();
    const targetCenter = new THREE.Vector3();
    targetBox.getSize(targetSize);
    targetBox.getCenter(targetCenter);

    const cloned = sourceScene.clone(true);
    cloned.updateMatrixWorld(true);
    const rawBox = new THREE.Box3().setFromObject(cloned);
    const rawSize = new THREE.Vector3();
    const rawCenter = new THREE.Vector3();
    rawBox.getSize(rawSize);
    rawBox.getCenter(rawCenter);

    const maxTarget = Math.max(targetSize.x, targetSize.y, targetSize.z, 2);
    const maxRaw = Math.max(rawSize.x, rawSize.y, rawSize.z, 0.001);
    const fitScale = maxTarget / maxRaw;

    cloned.scale.setScalar(fitScale);
    cloned.position.set(
      -rawCenter.x * fitScale,
      -rawBox.min.y * fitScale,
      -rawCenter.z * fitScale,
    );

    const previewGroup = new THREE.Group();
    previewGroup.name = `__dev_swap_preview__${target.objectName}`;
    previewGroup.position.set(targetCenter.x, targetBox.min.y, targetCenter.z);
    previewGroup.add(cloned);
    this.scene.add(previewGroup);

    const origVisible = entry.obj.visible;
    entry.obj.visible = false;
    this.devSwapPreviews.set(target.uid, {
      origObj: entry.obj,
      origVisible,
      previewGroup,
      glbUrl,
    });
    this.devOrigTransforms.set(target.uid, {
      targetObj: previewGroup,
      pos: previewGroup.position.clone(),
      rotY: previewGroup.rotation.y,
      scale: previewGroup.scale.clone(),
      delta: { ...ZERO_TRANSFORM_DELTA },
    });

    return {
      ...target,
      swapPreviewGlb: glbUrl,
      hiddenPreview: false,
      transformDelta: { ...ZERO_TRANSFORM_DELTA },
    };
  }

  public revertDevSwapPreview(target: DevTargetInfo): void {
    const prev = this.devSwapPreviews.get(target.uid);
    if (!prev) return;
    this.scene.remove(prev.previewGroup);
    prev.origObj.visible = prev.origVisible;
    this.devSwapPreviews.delete(target.uid);
    const tr = this.devOrigTransforms.get(target.uid);
    if (tr && tr.targetObj === prev.previewGroup) {
      this.devOrigTransforms.delete(target.uid);
    }
  }

  public clearAllDevSwapPreviews(): void {
    for (const prev of this.devSwapPreviews.values()) {
      this.scene.remove(prev.previewGroup);
      prev.origObj.visible = prev.origVisible;
    }
    this.devSwapPreviews.clear();
  }

  public applyDevTransformDelta(target: DevTargetInfo, delta: DevTransformDelta): boolean {
    const swap = this.devSwapPreviews.get(target.uid);
    const entry = this.devObjectMap.get(target.uid);
    const obj = swap ? swap.previewGroup : entry && entry.instanceId === null ? entry.obj : null;
    if (!obj) return false;

    let saved = this.devOrigTransforms.get(target.uid);
    if (!saved || saved.targetObj !== obj) {
      saved = {
        targetObj: obj,
        pos: obj.position.clone(),
        rotY: obj.rotation.y,
        scale: obj.scale.clone(),
        delta: { ...ZERO_TRANSFORM_DELTA },
      };
      this.devOrigTransforms.set(target.uid, saved);
    }
    saved.delta = { ...delta };
    obj.position.set(
      saved.pos.x + delta.offsetX,
      saved.pos.y + delta.offsetY,
      saved.pos.z + delta.offsetZ,
    );
    obj.rotation.y = saved.rotY + THREE.MathUtils.degToRad(delta.rotYDeg);
    obj.scale.set(
      saved.scale.x * delta.scaleMult,
      saved.scale.y * delta.scaleMult,
      saved.scale.z * delta.scaleMult,
    );
    obj.updateMatrixWorld(true);
    this.highlightDevTarget(target, true);
    return true;
  }

  public resetDevTransformDelta(target: DevTargetInfo): void {
    const saved = this.devOrigTransforms.get(target.uid);
    if (!saved) return;
    saved.targetObj.position.copy(saved.pos);
    saved.targetObj.rotation.y = saved.rotY;
    saved.targetObj.scale.copy(saved.scale);
    saved.delta = { ...ZERO_TRANSFORM_DELTA };
    saved.targetObj.updateMatrixWorld(true);
    this.highlightDevTarget(target, true);
  }

  private resetAllDevTransforms(): void {
    for (const saved of this.devOrigTransforms.values()) {
      saved.targetObj.position.copy(saved.pos);
      saved.targetObj.rotation.y = saved.rotY;
      saved.targetObj.scale.copy(saved.scale);
    }
    this.devOrigTransforms.clear();
  }

  public getDevSwapPreviewCount(): number {
    return this.devSwapPreviews.size;
  }

  public captureDevScreenshotPng(
    strokePointsNorm?: DevMarkerPoint[],
    label?: string,
    strokeColor = '#ff9d00',
  ): string | null {
    if (!this.devModeActive) return null;
    return renderMarkedScreenshot(
      this.renderer,
      this.scene,
      this.camera,
      strokePointsNorm,
      label,
      strokeColor,
      () => {
        if (this.titleShowcaseRenderPass) this.titleShowcaseRenderPass.enabled = false;
        const gradingOn = isColorGradingEnabled();
        syncColorGradingPass(
          this.colorGradingPass,
          gradingOn,
          performance.now() * 0.001,
          this.renderViewportW,
          this.renderViewportH,
        );
        if (gradingOn && !this.isSoftwareGl && this.speedBlurComposer) {
          this.speedBlurComposer.render();
        } else {
          this.renderer.render(this.scene, this.camera);
        }
      },
    );
  }

  public dispose(): void {
    this.disposed = true;
    this.cinematic?.cancel();
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);

    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('blur', this.handleBlur);
    this.renderer.domElement.removeEventListener('webglcontextlost', this.handleWebGlContextLost);
    this.renderer.domElement.removeEventListener('webglcontextrestored', this.handleWebGlContextRestored);

    soundEngine.stopMusic();
    soundEngine.setNatureAmbienceActive(false);
    soundEngine.setIndustrialAmbienceActive(false);
    soundEngine.updateOverheadShipAudio(0, 0, false);
    this.customOverheadFlyover = null;
    soundEngine.updateEngine(false, 0, false, false);
    this.clearTrackEntities();
    this.titleShowcase?.dispose();
    this.titleShowcase = null;
    this.disposeTitleIntro();
    if (this.devHighlightBox) {
      this.scene.remove(this.devHighlightBox);
      this.devHighlightBox.dispose();
      this.devHighlightBox = null;
    }
    this.clusterBombs?.dispose();
    this.explosionVfx?.dispose();
    this.textures.dispose();
    this.particleGeo.dispose();
    this.sparkGeo.dispose();
    this.sparkMat.dispose();
    this.targetingLasers?.dispose();

    disposeSceneResources(this.scene, { clearChildren: true });

    for (const entry of this.hdrCache.values()) {
      entry.bgTex.dispose();
      entry.envRT.dispose();
    }
    this.hdrCache.clear();
    this.hdrLoading.clear();
    this.hdrPromises.clear();
    this.rearRT?.dispose();
    this.rearRT = null;
    this.rearPixelBuf = null;
    this.rearImageData = null;
    this.rearMirrorCanvas = null;
    this.rearMirrorCtx = null;
    this.windStreakGeo?.dispose();
    this.windStreakMat?.dispose();
    this.windStreakTex?.dispose();
    if (this.hpOverlayEl && this.hpOverlayEl.parentNode === this.container) {
      this.container.removeChild(this.hpOverlayEl);
    }
    this.hpOverlayEl = null;
    this.hpSlotPool = [];
    this.hpBarStates.clear();
    if (this.policeEdgeEl && this.policeEdgeEl.parentNode === this.container) {
      this.container.removeChild(this.policeEdgeEl);
    }
    this.policeEdgeEl = null;
    this.policeEdgeLeftEl = null;
    this.policeEdgeRightEl = null;
    this.policeEdgeBottomEl = null;
    this.unsubscribeColorGrading?.();
    this.unsubscribeColorGrading = null;
    this.titleShowcaseRenderPass?.dispose();
    this.titleShowcaseRenderPass = null;
    this.mainRenderPass?.dispose();
    this.mainRenderPass = null;
    this.bloomPass?.dispose();
    this.bloomPass = null;
    this.radialBlurPass?.dispose();
    this.radialBlurPass = null;
    this.outputPass?.dispose();
    this.outputPass = null;
    this.colorGradingPass?.dispose();
    this.colorGradingPass = null;
    this.speedBlurComposer?.dispose();
    this.speedBlurComposer = null;
    disposeLensDirtTextures();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
