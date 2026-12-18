import * as THREE from 'three';
import { CarId, FrontWeaponId, PaintOption, PlanetId, RearWeaponId } from './types';
import { ProceduralTextures } from './textures';

export interface CombatCarRig {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  frontWheels: THREE.Group[];
  allWheelSpinners: THREE.Object3D[];
  nitroFlames: THREE.Mesh[];
  jumpJets: THREE.Mesh[];
  exhaustOffsets: THREE.Vector3[];
  headlightLights: THREE.PointLight[];
  shieldBubble: THREE.Mesh;
  hpBarGroup: THREE.Group;
  hpFillMesh: THREE.Mesh;
  hpFillMat: THREE.MeshBasicMaterial;
  nemesisMarker: THREE.Group;
  primaryMat: THREE.MeshPhysicalMaterial;
  accentMat: THREE.MeshStandardMaterial;
  updatePaint: (paint: PaintOption) => void;
  updateHpBar: (ratio: number) => void;
  setDamageFlash: (strength: number, isRed?: boolean) => void;
  setFlameStyle: (mode: 'nitro' | 'drift1' | 'drift2' | 'miniTurbo') => void;
  setNemesis: (active: boolean) => void;
}

export interface ChopperRig {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  mainRotor: THREE.Group;
  tailRotor: THREE.Group;
  laserBeam: THREE.Mesh;
  muzzleFlash: THREE.Mesh;
}

interface CarMaterialPalette {
  primaryMat: THREE.MeshPhysicalMaterial;
  accentMat: THREE.MeshStandardMaterial;
  steelMat: THREE.MeshStandardMaterial;
  armorMat: THREE.MeshStandardMaterial;
  chromeMat: THREE.MeshStandardMaterial;
  rubberMat: THREE.MeshStandardMaterial;
  caliperMat: THREE.MeshStandardMaterial;
  glassMat: THREE.MeshPhysicalMaterial;
  headlightMat: THREE.MeshStandardMaterial;
  taillightMat: THREE.MeshStandardMaterial;
  plasmaMat: THREE.MeshStandardMaterial;
  exhaustGlowMat: THREE.MeshStandardMaterial;
}

function addTubeSegment(
  parent: THREE.Object3D,
  x1: number,
  y1: number,
  z1: number,
  x2: number,
  y2: number,
  z2: number,
  radius: number,
  mat: THREE.Material,
  radialSegments = 8,
): THREE.Mesh {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const dz = z2 - z1;
  const len = Math.hypot(dx, dy, dz) || 0.01;
  const geo = new THREE.CylinderGeometry(radius, radius, len, radialSegments);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set((x1 + x2) * 0.5, (y1 + y2) * 0.5, (z1 + z2) * 0.5);
  const dir = new THREE.Vector3(dx / len, dy / len, dz / len);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
  mesh.castShadow = true;
  parent.add(mesh);
  return mesh;
}

function buildDetailedWheel(
  radius: number,
  width: number,
  sideSign: number,
  lugCount: number,
  mats: CarMaterialPalette,
  options: { lugHeight?: number; shockTiltX?: number; shockLength?: number; beadlock?: boolean } = {},
): { pivot: THREE.Group; spinner: THREE.Group } {
  const pivot = new THREE.Group();
  const spinner = new THREE.Group();
  pivot.add(spinner);

  const lugH = options.lugHeight ?? 0.045;
  const carcassR = radius - lugH * 0.55;

  // 1. Matte dark rubber tire carcass
  const tireGeo = new THREE.CylinderGeometry(carcassR, carcassR, width, 20);
  tireGeo.rotateZ(Math.PI / 2);
  const tire = new THREE.Mesh(tireGeo, mats.rubberMat);
  tire.castShadow = true;
  tire.receiveShadow = true;
  spinner.add(tire);

  // 2. Outer & inner sculpted sidewall rings
  [-width * 0.45, width * 0.45].forEach((sx) => {
    const wall = new THREE.Mesh(new THREE.TorusGeometry(carcassR * 0.78, width * 0.14, 6, 18), mats.rubberMat);
    wall.rotation.y = Math.PI / 2;
    wall.position.x = sx;
    spinner.add(wall);
  });

  // 3. Raised tread relief lugs around circumference
  const lugGeo = new THREE.BoxGeometry(width * 0.88, lugH * 1.4, (2 * Math.PI * carcassR) / (lugCount * 2.15));
  for (let i = 0; i < lugCount; i++) {
    const a = (i / lugCount) * Math.PI * 2;
    const lug = new THREE.Mesh(lugGeo, mats.rubberMat);
    lug.position.set(0, Math.cos(a) * carcassR, Math.sin(a) * carcassR);
    lug.rotation.x = -a;
    spinner.add(lug);
  }

  // 4. Deep-dish metallic wheel barrel + 5 spokes + hub + optional beadlock ring
  const rimR = carcassR * 0.58;
  const barrelGeo = new THREE.CylinderGeometry(rimR, rimR, width * 0.9, 14);
  barrelGeo.rotateZ(Math.PI / 2);
  const barrel = new THREE.Mesh(barrelGeo, mats.armorMat);
  spinner.add(barrel);

  const hubGeo = new THREE.CylinderGeometry(rimR * 0.34, rimR * 0.38, width + 0.04, 10);
  hubGeo.rotateZ(Math.PI / 2);
  const hub = new THREE.Mesh(hubGeo, mats.chromeMat);
  spinner.add(hub);

  const spokeGeo = new THREE.BoxGeometry(0.06, rimR * 1.82, rimR * 0.22);
  for (let s = 0; s < 5; s++) {
    const spoke = new THREE.Mesh(spokeGeo, mats.accentMat);
    spoke.position.x = sideSign * (width * 0.43);
    spoke.rotation.x = (s / 5) * Math.PI;
    spinner.add(spoke);
  }

  if (options.beadlock) {
    const lockRing = new THREE.Mesh(new THREE.TorusGeometry(rimR * 0.95, 0.038, 6, 16), mats.chromeMat);
    lockRing.rotation.y = Math.PI / 2;
    lockRing.position.x = sideSign * (width * 0.46);
    spinner.add(lockRing);
  }

  // 5. Non-spinning Brake Rotor + Red Caliper mounted on knuckle (pivot)
  const rotorGeo = new THREE.CylinderGeometry(rimR * 0.8, rimR * 0.8, 0.05, 14);
  rotorGeo.rotateZ(Math.PI / 2);
  const rotor = new THREE.Mesh(rotorGeo, mats.chromeMat);
  rotor.position.x = -sideSign * (width * 0.26);
  pivot.add(rotor);

  const caliper = new THREE.Mesh(
    new THREE.BoxGeometry(0.11, rimR * 0.44, rimR * 0.36),
    mats.caliperMat,
  );
  caliper.position.set(-sideSign * (width * 0.25), rimR * 0.46, -rimR * 0.35);
  pivot.add(caliper);

  // 6. Non-spinning Coil-Over Shock Absorber & Wishbone Link
  const shockLen = options.shockLength ?? 0.65;
  const tilt = options.shockTiltX ?? -sideSign * 0.32;
  const shockGroup = new THREE.Group();
  shockGroup.position.set(-sideSign * (width * 0.35), radius * 0.3, 0);
  shockGroup.rotation.z = tilt;

  const damper = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.045, shockLen, 8), mats.chromeMat);
  damper.position.y = shockLen * 0.5;
  const coil = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.095, shockLen * 0.52, 8), mats.accentMat);
  coil.position.y = shockLen * 0.46;
  const arm = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.07, 0.14), mats.steelMat);
  arm.position.set(-sideSign * 0.22, -radius * 0.15, 0);
  shockGroup.add(damper, coil);
  pivot.add(shockGroup, arm);

  return { pivot, spinner };
}

function buildHoverSkiPod(
  sideSign: number,
  mats: CarMaterialPalette,
): { pivot: THREE.Group; spinner: THREE.Group } {
  const pivot = new THREE.Group();
  const spinner = new THREE.Group();

  // Articulated strut pylon
  const strut = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.12, 0.34), mats.steelMat);
  strut.position.set(-sideSign * 0.25, 0.22, 0);
  strut.rotation.z = sideSign * 0.28;
  pivot.add(strut);

  // Armored grav-pod shroud
  const housing = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.24, 1.38), mats.armorMat);
  housing.position.set(0, 0.06, 0);
  housing.castShadow = true;
  pivot.add(housing);

  // Forward tapered grav-ski blade
  const skiNose = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.11, 0.72), mats.primaryMat);
  skiNose.position.set(0, -0.04, 0.85);
  skiNose.rotation.x = -0.22;
  pivot.add(skiNose);

  // Glowing cyan anti-grav emitter ring
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.045, 8, 16), mats.plasmaMat);
  ring.rotation.x = Math.PI / 2;
  ring.position.set(0, -0.06, 0);
  pivot.add(ring);

  // Spinning inner turbine fan blades (rotates on spinner.rotation.x via engine update, or fan rotor!)
  spinner.position.set(0, 0.08, 0);
  const fanCore = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.18, 10), mats.chromeMat);
  fanCore.rotation.z = Math.PI / 2;
  spinner.add(fanCore);
  for (let b = 0; b < 4; b++) {
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.04, 0.14), mats.plasmaMat);
    blade.rotation.x = (b / 4) * Math.PI;
    spinner.add(blade);
  }
  pivot.add(spinner);

  return { pivot, spinner };
}

function buildRearTrackPod(
  sideSign: number,
  mats: CarMaterialPalette,
): { pivot: THREE.Group; spinners: THREE.Object3D[] } {
  const pivot = new THREE.Group();
  const spinners: THREE.Object3D[] = [];

  // Heavy side armor track frame
  const frame = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.42, 1.75), mats.armorMat);
  frame.position.set(0, 0.08, 0);
  frame.castShadow = true;
  pivot.add(frame);

  // Continuous ribbed crawler belt shell
  const belt = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.56, 1.64), mats.rubberMat);
  belt.position.set(0, -0.02, 0);
  belt.castShadow = true;
  pivot.add(belt);

  // Tread ribs across the crawler track
  for (let i = -3; i <= 3; i++) {
    const cleat = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.05, 0.08), mats.steelMat);
    cleat.position.set(0, -0.31, i * 0.22);
    const topCleat = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.05, 0.08), mats.steelMat);
    topCleat.position.set(0, 0.27, i * 0.22);
    pivot.add(cleat, topCleat);
  }

  // Dual tandem drive sprockets visible on outer face
  [-0.52, 0.52].forEach((zOff) => {
    const sprocket = new THREE.Group();
    sprocket.position.set(sideSign * 0.22, -0.02, zOff);
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.27, 0.24, 12), mats.steelMat);
    disc.rotation.z = Math.PI / 2;
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.28, 8), mats.plasmaMat);
    cap.rotation.z = Math.PI / 2;
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.42, 0.07), mats.accentMat);
    sprocket.add(disc, cap, bar);
    pivot.add(sprocket);
    spinners.push(sprocket);
  });

  // Hydraulic track suspension arm
  const arm = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.12, 0.34), mats.steelMat);
  arm.position.set(-sideSign * 0.28, 0.16, 0);
  pivot.add(arm);

  return { pivot, spinners };
}

