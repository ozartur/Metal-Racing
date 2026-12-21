import * as THREE from 'three';

/**
 * Shared AAA procedural PBR library for authentic real-world highway & motorsport signage:
 * - Compact curved-alignment chevron boards (>>> / <<< with micro-prismatic retro-reflection & recessed LED studs)
 * - Classic MUTCD diamond warning signs (sharp curve left/right, wet road, jump ahead)
 * - European/FIA circular speed limit signs (90 km/h)
 * - FIA/Le Mans vertical braking distance markers (150 / 100 / 50)
 * - Highway edge delineator reflector posts (InstancedMesh-ready)
 *
 * All shared geometries, textures, and materials are cached once and tagged with
 * `userData.sharedGeometry = true` / `userData.sharedMaterial = true`.
 */

export type RoadSignVariant =
  | 'curve_right'
  | 'curve_left'
  | 'wet_road'
  | 'jump_ahead'
  | 'speed_90';

interface SignAssetCache {
  galvPostMat: THREE.MeshStandardMaterial;
  housingBackMat: THREE.MeshStandardMaterial;
  baseFlangeMat: THREE.MeshStandardMaterial;
  ledAmberMat: THREE.MeshBasicMaterial;
  amberVisorLensMat: THREE.MeshPhysicalMaterial;
  chevronRightMat: THREE.MeshStandardMaterial;
  chevronLeftMat: THREE.MeshStandardMaterial;
  warningMats: Record<RoadSignVariant, THREE.MeshStandardMaterial>;
  brakeMats: Record<150 | 100 | 50, THREE.MeshStandardMaterial>;
  // Shared geometries
  chevronBackGeo: THREE.BoxGeometry;
  chevronFaceGeo: THREE.PlaneGeometry;
  chevronRailGeo: THREE.BoxGeometry;
  chevronPostGeo: THREE.BoxGeometry;
  chevronFlangeGeo: THREE.BoxGeometry;
  boltGeo: THREE.CylinderGeometry;
  ledStudGeo: THREE.CylinderGeometry;
  ledBezelGeo: THREE.CylinderGeometry;
  uBoltGeo: THREE.BoxGeometry;
  warnPostGeo: THREE.BoxGeometry;
  warnFlangeGeo: THREE.BoxGeometry;
  warnDiamondBackGeo: THREE.BoxGeometry;
  warnDiamondFaceGeo: THREE.PlaneGeometry;
  warnSubBackGeo: THREE.BoxGeometry;
  warnSubFaceGeo: THREE.PlaneGeometry;
  warnCircleBackGeo: THREE.CylinderGeometry;
  warnCircleFaceGeo: THREE.CircleGeometry;
  visorHoodGeo: THREE.CylinderGeometry;
  visorLensGeo: THREE.SphereGeometry;
  brakeBackGeo: THREE.BoxGeometry;
  brakeFaceGeo: THREE.PlaneGeometry;
  brakePostGeo: THREE.BoxGeometry;
  // Sub-plates
  subPlateMats: Record<'curve' | 'wet' | 'jump' | 'speed', THREE.MeshStandardMaterial>;
  // Instanced delineator resources
  delinPostGeo: THREE.BoxGeometry;
  delinPostMat: THREE.MeshStandardMaterial;
  delinReflGeo: THREE.BoxGeometry;
  delinReflWhiteMat: THREE.MeshStandardMaterial;
  delinReflAmberMat: THREE.MeshStandardMaterial;
}

let cached: SignAssetCache | null = null;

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

function toTex(canvas: HTMLCanvasElement, isSrgb: boolean, aniso = 8): THREE.CanvasTexture {
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = isSrgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.anisotropy = aniso;
  t.needsUpdate = true;
  return t;
}

function tagShared<T extends THREE.Object3D>(obj: T): T {
  obj.userData.sharedGeometry = true;
  obj.userData.sharedMaterial = true;
  return obj;
}

/**
 * Adds realistic micro-prismatic diamond-grade retro-reflective honeycomb sheen,
 * road-spray grime along bottom edge, and fine rain streaks.
 */
