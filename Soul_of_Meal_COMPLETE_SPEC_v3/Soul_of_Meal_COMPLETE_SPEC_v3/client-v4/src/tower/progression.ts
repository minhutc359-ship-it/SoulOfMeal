import { bonuses } from '../village/supper.ts';
import type { Keepsakes } from '../village/supper.ts';
import { createSeededRng } from '../core/clock.ts';
import { floorSeed } from './world.ts';
import type { ChestKind, Landmark } from './world.ts';

export const ELEMENTS = ['fire', 'ice', 'storm', 'wood', 'shadow'] as const;
export type Element = typeof ELEMENTS[number];
export const LABELS: Record<Element, string> = { fire: 'Hỏa', ice: 'Băng', storm: 'Lôi', wood: 'Mộc', shadow: 'Ám' };
export const COLORS = { fire: '#ffab6c', ice: '#a8ebff', storm: '#ffdf92', wood: '#b8ec90', shadow: '#dec0ff', neutral: '#ffe3ab' };
export const AUDIO_GROUP = { fire: 'fire', ice: 'water', storm: 'light', wood: 'wood', shadow: 'shadow', neutral: 'light' } as const;
export type Shape = 'line' | 'area' | 'bolt' | 'dash' | 'heal' | 'shield' | 'chain' | 'field';
export type Skill = { id: string; name: string; element: Element | 'neutral'; shape: Shape; power: number; reach: number; fx: string;
  mana: number; cooldown: number; windup: number; duration: number; ultimate: boolean; description: string };
type SkillInput = [id: string, name: string, shape: Shape, power: number, reach: number, fx: string];
const definitions: Record<Element, SkillInput[]> = {
  fire: [
    ['fireball','Cầu lửa','bolt',1.65,205,'fire/fireball'], ['flame-slash','Hỏa trảm','line',1.9,73,'melee/sword-slash'],
    ['flame-breath','Hơi lửa','line',2.15,128,'fire/fire-breath'], ['fire-ring','Vòng hỏa','area',2,88,'fire/fire-ring'],
    ['inferno-vortex','Lốc tro đỏ','field',1.2,93,'fire/fire-tornado'], ['meteor','Thiên thạch','area',3.1,112,'fire/meteor'],
    ['hellfire','Hỏa ngục','field',2.1,145,'fire/flame-pillar'], ['phoenix','Phượng hỏa','heal',.58,0,'spawn/respawn-beam'],
  ],
  ice: [
    ['ice-lance','Băng thương','bolt',1.53,225,'ice/ice-lance'], ['frost-nova','Băng nở','area',1.48,95,'ice/frost-nova'],
    ['frost-breath','Hơi thở tuyết','line',1.8,144,'ice/frost-breath'], ['ice-armor','Giáp tuyết','shield',.37,0,'ice/ice-crystal'],
    ['ice-prison','Ngục băng','line',1.55,156,'ice/ice-spikes'], ['blizzard','Bão tuyết','field',1.07,110,'ice/blizzard-vortex'],
    ['absolute-zero','Độ không tuyệt đối','area',4,159,'ice/freeze'], ['glacial','Băng sơn sụp','area',4.5,137,'ice/ice-shatter'],
  ],
  storm: [
    ['lightning-bolt','Thiên lôi','line',1.87,145,'lightning/lightning-strike'], ['chain-lightning','Sét dây','chain',1.55,136,'lightning/chain-lightning'],
    ['thunder-dash','Lướt lôi','dash',1.7,86,'lightning/spark-arc'], ['plasma-orb','Lôi cầu','bolt',2.15,238,'lightning/plasma-ball'],
    ['electric-field','Lôi trận','field',1.16,102,'lightning/ball-lightning'], ['overcharge','Quá tải','shield',.21,0,'lightning/charge-up'],
    ['thunder-god','Thiên lôi giáng','field',1.85,152,'lightning/storm-cloud'], ['storm-breaker','Phá bão','dash',4.2,150,'lightning/thunderclap'],
  ],
  wood: [
    ['earth-spike','Gai đất','line',1.67,130,'nature/earth-spike'], ['poison-cloud','Vân độc','field',.91,94,'nature/poison-cloud'],
    ['healing-bloom','Hoa linh','heal',.38,0,'nature/healing-bloom'], ['boulder','Ném đá','bolt',2.26,178,'nature/boulder'],
    ['leaf-storm','Bão lá','area',1.96,110,'nature/leaf-storm'], ['nature-guard','Tán mộc','shield',.49,0,'holy/divine-shield'],
    ['world-tree','Cây Vạn Linh','heal',.84,0,'holy/heal-aoe'], ['toxic-growth','Bào tử độc','field',1.8,149,'nature/acid-splash'],
  ],
  shadow: [
    ['shadow-slash','Ám trảm','line',1.9,91,'shadow/dark-explosion'], ['blink-strike','Ảnh bộ','dash',1.68,100,'arcane/blink-out'],
    ['curse-mark','Ấn nguyền','line',1.8,142,'shadow/curse'], ['grasp','Bàn tay hắc ám','area',1.65,100,'shadow/grasping-hands'],
    ['soul-drain','Hút linh','line',2.22,148,'shadow/soul-drain'], ['black-hole','Hố đen','field',1.16,105,'shadow/black-hole'],
    ['eclipse','Nhật thực','area',4.35,157,'shadow/eclipse'], ['soul-reaper','Thu hồn','line',5.1,149,'melee/scythe-reap'],
  ],
};
const describes: Record<Shape, string> = {
  line: 'Gây sát thương trước mặt', area: 'Tấn công trên diện rộng', bolt: 'Đạn dừng ở vật cản hoặc mục tiêu đầu tiên',
  dash: 'Lướt theo hướng đang nhìn và đánh trên đường đi', heal: 'Hồi máu', shield: 'Tạo khiên có thời hạn',
  chain: 'Lan sang đối thủ gần mục tiêu đầu tiên', field: 'Tạo vùng sát thương với ba nhịp',
};
export const TRIGGER: Record<Element, string> = { fire: 'Gây cháy', ice: 'Làm chậm', storm: 'Làm choáng ngắn',
  wood: 'Gây độc', shadow: 'Đánh dấu suy yếu' };