function buildDuneCrusher(bodyGroup: THREE.Group, mats: CarMaterialPalette): THREE.Vector3[] {
  // High-clearance desert buggy pan + front skid bash plate
  const bellyPan = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.2, 3.55), mats.armorMat);
  bellyPan.position.set(0, 0.68, 0);
  bellyPan.castShadow = true;
  const frontSkid = new THREE.Mesh(new THREE.BoxGeometry(1.28, 0.12, 0.85), mats.steelMat);
  frontSkid.position.set(0, 0.84, 1.98);
  frontSkid.rotation.x = -0.52;
  bodyGroup.add(bellyPan, frontSkid);

  // Sculpted buggy center tub + side nerf pods
  const noseShape = new THREE.Shape();
  noseShape.moveTo(-1.35, 0);
  noseShape.lineTo(1.88, 0);
  noseShape.lineTo(1.66, 0.34);
  noseShape.lineTo(0.58, 0.66);
  noseShape.lineTo(-0.92, 0.66);
  noseShape.lineTo(-1.35, 0.42);
  noseShape.closePath();

  const hullGeo = new THREE.ExtrudeGeometry(noseShape, {
    depth: 1.18,
    bevelEnabled: true,
    bevelThickness: 0.06,
    bevelSize: 0.05,
    bevelSegments: 2,
  });
  hullGeo.rotateY(-Math.PI / 2);
  hullGeo.translate(0.59, 0.72, 0);
  const hull = new THREE.Mesh(hullGeo, mats.primaryMat);
  hull.castShadow = true;
  bodyGroup.add(hull);

  // Side armored rocker pods & flared buggy fenders
  [-0.86, 0.86].forEach((sx) => {
    const pod = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.28, 2.25), mats.armorMat);
    pod.position.set(sx, 0.86, 0.05);
    const frontFender = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.08, 0.78), mats.primaryMat);
    frontFender.position.set(sx * 1.16, 1.24, 1.32);
    const rearFender = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.08, 0.92), mats.primaryMat);
    rearFender.position.set(sx * 1.18, 1.28, -1.35);
    bodyGroup.add(pod, frontFender, rearFender);
  });

  // Exposed Tubular Roll-Cage (8 steel tubes)
  [-0.56, 0.56].forEach((cx) => {
    addTubeSegment(bodyGroup, cx, 1.32, 0.75, cx * 0.88, 1.88, 0.15, 0.055, mats.accentMat); // A-pillar
    addTubeSegment(bodyGroup, cx * 0.88, 1.88, 0.15, cx * 0.88, 1.88, -0.82, 0.055, mats.accentMat); // Roof rail
    addTubeSegment(bodyGroup, cx * 0.88, 1.88, -0.82, cx, 1.18, -1.58, 0.055, mats.steelMat); // Rear diagonal strut
    addTubeSegment(bodyGroup, cx * 1.48, 0.74, 0.88, cx * 1.48, 0.74, -0.88, 0.05, mats.steelMat); // Side nerf bar
  });
  addTubeSegment(bodyGroup, -0.5, 1.88, 0.15, 0.5, 1.88, 0.15, 0.055, mats.accentMat); // Front roof cross-bar
  addTubeSegment(bodyGroup, -0.5, 1.88, -0.82, 0.5, 1.88, -0.82, 0.055, mats.accentMat); // Rear roof cross-bar

  // Armored windshield blast-plate + slit + roof sand-wing
  const visor = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.44, 0.1), mats.glassMat);
  visor.position.set(0, 1.56, 0.48);
  visor.rotation.x = -0.52;
  const visorGuard = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.1, 0.13), mats.armorMat);
  visorGuard.position.set(0, 1.62, 0.52);
  visorGuard.rotation.x = -0.52;
  bodyGroup.add(visor, visorGuard);

  // Exposed Rear-Mid Twin-Turbo Engine & Stinger Exhausts
  const engBlock = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.46, 0.92), mats.steelMat);
  engBlock.position.set(0, 1.16, -1.12);
  const intercooler = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.24, 0.14), mats.chromeMat);
  intercooler.position.set(0, 1.46, -1.04);
  bodyGroup.add(engBlock, intercooler);

  const exhaustOffsets: THREE.Vector3[] = [];
  [-0.36, 0.36].forEach((ex) => {
    addTubeSegment(bodyGroup, ex, 1.05, -1.48, ex * 1.15, 1.38, -2.02, 0.075, mats.chromeMat);
    const tipGlow = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.08, 8), mats.exhaustGlowMat);
    tipGlow.rotation.x = Math.PI * 0.32;
    tipGlow.position.set(ex * 1.15, 1.38, -2.02);
    bodyGroup.add(tipGlow);
    exhaustOffsets.push(new THREE.Vector3(ex * 1.15, 1.38, -2.08));
  });

  // Rear 3-fin off-road diffuser + high rear wing
  const diffBase = new THREE.Mesh(new THREE.BoxGeometry(1.24, 0.16, 0.36), mats.armorMat);
  diffBase.position.set(0, 0.68, -1.82);
  bodyGroup.add(diffBase);
  [-0.4, 0, 0.4].forEach((fx) => {
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.26, 0.38), mats.steelMat);
    fin.position.set(fx, 0.62, -1.86);
    bodyGroup.add(fin);
  });

  // Front Tubular Bull-Bar Ramming Bumper with 4 chrome spear spikes
  const bullBar = new THREE.Mesh(new THREE.BoxGeometry(1.74, 0.18, 0.24), mats.steelMat);
  bullBar.position.set(0, 0.88, 2.24);
  bodyGroup.add(bullBar);
  [-0.58, -0.2, 0.2, 0.58].forEach((sx) => {
    const spike = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.42, 6), mats.chromeMat);
    spike.rotation.x = Math.PI / 2;
    spike.position.set(sx, 0.88, 2.52);
    bodyGroup.add(spike);
  });

  // Roof-Mounted 4-Tube Rocket Pod
  const podMount = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.24, 0.22, 8), mats.steelMat);
  podMount.position.set(0, 1.98, -0.32);
  const podBox = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.44, 1.05), mats.armorMat);
  podBox.position.set(0, 2.22, -0.26);
  podBox.castShadow = true;
  bodyGroup.add(podMount, podBox);
  [-0.18, 0.18].forEach((rx) => {
    [2.12, 2.32].forEach((ry) => {
      const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 1.12, 8), mats.chromeMat);
      tube.rotation.x = Math.PI / 2;
      tube.position.set(rx, ry, -0.24);
      const warhead = new THREE.Mesh(new THREE.ConeGeometry(0.065, 0.16, 6), mats.exhaustGlowMat);
      warhead.rotation.x = Math.PI / 2;
      warhead.position.set(rx, ry, 0.34);
      bodyGroup.add(tube, warhead);
    });
  });

  return exhaustOffsets;
}

function buildV8Interceptor(bodyGroup: THREE.Group, mats: CarMaterialPalette): THREE.Vector3[] {
  // Drag-stance wedge chassis (lower nose, jacked rear)
  const undertray = new THREE.Mesh(new THREE.BoxGeometry(2.04, 0.22, 4.35), mats.armorMat);
  undertray.position.set(0, 0.48, 0.02);
  undertray.rotation.x = 0.045;
  undertray.castShadow = true;
  bodyGroup.add(undertray);

  const bodyShape = new THREE.Shape();
  bodyShape.moveTo(-2.04, 0);
  bodyShape.lineTo(2.12, 0);
  bodyShape.lineTo(2.04, 0.48);
  bodyShape.lineTo(0.72, 0.64);
  bodyShape.lineTo(0.22, 1.16);
  bodyShape.lineTo(-1.14, 1.18);
  bodyShape.lineTo(-1.86, 0.74);
  bodyShape.lineTo(-2.04, 0.68);
  bodyShape.closePath();

  const bodyGeo = new THREE.ExtrudeGeometry(bodyShape, {
    depth: 1.84,
    bevelEnabled: true,
    bevelThickness: 0.07,
    bevelSize: 0.06,
    bevelSegments: 2,
  });
  bodyGeo.rotateY(-Math.PI / 2);
  bodyGeo.translate(0.92, 0.48, 0);
  const hull = new THREE.Mesh(bodyGeo, mats.primaryMat);
  hull.rotation.x = 0.04;
  hull.castShadow = true;
  bodyGroup.add(hull);

  // Side rocker skirts & aggressive flared wheel arches
  [-1.02, 1.02].forEach((sx) => {
    const skirt = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.18, 2.55), mats.armorMat);
    skirt.position.set(sx, 0.48, 0);
    const frontArch = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.2, 0.96), mats.accentMat);
    frontArch.position.set(sx * 1.02, 0.88, 1.32);
    const rearArch = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.28, 1.24), mats.accentMat);
    rearArch.position.set(sx * 1.06, 1.08, -1.35);
    bodyGroup.add(skirt, frontArch, rearArch);
  });

  // Armored Window Louver Slats over Windshield & Fastback
  const ws = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.48, 0.12), mats.glassMat);
  ws.position.set(0, 1.38, 0.42);
  ws.rotation.x = -0.52;
  bodyGroup.add(ws);
  [-0.08, 0.08].forEach((off) => {
    const slat = new THREE.Mesh(new THREE.BoxGeometry(1.46, 0.07, 0.15), mats.armorMat);
    slat.position.set(0, 1.38 + off, 0.42 - off * 0.55);
    slat.rotation.x = -0.52;
    bodyGroup.add(slat);
  });
  for (let i = 0; i < 3; i++) {
    const rearLouver = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.07, 0.24), mats.armorMat);
    rearLouver.position.set(0, 1.56 - i * 0.14, -1.16 - i * 0.24);
    rearLouver.rotation.x = 0.42;
    bodyGroup.add(rearLouver);
  }

  // Massive Protruding V8 Supercharger + Belt Pulleys + 3-Butterfly Scoop
  const manifold = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.36, 0.86), mats.armorMat);
  manifold.position.set(0, 1.18, 1.15);
  const blower = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.32, 0.78), mats.chromeMat);
  blower.position.set(0, 1.44, 1.15);
  const scoop = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.26, 0.64), mats.chromeMat);
  scoop.position.set(0, 1.72, 1.18);
  bodyGroup.add(manifold, blower, scoop);

  [-0.17, 0, 0.17].forEach((bx) => {
    const butterfly = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.08, 10), mats.caliperMat);
    butterfly.rotation.x = Math.PI / 2;
    butterfly.position.set(bx, 1.72, 1.51);
    bodyGroup.add(butterfly);
  });
  [1.36, 1.6].forEach((py) => {
    const pulley = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.12, 10), mats.steelMat);
    pulley.rotation.x = Math.PI / 2;
    pulley.position.set(0, py, 1.58);
    bodyGroup.add(pulley);
  });

  // Heavy Front Scoop / Wedge Ramming Plow with Chrome Blades
  const plow = new THREE.Mesh(new THREE.BoxGeometry(2.18, 0.34, 0.42), mats.steelMat);
  plow.position.set(0, 0.48, 2.26);
  plow.rotation.x = 0.24;
  bodyGroup.add(plow);
  [-0.86, -0.43, 0, 0.43, 0.86].forEach((tx) => {
    const blade = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.42, 4), mats.chromeMat);
    blade.rotation.x = Math.PI / 2;
    blade.position.set(tx, 0.46, 2.58);
    bodyGroup.add(blade);
  });

  // Quad Chrome Exhaust Pipes + Rear Diffuser + Drag Wing
  const exhaustOffsets: THREE.Vector3[] = [];
  [-0.64, -0.44, 0.44, 0.64].forEach((ex) => {
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.085, 0.62, 10), mats.chromeMat);
    pipe.rotation.x = Math.PI / 2 - 0.18;
    pipe.position.set(ex, 0.56, -2.14);
    const glow = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.08, 8), mats.exhaustGlowMat);
    glow.rotation.x = Math.PI / 2 - 0.18;
    glow.position.set(ex, 0.61, -2.42);
    bodyGroup.add(pipe, glow);
    if (Math.abs(ex) > 0.5) exhaustOffsets.push(new THREE.Vector3(ex, 0.62, -2.46));
  });

  const diffuser = new THREE.Mesh(new THREE.BoxGeometry(1.74, 0.16, 0.44), mats.armorMat);
  diffuser.position.set(0, 0.48, -2.02);
  bodyGroup.add(diffuser);
  [-0.6, -0.2, 0.2, 0.6].forEach((fx) => {
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.28, 0.45), mats.steelMat);
    fin.position.set(fx, 0.44, -2.05);
    bodyGroup.add(fin);
  });

  const wingDeck = new THREE.Mesh(new THREE.BoxGeometry(2.08, 0.1, 0.44), mats.accentMat);
  wingDeck.position.set(0, 1.66, -1.84);
  wingDeck.castShadow = true;
  bodyGroup.add(wingDeck);
  [-0.58, 0.58].forEach((wx) => {
    const pylon = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.48, 0.28), mats.steelMat);
    pylon.position.set(wx, 1.42, -1.82);
    const endplate = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.34, 0.54), mats.armorMat);
    endplate.position.set(wx * 1.82, 1.66, -1.84);
    bodyGroup.add(pylon, endplate);
  });

  // Roof Twin Autocannon Pod
  const turret = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.24, 0.65), mats.armorMat);
  turret.position.set(0, 1.76, -0.45);
  bodyGroup.add(turret);
  [-0.22, 0.22].forEach((gx) => {
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.065, 0.95, 8), mats.chromeMat);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(gx, 1.78, -0.02);
    bodyGroup.add(barrel);
  });

  return exhaustOffsets;
}

