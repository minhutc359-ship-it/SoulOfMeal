import { createHash } from 'node:crypto';
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const originalClient = new URL('../../client/', import.meta.url);
const iconNames = ['icon-192.png', 'icon-512.png', 'maskable-512.png'];

export function offlinePackage() {
  return {
    name: 'soul-of-meal-v4-offline',
    apply: 'build',
    transformIndexHtml: {
      order: 'post',
      handler: () => [{ tag: 'link', attrs: { rel: 'manifest', href: './app.webmanifest' }, injectTo: 'head' }],
    },
    writeBundle(options, bundle) {
      const output = resolve(options.dir ?? 'dist');
      mkdirSync(resolve(output, 'icons'), { recursive: true });
      for (const icon of iconNames) copyFileSync(new URL('assets/original/app/' + icon, originalClient), resolve(output, 'icons', icon));
      const originalManifest = JSON.parse(readFileSync(new URL('app.webmanifest', originalClient), 'utf8'));
      const manifest = {
        ...originalManifest,
        name: 'Soul of Meal · Vạn Vị Chi Giới',
        icons: originalManifest.icons.map(icon => ({ ...icon, src: 'icons/' + icon.src.split('/').pop() })),
      };
      writeFileSync(resolve(output, 'app.webmanifest'), JSON.stringify(manifest));
      // Audio streams use Range requests and are outside the optional offline pack.
      const urls = [
        ...Object.keys(bundle).filter(path => path === 'index.html' || (path.startsWith('assets/') && !path.endsWith('.mp3'))),
        'app.webmanifest',
        ...iconNames.map(icon => 'icons/' + icon),
      ].sort();
      const entries = urls.map(url => {
        const file = readFileSync(resolve(output, url));
        return { url, bytes: file.length, integrity: 'sha256-' + createHash('sha256').update(file).digest('base64') };
      });
      const originalWorker = readFileSync(new URL('offline-worker.js', originalClient), 'utf8');
      // Keep the V3 practice worker behavior intact. Only downloads of versioned build
      // files use the same-origin session on an authenticated Vercel preview.
      const worker = `{
        const fetch = (request, init) => self.fetch(
          request instanceof Request && request.credentials === 'omit' && request.mode !== 'navigate'
            ? new Request(request, { credentials: 'same-origin' }) : request, init);
        ${originalWorker}
      }`;
      const build = createHash('sha256').update(JSON.stringify(entries)).update(worker).digest('hex');
      const offlineManifest = {
        schema: 1,
        build,
        bytes: entries.reduce((sum, item) => sum + item.bytes, 0),
        entries,
      };
      writeFileSync(resolve(output, 'offline-manifest.json'), JSON.stringify(offlineManifest));
      writeFileSync(resolve(output, 'offline-worker.js'), 'const OFFLINE_PACKAGE = ' + JSON.stringify(offlineManifest) + ';\n' + worker);
    },
  };
}
