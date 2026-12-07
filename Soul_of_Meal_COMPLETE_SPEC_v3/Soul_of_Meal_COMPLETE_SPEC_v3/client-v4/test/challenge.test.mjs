import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Combat, combatPlayback, covered, insideShape, replayCombat, routedDirection } from '../src/adventure/combat.ts';
import { CHALLENGE_BOSSES, CHALLENGE_LEVELS, CHALLENGE_RULES, challengeHp,
  PHASE_THRESHOLDS } from '../src/adventure/challenge-content.ts';
import { BOSS_REWARD, bossDaily, bossRecord, bossRewards, firstClearReceipt } from '../src/adventure/challenge-rewards.ts';
import { SAVE_KEY, SaveStore } from '../src/core/save.ts';

const party = ['chr_bunbo_holinh', 'chr_pho_lamvu', 'chr_banhbao_bachngoc', 'chr_caphe_davu'];
const normal = { boss: 'mushroom', difficulty: 'normal' };

function field(choice, roster = party) {
  return new Combat(24, 'challenge', roster, {}, CHALLENGE_RULES, choice);
}

function winFixture(choice) {
  const match = field(choice);
  const phases = [];
  const tells = [];
  let blockedHits = 0;
  for (let step = 0; step < match.timeLimit; step++) {
    const state = match.snapshot();
    if (state.outcome) break;
    const enemy = state.enemies[0];
    const offset = { x: enemy.position.x - state.position.x, y: enemy.position.y - state.position.y };
    const gap = Math.hypot(offset.x, offset.y);
    const clear = !covered(state.position, enemy.position);
    const tell = enemy.tell;
    if (tell && tell.resolves - state.tick <= 3 &&
        insideShape(tell.origin, tell.direction, tell.shape, tell.range, state.position, 9)) {
      match.dispatch({ type: 'move', direction: { x: -Math.sign(offset.x), y: -Math.sign(offset.y) } });
      match.dispatch({ type: 'action', action: tell.parryable ? 'parry' : 'dash' });
    } else if (!state.cast) {
      match.dispatch({ type: 'move', direction: gap < 45 && clear ? { x: 0, y: 0 }
        : routedDirection(state.position, enemy.position, 9) });
      match.dispatch({ type: 'aim', direction: offset });
      if (gap < 53 && clear) {
        for (const action of ['ultimate', 'skill2', 'skill1', 'attack']) {
          if (match.dispatch({ type: 'action', action })) break;
        }
      } else if (gap < 160 && clear) match.dispatch({ type: 'action', action: 'skill1' });
    }
    match.advance(1);
    const next = match.snapshot();
    const active = next.enemies[0];
    for (const event of match.drainEvents()) {
      if (event.type === 'phase') phases.push({ phase: event.phase, hp: active.hp });
      if (event.type === 'tell') tells.push({ phase: active.phase, ...event.tell });
      if (event.type === 'hit' && event.target === active.id && event.amount === 0) blockedHits++;
    }
    if (next.tick < (active.guardUntil ?? 0)) {
      assert.equal(active.hp, Math.ceil(challengeHp(choice) * PHASE_THRESHOLDS[active.phase - 2]));
      assert.equal(active.tell, null);
    }
  }
  return { match, phases, tells, blockedHits };
}

test('both bosses can be defeated on every difficulty and their phase guard prevents skips', () => {
  let guarded = 0;
  for (const boss of Object.keys(CHALLENGE_BOSSES)) {
    for (const difficulty of Object.keys(CHALLENGE_LEVELS)) {
      const choice = { boss, difficulty };
      const { match, phases, tells, blockedHits } = winFixture(choice);
      assert.equal(match.snapshot().outcome, 'won', JSON.stringify(choice));
      assert.deepEqual(phases, PHASE_THRESHOLDS.map((fraction, i) => ({
        phase: i + 2, hp: Math.ceil(challengeHp(choice) * fraction),
      })));
      assert.ok(tells.some(tell => tell.phase === 1 && tell.parryable && tell.shape === CHALLENGE_BOSSES[boss].strikeShape));
      assert.ok(tells.some(tell => tell.phase === 2 && !tell.parryable && tell.shape === 'circle'));
      assert.ok(tells.some(tell => tell.phase === 3 && !tell.parryable && tell.range === CHALLENGE_BOSSES[boss].novaRange));
      guarded += blockedHits;
      const log = match.replay();
      assert.deepEqual(log.challenge, choice);
      const playback = combatPlayback(log);
      while (!playback.done) playback.advance(7);
      assert.deepEqual(playback.battle.snapshot(), match.snapshot());
    }
  }
  assert.ok(guarded > 0);
});

