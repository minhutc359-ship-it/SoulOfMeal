import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Combat, covered, direction, moveInside, replayCombat, routedDirection } from '../src/adventure/combat.ts';
import { ADVENTURE_RULES, SPIRITS } from '../src/adventure/content.ts';
import { advanceForestTrail, advanceQuest, adventureRewards, cookMemory, forestTrailProgress, FOREST_REWARD, HERB, MEAL, stage, storyAdvance, storyStep, storyRewardId, storyProgress, solveStory } from '../src/adventure/progress.ts';
import { CAMPAIGN_RULES } from '../src/adventure/formations.ts';
import { CHAPTERS, STORY_REGIONS, STORY_RULES } from '../src/adventure/story-content.ts';
import { SAVE_KEY, SaveStore } from '../src/core/save.ts';
import { effects } from '../src/fx/catalog.generated.js';

const party = ['chr_bunbo_holinh', 'chr_pho_lamvu', 'chr_banhbao_bachngoc', 'chr_caphe_davu'];

function play(seed, encounter, rules = ADVENTURE_RULES) {
  const match = new Combat(seed, encounter, party, {}, rules);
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
      assert.ok((await effects.find(effect => effect.id === action.fx).load()).meta, action.fx);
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

test('Chapter I waypoints advance in order and keep existing forest checkpoints', async () => {
  const values = new Map();
  const storage = { getItem: key => values.get(key) ?? null, setItem: (key, value) => values.set(key, value) };
  const saves = new SaveStore(storage);
  await saves.open('new');
  const read = () => new SaveStore(storage).inspect().save;
  assert.equal(await advanceForestTrail(saves, 0), false);
  await advanceQuest(saves, 'new', 'briefed');
  await advanceQuest(saves, 'briefed', 'ready');
  assert.equal(await advanceForestTrail(saves, 1), false);
  assert.equal(await advanceForestTrail(saves, 0), true);
  assert.equal(forestTrailProgress(read()), 1);
  assert.equal(await advanceForestTrail(saves, 0), false);
  assert.equal(await advanceForestTrail(saves, 1), true);
  assert.equal(forestTrailProgress(read()), 2);
  await saves.transact(save => {
    delete save.quest.v4ForestTrail;
    save.quest.v4ForestClue = true;
    return { value: null, changed: true };
  });
  assert.equal(forestTrailProgress(read()), 2);
  assert.equal(await advanceForestTrail(saves, 0), false);
});

test('Adventure advances from Chapter I to VII only through puzzle, battle and report, with secure retries', async () => {
  const values = new Map();
  let rejectWrite = false;
  const storage = { getItem: key => values.get(key) ?? null, setItem: (key, value) => {
    if (key === SAVE_KEY && rejectWrite) throw new Error('Storage full');
    values.set(key, value);
  } };
  const saves = new SaveStore(storage);
  const read = () => new SaveStore(storage).inspect().save;
  await saves.open('new');
  assert.equal(storyStep(read(), 'caldera'), 'locked');
  assert.equal(await storyAdvance(saves, 'caldera', 'meet'), false);
  await advanceQuest(saves, 'new', 'briefed');
  await advanceQuest(saves, 'briefed', 'ready');
  const service = adventureRewards(saves);
  const forest = play(24, 'forest').match.replay();
  await service.begin({ id: 'forest', modeId: 'forest', seed: 24, rulesVersion: ADVENTURE_RULES, rewardTableId: FOREST_REWARD });
  await service.finishAndGrant('forest', ADVENTURE_RULES, { result: 'won', replayHash: forest.hash });
  await cookMemory(saves);
  await advanceQuest(saves, 'cooked', 'completed');
  let previousGold = read().profile.gold;
  for (const [index, region] of STORY_REGIONS.entries()) {
    const chapter = CHAPTERS[region];
    assert.equal(storyStep(read(), region), 'meet');
    if (STORY_REGIONS[index + 1]) assert.equal(storyStep(read(), STORY_REGIONS[index + 1]), 'locked');
    assert.equal(await storyAdvance(saves, region, 'report'), false);
    assert.equal(await storyAdvance(saves, region, 'meet'), true);
    assert.equal(storyStep(read(), region), 'search');
    assert.equal(await storyAdvance(saves, region, 'help'), false);
    assert.equal(await storyAdvance(saves, region, 'clue'), false);
    assert.equal(await storyAdvance(saves, region, 'search'), true);
    assert.equal(storyStep(read(), region), 'help');
    assert.equal(await storyAdvance(saves, region, 'search'), false);
    assert.equal(await storyAdvance(saves, region, 'help'), true);
    assert.equal(await solveStory(saves, region, chapter.order), false);
    assert.equal(await storyAdvance(saves, region, 'clue'), true);
    assert.equal(await solveStory(saves, region, [...chapter.order].reverse()), false);
    assert.equal(await solveStory(saves, region, chapter.order), true);
    assert.equal(storyStep(read(), region), 'battle');

    const begin = id => service.begin({ id, modeId: region, seed: 24, rulesVersion: CAMPAIGN_RULES, rewardTableId: storyRewardId(region) });
    const lose = `${region}-loss`;
    await begin(lose);
    assert.deepEqual((await service.finishAndGrant(lose, CAMPAIGN_RULES, { result: 'lost' })).lines, []);
    assert.equal(storyStep(read(), region), 'battle');
    const { match, events } = play(24, region, CAMPAIGN_RULES);
    const log = match.replay();
    assert.equal(match.snapshot().outcome, 'won', region);
    assert.deepEqual(events.filter(event => event.type === 'phase').map(event => event.phase), [2, 3], region);
    assert.deepEqual(replayCombat(log).snapshot(), match.snapshot());
    const result = { result: 'won', replayHash: log.hash };
    await begin(region);
    if (index === 0) {
      rejectWrite = true;
      await assert.rejects(() => service.finishAndGrant(region, CAMPAIGN_RULES, result), /Storage full/);
      assert.equal(storyStep(read(), region), 'battle');
      assert.equal(read().profile.gold, previousGold);
      rejectWrite = false;
    }
    const first = await service.finishAndGrant(region, CAMPAIGN_RULES, result);
    assert.deepEqual(await service.finishAndGrant(region, CAMPAIGN_RULES, result), first);
    assert.equal(storyStep(read(), region), 'report');
    assert.equal(read().profile.gold, previousGold + 60 + index * 10);
    previousGold = read().profile.gold;
    assert.equal(await storyAdvance(saves, region, 'report', region === 'eclipse' ? 'help' : undefined), true);
    assert.equal(storyStep(read(), region), 'complete');
  }
  assert.equal(read().quest.v4TwilightChoice, 'help');
  assert.equal(storyProgress(read()).completed, STORY_REGIONS.length);
  assert.throws(() => new Combat(24, 'ruins', party, {}, ADVENTURE_RULES), /Invalid encounter rules/);
});

test('all seven maps build from two packs to an escorted boss and keep old replay hashes', () => {
  const regions = ['forest', ...STORY_REGIONS];
  const totals = [10, 13, 13, 14, 16, 16, 18];
  const legacyHashes = ['d85411c3', 'c7e3432d', 'cb5ee1f5', 'd9ba5f0c', 'c247399d', '0f7731c3', '93da8eb0'];
  for (const [i, region] of regions.entries()) {
    const legacy = play(24, region, i === 0 ? ADVENTURE_RULES : STORY_RULES).match;
    assert.equal(legacy.replay().hash, legacyHashes[i], region);
    const { match, events } = play(24, region, CAMPAIGN_RULES);
    const current = match.snapshot();
    assert.equal(current.outcome, 'won', region);
    assert.equal(current.defeated, totals[i], region);
    assert.deepEqual(events.filter(event => event.type === 'wave').map(event => event.wave), [1, 2, 3], region);
    assert.equal(current.enemies.filter(enemy => enemy.kind === 'boss').length, 1, region);
    assert.ok(current.enemies.length > 1 && current.damageTaken > legacy.snapshot().damageTaken, region);
    assert.ok(events.some(event => event.type === 'projectile' && event.hostile), region);
    assert.deepEqual(replayCombat(match.replay()).snapshot(), current);
  }
});

test('an enemy bolt travels after the windup, and stepping aside lets it miss', () => {
  function ready() {
    const run = new Combat(24, 'forest', ['chr_bunbo_holinh']);
    for (let i = 0; i < 300; i++) {
      run.advance(1);
      const fire = run.drainEvents().find(event => event.type === 'projectile' && event.hostile);
      if (fire) return { run, fire };
    }
    assert.fail('No ranged enemy fired');
  }

  const stay = ready();
  const first = stay.run.snapshot().projectiles.find(projectile => projectile.id === stay.fire.id);
  assert.ok(first && first.remaining > 100);
  stay.run.advance(35);
  const hit = stay.run.drainEvents().find(event => event.type === 'hit' && event.id === stay.fire.id);
  assert.ok(hit && hit.tick > stay.fire.tick);

  const evade = ready();
  evade.run.dispatch({ type: 'move', direction: { x: 0, y: -1 } });
  evade.run.advance(35);
  assert.ok(!evade.run.drainEvents().some(event => event.type === 'hit' && event.id === evade.fire.id));
});

test('each story clue gives the visible puzzle actions in the order the game accepts', () => {
  const matchText = value => value.normalize('NFC').toLocaleLowerCase('vi');
  for (const region of STORY_REGIONS) {
    const { clueText, options, order } = CHAPTERS[region];
    assert.equal(new Set(options.map(matchText)).size, 3, `${region} has duplicate button labels`);
    assert.deepEqual([...order].sort((a, b) => a - b), [0, 1, 2], `${region} does not use each action once`);
    const clue = matchText(clueText);
    let cursor = 0;
    for (const index of order) {
      const action = matchText(options[index]);
      const start = clue.indexOf(action, cursor);
      assert.notEqual(start, -1, `${region}: the clue must name ${options[index]} in solution order`);
      cursor = start + action.length;
    }
  }
});
