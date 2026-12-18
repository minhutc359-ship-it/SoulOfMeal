// Fixed player policy, not a prediction of human win rates. Same decks and seeds for each AI.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import * as game from '../../client/src/modes/tcg.js';
import { TCG_TABLE_VERSION } from '../../client/src/modes/tcgCards.js';
const cards=JSON.parse(await readFile(new URL('../../examples/cards/cards.catalog.json', import.meta.url)));
const decks=Object.keys(cards.table_decks).map(id=>game.tcgTableDeck(cards,id));
const count=Number(process.argv[2]??112);
assert(Number.isInteger(count) && count>0);
const startSeed=Number(process.argv[3]??20261215);
assert(Number.isSafeInteger(startSeed) && startSeed>=0 && startSeed+count<=0x100000000);
function run(i,difficulty,policy) {
  const deck=decks[i%decks.length], foe=decks[Math.floor(i/decks.length)%decks.length];
  let m=game.mulliganTcg(game.createTcgMatch(cards,deck,startSeed+i,foe,difficulty,TCG_TABLE_VERSION,!!(i%2)),[]);
  const digest=createHash('sha256');
  for (let n=0; !m.result;n++) {
    assert(n<1000,'stuck at '+i);
    const p=m.players[0];
    if(game.tcgResponsePending(m,true)) m=game.stepTcgResponse(m,true,true);
    else {
      assert.equal(m.priority,0);
      const card=p.hand.filter(c=>game.canPlayTcgCard(m,0,c)).sort((a,b)=>Number(b.type==='unit')-Number(a.type==='unit')||(policy==="cheap"?a.cost-b.cost:b.cost-a.cost))[0];
      const striker=p.units.find(u=>game.tcgCanStrike(m,0,u));
      if(card) m=game.playTcgCard(m,0,card.instance_id,game.tcgSpellTargets(m,0,card)[0]?.id);
      else if (m.activePlayer===1 || m.phase==='reaction') m=game.passTcgPriority(m,0);
      else if(striker) m=game.strikeTcg(m,0,striker.instance_id,game.tcgStrikeTargets(m,0).at(-1).id);
      else m=game.endTcgTurn(m,0);
    }
    for (const actor of m.players) {
      assert(actor.hp>=0 && actor.mana>=0 && actor.units.length<=5 && actor.hand.length<=8 && actor.traps.length<=2);
    }
    digest.update(JSON.stringify([m.phase,m.priority,m.log.at(-1),m.players.map(p=>p.hp)]));
  }
  return {round:m.round, win:m.winner===1,hash:digest.digest('hex')};
}
for(const policy of ['expensive','cheap']){
const baseline=[];
for(const difficulty of ['normal','hard','extreme']){
  const runs=Array.from({length:count},(_,i)=>run(i,difficulty,policy));
  if(difficulty==='hard') baseline.push(...runs);
  const changed=difficulty==='extreme' ? runs.filter((x,i)=>x.hash!==baseline[i].hash).length : undefined;
  console.log({policy,difficulty,startSeed,count,botWins:runs.filter(x=>x.win).length,meanRounds:runs.reduce((a,x)=>a+x.round,0)/count,changed});
}
}