function applyPrismaticWeathering(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  seed: number,
  grimeStrength = 0.35,
): void {
  const rng = mulberry32(seed);
  // Subtle micro-prismatic diagonal cross-hatch
  ctx.save();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.045)';
  ctx.lineWidth = 1;
  for (let i = -h; i < w + h; i += 10) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + h, h);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(i + h, 0);
    ctx.lineTo(i, h);
    ctx.stroke();
  }
  ctx.restore();

  // Bottom road-spray grime gradient
  const spray = ctx.createLinearGradient(0, h * 0.65, 0, h);
  spray.addColorStop(0, 'rgba(14, 16, 20, 0)');
  spray.addColorStop(1, `rgba(12, 14, 18, ${grimeStrength})`);
  ctx.fillStyle = spray;
  ctx.fillRect(0, h * 0.65, w, h * 0.35);

  // Subtle vertical rain streaks
  for (let i = 0; i < 24; i++) {
    const sx = rng() * w;
    const len = 30 + rng() * (h * 0.75);
    const rg = ctx.createLinearGradient(sx, 0, sx, len);
    rg.addColorStop(0, 'rgba(10, 12, 16, 0.28)');
    rg.addColorStop(1, 'rgba(10, 12, 16, 0)');
    ctx.fillStyle = rg;
    ctx.fillRect(sx, 0, 1.5 + rng() * 3, len);
  }

  // Minor edge chips & bugs/dust specks
  for (let i = 0; i < 160; i++) {
    const x = rng() * w;
    const y = rng() * h;
    ctx.fillStyle =
      rng() > 0.4
        ? `rgba(16, 18, 22, ${0.12 + rng() * 0.24})`
        : `rgba(148, 163, 184, ${0.08 + rng() * 0.14})`;
    ctx.fillRect(x, y, 2 + rng() * 4, 1 + rng() * 2);
  }
}

function buildChevronBoardMaterial(turnRight: boolean): THREE.MeshStandardMaterial {
  const w = 512;
  const h = 224;
  const [ac, actx] = makeCanvas(w, h);
  const [ec, ectx] = makeCanvas(w, h);
  const [rc, rctx] = makeCanvas(w, h);

  // Deep matte non-glare road-black aluminum face
  actx.fillStyle = '#111419';
  actx.fillRect(0, 0, w, h);
  ectx.fillStyle = '#000000';
  ectx.fillRect(0, 0, w, h);
  rctx.fillStyle = '#b8b8b8'; // matte black background
  rctx.fillRect(0, 0, w, h);

  // Thin weathered safety-amber outer border
  actx.strokeStyle = '#d99e08';
  actx.lineWidth = 10;
  actx.strokeRect(10, 10, w - 20, h - 20);
  ectx.strokeStyle = '#382602';
  ectx.lineWidth = 8;
  ectx.strokeRect(10, 10, w - 20, h - 20);
  rctx.strokeStyle = '#484848';
  rctx.lineWidth = 10;
  rctx.strokeRect(10, 10, w - 20, h - 20);

  // Crisp triple highway chevrons pointing STRICTLY in turn direction
  const dir = turnRight ? 1 : -1;
  const drawChevrons = (ctx: CanvasRenderingContext2D, color: string) => {
    ctx.fillStyle = color;
    const centers = [120, 256, 392];
    centers.forEach((cx) => {
      const tipX = cx + dir * 48;
      const tailX = cx - dir * 32;
      const innerTipX = cx + dir * 10;
      const midTop = 36;
      const midBot = h - 36;
      const cy = h * 0.5;
      ctx.beginPath();
      ctx.moveTo(tailX, midTop);
      ctx.lineTo(tailX + dir * 38, midTop);
      ctx.lineTo(tipX, cy);
      ctx.lineTo(tailX + dir * 38, midBot);
      ctx.lineTo(tailX, midBot);
      ctx.lineTo(innerTipX, cy);
      ctx.closePath();
      ctx.fill();
    });
  };

  drawChevrons(actx, '#f2b20a');
  drawChevrons(ectx, '#6e4e06'); // restrained retro-reflective night luminance (zero neon wash!)
  drawChevrons(rctx, '#3a3a3a'); // reflective glossy micro-prismatic arrow film

  // Corner mounting rivet heads
  [
    [28, 28],
    [w - 28, 28],
    [28, h - 28],
    [w - 28, h - 28],
  ].forEach(([rx, ry]) => {
    actx.fillStyle = '#4b5563';
    actx.beginPath();
    actx.arc(rx, ry, 5, 0, Math.PI * 2);
    actx.fill();
  });

  applyPrismaticWeathering(actx, w, h, turnRight ? 1041 : 2083, 0.34);

  return new THREE.MeshStandardMaterial({
    map: toTex(ac, true),
    emissive: new THREE.Color(0xffffff),
    emissiveMap: toTex(ec, true),
    emissiveIntensity: 0.72,
    roughnessMap: toTex(rc, false),
    roughness: 0.55,
    metalness: 0.18,
  });
}

