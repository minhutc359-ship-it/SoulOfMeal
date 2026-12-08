import { drawSprite } from '../adventure/art.ts';
import { SPIRITS } from '../adventure/content.ts';
import { spriteActor } from '../fx/bridge.js';
import { sceneEffects } from '../fx/scene.js';
import { uprightDirection } from '../fx/orientation.js';

const impact = {
  fire: 'fire/spirit-flame',
  water: 'water/splash',
  wood: 'nature/healing-bloom',
  light: 'holy/feather-burst',
  shadow: 'shadow/dark-explosion',
};
const cues = {
  level: 'ui/level-up',
  orb: 'pickups/collect-burst',
  blades: 'melee/sword-slash',
  pulse: 'water/splash',
  meteor: 'fire/meteor',
  vortex: 'shadow/black-hole',
  hit: 'impacts/hit-spark',
};

export async function survivalEffects(canvas, fighter, id, reduced) {
  const spirit = SPIRITS[id];
  const basic = spirit.basics[0];
  const hazardEffect = 'nature/spore-burst';
  const dashEffect = 'arcane/blink-out';
  const field = sceneEffects(canvas, [...Object.values(cues), impact[spirit.element], basic.fx, hazardEffect, dashEffect], { reduced });
  if (!field) return undefined;
  await field.ready;
  const maskCanvas = document.createElement('canvas');
  maskCanvas.width = maskCanvas.height = 48;
  const mask = maskCanvas.getContext('2d', { willReadFrequently: true });
  mask.imageSmoothingEnabled = false;
  drawSprite(mask, fighter, 'idle', 0, 24, 43, 1, 48);
  const actor = spriteActor(mask.getImageData(0, 0, 48, 48), { x: 24, y: 43 });
  const seen = new Uint32Array(16);
  let lastHazard = 0;
  let lastDash = 0;

  return {
    get pending() { return field.pending; },
    update(game, seconds) {
      if (seconds <= 0) return;
      if (game.hazard.flash > lastHazard) {
        lastHazard = game.hazard.flash;
        if (lastHazard > game.tick) field.play(hazardEffect, game.hazard, { durationScale: .5 });
      }
      if (game.player.dashUntil > lastDash) {
        lastDash = game.player.dashUntil;
        field.play(dashEffect, { x: game.player.x, y: game.player.y }, { actor, durationScale: .35 });
      }
      game.marks.forEach((mark, index) => {
        if (seen[index] === mark.serial) return;
        seen[index] = mark.serial;
        if (mark.until <= game.tick) return;
        if (mark.kind === 'bolt') {
          const facing = { x: mark.x - mark.fromX, y: mark.y - mark.fromY };
          if (basic.shape !== 'projectile') {
            field.play(basic.fx, { x: mark.fromX, y: mark.fromY - 7 },
              { actor, ...uprightDirection(facing), durationScale: .34 });
          }
          field.play(impact[spirit.element], { x: mark.x, y: mark.y - 12 }, { durationScale: .3 });
          return;
        }
        const anchor = mark.kind === 'level' ? () => game.player
          : { x: mark.x, y: mark.y - (mark.kind === 'hit' ? 12 : 0) };
        field.play(cues[mark.kind], anchor, { actor, durationScale: .4, radius: mark.radius,
          seconds: (mark.until - game.tick) / 30 });
      });
      field.tick(seconds);
    },
    draw(context, layer) { field.draw(context, layer); },
    dispose() { field.dispose(); },
  };
}
