import assert from 'node:assert/strict';
import test from 'node:test';
import { SaveStore } from '../src/core/save.ts';
import { VillageService } from '../src/village/service.ts';
import { bonuses, guidance, validParcel } from '../src/village/supper.ts';
import { powerOf, newBuild, castTicks, castValue, SKILLS } from '../src/tower/progression.ts';
import { openRun, battleFor, saveRun, reachFloor, restoreCheckpoint, readTower } from '../src/tower/save.ts';
import { generateFloor, validateFloor, move, PHYSICS } from '../src/tower/world.ts';
const hero='chr_bunbo_holinh';
async function fixture(){
  const map=new Map(),store=new SaveStore({getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v)});
  await store.open('new');
  await store.transact(s=>{ s.inventory.stacks={mushroom_soup_q2:2,river_loach:1};return{changed:true,value:null};});
  return {store,v:new VillageService(store),save:()=>store.inspect().save};
}
test('Tower delivery spends once, stays separate from forest, survives defeat and pays a single return gift',async()=>{
  const {store,v,save}=await fixture();
  await v.craftGear('spice_blade');await v.equipGear('spice_blade',hero);await v.rankUp(hero);
  assert.equal((await v.prepareMeal('mushroom_soup',2)).ok,true);
  assert.equal((await v.packTower('mushroom_soup',2)).ok,true);
  assert.equal((await v.packTower('mushroom_soup',2)).ok,false);
  assert.equal(guidance(save())[2],'tower');
  for (const mode of ['hardcore','daily']){
    const other=await openRun(store,mode,11,hero,true);
    assert.equal(other.build.supplies,undefined);
    assert.ok(validParcel(save().quest.parcel));
  }
  const first=await openRun(store,'adventure',99,hero,true);
  assert.equal(save().quest.parcel,undefined);
  assert.equal(save().modes.villageEconomy.buff.quality,2);
  assert.deepEqual(bonuses(first.build.supplies),{hp:0,attack:2,defense:6,energy:0});
  assert.equal(powerOf(first.build).elementPower,1.03);
  assert.deepEqual(restoreCheckpoint({...first,ended:true}).build.supplies,first.build.supplies);
  const original=save().profile.essence;
  const battle=battleFor(first);
  battle.state.ready=true;battle.state.end='cleared';
  const won=await saveRun(store,reachFloor(first,battle));
  assert.equal(save().quest.liliaReturned,true);
  assert.equal(save().profile.essence,original+2);
  await saveRun(store,won);
  assert.equal(save().profile.essence,original+2);
  const fresh=await openRun(store,'adventure',100,hero,true);
  assert.equal(fresh.build.supplies.meal,null);
});
test('A meal can join a running climb once. A second packed meal can be recovered or saved for a new run',async()=>{
  const {store,v,save}=await fixture();
  const first=await openRun(store,'adventure',77,hero,false);
  await v.packTower('mushroom_soup',2);
  const resume=await openRun(store,'adventure',23,hero,false);
  assert.equal(resume.id,first.id);
  assert.equal(resume.build.supplies.meal.quality,2);
  await assert.rejects(saveRun(store,first));
  await v.packTower('mushroom_soup',2);
  await openRun(store,'adventure',17,hero,false);
  assert.ok(validParcel(save().quest.parcel));
  await v.unpackTower();await v.unpackTower();
  assert.equal(save().inventory.stacks.mushroom_soup_q2,1);
  const gold=save().profile.gold;
  await v.sellFish('river_loach');await v.sellFish('river_loach');
  assert.equal(save().profile.gold,gold+5);
});
test('Old version 2 keeps floor geometry and reads without a village loadout',async()=>{
  const {store}=await fixture();
  const run=await openRun(store,'adventure',22,hero,true);
  delete run.build.supplies;run.version=2;
  const current=readTower({runs:{adventure:run}}).runs.adventure;
  assert.deepEqual(battleFor(current).map,generateFloor(22,1,false,2));
  assert.equal(battleFor(current).map.landmarks.filter(n=>n.type==='echo').length,0);
  assert.equal(readTower({runs:{adventure:{...run,build:{...run.build,supplies:{meal:{quality:4},rank:9}}}}}).runs.adventure,undefined);
});
test('Every new loft pair is directly jumpable in both directions using the complete collision set',()=>{
  const shapes=new Set();
  for(let seed=0;seed<128;seed++)for(let floor=1;floor<=40;floor++){
    const map=generateFloor(seed,floor);
    shapes.add(map.layout);
    assert.ok(validateFloor(map));
    const path=map.surfaces.filter(s=>s.id.startsWith('loft'));
    if(!path.length)continue;
    assert.equal(path.length,2);
    for(const [a,b,dir] of [[path[0],path[1],1],[path[1],path[0],-1]]){
      const start=dir===1?a.x+a.width-PHYSICS.half:a.x+PHYSICS.half;
      const body={grounded:a.id,x:start,y:a.y,vx:0,vy:0};
      for(let t=0;t<66;t++){
        move(body,map.surfaces,dir*PHYSICS.speed,t===0);
        if(body.grounded)break;
      }
      assert.equal(body.grounded,b.id,seed+' / '+floor+' / '+dir);
    }
  }
  assert.equal(shapes.size,9);
});
test('Twin echoes work in either order and cannot be claimed twice after reloading',async()=>{
  const {store}=await fixture();
  const run=await openRun(store,'adventure',22,hero,true);
  const b=battleFor(run);
  const echoes=b.map.landmarks.filter(n=>n.type==='echo');
  assert.equal(echoes.length,2);
  for(const e of echoes.reverse()){
    Object.assign(b.hero,e,{grounded:e.surface});
    assert.ok(b.interact(e));assert.equal(b.interact(e),undefined);
  }
  assert.equal(b.build.inventory.length,1);assert.equal(b.build.ingredients,2);
  const again=battleFor(await saveRun(store,reachFloor(run,b)));
  assert.equal(again.interact(again.map.landmarks.find(o=>o.id===echoes[1].id)),undefined);
  assert.equal(again.build.inventory.length,1);
});
test('Skill previews follow the combat formula including haste and gear swaps do not create health',async()=>{
  const {store}=await fixture();
  const b=battleFor(await openRun(store,'adventure',22,hero,true));
  const skill=SKILLS.fireball;
  const initial=newBuild();
  assert.equal(castValue(skill,initial),powerOf(initial).attack*skill.power);
  initial.attributes.agility=6;assert.ok(castTicks(skill,initial)<skill.cooldown);
  b.hero.hp=1;b.hero.mana=.5;
  for(let i=0;i<4;i++){
    b.build.gear.relic='relic.special.6.4';b.refreshPower(true);
    delete b.build.gear.relic;b.refreshPower(true);
  }
  assert.ok(Math.abs(b.hero.hp-1)<1e-8);assert.ok(Math.abs(b.hero.mana-.5)<1e-8);
});


