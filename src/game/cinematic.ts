import * as THREE from 'three';

export type CinematicMode =
  | 'threat_intro'
  | 'threat_chase'
  | 'allied_strike'
  | 'impact_explosion'
  | 'abyss_fall'
  | 'wrecked'
  | 'victory'
  | 'artillery_deploy'
  | 'route_changer'
  | 'chopper_takedown';
export type CinematicTone = 'amber' | 'red' | 'cyan';

export interface CinematicTargetCar {
  x: number;
  y: number;
  z: number;
  heading: number;
}

const _desiredCam = new THREE.Vector3();
const _desiredLook = new THREE.Vector3();
const _threatPos = new THREE.Vector3();
const _dirToTarget = new THREE.Vector3();
const _sideVec = new THREE.Vector3();

export class CinematicDirector {
  public isActive = false;
  public showLetterbox = false;
  public mode: CinematicMode | null = null;
  public caption = '';
  public tone: CinematicTone = 'amber';
  public timeScale = 1.0;

  private camera: THREE.PerspectiveCamera;
  private getPlayer: () => CinematicTargetCar | null;
  private getTerrainHeight: (x: number, z: number) => number;

  private timer = 0;
  private duration = 0;
  private threatObject: THREE.Object3D | null = null;
  private getThreatAimTarget: (() => CinematicTargetCar | null) | null = null;
  private wreckPos = new THREE.Vector3();
  private wreckOrbitStart = 0;
  private artilleryRoadDir = new THREE.Vector3(0, 0, 1);
  public isMajorCollapse = false;
  private majorCollapseStartCam = new THREE.Vector3();
  private majorCollapseSide: -1 | 1 = 1;
  private majorCollapseHeight = 28;
  private majorCollapseChopperPos = new THREE.Vector3();
  private majorCollapseHasChopper = false;
  private victoryCaptions: [string, string, string] = ['', '', ''];
  private victoryCutIdx = -1;
  private onComplete: (() => void) | null = null;
  private onStateChange: (() => void) | null = null;

  constructor(
    camera: THREE.PerspectiveCamera,
    getPlayer: () => CinematicTargetCar | null,
    getTerrainHeight: (x: number, z: number) => number,
    onStateChange?: () => void,
  ) {
    this.camera = camera;
    this.getPlayer = getPlayer;
    this.getTerrainHeight = getTerrainHeight;
    this.onStateChange = onStateChange ?? null;
  }

  public playThreatIntro(
    threatMesh: THREE.Object3D,
    caption: string,
    tone: CinematicTone = 'amber',
    getAimTarget?: (() => CinematicTargetCar | null) | null,
    onComplete?: (() => void) | null,
    durationOverride?: number,
    timeScaleOverride?: number,
  ): void {
    const dur = durationOverride ?? 1.8;
    this.isActive = true;
    this.showLetterbox = true;
    this.mode = 'threat_intro';
    this.threatObject = threatMesh;
    this.getThreatAimTarget = getAimTarget ?? null;
    this.caption = caption;
    this.tone = tone;
    this.timer = dur;
    this.duration = dur;
    this.timeScale = timeScaleOverride ?? 0.35;
    this.onComplete = onComplete ?? null;
    this.onStateChange?.();
  }

  public playClassicThreatLetterbox(
    caption: string,
    tone: CinematicTone = 'amber',
    onComplete?: (() => void) | null,
    durationOverride?: number,
    timeScaleOverride?: number,
  ): void {
    const dur = durationOverride ?? 1.8;
    this.isActive = true;
    this.showLetterbox = true;
    this.mode = 'threat_chase';
    this.threatObject = null;
    this.getThreatAimTarget = null;
    this.caption = caption;
    this.tone = tone;
    this.timer = dur;
    this.duration = dur;
    this.timeScale = timeScaleOverride ?? 0.38;
    this.onComplete = onComplete ?? null;
    this.onStateChange?.();
  }

  public playAlliedStrike(
    chopperMesh: THREE.Object3D,
    getTargetCar: () => CinematicTargetCar | null,
    caption: string,
    tone: CinematicTone = 'amber',
    onComplete?: (() => void) | null,
  ): void {
    this.isActive = true;
    this.showLetterbox = true;
    this.mode = 'allied_strike';
    this.threatObject = chopperMesh;
    this.getThreatAimTarget = getTargetCar;
    this.caption = caption;
    this.tone = tone;
    this.timer = 2.35;
    this.duration = 2.35;
    this.timeScale = 0.78;
    this.onComplete = onComplete ?? null;
    this.onStateChange?.();
  }

  public updateAlliedStrikeCaption(
    caption: string,
    tone: CinematicTone,
    timeScaleOverride?: number,
  ): void {
    if (!this.isActive || this.mode !== 'allied_strike') return;
    this.caption = caption;
    this.tone = tone;
    if (timeScaleOverride !== undefined) {
      this.timeScale = timeScaleOverride;
    }
    this.onStateChange?.();
  }

