import * as THREE from 'three';
import {
  attachGlbToRig,
  buildAttackChopper,
  buildCombatCar,
  buildPursuitInterceptorRig,
  ChopperRig,
  CombatCarRig,
  PursuitInterceptorRig,
  updatePoliceStrobe,
  whenGlbAssetsReady,
} from './models';
import { getSharedRgbeLoader } from './glbLoader';
import { ProceduralTextures } from './textures';
import { soundEngine } from './audio';
import { disposeSceneResources, prewarmSceneAsync } from './sceneLifecycle';
import { Language, PaintOption } from './types';

export interface TitleIntroSnapshot {
  active: boolean;
  sceneIndex: number; // 0..4
  progress: number; // 0..1 across whole teaser
  blackAlpha: number; // 0..1 dip-to-black transition fade
  titleText: string;
  subtitleText: string;
  awaitingEnter?: boolean;
}

const V8_PAINT: PaintOption = {
  id: 'cobalt',
  name: 'Steel Blue',
  primary: '#1d4ed8',
  accent: '#f59e0b',
  price: 0,
};

const OMEGA_PAINT: PaintOption = {
  id: 'cobalt',
  name: 'Electric Blue',
  primary: '#2563eb',
  accent: '#38bdf8',
  price: 0,
};

const INTRO_GLB_URLS = [
  '/3d/base_basic_pbr.glb',
  '/3d/v8_interceptor/base_basic_pbr.glb',
  '/3d/police_interceptor_spec/base_basic_pbr.glb',
  '/3d/home_13_night/base_basic_pbr.glb',
  '/3d/home_7_night/base_basic_pbr.glb',
  '/3d/home_15_office/base_basic_pbr.glb',
];

// Scene durations (seconds) — crisp high-octane teaser short film
const SCENE_DURATIONS = [
  3.2, // 0: Night City Rising (live Terra Prime real GLB skyscrapers)
  3.8, // 1: Street Pursuit (real GLB V8 Interceptor vs Police Interceptor)
  3.5, // 2: Aerial Lockdown (real GLB Police Gunship + Attack Gunship)
  3.5, // 3: Enter Omega-Archon (heroic low-angle real GLB reveal)
  3.0, // 4: Final 3s Metal Racing title card — holds until user presses Enter
];
const TOTAL_DURATION = SCENE_DURATIONS.reduce((a, b) => a + b, 0);
const MAX_ASSET_WAIT_SEC = 2.0;

const SCENE_CAPTIONS: Record<Language, { title: string; sub: string }[]> = {
  uk: [
    { title: 'TERRA PRIME · 02:40', sub: 'Сектор Apex Citadel' },
    { title: 'ПЕРЕВИЩЕННЯ ШВИДКОСТІ', sub: 'Всі підрозділи на перехоплення' },
    { title: 'ПОВІТРЯНИЙ КОНТРОЛЬ', sub: 'Утекти неможливо' },
    { title: 'OMEGA-ARCHON', sub: 'Без правил. Тільки метал.' },
    { title: 'METAL RACING', sub: '' },
  ],
  en: [
    { title: 'TERRA PRIME · 02:40', sub: 'Apex Citadel Sector' },
    { title: 'HIGH-SPEED PURSUIT', sub: 'All interceptor units dispatched' },
    { title: 'AERIAL LOCKDOWN', sub: 'No escape route left' },
    { title: 'OMEGA-ARCHON', sub: 'No rules. Pure steel.' },
    { title: 'METAL RACING', sub: '' },
  ],
};

function spawnCityBuilding(
  parent: THREE.Object3D,
  kind: '13' | '7' | '15',
  x: number,
  y: number,
  z: number,
  height: number,
  maxWidth: number,
  yaw = 0,
  emissive = 1.5,
): void {
  const holder = new THREE.Group();
  holder.position.set(x, y, z);
  holder.rotation.y = yaw;
  parent.add(holder);

  const glbUrl =
    kind === '13'
      ? '/3d/home_13_night/base_basic_pbr.glb'
      : kind === '7'
      ? '/3d/home_7_night/base_basic_pbr.glb'
      : '/3d/home_15_office/base_basic_pbr.glb';
  const emissiveUrls =
    kind === '13'
      ? ['/3d/home_13_night/texture_emissive.png', '/3d/Home 13 Night/texture_emissive.png']
      : kind === '7'
      ? ['/3d/home_7_night/texture_emissive.png', '/3d/Home 7 Night/texture_emissive.png']
      : [];

  attachGlbToRig(holder, holder, glbUrl, emissiveUrls, {
    targetHeight: height,
    maxHorizWidth: maxWidth,
    yaw: 0,
    emissiveIntensity: emissive,
    shareMaterials: true,
  });
}

function cloneRepeatTex(src: THREE.Texture, rx: number, ry: number): THREE.Texture {
  const tex = src.clone();
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(rx, ry);
  tex.userData.introOwnedTex = true;
  tex.needsUpdate = true;
  return tex;
}

