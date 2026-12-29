import { CarId } from './types';

export type EngineAudioClass = 'v8_muscle' | 'sports' | 'heavy_truck' | 'hover_turbine';

export interface VehicleHandlingProfile {
  engineClass: EngineAudioClass;
  /** Relative physical mass (1.0 = agile buggy, 2.65 = heavy 6x6 truck). */
  mass: number;
  idleRpm: number;
  redlineRpm: number;
  shiftUpRpm: number;
  shiftDownRpm: number;
  /** Torque-cut duration during upshift (seconds). */
  shiftCutSec: number;
  /** Forward gear ratios (1st..Nth; 6-speed standard, 7-speed hyper/interceptor). */
  gearRatios: readonly number[];
  /** Relative wheel-speed fraction reached at redline in each gear (1st..Nth). */
  gearTopFractions: readonly number[];
  reverseRatio: number;
  /** Low-RPM torque multiplier (< 3500 RPM). */
  lowEndTorque: number;
  /** Mid/high powerband peak multiplier (4500-7200 RPM). */
  peakTorque: number;
  /** Center of peak torque band in normalized RPM (0..1). */
  peakBandCenter: number;
  /** Width of peak torque band in normalized RPM. */
  peakBandWidth: number;
  /** Redline top-end falloff multiplier. */
  topEndTorque: number;
  /** Engine braking strength when coasting off-throttle. */
  engineBrakeForce: number;
  /** Quadratic aerodynamic drag coefficient. */
  aeroDrag: number;
  /** Steering response speed (higher = crisper turn-in). */
  steerTurnIn: number;
  /** Steering return-to-center speed. */
  steerReturn: number;
  /** Minimum steering multiplier at very high speed (250+ km/h). */
  highSpeedSteerScale: number;
  /** Base lateral tire/hover grip when driving normally. */
  normalGrip: number;
  /** Lateral grip while drifting. */
  driftGrip: number;
  /** Rear power-oversteer tendency under heavy throttle + steering. */
  powerOversteer: number;
  /** Natural counter-steer stabilizing torque while sliding. */
  counterSteerAssist: number;
  /** Longitudinal braking/accel weight-shift sensitivity. */
  weightTransferRate: number;
  /** Suspension pitch dive/squat multiplier. */
  pitchDiveGain: number;
  /** Cornering body-roll multiplier. */
  bodyRollGain: number;
  /** Suspension pitch spring stiffness / damping (hover = floaty). */
  pitchStiffness: number;
  pitchDamping: number;
  /** Suspension roll spring stiffness / damping (hover = floaty). */
  rollStiffness: number;
  rollDamping: number;
  /** Ramming damage multiplier scaled by vehicle mass/dozer. */
  ramDamageMult: number;
  /** Subtle extra lateral glide for hovercraft. */
  hoverGlide: boolean;
}

export interface TransmissionState {
  /** -1 = Reverse, 1..N = Forward gears (6 or 7 depending on vehicle class) */
  gear: number;
  rpm: number;
  /** Normalized RPM in 0..1 (idle -> redline). */
  rpmRatio: number;
  /** Smoothed throttle load in 0..1 (drives audio growl & turbo whine). */
  throttleLoad: number;
  shiftCutTimer: number;
  shiftCooldown: number;
  revLimitTimer: number;
  revCutActive: boolean;
  backfireCooldown: number;
  prevThrottle: number;
  /** Longitudinal weight transfer: +1 = nose dive (braking), -1 = rear squat (accel). */
  weightLong: number;
  /** Lateral weight transfer: -1..+1 from cornering G-force. */
  weightLat: number;
  /** Smoothed progressive steering input (-1..+1). */
  steerCurrent: number;
  /** Smooth yaw inertia velocity for heavy/hover turn feel. */
  yawRate: number;
}

/** Reusable zero-allocation output struct filled by `stepVehicleTransmission`. */
export interface TransmissionStepResult {
  newForward: number;
  upshifted: boolean;
  downshifted: boolean;
  blowOffIntensity: number;
  backfireIntensity: number;
  isRevLimiting: boolean;
  decelForce: number;
}