function buildHoverViper(bodyGroup: THREE.Group, mats: CarMaterialPalette): THREE.Vector3[] {
  // Futuristic wedge fuselage
  const wedgeShape = new THREE.Shape();
  wedgeShape.moveTo(0, 2.55);
  wedgeShape.lineTo(1.22, -0.45);
  wedgeShape.lineTo(1.38, -1.95);
  wedgeShape.lineTo(0.55, -2.15);
  wedgeShape.lineTo(0, -1.88);
  wedgeShape.lineTo(-0.55, -2.15);
  wedgeShape.lineTo(-1.38, -1.95);
  wedgeShape.lineTo(-1.22, -0.45);
  wedgeShape.closePath();

  const wedgeGeo = new THREE.ExtrudeGeometry(wedgeShape, {
    depth: 0.36,
    bevelEnabled: true,
    bevelThickness: 0.08,
    bevelSize: 0.07,
    bevelSegments: 2,
  });
  wedgeGeo.rotateX(-Math.PI / 2);
  const wedgeMesh = new THREE.Mesh(wedgeGeo, mats.primaryMat);
  wedgeMesh.position.y = 0.62;
  wedgeMesh.castShadow = true;
  bodyGroup.add(wedgeMesh);

  // Upper cockpit spine & armored canopy rib cage
  const spine = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.32, 3.25), mats.armorMat);
  spine.position.set(0, 0.98, -0.15);
  const canopy = new THREE.Mesh(new THREE.CapsuleGeometry(0.45, 1.25, 6, 12), mats.glassMat);
  canopy.rotation.x = Math.PI / 2;
  canopy.position.set(0, 1.18, 0.25);
  bodyGroup.add(spine, canopy);

  [0.65, 0.15, -0.35].forEach((rz) => {
    const rib = new THREE.Mesh(new THREE.TorusGeometry(0.48, 0.045, 6, 12, Math.PI), mats.steelMat);
    rib.position.set(0, 1.18, rz);
    bodyGroup.add(rib);
  });

  // Side intake strakes & aerodynamic front canard splitters
  [-1.02, 1.02].forEach((sx) => {
    const intake = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.34, 1.75), mats.armorMat);
    intake.position.set(sx, 0.88, -0.75);
    const intakeGlow = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.2, 0.12), mats.plasmaMat);
    intakeGlow.position.set(sx, 0.88, 0.14);
    const canard = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.08, 0.42), mats.accentMat);
    canard.position.set(sx * 0.72, 0.7, 1.65);
    canard.rotation.y = sx > 0 ? -0.35 : 0.35;
    bodyGroup.add(intake, intakeGlow, canard);
  });

  // Exposed Dorsal Plasma Reactor Core + Containment Rings
  const reactorCore = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 1.1, 12), mats.plasmaMat);
  reactorCore.rotation.x = Math.PI / 2;
  reactorCore.position.set(0, 1.24, -1.05);
  bodyGroup.add(reactorCore);
  [-0.75, -1.05, -1.35].forEach((rz) => {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.31, 0.045, 6, 14), mats.chromeMat);
    ring.position.set(0, 1.24, rz);
    bodyGroup.add(ring);
  });

  // Twin Angled Vertical Stabilizers + Rear 5-Strake Diffuser
  [-0.92, 0.92].forEach((wx) => {
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.72, 0.88), mats.accentMat);
    fin.position.set(wx, 1.32, -1.68);
    fin.rotation.z = wx > 0 ? -0.28 : 0.28;
    fin.rotation.x = -0.18;
    bodyGroup.add(fin);
  });
  [-0.6, -0.3, 0, 0.3, 0.6].forEach((dx) => {
    const strake = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.26, 0.55), mats.armorMat);
    strake.position.set(dx, 0.55, -2.02);
    bodyGroup.add(strake);
  });

  // Quad Rear Ion Thruster Nozzles
  const exhaustOffsets: THREE.Vector3[] = [];
  [-0.52, -0.22, 0.22, 0.52].forEach((ex, idx) => {
    const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.19, 0.42, 10), mats.chromeMat);
    nozzle.rotation.x = Math.PI / 2;
    nozzle.position.set(ex, 0.82 + (idx === 1 || idx === 2 ? 0.14 : 0), -2.08);
    const core = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.1, 10), mats.plasmaMat);
    core.rotation.x = Math.PI / 2;
    core.position.set(ex, 0.82 + (idx === 1 || idx === 2 ? 0.14 : 0), -2.28);
    bodyGroup.add(nozzle, core);
    if (idx === 0 || idx === 3) exhaustOffsets.push(new THREE.Vector3(ex, 0.82, -2.32));
  });

  // Serrated Front Ramming Energy-Blades + Wing-Root Laser Cannons
  [-0.24, 0.24].forEach((bx) => {
    const ramBlade = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.72, 4), mats.chromeMat);
    ramBlade.rotation.x = Math.PI / 2;
    ramBlade.position.set(bx, 0.72, 2.58);
    bodyGroup.add(ramBlade);
  });
  [-0.86, 0.86].forEach((gx) => {
    const cannon = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.11, 1.15, 8), mats.steelMat);
    cannon.rotation.x = Math.PI / 2;
    cannon.position.set(gx, 1.05, 0.75);
    const coil = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.28, 8), mats.plasmaMat);
    coil.rotation.x = Math.PI / 2;
    coil.position.set(gx, 1.05, 1.25);
    bodyGroup.add(cannon, coil);
  });

  return exhaustOffsets;
}

function buildIronRhino(bodyGroup: THREE.Group, mats: CarMaterialPalette): THREE.Vector3[] {
  // Heavy 6x6 Armored Chassis & Welded Steel Frame
  const frame = new THREE.Mesh(new THREE.BoxGeometry(2.18, 0.34, 4.75), mats.steelMat);
  frame.position.set(0, 0.64, 0);
  frame.castShadow = true;

  // Lower cab + hood hull
  const lowerHull = new THREE.Mesh(new THREE.BoxGeometry(2.14, 0.68, 4.55), mats.primaryMat);
  lowerHull.position.set(0, 1.06, 0);
  lowerHull.castShadow = true;

  // Raised Armored Pickup Cab
  const cab = new THREE.Mesh(new THREE.BoxGeometry(1.94, 0.66, 1.75), mats.primaryMat);
  cab.position.set(0, 1.68, 0.28);
  cab.castShadow = true;

  // Armored Pickup Bed Side Walls & Roll Bar
  [-0.95, 0.95].forEach((bx) => {
    const bedWall = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.56, 1.65), mats.armorMat);
    bedWall.position.set(bx, 1.56, -1.42);
    const skirt = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.26, 3.65), mats.armorMat);
    skirt.position.set(bx * 1.15, 0.72, -0.05);
    bodyGroup.add(bedWall, skirt);
  });
  bodyGroup.add(frame, lowerHull, cab);

  // Bolted Applique Side Armor Plates (4 heavy beveled slabs)
  [-1.12, 1.12].forEach((ax) => {
    [1.15, -0.45].forEach((az) => {
      const plate = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.52, 1.28), mats.armorMat);
      plate.position.set(ax, 1.12, az);
      plate.rotation.z = ax > 0 ? -0.1 : 0.1;
      bodyGroup.add(plate);
    });
  });

  // Slotted Armored Blast-Plates over Cab Windows
  const wsGlass = new THREE.Mesh(new THREE.BoxGeometry(1.68, 0.44, 0.12), mats.glassMat);
  wsGlass.position.set(0, 1.66, 1.14);
  wsGlass.rotation.x = -0.24;
  const blastShield = new THREE.Mesh(new THREE.BoxGeometry(1.74, 0.18, 0.16), mats.armorMat);
  blastShield.position.set(0, 1.78, 1.14);
  blastShield.rotation.x = -0.24;
  const lowerShield = new THREE.Mesh(new THREE.BoxGeometry(1.74, 0.16, 0.16), mats.armorMat);
  lowerShield.position.set(0, 1.52, 1.18);
  lowerShield.rotation.x = -0.24;
  bodyGroup.add(wsGlass, blastShield, lowerShield);
  [-0.99, 0.99].forEach((wx) => {
    const sideArmor = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.34, 1.18), mats.armorMat);
    sideArmor.position.set(wx, 1.68, 0.28);
    bodyGroup.add(sideArmor);
  });

  // Armored Hood Bulge + V10 Intake Vents
  const hoodBulge = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.26, 1.18), mats.armorMat);
  hoodBulge.position.set(0, 1.48, 1.48);
  const intakeSlit = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.12, 0.14), mats.exhaustGlowMat);
  intakeSlit.position.set(0, 1.52, 2.08);
  bodyGroup.add(hoodBulge, intakeSlit);

  // Twin Vertical Semi-Truck Chrome Exhaust Stacks behind Cab
  const exhaustOffsets: THREE.Vector3[] = [];
  [-0.86, 0.86].forEach((sx) => {
    const stack = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.12, 1.38, 10), mats.chromeMat);
    stack.position.set(sx, 1.98, -0.68);
    stack.castShadow = true;
    const shield = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.72, 8), mats.armorMat);
    shield.position.set(sx, 1.78, -0.68);
    const tipGlow = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.1, 8), mats.exhaustGlowMat);
    tipGlow.position.set(sx, 2.66, -0.68);
    bodyGroup.add(stack, shield, tipGlow);
    exhaustOffsets.push(new THREE.Vector3(sx, 2.68, -0.68));
  });

  // Massive Front Dozer Ramming Plow + 5 Serrated Teeth
  const plowBeam = new THREE.Mesh(new THREE.BoxGeometry(2.68, 0.54, 0.44), mats.steelMat);
  plowBeam.position.set(0, 0.76, 2.48);
  plowBeam.castShadow = true;
  const plowTop = new THREE.Mesh(new THREE.BoxGeometry(2.54, 0.24, 0.34), mats.accentMat);
  plowTop.position.set(0, 1.06, 2.38);
  plowTop.rotation.x = -0.35;
  bodyGroup.add(plowBeam, plowTop);
  [-1.02, -0.51, 0, 0.51, 1.02].forEach((tx) => {
    const tooth = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.48, 4), mats.chromeMat);
    tooth.rotation.x = Math.PI / 2;
    tooth.position.set(tx, 0.68, 2.86);
    bodyGroup.add(tooth);
  });

  // Rear Armored Bumper + Diffuser Strakes
  const rearBumper = new THREE.Mesh(new THREE.BoxGeometry(2.26, 0.32, 0.34), mats.steelMat);
  rearBumper.position.set(0, 0.66, -2.35);
  bodyGroup.add(rearBumper);

  // Rotating Bed-Mounted Twin Heavy Autocannon Turret + Ammo Drums
  const cupola = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.82, 0.34, 10), mats.armorMat);
  cupola.position.set(0, 1.56, -1.38);
  const turretHead = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.42, 0.82), mats.steelMat);
  turretHead.position.set(0, 1.88, -1.36);
  turretHead.castShadow = true;
  bodyGroup.add(cupola, turretHead);
  [-0.28, 0.28].forEach((gx) => {
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.085, 1.38, 10), mats.chromeMat);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(gx, 1.94, -0.55);
    const jacket = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.58, 8), mats.armorMat);
    jacket.rotation.x = Math.PI / 2;
    jacket.position.set(gx, 1.94, -0.82);
    const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.26, 8), mats.accentMat);
    drum.rotation.z = Math.PI / 2;
    drum.position.set(gx * 2.1, 1.88, -1.32);
    bodyGroup.add(barrel, jacket, drum);
  });

  return exhaustOffsets;
}

