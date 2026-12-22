import { createSeededRng } from '../core/clock.ts';

import { chapter } from './first-feast.ts';
import { river, fragments } from './river.ts';
import {raiseGallery} from './pass.ts';
import type {Gallery} from './pass.ts';
export const GENERATOR = 8;
export const WIDTH = 480;
export const HEIGHT = 270;
export const HZ = 60;
export const PHYSICS = { speed: 2.85, jump: 8.4, gravity: .39, fallLimit: 12, half: 9, height: 36 };
export const RECOVERY_Y = 315;
export type Point = { x: number; y: number };
export type Surface = { id: string; x: number; y: number; width: number; ledge: boolean; bridge?: boolean };
export type Body = Point & { vx: number; vy: number; grounded: string | null };
export type FloorType = 'combat' | 'explore' | 'elite' | 'survival' | 'treasure' | 'merchant' | 'shrine' | 'challenge' | 'boss' | 'rest';
export type Archetype = 'grunt' | 'ranger' | 'tank' | 'assassin' | 'mage' | 'healer' | 'boss';
export const BIOMES = ['forest', 'ruins', 'frost', 'inferno', 'storm', 'garden', 'shadow', 'swamp', 'crystal', 'astral', 'city', 'corruption'] as const;
export type Biome = typeof BIOMES[number];
export const CYCLE = [
  { name: 'Rừng Lục Bảo', biome: 'forest' }, { name: 'Tàn Tích Vạn Vị', biome: 'ruins' },
  { name: 'Đầm Sen Sương Độc', biome: 'swamp' }, { name: 'Vương Quốc Băng', biome: 'frost' },
  { name: 'Vực Tro Hồng', biome: 'inferno' }, { name: 'Đỉnh Lôi Vực', biome: 'storm' },
  { name: 'Điện Khắc Tinh Thể', biome: 'crystal' }, { name: 'Vườn Thiên Quang', biome: 'garden' },
  { name: 'Cõi Dạ Vực', biome: 'shadow' }, { name: 'Điện Tinh Hà', biome: 'astral' },
  { name: 'Cổ Thành Đèn Vị', biome: 'city' }, { name: 'Cõi Tháp Biến Dị', biome: 'corruption' },
] as const;
export const TYPES: Record<FloorType, string> = {
  combat: 'Hạ nhóm canh cổng', explore: 'Tìm ấn chìa khóa', elite: 'Hạ Vị Linh tinh anh',
  survival: 'Vượt ba đợt phục kích', treasure: 'Tìm và mở rương', merchant: 'Tìm quầy đổi vật phẩm',
  shrine: 'Đến đàn ban phúc', challenge: 'Hạ nhóm thử thách', boss: 'Đánh bại linh hồn hộ tháp', rest: 'Nghỉ chân tại lửa trại',
};
export const AFFIXES = ['burning', 'frozen', 'electrified', 'toxic', 'vampiric', 'shielded',
  'berserker', 'teleporter', 'summoner', 'explosive', 'regenerator', 'corrupted'] as const;
export type Affix = typeof AFFIXES[number];
export type Encounter = Point & { id: string; type: Archetype; home: string; wave: number; gate: boolean; affixes: Affix[] };
export type ChestKind = 'supplies' | 'gear' | 'relic';
export type Landmark = Point & { id: string; type: 'portal' | 'chest' | 'key' | 'merchant' | 'shrine' | 'rest' | 'herbs' | 'well' | 'memory' | 'pouch' | 'ward' | 'potion' | 'echo';
  surface: string; chest?: ChestKind };
export type FloorLayout = 'approach' | 'ascent' | 'bridges' | 'cavern' | 'watch' | 'sanctum' | 'terraces' | 'gorge' | 'skyline' | 'steps' | 'courts' | 'levee' | 'lotus';
export type Hazard = Point & { id: string; surface: string; kind: 'spikes' | 'embers'; offset: number };
export const layoutNames: Record<FloorLayout,string> = {approach:'Lối vào',ascent:'Bậc leo',bridges:'Cầu treo',
  cavern:'Hang tầng sâu',watch:'Gác cao',sanctum:'Điện thủ hộ',terraces:'Ruộng trên mây',gorge:'Vực nấm đêm',skyline:'Cầu đèn gió',steps:'Bậc thạch ấn',courts:'Tam đình',levee:'Đê vỡ',lotus:'Bến lá sen'};