function addRoadwayAndShoulders(
  parent: THREE.Group,
  length: number,
  width: number,
  textures: ProceduralTextures,
  repeatY: number,
  withGantries: boolean,
): void {
  // Rain-slicked wet asphalt main roadway with micro-bump & puddle roughness
  const roadMat = new THREE.MeshStandardMaterial({
    map: cloneRepeatTex(textures.trackRoad, 1, repeatY),
    bumpMap: cloneRepeatTex(textures.trackRoadBump, 1, repeatY),
    bumpScale: 0.08,
    roughnessMap: cloneRepeatTex(textures.trackRoadRoughness, 1, repeatY),
    roughness: 0.72,
    metalness: 0.28,
  });
  const road = new THREE.Mesh(new THREE.PlaneGeometry(width, length), roadMat);
  road.rotation.x = -Math.PI / 2;
  parent.add(road);

  const halfW = width * 0.5;

  // Wide textured urban sidewalks & ground aprons on both sides so blue void never shows
  const sidewalkMat = new THREE.MeshStandardMaterial({
    map: cloneRepeatTex(textures.metalPanel, 2, repeatY),
    bumpMap: cloneRepeatTex(textures.metalBump, 2, repeatY),
    bumpScale: 0.04,
    color: 0x334155,
    roughness: 0.65,
    metalness: 0.35,
  });
  const leftSidewalk = new THREE.Mesh(new THREE.BoxGeometry(10.5, 0.34, length), sidewalkMat);
  leftSidewalk.position.set(-(halfW + 5.75), 0.16, 0);
  const rightSidewalk = new THREE.Mesh(new THREE.BoxGeometry(10.5, 0.34, length), sidewalkMat);
  rightSidewalk.position.set(halfW + 5.75, 0.16, 0);
  parent.add(leftSidewalk, rightSidewalk);

  const apronMat = new THREE.MeshStandardMaterial({
    map: cloneRepeatTex(textures.terrainGrit, 6, repeatY),
    bumpMap: cloneRepeatTex(textures.terrainBump, 6, repeatY),
    bumpScale: 0.05,
    color: 0x161f30,
    roughness: 0.85,
    metalness: 0.12,
  });
  const leftApron = new THREE.Mesh(new THREE.PlaneGeometry(88, length), apronMat);
  leftApron.rotation.x = -Math.PI / 2;
  leftApron.position.set(-(halfW + 55), -0.02, 0);
  const rightApron = new THREE.Mesh(new THREE.PlaneGeometry(88, length), apronMat);
  rightApron.rotation.x = -Math.PI / 2;
  rightApron.position.set(halfW + 55, -0.02, 0);
  parent.add(leftApron, rightApron);

  // Hazard-painted curbs along both highway edges
  const curbMat = new THREE.MeshStandardMaterial({
    map: cloneRepeatTex(textures.curbStripe, 1, repeatY * 2),
    roughness: 0.52,
    metalness: 0.25,
  });
  const leftCurb = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.44, length), curbMat);
  leftCurb.position.set(-halfW, 0.22, 0);
  const rightCurb = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.44, length), curbMat);
  rightCurb.position.set(halfW, 0.22, 0);
  parent.add(leftCurb, rightCurb);

  // Metallic side guardrails
  const railMat = new THREE.MeshStandardMaterial({
    map: cloneRepeatTex(textures.barrierSide, 1, repeatY * 2),
    color: 0x94a3b8,
    roughness: 0.65,
    metalness: 0.7,
    envMapIntensity: 0.3,
  });
  const leftRail = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.42, length), railMat);
  leftRail.position.set(-(halfW + 0.42), 0.86, 0);
  const rightRail = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.42, length), railMat);
  rightRail.position.set(halfW + 0.42, 0.86, 0);
  parent.add(leftRail, rightRail);

  // Center lane dashes + glowing edge studs (instanced, 2 draw calls)
  const stepZ = 8.5;
  const dashCount = Math.floor(length / stepZ);
  const dashGeo = new THREE.PlaneGeometry(0.32, 3.8);
  dashGeo.rotateX(-Math.PI / 2);
  const dashMat = new THREE.MeshBasicMaterial({ color: 0xcbd5e1 });
  const dashes = new THREE.InstancedMesh(dashGeo, dashMat, dashCount);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < dashCount; i++) {
    dummy.position.set(0, 0.03, -length * 0.5 + i * stepZ + 2.0);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    dashes.setMatrixAt(i, dummy.matrix);
  }
  dashes.instanceMatrix.needsUpdate = true;
  dashes.frustumCulled = false;
  parent.add(dashes);

  const markerGeo = new THREE.BoxGeometry(0.22, 0.14, 0.85);
  const markerMat = new THREE.MeshBasicMaterial({ color: 0xf59e0b });
  const markers = new THREE.InstancedMesh(markerGeo, markerMat, dashCount * 2);
  let idx = 0;
  for (let i = 0; i < dashCount; i++) {
    const z = -length * 0.5 + i * stepZ + 2.0;
    dummy.position.set(-(halfW - 1.15), 0.08, z);
    dummy.updateMatrix();
    markers.setMatrixAt(idx++, dummy.matrix);
    dummy.position.set(halfW - 1.15, 0.08, z);
    dummy.updateMatrix();
    markers.setMatrixAt(idx++, dummy.matrix);
  }
  markers.instanceMatrix.needsUpdate = true;
  markers.frustumCulled = false;
  parent.add(markers);

  // Rhythmic highway streetlamp poles + warm-amber heads (3 InstancedMesh draw calls, 0 dynamic lights)
  const lampStep = 17.0;
  const lampCount = Math.floor(length / lampStep);
  const poleGeo = new THREE.CylinderGeometry(0.11, 0.15, 7.6, 6);
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.78, roughness: 0.35 });
  const armGeo = new THREE.BoxGeometry(2.6, 0.14, 0.18);
  const headGeo = new THREE.BoxGeometry(1.05, 0.16, 0.42);
  const headMat = new THREE.MeshBasicMaterial({ color: 0xfde68a });

  const poles = new THREE.InstancedMesh(poleGeo, poleMat, lampCount * 2);
  const arms = new THREE.InstancedMesh(armGeo, poleMat, lampCount * 2);
  const heads = new THREE.InstancedMesh(headGeo, headMat, lampCount * 2);
  let li = 0;
  for (let i = 0; i < lampCount; i++) {
    const z = -length * 0.5 + i * lampStep + 4.25;
    for (const side of [-1, 1]) {
      dummy.position.set(side * (halfW + 1.05), 3.8, z);
      dummy.rotation.set(0, 0, 0);
      dummy.updateMatrix();
      poles.setMatrixAt(li, dummy.matrix);

      dummy.position.set(side * (halfW - 0.15), 7.55, z);
      dummy.updateMatrix();
      arms.setMatrixAt(li, dummy.matrix);

      dummy.position.set(side * (halfW - 1.15), 7.45, z);
      dummy.updateMatrix();
      heads.setMatrixAt(li, dummy.matrix);
      li++;
    }
  }
  poles.instanceMatrix.needsUpdate = true;
  arms.instanceMatrix.needsUpdate = true;
  heads.instanceMatrix.needsUpdate = true;
  poles.frustumCulled = false;
  arms.frustumCulled = false;
  heads.frustumCulled = false;
  parent.add(poles, arms, heads);

  if (withGantries) {
    for (const gz of [-51, 51]) {
      const gantry = buildHighwayGantry(width, textures);
      gantry.position.set(0, 0, gz);
      parent.add(gantry);
    }
  }
}

