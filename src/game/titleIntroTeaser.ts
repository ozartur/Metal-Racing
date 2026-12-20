import * as THREE from 'three';
import {
  attachGlbToRig,
  buildAttackChopper,
  buildCombatCar,
  buildPursuitInterceptorRig,
  ChopperRig,
  CombatCarRig,
  PursuitInterceptorRig,
} from './models';
import { ProceduralTextures } from './textures';
import { soundEngine } from './audio';
import { Language, PaintOption } from './types';

export interface TitleIntroSnapshot {
  active: boolean;
  sceneIndex: number; // 0..4
  progress: number; // 0..1 across whole teaser
  blackAlpha: number; // 0..1 dip-to-black transition fade
  titleText: string;
  subtitleText: string;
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

// Scene durations (seconds) — total 18.8s NFS-style teaser short film
const SCENE_DURATIONS = [
  3.8, // 0: Night City Rising (live Terra Prime skyscrapers 3-plane crane reveal)
  4.2, // 1: Street Pursuit (V8 Interceptor vs Police Interceptor down GLB canyon highway)
  4.0, // 2: Aerial Lockdown (Police Gunship + distant Attack Gunship sweeping past towers)
  3.8, // 3: Enter Omega-Archon (heroic low-angle reveal against towering skyline)
  3.0, // 4: Final Pullback into live Menu backdrop
];
const TOTAL_DURATION = SCENE_DURATIONS.reduce((a, b) => a + b, 0);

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
  emissive = 1.45,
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
      ? ['/3d/home_13_night/texture_emissive.png']
      : kind === '7'
      ? ['/3d/home_7_night/texture_emissive.png']
      : [];

  attachGlbToRig(holder, holder, glbUrl, emissiveUrls, {
    targetHeight: height,
    maxHorizWidth: maxWidth,
    yaw: 0,
    emissiveIntensity: emissive,
    shareMaterials: true,
  });
}

function createRoadDashStrip(length: number): THREE.Group {
  const g = new THREE.Group();
  const roadMat = new THREE.MeshStandardMaterial({
    color: 0x0f141e,
    roughness: 0.42,
    metalness: 0.25,
  });
  const road = new THREE.Mesh(new THREE.PlaneGeometry(24, length), roadMat);
  road.rotation.x = -Math.PI / 2;
  g.add(road);

  const curbMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.5, metalness: 0.3 });
  const leftCurb = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.45, length), curbMat);
  leftCurb.position.set(-11.8, 0.22, 0);
  const rightCurb = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.45, length), curbMat);
  rightCurb.position.set(11.8, 0.22, 0);
  g.add(leftCurb, rightCurb);

  const dashGeo = new THREE.PlaneGeometry(0.32, 3.8);
  dashGeo.rotateX(-Math.PI / 2);
  const dashMat = new THREE.MeshBasicMaterial({ color: 0x94a3b8 });
  const dashCount = Math.floor(length / 8.5);
  const dashes = new THREE.InstancedMesh(dashGeo, dashMat, dashCount);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < dashCount; i++) {
    dummy.position.set(0, 0.03, -length * 0.5 + i * 8.5 + 2);
    dummy.updateMatrix();
    dashes.setMatrixAt(i, dummy.matrix);
  }
  dashes.instanceMatrix.needsUpdate = true;
  dashes.frustumCulled = false;
  g.add(dashes);

  // Subtle side amber road markers for speed depth cue (no glare cones!)
  const markerGeo = new THREE.BoxGeometry(0.2, 0.14, 0.85);
  const markerMat = new THREE.MeshBasicMaterial({ color: 0xf59e0b });
  const markers = new THREE.InstancedMesh(markerGeo, markerMat, dashCount * 2);
  let idx = 0;
  for (let i = 0; i < dashCount; i++) {
    const z = -length * 0.5 + i * 8.5 + 2;
    dummy.position.set(-10.8, 0.08, z);
    dummy.updateMatrix();
    markers.setMatrixAt(idx++, dummy.matrix);
    dummy.position.set(10.8, 0.08, z);
    dummy.updateMatrix();
    markers.setMatrixAt(idx++, dummy.matrix);
  }
  markers.instanceMatrix.needsUpdate = true;
  markers.frustumCulled = false;
  g.add(markers);

  return g;
}

