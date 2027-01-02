import * as THREE from 'three';
import {
  cloneSharedTemplate,
  loadOldTyreTemplate,
  loadScannedBarrelTemplate,
} from './modularAssets';

export type ConcreteBarrierVariant = 'painted' | 'damaged';

/**
 * Shared AAA procedural PBR asset library for small trackside props:
 * - 55-gallon weathered steel drums (explosive red cluster & 3 industrial variants)
 * - Motorsport vulcanized rubber tire barrier stacks (with steel tie rods & belting)
 * - Weathered precast concrete Jersey & roadblock barriers (with scuppers, rebar & caged strobes)
 * - Euro-pallet timber planks & grounded oil-slick contact decals
 *
 * All geometries/textures/materials are cached once at module scope and flagged
 * with `userData.sharedGeometry = true` / `userData.sharedMaterial = true` so
 * track teardown never disposes shared GPU resources.
 */

interface PropAssetCache {
  drumGeo: THREE.LatheGeometry;
  drumLidGeo: THREE.CylinderGeometry;
  bungLargeGeo: THREE.CylinderGeometry;
  bungSmallGeo: THREE.CylinderGeometry;
  tireGeo: THREE.LatheGeometry;
  oilDecalGeo: THREE.CircleGeometry;
  beaconBaseGeo: THREE.CylinderGeometry;
  beaconLensGeo: THREE.LatheGeometry;
  beaconCapGeo: THREE.CylinderGeometry;
  beaconWireGeo: THREE.TorusGeometry;
  beaconCoreGeo: THREE.SphereGeometry;
  hexNutGeo: THREE.CylinderGeometry;
  steelStrappingMat: THREE.MeshStandardMaterial;
  gunmetalMat: THREE.MeshStandardMaterial;
  galvSteelMat: THREE.MeshStandardMaterial;
  brassMat: THREE.MeshStandardMaterial;
  rubberBeltMat: THREE.MeshStandardMaterial;
  explosiveDrumMat: THREE.MeshPhysicalMaterial;
  shoulderDrumMats: [
    THREE.MeshPhysicalMaterial,
    THREE.MeshPhysicalMaterial,
    THREE.MeshPhysicalMaterial,
  ];
  drumLidMat: THREE.MeshStandardMaterial;
  tireMat: THREE.MeshStandardMaterial;
  palletMat: THREE.MeshStandardMaterial;
  concreteMat: THREE.MeshStandardMaterial;
  reflectivePlateMat: THREE.MeshStandardMaterial;
  darkRecessMat: THREE.MeshStandardMaterial;
  oilDecalMat: THREE.MeshStandardMaterial;
  contactShadowMat: THREE.MeshBasicMaterial;
  amberLensMat: THREE.MeshPhysicalMaterial;
  redLensMat: THREE.MeshPhysicalMaterial;
  detWireMat: THREE.MeshStandardMaterial;
  accentTireMats: Map<number, THREE.MeshStandardMaterial>;
  tireAccentBaseCanvas: HTMLCanvasElement;
  tireRoughTex: THREE.CanvasTexture;
  tireBumpTex: THREE.CanvasTexture;
  maxAniso: number;
}

let cached: PropAssetCache | null = null;

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')!];
}

function tagShared<T extends THREE.Object3D>(obj: T, isMatShared = true): T {
  obj.userData.sharedGeometry = true;
  if (isMatShared) obj.userData.sharedMaterial = true;
  return obj;
}

function toTex(
  canvas: HTMLCanvasElement,
  isSrgb: boolean,
  repeatX = 1,
  repeatY = 1,
  aniso = 8,
): THREE.CanvasTexture {
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = isSrgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = repeatY > 1 ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  t.repeat.set(repeatX, repeatY);
  t.anisotropy = aniso;
  t.needsUpdate = true;
  return t;
}

/**
 * Generates shared high-res roughness & bump maps for 55-gallon steel drums
 * (rolled chimes, swaged rolling hoops, weld seam, paint chipping & oil runs).
 */
function buildDrumSurfaceMaps(): {
  roughnessCanvas: HTMLCanvasElement;
  bumpCanvas: HTMLCanvasElement;
} {
  const w = 512;
  const h = 512;
  const [rc, rctx] = makeCanvas(w, h);
  const [bc, bctx] = makeCanvas(w, h);
  const rng = mulberry32(4109);

  // Base satin painted metal roughness (~0.44) & neutral bump (128)
  rctx.fillStyle = '#707070';
  rctx.fillRect(0, 0, w, h);
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, w, h);

  // Fine orange-peel steel micro-grain
  for (let i = 0; i < 14000; i++) {
    const x = rng() * w;
    const y = rng() * h;
    const v = 104 + Math.floor(rng() * 48);
    bctx.fillStyle = `rgb(${v},${v},${v})`;
    bctx.fillRect(x, y, 2, 2);
    const rv = 90 + Math.floor(rng() * 52);
    rctx.fillStyle = `rgb(${rv},${rv},${rv})`;
    rctx.fillRect(x, y, 3, 2);
  }

  // Vertical seam weld line
  rctx.fillStyle = '#b4b4b4';
  rctx.fillRect(254, 0, 4, h);
  bctx.fillStyle = '#c8c8c8';
  bctx.fillRect(254, 0, 3, h);
  bctx.fillStyle = '#404040';
  bctx.fillRect(257, 0, 2, h);

  // Scuffed steel rolling hoop bands (UV y aligns with Lathe hoops)
  const hoops = [0.03, 0.34, 0.66, 0.96];
  for (const hy of hoops) {
    const py = Math.floor(hy * h);
    const rg = rctx.createLinearGradient(0, py - 14, 0, py + 14);
    rg.addColorStop(0, 'rgba(112,112,112,0)');
    rg.addColorStop(0.5, 'rgba(46,46,46,0.92)'); // polished scraped steel
    rg.addColorStop(1, 'rgba(112,112,112,0)');
    rctx.fillStyle = rg;
    rctx.fillRect(0, py - 14, w, 28);

    // Chipped paint edge micro-bumps on rolling ribs
    for (let i = 0; i < 140; i++) {
      const sx = rng() * w;
      const sy = py + (rng() - 0.5) * 14;
      bctx.fillStyle = rng() > 0.45 ? '#e2e2e2' : '#3a3a3a';
      bctx.fillRect(sx, sy, 2 + rng() * 10, 1 + rng() * 2);
    }
  }

  // Vertical oil / rain drips (glossy dark-low roughness!)
  for (let i = 0; i < 38; i++) {
    const sx = rng() * w;
    const len = 60 + rng() * 240;
    const sw = 2 + rng() * 5;
    const rg = rctx.createLinearGradient(sx, 0, sx, len);
    rg.addColorStop(0, 'rgba(26,26,26,0.95)');
    rg.addColorStop(0.7, 'rgba(38,38,38,0.65)');
    rg.addColorStop(1, 'rgba(112,112,112,0)');
    rctx.fillStyle = rg;
    rctx.fillRect(sx, 0, sw, len);
  }

  // Matte bottom rust & road-salt grime crust
  const botGrad = rctx.createLinearGradient(0, h - 115, 0, h);
  botGrad.addColorStop(0, 'rgba(220,220,220,0)');
  botGrad.addColorStop(1, 'rgba(235,235,235,0.92)');
  rctx.fillStyle = botGrad;
  rctx.fillRect(0, h - 115, w, 115);

  for (let i = 0; i < 1800; i++) {
    const x = rng() * w;
    const y = h - rng() * 105;
    const v = 160 + Math.floor(rng() * 80);
    bctx.fillStyle = `rgba(${v},${v},${v},0.45)`;
    bctx.fillRect(x, y, 2 + rng() * 3, 2 + rng() * 3);
  }

  return { roughnessCanvas: rc, bumpCanvas: bc };
}

function drawWeatheringOverlay(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  seed: number,
  oilIntensity = 0.7,
): void {
  const rng = mulberry32(seed);

  // Top & bottom subtle AO vignette
  const topAo = ctx.createLinearGradient(0, 0, 0, 72);
  topAo.addColorStop(0, 'rgba(8, 10, 14, 0.7)');
  topAo.addColorStop(1, 'rgba(8, 10, 14, 0)');
  ctx.fillStyle = topAo;
  ctx.fillRect(0, 0, w, 72);

  const botGrime = ctx.createLinearGradient(0, h - 135, 0, h);
  botGrime.addColorStop(0, 'rgba(18, 14, 12, 0)');
  botGrime.addColorStop(0.65, 'rgba(24, 18, 14, 0.58)');
  botGrime.addColorStop(1, 'rgba(12, 10, 8, 0.86)');
  ctx.fillStyle = botGrime;
  ctx.fillRect(0, h - 135, w, 135);

  // Rust freckles & paint chips near chimes and swaged hoops
  const hoopYs = [16, 174, 338, 492];
  for (const hy of hoopYs) {
    // Subtle specular highlight band along top edge of rib
    ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
    ctx.fillRect(0, hy - 5, w, 3);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.25)';
    ctx.fillRect(0, hy + 4, w, 5);

    for (let i = 0; i < 95; i++) {
      const sx = rng() * w;
      const sy = hy + (rng() - 0.5) * 14;
      const rw = 2 + rng() * 11;
      const rh = 1 + rng() * 3;
      const kind = rng();
      ctx.fillStyle =
        kind > 0.55
          ? 'rgba(155, 165, 178, 0.72)' // bare steel scrape
          : kind > 0.25
          ? 'rgba(82, 34, 18, 0.78)' // oxidized rust
          : 'rgba(22, 20, 20, 0.72)'; // grime chip
      ctx.fillRect(sx, sy, rw, rh);
    }
  }

  // Dripping fuel/oil streaks from top rim
  for (let i = 0; i < Math.floor(28 * oilIntensity); i++) {
    const sx = rng() * w;
    const len = 55 + rng() * 210;
    const sw = 1.5 + rng() * 5.5;
    const g = ctx.createLinearGradient(sx, 0, sx, len);
    g.addColorStop(0, 'rgba(10, 8, 8, 0.72)');
    g.addColorStop(0.55, 'rgba(18, 12, 10, 0.36)');
    g.addColorStop(1, 'rgba(18, 12, 10, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(sx, 0, sw, len);
  }

  // Subtle vertical weld seam
  ctx.fillStyle = 'rgba(10, 10, 12, 0.55)';
  ctx.fillRect(254, 0, 4, h);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
  ctx.fillRect(258, 0, 2, h);

  // Scuffed dust/dirt speckles across the whole barrel
  for (let i = 0; i < 420; i++) {
    const x = rng() * w;
    const y = rng() * h;
    ctx.fillStyle =
      rng() > 0.5
        ? `rgba(28, 22, 18, ${0.12 + rng() * 0.26})`
        : `rgba(120, 104, 88, ${0.06 + rng() * 0.14})`;
    ctx.fillRect(x, y, 2 + rng() * 5, 2 + rng() * 4);
  }
}

function drawHazardDiamond(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  size: number,
): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(Math.PI / 4);
  ctx.fillStyle = '#b91c1c';
  ctx.fillRect(-size / 2, -size / 2, size, size);
  ctx.strokeStyle = '#e5e7eb';
  ctx.lineWidth = 3;
  ctx.strokeRect(-size / 2 + 4, -size / 2 + 4, size - 8, size - 8);
  ctx.restore();

  // Simplified white flame pictogram in upper half
  ctx.save();
  ctx.translate(cx, cy - size * 0.16);
  ctx.fillStyle = '#f8fafc';
  ctx.beginPath();
  ctx.moveTo(0, -14);
  ctx.quadraticCurveTo(10, -2, 8, 8);
  ctx.quadraticCurveTo(0, 14, -8, 8);
  ctx.quadraticCurveTo(-10, -2, 0, -14);
  ctx.fill();
  ctx.restore();

  ctx.fillStyle = '#f8fafc';
  ctx.font = '700 13px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('1203', cx, cy + 16);
}

