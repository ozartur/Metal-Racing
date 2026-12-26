import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { createProceduralTextures } from '../game/textures';
import { disposeSceneResources } from '../game/sceneLifecycle';
import { ProceduralAssetEntry } from '../game/proceduralCatalog';

export interface ProceduralAssetMetrics {
  width: number;
  height: number;
  depth: number;
  triangles: number;
  meshes: number;
}

interface ProceduralAssetShowcase3DProps {
  asset: ProceduralAssetEntry;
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

export const ProceduralAssetShowcase3D: React.FC<ProceduralAssetShowcase3DProps> = ({
  asset,
  autoRotate = true,
  onMetrics,
}) => {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const autoRotateRef = useRef(autoRotate);
  autoRotateRef.current = autoRotate;
  const onMetricsRef = useRef(onMetrics);
  onMetricsRef.current = onMetrics;

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    const w = host.clientWidth || window.innerWidth;
    const h = host.clientHeight || window.innerHeight;

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(w, h);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    host.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x070b14);
    scene.fog = new THREE.FogExp2(0x070b14, 0.012);

    const camera = new THREE.PerspectiveCamera(40, w / Math.max(1, h), 0.1, 400);

    // Matching studio lighting
    const hemi = new THREE.HemisphereLight(0xcbd5e1, 0x0f172a, 1.15);
    scene.add(hemi);
    const keyLight = new THREE.DirectionalLight(0xfff4df, 2.2);
    keyLight.position.set(16, 22, 18);
    scene.add(keyLight);
    const rimLight = new THREE.DirectionalLight(0x38bdf8, 1.35);
    rimLight.position.set(-18, 12, -14);
    scene.add(rimLight);
    const fillLight = new THREE.DirectionalLight(0xf59e0b, 0.55);
    fillLight.position.set(10, 4, -18);
    scene.add(fillLight);

    // Technical reference turntable + grid
    const grid = new THREE.GridHelper(32, 32, 0x38bdf8, 0x1e293b);
    grid.position.y = 0;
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

    let builtObj: THREE.Object3D;
    try {
      builtObj = asset.buildPreview(textures);
    } catch {
      builtObj = new THREE.Mesh(
        new THREE.BoxGeometry(2, 2, 2),
        new THREE.MeshStandardMaterial({ color: 0xf43f5e, wireframe: true }),
      );
    }
    pivot.add(builtObj);

    const { box, triangles, meshes } = measureObjectMetrics(builtObj);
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
    });

    // Normalize display size so both a 0.5m cone and a 50m citadel frame cleanly on the turntable
    const maxDim = Math.max(size.x, size.y, size.z, 0.5);
    const targetVisual = 6.2;
    const scale = targetVisual / maxDim;
    builtObj.scale.multiplyScalar(scale);
    builtObj.position.set(
      -center.x * scale,
      -box.min.y * scale,
      -center.z * scale,
    );

    // Interactive orbit controls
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

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    renderer.domElement.addEventListener('wheel', onWheel, { passive: false });

    const onResize = () => {
      const nw = host.clientWidth || window.innerWidth;
      const nh = host.clientHeight || window.innerHeight;
      camera.aspect = nw / Math.max(1, nh);
      camera.updateProjectionMatrix();
      renderer.setSize(nw, nh);
    };
    window.addEventListener('resize', onResize);

    const lookTargetY = (size.y * scale) * 0.45;
    let rafId = 0;
    let prevTime = performance.now();

    const animate = (now: number) => {
      rafId = requestAnimationFrame(animate);
      const dt = Math.min(0.05, (now - prevTime) * 0.001);
      prevTime = now;

      if (!dragging && autoRotateRef.current) {
        yaw += dt * 0.35;
      }

      const cosP = Math.cos(pitch);
      camera.position.set(
        Math.sin(yaw) * cosP * distance,
        Math.sin(pitch) * distance + lookTargetY,
        Math.cos(yaw) * cosP * distance,
      );
      camera.lookAt(0, lookTargetY, 0);
      renderer.render(scene, camera);
    };
    rafId = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(rafId);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('wheel', onWheel);
      window.removeEventListener('resize', onResize);
      disposeSceneResources(scene, { clearChildren: true, disposeTextures: false });
      renderer.dispose();
      if (renderer.domElement.parentNode === host) {
        host.removeChild(renderer.domElement);
      }
    };
  }, [asset]);

  return (
    <div
      ref={hostRef}
      className="w-full h-full cursor-grab active:cursor-grabbing"
      aria-label={asset.nameEn}
    />
  );
};
