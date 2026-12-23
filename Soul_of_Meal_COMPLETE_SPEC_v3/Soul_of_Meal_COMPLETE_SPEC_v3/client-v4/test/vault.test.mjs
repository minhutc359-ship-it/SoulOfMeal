import test from 'node:test';
import assert from 'node:assert/strict';
import {TowerBattle} from '../src/tower/combat.ts';
import {newBuild,ITEMS} from '../src/tower/progression.ts';
import {SaveStore} from '../src/core/save.ts';
import {freshRoads,signs,nearest} from '../src/tower/roads.ts';
import {openRun,battleFor,travel,saveRun,reachFloor,crossVault} from '../src/tower/save.ts';
import {freshVault,vaultMap,claimStone,inlay,equipped,validVault,jewels} from '../src/tower/vault.ts';

function stand(b,key){
  const t=signs(b).find(t=>t.key===key);
  assert.ok(t,key);
  const stone=b.map.surfaces.find(s=>s.y===t.y&&s.x<=t.x&&s.x+s.width>=t.x);
  Object.assign(b.hero,{x:t.x,y:t.y,grounded:stone.id});
  assert.equal(nearest(b).key,key);
  return t;
}

for(const order of [['tide','kiln'],['kiln','tide']])test('Vault persists both seals and each reward once starting at '+order[0],async()=>{
  const cache=new Map();
  const store=new SaveStore({getItem:k=>cache.get(k)??null,setItem:(k,v)=>cache.set(k,v)});
  await store.open('new');
  let r=await openRun(store,'adventure',72,'chr_bunbo_holinh',true,Date.now(),'ward',true);
  const tower=structuredClone(r.state);
  r=await saveRun(store,travel(r,battleFor(r),'vault'));
  let b=battleFor(r);
  assert.throws(()=>crossVault(r,b,'kiln'));
  stand(b,'heart');
  assert.throws(()=>crossVault(r,b,'heart'));
  for(const room of [...order,'heart']){
    stand(b,room);
    b.hero.hp=75;
    r=await saveRun(store,crossVault(r,b,room));
    b=battleFor(r);
    assert.equal(b.hero.hp,75);
    assert.match(claimStone(b,stand(b,'claim')),/lính canh/);
    for(const foe of b.enemies){
      for(let i=0;i<4&&foe.hp;i++){
        foe.phaseGuard=0;
        b.hurtEnemy(foe,1e6,'neutral',false);
      }
      assert.equal(foe.hp,0);
    }
    r=await saveRun(store,reachFloor(r,b));
    b=battleFor(r);
    const t=stand(b,'claim');
    assert.ok(claimStone(b,t).includes(jewels[room].name));
    assert.equal(claimStone(b,t),'');
    assert.equal(ITEMS[jewels[room].item].slot,jewels[room].slot);
    stand(b,'hall');
    r=await saveRun(store,crossVault(r,b,'hall'));
    b=battleFor(r);
    assert.equal(nearest(b).key,room);
    r=await saveRun(store,crossVault(r,b,room));
    b=battleFor(r);
    assert.equal(b.enemies.length,0);
    assert.ok(!signs(b).some(t=>t.key==='claim'));
    stand(b,'hall');
    r=await saveRun(store,crossVault(r,b,'hall'));
    b=battleFor(r);
  }
  assert.ok(validVault(r.roads.vault));
  assert.equal(r.roads.vault.seals.length,3);
  for(const id of r.roads.vault.seals)b.build.gear[jewels[id].slot]=jewels[id].item;
  assert.ok(inlay(b,'kiln')&&inlay(b,'tide'));
  assert.equal(inlay(b,'heart'),false);
  assert.ok(inlay(b,'tide')&&inlay(b,'heart'));
  r=await saveRun(store,travel(r,b,'town',true));
  assert.deepEqual(r.state,tower);
  assert.deepEqual(r.roads.vault.inlaid,['kiln','heart']);
  assert.ok(equipped(battleFor(r),'heart'));
  assert.equal(nearest(battleFor(r)).key,'cellar');
});