export function createTransmissionStepResult(): TransmissionStepResult {
  return {
    newForward: 0,
    upshifted: false,
    downshifted: false,
    blowOffIntensity: 0,
    backfireIntensity: 0,
    isRevLimiting: false,
    decelForce: 0,
  };
}

const PROFILE_SPORTS: VehicleHandlingProfile = {
  engineClass: 'sports',
  mass: 1.0,
  idleRpm: 980,
  redlineRpm: 8200,
  shiftUpRpm: 7544, // ~92% of 8200 redline — crisp upshift before limiter
  shiftDownRpm: 3450,
  shiftCutSec: 0.11,
  gearRatios: [3.58, 2.46, 1.78, 1.35, 1.07, 0.86],
  gearTopFractions: [0.22, 0.37, 0.53, 0.69, 0.85, 1.0],
  reverseRatio: 3.1,
  lowEndTorque: 0.88,
  peakTorque: 1.24,
  peakBandCenter: 0.72,
  peakBandWidth: 0.28,
  topEndTorque: 0.94,
  engineBrakeForce: 10.5,
  aeroDrag: 0.0029,
  steerTurnIn: 10.5,
  steerReturn: 12.5,
  highSpeedSteerScale: 0.56,
  normalGrip: 9.2,
  driftGrip: 2.35,
  powerOversteer: 0.16,
  counterSteerAssist: 0.66,
  weightTransferRate: 6.5,
  pitchDiveGain: 1.05,
  bodyRollGain: 1.02,
  pitchStiffness: 112,
  pitchDamping: 13.5,
  rollStiffness: 118,
  rollDamping: 11.5,
  ramDamageMult: 1.0,
  hoverGlide: false,
};

const PROFILE_HAVOC_SPORTS: VehicleHandlingProfile = {
  engineClass: 'sports',
  mass: 1.18,
  idleRpm: 960,
  redlineRpm: 8400,
  shiftUpRpm: 7728, // ~92% of 8400 redline — 7-speed close-ratio interceptor
  shiftDownRpm: 3650,
  shiftCutSec: 0.088,
  gearRatios: [3.62, 2.68, 2.04, 1.58, 1.26, 1.02, 0.84],
  gearTopFractions: [0.19, 0.32, 0.45, 0.59, 0.73, 0.87, 1.0],
  reverseRatio: 3.0,
  lowEndTorque: 0.92,
  peakTorque: 1.28,
  peakBandCenter: 0.74,
  peakBandWidth: 0.27,
  topEndTorque: 0.98,
  engineBrakeForce: 11.2,
  aeroDrag: 0.0027,
  steerTurnIn: 12.2,
  steerReturn: 14.0,
  highSpeedSteerScale: 0.60,
  normalGrip: 10.4,
  driftGrip: 2.45,
  powerOversteer: 0.14,
  counterSteerAssist: 0.72,
  weightTransferRate: 7.4,
  pitchDiveGain: 0.96,
  bodyRollGain: 0.86,
  pitchStiffness: 128,
  pitchDamping: 14.8,
  rollStiffness: 134,
  rollDamping: 13.2,
  ramDamageMult: 1.32,
  hoverGlide: false,
};

const PROFILE_V8_MUSCLE: VehicleHandlingProfile = {
  engineClass: 'v8_muscle',
  mass: 1.52,
  idleRpm: 920,
  redlineRpm: 7400,
  shiftUpRpm: 6808, // ~92% of 7400 redline — 6-speed muscle
  shiftDownRpm: 2950,
  shiftCutSec: 0.13,
  gearRatios: [3.42, 2.28, 1.62, 1.24, 0.98, 0.78],
  gearTopFractions: [0.22, 0.37, 0.53, 0.69, 0.85, 1.0],
  reverseRatio: 3.15,
  lowEndTorque: 1.24,
  peakTorque: 1.28,
  peakBandCenter: 0.62,
  peakBandWidth: 0.34,
  topEndTorque: 0.88,
  engineBrakeForce: 12.0,
  aeroDrag: 0.0031,
  steerTurnIn: 8.4,
  steerReturn: 10.6,
  highSpeedSteerScale: 0.53,
  normalGrip: 7.9,
  driftGrip: 2.02,
  powerOversteer: 0.44,
  counterSteerAssist: 0.58,
  weightTransferRate: 5.8,
  pitchDiveGain: 1.22,
  bodyRollGain: 1.18,
  pitchStiffness: 96,
  pitchDamping: 11.4,
  rollStiffness: 98,
  rollDamping: 9.8,
  ramDamageMult: 1.28,
  hoverGlide: false,
};

