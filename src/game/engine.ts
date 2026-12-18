import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { soundEngine } from './audio';
import {
  buildAttackChopper,
  buildCombatCar,
  buildProjectileMesh,
  buildTrapMesh,
  ChopperRig,
  CombatCarRig,
} from './models';
import { createProceduralTextures, ProceduralTextures } from './textures';
import { OccluderProp, RaceTrack, TRACK_HALF_WIDTH } from './track';
import {
  AnnouncerCallout,
  CAR_CATALOG,
  CarId,
  CarSpec,
  FRONT_WEAPONS,
  FrontWeaponId,
  GamePhase,
  HudSnapshot,
  MinimapDot,
  PAINT_OPTIONS,
  PLANETS,
  PlanetConfig,
  REAR_WEAPONS,
  RearWeaponId,
  SaveState,
} from './types';

const _camTarget = new THREE.Vector3();
const _camLook = new THREE.Vector3();
const _sunTarget = new THREE.Vector3();

interface RacerState {
  id: string;
  name: string;
  isPlayer: boolean;
  spec: CarSpec;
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
  steerAngle: number;
  wheelSpin: number;
  hp: number;
  maxHp: number;
  nitro: number;
  isBoostingNow: boolean;
  jumpCharge: number;
  jumpJetTimer: number;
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
  airborne: boolean;
  rampCooldown: number;
  boostPadCooldown: number;
  wrongWay: boolean;
  laneOffset: number;
  aiFireCooldown: number;
  aiMineCooldown: number;
  aiSkill: number;
}

interface Projectile {
  mesh: THREE.Group;
  ownerId: string;
  kind: FrontWeaponId;
  homing: boolean;
  aerial?: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  damage: number;
  life: number;
}

interface ActiveChopper {
  rig: ChopperRig;
  friendly: boolean;
  targetId: string;
  phase: 'approach' | 'orbit' | 'strafe' | 'retreat';
  phaseTimer: number;
  orbitAngle: number;
  shotsRemaining: number;
  shotTimer: number;
  muzzleTimer: number;
  x: number;
  y: number;
  z: number;
  yaw: number;
  retreatDirX: number;
  retreatDirZ: number;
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

const MAX_PARTICLES = 440;

export class RockRacingEngine {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private sunLight: THREE.DirectionalLight;
  private textures: ProceduralTextures;
  private isSoftwareGl: boolean;

  private planet: PlanetConfig;
  private track!: RaceTrack;
  private racers: RacerState[] = [];
  private projectiles: Projectile[] = [];
  private traps: PlacedTrap[] = [];

  private particlePool: Particle[] = [];
  private particleCursor = 0;
  private particlePositions = new Float32Array(MAX_PARTICLES * 3);
  private particleColors = new Float32Array(MAX_PARTICLES * 3);
  private particleGeo: THREE.BufferGeometry;

  private keysHeld = new Set<string>();
  private fireQueued = false;
  private trapQueued = false;
  private jumpQueued = false;
  private virtualThrottle = 0;
  private virtualSteer = 0;
  private virtualDrift = false;

  private phase: GamePhase = 'title';
  private saveState: SaveState;
  private cash = 0;
  private raceEarnings = 0;
  private takedowns = 0;
  private countdownTimer = 0;
  private lastCountdownInt = 4;
  private hitstopTimer = 0;
  private shakeIntensity = 0;
  private lastPlayerGear = 1;
  private wasPlayerBoosting = false;
  private strikePoints = 0;
  private chopperReadyNotified = false;
  private activeChopper: ActiveChopper | null = null;
  private hostileChopperTimer = 0;
  private hostileChopperSpawned = false;
  private callout: AnnouncerCallout | null = null;
  private calloutTimer = 0;
  private calloutId = 1;

  private onHudUpdate: (snapshot: HudSnapshot) => void;
  private onPhaseRequest: (phase: GamePhase) => void;
  private hudEmitAccum = 0;
  private elapsed = 0;
  private frameId = 0;
  private lastTime = performance.now();
  private disposed = false;

  constructor(
    container: HTMLElement,
    initialSave: SaveState,
    onHudUpdate: (snapshot: HudSnapshot) => void,
    onPhaseRequest: (phase: GamePhase) => void,
  ) {
    this.container = container;
    this.saveState = initialSave;
    this.cash = initialSave.cash;
    this.onHudUpdate = onHudUpdate;
    this.onPhaseRequest = onPhaseRequest;
    this.planet = PLANETS.find((p) => p.id === initialSave.selectedPlanet) ?? PLANETS[0];

    this.isSoftwareGl = (() => {
      const probe = document.createElement('canvas').getContext('webgl2');
      if (!probe) return true;
      const ext = probe.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : probe.RENDERER;
      const gpu = String(probe.getParameter(param));
      probe.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.15;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const w = container.clientWidth || window.innerWidth;
    const h = container.clientHeight || window.innerHeight;
    this.renderer.setSize(w, h);
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    // Elevated wide isometric chase camera showing multi-tier track & distant horizon skybox
    this.camera = new THREE.PerspectiveCamera(34, w / h, 0.5, 1200);
    this.camera.position.set(44, 48, -110);

    const hemi = new THREE.HemisphereLight(0xcbd5e1, 0x262936, 0.9);
    this.scene.add(hemi);

    const sun = new THREE.DirectionalLight(0xffe7c7, 1.92);
    sun.position.set(55, 85, 45);
    sun.castShadow = !this.isSoftwareGl;
    sun.shadow.mapSize.width = 2048;
    sun.shadow.mapSize.height = 2048;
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

    const rim = new THREE.DirectionalLight(0x60a5fa, 0.55);
    rim.position.set(-60, 32, -60);
    this.scene.add(rim);

    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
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
    this.scene.add(pPoints);

    this.loadPlanetScene(this.planet);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    window.addEventListener('resize', this.handleResize);
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('blur', this.handleBlur);

    soundEngine.startMenuMusic();
    this.emitHud();
    this.startLoop();
  }

  private handleResize = (): void => {
    if (this.disposed) return;
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  };

  private handleBlur = (): void => {
    this.keysHeld.clear();
    this.virtualThrottle = 0;
    this.virtualSteer = 0;
    this.virtualDrift = false;
  };

  private handleKeyDown = (e: KeyboardEvent): void => {
    soundEngine.unlock();
    const code = e.code;

    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(code) && this.phase === 'playing') {
      e.preventDefault();
    }

    if (code === 'Escape' || code === 'KeyP') {
      if (this.phase === 'playing') {
        this.setPhase('paused');
        this.onPhaseRequest('paused');
      } else if (this.phase === 'paused' || this.phase === 'shop') {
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
      } else if (this.phase === 'shop') {
        e.preventDefault();
        this.setPhase('playing');
        this.onPhaseRequest('playing');
        return;
      }
    }

    if (this.phase === 'title' && (code === 'Enter' || code === 'Space')) {
      e.preventDefault();
      this.startRace();
      return;
    }

    if (!e.repeat && this.phase === 'playing') {
      if (code === 'KeyE' || code === 'KeyJ') this.fireQueued = true;
      if (code === 'KeyQ' || code === 'KeyK') this.trapQueued = true;
      if (code === 'KeyC' || code === 'KeyV') this.jumpQueued = true;
      if (code === 'KeyR' || code === 'KeyH') this.triggerChopper();
    }

    this.keysHeld.add(code);
  };

  private handleKeyUp = (e: KeyboardEvent): void => {
    this.keysHeld.delete(e.code);
  };

  public setVirtualInput(throttle: number, steer: number, drift: boolean): void {
    this.virtualThrottle = throttle;
    this.virtualSteer = steer;
    this.virtualDrift = drift;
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
    this.spawnChopper(true, target);
    soundEngine.playChopperLock(true);
    this.triggerCallout('GUNSHIP STRIKE INBOUND!', `Hunting ${target.name}!`, 'gold');
    this.emitHud();
  }

  private clearActiveChopper(): void {
    if (this.activeChopper) {
      this.scene.remove(this.activeChopper.rig.root);
      this.activeChopper = null;
    }
    soundEngine.updateChopperAudio(false, 999);
  }

  private clearTrackEntities(): void {
    this.clearActiveChopper();
    this.racers.forEach((r) => this.scene.remove(r.rig.root));
    this.racers = [];
    this.projectiles.forEach((p) => this.scene.remove(p.mesh));
    this.projectiles = [];
    this.traps.forEach((t) => this.scene.remove(t.mesh));
    this.traps = [];
    if (this.track) {
      this.scene.remove(this.track.group);
      this.track.dispose();
    }
  }

  private loadPlanetScene(planet: PlanetConfig): void {
    this.clearTrackEntities();
    this.planet = planet;
    this.scene.background = new THREE.Color(planet.skyHex);
    this.scene.fog = new THREE.FogExp2(planet.skyHex, planet.fogDensity);
    this.track = new RaceTrack(planet, this.textures);
    this.scene.add(this.track.group);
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

    const rivalConfigs: Array<{
      name: string;
      carId: CarId;
      paintIdx: number;
      skill: number;
      tOffset: number;
      lat: number;
      fw: FrontWeaponId;
      rw: RearWeaponId;
    }> = [
      { name: 'Rip', carId: 'marauder', paintIdx: 1, skill: 0.96, tOffset: 0.992, lat: -3.6, fw: 'plasma', rw: 'oil' },
      { name: 'Shredder', carId: 'battle_trak', paintIdx: 3, skill: 0.93, tOffset: 0.986, lat: 3.6, fw: 'scatter', rw: 'mine' },
      { name: 'Viper', carId: 'air_blade', paintIdx: 2, skill: 1.0, tOffset: 0.98, lat: -3.6, fw: 'missile', rw: 'repulsor' },
    ];

    const pT = 0.974;
    const pSample = this.track.getSampleAtT(pT);
    const pLat = 3.6;
    const pRig = buildCombatCar(playerSpec.id, playerPaint, this.textures, this.isSoftwareGl, false, true);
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
      steerAngle: 0,
      wheelSpin: 0,
      hp: pMaxHp,
      maxHp: pMaxHp,
      nitro: 100,
      isBoostingNow: false,
      jumpCharge: 100,
      jumpJetTimer: 0,
      rockets: pMaxRockets,
      maxRockets: pMaxRockets,
      mines: pMaxMines,
      maxMines: pMaxMines,
      frontWeapon: frontSpec.id,
      rearWeapon: rearSpec.id,
      fireCooldown: 0,
      lap: 1,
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
      airborne: false,
      rampCooldown: 0,
      boostPadCooldown: 0,
      wrongWay: false,
      laneOffset: pLat,
      aiFireCooldown: 0,
      aiMineCooldown: 0,
      aiSkill: 1,
    });

