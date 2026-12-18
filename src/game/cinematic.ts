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
  | 'route_changer';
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
    this.caption = caption;
    this.tone = 'amber';
    this.timer = 1.5;
    this.duration = 1.5;
    this.timeScale = 0.36;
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
        _dirToTarget.set(
          aimTarget.x - _threatPos.x,
          aimTarget.y - _threatPos.y,
          aimTarget.z - _threatPos.z,
        );
        if (_dirToTarget.lengthSq() < 0.01) {
          _dirToTarget.set(0, -0.3, 1);
        }
        _dirToTarget.normalize();

        // Lateral vector so we frame the ascending chopper heroically in 3/4 view aimed at the target
        _sideVec.set(-_dirToTarget.z, 0, _dirToTarget.x);
        if (_sideVec.lengthSq() < 0.01) _sideVec.set(1, 0, 0);
        _sideVec.normalize();

        const sweep = (progress - 0.5) * 7.5;
        _desiredCam
          .copy(_threatPos)
          .addScaledVector(_dirToTarget, -12.5)
          .addScaledVector(_sideVec, 6.2 + sweep)
          .add(new THREE.Vector3(0, 3.2 - progress * 1.1, 0));

        const floorY = this.getTerrainHeight(_desiredCam.x, _desiredCam.z);
        if (_desiredCam.y < floorY + 4.5) _desiredCam.y = floorY + 4.5;

        // Look slightly past the chopper toward the locked target car
        _desiredLook.set(
          THREE.MathUtils.lerp(_threatPos.x, aimTarget.x, 0.42),
          THREE.MathUtils.lerp(_threatPos.y, aimTarget.y + 1.1, 0.42),
          THREE.MathUtils.lerp(_threatPos.z, aimTarget.z, 0.42),
        );

        const damp = 1 - Math.exp(-8.5 * rawDt);
        this.camera.position.lerp(_desiredCam, damp);
        this.camera.fov = THREE.MathUtils.damp(this.camera.fov, 42, 7, rawDt);
        this.camera.updateProjectionMatrix();
        this.camera.lookAt(_desiredLook);
      }
    } else if (this.mode === 'allied_strike') {
      const targetCar = this.getThreatAimTarget?.() ?? null;
      if (targetCar) {
        const fwdX = Math.sin(targetCar.heading);
        const fwdZ = Math.cos(targetCar.heading);
        const rightX = Math.cos(targetCar.heading);
        const rightZ = -Math.sin(targetCar.heading);

        if (this.threatObject) {
          this.threatObject.getWorldPosition(_threatPos);
        } else {
          _threatPos.set(targetCar.x + rightX * 12, targetCar.y + 11, targetCar.z + rightZ * 12);
        }

        // Frame from forward-diagonal / opposite side of the chopper so both incoming fire AND target car impact/dodge fill the shot!
        const heliSideDot = (_threatPos.x - targetCar.x) * rightX + (_threatPos.z - targetCar.z) * rightZ;
        const camSide = heliSideDot >= 0 ? -1 : 1;
        const leadDist = THREE.MathUtils.lerp(13.5, 9.5, progress);
        const sideDist = camSide * THREE.MathUtils.lerp(8.2, 6.2, progress);
        const heightOffset = THREE.MathUtils.lerp(5.2, 3.4, progress);

        _desiredCam.set(
          targetCar.x + fwdX * leadDist + rightX * sideDist,
          targetCar.y + heightOffset,
          targetCar.z + fwdZ * leadDist + rightZ * sideDist,
        );
        const floorY = this.getTerrainHeight(_desiredCam.x, _desiredCam.z);
        if (_desiredCam.y < floorY + 2.2) _desiredCam.y = floorY + 2.2;

        // First half looks slightly up to keep chopper salvo in frame, second half locks tightly onto target car for hit/miss payoff
        const aimHeightBlend = progress < 0.42 ? 0.22 : 0.06;
        _desiredLook.set(
          THREE.MathUtils.lerp(targetCar.x, _threatPos.x, aimHeightBlend),
          THREE.MathUtils.lerp(targetCar.y + 1.1, _threatPos.y, aimHeightBlend),
          THREE.MathUtils.lerp(targetCar.z, _threatPos.z, aimHeightBlend),
        );

        const damp = 1 - Math.exp(-9.5 * rawDt);
        this.camera.position.lerp(_desiredCam, damp);
        this.camera.fov = THREE.MathUtils.damp(this.camera.fov, 44, 7, rawDt);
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