function buildHighwayGantry(width: number, textures: ProceduralTextures): THREE.Group {
  const halfW = width * 0.5;
  const trussMat = new THREE.MeshStandardMaterial({
    map: cloneRepeatTex(textures.metalPanel, 4, 1),
    color: 0x1e293b,
    metalness: 0.78,
    roughness: 0.35,
  });
  const bannerMat = new THREE.MeshBasicMaterial({ map: textures.scoreboardBanner });
  const glowTrimMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
  const pillarH = 9.4;
  const spanW = width + 3.2;

  const gantry = new THREE.Group();
  const pL = new THREE.Mesh(new THREE.BoxGeometry(0.95, pillarH, 0.95), trussMat);
  pL.position.set(-(halfW + 1.3), pillarH * 0.5, 0);
  const pR = new THREE.Mesh(new THREE.BoxGeometry(0.95, pillarH, 0.95), trussMat);
  pR.position.set(halfW + 1.3, pillarH * 0.5, 0);
  const beam = new THREE.Mesh(new THREE.BoxGeometry(spanW, 1.35, 1.1), trussMat);
  beam.position.set(0, pillarH - 0.55, 0);
  const signFace = new THREE.Mesh(new THREE.PlaneGeometry(spanW * 0.56, 1.45), bannerMat);
  signFace.position.set(0, pillarH - 0.55, 0.58);
  const trim = new THREE.Mesh(new THREE.BoxGeometry(spanW * 0.9, 0.14, 1.18), glowTrimMat);
  trim.position.set(0, pillarH - 1.26, 0);

  gantry.add(pL, pR, beam, signFace, trim);
  return gantry;
}

function createRoadDashStrip(length: number, textures: ProceduralTextures): THREE.Group {
  const g = new THREE.Group();
  // length = 221m (= 13 * 17m) so asphalt repeat(1,13), dashes(8.5m), and lamps(17m) loop seamlessly
  addRoadwayAndShoulders(g, length, 24, textures, 13, false);
  return g;
}

function addSkylineSilhouetteRing(
  scene: THREE.Scene,
  textures: ProceduralTextures,
  radius: number,
  baseY: number,
  count = 34,
): void {
  const towerGeo = new THREE.BoxGeometry(1, 1, 1);
  const towerMat = new THREE.MeshStandardMaterial({
    map: cloneRepeatTex(textures.metalPanel, 2, 5),
    color: 0x0f172a,
    roughness: 0.72,
    metalness: 0.35,
  });
  const towers = new THREE.InstancedMesh(towerGeo, towerMat, count);

  const beaconGeo = new THREE.BoxGeometry(1, 1, 1);
  const beaconMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
  const beacons = new THREE.InstancedMesh(beaconGeo, beaconMat, count);

  const dummy = new THREE.Object3D();
  for (let i = 0; i < count; i++) {
    const ang = (i / count) * Math.PI * 2;
    const dist = radius + ((i * 37) % 24);
    const w = 13 + ((i * 19) % 12);
    const d = 13 + ((i * 23) % 11);
    const h = 42 + ((i * 29) % 66);
    const x = Math.cos(ang) * dist;
    const z = Math.sin(ang) * dist;

    dummy.position.set(x, baseY + h * 0.5, z);
    dummy.rotation.set(0, -ang, 0);
    dummy.scale.set(w, h, d);
    dummy.updateMatrix();
    towers.setMatrixAt(i, dummy.matrix);

    dummy.position.set(x, baseY + h + 0.45, z);
    dummy.scale.set(w * 0.72, 0.55, d * 0.72);
    dummy.updateMatrix();
    beacons.setMatrixAt(i, dummy.matrix);
  }
  towers.instanceMatrix.needsUpdate = true;
  beacons.instanceMatrix.needsUpdate = true;
  towers.frustumCulled = false;
  beacons.frustumCulled = false;
  towers.userData.isFallbackSkyBackdrop = true;
  beacons.userData.isFallbackSkyBackdrop = true;
  scene.add(towers, beacons);
}

function createSoftOvalShadowTexture(): THREE.CanvasTexture {
  const w = 256;
  const h = 160;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, w, h);
    ctx.save();
    ctx.translate(w / 2, h / 2);
    ctx.scale(1, h / w);
    const r = w * 0.48;
    const grad = ctx.createRadialGradient(0, 0, 0, 0, 0, r);
    grad.addColorStop(0.0, 'rgba(0, 0, 0, 0.52)');
    grad.addColorStop(0.45, 'rgba(0, 0, 0, 0.28)');
    grad.addColorStop(0.78, 'rgba(0, 0, 0, 0.08)');
    grad.addColorStop(1.0, 'rgba(0, 0, 0, 0.0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function addCleanNightLighting(
  scene: THREE.Scene,
  textures: ProceduralTextures,
  skylineRadius = 150,
  skylineBaseY = -4,
  withSkylineRing = true,
): void {
  scene.background = new THREE.Color(0x0a1020);
  scene.fog = new THREE.FogExp2(0x0a1020, withSkylineRing ? 0.0048 : 0.0062);

  if (withSkylineRing) {
    // Rich night gradient skyDome + subtle starfield so there is never an empty solid-blue sky void
    const skyDome = new THREE.Mesh(
      new THREE.SphereGeometry(280, 20, 12),
      new THREE.MeshBasicMaterial({
        map: textures.skyDome,
        color: 0x2a3b5f,
        side: THREE.BackSide,
        depthWrite: false,
        fog: false,
      }),
    );
    skyDome.userData.isFallbackSkyBackdrop = true;
    scene.add(skyDome);

    const starVerts: number[] = [];
    for (let s = 0; s < 160; s++) {
      const theta = (s * 2.39996) % (Math.PI * 2);
      const phi = Math.acos(THREE.MathUtils.clamp(0.12 + ((s * 0.61803) % 0.8), 0.1, 0.94));
      const r = 240;
      starVerts.push(
        r * Math.sin(phi) * Math.cos(theta),
        r * Math.cos(phi),
        r * Math.sin(phi) * Math.sin(theta),
      );
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.Float32BufferAttribute(starVerts, 3));
    const stars = new THREE.Points(
      starGeo,
      new THREE.PointsMaterial({ color: 0xdbeafe, size: 1.5, fog: false }),
    );
    stars.userData.isFallbackSkyBackdrop = true;
    scene.add(stars);

    addSkylineSilhouetteRing(scene, textures, skylineRadius, skylineBaseY, 34);
  }

  const hemi = new THREE.HemisphereLight(0xa8c8ff, 0x151e34, 1.15);
  scene.add(hemi);

  const key = new THREE.DirectionalLight(0xf1f5f9, 2.1);
  key.position.set(-14, 24, 22);
  key.castShadow = false;
  scene.add(key);

  const rim = new THREE.DirectionalLight(0x60a5fa, 1.45);
  rim.position.set(18, 14, -18);
  rim.castShadow = false;
  scene.add(rim);

  const warm = new THREE.DirectionalLight(0xfde68a, 0.6);
  warm.position.set(-20, 6, -12);
  warm.castShadow = false;
  scene.add(warm);
}

