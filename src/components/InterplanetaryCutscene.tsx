import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ChevronRight, Rocket, Volume2 } from 'lucide-react';
import { soundEngine } from '../game/audio';
import {
  ANALOG_SYNTH_BLOOM,
  applyToneMappingAndBloom,
  createColorGradingPass,
  isColorGradingEnabled,
  subscribeColorGrading,
  syncColorGradingPass,
} from '../game/colorGrading';
import { getCareerWorldInfo } from '../game/i18n';
import { buildCombatCar } from '../game/models';
import { createProceduralTextures } from '../game/textures';
import { CarId, CareerWorldId, Language, PAINT_OPTIONS, PaintId } from '../game/types';

interface InterplanetaryCutsceneProps {
  fromWorld: CareerWorldId;
  toWorld: CareerWorldId;
  carId: CarId;
  paintId: PaintId;
  language: Language;
  onComplete: () => void;
}

const TOTAL_DURATION = 30.2;

interface RouteVisualProfile {
  departureSky: number;
  departureFog: number;
  departureGround: number;
  arrivalSky: number;
  arrivalFog: number;
  arrivalGround: number;
  accentHex: number;
  flameHex: number;
  nebulaHex: number;
  hasArrivalRings: boolean;
  hasArrivalLightning: boolean;
  hasArrivalCitadels: boolean;
  hasArrivalVolcano: boolean;
  departureLightHex: number;
  arrivalLightHex: number;
}

function getRouteProfile(from: CareerWorldId, to: CareerWorldId): RouteVisualProfile {
  if (from === 'terra_prime' && to === 'luna_ix') {
    return {
      departureSky: 0x1b3b6f,
      departureFog: 0x3b6ea5,
      departureGround: 0x334155,
      arrivalSky: 0x050814,
      arrivalFog: 0x0c1324,
      arrivalGround: 0x475569,
      accentHex: 0xf59e0b,
      flameHex: 0xffa733,
      nebulaHex: 0x38bdf8,
      hasArrivalRings: true,
      hasArrivalLightning: false,
      hasArrivalCitadels: false,
      hasArrivalVolcano: false,
      departureLightHex: 0xfff1d6,
      arrivalLightHex: 0xe2e8f0,
    };
  }
  if (to === 'glacius_vii') {
    return {
      departureSky: 0x1b3b6f,
      departureFog: 0x3b6ea5,
      departureGround: 0x334155,
      arrivalSky: 0x061829,
      arrivalFog: 0x0c3452,
      arrivalGround: 0x1e3a52,
      accentHex: 0x38bdf8,
      flameHex: 0x7dd3fc,
      nebulaHex: 0x22d3ee,
      hasArrivalRings: true,
      hasArrivalLightning: false,
      hasArrivalCitadels: false,
      hasArrivalVolcano: false,
      departureLightHex: 0xfff1d6,
      arrivalLightHex: 0xbae6fd,
    };
  }
  if (from === 'glacius_vii' && to === 'luna_ix') {
    return {
      departureSky: 0x061829,
      departureFog: 0x0c3452,
      departureGround: 0x1e3a52,
      arrivalSky: 0x050814,
      arrivalFog: 0x0c1324,
      arrivalGround: 0x475569,
      accentHex: 0xf59e0b,
      flameHex: 0xffa733,
      nebulaHex: 0x38bdf8,
      hasArrivalRings: true,
      hasArrivalLightning: false,
      hasArrivalCitadels: false,
      hasArrivalVolcano: false,
      departureLightHex: 0xbae6fd,
      arrivalLightHex: 0xe2e8f0,
    };
  }
  if (from === 'luna_ix' && to === 'ares_iv') {
    return {
      departureSky: 0x070b18,
      departureFog: 0x111827,
      departureGround: 0x4b5563,
      arrivalSky: 0x4a190a,
      arrivalFog: 0x7c2d12,
      arrivalGround: 0x9a3412,
      accentHex: 0xf97316,
      flameHex: 0xff6b1a,
      nebulaHex: 0xfb923c,
      hasArrivalRings: true,
      hasArrivalLightning: false,
      hasArrivalCitadels: false,
      hasArrivalVolcano: true,
      departureLightHex: 0xe0f2fe,
      arrivalLightHex: 0xffcfa3,
    };
  }
  // ares_iv -> kronos_v (or fallback)
  return {
    departureSky: 0x3b1408,
    departureFog: 0x6c240c,
    departureGround: 0x7c2d12,
    arrivalSky: 0x16092e,
    arrivalFog: 0x2e1065,
    arrivalGround: 0x312e81,
    accentHex: 0xa855f7,
    flameHex: 0x38bdf8,
    nebulaHex: 0xc084fc,
    hasArrivalRings: true,
    hasArrivalLightning: true,
    hasArrivalCitadels: true,
    hasArrivalVolcano: false,
    departureLightHex: 0xffc899,
    arrivalLightHex: 0xd8b4fe,
  };
}

