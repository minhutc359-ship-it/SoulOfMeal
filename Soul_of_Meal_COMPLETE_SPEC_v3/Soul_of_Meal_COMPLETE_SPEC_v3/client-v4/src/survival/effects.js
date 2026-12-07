import { drawSprite } from '../adventure/art.ts';
import { PixelFxBridge, spriteActor } from '../fx/bridge.js';

const effects = {
  level: () => import('pixelfx/fx/ui/level-up'),
  orb: () => import('pixelfx/fx/pickups/xp-orb'),
  meteor: () => import('pixelfx/fx/fire/meteor'),
  vortex: () => import('pixelfx/fx/shadow/black-hole'),
};
const durations = { level: .32, orb: .35, meteor: .28, vortex: .4 };

export async function survivalEffects(canvas, fighter, reducedMotion) {
  if (reducedMotion) return undefined;
  const pairs = await Promise.all(Object.entries(effects).map(async ([key, load]) => {
    try { return [key, await load()]; }
    catch { return [key, undefined]; }
  }));
  const modules = Object.fromEntries(pairs);
  const maskCanvas = document.createElement('canvas');
  maskCanvas.width = maskCanvas.height = 48;
  const mask = maskCanvas.getContext('2d', { willReadFrequently: true });
  if (!mask) return undefined;
  mask.imageSmoothingEnabled = false;
  drawSprite(mask, fighter, 'idle', 0, 24, 43, 1, 48);
  const actor = spriteActor(mask.getImageData(0, 0, 48, 48), { x: 24, y: 43 });
  const bridge = new PixelFxBridge({ width: canvas.width, height: canvas.height, quality: 'low' });
  const expiry = new Map();
  const seen = new Uint32Array(16);

  return {
    update(game, seconds) {
      if (seconds <= 0) return;
      for (const [id, until] of expiry) {
        if (game.tick >= until) { bridge.stop(id); expiry.delete(id); }
      }
      game.marks.forEach((mark, index) => {
        if (seen[index] === mark.serial) return;
        seen[index] = mark.serial;
        const kind = mark.kind;
        const fx = modules[kind];
        if (!fx || mark.until <= game.tick) return;
        const center = { x: mark.x, y: mark.y };
        const id = `survival-${mark.serial}`;
        const spawned = bridge.spawn(id, fx, {
          anchor: () => kind === 'level' ? game.player : center,
          actor, durationScale: durations[kind], flashReduction: true,
          maxInstances: kind === 'orb' ? 2 : 1,
        });
        if (spawned && fx.meta.loop) expiry.set(id, mark.until);
      });
      bridge.update(seconds);
    },
    draw(context, layer) { if (bridge.count) bridge.draw(context, layer); },
    dispose() { bridge.dispose(); expiry.clear(); },
  };
}
