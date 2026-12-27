export type GraphicsPreset = 'low' | 'medium' | 'high' | 'ultra';
export type ShadowQuality = 'off' | 'standard' | 'high';
export type OverpassDetailMode = 'lightweight' | 'shaded_glb' | 'pbr_glb';
export type MenuBackdropQuality = 'lite' | 'full';

export interface GraphicsSettings {
  preset: GraphicsPreset;
  resolutionScale: number; // 0.75 | 1.0 | 1.25 | 1.5 | 2.0
  shadows: ShadowQuality;
  maxGlbTextureSize: 512 | 1024 | 2048;
  overpassMode: OverpassDetailMode;
  menuBackdrop: MenuBackdropQuality;
  introEnabled: boolean;
  cameraSensitivity: number; // 0.5 .. 2.0
  gamepadVibration: boolean;
}

const STORAGE_KEY = 'metal_racing_graphics_v1';

export const GRAPHICS_PRESETS: Record<GraphicsPreset, Omit<GraphicsSettings, 'preset'>> = {
  low: {
    resolutionScale: 0.75,
    shadows: 'off',
    maxGlbTextureSize: 512,
    overpassMode: 'lightweight',
    menuBackdrop: 'lite',
    introEnabled: false,
    cameraSensitivity: 1.0,
    gamepadVibration: true,
  },
  medium: {
    resolutionScale: 1.0,
    shadows: 'off',
    maxGlbTextureSize: 1024,
    overpassMode: 'shaded_glb',
    menuBackdrop: 'full',
    introEnabled: true,
    cameraSensitivity: 1.0,
    gamepadVibration: true,
  },
  high: {
    resolutionScale: 1.25,
    shadows: 'standard',
    maxGlbTextureSize: 1024,
    overpassMode: 'shaded_glb',
    menuBackdrop: 'full',
    introEnabled: true,
    cameraSensitivity: 1.0,
    gamepadVibration: true,
  },
  ultra: {
    resolutionScale: 2.0,
    shadows: 'high',
    maxGlbTextureSize: 2048,
    overpassMode: 'pbr_glb',
    menuBackdrop: 'full',
    introEnabled: true,
    cameraSensitivity: 1.0,
    gamepadVibration: true,
  },
};

export function createPresetSettings(preset: GraphicsPreset): GraphicsSettings {
  return { preset, ...GRAPHICS_PRESETS[preset] };
}

function clampTexSize(val: unknown, fallback: 512 | 1024 | 2048): 512 | 1024 | 2048 {
  if (val === 512 || val === 1024 || val === 2048) return val;
  return fallback;
}

function clampResScale(val: unknown, fallback: number): number {
  const n = Number(val);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(2.0, Math.max(0.5, Math.round(n * 4) / 4));
}

export function loadGraphicsSettings(): GraphicsSettings {
  const defaults = createPresetSettings('medium');
  if (typeof window === 'undefined') return defaults;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<GraphicsSettings>;
    const preset: GraphicsPreset =
      parsed.preset === 'low' ||
      parsed.preset === 'medium' ||
      parsed.preset === 'high' ||
      parsed.preset === 'ultra'
        ? parsed.preset
        : 'medium';
    const base = createPresetSettings(preset);
    return {
      preset,
      resolutionScale: clampResScale(parsed.resolutionScale, base.resolutionScale),
      shadows:
        parsed.shadows === 'off' || parsed.shadows === 'standard' || parsed.shadows === 'high'
          ? parsed.shadows
          : base.shadows,
      maxGlbTextureSize: clampTexSize(parsed.maxGlbTextureSize, base.maxGlbTextureSize),
      overpassMode:
        parsed.overpassMode === 'lightweight' ||
        parsed.overpassMode === 'shaded_glb' ||
        parsed.overpassMode === 'pbr_glb'
          ? parsed.overpassMode
          : base.overpassMode,
      menuBackdrop:
        parsed.menuBackdrop === 'lite' || parsed.menuBackdrop === 'full'
          ? parsed.menuBackdrop
          : base.menuBackdrop,
      introEnabled: typeof parsed.introEnabled === 'boolean' ? parsed.introEnabled : base.introEnabled,
      cameraSensitivity: Number.isFinite(Number(parsed.cameraSensitivity))
        ? Math.min(2.0, Math.max(0.5, Math.round(Number(parsed.cameraSensitivity) * 10) / 10))
        : base.cameraSensitivity,
      gamepadVibration:
        typeof parsed.gamepadVibration === 'boolean' ? parsed.gamepadVibration : base.gamepadVibration,
    };
  } catch {
    return defaults;
  }
}

