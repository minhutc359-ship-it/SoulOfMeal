import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { SaveStore } from '../src/core/save.ts';
import { battleFor,openRun,saveRun,reachFloor,nextFloor,towerStatus } from '../src/tower/save.ts';
import { generateFloor,validateFloor,detourFor } from '../src/tower/world.ts';
import { river,riverScene } from '../src/tower/river.ts';
import { newBuild,SKILLS } from '../src/tower/progression.ts';
import { HEROES,signature } from '../src/tower/heroes.ts';
import { TowerBattle } from '../src/tower/combat.ts';
import { VillageService } from '../src/village/service.ts';
import { guestAdvice } from '../src/village/invitations.ts';
import { tactics,lineUp } from '../src/strategy/tactics.js';
import { trainingTable,practiceMove } from '../src/strategy/lessons.js';
import { createChessRun, buyChessOffer, placeChessUnit } from '../../client/src/modes/autoChess.js';

async function fixture(){
  let time=1_000_000;
  const values=new Map();
  const store=new SaveStore({getItem:k=>values.get(k)??null,setItem:(k,v)=>values.set(k,v)});
  await store.open('new');
  const run=await openRun(store,'adventure',89,HEROES[0].id,true);
  const village=new VillageService(store,()=>time);
  return {store,run,village,save:()=>store.inspect().save,advance:ms=>time+=ms};
}
const at=(b,p)=>Object.assign(b.hero,{x:p.x,y:p.y,grounded:p.surface,safe:p.surface});
const read=async path=>JSON.parse(await readFile(new URL('../../examples/'+path+'.json',import.meta.url)));
test('Twenty authored floors keep their goals and branches valid over 512 seeds',()=>{
  assert.equal(river.length,20);
  for(let seed=0;seed<512;seed++)for(const [i,episode] of river.entries()){
    const floor=i+11,map=generateFloor(seed,floor);
    assert.equal(map.type,episode.type);
    assert.ok(validateFloor(map));
    assert.equal(riverScene(map),episode);
    assert.equal(map.landmarks.filter(m=>m.type==='key').length,episode.seals??0);
    if(episode.layout)assert.equal(map.layout,episode.layout);
    if(map.type==='survival')for(const e of map.encounters)assert.equal(e.home,map.route[e.wave+1].id);
    if(detourFor(floor)){
      const side=generateFloor(seed,floor,false,5,detourFor(floor));
      assert.equal(riverScene(side),undefined);
      assert.ok(validateFloor(side));
    }
  }
});
test('V4.5 resumes unchanged on generator 4 and changes generator only after the gate',async()=>{
  const {store,run}=await fixture();
  const old={...run,version:4,floor:17};
  const original=battleFor(old);
  original.advance(10);
  const saved=await saveRun(store,reachFloor(old,original));
  const resumed=await openRun(store,'adventure',312,run.hero,false);
  assert.deepEqual(battleFor(resumed).map,original.map);
  assert.deepEqual(resumed.state,saved.state);
  assert.equal(riverScene(original.map),undefined);
  at(original,original.map.portal);
  Object.assign(original.state,{ready:true,end:'cleared'});
  const next=await saveRun(store,nextFloor(resumed,original));
  assert.equal(next.version,5);
  assert.equal(battleFor(next).map.type,'challenge');
});
test('Marks are idempotent across reload, last mark starts an optional timed delivery',async()=>{
  for(const floor of [12,16,22,26]){
    const {store,run}=await fixture();
    let r={...run,floor},b=battleFor(r);
    const marks=b.map.landmarks.filter(n=>n.type==='key').reverse();
    for(const [index,mark] of marks.entries()){
      assert.equal(b.state.deliveryEnd,undefined);
      const key=b.map.landmarks.find(n=>n.id===mark.id);
      at(b,key); b.interact(key);
      assert.equal(b.interact(key),undefined);
      assert.equal(b.objective.done,index+1);
      assert.equal(b.objective.complete,index+1===marks.length);
      r=await saveRun(store,reachFloor(r,b));
      b=battleFor(towerStatus(store).runs.adventure);
    }
    const timed=floor%10===6;
    assert.equal(b.state.deliveryEnd,timed?1080:undefined);
    const before=b.build.points;
    if(floor===26)b.state.tick=1081;
    at(b,b.map.portal);b.advance(1);
    assert.equal(b.state.end,'cleared');
    assert.equal(b.build.points,before+Number(floor===16));
  }
});
test('Warning snapshots persist, jumping dodges a quake and the second quake hits on landing',async()=>{
  const {store,run}=await fixture();
  const r={...run,floor:20},b=battleFor(r);
  const boss=b.enemies[0];
  Object.assign(boss,{phase:2,ready:0,count:1});
  at(b,{x:boss.x-100,y:boss.y,surface:boss.home});
  b.advance(1);
  assert.equal(b.state.warnings.length,2);
  const first=b.state.warnings[0].hit;
  b.advance(first-12-b.tick);
  await saveRun(store,reachFloor(r,b));
  const replay=battleFor(towerStatus(store).runs.adventure);
  assert.deepEqual(replay.state.warnings,b.state.warnings);
  replay.inputState({motion:0,jump:true,dash:false});
  const hp=replay.hero.hp;
  replay.advance(12);
  assert.equal(replay.hero.hp,hp);
  assert.equal(replay.state.warnings.length,1);
  replay.advance(50);
  assert.ok(replay.hero.hp<hp);
  assert.equal(replay.state.warnings.length,0);
});
test('Lotus telegraphs leave a safe gap and never follow a moving target',()=>{
  function scenario(delta){
    const b=new TowerBattle(generateFloor(123,30),newBuild(),false);
    const boss=b.enemies[0];
    Object.assign(boss,{phase:2,ready:0,count:1});
    at(b,{x:boss.x-110,y:boss.y,surface:boss.home});
    b.advance(1);
    assert.equal(b.state.warnings.length,3);
    const hit=b.state.warnings[0].hit;
    b.hero.x+=delta;
    const hp=b.hero.hp;
    b.advance(hit-1);
    return hp-b.hero.hp;
  }
  assert.ok(scenario(0)>0);assert.equal(scenario(52),0);
});
test('All five spirits can trigger their own signature with no repeated procs',()=>{
  const talents=new Set();
  for(const hero of HEROES){
    const kit=signature(hero.id);
    assert.ok(SKILLS[kit.ultimate].ultimate && !SKILLS[kit.skill].ultimate);
    const build=newBuild();build.skills=[kit.skill];
    const b=new TowerBattle(generateFloor(12,1),build,false,undefined,undefined,hero.id);
    const enemy=b.enemies[0];enemy.hp=1000;
    Object.assign(b.hero,{mana:0,hp:1,dashReady:250,cast:{chain:2}});
    b.hero.cooldowns[kit.skill]=160;
    b.hurtEnemy(enemy,20,'neutral',false);
    b.hurtEnemy(enemy,20,'neutral',false);
    const emitted=b.drain().filter(e=>e.label===kit.name);
    assert.equal(emitted.length,1);talents.add(emitted[0].fx);
    assert.equal(b.hero.cooldowns.signature,360);
    if(hero.floor===10)assert.ok(b.hero.hp>1);
    if(hero.floor===20)assert.equal(enemy.statuses.slow,120);
    if(hero.floor===30)assert.ok(b.hero.shield>0);
    if(hero.floor===40)assert.equal(b.hero.dashReady,0);
  }
  assert.equal(talents.size,5);
});
test('Both guests grant lasting benefits once, with no extra crops or fishing bait charged',async()=>{
  const {store,run,save,village:v,advance}=await fixture();
  let r=run;
  for(const [floor,dish] of [[20,'ginger_rice'],[30,'lotus_porridge']]){
    r=await saveRun(store,{...r,floor,reached:floor,cleared:true});
    r=await saveRun(store,r);
    assert.equal(save().inventory.stacks.red_rice,1);
    assert.equal(guestAdvice(save())[2],'kitchen');
    assert.ok((await v.reserveRecipe(dish,dish,39)).ok);
    await v.finishRecipe(dish,2);
    assert.equal(guestAdvice(save())[2],'bag');
    assert.ok((await v.shareSupper(dish)).ok);
    assert.equal((await v.shareSupper(dish)).ok,false);
  }
  await v.plant(0,'red_rice','rice');await v.water(0,'rice');advance(40000);
  await v.harvest(0,'rice');
  assert.equal(save().inventory.stacks.red_rice,3);
  const bait=save().inventory.stacks.scallion;
  assert.ok((await v.startFishing('spring',true,'fishing',12)).ok);
  assert.equal(save().inventory.stacks.scallion,bait);
});
test('A special guest cannot take a dish already promised to the inn',async()=>{
  const {store,run,village:v}=await fixture();
  await saveRun(store,{...run,floor:20,reached:20,cleared:true});
  await store.transact(s=>{s.inventory.stacks.ginger_rice=3;return {changed:true,value:null};});
  assert.ok((await v.openRestaurant(['ginger_rice'],{cook:null,server:null},'shift',22,true)).ok);
  assert.equal((await v.shareSupper('ginger_rice')).ok,false);
  await v.closeRestaurant('shift');
  assert.ok((await v.shareSupper('ginger_rice')).ok);
});
test('Tactical hints ignore hidden information and use only legal strike targets',async()=>{
  const catalog=await read('cards/cards.catalog');
  const match=practiceMove(trainingTable(catalog,1),'card_hearth_pepper');
  const snapshot=structuredClone(match);
  const info=tactics(match);
  assert.ok(info.options.some(o=>o.detail.includes('340')));
  assert.deepEqual(match,snapshot);
  match.players[1].hand=[{display_name:'secret'}];
  match.players[1].traps=[{card:{display_name:'secret'}}];
  assert.deepEqual(tactics(match),info);
  const combo=tactics(trainingTable(catalog,3));
  assert.deepEqual(combo.elements.map(e=>e.spell),[true,true,false]);
});
test('Formation presets preserve every piece and all resources',async()=>{
  const {units}=await read('auto_chess/units'),config=await read('auto_chess/shop_odds');
  let run=createChessRun(units,config,2077);
  for(let i=0;i<2;i++)run=placeChessUnit(buyChessOffer(run,i),0,3,i);
  for(const style of ['spread','left','right']){
    const result=lineUp(run,style);
    assert.equal(result.gold,run.gold);
    assert.deepEqual(result.bench,run.bench);
    assert.deepEqual(result.board.map(u=>u.id),run.board.map(u=>u.id));
    assert.equal(new Set(result.board.map(u=>[u.x,u.y].join())).size,2);
    assert.deepEqual(lineUp(result,style).board,result.board);
  }
});
