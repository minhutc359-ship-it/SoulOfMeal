import type { Stacks } from '../core/inventory.ts';

export const CROPS = {
  scallion: { name: 'Hành lá', icon: '🌱', maturity: 20_000, cost: 4 },
  ginger: { name: 'Gừng', icon: '🫚', maturity: 35_000, cost: 6 },
  shiitake: { name: 'Nấm hương', icon: '🍄', maturity: 48_000, cost: 7 },
  lotus: { name: 'Hạt sen', icon: '🪷', maturity: 60_000, cost: 9 },
  red_rice: { name: 'Gạo đỏ', icon: '🌾', maturity: 36_000, cost: 6 },
} as const;
export type Crop = keyof typeof CROPS;

export const FISH = {
  river_carp: { name: 'Cá chép', icon: '🐟', rarity: 'common', fight: 1 },
  river_loach: { name: 'Cá chạch', icon: '🐟', rarity: 'common', fight: 1.15 },
  rock_perch: { name: 'Cá rô đá', icon: '🐠', rarity: 'common', fight: 1.25 },
  river_prawn: { name: 'Tôm suối', icon: '🦐', rarity: 'rare', fight: 1.4 },
  moon_koi: { name: 'Cá nguyệt', icon: '🐠', rarity: 'rare', fight: 1.55 },
} as const;
export type Fish = keyof typeof FISH;

export const PONDS = {
  river: { name: 'Bến sông Lam', fish: ['river_carp', 'river_loach', 'rock_perch'] },
  spring: { name: 'Suối Diệp', fish: ['rock_perch', 'river_prawn', 'moon_koi'] },
} as const satisfies Record<string, { name: string; fish: readonly Fish[] }>;
export type Pond = keyof typeof PONDS;

export const SEASONINGS = ['Muối', 'Gừng', 'Hành', 'Mè'] as const;
export const QUALITY = ['Vừa chín', 'Thơm ngon', 'Tuyệt phẩm'] as const;
export type Quality = 0 | 1 | 2;
export type Bonus = { hp: number; attack: number; defense: number; energy: number };

type Recipe = { name: string; icon: string; ingredients: Stacks; sale: number; bonus: keyof Bonus; advanced?: boolean };

export const RECIPES = {
  herb_broth: { name: 'Canh thảo mộc', icon: '🍲', ingredients: { forest_herb: 2 }, sale: 13, bonus: 'hp', advanced: true },
  ginger_rice: { name: 'Cơm gừng', icon: '🍚', ingredients: { red_rice: 1, ginger: 1 }, sale: 15, bonus: 'energy' },
  mushroom_soup: { name: 'Canh nấm hành', icon: '🥣', ingredients: { shiitake: 1, scallion: 1 }, sale: 16, bonus: 'defense' },
  lotus_porridge: { name: 'Cháo hạt sen', icon: '🥣', ingredients: { lotus: 1, red_rice: 1 }, sale: 19, bonus: 'hp' },
  river_grill: { name: 'Cá rô nướng gừng', icon: '🍢', ingredients: { rock_perch: 1, ginger: 1 }, sale: 23, bonus: 'attack' },
  carp_soup: { name: 'Canh chép hành', icon: '🍲', ingredients: { river_carp: 1, scallion: 1 }, sale: 18, bonus:'hp' },
  loach_rice: { name: 'Cơm chạch', icon: '🍚', ingredients: { river_loach: 1, red_rice: 1 }, sale: 21, bonus:'defense' },
  prawn_grill: { name: 'Tôm rang gừng', icon: '🦐', ingredients: { river_prawn: 1, ginger: 1 }, sale: 27, bonus:'attack' },
  moon_broth: { name: 'Canh nguyệt sen', icon: '🍲', ingredients: { moon_koi: 1, lotus: 1 }, sale: 32, bonus:'energy' },
} satisfies Record<RecipeId, Recipe> as Record<RecipeId, Recipe>;
export type RecipeId = 'herb_broth' | 'ginger_rice' | 'mushroom_soup' | 'lotus_porridge' | 'river_grill' | 'carp_soup' | 'loach_rice' | 'prawn_grill' | 'moon_broth';

export const EQUIPMENT = {
  spice_blade: { name: 'Dao gia vị', slot: 'weapon', cost: 35, essence: 2, effect: 'attack', power: 6 },
  jade_apron: { name: 'Tạp dề ngọc', slot: 'accessory', cost: 30, essence: 2, effect: 'defense', power: 9 },
  lotus_charm: { name: 'Bùa hạt sen', slot: 'charm', cost: 40, essence: 3, effect: 'hp', power: 22 },
} as const;
export type GearId = keyof typeof EQUIPMENT;

export const GUESTS = {
  trader: { name: 'Thương nhân', wait: 45_000, tip: 2 },
  traveler: { name: 'Lữ khách', wait: 60_000, tip: 3 },
  farmer: { name: 'Nhà vườn', wait: 75_000, tip: 1 },
} as const;
export type Guest = keyof typeof GUESTS;

export const mealId = (recipe: RecipeId, quality: Quality) => quality === 0 ? recipe : `${recipe}_q${quality}`;
export const MAX_RANK = 5;
export const rankCost = (rank: number) => ({ gold: 10 + 5 * rank, essence: rank + 1 });

const items: Record<string, { name: string; icon: string }> = {
  forest_herb: { name: 'Thảo mộc rừng', icon: '🌿' },
  ...CROPS,
  ...FISH,
};
for (const [id, recipe] of Object.entries(RECIPES)) {
  for (const quality of [0, 1, 2] as const) {
    items[mealId(id as RecipeId, quality)] = { name: `${recipe.name} · ${QUALITY[quality]}`, icon: recipe.icon };
  }
}
export function itemName(id: string) { return Object.hasOwn(items, id) ? items[id]!.name : id; }
export function itemIcon(id: string) { return Object.hasOwn(items, id) ? items[id]!.icon : '◇'; }