    rivalConfigs.forEach((rc, idx) => {
      const spec = CAR_CATALOG.find((c) => c.id === rc.carId) ?? CAR_CATALOG[1];
      const paint = PAINT_OPTIONS[rc.paintIdx % PAINT_OPTIONS.length];
      const rig = buildCombatCar(spec.id, paint, this.textures, this.isSoftwareGl, true);
      const s = this.track.getSampleAtT(rc.tOffset);
      const heading = Math.atan2(s.tx, s.tz);
      const gy = s.y + Math.sin(s.bankAngle) * rc.lat + spec.hoverHeight;
      rig.root.position.set(s.x + s.nx * rc.lat, gy, s.z + s.nz * rc.lat);
      rig.root.rotation.y = heading;
      rig.updateHpBar(1);
      this.scene.add(rig.root);

      this.racers.push({
        id: `rival_${idx}`,
        name: rc.name,
        isPlayer: false,
        spec,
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
        steerAngle: 0,
        wheelSpin: 0,
        hp: spec.maxHp,
        maxHp: spec.maxHp,
        nitro: 85,
        isBoostingNow: false,
        jumpCharge: 100,
        jumpJetTimer: 0,
        rockets: 5,
        maxRockets: 5,
        mines: 4,
        maxMines: 4,
        frontWeapon: rc.fw,
        rearWeapon: rc.rw,
        fireCooldown: 0,
        lap: 1,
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
        airborne: false,
        rampCooldown: 0,
        boostPadCooldown: 0,
        wrongWay: false,
        laneOffset: rc.lat,
        aiFireCooldown: 3.6 + idx * 1.4,
        aiMineCooldown: 5.5 + idx * 1.6,
        aiSkill: rc.skill,
      });
    });
  }

