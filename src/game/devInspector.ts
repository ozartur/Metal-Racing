import * as THREE from 'three';
import type { RaceTrack } from './track';
import type { Language, PlanetId } from './types';

export type DevActionTag =
  | 'replace_model'
  | 'fix_bug'
  | 'move_resize'
  | 'material_color'
  | 'remove'
  | 'lighting_sky'
  | 'track_geometry';

export interface DevActionTagDef {
  id: DevActionTag;
  labelUk: string;
  labelEn: string;
  briefLabel: string;
  color: string;
}

export const DEV_ACTION_TAGS: DevActionTagDef[] = [
  {
    id: 'replace_model',
    labelUk: 'Замінити 3D-модель',
    labelEn: 'Replace 3D Model',
    briefLabel: 'REPLACE 3D MODEL',
    color: '#ff9d00',
  },
  {
    id: 'fix_bug',
    labelUk: 'Виправити баг / кліпінг',
    labelEn: 'Fix Bug / Clipping',
    briefLabel: 'FIX BUG / CLIPPING',
    color: '#ff2a4b',
  },
  {
    id: 'move_resize',
    labelUk: 'Зсунути / масштаб',
    labelEn: 'Move / Resize',
    briefLabel: 'MOVE / RESIZE',
    color: '#00f0ff',
  },
  {
    id: 'material_color',
    labelUk: 'Матеріал / колір',
    labelEn: 'Material / Color',
    briefLabel: 'MATERIAL / COLOR',
    color: '#a855f7',
  },
  {
    id: 'remove',
    labelUk: 'Видалити елемент',
    labelEn: 'Remove Element',
    briefLabel: 'REMOVE ELEMENT',
    color: '#ef4444',
  },
  {
    id: 'lighting_sky',
    labelUk: 'Світло / небо / туман',
    labelEn: 'Lighting / Sky',
    briefLabel: 'LIGHTING / SKY',
    color: '#eab308',
  },
  {
    id: 'track_geometry',
    labelUk: 'Геометрія траси',
    labelEn: 'Track Geometry',
    briefLabel: 'TRACK GEOMETRY',
    color: '#22c55e',
  },
];

export const DEV_MARKER_COLORS = ['#ff9d00', '#ff2a4b', '#00f0ff', '#22c55e'] as const;

export type DevCategory =
  | 'overpass'
  | 'building'
  | 'foliage'
  | 'sign_gantry'
  | 'barrier_road'
  | 'vehicle'
  | 'pickup_hazard'
  | 'route_changer'
  | 'track_surface'
  | 'terrain'
  | 'prop';

export interface Vec3Tuple {
  x: number;
  y: number;
  z: number;
}

export interface DevTransformDelta {
  offsetX: number;
  offsetY: number;
  offsetZ: number;
  rotYDeg: number;
  scaleMult: number;
}

export const ZERO_TRANSFORM_DELTA: DevTransformDelta = {
  offsetX: 0,
  offsetY: 0,
  offsetZ: 0,
  rotYDeg: 0,
  scaleMult: 1,
};

export interface DevTargetInfo {
  uid: string;
  objectName: string;
  semanticLabel: string;
  category: DevCategory;
  sourceFileHint: string;
  hierarchyChain: string[];
  meshType: string;
  isInstanced: boolean;
  instanceId: number | null;
  canAscend: boolean;
  canDescend: boolean;
  geometryType: string;
  triangleCount: number;
  materialSummary: string;
  textureHints: string[];
  worldPos: Vec3Tuple;
  boxMin: Vec3Tuple;
  boxMax: Vec3Tuple;
  boxSize: Vec3Tuple;
  trackT: number; // 0..1
  distFromTrackCenter: number;
  cameraPos: Vec3Tuple;
  cameraTarget: Vec3Tuple;
  hiddenPreview?: boolean;
  swapPreviewGlb?: string;
  transformDelta?: DevTransformDelta;
}

export interface DevMarkerPoint {
  x: number; // normalized 0..1
  y: number; // normalized 0..1
}

export interface DevMarkerStroke {
  color: string;
  points: DevMarkerPoint[];
}