function buildExplosiveDrumTextures(): {
  albedo: THREE.CanvasTexture;
  emissive: THREE.CanvasTexture;
} {
  const w = 512;
  const h = 512;
  const [ac, actx] = makeCanvas(w, h);
  const [ec, ectx] = makeCanvas(w, h);

  // Deep industrial crimson painted steel base (NOT toy bright red)
  const baseGrad = actx.createLinearGradient(0, 0, 0, h);
  baseGrad.addColorStop(0, '#5a1212');
  baseGrad.addColorStop(0.18, '#8a1b18');
  baseGrad.addColorStop(0.52, '#7a1615');
  baseGrad.addColorStop(0.84, '#4e1010');
  baseGrad.addColorStop(1, '#260c0c');
  actx.fillStyle = baseGrad;
  actx.fillRect(0, 0, w, h);

  ectx.fillStyle = '#000000';
  ectx.fillRect(0, 0, w, h);

  // Matte dark charcoal center band framed by weathered retro-reflective chevrons
  actx.fillStyle = '#181a1e';
  actx.fillRect(0, 198, w, 118);

  // Thin weathered safety-amber diagonal stripe band along upper/lower edges of center panel
  const stripeBands: Array<[number, number]> = [
    [194, 18],
    [304, 18],
  ];
  for (const [sy, sh] of stripeBands) {
    actx.save();
    actx.beginPath();
    actx.rect(0, sy, w, sh);
    actx.clip();
    actx.fillStyle = '#121417';
    actx.fillRect(0, sy, w, sh);
    actx.fillStyle = '#c28c16';
    for (let x = -sh * 2; x < w + sh * 2; x += 28) {
      actx.beginPath();
      actx.moveTo(x, sy + sh);
      actx.lineTo(x + 14, sy + sh);
      actx.lineTo(x + 28, sy);
      actx.lineTo(x + 14, sy);
      actx.closePath();
      actx.fill();
    }
    actx.restore();

    // Very subtle reflective retro-glow so silhouettes read in dark night races
    ectx.save();
    ectx.beginPath();
    ectx.rect(0, sy, w, sh);
    ectx.clip();
    ectx.fillStyle = '#4a3208';
    for (let x = -sh * 2; x < w + sh * 2; x += 28) {
      ectx.beginPath();
      ectx.moveTo(x, sy + sh);
      ectx.lineTo(x + 14, sy + sh);
      ectx.lineTo(x + 28, sy);
      ectx.lineTo(x + 14, sy);
      ectx.closePath();
      ectx.fill();
    }
    ectx.restore();
  }

  // Dual UN/NFPA flammable diamonds + weathered stencil lettering
  [128, 384].forEach((cx) => {
    drawHazardDiamond(actx, cx, 258, 44);
    actx.fillStyle = 'rgba(229, 231, 235, 0.78)';
    actx.font = '800 20px sans-serif';
    actx.textAlign = 'center';
    actx.fillText('FLAMMABLE', cx, 132);
    actx.font = '700 13px monospace';
    actx.fillStyle = 'rgba(212, 212, 216, 0.62)';
    actx.fillText('HIGH EXPLOSIVE · UN 1203', cx, 152);
    actx.fillText('CAUTION // 208L', cx, 386);

    // Subtle reflective highlight inside diamond border
    ectx.save();
    ectx.translate(cx, 258);
    ectx.rotate(Math.PI / 4);
    ectx.strokeStyle = '#5c1414';
    ectx.lineWidth = 4;
    ectx.strokeRect(-18, -18, 36, 36);
    ectx.restore();
  });

  drawWeatheringOverlay(actx, w, h, 8821, 0.85);
  // Darken emissive slightly wherever grime covers it
  ectx.fillStyle = 'rgba(0,0,0,0.28)';
  ectx.fillRect(0, 0, w, h);

  return {
    albedo: toTex(ac, true),
    emissive: toTex(ec, true),
  };
}

function buildShoulderDrumAlbedo(
  variant: 'fuel_red' | 'haz_oil' | 'coolant_blue',
): THREE.CanvasTexture {
  const w = 512;
  const h = 512;
  const [c, ctx] = makeCanvas(w, h);

  if (variant === 'fuel_red') {
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#4f1515');
    g.addColorStop(0.5, '#7c201e');
    g.addColorStop(1, '#311010');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = 'rgba(226, 232, 240, 0.72)';
    ctx.fillRect(0, 224, w, 62);
    ctx.fillStyle = '#18181b';
    ctx.font = '800 30px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('DIESEL · FUEL', 128, 265);
    ctx.fillText('DIESEL · FUEL', 384, 265);
    drawWeatheringOverlay(ctx, w, h, 3113, 0.8);
  } else if (variant === 'haz_oil') {
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#2a2620');
    g.addColorStop(0.25, '#8c6918');
    g.addColorStop(0.75, '#755614');
    g.addColorStop(1, '#231e18');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 200, w, 108);
    ctx.clip();
    ctx.fillStyle = '#161618';
    ctx.fillRect(0, 200, w, 108);
    ctx.fillStyle = '#a37b1d';
    for (let x = -120; x < w + 120; x += 48) {
      ctx.beginPath();
      ctx.moveTo(x, 308);
      ctx.lineTo(x + 22, 308);
      ctx.lineTo(x + 68, 200);
      ctx.lineTo(x + 46, 200);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
    ctx.fillStyle = 'rgba(24,24,27,0.86)';
    ctx.fillRect(68, 224, 120, 56);
    ctx.fillRect(324, 224, 120, 56);
    ctx.fillStyle = '#e5b93a';
    ctx.font = '800 22px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('HAZ-OIL', 128, 260);
    ctx.fillText('HAZ-OIL', 384, 260);
    drawWeatheringOverlay(ctx, w, h, 7204, 1.0);
  } else {
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#102438');
    g.addColorStop(0.5, '#193b5c');
    g.addColorStop(1, '#0e1b28');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = 'rgba(203, 213, 225, 0.72)';
    ctx.fillRect(0, 198, w, 12);
    ctx.fillRect(0, 294, w, 12);
    ctx.fillStyle = 'rgba(241, 245, 249, 0.76)';
    ctx.fillRect(82, 222, 92, 60);
    ctx.fillRect(338, 222, 92, 60);
    ctx.fillStyle = '#0f172a';
    ctx.font = '800 18px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('HYD-46', 128, 248);
    ctx.font = '600 11px monospace';
    ctx.fillText('ISO · 208L', 128, 268);
    ctx.font = '800 18px monospace';
    ctx.fillText('HYD-46', 384, 248);
    ctx.font = '600 11px monospace';
    ctx.fillText('ISO · 208L', 384, 268);
    drawWeatheringOverlay(ctx, w, h, 5912, 0.65);
  }

  return toTex(c, true);
}

function buildDrumLidTexture(): {
  albedo: THREE.CanvasTexture;
  roughness: THREE.CanvasTexture;
  bump: THREE.CanvasTexture;
} {
  const s = 256;
  const [ac, actx] = makeCanvas(s, s);
  const [rc, rctx] = makeCanvas(s, s);
  const [bc, bctx] = makeCanvas(s, s);
  const rng = mulberry32(9907);

  actx.fillStyle = '#252930';
  actx.fillRect(0, 0, s, s);
  rctx.fillStyle = '#909090';
  rctx.fillRect(0, 0, s, s);
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, s, s);

  const cx = s / 2;
  const cy = s / 2;
  [116, 102, 74, 48].forEach((r, idx) => {
    actx.strokeStyle = idx === 0 ? '#111418' : 'rgba(15,18,22,0.55)';
    actx.lineWidth = idx === 0 ? 10 : 4;
    actx.beginPath();
    actx.arc(cx, cy, r, 0, Math.PI * 2);
    actx.stroke();

    bctx.strokeStyle = idx % 2 === 0 ? '#c8c8c8' : '#404040';
    bctx.lineWidth = 6;
    bctx.beginPath();
    bctx.arc(cx, cy, r, 0, Math.PI * 2);
    bctx.stroke();
  });

  // Wet oil residue ring pooled in the recessed lid
  const oil = actx.createRadialGradient(cx + 16, cy - 10, 6, cx + 10, cy, 88);
  oil.addColorStop(0, 'rgba(8, 10, 12, 0.78)');
  oil.addColorStop(1, 'rgba(8, 10, 12, 0)');
  actx.fillStyle = oil;
  actx.beginPath();
  actx.arc(cx + 10, cy, 88, 0, Math.PI * 2);
  actx.fill();

  const oilR = rctx.createRadialGradient(cx + 16, cy - 10, 6, cx + 10, cy, 88);
  oilR.addColorStop(0, 'rgba(28, 28, 28, 0.92)');
  oilR.addColorStop(1, 'rgba(144, 144, 144, 0)');
  rctx.fillStyle = oilR;
  rctx.beginPath();
  rctx.arc(cx + 10, cy, 88, 0, Math.PI * 2);
  rctx.fill();

  for (let i = 0; i < 420; i++) {
    const a = rng() * Math.PI * 2;
    const rad = 20 + rng() * 104;
    const x = cx + Math.cos(a) * rad;
    const y = cy + Math.sin(a) * rad;
    actx.fillStyle = rng() > 0.45 ? 'rgba(92, 42, 22, 0.45)' : 'rgba(148, 163, 184, 0.25)';
    actx.fillRect(x, y, 2 + rng() * 4, 2 + rng() * 4);
  }

  return {
    albedo: toTex(ac, true),
    roughness: toTex(rc, false),
    bump: toTex(bc, false),
  };
}

/**
 * Generates realistic motorsport vulcanized rubber tire maps.
 * UV layout: u wraps around circumference (0..1), v traverses cross-section
 * (0 = bottom inner bead -> 0.5 = center tread crown -> 1 = top inner bead).
 */