function buildDiamondWarningMaterial(variant: Exclude<RoadSignVariant, 'speed_90'>): THREE.MeshStandardMaterial {
  const s = 256;
  const [ac, actx] = makeCanvas(s, s);
  const [ec, ectx] = makeCanvas(s, s);

  // Classic MUTCD retro-reflective highway amber-yellow
  actx.fillStyle = '#e6a80a';
  actx.fillRect(0, 0, s, s);
  ectx.fillStyle = '#523805';
  ectx.fillRect(0, 0, s, s);

  // Crisp inner black diamond border
  actx.strokeStyle = '#111317';
  actx.lineWidth = 14;
  actx.strokeRect(18, 18, s - 36, s - 36);
  ectx.strokeStyle = '#000000';
  ectx.lineWidth = 16;
  ectx.strokeRect(18, 18, s - 36, s - 36);

  // Rotate canvas +45° CW so artwork cancels the mesh's +45° CCW rotation and stands 100% upright
  const drawIcon = (ctx: CanvasRenderingContext2D) => {
    ctx.save();
    ctx.translate(s / 2, s / 2);
    ctx.rotate(Math.PI / 4);
    ctx.fillStyle = '#101216';
    ctx.strokeStyle = '#101216';
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    if (variant === 'curve_right' || variant === 'curve_left') {
      const dir = variant === 'curve_right' ? 1 : -1;
      ctx.lineWidth = 22;
      ctx.beginPath();
      ctx.moveTo(-dir * 18, 56);
      ctx.lineTo(-dir * 18, 4);
      ctx.quadraticCurveTo(-dir * 18, -32, dir * 24, -32);
      ctx.stroke();
      // Arrowhead
      ctx.beginPath();
      ctx.moveTo(dir * 52, -32);
      ctx.lineTo(dir * 14, -60);
      ctx.lineTo(dir * 14, -4);
      ctx.closePath();
      ctx.fill();
    } else if (variant === 'wet_road') {
      // Simplified car silhouette over wavy skid tracks
      ctx.fillRect(-34, -34, 68, 22);
      ctx.beginPath();
      ctx.moveTo(-22, -34);
      ctx.lineTo(-12, -52);
      ctx.lineTo(14, -52);
      ctx.lineTo(24, -34);
      ctx.closePath();
      ctx.fill();
      ctx.lineWidth = 8;
      [-20, 18].forEach((ox) => {
        ctx.beginPath();
        ctx.moveTo(ox, -6);
        ctx.bezierCurveTo(ox - 16, 10, ox + 16, 26, ox - 8, 48);
        ctx.stroke();
      });
    } else {
      // Steep ramp / jump ahead silhouette
      ctx.beginPath();
      ctx.moveTo(-58, 36);
      ctx.lineTo(28, 36);
      ctx.lineTo(28, -20);
      ctx.closePath();
      ctx.fill();
      // Arcing car indicator over ramp crest
      ctx.lineWidth = 8;
      ctx.setLineDash([12, 10]);
      ctx.beginPath();
      ctx.moveTo(-4, -18);
      ctx.quadraticCurveTo(32, -56, 62, -16);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    ctx.restore();
  };

  drawIcon(actx);
  drawIcon(ectx);

  const seed =
    variant === 'curve_right' ? 301 : variant === 'curve_left' ? 401 : variant === 'wet_road' ? 501 : 601;
  applyPrismaticWeathering(actx, s, s, seed, 0.25);

  return new THREE.MeshStandardMaterial({
    map: toTex(ac, true),
    emissive: new THREE.Color(0xffffff),
    emissiveMap: toTex(ec, true),
    emissiveIntensity: 0.58,
    roughness: 0.42,
    metalness: 0.16,
  });
}

function buildSpeed90Material(): THREE.MeshStandardMaterial {
  const s = 256;
  const [ac, actx] = makeCanvas(s, s);
  const [ec, ectx] = makeCanvas(s, s);

  actx.fillStyle = '#dfe4ea';
  actx.fillRect(0, 0, s, s);
  ectx.fillStyle = '#383d46';
  ectx.fillRect(0, 0, s, s);

  // Classic European/FIA red outer ring
  actx.strokeStyle = '#c41e24';
  actx.lineWidth = 28;
  actx.beginPath();
  actx.arc(s / 2, s / 2, s * 0.42, 0, Math.PI * 2);
  actx.stroke();

  ectx.strokeStyle = '#5c1012';
  ectx.lineWidth = 28;
  ectx.beginPath();
  ectx.arc(s / 2, s / 2, s * 0.42, 0, Math.PI * 2);
  ectx.stroke();

  actx.fillStyle = '#111317';
  actx.font = '800 104px sans-serif';
  actx.textAlign = 'center';
  actx.textBaseline = 'middle';
  actx.fillText('90', s / 2, s / 2 + 6);

  ectx.fillStyle = '#000000';
  ectx.font = '800 104px sans-serif';
  ectx.textAlign = 'center';
  ectx.textBaseline = 'middle';
  ectx.fillText('90', s / 2, s / 2 + 6);

  applyPrismaticWeathering(actx, s, s, 909, 0.22);

  return new THREE.MeshStandardMaterial({
    map: toTex(ac, true),
    emissive: new THREE.Color(0xffffff),
    emissiveMap: toTex(ec, true),
    emissiveIntensity: 0.48,
    roughness: 0.38,
    metalness: 0.14,
  });
}

function buildSubPlateMaterial(text: string, amber: boolean): THREE.MeshStandardMaterial {
  const w = 256;
  const h = 96;
  const [ac, actx] = makeCanvas(w, h);
  const [ec, ectx] = makeCanvas(w, h);

  actx.fillStyle = amber ? '#e6a80a' : '#dfe4ea';
  actx.fillRect(0, 0, w, h);
  ectx.fillStyle = amber ? '#483204' : '#2e333c';
  ectx.fillRect(0, 0, w, h);

  actx.strokeStyle = '#111317';
  actx.lineWidth = 8;
  actx.strokeRect(8, 8, w - 16, h - 16);
  ectx.strokeStyle = '#000000';
  ectx.lineWidth = 10;
  ectx.strokeRect(8, 8, w - 16, h - 16);

  actx.fillStyle = '#111317';
  actx.font = '800 32px sans-serif';
  actx.textAlign = 'center';
  actx.textBaseline = 'middle';
  actx.fillText(text, w / 2, h / 2 + 2);

  applyPrismaticWeathering(actx, w, h, text.length * 131, 0.26);

  return new THREE.MeshStandardMaterial({
    map: toTex(ac, true),
    emissive: new THREE.Color(0xffffff),
    emissiveMap: toTex(ec, true),
    emissiveIntensity: 0.46,
    roughness: 0.42,
    metalness: 0.15,
  });
}

function buildBrakingMarkerMaterial(dist: 150 | 100 | 50): THREE.MeshStandardMaterial {
  const w = 256;
  const h = 384;
  const [ac, actx] = makeCanvas(w, h);
  const [ec, ectx] = makeCanvas(w, h);

  // Authentic FIA/Le Mans vertical countdown board
  actx.fillStyle = '#101318';
  actx.fillRect(0, 0, w, h);
  ectx.fillStyle = '#000000';
  ectx.fillRect(0, 0, w, h);

  actx.strokeStyle = '#e2e8f0';
  actx.lineWidth = 10;
  actx.strokeRect(10, 10, w - 20, h - 20);
  ectx.strokeStyle = '#383d46';
  ectx.lineWidth = 8;
  ectx.strokeRect(10, 10, w - 20, h - 20);

  // Bold distance numeral
  actx.fillStyle = '#f1f5f9';
  actx.font = '900 108px sans-serif';
  actx.textAlign = 'center';
  actx.textBaseline = 'middle';
  actx.fillText(String(dist), w / 2, 134);

  ectx.fillStyle = '#606875';
  ectx.font = '900 108px sans-serif';
  ectx.textAlign = 'center';
  ectx.textBaseline = 'middle';
  ectx.fillText(String(dist), w / 2, 134);

  // Bottom horizontal red/white marker bars (3 bars = 150m, 2 bars = 100m, 1 bar = 50m!)
  const bars = dist === 150 ? 3 : dist === 100 ? 2 : 1;
  const barColor = dist === 50 ? '#dc2626' : '#e2e8f0';
  const barGlow = dist === 50 ? '#6e1414' : '#4a505c';
  for (let b = 0; b < bars; b++) {
    const by = 228 + b * 44;
    actx.fillStyle = barColor;
    actx.fillRect(36, by, w - 72, 26);
    ectx.fillStyle = barGlow;
    ectx.fillRect(36, by, w - 72, 26);
  }

  applyPrismaticWeathering(actx, w, h, dist * 7, 0.32);

  return new THREE.MeshStandardMaterial({
    map: toTex(ac, true),
    emissive: new THREE.Color(0xffffff),
    emissiveMap: toTex(ec, true),
    emissiveIntensity: 0.65,
    roughness: 0.4,
    metalness: 0.16,
  });
}

function getSignCache(): SignAssetCache {
  if (cached) return cached;

  cached = {
    galvPostMat: new THREE.MeshStandardMaterial({
      color: 0x6c7582,
      roughness: 0.46,
      metalness: 0.82,
    }),
    housingBackMat: new THREE.MeshStandardMaterial({
      color: 0x1e242c,
      roughness: 0.56,
      metalness: 0.62,
    }),
    baseFlangeMat: new THREE.MeshStandardMaterial({
      color: 0x181c22,
      roughness: 0.68,
      metalness: 0.72,
      side: THREE.DoubleSide,
    }),
    ledAmberMat: new THREE.MeshBasicMaterial({ color: 0xffbe3b }),
    amberVisorLensMat: new THREE.MeshPhysicalMaterial({
      color: 0xf59e0b,
      emissive: 0xb45309,
      emissiveIntensity: 1.25,
      roughness: 0.18,
      metalness: 0.0,
      clearcoat: 1.0,
    }),
    chevronRightMat: buildChevronBoardMaterial(true),
    chevronLeftMat: buildChevronBoardMaterial(false),
    warningMats: {
      curve_right: buildDiamondWarningMaterial('curve_right'),
      curve_left: buildDiamondWarningMaterial('curve_left'),
      wet_road: buildDiamondWarningMaterial('wet_road'),
      jump_ahead: buildDiamondWarningMaterial('jump_ahead'),
      speed_90: buildSpeed90Material(),
    },
    brakeMats: {
      150: buildBrakingMarkerMaterial(150),
      100: buildBrakingMarkerMaterial(100),
      50: buildBrakingMarkerMaterial(50),
    },
    subPlateMats: {
      curve: buildSubPlateMaterial('SHARP CURVE', true),
      wet: buildSubPlateMaterial('WET ROAD', true),
      jump: buildSubPlateMaterial('JUMP AHEAD', true),
      speed: buildSubPlateMaterial('MAX KM/H', false),
    },
    chevronBackGeo: new THREE.BoxGeometry(2.04, 0.92, 0.075),
    chevronFaceGeo: new THREE.PlaneGeometry(1.96, 0.85),
    chevronRailGeo: new THREE.BoxGeometry(1.92, 0.065, 0.05),
    chevronPostGeo: new THREE.BoxGeometry(0.085, 2.02, 0.085),
    chevronFlangeGeo: new THREE.BoxGeometry(0.28, 0.045, 0.28),
    boltGeo: new THREE.CylinderGeometry(0.02, 0.02, 0.04, 6),
    ledStudGeo: new THREE.CylinderGeometry(0.018, 0.018, 0.024, 8),
    ledBezelGeo: new THREE.CylinderGeometry(0.032, 0.036, 0.022, 8),
    uBoltGeo: new THREE.BoxGeometry(0.115, 0.085, 0.11),
    warnPostGeo: new THREE.BoxGeometry(0.085, 2.68, 0.085),
    warnFlangeGeo: new THREE.BoxGeometry(0.32, 0.05, 0.32),
    warnDiamondBackGeo: new THREE.BoxGeometry(0.98, 0.98, 0.055),
    warnDiamondFaceGeo: new THREE.PlaneGeometry(0.94, 0.94),
    warnSubBackGeo: new THREE.BoxGeometry(0.98, 0.36, 0.05),
    warnSubFaceGeo: new THREE.PlaneGeometry(0.94, 0.33),
    warnCircleBackGeo: new THREE.CylinderGeometry(0.5, 0.5, 0.055, 28),
    warnCircleFaceGeo: new THREE.CircleGeometry(0.48, 28),
    visorHoodGeo: new THREE.CylinderGeometry(0.118, 0.118, 0.18, 12, 1, true, -Math.PI / 2, Math.PI),
    visorLensGeo: new THREE.SphereGeometry(0.085, 10, 8),
    brakeBackGeo: new THREE.BoxGeometry(0.84, 1.24, 0.06),
    brakeFaceGeo: new THREE.PlaneGeometry(0.79, 1.18),
    brakePostGeo: new THREE.BoxGeometry(0.065, 1.56, 0.065),
    delinPostGeo: new THREE.BoxGeometry(0.11, 1.12, 0.045),
    delinPostMat: new THREE.MeshStandardMaterial({
      color: 0x20242b,
      roughness: 0.72,
      metalness: 0.25,
    }),
    delinReflGeo: new THREE.BoxGeometry(0.085, 0.2, 0.052),
    delinReflWhiteMat: new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      emissive: 0x94a3b8,
      emissiveIntensity: 0.65,
      roughness: 0.28,
      metalness: 0.22,
    }),
    delinReflAmberMat: new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      emissive: 0xc27803,
      emissiveIntensity: 0.75,
      roughness: 0.28,
      metalness: 0.22,
    }),
  };

  // Orient LED studs/bezels along +Z
  cached.ledStudGeo.rotateX(Math.PI / 2);
  cached.ledBezelGeo.rotateX(Math.PI / 2);
  cached.warnCircleBackGeo.rotateX(Math.PI / 2);

  return cached;
}