export interface DevMarkerPin {
  id: string;
  index: number;
  createdAt: string;
  planetId: PlanetId;
  planetName: string;
  actionTag: DevActionTag;
  targetGlb: string;
  note: string;
  target: DevTargetInfo;
  markerPointsNorm: DevMarkerPoint[];
  markerColor?: string;
}

const DEV_PINS_STORAGE_KEY = 'metal_racing_dev_pins_v1';

export function loadDevPins(): DevMarkerPin[] {
  try {
    const raw = window.localStorage.getItem(DEV_PINS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as DevMarkerPin[]) : [];
  } catch {
    return [];
  }
}

export function saveDevPins(pins: DevMarkerPin[]): void {
  try {
    window.localStorage.setItem(DEV_PINS_STORAGE_KEY, JSON.stringify(pins));
  } catch {
    // ignore storage quota errors
  }
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function toTuple(v: THREE.Vector3): Vec3Tuple {
  return { x: round2(v.x), y: round2(v.y), z: round2(v.z) };
}

export function getObjectUid(obj: THREE.Object3D, instanceId: number | null): string {
  return instanceId !== null ? `${obj.uuid}#${instanceId}` : obj.uuid;
}

function inferSourceFile(category: DevCategory, chain: string[]): string {
  const joined = chain.join(' ').toLowerCase();
  if (category === 'overpass') return 'src/game/highwayOverpass.ts';
  if (category === 'route_changer') return 'src/game/routeChanger.ts';
  if (category === 'vehicle') {
    if (joined.includes('semi') || joined.includes('traffic')) return 'src/game/highwayTraffic.ts';
    return 'src/game/models.ts';
  }
  if (category === 'foliage') {
    if (joined.includes('grass') || joined.includes('pine')) return 'src/game/models.ts + src/game/track.ts';
    return 'src/game/realisticProps.ts + src/game/track.ts';
  }
  if (category === 'sign_gantry') {
    if (joined.includes('gantry') || joined.includes('start_finish')) return 'src/game/realisticGantry.ts';
    return 'src/game/realisticSigns.ts';
  }
  if (category === 'barrier_road') return 'src/game/realisticRoadAssets.ts';
  if (category === 'building') {
    if (joined.includes('home_')) return 'src/game/models.ts';
    return 'src/game/track.ts + src/game/realisticProps.ts';
  }
  if (category === 'pickup_hazard') return 'src/game/track.ts';
  if (category === 'track_surface' || category === 'terrain') return 'src/game/track.ts';
  return 'src/game/realisticProps.ts';
}

function classifyFromChain(chain: string[], obj: THREE.Object3D): {
  category: DevCategory;
  semanticLabel: string;
} {
  const joined = chain.join(' / ').toLowerCase();
  const selfName = (obj.name || '').toLowerCase();

  if (
    joined.includes('overpass') ||
    joined.includes('bridge') ||
    joined.includes('underpass') ||
    joined.includes('expressway')
  ) {
    return { category: 'overpass', semanticLabel: obj.name || 'Highway Overpass / Bridge' };
  }
  if (
    joined.includes('route_changer') ||
    joined.includes('routechanger') ||
    joined.includes('demolition')
  ) {
    return { category: 'route_changer', semanticLabel: obj.name || 'Route Changer Event' };
  }
  if (
    joined.includes('custom_glb_car_model') ||
    joined.includes('racer') ||
    joined.includes('car_') ||
    joined.includes('chopper') ||
    joined.includes('gunship') ||
    joined.includes('semi') ||
    joined.includes('truck')
  ) {
    return { category: 'vehicle', semanticLabel: obj.name || 'Vehicle / Aircraft' };
  }
  if (
    joined.includes('pine') ||
    joined.includes('tree') ||
    joined.includes('grass') ||
    joined.includes('cactus') ||
    joined.includes('foliage')
  ) {
    return {
      category: 'foliage',
      semanticLabel:
        obj.name || (joined.includes('grass') ? 'Roadside Grass Tuft' : 'Tree / Foliage'),
    };
  }
  if (
    joined.includes('gantry') ||
    joined.includes('sign') ||
    joined.includes('chevron') ||
    joined.includes('arch') ||
    joined.includes('billboard') ||
    joined.includes('start_finish')
  ) {
    return { category: 'sign_gantry', semanticLabel: obj.name || 'Sign / Gantry / Arch' };
  }
  if (
    joined.includes('home_') ||
    joined.includes('building') ||
    joined.includes('tower') ||
    joined.includes('skyscraper') ||
    joined.includes('dome') ||
    joined.includes('citadel') ||
    joined.includes('office')
  ) {
    return { category: 'building', semanticLabel: obj.name || 'Building / Structure' };
  }
  if (
    joined.includes('barrier') ||
    joined.includes('cone') ||
    joined.includes('guardrail') ||
    joined.includes('curb') ||
    joined.includes('lamp') ||
    joined.includes('lightpole') ||
    joined.includes('bollard')
  ) {
    return { category: 'barrier_road', semanticLabel: obj.name || 'Road Barrier / Prop' };
  }
  if (
    joined.includes('pickup') ||
    joined.includes('mine') ||
    joined.includes('ramp') ||
    joined.includes('boost') ||
    joined.includes('destructible')
  ) {
    return { category: 'pickup_hazard', semanticLabel: obj.name || 'Pickup / Ramp / Hazard' };
  }
  if (
    selfName.includes('road') ||
    selfName.includes('asphalt') ||
    selfName.includes('track_mesh') ||
    joined.includes('road_surface') ||
    joined.includes('shortcut')
  ) {
    return { category: 'track_surface', semanticLabel: obj.name || 'Track Road Surface' };
  }
  if (
    selfName.includes('terrain') ||
    selfName.includes('ground') ||
    selfName.includes('mesa') ||
    selfName.includes('mountain') ||
    selfName.includes('cliff') ||
    selfName.includes('dune')
  ) {
    return { category: 'terrain', semanticLabel: obj.name || 'Terrain / Ground' };
  }
  const firstNamed = [...chain]
    .reverse()
    .find((n) => n && n !== 'Scene' && n !== 'Group' && !n.startsWith('Mesh'));
  return {
    category: 'prop',
    semanticLabel: firstNamed || obj.name || obj.type || '3D Object',
  };
}

export function getCategoryLabel(cat: DevCategory, lang: Language): string {
  const map: Record<DevCategory, { uk: string; en: string }> = {
    overpass: { uk: 'Естакада / міст', en: 'Overpass / Bridge' },
    building: { uk: 'Будівля', en: 'Building' },
    foliage: { uk: 'Дерево / трава', en: 'Tree / Foliage' },
    sign_gantry: { uk: 'Знак / арка', en: 'Sign / Gantry' },
    barrier_road: { uk: 'Бар’єр / стовп', en: 'Barrier / Pole' },
    vehicle: { uk: 'Транспорт / авіа', en: 'Vehicle / Air' },
    pickup_hazard: { uk: 'Пікап / трамплін', en: 'Pickup / Hazard' },
    route_changer: { uk: 'Route Changer', en: 'Route Changer' },
    track_surface: { uk: 'Дорога / траса', en: 'Track Surface' },
    terrain: { uk: 'Ландшафт / земля', en: 'Terrain / Ground' },
    prop: { uk: 'Об’єкт / проп', en: '3D Prop' },
  };
  return lang === 'uk' ? map[cat].uk : map[cat].en;
}

export function isLowPrioritySurface(cat: DevCategory): boolean {
  return cat === 'terrain' || cat === 'track_surface';
}

export function computeWorldBoundingBox(
  obj: THREE.Object3D,
  instanceId: number | null,
): THREE.Box3 {
  const box = new THREE.Box3();
  if ((obj as THREE.InstancedMesh).isInstancedMesh && instanceId !== null && instanceId >= 0) {
    const inst = obj as THREE.InstancedMesh;
    if (!inst.geometry.boundingBox) inst.geometry.computeBoundingBox();
    const localBox = inst.geometry.boundingBox
      ? inst.geometry.boundingBox.clone()
      : new THREE.Box3(new THREE.Vector3(-1, -1, -1), new THREE.Vector3(1, 1, 1));
    const instMat = new THREE.Matrix4();
    inst.getMatrixAt(instanceId, instMat);
    const worldMat = new THREE.Matrix4().multiplyMatrices(inst.matrixWorld, instMat);
    localBox.applyMatrix4(worldMat);
    box.copy(localBox);
    return box;
  }
  obj.updateWorldMatrix(true, true);
  box.setFromObject(obj);
  if (box.isEmpty()) {
    const wp = new THREE.Vector3();
    obj.getWorldPosition(wp);
    box.setFromCenterAndSize(wp, new THREE.Vector3(2, 2, 2));
  }
  return box;
}

function summarizeMaterials(obj: THREE.Object3D): {
  summary: string;
  textures: string[];
  geometryType: string;
  triangleCount: number;
} {
  let mesh: THREE.Mesh | null = null;
  if ((obj as THREE.Mesh).isMesh) {
    mesh = obj as THREE.Mesh;
  } else {
    obj.traverse((child) => {
      if (!mesh && (child as THREE.Mesh).isMesh) mesh = child as THREE.Mesh;
    });
  }

  let triangleCount = 0;
  obj.traverse((child) => {
    if ((child as THREE.Mesh).isMesh) {
      const geo = (child as THREE.Mesh).geometry;
      if (geo) {
        const count = geo.index ? geo.index.count : geo.attributes.position?.count ?? 0;
        triangleCount += Math.round(count / 3);
      }
    }
  });

  if (!mesh) {
    return { summary: obj.type, textures: [], geometryType: 'Group', triangleCount };
  }

  const mRef = mesh as THREE.Mesh;
  const mats = Array.isArray(mRef.material) ? mRef.material : [mRef.material];
  const parts: string[] = [];
  const texHints = new Set<string>();

  for (const m of mats) {
    if (!m) continue;
    let desc = m.type;
    if (m.name) desc += `("${m.name}")`;
    if (m instanceof THREE.MeshStandardMaterial) {
      desc += ` #${m.color.getHexString()} r=${m.roughness.toFixed(2)} m=${m.metalness.toFixed(2)}`;
      if (m.map) texHints.add(m.map.name ? `map:${m.map.name}` : 'albedo-map');
      if (m.normalMap) texHints.add('normal-map');
      if (m.emissiveMap) texHints.add('emissive-map');
      if (m.roughnessMap) texHints.add('roughness-map');
      if (m.metalnessMap) texHints.add('metalness-map');
    } else if (m instanceof THREE.MeshBasicMaterial) {
      desc += ` #${m.color.getHexString()}`;
      if (m.map) texHints.add('basic-map');
    }
    parts.push(desc);
  }
  return {
    summary: parts.slice(0, 3).join(' | ') || 'Unknown',
    textures: Array.from(texHints),
    geometryType: obj.type === 'Group' ? 'Group(MultiMesh)' : mRef.geometry?.type ?? 'None',
    triangleCount,
  };
}

export function buildTargetInfoFromObject(
  obj: THREE.Object3D,
  instanceId: number | null,
  track: RaceTrack,
  camera: THREE.PerspectiveCamera,
  options?: {
    hiddenPreview?: boolean;
    swapPreviewGlb?: string;
    transformDelta?: DevTransformDelta;
    canDescend?: boolean;
  },
): DevTargetInfo {
  const isInstanced = Boolean((obj as THREE.InstancedMesh).isInstancedMesh) && instanceId !== null;
  const chain: string[] = [];
  let cur: THREE.Object3D | null = obj;
  let depth = 0;
  while (cur && depth < 12) {
    if (cur.type !== 'Scene') {
      chain.unshift(cur.name ? cur.name : cur.type);
    }
    cur = cur.parent;
    depth++;
  }

  const { category, semanticLabel } = classifyFromChain(chain, obj);
  const sourceFileHint = inferSourceFile(category, chain);
  const box = computeWorldBoundingBox(obj, instanceId);
  const center = new THREE.Vector3();
  const size = new THREE.Vector3();
  box.getCenter(center);
  box.getSize(size);

  const info = summarizeMaterials(obj);
  const proj = track.projectDrivingSurface(center.x, center.z);
  const distFromTrackCenter = Math.hypot(center.x - proj.sample.x, center.z - proj.sample.z);

  const camDir = new THREE.Vector3();
  camera.getWorldDirection(camDir);
  const camTarget = camera.position.clone().addScaledVector(camDir, 45);

  const canAscend =
    !isInstanced &&
    Boolean(obj.parent) &&
    obj.parent!.type !== 'Scene' &&
    obj.parent!.children.length < 180;

  return {
    uid: getObjectUid(obj, instanceId),
    objectName: obj.name || `${obj.type}_${obj.uuid.slice(0, 6)}`,
    semanticLabel,
    category,
    sourceFileHint,
    hierarchyChain: chain,
    meshType: isInstanced ? 'InstancedMesh' : obj.type,
    isInstanced,
    instanceId,
    canAscend,
    canDescend: Boolean(options?.canDescend),
    geometryType: info.geometryType,
    triangleCount: info.triangleCount,
    materialSummary: info.summary,
    textureHints: info.textures,
    worldPos: toTuple(center),
    boxMin: toTuple(box.min),
    boxMax: toTuple(box.max),
    boxSize: toTuple(size),
    trackT: Math.round(proj.t * 10000) / 10000,
    distFromTrackCenter: round2(distFromTrackCenter),
    cameraPos: toTuple(camera.position),
    cameraTarget: toTuple(camTarget),
    hiddenPreview: options?.hiddenPreview ?? false,
    swapPreviewGlb: options?.swapPreviewGlb,
    transformDelta: options?.transformDelta,
  };
}

export function buildTargetInfoFromHit(
  hit: THREE.Intersection,
  track: RaceTrack,
  camera: THREE.PerspectiveCamera,
  hiddenPreview = false,
): DevTargetInfo {
  const isInstanced = Boolean((hit.object as THREE.InstancedMesh).isInstancedMesh);
  const instanceId = isInstanced && typeof hit.instanceId === 'number' ? hit.instanceId : null;
  return buildTargetInfoFromObject(hit.object, instanceId, track, camera, { hiddenPreview });
}

export function buildChatBriefMarkdown(
  pins: DevMarkerPin[],
  currentPlanetId: PlanetId,
  currentPlanetName: string,
  lang: Language,
): string {
  const header =
    lang === 'uk'
      ? `### ТЗ для точкових правок 3D — ${currentPlanetName} (\`${currentPlanetId}\`)`
      : `### Surgical 3D Swap / Fix Brief — ${currentPlanetName} (\`${currentPlanetId}\`)`;

  if (pins.length === 0) return header;

  const lines: string[] = [header, ''];
  for (const pin of pins) {
    const tagDef = DEV_ACTION_TAGS.find((t) => t.id === pin.actionTag);
    const t = pin.target;
    lines.push(
      `#### #${pin.index} [${tagDef?.briefLabel ?? pin.actionTag}] ${t.semanticLabel}`,
      `- **Map**: ${pin.planetName} (\`${pin.planetId}\`) · **Track progress**: \`${(t.trackT * 100).toFixed(1)}%\` (t=\`${t.trackT}\`, dist from center \`${t.distFromTrackCenter}m\`)`,
      `- **Likely Source**: \`${t.sourceFileHint}\``,
      `- **Object**: \`${t.objectName}\` (${t.meshType}${t.instanceId !== null ? `, instanceId=${t.instanceId}` : ''}) · **Category**: \`${t.category}\``,
      `- **Hierarchy**: \`${t.hierarchyChain.join(' > ')}\``,
      `- **World Pos**: \`(${t.worldPos.x}, ${t.worldPos.y}, ${t.worldPos.z})\` · **Box Size**: \`${t.boxSize.x} × ${t.boxSize.y} × ${t.boxSize.z}m\` · **Tris**: \`${t.triangleCount}\``,
      `- **Geometry / Material**: \`${t.geometryType}\` · ${t.materialSummary}${t.textureHints.length > 0 ? ` [${t.textureHints.join(', ')}]` : ''}`,
      `- **Camera**: pos \`(${t.cameraPos.x}, ${t.cameraPos.y}, ${t.cameraPos.z})\` → look \`(${t.cameraTarget.x}, ${t.cameraTarget.y}, ${t.cameraTarget.z})\``,
    );
    const chosenGlb = pin.targetGlb || t.swapPreviewGlb;
    if (chosenGlb) {
      lines.push(`- **Target GLB**: \`${chosenGlb}\`${t.swapPreviewGlb ? ' (previewed live)' : ''}`);
    }
    const d = t.transformDelta;
    if (
      d &&
      (d.offsetX !== 0 || d.offsetY !== 0 || d.offsetZ !== 0 || d.rotYDeg !== 0 || d.scaleMult !== 1)
    ) {
      lines.push(
        `- **Transform Delta**: offset \`(${d.offsetX}, ${d.offsetY}, ${d.offsetZ})\`, rotY \`${d.rotYDeg}°\`, scale \`×${d.scaleMult}\``,
      );
    }
    if (pin.note.trim()) {
      lines.push(`- **Instruction**: ${pin.note.trim()}`);
    }
    lines.push('');
  }
  return lines.join('\n').trim();
}

export function renderMarkedScreenshot(
  renderer: THREE.WebGLRenderer,
  scene: THREE.Scene,
  camera: THREE.PerspectiveCamera,
  strokePointsNorm?: DevMarkerPoint[],
  label?: string,
  strokeColor = '#ff9d00',
  renderFrame?: () => void,
): string | null {
  try {
    if (renderFrame) renderFrame();
    else renderer.render(scene, camera);
    const srcCanvas = renderer.domElement;
    const out = document.createElement('canvas');
    out.width = srcCanvas.width;
    out.height = srcCanvas.height;
    const ctx = out.getContext('2d');
    if (!ctx) return null;

    ctx.drawImage(srcCanvas, 0, 0);

    if (strokePointsNorm && strokePointsNorm.length >= 2) {
      ctx.save();
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';

      ctx.beginPath();
      strokePointsNorm.forEach((pt, idx) => {
        const px = pt.x * out.width;
        const py = pt.y * out.height;
        if (idx === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      });
      ctx.strokeStyle = 'rgba(0, 0, 0, 0.78)';
      ctx.lineWidth = Math.max(8, Math.round(out.width * 0.008));
      ctx.stroke();

      ctx.strokeStyle = strokeColor;
      ctx.lineWidth = Math.max(4, Math.round(out.width * 0.0045));
      ctx.stroke();

      if (label) {
        let minY = Infinity;
        let labelX = 0.5;
        for (const pt of strokePointsNorm) {
          if (pt.y < minY) {
            minY = pt.y;
            labelX = pt.x;
          }
        }
        const fontSize = Math.max(16, Math.round(out.height * 0.024));
        ctx.font = `700 ${fontSize}px "Chakra Petch", sans-serif`;
        const metrics = ctx.measureText(label);
        const padX = Math.round(fontSize * 0.6);
        const boxW = metrics.width + padX * 2;
        const boxH = Math.round(fontSize * 1.55);
        const lx = Math.min(out.width - boxW - 12, Math.max(12, labelX * out.width - boxW * 0.5));
        const ly = Math.max(12, minY * out.height - boxH - 12);

        ctx.fillStyle = 'rgba(6, 9, 17, 0.94)';
        ctx.fillRect(lx, ly, boxW, boxH);
        ctx.strokeStyle = strokeColor;
        ctx.lineWidth = 2;
        ctx.strokeRect(lx, ly, boxW, boxH);
        ctx.fillStyle = strokeColor;
        ctx.textBaseline = 'middle';
        ctx.fillText(label, lx + padX, ly + boxH * 0.52);
      }

      ctx.restore();
    }

    return out.toDataURL('image/png');
  } catch {
    return null;
  }
}