function buildTireTextures(): {
  baseCanvas: HTMLCanvasElement;
  roughness: THREE.CanvasTexture;
  bump: THREE.CanvasTexture;
} {
  const w = 512;
  const h = 256;
  const [ac, actx] = makeCanvas(w, h);
  const [rc, rctx] = makeCanvas(w, h);
  const [bc, bctx] = makeCanvas(w, h);
  const rng = mulberry32(2389);

  // Dark aged vulcanized rubber base (charcoal, never pure flat black)
  actx.fillStyle = '#1b1d22';
  actx.fillRect(0, 0, w, h);
  rctx.fillStyle = '#d4d4d4'; // matte rubber (~0.83)
  rctx.fillRect(0, 0, w, h);
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, w, h);

  // Dust & rubber scuff noise across sidewalls and tread
  for (let i = 0; i < 12000; i++) {
    const x = rng() * w;
    const y = rng() * h;
    const s = 18 + Math.floor(rng() * 24);
    actx.fillStyle = `rgb(${s},${s + 1},${s + 3})`;
    actx.fillRect(x, y, 2, 2);
    const rv = 176 + Math.floor(rng() * 68);
    rctx.fillStyle = `rgb(${rv},${rv},${rv})`;
    rctx.fillRect(x, y, 2, 2);
  }

  // Aggressive tread zone across center (v = 0.28..0.72 -> y = 72..184)
  const treadTop = 72;
  const treadBot = 184;
  // Slightly buffed contact shoulder sheen
  const rg = rctx.createLinearGradient(0, treadTop, 0, treadBot);
  rg.addColorStop(0, '#c8c8c8');
  rg.addColorStop(0.18, '#8a8a8a');
  rg.addColorStop(0.5, '#969696');
  rg.addColorStop(0.82, '#8a8a8a');
  rg.addColorStop(1, '#c8c8c8');
  rctx.fillStyle = rg;
  rctx.fillRect(0, treadTop, w, treadBot - treadTop);

  // Circumferential rain channels
  [104, 128, 152].forEach((gy) => {
    actx.fillStyle = '#0d0e11';
    actx.fillRect(0, gy - 3, w, 6);
    bctx.fillStyle = '#181818';
    bctx.fillRect(0, gy - 3, w, 6);
    rctx.fillStyle = '#e8e8e8';
    rctx.fillRect(0, gy - 3, w, 6);
  });

  // Diagonal directional tread blocks & sipes
  const pitch = 24;
  for (let x = -pitch; x < w + pitch; x += pitch) {
    // Upper shoulder lug cut
    actx.strokeStyle = '#0b0c0f';
    actx.lineWidth = 4.5;
    bctx.strokeStyle = '#141414';
    bctx.lineWidth = 5;

    actx.beginPath();
    actx.moveTo(x, treadTop + 2);
    actx.lineTo(x + 12, 102);
    actx.stroke();
    bctx.beginPath();
    bctx.moveTo(x, treadTop + 2);
    bctx.lineTo(x + 12, 102);
    bctx.stroke();

    // Lower shoulder lug cut (mirrored chevron)
    actx.beginPath();
    actx.moveTo(x, treadBot - 2);
    actx.lineTo(x + 12, 154);
    actx.stroke();
    bctx.beginPath();
    bctx.moveTo(x, treadBot - 2);
    bctx.lineTo(x + 12, 154);
    bctx.stroke();

    // Inner sipes
    actx.lineWidth = 2.5;
    bctx.lineWidth = 3;
    actx.beginPath();
    actx.moveTo(x + 6, 108);
    actx.lineTo(x + 16, 124);
    actx.moveTo(x + 6, 148);
    actx.lineTo(x + 16, 132);
    actx.stroke();
    bctx.beginPath();
    bctx.moveTo(x + 6, 108);
    bctx.lineTo(x + 16, 124);
    bctx.moveTo(x + 6, 148);
    bctx.lineTo(x + 16, 132);
    bctx.stroke();
  }

  // Asphalt dust & subtle rubber wear settled on tread ridges
  for (let i = 0; i < 650; i++) {
    const x = rng() * w;
    const y = treadTop + rng() * (treadBot - treadTop);
    actx.fillStyle = `rgba(68, 70, 74, ${0.08 + rng() * 0.16})`;
    actx.fillRect(x, y, 4 + rng() * 14, 1 + rng() * 2);
  }

  // Sidewall molding ribs & faded lettering (top & bottom bands)
  [44, 212].forEach((sy, idx) => {
    actx.strokeStyle = 'rgba(10,11,14,0.85)';
    actx.lineWidth = 2;
    actx.beginPath();
    actx.moveTo(0, sy - 10);
    actx.lineTo(w, sy - 10);
    actx.moveTo(0, sy + 10);
    actx.lineTo(w, sy + 10);
    actx.stroke();

    bctx.strokeStyle = '#c0c0c0';
    bctx.lineWidth = 2.5;
    bctx.beginPath();
    bctx.moveTo(0, sy - 10);
    bctx.lineTo(w, sy - 10);
    bctx.moveTo(0, sy + 10);
    bctx.lineTo(w, sy + 10);
    bctx.stroke();

    actx.fillStyle = 'rgba(182, 186, 194, 0.24)';
    actx.font = '700 10px monospace';
    actx.textAlign = 'center';
    actx.save();
    if (idx === 0) {
      actx.translate(0, 0);
      actx.fillText('POTENZA R3  ·  305/35ZR19  ·  BARRIER SPEC', 128, sy + 4);
      actx.fillText('POTENZA R3  ·  305/35ZR19  ·  BARRIER SPEC', 384, sy + 4);
    } else {
      actx.fillText('RADIAL TUBELESS  ·  FIA GRADE  ·  MAX IMPACT', 128, sy + 4);
      actx.fillText('RADIAL TUBELESS  ·  FIA GRADE  ·  MAX IMPACT', 384, sy + 4);
    }
    actx.restore();
  });

  return {
    baseCanvas: ac,
    roughness: toTex(rc, false, 2, 1),
    bump: toTex(bc, false, 2, 1),
  };
}

/**
 * Generates weathered scuffed motorsport paint stripe on a tire texture
 * (desaturated toward realistic spray-painted rubber, never neon plastic).
 */
function buildAccentTireMaterial(cache: PropAssetCache, accentHex: number): THREE.MeshStandardMaterial {
  const existing = cache.accentTireMats.get(accentHex);
  if (existing) return existing;

  const w = cache.tireAccentBaseCanvas.width;
  const h = cache.tireAccentBaseCanvas.height;
  const [c, ctx] = makeCanvas(w, h);
  ctx.drawImage(cache.tireAccentBaseCanvas, 0, 0);

  // Desaturate & tone down planet accent slightly so it reads as real spray paint on rubber
  const col = new THREE.Color(accentHex);
  const hsl = { h: 0, s: 0, l: 0 };
  col.getHSL(hsl);
  col.setHSL(hsl.h, Math.min(hsl.s, 0.72), Math.min(Math.max(hsl.l, 0.34), 0.56));
  const paintCss = `#${col.getHexString()}`;

  const rng = mulberry32(accentHex ^ 0x55aa);
  // Twin scuffed sidewall & shoulder racing stripes (NOT whole solid colored tire!)
  [
    [54, 18],
    [184, 18],
    [82, 8],
    [166, 8],
  ].forEach(([y, sh]) => {
    ctx.fillStyle = paintCss;
    ctx.globalAlpha = 0.78;
    ctx.fillRect(0, y, w, sh);
    ctx.globalAlpha = 1;
    // Heavy black rubber abrasion scuffs over the painted band
    for (let i = 0; i < 220; i++) {
      ctx.fillStyle = `rgba(22, 24, 28, ${0.35 + rng() * 0.55})`;
      ctx.fillRect(rng() * w, y + rng() * sh, 3 + rng() * 16, 1 + rng() * 5);
    }
  });

  // High-contrast crisp weathered white motorsport shoulder blocks
  ctx.fillStyle = 'rgba(218, 222, 228, 0.42)';
  for (let x = 0; x < w; x += 64) {
    ctx.fillRect(x, 68, 26, 5);
    ctx.fillRect(x + 28, 183, 26, 5);
  }

  const map = toTex(c, true, 2, 1, cache.maxAniso);
  const mat = new THREE.MeshStandardMaterial({
    map,
    roughnessMap: cache.tireRoughTex,
    bumpMap: cache.tireBumpTex,
    bumpScale: 0.045,
    roughness: 0.9,
    metalness: 0.04,
  });
  cache.accentTireMats.set(accentHex, mat);
  return mat;
}

function buildPalletWoodTextures(): {
  albedo: THREE.CanvasTexture;
  roughness: THREE.CanvasTexture;
  bump: THREE.CanvasTexture;
} {
  const w = 512;
  const h = 512;
  const [ac, actx] = makeCanvas(w, h);
  const [rc, rctx] = makeCanvas(w, h);
  const [bc, bctx] = makeCanvas(w, h);
  const rng = mulberry32(6011);

  actx.fillStyle = '#5a432c';
  actx.fillRect(0, 0, w, h);
  rctx.fillStyle = '#dedede';
  rctx.fillRect(0, 0, w, h);
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, w, h);

  // Wood grain fibers
  for (let y = 0; y < h; y += 2) {
    const shade = Math.floor(Math.sin(y * 0.22) * 10 + (rng() - 0.5) * 22);
    actx.fillStyle = `rgb(${84 + shade},${62 + Math.floor(shade * 0.72)},${40 + Math.floor(shade * 0.45)})`;
    actx.fillRect(0, y, w, 2);
    const bv = 128 + shade * 2;
    bctx.fillStyle = `rgb(${bv},${bv},${bv})`;
    bctx.fillRect(0, y, w, 2);
  }

  // Plank weathering, water stains & oil-soaked corner
  for (let i = 0; i < 45; i++) {
    const x = rng() * w;
    const y = rng() * h;
    const rad = 24 + rng() * 75;
    const g = actx.createRadialGradient(x, y, 4, x, y, rad);
    g.addColorStop(0, 'rgba(26, 20, 14, 0.36)');
    g.addColorStop(1, 'rgba(26, 20, 14, 0)');
    actx.fillStyle = g;
    actx.beginPath();
    actx.arc(x, y, rad, 0, Math.PI * 2);
    actx.fill();
  }

  // Glossy oil stain
  const oil = actx.createRadialGradient(340, 310, 12, 340, 310, 120);
  oil.addColorStop(0, 'rgba(14, 12, 10, 0.65)');
  oil.addColorStop(1, 'rgba(14, 12, 10, 0)');
  actx.fillStyle = oil;
  actx.beginPath();
  actx.arc(340, 310, 120, 0, Math.PI * 2);
  actx.fill();
  const oilR = rctx.createRadialGradient(340, 310, 12, 340, 310, 120);
  oilR.addColorStop(0, 'rgba(62, 62, 62, 0.9)');
  oilR.addColorStop(1, 'rgba(222, 222, 222, 0)');
  rctx.fillStyle = oilR;
  rctx.beginPath();
  rctx.arc(340, 310, 120, 0, Math.PI * 2);
  rctx.fill();

  // Rusty nail heads
  [44, 256, 468].forEach((nx) => {
    [64, 192, 320, 448].forEach((ny) => {
      actx.fillStyle = '#291e17';
      actx.beginPath();
      actx.arc(nx, ny, 4, 0, Math.PI * 2);
      actx.fill();
      bctx.fillStyle = '#383838';
      bctx.beginPath();
      bctx.arc(nx, ny, 4.5, 0, Math.PI * 2);
      bctx.fill();
    });
  });

  // Stenciled shipping mark
  actx.fillStyle = 'rgba(20, 16, 12, 0.65)';
  actx.font = '800 32px monospace';
  actx.fillText('EPAL', 110, 118);

  return {
    albedo: toTex(ac, true),
    roughness: toTex(rc, false),
    bump: toTex(bc, false),
  };
}

