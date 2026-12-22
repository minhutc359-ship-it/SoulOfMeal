import test from 'node:test';
import assert from 'node:assert/strict';
import {TowerBattle,PHASE_GUARD_TICKS} from '../src/tower/combat.ts';
import {newBuild} from '../src/tower/progression.ts';
import {generateFloor,move,PHYSICS} from '../src/tower/world.ts';
import {school,strike} from '../src/tower/weapon.ts';
import {act,speak} from '../src/tower/errands.ts';
import {freshRoads,signs,nearest} from '../src/tower/roads.ts';
import {openRun,battleFor,travel,saveRun,reachFloor} from '../src/tower/save.ts';
import {SaveStore} from '../src/core/save.ts';
import {applySynergy,synergyPlan,completeDeck,battleNote} from '../src/strategy/coach.js';
import {validateDeck} from '../../client/src/modes/tcg.js';
import catalog from '../../examples/cards/cards.catalog.json' with {type:'json'};

test('All three sky paths can be crossed both ways at base speed, with no change to v7 maps',()=>{
  const profiles=new Set();
  for(let seed=0;seed<120;seed++){
    const m=generateFloor(seed,1),g=m.gallery.sky;
    profiles.add(g.title);
    assert.equal(generateFloor(seed,1,false,7).gallery.sky,undefined);
    assert.notEqual(g.lift,m.portal.surface);
    for(const path of [g.path,[...g.path].reverse()]){
      for(let i=1;i<path.length;i++){
        const a=m.surfaces.find(s=>s.id===path[i-1]),b=m.surfaces.find(s=>s.id===path[i]);
        const dir=a.x<b.x?1:-1;
        const body={x:dir>0?a.x+a.width-PHYSICS.half:a.x+PHYSICS.half,y:a.y,vx:0,vy:0,grounded:a.id};
        for(let t=0;t<65;t++){move(body,m.surfaces,dir*PHYSICS.speed,t===0);if(body.grounded)break;}
        assert.equal(body.grounded,b.id);
      }
    }
  }
  assert.equal(profiles.size,3);
});
function near(b,key){
  const t=signs(b).find(t=>t.key===key);
  assert.ok(t,key);
  const s=b.map.surfaces.find(s=>s.y===t.y&&s.x<=t.x&&s.x+s.width>=t.x);
  Object.assign(b.hero,{x:t.x,y:t.y,grounded:s.id});
  assert.equal(nearest(b).key,key);
}
test('Post survives saving at altitude and in transit and cannot pay twice',async()=>{
  const cache=new Map();
  const store=new SaveStore({getItem:k=>cache.get(k)??null,setItem:(k,v)=>cache.set(k,v)});
  await store.open('new');
  let run=await openRun(store,'adventure',72,'chr_bunbo_holinh',true,Date.now(),'ward',true);
  run=await saveRun(store,travel(run,battleFor(run),null));
  let b=battleFor(run);
  near(b,'upwind');act(b);
  near(b,'parcel');
  assert.match(act(b),/Diệp Nhi/);
  run=await saveRun(store,reachFloor(run,b));
  b=battleFor(run);
  assert.equal(nearest(b).key,'returnPost');
  act(b);
  assert.equal(b.hero.grounded,b.map.gallery.sky.lift);
  run=await saveRun(store,travel(run,b,'grove'));
  b=battleFor(run);
  near(b,'leaf');
  assert.equal(speak(b,'leaf').choices.length,2);
  assert.match(act(b,'send-guard'),/1\/3/);
  assert.equal(act(b,'send-focus'),'');
  run=await saveRun(store,reachFloor(run,b));
  assert.deepEqual(run.roads.mail,{sent:1,floor:1,carrying:false,favor:1});
});
test('Wind race cannot restart, and a slow player still gets the letter',()=>{
  for(const fast of [true,false]){
    let seed=0;
    while(generateFloor(seed,1).seed%3!==0)seed++;
    const b=new TowerBattle(generateFloor(seed,1),newBuild(),false);b.roads=freshRoads();
    near(b,'upwind');act(b);
    b.state.tick=fast?300:540;
    act(b);act(b);
    assert.equal(b.state.gustUntil,540);
    near(b,'parcel');act(b);
    assert.equal(b.build.gold,fast?12:0);
    assert.ok(b.roads.mail.carrying);
  }
});
test('Ground and high bell punish opposite positions and reward a single parry per transition',()=>{
  for(const phase of [1,2])for(const jump of [true,false]){
    const b=new TowerBattle(generateFloor(118,10),newBuild(),false);
    const boss=b.enemies.find(e=>e.type==='boss');
    b.roads={...freshRoads(),mail:{sent:3,favor:2,carrying:false,floor:4}};
    Object.assign(b.hero,{x:boss.x-30,y:boss.y,grounded:boss.home,mana:0});
    boss.phase=phase-1;
    b.hurtEnemy(boss,1e6,'neutral',false);
    assert.equal(b.state.warnings[0].kind,phase===1?'bell':'chime');
    const hp=b.hero.hp;
    b.advance(PHASE_GUARD_TICKS-16);
    b.inputState({jump,motion:0,dash:false});
    b.advance(16);
    const correct=(phase===1)===jump;
    assert.equal(b.hero.hp===hp,correct);
    assert.equal(boss.shield===0,correct);
    assert.equal(b.hero.shield,correct?10:0);
    assert.equal(b.state.warnings.length,0);
    assert.equal(b.hero.mana>=4,correct);
  }
});
test('Weapon families use distinct contact times and preserve the legacy unarmed attack',()=>{
  assert.equal(strike().windup,10);
  const ticks=new Set();
  for(let i=0;i<3;i++){
    const id='weapon.'+i;
    assert.ok(school(id));
    const b=new TowerBattle(generateFloor(4,1),{...newBuild(),gear:{weapon:id}},false);
    b.inputState({attack:'basic',motion:0,jump:false,dash:false});
    b.advance(1);
    const w=strike(id);
    ticks.add(b.hero.cast.hit-b.tick);
    b.advance(w.windup-1);b.drain();
    b.advance(1);
    assert.ok(b.drain().some(e=>e.fx===w.fx));
  }
  assert.equal(ticks.size,3);
});
test('Synergy coach respects equipment, deployment limits and duplicate identities',()=>{
  const unit=(id,element,x)=>({id,element,star:1,x,y:3,items:[],job:'mage',display_name:id});
  const run={board:[unit('a','fire',2),unit('b','wood',4)],bench:[unit('c','fire')],level:2,phase:'prepare',lobby:true,log:[]};
  assert.equal(synergyPlan(run).out.id,'b');
  const next=applySynergy(run);
  assert.deepEqual(next.board.map(u=>u.id),['a','c']);
  assert.equal(next.board[1].x,4);
  assert.equal(next.bench[0].id,'b');
  run.board[1].items.push('armor');
  assert.equal(synergyPlan(run),undefined);
  run.level=3;run.bench[0].id='a';
  assert.equal(synergyPlan(run),undefined);
});
test('Deck completion preserves selected cards, legal copies and a viable opening',()=>{
  const draft={card_demo_01:1},filled=completeDeck(catalog,draft);
  assert.deepEqual(draft,{card_demo_01:1});
  assert.ok(filled.card_demo_01>=1);
  validateDeck({cards:Object.entries(filled).map(([card_id,count])=>({card_id,count}))},catalog,24);
  assert.ok(catalog.cards.filter(c=>c.type==='unit'&&c.cost===1).reduce((n,c)=>n+(filled[c.card_id]??0),0)>=4);
  assert.match(battleNote({sides:[{hp:24,units:[],traps:1}]},{sides:[{hp:16,units:[],traps:0}]}),/-8 HP/);
});

