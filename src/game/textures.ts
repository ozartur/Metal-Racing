import * as THREE from 'three';

export interface ProceduralTextures {
  trackRoad: THREE.CanvasTexture;
  trackRoadDay: THREE.CanvasTexture;
  trackRoadBump: THREE.CanvasTexture;
  trackRoadRoughness: THREE.CanvasTexture;
  curbStripe: THREE.CanvasTexture;
  hazardStripe: THREE.CanvasTexture;
  barrierSide: THREE.CanvasTexture;
  barrierBump: THREE.CanvasTexture;
  barrierRoughness: THREE.CanvasTexture;
  metalPanel: THREE.CanvasTexture;
  metalBump: THREE.CanvasTexture;
  ventGrate: THREE.CanvasTexture;
  rampDeck: THREE.CanvasTexture;
  cornerSign: THREE.CanvasTexture;
  terrainGrit: THREE.CanvasTexture;
  terrainBump: THREE.CanvasTexture;
  checkeredFinish: THREE.CanvasTexture;
  boostChevron: THREE.CanvasTexture;
  repulsorPad: THREE.CanvasTexture;
  scoreboardBanner: THREE.CanvasTexture;
  skyDome: THREE.CanvasTexture;
  skyDomeDay: THREE.CanvasTexture;
  skyDomeDusk: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  particleSoft: THREE.CanvasTexture;
  crackedDeck: THREE.CanvasTexture;
  crackedDeckEmissive: THREE.CanvasTexture;
  dispose: () => void;
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')!];
}

