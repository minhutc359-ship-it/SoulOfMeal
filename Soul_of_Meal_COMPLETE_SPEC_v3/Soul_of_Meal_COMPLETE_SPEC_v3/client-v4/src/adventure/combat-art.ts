import { ring, stamp, waypoints } from '../art/marks.ts';
import type { Combat } from './combat.ts';
import { SPIRITS } from './content.ts';
import type { Ability, Element, Point, Shape } from './content.ts';

type View = ReturnType<Combat['snapshot']>;
type Paint = CanvasRenderingContext2D;
export type Guide = { ability: Ability; dir: Point };
const palette: Record<Element, [string, string, string]> = {
  fire: ['#ff661d', '#ffe177', '#9c1c12'],
  water: ['#30afff', '#b9ffff', '#173e9b'],
  wood: ['#71df44', '#f0ff9c', '#14623c'],
  light: ['#ffcf30', '#ffffdf', '#a2540e'],
  shadow: ['#b16bff', '#ffd1fc', '#4a1a87'],
};

// These are nominal areas, before the target's radius and obstacle checks in Combat.
function area(ctx: Paint, origin: Point, dir: Point, shape: Shape, range: number,
  tile: number, progress: number, parryable = false) {
  ctx.save();
  ctx.translate(origin.x, origin.y);
  ctx.rotate(Math.atan2(dir.y, dir.x));
  ctx.globalAlpha = .68 + .27 * progress;
  if (shape === 'circle') {
    stamp(ctx, tile, 0, 0, 2.12 * range);
  } else {
    if (shape === 'cone') {
      const angle = Math.acos(.42);
      for (const side of [-1,1]) {
        waypoints(ctx,0,0,range*.42,side*range*Math.sin(angle),8,7);
      }
      const count = Math.ceil(2*angle*range/7);
      for (let i=0; i<=count; i++) {
        const a = angle * (2*i/count-1);
        stamp(ctx,10,range*Math.cos(a),range*Math.sin(a),9);
      }
    } else {
      for (const y of [-7,7]) waypoints(ctx,0,y,range,y,6,6);
    }
    waypoints(ctx, 0, 0, range-8, 0, 11, 13, 5, 11);
    stamp(ctx,tile,range,0,20);
  }
  if (parryable) stamp(ctx,8,Math.min(range,26),0,13);
  ctx.restore();
}

function sigil(ctx: Paint, p: Point, element: Element, age: number, power: number, big: boolean) {
  const radius = (big ? 48 : 30) * (.67 + .33 * power);
  ctx.save();
  ctx.translate(p.x,p.y-1);
  ctx.globalAlpha = power;
  ctx.scale(1,.44);
  ctx.rotate(age*.044);
  stamp(ctx,ring[element],0,0,radius*2);
  ctx.restore();
  ctx.save();
  for (let i = 0; i < (big ? 12 : 5); i++) {
    const t = ((age + 7*i) % 22) / 22;
    ctx.globalAlpha = power * Math.sin(Math.PI*t);
    const a = i*2.4 + t*1.5;
    stamp(ctx,10,p.x+Math.cos(a)*radius*.89,p.y+Math.sin(a)*radius*.35-t*(big?55:30),big?10:7);
  }
  ctx.restore();
}

export function choreography(ctx: Paint, state: View, tick: number, reduced: boolean, guide?: Guide) {
  const hero = SPIRITS[state.party[state.slot]!.id];
  const tile = ring[hero.element];
  const cast = state.cast;
  if (cast?.ability && tick < cast.ends && ['skill1','skill2','ultimate'].includes(cast.action)) {
    const age = tick - cast.started;
    const big = cast.action === 'ultimate';
    const power = Math.min(1, (age + 2) / 7, (cast.ends - tick) / 11);
    if (!reduced) sigil(ctx, state.position, hero.element, age, power, big);
    if (!guide && age < cast.ability.windup) {
      area(ctx, state.position, cast.dir, cast.ability.shape, cast.ability.range, tile, .16);
    }
  }
  if (state.outcome) return;
  if (guide) area(ctx, state.position, guide.dir, guide.ability.shape, guide.ability.range, tile, .43);
  for (const enemy of state.enemies) {
    const t = enemy.tell;
    if (!t || !enemy.hp) continue;
    const charge = reduced ? .56 : 1 - Math.min(1, Math.max(0, (t.resolves - tick) / 18));
    area(ctx, t.origin, t.direction, t.shape, t.range, t.parryable ? ring.fire : ring.danger, charge, t.parryable);
  }
}

// A painted portrait enters from the side for the wind-up only. No hit-stop,
// pause or alteration to the 30 Hz clock. The release and all impacts stay visible.
export function cutIn(ctx: Paint, state: View, tick: number, art?: HTMLImageElement) {
  const cast = state.cast;
  if (cast?.action !== 'ultimate' || !cast.ability || !art) return;
  const age = tick - cast.started;
  const end = cast.ability.hits[0] ?? cast.ability.windup;
  if (age < 0 || age >= end) return;
  const hero = SPIRITS[state.party[state.slot]!.id];
  const [, light, ink] = palette[hero.element];
  const t = Math.min(1, (age + 1) / 5, (end - age) / 6);
  const offset = (1 - t) ** 2;
  ctx.save();
  ctx.globalAlpha = t;
  ctx.translate((state.position.x < 240 ? 208 : 77) + (age < 6 ? 86 : -65) * offset, 52);
  ctx.drawImage(art, 0, -9, 79, 79);
  stamp(ctx,ring[hero.element],39,30,91);
  ctx.shadowColor = ink;
  ctx.shadowBlur = 4;
  ctx.lineWidth = 3;
  ctx.strokeStyle = '#24122e';
  ctx.textAlign = 'left';
  ctx.fillStyle = light;
  ctx.font = '900 7px "Nunito Variable",sans-serif';
  ctx.strokeText(hero.name.toUpperCase(), 88, 11, 119);
  ctx.fillText(hero.name.toUpperCase(), 88, 11, 119);
  ctx.fillStyle = '#fff8dc';
  ctx.font = '1000 12px "Nunito Variable",sans-serif';
  ctx.strokeText(cast.ability.label, 87, 27, 118);
  ctx.fillText(cast.ability.label, 87, 27, 118);
  ctx.restore();
}
