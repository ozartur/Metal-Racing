import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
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
import { loadGlbSceneOnce } from '../game/glbLoader';
import { withPbrPreviewGraphics } from '../game/graphicsSettings';
import { updateOpticalBeacon } from '../game/models';
import { PreviewAnimHandles, ProceduralAssetEntry } from '../game/proceduralCatalog';
import { disposeSceneResources } from '../game/sceneLifecycle';
import { createProceduralTextures, ProceduralTextures } from '../game/textures';

export interface ProceduralAssetMetrics {
  width: number;
  height: number;
  depth: number;
  triangles: number;
  meshes: number;
  showingGlb: boolean;
  glbLoadFailed?: boolean;
}

interface ProceduralAssetShowcase3DProps {
  asset: ProceduralAssetEntry;
  resolvedGlbUrl: string | null;
  viewMode: 'glb' | 'procedural';
  autoRotate?: boolean;
  onMetrics?: (metrics: ProceduralAssetMetrics) => void;
}

interface PlasmaFxData {
  isNight: boolean;
  innerAuraMat: THREE.MeshBasicMaterial;
  arcInnerMesh: THREE.Mesh;
  arcInnerMat: THREE.MeshBasicMaterial;
  arcOuterMesh: THREE.Mesh;
  arcOuterMat: THREE.MeshBasicMaterial;
  coreSprite: THREE.Sprite;
  coreSpriteMat: THREE.SpriteMaterial;
  baseFlareScale?: number;
  baseFlareAspect?: number;
  extraSprites?: Array<{
    sprite: THREE.Sprite;
    mat: THREE.SpriteMaterial;
    baseScale: number;
    baseAspect: number;
  }>;
  ringMats: THREE.MeshBasicMaterial[];
  filamentMat: THREE.MeshBasicMaterial;
}

function isHiddenHierarchy(obj: THREE.Object3D, stopAt: THREE.Object3D): boolean {
  let cur: THREE.Object3D | null = obj;
  while (cur && cur !== stopAt) {
    if (!cur.visible) return true;
    cur = cur.parent;
  }
  return false;
}

function isOpticalBeaconSubtree(obj: THREE.Object3D, stopAt: THREE.Object3D): boolean {
  let cur: THREE.Object3D | null = obj;
  while (cur && cur !== stopAt) {
    if (cur.userData?.opticalBeacon) return true;
    cur = cur.parent;
  }
  return false;
}

function measureObjectMetrics(root: THREE.Object3D): {
  box: THREE.Box3;
  triangles: number;
  meshes: number;
  beacons: THREE.Mesh[];
  previewAnims: PreviewAnimHandles[];
} {
  root.updateMatrixWorld(true);
  const box = new THREE.Box3();
  const tmpBox = new THREE.Box3();
  let triangles = 0;
  let meshes = 0;
  const beacons: THREE.Mesh[] = [];
  const previewAnims: PreviewAnimHandles[] = [];

  root.traverse((obj) => {
    if (obj.userData?.previewAnim) {
      previewAnims.push(obj.userData.previewAnim as PreviewAnimHandles);
    }
    if ((obj as THREE.Mesh).isMesh && obj.userData?.opticalBeacon) {
      if (!isHiddenHierarchy(obj, root)) {
        beacons.push(obj as THREE.Mesh);
      }
      return;
    }
    if ((obj as THREE.Sprite).isSprite || isOpticalBeaconSubtree(obj, root)) return;
    if ((obj as THREE.Mesh).isMesh && !isHiddenHierarchy(obj, root)) {
      const m = obj as THREE.Mesh;
      meshes += 1;
      const geo = m.geometry;
      if (geo) {
        if (geo.index) {
          triangles += Math.floor(geo.index.count / 3);
        } else if (geo.attributes?.position) {
          triangles += Math.floor(geo.attributes.position.count / 3);
        }
        tmpBox.setFromObject(m);
        if (!tmpBox.isEmpty()) {
          box.union(tmpBox);
        }
      }
    }
  });
  return { box, triangles, meshes, beacons, previewAnims };
}

