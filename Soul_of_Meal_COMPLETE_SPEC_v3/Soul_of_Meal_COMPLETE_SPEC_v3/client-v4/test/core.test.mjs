import assert from 'node:assert/strict';
import { test } from 'node:test';
import { FixedClock, createSeededRng } from '../src/core/clock.ts';
import { checksum, isCommand } from '../src/core/contracts.ts';
import { ModeRegistry } from '../src/core/modes.ts';
import { RewardService } from '../src/core/rewards.ts';
import { BACKUP_KEY, LEGACY_KEY, SAVE_KEY, SaveStore, migrateLegacy } from '../src/core/save.ts';

function memoryStorage(initial = {}) {
  const data = new Map(Object.entries(initial));
  return {
    fail: null,
    getItem(key) { return data.get(key) ?? null; },
    setItem(key, value) {
      if (key === this.fail) throw new Error('Quota exceeded');
      data.set(key, value);
    },
  };
}

test('migration preserves V3.2 profile, roster, settings, inventory, claims and archive', async () => {
  const legacy = { version: 2, player: { name: 'Lilia', gold: 0, level: 9, essence: 3, experience: 5 },
    roster: [{ id: 'chr_caphe_davu' }, { id: 'chr_caphe_davu' }, { id: 'chr_new_spirit' }],
    adventure: { map: 'forest', rewardClaims: ['forest'], chapterTwo: { stage: 'completed' },
      inventory: { stacks: { herb: 4 }, gear: { 'v3-gear': { owner: 'chr_caphe_davu' } } }, battle: { live: true } },
    modes: { tcg: { match: 1 } }, settings: { music: 15, reducedMotion: true }, unknown: ['kept'] };
  const raw = JSON.stringify(legacy);
  const storage = memoryStorage({ [LEGACY_KEY]: raw });
  const saves = new SaveStore(storage);
  assert.equal(saves.inspect().kind, 'legacy');
  assert.equal(storage.getItem(SAVE_KEY), null);
  const saved = await saves.open('continue');
  assert.deepEqual(saved.profile, legacy.player);
  assert.deepEqual(saved.collection, ['chr_caphe_davu', 'chr_new_spirit']);
  assert.deepEqual(saved.inventory, legacy.adventure.inventory);
  assert.deepEqual(saved.quest.rewardClaims, ['forest']);
  assert.equal(saved.village.map, 'village');
  assert.equal(saved.settings.reducedMotion, true);
  assert.deepEqual(saved.modes, {});
  assert.deepEqual(saved.legacyArchive, legacy);
  assert.equal(storage.getItem(LEGACY_KEY), raw);
  assert.deepEqual(await new SaveStore(storage).open('continue'), saved);
  assert.equal(saves.inspect().kind, 'ready');
});

test('partial legacy data receives defaults and malformed data can be exported', async () => {
  assert.equal(migrateLegacy('{"version":2,"player":{"gold":11}}').profile.gold, 11);
  const storage = memoryStorage({ [LEGACY_KEY]: '{malformed' });
  const saves = new SaveStore(storage);
  assert.equal(saves.inspect().kind, 'damaged');
  await assert.rejects(saves.open('continue'), /cannot be recovered/);
  assert.equal(JSON.parse(saves.exportData()).legacy, '{malformed');
  const reset = await saves.open('reset');
  assert.equal(reset.profile.gold, 120);
  assert.equal(storage.getItem(LEGACY_KEY), '{malformed');
});

test('failed primary write preserves committed data and recoverable backup', async () => {
  const storage = memoryStorage();
  const saves = new SaveStore(storage);
  const first = await saves.open('new');
  const original = storage.getItem(SAVE_KEY);
  storage.fail = SAVE_KEY;
  await assert.rejects(saves.transact(value => {
    value.profile.gold++;
    return { changed: true, value: null };
  }), /Quota exceeded/);
  assert.equal(storage.getItem(SAVE_KEY), original);
  assert.equal(storage.getItem(BACKUP_KEY), original);
  storage.fail = null;
  storage.setItem(SAVE_KEY, original.replace('"gold":120', '"gold":5'));
  assert.equal(saves.inspect().kind, 'backup');
  assert.equal((await saves.open('continue')).profile.gold, first.profile.gold);
  assert.equal(saves.inspect().kind, 'ready');
});

