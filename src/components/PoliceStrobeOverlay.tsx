import React, { useEffect, useRef } from 'react';
import { getLensDirtTexture } from '../game/lensDirt';
import { samplePoliceDoubleStrobe } from '../game/models';

const VERTEX_SHADER = `
  attribute vec2 aPos;
  varying vec2 vUv;
  void main() {
    vUv = aPos * 0.5 + 0.5;
    gl_Position = vec4(aPos, 0.0, 1.0);
  }
`;

// Verbatim police presence lens wash, anamorphic horizon streak & lens-dirt flare equations
// from RadialBlurShader in src/game/engine.ts (lines 545-651) — zero audio, zero boxy DOM strips.
const FRAGMENT_SHADER = `
  precision mediump float;
  uniform vec2 uCenter;
  uniform float uAspect;
  uniform vec3 uSirenColor;
  uniform float uSirenWash;
  uniform float uSirenBiasX;
  uniform sampler2D uLensDirtTex;
  uniform float uLensStrength;
  uniform vec3 uLensWeights;
  varying vec2 vUv;

  void main() {
    if (uSirenWash <= 0.0001) {
      gl_FragColor = vec4(0.0, 0.0, 0.0, 1.0);
      return;
    }

    vec2 dir = vUv - uCenter;
    vec2 aspectDir = vec2(dir.x * uAspect, dir.y);
    float dist = length(aspectDir);

    vec3 outRgb = vec3(0.0);

    // Full-frame soft atmospheric police lens wash & subtle anamorphic glare
    float outerMask = smoothstep(0.12, 0.92, dist);
    float lowerMask = 1.0 - smoothstep(0.05, 0.78, vUv.y);
    float sideBias = clamp(0.72 + (vUv.x - 0.5) * uSirenBiasX * 0.85, 0.32, 1.18);
    float washAlpha = clamp(uSirenWash * (outerMask * 0.72 + lowerMask * 0.62) * sideBias, 0.0, 0.24);

    // Subtle horizontal anamorphic lens glare across lower-mid outer horizon
    float bandY = exp(-pow((vUv.y - 0.24) / 0.11, 2.0));
    float anamorphic = bandY * smoothstep(0.16, 0.62, abs(vUv.x - 0.5)) * uSirenWash * 0.42;

    // Soft screen/additive blend for rich cinematic blue -> violet -> red glare
    outRgb += uSirenColor * (washAlpha + anamorphic);

    // Organic lens optics, anamorphic streaks & soft hex bokeh glints catching pursuing police strobes
    vec3 dirt = texture2D(uLensDirtTex, vUv).rgb;
    float filmMask = dirt.r * uLensWeights.x;
    float streakMask = dirt.b * uLensWeights.z;
    if (filmMask > 0.004 || streakMask > 0.004) {
      float sirenDir = clamp(0.68 + (vUv.x - 0.5) * uSirenBiasX * 0.95, 0.28, 1.32);
      vec3 sirenCatch = uSirenColor * (uSirenWash * 4.6 * sirenDir);

      float activeScale = clamp(uLensStrength / 0.22, 0.0, 1.0);
      float combinedFilm = filmMask * 0.85 + streakMask * 1.15;
      vec3 filmAdd = (sirenCatch * combinedFilm) * activeScale * 0.22;

      // Strict peak opacity cap <= 0.22
      outRgb += clamp(filmAdd, vec3(0.0), vec3(0.22));
    }

    gl_FragColor = vec4(outRgb, 1.0);
  }
`;

function compileShader(gl: WebGLRenderingContext, type: number, source: string): WebGLShader | null {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    gl.deleteShader(shader);
    return null;
  }
  return shader;
}