export const SKILLS: Record<string, Skill> = Object.fromEntries(ELEMENTS.flatMap(element =>
  definitions[element].map(([id,name,shape,power,reach,fx], i) => {
    const ultimate = i >= 6;
    const description = shape === 'heal' || shape === 'shield'
      ? `${describes[shape]} bằng ${Math.round(power * 100)}% HP tối đa`
      : `${describes[shape]} · ${Math.round(power * 100)}% ATK mỗi nhịp · ${TRIGGER[element]}`;
    const skill: Skill = {id,name,element,shape,power,reach,fx,ultimate,mana:ultimate ? 30 : 7 + i * 2,
      cooldown:ultimate ? 900 + i * 30 : 150 + i * 26, windup:ultimate ? 24 : shape === 'dash' ? 7 : 12 + i,
      duration:ultimate ? 48 : 32 + i * 2, description };
    return [id, skill];
  })));
export const BASIC: Skill = { id: 'basic', name: 'Đánh thường', shape: 'line', power: 1, reach: 59, element: 'neutral',
  fx: 'melee/sword-slash', mana: 0, cooldown: 60, windup: 10, duration: 25, ultimate: false, description: 'Đòn cơ bản phía trước' };
export const BASIC_CHAIN = [
  {...BASIC, name:'Trảm mở đường',clip:'attack_a',cooldown:26},
  {...BASIC, name:'Quét ngang',clip:'attack_b',fx:'melee/spear-sweep',power:.85,reach:65,windup:9,duration:26,cooldown:28},
  {...BASIC, name:'Chém dứt điểm',clip:'skill_01',fx:'melee/heavy-cleave',power:1.22,reach:75,windup:13,duration:32,cooldown:58},
] as const;

