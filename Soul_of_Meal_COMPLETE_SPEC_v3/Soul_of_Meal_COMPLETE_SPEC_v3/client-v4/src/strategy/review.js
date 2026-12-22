import {battleNote} from './coach.js';
// Only public board changes are retained, in RAM, for one local duel.
export function publicBoard(match, view) {
  return {
    round:match.round, active:match.activePlayer, finished:!!match.result, size:view.size,
    sides:match.players.map((p,owner)=>({
      hp:p.hp, mana:p.mana, hand:p.hand.length, traps:p.traps.length,
      units:p.units.map(u=>({
        lane:u.lane, name:view.name(u), image:view.art(u), attack:view.attack(u),
        defense:u.current_def, shield:u.shield||0, front:view.front(owner,u)
      }))
    }))
  };
}

export function duelReview() {
  let id, last, frames=[],seq=0;
  return {
    record(match,view) {
      if(id!==match.battleId || match.eventSeq<seq || match.round<(frames.at(-1)?.round??0)){
        id=match.battleId;frames=[];last=undefined;
      }
      seq=match.eventSeq;
      const frame=publicBoard(match,view);
      const key=JSON.stringify(frame);
      if(key!==last){
        last=key;
        frames.push(frame);
        if(frames.length>480)frames.shift();
      }
    },
    get available(){return frames.length>1;},
    show(openDialog) {
      if(frames.length<2)return;
      const dialog=openDialog('Xem lại bàn đấu',`<section class="duel-review">
        <strong data-at></strong><div class="review-arena"></div>
        <input type="range" aria-label="Diễn biến trận đấu" min="0" step="1">
        <div class="review-controls"><button class="button light" data-back>Trước</button>
          <button class="button" data-play>Phát</button><button class="button light" data-next>Tiếp</button></div>
        <small data-note></small>
        <div class="review-controls"><button class="button light" data-turn>Đầu vòng</button>
          <button class="button light" data-moment>Mốc sau</button></div>
        </section>`);
      dialog.classList.add('duel-review-dialog');
      const el=s=>dialog.querySelector(s);
      const arena=el('.review-arena'), slider=el('input'), play=el('[data-play]');
      const end=frames.length-1;
      slider.max=String(end);
      let timer;
      const stop=()=>{clearInterval(timer);timer=undefined;play.textContent='Phát';};
      function paint(n) {
        const frame=frames[n];
        slider.value=String(n);
        el('[data-note]').textContent=battleNote(frames[n-1],frame)||'Công / Thủ · Dữ liệu công khai';
        el('[data-turn]').disabled=n===0;
        el('[data-moment]').disabled=n===end;
        el('[data-at]').textContent=`Vòng ${frame.round} · ${frame.finished?'Kết trận':frame.active?'Lượt đối thủ':'Lượt của bạn'} · ${n+1}/${end+1}`;
        el('[data-back]').disabled=n===0;el('[data-next]').disabled=n===end;
        const add=(root,tag,text)=>{
          const node=document.createElement(tag);
          if(text!==undefined)node.textContent=text;
          root.append(node);
          return node;
        };
        arena.replaceChildren();
        for(const owner of [1,0]){
          const side=frame.sides[owner];
          const delta=side.hp-(frames[n-1]?.sides[owner].hp??side.hp);
          const team=add(arena,'section');
          const bar=add(team,'div');
          add(bar,'b',owner?'Đối thủ':'Bạn');
          add(bar,'strong',`${side.hp} HP${delta?' ('+(delta>0?'+':'')+delta+')':''}`);
          add(bar,'span',`${side.mana} NL · ${side.hand} lá · ${side.traps} bẫy`);
          const lanes=add(team,'div');lanes.className='review-lanes';
          for(let lane=0;lane<frame.size;lane++) {
            const slot=add(lanes,'div'),u=side.units.find(unit=>unit.lane===lane);
            if(!u)continue;
            const picture=add(slot,'img');picture.src=u.image;picture.alt=u.name;
            slot.dataset.front=String(u.front);
            slot.title=u.name+(u.front?' · Chủ chiến':'');
            add(slot,'small',`${u.attack}/${u.defense}${u.shield?' +'+u.shield:''}`);
          }
        }
        if(n===end)stop();
      }
      const move=step=>{stop();paint(Math.min(end,Math.max(0,Number(slider.value)+step)));};
      el('[data-next]').onclick=()=>move(1);
      el('[data-back]').onclick=()=>move(-1);
      el('[data-turn]').onclick=()=>{
        stop();
        const n=Number(slider.value);
        let i=Math.max(0,n-1);
        while(i>0&&frames[i-1].round===frames[i].round)i--;
        paint(i);
      };
      el('[data-moment]').onclick=()=>{
        stop();
        let i=Number(slider.value)+1;
        while(i<end&&!battleNote(frames[i-1],frames[i]))i++;
        paint(Math.min(i,end));
      };
      slider.oninput=()=>move(0);
      play.onclick=()=>{
        if(timer){stop();return;}
        if(Number(slider.value)===end)paint(0);
        play.textContent='Dừng';
        timer=setInterval(()=>{
          if(!dialog.isConnected||!dialog.open)return stop();
          if(!document.hidden)paint(Number(slider.value)+1);
        },1050);
      };
      dialog.addEventListener('close',stop,{once:true});
      paint(end);
    }
  };
}