function buildConcreteTextures(): {
  albedo: THREE.CanvasTexture;
  roughness: THREE.CanvasTexture;
  bump: THREE.CanvasTexture;
} {
  const w = 512;
  const h = 512;
  const [ac, actx] = makeCanvas(w, h);
  const [rc, rctx] = makeCanvas(w, h);
  const [bc, bctx] = makeCanvas(w, h);
  const rng = mulberry32(4451);

  actx.fillStyle = '#5c626a';
  actx.fillRect(0, 0, w, h);
  rctx.fillStyle = '#e0e0e0';
  rctx.fillRect(0, 0, w, h);
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, w, h);

  // Mottled precast concrete patches
  for (let i = 0; i < 90; i++) {
    const x = rng() * w;
    const y = rng() * h;
    const r = 20 + rng() * 80;
    const v = 64 + Math.floor(rng() * 58);
    const g = actx.createRadialGradient(x, y, 4, x, y, r);
    g.addColorStop(0, `rgba(${v},${v + 2},${v + 6},0.32)`);
    g.addColorStop(1, `rgba(${v},${v + 2},${v + 6},0)`);
    actx.fillStyle = g;
    actx.beginPath();
    actx.arc(x, y, r, 0, Math.PI * 2);
    actx.fill();
  }

  // Fine mineral pitting & aggregate
  for (let i = 0; i < 18000; i++) {
    const x = rng() * w;
    const y = rng() * h;
    const s = 54 + Math.floor(rng() * 68);
    actx.fillStyle = `rgb(${s},${s + 2},${s + 4})`;
    actx.fillRect(x, y, 2, 2);
    const bv = 72 + Math.floor(rng() * 112);
    bctx.fillStyle = `rgb(${bv},${bv},${bv})`;
    bctx.fillRect(x, y, 2, 2);
  }

  // Rain streaks dripping downward
  for (let i = 0; i < 48; i++) {
    const x = rng() * w;
    const len = 80 + rng() * 340;
    const g = actx.createLinearGradient(x, 0, x, len);
    g.addColorStop(0, 'rgba(20, 24, 30, 0.45)');
    g.addColorStop(1, 'rgba(20, 24, 30, 0)');
    actx.fillStyle = g;
    actx.fillRect(x, 0, 2 + rng() * 5, len);
    rctx.fillStyle = 'rgba(130,130,130,0.45)';
    rctx.fillRect(x, 0, 2 + rng() * 5, len * 0.65);
  }

  // Dark tire-rubber scuff streaks along bottom edge
  const botGrad = actx.createLinearGradient(0, h - 120, 0, h);
  botGrad.addColorStop(0, 'rgba(18, 20, 24, 0)');
  botGrad.addColorStop(1, 'rgba(14, 16, 20, 0.62)');
  actx.fillStyle = botGrad;
  actx.fillRect(0, h - 120, w, 120);

  for (let i = 0; i < 28; i++) {
    const x = rng() * w;
    const y = h - 140 + rng() * 105;
    actx.fillStyle = `rgba(12, 14, 16, ${0.22 + rng() * 0.35})`;
    actx.fillRect(x, y, 18 + rng() * 55, 3 + rng() * 7);
  }

  // Formwork tie holes
  [96, 256, 416].forEach((hx) => {
    [120, 310].forEach((hy) => {
      actx.fillStyle = '#252930';
      actx.beginPath();
      actx.arc(hx, hy, 5, 0, Math.PI * 2);
      actx.fill();
      bctx.fillStyle = '#181818';
      bctx.beginPath();
      bctx.arc(hx, hy, 6, 0, Math.PI * 2);
      bctx.fill();
    });
  });

  return {
    albedo: toTex(ac, true),
    roughness: toTex(rc, false),
    bump: toTex(bc, false),
  };
}

function buildReflectiveHazardPlateTextures(): {
  albedo: THREE.CanvasTexture;
  emissive: THREE.CanvasTexture;
  roughness: THREE.CanvasTexture;
} {
  const w = 512;
  const h = 128;
  const [ac, actx] = makeCanvas(w, h);
  const [ec, ectx] = makeCanvas(w, h);
  const [rc, rctx] = makeCanvas(w, h);
  const rng = mulberry32(7719);

  actx.fillStyle = '#171a1f';
  actx.fillRect(0, 0, w, h);
  ectx.fillStyle = '#000000';
  ectx.fillRect(0, 0, w, h);
  rctx.fillStyle = '#686868';
  rctx.fillRect(0, 0, w, h);

  // Diagonal micro-prismatic safety amber/black chevrons
  for (let x = -h; x < w + h; x += 64) {
    actx.fillStyle = '#d49a1a';
    actx.beginPath();
    actx.moveTo(x, h);
    actx.lineTo(x + 32, h);
    actx.lineTo(x + 32 + h * 0.65, 0);
    actx.lineTo(x + h * 0.65, 0);
    actx.closePath();
    actx.fill();

    // Subtle night headlight retro-reflection
    ectx.fillStyle = '#4f3708';
    ectx.beginPath();
    ectx.moveTo(x, h);
    ectx.lineTo(x + 32, h);
    ectx.lineTo(x + 32 + h * 0.65, 0);
    ectx.lineTo(x + h * 0.65, 0);
    ectx.closePath();
    ectx.fill();

    rctx.fillStyle = '#363636';
    rctx.beginPath();
    rctx.moveTo(x, h);
    rctx.lineTo(x + 32, h);
    rctx.lineTo(x + 32 + h * 0.65, 0);
    rctx.lineTo(x + h * 0.65, 0);
    rctx.closePath();
    rctx.fill();
  }

  // Steel border & corner rivets
  actx.strokeStyle = '#2f3540';
  actx.lineWidth = 8;
  actx.strokeRect(4, 4, w - 8, h - 8);
  ectx.strokeStyle = '#000000';
  ectx.lineWidth = 10;
  ectx.strokeRect(4, 4, w - 8, h - 8);

  [18, w - 18].forEach((rx) => {
    [18, h - 18].forEach((ry) => {
      actx.fillStyle = '#94a3b8';
      actx.beginPath();
      actx.arc(rx, ry, 5, 0, Math.PI * 2);
      actx.fill();
    });
  });

  // Realistic edge grime & chipped paint
  for (let i = 0; i < 380; i++) {
    const x = rng() * w;
    const y = rng() * h;
    actx.fillStyle = `rgba(18, 20, 24, ${0.15 + rng() * 0.4})`;
    actx.fillRect(x, y, 2 + rng() * 8, 1 + rng() * 3);
    ectx.fillStyle = 'rgba(0,0,0,0.45)';
    ectx.fillRect(x, y, 3 + rng() * 9, 2 + rng() * 4);
  }

  return {
    albedo: toTex(ac, true),
    emissive: toTex(ec, true),
    roughness: toTex(rc, false),
  };
}

function buildOilSpillTexture(): THREE.CanvasTexture {
  const s = 256;
  const [c, ctx] = makeCanvas(s, s);
  const rng = mulberry32(1337);
  ctx.clearRect(0, 0, s, s);
  const g = ctx.createRadialGradient(s / 2, s / 2, 10, s / 2, s / 2, s * 0.48);
  g.addColorStop(0, 'rgba(6, 7, 10, 0.85)');
  g.addColorStop(0.58, 'rgba(10, 11, 14, 0.56)');
  g.addColorStop(0.84, 'rgba(18, 16, 14, 0.22)');
  g.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  for (let i = 0; i <= 32; i++) {
    const a = (i / 32) * Math.PI * 2;
    const r = s * (0.38 + Math.sin(a * 3 + 0.5) * 0.05 + Math.cos(a * 5) * 0.03 + rng() * 0.02);
    const px = s / 2 + Math.cos(a) * r;
    const py = s / 2 + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  return toTex(c, true);
}

function buildContactShadowTexture(): THREE.CanvasTexture {
  const s = 128;
  const [c, ctx] = makeCanvas(s, s);
  const g = ctx.createRadialGradient(s / 2, s / 2, 6, s / 2, s / 2, s * 0.5);
  g.addColorStop(0, 'rgba(0, 0, 0, 0.72)');
  g.addColorStop(0.65, 'rgba(0, 0, 0, 0.32)');
  g.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, s, s);
  return toTex(c, true);
}

/**
 * True 55-gallon steel drum LatheGeometry profile (radius ~0.46, height 1.52, bottom at y = 0):
 * bottom rolled chime -> recessed skirt -> lower body -> swaged hoop -> waist ->
 * swaged hoop -> upper body -> top rolled chime -> recessed lid rim.
 */
function createDrumLatheGeometry(): THREE.LatheGeometry {
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(0.415, 0.0),
    new THREE.Vector2(0.455, 0.008),
    new THREE.Vector2(0.468, 0.028), // bottom rolled chime
    new THREE.Vector2(0.468, 0.052),
    new THREE.Vector2(0.448, 0.068),
    new THREE.Vector2(0.448, 0.455),
    new THREE.Vector2(0.464, 0.478), // lower rolling hoop
    new THREE.Vector2(0.476, 0.506),
    new THREE.Vector2(0.464, 0.534),
    new THREE.Vector2(0.448, 0.556),
    new THREE.Vector2(0.448, 0.964),
    new THREE.Vector2(0.464, 0.986), // upper rolling hoop
    new THREE.Vector2(0.476, 1.014),
    new THREE.Vector2(0.464, 1.042),
    new THREE.Vector2(0.448, 1.065),
    new THREE.Vector2(0.448, 1.448),
    new THREE.Vector2(0.468, 1.466), // top rolled chime
    new THREE.Vector2(0.468, 1.502),
    new THREE.Vector2(0.454, 1.52),
    new THREE.Vector2(0.428, 1.516),
    new THREE.Vector2(0.424, 1.472), // recessed inner rim down to lid
  ];
  const geo = new THREE.LatheGeometry(pts, 24);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Realistic wide motorsport tire LatheGeometry (outer radius ~0.68, inner bead ~0.34,
 * height 0.50, resting flush with bottom at y = 0).
 */
function createTireLatheGeometry(): THREE.LatheGeometry {
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(0.35, 0.075), // bottom inner bead
    new THREE.Vector2(0.42, 0.025),
    new THREE.Vector2(0.54, 0.004), // bottom sidewall curve
    new THREE.Vector2(0.635, 0.022), // lower tread shoulder
    new THREE.Vector2(0.678, 0.078),
    new THREE.Vector2(0.688, 0.165), // wide tread face
    new THREE.Vector2(0.692, 0.25), // slight tire crown
    new THREE.Vector2(0.688, 0.335),
    new THREE.Vector2(0.678, 0.422),
    new THREE.Vector2(0.635, 0.478), // upper tread shoulder
    new THREE.Vector2(0.54, 0.496), // top sidewall curve
    new THREE.Vector2(0.42, 0.475),
    new THREE.Vector2(0.35, 0.425), // top inner bead
    new THREE.Vector2(0.34, 0.25), // inner carcass wall
    new THREE.Vector2(0.35, 0.075),
  ];
  const geo = new THREE.LatheGeometry(pts, 28);
  geo.computeVertexNormals();
  return geo;
}

function createBeaconLensGeometry(): THREE.LatheGeometry {
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(0.115, 0.0),
    new THREE.Vector2(0.122, 0.022),
    new THREE.Vector2(0.114, 0.048), // Fresnel ribs
    new THREE.Vector2(0.12, 0.074),
    new THREE.Vector2(0.11, 0.105),
    new THREE.Vector2(0.102, 0.132),
    new THREE.Vector2(0.082, 0.164),
    new THREE.Vector2(0.045, 0.184),
    new THREE.Vector2(0.0, 0.19),
  ];
  const geo = new THREE.LatheGeometry(pts, 16);
  geo.computeVertexNormals();
  return geo;
}