export const REACTIONS = [
  { pair: ['fire','ice'], name: 'Sốc nhiệt', fx: ['ice/ice-shatter','fire/fire-ring'], mode: 'burst' },
  { pair: ['fire','storm'], name: 'Quá tải', fx: ['lightning/thunderclap','fire/flame-pillar'], mode: 'burst' },
  { pair: ['fire','wood'], name: 'Cháy lan', fx: ['nature/spore-burst','fire/fire-ring'], mode: 'burn' },
  { pair: ['fire','shadow'], name: 'Hắc hỏa', fx: ['fire/fire-ring','shadow/dark-explosion'], mode: 'weak' },
  { pair: ['ice','storm'], name: 'Siêu dẫn', fx: ['ice/ice-shatter','lightning/zap-hit'], mode: 'weak' },
  { pair: ['ice','wood'], name: 'Rễ đóng băng', fx: ['nature/thorns','ice/frost-nova'], mode: 'control' },
  { pair: ['ice','shadow'], name: 'Hồn đông cứng', fx: ['ice/ice-shatter','shadow/hex-sigil'], mode: 'control' },
  { pair: ['storm','wood'], name: 'Bão sinh mệnh', fx: ['nature/leaf-storm','lightning/chain-lightning'], mode: 'burst' },
  { pair: ['storm','shadow'], name: 'Lôi hư không', fx: ['shadow/dark-explosion','lightning/lightning-strike'], mode: 'execute' },
  { pair: ['wood','shadow'], name: 'Ô nhiễm linh hồn', fx: ['nature/acid-splash','shadow/dark-explosion'], mode: 'drain' },
] as const;
export const ATTRIBUTES = { vitality: 'Sinh lực', force: 'Sức mạnh', guard: 'Phòng thủ', focus: 'Tinh lực', agility: 'Nhanh nhẹn', keen: 'Chí mạng' };
export type Attribute = keyof typeof ATTRIBUTES;
export type Rune = { id: string; element: Element; kind: 'stat' | 'passive' | 'skill' | 'keystone' | 'ultimate' | 'evolve';
  name: string; gate: number; cost: number; requires?: string; stat?: Attribute; skill?: string; index: number };
const passiveNames = ['Dòng mạch', 'Dư chấn', 'Thủ thế', 'Tụ lực', 'Tái tạo', 'Truy kích', 'Hấp thu', 'Bản năng'];
const keystoneNames: Record<Element, string[]> = {
  fire: ['Chủ Lửa','Tâm Nổ','Tim Phượng'], ice: ['Băng Kết','Băng Vỡ','Vệ Tuyết'], storm: ['Lôi Hành','Sét Dây','Lôi Chí Mạng'],
  wood: ['Luyện Độc','Vệ Rừng','Tái Sinh'], shadow: ['Sát Ảnh','Thu Hồn','Chủ Hư Không'],
};
export const RUNES: Record<string, Rune> = Object.fromEntries(ELEMENTS.flatMap(element => {
  const row: Rune[] = [];
  const add = (kind: Rune['kind'], index: number, name: string, gate: number, cost: number, extra: Partial<Rune> = {}) =>
    row.push({ id: `${element}.${kind}.${index}`, element, kind, index, name, gate, cost, ...extra });
  Object.entries(ATTRIBUTES).forEach(([stat, name], index) => add('stat', index, name, index < 3 ? 3 : 11, 1, { stat: stat as Attribute }));
  passiveNames.forEach((name, index) => add('passive', index, `${name} ${LABELS[element]}`, 5 + 3 * index, 1,
    { requires: `${element}.stat.${index % 6}` }));
  definitions[element].forEach(([skill, name], index) => index < 6
    ? add('skill', index, name, [5, 9, 20, 23, 30, 35][index]!, index < 2 ? 1 : 2,
      { skill, ...(index > 0 ? { requires: `${element}.skill.${index - 1}` } : {}) })
    : add('ultimate', index - 6, name, index === 6 ? 30 : 45, 3, { skill, requires: `${element}.skill.2` }));
  keystoneNames[element].forEach((name, index) => add('keystone', index, name, 10, 2, { requires: `${element}.skill.0` }));
  for (let i = 0; i < 5; i++) add('evolve', i, 'Tiến hóa ' + definitions[element][i]![1], 40 + i * 5, 2,
    { skill: definitions[element][i]![0], requires: `${element}.skill.${i}` });
  return row.map(node => [node.id, node]);
}));

