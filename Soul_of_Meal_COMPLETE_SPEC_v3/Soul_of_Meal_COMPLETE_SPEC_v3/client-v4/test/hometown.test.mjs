import test from 'node:test';
import assert from 'node:assert/strict';
import {SaveStore} from '../src/core/save.ts';
import {VillageService} from '../src/village/service.ts';
import {battleFor,openRun,saveRun,reachFloor,nextFloor,travel,leaveHouse,serveHearth} from '../src/tower/save.ts';
import {villageStep} from '../src/tower/hometown.ts';
import {nearest,signs} from '../src/tower/roads.ts';
import {act,tracker} from '../src/tower/errands.ts';

const hero='chr_bunbo_holinh';
async function start(){
  const data=new Map();
  const store=new SaveStore({getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v)});
  await store.open('new');
  const run=await openRun(store,'adventure',0x48,hero,true,Date.now(),'ward',true);
  assert.equal(run.roads.here,'town');
  return {store,run,b:battleFor(run),save:()=>store.inspect().save};
}

test('All village signs work in both directions with the live platform physics',async()=>{
  const {b}=await start();
  const goals=signs(b).sort((a,b)=>a.x-b.x);
  for (const t of [...goals,...goals.reverse()]){
    for(let i=0;i<360;i++){
      const {arrived,motion,jump}=villageStep(b,t);
      if(arrived)break;
      b.inputState({motion,jump,dash:false});
      b.advance(1);
    }
    assert.ok(b.hero.grounded);
    assert.equal(nearest(b)?.key,t.key);
  }
  assert.equal(b.hero.hp,b.stats.hp);
});

test('Lilia supplies the first meal once. Taking it upstairs keeps the same run and loadout',async()=>{
  const {store,run,b,save}=await start();
  const count=save().inventory.stacks.shiitake??0;
  assert.ok(act(b,'start'));
  const taken=await saveRun(store,reachFloor(run,b));
  assert.equal(save().inventory.stacks.shiitake,count+1);
  assert.equal(act(b,'start'),'');
  const v=new VillageService(store);
  await store.transact(s=>{s.inventory.stacks.mushroom_soup_q2=2;return {changed:true,value:null};});
  await v.craftGear('spice_blade');await v.equipGear('spice_blade',hero);
  assert.equal((await v.packTower('mushroom_soup',2)).ok,true);
  const outside=await leaveHouse(store,taken);
  await assert.rejects(leaveHouse(store,taken));
  assert.equal(save().quest.parcel,undefined);
  assert.deepEqual(outside.build.supplies.equipment,['spice_blade']);
  assert.equal(outside.build.supplies.meal.quality,2);
  assert.equal(outside.roads.scene.hero.x,b.hero.x);
  const up=await saveRun(store,travel(outside,battleFor(outside),null));
  assert.equal(up.id,run.id);
  assert.equal(up.roads.step,1);
  assert.deepEqual(up.build.supplies,outside.build.supplies);
  assert.equal(save().inventory.stacks.shiitake,count+1);
});

test('Reloading indoors refits once, with no free healing and no loss of the tower position',async()=>{
  const {store,run,b}=await start();
  const upstairs=travel(run,b,null),fight=battleFor(upstairs);
  fight.hero.x=118;fight.hero.hp=29;
  const town=await saveRun(store,travel(upstairs,fight,'town'));
  const v=new VillageService(store);
  await v.craftGear('spice_blade');await v.equipGear('spice_blade',hero);
  const resumed=await openRun(store,'adventure',99,hero,false);
  assert.equal(resumed.id,town.id);
  assert.deepEqual(resumed.build.supplies.equipment,['spice_blade']);
  assert.equal(battleFor(resumed).hero.hp,29);
  const back=travel(resumed,battleFor(resumed),null);
  assert.equal(back.state.hero.x,118);
  assert.equal(back.state.hero.hp,29);
  assert.equal(back.state.enemies.length,upstairs.state.enemies.length);
});

test('The three pages unlock a real meal. Stale tabs cannot spend a second bowl or repeat the reward',async()=>{
  const {store,run,b,save}=await start();
  await assert.rejects(serveHearth(store,run));
  Object.assign(b.roads,{step:9,pages:[2,4,7],archive:true});
  assert.equal(tracker(b).title,'Bữa cháo đoàn viên');
  const invited=await saveRun(store,reachFloor(run,b));
  assert.equal(await serveHearth(store,invited),null);
  await store.transact(s=>{s.inventory.stacks.lotus_porridge_q1=2;return {changed:true,value:null};});
  const before=save().profile.essence;
  const served=await serveHearth(store,invited);
  assert.equal(tracker(battleFor(served)).title,'Lửa làng đã về');
  await assert.rejects(serveHearth(store,invited));
  await assert.rejects(serveHearth(store,served));
  assert.equal(save().inventory.stacks.lotus_porridge_q1,1);
  assert.equal(save().profile.essence,before+3);
  const up=travel(served,battleFor(served),null),battle=battleFor(up);
  Object.assign(battle.hero,{x:battle.map.portal.x,y:battle.map.portal.y,hp:15,mana:3});
  Object.assign(battle.state,{ready:true,end:'cleared'});
  assert.deepEqual(nextFloor(up,battle).life,{hp:39,mana:24});
});
