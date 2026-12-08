import roster from '../../../client/src/modes/metaCatalog.json' with { type: 'json' };
import type { StoryRegion } from './story-content.ts';

export type Point = { x: number; y: number };
export type Shape = 'cone' | 'circle' | 'line' | 'projectile';
export type Element = 'fire' | 'water' | 'wood' | 'light' | 'shadow';
export type Action = 'attack' | 'heavy' | 'skill1' | 'skill2' | 'ultimate' | 'dash' | 'parry';
export type Status = 'burn' | 'wet' | 'root' | 'shield' | 'curse';

export interface Ability {
  readonly label: string;
  readonly windup: number;
  readonly active: number;
  readonly recovery: number;
  readonly hits: readonly number[];
  readonly range: number;
  readonly shape: Shape;
  readonly power: number;
  readonly fx: string;
  readonly cooldown?: number;
  readonly stamina?: number;
  readonly energy?: number;
  readonly status?: Status;
  readonly heal?: number;
}

const basics: readonly Ability[] = [
  { label: 'Chém', windup: 5, active: 2, recovery: 6, hits: [5], range: 46, shape: 'cone', power: 10000, fx: 'melee/sword-slash' },
  { label: 'Liên trảm', windup: 5, active: 2, recovery: 7, hits: [5], range: 52, shape: 'cone', power: 12000, fx: 'melee/double-slash' },
  { label: 'Kết trảm', windup: 8, active: 3, recovery: 10, hits: [8], range: 60, shape: 'cone', power: 16500, fx: 'melee/heavy-cleave' },
];

export const HEAVY: Ability = { label: 'Đánh mạnh', windup: 12, active: 3, recovery: 12, hits: [12],
  stamina: 15, range: 60, shape: 'cone', power: 20500, fx: 'impacts/ground-slam' };

const skill = (label: string, fx: string, shape: Shape, range: number, power: number,
  tuning: Partial<Ability> = {}): Ability => ({
  label, fx, shape, range, power, windup: 8, active: 3, recovery: 12, hits: [8], cooldown: 90, ...tuning,
});

const ultimate = (label: string, fx: string, shape: Shape, range: number, power: number,
  tuning: Partial<Ability> = {}): Ability => skill(label, fx, shape, range, power, {
  windup: 14, active: 32, recovery: 26, hits: [24, 36, 46], energy: 100, ...tuning,
});

interface Spirit {
  readonly name: string;
  readonly element: Element;
  readonly maxHp: number;
  readonly attack: number;
  readonly defense: number;
  readonly speed: number;
  readonly basics: readonly Ability[];
  readonly skill1: Ability;
  readonly skill2: Ability;
  readonly ultimate: Ability;
}

const ranged: readonly Ability[] = basics.map((ability, index) => ({
  ...ability, shape: 'projectile', range: 126 + index * 14, power: ability.power - 1500, fx: 'projectiles/magic-missile',
}));

const starters = {
  chr_bunbo_holinh: {
    name: 'Bún Bò Hỏa Linh', element: 'fire', maxHp: 170, attack: 29, defense: 22, speed: 104, basics,
    skill1: skill('Hỏa Đao Trảm', 'fire/fireball', 'projectile', 186, 19000, { status: 'burn' }),
    skill2: skill('Hỏa Luân', 'fire/fire-ring', 'circle', 69, 17000, {
      windup: 10, recovery: 15, cooldown: 150, hits: [10], status: 'burn',
    }),
    ultimate: ultimate('Hỏa Long Phá Thiên', 'fire/flame-pillar', 'circle', 92, 17200, { status: 'burn' }),
  },
  chr_pho_lamvu: {
    name: 'Phở Lam Vũ', element: 'water', maxHp: 130, attack: 30, defense: 13, speed: 102, basics: ranged,
    skill1: skill('Lam Giang', 'water/water-jet', 'line', 160, 17500, { status: 'wet' }),
    skill2: skill('Thủy Ngục', 'water/whirlpool', 'circle', 80, 18800, { status: 'root', cooldown: 150 }),
    ultimate: ultimate('Thiên Hà', 'water/wave-crash', 'line', 174, 16000, { status: 'wet' }),
  },
  chr_goicuon_diepnhi: {
    name: 'Gỏi Cuốn Diệp Nhi', element: 'wood', maxHp: 145, attack: 22, defense: 17, speed: 113, basics: ranged,
    skill1: skill('Mộc Trói', 'nature/root-snare', 'line', 110, 15500, { status: 'root' }),
    skill2: skill('Hồi Sinh Hoa', 'nature/healing-bloom', 'circle', 60, 5000, { heal: 30, cooldown: 150 }),
    ultimate: ultimate('Vạn Mộc', 'nature/leaf-storm', 'circle', 94, 13000, { status: 'root', heal: 8 }),
  },
  chr_banhbao_bachngoc: {
    name: 'Bánh Bao Bạch Ngọc', element: 'light', maxHp: 220, attack: 20, defense: 39, speed: 92, basics,
    skill1: skill('Thánh Khiên', 'holy/divine-shield', 'circle', 52, 9500, { status: 'shield' }),
    skill2: skill('Chấn Địa', 'melee/hammer-smash', 'circle', 79, 21500, { cooldown: 150 }),
    ultimate: ultimate('Quang Minh', 'holy/holy-pillar', 'circle', 104, 12500, { status: 'shield' }),
  },
  chr_caphe_davu: {
    name: 'Cà Phê Dạ Vũ', element: 'shadow', maxHp: 145, attack: 33, defense: 15, speed: 125, basics,
    skill1: skill('Dạ Ảnh', 'moves/dash-strike', 'line', 108, 17400, { status: 'curse' }),
    skill2: skill('Hút Hồn', 'shadow/life-steal', 'cone', 69, 19000, { heal: 18, cooldown: 150 }),
    ultimate: ultimate('Vực Đêm', 'shadow/black-hole', 'circle', 90, 17300, { status: 'curse' }),
  },
} satisfies Record<string, Spirit>;

