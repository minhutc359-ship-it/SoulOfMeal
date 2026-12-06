import { isCount, isId } from './contracts.ts';
import type { RewardLine, Save } from './save.ts';

export const STACK_LIMIT = 99;
export const LEVEL_CAP = 20;
export type Stacks = Record<string, number>;

function validateStacks(items: Stacks) {
  for (const [id, count] of Object.entries(items)) {
    if (!isId(id) || !isCount(count) || count === 0) throw new Error('Invalid item quantity');
  }
}

export function hasItems(save: Save, items: Stacks) {
  validateStacks(items);
  return Object.entries(items).every(([id, number]) => (save.inventory.stacks[id] ?? 0) >= number);
}

export function spendItems(save: Save, items: Stacks) {
  if (!hasItems(save, items)) return false;
  for (const [id, number] of Object.entries(items)) {
    const remaining = save.inventory.stacks[id]! - number;
    if (remaining === 0) delete save.inventory.stacks[id];
    else save.inventory.stacks[id] = remaining;
  }
  return true;
}

export function addItems(save: Save, items: Stacks) {
  validateStacks(items);
  for (const [id, number] of Object.entries(items)) {
    const previous = save.inventory.stacks[id] ?? 0;
    const admitted = Math.min(number, Math.max(0, STACK_LIMIT - previous));
    if (admitted) save.inventory.stacks[id] = previous + admitted;
    if (admitted < number) {
      const inbox = save.inventory.inbox ??= {};
      inbox[id] = (inbox[id] ?? 0) + number - admitted;
    }
  }
}

export function collectInbox(save: Save) {
  const inbox = save.inventory.inbox;
  let collected = 0;
  for (const [id, count] of Object.entries(inbox ?? {})) {
    const inBag = save.inventory.stacks[id] ?? 0;
    const moving = Math.min(count, Math.max(0, STACK_LIMIT - inBag));
    if (!moving) continue;
    save.inventory.stacks[id] = inBag + moving;
    collected += moving;
    if (moving === count) delete inbox![id];
    else inbox![id] = count - moving;
  }
  return collected;
}

export function xpForLevel(level: number) {
  const steps = Math.max(0, level - 1);
  return steps * 50 + 25 * steps * (steps - 1) / 2;
}

export function applyRewardLines(save: Save, lines: readonly RewardLine[]) {
  for (const line of lines) {
    if (line.kind === 'item') addItems(save, { [line.id]: line.amount });
    else save.profile[line.kind] += line.amount;
  }
  if (lines.some(line => line.kind === 'experience')) {
    while (save.profile.level < LEVEL_CAP && save.profile.experience >= xpForLevel(save.profile.level + 1)) {
      save.profile.level++;
    }
  }
}
