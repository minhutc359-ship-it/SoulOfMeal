import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';

import { materializeSplashAssets } from '../client/build/materializeSplashAssets.js';

export default defineConfig({
  plugins: [{ name: 'original-splash-assets', config() { materializeSplashAssets(); } }],
  base: './',
  publicDir: false,
  server: { fs: { allow: [fileURLToPath(new URL('..', import.meta.url))] } },
});