function buildHavocTitan(bodyGroup: THREE.Group, mats: CarMaterialPalette): THREE.Vector3[] {
  const undertray = new THREE.Mesh(new THREE.BoxGeometry(2.22, 0.22, 4.55), mats.armorMat);
  undertray.position.set(0, 0.44, 0.04);
  undertray.castShadow = true;
  bodyGroup.add(undertray);

  const bodyShape = new THREE.Shape();
  bodyShape.moveTo(-2.12, 0);
  bodyShape.lineTo(2.22, 0);
  bodyShape.lineTo(2.1, 0.42);
  bodyShape.lineTo(0.86, 0.66);
  bodyShape.lineTo(0.26, 1.12);
  bodyShape.lineTo(-1.12, 1.12);
  bodyShape.lineTo(-1.98, 0.72);
  bodyShape.closePath();

  const bodyGeo = new THREE.ExtrudeGeometry(bodyShape, {
    depth: 2.04,
    bevelEnabled: true,
    bevelThickness: 0.08,
    bevelSize: 0.08,
    bevelSegments: 2,
  });
  bodyGeo.rotateY(-Math.PI / 2);
  bodyGeo.translate(1.02, 0.48, 0);
  const bodyMesh = new THREE.Mesh(bodyGeo, mats.primaryMat);
  bodyMesh.castShadow = true;
  bodyGroup.add(bodyMesh);

  // Aero fenders & side splitters
  [-1.1, 1.1].forEach((sx) => {
    const skirt = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.16, 2.7), mats.armorMat);
    skirt.position.set(sx, 0.46, 0);
    const frontFender = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.22, 1.02), mats.accentMat);
    frontFender.position.set(sx, 0.88, 1.32);
    const rearFender = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.24, 1.12), mats.accentMat);
    rearFender.position.set(sx, 0.94, -1.36);
    bodyGroup.add(skirt, frontFender, rearFender);
  });

  // Armored canopy + twin hood twin-turbo scoops
  const canopy = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.44, 1.48), mats.glassMat);
  canopy.position.set(0, 1.34, -0.18);
  const roofRib = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.09, 0.18), mats.armorMat);
  roofRib.position.set(0, 1.56, 0.18);
  bodyGroup.add(canopy, roofRib);
  [-0.38, 0.38].forEach((sx) => {
    const intake = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.24, 0.68), mats.chromeMat);
    intake.position.set(sx, 1.24, 1.24);
    const glow = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.12, 0.08), mats.plasmaMat);
    glow.position.set(sx, 1.24, 1.59);
    bodyGroup.add(intake, glow);
  });

  // Front carbon aero splitter + 4 spikes
  const splitter = new THREE.Mesh(new THREE.BoxGeometry(2.38, 0.2, 0.56), mats.steelMat);
  splitter.position.set(0, 0.46, 2.34);
  bodyGroup.add(splitter);
  [-0.75, -0.25, 0.25, 0.75].forEach((tx) => {
    const spike = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.38, 4), mats.chromeMat);
    spike.rotation.x = Math.PI / 2;
    spike.position.set(tx, 0.46, 2.7);
    bodyGroup.add(spike);
  });

  // Bi-plane GT wing + quad diffuser + quad exhausts
  const wingTop = new THREE.Mesh(new THREE.BoxGeometry(2.42, 0.1, 0.46), mats.accentMat);
  wingTop.position.set(0, 1.72, -1.86);
  const wingLow = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.08, 0.36), mats.armorMat);
  wingLow.position.set(0, 1.48, -1.86);
  bodyGroup.add(wingTop, wingLow);
  [-0.65, 0.65].forEach((wx) => {
    const strut = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.62, 0.28), mats.steelMat);
    strut.position.set(wx, 1.42, -1.86);
    bodyGroup.add(strut);
  });

  const exhaustOffsets: THREE.Vector3[] = [];
  [-0.64, -0.34, 0.34, 0.64].forEach((ex, idx) => {
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.1, 0.45, 10), mats.chromeMat);
    pipe.rotation.x = Math.PI / 2;
    pipe.position.set(ex, 0.58, -2.24);
    const glow = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.08, 8), mats.plasmaMat);
    glow.rotation.x = Math.PI / 2;
    glow.position.set(ex, 0.58, -2.47);
    bodyGroup.add(pipe, glow);
    if (idx === 0 || idx === 3) exhaustOffsets.push(new THREE.Vector3(ex, 0.58, -2.5));
  });

  // Twin Dorsal Railgun Turret Pods
  [-0.62, 0.62].forEach((gx) => {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.24, 1.1), mats.armorMat);
    rail.position.set(gx, 1.62, -0.2);
    const muzzle = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.08, 0.55, 8), mats.plasmaMat);
    muzzle.rotation.x = Math.PI / 2;
    muzzle.position.set(gx, 1.62, 0.48);
    bodyGroup.add(rail, muzzle);
  });

  return exhaustOffsets;
}

export function buildCombatCar(
  carId: CarId,
  paint: PaintOption,
  textures: ProceduralTextures,
  isSoftwareGl: boolean,
  showWorldHpBar: boolean,
  enableHeadlights = false,
): CombatCarRig {
  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(4.8, 6.6),
    new THREE.MeshBasicMaterial({
      map: textures.contactShadow,
      transparent: true,
      depthWrite: false,
      opacity: 0.62,
    }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.04;
  shadow.renderOrder = 1;
  root.add(shadow);

  const primaryMat = new THREE.MeshPhysicalMaterial({
    color: paint.primary,
    roughness: 0.24,
    metalness: 0.68,
    clearcoat: 0.9,
    clearcoatRoughness: 0.12,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: paint.accent,
    roughness: 0.28,
    metalness: 0.78,
  });

  const mats: CarMaterialPalette = {
    primaryMat,
    accentMat,
    steelMat: new THREE.MeshStandardMaterial({ color: 0x3b4252, roughness: 0.3, metalness: 0.85 }),
    armorMat: new THREE.MeshStandardMaterial({ color: 0x1e2430, roughness: 0.38, metalness: 0.72 }),
    chromeMat: new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.18, metalness: 0.9 }),
    rubberMat: new THREE.MeshStandardMaterial({ color: 0x11141a, roughness: 0.92, metalness: 0.05 }),
    caliperMat: new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.32, metalness: 0.65 }),
    glassMat: new THREE.MeshPhysicalMaterial({
      color: 0x09111e,
      roughness: 0.08,
      metalness: 0.25,
      clearcoat: 1.0,
      transparent: true,
      opacity: isSoftwareGl ? 0.78 : 0.92,
    }),
    headlightMat: new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: 0xfef08a,
      emissiveIntensity: 2.4,
      roughness: 0.2,
    }),
    taillightMat: new THREE.MeshStandardMaterial({
      color: 0xff2222,
      emissive: 0xef4444,
      emissiveIntensity: 2.2,
      roughness: 0.25,
    }),
    plasmaMat: new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0ea5e9,
      emissiveIntensity: 2.2,
      roughness: 0.2,
      metalness: 0.5,
    }),
    exhaustGlowMat: new THREE.MeshStandardMaterial({
      color: 0xf97316,
      emissive: 0xea580c,
      emissiveIntensity: 1.8,
      roughness: 0.3,
    }),
  };

  let exhaustOffsets: THREE.Vector3[];
  if (carId === 'dirt_devil') {
    exhaustOffsets = buildDuneCrusher(bodyGroup, mats);
  } else if (carId === 'marauder') {
    exhaustOffsets = buildV8Interceptor(bodyGroup, mats);
  } else if (carId === 'air_blade') {
    exhaustOffsets = buildHoverViper(bodyGroup, mats);
  } else if (carId === 'battle_trak') {
    exhaustOffsets = buildIronRhino(bodyGroup, mats);
  } else {
    exhaustOffsets = buildHavocTitan(bodyGroup, mats);
  }

  // Headlights, Taillights & Real PointLight Beams
  const hlY = carId === 'battle_trak' ? 1.12 : carId === 'dirt_devil' ? 1.05 : 0.84;
  const hlZ = carId === 'battle_trak' ? 2.28 : carId === 'air_blade' ? 1.48 : 2.04;
  const hlX = carId === 'dirt_devil' ? 0.44 : 0.68;
  const tlY = carId === 'battle_trak' ? 1.14 : 0.86;
  const tlZ = carId === 'battle_trak' ? -2.28 : -2.04;

  [-hlX, hlX].forEach((x) => {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.13, 0.1), mats.headlightMat);
    hl.position.set(x, hlY, hlZ);
    const bezel = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.19, 0.08), mats.chromeMat);
    bezel.position.set(x, hlY, hlZ - 0.03);
    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.14, 0.1), mats.taillightMat);
    tl.position.set(x, tlY, tlZ);
    bodyGroup.add(hl, bezel, tl);
  });

  const headlightLights: THREE.PointLight[] = [];
  if (enableHeadlights) {
    const beamLight = new THREE.PointLight(0xfff3b0, 3.6, 26, 1.6);
    beamLight.position.set(0, hlY + 0.25, hlZ + 1.8);
    bodyGroup.add(beamLight);
    headlightLights.push(beamLight);
  }

  // Nitro Flames attached directly to each car's exhaust tips
  const flameGeo = new THREE.ConeGeometry(0.22, 1.38, 10);
  flameGeo.rotateX(-Math.PI / 2);
  const flameMat = new THREE.MeshBasicMaterial({
    color: carId === 'air_blade' ? 0x38bdf8 : 0xfb923c,
    transparent: true,
    opacity: 0.92,
  });
  const nitroFlames: THREE.Mesh[] = [];
  exhaustOffsets.forEach((off) => {
    const flame = new THREE.Mesh(flameGeo, flameMat);
    flame.position.set(off.x, off.y, off.z - 0.58);
    if (carId === 'battle_trak') {
      flame.rotation.x = -Math.PI / 2;
      flame.position.set(off.x, off.y + 0.6, off.z);
    }
    flame.visible = false;
    bodyGroup.add(flame);
    nitroFlames.push(flame);
  });

  // Downward Jump-Jet Thruster Flames
  const jetGeo = new THREE.ConeGeometry(0.22, 0.95, 8);
  jetGeo.rotateX(Math.PI);
  const jetMat = new THREE.MeshBasicMaterial({ color: 0xfbbf24, transparent: true, opacity: 0.9 });
  const jumpJets: THREE.Mesh[] = [];
  [-0.72, 0.72].forEach((x) => {
    const jet = new THREE.Mesh(jetGeo, jetMat);
    jet.position.set(x, 0.22, 0);
    jet.visible = false;
    bodyGroup.add(jet);
    jumpJets.push(jet);
  });

  const shieldBubble = new THREE.Mesh(
    new THREE.SphereGeometry(2.75, 16, 12),
    new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.28,
      wireframe: true,
    }),
  );
  shieldBubble.position.y = 1.0;
  shieldBubble.visible = false;
  root.add(shieldBubble);

  // Floating 3D Health Bar above Rival Racers
  const hpBarGroup = new THREE.Group();
  hpBarGroup.position.set(0, 2.95, 0);
  hpBarGroup.visible = showWorldHpBar;
  const hpBg = new THREE.Mesh(
    new THREE.PlaneGeometry(2.3, 0.28),
    new THREE.MeshBasicMaterial({ color: 0x090d16, side: THREE.DoubleSide }),
  );
  const hpFillMat = new THREE.MeshBasicMaterial({ color: 0x22c55e, side: THREE.DoubleSide });
  const hpFillGeo = new THREE.PlaneGeometry(2.14, 0.16);
  const hpFillMesh = new THREE.Mesh(hpFillGeo, hpFillMat);
  hpFillMesh.position.z = 0.02;
  hpBarGroup.add(hpBg, hpFillMesh);

  // Floating 3D Crimson Nemesis Reticle above HP bar
  const nemesisMarker = new THREE.Group();
  nemesisMarker.position.set(0, 0.72, 0);
  const nemDiamond = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.32, 0),
    new THREE.MeshBasicMaterial({ color: 0xff2244 }),
  );
  const nemRing = new THREE.Mesh(
    new THREE.RingGeometry(0.42, 0.54, 16),
    new THREE.MeshBasicMaterial({ color: 0xff4455, side: THREE.DoubleSide }),
  );
  nemesisMarker.add(nemDiamond, nemRing);
  nemesisMarker.visible = false;
  hpBarGroup.add(nemesisMarker);

  root.add(hpBarGroup);

  // Detailed Wheels / Hover-Skis / Tracks
  const frontWheels: THREE.Group[] = [];
  const allWheelSpinners: THREE.Object3D[] = [];

  if (carId === 'air_blade') {
    // Hover-Viper: Twin front grav-turbine skis (NO front wheels) + Twin rear armored crawler tracks
    [-1.12, 1.12].forEach((wx) => {
      const sideSign = Math.sign(wx);
      const frontSki = buildHoverSkiPod(sideSign, mats);
      frontSki.pivot.position.set(wx, 0.34, 1.48);
      root.add(frontSki.pivot);
      frontWheels.push(frontSki.pivot);
      allWheelSpinners.push(frontSki.spinner);

      const rearTrack = buildRearTrackPod(sideSign, mats);
      rearTrack.pivot.position.set(wx * 1.04, 0.32, -1.32);
      root.add(rearTrack.pivot);
      allWheelSpinners.push(...rearTrack.spinners);
    });
  } else if (carId === 'marauder') {
    // V8 Interceptor: Drag stance — sleeker front tires + massive wide rear drag slicks
    [-1.08, 1.08].forEach((wx) => {
      const sideSign = Math.sign(wx);
      const front = buildDetailedWheel(0.42, 0.34, sideSign, 8, mats, { lugHeight: 0.03, shockLength: 0.56 });
      front.pivot.position.set(wx, 0.42, 1.38);
      root.add(front.pivot);
      frontWheels.push(front.pivot);
      allWheelSpinners.push(front.spinner);

      const rear = buildDetailedWheel(0.62, 0.62, sideSign, 10, mats, { lugHeight: 0.035, shockLength: 0.72 });
      rear.pivot.position.set(wx * 1.08, 0.62, -1.36);
      root.add(rear.pivot);
      allWheelSpinners.push(rear.spinner);
    });
  } else if (carId === 'dirt_devil') {
    // Dune Crusher: High-clearance giant mud-lug wheels with long-travel tilted shocks
    [-1.18, 1.18].forEach((wx) => {
      const sideSign = Math.sign(wx);
      [
        { z: 1.38, isFront: true },
        { z: -1.38, isFront: false },
      ].forEach(({ z, isFront }) => {
        const w = buildDetailedWheel(0.56, 0.46, sideSign, 10, mats, {
          lugHeight: 0.07,
          shockTiltX: -sideSign * 0.45,
          shockLength: 0.88,
          beadlock: true,
        });
        w.pivot.position.set(wx, 0.56, z);
        root.add(w.pivot);
        if (isFront) frontWheels.push(w.pivot);
        allWheelSpinners.push(w.spinner);
      });
    });
  } else if (carId === 'battle_trak') {
    // Iron Rhino: 6 oversized heavy armored wheels with beadlock rings
    [-1.22, 1.22].forEach((wx) => {
      const sideSign = Math.sign(wx);
      [1.46, -0.04, -1.52].forEach((wz, rowIdx) => {
        const w = buildDetailedWheel(0.56, 0.48, sideSign, 10, mats, {
          lugHeight: 0.06,
          shockLength: 0.78,
          beadlock: true,
        });
        w.pivot.position.set(wx, 0.56, wz);
        root.add(w.pivot);
        if (rowIdx === 0) frontWheels.push(w.pivot);
        allWheelSpinners.push(w.spinner);
      });
    });
  } else {
    // Havoc Titan: 4 wide-track hyper-racing combat wheels
    [-1.18, 1.18].forEach((wx) => {
      const sideSign = Math.sign(wx);
      [1.36, -1.42].forEach((wz, rowIdx) => {
        const w = buildDetailedWheel(0.5, 0.48, sideSign, 10, mats, {
          lugHeight: 0.035,
          shockLength: 0.66,
        });
        w.pivot.position.set(wx, 0.5, wz);
        root.add(w.pivot);
        if (rowIdx === 0) frontWheels.push(w.pivot);
        allWheelSpinners.push(w.spinner);
      });
    });
  }

  const updatePaint = (newPaint: PaintOption) => {
    primaryMat.color.set(newPaint.primary);
    accentMat.color.set(newPaint.accent);
  };

  const updateHpBar = (ratio: number) => {
    const clamped = Math.max(0.01, Math.min(1, ratio));
    hpFillMesh.scale.x = clamped;
    hpFillMesh.position.x = -(1 - clamped) * 1.07;
    if (clamped > 0.55) hpFillMat.color.setHex(0x22c55e);
    else if (clamped > 0.28) hpFillMat.color.setHex(0xf59e0b);
    else hpFillMat.color.setHex(0xef4444);
  };

  const setDamageFlash = (strength: number, isRed = true) => {
    if (strength <= 0.01) {
      primaryMat.emissive.setHex(0x000000);
      primaryMat.emissiveIntensity = 0;
      accentMat.emissive.setHex(0x000000);
      accentMat.emissiveIntensity = 0;
      return;
    }
    const flashColor = isRed ? 0xff3b30 : 0xfef08a;
    primaryMat.emissive.setHex(flashColor);
    primaryMat.emissiveIntensity = strength * 1.4;
    accentMat.emissive.setHex(0xffffff);
    accentMat.emissiveIntensity = strength * 0.9;
  };

  const defaultFlameHex = carId === 'air_blade' ? 0x38bdf8 : 0xfb923c;
  const setFlameStyle = (mode: 'nitro' | 'drift1' | 'drift2' | 'miniTurbo') => {
    if (mode === 'drift1') {
      flameMat.color.setHex(0x38bdf8);
      flameMat.opacity = 0.85;
    } else if (mode === 'drift2') {
      flameMat.color.setHex(0xff3b30);
      flameMat.opacity = 0.96;
    } else if (mode === 'miniTurbo') {
      flameMat.color.setHex(0xfef08a);
      flameMat.opacity = 0.98;
    } else {
      flameMat.color.setHex(defaultFlameHex);
      flameMat.opacity = 0.92;
    }
  };

  const setNemesis = (active: boolean) => {
    nemesisMarker.visible = active;
  };

  return {
    root,
    bodyGroup,
    frontWheels,
    allWheelSpinners,
    nitroFlames,
    jumpJets,
    exhaustOffsets,
    headlightLights,
    shieldBubble,
    hpBarGroup,
    hpFillMesh,
    hpFillMat,
    nemesisMarker,
    primaryMat,
    accentMat,
    updatePaint,
    updateHpBar,
    setDamageFlash,
    setFlameStyle,
    setNemesis,
  };
}

