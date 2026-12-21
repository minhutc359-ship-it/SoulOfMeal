import { checksum, isCount, isId, isJsonObject, isRecord } from './contracts.ts';
import type { JsonObject } from './contracts.ts';

export const LEGACY_KEY = 'soul-of-meal.save.v2';
export const OLDEST_GUEST_KEY = 'soul-of-meal.save.v1';
export const SAVE_KEY = 'soul-of-meal.save.v3';
export const RESTART_KEY = 'soul-of-meal.v4.restart';
export const BACKUP_KEY = 'soul-of-meal.save.v3.backup';
export const CONTENT_VERSION = 1;

const starters = [
  'chr_bunbo_holinh', 'chr_pho_lamvu', 'chr_goicuon_diepnhi', 'chr_banhbao_bachngoc', 'chr_caphe_davu',
];

export type RewardLine = { kind: 'gold' | 'essence' | 'experience'; amount: number }
  | { kind: 'item'; id: string; amount: number };

export interface Receipt {
  attemptId: string;
  rewardTableId: string;
  rulesVersion: number;
  outcomeHash: string;
  lines: RewardLine[];
}

export interface Attempt {
  modeId: string;
  seed: number;
  contentVersion: number;
  rulesVersion: number;
  status: 'active' | 'finished';
  outcome?: JsonObject;
  resultHash?: string;
  rewardTableId: string;
}

export interface Save {
  schemaVersion: 3;
  contentVersion: number;
  revision: number;
  profile: { name: string; level: number; gold: number; essence: number; experience: number };
  collection: string[];
  inventory: { stacks: Record<string, number>; gear: JsonObject; inbox?: Record<string, number> };
  quest: JsonObject;
  village: JsonObject;
  modes: JsonObject;
  attempts: Record<string, Attempt>;
  ledger: Record<string, Receipt>;
  settings: JsonObject;
  legacyArchive?: JsonObject;
}

export function createSave(): Save {
  return {
    schemaVersion: 3, contentVersion: CONTENT_VERSION, revision: 0,
    profile: { name: 'Người Kết Vị', level: 1, gold: 120, essence: 24, experience: 0 },
    collection: [...starters], inventory: { stacks: {}, gear: {} },
    quest: {}, village: { map: 'village' }, modes: {}, attempts: {}, ledger: {},
    settings: { music: 70, sfx: 80, ambience: 65, reducedMotion: false },
  };
}

export const isPositiveCount = (value: unknown): value is number => isCount(value) && value > 0;

export function isRewardLine(line: unknown): line is RewardLine {
  if (!isRecord(line) || !isPositiveCount(line.amount)) return false;
  return line.kind === 'item' ? isId(line.id)
    : line.kind === 'gold' || line.kind === 'essence' || line.kind === 'experience';
}

function isAttempt(attempt: unknown): attempt is Attempt {
  if (!isRecord(attempt) || !isId(attempt.modeId) || !isCount(attempt.seed) ||
      !isPositiveCount(attempt.contentVersion) || !isPositiveCount(attempt.rulesVersion) ||
      !isId(attempt.rewardTableId)) return false;
  return attempt.status === 'active' ? attempt.outcome === undefined && attempt.resultHash === undefined
    : attempt.status === 'finished' && isJsonObject(attempt.outcome) && attempt.resultHash === checksum(attempt.outcome);
}

function isReceipt(receipt: unknown, key: string, attempts: Record<string, Attempt>): boolean {
  if (!isRecord(receipt) || !isId(receipt.attemptId) || !isId(receipt.rewardTableId) ||
      key !== `${receipt.attemptId}:${receipt.rewardTableId}` ||
      !Array.isArray(receipt.lines) || !receipt.lines.every(isRewardLine)) return false;
  const attempt = attempts[receipt.attemptId];
  return attempt?.status === 'finished' && attempt.rewardTableId === receipt.rewardTableId &&
    attempt.rulesVersion === receipt.rulesVersion && attempt.resultHash === receipt.outcomeHash;
}

function validStacks(value: unknown) {
  return isRecord(value) && Object.entries(value).every(([id, count]) => isId(id) && isPositiveCount(count));
}

export function isSave(value: unknown): value is Save {
  if (!isJsonObject(value) || value.schemaVersion !== 3 || value.contentVersion !== CONTENT_VERSION ||
      !isCount(value.revision) || !isRecord(value.profile) ||
      typeof value.profile.name !== 'string' || !value.profile.name.trim() || !isPositiveCount(value.profile.level) ||
      !isCount(value.profile.gold) || !isCount(value.profile.essence) || !isCount(value.profile.experience) ||
      !Array.isArray(value.collection) || !value.collection.every(isId) ||
      new Set(value.collection).size !== value.collection.length ||
      !isRecord(value.inventory) || !isRecord(value.inventory.stacks) || !isJsonObject(value.inventory.gear) ||
      !validStacks(value.inventory.stacks) ||
      (value.inventory.inbox !== undefined && !validStacks(value.inventory.inbox)) ||
      ![value.quest, value.village, value.modes, value.settings].every(isJsonObject) ||
      (value.legacyArchive !== undefined && !isJsonObject(value.legacyArchive)) ||
      !isRecord(value.attempts) || !isRecord(value.ledger)) return false;
  const attempts = value.attempts;
  return Object.entries(attempts).every(([id, attempt]) => isId(id) && isAttempt(attempt)) &&
    Object.entries(value.ledger).every(([key, receipt]) => isReceipt(receipt, key, attempts as unknown as Record<string, Attempt>));
}

