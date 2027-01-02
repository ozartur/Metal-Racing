import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RectAreaLightUniformsLib } from 'three/addons/lights/RectAreaLightUniformsLib.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import {
  ANALOG_SYNTH_BLOOM,
  applyToneMappingAndBloom,
  createColorGradingPass,
  isColorGradingEnabled,
  subscribeColorGrading,
  syncColorGradingPass,
} from '../game/colorGrading';
import { buildCombatCar, CombatCarRig, isCustomGlbCar } from '../game/models';
import { createProceduralTextures } from '../game/textures';
import {
  disposeSceneResources,
  prewarmSceneAsync,
  yieldFrame,
} from '../game/sceneLifecycle';
import {
  CAR_CATALOG,
  CarId,
  FrontWeaponId,
  HullFinish,
  Language,
  PAINT_OPTIONS,
  PaintId,
} from '../game/types';
import {
  getActiveGraphicsSettings,
  getEffectivePixelRatio,
  getEffectiveShadowMapSize,
} from '../game/graphicsSettings';
import {
  buildGarageEnvironment,
  GarageHotspot,
  GarageHotspotTab,
} from '../game/garageEnvironment';

export type { HullFinish };

interface CarShowcase3DProps {
  carId: CarId;
  paintId: PaintId;
  frontWeaponId?: FrontWeaponId;
  finish?: HullFinish;
  demoActive?: boolean;
  cameraZoom?: number;
  highlightRoofGun?: boolean;
  language?: Language;
  className?: string;
  onReady?: () => void;
  onOpenTab?: (tab: GarageHotspotTab) => void;
}

interface GarageLoadState {
  visible: boolean;
  fadingOut: boolean;
  progress: number;
  phase: 'clearing' | 'loading' | 'shaders' | 'ready';
  carName: string;
}

const MAX_SHOWCASE_PARTICLES = 72;
const MIN_USER_DIST_OFFSET = -3.8;
const MAX_USER_DIST_OFFSET = 3.6;

const ROOF_Y_BY_CAR: Partial<Record<CarId, number>> = {
  dirt_devil: 1.48,
  marauder: 1.42,
  battle_trak: 1.72,
  air_blade: 1.08,
  havoc_titan: 1.88,
  selene_cyber: 1.62,
  omega_archon: 1.9,
};

function createAutomotiveStudioEnv(renderer: THREE.WebGLRenderer): THREE.WebGLRenderTarget {
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();

  // Matches src/game/engine.ts dark automotive PMREM studio so cars keep rich contrast & saturated paint
  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color(0x060911);

  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  const groundCard = new THREE.Mesh(
    track(new THREE.PlaneGeometry(80, 80)),
    track(new THREE.MeshBasicMaterial({ color: 0x05080f })),
  );
  groundCard.rotation.x = -Math.PI / 2;
  groundCard.position.y = -6;
  envScene.add(groundCard);

  const horizonBand = new THREE.Mesh(
    track(new THREE.CylinderGeometry(28, 28, 7.5, 32, 1, true)),
    track(new THREE.MeshBasicMaterial({ color: 0x1e2f4d, side: THREE.BackSide })),
  );
  horizonBand.position.y = 1.2;
  envScene.add(horizonBand);

  const skyDome = new THREE.Mesh(
    track(new THREE.SphereGeometry(28, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.48)),
    track(new THREE.MeshBasicMaterial({ color: 0x19253b, side: THREE.BackSide })),
  );
  envScene.add(skyDome);

  // Crisp studio light strips for razor-sharp automotive clearcoat & metallic reflections
  const keyStrip = new THREE.Mesh(
    track(new THREE.PlaneGeometry(24, 2.8)),
    track(new THREE.MeshBasicMaterial({ color: 0xfff3dc })),
  );
  keyStrip.position.set(12, 15, 10);
  keyStrip.lookAt(0, 0, 0);
  envScene.add(keyStrip);

  const rimStrip = new THREE.Mesh(
    track(new THREE.PlaneGeometry(22, 2.1)),
    track(new THREE.MeshBasicMaterial({ color: 0x80ccff })),
  );
  rimStrip.position.set(-14, 10, -12);
  rimStrip.lookAt(0, 0, 0);
  envScene.add(rimStrip);

  const accentStrip = new THREE.Mesh(
    track(new THREE.PlaneGeometry(14, 1.6)),
    track(new THREE.MeshBasicMaterial({ color: 0xffb347 })),
  );
  accentStrip.position.set(14, 6.5, -13);
  accentStrip.lookAt(0, 0, 0);
  envScene.add(accentStrip);

  const zenithStrip = new THREE.Mesh(
    track(new THREE.PlaneGeometry(18, 3.6)),
    track(new THREE.MeshBasicMaterial({ color: 0xdbeafe })),
  );
  zenithStrip.position.set(0, 22, 0);
  zenithStrip.rotation.x = Math.PI / 2;
  envScene.add(zenithStrip);

  const envRT = pmrem.fromScene(envScene, 0.032);
  disposables.forEach((d) => d.dispose());
  pmrem.dispose();
  return envRT;
}

