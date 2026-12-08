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
  let endingTicks = 0;
  function render(game: Survival, seconds: number) {
    if (game.tick === latest && !game.outcome) return false;
    if (game.outcome && game.tick === latest) endingTicks += seconds * 30;
    latest = game.tick;
    const paint = ctx!;
    const { player, hazard } = game;
    const tick = game.tick + endingTicks;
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
      if (!player.hp && endingTicks >= 14) return;
      const cast = game.marks.filter(mark => ['bolt', 'pulse', 'blades', 'meteor', 'vortex'].includes(mark.kind) && mark.until > tick)
        .reduce<(typeof game.marks)[number] | undefined>((last, mark) => !last || mark.serial > last.serial ? mark : last, undefined);
      const age = cast ? tick - (cast.until - (cast.kind === 'bolt' ? 7 : cast.kind === 'vortex' ? 24 : 14)) : tick;
      const heading = cast ? { x: cast.x - cast.fromX, y: cast.y - cast.fromY } : player.heading;
      const pose = !player.hp ? 'defeat' : dash ? 'run' : tick < player.invulnerableUntil ? 'hit'
        : cast ? cast.kind === 'bolt' ? 'attack_a' : cast.kind === 'meteor' || cast.kind === 'vortex' ? 'ultimate_01' : 'skill_01'
        : !game.outcome && player.moving ? 'walk' : 'idle';
      drawSprite(paint, hero, pose, reduced ? 0 : pose === 'defeat' ? endingTicks : age, player.x, player.y, heading, 51,
        pose === 'defeat' ? 14 : undefined);
    }
    actors.length = 0;
    let falling = false;
    for (const enemy of game.roster) {
      const newestFall = enemy.hitUntil > 0 && tick < enemy.hitUntil + 10;
      if (!enemy.hp && newestFall) falling = true;
      if (enemy.hp || newestFall) actors.push(enemy);
    }
    actors.sort((a, b) => a.y - b.y);
    let playerDrawn = false;
    for (const enemy of actors) {
      if (!playerDrawn && enemy.y >= player.y) { drawPlayer(); playerDrawn = true; }
      const boss = enemy.kind === 'boss';
      const elite = enemy.kind === 'elite';
      const pose = !enemy.hp ? 'defeat' : tick < enemy.hitUntil ? 'hit'
        : boss && hazard.resolve > tick ? 'attack_a' : game.outcome ? 'idle' : 'walk';
      const age = !enemy.hp ? Math.max(0, tick - enemy.hitUntil + 4) : pose === 'hit'
        ? Math.max(0, tick - enemy.hitUntil + 4) : tick;
      drawSprite(paint, sprites.get(ENEMY_TYPES[enemy.kind].sprite)!, pose,
        reduced ? 0 : age, enemy.x, enemy.y, enemy.heading, boss ? 88 : elite ? 59 : 35, !enemy.hp ? 14 : undefined);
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
      const progress = Math.min(1, (tick - mark.until + 7) / 5);
      paint.translate(mark.fromX + dx * progress, mark.fromY + dy * progress - 13);
      paint.rotate(draw.angle);
      if (draw.flip) paint.scale(-1, 1);
      paint.globalAlpha = Math.min(1, (mark.until - tick) / 4);
      paint.drawImage(attackTrail, -14, -6, Math.min(28, span), 12);
      paint.restore();
    }
    fx?.draw(paint, 'front');
    if (!game.outcome && hazard.resolve > tick && game.boss.hp) {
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
    return Boolean(fx?.pending) || falling || (!player.hp && endingTicks < 14)
      || game.marks.some(mark => mark.until > tick) || player.dashUntil > tick;
  }

  return { render, dispose() { fx?.dispose(); } };
}
