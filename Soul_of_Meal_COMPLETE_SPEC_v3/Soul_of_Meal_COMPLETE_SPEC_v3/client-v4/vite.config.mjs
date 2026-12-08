import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import { offlinePackage } from './build/offlinePackage.mjs';

import { materializeSplashAssets } from '../client/build/materializeSplashAssets.js';

export default defineConfig({
  plugins: [{ name: 'original-splash-assets', config() { materializeSplashAssets(); } }, offlinePackage()],
  base: './',
  publicDir: false,
  server: { fs: { allow: [fileURLToPath(new URL('..', import.meta.url))] } },
});