export type Starter = keyof typeof starters;
type RosterNumber = '002' | '003' | '004' | '005' | '006' | '007' | '008' | '009' | '010' | '011' | '012'
  | '013' | '016' | '017' | '019' | '020' | '022' | '023' | '024';
export type SpiritId = Starter | `chr_som_${RosterNumber}`;
const archetype: Record<Element, Starter> = { fire: 'chr_bunbo_holinh', water: 'chr_pho_lamvu', wood: 'chr_goicuon_diepnhi',
  light: 'chr_banhbao_bachngoc', shadow: 'chr_caphe_davu' };
export const SPIRITS = { ...starters } as Record<SpiritId, Spirit>;
for (const spirit of roster.characters) {
  if (Object.hasOwn(starters, spirit.id)) continue;
  const base = starters[archetype[spirit.element as Element]];
  const stats = spirit.role === 'guardian' ? { maxHp: base.maxHp + 22, defense: base.defense + 5, speed: base.speed - 4 }
    : spirit.role === 'assassin' || spirit.role === 'fighter' ? { attack: base.attack + 3, speed: base.speed + 3 } : {};
  SPIRITS[spirit.id as SpiritId] = { ...base, ...stats, name: spirit.name, basics:
    ['mage', 'ranged', 'support', 'controller', 'healer'].includes(spirit.role) ? ranged : basics };
}
export type EnemyKind = 'mushroom' | 'pepper' | 'boss';

export function isSpirit(id: string): id is SpiritId { return Object.hasOwn(SPIRITS, id); }

export const ENEMIES = {
  mushroom: { name: 'Nấm Lạc Vị', hp: 56, defense: 7, attack: 11, speed: 63, range: 35, size: 11 },
  pepper: { name: 'Tiêu Tinh', hp: 49, defense: 4, attack: 12, speed: 57, range: 132, size: 10 },
  boss: { name: 'Nấm Vương', hp: 245, defense: 15, attack: 19, speed: 70, range: 72, size: 19 },
} as const;

export const FIELD = { w: 480, h: 270, x1: 18, x2: 462, y1: 72, y2: 251 };
export const OBSTACLES = [{ x: 185, y: 170, w: 31, h: 20 }, { x: 320, y: 89, w: 27, h: 19 }];
export const ADVENTURE_RULES = 2;
export const TIME_LIMIT = 30 * 180;

export const ENCOUNTERS = {
  challenge: [[{ kind: 'boss', x: 359, y: 151 }]],
  training: [[{ kind: 'mushroom', x: 329, y: 155 }], [{ kind: 'pepper', x: 338, y: 180 }]],
  forest: [[{ kind: 'mushroom', x: 325, y: 155 }, { kind: 'pepper', x: 361, y: 200 }],
    [{ kind: 'boss', x: 361, y: 153 }]],
  caldera: [[{ kind: 'pepper', x: 329, y: 153 }], [{ kind: 'boss', x: 356, y: 155 }]],
  river: [[{ kind: 'mushroom', x: 320, y: 139 }, { kind: 'pepper', x: 363, y: 209 }], [{ kind: 'boss', x: 350, y: 151 }]],
  snow: [[{ kind: 'mushroom', x: 282, y: 150 }, { kind: 'mushroom', x: 347, y: 205 }], [{ kind: 'boss', x: 358, y: 187 }]],
  storm: [[{ kind: 'pepper', x: 290, y: 134 }, { kind: 'pepper', x: 369, y: 203 }], [{ kind: 'boss', x: 351, y: 160 }]],
  eclipse: [[{ kind: 'mushroom', x: 305, y: 137 }, { kind: 'pepper', x: 366, y: 206 }], [{ kind: 'boss', x: 360, y: 181 }]],
  ruins: [[{ kind: 'pepper', x: 328, y: 149 }, { kind: 'mushroom', x: 357, y: 203 }], [{ kind: 'boss', x: 359, y: 151 }]],
} satisfies Record<StoryRegion | 'training' | 'forest' | 'challenge', { kind: EnemyKind; x: number; y: number }[][]>;

export type Encounter = keyof typeof ENCOUNTERS;
