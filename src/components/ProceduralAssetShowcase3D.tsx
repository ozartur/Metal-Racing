import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { loadGlbSceneOnce } from '../game/glbLoader';
import { createProceduralTextures, ProceduralTextures } from '../game/textures';
import { disposeSceneResources } from '../game/sceneLifecycle';
import { ProceduralAssetEntry } from '../game/proceduralCatalog';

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

function measureObjectMetrics(root: THREE.Object3D): {
  box: THREE.Box3;
  triangles: number;
  meshes: number;
} {
  root.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(root);
  let triangles = 0;
  let meshes = 0;
  root.traverse((obj) => {
    if ((obj as THREE.Mesh).isMesh) {
      const m = obj as THREE.Mesh;
      meshes += 1;
      const geo = m.geometry;
      if (geo) {
        if (geo.index) {
          triangles += Math.floor(geo.index.count / 3);
        } else if (geo.attributes?.position) {
          triangles += Math.floor(geo.attributes.position.count / 3);
        }
      }
    }
  });
  return { box, triangles, meshes };
}

interface ShowcaseRuntime {
  pivot: THREE.Group;
  textures: ProceduralTextures;
  activeObj: THREE.Object3D | null;
  activeIsClonedGlb: boolean;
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

  // Persistent single WebGLRenderer for the lifetime of the modal (prevents Chrome WebGL context exhaustion!)
  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    const w = host.clientWidth || window.innerWidth;
    const h = host.clientHeight || window.innerHeight;

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance',
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(w, h);
    renderer.setClearColor(0x070b14, 1);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.18;
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.backgroundColor = '#070b14';
    host.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x070b14);
    scene.fog = new THREE.FogExp2(0x070b14, 0.012);

    const camera = new THREE.PerspectiveCamera(40, w / Math.max(1, h), 0.1, 400);

    // Studio lighting
    const hemi = new THREE.HemisphereLight(0xdbeafe, 0x0f172a, 1.25);
    scene.add(hemi);
    const keyLight = new THREE.DirectionalLight(0xfff4df, 2.35);
    keyLight.position.set(16, 22, 18);
    scene.add(keyLight);
    const rimLight = new THREE.DirectionalLight(0x38bdf8, 1.45);
    rimLight.position.set(-18, 12, -14);
    scene.add(rimLight);
    const fillLight = new THREE.DirectionalLight(0xf59e0b, 0.6);
    fillLight.position.set(10, 4, -18);
    scene.add(fillLight);

    // Reference turntable + grid
    const grid = new THREE.GridHelper(32, 32, 0x38bdf8, 0x1e293b);
    const gridMats = Array.isArray(grid.material) ? grid.material : [grid.material];
    gridMats.forEach((m) => {
      m.transparent = true;
      m.opacity = 0.45;
    });
    scene.add(grid);

    const pedestal = new THREE.Mesh(
      new THREE.CylinderGeometry(5.8, 6.2, 0.18, 48),
      new THREE.MeshStandardMaterial({
        color: 0x0d1526,
        roughness: 0.45,
        metalness: 0.65,
      }),
    );
    pedestal.position.y = -0.1;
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
      lookTargetY: 2.6,
      setLookTargetY: (y: number) => {
        runtime.lookTargetY = y;
      },
      clearActiveObj: () => {
        if (!runtime.activeObj) return;
        pivot.remove(runtime.activeObj);
        if (!runtime.activeIsClonedGlb) {
          disposeSceneResources(runtime.activeObj, { clearChildren: true, disposeTextures: false });
        }
        runtime.activeObj = null;
        runtime.activeIsClonedGlb = false;
      },
    };
    runtimeRef.current = runtime;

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
      distance = THREE.MathUtils.clamp(distance + e.deltaY * 0.012, 5.2, 26.0);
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
    };
    window.addEventListener('resize', onResize);

    let rafId = 0;
    let prevTime = performance.now();

    const animate = (now: number) => {
      rafId = requestAnimationFrame(animate);
      const dt = Math.min(0.05, (now - prevTime) * 0.001);
      prevTime = now;

      if (!dragging && autoRotateRef.current) {
        yaw += dt * 0.35;
      }

      if (!contextLost) {
        const cosP = Math.cos(pitch);
        camera.position.set(
          Math.sin(yaw) * cosP * distance,
          Math.sin(pitch) * distance + runtime.lookTargetY,
          Math.cos(yaw) * cosP * distance,
        );
        camera.lookAt(0, runtime.lookTargetY, 0);
        renderer.render(scene, camera);
      }
    };
    rafId = requestAnimationFrame(animate);

    return () => {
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
      disposeSceneResources(scene, { clearChildren: true, disposeTextures: false });
      renderer.dispose();
      renderer.forceContextLoss();
      if (renderer.domElement.parentNode === host) {
        host.removeChild(renderer.domElement);
      }
    };
  }, []);

  // Swap only the active model inside the persistent renderer when asset / viewMode changes
  useEffect(() => {
    const runtime = runtimeRef.current;
    if (!runtime) return;

    let cancelled = false;

    const mountNormalized = (obj: THREE.Object3D, isGlb: boolean, glbLoadFailed = false) => {
      runtime.clearActiveObj();
      runtime.activeObj = obj;
      runtime.activeIsClonedGlb = isGlb;
      runtime.pivot.add(obj);

      const { box, triangles, meshes } = measureObjectMetrics(obj);
      const size = new THREE.Vector3();
      const center = new THREE.Vector3();
      if (box.isEmpty()) {
        size.set(2, 2, 2);
        center.set(0, 1, 0);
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

      const maxDim = Math.max(size.x, size.y, size.z, 0.5);
      const targetVisual = 6.2;
      const scale = targetVisual / maxDim;
      obj.scale.multiplyScalar(scale);
      obj.position.set(-center.x * scale, -box.min.y * scale, -center.z * scale);
      runtime.setLookTargetY(size.y * scale * 0.45);
    };

    const mountProcedural = (glbLoadFailed = false) => {
      let builtObj: THREE.Object3D;
      try {
        builtObj = asset.buildPreview(runtime.textures);
      } catch {
        builtObj = new THREE.Mesh(
          new THREE.BoxGeometry(2, 2, 2),
          new THREE.MeshStandardMaterial({ color: 0xf43f5e, wireframe: true }),
        );
      }
      mountNormalized(builtObj, false, glbLoadFailed);
    };

    const shouldLoadGlb = Boolean(resolvedGlbUrl && viewMode === 'glb');
    if (shouldLoadGlb && resolvedGlbUrl) {
      setLoadingGlb(true);
      loadGlbSceneOnce(resolvedGlbUrl)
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
            mountNormalized(clone, true, false);
          } else {
            mountProcedural(true);
          }
        })
        .catch(() => {
          if (cancelled || runtimeRef.current !== runtime) return;
          setLoadingGlb(false);
          mountProcedural(true);
        });
    } else {
      setLoadingGlb(false);
      mountProcedural(false);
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
            Завантаження GLB...
          </div>
        </div>
      )}
    </div>
  );
};
