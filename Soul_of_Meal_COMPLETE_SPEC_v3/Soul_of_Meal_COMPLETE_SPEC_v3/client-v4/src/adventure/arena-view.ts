import type { Challenge } from './challenge-content.ts';
import { arenaAppearance, drawSprite, imageAsset, loadSprites } from './art.ts';
import { ENEMIES, FIELD, OBSTACLES, SPIRITS } from './content.ts';
import type { Encounter, Point, SpiritId } from './content.ts';
import type { Combat, CombatEvent } from './combat.ts';
import { createEffects } from './presentation.js';
import { shieldArt, trails } from '../fx/art.ts';
import type { Element } from './content.ts';
import { uprightDirection } from '../fx/orientation.js';
import tree from '../../../client/assets/original/props/tree.webp';
import chest from '../../../client/assets/original/props/chest_closed.webp';
import stove from '../../../client/assets/original/props/boss_stove.webp';

type View = ReturnType<Combat['snapshot']>;
type Floater = { text: string; point: Point; start: number; tone: string };
// A short status above a threatening boss replaces range lines on the ground.
function warnBoss(ctx: CanvasRenderingContext2D, point: Point, parryable: boolean) {
  ctx.save();
  ctx.font = 'bold 10px system-ui';
  ctx.textAlign = 'center';
  ctx.lineWidth = 3;
  ctx.strokeStyle = '#221b16';
  ctx.fillStyle = parryable ? '#ffd378' : '#fff0ce';
  const text = parryable ? 'Có thể đỡ' : 'Né!';
  ctx.strokeText(text, point.x, point.y - 82);
  ctx.fillText(text, point.x, point.y - 82);
  ctx.restore();
}

function healthBar(ctx: CanvasRenderingContext2D, x: number, y: number, ratio: number, width: number, color: string) {
  ctx.fillStyle = '#201b19';
  ctx.fillRect(x - width / 2, y, width, 4);
  ctx.fillStyle = color;
  ctx.fillRect(x - width / 2, y, Math.max(0, width * ratio), 4);
}

