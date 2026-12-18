import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { buildCombatCar, CombatCarRig } from '../game/models';
import { createProceduralTextures } from '../game/textures';
import { CAR_CATALOG, CarId, PAINT_OPTIONS, PaintId } from '../game/types';

interface CarShowcase3DProps {
  carId: CarId;
  paintId: PaintId;
  demoActive?: boolean;
  className?: string;
}

const MAX_SHOWCASE_PARTICLES = 90;

export const CarShowcase3D: React.FC<CarShowcase3DProps> = ({
  carId,
  paintId,
  demoActive = true,
  className = '',
}) => {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const carIdRef = useRef<CarId>(carId);
  const paintIdRef = useRef<PaintId>(paintId);
  const demoActiveRef = useRef<boolean>(demoActive);
  const rebuildCarRef = useRef<(() => void) | null>(null);

  carIdRef.current = carId;
  paintIdRef.current = paintId;
  demoActiveRef.current = demoActive;

  useEffect(() => {
    rebuildCarRef.current?.();
  }, [carId, paintId]);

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

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      alpha: true,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.2;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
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
    scene.background = new THREE.Color(0x070b14);
    scene.fog = new THREE.FogExp2(0x070b14, 0.028);

    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(36, width / height, 0.5, 120);
    camera.position.set(5.4, 2.75, 5.4);

    // 3-Point Studio Lighting Rig
    const hemi = new THREE.HemisphereLight(0x93c5fd, 0x1e293b, 0.95);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xfff1d6, 2.2);
    keyLight.position.set(6, 10, 6);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.width = 1024;
    keyLight.shadow.mapSize.height = 1024;
    keyLight.shadow.camera.left = -4.5;
    keyLight.shadow.camera.right = 4.5;
    keyLight.shadow.camera.top = 4.5;
    keyLight.shadow.camera.bottom = -4.5;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x38bdf8, 1.1);
    rimLight.position.set(-7, 4.5, -6);
    scene.add(rimLight);

    // Studio Turntable Platform
    const turntableGroup = new THREE.Group();
    const deck = new THREE.Mesh(
      new THREE.CylinderGeometry(3.45, 3.7, 0.34, 48),
      new THREE.MeshStandardMaterial({ color: 0x111827, metalness: 0.78, roughness: 0.28 }),
    );
    deck.position.y = -0.17;
    deck.receiveShadow = true;

    const rimRing = new THREE.Mesh(
      new THREE.TorusGeometry(3.48, 0.045, 8, 48),
      new THREE.MeshStandardMaterial({
        color: 0xf59e0b,
        emissive: 0xd97706,
        emissiveIntensity: 1.5,
        metalness: 0.85,
        roughness: 0.22,
      }),
    );
    rimRing.rotation.x = Math.PI / 2;
    rimRing.position.y = 0.01;

    const floor = new THREE.Mesh(
      new THREE.CircleGeometry(28, 36),
      new THREE.MeshStandardMaterial({ color: 0x090e1a, metalness: 0.4, roughness: 0.65 }),
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -0.34;
    floor.receiveShadow = true;

    turntableGroup.add(deck, rimRing, floor);
    scene.add(turntableGroup);

    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const textures = createProceduralTextures(maxAniso);

    // Exhaust Particle System in Showroom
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
      size: 0.72,
      map: textures.particleSoft,
      vertexColors: true,
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
    });
    const pPoints = new THREE.Points(pGeo, pMat);
    pPoints.frustumCulled = false;
    scene.add(pPoints);

    let activeRig: CombatCarRig | null = null;
    const carAnchor = new THREE.Group();
    scene.add(carAnchor);

    const disposeObject = (obj: THREE.Object3D) => {
      obj.traverse((child) => {
        if ((child as THREE.Mesh).isMesh) {
          const m = child as THREE.Mesh;
          m.geometry?.dispose();
          if (Array.isArray(m.material)) m.material.forEach((mat) => mat.dispose());
          else m.material?.dispose();
        }
      });
    };

    const mountCar = () => {
      if (activeRig) {
        carAnchor.remove(activeRig.root);
        disposeObject(activeRig.root);
        activeRig = null;
      }
      const paint = PAINT_OPTIONS.find((p) => p.id === paintIdRef.current) ?? PAINT_OPTIONS[0];
      const spec = CAR_CATALOG.find((c) => c.id === carIdRef.current) ?? CAR_CATALOG[0];
      const rig = buildCombatCar(spec.id, paint, textures, isSoftwareGl, false, true);
      rig.root.position.y = spec.hoverHeight;
      carAnchor.add(rig.root);
      activeRig = rig;
    };

    rebuildCarRef.current = mountCar;
    mountCar();

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    // Orbit Drag Controls
    let dragging = false;
    let lastX = 0;
    let lastY = 0;
    let targetYaw = 0.65;
    let currentYaw = 0.65;
    let targetPitch = 0.32;
    let currentPitch = 0.32;
    let targetDist = 7.4;
    let currentDist = 7.4;

    const onPointerDown = (e: PointerEvent) => {
      dragging = true;
      lastX = e.clientX;
      lastY = e.clientY;
      renderer.domElement.setPointerCapture?.(e.pointerId);
    };
    const onPointerMove = (e: PointerEvent) => {
      if (!dragging) return;
      const dx = e.clientX - lastX;
      const dy = e.clientY - lastY;
      lastX = e.clientX;
      lastY = e.clientY;
      targetYaw -= dx * 0.011;
      targetPitch = THREE.MathUtils.clamp(targetPitch + dy * 0.008, 0.12, 0.95);
    };
    const onPointerUp = (e: PointerEvent) => {
      dragging = false;
      renderer.domElement.releasePointerCapture?.(e.pointerId);
    };
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      targetDist = THREE.MathUtils.clamp(targetDist + e.deltaY * 0.005, 5.2, 10.5);
    };
    const onContextLost = (e: Event) => {
      e.preventDefault();
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    renderer.domElement.addEventListener('wheel', onWheel, { passive: false });
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);

    const resizeObserver = new ResizeObserver(() => {
      const w = container.clientWidth || 480;
      const h = container.clientHeight || 320;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    resizeObserver.observe(container);

    let disposed = false;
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

      if (!dragging) {
        targetYaw += dt * 0.42;
      }
      currentYaw = THREE.MathUtils.damp(currentYaw, targetYaw, 8, dt);
      currentPitch = THREE.MathUtils.damp(currentPitch, targetPitch, 8, dt);
      currentDist = THREE.MathUtils.damp(currentDist, targetDist, 8, dt);

      const cosP = Math.cos(currentPitch);
      camera.position.set(
        Math.sin(currentYaw) * cosP * currentDist,
        Math.sin(currentPitch) * currentDist + 0.8,
        Math.cos(currentYaw) * cosP * currentDist,
      );
      camera.lookAt(0, 1.0, 0);

      if (activeRig) {
        const spec = CAR_CATALOG.find((c) => c.id === carIdRef.current) ?? CAR_CATALOG[0];
        const hoverBob = spec.hoverHeight > 0 ? Math.sin(elapsed * 4.5) * 0.09 : 0;
        activeRig.root.position.y = spec.hoverHeight + hoverBob;

        const isDemo = demoActiveRef.current;
        const steerSweep = isDemo ? Math.sin(elapsed * 1.9) * 0.42 : 0;
        activeRig.frontWheels.forEach((fw) => {
          fw.rotation.y = THREE.MathUtils.damp(fw.rotation.y, steerSweep, 10, dt);
        });

        wheelSpin += dt * (isDemo ? 16 : 3.2);
        activeRig.allWheelSpinners.forEach((w) => {
          w.rotation.x = wheelSpin;
        });

        activeRig.nitroFlames.forEach((fl) => {
          fl.visible = isDemo;
          if (isDemo) fl.scale.set(1, 1, 0.8 + Math.random() * 0.55);
        });

        if (isDemo && Math.random() < 0.72) {
          const isPlasma = carIdRef.current === 'air_blade';
          const isStack = carIdRef.current === 'battle_trak';
          activeRig.exhaustOffsets.forEach((off) => {
            const p = particles[pCursor];
            pCursor = (pCursor + 1) % MAX_SHOWCASE_PARTICLES;
            p.active = true;
            p.x = off.x + (Math.random() - 0.5) * 0.1;
            p.y = off.y + spec.hoverHeight + (Math.random() - 0.5) * 0.1;
            p.z = off.z;
            p.vx = (Math.random() - 0.5) * 0.9;
            p.vy = isStack ? 3.4 + Math.random() * 1.8 : 0.6 + Math.random() * 1.0;
            p.vz = isStack ? -0.8 : -4.8 - Math.random() * 2.2;
            p.life = 0.34;
            p.maxLife = 0.34;
            p.r = isPlasma ? 0.25 : 1.0;
            p.g = isPlasma ? 0.78 : 0.5 + Math.random() * 0.4;
            p.b = isPlasma ? 1.0 : 0.14;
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
        const fade = p.life / p.maxLife;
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

      renderer.render(scene, camera);

      if (isSoftwareGl) afterDraw(tick);
      else frameId = requestAnimationFrame(tick);
    };

    if (isSoftwareGl) afterDraw(tick);
    else frameId = requestAnimationFrame(tick);

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      resizeObserver.disconnect();
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('wheel', onWheel);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      textures.dispose();
      pGeo.dispose();
      pMat.dispose();
      disposeObject(scene);
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  return <div ref={hostRef} className={`w-full h-full cursor-grab active:cursor-grabbing ${className}`} />;
};