  public playImpactExplosion(
    impactPosition: THREE.Vector3,
    caption: string,
    onComplete?: (() => void) | null,
  ): void {
    this.isActive = true;
    this.showLetterbox = true;
    this.mode = 'impact_explosion';
    this.threatObject = null;
    this.getThreatAimTarget = null;
    this.wreckPos.copy(impactPosition);
    const player = this.getPlayer();
    this.wreckOrbitStart = player ? player.heading + 0.72 : Math.random() * Math.PI * 2;
    this.caption = caption;
    this.tone = 'red';
    this.timer = 1.15;
    this.duration = 1.15;
    this.timeScale = 0.28;
    this.onComplete = onComplete ?? null;
    this.onStateChange?.();
  }

  public playAbyssFallSequence(
    fallPosition: THREE.Vector3,
    caption: string,
    onComplete?: (() => void) | null,
  ): void {
    this.isActive = true;
    this.showLetterbox = true;
    this.mode = 'abyss_fall';
    this.threatObject = null;
    this.getThreatAimTarget = null;
    this.wreckPos.copy(fallPosition);
    const player = this.getPlayer();
    this.wreckOrbitStart = player ? player.heading + 0.45 : 0.45;
    this.caption = caption;
    this.tone = 'red';
    this.timer = 1.65;
    this.duration = 1.65;
    this.timeScale = 0.35;
    this.onComplete = onComplete ?? null;
    this.onStateChange?.();
  }

  public playWreckedSequence(
    wreckPosition: THREE.Vector3,
    caption: string,
    onComplete?: (() => void) | null,
  ): void {
    this.isActive = true;
    this.showLetterbox = true;
    this.mode = 'wrecked';
    this.threatObject = null;
    this.getThreatAimTarget = null;
    this.wreckPos.copy(wreckPosition);
    const player = this.getPlayer();
    this.wreckOrbitStart = player ? player.heading + 0.55 : Math.random() * Math.PI * 2;
    this.caption = caption;
    this.tone = 'red';
    this.timer = 2.2;
    this.duration = 2.2;
    this.timeScale = 0.25;
    this.onComplete = onComplete ?? null;
    this.onStateChange?.();
  }

  public playVictoryMontage(
    captions: [string, string, string],
    tone: CinematicTone = 'amber',
    onComplete?: (() => void) | null,
  ): void {
    this.isActive = true;
    this.showLetterbox = false;
    this.mode = 'victory';
    this.threatObject = null;
    this.getThreatAimTarget = null;
    this.victoryCaptions = captions;
    this.victoryCutIdx = 0;
    this.caption = '';
    this.tone = tone;
    this.timer = 5.85;
    this.duration = 5.85;
    this.timeScale = 0.34;
    this.onComplete = onComplete ?? null;
    this.onStateChange?.();
  }

  public playArtilleryDeploy(
    artilleryMesh: THREE.Object3D,
    roadAimPos: THREE.Vector3,
    caption: string,
    onComplete?: (() => void) | null,
  ): void {
    this.isActive = true;
    this.showLetterbox = true;
    this.mode = 'artillery_deploy';
    this.threatObject = artilleryMesh;
    this.getThreatAimTarget = null;
    artilleryMesh.getWorldPosition(_threatPos);
    this.artilleryRoadDir.subVectors(roadAimPos, _threatPos);
    if (this.artilleryRoadDir.lengthSq() < 0.01) {
      this.artilleryRoadDir.set(0, 0, 1);
    }
    this.artilleryRoadDir.y = 0;
    this.artilleryRoadDir.normalize();
    this.caption = caption;
    this.tone = 'amber';
    this.timer = 1.65;
    this.duration = 1.65;
    this.timeScale = 0.42;
    this.onComplete = onComplete ?? null;
    this.onStateChange?.();
  }

  public playRouteChangerBlast(
    blastPos: THREE.Vector3,
    approachDir: THREE.Vector3,
    caption: string,
    onComplete?: (() => void) | null,
    options?: {
      isMajorCollapse?: boolean;
      side?: -1 | 1;
      structureHeight?: number;
      chopperPos?: THREE.Vector3;
    },
  ): void {
    this.isActive = true;
    this.showLetterbox = true;
    this.mode = 'route_changer';
    this.threatObject = null;
    this.getThreatAimTarget = null;
    this.wreckPos.copy(blastPos);
    this.artilleryRoadDir.copy(approachDir);
    this.artilleryRoadDir.y = 0;
    if (this.artilleryRoadDir.lengthSq() < 0.01) {
      this.artilleryRoadDir.set(0, 0, 1);
    }
    this.artilleryRoadDir.normalize();
    this.isMajorCollapse = Boolean(options?.isMajorCollapse);
    this.majorCollapseSide = options?.side ?? 1;
    this.majorCollapseHeight = options?.structureHeight ?? 28;
    this.majorCollapseHasChopper = Boolean(options?.chopperPos);
    if (options?.chopperPos) {
      this.majorCollapseChopperPos.copy(options.chopperPos);
    }
    this.majorCollapseStartCam.copy(this.camera.position);
    this.caption = caption;
    this.tone = 'amber';
    const dur = this.isMajorCollapse ? (this.majorCollapseHasChopper ? 4.55 : 4.05) : 1.5;
    this.timer = dur;
    this.duration = dur;
    this.timeScale = this.isMajorCollapse ? 0.25 : 0.36;
    this.onComplete = onComplete ?? null;
    this.onStateChange?.();
  }