function arena(room){
  const v={...freshVault(),room};
  const b=new TowerBattle(vaultMap(100,v),newBuild(),false);
  b.roads={...freshRoads(),here:'vault',vault:v};
  return b;
}
for(const room of ['kiln','tide'])test('Locked telegraph resolves once and can be avoided in '+room,()=>{
  for(const evade of [true,false]){
    const b=arena(room),foe=b.enemies[1],h=b.hero;
    Object.assign(h,{x:foe.x-80,y:foe.y,grounded:foe.home,safe:foe.home});
    foe.ready=0;
    b.advance(1);
    assert.equal(foe.cast?.skill,room==='kiln'?'rush':'salt');
    const start=h.hp;
    b.advance(41);
    assert.equal(h.hp,start);
    if(evade){
      if(room==='kiln')Object.assign(h,{y:h.y-48,grounded:null});
      else h.x+=65;
    }
    b.advance(1);
    assert.equal(h.hp===start,evade);
    assert.equal(foe.count,1);
    const end=h.hp;
    b.advance(4);
    assert.equal(h.hp,end);
  }
});
test('Unset sockets, impossible unlocks and repeated dash contacts grant no bonus',()=>{
  assert.equal(validVault({...freshVault(),room:'heart'}),false);
  assert.equal(validVault({...freshVault(),inlaid:['tide']}),false);
  const b=arena('hall');
  const v=b.roads.vault;
  v.dead=['tide-mage','tide-guard'];
  v.seals=['tide'];
  assert.equal(inlay(b,'tide'),false);
  b.build.gear.armor=jewels.tide.item;
  assert.ok(inlay(b,'tide'));
  Object.assign(b.hero,{mana:0,immune:20,dashEnd:12});
  for(let i=0;i<2;i++)b.hurtHero(40,'fire');
  assert.equal(b.hero.mana,6);
  delete b.build.gear.armor;
  assert.equal(equipped(b,'tide'),false);
});

test('Ruby improves only the finisher and the heart shield excludes summons',async()=>{
  const {strike}=await import('../src/tower/weapon.ts');
  function impact(chain,ruby){
    const b=arena('kiln'),e=b.enemies[0],start=e.hp;
    b.build.gear.weapon=jewels.kiln.item;
    Object.assign(b.hero,{x:e.x-25,y:e.y,grounded:e.home});
    if(ruby)b.roads.vault.inlaid=['kiln'];
    b.release(strike(jewels.kiln.item,chain),{chain,direction:1});
    return start-e.hp;
  }
  assert.equal(impact(0,true),impact(0,false));
  assert.ok(impact(2,true)>impact(2,false));
  const b=arena('kiln');
  b.roads.vault.inlaid=['heart'];
  b.build.gear.relic=jewels.heart.item;
  b.enemies[0].id='summon14';
  b.hurtEnemy(b.enemies[0],1e6,'neutral',false);
  assert.equal(b.hero.shield,0);
  b.hurtEnemy(b.enemies[1],1e6,'neutral',false);
  assert.equal(b.hero.shield,Math.ceil(b.stats.hp*.12));
  assert.equal(b.hero.shieldUntil,b.tick+180);
});

test('Both return doors work after a partial clear and no guard pays twice',async()=>{
  const cache=new Map();
  const store=new SaveStore({getItem:k=>cache.get(k)??null,setItem:(k,v)=>cache.set(k,v)});
  await store.open('new');
  const start=await openRun(store,'adventure',75,'chr_bunbo_holinh',true,Date.now(),'ward',true);
  let r=travel(start,battleFor(start),'vault'),b=battleFor(r);
  stand(b,'tide');
  r=crossVault(r,b,'tide');
  b=battleFor(r);
  b.hurtEnemy(b.enemies[0],1e6,'neutral',false);
  stand(b,'returnHall');
  r=await saveRun(store,crossVault(r,b,'hall'));
  r=crossVault(r,battleFor(r),'tide');
  assert.deepEqual(battleFor(r).enemies.map(e=>e.id),['tide-mage']);
  assert.equal(r.roads.vault.seals.length,0);
  assert.equal(r.roads.work.kill,1);
});
