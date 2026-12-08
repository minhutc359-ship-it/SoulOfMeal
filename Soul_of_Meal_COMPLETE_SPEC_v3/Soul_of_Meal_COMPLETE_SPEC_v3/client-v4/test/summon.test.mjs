import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SaveStore, SAVE_KEY } from '../src/core/save.ts';
import { BANNERS, META, bannerOdds, summon, summonState } from '../src/collection/summon.ts';
import { SPIRITS } from '../src/adventure/content.ts';

async function open() {
  const memory = new Map();
  const saves = new SaveStore({ getItem: k => memory.get(k) ?? null, setItem: (k, v) => memory.set(k, v) });
  await saves.open('new');
  return { saves, read: () => JSON.parse(memory.get(SAVE_KEY)).save };
}

test('main summon rules settle one ten-card receipt exactly once and share roster with combat', async () => {
  const { saves, read } = await open();
  const request = { bannerId: 'newbie_001', count: 10, payment: 'ticket', key: 'starter-pack' };
  const results = await Promise.all([summon(saves, request), summon(saves, request)]);
  assert.deepEqual(results[0], results[1]);
  const state = summonState(read());
  assert.equal(state.wallet.ticket, META.welcomeWallet.ticket - 10);
  assert.equal(state.history.length, 1);
  assert.equal(state.history[0].items.length, 10);
  assert.equal(bannerOdds(state, BANNERS.newbie_001).remaining, 0);
  assert.ok(state.history[0].items.every(item => read().collection.includes(item.id) && SPIRITS[item.id]));
  await assert.rejects(summon(saves, { ...request, count: 1 }), /đã được sử dụng/);
});

test('imported server-owned wallets stay read-only in local V4', async () => {
  const { saves, read } = await open();
  await saves.transact(save => {
    save.legacyArchive = { meta: { serverOwned: true, wallet: { gem: 800, ticket: 4 } } };
    return { changed: true, value: null };
  });
  assert.equal(summonState(read()).wallet.ticket, 4);
  const before = read();
  await assert.rejects(summon(saves, { bannerId: 'standard_001', count: 1, payment: 'ticket', key: 'offline' }), /máy chủ/);
  assert.deepEqual(read(), before);
});