const PROFILE_HEAVY_TRUCK: VehicleHandlingProfile = {
  engineClass: 'heavy_truck',
  mass: 2.65,
  idleRpm: 820,
  redlineRpm: 6200,
  shiftUpRpm: 5704, // ~92% of 6200 redline — 6-speed heavy
  shiftDownRpm: 2450,
  shiftCutSec: 0.165,
  gearRatios: [3.95, 2.65, 1.88, 1.38, 1.05, 0.82],
  gearTopFractions: [0.19, 0.33, 0.49, 0.66, 0.83, 1.0],
  reverseRatio: 3.6,
  lowEndTorque: 1.18,
  peakTorque: 1.12,
  peakBandCenter: 0.52,
  peakBandWidth: 0.36,
  topEndTorque: 0.82,
  engineBrakeForce: 13.5,
  aeroDrag: 0.0036,
  steerTurnIn: 6.2,
  steerReturn: 8.4,
  highSpeedSteerScale: 0.49,
  normalGrip: 7.3,
  driftGrip: 2.15,
  powerOversteer: 0.22,
  counterSteerAssist: 0.52,
  weightTransferRate: 4.2,
  pitchDiveGain: 1.38,
  bodyRollGain: 1.56,
  pitchStiffness: 78,
  pitchDamping: 9.5,
  rollStiffness: 72,
  rollDamping: 8.2,
  ramDamageMult: 1.65,
  hoverGlide: false,
};

const PROFILE_HOVER_VIPER: VehicleHandlingProfile = {
  engineClass: 'hover_turbine',
  mass: 0.96,
  idleRpm: 1150,
  redlineRpm: 8900,
  shiftUpRpm: 8188, // ~92% of 8900 redline — 7-speed hyper/hover
  shiftDownRpm: 3900,
  shiftCutSec: 0.075,
  gearRatios: [3.48, 2.58, 1.98, 1.55, 1.24, 1.01, 0.83],
  gearTopFractions: [0.20, 0.33, 0.46, 0.60, 0.74, 0.87, 1.0],
  reverseRatio: 2.9,
  lowEndTorque: 1.08,
  peakTorque: 1.30,
  peakBandCenter: 0.70,
  peakBandWidth: 0.32,
  topEndTorque: 1.02,
  engineBrakeForce: 7.2,
  aeroDrag: 0.0024,
  steerTurnIn: 9.4,
  steerReturn: 9.8,
  highSpeedSteerScale: 0.62,
  normalGrip: 5.9,
  driftGrip: 1.78,
  powerOversteer: 0.28,
  counterSteerAssist: 0.70,
  weightTransferRate: 4.8,
  pitchDiveGain: 1.15,
  bodyRollGain: 1.32,
  pitchStiffness: 64,
  pitchDamping: 6.8,
  rollStiffness: 66,
  rollDamping: 6.5,
  ramDamageMult: 1.0,
  hoverGlide: true,
};

