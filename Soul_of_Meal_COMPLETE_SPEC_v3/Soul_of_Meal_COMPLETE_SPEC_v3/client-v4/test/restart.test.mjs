import test from 'node:test';
import assert from 'node:assert/strict';
import { SaveStore, BACKUP_KEY, LEGACY_KEY, SAVE_KEY, RESTART_KEY } from '../src/core/save.ts';
import { hasGuestData, restartLocal, clearGameCache } from '../src/core/restart.ts';

const storage = () => {
  const items = new Map();
  return {
    getItem: k => items.get(k) ?? null,
    setItem: (k,v) => items.set(k, v),
    removeItem: k => items.delete(k),
  };
};
test('A restart never restores the backup or imports old gold from the retained strategy guest', async () => {
  const device=storage(), store=new SaveStore(device);
  await store.open('new');
  await store.transact(draft=>{
    draft.profile.gold=9876;
    draft.modes.infiniteTower={best:32};
    return {changed:true};
  });
  assert.ok(device.getItem(BACKUP_KEY));
  const old=JSON.stringify({version:2,player:{gold:5000}});
  device.setItem(LEGACY_KEY,old);
  device.setItem('soul-of-meal.tower.keys','custom');
  device.setItem('soul-of-meal.v4.music-muted','true');
  restartLocal(device,false,null);
  assert.equal(store.inspect().kind,'empty');
  assert.equal(device.getItem(LEGACY_KEY),old);
  for(const key of [SAVE_KEY,BACKUP_KEY,'soul-of-meal.tower.keys','soul-of-meal.v4.music-muted'])assert.equal(device.getItem(key),null);
  const started=await store.open('new');
  assert.equal(started.profile.gold,120);
  assert.equal(started.modes.infiniteTower,undefined);
  assert.throws(()=>restartLocal(device,true,null), /Session restarted/);
  assert.equal(store.inspect().kind,'ready');
});
test('Opt-in guest wipe clears both versioned guest slots without deleting unrelated keys',()=>{
  const device=storage();
  for(const key of [LEGACY_KEY,'soul-of-meal.save.v1','soul-of-meal.v4.trap-choice','soul-of-meal.v4.tcg-speed','soul-of-meal.v4.chess-manual','other','soul-of-meal.auth'])device.setItem(key,'original');
  assert.ok(hasGuestData(device));
  restartLocal(device,true,null);
  assert.equal(hasGuestData(device),false);
  for(const key of ['other','soul-of-meal.auth'])assert.equal(device.getItem(key),'original');
});
test('A rejected reset rolls back removed data even with corrupted slots',()=>{
  const device=storage();
  for(const key of [SAVE_KEY,BACKUP_KEY,LEGACY_KEY])device.setItem(key,'corrupt '+key);
  const original=device.setItem;
  device.setItem=(k,v)=>{if(k===RESTART_KEY)throw Error('quota');original(k,v)};
  assert.throws(()=>restartLocal(device,true,null),/quota/);
  for(const key of [SAVE_KEY,BACKUP_KEY,LEGACY_KEY])assert.equal(device.getItem(key),'corrupt '+key);
  assert.equal(device.getItem(RESTART_KEY),null);
});
test('Only the two exact game scopes and their game workers are removed',async()=>{
  const base='https://test.invalid/play/', strategy=base+'strategy/client/', other=base+'other/';
  const key=scope=>'soul-of-meal.practice.v1:'+scope+':7';
  const found=new Set([key(base),key(base)+'x',key(strategy),key(other),'foreign']);
  const removed=[];
  const registration=(scope,script='offline-worker.js')=>({
    scope,active:{scriptURL:scope+script},unregister:async()=>{removed.push(scope);return true}
  });
  const env={
    caches:{keys:async()=>[...found],delete:async k=>found.delete(k)},
    workers:{getRegistrations:async()=>[registration(base),registration(strategy),registration(other),registration(base,'different.js')]},
  };
  assert.equal(await clearGameCache(base+'index.html?p=1',true,env),3);
  assert.deepEqual(removed,[base,strategy]);
  assert.deepEqual([...found],[key(other),'foreign']);
  assert.equal(await clearGameCache(base,false,{}),0);
});
test('Do not race an installing offline worker',async()=>{
  const scope='https://game.invalid/';
  const workers={getRegistrations:async()=>[{scope,installing:{scriptURL:scope+'offline-worker.js'}}]};
  await assert.rejects(clearGameCache(scope,true,{workers}),/installing/);
});
