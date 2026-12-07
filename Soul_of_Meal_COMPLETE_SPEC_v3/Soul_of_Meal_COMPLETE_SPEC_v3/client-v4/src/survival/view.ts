import { artwork, drawSprite, imageAsset, loadSprites } from '../adventure/art.ts';
import type { SpiritId } from '../adventure/content.ts';
import { ENEMY_TYPES, UPGRADES } from './content.ts';
import { survivalEffects } from './effects.js';
import type { Survival } from './game.ts';

export async function survivalView(canvas: HTMLCanvasElement, id: SpiritId, reduced: boolean) {
  const ctx = canvas.getContext('2d', { alpha: false });
  if (!ctx) throw new Error('Canvas unavailable');
  const [backdrop, sprites] = await Promise.all([imageAsset(artwork.forest), loadSprites([id, 'mushroom', 'pepper'])]);
  const hero = sprites.get(id)!;
  const fx = await survivalEffects(canvas, hero, reduced);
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
      const y = orb.y - 3;
      paint.beginPath();
      paint.moveTo(orb.x, y - size);
      paint.lineTo(orb.x + size, y);
      paint.lineTo(orb.x, y + size);
      paint.lineTo(orb.x - size, y);
      paint.closePath();
      paint.fillStyle = orb.xp >= 40 ? '#f6db83' : '#8ee7ee';
      paint.strokeStyle = '#133639';
      paint.lineWidth = 1.4;
      paint.stroke();
      paint.fill();
    }
    if (hazard.resolve > tick || hazard.flash > tick) {
      const urgent = hazard.flash > tick || hazard.resolve - tick < 9;
      paint.beginPath();
      paint.arc(hazard.x, hazard.y, hazard.radius, 0, 2 * Math.PI);
      paint.strokeStyle = urgent ? '#fff0a6' : '#ff9e7d';
      paint.fillStyle = urgent ? '#e85f616c' : '#db584145';
      paint.lineWidth = urgent ? 2.5 : 1.6;
      paint.fill(); paint.stroke();
    }

    fx?.update(game, seconds);
    fx?.draw(paint, 'back');
    function drawPlayer() {
      const dash = tick <= player.dashUntil;
      paint.beginPath();
      paint.ellipse(player.x, player.y, 12, 4, 0, 0, 2 * Math.PI);
      paint.fillStyle = dash ? '#e0f9cb' : '#162018a0';
      paint.fill();
      paint.globalAlpha = !reduced && tick < player.invulnerableUntil && tick % 5 < 2 ? .58 : 1;
      drawSprite(paint, hero, dash ? 'run' : player.moving ? 'walk' : 'idle', reduced ? 0 : tick, player.x, player.y, player.facing, 51);
      paint.globalAlpha = 1;
    }
    actors.length = 0;
    for (const enemy of game.roster) if (enemy.hp) actors.push(enemy);
    actors.sort((a, b) => a.y - b.y);
    let playerDrawn = false;
    for (const enemy of actors) {
      if (!playerDrawn && enemy.y >= player.y) { drawPlayer(); playerDrawn = true; }
      const boss = enemy.kind === 'boss';
      const elite = enemy.kind === 'elite';
      const size = ENEMY_TYPES[enemy.kind].size;
      paint.beginPath();
      paint.ellipse(enemy.x, enemy.y, size, size * .33, 0, 0, 2 * Math.PI);
      paint.fillStyle = elite || boss ? '#a63f346b' : '#17181272';
      paint.fill();
      if (elite || boss) {
        paint.strokeStyle = boss ? '#ffd276' : '#ffa771';
        paint.lineWidth = 1.1;
        paint.stroke();
      }
      drawSprite(paint, sprites.get(ENEMY_TYPES[enemy.kind].sprite)!, tick < enemy.hitUntil ? 'hit' : 'walk',
        reduced ? 0 : tick, enemy.x, enemy.y, enemy.facing, boss ? 88 : elite ? 59 : 35);
      if (tick < enemy.slowedUntil) {
        paint.fillStyle = '#cfacff';
        paint.fillRect(enemy.x - 2, enemy.y - 24, 4, 3);
      }
    }
    if (!playerDrawn) drawPlayer();

    for (const mark of game.marks) {
      if (mark.until <= tick || mark.kind === 'orb') continue;
      paint.strokeStyle = mark.kind === 'hit' ? '#ff9479' : mark.kind === 'level' ? '#ffdf83' : UPGRADES[mark.kind].color;
      paint.lineWidth = 1.25;
      paint.beginPath();
      if (mark.kind === 'bolt') {
        paint.moveTo(mark.fromX, mark.fromY - 12);
        paint.lineTo(mark.x, mark.y - 12);
      } else paint.ellipse(mark.x, mark.y, mark.radius, mark.radius * (mark.kind === 'level' ? .35 : 1), 0, 0, 2 * Math.PI);
      paint.stroke();
    }
    fx?.draw(paint, 'front');
  }

  return { render, dispose() { fx?.dispose(); } };
}
