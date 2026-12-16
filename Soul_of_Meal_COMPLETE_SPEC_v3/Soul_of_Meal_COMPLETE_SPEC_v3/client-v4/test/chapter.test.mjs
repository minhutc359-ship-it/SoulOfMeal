import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { SaveStore } from '../src/core/save.ts';
import { chapter } from '../src/tower/first-feast.ts';
import { generateFloor,validateFloor } from '../src/tower/world.ts';
import { battleFor,openRun,saveRun,reachFloor,nextFloor,restoreCheckpoint } from '../src/tower/save.ts';
import { VillageService } from '../src/village/service.ts';
import { guidance } from '../src/village/supper.ts';
import { fishFor } from '../src/village/fishing.ts';
import { practiceMove,trainingTable } from '../src/strategy/lessons.js';
import { planAdvice,roundAdvice } from '../src/strategy/advice.js';

async function fixture(seal='ward'){
  const values=new Map();
  const store=new SaveStore({getItem:k=>values.get(k)??null,setItem:(k,v)=>values.set(k,v)});
  await store.open('new');
  const initial=await openRun(store,'adventure',6187,'chr_bunbo_holinh',true,0,seal);
  let now=4000000;
  const village=new VillageService(store,()=>now);
  return {store,initial,village,advance:ms=>now+=ms,save:()=>store.inspect().save};
}
const warp=(b,p)=>Object.assign(b.hero,{x:p.x,y:p.y,safe:p.surface,grounded:p.surface});
test('Chapter I retains its ten objectives across seeds and preserves older active maps',async()=>{
  for(let seed=1;seed<=125;seed++)for(const [i,row] of chapter.entries()){
    const map=generateFloor(seed,i+1);
    assert.ok(validateFloor(map));
    assert.equal(map.type,row.type);
    if(i===8)assert.equal(map.landmarks.filter(l=>l.type==='echo').length,2);
  }
  const {initial,store}=await fixture();
  const old={...initial,version:3,floor:6};
  delete old.build.seal;
  const prev=await saveRun(store,reachFloor(old,battleFor(old)));
  const resumed=await openRun(store,'adventure',1,old.hero,false);
  assert.equal(resumed.id,prev.id);
  assert.deepEqual(battleFor(resumed).map,generateFloor(old.seed,6,false,3));
  assert.equal(restoreCheckpoint({...resumed,ended:true}).build.seal,'ward');
});
test('Staged objectives, portal saves, first supper, spring and floor 11 checkpoint', async()=>{
  const {initial,store,village,save}=await fixture('ember');
  let run=initial;
  for(let i=1;i<=10;i++){
    const b=battleFor(run);
    assert.equal(b.map.floor,i);
    const item=b.map.landmarks.find(l=>l.id===({2:'key',3:'shrine',6:'key',7:'chest',9:'rest'})[i]);
    if(item){warp(b,item);b.interact(item);}
    for(const foe of b.enemies)foe.hp=0;
    const before=b.build.points,gold=b.build.gold;
    warp(b,b.map.portal);
    b.advance(1);
    assert.equal(b.state.end,'cleared','floor '+i);
    if(i===6) assert.equal(b.build.points,before+1);
    if(i===8) assert.equal(b.build.gold,gold+24);
    b.state.ready=true;
    run=await saveRun(store,reachFloor(run,b));
    run=await saveRun(store,nextFloor(run,b));
  }
  assert.equal(run.checkpoint.floor,11);
  assert.equal(run.checkpoint.build.seal,'ember');
  assert.equal(save().inventory.stacks.shiitake,1);
  assert.equal(guidance(save())[2],'kitchen');
  assert.ok((await village.reserveRecipe('mushroom_soup','soup',11)).ok);
  assert.ok((await village.finishRecipe('soup',2)).ok);
  assert.equal(guidance(save())[2],'bag');
  assert.ok((await village.serveGuest()).ok);
  assert.equal((await village.serveGuest()).ok,false);
  assert.equal(save().inventory.stacks.forest_herb,2);
  assert.ok((await village.startFishing('spring',false,'line',71)).ok);
  assert.ok((await village.finishFishing('line',fishFor(71,'spring',false))).ok);
  assert.equal(guidance(save())[2],'tower');
  await saveRun(store,run);
  assert.equal(save().inventory.stacks.shiitake??0,0);
});
test('Chapter seals only consume direct hits and guard has a cooldown',async()=>{
  const {initial}=await fixture();
  const b=battleFor(initial), u=b.enemies[0];
  u.hp=u.maxHp=10000;
  b.hero.cast={chain:2};
  const hit=(el='neutral',direct=true)=>b.hurtEnemy(u,20,el,false,direct);
  hit();
  assert.equal(b.hero.shield,Math.ceil(b.power.hp*.10));
  b.hero.shield=0;
  hit();
  assert.equal(b.hero.shield,0);
  b.build.seal='ember';
  for(let i=0;i<4;i++)hit();
  assert.equal(u.sparks,3);
  hit('neutral',false);
  assert.equal(u.sparks,3);
  hit('fire');
  assert.equal(u.sparks,0);
  b.build.seal='riposte';
  b.hero.dashEnd=b.hero.immune=10;
  b.hurtHero(25,'fire');
  assert.equal(b.hero.riposteUntil,180);
  hit('neutral',false);
  assert.equal(b.hero.riposteUntil,180);
  hit();
  assert.equal(b.hero.riposteUntil,0);
});
test('Manual orders remain reserved across a pause until closed',async()=>{
  const {store,village:v,advance,save}=await fixture();
  await store.transact(s=>{s.inventory.stacks.mushroom_soup=3;s.quest.liliaReturned=true;return {changed:true,value:null};});
  assert.ok((await v.openRestaurant(['mushroom_soup'],{cook:null,server:null},'manual',123,true)).ok);
  assert.ok((await v.pauseShift('manual',true)).ok);
  const deadline=()=>v.snapshot().village.restaurant.orders[0].deadline;
  const original=deadline();
  advance(120000);
  await v.sync();
  assert.equal((await v.packTower('mushroom_soup',0)).ok,false);
  assert.equal((await v.prepareMeal('mushroom_soup',0)).ok,false);
  assert.equal(save().inventory.stacks.mushroom_soup,3);
  assert.ok((await v.pauseShift('manual',false)).ok);
  assert.equal(deadline(),original+120000);
  await v.closeRestaurant('manual');
  assert.ok((await v.packTower('mushroom_soup',0)).ok);
});
test('Batch harvest and mastered recipe never duplicate produce',async()=>{
  const {village:v,advance,save}=await fixture();
  for (const [i,crop] of ['shiitake','scallion'].entries()){
    assert.ok((await v.plant(i,crop,crop)).ok);
    await v.water(i,crop);
  }
  advance(360000);
  assert.ok((await v.harvestAll(['shiitake','scallion'])).ok);
  assert.equal((await v.harvestAll(['shiitake','scallion'])).ok,false);
  assert.equal((await v.cookQuick('mushroom_soup')).ok,false);
  await v.reserveRecipe('mushroom_soup','cook',4);
  await v.finishRecipe('cook',2);
  assert.ok((await v.cookQuick('mushroom_soup')).ok);
  assert.equal(save().inventory.stacks.mushroom_soup_q1,1);
  assert.equal((await v.cookQuick('mushroom_soup')).ok,false);
});
test('Practice puzzles have winning and losing moves resolved by TCG',async()=>{
  const cards=JSON.parse(await readFile(new URL('../../examples/cards/cards.catalog.json',import.meta.url)));
  const play=(i,...moves)=>moves.reduce(practiceMove,trainingTable(cards,i)).players;
  assert.equal(play(1,'card_hearth_pepper','strike')[1].hp,0);
  assert.equal(play(1,'card_demo_01')[1].hp,340);
  assert.ok(play(2,'card_trap_mirror')[0].hp>0);
  assert.equal(play(2,'pass')[0].hp,0);
  assert.equal(play(3,'card_demo_12')[1].hp,0);
  assert.equal(play(3,'card_demo_17')[1].hp,40);
});
test('Coach explains first casualty and available two-star purchase',()=>{
  const u={id:'a',display_name:'Lilia',star:1,job:'mage',cost:1};
  assert.match(roundAdvice([{...u,fellAt:45}]),/1,5.*hàng sau/);
  assert.match(planAdvice({board:[u],bench:[u],shop:[u],gold:10,level:2}),/ghép 2 sao.*Lãi hiện tại \+1/);
});
