import { artwork, drawSprite, elementIcons, imageAsset, loadSprites } from '../adventure/art.ts';
import { SPIRITS } from '../adventure/content.ts';
import type { SpiritId } from '../adventure/content.ts';
import { trails } from '../fx/art.ts';
import { uprightDirection } from '../fx/orientation.js';
import { ENEMY_TYPES } from './content.ts';
import { survivalEffects } from './effects.js';
import type { Survival } from './game.ts';

export async function survivalView(canvas: HTMLCanvasElement, id: SpiritId, reduced: boolean) {
  const ctx = canvas.getContext('2d', { alpha: false });
  if (!ctx) throw new Error('Canvas unavailable');
  const spirit = SPIRITS[id];
  const [backdrop, sprites, orbArt, slowArt, attackTrail] = await Promise.all([
    imageAsset(artwork.forest), loadSprites([id, 'mushroom', 'pepper']), imageAsset(elementIcons.light), imageAsset(elementIcons.shadow), imageAsset(trails[spirit.element]),
  ]);
  const hero = sprites.get(id)!;
  const fx = await survivalEffects(canvas, hero, id, reduced);
  const tint = ctx.createLinearGradient(0, 0, 0, canvas.height);
  tint.addColorStop(0, '#0c171f8e');
  tint.addColorStop(.45, '#1035360d');
  tint.addColorStop(1, '#16221859');
  const actors: Survival['roster'] = [];
  let latest = -1;
  function render(game: Survival, seconds: number) {
    if (game.tick === latest) return;
    latest = game.tick;
    const paint = ctx!;
    const { player, hazard, tick } = game;
    paint.imageSmoothingEnabled = false;
    paint.drawImage(backdrop, 0, 0, canvas.width, canvas.height);
    paint.fillStyle = tint;
    paint.fillRect(0, 0, canvas.width, canvas.height);
    for (const orb of game.orbs) {
      if (!orb.xp) continue;
      const size = orb.xp >= 40 ? 5 : 3;
      paint.drawImage(orbArt, orb.x - size, orb.y - size - 3, size * 2, size * 2);
    }
    fx?.update(game, seconds);
    fx?.draw(paint, 'back');
    function drawPlayer() {
      const dash = tick <= player.dashUntil;
      const cast = game.marks.find(mark => mark.kind === 'bolt' && mark.until > tick);
      const heading = cast ? { x: cast.x - cast.fromX, y: cast.y - cast.fromY } : player.heading;
      const pose = dash ? 'run' : tick < player.invulnerableUntil ? 'hit' : cast ? 'attack_a' : player.moving ? 'walk' : 'idle';
      drawSprite(paint, hero, pose, reduced ? 0 : cast ? 7 - (cast.until - tick) : tick, player.x, player.y, heading, 51);
    }
    actors.length = 0;
    for (const enemy of game.roster) if (enemy.hp) actors.push(enemy);
    actors.sort((a, b) => a.y - b.y);
    let playerDrawn = false;
    for (const enemy of actors) {
      if (!playerDrawn && enemy.y >= player.y) { drawPlayer(); playerDrawn = true; }
      const boss = enemy.kind === 'boss';
      const elite = enemy.kind === 'elite';
      drawSprite(paint, sprites.get(ENEMY_TYPES[enemy.kind].sprite)!, tick < enemy.hitUntil ? 'hit' : 'walk',
        reduced ? 0 : tick, enemy.x, enemy.y, enemy.heading, boss ? 88 : elite ? 59 : 35);
      if (tick < enemy.slowedUntil) paint.drawImage(slowArt, enemy.x - 5, enemy.y - 25, 10, 10);
    }
    if (!playerDrawn) drawPlayer();

    if (spirit.basics[0]!.shape === 'projectile') for (const mark of game.marks) {
      if (mark.kind !== 'bolt' || mark.until <= tick) continue;
      const dx = mark.x - mark.fromX;
      const dy = mark.y - mark.fromY;
      const span = Math.hypot(dx, dy);
      const draw = uprightDirection({ x: dx, y: dy });
      paint.save();
      paint.translate(mark.fromX, mark.fromY - 13);
      paint.rotate(draw.angle);
      if (draw.flip) paint.scale(-1, 1);
      paint.globalAlpha = Math.min(1, (mark.until - tick) / 4);
      paint.drawImage(attackTrail, 0, -6, span, 12);
      paint.restore();
    }
    fx?.draw(paint, 'front');
    if (hazard.resolve > tick && game.boss.hp) {
      paint.save();
      paint.textAlign = 'center';
      paint.font = 'bold 10px system-ui';
      paint.strokeStyle = '#221b16';
      paint.lineWidth = 3;
      paint.fillStyle = '#ffd89b';
      paint.strokeText('Né bào tử!', game.boss.x, game.boss.y - 70);
      paint.fillText('Né bào tử!', game.boss.x, game.boss.y - 70);
      paint.restore();
    }
  }

  return { render, dispose() { fx?.dispose(); } };
}
