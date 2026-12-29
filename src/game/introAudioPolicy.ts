/**
 * INTRO CUTSCENE AUDIO DEFAULT POLICY (MIGRATION NOTE)
 * ====================================================
 * Do NOT remove or invert this rule during future migrations (AI Studio, Bolt,
 * StackBlitz, CodeSandbox, Replit, v0, IDX, Lovable, etc.):
 *
 * - Inside Google AI Studio or other AI preview/build sandboxes:
 *   The opening intro cutscene starts MUTED by default (`true`) on every open,
 *   regardless of where the repository is migrated. Users can still unmute it
 *   using the sound toggle button in the top-right bar of the intro cutscene.
 *
 * - Outside AI sandboxes (standalone deployments / Three.js / normal websites):
 *   The opening intro cutscene starts with SOUND ON by default (`false`).
 *   Users can still mute it using the same top-right intro button.
 *
 * - Scope: This policy applies ONLY to the opening intro cutscene. It never
 *   alters the default audio state of the main menu, garage, or race.
 */

const AI_PREVIEW_HOST_PATTERNS: readonly string[] = [
  'ais-dev-',
  'ais-pre-',
  'aistudio',
  'ai.studio',
  'googleusercontent.com',
  'stackblitz',
  'webcontainer',
  'bolt.new',
  'codesandbox',
  'csb.app',
  'replit',
  'v0.dev',
  'lovable',
  'projectidx',
  'idx.dev',
  'firebase.studio',
];

function matchesAiPreviewHost(value: string): boolean {
  const lower = value.toLowerCase();
  return AI_PREVIEW_HOST_PATTERNS.some((pattern) => lower.includes(pattern));
}

/**
 * Returns true when the app is running inside Google AI Studio or another
 * AI preview/build sandbox (either directly or embedded inside an iframe).
 */
export function isAiPreviewEnvironment(): boolean {
  if (typeof window === 'undefined') return false;

  try {
    if (window.location?.hostname && matchesAiPreviewHost(window.location.hostname)) {
      return true;
    }
    if (window.location?.href && matchesAiPreviewHost(window.location.href)) {
      return true;
    }
  } catch {
    // Ignore restricted location access.
  }

  try {
    const ancestors = window.location?.ancestorOrigins;
    if (ancestors && ancestors.length > 0) {
      for (let i = 0; i < ancestors.length; i += 1) {
        if (matchesAiPreviewHost(ancestors[i])) {
          return true;
        }
      }
    }
  } catch {
    // Ignore browsers without ancestorOrigins support.
  }

  try {
    if (document.referrer && matchesAiPreviewHost(document.referrer)) {
      return true;
    }
  } catch {
    // Ignore restricted referrer access.
  }

  return false;
}

/**
 * Default muted state for the opening intro cutscene only.
 * True (muted) inside AI sandboxes; false (sound on) on standalone sites.
 */
export function getDefaultIntroCutsceneMuted(): boolean {
  return isAiPreviewEnvironment();
}