export function buildProjectileMesh(kind: FrontWeaponId): THREE.Group {
  const g = new THREE.Group();
  if (kind === 'plasma') {
    const bolt = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.14, 0.9, 4, 8),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8 }),
    );
    bolt.rotation.x = Math.PI / 2;
    g.add(bolt);
    return g;
  }

  if (kind === 'laser') {
    const outerMat = new THREE.MeshBasicMaterial({
      color: 0x22d3ee,
      transparent: true,
      opacity: 0.72,
    });
    const coreMat = new THREE.MeshBasicMaterial({ color: 0xf8fafc });
    const outer = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 2.8, 8), outerMat);
    outer.rotation.x = Math.PI / 2;
    const core = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.65, 8), coreMat);
    core.rotation.x = Math.PI / 2;
    g.add(outer, core);
    return g;
  }

  if (kind === 'scatter') {
    const rocket = new THREE.Mesh(
      new THREE.CylinderGeometry(0.13, 0.16, 0.95, 8),
      new THREE.MeshStandardMaterial({ color: 0xf97316, emissive: 0xea580c, emissiveIntensity: 1.4 }),
    );
    rocket.rotation.x = Math.PI / 2;
    const tip = new THREE.Mesh(
      new THREE.ConeGeometry(0.17, 0.34, 8),
      new THREE.MeshBasicMaterial({ color: 0xfef08a }),
    );
    tip.rotation.x = Math.PI / 2;
    tip.position.z = 0.62;
    g.add(rocket, tip);
    return g;
  }

  // Heavy KO-800 Missile
  const body = new THREE.Mesh(
    new THREE.CylinderGeometry(0.16, 0.18, 1.35, 8),
    new THREE.MeshStandardMaterial({ color: 0xf8fafc, metalness: 0.7, roughness: 0.25 }),
  );
  body.rotation.x = Math.PI / 2;
  const cone = new THREE.Mesh(
    new THREE.ConeGeometry(0.19, 0.42, 8),
    new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xdc2626, emissiveIntensity: 1.6 }),
  );
  cone.rotation.x = Math.PI / 2;
  cone.position.z = 0.85;
  const glow = new THREE.Mesh(
    new THREE.SphereGeometry(0.24, 8, 8),
    new THREE.MeshBasicMaterial({ color: 0xfacc15 }),
  );
  glow.position.z = -0.68;
  g.add(body, cone, glow);
  return g;
}

export function buildLaserBeamMesh(colorHex = 0x22d3ee): {
  group: THREE.Group;
  coreMat: THREE.MeshBasicMaterial;
  outerMat: THREE.MeshBasicMaterial;
} {
  const group = new THREE.Group();

  const outerGeo = new THREE.CylinderGeometry(0.26, 0.26, 1, 10, 1, true);
  outerGeo.rotateX(Math.PI / 2);
  outerGeo.translate(0, 0, 0.5);
  const outerMat = new THREE.MeshBasicMaterial({
    color: colorHex,
    transparent: true,
    opacity: 0.68,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const outer = new THREE.Mesh(outerGeo, outerMat);

  const coreGeo = new THREE.CylinderGeometry(0.085, 0.085, 1, 8, 1, false);
  coreGeo.rotateX(Math.PI / 2);
  coreGeo.translate(0, 0, 0.5);
  const coreMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.96,
    depthWrite: false,
  });
  const core = new THREE.Mesh(coreGeo, coreMat);

  group.add(outer, core);
  return { group, coreMat, outerMat };
}

export function buildTrapMesh(kind: RearWeaponId): THREE.Group {
  const g = new THREE.Group();

  if (kind === 'oil') {
    const slick = new THREE.Mesh(
      new THREE.CircleGeometry(2.35, 16),
      new THREE.MeshStandardMaterial({
        color: 0x0b1220,
        roughness: 0.06,
        metalness: 0.7,
        polygonOffset: true,
        polygonOffsetFactor: -1,
      }),
    );
    slick.rotation.x = -Math.PI / 2;
    slick.position.y = 0.08;
    const rim = new THREE.Mesh(
      new THREE.RingGeometry(1.9, 2.25, 16),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.65, side: THREE.DoubleSide }),
    );
    rim.rotation.x = -Math.PI / 2;
    rim.position.y = 0.09;
    g.add(slick, rim);
    return g;
  }

  if (kind === 'repulsor') {
    const pad = new THREE.Mesh(
      new THREE.CylinderGeometry(1.25, 1.45, 0.18, 12),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.35, metalness: 0.8 }),
    );
    pad.position.y = 0.09;
    const coil = new THREE.Mesh(
      new THREE.TorusGeometry(0.95, 0.14, 8, 16),
      new THREE.MeshBasicMaterial({ color: 0xf43f5e }),
    );
    coil.rotation.x = Math.PI / 2;
    coil.position.y = 0.22;
    g.add(pad, coil);
    return g;
  }

  if (kind === 'cluster') {
    const core = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.55, 1),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.85, roughness: 0.25, emissive: 0xff1a00, emissiveIntensity: 0.6 }),
    );
    core.position.y = 0.52;
    g.add(core);
    return g;
  }

  // Spiked Landmine (strictly bottom-center at y=0)
  const base = new THREE.Mesh(
    new THREE.CylinderGeometry(0.7, 0.85, 0.24, 10),
    new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.45, metalness: 0.78 }),
  );
  base.position.y = 0.12;
  const beacon = new THREE.Mesh(
    new THREE.SphereGeometry(0.28, 10, 8),
    new THREE.MeshBasicMaterial({ color: 0xef4444 }),
  );
  beacon.position.y = 0.28;
  g.add(base, beacon);
  return g;
}

export function buildPickupMesh(kind: 'ammo' | 'repair' | 'cash' | 'nitro'): THREE.Group {
  const g = new THREE.Group();
  const color =
    kind === 'ammo'
      ? 0xf97316
      : kind === 'repair'
      ? 0x22c55e
      : kind === 'nitro'
      ? 0x38bdf8
      : 0xfacc15;
  const coreGeo =
    kind === 'nitro'
      ? new THREE.CylinderGeometry(0.42, 0.42, 1.35, 8)
      : new THREE.OctahedronGeometry(0.82, 0);
  const box = new THREE.Mesh(
    coreGeo,
    new THREE.MeshStandardMaterial({
      color,
      emissive: color,
      emissiveIntensity: 1.55,
      roughness: 0.18,
      metalness: 0.55,
    }),
  );
  box.position.y = 1.25;
  if (kind === 'nitro') box.rotation.z = 0.32;

  const holoRing = new THREE.Mesh(
    new THREE.TorusGeometry(1.12, 0.06, 6, 20),
    new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.72 }),
  );
  holoRing.rotation.x = Math.PI / 2;
  holoRing.position.y = 1.25;
  g.add(box, holoRing);
  return g;
}

export function buildExplosiveBarrelCluster(): THREE.Group {
  const g = new THREE.Group();
  const redMat = new THREE.MeshStandardMaterial({
    color: 0xdc2626,
    emissive: 0x7f1d1d,
    emissiveIntensity: 0.35,
    roughness: 0.38,
    metalness: 0.45,
  });
  const bandMat = new THREE.MeshBasicMaterial({ color: 0xfacc15 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.6, metalness: 0.7 });

  const offsets: Array<[number, number, number]> = [
    [0, 0.78, 0],
    [-0.68, 0.78, 0.42],
    [0.68, 0.78, 0.42],
  ];
  offsets.forEach(([bx, by, bz]) => {
    const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.46, 1.52, 12), redMat);
    drum.position.set(bx, by, bz);
    drum.castShadow = true;
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.48, 0.24, 12), bandMat);
    band.position.set(bx, by + 0.16, bz);
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.47, 0.47, 0.1, 12), darkMat);
    cap.position.set(bx, by + 0.76, bz);
    g.add(drum, band, cap);
  });

  const beacon = new THREE.Mesh(
    new THREE.SphereGeometry(0.22, 8, 8),
    new THREE.MeshBasicMaterial({ color: 0xff5500 }),
  );
  beacon.position.set(0, 1.72, 0.15);
  g.add(beacon);
  return g;
}