export const PoliceStrobeOverlay: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const gl = canvas.getContext('webgl', {
      alpha: false,
      antialias: false,
      depth: false,
      stencil: false,
      premultipliedAlpha: false,
      preserveDrawingBuffer: false,
      powerPreference: 'low-power',
    });
    if (!gl) return;

    const vs = compileShader(gl, gl.VERTEX_SHADER, VERTEX_SHADER);
    const fs = compileShader(gl, gl.FRAGMENT_SHADER, FRAGMENT_SHADER);
    if (!vs || !fs) {
      if (vs) gl.deleteShader(vs);
      if (fs) gl.deleteShader(fs);
      return;
    }

    const program = gl.createProgram();
    if (!program) {
      gl.deleteShader(vs);
      gl.deleteShader(fs);
      return;
    }
    gl.attachShader(program, vs);
    gl.attachShader(program, fs);
    gl.linkProgram(program);
    gl.deleteShader(vs);
    gl.deleteShader(fs);

    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      gl.deleteProgram(program);
      return;
    }
    gl.useProgram(program);

    // Full-screen quad
    const quadBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, quadBuf);
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
      gl.STATIC_DRAW,
    );
    const aPos = gl.getAttribLocation(program, 'aPos');
    gl.enableVertexAttribArray(aPos);
    gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);

    // Reuse the game's real procedural lens dirt & anamorphic bokeh texture
    const lensCanvasTex = getLensDirtTexture('cosmic_crystal');
    const lensGlTex = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, lensGlTex);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texImage2D(
      gl.TEXTURE_2D,
      0,
      gl.RGBA,
      gl.RGBA,
      gl.UNSIGNED_BYTE,
      lensCanvasTex.image as HTMLCanvasElement,
    );

    const uCenter = gl.getUniformLocation(program, 'uCenter');
    const uAspect = gl.getUniformLocation(program, 'uAspect');
    const uSirenColor = gl.getUniformLocation(program, 'uSirenColor');
    const uSirenWash = gl.getUniformLocation(program, 'uSirenWash');
    const uSirenBiasX = gl.getUniformLocation(program, 'uSirenBiasX');
    const uLensDirtTex = gl.getUniformLocation(program, 'uLensDirtTex');
    const uLensStrength = gl.getUniformLocation(program, 'uLensStrength');
    const uLensWeights = gl.getUniformLocation(program, 'uLensWeights');

    gl.uniform2f(uCenter, 0.5, 0.45);
    gl.uniform1i(uLensDirtTex, 0);
    gl.uniform1f(uLensStrength, 0.22);
    // Exact weights from PROFILE_CONFIGS.cosmic_crystal in src/game/lensDirt.ts
    gl.uniform3f(uLensWeights, 0.88, 0.94, 0.98);

    const resize = () => {
      // Smooth atmospheric glare renders cleanly at half-res (zero GPU overhead during loading)
      const w = Math.max(1, Math.floor(window.innerWidth * 0.5));
      const h = Math.max(1, Math.floor(window.innerHeight * 0.5));
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.uniform1f(uAspect, window.innerWidth / Math.max(1, window.innerHeight));
    };
    resize();
    window.addEventListener('resize', resize);

    const strobeSample = { red: 0, blue: 0 };
    const startTime = performance.now();
    let rafId = 0;

    const tick = (now: number) => {
      rafId = requestAnimationFrame(tick);
      const elapsed = (now - startTime) * 0.001;

      // Exact in-game double-strobe curve & color mix (src/game/engine.ts lines 10755-10791)
      const s = samplePoliceDoubleStrobe(elapsed, 0, strobeSample);
      const peak = Math.max(s.blue, s.red);
      const sum = Math.max(0.001, s.blue + s.red);
      const rMix = s.red / sum;
      const gMix = (s.blue * 0.333 + s.red * 0.05) / sum;
      const bMix = (s.blue + s.red * 0.102) / sum;

      const sirenWash = 0.22 * peak;
      const sirenBiasX = Math.sin(elapsed * 0.55) * 0.38;

      gl.uniform3f(uSirenColor, rMix, gMix, bMix);
      gl.uniform1f(uSirenWash, sirenWash);
      gl.uniform1f(uSirenBiasX, sirenBiasX);
      gl.drawArrays(gl.TRIANGLES, 0, 6);
    };

    rafId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      gl.deleteTexture(lensGlTex);
      gl.deleteBuffer(quadBuf);
      gl.deleteProgram(program);
      gl.getExtension('WEBGL_lose_context')?.loseContext();
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      className="absolute inset-0 w-full h-full pointer-events-none select-none z-[5]"
      style={{ mixBlendMode: 'screen' }}
      aria-hidden="true"
    />
  );
};
