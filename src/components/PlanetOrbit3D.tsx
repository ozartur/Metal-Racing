import React, { useEffect, useRef } from 'react';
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
import { getSharedRgbeLoader, getSharedTextureLoader } from '../game/glbLoader';
import { CareerWorldId } from '../game/types';

interface PlanetOrbit3DProps {
  worldId: CareerWorldId;
  unlocked: boolean;
}

const WORLD_BOSS_HDRI: Record<
  CareerWorldId,
  { url: string; bgIntensity: number; envIntensity: number }
> = {
  terra_prime: {
    url: '/3d/massive_dark_industrial_cyber-metropoli.hdr',
    bgIntensity: 0.72,
    envIntensity: 0.45,
  },
  glacius_vii: {
    url: '/3d/Glacius-VII Glacial Rift Gorge (Aegir Ice Canyon) HDRI_1.jpg',
    bgIntensity: 0.62,
    envIntensity: 0.44,
  },
  luna_ix: {
    url: '/3d/Luna-IX Solar Eclipse Nightside (Umbra Darkside Outpost).jpg',
    bgIntensity: 0.78,
    envIntensity: 0.42,
  },
  ares_iv: {
    url: '/3d/ares_olympus_boss.jpg',
    bgIntensity: 0.66,
    envIntensity: 0.44,
  },
  kronos_v: {
    url: '/3d/kronos_apex_boss.jpg',
    bgIntensity: 0.68,
    envIntensity: 0.46,
  },
};

