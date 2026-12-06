import type { JsonObject } from '../core/contracts.ts';
import { RewardService } from '../core/rewards.ts';
import type { RewardLine, Save, SaveStore } from '../core/save.ts';

export const QUEST = 'forestMemory';
export const HERB = 'forest_herb';
export const MEAL = 'herb_broth';
export const TRIAL_REWARD = 'arena-practice';
export const FOREST_REWARD = 'forest-clear';

const stages = ['new', 'briefed', 'ready', 'recovered', 'cooked', 'completed'] as const;
export type Stage = typeof stages[number];

export function stage(save: Save): Stage {
  const value = save.quest[QUEST];
  return stages.find(item => item === value) ?? 'new';
}

export function advanceQuest(saves: SaveStore, from: Stage, to: Stage) {
  return saves.transact(draft => {
    if (stage(draft) !== from || stages.indexOf(to) !== stages.indexOf(from) + 1 ||
        (to !== 'briefed' && to !== 'ready' && to !== 'completed')) {
      return { changed: false, value: false };
    }
    draft.quest[QUEST] = to;
    if (to === 'completed') {
      draft.quest.diepNhiBond = 1;
      if (!draft.collection.includes('chr_goicuon_diepnhi')) draft.collection.push('chr_goicuon_diepnhi');
    }
    return { changed: true, value: true };
  });
}

export function cookMemory(saves: SaveStore) {
  return saves.transact(draft => {
    const herbs = draft.inventory.stacks[HERB] ?? 0;
    if (stage(draft) !== 'recovered' || herbs < 2) return { changed: false, value: false };
    if (herbs === 2) delete draft.inventory.stacks[HERB];
    else draft.inventory.stacks[HERB] = herbs - 2;
    draft.inventory.stacks[MEAL] = (draft.inventory.stacks[MEAL] ?? 0) + 1;
    draft.quest[QUEST] = 'cooked';
    return { changed: true, value: true };
  });
}

function forestRewards(outcome: Readonly<JsonObject>, draft: Save): RewardLine[] {
  if (outcome.result !== 'won' || stage(draft) === 'new' || stage(draft) === 'briefed') return [];
  if (stage(draft) === 'ready') {
    draft.quest[QUEST] = 'recovered';
    draft.quest.herbBrothRecipe = true;
    return [{ kind: 'gold', amount: 100 }, { kind: 'experience', amount: 120 },
      { kind: 'essence', amount: 5 }, { kind: 'item', id: HERB, amount: 2 }];
  }
  return [{ kind: 'gold', amount: 20 }, { kind: 'experience', amount: 30 }, { kind: 'item', id: HERB, amount: 2 }];
}

export function adventureRewards(saves: SaveStore) {
  return new RewardService(saves, new Map<string, (outcome: Readonly<JsonObject>, draft: Save) => readonly RewardLine[]>([
    [TRIAL_REWARD, () => []],
    [FOREST_REWARD, forestRewards],
  ]));
}

export function getSave(saves: SaveStore): Save {
  const current = saves.inspect();
  if (!('save' in current) || current.kind === 'legacy') throw new Error('Missing V4 profile');
  return current.save;
}