/**
 * High-octane real-time 3D intro teaser built on 3-plane cinematic triangle staging
 * using 100% of the game's actual GitHub GLB skyscrapers, cars, and helicopters.
 * Holds smoothly on live Scene 0 until all real GLB assets are decoded, then
 * dips smoothly between shots and hands off directly to the main menu.
 */
export class TitleIntroTeaser {
  public active = true;

  private elapsed = 0;
  private waitElapsed = 0;
  private holdElapsed = 0;
  private assetsReady = false;
  private lastSceneIdx = -1;
  private soundTriggers = new Set<number>();
  private chaseVoiceTriggered = false;
  private disposed = false;
  private textures: ProceduralTextures;
  private environmentTex: THREE.Texture | null;
  private isSoftwareGl: boolean;
  private chaseBuilt = false;
  private chaseDisposed = false;
  private aerialBuilt = false;
  private aerialDisposed = false;
  private omegaBuilt = false;
  private omegaDisposed = false;

  // Dedicated crisp 3D scenes built lazily on demand (Scenes 0 & 4 drive the live Terra city camera!)
  private chaseScene: THREE.Scene | null = null;
  private aerialScene: THREE.Scene | null = null;
  private omegaScene: THREE.Scene | null = null;
  private camera: THREE.PerspectiveCamera;

  // Chase actors (Scene 1 — built lazily during Scene 0)
  private chaseRoad: THREE.Group | null = null;
  private chaseV8: CombatCarRig | null = null;
  private chaseCop: PursuitInterceptorRig | null = null;
  private chaseBuildings: THREE.Group[] = [];

  // Aerial actors (Scene 2 — built lazily during Scene 1)
  private aerialPolice: ChopperRig | null = null;
  private aerialGunship: ChopperRig | null = null;

  // Omega reveal actors (Scene 3 — built lazily during Scene 2)
  private omegaHero: CombatCarRig | null = null;
  private omegaBgChopper: ChopperRig | null = null;
  private omegaShadowTex: THREE.CanvasTexture | null = null;
  private nightCityHdrTex: THREE.Texture | null = null;

  private applyNightCityHdr(scene: THREE.Scene, intensity = 0.56, blurriness = 0.015): void {
    const tex = this.nightCityHdrTex;
    if (!tex) return;
    scene.background = tex;
    scene.backgroundIntensity = intensity;
    scene.backgroundBlurriness = blurriness;
    scene.fog = new THREE.FogExp2(0x070c18, 0.0036);
    scene.traverse((obj) => {
      if (obj.userData?.isFallbackSkyBackdrop) {
        obj.visible = false;
      }
    });
  }

  private loadNightCityHdr(): void {
    getSharedRgbeLoader().load(
      '/3d/massive_dark_industrial_cyber-metropoli.hdr',
      (hdrTex) => {
        if (this.disposed) {
          hdrTex.dispose();
          return;
        }
        hdrTex.mapping = THREE.EquirectangularReflectionMapping;
        this.nightCityHdrTex = hdrTex;
        if (!this.chaseDisposed && this.chaseScene) this.applyNightCityHdr(this.chaseScene, 0.56, 0.015);
        if (!this.aerialDisposed && this.aerialScene) this.applyNightCityHdr(this.aerialScene, 0.54, 0.015);
        if (!this.omegaDisposed && this.omegaScene) this.applyNightCityHdr(this.omegaScene, 0.5, 0.02);
      },
      undefined,
      () => {
        // Keep procedural night backdrop if HDRi is unavailable
      },
    );
  }

  constructor(
    environmentTex: THREE.Texture | null,
    textures: ProceduralTextures,
    isSoftwareGl: boolean,
    aspect: number,
  ) {
    this.environmentTex = environmentTex;
    this.textures = textures;
    this.isSoftwareGl = isSoftwareGl;
    this.camera = new THREE.PerspectiveCamera(38, Math.max(0.8, aspect), 0.5, 420);
  }

  private ensureChaseScene(): void {
    if (this.chaseBuilt || this.chaseDisposed || this.disposed) return;
    this.chaseBuilt = true;

    // Track only Scene 1 GLB decode completion so Scene 1 never cuts in before its cars/buildings appear
    const scene1Urls = INTRO_GLB_URLS.filter((u) => u !== '/3d/base_basic_pbr.glb');
    void whenGlbAssetsReady(scene1Urls).then(() => {
      if (!this.disposed) this.assetsReady = true;
    });

    // ─── SCENE 1: Street Pursuit (3-plane real GLB skyscraper canyon highway chase) ───
    const chaseScene = new THREE.Scene();
    this.chaseScene = chaseScene;
    if (this.environmentTex) chaseScene.environment = this.environmentTex;
    addCleanNightLighting(chaseScene, this.textures, 148, -4);
    this.applyNightCityHdr(chaseScene, 0.56, 0.015);

    this.chaseRoad = createRoadDashStrip(221, this.textures);
    chaseScene.add(this.chaseRoad);

    // 8 real GLB skyscrapers flanking the highway closely (4 left + 4 right, 36m spacing)
    // plus mid-tier urban blocks behind them so no bare blue void appears between towers
    const canyonRowZ = [-68, -32, 4, 40];
    const midBlockGeo = new THREE.BoxGeometry(1, 1, 1);
    const midBlockMat = new THREE.MeshStandardMaterial({
      map: cloneRepeatTex(this.textures.metalPanel, 2, 4),
      color: 0x162033,
      roughness: 0.62,
      metalness: 0.35,
    });
    for (let i = 0; i < canyonRowZ.length; i++) {
      const z = canyonRowZ[i];
      const leftG = new THREE.Group();
      leftG.position.set(-24, 0, z);
      chaseScene.add(leftG);
      spawnCityBuilding(leftG, i % 3 === 1 ? '15' : i % 3 === 2 ? '7' : '13', 0, 0, 0, 56 + (i % 3) * 10, 21, 0, 1.45);
      const leftBack = new THREE.Mesh(midBlockGeo, midBlockMat);
      leftBack.scale.set(22, 44 + (i % 2) * 16, 26);
      leftBack.position.set(-18, leftBack.scale.y * 0.5, 4);
      leftG.add(leftBack);
      this.chaseBuildings.push(leftG);

      const rightG = new THREE.Group();
      rightG.position.set(24, 0, z - 16);
      chaseScene.add(rightG);
      spawnCityBuilding(rightG, i % 3 === 1 ? '13' : i % 3 === 2 ? '15' : '7', 0, 0, 0, 50 + (i % 2) * 18, 21, Math.PI, 1.45);
      const rightBack = new THREE.Mesh(midBlockGeo, midBlockMat);
      rightBack.scale.set(22, 42 + ((i + 1) % 2) * 18, 26);
      rightBack.position.set(18, rightBack.scale.y * 0.5, -4);
      rightG.add(rightBack);
      this.chaseBuildings.push(rightG);
    }

    // Two scrolling overhead highway gantries gliding at full pursuit speed along the 144m corridor
    for (const gz of [-46, 26]) {
      const gantry = buildHighwayGantry(24, this.textures);
      gantry.position.set(0, 0, gz);
      chaseScene.add(gantry);
      this.chaseBuildings.push(gantry);
    }

    // Hero fleeing V8 Interceptor (real GLB, midground right third)
    this.chaseV8 = buildCombatCar('marauder', V8_PAINT, this.textures, this.isSoftwareGl, false, false);
    this.chaseV8.hpBarGroup.visible = false;
    this.chaseV8.nitroFlames.forEach((f) => { f.visible = false; });
    this.chaseV8.jumpJets.forEach((j) => { j.visible = false; });
    this.chaseV8.headlightLights.forEach((l) => { l.visible = false; });
    this.chaseV8.root.position.set(2.4, 0.28, 7.5);
    this.chaseV8.root.rotation.y = 0.04;
    chaseScene.add(this.chaseV8.root);

    // Pursuing Police Interceptor (real GLB, left-rear midground flank, clean internal strobes)
    this.chaseCop = buildPursuitInterceptorRig(false);
    this.chaseCop.hpBarGroup.visible = false;
    if (this.chaseCop.strobeLight) this.chaseCop.strobeLight.visible = false;
    this.chaseCop.root.position.set(-2.5, 0.24, -4.8);
    this.chaseCop.root.rotation.y = 0.07;
    chaseScene.add(this.chaseCop.root);

    this.loadNightCityHdr();
  }

