import assert from 'node:assert/strict';
import { test } from 'node:test';
import { SaveStore, SAVE_KEY } from '../src/core/save.ts';
import { BOSS_TICK, ENEMY_CAP, FIGHTERS, MAX_RANK, ORB_CAP, SURVIVAL_RULES, SURVIVAL_TICKS, survivalBasicReach } from '../src/survival/content.ts';
import { Survival } from '../src/survival/game.ts';
import { SURVIVAL_REWARD, survivalBest, survivalDaily, survivalRewards } from '../src/survival/rewards.ts';

const bunBo = 'chr_bunbo_holinh';
const daVu = 'chr_caphe_davu';
const circle = [{ x: 34, y: 79 }, { x: 446, y: 79 }, { x: 446, y: 241 }, { x: 34, y: 241 }];
const priority = ['stride', 'vitality', 'magnet', 'haste', 'strength', 'bolt', 'blades', 'pulse', 'meteor', 'vortex'];

function fullRun(chunks) {
  const run = new Survival(1, daVu);
  let cursor = 0;
  const choices = [];
  const waves = new Set();
  let sawBoss = false;
  let sawWarning = false;
  while (!run.outcome) {
    waves.add(run.wave);
    sawBoss ||= run.boss.hp > 0;
    sawWarning ||= run.hazard.resolve > 0;
    if (run.choices.length) {
      const option = priority.find(id => run.choices.includes(id));
      choices.push([...run.choices, option]);
      run.choose(option);
      continue;
    }
    const { x, y } = run.player;
    if (Math.hypot(circle[cursor].x - x, circle[cursor].y - y) < 12) cursor = (cursor + 1) % circle.length;
    // Retrace nearby pickups between packs to keep the short-range fighter leveling.
    const gap = entity => Math.hypot(entity.x - x, entity.y - y);
    const nearby = run.roster.some(enemy => enemy.hp && gap(enemy) < 30);
    const pickup = run.tick < 150 * 30 && !nearby
      ? run.orbs.filter(orb => orb.xp && gap(orb) < 65).sort((a, b) => gap(a) - gap(b))[0]
      : undefined;
    const target = pickup ?? circle[cursor];
    run.steer({ x: target.x - x, y: target.y - y });
    const warning = run.hazard.resolve - run.tick;
    if (warning > 0 && warning <= 4 && Math.hypot(run.hazard.x - x, run.hazard.y - y) < run.hazard.radius + 4) run.dash();
    for (const chunk of chunks) run.advance(chunk);
  }
  return { run, choices, waves: [...waves], sawBoss, sawWarning };
}

test('the full five-minute seed is winnable, finite and independent of frame batches', () => {
  const one = fullRun([4]);
  const many = fullRun([1, 1, 1, 1]);
  assert.deepEqual(one.run.result(), many.run.result());
  assert.deepEqual(one.choices, many.choices);
  assert.deepEqual(one.waves, [1, 2, 3, 4, 5]);
  assert.equal(one.run.tick, SURVIVAL_TICKS);
  assert.equal(one.run.outcome, 'won');
  assert.equal(one.run.bossDefeated, true);
  assert.ok(one.sawBoss && one.sawWarning && one.run.elites > 0);
  assert.ok(one.choices.every(set => new Set(set.slice(0, 3)).size === 3));
  assert.ok(Object.values(one.run.ranks).every(rank => rank <= MAX_RANK));
});

test('Survival checks the equipped model range before marking an auto-attack hit', () => {
  const lamVu = 'chr_pho_lamvu';
  assert.ok(survivalBasicReach(lamVu, 1) > survivalBasicReach(bunBo, 3));
  const distance = (survivalBasicReach(bunBo, 1) + survivalBasicReach(lamVu, 1)) / 2;
  for (const fighter of [bunBo, lamVu]) {
    const run = new Survival(3, fighter);
    const target = run.roster[1];
    Object.assign(target, { x: run.player.x + distance, y: run.player.y, hp: 100, maxHp: 100 });
    run.advance(1);
    assert.equal(target.hp < 100, fighter === lamVu);
    assert.equal(run.marks.some(mark => mark.kind === 'bolt'), fighter === lamVu);
  }
});

test('upgrades halt simulation until a valid choice and pickups expire or collect once', () => {
  const run = new Survival(24, bunBo);
  assert.equal(run.player.hp, FIGHTERS[bunBo].hp);
  Object.assign(run.orbs[0], { x: run.player.x, y: run.player.y, xp: 41, expires: 4 });
  Object.assign(run.orbs[1], { x: 27, y: 70, xp: 29, expires: 2 });
  run.advance(20);
  assert.equal(run.tick, 1);
  assert.equal(run.orbs[0].xp, 0);
  assert.equal(run.orbs[1].xp, 29);
  assert.equal(run.xp, 41);
  assert.equal(run.choices.length, 3);
  assert.equal(run.choose('missing'), false);
  assert.equal(run.dash(), false);
  const next = run.choices[0];
  assert.equal(run.choose(next), true);
  assert.equal(run.level, 2);
  assert.equal(run.xp, 7);
  run.advance(1);
  assert.equal(run.orbs[1].xp, 0);
  assert.equal(run.xp, 7);
  assert.equal(run.dash(), true);
  assert.equal(run.dash(), false);
});