const PROFILE_OMEGA_HOVER: VehicleHandlingProfile = {
  engineClass: 'hover_turbine',
  mass: 1.95,
  idleRpm: 1100,
  redlineRpm: 8800,
  shiftUpRpm: 8096, // ~92% of 8800 redline — 7-speed apex hypercar
  shiftDownRpm: 3800,
  shiftCutSec: 0.08,
  gearRatios: [3.44, 2.54, 1.94, 1.52, 1.22, 0.99, 0.81],
  gearTopFractions: [0.20, 0.33, 0.46, 0.60, 0.74, 0.87, 1.0],
  reverseRatio: 2.85,
  lowEndTorque: 1.16,
  peakTorque: 1.34,
  peakBandCenter: 0.68,
  peakBandWidth: 0.34,
  topEndTorque: 1.04,
  engineBrakeForce: 7.8,
  aeroDrag: 0.0023,
  steerTurnIn: 8.6,
  steerReturn: 9.2,
  highSpeedSteerScale: 0.60,
  normalGrip: 6.4,
  driftGrip: 1.88,
  powerOversteer: 0.24,
  counterSteerAssist: 0.72,
  weightTransferRate: 4.6,
  pitchDiveGain: 1.18,
  bodyRollGain: 1.36,
  pitchStiffness: 60,
  pitchDamping: 6.4,
  rollStiffness: 62,
  rollDamping: 6.2,
  ramDamageMult: 1.55,
  hoverGlide: true,
};

const PROFILE_POLICE_INTERCEPTOR: VehicleHandlingProfile = {
  ...PROFILE_V8_MUSCLE,
  mass: 1.48,
  shiftCutSec: 0.105,
  normalGrip: 9.0,
  driftGrip: 2.25,
  steerTurnIn: 10.2,
  powerOversteer: 0.28,
  counterSteerAssist: 0.68,
};

export function getVehicleHandlingProfile(carId: CarId): VehicleHandlingProfile {
  switch (carId) {
    case 'marauder':
      return PROFILE_V8_MUSCLE;
    case 'battle_trak':
    case 'spec_semi_truck':
    case 'spec_excavator':
    case 'spec_mars_hauler':
    case 'spec_lunar_harvester':
    case 'spec_mars_cutter':
    case 'spec_mlrs':
    case 'spec_lunar_rover':
      return PROFILE_HEAVY_TRUCK;
    case 'air_blade':
    case 'spec_drone':
    case 'spec_chopper':
    case 'spec_police_chopper':
    case 'spec_lunar_dropship':
    case 'spec_mars_tiltjet':
      return PROFILE_HOVER_VIPER;
    case 'omega_archon':
      return PROFILE_OMEGA_HOVER;
    case 'havoc_titan':
    case 'selene_cyber':
      return PROFILE_HAVOC_SPORTS;
    case 'spec_police_car':
      return PROFILE_POLICE_INTERCEPTOR;
    case 'dirt_devil':
    default:
      return PROFILE_SPORTS;
  }
}

export function createTransmissionState(profile: VehicleHandlingProfile): TransmissionState {
  return {
    gear: 1,
    rpm: profile.idleRpm,
    rpmRatio: 0.08,
    throttleLoad: 0,
    shiftCutTimer: 0,
    shiftCooldown: 0,
    revLimitTimer: 0,
    revCutActive: false,
    backfireCooldown: 0,
    prevThrottle: 0,
    weightLong: 0,
    weightLat: 0,
    steerCurrent: 0,
    yawRate: 0,
  };
}

export function resetTransmissionState(tx: TransmissionState, profile: VehicleHandlingProfile): void {
  tx.gear = 1;
  tx.rpm = profile.idleRpm;
  tx.rpmRatio = 0.08;
  tx.throttleLoad = 0;
  tx.shiftCutTimer = 0;
  tx.shiftCooldown = 0;
  tx.revLimitTimer = 0;
  tx.revCutActive = false;
  tx.backfireCooldown = 0;
  tx.prevThrottle = 0;
  tx.weightLong = 0;
  tx.weightLat = 0;
  tx.steerCurrent = 0;
  tx.yawRate = 0;
}