export async function arenaView(canvas: HTMLCanvasElement, ids: SpiritId[], encounter: Encounter, reduced: boolean,
  challenge?: Challenge) {
  const look = arenaAppearance(encounter, challenge);
  const context = canvas.getContext('2d', { alpha: false });
  if (!context) throw new Error('Canvas unavailable');
  const [backdrop, sprites, shield, obstacle, trailArt] = await Promise.all([
    imageAsset(look.art), loadSprites([...new Set([...ids, ...look.mobs, look.bossSprite])]),
    imageAsset(shieldArt),
    imageAsset(encounter === 'forest' || encounter === 'challenge' && challenge?.boss === 'mushroom'
      ? tree : encounter === 'caldera' || encounter === 'training' ? stove : chest),
    Promise.all(Object.entries(trails).map(async ([element, url]) => [element as Element, await imageAsset(url)] as const)),

  ]);
  const vignette = context.createRadialGradient(FIELD.w / 2, 165, 55, FIELD.w / 2, 165, 254);
  vignette.addColorStop(0, '#1c221720');
  vignette.addColorStop(1, '#161a14a6');
  const projectileArt = new Map(trailArt);
  const fx = await createEffects(canvas, sprites, ids, reduced, encounter, challenge);
  const floaters: Floater[] = [];
  const hurt = new Map<string, number>();
  const down = new Map<string, number>();

  return {
    events(events: CombatEvent[], state: View) {
      for (const event of events) {
        const animated = fx.onEvent(event, state);
        if (event.type === 'hit') {
          hurt.set(event.target, event.tick);
          if (!animated) floaters.push({ text: event.amount ? `${event.crit ? '✦ ' : ''}${event.amount}` : 'Khiên',
            point: event.point, start: event.tick, tone: event.crit ? '#ffd081' : '#fff3d6' });
        }
        if (event.type === 'defeat') down.set(event.target, event.tick);
        if (event.type === 'reaction') {
          floaters.push({ text: event.name, point: event.point, start: event.tick, tone: '#c4edbd' });
        }
        if (event.type === 'defense') {
          floaters.push({ text: event.action === 'parry' ? 'Đỡ chuẩn' : 'Né', point: event.point, start: event.tick, tone: '#a9d4ff' });
        }
      }
      while (floaters.length > 28) floaters.shift();
    },
    render(state: View, delta: number, paused: boolean) {
      const ctx = context;
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(backdrop, 0, 0, FIELD.w, FIELD.h);
      if (look.tint) {
        ctx.fillStyle = '#4a9ac577';
        ctx.fillRect(0, 0, FIELD.w, FIELD.h);
      }
      ctx.fillStyle = vignette;
      ctx.fillRect(0, 0, FIELD.w, FIELD.h);
      const active = state.party[state.slot]!;
      if (!paused) fx.tick(state.tick, delta / 1000, state);
      fx.draw(ctx, 'back');
      const actors = [
        { id: active.id, point: state.position, draw: () => {
          const cast = state.cast;
          const mode = cast?.action === 'dash' ? 'run'
            : cast?.action === 'ultimate' ? 'ultimate_01'
            : cast?.action === 'skill1' || cast?.action === 'skill2' ? 'skill_01'
            : cast?.action === 'heavy' || cast?.action === 'parry' ? 'attack_b'
            : cast?.action === 'attack' ? (cast.ability?.fx === 'melee/sword-slash' ? 'attack_a' : 'attack_b')
            : state.tick - (hurt.get(active.id) ?? -100) < 7 ? 'hit'
            : state.movement.x || state.movement.y ? 'walk' : state.outcome === 'won' ? 'victory' : 'idle';
          drawSprite(ctx, sprites.get(active.id)!, mode, reduced ? 0 : cast ? state.tick - cast.started : state.tick,
            state.position.x, state.position.y, cast?.dir ?? (mode === 'walk' ? state.movement : state.aim), 62,
            cast ? cast.ends - cast.started : undefined);
          if (active.shield) ctx.drawImage(shield, state.position.x - 24, state.position.y - 49, 48, 48);
          healthBar(ctx, state.position.x, state.position.y - 52, active.hp / (active.maxHp ?? SPIRITS[active.id].maxHp), 32, '#a6db83');
        } },
        ...state.enemies.filter(enemy => enemy.hp > 0 || state.tick - (down.get(enemy.id) ?? -100) < 14).map(enemy => ({
          id: enemy.id, point: enemy.position, draw: () => {
            const boss = enemy.kind === 'boss';
            const hitAge = state.tick - (hurt.get(enemy.id) ?? -100);
            const mode = enemy.hp <= 0 ? 'defeat' : enemy.tell ? 'attack_a' : hitAge < 6 ? 'hit' : 'walk';
            drawSprite(ctx, sprites.get(boss ? look.bossSprite : look.mobs[enemy.kind === 'mushroom' ? 0 : 1])!, mode, reduced ? 0 :
              enemy.hp <= 0 ? state.tick - (down.get(enemy.id) ?? state.tick) : enemy.tell
                ? Math.max(0, 14 + state.tick - enemy.tell.resolves) : state.tick,
              enemy.position.x, enemy.position.y, enemy.direction, boss ? 96 : 53, enemy.tell ? 14 : undefined);
            const guarded = state.tick < (enemy.guardUntil ?? 0);
            if (guarded) ctx.drawImage(shield, enemy.position.x - 40, enemy.position.y - 78, 80, 80);
            if (enemy.hp > 0) healthBar(ctx, enemy.position.x, enemy.position.y - (boss ? 72 : 44),
              enemy.hp / (enemy.maxHp ?? ENEMIES[enemy.kind].hp), boss ? 54 : 28, guarded ? '#f9e7a6' : '#ec846a');
          },
        })),
      ];
      for (const { x, y, w, h } of OBSTACLES) {
        const height = w * obstacle.height / obstacle.width;
        actors.push({ id: `prop-${x}-${y}`, point: { x, y: y + h },
          draw: () => ctx.drawImage(obstacle, x, y + h - height, w, height) });
      }
      actors.sort((a, b) => a.point.y - b.point.y || a.id.localeCompare(b.id));
      actors.forEach(actor => actor.draw());

      for (const projectile of state.projectiles) {
        const { x, y } = projectile.position;
        ctx.save();
        ctx.translate(x, y - 12);
        const orientation = uprightDirection(projectile.direction);
        ctx.rotate(orientation.angle);
        if (orientation.flip) ctx.scale(-1, 1);
        const caster = SPIRITS[projectile.source as SpiritId];
        const art = projectileArt.get('enemyAttack' in projectile ? look.shotElement : caster?.element ?? 'light');
        if (art) ctx.drawImage(art, -19, -7, 25, 14);
        ctx.restore();
      }
      fx.draw(ctx, 'front');
      for (const enemy of state.enemies) if (enemy.kind === 'boss' && enemy.tell && enemy.hp > 0) {
        warnBoss(ctx, enemy.position, enemy.tell.parryable);
      }
      for (const item of floaters) {
        const age = state.tick - item.start;
        if (age > 25) continue;
        ctx.font = 'bold 11px system-ui';
        ctx.textAlign = 'center';
        ctx.lineWidth = 3;
        ctx.strokeStyle = '#302219';
        ctx.strokeText(item.text, item.point.x, item.point.y - 32);
        ctx.fillStyle = item.tone;
        ctx.fillText(item.text, item.point.x, item.point.y - 32);
      }
    },
    dispose() { fx.dispose(); },
  };
}