function createTurntableTextures(maxAniso: number): {
  map: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
} {
  const size = 1024;
  const cx = size / 2;
  const cy = size / 2;

  const albedoCanvas = document.createElement('canvas');
  albedoCanvas.width = size;
  albedoCanvas.height = size;
  const ctx = albedoCanvas.getContext('2d')!;

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rctx = roughCanvas.getContext('2d')!;

  // Deep matte-satin brushed slate deck base
  const bgGrad = ctx.createRadialGradient(cx, cy, 40, cx, cy, cx);
  bgGrad.addColorStop(0.0, '#131a27');
  bgGrad.addColorStop(0.55, '#0c121c');
  bgGrad.addColorStop(0.92, '#080c14');
  bgGrad.addColorStop(1.0, '#05080f');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, size, size);

  rctx.fillStyle = '#8d8d8d';
  rctx.fillRect(0, 0, size, size);

  // Subtle concentric machined brushing grooves
  for (let r = 64; r < cx - 8; r += 3) {
    const shade = (Math.sin(r * 0.37) * 0.5 + 0.5) * 0.04;
    ctx.strokeStyle = `rgba(148, 163, 184, ${shade.toFixed(3)})`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();

    const rTone = 118 + Math.round(Math.sin(r * 0.29) * 28);
    rctx.strokeStyle = `rgb(${rTone},${rTone},${rTone})`;
    rctx.lineWidth = 1.5;
    rctx.beginPath();
    rctx.arc(cx, cy, r, 0, Math.PI * 2);
    rctx.stroke();
  }

  // Crisp precision radial calibration ticks
  ctx.save();
  ctx.translate(cx, cy);
  for (let i = 0; i < 72; i++) {
    const major = i % 6 === 0;
    const inner = major ? cx - 64 : cx - 44;
    const outer = cx - 24;
    ctx.strokeStyle = major ? 'rgba(255, 157, 0, 0.38)' : 'rgba(148, 163, 184, 0.16)';
    ctx.lineWidth = major ? 2.5 : 1.25;
    ctx.beginPath();
    ctx.moveTo(inner, 0);
    ctx.lineTo(outer, 0);
    ctx.stroke();
    ctx.rotate((Math.PI * 2) / 72);
  }
  ctx.restore();

  // Inner technical ring & crosshair lines
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.18)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(cx, cy, cx * 0.72, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(cx, cy, cx * 0.91, 0, Math.PI * 2);
  ctx.stroke();

  // Darker brushed outer bezel track
  rctx.strokeStyle = '#525252';
  rctx.lineWidth = 18;
  rctx.beginPath();
  rctx.arc(cx, cy, cx * 0.91, 0, Math.PI * 2);
  rctx.stroke();

  const map = new THREE.CanvasTexture(albedoCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = maxAniso;

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.anisotropy = maxAniso;

  return { map, roughnessMap };
}

function buildRoofWeaponPreview(weaponId: FrontWeaponId): THREE.Group {
  const group = new THREE.Group();
  const darkMetal = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    metalness: 0.85,
    roughness: 0.28,
  });
  const gunSteel = new THREE.MeshStandardMaterial({
    color: 0x475569,
    metalness: 0.9,
    roughness: 0.22,
  });

  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.38, 0.14, 16), darkMetal);
  base.castShadow = true;
  group.add(base);

  if (weaponId === 'plasma') {
    const glowMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0ea5e9,
      emissiveIntensity: 2.2,
      roughness: 0.2,
    });
    const housing = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.22, 0.62), darkMetal);
    housing.position.y = 0.18;
    group.add(housing);

    [-0.17, 0.17].forEach((x) => {
      const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.075, 0.92, 12), gunSteel);
      barrel.rotation.x = Math.PI / 2;
      barrel.position.set(x, 0.19, 0.48);
      group.add(barrel);

      const coil = new THREE.Mesh(new THREE.TorusGeometry(0.08, 0.022, 8, 16), glowMat);
      coil.position.set(x, 0.19, 0.72);
      group.add(coil);
    });
  } else if (weaponId === 'missile') {
    const warheadMat = new THREE.MeshStandardMaterial({
      color: 0xf97316,
      emissive: 0xea580c,
      emissiveIntensity: 1.6,
      roughness: 0.3,
    });
    const pod = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.34, 0.78), darkMetal);
    pod.position.y = 0.24;
    group.add(pod);

    [
      [-0.16, 0.31],
      [0.16, 0.31],
      [-0.16, 0.16],
      [0.16, 0.16],
    ].forEach(([x, y]) => {
      const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.84, 12), gunSteel);
      tube.rotation.x = Math.PI / 2;
      tube.position.set(x, y, 0.06);
      group.add(tube);

      const tip = new THREE.Mesh(new THREE.ConeGeometry(0.062, 0.14, 10), warheadMat);
      tip.rotation.x = Math.PI / 2;
      tip.position.set(x, y, 0.48);
      group.add(tip);
    });
  } else if (weaponId === 'scatter') {
    const bandMat = new THREE.MeshStandardMaterial({
      color: 0xef4444,
      emissive: 0xdc2626,
      emissiveIntensity: 1.5,
      roughness: 0.25,
    });
    const rack = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.24, 0.56), darkMetal);
    rack.position.y = 0.2;
    group.add(rack);

    [-0.26, 0, 0.26].forEach((x, idx) => {
      const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.09, 0.96, 12), gunSteel);
      tube.rotation.x = Math.PI / 2;
      tube.rotation.y = (idx - 1) * 0.1;
      tube.position.set(x, 0.22, 0.36);
      group.add(tube);

      const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.095, 0.1, 12), bandMat);
      ring.rotation.x = Math.PI / 2;
      ring.position.set(x, 0.22, 0.72);
      group.add(ring);
    });
  } else {
    const laserCore = new THREE.MeshStandardMaterial({
      color: 0x00f0ff,
      emissive: 0x00f0ff,
      emissiveIntensity: 2.8,
      roughness: 0.15,
    });
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.24, 0.85), darkMetal);
    body.position.y = 0.2;
    group.add(body);

    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.14, 1.15), gunSteel);
    rail.position.set(0, 0.22, 0.52);
    group.add(rail);

    const beamCore = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 1.05, 12), laserCore);
    beamCore.rotation.x = Math.PI / 2;
    beamCore.position.set(0, 0.24, 0.58);
    group.add(beamCore);
  }

  return group;
}

