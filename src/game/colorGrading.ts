import { useSyncExternalStore } from 'react';
import * as THREE from 'three';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import type { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';

export const ANALOG_SYNTH_EXPOSURE = 1.05;

export const ANALOG_SYNTH_BLOOM = {
  threshold: 0.85,
  strength: 0.35,
  radius: 0.4,
} as const;

export interface BloomBaseline {
  threshold: number;
  strength: number;
  radius: number;
  enabled: boolean;
}

/**
 * Global toggle for the Analog Synth-Realism Color Grading & Post-Processing stack.
 * Enabled by default for all players; toggleable only inside Test Mode / Dev Mode
 * so raw ungraded textures and models can be inspected/screenshotted on demand.
 */
let colorGradingEnabled = true;
const listeners = new Set<() => void>();

export function isColorGradingEnabled(): boolean {
  return colorGradingEnabled;
}

export function setColorGradingEnabled(enabled: boolean): void {
  if (colorGradingEnabled === enabled) return;
  colorGradingEnabled = enabled;
  listeners.forEach((cb) => cb());
}

export function subscribeColorGrading(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function useColorGradingEnabled(): boolean {
  return useSyncExternalStore(
    subscribeColorGrading,
    isColorGradingEnabled,
    isColorGradingEnabled,
  );
}

/**
 * Display-referred sRGB grading shader placed AFTER OutputPass:
 * - Lift (#0B131E): cool charcoal-steel shadow tint without lifting black floors
 * - Gamma (1.0): neutral midtones preserving authentic metallic vehicle paints
 * - Gain (#FFF3E0): warm amber-gold highlight warmth
 * - Contrast (1.08): crisp filmic punch around mid-grey
 * - Vignette (~0.13): subtle ~13% corner falloff preserving alpha
 * - Dynamic Film Grain (~0.03): screen-pixel animated dithering to eliminate dark sky banding
 */
export const AnalogSynthRealismShader = {
  uniforms: {
    tDiffuse: { value: null as THREE.Texture | null },
    uEnabled: { value: 1.0 },
    uLift: { value: new THREE.Color(0x0b131e) },
    uGamma: { value: new THREE.Vector3(1.0, 1.0, 1.0) },
    uGain: { value: new THREE.Color(0xfff3e0) },
    uContrast: { value: 1.08 },
    uVignette: { value: 0.13 },
    uGrain: { value: 0.03 },
    uTime: { value: 0.0 },
    uResolution: { value: new THREE.Vector2(1920, 1080) },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float uEnabled;
    uniform vec3 uLift;
    uniform vec3 uGamma;
    uniform vec3 uGain;
    uniform float uContrast;
    uniform float uVignette;
    uniform float uGrain;
    uniform float uTime;
    uniform vec2 uResolution;
    varying vec2 vUv;

    float hash12(vec2 p) {
      vec3 p3 = fract(vec3(p.xyx) * 0.1031);
      p3 += dot(p3, p3.yzx + 33.33);
      return fract((p3.x + p3.y) * p3.z);
    }

    void main() {
      vec4 texel = texture2D(tDiffuse, vUv);
      if (uEnabled <= 0.5 || texel.a <= 0.001) {
        gl_FragColor = texel;
        return;
      }

      vec3 col = clamp(texel.rgb, 0.0, 1.0);
      float luma = dot(col, vec3(0.2126, 0.7152, 0.0722));

      // 1. Lift (deep cool steel-blue shadows #0B131E without washing out black floors)
      float shadowWeight = pow(1.0 - luma, 2.2) * 0.75 * smoothstep(0.0, 0.05, luma + 0.015);
      float liftLuma = dot(uLift, vec3(0.2126, 0.7152, 0.0722));
      vec3 liftDelta = uLift - vec3(liftLuma * 0.72);
      col = clamp(col + liftDelta * shadowWeight, 0.0, 1.0);

      // 2. Gamma (neutral 1.0 midtones to keep car metallic paint realistic)
      col = pow(max(col, vec3(0.0)), vec3(1.0) / max(uGamma, vec3(0.01)));

      // 3. Gain (subtle warm amber/gold highlight tint #FFF3E0)
      float hiWeight = smoothstep(0.35, 0.98, luma);
      col *= mix(vec3(1.0), uGain * 1.03, hiWeight * 0.85);

      // 4. Filmic Contrast (1.08 around mid-grey)
      col = clamp((col - 0.5) * uContrast + 0.5, 0.0, 1.0);

      // 5. Subtle Vignette (~13% corner darkening, scaled by alpha)
      vec2 centered = vUv - 0.5;
      float distSq = dot(centered, centered);
      float vig = 1.0 - smoothstep(0.18, 0.56, distSq) * uVignette;
      col *= mix(1.0, vig, texel.a);

      // 6. Dynamic Film Grain (~0.03) in screen pixel space to eliminate sky banding
      vec2 pixelCoord = floor(vUv * max(uResolution, vec2(1.0)));
      float tSeed = fract(uTime * 17.31);
      float grain = hash12(pixelCoord + tSeed * 437.5854) - 0.5;
      col += grain * uGrain * mix(1.0, 0.55, luma) * texel.a;

      gl_FragColor = vec4(clamp(col, 0.0, 1.0), texel.a);
    }
  `,
};

export function createColorGradingPass(): ShaderPass {
  const pass = new ShaderPass(AnalogSynthRealismShader);
  pass.uniforms.uEnabled.value = colorGradingEnabled ? 1.0 : 0.0;
  return pass;
}

export function syncColorGradingPass(
  pass: ShaderPass | null | undefined,
  enabled: boolean,
  elapsedSec: number,
  width: number,
  height: number,
): void {
  if (!pass) return;
  pass.uniforms.uEnabled.value = enabled ? 1.0 : 0.0;
  pass.uniforms.uTime.value = elapsedSec;
  (pass.uniforms.uResolution.value as THREE.Vector2).set(
    Math.max(1, width),
    Math.max(1, height),
  );
}

export function resolveEffectiveExposure(baselineExposure: number): number {
  return colorGradingEnabled ? ANALOG_SYNTH_EXPOSURE : baselineExposure;
}

export function applyToneMappingAndBloom(
  renderer: THREE.WebGLRenderer,
  baselineExposure: number,
  bloomPass?: UnrealBloomPass | null,
  baselineBloom?: BloomBaseline | null,
  allowBloom = true,
): void {
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = colorGradingEnabled ? ANALOG_SYNTH_EXPOSURE : baselineExposure;

  if (!bloomPass) return;
  if (colorGradingEnabled) {
    bloomPass.enabled = allowBloom;
    bloomPass.threshold = ANALOG_SYNTH_BLOOM.threshold;
    bloomPass.strength = ANALOG_SYNTH_BLOOM.strength;
    bloomPass.radius = ANALOG_SYNTH_BLOOM.radius;
  } else if (baselineBloom) {
    bloomPass.enabled = allowBloom && baselineBloom.enabled;
    bloomPass.threshold = baselineBloom.threshold;
    bloomPass.strength = baselineBloom.strength;
    bloomPass.radius = baselineBloom.radius;
  } else {
    bloomPass.enabled = false;
  }
}