function getPropCache(maxAniso = 8): PropAssetCache {
  if (cached) return cached;

  const { roughnessCanvas, bumpCanvas } = buildDrumSurfaceMaps();
  const drumRoughTex = toTex(roughnessCanvas, false, 1, 1, maxAniso);
  const drumBumpTex = toTex(bumpCanvas, false, 1, 1, maxAniso);
  const explosiveTex = buildExplosiveDrumTextures();
  const lidTex = buildDrumLidTexture();
  const tireTex = buildTireTextures();
  const palletTex = buildPalletWoodTextures();
  const concreteTex = buildConcreteTextures();
  const hazardPlateTex = buildReflectiveHazardPlateTextures();
  const oilSpillTex = buildOilSpillTexture();
  const contactShadowTex = buildContactShadowTexture();

  const makeShoulderDrumMat = (variant: 'fuel_red' | 'haz_oil' | 'coolant_blue') =>
    new THREE.MeshPhysicalMaterial({
      map: buildShoulderDrumAlbedo(variant),
      roughnessMap: drumRoughTex,
      bumpMap: drumBumpTex,
      bumpScale: 0.032,
      roughness: 0.56,
      metalness: 0.62,
      clearcoat: 0.22,
      clearcoatRoughness: 0.45,
    });

  const oilDecalGeo = new THREE.CircleGeometry(1.0, 24);
  oilDecalGeo.rotateX(-Math.PI / 2);

  cached = {
    drumGeo: createDrumLatheGeometry(),
    drumLidGeo: new THREE.CylinderGeometry(0.426, 0.426, 0.016, 24),
    bungLargeGeo: new THREE.CylinderGeometry(0.056, 0.056, 0.032, 6),
    bungSmallGeo: new THREE.CylinderGeometry(0.032, 0.032, 0.028, 6),
    tireGeo: createTireLatheGeometry(),
    oilDecalGeo,
    beaconBaseGeo: new THREE.CylinderGeometry(0.155, 0.175, 0.07, 12),
    beaconLensGeo: createBeaconLensGeometry(),
    beaconCapGeo: new THREE.CylinderGeometry(0.095, 0.115, 0.022, 12),
    beaconWireGeo: new THREE.TorusGeometry(0.132, 0.008, 6, 16),
    beaconCoreGeo: new THREE.SphereGeometry(0.055, 10, 8),
    hexNutGeo: new THREE.CylinderGeometry(0.042, 0.042, 0.035, 6),
    steelStrappingMat: new THREE.MeshStandardMaterial({
      color: 0x2a313c,
      roughness: 0.36,
      metalness: 0.86,
    }),
    gunmetalMat: new THREE.MeshStandardMaterial({
      color: 0x1e242e,
      roughness: 0.44,
      metalness: 0.78,
    }),
    galvSteelMat: new THREE.MeshStandardMaterial({
      color: 0x6b7280,
      roughness: 0.42,
      metalness: 0.82,
    }),
    brassMat: new THREE.MeshStandardMaterial({
      color: 0xa8823c,
      roughness: 0.3,
      metalness: 0.88,
    }),
    rubberBeltMat: new THREE.MeshStandardMaterial({
      color: 0x14161a,
      roughness: 0.9,
      metalness: 0.04,
    }),
    explosiveDrumMat: new THREE.MeshPhysicalMaterial({
      map: explosiveTex.albedo,
      roughnessMap: drumRoughTex,
      bumpMap: drumBumpTex,
      bumpScale: 0.036,
      emissive: new THREE.Color(0xffffff),
      emissiveMap: explosiveTex.emissive,
      emissiveIntensity: 0.45,
      roughness: 0.48,
      metalness: 0.64,
      clearcoat: 0.28,
      clearcoatRoughness: 0.42,
    }),
    shoulderDrumMats: [
      makeShoulderDrumMat('fuel_red'),
      makeShoulderDrumMat('haz_oil'),
      makeShoulderDrumMat('coolant_blue'),
    ],
    drumLidMat: new THREE.MeshStandardMaterial({
      map: lidTex.albedo,
      roughnessMap: lidTex.roughness,
      bumpMap: lidTex.bump,
      bumpScale: 0.025,
      roughness: 0.56,
      metalness: 0.72,
    }),
    tireMat: new THREE.MeshStandardMaterial({
      map: toTex(tireTex.baseCanvas, true, 2, 1, maxAniso),
      roughnessMap: tireTex.roughness,
      bumpMap: tireTex.bump,
      bumpScale: 0.045,
      roughness: 0.92,
      metalness: 0.04,
    }),
    palletMat: new THREE.MeshStandardMaterial({
      map: palletTex.albedo,
      roughnessMap: palletTex.roughness,
      bumpMap: palletTex.bump,
      bumpScale: 0.032,
      roughness: 0.9,
      metalness: 0.02,
    }),
    concreteMat: new THREE.MeshStandardMaterial({
      map: concreteTex.albedo,
      roughnessMap: concreteTex.roughness,
      bumpMap: concreteTex.bump,
      bumpScale: 0.038,
      roughness: 0.92,
      metalness: 0.03,
    }),
    reflectivePlateMat: new THREE.MeshStandardMaterial({
      map: hazardPlateTex.albedo,
      roughnessMap: hazardPlateTex.roughness,
      emissive: new THREE.Color(0xffffff),
      emissiveMap: hazardPlateTex.emissive,
      emissiveIntensity: 0.42,
      roughness: 0.34,
      metalness: 0.48,
    }),
    darkRecessMat: new THREE.MeshStandardMaterial({
      color: 0x0c0e12,
      roughness: 0.96,
      metalness: 0.08,
    }),
    oilDecalMat: new THREE.MeshStandardMaterial({
      map: oilSpillTex,
      transparent: true,
      depthWrite: false,
      roughness: 0.14,
      metalness: 0.3,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }),
    contactShadowMat: new THREE.MeshBasicMaterial({
      map: contactShadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.72,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }),
    amberLensMat: new THREE.MeshPhysicalMaterial({
      color: 0xf59e0b,
      emissive: 0xb45309,
      emissiveIntensity: 1.35,
      roughness: 0.14,
      metalness: 0.0,
      transparent: true,
      opacity: 0.88,
      clearcoat: 1.0,
      clearcoatRoughness: 0.08,
    }),
    redLensMat: new THREE.MeshPhysicalMaterial({
      color: 0xef4444,
      emissive: 0xb91c1c,
      emissiveIntensity: 1.45,
      roughness: 0.14,
      metalness: 0.0,
      transparent: true,
      opacity: 0.9,
      clearcoat: 1.0,
      clearcoatRoughness: 0.08,
    }),
    detWireMat: new THREE.MeshStandardMaterial({
      color: 0xc2410c,
      roughness: 0.58,
      metalness: 0.12,
    }),
    accentTireMats: new Map(),
    tireAccentBaseCanvas: tireTex.baseCanvas,
    tireRoughTex: tireTex.roughness,
    tireBumpTex: tireTex.bump,
    maxAniso,
  };

  return cached;
}

/**
 * Builds a realistic industrial explosion-proof caged strobe beacon
 * (replaces bare glowing spheres/cubes across drums & barriers).
 */
function buildCagedStrobeBeacon(cache: PropAssetCache, variant: 'amber' | 'red'): THREE.Group {
  const b = new THREE.Group();

  const base = tagShared(new THREE.Mesh(cache.beaconBaseGeo, cache.gunmetalMat));
  base.position.y = 0.035;
  base.castShadow = true;

  const lensMat = variant === 'red' ? cache.redLensMat : cache.amberLensMat;
  const lens = tagShared(new THREE.Mesh(cache.beaconLensGeo, lensMat));
  lens.position.y = 0.068;

  const coreMat =
    variant === 'red'
      ? new THREE.MeshBasicMaterial({ color: 0xffb399 })
      : new THREE.MeshBasicMaterial({ color: 0xffe599 });
  const core = tagShared(new THREE.Mesh(cache.beaconCoreGeo, coreMat), false);
  core.position.y = 0.145;

  // Two protective wire cage guard rings
  const guardLow = tagShared(new THREE.Mesh(cache.beaconWireGeo, cache.steelStrappingMat));
  guardLow.rotation.x = Math.PI / 2;
  guardLow.position.y = 0.125;

  const guardHigh = tagShared(new THREE.Mesh(cache.beaconWireGeo, cache.steelStrappingMat));
  guardHigh.rotation.x = Math.PI / 2;
  guardHigh.scale.setScalar(0.86);
  guardHigh.position.y = 0.195;

  const cap = tagShared(new THREE.Mesh(cache.beaconCapGeo, cache.gunmetalMat));
  cap.position.y = 0.258;

  b.add(base, lens, core, guardLow, guardHigh, cap);

  // 4 thin vertical cage struts
  const strutGeo = new THREE.CylinderGeometry(0.008, 0.008, 0.21, 5);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI * 0.25;
    const strut = new THREE.Mesh(strutGeo, cache.steelStrappingMat);
    strut.userData.sharedMaterial = true;
    strut.position.set(Math.cos(a) * 0.128, 0.158, Math.sin(a) * 0.128);
    b.add(strut);
  }
  return b;
}

/**
 * Exported AAA caged industrial strobe beacon for road gaps, pits & collapsing bridge pylons.
 * Returns the full lamp group plus the pulsing xenon filament mesh/material so the metal
 * cage and polycarbonate dome remain solid while only the internal strobe flashes.
 */
export function buildHazardBeaconLampAAA(variant: 'amber' | 'red' = 'red'): {
  group: THREE.Group;
  coreMat: THREE.MeshBasicMaterial;
  lensMat: THREE.MeshPhysicalMaterial;
} {
  const cache = getPropCache();
  const group = new THREE.Group();

  const base = tagShared(new THREE.Mesh(cache.beaconBaseGeo, cache.gunmetalMat));
  base.position.y = 0.035;
  base.castShadow = true;

  const lensMat = (variant === 'red' ? cache.redLensMat : cache.amberLensMat).clone();
  lensMat.emissiveIntensity = 0.85;
  const lens = tagShared(new THREE.Mesh(cache.beaconLensGeo, lensMat), false);
  lens.position.y = 0.068;

  const coreMat = new THREE.MeshBasicMaterial({
    color: variant === 'red' ? 0xff4d4d : 0xffc84d,
    transparent: true,
    opacity: 0.95,
  });
  const core = tagShared(new THREE.Mesh(cache.beaconCoreGeo, coreMat), false);
  core.position.y = 0.145;

  const guardLow = tagShared(new THREE.Mesh(cache.beaconWireGeo, cache.steelStrappingMat));
  guardLow.rotation.x = Math.PI / 2;
  guardLow.position.y = 0.125;

  const guardHigh = tagShared(new THREE.Mesh(cache.beaconWireGeo, cache.steelStrappingMat));
  guardHigh.rotation.x = Math.PI / 2;
  guardHigh.scale.setScalar(0.86);
  guardHigh.position.y = 0.195;

  const cap = tagShared(new THREE.Mesh(cache.beaconCapGeo, cache.gunmetalMat));
  cap.position.y = 0.258;

  group.add(base, lens, core, guardLow, guardHigh, cap);

  const strutGeo = new THREE.CylinderGeometry(0.008, 0.008, 0.21, 5);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI * 0.25;
    const strut = new THREE.Mesh(strutGeo, cache.steelStrappingMat);
    strut.userData.sharedMaterial = true;
    strut.position.set(Math.cos(a) * 0.128, 0.158, Math.sin(a) * 0.128);
    group.add(strut);
  }

  return { group, coreMat, lensMat };
}

/**
 * Helper to build one detailed 55-gallon steel drum with recessed lid,
 * 2-inch hex bung plug & 3/4-inch brass vent cap (pivot flush at bottom-center y = 0).
 */
