import { isCount, isId, isRecord } from '../core/contracts.ts';
import type { Save } from '../core/save.ts';
import { CROPS, EQUIPMENT, FISH, GUESTS, MAX_RANK, PONDS, RECIPES } from './content.ts';
import type { Crop, Fish, GearId, Guest, Pond, Quality, RecipeId } from './content.ts';

export const MAX_OFFLINE_MS = 8 * 60 * 60 * 1000;

export type Plot = { id: string; crop: Crop; waterAt: number | null; readyAt: number | null; worker: string | null };
export type CookOrder = { id: string; recipe: RecipeId; seed: number };
export type FishOrder = { id: string; pond: Pond; seed: number; bait: boolean };
export type RestaurantOrder = {
  guest: Guest; recipe: RecipeId; readyAt: number; deadline: number;
  status: 'waiting' | 'blocked' | 'served' | 'expired' | 'cancelled'; payout: number;
};
export type RestaurantStaff = { cook: string | null; server: string | null };
export type Restaurant = { pausedAt?:number; manual?:boolean; id: string; menu: RecipeId[]; staff: RestaurantStaff; open: boolean; orders: RestaurantOrder[] };
export type Gear = { id: GearId; owner: string | null };
export type Village = {
  version: 1;
  clock: { wall: number; time: number };
  plots: (Plot | null)[];
  cooking: CookOrder | null;
  fishing: FishOrder | null;
  lastMeal: { id: string; recipe: RecipeId; quality: Quality } | null;
  lastCatch: { id: string; fish: Fish | null } | null;
  caught: Partial<Record<Fish, number>>;
  restaurant: Restaurant | null;
  gear: Gear[];
  ranks: Record<string, number>;
  buff: { recipe: RecipeId; quality: Quality } | null;
};

const owns = (table: object, key: unknown): key is string => typeof key === 'string' && Object.hasOwn(table, key);
const isQuality = (value: unknown): value is Quality => value === 0 || value === 1 || value === 2;
const timeOrNull = (value: unknown) => value === null || isCount(value);

function isVillage(raw: unknown): raw is Village {
  if (!isRecord(raw) || raw.version !== 1 || !isRecord(raw.clock) ||
      !isCount(raw.clock.wall) || !isCount(raw.clock.time)) return false;
  return Array.isArray(raw.plots) && raw.plots.length === 6 && raw.plots.every(plot => plot === null ||
      (isRecord(plot) && isId(plot.id) && owns(CROPS, plot.crop) && timeOrNull(plot.waterAt) &&
        timeOrNull(plot.readyAt) && (plot.worker === null || isId(plot.worker)))) &&
    (raw.cooking === null || (isRecord(raw.cooking) && isId(raw.cooking.id) &&
      owns(RECIPES, raw.cooking.recipe) && isCount(raw.cooking.seed))) &&
    (raw.fishing === null || (isRecord(raw.fishing) && isId(raw.fishing.id) &&
      owns(PONDS, raw.fishing.pond) && isCount(raw.fishing.seed) && typeof raw.fishing.bait === 'boolean')) &&
    (raw.lastMeal === null || (isRecord(raw.lastMeal) && isId(raw.lastMeal.id) &&
      owns(RECIPES, raw.lastMeal.recipe) && isQuality(raw.lastMeal.quality))) &&
    (raw.lastCatch === null || (isRecord(raw.lastCatch) && isId(raw.lastCatch.id) &&
      (raw.lastCatch.fish === null || owns(FISH, raw.lastCatch.fish)))) &&
    (raw.buff === null || (isRecord(raw.buff) && owns(RECIPES, raw.buff.recipe) && isQuality(raw.buff.quality))) &&
    isRecord(raw.caught) && Object.entries(raw.caught).every(([id, n]) => owns(FISH, id) && isCount(n)) &&
    (raw.restaurant === null || isRestaurant(raw.restaurant)) &&
    Array.isArray(raw.gear) && raw.gear.every(gear => isRecord(gear) && owns(EQUIPMENT, gear.id) &&
      (gear.owner === null || isId(gear.owner))) &&
    isRecord(raw.ranks) && Object.entries(raw.ranks).every(([id, rank]) => isId(id) && isCount(rank) && rank > 0 && rank <= MAX_RANK);
}

function isRestaurant(raw: unknown): boolean {
  return isRecord(raw) && isId(raw.id) && (raw.pausedAt===undefined || raw.manual===true && isCount(raw.pausedAt)) && (raw.manual===undefined || typeof raw.manual==='boolean') && typeof raw.open === 'boolean' &&
    Array.isArray(raw.menu) && raw.menu.length >= 1 && raw.menu.length <= 3 && raw.menu.every(id => owns(RECIPES, id)) &&
    isRecord(raw.staff) && [raw.staff.cook, raw.staff.server].every(value => value === null || isId(value)) &&
    (raw.staff.cook === null || raw.staff.cook !== raw.staff.server) &&
    Array.isArray(raw.orders) && raw.orders.length === 3 && raw.orders.every(order =>
      isRecord(order) && owns(GUESTS, order.guest) && owns(RECIPES, order.recipe) &&
      isCount(order.readyAt) && isCount(order.deadline) && isCount(order.payout) &&
      ['waiting', 'blocked', 'served', 'expired', 'cancelled'].includes(String(order.status)));
}

export function readVillage(save: Save, now: number): Village {
  const stored: unknown = save.modes.villageEconomy;
  if (stored !== undefined) {
    if (!isVillage(stored)) throw new Error('Dữ liệu sinh hoạt làng cần được khôi phục.');
    return stored;
  }
  return { version: 1, clock: { wall: now, time: 0 }, plots: Array.from({ length: 6 }, () => null),
    cooking: null, fishing: null, lastMeal: null, lastCatch: null, caught: {}, restaurant: null, gear: [], ranks: {}, buff: null };
}

export function villageTime(village: Village, now: number) {
  const elapsed = Math.max(0, now - village.clock.wall);
  return {
    time: village.clock.time + Math.min(MAX_OFFLINE_MS, elapsed),
    rollback: now < village.clock.wall,
    capped: elapsed > MAX_OFFLINE_MS,
  };
}

export function busyWorkers(village: Village) {
  const workers = new Set(village.plots.flatMap(plot => plot?.worker ? [plot.worker] : []));
  if (village.restaurant?.open) {
    for (const staff of Object.values(village.restaurant.staff)) if (staff) workers.add(staff);
  }
  return workers;
}