  public playChopperTakedown(
    blastPos: THREE.Vector3,
    chopperPos: THREE.Vector3,
    approachDir: THREE.Vector3,
    caption: string,
    onComplete?: (() => void) | null,
  ): void {
    this.isActive = true;
    this.showLetterbox = true;
    this.mode = 'chopper_takedown';
    this.threatObject = null;
    this.getThreatAimTarget = null;
    this.wreckPos.copy(blastPos);
    this.majorCollapseChopperPos.copy(chopperPos);
    this.majorCollapseHasChopper = true;
    this.isMajorCollapse = false;
    this.artilleryRoadDir.copy(approachDir);
    this.artilleryRoadDir.y = 0;
    if (this.artilleryRoadDir.lengthSq() < 0.01) {
      this.artilleryRoadDir.set(0, 0, 1);
    }
    this.artilleryRoadDir.normalize();
    this.majorCollapseStartCam.copy(this.camera.position);
    this.caption = caption;
    this.tone = 'amber';
    this.timer = 3.25;
    this.duration = 3.25;
    this.timeScale = 0.28;
    this.onComplete = onComplete ?? null;
    this.onStateChange?.();
  }

  public cancel(): void {
    if (!this.isActive) return;
    this.isActive = false;
    this.showLetterbox = false;
    this.mode = null;
    this.caption = '';
    this.timeScale = 1.0;
    this.isMajorCollapse = false;
    this.majorCollapseHasChopper = false;
    this.threatObject = null;
    this.getThreatAimTarget = null;
    this.victoryCutIdx = -1;
    this.onComplete = null;
    this.onStateChange?.();
  }

