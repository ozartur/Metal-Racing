import * as THREE from 'three';
import { buildCombatCar, CombatCarRig } from './models';
import { ProceduralTextures } from './textures';
import { soundEngine } from './audio';
import { disposeSceneResources } from './sceneLifecycle';
import { CarId, HeadlightId, HullFinish, PaintOption } from './types';

export type TitleMenuHoverTarget = 'idle' | 'career' | 'quick_race' | 'garage' | 'settings';

const OMEGA_PAINT: PaintOption = {
  id: 'cobalt',
  name: 'Electric Blue',
  primary: '#2563eb',
  accent: '#38bdf8',
  price: 0,
};

export function isDesktopShowcaseViewport(): boolean {
  if (typeof window === 'undefined') return false;
  if (window.innerWidth < 1024) return false;
  if (typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches) {
    return false;
  }
  return true;
}

function easeOutExpo(t: number): number {
  return t >= 1 ? 1 : 1 - Math.pow(2, -10 * t);
}

/**
 * Generates a wide, silky-soft oval shadow fading smoothly from 0.5 black alpha in the center
 * down to 0.0 transparency at the edges with zero hard cutoff.
 */
function createSoftOvalShadowTexture(): THREE.CanvasTexture {
  const w = 512;
  const h = 320;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, w, h);

  ctx.save();
  ctx.translate(w / 2, h / 2);
  ctx.scale(1, h / w);
  const r = w * 0.48;
  const grad = ctx.createRadialGradient(0, 0, 0, 0, 0, r);
  grad.addColorStop(0.0, 'rgba(0, 0, 0, 0.5)');
  grad.addColorStop(0.28, 'rgba(0, 0, 0, 0.44)');
  grad.addColorStop(0.55, 'rgba(0, 0, 0, 0.24)');
  grad.addColorStop(0.78, 'rgba(0, 0, 0, 0.08)');
  grad.addColorStop(1.0, 'rgba(0, 0, 0, 0.0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Desktop-only clean hero poster showcase:
 * ONLY Omega-Archon placed inside the right-center / lower-right zone over a soft
 * feathered oval black shadow (max opacity 0.5 fading smoothly to transparent).
 * Slides in once and locks 100% still.
 */
export class TitleHeroShowcase {
  public readonly scene: THREE.Scene;
  public readonly camera: THREE.PerspectiveCamera;

  private stageRoot = new THREE.Group();
  private omegaHolder = new THREE.Group();
  private carAnchor = new THREE.Group();
  private omegaRig!: CombatCarRig;
  private textures: ProceduralTextures;
  private isSoftwareGl: boolean;
  private currentCarId: CarId;
  private currentPaintId: string;
  private currentFinish: HullFinish;
  private currentHeadlightId: HeadlightId;
  private shadowTex: THREE.CanvasTexture;
  private shadowMat: THREE.MeshBasicMaterial;
  private shadowMesh: THREE.Mesh;
  private lastAnchorSignature = '';
  private targetAnchorX = 0;
  private targetAnchorY = 0;
  private targetAnchorScale = 1;
  private hasMeasuredAnchor = false;
  private anchorSettleTimer = 0;
  private anchorCheckCooldown = 0;
  private readonly restCamera: THREE.PerspectiveCamera;
  private readonly shadowBaseOffsetY = -0.6;

  private entranceTime = 0;
  private audioFired = false;
  private waitingGesture = false;
  private gestureCleanup: (() => void) | null = null;
  private active = true;
  private disposed = false;

  // Positioned cleanly inside the user's circled right-side area
  private readonly omegaRest = new THREE.Vector3(4.15, -1.35, 2.2);
  private readonly omegaRestRot = new THREE.Euler(0.04, -0.54, 0.04);
  private readonly omegaScale = 1.62;

  // Interactive hover camera & hover-car state (60+ FPS damped lerp)
  private hoverTarget: TitleMenuHoverTarget = 'idle';
  private readonly baseCamPos = new THREE.Vector3(0.35, -0.15, 22.0);
  private readonly baseCamLook = new THREE.Vector3(1.35, -0.15, 0);
  private curCamPos = new THREE.Vector3(0.35, -0.15, 22.0);
  private curCamLook = new THREE.Vector3(1.35, -0.15, 0);
  private curPitchOffset = 0;
  private curYawOffset = 0;
  private curLiftOffset = 0;
  private curThrust = 1.0;

  constructor(
    environmentTex: THREE.Texture | null,
    textures: ProceduralTextures,
    isSoftwareGl: boolean,
    aspect: number,
    initialCarId: CarId = 'omega_archon',
    initialPaint: PaintOption = OMEGA_PAINT,
    initialFinish: HullFinish = 'metallic',
    initialHeadlightId: HeadlightId = 'halogen_oem',
  ) {
    this.textures = textures;
    this.isSoftwareGl = isSoftwareGl;
    this.currentCarId = initialCarId;
    this.currentPaintId = initialPaint.id;
    this.currentFinish = initialFinish;
    this.currentHeadlightId = initialHeadlightId;

    this.scene = new THREE.Scene();
    if (environmentTex) {
      this.scene.environment = environmentTex;
    }

    // Subtle low-angle hero lens for crisp, grounded poster depth
    this.camera = new THREE.PerspectiveCamera(34, Math.max(1, aspect), 0.5, 160);
    this.camera.position.set(0.35, -0.15, 22.0);
    this.camera.lookAt(1.35, -0.15, 0);

    // Reference idle camera used strictly to compute exact rest-pose vertical centering
    this.restCamera = new THREE.PerspectiveCamera(34, Math.max(1, aspect), 0.5, 160);
    this.restCamera.position.copy(this.baseCamPos);
    this.restCamera.lookAt(this.baseCamLook);
    this.restCamera.updateMatrixWorld(true);

    // Clean, balanced studio lighting — sharp reflections, zero glare washout
    const hemi = new THREE.HemisphereLight(0x93c5fd, 0x0f172a, 0.95);
    this.scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xf1f5f9, 1.9);
    keyLight.position.set(-10, 12, 16);
    keyLight.castShadow = false;
    this.scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x93c5fd, 1.35);
    rimLight.position.set(14, 9, -12);
    rimLight.castShadow = false;
    this.scene.add(rimLight);

    const kickerLight = new THREE.DirectionalLight(0xe2e8f0, 0.65);
    kickerLight.position.set(-14, 3, -8);
    kickerLight.castShadow = false;
    this.scene.add(kickerLight);

    this.scene.add(this.stageRoot);

    // Soft feathered oval black shadow directly beneath/behind hero car (max 0.5 opacity -> 0.0)
    this.shadowTex = createSoftOvalShadowTexture();
    this.shadowMat = new THREE.MeshBasicMaterial({
      map: this.shadowTex,
      transparent: true,
      opacity: 1,
      depthWrite: false,
      depthTest: false,
    });
    this.shadowMesh = new THREE.Mesh(new THREE.PlaneGeometry(14.5, 9.2), this.shadowMat);
    this.shadowMesh.position.set(this.omegaRest.x, this.omegaRest.y - 0.6, this.omegaRest.z - 2.6);
    this.shadowMesh.renderOrder = -1;
    this.stageRoot.add(this.shadowMesh);

    // Hero car (clean — zero headlight cones, flames, smoke, or glare lights)
    this.omegaHolder.scale.setScalar(this.omegaScale);
    this.omegaHolder.renderOrder = 1;
    this.omegaHolder.add(this.carAnchor);
    this.stageRoot.add(this.omegaHolder);
    this.mountCar(initialCarId, initialPaint, initialFinish, initialHeadlightId);

    this.resize(aspect);
    this.resetEntrance(true);
  }

  private mountCar(
    carId: CarId,
    paint: PaintOption,
    finish: HullFinish,
    headlightId: HeadlightId = this.currentHeadlightId,
  ): void {
    const rig = buildCombatCar(carId, paint, this.textures, this.isSoftwareGl, false, false);
    rig.hpBarGroup.visible = false;
    rig.nitroFlames.forEach((fl) => {
      fl.visible = false;
    });
    rig.jumpJets.forEach((jj) => {
      jj.visible = false;
    });
    rig.headlightLights.forEach((l) => {
      l.visible = false;
    });
    rig.frontWheels.forEach((w) => {
      w.rotation.y = 0.22;
    });
    rig.setFinish?.(finish);
    rig.setHeadlightSpec?.(headlightId);

    this.omegaRig = rig;
    this.currentCarId = carId;
    this.currentPaintId = paint.id;
    this.currentFinish = finish;
    this.currentHeadlightId = headlightId;
    this.carAnchor.position.set(0, 0, 0);
    this.carAnchor.scale.setScalar(1);
    this.carAnchor.add(rig.root);
    this.lastAnchorSignature = '';
    this.hasMeasuredAnchor = false;
    this.targetAnchorX = 0;
    this.targetAnchorY = 0;
    this.targetAnchorScale = 1;
    this.anchorSettleTimer = 10.0;
    this.anchorCheckCooldown = 0.12;
    this.recomputeVerticalAnchor(true);
  }

  private getTopBarOffsetPx(): number {
    if (typeof document === 'undefined') return 56;
    const header = document.querySelector('header');
    if (header) {
      const h = header.getBoundingClientRect().height;
      if (h > 20 && h < 200) return h;
    }
    return 56;
  }

  private isVisibleFromRoot(obj: THREE.Object3D, root: THREE.Object3D): boolean {
    let cur: THREE.Object3D | null = obj;
    while (cur) {
      if (!cur.visible) return false;
      if (cur.userData?.excludeFromBounds) return false;
      if (cur === root) return true;
      cur = cur.parent;
    }
    return true;
  }

  /**
   * Computes a lightweight signature of all visible meshes in the mounted car rig so
   * vertical centering automatically re-runs whenever an async GLB swaps out fallback geometry.
   */
  private measureRigBoundsInRestSpace(): {
    signature: string;
    box: THREE.Box3 | null;
  } {
    const root = this.omegaRig?.root;
    if (!root) return { signature: 'none', box: null };

    root.updateMatrixWorld(true);
    const invRoot = new THREE.Matrix4().copy(root.matrixWorld).invert();
    const relMat = new THREE.Matrix4();
    const box = new THREE.Box3();
    const corner = new THREE.Vector3();
    let count = 0;
    let hash = 0;

    root.traverse((obj) => {
      if (!(obj as THREE.Mesh).isMesh) return;
      const mesh = obj as THREE.Mesh;
      if (!this.isVisibleFromRoot(mesh, root)) return;
      const mat = mesh.material as THREE.MeshBasicMaterial | undefined;
      if (mat && !Array.isArray(mat) && mat.map === this.textures.contactShadow) return;
      const geo = mesh.geometry;
      if (!geo) return;
      if (!geo.boundingBox) geo.computeBoundingBox();
      const gb = geo.boundingBox;
      if (!gb || gb.isEmpty()) return;

      relMat.multiplyMatrices(invRoot, mesh.matrixWorld);
      const { min, max } = gb;
      for (let ix = 0; ix < 2; ix++) {
        for (let iy = 0; iy < 2; iy++) {
          for (let iz = 0; iz < 2; iz++) {
            corner.set(
              ix === 0 ? min.x : max.x,
              iy === 0 ? min.y : max.y,
              iz === 0 ? min.z : max.z,
            );
            corner.applyMatrix4(relMat);
            box.expandByPoint(corner);
          }
        }
      }
      count += 1;
      hash += geo.uuid.charCodeAt(0) * 17 + (geo.attributes.position?.count ?? 0);
    });

    const bSig = count > 0
      ? `${box.min.y.toFixed(2)}:${box.max.y.toFixed(2)}`
      : 'empty';
    const vw = typeof window !== 'undefined' ? window.innerWidth : 1280;
    const vh = typeof window !== 'undefined' ? window.innerHeight : 720;
    const topPx = Math.round(this.getTopBarOffsetPx());
    return {
      signature: `${this.currentCarId}|${count}|${hash}|${bSig}|${vw}x${vh}|${topPx}|${this.restCamera.aspect.toFixed(3)}`,
      box: count > 0 ? box : null,
    };
  }

  /**
   * Aligns the car's REAL visual midpoint vertically halfway between the bottom of the
   * top HUD header bar and the bottom edge of the viewport, without touching any animations.
   */
  private recomputeVerticalAnchor(snap = false): void {
    const { signature, box } = this.measureRigBoundsInRestSpace();
    if (signature === this.lastAnchorSignature || !box) return;
    this.lastAnchorSignature = signature;

    const vh = typeof window !== 'undefined' ? Math.max(1, window.innerHeight) : 720;
    const topBarPx = this.getTopBarOffsetPx();
    // Top edge = NDC +1, bottom edge = NDC -1; midpoint of [topBarPx, vh] in NDC is -topBarPx / vh
    const targetNdcY = -THREE.MathUtils.clamp(topBarPx / vh, 0.0, 0.3);

    this.restCamera.position.copy(this.baseCamPos);
    this.restCamera.lookAt(this.baseCamLook);
    this.restCamera.updateMatrixWorld(true);

    const stageScale = this.stageRoot.scale.x;
    const stagePos = this.stageRoot.position;
    const restQuat = new THREE.Quaternion().setFromEuler(this.omegaRestRot);
    const omegaMat = new THREE.Matrix4();
    const stageMat = new THREE.Matrix4().compose(
      stagePos,
      new THREE.Quaternion(),
      new THREE.Vector3(stageScale, stageScale, stageScale),
    );
    const fullMat = new THREE.Matrix4();
    const p = new THREE.Vector3();
    const anchorVec = new THREE.Vector3();
    const scaleVec = new THREE.Vector3();

    const projectBoxNdc = (ox: number, oy: number, sMul: number) => {
      const effScale = this.omegaScale * sMul;
      scaleVec.set(effScale, effScale, effScale);
      anchorVec
        .set(ox, oy, 0)
        .applyQuaternion(restQuat)
        .multiplyScalar(this.omegaScale)
        .add(this.omegaRest);
      omegaMat.compose(anchorVec, restQuat, scaleVec);
      fullMat.multiplyMatrices(stageMat, omegaMat);

      let minX = Infinity;
      let maxX = -Infinity;
      let minY = Infinity;
      let maxY = -Infinity;
      const { min, max } = box;
      for (let ix = 0; ix < 2; ix++) {
        for (let iy = 0; iy < 2; iy++) {
          for (let iz = 0; iz < 2; iz++) {
            p.set(
              ix === 0 ? min.x : max.x,
              iy === 0 ? min.y : max.y,
              iz === 0 ? min.z : max.z,
            );
            p.applyMatrix4(fullMat);
            p.project(this.restCamera);
            if (p.x < minX) minX = p.x;
            if (p.x > maxX) maxX = p.x;
            if (p.y < minY) minY = p.y;
            if (p.y > maxY) maxY = p.y;
          }
        }
      }
      return { minX, maxX, minY, maxY };
    };

    // 1. Measure projected size at default car scale; only downscale oversized rigs (choppers, trucks, dropships)
    const baseProj = projectBoxNdc(0, 0, 1.0);
    const baseW = baseProj.maxX - baseProj.minX;
    const baseH = baseProj.maxY - baseProj.minY;
    const maxNdcW = 1.02;
    const maxNdcH = 1.02;
    let scaleMul = 1.0;
    if (Number.isFinite(baseW) && baseW > maxNdcW) {
      scaleMul = Math.min(scaleMul, maxNdcW / baseW);
    }
    if (Number.isFinite(baseH) && baseH > maxNdcH) {
      scaleMul = Math.min(scaleMul, maxNdcH / baseH);
    }
    scaleMul = THREE.MathUtils.clamp(scaleMul, 0.36, 1.0);

    const distToCam = this.baseCamPos.distanceTo(
      new THREE.Vector3().copy(this.omegaRest).multiplyScalar(stageScale).add(stagePos),
    );
    const visibleWorldH = 2 * distToCam * Math.tan(THREE.MathUtils.degToRad(this.restCamera.fov * 0.5));
    const visibleWorldW = visibleWorldH * Math.max(0.8, this.restCamera.aspect);
    const localToNdcY = (this.omegaScale * stageScale) / Math.max(0.001, visibleWorldH * 0.5);
    const localToNdcX = (this.omegaScale * stageScale) / Math.max(0.001, visibleWorldW * 0.5);

    // 2. Keep oversized vehicles inside the right showcase zone without clipping the right edge or left menu
    let offsetX = 0;
    let offsetY = this.targetAnchorY;
    if (scaleMul < 0.999) {
      const targetCenterX = 0.34;
      for (let iter = 0; iter < 3; iter++) {
        const proj = projectBoxNdc(offsetX, offsetY, scaleMul);
        if (!Number.isFinite(proj.minX) || !Number.isFinite(proj.maxX)) break;
        const midX = (proj.minX + proj.maxX) * 0.5;
        offsetX += (targetCenterX - midX) / Math.max(0.001, localToNdcX);
        if (proj.maxX > 0.94) offsetX -= (proj.maxX - 0.94) / Math.max(0.001, localToNdcX);
      }
      offsetX = THREE.MathUtils.clamp(offsetX, -4.0, 2.5);
    } else {
      const proj = projectBoxNdc(0, offsetY, 1.0);
      if (Number.isFinite(proj.maxX) && proj.maxX > 0.96) {
        offsetX = -((proj.maxX - 0.96) / Math.max(0.001, localToNdcX));
        offsetX = THREE.MathUtils.clamp(offsetX, -2.5, 0);
      }
    }

    // 3. Solve exact vertical midpoint between the top header bar and the bottom viewport edge
    for (let iter = 0; iter < 3; iter++) {
      const proj = projectBoxNdc(offsetX, offsetY, scaleMul);
      if (!Number.isFinite(proj.minY) || !Number.isFinite(proj.maxY)) break;
      const midNdcY = (proj.minY + proj.maxY) * 0.5;
      offsetY += (targetNdcY - midNdcY) / Math.max(0.001, localToNdcY);
    }

    this.targetAnchorScale = scaleMul;
    this.targetAnchorX = offsetX;
    this.targetAnchorY = THREE.MathUtils.clamp(offsetY, -6.0, 6.0);
    if (snap || !this.hasMeasuredAnchor) {
      this.carAnchor.scale.setScalar(this.targetAnchorScale);
      this.carAnchor.position.set(this.targetAnchorX, this.targetAnchorY, 0);
      this.hasMeasuredAnchor = true;
    }
  }

  public setCar(
    carId: CarId,
    paint: PaintOption,
    finish: HullFinish,
    headlightId: HeadlightId = this.currentHeadlightId,
  ): void {
    if (this.disposed) return;
    if (carId === this.currentCarId) {
      if (paint.id !== this.currentPaintId) {
        this.omegaRig.updatePaint(paint);
        this.currentPaintId = paint.id;
      }
      if (finish !== this.currentFinish) {
        this.omegaRig.setFinish?.(finish);
        this.currentFinish = finish;
      }
      if (headlightId !== this.currentHeadlightId) {
        this.omegaRig.setHeadlightSpec?.(headlightId);
        this.currentHeadlightId = headlightId;
      }
      return;
    }

    const prevRoot = this.omegaRig?.root;
    if (prevRoot) {
      this.carAnchor.remove(prevRoot);
      disposeSceneResources(prevRoot, { clearChildren: true, disposeTextures: false });
    }
    this.mountCar(carId, paint, finish, headlightId);
  }

  public setEnvironment(environmentTex: THREE.Texture | null): void {
    if (this.disposed) return;
    this.scene.environment = environmentTex;
  }

  public resize(aspect: number): void {
    const safeAspect = Math.max(0.8, aspect);
    this.camera.aspect = safeAspect;
    this.camera.updateProjectionMatrix();
    this.restCamera.aspect = safeAspect;
    this.restCamera.updateProjectionMatrix();

    const fit = THREE.MathUtils.clamp(safeAspect / 1.72, 0.74, 1.02);
    this.stageRoot.scale.setScalar(fit);
    this.stageRoot.position.set(
      THREE.MathUtils.lerp(1.25, 0.1, THREE.MathUtils.clamp((safeAspect - 1.25) / 0.55, 0, 1)),
      0,
      0,
    );
    this.lastAnchorSignature = '';
    this.recomputeVerticalAnchor(true);
  }

  public resetEntrance(playAudio = true): void {
    this.entranceTime = 0;
    this.audioFired = false;
    this.waitingGesture = false;
    this.clearGestureListener();

    this.omegaHolder.position.set(this.omegaRest.x + 14.0, this.omegaRest.y, this.omegaRest.z);
    this.omegaHolder.rotation.copy(this.omegaRestRot);
    this.shadowMat.opacity = 0;

    if (playAudio && isDesktopShowcaseViewport()) {
      this.armFirstGestureAudioSting();
    }
  }

  public setHoverTarget(target: TitleMenuHoverTarget): void {
    this.hoverTarget = target;
  }

  private clearGestureListener(): void {
    if (this.gestureCleanup) {
      this.gestureCleanup();
      this.gestureCleanup = null;
    }
  }

  private armFirstGestureAudioSting(): void {
    this.waitingGesture = true;
    const triggerOnce = () => {
      this.clearGestureListener();
      if (this.disposed || !this.active || !isDesktopShowcaseViewport()) return;
      soundEngine.unlock();
      if (this.waitingGesture) {
        this.waitingGesture = false;
        soundEngine.playCarPassBy(this.currentCarId, 60, 0.45);
      }
    };
    window.addEventListener('pointerdown', triggerOnce, { once: true });
    window.addEventListener('keydown', triggerOnce, { once: true });
    this.gestureCleanup = () => {
      window.removeEventListener('pointerdown', triggerOnce);
      window.removeEventListener('keydown', triggerOnce);
    };
  }

  public update(dt: number, elapsed: number, visible: boolean): void {
    const canShow = visible && isDesktopShowcaseViewport();
    this.active = canShow;
    if (!canShow) return;

    this.entranceTime += dt;
    const t = this.entranceTime;

    if (soundEngine.isUnlocked() && !this.audioFired && t >= 0.05) {
      this.audioFired = true;
      this.waitingGesture = false;
      this.clearGestureListener();
      soundEngine.playCarPassBy(this.currentCarId, 62, 0.45);
    }

    // Smooth interactive camera & hover-car reaction on menu item hover
    let dstCamX = this.baseCamPos.x;
    let dstCamY = this.baseCamPos.y;
    let dstCamZ = this.baseCamPos.z;
    let dstLookX = this.baseCamLook.x;
    let dstLookY = this.baseCamLook.y;
    let dstLookZ = this.baseCamLook.z;
    let dstPitch = 0;
    let dstYaw = 0;
    let dstLift = 0;
    let dstThrust = 1.0;

    if (this.hoverTarget === 'career') {
      // Wide cinematic establishing angle; thrusters pulse slightly brighter
      dstCamX = 0.95;
      dstCamY = 0.25;
      dstCamZ = 23.6;
      dstLookX = 1.65;
      dstLookY = -0.05;
      dstLift = 0.14;
      dstThrust = 1.42;
    } else if (this.hoverTarget === 'quick_race') {
      // Ready-for-launch crouch: car pitches forward, camera shifts lower & closer
      dstCamX = 0.05;
      dstCamY = -0.62;
      dstCamZ = 20.4;
      dstLookX = 1.85;
      dstLookY = -0.35;
      dstPitch = 0.075;
      dstLift = -0.18;
      dstThrust = 1.56;
    } else if (this.hoverTarget === 'garage') {
      // Smooth zoom closer toward gullwing doors & hull details
      dstCamX = 2.35;
      dstCamY = -0.25;
      dstCamZ = 16.5;
      dstLookX = 3.75;
      dstLookY = -0.85;
      dstLookZ = 1.5;
      dstYaw = 0.14;
      dstThrust = 1.12;
    } else if (this.hoverTarget === 'settings') {
      dstCamX = 0.55;
      dstCamY = 0.05;
      dstCamZ = 21.8;
      dstLookX = 1.45;
      dstLookY = -0.1;
      dstThrust = 1.0;
    }

    const camLambda = 4.6;
    this.curCamPos.x = THREE.MathUtils.damp(this.curCamPos.x, dstCamX, camLambda, dt);
    this.curCamPos.y = THREE.MathUtils.damp(this.curCamPos.y, dstCamY, camLambda, dt);
    this.curCamPos.z = THREE.MathUtils.damp(this.curCamPos.z, dstCamZ, camLambda, dt);
    this.curCamLook.x = THREE.MathUtils.damp(this.curCamLook.x, dstLookX, camLambda, dt);
    this.curCamLook.y = THREE.MathUtils.damp(this.curCamLook.y, dstLookY, camLambda, dt);
    this.curCamLook.z = THREE.MathUtils.damp(this.curCamLook.z, dstLookZ, camLambda, dt);
    this.camera.position.copy(this.curCamPos);
    this.camera.lookAt(this.curCamLook);

    this.curPitchOffset = THREE.MathUtils.damp(this.curPitchOffset, dstPitch, 5.2, dt);
    this.curYawOffset = THREE.MathUtils.damp(this.curYawOffset, dstYaw, 5.2, dt);
    this.curLiftOffset = THREE.MathUtils.damp(this.curLiftOffset, dstLift, 4.8, dt);
    this.curThrust = THREE.MathUtils.damp(this.curThrust, dstThrust, 5.0, dt);

    // One-shot smooth entrance into the right-side hero zone, then subtle anti-gravity hover suspension
    const p = THREE.MathUtils.clamp(t / 1.05, 0, 1);
    const ease = easeOutExpo(p);
    const hoverWave = Math.sin(elapsed * 2.25);
    const hoverLift = (hoverWave * 0.085 + this.curLiftOffset) * ease;

    if (p < 1) {
      this.omegaHolder.position.set(
        THREE.MathUtils.lerp(this.omegaRest.x + 14.0, this.omegaRest.x, ease),
        this.omegaRest.y + hoverLift,
        this.omegaRest.z,
      );
      this.omegaHolder.rotation.set(
        this.omegaRestRot.x + (Math.sin(elapsed * 1.55) * 0.011 + this.curPitchOffset) * ease,
        THREE.MathUtils.lerp(this.omegaRestRot.y - 0.22, this.omegaRestRot.y + this.curYawOffset, ease),
        this.omegaRestRot.z + (1 - ease) * 0.04 + Math.cos(elapsed * 1.85) * 0.014 * ease,
      );
      for (const w of this.omegaRig.allWheelSpinners) w.rotation.x += (1 - ease) * 24 * dt;
    } else {
      this.omegaHolder.position.set(this.omegaRest.x, this.omegaRest.y + hoverLift, this.omegaRest.z);
      this.omegaHolder.rotation.set(
        this.omegaRestRot.x + Math.sin(elapsed * 1.55) * 0.011 + this.curPitchOffset,
        this.omegaRestRot.y + this.curYawOffset,
        this.omegaRestRot.z + Math.cos(elapsed * 1.85) * 0.014,
      );
    }

    // Re-measure when an async GLB replaces fallback geometry so every car stays dead-center
    if (this.anchorSettleTimer > 0) {
      this.anchorSettleTimer = Math.max(0, this.anchorSettleTimer - dt);
      this.anchorCheckCooldown -= dt;
      if (this.anchorCheckCooldown <= 0) {
        this.anchorCheckCooldown = 0.16;
        this.recomputeVerticalAnchor(false);
      }
    }
    this.carAnchor.position.x = THREE.MathUtils.damp(
      this.carAnchor.position.x,
      this.targetAnchorX,
      10.0,
      dt,
    );
    this.carAnchor.position.y = THREE.MathUtils.damp(
      this.carAnchor.position.y,
      this.targetAnchorY,
      10.0,
      dt,
    );
    const curAnchorScale = THREE.MathUtils.damp(
      this.carAnchor.scale.x,
      this.targetAnchorScale,
      10.0,
      dt,
    );
    this.carAnchor.scale.setScalar(curAnchorScale);

    // Drive quad hover-turbine shader plumes, ion rotors, and shockwave rings
    this.omegaRig.setHoverThrust?.(this.curThrust);
    this.omegaRig.onAnimate?.(dt, elapsed, 0);

    // Fade the feathered oval 0.5 black shadow gently in sync under the centered car
    this.shadowMat.opacity = ease * (0.94 - hoverWave * 0.06);
    this.shadowMesh.scale.setScalar(Math.max(0.65, curAnchorScale));
    this.shadowMesh.position.set(
      this.omegaHolder.position.x + this.carAnchor.position.x * this.omegaScale,
      this.omegaRest.y + this.carAnchor.position.y * this.omegaScale + this.shadowBaseOffsetY * curAnchorScale,
      this.omegaRest.z - 2.6,
    );
  }

  public dispose(): void {
    this.disposed = true;
    this.clearGestureListener();
    this.shadowTex.dispose();
    this.shadowMat.dispose();
    this.shadowMesh.geometry.dispose();
    disposeSceneResources(this.scene, { clearChildren: true });
  }
}
