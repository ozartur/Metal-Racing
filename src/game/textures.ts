import * as THREE from 'three';

export interface ProceduralTextures {
  trackRoad: THREE.CanvasTexture;
  trackRoadBump: THREE.CanvasTexture;
  trackRoadRoughness: THREE.CanvasTexture;
  curbStripe: THREE.CanvasTexture;
  hazardStripe: THREE.CanvasTexture;
  barrierSide: THREE.CanvasTexture;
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
  // 1. Gritty Weathered Track Asphalt + Tire Skid Marks + Expansion Seams + Bump/Roughness
  const [roadCanvas, rCtx] = makeCanvas(512, 512);
  const [roadBumpCanvas, rbCtx] = makeCanvas(512, 512);
  const [roadRoughCanvas, rrCtx] = makeCanvas(512, 512);

  rCtx.fillStyle = '#20242d';
  rCtx.fillRect(0, 0, 512, 512);
  rbCtx.fillStyle = '#888888';
  rbCtx.fillRect(0, 0, 512, 512);
  rrCtx.fillStyle = '#d8d8d8';
  rrCtx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 14000; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const s = 1 + (i % 2);
    const shade = 22 + Math.floor(Math.random() * 38);
    rCtx.fillStyle = `rgb(${shade}, ${shade + 2}, ${shade + 7})`;
    rCtx.fillRect(x, y, s, s);