function addCleanNightLighting(scene: THREE.Scene): void {
  scene.background = new THREE.Color(0x070a14);
  scene.fog = new THREE.FogExp2(0x070a14, 0.0085);

  const hemi = new THREE.HemisphereLight(0x93c5fd, 0x0f172a, 0.92);
  scene.add(hemi);

  const key = new THREE.DirectionalLight(0xe2e8f0, 1.85);
  key.position.set(-14, 24, 22);
  scene.add(key);

  const rim = new THREE.DirectionalLight(0x60a5fa, 1.3);
  rim.position.set(18, 14, -18);
  scene.add(rim);

  const warm = new THREE.DirectionalLight(0xfde68a, 0.55);
  warm.position.set(-20, 6, -12);
  scene.add(warm);
}

/**
 * NFS-style real-time 3D intro teaser built on 3-plane cinematic triangle staging
 * using the game's actual GLB skyscrapers, cars, and helicopters.
 * Smoothly dips to black between shots and hands off directly to the main menu.
 */
export class TitleIntroTeaser {
  public active = true;

  private elapsed = 0;
  private lastSceneIdx = -1;
  private soundTriggers = new Set<number>();
  private disposed = false;

  // Dedicated crisp 3D scenes for Scenes 1, 2, 3 (Scenes 0 & 4 drive the live Terra city camera!)
  private chaseScene: THREE.Scene;
  private aerialScene: THREE.Scene;
  private omegaScene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;

  // Chase actors (Scene 1)
  private chaseRoad: THREE.Group;
  private chaseV8: CombatCarRig;
  private chaseCop: PursuitInterceptorRig;
  private chaseBuildings: THREE.Group[] = [];

  // Aerial actors (Scene 2)
  private aerialPolice: ChopperRig;
  private aerialGunship: ChopperRig;

  // Omega reveal actors (Scene 3)
  private omegaHero: CombatCarRig;
  private omegaBgChopper: ChopperRig;

