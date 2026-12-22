import { getActiveGraphicsSettings } from './graphicsSettings';

export interface GamepadInputState {
  connected: boolean;
  name: string;
  throttle: number; // -1..1
  steer: number; // -1 (right) .. +1 (left) matching engine steerIn convention
  drift: boolean;
  nitro: boolean;
  firePressed: boolean;
  trapPressed: boolean;
  jumpPressed: boolean;
  empPressed: boolean;
  chopperPressed: boolean;
  cameraPressed: boolean;
  pausePressed: boolean;
  recoverPressed: boolean;
  detonatePressed: boolean;
}

export interface ConnectedGamepadInfo {
  connected: boolean;
  id: string;
  label: string;
  kind: 'xbox' | 'playstation' | 'generic' | 'none';
  hasRumble: boolean;
}

export type RumblePreset = 'light' | 'hit' | 'explosion' | 'nitro' | 'land' | 'takedown';

const DEADZONE = 0.14;
const TRIGGER_THRESHOLD = 0.08;

let prevButtons: boolean[] = [];

function applyDeadzone(raw: number, dz = DEADZONE): number {
  const abs = Math.abs(raw);
  if (abs <= dz) return 0;
  const norm = (abs - dz) / (1 - dz);
  // Subtle quadratic curve for crisp center precision & full-lock turning
  return Math.sign(raw) * (norm * 0.72 + norm * norm * 0.28);
}

function getActiveGamepad(): Gamepad | null {
  if (typeof navigator === 'undefined' || typeof navigator.getGamepads !== 'function') {
    return null;
  }
  const pads = navigator.getGamepads();
  if (!pads) return null;
  for (let i = 0; i < pads.length; i += 1) {
    const p = pads[i];
    if (p && p.connected) return p;
  }
  return null;
}

export function getConnectedGamepadInfo(): ConnectedGamepadInfo {
  const gp = getActiveGamepad();
  if (!gp) {
    return {
      connected: false,
      id: '',
      label: '',
      kind: 'none',
      hasRumble: false,
    };
  }
  const lower = gp.id.toLowerCase();
  let kind: ConnectedGamepadInfo['kind'] = 'generic';
  let label = gp.id.split('(')[0].trim() || 'Gamepad';
  if (lower.includes('xbox') || lower.includes('xinput') || lower.includes('microsoft')) {
    kind = 'xbox';
    label = 'Xbox Controller';
  } else if (
    lower.includes('dualshock') ||
    lower.includes('dualsense') ||
    lower.includes('playstation') ||
    lower.includes('wireless controller') ||
    lower.includes('054c')
  ) {
    kind = 'playstation';
    label = 'PlayStation Controller';
  }
  const actuator = (gp as Gamepad & { vibrationActuator?: { playEffect?: unknown } }).vibrationActuator;
  return {
    connected: true,
    id: gp.id,
    label,
    kind,
    hasRumble: Boolean(actuator && typeof actuator.playEffect === 'function'),
  };
}

function isPressed(gp: Gamepad, idx: number): boolean {
  const btn = gp.buttons[idx];
  return Boolean(btn && (btn.pressed || btn.value > 0.55));
}

function buttonValue(gp: Gamepad, idx: number): number {
  const btn = gp.buttons[idx];
  if (!btn) return 0;
  return btn.value > TRIGGER_THRESHOLD ? btn.value : btn.pressed ? 1 : 0;
}

function wasJustPressed(gp: Gamepad, idx: number): boolean {
  return isPressed(gp, idx) && !Boolean(prevButtons[idx]);
}