  private ensureAerialScene(): void {
    if (this.aerialBuilt || this.aerialDisposed || this.disposed) return;
    this.aerialBuilt = true;

    this.aerialScene = new THREE.Scene();
    if (this.environmentTex) this.aerialScene.environment = this.environmentTex;
    addCleanNightLighting(this.aerialScene, this.textures, 152, -26, false);
    this.applyNightCityHdr(this.aerialScene, 0.54, 0.015);

    // Foreground right framing tower (Plane 1)
    spawnCityBuilding(this.aerialScene, '13', 20, -24, 16, 68, 22, -0.25, 1.35);
    // Midground left skyscraper (Plane 2)
    spawnCityBuilding(this.aerialScene, '7', -22, -26, -12, 62, 22, 0.18, 1.5);
    // Background distant skyline (Plane 3)
    spawnCityBuilding(this.aerialScene, '15', -5, -34, -56, 84, 28, 0.08, 1.45);
    spawnCityBuilding(this.aerialScene, '13', 28, -32, -66, 92, 24, -0.1, 1.4);
    spawnCityBuilding(this.aerialScene, '7', -38, -32, -70, 78, 24, 0.22, 1.35);

    this.aerialPolice = buildAttackChopper(false, true);
    this.aerialPolice.laserBeam.visible = false;
    this.aerialPolice.muzzleFlash.visible = false;
    if (this.aerialPolice.searchCone) this.aerialPolice.searchCone.visible = false;
    if (this.aerialPolice.policeLight) this.aerialPolice.policeLight.visible = false;
    this.aerialScene.add(this.aerialPolice.root);

    this.aerialGunship = buildAttackChopper(false, false);
    this.aerialGunship.laserBeam.visible = false;
    this.aerialGunship.muzzleFlash.visible = false;
    this.aerialGunship.root.scale.multiplyScalar(0.85);
    this.aerialScene.add(this.aerialGunship.root);
  }

  private ensureOmegaScene(): void {
    if (this.omegaBuilt || this.omegaDisposed || this.disposed) return;
    this.omegaBuilt = true;

    this.omegaScene = new THREE.Scene();
    if (this.environmentTex) this.omegaScene.environment = this.environmentTex;
    addCleanNightLighting(this.omegaScene, this.textures, 134, -4);
    this.applyNightCityHdr(this.omegaScene, 0.5, 0.02);

    // Wide textured dark urban plaza + wet rain-slicked highway boulevard (replaces the flat blue plane!)
    const urbanGround = new THREE.Mesh(
      new THREE.PlaneGeometry(280, 280),
      new THREE.MeshStandardMaterial({
        map: cloneRepeatTex(this.textures.terrainGrit, 18, 18),
        bumpMap: cloneRepeatTex(this.textures.terrainBump, 18, 18),
        bumpScale: 0.05,
        color: 0x131b2b,
        roughness: 0.85,
        metalness: 0.14,
      }),
    );
    urbanGround.rotation.x = -Math.PI / 2;
    urbanGround.position.y = -0.14;
    this.omegaScene.add(urbanGround);

    const heroRoadGroup = new THREE.Group();
    heroRoadGroup.position.set(1.3, 0.01, 0);
    heroRoadGroup.rotation.y = -0.52;
    addRoadwayAndShoulders(heroRoadGroup, 204, 24, this.textures, 12, true);

    // Subtle glowing boost chevrons behind Omega-Archon on the tarmac
    const chevronStrip = new THREE.Mesh(
      new THREE.PlaneGeometry(3.4, 7.2),
      new THREE.MeshBasicMaterial({
        map: this.textures.boostChevron,
        transparent: true,
        opacity: 0.72,
        depthWrite: false,
      }),
    );
    chevronStrip.rotation.x = -Math.PI / 2;
    chevronStrip.position.set(0, 0.025, -8.5);
    heroRoadGroup.add(chevronStrip);
    this.omegaScene.add(heroRoadGroup);

    // Soft feathered oval ground shadow directly on top of the wet road under Omega-Archon
    this.omegaShadowTex = createSoftOvalShadowTexture();
    const ovalShadow = new THREE.Mesh(
      new THREE.PlaneGeometry(11.5, 6.8),
      new THREE.MeshBasicMaterial({
        map: this.omegaShadowTex,
        transparent: true,
        opacity: 0.9,
        depthWrite: false,
      }),
    );
    ovalShadow.rotation.x = -Math.PI / 2;
    ovalShadow.position.set(1.3, 0.045, 0);
    ovalShadow.rotation.z = -0.52;
    this.omegaScene.add(ovalShadow);

    // 5 real GLB skyscrapers + flanking urban blocks framing left, center, and right skyline
    spawnCityBuilding(this.omegaScene, '15', -21, -2, -16, 56, 24, 0.2, 1.35);
    spawnCityBuilding(this.omegaScene, '13', 24, -4, -36, 74, 22, -0.18, 1.5);
    spawnCityBuilding(this.omegaScene, '7', -4, -6, -56, 62, 24, 0.05, 1.45);
    spawnCityBuilding(this.omegaScene, '7', -36, -4, -42, 58, 22, 0.35, 1.35);
    spawnCityBuilding(this.omegaScene, '13', 38, -4, -14, 60, 22, -0.45, 1.4);

    this.omegaHero = buildCombatCar('omega_archon', OMEGA_PAINT, this.textures, this.isSoftwareGl, false, false);
    this.omegaHero.hpBarGroup.visible = false;
    this.omegaHero.nitroFlames.forEach((f) => { f.visible = false; });
    this.omegaHero.jumpJets.forEach((j) => { j.visible = false; });
    this.omegaHero.headlightLights.forEach((l) => { l.visible = false; });
    this.omegaHero.frontWheels.forEach((w) => { w.rotation.y = 0.22; });
    this.omegaHero.root.position.set(1.3, 0.62, 0);
    this.omegaHero.root.rotation.y = -0.52;
    this.omegaHero.root.scale.setScalar(1.22);
    this.omegaScene.add(this.omegaHero.root);

    this.omegaBgChopper = buildAttackChopper(false, true);
    this.omegaBgChopper.laserBeam.visible = false;
    this.omegaBgChopper.muzzleFlash.visible = false;
    if (this.omegaBgChopper.searchCone) this.omegaBgChopper.searchCone.visible = false;
    if (this.omegaBgChopper.policeLight) this.omegaBgChopper.policeLight.visible = false;
    this.omegaBgChopper.root.scale.multiplyScalar(0.75);
    this.omegaScene.add(this.omegaBgChopper.root);
  }

