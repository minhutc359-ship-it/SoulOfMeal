import { PixelFxBridge, spriteActor } from '../fx/bridge.js';
import { retimeAct } from '../fx/timing.js';
import { effects } from './effects.js';
import { SPIRITS, HEAVY } from './content.ts';
import { drawSprite } from './art.ts';

export async function createEffects(canvas, sprites, ids, reducedMotion) {
  const names = new Set([HEAVY.fx, 'impacts/parry', 'impacts/hit-spark', 'spawn/poof']);
  for (const id of ids) {
    const spirit = SPIRITS[id];
    for (const ability of [...spirit.basics, spirit.skill1, spirit.skill2, spirit.ultimate]) names.add(ability.fx);
  }
  const modules = new Map(await Promise.all([...names].map(async name => {
    try { return [name, await effects[name]?.()]; }
    catch { return [name, undefined]; }
  })));
  const masks = new Map();
  const maskCanvas = document.createElement('canvas');
  maskCanvas.width = maskCanvas.height = 64;
  const paint = maskCanvas.getContext('2d', { willReadFrequently: true });
  paint.imageSmoothingEnabled = false;
  for (const id of ids) {
    paint.clearRect(0, 0, 64, 64);
    drawSprite(paint, sprites.get(id), 'idle', 0, 32, 58, 1, 64);
    masks.set(id, spriteActor(paint.getImageData(0, 0, 64, 64), { x: 32, y: 58 }));
  }
  const bridge = new PixelFxBridge({ width: canvas.width, height: canvas.height, quality: 'low' });
  const expiring = new Map();

  function spawn(id, name, point, tick, options) {
    const module = modules.get(name);
    if (!module || reducedMotion) return;
    const rate = options?.durationScale ?? 1;
    if (bridge.spawn(id, module, { anchor: () => point, flashReduction: true, ...options }) && module.meta.loop) {
      expiring.set(id, tick + Math.max(8, Math.floor(30 * rate * module.meta.duration)));
    }
  }

  return {
    onEvent(event, state) {
      const fighter = state.party[state.slot];
      if (event.type === 'release' && event.ability.shape !== 'projectile') {
        const module = modules.get(event.ability.fx);
        if (!module) return;
        const ability = event.ability;
        const startTick = event.tick - ability.windup;
        const plan = retimeAct(module, { startTick, releaseTick: event.tick,
          endTick: event.tick + ability.active + ability.recovery,
          hitTicks: ability.hits.map(marker => startTick + marker) });
        spawn(event.id, ability.fx, event.point, event.tick, {
          actor: masks.get(fighter.id), angle: Math.atan2(event.dir.y, event.dir.x),
          durationScale: plan.durationScale,
        });
      }
      if (event.type === 'hit' && event.amount > 0) {
        spawn(event.id, 'impacts/hit-spark', { x: event.point.x, y: event.point.y - 14 }, event.tick, { durationScale: .6 });
      }
      if (event.type === 'defense' && event.action === 'parry') {
        spawn(`parry-${event.tick}`, 'impacts/parry', event.point, event.tick, { durationScale: .4 });
      }
      if (event.type === 'defeat') {
        spawn(`down-${event.target}`, 'spawn/poof', event.point, event.tick, { durationScale: .5 });
      }
    },
    tick(tick, seconds) {
      for (const [id, stopAt] of expiring) {
        if (tick >= stopAt) { bridge.stop(id); expiring.delete(id); }
      }
      bridge.update(seconds);
    },
    draw(ctx, layer) { bridge.draw(ctx, layer); },
    dispose() { expiring.clear(); bridge.dispose(); },
  };
}