export function buildThermalHazardMesh(accentHex: number): {
  group: THREE.Group;
  core: THREE.Mesh;
  beam: THREE.Mesh;
  ringMat: THREE.MeshBasicMaterial;
  beamMat: THREE.MeshBasicMaterial;
} {
  const group = new THREE.Group();
  const baseMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.45,
    metalness: 0.78,
  });
  const base = new THREE.Mesh(new THREE.CylinderGeometry(2.5, 2.8, 0.22, 16), baseMat);
  base.position.y = 0.11;

  const ringMat = new THREE.MeshBasicMaterial({
    color: 0xf59e0b,
    transparent: true,
    opacity: 0.85,
    side: THREE.DoubleSide,
  });
  const ring = new THREE.Mesh(new THREE.RingGeometry(1.85, 2.45, 20), ringMat);
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.24;

  const core = new THREE.Mesh(
    new THREE.CylinderGeometry(1.45, 1.65, 0.26, 14),
    new THREE.MeshBasicMaterial({ color: accentHex }),
  );
  core.position.y = 0.16;

  const beamMat = new THREE.MeshBasicMaterial({
    color: 0xff4500,
    transparent: true,
    opacity: 0.78,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.9, 9.5, 14, 1, true), beamMat);
  beam.position.y = 4.85;
  beam.visible = false;

  group.add(base, ring, core, beam);
  return { group, core, beam, ringMat, beamMat };
}

export function buildOverheadTrussArch(
  width: number,
  accentHex: number,
  planetId: PlanetId = 'chem_vi',
  textures?: ProceduralTextures,
  isStartFinish = false,
): THREE.Group {
  const g = new THREE.Group();
  const steelMat = new THREE.MeshStandardMaterial({
    color: planetId === 'drakonis' ? 0x3b4d68 : planetId === 'new_mojave' ? 0x241d29 : 0x333c4a,
    map: textures?.metalPanel ?? null,
    bumpMap: textures?.metalBump ?? null,
    bumpScale: 0.04,
    roughness: 0.45,
    metalness: 0.78,
  });
  const darkSteelMat = new THREE.MeshStandardMaterial({
    color: 0x111827,
    roughness: 0.55,
    metalness: 0.8,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: accentHex,
    map: textures?.hazardStripe ?? null,
    roughness: 0.35,
    metalness: 0.55,
  });
  const lampMat = new THREE.MeshBasicMaterial({ color: accentHex });

  const half = width * 0.5 + 1.6;
  [-half, half].forEach((x) => {
    // Stepped concrete-steel footing with bumper collar
    const baseFoot = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.75, 2.5), darkSteelMat);
    baseFoot.position.set(x, 0.37, 0);
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(1.85, 1.35, 1.95), trimMat);
    plinth.position.set(x, 1.1, 0);

    // Quad-chord lattice vertical pylon instead of a solid rectangle
    const colOffsets = [
      [-0.45, -0.45],
      [0.45, -0.45],
      [-0.45, 0.45],
      [0.45, 0.45],
    ];
    colOffsets.forEach(([ox, oz]) => {
      const chord = new THREE.Mesh(new THREE.BoxGeometry(0.24, 8.6, 0.24), steelMat);
      chord.position.set(x + ox, 5.6, oz);
      chord.castShadow = true;
      g.add(chord);
    });
    // Cross-bracing rings up the pylon
    [2.6, 4.6, 6.6, 8.6].forEach((by) => {
      const brace = new THREE.Mesh(new THREE.BoxGeometry(1.22, 0.28, 1.22), darkSteelMat);
      brace.position.set(x, by, 0);
      g.add(brace);
      addTubeSegment(g, x - 0.45, by - 0.8, 0.45, x + 0.45, by + 0.8, 0.45, 0.06, steelMat, 6);
      addTubeSegment(g, x + 0.45, by - 0.8, -0.45, x - 0.45, by + 0.8, -0.45, 0.06, steelMat, 6);
    });
    const band = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.55, 1.4), lampMat);
    band.position.set(x, 7.8, 0);
    g.add(baseFoot, plinth, band);
  });

  // Main upper multi-chord truss gantry + catwalk deck + safety handrails
  const lowerBeam = new THREE.Mesh(new THREE.BoxGeometry(width + 5.2, 0.52, 1.75), darkSteelMat);
  lowerBeam.position.set(0, 8.85, 0);
  lowerBeam.castShadow = true;
  const upperBeam = new THREE.Mesh(new THREE.BoxGeometry(width + 5.6, 0.48, 1.55), steelMat);
  upperBeam.position.set(0, 10.25, 0);
  upperBeam.castShadow = true;
  const catwalkRail = new THREE.Mesh(new THREE.BoxGeometry(width + 4.8, 0.14, 1.8), trimMat);
  catwalkRail.position.set(0, 10.95, 0);
  g.add(lowerBeam, upperBeam, catwalkRail);

  // Diagonal truss webbing along the span
  const trussSegments = 10;
  const spanW = width + 3.2;
  for (let i = 0; i < trussSegments; i++) {
    const x0 = -spanW * 0.5 + (i / trussSegments) * spanW;
    const x1 = -spanW * 0.5 + ((i + 1) / trussSegments) * spanW;
    const xm = (x0 + x1) * 0.5;
    [-0.68, 0.68].forEach((zOff) => {
      addTubeSegment(g, x0, 8.9, zOff, xm, 10.2, zOff, 0.08, steelMat, 6);
      addTubeSegment(g, xm, 10.2, zOff, x1, 8.9, zOff, 0.08, steelMat, 6);
    });
  }

  // Glowing Holographic / LED Scoreboard Banner
  const bannerMat = textures?.scoreboardBanner
    ? new THREE.MeshBasicMaterial({ map: textures.scoreboardBanner })
    : lampMat;
  const boardFrame = new THREE.Mesh(new THREE.BoxGeometry(11.4, 2.55, 1.95), darkSteelMat);
  boardFrame.position.set(0, 10.05, 0);
  g.add(boardFrame);
  [-1.0, 1.0].forEach((zSide) => {
    const screen = new THREE.Mesh(new THREE.PlaneGeometry(10.6, 2.15), bannerMat);
    screen.position.set(0, 10.05, zSide);
    if (zSide < 0) screen.rotation.y = Math.PI;
    g.add(screen);
  });

  // Start/Finish Countdown Signal Lights + Track Floodlights
  if (isStartFinish) {
    const sigBox = new THREE.Mesh(new THREE.BoxGeometry(6.4, 0.85, 2.15), darkSteelMat);
    sigBox.position.set(0, 8.2, 0);
    g.add(sigBox);
    const sigColors = [0xef4444, 0xef4444, 0xf59e0b, 0x22c55e, 0x22c55e];
    [-2.2, -1.1, 0, 1.1, 2.2].forEach((lx, idx) => {
      [-1.1, 1.1].forEach((lz) => {
        const bulb = new THREE.Mesh(
          new THREE.CylinderGeometry(0.24, 0.24, 0.14, 10),
          new THREE.MeshBasicMaterial({ color: sigColors[idx] }),
        );
        bulb.rotation.x = Math.PI / 2;
        bulb.position.set(lx, 8.2, lz);
        g.add(bulb);
      });
    });
  }

  if (planetId === 'chem_vi') {
    // Twin industrial refinery overhead pipelines with flange collars
    [-0.52, 0.52].forEach((zOff) => {
      const pipe = new THREE.Mesh(
        new THREE.CylinderGeometry(0.4, 0.4, width + 6.0, 10),
        new THREE.MeshStandardMaterial({ color: 0x9a3412, metalness: 0.65, roughness: 0.4 }),
      );
      pipe.rotation.z = Math.PI / 2;
      pipe.position.set(0, 11.45, zOff);
      g.add(pipe);
      [-width * 0.35, width * 0.35].forEach((fx) => {
        const flange = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.56, 0.32, 10), darkSteelMat);
        flange.rotation.z = Math.PI / 2;
        flange.position.set(fx, 11.45, zOff);
        g.add(flange);
      });
    });
  } else if (planetId === 'drakonis') {
    [-half, half].forEach((x) => {
      const spire = new THREE.Mesh(
        new THREE.ConeGeometry(0.95, 3.8, 5),
        new THREE.MeshStandardMaterial({
          color: 0x7dd3fc,
          emissive: 0x0284c7,
          emissiveIntensity: 0.7,
          roughness: 0.18,
          metalness: 0.2,
        }),
      );
      spire.position.set(x, 11.6, 0);
      g.add(spire);
    });
  } else {
    [-width * 0.28, width * 0.28].forEach((x) => {
      const reactor = new THREE.Mesh(
        new THREE.CylinderGeometry(0.65, 0.85, 2.2, 8),
        new THREE.MeshStandardMaterial({
          color: 0x18181b,
          emissive: 0xea580c,
          emissiveIntensity: 1.25,
          roughness: 0.3,
        }),
      );
      reactor.position.set(x, 11.5, 0);
      g.add(reactor);
    });
  }

  [-width * 0.32, width * 0.32].forEach((x) => {
    const housing = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.45, 1.55), darkSteelMat);
    housing.position.set(x, 8.48, 0);
    const light = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.22, 1.35), lampMat);
    light.position.set(x, 8.28, 0);
    g.add(housing, light);
  });
  return g;
}

export function buildFloodlightTower(accentHex: number, textures?: ProceduralTextures): THREE.Group {
  const g = new THREE.Group();
  const poleMat = new THREE.MeshStandardMaterial({
    color: 0x263143,
    map: textures?.metalPanel ?? null,
    roughness: 0.52,
    metalness: 0.78,
  });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.6, metalness: 0.7 });
  const trimMat = new THREE.MeshStandardMaterial({
    color: accentHex,
    map: textures?.hazardStripe ?? null,
    roughness: 0.45,
  });
  const bulbMat = new THREE.MeshBasicMaterial({ color: 0xfef9c3 });
  const beaconMat = new THREE.MeshBasicMaterial({ color: accentHex });

  // Stepped octagonal footing + junction cabinet
  const footing = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.38, 0.9, 8), darkMat);
  footing.position.y = 0.45;
  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.95, 0.85, 8), trimMat);
  collar.position.y = 1.28;
  const cabinet = new THREE.Mesh(new THREE.BoxGeometry(0.85, 1.15, 0.65), poleMat);
  cabinet.position.set(0.72, 1.45, 0);
  g.add(footing, collar, cabinet);

  // Tapered lattice mast (4 angled legs + cross collars)
  [
    [-0.32, -0.32],
    [0.32, -0.32],
    [-0.32, 0.32],
    [0.32, 0.32],
  ].forEach(([ox, oz]) => {
    addTubeSegment(g, ox * 1.4, 1.4, oz * 1.4, ox * 0.7, 13.8, oz * 0.7, 0.1, poleMat, 6);
  });
  [3.6, 6.2, 8.8, 11.4, 13.6].forEach((cy) => {
    const t = 1 - (cy - 1.4) / 14.5;
    const w = 0.78 * t + 0.35;
    const ring = new THREE.Mesh(new THREE.BoxGeometry(w, 0.18, w), darkMat);
    ring.position.y = cy;
    g.add(ring);
  });

  // Armored floodlight hood + 4 individual reflector lamps + top warning beacon
  const arm = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.4, 1.6), darkMat);
  arm.position.set(0, 14.0, 0.5);
  const head = new THREE.Mesh(new THREE.BoxGeometry(4.2, 1.35, 0.85), poleMat);
  head.position.set(0, 14.3, 1.0);
  head.rotation.x = 0.25;
  head.castShadow = true;
  g.add(arm, head);

  [-1.35, -0.45, 0.45, 1.35].forEach((lx) => {
    const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.85, 0.18), bulbMat);
    lamp.position.set(lx, 14.22, 1.42);
    lamp.rotation.x = 0.25;
    g.add(lamp);
  });

  const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.28, 8, 8), beaconMat);
  beacon.position.set(0, 15.2, 0.9);
  g.add(beacon);

  return g;
}

