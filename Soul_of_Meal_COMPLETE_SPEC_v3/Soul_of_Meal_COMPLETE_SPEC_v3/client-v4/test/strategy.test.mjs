import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createTcgMatch, stepTcgResponse, tcgTableDeck } from '../../client/src/modes/tcg.js';
import { TCG_TABLE_VERSION } from '../../client/src/modes/tcgCards.js';
import { combatStats, deckAdvice, openingAdvice } from '../src/strategy/advice.js';

const cards=JSON.parse(await readFile(new URL('../../examples/cards/cards.catalog.json',import.meta.url)));
const deck=tcgTableDeck(cards);
const card=(id,n)=>({...cards.cards.find(c=>c.card_id===id),instance_id:'bot'+n});

for(const level of ['hard','extreme'])test('V4 '+level+' takes lethal before spending mana, independent of private cards, V3 retains old choices',()=>{
  const m=createTcgMatch(cards,deck,17,deck,level,TCG_TABLE_VERSION);
  Object.assign(m,{activePlayer:1,priority:1,round:2,mulliganDone:true});
  m.players[0].hp=150;
  Object.assign(m.players[1],{mana:2,maxMana:2,hand:[card('card_demo_01',2)],
    units:[{...card('card_demo_01',1),current_def:500,lane:0,ready:true}]});
  assert.equal(stepTcgResponse(m,true).players[1].units.length,2);
  for(const manual of [true,false]){
    const visible=stepTcgResponse(m,!manual,true);
    assert.equal(visible.players[1].mana,2);
    assert(visible.winner===1 || visible.pendingAttack?.targetId==='commander');
    m.players[0].hand.reverse();
    m.players[0].deck.reverse();
    const changed=stepTcgResponse(m,!manual,true);
    assert.deepEqual(visible.log,changed.log);
  }
});

test('Extreme rotation compares legal reserves on the public frontline and leaves V3 choices alone',()=>{
  const m=createTcgMatch(cards,deck,17,deck,'extreme',TCG_TABLE_VERSION,true);
  Object.assign(m,{activePlayer:1,priority:1,round:2,mulliganDone:true});
  const me=m.players[1];
  const units=[100,100,1200].map((atk,lane)=>({...card('card_demo_01',lane),current_def:500,lane,ready:lane>0,atk}));
  Object.assign(me,{units,activeUnitId:units[0].instance_id,hand:[],mana:1,maxMana:1});
  m.players[0].hp=950;
  const choice=stepTcgResponse(m,true,true).players[1];
  assert.equal(choice.activeUnitId,units[2].instance_id);
  assert.equal(choice.mana,0);
  assert.equal(stepTcgResponse(m,true,false).players[1].activeUnitId,units[1].instance_id);
  assert.equal(me.mana,1);
});

test('suggestions flag uncastable ultimates, price the opening and never commit mulligans',()=>{
  const ult=cards.cards.find(c=>c.requires_character);
  assert.match(deckAdvice(cards,{[ult.card_id]:2}),/Thiếu Vị Linh/);
  const data=Object.fromEntries(deck.cards.map(c=>[c.card_id,c.count]));
  assert.match(deckAdvice(cards,data),/%/);
  const hand=[1,2,3,4].map(n=>({...card('card_demo_01',n),cost:n+3}));
  const before=structuredClone(hand);
  assert.deepEqual(openingAdvice(hand),['bot4','bot3','bot2']);
  assert.deepEqual(hand,before);
});

test('chess recap accounts actual HP loss, heals, shields and overkill without replay mutation',()=>{
  const battle={startActors:[{actorId:'a',team:'player',hp:100},{actorId:'b',team:'enemy',hp:100}],events:[
    {type:'hit_resolved',source_id:'a',target_id:'b',payload:{damage:100,hp:50,absorbed:50}},
    {type:'ability',source_id:'b',target_id:'b',payload:{hp:80}},
    {type:'hit_resolved',source_id:'b',target_id:'a',payload:{damage:70,hp:30}},
    {type:'hit_resolved',source_id:'a',target_id:'b',payload:{damage:900,hp:0,skill:true}},
  ]};
  const before=structuredClone(battle);
  const [player]=combatStats(battle);
  assert.deepEqual([player.dealt,player.taken,player.skills],[130,70,1]);
  assert.deepEqual(battle,before);
});

test('duel review keeps only public information and drops previous duels',async()=>{
  const {duelReview,publicBoard}=await import('../src/strategy/review.js');
  const view={size:5,name:u=>u.card_id,art:()=>'/a.webp',front:()=>false,attack:u=>u.atk};
  const match=createTcgMatch(cards,deck,41,deck,'normal',TCG_TABLE_VERSION);
  const enemy=match.players[1];
  enemy.hand=[{card_id:'hidden_hand'}];
  enemy.deck=[{card_id:'hidden_deck'}];
  enemy.traps=[{card:{card_id:'hidden_trap'}}];
  enemy.units=[{...card('card_demo_01',1),current_def:555,lane:0,secret:'hidden_ability'}];
  match.log=[{text:'hidden_log'}];
  const frame=publicBoard(match,view);
  assert.equal(frame.sides[1].hand,1);
  assert.equal(frame.sides[1].traps,1);
  assert.equal(frame.sides[1].units[0].defense,555);
  assert.doesNotMatch(JSON.stringify(frame),/hidden_/);
  const history=duelReview();
  history.record(match,view);
  enemy.hand[0].card_id='hidden_other';
  history.record(match,view);
  assert.equal(history.available,false);
  enemy.hp--;
  history.record(match,view);
  assert.equal(history.available,true);
  history.record({...match,battleId:'battle_tcg_42'},view);
  assert.equal(history.available,false);
});