export function pollGamepadInput(): GamepadInputState {
  const gp = getActiveGamepad();
  if (!gp) {
    if (prevButtons.length > 0) prevButtons = [];
    return {
      connected: false,
      name: '',
      throttle: 0,
      steer: 0,
      drift: false,
      nitro: false,
      firePressed: false,
      trapPressed: false,
      jumpPressed: false,
      empPressed: false,
      chopperPressed: false,
      cameraPressed: false,
      pausePressed: false,
      recoverPressed: false,
      detonatePressed: false,
    };
  }

  // Note: engine steerIn uses +1 for LEFT, -1 for RIGHT
  const stickX = applyDeadzone(gp.axes[0] ?? 0);
  const steer = -stickX;

  const rt = buttonValue(gp, 7);
  const lt = buttonValue(gp, 6);
  let throttle = rt - lt;
  if (Math.abs(throttle) < 0.05) {
    const stickY = applyDeadzone(gp.axes[1] ?? 0, 0.25);
    if (Math.abs(stickY) > 0) {
      throttle = -stickY;
    }
  }
  throttle = Math.max(-1, Math.min(1, throttle));

  const drift = isPressed(gp, 1) || isPressed(gp, 4); // B / Circle or LB / L1
  const nitro = isPressed(gp, 0) || isPressed(gp, 5); // A / Cross or RB / R1

  const firePressed = wasJustPressed(gp, 2); // X / Square
  const trapPressed = wasJustPressed(gp, 3); // Y / Triangle
  const jumpPressed = wasJustPressed(gp, 12) || wasJustPressed(gp, 10); // D-Pad Up or L3
  const empPressed = wasJustPressed(gp, 13); // D-Pad Down
  const chopperPressed = wasJustPressed(gp, 15); // D-Pad Right
  const recoverPressed = wasJustPressed(gp, 14); // D-Pad Left
  const cameraPressed = wasJustPressed(gp, 8) || wasJustPressed(gp, 11); // View/Share or R3
  const pausePressed = wasJustPressed(gp, 9); // Menu/Options
  const detonatePressed = firePressed;

  // Snapshot buttons for next edge-detection tick
  prevButtons = gp.buttons.map((b) => Boolean(b && (b.pressed || b.value > 0.55)));

  return {
    connected: true,
    name: gp.id,
    throttle,
    steer,
    drift,
    nitro,
    firePressed,
    trapPressed,
    jumpPressed,
    empPressed,
    chopperPressed,
    cameraPressed,
    pausePressed,
    recoverPressed,
    detonatePressed,
  };
}

let lastRumbleAt = 0;

export function rumbleGamepad(
  strongMagnitude: number,
  weakMagnitude: number,
  durationMs: number,
  force = false,
): void {
  if (!force && !getActiveGraphicsSettings().gamepadVibration) return;
  const gp = getActiveGamepad();
  if (!gp) return;
  const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
  if (!force && now - lastRumbleAt < 65) return;
  lastRumbleAt = now;

  const actuator = (
    gp as Gamepad & {
      vibrationActuator?: {
        playEffect?: (
          type: string,
          params: {
            startDelay: number;
            duration: number;
            strongMagnitude: number;
            weakMagnitude: number;
          },
        ) => Promise<unknown>;
      };
    }
  ).vibrationActuator;

  if (!actuator || typeof actuator.playEffect !== 'function') return;
  try {
    void actuator
      .playEffect('dual-rumble', {
        startDelay: 0,
        duration: Math.max(20, Math.min(1000, Math.round(durationMs))),
        strongMagnitude: Math.max(0, Math.min(1, strongMagnitude)),
        weakMagnitude: Math.max(0, Math.min(1, weakMagnitude)),
      })
      .catch(() => {
        // Ignore unsupported browser rumble errors
      });
  } catch {
    // Ignore unsupported browser rumble errors
  }
}

export function triggerRumblePreset(preset: RumblePreset, scale = 1.0): void {
  const s = Math.max(0.2, Math.min(1.4, scale));
  switch (preset) {
    case 'light':
      rumbleGamepad(0.18 * s, 0.25 * s, 70);
      break;
    case 'hit':
      rumbleGamepad(0.55 * s, 0.42 * s, 140);
      break;
    case 'land':
      rumbleGamepad(0.45 * s, 0.22 * s, 110);
      break;
    case 'nitro':
      rumbleGamepad(0.22 * s, 0.38 * s, 90);
      break;
    case 'explosion':
      rumbleGamepad(0.95 * s, 0.72 * s, 280);
      break;
    case 'takedown':
      rumbleGamepad(1.0 * s, 0.85 * s, 340);
      break;
  }
}