test('reward claims are versioned, atomic, retryable and return the same receipt after reload', async () => {
  const storage = memoryStorage();
  const saves = new SaveStore(storage);
  await saves.open('new');
  const tables = new Map([['win', result => result.won ? [
    { kind: 'gold', amount: 10 }, { kind: 'item', id: 'herb', amount: 2 },
  ] : []]]);
  const rewards = new RewardService(saves, tables);
  const attemptId = await rewards.begin({ id: 'attempt-1', modeId: 'combat-test', seed: 4, rulesVersion: 1, rewardTableId: 'win' });
  const claim = { attemptId, rewardTableId: 'win', rulesVersion: 1, outcomeHash: checksum({ won: true }) };
  await assert.rejects(rewards.grantReward(claim), /finished attempt/);
  assert.equal(await rewards.finish(attemptId, 1, { won: true }), claim.outcomeHash);
  await assert.rejects(rewards.finish(attemptId, 1, { won: false }), /different outcome/);
  await assert.rejects(rewards.grantReward({ ...claim, rulesVersion: 2 }), /finished attempt/);

  storage.fail = SAVE_KEY;
  await assert.rejects(rewards.grantReward(claim), /Quota exceeded/);
  assert.equal(saves.inspect().save.profile.gold, 120);
  assert.deepEqual(saves.inspect().save.ledger, {});
  storage.fail = null;

  const [first, repeat] = await Promise.all([rewards.grantReward(claim), rewards.grantReward(claim)]);
  const reloaded = new SaveStore(storage);
  assert.deepEqual(repeat, first);
  assert.deepEqual(await new RewardService(reloaded, new Map()).grantReward(claim), first);
  assert.equal(reloaded.inspect().save.profile.gold, 130);
  assert.equal(reloaded.inspect().save.inventory.stacks.herb, 2);
  assert.equal(Object.keys(reloaded.inspect().save.ledger).length, 1);
});

test('mode lifecycle enforces unlock, validated commands, event order and disposal', () => {
  const registry = new ModeRegistry();
  const events = [];
  let disposed = 0;
  registry.register({
    id: 'test-fixture', version: 1, bundleIds: ['core'],
    unlock: ctx => ctx.open ? { allowed: true } : { allowed: false, reason: 'Locked' },
    create: seed => ({ steps: seed }), validate: command => command.type === 'move',
    apply: state => ({ steps: state.steps + 1 }),
    step: (state, ticks) => ({ steps: state.steps + ticks }),
    result: state => state.steps >= 4 ? { score: state.steps } : null,
    dispose() { disposed++; },
  });
  const input = { modeId: 'test-fixture', attemptId: 'run-1', seed: 1, emit: event => events.push(event) };
  assert.throws(() => registry.start({ ...input, context: {} }), /Locked/);
  const session = registry.start({ ...input, context: { open: true } });
  const command = { id: 'input-1', attemptId: input.attemptId, type: 'move', payload: {} };
  assert.equal(isCommand({ ...command, payload: { invalid: NaN } }), false);
  assert.equal(session.dispatch({ ...command, attemptId: 'other' }), false);
  assert.equal(session.dispatch(command), true);
  assert.equal(session.dispatch(command), false);
  session.snapshot.steps = 100;
  session.step(2);
  assert.deepEqual(session.result, { outcome: { score: 4 }, resultHash: checksum({ score: 4 }), rulesVersion: 1 });
  assert.deepEqual(events.map(event => event.type), ['mode_started', 'mode_finished']);
  session.dispose();
  session.dispose();
  assert.equal(disposed, 1);
  assert.equal(session.dispatch({ ...command, id: 'after' }), false);
});

test('30Hz fixed clock and seeded random are independent of render pacing', () => {
  const countTicks = parts => {
    const clock = new FixedClock();
    let ticks = 0;
    for (const duration of parts) clock.advance(duration, count => { ticks += count; });
    return ticks;
  };
  assert.equal(countTicks(Array(60).fill(1000 / 60)), 30);
  assert.equal(countTicks(Array(30).fill(1000 / 30)), 30);
  assert.equal(countTicks([9_000]), 5);
  const draw = seed => { const rng = createSeededRng(seed); return Array.from({ length: 12 }, rng); };
  assert.deepEqual(draw(17), draw(17));
  assert.notDeepEqual(draw(17), draw(18));
  assert.equal(checksum({ a: 1, b: 'x' }), checksum({ b: 'x', a: 1 }));
});
