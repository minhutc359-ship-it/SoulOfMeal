import assert from 'node:assert/strict';
import { adventureRewards, FOREST_REWARD } from '../src/adventure/progress.ts';
import { ADVENTURE_RULES } from '../src/adventure/content.ts';
import { SaveStore } from '../src/core/save.ts';
import { VillageService } from '../src/village/service.ts';

const spirit = 'chr_bunbo_holinh';
const minutes = [30, 60, 120];

async function simulate(duration, mixed) {
  const storage = new Map();
  const saves = new SaveStore({ getItem: key => storage.get(key) ?? null, setItem: (key, raw) => storage.set(key, raw) });
  let now = 1_000_000;
  await saves.open('new');
  await saves.transact(save => {
    save.quest.forestMemory = 'completed';
    save.quest.herbBrothRecipe = true;
    Object.assign(save.profile, { gold: 220, experience: 120, essence: 29, level: 2 });
    return { changed: true, value: null };
  });

  const service = new VillageService(saves, () => now);
  const rewards = adventureRewards(saves);
  const start = now;
  let count = 0;
  let orders = 0;
  let cultivated = 0;
  let cooked = 0;
  let forestRuns = 0;
  let revenue = 0;
  let costs = 0;
  let forestGold = 0;
  const gold = () => saves.inspect().save.profile.gold;
  const complete = async result => assert.equal((await result).ok, true);

  while (now - start < duration * 60_000) {
    const cycle = count++;
    if (mixed && cycle % 2 === 1) {
      const id = `forest-${cycle}`;
      await rewards.begin({ id, seed: cycle, modeId: 'forest', rulesVersion: ADVENTURE_RULES, rewardTableId: FOREST_REWARD });
      const outcomeHash = await rewards.finish(id, ADVENTURE_RULES, { result: 'won' });
      const receipt = await rewards.grantReward({ attemptId: id, rulesVersion: ADVENTURE_RULES, rewardTableId: FOREST_REWARD, outcomeHash });
      forestGold += receipt.lines.find(line => line.kind === 'gold').amount;
      forestRuns++;
    } else {
      const initial = gold();
      await complete(service.plant(0, 'red_rice', `rice-${cycle}`));
      await complete(service.plant(1, 'ginger', `ginger-${cycle}`));
      costs += initial - gold();
      await complete(service.water(0, `rice-${cycle}`));
      await complete(service.water(1, `ginger-${cycle}`));
      now += 45_000;
      await complete(service.harvest(0, `rice-${cycle}`));
      await complete(service.harvest(1, `ginger-${cycle}`));
      cultivated += 4;
      for (let plate = 0; plate < 2; plate++) {
        const id = `rice-meal-${cycle}-${plate}`;
        await complete(service.reserveRecipe('ginger_rice', id, plate));
        await complete(service.finishRecipe(id, 1));
        cooked++;
      }
      await complete(service.openRestaurant(['ginger_rice'], { cook: spirit, server: null }, `shift-${cycle}`, cycle));
      now += 110_000;
      await service.sync();
      const table = service.snapshot().village.restaurant;
      orders += table.orders.filter(item => item.status === 'served').length;
      revenue += table.orders.reduce((sum, order) => sum + order.payout, 0);
    }
    const deadline = start + count * 5 * 60_000;
    now = Math.max(now, deadline);
  }

  const provisioned = gold();
  await complete(service.craftGear('spice_blade'));
  await complete(service.equipGear('spice_blade', spirit));
  await complete(service.rankUp(spirit));
  costs += provisioned - gold();
  const final = saves.inspect().save;
  assert.equal(final.profile.gold, 220 + revenue + forestGold - costs);
  return { duration, path: mixed ? 'forest-and-village' : 'village', cultivated, cooked, orders, forestRuns,
    revenue, forestGold, costs, gold: final.profile.gold, xp: final.profile.experience, level: final.profile.level };
}

const scenarios = await Promise.all(minutes.flatMap(time => [simulate(time, false), simulate(time, true)]));
console.table(scenarios);