export const SLOTS = { weapon:'Vũ khí', armor:'Giáp', helmet:'Mũ', boots:'Giày', ring1:'Nhẫn I', ring2:'Nhẫn II', amulet:'Dây chuyền', relic:'Linh vật' };
export type Slot = keyof typeof SLOTS;
export const RARITIES = ['Thường','Tinh xảo','Hiếm','Sử thi','Huyền thoại','Thần thoại'];
const equipmentNames = ['Gỗ Bếp','Sương Lam','Đá Trăng','Vỏ Tiêu','Lá Ngọc','Tro Cổ','Mắt Lôi','Tinh Thạch','Linh Đồng',
  'Băng Hổ Phách','Đồng Vạn Vị','Lưu Ly','Thất Vị'];
export type Gear = { id: string; slot: Slot; name: string; stat: Attribute; value: number; tier: number; relic?: number };
export const RELIC_TEXT = ['Hồi sinh một lần khi ngã gục','Băng Nở dội thêm một nhịp','Sét Dây lan thêm mục tiêu',
  'Hồi HP khi hạ quái','Đòn đánh lên mục tiêu suy yếu mạnh hơn','Kỹ năng có cơ hội vọng lại','Tăng sát thương, giảm HP tối đa',
  'Né trúng thời điểm sẽ rút ngắn hồi chiêu'];
export const KEYSTONE_TEXT: Record<Element,string[]> = {
  fire:['Kéo dài thiêu đốt','Địch bị đòn Hỏa kết liễu phát nổ','Hồi sinh một lần khi ngã gục'],
  ice:['Kéo dài làm chậm','Tăng sát thương Băng lên mục tiêu đang chậm','Đòn Băng cấp khiên ngắn'],
  storm:['Lướt Lôi giảm hồi Né khi đánh trúng','Sét Dây lan thêm mục tiêu','Tăng 12 điểm phần trăm tỉ lệ chí mạng'],
  wood:['Tăng sát thương độc','Hạ quái tạo khiên','Hồi máu đều theo thời gian'],
  shadow:['Tăng sát thương lên mục tiêu ít máu','Tăng hút máu','Khiến chiêu Ám hồi một phần Mana khi trúng'],
};
const relicNames = ['Lông Phượng','Tim Băng','Miện Lôi','Hạt Thế Giới','Mắt Hư Không','Đá Vọng','Khế Máu','Mảnh Thời Gian'];
export const ITEMS: Record<string, Gear> = Object.fromEntries([
  ...Object.keys(SLOTS).flatMap((slot, s) => equipmentNames.map((name, index): [string, Gear] => {
    const id = `${slot}.${index}`, tier = Math.floor(index * 6 / equipmentNames.length);
    const stat = (Object.keys(ATTRIBUTES) as Attribute[])[(s + index * 2) % 6]!;
    return [id, { id, slot: slot as Slot, name: SLOTS[slot as Slot] + ' ' + name, stat, value: 1 + Math.floor(index / 2), tier }];
  })),
  ...relicNames.flatMap((name, relic) => Array.from({length: 7}, (_, rank): [string, Gear] => {
    const id = `relic.special.${relic}.${rank}`;
    return [id, { id, slot: 'relic', name: rank ? `${name} +${rank}` : name, stat: 'focus', value: rank,
      tier: Math.min(5, rank + 2), relic }];
  })),
]);
export const RECIPES = [
  { name:'Bò nướng Hỏa Linh', element:'fire', ingredients:2, hp:15 }, { name:'Chè tuyết Lam Vũ', element:'ice', ingredients:2, hp:20 },
  { name:'Súp Lôi Đỉnh', element:'storm', ingredients:2, hp:12 }, { name:'Gỏi vườn Diệp Nhi', element:'wood', ingredients:2, hp:40 },
  { name:'Cà phê Dạ Vũ', element:'shadow', ingredients:2, hp:14 }, { name:'Mâm Vạn Vị', element:'all', ingredients:4, hp:65 },
] as const;
export type Find = { kind: ChestKind | Landmark['type']; floor: number; item: string | null; traded: boolean;
  gold: number; ingredients: number; hp: number; mana: number; points: number; shield?: number };
