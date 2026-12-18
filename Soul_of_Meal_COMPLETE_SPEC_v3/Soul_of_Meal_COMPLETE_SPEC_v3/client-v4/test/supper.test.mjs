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
  assert.equal(shapes.size,13);
  for(const id of ['steps','courts','levee','lotus'])assert.ok(shapes.has(id));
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

test('Optional paths are deterministic, traversable and excluded from shared challenge modes',async()=>{
  const {detourFor}=await import('../src/tower/world.ts');
  const {nextFloor}=await import('../src/tower/save.ts');
  const {store}=await fixture();
  for(const floor of [3,5,7,9,13,25,67,109,1003]){
    const path=detourFor(floor);
    for(let seed=0;seed<128;seed++){
      const map=generateFloor(seed,floor,false,3,path);
      assert.equal(validateFloor(map),true);
      assert.equal(map.fallback,false);
      assert.equal(map.landmarks.filter(n=>n.type==='echo').length,2);
      assert.notEqual(map.seed,generateFloor(seed,floor).seed);
      if(path==='moon'){
        const key=map.landmarks.find(n=>n.type==='key');
        assert.ok(map.surfaces.find(s=>s.id===key.surface).ledge);
        assert.ok(map.landmarks.some(n=>n.type==='well'&&n.surface===map.route[0].id));
      }else{
        assert.ok(map.encounters[0].affixes.length);
        assert.ok(map.hazards.length);
      }
    }
    assert.throws(()=>generateFloor(1,floor,true,3,path));
    assert.throws(()=>generateFloor(1,floor,false,2,path));
  }
  assert.throws(()=>generateFloor(1,10,false,3,'moon'));
  for(const mode of ['adventure','daily','hardcore']){
    const run={...await openRun(store,mode,111,hero,true),floor:2};
    const b=battleFor(run);
    Object.assign(b.state,{ready:true,end:'cleared'});
    Object.assign(b.hero,b.map.portal);
    assert.throws(()=>nextFloor(run,b,'moon'));
    if(mode!=='adventure') {
      assert.throws(()=>nextFloor(run,b,'lantern'));
      await assert.rejects(saveRun(store,{...run,floor:3,detour:'lantern'}));
      continue;
    }
    const next=await saveRun(store,nextFloor(run,b,'lantern'));
    const branch=battleFor(readTower(store.inspect().save.modes.infiniteTower).runs.adventure);
    assert.deepEqual(branch.map,battleFor(next).map);
    assert.equal(restoreCheckpoint({...next,ended:true}).detour,null);
    Object.assign(branch.state,{ready:true,end:'cleared'});
    Object.assign(branch.hero,branch.map.portal);
    const out=nextFloor(next,branch);
    assert.equal(out.detour,null);
    assert.deepEqual(battleFor(out).map,generateFloor(run.seed,4));
  }
});

test('Lantern bridges bring on their own reserves only after the previous pair falls', async()=>{
  const {store}=await fixture();
  const run={...await openRun(store,'adventure',0x1823,hero,true),floor:113,detour:'lantern'};
  const b=battleFor(run);
  const home=b.map.route[1].id;
  const defenders=()=>b.activeEnemies.filter(e=>e.home===home && e.hp>0);
  const next=b.enemies.filter(e=>e.home===home&&e.wave===1);
  assert.equal(defenders().length,2);
  assert.equal(next.length,2);
  for(const enemy of defenders()) Object.assign(enemy,{hp:0,dead:0});
  b.advance(20);assert.equal(defenders().length,0);
  b.advance(10);assert.deepEqual(defenders(),next);
  assert.ok(next.every(e=>e.ready>b.tick));
  const restored=battleFor(await saveRun(store,reachFloor(run,b)));
  assert.deepEqual(restored.activeEnemies,b.activeEnemies);
  assert.equal(restored.objective.complete,false);
});

test('The journal credits unique pages and gifts Canh nguyệt sen ingredients once across saves and runs',async()=>{
  const {store,save}=await fixture();
  for(let attempt=0;attempt<2;attempt++){
    let run=await openRun(store,'adventure',42,hero,true);
    for(const [floor,detour] of [[1,null],[2,null],[3,'lantern'],[5,'moon']]){
      run={...run,floor,state:null,detour};
      const b=battleFor(run);
      const before=structuredClone(b.build);
      for(const n of b.map.landmarks.filter(n=>n.type==='echo')){
        Object.assign(b.hero,n,{grounded:n.surface});
        assert.ok(b.interact(n));
        run=await saveRun(store,reachFloor(run,b));
      }
      if(detour==='moon')assert.equal(b.build.points,before.points+1);
      if(detour==='lantern'){
        assert.ok(b.build.gold>=before.gold+24);
        assert.match(b.build.lastFind.item,/^relic[.]special/);
      }
      run=await saveRun(store,run);
      if(!attempt && floor<5)assert.equal(save().inventory.stacks.moon_koi,undefined);
    }
    const record=readTower(save().modes.infiniteTower);
    assert.deepEqual(record.memories,['bowl0','bowl1','bowl2']);
    assert.equal(save().inventory.stacks.moon_koi,1);
    assert.equal(save().inventory.stacks.lotus,1);
    assert.deepEqual(readTower({...record,memories:['bowl1','bowl1','bad']}).memories,['bowl1']);
  }
});

test('Manual service checks stock, deadlines, dish, shift id and concurrent duplicate taps',async()=>{
  const {store,save}=await fixture();
  let now=10_000;
  const v=new VillageService(store,()=>now);
  const start=(id)=>v.openRestaurant(['ginger_rice','mushroom_soup'],{cook:null,server:null},id,123,true);
  assert.equal((await start('locked')).ok,false);
  await store.transact(s=>{s.quest.liliaReturned=true;return{changed:true,value:null};});
  assert.equal((await start('empty')).ok,false);
  await store.transact(s=>{s.inventory.stacks.ginger_rice=1;return{changed:true,value:null};});
  assert.equal((await start('manual')).ok,true);
  const before=save().profile.gold;
  const shift=()=>v.snapshot().village.restaurant;
  assert.equal((await v.serveTable('manual',0,'mushroom_soup')).ok,false);
  assert.equal((await v.serveTable('older',0,'ginger_rice')).ok,false);
  now+=5000;await v.sync();
  assert.equal(save().profile.gold,before);
  assert.equal(save().inventory.stacks.ginger_rice,1);
  const served=await Promise.all([1,2].map(()=>v.serveTable('manual',0,'ginger_rice')));
  assert.equal(served.filter(r=>r.ok).length,1);
  assert.equal(save().profile.gold,before+shift().orders[0].payout);
  assert.equal((await v.serveTable('manual',1,'mushroom_soup')).ok,true);
  assert.equal(save().inventory.stacks.mushroom_soup_q2,1);
  now+=80000;
  assert.equal((await v.serveTable('manual',2,'mushroom_soup')).ok,false);
  assert.equal(shift().open,false);assert.equal(shift().orders[2].status,'expired');
  assert.equal(save().inventory.stacks.mushroom_soup_q2,1);
});