  public resize(aspect: number): void {
    this.camera.aspect = Math.max(0.8, aspect);
    this.camera.updateProjectionMatrix();
  }

  public skip(): void {
    this.active = false;
    this.elapsed = TOTAL_DURATION;
  }

  /** No-op: sub-scenes now build lazily as each teaser scene plays instead of all up front. */
  public buildAllScenesForPreload(): void {
    // Intentionally lazy to keep cold boot fast.
  }

  /** Resets timeline cleanly so the intro cutscene begins from exact frame 0 once revealed. */
  public resetToFrameZero(): void {
    if (this.disposed) return;
    this.elapsed = 0;
    this.waitElapsed = 0;
    this.holdElapsed = 0;
    this.lastSceneIdx = -1;
    this.soundTriggers.clear();
    this.chaseVoiceTriggered = false;
    this.active = true;
    soundEngine.setIntroMusicFade(1.0);
  }

  /**
   * Kept for API compatibility; skips compiling Scene 1/2/3 before Scene 0 opens
   * so cold boot only waits on Scene 0 (the live Terra Prime skyline).
   */
  public async prewarmAllScenesAsync(
    _renderer: THREE.WebGLRenderer,
    _isSoftwareGl: boolean,
    onProgress?: (ratio: number) => void,
  ): Promise<void> {
    if (this.disposed) return;
    onProgress?.(1);
    this.resetToFrameZero();
  }

  private getSceneTiming(t: number): { idx: number; localT: number; localDur: number; u: number } {
    let acc = 0;
    for (let i = 0; i < SCENE_DURATIONS.length; i++) {
      const d = SCENE_DURATIONS[i];
      if (t < acc + d || i === SCENE_DURATIONS.length - 1) {
        const localT = Math.max(0, Math.min(d, t - acc));
        return { idx: i, localT, localDur: d, u: localT / d };
      }
      acc += d;
    }
    return { idx: SCENE_DURATIONS.length - 1, localT: 0, localDur: 1, u: 1 };
  }

  private computeBlackAlpha(idx: number, localT: number, localDur: number): number {
    // Soft start on Scene 0 (never traps the viewport solid black on boot!)
    if (idx === 0) {
      const fadeIn = localT < 0.45 ? 0.35 * (1 - localT / 0.45) : 0;
      const fadeOut =
        this.assetsReady || this.waitElapsed >= MAX_ASSET_WAIT_SEC
          ? localT > localDur - 0.32
            ? ((localT - (localDur - 0.32)) / 0.32) * 0.76
            : 0
          : 0;
      const c = THREE.MathUtils.clamp(Math.max(fadeIn, fadeOut), 0, 0.76);
      return c * c * (3 - 2 * c);
    }

    // Crisp cinema dip between shots; Scene 4 fades smoothly out to reveal live Menu with 0 black veil
    const fadeInDur = 0.28;
    const fadeOutDur = idx === SCENE_DURATIONS.length - 1 ? 0 : 0.28;
    let alpha = 0;
    if (localT < fadeInDur) {
      alpha = 1 - localT / fadeInDur;
    } else if (fadeOutDur > 0 && localT > localDur - fadeOutDur) {
      alpha = (localT - (localDur - fadeOutDur)) / fadeOutDur;
    }
    const c = THREE.MathUtils.clamp(alpha, 0, 1);
    return Math.min(0.76, c * c * (3 - 2 * c));
  }

  private disposeSubScene(sc: THREE.Scene): void {
    disposeSceneResources(sc, { clearChildren: true });
  }