export const HAZARD_PERIOD = 210;
// PROPOSED. The first lotus touched sets the route's blessing. No second timer or RNG stream.
export const ECHO_GIFTS = {
  health: {title:'Hồi 15% HP', fraction:.15},
  mana: {title:'Hồi 30% Mana', fraction:.30},
  guard: {title:'Khiên 18% HP · 8 giây', fraction:.18},
} as const;
const pairs=[['guard','health'],['mana','guard'],['health','mana']] as const;
export function echoGift(map:Floor,id:string) {
  const pair=pairs[(BIOMES.indexOf(map.biome)+map.floor-1)%pairs.length]!;
  return pair[id==='echo0'?0:1];
}

export function hazardPhase(hazard: Hazard,tick: number) {
  const step=(tick+hazard.offset)%HAZARD_PERIOD;
  return step<106?'idle':step<155?'warn':'active';
}
export type Decor = Point & { id: string; surface: string; variant: number };

export const chestNames: Record<ChestKind,string> = {supplies:'Rương tiếp tế',gear:'Rương trang bị',relic:'Rương linh vật'};
export const objectNames: Record<Landmark['type'],string> = {portal:'Cổng',chest:'Rương',key:'Ấn chìa khóa',
  merchant:'Quầy Lilia',shrine:'Đàn ban phúc',rest:'Lửa trại',herbs:'Khóm thảo mộc',well:'Giếng linh lực',memory:'Bia ký ức',pouch:'Túi vàng',ward:'Đèn hộ thân',potion:'Bình hồi phục',echo:'Mảnh ký ức'};
export function landmarkName(object: Landmark) {
  if(object.type==='key' && object.id.startsWith('mark-')){
    const [,floor,rank]=object.id.split('-');
    return fragments[Number(floor)]+' '+rank;
  }
  return object.type==='chest' ? chestNames[object.chest ?? 'gear'] : objectNames[object.type];
}
export function landmarkAction(object: Landmark) {
  return { portal:'Lên tầng', chest:'Mở rương',key:'Lấy ấn',merchant:'Mua đồ',shrine:'Nhận phúc',
    rest:'Nghỉ chân',herbs:'Hái thuốc',well:'Uống nước',memory:'Đọc bia',pouch:'Nhặt túi',ward:'Chạm đèn',potion:'Nhặt bình',echo:'Gom ký ức' }[object.type];
}
// Alternate paths are local to one floor. Never advance the shared seed or reroll on resume.
export type Detour = 'moon' | 'lantern';
export const DETOURS = {
  moon: {name:'Ruộng trăng', desc:'Tìm ấn trên cao. Giếng hồi sức ở đầu đường. Ghép hai mảnh để nhận thêm 1 điểm Linh Ấn.'},
  lantern: {name:'Đèo đèn đỏ', desc:'Hạ từng tốp trên cầu và né bẫy. Ghép hai mảnh để nhận linh vật và 24 vàng.'},
};
export function detourFor(floor:number):Detour|null {
  const step=floor%10;
  return step===3||step===7?'lantern':step===5||step===9?'moon':null;
}
export type Floor = { gallery?:Gallery; district?: string; detour?: Detour; floor: number; seed: number; biome: Biome; name: string; type: FloorType; variant: number;
  width: number; surfaces: Surface[]; route: Surface[]; decor: Decor[]; spawn: Point; portal: Landmark;
  landmarks: Landmark[]; encounters: Encounter[]; hazards: Hazard[]; layout: FloorLayout; version: number; fallback: boolean; threat: number };

const types = [['combat', 40], ['explore', 20], ['elite', 12], ['survival', 8], ['treasure', 5],
  ['merchant', 5], ['shrine', 5], ['challenge', 5]] as const;