  public update(rawDt: number): boolean {
    if (!this.isActive) return false;

    this.timer -= rawDt;
    const progress = 1 - Math.max(0, this.timer / Math.max(0.01, this.duration));

    if (this.mode === 'threat_intro' && this.threatObject) {
      this.threatObject.getWorldPosition(_threatPos);
      const aimTarget = this.getThreatAimTarget?.() ?? this.getPlayer();

      if (aimTarget) {
        // 3-plane triangle staging:
        // Foreground (near low-side third): target car speeding ahead
        // Midground (opposite upper-mid third): helicopter sweeping in with targeting laser
        // Background: distant track horizon & skyline
        _dirToTarget.set(
          _threatPos.x - aimTarget.x,
          0,
          _threatPos.z - aimTarget.z,
        );
        if (_dirToTarget.lengthSq() < 0.01) {
          _dirToTarget.set(1, 0, 0);
        }
        _dirToTarget.normalize();

        _sideVec.set(-_dirToTarget.z, 0, _dirToTarget.x).normalize();

        const sweep = (progress - 0.5) * 4.5;
        _desiredCam.set(
          aimTarget.x - _dirToTarget.x * 11.5 + _sideVec.x * (6.8 + sweep),
          aimTarget.y + THREE.MathUtils.lerp(2.6, 3.3, progress),
          aimTarget.z - _dirToTarget.z * 11.5 + _sideVec.z * (6.8 + sweep),
        );

        const floorY = this.getTerrainHeight(_desiredCam.x, _desiredCam.z);
        if (_desiredCam.y < floorY + 2.2) _desiredCam.y = floorY + 2.2;

        // Frame midway between foreground car and incoming gunship so the laser diagonal binds the triangle
        const heliBlend = THREE.MathUtils.lerp(0.56, 0.44, progress);
        _desiredLook.set(
          THREE.MathUtils.lerp(aimTarget.x, _threatPos.x, heliBlend),
          THREE.MathUtils.lerp(aimTarget.y + 1.0, _threatPos.y, heliBlend),
          THREE.MathUtils.lerp(aimTarget.z, _threatPos.z, heliBlend),
        );

        const damp = 1 - Math.exp(-8.5 * rawDt);
        this.camera.position.lerp(_desiredCam, damp);
        this.camera.fov = THREE.MathUtils.damp(this.camera.fov, 48, 7, rawDt);
        this.camera.updateProjectionMatrix();
        this.camera.lookAt(_desiredLook);
      }
    } else if (this.mode === 'allied_strike') {
      const targetCar = this.getThreatAimTarget?.() ?? null;
      if (targetCar) {
        const rightX = Math.cos(targetCar.heading);
        const rightZ = -Math.sin(targetCar.heading);

        if (this.threatObject) {
          this.threatObject.getWorldPosition(_threatPos);
        } else {
          _threatPos.set(targetCar.x + rightX * 14, targetCar.y + 6.5, targetCar.z + rightZ * 14);
        }

        // Over-the-wing triangle composition:
        // Foreground (near upper-side third): gunship banking and firing rockets/lasers
        // Midground (opposite lower-mid third): rival car dodging/exploding under fire
        // Background: track road, buildings & sky stretching to horizon
        _dirToTarget.set(
          targetCar.x - _threatPos.x,
          0,
          targetCar.z - _threatPos.z,
        );
        if (_dirToTarget.lengthSq() < 0.01) {
          _dirToTarget.set(0, 0, 1);
        }
        _dirToTarget.normalize();
        _sideVec.set(-_dirToTarget.z, 0, _dirToTarget.x).normalize();

        const sweep = (progress - 0.5) * 4.0;
        const behindHeli = THREE.MathUtils.lerp(11.5, 9.2, progress);
        const sideOffset = THREE.MathUtils.lerp(7.2, 5.4, progress) + sweep;
        const camY = Math.max(
          this.getTerrainHeight(_threatPos.x, _threatPos.z) + 3.0,
          THREE.MathUtils.lerp(_threatPos.y + 1.8, Math.max(targetCar.y + 4.4, _threatPos.y + 0.8), progress),
        );

        _desiredCam.set(
          _threatPos.x - _dirToTarget.x * behindHeli + _sideVec.x * sideOffset,
          camY,
          _threatPos.z - _dirToTarget.z * behindHeli + _sideVec.z * sideOffset,
        );
        const floorY = this.getTerrainHeight(_desiredCam.x, _desiredCam.z);
        if (_desiredCam.y < floorY + 2.4) _desiredCam.y = floorY + 2.4;

        // Keep gunship silhouette in the near frame while shifting focus along its fire line onto the rival car impact
        const targetBlend = THREE.MathUtils.lerp(0.52, 0.72, progress);
        _desiredLook.set(
          THREE.MathUtils.lerp(_threatPos.x, targetCar.x, targetBlend),
          THREE.MathUtils.lerp(_threatPos.y - 0.2, targetCar.y + 1.1, targetBlend),
          THREE.MathUtils.lerp(_threatPos.z, targetCar.z, targetBlend),
        );

        const damp = 1 - Math.exp(-9.5 * rawDt);
        this.camera.position.lerp(_desiredCam, damp);
        this.camera.fov = THREE.MathUtils.damp(this.camera.fov, 46, 7, rawDt);
        this.camera.updateProjectionMatrix();
        this.camera.lookAt(_desiredLook);
      }
    } else if (this.mode === 'impact_explosion') {
      const player = this.getPlayer();
      const focusX = player ? THREE.MathUtils.lerp(this.wreckPos.x, player.x, 0.45) : this.wreckPos.x;
      const focusY = player ? THREE.MathUtils.lerp(this.wreckPos.y, player.y, 0.45) : this.wreckPos.y;
      const focusZ = player ? THREE.MathUtils.lerp(this.wreckPos.z, player.z, 0.45) : this.wreckPos.z;
      const angle = this.wreckOrbitStart + progress * Math.PI * 0.55;
      const radius = 9.5 + progress * 2.5;
      const targetX = focusX + Math.cos(angle) * radius;
      const targetZ = focusZ + Math.sin(angle) * radius;
      const groundAtCam = this.getTerrainHeight(targetX, targetZ);
      const targetY = Math.max(groundAtCam + 1.8, focusY + 2.8 + progress * 1.4);

      _desiredCam.set(targetX, targetY, targetZ);
      const damp = 1 - Math.exp(-12 * rawDt);
      this.camera.position.lerp(_desiredCam, damp);
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, 46, 8, rawDt);
      this.camera.updateProjectionMatrix();
      this.camera.lookAt(focusX, focusY + 0.9, focusZ);
    } else if (this.mode === 'abyss_fall') {
      const player = this.getPlayer();
      const targetX = player ? player.x : this.wreckPos.x;
      const targetY = player ? player.y : this.wreckPos.y - progress * 8;
      const targetZ = player ? player.z : this.wreckPos.z;
      const camAng = this.wreckOrbitStart + progress * 0.65;
      const radius = 11.0 + progress * 4.5;
      const camX = this.wreckPos.x + Math.cos(camAng) * radius;
      const camZ = this.wreckPos.z + Math.sin(camAng) * radius;
      const camY = this.wreckPos.y + 5.8 - progress * 1.4;

      _desiredCam.set(camX, camY, camZ);
      const damp = 1 - Math.exp(-10 * rawDt);
      this.camera.position.lerp(_desiredCam, damp);
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, 48, 7, rawDt);
      this.camera.updateProjectionMatrix();
      this.camera.lookAt(targetX, targetY + 0.6, targetZ);
    } else if (this.mode === 'wrecked') {
      // Low dramatic sweeping orbit around the burning vehicle wreckage
      const angle = this.wreckOrbitStart + progress * Math.PI * 0.85;
      const radius = 8.2 + progress * 3.8;
      const targetX = this.wreckPos.x + Math.cos(angle) * radius;
      const targetZ = this.wreckPos.z + Math.sin(angle) * radius;
      const groundAtCam = this.getTerrainHeight(targetX, targetZ);
      const targetY = Math.max(groundAtCam + 1.6, this.wreckPos.y + 1.9 + progress * 1.6);

      _desiredCam.set(targetX, targetY, targetZ);
      const damp = 1 - Math.exp(-10 * rawDt);
      this.camera.position.lerp(_desiredCam, damp);
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, 45, 7, rawDt);
      this.camera.updateProjectionMatrix();
      this.camera.lookAt(this.wreckPos.x, this.wreckPos.y + 0.9, this.wreckPos.z);
    } else if (this.mode === 'artillery_deploy' && this.threatObject) {
      this.threatObject.getWorldPosition(_threatPos);
      _sideVec.set(-this.artilleryRoadDir.z, 0, this.artilleryRoadDir.x).normalize();
      const sweep = (progress - 0.5) * 4.5;
      _desiredCam
        .copy(_threatPos)
        .addScaledVector(this.artilleryRoadDir, -8.5)
        .addScaledVector(_sideVec, 6.8 + sweep)
        .add(new THREE.Vector3(0, 3.8 + progress * 1.4, 0));
      const floorY = this.getTerrainHeight(_desiredCam.x, _desiredCam.z);
      if (_desiredCam.y < floorY + 2.0) _desiredCam.y = floorY + 2.0;

      _desiredLook.set(_threatPos.x, _threatPos.y + 2.0, _threatPos.z);
      const damp = 1 - Math.exp(-10 * rawDt);
      this.camera.position.lerp(_desiredCam, damp);
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, 40, 8, rawDt);
      this.camera.updateProjectionMatrix();
      this.camera.lookAt(_desiredLook);
    } else if (this.mode === 'route_changer') {
      _sideVec.set(-this.artilleryRoadDir.z, 0, this.artilleryRoadDir.x).normalize();
      const player = this.getPlayer();
      if (this.isMajorCollapse && player) {
        // 3-beat forward-zoom collapse cutscene:
        // Beat 1 (0 -> 0.22): Camera shoots forward from the player toward the towering building/station
        // Beat 2 (0.22 -> 0.74): Wide dramatic establishing shot watching the collapse, blockade & new road appear
        // Beat 3 (0.74 -> 1.00): Camera glides cleanly back behind the player pointing onto the new shortcut!
        const sideSign = -this.majorCollapseSide; // stand on open outer angle framing the fallen side clearly
        const backDist = this.majorCollapseHasChopper ? 66 : 58;
        const heroCamX = this.wreckPos.x - this.artilleryRoadDir.x * backDist + _sideVec.x * sideSign * (this.majorCollapseHasChopper ? 34 : 30);
        const heroCamZ = this.wreckPos.z - this.artilleryRoadDir.z * backDist + _sideVec.z * sideSign * (this.majorCollapseHasChopper ? 34 : 30);
        const heroFloorY = this.getTerrainHeight(heroCamX, heroCamZ);
        const heroCamY = Math.max(heroFloorY + 8, this.wreckPos.y + (this.majorCollapseHasChopper ? 22 : 18));

        const returnCamX = player.x - Math.sin(player.heading) * 10.5;
        const returnCamZ = player.z - Math.cos(player.heading) * 10.5;
        const returnFloorY = this.getTerrainHeight(returnCamX, returnCamZ);
        const returnCamY = Math.max(returnFloorY + 2.8, player.y + 4.4);

        const lookTallY = this.wreckPos.y + this.majorCollapseHeight * 0.28;
        const lookImpactY = this.wreckPos.y + 3.5;

        if (progress < 0.22) {
          const u = progress / 0.22;
          const s = u * u * (3 - 2 * u);
          _desiredCam.set(
            THREE.MathUtils.lerp(this.majorCollapseStartCam.x, heroCamX, s),
            THREE.MathUtils.lerp(this.majorCollapseStartCam.y, heroCamY, s),
            THREE.MathUtils.lerp(this.majorCollapseStartCam.z, heroCamZ, s),
          );
          const targetLookX = this.majorCollapseHasChopper
            ? THREE.MathUtils.lerp(this.wreckPos.x, this.majorCollapseChopperPos.x, 0.35 * s)
            : this.wreckPos.x;
          const targetLookY = this.majorCollapseHasChopper
            ? THREE.MathUtils.lerp(this.wreckPos.y + 8, Math.max(lookTallY, (lookTallY + this.majorCollapseChopperPos.y) * 0.5), s)
            : THREE.MathUtils.lerp(this.wreckPos.y + 8, lookTallY, s);
          const targetLookZ = this.majorCollapseHasChopper
            ? THREE.MathUtils.lerp(this.wreckPos.z, this.majorCollapseChopperPos.z, 0.35 * s)
            : this.wreckPos.z;
          _desiredLook.set(targetLookX, targetLookY, targetLookZ);
          this.camera.position.copy(_desiredCam);
          this.camera.fov = THREE.MathUtils.lerp(56, this.majorCollapseHasChopper ? 52 : 48, s);
        } else if (progress < 0.74) {
          const u = (progress - 0.22) / 0.52;
          const drift = Math.sin(u * Math.PI) * 8.5;
          const shake = u >= 0.45 && u <= 0.64 ? (1 - Math.abs(u - 0.52) / 0.12) * 1.4 : 0;
          const chopperBlastShake =
            this.majorCollapseHasChopper && u >= 0.02 && u <= 0.28
              ? (1 - Math.abs(u - 0.12) / 0.16) * 1.65
              : 0;
          const totalShake = Math.max(shake, chopperBlastShake);
          _desiredCam.set(
            heroCamX + this.artilleryRoadDir.x * (u * 14) + _sideVec.x * sideSign * drift + (Math.random() - 0.5) * totalShake,
            heroCamY + Math.sin(u * Math.PI) * 4.5 + (Math.random() - 0.5) * totalShake,
            heroCamZ + this.artilleryRoadDir.z * (u * 14) + _sideVec.z * sideSign * drift + (Math.random() - 0.5) * totalShake,
          );
          // Pan gently down with the collapsing skyscraper/tower/cliff/station — biasing up toward the exploding chopper during the mid-fall blast beat!
          let lookX = this.wreckPos.x + this.artilleryRoadDir.x * (u * 14);
          let lookY = THREE.MathUtils.lerp(lookTallY, lookImpactY, THREE.MathUtils.clamp(u * 1.35, 0, 1));
          let lookZ = this.wreckPos.z + this.artilleryRoadDir.z * (u * 14);
          if (this.majorCollapseHasChopper && u <= 0.65) {
            const w = Math.sin(Math.min(1, u / 0.65) * Math.PI);
            const chopBias = 0.42 * w;
            lookX = THREE.MathUtils.lerp(lookX, this.majorCollapseChopperPos.x, chopBias);
            lookY = THREE.MathUtils.lerp(lookY, this.majorCollapseChopperPos.y, chopBias);
            lookZ = THREE.MathUtils.lerp(lookZ, this.majorCollapseChopperPos.z, chopBias);
          }
          _desiredLook.set(lookX, lookY, lookZ);
          const damp = 1 - Math.exp(-8.5 * rawDt);
          this.camera.position.lerp(_desiredCam, damp);
          this.camera.fov = THREE.MathUtils.damp(this.camera.fov, this.majorCollapseHasChopper ? 54 : 50, 6, rawDt);
        } else {
          const u = (progress - 0.74) / 0.26;
          const s = u * u * (3 - 2 * u);
          _desiredCam.set(
            THREE.MathUtils.lerp(heroCamX + this.artilleryRoadDir.x * 14, returnCamX, s),
            THREE.MathUtils.lerp(heroCamY, returnCamY, s),
            THREE.MathUtils.lerp(heroCamZ + this.artilleryRoadDir.z * 14, returnCamZ, s),
          );
          _desiredLook.set(
            THREE.MathUtils.lerp(this.wreckPos.x + this.artilleryRoadDir.x * 14, player.x + Math.sin(player.heading) * 28, s),
            THREE.MathUtils.lerp(lookImpactY, player.y + 1.8, s),
            THREE.MathUtils.lerp(this.wreckPos.z + this.artilleryRoadDir.z * 14, player.z + Math.cos(player.heading) * 28, s),
          );
          const damp = 1 - Math.exp(-10.5 * rawDt);
          this.camera.position.lerp(_desiredCam, damp);
          this.camera.fov = THREE.MathUtils.damp(this.camera.fov, 58, 7, rawDt);
        }
        this.camera.updateProjectionMatrix();
        this.camera.lookAt(_desiredLook);
      } else {
        const camSide = player
          ? Math.sign((player.x - this.wreckPos.x) * _sideVec.x + (player.z - this.wreckPos.z) * _sideVec.z) || 1
          : 1;
        const sweep = (progress - 0.5) * 6.5;
        _desiredCam
          .copy(this.wreckPos)
          .addScaledVector(this.artilleryRoadDir, -19.5 + progress * 3.5)
          .addScaledVector(_sideVec, camSide * (11.5 + sweep))
          .add(new THREE.Vector3(0, 7.2 + progress * 2.2, 0));
        const floorY = this.getTerrainHeight(_desiredCam.x, _desiredCam.z);
        if (_desiredCam.y < floorY + 2.8) _desiredCam.y = floorY + 2.8;

        _desiredLook.set(this.wreckPos.x, this.wreckPos.y + 3.2, this.wreckPos.z);
        const damp = 1 - Math.exp(-9.5 * rawDt);
        this.camera.position.lerp(_desiredCam, damp);
        this.camera.fov = THREE.MathUtils.damp(this.camera.fov, 44, 7, rawDt);
        this.camera.updateProjectionMatrix();
        this.camera.lookAt(_desiredLook);
      }
    } else if (this.mode === 'chopper_takedown') {
      // Viral 3-beat overpass -> mid-air helicopter takedown cutscene:
      // Beat 1 (0.00 -> 0.28): Low dramatic 3-plane shot framing exploding overpass & chopper above
      // Beat 2 (0.28 -> 0.74): Close hero orbit right beside the doomed spinning chopper as it detonates!
      // Beat 3 (0.74 -> 1.00): Clean glide back behind the player's speeding car!
      _sideVec.set(-this.artilleryRoadDir.z, 0, this.artilleryRoadDir.x).normalize();
      const player = this.getPlayer();
      const chop = this.majorCollapseChopperPos;
      const blast = this.wreckPos;
      const camSide = player
        ? Math.sign((player.x - blast.x) * _sideVec.x + (player.z - blast.z) * _sideVec.z) || 1
        : 1;

      if (progress < 0.28) {
        this.timeScale = 0.3;
        const u = progress / 0.28;
        const s = u * u * (3 - 2 * u);
        _desiredCam
          .copy(blast)
          .addScaledVector(this.artilleryRoadDir, -24 + u * 4)
          .addScaledVector(_sideVec, camSide * (14.5 - u * 2.5));
        _desiredCam.y = Math.max(
          this.getTerrainHeight(_desiredCam.x, _desiredCam.z) + 3.2,
          blast.y + THREE.MathUtils.lerp(4.5, 8.2, s),
        );
        _desiredLook.set(
          THREE.MathUtils.lerp(blast.x, chop.x, s * 0.65),
          THREE.MathUtils.lerp(blast.y + 3.0, chop.y, s * 0.75),
          THREE.MathUtils.lerp(blast.z, chop.z, s * 0.65),
        );
        const damp = 1 - Math.exp(-10 * rawDt);
        this.camera.position.lerp(_desiredCam, damp);
        this.camera.fov = THREE.MathUtils.damp(this.camera.fov, 46, 8, rawDt);
      } else if (progress < 0.74) {
        this.timeScale = 0.24;
        const u = (progress - 0.28) / 0.46;
        const orbitAngle = Math.atan2(blast.z - chop.z, blast.x - chop.x) + camSide * (0.45 + u * 1.45);
        const radius = THREE.MathUtils.lerp(18.5, 13.5, Math.sin(u * Math.PI));
        const shake = u >= 0.14 && u <= 0.5 ? (1 - Math.abs(u - 0.28) / 0.22) * 1.25 : 0;
        const cx = chop.x + Math.cos(orbitAngle) * radius + (Math.random() - 0.5) * shake;
        const cz = chop.z + Math.sin(orbitAngle) * radius + (Math.random() - 0.5) * shake;
        const floorY = this.getTerrainHeight(cx, cz);
        _desiredCam.set(cx, Math.max(floorY + 3.5, chop.y - 1.2 + u * 3.8 + (Math.random() - 0.5) * shake), cz);
        _desiredLook.set(chop.x, chop.y - 0.4, chop.z);
        const damp = 1 - Math.exp(-11 * rawDt);
        this.camera.position.lerp(_desiredCam, damp);
        this.camera.fov = THREE.MathUtils.damp(this.camera.fov, 41, 9, rawDt);
      } else if (player) {
        this.timeScale = 0.62;
        const u = (progress - 0.74) / 0.26;
        const s = u * u * (3 - 2 * u);
        const returnX = player.x - Math.sin(player.heading) * 10.5;
        const returnZ = player.z - Math.cos(player.heading) * 10.5;
        const returnY = Math.max(this.getTerrainHeight(returnX, returnZ) + 2.8, player.y + 4.4);
        _desiredCam.set(
          THREE.MathUtils.lerp(this.camera.position.x, returnX, s),
          THREE.MathUtils.lerp(this.camera.position.y, returnY, s),
          THREE.MathUtils.lerp(this.camera.position.z, returnZ, s),
        );
        _desiredLook.set(
          THREE.MathUtils.lerp(chop.x, player.x + Math.sin(player.heading) * 26, s),
          THREE.MathUtils.lerp(chop.y, player.y + 1.8, s),
          THREE.MathUtils.lerp(chop.z, player.z + Math.cos(player.heading) * 26, s),
        );
        const damp = 1 - Math.exp(-11 * rawDt);
        this.camera.position.lerp(_desiredCam, damp);
        this.camera.fov = THREE.MathUtils.damp(this.camera.fov, 58, 8, rawDt);
      }
      this.camera.updateProjectionMatrix();
      this.camera.lookAt(_desiredLook);
    } else if (this.mode === 'victory') {
      const player = this.getPlayer();
      if (player) {
        const elapsed = Math.max(0, this.duration - this.timer);
        const cutIdx = elapsed < 1.45 ? 0 : elapsed < 2.9 ? 1 : elapsed < 4.35 ? 2 : 3;
        const cutChanged = cutIdx !== this.victoryCutIdx;
        if (cutChanged) {
          this.victoryCutIdx = cutIdx;
          this.showLetterbox = cutIdx >= 1;
          this.caption = cutIdx >= 1 ? this.victoryCaptions[cutIdx - 1] ?? '' : '';
          this.onStateChange?.();
        }

        const fwdX = Math.sin(player.heading);
        const fwdZ = Math.cos(player.heading);
        const rightX = Math.cos(player.heading);
        const rightZ = -Math.sin(player.heading);

        let targetFov = 42;
        if (cutIdx === 0) {
          // Cut 1: Classic Photo-Finish Orbit (0.34x slow-mo, no letterbox bars yet)
          this.timeScale = 0.34;
          const p = elapsed / 1.45;
          const orbitAng = p * 1.9 + 0.65;
          const camX = player.x + Math.cos(orbitAng) * 23;
          const camZ = player.z + Math.sin(orbitAng) * 23;
          const floorY = this.getTerrainHeight(camX, camZ);
          _desiredCam.set(camX, Math.max(floorY + 5, player.y + 12.2), camZ);
          _desiredLook.set(player.x, player.y + 1.2, player.z);
          targetFov = 44;
        } else if (cutIdx === 1) {
          // Cut 2: Letterbox Slides In — Low Front-3/4 Reverse Hero Tracking Shot
          this.timeScale = 0.45;
          const p = (elapsed - 1.45) / 1.45;
          const camX = player.x + fwdX * (13.5 - p * 2.6) + rightX * (4.2 - p * 1.4);
          const camZ = player.z + fwdZ * (13.5 - p * 2.6) + rightZ * (4.2 - p * 1.4);
          const floorY = this.getTerrainHeight(camX, camZ);
          _desiredCam.set(camX, Math.max(floorY + 1.5, player.y + 1.75), camZ);
          _desiredLook.set(player.x, player.y + 0.95, player.z);
          targetFov = 38;
        } else if (cutIdx === 2) {
          // Cut 3: Low Wheel-Level Side-Swipe Rolling Shot
          this.timeScale = 0.55;
          const p = (elapsed - 2.9) / 1.45;
          const camX = player.x - rightX * (7.8 + p * 1.0) + fwdX * (3.8 - p * 7.6);
          const camZ = player.z - rightZ * (7.8 + p * 1.0) + fwdZ * (3.8 - p * 7.6);
          const floorY = this.getTerrainHeight(camX, camZ);
          _desiredCam.set(camX, Math.max(floorY + 1.4, player.y + 1.5 + p * 0.35), camZ);
          _desiredLook.set(player.x + fwdX * 1.2, player.y + 0.85, player.z + fwdZ * 1.2);
          targetFov = 42;
        } else {
          // Cut 4: Rear Pursuit -> Rising Helicopter Pull-Away into Tournament Standings
          this.timeScale = 0.72;
          const p = Math.min(1, (elapsed - 4.35) / 1.5);
          const back = 9.0 + p * 12.5;
          const side = (p - 0.25) * 6.0;
          const camX = player.x - fwdX * back + rightX * side;
          const camZ = player.z - fwdZ * back + rightZ * side;
          const floorY = this.getTerrainHeight(camX, camZ);
          _desiredCam.set(camX, Math.max(floorY + 2.0, player.y + 2.5 + p * 8.5), camZ);
          _desiredLook.set(player.x + fwdX * 2.5, player.y + 1.1, player.z + fwdZ * 2.5);
          targetFov = 40 + p * 6;
        }

        if (cutChanged && cutIdx >= 1) {
          this.camera.position.copy(_desiredCam);
          this.camera.fov = targetFov;
        } else {
          const damp = 1 - Math.exp((cutIdx === 0 ? -5.5 : -16) * rawDt);
          this.camera.position.lerp(_desiredCam, damp);
          this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, 10, rawDt);
        }
        this.camera.updateProjectionMatrix();
        this.camera.lookAt(_desiredLook);
      }
    }

    const overridesCamera = this.mode !== 'threat_chase';

    if (this.timer <= 0) {
      const done = this.onComplete;
      this.isActive = false;
      this.showLetterbox = false;
      this.mode = null;
      this.caption = '';
      this.timeScale = 1.0;
      this.isMajorCollapse = false;
      this.majorCollapseHasChopper = false;
      this.threatObject = null;
      this.getThreatAimTarget = null;
      this.victoryCutIdx = -1;
      this.onComplete = null;
      done?.();
      this.onStateChange?.();
    }

    return overridesCamera;
  }
}