export function saveGraphicsSettings(settings: GraphicsSettings): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // ignore storage quota errors
  }
}

let activeSettings: GraphicsSettings = loadGraphicsSettings();

export function getActiveGraphicsSettings(): GraphicsSettings {
  return activeSettings;
}

export function setActiveGraphicsSettings(next: GraphicsSettings): void {
  activeSettings = { ...next };
  saveGraphicsSettings(activeSettings);
}

/**
 * Runs a model-building callback with PBR + full 2048px textures enabled temporarily,
 * without touching localStorage or the player's saved graphics preset.
 */
export function withPbrPreviewGraphics<T>(fn: () => T): T {
  const prev = activeSettings;
  activeSettings = {
    ...prev,
    overpassMode: 'pbr_glb',
    maxGlbTextureSize: 2048,
  };
  try {
    return fn();
  } finally {
    activeSettings = prev;
  }
}

export function getEffectivePixelRatio(
  isSoftwareGl: boolean,
  settings: GraphicsSettings = activeSettings,
): number {
  if (isSoftwareGl) return 1;
  const dpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;
  if (settings.resolutionScale < 1) {
    return Math.max(0.6, settings.resolutionScale);
  }
  return Math.min(dpr, settings.resolutionScale);
}

export function getEffectiveShadowMapSize(
  isSoftwareGl: boolean,
  settings: GraphicsSettings = activeSettings,
): number {
  if (isSoftwareGl || settings.shadows === 'off') return 0;
  return settings.shadows === 'high' ? 2048 : 1024;
}

/**
 * Downscales oversized embedded GLB textures (e.g. 2048x2048 PNGs -> 1024px or 512px)
 * on an offscreen canvas once on load to cut GPU VRAM by 4x–16x while keeping all 3D models.
 */
export function downscaleMaterialTextures(
  material: {
    map?: { image?: unknown; needsUpdate?: boolean; dispose?: () => void } | null;
    normalMap?: { image?: unknown; needsUpdate?: boolean; dispose?: () => void } | null;
    roughnessMap?: { image?: unknown; needsUpdate?: boolean; dispose?: () => void } | null;
    metalnessMap?: { image?: unknown; needsUpdate?: boolean; dispose?: () => void } | null;
    aoMap?: { image?: unknown; needsUpdate?: boolean; dispose?: () => void } | null;
    emissiveMap?: { image?: unknown; needsUpdate?: boolean; dispose?: () => void } | null;
  },
  maxSize: number = activeSettings.maxGlbTextureSize,
): void {
  if (maxSize >= 2048 || typeof document === 'undefined') return;
  const slots = ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'aoMap', 'emissiveMap'] as const;
  const seen = new Set<object>();
  for (const slot of slots) {
    const tex = material[slot];
    if (!tex || typeof tex !== 'object' || seen.has(tex)) continue;
    seen.add(tex);
    const img = tex.image as
      | HTMLImageElement
      | ImageBitmap
      | HTMLCanvasElement
      | { width?: number; height?: number; __mrDownscaledTo?: number }
      | null
      | undefined;
    if (!img || typeof img !== 'object') continue;
    const w = Number((img as { width?: number }).width || 0);
    const h = Number((img as { height?: number }).height || 0);
    const curMax = Math.max(w, h);
    if (curMax <= maxSize || curMax <= 0) continue;
    const tagged = img as { __mrDownscaledTo?: number };
    if (tagged.__mrDownscaledTo && tagged.__mrDownscaledTo <= maxSize) continue;
    try {
      const scale = maxSize / curMax;
      const tw = Math.max(1, Math.round(w * scale));
      const th = Math.max(1, Math.round(h * scale));
      const canvas = document.createElement('canvas');
      canvas.width = tw;
      canvas.height = th;
      const ctx = canvas.getContext('2d');
      if (!ctx) continue;
      ctx.drawImage(img as CanvasImageSource, 0, 0, tw, th);
      (canvas as unknown as { __mrDownscaledTo?: number }).__mrDownscaledTo = maxSize;
      // Close old ImageBitmap if supported to immediately release decoded RAM
      if (typeof ImageBitmap !== 'undefined' && img instanceof ImageBitmap && typeof img.close === 'function') {
        img.close();
      }
      tex.image = canvas;
      tex.needsUpdate = true;
    } catch {
      // Keep original image if canvas draw fails
    }
  }
}