const chunks = [
  { id: 'glade', width: 280, gap: 16, rise: 0, branch: false },
  { id: 'ridge', width: 152, gap: 33, rise: -26, branch: false },
  { id: 'descent', width: 150, gap: 28, rise: 24, branch: false },
  { id: 'slateBridge', width: 175, gap: 60, rise: 0, branch: false },
  { id: 'stoneSteps', width: 125, gap: 38, rise: -23, branch: true },
  { id: 'canopy', width: 215, gap: 34, rise: 0, branch: true },
  { id: 'crypt', width: 220, gap: 18, rise: 15, branch: true },
  { id: 'split', width: 245, gap: 27, rise: -4, branch: true },
  { id: 'bridgehead', width: 147, gap: 43, rise: 3, branch: false },
  { id: 'ruinedHall', width: 214, gap: 21, rise: -14, branch: true },
  { id: 'vault', width: 190, gap: 24, rise: 0, branch: true },
  { id: 'summit', width: 152, gap: 33, rise: -25, branch: true },
] as const;
export const CHUNK_VARIANTS = chunks.flatMap(chunk => Array.from({ length: 7 }, (_, variant) => ({
  ...chunk, id: chunk.id + '-' + variant,
  width: chunk.width + 12 * (variant % 3),
  gap: Math.max(16,Math.min(61,chunk.gap+(variant-3)*2)),
  rise: chunk.rise + (variant % 4 - 1) * 3,
})));
const costs: Record<Archetype, number> = { grunt: 1, ranger: 2, tank: 3, assassin: 3, mage: 4, healer: 4, boss: 16 };
const clamp = (n: number, low: number, high: number) => Math.min(high, Math.max(low, n));
const range = (rng: () => number, min: number, max: number) => min + Math.floor(rng() * (max - min + 1));
export function floorSeed(run: number, floor: number, version = 1) {
  let h = 2166136261;
  for (const char of `${run}:${floor}:${version}`) h = Math.imul(h ^ char.charCodeAt(0), 16777619);
  return h >>> 0;
}
export function scaling(floor: number) {
  const x = Math.max(0, floor - 1);
  return { hp: 1 + .035 * x + .00012 * x ** 2, attack: 1 + .022 * x + .00006 * x ** 2,
    budget: Math.floor(8 + 2.5 * Math.sqrt(x) + .35 * Math.min(x, 100)) };
}
export function move(body: Body, surfaces: Surface[], speed: number, jump: boolean, half = PHYSICS.half, height = PHYSICS.height) {
  if (jump && body.grounded) { body.grounded = null; body.vy = -PHYSICS.jump; }
  let x = body.x + speed;
  for (const surface of surfaces) {
    if (surface.ledge || body.y <= surface.y + .01 || body.y - height >= RECOVERY_Y) continue;
    if (speed > 0 && body.x + half <= surface.x && x + half > surface.x) x = surface.x - half;
    const right = surface.x + surface.width;
    if (speed < 0 && body.x - half >= right && x - half < right) x = right + half;
  }
  body.vx = x - body.x;
  body.x = x;
  body.vy = Math.min(PHYSICS.fallLimit, body.vy + PHYSICS.gravity);
  const y = body.y + body.vy;
  body.grounded = null;
  if (body.vy >= 0) {
    let contact: Surface | undefined;
    for (const surface of surfaces) {
      if (body.y <= surface.y + .001 && y >= surface.y && x + half > surface.x && x - half < surface.x + surface.width
        && (!contact || surface.y < contact.y)) contact = surface;
    }
    if (contact) {
      body.y = contact.y;
      body.vy = 0;
      body.grounded = contact.id;
      return;
    }
  }
  body.y = y;
}