test('cluttered scenes reuse bounded slots including the final boss and drop expiry', () => {
  const run = new Survival(1, daVu);
  // Dense state fixture exercises every slot, including the one reserved for the boss.
  run.tick = BOSS_TICK - 1;
  const identity = [...run.roster];
  const drops = [...run.orbs];
  for (const enemy of run.roster.slice(1)) Object.assign(enemy, { x: 23, y: 70, hp: 200, maxHp: 200 });
  for (const orb of run.orbs) Object.assign(orb, { x: 455, y: 245, xp: 20, expires: BOSS_TICK + 3 });
  run.advance(1);
  assert.equal(run.reached.enemies, ENEMY_CAP);
  assert.equal(run.reached.orbs, ORB_CAP);
  assert.equal(run.roster[0].kind, 'boss');
  assert.ok(run.boss.hp > 0);
  run.advance(10);
  assert.equal(run.orbs.filter(orb => orb.xp).length, 0);
  assert.ok(run.roster.every((enemy, i) => enemy === identity[i]));
  assert.ok(run.orbs.every((orb, i) => orb === drops[i]));
  assert.equal(run.roster.length, ENEMY_CAP);
  assert.equal(run.marks.length, 16);
});

test('death and a surviving boss both end the run', () => {
  const dead = new Survival(4, bunBo);
  dead.player.hp = 1;
  Object.assign(dead.roster[1], { ...dead.player, hp: 100, maxHp: 100 });
  dead.advance(30);
  assert.equal(dead.outcome, 'lost');
  const late = new Survival(2, bunBo);
  late.tick = SURVIVAL_TICKS - 1;
  Object.assign(late.boss, { x: 454, y: 239, kind: 'boss', hp: 300, maxHp: 300 });
  late.advance(30);
  assert.equal(late.outcome, 'boss-escaped');
  assert.equal(late.tick, SURVIVAL_TICKS);
});

test('partial and full bounties are atomic and capped across reload, duplicate claims and clock rollback', async () => {
  const entries = new Map();
  let fail = false;
  const storage = { getItem: key => entries.get(key) ?? null, setItem: (key, value) => {
    if (fail && key === SAVE_KEY) throw new Error('Storage full');
    entries.set(key, value);
  } };
  const saves = new SaveStore(storage);
  await saves.open('new');
  const reward = survivalRewards(saves);
  const start = id => reward.begin({ id, seed: 24, modeId: 'survival',
    rulesVersion: SURVIVAL_RULES, rewardTableId: SURVIVAL_REWARD });
  const finish = (id, fields) => reward.finishAndGrant(id, SURVIVAL_RULES,
    { result: 'lost', fighter: bunBo, ticks: 2400, score: 1250, day: 21_841, bossDefeated: false, ...fields });
  await start('locked');
  assert.deepEqual((await finish('locked')).lines, []);
  await saves.transact(draft => {
    draft.quest.forestMemory = 'completed';
    return { changed: true, value: null };
  });
  await start('short');
  assert.deepEqual((await finish('short', { ticks: 1799, score: 120 })).lines, []);
  await start('abandoned');
  await reward.abandon('abandoned');
  await assert.rejects(() => finish('abandoned'), /Unknown attempt/);

  await start('partial');
  fail = true;
  await assert.rejects(() => finish('partial'), /Storage full/);
  assert.equal(saves.inspect().save.profile.gold, 120);
  assert.equal(saves.inspect().save.attempts.partial.status, 'active');
  fail = false;
  const [a, b] = await Promise.all([finish('partial'), finish('partial')]);
  assert.deepEqual(a, b);
  assert.deepEqual(a.lines, [{ kind: 'gold', amount: 16 }, { kind: 'experience', amount: 32 }]);

  await start('victory');
  const clear = await finish('victory', { result: 'won', ticks: SURVIVAL_TICKS, score: 8072, bossDefeated: true });
  assert.deepEqual(clear.lines, [{ kind: 'gold', amount: 54 }, { kind: 'experience', amount: 110 }]);
  await start('third');
  await finish('third');
  await start('clock-rollback');
  assert.equal((await finish('clock-rollback', { day: 21_840 })).lines.length, 0);
  const restored = new SaveStore(storage).inspect().save;
  assert.equal(restored.profile.gold, 206);
  assert.equal(survivalBest(restored).score, 8072);
  assert.equal(survivalDaily(restored, 21_841).remaining, 0);
  assert.equal(survivalDaily(restored, 21_842).remaining, 3);
});