export function buildSpectatorGrandstand(accentHex: number, textures?: ProceduralTextures): THREE.Group {
  const g = new THREE.Group();
  const concreteMat = new THREE.MeshStandardMaterial({
    color: 0x475569,
    map: textures?.metalPanel ?? null,
    bumpMap: textures?.metalBump ?? null,
    bumpScale: 0.03,
    roughness: 0.78,
    metalness: 0.25,
  });
  const steelMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.45, metalness: 0.78 });
  const trimMat = new THREE.MeshStandardMaterial({
    color: accentHex,
    map: textures?.hazardStripe ?? null,
    roughness: 0.4,
  });
  const neonMat = new THREE.MeshBasicMaterial({ color: accentHex });
  const bannerMat = textures?.scoreboardBanner
    ? new THREE.MeshBasicMaterial({ map: textures.scoreboardBanner })
    : neonMat;

  // Concrete foundation wall + side end-walls + 4 tiered bleacher decks
  const baseWall = new THREE.Mesh(new THREE.BoxGeometry(20.6, 0.9, 7.6), steelMat);
  baseWall.position.set(0, 0.45, 2.7);
  g.add(baseWall);

  for (let tier = 0; tier < 4; tier++) {
    const step = new THREE.Mesh(new THREE.BoxGeometry(20, 0.95, 1.9), concreteMat);
    step.position.set(0, 0.8 + tier * 0.95, tier * 1.65);
    step.castShadow = true;
    step.receiveShadow = true;
    g.add(step);

    // Glowing edge trim on every alternate tier
    if (tier % 2 === 1) {
      const strip = new THREE.Mesh(new THREE.BoxGeometry(19.8, 0.14, 0.12), neonMat);
      strip.position.set(0, 1.2 + tier * 0.95, tier * 1.65 - 0.96);
      g.add(strip);
    }
  }

  // Side armored retaining end-walls
  [-10.1, 10.1].forEach((sx) => {
    const wall = new THREE.Mesh(new THREE.BoxGeometry(0.45, 4.4, 7.2), steelMat);
    wall.position.set(sx, 2.2, 2.7);
    const cap = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.25, 7.3), trimMat);
    cap.position.set(sx, 4.45, 2.7);
    g.add(wall, cap);
  });

  // Rear lattice pillars + angled press box + ribbed roof canopy
  [-8.5, 0, 8.5].forEach((x) => {
    const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.68, 8.4, 0.72), steelMat);
    pillar.position.set(x, 4.2, 5.9);
    pillar.castShadow = true;
    g.add(pillar);
    addTubeSegment(g, x, 4.4, 5.9, x, 8.2, 2.2, 0.14, steelMat, 6);
  });

  const pressBox = new THREE.Mesh(new THREE.BoxGeometry(9.2, 1.85, 2.4), steelMat);
  pressBox.position.set(0, 6.2, 5.2);
  const pressGlass = new THREE.Mesh(
    new THREE.BoxGeometry(8.2, 0.95, 0.16),
    new THREE.MeshBasicMaterial({ color: 0x38bdf8 }),
  );
  pressGlass.position.set(0, 6.25, 3.96);
  g.add(pressBox, pressGlass);

  const roof = new THREE.Mesh(new THREE.BoxGeometry(21.4, 0.45, 7.8), steelMat);
  roof.position.set(0, 8.4, 3.0);
  roof.rotation.x = 0.12;
  roof.castShadow = true;
  const trim = new THREE.Mesh(new THREE.BoxGeometry(21.5, 0.3, 0.32), neonMat);
  trim.position.set(0, 7.95, -0.85);
  const frontBanner = new THREE.Mesh(new THREE.PlaneGeometry(13.5, 1.35), bannerMat);
  frontBanner.position.set(0, 8.65, -0.95);
  frontBanner.rotation.y = Math.PI;
  g.add(roof, trim, frontBanner);

  return g;
}

export function buildFuelTankComplex(accentHex: number, textures: ProceduralTextures): THREE.Group {
  const g = new THREE.Group();
  const metalMat = new THREE.MeshStandardMaterial({
    color: 0x64748b,
    map: textures.metalPanel,
    bumpMap: textures.metalBump,
    bumpScale: 0.05,
    metalness: 0.72,
    roughness: 0.42,
  });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.75, roughness: 0.55 });
  const pipeMat = new THREE.MeshStandardMaterial({ color: 0x9a3412, metalness: 0.6, roughness: 0.45 });
  const hazMat = new THREE.MeshStandardMaterial({ map: textures.hazardStripe, roughness: 0.48, metalness: 0.25 });
  const glowMat = new THREE.MeshBasicMaterial({ color: accentHex });

  // Stepped concrete-steel containment bund platform
  const slab = new THREE.Mesh(new THREE.BoxGeometry(14.6, 1.1, 9.6), darkMat);
  slab.position.set(0, 0.55, 0);
  slab.receiveShadow = true;
  const bundTrim = new THREE.Mesh(new THREE.BoxGeometry(14.9, 0.35, 9.9), hazMat);
  bundTrim.position.set(0, 1.12, 0);
  g.add(slab, bundTrim);

  // Twin vertical pressurized storage silos with domed caps, rib rings & level gauges
  [-3.8, 3.8].forEach((tx, idx) => {
    const h = idx === 0 ? 12.5 : 10.5;
    const r = idx === 0 ? 3.2 : 2.8;
    const body = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 16), metalMat);
    body.position.set(tx, 1.2 + h * 0.5, 0);
    body.castShadow = true;
    const dome = new THREE.Mesh(new THREE.SphereGeometry(r, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.5), metalMat);
    dome.position.set(tx, 1.2 + h, 0);
    const band = new THREE.Mesh(new THREE.CylinderGeometry(r + 0.08, r + 0.08, 1.4, 16), hazMat);
    band.position.set(tx, 1.2 + h * 0.72, 0);
    const rib = new THREE.Mesh(new THREE.TorusGeometry(r + 0.06, 0.14, 6, 18), darkMat);
    rib.rotation.x = Math.PI / 2;
    rib.position.set(tx, 1.2 + h * 0.38, 0);
    const gauge = new THREE.Mesh(new THREE.BoxGeometry(0.28, h * 0.6, 0.25), glowMat);
    gauge.position.set(tx, 1.2 + h * 0.48, r + 0.04);
    g.add(body, dome, band, rib, gauge);
  });

  // Overhead connecting manifold bridge + dual steel pipelines + vertical riser pipes
  const bridge = new THREE.Mesh(new THREE.BoxGeometry(8.2, 0.35, 1.6), darkMat);
  bridge.position.set(0, 10.8, 0);
  g.add(bridge);
  [-0.45, 0.45].forEach((pz) => {
    addTubeSegment(g, -3.8, 11.4, pz, 3.8, 11.4, pz, 0.32, pipeMat, 10);
    addTubeSegment(g, 0, 1.2, pz * 3.5, 0, 11.4, pz, 0.24, pipeMat, 8);
  });
  // Exhaust chimney stack on tank 1
  const stack = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.55, 4.2, 10), darkMat);
  stack.position.set(-4.6, 15.8, -1.2);
  const stackBeacon = new THREE.Mesh(new THREE.SphereGeometry(0.26, 8, 8), glowMat);
  stackBeacon.position.set(-4.6, 18.0, -1.2);
  g.add(stack, stackBeacon);

  return g;
}

export function buildCommsTower(
  accentHex: number,
  textures: ProceduralTextures,
): { group: THREE.Group; beacons: THREE.Mesh[] } {
  const group = new THREE.Group();
  const beacons: THREE.Mesh[] = [];
  const steelMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    map: textures.metalPanel,
    metalness: 0.8,
    roughness: 0.38,
  });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.75, roughness: 0.55 });
  const dishMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.5, roughness: 0.35 });
  const hazMat = new THREE.MeshStandardMaterial({ map: textures.hazardStripe, roughness: 0.5 });

  // Reinforced concrete/steel bunker base with vent louvers
  const bunker = new THREE.Mesh(new THREE.BoxGeometry(6.8, 2.4, 6.8), darkMat);
  bunker.position.set(0, 1.2, 0);
  bunker.castShadow = true;
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.4, 7.2), hazMat);
  plinth.position.set(0, 2.45, 0);
  group.add(bunker, plinth);

  // Tapered 4-leg lattice spire (22m tall)
  const baseHalf = 2.4;
  const topHalf = 0.65;
  const hTop = 21.0;
  [
    [-1, -1],
    [1, -1],
    [-1, 1],
    [1, 1],
  ].forEach(([sx, sz]) => {
    addTubeSegment(
      group,
      sx * baseHalf,
      2.5,
      sz * baseHalf,
      sx * topHalf,
      hTop,
      sz * topHalf,
      0.18,
      steelMat,
      6,
    );
  });

  // Tiered horizontal platforms + X-braces
  [6.5, 11.5, 16.5, 20.6].forEach((y, tierIdx) => {
    const t = (y - 2.5) / (hTop - 2.5);
    const hw = THREE.MathUtils.lerp(baseHalf, topHalf, t) + 0.35;
    const plat = new THREE.Mesh(new THREE.BoxGeometry(hw * 2, 0.28, hw * 2), darkMat);
    plat.position.y = y;
    group.add(plat);
    if (tierIdx < 3) {
      const yNext = y + 4.8;
      const tNext = (yNext - 2.5) / (hTop - 2.5);
      const hwN = THREE.MathUtils.lerp(baseHalf, topHalf, tNext);
      const hwC = hw - 0.35;
      addTubeSegment(group, -hwC, y, hwC, hwN, yNext, hwN, 0.08, steelMat, 5);
      addTubeSegment(group, hwC, y, hwC, -hwN, yNext, hwN, 0.08, steelMat, 5);
      addTubeSegment(group, -hwC, y, -hwC, hwN, yNext, -hwN, 0.08, steelMat, 5);
      addTubeSegment(group, hwC, y, -hwC, -hwN, yNext, -hwN, 0.08, steelMat, 5);
    }
  });

  // Parabolic radar dishes on upper platform
  [-1.1, 1.1].forEach((dx, i) => {
    const dish = new THREE.Mesh(new THREE.ConeGeometry(1.45, 0.65, 14, 1, true), dishMat);
    dish.position.set(dx, 17.8, i === 0 ? 1.15 : -1.15);
    dish.rotation.x = i === 0 ? -Math.PI * 0.42 : Math.PI * 0.42;
    group.add(dish);
  });

  // Whip antenna spire + blinking warning beacons
  const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.16, 5.2, 6), steelMat);
  spire.position.set(0, hTop + 2.6, 0);
  group.add(spire);

  [
    [0, hTop + 5.3, 0],
    [-1.0, 16.9, 1.0],
    [1.0, 16.9, -1.0],
  ].forEach(([bx, by, bz]) => {
    const bMat = new THREE.MeshBasicMaterial({ color: accentHex });
    const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.32, 8, 8), bMat);
    beacon.position.set(bx, by, bz);
    group.add(beacon);
    beacons.push(beacon);
  });

  return { group, beacons };
}

export function buildVentilationShaft(
  accentHex: number,
  textures: ProceduralTextures,
): { group: THREE.Group; rotor: THREE.Group } {
  const group = new THREE.Group();
  const housingMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    map: textures.metalPanel,
    bumpMap: textures.metalBump,
    bumpScale: 0.04,
    metalness: 0.72,
    roughness: 0.45,
  });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.7, roughness: 0.6 });
  const hazMat = new THREE.MeshStandardMaterial({ map: textures.hazardStripe, roughness: 0.45 });
  const glowMat = new THREE.MeshBasicMaterial({ color: accentHex });

  // Angled intake housing block with buttresses
  const base = new THREE.Mesh(new THREE.BoxGeometry(7.2, 4.2, 6.2), housingMat);
  base.position.set(0, 2.1, 0);
  base.castShadow = true;
  const collar = new THREE.Mesh(new THREE.BoxGeometry(7.6, 0.45, 6.6), hazMat);
  collar.position.set(0, 4.25, 0);
  const shroud = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 3.1, 1.6, 12), darkMat);
  shroud.position.set(0, 5.0, 0);
  group.add(base, collar, shroud);

  // Side buttress ribs + glowing vent exhaust strips
  [-3.6, 3.6].forEach((sx) => {
    const rib = new THREE.Mesh(new THREE.BoxGeometry(0.55, 3.6, 5.4), darkMat);
    rib.position.set(sx, 1.8, 0);
    const glowStrip = new THREE.Mesh(new THREE.BoxGeometry(0.16, 2.2, 0.35), glowMat);
    glowStrip.position.set(sx + Math.sign(sx) * 0.25, 2.0, 0);
    group.add(rib, glowStrip);
  });

  // Spinning 6-blade heavy industrial turbine fan inside top shroud
  const rotor = new THREE.Group();
  rotor.position.set(0, 4.95, 0);
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.62, 0.55, 10), darkMat);
  rotor.add(hub);
  for (let b = 0; b < 6; b++) {
    const blade = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.08, 0.44), housingMat);
    const a = (b / 6) * Math.PI * 2;
    blade.position.set(Math.cos(a) * 1.15, 0, Math.sin(a) * 1.15);
    blade.rotation.y = -a;
    blade.rotation.x = 0.32;
    rotor.add(blade);
  }
  group.add(rotor);

  // Protective top grille bars across the shroud
  [-1.2, 0, 1.2].forEach((gz) => {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(5.0, 0.14, 0.16), darkMat);
    bar.position.set(0, 5.82, gz);
    group.add(bar);
  });

  return { group, rotor };
}