function buildSingleSteelDrum(
  cache: PropAssetCache,
  bodyMat: THREE.MeshPhysicalMaterial,
  withValve = false,
): THREE.Group {
  const d = new THREE.Group();

  const body = tagShared(new THREE.Mesh(cache.drumGeo, bodyMat));
  body.castShadow = true;
  body.receiveShadow = true;

  const lid = tagShared(new THREE.Mesh(cache.drumLidGeo, cache.drumLidMat));
  lid.position.y = 1.478;
  lid.receiveShadow = true;

  const bungBig = tagShared(new THREE.Mesh(cache.bungLargeGeo, cache.galvSteelMat));
  bungBig.position.set(0.21, 1.498, -0.14);

  const bungSmall = tagShared(new THREE.Mesh(cache.bungSmallGeo, cache.brassMat));
  bungSmall.position.set(-0.22, 1.496, 0.15);

  d.add(body, lid, bungBig, bungSmall);

  if (withValve) {
    // Manual steel pressure-release manifold on lead explosive drum
    const collar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.075, 0.088, 0.06, 8),
      cache.gunmetalMat,
    );
    collar.userData.sharedMaterial = true;
    collar.position.set(0.21, 1.525, -0.14);
    const gauge = new THREE.Mesh(
      new THREE.CylinderGeometry(0.055, 0.055, 0.025, 10),
      cache.brassMat,
    );
    gauge.userData.sharedMaterial = true;
    gauge.rotation.x = Math.PI / 2;
    gauge.position.set(0.21, 1.565, -0.1);
    d.add(collar, gauge);
  }

  return d;
}

interface ScannedBarrelTemplates {
  explosive: THREE.Group | null;
  weathered: THREE.Group | null;
}

let barrelTemplatesPromise: Promise<ScannedBarrelTemplates> | null = null;

function getScannedBarrelTemplates(): Promise<ScannedBarrelTemplates> {
  if (!barrelTemplatesPromise) {
    barrelTemplatesPromise = Promise.all([
      loadScannedBarrelTemplate('explosive', 1.485),
      loadScannedBarrelTemplate('weathered', 1.485),
    ]).then(([explosive, weathered]) => ({ explosive, weathered }));
  }
  return barrelTemplatesPromise;
}

function swapDrumSlotsWithTemplates(
  drumSlots: Array<{
    wrapper: THREE.Group;
    fallback: THREE.Group;
    role: 'explosive' | 'weathered';
  }>,
  tpls: ScannedBarrelTemplates,
): void {
  if (!tpls.explosive && !tpls.weathered) return;
  for (const slot of drumSlots) {
    const tpl =
      slot.role === 'explosive'
        ? (tpls.explosive ?? tpls.weathered)
        : (tpls.weathered ?? tpls.explosive);
    if (!tpl) continue;
    const clone = cloneSharedTemplate(tpl);
    slot.fallback.visible = false;
    slot.wrapper.add(clone);
  }
}

function buildExplosiveBarrelClusterInternal(
  skipGlbUpgrade: boolean,
  preloadedTemplates?: ScannedBarrelTemplates,
): THREE.Group {
  const cache = getPropCache();
  const g = new THREE.Group();

  // Wide grounded oil-slick & hazard contact decal spanning the full barricade
  const puddle = tagShared(new THREE.Mesh(cache.oilDecalGeo, cache.oilDecalMat));
  puddle.scale.set(3.25, 1, 1.85);
  puddle.position.set(0, 0.025, 0.08);
  g.add(puddle);

  // Staggered 7-drum double-row blockade (4 back row + 3 front row)
  const placements: Array<{
    x: number;
    z: number;
    ry: number;
    rx: number;
    rz: number;
    lead?: boolean;
    role: 'explosive' | 'weathered';
  }> = [
    // Back row (4 drums side-by-side spanning ~4.2m pre-scale)
    { x: -1.65, z: -0.36, ry: 0.42, rx: 0.01, rz: -0.014, role: 'explosive' },
    { x: -0.55, z: -0.36, ry: -0.38, rx: 0, rz: 0.01, role: 'weathered' },
    { x: 0.55, z: -0.36, ry: 0.85, rx: -0.008, rz: -0.012, role: 'explosive' },
    { x: 1.65, z: -0.36, ry: -1.2, rx: 0.012, rz: 0.015, role: 'weathered' },
    // Front staggered row (3 drums)
    { x: -1.1, z: 0.48, ry: 1.1, rx: -0.014, rz: 0.012, role: 'weathered' },
    { x: 0, z: 0.52, ry: -0.22, rx: 0, rz: 0, lead: true, role: 'explosive' },
    { x: 1.1, z: 0.48, ry: -0.95, rx: 0.012, rz: -0.014, role: 'explosive' },
  ];

  const drumSlots: Array<{
    wrapper: THREE.Group;
    fallback: THREE.Group;
    role: 'explosive' | 'weathered';
  }> = [];

  placements.forEach((p) => {
    const wrapper = new THREE.Group();
    wrapper.position.set(p.x, 0, p.z);
    wrapper.rotation.set(p.rx, p.ry, p.rz);
    const fallback = buildSingleSteelDrum(cache, cache.explosiveDrumMat, !!p.lead);
    wrapper.add(fallback);
    g.add(wrapper);
    drumSlots.push({ wrapper, fallback, role: p.role });
  });

  if (preloadedTemplates) {
    swapDrumSlotsWithTemplates(drumSlots, preloadedTemplates);
  } else if (!skipGlbUpgrade) {
    // Seamless async upgrade to scanned Poly Haven Barrel_01 / barrel_03 (cached once globally!)
    void getScannedBarrelTemplates().then((tpls) => {
      swapDrumSlotsWithTemplates(drumSlots, tpls);
    });
  }

  // Heavy steel containment strap bands wrapping tightly around the full 7-drum perimeter
  const strapR = 0.49;
  const strapPts: THREE.Vector3[] = [];
  const addArc = (cx: number, cz: number, startA: number, endA: number, steps: number) => {
    for (let i = 0; i <= steps; i++) {
      const a = startA + ((endA - startA) * i) / steps;
      strapPts.push(new THREE.Vector3(cx + Math.cos(a) * strapR, 0, cz + Math.sin(a) * strapR));
    }
  };
  // Trace outer hull clockwise: back-left -> back-right -> front-right -> front-center -> front-left
  addArc(-1.65, -0.36, Math.PI * 0.65, Math.PI * 1.5, 6);
  addArc(1.65, -0.36, -Math.PI * 0.5, Math.PI * 0.35, 6);
  addArc(1.1, 0.48, Math.PI * 0.12, Math.PI * 0.55, 5);
  addArc(0, 0.52, Math.PI * 0.32, Math.PI * 0.68, 5);
  addArc(-1.1, 0.48, Math.PI * 0.45, Math.PI * 0.88, 5);

  const strapCurve = new THREE.CatmullRomCurve3(strapPts, true, 'catmullrom', 0.2);
  const strapGeo = new THREE.TubeGeometry(strapCurve, 64, 0.032, 6, true);
  strapGeo.scale(1, 2.3, 1);

  [0.54, 1.05].forEach((sy) => {
    const strap = new THREE.Mesh(strapGeo, cache.steelStrappingMat);
    strap.userData.sharedMaterial = true;
    strap.position.set(0, sy, 0);
    g.add(strap);
  });

  // Heavy ratchet buckle clasps mounted on the front face of both containment straps
  const buckleGeo = new THREE.BoxGeometry(0.32, 0.14, 0.1);
  [0.54, 1.05].forEach((sy) => {
    const buckle = new THREE.Mesh(buckleGeo, cache.galvSteelMat);
    buckle.userData.sharedMaterial = true;
    buckle.position.set(0, sy, 1.02);
    g.add(buckle);
  });

  // Braided detonation wires daisy-chaining center drum to flank drums
  const wirePaths: Array<Array<[number, number, number]>> = [
    [
      [-0.08, 1.56, 0.5],
      [-0.55, 1.68, 0.48],
      [-1.1, 1.52, 0.48],
      [-1.62, 1.52, -0.34],
    ],
    [
      [0.08, 1.56, 0.5],
      [0.55, 1.68, 0.48],
      [1.1, 1.52, 0.48],
      [1.62, 1.52, -0.34],
    ],
  ];
  wirePaths.forEach((pts) => {
    const wGeo = new THREE.TubeGeometry(
      new THREE.CatmullRomCurve3(pts.map(([x, y, z]) => new THREE.Vector3(x, y, z))),
      16,
      0.017,
      6,
      false,
    );
    const wMesh = new THREE.Mesh(wGeo, cache.detWireMat);
    wMesh.userData.sharedMaterial = true;
    g.add(wMesh);
  });

  // Central + flanking caged explosion-proof red strobe beacons for crisp lane-width readability at night
  const centerBeacon = buildCagedStrobeBeacon(cache, 'red');
  centerBeacon.position.set(0, 1.485, 0.52);
  centerBeacon.scale.setScalar(1.3);
  g.add(centerBeacon);

  [-1.65, 1.65].forEach((bx) => {
    const wingBeacon = buildCagedStrobeBeacon(cache, 'amber');
    wingBeacon.position.set(bx, 1.485, -0.36);
    wingBeacon.scale.setScalar(0.95);
    g.add(wingBeacon);
  });

  // Bold lane-blocking presence (~3.85m wide × 1.24m tall) while keeping authentic steel drum proportions
  g.scale.setScalar(0.84);
  return g;
}

/**
 * AAA Full-Lane Explosive Fuel Barrel Barricade (7 staggered steel 200L drums).
 * Renders procedural steel drums immediately at frame 0 and upgrades seamlessly to scanned
 * Poly Haven Barrel_01 / barrel_03 2K PBR GLTF meshes with shared geometry & materials.
 */
export function buildExplosiveBarrelClusterAAA(skipGlbUpgrade = false): THREE.Group {
  return buildExplosiveBarrelClusterInternal(skipGlbUpgrade);
}

/**
 * Awaits scanned Poly Haven Barrel_01 / barrel_03 templates so Dev Mode previews show
 * the complete upgraded barricade (drums + oil decal + steel straps + buckles + wires + strobes).
 */
export async function buildExplosiveBarrelClusterAAAAsync(): Promise<THREE.Group> {
  const tpls = await getScannedBarrelTemplates();
  return buildExplosiveBarrelClusterInternal(true, tpls);
}

