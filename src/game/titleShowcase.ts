import * as THREE from 'three';
import { buildCombatCar, CombatCarRig } from './models';
import { ProceduralTextures } from './textures';
import { soundEngine } from './audio';
import { PaintOption } from './types';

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
  private omegaRig: CombatCarRig;
  private shadowTex: THREE.CanvasTexture;
  private shadowMat: THREE.MeshBasicMaterial;
  private shadowMesh: THREE.Mesh;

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

  constructor(
    environmentTex: THREE.Texture | null,
    textures: ProceduralTextures,
    isSoftwareGl: boolean,
    aspect: number,
  ) {
    this.scene = new THREE.Scene();
    if (environmentTex) {
      this.scene.environment = environmentTex;
    }

    // Subtle low-angle hero lens for crisp, grounded poster depth
    this.camera = new THREE.PerspectiveCamera(34, Math.max(1, aspect), 0.5, 160);
    this.camera.position.set(0.35, -0.15, 22.0);
    this.camera.lookAt(1.35, -0.15, 0);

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

    // Soft feathered oval black shadow directly beneath/behind Omega-Archon (max 0.5 opacity -> 0.0)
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

    // Hero Omega-Archon (clean — zero headlight cones, flames, smoke, or glare lights)
    this.omegaRig = buildCombatCar('omega_archon', OMEGA_PAINT, textures, isSoftwareGl, false, false);
    this.omegaRig.hpBarGroup.visible = false;
    this.omegaRig.nitroFlames.forEach((fl) => {
      fl.visible = false;
    });
    this.omegaRig.jumpJets.forEach((jj) => {
      jj.visible = false;
    });
    this.omegaRig.headlightLights.forEach((l) => {
      l.visible = false;
    });
    this.omegaRig.frontWheels.forEach((w) => {
      w.rotation.y = 0.22;
    });

    this.omegaHolder.add(this.omegaRig.root);
    this.omegaHolder.scale.setScalar(this.omegaScale);
    this.omegaHolder.renderOrder = 1;
    this.stageRoot.add(this.omegaHolder);

    this.resize(aspect);
    this.resetEntrance(true);
  }

  public resize(aspect: number): void {
    const safeAspect = Math.max(0.8, aspect);
    this.camera.aspect = safeAspect;
    this.camera.updateProjectionMatrix();

    const fit = THREE.MathUtils.clamp(safeAspect / 1.72, 0.74, 1.02);
    this.stageRoot.scale.setScalar(fit);
    this.stageRoot.position.set(
      THREE.MathUtils.lerp(1.25, 0.1, THREE.MathUtils.clamp((safeAspect - 1.25) / 0.55, 0, 1)),
      0,
      0,
    );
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
        soundEngine.playCarPassBy('omega_archon', 60, 0.45);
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
      soundEngine.playCarPassBy('omega_archon', 62, 0.45);
    }

    // One-shot smooth entrance into the right-side hero zone, then subtle anti-gravity hover suspension
    const p = THREE.MathUtils.clamp(t / 1.05, 0, 1);
    const ease = easeOutExpo(p);
    const hoverWave = Math.sin(elapsed * 2.25);
    const hoverLift = hoverWave * 0.085 * ease;

    if (p < 1) {
      this.omegaHolder.position.set(
        THREE.MathUtils.lerp(this.omegaRest.x + 14.0, this.omegaRest.x, ease),
        this.omegaRest.y + hoverLift,
        this.omegaRest.z,
      );
      this.omegaHolder.rotation.set(
        this.omegaRestRot.x + Math.sin(elapsed * 1.55) * 0.011 * ease,
        THREE.MathUtils.lerp(this.omegaRestRot.y - 0.22, this.omegaRestRot.y, ease),
        this.omegaRestRot.z + (1 - ease) * 0.04 + Math.cos(elapsed * 1.85) * 0.014 * ease,
      );
      for (const w of this.omegaRig.allWheelSpinners) w.rotation.x += (1 - ease) * 24 * dt;
    } else {
      this.omegaHolder.position.set(this.omegaRest.x, this.omegaRest.y + hoverLift, this.omegaRest.z);
      this.omegaHolder.rotation.set(
        this.omegaRestRot.x + Math.sin(elapsed * 1.55) * 0.011,
        this.omegaRestRot.y,
        this.omegaRestRot.z + Math.cos(elapsed * 1.85) * 0.014,
      );
    }

    // Drive quad hover-turbine shader plumes, ion rotors, and shockwave rings
    this.omegaRig.onAnimate?.(dt, elapsed, 0);

    // Fade the feathered oval 0.5 black shadow gently in sync under Omega-Archon
    this.shadowMat.opacity = ease * (0.94 - hoverWave * 0.06);
    this.shadowMesh.position.set(
      this.omegaHolder.position.x,
      this.omegaRest.y - 0.6,
      this.omegaRest.z - 2.6,
    );
  }

  public dispose(): void {
    this.disposed = true;
    this.clearGestureListener();
    this.shadowTex.dispose();
    this.shadowMat.dispose();
    this.shadowMesh.geometry.dispose();
    this.scene.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const m = obj as THREE.Mesh;
        if (!m.userData.sharedGeometry) m.geometry?.dispose();
        if (!m.userData.sharedMaterial) {
          if (Array.isArray(m.material)) m.material.forEach((mat) => mat.dispose());
          else m.material?.dispose();
        }
      }
    });
  }
}
