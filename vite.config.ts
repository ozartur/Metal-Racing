import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {defineConfig} from 'vite';

const VIRTUAL_3D_ASSETS_ID = 'virtual:3d-assets';
const RESOLVED_VIRTUAL_3D_ASSETS_ID = '\0' + VIRTUAL_3D_ASSETS_ID;

function scanPublic3dAssets(rootDir: string): string[] {
  const baseDir = path.resolve(rootDir, 'public/3d');
  if (!fs.existsSync(baseDir)) return [];
  const results: string[] = [];
  const walk = (dir: string) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const fullPath = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        walk(fullPath);
      } else if (/\.(glb|gltf|hdr|png|jpg|jpeg|webp)$/i.test(entry.name)) {
        const rel = path.relative(baseDir, fullPath).split(path.sep).join('/');
        results.push(`/3d/${rel}`);
      }
    }
  };
  walk(baseDir);
  return results.sort();
}

export default defineConfig(() => {
  return {
    plugins: [
      react(),
      tailwindcss(),
      {
        name: 'virtual-3d-assets-manifest',
        resolveId(id: string) {
          if (id === VIRTUAL_3D_ASSETS_ID) return RESOLVED_VIRTUAL_3D_ASSETS_ID;
          return null;
        },
        load(id: string) {
          if (id === RESOLVED_VIRTUAL_3D_ASSETS_ID) {
            const assets = scanPublic3dAssets(__dirname);
            return `export const AVAILABLE_3D_ASSETS = ${JSON.stringify(assets)};\n`;
          }
          return null;
        },
      },
      // Copies src/assets into dist/ so root-relative URLs like
      // "/src/assets/images/..." (e.g. generate_image output) still resolve
      // in production builds. Do not remove.
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(__dirname, 'dist');
          const srcAssets = path.resolve(__dirname, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, {recursive: true, force: true});
          }
        },
      },
    ],
    // Pre-bundle pre-installed React hook libraries at boot so lazy discovery
    // with HMR disabled cannot split React across mismatched .vite/deps hashes.
    optimizeDeps: {
      include: [
        'react',
        'react-dom',
        'react-dom/client',
        'lucide-react',
        'three',
        'three/addons/controls/OrbitControls.js',
        'three/addons/lights/RectAreaLightUniformsLib.js',
        'three/addons/loaders/DRACOLoader.js',
        'three/addons/loaders/GLTFLoader.js',
        'three/addons/loaders/RGBELoader.js',
        'three/addons/postprocessing/EffectComposer.js',
        'three/addons/postprocessing/OutputPass.js',
        'three/addons/postprocessing/RenderPass.js',
        'three/addons/postprocessing/ShaderPass.js',
        'three/addons/postprocessing/UnrealBloomPass.js',
        'three/addons/utils/BufferGeometryUtils.js',
      ],
    },
    resolve: {
      dedupe: ['react', 'react-dom'],
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      host: '0.0.0.0',
      port: 3000,
      allowedHosts: true as const,
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
