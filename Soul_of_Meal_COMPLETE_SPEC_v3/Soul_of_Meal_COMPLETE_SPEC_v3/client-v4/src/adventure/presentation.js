import { uprightDirection } from '../fx/orientation.js';
import { PixelFxBridge, spriteActor } from '../fx/bridge.js';
import { retimeAct } from '../fx/timing.js';
import { bossEffects, reactionEffects } from './effects.js';
import { preloadEffects } from '../fx/scene.js';
import { SPIRITS, HEAVY } from './content.ts';
import { drawSprite } from './art.ts';

export async function createEffects(canvas, sprites, ids, reducedMotion, encounter, challenge) {
  const attacks = challenge?.boss === 'pepper' ? bossEffects.challenge : bossEffects[encounter] ?? bossEffects.training;
  const names = new Set([HEAVY.fx, 'impacts/parry', 'impacts/hit-spark', 'impacts/crit-hit', 'holy/feather-burst',
    'ui/damage-number', 'ui/crit-number', 'spawn/poof', 'spawn/summon-rise', 'arcane/blink-out', 'arcane/magic-circle-cast', ...attacks, ...Object.values(reactionEffects)]);
  for (const id of ids) {
    const spirit = SPIRITS[id];
    for (const ability of [...spirit.basics, spirit.skill1, spirit.skill2, spirit.ultimate]) {
      if (ability.shape !== 'projectile') names.add(ability.fx);
    }
  }
  const modules = reducedMotion ? new Map() : await preloadEffects(names);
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
  const tells = new Map();
  const groundAligned = new Set(['ice/ice-spikes', 'ice/snowflake-burst', 'fire/meteor',
    'fire/flame-pillar', 'lightning/lightning-strike', 'shadow/hex-sigil', 'arcane/star-fall']);

  function spawn(id, name, point, tick, options) {
    const module = modules.get(name);
    if (!module || reducedMotion) return false;
    const rate = options?.durationScale ?? 1;
    const started = bridge.spawn(id, module, { anchor: () => point, flashReduction: true, ...options });
    if (started && module.meta.loop) {
      expiring.set(id, tick + Math.max(8, Math.floor(30 * rate * module.meta.duration)));
    }
    return started;
  }

  return {
    get pending() { return bridge.count > 0; },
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
          actor: masks.get(fighter.id),
          ...(['line', 'cone'].includes(ability.shape) ? { reach: ability.range } : ability.shape === 'circle' ? { radius: ability.range } : {}),
          ...uprightDirection(event.dir, (ability.shape === 'line' || ability.shape === 'cone') && !module.meta.actor && !groundAligned.has(ability.fx)),
          durationScale: plan.durationScale,
        });
      }
      if (event.type === 'hit') {
        const hit = !event.amount ? 'holy/feather-burst' : event.crit ? 'impacts/crit-hit' : 'impacts/hit-spark';
        spawn(event.id, hit, { x: event.point.x, y: event.point.y - 14 }, event.tick, { durationScale: .6 });
        return event.amount > 0 && spawn(`number-${event.id}`, event.crit ? 'ui/crit-number' : 'ui/damage-number',
          { x: event.point.x, y: event.point.y - 24 }, event.tick, { text: String(event.amount), durationScale: .58, maxInstances: 2 });

      }
      if (event.type === 'defense') {
        spawn(`defense-${event.tick}`, event.action === 'parry' ? 'impacts/parry' : 'arcane/blink-out',
          event.point, event.tick, { actor: masks.get(fighter.id), durationScale: .4 });
      }
      if (event.type === 'tell') {
        const enemy = state.enemies.find(enemy => enemy.id === event.enemy);
        if (enemy?.kind === 'boss') tells.set(event.enemy, { ...event.tell, phase: enemy.phase });
      }
      if (event.type === 'phase') {
        const boss = state.enemies.find(enemy => enemy.id === event.enemy);
        if (boss) spawn(`phase-${event.tick}`, 'arcane/magic-circle-cast', boss.position, event.tick, { durationScale: .42 });
      }
      if (event.type === 'reaction') {
        spawn(`reaction-${event.tick}-${event.point.x}-${event.point.y}`, reactionEffects[event.name],
          event.point, event.tick, { actor: masks.get(fighter.id), durationScale: .5 });
      }
      if (event.type === 'switch') {
        spawn(`switch-${event.tick}`, 'spawn/summon-rise', state.position, event.tick,
          { actor: masks.get(fighter.id), durationScale: .4 });
      }
      if (event.type === 'defeat') {
        spawn(`down-${event.target}`, 'spawn/poof', event.point, event.tick, { durationScale: .5 });
      }
    },
    tick(tick, seconds, state) {
      for (const [id, tell] of tells) {
        const current = state.enemies.find(enemy => enemy.id === id);
        if (!current || current.phase !== tell.phase || (tick < tell.resolves && (current.hp <= 0 || !current.tell))) tells.delete(id);
        else if (tick >= tell.resolves) {
          tells.delete(id);
          const animation = attacks[tell.phase - 1];
          if (animation === 'ice/ice-spikes' && tell.shape === 'line') {
            const { origin, direction, range } = tell;
            const flip = direction.x < 0;
            // Place short eruptions along the strike on the floor so their blades rise vertically.
            const length = range / 4;
            const reach = Math.max(22, length * Math.abs(direction.x));
            for (let index = 0; index < 4; index++) {
              const distance = length * (index + .5);
              const point = { x: origin.x + direction.x * distance - reach * .5 * (flip ? -1 : 1),
                y: origin.y + direction.y * distance };
              spawn(`boss-${id}-${tell.resolves}-${index}`, animation, point, tick, {
                flip, reach, height: 35, seed: tell.resolves + index, durationScale: .42, critical: true,
              });
            }
            continue;
          }
          const upright = groundAligned.has(animation);
          const point = upright && tell.shape === 'line'
            ? { x: tell.origin.x + tell.direction.x * tell.range * .55, y: tell.origin.y + tell.direction.y * tell.range * .55 }
            : tell.origin;
          spawn(`boss-${id}-${tell.resolves}`, animation, point, tick, {
            ...uprightDirection(tell.direction, !upright && tell.shape !== 'circle'), radius: tell.range,
            durationScale: .5, critical: true,
          });
        }
      }
      for (const [id, stopAt] of expiring) {
        if (tick >= stopAt) { bridge.stop(id); expiring.delete(id); }
      }
      bridge.update(seconds);
    },
    draw(ctx, layer) { bridge.draw(ctx, layer); },
    dispose() { expiring.clear(); tells.clear(); bridge.dispose(); },
  };
}
