import test from 'node:test';
import assert from 'node:assert/strict';
import {SaveStore} from '../src/core/save.ts';
import {battleFor,openRun,saveRun,reachFloor,nextFloor,travel,towerStatus} from '../src/tower/save.ts';
import {freshRoads,places,signs,nearest,lockReason,remember,travelIssue} from '../src/tower/roads.ts';
import {act,tracker} from '../src/tower/errands.ts';
import {generateFloor,validateFloor} from '../src/tower/world.ts';

async function create(){
  const values=new Map();
  const store=new SaveStore({getItem:k=>values.get(k)??null,setItem:(k,v)=>values.set(k,v)});
  await store.open('new');
  const run=await openRun(store,'adventure',0x4879,'chr_bunbo_holinh',true);
  return {run,store};
}
function approach(b,key){
  const p=signs(b).find(t=>t.key===key);
  assert(p,'missing '+key);
  const s=b.map.surfaces.find(s=>s.y===p.y&&s.x<p.x&&s.x+s.width>p.x);
  assert(s,'unsupported '+key);
  Object.assign(b.hero,{x:p.x,y:p.y,safe:s.id,grounded:s.id});
  assert.equal(nearest(b).key,key);
}
test('A wider climb, all district routes traversable and all clue positions physically supported',async()=>{
  const {run}=await create();
  for(let seed=1;seed<=160;seed++){
    for(const here of places){
      const b=battleFor({...run,seed,roads:{...freshRoads(),here,step:7}});
      assert(validateFloor(b.map));assert(b.map.width>1700);
      for(const t of signs(b))approach(b,t.key);
    }
    assert(generateFloor(seed,1).width>generateFloor(seed,1,false,5).width);
  }
});
for(const peaceful of [false,true])test('Lantern crossing and the '+(peaceful?'offering':'duel')+' ending preserve the active climb and pay once',async()=>{
  const session=await create(),store=session.store;
  let r=session.run,b=battleFor(r);
  const save=async candidate=>{
    await saveRun(store,candidate);
    r=towerStatus(store).runs.adventure;
    assert(r);
    b=battleFor(r);
  };
  const go=async id=>{await save(travel(r,b,id));assert.equal(b.roads.here,id);};
  const talk=(key,action='')=>{approach(b,key);const reply=act(b,action);assert(reply,'no reply to '+key);return reply;};
  const clear=()=>{for(const e of b.enemies)e.hp=0;remember(b.roads,b);};
  const book=()=>save(reachFloor(r,b));

  assert(!act(b,'finish'));
  talk('lilia','start');const x=b.hero.x;await book();
  assert(lockReason(r,'snow'));assert.throws(()=>travel(r,b,'snow'));
  await go('town');await go('grove');clear();assert.equal(b.roads.step,2);
  talk('pearl');talk('leaf',peaceful?'water':'fire');
  const stats=structuredClone(b.build.attributes);
  assert.equal(act(b,'water'),'');assert.deepEqual(b.build.attributes,stats);
  await go('tea');clear();talk('pearl');talk('bell2');
  assert.equal(b.roads.bells,0);
  talk('bell1');await book();assert.equal(tracker(b).key,'bell0');
  talk('bell0');talk('bell2');assert.equal(b.roads.step,4);
  await go('port');clear();talk('pearl');talk('boat','light');
  assert.throws(()=>travel(r,b,'town'));
  b.state.tick+=2160;remember(b.roads,b);assert.equal(b.roads.flame,0);
  talk('flame');assert.equal(b.roads.step,5);
  talk('boat','light');await book();talk('flame');await book();
  await go('forge');clear();assert.equal(b.roads.step,7);await book();
  await go('snow');if(peaceful)talk('peace','free');else clear();
  assert.equal(b.roads.step,8);await go('town');
  talk('cook','tea');talk('cook','port');assert.equal(act(b,'port'),'');
  talk('lilia','finish');const points=b.build.points;assert.equal(act(b,'finish'),'');
  assert.equal(b.build.points,points);await go('grove');
  assert.equal(b.enemies.length,0);assert.equal(b.roads.freed,peaceful);
  await go(null);assert.equal(b.hero.x,x);assert.equal(r.reached,0);
  assert.equal(r.floor,1);assert.equal(b.roads.step,9);
  assert.equal(b.build.points,points);assert.equal(towerStatus(store).best,0);
});
test('Backtrack after a fork, recover the folio, and return to the frozen frontier without replaying loot',async()=>{
  const {run}=await create();
  let r=run;
  for(let i=1;i<9;i++){
    const b=battleFor(r);Object.assign(b.state,{end:'cleared',ready:true});
    Object.assign(b.hero,b.map.portal);r=nextFloor(r,b,i===2?'lantern':null);
  }
  const front=battleFor(r);
  front.state.tick=450;front.hero.hp=42;
  const before=structuredClone(front.state);
  r=travel(r,front,3,true);assert.equal(battleFor(r).map.detour,'lantern');
  for(const n of [2,4,7]){
    r=travel(r,battleFor(r),n);
    const b=battleFor(r);
    assert.equal(b.enemies.length,0);assert(!b.map.landmarks.length);
    assert.throws(()=>nextFloor(r,b));
    approach(b,'page');assert(act(b));assert(!act(b));
    r=reachFloor(r,b);
  }
  r=travel(r,battleFor(r),'town');const town=battleFor(r);
  approach(town,'scribe');assert(act(town,'pages'));assert(!act(town,'pages'));
  r=travel(r,town,null);
  assert.deepEqual(battleFor(r).state,before);assert.equal(r.floor,9);
});
test('Excursion knockout returns to town without consuming the Tower checkpoint',async()=>{
  const {run}=await create();
  const t=travel(run,battleFor(run),'town'),g=travel(t,battleFor(t),'grove');
  const b=battleFor(g);b.hero.hp=0;b.advance(1);b.state.ready=true;
  assert(travelIssue(b));assert.throws(()=>travel(g,b,null));
  const rescued=travel(g,b,'town');assert.equal(rescued.ended,false);
  assert.equal(battleFor(rescued).hero.hp,b.stats.hp);
  assert.equal(rescued.reached,0);
});
test('Old floor stays in version 5 until the gate, side trips cannot affect daily and hardcore',async()=>{
  const {run}=await create();
  let r={...run,version:5},b=battleFor(r);
  const t=travel(r,b,'town');r=travel(t,battleFor(t),null);
  assert.equal(r.version,5);
  b=battleFor(r);Object.assign(b.hero,b.map.portal);Object.assign(b.state,{end:'cleared',ready:true});
  assert.equal(nextFloor(r,b).version,7);
  for(const mode of ['daily','hardcore'])assert.throws(()=>travel({...run,mode},b,'town'));
});