function canJump(a: Surface, b: Surface) {
  const toRight = a.x < b.x;
  // Connected routes can use the last walkable tile. Branches directly above use their overlap.
  const overlapStart = Math.max(a.x, b.x);
  const overlapEnd = Math.min(a.x + a.width, b.x + b.width);
  if (overlapEnd - overlapStart >= 20 && a.y > b.y) {
    const body = { x: (overlapStart + overlapEnd) / 2, y: a.y, vx: 0, vy: 0, grounded: a.id } as Body;
    for (let frame = 0; frame < 68; frame++) {
      move(body, [a, b], 0, frame === 0);
      if (body.grounded === b.id) return true;
    }
    return false;
  }
  if (overlapEnd - overlapStart >= 20 && a.y < b.y && b.width >= a.width + 30) return true;
  const start = toRight ? a.x + a.width - PHYSICS.half : a.x + PHYSICS.half;
  const body = { x: start, y: a.y, vx: 0, vy: 0, grounded: a.id } as Body;
  for (let frame = 0; frame < 66; frame++) {
    move(body, [a, b], PHYSICS.speed * (toRight ? 1 : -1), frame === 0);
    if (body.grounded === b.id) return true;
    if (body.y > RECOVERY_Y) return false;
  }
  return false;
}

export function validateFloor(floor: Floor) {
  const ids = new Map(floor.surfaces.map(surface => [surface.id, surface]));
  if (ids.size !== floor.surfaces.length || floor.route.length < 2) return false;
  const reached = new Set([floor.route[0]!.id]);
  for (let i = 1; i < floor.route.length; i++) {
    const a = floor.route[i - 1]!, b = floor.route[i]!;
    if (!canJump(a, b) || !canJump(b, a) || b.x <= a.x + a.width) return false;
    reached.add(b.id);
  }
  const gallery=floor.gallery;
  const high=new Set(gallery?[...(gallery.sky?.path??[]),...gallery.walk,...gallery.crown,...gallery.left.slice(1),...gallery.right.slice(1)]:[]);
  for (const surface of floor.surfaces.filter(item => item.ledge&&!high.has(item.id))) {
    const owner = floor.route.find(item => surface.x > item.x && surface.x + surface.width < item.x + item.width);
    if (!owner || !canJump(owner, surface) || !canJump(surface, owner)) return false;
    reached.add(surface.id);
  }
  const loft=floor.surfaces.filter(s=>s.id.startsWith('loft'));
  if( loft.length && (loft.length!==2 || !canJump(loft[0]!,loft[1]!) || !canJump(loft[1]!,loft[0]!)) ) return false;
  if(gallery){
    const connect=(path:string[])=>{
      if(!reached.has(path[0]!))return false;
      for(let i=1;i<path.length;i++){
        const a=ids.get(path[i-1]!),b=ids.get(path[i]!);
        if(!a||!b||!canJump(a,b)||(a.y===b.y&&!canJump(b,a)))return false;
        reached.add(b.id);
      }
      return true;
    };
    const sky=gallery.sky;
    if(sky){
      const origin=ids.get(sky.path[0]!);
      if(!origin||!gallery.crown.includes(sky.lift)||sky.path.some(id=>{
        const s=ids.get(id);
        return !s || s.x<0 || s.x+s.width>floor.width;
      }))return false;
      // The wind gate connects the two elevations in both directions.
      reached.add(origin.id);
      if(!connect(sky.path)||!connect([...sky.path].reverse()))return false;
    }
    if(!connect(gallery.left)||!connect(gallery.right)||!connect(gallery.walk)||
       !connect([gallery.crown[0]!.replace('crown-','gallery-'),...gallery.crown])||
       !reached.has(gallery.flower))return false;
  }
  const supported = (point: Point, id: string) => {
    const platform = ids.get(id);
    return platform && reached.has(id) && point.x > platform.x + 10 && point.x < platform.x + platform.width - 10 && point.y === platform.y;
  };
  return supported(floor.spawn, floor.route[0]!.id) && supported(floor.portal, floor.portal.surface)
    && floor.landmarks.every(item => supported(item, item.surface)) && floor.decor.every(item => supported(item, item.surface))
    && floor.encounters.every(item => supported(item, item.home))
    && floor.hazards.every(item => supported(item, item.surface));
}