export function buildPowerGenerator(
  accentHex: number,
  textures: ProceduralTextures,
): { group: THREE.Group; core: THREE.Mesh } {
  const group = new THREE.Group();
  const frameMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    map: textures.metalPanel,
    bumpMap: textures.metalBump,
    bumpScale: 0.04,
    metalness: 0.78,
    roughness: 0.42,
  });
  const coilMat = new THREE.MeshStandardMaterial({ color: 0xb45309, metalness: 0.85, roughness: 0.25 });
  const hazMat = new THREE.MeshStandardMaterial({ map: textures.hazardStripe, roughness: 0.45 });
  const coreMat = new THREE.MeshStandardMaterial({
    color: accentHex,
    emissive: accentHex,
    emissiveIntensity: 1.8,
    roughness: 0.15,
    metalness: 0.2,
  });

  // Heavy stepped base plinth
  const base = new THREE.Mesh(new THREE.BoxGeometry(7.8, 1.2, 7.8), frameMat);
  base.position.set(0, 0.6, 0);
  const trim = new THREE.Mesh(new THREE.BoxGeometry(8.1, 0.3, 8.1), hazMat);
  trim.position.set(0, 1.25, 0);
  const cap = new THREE.Mesh(new THREE.BoxGeometry(6.2, 0.9, 6.2), frameMat);
  cap.position.set(0, 8.2, 0);
  cap.castShadow = true;
  group.add(base, trim, cap);

  // Glowing central plasma reactor cylinder + containment rings
  const core = new THREE.Mesh(new THREE.CylinderGeometry(1.45, 1.45, 6.4, 16), coreMat);
  core.position.set(0, 4.6, 0);
  group.add(core);

  [2.5, 4.6, 6.7].forEach((ry) => {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1.85, 0.18, 8, 20), coilMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.set(0, ry, 0);
    group.add(ring);
  });

  // 4 armored corner capacitor pylons + copper cooling fins
  [
    [-2.4, -2.4],
    [2.4, -2.4],
    [-2.4, 2.4],
    [2.4, 2.4],
  ].forEach(([px, pz]) => {
    const pylon = new THREE.Mesh(new THREE.BoxGeometry(1.05, 6.6, 1.05), frameMat);
    pylon.position.set(px, 4.6, pz);
    pylon.castShadow = true;
    group.add(pylon);
    addTubeSegment(group, px * 0.72, 2.0, pz * 0.72, px * 0.72, 7.5, pz * 0.72, 0.14, coilMat, 6);
  });

  return { group, core };
}

export function buildShoulderProp(
  kind: 'barrels' | 'jersey' | 'sign' | 'wreck',
  accentHex: number,
  textures: ProceduralTextures,
): THREE.Group {
  const g = new THREE.Group();
  const metalMat = new THREE.MeshStandardMaterial({
    color: 0x475569,
    map: textures.metalPanel,
    metalness: 0.7,
    roughness: 0.45,
  });
  const hazMat = new THREE.MeshStandardMaterial({ map: textures.hazardStripe, roughness: 0.45 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.6, roughness: 0.55 });
  const glowMat = new THREE.MeshBasicMaterial({ color: accentHex });

  if (kind === 'barrels') {
    const pallet = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.18, 2.2), darkMat);
    pallet.position.y = 0.09;
    g.add(pallet);
    [
      [-0.55, 0.75, -0.35, 0],
      [0.55, 0.75, -0.35, 0],
      [0.05, 0.55, 0.58, 0.28],
    ].forEach(([bx, by, bz, tilt], i) => {
      const drum = new THREE.Mesh(
        new THREE.CylinderGeometry(0.46, 0.46, 1.25, 12),
        i === 1 ? hazMat : new THREE.MeshStandardMaterial({ color: i === 0 ? 0xb91c1c : 0x0369a1, roughness: 0.42, metalness: 0.45 }),
      );
      drum.position.set(bx, by, bz);
      drum.rotation.z = tilt;
      drum.castShadow = true;
      const rib = new THREE.Mesh(new THREE.TorusGeometry(0.47, 0.04, 6, 12), darkMat);
      rib.rotation.x = Math.PI / 2;
      rib.position.y = 0.2;
      drum.add(rib);
      g.add(drum);
    });
    return g;
  }

  if (kind === 'jersey') {
    // Profiled concrete Jersey barrier (not a bare cube)
    const shape = new THREE.Shape();
    shape.moveTo(-0.48, 0);
    shape.lineTo(0.48, 0);
    shape.lineTo(0.32, 0.34);
    shape.lineTo(0.18, 1.15);
    shape.lineTo(-0.18, 1.15);
    shape.lineTo(-0.32, 0.34);
    shape.closePath();
    const geo = new THREE.ExtrudeGeometry(shape, { depth: 3.4, bevelEnabled: true, bevelThickness: 0.04, bevelSize: 0.04, bevelSegments: 1 });
    geo.rotateY(Math.PI / 2);
    geo.translate(-1.7, 0, 0);
    const block = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.85 }));
    block.castShadow = true;
    const cap = new THREE.Mesh(new THREE.BoxGeometry(3.42, 0.18, 0.42), hazMat);
    cap.position.y = 1.18;
    const beacon = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.24, 0.24), glowMat);
    beacon.position.set(1.4, 1.38, 0);
    g.add(block, cap, beacon);
    return g;
  }

  if (kind === 'sign') {
    [-0.95, 0.95].forEach((lx) => {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.14, 2.8, 6), darkMat);
      leg.position.set(lx, 1.4, 0);
      g.add(leg);
    });
    const frame = new THREE.Mesh(new THREE.BoxGeometry(3.0, 1.5, 0.2), darkMat);
    frame.position.y = 2.4;
    const board = new THREE.Mesh(
      new THREE.PlaneGeometry(2.75, 1.28),
      new THREE.MeshBasicMaterial({ map: textures.cornerSign }),
    );
    board.position.set(0, 2.4, 0.11);
    const strobe = new THREE.Mesh(new THREE.SphereGeometry(0.2, 8, 8), glowMat);
    strobe.position.set(0, 3.3, 0);
    g.add(frame, board, strobe);
    return g;
  }

  // 'wreck' — burned-out salvaged buggy hull on shoulder
  const hull = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.55, 3.1), darkMat);
  hull.position.set(0, 0.45, 0);
  hull.rotation.set(0.08, 0.15, 0.22);
  hull.castShadow = true;
  const eng = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.5, 0.95), metalMat);
  eng.position.set(0.1, 0.88, -0.9);
  eng.rotation.z = 0.22;
  addTubeSegment(g, -0.7, 0.7, 0.6, -0.5, 1.45, -0.2, 0.06, metalMat, 6);
  addTubeSegment(g, 0.65, 0.8, 0.6, 0.45, 1.42, -0.3, 0.06, metalMat, 6);
  addTubeSegment(g, -0.5, 1.45, -0.2, 0.45, 1.42, -0.3, 0.06, metalMat, 6);
  [-0.95, 0.95].forEach((wx, i) => {
    const wheel = new THREE.Mesh(
      new THREE.CylinderGeometry(0.46, 0.46, 0.36, 10),
      new THREE.MeshStandardMaterial({ color: 0x11141a, roughness: 0.95 }),
    );
    wheel.rotation.z = Math.PI / 2;
    wheel.position.set(wx, 0.42, i === 0 ? 1.05 : -1.05);
    g.add(wheel);
  });
  g.add(hull, eng);
  return g;
}


export function buildAttackChopper(friendly: boolean): ChopperRig {
  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  const hullColor = friendly ? 0x1e293b : 0x18181b;
  const accentColor = friendly ? 0xfacc15 : 0xef4444;
  const laserColor = friendly ? 0x38bdf8 : 0xff2222;

  const hullMat = new THREE.MeshStandardMaterial({
    color: hullColor,
    roughness: 0.42,
    metalness: 0.72,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: accentColor,
    emissive: accentColor,
    emissiveIntensity: 0.35,
    roughness: 0.35,
    metalness: 0.4,
  });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    roughness: 0.12,
    metalness: 0.85,
  });
  const metalMat = new THREE.MeshStandardMaterial({
    color: 0x475569,
    roughness: 0.35,
    metalness: 0.85,
  });

  // Main Apache-style angular fuselage (+Z forward)
  const fuselage = new THREE.Mesh(new THREE.BoxGeometry(1.75, 1.45, 4.8), hullMat);
  fuselage.position.set(0, 0.4, 0.2);
  fuselage.castShadow = true;

  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.95, 2.2, 6), hullMat);
  nose.rotation.x = Math.PI / 2;
  nose.position.set(0, 0.25, 3.3);
  nose.castShadow = true;

  const cockpit = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.85, 2.4), glassMat);
  cockpit.position.set(0, 1.05, 1.2);
  cockpit.rotation.x = 0.22;

  // Twin stub weapon wings & rocket pods
  const wing = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.22, 1.15), accentMat);
  wing.position.set(0, 0.25, 0.3);
  wing.castShadow = true;

  [-1.9, 1.9].forEach((wx) => {
    const pod = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 1.6, 10), metalMat);
    pod.rotation.x = Math.PI / 2;
    pod.position.set(wx, 0.05, 0.5);
    const tip = new THREE.Mesh(
      new THREE.CylinderGeometry(0.24, 0.24, 0.18, 10),
      new THREE.MeshBasicMaterial({ color: accentColor }),
    );
    tip.rotation.x = Math.PI / 2;
    tip.position.set(wx, 0.05, 1.32);
    bodyGroup.add(pod, tip);
  });

  // Chin autocannon turret
  const turret = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.15, 1.3, 8), metalMat);
  turret.rotation.x = Math.PI / 2;
  turret.position.set(0, -0.32, 2.8);

  // Tail boom & vertical stabilizer
  const tailBoom = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.65, 4.4), hullMat);
  tailBoom.position.set(0, 0.55, -3.9);
  tailBoom.castShadow = true;

  const tailFin = new THREE.Mesh(new THREE.BoxGeometry(0.22, 1.65, 1.0), accentMat);
  tailFin.position.set(0, 1.25, -5.85);
  tailFin.rotation.x = -0.25;

  // Landing skids
  [-0.95, 0.95].forEach((sx) => {
    const skid = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 3.6, 6), metalMat);
    skid.rotation.x = Math.PI / 2;
    skid.position.set(sx, -0.82, 0.4);
    bodyGroup.add(skid);
  });

  // Rotor mast + 4-blade Main Rotor
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.28, 0.85, 8), metalMat);
  mast.position.set(0, 1.55, 0.1);

  const mainRotor = new THREE.Group();
  mainRotor.position.set(0, 1.98, 0.1);
  const bladeMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.4, metalness: 0.6 });
  const blade1 = new THREE.Mesh(new THREE.BoxGeometry(9.2, 0.06, 0.34), bladeMat);
  const blade2 = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.06, 9.2), bladeMat);
  const rotorDisc = new THREE.Mesh(
    new THREE.RingGeometry(1.1, 4.6, 24),
    new THREE.MeshBasicMaterial({
      color: accentColor,
      transparent: true,
      opacity: 0.14,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  rotorDisc.rotation.x = -Math.PI / 2;
  mainRotor.add(blade1, blade2, rotorDisc);

  // Tail Rotor
  const tailRotor = new THREE.Group();
  tailRotor.position.set(0.32, 1.55, -5.85);
  const tBlade1 = new THREE.Mesh(new THREE.BoxGeometry(0.05, 1.85, 0.18), bladeMat);
  const tBlade2 = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.18, 1.85), bladeMat);
  tailRotor.add(tBlade1, tBlade2);

  // Under-chin Targeting Laser Beam (origin at 0,0,0 extends along +Z by length 1 -> scaled dynamically!)
  const beamGeo = new THREE.CylinderGeometry(0.04, 0.32, 1, 8, 1, true);
  beamGeo.rotateX(Math.PI / 2);
  beamGeo.translate(0, 0, 0.5);
  const laserBeam = new THREE.Mesh(
    beamGeo,
    new THREE.MeshBasicMaterial({
      color: laserColor,
      transparent: true,
      opacity: 0.42,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  laserBeam.position.set(0, -0.35, 3.0);
  laserBeam.visible = false;

  const muzzleFlash = new THREE.Mesh(
    new THREE.SphereGeometry(0.55, 8, 8),
    new THREE.MeshBasicMaterial({ color: 0xfef08a }),
  );
  muzzleFlash.position.set(0, -0.32, 3.55);
  muzzleFlash.visible = false;

  bodyGroup.add(
    fuselage,
    nose,
    cockpit,
    wing,
    turret,
    tailBoom,
    tailFin,
    mast,
    mainRotor,
    tailRotor,
    laserBeam,
    muzzleFlash,
  );

  return {
    root,
    bodyGroup,
    mainRotor,
    tailRotor,
    laserBeam,
    muzzleFlash,
  };
}
