import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Defense } from '../src/arcade/defense.ts';
import { FixedClock } from '../src/core/clock.ts';
import { Pinball } from '../src/arcade/pinball.ts';
import { arcadeRewards, ARCADE_RULES } from '../src/arcade/rewards.ts';
import { SaveStore } from '../src/core/save.ts';

function defend(seed) {
  const board = new Defense(seed);
  for (let tick = 0; tick < 9000 && !board.snapshot().outcome; tick++) {
    if (tick % 12 === 0) {
      for (let lane = 0; lane < 5; lane++) {
        if (!board.unitAt(lane, 2)) board.place('pho', lane, 2);
        else if (!board.unitAt(lane, 4)) board.place('bao', lane, 4);
        else if (!board.unitAt(lane, 1)) board.place('bun', lane, 1);
        else if (board.snapshot().broth > 80) board.upgrade(lane, 2);
      }
    }
    board.advance(1);
  }
  return board.snapshot();
}

test('defense placement validates space, cost and cooldown, with paid upgrades and partial sell refunds', () => {
  const board = new Defense(19);
  assert.equal(board.place('pho', -1, 0), false);
  assert.equal(board.place('pho', 1, 2), true);
  assert.equal(board.place('pho', 2, 2), false);
  assert.equal(board.place('bao', 1, 2), false);
  assert.equal(board.snapshot().broth, 120);
  assert.equal(board.upgrade(1, 2), true);
  assert.equal(board.unitAt(1, 2).level, 2);
  assert.equal(board.snapshot().broth, 95);
  assert.equal(board.sell(1, 2), true);
  assert.equal(board.snapshot().broth, 127);
  assert.equal(board.sell(1, 2), false);
});

test('defense five waves can be won and leaking opponents consume a finite gate budget', () => {
  const won = defend(42);
  assert.equal(won.outcome, 'won');
  assert.equal(won.completed, 5);
  assert.deepEqual(defend(42), won);
  const lost = new Defense(42);
  lost.advance(6000);
  assert.equal(lost.snapshot().outcome, 'lost');
  assert.equal(lost.snapshot().gate, 0);
});

test('pinball 60Hz physics is deterministic, flippers respond and all three balls end', () => {
  const play = step => {
    const game = new Pinball(42);
    const before = game.snapshot().flippers[0].b.y;
    game.flip('left', true);
    game.advance(3);
    assert.ok(game.snapshot().flippers[0].b.y < before);
    game.flip('left', false);
    for (let life = 0; life < 3; life++) {
      assert.equal(game.startCharge(), true);
      game.advance(10);
      assert.equal(game.launch(), true);
      assert.equal(game.launch(), false);
      for (let ticks = 0; ticks < 3306 && game.snapshot().phase === 'running'; ticks += step) game.advance(step);
      assert.equal(game.snapshot().balls, 2 - life);
    }
    assert.equal(game.snapshot().phase, 'ended');
    return game.snapshot().score;
  };
  const points = play(1);
  assert.ok(points >= 1000);
  assert.equal(play(6), points);
  const clock = new FixedClock(60);
  let ticks = 0;
  for (let i = 0; i < 30; i++) clock.advance(1000 / 30, count => { ticks += count; });
  assert.equal(ticks, 60);
});

test('pinball has no practice reward and caps paid-out attempts even when the local date goes backwards', async () => {
  const values = new Map();
  const saves = new SaveStore({ getItem: key => values.get(key) ?? null, setItem: (key, value) => values.set(key, value) });
  await saves.open('new');
  await saves.transact(save => {
    save.quest.forestMemory = 'completed';
    return { changed: true, value: null };
  });
  const service = arcadeRewards(saves);
  async function play(id, day, practice = false) {
    const attemptId = await service.begin({ id, modeId: 'pinball', seed: 1, rewardTableId: 'pinball', rulesVersion: ARCADE_RULES });
    const outcomeHash = await service.finish(id, ARCADE_RULES, { score: 3500, practice, day });
    return service.grantReward({ attemptId, rulesVersion: ARCADE_RULES, rewardTableId: 'pinball', outcomeHash });
  }
  assert.equal((await play('practice', 40, true)).lines.length, 0);
  for (let i = 0; i < 3; i++) assert.equal((await play('pinball-' + i, 40)).lines[0].amount, 2);
  assert.equal((await play('repeated', 40)).lines.length, 0);
  assert.equal((await play('backdated', 39)).lines.length, 0);
  assert.equal((await play('tomorrow', 41)).lines[0].amount, 2);
  assert.equal(saves.inspect().save.inventory.stacks.forest_herb, 8);
});
