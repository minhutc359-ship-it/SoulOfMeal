import assert from 'node:assert/strict';
import { test } from 'node:test';
import { SAVE_KEY, SaveStore } from '../src/core/save.ts';
import { claimTask, strategyStamps, tasks, taskState } from '../src/home/missions.ts';
import { assistAttack, closestTarget, practiceLoadout } from '../src/adventure/assist.ts';
import { Combat, replayCombat } from '../src/adventure/combat.ts';
import { OBSTACLES } from '../src/adventure/content.ts';

const stamps = () => strategyStamps({ version: 2, modes: { chess: { board: [{ x: 0, y: 3 }] } } });
const starter = ['chr_pho_lamvu'];

test('a successful cross-mode reward can be tapped twice, reopened and claimed just once', async () => {
  const data = new Map();
  const store = new SaveStore({ getItem: key => data.get(key) ?? null, setItem: (k, v) => data.set(k, v) });
  const fresh = await store.open('new');
  const gained = await Promise.all([claimTask(store, 'chess', stamps), claimTask(store, 'chess', stamps)]);
  assert.deepEqual(gained, [20, 0]);
  assert.equal(await claimTask(store, 'tcg', stamps), 0);
  assert.equal(await claimTask(store, 'unknown', stamps), 0);
  const saved = await store.open('continue');
  assert.equal(saved.profile.gold, fresh.profile.gold + 20);
  assert.equal(taskState(saved, tasks.find(x => x.id === 'chess'), strategyStamps(null)), 'claimed');
});
test('a failed save cannot consume the reward or cause partial payout', async () => {
  let fail = false;
  const data = new Map();
  const store = new SaveStore({ getItem: key => data.get(key) ?? null, setItem(k, v) {
    if (fail && k === SAVE_KEY) throw new Error('Full');
    data.set(k, v);
  } });
  const fresh = await store.open('new');
  fail = true;
  await assert.rejects(claimTask(store, 'chess', stamps), /Full/);
  assert.equal(store.inspect().save.profile.gold, fresh.profile.gold);
  fail = false;
  assert.equal(await claimTask(store, 'chess', stamps), 20);
});
test('only versioned guest records and explicit stamps count', () => {
  assert.deepEqual(strategyStamps({version:1,feastStamps:{tcg:true}}), {chess:false,tcg:false});
  assert.deepEqual(strategyStamps({version:2,feastStamps:{tcg:true},modes:{chess:{board:[]}}}), {chess:false,tcg:true});
});
test('assist refuses hidden, defeated and out-of-range enemies', () => {
  const match = new Combat(15, 'training', starter);
  const state = match.snapshot();
  const ability = match.abilityFor('attack');
  const {x,y,w,h} = OBSTACLES[0];
  state.position = {x:x-10,y:y+h/2};
  const enemy = state.enemies[0];
  state.enemies = [{...enemy, position:{x:x+w+10,y:y+h/2}},
    {...enemy, position:{x:x-4,y:y+h/2}, hp:0}, {...enemy, position:{x:x+210,y:170}}];
  assert.equal(closestTarget(state, ability), undefined);
  state.enemies.push({...enemy, position:{x:x-25,y:y+h/2}});
  assert.deepEqual(closestTarget(state, ability), {x:-15,y:0});
});
test('training bonuses and auto inputs reproduce a complete battle, including interruptions', () => {
  const battle = new Combat(36, 'training', starter, practiceLoadout(starter));
  assert.equal(new Combat(36,'forest',starter).snapshot().party[0].energy, 0);
  assert.equal(battle.snapshot().party[0].energy, 100);
  battle.dispatch({type:'move',direction:{x:1,y:0}});
  battle.advance(25);
  assert.equal(assistAttack(battle),false);
  battle.dispatch({type:'move',direction:{x:0,y:0}});
  assert.equal(battle.dispatch({type:'action',action:'ultimate'}),true);
  assert.equal(assistAttack(battle),false);
  for(let tick=0;tick<1100 && !battle.snapshot().outcome;tick++) {
    assistAttack(battle);
    battle.advance(1);
  }
  assert.equal(battle.snapshot().outcome, 'won');
  assert.deepEqual(replayCombat(battle.replay()).snapshot(),battle.snapshot());
});

import { letter, leavePromise } from '../src/tower/story.ts';
test('the Tower letter choice survives concurrent taps, checkpoints and all ten boss gates', async () => {
  const data = new Map();
  const store = new SaveStore({ getItem: key => data.get(key) ?? null, setItem: (k, v) => data.set(k, v) });
  await store.open('new');
  assert.deepEqual(await Promise.all([leavePromise(store,'bell'),leavePromise(store,'bowl')]),['bell','bell']);
  assert.equal(store.inspect().save.quest.towerPromise,'bell');
  for (let page=0; page<=10; page++) {
    const read = letter(10*page+9,'bell',12);
    assert.equal(read.page,page);
    assert.notEqual(read.reply,letter(page*10,'bowl').reply);
    assert.ok(read.reply.length > 20);
    assert.equal(letter(200,'bell',page).reply,read.reply);
  }
  assert.equal(letter(5,'bad').reply,'');
});
test('Tower milestones check cleared floors and cannot pay twice', async () => {
  const data = new Map();
  const store = new SaveStore({getItem:key=>data.get(key)??null,setItem:(key,value)=>data.set(key,value)});
  await store.open('new');
  for (const task of tasks.filter(t=>'floor' in t)) {
    const setBest = best=>store.transact(draft=>{
      draft.modes.infiniteTower={best};
      return {changed:true,value:null};
    });
    await setBest(task.floor-1);
    assert.equal(await claimTask(store,task.id,stamps),0);
    await setBest(task.floor);
    assert.equal(await claimTask(store,task.id,stamps),task.gold);
    assert.equal(await claimTask(store,task.id,stamps),0);
  }
});