export function createProceduralTextures(maxAnisotropy: number): ProceduralTextures {
  // 1. Dark Rain-Slicked Wet Asphalt (1024x1024) + Puddle Roughness Map + Micro-Grain Bump Map
  const [roadCanvas, rCtx] = makeCanvas(1024, 1024);
  const [roadBumpCanvas, rbCtx] = makeCanvas(1024, 1024);
  const [roadRoughCanvas, rrCtx] = makeCanvas(1024, 1024);

  // Deep charcoal wet asphalt base (NOT washed-out grey!)
  rCtx.fillStyle = '#11151d';
  rCtx.fillRect(0, 0, 1024, 1024);
  rbCtx.fillStyle = '#808080';
  rbCtx.fillRect(0, 0, 1024, 1024);
  // Damp-rough base (~0.62) so puddles (~0.04-0.12) pop like liquid glass
  rrCtx.fillStyle = '#a8a8a8';
  rrCtx.fillRect(0, 0, 1024, 1024);

  // Drier rough patches on shoulders & between wheel tracks (wrapped vertically for seamless tiling)
  for (let i = 0; i < 42; i++) {
    const px = ((i * 197) % 1024);
    const py = ((i * 293) % 1024);
    const rx = 65 + (i % 5) * 32;
    const ry = 95 + (i % 4) * 55;
    const rot = (i % 6) * 0.25;
    for (const oy of [-1024, 0, 1024]) {
      const cy = py + oy;
      if (cy + ry < -20 || cy - ry > 1044) continue;
      const dryGrad = rrCtx.createRadialGradient(px, cy, 8, px, cy, Math.max(rx, ry));
      dryGrad.addColorStop(0.0, 'rgba(232, 232, 232, 0.72)');
      dryGrad.addColorStop(1.0, 'rgba(168, 168, 168, 0.0)');
      rrCtx.fillStyle = dryGrad;
      rrCtx.beginPath();
      rrCtx.ellipse(px, cy, rx, ry, rot, 0, Math.PI * 2);
      rrCtx.fill();
    }
  }

  // Dense mineral asphalt aggregate + micro-bump grain
  for (let i = 0; i < 36000; i++) {
    const x = (Math.sin(i * 12.9898) * 43758.5453) % 1;
    const y = (Math.sin(i * 78.233) * 43758.5453) % 1;
    const ux = Math.abs(x) * 1024;
    const uy = Math.abs(y) * 1024;
    const s = i % 5 === 0 ? 2 : 1;
    const shade = 12 + Math.floor(Math.abs(Math.sin(i * 3.17)) * 34);
    rCtx.fillStyle = `rgb(${shade}, ${shade + 2}, ${shade + 6})`;
    rCtx.fillRect(ux, uy, s, s);

    const b = 96 + Math.floor(Math.abs(Math.cos(i * 2.71)) * 88);
    rbCtx.fillStyle = `rgb(${b},${b},${b})`;
    rbCtx.fillRect(ux, uy, s, s);
  }

  // Darkened wet racing grooves & slick wheel ruts (mirror sheen streaks!)
  const grooves = [196, 310, 714, 828];
  for (const gx of grooves) {
    const aGrad = rCtx.createLinearGradient(gx - 54, 0, gx + 54, 0);
    aGrad.addColorStop(0.0, 'rgba(5, 7, 12, 0.0)');
    aGrad.addColorStop(0.5, 'rgba(4, 6, 10, 0.56)');
    aGrad.addColorStop(1.0, 'rgba(5, 7, 12, 0.0)');
    rCtx.fillStyle = aGrad;
    rCtx.fillRect(gx - 54, 0, 108, 1024);

    const rGrad = rrCtx.createLinearGradient(gx - 48, 0, gx + 48, 0);
    rGrad.addColorStop(0.0, 'rgba(20, 20, 20, 0.0)');
    rGrad.addColorStop(0.5, 'rgba(18, 18, 18, 0.88)');
    rGrad.addColorStop(1.0, 'rgba(20, 20, 20, 0.0)');
    rrCtx.fillStyle = rGrad;
    rrCtx.fillRect(gx - 48, 0, 96, 1024);
  }

  // Mirror-smooth organic rain puddles (near-zero roughness + flatter bump inside puddle!)
  const puddles = [
    { x: 185, y: 170, rx: 120, ry: 210 },
    { x: 520, y: 310, rx: 145, ry: 195 },
    { x: 830, y: 460, rx: 115, ry: 220 },
    { x: 245, y: 690, rx: 135, ry: 205 },
    { x: 740, y: 830, rx: 130, ry: 180 },
    { x: 470, y: 920, rx: 125, ry: 140 },
    { x: 110, y: 440, rx: 85, ry: 155 },
    { x: 910, y: 180, rx: 88, ry: 160 },
  ];
  for (const pd of puddles) {
    const rMax = Math.max(pd.rx, pd.ry);
    const sxScale = pd.rx / rMax;
    const syScale = pd.ry / rMax;
    // Wrap vertically so puddles crossing y=0/1024 never produce a sharp rectangular seam
    for (const oy of [-1024, 0, 1024]) {
      const py = pd.y + oy;
      if (py + pd.ry < -10 || py - pd.ry > 1034) continue;

      // Slightly darker wet tint
      const dg = rCtx.createRadialGradient(pd.x, py, 12, pd.x, py, rMax);
      dg.addColorStop(0.0, 'rgba(4, 7, 13, 0.42)');
      dg.addColorStop(0.65, 'rgba(6, 10, 18, 0.18)');
      dg.addColorStop(1.0, 'rgba(6, 10, 18, 0.0)');
      rCtx.save();
      rCtx.translate(pd.x, py);
      rCtx.scale(sxScale, syScale);
      rCtx.fillStyle = dg;
      rCtx.beginPath();
      rCtx.arc(0, 0, rMax, 0, Math.PI * 2);
      rCtx.fill();
      rCtx.restore();

      // Near-black mirror roughness inside puddle
      const rg = rrCtx.createRadialGradient(pd.x, py, 10, pd.x, py, rMax);
      rg.addColorStop(0.0, 'rgba(8, 8, 8, 0.96)');
      rg.addColorStop(0.55, 'rgba(22, 22, 22, 0.86)');
      rg.addColorStop(0.82, 'rgba(68, 68, 68, 0.42)');
      rg.addColorStop(1.0, 'rgba(120, 120, 120, 0.0)');
      rrCtx.save();
      rrCtx.translate(pd.x, py);
      rrCtx.scale(sxScale, syScale);
      rrCtx.fillStyle = rg;
      rrCtx.beginPath();
      rrCtx.arc(0, 0, rMax, 0, Math.PI * 2);
      rrCtx.fill();
      rrCtx.restore();

      // Smooth water surface inside puddle (neutralizes grain bump)
      const bg = rbCtx.createRadialGradient(pd.x, py, 10, pd.x, py, rMax);
      bg.addColorStop(0.0, 'rgba(128, 128, 128, 0.95)');
      bg.addColorStop(0.75, 'rgba(128, 128, 128, 0.55)');
      bg.addColorStop(1.0, 'rgba(128, 128, 128, 0.0)');
      rbCtx.save();
      rbCtx.translate(pd.x, py);
      rbCtx.scale(sxScale, syScale);
      rbCtx.fillStyle = bg;
      rbCtx.beginPath();
      rbCtx.arc(0, 0, rMax, 0, Math.PI * 2);
      rbCtx.fill();
      rbCtx.restore();
    }
  }

  // Subtle soft tar-sealed cracks (no hard full-width horizontal expansion rectangles)
  for (let y = 128; y < 1024; y += 256) {
    const jGradA = rCtx.createLinearGradient(0, y - 4, 0, y + 4);
    jGradA.addColorStop(0.0, 'rgba(4, 6, 10, 0.0)');
    jGradA.addColorStop(0.5, 'rgba(4, 6, 10, 0.22)');
    jGradA.addColorStop(1.0, 'rgba(4, 6, 10, 0.0)');
    rCtx.fillStyle = jGradA;
    rCtx.fillRect(0, y - 4, 1024, 8);

    const jGradB = rbCtx.createLinearGradient(0, y - 4, 0, y + 4);
    jGradB.addColorStop(0.0, 'rgba(128, 128, 128, 0.0)');
    jGradB.addColorStop(0.5, 'rgba(64, 64, 64, 0.35)');
    jGradB.addColorStop(1.0, 'rgba(128, 128, 128, 0.0)');
    rbCtx.fillStyle = jGradB;
    rbCtx.fillRect(0, y - 4, 1024, 8);
  }
  rCtx.strokeStyle = 'rgba(5, 7, 12, 0.58)';
  rCtx.lineWidth = 2.5;
  rbCtx.strokeStyle = 'rgba(48, 48, 48, 0.65)';
  rbCtx.lineWidth = 3;
  rrCtx.strokeStyle = 'rgba(40, 40, 40, 0.55)';
  rrCtx.lineWidth = 3.5;
  for (let c = 0; c < 14; c++) {
    const startX = 60 + ((c * 131) % 900);
    const startY = (c * 149) % 1024;
    for (const oy of [-1024, 0, 1024]) {
      let cx = startX;
      let cy = startY + oy;
      rCtx.beginPath();
      rbCtx.beginPath();
      rrCtx.beginPath();
      rCtx.moveTo(cx, cy);
      rbCtx.moveTo(cx, cy);
      rrCtx.moveTo(cx, cy);
      for (let seg = 0; seg < 6; seg++) {
        cx += Math.sin(c * 2.9 + seg * 1.4) * 32;
        cy += 24;
        rCtx.lineTo(cx, cy);
        rbCtx.lineTo(cx, cy);
        rrCtx.lineTo(cx, cy);
      }
      rCtx.stroke();
      rbCtx.stroke();
      rrCtx.stroke();
    }
  }

  // Weathered realistic edge boundary stripes (slightly scuffed, never sterile neon)
  rCtx.fillStyle = 'rgba(218, 224, 232, 0.76)';
  rCtx.fillRect(28, 0, 14, 1024);
  rCtx.fillRect(1024 - 42, 0, 14, 1024);
  rCtx.fillStyle = 'rgba(245, 158, 11, 0.22)';
  rCtx.fillRect(50, 0, 5, 1024);
  rCtx.fillRect(1024 - 55, 0, 5, 1024);
  // Subtle grime scuffs along edge stripes
  rCtx.fillStyle = 'rgba(15, 20, 28, 0.45)';
  for (let i = 0; i < 90; i++) {
    const sy = (i * 113) % 1024;
    rCtx.fillRect(26, sy, 18, 4 + (i % 7));
    rCtx.fillRect(1024 - 44, (sy + 41) % 1024, 18, 4 + (i % 6));
  }

  const trackRoad = new THREE.CanvasTexture(roadCanvas);
  trackRoad.colorSpace = THREE.SRGBColorSpace;
  trackRoad.wrapS = THREE.ClampToEdgeWrapping;
  trackRoad.wrapT = THREE.RepeatWrapping;
  trackRoad.anisotropy = maxAnisotropy;

  // 1b. Crisp Dry Sunlit Daylight Asphalt (1024x1024 — realistic slate-grey tarmac with tire wear, no night puddles)
  const [roadDayCanvas, rdCtx] = makeCanvas(1024, 1024);
  rdCtx.fillStyle = '#48515e';
  rdCtx.fillRect(0, 0, 1024, 1024);

  // Fine mineral daylight aggregate
  for (let i = 0; i < 36000; i++) {
    const x = (Math.sin(i * 12.9898) * 43758.5453) % 1;
    const y = (Math.sin(i * 78.233) * 43758.5453) % 1;
    const ux = Math.abs(x) * 1024;
    const uy = Math.abs(y) * 1024;
    const s = i % 5 === 0 ? 2 : 1;
    const shade = 56 + Math.floor(Math.abs(Math.sin(i * 3.17)) * 42);
    rdCtx.fillStyle = `rgb(${shade}, ${shade + 4}, ${shade + 10})`;
    rdCtx.fillRect(ux, uy, s, s);
  }

  // Subtle sunlit dusty shoulder & darker rubberized racing grooves
  for (const gx of grooves) {
    const gGrad = rdCtx.createLinearGradient(gx - 56, 0, gx + 56, 0);
    gGrad.addColorStop(0.0, 'rgba(32, 36, 44, 0.0)');
    gGrad.addColorStop(0.5, 'rgba(30, 34, 42, 0.34)');
    gGrad.addColorStop(1.0, 'rgba(32, 36, 44, 0.0)');
    rdCtx.fillStyle = gGrad;
    rdCtx.fillRect(gx - 56, 0, 112, 1024);
  }
  const shL = rdCtx.createLinearGradient(0, 0, 130, 0);
  shL.addColorStop(0.0, 'rgba(148, 158, 172, 0.28)');
  shL.addColorStop(1.0, 'rgba(148, 158, 172, 0.0)');
  rdCtx.fillStyle = shL;
  rdCtx.fillRect(0, 0, 130, 1024);
  const shR = rdCtx.createLinearGradient(1024, 0, 1024 - 130, 0);
  shR.addColorStop(0.0, 'rgba(148, 158, 172, 0.28)');
  shR.addColorStop(1.0, 'rgba(148, 158, 172, 0.0)');
  rdCtx.fillStyle = shR;
  rdCtx.fillRect(1024 - 130, 0, 130, 1024);

  // Subtle soft weathered tar seams (wrapped vertically for seamless tiling)
  for (let y = 128; y < 1024; y += 256) {
    const jGradD = rdCtx.createLinearGradient(0, y - 3, 0, y + 3);
    jGradD.addColorStop(0.0, 'rgba(28, 32, 38, 0.0)');
    jGradD.addColorStop(0.5, 'rgba(28, 32, 38, 0.22)');
    jGradD.addColorStop(1.0, 'rgba(28, 32, 38, 0.0)');
    rdCtx.fillStyle = jGradD;
    rdCtx.fillRect(0, y - 3, 1024, 6);
  }
  rdCtx.strokeStyle = 'rgba(32, 36, 42, 0.42)';
  rdCtx.lineWidth = 2.5;
  for (let c = 0; c < 14; c++) {
    const startX = 60 + ((c * 131) % 900);
    const startY = (c * 149) % 1024;
    for (const oy of [-1024, 0, 1024]) {
      let cx = startX;
      let cy = startY + oy;
      rdCtx.beginPath();
      rdCtx.moveTo(cx, cy);
      for (let seg = 0; seg < 6; seg++) {
        cx += Math.sin(c * 2.9 + seg * 1.4) * 32;
        cy += 24;
        rdCtx.lineTo(cx, cy);
      }
      rdCtx.stroke();
    }
  }

  // Crisp sunlit lane edge markings + dashed center racing line
  rdCtx.fillStyle = 'rgba(242, 246, 250, 0.90)';
  rdCtx.fillRect(28, 0, 14, 1024);
  rdCtx.fillRect(1024 - 42, 0, 14, 1024);
  rdCtx.fillStyle = 'rgba(251, 191, 36, 0.55)';
  rdCtx.fillRect(50, 0, 5, 1024);
  rdCtx.fillRect(1024 - 55, 0, 5, 1024);
  rdCtx.fillStyle = 'rgba(248, 250, 252, 0.46)';
  for (let y = 24; y < 1024; y += 128) {
    rdCtx.fillRect(506, y, 12, 62);
  }

  const trackRoadDay = new THREE.CanvasTexture(roadDayCanvas);
  trackRoadDay.colorSpace = THREE.SRGBColorSpace;
  trackRoadDay.wrapS = THREE.ClampToEdgeWrapping;
  trackRoadDay.wrapT = THREE.RepeatWrapping;
  trackRoadDay.anisotropy = maxAnisotropy;

  const trackRoadBump = new THREE.CanvasTexture(roadBumpCanvas);
  trackRoadBump.wrapS = THREE.ClampToEdgeWrapping;
  trackRoadBump.wrapT = THREE.RepeatWrapping;
  trackRoadBump.anisotropy = maxAnisotropy;

  // Clamp roughness map into 0.45–0.85 (115–217) to eliminate micro-specular pinpoint speckles
  const rrImg = rrCtx.getImageData(0, 0, 1024, 1024);
  const rrData = rrImg.data;
  for (let i = 0; i < rrData.length; i += 4) {
    const mapped = Math.round(115 + (rrData[i] / 255) * 102);
    rrData[i] = mapped;
    rrData[i + 1] = mapped;
    rrData[i + 2] = mapped;
  }
  rrCtx.putImageData(rrImg, 0, 0);

  const trackRoadRoughness = new THREE.CanvasTexture(roadRoughCanvas);
  trackRoadRoughness.wrapS = THREE.ClampToEdgeWrapping;
  trackRoadRoughness.wrapT = THREE.RepeatWrapping;
  trackRoadRoughness.anisotropy = maxAnisotropy;

  // 2. Weathered FIA Concrete Rumble-Curb Texture (512x512 beveled slabs, tire scuffs, grime AO)
  const [curbCanvas, cbCtx] = makeCanvas(512, 512);
  let cSeed = 88412;
  const cRand = () => {
    cSeed = (cSeed * 1664525 + 1013904223) >>> 0;
    return cSeed / 4294967296;
  };
  cbCtx.fillStyle = '#2d333d';
  cbCtx.fillRect(0, 0, 512, 512);

  // Molded concrete block courses (4 alternating muted concrete/painted-white blocks per tile)
  const blockH = 128;
  for (let b = 0; b < 4; b++) {
    const y0 = b * blockH;
    const isLight = b % 2 === 0;
    const baseGrad = cbCtx.createLinearGradient(0, y0, 512, y0);
    if (isLight) {
      baseGrad.addColorStop(0.0, '#7d8590');
      baseGrad.addColorStop(0.16, '#aeb6c1');
      baseGrad.addColorStop(0.62, '#a3abb6');
      baseGrad.addColorStop(0.92, '#8b929d');
      baseGrad.addColorStop(1.0, '#6a7079');
    } else {
      baseGrad.addColorStop(0.0, '#1e232c');
      baseGrad.addColorStop(0.22, '#343b46');
      baseGrad.addColorStop(0.75, '#2b313b');
      baseGrad.addColorStop(1.0, '#1c2129');
    }
    cbCtx.fillStyle = baseGrad;
    cbCtx.fillRect(0, y0, 512, blockH);

    // Chipped paint edge & aggregate reveal along block borders
    for (let k = 0; k < 28; k++) {
      const ex = cRand() * 512;
      const ey = y0 + (cRand() < 0.5 ? cRand() * 14 : blockH - cRand() * 14);
      cbCtx.fillStyle = isLight ? 'rgba(62, 68, 78, 0.42)' : 'rgba(130, 140, 152, 0.16)';
      cbCtx.fillRect(ex, ey, 6 + cRand() * 18, 3 + cRand() * 7);
    }

    // Beveled concrete expansion joint groove between slabs
    cbCtx.fillStyle = 'rgba(8, 10, 14, 0.72)';
    cbCtx.fillRect(0, y0, 512, 4);
    cbCtx.fillStyle = 'rgba(210, 220, 232, 0.14)';
    cbCtx.fillRect(0, y0 + 4, 512, 2);
    cbCtx.fillStyle = 'rgba(10, 13, 18, 0.35)';
    cbCtx.fillRect(0, y0 + blockH - 3, 512, 3);

    // Faint longitudinal molded rumble ribs (real apex curb feel)
    for (let r = 0; r < 512; r += 64) {
      cbCtx.fillStyle = 'rgba(0, 0, 0, 0.11)';
      cbCtx.fillRect(r, y0 + 5, 3, blockH - 8);
    }
  }

  // Diagonal asphalt rubber tire-clip scuff streaks smeared along the racing edge
  for (let i = 0; i < 42; i++) {
    const sy = cRand() * 512;
    const sx = 220 + cRand() * 290;
    const len = 32 + cRand() * 96;
    cbCtx.strokeStyle = `rgba(12, 15, 20, ${0.14 + cRand() * 0.24})`;
    cbCtx.lineWidth = 4 + cRand() * 9;
    cbCtx.beginPath();
    cbCtx.moveTo(sx, sy);
    cbCtx.lineTo(sx - len * 0.55, sy + len);
    cbCtx.stroke();
  }

  // Fine mineral concrete aggregate speckle & weathering patina
  for (let i = 0; i < 6500; i++) {
    const px = cRand() * 512;
    const py = cRand() * 512;
    cbCtx.fillStyle =
      i % 3 === 0
        ? `rgba(10, 13, 18, ${0.14 + cRand() * 0.22})`
        : `rgba(195, 205, 218, ${0.08 + cRand() * 0.14})`;
    cbCtx.fillRect(px, py, 1 + cRand() * 2.5, 1 + cRand() * 2.5);
  }

  // Damp contact AO along both guardrail foot (left, U=0) and asphalt seam (right, U=1)
  const aoLeft = cbCtx.createLinearGradient(0, 0, 74, 0);
  aoLeft.addColorStop(0, 'rgba(6, 9, 14, 0.68)');
  aoLeft.addColorStop(1, 'rgba(6, 9, 14, 0)');
  cbCtx.fillStyle = aoLeft;
  cbCtx.fillRect(0, 0, 74, 512);
  const aoRight = cbCtx.createLinearGradient(448, 0, 512, 0);
  aoRight.addColorStop(0, 'rgba(6, 9, 14, 0)');
  aoRight.addColorStop(1, 'rgba(6, 9, 14, 0.45)');
  cbCtx.fillStyle = aoRight;
  cbCtx.fillRect(448, 0, 64, 512);

  const curbStripe = new THREE.CanvasTexture(curbCanvas);
  curbStripe.colorSpace = THREE.SRGBColorSpace;
  curbStripe.wrapS = THREE.ClampToEdgeWrapping;
  curbStripe.wrapT = THREE.RepeatWrapping;
  curbStripe.anisotropy = maxAnisotropy;

  // 3. Industrial Yellow-Black Hazard Stripe Texture
  const [hazCanvas, hzCtx] = makeCanvas(256, 256);
  hzCtx.fillStyle = '#0f172a';
  hzCtx.fillRect(0, 0, 256, 256);
  hzCtx.fillStyle = '#eab308';
  for (let x = -256; x < 512; x += 64) {
    hzCtx.beginPath();
    hzCtx.moveTo(x, 0);
    hzCtx.lineTo(x + 32, 0);
    hzCtx.lineTo(x + 288, 256);
    hzCtx.lineTo(x + 256, 256);
    hzCtx.closePath();
    hzCtx.fill();
  }
  hzCtx.fillStyle = 'rgba(15, 18, 24, 0.25)';
  for (let i = 0; i < 900; i++) {
    hzCtx.fillRect(Math.random() * 256, Math.random() * 256, 3, 3);
  }
  const hazardStripe = new THREE.CanvasTexture(hazCanvas);
  hazardStripe.colorSpace = THREE.SRGBColorSpace;
  hazardStripe.wrapS = THREE.RepeatWrapping;
  hazardStripe.wrapT = THREE.RepeatWrapping;
  hazardStripe.anisotropy = maxAnisotropy;

  // 4. AAA Weathered Hot-Dip Galvanized Steel W-Beam Guardrail PBR Set (1024x512 Albedo + Bump + Roughness)
  const [barCanvas, brCtx] = makeCanvas(1024, 512);
  const [barBumpCanvas, bbCtx] = makeCanvas(1024, 512);
  const [barRoughCanvas, brmCtx] = makeCanvas(1024, 512);
  let gSeed = 409211;
  const gRand = () => {
    gSeed = (gSeed * 1664525 + 1013904223) >>> 0;
    return gSeed / 4294967296;
  };

  // Profile shading matches 6-point 3D W-beam cross-section:
  // 0.00 top lip | 0.22 upper crest | 0.42..0.58 recessed center LED channel | 0.78 lower crest | 1.00 bottom lip
  const barGrad = brCtx.createLinearGradient(0, 0, 0, 512);
  barGrad.addColorStop(0.0, '#444c58');
  barGrad.addColorStop(0.08, '#6f7986');
  barGrad.addColorStop(0.22, '#99a3b0');
  barGrad.addColorStop(0.35, '#596370');
  barGrad.addColorStop(0.41, '#1d232c');
  barGrad.addColorStop(0.5, '#13171f');
  barGrad.addColorStop(0.59, '#1d232c');
  barGrad.addColorStop(0.65, '#545e6c');
  barGrad.addColorStop(0.78, '#8a94a2');
  barGrad.addColorStop(0.92, '#4a525e');
  barGrad.addColorStop(1.0, '#2a303a');
  brCtx.fillStyle = barGrad;
  brCtx.fillRect(0, 0, 1024, 512);

  // Neutral bump height (bright = raised ridge, dark = recessed trough/seams)
  const bbGrad = bbCtx.createLinearGradient(0, 0, 0, 512);
  bbGrad.addColorStop(0.0, '#707070');
  bbGrad.addColorStop(0.22, '#cfcfcf');
  bbGrad.addColorStop(0.39, '#888888');
  bbGrad.addColorStop(0.42, '#222222');
  bbGrad.addColorStop(0.58, '#222222');
  bbGrad.addColorStop(0.61, '#888888');
  bbGrad.addColorStop(0.78, '#cfcfcf');
  bbGrad.addColorStop(1.0, '#5a5a5a');
  bbCtx.fillStyle = bbGrad;
  bbCtx.fillRect(0, 0, 1024, 512);

  // Base metallic roughness (0.34 bright crests -> 0.56 weathered flats -> 0.78 grime lip)
  const roughGrad = brmCtx.createLinearGradient(0, 0, 0, 512);
  roughGrad.addColorStop(0.0, '#808080');
  roughGrad.addColorStop(0.22, '#626262');
  roughGrad.addColorStop(0.42, '#b0b0b0');
  roughGrad.addColorStop(0.58, '#b0b0b0');
  roughGrad.addColorStop(0.78, '#6c6c6c');
  roughGrad.addColorStop(1.0, '#c8c8c8');
  brmCtx.fillStyle = roughGrad;
  brmCtx.fillRect(0, 0, 1024, 512);

  // Hot-dip galvanized zinc crystalline spangle micro-grain
  for (let i = 0; i < 4200; i++) {
    const x = gRand() * 1024;
    const y = gRand() * 512;
    const w = 6 + gRand() * 18;
    const h = 4 + gRand() * 11;
    const light = gRand() > 0.5;
    brCtx.fillStyle = light ? `rgba(215, 224, 236, ${0.03 + gRand() * 0.06})` : `rgba(38, 44, 54, ${0.05 + gRand() * 0.08})`;
    brCtx.fillRect(x, y, w, h);
    brmCtx.fillStyle = light ? 'rgba(72, 72, 72, 0.25)' : 'rgba(135, 135, 135, 0.22)';
    brmCtx.fillRect(x, y, w, h);
  }

  // Horizontal rolled steel brushing micro-lines
  for (let y = 0; y < 512; y += 2) {
    brCtx.fillStyle = gRand() > 0.5 ? `rgba(230,236,245,${0.015 + gRand() * 0.03})` : `rgba(18,22,28,${0.02 + gRand() * 0.035})`;
    brCtx.fillRect(0, y, 1024, 1);
  }

  // High-speed car scrape scuffs & bright rubbed bare steel scars + black rubber rubs
  for (let i = 0; i < 65; i++) {
    const x = gRand() * 980;
    const y = gRand() > 0.5 ? 70 + gRand() * 95 : 345 + gRand() * 95;
    const len = 35 + gRand() * 190;
    const thick = 2 + gRand() * 7;
    if (i % 3 === 0) {
      // Bright bare steel scrape -> smooth shiny roughness!
      brCtx.fillStyle = `rgba(205, 214, 226, ${0.18 + gRand() * 0.22})`;
      brCtx.fillRect(x, y, len, thick);
      bbCtx.fillStyle = 'rgba(220, 220, 220, 0.35)';
      bbCtx.fillRect(x, y, len, Math.max(1, thick * 0.6));
      brmCtx.fillStyle = 'rgba(58, 58, 58, 0.65)';
      brmCtx.fillRect(x, y, len, thick);
    } else if (i % 3 === 1) {
      // Dark tire rubber scuff smear -> matte rubber roughness!
      brCtx.fillStyle = `rgba(14, 17, 22, ${0.22 + gRand() * 0.28})`;
      brCtx.fillRect(x, y, len * 0.7, thick + 2);
      brmCtx.fillStyle = 'rgba(210, 210, 210, 0.55)';
      brmCtx.fillRect(x, y, len * 0.7, thick + 2);
    } else {
      // Subtle oxidized iron patina patch
      brCtx.fillStyle = `rgba(102, 54, 30, ${0.14 + gRand() * 0.18})`;
      brCtx.fillRect(x, y, 16 + gRand() * 52, 4 + gRand() * 10);
      brmCtx.fillStyle = 'rgba(225, 225, 225, 0.55)';
      brmCtx.fillRect(x, y, 16 + gRand() * 52, 4 + gRand() * 10);
    }
  }

  // Lower-edge road splash grime & damp dust spray
  const splashGrad = brCtx.createLinearGradient(0, 390, 0, 512);
  splashGrad.addColorStop(0, 'rgba(20, 18, 16, 0)');
  splashGrad.addColorStop(1, 'rgba(18, 16, 14, 0.52)');
  brCtx.fillStyle = splashGrad;
  brCtx.fillRect(0, 390, 1024, 122);

  // Subtle recessed dark bezel framing the center LED channel (40..42% & 58..60%)
  brCtx.fillStyle = '#0c1016';
  brCtx.fillRect(0, 200, 1024, 14);
  brCtx.fillRect(0, 298, 1024, 14);
  brCtx.fillStyle = 'rgba(180, 195, 215, 0.18)';
  brCtx.fillRect(0, 198, 1024, 2);
  brCtx.fillRect(0, 312, 1024, 2);

  // Vertical overlapping lap-joint splice seams & machined bolt plates (every 512px = 2.1m bay)
  for (const seamX of [0, 512]) {
    brCtx.fillStyle = 'rgba(8, 11, 16, 0.85)';
    brCtx.fillRect(seamX, 0, 8, 512);
    brCtx.fillStyle = 'rgba(205, 215, 228, 0.28)';
    brCtx.fillRect(seamX + 8, 0, 4, 512);
    bbCtx.fillStyle = '#121212';
    bbCtx.fillRect(seamX, 0, 10, 512);
    bbCtx.fillStyle = '#ebebeb';
    bbCtx.fillRect(seamX + 10, 0, 5, 512);
  }

  // Carriage bolts + washers + subtle vertical rust drip beneath each bolt
  const boltYs = [54, 128, 384, 458];
  for (const bx of [26, 486, 538, 998]) {
    for (const by of boltYs) {
      // Subtle rust drip streak downward
      const dripGrad = brCtx.createLinearGradient(bx, by, bx, by + 34);
      dripGrad.addColorStop(0, 'rgba(98, 48, 22, 0.42)');
      dripGrad.addColorStop(1, 'rgba(98, 48, 22, 0)');
      brCtx.fillStyle = dripGrad;
      brCtx.fillRect(bx - 3, by + 5, 6, 30);

      // Washer AO ring
      brCtx.fillStyle = 'rgba(12, 15, 20, 0.65)';
      brCtx.beginPath();
      brCtx.arc(bx, by, 10, 0, Math.PI * 2);
      brCtx.fill();
      // Raised steel bolt head
      brCtx.fillStyle = '#b4becb';
      brCtx.beginPath();
      brCtx.arc(bx, by, 6.5, 0, Math.PI * 2);
      brCtx.fill();
      brCtx.fillStyle = '#e5ebf2';
      brCtx.beginPath();
      brCtx.arc(bx - 1.5, by - 1.5, 2.8, 0, Math.PI * 2);
      brCtx.fill();

      bbCtx.fillStyle = '#ffffff';
      bbCtx.beginPath();
      bbCtx.arc(bx, by, 8, 0, Math.PI * 2);
      bbCtx.fill();
      brmCtx.fillStyle = '#404040';
      brmCtx.beginPath();
      brmCtx.arc(bx, by, 7, 0, Math.PI * 2);
      brmCtx.fill();
    }
  }

  // Subtle retro-reflective amber/white bracket tabs bolted along upper ridge
  for (const tabX of [256, 768]) {
    brCtx.fillStyle = '#181e28';
    brCtx.fillRect(tabX - 18, 94, 36, 44);
    brCtx.fillStyle = '#cbd5e1';
    brCtx.fillRect(tabX - 11, 102, 22, 28);
    bbCtx.fillStyle = '#e8e8e8';
    bbCtx.fillRect(tabX - 18, 94, 36, 44);
    brmCtx.fillStyle = '#363636';
    brmCtx.fillRect(tabX - 11, 102, 22, 28);
  }

  const barrierSide = new THREE.CanvasTexture(barCanvas);
  barrierSide.colorSpace = THREE.SRGBColorSpace;
  barrierSide.wrapS = THREE.RepeatWrapping;
  barrierSide.wrapT = THREE.ClampToEdgeWrapping;
  barrierSide.anisotropy = maxAnisotropy;

  const barrierBump = new THREE.CanvasTexture(barBumpCanvas);
  barrierBump.wrapS = THREE.RepeatWrapping;
  barrierBump.wrapT = THREE.ClampToEdgeWrapping;
  barrierBump.anisotropy = maxAnisotropy;

  const barrierRoughness = new THREE.CanvasTexture(barRoughCanvas);
  barrierRoughness.wrapS = THREE.RepeatWrapping;
  barrierRoughness.wrapT = THREE.ClampToEdgeWrapping;
  barrierRoughness.anisotropy = maxAnisotropy;

  // Industrial Metal Plate + Bump
  const [metalCanvas, mCtx] = makeCanvas(256, 256);
  const [metalBumpCanvas, mbCtx] = makeCanvas(256, 256);
  mCtx.fillStyle = '#475569';
  mCtx.fillRect(0, 0, 256, 256);
  mbCtx.fillStyle = '#909090';
  mbCtx.fillRect(0, 0, 256, 256);

  // Panel grid seams
  mCtx.strokeStyle = '#1e293b';
  mCtx.lineWidth = 4;
  mbCtx.strokeStyle = '#252525';
  mbCtx.lineWidth = 4;
  for (let g = 0; g <= 256; g += 128) {
    mCtx.strokeRect(0, g, 256, 128);
    mCtx.strokeRect(g, 0, 128, 256);
    mbCtx.strokeRect(0, g, 256, 128);
    mbCtx.strokeRect(g, 0, 128, 256);
  }
  // Brushed streaks & rust weathering
  for (let i = 0; i < 650; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    mCtx.fillStyle = i % 5 === 0 ? 'rgba(154, 52, 18, 0.24)' : 'rgba(226, 232, 240, 0.1)';
    mCtx.fillRect(x, y, 16 + Math.random() * 24, 2);
  }
  // Corner rivets
  for (let gx = 0; gx < 256; gx += 128) {
    for (let gy = 0; gy < 256; gy += 128) {
      [12, 114].forEach((ox) => {
        [12, 114].forEach((oy) => {
          mCtx.fillStyle = '#cbd5e1';
          mCtx.beginPath();
          mCtx.arc(gx + ox, gy + oy, 3.5, 0, Math.PI * 2);
          mCtx.fill();
          mbCtx.fillStyle = '#ffffff';
          mbCtx.beginPath();
          mbCtx.arc(gx + ox, gy + oy, 3.5, 0, Math.PI * 2);
          mbCtx.fill();
        });
      });
    }
  }
  const metalPanel = new THREE.CanvasTexture(metalCanvas);
  metalPanel.colorSpace = THREE.SRGBColorSpace;
  metalPanel.wrapS = THREE.RepeatWrapping;
  metalPanel.wrapT = THREE.RepeatWrapping;
  metalPanel.anisotropy = maxAnisotropy;

  const metalBump = new THREE.CanvasTexture(metalBumpCanvas);
  metalBump.wrapS = THREE.RepeatWrapping;
  metalBump.wrapT = THREE.RepeatWrapping;
  metalBump.anisotropy = maxAnisotropy;

  // 5. Ventilation Grate / Recessed Manhole Texture
  const [ventCanvas, vCtx] = makeCanvas(256, 256);
  vCtx.fillStyle = '#1e293b';
  vCtx.fillRect(0, 0, 256, 256);
  vCtx.strokeStyle = '#64748b';
  vCtx.lineWidth = 12;
  vCtx.strokeRect(6, 6, 244, 244);
  for (let y = 26; y < 230; y += 22) {
    vCtx.fillStyle = '#030712';
    vCtx.fillRect(24, y, 208, 12);
    vCtx.fillStyle = '#475569';
    vCtx.fillRect(24, y + 12, 208, 4);
  }
  vCtx.fillStyle = '#334155';
  vCtx.fillRect(122, 16, 12, 224);
  const ventGrate = new THREE.CanvasTexture(ventCanvas);
  ventGrate.colorSpace = THREE.SRGBColorSpace;
  ventGrate.anisotropy = maxAnisotropy;

  // 6. Jump Ramp Brushed Carbon-Steel Grip Deck Texture (subtle directional markings toward y=0 / +Z forward)
  const [rampCanvas, rmCtx] = makeCanvas(512, 512);
  rmCtx.fillStyle = '#181e29';
  rmCtx.fillRect(0, 0, 512, 512);
  // Fine brushed steel grain along travel direction
  for (let i = 0; i < 650; i++) {
    const gx = Math.random() * 512;
    const gy = Math.random() * 512;
    const alpha = 0.03 + Math.random() * 0.06;
    rmCtx.fillStyle = i % 2 === 0 ? `rgba(226, 232, 240, ${alpha})` : `rgba(8, 12, 20, ${alpha * 1.4})`;
    rmCtx.fillRect(gx, gy, 1.5, 18 + Math.random() * 44);
  }
  // Welded transverse steel plate seams & anti-slip tread ribs
  for (let y = 0; y < 512; y += 32) {
    rmCtx.fillStyle = y % 128 === 0 ? 'rgba(6, 10, 16, 0.72)' : 'rgba(10, 15, 24, 0.48)';
    rmCtx.fillRect(0, y, 512, y % 128 === 0 ? 4 : 2);
    rmCtx.fillStyle = 'rgba(148, 163, 184, 0.14)';
    rmCtx.fillRect(0, y + (y % 128 === 0 ? 4 : 2), 512, 1.5);
  }
  // Recessed grip diamond perforation grid along the tire tracks
  rmCtx.fillStyle = 'rgba(7, 10, 16, 0.42)';
  for (let y = 12; y < 512; y += 24) {
    for (let x = 36; x < 476; x += 24) {
      if (x > 168 && x < 344) continue; // Keep center channel sleek for 3D LED chevrons
      rmCtx.fillRect(x, y, 6, 4);
    }
  }
  // Anodized dark-titanium chamfered flank strips with restrained weathered amber hazard ticks
  rmCtx.fillStyle = '#0e131b';
  rmCtx.fillRect(0, 0, 26, 512);
  rmCtx.fillRect(486, 0, 26, 512);
  for (let y = 0; y < 512; y += 48) {
    rmCtx.fillStyle = 'rgba(217, 119, 6, 0.58)';
    rmCtx.beginPath();
    rmCtx.moveTo(4, y + 18);
    rmCtx.lineTo(20, y + 2);
    rmCtx.lineTo(20, y + 16);
    rmCtx.lineTo(4, y + 32);
    rmCtx.closePath();
    rmCtx.fill();
    rmCtx.beginPath();
    rmCtx.moveTo(492, y + 18);
    rmCtx.lineTo(508, y + 2);
    rmCtx.lineTo(508, y + 16);
    rmCtx.lineTo(492, y + 32);
    rmCtx.closePath();
    rmCtx.fill();
  }
  // Subtle machined recessed center channel & faint forward stencil ticks
  rmCtx.fillStyle = 'rgba(10, 14, 22, 0.62)';
  rmCtx.fillRect(156, 0, 200, 512);
  rmCtx.strokeStyle = 'rgba(148, 163, 184, 0.18)';
  rmCtx.lineWidth = 2;
  rmCtx.strokeRect(156, -2, 200, 516);
  // Subtle forward hairline stencil marks toward y=0 (+Z)
  rmCtx.strokeStyle = 'rgba(245, 158, 11, 0.22)';
  rmCtx.lineWidth = 5;
  rmCtx.lineCap = 'square';
  rmCtx.lineJoin = 'miter';
  for (let y = 64; y <= 460; y += 128) {
    rmCtx.beginPath();
    rmCtx.moveTo(186, y + 32);
    rmCtx.lineTo(256, y - 24);
    rmCtx.lineTo(326, y + 32);
    rmCtx.stroke();
  }
  // Faint rubber tire scuff marks along wheel lines
  rmCtx.fillStyle = 'rgba(4, 6, 10, 0.22)';
  rmCtx.fillRect(72, 0, 58, 512);
  rmCtx.fillRect(382, 0, 58, 512);
  const rampDeck = new THREE.CanvasTexture(rampCanvas);
  rampDeck.colorSpace = THREE.SRGBColorSpace;
  rampDeck.anisotropy = maxAnisotropy;

  // 7. Weathered Sharp Curve Warning Chevron Sign Texture (realistic matte-black + safety-amber highway livery)
  const [signCanvas, sgCtx] = makeCanvas(256, 128);
  sgCtx.fillStyle = '#111419';
  sgCtx.fillRect(0, 0, 256, 128);
  sgCtx.strokeStyle = '#d99e08';
  sgCtx.lineWidth = 6;
  sgCtx.strokeRect(6, 6, 244, 116);
  sgCtx.fillStyle = '#f2b20a';
  [60, 128, 196].forEach((cx) => {
    sgCtx.beginPath();
    sgCtx.moveTo(cx - 16, 24);
    sgCtx.lineTo(cx + 4, 24);
    sgCtx.lineTo(cx + 26, 64);
    sgCtx.lineTo(cx + 4, 104);
    sgCtx.lineTo(cx - 16, 104);
    sgCtx.lineTo(cx + 6, 64);
    sgCtx.closePath();
    sgCtx.fill();
  });
  // Subtle road-spray grime & chipped corners
  for (let i = 0; i < 160; i++) {
    sgCtx.fillStyle = i % 5 === 0 ? 'rgba(120, 53, 15, 0.18)' : 'rgba(10, 14, 22, 0.34)';
    sgCtx.fillRect(Math.random() * 256, Math.random() * 128, 3 + Math.random() * 6, 2 + Math.random() * 3);
  }
  const cornerSign = new THREE.CanvasTexture(signCanvas);
  cornerSign.colorSpace = THREE.SRGBColorSpace;
  cornerSign.anisotropy = maxAnisotropy;

  // 8. Terrain Rock Strata / Canyon Grit Texture + Bump
  const [terrCanvas, tCtx] = makeCanvas(512, 512);
  const [terrBumpCanvas, tbCtx] = makeCanvas(512, 512);
  tCtx.fillStyle = '#bcbcbc';
  tCtx.fillRect(0, 0, 512, 512);
  tbCtx.fillStyle = '#808080';
  tbCtx.fillRect(0, 0, 512, 512);

  // Stratified sedimentary bands
  for (let y = 0; y < 512; y += 16) {
    const shade = 155 + Math.round(Math.sin(y * 0.08) * 35);
    tCtx.fillStyle = `rgb(${shade}, ${shade}, ${shade})`;
    tCtx.fillRect(0, y, 512, 12);
    const bShade = 110 + Math.round(Math.sin(y * 0.08) * 45);
    tbCtx.fillStyle = `rgb(${bShade}, ${bShade}, ${bShade})`;
    tbCtx.fillRect(0, y, 512, 12);
  }
  for (let i = 0; i < 12000; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const v = 125 + Math.floor(Math.random() * 115);
    tCtx.fillStyle = `rgb(${v},${v},${v})`;
    tCtx.fillRect(x, y, 3, 3);
    const bv = 90 + Math.floor(Math.random() * 120);
    tbCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
    tbCtx.fillRect(x, y, 3, 3);
  }
  const terrainGrit = new THREE.CanvasTexture(terrCanvas);
  terrainGrit.colorSpace = THREE.SRGBColorSpace;
  terrainGrit.wrapS = THREE.RepeatWrapping;
  terrainGrit.wrapT = THREE.RepeatWrapping;
  terrainGrit.repeat.set(44, 44);
  terrainGrit.anisotropy = maxAnisotropy;

  const terrainBump = new THREE.CanvasTexture(terrBumpCanvas);
  terrainBump.wrapS = THREE.RepeatWrapping;
  terrainBump.wrapT = THREE.RepeatWrapping;
  terrainBump.repeat.set(44, 44);
  terrainBump.anisotropy = maxAnisotropy;

  // 9. Checkered Start/Finish Strip
  const [chkCanvas, cCtx] = makeCanvas(256, 64);
  const sq = 16;
  for (let y = 0; y < 64; y += sq) {
    for (let x = 0; x < 256; x += sq) {
      cCtx.fillStyle = (x / sq + y / sq) % 2 === 0 ? '#f8fafc' : '#0f172a';
      cCtx.fillRect(x, y, sq, sq);
    }
  }
  const checkeredFinish = new THREE.CanvasTexture(chkCanvas);
  checkeredFinish.colorSpace = THREE.SRGBColorSpace;
  checkeredFinish.anisotropy = maxAnisotropy;

  // 10. Boost Chevron Pad — seamlessly tileable in Y so offset.y animates forward!
  const [boostCanvas, bCtx] = makeCanvas(128, 256);
  bCtx.fillStyle = '#061529';
  bCtx.fillRect(0, 0, 128, 256);
  bCtx.fillStyle = '#0ea5e9';
  bCtx.fillRect(0, 0, 10, 256);
  bCtx.fillRect(118, 0, 10, 256);
  bCtx.lineCap = 'round';
  bCtx.lineJoin = 'round';
  for (let y = 32; y <= 256; y += 64) {
    bCtx.strokeStyle = '#38bdf8';
    bCtx.lineWidth = 18;
    bCtx.beginPath();
    bCtx.moveTo(22, y + 22);
    bCtx.lineTo(64, y - 18);
    bCtx.lineTo(106, y + 22);
    bCtx.stroke();
    bCtx.strokeStyle = '#e0f2fe';
    bCtx.lineWidth = 6;
    bCtx.beginPath();
    bCtx.moveTo(22, y + 22);
    bCtx.lineTo(64, y - 18);
    bCtx.lineTo(106, y + 22);
    bCtx.stroke();
  }
  const boostChevron = new THREE.CanvasTexture(boostCanvas);
  boostChevron.colorSpace = THREE.SRGBColorSpace;
  boostChevron.wrapS = THREE.ClampToEdgeWrapping;
  boostChevron.wrapT = THREE.RepeatWrapping;
  boostChevron.anisotropy = maxAnisotropy;

  // 11. Repulsor Back-Throw Strip
  const [repCanvas, rpCtx] = makeCanvas(128, 256);
  rpCtx.fillStyle = '#280711';
  rpCtx.fillRect(0, 0, 128, 256);
  for (let y = 0; y < 256; y += 32) {
    rpCtx.fillStyle = (y / 32) % 2 === 0 ? '#f43f5e' : '#facc15';
    rpCtx.fillRect(0, y, 12, 32);
    rpCtx.fillRect(116, y, 12, 32);
  }
  rpCtx.lineCap = 'round';
  rpCtx.lineJoin = 'round';
  for (let y = 48; y <= 208; y += 64) {
    rpCtx.strokeStyle = '#fb7185';
    rpCtx.lineWidth = 18;
    rpCtx.beginPath();
    rpCtx.moveTo(22, y - 20);
    rpCtx.lineTo(64, y + 24);
    rpCtx.lineTo(106, y - 20);
    rpCtx.stroke();

    rpCtx.strokeStyle = '#ffe4e6';
    rpCtx.lineWidth = 5;
    rpCtx.beginPath();
    rpCtx.moveTo(22, y - 20);
    rpCtx.lineTo(64, y + 24);
    rpCtx.lineTo(106, y - 20);
    rpCtx.stroke();
  }
  const repulsorPad = new THREE.CanvasTexture(repCanvas);
  repulsorPad.colorSpace = THREE.SRGBColorSpace;
  repulsorPad.anisotropy = maxAnisotropy;

  // 12. Emissive Start/Finish Scoreboard & Holographic Banner Texture
  const [sbCanvas, sbCtx] = makeCanvas(512, 128);
  sbCtx.fillStyle = '#070b14';
  sbCtx.fillRect(0, 0, 512, 128);
  sbCtx.strokeStyle = '#f59e0b';
  sbCtx.lineWidth = 6;
  sbCtx.strokeRect(4, 4, 504, 120);
  sbCtx.fillStyle = '#facc15';
  sbCtx.font = 'bold 38px monospace';
  sbCtx.textAlign = 'center';
  sbCtx.fillText('METAL RACING', 256, 56);
  sbCtx.fillStyle = '#38bdf8';
  sbCtx.font = 'bold 20px monospace';
  sbCtx.fillText('SECTOR GRAND PRIX // WEAPONS FREE', 256, 94);
  for (let y = 0; y < 128; y += 6) {
    sbCtx.fillStyle = 'rgba(0,0,0,0.28)';
    sbCtx.fillRect(0, y, 512, 2);
  }
  const scoreboardBanner = new THREE.CanvasTexture(sbCanvas);
  scoreboardBanner.colorSpace = THREE.SRGBColorSpace;
  scoreboardBanner.anisotropy = maxAnisotropy;

  // 13. Dramatic Overcast Storm Sky Dome Texture (rich layered clouds + silver-blue horizon breaks)
  const [skyCanvas, skCtx] = makeCanvas(1024, 512);
  const skyGrad = skCtx.createLinearGradient(0, 0, 0, 512);
  skyGrad.addColorStop(0.0, '#050811');
  skyGrad.addColorStop(0.28, '#101829');
  skyGrad.addColorStop(0.52, '#2a384e');
  skyGrad.addColorStop(0.68, '#5b6f8a');
  skyGrad.addColorStop(0.76, '#39465c');
  skyGrad.addColorStop(1.0, '#090e1a');
  skCtx.fillStyle = skyGrad;
  skCtx.fillRect(0, 0, 1024, 512);

  // Subtle luminous silver-blue breaks behind storm clouds near horizon
  for (let b = 0; b < 9; b++) {
    const bx = ((b * 127) % 1024);
    const by = 275 + (b % 3) * 24;
    const rad = 110 + (b % 4) * 45;
    const bg = skCtx.createRadialGradient(bx, by, 10, bx, by, rad);
    bg.addColorStop(0.0, 'rgba(205, 224, 248, 0.34)');
    bg.addColorStop(0.5, 'rgba(130, 160, 200, 0.14)');
    bg.addColorStop(1.0, 'rgba(30, 42, 62, 0.0)');
    skCtx.fillStyle = bg;
    skCtx.fillRect(bx - rad, by - rad, rad * 2, rad * 2);
  }

  // Layered dark storm cloud strata (no hard edges — replaces flat 3D oval pancakes!)
  for (let i = 0; i < 85; i++) {
    const cx = Math.abs(Math.sin(i * 19.31)) * 1024;
    const cy = 65 + Math.abs(Math.cos(i * 7.13)) * 270;
    const rw = 80 + (i % 6) * 32;
    const rh = 20 + (i % 4) * 14;
    const dark = i % 3 !== 0;
    const cg = skCtx.createRadialGradient(cx, cy, 4, cx, cy, rw);
    if (dark) {
      cg.addColorStop(0.0, 'rgba(10, 15, 28, 0.42)');
      cg.addColorStop(0.6, 'rgba(18, 25, 42, 0.18)');
      cg.addColorStop(1.0, 'rgba(18, 25, 42, 0.0)');
    } else {
      cg.addColorStop(0.0, 'rgba(210, 225, 245, 0.22)');
      cg.addColorStop(0.55, 'rgba(155, 178, 208, 0.08)');
      cg.addColorStop(1.0, 'rgba(155, 178, 208, 0.0)');
    }
    skCtx.save();
    skCtx.translate(cx, cy);
    skCtx.scale(1, rh / rw);
    skCtx.fillStyle = cg;
    skCtx.beginPath();
    skCtx.arc(0, 0, rw, 0, Math.PI * 2);
    skCtx.fill();
    skCtx.restore();
  }

  // Faint crisp stars peeking through upper breaks
  for (let s = 0; s < 210; s++) {
    const sx = Math.random() * 1024;
    const sy = Math.random() * 170;
    const alpha = 0.18 + Math.random() * 0.45;
    skCtx.fillStyle = `rgba(232, 242, 255, ${alpha})`;
    skCtx.fillRect(sx, sy, s % 9 === 0 ? 2 : 1, s % 9 === 0 ? 2 : 1);
  }
  const skyDome = new THREE.CanvasTexture(skyCanvas);
  skyDome.colorSpace = THREE.SRGBColorSpace;
  skyDome.wrapS = THREE.RepeatWrapping;
  skyDome.wrapT = THREE.ClampToEdgeWrapping;

  // 13b. Crisp Sunlit Daylight Sky Dome (azure zenith, radiant horizon, sunlit fluffy cumulus clouds, ZERO stars)
  const [skyDayCanvas, sdCtx] = makeCanvas(1024, 512);
  const sdGrad = sdCtx.createLinearGradient(0, 0, 0, 512);
  sdGrad.addColorStop(0.0, '#1e64b8');
  sdGrad.addColorStop(0.26, '#3b8ad9');
  sdGrad.addColorStop(0.46, '#7cbcf2');
  sdGrad.addColorStop(0.62, '#c8e4fc');
  sdGrad.addColorStop(0.71, '#e8f4fe');
  sdGrad.addColorStop(0.79, '#b8d7f0');
  sdGrad.addColorStop(1.0, '#6a98bf');
  sdCtx.fillStyle = sdGrad;
  sdCtx.fillRect(0, 0, 1024, 512);

  // Soft sunlit glow near the solar azimuth
  const sunGlow = sdCtx.createRadialGradient(260, 260, 18, 260, 260, 240);
  sunGlow.addColorStop(0.0, 'rgba(255, 250, 232, 0.78)');
  sunGlow.addColorStop(0.35, 'rgba(255, 242, 208, 0.34)');
  sunGlow.addColorStop(1.0, 'rgba(255, 240, 200, 0.0)');
  sdCtx.fillStyle = sunGlow;
  sdCtx.fillRect(0, 0, 1024, 512);

  // Layered bright sunlit cumulus & wispy cirrus clouds (warm white crowns, soft sky-blue undersides)
  for (let i = 0; i < 64; i++) {
    const cx = Math.abs(Math.sin(i * 15.73)) * 1024;
    const cy = 92 + Math.abs(Math.cos(i * 8.41)) * 225;
    const rw = 58 + (i % 6) * 28;
    const rh = 16 + (i % 4) * 11;
    const cg = sdCtx.createRadialGradient(cx, cy - rh * 0.25, 4, cx, cy, rw);
    if (i % 3 === 0) {
      cg.addColorStop(0.0, 'rgba(255, 255, 255, 0.62)');
      cg.addColorStop(0.55, 'rgba(240, 247, 255, 0.30)');
      cg.addColorStop(1.0, 'rgba(220, 236, 252, 0.0)');
    } else {
      cg.addColorStop(0.0, 'rgba(252, 254, 255, 0.44)');
      cg.addColorStop(0.6, 'rgba(205, 224, 246, 0.16)');
      cg.addColorStop(1.0, 'rgba(186, 214, 244, 0.0)');
    }
    sdCtx.save();
    sdCtx.translate(cx, cy);
    sdCtx.scale(1, rh / rw);
    sdCtx.fillStyle = cg;
    sdCtx.beginPath();
    sdCtx.arc(0, 0, rw, 0, Math.PI * 2);
    sdCtx.fill();
    sdCtx.restore();
  }
  const skyDomeDay = new THREE.CanvasTexture(skyDayCanvas);
  skyDomeDay.colorSpace = THREE.SRGBColorSpace;
  skyDomeDay.wrapS = THREE.RepeatWrapping;
  skyDomeDay.wrapT = THREE.ClampToEdgeWrapping;

  // 13c. Golden-Hour / Blue-Hour Dusk Sky Dome (royal indigo zenith -> coral/amber sunset horizon)
  const [skyDuskCanvas, sduCtx] = makeCanvas(1024, 512);
  const sduGrad = sduCtx.createLinearGradient(0, 0, 0, 512);
  sduGrad.addColorStop(0.0, '#162447');
  sduGrad.addColorStop(0.28, '#2b3f70');
  sduGrad.addColorStop(0.48, '#6e5282');
  sduGrad.addColorStop(0.62, '#c86f58');
  sduGrad.addColorStop(0.70, '#f5a962');
  sduGrad.addColorStop(0.78, '#7a525e');
  sduGrad.addColorStop(1.0, '#1d2238');
  sduCtx.fillStyle = sduGrad;
  sduCtx.fillRect(0, 0, 1024, 512);

  const duskSunGlow = sduCtx.createRadialGradient(260, 336, 16, 260, 336, 250);
  duskSunGlow.addColorStop(0.0, 'rgba(255, 224, 150, 0.72)');
  duskSunGlow.addColorStop(0.45, 'rgba(251, 146, 60, 0.28)');
  duskSunGlow.addColorStop(1.0, 'rgba(244, 114, 182, 0.0)');
  sduCtx.fillStyle = duskSunGlow;
  sduCtx.fillRect(0, 0, 1024, 512);

  for (let i = 0; i < 48; i++) {
    const cx = Math.abs(Math.sin(i * 17.13)) * 1024;
    const cy = 120 + Math.abs(Math.cos(i * 6.91)) * 210;
    const rw = 74 + (i % 5) * 32;
    const rh = 14 + (i % 4) * 9;
    const cg = sduCtx.createRadialGradient(cx, cy, 4, cx, cy, rw);
    if (i % 2 === 0) {
      cg.addColorStop(0.0, 'rgba(253, 186, 116, 0.34)');
      cg.addColorStop(0.6, 'rgba(192, 112, 118, 0.14)');
      cg.addColorStop(1.0, 'rgba(100, 72, 110, 0.0)');
    } else {
      cg.addColorStop(0.0, 'rgba(42, 48, 86, 0.30)');
      cg.addColorStop(0.65, 'rgba(62, 54, 96, 0.12)');
      cg.addColorStop(1.0, 'rgba(42, 48, 86, 0.0)');
    }
    sduCtx.save();
    sduCtx.translate(cx, cy);
    sduCtx.scale(1, rh / rw);
    sduCtx.fillStyle = cg;
    sduCtx.beginPath();
    sduCtx.arc(0, 0, rw, 0, Math.PI * 2);
    sduCtx.fill();
    sduCtx.restore();
  }
  const skyDomeDusk = new THREE.CanvasTexture(skyDuskCanvas);
  skyDomeDusk.colorSpace = THREE.SRGBColorSpace;
  skyDomeDusk.wrapS = THREE.RepeatWrapping;
  skyDomeDusk.wrapT = THREE.ClampToEdgeWrapping;

  // 14. Soft Radial Contact Shadow
  const [shCanvas, shCtx] = makeCanvas(128, 128);
  const grad = shCtx.createRadialGradient(64, 64, 12, 64, 64, 62);
  grad.addColorStop(0, 'rgba(5, 8, 18, 0.82)');
  grad.addColorStop(0.6, 'rgba(5, 8, 18, 0.36)');
  grad.addColorStop(1, 'rgba(5, 8, 18, 0)');
  shCtx.fillStyle = grad;
  shCtx.fillRect(0, 0, 128, 128);
  const contactShadow = new THREE.CanvasTexture(shCanvas);

  // 15. Soft Particle Sprite
  const [pCanvas, pCtx] = makeCanvas(64, 64);
  const pGrad = pCtx.createRadialGradient(32, 32, 2, 32, 32, 30);
  pGrad.addColorStop(0, 'rgba(255,255,255,1)');
  pGrad.addColorStop(0.45, 'rgba(255,245,230,0.85)');
  pGrad.addColorStop(1, 'rgba(255,240,220,0)');
  pCtx.fillStyle = pGrad;
  pCtx.fillRect(0, 0, 64, 64);
  const particleSoft = new THREE.CanvasTexture(pCanvas);

  // 16. Cracked Reinforced Concrete Bridge Deck + Glowing Fault-Line Emissive Map
  const [crCanvas, crCtx] = makeCanvas(512, 512);
  const [ceCanvas, ceCtx] = makeCanvas(512, 512);
  crCtx.fillStyle = '#2d3340';
  crCtx.fillRect(0, 0, 512, 512);
  ceCtx.fillStyle = '#000000';
  ceCtx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 9000; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const shade = 34 + Math.floor(Math.random() * 34);
    crCtx.fillStyle = `rgb(${shade}, ${shade + 4}, ${shade + 10})`;
    crCtx.fillRect(x, y, 2, 2);
  }
  // Pre-stressed slab seams & hazard edge chevrons
  crCtx.strokeStyle = 'rgba(15, 23, 42, 0.72)';
  crCtx.lineWidth = 5;
  crCtx.strokeRect(6, 6, 500, 500);
  crCtx.fillStyle = 'rgba(245, 158, 11, 0.78)';
  for (let y = 8; y < 504; y += 36) {
    crCtx.fillRect(8, y, 14, 18);
    crCtx.fillRect(490, y, 14, 18);
  }
  // Jagged fracture network across slab (albedo dark fissures + glowing orange-red emissive core)
  const crackSeeds = [
    [60, 40],
    [220, 12],
    [410, 55],
    [130, 260],
    [350, 230],
    [250, 460],
  ];
  for (let c = 0; c < crackSeeds.length; c++) {
    let cx = crackSeeds[c][0];
    let cy = crackSeeds[c][1];
    crCtx.beginPath();
    ceCtx.beginPath();
    crCtx.moveTo(cx, cy);
    ceCtx.moveTo(cx, cy);
    for (let s = 0; s < 10; s++) {
      cx += Math.sin(c * 2.1 + s * 1.7) * 44;
      cy += (c % 2 === 0 ? 38 : -32) + Math.cos(s * 2.3 + c) * 18;
      cx = Math.max(18, Math.min(494, cx));
      cy = Math.max(18, Math.min(494, cy));
      crCtx.lineTo(cx, cy);
      ceCtx.lineTo(cx, cy);
    }
    crCtx.strokeStyle = '#07090d';
    crCtx.lineWidth = 7.5;
    crCtx.stroke();
    crCtx.strokeStyle = '#fb923c';
    crCtx.lineWidth = 2.2;
    crCtx.stroke();

    ceCtx.strokeStyle = '#ff5511';
    ceCtx.lineWidth = 7;
    ceCtx.stroke();
    ceCtx.strokeStyle = '#ffd166';
    ceCtx.lineWidth = 2.2;
    ceCtx.stroke();
  }
  const crackedDeck = new THREE.CanvasTexture(crCanvas);
  crackedDeck.colorSpace = THREE.SRGBColorSpace;
  crackedDeck.anisotropy = maxAnisotropy;
  const crackedDeckEmissive = new THREE.CanvasTexture(ceCanvas);
  crackedDeckEmissive.colorSpace = THREE.SRGBColorSpace;
  crackedDeckEmissive.anisotropy = maxAnisotropy;

  const allShared = [
    trackRoad,
    trackRoadDay,
    trackRoadBump,
    trackRoadRoughness,
    curbStripe,
    hazardStripe,
    barrierSide,
    barrierBump,
    barrierRoughness,
    metalPanel,
    metalBump,
    ventGrate,
    rampDeck,
    cornerSign,
    terrainGrit,
    terrainBump,
    checkeredFinish,
    boostChevron,
    repulsorPad,
    scoreboardBanner,
    skyDome,
    skyDomeDay,
    skyDomeDusk,
    contactShadow,
    particleSoft,
    crackedDeck,
    crackedDeckEmissive,
  ];
  for (const tex of allShared) {
    tex.userData.sharedTexture = true;
  }

  return {
    trackRoad,
    trackRoadDay,
    trackRoadBump,
    trackRoadRoughness,
    curbStripe,
    hazardStripe,
    barrierSide,
    barrierBump,
    barrierRoughness,
    metalPanel,
    metalBump,
    ventGrate,
    rampDeck,
    cornerSign,
    terrainGrit,
    terrainBump,
    checkeredFinish,
    boostChevron,
    repulsorPad,
    scoreboardBanner,
    skyDome,
    skyDomeDay,
    skyDomeDusk,
    contactShadow,
    particleSoft,
    crackedDeck,
    crackedDeckEmissive,
    dispose: () => {
      trackRoad.dispose();
      trackRoadDay.dispose();
      trackRoadBump.dispose();
      trackRoadRoughness.dispose();
      curbStripe.dispose();
      hazardStripe.dispose();
      barrierSide.dispose();
      barrierBump.dispose();
      barrierRoughness.dispose();
      metalPanel.dispose();
      metalBump.dispose();
      ventGrate.dispose();
      rampDeck.dispose();
      cornerSign.dispose();
      terrainGrit.dispose();
      terrainBump.dispose();
      checkeredFinish.dispose();
      boostChevron.dispose();
      repulsorPad.dispose();
      scoreboardBanner.dispose();
      skyDome.dispose();
      skyDomeDay.dispose();
      skyDomeDusk.dispose();
      contactShadow.dispose();
      particleSoft.dispose();
      crackedDeck.dispose();
      crackedDeckEmissive.dispose();
    },
  };
}
