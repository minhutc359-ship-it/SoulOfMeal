import test from 'node:test';
import assert from 'node:assert/strict';
import {legendFrame,guardFrame,flank} from '../src/tower/performance.ts';
import {HEROES,signature} from '../src/tower/heroes.ts';
import {SKILLS,newBuild} from '../src/tower/progression.ts';
import {TowerBattle,PHASE_GUARD_TICKS} from '../src/tower/combat.ts';
import {generateFloor} from '../src/tower/world.ts';

test('Ultimate animation is tied to cast time, even when equipping another affinity',()=>{
  const paths=new Set();
  for(const h of HEROES){
    const skill=SKILLS[signature(h.id).ultimate];
    const cast=Object.freeze({skill:skill.id,from:100,hit:100+skill.windup,end:100+skill.duration});
    const sample=t=>legendFrame(h.id,cast,t);
    assert.equal(sample(99),undefined);
    assert.equal(sample(cast.hit).charge,1);
    assert.equal(sample(cast.hit).release,0);
    assert.equal(sample(cast.hit+15),undefined);
    assert.equal(sample(cast.end),undefined);
    assert.equal(legendFrame(h.id,{...cast,skill:'fireball'},109),undefined);
    assert.equal(legendFrame(h.id,{...cast,skill:'eclipse'},109).theme,sample(109).theme);
    const path=Array.from({length:cast.hit-99},(_,i)=>sample(i+100));
    paths.add(JSON.stringify(path.map(f=>[f.dx,f.dy])));
    assert.ok(path.every(f=>Number.isFinite(f.dx+f.dy)&&f.alpha>=0&&f.alpha<=1));
    assert.deepEqual(sample(109),path[9]);
  }
  assert.equal(paths.size,5);
});

test('Portrait is visible on either side of the player in the panned mobile viewport',()=>{
  for(const span of [274,288,340,480])for(const start of [0,480-span])for(const pos of [.1,.5,.9]){
    const player=start+span*pos,box=flank(player,start,span);
    assert.ok(box);
    const radius=65*box.scale;
    assert.ok(box.x-radius>=start && box.x+radius<=start+span);
    assert.ok(Math.abs(box.x-player)>=32+47*box.scale);
  }
});

test('Phase cue expires on the first damageable tick for both real boss transitions',()=>{
  const battle=new TowerBattle(generateFloor(651,10),newBuild(),false);
  const boss=battle.enemies.find(e=>e.type==='boss');
  assert.equal(guardFrame(0,0,0),undefined);
  for(const phase of [1,2]){
    const start=battle.tick;
    battle.hurtEnemy(boss,1e6,'neutral',false);
    assert.equal(boss.phase,phase);
    assert.equal(boss.phaseGuard,start+PHASE_GUARD_TICKS);
    const health=boss.hp;
    for(let i=0;i<PHASE_GUARD_TICKS;i++){
      battle.state.tick=start+i;
      const frame=guardFrame(boss.phase,boss.phaseGuard,battle.tick);
      assert.equal(frame.stage,phase+1);
      assert.ok(frame.seconds>0&&frame.seconds<=.7);
      battle.hurtEnemy(boss,1e6,'neutral',false);
      assert.equal(boss.hp,health);
    }
    battle.state.tick=boss.phaseGuard;
    assert.equal(guardFrame(boss.phase,boss.phaseGuard,battle.tick),undefined);
  }
});