  constructor(
    environmentTex: THREE.Texture | null,
    textures: ProceduralTextures,
    isSoftwareGl: boolean,
    aspect: number,
  ) {
    this.camera = new THREE.PerspectiveCamera(38, Math.max(0.8, aspect), 0.5, 420);

    // ─── SCENE 1: Street Pursuit (3-plane canyon highway chase) ───
    this.chaseScene = new THREE.Scene();
    if (environmentTex) this.chaseScene.environment = environmentTex;
    addCleanNightLighting(this.chaseScene);

    this.chaseRoad = createRoadDashStrip(190);
    this.chaseScene.add(this.chaseRoad);

    // Flanking real GLB skyscrapers arranged on repeating depth planes
    const canyonRowZ = [-65, -35, -5, 25, 55];
    for (let i = 0; i < canyonRowZ.length; i++) {
      const z = canyonRowZ[i];
      const leftG = new THREE.Group();
      this.chaseScene.add(leftG);
      spawnCityBuilding(leftG, i % 2 === 0 ? '13' : '15', -22, 0, z, 52 + (i % 3) * 14, 20, 0, 1.35);
      this.chaseBuildings.push(leftG);

      const rightG = new THREE.Group();
      this.chaseScene.add(rightG);
      spawnCityBuilding(rightG, i % 2 === 0 ? '7' : '13', 23, 0, z - 12, 46 + (i % 2) * 18, 20, Math.PI, 1.35);
      this.chaseBuildings.push(rightG);
    }

    // Hero fleeing V8 Interceptor (midground right third)
    this.chaseV8 = buildCombatCar('marauder', V8_PAINT, textures, isSoftwareGl, false, false);
    this.chaseV8.hpBarGroup.visible = false;
    this.chaseV8.nitroFlames.forEach((f) => { f.visible = false; });
    this.chaseV8.jumpJets.forEach((j) => { j.visible = false; });
    this.chaseV8.headlightLights.forEach((l) => { l.visible = false; });
    this.chaseV8.root.position.set(2.4, 0.28, 7.5);
    this.chaseV8.root.rotation.y = 0.04;
    this.chaseScene.add(this.chaseV8.root);

    // Pursuing Police Interceptor (left-rear midground flank, clean blinking internal strobes)
    this.chaseCop = buildPursuitInterceptorRig(false);
    this.chaseCop.hpBarGroup.visible = false;
    if (this.chaseCop.strobeLight) this.chaseCop.strobeLight.visible = false;
    this.chaseCop.root.position.set(-2.5, 0.24, -4.8);
    this.chaseCop.root.rotation.y = 0.07;
    this.chaseScene.add(this.chaseCop.root);

    // ─── SCENE 2: Aerial Lockdown (3-plane skyscraper triangle flyby) ───
    this.aerialScene = new THREE.Scene();
    if (environmentTex) this.aerialScene.environment = environmentTex;
    addCleanNightLighting(this.aerialScene);

    // Foreground right framing tower (Plane 1)
    spawnCityBuilding(this.aerialScene, '13', 18, -22, 16, 68, 22, -0.25, 1.2);
    // Midground left skyscraper (Plane 2)
    spawnCityBuilding(this.aerialScene, '7', -22, -26, -12, 62, 22, 0.18, 1.4);
    // Background distant skyline (Plane 3)
    spawnCityBuilding(this.aerialScene, '15', -6, -34, -58, 84, 28, 0.08, 1.35);
    spawnCityBuilding(this.aerialScene, '13', 28, -32, -68, 92, 24, -0.1, 1.3);
    spawnCityBuilding(this.aerialScene, '13', -38, -32, -74, 80, 24, 0.22, 1.25);

    this.aerialPolice = buildAttackChopper(false, true);
    this.aerialPolice.laserBeam.visible = false;
    this.aerialPolice.muzzleFlash.visible = false;
    if (this.aerialPolice.searchCone) this.aerialPolice.searchCone.visible = false;
    if (this.aerialPolice.policeLight) this.aerialPolice.policeLight.visible = false;
    this.aerialScene.add(this.aerialPolice.root);

    this.aerialGunship = buildAttackChopper(false, false);
    this.aerialGunship.laserBeam.visible = false;
    this.aerialGunship.muzzleFlash.visible = false;
    this.aerialGunship.root.scale.setScalar(0.85);
    this.aerialScene.add(this.aerialGunship.root);

    // ─── SCENE 3: Enter Omega-Archon (heroic low-angle skyline reveal) ───
    this.omegaScene = new THREE.Scene();
    if (environmentTex) this.omegaScene.environment = environmentTex;
    addCleanNightLighting(this.omegaScene);

    // Dark wet highway edge grounding Omega-Archon
    const stageDeck = new THREE.Mesh(
      new THREE.PlaneGeometry(60, 80),
      new THREE.MeshStandardMaterial({ color: 0x0a0e18, roughness: 0.36, metalness: 0.32 }),
    );
    stageDeck.rotation.x = -Math.PI / 2;
    this.omegaScene.add(stageDeck);

    // 3-plane skyscrapers behind Omega-Archon
    spawnCityBuilding(this.omegaScene, '15', -21, -2, -16, 56, 24, 0.2, 1.25);
    spawnCityBuilding(this.omegaScene, '13', 24, -4, -36, 74, 22, -0.18, 1.4);
    spawnCityBuilding(this.omegaScene, '7', -4, -6, -56, 62, 24, 0.05, 1.35);

    this.omegaHero = buildCombatCar('omega_archon', OMEGA_PAINT, textures, isSoftwareGl, false, false);
    this.omegaHero.hpBarGroup.visible = false;
    this.omegaHero.nitroFlames.forEach((f) => { f.visible = false; });
    this.omegaHero.jumpJets.forEach((j) => { j.visible = false; });
    this.omegaHero.headlightLights.forEach((l) => { l.visible = false; });
    this.omegaHero.frontWheels.forEach((w) => { w.rotation.y = 0.22; });
    this.omegaHero.root.position.set(1.3, 0.25, 0);
    this.omegaHero.root.rotation.y = -0.52;
    this.omegaHero.root.scale.setScalar(1.22);
    this.omegaScene.add(this.omegaHero.root);

    this.omegaBgChopper = buildAttackChopper(false, true);
    this.omegaBgChopper.laserBeam.visible = false;
    this.omegaBgChopper.muzzleFlash.visible = false;
    if (this.omegaBgChopper.searchCone) this.omegaBgChopper.searchCone.visible = false;
    if (this.omegaBgChopper.policeLight) this.omegaBgChopper.policeLight.visible = false;
    this.omegaBgChopper.root.scale.setScalar(0.75);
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
    // Crisp Hollywood dip-to-black cuts between every scene
    const fadeInDur = idx === 0 ? 0.95 : 0.45;
    const fadeOutDur = idx === SCENE_DURATIONS.length - 1 ? 0.5 : 0.48;
    let alpha = 0;
    if (localT < fadeInDur) {
      alpha = 1 - localT / fadeInDur;
    } else if (localT > localDur - fadeOutDur) {
      alpha = (localT - (localDur - fadeOutDur)) / fadeOutDur;
    }
    // Smoothstep curve for velvety fades
    const c = THREE.MathUtils.clamp(alpha, 0, 1);
    return c * c * (3 - 2 * c);
  }