export type Build = { history?:string[]; seal?: import('./first-feast.ts').Seal; blessing?: 'lantern'|'moon'; supplies?: Keepsakes; level: number; exp: number; points: number; gold: number; ingredients: number; primary: Element | null;
  secondary: Element | null; attributes: Record<Attribute, number>; learned: string[]; skills: string[]; ultimate: string | null;
  inventory: string[]; gear: Partial<Record<Slot, string>>; meal: number | null; ascension: number; awakened: boolean; mastery: number; lastFind?: Find; pendingAttributes?: number[] };
export function newBuild(): Build {
  return {level:1,exp:0,points:0,gold:0,ingredients:0,primary:null,secondary:null,
    attributes:{vitality:0,force:0,guard:0,focus:0,agility:0,keen:0}, learned:[],skills:[], ultimate:null,
    inventory:[],gear:{},meal:null,ascension:0,awakened:false,mastery:0};
}
export function experience(level: number) { return Math.floor(20 + 8 * level + 2.5 * level ** 1.28); }
export function gainExperience(build: Build, amount: number, floor: number) {
  const previous = build.level;
  build.exp += amount;
  while (build.exp >= experience(build.level)) {
    build.exp -= experience(build.level++);
    if (floor >= 2) build.points++;
  }
  return build.level !== previous;
}
export function powerOf(build: Build) {
  const extra = bonuses(build.supplies);
  const totals = {...build.attributes};
  const nodes = build.learned.map(id => RUNES[id]!).filter(Boolean);
  for (const node of nodes) if (node.stat) totals[node.stat] += 2;
  for (const id of Object.values(build.gear)) {
    const item = ITEMS[id];
    if (item) totals[item.stat] += item.value;
  }
  const passive = Array.from({length:8}, (_, index) => nodes.filter(node => node.kind === 'passive' && node.index === index).length);
  const key = nodes.find(node => node.kind === 'keystone');
  const late = 1 + .14 * build.ascension + (build.awakened ? .35 : 0) + .013 * Math.sqrt(build.mastery);
  const relicItem = build.gear.relic ? ITEMS[build.gear.relic] : undefined;
  const relic = relicItem?.relic, relicRank = relicItem?.value ?? 0;
  return { hp: extra.hp + Math.round((100 + 7 * (build.level - 1) + totals.vitality * 8) * late * (relic === 6 ? .79-relicRank*.008 : 1)),
    mana: extra.energy + 40 + totals.focus * 5 + passive[7]! * 6, attack: extra.attack + (12 + 2.35 * (build.level - 1) + totals.force * 2.3) * late * (relic === 6 ? 1.29+relicRank*.035 : 1),
    defense: extra.defense + 5 + totals.guard * 3 + passive[2]! * 7, move: 1 + Math.min(.32, totals.agility * .022),
    crit: Math.min(.6, .05 + totals.keen * .014 + passive[5]! * .025 + (key?.element === 'storm' && key.index === 2 ? .12 : 0)),
    critDamage: 1.5 + passive[0]! * .14, haste: Math.min(.45, totals.agility * .011 + passive[3]! * .07),
    regen: passive[4]! * .3 + (key?.element==='wood'&&key.index===2 ? .9 : 0), lifesteal: passive[6]! * .06 + (key?.element === 'shadow' && key.index === 1 ? .12 : 0),
    elementPower: 1 + ((build.supplies?.rank??1)-1)*.03 + passive[1]! * .12, relic, relicRank, key };
}
export function runeIssue(build: Build, node: Rune, floor: number) {
  if (node.element !== build.primary && node.element !== build.secondary) return 'Chưa mở hệ';
  if (node.element === build.secondary && (node.kind === 'keystone' || node.kind === 'ultimate' || node.kind === 'evolve')) return 'Dành cho hệ chính';
  if (floor < node.gate) return `Mở ở tầng ${node.gate}`;
  if (build.learned.includes(node.id)) return 'Đã học';
  if (node.requires && !build.learned.includes(node.requires)) return 'Cần ' + RUNES[node.requires]!.name;
  if (node.kind === 'keystone' && build.learned.some(id => RUNES[id]?.kind === 'keystone')) return 'Đã chọn điểm then chốt';
  if (build.points < node.cost) return 'Thiếu điểm';
  return '';
}
export function learn(build: Build, node: Rune, floor: number) {
  if (runeIssue(build,node,floor)) return false;
  build.points -= node.cost;
  build.learned.push(node.id);
  if (node.kind === 'skill' && build.skills.length < 4) build.skills.push(node.skill!);
  if (node.kind === 'ultimate' && !build.ultimate) build.ultimate = node.skill!;
  return true;
}
export function offers(seed: number, floor: number, level: number) {
  const random = createSeededRng(floorSeed(seed, floor * 65536 + level));
  const choices = Object.keys(ATTRIBUTES) as Attribute[];
  for (let i = choices.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [choices[i], choices[j]] = [choices[j]!, choices[i]!];
  }
  return choices.slice(0, 3);
}
export function loot(seed: number, floor: number, salt: number, special = false) {
  const random = createSeededRng(floorSeed(seed ^ salt, floor));
  const slots = Object.keys(SLOTS) as Slot[];
  if (special) return `relic.special.${Math.floor(random() * 8)}.${Math.min(6, Math.floor(floor / 20))}`;
  return `${slots[Math.floor(random() * slots.length)]}.${Math.min(12, Math.floor(floor / 7 + random() * 3))}`;
}