function findGlbSubtree(root: THREE.Object3D): THREE.Object3D | null {
  let found: THREE.Object3D | null = null;
  root.traverse((obj) => {
    if (!found && obj.name === 'custom_glb_prop_model') {
      found = obj;
    }
  });
  return found;
}

function expectsGlbRigSubtree(rootObj: THREE.Object3D): boolean {
  let yes = false;
  rootObj.traverse((node) => {
    if (!yes && node.userData?.expectsGlbRig) yes = true;
  });
  return yes;
}

function buildGameEnvironmentMap(renderer: THREE.WebGLRenderer): THREE.WebGLRenderTarget {
  const pmrem = new THREE.PMREMGenerator(renderer);
  // Matches src/game/engine.ts outdoor automotive environment map 1-to-1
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

  const envRT = pmrem.fromScene(envScene, 0.035);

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

  return envRT;
}

function updatePreviewAnimations(
  handlesList: PreviewAnimHandles[],
  elapsed: number,
  dt: number,
): void {
  for (let h = 0; h < handlesList.length; h++) {
    const handles = handlesList[h];

    if (handles.ventRotors) {
      for (let i = 0; i < handles.ventRotors.length; i++) {
        handles.ventRotors[i].rotation.y += dt * 7.5;
      }
    }

    if (handles.hazardStrobes) {
      for (let i = 0; i < handles.hazardStrobes.length; i++) {
        const hs = handles.hazardStrobes[i];
        const cycle = ((elapsed * 1.15 + hs.phase) % 1.0 + 1.0) % 1.0;
        const flash1 = Math.exp(-Math.pow((cycle - 0.10) / 0.042, 2));
        const flash2 = Math.exp(-Math.pow((cycle - 0.25) / 0.045, 2));
        const flash = Math.min(1.0, flash1 + flash2 * 0.85);
        hs.coreMat.opacity = 0.22 + flash * 0.78;
        if (hs.isAmber) {
          hs.coreMat.color.setRGB(1.0, 0.72 + flash * 0.24, 0.15 + flash * 0.6);
          hs.lensMat.emissiveIntensity = 0.28 + flash * 2.9;
        } else {
          hs.coreMat.color.setRGB(1.0, 0.16 + flash * 0.56, 0.14 + flash * 0.42);
          hs.lensMat.emissiveIntensity = 0.26 + flash * 3.1;
        }
      }
    }

    if (handles.generatorCores) {
      for (let i = 0; i < handles.generatorCores.length; i++) {
        const coreMesh = handles.generatorCores[i];
        const mat = coreMesh.material as THREE.MeshStandardMaterial;
        const pulse = Math.sin(elapsed * 5.2 + i);
        mat.emissiveIntensity = 1.45 + pulse * 0.65;
        const fx = coreMesh.userData.plasmaFx as PlasmaFxData | undefined;
        if (fx) {
          const gain = fx.isNight ? 1.0 : 0.76;
          const crackle =
            0.72 +
            0.18 * Math.sin(elapsed * 19.5 + i * 2.7) +
            0.1 * Math.sin(elapsed * 43.0 + i * 5.1);
          const surge = Math.sin(elapsed * 3.4 + i * 1.9) > 0.88 ? 1.32 : 1.0;
          const surgeScale = surge > 1 ? 1.18 : 1.0;
          fx.arcInnerMesh.rotation.y += dt * (2.6 + (i % 3) * 0.45);
          fx.arcOuterMesh.rotation.y -= dt * (1.85 + (i % 2) * 0.35);
          fx.innerAuraMat.opacity = Math.min(0.92, (0.46 + pulse * 0.1) * gain * surge);
          fx.arcInnerMat.opacity = Math.min(1.0, 0.88 * gain * crackle * surge);
          fx.arcOuterMat.opacity = Math.min(0.95, 0.72 * gain * (1.1 - crackle * 0.28) * surge);
          fx.coreSpriteMat.opacity = Math.min(1.0, (0.82 + pulse * 0.12) * gain * surge);
          const baseScale = fx.baseFlareScale ?? 3.85;
          const baseAspect = fx.baseFlareAspect ?? 1.08;
          const flareScale = (baseScale + pulse * (baseScale * 0.117)) * surgeScale;
          fx.coreSprite.scale.set(flareScale, flareScale * baseAspect, 1);
          if (fx.extraSprites) {
            for (let s = 0; s < fx.extraSprites.length; s++) {
              const es = fx.extraSprites[s];
              const esPulse = Math.sin(elapsed * 5.2 + i + s * 1.7);
              es.mat.opacity = Math.min(0.95, (0.68 + esPulse * 0.14) * gain * surge);
              const esScale = (es.baseScale + esPulse * (es.baseScale * 0.1)) * surgeScale;
              es.sprite.scale.set(esScale, esScale * es.baseAspect, 1);
            }
          }
          const ringOp = Math.min(0.95, (0.68 + crackle * 0.2) * gain * surge);
          for (let r = 0; r < fx.ringMats.length; r++) {
            fx.ringMats[r].opacity = ringOp;
          }
          fx.filamentMat.opacity = Math.min(1.0, 0.78 * gain * crackle * surge);
        }
      }
    }

    if (handles.kronosRotors) {
      for (let i = 0; i < handles.kronosRotors.length; i++) {
        handles.kronosRotors[i].rotation.z += dt * (i % 2 === 0 ? 1.35 : -0.65);
      }
    }
  }
}