function createCutscenePlanetTexture(worldId: CareerWorldId): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  let seed =
    worldId === 'terra_prime'
      ? 101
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
    const grad = ctx.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0, '#0f3b68');
    grad.addColorStop(0.5, '#072a52');
    grad.addColorStop(1, '#0f3b68');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 256);

    for (let i = 0; i < 46; i++) {
      ctx.fillStyle = i % 3 === 0 ? '#b47b38' : i % 2 === 0 ? '#2f7a4d' : '#1f5e3b';
      ctx.beginPath();
      ctx.ellipse(rand() * 512, 34 + rand() * 188, 18 + rand() * 44, 10 + rand() * 22, rand() * Math.PI, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = 'rgba(255,255,255,0.28)';
    for (let i = 0; i < 28; i++) {
      ctx.beginPath();
      ctx.ellipse(rand() * 512, rand() * 256, 20 + rand() * 52, 5 + rand() * 10, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#e2f1ff';
    ctx.fillRect(0, 0, 512, 18);
    ctx.fillRect(0, 238, 512, 18);
  } else if (worldId === 'luna_ix') {
    ctx.fillStyle = '#717f92';
    ctx.fillRect(0, 0, 512, 256);
    for (let i = 0; i < 18; i++) {
      ctx.fillStyle = 'rgba(30, 41, 59, 0.55)';
      ctx.beginPath();
      ctx.ellipse(rand() * 512, rand() * 256, 24 + rand() * 48, 18 + rand() * 32, rand() * 3, 0, Math.PI * 2);
      ctx.fill();
    }
    for (let i = 0; i < 90; i++) {
      const x = rand() * 512;
      const y = rand() * 256;
      const r = 3 + rand() * 15;
      ctx.fillStyle = 'rgba(15, 23, 42, 0.48)';
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(226, 232, 240, 0.42)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(x - 0.8, y - 0.8, r, 0, Math.PI * 2);
      ctx.stroke();
    }
    // Glowing golden biodome colonies inside craters
    for (let i = 0; i < 14; i++) {
      ctx.fillStyle = 'rgba(251, 191, 36, 0.85)';
      ctx.beginPath();
      ctx.arc(40 + rand() * 432, 48 + rand() * 160, 2.5 + rand() * 4, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (worldId === 'ares_iv') {
    const grad = ctx.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0, '#7c2d12');
    grad.addColorStop(0.5, '#c2410c');
    grad.addColorStop(1, '#5b1a0c');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 256);
    for (let i = 0; i < 52; i++) {
      ctx.fillStyle = i % 2 === 0 ? 'rgba(249, 115, 22, 0.34)' : 'rgba(67, 20, 7, 0.44)';
      ctx.beginPath();
      ctx.ellipse(rand() * 512, 20 + rand() * 216, 24 + rand() * 64, 6 + rand() * 14, (rand() - 0.5) * 0.4, 0, Math.PI * 2);
      ctx.fill();
    }
    // Marineris rift scar
    ctx.strokeStyle = 'rgba(30, 8, 4, 0.8)';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(120, 142);
    ctx.bezierCurveTo(210, 128, 300, 152, 395, 134);
    ctx.stroke();
    // Glowing volcano caldera & emerald biodomes
    ctx.fillStyle = 'rgba(251, 146, 60, 0.9)';
    ctx.beginPath();
    ctx.arc(178, 86, 8, 0, Math.PI * 2);
    ctx.fill();
    for (let i = 0; i < 8; i++) {
      ctx.fillStyle = 'rgba(132, 204, 22, 0.78)';
      ctx.beginPath();
      ctx.arc(150 + rand() * 90, 95 + rand() * 60, 2.2 + rand() * 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = 'rgba(255, 237, 213, 0.76)';
    ctx.fillRect(0, 0, 512, 12);
    ctx.fillRect(0, 244, 512, 12);
  } else {
    // Kronos-V purple & gold plasma storm giant
    const bands = ['#1e1b4b', '#4c1d95', '#6d28d9', '#312e81', '#7e22ce', '#f59e0b', '#3b0764'];
    for (let y = 0; y < 256; y += 6) {
      const idx = Math.floor((y / 256) * bands.length * 2.4) % bands.length;
      ctx.fillStyle = bands[idx];
      ctx.fillRect(0, y, 512, 7);
    }
    for (let i = 0; i < 48; i++) {
      ctx.fillStyle = i % 3 === 0 ? 'rgba(251, 191, 36, 0.3)' : 'rgba(192, 132, 252, 0.28)';
      ctx.fillRect(rand() * 512, rand() * 256, 38 + rand() * 96, 3 + rand() * 6);
    }
    // Great swirling storm eye
    const vortex = ctx.createRadialGradient(260, 140, 4, 260, 140, 40);
    vortex.addColorStop(0, '#fef08a');
    vortex.addColorStop(0.35, '#a855f7');
    vortex.addColorStop(1, 'rgba(30,27,75,0)');
    ctx.fillStyle = vortex;
    ctx.beginPath();
    ctx.ellipse(260, 140, 46, 24, -0.1, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  return tex;
}

function buildOrbitalShuttle(accentHex: number, flameHex: number) {
  const root = new THREE.Group();

  const hullWhite = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    metalness: 0.45,
    roughness: 0.32,
  });
  const hullDark = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    metalness: 0.72,
    roughness: 0.36,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: accentHex,
    emissive: accentHex,
    emissiveIntensity: 1.4,
    metalness: 0.4,
    roughness: 0.25,
  });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0ea5e9,
    emissiveIntensity: 0.7,
    metalness: 0.9,
    roughness: 0.1,
  });

  // Main fuselage (vertical rocket-shuttle oriented along +Y nose up)
  const coreBody = new THREE.Mesh(new THREE.CylinderGeometry(2.8, 3.6, 17, 16), hullWhite);
  coreBody.position.y = 10.5;
  coreBody.castShadow = true;
  root.add(coreBody);

  // Dark thermal belly stripe
  const thermalBelly = new THREE.Mesh(new THREE.BoxGeometry(3.8, 13.5, 1.4), hullDark);
  thermalBelly.position.set(0, 9.8, 2.7);
  root.add(thermalBelly);

  // Nose cone & cockpit window
  const nose = new THREE.Mesh(new THREE.ConeGeometry(2.8, 6.2, 16), hullWhite);
  nose.position.y = 22.1;
  root.add(nose);

  const noseTip = new THREE.Mesh(new THREE.ConeGeometry(0.9, 2.1, 12), hullDark);
  noseTip.position.y = 25.0;
  root.add(noseTip);

  const canopy = new THREE.Mesh(new THREE.BoxGeometry(2.4, 2.1, 1.5), glassMat);
  canopy.position.set(0, 18.8, 1.9);
  canopy.rotation.x = -0.35;
  root.add(canopy);

  // Twin side heavy boosters
  const boosterPositions = [-4.3, 4.3];
  const flameMeshes: THREE.Mesh[] = [];
  const flameMat = new THREE.MeshBasicMaterial({
    color: flameHex,
    transparent: true,
    opacity: 0.0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const flameCoreMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });

  boosterPositions.forEach((bx) => {
    const booster = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.35, 14.5, 12), hullWhite);
    booster.position.set(bx, 7.6, -0.4);
    root.add(booster);

    const bBand = new THREE.Mesh(new THREE.CylinderGeometry(1.22, 1.22, 0.9, 12), accentMat);
    bBand.position.set(bx, 12.2, -0.4);
    root.add(bBand);

    const bCone = new THREE.Mesh(new THREE.ConeGeometry(1.15, 3.0, 12), hullDark);
    bCone.position.set(bx, 16.3, -0.4);
    root.add(bCone);

    const strut = new THREE.Mesh(new THREE.BoxGeometry(1.8, 1.0, 0.9), hullDark);
    strut.position.set(bx * 0.65, 8.5, -0.2);
    root.add(strut);

    const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 1.15, 1.8, 12), hullDark);
    nozzle.position.set(bx, -0.2, -0.4);
    root.add(nozzle);

    const flame = new THREE.Mesh(new THREE.ConeGeometry(1.25, 14.0, 12), flameMat);
    flame.rotation.x = Math.PI;
    flame.position.set(bx, -7.8, -0.4);
    root.add(flame);
    flameMeshes.push(flame);
  });

  // Main center thruster & huge exhaust plume
  const mainNozzle = new THREE.Mesh(new THREE.CylinderGeometry(1.7, 2.5, 2.4, 16), hullDark);
  mainNozzle.position.set(0, 1.0, 0);
  root.add(mainNozzle);

  const mainFlame = new THREE.Mesh(new THREE.ConeGeometry(2.8, 22.0, 16), flameMat);
  mainFlame.rotation.x = Math.PI;
  mainFlame.position.set(0, -10.8, 0);
  root.add(mainFlame);
  flameMeshes.push(mainFlame);

  const mainCore = new THREE.Mesh(new THREE.ConeGeometry(1.45, 15.0, 14), flameCoreMat);
  mainCore.rotation.x = Math.PI;
  mainCore.position.set(0, -7.5, 0);
  root.add(mainCore);
  flameMeshes.push(mainCore);

  // Swept delta wings
  [-1, 1].forEach((side) => {
    const wing = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.5, 7.6), hullDark);
    wing.position.set(side * 5.2, 6.2, -2.2);
    wing.rotation.z = side * -0.18;
    wing.rotation.y = side * 0.25;
    root.add(wing);

    const finGlow = new THREE.Mesh(new THREE.BoxGeometry(0.35, 3.8, 0.55), accentMat);
    finGlow.position.set(side * 8.2, 7.6, -2.6);
    root.add(finGlow);
  });

  // Glowing navigation ring near top
  const navRing = new THREE.Mesh(new THREE.TorusGeometry(3.05, 0.14, 10, 28), accentMat);
  navRing.rotation.x = Math.PI / 2;
  navRing.position.y = 16.5;
  root.add(navRing);

  // Lower cargo bay ramp pivot (car drives up this ramp into the shuttle!)
  const rampPivot = new THREE.Group();
  rampPivot.position.set(0, 1.6, 3.4);
  const rampMesh = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.35, 7.5), hullDark);
  rampMesh.position.set(0, 0, 3.75);
  rampPivot.add(rampMesh);
  const rampStripL = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.42, 7.2), accentMat);
  rampStripL.position.set(-1.55, 0.06, 3.75);
  rampPivot.add(rampStripL);
  const rampStripR = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.42, 7.2), accentMat);
  rampStripR.position.set(1.55, 0.06, 3.75);
  rampPivot.add(rampStripR);
  root.add(rampPivot);

  // Retractable landing legs (visible at launch & touchdown)
  const legGroup = new THREE.Group();
  for (let i = 0; i < 4; i++) {
    const angle = (i * Math.PI) / 2 + Math.PI / 4;
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.45, 5.2, 0.45), hullDark);
    leg.position.set(Math.cos(angle) * 4.2, 1.6, Math.sin(angle) * 4.2);
    leg.rotation.z = Math.cos(angle) * 0.48;
    leg.rotation.x = -Math.sin(angle) * 0.48;
    legGroup.add(leg);

    const pad = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.1, 0.35, 10), accentMat);
    pad.position.set(Math.cos(angle) * 5.2, -0.5, Math.sin(angle) * 5.2);
    legGroup.add(pad);
  }
  root.add(legGroup);

  const engineLight = new THREE.PointLight(flameHex, 0, 90, 1.5);
  engineLight.castShadow = false;
  engineLight.position.set(0, -4.0, 0);
  root.add(engineLight);

  // Atmospheric re-entry glow shell
  const reentryMat = new THREE.MeshBasicMaterial({
    color: 0xff6b22,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const reentryCone = new THREE.Mesh(new THREE.ConeGeometry(4.8, 12.0, 18, 1, true), reentryMat);
  reentryCone.position.set(0, 21.0, 0);
  root.add(reentryCone);

  return {
    root,
    rampPivot,
    legGroup,
    flameMat,
    flameCoreMat,
    flameMeshes,
    engineLight,
    reentryMat,
  };
}

function buildLaunchPadEnv(
  groundColor: number,
  accentHex: number,
  mode: 'departure' | 'arrival',
  worldId: CareerWorldId,
) {
  const group = new THREE.Group();

  const ground = new THREE.Mesh(
    new THREE.CircleGeometry(140, 48),
    new THREE.MeshStandardMaterial({ color: groundColor, roughness: 0.9, metalness: 0.12 }),
  );
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  group.add(ground);

  // Reinforced concrete/metal launch apron
  const padBase = new THREE.Mesh(
    new THREE.CylinderGeometry(14.5, 17.5, 1.4, 24),
    new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.65, metalness: 0.45 }),
  );
  padBase.position.y = -0.3;
  group.add(padBase);

  const ringMat = new THREE.MeshStandardMaterial({
    color: accentHex,
    emissive: accentHex,
    emissiveIntensity: 1.5,
  });
  const padRing = new THREE.Mesh(new THREE.TorusGeometry(13.2, 0.28, 10, 48), ringMat);
  padRing.rotation.x = Math.PI / 2;
  padRing.position.y = 0.48;
  group.add(padRing);

  // Perimeter beacons
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.42, 8, 8), ringMat);
    beacon.position.set(Math.cos(a) * 14.2, 0.85, Math.sin(a) * 14.2);
    group.add(beacon);
  }

  // Launch gantry tower (departure & arrival spaceport)
  const gantry = new THREE.Group();
  const towerMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.72, roughness: 0.35 });
  [-1.6, 1.6].forEach((tx) => {
    [-1.6, 1.6].forEach((tz) => {
      const col = new THREE.Mesh(new THREE.BoxGeometry(0.55, 34, 0.55), towerMat);
      col.position.set(tx, 17, tz);
      gantry.add(col);
    });
  });
  for (let y = 4; y <= 32; y += 5) {
    const brace = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.42, 3.8), towerMat);
    brace.position.set(0, y, 0);
    gantry.add(brace);
  }
  const arm = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.75, 1.1), towerMat);
  arm.position.set(-4.2, 18.5, 0);
  gantry.add(arm);

  const towerLight = new THREE.Mesh(new THREE.SphereGeometry(0.55, 10, 10), new THREE.MeshBasicMaterial({ color: 0xff3b30 }));
  towerLight.position.set(0, 34.8, 0);
  gantry.add(towerLight);

  gantry.position.set(mode === 'departure' ? 11.5 : -13.5, 0, -4.5);
  group.add(gantry);

  // World-specific horizon landmarks around the pad
  if (worldId === 'luna_ix') {
    const domeMat = new THREE.MeshStandardMaterial({
      color: 0xfde68a,
      emissive: 0xd97706,
      emissiveIntensity: 0.45,
      transparent: true,
      opacity: 0.78,
      metalness: 0.4,
      roughness: 0.15,
    });
    [
      [-34, -26, 9],
      [38, -32, 12],
      [-50, -5, 7],
    ].forEach(([x, z, r]) => {
      const dome = new THREE.Mesh(new THREE.SphereGeometry(r, 18, 12, 0, Math.PI * 2, 0, Math.PI / 2), domeMat);
      dome.position.set(x, 0, z);
      group.add(dome);
    });
  } else if (worldId === 'ares_iv') {
    const rockMat = new THREE.MeshStandardMaterial({ color: 0x7c2d12, roughness: 0.96 });
    [
      [-40, -35, 14, 24],
      [44, -28, 18, 30],
      [5, -52, 22, 34],
      [-28, 22, 11, 16],
    ].forEach(([x, z, r, h]) => {
      const mesa = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.55, r, h, 7), rockMat);
      mesa.position.set(x, h * 0.5 - 1, z);
      group.add(mesa);
    });
    const bioMat = new THREE.MeshStandardMaterial({
      color: 0x84cc16,
      emissive: 0x4d7c0f,
      emissiveIntensity: 0.65,
      transparent: true,
      opacity: 0.72,
    });
    const bio = new THREE.Mesh(new THREE.SphereGeometry(7, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), bioMat);
    bio.position.set(-24, 0, -22);
    group.add(bio);
  } else if (worldId === 'kronos_v') {
    const spireMat = new THREE.MeshStandardMaterial({ color: 0x1e1b4b, metalness: 0.78, roughness: 0.28 });
    const glowMat = new THREE.MeshStandardMaterial({ color: 0xfbbf24, emissive: 0xd97706, emissiveIntensity: 1.6 });
    [
      [-32, -26, 28],
      [34, -30, 34],
      [0, -48, 42],
      [-46, 14, 22],
    ].forEach(([x, z, h]) => {
      const spire = new THREE.Mesh(new THREE.ConeGeometry(4.2, h, 6), spireMat);
      spire.position.set(x, h * 0.5, z);
      group.add(spire);
      const band = new THREE.Mesh(new THREE.TorusGeometry(2.6, 0.24, 8, 18), glowMat);
      band.rotation.x = Math.PI / 2;
      band.position.set(x, h * 0.52, z);
      group.add(band);
    });
  } else {
    // Terra Prime distant hills & industrial towers
    const hillMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.92 });
    [
      [-42, -32, 20, 16],
      [48, -36, 24, 20],
      [-14, -55, 28, 22],
    ].forEach(([x, z, r, h]) => {
      const hill = new THREE.Mesh(new THREE.ConeGeometry(r, h, 9), hillMat);
      hill.position.set(x, h * 0.5 - 1, z);
      group.add(hill);
    });
  }

  return { group, gantryArm: arm };
}