test('Receiving dinner at a checkpoint and abandoning the run updates Lilia without losing a second box',async()=>{
  const {store,v,save}=await fixture();
  const initial=await openRun(store,'adventure',78,hero,true);
  await saveRun(store,{...initial,ended:true});
  await v.packTower('mushroom_soup',2);
  const ended=await openRun(store,'adventure',42,hero,false);
  const back=await saveRun(store,restoreCheckpoint(ended));
  assert.equal(back.build.supplies.meal.recipe,'mushroom_soup');
  assert.equal(guidance(save())[2],'tower');
  await openRun(store,'adventure',61,hero,true);
  assert.equal(guidance(save())[2],'bag');
  assert.equal(save().inventory.stacks.mushroom_soup_q2,1);
});

test('Route order chooses one blessing, including after saving between two lotuses', async()=>{
  const {echoGift}=await import('../src/tower/world.ts');
  const {store}=await fixture();
  const covered=new Set();
  for(const floor of [1,2,7,8,9,36,45,65]){
    for(const first of ['echo0','echo1']){
      const run={...await openRun(store,'adventure',0x1823,hero,true),floor};
      const battle=battleFor(run);
      battle.hero.hp=30;battle.hero.mana=0;
      function collect(b,id){
        const node=b.map.landmarks.find(n=>n.id===id);
        Object.assign(b.hero,{x:node.x,y:node.y,grounded:node.surface,safe:node.surface});
        return b.interact(node);
      }
      const other=first==='echo0'?'echo1':'echo0';
      const gift=echoGift(battle.map,first);
      assert.notEqual(gift,echoGift(battle.map,other));covered.add(gift);
      const a=collect(battle,first);
      assert.deepEqual([a.hp,a.mana,a.shield],gift==='health'?[15,0,0]:gift==='mana'?[0,12,0]:[0,0,18]);
      assert.equal(a.item,null);
      const backup=await saveRun(store,reachFloor(run,battle));
      const second=battleFor(backup);
      assert.equal(collect(second,first),undefined);
      const b=collect(second,other);
      assert.deepEqual([b.hp,b.mana,b.shield],[0,0,0]);
      assert.ok(b.item);
      if(floor%7===0)assert.match(b.item,/^relic\.special/);
    }
  }
  assert.equal(covered.size,3);
});
