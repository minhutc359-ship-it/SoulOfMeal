import { isCount, isRecord } from '../core/contracts.ts';
import type { JsonObject } from '../core/contracts.ts';
import { addItems, spendItems } from '../core/inventory.ts';
import { RewardService } from '../core/rewards.ts';
import type { RewardLine, Save, SaveStore } from '../core/save.ts';

import { CHAPTERS, STORY_REGIONS, STORY_STEPS } from './story-content.ts';
import type { StoryRegion, StoryStep } from './story-content.ts';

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
    if (stage(draft) !== 'recovered' || !spendItems(draft, { [HERB]: 2 })) return { changed: false, value: false };
    addItems(draft, { [MEAL]: 1 });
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

export function storyProgress(save: Save) {
  const value = save.quest.v4Story;
  if (!isRecord(value) || !isCount(value.completed) || value.completed > STORY_REGIONS.length ||
      !STORY_STEPS.some(step => step === value.step)) return { completed: 0, step: 'meet' as StoryStep };
  return { completed: value.completed, step: value.step as StoryStep };
}

export function storyStep(save: Save, region: StoryRegion): StoryStep | 'locked' | 'complete' {
  const index = STORY_REGIONS.indexOf(region);
  const story = storyProgress(save);
  if (stage(save) !== 'completed' || index > story.completed) return 'locked';
  return index < story.completed ? 'complete' : story.step;
}

export type TwilightChoice = 'invite' | 'help';

const nextStoryStep = { meet: 'search', search: 'help', help: 'clue', clue: 'puzzle' } as const;
type StoryCheckpoint = keyof typeof nextStoryStep | 'report';

export function storyAdvance(saves: SaveStore, region: StoryRegion, current: StoryCheckpoint, choice?: TwilightChoice) {
  return saves.transact(draft => {
    if (storyStep(draft, region) !== current) return { changed: false, value: false };
    const index = STORY_REGIONS.indexOf(region);
    if (region === 'eclipse' && current === 'report' && choice) draft.quest.v4TwilightChoice = choice;
    draft.quest.v4Story = current === 'report' ? { completed: index + 1, step: 'meet' }
      : { completed: index, step: nextStoryStep[current] };
    return { changed: true, value: true };
  });
}

export function forestTrailProgress(save: Save) {
  if (save.quest.v4ForestClue || ['recovered', 'cooked', 'completed'].includes(stage(save))) return 2;
  return save.quest.v4ForestTrail === 1 ? 1 : save.quest.v4ForestTrail === 2 ? 2 : 0;
}

export function advanceForestTrail(saves: SaveStore, current: 0 | 1) {
  return saves.transact(draft => {
    if (stage(draft) !== 'ready' || forestTrailProgress(draft) !== current) return { changed: false, value: false };
    draft.quest.v4ForestTrail = current + 1;
    return { changed: true, value: true };
  });
}

export function advanceCalderaDelivery(saves: SaveStore, next: 'carrying' | 'complete') {
  return saves.transact(draft => {
    const previous = draft.quest.v4CalderaDelivery;
    if (storyStep(draft, 'caldera') === 'locked' ||
        (next === 'carrying' ? previous !== undefined : previous !== 'carrying')) {
      return { changed: false, value: false };
    }
    draft.quest.v4CalderaDelivery = next;
    if (next === 'complete') draft.profile.gold += 12;
    return { changed: true, value: true };
  });
}

export function solveStory(saves: SaveStore, region: StoryRegion, sequence: readonly number[]) {
  const order = CHAPTERS[region].order;
  return saves.transact(draft => {
    if (storyStep(draft, region) !== 'puzzle' || sequence.length !== order.length ||
        !order.every((value, index) => sequence[index] === value)) {
      return { changed: false, value: false };
    }
    draft.quest.v4Story = { completed: STORY_REGIONS.indexOf(region), step: 'battle' };
    return { changed: true, value: true };
  });
}

export const storyRewardId = (region: StoryRegion) => `story-${region}`;

function storyRewards(region: StoryRegion, outcome: Readonly<JsonObject>, draft: Save): RewardLine[] {
  if (outcome.result !== 'won' || storyStep(draft, region) !== 'battle') return [];
  const index = STORY_REGIONS.indexOf(region);
  draft.quest.v4Story = { completed: index, step: 'report' };
  return [{ kind: 'gold', amount: 60 + index * 10 }, { kind: 'experience', amount: 80 + index * 15 },
    { kind: 'essence', amount: 3 + Math.floor(index / 2) }];
}

export function adventureRewards(saves: SaveStore) {
  return new RewardService(saves, new Map<string, (outcome: Readonly<JsonObject>, draft: Save) => readonly RewardLine[]>([
    [TRIAL_REWARD, () => []],
    [FOREST_REWARD, forestRewards],
    ...STORY_REGIONS.map(region => [storyRewardId(region),
      (outcome: Readonly<JsonObject>, draft: Save) => storyRewards(region, outcome, draft)] as const),
  ]));
}

export function getSave(saves: SaveStore): Save {
  const current = saves.inspect();
  if (!('save' in current) || current.kind === 'legacy') throw new Error('Missing V4 profile');
  return current.save;
}
