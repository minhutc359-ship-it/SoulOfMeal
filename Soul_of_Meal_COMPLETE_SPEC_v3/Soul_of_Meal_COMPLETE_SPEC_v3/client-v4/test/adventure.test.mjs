import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Combat, covered, direction, moveInside, replayCombat, routedDirection } from '../src/adventure/combat.ts';
import { ADVENTURE_RULES, SPIRITS } from '../src/adventure/content.ts';
import { advanceQuest, adventureRewards, cookMemory, FOREST_REWARD, HERB, MEAL, stage } from '../src/adventure/progress.ts';
import { SaveStore } from '../src/core/save.ts';
import { effects } from '../src/adventure/effects.js';

const party = ['chr_bunbo_holinh', 'chr_pho_lamvu', 'chr_banhbao_bachngoc', 'chr_caphe_davu'];

function play(seed, encounter) {
  const match = new Combat(seed, encounter, party);
  const events = [];
  for (let i = 0; i < 1500; i++) {
    const state = match.snapshot();
    if (state.outcome) break;
    const enemy = state.enemies.find(unit => unit.hp > 0);
    if (enemy) {
      const offset = { x: enemy.position.x - state.position.x, y: enemy.position.y - state.position.y };
      const gap = Math.hypot(offset.x, offset.y);
      const clear = !covered(state.position, enemy.position);
      if (enemy.tell && enemy.tell.resolves - state.tick === 3) {
        match.dispatch({ type: 'move', direction: { x: 0, y: offset.y > 0 ? -1 : 1 } });
        match.dispatch({ type: 'action', action: enemy.tell.parryable ? 'parry' : 'dash' });
      } else if (!state.cast) {
        match.dispatch({ type: 'move', direction: gap < 54 && clear ? { x: 0, y: 0 }
          : routedDirection(state.position, enemy.position, 9) });
        match.dispatch({ type: 'aim', direction: offset });
        if (gap < 54 && clear) {
          for (const action of ['ultimate', 'skill2', 'skill1', 'attack']) {
            if (match.dispatch({ type: 'action', action })) break;
          }
        } else if (gap < 155 && clear) match.dispatch({ type: 'action', action: 'skill1' });
      }
    }
    match.advance(1);
    events.push(...match.drainEvents());
  }
  return { match, events };
}

test('moves around solid terrain and normalizes diagonal input without tunneling', () => {
  const diagonal = direction({ x: 1, y: 1 });
  assert.equal(Math.hypot(diagonal.x, diagonal.y), 1);
  assert.ok(moveInside({ x: 150, y: 181 }, { x: 1, y: 0 }, 95, 9).x <= 176);
  const origin = { x: 150, y: 181 };
  const goal = { x: 253, y: 181 };
  assert.ok(covered(origin, goal, 9));
  let player = origin;
  for (let i = 0; i < 80; i++) player = moveInside(player, routedDirection(player, goal, 9), 3, 9);
  assert.ok(Math.hypot(player.x - goal.x, player.y - goal.y) < 3);
});

test('abilities enforce windup, parry timing, cooldown, directional range and unique hit ids', () => {
  const match = new Combat(24, 'training', party);
  assert.equal(match.dispatch({ type: 'action', action: 'ultimate' }), false);
  assert.equal(match.dispatch({ type: 'action', action: 'attack' }), true);
  match.advance(5);
  assert.equal(match.snapshot().enemies[0].hp, 56);
  match.advance(12);
  assert.equal(match.dispatch({ type: 'action', action: 'dash' }), true);
  match.advance(8);
  assert.equal(match.dispatch({ type: 'action', action: 'dash' }), false);
  const match2 = new Combat(24, 'training', party);
  for (let i = 0; i < 400; i++) {
    const { tick, enemies } = match2.snapshot();
    if (enemies[0].tell?.resolves === tick + 1) {
      assert.equal(match2.dispatch({ type: 'action', action: 'parry' }), true);
      match2.advance(1);
      break;
    }
    match2.advance(1);
  }
  assert.ok(match2.drainEvents().some(event => event.type === 'defense' && event.action === 'parry'));
  assert.equal(match2.snapshot().damageTaken, 0);
  const { events } = play(24, 'forest');
  const hits = events.filter(event => event.type === 'hit');
  assert.equal(new Set(hits.map(event => event.id)).size, hits.length);
  assert.ok(events.some(event => event.type === 'projectile'));
});