/**
 * Compact, realistic highway/FIA curve alignment chevron board (`>>>` or `<<<`).
 * Pivot at bottom-center (y = 0); front face looks toward +Z.
 */
export function buildCurveChevronSignAAA(turnRight: boolean): THREE.Group {
  const c = getSignCache();
  const g = new THREE.Group();

  // Twin galvanized breakaway posts + cast-iron base flanges with anchor bolts
  [-0.64, 0.64].forEach((px) => {
    const post = tagShared(new THREE.Mesh(c.chevronPostGeo, c.galvPostMat));
    post.position.set(px, 1.01, -0.055);
    post.castShadow = true;

    const flange = tagShared(new THREE.Mesh(c.chevronFlangeGeo, c.baseFlangeMat));
    flange.position.set(px, 0.022, -0.055);

    g.add(post, flange);

    [
      [-0.095, -0.095],
      [0.095, -0.095],
      [-0.095, 0.095],
      [0.095, 0.095],
    ].forEach(([bx, bz]) => {
      const bolt = tagShared(new THREE.Mesh(c.boltGeo, c.galvPostMat));
      bolt.position.set(px + bx, 0.05, -0.055 + bz);
      g.add(bolt);
    });

    // U-bolt brackets gripping posts to rear stiffener rails
    [1.46, 1.94].forEach((ry) => {
      const clamp = tagShared(new THREE.Mesh(c.uBoltGeo, c.baseFlangeMat));
      clamp.position.set(px, ry, -0.055);
      g.add(clamp);
    });
  });

  // Rear galvanized C-channel horizontal stiffening rails
  [1.46, 1.94].forEach((ry) => {
    const rail = tagShared(new THREE.Mesh(c.chevronRailGeo, c.galvPostMat));
    rail.position.set(0, ry, -0.032);
    g.add(rail);
  });

  // Anodized bent-aluminum sign backing pan
  const pan = tagShared(new THREE.Mesh(c.chevronBackGeo, c.housingBackMat));
  pan.position.set(0, 1.7, 0.02);
  pan.castShadow = true;
  pan.receiveShadow = true;
  g.add(pan);

  // Retro-reflective black/amber chevron front plate
  const face = tagShared(
    new THREE.Mesh(c.chevronFaceGeo, turnRight ? c.chevronRightMat : c.chevronLeftMat),
  );
  face.position.set(0, 1.7, 0.062);
  g.add(face);

  // Subtle recessed micro-LED studs lining the outer chevron apexes (authentic night roadwork realism!)
  const dir = turnRight ? 1 : -1;
  [-0.53, 0, 0.53].forEach((cx) => {
    [
      [cx + dir * 0.14, 1.7],
      [cx + dir * 0.02, 1.88],
      [cx + dir * 0.02, 1.52],
    ].forEach(([lx, ly]) => {
      const bezel = tagShared(new THREE.Mesh(c.ledBezelGeo, c.baseFlangeMat));
      bezel.position.set(lx, ly, 0.066);
      const diode = tagShared(new THREE.Mesh(c.ledStudGeo, c.ledAmberMat));
      diode.position.set(lx, ly, 0.073);
      g.add(bezel, diode);
    });
  });

  return g;
}

