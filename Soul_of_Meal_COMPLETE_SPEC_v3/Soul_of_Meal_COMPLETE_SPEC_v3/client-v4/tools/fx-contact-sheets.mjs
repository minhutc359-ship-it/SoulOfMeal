import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { chromium } from '@playwright/test';
import { createServer } from 'vite';

const output = resolve(process.env.SOM_FX_OUTPUT ?? 'test-results/fx-contact-sheets');
const server = await createServer({ logLevel: 'warn', server: { host: '127.0.0.1', port: 4176, strictPort: true } });
await server.listen();
let browser;
try {
  browser = await chromium.launch();
  const page = await browser.newPage();
  await page.goto('http://127.0.0.1:4176/dev/fx-studio/');
  await page.waitForFunction(() => document.querySelector('#catalog-count').textContent.startsWith('244/'));
  const sheets = await page.evaluate(async () => {
    const [{ effects }, { loadHeroPreview }, { clearFrame, composite, createFrame, createFx }] = await Promise.all([
      import('/src/fx/catalog.generated.js'), import('/src/fx/hero-preview.js'), import('/src/fx/pixel-runtime.js'),
    ]);
    const { actor } = await loadHeroPreview();
    const groups = Map.groupBy(effects, effect => effect.category);
    const results = [];
    for (const [category, group] of groups) {
      const modules = await Promise.all(group.map(effect => effect.load()));
      const columns = 4, cellWidth = 212, cellHeight = 134;
      const sheet = document.createElement('canvas');
      sheet.width = columns * cellWidth;
      sheet.height = Math.ceil(group.length / columns) * cellHeight;
      const paint = sheet.getContext('2d', { alpha: false });
      paint.fillStyle = '#172022';
      paint.fillRect(0, 0, sheet.width, sheet.height);
      paint.imageSmoothingEnabled = false;
      paint.font = '13px system-ui';
      for (const [index, module] of modules.entries()) {
        const { size: [w, h], origin: [x, y], duration } = module.meta;
        const image = document.createElement('canvas');
        image.width = w;
        image.height = h;
        const imageCtx = image.getContext('2d');
        const frame = createFrame(w, h);
        const bytes = imageCtx.createImageData(w, h);
        const fx = createFx(module, { x, y, actor, seed: 13 });
        let best = 0;
        for (let sample = 0; sample < 10; sample++) {
          clearFrame(frame);
          fx.draw(frame);
          composite(frame, bytes.data);
          let opaque = 0;
          for (let i = 3; i < bytes.data.length; i += 4) if (bytes.data[i] > 20) opaque++;
          if (opaque > best) { best = opaque; imageCtx.putImageData(bytes, 0, 0); }
          fx.update(duration / 10);
        }
        const left = index % columns * cellWidth;
        const top = Math.floor(index / columns) * cellHeight;
        const scale = Math.min((cellWidth - 14) / w, (cellHeight - 30) / h);
        paint.fillStyle = '#263334';
        paint.fillRect(left + 2, top + 2, cellWidth - 4, cellHeight - 4);
        paint.drawImage(image, left + (cellWidth - w * scale) / 2, top + 5, w * scale, h * scale);
        paint.fillStyle = '#fff3d8';
        paint.fillText(group[index].id, left + 8, top + cellHeight - 7, cellWidth - 16);
      }
      results.push({ category, png: sheet.toDataURL().split(',')[1], count: group.length });
    }
    return results;
  });
  await mkdir(output, { recursive: true });
  await Promise.all(sheets.map(sheet => writeFile(resolve(output, `${sheet.category}.png`), Buffer.from(sheet.png, 'base64'))));
  console.log(`Rendered ${sheets.reduce((total, sheet) => total + sheet.count, 0)} effects on ${sheets.length} contact sheets.`);
} finally {
  await browser?.close();
  await server.close();
}
