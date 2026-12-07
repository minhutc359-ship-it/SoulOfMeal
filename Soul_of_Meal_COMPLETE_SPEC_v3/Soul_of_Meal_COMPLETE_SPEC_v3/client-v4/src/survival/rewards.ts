import { isCount, isRecord } from '../core/contracts.ts';
import type { JsonObject } from '../core/contracts.ts';
import { RewardService } from '../core/rewards.ts';
import type { RewardLine, Save, SaveStore } from '../core/save.ts';
import { isSpirit } from '../adventure/content.ts';
import type { SpiritId } from '../adventure/content.ts';
import { stage } from '../adventure/progress.ts';
import { SURVIVAL_TICKS } from './content.ts';

export const SURVIVAL_REWARD = 'survival';
const DAILY_CAP = 3;

export function survivalDaily(save: Save, today: number) {
  const previous = save.modes.survivalDaily;
  const day = isRecord(previous) && isCount(previous.day) ? Math.max(previous.day, today) : today;
  const count = isRecord(previous) && previous.day === day && isCount(previous.count) ? previous.count : 0;
  return { day, count, remaining: Math.max(0, DAILY_CAP - count) };
}

export function survivalBest(save: Save) {
  const value = save.modes.survivalBest;
  return isRecord(value) && isCount(value.score) && isSpiritId(value.fighter)
    ? { score: value.score, fighter: value.fighter } : undefined;
}

function isSpiritId(value: unknown): value is SpiritId {
  return typeof value === 'string' && isSpirit(value);
}

function pay(outcome: Readonly<JsonObject>, draft: Save): RewardLine[] {
  if (stage(draft) !== 'completed' || !isCount(outcome.day) || !isCount(outcome.score) ||
      !isCount(outcome.ticks) || outcome.ticks > SURVIVAL_TICKS || !isSpiritId(outcome.fighter) ||
      (outcome.result !== 'won' && outcome.result !== 'lost' && outcome.result !== 'boss-escaped')) return [];

  const win = outcome.result === 'won';
  if ((win && (outcome.ticks !== SURVIVAL_TICKS || outcome.bossDefeated !== true)) ||
      (outcome.result === 'boss-escaped' && (outcome.ticks !== SURVIVAL_TICKS || outcome.bossDefeated !== false))) return [];
  if (outcome.score > (survivalBest(draft)?.score ?? 0)) {
    draft.modes.survivalBest = { score: outcome.score, fighter: outcome.fighter };
  }
  const daily = survivalDaily(draft, outcome.day);
  if (outcome.ticks < 60 * 30 || !daily.remaining) return [];
  const gold = Math.min(30, 4 + Math.floor(outcome.score / 100)) + (win ? 24 : 0);
  draft.modes.survivalDaily = { day: daily.day, count: daily.count + 1 };
  return [{ kind: 'gold', amount: gold }, { kind: 'experience', amount: gold * 2 + (win ? 2 : 0) }];
}

export function survivalRewards(saves: SaveStore) {
  return new RewardService(saves, new Map([[SURVIVAL_REWARD, pay]]));
}
