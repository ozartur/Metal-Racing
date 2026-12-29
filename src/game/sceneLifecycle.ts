import * as THREE from 'three';

export interface DisposeSceneOptions {
  /** Remove all children from the root after disposing their GPU resources. */
  clearChildren?: boolean;
  /** Dispose non-shared textures attached to materials and shader uniforms (default: true). */
  disposeTextures?: boolean;
  /** Dispose non-shared Scene.background / Scene.environment textures when root is a Scene (default: false). */
  disposeEnvironment?: boolean;
  /** Extra render targets owned by the caller that should be disposed alongside the scene. */
  renderTargets?: Array<THREE.WebGLRenderTarget | null | undefined>;
}

export interface DisposeStats {
  geometries: number;
  materials: number;
  textures: number;
  shadowMaps: number;
  renderTargets: number;
}

const MATERIAL_TEXTURE_SLOTS = [
  'map',
  'normalMap',
  'roughnessMap',
  'metalnessMap',
  'emissiveMap',
  'aoMap',
  'alphaMap',
  'bumpMap',
  'displacementMap',
  'lightMap',
  'specularMap',
  'specularColorMap',
  'specularIntensityMap',
  'clearcoatMap',
  'clearcoatRoughnessMap',
  'clearcoatNormalMap',
  'sheenColorMap',
  'sheenRoughnessMap',
  'transmissionMap',
  'thicknessMap',
  'iridescenceMap',
  'iridescenceThicknessMap',
  'anisotropyMap',
  'envMap',
  'gradientMap',
] as const;

const cachedSharedTextures = new WeakSet<THREE.Texture>();

export function markSharedTexture<T extends THREE.Texture>(tex: T | null | undefined): T | null | undefined {
  if (!tex) return tex;
  tex.userData.sharedTexture = true;
  cachedSharedTextures.add(tex);
  return tex;
}

export function markSharedMaterial<T extends THREE.Material>(mat: T | null | undefined): T | null | undefined {
  if (!mat) return mat;
  mat.userData.sharedMaterial = true;
  return mat;
}

export function markSharedGeometry<T extends THREE.BufferGeometry>(geo: T | null | undefined): T | null | undefined {
  if (!geo) return geo;
  geo.userData.sharedGeometry = true;
  return geo;
}

export function isSharedTexture(tex: THREE.Texture): boolean {
  return Boolean(tex.userData?.sharedTexture) || cachedSharedTextures.has(tex);
}

/**
 * Yields control back to the browser compositor so UI/loading bars repaint smoothly
 * between heavy memory cleanup, GLB decode, and shader compilation phases.
 */
export function yieldFrame(): Promise<void> {
  if (typeof window === 'undefined') return Promise.resolve();
  return new Promise<void>((resolve) => {
    let settled = false;
    const done = () => {
      if (settled) return;
      settled = true;
      resolve();
    };
    const timer = window.setTimeout(done, 50);
    window.requestAnimationFrame(() => {
      window.clearTimeout(timer);
      done();
    });
  });
}

function collectMaterialTextures(
  mat: THREE.Material,
  out: Set<THREE.Texture>,
): void {
  const rec = mat as unknown as Record<string, unknown>;
  for (const slot of MATERIAL_TEXTURE_SLOTS) {
    const candidate = rec[slot];
    if (candidate instanceof THREE.Texture && !isSharedTexture(candidate)) {
      out.add(candidate);
    }
  }
  if ((mat as THREE.ShaderMaterial).isShaderMaterial) {
    const uniforms = (mat as THREE.ShaderMaterial).uniforms;
    if (uniforms) {
      for (const key of Object.keys(uniforms)) {
        const val = uniforms[key]?.value;
        if (val instanceof THREE.Texture && !isSharedTexture(val)) {
          out.add(val);
        } else if (Array.isArray(val)) {
          for (const item of val) {
            if (item instanceof THREE.Texture && !isSharedTexture(item)) {
              out.add(item);
            }
          }
        }
      }
    }
  }
}

/**
 * Deeply disposes non-shared WebGL resources under a scene or object subtree:
 * BufferGeometries, Materials (Mesh, Sprite, Points, Line), Texture maps + shader
 * uniform textures, Light shadow maps, and optional WebGLRenderTargets.
 * Protected singleton caches (Draco, GLB/PBR/procedural shared textures, shared
 * geometries, shared materials) are automatically skipped.
 */