function buildShoulderBarrelPalletInternal(
  skipGlbUpgrade: boolean,
  preloadedTemplates?: ScannedBarrelTemplates,
): THREE.Group {
  const cache = getPropCache();
  const g = new THREE.Group();

  // Ground contact & oil puddle beneath tipped side drum
  const shadow = tagShared(new THREE.Mesh(cache.oilDecalGeo, cache.contactShadowMat));
  shadow.scale.set(1.85, 1, 1.65);
  shadow.position.set(0.08, 0.02, 0.05);
  g.add(shadow);

  const oilSpill = tagShared(new THREE.Mesh(cache.oilDecalGeo, cache.oilDecalMat));
  oilSpill.scale.set(0.95, 1, 0.85);
  oilSpill.position.set(0.28, 0.028, 0.96);
  g.add(oilSpill);

  // Multi-plank weathered timber Euro-pallet (real plank gaps + 9 blocks + 3 runners)
  const pallet = new THREE.Group();
  const runnerGeo = new THREE.BoxGeometry(2.36, 0.036, 0.19);
  const blockGeo = new THREE.BoxGeometry(0.22, 0.1, 0.19);
  const plankGeo = new THREE.BoxGeometry(2.36, 0.034, 0.34);

  [-0.92, 0, 0.92].forEach((rz) => {
    const runner = new THREE.Mesh(runnerGeo, cache.palletMat);
    runner.userData.sharedMaterial = true;
    runner.position.set(0, 0.018, rz);
    runner.castShadow = true;
    runner.receiveShadow = true;
    pallet.add(runner);

    [-1.02, 0, 1.02].forEach((bx) => {
      const blk = new THREE.Mesh(blockGeo, cache.palletMat);
      blk.userData.sharedMaterial = true;
      blk.position.set(bx, 0.086, rz);
      blk.castShadow = true;
      blk.receiveShadow = true;
      pallet.add(blk);
    });
  });

  [-0.86, -0.43, 0, 0.43, 0.86].forEach((pz) => {
    const plank = new THREE.Mesh(plankGeo, cache.palletMat);
    plank.userData.sharedMaterial = true;
    plank.position.set(0, 0.153, pz);
    plank.castShadow = true;
    plank.receiveShadow = true;
    pallet.add(plank);
  });
  g.add(pallet);

  const drumSlots: Array<{
    wrapper: THREE.Group;
    fallback: THREE.Group;
    role: 'explosive' | 'weathered';
  }> = [];

  // Two upright 55-gal drums resting flush on top deck planks (y = 0.17)
  const redWrap = new THREE.Group();
  redWrap.position.set(-0.56, 0.17, -0.34);
  redWrap.rotation.y = 0.42;
  redWrap.scale.setScalar(0.95);
  const redDrum = buildSingleSteelDrum(cache, cache.shoulderDrumMats[0]);
  redWrap.add(redDrum);
  g.add(redWrap);
  drumSlots.push({ wrapper: redWrap, fallback: redDrum, role: 'explosive' });

  const hazWrap = new THREE.Group();
  hazWrap.position.set(0.54, 0.17, -0.38);
  hazWrap.rotation.y = -0.85;
  hazWrap.scale.setScalar(0.95);
  const hazDrum = buildSingleSteelDrum(cache, cache.shoulderDrumMats[1]);
  hazWrap.add(hazDrum);
  g.add(hazWrap);
  drumSlots.push({ wrapper: hazWrap, fallback: hazDrum, role: 'weathered' });

  // Horizontal tipped/resting drum on pallet front edge (dynamic realism!)
  const blueWrap = new THREE.Group();
  blueWrap.scale.setScalar(0.9);
  blueWrap.rotation.set(0.14, 0.32, Math.PI * 0.47);
  blueWrap.position.set(0.66, 0.56, 0.58);
  const blueDrum = buildSingleSteelDrum(cache, cache.shoulderDrumMats[2]);
  blueWrap.add(blueDrum);
  g.add(blueWrap);
  drumSlots.push({ wrapper: blueWrap, fallback: blueDrum, role: 'weathered' });

  if (preloadedTemplates) {
    swapDrumSlotsWithTemplates(drumSlots, preloadedTemplates);
  } else if (!skipGlbUpgrade) {
    void getScannedBarrelTemplates().then((tpls) => {
      swapDrumSlotsWithTemplates(drumSlots, tpls);
    });
  }

  // Steel wedge wheel chock stopping the tipped drum from rolling away
  const chock = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.12, 0.36), cache.gunmetalMat);
  chock.userData.sharedMaterial = true;
  chock.position.set(0.08, 0.23, 0.84);
  chock.rotation.y = 0.32;
  g.add(chock);

  // Dark cargo ratchet strap looping across the two upright drums
  const strap = new THREE.Mesh(
    new THREE.BoxGeometry(2.14, 0.06, 0.025),
    cache.rubberBeltMat,
  );
  strap.userData.sharedMaterial = true;
  strap.position.set(-0.01, 0.94, 0.08);
  g.add(strap);

  const buckle = new THREE.Mesh(
    new THREE.BoxGeometry(0.14, 0.09, 0.05),
    cache.galvSteelMat,
  );
  buckle.userData.sharedMaterial = true;
  buckle.position.set(-0.01, 0.94, 0.1);
  g.add(buckle);

  // Real-world industrial Euro-pallet (~1.5m × 1.38m) & 200L steel drums (~0.58m Ø × 0.92m tall)
  g.scale.setScalar(0.64);
  return g;
}

/**
 * AAA Shoulder Industrial Barrel Pallet (upgraded asynchronously with scanned Barrel_01 / barrel_03).
 */
export function buildShoulderBarrelPalletAAA(skipGlbUpgrade = false): THREE.Group {
  return buildShoulderBarrelPalletInternal(skipGlbUpgrade);
}

/**
 * Awaits scanned Poly Haven barrel templates for crisp Dev Mode preview.
 */
export async function buildShoulderBarrelPalletAAAAsync(): Promise<THREE.Group> {
  const tpls = await getScannedBarrelTemplates();
  return buildShoulderBarrelPalletInternal(true, tpls);
}

const sharedAccentRingMats = new Map<number, THREE.MeshStandardMaterial>();
let sharedAccentRingGeo: THREE.TorusGeometry | null = null;

function getAccentRingResources(accentHex: number): {
  geo: THREE.TorusGeometry;
  mat: THREE.MeshStandardMaterial;
} {
  if (!sharedAccentRingGeo) {
    sharedAccentRingGeo = new THREE.TorusGeometry(0.675, 0.022, 8, 28);
    sharedAccentRingGeo.userData.sharedGeometry = true;
  }
  let mat = sharedAccentRingMats.get(accentHex);
  if (!mat) {
    mat = new THREE.MeshStandardMaterial({
      color: accentHex,
      emissive: accentHex,
      emissiveIntensity: 0.22,
      roughness: 0.48,
      metalness: 0.08,
    });
    mat.userData.sharedMaterial = true;
    sharedAccentRingMats.set(accentHex, mat);
  }
  return { geo: sharedAccentRingGeo, mat };
}

/**
 * Populates a 4-tire motorsport stack using the real Poly Haven `old_tyre` 2K PBR GLTF
 * laid dead-horizontal (`rotation.order = 'YXZ'`, `x = -PI/2`) inside the bolted steel cage.
 */
function populateRealTireStack(
  tireGroup: THREE.Group,
  tyreTpl: THREE.Group,
  accentHex: number,
): void {
  while (tireGroup.children.length > 0) {
    tireGroup.remove(tireGroup.children[0]);
  }
  const stackOffsets: Array<[number, number, number, number, boolean]> = [
    [0, 0.03, 0, 0.2, false],
    [0.025, 0.51, -0.02, 1.35, true],
    [-0.02, 0.99, 0.024, 2.55, false],
    [0.018, 1.47, -0.016, 0.85, false],
  ];

  let nextY = 0.03;
  stackOffsets.forEach(([tx, , tz, ry, accented]) => {
    const tire = cloneSharedTemplate(tyreTpl);
    tire.rotation.order = 'YXZ';
    tire.rotation.set(-Math.PI / 2, ry, 0);
    tire.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(tire);
    const center = new THREE.Vector3();
    box.getCenter(center);
    tire.position.set(tx - center.x, nextY - box.min.y, tz - center.z);
    if (accented) {
      const { geo, mat } = getAccentRingResources(accentHex);
      const ring = tagShared(new THREE.Mesh(geo, mat));
      ring.rotation.x = Math.PI / 2;
      ring.position.set(tx, nextY + (box.max.y - box.min.y) * 0.5, tz);
      tireGroup.add(ring);
    }
    tireGroup.add(tire);
    nextY += (box.max.y - box.min.y) * 0.985;
  });
}

function buildTireBarrierStackInternal(
  accentHex: number,
  skipAsyncUpgrade = false,
  preloadedTyreTpl: THREE.Group | null = null,
): THREE.Group {
  const cache = getPropCache();
  const g = new THREE.Group();
  g.name = 'tire_barrier_stack';

  // Contact shadow grounding decal
  const shadow = tagShared(new THREE.Mesh(cache.oilDecalGeo, cache.contactShadowMat));
  shadow.scale.set(0.95, 1, 0.95);
  shadow.position.y = 0.02;
  g.add(shadow);

  // Octagonal bolted steel anchor base plate seated flush on deck/shoulder
  const basePlate = new THREE.Mesh(
    new THREE.CylinderGeometry(0.46, 0.5, 0.05, 8),
    cache.gunmetalMat,
  );
  basePlate.userData.sharedMaterial = true;
  basePlate.position.y = 0.025;
  g.add(basePlate);

  // Central galvanized steel impact anchor pole inside hollow 4-tire stack
  const pole = new THREE.Mesh(
    new THREE.CylinderGeometry(0.11, 0.125, 2.14, 12),
    cache.galvSteelMat,
  );
  pole.userData.sharedMaterial = true;
  pole.position.y = 1.07;
  pole.castShadow = true;
  g.add(pole);

  const tireStackGroup = new THREE.Group();
  tireStackGroup.name = 'tire_barrier_tires';
  g.add(tireStackGroup);

  if (preloadedTyreTpl) {
    populateRealTireStack(tireStackGroup, preloadedTyreTpl, accentHex);
  } else {
    // Immediate synchronous fallback while shared `old_tyre` GLTF finishes caching once
    const accentTireMat = buildAccentTireMaterial(cache, accentHex);
    const stackOffsets: Array<[number, number, number, number, number]> = [
      [0, 0.03, 0, 0.2, 0],
      [0.032, 0.51, -0.024, 1.35, 1],
      [-0.024, 0.99, 0.028, 2.55, 0],
      [0.022, 1.47, -0.018, 0.85, 0],
    ];
    stackOffsets.forEach(([tx, ty, tz, ry, matIdx]) => {
      const tire = tagShared(
        new THREE.Mesh(cache.tireGeo, matIdx === 1 ? accentTireMat : cache.tireMat),
      );
      tire.position.set(tx, ty, tz);
      tire.rotation.y = ry;
      tire.castShadow = true;
      tire.receiveShadow = true;
      tireStackGroup.add(tire);
    });

    if (!skipAsyncUpgrade) {
      void loadOldTyreTemplate(1.36, 1.32).then((tyreTpl) => {
        if (!tyreTpl) return;
        populateRealTireStack(tireStackGroup, tyreTpl, accentHex);
      });
    }
  }

  // Top bolted steel hold-down cap & 4 hex nuts locking the 4-tire stack
  const capFlange = new THREE.Mesh(
    new THREE.CylinderGeometry(0.44, 0.44, 0.045, 12),
    cache.gunmetalMat,
  );
  capFlange.userData.sharedMaterial = true;
  capFlange.position.y = 1.985;
  g.add(capFlange);

  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2;
    const nut = tagShared(new THREE.Mesh(cache.hexNutGeo, cache.galvSteelMat));
    nut.position.set(Math.cos(a) * 0.26, 2.02, Math.sin(a) * 0.26);
    g.add(nut);
  }

  // Heavy vertical rubberized belting straps tying the 4 tires together
  const beltGeo = new THREE.BoxGeometry(0.11, 1.86, 0.045);
  [0, Math.PI * 0.5, Math.PI, Math.PI * 1.5].forEach((a) => {
    const belt = new THREE.Mesh(beltGeo, cache.rubberBeltMat);
    belt.userData.sharedMaterial = true;
    belt.position.set(Math.cos(a) * 0.695, 1.0, Math.sin(a) * 0.695);
    belt.rotation.y = -a + Math.PI * 0.5;
    g.add(belt);
  });

  // Real-world motorsport tire barrier proportions (~0.82m Ø tires × 4 stacked = ~1.22m tall)
  g.scale.setScalar(0.6);
  return g;
}

/**
 * AAA Motorsport Tire Barrier Stack used on track corners (`src/game/track.ts`).
 * Automatically swaps procedural fallback tires with the real Poly Haven `old_tyre` 2K PBR GLTF.
 */
export function buildTireBarrierStackAAA(accentHex: number): THREE.Group {
  return buildTireBarrierStackInternal(accentHex, false, null);
}

