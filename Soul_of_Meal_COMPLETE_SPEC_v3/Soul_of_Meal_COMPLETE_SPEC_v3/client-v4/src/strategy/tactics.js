import {tcgCardIssue,tcgCanStrike,tcgStrikePreview,tcgStrikeTargets,tcgSpellTargets} from '../../../client/src/modes/tcg.js';
import {tcgCardCost,tcgRecipeFor,TCG_RECIPES} from '../../../client/src/modes/tcgCards.js';
import {moveChessUnit} from '../../../client/src/modes/autoChess.js';

// Read only public figures and the local hand. Forecasts never call a resolver or inspect a hidden trap.
export function tactics(match){
  const [me,foe]=match.players;
  const turn=match.mulliganDone && ['action','combat','round_end'].includes(match.phase) && !match.result && !match.activePlayer && !match.priority;
  const options=[];
  if(turn){
    for(const attacker of me.units.filter(u=>tcgCanStrike(match,0,u))){
      for(const target of tcgStrikeTargets(match,0)){
        const {damage,counter,spill,absorbed}=tcgStrikePreview(attacker,target.unit,foe.hp);
        const face=target.unit?spill:damage;
        const risk=target.unit && counter>=attacker.current_def;
        options.push({card:attacker,score:face>=foe.hp?100000:face*3+damage-counter+(target.unit && damage>=target.unit.current_def?400:0),
          detail:'Đánh '+target.label+' · '+damage+' sát thương'+(absorbed?' · khiên đỡ '+absorbed:'')+(spill?' · xuyên '+spill:'')+(counter?' · nhận lại '+counter:'')+(risk?' · sẽ gục':'')});
      }
    }
  }
  const hand=me.hand.map(card=>{
    const cost=tcgCardCost(match,0,card);
    const issue=match.mulliganDone?tcgCardIssue(match,0,card):'Chờ chốt bài đầu trận.';
    const recipe=tcgRecipeFor(match,0,card);
    const direct=!issue && card.effect?.kind==='deal_damage' && tcgSpellTargets(match,0,card).some(t=>t.id==='commander');
    const extra=direct?' · Có thể đánh chủ soái '+card.effect.value:'';
    return {card,detail:cost+' mana'+(cost<card.cost?' · Giảm 1':'')+' · '+(issue||'Dùng được'+(recipe?' · '+TCG_RECIPES[recipe].name:'')+extra)};
  });
  const elements=[['fire','Hỏa'],['water','Thủy'],['wood','Mộc']].map(([id,name])=>({
    name,unit:me.units.some(u=>u.current_def>0 && u.element===id),spell:!!me.flavorElements?.includes(id)
  }));
  return {hand,options:options.sort((a,b)=>b.score-a.score),elements};
}
export function tacticsDialog(openDialog,match,art){
  const dialog=openDialog('Đọc thế bài','<section class="tcg-tactics"></section>');
  const root=dialog.querySelector('section');
  const {hand,options,elements}=tactics(match);
  const text=(tag,label,parent=root)=>{
    const el=document.createElement(tag);el.textContent=label;parent.append(el);return el;
  };
  text('b',match.players[0].flavorComboUsed?'Hương Vị Bùng Nổ đã kích hoạt':'Hương Vị Bùng Nổ · Trong lượt này');
  const marks=text('div','');
  for(const e of elements){
    const cell=text('span',e.name,marks);
    cell.dataset.ready=String(e.unit && e.spell);
    text('small',(e.unit?'Có quân':'Thiếu quân')+' · '+(e.spell?'Có phép':'Thiếu phép'),cell);
  }
  const row=({card,detail})=>{
    const line=text('article','');
    const img=new Image();img.alt='';img.src=art(card);line.append(img);
    const label=text('span',card.display_name,line);text('small',detail,label);
  };
  if(options.length){
    text('b','Đòn đánh khả dụng · Trước khi đối thủ phản ứng');
    options.slice(0,3).forEach(row);
  }
  text('b','Trên tay · '+match.players[0].mana+' mana');
  hand.forEach(row);
  if(!hand.length)text('p','Hết bài trên tay.');
}

// Reposition exactly the existing on-board pieces, via the regular move/swap rules.
export function lineUp(run,style){
  if(run.phase!=='prepare' || !['spread','left','right'].includes(style))return run;
  const columns=style==='spread'?[3,1,5,0,6,2,4]:style==='left'?[0,1,2,3,4,5,6]:[6,5,4,3,2,1,0];
  let front=0,rear=0;
  return run.board.reduce((r,unit,index)=>{
    const ranged=['support','mage','ranged'].includes(unit.job);
    const rank=ranged?rear++:front++;
    const x=columns[rank%7],y=ranged?Math.floor(rank/7):3-Math.floor(rank/7);
    return moveChessUnit(r,index,x,y);
  },run);
}

const clockKey='soul-of-meal.v4.chess-manual';
let manual=false;
try{manual=localStorage.getItem(clockKey)==='1';}catch{/* session only */}
export const preparation={
  get manual(){return manual;},
  toggle(){manual=!manual;try{localStorage.setItem(clockKey,manual?'1':'0');}catch{/* session only */}}
};