  public syncSaveState(save: SaveState): void {
    const planetChanged = save.selectedPlanet !== this.planet.id;
    const carChanged = save.selectedCar !== this.saveState.selectedCar;
    this.saveState = save;
    this.cash = save.cash;

    if (planetChanged) {
      const nextPlanet = PLANETS.find((p) => p.id === save.selectedPlanet) ?? PLANETS[0];
      this.loadPlanetScene(nextPlanet);
    } else if (carChanged) {
      this.spawnRacers();
    } else {
      const player = this.racers[0];
      const paint = PAINT_OPTIONS.find((p) => p.id === save.selectedPaint) ?? PAINT_OPTIONS[0];
      const frontSpec = FRONT_WEAPONS.find((w) => w.id === save.selectedFrontWeapon) ?? FRONT_WEAPONS[0];
      const rearSpec = REAR_WEAPONS.find((w) => w.id === save.selectedRearWeapon) ?? REAR_WEAPONS[0];
      if (player) {
        player.rig.updatePaint(paint);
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

  public startRace(): void {
    soundEngine.unlock();
    soundEngine.startMusic();
    soundEngine.playEngineIgnition();

    this.clearActiveChopper();
    this.projectiles.forEach((p) => this.scene.remove(p.mesh));
    this.projectiles = [];
    this.traps.forEach((t) => this.scene.remove(t.mesh));
    this.traps = [];
    this.track.pickups.forEach((pk) => {
      pk.respawnTimer = 0;
      pk.mesh.visible = true;
    });
    this.spawnRacers();

    this.raceEarnings = 0;
    this.takedowns = 0;
    this.strikePoints = 0;
    this.chopperReadyNotified = false;
    this.hostileChopperTimer = 0;
    this.hostileChopperSpawned = false;
    this.lastPlayerGear = 1;
    this.wasPlayerBoosting = false;
    this.countdownTimer = 2.95;
    this.lastCountdownInt = 4;
    this.phase = 'playing';
    this.snapCameraToPlayer();
    this.triggerCallout(`${this.planet.name.toUpperCase()}`, 'Engines roaring — get ready!', 'cyan');
    this.onPhaseRequest('playing');
    this.emitHud();
  }

  public setPhase(phase: GamePhase): void {
    this.phase = phase;
    if (phase !== 'playing') {
      soundEngine.updateEngine(false, 0, false, false);
      soundEngine.updateChopperAudio(false, 999);
    }
    if (phase === 'title') {
      soundEngine.startMenuMusic();
      this.clearActiveChopper();
      this.resetAllOccluders();
    }
    this.emitHud();
  }

  public getCash(): number {
    return Math.round(this.cash);
  }

  public getTakedowns(): number {
    return this.takedowns;
  }

  private triggerCallout(text: string, subtext: string | undefined, tone: AnnouncerCallout['tone']): void {
    this.callout = { id: this.calloutId++, text, subtext, tone };
    this.calloutTimer = 2.2;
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

  private spawnExplosion(x: number, y: number, z: number, count = 30, scale = 1.0): void {
    soundEngine.playExplosion(scale);
    for (let i = 0; i < count; i++) {
      const isHot = i % 2 === 0;
      this.spawnParticle(
        x,
        y + 0.8,
        z,
        (Math.random() - 0.5) * 26,
        6 + Math.random() * 14,
        (Math.random() - 0.5) * 26,
        0.55 + Math.random() * 0.4,
        1.0,
        isHot ? 0.85 : 0.32,
        isHot ? 0.22 : 0.08,
      );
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

  private startLoop(): void {
    const tick = () => {
      if (this.disposed) return;
      const now = performance.now();
      const rawDt = (now - this.lastTime) / 1000;
      this.lastTime = now;
      const dt = Math.min(rawDt, 0.05);

      this.update(dt);
      this.renderer.render(this.scene, this.camera);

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
    this.elapsed += dt;
    this.updateParticles(dt);
    this.track.updateEnvironment(dt, this.elapsed);

    this.track.pickups.forEach((pk) => {
      if (pk.respawnTimer > 0) {
        pk.respawnTimer -= dt;
        if (pk.respawnTimer <= 0) pk.mesh.visible = true;
      } else {
        pk.mesh.rotation.y += dt * 2.4;
        pk.mesh.position.y = pk.y + Math.sin(this.elapsed * 3.5 + pk.x) * 0.28;
      }
    });

    if (this.phase === 'title') {
      const ang = this.elapsed * 0.11;
      this.camera.position.set(Math.cos(ang) * 218, 114, Math.sin(ang) * 218);
      this.camera.lookAt(0, 10, 0);
      return;
    }

    if (this.phase !== 'playing') return;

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
        soundEngine.playCountdownBeep(false);
      }
      if (this.countdownTimer <= 0) {
        soundEngine.playCountdownBeep(true);
        this.triggerCallout('LET THE CARNAGE BEGIN!', 'Use [E] Rockets, [Q] Traps, [C] Jump-Jets', 'gold');
      }
      this.updateCamera(dt);
      this.hudEmitAccum += dt;
      if (this.hudEmitAccum >= 0.05) {
        this.hudEmitAccum = 0;
        this.emitHud();
      }
      return;
    }

    this.racers.forEach((r) => this.updateRacer(r, dt));
    this.resolveCarToCarCollisions();
    this.updateChopper(dt);
    this.updateProjectiles(dt);
    this.updateTraps(dt);
    this.updateCamera(dt);

    // Billboard rival 3D HP bars toward camera
    this.racers.forEach((r) => {
      if (!r.isPlayer && r.rig.hpBarGroup.visible) {
        r.rig.hpBarGroup.lookAt(this.camera.position);
      }
    });

    const player = this.racers[0];
    if (player && player.finished) {
      const place = this.getRacerPlace(player);
      const prize = this.planet.prizeTable[place - 1] ?? 180;
      this.cash += prize;
      this.raceEarnings += prize;
      soundEngine.playFinishFanfare(place === 1);
      soundEngine.updateEngine(false, 0, false, false);
      soundEngine.updateChopperAudio(false, 999);
      this.setPhase('raceFinish');
      this.onPhaseRequest('raceFinish');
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
      r.rig.root.visible = false;
      if (r.respawnTimer <= 0) {
        const s = this.track.getSampleAtT(r.lastT);
        r.x = s.x;
        r.y = s.y + 1.2;
        r.z = s.z;
        r.vx = s.tx * 16;
        r.vy = 0;
        r.vz = s.tz * 16;
        r.heading = Math.atan2(s.tx, s.tz);
        r.hp = r.maxHp;
        r.rockets = r.maxRockets;
        r.mines = r.maxMines;
        r.shieldTimer = 2.4;
        r.rig.root.visible = true;
        r.rig.updateHpBar(1);
      }
      return;
    }

    if (r.shieldTimer > 0) {
      r.shieldTimer -= dt;
      r.rig.shieldBubble.visible = Math.sin(this.elapsed * 22) > 0;
    } else {
      r.rig.shieldBubble.visible = false;
    }

    if (r.rampCooldown > 0) r.rampCooldown -= dt;
    if (r.boostPadCooldown > 0) r.boostPadCooldown -= dt;
    if (r.spinTimer > 0) r.spinTimer -= dt;
    if (r.repulseTimer > 0) r.repulseTimer -= dt;
    if (r.fireCooldown > 0) r.fireCooldown -= dt;
    if (r.jumpJetTimer > 0) r.jumpJetTimer -= dt;
    if (r.wallHitCooldown > 0) r.wallHitCooldown -= dt;
    if (r.ramHitCooldown > 0) r.ramHitCooldown -= dt;
    if (r.damageFlashTimer > 0) r.damageFlashTimer = Math.max(0, r.damageFlashTimer - dt);

    let accelIn = 0;
    let steerIn = 0;
    let driftHeld = false;
    let boostHeld = false;

    const upg = this.saveState.upgrades;
    const maxSpeed = r.isPlayer
      ? r.spec.maxSpeed + (upg.engine - 1) * 3.8
      : r.spec.maxSpeed * r.aiSkill * 1.03;
    const baseAccel = r.isPlayer
      ? r.spec.accelForce + (upg.engine - 1) * 4.2
      : r.spec.accelForce * r.aiSkill;
    const turnRate = r.isPlayer
      ? r.spec.turnRate + (upg.tires - 1) * 0.16
      : r.spec.turnRate;

    // Recharge Jump-Jets
    const jumpRegen = r.isPlayer ? 36 + (upg.nitro - 1) * 8 : 30;
    r.jumpCharge = Math.min(100, r.jumpCharge + jumpRegen * dt);

    if (r.isPlayer) {
      accelIn =
        (this.keysHeld.has('KeyW') || this.keysHeld.has('ArrowUp') ? 1 : 0) -
        (this.keysHeld.has('KeyS') || this.keysHeld.has('ArrowDown') ? 1 : 0) || this.virtualThrottle;
      steerIn =
        (this.keysHeld.has('KeyA') || this.keysHeld.has('ArrowLeft') ? 1 : 0) -
        (this.keysHeld.has('KeyD') || this.keysHeld.has('ArrowRight') ? 1 : 0) || this.virtualSteer;
      driftHeld = this.keysHeld.has('Space') || this.virtualDrift;
      boostHeld = this.keysHeld.has('ShiftLeft') || this.keysHeld.has('ShiftRight');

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
          soundEngine.playJump();
        }
      }
    } else {
      const proj = this.track.projectPoint(r.x, r.z);
      const lookAheadT = (proj.t + 0.025) % 1;
      const targetSample = this.track.getSampleAtT(lookAheadT);
      const tx = targetSample.x + targetSample.nx * r.laneOffset;
      const tz = targetSample.z + targetSample.nz * r.laneOffset;

      const desiredHeading = Math.atan2(tx - r.x, tz - r.z);
      let diff = desiredHeading - r.heading;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      steerIn = THREE.MathUtils.clamp(diff * 2.4, -1, 1);
      accelIn = Math.abs(diff) > 0.85 ? 0.6 : 1.0;
      boostHeld = r.nitro > 45 && Math.abs(diff) < 0.22 && Math.random() < 0.03;

      r.aiFireCooldown -= dt;
      if (r.aiFireCooldown <= 0 && r.rockets > 0) {
        r.aiFireCooldown = 4.0 + Math.random() * 3.5;
        const fx = Math.sin(r.heading);
        const fz = Math.cos(r.heading);
        const hasTarget = this.racers.some((other) => {
          if (other.id === r.id || other.respawnTimer > 0) return false;
          const dx = other.x - r.x;
          const dz = other.z - r.z;
          const dist = Math.hypot(dx, dz);
          if (dist > 45 || dist < 5) return false;
          return (dx * fx + dz * fz) / dist > 0.84;
        });
        if (hasTarget) {
          r.rockets -= 1;
          this.fireFrontWeapon(r);
        }
      }

      r.aiMineCooldown -= dt;
      if (r.aiMineCooldown <= 0 && r.mines > 0) {
        r.aiMineCooldown = 7.0 + Math.random() * 5.0;
        r.mines -= 1;
        this.dropRearTrap(r);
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

    const steerFactor = Math.min(1, speed / 7.5);
    const revSign = forwardVel < -1.5 ? -1 : 1;
    const driftTurn = driftHeld && speed > 14 ? 1.26 : 1.0;
    if (!r.airborne && r.spinTimer <= 0 && r.repulseTimer <= 0) {
      r.heading += steerIn * turnRate * driftTurn * steerFactor * revSign * dt;
    }

    const nfx = Math.sin(r.heading);
    const nfz = Math.cos(r.heading);
    const nrx = Math.cos(r.heading);
    const nrz = -Math.sin(r.heading);

    // Nitro boost
    const boosting = boostHeld && r.nitro > 2 && accelIn > 0 && r.repulseTimer <= 0;
    r.isBoostingNow = boosting;
    if (r.isPlayer) {
      if (boosting && !this.wasPlayerBoosting) {
        soundEngine.playBoost();
      }
      this.wasPlayerBoosting = boosting;
    }
    if (boosting) {
      r.nitro = Math.max(0, r.nitro - (32 - (r.isPlayer ? (upg.nitro - 1) * 3 : 0)) * dt);
    } else {
      const regen = r.isPlayer ? 8 + (upg.nitro - 1) * 2.5 : 7;
      r.nitro = Math.min(100, r.nitro + (driftHeld && speed > 16 ? regen * 2.2 : regen) * dt);
    }

    // Progressive 4-Gear Acceleration Torque Curve + Slope Gravity
    const projBefore = this.track.projectPoint(r.x, r.z);
    const slopeGravity = -projBefore.sample.ty * 24; // uphill slows slightly, downhill speeds up!
    const speedRatio = Math.min(1, Math.max(0, forwardVel) / maxSpeed);
    const torqueCurve = speedRatio < 0.25 ? 1.18 : speedRatio < 0.6 ? 0.96 : speedRatio < 0.85 ? 0.78 : 0.58;

    const capSpeed = boosting ? maxSpeed * 1.28 : maxSpeed;
    let newForward = forwardVel;
    if (!r.airborne && r.repulseTimer <= 0) {
      if (accelIn > 0) {
        newForward += (baseAccel * torqueCurve * (boosting ? 1.65 : 1.0) + slopeGravity) * dt;
      } else if (accelIn < 0) {
        // Braking first, then smooth reverse
        const brakePower = forwardVel > 1 ? baseAccel * 1.7 : baseAccel * 0.68;
        newForward -= brakePower * dt;
      } else {
        newForward += slopeGravity * dt;
        newForward *= Math.exp(-1.55 * dt);
      }
    }
    newForward = THREE.MathUtils.clamp(newForward, -maxSpeed * 0.36, capSpeed);

    // Banking & Drift Grip
    const isDrifting = !r.airborne && driftHeld && speed > 16 && Math.abs(steerIn) > 0.1;
    const planetSlip = this.planet.id === 'drakonis' ? 0.8 : 1.0;
    const grip = isDrifting
      ? 2.3
      : (8.6 + (r.isPlayer ? (upg.tires - 1) * 0.75 : 0)) * planetSlip;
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

    // Project onto banked 3D track & Arcade Sliding + Bounce Barrier Collision (Zero Sticking)
    const proj = this.track.projectPoint(r.x, r.z);
    const maxLat = TRACK_HALF_WIDTH - 1.5;
    if (Math.abs(proj.lateral) > maxLat) {
      const sign = Math.sign(proj.lateral);
      // 1. Always eject car hitbox cleanly outside wall collider (+0.05 clearance)
      const clampedLat = (maxLat - 0.05) * sign;
      r.x = proj.sample.x + proj.sample.nx * clampedLat;
      r.z = proj.sample.z + proj.sample.nz * clampedLat;

      // Inward normal pointing away from barrier toward track center
      const wnx = -proj.sample.nx * sign;
      const wnz = -proj.sample.nz * sign;
      const wtx = proj.sample.tx;
      const wtz = proj.sample.tz;

      // 2. Decompose velocity into wall-normal & tangential components
      const vnIntoWall = -(r.vx * wnx + r.vz * wnz);
      const vTangent = r.vx * wtx + r.vz * wtz;

      if (vnIntoWall > 0.25) {
        const curSpeed = Math.hypot(r.vx, r.vz) || 1;
        const impactRatio = vnIntoWall / curSpeed; // ~0 glancing scrape, ~1 head-on slam

        if (impactRatio < 0.62) {
          // Glancing Side Scrape -> Smooth Arcade Wall Slide (~85% speed retained)
          const slideSpeed = vTangent * 0.85;
          const bounceOut = Math.max(2.4, vnIntoWall * 0.28);
          r.vx = wtx * slideSpeed + wnx * bounceOut;
          r.vz = wtz * slideSpeed + wnz * bounceOut;

          // Steer car heading smoothly toward slide tangent so nose doesn't snag
          const travelSign = vTangent >= 0 ? 1 : -1;
          const slideHeading = Math.atan2(wtx * travelSign, wtz * travelSign);
          let angleDiff = slideHeading - r.heading;
          while (angleDiff > Math.PI) angleDiff -= Math.PI * 2;
          while (angleDiff < -Math.PI) angleDiff += Math.PI * 2;
          r.heading += angleDiff * 0.25;

          r.bodyTiltVel += -sign * 4.2;
          if (vnIntoWall > 2.2) {
            this.spawnSparks(
              r.x - wnx * 1.15,
              r.y + 0.55,
              r.z - wnz * 1.15,
              -r.vx * 0.45 + wnx * 12,
              -r.vz * 0.45 + wnz * 12,
              6,
              0.85,
            );
            if (r.isPlayer && r.wallHitCooldown <= 0) {
              soundEngine.playGuardrailHit(Math.min(0.65, vnIntoWall / 24));
              this.shakeIntensity = Math.max(this.shakeIntensity, 0.14);
              r.wallHitCooldown = 0.2;
            }
          }
        } else {
          // Head-On / Heavy Blunt Impact -> Elastic Rebound (~50-60% speed loss + 15-30 deg yaw kick)
          const bounciness = 0.44;
          const bounceOut = Math.max(7.5, vnIntoWall * bounciness);
          const keptTang = vTangent * 0.44;
          r.vx = wtx * keptTang + wnx * bounceOut;
          r.vz = wtz * keptTang + wnz * bounceOut;

          // Kick car yaw 15-30 degrees back toward track interior
          const yawKick = (0.28 + Math.random() * 0.22) * (vTangent >= 0 ? -sign : sign);
          r.heading += yawKick;
          r.bodyTiltVel += -sign * 10.5;

          this.spawnSparks(
            r.x - wnx * 1.15,
            r.y + 0.65,
            r.z - wnz * 1.15,
            wnx * 16 - r.vx * 0.3,
            wnz * 16 - r.vz * 0.3,
            14,
            1.2,
          );

          if (r.isPlayer) {
            soundEngine.playGuardrailHit(Math.min(1, vnIntoWall / 22));
            this.shakeIntensity = Math.max(this.shakeIntensity, Math.min(0.75, 0.24 + vnIntoWall / 45));
          }

          if (vnIntoWall > 15 && r.wallHitCooldown <= 0 && r.shieldTimer <= 0) {
            const wallDmg = Math.min(16, Math.round((vnIntoWall - 13) * 0.38));
            if (wallDmg > 0) {
              r.hp = Math.max(1, r.hp - wallDmg);
              r.rig.updateHpBar(r.hp / r.maxHp);
              r.damageFlashTimer = 0.22;
              r.damageFlashRed = true;
              r.wallHitCooldown = 0.45;
            }
          }
        }
      }
    }

    // Wrong-way check
    const flowDot = (nfx * proj.sample.tx + nfz * proj.sample.tz);
    r.wrongWay = r.isPlayer && flowDot < -0.35 && speed > 5;

    // Exact banked road height beneath car
    const clampedLatNow = THREE.MathUtils.clamp(proj.lateral, -TRACK_HALF_WIDTH, TRACK_HALF_WIDTH);
    const roadSurfaceY = proj.sample.y + Math.sin(proj.sample.bankAngle) * clampedLatNow;
    const groundY = roadSurfaceY + r.spec.hoverHeight;

    if (r.y > groundY + 0.25 || r.vy > 0.5) {
      r.airborne = true;
      r.vy -= 30 * dt;
      r.y += r.vy * dt;
      if (r.y <= groundY) {
        r.y = groundY;
        if (r.vy < -5.5 && r.isPlayer) {
          soundEngine.playLand(-r.vy);
          this.shakeIntensity = Math.max(this.shakeIntensity, 0.35);
        }
        r.vy = 0;
        r.airborne = false;
      }
    } else {
      r.y = groundY;
      r.vy = 0;
      r.airborne = false;
    }

    // Jump Ramps
    if (r.rampCooldown <= 0 && !r.airborne && speed > 18) {
      for (let i = 0; i < this.track.ramps.length; i++) {
        const ramp = this.track.ramps[i];
        if (Math.hypot(r.x - ramp.x, r.z - ramp.z) < 5.4 && Math.abs(r.y - ramp.y) < 3.6) {
          r.rampCooldown = 1.1;
          r.vy = 16.5 + speed * 0.17;
          r.vx += ramp.tx * 10;
          r.vz += ramp.tz * 10;
          r.airborne = true;
          if (r.isPlayer) {
            soundEngine.playJump();
            this.cash += 35;
            this.raceEarnings += 35;
            this.addStrikePoints(20);
            this.triggerCallout('AIRBORNE! +$35', 'Mega ramp launch', 'cyan');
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
            soundEngine.playBoost();
            this.addStrikePoints(10);
            this.shakeIntensity = Math.max(this.shakeIntensity, 0.25);
          }
          break;
        }
      }
    }

    // Repulsor Knockback Strips (knocks careless cars back several meters!)
    if (!r.airborne && r.repulseTimer <= 0 && r.shieldTimer <= 0) {
      for (let i = 0; i < this.track.repulsorStrips.length; i++) {
        const rs = this.track.repulsorStrips[i];
        if (Math.hypot(r.x - rs.x, r.z - rs.z) < 3.6 && Math.abs(r.y - rs.y) < 3.2) {
          r.repulseTimer = 0.55;
          r.vx = -rs.tx * 36;
          r.vz = -rs.tz * 36;
          r.vy = 6.2;
          r.airborne = true;
          if (r.isPlayer) {
            soundEngine.playRepulsor();
            this.shakeIntensity = 0.72;
            this.triggerCallout('REPULSOR BLAST!', 'Knocked backwards!', 'red');
          }
          break;
        }
      }
    }

    // Oil Slicks (hovercraft Air Blade glides over oil!)
    if (!r.airborne && r.spinTimer <= 0 && r.shieldTimer <= 0 && r.spec.hoverHeight === 0) {
      for (let i = 0; i < this.track.hazards.length; i++) {
        const h = this.track.hazards[i];
        if (Math.hypot(r.x - h.x, r.z - h.z) < 2.8 && Math.abs(r.y - h.y) < 3.0) {
          r.spinTimer = 0.65;
          r.vx *= 0.62;
          r.vz *= 0.62;
          if (r.isPlayer) {
            soundEngine.playOilSlip();
            this.triggerCallout('OIL SLICK!', 'Spinout!', 'red');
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
          if (r.isPlayer) {
            soundEngine.playPickup('ammo');
            this.addStrikePoints(14);
            this.triggerCallout('WEAPONS RELOADED', '+3 Front · +2 Rear Traps', 'gold');
          }
        } else if (pk.kind === 'repair') {
          r.hp = Math.min(r.maxHp, r.hp + 45);
          r.rig.updateHpBar(r.hp / r.maxHp);
          if (r.isPlayer) {
            soundEngine.playPickup('repair');
            this.addStrikePoints(14);
            this.triggerCallout('ARMOR RESTORED', '+45 Hull HP', 'emerald');
          }
        } else {
          if (r.isPlayer) {
            this.cash += 120;
            this.raceEarnings += 120;
            soundEngine.playPickup('cash');
            this.addStrikePoints(16);
            this.triggerCallout('CASH CRATE +$120', 'Track bonus collected', 'gold');
          }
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
      if (r.isPlayer && r.lap <= this.planet.laps) {
        soundEngine.playPickup('lap', r.lap === this.planet.laps);
        this.addStrikePoints(22);
        this.triggerCallout(
          r.lap === this.planet.laps ? 'FINAL LAP!' : `LAP ${r.lap} / ${this.planet.laps}`,
          undefined,
          'gold',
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

    // Visual Pitch, Bank Roll, Wheels, Thrusters
    const targetPitch = r.airborne
      ? THREE.MathUtils.clamp(-r.vy * 0.032, -0.42, 0.36)
      : -Math.asin(THREE.MathUtils.clamp(proj.sample.ty, -0.55, 0.55));
    r.pitch = THREE.MathUtils.damp(r.pitch, targetPitch, 10, dt);

    const targetBank = r.airborne ? 0 : proj.sample.bankAngle;
    r.bankRoll = THREE.MathUtils.damp(r.bankRoll, targetBank, 9, dt);

    const bob = r.spec.hoverHeight > 0 ? Math.sin(this.elapsed * 6 + r.x) * 0.12 : 0;
    r.rig.root.position.set(r.x, r.y + bob, r.z);
    r.rig.root.rotation.y = r.heading;

    const turnLean = THREE.MathUtils.clamp(-newLateral * 0.012, -0.16, 0.16);
    // Spring-damped collision suspension roll (bodyTilt)
    r.bodyTiltVel += (-r.bodyTilt * 115 - r.bodyTiltVel * 11) * dt;
    r.bodyTilt = THREE.MathUtils.clamp(r.bodyTilt + r.bodyTiltVel * dt, -0.34, 0.34);

    r.rig.bodyGroup.rotation.x = r.pitch;
    r.rig.bodyGroup.rotation.z = -r.bankRoll + turnLean + r.bodyTilt;
    r.rig.setDamageFlash(r.damageFlashTimer / 0.22, r.damageFlashRed);

    r.steerAngle = THREE.MathUtils.damp(r.steerAngle, steerIn * 0.45, 12, dt);
    r.rig.frontWheels.forEach((fw) => {
      fw.rotation.y = r.steerAngle;
    });
    r.wheelSpin += newForward * dt * 1.8;
    r.rig.allWheelSpinners.forEach((w) => {
      w.rotation.x = r.wheelSpin;
    });

    r.rig.nitroFlames.forEach((fl) => {
      fl.visible = boosting;
      if (boosting) fl.scale.set(1, 1, 0.8 + Math.random() * 0.65);
    });
    r.rig.jumpJets.forEach((jet) => {
      jet.visible = r.jumpJetTimer > 0;
    });

    if (boosting && Math.random() < 0.88) {
      const hSin = Math.sin(r.heading);
      const hCos = Math.cos(r.heading);
      const isPlasma = r.spec.id === 'air_blade';
      const isVerticalStack = r.spec.id === 'battle_trak';
      for (let ei = 0; ei < r.rig.exhaustOffsets.length; ei++) {
        const off = r.rig.exhaustOffsets[ei];
        const px = r.x + hCos * off.x + hSin * off.z;
        const py = r.y + off.y;
        const pz = r.z - hSin * off.x + hCos * off.z;
        this.spawnParticle(
          px + (Math.random() - 0.5) * 0.14,
          py + (Math.random() - 0.5) * 0.14,
          pz + (Math.random() - 0.5) * 0.14,
          -hSin * (isVerticalStack ? 4 : 13) + (Math.random() - 0.5) * 2.5,
          isVerticalStack ? 8 + Math.random() * 4 : 1.2 + Math.random() * 2.2,
          -hCos * (isVerticalStack ? 4 : 13) + (Math.random() - 0.5) * 2.5,
          0.26 + Math.random() * 0.14,
          isPlasma ? 0.25 : 1.0,
          isPlasma ? 0.78 : 0.45 + Math.random() * 0.45,
          isPlasma ? 1.0 : 0.12,
        );
      }
    }

    if (isDrifting && Math.random() < 0.78) {
      const c = this.planet.id === 'drakonis' ? 0.92 : this.planet.id === 'chem_vi' ? 0.85 : 0.7;
      this.spawnParticle(
        r.x - nfx * 1.6 + (Math.random() - 0.5) * 1.4,
        r.y + 0.35,
        r.z - nfz * 1.6 + (Math.random() - 0.5) * 1.4,
        -nfx * 4 + (Math.random() - 0.5) * 3,
        2.5 + Math.random() * 2,
        -nfz * 4 + (Math.random() - 0.5) * 3,
        0.45,
        c,
        c * 0.88,
        c * 0.78,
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

    if (r.isPlayer) {
      if (isDrifting) {
        this.addStrikePoints(14 * dt);
      }
      const { gear, rpmRatio } = this.computeGearRpm(speed, capSpeed);
      if (gear > this.lastPlayerGear && speed > 14) {
        soundEngine.playGearShift();
      }
      this.lastPlayerGear = gear;
      soundEngine.updateEngine(true, rpmRatio, boosting, r.airborne, isDrifting);
    }
  }

  private computeGearRpm(speed: number, capSpeed: number): { gear: number; rpmRatio: number } {
    const ratio = Math.min(1, speed / Math.max(1, capSpeed));
    if (ratio < 0.25) return { gear: 1, rpmRatio: 0.25 + (ratio / 0.25) * 0.75 };
    if (ratio < 0.52) return { gear: 2, rpmRatio: 0.35 + ((ratio - 0.25) / 0.27) * 0.65 };
    if (ratio < 0.78) return { gear: 3, rpmRatio: 0.4 + ((ratio - 0.52) / 0.26) * 0.6 };
    return { gear: 4, rpmRatio: 0.45 + ((ratio - 0.78) / 0.22) * 0.55 };
  }

  private fireFrontWeapon(r: RacerState): void {
    const fwSpec = FRONT_WEAPONS.find((w) => w.id === r.frontWeapon) ?? FRONT_WEAPONS[0];
    const dmgBonus = r.isPlayer ? (this.saveState.upgrades.weapons - 1) * 5 : 0;

    const angles =
      fwSpec.id === 'scatter'
        ? [-0.14, 0, 0.14]
        : fwSpec.id === 'plasma'
        ? [-0.02, 0.02]
        : [0];

    angles.forEach((angOffset, idx) => {
      const shotHeading = r.heading + angOffset;
      const fx = Math.sin(shotHeading);
      const fz = Math.cos(shotHeading);
      const rx = Math.cos(shotHeading);
      const rz = -Math.sin(shotHeading);

      const lateralSpread = fwSpec.id === 'plasma' ? (idx === 0 ? -0.7 : 0.7) : 0;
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
      });
    });

    if (r.isPlayer) soundEngine.playWeaponFire(fwSpec.id);
  }

  private dropRearTrap(r: RacerState): void {
    const fx = Math.sin(r.heading);
    const fz = Math.cos(r.heading);
    const mx = r.x - fx * 2.9;
    const mz = r.z - fz * 2.9;

    // Snap target ground height directly onto the banked track surface so traps NEVER float in midair!
    const proj = this.track.projectPoint(mx, mz);
    const clampedLat = THREE.MathUtils.clamp(proj.lateral, -TRACK_HALF_WIDTH + 0.6, TRACK_HALF_WIDTH - 0.6);
    const groundY = proj.sample.y + Math.sin(proj.sample.bankAngle) * clampedLat;

    const mesh = buildTrapMesh(r.rearWeapon);
    const startY = Math.max(groundY, r.y);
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
      armTimer: 0.45,
      life: 20,
    });
    if (r.isPlayer) soundEngine.playTrapDrop();
  }

  private updateProjectiles(dt: number): void {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.life -= dt;

      if (p.homing) {
        let bestTarget: RacerState | null = null;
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

        if (bestTarget) {
          const dx = bestTarget.x - p.x;
          const dz = bestTarget.z - p.z;
          const dist = Math.hypot(dx, dz) || 1;
          p.vx = THREE.MathUtils.lerp(p.vx, (dx / dist) * pSpeed, 6.8 * dt);
          p.vz = THREE.MathUtils.lerp(p.vz, (dz / dist) * pSpeed, 6.8 * dt);
          p.mesh.rotation.y = Math.atan2(p.vx, p.vz);
        }
      }

      p.x += p.vx * dt;
      p.z += p.vz * dt;
      const proj = this.track.projectPoint(p.x, p.z);
      const pLat = THREE.MathUtils.clamp(proj.lateral, -TRACK_HALF_WIDTH, TRACK_HALF_WIDTH);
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

      if (Math.random() < 0.72) {
        this.spawnParticle(
          p.x,
          p.y,
          p.z,
          0,
          1.4,
          0,
          0.22,
          p.kind === 'plasma' ? 0.25 : 1.0,
          p.kind === 'plasma' ? 0.8 : 0.7,
          p.kind === 'plasma' ? 1.0 : 0.22,
        );
      }

      let hit = false;
      for (const r of this.racers) {
        if (r.id === p.ownerId || r.respawnTimer > 0 || r.shieldTimer > 0) continue;
        const hitRadius = p.aerial ? 3.3 : 2.8;
        if (Math.hypot(r.x - p.x, r.z - p.z) < hitRadius && Math.abs(r.y + 0.9 - p.y) < 3.0) {
          hit = true;
          this.applyDamage(r, p.damage, p.ownerId, p.vx * 0.2, p.vz * 0.2, false);
          break;
        }
      }

      if (hit || groundImpact || p.life <= 0) {
        if (hit || groundImpact) this.spawnExplosion(p.x, p.y, p.z, 26);
        this.scene.remove(p.mesh);
        this.projectiles.splice(i, 1);
      }
    }
  }

  private addStrikePoints(pts: number): void {
    if (this.strikePoints >= 100) return;
    this.strikePoints = Math.min(100, this.strikePoints + pts);
    if (this.strikePoints >= 100 && !this.chopperReadyNotified) {
      this.chopperReadyNotified = true;
      soundEngine.playChopperLock(true);
      this.triggerCallout('GUNSHIP READY! [R]', 'Press [R] to call Attack Chopper on leader', 'gold');
    }
  }

  private spawnChopper(friendly: boolean, target: RacerState): void {
    this.clearActiveChopper();
    const rig = buildAttackChopper(friendly);
    const entryAngle = Math.atan2(target.x, target.z) + 0.75;
    const startX = target.x + Math.cos(entryAngle) * 85;
    const startY = target.y + 42;
    const startZ = target.z + Math.sin(entryAngle) * 85;

    rig.root.position.set(startX, startY, startZ);
    this.scene.add(rig.root);

    this.activeChopper = {
      rig,
      friendly,
      targetId: target.id,
      phase: 'approach',
      phaseTimer: 1.35,
      orbitAngle: entryAngle,
      shotsRemaining: 3,
      shotTimer: 0,
      muzzleTimer: 0,
      x: startX,
      y: startY,
      z: startZ,
      yaw: Math.atan2(target.x - startX, target.z - startZ),
      retreatDirX: Math.cos(entryAngle + 1.2),
      retreatDirZ: Math.sin(entryAngle + 1.2),
    };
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
          this.spawnChopper(false, player);
          soundEngine.playChopperLock(false);
          this.triggerCallout('BOUNTY CHOPPER INBOUND!', 'Circling you — weave or boost to evade!', 'red');
        }
      }
    }

    const ch = this.activeChopper;
    if (!ch) {
      soundEngine.updateChopperAudio(false, 999);
      return;
    }

    ch.rig.mainRotor.rotation.y += dt * 28;
    ch.rig.tailRotor.rotation.x += dt * 36;
    if (ch.muzzleTimer > 0) {
      ch.muzzleTimer -= dt;
      if (ch.muzzleTimer <= 0) ch.rig.muzzleFlash.visible = false;
    }

    const target = this.racers.find((r) => r.id === ch.targetId);
    ch.phaseTimer -= dt;

    if (ch.phase === 'approach') {
      if (!target || target.respawnTimer > 0) {
        ch.phase = 'retreat';
        ch.phaseTimer = 1.5;
      } else {
        const destX = target.x + Math.cos(ch.orbitAngle) * 14;
        const destY = target.y + 12.5;
        const destZ = target.z + Math.sin(ch.orbitAngle) * 14;
        const lerpK = 1 - Math.exp(-3.6 * dt);
        ch.x = THREE.MathUtils.lerp(ch.x, destX, lerpK);
        ch.y = THREE.MathUtils.lerp(ch.y, destY, lerpK);
        ch.z = THREE.MathUtils.lerp(ch.z, destZ, lerpK);

        const desiredYaw = Math.atan2(target.x - ch.x, target.z - ch.z);
        ch.yaw = desiredYaw;
        ch.rig.bodyGroup.rotation.x = 0.18;
        ch.rig.bodyGroup.rotation.z = 0;
        ch.rig.laserBeam.visible = false;

        if (ch.phaseTimer <= 0) {
          ch.phase = 'orbit';
          ch.phaseTimer = 2.6;
          soundEngine.playChopperLock(ch.friendly);
        }
      }
    } else if (ch.phase === 'orbit') {
      if (!target || target.respawnTimer > 0) {
        ch.phase = 'retreat';
        ch.phaseTimer = 1.5;
      } else {
        ch.orbitAngle += dt * 1.95;
        const destX = target.x + Math.cos(ch.orbitAngle) * 13.5;
        const destY = target.y + 11.5;
        const destZ = target.z + Math.sin(ch.orbitAngle) * 13.5;
        const lerpK = 1 - Math.exp(-7.5 * dt);
        ch.x = THREE.MathUtils.lerp(ch.x, destX, lerpK);
        ch.y = THREE.MathUtils.lerp(ch.y, destY, lerpK);
        ch.z = THREE.MathUtils.lerp(ch.z, destZ, lerpK);

        ch.yaw = Math.atan2(target.x - ch.x, target.z - ch.z);
        ch.rig.bodyGroup.rotation.x = 0.1;
        ch.rig.bodyGroup.rotation.z = -0.2;
        ch.rig.laserBeam.visible = ch.phaseTimer > 0.35 || Math.sin(this.elapsed * 32) > 0;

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
        ch.orbitAngle += dt * 1.45;
        const destX = target.x + Math.cos(ch.orbitAngle) * 13.5;
        const destY = target.y + 11.5;
        const destZ = target.z + Math.sin(ch.orbitAngle) * 13.5;
        const lerpK = 1 - Math.exp(-7.5 * dt);
        ch.x = THREE.MathUtils.lerp(ch.x, destX, lerpK);
        ch.y = THREE.MathUtils.lerp(ch.y, destY, lerpK);
        ch.z = THREE.MathUtils.lerp(ch.z, destZ, lerpK);
        ch.yaw = Math.atan2(target.x - ch.x, target.z - ch.z);
        ch.rig.laserBeam.visible = Math.sin(this.elapsed * 36) > 0;

        ch.shotTimer -= dt;
        if (ch.shotTimer <= 0 && ch.shotsRemaining > 0) {
          ch.shotsRemaining -= 1;
          ch.shotTimer = 0.36;
          ch.muzzleTimer = 0.1;
          ch.rig.muzzleFlash.visible = true;
          soundEngine.playChopperCannon();

          // Slight predictive lead — dodgeable by sharp evasive steering/boost!
          const aimX = target.x + target.vx * 0.15;
          const aimY = target.y + 0.7;
          const aimZ = target.z + target.vz * 0.15;
          const dx = aimX - ch.x;
          const dy = aimY - (ch.y - 0.4);
          const dz = aimZ - ch.z;
          const len = Math.hypot(dx, dy, dz) || 1;
          const projSpeed = 76;

          const mesh = buildProjectileMesh('scatter');
          mesh.position.set(ch.x, ch.y - 0.4, ch.z);
          mesh.lookAt(aimX, aimY, aimZ);
          this.scene.add(mesh);

          this.projectiles.push({
            mesh,
            ownerId: ch.friendly ? 'player' : 'bounty_chopper',
            kind: 'scatter',
            homing: false,
            aerial: true,
            x: ch.x,
            y: ch.y - 0.4,
            z: ch.z,
            vx: (dx / len) * projSpeed,
            vy: (dy / len) * projSpeed,
            vz: (dz / len) * projSpeed,
            damage: ch.friendly ? 28 : 18,
            life: 1.5,
          });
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
      ch.rig.laserBeam.visible = false;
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
    if (ch.rig.laserBeam.visible && target) {
      ch.rig.root.updateMatrixWorld(true);
      const distToTarget = Math.hypot(target.x - ch.x, target.y + 0.8 - (ch.y - 0.35), target.z - ch.z);
      ch.rig.laserBeam.scale.set(1, 1, Math.max(2, distToTarget - 2.2));
      ch.rig.laserBeam.lookAt(target.x, target.y + 0.8, target.z);
    }
    const distFromPlayer = Math.hypot(ch.x - player.x, ch.z - player.z);
    soundEngine.updateChopperAudio(true, distFromPlayer);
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
        for (const r of this.racers) {
          if (r.respawnTimer > 0 || r.shieldTimer > 0 || r.airborne) continue;
          if (r.id === tr.ownerId && tr.life > 18.0) continue;
          if (Math.hypot(r.x - tr.x, r.z - tr.z) < 2.7) {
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
            break;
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

    if (target.isPlayer || attackerId === 'player') {
      soundEngine.playArmorHit(heavyLaunch || amount >= 35);
      this.shakeIntensity = Math.max(this.shakeIntensity, 0.78);
      this.hitstopTimer = 0.04;
    }

    if (target.hp <= 0) {
      target.respawnTimer = 3.2; // significant time penalty on track!
      this.spawnExplosion(target.x, target.y, target.z, 40, 1.35);

      if (attackerId === 'player' && !target.isPlayer) {
        this.takedowns += 1;
        this.cash += 180;
        this.raceEarnings += 180;
        this.addStrikePoints(42);
        this.triggerCallout(`${target.name.toUpperCase()} WIPED OUT! +$180`, 'Rival delayed 3s', 'gold');
      } else if (target.isPlayer) {
        this.triggerCallout('VEHICLE DESTROYED!', 'Pit drop respawning...', 'red');
      }
    } else if (attackerId === 'player' && !target.isPlayer) {
      this.cash += 40;
      this.raceEarnings += 40;
      this.addStrikePoints(22);
      this.triggerCallout('DIRECT HIT! +$40', `${target.name} HP: ${Math.round(target.hp)}`, 'cyan');
    }
  }

  private resolveCarToCarCollisions(): void {
    const minSep = 3.1;
    for (let i = 0; i < this.racers.length; i++) {
      const a = this.racers[i];
      if (a.respawnTimer > 0) continue;
      for (let j = i + 1; j < this.racers.length; j++) {
        const b = this.racers[j];
        if (b.respawnTimer > 0) continue;
        if (Math.abs(a.y - b.y) > 2.4) continue;
        const dx = b.x - a.x;
        const dz = b.z - a.z;
        const dist = Math.hypot(dx, dz);
        if (dist < minSep && dist > 0.001) {
          const nx = dx / dist;
          const nz = dz / dist;
          const push = (minSep - dist) * 0.55 + 0.04;
          a.x -= nx * push;
          a.z -= nz * push;
          b.x += nx * push;
          b.z += nz * push;

          const relVx = b.vx - a.vx;
          const relVz = b.vz - a.vz;
          const sepVel = relVx * nx + relVz * nz;
          if (sepVel < 0) {
            const closing = -sepVel;
            const aPush = a.vx * nx + a.vz * nz;
            const bPush = -(b.vx * nx + b.vz * nz);
            const aNitroRam = a.isBoostingNow && aPush > 8;
            const bNitroRam = b.isBoostingNow && bPush > 8;

            const baseImpulse = Math.max(4.5, closing * 0.92);
            const aMult = bNitroRam ? 2.0 : 1.0;
            const bMult = aNitroRam ? 2.0 : 1.0;

            a.vx -= nx * baseImpulse * aMult;
            a.vz -= nz * baseImpulse * aMult;
            b.vx += nx * baseImpulse * bMult;
            b.vz += nz * baseImpulse * bMult;

            // Suspension roll shock + sparks at contact midpoint
            const rollSign = Math.sin(a.heading) * nz - Math.cos(a.heading) * nx >= 0 ? 1 : -1;
            a.bodyTiltVel += rollSign * Math.min(9, 2.5 + closing * 0.28);
            b.bodyTiltVel -= rollSign * Math.min(9, 2.5 + closing * 0.28);

            if (closing > 6 || aNitroRam || bNitroRam) {
              this.spawnSparks(
                (a.x + b.x) * 0.5,
                (a.y + b.y) * 0.5 + 0.7,
                (a.z + b.z) * 0.5,
                nx * (aNitroRam ? 14 : -10),
                nz * (aNitroRam ? 14 : -10),
                aNitroRam || bNitroRam ? 14 : 8,
                1.1,
              );
            }

            // Nitro Ramming Damage + Hull Flash
            if (aNitroRam && b.ramHitCooldown <= 0 && b.shieldTimer <= 0) {
              const ramDmg = a.spec.id === 'battle_trak' || a.spec.id === 'havoc_titan' ? 18 : 12;
              b.ramHitCooldown = 0.55;
              b.damageFlashTimer = 0.24;
              b.damageFlashRed = true;
              this.applyDamage(b, ramDmg, a.id, nx * 10, nz * 10, false);
              if (a.isPlayer) {
                this.addStrikePoints(12);
                this.triggerCallout('NITRO RAM!', `Slammed ${b.name}!`, 'gold');
              }
            }
            if (bNitroRam && a.ramHitCooldown <= 0 && a.shieldTimer <= 0) {
              const ramDmg = b.spec.id === 'battle_trak' || b.spec.id === 'havoc_titan' ? 18 : 12;
              a.ramHitCooldown = 0.55;
              a.damageFlashTimer = 0.24;
              a.damageFlashRed = true;
              this.applyDamage(a, ramDmg, b.id, -nx * 10, -nz * 10, false);
            }

            if (a.isPlayer || b.isPlayer) {
              if (closing > 1.8) {
                soundEngine.playCarCollision(Math.min(1, closing / 20));
              }
              this.shakeIntensity = Math.max(
                this.shakeIntensity,
                aNitroRam || bNitroRam ? 0.55 : Math.min(0.42, 0.16 + closing * 0.015),
              );
            }
          }
        }
      }
    }
  }

  private snapCameraToPlayer(): void {
    const player = this.racers[0];
    if (!player) return;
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

  private updateCamera(dt: number): void {
    const player = this.racers[0];
    if (!player) return;

    const speed = Math.hypot(player.vx, player.vz);
    const leadX = player.vx * 0.26;
    const leadZ = player.vz * 0.26;

    _camLook.set(player.x + leadX, player.y + 1.4, player.z + leadZ);
    const speedPull = (speed / 72) * 10;
    const baseCamX = player.x + leadX + 38 + speedPull;
    const baseCamZ = player.z + leadZ + 38 + speedPull;
    const baseCamY = player.y + 44 + speedPull * 0.7;

    // Prevent steep terrain ridges from obstructing the camera lens or sightline midpoint
    const camFloor = this.track.getTerrainHeightAt(baseCamX, baseCamZ);
    const midFloor = this.track.getTerrainHeightAt((baseCamX + player.x) * 0.5, (baseCamZ + player.z) * 0.5);
    const minSightY = Math.max(camFloor + 12, midFloor * 2 - (player.y + 1.4) + 12);
    const clearedY = Math.min(baseCamY + 26, Math.max(baseCamY, minSightY));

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

    const targetFov = 34 + (speed / 70) * 5.0 + (player.airborne ? 2.5 : 0);
    this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, 6, dt);
    this.camera.updateProjectionMatrix();
    this.camera.lookAt(_camLook);

    this.updateOccluders(dt);

    _sunTarget.set(player.x, player.y, player.z);
    this.sunLight.position.set(player.x + 55, player.y + 85, player.z + 45);
    this.sunLight.target.position.copy(_sunTarget);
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
    const capSpeed = player.spec.maxSpeed + (this.saveState.upgrades.engine - 1) * 3.8;
    const { gear, rpmRatio } = this.computeGearRpm(speed, capSpeed);

    const fwSpec = FRONT_WEAPONS.find((w) => w.id === player.frontWeapon) ?? FRONT_WEAPONS[0];
    const rwSpec = REAR_WEAPONS.find((w) => w.id === player.rearWeapon) ?? REAR_WEAPONS[0];

    const dots: MinimapDot[] = this.racers.map((r) => {
      const m = this.track.worldToMinimap(r.x, r.z);
      return {
        x: m.x,
        y: m.y,
        isPlayer: r.isPlayer,
        color: r.isPlayer ? '#facc15' : '#ef4444',
      };
    });

    this.onHudUpdate({
      phase: this.phase,
      planetId: this.planet.id,
      planetName: this.planet.name,
      place,
      totalRacers: this.racers.length,
      lap: Math.min(this.planet.laps, Math.max(1, player.lap)),
      totalLaps: this.planet.laps,
      countdown: this.countdownTimer > 0 ? Math.ceil(this.countdownTimer) : -1,
      cash: Math.round(this.cash),
      raceEarnings: Math.round(this.raceEarnings),
      speedKmh,
      gear,
      rpmRatio,
      hp: Math.round(player.hp),
      maxHp: player.maxHp,
      nitro: Math.round(player.nitro),
      jumpCharge: Math.round(player.jumpCharge),
      rockets: player.rockets,
      maxRockets: player.maxRockets,
      mines: player.mines,
      maxMines: player.maxMines,
      frontWeaponName: fwSpec.name,
      rearWeaponName: rwSpec.name,
      isDrifting: this.keysHeld.has('Space') && speedKmh > 45,
      isBoosting: this.keysHeld.has('ShiftLeft') && player.nitro > 4,
      isAirborne: player.airborne,
      wrongWay: player.wrongWay,
      takedowns: this.takedowns,
      strikePoints: Math.round(this.strikePoints),
      chopperReady: this.strikePoints >= 100 && !this.activeChopper,
      chopperActive: this.activeChopper
        ? this.activeChopper.friendly
          ? 'allied'
          : 'hostile'
        : 'none',
      musicTrackIdx: soundEngine.getCurrentTrackIdx(),
      minimapPath: this.track.minimapPath,
      minimapDots: dots,
      callout: this.callout,
      standings: sorted.map((r, idx) => ({
        name: r.name,
        isPlayer: r.isPlayer,
        place: idx + 1,
        vehicle: r.spec.name,
        hp: Math.round(r.hp),
        maxHp: r.maxHp,
        respawning: r.respawnTimer > 0,
      })),
    });
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);

    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('blur', this.handleBlur);

    soundEngine.stopMusic();
    soundEngine.updateEngine(false, 0, false, false);
    this.clearTrackEntities();
    this.textures.dispose();
    this.particleGeo.dispose();

    this.scene.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const m = obj as THREE.Mesh;
        m.geometry?.dispose();
        if (Array.isArray(m.material)) m.material.forEach((mat) => mat.dispose());
        else m.material?.dispose();
      }
    });

    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