/**
 * Real-life MUTCD diamond warning or FIA circular speed limit sign.
 * Pivot at bottom-center (y = 0); front face looks toward +Z.
 */
export function buildRoadsideWarningSignAAA(variant: RoadSignVariant): THREE.Group {
  const c = getSignCache();
  const g = new THREE.Group();

  // Single galvanized breakaway post + bolted base anchor plate
  const post = tagShared(new THREE.Mesh(c.warnPostGeo, c.galvPostMat));
  post.position.set(0, 1.34, -0.048);
  post.castShadow = true;

  const flange = tagShared(new THREE.Mesh(c.warnFlangeGeo, c.baseFlangeMat));
  flange.position.set(0, 0.025, -0.048);
  g.add(post, flange);

  [
    [-0.11, -0.11],
    [0.11, -0.11],
    [-0.11, 0.11],
    [0.11, 0.11],
  ].forEach(([bx, bz]) => {
    const bolt = tagShared(new THREE.Mesh(c.boltGeo, c.galvPostMat));
    bolt.position.set(bx, 0.055, -0.048 + bz);
    g.add(bolt);
  });

  if (variant === 'speed_90') {
    const back = tagShared(new THREE.Mesh(c.warnCircleBackGeo, c.housingBackMat));
    back.position.set(0, 2.38, 0.015);
    back.castShadow = true;
    const face = tagShared(new THREE.Mesh(c.warnCircleFaceGeo, c.warningMats.speed_90));
    face.position.set(0, 2.38, 0.047);
    g.add(back, face);
  } else {
    const back = tagShared(new THREE.Mesh(c.warnDiamondBackGeo, c.housingBackMat));
    back.position.set(0, 2.42, 0.015);
    back.rotation.z = Math.PI / 4;
    back.castShadow = true;
    const face = tagShared(new THREE.Mesh(c.warnDiamondFaceGeo, c.warningMats[variant]));
    face.position.set(0, 2.42, 0.047);
    face.rotation.z = Math.PI / 4;
    g.add(back, face);
  }

  // Lower rectangular auxiliary sub-plate
  const subKey =
    variant === 'wet_road'
      ? 'wet'
      : variant === 'jump_ahead'
      ? 'jump'
      : variant === 'speed_90'
      ? 'speed'
      : 'curve';
  const subY = variant === 'speed_90' ? 1.62 : 1.48;
  const subBack = tagShared(new THREE.Mesh(c.warnSubBackGeo, c.housingBackMat));
  subBack.position.set(0, subY, 0.015);
  subBack.castShadow = true;
  const subFace = tagShared(new THREE.Mesh(c.warnSubFaceGeo, c.subPlateMats[subKey]));
  subFace.position.set(0, subY, 0.044);
  g.add(subBack, subFace);

  // Rear mounting clamps
  [subY, 2.36].forEach((cy) => {
    const clamp = tagShared(new THREE.Mesh(c.uBoltGeo, c.baseFlangeMat));
    clamp.position.set(0, cy, -0.042);
    g.add(clamp);
  });

  // Hooded industrial amber warning blinker atop hazard signs (no bare glowing sphere!)
  if (variant !== 'speed_90') {
    const topY = 3.24;
    const poleExt = tagShared(new THREE.Mesh(c.uBoltGeo, c.galvPostMat));
    poleExt.scale.set(0.55, 2.0, 0.55);
    poleExt.position.set(0, topY - 0.08, -0.048);

    const visor = tagShared(new THREE.Mesh(c.visorHoodGeo, c.baseFlangeMat));
    visor.rotation.x = -Math.PI / 2;
    visor.position.set(0, topY + 0.005, 0.045);

    const lens = tagShared(new THREE.Mesh(c.visorLensGeo, c.amberVisorLensMat));
    lens.position.set(0, topY, 0.015);
    lens.scale.set(1, 1, 0.65);

    g.add(poleExt, visor, lens);
  }

  return g;
}