  public update(
    dt: number,
    liveCamera: THREE.PerspectiveCamera,
    language: Language,
  ): TitleIntroSnapshot {
    if (!this.active || this.disposed) {
      return {
        active: false,
        sceneIndex: SCENE_DURATIONS.length - 1,
        progress: 1,
        blackAlpha: 0,
        titleText: '',
        subtitleText: '',
      };
    }

    // Briefly hold at end of Scene 0 only until the 2 chase cars finish decoding (max 2.0s)
    const holdAtEndOfScene0 =
      this.elapsed >= SCENE_DURATIONS[0] - 0.45 &&
      !this.assetsReady &&
      this.waitElapsed < MAX_ASSET_WAIT_SEC;

    if (holdAtEndOfScene0) {
      this.waitElapsed += dt;
    } else if (this.elapsed < TOTAL_DURATION) {
      this.elapsed = Math.min(TOTAL_DURATION, this.elapsed + dt);
    } else {
      this.holdElapsed += dt;
    }

    // Keep intro music playing at full volume until the user explicitly presses Enter / clicks the button
    soundEngine.setIntroMusicFade(1.0);

    const { idx, localT, localDur, u } = this.getSceneTiming(this.elapsed);

    // Pre-warm upcoming scene right before transition, free finished scenes immediately
    if (idx === 0) this.ensureChaseScene();
    if (idx === 1) this.ensureAerialScene();
    if (idx === 2) this.ensureOmegaScene();

    if (idx >= 2 && !this.chaseDisposed) {
      this.chaseDisposed = true;
      if (this.chaseScene) this.disposeSubScene(this.chaseScene);
      this.chaseScene = null;
      this.chaseRoad = null;
      this.chaseV8 = null;
      this.chaseCop = null;
    }
    if (idx >= 3 && !this.aerialDisposed) {
      this.aerialDisposed = true;
      if (this.aerialScene) this.disposeSubScene(this.aerialScene);
      this.aerialScene = null;
      this.aerialPolice = null;
      this.aerialGunship = null;
    }
    if (idx >= 4 && !this.omegaDisposed) {
      this.omegaDisposed = true;
      if (this.omegaScene) this.disposeSubScene(this.omegaScene);
      this.omegaScene = null;
      this.omegaHero = null;
      this.omegaBgChopper = null;
    }

    // One-shot sound cues per scene (fires cleanly if AudioContext is unlocked)
    if (idx !== this.lastSceneIdx) {
      this.lastSceneIdx = idx;
      if (soundEngine.isUnlocked() && !this.soundTriggers.has(idx)) {
        this.soundTriggers.add(idx);
        if (idx === 1) {
          soundEngine.playEngineRoar('marauder', 0.55);
          soundEngine.playPoliceSiren();
        } else if (idx === 2) {
          soundEngine.playChopperLock(false);
        } else if (idx === 3) {
          soundEngine.playCarPassBy('omega_archon', 55, 0.2);
          soundEngine.playEngineIgnition('omega_archon');
        }
      }
    }

    const strobeT = this.elapsed + this.waitElapsed;

    if (idx === 0) {
      // Scene 0: Live Terra Prime real GLB skyscrapers — low-angle rising crane through tower canyon
      const drift = holdAtEndOfScene0 ? Math.sin(this.waitElapsed * 0.45) * 0.08 : 0;
      const ang = THREE.MathUtils.lerp(-0.42, -0.04, u) + drift;
      const r = THREE.MathUtils.lerp(118, 152, u);
      const y = THREE.MathUtils.lerp(34, 62, u);
      liveCamera.position.set(Math.cos(ang) * r, y, Math.sin(ang) * r);
      liveCamera.lookAt(0, THREE.MathUtils.lerp(34, 24, u), 0);
      liveCamera.updateProjectionMatrix();
    } else if (idx === 1) {
      // Scene 1: High-Speed Street Pursuit (low tracking camera + evenly wrapped real GLB skyscrapers)
      if (!this.chaseVoiceTriggered && localT >= 0.72 && soundEngine.isUnlocked()) {
        this.chaseVoiceTriggered = true;
        soundEngine.playPoliceVoice('car', language);
      }
      this.ensureChaseScene();
      const speed = 38;
      // Scroll roadway in -Z to match buildings, overhead gantries & forward-spinning wheels
      if (this.chaseRoad) {
        this.chaseRoad.position.z = 8.5 - ((this.elapsed * speed) % 17.0);
      }
      for (const b of this.chaseBuildings) {
        b.position.z -= speed * dt;
        if (b.position.z < -86) b.position.z += 144;
      }

      if (this.chaseV8 && this.chaseCop) {
        // Spin wheels fast with speed-reactive motion-blur overlays
        for (const w of this.chaseV8.allWheelSpinners) w.rotation.x += dt * 30;
        for (const w of this.chaseCop.wheels) w.rotation.x += dt * 30;
        this.chaseV8.setWheelSpinBlur?.(1.0);
        this.chaseCop.setWheelSpinBlur?.(1.0);

        // Blink AAA optical police strobes
        const { redVal, blueVal } = updatePoliceStrobe(this.chaseCop.strobeRig, strobeT, 1.0);
        this.chaseCop.redMat.color.setRGB(0.2 + redVal * 0.8, 0.02 + redVal * 0.08, 0.05 + redVal * 0.14);
        this.chaseCop.blueMat.color.setRGB(0.04 + blueVal * 0.18, 0.1 + blueVal * 0.45, 0.24 + blueVal * 0.76);

        // Subtle lateral pursuit weave
        this.chaseV8.root.position.x = 2.1 + Math.sin(localT * 1.45) * 0.75;
        this.chaseV8.root.rotation.y = Math.cos(localT * 1.45) * 0.06;
        this.chaseCop.root.position.x = -2.2 + Math.sin(localT * 1.45 - 0.55) * 0.85;
        this.chaseCop.root.rotation.y = Math.cos(localT * 1.45 - 0.55) * 0.07;
      }

      // Dramatic front-3/4 low rolling camera (3-plane: Police car -> V8 -> Towering GLB city)
      this.camera.fov = 38;
      this.camera.position.set(
        THREE.MathUtils.lerp(5.6, 3.4, u),
        THREE.MathUtils.lerp(1.8, 2.4, u),
        THREE.MathUtils.lerp(18.8, 16.2, u),
      );
      this.camera.lookAt(
        THREE.MathUtils.lerp(0.1, -0.3, u),
        1.15,
        THREE.MathUtils.lerp(1.5, -1.5, u),
      );
      this.camera.updateProjectionMatrix();
    } else if (idx === 2) {
      // Scene 2: Aerial Lockdown — 3-plane real GLB skyscraper canyon flyby
      this.ensureAerialScene();
      if (this.aerialPolice && this.aerialGunship) {
        this.aerialPolice.mainRotor.rotation.y += dt * 26;
        this.aerialPolice.tailRotor.rotation.x += dt * 36;
        this.aerialGunship.mainRotor.rotation.y += dt * 24;
        this.aerialGunship.tailRotor.rotation.x += dt * 34;

        const { redVal, blueVal } = updatePoliceStrobe(this.aerialPolice.strobeRig, strobeT, 1.0);
        if (this.aerialPolice.redBeaconMat) {
          this.aerialPolice.redBeaconMat.color.setRGB(0.2 + redVal * 0.8, 0.02 + redVal * 0.08, 0.05 + redVal * 0.14);
        }
        if (this.aerialPolice.blueBeaconMat) {
          this.aerialPolice.blueBeaconMat.color.setRGB(0.04 + blueVal * 0.18, 0.1 + blueVal * 0.45, 0.24 + blueVal * 0.76);
        }

        // Lead Police Gunship banking dramatically through midground
        this.aerialPolice.root.position.set(
          THREE.MathUtils.lerp(-5.5, 2.8, u),
          THREE.MathUtils.lerp(4.2, 1.4, u),
          THREE.MathUtils.lerp(2.5, -3.5, u),
        );
        this.aerialPolice.root.rotation.set(0.22, -0.52 + u * 0.25, 0.24 - u * 0.14);

        // Background wingman Gunship higher & farther left completing the triangle
        this.aerialGunship.root.position.set(
          THREE.MathUtils.lerp(-18, -11, u),
          THREE.MathUtils.lerp(11.5, 9.2, u),
          THREE.MathUtils.lerp(-32, -26, u),
        );
        this.aerialGunship.root.rotation.set(0.18, -0.42, 0.14);
      }

      // Sweeping low-angle upward crane camera
      this.camera.fov = 38;
      this.camera.position.set(
        THREE.MathUtils.lerp(-2.5, 4.2, u),
        THREE.MathUtils.lerp(-1.8, 0.8, u),
        THREE.MathUtils.lerp(19.0, 17.0, u),
      );
      this.camera.lookAt(
        THREE.MathUtils.lerp(-3.2, 1.0, u),
        THREE.MathUtils.lerp(3.0, 2.2, u),
        -4.5,
      );
      this.camera.updateProjectionMatrix();
    } else if (idx === 3) {
      // Scene 3: Enter Omega-Archon — heroic low-angle orbit + distant circling chopper
      this.ensureOmegaScene();
      if (this.omegaBgChopper) {
        this.omegaBgChopper.mainRotor.rotation.y += dt * 24;
        this.omegaBgChopper.tailRotor.rotation.x += dt * 34;
        const { redVal, blueVal } = updatePoliceStrobe(this.omegaBgChopper.strobeRig, strobeT, 1.0);
        if (this.omegaBgChopper.redBeaconMat) {
          this.omegaBgChopper.redBeaconMat.color.setRGB(0.2 + redVal * 0.8, 0.02 + redVal * 0.08, 0.05 + redVal * 0.14);
        }
        if (this.omegaBgChopper.blueBeaconMat) {
          this.omegaBgChopper.blueBeaconMat.color.setRGB(0.04 + blueVal * 0.18, 0.1 + blueVal * 0.45, 0.24 + blueVal * 0.76);
        }
        this.omegaBgChopper.root.position.set(
          THREE.MathUtils.lerp(-12, -5.5, u),
          5.2 + Math.sin(localT * 1.4) * 0.35,
          -24,
        );
        this.omegaBgChopper.root.rotation.set(0.18, 0.55, -0.15);
      }

      if (this.omegaHero) {
        this.omegaHero.root.position.y = 0.62 + Math.sin(localT * 2.5) * 0.065;
        this.omegaHero.root.rotation.z = Math.sin(localT * 1.8) * 0.018;
        this.omegaHero.root.rotation.x = Math.cos(localT * 1.5) * 0.012;
        this.omegaHero.onAnimate?.(dt, strobeT, 0);
      }

      this.camera.fov = 34;
      this.camera.position.set(
        THREE.MathUtils.lerp(-4.8, -1.8, u),
        THREE.MathUtils.lerp(1.45, 2.15, u),
        THREE.MathUtils.lerp(11.5, 13.8, u),
      );
      this.camera.lookAt(0.85, 1.12, -1.2);
      this.camera.updateProjectionMatrix();
    } else {
      // Scene 4: Smooth settle onto the live Terra Prime skyline and gently breathe while awaiting Enter
      const holdDrift = this.holdElapsed > 0 ? Math.sin(this.holdElapsed * 0.28) * 0.055 : 0;
      const ang = THREE.MathUtils.lerp(-0.18, 0.0, u) + holdDrift;
      const r = THREE.MathUtils.lerp(166, 196, u);
      const y = THREE.MathUtils.lerp(68, 92, u) + (this.holdElapsed > 0 ? Math.sin(this.holdElapsed * 0.22) * 1.6 : 0);
      liveCamera.position.set(Math.cos(ang) * r, y, Math.sin(ang) * r);
      liveCamera.lookAt(0, 18, 0);
      liveCamera.updateProjectionMatrix();
    }

    const cap = SCENE_CAPTIONS[language][idx] ?? { title: '', sub: '' };
    const isFinalTitleCard = idx === SCENE_DURATIONS.length - 1;
    return {
      active: true,
      sceneIndex: idx,
      progress: THREE.MathUtils.clamp(this.elapsed / TOTAL_DURATION, 0, 1),
      blackAlpha: this.computeBlackAlpha(idx, localT, localDur),
      titleText: cap.title,
      subtitleText: cap.sub,
      awaitingEnter: isFinalTitleCard,
    };
  }