function build(run: number, floor: number, trial: number, hardcore: boolean, version: number, detour?:Detour): Floor {
  const seed = floorSeed(run, floor,detour==='lantern'?41:detour==='moon'?42:1);
  const rng = createSeededRng(floorSeed(seed, trial + 1));
  const cycle = CYCLE[floor <= 100 ? Math.floor((floor - 1) / 10) : range(rng, 0, CYCLE.length - 1)]!;
  let roll = rng() * 100;
  const randomType = types.find(([, weight]) => (roll -= weight) < 0)?.[0] ?? 'combat';
  const episode=version>=5 && !hardcore && !detour ? river[floor-11] : undefined;
  const scene = episode ?? (version>=4 && !hardcore && !detour ? chapter[floor-1] : undefined);
  const type: FloorType = scene?.type ?? (detour==='moon'?'explore':detour==='lantern'?'challenge':floor % 10 === 0 ? 'boss' : floor > 1 && floor % 10 === 1 ? 'rest'
    : floor === 1 ? 'combat' : floor === 2 ? 'explore' : floor === 3 ? 'shrine' : floor === 7 ? 'treasure' : randomType);
  const quiet = type === 'merchant' || type === 'shrine' || type === 'rest';
  const changed = version>=2 && trial<5;
  const extended=version>=3 && (trial<5||!!detour);
  const patterns = extended ? ['ascent','bridges','cavern','watch','terraces','gorge','skyline'] as const
    : ['ascent','bridges','cavern','watch'] as const;
  const layout: FloorLayout = detour==='moon'?'terraces':detour==='lantern'?'skyline':type==='boss' ? 'sanctum' : !changed || floor===1 || quiet ? 'approach'
    : episode?.layout ? episode.layout : floor===2 ? 'ascent' : floor===4 ? 'bridges' : floor===5 ? 'cavern' : floor===6 ? 'watch' : extended && floor<=9 ? patterns[floor-3]! : patterns[(seed>>>7)%patterns.length]!;
  const size = floor <= 5 ? [4, 6] : floor <= 10 ? [5, 8] : floor <= 25 ? [6, 10]
    : floor <= 50 ? [8, 12] : floor <= 100 ? [10, 14] : [10, 16];
  const wide=version>=6 && !hardcore;
  const compact = detour ? (detour==='moon'?5:6)+((seed>>>13)%3) : type === 'boss' ? 3 : scene && floor%10===9 ? 4 : episode && type==='survival' ? 5 : quiet ? 3 : trial === 5 ? 4 : range(rng, size[0]!, size[1]!);
  const count=wide && !quiet && type!=='boss' && !episode?.seals && type!=='survival'
    ? Math.min(16,compact+(floor<=10?4:3)) : compact;
  // A pair of high platforms straddles two lanes. Keep a lower path open.
  const firstHigh = extended && (!quiet || scene && floor%10===9) && type!=='boss' ? 1 + (seed>>>11)%(count-3) : -3;
  const high: Surface[] = [];
  const surfaces: Surface[] = [];
  const route: Surface[] = [];
  const decor: Decor[] = [];
  let x = 0, y = 235;
  for (let i = 0; i < count; i++) {
    const edge = i === 0 || i === count - 1 || quiet || type === 'boss' || trial === 5;
    const chunk = edge ? chunks[0] : CHUNK_VARIANTS[range(rng, 0, CHUNK_VARIANTS.length - 1)]!;
    const bridge = (layout==='bridges'||layout==='skyline') && i>0 && i<count-1 && i%2===1;
    let rise=chunk.rise, gap=chunk.gap;
    if(layout==='steps'){rise=i%4===0?34:-39;gap=i%2?38:24;}
    if(layout==='courts'){rise=i===2?-36:i===3?36:0;gap=22;}
    if(layout==='levee'){rise=i%2===0?-47:28;gap=i%2===0?27:64;}
    if(layout==='lotus'){rise=[-38,-24,37,12][i%4]!;gap=32+(seed+i*11)%21;}
    if (layout==='ascent') { rise = -(24+(seed+i*5)%14); gap = 25+(seed+i*7)%16; }
    if (layout==='bridges' && i>0) { rise = i%2 ? -21 : -10; gap = bridge?34:28; }
    if (layout==='cavern' && i>0) { rise = i < Math.ceil(count/3) ? 23 : -31; gap = 26+i%4*4; }
    if (layout==='watch' && i>0) { rise = i%3===2 ? -13 : -35; gap = 25+i%3*6; }
    if (layout==='terraces') { rise=i%3===0?22:-42; gap=i%2?36:23; }
    if (layout==='gorge') { rise=i%4<2?-44:30; gap=32+(seed+i)%10; }
    if (layout==='skyline') { rise=i%2===1?-37:18; gap=i%2===1?47:57; }
    if (i > 0) {
      x += gap;
      y = clamp(y+rise,changed && layout!=='approach'?-205:158,251);
    }
    const oldWidth = type==='boss' && i===1 ? 390 : !edge && type==='survival' && episode ? 242 : !edge && layout==='lotus' ? 136+(seed+i)%36 : bridge ? 118+(seed+i)%22 : chunk.width;
    const width=!wide ? oldWidth : type==='boss' ? (i===1?515:245)
      : i===0 ? 380 : quiet ? 360 : bridge ? oldWidth+36 : oldWidth+(episode?.seals?40:78);
    const surface: Surface = { id: `p${i}-${chunk.id}`, x, y, width, ledge: false, ...(bridge?{bridge}: {}) };
    route.push(surface);
    surfaces.push(surface);
    const branch=detour==='moon' && i>0 && i<count-1 || chunk.branch || changed && i>0 && i<count-1 && (layout==='watch' || layout==='cavern' && i%2===1);
    if (i===firstHigh || i===firstHigh+1) {
      const balcony={id:'loft'+i,x:x+16,y:y-68,width:width-32,ledge:true,bridge:true};
      high.push(balcony);
      surfaces.push(balcony);
    } else if (branch) {
      const ledge = {id:`branch${i}`,x:x+Math.round((width-84)/2),y:y-62,width:84,ledge:true};
      surfaces.push(ledge);
    }
    if (i < count - 1) {
      const stamp = floorSeed(seed,i+31);
      decor.push({ id:'tree'+i,x:Math.round(x+width*.84),y,surface:surface.id,variant:stamp%6 });
      if (i>0 && width>156 && stamp%2===0) decor.push({id:'detail'+i,x:Math.round(x+width*.16),y,surface:surface.id,variant:(stamp+3)%6});
    }
    x += width;
  }
  const last = route.at(-1)!;
  const middle = route[Math.floor(count / 2)]!;
  const anchor = (platform: Surface, type: Landmark['type'], fraction = .5): Landmark => ({
    id: type, type, surface: platform.id, x: Math.floor(platform.x + platform.width * fraction), y: platform.y,
  });
  const bonus = surfaces.find(surface => surface.ledge && !surface.id.startsWith('loft')) ?? middle;
  const landmarks: Landmark[] = [];
  if (episode?.seals) {
    const total=episode.seals;
    for(let i=0;i<total;i++){
      const platform=route[1+Math.round(i*(count-3)/(total-1))]!;
      landmarks.push({...anchor(platform,'key',.48),id:'mark-'+floor+'-'+(i+1)});
    }
  } else if (type === 'explore') landmarks.push(anchor(bonus, 'key', .6));
  if(detour==='moon') landmarks.push(anchor(route[0]!, 'well',.59));
  if (floor===1 || type === 'treasure' || (!detour && !quiet && type !== 'boss' && seed % 4 === 0)) {
    const choice = (seed>>>5)%10;
    const chest = floor===1 ? 'gear' : floor>=7 && (type==='treasure' || choice>=8) ? 'relic' : choice<4 ? 'supplies' : 'gear';
    const pedestal = episode?.seals ? route[0]! : extended && type==='explore' && bonus===middle ? route[0]! : floor===1 ? route[0]! : type==='explore' ? middle : bonus;
    landmarks.push({...anchor(pedestal,'chest',floor===1?.63:.36),chest});
  }
  if (!detour && !quiet && type!=='boss') {
    const extras = floor===1 ? ['herbs'] as const :
      type==='treasure' ? ['well'] as const : ['well','herbs','memory'] as const;
    const available = floor===1 || type==='treasure' || seed%5!==0;
    // Extra landmarks use independent seed bits so existing floors keep their route and enemies.
    if (available) {
      const kind=extras[(seed>>>9)%extras.length]!;
      const platform=floor===1 ? route[0]! : type==='treasure' ? route[0]! : route.at(-2)!;
      const candidate=anchor(platform,kind,floor===1?(wide?.45:.33):.79);
      if (!landmarks.some(node=>node.surface===candidate.surface && Math.abs(node.x-candidate.x)<66)) landmarks.push(candidate);
    }
  }
  if (changed && floor>=4 && !quiet && type!=='boss') {
    const rewards = ['pouch','ward','potion'] as const;
    const alcove = surfaces.findLast(surface=>surface.ledge && !surface.id.startsWith('loft')) ?? middle;
    const cache=anchor(alcove,rewards[(seed>>>12)%rewards.length]!, .52);
    if (!landmarks.some(node=>node.surface===cache.surface && Math.abs(node.x-cache.x)<60)) landmarks.push(cache);
  }
  for(const [index,loft] of high.entries()) {
    landmarks.push({...anchor(loft,'echo',index===0?.35:.65),id:'echo'+index});
  }
  const hazards: Hazard[] = [];
  if (changed && !quiet && (floor>=4 || detour==='lantern') && type!=='boss' && type!=='treasure') {
    for (const [index,platform] of route.slice(1,-1).entries()) {
      const stamp=floorSeed(seed,index+82);
      if (index>0 && (detour==='lantern'?index%2===1:floor<9 || stamp%3===0) || platform.width<105) continue;
      const location={x:Math.round(platform.x+platform.width*(stamp%2===0?.47:.58)),y:platform.y};
      if (landmarks.some(node=>node.surface===platform.id && Math.abs(node.x-location.x)<63)) continue;
      hazards.push({...location,id:'hazard'+index,surface:platform.id,kind:floor<7 || stamp%3===0?'spikes':'embers',offset:stamp%HAZARD_PERIOD});
    }
  }
  if (quiet) landmarks.push(anchor(middle, type === 'merchant' ? 'merchant' : type === 'shrine' ? 'shrine' : 'rest'));
  const placements: Encounter[] = [];
  const base = scaling(floor).budget;
  const budget = Math.min(240, base + (hardcore ? Math.floor(base * .2) : 0));
  if (type === 'boss') {
    placements.push({ id: 'boss', type: 'boss', x: middle.x + middle.width * .67, y: middle.y, home: middle.id, wave: 0, gate: true,
      affixes: floor >= 50 ? [AFFIXES[seed % AFFIXES.length]!] : [] });
  } else if (!quiet && type !== 'treasure') {
    const cap = detour==='moon' ? (route.length-2)*2 : floor <= 5 ? 10 : floor <= 10 ? 17 : floor <= 25 ? 24 : floor <= 50 ? 32 : floor <= 100 ? 40 : 48;
    let remaining = type === 'explore' ? Math.max(3, Math.floor(budget / 2)) : budget;
    const lanes = route.slice(1, -1);
    const pool: Archetype[] = floor < 6 ? ['grunt', 'grunt', 'grunt', 'ranger'] : floor < 20
      ? ['grunt', 'grunt', 'ranger', 'assassin', 'tank'] : ['grunt', 'grunt', 'grunt', 'ranger', 'assassin', 'tank', 'mage', 'healer'];
    while (remaining > 0 && placements.length < cap) {
      const index = placements.length;
      // Each lantern bridge has its own queue. No full-floor backtracking between waves.
      const rank=Math.floor(index/lanes.length);
      const wave = type==='survival' ? index%3 : detour==='lantern' ? Math.floor(rank/2) : 0;
      const elite = (type === 'elite'||detour==='lantern') && index === 0 || floor >= 18 && remaining >= 6 && rng() < .1;
      const choices = pool.filter(actor => costs[actor] + (elite ? 2 : 0) <= remaining);
      const actor = choices.length ? choices[range(rng, 0, choices.length - 1)]! : 'grunt';
      const cost = costs[actor] + (elite ? 2 : 0);
      if (remaining < cost) break;
      const lane = lanes[index % lanes.length]!;
      const fraction = detour ? (rank%2===0?.26:.74) : .24 + ((index * .297 + rng() * .12) % .56);
      const affixes = elite ? [AFFIXES[range(rng, 0, AFFIXES.length - 1)]!] : [];
      if (elite && floor >= 75) {
        const second = AFFIXES[range(rng, 0, AFFIXES.length - 1)]!;
        if (!affixes.includes(second)) affixes.push(second);
      }
      placements.push({ id: 'f' + index, type: actor, home: lane.id, wave, gate: type !== 'explore' && (type !== 'elite' || index === 0),
        x: Math.floor(lane.x + fraction * lane.width), y: lane.y, affixes });
      remaining -= cost;
    }
  }
  if(episode && type==='elite'){
    const guard=placements[0]!;
    guard.type=floor===13?'tank':'assassin';
    guard.affixes=[floor===13?'shielded':'teleporter'];
  }
  if(episode && type==='survival'){
    // Advance through three independent arenas, without sending the player back to spawn.
    placements.length=0;
    const groups:Archetype[][]=floor===14
      ? [['grunt','ranger'],['tank','assassin'],['grunt','tank','ranger']]
      : [['assassin','mage'],['tank','healer','ranger'],['assassin','tank','healer']];
    groups.forEach((group,wave)=>group.forEach((type,i)=>{
      const lane=route[wave+1]!;
      placements.push({id:'f'+placements.length,type,home:lane.id,x:lane.x+Math.round(lane.width*(.29+i*.26)),
        y:lane.y,wave,gate:true,affixes:[]});
    }));
  }
  if(scene && [4,5,8].includes(floor)) {
    // Put support units and their escorts on the same island. Always leave a landing.
    const party:Archetype[] = floor===4 ? ['ranger','grunt','ranger','grunt'] :
      floor===5 ? ['tank','grunt','ranger'] : ['tank','healer','assassin','mage','grunt'];
    const islands=route.slice(1,-1);
    placements.length=0;
    for (const [i,role] of party.entries()) {
      const k=floor===8?Math.floor(i/2):i;
      const lane=islands[wide?Math.round(k*(islands.length-1)/(floor===8?2:party.length-1)):k%islands.length]!;
      const fraction=floor===8?(i%2 ? .82 : .44):i>=islands.length?.83:.48;
      placements.push({id:'f'+i,type:role,home:lane.id,x:Math.round(lane.x+fraction*lane.width),y:lane.y,wave:0,
        gate:floor!==5 || i===0,affixes:floor===5 && i===0?['shielded']:[]});
    }
  }
  if(wide && type==='combat' && placements.length && placements.length<count-2) {
    const n=placements.length;
    placements.forEach((enemy,i)=>{
      const lane=route[1+Math.round(i*(count-3)/Math.max(1,n-1))]!;
      Object.assign(enemy,{home:lane.id,x:lane.x+Math.round(lane.width*.55),y:lane.y});
    });
  }
  const spawn = { x: 50, y: route[0]!.y };
  const portal = anchor(last, 'portal', .76);
  return { ...(detour?{detour}:{}), floor, seed, type, biome: cycle.biome, name: cycle.name, variant: seed % 4, width: x, spawn, portal, landmarks,
    surfaces, route, decor, encounters: placements, hazards, layout, version, fallback: trial === 5, threat: budget };
}

export function generateFloor(run: number, floor: number, hardcore = false, version = GENERATOR, detour?:Detour) {
  if(detour!==undefined && (detour!==detourFor(floor)||hardcore||version<3)) throw new RangeError('Invalid detour');
  if (!Number.isSafeInteger(run) || run < 0 || run > 0xffff_ffff || !Number.isSafeInteger(floor) || floor < 1 ||
    floor >= Number.MAX_SAFE_INTEGER || ![1,2,3,4,5,6,7,GENERATOR].includes(version)) throw new RangeError('Invalid tower seed or floor');
  for (let trial = 0; trial <= 5; trial++) {
    const candidate = build(run, floor, trial, hardcore, version, detour);
    if(!hardcore)raiseGallery(candidate);
    if (validateFloor(candidate)) return candidate;
  }
  throw new Error('The authored fallback floor must be traversable');
}
