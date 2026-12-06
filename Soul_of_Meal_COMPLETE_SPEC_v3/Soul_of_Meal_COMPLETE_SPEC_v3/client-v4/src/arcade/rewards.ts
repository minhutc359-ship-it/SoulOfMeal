import { isCount, isRecord } from '../core/contracts.ts';
import type { JsonObject } from '../core/contracts.ts';
import { RewardService } from '../core/rewards.ts';
import type { RewardLine, Save, SaveStore } from '../core/save.ts';
import { HERB, stage } from '../adventure/progress.ts';

const DAILY_CAP = 3;
export type ArcadeMode = 'defense' | 'pinball';
export const ARCADE_RULES = 1;

export function localDay(date = new Date()) {
  return Math.floor(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86_400_000);
}

function payout(mode: ArcadeMode, result: Readonly<JsonObject>, draft: Save): readonly RewardLine[] {
  if (result.practice !== false || stage(draft) !== 'completed' || !isCount(result.day)) return [];
  const previous = draft.modes[`${mode}Daily`];
  const day = isRecord(previous) && isCount(previous.day) ? Math.max(previous.day, result.day) : result.day;
  const count = isRecord(previous) && previous.day === day && isCount(previous.count) ? previous.count : 0;
  if (count >= DAILY_CAP) return [];
  let lines: RewardLine[] = [];
  if (mode === 'pinball' && isCount(result.score) && result.score >= 1000) {
    lines = [{ kind: 'item', id: HERB, amount: result.score >= 6000 ? 3 : result.score >= 3000 ? 2 : 1 }];
  }
  if (mode === 'defense' && isCount(result.waves) && result.waves > 0 && result.waves <= 5) {
    lines = result.result === 'won' && result.waves === 5
      ? [{ kind: 'gold', amount: 30 }, { kind: 'experience', amount: 50 }, { kind: 'item', id: HERB, amount: 3 }]
      : [{ kind: 'gold', amount: Math.min(20, result.waves * 5) }];
  }
  if (lines.length) draft.modes[`${mode}Daily`] = { day, count: count + 1 };
  return lines;
}

export function arcadeRewards(saves: SaveStore) {
  return new RewardService(saves, new Map<ArcadeMode, (result: Readonly<JsonObject>, draft: Save) => readonly RewardLine[]>([
    ['defense', (result, draft) => payout('defense', result, draft)],
    ['pinball', (result, draft) => payout('pinball', result, draft)],
  ]));
}