/** Smooth parametric torque curve: moderate low-RPM pull, peak mid-high surge, gentle redline taper. */
export function evaluateTorqueCurve(rpmNorm: number, profile: VehicleHandlingProfile): number {
  const n = rpmNorm < 0 ? 0 : rpmNorm > 1 ? 1 : rpmNorm;
  // Smooth baseline interpolation from low-end torque to top-end
  const base = profile.lowEndTorque + (profile.topEndTorque - profile.lowEndTorque) * Math.pow(n, 1.35);
  // Gaussian-like surge centered on the car's powerband (e.g. 4500-7200 RPM)
  const dist = (n - profile.peakBandCenter) / profile.peakBandWidth;
  const bell = Math.exp(-dist * dist * 1.45);
  const peakBonus = Math.max(0, profile.peakTorque - base) * bell;
  return base + peakBonus;
}

/**
 * Zero-allocation 6/7-speed + Reverse gearbox, torque curve, top-gear rev-limiter,
 * aerodynamic drag & engine braking simulation step.
 */
export function stepVehicleTransmission(
  tx: TransmissionState,
  profile: VehicleHandlingProfile,
  forwardVel: number,
  accelIn: number,
  baseAccel: number,
  maxSpeed: number,
  capSpeed: number,
  slopeGravity: number,
  nitroActive: boolean,
  miniTurboActive: boolean,
  airborne: boolean,
  repulseActive: boolean,
  dt: number,
  out: TransmissionStepResult,
): void {
  out.newForward = forwardVel;
  out.upshifted = false;
  out.downshifted = false;
  out.blowOffIntensity = 0;
  out.backfireIntensity = 0;
  out.isRevLimiting = false;
  out.decelForce = 0;

  if (tx.shiftCutTimer > 0) tx.shiftCutTimer = Math.max(0, tx.shiftCutTimer - dt);
  if (tx.shiftCooldown > 0) tx.shiftCooldown = Math.max(0, tx.shiftCooldown - dt);
  if (tx.backfireCooldown > 0) tx.backfireCooldown = Math.max(0, tx.backfireCooldown - dt);

  const throttleNow = accelIn > 0.05 ? Math.min(1, accelIn) : miniTurboActive ? 1 : 0;
  const brakingNow = accelIn < -0.05;
  const targetLoad =
    miniTurboActive || nitroActive
      ? 1.0
      : throttleNow > 0
      ? throttleNow
      : 0;
  const loadRate = targetLoad > tx.throttleLoad ? 10.5 : 8.5;
  tx.throttleLoad += (targetLoad - tx.throttleLoad) * (1 - Math.exp(-loadRate * dt));

  const safeMaxSpeed = Math.max(10, maxSpeed);
  const rpmSpan = Math.max(1000, profile.redlineRpm - profile.idleRpm);

  const maxGear = profile.gearTopFractions.length;

  // Determine Reverse vs Forward gear engagement
  if (forwardVel < -0.6 && brakingNow && tx.gear !== -1) {
    tx.gear = -1;
    tx.shiftCutTimer = 0.08;
  } else if (tx.gear === -1 && (forwardVel >= -0.25 || throttleNow > 0.1)) {
    tx.gear = 1;
    tx.shiftCutTimer = 0.08;
  }

  // Clamp gear index safely within profile bounds
  if (tx.gear > maxGear) {
    tx.gear = maxGear;
  }

  // Compute wheel-coupled RPM for the current gear
  const absFwd = Math.abs(forwardVel);
  let targetRpm = profile.idleRpm;
  if (tx.gear === -1) {
    const revTop = safeMaxSpeed * 0.36;
    targetRpm = profile.idleRpm + Math.min(1.06, absFwd / Math.max(1, revTop)) * rpmSpan * 0.85;
  } else {
    const gearIdx = tx.gear - 1;
    const gearTopSpeed = safeMaxSpeed * profile.gearTopFractions[gearIdx];
    const ratio = absFwd / Math.max(1, gearTopSpeed);
    // Clutch slip near launch so 1st gear revs cleanly off the line
    const launchSlip = tx.gear === 1 && absFwd < 6 && throttleNow > 0.2 ? 0.22 * throttleNow : 0;
    const boostRpmPush = nitroActive || miniTurboActive ? 0.045 : 0;
    targetRpm = profile.idleRpm + (ratio + launchSlip + boostRpmPush) * rpmSpan;
  }

  // Airborne free-revving response
  if (airborne) {
    const airTarget =
      throttleNow > 0.05 || nitroActive
        ? profile.redlineRpm * 0.99
        : Math.max(profile.idleRpm + 600, tx.rpm - 2600 * dt);
    targetRpm = airTarget;
  }

  // Smooth RPM inertia (snappier on upshift/rev-up than coasting)
  const rpmLerpRate = targetRpm > tx.rpm ? (airborne ? 8.5 : 15.0) : tx.shiftCutTimer > 0 ? 18.0 : 10.5;
  tx.rpm += (targetRpm - tx.rpm) * (1 - Math.exp(-rpmLerpRate * dt));

  // Automatic 6/7-Speed Upshift & Downshift Logic (shifts at ~92% redline BEFORE hitting the rev limiter!)
  if (!airborne && tx.gear >= 1 && tx.shiftCooldown <= 0) {
    const gearIdx = tx.gear - 1;
    const gearTopSpeed = safeMaxSpeed * profile.gearTopFractions[gearIdx];
    const shouldShiftUp =
      tx.gear < maxGear &&
      throttleNow > 0.15 &&
      (tx.rpm >= profile.shiftUpRpm || forwardVel >= gearTopSpeed * 0.92);

    const brakeDownshiftBoost = brakingNow ? 1.18 : 1.0;
    const prevTopSpeed = tx.gear > 1 ? safeMaxSpeed * profile.gearTopFractions[gearIdx - 1] : 0;
    const shouldShiftDown =
      tx.gear > 1 &&
      (tx.rpm <= profile.shiftDownRpm * brakeDownshiftBoost ||
        (brakingNow && forwardVel < prevTopSpeed * 0.78));

    if (shouldShiftUp) {
      const prevRatio = profile.gearRatios[gearIdx];
      const nextRatio = profile.gearRatios[gearIdx + 1];
      tx.gear += 1;
      tx.shiftCutTimer = profile.shiftCutSec;
      tx.shiftCooldown = 0.24;
      // Drop RPM realistically according to mechanical gear ratio step
      tx.rpm = Math.max(profile.idleRpm + 1100, tx.rpm * (nextRatio / prevRatio));
      tx.revLimitTimer = 0;
      tx.revCutActive = false;
      out.upshifted = true;
      out.blowOffIntensity = Math.min(1, 0.45 + tx.throttleLoad * 0.45);
      if (tx.backfireCooldown <= 0 && nitroActive) {
        tx.backfireCooldown = 0.75;
        out.backfireIntensity = 0.55;
      }
    } else if (shouldShiftDown) {
      const prevRatio = profile.gearRatios[gearIdx];
      const nextRatio = profile.gearRatios[gearIdx - 1];
      tx.gear -= 1;
      tx.shiftCooldown = 0.22;
      // Crisp rev-match blip on downshift so car exits corners right inside peak powerband
      tx.rpm = Math.min(profile.redlineRpm * 0.90, Math.max(profile.idleRpm + 1400, tx.rpm * (nextRatio / prevRatio)));
      out.downshifted = true;
      if (brakingNow && tx.backfireCooldown <= 0 && tx.rpm > profile.redlineRpm * 0.65) {
        tx.backfireCooldown = 0.85;
        out.backfireIntensity = 0.35;
      }
    }
  }

  // Rev Limiter fuel-cut ONLY engages in final top gear at max speed (or when airborne at full throttle).
  // Gears 1..N-1 upshift cleanly at ~92% redline so the player never bounces prematurely!
  const inTopGear = tx.gear === maxGear;
  const allowLimiter = inTopGear || airborne;
  if (allowLimiter && tx.rpm >= profile.redlineRpm * 0.985 && (throttleNow > 0.35 || nitroActive || airborne)) {
    tx.revLimitTimer += dt;
    // Realistic ~14 Hz fuel-cut flutter cycle (handled smoothly in Web Audio engine gain — NO tapping/clicking SFX!)
    const bouncePhase = (tx.revLimitTimer * 14.0) % 1.0;
    tx.revCutActive = bouncePhase > 0.54;
    out.isRevLimiting = true;
    if (tx.revCutActive) {
      tx.rpm = Math.min(tx.rpm, profile.redlineRpm * 0.955);
    } else {
      tx.rpm = Math.min(profile.redlineRpm * 1.005, tx.rpm);
    }
  } else {
    tx.revLimitTimer = 0;
    tx.revCutActive = false;
  }

  // Clamp normalized RPM
  const rpmNorm = Math.max(0, Math.min(1, (tx.rpm - profile.idleRpm) / rpmSpan));
  tx.rpmRatio = rpmNorm;

  // Detect sharp throttle lift-off at high RPM for Turbo Blow-Off Hiss + subtle low-end exhaust burble
  const liftOff = tx.prevThrottle > 0.55 && throttleNow < 0.12;
  if (liftOff && rpmNorm > 0.58 && !airborne) {
    out.blowOffIntensity = Math.max(out.blowOffIntensity, 0.38 + rpmNorm * 0.48);
    if (tx.backfireCooldown <= 0 && rpmNorm > 0.72) {
      tx.backfireCooldown = 0.9;
      out.backfireIntensity = 0.32 + rpmNorm * 0.25;
    }
  }
  tx.prevThrottle = throttleNow;

  // Longitudinal Acceleration / Torque Curve / Shift Torque Cut / Engine Braking / Aero Drag
  let newForward = forwardVel;
  if (!airborne && !repulseActive) {
    const torqueMult = evaluateTorqueCurve(rpmNorm, profile);
    // Smooth gear-multiplication taper across 6 or 7 gears
    let gearDriveMult = 0.70;
    if (tx.gear === -1) {
      gearDriveMult = 0.72;
    } else if (tx.gear >= 1) {
      const gearFrac = maxGear > 1 ? (tx.gear - 1) / (maxGear - 1) : 0;
      gearDriveMult = 1.24 - gearFrac * 0.54;
    }

    // Aerodynamic drag scales quadratically with velocity
    const aeroDragAccel = profile.aeroDrag * forwardVel * Math.abs(forwardVel);

    if (throttleNow > 0.05 || miniTurboActive) {
      const shiftCutMult = tx.shiftCutTimer > 0 && !miniTurboActive ? 0.14 : 1.0;
      const revCutMult = tx.revCutActive && !nitroActive && !miniTurboActive ? 0.12 : 1.0;
      const boostMult = miniTurboActive ? 1.85 : nitroActive ? 1.68 : 1.0;
      const driveForce =
        baseAccel * Math.max(0.35, throttleNow) * torqueMult * gearDriveMult * shiftCutMult * revCutMult * boostMult;
      newForward += (driveForce + slopeGravity - aeroDragAccel * 0.55) * dt;
    } else if (brakingNow) {
      if (forwardVel > 0.8) {
        // Strong progressive hydraulic braking + engine braking
        const engBrake = profile.engineBrakeForce * (0.28 + rpmNorm * 0.55);
        newForward -= (baseAccel * 1.72 + engBrake + aeroDragAccel) * dt;
      } else {
        // Reverse gear torque curve
        newForward -= (baseAccel * 0.68 * Math.min(1, -accelIn) + aeroDragAccel * 0.3) * dt;
      }
    } else {
      // Coasting: realistic aero drag + RPM-proportional mechanical engine braking
      const gearRatio = tx.gear > 0 ? profile.gearRatios[tx.gear - 1] : profile.reverseRatio;
      const engBrake =
        forwardVel > 0.4
          ? profile.engineBrakeForce * (0.22 + rpmNorm * 0.78) * Math.min(1.35, gearRatio / 1.45)
          : forwardVel < -0.4
          ? -profile.engineBrakeForce * 0.55
          : 0;
      newForward += (slopeGravity - engBrake - aeroDragAccel) * dt;
      // Avoid zero-crossing oscillation when creeping to a stop
      if (forwardVel > 0 && newForward < 0 && Math.abs(slopeGravity) < 2) newForward = 0;
      if (forwardVel < 0 && newForward > 0 && Math.abs(slopeGravity) < 2) newForward = 0;
    }
  }

  // Clamp to speed limits
  const minRev = -safeMaxSpeed * 0.36;
  if (newForward > capSpeed) {
    newForward = capSpeed;
  } else if (newForward < minRev) {
    newForward = minRev;
  }

  out.newForward = newForward;
  out.decelForce = (newForward - forwardVel) / Math.max(dt, 0.001);

  // Dynamic Longitudinal Weight Transfer (+1 nose dive under braking, -1 rear squat under accel)
  const targetWeightLong = airborne
    ? 0
    : Math.max(-1, Math.min(1, -out.decelForce / Math.max(18, baseAccel * 1.15)));
  tx.weightLong += (targetWeightLong - tx.weightLong) * (1 - Math.exp(-profile.weightTransferRate * dt));
}