/**
 * Async variant awaiting the real Poly Haven `old_tyre` GLTF for instant crisp Dev Mode preview.
 */
export async function buildTireBarrierStackAAAAsync(accentHex: number): Promise<THREE.Group> {
  const tyreTpl = await loadOldTyreTemplate(1.36, 1.32);
  return buildTireBarrierStackInternal(accentHex, true, tyreTpl);
}

interface ConcreteBarrierPbrMats {
  painted: THREE.MeshStandardMaterial | null;
  damaged: THREE.MeshStandardMaterial | null;
}

let barrierPbrPromise: Promise<ConcreteBarrierPbrMats> | null = null;
let barrierVariantCounter = 0;

function loadImageEl(url: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = url;
  });
}

function cropAtlasToTexture(
  img: HTMLImageElement,
  rx: number,
  ry: number,
  rw: number,
  rh: number,
  outW: number,
  outH: number,
  srgb: boolean,
  maxAniso: number,
  repeatX = 1,
): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(outW, outH);
  const sx = Math.floor(img.naturalWidth * rx);
  const sy = Math.floor(img.naturalHeight * ry);
  const sw = Math.max(1, Math.floor(img.naturalWidth * rw));
  const sh = Math.max(1, Math.floor(img.naturalHeight * rh));
  ctx.drawImage(img, sx, sy, sw, sh, 0, 0, outW, outH);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.wrapS = THREE.MirroredRepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.repeat.set(repeatX, 1);
  tex.anisotropy = maxAniso;
  tex.needsUpdate = true;
  return tex;
}

function getConcreteBarrierPbrMats(): Promise<ConcreteBarrierPbrMats> {
  if (!barrierPbrPromise) {
    const maxAniso = getPropCache().maxAniso;
    barrierPbrPromise = Promise.all([
      loadImageEl('/3d/textures/concrete_road_barrier_diff_2k.jpg'),
      loadImageEl('/3d/textures/concrete_road_barrier_nor_gl_2k.jpg'),
      loadImageEl('/3d/textures/concrete_road_barrier_rough_2k.jpg'),
      loadImageEl('/3d/textures/concrete_road_barrier_02_diff_2k.jpg'),
      loadImageEl('/3d/textures/concrete_wall_008_nor_gl_2k.jpg'),
      loadImageEl('/3d/textures/concrete_wall_008_rough_2k.jpg'),
    ]).then(([pDiff, pNor, pRough, dDiff, wNor, wRough]) => {
      let painted: THREE.MeshStandardMaterial | null = null;
      if (pDiff) {
        // Crop clean black-and-white chipped painted concrete slab (avoids atlas UV margin streaks)
        const map = cropAtlasToTexture(pDiff, 0.045, 0.31, 0.32, 0.63, 512, 512, true, maxAniso, 2);
        const normalMap = pNor
          ? cropAtlasToTexture(pNor, 0.045, 0.31, 0.32, 0.63, 512, 512, false, maxAniso, 2)
          : undefined;
        const roughnessMap = pRough
          ? cropAtlasToTexture(pRough, 0.045, 0.31, 0.32, 0.63, 512, 512, false, maxAniso, 2)
          : undefined;
        painted = new THREE.MeshStandardMaterial({
          map,
          normalMap,
          normalScale: new THREE.Vector2(1.05, 1.05),
          roughnessMap,
          roughness: 0.88,
          metalness: 0.04,
        });
        painted.userData.sharedMaterial = true;
      }

      let damaged: THREE.MeshStandardMaterial | null = null;
      if (dDiff) {
        // Crop clean lower weathered slab with real exposed rusty rebar along the bottom edge
        const map = cropAtlasToTexture(dDiff, 0.22, 0.56, 0.6, 0.39, 1024, 512, true, maxAniso, 2);
        const normalMap = wNor
          ? cropAtlasToTexture(wNor, 0.02, 0.02, 0.96, 0.96, 512, 512, false, maxAniso, 2)
          : undefined;
        const roughnessMap = wRough
          ? cropAtlasToTexture(wRough, 0.02, 0.02, 0.96, 0.96, 512, 512, false, maxAniso, 2)
          : undefined;
        damaged = new THREE.MeshStandardMaterial({
          map,
          normalMap,
          normalScale: new THREE.Vector2(0.95, 0.95),
          roughnessMap,
          roughness: 0.92,
          metalness: 0.05,
        });
        damaged.userData.sharedMaterial = true;
      }

      return { painted, damaged };
    });
  }
  return barrierPbrPromise;
}

function buildConcreteBarrierInternal(
  withStrobe: boolean,
  variant: ConcreteBarrierVariant,
  skipAsyncUpgrade: boolean,
  preloadedMats?: ConcreteBarrierPbrMats,
): THREE.Group {
  const cache = getPropCache();
  const g = new THREE.Group();

  // Subtle ambient contact shadow grounding bar
  const shadow = tagShared(new THREE.Mesh(cache.oilDecalGeo, cache.contactShadowMat));
  shadow.scale.set(2.05, 1, 0.85);
  shadow.position.y = 0.02;
  g.add(shadow);

  // Classic F-profile precast Jersey barrier extruded along X
  const shape = new THREE.Shape();
  shape.moveTo(-0.48, 0);
  shape.lineTo(0.48, 0);
  shape.lineTo(0.32, 0.34);
  shape.lineTo(0.18, 1.12);
  shape.lineTo(-0.18, 1.12);
  shape.lineTo(-0.32, 0.34);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 3.36,
    bevelEnabled: true,
    bevelThickness: 0.035,
    bevelSize: 0.03,
    bevelSegments: 2,
  });
  geo.rotateY(Math.PI / 2);
  geo.translate(-1.68, 0, 0);
  // Clean world-normalized UVs along the 3.36m × 1.12m F-profile so cropped PBR slabs never stretch or bleed
  const posAttr = geo.attributes.position;
  const normAttr = geo.attributes.normal;
  const uv = geo.attributes.uv;
  if (uv && posAttr && normAttr) {
    for (let i = 0; i < uv.count; i++) {
      const nx = Math.abs(normAttr.getX(i));
      const ny = Math.abs(normAttr.getY(i));
      const px = posAttr.getX(i);
      const py = posAttr.getY(i);
      const pz = posAttr.getZ(i);
      if (nx > 0.7) {
        // End-cap cross-sections
        uv.setXY(i, (pz + 0.48) / 0.96, THREE.MathUtils.clamp(py / 1.12, 0.02, 0.98));
      } else if (ny > 0.75) {
        // Top concrete ridge
        uv.setXY(i, (px + 1.68) / 3.36, 0.14);
      } else {
        // Main front & back barrier faces (keep bottom edge near v = 0 for exposed rebar & grime)
        uv.setXY(i, (px + 1.68) / 3.36, THREE.MathUtils.clamp(py / 1.12, 0.01, 0.99));
      }
    }
    uv.needsUpdate = true;
  }
  geo.computeVertexNormals();

  const initialMat =
    preloadedMats && (variant === 'damaged' ? preloadedMats.damaged : preloadedMats.painted)
      ? (variant === 'damaged' ? preloadedMats.damaged : preloadedMats.painted)!
      : cache.concreteMat;
  const concrete = new THREE.Mesh(geo, initialMat);
  concrete.userData.sharedMaterial = true;
  concrete.castShadow = true;
  concrete.receiveShadow = true;
  g.add(concrete);

  if (!preloadedMats && !skipAsyncUpgrade) {
    void getConcreteBarrierPbrMats().then((mats) => {
      const target = variant === 'damaged' ? mats.damaged : mats.painted;
      if (target) {
        concrete.material = target;
      }
    });
  }

  // Recessed bottom drainage / forklift scuppers on both sides
  const scupperGeo = new THREE.BoxGeometry(0.44, 0.16, 0.99);
  [-0.95, 0.95].forEach((sx) => {
    const scup = new THREE.Mesh(scupperGeo, cache.darkRecessMat);
    scup.userData.sharedMaterial = true;
    scup.position.set(sx, 0.085, 0);
    g.add(scup);
  });

  // Bolted chamfered steel hazard chevron cap saddle plate
  const capFrame = new THREE.Mesh(
    new THREE.BoxGeometry(3.42, 0.055, 0.44),
    cache.gunmetalMat,
  );
  capFrame.userData.sharedMaterial = true;
  capFrame.position.y = 1.145;
  g.add(capFrame);

  const hazPlate = new THREE.Mesh(
    new THREE.BoxGeometry(3.38, 0.16, 0.4),
    cache.reflectivePlateMat,
  );
  hazPlate.userData.sharedMaterial = true;
  hazPlate.position.y = 1.24;
  hazPlate.castShadow = true;
  g.add(hazPlate);

  // Side-mounted retro-reflective amber cat's-eye highway tabs
  const refGeo = new THREE.BoxGeometry(0.24, 0.09, 0.035);
  [-1.25, 0, 1.25].forEach((rx) => {
    [-0.24, 0.24].forEach((rz) => {
      const ref = new THREE.Mesh(refGeo, cache.amberLensMat);
      ref.userData.sharedMaterial = true;
      ref.position.set(rx, 0.88, rz);
      g.add(ref);
    });
  });

  // Twin forged steel lifting eyes on top deck
  const eyeGeo = new THREE.TorusGeometry(0.065, 0.016, 6, 12, Math.PI);
  [-1.08, 0.42].forEach((lx) => {
    const eye = new THREE.Mesh(eyeGeo, cache.galvSteelMat);
    eye.userData.sharedMaterial = true;
    eye.position.set(lx, 1.315, 0);
    g.add(eye);
  });

  // End-cap steel interlocking pin loops
  const pinGeo = new THREE.CylinderGeometry(0.032, 0.032, 0.56, 8);
  [-1.72, 1.72].forEach((ex) => {
    const pin = new THREE.Mesh(pinGeo, cache.galvSteelMat);
    pin.userData.sharedMaterial = true;
    pin.position.set(ex, 0.54, 0);
    g.add(pin);
  });

  if (withStrobe) {
    const beacon = buildCagedStrobeBeacon(cache, 'amber');
    beacon.position.set(1.25, 1.32, 0);
    beacon.scale.setScalar(1.08);
    g.add(beacon);
  }

  // Authentic highway F-shape concrete barrier proportions (~0.81m thick × 1.11m tall × 3.36m long)
  g.scale.set(1.0, 0.84, 0.84);
  return g;
}

/**
 * AAA Precast Concrete Jersey / Roadblock Barrier.
 * Automatically alternates between the two scanned Poly Haven PBR sets
 * (`concrete_road_barrier` chipped B&W painted & `concrete_road_barrier_02` exposed rebar)
 * unless a specific `variant` is requested.
 */
export function buildConcreteBarrierAAA(
  withStrobe = true,
  variant?: ConcreteBarrierVariant,
  skipAsyncUpgrade = false,
): THREE.Group {
  const chosen: ConcreteBarrierVariant =
    variant ?? (barrierVariantCounter++ % 2 === 0 ? 'painted' : 'damaged');
  return buildConcreteBarrierInternal(withStrobe, chosen, skipAsyncUpgrade);
}

/**
 * Awaits the cropped 2K Poly Haven concrete barrier PBR maps so Dev Mode previews
 * display the finished scanned barrier immediately with all 3D steel hardware & beacon.
 */
export async function buildConcreteBarrierAAAAsync(
  variant: ConcreteBarrierVariant = 'painted',
  withStrobe = true,
): Promise<THREE.Group> {
  const mats = await getConcreteBarrierPbrMats();
  return buildConcreteBarrierInternal(withStrobe, variant, true, mats);
}