function getShotCaption(t: number, fromName: string, toName: string, lang: Language): { title: string; sub: string } {
  if (t < 4.5) {
    return lang === 'uk'
      ? { title: 'ВІДСІК ЗАВАНТАЖЕННЯ', sub: `Екіпаж готовий · ${fromName} → ${toName}` }
      : { title: 'CARGO BOARDING', sub: `Vehicle secured · ${fromName} → ${toName}` };
  }
  if (t < 9.5) {
    return lang === 'uk'
      ? { title: 'ЗАПУСК ДВИГУНІВ', sub: 'Основна тяга виведена на режим запалювання' }
      : { title: 'MAIN ENGINE START', sub: 'Ignition sequence armed on launchpad' };
  }
  if (t < 15.5) {
    const cd = Math.max(1, Math.ceil((15.5 - t) * 0.65));
    return lang === 'uk'
      ? { title: `ВІДЛІК · T-${cd}`, sub: 'Усі системи шатла у штатному режимі' }
      : { title: `COUNTDOWN · T-${cd}`, sub: 'All shuttle boosters nominal' };
  }
  if (t < 18.5) {
    return lang === 'uk'
      ? { title: 'СТАРТ!', sub: `Вихід з орбіти ${fromName}` }
      : { title: 'LIFTOFF!', sub: `Breaking free from ${fromName} atmosphere` };
  }
  if (t < 25.0) {
    return lang === 'uk'
      ? { title: 'МІЖПЛАНЕТНИЙ ПЕРЕЛІТ', sub: `Курс на орбіту ${toName}` }
      : { title: 'ORBITAL TRANSIT', sub: `Approaching ${toName} planetary orbit` };
  }
  return lang === 'uk'
    ? { title: 'ПОСАДКА', sub: `Вітаємо на ${toName}` }
    : { title: 'TOUCHDOWN', sub: `Arrived at ${toName}` };
}