/**
 * Speed-sensitive progressive steering with dynamic weight-transfer bite
 * and natural counter-steer stability assist.
 */
export function computeSpeedSensitiveYawDelta(
  tx: TransmissionState,
  profile: VehicleHandlingProfile,
  steerIn: number,
  turnRate: number,
  speed: number,
  maxSpeed: number,
  lateralVel: number,
  driftHeld: boolean,
  isDrifting: boolean,
  revSign: number,
  dt: number,
): number {
  const safeMax = Math.max(20, maxSpeed);
  const speedNorm = Math.min(1.25, speed / safeMax);

  // Smooth progressive steering input ramp (faster return to center than turn-in)
  const returning = Math.abs(steerIn) < Math.abs(tx.steerCurrent) || steerIn * tx.steerCurrent < 0;
  const steerLerp = returning ? profile.steerReturn : profile.steerTurnIn;
  tx.steerCurrent += (steerIn - tx.steerCurrent) * (1 - Math.exp(-steerLerp * dt));

  // Inverse velocity steering scaling: agile hairpins, planted 250+ km/h straights
  const speedSteerScale = 1.0 - (1.0 - profile.highSpeedSteerScale) * Math.pow(Math.min(1, speedNorm), 1.15);

  // Low-speed kinematic gate (still allows crisp crawl turning with throttle)
  const baseSteerFactor =
    Math.abs(tx.steerCurrent) > 0.02
      ? Math.max(0.18, Math.min(1, speed / 6.8))
      : Math.min(1, speed / 6.8);

  // Forward weight transfer increases front tire bite; rear squat slightly widens exit line
  const weightTurnMult = 1.0 + tx.weightLong * 0.24;

  // Drift yaw authority + natural counter-steer stabilizing torque
  const driftTurn = isDrifting ? 1.32 : driftHeld && speed > 14 ? 1.24 : 1.0;
  const desiredYaw = tx.steerCurrent * turnRate * speedSteerScale * driftTurn * weightTurnMult * baseSteerFactor * revSign;

  // Natural self-aligning counter-steer assist when sliding sideways
  let counterSteer = 0;
  if (Math.abs(lateralVel) > 2.6 && speed > 12) {
    const slipAngle = Math.atan2(lateralVel, Math.max(6, speed));
    counterSteer = -slipAngle * profile.counterSteerAssist * (isDrifting ? 0.65 : 1.2);
  }

  // Smooth yaw damping so heavy trucks feel weighty and hovercraft glide smoothly
  const yawDampRate = profile.hoverGlide ? 9.5 : profile.engineClass === 'heavy_truck' ? 10.5 : 14.5;
  tx.yawRate += (desiredYaw + counterSteer - tx.yawRate) * (1 - Math.exp(-yawDampRate * dt));

  // Track lateral G-force weight transfer (-1..+1) for suspension body roll
  const targetWeightLat = Math.max(-1, Math.min(1, -(lateralVel * 0.085 + tx.yawRate * speedNorm * 0.34)));
  tx.weightLat += (targetWeightLat - tx.weightLat) * (1 - Math.exp(-profile.weightTransferRate * 1.1 * dt));

  return tx.yawRate * dt;
}