function createPlanetSurfaceTexture(worldId: CareerWorldId): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  // Deterministic pseudo-random helper so each planet looks consistent
  let seed =
    worldId === 'terra_prime'
      ? 101
      : worldId === 'glacius_vii'
      ? 151
      : worldId === 'luna_ix'
      ? 202
      : worldId === 'ares_iv'
      ? 303
      : 404;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };

  if (worldId === 'terra_prime') {
    const oceanGrad = ctx.createLinearGradient(0, 0, 0, 256);
    oceanGrad.addColorStop(0, '#0f3b68');
    oceanGrad.addColorStop(0.5, '#072a52');
    oceanGrad.addColorStop(1, '#0f3b68');
    ctx.fillStyle = oceanGrad;
    ctx.fillRect(0, 0, 512, 256);

    // Continents
    for (let i = 0; i < 42; i++) {
      const cx = rand() * 512;
      const cy = 36 + rand() * 184;
      const rx = 18 + rand() * 44;
      const ry = 10 + rand() * 24;
      ctx.fillStyle = i % 3 === 0 ? '#b47b38' : i % 2 === 0 ? '#2f7a4d' : '#1f5e3b';
      ctx.beginPath();
      ctx.ellipse(cx, cy, rx, ry, rand() * Math.PI, 0, Math.PI * 2);
      ctx.fill();
    }

    // Polar caps
    ctx.fillStyle = '#e2f1ff';
    ctx.fillRect(0, 0, 512, 18);
    ctx.fillRect(0, 238, 512, 18);
  } else if (worldId === 'glacius_vii') {
    const iceGrad = ctx.createLinearGradient(0, 0, 0, 256);
    iceGrad.addColorStop(0, '#e0f2fe');
    iceGrad.addColorStop(0.28, '#0284c7');
    iceGrad.addColorStop(0.5, '#0c4a6e');
    iceGrad.addColorStop(0.72, '#0284c7');
    iceGrad.addColorStop(1, '#e0f2fe');
    ctx.fillStyle = iceGrad;
    ctx.fillRect(0, 0, 512, 256);

    // Glacial rift fissures & glowing cyan crystal veins
    for (let i = 0; i < 44; i++) {
      ctx.fillStyle = i % 2 === 0 ? 'rgba(186, 230, 253, 0.42)' : 'rgba(56, 189, 248, 0.28)';
      ctx.beginPath();
      ctx.ellipse(rand() * 512, 18 + rand() * 220, 26 + rand() * 58, 4 + rand() * 10, (rand() - 0.5) * 0.65, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = 'rgba(224, 242, 254, 0.85)';
    ctx.fillRect(0, 0, 512, 24);
    ctx.fillRect(0, 232, 512, 24);
  } else if (worldId === 'luna_ix') {
    ctx.fillStyle = '#64748b';
    ctx.fillRect(0, 0, 512, 256);

    // Dark basalt mare basins
    for (let i = 0; i < 16; i++) {
      ctx.fillStyle = 'rgba(30, 41, 59, 0.55)';
      ctx.beginPath();
      ctx.ellipse(rand() * 512, rand() * 256, 26 + rand() * 48, 18 + rand() * 32, rand() * 3, 0, Math.PI * 2);
      ctx.fill();
    }

    // Impact craters
    for (let i = 0; i < 85; i++) {
      const x = rand() * 512;
      const y = rand() * 256;
      const r = 3 + rand() * 16;
      ctx.fillStyle = 'rgba(15, 23, 42, 0.45)';
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = 'rgba(226, 232, 240, 0.42)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(x - 0.8, y - 0.8, r, 0, Math.PI * 2);
      ctx.stroke();
    }
  } else if (worldId === 'ares_iv') {
    const marsGrad = ctx.createLinearGradient(0, 0, 0, 256);
    marsGrad.addColorStop(0, '#7c2d12');
    marsGrad.addColorStop(0.5, '#b43b15');
    marsGrad.addColorStop(1, '#6b1d10');
    ctx.fillStyle = marsGrad;
    ctx.fillRect(0, 0, 512, 256);

    // Rust & canyon striations
    for (let i = 0; i < 48; i++) {
      ctx.fillStyle = i % 2 === 0 ? 'rgba(249, 115, 22, 0.32)' : 'rgba(67, 20, 7, 0.42)';
      ctx.beginPath();
      ctx.ellipse(rand() * 512, 24 + rand() * 208, 22 + rand() * 64, 6 + rand() * 14, (rand() - 0.5) * 0.4, 0, Math.PI * 2);
      ctx.fill();
    }

    // Volcanic calderas
    for (let i = 0; i < 18; i++) {
      const x = rand() * 512;
      const y = 30 + rand() * 196;
      const r = 4 + rand() * 12;
      ctx.fillStyle = 'rgba(42, 10, 6, 0.6)';
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Thin CO2 frost caps
    ctx.fillStyle = 'rgba(255, 237, 213, 0.78)';
    ctx.fillRect(0, 0, 512, 12);
    ctx.fillRect(0, 244, 512, 12);
  } else {
    // kronos_v — banded plasma storm giant
    const bandColors = ['#1e1b4b', '#4c1d95', '#6d28d9', '#312e81', '#7e22ce', '#f59e0b', '#3b0764'];
    for (let y = 0; y < 256; y += 6) {
      const idx = Math.floor((y / 256) * bandColors.length * 2.2) % bandColors.length;
      ctx.fillStyle = bandColors[idx];
      ctx.fillRect(0, y, 512, 7);
    }

    // Swirling storm streaks + great vortex
    for (let i = 0; i < 40; i++) {
      ctx.fillStyle = i % 3 === 0 ? 'rgba(251, 191, 36, 0.25)' : 'rgba(192, 132, 252, 0.25)';
      ctx.fillRect(rand() * 512, rand() * 256, 40 + rand() * 90, 3 + rand() * 5);
    }
    ctx.fillStyle = 'rgba(251, 146, 60, 0.7)';
    ctx.beginPath();
    ctx.ellipse(260, 144, 28, 15, -0.1, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createCloudTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, 512, 256);

  let seed = 777;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };

  for (let i = 0; i < 65; i++) {
    ctx.fillStyle = `rgba(255, 255, 255, ${0.14 + rand() * 0.26})`;
    ctx.beginPath();
    ctx.ellipse(rand() * 512, 22 + rand() * 212, 22 + rand() * 52, 5 + rand() * 14, (rand() - 0.5) * 0.4, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  return tex;
}

function createRingTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 16;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createLinearGradient(0, 0, 256, 0);
  grad.addColorStop(0.0, 'rgba(168, 85, 247, 0.0)');
  grad.addColorStop(0.18, 'rgba(192, 132, 252, 0.72)');
  grad.addColorStop(0.35, 'rgba(56, 189, 248, 0.25)');
  grad.addColorStop(0.55, 'rgba(245, 158, 11, 0.65)');
  grad.addColorStop(0.75, 'rgba(168, 85, 247, 0.75)');
  grad.addColorStop(1.0, 'rgba(168, 85, 247, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 16);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export const PlanetOrbit3D: React.FC<PlanetOrbit3DProps> = ({ worldId, unlocked }) => {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const worldRef = useRef<{ worldId: CareerWorldId; unlocked: boolean }>({ worldId, unlocked });
  const rebuildPlanetRef = useRef<((w: CareerWorldId, u: boolean) => void) | null>(null);

  useEffect(() => {
    worldRef.current = { worldId, unlocked };
    rebuildPlanetRef.current?.(worldId, unlocked);
  }, [worldId, unlocked]);

  useEffect(() => {
    const container = hostRef.current;
    if (!container) return;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(
      40,
      Math.max(1, container.clientWidth) / Math.max(1, container.clientHeight),
      0.1,
      200,
    );
    camera.position.set(0, 0.55, 6.2);

    const initW = Math.max(1, container.clientWidth);
    const initH = Math.max(1, container.clientHeight);
    const pixelRatio = Math.min(window.devicePixelRatio, 2);
    const BASE_PLANET_EXPOSURE = 1.15;
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(pixelRatio);
    renderer.setSize(initW, initH);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = BASE_PLANET_EXPOSURE;
    container.appendChild(renderer.domElement);

    const composer = new EffectComposer(renderer);
    composer.setPixelRatio(pixelRatio);
    composer.setSize(initW, initH);
    const renderPass = new RenderPass(scene, camera);
    const bloomPass = new UnrealBloomPass(
      new THREE.Vector2(Math.max(1, Math.floor(initW / 2)), Math.max(1, Math.floor(initH / 2))),
      ANALOG_SYNTH_BLOOM.strength,
      ANALOG_SYNTH_BLOOM.radius,
      ANALOG_SYNTH_BLOOM.threshold,
    );
    const outputPass = new OutputPass();
    const colorGradingPass = createColorGradingPass();
    composer.addPass(renderPass);
    composer.addPass(bloomPass);
    composer.addPass(outputPass);
    composer.addPass(colorGradingPass);

    let viewportW = initW;
    let viewportH = initH;
    const syncGrading = () => {
      applyToneMappingAndBloom(renderer, BASE_PLANET_EXPOSURE, bloomPass, null, true);
    };
    syncGrading();
    const unsubGrading = subscribeColorGrading(syncGrading);

    // Space Lighting
    const keyLight = new THREE.DirectionalLight(0xfff5e4, 2.7);
    keyLight.position.set(5, 3.2, 4.5);
    keyLight.castShadow = false;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x00f0ff, 1.35);
    rimLight.position.set(-5, -1.5, -3.5);
    rimLight.castShadow = false;
    scene.add(rimLight);

    scene.add(new THREE.AmbientLight(0x23304d, 0.85));

    // Deep Space Starfield
    const starCount = 720;
    const starPos = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
      starPos[i * 3] = (Math.random() - 0.5) * 65;
      starPos[i * 3 + 1] = (Math.random() - 0.5) * 45;
      starPos[i * 3 + 2] = -12 - Math.random() * 40;
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
    const starMat = new THREE.PointsMaterial({
      color: 0xe2e8f0,
      size: 0.12,
      transparent: true,
      opacity: 0.85,
    });
    const stars = new THREE.Points(starGeo, starMat);
    scene.add(stars);

    // Planet Pivot Group
    const planetRoot = new THREE.Group();
    scene.add(planetRoot);

    let activeTextures: THREE.Texture[] = [];
    let activeDisposables: Array<{ dispose: () => void }> = [];
    let cloudMesh: THREE.Mesh | null = null;
    let moonPivot: THREE.Group | null = null;
    let scanRing: THREE.Mesh | null = null;
    let targetScale = 1;
    let currentScale = 0.84;
    let disposed = false;

    const hdrCache = new Map<string, { bgTex: THREE.Texture; envRT: THREE.WebGLRenderTarget }>();
    const hdrLoading = new Set<string>();
    const pmremGen = new THREE.PMREMGenerator(renderer);
    pmremGen.compileEquirectangularShader();

    const applyWorldHdri = (wId: CareerWorldId) => {
      const cfg = WORLD_BOSS_HDRI[wId];
      if (!cfg) return;

      const applyLoaded = (bgTex: THREE.Texture, envRT: THREE.WebGLRenderTarget) => {
        if (disposed || worldRef.current.worldId !== wId) return;
        scene.background = bgTex;
        scene.backgroundIntensity = cfg.bgIntensity;
        scene.backgroundBlurriness = 0.04;
        scene.environment = envRT.texture;
        scene.environmentIntensity = cfg.envIntensity;
      };

      const cached = hdrCache.get(cfg.url);
      if (cached) {
        applyLoaded(cached.bgTex, cached.envRT);
        return;
      }
      if (hdrLoading.has(cfg.url)) return;
      hdrLoading.add(cfg.url);

      const onLoaded = (tex: THREE.Texture, isLdrColor: boolean) => {
        hdrLoading.delete(cfg.url);
        if (disposed) {
          tex.dispose();
          return;
        }
        if (isLdrColor) {
          tex.colorSpace = THREE.SRGBColorSpace;
        }
        tex.mapping = THREE.EquirectangularReflectionMapping;
        const envRT = pmremGen.fromEquirectangular(tex);
        hdrCache.set(cfg.url, { bgTex: tex, envRT });
        applyLoaded(tex, envRT);
      };

      const onError = (err: unknown) => {
        hdrLoading.delete(cfg.url);
        console.warn(`[PlanetOrbit3D] Failed to load HDRI ${cfg.url}:`, err);
      };

      if (/\.(jpe?g|png|webp)$/i.test(cfg.url)) {
        getSharedTextureLoader().load(cfg.url, (tex) => onLoaded(tex, true), undefined, onError);
      } else {
        getSharedRgbeLoader().load(cfg.url, (hdrTex) => onLoaded(hdrTex, false), undefined, onError);
      }
    };

    const clearPlanet = () => {
      while (planetRoot.children.length > 0) {
        planetRoot.remove(planetRoot.children[0]);
      }
      activeTextures.forEach((t) => t.dispose());
      activeTextures = [];
      activeDisposables.forEach((d) => d.dispose());
      activeDisposables = [];
      cloudMesh = null;
      moonPivot = null;
      scanRing = null;
    };

    const buildPlanet = (wId: CareerWorldId, isUnlocked: boolean) => {
      clearPlanet();
      applyWorldHdri(wId);
      currentScale = 0.82;
      targetScale = 1.0;

      const surfaceTex = createPlanetSurfaceTexture(wId);
      activeTextures.push(surfaceTex);

      const sphereGeo = new THREE.SphereGeometry(1.52, 56, 40);
      const sphereMat = new THREE.MeshStandardMaterial({
        map: surfaceTex,
        roughness: wId === 'terra_prime' ? 0.58 : 0.86,
        metalness: wId === 'kronos_v' ? 0.15 : 0.06,
      });
      const planetMesh = new THREE.Mesh(sphereGeo, sphereMat);
      planetRoot.add(planetMesh);
      activeDisposables.push(sphereGeo, sphereMat);

      // Cloud layer on Terra Prime
      if (wId === 'terra_prime') {
        const cloudTex = createCloudTexture();
        const cloudGeo = new THREE.SphereGeometry(1.565, 48, 32);
        const cloudMat = new THREE.MeshStandardMaterial({
          map: cloudTex,
          transparent: true,
          opacity: 0.72,
          depthWrite: false,
        });
        cloudMesh = new THREE.Mesh(cloudGeo, cloudMat);
        planetRoot.add(cloudMesh);
        activeTextures.push(cloudTex);
        activeDisposables.push(cloudGeo, cloudMat);
      }

      // Atmospheric Rim Halo
      const haloColor =
        wId === 'terra_prime'
          ? 0x00f0ff
          : wId === 'glacius_vii'
          ? 0x38bdf8
          : wId === 'luna_ix'
          ? 0x94a3b8
          : wId === 'ares_iv'
          ? 0xf97316
          : 0xa855f7;
      const haloGeo = new THREE.SphereGeometry(1.66, 40, 28);
      const haloMat = new THREE.MeshBasicMaterial({
        color: haloColor,
        transparent: true,
        opacity: isUnlocked ? 0.16 : 0.11,
        side: THREE.BackSide,
      });
      const haloMesh = new THREE.Mesh(haloGeo, haloMat);
      planetRoot.add(haloMesh);
      activeDisposables.push(haloGeo, haloMat);

      // Planetary Ice Rings for Kronos-V
      if (wId === 'kronos_v') {
        const ringTex = createRingTexture();
        const ringGeo = new THREE.RingGeometry(1.98, 3.05, 72);
        // Remap UVs radially
        const pos = ringGeo.attributes.position;
        const uv = ringGeo.attributes.uv;
        for (let i = 0; i < pos.count; i++) {
          const vx = pos.getX(i);
          const vy = pos.getY(i);
          const r = Math.hypot(vx, vy);
          uv.setXY(i, (r - 1.98) / (3.05 - 1.98), 0.5);
        }
        const ringMat = new THREE.MeshBasicMaterial({
          map: ringTex,
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.88,
          depthWrite: false,
        });
        const ringMesh = new THREE.Mesh(ringGeo, ringMat);
        ringMesh.rotation.x = Math.PI * 0.42;
        ringMesh.rotation.y = 0.18;
        planetRoot.add(ringMesh);
        activeTextures.push(ringTex);
        activeDisposables.push(ringGeo, ringMat);
      }

      // Orbiting Moon / Satellite
      if (wId === 'terra_prime' || wId === 'ares_iv' || wId === 'luna_ix') {
        moonPivot = new THREE.Group();
        moonPivot.rotation.z = 0.22;
        const moonGeo = new THREE.SphereGeometry(wId === 'terra_prime' ? 0.24 : 0.16, 20, 16);
        const moonMat = new THREE.MeshStandardMaterial({
          color: wId === 'ares_iv' ? 0xfdba74 : 0xcbd5e1,
          roughness: 0.85,
        });
        const moonMesh = new THREE.Mesh(moonGeo, moonMat);
        moonMesh.position.set(2.35, 0.15, 0);
        moonPivot.add(moonMesh);
        planetRoot.add(moonPivot);
        activeDisposables.push(moonGeo, moonMat);
      }

      // Diegetic Tactical Orbital Scan Ring
      const scanGeo = new THREE.TorusGeometry(2.12, 0.012, 8, 96);
      const scanMat = new THREE.MeshBasicMaterial({
        color: isUnlocked ? 0x00f0ff : 0xff9d00,
        transparent: true,
        opacity: 0.42,
      });
      scanRing = new THREE.Mesh(scanGeo, scanMat);
      scanRing.rotation.x = Math.PI * 0.46;
      scanRing.rotation.y = -0.22;
      planetRoot.add(scanRing);
      activeDisposables.push(scanGeo, scanMat);

      rimLight.color.setHex(haloColor);
    };

    rebuildPlanetRef.current = buildPlanet;
    buildPlanet(worldRef.current.worldId, worldRef.current.unlocked);

    // Interactive Drag-to-Spin
    let isDragging = false;
    let prevX = 0;
    let prevY = 0;
    let rotVelY = 0.24;
    let rotVelX = 0;

    const onPointerDown = (e: PointerEvent) => {
      isDragging = true;
      prevX = e.clientX;
      prevY = e.clientY;
    };
    const onPointerMove = (e: PointerEvent) => {
      if (!isDragging) return;
      const dx = e.clientX - prevX;
      const dy = e.clientY - prevY;
      prevX = e.clientX;
      prevY = e.clientY;
      planetRoot.rotation.y += dx * 0.009;
      planetRoot.rotation.x = THREE.MathUtils.clamp(planetRoot.rotation.x + dy * 0.006, -0.55, 0.55);
      rotVelY = dx * 0.025;
      rotVelX = dy * 0.012;
    };
    const onPointerUp = () => {
      isDragging = false;
    };

    const domEl = renderer.domElement;
    domEl.style.touchAction = 'none';
    domEl.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerUp);

    const onResize = () => {
      if (!container) return;
      const w = Math.max(1, container.clientWidth);
      const h = Math.max(1, container.clientHeight);
      viewportW = w;
      viewportH = h;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      composer.setSize(w, h);
      bloomPass.resolution.set(Math.max(1, Math.floor(w / 2)), Math.max(1, Math.floor(h / 2)));
    };
    window.addEventListener('resize', onResize);

    const onContextLost = (ev: Event) => ev.preventDefault();
    const onContextRestored = () => buildPlanet(worldRef.current.worldId, worldRef.current.unlocked);
    domEl.addEventListener('webglcontextlost', onContextLost);
    domEl.addEventListener('webglcontextrestored', onContextRestored);

    let rafId = 0;
    let lastTime = performance.now();

    const animate = (now: number) => {
      rafId = requestAnimationFrame(animate);
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      currentScale = THREE.MathUtils.lerp(currentScale, targetScale, Math.min(1, dt * 8));
      planetRoot.scale.setScalar(currentScale);

      if (!isDragging) {
        planetRoot.rotation.y += (0.22 + rotVelY) * dt;
        planetRoot.rotation.x = THREE.MathUtils.lerp(planetRoot.rotation.x, 0.14, Math.min(1, dt * 1.6));
        rotVelY *= 0.94;
        rotVelX *= 0.94;
        planetRoot.rotation.x += rotVelX * dt;
      }

      if (cloudMesh) {
        cloudMesh.rotation.y += 0.08 * dt;
      }
      if (moonPivot) {
        moonPivot.rotation.y += 0.52 * dt;
      }
      if (scanRing) {
        scanRing.rotation.z += 0.18 * dt;
      }
      stars.rotation.y += 0.015 * dt;
      if (scene.background) {
        scene.backgroundRotation.y += 0.012 * dt;
      }

      if (isColorGradingEnabled()) {
        bloomPass.enabled = Boolean(scene.background);
        syncColorGradingPass(colorGradingPass, true, now * 0.001, viewportW, viewportH);
        composer.render();
      } else {
        renderer.render(scene, camera);
      }
    };
    rafId = requestAnimationFrame(animate);

    return () => {
      disposed = true;
      unsubGrading();
      cancelAnimationFrame(rafId);
      rebuildPlanetRef.current = null;
      domEl.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerUp);
      window.removeEventListener('resize', onResize);
      domEl.removeEventListener('webglcontextlost', onContextLost);
      domEl.removeEventListener('webglcontextrestored', onContextRestored);
      clearPlanet();
      renderPass.dispose();
      bloomPass.dispose();
      outputPass.dispose();
      colorGradingPass.dispose();
      composer.dispose();
      hdrCache.forEach(({ bgTex, envRT }) => {
        bgTex.dispose();
        envRT.dispose();
      });
      hdrCache.clear();
      pmremGen.dispose();
      starGeo.dispose();
      starMat.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      if (domEl.parentElement === container) {
        container.removeChild(domEl);
      }
    };
  }, []);

  return <div ref={hostRef} className="w-full h-full cursor-grab active:cursor-grabbing touch-none" />;
};
