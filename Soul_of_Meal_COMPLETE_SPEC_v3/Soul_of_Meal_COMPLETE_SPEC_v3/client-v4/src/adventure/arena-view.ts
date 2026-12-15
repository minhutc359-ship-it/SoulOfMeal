import { choreography, cutIn } from './combat-art.ts';
import type { Guide } from './combat-art.ts';
import type { Challenge } from './challenge-content.ts';
import { arenaAppearance, drawSprite, imageAsset, loadSprites, portraits } from './art.ts';
import { ENEMIES, FIELD, OBSTACLES, SPIRITS } from './content.ts';
import type { Encounter, Point, SpiritId } from './content.ts';
import { ENEMY_SHOT_SPEED, PROJECTILE_SPEED } from './combat.ts';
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

const cuts = import.meta.glob<string>('../../../client/assets/original/cutins/*.webp', {
  eager: true, query: '?url', import: 'default',
});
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
  const banners = new Map<SpiritId, HTMLImageElement>();
  if (!reduced) await Promise.all(ids.map(async id => {
    const url = cuts['../../../client/assets/original/cutins/' + id + '.webp'] ?? portraits[id];
    if (url) try { banners.set(id, await imageAsset(url)); } catch { /* Optional overlay. */ }
  }));
  context.setTransform(canvas.width / FIELD.w, 0, 0, canvas.height / FIELD.h, 0, 0);
  const vignette = context.createRadialGradient(FIELD.w / 2, 165, 55, FIELD.w / 2, 165, 254);
  vignette.addColorStop(0, '#1c221720');
  vignette.addColorStop(1, '#161a14a6');
  const projectileArt = new Map(trailArt);
  const fx = await createEffects(canvas, sprites, ids, reduced, encounter, challenge);
  const floaters: Floater[] = [];
  const hurt = new Map<string, number>();
  const down = new Map<string, number>();
  const enemyCasts = new Map<string, number>();
  const positions = new Map<string, Point>();
  let endingTicks = 0;
  const fallTicks = 15;
  function position(id: string, point: Point, delta: number) {
    const previous = positions.get(id);
    const weight = 1 - Math.exp(-delta / 35);
    const close = previous && Math.hypot(previous.x - point.x, previous.y - point.y) < 28;
    const result = !reduced && close
      ? { x: previous.x + (point.x - previous.x) * weight, y: previous.y + (point.y - previous.y) * weight }
      : point;
    positions.set(id, result);
    return result;
  }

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
        if (event.type === 'tell') enemyCasts.set(event.enemy, event.tell.resolves);
        if (event.type === 'wave') {
          hurt.clear();
          down.clear();
          enemyCasts.clear();
          positions.clear();
        }
        if (event.type === 'reaction') {
          floaters.push({ text: event.name, point: event.point, start: event.tick, tone: '#c4edbd' });
        }
        if (event.type === 'defense') {
          floaters.push({ text: event.action === 'parry' ? 'Đỡ chuẩn' : 'Né', point: event.point, start: event.tick, tone: '#a9d4ff' });
        }
      }
      while (floaters.length > 28) floaters.shift();
    },
    render(state: View, delta: number, paused: boolean, guide?: Guide) {
      const ctx = context;
      ctx.imageSmoothingEnabled = true;
      ctx.drawImage(backdrop, 0, 0, FIELD.w, FIELD.h);
      if (look.tint) {
        ctx.fillStyle = '#4a9ac577';
        ctx.fillRect(0, 0, FIELD.w, FIELD.h);
      }
      ctx.fillStyle = vignette;
      ctx.fillRect(0, 0, FIELD.w, FIELD.h);
      const active = state.party[state.slot]!;
      if (!paused && state.outcome) endingTicks += delta * .03;
      const tick = state.tick + endingTicks;
      const player = position(active.id, state.position, delta);
      const casting = state.cast && tick < state.cast.ends;
      if (!paused) fx.tick(tick, delta / 1000, state);
      fx.draw(ctx, 'back');
      choreography(ctx, state, tick, reduced, guide);
      const actors = [
        { id: active.id, point: player, draw: () => {
          if (active.hp <= 0 && tick - (down.get(active.id) ?? -100) >= fallTicks) return;
          const cast = casting ? state.cast : null;
          const mode = active.hp <= 0 ? 'defeat' : cast?.action === 'dash' ? 'run'
            : cast?.action === 'ultimate' ? 'ultimate_01'
            : cast?.action === 'skill1' || cast?.action === 'skill2' ? 'skill_01'
            : cast?.action === 'heavy' || cast?.action === 'parry' ? 'attack_b'
            : cast?.action === 'attack' ? (cast.ability?.fx === 'melee/sword-slash' ? 'attack_a' : 'attack_b')
            : tick - (hurt.get(active.id) ?? -100) < 7 ? 'hit'
            : !state.outcome && (state.movement.x || state.movement.y) ? 'walk' : 'idle';
          const age = mode === 'defeat' ? tick - (down.get(active.id) ?? tick)
            : mode === 'hit' ? tick - (hurt.get(active.id) ?? tick) : cast ? tick - cast.started : tick;
          drawSprite(ctx, sprites.get(active.id)!, mode, reduced ? 0 : age,
            player.x, player.y, cast?.dir ?? (mode === 'walk' ? state.movement : state.aim), 62,
            mode === 'defeat' ? fallTicks : cast ? cast.ends - cast.started : undefined);
          if (active.shield && active.shield.until > tick) ctx.drawImage(shield, player.x - 24, player.y - 49, 48, 48);
          if (active.hp > 0) healthBar(ctx, player.x, player.y - 52, active.hp / (active.maxHp ?? SPIRITS[active.id].maxHp), 32, '#a6db83');
        } },
        ...state.enemies.filter(enemy => enemy.hp > 0 || tick - (down.get(enemy.id) ?? -100) < fallTicks).map(enemy => {
          const point = position(enemy.id, enemy.position, delta);
          return { id: enemy.id, point, draw: () => {
            const boss = enemy.kind === 'boss';
            const hitAge = tick - (hurt.get(enemy.id) ?? -100);
            const contact = enemyCasts.get(enemy.id) ?? -100;
            const recovering = !enemy.tell && tick >= contact && tick < contact + 6;
            const action = enemy.tell || recovering;
            const mode = enemy.hp <= 0 ? 'defeat' : action ? 'attack_a' : hitAge < 6 ? 'hit'
              : state.outcome ? 'idle' : 'walk';
            const age = mode === 'defeat' ? tick - (down.get(enemy.id) ?? tick) : mode === 'attack_a'
              ? Math.max(0, 14 + tick - contact) : mode === 'hit' ? hitAge : tick;
            drawSprite(ctx, sprites.get(boss ? look.bossSprite : look.mobs[enemy.kind === 'mushroom' ? 0 : 1])!,
              mode, reduced ? 0 : age, point.x, point.y, enemy.direction, boss ? 96 : 53,
              mode === 'defeat' ? fallTicks : mode === 'attack_a' ? 20 : undefined);
            const guarded = tick < (enemy.guardUntil ?? 0);
            if (guarded) ctx.drawImage(shield, point.x - 40, point.y - 78, 80, 80);
            if (enemy.hp > 0) healthBar(ctx, point.x, point.y - (boss ? 72 : 44),
              enemy.hp / (enemy.maxHp ?? ENEMIES[enemy.kind].hp), boss ? 54 : 28, guarded ? '#f9e7a6' : '#ec846a');
          } };
        }),
      ];
      for (const { x, y, w, h } of OBSTACLES) {
        const height = w * obstacle.height / obstacle.width;
        actors.push({ id: `prop-${x}-${y}`, point: { x, y: y + h },
          draw: () => ctx.drawImage(obstacle, x, y + h - height, w, height) });
      }
      actors.sort((a, b) => a.point.y - b.point.y || a.id.localeCompare(b.id));
      actors.forEach(actor => actor.draw());

      let missileInFlight = false;
      for (const projectile of state.projectiles) {
        const hostile = 'enemyAttack' in projectile;
        const travel = endingTicks * (hostile ? ENEMY_SHOT_SPEED : PROJECTILE_SPEED);
        if (travel >= projectile.remaining) continue;
        missileInFlight = true;
        const x = projectile.position.x + projectile.direction.x * travel;
        const y = projectile.position.y + projectile.direction.y * travel;
        ctx.save();
        ctx.translate(x, y - 12);
        const orientation = uprightDirection(projectile.direction);
        ctx.rotate(orientation.angle);
        if (orientation.flip) ctx.scale(-1, 1);
        const caster = SPIRITS[projectile.source as SpiritId];
        const art = projectileArt.get(hostile ? look.shotElement : caster?.element ?? 'light');
        if (art) ctx.drawImage(art, -19, -7, 25, 14);
        ctx.restore();
      }
      fx.draw(ctx, 'front');
      for (const enemy of state.enemies) if (!state.outcome && enemy.kind === 'boss' && enemy.tell && enemy.hp > 0) {
        warnBoss(ctx, enemy.position, enemy.tell.parryable);
      }
      if (!reduced) cutIn(ctx, state, tick, banners.get(active.id));
      while (floaters[0] && tick - floaters[0].start > 25) floaters.shift();
      for (const item of floaters) {
        ctx.save();
        if (!reduced) {
          const age = Math.max(0, tick - item.start);
          ctx.translate(0, -19 * (1 - Math.exp(-age / 11)));
          ctx.globalAlpha = Math.min(1, Math.max(0, (25 - age) / 8));
        }
        ctx.font = '900 11px "Nunito Variable", system-ui';
        ctx.textAlign = 'center';
        ctx.lineWidth = 3;
        ctx.strokeStyle = '#302219';
        ctx.strokeText(item.text, item.point.x, item.point.y - 32);
        ctx.fillStyle = item.tone;
        ctx.fillText(item.text, item.point.x, item.point.y - 32);
        ctx.restore();
      }
      return fx.pending || Boolean(casting) || missileInFlight || floaters.length > 0
        || [...down.values()].some(at => tick - at < fallTicks)
        || [...enemyCasts.values()].some(at => at <= state.tick && tick < at + 6);
    },
    dispose() { fx.dispose(); },
  };
}
