import test from 'node:test';
import assert from 'node:assert/strict';
import {SaveStore} from '../src/core/save.ts';
import {battleFor,openRun,saveRun,reachFloor,travel,claimOrder,dailyKey} from '../src/tower/save.ts';
import {canHunt,counts,book,story,complete} from '../src/tower/orders.ts';
import {generateFloor,move,PHYSICS} from '../src/tower/world.ts';
import {nearest,remember,signs} from '../src/tower/roads.ts';
import {act} from '../src/tower/errands.ts';
import {forge,sell,spoils,price,sale} from '../src/tower/forge.ts';
import {ITEMS,newBuild} from '../src/tower/progression.ts';

async function town(){
  const cache=new Map();
  const store=new SaveStore({getItem:k=>cache.get(k)??null,setItem:(k,v)=>cache.set(k,v)});
  await store.open('new');
  const run=await openRun(store,'adventure',72,'chr_bunbo_holinh',true,Date.now(),'ward',true);
  return {run,store,b:battleFor(run)};
}
test('Both gallery stairs and the final raised exit are reachable using actual world collisions',()=>{
  const seen=new Set();
  for(let floor=1;floor<=140;floor++){
    const m=generateFloor(floor+121,floor),g=m.gallery;
    if(!g){assert.ok(['boss','merchant','rest','shrine'].includes(m.type));continue;}
    seen.add(g.title);
    assert.equal(generateFloor(floor+121,floor,false,6).gallery,undefined);
    const find=id=>m.surfaces.find(s=>s.id===id);
    function upward(a,b){
      const x=(Math.max(a.x,b.x)+Math.min(a.x+a.width,b.x+b.width))/2;
      const h={x,y:a.y,vx:0,vy:0,grounded:a.id};
      for(let t=0;t<60;t++){move(h,m.surfaces,0,t===0);if(h.grounded)break;}
      assert.equal(h.grounded,b.id,'floor '+floor+' from '+a.id);
    }
    for(const lane of [g.left,g.right]){
      for(let i=1;i<lane.length;i++)upward(find(lane[i-1]),find(lane[i]));
    }
    upward(find(m.portal.surface.replace('crown','gallery')),find(m.portal.surface));
    for(const line of [g.walk,g.walk.slice().reverse()]){
      for(let i=1;i<line.length;i++){
        const a=find(line[i-1]),b=find(line[i]),dir=a.x<b.x?1:-1;
        const h={x:dir>0?a.x+a.width-PHYSICS.half:a.x+PHYSICS.half,y:a.y,vx:0,vy:0,grounded:a.id};
        for(let t=0;t<60;t++){move(h,m.surfaces,dir*PHYSICS.speed,t===0);if(h.grounded)break;}
        assert.ok(h.grounded===b.id||h.grounded===b.id.replace('gallery','crown'),floor+' '+a.id+' to '+b.id+' got '+h.grounded);
      }
    }
  }
  assert.equal(seen.size,3);
});
test('Wind totems, harvesting and re-entry preserve the one-time flower',async()=>{
  const {store,run,b}=await town();
  let r=await saveRun(store,travel(run,b,null));
  const c=battleFor(r),g=c.map.gallery;
  const lane=g.flower===g.left.at(-1)?g.left:g.right;
  const s=c.map.surfaces.find(t=>t.id===lane[1]);
  Object.assign(c.hero,{x:s.x+s.width/2,y:s.y,grounded:s.id,safe:s.id});
  assert.match(nearest(c).key,/^wind/);
  act(c);
  assert.equal(nearest(c).key,'bloom');
  assert.match(act(c),/Sen Huyết/);
  act(c);
  r=await saveRun(store,reachFloor(r,c));
  assert.equal(r.roads.work.flower,1);
  assert.ok(!signs(battleFor(r)).some(n=>n.key==='bloom'));
});
test('Board saves deltas only, rejects repeated or stale claims, and rolls the day at midnight in Vietnam',async()=>{
  const {store,run,b}=await town();
  const day=dailyKey();
  assert.equal(dailyKey(Date.UTC(2026,11,20,17))-dailyKey(Date.UTC(2026,11,20,16,59)),1);
  b.roads.work={...counts(),kill:12,flower:2,elite:2,boss:1};
  let r=await saveRun(store,reachFloor(run,b));
  const stale=r;
  r=await saveRun(store,reachFloor(r,battleFor(r)));
  assert.equal(book(store.inspect().save,day).total.kill,12);
  await assert.rejects(claimOrder(store,stale,'hunt',day));
  await assert.rejects(claimOrder(store,r,'hunt',day-1));
  r=await claimOrder(store,r,'hunt',day);
  await assert.rejects(claimOrder(store,r,'hunt',day));
  assert.equal(r.build.gold,30);
  for(const part of story)r=await claimOrder(store,r,part.id,day);
  const save=store.inspect().save;
  const tomorrow=book(save,day+1);
  assert.equal(tomorrow.scene,4);
  assert.equal(tomorrow.total.kill,12);
  assert.deepEqual(tomorrow.today,counts());
  assert.deepEqual(tomorrow.paid,[]);
  assert.equal(complete(save,day+1,'hunt'),undefined);
});
test('Hunts keep story kills separate and do not restore defeated monsters on a return visit',async()=>{
  const {run,store,b}=await town();
  assert.equal(canHunt(b.roads,'grove'),false);
  b.roads.dead=Array.from({length:5},(_,i)=>'grove-'+i);b.roads.step=3;
  assert.equal(canHunt(b.roads,'grove'),true);
  b.roads.patrol={camp:'grove',round:1,kills:[]};
  let r=await saveRun(store,travel(run,b,'grove'));
  const c=battleFor(r),elite=c.enemies[0];
  assert.equal(c.enemies.length,5);
  assert.ok(elite.affixes.includes('shielded'));
  elite.hp=0;c.kill(elite);remember(c.roads,c);
  assert.equal(c.roads.work.elite,1);
  assert.equal(c.build.history.length,1);
  r=await saveRun(store,travel(r,c,'town'));
  assert.equal(canHunt(r.roads,'grove'),false);
  r=await saveRun(store,travel(r,battleFor(r),'grove'));
  const d=battleFor(r);
  assert.equal(d.enemies.length,4);
  for(const e of d.enemies){e.hp=0;d.kill(e);}
  remember(d.roads,d);
  r=await saveRun(store,travel(r,d,'town'));
  assert.deepEqual(r.roads.dead,b.roads.dead);
  assert.equal(canHunt(r.roads,'grove'),true);
  assert.equal(book(store.inspect().save,dailyKey()).today.kill,5);
});
test('Fusion and selling are atomic, never accept worn, repeated or wrong-tier ingredients',()=>{
  const b=newBuild();
  b.inventory=['armor.1','weapon.0','ring1.1','boots.0','helmet.4'];
  b.gear={armor:'armor.1'};
  const ids=['ring1.1','boots.0'];
  assert.equal(forge(b,'weapon.0',ids),undefined);
  b.gold=20;
  const before=structuredClone(b);
  for(const bad of ['boots.0','armor.1','helmet.4','weapon.0','banana'])assert.equal(forge(b,'weapon.0',[bad,'boots.0']),undefined);
  assert.equal(sell(b,'armor.1'),0);
  assert.deepEqual(b,before);
  const piece=forge(b,'weapon.0',ids);
  assert.equal(piece.id,'weapon.3');
  assert.equal(b.inventory.length,3);
  assert.equal(b.gold,2);
  assert.equal(sell(b,piece.id),19);
  assert.equal(sell(b,piece.id),0);
  assert.ok(Object.values(ITEMS).every(item=>sale(item)<price(0,1)));
});
test('Loot is stable inside a visit and rarer than the old guaranteed equipment',()=>{
  const n=4000;
  for(const [type,affixes,item,ingredient] of [['grunt',[],0,.18],['tank',['shielded'],.25,.55],['boss',[],.65,1]]){
    let gear=0,mat=0;
    for(let seed=0;seed<n;seed++){
      const map={seed,floor:9},enemy={id:'test0',type,affixes};
      const drop=spoils(map,enemy);
      if(!seed)assert.deepEqual(drop,spoils(map,enemy));
      if(drop.item)gear++;
      if(drop.ingredients)mat++;
    }
    assert.ok(Math.abs(gear/n-item)<.04,type+' gear '+gear);
    assert.ok(Math.abs(mat/n-ingredient)<.04,type+' ingredient '+mat);
  }
});

test('Atlas travel restores the exact standing position on every village seam',async()=>{
  const {run,b}=await town();
  for(const surface of b.map.route.slice(0,-1)){
    for(const dx of [1,4,7]){
      const x=surface.x+surface.width+dx;
      b.hero.x=x;
      b.advance(1);
      assert.ok(b.hero.grounded);
      const away=travel(run,b,'grove');
      const back=battleFor(travel(away,battleFor(away),'town'));
      assert.equal(back.hero.x,x);
      assert.equal(back.hero.grounded,b.hero.grounded);
      assert.equal(back.hero.y,surface.y);
    }
  }
});