export function migrateLegacy(raw: string): Save {
  const legacy: unknown = JSON.parse(raw);
  if (!isJsonObject(legacy) || legacy.version !== 2) throw new Error('Invalid V3.2 save');
  const save = createSave();
  const { player, roster, adventure, settings } = legacy;
  if (isRecord(player)) {
    if (typeof player.name === 'string' && player.name.trim()) save.profile.name = player.name;
    if (isPositiveCount(player.level)) save.profile.level = player.level;
    for (const stat of ['gold', 'essence', 'experience'] as const) {
      if (isCount(player[stat])) save.profile[stat] = player[stat];
    }
  }
  if (Array.isArray(roster)) {
    const ids = roster.flatMap(member => isRecord(member) && isId(member.id) ? [member.id] : []);
    if (ids.length || roster.length === 0) save.collection = [...new Set(ids)];
  }
  if (isJsonObject(adventure)) {
    const fields = ['quest', 'chestOpened', 'forestCleared', 'forestClues', 'rewardClaims',
      'chapterTwo', 'chapterThree', 'finale', 'challengeRecords'] as const;
    for (const field of fields) if (Object.hasOwn(adventure, field)) save.quest[field] = adventure[field]!;
    if (isJsonObject(adventure.inventory)) {
      const { stacks, gear } = adventure.inventory;
      if (isRecord(stacks)) save.inventory.stacks = Object.fromEntries(
        Object.entries(stacks).filter(([id, count]) => isId(id) && isPositiveCount(count))) as Record<string, number>;
      if (isJsonObject(gear)) save.inventory.gear = gear;
    }
  }
  if (isJsonObject(settings)) save.settings = { ...save.settings, ...settings };
  save.legacyArchive = legacy;
  return save;
}

type SaveStorage = Pick<Storage, 'getItem' | 'setItem'>;
type Exclusive = <T>(operation: () => T) => Promise<T>;
export type SaveLoad =
  | { kind: 'ready' | 'backup' | 'legacy'; save: Save }
  | { kind: 'empty' | 'damaged' };

function decode(raw: string | null): Save | null {
  if (raw === null) return null;
  try {
    const envelope: unknown = JSON.parse(raw);
    return isRecord(envelope) && isSave(envelope.save) && envelope.checksum === checksum(envelope.save as unknown as JsonObject)
      ? envelope.save : null;
  } catch {
    return null;
  }
}

export class SaveStore {
  private readonly storage: SaveStorage;
  private readonly exclusive: Exclusive;

  constructor(storage: SaveStorage, exclusive: Exclusive = async operation => operation()) {
    this.storage = storage;
    this.exclusive = exclusive;
  }

  inspect(): SaveLoad {
    const primary = this.storage.getItem(SAVE_KEY);
    const current = decode(primary);
    if (current) return { kind: 'ready', save: current };
    const backup = this.storage.getItem(BACKUP_KEY);
    const recovered = decode(backup);
    if (recovered) return { kind: 'backup', save: recovered };
    if (primary !== null || backup !== null) return { kind: 'damaged' };
    // An explicit restart starts a clean adventure even when guest strategy data was kept.
    if (this.storage.getItem(RESTART_KEY) !== null) return { kind: 'empty' };
    const legacy = this.storage.getItem(LEGACY_KEY);
    if (legacy === null) return { kind: 'empty' };
    try { return { kind: 'legacy', save: migrateLegacy(legacy) }; }
    catch { return { kind: 'damaged' }; }
  }

  exportData() {
    return JSON.stringify({
      format: 'soul-of-meal.local-export', version: 1,
      primary: this.storage.getItem(SAVE_KEY), backup: this.storage.getItem(BACKUP_KEY),
      legacy: this.storage.getItem(LEGACY_KEY),
      legacyV1: this.storage.getItem(OLDEST_GUEST_KEY),
    }, null, 2);
  }

  open(action: 'continue' | 'new' | 'reset') {
    return this.exclusive(() => {
      const current = this.inspect();
      if (action === 'continue' && current.kind === 'ready') return current.save;
      if (action === 'continue' && (current.kind === 'backup' || current.kind === 'legacy')) {
        return this.write(current.save);
      }
      if ((action === 'new' && current.kind === 'empty') || action === 'reset') {
        const revision = 'save' in current ? current.save.revision : 0;
        return this.write({ ...createSave(), revision });
      }
      throw new Error('Save changed or cannot be recovered');
    });
  }

  transact<T>(mutate: (draft: Save) => { changed: boolean; value: T }): Promise<T> {
    return this.exclusive(() => {
      const current = this.inspect();
      if (!('save' in current) || current.kind === 'legacy') throw new Error('Open a V4 save first');
      const draft = structuredClone(current.save);
      const result = mutate(draft);
      if (result.changed) this.write(draft);
      return result.value;
    });
  }

  private write(save: Save) {
    const next = { ...save, revision: save.revision + 1 };
    if (!isSave(next)) throw new Error('Invalid save update');
    const envelope = JSON.stringify({ save: next, checksum: checksum(next as unknown as JsonObject) });
    const previous = this.storage.getItem(SAVE_KEY);
    if (previous !== null && decode(previous)) this.storage.setItem(BACKUP_KEY, previous);
    this.storage.setItem(SAVE_KEY, envelope);
    return next;
  }
}

export async function withSaveLock<T>(action: () => T) {
  return navigator.locks ? navigator.locks.request(SAVE_KEY, action) : action();
}

export function browserSaveStore() {
  const epoch = localStorage.getItem(RESTART_KEY);
  return new SaveStore(localStorage, operation => withSaveLock(() => {
    // A background tab can flush a running Tower battle on pagehide.
    if (epoch !== localStorage.getItem(RESTART_KEY)) throw Error('Session restarted');
    return operation();
  }));
}