test('challenge supports loss and timeout with reproducible scores and rejects mixed replay rules', () => {
  const loss = field({ boss: 'pepper', difficulty: 'master' }, party.slice(0, 1));
  loss.advance(loss.timeLimit);
  assert.equal(loss.snapshot().outcome, 'lost');
  const timeout = field(normal, party.slice(0, 1));
  const route = [{ x: 30, y: 96 }, { x: 450, y: 96 }, { x: 450, y: 238 }, { x: 30, y: 238 }];
  let cursor = 0;
  for (let step = 0; step < timeout.timeLimit; step++) {
    const { position } = timeout.snapshot();
    const goal = route[cursor];
    if (Math.hypot(goal.x - position.x, goal.y - position.y) < 5) cursor = (cursor + 1) % route.length;
    timeout.dispatch({ type: 'move', direction: routedDirection(position, route[cursor], 9) });
    timeout.advance(1);
    timeout.drainEvents();
  }
  assert.equal(timeout.snapshot().tick, 3000);
  assert.equal(timeout.snapshot().outcome, 'timeout');
  const log = timeout.replay();
  assert.deepEqual(replayCombat(log).snapshot(), timeout.snapshot());
  assert.throws(() => replayCombat({ ...log, hash: 'incorrect' }), /Replay result mismatch/);
  assert.throws(() => replayCombat({ ...log, version: 2 }), /Invalid encounter rules/);
});

test('boss first clear, personal best and diminishing rewards commit atomically and only once', async () => {
  const values = new Map();
  let fail = false;
  const storage = { getItem: key => values.get(key) ?? null, setItem: (key, value) => {
    if (fail && key === SAVE_KEY) throw new Error('Device full');
    values.set(key, value);
  } };
  const saves = new SaveStore(storage);
  await saves.open('new');
  const service = bossRewards(saves);
  const outcome = (id, overrides = {}) => ({
    result: 'won', choice: normal, runId: id, ticks: 340, damageTaken: 25, day: 20_001, ...overrides,
  });
  const begin = id => service.begin({
    id, seed: 24, modeId: 'challenge', rulesVersion: CHALLENGE_RULES, rewardTableId: BOSS_REWARD,
  });
  const finish = (id, overrides = {}) => service.finishAndGrant(id, CHALLENGE_RULES, outcome(id, overrides));
  await begin('locked');
  assert.equal((await finish('locked')).lines.length, 0);
  await saves.transact(draft => {
    draft.quest.forestMemory = 'completed';
    return { changed: true, value: null };
  });
  await begin('abandoned');
  await service.abandon('abandoned');
  await assert.rejects(() => finish('abandoned'), /Unknown attempt/);
  for (const result of ['lost', 'timeout']) {
    await begin(result);
    assert.deepEqual((await finish(result, { result })).lines, []);
  }
  await begin('first');
  fail = true;
  await assert.rejects(() => finish('first'), /Device full/);
  assert.equal(saves.inspect().save.attempts.first.status, 'active');
  assert.equal(saves.inspect().save.profile.gold, 120);
  assert.equal(firstClearReceipt(saves.inspect().save, normal), undefined);
  fail = false;
  const receipts = await Promise.all([finish('first'), finish('first')]);
  assert.deepEqual(receipts[0], receipts[1]);
  assert.equal(receipts[0].lines[0].amount, 32);
  assert.equal(firstClearReceipt(saves.inspect().save, normal, 'first').lines[0].amount, 64);
  const firstBest = bossRecord(saves.inspect().save, normal);

  for (const [id, gold, day] of [['second', 16, 20_001], ['third', 8, 20_000], ['fourth', 0, 20_000],
    ['tomorrow', 32, 20_002]]) {
    await begin(id);
    assert.equal((await finish(id, { day, ticks: 290, damageTaken: 10 })).lines[0]?.amount ?? 0, gold);
    assert.equal(firstClearReceipt(saves.inspect().save, normal, id), undefined);
  }
  const reloaded = new SaveStore(storage).inspect().save;
  assert.equal(reloaded.profile.gold, 272);
  assert.equal(reloaded.profile.essence, 28);
  assert.ok(bossRecord(reloaded, normal).score > firstBest.score);
  assert.equal(bossDaily(reloaded, 20_002).remaining, 2);
  assert.equal(Object.values(reloaded.ledger).filter(entry => entry.rewardTableId === 'boss-first-clear').length, 1);
});
