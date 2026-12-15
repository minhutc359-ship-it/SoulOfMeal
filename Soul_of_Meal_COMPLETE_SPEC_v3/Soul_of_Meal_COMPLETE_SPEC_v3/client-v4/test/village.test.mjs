import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Combat, replayCombat } from '../src/adventure/combat.ts';
import { ADVENTURE_RULES } from '../src/adventure/content.ts';
import { adventureRewards, FOREST_REWARD } from '../src/adventure/progress.ts';
import { addItems, applyRewardLines, collectInbox, spendItems, xpForLevel } from '../src/core/inventory.ts';
import { SAVE_KEY, SaveStore } from '../src/core/save.ts';
import { CROPS, FISH, RECIPES } from '../src/village/content.ts';
import { Cooking } from '../src/village/cooking.ts';
import { Fishing, fishFor } from '../src/village/fishing.ts';
import { takeCombatLoadout } from '../src/village/loadout.ts';
import { VillageService } from '../src/village/service.ts';
import { MAX_OFFLINE_MS, villageTime } from '../src/village/state.ts';

const SPIRIT = 'chr_bunbo_holinh';
async function fixture() {
  let now = 4_000_000;
  let rejected = false;
  const values = new Map();
  const storage = {
    getItem: key => values.get(key) ?? null,
    setItem: (key, value) => {
      if (rejected && key === SAVE_KEY) throw new Error('Blocked save');
      values.set(key, value);
    },
  };
  const save = new SaveStore(storage);
  await save.open('new');
  return { save, village: new VillageService(save, () => now), advance: ms => { now += ms; },
    reject: value => { rejected = value; }, now: () => now, snapshot: () => save.inspect().save };
}

async function fill(fixture, stacks, unlocked = true) {
  await fixture.save.transact(draft => {
    addItems(draft, stacks);
    if (unlocked) {
      draft.quest.forestMemory = 'completed';
      draft.quest.herbBrothRecipe = true;
    }
    return { changed: true, value: null };
  });
}

test('garden consumes seed gold once, blocks duplicate workers and keeps harvest through clock changes', async () => {
  const t = await fixture();
  assert.equal((await t.village.plant(0, 'scallion', 'plot-a', SPIRIT)).ok, true);
  assert.equal(t.snapshot().profile.gold, 120 - CROPS.scallion.cost);
  assert.equal((await t.village.plant(1, 'ginger', 'plot-b', SPIRIT)).ok, false);
  assert.equal((await t.village.water(0, 'plot-a')).ok, true);
  t.advance(-5000);
  assert.equal((await t.village.harvest(0, 'plot-a')).ok, false);
  assert.equal(t.village.snapshot().rollback, true);
  t.advance(MAX_OFFLINE_MS * 2);
  const frozen = t.village.snapshot();
  assert.equal(villageTime(frozen.village, t.now()).time - frozen.village.clock.time, MAX_OFFLINE_MS);
  assert.equal(frozen.capped, true);
  const harvests = await Promise.all([t.village.harvest(0, 'plot-a'), t.village.harvest(0, 'plot-a')]);
  assert.equal(harvests.filter(item => item.ok).length, 1);
  assert.equal(t.snapshot().inventory.stacks.scallion, 3);
  assert.equal((await t.village.plant(0, 'ginger', 'plot-c', SPIRIT)).ok, true);
  assert.equal((await t.village.harvest(0, 'plot-a')).ok, false);
});

test('cooking reservation refunds exactly once and settlement is safe after a failed save', async () => {
  const t = await fixture();
  await fill(t, { red_rice: 2, ginger: 2 });
  const attempts = await Promise.all([t.village.reserveRecipe('ginger_rice', 'first', 6), t.village.reserveRecipe('ginger_rice', 'second', 7)]);
  assert.deepEqual(attempts.map(item => item.ok), [true, false]);
  assert.equal(t.snapshot().inventory.stacks.red_rice, 1);
  assert.equal((await t.village.cancelRecipe('first')).ok, true);
  assert.equal((await t.village.cancelRecipe('first')).ok, false);
  assert.equal(t.snapshot().inventory.stacks.ginger, 2);
  await t.village.reserveRecipe('ginger_rice', 'third', 42);
  const minigame = new Cooking(42, true);
  minigame.cut(); minigame.cut(); minigame.cut();
  minigame.advance(105);
  for (const note of minigame.order) minigame.season(note);
  const finished = minigame.snapshot();
  assert.equal(finished.phase, 'done');
  assert.equal(finished.quality, 2);
  t.reject(true);
  await assert.rejects(t.village.finishRecipe('third', finished.quality), /Blocked save/);
  assert.equal(t.snapshot().inventory.stacks.ginger_rice_q2, undefined);
  assert.equal(t.village.snapshot().village.cooking.id, 'third');
  t.reject(false);
  assert.equal((await t.village.finishRecipe('third', finished.quality)).ok, true);
  assert.equal((await t.village.finishRecipe('third', finished.quality)).ok, false);
  assert.equal(t.snapshot().inventory.stacks.ginger_rice_q2, 1);
  assert.equal(t.snapshot().inventory.stacks.ginger, 1);
});

