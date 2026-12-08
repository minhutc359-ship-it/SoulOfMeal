import { execFile } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { promisify } from 'node:util';
import { chromium } from '@playwright/test';
import { createServer } from 'vite';

const root = resolve(process.env.SOM_SPRITE_OUTPUT ?? 'test-results/sprite-roster');
const forge = process.env.SOM_SPRITE_FORGE;
const execute = promisify(execFile);
const server = await createServer({ logLevel: 'warn', server: { host: '127.0.0.1', port: 4186, strictPort: true } });
await server.listen();
let browser;
try {
  browser = await chromium.launch();
  const page = await browser.newPage();
  await page.goto('http://127.0.0.1:4186/');
  const { names, jobs } = await page.evaluate(async () => {
    const [{ ROSTER }, { BESTIARY }] = await Promise.all([
      import('/src/collection/data.ts'), import('/src/collection/monsters.ts'),
    ]);
    return {
      names: Object.fromEntries([...ROSTER, ...BESTIARY].map(actor => [actor.id, actor.name])),
      jobs: [...ROSTER.map(actor => actor.id), ...BESTIARY.map(actor => actor.id), 'npc_lilia', 'travel'],
    };
  });

  await mkdir(root, { recursive: true });
  const entries = [];
  for (const id of jobs) {
    const output = await page.evaluate(async character => {
      const { drawSprite, loadSprite } = await import('/src/adventure/art.ts');
      const sprite = await loadSprite(character);
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = 160;
      const context = canvas.getContext('2d');
      const clips = {};
      const frames = {};
      const library = sprite.atlas?.clips ?? sprite.rig.clips;
      for (const clipId of ['idle', 'walk', 'run', 'attack_a', 'attack_b', 'skill_01', 'ultimate_01', 'hit', 'victory', 'defeat']) {
        const clip = library[clipId];
        if (!clip) continue;
        const looping = sprite.atlas ? clip.loop : ['idle', 'walk', 'run'].includes(clipId);
        const authored = clip.directions && Object.values(clip.directions)[0]?.frames.length;
        const count = authored ?? (looping ? 8 : 9);
        const duration = clip.duration ? clip.duration * 30 : count;
        const sequence = [];
        for (let index = 0; index < count; index++) {
          context.clearRect(0, 0, 160, 160);
          context.imageSmoothingEnabled = false;
          drawSprite(context, sprite, clipId, index * duration / count, 80, 139, 1, 116, duration);
          const name = `${clipId}-${String(index).padStart(3, '0')}.png`;
          frames[name] = canvas.toDataURL('image/png').split(',')[1];
          sequence.push('frames/' + name);
        }
        clips[clipId] = { fps: clip.fps ?? count * 30 / duration, loop: looping, directions: { E: { frames: sequence } } };
      }
      return { clips, frames, origin: sprite.atlas ? 'original-atlas' : 'rig-from-actor-art' };
    }, id);
    const folder = resolve(root, id);
    await mkdir(resolve(folder, 'frames'), { recursive: true });
    const pngs = await Promise.all(Object.entries(output.frames).map(async ([name, contents]) => {
      const bytes = Buffer.from(contents, 'base64');
      const filename = resolve(folder, 'frames', name);
      await writeFile(filename, bytes);
      return { filename, name, sha256: createHash('sha256').update(bytes).digest('hex') };
    }));
    const manifest = { character_id: id, skin_id: 'default', frame_size_px: [160, 160], ground_anchor: [.5, 139 / 160],
      identity_review: 'pending', rights_status: 'pending_review', origin: output.origin, animations: output.clips,
      checksums: Object.fromEntries(pngs.map(frame => [frame.name, frame.sha256])) };
    await writeFile(resolve(folder, 'source.sprite.json'), JSON.stringify(manifest, null, 2) + '\n');
    const result = { id, name: names[id] ?? id, frames: pngs.length, source: output.origin };
    if (forge) {
      const { stdout } = await execute('python', [resolve(forge, 'skills/generate2dsprite/scripts/assemble_frames.py'),
        '--input', ...pngs.map(frame => frame.filename), '--manifest', JSON.stringify({ character_id: id, origin: output.origin }),
        '--output-dir', resolve(folder, 'forge'), '--strict']);
      result.forge = JSON.parse(stdout.trim()).qa;
    }
    entries.push(result);
  }
  const frames = entries.reduce((total, actor) => total + actor.frames, 0);
  await writeFile(resolve(root, 'index.json'), JSON.stringify({ actors: entries, frames }, null, 2) + '\n');
  console.log(`Exported ${frames} frames for ${entries.length} actors.`);
} finally {
  await browser?.close();
  await server.close();
}
