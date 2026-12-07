import type { Challenge } from './challenge-content.ts';
import { arenaAppearance, drawSprite, imageAsset, loadSprites } from './art.ts';
import { ENEMIES, FIELD, OBSTACLES, SPIRITS } from './content.ts';
import type { Ability, Encounter, Point, Shape, SpiritId } from './content.ts';
import type { Combat, CombatEvent } from './combat.ts';
import { createEffects } from './presentation.js';

type View = ReturnType<Combat['snapshot']>;
type Floater = { text: string; point: Point; start: number; tone: string };
type Tell = NonNullable<View['enemies'][number]['tell']>;

type AimGuide = { ability: Ability; direction: Point };

function attackPath(ctx: CanvasRenderingContext2D, shape: Shape, range: number) {
  ctx.beginPath();
  if (shape === 'circle') ctx.arc(0, 0, range, 0, Math.PI * 2);
  else if (shape === 'line' || shape === 'projectile') ctx.rect(0, -8, range, 16);
  else {
    const angle = Math.acos(.42);
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, range, -angle, angle);
    ctx.closePath();
  }
}

function drawAim(ctx: CanvasRenderingContext2D, position: Point, { ability, direction }: AimGuide) {
  ctx.save();
  ctx.translate(position.x, position.y);
  ctx.rotate(Math.atan2(direction.y, direction.x));
  ctx.fillStyle = '#8df9d631';
  ctx.strokeStyle = '#b9ffdc';
  ctx.lineWidth = 1.4;
  ctx.setLineDash([5, 3]);
  attackPath(ctx, ability.shape, ability.range);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawTell(ctx: CanvasRenderingContext2D, tell: Tell, tick: number) {
  const { origin, direction, range, shape } = tell;
  const remaining = Math.max(0, tell.resolves - tick);
  ctx.save();
  ctx.translate(origin.x, origin.y);
  ctx.rotate(Math.atan2(direction.y, direction.x));
  ctx.lineWidth = remaining < 7 ? 3 : 1.6;
  ctx.setLineDash(tell.parryable ? [4, 3] : []);
  ctx.strokeStyle = tell.parryable ? '#ffd47d' : '#ff8870';
  ctx.fillStyle = remaining < 9 ? '#e762486f' : '#b85c3f47';
  attackPath(ctx, shape, range);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
  ctx.font = 'bold 13px system-ui';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffedbb';
  ctx.fillText(tell.parryable ? '!' : '!!', origin.x, origin.y - 14);
}

function healthBar(ctx: CanvasRenderingContext2D, x: number, y: number, ratio: number, width: number, color: string) {
  ctx.fillStyle = '#201b19';
  ctx.fillRect(x - width / 2, y, width, 4);
  ctx.fillStyle = color;
  ctx.fillRect(x - width / 2, y, Math.max(0, width * ratio), 4);
}

function shadow(ctx: CanvasRenderingContext2D, position: Point, size: number) {
  ctx.beginPath();
  ctx.ellipse(position.x, position.y, size, size * .31, 0, 0, 2 * Math.PI);
  ctx.fillStyle = '#18160b70';
  ctx.fill();
}

export async function arenaView(canvas: HTMLCanvasElement, ids: SpiritId[], encounter: Encounter, reduced: boolean,
  challenge?: Challenge) {
  const look = arenaAppearance(encounter, challenge);
  const context = canvas.getContext('2d', { alpha: false });
  if (!context) throw new Error('Canvas unavailable');
  const [backdrop, sprites, bossArt] = await Promise.all([
    imageAsset(look.art), loadSprites([...ids, 'mushroom', 'pepper', ...(look.bossSprite === 'forge' ? ['forge'] : [])]),
    look.bossArt ? imageAsset(look.bossArt) : undefined,
  ]);
  const vignette = context.createRadialGradient(FIELD.w / 2, 165, 55, FIELD.w / 2, 165, 254);
  vignette.addColorStop(0, '#1c221720');
  vignette.addColorStop(1, '#161a14a6');
  const fx = await createEffects(canvas, sprites, ids, reduced);
  const floaters: Floater[] = [];
  const hurt = new Map<string, number>();
  const down = new Map<string, number>();

  return {
    events(events: CombatEvent[], state: View) {
      for (const event of events) {
        fx.onEvent(event, state);
        if (event.type === 'hit') {
          hurt.set(event.target, event.tick);
          floaters.push({ text: event.amount ? `${event.crit ? '✦ ' : ''}${event.amount}` : 'Khiên',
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
    render(state: View, delta: number, paused: boolean, guide?: AimGuide) {
      const ctx = context;
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(backdrop, 0, 0, FIELD.w, FIELD.h);
      if (look.tint) {
        ctx.fillStyle = '#4a9ac577';
        ctx.fillRect(0, 0, FIELD.w, FIELD.h);
      }
      ctx.fillStyle = vignette;
      ctx.fillRect(0, 0, FIELD.w, FIELD.h);
      for (const { x, y, w, h } of OBSTACLES) {
        ctx.fillStyle = '#201e19a6';
        ctx.beginPath();
        ctx.ellipse(x + w / 2, y + h - 2, w * .58, h * .37, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(x + 1, y + h - 3);
        ctx.lineTo(x + 4, y + 4);
        ctx.lineTo(x + w * .67, y);
        ctx.lineTo(x + w - 2, y + 5);
        ctx.lineTo(x + w, y + h - 4);
        ctx.lineTo(x + w * .46, y + h);
        ctx.closePath();
        ctx.fillStyle = '#645d4d';
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(x + 4, y + 4);
        ctx.lineTo(x + w * .67, y);
        ctx.lineTo(x + w - 2, y + 5);
        ctx.lineTo(x + w * .58, y + h * .54);
        ctx.lineTo(x + 2, y + h * .6);
        ctx.closePath();
        ctx.fillStyle = '#939072';
        ctx.fill();
      }
      if (guide) drawAim(ctx, state.position, guide);
      for (const enemy of state.enemies) if (enemy.tell) drawTell(ctx, enemy.tell, state.tick);
      const active = state.party[state.slot]!;
      if (!paused) fx.tick(state.tick, delta / 1000);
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
          shadow(ctx, state.position, 13);
          drawSprite(ctx, sprites.get(active.id)!, mode, reduced ? 0 : cast ? state.tick - cast.started : state.tick,
            state.position.x, state.position.y, cast?.dir.x ?? state.aim.x, 62,
            cast ? cast.ends - cast.started : undefined);
          ctx.strokeStyle = '#ffdda1d6';
          ctx.beginPath();
          ctx.ellipse(state.position.x, state.position.y, 11, 3, 0, 0, Math.PI * 2);
          ctx.stroke();
          if (active.shield) {
            ctx.beginPath();
            ctx.strokeStyle = '#f1d581';
            ctx.arc(state.position.x, state.position.y - 18, 17, 0, 2 * Math.PI);
            ctx.stroke();
          }
          healthBar(ctx, state.position.x, state.position.y - 52, active.hp / (active.maxHp ?? SPIRITS[active.id].maxHp), 32, '#a6db83');
        } },
        ...state.enemies.filter(enemy => enemy.hp > 0 || state.tick - (down.get(enemy.id) ?? -100) < 14).map(enemy => ({
          id: enemy.id, point: enemy.position, draw: () => {
            const boss = enemy.kind === 'boss';
            const hitAge = state.tick - (hurt.get(enemy.id) ?? -100);
            const mode = enemy.hp <= 0 ? 'defeat' : enemy.tell ? 'attack_a' : hitAge < 6 ? 'hit' : 'walk';
            shadow(ctx, enemy.position, boss ? 21 : 11);
            if (boss && bossArt) {
              const size = 86;
              const w = size * bossArt.width / Math.max(bossArt.height, bossArt.width);
              const h = size * bossArt.height / Math.max(bossArt.height, bossArt.width);
              const lift = reduced ? 0 : Math.sin(state.tick / 6) * (enemy.tell ? 1.6 : 3.5);
              ctx.save();
              if (enemy.hp <= 0) ctx.globalAlpha = .5;
              ctx.drawImage(bossArt, enemy.position.x - w / 2, enemy.position.y - h - 3 + lift, w, h);
              ctx.restore();
            } else {
              drawSprite(ctx, sprites.get(boss ? look.bossSprite : enemy.kind)!, mode, reduced ? 0 :
                enemy.hp <= 0 ? state.tick - (down.get(enemy.id) ?? state.tick) : state.tick, enemy.position.x,
                enemy.position.y, enemy.direction.x, boss ? 96 : 53);
            }
            const guarded = state.tick < (enemy.guardUntil ?? 0);
            if (guarded) {
              ctx.beginPath();
              ctx.ellipse(enemy.position.x, enemy.position.y - 31, 31, 38, 0, 0, Math.PI * 2);
              ctx.strokeStyle = '#f9e7a6';
              ctx.lineWidth = 2;
              ctx.stroke();
              ctx.lineWidth = 1;
            }
            if (enemy.hp > 0) healthBar(ctx, enemy.position.x, enemy.position.y - (boss ? 72 : 44),
              enemy.hp / (enemy.maxHp ?? ENEMIES[enemy.kind].hp), boss ? 54 : 28, guarded ? '#f9e7a6' : '#ec846a');
          },
        })),
      ];
      actors.sort((a, b) => a.point.y - b.point.y || a.id.localeCompare(b.id));
      actors.forEach(actor => actor.draw());

      for (const projectile of state.projectiles) {
        const { x, y } = projectile.position;
        ctx.save();
        ctx.translate(x, y - 12);
        ctx.rotate(Math.atan2(projectile.direction.y, projectile.direction.x));
        ctx.fillStyle = projectile.ability.status === 'burn' ? '#ffb45f' : '#b9e0ee';
        ctx.fillRect(-9, -2, 14, 4);
        ctx.fillStyle = '#fff4d4';
        ctx.fillRect(1, -1, 5, 2);
        ctx.restore();
      }
      fx.draw(ctx, 'front');
      for (const item of floaters) {
        const age = state.tick - item.start;
        if (age > 25) continue;
        const rise = reduced ? 0 : age * .55;
        ctx.font = 'bold 11px system-ui';
        ctx.textAlign = 'center';
        ctx.lineWidth = 3;
        ctx.strokeStyle = '#302219';
        ctx.strokeText(item.text, item.point.x, item.point.y - 32 - rise);
        ctx.fillStyle = item.tone;
        ctx.fillText(item.text, item.point.x, item.point.y - 32 - rise);
      }
    },
    dispose() { fx.dispose(); },
  };
}
