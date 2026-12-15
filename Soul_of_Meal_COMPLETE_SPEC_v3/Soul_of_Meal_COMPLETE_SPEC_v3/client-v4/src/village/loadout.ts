import { VILLAGE_VALUES } from './supper.ts';
import type { Save } from '../core/save.ts';
import type { CombatLoadout } from '../adventure/combat.ts';
import { EQUIPMENT, RECIPES } from './content.ts';
import { readVillage } from './state.ts';

export function takeCombatLoadout(save: Save, party: readonly string[]): CombatLoadout {
  if (save.modes.villageEconomy === undefined) return {};
  const village = readVillage(save, 0);
  const lineup: CombatLoadout = {};
  for (const id of party) {
    const value = { hp: 0, attack: 0, defense: 0, energy: 0, rank: village.ranks[id] ?? 1 };
    for (const item of village.gear) {
      if (item.owner === id) {
        const gear = EQUIPMENT[item.id];
        value[gear.effect] += gear.power;
      }
    }
    if (id === party[0] && village.buff) {
      const { recipe, quality } = village.buff;
      const bonus = RECIPES[recipe].bonus;
      value[bonus] += VILLAGE_VALUES[bonus] * (quality + 1);
      village.buff = null;
    }
    if (value.rank !== 1 || value.hp || value.attack || value.defense || value.energy) lineup[id] = value;
  }
  return lineup;
}
