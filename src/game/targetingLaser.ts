import * as THREE from 'three';
import type { HullFinish, PlanetConfig } from './types';
import type { RaceTrack } from './track';

export type LaserChannelId = 'chopper' | 'drone';
export type LaserSurfaceFinish = 'matte' | 'standard' | 'glossy';

export interface LaserAtmosphereProfile {
  /** 0.14 (vacuum/Luna) .. 1.25 (dust storm/Mars/dense haze) */
  scatter: number;
  /** Beam axis core sharpness exponent (higher on vacuum worlds) */
  coreSharpness: number;
  /** Beam radius multiplier */
  beamWidth: number;
  /** Secondary reflection energy multiplier */
  reflectionGain: number;
  /** Dust burst amount on surface hit */
  dustGain: number;
}

export interface LaserRacerTarget {
  id: string;
  x: number;
  y: number;
  z: number;
  respawnTimer: number;
  finish: HullFinish;
  bodyGroup: THREE.Object3D;
  excludeObjects: THREE.Object3D[];
}

export interface TargetingLaserUpdateParams {
  channelId: LaserChannelId;
  active: boolean;
  emitter: THREE.Object3D;
  aimX: number;
  aimY: number;
  aimZ: number;
  /** 0 = searching/unlocked (stronger gyro drift), 1 = tight lock */
  lockFactor: number;
  colorHex: number;
  /** Base near/far beam radii in world meters */
  nearRadius: number;
  farRadius: number;
  /** Maximum cast distance beyond aim point */
  maxRange?: number;
  /** Primary target racer id (optional, used as fallback finish hint if mesh lacks tags) */
  targetRacerId?: string | null;
  racers: readonly LaserRacerTarget[];
  track: RaceTrack | null;
  planet: PlanetConfig;
  elapsed: number;
  dt: number;
  /** Suppress flares slightly during intense cutscenes if needed */
  intensityScale?: number;
}

const MAX_DUST_PARTICLES = 128;
const GLASS_NAME_RE = /glass|window|canopy|visor|windshield|cockpit_glass/i;

function createFlareCoreTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const cx = size * 0.5;
    const grad = ctx.createRadialGradient(cx, cx, 0, cx, cx, cx);
    grad.addColorStop(0.0, 'rgba(255,255,255,1.0)');
    grad.addColorStop(0.14, 'rgba(255,244,240,0.92)');
    grad.addColorStop(0.36, 'rgba(255,150,145,0.42)');
    grad.addColorStop(0.68, 'rgba(255,60,65,0.12)');
    grad.addColorStop(1.0, 'rgba(0,0,0,0.0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createBeamGeometry(): THREE.BufferGeometry {
  // Local +Z runs from 0.0 (emitter) -> 1.0 (exact hit point)
  const geo = new THREE.CylinderGeometry(1, 1, 1, 16, 1, true);
  geo.rotateX(-Math.PI / 2);
  geo.translate(0, 0, 0.5);
  return geo;
}

function createVolumetricBeamMaterial(isReflection: boolean): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color(0xff1e3a) },
      uTime: { value: 0 },
      uScatter: { value: 0.48 },
      uCoreSharpness: { value: 11.5 },
      uLength: { value: 12.0 },
      uNearR: { value: 0.08 },
      uFarR: { value: 0.14 },
      uOpacity: { value: isReflection ? 0.55 : 1.0 },
      uIsReflection: { value: isReflection ? 1.0 : 0.0 },
    },
    vertexShader: /* glsl */ `
      uniform float uNearR;
      uniform float uFarR;
      varying float vAlong;
      varying vec3 vNormalV;
      varying vec3 vViewDir;
      varying float vAngle;
      void main() {
        float t = clamp(position.z, 0.0, 1.0);
        float r = mix(uNearR, uFarR, t);
        vec3 scaled = vec3(position.x * r, position.y * r, position.z);
        vAlong = t;
        vAngle = atan(position.y, position.x);
        vec3 adjNormal = normalize(vec3(normal.x / max(0.001, r), normal.y / max(0.001, r), normal.z));
        vNormalV = normalize(normalMatrix * adjNormal);
        vec4 mvPos = modelViewMatrix * vec4(scaled, 1.0);
        vViewDir = normalize(-mvPos.xyz);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      uniform float uTime;
      uniform float uScatter;
      uniform float uCoreSharpness;
      uniform float uLength;
      uniform float uOpacity;
      uniform float uIsReflection;
      varying float vAlong;
      varying vec3 vNormalV;
      varying vec3 vViewDir;
      varying float vAngle;

      float hash11(float p) {
        p = fract(p * 0.1031);
        p *= p + 33.33;
        p *= p + p;
        return fract(p);
      }

      void main() {
        float ndv = abs(dot(normalize(vNormalV), normalize(vViewDir)));

        // High-frequency longitudinal ionization & airborne dust dispersion
        float distCoord = vAlong * uLength;
        float waveA = sin(distCoord * 2.1 - uTime * 26.0 + vAngle * 2.0);
        float waveB = sin(distCoord * 5.7 + uTime * 19.0 - vAngle * 3.0);
        float waveC = cos(distCoord * 11.3 - uTime * 37.0);
        float dustNoise = 0.72 + 0.28 * (waveA * 0.45 + waveB * 0.35 + waveC * 0.2);

        // Coherent hot core on axis, softer Fresnel dust halo around sheath
        float coreExp = mix(uCoreSharpness, uCoreSharpness * 0.65, uIsReflection);
        float core = pow(ndv, coreExp);
        float innerGlow = pow(ndv, mix(4.2, 2.9, clamp(uScatter * 0.65, 0.0, 1.0)));
        float outerHalo = pow(ndv, 1.45) * (0.045 + uScatter * 0.13) * dustNoise;

        // Subtle high-frequency coherence shimmer
        float flicker = 0.94 + 0.06 * sin(uTime * 54.0 + hash11(floor(uTime * 24.0)) * 6.2831);

        // Smooth emitter start & exact termination envelope
        float startFade = smoothstep(0.0, uIsReflection > 0.5 ? 0.03 : 0.02, vAlong);
        float endFade = uIsReflection > 0.5
          ? pow(clamp(1.0 - vAlong, 0.0, 1.0), 1.75) * smoothstep(1.0, 0.35, vAlong)
          : mix(1.0, 0.86, pow(vAlong, 1.1)) * smoothstep(1.0, 0.972, vAlong);

        float scatterBoost = mix(0.88, 1.24, clamp(uScatter * 0.7, 0.0, 1.0));
        vec3 hotCoreColor = mix(uColor, vec3(1.0, 0.97, 0.95), core * 0.84);
        vec3 col = hotCoreColor * (1.28 + core * 0.75 * (1.0 - uIsReflection * 0.45));

        float energy = (core * 0.82 + innerGlow * 0.28 * scatterBoost + outerHalo) * flicker * startFade * endFade * uOpacity;
        if (energy < 0.004) discard;
        gl_FragColor = vec4(col, clamp(energy, 0.0, 1.0));
      }
    `,
    transparent: true,
    depthWrite: false,
    depthTest: true,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    toneMapped: false,
  });
}

function createContactSpotMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color(0xff1e3a) },
      uTime: { value: 0 },
      /** 0.0 = matte, 1.0 = standard, 2.0 = glossy */
      uFinishMode: { value: 1.0 },
      uIncidenceCos: { value: 0.7 },
      uStrength: { value: 1.0 },
      uScatter: { value: 0.48 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      uniform float uTime;
      uniform float uFinishMode;
      uniform float uIncidenceCos;
      uniform float uStrength;
      uniform float uScatter;
      varying vec2 vUv;

      void main() {
        vec2 p = (vUv - 0.5) * 2.0;
        float r = length(p);
        if (r >= 1.0) discard;

        // Soft circular windowing to prevent quad edges
        float edgeMask = smoothstep(1.0, 0.62, r);
        float isMatte = 1.0 - smoothstep(0.0, 0.5, uFinishMode);
        float isGlossy = smoothstep(1.5, 2.0, uFinishMode);
        float isStandard = clamp(1.0 - isMatte - isGlossy, 0.0, 1.0);

        // Matte: wide diffuse absorption glow without sharp specular glare
        float matteGlow = exp(-r * r * 3.1) * 0.52 + exp(-r * r * 14.0) * 0.45;

        // Standard: tight focused laser dot + balanced scatter + micro thermal flicker
        float flicker = 0.88 + 0.12 * sin(uTime * 52.0 + sin(uTime * 19.0) * 3.0);
        float stdDot = exp(-r * r * 32.0) * 1.15 * flicker + exp(-r * r * 6.5) * 0.36;

        // Glossy: intense Fresnel hotspot + anisotropic tangent-stretched specular glint
        float fresnel = 1.0 + (1.0 - clamp(uIncidenceCos, 0.05, 1.0)) * 0.95;
        vec2 anisoP = vec2(p.x * 2.65, p.y * 0.72);
        float anisoStreak = exp(-dot(anisoP, anisoP) * 9.5) * 0.88 * fresnel;
        float glossyHot = exp(-r * r * 48.0) * 1.48 * fresnel + anisoStreak;

        float spot = matteGlow * isMatte + stdDot * isStandard + glossyHot * isGlossy;
        float dustHalo = exp(-r * r * 2.8) * (0.1 + uScatter * 0.2);

        float whiteCore = exp(-r * r * mix(22.0, 62.0, isGlossy)) * mix(0.35, 0.95, isGlossy + isStandard * 0.65);
        vec3 col = mix(uColor, vec3(1.0, 0.97, 0.95), clamp(whiteCore, 0.0, 1.0));
        col *= mix(1.05, 1.95, isGlossy + isStandard * 0.45);

        float alpha = (spot + dustHalo) * edgeMask * uStrength;
        if (alpha < 0.005) discard;
        gl_FragColor = vec4(col, clamp(alpha, 0.0, 1.0));
      }
    `,
    transparent: true,
    depthWrite: false,
    depthTest: true,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
    toneMapped: false,
  });
}

function createDustParticleMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {},
    vertexShader: /* glsl */ `
      attribute vec3 aColor;
      attribute float aAlpha;
      attribute float aSize;
      varying vec3 vColor;
      varying float vAlpha;
      void main() {
        vColor = aColor;
        vAlpha = aAlpha;
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = clamp(aSize * (165.0 / max(1.0, -mvPos.z)), 1.5, 18.0);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec3 vColor;
      varying float vAlpha;
      void main() {
        vec2 p = (gl_PointCoord - 0.5) * 2.0;
        float r2 = dot(p, p);
        if (r2 >= 1.0) discard;
        float glow = exp(-r2 * 4.2);
        gl_FragColor = vec4(vColor, glow * vAlpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    depthTest: true,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
  });
}

export function getLaserAtmosphereProfile(planet: PlanetConfig): LaserAtmosphereProfile {
  const weather = planet.weather ?? 'clear';
  const tod = planet.timeOfDay ?? 'day';
  const isDustyWeather = weather === 'sandstorm' || weather === 'fog';
  const isStorm = weather === 'blizzard';

  if (planet.biomeTheme === 'luna') {
    return {
      scatter: 0.14,
      coreSharpness: 16.5,
      beamWidth: 0.84,
      reflectionGain: 1.25,
      dustGain: 0.45,
    };
  }
  if (planet.biomeTheme === 'mars') {
    const storm = weather === 'sandstorm';
    return {
      scatter: storm ? 1.18 : 0.86,
      coreSharpness: storm ? 8.6 : 9.8,
      beamWidth: storm ? 1.24 : 1.14,
      reflectionGain: storm ? 0.78 : 0.9,
      dustGain: storm ? 1.45 : 1.15,
    };
  }
  if (planet.biomeTheme === 'kronos') {
    return {
      scatter: isDustyWeather ? 1.12 : 0.88,
      coreSharpness: 9.0,
      beamWidth: 1.2,
      reflectionGain: 0.86,
      dustGain: 1.0,
    };
  }
  // Terra / Earth biomes
  let scatter = 0.46;
  if (isDustyWeather) scatter = 0.88;
  else if (isStorm) scatter = 0.72;
  else if (tod === 'night') scatter = 0.62;
  else if (tod === 'dusk') scatter = 0.56;

  return {
    scatter,
    coreSharpness: isDustyWeather ? 9.6 : 12.0,
    beamWidth: isDustyWeather ? 1.15 : 1.0,
    reflectionGain: isDustyWeather ? 0.84 : 1.04,
    dustGain: isDustyWeather ? 1.1 : 0.85,
  };
}

export interface LaserLightRequest {
  active: boolean;
  x: number;
  y: number;
  z: number;
  colorHex: number;
  intensity: number;
  distance: number;
}

interface LaserChannel {
  primaryBeam: THREE.Mesh;
  primaryMat: THREE.ShaderMaterial;
  reflectBeam: THREE.Mesh;
  reflectMat: THREE.ShaderMaterial;
  contactSpot: THREE.Mesh;
  contactSpotMat: THREE.ShaderMaterial;
  contactFlare: THREE.Sprite;
  contactFlareMat: THREE.SpriteMaterial;
  lightReq: LaserLightRequest;
  spawnAccum: number;
  visible: boolean;
}

export class TargetingLaserSystem {
  public readonly group = new THREE.Group();
  private readonly beamGeo: THREE.BufferGeometry;
  private readonly spotGeo: THREE.PlaneGeometry;
  private readonly flareTex: THREE.CanvasTexture;
  private readonly channels: Record<LaserChannelId, LaserChannel>;

  // Shared pooled incandescent dust / micro-spark particles (1 draw call total, zero GC)
  private readonly dustGeo: THREE.BufferGeometry;
  private readonly dustMat: THREE.ShaderMaterial;
  private readonly dustPoints: THREE.Points;
  private readonly pPos = new Float32Array(MAX_DUST_PARTICLES * 3);
  private readonly pVel = new Float32Array(MAX_DUST_PARTICLES * 3);
  private readonly pColor = new Float32Array(MAX_DUST_PARTICLES * 3);
  private readonly pAlpha = new Float32Array(MAX_DUST_PARTICLES);
  private readonly pSize = new Float32Array(MAX_DUST_PARTICLES);
  private readonly pLife = new Float32Array(MAX_DUST_PARTICLES);
  private readonly pMaxLife = new Float32Array(MAX_DUST_PARTICLES);
  private pCursor = 0;
  private pActiveCount = 0;
  private readonly pPosAttr: THREE.BufferAttribute;
  private readonly pColorAttr: THREE.BufferAttribute;
  private readonly pAlphaAttr: THREE.BufferAttribute;
  private readonly pSizeAttr: THREE.BufferAttribute;

  // Pre-allocated zero-GC math & raycasting scratch buffers
  private readonly _raycaster = new THREE.Raycaster();
  private readonly _hits: THREE.Intersection[] = [];
  private readonly _candidateMeshes: THREE.Object3D[] = [];
  private readonly _traverseStack: THREE.Object3D[] = [];
  private readonly _excludeSet = new Set<THREE.Object3D>();
  private readonly _racerFinishMap = new Map<THREE.Object3D, HullFinish>();
  private readonly _origin = new THREE.Vector3();
  private readonly _aimPos = new THREE.Vector3();
  private readonly _dir = new THREE.Vector3();
  private readonly _hitPoint = new THREE.Vector3();
  private readonly _hitNormal = new THREE.Vector3();
  private readonly _reflectDir = new THREE.Vector3();
  private readonly _reflectTarget = new THREE.Vector3();
  private readonly _tangentX = new THREE.Vector3();
  private readonly _tangentY = new THREE.Vector3();
  private readonly _upRef = new THREE.Vector3();
  private readonly _tmpVec = new THREE.Vector3();
  private readonly _tmpVec2 = new THREE.Vector3();
  private readonly _tmpColor = new THREE.Color();
  private readonly _normalMat = new THREE.Matrix3();
  private readonly _basisMat = new THREE.Matrix4();
  private readonly _roadNormalCache = new THREE.Vector3();

  constructor() {
    this.group.name = 'targeting_laser_system';
    this.group.userData.excludeFromBounds = true;

    this.beamGeo = createBeamGeometry();
    this.spotGeo = new THREE.PlaneGeometry(1, 1);
    this.flareTex = createFlareCoreTexture();

    this.channels = {
      chopper: this.createChannel('chopper'),
      drone: this.createChannel('drone'),
    };

    // Pooled dust / spark micro-particles
    this.dustGeo = new THREE.BufferGeometry();
    this.pPosAttr = new THREE.BufferAttribute(this.pPos, 3);
    this.pPosAttr.setUsage(THREE.DynamicDrawUsage);
    this.pColorAttr = new THREE.BufferAttribute(this.pColor, 3);
    this.pColorAttr.setUsage(THREE.DynamicDrawUsage);
    this.pAlphaAttr = new THREE.BufferAttribute(this.pAlpha, 1);
    this.pAlphaAttr.setUsage(THREE.DynamicDrawUsage);
    this.pSizeAttr = new THREE.BufferAttribute(this.pSize, 1);
    this.pSizeAttr.setUsage(THREE.DynamicDrawUsage);

    this.dustGeo.setAttribute('position', this.pPosAttr);
    this.dustGeo.setAttribute('aColor', this.pColorAttr);
    this.dustGeo.setAttribute('aAlpha', this.pAlphaAttr);
    this.dustGeo.setAttribute('aSize', this.pSizeAttr);

    this.dustMat = createDustParticleMaterial();
    this.dustPoints = new THREE.Points(this.dustGeo, this.dustMat);
    this.dustPoints.frustumCulled = false;
    this.dustPoints.renderOrder = 16;
    this.dustPoints.userData.excludeFromBounds = true;
    this.group.add(this.dustPoints);
  }

  private createChannel(id: LaserChannelId): LaserChannel {
    const primaryMat = createVolumetricBeamMaterial(false);
    const primaryBeam = new THREE.Mesh(this.beamGeo, primaryMat);
    primaryBeam.name = `laser_primary_${id}`;
    primaryBeam.frustumCulled = false;
    primaryBeam.renderOrder = 13;
    primaryBeam.visible = false;

    const reflectMat = createVolumetricBeamMaterial(true);
    const reflectBeam = new THREE.Mesh(this.beamGeo, reflectMat);
    reflectBeam.name = `laser_reflect_${id}`;
    reflectBeam.frustumCulled = false;
    reflectBeam.renderOrder = 13;
    reflectBeam.visible = false;

    const contactSpotMat = createContactSpotMaterial();
    const contactSpot = new THREE.Mesh(this.spotGeo, contactSpotMat);
    contactSpot.name = `laser_spot_${id}`;
    contactSpot.frustumCulled = false;
    contactSpot.renderOrder = 14;
    contactSpot.visible = false;

    const contactFlareMat = new THREE.SpriteMaterial({
      color: 0xff2b45,
      map: this.flareTex,
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      depthTest: true,
      toneMapped: false,
    });
    const contactFlare = new THREE.Sprite(contactFlareMat);
    contactFlare.name = `laser_flare_${id}`;
    contactFlare.renderOrder = 15;
    contactFlare.visible = false;

    this.group.add(primaryBeam, reflectBeam, contactSpot, contactFlare);

    return {
      primaryBeam,
      primaryMat,
      reflectBeam,
      reflectMat,
      contactSpot,
      contactSpotMat,
      contactFlare,
      contactFlareMat,
      lightReq: {
        active: false,
        x: 0,
        y: -500,
        z: 0,
        colorHex: 0xff2b45,
        intensity: 0,
        distance: 8.0,
      },
      spawnAccum: 0,
      visible: false,
    };
  }

  public hide(channelId: LaserChannelId): void {
    const ch = this.channels[channelId];
    if (!ch.visible) return;
    ch.visible = false;
    ch.primaryBeam.visible = false;
    ch.reflectBeam.visible = false;
    ch.contactSpot.visible = false;
    ch.contactFlare.visible = false;
    ch.lightReq.active = false;
    ch.lightReq.intensity = 0;
  }

  /**
   * Returns the strongest active laser contact illumination request so the engine
   * can reuse an existing pooled PointLight (ZERO extra lights in the scene graph!).
   */
  public getDominantLightRequest(): LaserLightRequest | null {
    const c = this.channels.chopper.lightReq;
    const d = this.channels.drone.lightReq;
    if (c.active && d.active) return c.intensity >= d.intensity ? c : d;
    if (c.active) return c;
    if (d.active) return d;
    return null;
  }

  public hideAll(): void {
    this.hide('chopper');
    this.hide('drone');
  }

  private collectBodyMeshes(
    root: THREE.Object3D,
    finish: HullFinish,
  ): void {
    const stack = this._traverseStack;
    stack.length = 0;
    stack.push(root);
    while (stack.length > 0) {
      const node = stack.pop()!;
      if (!node.visible || this._excludeSet.has(node) || node.userData.excludeFromBounds) {
        continue;
      }
      const asMesh = node as THREE.Mesh;
      if (asMesh.isMesh && asMesh.geometry) {
        // Skip transparent glow/flame/shield overlays while keeping glass/windshields
        const mat = Array.isArray(asMesh.material) ? asMesh.material[0] : asMesh.material;
        const matName = mat && 'name' in mat ? String(mat.name) : '';
        const isGlass = GLASS_NAME_RE.test(asMesh.name) || GLASS_NAME_RE.test(matName);
        if (!mat || isGlass || !mat.transparent || mat.opacity >= 0.48) {
          this._candidateMeshes.push(asMesh);
          this._racerFinishMap.set(asMesh, finish);
        }
      }
      const children = node.children;
      for (let i = 0; i < children.length; i++) {
        stack.push(children[i]);
      }
    }
  }

  private distSqPointToSegment(
    px: number,
    py: number,
    pz: number,
    ax: number,
    ay: number,
    az: number,
    bx: number,
    by: number,
    bz: number,
  ): number {
    const abx = bx - ax;
    const aby = by - ay;
    const abz = bz - az;
    const abLenSq = abx * abx + aby * aby + abz * abz;
    let t = 0;
    if (abLenSq > 1e-6) {
      t = ((px - ax) * abx + (py - ay) * aby + (pz - az) * abz) / abLenSq;
      if (t < 0) t = 0;
      else if (t > 1) t = 1;
    }
    const cx = ax + abx * t - px;
    const cy = ay + aby * t - py;
    const cz = az + abz * t - pz;
    return cx * cx + cy * cy + cz * cz;
  }

  private classifyHitSurface(
    hitObj: THREE.Object3D,
    isRoadOrTerrain: boolean,
  ): LaserSurfaceFinish {
    if (isRoadOrTerrain) {
      const m = hitObj as THREE.Mesh;
      const mat = Array.isArray(m.material) ? m.material[0] : m.material;
      if (mat && mat instanceof THREE.MeshPhysicalMaterial && mat.clearcoat > 0.28) {
        // Wet night asphalt gives a crisp wet sheen response
        return 'standard';
      }
      return 'matte';
    }

    const asMesh = hitObj as THREE.Mesh;
    const mat = Array.isArray(asMesh.material) ? asMesh.material[0] : asMesh.material;
    const matName = mat && 'name' in mat ? String(mat.name) : '';
    if (GLASS_NAME_RE.test(asMesh.name) || GLASS_NAME_RE.test(matName)) {
      return 'glossy';
    }

    const finishTag = this._racerFinishMap.get(hitObj) ?? (hitObj.userData.hullFinish as HullFinish | undefined);
    if (finishTag === 'gloss') return 'glossy';
    if (finishTag === 'matte') return 'matte';
    if (finishTag === 'metallic') return 'standard';

    if (mat && (mat instanceof THREE.MeshPhysicalMaterial || mat instanceof THREE.MeshStandardMaterial)) {
      if (mat instanceof THREE.MeshPhysicalMaterial && mat.clearcoat >= 0.42 && mat.clearcoatRoughness <= 0.45) {
        return 'glossy';
      }
      if (mat.roughness >= 0.72) return 'matte';
      if (mat.roughness <= 0.32 && (!mat.roughnessMap || mat.metalness >= 0.35)) return 'glossy';
      return 'standard';
    }
    return 'standard';
  }

  private sampleFloorY(track: RaceTrack, x: number, z: number): number {
    const proj = track.projectDrivingSurface(x, z);
    const roadHalfW = proj.sample.halfWidth + 1.2;
    const onRoad = proj.distSq <= roadHalfW * roadHalfW;
    if (onRoad) {
      const bank = Math.sin(proj.sample.bankAngle) * Math.max(-roadHalfW, Math.min(roadHalfW, proj.lateral));
      return proj.sample.y + bank;
    }
    return track.getTerrainHeightAt(x, z);
  }

  private spawnDustParticle(
    px: number,
    py: number,
    pz: number,
    nx: number,
    ny: number,
    nz: number,
    color: THREE.Color,
    speed: number,
    size: number,
    life: number,
  ): void {
    const idx = this.pCursor;
    this.pCursor = (this.pCursor + 1) % MAX_DUST_PARTICLES;

    // Scatter inside tangent hemisphere aligned with hit normal
    const jx = (Math.random() - 0.5) * 1.45;
    const jy = (Math.random() - 0.5) * 1.45;
    const jz = (Math.random() - 0.5) * 1.45;
    let vx = nx * (0.65 + Math.random() * 0.85) + jx;
    let vy = ny * (0.65 + Math.random() * 0.85) + jy;
    let vz = nz * (0.65 + Math.random() * 0.85) + jz;
    const inv = 1 / Math.max(0.001, Math.hypot(vx, vy, vz));
    vx *= inv * speed;
    vy *= inv * speed;
    vz *= inv * speed;

    const i3 = idx * 3;
    this.pPos[i3] = px + nx * 0.04;
    this.pPos[i3 + 1] = py + ny * 0.04;
    this.pPos[i3 + 2] = pz + nz * 0.04;
    this.pVel[i3] = vx;
    this.pVel[i3 + 1] = vy;
    this.pVel[i3 + 2] = vz;

    // Blend laser hue toward incandescent white core
    const hot = 0.35 + Math.random() * 0.45;
    this.pColor[i3] = (color.r * (1 - hot) + hot) * 1.55;
    this.pColor[i3 + 1] = (color.g * (1 - hot) + hot) * 1.55;
    this.pColor[i3 + 2] = (color.b * (1 - hot) + hot) * 1.55;

    this.pAlpha[idx] = 0.95;
    this.pSize[idx] = size;
    this.pLife[idx] = life;
    this.pMaxLife[idx] = life;
    if (this.pActiveCount < MAX_DUST_PARTICLES) this.pActiveCount++;
  }

  public updateChannel(params: TargetingLaserUpdateParams): void {
    const ch = this.channels[params.channelId];
    if (!params.active) {
      this.hide(params.channelId);
      return;
    }

    const atmo = getLaserAtmosphereProfile(params.planet);
    const intensityScale = params.intensityScale ?? 1.0;

    // 1. True world-space emitter origin (immune to parent root scale 1.48x–1.95x!)
    params.emitter.getWorldPosition(this._origin);

    // 2. Aim direction with subtle turret gyro-stabilization micro-drift before lock
    const lock = Math.max(0, Math.min(1, params.lockFactor));
    const driftAmp = (1 - lock) * 0.016 + 0.0022;
    const t = params.elapsed;
    const phaseOff = params.channelId === 'drone' ? 2.13 : 0.0;

    this._aimPos.set(params.aimX, params.aimY, params.aimZ);
    this._dir.subVectors(this._aimPos, this._origin);
    const aimDist = this._dir.length();
    if (aimDist < 0.25) {
      this.hide(params.channelId);
      return;
    }
    this._dir.multiplyScalar(1 / aimDist);

    // Apply subtle gyro jitter perpendicular to ray before full lock
    if (driftAmp > 0.0005) {
      const rx = Math.sin(t * 2.9 + phaseOff) * 0.65 + Math.cos(t * 7.3 + phaseOff) * 0.35;
      const ry = Math.cos(t * 3.4 + phaseOff) * 0.65 + Math.sin(t * 8.1 + phaseOff) * 0.35;
      if (Math.abs(this._dir.y) < 0.92) this._upRef.set(0, 1, 0);
      else this._upRef.set(1, 0, 0);
      this._tangentX.crossVectors(this._upRef, this._dir).normalize();
      this._tangentY.crossVectors(this._dir, this._tangentX).normalize();
      this._dir.addScaledVector(this._tangentX, rx * driftAmp);
      this._dir.addScaledVector(this._tangentY, ry * driftAmp);
      this._dir.normalize();
    }

    const maxRange = params.maxRange ?? Math.min(180, aimDist + 26);
    this._tmpVec2.copy(this._origin).addScaledVector(this._dir, maxRange);

    // 3. Collect broadphase-filtered solid raycast candidates (zero allocations!)
    this._candidateMeshes.length = 0;
    this._excludeSet.clear();
    this._racerFinishMap.clear();

    const racers = params.racers;
    for (let i = 0; i < racers.length; i++) {
      const r = racers[i];
      if (r.respawnTimer > 0) continue;
      const dSq = this.distSqPointToSegment(
        r.x,
        r.y + 0.9,
        r.z,
        this._origin.x,
        this._origin.y,
        this._origin.z,
        this._tmpVec2.x,
        this._tmpVec2.y,
        this._tmpVec2.z,
      );
      if (dSq > 36) continue; // > 6m from ray line
      r.bodyGroup.parent?.updateMatrixWorld(true);
      for (let e = 0; e < r.excludeObjects.length; e++) {
        this._excludeSet.add(r.excludeObjects[e]);
      }
      this.collectBodyMeshes(r.bodyGroup, r.finish);
    }

    const track = params.track;
    let roadRef: THREE.Object3D | null = null;
    let curbRef: THREE.Object3D | null = null;
    let terrainRef: THREE.Object3D | null = null;
    if (track) {
      if (track.roadMesh) {
        roadRef = track.roadMesh;
        this._candidateMeshes.push(track.roadMesh);
      }
      if (track.curbMesh) {
        curbRef = track.curbMesh;
        this._candidateMeshes.push(track.curbMesh);
      }
      if (track.terrainMesh && this._dir.y < 0.08) {
        terrainRef = track.terrainMesh;
        this._candidateMeshes.push(track.terrainMesh);
      }
      // Broadphase-filtered track occluders (bridges, gantries, pillars, arches)
      const occluders = track.occluders;
      for (let i = 0; i < occluders.length; i++) {
        const occ = occluders[i];
        const midY = (occ.baseY + occ.topY) * 0.5;
        const maxR = occ.radius + (occ.topY - occ.baseY) * 0.5 + 3.0;
        const dSq = this.distSqPointToSegment(
          occ.x,
          midY,
          occ.z,
          this._origin.x,
          this._origin.y,
          this._origin.z,
          this._tmpVec2.x,
          this._tmpVec2.y,
          this._tmpVec2.z,
        );
        if (dSq <= maxR * maxR) {
          for (let m = 0; m < occ.entries.length; m++) {
            const om = occ.entries[m].mesh;
            if (om.visible && !om.userData.excludeFromBounds) {
              this._candidateMeshes.push(om);
            }
          }
        }
      }
    }

    // 4. Exact physical Raycast (strictly clip beam at FIRST hit point!)
    this._raycaster.set(this._origin, this._dir);
    this._raycaster.near = 0.25;
    this._raycaster.far = maxRange;
    this._hits.length = 0;
    if (this._candidateMeshes.length > 0) {
      this._raycaster.intersectObjects(this._candidateMeshes, false, this._hits);
    }

    let hasHit = false;
    let beamLen = Math.min(maxRange, aimDist);
    let surfaceFinish: LaserSurfaceFinish = 'standard';

    if (this._hits.length > 0) {
      const hit = this._hits[0];
      hasHit = true;
      beamLen = Math.max(0.25, hit.distance);
      this._hitPoint.copy(hit.point);

      if (hit.face) {
        this._normalMat.getNormalMatrix(hit.object.matrixWorld);
        this._hitNormal.copy(hit.face.normal).applyMatrix3(this._normalMat).normalize();
      } else {
        this._hitNormal.copy(this._dir).negate();
      }
      // Guarantee outward normal facing back toward emitter (handles thin single-sided GLB doors)
      if (this._hitNormal.dot(this._dir) > 0) {
        this._hitNormal.negate();
      }

      const isRoadOrTerrain =
        hit.object === roadRef || hit.object === curbRef || hit.object === terrainRef;
      surfaceFinish = this.classifyHitSurface(hit.object, isRoadOrTerrain);
    } else {
      // No mesh hit: extend up to aim point (or maxRange if aiming into open sky)
      beamLen = aimDist;
      this._hitPoint.copy(this._origin).addScaledVector(this._dir, beamLen);
      this._hitNormal.copy(this._dir).negate();
    }

    // 5. Analytic asphalt/terrain safety clamp so the beam can NEVER dip below road/ground on seams
    if (track && this._dir.y < -0.01) {
      const endFloorY = this.sampleFloorY(track, this._hitPoint.x, this._hitPoint.z);
      if (this._hitPoint.y < endFloorY) {
        let lo = 0.25;
        let hi = beamLen;
        for (let iter = 0; iter < 6; iter++) {
          const mid = (lo + hi) * 0.5;
          const mx = this._origin.x + this._dir.x * mid;
          const my = this._origin.y + this._dir.y * mid;
          const mz = this._origin.z + this._dir.z * mid;
          if (my <= this.sampleFloorY(track, mx, mz)) hi = mid;
          else lo = mid;
        }
        beamLen = Math.max(0.25, hi);
        this._hitPoint.copy(this._origin).addScaledVector(this._dir, beamLen);
        this._roadNormalCache.set(0, 1, 0);
        this._hitNormal.copy(this._roadNormalCache);
        hasHit = true;
        surfaceFinish = 'matte';
      }
    }

    // 6. Update primary volumetric beam (world space, zero parent-scale distortion!)
    this._tmpColor.setHex(params.colorHex);
    ch.visible = true;
    ch.primaryBeam.visible = true;
    ch.primaryBeam.position.copy(this._origin);
    ch.primaryBeam.lookAt(this._hitPoint);
    ch.primaryBeam.scale.set(1, 1, beamLen);

    const pUni = ch.primaryMat.uniforms;
    pUni.uColor.value.copy(this._tmpColor);
    pUni.uTime.value = t;
    pUni.uScatter.value = atmo.scatter;
    pUni.uCoreSharpness.value = atmo.coreSharpness;
    pUni.uLength.value = beamLen;
    pUni.uNearR.value = params.nearRadius * atmo.beamWidth;
    pUni.uFarR.value = params.farRadius * atmo.beamWidth;
    pUni.uOpacity.value = intensityScale;

    if (!hasHit) {
      ch.reflectBeam.visible = false;
      ch.contactSpot.visible = false;
      ch.contactFlare.visible = false;
      ch.lightReq.active = false;
      ch.lightReq.intensity = 0;
      return;
    }

    // 7. Compute incidence angle & reflection vector R = I - 2(N·I)N
    const nDotI = this._hitNormal.dot(this._dir);
    const incidenceCos = Math.max(0.05, Math.min(1.0, -nDotI));
    const finishModeNum = surfaceFinish === 'glossy' ? 2.0 : surfaceFinish === 'matte' ? 0.0 : 1.0;

    // 8. Secondary reflected beam strictly on GLOSSY surfaces (paint / clearcoat / glass)
    if (surfaceFinish === 'glossy') {
      this._reflectDir.copy(this._dir).addScaledVector(this._hitNormal, -2 * nDotI).normalize();
      const fresnelReflect = Math.pow(1 - incidenceCos, 2.2) * 0.65 + 0.35;
      const reflectLen = (3.4 + (1 - incidenceCos) * 4.2) * (0.78 + atmo.scatter * 0.25);
      this._reflectTarget.copy(this._hitPoint).addScaledVector(this._reflectDir, reflectLen);

      ch.reflectBeam.visible = true;
      ch.reflectBeam.position.copy(this._hitPoint).addScaledVector(this._hitNormal, 0.025);
      ch.reflectBeam.lookAt(this._reflectTarget);
      ch.reflectBeam.scale.set(1, 1, reflectLen);

      const rUni = ch.reflectMat.uniforms;
      rUni.uColor.value.copy(this._tmpColor);
      rUni.uTime.value = t;
      rUni.uScatter.value = Math.max(0.32, atmo.scatter);
      rUni.uCoreSharpness.value = atmo.coreSharpness * 0.78;
      rUni.uLength.value = reflectLen;
      rUni.uNearR.value = params.nearRadius * 0.72 * atmo.beamWidth;
      rUni.uFarR.value = params.farRadius * 1.45 * atmo.beamWidth;
      rUni.uOpacity.value = Math.min(0.82, fresnelReflect * atmo.reflectionGain * 0.68 * intensityScale);
    } else {
      ch.reflectBeam.visible = false;
    }

    // 9. Normal-oriented contact spot decal with anisotropic tangent alignment
    this._tmpVec.copy(this._dir).addScaledVector(this._hitNormal, -nDotI);
    if (this._tmpVec.lengthSq() > 1e-4) {
      this._tangentY.copy(this._tmpVec).normalize();
    } else {
      if (Math.abs(this._hitNormal.y) < 0.92) this._upRef.set(0, 1, 0);
      else this._upRef.set(1, 0, 0);
      this._tangentY.crossVectors(this._hitNormal, this._upRef).normalize();
    }
    this._tangentX.crossVectors(this._tangentY, this._hitNormal).normalize();
    this._basisMat.makeBasis(this._tangentX, this._tangentY, this._hitNormal);

    const spotSize =
      surfaceFinish === 'glossy'
        ? 0.92 + (1 - incidenceCos) * 0.55
        : surfaceFinish === 'matte'
        ? 1.08
        : 0.78;
    ch.contactSpot.visible = true;
    ch.contactSpot.position.copy(this._hitPoint).addScaledVector(this._hitNormal, 0.032);
    ch.contactSpot.quaternion.setFromRotationMatrix(this._basisMat);
    ch.contactSpot.scale.set(spotSize, spotSize, 1);

    const sUni = ch.contactSpotMat.uniforms;
    sUni.uColor.value.copy(this._tmpColor);
    sUni.uTime.value = t;
    sUni.uFinishMode.value = finishModeNum;
    sUni.uIncidenceCos.value = incidenceCos;
    sUni.uStrength.value = (surfaceFinish === 'glossy' ? 1.2 : surfaceFinish === 'matte' ? 0.72 : 1.0) * intensityScale;
    sUni.uScatter.value = atmo.scatter;

    // 10. Physical optical contact flare sprite
    const flareScale =
      surfaceFinish === 'glossy'
        ? 1.15 + (1 - incidenceCos) * 0.65
        : surfaceFinish === 'matte'
        ? 0.72
        : 0.92;
    ch.contactFlare.visible = true;
    ch.contactFlare.position.copy(this._hitPoint).addScaledVector(this._hitNormal, 0.08);
    ch.contactFlare.scale.set(flareScale, flareScale, 1);
    ch.contactFlareMat.color.copy(this._tmpColor);
    ch.contactFlareMat.opacity =
      (surfaceFinish === 'glossy' ? 0.95 : surfaceFinish === 'matte' ? 0.48 : 0.78) * intensityScale;

    // 11. Expose zero-GC pooled light request (engine reuses existing policeAirLight slot!)
    const flicker = 0.88 + 0.12 * Math.sin(t * 44.0);
    ch.lightReq.active = true;
    ch.lightReq.colorHex = params.colorHex;
    ch.lightReq.x = this._hitPoint.x + this._hitNormal.x * 0.35;
    ch.lightReq.y = this._hitPoint.y + this._hitNormal.y * 0.35;
    ch.lightReq.z = this._hitPoint.z + this._hitNormal.z * 0.35;
    ch.lightReq.distance = 8.0;
    ch.lightReq.intensity =
      (surfaceFinish === 'glossy' ? 5.2 : surfaceFinish === 'matte' ? 2.4 : 3.8) *
      flicker *
      intensityScale;

    // 12. Pooled incandescent dust / spark micro-particles scattering along hit normal
    const spawnRate =
      (surfaceFinish === 'glossy' ? 32 : surfaceFinish === 'matte' ? 20 : 28) * atmo.dustGain;
    ch.spawnAccum += Math.min(0.05, Math.max(0, params.dt)) * spawnRate;
    while (ch.spawnAccum >= 1) {
      ch.spawnAccum -= 1;
      const spd = surfaceFinish === 'matte' ? 1.4 + Math.random() * 2.1 : 2.2 + Math.random() * 3.8;
      const sz = surfaceFinish === 'matte' ? 0.16 + Math.random() * 0.16 : 0.1 + Math.random() * 0.12;
      const life = 0.12 + Math.random() * 0.2;
      this.spawnDustParticle(
        this._hitPoint.x,
        this._hitPoint.y,
        this._hitPoint.z,
        this._hitNormal.x,
        this._hitNormal.y,
        this._hitNormal.z,
        this._tmpColor,
        spd,
        sz,
        life,
      );
    }
  }

  public tickParticles(dt: number): void {
    if (this.pActiveCount <= 0) return;
    const stepDt = Math.min(0.05, Math.max(0, dt));
    let alive = 0;

    for (let i = 0; i < MAX_DUST_PARTICLES; i++) {
      const life = this.pLife[i];
      if (life <= 0) {
        this.pAlpha[i] = 0;
        continue;
      }
      const next = life - stepDt;
      this.pLife[i] = next;
      if (next <= 0) {
        this.pAlpha[i] = 0;
        continue;
      }
      alive++;
      const i3 = i * 3;
      this.pPos[i3] += this.pVel[i3] * stepDt;
      this.pPos[i3 + 1] += this.pVel[i3 + 1] * stepDt;
      this.pPos[i3 + 2] += this.pVel[i3 + 2] * stepDt;
      // Gentle atmospheric drag + slight thermal gravity
      const drag = 1 - Math.min(0.9, stepDt * 3.4);
      this.pVel[i3] *= drag;
      this.pVel[i3 + 1] = this.pVel[i3 + 1] * drag - 1.2 * stepDt;
      this.pVel[i3 + 2] *= drag;
      this.pAlpha[i] = (next / Math.max(0.01, this.pMaxLife[i])) * 0.92;
    }

    this.pActiveCount = alive;
    this.pPosAttr.needsUpdate = true;
    this.pColorAttr.needsUpdate = true;
    this.pAlphaAttr.needsUpdate = true;
    this.pSizeAttr.needsUpdate = true;
  }

  public dispose(): void {
    this.hideAll();
    this.group.parent?.remove(this.group);
    this.beamGeo.dispose();
    this.spotGeo.dispose();
    this.flareTex.dispose();
    this.dustGeo.dispose();
    this.dustMat.dispose();
    (['chopper', 'drone'] as const).forEach((id) => {
      const ch = this.channels[id];
      ch.primaryMat.dispose();
      ch.reflectMat.dispose();
      ch.contactSpotMat.dispose();
      ch.contactFlareMat.dispose();
    });
  }
}