test('Finish all three routes, hand the dialogue back to each NPC and keep rewards across checkpoints',async()=>{
  const cache=new Map();
  const store=new SaveStore({getItem:k=>cache.get(k)??null,setItem:(k,v)=>cache.set(k,v)});
  await store.open('new');
  let run=await openRun(store,'adventure',72,'chr_bunbo_holinh',true,Date.now(),'ward',true);
  run=await saveRun(store,travel(run,battleFor(run),null));
  let floor=1;
  for(const [index,[zone,key]] of [['grove','leaf'],['port','boat'],['town','scribe']].entries()){
    while(!generateFloor(run.seed,floor).gallery)floor++;
    run={...run,floor,state:null};
    let b=battleFor(run);
    near(b,'upwind');act(b);
    near(b,'parcel');act(b);act(b);
    run=await saveRun(store,travel(run,b,zone));
    b=battleFor(run);
    near(b,key);
    assert.equal(speak(b,key).choices[0][0],'send-guard');
    act(b,index===1?'send-focus':'send-guard');
    assert.ok(!speak(b,key).choices.some(([k])=>k.startsWith('send-')));
    assert.equal(b.roads.mail.sent,index+1);
    run=await saveRun(store,travel(run,b,null));
    assert.ok(!signs(battleFor(run)).some(t=>t.key==='parcel'));
    floor++;
  }
  const {restoreCheckpoint}=await import('../src/tower/save.ts');
  assert.deepEqual(restoreCheckpoint({...run,ended:true}).roads.mail,{sent:3,favor:2,carrying:false,floor:floor-1});
});