interface ShowcaseRuntime {
  pivot: THREE.Group;
  textures: ProceduralTextures;
  activeObj: THREE.Object3D | null;
  activeIsClonedGlb: boolean;
  activeBeacons: THREE.Mesh[];
  activePreviewAnims: PreviewAnimHandles[];
  waitingForRigGlb: boolean;
  waitElapsed: number;
  lookTargetY: number;
  setLookTargetY: (y: number) => void;
  clearActiveObj: () => void;
}

export const ProceduralAssetShowcase3D: React.FC<ProceduralAssetShowcase3DProps> = ({
  asset,
  resolvedGlbUrl,
  viewMode,
  autoRotate = true,
  onMetrics,
}) => {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const runtimeRef = useRef<ShowcaseRuntime | null>(null);
  const autoRotateRef = useRef(autoRotate);
  autoRotateRef.current = autoRotate;
  const onMetricsRef = useRef(onMetrics);
  onMetricsRef.current = onMetrics;
  const [loadingGlb, setLoadingGlb] = useState(false);
  const [loadError, setLoadError] = useState(false);

  // Persistent single WebGLRenderer matching src/game/engine.ts PBR + PMREM + ACES + Bloom pipeline
  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    const w = host.clientWidth || window.innerWidth;
    const h = host.clientHeight || window.innerHeight;
    const pixelRatio = Math.min(window.devicePixelRatio || 1, 2);

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance',
    });
    renderer.setPixelRatio(pixelRatio);
    renderer.setSize(w, h);
    renderer.setClearColor(0x060911, 1);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.96;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.backgroundColor = '#060911';
    host.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x060911);
    scene.fog = new THREE.FogExp2(0x060911, 0.01);

    const envRT = buildGameEnvironmentMap(renderer);
    scene.environment = envRT.texture;
    scene.environmentIntensity = 0.72;

    const camera = new THREE.PerspectiveCamera(40, w / Math.max(1, h), 0.1, 400);

    // Post-processing pipeline matching src/game/engine.ts (half-res UnrealBloomPass + ACES OutputPass + Analog Synth-Realism)
    const composer = new EffectComposer(renderer);
    composer.setPixelRatio(pixelRatio);
    composer.setSize(w, h);
    const renderPass = new RenderPass(scene, camera);
    composer.addPass(renderPass);
    const bloomPass = new UnrealBloomPass(
      new THREE.Vector2(Math.max(1, Math.floor(w / 2)), Math.max(1, Math.floor(h / 2))),
      ANALOG_SYNTH_BLOOM.strength,
      ANALOG_SYNTH_BLOOM.radius,
      ANALOG_SYNTH_BLOOM.threshold,
    );
    composer.addPass(bloomPass);
    const outputPass = new OutputPass();
    composer.addPass(outputPass);
    const colorGradingPass = createColorGradingPass();
    composer.addPass(colorGradingPass);

    let viewportW = w;
    let viewportH = h;
    const syncGrading = () => {
      applyToneMappingAndBloom(
        renderer,
        0.96,
        bloomPass,
        { threshold: 1.08, strength: 0.5, radius: 0.5, enabled: true },
        true,
      );
    };
    syncGrading();
    const unsubGrading = subscribeColorGrading(syncGrading);

    // Game-matched lighting rig (src/game/engine.ts)
    const hemi = new THREE.HemisphereLight(0xcbd5e1, 0x161c28, 0.39);
    scene.add(hemi);

    const sun = new THREE.DirectionalLight(0xffe7c7, 2.15);
    sun.position.set(58, 54, 38);
    sun.castShadow = true;
    sun.shadow.mapSize.width = 2048;
    sun.shadow.mapSize.height = 2048;
    const shadowExtent = 12;
    sun.shadow.camera.left = -shadowExtent;
    sun.shadow.camera.right = shadowExtent;
    sun.shadow.camera.top = shadowExtent;
    sun.shadow.camera.bottom = -shadowExtent;
    sun.shadow.camera.near = 20;
    sun.shadow.camera.far = 160;
    sun.shadow.bias = -0.0005;
    sun.shadow.normalBias = 0.025;
    scene.add(sun);
    scene.add(sun.target);

    const rim = new THREE.DirectionalLight(0x60a5fa, 0.72);
    rim.position.set(-60, 28, -56);
    rim.castShadow = false;
    scene.add(rim);

    // Subtle matte turntable surface so real shadows and light pools render cleanly
    const grid = new THREE.GridHelper(32, 32, 0x1e3a5f, 0x0f172a);
    const gridMats = Array.isArray(grid.material) ? grid.material : [grid.material];
    gridMats.forEach((m) => {
      m.transparent = true;
      m.opacity = 0.38;
    });
    scene.add(grid);

    const pedestal = new THREE.Mesh(
      new THREE.CylinderGeometry(5.8, 6.2, 0.18, 48),
      new THREE.MeshStandardMaterial({
        color: 0x0b1220,
        roughness: 0.68,
        metalness: 0.35,
      }),
    );
    pedestal.position.y = -0.09;
    pedestal.receiveShadow = true;
    scene.add(pedestal);

    const textures = createProceduralTextures(renderer.capabilities.getMaxAnisotropy());
    const pivot = new THREE.Group();
    scene.add(pivot);

    let contextLost = false;
    const runtime: ShowcaseRuntime = {
      pivot,
      textures,
      activeObj: null,
      activeIsClonedGlb: false,
      activeBeacons: [],
      activePreviewAnims: [],
      waitingForRigGlb: false,
      waitElapsed: 0,
      lookTargetY: 2.6,
      setLookTargetY: (y: number) => {
        runtime.lookTargetY = y;
      },
      clearActiveObj: () => {
        runtime.activeBeacons = [];
        runtime.activePreviewAnims = [];
        runtime.waitingForRigGlb = false;
        runtime.waitElapsed = 0;
        if (!runtime.activeObj) return;
        pivot.remove(runtime.activeObj);
        // Never dispose shared BufferGeometries/materials cloned from glbLoader cache
        const glbSub = findGlbSubtree(runtime.activeObj);
        if (glbSub && glbSub.parent) {
          glbSub.parent.remove(glbSub);
        }
        if (!runtime.activeIsClonedGlb) {
          disposeSceneResources(runtime.activeObj, { clearChildren: true, disposeTextures: false });
        }
        runtime.activeObj = null;
        runtime.activeIsClonedGlb = false;
      },
    };
    runtimeRef.current = runtime;

    // Re-normalize framing once an async rig GLB finishes attaching inside buildPreview
    const normalizeCurrentObject = (isShowingGlb: boolean, glbLoadFailed = false) => {
      const obj = runtime.activeObj;
      if (!obj) return;
      obj.scale.setScalar(1);
      obj.position.set(0, 0, 0);

      const { box, triangles, meshes, beacons, previewAnims } = measureObjectMetrics(obj);
      const size = new THREE.Vector3();
      const center = new THREE.Vector3();
      if (box.isEmpty()) {
        size.set(0, 0, 0);
        center.set(0, 0, 0);
      } else {
        box.getSize(size);
        box.getCenter(center);
      }

      onMetricsRef.current?.({
        width: Number(size.x.toFixed(2)),
        height: Number(size.y.toFixed(2)),
        depth: Number(size.z.toFixed(2)),
        triangles,
        meshes,
        showingGlb: isShowingGlb,
        glbLoadFailed,
      });

      if (!box.isEmpty()) {
        const maxDim = Math.max(size.x, size.y, size.z, 0.5);
        const targetVisual = 6.2;
        const scale = targetVisual / maxDim;
        obj.scale.multiplyScalar(scale);
        obj.position.set(-center.x * scale, -box.min.y * scale, -center.z * scale);
        runtime.setLookTargetY(size.y * scale * 0.45);
      }
      runtime.activeBeacons = beacons;
      runtime.activePreviewAnims = previewAnims;
    };

    // Orbit controls
    let yaw = 0.62;
    let pitch = 0.34;
    let distance = 12.2;
    let dragging = false;
    let lastX = 0;
    let lastY = 0;

    const onPointerDown = (e: PointerEvent) => {
      dragging = true;
      lastX = e.clientX;
      lastY = e.clientY;
    };
    const onPointerMove = (e: PointerEvent) => {
      if (!dragging) return;
      const dx = e.clientX - lastX;
      const dy = e.clientY - lastY;
      lastX = e.clientX;
      lastY = e.clientY;
      yaw -= dx * 0.008;
      pitch = THREE.MathUtils.clamp(pitch + dy * 0.006, 0.08, 1.32);
    };
    const onPointerUp = () => {
      dragging = false;
    };
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      distance = THREE.MathUtils.clamp(distance + e.deltaY * 0.012, 4.0, 26.0);
    };
    const onContextLost = (e: Event) => {
      e.preventDefault();
      contextLost = true;
    };
    const onContextRestored = () => {
      contextLost = false;
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    renderer.domElement.addEventListener('wheel', onWheel, { passive: false });
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', onContextRestored);

    const onResize = () => {
      const nw = host.clientWidth || window.innerWidth;
      const nh = host.clientHeight || window.innerHeight;
      camera.aspect = nw / Math.max(1, nh);
      camera.updateProjectionMatrix();
      renderer.setSize(nw, nh);
      composer.setSize(nw, nh);
      bloomPass.resolution.set(Math.max(1, Math.floor(nw / 2)), Math.max(1, Math.floor(nh / 2)));
    };
    window.addEventListener('resize', onResize);

    let rafId = 0;
    let prevTime = performance.now();
    let elapsed = 0;

    const animate = (now: number) => {
      rafId = requestAnimationFrame(animate);
      const dt = Math.min(0.05, (now - prevTime) * 0.001);
      prevTime = now;
      elapsed += dt;

      if (!dragging && autoRotateRef.current) {
        yaw += dt * 0.35;
      }

      // Detect async attachGlbToRig completion inside buildPreview rigs so framing snaps to final PBR GLB
      if (runtime.waitingForRigGlb && runtime.activeObj) {
        runtime.waitElapsed += dt;
        if (findGlbSubtree(runtime.activeObj)) {
          runtime.waitingForRigGlb = false;
          setLoadingGlb(false);
          normalizeCurrentObject(true, false);
        } else if (runtime.waitElapsed > 12.0) {
          runtime.waitingForRigGlb = false;
          setLoadingGlb(false);
          setLoadError(true);
        }
      }

      // Animate all attached optical beacons live (exact in-game updateOpticalBeacon)
      for (let i = 0; i < runtime.activeBeacons.length; i++) {
        updateOpticalBeacon(runtime.activeBeacons[i], elapsed, i);
      }

      // Animate mechanical rotors, xenon hazard strobes, and generator plasma cores (matches src/game/track.ts)
      if (runtime.activePreviewAnims.length > 0) {
        updatePreviewAnimations(runtime.activePreviewAnims, elapsed, dt);
      }

      if (!contextLost) {
        const cosP = Math.cos(pitch);
        camera.position.set(
          Math.sin(yaw) * cosP * distance,
          Math.sin(pitch) * distance + runtime.lookTargetY,
          Math.cos(yaw) * cosP * distance,
        );
        camera.lookAt(0, runtime.lookTargetY, 0);
        const curW = host.clientWidth || viewportW;
        const curH = host.clientHeight || viewportH;
        viewportW = curW;
        viewportH = curH;
        syncColorGradingPass(colorGradingPass, isColorGradingEnabled(), elapsed, curW, curH);
        composer.render();
      }
    };
    rafId = requestAnimationFrame(animate);

    return () => {
      unsubGrading();
      cancelAnimationFrame(rafId);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('wheel', onWheel);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored);
      window.removeEventListener('resize', onResize);
      runtime.clearActiveObj();
      runtimeRef.current = null;
      textures.dispose();
      renderPass.dispose();
      bloomPass.dispose();
      outputPass.dispose();
      colorGradingPass.dispose();
      composer.dispose();
      scene.environment = null;
      envRT.dispose();
      disposeSceneResources(scene, { clearChildren: true, disposeTextures: false });
      renderer.dispose();
      renderer.forceContextLoss();
      if (renderer.domElement.parentNode === host) {
        host.removeChild(renderer.domElement);
      }
    };
  }, []);

  // Swap active model using the exact in-game PBR loaders & rig builders (no placeholders or fake geometry)
  useEffect(() => {
    const runtime = runtimeRef.current;
    if (!runtime) return;

    let cancelled = false;
    setLoadError(false);

    const reportEmptyFailure = (glbLoadFailed: boolean) => {
      runtime.clearActiveObj();
      setLoadError(true);
      onMetricsRef.current?.({
        width: 0,
        height: 0,
        depth: 0,
        triangles: 0,
        meshes: 0,
        showingGlb: false,
        glbLoadFailed,
      });
    };

    const mountNormalized = (
      obj: THREE.Object3D,
      isGlb: boolean,
      glbLoadFailed = false,
      waitForRigGlb = false,
    ) => {
      runtime.clearActiveObj();
      runtime.activeObj = obj;
      runtime.activeIsClonedGlb = isGlb;
      runtime.waitingForRigGlb = waitForRigGlb;
      runtime.waitElapsed = 0;
      runtime.pivot.add(obj);

      const { box, triangles, meshes, beacons, previewAnims } = measureObjectMetrics(obj);
      const size = new THREE.Vector3();
      const center = new THREE.Vector3();
      if (box.isEmpty()) {
        size.set(0, 0, 0);
        center.set(0, 0, 0);
      } else {
        box.getSize(size);
        box.getCenter(center);
      }

      onMetricsRef.current?.({
        width: Number(size.x.toFixed(2)),
        height: Number(size.y.toFixed(2)),
        depth: Number(size.z.toFixed(2)),
        triangles,
        meshes,
        showingGlb: isGlb,
        glbLoadFailed,
      });

      if (!box.isEmpty()) {
        const maxDim = Math.max(size.x, size.y, size.z, 0.5);
        const targetVisual = 6.2;
        const scale = targetVisual / maxDim;
        obj.scale.multiplyScalar(scale);
        obj.position.set(-center.x * scale, -box.min.y * scale, -center.z * scale);
        runtime.setLookTargetY(size.y * scale * 0.45);
      }
      runtime.activeBeacons = beacons;
      runtime.activePreviewAnims = previewAnims;
    };

    const mountProcedural = () => {
      let builtObj: THREE.Object3D | null = null;
      try {
        builtObj = withPbrPreviewGraphics(() => asset.buildPreview(runtime.textures));
      } catch {
        builtObj = null;
      }
      if (!builtObj) {
        reportEmptyFailure(false);
        return;
      }
      mountNormalized(builtObj, false, false, false);
    };

    const loadDirectPbrGlb = (url: string) => {
      setLoadingGlb(true);
      loadGlbSceneOnce(url, { preferPbr: true, maxTextureSize: 2048 })
        .then((sourceScene) => {
          if (cancelled || runtimeRef.current !== runtime) return;
          setLoadingGlb(false);
          if (sourceScene) {
            const clone = sourceScene.clone(true);
            clone.traverse((child) => {
              if ((child as THREE.Mesh).isMesh) {
                const m = child as THREE.Mesh;
                const mats = Array.isArray(m.material) ? m.material : [m.material];
                mats.forEach((mat) => {
                  if (mat instanceof THREE.MeshStandardMaterial) {
                    const mn = (mat.name || '').toLowerCase();
                    if (mn.includes('leaves') || mat.alphaTest > 0) {
                      mat.alphaTest = Math.max(mat.alphaTest, 0.18);
                      mat.side = THREE.DoubleSide;
                    }
                  }
                });
              }
            });
            mountNormalized(clone, true, false, false);
          } else {
            reportEmptyFailure(true);
          }
        })
        .catch(() => {
          if (cancelled || runtimeRef.current !== runtime) return;
          setLoadingGlb(false);
          reportEmptyFailure(true);
        });
    };

    const loadFromGameAsset = (fallbackUrl: string | null) => {
      if (!asset.loadGameAsset) {
        if (fallbackUrl) {
          loadDirectPbrGlb(fallbackUrl);
        } else {
          reportEmptyFailure(true);
        }
        return;
      }
      setLoadingGlb(true);
      withPbrPreviewGraphics(() => asset.loadGameAsset!())
        .then((loadedObj) => {
          if (cancelled || runtimeRef.current !== runtime) return;
          if (loadedObj) {
            setLoadingGlb(false);
            mountNormalized(loadedObj, true, false, false);
          } else if (fallbackUrl) {
            loadDirectPbrGlb(fallbackUrl);
          } else {
            setLoadingGlb(false);
            reportEmptyFailure(true);
          }
        })
        .catch(() => {
          if (cancelled || runtimeRef.current !== runtime) return;
          if (fallbackUrl) {
            loadDirectPbrGlb(fallbackUrl);
          } else {
            setLoadingGlb(false);
            reportEmptyFailure(true);
          }
        });
    };

    const shouldLoadGlb = Boolean((resolvedGlbUrl || asset.loadGameAsset) && viewMode === 'glb');

    if (shouldLoadGlb && asset.boundGlbUrl && asset.loadGameAsset) {
      loadFromGameAsset(resolvedGlbUrl);
    } else if (shouldLoadGlb && asset.boundGlbUrl) {
      let builtObj: THREE.Object3D | null = null;
      try {
        builtObj = withPbrPreviewGraphics(() => asset.buildPreview(runtime.textures));
      } catch {
        builtObj = null;
      }
      if (builtObj && expectsGlbRigSubtree(builtObj)) {
        setLoadingGlb(true);
        mountNormalized(builtObj, false, false, true);
      } else {
        if (builtObj) {
          disposeSceneResources(builtObj, { clearChildren: true, disposeTextures: false });
        }
        loadFromGameAsset(resolvedGlbUrl);
      }
    } else if (shouldLoadGlb) {
      loadFromGameAsset(resolvedGlbUrl);
    } else {
      setLoadingGlb(false);
      mountProcedural();
    }

    return () => {
      cancelled = true;
    };
  }, [asset, resolvedGlbUrl, viewMode]);

  return (
    <div className="relative w-full h-full">
      <div
        ref={hostRef}
        className="w-full h-full cursor-grab active:cursor-grabbing"
        aria-label={asset.nameEn}
      />
      {loadingGlb && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
          <div className="px-4 py-2 bg-[#060a12]/85 border border-emerald-400/50 text-emerald-300 font-mono-tabular text-xs uppercase tracking-widest">
            Завантаження PBR-моделі...
          </div>
        </div>
      )}
      {!loadingGlb && loadError && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
          <div className="px-4 py-2 bg-[#060a12]/85 border border-rose-500/60 text-rose-300 font-mono-tabular text-xs uppercase tracking-widest">
            Не вдалося завантажити модель
          </div>
        </div>
      )}
    </div>
  );
};
