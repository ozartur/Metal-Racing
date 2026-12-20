import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { buildCombatCar, CombatCarRig, isCustomGlbCar } from '../game/models';
import { createProceduralTextures } from '../game/textures';
import { CAR_CATALOG, CarId, FrontWeaponId, PAINT_OPTIONS, PaintId } from '../game/types';

export type HullFinish = 'metallic' | 'matte';

interface CarShowcase3DProps {
  carId: CarId;
  paintId: PaintId;
  frontWeaponId?: FrontWeaponId;
  finish?: HullFinish;
  demoActive?: boolean;
  cameraZoom?: number;
  highlightRoofGun?: boolean;
  className?: string;
}

const MAX_SHOWCASE_PARTICLES = 90;

const ROOF_Y_BY_CAR: Partial<Record<CarId, number>> = {
  dirt_devil: 1.48,
  marauder: 1.42,
  battle_trak: 1.72,
  air_blade: 1.08,
  havoc_titan: 1.88,
  omega_archon: 1.9,
};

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

  // Turret swivel base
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
    // X-90 Ion Laser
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
  className = '',
}) => {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const carIdRef = useRef<CarId>(carId);
  const paintIdRef = useRef<PaintId>(paintId);
  const weaponIdRef = useRef<FrontWeaponId | undefined>(frontWeaponId);
  const finishRef = useRef<HullFinish>(finish);
  const demoActiveRef = useRef<boolean>(demoActive);
  const highlightGunRef = useRef<boolean>(highlightRoofGun);
  const targetDistRef = useRef<number>(cameraZoom);
  const rebuildCarRef = useRef<(() => void) | null>(null);

  carIdRef.current = carId;
  paintIdRef.current = paintId;
  weaponIdRef.current = frontWeaponId;
  finishRef.current = finish;
  demoActiveRef.current = demoActive;
  highlightGunRef.current = highlightRoofGun;
  targetDistRef.current = cameraZoom;

  useEffect(() => {
    rebuildCarRef.current?.();
  }, [carId, paintId, frontWeaponId, finish]);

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
    renderer.toneMappingExposure = 1.24;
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
    scene.background = new THREE.Color(0x060911);
    scene.fog = new THREE.FogExp2(0x060911, 0.025);

    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(36, width / height, 0.5, 120);
    camera.position.set(5.4, 2.75, 5.4);

    // 3-Point Studio Lighting Rig
    const hemi = new THREE.HemisphereLight(0x93c5fd, 0x1e293b, 0.95);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xfff1d6, 2.3);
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

    const rimLight = new THREE.DirectionalLight(0x00f0ff, 1.25);
    rimLight.position.set(-7, 4.5, -6);
    scene.add(rimLight);

    // Studio Turntable Platform with Tactical Hex Rings
    const turntableGroup = new THREE.Group();
    const deck = new THREE.Mesh(
      new THREE.CylinderGeometry(3.45, 3.75, 0.34, 48),
      new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.82, roughness: 0.25 }),
    );
    deck.position.y = -0.17;
    deck.receiveShadow = true;

    const rimRing = new THREE.Mesh(
      new THREE.TorusGeometry(3.48, 0.045, 8, 48),
      new THREE.MeshStandardMaterial({
        color: 0xff9d00,
        emissive: 0xea580c,
        emissiveIntensity: 1.65,
        metalness: 0.85,
        roughness: 0.22,
      }),
    );
    rimRing.rotation.x = Math.PI / 2;
    rimRing.position.y = 0.01;

    const outerCyanRing = new THREE.Mesh(
      new THREE.TorusGeometry(4.2, 0.025, 6, 48),
      new THREE.MeshStandardMaterial({
        color: 0x00f0ff,
        emissive: 0x00f0ff,
        emissiveIntensity: 1.1,
        metalness: 0.7,
        roughness: 0.25,
      }),
    );
    outerCyanRing.rotation.x = Math.PI / 2;
    outerCyanRing.position.y = -0.3;

    const floor = new THREE.Mesh(
      new THREE.CircleGeometry(28, 36),
      new THREE.MeshStandardMaterial({ color: 0x060a13, metalness: 0.4, roughness: 0.65 }),
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -0.34;
    floor.receiveShadow = true;

    turntableGroup.add(deck, rimRing, outerCyanRing, floor);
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
    let weaponMount: THREE.Group | null = null;
    const carAnchor = new THREE.Group();
    scene.add(carAnchor);

    const disposeObject = (obj: THREE.Object3D) => {
      obj.traverse((child) => {
        if ((child as THREE.Mesh).isMesh) {
          const m = child as THREE.Mesh;
          if (!m.userData.sharedGeometry) m.geometry?.dispose();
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
        weaponMount = null;
      }
      const paint = PAINT_OPTIONS.find((p) => p.id === paintIdRef.current) ?? PAINT_OPTIONS[0];
      const spec = CAR_CATALOG.find((c) => c.id === carIdRef.current) ?? CAR_CATALOG[0];
      const rig = buildCombatCar(spec.id, paint, textures, isSoftwareGl, false, true);

      // Apply Metallic vs Matte shader finish
      if (finishRef.current === 'matte') {
        rig.primaryMat.roughness = 0.78;
        rig.primaryMat.metalness = 0.16;
        rig.primaryMat.clearcoat = 0.05;
      } else {
        rig.primaryMat.roughness = 0.22;
        rig.primaryMat.metalness = 0.74;
        rig.primaryMat.clearcoat = 0.92;
      }
      rig.primaryMat.needsUpdate = true;

      if (weaponIdRef.current && !spec.id.startsWith('spec_') && !isCustomGlbCar(spec.id)) {
        const wGroup = buildRoofWeaponPreview(weaponIdRef.current);
        wGroup.position.set(0, ROOF_Y_BY_CAR[spec.id] ?? 1.45, 0.15);
        rig.bodyGroup.add(wGroup);
        weaponMount = wGroup;
      }

      rig.root.position.y = spec.hoverHeight;
      const tScale =
        spec.showcaseZoom && spec.showcaseZoom >= 13.5
          ? 1.95
          : spec.showcaseZoom && spec.showcaseZoom >= 10.5
          ? 1.65
          : 1.0;
      deck.scale.set(tScale, 1, tScale);
      rimRing.scale.set(tScale, tScale, 1);
      outerCyanRing.scale.set(tScale, tScale, 1);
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
    let userDistOffset = 0;
    let currentDist = targetDistRef.current;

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
      userDistOffset = THREE.MathUtils.clamp(userDistOffset + e.deltaY * 0.005, -3.5, 6.0);
    };
    const onContextLost = (e: Event) => {
      e.preventDefault();
    };
    const onContextRestored = () => {
      mountCar();
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerUp);
    renderer.domElement.addEventListener('wheel', onWheel, { passive: false });
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', onContextRestored);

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
        targetYaw += dt * 0.38;
      }
      const desiredDist = THREE.MathUtils.clamp(targetDistRef.current + userDistOffset, 4.8, 22.0);
      currentYaw = THREE.MathUtils.damp(currentYaw, targetYaw, 8, dt);
      currentPitch = THREE.MathUtils.damp(currentPitch, targetPitch, 8, dt);
      currentDist = THREE.MathUtils.damp(currentDist, desiredDist, 6, dt);

      const cosP = Math.cos(currentPitch);
      camera.position.set(
        Math.sin(currentYaw) * cosP * currentDist,
        Math.sin(currentPitch) * currentDist + (highlightGunRef.current ? 1.15 : 0.8),
        Math.cos(currentYaw) * cosP * currentDist,
      );
      camera.lookAt(0, highlightGunRef.current ? 1.25 : 0.98, 0);

      if (weaponMount) {
        weaponMount.rotation.y = highlightGunRef.current ? Math.sin(elapsed * 1.4) * 0.35 : 0;
      }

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

        activeRig.onAnimate?.(dt, elapsed, steerSweep);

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
      window.removeEventListener('pointercancel', onPointerUp);
      renderer.domElement.removeEventListener('wheel', onWheel);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored);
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
