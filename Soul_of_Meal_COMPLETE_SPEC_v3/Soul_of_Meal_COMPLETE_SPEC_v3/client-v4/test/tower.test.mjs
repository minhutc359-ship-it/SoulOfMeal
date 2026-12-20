import { readFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
import test from 'node:test';
import { generateFloor, validateFloor, scaling, hazardPhase, TYPES } from '../src/tower/world.ts';
import { TowerBattle, actorSprite, bossName, ENEMY_FX } from '../src/tower/combat.ts';
import { BASIC_CHAIN, ELEMENTS, ITEMS, REACTIONS, RUNES, SKILLS, learn, newBuild, offers, runeIssue } from '../src/tower/progression.ts';
import { SaveStore } from '../src/core/save.ts';
import { battleFor, dailySeed, nextFloor, openRun, reachFloor, restoreCheckpoint, saveRun, towerStatus } from '../src/tower/save.ts';

test('tower generation verifies 10,000 seeds at twelve milestones and simulates every floor to 10,000', () => {
  const modes = new Set(), themes = new Set();
  let fallbacks = 0;
  for (const depth of [1,2,3,5,10,11,21,31,50,100,101,10_000]) {
    for (let seed=0;seed<10_000;seed++) {
      const floor = generateFloor(seed,depth,Boolean(seed%2));
      assert.ok(validateFloor(floor),`${seed} @ ${depth}`);
      assert.ok(floor.encounters.length <= 48);
      if (depth%10===0) assert.equal(floor.type,'boss');
      if (depth>1&&depth%10===1) assert.equal(floor.type,'rest');
      modes.add(floor.type);
      themes.add(floor.biome);
      if (floor.fallback) fallbacks++;
    }
  }
  assert.equal(modes.size,Object.keys(TYPES).length);
  assert.equal(themes.size,12);
  assert.ok(fallbacks < 24);
  let previous=0;
  for (let floor=1;floor<=10_000;floor++) {
    const generated=generateFloor(0x6374_610b,floor);
    const value=scaling(floor);
    assert.ok(generated.route.length<=16);
    assert.ok(Number.isFinite(value.hp)&&value.hp>previous);
    previous=value.hp;
  }
  assert.deepEqual(generateFloor(931,99),generateFloor(931,99));
  assert.notDeepEqual(generateFloor(931,99).surfaces,generateFloor(930,99).surfaces);
});

test('new Tower actors must wind up before killing and gates wait for final recovery', () => {
  const map=generateFloor(0x70819122,1);
  const battle=new TowerBattle(map,newBuild(),false);
  const enemy=battle.enemies[0];
  battle.state.enemies.splice(1);
  enemy.hp=1;
  enemy.ready=900;
  const terrain=map.route[1];
  enemy.x=terrain.x+85;
  Object.assign(battle.hero,{x:enemy.x-49,y:enemy.y,grounded:terrain.id,safe:terrain.id});
  battle.inputState({motion:0,jump:false,dash:false,attack:'fireball'});
  battle.advance(3);
  assert.equal(battle.hero.cast,null);
  battle.inputState({motion:0,jump:false,dash:false,attack:'basic'});
  battle.advance(1);
  assert.equal(battle.hero.cast.skill,'basic');
  battle.advance(9);
  assert.equal(enemy.hp,1);
  assert.equal(battle.state.end,null);
  battle.advance(1);
  assert.equal(enemy.hp,0);
  assert.equal(battle.state.end,'cleared');
  assert.equal(battle.settled(),false);
  battle.advance(30);
  assert.equal(battle.settled(),true);
  assert.equal(battle.state.ready,false);
  assert.equal(battle.build.points,0);
  battle.state.ready=true;
  const p=battle.hero.x;
  battle.inputState({motion:1,jump:false,dash:false});
  battle.advance(4);
  assert.ok(battle.hero.x>p);
});

test('published Rune Tree sizes, prereqs and equipment catalog are valid', async () => {
  const registry=JSON.parse(await readFile(new URL('../src/tower/manifests/effects.manifest.json',import.meta.url)));
  assert.equal(Object.keys(RUNES).length,150);
  assert.equal(Object.values(SKILLS).filter(item=>!item.ultimate).length,30);
  assert.equal(Object.values(SKILLS).filter(item=>item.ultimate).length,10);
  assert.equal(Object.keys(ITEMS).length,160);
  assert.equal(REACTIONS.length,10);
  assert.ok(Object.values(SKILLS).every(skill=>Object.hasOwn(registry,skill.fx)));
  assert.ok(REACTIONS.every(reaction=>reaction.fx.every(fx=>Object.hasOwn(registry,fx))));
  for (const element of ELEMENTS) {
    const tree=Object.values(RUNES).filter(node=>node.element===element);
    assert.equal(tree.length,30);
    for (const node of tree) {
      const seen=new Set([node.id]);
      let head=node;
      while (head.requires) {
        assert.ok(!seen.has(head.requires));seen.add(head.requires);
        const parent=RUNES[head.requires];
        assert.ok(parent&&parent.gate<=head.gate&&parent.element===element);
        head=parent;
      }
    }
  }
  const build=newBuild();
  build.primary='ice';build.secondary='wood';build.points=40;
  assert.equal(learn(build,RUNES['ice.skill.0'],4),false);
  assert.equal(learn(build,RUNES['ice.skill.0'],5),true);
  assert.equal(learn(build,RUNES['ice.keystone.0'],10),true);
  assert.equal(learn(build,RUNES['ice.keystone.1'],10),false);
  assert.ok(runeIssue(build,RUNES['wood.ultimate.0'],99));
  assert.deepEqual(offers(111,40,6),offers(111,40,6));
  assert.equal(new Set(offers(111,40,6)).size,3);
});

test('tower saves stable floors, checkpoints and cumulative one-time progression with stale-writer rejection', async () => {
  const memory = new Map();
  const store = new SaveStore({getItem:key=>memory.get(key)??null,setItem:(key,value)=>memory.set(key,value),removeItem:key=>memory.delete(key)});
  await store.open('new');
  const first=await openRun(store,'adventure',57,'chr_goicuon_diepnhi',false);
  assert.equal(first.hero,'chr_bunbo_holinh');
  const b=battleFor(first);b.advance(60);
  const active=await saveRun(store,reachFloor(first,b));
  assert.deepEqual(battleFor(active).state,b.state);
  assert.deepEqual(battleFor(active).map,b.map);
  await assert.rejects(saveRun(store,first),/another tab/);
  const tenth={...active,floor:10,state:null};
  const boss=battleFor(tenth);
  boss.state.end='cleared';boss.state.ready=true;
  Object.assign(boss.hero,boss.map.portal);
  const postBoss=nextFloor(tenth,boss);
  postBoss.state=null;
  const rest=await saveRun(store,postBoss);
  assert.equal(rest.floor,11);
  assert.equal(rest.checkpoint.floor,11);
  const before=store.inspect().save.profile.essence;
  const ended=await saveRun(store,{...rest,ended:true});
  const recovered=await saveRun(store,restoreCheckpoint(ended));
  assert.equal(recovered.ended,false);
  assert.equal(recovered.floor,11);
  assert.equal(store.inspect().save.profile.essence,before);
  assert.equal(towerStatus(store).best,10);
  const now=Date.UTC(2026,11,8,20,0);
  const day=await openRun(store,'daily',0,'chr_bunbo_holinh',true,now);
  assert.equal(day.seed,dailySeed(day.day));
  assert.equal((await openRun(store,'daily',1,'chr_goicuon_diepnhi',true,now)).id,day.id);
  assert.notEqual((await openRun(store,'daily',1,'chr_bunbo_holinh',true,now+86_400_000)).id,day.id);
  assert.equal(store.inspect().save.quest.forestMemory,undefined);
});

test('boss phase guards prevent optimized builds skipping the two tells', () => {
  const battle=new TowerBattle(generateFloor(1309,10),newBuild(),false);
  battle.build.attributes.force=1000;
  battle.refreshPower();
  const enemy=battle.enemies[0];
  enemy.ready=2000;
  const surface=battle.map.route[1];
  Object.assign(battle.hero,{x:enemy.x-37,y:enemy.y,grounded:surface.id,safe:surface.id});
  const attack=() => {
    battle.inputState({attack:'basic',motion:0,jump:false,dash:false});
    battle.advance(61);
  };
  attack();
  assert.equal(enemy.phase,1);
  assert.ok(enemy.hp>0);
  attack();
  assert.equal(enemy.phase,2);
  assert.ok(enemy.hp>0);
  attack();
  assert.equal(enemy.hp,0);
  assert.equal(battle.state.end,'cleared');
  assert.equal(battle.drain().filter(event=>event.type==='phase').length,2);
});

test('two chosen affinities trigger one fusion on contact and respect its internal cooldown', () => {
  const map=generateFloor(4326,1);
  const build=newBuild();
  Object.assign(build,{primary:'ice',secondary:'fire',skills:['frost-nova','flame-slash']});
  const battle=new TowerBattle(map,build,false);
  const enemy=battle.enemies[0];
  battle.enemies.splice(1);
  const surface=map.route[1];
  Object.assign(enemy,{type:'tank',hp:1000,maxHp:1000,x:surface.x+85,ready:900});
  Object.assign(battle.hero,{x:enemy.x-35,y:enemy.y,grounded:surface.id,safe:surface.id});
  const cast=id=>{
    battle.inputState({attack:id,motion:0,jump:false,dash:false});
    battle.advance(45);
  };
  cast('frost-nova');
  assert.equal(enemy.statuses.last,'ice');
  cast('flame-slash');
  assert.ok(enemy.statuses.fusion>battle.tick);
  assert.equal(battle.drain().filter(event=>event.label==='Sốc nhiệt').length,1);
  battle.advance(118);
  cast('frost-nova');
  assert.equal(battle.drain().filter(event=>event.label==='Sốc nhiệt').length,0);
});

test('running jump accepts late ledge inputs and buffers taps just before touchdown', () => {
  const map=generateFloor(4660,1);
  const battle=new TowerBattle(map,newBuild(),false);
  const start=map.route[0];
  const input=(motion,jump=false)=>battle.inputState({motion,jump,dash:false});
  Object.assign(battle.hero,{x:start.x+start.width+6,y:start.y,grounded:start.id});
  input(1);
  battle.advance(3);
  assert.equal(battle.hero.grounded,null);
  const before=battle.hero.x;
  input(1,true);
  battle.advance(2);
  assert.ok(battle.hero.x>before+4);
  assert.ok(battle.hero.y<start.y-9);
  assert.ok(start.y-battle.camera().y<=218);
  assert.equal(battle.drain().filter(event=>event.type==='jump').length,1);

  const landing=map.route[1];
  Object.assign(battle.hero,{x:landing.x+42,y:landing.y-9,vx:0,vy:4,grounded:null});
  input(1,true);
  battle.advance(2);
  assert.equal(battle.hero.grounded,landing.id);
  battle.advance(1);
  assert.equal(battle.hero.grounded,null);
  assert.ok(battle.hero.y<landing.y-5);
  assert.equal(battle.drain().filter(event=>event.type==='jump').length,1);
  battle.advance(10);
  input(1,true);
  battle.advance(11);
  assert.equal(battle.drain().filter(event=>event.type==='jump').length,0);
});

test('all twelve tower biomes resolve distinct boss art and all new action cues exist', async () => {
  const effects=JSON.parse(await readFile(new URL('../src/tower/manifests/effects.manifest.json',import.meta.url)));
  const units=JSON.parse(await readFile(new URL('../src/tower/art/sprites/atlas.json',import.meta.url)));
  const { BIOMES }=await import('../src/tower/world.ts');
  const names=new Set(), ids=new Set();
  for (const biome of BIOMES) {
    const floor={biome};
    const id=actorSprite({type:'boss'},floor);
    ids.add(id);
    names.add(bossName(floor));
    if (id.startsWith('boss_tower_')) assert.equal(Object.keys(units[id].frames).length,4);
  }
  assert.equal(ids.size,BIOMES.length);
  assert.equal(names.size,BIOMES.length);
  assert.ok(ENEMY_FX.every(effect=>Object.hasOwn(effects,effect)));
});

test('landmarks award descriptive one-time loot, support revisits, and keep pending upgrades across floors', () => {
  const map=generateFloor(4660,1);
  const b=new TowerBattle(map,newBuild(),false);
  const chest=map.landmarks.find(node=>node.type==='chest');
  const herbs=map.landmarks.find(node=>node.type==='herbs');
  assert.equal(chest.chest,'gear');
  Object.assign(b.hero,chest);
  assert.equal(b.landmark(),chest);
  const receipt=b.interact();
  assert.equal(receipt.kind,'gear');
  assert.ok(ITEMS[receipt.item]);
  assert.ok(b.build.inventory.includes(receipt.item));
  assert.equal(receipt.gold,20);
  assert.equal(b.interact(),undefined);
  assert.equal(b.build.gold,20);
  Object.assign(b.hero,herbs);
  assert.equal(b.interact().ingredients,3);
  b.state.choices.push(2,3);
  b.state.ready=true;b.state.end='cleared';
  Object.assign(b.hero,map.portal);
  const record={seed:4660,floor:1,mode:'adventure',hero:'chr_bunbo_holinh',reached:0};
  const next=nextFloor(record,b);
  assert.deepEqual(battleFor(next).state.choices,[2,3]);
  const ruin=generateFloor(4660,7);
  assert.equal(ruin.landmarks.find(node=>node.type==='chest').chest,'relic');
  for(const [floor,version] of [[17,4],[37,5]]){
    const lateKinds = new Set(Array.from({length:200},(_,seed)=>generateFloor(seed,floor,false,version).landmarks.find(node=>node.type==='chest')?.chest));
    assert.ok(['supplies','gear','relic'].every(kind=>lateKinds.has(kind)));
  }
  assert.equal(generateFloor(4660,17).landmarks.find(node=>node.type==='chest').chest,'relic');
});

test('basic attacks keep horizontal speed and use the cast direction even when the hero turns', () => {
  const battle=new TowerBattle(generateFloor(4660,1),newBuild(),false);
  const hero=battle.hero;
  battle.inputState({motion:1,jump:false,dash:false,attack:'basic'});
  battle.advance(1);
  const started=hero.x;
  battle.advance(4);
  assert.ok(hero.x>started+11);
  battle.inputState({motion:-1,jump:false,dash:false});
  battle.advance(7);
  assert.equal(hero.facing,-1);
  assert.ok(hero.x<started-7);
  assert.equal(battle.drain().find(event=>event.type==='effect' && event.skill==='basic').direction,1);
});

test('Tower old saves keep the in-progress map and advance into versioned vertical generation', () => {
  const v1=generateFloor(4660,2,false,1), v2=generateFloor(4660,2);
  assert.equal(v1.layout,'approach');
  assert.equal(v2.layout,'ascent');
  assert.ok(v2.portal.y<v2.spawn.y-80);
  assert.equal(v1.seed,v2.seed);
  const record={version:1,seed:4660,floor:2,mode:'adventure',hero:'chr_bunbo_holinh',build:newBuild(),state:null,reached:1};
  const before=battleFor(record);
  assert.deepEqual(before.map.route,v1.route);
  before.state.end='cleared';before.state.ready=true;
  Object.assign(before.hero,before.map.portal);
  const next=nextFloor(record,before);
  assert.equal(next.version,7);
  assert.equal(battleFor(next).map.floor,3);
});

test('Tower traps warn first, then damage feet in reach while preserving jump and dash counterplay', () => {
  const map=generateFloor(4660,4);
  assert.ok(map.route.some(surface=>surface.bridge));
  const hazard=map.hazards[0];
  assert.ok(hazard);
  const make = () => {
    const battle=new TowerBattle(map,newBuild(),false);
    Object.assign(battle.hero,{...hazard,grounded:hazard.surface,safe:hazard.surface});
    for (const enemy of battle.enemies) enemy.ready=999;
    battle.state.tick=(106-hazard.offset+210)%210-1;
    return battle;
  };
  const grounded=make();
  grounded.advance(1);
  assert.equal(hazardPhase(hazard,grounded.tick),'warn');
  assert.equal(grounded.hero.hp,100);
  grounded.advance(49);
  assert.ok(grounded.hero.hp<100);
  const jumping=make();
  jumping.advance(42);
  jumping.inputState({jump:true,motion:0,dash:false});
  jumping.advance(15);
  assert.equal(jumping.hero.hp,100);
  const dashing=make();
  dashing.advance(49);
  dashing.inputState({jump:false,motion:0,dash:true});
  dashing.advance(3);
  assert.equal(dashing.hero.hp,100);
});

test('Tower basic chain fires three distinct cues only at contact and resets after a pause', () => {
  const battle=new TowerBattle(generateFloor(4660,1),newBuild(),false);
  const request=()=>battle.inputState({motion:0,jump:false,dash:false,attack:'basic'});
  const cues=[];
  for (const [index,step] of BASIC_CHAIN.entries()) {
    request();battle.advance(1);
    assert.equal(battle.hero.cast.chain,index);
    battle.advance(step.windup-1);
    assert.equal(battle.drain().some(e=>e.type==='effect' && e.skill==='basic'),false);
    battle.advance(1);
    cues.push(battle.drain().find(e=>e.type==='effect' && e.skill==='basic').fx);
    battle.advance(step.cooldown-step.windup);
  }
  assert.deepEqual(cues,BASIC_CHAIN.map(step=>step.fx));
  battle.advance(57);request();battle.advance(1);
  assert.equal(battle.hero.cast.chain,0);
});
