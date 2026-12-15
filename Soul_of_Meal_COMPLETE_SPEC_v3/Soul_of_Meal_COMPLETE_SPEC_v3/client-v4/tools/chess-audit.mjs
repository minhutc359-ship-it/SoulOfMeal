// Run from the V4 package. A deterministic greedy buyer in the actual eight-seat lobby.
import * as game from '../../client/src/modes/autoChess.js';
import { readFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
import { combatStats } from '../src/strategy/advice.js';
const load=async file=>JSON.parse(await readFile(new URL('../../examples/auto_chess/'+file+'.json',import.meta.url)));
const {units}=await load('units'), config=await load('shop_odds');
let rounds=0, max=0;
const placements=Array(8).fill(0);
for(let seed=1;seed<=100;seed++){
  let run=game.createChessRun(units,config,seed);
  while(run.phase!=='finished'){
    assert(run.round<80 && run.phase==='prepare');
    assert.equal(run.opponents.length,7);
    if(run.level<9 && run.gold>=9) run=game.buyChessExperience(run,units,config);
    for(let slot=0;slot<run.shop.length;slot++) {
      if(!game.canBuyChessOffer(run,slot)) continue;
      run=game.buyChessOffer(run,slot);
      while(run.bench.length && run.board.length<run.level) {
        const pos=Array.from({length:28},(_,i)=>({x:i%7,y:3-(i/7|0)})).find(p=>!run.board.some(q=>q.x===p.x && q.y===p.y));
        run=game.placeChessUnit(run,0,pos.x,pos.y);
      }
    }
    assert(run.gold>=0 && run.board.length<=run.level);
    for (const [name,n] of game.chessPoolCounts(run)) assert(n>=0 && n<=run.pool[name],name+' pool at seed '+seed);
    const result=game.startChessCombat(run);
    if (run.round===1) assert.deepEqual(result,game.startChessCombat(run));
    assert.equal(combatStats(result.combat).length,run.board.length);
    run=game.advanceChessRound(result,units,config);
    rounds++;
  }
  assert(run.placement>=1 && run.placement<=8);
  max=Math.max(max,run.round);
  placements[run.placement-1]++;
}
console.log({placements,rounds,max});