/**
 * Authentic FIA / Le Mans vertical braking marker countdown board (150 / 100 / 50).
 * Pivot at bottom-center (y = 0); front face looks toward +Z.
 */
export function buildBrakingMarkerSignAAA(dist: 150 | 100 | 50): THREE.Group {
  const c = getSignCache();
  const g = new THREE.Group();

  [-0.28, 0.28].forEach((px) => {
    const post = tagShared(new THREE.Mesh(c.brakePostGeo, c.galvPostMat));
    post.position.set(px, 0.78, -0.04);
    post.castShadow = true;
    const flange = tagShared(new THREE.Mesh(c.chevronFlangeGeo, c.baseFlangeMat));
    flange.scale.set(0.75, 0.9, 0.75);
    flange.position.set(px, 0.02, -0.04);
    g.add(post, flange);
  });

  const pan = tagShared(new THREE.Mesh(c.brakeBackGeo, c.housingBackMat));
  pan.position.set(0, 1.12, 0.015);
  pan.castShadow = true;

  const face = tagShared(new THREE.Mesh(c.brakeFaceGeo, c.brakeMats[dist]));
  face.position.set(0, 1.12, 0.049);

  g.add(pan, face);
  return g;
}

/**
 * Returns shared InstancedMesh-ready geometries & materials for real-life
 * roadside retro-reflective delineator marker posts.
 */
export function getDelineatorResources() {
  const c = getSignCache();
  return {
    postGeo: c.delinPostGeo,
    postMat: c.delinPostMat,
    reflGeo: c.delinReflGeo,
    reflWhiteMat: c.delinReflWhiteMat,
    reflAmberMat: c.delinReflAmberMat,
  };
}