export const InterplanetaryCutscene: React.FC<InterplanetaryCutsceneProps> = ({
  fromWorld,
  toWorld,
  carId,
  paintId,
  language,
  onComplete,
}) => {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const finishedRef = useRef(false);
  const [elapsedUi, setElapsedUi] = useState(0);

  const fromInfo = useMemo(() => getCareerWorldInfo(fromWorld, language), [fromWorld, language]);
  const toInfo = useMemo(() => getCareerWorldInfo(toWorld, language), [toWorld, language]);
  const profile = useMemo(() => getRouteProfile(fromWorld, toWorld), [fromWorld, toWorld]);

  const finishOnce = () => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    soundEngine.stopRocketLaunch();
    onComplete();
  };

  useEffect(() => {
    const container = hostRef.current;
    if (!container) return;

    finishedRef.current = false;
    soundEngine.playRocketLaunch();

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;

    const pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
    const BASE_CUTSCENE_EXPOSURE = 1.12;
    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(pixelRatio);
    renderer.setSize(width, height);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = BASE_CUTSCENE_EXPOSURE;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(profile.departureSky);
    scene.fog = new THREE.FogExp2(profile.departureFog, 0.0085);

    const camera = new THREE.PerspectiveCamera(48, width / Math.max(1, height), 0.2, 2400);

    const composer = new EffectComposer(renderer);
    composer.setPixelRatio(pixelRatio);
    composer.setSize(width, height);
    const renderPass = new RenderPass(scene, camera);
    const bloomPass = new UnrealBloomPass(
      new THREE.Vector2(Math.max(1, Math.floor(width / 2)), Math.max(1, Math.floor(height / 2))),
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

    let viewportW = width;
    let viewportH = height;
    const syncGrading = () => {
      applyToneMappingAndBloom(renderer, BASE_CUTSCENE_EXPOSURE, bloomPass, null, true);
    };
    syncGrading();
    const unsubGrading = subscribeColorGrading(syncGrading);

    // Lighting
    const hemi = new THREE.HemisphereLight(0xcbe8ff, 0x1e293b, 0.85);
    scene.add(hemi);
    const sunLight = new THREE.DirectionalLight(profile.departureLightHex, 2.2);
    sunLight.position.set(42, 68, 38);
    sunLight.castShadow = false;
    scene.add(sunLight);
    const rimLight = new THREE.DirectionalLight(profile.accentHex, 0.9);
    rimLight.position.set(-40, 26, -34);
    rimLight.castShadow = false;
    scene.add(rimLight);

    // Deep-space starfield (always ready, fades visible in space)
    const starCount = 1800;
    const starPos = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
      const r = 420 + Math.random() * 880;
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      starPos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      starPos[i * 3 + 1] = r * Math.cos(phi);
      starPos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
    const starMat = new THREE.PointsMaterial({ color: 0xf8fafc, size: 1.9, sizeAttenuation: true, transparent: true, opacity: 0.25 });
    const stars = new THREE.Points(starGeo, starMat);
    scene.add(stars);

    // Environments
    const depPad = buildLaunchPadEnv(profile.departureGround, profile.accentHex, 'departure', fromWorld);
    scene.add(depPad.group);

    const arrPad = buildLaunchPadEnv(profile.arrivalGround, profile.accentHex, 'arrival', toWorld);
    arrPad.group.visible = false;
    scene.add(arrPad.group);

    // Shuttle + Player's actual combat car loading up the ramp!
    const shuttle = buildOrbitalShuttle(profile.accentHex, profile.flameHex);
    scene.add(shuttle.root);

    const textures = createProceduralTextures(renderer.capabilities.getMaxAnisotropy());
    const paintOpt = PAINT_OPTIONS.find((p) => p.id === paintId) ?? PAINT_OPTIONS[0];
    const carRig = buildCombatCar(carId, paintOpt, textures, false, false, true);
    carRig.root.scale.setScalar(0.86);
    scene.add(carRig.root);

    // Volumetric-style steam clouds around launchpad
    const steamPuffs: Array<{ mesh: THREE.Mesh; vx: number; vy: number; vz: number; baseScale: number }> = [];
    const steamGeo = new THREE.SphereGeometry(2.2, 10, 10);
    const steamMat = new THREE.MeshLambertMaterial({ color: 0xe2e8f0, transparent: true, opacity: 0.0 });
    for (let i = 0; i < 26; i++) {
      const mesh = new THREE.Mesh(steamGeo, steamMat);
      const a = (i / 26) * Math.PI * 2;
      mesh.position.set(Math.cos(a) * (3.5 + Math.random() * 5), 0.6 + Math.random() * 1.4, Math.sin(a) * (3.5 + Math.random() * 5));
      scene.add(mesh);
      steamPuffs.push({
        mesh,
        vx: Math.cos(a) * (4 + Math.random() * 7),
        vy: 0.8 + Math.random() * 2.5,
        vz: Math.sin(a) * (4 + Math.random() * 7),
        baseScale: 0.9 + Math.random() * 1.6,
      });
    }

    // Space phase planets (authentic departure + destination planets!)
    const spaceGroup = new THREE.Group();
    spaceGroup.visible = false;
    scene.add(spaceGroup);

    const depPlanetTex = createCutscenePlanetTexture(fromWorld);
    const depPlanet = new THREE.Mesh(
      new THREE.SphereGeometry(36, 48, 36),
      new THREE.MeshStandardMaterial({ map: depPlanetTex, roughness: 0.72, metalness: 0.08 }),
    );
    depPlanet.position.set(-42, -16, -92);
    spaceGroup.add(depPlanet);

    const arrPlanetTex = createCutscenePlanetTexture(toWorld);
    const arrPlanet = new THREE.Mesh(
      new THREE.SphereGeometry(52, 56, 40),
      new THREE.MeshStandardMaterial({ map: arrPlanetTex, roughness: 0.68, metalness: 0.12 }),
    );
    arrPlanet.position.set(48, 6, -155);
    spaceGroup.add(arrPlanet);

    // Atmosphere halo on arrival planet
    const halo = new THREE.Mesh(
      new THREE.SphereGeometry(54.8, 36, 28),
      new THREE.MeshBasicMaterial({
        color: profile.nebulaHex,
        transparent: true,
        opacity: 0.18,
        side: THREE.BackSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    arrPlanet.add(halo);

    if (profile.hasArrivalRings) {
      const innerR = toWorld === 'kronos_v' ? 68 : 66;
      const outerR = toWorld === 'kronos_v' ? 104 : 78;
      const ringColor = toWorld === 'kronos_v' ? 0x93c5fd : 0xfbbf24;
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(innerR, outerR, 72),
        new THREE.MeshBasicMaterial({
          color: ringColor,
          transparent: true,
          opacity: toWorld === 'kronos_v' ? 0.56 : 0.42,
          side: THREE.DoubleSide,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        }),
      );
      ring.rotation.x = Math.PI * 0.44;
      ring.rotation.y = 0.22;
      arrPlanet.add(ring);

      if (toWorld === 'kronos_v') {
        const hyperRail = new THREE.Mesh(
          new THREE.TorusGeometry(84, 0.75, 8, 96),
          new THREE.MeshBasicMaterial({ color: 0xfbbf24 }),
        );
        hyperRail.rotation.x = Math.PI * 0.55;
        hyperRail.rotation.z = -0.3;
        arrPlanet.add(hyperRail);
      }
    }

    if (profile.hasArrivalVolcano) {
      const phobos = new THREE.Mesh(
        new THREE.SphereGeometry(8.5, 24, 18),
        new THREE.MeshStandardMaterial({ color: 0x9a3412, roughness: 0.92 }),
      );
      phobos.position.set(112, 34, -148);
      spaceGroup.add(phobos);
    }

    const lightningLight = new THREE.PointLight(0xd8b4fe, 0, 260);
    lightningLight.castShadow = false;
    lightningLight.position.set(36, 18, -110);
    spaceGroup.add(lightningLight);

    if (profile.hasArrivalCitadels) {
      const citMat = new THREE.MeshStandardMaterial({ color: 0x1e1b4b, metalness: 0.8, roughness: 0.25 });
      const citGlow = new THREE.MeshBasicMaterial({ color: 0xfbbf24 });
      for (let i = 0; i < 4; i++) {
        const cit = new THREE.Group();
        const spire = new THREE.Mesh(new THREE.ConeGeometry(2.6, 11, 6), citMat);
        spire.position.y = 5.5;
        cit.add(spire);
        const hull = new THREE.Mesh(new THREE.CylinderGeometry(4.5, 1.5, 3, 8), citMat);
        cit.add(hull);
        const ring = new THREE.Mesh(new THREE.TorusGeometry(4.8, 0.22, 6, 18), citGlow);
        ring.rotation.x = Math.PI / 2;
        cit.add(ring);
        const a = (i / 4) * Math.PI * 1.4 - 0.5;
        cit.position.set(Math.cos(a) * 66, 20 + (i % 2) * 14, Math.sin(a) * 66);
        arrPlanet.add(cit);
      }
    }

    // Speed-streak dust particles for orbital transit
    const streakCount = 260;
    const streakPos = new Float32Array(streakCount * 3);
    for (let i = 0; i < streakCount; i++) {
      streakPos[i * 3] = (Math.random() - 0.5) * 90;
      streakPos[i * 3 + 1] = (Math.random() - 0.5) * 60;
      streakPos[i * 3 + 2] = (Math.random() - 0.5) * 180;
    }
    const streakGeo = new THREE.BufferGeometry();
    streakGeo.setAttribute('position', new THREE.BufferAttribute(streakPos, 3));
    const streakMat = new THREE.PointsMaterial({ color: profile.nebulaHex, size: 0.85, transparent: true, opacity: 0.0 });
    const streaks = new THREE.Points(streakGeo, streakMat);
    spaceGroup.add(streaks);

    const onResize = () => {
      if (!container) return;
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      viewportW = w;
      viewportH = h;
      camera.aspect = w / Math.max(1, h);
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      composer.setSize(w, h);
      bloomPass.resolution.set(Math.max(1, Math.floor(w / 2)), Math.max(1, Math.floor(h / 2)));
    };
    window.addEventListener('resize', onResize);

    const startTime = performance.now();
    let rafId = 0;
    let lastUiUpdate = 0;

    const animate = (now: number) => {
      const t = (now - startTime) / 1000;
      if (t >= TOTAL_DURATION) {
        finishOnce();
        return;
      }

      if (now - lastUiUpdate > 120) {
        lastUiUpdate = now;
        setElapsedUi(t);
      }

      // Phase switches & environment setup
      const inDeparture = t < 15.5;
      const inLiftoffSky = t >= 15.5 && t < 18.5;
      const inSpace = t >= 18.5 && t < 25.0;
      const inArrival = t >= 25.0;

      depPad.group.visible = inDeparture || inLiftoffSky;
      arrPad.group.visible = inArrival;
      spaceGroup.visible = inSpace;

      if (inDeparture) {
        (scene.background as THREE.Color).setHex(profile.departureSky);
        (scene.fog as THREE.FogExp2).color.setHex(profile.departureFog);
        (scene.fog as THREE.FogExp2).density = 0.008;
        starMat.opacity = 0.25;
        sunLight.color.setHex(profile.departureLightHex);
      } else if (inLiftoffSky) {
        const u = (t - 15.5) / 3.0;
        (scene.background as THREE.Color).setHex(profile.departureSky).lerp(new THREE.Color(0x030612), u);
        (scene.fog as THREE.FogExp2).density = 0.008 * (1 - u);
        starMat.opacity = 0.25 + u * 0.7;
      } else if (inSpace) {
        (scene.background as THREE.Color).setHex(0x02040d);
        (scene.fog as THREE.FogExp2).density = 0.0005;
        starMat.opacity = 0.96;
        streakMat.opacity = 0.72;
      } else {
        const u = Math.min(1, (t - 25.0) / 3.0);
        (scene.background as THREE.Color).setHex(0x02040d).lerp(new THREE.Color(profile.arrivalSky), u);
        (scene.fog as THREE.FogExp2).color.setHex(profile.arrivalFog);
        (scene.fog as THREE.FogExp2).density = 0.007 * u;
        starMat.opacity = toWorld === 'ares_iv' ? 0.15 : 0.78;
        sunLight.color.setHex(profile.arrivalLightHex);
      }

      // 1) Car boarding animation (0–4.5s) & unloading at touchdown (28.5–30.2s)
      if (t < 4.5) {
        carRig.root.visible = true;
        const u = Math.min(1, t / 3.3);
        const eased = u * u * (3 - 2 * u);
        carRig.root.position.set(0, 0.15 + eased * 1.45, 16.5 - eased * 13.5);
        carRig.root.rotation.set(-0.14 * (1 - Math.abs(eased - 0.5) * 2), Math.PI, 0);
        shuttle.rampPivot.rotation.x = t < 3.5 ? 0.18 : 0.18 - Math.min(1, (t - 3.5) / 0.9) * 1.55;
      } else if (t >= 28.4) {
        carRig.root.visible = true;
        const u = Math.min(1, (t - 28.4) / 1.6);
        const eased = u * u * (3 - 2 * u);
        shuttle.rampPivot.rotation.x = -1.35 + Math.min(1, u * 1.4) * 1.53;
        carRig.root.position.set(0, 1.55 - eased * 1.4, 3.0 + eased * 13.0);
        carRig.root.rotation.set(0.1 * (1 - eased), 0, 0);
      } else {
        carRig.root.visible = false;
        shuttle.rampPivot.rotation.x = -1.35;
      }

      // Gantry arm swings away before ignition
      depPad.gantryArm.rotation.y = t < 6.0 ? 0 : Math.min(1.15, (t - 6.0) * 0.45);

      // 2) Thruster flames, steam clouds, and shuttle kinematics
      const shakeAmt =
        t >= 5.5 && t < 15.5
          ? ((t - 5.5) / 10.0) * 0.35
          : t >= 15.5 && t < 18.5
          ? 0.48
          : t >= 25.0 && t < 28.0
          ? 0.25
          : 0;

      if (t < 4.5) {
        shuttle.root.position.set(0, 0, 0);
        shuttle.root.rotation.set(0, 0, 0);
        shuttle.flameMat.opacity = 0;
        shuttle.flameCoreMat.opacity = 0;
        shuttle.engineLight.intensity = 0;
        shuttle.reentryMat.opacity = 0;
        steamMat.opacity = 0.08;
      } else if (t < 9.5) {
        // Ignition buildup
        const u = (t - 4.5) / 5.0;
        shuttle.root.position.set(0, 0, 0);
        shuttle.root.rotation.set(0, 0, 0);
        shuttle.flameMat.opacity = 0.25 + u * 0.55;
        shuttle.flameCoreMat.opacity = u * 0.65;
        shuttle.engineLight.intensity = 6 + u * 18;
        shuttle.reentryMat.opacity = 0;
        steamMat.opacity = 0.15 + u * 0.52;
        steamPuffs.forEach((p, idx) => {
          const drift = u * 1.8;
          p.mesh.position.x = p.vx * (0.4 + drift) + Math.sin(t * 2 + idx) * 0.4;
          p.mesh.position.y = 0.5 + p.vy * drift * 0.5;
          p.mesh.position.z = p.vz * (0.4 + drift);
          p.mesh.scale.setScalar(p.baseScale * (0.8 + u * 1.9));
        });
      } else if (t < 15.5) {
        // Full main engine roar -> liftoff!
        const u = (t - 9.5) / 6.0;
        const lift = u > 0.35 ? Math.pow((u - 0.35) / 0.65, 2.2) * 85 : 0;
        shuttle.root.position.set(0, lift, 0);
        shuttle.root.rotation.set(0, 0, 0);
        const flicker = 0.92 + Math.sin(t * 48) * 0.08;
        shuttle.flameMat.opacity = 0.88 * flicker;
        shuttle.flameCoreMat.opacity = 0.96;
        shuttle.flameMeshes.forEach((m) => m.scale.set(1, 0.85 + u * 0.75 * flicker, 1));
        shuttle.engineLight.intensity = 28 + u * 26;
        steamMat.opacity = Math.max(0.08, 0.68 - u * 0.4);
      } else if (t < 18.5) {
        // Climbing through atmosphere into black space
        const u = (t - 15.5) / 3.0;
        shuttle.root.position.set(0, 85 + u * 135, -u * 35);
        shuttle.root.rotation.set(-u * 0.55, 0, u * 0.15);
        shuttle.flameMat.opacity = 0.92;
        shuttle.flameCoreMat.opacity = 0.98;
        shuttle.engineLight.intensity = 34;
        steamMat.opacity = 0;
      } else if (t < 25.0) {
        // Deep-space orbital transit flyby
        const u = (t - 18.5) / 6.5;
        shuttle.root.position.set(-14 + u * 28, -4 + Math.sin(u * Math.PI) * 5, 10 - u * 44);
        shuttle.root.rotation.set(-Math.PI * 0.44, -0.3 + u * 0.55, Math.sin(u * Math.PI) * 0.25);
        shuttle.flameMat.opacity = 0.72 + Math.sin(t * 36) * 0.12;
        shuttle.flameCoreMat.opacity = 0.82;
        shuttle.engineLight.intensity = 16;
        shuttle.reentryMat.opacity = 0;
        depPlanet.rotation.y += 0.0018;
        arrPlanet.rotation.y += 0.0022;
        // Kronos-V orbital lightning flashes
        if (profile.hasArrivalLightning) {
          lightningLight.intensity = Math.sin(t * 17) > 0.92 ? 42 : 4;
        }
        // Moving space dust streaks
        const sArr = streaks.geometry.attributes.position.array as Float32Array;
        for (let i = 0; i < streakCount; i++) {
          sArr[i * 3 + 2] += 1.65;
          if (sArr[i * 3 + 2] > 75) sArr[i * 3 + 2] = -105;
        }
        streaks.geometry.attributes.position.needsUpdate = true;
      } else {
        // Retro-burn descent & touchdown on destination planet!
        const u = (t - 25.0) / 5.2;
        const descentU = Math.min(1, u / 0.62);
        const eased = 1 - Math.pow(1 - descentU, 2.4);
        const alt = (1 - eased) * 72;
        shuttle.root.position.set(0, alt, 0);
        shuttle.root.rotation.set(0, 0, (1 - eased) * 0.08);
        const burning = u < 0.62;
        shuttle.flameMat.opacity = burning ? 0.85 * (1 - u * 0.3) : 0;
        shuttle.flameCoreMat.opacity = burning ? 0.9 : 0;
        shuttle.engineLight.intensity = burning ? 24 : 0;
        shuttle.reentryMat.opacity = u < 0.38 ? (1 - u / 0.38) * 0.55 : 0;
        steamMat.opacity = u > 0.52 && u < 0.88 ? Math.sin(((u - 0.52) / 0.36) * Math.PI) * 0.55 : 0;
        if (steamMat.opacity > 0.01) {
          steamPuffs.forEach((p, idx) => {
            const d = Math.max(0, (u - 0.52) * 3.5);
            p.mesh.position.set(p.vx * d * 0.9, 0.5 + p.vy * d * 0.3, p.vz * d * 0.9);
            p.mesh.scale.setScalar(p.baseScale * (0.9 + d * 0.8) + Math.sin(idx) * 0.1);
          });
        }
      }

      // 3) 12 Dynamic Cinematic Camera Cuts synced strictly to the rocket launch audio!
      const sx = (Math.random() - 0.5) * shakeAmt;
      const sy = (Math.random() - 0.5) * shakeAmt;

      if (t < 2.3) {
        // Shot 1: Wide establishing crane around launchpad
        const u = t / 2.3;
        camera.position.set(-28 + u * 8, 12 + u * 4, 34 - u * 6);
        camera.lookAt(0, 9, 0);
      } else if (t < 4.5) {
        // Shot 2: Close dolly behind player's car rolling onto cargo ramp
        const u = (t - 2.3) / 2.2;
        camera.position.set(4.5 - u * 1.5, 3.2, 22 - u * 10);
        camera.lookAt(0, 2.2, 2);
      } else if (t < 7.0) {
        // Shot 3: Low dramatic thruster undercut as engines glow hot
        const u = (t - 4.5) / 2.5;
        camera.position.set(-9 + u * 3 + sx, 2.8 + sy, 12);
        camera.lookAt(0, 4.5, 0);
      } else if (t < 9.5) {
        // Shot 4: High gantry tower angle overlooking steam plumes
        const u = (t - 7.0) / 2.5;
        camera.position.set(16 + sx, 26 - u * 4 + sy, 16);
        camera.lookAt(0, 12, 0);
      } else if (t < 12.5) {
        // Shot 5: Heroic side ignition close-up
        const u = (t - 9.5) / 3.0;
        camera.position.set(-18 + sx, 5 + u * 5 + sy, 20);
        camera.lookAt(0, Math.min(20, shuttle.root.position.y + 8), 0);
      } else if (t < 15.5) {
        // Shot 6: Vertical tracking shot as shuttle blasts upward past gantry
        const u = (t - 12.5) / 3.0;
        camera.position.set(14 + sx, 6 + u * 18 + sy, 26);
        camera.lookAt(0, shuttle.root.position.y + 6, 0);
      } else if (t < 17.0) {
        // Shot 7: Fast chase shot climbing through atmosphere
        camera.position.set(12 + sx, shuttle.root.position.y - 12 + sy, shuttle.root.position.z + 24);
        camera.lookAt(shuttle.root.position.x, shuttle.root.position.y + 8, shuttle.root.position.z);
      } else if (t < 18.5) {
        // Shot 8: Dramatic nose-high orbital breakaway
        camera.position.set(-16 + sx, shuttle.root.position.y + 18 + sy, shuttle.root.position.z + 18);
        camera.lookAt(shuttle.root.position.x, shuttle.root.position.y + 4, shuttle.root.position.z);
      } else if (t < 21.8) {
        // Shot 9: Deep-space side flyby leaving receding departure planet behind
        const u = (t - 18.5) / 3.3;
        camera.position.set(shuttle.root.position.x + 22 - u * 6, shuttle.root.position.y + 6, shuttle.root.position.z + 24);
        camera.lookAt(shuttle.root.position.x + 12, shuttle.root.position.y + 2, shuttle.root.position.z - 65);
      } else if (t < 25.0) {
        // Shot 10: Grand reveal of looming destination planet (rings/lightning/volcano!)
        const u = (t - 21.8) / 3.2;
        camera.position.set(-16 + u * 10, 4 + u * 3, 28 - u * 18);
        camera.lookAt(arrPlanet.position.x * 0.55, arrPlanet.position.y + 2, arrPlanet.position.z);
      } else if (t < 27.8) {
        // Shot 11: Fiery descent angle above destination planet pad
        const u = (t - 25.0) / 2.8;
        camera.position.set(-18 + u * 6 + sx, 16 - u * 6 + sy, 28);
        camera.lookAt(0, shuttle.root.position.y + 6, 0);
      } else {
        // Shot 12: Hero touchdown reveal with ramp lowering & car emerging
        const u = (t - 27.8) / 2.4;
        camera.position.set(14 - u * 6, 4.5 + u * 2.5, 22 - u * 2);
        camera.lookAt(0, 5.5, 3);
      }

      if (isColorGradingEnabled()) {
        syncColorGradingPass(colorGradingPass, true, t, viewportW, viewportH);
        composer.render();
      } else {
        renderer.render(scene, camera);
      }
      rafId = requestAnimationFrame(animate);
    };

    rafId = requestAnimationFrame(animate);

    return () => {
      unsubGrading();
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', onResize);
      soundEngine.stopRocketLaunch();
      renderPass.dispose();
      bloomPass.dispose();
      outputPass.dispose();
      colorGradingPass.dispose();
      composer.dispose();
      depPlanetTex.dispose();
      arrPlanetTex.dispose();
      starGeo.dispose();
      starMat.dispose();
      streakGeo.dispose();
      streakMat.dispose();
      steamGeo.dispose();
      steamMat.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
    };
  }, [fromWorld, toWorld, carId, paintId, profile]);

  const caption = getShotCaption(elapsedUi, fromInfo.name, toInfo.name, language);
  const progressPct = Math.min(100, (elapsedUi / TOTAL_DURATION) * 100);

  return (
    <div className="fixed inset-0 z-[95] bg-black overflow-hidden flex flex-col justify-between select-none">
      {/* Live 3D WebGL Cutscene Canvas */}
      <div ref={hostRef} className="absolute inset-0 w-full h-full" />

      {/* Top Cinematic Letterbox Bar */}
      <div className="relative z-10 h-16 sm:h-20 bg-[#060a12]/90 backdrop-blur-sm border-b border-white/10 px-4 sm:px-8 flex items-center justify-between">
        <div className="flex items-center gap-3 min-w-0">
          <span className="relative w-8 h-8 flex items-center justify-center garage-chamfer-card bg-amber-500/15 border border-amber-400/40 text-amber-300 shrink-0">
            <span className="absolute left-0 top-1 bottom-1 w-[2px] bg-amber-400" aria-hidden="true" />
            <Rocket className="w-4 h-4" />
          </span>
          <div className="min-w-0">
            <div className="text-[10px] font-mono-tabular uppercase tracking-[0.22em] text-slate-400 flex items-center gap-1.5">
              <Volume2 className="w-3 h-3 text-cyan-400" />
              <span>{language === 'uk' ? 'МІЖПЛАНЕТНИЙ ТРАНСФЕР' : 'INTERPLANETARY TRANSFER'}</span>
            </div>
            <div className="font-display text-sm sm:text-lg font-bold uppercase tracking-[0.06em] text-white truncate">
              {fromInfo.name} <span className="text-amber-400 mx-1">→</span> {toInfo.name}
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={finishOnce}
          className="menu-row-chamfer group relative flex items-center gap-1.5 pl-3.5 pr-4 py-2 bg-[#0a101d]/70 hover:bg-[#0e172a]/90 border border-white/10 text-slate-100 hover:text-amber-300 font-display text-xs font-bold uppercase tracking-[0.14em] transition-colors cursor-pointer whitespace-nowrap"
        >
          <span className="absolute left-0 top-1 bottom-1 w-[3px] bg-amber-400 group-hover:shadow-[0_0_10px_rgba(251,191,36,0.85)] transition-all" aria-hidden="true" />
          <span>{language === 'uk' ? 'ПРОПУСТИТИ' : 'SKIP'}</span>
          <ChevronRight className="w-3.5 h-3.5 text-amber-400" />
        </button>
      </div>

      {/* Bottom Cinematic Letterbox Bar */}
      <div className="relative z-10 h-20 sm:h-24 bg-[#060a12]/90 backdrop-blur-sm border-t border-white/10 px-4 sm:px-8 flex flex-col justify-center gap-2">
        <div className="flex items-end justify-between gap-4">
          <div className="min-w-0">
            <h2 className="font-display text-lg sm:text-2xl font-bold uppercase tracking-[0.06em] text-white leading-tight truncate">
              {caption.title}
            </h2>
            <p className="text-[11px] sm:text-xs font-mono-tabular text-slate-300 truncate">
              {caption.sub}
            </p>
          </div>
          <span className="font-mono-tabular text-xs text-amber-300 shrink-0">
            {Math.min(TOTAL_DURATION, elapsedUi).toFixed(0).padStart(2, '0')}s / {Math.round(TOTAL_DURATION)}s
          </span>
        </div>

        <div className="garage-stat-track">
          <div
            className="garage-stat-fill bg-gradient-to-r from-amber-500 via-amber-400 to-cyan-400 transition-[width] duration-100"
            style={{ width: `${progressPct}%` }}
          />
        </div>
      </div>
    </div>
  );
};
