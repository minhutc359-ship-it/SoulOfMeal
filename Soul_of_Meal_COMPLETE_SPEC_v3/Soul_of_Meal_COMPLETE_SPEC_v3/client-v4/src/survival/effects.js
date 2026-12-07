import { drawSprite } from '../adventure/art.ts';
import { spriteActor } from '../fx/bridge.js';
import { sceneEffects } from '../fx/scene.js';

const cues = {
  level: 'ui/level-up',
  orb: 'pickups/collect-burst',
  bolt: 'lightning/zap-hit',
  blades: 'melee/sword-slash',
  pulse: 'arcane/mana-burst',
  meteor: 'fire/meteor',
  vortex: 'shadow/black-hole',
  hit: 'impacts/hit-spark',
};

export async function survivalEffects(canvas, fighter, reduced) {
  const hazardEffect = 'nature/spore-burst';
  const dashEffect = 'arcane/blink-out';
  const field = sceneEffects(canvas, [...Object.values(cues), hazardEffect, dashEffect], { reduced });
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
    update(game, seconds) {
      if (seconds <= 0) return;
      if (game.hazard.flash > lastHazard) {
        lastHazard = game.hazard.flash;
        if (lastHazard > game.tick) field.play(hazardEffect, { x: game.hazard.x, y: game.hazard.y }, { durationScale: .5 });
      }
      if (game.player.dashUntil > lastDash) {
        lastDash = game.player.dashUntil;
        field.play(dashEffect, { x: game.player.x, y: game.player.y }, { actor, durationScale: .35 });
      }
      game.marks.forEach((mark, index) => {
        if (seen[index] === mark.serial) return;
        seen[index] = mark.serial;
        if (mark.until <= game.tick) return;
        const anchor = mark.kind === 'level' ? () => game.player
          : { x: mark.x, y: mark.y - (mark.kind === 'bolt' || mark.kind === 'hit' ? 12 : 0) };
        field.play(cues[mark.kind], anchor, { actor, durationScale: .4, radius: mark.radius,
          angle: Math.atan2(mark.y - mark.fromY, mark.x - mark.fromX), seconds: (mark.until - game.tick) / 30 });
      });
      field.tick(seconds);
    },
    draw(context, layer) { field.draw(context, layer); },
    dispose() { field.dispose(); },
  };
}
