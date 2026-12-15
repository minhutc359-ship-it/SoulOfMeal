import assert from 'node:assert/strict';
import { test } from 'node:test';
import { SaveStore } from '../src/core/save.ts';
import { start, hint, groups, finished, legal, play, kitchenTurn, readKitchen, GOAL } from '../src/banquet/rules.ts';

test('M8-01 every turn of 150 seeds has a move, no residual hits, bounded deterministic cascades',()=>{
  let wins=0, power=0, cascades=0;
  for (let seed=0;seed<150;seed++) {
    let b=start(seed);
    assert.deepEqual(b,start(seed));
    assert.equal(legal(b.cells,7,8),false);
    assert.equal(play(b,-1,0),null);
    while(!finished(b)) {
      const pair=hint(b.cells);
      assert.equal(pair.length,2);
      const copy=structuredClone(b);
      const next=play(b,...pair);
      assert.deepEqual(copy,b);
      assert.deepEqual(next,play(copy,...pair));
      assert(next.waves.length>=1 && next.waves.length<=32);
      if (next.waves.length>1) cascades++;
      assert.equal(next.board.moves,b.moves-1);
      assert.equal(next.board.score,b.score+next.waves.reduce((n,w)=>n+w.points,0));
      b=next.board;
      power+=Number(b.cells.some(c=>c>=6));
      assert.equal(groups(b.cells).length,0);
    }
    assert.equal(play(b,...hint(b.cells)),null);
    if(b.score>=GOAL) wins++;
  }
  assert(wins>0 && wins<150 && power>0 && cascades>0);
  console.log({wins,power,cascades});
});

test('match four and five award different specials, chained specials clear once',()=>{
  const b=start(19);
  b.cells=Array.from({length:64},(_,i)=>(i%8+2*(i>>3))%6);
  b.cells.splice(0,5,0,0,1,0,2);
  b.cells[10]=0;
  const four=play(b,2,10);
  assert(four.refreshed);
  assert(four.board.cells.includes(6));
  b.cells[4]=0;
  assert(play(b,2,10).board.cells.includes(18));
  b.cells[0]=6;
  b.cells[6]=13;
  const wave=play(b,2,10).waves[0];
  assert.equal(wave.hits.length,15);
  assert.equal(wave.points,150);
});

test('checkpoint and daily ingredients settle together even on reload, double submission, rollback and overflow',async()=>{
  const map=new Map();
  const store=new SaveStore({getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v)});
  await store.open('new');
  await store.transact(s=>{s.inventory.stacks.scallion=99;return {changed:true,value:null};});
  async function win(day) {
    let state=readKitchen(store.inspect().save);
    let last;
    for(let seed=0;seed<150;seed++) {
      state=await kitchenTurn(store,state.revision,seed,day);
      while(!finished(state.board)){
        last=[state.revision,hint(state.board.cells),day];
        state=await kitchenTurn(store,...last);
        assert.deepEqual(readKitchen(store.inspect().save).board,state.board);
      }
      if(state.board.score>=GOAL) break;
    }
    await assert.rejects(kitchenTurn(store,...last),/stale/);
    return state.reward;
  }
  assert(await win(12));
  assert(!(await win(12)));
  assert(!(await win(11)));
  assert(await win(13));
  const save=store.inspect().save;
  assert.equal(save.inventory.stacks.shiitake,2);
  assert.equal(save.inventory.inbox.scallion,2);
});