export function disposeSceneResources(
  root: THREE.Object3D,
  options: DisposeSceneOptions = {},
): DisposeStats {
  const {
    clearChildren = false,
    disposeTextures = true,
    disposeEnvironment = false,
    renderTargets = [],
  } = options;

  const geometries = new Set<THREE.BufferGeometry>();
  const materials = new Set<THREE.Material>();
  const textures = new Set<THREE.Texture>();
  const stats: DisposeStats = {
    geometries: 0,
    materials: 0,
    textures: 0,
    shadowMaps: 0,
    renderTargets: 0,
  };

  root.traverse((obj) => {
    const anyObj = obj as THREE.Object3D & {
      isMesh?: boolean;
      isInstancedMesh?: boolean;
      isSprite?: boolean;
      isPoints?: boolean;
      isLine?: boolean;
      isLineSegments?: boolean;
      isLineLoop?: boolean;
      isLight?: boolean;
      geometry?: THREE.BufferGeometry;
      material?: THREE.Material | THREE.Material[];
      shadow?: THREE.LightShadow;
    };

    if (
      anyObj.isMesh ||
      anyObj.isInstancedMesh ||
      anyObj.isPoints ||
      anyObj.isLine ||
      anyObj.isLineSegments ||
      anyObj.isLineLoop
    ) {
      if (
        anyObj.geometry &&
        !anyObj.userData?.sharedGeometry &&
        !anyObj.geometry.userData?.sharedGeometry
      ) {
        geometries.add(anyObj.geometry);
      }
    }

    if (
      anyObj.isMesh ||
      anyObj.isInstancedMesh ||
      anyObj.isSprite ||
      anyObj.isPoints ||
      anyObj.isLine ||
      anyObj.isLineSegments ||
      anyObj.isLineLoop
    ) {
      if (anyObj.material && !anyObj.userData?.sharedMaterial) {
        const list = Array.isArray(anyObj.material) ? anyObj.material : [anyObj.material];
        for (const mat of list) {
          if (!mat || mat.userData?.sharedMaterial) continue;
          materials.add(mat);
          if (disposeTextures) {
            collectMaterialTextures(mat, textures);
          }
        }
      }
    }

    if (anyObj.isLight && anyObj.shadow?.map) {
      anyObj.shadow.map.dispose();
      anyObj.shadow.map = null;
      stats.shadowMaps += 1;
    }
  });

  if (disposeEnvironment && (root as THREE.Scene).isScene) {
    const sc = root as THREE.Scene;
    if (sc.background instanceof THREE.Texture && !isSharedTexture(sc.background)) {
      textures.add(sc.background);
      sc.background = null;
    }
    if (sc.environment instanceof THREE.Texture && !isSharedTexture(sc.environment)) {
      textures.add(sc.environment);
      sc.environment = null;
    }
  }

  for (const geo of geometries) {
    geo.dispose();
    stats.geometries += 1;
  }

  for (const tex of textures) {
    tex.dispose();
    stats.textures += 1;
  }

  for (const mat of materials) {
    mat.dispose();
    stats.materials += 1;
  }

  const seenRT = new Set<THREE.WebGLRenderTarget>();
  for (const rt of renderTargets) {
    if (!rt || seenRT.has(rt)) continue;
    seenRT.add(rt);
    rt.dispose();
    stats.renderTargets += 1;
  }

  if (clearChildren) {
    root.clear();
  }

  return stats;
}

/**
 * Asynchronously compiles GPU shader programs for the scene (via KHR_parallel_shader_compile
 * when available) and renders hidden warmup frames behind the loading screen so the browser
 * never freezes with "Page Unresponsive" and first visible frames stay silky 60 FPS.
 */
export async function prewarmSceneAsync(
  renderer: THREE.WebGLRenderer,
  scene: THREE.Scene,
  camera: THREE.Camera,
  warmupFrames = 2,
  isSoftwareGl = false,
): Promise<void> {
  await yieldFrame();
  try {
    const anyRenderer = renderer as THREE.WebGLRenderer & {
      compileAsync?: (s: THREE.Scene, c: THREE.Camera, targetScene?: THREE.Scene | null) => Promise<unknown>;
    };
    if (!isSoftwareGl && typeof anyRenderer.compileAsync === 'function') {
      await Promise.race([
        anyRenderer.compileAsync(scene, camera),
        new Promise<void>((resolve) => window.setTimeout(resolve, 9000)),
      ]);
    } else if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }
  } catch (err) {
    console.warn('[Metal Racing] Shader compile warning:', err);
  }

  const frames = Math.max(0, Math.min(isSoftwareGl ? 1 : warmupFrames, 2));
  for (let i = 0; i < frames; i++) {
    await yieldFrame();
    try {
      renderer.render(scene, camera);
    } catch (err) {
      console.warn('[Metal Racing] Warmup frame warning:', err);
      break;
    }
  }
}
