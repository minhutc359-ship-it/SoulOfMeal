import { chessTraits,CHESS_TRAITS,chessDropState,placeChessUnit } from '../../../client/src/modes/autoChess.js';

// Only add to the draft. Preserve every selected card, including off-theme spells.
export function completeDeck(catalog,draft){
  const result={...draft};
  const copies=c=>result[c.card_id]||0;
  for(let count=Object.values(result).reduce((s,n)=>s+n,0);count<24;count++){
    const cards=catalog.cards;
    const selected=cards.filter(copies);
    const units=selected.filter(c=>c.type==='unit');
    const casters=new Set(units.map(c=>c.character_id));
    const missing=new Set(selected.map(c=>c.requires_character).filter(id=>id&&!casters.has(id)));
    const total=filter=>selected.filter(filter).reduce((s,c)=>s+copies(c),0);
    const early=total(c=>c.type==='unit'&&c.cost===1),army=total(c=>c.type==='unit'),traps=total(c=>c.type==='trap');
    const score=c=>{
      const unit=c.type==='unit';
      const required=unit&&missing.has(c.character_id);
      const balance=army<12?unit:traps<4?c.type==='trap':c.type.endsWith('spell');
      return (required?1000:0)+(unit&&early<5&&c.cost===1?200:0)+(balance?70:0)
        +Math.min(10,total(s=>s.element===c.element))*2-6*copies(c)-total(s=>s.cost===c.cost)-c.cost;
    };
    const possible=cards.filter(c=>copies(c)<2&&(!c.requires_character||casters.has(c.requires_character)));
    const best=possible.sort((a,b)=>score(b)-score(a))[0];
    if(!best)break;
    result[best.card_id]=copies(best)+1;
  }
  return result;
}

const active=units=>{
  const counts=chessTraits(units);
  return Object.keys(CHESS_TRAITS).filter(key=>counts.get(key)>=2);
};
// Never call the command handler during planning. It emits real game events.
export function synergyPlan(run){
  if(run.phase!=='prepare'||!run.lobby)return;
  const before=active(run.board);
  let best;
  for(const [index,u] of run.bench.entries()){
    const rear=['mage','support','ranged'].includes(u.job);
    const targetRows=rear?[0,1,2,3]:[3,2,1,0];
    const open=targetRows.flatMap(y=>[3,2,4,1,5,0,6].map(x=>({x,y})))
      .find(p=>!run.board.some(v=>v.x===p.x&&v.y===p.y));
    for(const cell of run.board.length<run.level?[open]:run.board){
      if(!cell||chessDropState(run,{zone:'bench',index},{zone:'board',x:cell.x,y:cell.y})==='blocked')continue;
      const replaced=run.board.includes(cell)?cell:null;
      if(replaced&&(replaced.star>u.star||replaced.items?.length))continue;
      const after=active([...run.board.filter(v=>v!==replaced),u]);
      const gained=after.filter(id=>!before.includes(id));
      if(!gained.length||before.some(id=>!after.includes(id)))continue;
      const score=gained.length*10+u.star;
      if(best&&best.score>=score)continue;
      best={score,index,x:cell.x,y:cell.y,unit:u,out:replaced,
        bonus:gained.map(id=>CHESS_TRAITS[id].name+' '+CHESS_TRAITS[id].detail).join(' · ')};
    }
  }
  return best;
}
export function applySynergy(run){
  const p=synergyPlan(run);
  return p?placeChessUnit(run,p.index,p.x,p.y):run;
}

export function battleNote(prior,frame){
  if(!prior)return 'Bắt đầu xem lại';
  const changes=[];
  frame.sides.forEach((side,i)=>{
    const old=prior.sides[i],tag=i?'Địch':'Bạn';
    const delta=side.hp-old.hp;
    if(delta)changes.push(tag+' '+(delta>0?'+':'')+delta+' HP');
    if(side.traps<old.traps)changes.push(tag+' mất '+(old.traps-side.traps)+' bẫy trên bàn');
    for(const u of side.units)if(!old.units.some(v=>v.name===u.name&&v.lane===u.lane))changes.push(u.name+' vào ô '+(u.lane+1));
    for(const u of old.units)if(!side.units.some(v=>v.name===u.name&&v.lane===u.lane))changes.push(u.name+' rời ô '+(u.lane+1));
  });
  return changes.join(' · ');
}