    const b = 105 + Math.floor(Math.random() * 65);
    rbCtx.fillStyle = `rgb(${b},${b},${b})`;
    rbCtx.fillRect(x, y, s, s);
  }

  // Darkened racing groove rubber & drift skid arcs
  rCtx.fillStyle = 'rgba(8, 10, 14, 0.42)';
  rCtx.fillRect(96, 0, 56, 512);
  rCtx.fillRect(360, 0, 56, 512);

  // Diagonal drift skid streaks in racing grooves
  rCtx.strokeStyle = 'rgba(5, 7, 10, 0.34)';
  rCtx.lineWidth = 7;
  for (let k = 0; k < 6; k++) {
    const y0 = k * 86;
    rCtx.beginPath();
    rCtx.moveTo(92 + (k % 2) * 14, y0);
    rCtx.quadraticCurveTo(132, y0 + 40, 110, y0 + 78);
    rCtx.stroke();

    rCtx.beginPath();
    rCtx.moveTo(356 + (k % 2) * 14, y0 + 12);
    rCtx.quadraticCurveTo(398, y0 + 46, 372, y0 + 82);
    rCtx.stroke();
  }

  // Polished tire paths (lower roughness -> subtle specular sheen)
  rrCtx.fillStyle = 'rgba(120, 120, 120, 0.55)';
  rrCtx.fillRect(96, 0, 56, 512);
  rrCtx.fillRect(360, 0, 56, 512);

  // Concrete/steel road plate expansion seams & bolt lines
  rCtx.fillStyle = 'rgba(8, 10, 16, 0.58)';
  rbCtx.fillStyle = '#282828';
  for (let y = 0; y < 512; y += 128) {
    rCtx.fillRect(0, y, 512, 4);
    rbCtx.fillRect(0, y, 512, 5);
    rCtx.fillStyle = 'rgba(148, 163, 184, 0.14)';
    rCtx.fillRect(0, y + 4, 512, 2);
    rCtx.fillStyle = 'rgba(8, 10, 16, 0.58)';
  }

  // Subtle cracks
  rCtx.strokeStyle = 'rgba(10, 12, 18, 0.45)';
  rCtx.lineWidth = 1.5;
  rbCtx.strokeStyle = '#303030';
  rbCtx.lineWidth = 2;
  for (let c = 0; c < 8; c++) {
    let cx = 40 + ((c * 61) % 430);
    let cy = (c * 73) % 480;
    rCtx.beginPath();
    rbCtx.beginPath();
    rCtx.moveTo(cx, cy);
    rbCtx.moveTo(cx, cy);
    for (let seg = 0; seg < 4; seg++) {
      cx += (Math.sin(c * 3 + seg) * 18);
      cy += 12;
      rCtx.lineTo(cx, cy);
      rbCtx.lineTo(cx, cy);
    }
    rCtx.stroke();
    rbCtx.stroke();
  }

  // Crisp edge boundary stripes (double weathered racing lines)
  rCtx.fillStyle = 'rgba(226, 232, 240, 0.62)';
  rCtx.fillRect(16, 0, 8, 512);
  rCtx.fillRect(512 - 24, 0, 8, 512);
  rCtx.fillStyle = 'rgba(248, 250, 252, 0.25)';
  rCtx.fillRect(30, 0, 3, 512);
  rCtx.fillRect(512 - 33, 0, 3, 512);

  // Note: lane divider dashes are rendered dynamically in 3D geometry per sector (2, 3, or 4 lanes)

  const trackRoad = new THREE.CanvasTexture(roadCanvas);
  trackRoad.colorSpace = THREE.SRGBColorSpace;
  trackRoad.wrapS = THREE.ClampToEdgeWrapping;
  trackRoad.wrapT = THREE.RepeatWrapping;
  trackRoad.anisotropy = maxAnisotropy;

  const trackRoadBump = new THREE.CanvasTexture(roadBumpCanvas);
  trackRoadBump.wrapS = THREE.ClampToEdgeWrapping;
  trackRoadBump.wrapT = THREE.RepeatWrapping;
  trackRoadBump.anisotropy = maxAnisotropy;

  const trackRoadRoughness = new THREE.CanvasTexture(roadRoughCanvas);
  trackRoadRoughness.wrapS = THREE.ClampToEdgeWrapping;
  trackRoadRoughness.wrapT = THREE.RepeatWrapping;
  trackRoadRoughness.anisotropy = maxAnisotropy;

  // 2. 3D Raised Rumble-Curb Texture (high-contrast industrial chevrons + scuff marks)
  const [curbCanvas, cbCtx] = makeCanvas(256, 256);
  cbCtx.fillStyle = '#181b22';
  cbCtx.fillRect(0, 0, 256, 256);
  for (let y = -128; y < 384; y += 64) {
    cbCtx.fillStyle = '#f8fafc';
    cbCtx.beginPath();
    cbCtx.moveTo(0, y);
    cbCtx.lineTo(256, y + 32);
    cbCtx.lineTo(256, y + 64);
    cbCtx.lineTo(0, y + 32);
    cbCtx.closePath();
    cbCtx.fill();
  }
  cbCtx.fillStyle = 'rgba(15, 23, 42, 0.22)';
  for (let i = 0; i < 600; i++) {
    cbCtx.fillRect(Math.random() * 256, Math.random() * 256, 3, 2);
  }
  cbCtx.fillStyle = 'rgba(255, 255, 255, 0.4)';
  cbCtx.fillRect(0, 0, 14, 256);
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

  // 4. Corrugated Steel Guardrail + Industrial Brushed/Rusted Metal Plate + Bump
  const [barCanvas, brCtx] = makeCanvas(256, 128);
  const barGrad = brCtx.createLinearGradient(0, 0, 0, 128);
  barGrad.addColorStop(0, '#64748b');
  barGrad.addColorStop(0.25, '#cbd5e1');
  barGrad.addColorStop(0.5, '#334155');
  barGrad.addColorStop(0.75, '#94a3b8');
  barGrad.addColorStop(1, '#1e293b');
  brCtx.fillStyle = barGrad;
  brCtx.fillRect(0, 0, 256, 128);
  brCtx.fillStyle = '#0f172a';
  brCtx.fillRect(0, 0, 5, 128);
  brCtx.fillRect(126, 0, 5, 128);
  for (let x = 20; x < 256; x += 64) {
    brCtx.fillStyle = '#e2e8f0';
    brCtx.fillRect(x, 22, 7, 7);
    brCtx.fillRect(x, 96, 7, 7);
  }
  const barrierSide = new THREE.CanvasTexture(barCanvas);
  barrierSide.colorSpace = THREE.SRGBColorSpace;
  barrierSide.wrapS = THREE.RepeatWrapping;
  barrierSide.wrapT = THREE.ClampToEdgeWrapping;
  barrierSide.anisotropy = maxAnisotropy;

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

  // 6. Jump Ramp Steel Deck Texture (arrows pointing forward toward y=0)
  const [rampCanvas, rmCtx] = makeCanvas(256, 256);
  rmCtx.fillStyle = '#1e293b';
  rmCtx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 32) {
    rmCtx.fillStyle = (y / 32) % 2 === 0 ? '#facc15' : '#090d16';
    rmCtx.fillRect(0, y, 24, 32);
    rmCtx.fillRect(232, y, 24, 32);
  }
  rmCtx.strokeStyle = '#fbbf24';
  rmCtx.lineWidth = 14;
  rmCtx.lineCap = 'round';
  rmCtx.lineJoin = 'round';
  for (let y = 56; y <= 216; y += 68) {
    rmCtx.beginPath();
    rmCtx.moveTo(52, y + 26);
    rmCtx.lineTo(128, y - 22);
    rmCtx.lineTo(204, y + 26);
    rmCtx.stroke();
  }
  const rampDeck = new THREE.CanvasTexture(rampCanvas);
  rampDeck.colorSpace = THREE.SRGBColorSpace;
  rampDeck.anisotropy = maxAnisotropy;

  // 7. Sharp Curve Warning Chevron Sign Texture
  const [signCanvas, sgCtx] = makeCanvas(256, 128);
  sgCtx.fillStyle = '#0f172a';
  sgCtx.fillRect(0, 0, 256, 128);
  sgCtx.strokeStyle = '#facc15';
  sgCtx.lineWidth = 10;
  sgCtx.strokeRect(6, 6, 244, 116);
  sgCtx.lineWidth = 18;
  sgCtx.lineCap = 'round';
  sgCtx.lineJoin = 'round';
  for (let x = 58; x <= 198; x += 64) {
    sgCtx.beginPath();
    sgCtx.moveTo(x - 22, 28);
    sgCtx.lineTo(x + 18, 64);
    sgCtx.lineTo(x - 22, 100);
    sgCtx.stroke();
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

  // 13. 3D Atmospheric Sky Dome Texture (Starfield + Nebula Clouds + Horizon Glow)
  const [skyCanvas, skCtx] = makeCanvas(1024, 512);
  const skyGrad = skCtx.createLinearGradient(0, 0, 0, 512);
  skyGrad.addColorStop(0.0, '#070a14');
  skyGrad.addColorStop(0.45, '#1e293b');
  skyGrad.addColorStop(0.72, '#64748b');
  skyGrad.addColorStop(1.0, '#0f172a');
  skCtx.fillStyle = skyGrad;
  skCtx.fillRect(0, 0, 1024, 512);

  // Soft atmospheric cloud wisps
  for (let i = 0; i < 42; i++) {
    const cx = Math.random() * 1024;
    const cy = 120 + Math.random() * 200;
    const rad = 55 + Math.random() * 110;
    const cg = skCtx.createRadialGradient(cx, cy, 4, cx, cy, rad);
    cg.addColorStop(0, 'rgba(255,255,255,0.12)');
    cg.addColorStop(1, 'rgba(255,255,255,0)');
    skCtx.fillStyle = cg;
    skCtx.fillRect(cx - rad, cy - rad, rad * 2, rad * 2);
  }
  // Upper stars
  for (let s = 0; s < 320; s++) {
    const sx = Math.random() * 1024;
    const sy = Math.random() * 220;
    const alpha = 0.25 + Math.random() * 0.65;
    skCtx.fillStyle = `rgba(248, 250, 252, ${alpha})`;
    skCtx.fillRect(sx, sy, s % 7 === 0 ? 2 : 1, s % 7 === 0 ? 2 : 1);
  }
  const skyDome = new THREE.CanvasTexture(skyCanvas);
  skyDome.colorSpace = THREE.SRGBColorSpace;
  skyDome.wrapS = THREE.RepeatWrapping;
  skyDome.wrapT = THREE.ClampToEdgeWrapping;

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

  return {
    trackRoad,
    trackRoadBump,
    trackRoadRoughness,
    curbStripe,
    hazardStripe,
    barrierSide,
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
    contactShadow,
    particleSoft,
    crackedDeck,
    crackedDeckEmissive,
    dispose: () => {
      trackRoad.dispose();
      trackRoadBump.dispose();
      trackRoadRoughness.dispose();
      curbStripe.dispose();
      hazardStripe.dispose();
      barrierSide.dispose();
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
      contactShadow.dispose();
      particleSoft.dispose();
      crackedDeck.dispose();
      crackedDeckEmissive.dispose();
    },
  };
}