export const CarShowcase3D: React.FC<CarShowcase3DProps> = ({
  carId,
  paintId,
  frontWeaponId,
  finish = 'metallic',
  demoActive = true,
  cameraZoom = 7.4,
  highlightRoofGun = false,
  language = 'en',
  className = '',
  onReady,
  onOpenTab,
}) => {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const tooltipRef = useRef<HTMLDivElement | null>(null);
  const onReadyRef = useRef(onReady);
  onReadyRef.current = onReady;
  const onOpenTabRef = useRef(onOpenTab);
  onOpenTabRef.current = onOpenTab;
  const [hoveredHotspot, setHoveredHotspot] = useState<{
    id: GarageHotspot['id'];
    title: string;
    hint: string;
    accent: 'amber' | 'cyan';
  } | null>(null);
  const didNotifyReadyRef = useRef(false);
  const suppressFirstOverlayRef = useRef(Boolean(onReady));
  const [loadState, setLoadState] = useState<GarageLoadState>(() => {
    const spec = CAR_CATALOG.find((c) => c.id === carId) ?? CAR_CATALOG[0];
    return {
      visible: !onReady,
      fadingOut: false,
      progress: 8,
      phase: 'clearing',
      carName: spec.name,
    };
  });
  const carIdRef = useRef<CarId>(carId);
  const paintIdRef = useRef<PaintId>(paintId);
  const weaponIdRef = useRef<FrontWeaponId | undefined>(frontWeaponId);
  const finishRef = useRef<HullFinish>(finish);
  const demoActiveRef = useRef<boolean>(demoActive);
  const highlightGunRef = useRef<boolean>(highlightRoofGun);
  const targetDistRef = useRef<number>(cameraZoom);
  const languageRef = useRef<Language>(language);
  const rebuildCarRef = useRef<(() => void) | null>(null);
  const updatePaintRef = useRef<(() => void) | null>(null);
  const updateFinishRef = useRef<(() => void) | null>(null);

  carIdRef.current = carId;
  paintIdRef.current = paintId;
  weaponIdRef.current = frontWeaponId;
  finishRef.current = finish;
  demoActiveRef.current = demoActive;
  highlightGunRef.current = highlightRoofGun;
  targetDistRef.current = cameraZoom;
  languageRef.current = language;

  useEffect(() => {
    rebuildCarRef.current?.();
  }, [carId, frontWeaponId]);

  useEffect(() => {
    updatePaintRef.current?.();
  }, [paintId]);

  useEffect(() => {
    updateFinishRef.current?.();
  }, [finish]);

  useEffect(() => {
    const container = hostRef.current;
    if (!container) return;

    const isSoftwareGl = (() => {
      const probe = document.createElement('canvas').getContext('webgl2');
      if (!probe) return true;
      const ext = probe.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : probe.RENDERER;
      const gpu = String(probe.getParameter(param));
      probe.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    const gfx = getActiveGraphicsSettings();
    const shadowSize = getEffectiveShadowMapSize(isSoftwareGl, gfx);
    const pixelRatio = getEffectivePixelRatio(isSoftwareGl, gfx);
    const BASE_GARAGE_EXPOSURE = 1.12;
    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl && gfx.preset !== 'low',
      alpha: false,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = BASE_GARAGE_EXPOSURE;
    renderer.setPixelRatio(pixelRatio);
    renderer.shadowMap.enabled = shadowSize > 0;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const width = container.clientWidth || 480;
    const height = container.clientHeight || 320;
    renderer.setSize(width, height);
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.touchAction = 'none';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0b1220);
    scene.fog = new THREE.FogExp2(0x0b1220, 0.0085);

    // Match in-game calibrated automotive PMREM reflections (rich dark shadows, crisp softbox strips)
    const envRT = createAutomotiveStudioEnv(renderer);
    scene.environment = envRT.texture;
    scene.environmentIntensity = 0.9;

    const camera = new THREE.PerspectiveCamera(38, width / height, 0.5, 140);
    const allowBloom = !isSoftwareGl && gfx.preset !== 'low';
    const composer = !isSoftwareGl ? new EffectComposer(renderer) : null;
    const renderPass = composer ? new RenderPass(scene, camera) : null;
    const bloomPass = composer
      ? new UnrealBloomPass(
          new THREE.Vector2(Math.max(1, Math.floor(width / 2)), Math.max(1, Math.floor(height / 2))),
          ANALOG_SYNTH_BLOOM.strength,
          ANALOG_SYNTH_BLOOM.radius,
          ANALOG_SYNTH_BLOOM.threshold,
        )
      : null;
    const outputPass = composer ? new OutputPass() : null;
    const colorGradingPass = composer ? createColorGradingPass() : null;
    if (composer && renderPass && bloomPass && outputPass && colorGradingPass) {
      composer.setPixelRatio(pixelRatio);
      composer.setSize(width, height);
      composer.addPass(renderPass);
      composer.addPass(bloomPass);
      composer.addPass(outputPass);
      composer.addPass(colorGradingPass);
    }

    let viewportW = width;
    let viewportH = height;
    const syncGrading = () => {
      applyToneMappingAndBloom(renderer, BASE_GARAGE_EXPOSURE, bloomPass, null, allowBloom);
    };
    syncGrading();
    const unsubGrading = subscribeColorGrading(syncGrading);
    const startDist = THREE.MathUtils.clamp(targetDistRef.current + MAX_USER_DIST_OFFSET, 4.8, 28.0);
    camera.position.set(
      Math.sin(0.65) * Math.cos(0.24) * startDist,
      Math.sin(0.24) * startDist + 0.9,
      Math.cos(0.65) * Math.cos(0.24) * startDist,
    );

    // Calibrated 3-Point Studio Rig tuned for underground concrete bunker contrast & crisp wall/ceiling read
    const hemi = new THREE.HemisphereLight(0xa4c6f2, 0x263142, 0.92);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xfff0d8, 2.15);
    keyLight.position.set(6.5, 10.5, 6.5);
    keyLight.castShadow = shadowSize > 0;
    keyLight.shadow.mapSize.width = shadowSize > 0 ? shadowSize : 1024;
    keyLight.shadow.mapSize.height = shadowSize > 0 ? shadowSize : 1024;
    keyLight.shadow.camera.left = -6.5;
    keyLight.shadow.camera.right = 6.5;
    keyLight.shadow.camera.top = 6.5;
    keyLight.shadow.camera.bottom = -6.5;
    keyLight.shadow.bias = -0.0004;
    keyLight.shadow.normalBias = 0.025;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x38bdf8, 1.18);
    rimLight.position.set(-8.5, 4.8, -7);
    rimLight.castShadow = false;
    scene.add(rimLight);

    // Subtle warm kicker outlines dark/black (#000000) car silhouettes cleanly
    const kickerLight = new THREE.DirectionalLight(0xff9d00, 0.68);
    kickerLight.position.set(8.5, 3.6, -8.5);
    kickerLight.castShadow = false;
    scene.add(kickerLight);

    // Overhead & flank studio softboxes for authentic automotive clearcoat highlights (GPU only)
    if (!isSoftwareGl) {
      RectAreaLightUniformsLib.init();
      const topSoftbox = new THREE.RectAreaLight(0xeef4ff, 2.2, 8.5, 2.8);
      topSoftbox.position.set(0, 6.8, 1.2);
      topSoftbox.lookAt(0, 0.8, 0);
      scene.add(topSoftbox);

      const sideStrip = new THREE.RectAreaLight(0x9bd6ff, 1.65, 9.0, 1.2);
      sideStrip.position.set(-7.5, 2.8, 2.5);
      sideStrip.lookAt(0, 0.9, 0);
      scene.add(sideStrip);
    }

    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const textures = createProceduralTextures(maxAniso);
    const turntableTex = createTurntableTextures(maxAniso);

    // AAA Brushed Dark-Slate Turntable Platform (no washed-out white disc reflection)
    const turntableGroup = new THREE.Group();
    const deckTopMat = new THREE.MeshStandardMaterial({
      map: turntableTex.map,
      roughnessMap: turntableTex.roughnessMap,
      roughness: 0.72,
      metalness: 0.42,
      envMapIntensity: 0.55,
    });
    const deckSideMat = new THREE.MeshStandardMaterial({
      color: 0x0b101b,
      metalness: 0.78,
      roughness: 0.42,
      envMapIntensity: 0.55,
    });
    const deck = new THREE.Mesh(
      new THREE.CylinderGeometry(3.45, 3.78, 0.34, 64),
      [deckSideMat, deckTopMat, deckSideMat],
    );
    deck.position.y = -0.17;
    deck.receiveShadow = true;

    const bezelRing = new THREE.Mesh(
      new THREE.TorusGeometry(3.47, 0.055, 10, 64),
      new THREE.MeshStandardMaterial({
        color: 0x1e293b,
        metalness: 0.88,
        roughness: 0.28,
        envMapIntensity: 0.65,
      }),
    );
    bezelRing.rotation.x = Math.PI / 2;
    bezelRing.position.y = 0.005;

    const rimRing = new THREE.Mesh(
      new THREE.TorusGeometry(3.42, 0.022, 8, 64),
      new THREE.MeshStandardMaterial({
        color: 0xff9d00,
        emissive: 0xff7b00,
        emissiveIntensity: 1.9,
        metalness: 0.4,
        roughness: 0.25,
      }),
    );
    rimRing.rotation.x = Math.PI / 2;
    rimRing.position.y = 0.018;

    const outerCyanRing = new THREE.Mesh(
      new THREE.TorusGeometry(4.18, 0.018, 8, 64),
      new THREE.MeshStandardMaterial({
        color: 0x00f0ff,
        emissive: 0x00d8ff,
        emissiveIntensity: 1.35,
        metalness: 0.4,
        roughness: 0.25,
      }),
    );
    outerCyanRing.rotation.x = Math.PI / 2;
    outerCyanRing.position.y = -0.31;

    const glowCanvas = document.createElement('canvas');
    glowCanvas.width = 128;
    glowCanvas.height = 128;
    const gCtx = glowCanvas.getContext('2d')!;
    const gGrad = gCtx.createRadialGradient(64, 64, 4, 64, 64, 64);
    gGrad.addColorStop(0.0, 'rgba(255, 210, 248, 0.52)');
    gGrad.addColorStop(0.32, 'rgba(255, 42, 212, 0.44)');
    gGrad.addColorStop(0.68, 'rgba(139, 92, 246, 0.16)');
    gGrad.addColorStop(1.0, 'rgba(56, 189, 248, 0.0)');
    gCtx.fillStyle = gGrad;
    gCtx.fillRect(0, 0, 128, 128);
    const omegaFloorGlowTex = new THREE.CanvasTexture(glowCanvas);
    omegaFloorGlowTex.colorSpace = THREE.SRGBColorSpace;
    const omegaFloorGlowMat = new THREE.MeshBasicMaterial({
      map: omegaFloorGlowTex,
      transparent: true,
      opacity: 0.72,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const omegaFloorGlow = new THREE.Mesh(new THREE.CircleGeometry(4.4, 32), omegaFloorGlowMat);
    omegaFloorGlow.rotation.x = -Math.PI / 2;
    omegaFloorGlow.position.y = 0.022;
    omegaFloorGlow.visible = false;

    turntableGroup.add(deck, bezelRing, rimRing, outerCyanRing, omegaFloorGlow);
    scene.add(turntableGroup);

    // Viral AAA Underground Concrete Bunker Garage (real Poly Haven PBR textures + interactive weapon crate & tool chest)
    const bunker = buildGarageEnvironment({ maxAniso, isSoftwareGl });
    scene.add(bunker.root);
    let maxSafeOrbitDist = bunker.updateScale(1.0, targetDistRef.current);

    // Crisp Additive Exhaust Sparks/Glow in Showroom (zero muddy yellow bubbles)
    const pPos = new Float32Array(MAX_SHOWCASE_PARTICLES * 3);
    const pCol = new Float32Array(MAX_SHOWCASE_PARTICLES * 3);
    const particles = Array.from({ length: MAX_SHOWCASE_PARTICLES }, (_, i) => {
      pPos[i * 3 + 1] = -50;
      return { active: false, x: 0, y: -50, z: 0, vx: 0, vy: 0, vz: 0, life: 0, maxLife: 1, r: 1, g: 0.6, b: 0.2 };
    });
    let pCursor = 0;
    const pGeo = new THREE.BufferGeometry();
    pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
    pGeo.setAttribute('color', new THREE.BufferAttribute(pCol, 3));
    const pMat = new THREE.PointsMaterial({
      size: 0.32,
      map: textures.particleSoft,
      vertexColors: true,
      transparent: true,
      opacity: 0.78,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const pPoints = new THREE.Points(pGeo, pMat);
    pPoints.frustumCulled = false;
    pPoints.visible = true;
    scene.add(pPoints);

    let activeRig: CombatCarRig | null = null;
    let weaponMount: THREE.Group | null = null;
    const carAnchor = new THREE.Group();
    scene.add(carAnchor);

    let disposed = false;
    let loadToken = 0;
    let fadeTimer = 0;
    let isPrewarming = false;

    const mountCarAsync = async () => {
      const token = ++loadToken;
      window.clearTimeout(fadeTimer);
      isPrewarming = true;

      const spec = CAR_CATALOG.find((c) => c.id === carIdRef.current) ?? CAR_CATALOG[0];
      const paint = PAINT_OPTIONS.find((p) => p.id === paintIdRef.current) ?? PAINT_OPTIONS[0];

      const showInnerOverlay = !suppressFirstOverlayRef.current;

      if (showInnerOverlay) {
        setLoadState({
          visible: true,
          fadingOut: false,
          progress: 10,
          phase: 'clearing',
          carName: spec.name,
        });
      }

      // Dispose previous vehicle's GPU buffers completely before allocating the next one
      if (activeRig) {
        carAnchor.remove(activeRig.root);
        disposeSceneResources(activeRig.root, { clearChildren: true });
        activeRig = null;
        weaponMount = null;
      }

      await yieldFrame();
      if (disposed || token !== loadToken) return;

      if (showInnerOverlay) {
        setLoadState({
          visible: true,
          fadingOut: false,
          progress: 30,
          phase: 'loading',
          carName: spec.name,
        });
      }

      await yieldFrame();
      if (disposed || token !== loadToken) return;

      const rig = buildCombatCar(spec.id, paint, textures, isSoftwareGl, false, true);

      // Apply finish immediately (also propagates into async GLB materials once loaded)
      rig.setFinish?.(finishRef.current);

      if (weaponIdRef.current && !spec.id.startsWith('spec_') && !isCustomGlbCar(spec.id)) {
        const wGroup = buildRoofWeaponPreview(weaponIdRef.current);
        wGroup.position.set(0, ROOF_Y_BY_CAR[spec.id] ?? 1.45, 0.15);
        rig.bodyGroup.add(wGroup);
        weaponMount = wGroup;
      }

      rig.root.position.y = spec.hoverHeight;
      const tScale =
        spec.showcaseZoom && spec.showcaseZoom >= 17.5
          ? 2.45
          : spec.showcaseZoom && spec.showcaseZoom >= 13.5
          ? 1.95
          : spec.showcaseZoom && spec.showcaseZoom >= 10.5
          ? 1.65
          : 1.0;
      deck.scale.set(tScale, 1, tScale);
      bezelRing.scale.set(tScale, tScale, 1);
      rimRing.scale.set(tScale, tScale, 1);
      outerCyanRing.scale.set(tScale, tScale, 1);
      maxSafeOrbitDist = bunker.updateScale(tScale, spec.showcaseZoom ?? targetDistRef.current);
      omegaFloorGlow.visible = spec.id === 'omega_archon';
      // Showroom turntable cleanup: keep studio lighting clean (no front headlight beam mist or SpotLights),
      // and wait until glbReady so taillight glow sprites & blue afterburner flames appear flush at Box3 anchors.
      rig.nitroFlames.forEach((fl) => {
        fl.visible = false;
      });
      rig.jumpJets.forEach((jj) => {
        jj.visible = false;
      });
      rig.headlightLights.forEach((l) => {
        l.intensity = 0;
        l.visible = false;
      });
      rig.root.traverse((obj) => {
        if (obj instanceof THREE.Sprite && obj.userData?.isFrontGlowSprite) {
          obj.visible = false;
        }
        if (obj instanceof THREE.Sprite && obj.userData?.isRearGlowSprite) {
          obj.visible = rig.root.userData.glbReady !== false;
        }
        if (
          obj.userData?.preserveOnGlb &&
          obj.children.some((c) => c instanceof THREE.Sprite && c.userData?.isFrontGlowSprite)
        ) {
          // Hide front headlight mist sheet inside brightly lit showroom
          obj.visible = false;
        }
      });

      carAnchor.add(rig.root);
      activeRig = rig;

      // Wait asynchronously across animation frames until heavy GLB/Draco finishes decoding
      const waitStart = performance.now();
      const maxWaitMs = 12000;
      let lastReportedPct = 30;
      while (rig.root.userData.glbReady === false && performance.now() - waitStart < maxWaitMs) {
        await yieldFrame();
        if (disposed || token !== loadToken) return;
        const elapsedWait = performance.now() - waitStart;
        const smoothPct = Math.min(84, Math.round(30 + (1 - Math.exp(-elapsedWait / 900)) * 54));
        if (smoothPct > lastReportedPct) {
          lastReportedPct = smoothPct;
          if (showInnerOverlay) {
            setLoadState({
              visible: true,
              fadingOut: false,
              progress: smoothPct,
              phase: 'loading',
              carName: spec.name,
            });
          }
        }
      }

      if (disposed || token !== loadToken) return;

      // Reveal flush rear glow sprites once GLB bounds are ready
      if (rig.root.userData.glbReady !== false && !rig.root.userData._rearSpritesRevealed) {
        rig.root.userData._rearSpritesRevealed = true;
        rig.root.traverse((obj) => {
          if (obj instanceof THREE.Sprite && obj.userData?.isRearGlowSprite) {
            obj.visible = true;
          }
        });
      }

      if (showInnerOverlay) {
        setLoadState({
          visible: true,
          fadingOut: false,
          progress: 90,
          phase: 'shaders',
          carName: spec.name,
        });
      }

      await yieldFrame();
      if (disposed || token !== loadToken) return;

      // Pre-compile GPU shaders and render hidden warmup frames behind the loading overlay
      await prewarmSceneAsync(renderer, scene, camera, 2, isSoftwareGl);
      if (disposed || token !== loadToken) return;

      isPrewarming = false;
      if (suppressFirstOverlayRef.current) {
        suppressFirstOverlayRef.current = false;
        setLoadState((prev) => ({ ...prev, visible: false, fadingOut: false, progress: 100, phase: 'ready' }));
        if (!didNotifyReadyRef.current) {
          didNotifyReadyRef.current = true;
          onReadyRef.current?.();
        }
        return;
      }

      setLoadState({
        visible: true,
        fadingOut: false,
        progress: 100,
        phase: 'ready',
        carName: spec.name,
      });

      fadeTimer = window.setTimeout(() => {
        if (disposed || token !== loadToken) return;
        setLoadState((prev) => ({ ...prev, fadingOut: true }));
        fadeTimer = window.setTimeout(() => {
          if (disposed || token !== loadToken) return;
          setLoadState((prev) => ({ ...prev, visible: false, fadingOut: false }));
        }, 260);
      }, 140);
    };

    const applyPaintInPlace = () => {
      if (!activeRig) return;
      const paint = PAINT_OPTIONS.find((p) => p.id === paintIdRef.current) ?? PAINT_OPTIONS[0];
      activeRig.updatePaint(paint);
    };

    const applyFinishInPlace = () => {
      if (!activeRig) return;
      activeRig.setFinish?.(finishRef.current);
    };

    rebuildCarRef.current = () => {
      void mountCarAsync();
    };
    updatePaintRef.current = applyPaintInPlace;
    updateFinishRef.current = applyFinishInPlace;
    void mountCarAsync();

    // Orbit Drag Controls + interactive raycast hotspots (armory crate & tool chest)
    const raycaster = new THREE.Raycaster();
    const pointerNdc = new THREE.Vector2();
    const projVec = new THREE.Vector3();
    const hitMeshes = bunker.hotspots.map((h) => h.hitMesh);
    let hoveredHotspotRef: GarageHotspot | null = null;
    let dragging = false;
    let lastInteractionAt = performance.now();
    const IDLE_ORBIT_DELAY_MS = 60_000;
    const markUserActive = () => {
      lastInteractionAt = performance.now();
    };
    let downX = 0;
    let downY = 0;
    let lastX = 0;
    let lastY = 0;
    let targetYaw = 0.65;
    let currentYaw = 0.65;
    let targetPitch =
      carIdRef.current === 'omega_archon' || carIdRef.current === 'selene_cyber' ? 0.18 : 0.24;
    let currentPitch = targetPitch;
    let userDistOffset = MAX_USER_DIST_OFFSET;
    let currentDist = THREE.MathUtils.clamp(
      targetDistRef.current + userDistOffset,
      4.8,
      maxSafeOrbitDist,
    );

    const pickHotspot = (clientX: number, clientY: number): GarageHotspot | null => {
      if (!onOpenTabRef.current) return null;
      const rect = renderer.domElement.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return null;
      pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointerNdc, camera);
      const hits = raycaster.intersectObjects(hitMeshes, false);
      if (hits.length === 0) return null;
      const hitObj = hits[0].object;
      return bunker.hotspots.find((h) => h.hitMesh === hitObj) ?? null;
    };

    const setHovered = (next: GarageHotspot | null) => {
      if (hoveredHotspotRef?.id === next?.id) return;
      hoveredHotspotRef = next;
      renderer.domElement.style.cursor = next ? 'pointer' : dragging ? 'grabbing' : 'grab';
      if (!next) {
        setHoveredHotspot(null);
        return;
      }
      const isUk = languageRef.current === 'uk';
      setHoveredHotspot({
        id: next.id,
        title: isUk ? next.titleUk : next.titleEn,
        hint: isUk ? next.hintUk : next.hintEn,
        accent: next.id === 'arsenal_crate' ? 'amber' : 'cyan',
      });
    };

    const onPointerDown = (e: PointerEvent) => {
      markUserActive();
      dragging = true;
      downX = e.clientX;
      downY = e.clientY;
      lastX = e.clientX;
      lastY = e.clientY;
      renderer.domElement.setPointerCapture?.(e.pointerId);
    };
    const onPointerMove = (e: PointerEvent) => {
      if (dragging) {
        markUserActive();
        const dx = e.clientX - lastX;
        const dy = e.clientY - lastY;
        lastX = e.clientX;
        lastY = e.clientY;
        targetYaw -= dx * 0.011;
        targetPitch = THREE.MathUtils.clamp(targetPitch + dy * 0.008, 0.02, 0.85);
        return;
      }
      setHovered(pickHotspot(e.clientX, e.clientY));
    };
    const onPointerUp = (e: PointerEvent) => {
      markUserActive();
      const moved = Math.hypot(e.clientX - downX, e.clientY - downY);
      const wasDragging = dragging;
      dragging = false;
      renderer.domElement.releasePointerCapture?.(e.pointerId);
      if (wasDragging && moved < 6) {
        const clicked = pickHotspot(e.clientX, e.clientY);
        if (clicked) {
          onOpenTabRef.current?.(clicked.tab);
        }
      }
      renderer.domElement.style.cursor = hoveredHotspotRef ? 'pointer' : 'grab';
    };
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      markUserActive();
      userDistOffset = THREE.MathUtils.clamp(
        userDistOffset + e.deltaY * 0.005,
        MIN_USER_DIST_OFFSET,
        MAX_USER_DIST_OFFSET,
      );
    };
    const onTouchStart = () => {
      markUserActive();
    };
    const onContextLost = (e: Event) => {
      e.preventDefault();
    };
    const onContextRestored = () => {
      void mountCarAsync();
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('touchstart', onTouchStart, { passive: true });
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerUp);
    renderer.domElement.addEventListener('wheel', onWheel, { passive: false });
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', onContextRestored);

    const resizeObserver = new ResizeObserver(() => {
      const w = container.clientWidth || 480;
      const h = container.clientHeight || 320;
      viewportW = w;
      viewportH = h;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      composer?.setSize(w, h);
      bloomPass?.resolution.set(Math.max(1, Math.floor(w / 2)), Math.max(1, Math.floor(h / 2)));
    });
    resizeObserver.observe(container);

    let frameId = 0;
    let lastTime = performance.now();
    let elapsed = 0;
    let wheelSpin = 0;

    const afterDraw = (cb: () => void) => {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync?.(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) return;
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    };

    const tick = () => {
      if (disposed) return;
      const now = performance.now();
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;
      elapsed += dt;

      if (!dragging && now - lastInteractionAt >= IDLE_ORBIT_DELAY_MS) {
        targetYaw += dt * 0.34;
      }
      const desiredDist = THREE.MathUtils.clamp(
        targetDistRef.current + userDistOffset,
        4.8,
        maxSafeOrbitDist,
      );
      currentYaw = THREE.MathUtils.damp(currentYaw, targetYaw, 8, dt);
      currentPitch = THREE.MathUtils.damp(currentPitch, targetPitch, 8, dt);
      currentDist = THREE.MathUtils.damp(currentDist, desiredDist, 6, dt);

      const cosP = Math.cos(currentPitch);
      camera.position.set(
        Math.sin(currentYaw) * cosP * currentDist,
        Math.sin(currentPitch) * currentDist + (highlightGunRef.current ? 1.15 : 0.8),
        Math.cos(currentYaw) * cosP * currentDist,
      );
      camera.lookAt(0, highlightGunRef.current ? 1.25 : 0.96, 0);

      // Animate interactive bunker props (crate lid swing, pulsing floor rings, tall-rack/fence occlusion fade)
      bunker.update(dt, elapsed, hoveredHotspotRef?.id ?? null, camera.position);

      // Project hovered hotspot world anchor straight to DOM tooltip ref (zero React re-render per frame!)
      if (hoveredHotspotRef && tooltipRef.current) {
        projVec.copy(hoveredHotspotRef.anchorWorld).project(camera);
        const w = container.clientWidth || 1;
        const h = container.clientHeight || 1;
        const sx = (projVec.x * 0.5 + 0.5) * w;
        const sy = (-projVec.y * 0.5 + 0.5) * h;
        const behind = projVec.z > 1;
        tooltipRef.current.style.opacity = behind ? '0' : '1';
        tooltipRef.current.style.transform = `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0) translate(-50%, -100%)`;
      }

      if (weaponMount) {
        weaponMount.rotation.y = highlightGunRef.current ? Math.sin(elapsed * 1.4) * 0.35 : 0;
      }

      if (activeRig) {
        const spec = CAR_CATALOG.find((c) => c.id === carIdRef.current) ?? CAR_CATALOG[0];
        const isOmega = spec.id === 'omega_archon';
        const isDemoNow = demoActiveRef.current;
        const hoverBob =
          spec.hoverHeight > 0
            ? isOmega
              ? Math.sin(elapsed * 2.35) * 0.075
              : Math.sin(elapsed * 4.5) * 0.09
            : 0;
        activeRig.root.position.y = spec.hoverHeight + hoverBob;
        if (isOmega) {
          activeRig.bodyGroup.position.set(0, 0, 0);
          activeRig.bodyGroup.rotation.y = 0;
          activeRig.bodyGroup.rotation.z = Math.cos(elapsed * 1.8) * 0.014;
          activeRig.bodyGroup.rotation.x = Math.sin(elapsed * 1.55) * 0.011;
          omegaFloorGlowMat.opacity = 0.64 + (isDemoNow ? 0.22 : 0) - Math.sin(elapsed * 2.35) * 0.08;
        } else {
          activeRig.bodyGroup.position.set(0, 0, 0);
          activeRig.bodyGroup.rotation.y = 0;
          activeRig.bodyGroup.rotation.z = 0;
          activeRig.bodyGroup.rotation.x = 0;
        }

        const isDemo = demoActiveRef.current;
        const steerSweep = isDemo ? Math.sin(elapsed * 1.9) * 0.42 : 0;
        activeRig.frontWheels.forEach((fw) => {
          fw.rotation.y = THREE.MathUtils.damp(fw.rotation.y, steerSweep, 10, dt);
        });

        wheelSpin += dt * (isDemo ? 16 : 3.2);
        activeRig.allWheelSpinners.forEach((w) => {
          w.rotation.x = wheelSpin;
        });

        activeRig.setHoverThrust?.(isDemo ? 1.34 : 1.0);
        activeRig.onAnimate?.(dt, elapsed, steerSweep);

        const ready = activeRig.root.userData.glbReady !== false;
        // Reveal snapped flush rear taillight glow sprites only after Box3 fitting completes
        if (ready && !activeRig.root.userData._rearSpritesRevealed) {
          activeRig.root.userData._rearSpritesRevealed = true;
          activeRig.root.traverse((obj) => {
            if (obj instanceof THREE.Sprite && obj.userData?.isRearGlowSprite) {
              obj.visible = true;
            }
          });
        }

        activeRig.setFlameStyle('nitro', elapsed);
        activeRig.nitroFlames.forEach((fl, idx) => {
          fl.visible = ready;
          if (ready) {
            const baseRad =
              typeof fl.userData.baseRadiusScale === 'number' ? fl.userData.baseRadiusScale : 1.0;
            const wave = 0.5 + 0.5 * Math.sin(elapsed * 38 + idx * 1.9);
            const len = (isDemo ? 1.55 : 0.92) + wave * (isDemo ? 0.45 : 0.24) + Math.random() * 0.14;
            const rad = baseRad * (isDemo ? 0.98 + wave * 0.12 : 0.8 + wave * 0.08);
            fl.scale.set(rad, rad, len);
          }
        });
        activeRig.jumpJets.forEach((jj) => {
          jj.visible = false;
        });

        // Live showroom additive exhaust sparks matched to each car's detected exhaust tip & orientation
        if (ready && Math.random() < (isDemo ? 0.72 : 0.35)) {
          const isStack = Boolean(activeRig.root.userData.isVerticalExhaust);
          activeRig.exhaustOffsets.forEach((off) => {
            const p = particles[pCursor];
            pCursor = (pCursor + 1) % MAX_SHOWCASE_PARTICLES;
            p.active = true;
            p.x = off.x + (Math.random() - 0.5) * 0.08;
            p.y = off.y + spec.hoverHeight + (isStack ? 0.18 : 0) + (Math.random() - 0.5) * 0.06;
            p.z = off.z + (isStack ? 0 : -0.35) + (Math.random() - 0.5) * 0.06;
            p.vx = (Math.random() - 0.5) * 0.55;
            p.vy = isStack ? 2.6 + Math.random() * 1.4 : (Math.random() - 0.3) * 0.45;
            p.vz = isStack ? -0.35 + (Math.random() - 0.5) * 0.4 : -3.8 - Math.random() * 2.2;
            p.life = 0.24 + Math.random() * 0.12;
            p.maxLife = p.life;
            if (Math.random() < 0.28) {
              // Subtle ionized amber tip ember
              p.r = 1.0;
              p.g = 0.54;
              p.b = 0.14;
            } else {
              // Electric blue-cyan supersonic spark
              p.r = 0.28;
              p.g = 0.74;
              p.b = 1.0;
            }
          });
        }
      }

      let pDirty = false;
      for (let i = 0; i < MAX_SHOWCASE_PARTICLES; i++) {
        const p = particles[i];
        if (!p.active) continue;
        pDirty = true;
        p.life -= dt;
        if (p.life <= 0) {
          p.active = false;
          pPos[i * 3 + 1] = -50;
          continue;
        }
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.z += p.vz * dt;
        const fade = Math.pow(p.life / p.maxLife, 1.4);
        pPos[i * 3] = p.x;
        pPos[i * 3 + 1] = p.y;
        pPos[i * 3 + 2] = p.z;
        pCol[i * 3] = p.r * fade;
        pCol[i * 3 + 1] = p.g * fade;
        pCol[i * 3 + 2] = p.b * fade;
      }
      if (pDirty) {
        pGeo.attributes.position.needsUpdate = true;
        pGeo.attributes.color.needsUpdate = true;
      }

      if (!isPrewarming) {
        const gradingOn = isColorGradingEnabled();
        if (composer && gradingOn) {
          syncColorGradingPass(colorGradingPass, true, elapsed, viewportW, viewportH);
          composer.render();
        } else {
          renderer.render(scene, camera);
        }
      }

      if (isSoftwareGl) afterDraw(tick);
      else frameId = requestAnimationFrame(tick);
    };

    if (isSoftwareGl) afterDraw(tick);
    else frameId = requestAnimationFrame(tick);

    return () => {
      disposed = true;
      loadToken += 1;
      unsubGrading();
      window.clearTimeout(fadeTimer);
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      resizeObserver.disconnect();
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('touchstart', onTouchStart);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerUp);
      renderer.domElement.removeEventListener('wheel', onWheel);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored);
      renderPass?.dispose();
      bloomPass?.dispose();
      outputPass?.dispose();
      colorGradingPass?.dispose();
      composer?.dispose();
      turntableTex.map.dispose();
      turntableTex.roughnessMap.dispose();
      omegaFloorGlowTex.dispose();
      bunker.dispose();
      textures.dispose();
      pGeo.dispose();
      pMat.dispose();
      disposeSceneResources(scene, {
        clearChildren: true,
        renderTargets: [envRT],
      });
      renderer.dispose();
      renderer.forceContextLoss();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  const uk = language === 'uk';
  const phaseLabel = (() => {
    if (loadState.phase === 'ready') return uk ? 'ГОТОВО' : 'READY';
    if (loadState.phase === 'shaders') return uk ? 'КОМПІЛЯЦІЯ ШЕЙДЕРІВ...' : 'COMPILING SHADERS...';
    if (loadState.phase === 'loading') return uk ? 'ЗАВАНТАЖЕННЯ ШАСІ...' : 'LOADING CHASSIS ASSETS...';
    return uk ? "ОЧИЩЕННЯ ПАМ'ЯТІ..." : 'CLEARING MEMORY...';
  })();

  return (
    <div className={`relative w-full h-full ${className}`}>
      <div ref={hostRef} className="w-full h-full cursor-grab active:cursor-grabbing" />
      {hoveredHotspot && (
        <div
          ref={tooltipRef}
          className="pointer-events-none absolute left-0 top-0 z-20 will-change-transform transition-opacity duration-150"
          style={{ opacity: 1 }}
        >
          <div className="garage-chamfer-card relative bg-[#080e1a]/88 backdrop-blur-sm pl-3.5 pr-3.5 py-2 shadow-2xl border border-white/15">
            <span
              className={`absolute left-0 top-1.5 bottom-1.5 w-[3px] ${
                hoveredHotspot.accent === 'amber'
                  ? 'bg-amber-400 shadow-[0_0_10px_rgba(251,191,36,0.9)]'
                  : 'bg-cyan-400 shadow-[0_0_10px_rgba(34,211,238,0.9)]'
              }`}
              aria-hidden="true"
            />
            <div
              className={`text-[10px] font-mono-tabular font-bold uppercase tracking-[0.2em] ${
                hoveredHotspot.accent === 'amber' ? 'text-amber-300' : 'text-cyan-300'
              }`}
            >
              {hoveredHotspot.title}
            </div>
            <div className="text-[11px] font-display font-bold uppercase tracking-[0.08em] text-white whitespace-nowrap">
              {hoveredHotspot.hint}
            </div>
          </div>
        </div>
      )}
      {loadState.visible && (
        <div
          className={`absolute inset-0 z-30 flex flex-col items-center justify-center bg-slate-950/95 backdrop-blur-sm px-6 select-none transition-opacity duration-300 ${
            loadState.fadingOut ? 'opacity-0 pointer-events-none' : 'opacity-100'
          }`}
          role="status"
          aria-live="polite"
        >
          <div className="w-full max-w-md garage-modal-shell px-6 py-5">
            <div className="flex items-center gap-3 mb-3">
              <div className="h-7 w-[3px] bg-amber-400 shadow-[0_0_8px_rgba(251,191,36,0.75)] shrink-0" />
              <div className="min-w-0">
                <div className="text-[10px] font-mono-tabular uppercase tracking-[0.22em] text-slate-400 font-bold">
                  {uk ? 'АНГАР ПІДГОТОВКИ' : 'GARAGE BAY SYNC'}
                </div>
                <div className="font-display text-xl font-bold uppercase tracking-[0.06em] text-white truncate leading-tight">
                  {loadState.carName}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2 mb-3.5" aria-hidden="true">
              <div className="h-[2px] flex-1 bg-gradient-to-r from-amber-400/85 via-amber-400/35 to-transparent" />
              <div className="w-12 h-[5px] menu-stripe-accent opacity-80" />
            </div>

            <div className="flex items-center justify-between gap-3 text-[11px] font-mono-tabular font-bold uppercase tracking-[0.2em] mb-2">
              <span className="text-amber-300 truncate">{phaseLabel}</span>
              <span className="text-cyan-300 shrink-0">{loadState.progress}%</span>
            </div>

            <div className="garage-stat-track h-2.5">
              <div
                className="garage-stat-fill bg-gradient-to-r from-amber-500 via-amber-400 to-cyan-400 transition-[width] duration-150 ease-out"
                style={{ width: `${loadState.progress}%` }}
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