test('fishing supports free casts, assisted win, missed hook loss and a seeded five-fish catalog', async () => {
  const t = await fixture();
  assert.equal((await t.village.startFishing('spring', false, 'locked-spring', 7)).ok, false);
  assert.equal((await t.village.startFishing('river', true, 'no-bait', 7)).ok, false);
  assert.equal((await t.village.startFishing('river', false, 'cast1', 11)).ok, true);
  const g = new Fishing(11, 'river', false, true);
  g.cast();
  g.advance(60);
  assert.equal(g.snapshot().phase, 'bite');
  g.hook();
  g.reel(true);
  g.advance(40);
  const fish = g.snapshot().result;
  assert.equal(fish, fishFor(11, 'river', false));
  assert.equal((await t.village.finishFishing('cast1', fish)).ok, true);
  assert.equal((await t.village.finishFishing('cast1', fish)).ok, false);
  assert.equal(t.snapshot().inventory.stacks[fish], 1);
  const missed = new Fishing(11, 'river', false, false);
  missed.cast(); missed.advance(200);
  assert.equal(missed.snapshot().phase, 'done');
  assert.equal(missed.snapshot().result, null);
  const catalog = new Set(Array.from({ length: 100 }, (_, seed) => [
    fishFor(seed, 'river', false), fishFor(seed, 'spring', true),
  ]).flat());
  assert.equal(catalog.size, Object.keys(FISH).length);
});

test('restaurant settles available meals once with offline time and leaves stock and coins valid', async () => {
  const t = await fixture();
  await fill(t, { ginger_rice_q1: 2 });
  assert.equal((await t.village.openRestaurant(['ginger_rice'], { cook: SPIRIT, server: SPIRIT }, 'bad-roster', 3)).ok, false);
  assert.equal((await t.village.openRestaurant(['ginger_rice'], { cook: SPIRIT, server: null }, 'shift-a', 5)).ok, true);
  assert.equal((await t.village.plant(2, 'lotus', 'busy-spirit', SPIRIT)).ok, false);
  t.advance(MAX_OFFLINE_MS * 3);
  await Promise.all([t.village.sync(), t.village.sync()]);
  const { village } = t.village.snapshot();
  assert.equal(village.restaurant.open, false);
  assert.deepEqual(village.restaurant.orders.map(item => item.status), ['served', 'served', 'expired']);
  assert.equal(t.snapshot().inventory.stacks.ginger_rice_q1, undefined);
  assert.equal(t.snapshot().profile.gold, 120 + village.restaurant.orders.reduce((sum, order) => sum + order.payout, 0));
  await t.village.sync();
  assert.equal(t.snapshot().profile.gold, 120 + village.restaurant.orders.reduce((sum, order) => sum + order.payout, 0));
  assert.equal((await t.village.plant(2, 'lotus', 'free-spirit', SPIRIT)).ok, true);
});

test('overflow is retained, experience is cumulative, and migrated levels are never lowered', async () => {
  const t = await fixture();
  await t.save.transact(draft => {
    addItems(draft, { scallion: 101 });
    applyRewardLines(draft, [{ kind: 'experience', amount: 125 }]);
    assert.equal(draft.profile.level, 3);
    assert.equal(draft.profile.experience, xpForLevel(3));
    assert.equal(draft.inventory.stacks.scallion, 99);
    assert.equal(draft.inventory.inbox.scallion, 2);
    assert.equal(spendItems(draft, { scallion: 1 }), true);
    assert.equal(collectInbox(draft), 1);
    draft.profile.level = 25;
    applyRewardLines(draft, [{ kind: 'experience', amount: 5 }]);
    assert.equal(draft.profile.level, 25);
    return { changed: true, value: null };
  });
});

test('meal and gear attach atomically to one encounter and both replay rule versions remain readable', async () => {
  const t = await fixture();
  await fill(t, { ginger_rice_q2: 1 });
  await t.village.craftGear('spice_blade');
  await t.village.equipGear('spice_blade', SPIRIT);
  await t.village.rankUp(SPIRIT);
  await t.village.prepareMeal('ginger_rice', 2);
  const rewards = adventureRewards(t.save);
  const request = { id: 'fight-equipment', modeId: 'forest', seed: 99, rewardTableId: FOREST_REWARD, rulesVersion: ADVENTURE_RULES };
  t.reject(true);
  await assert.rejects(rewards.begin(request, draft => takeCombatLoadout(draft, [SPIRIT])), /Blocked save/);
  assert.ok(t.village.snapshot().village.buff);
  t.reject(false);
  const loadout = await rewards.begin(request, draft => takeCombatLoadout(draft, [SPIRIT]));
  assert.equal(loadout[SPIRIT].energy, 30);
  assert.equal(loadout[SPIRIT].attack, 6);
  assert.equal(loadout[SPIRIT].rank, 2);
  assert.equal(t.village.snapshot().village.buff, null);
  const combat = new Combat(99, 'forest', [SPIRIT], loadout);
  combat.dispatch({ type: 'action', action: 'skill1' });
  combat.advance(100);
  assert.deepEqual(replayCombat(combat.replay()).snapshot(), combat.snapshot());
  const v1 = new Combat(19, 'forest', [SPIRIT], {}, 1);
  v1.advance(80);
  assert.equal(replayCombat(v1.replay()).replay().hash, v1.replay().hash);
  assert.equal(Object.keys(RECIPES).length,9);
  for (const id of Object.keys(FISH)) assert.ok(Object.values(RECIPES).some(r=>r.ingredients[id]));
});