export function castTicks(skill:Skill, build:Build, stats=powerOf(build)){
  return Math.max(skill.duration,Math.round(skill.cooldown*(1-stats.haste)*(build.meal===2?.90:1)));
}
export function castValue(skill:Skill,build:Build,stats=powerOf(build)){
  if(skill.shape==='heal'||skill.shape==='shield')return Math.round(stats.hp*skill.power);
  const evolved=build.learned.some(id=>RUNES[id]?.kind==='evolve' && RUNES[id]?.skill===skill.id);
  const meal=build.meal===null?undefined:RECIPES[build.meal];
  return stats.attack*skill.power*(skill.element==='neutral'?1:stats.elementPower)*
    (meal?.element===skill.element||meal?.element==='all'?1.17:1)*(evolved?1.42:1);
}
export function technique(skill:Skill, build:Build){
  const stats=powerOf(build);
  const value=Math.round(castValue(skill,build,stats));
  const main=skill.shape==='heal'?'Hồi tối đa '+value+' HP':skill.shape==='shield'?'Khiên '+value+' HP trong 3,5 giây':
    value+' sát thương cơ bản trước hiệu ứng';
  const fusion=build.secondary && REACTIONS.find(rule=>rule.pair.some(id=>id===build.primary)&&rule.pair.some(id=>id===build.secondary));
  const advice={line:'Căn cùng độ cao với địch.',area:'Áp sát nhóm quái.',bolt:'Bắn theo hướng đang nhìn.',dash:'Lướt xuyên qua địch.',
    heal:'Dùng khi đã mất HP.',shield:'Dùng trước lúc quái đánh trúng.',chain:'Đánh khi quái đứng sát nhau.',field:'Dụ địch vào vùng phép.'};
  return main+' · '+skill.mana+' Mana · Hồi '+(castTicks(skill,build,stats)/60).toFixed(1)+' giây. '+advice[skill.shape]+
    (fusion&&skill.shape!=='heal'&&skill.shape!=='shield'?' Đánh cùng mục tiêu bằng hai hệ trong 3 giây để kích hoạt '+fusion.name+'.':'');
}