test('Signature hit, second jump and aerial dash work before the old floor 15 gate',async()=>{
  const {run}=await create();
  const b=battleFor({...run,roads:{...freshRoads(),step:3,here:'grove'}});
  const foe=b.enemies[0];
  Object.assign(b.hero,{x:foe.x-29,y:foe.y,grounded:foe.home,safe:foe.home});
  const before=foe.hp;
  b.inputState({motion:0,jump:false,dash:false,attack:b.roadSkill});b.advance(34);
  assert(foe.hp<before);
  const jump=battleFor({...run,roads:{...freshRoads(),step:3}});
  for(let i=1;i<=2;i++){
    jump.inputState({motion:1,jump:true,dash:false});jump.advance(12);
    assert.equal(jump.hero.jumps,i);
  }
  jump.inputState({motion:1,jump:false,dash:true});jump.advance(2);
  assert(jump.hero.dashEnd>jump.tick);
});
for(const here of ['forge','snow'])test(here+' boss telegraphs and falls to a live attack',async()=>{
  const {run}=await create();
  const b=battleFor({...run,roads:{...freshRoads(),step:here==='forge'?6:7,here}});
  const boss=b.enemies.find(e=>e.type==='boss');
  Object.assign(b.hero,{x:boss.x-23,y:boss.y,grounded:boss.home,safe:boss.home});
  Object.assign(boss,{phase:2,count:1,ready:0,hp:Math.ceil(boss.maxHp*.25)});
  b.advance(1);
  assert.equal(b.state.warnings?.[0]?.kind,here==='forge'?'quake':'bloom');
  boss.hp=1;
  b.inputState({motion:0,jump:false,dash:false,attack:'basic'});b.advance(24);
  assert.equal(boss.hp,0);remember(b.roads,b);
  assert.equal(b.roads.step,here==='forge'?7:8);
});
test('Checkpoint rollback keeps unique quest progress, and a damaged side scene leaves the climb intact',async()=>{
  const {readTower,restoreCheckpoint}=await import('../src/tower/save.ts');
  const {run}=await create();
  const t=travel(run,battleFor(run),'town');
  t.roads.scene.hero.hp='bad';
  assert.equal(readTower({runs:{adventure:t}}).runs.adventure.roads.here,null);
  const r=restoreCheckpoint({...run,ended:true,roads:{...freshRoads(),step:9,freed:true,choice:'water'}});
  assert.equal(r.build.points,run.build.points+3);
  assert.equal(r.build.attributes.vitality,run.build.attributes.vitality+1);
  assert(r.build.inventory.includes('relic.special.3.1'));
  const b=battleFor({...r,floor:10});Object.assign(b.state,{end:'cleared',ready:true});
  Object.assign(b.hero,b.map.portal);
  const next=nextFloor({...r,floor:10},b);
  assert.deepEqual(restoreCheckpoint({...next,ended:true}).build,next.build);
});
test('Left and right gates join the six districts on foot, with a return gate to the saved floor',async()=>{
  const {exitRoad}=await import('../src/tower/roads.ts');
  const {run}=await create();
  let r=travel(run,battleFor(run),'town');
  r.roads.step=8;
  for(const [i,id] of places.entries()){
    const b=battleFor(r);assert.equal(b.roads.here,id);
    approach(b,'road');
    assert.equal(nearest(b).to,places[i-1]??null);
    Object.assign(b.hero,b.map.portal,{grounded:b.map.portal.surface});
    r=travel(r,b,exitRoad(b.roads),true);
  }
  assert.equal(r.roads.here,'town');
  const back=travel(r,battleFor(r),'grove',true);
  const town=battleFor(travel(back,battleFor(back),'town',true));
  assert(town.near(town.map.portal));
});
test('The lantern actually reaches the far brazier with only movement and jump input',async()=>{
  const {run}=await create();
  const b=battleFor({...run,roads:{...freshRoads(),step:4,here:'port',dead:['port-0','port-1','port-2','port-3']}});
  const walk=jump=>{b.inputState({motion:1,jump,dash:false});b.advance(1);remember(b.roads,b);};
  while(b.tick<50&&nearest(b)?.key!=='boat')walk(false);
  assert(act(b,'light'));
  const ignition=b.tick;
  const end=signs(b).find(t=>t.key==='flame');
  while(b.tick-ignition<2160&&b.hero.x<end.x-9){
    const land=b.map.surfaces.find(s=>s.id===b.hero.grounded);
    walk(!!land&&land.x+land.width-b.hero.x<31);
    assert(b.roads.flame,'lost flame at '+b.tick+' / '+b.hero.x);
  }
  assert.equal(nearest(b)?.key,'flame');
  assert(act(b));
  assert.equal(b.roads.step,6);
  assert(b.tick-ignition<2160);
});