  /** Renders the active intro scene (returns true if it took over rendering for this frame). */
  public render(renderer: THREE.WebGLRenderer): boolean {
    if (!this.active || this.disposed) return false;
    const { idx } = this.getSceneTiming(this.elapsed);
    if (idx === 1 && !this.chaseDisposed && this.chaseScene) {
      renderer.render(this.chaseScene, this.camera);
      return true;
    }
    if (idx === 2 && !this.aerialDisposed && this.aerialScene) {
      renderer.render(this.aerialScene, this.camera);
      return true;
    }
    if (idx === 3 && !this.omegaDisposed && this.omegaScene) {
      renderer.render(this.omegaScene, this.camera);
      return true;
    }
    // Scenes 0 & 4 render the live Terra Prime real GLB city directly via main scene/camera
    return false;
  }

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.active = false;
    soundEngine.setIntroMusicFade(1.0);
    soundEngine.stopPoliceVoice('car');
    this.omegaShadowTex?.dispose();
    this.omegaShadowTex = null;
    this.nightCityHdrTex?.dispose();
    this.nightCityHdrTex = null;
    if (!this.chaseDisposed && this.chaseScene) {
      this.chaseDisposed = true;
      this.disposeSubScene(this.chaseScene);
      this.chaseScene = null;
      this.chaseRoad = null;
      this.chaseV8 = null;
      this.chaseCop = null;
    }
    if (!this.aerialDisposed && this.aerialScene) {
      this.aerialDisposed = true;
      this.disposeSubScene(this.aerialScene);
      this.aerialScene = null;
      this.aerialPolice = null;
      this.aerialGunship = null;
    }
    if (!this.omegaDisposed && this.omegaScene) {
      this.omegaDisposed = true;
      this.disposeSubScene(this.omegaScene);
      this.omegaScene = null;
      this.omegaHero = null;
      this.omegaBgChopper = null;
    }
  }
}
