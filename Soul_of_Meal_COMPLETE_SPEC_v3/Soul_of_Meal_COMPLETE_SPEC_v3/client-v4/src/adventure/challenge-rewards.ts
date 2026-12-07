import { checksum, isCount, isId, isJsonObject, isRecord } from '../core/contracts.ts';
import type { JsonObject } from '../core/contracts.ts';
import { applyRewardLines } from '../core/inventory.ts';
import { RewardService } from '../core/rewards.ts';
import type { Receipt, RewardLine, Save, SaveStore } from '../core/save.ts';
import { CHALLENGE_LEVELS, CHALLENGE_RULES, challengeScore, challengeTicks, isChallenge } from './challenge-content.ts';
import type { Challenge } from './challenge-content.ts';
import { stage } from './progress.ts';

export const BOSS_REWARD = 'boss-challenge';
const FIRST_REWARD = 'boss-first-clear';
const REPEAT_DIVISORS = [1, 2, 4] as const;

const challengeKey = (choice: Challenge) => `${choice.boss}-${choice.difficulty}`;
const firstId = (choice: Challenge) => `boss-first-${challengeKey(choice)}`;

export function bossRecord(save: Save, choice: Challenge) {
  const records = save.modes.bossRecords;
  const record = isRecord(records) ? records[challengeKey(choice)] : undefined;
  return isRecord(record) && isCount(record.score) && isCount(record.ticks) && isCount(record.damage)
    ? { score: record.score, ticks: record.ticks, damage: record.damage } : undefined;
}

export function bossDaily(save: Save, day: number) {
  const previous = save.modes.bossDaily;
  const effectiveDay = isRecord(previous) && isCount(previous.day) ? Math.max(previous.day, day) : day;
  const count = isRecord(previous) && previous.day === effectiveDay && isCount(previous.count)
    ? previous.count : 0;
  return { day: effectiveDay, count, remaining: Math.max(0, REPEAT_DIVISORS.length - count) };
}

export function firstClearReceipt(save: Save, choice: Challenge, runId?: string) {
  const id = firstId(choice);
  if (runId && save.attempts[id]?.outcome?.sourceAttempt !== runId) return undefined;
  return save.ledger[`${id}:${FIRST_REWARD}`];
}

function grantFirstClear(draft: Save, choice: Challenge, sourceAttempt: string, seed: number, contentVersion: number) {
  if (firstClearReceipt(draft, choice)) return;
  const id = firstId(choice);
  const outcome = { sourceAttempt, ...choice };
  const outcomeHash = checksum(outcome);
  const lines: RewardLine[] = [
    { kind: 'gold', amount: CHALLENGE_LEVELS[choice.difficulty].gold * 2 },
    { kind: 'essence', amount: ({ normal: 4, veteran: 7, master: 10 })[choice.difficulty] },
  ];
  const receipt: Receipt = { attemptId: id, rewardTableId: FIRST_REWARD, rulesVersion: CHALLENGE_RULES, outcomeHash, lines };
  draft.attempts[id] = { modeId: 'challenge', seed, contentVersion, rulesVersion: CHALLENGE_RULES,
    rewardTableId: FIRST_REWARD, status: 'finished', outcome, resultHash: outcomeHash };
  applyRewardLines(draft, lines);
  draft.ledger[`${id}:${FIRST_REWARD}`] = receipt;
}

function payout(outcome: Readonly<JsonObject>, draft: Save): RewardLine[] {
  if (outcome.result !== 'won' || stage(draft) !== 'completed' || !isChallenge(outcome.choice) ||
      !isCount(outcome.day) || !isCount(outcome.ticks) || !isCount(outcome.damageTaken) ||
      !isId(outcome.runId) || outcome.ticks > challengeTicks(outcome.choice)) return [];
  const choice = outcome.choice;
  const source = draft.attempts[outcome.runId];
  if (!source || source.rewardTableId !== BOSS_REWARD || source.rulesVersion !== CHALLENGE_RULES ||
      source.status !== 'finished' || source.outcome?.runId !== outcome.runId) throw new Error('Unknown boss attempt');

  const score = challengeScore(choice, outcome.ticks, outcome.damageTaken);
  const previous = bossRecord(draft, choice);
  if (!previous || score > previous.score || (score === previous.score && outcome.ticks < previous.ticks)) {
    const records = draft.modes.bossRecords;
    draft.modes.bossRecords = { ...(isJsonObject(records) ? records : {}),
      [challengeKey(choice)]: { score, ticks: outcome.ticks, damage: outcome.damageTaken } };
  }
  // First clears and daily bounties have independent ledgers, but commit together.
  grantFirstClear(draft, choice, outcome.runId, source.seed, source.contentVersion);
  const daily = bossDaily(draft, outcome.day);
  const divisor = REPEAT_DIVISORS[daily.count];
  if (!divisor) return [];
  const gold = CHALLENGE_LEVELS[choice.difficulty].gold;
  draft.modes.bossDaily = { day: daily.day, count: daily.count + 1 };
  return [{ kind: 'gold', amount: Math.floor(gold / divisor) },
    { kind: 'experience', amount: Math.floor(gold * 2 / divisor) }];
}

export function bossRewards(saves: SaveStore) {
  return new RewardService(saves, new Map([[BOSS_REWARD, payout]]));
}
