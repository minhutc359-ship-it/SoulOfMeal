import { artwork, drawSprite, elementIcons, imageAsset, loadSprites } from '../adventure/art.ts';
import type { SpiritId } from '../adventure/content.ts';
import { ENEMY_TYPES } from './content.ts';
import { survivalEffects } from './effects.js';
import type { Survival } from './game.ts';

export async function survivalView(canvas: HTMLCanvasElement, id: SpiritId, reduced: boolean) {
  const ctx = canvas.getContext('2d', { alpha: false });
  if (!ctx) throw new Error('Canvas unavailable');
  const [backdrop, sprites, orbArt, slowArt] = await Promise.all([
    imageAsset(artwork.forest), loadSprites([id, 'mushroom', 'pepper']), imageAsset(elementIcons.light), imageAsset(elementIcons.shadow),
  ]);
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
      paint.drawImage(orbArt, orb.x - size, orb.y - size - 3, size * 2, size * 2);
    }
    if (hazard.resolve > tick) {
      const urgent = hazard.resolve - tick < 9;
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
      drawSprite(paint, hero, dash ? 'run' : tick < player.invulnerableUntil ? 'hit' : player.moving ? 'walk' : 'idle', reduced ? 0 : tick, player.x, player.y, player.facing, 51);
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
        reduced ? 0 : tick, enemy.x, enemy.y, enemy.facing, boss ? 88 : elite ? 59 : 35);
      if (tick < enemy.slowedUntil) paint.drawImage(slowArt, enemy.x - 5, enemy.y - 25, 10, 10);

    }
    if (!playerDrawn) drawPlayer();

    fx?.draw(paint, 'front');
  }

  return { render, dispose() { fx?.dispose(); } };
}