test('forest and practice are winnable and preserve the same replay state when rendered at different cadence', () => {
  const training = play(24, 'training').match;
  assert.equal(training.snapshot().outcome, 'won');
  const { match, events } = play(24, 'forest');
  const log = match.replay();
  assert.equal(match.snapshot().outcome, 'won');
  assert.equal(match.snapshot().defeated, 3);
  assert.deepEqual(events.filter(event => event.type === 'phase').map(event => event.phase), [2, 3]);
  assert.deepEqual(replayCombat(log).snapshot(), match.snapshot());
  assert.throws(() => replayCombat({ ...log, hash: 'bad' }), /Replay result mismatch/);
  const idle = new Combat(24, 'forest', ['chr_bunbo_holinh']);
  idle.advance(5400);
  assert.equal(idle.snapshot().outcome, 'lost');
});

test('all five starters can switch and have a loadable effect for each skill', async () => {
  const ids = Object.keys(SPIRITS);
  const match = new Combat(11, 'training', ids.slice(1));
  for (let slot = 1; slot < 4; slot++) {
    assert.equal(match.dispatch({ type: 'switch', slot }), true);
    assert.equal(match.snapshot().party[match.snapshot().slot].id, ids[slot + 1]);
  }
  for (const spirit of Object.values(SPIRITS)) {
    for (const action of [spirit.skill1, spirit.skill2, spirit.ultimate]) {
      assert.ok((await effects[action.fx]()).meta, action.fx);
    }
  }
});

test('chapter completion and reward receipts survive concurrent claims and reload', async () => {
  const values = new Map();
  const storage = { getItem: key => values.get(key) ?? null, setItem: (key, value) => values.set(key, value) };
  const saves = new SaveStore(storage);
  await saves.open('new');
  const service = adventureRewards(saves);
  assert.equal(await cookMemory(saves), false);
  assert.equal(await advanceQuest(saves, 'new', 'briefed'), true);
  assert.equal(await advanceQuest(saves, 'briefed', 'ready'), true);
  const attemptId = await service.begin({ id: 'forest-test', modeId: 'forest', seed: 24,
    rulesVersion: ADVENTURE_RULES, rewardTableId: FOREST_REWARD });
  const settled = play(24, 'forest').match.replay();
  const outcomeHash = await service.finish(attemptId, ADVENTURE_RULES, { result: 'won', replayHash: settled.hash });
  const claim = { attemptId, rulesVersion: ADVENTURE_RULES, rewardTableId: FOREST_REWARD, outcomeHash };
  const [one,two] = await Promise.all([service.grantReward(claim), service.grantReward(claim)]);
  assert.deepEqual(one, two);
  assert.equal(saves.inspect().save.profile.gold, 220);
  assert.equal(saves.inspect().save.inventory.stacks[HERB], 2);
  assert.equal(stage(saves.inspect().save), 'recovered');
  assert.equal(await cookMemory(saves), true);
  assert.equal(await cookMemory(saves), false);
  assert.equal(await advanceQuest(saves, 'cooked', 'completed'), true);
  const saved = new SaveStore(storage).inspect().save;
  assert.equal(saved.inventory.stacks[HERB], undefined);
  assert.equal(saved.inventory.stacks[MEAL], 1);
  assert.equal(saved.quest.diepNhiBond, 1);
  assert.equal(stage(saved), 'completed');
});
