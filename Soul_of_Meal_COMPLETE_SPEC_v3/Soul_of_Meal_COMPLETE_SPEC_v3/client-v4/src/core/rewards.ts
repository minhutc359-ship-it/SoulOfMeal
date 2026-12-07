import { checksum, isCount, isId, isJsonObject } from './contracts.ts';
import type { JsonObject } from './contracts.ts';
import { applyRewardLines } from './inventory.ts';
import { CONTENT_VERSION, isPositiveCount, isRewardLine } from './save.ts';
import type { Receipt, RewardLine, Save, SaveStore } from './save.ts';

type RewardTable = (outcome: Readonly<JsonObject>, draft: Save) => readonly RewardLine[];
type AttemptStart = { id: string; modeId: string; seed: number; rulesVersion: number; rewardTableId: string };
type Claim = Pick<Receipt, 'attemptId' | 'outcomeHash' | 'rewardTableId' | 'rulesVersion'>;

export class RewardService {
  private readonly tables: ReadonlyMap<string, RewardTable>;

  private readonly saves: SaveStore;

  constructor(saves: SaveStore, tables: ReadonlyMap<string, RewardTable>) {
    this.saves = saves;
    this.tables = new Map(tables);
  }

  begin(input: AttemptStart): Promise<string>;
  begin<T>(input: AttemptStart, prepare: (draft: Save) => T): Promise<T>;
  begin<T>({ id, modeId, seed, rulesVersion, rewardTableId }: AttemptStart, prepare?: (draft: Save) => T) {
    if (!isId(id) || !isId(modeId) || !isCount(seed) || !isPositiveCount(rulesVersion) ||
        !isId(rewardTableId) || !this.tables.has(rewardTableId)) throw new Error('Invalid attempt');
    return this.saves.transact<T | string>(draft => {
      if (Object.hasOwn(draft.attempts, id)) throw new Error('Attempt already exists');
      draft.attempts[id] = { modeId, seed, rulesVersion, rewardTableId, contentVersion: CONTENT_VERSION, status: 'active' };
      return { changed: true, value: prepare ? prepare(draft) : id };
    });
  }

  finish(id: string, rulesVersion: number, outcome: JsonObject) {
    if (!isId(id) || !isJsonObject(outcome)) throw new Error('Invalid outcome');
    const snapshot = structuredClone(outcome);
    return this.saves.transact(draft => {
      const { changed, claim } = this.finishAttempt(draft, id, rulesVersion, snapshot);
      return { changed, value: claim.outcomeHash };
    });
  }

  finishAndGrant(id: string, rulesVersion: number, outcome: JsonObject) {
    if (!isId(id) || !isJsonObject(outcome)) throw new Error('Invalid outcome');
    const snapshot = structuredClone(outcome);
    return this.saves.transact(draft => {
      const { claim } = this.finishAttempt(draft, id, rulesVersion, snapshot);
      return this.claim(draft, claim);
    });
  }

  private finishAttempt(draft: Save, id: string, rulesVersion: number, outcome: JsonObject) {
    const attempt = draft.attempts[id];
    if (!attempt || attempt.rulesVersion !== rulesVersion) throw new Error('Unknown attempt or rules version');
    const outcomeHash = checksum(outcome);
    const claim = { attemptId: id, rewardTableId: attempt.rewardTableId, rulesVersion, outcomeHash };
    if (attempt.status === 'finished') {
      if (attempt.resultHash !== outcomeHash) throw new Error('Attempt already finished with a different outcome');
      return { changed: false, claim };
    }
    Object.assign(attempt, { status: 'finished', outcome, resultHash: outcomeHash });
    return { changed: true, claim };
  }

  abandon(id: string) {
    if (!isId(id)) throw new Error('Invalid attempt');
    return this.saves.transact(draft => {
      if (draft.attempts[id]?.status !== 'active') return { changed: false, value: false };
      delete draft.attempts[id];
      return { changed: true, value: true };
    });
  }

  grantReward(claim: Claim): Promise<Receipt> {
    if (!isId(claim.attemptId) || !isId(claim.rewardTableId)) throw new Error('Invalid receipt request');
    return this.saves.transact(draft => this.claim(draft, claim));
  }

  private claim(draft: Save, { attemptId, rewardTableId, rulesVersion, outcomeHash }: Claim) {
    const attempt = draft.attempts[attemptId];
    if (!attempt || attempt.status !== 'finished' || !attempt.outcome ||
        attempt.rulesVersion !== rulesVersion || attempt.rewardTableId !== rewardTableId ||
        attempt.resultHash !== outcomeHash) throw new Error('Reward does not match the finished attempt');
    const key = `${attemptId}:${rewardTableId}`;
    const existing = draft.ledger[key];
    if (existing) return { changed: false, value: existing };
    const table = this.tables.get(rewardTableId);
    if (!table) throw new Error('Reward table unavailable');
    const lines = structuredClone([...table(structuredClone(attempt.outcome), draft)]);
    if (!lines.every(isRewardLine)) throw new Error('Invalid reward table result');
    applyRewardLines(draft, lines);
    const receipt = { attemptId, rewardTableId, rulesVersion, outcomeHash, lines };
    draft.ledger[key] = receipt;
    return { changed: true, value: receipt };
  }
}