  public update(
    dt: number,
    liveCamera: THREE.PerspectiveCamera,
    language: Language,
    onFinish?: () => void,
  ): TitleIntroSnapshot {
    if (!this.active) {
      return {
        active: false,
        sceneIndex: SCENE_DURATIONS.length - 1,
        progress: 1,
        blackAlpha: 0,
        titleText: '',
        subtitleText: '',
      };
    }

    this.elapsed += dt;
    if (this.elapsed >= TOTAL_DURATION) {
      this.active = false;
      onFinish?.();
      return {
        active: false,
        sceneIndex: SCENE_DURATIONS.length - 1,
        progress: 1,
        blackAlpha: 0,
        titleText: '',
        subtitleText: '',
      };
    }

    const { idx, localT, localDur, u } = this.getSceneTiming(this.elapsed);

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

    const redOn = Math.floor(this.elapsed * 7.5) % 2 === 0;

    if (idx === 0) {
      // Scene 0: Live Terra Prime skyscrapers — low-angle rising crane through 3-plane tower canyon
      const ang = THREE.MathUtils.lerp(-0.42, -0.04, u);
      const r = THREE.MathUtils.lerp(132, 168, u);
      const y = THREE.MathUtils.lerp(32, 68, u);
      liveCamera.position.set(Math.cos(ang) * r, y, Math.sin(ang) * r);
      liveCamera.lookAt(0, THREE.MathUtils.lerp(42, 26, u), 0);
    } else if (idx === 1) {
      // Scene 1: High-Speed Street Pursuit (low tracking camera + looping skyscrapers)
      const speed = 38;
      this.chaseRoad.position.z = ((this.elapsed * speed) % 8.5) - 4.25;
      for (const b of this.chaseBuildings) {
        b.position.z -= speed * dt;
        if (b.position.z < -85) b.position.z += 150;
      }

      // Spin wheels fast
      for (const w of this.chaseV8.allWheelSpinners) w.rotation.x += dt * 30;
      for (const w of this.chaseCop.wheels) w.rotation.x += dt * 30;

      // Blink clean internal police strobes
      this.chaseCop.redMat.color.setHex(redOn ? 0xef4444 : 0x3b0a14);
      this.chaseCop.blueMat.color.setHex(redOn ? 0x0f1d3d : 0x3b82f6);

      // Subtle lateral pursuit weave
      this.chaseV8.root.position.x = 2.1 + Math.sin(localT * 1.45) * 0.75;
      this.chaseV8.root.rotation.y = Math.cos(localT * 1.45) * 0.06;
      this.chaseCop.root.position.x = -2.2 + Math.sin(localT * 1.45 - 0.55) * 0.85;
      this.chaseCop.root.rotation.y = Math.cos(localT * 1.45 - 0.55) * 0.07;

      // Dramatic front-3/4 low rolling camera (3-plane: Police car -> V8 -> Towering city)
      this.camera.fov = 38;
      this.camera.position.set(
        THREE.MathUtils.lerp(5.8, 3.6, u),
        THREE.MathUtils.lerp(1.75, 2.35, u),
        THREE.MathUtils.lerp(18.5, 16.0, u),
      );
      this.camera.lookAt(
        THREE.MathUtils.lerp(0.2, -0.4, u),
        1.15,
        THREE.MathUtils.lerp(1.5, -1.5, u),
      );
      this.camera.updateProjectionMatrix();
    } else if (idx === 2) {
      // Scene 2: Aerial Lockdown — 3-plane canyon flyby
      this.aerialPolice.mainRotor.rotation.y += dt * 26;
      this.aerialPolice.tailRotor.rotation.x += dt * 36;
      this.aerialGunship.mainRotor.rotation.y += dt * 24;
      this.aerialGunship.tailRotor.rotation.x += dt * 34;

      if (this.aerialPolice.redBeaconMat && this.aerialPolice.blueBeaconMat) {
        this.aerialPolice.redBeaconMat.color.setHex(redOn ? 0xef4444 : 0x2b0a12);
        this.aerialPolice.blueBeaconMat.color.setHex(redOn ? 0x0c1a38 : 0x38bdf8);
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

      // Sweeping low-angle upward crane camera
      this.camera.fov = 38;
      this.camera.position.set(
        THREE.MathUtils.lerp(-2.5, 4.2, u),
        THREE.MathUtils.lerp(-2.2, 0.6, u),
        THREE.MathUtils.lerp(18.5, 16.5, u),
      );
      this.camera.lookAt(
        THREE.MathUtils.lerp(-3.5, 1.0, u),
        THREE.MathUtils.lerp(3.2, 2.2, u),
        -4.5,
      );
      this.camera.updateProjectionMatrix();
    } else if (idx === 3) {
      // Scene 3: Enter Omega-Archon — heroic low-angle orbit + distant circling chopper
      this.omegaBgChopper.mainRotor.rotation.y += dt * 24;
      this.omegaBgChopper.tailRotor.rotation.x += dt * 34;
      if (this.omegaBgChopper.redBeaconMat && this.omegaBgChopper.blueBeaconMat) {
        this.omegaBgChopper.redBeaconMat.color.setHex(redOn ? 0xef4444 : 0x2b0a12);
        this.omegaBgChopper.blueBeaconMat.color.setHex(redOn ? 0x0c1a38 : 0x2563eb);
      }
      this.omegaBgChopper.root.position.set(
        THREE.MathUtils.lerp(-12, -5.5, u),
        9.5 + Math.sin(localT * 1.4) * 0.4,
        -24,
      );
      this.omegaBgChopper.root.rotation.set(0.18, 0.55, -0.15);

      this.camera.fov = 34;
      this.camera.position.set(
        THREE.MathUtils.lerp(-4.8, -1.8, u),
        THREE.MathUtils.lerp(1.45, 2.15, u),
        THREE.MathUtils.lerp(11.5, 13.8, u),
      );
      this.camera.lookAt(0.85, 1.15, -1.2);
      this.camera.updateProjectionMatrix();
    } else {
      // Scene 4: Smooth settle onto the live Terra Prime main menu orbit shot
      const ang = THREE.MathUtils.lerp(-0.18, 0.0, u);
      const r = THREE.MathUtils.lerp(178, 196, u);
      const y = THREE.MathUtils.lerp(76, 92, u);
      liveCamera.position.set(Math.cos(ang) * r, y, Math.sin(ang) * r);
      liveCamera.lookAt(0, 18, 0);
    }

    const cap = SCENE_CAPTIONS[language][idx] ?? { title: '', sub: '' };
    return {
      active: true,
      sceneIndex: idx,
      progress: THREE.MathUtils.clamp(this.elapsed / TOTAL_DURATION, 0, 1),
      blackAlpha: this.computeBlackAlpha(idx, localT, localDur),
      titleText: cap.title,
      subtitleText: cap.sub,
    };
  }

  /** Renders the active intro scene (returns true if it took over rendering for this frame). */
  public render(renderer: THREE.WebGLRenderer): boolean {
    if (!this.active) return false;
    const { idx } = this.getSceneTiming(this.elapsed);
    if (idx === 1) {
      renderer.render(this.chaseScene, this.camera);
      return true;
    }
    if (idx === 2) {
      renderer.render(this.aerialScene, this.camera);
      return true;
    }
    if (idx === 3) {
      renderer.render(this.omegaScene, this.camera);
      return true;
    }
    // Scenes 0 & 4 render the live Terra Prime city directly via main scene/camera
    return false;
  }

  public dispose(): void {
    this.disposed = true;
    const disposeScene = (sc: THREE.Scene) => {
      sc.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const m = obj as THREE.Mesh;
          if (!m.userData.sharedGeometry) m.geometry?.dispose();
          if (Array.isArray(m.material)) m.material.forEach((mat) => mat.dispose());
          else m.material?.dispose();
        }
      });
    };
    disposeScene(this.chaseScene);
    disposeScene(this.aerialScene);
    disposeScene(this.omegaScene);
  }
}
